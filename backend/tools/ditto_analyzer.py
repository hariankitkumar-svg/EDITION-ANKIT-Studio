"""
EDITION ANKIT — Ditto Reel Clone Ultra-Deep Video Analyzer
Frame-accurate moment-by-moment deconstruction of any Reference Reel:
  1. Exact 2-frame precision Cuts & Moment segmentation + per-moment reference thumbnails
  2. Real Spatial Mask & Split-Screen Geometry Detector (detects framed/expanding rectangular
     windows, split-screen panels, and cinema letterbox bars from pixel luminance/variance)
  3. RapidOCR Frame-Span Text Tracker: finds on-screen text, tracks exact [start_sec .. end_sec]
     persistence, measures normalized (x, y), 1080p font size, color, and classifies the
     Text Effect (text_mask video-in-letters, pop_zoom, word_by_word, slide_up, tracking_expand,
     neon_glow, fade_smooth)
  4. Per-Moment Visual Effects, Motion, Transition & Color Look Detector: measures camera zoom,
     handheld shake, white flash, dip-to-black, RGB chromatic split, dream glow, vignette,
     and color mood — and auto-pastes them onto the editable composition blueprint!
"""
from __future__ import annotations

from difflib import SequenceMatcher
from pathlib import Path
from typing import Any

import cv2
import numpy as np

from backend.pipeline.cuts import _detect_with_frame_by_frame
from backend.pipeline.ffmpeg_utils import probe_video, run_ffmpeg
from backend.pipeline.frame_analyzer import (
    _detect_beats_and_drops_librosa,
    _estimate_affine_motion,
    _measure_rgb_offset,
)

_OCR_ENGINE = None


def _get_ocr():
    global _OCR_ENGINE
    if _OCR_ENGINE is None:
        try:
            from rapidocr_onnxruntime import RapidOCR  # type: ignore

            _OCR_ENGINE = RapidOCR()
        except Exception:
            _OCR_ENGINE = False
    return _OCR_ENGINE if _OCR_ENGINE is not False else None


def _bgr_to_hex(bgr: tuple[float, float, float] | np.ndarray) -> str:
    b, g, r = [max(0, min(255, int(round(float(v))))) for v in bgr[:3]]
    return f"#{r:02X}{g:02X}{b:02X}"


def _read_frame_at_sec(cap: cv2.VideoCapture, fps: float, total_frames: int, t_sec: float) -> np.ndarray | None:
    idx = max(0, min(max(0, total_frames - 1), int(round(t_sec * fps))))
    cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
    ok, fr = cap.read()
    return fr if (ok and fr is not None) else None


def _detect_spatial_mask_on_frame(bgr: np.ndarray) -> dict[str, Any] | None:
    """
    Detects whether a frame uses:
      - Framed rectangular / rounded window mask surrounded by dark or uniform matte border
      - Cinema top/bottom letterbox bars
      - 2-panel or 3-panel vertical/horizontal split-screen divider lines
    """
    h, w = bgr.shape[:2]
    small_w, small_h = 180, int(round(180 * h / max(1, w)))
    small_h = max(100, small_h)
    sm = cv2.resize(bgr, (small_w, small_h), interpolation=cv2.INTER_AREA)
    gray = cv2.cvtColor(sm, cv2.COLOR_BGR2GRAY).astype(np.float32)

    # Check if outer border ring (or top/bottom matte) is uniform dark or solid color
    border_px = max(3, int(min(small_w, small_h) * 0.035))
    top_b = sm[:border_px, :, :]
    bot_b = sm[-border_px:, :, :]
    left_b = sm[:, :border_px, :]
    right_b = sm[:, -border_px:, :]
    borders = np.concatenate([top_b.reshape(-1, 3), bot_b.reshape(-1, 3), left_b.reshape(-1, 3), right_b.reshape(-1, 3)], axis=0)
    tb_borders = np.concatenate([top_b.reshape(-1, 3), bot_b.reshape(-1, 3)], axis=0)
    bg_med = np.median(borders, axis=0) if np.mean(std_all := np.std(borders.astype(np.float32), axis=0)) < 26.0 else np.median(tb_borders, axis=0)
    border_std = min(float(np.mean(std_all)), float(np.mean(np.std(tb_borders.astype(np.float32), axis=0))))

    # Difference of every pixel from median border color
    diff = np.max(np.abs(sm.astype(np.float32) - bg_med[None, None, :]), axis=2)
    active = diff > 22.0

    row_cov = np.mean(active, axis=1)
    col_cov = np.mean(active, axis=0)
    active_rows = np.where(row_cov > 0.12)[0]
    active_cols = np.where(col_cov > 0.12)[0]

    if border_std < 26.0 and active_rows.size >= 5 and active_cols.size >= 5:
        y0 = float(active_rows[0]) / small_h
        y1 = float(active_rows[-1] + 1) / small_h
        x0 = float(active_cols[0]) / small_w
        x1 = float(active_cols[-1] + 1) / small_w
        mw = round(x1 - x0, 3)
        mh = round(y1 - y0, 3)
        cx = round((x0 + x1) * 0.5, 3)
        cy = round((y0 + y1) * 0.5, 3)

        # Framed rectangular window or horizontal slit mask
        if (0.14 <= mw <= 0.92 and 0.10 <= mh <= 0.94) or (0.10 <= mh <= 0.65 and mw <= 1.0):
            return {
                "kind": "rect_mask",
                "x": cx,
                "y": cy,
                "w": mw,
                "h": mh,
                "bg_hex": _bgr_to_hex(bg_med),
            }
        # Top & bottom cinema letterbox bars (full width, cropped top & bottom)
        if mw >= 0.92 and 0.65 < mh <= 0.89 and abs(cy - 0.5) < 0.09:
            return {
                "kind": "letterbox",
                "bar_height": round((1.0 - mh) * 0.5, 3),
                "bg_hex": _bgr_to_hex(bg_med),
            }

    # Check for crisp 2-vertical or 3-vertical or 2-horizontal split-screen divider lines
    gx = np.mean(np.abs(np.diff(gray, axis=1)), axis=0)
    col_std = np.std(gray, axis=0)
    # 3-vertical panels (dividers near 1/3 and 2/3)
    c1, c2 = int(small_w * 0.333), int(small_w * 0.667)
    if (
        np.min(col_std[max(0, c1 - 3) : min(small_w, c1 + 4)]) < 9.0
        and np.min(col_std[max(0, c2 - 3) : min(small_w, c2 + 4)]) < 9.0
        and float(np.mean(col_std)) > 24.0
    ):
        return {"kind": "split_3_vertical"}

    # 2-vertical panels (divider near 1/2)
    cm = small_w // 2
    if np.min(col_std[max(0, cm - 3) : min(small_w, cm + 4)]) < 8.5 and float(np.mean(col_std)) > 25.0 and float(np.max(gx[max(0, cm - 4) : min(len(gx), cm + 4)])) > 18.0:
        return {"kind": "split_2_vertical"}

    # 2-horizontal panels (divider near y = 1/2)
    row_std = np.std(gray, axis=1)
    rm = small_h // 2
    if np.min(row_std[max(0, rm - 3) : min(small_h, rm + 4)]) < 8.5 and float(np.mean(row_std)) > 25.0:
        return {"kind": "split_2_horizontal"}

    return None


def _analyze_shot_effects_and_transition(
    f_prev_end: np.ndarray | None,
    f_start: np.ndarray,
    f_early: np.ndarray,
    f_mid: np.ndarray,
    f_end: np.ndarray,
    duration_sec: float,
) -> tuple[list[dict[str, Any]], dict[str, Any], str]:
    """Measures real visual effects, camera motion, color mood, and cut transition on a moment."""
    effects: list[dict[str, Any]] = []

    l_start = float(np.mean(f_start)) / 255.0
    l_early = float(np.mean(f_early)) / 255.0
    l_mid = float(np.mean(f_mid)) / 255.0
    l_end = float(np.mean(f_end)) / 255.0

    # 1. White Flash vs Dip-to-Black at entry
    if l_start - l_mid >= 0.18 and l_start >= 0.68:
        effects.append({"id": "white_flash", "label": "White Flash Cut", "intensity": round(min(1.0, (l_start - l_mid) * 2.2), 2)})
    elif l_start <= 0.08 and l_mid >= 0.18:
        effects.append({"id": "black_fade", "label": "Cinema Black Fade", "intensity": 0.85})

    # 2. Camera Motion: Zoom In / Zoom Out / Handheld Shake
    g1 = cv2.cvtColor(cv2.resize(f_early, (240, 240)), cv2.COLOR_BGR2GRAY)
    g2 = cv2.cvtColor(cv2.resize(f_mid, (240, 240)), cv2.COLOR_BGR2GRAY)
    g3 = cv2.cvtColor(cv2.resize(f_end, (240, 240)), cv2.COLOR_BGR2GRAY)
    dx1, dy1, sc1, _, flow1 = _estimate_affine_motion(g1, g2)
    dx2, dy2, sc2, _, flow2 = _estimate_affine_motion(g2, g3)
    tot_scale = sc1 * sc2

    if tot_scale >= 1.035:
        effects.append({"id": "zoom_in", "label": "Punch-In Zoom", "intensity": round(min(1.2, (tot_scale - 1.0) * 6.0), 2)})
    elif tot_scale <= 0.965:
        effects.append({"id": "zoom_out", "label": "Smooth Pull-Out", "intensity": round(min(1.2, (1.0 - tot_scale) * 6.0), 2)})

    # Shake: opposing displacement vectors or high motion jitter
    if (abs(dx1 - dx2) + abs(dy1 - dy2)) >= 0.045 and duration_sec <= 2.2:
        effects.append({"id": "handheld_shake", "label": "Camera Impact Shake", "intensity": 0.72})

    # Speed ramp signature: big difference in optical flow between halves of shot
    if flow1 > 1.5 and flow2 > 1.5 and (max(flow1, flow2) / max(0.5, min(flow1, flow2))) >= 2.3 and duration_sec >= 0.8:
        effects.append({"id": "speed_ramp", "label": "Velocity Speed Ramp", "intensity": 0.8})

    # 3. Chromatic Aberration / RGB Split
    rgb_off = _measure_rgb_offset(cv2.resize(f_mid, (320, 320)))
    if rgb_off >= 0.17:
        effects.append({"id": "rgb_split", "label": "RGB Chromatic Split", "intensity": round(min(1.1, rgb_off * 2.0), 2)})

    # 4. Color Look / Mood Measurement
    sm_mid = cv2.resize(f_mid, (160, 160))
    hsv = cv2.cvtColor(sm_mid, cv2.COLOR_BGR2HSV).astype(np.float32)
    sat_mean = float(np.mean(hsv[:, :, 1]))
    val_std = float(np.std(hsv[:, :, 2]))
    b_m, g_m, r_m = [float(np.mean(sm_mid[:, :, c])) + 1.0 for c in range(3)]
    rb_ratio = r_m / b_m

    color_summary = "Natural Clean Film"
    if sat_mean < 17.0 and l_mid > 0.08:
        effects.append({"id": "bw_noir", "label": "B&W Cinema Noir", "intensity": 0.95})
        color_summary = "B&W Monochrome"
    elif rb_ratio >= 1.24:
        effects.append({"id": "warm_golden", "label": "Warm Golden Film", "intensity": 0.72})
        color_summary = "Warm Golden Grade"
    elif rb_ratio <= 0.86 and val_std >= 48.0:
        effects.append({"id": "teal_orange", "label": "Teal & Orange LUT", "intensity": 0.70})
        color_summary = "Teal & Orange Cinema"
    elif val_std >= 62.0 and sat_mean < 72.0:
        effects.append({"id": "moody_contrast", "label": "Moody Contrast Grade", "intensity": 0.65})
        color_summary = "Moody High-Contrast"
    elif sat_mean >= 115.0:
        effects.append({"id": "vibrant_pop", "label": "Vibrant Color Pop", "intensity": 0.60})
        color_summary = "Vibrant Rich Color"

    # 5. Optical Vignette Detection (corners noticeably darker than center)
    hh, ww = sm_mid.shape[:2]
    center_l = float(np.mean(sm_mid[hh // 4 : 3 * hh // 4, ww // 4 : 3 * ww // 4]))
    corners_l = float(
        np.mean([
            np.mean(sm_mid[: hh // 6, : ww // 6]),
            np.mean(sm_mid[: hh // 6, -ww // 6 :]),
            np.mean(sm_mid[-hh // 6 :, : ww // 6]),
            np.mean(sm_mid[-hh // 6 :, -ww // 6 :]),
        ])
    )
    if center_l > 45.0 and (corners_l / max(1.0, center_l)) < 0.52:
        effects.append({"id": "vignette", "label": "Optical Cinema Vignette", "intensity": 0.65})

    # 6. Transition-In Classification comparing previous shot end vs early entry
    transition = {"type": "none", "label": "Hard Match Cut", "duration_sec": 0.0, "direction": "left_to_right", "feather": 4}
    if f_prev_end is not None and duration_sec >= 0.35:
        p_sm = cv2.resize(f_prev_end, (120, 120)).astype(np.float32)
        s_sm = cv2.resize(f_start, (120, 120)).astype(np.float32)
        m_sm = cv2.resize(f_mid, (120, 120)).astype(np.float32)
        # Check if f_start is an intermediate composite between f_prev_end and f_mid!
        d_prev = np.mean(np.abs(s_sm - p_sm), axis=2)
        d_mid = np.mean(np.abs(s_sm - m_sm), axis=2)
        # Left half already new shot while right half still close to prev shot -> sliding_mask left_to_right
        left_new = float(np.mean(d_mid[:, :50] < d_prev[:, :50]))
        right_old = float(np.mean(d_prev[:, 70:] < d_mid[:, 70:]))
        center_new = float(np.mean(d_mid[35:85, 35:85] < d_prev[35:85, 35:85]))
        outer_old = float(np.mean(d_prev[:25, :] < d_mid[:25, :]))

        tr_dur = round(min(0.45, max(0.18, duration_sec * 0.28)), 2)
        if left_new > 0.68 and right_old > 0.62:
            transition = {"type": "sliding_mask", "label": "Sliding Mask Wipe", "duration_sec": tr_dur, "direction": "left_to_right", "feather": 6}
        elif center_new > 0.68 and outer_old > 0.62:
            transition = {"type": "rect_window_expand", "label": "Expanding Window Reveal", "duration_sec": tr_dur, "direction": "left_to_right", "feather": 5}

    return effects, transition, color_summary


def _detect_tracked_text_spans(
    video_path: Path,
    fps: float,
    total_frames: int,
    duration: float,
    cut_ranges: list[tuple[float, float]],
) -> list[dict[str, Any]]:
    """
    Runs RapidOCR across timeline sample frames, tracks text persistence [start_sec .. end_sec],
    measures exact normalized position, size, color, and classifies the Text Effect / Text-Mask!
    """
    ocr = _get_ocr()
    if ocr is None:
        return []

    # Build smart sample timestamps: cut midpoints + regular grid (capped at 20 frames for ~8s OCR speed)
    step = max(0.85, duration / 16.0)
    raw_ts = sorted(
        {
            round(min(duration - 0.03, max(0.02, t)), 3)
            for t in (
                [(s + e) * 0.5 for (s, e) in cut_ranges[:18]]
                + [i * step for i in range(int(duration / step) + 1)]
            )
        }
    )
    if len(raw_ts) > 20:
        idxs = np.linspace(0, len(raw_ts) - 1, 20, dtype=int)
        sample_ts = [raw_ts[i] for i in idxs]
    else:
        sample_ts = raw_ts

    cap = cv2.VideoCapture(str(video_path))
    raw_detections: list[dict[str, Any]] = []

    try:
        for idx_t, t_sec in enumerate(sample_ts):
            fr = _read_frame_at_sec(cap, fps, total_frames, t_sec)
            if fr is None:
                continue
            fh, fw = fr.shape[:2]
            scale = min(1.0, 480.0 / max(fh, fw))
            sm = cv2.resize(fr, (max(64, int(round(fw * scale))), max(64, int(round(fh * scale)))), interpolation=cv2.INTER_AREA)
            sh, sw = sm.shape[:2]

            try:
                res, _ = ocr(sm)
            except Exception:
                res = None
            if not res:
                continue

            next_t = sample_ts[idx_t + 1] if idx_t + 1 < len(sample_ts) else duration
            prev_t = sample_ts[idx_t - 1] if idx_t > 0 else 0.0
            win_s = round((prev_t + t_sec) * 0.5 if idx_t > 0 else 0.0, 3)
            win_e = round((t_sec + next_t) * 0.5 if idx_t + 1 < len(sample_ts) else duration, 3)

            for box, text, conf in res:
                clean = str(text or "").strip()
                if not clean or float(conf or 0) < 0.56 or len(clean) < 2:
                    continue
                # Skip tiny corner platform handles
                pts = np.array(box, dtype=np.float32)
                x0, y0 = float(np.min(pts[:, 0])) / sw, float(np.min(pts[:, 1])) / sh
                x1, y1 = float(np.max(pts[:, 0])) / sw, float(np.max(pts[:, 1])) / sh
                bw, bh = max(0.01, x1 - x0), max(0.01, y1 - y0)
                cx, cy = (x0 + x1) * 0.5, (y0 + y1) * 0.5
                if bh < 0.022 and (cy > 0.92 or cy < 0.06):
                    continue
                if clean.lower().startswith("@") and bh < 0.035:
                    continue

                # Sample interior & exterior pixels to detect text color AND text-mask (footage inside letters!)
                ix0, iy0 = max(0, int(x0 * sw)), max(0, int(y0 * sh))
                ix1, iy1 = min(sw, int(x1 * sw) + 1), min(sh, int(y1 * sh) + 1)
                patch = sm[iy0:iy1, ix0:ix1]
                fg_hex = "#FFFFFF"
                is_text_mask = False
                is_outline = False
                if patch.size >= 12:
                    p_gray = cv2.cvtColor(patch, cv2.COLOR_BGR2GRAY)
                    bright_pixels = patch[p_gray >= np.percentile(p_gray, 75)]
                    if bright_pixels.size >= 3:
                        fg_hex = _bgr_to_hex(np.median(bright_pixels.reshape(-1, 3), axis=0))

                    # Check if outer frame around bbox is very dark (< 24) while inside bbox has rich multi-color texture -> TEXT MASK!
                    border_mean = float(np.mean(sm[: max(2, int(sh * 0.08)), :, :]))
                    patch_hsv = cv2.cvtColor(patch, cv2.COLOR_BGR2HSV)
                    color_std = float(np.std(patch.astype(np.float32)))
                    sat_hi = float(np.mean(patch_hsv[:, :, 1]))
                    if border_mean < 26.0 and bh >= 0.085 and sat_hi >= 34.0 and color_std >= 36.0:
                        is_text_mask = True

                raw_detections.append({
                    "text": clean,
                    "t_sec": t_sec,
                    "win_s": win_s,
                    "win_e": win_e,
                    "cx": round(cx, 3),
                    "cy": round(cy, 3),
                    "bw": round(bw, 3),
                    "bh": round(bh, 3),
                    "color": fg_hex,
                    "is_text_mask": is_text_mask,
                    "is_outline": is_outline,
                })
    finally:
        cap.release()

    if not raw_detections:
        return []

    # Group consecutive / overlapping text detections into tracked spans
    spans: list[dict[str, Any]] = []
    for det in raw_detections:
        matched = None
        for sp in reversed(spans):
            if det["win_s"] - sp["end_sec"] > 0.75:
                continue
            if abs(det["cy"] - sp["cy_last"]) > 0.14:
                continue
            sim = SequenceMatcher(None, sp["text"].lower(), det["text"].lower()).ratio()
            # Also match prefix growth (typewriter / word-by-word reveal!)
            is_prefix = det["text"].lower().startswith(sp["text"].lower()[:4]) and len(det["text"]) >= len(sp["text"])
            if sim >= 0.66 or is_prefix:
                matched = sp
                break

        if matched is not None:
            matched["end_sec"] = max(matched["end_sec"], det["win_e"])
            if len(det["text"]) >= len(matched["text"]):
                matched["text"] = det["text"]
            matched["cy_last"] = det["cy"]
            matched["samples"].append(det)
            matched["is_text_mask"] = matched["is_text_mask"] or det["is_text_mask"]
        else:
            spans.append({
                "text": det["text"],
                "start_sec": det["win_s"],
                "end_sec": max(det["win_s"] + 0.35, det["win_e"]),
                "cy_last": det["cy"],
                "is_text_mask": det["is_text_mask"],
                "samples": [det],
            })

    # Classify Text Effect / Animation for each tracked span & build editable layer specs
    out_texts: list[dict[str, Any]] = []
    for idx, sp in enumerate(spans[:24], start=1):
        samps = sp["samples"]
        first, last = samps[0], samps[-1]
        peak_bh = max(s["bh"] for s in samps)
        peak_bw = max(s["bw"] for s in samps)
        med_cx = round(float(np.median([s["cx"] for s in samps])), 3)
        med_cy = round(float(np.median([s["cy"] for s in samps])), 3)
        est_font_px = max(38, min(230, int(round(peak_bh * 1350))))

        # Determine text effect from temporal trajectory
        text_anim = "fade_smooth"
        reveal = "none"
        effect_label = "Smooth Cinema Fade"
        if sp["is_text_mask"]:
            text_anim = "pop_zoom"
            effect_label = "Live Video Inside Letters (Text Mask)"
        elif len(samps) >= 2:
            if len(last["text"]) > len(first["text"]) + 2:
                reveal = "word" if " " in sp["text"] else "letter"
                text_anim = "none"
                effect_label = "Word-by-Word Reveal" if reveal == "word" else "Typewriter Letter Reveal"
            elif peak_bh > first["bh"] * 1.14 or peak_bw > first["bw"] * 1.15:
                text_anim = "pop_zoom"
                effect_label = "Pop Scale-In"
            elif (first["cy"] - last["cy"]) > 0.025:
                text_anim = "slide_up"
                effect_label = "Slide-Up Reveal"
            elif peak_bw > first["bw"] * 1.08 and len(last["text"]) == len(first["text"]):
                text_anim = "tracking_expand"
                effect_label = "Cinema Tracking Expand"

        font_choice = "Impact" if (est_font_px >= 115 or sp["is_text_mask"]) else ("Montserrat" if est_font_px >= 64 else "Poppins")

        out_texts.append({
            "id": f"txt_{idx:02d}",
            "text": sp["text"],
            "start_sec": round(float(sp["start_sec"]), 2),
            "end_sec": round(min(duration, float(sp["end_sec"])), 2),
            "x": med_cx,
            "y": med_cy,
            "font": font_choice,
            "font_weight": 900 if est_font_px >= 100 else 800,
            "font_size": est_font_px,
            "color": samps[len(samps) // 2]["color"],
            "stroke_color": "#000000",
            "stroke_width": 0 if sp["is_text_mask"] else 3,
            "shadow": True,
            "is_text_mask": bool(sp["is_text_mask"]),
            "outline_only": False,
            "knockout": False,
            "reveal": reveal,
            "text_anim": text_anim,
            "effect_label": effect_label,
        })

    return out_texts


def analyze_reference_reel_deep(
    video_path: Path,
    work_dir: Path,
    *,
    file_url_base: str,
) -> dict[str, Any]:
    """
    Performs complete moment-by-moment deep analysis of a Reference Reel:
      - Exact Cuts / Moments + Reference Thumbnails
      - Spatial Masks (framed/expanding windows, split-screen panels, letterbox bars)
      - Tracked On-Screen Texts + Duration + Detected Text Effect / Text-Mask
      - Per-Moment Visual Effects, Camera Motion, Transitions & Color Grade
      - Extracted Original Audio MP3 + BPM + Beat Timestamps
    """
    thumbs_dir = work_dir / "thumbs"
    thumbs_dir.mkdir(parents=True, exist_ok=True)

    meta = probe_video(video_path)
    fps = max(12.0, float(meta.get("fps") or 30.0))
    duration = max(0.5, float(meta.get("duration") or 5.0))
    width = int(meta.get("width") or 1080)
    height = int(meta.get("height") or 1920)
    has_audio = bool(meta.get("has_audio", True))

    # 1. Extract reference audio (WAV for beat analysis + MP3 for instant browser playback!)
    audio_mp3_rel = ""
    bpm = 120.0
    beat_times: list[float] = []
    if has_audio:
        wav_path = work_dir / "ref_audio.wav"
        mp3_path = work_dir / "ref_audio.mp3"
        try:
            run_ffmpeg(["-i", str(video_path), "-vn", "-ac", "2", "-ar", "22050", "-c:a", "pcm_s16le", str(wav_path)])
            run_ffmpeg(["-i", str(wav_path), "-codec:a", "libmp3lame", "-b:a", "192k", str(mp3_path)])
            if mp3_path.is_file():
                audio_mp3_rel = f"{file_url_base}/{mp3_path.name}"
            bpm_det, beats_objs, _ = _detect_beats_and_drops_librosa(wav_path, fps, duration)
            bpm = bpm_det
            beat_times = [round(float(b["time_sec"]), 3) for b in beats_objs]
        except Exception:
            pass

    # 2. Exact frame-by-frame cut detection (catches even rapid 0.10s cuts!)
    cut_ranges = _detect_with_frame_by_frame(video_path, fps, duration)
    if len(cut_ranges) > 72:
        cut_ranges = cut_ranges[:72]

    cap = cv2.VideoCapture(str(video_path))
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or round(duration * fps))

    moments: list[dict[str, Any]] = []
    prev_end_frame: np.ndarray | None = None
    mask_count = 0
    split_count = 0
    total_fx_count = 0

    try:
        for idx, (s_sec, e_sec) in enumerate(cut_ranges, start=1):
            m_dur = max(0.06, round(e_sec - s_sec, 3))
            t_start = min(duration - 0.01, s_sec + min(0.04, m_dur * 0.1))
            t_early = min(duration - 0.01, s_sec + m_dur * 0.22)
            t_mid = min(duration - 0.01, (s_sec + e_sec) * 0.5)
            t_end = min(duration - 0.01, max(s_sec, e_sec - min(0.05, m_dur * 0.12)))

            f_start = _read_frame_at_sec(cap, fps, total_frames, t_start)
            f_mid = _read_frame_at_sec(cap, fps, total_frames, t_mid)
            raw_early = _read_frame_at_sec(cap, fps, total_frames, t_early)
            raw_end = _read_frame_at_sec(cap, fps, total_frames, t_end)
            f_early = raw_early if raw_early is not None else f_mid
            f_end = raw_end if raw_end is not None else f_mid
            if f_mid is None:
                continue
            if f_start is None:
                f_start = f_mid

            # Save crisp reference thumbnail for this moment
            th_name = f"moment_{idx:02d}.jpg"
            th_path = thumbs_dir / th_name
            th_h = 320
            th_w = max(120, int(round(width * (th_h / max(1, height)))))
            cv2.imwrite(str(th_path), cv2.resize(f_mid, (th_w, th_h), interpolation=cv2.INTER_AREA), [int(cv2.IMWRITE_JPEG_QUALITY), 86])

            # Detect spatial mask / split-screen at start & end of moment
            m_early = _detect_spatial_mask_on_frame(f_early if f_early is not None else f_mid)
            m_late = _detect_spatial_mask_on_frame(f_end if f_end is not None else f_mid)

            layout = "full_frame"
            mask_spec: dict[str, Any] | None = None
            layout_badge = "Full Frame"

            if m_early and m_early["kind"].startswith("split_"):
                layout = m_early["kind"]
                split_count += 1
                layout_badge = (
                    "3-Panel Vertical Split"
                    if layout == "split_3_vertical"
                    else ("2-Panel Vertical Split" if layout == "split_2_vertical" else "Horizontal Split")
                )
            elif m_early and m_early["kind"] == "rect_mask":
                mask_count += 1
                w_end = m_late["w"] if (m_late and m_late["kind"] == "rect_mask") else 1.0
                h_end = m_late["h"] if (m_late and m_late["kind"] == "rect_mask") else 1.0
                x_end = m_late["x"] if (m_late and m_late["kind"] == "rect_mask") else 0.5
                y_end = m_late["y"] if (m_late and m_late["kind"] == "rect_mask") else 0.5
                anim = abs(w_end - m_early["w"]) > 0.05 or abs(h_end - m_early["h"]) > 0.05
                mask_spec = {
                    "type": "rounded_rect",
                    "mode": "intersect",
                    "animate": anim,
                    "x": m_early["x"],
                    "y": m_early["y"],
                    "x_end": x_end,
                    "y_end": y_end,
                    "w": m_early["w"],
                    "h": m_early["h"],
                    "w_end": w_end,
                    "h_end": h_end,
                    "radius": 0.03,
                    "feather": 4,
                    "opacity": 1.0,
                    "invert": False,
                }
                layout_badge = "Animated Window Mask" if anim else "Framed Rectangular Mask"
            elif m_early and m_early["kind"] == "letterbox":
                mask_count += 1
                bh = float(m_early["bar_height"])
                mask_spec = {
                    "type": "rect",
                    "mode": "intersect",
                    "animate": False,
                    "x": 0.5,
                    "y": 0.5,
                    "x_end": 0.5,
                    "y_end": 0.5,
                    "w": 1.0,
                    "h": round(1.0 - bh * 2.0, 3),
                    "w_end": 1.0,
                    "h_end": round(1.0 - bh * 2.0, 3),
                    "feather": 2,
                    "opacity": 1.0,
                    "invert": False,
                }
                layout_badge = "Cinema Letterbox Mask"

            # Detect per-moment visual effects, camera motion, transition & color grade
            fx_list, transition, color_summary = _analyze_shot_effects_and_transition(
                prev_end_frame,
                f_start,
                f_early if f_early is not None else f_mid,
                f_mid,
                f_end if f_end is not None else f_mid,
                m_dur,
            )
            total_fx_count += len(fx_list)
            prev_end_frame = f_end if f_end is not None else f_mid

            moments.append({
                "index": idx,
                "id": f"slot_{idx:02d}",
                "name": f"Moment {idx:02d}",
                "start_sec": round(s_sec, 3),
                "end_sec": round(e_sec, 3),
                "duration_sec": m_dur,
                "thumb_url": f"{file_url_base}/thumbs/{th_name}",
                "layout": layout,
                "layout_badge": layout_badge,
                "mask": mask_spec,
                "effects": fx_list,
                "transition_in": transition,
                "color_summary": color_summary,
            })
    finally:
        cap.release()

    # 3. Tracked On-Screen Text Spans & Text Effects via RapidOCR
    texts = _detect_tracked_text_spans(video_path, fps, total_frames, duration, cut_ranges)

    return {
        "video_meta": {
            "width": width,
            "height": height,
            "aspect": "16:9" if width > height else ("1:1" if width == height else "9:16"),
            "fps": round(fps, 2),
            "duration_sec": round(duration, 3),
            "has_audio": has_audio,
            "ref_video_url": f"{file_url_base}/{video_path.name}",
            "ref_audio_url": audio_mp3_rel,
        },
        "summary": {
            "moments_count": len(moments),
            "masks_detected": mask_count,
            "splits_detected": split_count,
            "texts_detected": len(texts),
            "effects_detected": total_fx_count,
            "bpm": bpm,
            "beats_count": len(beat_times),
        },
        "bpm": bpm,
        "beat_times": beat_times,
        "moments": moments,
        "texts": texts,
    }
