"""
EDITION ANKIT — 100% FREE Live AI Editing Assistant (Zero API Key Required!).
- Powered live by Pollinations Free OpenAI-compatible AI endpoint (no key, no signup!)
- Supports `/Slash Skill` workflows right inside chat (`/Reel Recreate`, `/Effects Vault`,
  `/Vocal Remover`, `/Image PDF Resizer`, `/Song Finder`, `/Social SEO`, `/Auto Captions`, `/AI Enhance`, `/Remove BG`).
- Automatically detects pasted Reel/Shorts/TikTok/Facebook URLs to trigger the 7-Step Reel Recreate Studio!
- Instant smart local studio copilot fallback if offline.
"""
from __future__ import annotations

import json
import re
import urllib.request
from typing import Any

SYSTEM_PROMPT = (
    "You are the official 100% FREE live AI Video Editing & Creative Assistant inside EDITION ANKIT Studio. "
    "You help Indian & global video editors with Reels, Shorts, YouTube edits, Hinglish viral scripts, "
    "After Effects expressions, Premiere Pro, DaVinci Resolve, CapCut, Alight Motion, Blender, graphic design, "
    "audio mastering, and social SEO. Reply warmly, concisely, and practically in the user's language (English or Hinglish). "
    "You know EDITION ANKIT has 23 interconnected tools: Reel Recreate (7-Step), 1,000+ Pro Effects & Plugins Vault, "
    "AI Vocal & Music Remover (Neural Kim_Vocal_2 MDX-Net), Photoshop Thumbnail Designer, Universal Song Finder, "
    "AI Social Video Analyzer & SEO (IG/YT/X/FB), Exact KB/MB Image & PDF Resizer, Auto Captions 3D, AI Enhance, "
    "Remove Background (Neural U2-Net), Smart Clean, Smart Edit, Long to Shorts, Match Cut Finder, Gaming Highlights, "
    "Smart Zoom, Selective Slow-Mo, Intro Create, Add B-Roll, Sound Design, Motion Graphics, Beat Studio, and Editor Handoff."
)

URL_RE = re.compile(r"(https?://[^\s<>\"']+)", re.IGNORECASE)

SLASH_SKILL_MAP: dict[str, tuple[str, str]] = {
    "/reel-recreate": ("reel_recreate", "Reel Recreate"),
    "/reel": ("reel_recreate", "Reel Recreate"),
    "/effects": ("effects_vault", "1,000+ Pro Effects Vault"),
    "/fx": ("effects_vault", "1,000+ Pro Effects Vault"),
    "/vocal": ("vocal_remover", "AI Vocal & Music Remover"),
    "/vocals": ("vocal_remover", "AI Vocal & Music Remover"),
    "/resizer": ("image_pdf_resizer", "Image & PDF KB/MB Resizer"),
    "/resize": ("image_pdf_resizer", "Image & PDF KB/MB Resizer"),
    "/pdf": ("image_pdf_resizer", "Image & PDF KB/MB Resizer"),
    "/song": ("music_finder", "Universal Song Finder"),
    "/music": ("music_finder", "Universal Song Finder"),
    "/seo": ("social_seo", "AI Social Video SEO"),
    "/hashtags": ("social_seo", "AI Social Video SEO"),
    "/auto-captions": ("auto_captions", "Auto Captions 3D"),
    "/captions": ("auto_captions", "Auto Captions 3D"),
    "/enhance": ("enhance", "AI Enhance"),
    "/remove-bg": ("remove_bg", "Remove Background"),
    "/smart-clean": ("smart_clean", "Smart Clean"),
    "/smart-edit": ("smart_edit", "Smart Edit"),
    "/long-to-shorts": ("long_to_shorts", "Long to Shorts"),
    "/match-cut": ("match_cut", "Match Cut Finder"),
    "/gaming": ("gaming_highlights", "Gaming Highlights"),
    "/smart-zoom": ("smart_zoom", "Smart Zoom"),
    "/slow-mo": ("slow_motion", "Selective Slow-Mo"),
    "/sound-design": ("sound_design", "Sound Design"),
    "/thumbnail": ("thumbnail", "Photoshop Thumbnail Studio"),
    "/export": ("editor_handoff", "Editor Handoff"),
}

TOOL_INTENTS = [
    (["effect", "plugin", "sapphire", "bcc", "lut", "halation", "vhs", "glitch"], "effects_vault", "Opened **1,000+ Pro Effects & Plugins Vault**! Search across Sapphire, BCC, Red Giant, DaVinci ResolveFX, Premiere Pro, CapCut & Alight Motion, tune manual sliders, and click Apply."),
    (["vocal", "remove music", "remove vocal", "acapella", "karaoke", "instrumental"], "vocal_remover", "Opened **AI Vocal & Music Remover (Neural Kim_Vocal_2 MDX-Net)**! Drop any song or video to separate studio-clean Vocals and Music with near-zero bleed."),
    (["resize", "compress", "kb", "mb", "pdf", "passport", "form"], "image_pdf_resizer", "Opened **Image & PDF Resizer (Exact KB/MB)**! Drop any photo or PDF, enter your exact KB/MB target (e.g. `50 KB` or `200 KB`), or choose an exam form preset."),
    (["song", "find music", "download song", "track", "bgm", "flac", "320"], "music_finder", "Opened **Universal Song Finder**! Type any song name or artist to search YouTube Music & SoundCloud and download in **MP3 320k, WAV, FLAC, M4A, or HD MP4**."),
    (["hashtag", "seo", "youtube title", "description", "tags", "viral caption"], "social_seo", "Opened **AI Social Video Analyzer & SEO**! Upload your video, pick Instagram, YouTube, X, or Facebook, and generate copy-ready titles, captions, descriptions & trending tags."),
    (["remove bg", "background", "cutout", "transparent"], "remove_bg", "Switched to **Remove Background (Neural U2-Net)**!"),
    (["enhance", "upscale", "4k", "sharpen", "denoise"], "enhance", "Opened **AI Enhance (Image & Video 4K)**!"),
    (["caption", "subtitle", "3d text", "srt"], "auto_captions", "Opened **Auto Captions (6-Tab 3D Studio)**!"),
    (["thumbnail", "photoshop", "poster", "design"], "thumbnail", "Opened **Photoshop-Grade Thumbnail Studio**! Add layers, cutouts, 3D text, glow, brush strokes & export HD PNG/JPG."),
    (["silence", "clean", "dead air"], "smart_clean", "Opened **Smart Clean**!"),
    (["reel", "recreate", "clone reel"], "reel_recreate", "Opened **7-Step Reel Recreate Studio**!"),
]


def _call_free_live_ai(messages: list[dict[str, str]]) -> str:
    """100% Free zero-API-key live AI via Pollinations OpenAI-compatible chat endpoint."""
    import urllib.parse

    payload = {
        "model": "openai",
        "messages": [{"role": "system", "content": SYSTEM_PROMPT}, *messages[-8:]],
        "temperature": 0.72,
    }
    ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    try:
        req = urllib.request.Request(
            "https://text.pollinations.ai/openai",
            data=json.dumps(payload).encode("utf-8"),
            method="POST",
            headers={"Content-Type": "application/json", "User-Agent": ua},
        )
        with urllib.request.urlopen(req, timeout=22) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        out = str(data["choices"][0]["message"]["content"]).strip()
        if out:
            return out
    except Exception:
        pass

    # Secondary zero-key GET fallback
    last_q = messages[-1]["content"] if messages else "Help me edit my video"
    url = "https://text.pollinations.ai/" + urllib.parse.quote(f"As EDITION ANKIT AI Video Editor Copilot, reply concisely: {last_q}")
    req2 = urllib.request.Request(url, headers={"User-Agent": ua})
    with urllib.request.urlopen(req2, timeout=18) as resp2:
        return resp2.read().decode("utf-8").strip()


def _detect_slash_skill(msg: str) -> tuple[str | None, str | None]:
    lower = msg.lower().strip()
    if lower.startswith("/reel recreate"):
        return "reel_recreate", "Reel Recreate"
    if lower.startswith("/effects vault"):
        return "effects_vault", "1,000+ Pro Effects Vault"
    if lower.startswith("/vocal remover"):
        return "vocal_remover", "AI Vocal & Music Remover"
    if lower.startswith("/image pdf resizer"):
        return "image_pdf_resizer", "Image & PDF Resizer"
    if lower.startswith("/song finder"):
        return "music_finder", "Universal Song Finder"
    if lower.startswith("/social seo"):
        return "social_seo", "AI Social Video SEO"

    first_tok = lower.split()[0] if lower.split() else ""
    if first_tok in SLASH_SKILL_MAP:
        return SLASH_SKILL_MAP[first_tok]
    for tok in lower.split():
        if tok in SLASH_SKILL_MAP:
            return SLASH_SKILL_MAP[tok]
    return None, None


def run_editing_assistant(
    message: str,
    history: list[dict[str, str]] | None = None,
    api_key: str = "",
    active_tool: str = "",
) -> dict[str, Any]:
    msg = message.strip()
    lower = msg.lower()

    url_match = URL_RE.search(msg)
    found_url = url_match.group(1).rstrip(".,);]") if url_match else None
    slash_tool, slash_label = _detect_slash_skill(msg)

    if found_url and (slash_tool in (None, "reel_recreate") or any(d in found_url.lower() for d in ("instagram.com", "instagr.am", "youtube.com", "youtu.be", "facebook.com", "fb.watch", "tiktok.com"))):
        return {
            "reply": "Starting **7-Step Reel Recreate** on your link right now! Follow the live workflow cards on the main stage.",
            "mode": "EDITION ANKIT Free AI Agent",
            "action": {"switch_tool": "reel_recreate", "run_reel_url": found_url, "skill_name": "Reel Recreate"},
        }

    if (slash_tool == "reel_recreate" and not found_url) or ("demo reel" in lower and ("run" in lower or "recreate" in lower or "try" in lower)):
        return {
            "reply": "Launching the **7-Step Reel Recreate** Studio Demo right now!",
            "mode": "EDITION ANKIT Free AI Agent",
            "action": {"switch_tool": "reel_recreate", "run_demo_reel": True, "skill_name": "Reel Recreate"},
        }

    suggested_tool: str | None = slash_tool
    matched_reply: str | None = None
    if slash_tool and slash_label:
        matched_reply = f"Opened **`/{slash_label}`**! Ready on your main workspace."
    else:
        for keywords, tool_id, reply_text in TOOL_INTENTS:
            if any(k in lower for k in keywords):
                suggested_tool = tool_id
                matched_reply = reply_text
                break

    # 100% FREE Live AI Chat (Zero API Key Needed!)
    try:
        chat_history = [
            {"role": m.get("role", "user"), "content": str(m.get("content", ""))[:1200]}
            for m in (history or [])
            if m.get("role") in ("user", "assistant")
        ]
        ctx = f"[Active studio tool: {active_tool}] " if active_tool else ""
        chat_history.append({"role": "user", "content": ctx + msg})
        live_reply = _call_free_live_ai(chat_history)
        if live_reply:
            return {
                "reply": live_reply,
                "mode": "Free Live AI (No Key Needed)",
                "action": {"switch_tool": suggested_tool} if suggested_tool else None,
            }
    except Exception:
        pass

    # Instant offline fallback
    if matched_reply:
        reply = matched_reply
    else:
        reply = (
            "I'm your **100% Free EDITION ANKIT AI Assistant** (no API key needed)! Try asking me anything or type **`/`** to open:\n"
            "• **`/effects`** — 1,000+ Sapphire, BCC, ResolveFX, Premiere & CapCut Effects\n"
            "• **`/vocal`** — Neural Kim_Vocal_2 AI Vocal & Music Remover\n"
            "• **`/song`** — Find & Download any song in 320k MP3 / WAV / FLAC\n"
            "• **`/seo`** — Analyze your video for IG Captions + Hashtags & YT Titles/Tags\n"
            "• **`/resize`** — Resize Images & PDFs to exact KB / MB for any form!"
        )
    return {
        "reply": reply,
        "mode": "EDITION ANKIT Smart Copilot (Free)",
        "action": {"switch_tool": suggested_tool} if suggested_tool else None,
    }
