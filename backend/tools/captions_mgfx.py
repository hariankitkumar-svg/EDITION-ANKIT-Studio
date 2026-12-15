"""
EDITION ANKIT — Upgraded 6-Tab Premium Hinglish Auto Captions + AE .JSX Exporter,
Intro Create, Motion Graphics & Thumbnail Studio.

6 Caption Tabs (Directly matching all styles from the reference videos):
  - Standard (8 viral Hinglish/English presets: Marble Glass, Shines, Your Story, Your Biggest,
              Main Character Red, Does NOT Mean, Neon Highlight, Classic Bold)
  - 3D1 (Front 3D Extrusion: Boost Property, Professional Look, In A Few Clicks, Chrome 3D)
  - 3D2 (Wall Perspectives: FOCUS Yellow, Stay Focused Blue, Make It Happen Red, Build Your Own Story)
  - 3D3 (Angles: Ground Perspective, Right Wall, Corner Pop, Vertical Column)
  - Cinematic (Movie Titles: Shadow Strike, The Lost Compass, Fading Echoes, Beneath The Sky)
  - Important Words (Documentary Power-Word Highlighter in Neon Red/Gold)
Plus: Real Audio SFX (Pop / Whoosh / Click) on caption appear + Native Editable After Effects .JSX export!
"""
from __future__ import annotations

import json
import math
import subprocess
import wave
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from backend.pipeline.ffmpeg_utils import get_ffmpeg_exe, probe_video, run_ffmpeg
from backend.tools.smart_clean import _detect_speech_intervals, _extract_mono_pcm

CAPTION_STYLES: dict[str, dict[str, Any]] = {
    # --- TAB 1: STANDARD ---
    "std_marble": {"tab": "standard", "name": "Marble Glass", "sample": "Marble Glow", "fg": (255, 255, 255), "accent": (180, 205, 255), "stroke": (12, 16, 28), "slant": 0.0, "tilt": 0.0, "extrude": 4, "upper": False, "box": True},
    "std_main_char": {"tab": "standard", "name": "Main Character Red", "sample": "MAIN CHARACTER", "fg": (255, 42, 75), "accent": (255, 255, 255), "stroke": (14, 6, 8), "slant": -0.06, "tilt": 0.0, "extrude": 5, "upper": True},
    "std_does_not": {"tab": "standard", "name": "Does NOT Mean", "sample": "DOES NOT MEAN", "fg": (255, 255, 255), "accent": (255, 42, 75), "stroke": (10, 10, 14), "slant": 0.0, "tilt": 0.0, "extrude": 6, "upper": True},
    "std_biggest": {"tab": "standard", "name": "Your Biggest", "sample": "your biggest", "fg": (255, 214, 10), "accent": (255, 255, 255), "stroke": (16, 12, 6), "slant": -0.08, "tilt": 0.0, "extrude": 4, "upper": False},
    "std_shines": {"tab": "standard", "name": "Shines Ice", "sample": "SHINES BRIGHT", "fg": (180, 205, 255), "accent": (255, 255, 255), "stroke": (10, 18, 36), "slant": 0.0, "tilt": 0.0, "extrude": 4, "upper": True},
    "std_story": {"tab": "standard", "name": "Your Story", "sample": "Your Story", "fg": (255, 255, 255), "accent": (255, 90, 115), "stroke": (12, 12, 15), "slant": -0.10, "tilt": 0.0, "extrude": 3, "upper": False},
    # --- TAB 2: 3D1 (Front Solid 3D Extrusion) ---
    "d1_boost": {"tab": "3d1", "name": "Boost 3D Gold", "sample": "BOOST REACH", "fg": (255, 214, 10), "accent": (255, 255, 255), "stroke": (15, 14, 10), "slant": 0.0, "tilt": 0.0, "extrude": 11, "upper": True},
    "d1_clicks": {"tab": "3d1", "name": "In A Few Clicks", "sample": "IN A FEW CLICKS", "fg": (255, 255, 255), "accent": (255, 214, 10), "stroke": (12, 12, 14), "slant": 0.0, "tilt": 0.0, "extrude": 12, "upper": True},
    "d1_pro": {"tab": "3d1", "name": "Professional 3D", "sample": "PRO LOOK", "fg": (255, 42, 75), "accent": (255, 255, 255), "stroke": (18, 8, 12), "slant": 0.0, "tilt": 0.0, "extrude": 12, "upper": True},
    "d1_chrome": {"tab": "3d1", "name": "Chrome Ice 3D", "sample": "CHROME 3D", "fg": (180, 205, 255), "accent": (90, 140, 255), "stroke": (8, 14, 34), "slant": -0.08, "tilt": 0.0, "extrude": 13, "upper": True},
    # --- TAB 3: 3D2 (Wall Angle Perspectives) ---
    "d2_focus": {"tab": "3d2", "name": "FOCUS Yellow", "sample": "FOCUS", "fg": (255, 214, 10), "accent": (255, 255, 255), "stroke": (10, 10, 12), "slant": -0.14, "tilt": -0.06, "extrude": 9, "upper": True},
    "d2_blue": {"tab": "3d2", "name": "Stay Focused Blue", "sample": "Stay Focused", "fg": (83, 168, 255), "accent": (180, 205, 255), "stroke": (8, 14, 28), "slant": 0.14, "tilt": 0.06, "extrude": 8, "upper": False},
    "d2_red": {"tab": "3d2", "name": "Make It Happen Red", "sample": "MAKE IT HAPPEN", "fg": (255, 42, 75), "accent": (255, 255, 255), "stroke": (20, 6, 10), "slant": -0.12, "tilt": -0.05, "extrude": 9, "upper": True},
    "d2_story": {"tab": "3d2", "name": "Build Your Story", "sample": "Build Your Story", "fg": (245, 245, 250), "accent": (255, 42, 75), "stroke": (15, 15, 18), "slant": 0.10, "tilt": -0.04, "extrude": 7, "upper": False},
    # --- TAB 4: 3D3 (Ground / Wall / Corner / Column) ---
    "d3_ground": {"tab": "3d3", "name": "3D Ground Slant", "sample": "CHANGE PERSPECTIVE", "fg": (255, 214, 10), "accent": (255, 255, 255), "stroke": (12, 12, 14), "slant": -0.28, "tilt": -0.08, "extrude": 10, "upper": True},
    "d3_wall": {"tab": "3d3", "name": "3D Right Wall", "sample": "TO FIT INTO", "fg": (255, 195, 30), "accent": (180, 205, 255), "stroke": (12, 12, 16), "slant": 0.20, "tilt": 0.09, "extrude": 9, "upper": True},
    "d3_corner": {"tab": "3d3", "name": "3D Corner Pop", "sample": "REALLY EASY", "fg": (255, 42, 75), "accent": (255, 214, 10), "stroke": (16, 8, 10), "slant": 0.18, "tilt": -0.09, "extrude": 10, "upper": True},
    "d3_column": {"tab": "3d3", "name": "3D Column Neon", "sample": "ENVIRONMENTS", "fg": (255, 65, 95), "accent": (180, 205, 255), "stroke": (10, 10, 14), "slant": -0.22, "tilt": 0.08, "extrude": 9, "upper": True},
    # --- TAB 5: CINEMATIC TITLES ---
    "cin_shadow": {"tab": "cinematic", "name": "Shadow Strike", "sample": "SHADOW STRIKE", "fg": (255, 42, 75), "accent": (255, 255, 255), "stroke": (8, 4, 6), "slant": 0.0, "tilt": 0.0, "extrude": 5, "upper": True},
    "cin_compass": {"tab": "cinematic", "name": "The Lost Compass", "sample": "THE LOST COMPASS", "fg": (245, 208, 118), "accent": (255, 255, 255), "stroke": (14, 12, 8), "slant": 0.0, "tilt": 0.0, "extrude": 3, "upper": True},
    "cin_echoes": {"tab": "cinematic", "name": "Fading Echoes", "sample": "FADING ECHOES", "fg": (255, 255, 255), "accent": (180, 205, 255), "stroke": (10, 12, 18), "slant": 0.0, "tilt": 0.0, "extrude": 2, "upper": True},
    "cin_sky": {"tab": "cinematic", "name": "Beneath The Sky", "sample": "BENEATH THE SKY", "fg": (180, 205, 255), "accent": (255, 255, 255), "stroke": (8, 12, 22), "slant": -0.05, "tilt": 0.0, "extrude": 3, "upper": False},
    # --- TAB 6: IMPORTANT WORDS ---
    "imp_doc": {"tab": "important", "name": "Documentary Highlight", "sample": "KEY WORDS POP", "fg": (255, 255, 255), "accent": (255, 42, 75), "stroke": (10, 10, 14), "slant": 0.0, "tilt": 0.0, "extrude": 5, "upper": True, "important_only": True},
    # Backward compatibility alias
    "slanted_3d": {"tab": "3d3", "name": "3D Slanted", "sample": "3D SLANTED", "fg": (255, 42, 75), "accent": (255, 255, 255), "stroke": (15, 10, 12), "slant": -0.22, "tilt": -0.05, "extrude": 8, "upper": True},
}

STOP_WORDS = {"the", "a", "an", "is", "are", "was", "to", "of", "in", "on", "for", "and", "or", "ka", "ki", "ke", "hai", "hain", "ko", "se", "me", "ye", "vo", "toh"}


def _load_bold_font(size: int, text: str = "") -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    has_non_latin = any(ord(ch) > 0x024F for ch in (text or ""))
    if has_non_latin:
        candidates = [
            "C:/Windows/Fonts/NirmalaB.ttf",
            "C:/Windows/Fonts/Nirmala.ttf",
            "C:/Windows/Fonts/arialuni.ttf",
            "C:/Windows/Fonts/segoeuib.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
        ]
    else:
        candidates = [
            "C:/Windows/Fonts/impact.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
            "C:/Windows/Fonts/segoeuib.ttf",
            "C:/Windows/Fonts/calibrib.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


def _format_srt_ts(sec: float) -> str:
    ms = int(round((sec % 1.0) * 1000))
    s = int(sec) % 60
    m = (int(sec) // 60) % 60
    h = int(sec) // 3600
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def _build_caption_chunks(
    transcript: str,
    intervals: list[tuple[float, float]],
    duration: float,
    words_per_chunk: int = 3,
    important_only: bool = False,
) -> list[dict[str, Any]]:
    words = [w for w in transcript.strip().split() if w]
    if not words:
        words = ["EDITION", "ANKIT", "STUDIO", "NEXT", "LEVEL", "3D", "CAPTIONS", "PURE", "PRECISION"]

    if important_only:
        filtered = [w for w in words if w.lower().strip(".,!?") not in STOP_WORDS and len(w.strip(".,!?")) >= 4]
        if filtered:
            words = filtered
        words_per_chunk = min(2, max(1, words_per_chunk))

    chunks_text = [" ".join(words[i : i + words_per_chunk]) for i in range(0, len(words), words_per_chunk)]
    total_speech = sum(max(0.2, e - s) for s, e in intervals) or duration
    n_chunks = len(chunks_text)

    timeline: list[dict[str, Any]] = []
    if len(intervals) == 1:
        s0, e0 = intervals[0]
        step = (e0 - s0) / max(1, n_chunks)
        for i, txt in enumerate(chunks_text):
            timeline.append({"start": round(s0 + i * step, 3), "end": round(s0 + (i + 1) * step, 3), "text": txt})
    else:
        cursor = 0
        for idx, (s, e) in enumerate(intervals):
            share = max(1, int(round(((e - s) / total_speech) * n_chunks)))
            sub = chunks_text[cursor:] if idx == len(intervals) - 1 else chunks_text[cursor : cursor + share]
            cursor += len(sub)
            if not sub:
                continue
            step = (e - s) / len(sub)
            for j, txt in enumerate(sub):
                timeline.append({"start": round(s + j * step, 3), "end": round(s + (j + 1) * step, 3), "text": txt})
        if not timeline:
            step = duration / max(1, n_chunks)
            for i, txt in enumerate(chunks_text):
                timeline.append({"start": round(i * step, 3), "end": round((i + 1) * step, 3), "text": txt})
    return timeline


def _overlay_rgba_onto_bgr(frame_bgr: np.ndarray, overlay_rgba: np.ndarray) -> np.ndarray:
    alpha = overlay_rgba[:, :, 3:4].astype(np.float32) / 255.0
    fg_bgr = overlay_rgba[:, :, [2, 1, 0]].astype(np.float32)
    blended = frame_bgr.astype(np.float32) * (1.0 - alpha) + fg_bgr * alpha
    return np.clip(blended, 0, 255).astype(np.uint8)


def _render_caption_overlay(
    w: int,
    h: int,
    text: str,
    style_key: str,
    font_scale: float,
    y_pct: float,
    pop_progress: float,
    depth_mult: float = 1.0,
) -> np.ndarray:
    st = CAPTION_STYLES.get(style_key, CAPTION_STYLES["d3_ground"])
    display = text.upper() if st["upper"] else text
    base_sz = max(24, int(min(w, h) * 0.082 * font_scale))
    pop = 1.0 + 0.12 * math.exp(-pop_progress * 9.0) * math.sin(pop_progress * 18.0)
    cur_sz = max(18, int(base_sz * pop))
    font = _load_bold_font(cur_sz, display)

    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    words = display.split()
    lines = [" ".join(words)]
    if len(words) >= 3 and len(display) > 13:
        mid = len(words) // 2
        lines = [" ".join(words[:mid]), " ".join(words[mid:])]

    # Auto-fit font size so captions NEVER clip outside left/right edges!
    max_allowed_w = int(w * 0.86)
    for _ in range(8):
        max_line_w = max((draw.textbbox((0, 0), ln, font=font)[2] - draw.textbbox((0, 0), ln, font=font)[0]) for ln in lines)
        if max_line_w <= max_allowed_w or cur_sz <= 18:
            break
        cur_sz = max(18, int(cur_sz * (max_allowed_w / max(1, max_line_w)) * 0.96))
        font = _load_bold_font(cur_sz, display)

    line_h = int(cur_sz * 1.18)
    total_h = line_h * len(lines)
    start_y = int(h * y_pct - total_h * 0.5)
    extrude = max(1, int(round(int(st["extrude"]) * depth_mult)))
    stroke_w = max(3, int(base_sz * 0.085))

    if st.get("box"):
        pad_x, pad_y = 24, 14
        max_tw = max(draw.textbbox((0, 0), ln, font=font)[2] for ln in lines)
        bx0 = max(12, (w - max_tw) // 2 - pad_x)
        bx1 = min(w - 12, (w + max_tw) // 2 + pad_x)
        draw.rounded_rectangle([bx0, start_y - pad_y, bx1, start_y + total_h + pad_y], radius=16, fill=(14, 16, 22, 185), outline=(255, 255, 255, 55), width=2)

    for li, line in enumerate(lines):
        bbox = draw.textbbox((0, 0), line, font=font)
        tw = bbox[2] - bbox[0]
        tx = (w - tw) // 2
        ty = start_y + li * line_h

        for d in range(extrude, 0, -1):
            draw.text((tx + d, ty + d), line, font=font, fill=(10, 10, 14, 220), stroke_width=stroke_w, stroke_fill=(10, 10, 14, 220))

        color = st["fg"] if li == 0 else st["accent"]
        draw.text((tx, ty), line, font=font, fill=(*color, 255), stroke_width=stroke_w, stroke_fill=(*st["stroke"], 255))

    rgba = np.array(canvas)
    slant = float(st.get("slant", 0.0))
    tilt = float(st.get("tilt", 0.0))
    if abs(slant) > 0.01 or abs(tilt) > 0.01:
        cx, cy = w * 0.5, h * y_pct
        M = np.array([[1.0, slant, -slant * cy], [tilt, 1.0, -tilt * cx]], dtype=np.float32)
        rgba = cv2.warpAffine(rgba, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    return rgba


def _build_caption_ae_jsx(
    chunks: list[dict[str, Any]],
    meta: dict[str, Any],
    style_key: str,
    y_pct: float,
    video_filename: str = "",
) -> str:
    st = CAPTION_STYLES.get(style_key, CAPTION_STYLES["d3_ground"])
    fg_norm = [round(c / 255.0, 3) for c in st["fg"]]
    payload = {
        "compName": f"EDITION_ANKIT_Captions_{style_key}",
        "width": int(meta["width"]),
        "height": int(meta["height"]),
        "fps": float(meta["fps"] or 30.0),
        "duration": max(1.0, float(meta["duration"] or 5.0)),
        "yPos": int(meta["height"] * y_pct),
        "color": fg_norm,
        "is3D": st["tab"] in ("3d1", "3d2", "3d3"),
        "slantDeg": round(float(st.get("slant", 0.0)) * 55.0, 1),
        "videoFilename": video_filename,
        "chunks": chunks,
    }
    return f"""// EDITION ANKIT — Crash-Proof Native After Effects 3D Captions Builder (.jsx -> .aep)
(function() {{
    app.beginUndoGroup("EDITION ANKIT 3D Captions");
    var D = {json.dumps(payload, indent=2)};
    var scriptDir = new File($.fileName).parent;
    var proj = app.project || app.newProject();
    var comp = proj.items.addComp(D.compName, D.width, D.height, 1.0, D.duration, D.fps);
    try {{ comp.openInViewer(); }} catch (e) {{}}

    // Import source video onto bottom layer if present
    try {{
        if (D.videoFilename) {{
            var vFile = new File(scriptDir.fsName + "/" + D.videoFilename);
            if (vFile.exists) {{
                var vItem = proj.importFile(new ImportOptions(vFile));
                var vLayer = comp.layers.add(vItem);
                vLayer.startTime = 0;
            }}
        }}
    }} catch (vidErr) {{}}

    var maxC = Math.min(D.chunks.length, 240);
    for (var i = 0; i < maxC; i++) {{
        try {{
            var c = D.chunks[i];
            var txt = String(c.text || "").replace(/\\r/g, "");
            if (!txt) continue;
            var layer = comp.layers.addText(txt);
            layer.name = "CAP_" + (i + 1) + "_" + txt.replace(/\\n/g, " ").substring(0, 18);
            var cS = Math.max(0, Number(c.start || 0));
            var cE = Math.min(D.duration, Math.max(cS + 0.14, Number(c.end || (cS + 1.0))));
            layer.inPoint = cS;
            layer.outPoint = cE;
            if (D.is3D) {{
                try {{
                    layer.threeDLayer = true;
                    layer.property("ADBE Transform Group").property("ADBE Orientation").setValue([0, D.slantDeg, 0]);
                }} catch (d3Err) {{}}
            }}
            try {{
                var pos = layer.property("ADBE Transform Group").property("ADBE Position");
                pos.setValue(D.is3D ? [D.width * 0.5, D.yPos, 0] : [D.width * 0.5, D.yPos]);
            }} catch (posErr) {{}}
            try {{
                var tdProp = layer.property("ADBE Text Properties").property("ADBE Text Document");
                var td = tdProp.value;
                td.fontSize = Math.round(Math.min(D.width, D.height) * 0.072);
                td.fillColor = D.color;
                td.applyStroke = true;
                td.strokeColor = [0.04, 0.04, 0.05];
                td.strokeWidth = Math.max(3, Math.round(Math.min(D.width, D.height) * 0.005));
                td.justification = ParagraphJustification.CENTER_JUSTIFY;
                tdProp.setValue(td);
            }} catch (tdErr) {{}}
            try {{
                var sc = layer.property("ADBE Transform Group").property("ADBE Scale");
                sc.setValueAtTime(cS, D.is3D ? [82, 82, 100] : [82, 82]);
                sc.setValueAtTime(Math.min(cE, cS + 0.11), D.is3D ? [104, 104, 100] : [104, 104]);
                sc.setValueAtTime(Math.min(cE, cS + 0.20), D.is3D ? [100, 100, 100] : [100, 100]);
            }} catch (scErr) {{}}
        }} catch (cueErr) {{}}
    }}
    app.endUndoGroup();
    try {{
        var outAep = new File(scriptDir.fsName + "/EDITION_ANKIT_Captions.aep");
        proj.save(outAep);
    }} catch (saveErr) {{}}
}})();
"""


def run_auto_captions(
    video_path: Path,
    work_dir: Path,
    *,
    transcript: str = "",
    language: str = "hinglish",
    style_key: str = "d3_ground",
    font_scale: float = 1.0,
    y_pct: float = 0.72,
    words_per_chunk: int = 3,
    depth_mult: float = 1.0,
    sound_fx: str = "none",
) -> dict[str, Any]:
    from backend.pipeline.srt_engine import generate_reel_timeline_srt

    meta = probe_video(video_path)
    fps = float(meta["fps"] or 30.0)
    dur = float(meta["duration"] or 5.0)
    w, h = int(meta["width"]), int(meta["height"])
    scale_cap = min(1.0, 1080.0 / max(w, h))
    out_w = max(2, int(round(w * scale_cap)) & ~1)
    out_h = max(2, int(round(h * scale_cap)) & ~1)

    st_cfg = CAPTION_STYLES.get(style_key, CAPTION_STYLES["d3_ground"])
    # REAL Whisper AI Speech-to-Text + Multi-Language / Hinglish timeline alignment!
    srt_res = generate_reel_timeline_srt(
        work_dir,
        video_path,
        language=language or "hinglish",
        mode="word" if words_per_chunk <= 1 else "words",
        words_per_cue=max(1, int(words_per_chunk)),
        audio_source="master",
        uppercase=bool(st_cfg.get("upper")),
        custom_transcript=transcript.strip(),
    )
    chunks = srt_res["cues"]
    if st_cfg.get("important_only") and chunks:
        filtered = [c for c in chunks if any(wd.lower().strip(".,!?") not in STOP_WORDS and len(wd.strip(".,!?")) >= 4 for wd in c["text"].split())]
        if filtered:
            chunks = filtered

    # Export .SRT & Native Editable After Effects .JSX (with source video bundled!)
    srt_path = work_dir / "edition_ankit_captions.srt"
    srt_path.write_text(srt_res["srt_content"], encoding="utf-8")

    jsx_path = work_dir / "edition_ankit_captions_AE.jsx"
    jsx_path.write_text(_build_caption_ae_jsx(chunks, meta, style_key, y_pct, video_filename=video_path.name), encoding="utf-8")

    # Optional Sound FX on caption pops
    audio_input_path = video_path
    if sound_fx in ("pop", "whoosh"):
        from backend.tools.video_tools import _synth_sfx

        sr_a = 44100
        mix_wav = work_dir / "cap_sfx_mix.wav"
        if meta["has_audio"]:
            base_w = work_dir / "cap_base.wav"
            run_ffmpeg(["-i", str(video_path), "-vn", "-acodec", "pcm_s16le", "-ar", str(sr_a), "-ac", "2", str(base_w)])
            with wave.open(str(base_w), "rb") as wf:
                stereo = (np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0).reshape(-1, 2).copy()
        else:
            stereo = np.zeros((max(1, int(dur * sr_a)), 2), dtype=np.float32)
        sfx = _synth_sfx(sound_fx, sr_a) * 0.45
        for ch in chunks:
            i0 = int(ch["start"] * sr_a)
            i1 = min(len(stereo), i0 + len(sfx))
            if i1 > i0:
                stereo[i0:i1, 0] += sfx[: i1 - i0]
                stereo[i0:i1, 1] += sfx[: i1 - i0]
        stereo = np.nan_to_num(stereo, nan=0.0)
        with wave.open(str(mix_wav), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(sr_a)
            wf.writeframes((np.clip(stereo, -1.0, 1.0) * 32767.0).astype(np.int16).tobytes())
        audio_input_path = mix_wav

    out_mp4 = work_dir / "captioned_output.mp4"
    cmd = [
        get_ffmpeg_exe(), "-y", "-hide_banner", "-loglevel", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo", "-s", f"{out_w}x{out_h}", "-pix_fmt", "bgr24", "-r", f"{fps:.3f}", "-i", "-",
    ]
    if meta["has_audio"] or audio_input_path != video_path:
        cmd.extend(["-i", str(audio_input_path), "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "160k", "-shortest"])
    cmd.extend(["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out_mp4)])

    cap = cv2.VideoCapture(str(video_path))
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    assert proc.stdin is not None
    cached_key = None
    cached_rgba = None
    f_idx = 0

    try:
        while True:
            ok, fr = cap.read()
            if not ok:
                break
            if fr.shape[1] != out_w or fr.shape[0] != out_h:
                fr = cv2.resize(fr, (out_w, out_h))
            t = f_idx / fps
            active_ch = next((c for c in chunks if c["start"] <= t <= c["end"]), None)
            if active_ch is not None:
                local_t = t - active_ch["start"]
                bucket = int(local_t * 20) if local_t < 0.25 else 99
                key = (active_ch["text"], bucket)
                if key != cached_key:
                    cached_rgba = _render_caption_overlay(out_w, out_h, active_ch["text"], style_key, font_scale, y_pct, local_t, depth_mult=depth_mult)
                    cached_key = key
                fr = _overlay_rgba_onto_bgr(fr, cached_rgba)
            proc.stdin.write(fr.tobytes())
            f_idx += 1
    finally:
        cap.release()
        proc.stdin.close()
        proc.wait(timeout=240)

    return {
        "output_relpath": out_mp4.name,
        "srt_relpath": srt_path.name,
        "ae_jsx_relpath": jsx_path.name,
        "style": style_key,
        "caption_count": len(chunks),
        "captions": chunks,
    }


def run_intro_create(
    video_path: Path,
    work_dir: Path,
    *,
    hook_title: str = "STOP SCROLLING",
    subtitle: str = "WATCH UNTIL THE END",
    intro_duration: float = 3.0,
) -> dict[str, Any]:
    meta = probe_video(video_path)
    w, h = int(meta["width"]), int(meta["height"])
    fps = 30.0
    scale_cap = min(1.0, 1080.0 / max(w, h))
    out_w = max(2, int(round(w * scale_cap)) & ~1)
    out_h = max(2, int(round(h * scale_cap)) & ~1)

    cap = cv2.VideoCapture(str(video_path))
    n_total = max(1, int(meta["frame_count"]))
    hero_frames = []
    for fi in np.linspace(0, max(0, n_total - 1), num=4, dtype=int):
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(fi))
        ok, fr = cap.read()
        if ok:
            hero_frames.append(cv2.resize(fr, (out_w, out_h)))
    cap.release()
    if not hero_frames:
        hero_frames = [np.zeros((out_h, out_w, 3), dtype=np.uint8)]

    sr = 44100
    t_arr = np.linspace(0.0, intro_duration, int(sr * intro_duration), endpoint=False, dtype=np.float32)
    riser_freq = 120.0 + (t_arr / intro_duration) ** 2 * 980.0
    riser = 0.25 * (t_arr / intro_duration) * np.sin(2 * np.pi * np.cumsum(riser_freq) / sr)
    drop_t = np.maximum(0.0, t_arr - (intro_duration * 0.65))
    drop = np.where(t_arr >= intro_duration * 0.65, 0.55 * np.exp(-drop_t * 6.0) * np.sin(2 * np.pi * (85.0 * np.exp(-drop_t * 4.0) + 38.0) * drop_t), 0.0)
    mix = np.clip(riser + drop, -0.95, 0.95)
    sfx_wav = work_dir / "intro_sfx.wav"
    with wave.open(str(sfx_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes((np.stack([mix, mix], axis=1) * 32767.0).astype(np.int16).tobytes())

    out_mp4 = work_dir / "viral_intro.mp4"
    title_rgba = _render_caption_overlay(out_w, out_h, hook_title, "d2_red", 1.15, 0.46, 0.08)
    sub_rgba = _render_caption_overlay(out_w, out_h, subtitle, "cin_echoes", 0.56, 0.60, 0.15)

    cmd = [
        get_ffmpeg_exe(), "-y", "-hide_banner", "-loglevel", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo", "-s", f"{out_w}x{out_h}", "-pix_fmt", "bgr24", "-r", "30", "-i", "-",
        "-i", str(sfx_wav), "-map", "0:v:0", "-map", "1:a:0", "-shortest",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart",
        str(out_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    assert proc.stdin is not None
    try:
        for i in range(int(round(intro_duration * fps))):
            t = i / fps
            seg = int((t / intro_duration) * len(hero_frames)) % len(hero_frames)
            seg_local = t % (intro_duration / len(hero_frames))
            fr = hero_frames[seg].copy()
            zoom = 1.06 + 0.18 * math.exp(-seg_local * 7.0)
            M = cv2.getRotationMatrix2D((out_w * 0.5, out_h * 0.5), 0.0, zoom)
            fr = cv2.warpAffine(fr, M, (out_w, out_h), borderMode=cv2.BORDER_REFLECT_101)
            fr = (fr.astype(np.float32) * 0.68).astype(np.uint8)
            if seg_local < 0.09:
                fr = np.clip(fr.astype(np.int16) + int((1.0 - seg_local / 0.09) * 190), 0, 255).astype(np.uint8)
            fr = _overlay_rgba_onto_bgr(fr, title_rgba)
            if t >= 0.45:
                fr = _overlay_rgba_onto_bgr(fr, sub_rgba)
            proc.stdin.write(fr.tobytes())
    finally:
        proc.stdin.close()
        proc.wait(timeout=120)

    return {"output_relpath": out_mp4.name, "duration": intro_duration, "hook_title": hook_title}


def run_motion_graphics(
    video_path: Path,
    work_dir: Path,
    *,
    preset: str = "lower_third",
    headline: str = "EDITION ANKIT",
    subtext: str = "FOLLOW FOR NEXT-LEVEL EDITS",
    accent_hex: str = "#FF2A4B",
) -> dict[str, Any]:
    meta = probe_video(video_path)
    fps = float(meta["fps"])
    dur = float(meta["duration"])
    w, h = int(meta["width"]), int(meta["height"])
    scale_cap = min(1.0, 1080.0 / max(w, h))
    out_w = max(2, int(round(w * scale_cap)) & ~1)
    out_h = max(2, int(round(h * scale_cap)) & ~1)

    hc = accent_hex.lstrip("#")
    ac_rgb = tuple(int(hc[i : i + 2], 16) for i in (0, 2, 4)) if len(hc) == 6 else (255, 42, 75)
    ac_bgr = (ac_rgb[2], ac_rgb[1], ac_rgb[0])

    badge = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(badge)
    f_big = _load_bold_font(max(20, int(out_w * 0.048)))
    f_sm = _load_bold_font(max(14, int(out_w * 0.028)))

    if preset == "follow_popup":
        bw, bh = int(out_w * 0.74), int(out_h * 0.11)
        x0, y0 = (out_w - bw) // 2, int(out_h * 0.76)
        draw.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], radius=18, fill=(18, 16, 20, 232), outline=(*ac_rgb, 255), width=3)
        draw.rounded_rectangle([x0 + 16, y0 + 16, x0 + 16 + int(bh * 0.65), y0 + bh - 16], radius=12, fill=(*ac_rgb, 255))
        draw.text((x0 + 32 + int(bh * 0.65), y0 + int(bh * 0.20)), headline[:24], font=f_big, fill=(255, 255, 255, 255))
        draw.text((x0 + 32 + int(bh * 0.65), y0 + int(bh * 0.58)), subtext[:32], font=f_sm, fill=(*ac_rgb, 255))
    else:
        x0, y0 = int(out_w * 0.07), int(out_h * 0.76)
        bw, bh = int(out_w * 0.78), int(out_h * 0.12)
        draw.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], radius=12, fill=(15, 17, 19, 224), outline=(255, 255, 255, 45), width=2)
        draw.rectangle([x0, y0 + 10, x0 + 8, y0 + bh - 10], fill=(*ac_rgb, 255))
        draw.text((x0 + 24, y0 + int(bh * 0.18)), headline[:26], font=f_big, fill=(255, 255, 255, 255))
        draw.text((x0 + 24, y0 + int(bh * 0.58)), subtext[:38], font=f_sm, fill=(180, 205, 255, 255))

    badge_rgba = np.array(badge)
    out_mp4 = work_dir / "motion_gfx_output.mp4"
    cmd = [
        get_ffmpeg_exe(), "-y", "-hide_banner", "-loglevel", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo", "-s", f"{out_w}x{out_h}", "-pix_fmt", "bgr24", "-r", f"{fps:.3f}", "-i", "-",
    ]
    if meta["has_audio"]:
        cmd.extend(["-i", str(video_path), "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "160k", "-shortest"])
    cmd.extend(["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out_mp4)])

    cap = cv2.VideoCapture(str(video_path))
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    assert proc.stdin is not None
    f_idx = 0
    try:
        while True:
            ok, fr = cap.read()
            if not ok:
                break
            if fr.shape[1] != out_w or fr.shape[0] != out_h:
                fr = cv2.resize(fr, (out_w, out_h))
            t = f_idx / fps
            slide = max(0.0, 1.0 - min(1.0, t / 0.55)) ** 3
            shift_y = int(slide * out_h * 0.22)
            anim_rgba = cv2.warpAffine(badge_rgba, np.float32([[1, 0, 0], [0, 1, shift_y]]), (out_w, out_h), borderValue=(0, 0, 0, 0)) if shift_y > 0 else badge_rgba
            if preset != "progress_bar":
                fr = _overlay_rgba_onto_bgr(fr, anim_rgba)
            cv2.rectangle(fr, (0, out_h - 8), (int((t / max(0.1, dur)) * out_w), out_h), ac_bgr, -1)
            proc.stdin.write(fr.tobytes())
            f_idx += 1
    finally:
        cap.release()
        proc.stdin.close()
        proc.wait(timeout=240)

    return {"output_relpath": out_mp4.name, "preset": preset, "headline": headline}


def extract_thumbnail_candidates(video_path: Path, work_dir: Path, count: int = 6) -> dict[str, Any]:
    meta = probe_video(video_path)
    n_total = max(1, int(meta["frame_count"]))
    fps = float(meta["fps"])
    cap = cv2.VideoCapture(str(video_path))
    scored: list[tuple[float, int, np.ndarray]] = []
    for fi in np.linspace(0, max(0, n_total - 1), num=min(36, n_total), dtype=int):
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(fi))
        ok, fr = cap.read()
        if not ok:
            continue
        gray = cv2.cvtColor(cv2.resize(fr, (320, 180)), cv2.COLOR_BGR2GRAY)
        luma = float(np.mean(gray))
        if 25 < luma < 235:
            scored.append((float(cv2.Laplacian(gray, cv2.CV_32F).var()) * 0.65 + float(np.std(gray)) * 2.2, int(fi), fr))
    cap.release()

    scored.sort(key=lambda x: -x[0])
    chosen, used_ts = [], []
    for sc, fi, fr in scored:
        t = round(fi / fps, 2)
        if any(abs(t - ut) < max(0.4, meta["duration"] / (count * 2.0)) for ut in used_ts):
            continue
        fname = f"thumb_hero_{len(chosen) + 1:02d}.jpg"
        cv2.imwrite(str(work_dir / fname), fr, [cv2.IMWRITE_JPEG_QUALITY, 92])
        used_ts.append(t)
        chosen.append({"index": len(chosen) + 1, "timestamp_sec": t, "score": round(sc, 1), "relpath": fname})
        if len(chosen) >= count:
            break
    return {"candidates": chosen, "width": meta["width"], "height": meta["height"]}
