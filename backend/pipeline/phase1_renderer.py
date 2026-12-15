"""
EDITION ANKIT — Phase 1 Frame-Accurate Timeline Renderer
Reads analysis_timeline.json and renders the exact recreated MP4 at original FPS:
  - Cuts aligned frame-for-frame to timeline['cuts']
  - Shake (dx, dy, rotation keyframes)
  - Zoom-in / Zoom-out (scale keyframes)
  - Flash (brightness spike keyframes)
  - Freeze-frame holds (exact hold_frames)
  - Muxes original/selected audio cleanly with H.264 yuv420p +faststart
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any, Callable

import cv2
import numpy as np

from backend.pipeline.ffmpeg_utils import get_ffmpeg_exe


def render_from_timeline_json(
    source_video: Path,
    timeline_json_path: Path,
    out_mp4: Path,
    *,
    audio_path: Path | None = None,
    slot_overrides: dict[int, Path] | None = None,
    target_w: int | None = None,
    target_h: int | None = None,
    progress_cb: Callable[[int], None] | None = None,
) -> Path:
    """
    Applies measured Phase 1 timeline events frame-by-frame onto source_video
    (or user replacement clips in slot_overrides[cut_index]).
    """
    tl = json.loads(timeline_json_path.read_text(encoding="utf-8"))
    fps = float(tl.get("fps") or 30.0)
    total_frames = int(tl.get("total_frames") or 0)
    src_w = int(tl.get("width") or 720)
    src_h = int(tl.get("height") or 1280)
    out_w = (int(target_w) & ~1) if target_w else (src_w & ~1)
    out_h = (int(target_h) & ~1) if target_h else (src_h & ~1)
    out_w, out_h = max(2, out_w), max(2, out_h)

    # Pre-index active keyframes per frame for O(1) lookup during render
    flash_map: dict[int, float] = {}
    shake_map: dict[int, tuple[float, float, float]] = {}
    zoom_map: dict[int, float] = {}
    freeze_set: set[int] = set()

    for ev in tl.get("events", []):
        eid = ev.get("effect_id")
        if eid == "flash":
            peak = float((ev.get("params") or {}).get("intensity", 0.6))
            for f in range(int(ev["start_frame"]), int(ev["end_frame"]) + 1):
                flash_map[f] = max(flash_map.get(f, 0.0), peak)
        elif eid == "shake":
            for kf in ev.get("keyframes") or []:
                f = int(kf["frame"])
                shake_map[f] = (float(kf.get("dx", 0.0)), float(kf.get("dy", 0.0)), float(kf.get("rotation", 0.0)))
        elif eid in ("zoom_in", "zoom_out"):
            for kf in ev.get("keyframes") or []:
                zoom_map[int(kf["frame"])] = float(kf.get("scale", 1.0))
        elif eid == "freeze_frame":
            for f in range(int(ev["start_frame"]), int(ev["end_frame"]) + 1):
                freeze_set.add(f)

    # Map frame -> cut_index for optional replacement clips
    cut_for_frame: dict[int, int] = {}
    for c in tl.get("cuts", []):
        ci = int(c["index"])
        for f in range(int(c["start_frame"]), int(c["end_frame"]) + 1):
            cut_for_frame[f] = ci

    # Open optional replacement captures
    overrides = slot_overrides or {}
    override_caps: dict[int, cv2.VideoCapture] = {}
    override_imgs: dict[int, np.ndarray] = {}
    for ci, p in overrides.items():
        if not p.is_file():
            continue
        if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".bmp"}:
            im = cv2.imread(str(p), cv2.IMREAD_COLOR)
            if im is not None:
                override_imgs[ci] = im
        else:
            cap_o = cv2.VideoCapture(str(p))
            if cap_o.isOpened():
                override_caps[ci] = cap_o

    def _fit_cover(fr: np.ndarray) -> np.ndarray:
        fh, fw = fr.shape[:2]
        if fw == out_w and fh == out_h:
            return fr
        scale = max(out_w / max(1, fw), out_h / max(1, fh))
        nw, nh = max(out_w, int(round(fw * scale))), max(out_h, int(round(fh * scale)))
        rs = cv2.resize(fr, (nw, nh), interpolation=cv2.INTER_LINEAR)
        x0 = (nw - out_w) // 2
        y0 = (nh - out_h) // 2
        return rs[y0 : y0 + out_h, x0 : x0 + out_w]

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        get_ffmpeg_exe(), "-y", "-hide_banner", "-loglevel", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo",
        "-s", f"{out_w}x{out_h}", "-pix_fmt", "bgr24",
        "-r", f"{fps:.3f}", "-i", "-",
    ]
    if audio_path and audio_path.is_file() and audio_path.stat().st_size > 1000:
        cmd.extend(["-i", str(audio_path), "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "192k", "-shortest"])
    else:
        cmd.extend(["-map", "0:v:0"])
    cmd.extend([
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out_mp4),
    ])

    cap = cv2.VideoCapture(str(source_video))
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open source video for Phase 1 render: {source_video}")

    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    assert proc.stdin is not None
    last_frame: np.ndarray | None = None
    f_idx = 0

    try:
        while True:
            ok, src_fr = cap.read()
            if not ok or src_fr is None:
                break

            ci = cut_for_frame.get(f_idx, 0)
            if f_idx in freeze_set and last_frame is not None:
                frame = last_frame.copy()
            elif ci in override_imgs:
                frame = _fit_cover(override_imgs[ci]).copy()
            elif ci in override_caps:
                ok_o, o_fr = override_caps[ci].read()
                if not ok_o or o_fr is None:
                    override_caps[ci].set(cv2.CAP_PROP_POS_FRAMES, 0)
                    ok_o, o_fr = override_caps[ci].read()
                frame = _fit_cover(o_fr if (ok_o and o_fr is not None) else src_fr).copy()
            else:
                frame = _fit_cover(src_fr).copy()

            last_frame = frame.copy()

            # Apply measured Zoom + Shake affine transform in ONE crisp warp pass
            sc = zoom_map.get(f_idx, 1.0)
            dx_n, dy_n, rot = shake_map.get(f_idx, (0.0, 0.0, 0.0))
            if abs(sc - 1.0) > 0.002 or abs(dx_n) > 0.001 or abs(dy_n) > 0.001 or abs(rot) > 0.05:
                # Slight safety overscan during shake so borders never show black
                safe_sc = max(sc, 1.0 + (abs(dx_n) + abs(dy_n)) * 1.4)
                M = cv2.getRotationMatrix2D((out_w * 0.5, out_h * 0.5), rot, safe_sc)
                M[0, 2] += dx_n * out_w
                M[1, 2] += dy_n * out_h
                frame = cv2.warpAffine(frame, M, (out_w, out_h), borderMode=cv2.BORDER_REFLECT_101)

            # Apply measured Flash brightness spike
            fl = flash_map.get(f_idx, 0.0)
            if fl > 0.02:
                frame = np.clip(frame.astype(np.float32) + fl * 185.0, 0, 255).astype(np.uint8)

            proc.stdin.write(frame.tobytes())
            f_idx += 1
            if progress_cb and total_frames > 0 and (f_idx % 8 == 0 or f_idx == total_frames):
                progress_cb(min(98, int((f_idx / total_frames) * 98)))
    finally:
        cap.release()
        for c_o in override_caps.values():
            c_o.release()
        proc.stdin.close()
        stderr = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
        rc = proc.wait(timeout=240)
        if rc != 0:
            raise RuntimeError(f"FFmpeg Phase 1 render failed (rc={rc}): {stderr[:300]}")

    if progress_cb:
        progress_cb(100)
    return out_mp4
