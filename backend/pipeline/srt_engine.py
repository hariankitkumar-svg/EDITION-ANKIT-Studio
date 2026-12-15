"""
EDITION ANKIT — Multi-Language & Hinglish Full-Timeline SRT + Word/Sentence Transcript Engine.
Features:
  - Transcribes the FULL reel timeline (not truncated at 30s) using local Whisper-Tiny ONNX
    with REAL <|t|> timestamp tokens + RMS voice-activity onset alignment!
  - Automatically prefers the Kim_Vocal_2 isolated vocal stem when available for ultra-clean
    speech/lyric extraction even over loud background music!
  - Supports 18+ languages including native HINGLISH (Roman Hindi + English), Hindi, English,
    Punjabi, Marathi, Gujarati, Tamil, Telugu, Bengali, Urdu, Spanish, French, German, Arabic, etc.
  - Built-in Devanagari -> Natural Hinglish transliterator + optional Free Live AI polisher/translator.
  - User-selectable Subtitle Modes BEFORE building .SRT:
      * word     : Word-by-Word Pop (1 word per cue, energy-weighted timeline sync)
      * words    : Custom N Words per cue (1–15 words)
      * sentence : Sentence / Max Character Length (12–90 chars, 1 or 2 balanced lines)
  - Supports rebuilding .SRT from a user-edited Full Transcript!
"""
from __future__ import annotations

import json
import math
import re
import subprocess
import urllib.parse
import urllib.request
import wave
from pathlib import Path
from typing import Any

import numpy as np

from backend.pipeline.ffmpeg_utils import get_ffmpeg_exe, probe_video
from backend.tools.deep_video_vision import (
    _decode_bpe_tokens,
    _load_whisper_model,
    _whisper_log_mel,
)

_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

WHISPER_LANG_TOKENS: dict[str, int] = {
    "english": 50259,
    "hindi": 50276,
    "hinglish": 50276,  # Whisper captures Hindi+English speech best with <|hi|> or <|en|>
    "punjabi": 50321,
    "marathi": 50320,
    "gujarati": 50333,
    "tamil": 50287,
    "telugu": 50299,
    "bengali": 50302,
    "urdu": 50290,
    "spanish": 50262,
    "french": 50265,
    "german": 50261,
    "arabic": 50272,
    "japanese": 50266,
    "korean": 50264,
    "portuguese": 50267,
    "russian": 50263,
    "indonesian": 50275,
}

SRT_LANGUAGES = [
    {"key": "hinglish", "label": "Hinglish (Roman Hindi + English)"},
    {"key": "english", "label": "English (Global)"},
    {"key": "hindi", "label": "Hindi (हिन्दी Devanagari)"},
    {"key": "punjabi", "label": "Punjabi (ਪੰਜਾਬੀ)"},
    {"key": "marathi", "label": "Marathi (मराठी)"},
    {"key": "gujarati", "label": "Gujarati (ગુજરાતી)"},
    {"key": "tamil", "label": "Tamil (தமிழ்)"},
    {"key": "telugu", "label": "Telugu (తెలుగు)"},
    {"key": "bengali", "label": "Bengali (বাংলা)"},
    {"key": "urdu", "label": "Urdu (اردو)"},
    {"key": "spanish", "label": "Spanish (Español)"},
    {"key": "french", "label": "French (Français)"},
    {"key": "german", "label": "German (Deutsch)"},
    {"key": "arabic", "label": "Arabic (العربية)"},
    {"key": "japanese", "label": "Japanese (日本語)"},
    {"key": "korean", "label": "Korean (한국어)"},
    {"key": "auto", "label": "Auto-Detect Spoken Language"},
]


# =============================================================================
# 1. BUILT-IN DETERMINISTIC DEVANAGARI -> NATURAL HINGLISH TRANSLITERATOR
# =============================================================================
_DEV_VOWELS = {
    "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo",
    "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
}
_DEV_MATRAS = {
    "ा": "a", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri",
    "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॅ": "e", "ॉ": "o",
}
_DEV_CONSONANTS = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng",
    "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "ny",
    "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
    "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
    "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
    "ष": "sh", "स": "s", "ह": "h", "ळ": "l",
    "क़": "q", "ख़": "kh", "ग़": "gh", "ज़": "z", "ड़": "r", "ढ़": "rh", "फ़": "f",
}
_DEV_EXTRAS = {
    "ं": "n", "ँ": "n", "ः": "h", "।": ".", "॥": ".",
    "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
    "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
}


def devanagari_to_hinglish(text: str) -> str:
    """Converts Devanagari Hindi words into clean conversational Roman Hinglish offline."""
    if not any("\u0900" <= ch <= "\u097f" for ch in text):
        return text
    out: list[str] = []
    n = len(text)
    i = 0
    while i < n:
        ch = text[i]
        # Handle nukta combined consonants
        pair = text[i : i + 2]
        if pair in _DEV_CONSONANTS:
            base = _DEV_CONSONANTS[pair]
            i += 2
        elif ch in _DEV_CONSONANTS:
            base = _DEV_CONSONANTS[ch]
            i += 1
        elif ch in _DEV_VOWELS:
            out.append(_DEV_VOWELS[ch])
            i += 1
            continue
        elif ch in _DEV_EXTRAS:
            out.append(_DEV_EXTRAS[ch])
            i += 1
            continue
        elif ch == "्" or ch == "़":
            i += 1
            continue
        else:
            out.append(ch)
            i += 1
            continue

        # Consonant followed by halant or matra or end-of-word schwa deletion
        nxt = text[i] if i < n else ""
        if nxt == "्":
            out.append(base)
            i += 1
        elif nxt in _DEV_MATRAS:
            out.append(base + _DEV_MATRAS[nxt])
            i += 1
        else:
            # Schwa deletion at word end
            is_end = (i >= n) or (not ("\u0900" <= nxt <= "\u097f")) or nxt in ("।", "॥")
            out.append(base if is_end else base + "a")
    res = "".join(out)
    # Polish common conversational Hindi spellings
    res = re.sub(r"\bhain\b", "hain", res, flags=re.I)
    res = re.sub(r"\s+", " ", res).strip()
    return res


def _polish_or_translate_segments(segments: list[dict[str, Any]], target_lang: str) -> list[dict[str, Any]]:
    """
    Uses Free Live AI (zero API key) to convert segments into crisp natural Hinglish or
    translate into the user's chosen language while preserving exact 1:1 timestamp cues.
    Always falls back cleanly to local transliteration / original text if offline.
    """
    if not segments:
        return segments

    lang = target_lang.lower().strip()
    # First apply offline transliteration for Hinglish so even fallback is super clean
    if lang == "hinglish":
        for seg in segments:
            seg["text"] = devanagari_to_hinglish(seg["text"])

    joined = "\n".join(f"[{i}] {s['text']}" for i, s in enumerate(segments))
    if lang == "hinglish":
        inst = (
            "Rewrite each numbered spoken line into natural, crisp conversational HINGLISH "
            "(Roman Hindi + English like 'kya haal hai bhai, aaj ki reel next level hai'). "
            "Fix any Whisper typos, keep exact meaning, keep exact numbering [0], [1], ... "
            "Do NOT merge or drop lines. Return ONLY the numbered lines."
        )
    elif lang in ("auto", "english"):
        inst = (
            f"Lightly clean up spelling/punctuation of these numbered speech transcript lines in {lang.upper()}. "
            "Do NOT change the meaning or merge lines. Return ONLY the exact numbered lines [0], [1], ..."
        )
    else:
        inst = (
            f"Translate/transcribe each numbered line accurately into natural {lang.upper()} script. "
            "Keep exact numbering [0], [1], ... Do NOT merge or drop any line. Return ONLY the numbered lines."
        )

    payload = {
        "model": "openai",
        "messages": [
            {"role": "system", "content": "You are a precise subtitle & Hinglish captioning specialist."},
            {"role": "user", "content": f"{inst}\n\n{joined}"},
        ],
        "temperature": 0.25,
    }
    try:
        req = urllib.request.Request(
            "https://text.pollinations.ai/openai",
            data=json.dumps(payload).encode("utf-8"),
            method="POST",
            headers={"Content-Type": "application/json", "User-Agent": _UA},
        )
        with urllib.request.urlopen(req, timeout=22) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        out_txt = str(data["choices"][0]["message"]["content"]).strip()
        parsed: dict[int, str] = {}
        for line in out_txt.splitlines():
            m = re.match(r"^\s*\[(\d+)\]\s*(.+)$", line.strip())
            if m:
                parsed[int(m.group(1))] = m.group(2).strip()
        if len(parsed) >= max(1, int(len(segments) * 0.6)):
            for i, seg in enumerate(segments):
                if i in parsed and parsed[i]:
                    txt = parsed[i]
                    if lang == "hinglish":
                        txt = devanagari_to_hinglish(txt)
                    seg["text"] = txt
    except Exception:
        pass
    return segments


# =============================================================================
# 2. FULL-TIMELINE CHUNKED WHISPER-TINY ONNX WITH REAL <|t|> TIMESTAMPS
# =============================================================================
def _decode_whisper_chunk_with_timestamps(
    pcm_chunk: np.ndarray,
    chunk_offset_sec: float,
    chunk_dur_sec: float,
    lang_token: int | None,
) -> list[dict[str, Any]]:
    """Runs Whisper-Tiny ONNX in timestamp mode on a <=30s PCM chunk and returns timed phrases."""
    m = _load_whisper_model()
    if not m:
        return []
    rms = float(np.sqrt(np.mean(pcm_chunk ** 2))) if len(pcm_chunk) else 0.0
    if rms < 0.006:
        return []

    mel = _whisper_log_mel(pcm_chunk)
    enc_hidden = m["enc"].run(None, {"input_features": mel})[0]
    dec = m["dec"]
    dec_in_names = m["dec_inputs"]
    out_names = [o.name for o in dec.get_outputs()]
    has_ucb = "use_cache_branch" in dec_in_names

    # Prompt WITH timestamps enabled (omitting 50363 <|notimestamps|>!)
    # <|startoftranscript|> [lang] <|transcribe|> <|0.00|>
    tokens = [50258, (lang_token or 50259), 50359, 50364]
    eos = 50257

    past = {
        name: np.zeros((1, 6, 0, 64), dtype=np.float32)
        for name in dec_in_names
        if name.startswith("past_key_values.")
    }
    enc_kv: dict[str, np.ndarray] = {}

    for step in range(180):
        inp_ids = np.array([tokens] if step == 0 else [[tokens[-1]]], dtype=np.int64)
        feed: dict[str, Any] = {"input_ids": inp_ids, "encoder_hidden_states": enc_hidden, **past}
        if has_ucb:
            feed["use_cache_branch"] = np.array([step > 0], dtype=bool)
        outs = dec.run(None, feed)
        logits = outs[0][0, -1].copy()

        # Mild repeat-loop guard on text tokens (not timestamps)
        for tid in set(tokens[-10:]):
            if tid < 50257:
                logits[tid] -= 0.95
        nxt = int(np.argmax(logits))
        if nxt == eos:
            break
        tokens.append(nxt)

        for idx_o, oname in enumerate(out_names[1:], start=1):
            if not oname.startswith("present."):
                continue
            pname = oname.replace("present.", "past_key_values.")
            if pname not in past:
                continue
            if ".encoder." in pname:
                if step == 0:
                    enc_kv[pname] = outs[idx_o]
                past[pname] = enc_kv[pname]
            else:
                past[pname] = outs[idx_o]

    # Parse <|t|> ... text ... <|t|> segments!
    raw_seq = tokens[3:]  # starts at <|0.00|> (50364)
    segments: list[dict[str, Any]] = []
    cur_start = 0.0
    cur_text_ids: list[int] = []

    for tid in raw_seq:
        if tid >= 50364:
            t_val = round((tid - 50364) * 0.02, 2)
            if cur_text_ids:
                txt = _decode_bpe_tokens(cur_text_ids, m["id2tok"], m["special_ids"])
                txt = " ".join(txt.split()).strip()
                end_t = max(cur_start + 0.25, min(chunk_dur_sec, t_val if t_val > cur_start else cur_start + 1.8))
                if txt and txt.lower() not in ("[music]", "(music)", "music", "thanks for watching."):
                    segments.append(
                        {
                            "start": round(chunk_offset_sec + cur_start, 3),
                            "end": round(chunk_offset_sec + end_t, 3),
                            "text": txt,
                        }
                    )
                cur_text_ids = []
            cur_start = min(chunk_dur_sec, t_val)
        elif tid < 50257:
            cur_text_ids.append(tid)

    # Flush trailing phrase if Whisper stopped at EOS without a closing timestamp token
    if cur_text_ids:
        txt = _decode_bpe_tokens(cur_text_ids, m["id2tok"], m["special_ids"])
        txt = " ".join(txt.split()).strip()
        if txt and txt.lower() not in ("[music]", "(music)", "music"):
            segments.append(
                {
                    "start": round(chunk_offset_sec + cur_start, 3),
                    "end": round(chunk_offset_sec + chunk_dur_sec, 3),
                    "text": txt,
                }
            )
    return segments


def _extract_full_audio_16k(audio_or_video: Path, work_dir: Path) -> tuple[np.ndarray, float]:
    wav_path = work_dir / "srt_full_16k.wav"
    ffmpeg = get_ffmpeg_exe()
    cmd = [
        ffmpeg, "-y", "-i", str(audio_or_video),
        "-vn", "-ac", "1", "-ar", "16000", "-sample_fmt", "s16",
        str(wav_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0 or not wav_path.exists():
        return np.zeros(0, dtype=np.float32), 0.0
    with wave.open(str(wav_path), "rb") as wf:
        pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    return pcm, len(pcm) / 16000.0


def _pick_best_audio_source(job_dir: Path, source_pref: str, fallback_media: Path) -> tuple[Path, str]:
    """Selects isolated vocals stem (Kim_Vocal_2) when available & audible for cleaner speech SRT."""
    stems_dir = job_dir / "stems"
    vocals_candidates = [
        stems_dir / "vocals.wav",
        stems_dir / "vocals.mp3",
        stems_dir / "vocals_only.wav",
        job_dir / "vocals.wav",
    ]
    master_candidates = [
        stems_dir / "master.wav",
        job_dir / "source.mp4",
        job_dir / "recreated.mp4",
        fallback_media,
    ]
    if source_pref == "vocals":
        for p in vocals_candidates:
            if p.exists() and p.stat().st_size > 2000:
                return p, "Kim_Vocal_2 Isolated Vocals Stem"
    if source_pref == "recreated":
        rec = job_dir / "recreated.mp4"
        if rec.exists() and rec.stat().st_size > 2000:
            return rec, "Recreated Reel Master Audio"
    if source_pref == "auto":
        # Prefer isolated vocals if energetic, else master source
        for p in vocals_candidates:
            if p.exists() and p.stat().st_size > 2000:
                return p, "Auto (Kim_Vocal_2 Isolated Vocals)"
    for p in master_candidates:
        if p and p.exists() and p.stat().st_size > 2000:
            return p, "Original Reel Master Audio"
    return fallback_media, "Reel Audio"


# =============================================================================
# 3. WORD-LEVEL & SENTENCE-LENGTH TIMELINE ALIGNER + SUBRIP (.SRT) FORMATTER
# =============================================================================
def _format_srt_ts(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000.0)))
    hh = ms_total // 3_600_000
    rem = ms_total % 3_600_000
    mm = rem // 60_000
    rem %= 60_000
    ss = rem // 1000
    ms = rem % 1000
    return f"{hh:02d}:{mm:02d}:{ss:02d},{ms:03d}"


def _wrap_lines(text: str, max_chars_per_line: int, max_lines: int) -> str:
    if max_lines <= 1 or len(text) <= max_chars_per_line:
        return text
    words = text.split()
    if len(words) <= 1:
        return text
    # Balanced 2-line split closest to midpoint
    mid = len(text) / 2.0
    best_idx = 1
    best_diff = 1e9
    acc = 0
    for i in range(1, len(words)):
        acc += len(words[i - 1]) + (1 if i > 1 else 0)
        diff = abs(acc - mid)
        if diff < best_diff:
            best_diff = diff
            best_idx = i
    line1 = " ".join(words[:best_idx]).strip()
    line2 = " ".join(words[best_idx:]).strip()
    return f"{line1}\n{line2}" if line2 else line1


def _segment_energy_weights(pcm: np.ndarray, start_s: float, end_s: float, n_bins: int) -> list[float]:
    """Computes normalized voice energy weights across n_bins inside [start_s, end_s] for tighter word timing."""
    if n_bins <= 1 or len(pcm) == 0:
        return [1.0] * max(1, n_bins)
    i0 = max(0, min(len(pcm) - 1, int(start_s * 16000)))
    i1 = max(i0 + 1, min(len(pcm), int(end_s * 16000)))
    seg = pcm[i0:i1]
    edges = np.linspace(0, len(seg), n_bins + 1, dtype=int)
    vals = []
    for k in range(n_bins):
        sl = seg[edges[k] : max(edges[k] + 1, edges[k + 1])]
        rms = float(np.sqrt(np.mean(sl ** 2))) if len(sl) else 0.0
        vals.append(0.45 + min(1.5, rms * 6.0))
    return vals


def build_cues_from_segments(
    segments: list[dict[str, Any]],
    pcm: np.ndarray,
    *,
    mode: str = "words",       # "word" (1 word) | "words" (N words) | "sentence" (max_chars)
    words_per_cue: int = 3,
    max_chars: int = 38,
    max_lines: int = 2,
    uppercase: bool = False,
) -> list[dict[str, Any]]:
    """Splits timed transcript segments into exact word-level or sentence-length timeline cues."""
    cues: list[dict[str, Any]] = []
    m = mode.lower().strip()
    w_lim = 1 if m == "word" else max(1, min(20, int(words_per_cue)))
    c_lim = max(8, min(100, int(max_chars)))
    l_lim = max(1, min(2, int(max_lines)))

    for seg in segments:
        txt = " ".join(str(seg.get("text") or "").split()).strip()
        if not txt:
            continue
        if uppercase:
            txt = txt.upper()
        st = float(seg["start"])
        en = max(st + 0.25, float(seg["end"]))
        dur = en - st
        words = txt.split()
        if not words:
            continue

        groups: list[str] = []
        if m in ("word", "words"):
            for i in range(0, len(words), w_lim):
                groups.append(" ".join(words[i : i + w_lim]))
        else:
            # Sentence / character-length mode (respecting punctuation & char limit)
            buf: list[str] = []
            for w in words:
                candidate = (" ".join(buf + [w])).strip()
                if buf and (len(candidate) > c_lim):
                    groups.append(" ".join(buf))
                    buf = [w]
                else:
                    buf.append(w)
                    if len(candidate) >= int(c_lim * 0.55) and w[-1:] in ".!?,।":
                        groups.append(" ".join(buf))
                        buf = []
            if buf:
                groups.append(" ".join(buf))

        # Distribute segment duration smoothly across groups using char weight + audio energy!
        e_weights = _segment_energy_weights(pcm, st, en, len(groups))
        weights = [max(2.0, len(g) * 0.72 + 2.2) * (0.65 + 0.35 * ew) for g, ew in zip(groups, e_weights)]
        total_w = sum(weights) or 1.0
        cur = st
        for idx_g, (g_txt, wt) in enumerate(zip(groups, weights)):
            g_dur = dur * (wt / total_w)
            nxt_t = en if idx_g == len(groups) - 1 else min(en, cur + max(0.14, g_dur))
            formatted_txt = _wrap_lines(g_txt, max(10, c_lim // (2 if l_lim == 2 and len(g_txt) > c_lim * 0.6 else 1)), l_lim) if m == "sentence" else g_txt
            cues.append(
                {
                    "index": len(cues) + 1,
                    "start": round(cur, 3),
                    "end": round(max(cur + 0.12, nxt_t), 3),
                    "start_srt": _format_srt_ts(cur),
                    "end_srt": _format_srt_ts(max(cur + 0.12, nxt_t)),
                    "text": formatted_txt,
                }
            )
            cur = nxt_t

    # Ensure strictly monotonic non-overlapping SRT cues
    for i in range(len(cues) - 1):
        if cues[i]["end"] > cues[i + 1]["start"]:
            mid = round((cues[i]["end"] + cues[i + 1]["start"]) * 0.5, 3)
            cues[i]["end"] = max(cues[i]["start"] + 0.1, mid)
            cues[i]["end_srt"] = _format_srt_ts(cues[i]["end"])
            cues[i + 1]["start"] = cues[i]["end"]
            cues[i + 1]["start_srt"] = _format_srt_ts(cues[i + 1]["start"])

    return cues


def render_srt_string(cues: list[dict[str, Any]]) -> str:
    blocks = []
    for idx, c in enumerate(cues, start=1):
        blocks.append(f"{idx}\n{c['start_srt']} --> {c['end_srt']}\n{c['text']}\n")
    return "\n".join(blocks).strip() + ("\n" if blocks else "")


# =============================================================================
# 4. MASTER PUBLIC ENTRYPOINT FOR REEL RECREATE TIMELINE SRT GENERATOR
# =============================================================================
def generate_reel_timeline_srt(
    job_dir: Path,
    media_path: Path,
    *,
    language: str = "hinglish",
    mode: str = "words",           # "word" | "words" | "sentence"
    words_per_cue: int = 3,
    max_chars: int = 36,
    max_lines: int = 2,
    audio_source: str = "auto",    # "auto" | "vocals" | "master" | "recreated"
    uppercase: bool = False,
    custom_transcript: str = "",
    force_retranscribe: bool = False,
) -> dict[str, Any]:
    """
    Analyses the ENTIRE reel audio timeline, extracts full timestamped speech in ANY language
    (including Hinglish!), applies the user's exact Word/Sentence length settings, and saves
    both captions.srt & transcript.txt right inside the Reel Recreate job folder (ready for
    After Effects .AEP, Premiere Pro, DaVinci Resolve, CapCut & direct download!).
    """
    lang = language.lower().strip() or "hinglish"
    chosen_audio, source_label = _pick_best_audio_source(job_dir, audio_source, media_path)
    pcm, total_dur = _extract_full_audio_16k(chosen_audio, job_dir)

    # If auto-picked vocal stem turned out nearly silent (instrumental-only reel), retry master audio
    if audio_source == "auto" and (len(pcm) == 0 or float(np.sqrt(np.mean(pcm ** 2))) < 0.008):
        fallback_p = job_dir / "source.mp4"
        if fallback_p.exists() and fallback_p != chosen_audio:
            pcm, total_dur = _extract_full_audio_16k(fallback_p, job_dir)
            source_label = "Original Reel Master Audio (Fallback)"

    if total_dur <= 0.1:
        try:
            total_dur = float(probe_video(media_path).get("duration") or 10.0)
        except Exception:
            total_dur = 10.0

    # Cache raw Whisper timed segments per (audio_source, lang_family) so tweaking word/sentence length is INSTANT!
    raw_cache_key = f"srt_raw_{lang}_{Path(chosen_audio).stem}.json"
    raw_cache_path = job_dir / raw_cache_key
    segments: list[dict[str, Any]] = []

    if custom_transcript.strip():
        # User edited the full transcript manually -> map cleanly across real active speech span!
        clean_lines = [ln.strip() for ln in custom_transcript.strip().splitlines() if ln.strip()]
        full_words = " ".join(clean_lines).split()
        # Detect active audio start/end so silence at head/tail isn't wasted
        active_start, active_end = 0.0, total_dur
        if len(pcm) > 1600:
            win = 1600  # 100ms
            env = np.array([float(np.sqrt(np.mean(pcm[i : i + win] ** 2))) for i in range(0, len(pcm), win)])
            nz = np.where(env > 0.015)[0]
            if len(nz) >= 2:
                active_start = max(0.0, float(nz[0]) * 0.1)
                active_end = min(total_dur, float(nz[-1] + 1) * 0.1)
        if active_end - active_start < 1.0:
            active_start, active_end = 0.0, total_dur
        segments = [{"start": round(active_start, 3), "end": round(active_end, 3), "text": " ".join(full_words)}]
    else:
        if raw_cache_path.exists() and not force_retranscribe:
            try:
                segments = json.loads(raw_cache_path.read_text(encoding="utf-8"))
            except Exception:
                segments = []

        if not segments and len(pcm) > 0:
            # Chunk full audio into 28-second windows so even 3-minute videos get 100% full timeline SRT!
            chunk_sec = 28.0
            chunk_samples = int(chunk_sec * 16000)
            lang_tok = WHISPER_LANG_TOKENS.get(lang, 50259)
            offset_samples = 0
            while offset_samples < len(pcm):
                sl = pcm[offset_samples : offset_samples + chunk_samples]
                if len(sl) < 1600:
                    break
                off_s = offset_samples / 16000.0
                dur_s = len(sl) / 16000.0
                chunk_segs = _decode_whisper_chunk_with_timestamps(sl, off_s, dur_s, lang_tok)
                # If Hinglish produced empty/weak text with <|hi|>, try <|en|> as well
                if not chunk_segs and lang == "hinglish":
                    chunk_segs = _decode_whisper_chunk_with_timestamps(sl, off_s, dur_s, 50259)
                segments.extend(chunk_segs)
                offset_samples += chunk_samples

            if segments:
                segments = _polish_or_translate_segments(segments, lang)
                try:
                    raw_cache_path.write_text(json.dumps(segments, ensure_ascii=False, indent=2), encoding="utf-8")
                except Exception:
                    pass

    # If the reel was pure instrumental music with zero speech detected, provide clear honest feedback
    if not segments:
        segments = [
            {
                "start": 0.0,
                "end": round(min(total_dur, 3.0), 3),
                "text": "[Instrumental / No spoken dialogue detected — type your lyrics or transcript below & click Rebuild SRT!]",
            }
        ]

    cues = build_cues_from_segments(
        segments,
        pcm,
        mode=mode,
        words_per_cue=words_per_cue,
        max_chars=max_chars,
        max_lines=max_lines,
        uppercase=uppercase,
    )

    srt_content = render_srt_string(cues)
    full_transcript = " ".join(s["text"] for s in segments).strip()

    srt_path = job_dir / "captions.srt"
    txt_path = job_dir / "transcript.txt"
    srt_path.write_text(srt_content, encoding="utf-8")
    txt_path.write_text(full_transcript + "\n", encoding="utf-8")

    return {
        "language": lang,
        "mode": mode,
        "words_per_cue": 1 if mode == "word" else int(words_per_cue),
        "max_chars": int(max_chars),
        "max_lines": int(max_lines),
        "audio_source_used": source_label,
        "duration_sec": round(total_dur, 2),
        "cue_count": len(cues),
        "word_count": len(full_transcript.split()),
        "full_transcript": full_transcript,
        "srt_content": srt_content,
        "srt_relpath": "captions.srt",
        "transcript_relpath": "transcript.txt",
        "cues": cues,
    }
