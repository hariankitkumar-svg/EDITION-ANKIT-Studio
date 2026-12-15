"""
EDITION ANKIT — Complete Free AI Assistant Module Router (/api/v1/ai/*).
Provider-independent, streaming SSE chat, real SQLite history, real file/image parsing,
real AI image generation, auto-title generation, edit/regenerate, and honest error handling.
"""
from __future__ import annotations

import json
import os
import shutil
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Generator

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field

from backend.tools.ai_chat_store import (
    AI_GENERATED_DIR,
    AI_UPLOADS_DIR,
    add_message,
    create_conversation,
    delete_conversation,
    derive_smart_title,
    get_attachments_by_ids,
    get_conversation,
    list_conversations,
    rename_conversation,
    save_attachment_record,
    truncate_messages_from,
    update_summary,
)
from backend.tools.ai_file_parser import (
    ALLOWED_EXTS,
    image_to_data_url,
    parse_uploaded_file,
)

router = APIRouter(prefix="/api/v1/ai", tags=["EDITION ANKIT Free AI Assistant"])

MAX_FILE_BYTES = 120 * 1024 * 1024  # 120 MB limit (supports HD video uploads for Deep SEO)

ASSISTANT_SYSTEM_PROMPT = (
    "You are the official intelligent AI Assistant & Deep Video SEO Strategist inside EDITION ANKIT Studio. "
    "You help users with EVERYTHING: general knowledge, education, mathematics, programming & debugging, "
    "web development, research, writing, creative ideas, career guidance, productivity, video editing, "
    "social media SEO, and everyday or personal conversations.\n\n"
    "VIDEO ANALYSIS & SOCIAL SEO PERMISSION:\n"
    "- When a video file is uploaded (with [DEEP VIDEO ANALYSIS] containing ViT-GPT2 neural vision scenes, "
    "Whisper transcript, exact cut counts, mood & color vibe), you have FULL permission to perform a deep analysis "
    "and automatically deliver:\n"
    "  1. **Video Deep Breakdown** (what is actually happening, pacing/hook critique referencing exact cut count)\n"
    "  2. **Instagram Reels Pack** (punchy caption + CTA + 18–22 exact trending/niche hashtags)\n"
    "  3. **YouTube / Shorts SEO Pack** (5 high-CTR titles + SEO description with real cut timestamps + 18 search keywords/tags)\n"
    "  4. **Facebook Reels / Video Pack** (engaging caption + shareable hook + relevant tags)\n"
    "  5. **Exact High-Intent Keywords** tailored to what is literally visible & spoken in the video.\n\n"
    "CORE RULES:\n"
    "- Speak naturally in the user's language (English, Hindi, or natural Roman Hinglish).\n"
    "- Maintain full conversation context and handle follow-up questions seamlessly.\n"
    "- For personal/emotional topics: listen carefully, be empathetic, non-judgmental, honest, and practical. "
    "Never use generic clichés, never blindly agree when balanced honesty helps, and never pretend to be human "
    "or claim licensed medical/legal/therapy credentials.\n"
    "- Be accurate: if you do not know something, say so plainly. Never invent facts.\n"
    "- Format answers cleanly using Markdown (headings, bullet lists, tables, and fenced code blocks with language tags).\n"
    "- When the user uploads documents, videos, or images, ground your answer strictly in the provided extracted content."
)

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

ASPECT_DIMS: dict[str, tuple[int, int]] = {
    "1:1": (1024, 1024),
    "16:9": (1280, 720),
    "9:16": (720, 1280),
    "4:5": (896, 1120),
}


class CreateConvBody(BaseModel):
    title: str = Field(default="New Conversation", max_length=80)


class RenameConvBody(BaseModel):
    title: str = Field(..., min_length=1, max_length=80)


class ChatStreamBody(BaseModel):
    conversation_id: str = Field(default="")
    message: str = Field(default="", max_length=12000)
    attachment_ids: list[str] = Field(default_factory=list)
    provider: str = Field(default="auto")  # auto | pollinations | groq | gemini | openrouter
    model: str = Field(default="")
    api_key_override: str = Field(default="")  # optional per-request user key, never logged/stored
    edit_message_id: str = Field(default="")
    regenerate_from_id: str = Field(default="")


class ImageGenBody(BaseModel):
    conversation_id: str = Field(default="")
    prompt: str = Field(..., min_length=2, max_length=2000)
    aspect_ratio: str = Field(default="1:1")
    style: str = Field(default="natural")


def _resolve_provider_config(provider: str, model: str, api_key_override: str) -> tuple[str, str, str, str]:
    """
    Returns (provider_name, endpoint_url, model_name, api_key).
    Prioritizes explicitly chosen provider, then any server-configured free-tier key,
    and defaults to 100% FREE zero-API-key Pollinations OpenAI-compatible endpoint.
    """
    req_p = (provider or "auto").lower().strip()
    groq_key = api_key_override.strip() if req_p == "groq" and api_key_override.strip() else os.getenv("GROQ_API_KEY", "").strip()
    gemini_key = api_key_override.strip() if req_p == "gemini" and api_key_override.strip() else os.getenv("GEMINI_API_KEY", "").strip()
    or_key = api_key_override.strip() if req_p == "openrouter" and api_key_override.strip() else os.getenv("OPENROUTER_API_KEY", "").strip()

    if (req_p == "groq" or (req_p == "auto" and groq_key)) and groq_key:
        return ("groq", "https://api.groq.com/openai/v1/chat/completions", model or "llama-3.3-70b-versatile", groq_key)
    if (req_p == "openrouter" or (req_p == "auto" and or_key)) and or_key:
        return ("openrouter", "https://openrouter.ai/api/v1/chat/completions", model or "meta-llama/llama-3.3-70b-instruct:free", or_key)
    if (req_p == "gemini" or (req_p == "auto" and gemini_key)) and gemini_key:
        return ("gemini", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", model or "gemini-2.0-flash", gemini_key)

    # openai-fast responds significantly faster on Pollinations zero-key endpoint
    return ("pollinations-free", "https://text.pollinations.ai/openai", model or "openai-fast", "")


def _build_llm_messages(
    conv: dict[str, Any],
    current_atts: list[dict[str, Any]],
    *,
    supports_vision: bool = False,
    max_prompt_chars: int = 24000,
) -> list[dict[str, Any]]:
    sys_content = ASSISTANT_SYSTEM_PROMPT
    if conv.get("summary"):
        sys_content += f"\n\nEarlier conversation summary:\n{conv['summary']}"

    out: list[dict[str, Any]] = [{"role": "system", "content": sys_content}]
    msgs = conv.get("messages") or []

    # Keep the latest 10 messages cleanly for fast TTFT while preserving context
    recent = msgs[-10:]
    for idx, m in enumerate(recent):
        role = m.get("role", "user")
        if role not in ("user", "assistant"):
            continue
        text = str(m.get("content") or "")
        if role == "user" and m.get("attachments"):
            att_lines = []
            for a in m["attachments"]:
                att_lines.append(f"[Attached {a.get('kind', 'file')}: {a.get('original_name', 'file')}]")
            if att_lines and idx < len(recent) - 1:
                text = text + "\n" + "\n".join(att_lines)

        # Attach FULL extracted content & image data for the latest user turn
        if role == "user" and idx == len(recent) - 1 and current_atts:
            doc_blocks: list[str] = []
            image_parts: list[dict[str, Any]] = []
            per_file_cap = max(2500, min(11000, max_prompt_chars // max(1, len(current_atts))))
            for a in current_atts:
                if a.get("kind") == "image":
                    if supports_vision:
                        p = AI_UPLOADS_DIR / Path(a["saved_name"]).name
                        if p.is_file():
                            try:
                                image_parts.append({
                                    "type": "image_url",
                                    "image_url": {"url": image_to_data_url(p)},
                                })
                            except Exception:
                                pass
                    doc_blocks.append(f"Image '{a['original_name']}' visual analysis: {a.get('extracted_text', '')}")
                else:
                    doc_blocks.append(
                        f"=== FILE: {a['original_name']} ===\n{a.get('extracted_text', '')[:per_file_cap]}\n=== END FILE ==="
                    )
            combined_text = (text.strip() + "\n\n" + "\n\n".join(doc_blocks)).strip()[:max_prompt_chars]
            if image_parts and supports_vision:
                out.append({
                    "role": "user",
                    "content": [{"type": "text", "text": combined_text}, *image_parts],
                })
            else:
                out.append({"role": "user", "content": combined_text})
        else:
            out.append({"role": role, "content": text[:max_prompt_chars]})
    return out


def _sse(event: str, data: dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def _maybe_update_summary(conv: dict[str, Any]) -> None:
    msgs = conv.get("messages") or []
    if len(msgs) <= 20:
        return
    older = msgs[:-14]
    bullets = []
    for m in older[-10:]:
        snippet = str(m.get("content") or "").replace("\n", " ")[:140]
        if snippet:
            bullets.append(f"- {m.get('role', 'user')}: {snippet}")
    if bullets:
        update_summary(conv["id"], "Earlier points:\n" + "\n".join(bullets))


def _stream_openai_compat(
    endpoint: str,
    model_name: str,
    api_key: str,
    messages: list[dict[str, Any]],
) -> Generator[str, None, None]:
    headers = {
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
        "User-Agent": UA,
    }
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    payload = {
        "model": model_name,
        "messages": messages,
        "temperature": 0.72,
        "stream": True,
    }
    req = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        ctype = resp.headers.get("Content-Type", "")
        if "text/event-stream" in ctype:
            for raw_line in resp:
                line = raw_line.decode("utf-8", errors="replace").strip()
                if not line or not line.startswith("data:"):
                    continue
                body = line[5:].strip()
                if body == "[DONE]":
                    break
                try:
                    chunk = json.loads(body)
                    delta = chunk["choices"][0].get("delta", {})
                    tok = delta.get("content")
                    if tok:
                        yield str(tok)
                except Exception:
                    continue
        else:
            raw = resp.read().decode("utf-8", errors="replace")
            try:
                data = json.loads(raw)
                txt = str(data["choices"][0]["message"]["content"])
                if txt:
                    yield txt
            except Exception:
                if raw.strip():
                    yield raw.strip()


@router.get("/providers")
async def api_ai_providers() -> dict[str, Any]:
    return {
        "default_provider": "auto",
        "providers": [
            {"id": "auto", "name": "Auto (Best Available Free AI)", "configured": True, "requires_key": False},
            {"id": "pollinations", "name": "Pollinations Free AI (Zero Key)", "configured": True, "requires_key": False},
            {"id": "groq", "name": "Groq Free Tier (Llama 3.3 70B)", "configured": bool(os.getenv("GROQ_API_KEY")), "requires_key": True},
            {"id": "gemini", "name": "Google Gemini Free Tier (2.0 Flash)", "configured": bool(os.getenv("GEMINI_API_KEY")), "requires_key": True},
            {"id": "openrouter", "name": "OpenRouter Free Models", "configured": bool(os.getenv("OPENROUTER_API_KEY")), "requires_key": True},
        ],
        "image_engine": {"name": "Pollinations Free Flux Image Gen", "configured": True, "requires_key": False},
        "supported_files": sorted(ALLOWED_EXTS),
    }


@router.get("/conversations")
async def api_ai_list_conversations(q: str = Query(default="")) -> dict[str, Any]:
    return {"items": list_conversations(query=q)}


@router.post("/conversations")
async def api_ai_create_conversation(body: CreateConvBody) -> dict[str, Any]:
    return create_conversation(title=body.title)


@router.get("/conversations/{conv_id}")
async def api_ai_get_conversation(conv_id: str) -> dict[str, Any]:
    conv = get_conversation(conv_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conv


@router.patch("/conversations/{conv_id}")
async def api_ai_rename_conversation(conv_id: str, body: RenameConvBody) -> dict[str, Any]:
    ok = rename_conversation(conv_id, body.title, lock=True)
    if not ok:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"ok": True, "id": conv_id, "title": body.title.strip()[:80]}


@router.delete("/conversations/{conv_id}")
async def api_ai_delete_conversation(conv_id: str) -> dict[str, Any]:
    ok = delete_conversation(conv_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"ok": True, "id": conv_id}


@router.post("/upload")
async def api_ai_upload(
    conversation_id: str = Form(default=""),
    files: list[UploadFile] = File(...),
) -> dict[str, Any]:
    cid = conversation_id.strip()
    if not cid or not get_conversation(cid):
        cid = create_conversation("New Conversation")["id"]

    results: list[dict[str, Any]] = []
    errors: list[str] = []

    for uf in files:
        orig_name = Path(uf.filename or "file.txt").name
        ext = Path(orig_name).suffix.lower()
        if ext not in ALLOWED_EXTS:
            errors.append(f"{orig_name}: unsupported file format ({ext})")
            continue
        raw = await uf.read()
        if len(raw) > MAX_FILE_BYTES:
            errors.append(f"{orig_name}: exceeds 25 MB limit")
            continue
        saved_name = f"att_{uuid.uuid4().hex[:10]}{ext}"
        dest = AI_UPLOADS_DIR / saved_name
        dest.write_bytes(raw)

        parsed = parse_uploaded_file(dest, orig_name)
        url = f"/api/v1/ai/files/uploads/{saved_name}"
        rec = save_attachment_record(
            conv_id=cid,
            original_name=orig_name,
            saved_name=saved_name,
            kind=parsed["kind"],
            mime_type=uf.content_type or "application/octet-stream",
            size_bytes=len(raw),
            extracted_text=parsed["extracted_text"],
            url=url,
        )
        results.append(rec)

    if not results and errors:
        raise HTTPException(status_code=422, detail="; ".join(errors))
    return {"conversation_id": cid, "items": results, "errors": errors}


@router.post("/chat/stream")
async def api_ai_chat_stream(body: ChatStreamBody) -> StreamingResponse:
    cid = body.conversation_id.strip()
    conv = get_conversation(cid) if cid else None
    if not conv:
        conv = create_conversation("New Conversation")
        cid = conv["id"]

    if body.edit_message_id:
        truncate_messages_from(cid, body.edit_message_id)
    elif body.regenerate_from_id:
        truncate_messages_from(cid, body.regenerate_from_id)

    atts = get_attachments_by_ids(body.attachment_ids) if body.attachment_ids else []
    att_meta = [
        {
            "id": a["id"],
            "original_name": a["original_name"],
            "kind": a["kind"],
            "size_bytes": a["size_bytes"],
            "url": a["url"],
            "has_text": bool(a.get("extracted_text")),
        }
        for a in atts
    ]

    user_msg_obj = None
    if not body.regenerate_from_id:
        user_text = body.message.strip()
        if not user_text and not atts:
            raise HTTPException(status_code=400, detail="Message or attachment is required.")
        user_msg_obj = add_message(cid, "user", user_text, attachments=att_meta)

    conv = get_conversation(cid) or conv
    _maybe_update_summary(conv)

    # Smart automatic title generation on first conversation turn
    if not conv.get("title_locked") and (conv.get("title") in ("New Conversation", "", "New Chat")):
        first_user = next((m["content"] for m in conv.get("messages", []) if m.get("role") == "user"), body.message)
        new_title = derive_smart_title(first_user, att_meta)
        rename_conversation(cid, new_title, lock=False)
        conv["title"] = new_title

    prov_name, endpoint, model_name, api_key = _resolve_provider_config(body.provider, body.model, body.api_key_override)
    supports_vis = prov_name == "gemini"
    max_chars = 12500 if prov_name == "pollinations-free" else 24000
    llm_messages = _build_llm_messages(conv, atts, supports_vision=supports_vis, max_prompt_chars=max_chars)

    def _event_gen() -> Generator[str, None, None]:
        yield _sse("meta", {
            "conversation_id": cid,
            "title": conv.get("title", "New Conversation"),
            "provider": prov_name,
            "model": model_name,
            "user_message": user_msg_obj,
        })

        full_reply = ""
        try:
            for tok in _stream_openai_compat(endpoint, model_name, api_key, llm_messages):
                full_reply += tok
                yield _sse("delta", {"text": tok})
        except urllib.error.HTTPError as exc:
            err_body = ""
            try:
                err_body = exc.read().decode("utf-8", errors="replace")[:260]
            except Exception:
                pass
            if prov_name == "pollinations-free" and model_name == "openai-fast" and not full_reply:
                try:
                    for tok in _stream_openai_compat(endpoint, "openai", api_key, llm_messages):
                        full_reply += tok
                        yield _sse("delta", {"text": tok})
                except Exception:
                    pass
            if not full_reply:
                if exc.code == 429:
                    msg = f"AI provider ({prov_name}) rate limit / quota exceeded (HTTP 429). Please wait a moment, switch provider in Settings, or add a free Groq/Gemini key."
                else:
                    msg = f"AI provider ({prov_name}) returned HTTP {exc.code}. {err_body}"
                if prov_name == "pollinations-free":
                    try:
                        q_txt = str(body.message or "Hello").strip()[:1200]
                        fallback_url = "https://text.pollinations.ai/" + urllib.parse.quote(q_txt)
                        req2 = urllib.request.Request(fallback_url, headers={"User-Agent": UA})
                        with urllib.request.urlopen(req2, timeout=22) as r2:
                            alt = r2.read().decode("utf-8", errors="replace").strip()
                        if alt:
                            full_reply = alt
                            yield _sse("delta", {"text": alt})
                    except Exception:
                        yield _sse("error", {"message": msg})
                        return
                else:
                    yield _sse("error", {"message": msg})
                    return
        except Exception as exc:
            # Never fake a response — clearly tell the user what failed
            if not full_reply:
                yield _sse("error", {"message": f"Could not reach {prov_name}: {exc}. Check internet connection or try again in Settings."})
                return

        if not full_reply.strip():
            yield _sse("error", {"message": f"Empty response received from {prov_name}. Please retry."})
            return

        ai_msg = add_message(cid, "assistant", full_reply, model_used=f"{prov_name}/{model_name}")
        yield _sse("done", {
            "conversation_id": cid,
            "title": conv.get("title", "New Conversation"),
            "assistant_message": ai_msg,
        })

    return StreamingResponse(
        _event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/image/generate")
async def api_ai_generate_image(body: ImageGenBody) -> dict[str, Any]:
    cid = body.conversation_id.strip()
    conv = get_conversation(cid) if cid else None
    if not conv:
        conv = create_conversation(f"Image: {body.prompt[:38].strip()}")
        cid = conv["id"]

    w, h = ASPECT_DIMS.get(body.aspect_ratio, (1024, 1024))
    # Request extra bottom padding so any upstream bottom watermark strip is cleanly cropped away!
    pad_h = max(72, int(round(h * 0.085)))
    req_h = h + pad_h
    style_hint = f", {body.style} aesthetic" if (body.style and body.style != "natural") else ""
    prompt_full = (
        f"{body.prompt.strip()}{style_hint}, ultra detailed, sharp focus, rich lighting, "
        "professional composition, clean image, no text, no watermark, no logo, no signature"
    )

    # Save user prompt message in history
    user_msg = add_message(cid, "user", f"Generate image ({body.aspect_ratio}): {body.prompt.strip()}")
    if not conv.get("title_locked") and conv.get("title") in ("New Conversation", "", "New Chat"):
        rename_conversation(cid, f"Image: {body.prompt[:38].strip()}", lock=False)

    seed = int(time.time() * 1000) % 9999999
    urls_to_try = [
        (
            "flux",
            f"https://image.pollinations.ai/prompt/{urllib.parse.quote(prompt_full)}"
            f"?model=flux&width={w}&height={req_h}&nologo=true&enhance=true&private=true&seed={seed}",
        ),
        (
            "turbo",
            f"https://image.pollinations.ai/prompt/{urllib.parse.quote(prompt_full)}"
            f"?model=turbo&width={w}&height={req_h}&nologo=true&private=true&seed={seed}",
        ),
    ]

    saved_name = f"gen_{uuid.uuid4().hex[:10]}.jpg"
    dest = AI_GENERATED_DIR / saved_name
    raw_bytes = b""
    used_model = "flux"
    last_err: Exception | None = None
    for m_label, remote_u in urls_to_try:
        try:
            req = urllib.request.Request(remote_u, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = resp.read()
            if len(data) >= 4096:
                raw_bytes = data
                used_model = m_label
                break
        except Exception as exc:
            last_err = exc
            continue

    if not raw_bytes:
        raise HTTPException(status_code=502, detail=f"Image generation failed: {last_err or 'Empty image returned'}")

    # Cleanly crop off bottom watermark margin & apply gentle sharpness polish
    try:
        import io
        from PIL import Image, ImageFilter

        with Image.open(io.BytesIO(raw_bytes)) as im:
            rgb = im.convert("RGB")
            iw, ih = rgb.size
            crop_h = min(ih, max(int(round(ih * 0.90)), ih - pad_h))
            if ih > int(h * 1.02):
                rgb = rgb.crop((0, 0, iw, crop_h))
            if rgb.size != (w, h):
                rgb = rgb.resize((w, h), Image.Resampling.LANCZOS)
            rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.0, percent=110, threshold=3))
            rgb.save(str(dest), format="JPEG", quality=95, optimize=True)
    except Exception:
        dest.write_bytes(raw_bytes)

    local_url = f"/api/v1/ai/files/generated/{saved_name}"
    ai_msg = add_message(
        cid,
        "assistant",
        f"Generated image for: *{body.prompt.strip()}* ({w}×{h}, {body.aspect_ratio} · watermark-free)",
        image_url=local_url,
        image_prompt=body.prompt.strip(),
        model_used=f"pollinations-free/{used_model}",
    )
    conv_after = get_conversation(cid) or conv
    return {
        "conversation_id": cid,
        "title": conv_after.get("title", "Image Generation"),
        "user_message": user_msg,
        "assistant_message": ai_msg,
        "image_url": local_url,
        "width": w,
        "height": h,
    }


class SocialSeoHandoffBody(BaseModel):
    seo_data: dict[str, Any]


@router.post("/from-social-seo")
async def api_ai_from_social_seo(body: SocialSeoHandoffBody) -> dict[str, Any]:
    """Creates a Free AI Assistant conversation pre-loaded with a video's Deep Social SEO analysis."""
    d = body.seo_data or {}
    tel = d.get("telemetry") or {}
    topic = str(tel.get("primary_topic") or "Video SEO Analysis")
    conv = create_conversation(title=f"Video SEO: {topic[:42]}")
    cid = conv["id"]

    scenes = tel.get("scenes") or []
    scene_txt = "\n".join(
        f"- Shot #{s.get('scene_index')} [{s.get('timestamp')}]: {s.get('visual_description')}"
        for s in scenes[:12]
    )
    user_context = (
        f"Here is the deep analysis of my video ({tel.get('duration_sec', 0)}s, {tel.get('resolution', '')}, "
        f"{tel.get('real_cuts_count', 0)} cuts):\n"
        f"- Core Topic: {topic}\n"
        f"- Keywords: {', '.join(tel.get('topic_keywords') or [])}\n"
        f"- On-Screen Text (OCR): {', '.join(tel.get('on_screen_text') or []) or 'None'}\n"
        f"- Spoken Transcript: {tel.get('speech_transcript') or 'None'}\n"
        f"- Shots:\n{scene_txt}\n\n"
        f"Help me refine Instagram, YouTube, and Facebook captions, titles, descriptions, and high-ranking keywords."
    )
    titles_md = "\n".join(f"{i + 1}. {t}" for i, t in enumerate(d.get("titles") or []))
    tags_md = " ".join(d.get("hashtags") or [])
    seo_md = ", ".join(d.get("seo_tags") or [])
    ai_reply = (
        f"### Video Deep SEO Loaded: **{topic}**\n\n"
        f"**What's Happening:** {d.get('whats_happening', '')}\n\n"
        f"#### Suggested Titles ({str(d.get('platform', 'social')).upper()})\n{titles_md}\n\n"
        f"#### Caption\n{d.get('caption', '')}\n\n"
        f"#### Hashtags\n`{tags_md}`\n\n"
        f"#### YouTube Search Keywords\n`{seo_md}`\n\n"
        f"Tell me what you'd like next — e.g. *\"Write 5 more Hinglish captions for Instagram & Facebook\"*, "
        f"*\"Give me a full YouTube SEO pack\"*, or *\"Make the tone funnier / more emotional\"*!"
    )
    add_message(cid, "user", user_context)
    add_message(cid, "assistant", ai_reply, model_used=str(d.get("engine") or "Deep Vision SEO"))
    return {"conversation_id": cid, "title": conv["title"]}


@router.get("/files/{bucket}/{filename}")
async def api_ai_serve_file(bucket: str, filename: str) -> FileResponse:
    if bucket == "uploads":
        base = AI_UPLOADS_DIR.resolve()
    elif bucket == "generated":
        base = AI_GENERATED_DIR.resolve()
    else:
        raise HTTPException(status_code=400, detail="Invalid bucket")
    safe_name = Path(filename).name
    cand = (base / safe_name).resolve()
    if not str(cand).startswith(str(base)) or not cand.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(str(cand))
