"""
EDITION ANKIT — Ditto Reel Clone & Hinglish AI Video Director
  1. Hinglish + English Natural-Language Prompt Parser (LLM + deterministic fallback):
     extracts theme (college event, travel, wedding, fitness, vlog, promo), pacing,
     explicit user-requested texts to auto-paste, visual effects, and mask styles.
  2. Smart Playable Song Recommender: fetches real songs with instant browser-playable
     HTTPS audio previews (Apple iTunes Search API + custom search + built-in studio beats),
     and caches + beat-analyzes whichever song the user ticks!
  3. External Element / Sticker / Overlay Search & Exact-Position Importer:
     live search across Wikimedia Commons + Openverse + 6 built-in 1080p RGBA procedural
     cinema overlays (REC HUD, Light Leak, 35mm Film Frame, Neon Callout, Torn Paper, Bokeh).
  4. Unified Auto-Timeline Builder: merges Reference Reel blueprint + User Prompt +
     Selected Beat-Synced Song + User Photos/Videos into an editable `composition.json`.
"""
from __future__ import annotations

import json
import math
import re
import uuid
import wave
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import requests
from PIL import Image, ImageDraw

from backend.pipeline.ffmpeg_utils import run_ffmpeg
from backend.pipeline.frame_analyzer import _detect_beats_and_drops_librosa
from backend.tools.music_finder import download_song_hq

# ── Theme Catalog for Hinglish & English Prompt Intelligence ─────────────────
THEME_PRESETS: dict[str, dict[str, Any]] = {
    "college_event": {
        "label": "College Fest & Campus Event",
        "keywords": ("college", "fest", "farewell", "fresher", "campus", "university", "school", "event", "convocation", "cultural", "annual day", "techfest", "hackathon"),
        "song_queries": [
            "Ilahi Yeh Jawaani Hai Deewani",
            "Kar Har Maidan Fateh",
            "A Sky Full of Stars Coldplay",
            "Gallan Goodiyaan",
            "On Top Karan Aujla",
        ],
        "default_texts": ["CAMPUS VIBES", "UNSTOPPABLE ENERGY", "MEMORIES FOREVER"],
        "effects": [{"id": "vibrant_pop", "intensity": 0.65}, {"id": "zoom_in", "intensity": 0.7}, {"id": "white_flash", "intensity": 0.55}],
        "transitions": ["rect_window_expand", "v_split_cut", "sliding_mask", "diagonal_wipe"],
        "pacing": "fast",
    },
    "travel_cinematic": {
        "label": "Cinematic Travel & Adventure",
        "keywords": ("travel", "trip", "mountain", "pahad", "himachal", "manali", "kashmir", "ladakh", "goa", "beach", "roadtrip", "wander", "nature", "safari", "journey", "sunset"),
        "song_queries": [
            "Safarnama Tamasha",
            "Ilahi Arijit Singh",
            " Kun Faya Kun",
            "Runaway Aurora",
            "Kasoor Prateek Kuhad",
        ],
        "default_texts": ["EXTRA DAY", "INTO THE WILD", "SOME PLACES STAY"],
        "effects": [{"id": "teal_orange", "intensity": 0.68}, {"id": "dream_glow", "intensity": 0.55}, {"id": "vignette", "intensity": 0.55}],
        "transitions": ["center_out", "rect_window_expand", "edge_to_center", "diagonal_wipe"],
        "pacing": "medium",
    },
    "wedding_festive": {
        "label": "Wedding, Sangeet & Celebration",
        "keywords": ("wedding", "shaadi", "sangeet", "haldi", "mehndi", "bride", "groom", "engagement", "festival", "diwali", "party", "birthday", "anniversary"),
        "song_queries": [
            "Kesariya Brahmastra",
            "Kabira Encore",
            "Din Shagna Da",
            "Raataan Lambiyan",
            "London Thumakda",
        ],
        "default_texts": ["FOREVER BEGINS", "PURE MAGIC", "CELEBRATION"],
        "effects": [{"id": "warm_golden", "intensity": 0.72}, {"id": "dream_glow", "intensity": 0.60}],
        "transitions": ["center_out", "h_split_cut", "sliding_mask"],
        "pacing": "medium",
    },
    "fitness_attitude": {
        "label": "High-Energy Attitude, Gym & Velocity",
        "keywords": ("gym", "fitness", "workout", "car", "bike", "attitude", "phonk", "aggression", "beast", "sports", "cricket", "football", "fast", "velocity", "gaming"),
        "song_queries": [
            "Zinda Bhaag Milkha Bhaag",
            "Apna Time Aayega",
            "Believer Imagine Dragons",
            "Unstoppable Sia",
            "Brothers Anthem",
        ],
        "default_texts": ["NO LIMITS", "BUILT DIFFERENT", "FULL THROTTLE"],
        "effects": [{"id": "moody_contrast", "intensity": 0.78}, {"id": "handheld_shake", "intensity": 0.75}, {"id": "rgb_split", "intensity": 0.65}, {"id": "white_flash", "intensity": 0.7}],
        "transitions": ["rect_mask_cut", "v_split_cut", "diagonal_wipe", "split_to_full"],
        "pacing": "fast",
    },
    "corporate_pro": {
        "label": "Professional Brand & Showcase Edit",
        "keywords": ("professional", "corporate", "brand", "startup", "product", "business", "launch", "portfolio", "agency", "promo", "clean", "modern"),
        "song_queries": [
            "Blinding Lights The Weeknd",
            "Levitating Dua Lipa",
            "Good Feeling Flo Rida",
            "Viva La Vida Coldplay",
        ],
        "default_texts": ["CRAFTED FOR IMPACT", "NEXT GENERATION", "THE FUTURE IS NOW"],
        "effects": [{"id": "teal_orange", "intensity": 0.50}, {"id": "zoom_in", "intensity": 0.50}],
        "transitions": ["sliding_mask", "rect_window_expand", "multi_panel_reveal"],
        "pacing": "medium",
    },
    "aesthetic_memories": {
        "label": "Aesthetic Memories & Lifestyle Vlog",
        "keywords": ("aesthetic", "vlog", "memories", "friends", "dost", "love", "romantic", "cafe", "rain", "barish", "night", "chill", "lofi", "emotional"),
        "song_queries": [
            "Tum Se Hi Jab We Met",
            "iraaday Abdul Hannan",
            "Riha Anuv Jain",
            "Dandelions Ruth B",
            "Night Changes One Direction",
        ],
        "default_texts": ["LITTLE MOMENTS", "GOLDEN HOURS", "CORE MEMORY"],
        "effects": [{"id": "warm_golden", "intensity": 0.62}, {"id": "film_grain", "intensity": 0.45}, {"id": "vignette", "intensity": 0.50}],
        "transitions": ["center_out", "sliding_mask", "edge_to_center"],
        "pacing": "slow",
    },
}


def _extract_explicit_texts_from_prompt(prompt: str) -> list[str]:
    """Extracts any quoted texts or explicit Hinglish/English 'text ... paste/likhna/lagana' instructions."""
    if not prompt:
        return []
    found: list[str] = []
    # 1. Quoted phrases: "TECHFEST 2026" or 'EXTRA DAY'
    for m in re.finditer(r'["\']([^"\']{2,44})["\']', prompt):
        val = m.group(1).strip()
        if val and val.lower() not in {"reel", "video", "song", "text"} and val not in found:
            found.append(val)

    # 2. Explicit text:/title:/caption: patterns
    for m in re.finditer(r"(?:text|title|heading|caption|likho|likhna|paste)\s*[:=-]\s*([^\n,;.|]{2,40})", prompt, re.IGNORECASE):
        val = m.group(1).strip().strip("\"'")
        if val and val not in found:
            found.append(val)

    return found[:8]


def parse_director_prompt(prompt: str) -> dict[str, Any]:
    """
    Parses any Hinglish or English prompt into a structured editing & music plan.
    Tries fast zero-key LLM enrichment first (6s cap), backed by deterministic Hinglish NLP.
    """
    txt = (prompt or "").strip()
    low = txt.lower()

    # Deterministic theme matching
    chosen_key = "college_event" if "college" in low or "event" in low else "travel_cinematic"
    best_hits = 0
    for k, spec in THEME_PRESETS.items():
        hits = sum(1 for kw in spec["keywords"] if kw in low)
        if hits > best_hits:
            best_hits = hits
            chosen_key = k
    if best_hits == 0 and txt:
        chosen_key = "corporate_pro" if "professional" in low else "aesthetic_memories"

    base = THEME_PRESETS[chosen_key]
    pacing = base["pacing"]
    if any(w in low for w in ("fast", "jaldi", "rapid", "energetic", "beat", "hard", "attitude")):
        pacing = "fast"
    elif any(w in low for w in ("slow", "smooth", "emotional", "calm", "cinematic", "soft")):
        pacing = "slow" if "slow" in low or "emotional" in low else "medium"

    explicit_texts = _extract_explicit_texts_from_prompt(txt)

    # Detect explicitly requested visual effects & masks in Hinglish/English
    fx_map = [
        (("flash", "chamke", "strobe"), {"id": "white_flash", "intensity": 0.75}),
        (("shake", "hilna", "impact", "vibration"), {"id": "handheld_shake", "intensity": 0.78}),
        (("zoom", "punch"), {"id": "zoom_in", "intensity": 0.75}),
        (("rgb", "glitch", "chromatic"), {"id": "rgb_split", "intensity": 0.75}),
        (("glow", "dream", "shine", "bloom"), {"id": "dream_glow", "intensity": 0.68}),
        (("grain", "vintage", "retro", "35mm"), {"id": "film_grain", "intensity": 0.55}),
        (("black and white", "b&w", "bw", "monochrome"), {"id": "bw_noir", "intensity": 0.95}),
        (("warm", "golden", "sunset"), {"id": "warm_golden", "intensity": 0.72}),
        (("moody", "dark"), {"id": "moody_contrast", "intensity": 0.72}),
        (("teal", "cinematic color", "lut"), {"id": "teal_orange", "intensity": 0.70}),
        (("speed ramp", "velocity", "slow mo"), {"id": "speed_ramp", "intensity": 0.85}),
        (("blur", "focus"), {"id": "blur_focus", "intensity": 0.75}),
    ]
    custom_fx: list[dict[str, Any]] = []
    for kws, spec in fx_map:
        if any(kw in low for kw in kws):
            custom_fx.append(spec)

    use_text_mask = any(k in low for k in ("text mask", "letter mask", "text ke andar", "inside text"))
    use_split = any(k in low for k in ("split", "panel", "grid", "do frame", "teen frame"))
    use_window_mask = any(k in low for k in ("mask", "window", "frame", "cutout"))

    song_queries = list(base["song_queries"])
    llm_texts: list[str] = []

    # Fast optional Free AI LLM enrichment for custom Hinglish prompts
    if len(txt) >= 10:
        try:
            sys_msg = (
                "You are a video editing director understanding English and Hinglish. "
                "Return ONLY compact JSON with keys: "
                '{"song_queries":["song1","song2","song3","song4"],'
                '"headlines":["SHORT TITLE 1","SHORT TITLE 2","SHORT TITLE 3"],'
                '"vibe":"short description"}'
            )
            r = requests.post(
                "https://text.pollinations.ai/openai",
                json={
                    "model": "openai-fast",
                    "messages": [
                        {"role": "system", "content": sys_msg},
                        {"role": "user", "content": txt[:900]},
                    ],
                    "temperature": 0.4,
                },
                timeout=6.0,
            )
            if r.status_code == 200:
                content = r.json().get("choices", [{}])[0].get("message", {}).get("content", "")
                m_json = re.search(r"\{[\s\S]*\}", content)
                if m_json:
                    parsed = json.loads(m_json.group(0))
                    sq = [str(s).strip() for s in (parsed.get("song_queries") or []) if str(s).strip()]
                    hl = [str(h).strip()[:36] for h in (parsed.get("headlines") or []) if str(h).strip()]
                    if sq:
                        song_queries = sq[:4] + song_queries[:2]
                    if hl:
                        llm_texts = hl[:4]
        except Exception:
            pass

    final_texts = explicit_texts if explicit_texts else (llm_texts if llm_texts else list(base["default_texts"]))

    return {
        "prompt": txt,
        "theme_key": chosen_key,
        "theme_label": base["label"],
        "pacing": pacing,
        "texts": final_texts,
        "explicit_texts_found": bool(explicit_texts),
        "effects": custom_fx if custom_fx else list(base["effects"]),
        "transitions": list(base["transitions"]),
        "use_text_mask": use_text_mask,
        "use_split": use_split,
        "use_window_mask": use_window_mask,
        "song_queries": song_queries[:5],
    }


# ── Built-In Procedural Studio Beat Tracks (Offline-Safe Instant Playable Fallback) ──
def _ensure_builtin_beat_tracks(audio_cache_dir: Path, url_prefix: str) -> list[dict[str, Any]]:
    audio_cache_dir.mkdir(parents=True, exist_ok=True)
    specs = [
        ("studio_fest_124", "Campus Anthem Drop (Studio Beat)", "EDITION ANKIT Audio Lab", 124, 220.0),
        ("studio_cinema_98", "Golden Horizon Pulse (Cinema Beat)", "EDITION ANKIT Audio Lab", 98, 174.6),
        ("studio_velocity_136", "Velocity Phonk Drive (Edit Beat)", "EDITION ANKIT Audio Lab", 136, 130.8),
    ]
    tracks: list[dict[str, Any]] = []
    sr = 22050
    dur = 16.0
    n = int(sr * dur)
    t = np.linspace(0.0, dur, n, endpoint=False, dtype=np.float32)

    for tid, title, artist, bpm, root_hz in specs:
        wav_path = audio_cache_dir / f"{tid}.wav"
        if not wav_path.is_file():
            beat_len = 60.0 / bpm
            phase = np.mod(t, beat_len)
            # Punchy kick drum + warm sub bass + crisp hi-hat + atmospheric chord pad
            kick_env = np.exp(-phase * 16.0)
            kick_freq = 52.0 + 95.0 * np.exp(-phase * 32.0)
            kick = np.sin(2.0 * np.pi * kick_freq * phase) * kick_env * 0.65

            hat_phase = np.mod(t, beat_len * 0.5)
            rng = np.random.default_rng(bpm)
            noise = rng.uniform(-1.0, 1.0, size=n).astype(np.float32)
            hat = noise * np.exp(-hat_phase * 45.0) * 0.14

            pad = (
                np.sin(2.0 * np.pi * root_hz * t)
                + 0.6 * np.sin(2.0 * np.pi * (root_hz * 1.25) * t)
                + 0.5 * np.sin(2.0 * np.pi * (root_hz * 1.5) * t)
            ) * (0.14 + 0.06 * np.sin(2.0 * np.pi * 0.5 * t))

            sig = np.clip(kick + hat + pad, -0.95, 0.95)
            pcm = (sig * 32767.0).astype(np.int16)
            stereo = np.column_stack([pcm, pcm])
            with wave.open(str(wav_path), "wb") as wf:
                wf.setnchannels(2)
                wf.setsampwidth(2)
                wf.setframerate(sr)
                wf.writeframes(stereo.tobytes())

        tracks.append({
            "song_id": tid,
            "title": title,
            "artist": artist,
            "vibe": f"{bpm} BPM · Instant Beat-Synced Track",
            "duration_str": "0:16",
            "artwork_url": "",
            "preview_url": f"{url_prefix}/{wav_path.name}",
            "download_query": "",
            "local_media_id": tid,
            "source": "Studio Built-In",
        })
    return tracks


def recommend_playable_songs(
    queries: list[str],
    *,
    audio_cache_dir: Path,
    url_prefix: str,
    limit: int = 6,
) -> list[dict[str, Any]]:
    """
    Fetches real songs with instant browser-playable HTTPS `.m4a` previews via iTunes Search API,
    plus built-in procedural studio beat tracks so playback always works instantly!
    """
    results: list[dict[str, Any]] = []
    seen: set[str] = set()

    for q in queries[:5]:
        if len(results) >= limit:
            break
        try:
            r = requests.get(
                "https://itunes.apple.com/search",
                params={"term": q, "media": "music", "entity": "song", "country": "IN", "limit": 3},
                timeout=5.5,
            )
            if r.status_code != 200:
                continue
            for item in r.json().get("results") or []:
                prev = str(item.get("previewUrl") or "").strip()
                if not prev:
                    continue
                title = str(item.get("trackName") or "Song").strip()
                artist = str(item.get("artistName") or "Artist").strip()
                dedup = re.sub(r"\W+", "", f"{title}{artist}".lower())[:32]
                if dedup in seen:
                    continue
                seen.add(dedup)
                dur_ms = int(item.get("trackTimeMillis") or 30000)
                mm, ss = divmod(dur_ms // 1000, 60)
                art = str(item.get("artworkUrl100") or "").replace("100x100bb", "300x300bb")
                results.append({
                    "song_id": f"it_{item.get('trackId') or uuid.uuid4().hex[:8]}",
                    "title": title,
                    "artist": artist,
                    "vibe": str(item.get("primaryGenreName") or "Recommended Match"),
                    "duration_str": f"{mm}:{ss:02d}",
                    "artwork_url": art,
                    "preview_url": prev,
                    "download_query": f"{title} {artist} official audio",
                    "local_media_id": "",
                    "source": "AI Song Match",
                })
                if len(results) >= limit:
                    break
        except Exception:
            continue

    builtins = _ensure_builtin_beat_tracks(audio_cache_dir, url_prefix)
    # Append 2 studio beat tracks (or all 3 if online returned fewer)
    need_b = 2 if len(results) >= 4 else 3
    results.extend(builtins[:need_b])
    return results[: limit + 2]


def prepare_selected_song_for_montage(
    *,
    preview_url: str,
    download_query: str,
    title: str,
    local_media_id: str,
    full_track: bool,
    montage_media_dir: Path,
    url_prefix: str,
) -> dict[str, Any]:
    """
    Downloads/caches the user's ticked song into `montage_media_dir`, runs librosa beat & BPM
    detection, and returns `{media_id, filename, audio_url, bpm, beat_times, duration_sec}`.
    """
    montage_media_dir.mkdir(parents=True, exist_ok=True)
    dest: Path | None = None
    media_id = ""

    # 1. Already a local file in montage_media_dir (e.g. built-in studio beat or uploaded audio)
    if local_media_id:
        for p in montage_media_dir.iterdir():
            if p.is_file() and p.stem == local_media_id:
                dest = p
                media_id = p.stem
                break

    # 2. Fast download from instant HTTPS preview_url (.m4a / .mp3) — takes <0.6s for 30s reels!
    if dest is None and preview_url.startswith("http") and not full_track:
        try:
            r = requests.get(preview_url, timeout=12)
            if r.status_code == 200 and len(r.content) > 4000:
                ext = ".m4a" if ".m4a" in preview_url.lower() else ".mp3"
                media_id = f"song_{uuid.uuid4().hex[:8]}"
                dest = montage_media_dir / f"{media_id}{ext}"
                dest.write_bytes(r.content)
        except Exception:
            dest = None

    # 3. Full-length HQ audio via yt-dlp when requested or if preview_url wasn't direct
    if dest is None and (download_query or preview_url.startswith("http")):
        q = preview_url if (full_track and preview_url.startswith("http") and "itunes" not in preview_url) else (download_query or title)
        dl = download_song_hq(f"ytsearch1:{q}" if not q.startswith("http") else q, montage_media_dir, fmt="mp3", title_hint=title)
        raw_p = montage_media_dir / dl["output_relpath"]
        media_id = f"song_{uuid.uuid4().hex[:8]}"
        dest = montage_media_dir / f"{media_id}{raw_p.suffix.lower()}"
        raw_p.rename(dest)

    if dest is None or not dest.is_file():
        raise RuntimeError("Could not load selected song audio.")

    # Extract WAV for accurate BPM & beat timestamps
    wav_tmp = montage_media_dir / f"_tmp_{media_id}.wav"
    bpm = 120.0
    beat_times: list[float] = []
    duration_sec = 15.0
    try:
        run_ffmpeg(["-i", str(dest), "-vn", "-ac", "2", "-ar", "22050", "-c:a", "pcm_s16le", str(wav_tmp)])
        with wave.open(str(wav_tmp), "rb") as wf:
            duration_sec = round(wf.getnframes() / max(1, wf.getframerate()), 2)
        bpm_det, beats_objs, _ = _detect_beats_and_drops_librosa(wav_tmp, 30.0, duration_sec)
        bpm = bpm_det
        beat_times = [round(float(b["time_sec"]), 3) for b in beats_objs]
    finally:
        if wav_tmp.is_file():
            try:
                wav_tmp.unlink()
            except Exception:
                pass

    return {
        "media_id": media_id,
        "filename": f"{title}{dest.suffix.lower()}",
        "saved_name": dest.name,
        "kind": "audio",
        "url": f"{url_prefix}/{dest.name}",
        "bpm": bpm,
        "beat_times": beat_times,
        "duration_sec": duration_sec,
    }


# ── Built-in 1080p RGBA Procedural Cinema Overlays + External Online Search ──
def _ensure_procedural_elements(media_dir: Path, url_prefix: str) -> list[dict[str, Any]]:
    media_dir.mkdir(parents=True, exist_ok=True)
    catalog = [
        ("fx_rec_hud", "REC Camera Viewfinder HUD", "overlay,camera,rec,frame,hud"),
        ("fx_warm_leak", "Warm Golden Light Leak", "light,leak,flare,warm,glow,overlay"),
        ("fx_film_frame", "35mm Cinema Sprocket Frame", "film,frame,border,vintage,35mm"),
        ("fx_coral_ring", "Coral Highlight Circle Badge", "circle,highlight,badge,ring,callout"),
        ("fx_paper_strip", "Editorial Torn Paper Banner", "paper,banner,strip,tape,collage"),
        ("fx_bokeh_dust", "Golden Bokeh & Cinema Sparkles", "bokeh,sparkle,stars,particles,party"),
    ]
    items: list[dict[str, Any]] = []

    for eid, label, tags in catalog:
        p = media_dir / f"{eid}.png"
        if not p.is_file():
            W, H = 640, 640
            im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            d = ImageDraw.Draw(im)
            if eid == "fx_rec_hud":
                # Crisp corner brackets + red REC indicator
                c = (255, 255, 255, 235)
                for (x0, y0, sx, sy) in ((28, 28, 1, 1), (W - 28, 28, -1, 1), (28, H - 28, 1, -1), (W - 28, H - 28, -1, -1)):
                    d.line([(x0, y0), (x0 + 68 * sx, y0)], fill=c, width=6)
                    d.line([(x0, y0), (x0, y0 + 68 * sy)], fill=c, width=6)
                d.ellipse((54, 52, 78, 76), fill=(239, 68, 68, 255))
                d.rectangle((W // 2 - 24, H // 2 - 2, W // 2 + 24, H // 2 + 2), fill=(255, 255, 255, 180))
                d.rectangle((W // 2 - 2, H // 2 - 24, W // 2 + 2, H // 2 + 24), fill=(255, 255, 255, 180))
            elif eid == "fx_warm_leak":
                yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
                r1 = np.sqrt((xx - W * 0.18) ** 2 + (yy - H * 0.24) ** 2) / (W * 0.55)
                r2 = np.sqrt((xx - W * 0.82) ** 2 + (yy - H * 0.75) ** 2) / (W * 0.48)
                a1 = np.clip(1.0 - r1, 0.0, 1.0) ** 2.2
                a2 = np.clip(1.0 - r2, 0.0, 1.0) ** 2.4
                rgba = np.zeros((H, W, 4), dtype=np.uint8)
                rgba[:, :, 0] = 255
                rgba[:, :, 1] = np.clip(145 * a1 + 205 * a2, 0, 255).astype(np.uint8)
                rgba[:, :, 2] = np.clip(45 * a1 + 80 * a2, 0, 255).astype(np.uint8)
                rgba[:, :, 3] = np.clip((a1 * 0.85 + a2 * 0.72) * 255, 0, 240).astype(np.uint8)
                im = Image.fromarray(rgba, mode="RGBA")
            elif eid == "fx_film_frame":
                d.rectangle((0, 0, W, 56), fill=(12, 12, 14, 245))
                d.rectangle((0, H - 56, W, H), fill=(12, 12, 14, 245))
                d.rectangle((0, 0, 44, H), fill=(12, 12, 14, 245))
                d.rectangle((W - 44, 0, W, H), fill=(12, 12, 14, 245))
                for x in range(56, W - 50, 56):
                    d.rounded_rectangle((x, 14, x + 28, 40), radius=5, fill=(0, 0, 0, 0))
                    d.rounded_rectangle((x, H - 40, x + 28, H - 14), radius=5, fill=(0, 0, 0, 0))
            elif eid == "fx_coral_ring":
                d.ellipse((60, 140, W - 60, H - 140), outline=(253, 121, 121, 245), width=14)
                d.ellipse((74, 152, W - 48, H - 128), outline=(255, 255, 255, 150), width=4)
            elif eid == "fx_paper_strip":
                rng = np.random.default_rng(42)
                top_pts = [(x, int(210 + rng.integers(-10, 11))) for x in range(0, W + 16, 16)]
                bot_pts = [(x, int(430 + rng.integers(-10, 11))) for x in range(W, -16, -16)]
                d.polygon(top_pts + bot_pts, fill=(246, 243, 236, 248))
            elif eid == "fx_bokeh_dust":
                rng = np.random.default_rng(77)
                for _ in range(38):
                    cx, cy = int(rng.integers(30, W - 30)), int(rng.integers(30, H - 30))
                    rad = int(rng.integers(8, 44))
                    al = int(rng.integers(55, 175))
                    d.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=(255, 224, 150, al))
            im.save(str(p), format="PNG")

        items.append({
            "element_id": eid,
            "title": label,
            "tags": tags,
            "thumb_url": f"{url_prefix}/{p.name}",
            "download_url": "",
            "local_media_id": eid,
            "source": "Studio Pack",
        })
    return items


def search_external_elements(query: str, *, media_dir: Path, url_prefix: str, limit: int = 12) -> list[dict[str, Any]]:
    """
    Searches Built-In 1080p RGBA Cinema Elements + Online Openverse & Wikimedia Commons
    so users can find ANY missing graphic/sticker/element externally and paste it into any moment!
    """
    q = (query or "").strip()
    q_low = q.lower()
    builtins = _ensure_procedural_elements(media_dir, url_prefix)

    matched_builtins = [
        b for b in builtins
        if not q_low or any(tok in b["title"].lower() or tok in b["tags"] for tok in q_low.split())
    ]

    online: list[dict[str, Any]] = []
    if q:
        # 1. Wikimedia Commons transparent PNG / graphic search (fast, reliable, zero key)
        try:
            r = requests.get(
                "https://commons.wikimedia.org/w/api.php",
                params={
                    "action": "query",
                    "generator": "search",
                    "gsrsearch": f"filetype:bitmap {q} png",
                    "gsrnamespace": 6,
                    "gsrlimit": limit,
                    "prop": "imageinfo",
                    "iiprop": "url|mime",
                    "iiurlwidth": 480,
                    "format": "json",
                },
                headers={"User-Agent": "EditionAnkitStudio/2.0 (Creator Video Editor)"},
                timeout=6.0,
            )
            if r.status_code == 200:
                pages = (r.json().get("query") or {}).get("pages") or {}
                for pg in pages.values():
                    infos = pg.get("imageinfo") or []
                    if not infos:
                        continue
                    ii = infos[0]
                    thumb = str(ii.get("thumburl") or ii.get("url") or "")
                    if not thumb:
                        continue
                    raw_title = str(pg.get("title") or "Element").replace("File:", "")
                    clean_title = Path(raw_title).stem.replace("_", " ")[:48]
                    online.append({
                        "element_id": f"wm_{pg.get('pageid')}",
                        "title": clean_title,
                        "thumb_url": thumb,
                        "download_url": thumb,
                        "local_media_id": "",
                        "source": "Web Commons PNG",
                    })
        except Exception:
            pass

        # 2. Openverse public CC image/sticker fallback if more results needed
        if len(online) < 6:
            try:
                r2 = requests.get(
                    "https://api.openverse.org/v1/images/",
                    params={"q": q, "page_size": 8, "extension": "png"},
                    headers={"User-Agent": "EditionAnkitStudio/2.0"},
                    timeout=5.0,
                )
                if r2.status_code == 200:
                    for it in r2.json().get("results") or []:
                        u = str(it.get("thumbnail") or it.get("url") or "")
                        if not u:
                            continue
                        online.append({
                            "element_id": f"ov_{str(it.get('id') or '')[:10]}",
                            "title": str(it.get("title") or q)[:48],
                            "thumb_url": u,
                            "download_url": str(it.get("url") or u),
                            "local_media_id": "",
                            "source": "Openverse Graphic",
                        })
            except Exception:
                pass

    combined = matched_builtins + online
    if not combined:
        combined = builtins
    return combined[: limit + 4]


def import_external_element_to_media(
    *,
    download_url: str,
    title: str,
    local_media_id: str,
    media_dir: Path,
    url_prefix: str,
) -> dict[str, Any]:
    """Downloads an external searched element locally into `media_dir` so it renders in preview & MP4 export."""
    media_dir.mkdir(parents=True, exist_ok=True)
    _ensure_procedural_elements(media_dir, url_prefix)

    if local_media_id:
        for p in media_dir.iterdir():
            if p.is_file() and p.stem == local_media_id:
                img = cv2.imread(str(p), cv2.IMREAD_UNCHANGED)
                h, w = img.shape[:2] if img is not None else (640, 640)
                return {
                    "media_id": p.stem,
                    "filename": f"{title}{p.suffix.lower()}",
                    "saved_name": p.name,
                    "kind": "image",
                    "url": f"{url_prefix}/{p.name}",
                    "width": w,
                    "height": h,
                }

    if not download_url.startswith("http"):
        raise ValueError("Provide a valid https:// image URL to import.")

    r = requests.get(
        download_url,
        headers={"User-Agent": "EditionAnkitStudio/2.0 (Creator Video Editor)"},
        timeout=12.0,
    )
    r.raise_for_status()
    ctype = (r.headers.get("Content-Type") or "").lower()
    ext = ".png" if "png" in ctype or download_url.lower().endswith(".png") else (".webp" if "webp" in ctype else ".jpg")
    media_id = f"el_{uuid.uuid4().hex[:8]}"
    saved_name = f"{media_id}{ext}"
    dest = media_dir / saved_name
    dest.write_bytes(r.content)

    img = cv2.imread(str(dest), cv2.IMREAD_UNCHANGED)
    if img is None:
        dest.unlink(missing_ok=True)
        raise ValueError("Downloaded file is not a valid image.")
    h, w = img.shape[:2]
    return {
        "media_id": media_id,
        "filename": f"{title[:36]}{ext}",
        "saved_name": saved_name,
        "kind": "image",
        "url": f"{url_prefix}/{saved_name}",
        "width": w,
        "height": h,
    }


# ── Unified Blueprint -> Editable `composition.json` v2 Auto-Builder ─────────
def build_ditto_composition(
    *,
    ref_analysis: dict[str, Any] | None,
    prompt_plan: dict[str, Any] | None,
    user_media: list[dict[str, Any]],
    audio_media_id: str,
    beat_times: list[float],
    aspect: str = "9:16",
    fps: int = 30,
) -> dict[str, Any]:
    """
    Constructs a complete, frame-accurate editable `composition.json` v2:
      - If `ref_analysis` is provided: clones EVERY exact moment timestamp, spatial mask,
        split-screen layout, transition, auto-pasted visual effects, and tracked OCR text layers
        (with optional prompt text/FX overrides!).
      - If prompt-only (no reference reel): builds a beat-synced multi-moment timeline directly
        from `beat_times`, `prompt_plan`, and `user_media`!
      - Smart Out-of-Frame Protection: automatically sets `fit_mode = "contain_blur"` when a
        landscape clip/photo is placed in a 9:16 vertical frame (and vice-versa), while keeping
        full manual pan/zoom/fit controls editable per slot!
    """
    if aspect == "16:9":
        out_w, out_h = 1920, 1080
    elif aspect == "1:1":
        out_w, out_h = 1080, 1080
    else:
        out_w, out_h = 1080, 1920
    is_vertical_canvas = out_h > out_w

    visual_clips = [m for m in user_media if m.get("kind") in ("video", "image")]

    def _pick_clip(slot_idx: int) -> tuple[str, str]:
        if not visual_clips:
            return "", "cover"
        clip = visual_clips[slot_idx % len(visual_clips)]
        cw = int(clip.get("width") or 1080)
        ch = int(clip.get("height") or 1920)
        # Smart out-of-frame protection: landscape media in vertical 9:16 gets contain_blur automatically!
        is_land_clip = cw > ch * 1.18
        fit = "contain_blur" if (is_vertical_canvas and is_land_clip) else "cover"
        return str(clip["media_id"]), fit

    layers: list[dict[str, Any]] = []
    plan = prompt_plan or {}
    prompt_fx = list(plan.get("effects") or [])

    if ref_analysis and ref_analysis.get("moments"):
        meta = ref_analysis.get("video_meta") or {}
        duration_sec = float(meta.get("duration_sec") or 6.0)
        ref_media_id = str(ref_analysis.get("ref_media_id") or "")

        for idx, mom in enumerate(ref_analysis["moments"]):
            mid, auto_fit = _pick_clip(idx)
            # If user hasn't uploaded clips yet, fall back to reference video at exact moment offset!
            use_mid = mid or ref_media_id
            use_offset = 0.0 if mid else float(mom["start_sec"])
            use_fit = auto_fit if mid else "cover"

            fx_combined = list(mom.get("effects") or [])
            if plan.get("prompt") and prompt_fx:
                existing_ids = {f.get("id") for f in fx_combined if isinstance(f, dict)}
                for pf in prompt_fx[:2]:
                    if pf["id"] not in existing_ids:
                        fx_combined.append(pf)

            lay_type = str(mom.get("layout") or "full_frame")
            tr_in = mom.get("transition_in") or {"type": "none", "duration_sec": 0.0}

            if lay_type.startswith("split_"):
                n_pan = 3 if "3" in lay_type else 2
                sp_layout = "3_vertical" if "3" in lay_type else ("horizontal_2" if "horizontal" in lay_type else "2_vertical")
                panels = []
                for pi in range(n_pan):
                    pmid, _ = _pick_clip(idx + pi)
                    panels.append({
                        "media_id": pmid or use_mid,
                        "weight": 1.0,
                        "scale": 1.04,
                        "pan_x": 0.0,
                        "pan_y": 0.0,
                        "offset_sec": use_offset,
                        "speed": 1.0,
                        "mask_anim": "slide_down" if pi % 2 == 0 else "slide_up",
                    })
                layers.append({
                    "id": mom["id"],
                    "slot_index": idx + 1,
                    "name": mom["name"],
                    "type": "split_screen",
                    "layout": sp_layout,
                    "gap_px": 8,
                    "gap_color": "#08080B",
                    "combine_to_full_at": 1.1,
                    "hero_panel": 0,
                    "start_sec": mom["start_sec"],
                    "end_sec": mom["end_sec"],
                    "opacity": 1.0,
                    "panels": panels,
                    "ref_thumb_url": mom.get("thumb_url", ""),
                    "layout_badge": mom.get("layout_badge", "Split-Screen"),
                    "masks": [],
                    "transition_in": tr_in,
                })
            else:
                masks = [mom["mask"]] if mom.get("mask") else []
                layers.append({
                    "id": mom["id"],
                    "slot_index": idx + 1,
                    "name": mom["name"],
                    "type": "video",
                    "media_id": use_mid,
                    "fit_mode": use_fit,
                    "rotation_deg": 0,
                    "flip_h": False,
                    "start_sec": mom["start_sec"],
                    "end_sec": mom["end_sec"],
                    "opacity": 1.0,
                    "scale": 1.0,
                    "pan_x": 0.0,
                    "pan_y": 0.0,
                    "offset_sec": use_offset,
                    "speed": 1.0,
                    "masks": masks,
                    "effects": fx_combined,
                    "addons": [],
                    "transition_in": tr_in,
                    "ref_thumb_url": mom.get("thumb_url", ""),
                    "layout_badge": mom.get("layout_badge", "Full Frame"),
                    "color_summary": mom.get("color_summary", ""),
                })

        # Add all tracked OCR text layers (or override with user's explicit prompt texts!)
        ref_texts = list(ref_analysis.get("texts") or [])
        explicit_prompt_texts = list(plan.get("texts") or []) if plan.get("explicit_texts_found") else []

        if ref_texts:
            for ti, rt in enumerate(ref_texts):
                txt_str = explicit_prompt_texts[ti] if ti < len(explicit_prompt_texts) else rt["text"]
                if rt.get("is_text_mask"):
                    t_mid, _ = _pick_clip(ti)
                    layers.append({
                        "id": rt["id"],
                        "name": f"Text Mask: {txt_str[:18]}",
                        "type": "text_mask",
                        "text": txt_str,
                        "media_id": t_mid or ref_media_id,
                        "font": rt.get("font", "Impact"),
                        "font_weight": rt.get("font_weight", 900),
                        "font_size": rt.get("font_size", 170),
                        "letter_spacing": 6,
                        "tracking_end": 12,
                        "align": "center",
                        "reveal": rt.get("reveal", "none"),
                        "x": rt.get("x", 0.5),
                        "y": rt.get("y", 0.5),
                        "start_sec": rt["start_sec"],
                        "end_sec": rt["end_sec"],
                        "opacity": 1.0,
                        "scale": 1.08,
                        "pan_x": 0.0,
                        "pan_y": 0.0,
                        "offset_sec": 0.0,
                        "stroke_width": 2,
                        "stroke_color": "#FFFFFF",
                        "shadow": True,
                        "effect_label": rt.get("effect_label", "Text Mask"),
                        "masks": [],
                        "transition_in": {"type": "center_out", "duration_sec": 0.35},
                    })
                else:
                    layers.append({
                        "id": rt["id"],
                        "name": f"Text: {txt_str[:18]}",
                        "type": "text",
                        "text": txt_str,
                        "font": rt.get("font", "Montserrat"),
                        "font_weight": rt.get("font_weight", 800),
                        "font_size": rt.get("font_size", 76),
                        "letter_spacing": 3,
                        "align": "center",
                        "color": rt.get("color", "#FFFFFF"),
                        "stroke_color": rt.get("stroke_color", "#000000"),
                        "stroke_width": rt.get("stroke_width", 3),
                        "outline_only": bool(rt.get("outline_only", False)),
                        "knockout": bool(rt.get("knockout", False)),
                        "shadow": True,
                        "reveal": rt.get("reveal", "none"),
                        "text_anim": rt.get("text_anim", "pop_zoom"),
                        "effect_label": rt.get("effect_label", "Pop Scale-In"),
                        "x": rt.get("x", 0.5),
                        "y": rt.get("y", 0.5),
                        "start_sec": rt["start_sec"],
                        "end_sec": rt["end_sec"],
                        "opacity": 1.0,
                        "masks": [],
                        "transition_in": {"type": "none", "duration_sec": 0.1},
                    })
        elif explicit_prompt_texts:
            # Reference reel had no OCR text, but user asked to paste specific texts in prompt!
            seg = duration_sec / len(explicit_prompt_texts)
            for ti, ptxt in enumerate(explicit_prompt_texts):
                layers.append({
                    "id": f"ptxt_{ti + 1:02d}",
                    "name": f"Prompt Text: {ptxt[:18]}",
                    "type": "text",
                    "text": ptxt,
                    "font": "Impact" if ti == 0 else "Montserrat",
                    "font_weight": 900,
                    "font_size": 108 if ti == 0 else 78,
                    "letter_spacing": 5,
                    "align": "center",
                    "color": "#FFFFFF",
                    "stroke_color": "#000000",
                    "stroke_width": 3,
                    "shadow": True,
                    "reveal": "none",
                    "text_anim": "pop_zoom",
                    "effect_label": "Prompt Auto-Placed",
                    "x": 0.5,
                    "y": 0.48 if ti == 0 else 0.78,
                    "start_sec": round(ti * seg, 2),
                    "end_sec": round(min(duration_sec, (ti + 0.88) * seg), 2),
                    "opacity": 1.0,
                    "masks": [],
                    "transition_in": {"type": "none", "duration_sec": 0.1},
                })

        return {
            "title": plan.get("theme_label") or "Exact Ditto Reel Clone",
            "width": out_w,
            "height": out_h,
            "fps": fps,
            "duration_sec": round(duration_sec, 2),
            "background": "#07070A",
            "audio_media_id": audio_media_id,
            "beat_times": beat_times or list(ref_analysis.get("beat_times") or []),
            "layers": layers,
        }

    # ── Mode B: Pure Hinglish / English Prompt-to-Video Beat-Synced Auto-Director ──
    pacing = str(plan.get("pacing") or "medium")
    target_step = 0.90 if pacing == "fast" else (1.55 if pacing == "medium" else 2.30)
    n_clips = max(4, min(16, len(visual_clips) if len(visual_clips) >= 3 else 6))

    # Snap cut points directly onto the selected song's real beat timestamps!
    cut_points: list[float] = [0.0]
    usable_beats = sorted(b for b in (beat_times or []) if b > 0.25)
    if len(usable_beats) >= 3:
        for b in usable_beats:
            if b - cut_points[-1] >= target_step * 0.82:
                cut_points.append(round(b, 3))
            if len(cut_points) >= n_clips + 1:
                break
    while len(cut_points) < n_clips + 1:
        cut_points.append(round(cut_points[-1] + target_step, 2))

    duration_sec = round(cut_points[-1], 2)
    transitions_cycle = list(plan.get("transitions") or ["rect_window_expand", "sliding_mask", "v_split_cut", "center_out"])

    for idx in range(len(cut_points) - 1):
        s_sec = cut_points[idx]
        e_sec = cut_points[idx + 1]
        mid, auto_fit = _pick_clip(idx)
        tr_type = "none" if idx == 0 else transitions_cycle[(idx - 1) % len(transitions_cycle)]
        overlap = 0.0 if idx == 0 else min(0.28, (e_sec - s_sec) * 0.28)

        masks = []
        badge = "Beat-Synced Shot"
        if plan.get("use_window_mask") and idx == 0:
            masks = [{
                "type": "rounded_rect", "mode": "intersect", "animate": True,
                "x": 0.5, "y": 0.5, "x_end": 0.5, "y_end": 0.5,
                "w": 0.64, "h": 0.52, "w_end": 1.0, "h_end": 1.0,
                "radius": 0.04, "feather": 4, "opacity": 1.0, "invert": False,
            }]
            badge = "Expanding Window Mask"

        if plan.get("use_split") and idx == 1 and len(visual_clips) >= 2:
            m_a, _ = _pick_clip(idx)
            m_b, _ = _pick_clip(idx + 1)
            m_c, _ = _pick_clip(idx + 2)
            layers.append({
                "id": f"slot_{idx + 1:02d}",
                "slot_index": idx + 1,
                "name": f"Moment {idx + 1:02d} (Split)",
                "type": "split_screen",
                "layout": "3_vertical",
                "gap_px": 8,
                "gap_color": "#08080B",
                "combine_to_full_at": 0.6,
                "hero_panel": 1,
                "start_sec": round(max(0.0, s_sec - overlap), 2),
                "end_sec": e_sec,
                "opacity": 1.0,
                "panels": [
                    {"media_id": m_a, "weight": 1, "scale": 1.06, "offset_sec": 0, "mask_anim": "slide_down"},
                    {"media_id": m_b, "weight": 1, "scale": 1.06, "offset_sec": 0.3, "mask_anim": "center_expand"},
                    {"media_id": m_c, "weight": 1, "scale": 1.06, "offset_sec": 0.6, "mask_anim": "slide_up"},
                ],
                "layout_badge": "3-Panel Split → Full",
                "masks": [],
                "transition_in": {"type": "multi_panel_reveal", "duration_sec": 0.4},
            })
            continue

        layers.append({
            "id": f"slot_{idx + 1:02d}",
            "slot_index": idx + 1,
            "name": f"Moment {idx + 1:02d}",
            "type": "video",
            "media_id": mid,
            "fit_mode": auto_fit,
            "rotation_deg": 0,
            "flip_h": False,
            "start_sec": round(max(0.0, s_sec - overlap), 2),
            "end_sec": e_sec,
            "opacity": 1.0,
            "scale": 1.0,
            "pan_x": 0.0,
            "pan_y": 0.0,
            "offset_sec": 0.0,
            "speed": 1.0,
            "masks": masks,
            "effects": list(prompt_fx),
            "addons": [],
            "transition_in": {"type": tr_type, "duration_sec": round(max(0.22, overlap + 0.10), 2), "feather": 5},
            "layout_badge": badge,
        })

    # Place prompt texts cleanly across opening, midpoint, and finale!
    p_texts = list(plan.get("texts") or ["EDITION ANKIT"])
    for ti, ptxt in enumerate(p_texts):
        if ti == 0:
            ts0, ts1, ypos = 0.05, min(duration_sec * 0.38, cut_points[min(2, len(cut_points) - 1)]), 0.48
        elif ti == len(p_texts) - 1:
            ts0, ts1, ypos = max(0.3, cut_points[max(1, len(cut_points) - 2)]), duration_sec - 0.05, 0.50
        else:
            frac = ti / max(1, len(p_texts))
            ts0 = round(duration_sec * frac, 2)
            ts1 = round(min(duration_sec, ts0 + target_step * 1.4), 2)
            ypos = 0.78

        if ti == 0 and plan.get("use_text_mask"):
            t_mid, _ = _pick_clip(0)
            layers.append({
                "id": f"ptxt_{ti + 1:02d}",
                "name": f"Text Mask: {ptxt[:18]}",
                "type": "text_mask",
                "text": ptxt,
                "media_id": t_mid,
                "font": "Impact",
                "font_weight": 900,
                "font_size": 185,
                "letter_spacing": 6,
                "tracking_end": 14,
                "align": "center",
                "reveal": "word",
                "x": 0.5,
                "y": 0.5,
                "start_sec": round(ts0, 2),
                "end_sec": round(ts1, 2),
                "opacity": 1.0,
                "scale": 1.1,
                "stroke_width": 2,
                "stroke_color": "#FFFFFF",
                "shadow": True,
                "effect_label": "Text Mask Opening",
                "masks": [],
                "transition_in": {"type": "center_out", "duration_sec": 0.4},
            })
        else:
            layers.append({
                "id": f"ptxt_{ti + 1:02d}",
                "name": f"Title: {ptxt[:18]}",
                "type": "text",
                "text": ptxt,
                "font": "Impact" if ti == 0 else "Montserrat",
                "font_weight": 900,
                "font_size": 112 if ti == 0 else 78,
                "letter_spacing": 5,
                "align": "center",
                "color": "#FFFFFF",
                "stroke_color": "#000000",
                "stroke_width": 3,
                "shadow": True,
                "outline_only": False,
                "knockout": False,
                "reveal": "none",
                "text_anim": "pop_zoom" if ti == 0 else "slide_up",
                "effect_label": "Pop Scale-In" if ti == 0 else "Slide-Up Reveal",
                "x": 0.5,
                "y": ypos,
                "start_sec": round(ts0, 2),
                "end_sec": round(ts1, 2),
                "opacity": 1.0,
                "masks": [],
                "transition_in": {"type": "none", "duration_sec": 0.1},
            })

    return {
        "title": plan.get("theme_label") or "AI Prompt Reel",
        "width": out_w,
        "height": out_h,
        "fps": fps,
        "duration_sec": duration_sec,
        "background": "#07070A",
        "audio_media_id": audio_media_id,
        "beat_times": beat_times,
        "layers": layers,
    }
