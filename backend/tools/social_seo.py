"""
EDITION ANKIT — Deep Vision AI Social Video Analyzer & Viral SEO Generator (v2.2).
Powered by:
  - Hallucination-free Deep Video Vision v2.2 (ViT-GPT2 + RapidOCR On-Screen Text + Whisper STT + Frame Cuts)
  - Shared Free AI Assistant LLM engine (Groq / Gemini / OpenRouter / Pollinations openai-fast)
  - Natural, topic-accurate human copywriting (never stuffs debug metadata into titles!)
"""
from __future__ import annotations

import json
import os
import random
import re
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from backend.tools.deep_video_vision import analyze_video_deep

_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"


def _parse_json_loose(text: str) -> dict[str, Any] | None:
    if not text:
        return None
    if "```" in text:
        for p in text.split("```"):
            s = p.strip()
            if s.lower().startswith("json"):
                s = s[4:].strip()
            if s.startswith("{") and s.endswith("}"):
                try:
                    return json.loads(s)
                except Exception:
                    pass
    st = text.find("{")
    en = text.rfind("}")
    if st >= 0 and en > st:
        try:
            return json.loads(text[st : en + 1])
        except Exception:
            return None
    return None


def _call_free_llm_json(prompt: str) -> tuple[dict[str, Any] | None, str]:
    """
    Calls the configured Free AI Assistant LLM provider (Groq / OpenRouter / Gemini / Pollinations openai-fast)
    and parses clean JSON SEO output.
    """
    sys_msg = (
        "You are an expert social media creator & SEO copywriter for Instagram, YouTube, and Facebook. "
        "You receive REAL visual scene observations, on-screen OCR text, and spoken transcript from a user's video. "
        "CRITICAL RULES:\n"
        "1. Understand what the video is ACTUALLY about (its real topic, vibe, spoken message, or place/activity).\n"
        "2. Write natural, relatable, human titles & captions — NEVER put technical camera/debug strings like "
        "'8 Cuts Breakdown', 'Rich Natural Film Color', or 'Spoken Voice Detected' inside titles!\n"
        "3. Return ONLY valid JSON with no markdown code fences."
    )

    candidates: list[tuple[str, str, str, str]] = []
    if os.getenv("GROQ_API_KEY", "").strip():
        candidates.append(("Groq Llama-3.3-70B", "https://api.groq.com/openai/v1/chat/completions", "llama-3.3-70b-versatile", os.getenv("GROQ_API_KEY", "").strip()))
    if os.getenv("GEMINI_API_KEY", "").strip():
        candidates.append(("Gemini 2.0 Flash", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "gemini-2.0-flash", os.getenv("GEMINI_API_KEY", "").strip()))
    if os.getenv("OPENROUTER_API_KEY", "").strip():
        candidates.append(("OpenRouter Free", "https://openrouter.ai/api/v1/chat/completions", "meta-llama/llama-3.3-70b-instruct:free", os.getenv("OPENROUTER_API_KEY", "").strip()))
    candidates.append(("Free AI Assistant (openai-fast)", "https://text.pollinations.ai/openai", "openai-fast", ""))

    for label, endpoint, model_name, api_key in candidates:
        payload = {
            "model": model_name,
            "messages": [
                {"role": "system", "content": sys_msg},
                {"role": "user", "content": prompt[:12000]},
            ],
            "temperature": 0.7,
        }
        headers = {"Content-Type": "application/json", "User-Agent": _UA}
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"
        req = urllib.request.Request(
            endpoint,
            data=json.dumps(payload).encode("utf-8"),
            method="POST",
            headers=headers,
        )
        try:
            with urllib.request.urlopen(req, timeout=26) as resp:
                data = json.loads(resp.read().decode("utf-8", errors="replace"))
            text = str(data["choices"][0]["message"]["content"]).strip()
            parsed = _parse_json_loose(text)
            if parsed and isinstance(parsed, dict) and parsed.get("caption"):
                return parsed, label
        except Exception:
            continue

    # Secondary zero-key GET fallback (clean URL without unsupported params)
    try:
        compact = re.sub(r"\s+", " ", prompt)[:1350]
        req2 = urllib.request.Request(
            f"https://text.pollinations.ai/{urllib.parse.quote(compact)}",
            headers={"User-Agent": _UA},
        )
        with urllib.request.urlopen(req2, timeout=22) as resp2:
            raw2 = resp2.read().decode("utf-8", errors="replace").strip()
        parsed2 = _parse_json_loose(raw2)
        if parsed2 and isinstance(parsed2, dict) and parsed2.get("caption"):
            return parsed2, "Free AI Assistant (Fallback)"
    except Exception:
        pass

    return None, ""


def _build_natural_topic_seo(
    deep: dict[str, Any],
    *,
    plat: str,
    language: str,
    tone: str,
    user_hint: str,
    regen_seed: int,
) -> dict[str, Any]:
    """
    Natural, topic-aware human SEO generator used when live LLM is temporarily rate-limited or offline.
    Uses primary_topic, topic_keywords, on_screen_text, and speech_transcript — zero robotic debug titles!
    """
    rng = random.Random(regen_seed * 131 + int(deep.get("duration_sec", 5) * 10))
    topic = user_hint or str(deep.get("primary_topic") or "Visual Story")
    kws: list[str] = [str(k).lower() for k in (deep.get("topic_keywords") or []) if len(str(k)) >= 3]
    ocr_words: list[str] = [str(x).strip() for x in (deep.get("on_screen_text") or []) if str(x).strip()]
    transcript = str(deep.get("speech_transcript") or "").strip()
    scenes = deep.get("scenes") or []
    highlights = deep.get("visual_story_highlights") or []

    # Build a clean, accurate explanation of what happens in the video
    vis_summary = ", ".join(highlights[:4]) if highlights else topic.lower()
    whats_happening = f"This {deep['duration_sec']}s video focuses on {topic.lower()}, showing {vis_summary}."
    if ocr_words:
        whats_happening += f" On-screen text highlights: \"{', '.join(ocr_words[:4])}\"."
    if transcript:
        whats_happening += f" Spoken message: \"{transcript[:180]}\"."

    kw_set = set(kws)
    is_hinglish = language.lower() == "hinglish"

    # Topic-specific natural human titles & captions
    if {"mountain", "mountains", "snow", "snowy", "waterfall", "forest", "hill"} & kw_set:
        place_phrase = "Snowy Peaks to Hidden Forest Waterfalls" if "waterfall" in kw_set else "Into the Mountains"
        titles = [
            f"From {place_phrase} | Travel Montage",
            "Some Places Feel Like Another World 🏔️✨",
            "Mountains, Quiet Trails & Pure Nature Therapy",
            "POV: You Finally Took That Mountain Trip 🏔️🎒",
            f"{user_hint.title() if user_hint else 'Scenic Mountain & Nature Escape'} — Travel Visuals",
        ]
        if is_hinglish:
            caption = (
                "Pahadon ki shanti aur yeh views — kuch jagah sach mein sukoon deti hain. 🏔️🌿\n\n"
                "Snowy peaks se lekar lush green trails tak, har frame ek yaad hai.\n\n"
                "Kis dost ke saath yahan jaana chahoge? Tag karo comments mein! 👇"
            )
        else:
            caption = (
                "Snow-covered peaks, quiet trails, and nature at its purest. 🏔️🌿\n\n"
                "Every stop on this journey felt unreal.\n\n"
                "Save this for your next trip & tag who you'd bring along! 👇"
            )
        niche_tags = ["#mountainlovers", "#travelreels", "#wanderlust", "#naturelovers", "#hikingadventures", "#himalayas", "#mountainview", "#scenicviews", "#waterfall", "#travelgram", "#exploremore", "#adventuretime"]
        niche_seo = ["mountain travel vlog", "scenic mountain montage", "nature waterfall travel", "hiking adventure video", "cinematic travel edit", "snowy mountains reel", "travel inspiration"]
    elif {"laptop", "computer", "desk", "code", "phone", "screen"} & kw_set:
        titles = [
            f"{user_hint.title() if user_hint else 'Clean Desk & Tech Workflow'} 💻✨",
            "Building & Creating: Behind My Daily Setup",
            "Simple Tools That Upgraded My Workflow",
            "POV: Late Night Focus & Creator Setup 💻",
            "Finally Putting This Whole Setup Together",
        ]
        caption = (
            "Kaam simple rakho aur focus strong. 💻⚡\n\n"
            + (f"“{transcript[:120]}”\n\n" if transcript else "A clean look at today's workflow and desk setup.\n\n")
            + "Aapke setup ka favorite tool kaunsa hai? Comments mein batao! 👇"
            if is_hinglish
            else "Clean setup, clear focus, better output. 💻⚡\n\nDrop your favorite productivity or desk tool below! 👇"
        )
        niche_tags = ["#techsetup", "#desksetup", "#creatorworkflow", "#productivity", "#techreels", "#workspace", "#buildinpublic", "#digitalcreator", "#setupinspiration"]
        niche_seo = ["desk setup tour", "tech workflow", "creator laptop setup", "productivity setup", "daily workflow vlog"]
    elif transcript:
        first_line = " ".join(transcript.split()[:8]).strip(".,!? ")
        titles = [
            f"{user_hint.title() if user_hint else first_line.title()}",
            f"Real Talk: {first_line.title()} 🎯",
            "Listen Till The End — Important Point Inside",
            f"{first_line.title()} | Quick Breakdown",
            "Something Worth Thinking About Today",
        ]
        caption = (
            f"“{transcript[:160]}”\n\n"
            + ("Poora suno aur apna honest opinion comments mein batao! 👇" if is_hinglish else "Watch till the end and share your thoughts in the comments! 👇")
        )
        niche_tags = ["#realtalk", "#creatorinsights", "#dailyvlog", "#mindset", "#storytime", "#shortformvideo", "#explorepage", "#trendingreels"]
        niche_seo = [first_line.lower(), "creator commentary", "short video insights", "spoken story", "relatable thoughts"]
    else:
        clean_subj = (user_hint or topic).strip()
        titles = [
            f"{clean_subj} ✨",
            f"Moments From Today: {clean_subj}",
            f"POV: {clean_subj}",
            f"Simple Visuals, Real Vibe — {clean_subj}",
            f"{clean_subj} | Short Visual Story",
        ]
        caption = (
            f"{clean_subj} — kabhi-kabhi simple moments hi best lagte hain. ✨\n\nApna favorite part comments mein batao! 👇"
            if is_hinglish
            else f"{clean_subj} — simple moments captured cleanly. ✨\n\nLet me know your favorite part in the comments! 👇"
        )
        niche_tags = ["#visualstory", "#aestheticreels", "#dailyvisuals", "#contentcreator", "#reelsindia", "#explorepage", "#moments", "#creativevideo"]
        niche_seo = [clean_subj.lower(), "short visual story", "aesthetic video", "creator reel", "trending short video"]

    if regen_seed > 0:
        rng.shuffle(titles)

    dyn_tags = [f"#{k}" for k in kws[:8] if k.isalnum()]
    hashtags = list(dict.fromkeys(dyn_tags + niche_tags + ["#reelsinstagram", "#youtubeshorts", "#viralvideos", "#explore"]))[:22]
    seo_tags = list(dict.fromkeys(([user_hint.lower()] if user_hint else []) + kws[:8] + niche_seo))[:18]

    # Clean chapter lines without internal transition debug labels
    chapter_lines = []
    for s in scenes[:7]:
        ts_start = s["timestamp"].split("–")[0].strip()
        desc_clean = re.sub(r"^framed window reveal of\s+", "", s["visual_description"], flags=re.I)
        chapter_lines.append(f"{ts_start} — {desc_clean[:68].capitalize()}")

    description = (
        f"{titles[0]}\n\n"
        f"{whats_happening}\n\n"
        + (f"Timestamps:\n" + "\n".join(chapter_lines) + "\n\n" if len(chapter_lines) >= 2 else "")
        + f"{' '.join(hashtags[:10])}"
    )

    cuts_n = int(deep.get("real_cuts_count") or 0)
    avg_s = float(deep.get("avg_shot_duration_sec") or deep.get("duration_sec") or 5.0)
    hook_score = 92 if (cuts_n >= 3 and avg_s <= 2.8) else (88 if (transcript or ocr_words) else 85)
    critique = (
        f"Topic detected: {topic}. Video runs {deep['duration_sec']}s with {cuts_n} scene cuts ({avg_s}s avg/shot). "
        + (
            "Fast visual pacing keeps viewer retention high across cuts."
            if cuts_n >= 3 and avg_s <= 2.8
            else "Clean natural pacing — adding a clear hook line in the first 2 seconds can further boost retention."
        )
    )

    return {
        "platform": plat,
        "language": language,
        "tone": tone,
        "engine": "EDITION ANKIT Deep Vision v2.2 (ViT-GPT2 + RapidOCR + Whisper + Smart Topic Copywriter)",
        "telemetry": deep,
        "whats_happening": whats_happening,
        "analysis_summary": critique,
        "hook_score": hook_score,
        "best_time": "7:30 PM – 9:00 PM IST" if plat in ("instagram", "youtube") else "1:00 PM – 3:00 PM IST",
        "titles": titles[:5],
        "caption": caption,
        "description": description,
        "hashtags": hashtags,
        "seo_tags": seo_tags,
    }


def analyze_video_for_social_seo(
    video_path: Path,
    work_dir: Path,
    *,
    platform: str = "instagram",
    topic_hint: str = "",
    language: str = "hinglish",
    tone: str = "viral",
    regen_seed: int = 0,
) -> dict[str, Any]:
    work_dir.mkdir(parents=True, exist_ok=True)

    # 1. TRUE DEEP MULTIMODAL VIDEO ANALYSIS v2.2 (ViT-GPT2 + RapidOCR + Whisper + Exact Cuts)
    deep = analyze_video_deep(video_path, work_dir)
    plat = platform.lower().strip()
    user_hint = (topic_hint or "").strip()

    scenes = deep.get("scenes") or []
    scene_lines = "\n".join(
        f"  - Shot #{s['scene_index']} [{s['timestamp']}]: {s['visual_description']}"
        for s in scenes
    )
    transcript = deep.get("speech_transcript") or "(No spoken dialogue)"
    ocr_line = ", ".join(deep.get("on_screen_text") or []) or "(No prominent on-screen text)"

    prompt = (
        f"Write authentic, relatable, high-performing {plat.upper()} titles, caption, YouTube SEO description, "
        f"hashtags, and search keywords in {language.upper()} ({tone.upper()} tone, variation #{regen_seed + 1}) "
        f"for this uploaded video:\n\n"
        f"Detected Core Topic: {deep.get('primary_topic')}\n"
        f"Top Visual/Audio Keywords: {', '.join(deep.get('topic_keywords') or [])}\n"
        f"On-Screen Text (OCR): {ocr_line}\n"
        f"Spoken Dialogue (Whisper): {transcript}\n"
        f"Duration: {deep['duration_sec']}s | Format: {deep['orientation']} | Real Cuts: {deep['real_cuts_count']}\n"
        f"User Context Hint: {user_hint or '(none)'}\n"
        f"Chronological Shots:\n{scene_lines}\n\n"
        f"IMPORTANT:\n"
        f"- Focus 100% on what the video is ACTUALLY about (the real subject, story, place, person, or message).\n"
        f"- NEVER put camera/debug words like 'Cuts Breakdown', 'Film Color', 'Spoken Voice Detected', or 'Dark Moody' inside titles!\n"
        f"- Keep titles punchy, natural, and clickable like a real top creator.\n\n"
        f"Return STRICT JSON with exact keys:\n"
        f'{{"whats_happening":"2 clear sentences explaining what this video is actually about",'
        f'"analysis_summary":"2 practical sentences reviewing the hook, pacing, and viewer appeal",'
        f'"hook_score":91,'
        f'"best_time":"7:30 PM IST",'
        f'"titles":["Title 1","Title 2","Title 3","Title 4","Title 5"],'
        f'"caption":"Engaging natural {plat} caption with line breaks and a relatable CTA",'
        f'"description":"Complete SEO description with clean timestamps and natural keywords",'
        f'"hashtags":["#tag1","#tag2","...18 to 22 accurate niche + trending hashtags"],'
        f'"seo_tags":["keyword 1","keyword 2","...15 to 18 real search keywords"]}}'
    )

    ai_json, llm_label = _call_free_llm_json(prompt)
    if ai_json and isinstance(ai_json, dict) and ai_json.get("caption"):
        return {
            "platform": plat,
            "language": language,
            "tone": tone,
            "engine": f"EDITION ANKIT Deep Vision v2.2 + {llm_label}",
            "telemetry": deep,
            "whats_happening": str(ai_json.get("whats_happening") or f"Video about {deep.get('primary_topic')}."),
            "analysis_summary": str(ai_json.get("analysis_summary") or ""),
            "hook_score": int(ai_json.get("hook_score") or 90),
            "best_time": str(ai_json.get("best_time") or "7:30 PM IST"),
            "titles": [str(x) for x in (ai_json.get("titles") or [])][:5],
            "caption": str(ai_json.get("caption") or ""),
            "description": str(ai_json.get("description") or ""),
            "hashtags": [
                (str(x).strip() if str(x).strip().startswith("#") else f"#{str(x).strip()}")
                for x in (ai_json.get("hashtags") or [])
                if len(str(x).strip().lstrip("#")) >= 2
            ][:25],
            "seo_tags": [str(x) for x in (ai_json.get("seo_tags") or [])][:20],
        }

    return _build_natural_topic_seo(
        deep,
        plat=plat,
        language=language,
        tone=tone,
        user_hint=user_hint,
        regen_seed=regen_seed,
    )
