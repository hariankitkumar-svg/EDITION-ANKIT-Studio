"""
FFmpeg binary discovery & media probing utilities.
Automatically resolves either system ffmpeg or imageio-ffmpeg's bundled binary.
"""
from __future__ import annotations

import re
import shutil
import subprocess
from pathlib import Path
from typing import Any

import cv2


def get_ffmpeg_exe() -> str:
    found = shutil.which("ffmpeg")
    if found:
        return found
    import imageio_ffmpeg  # type: ignore

    return imageio_ffmpeg.get_ffmpeg_exe()


def run_ffmpeg(args: list[str], timeout: int = 180) -> subprocess.CompletedProcess[str]:
    cmd = [get_ffmpeg_exe(), "-y", "-hide_banner", "-loglevel", "error", *args]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg failed ({proc.returncode}): {proc.stderr.strip()[:400]}")
    return proc


def probe_video(video_path: Path) -> dict[str, Any]:
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video file: {video_path}")
    try:
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 1080)
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 1920)
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
        if fps <= 1.0 or fps > 240.0:
            fps = 30.0
        frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        duration = (frame_count / fps) if frame_count > 0 else 0.0
    finally:
        cap.release()

    # Probe audio stream presence & exact duration via ffmpeg -i
    has_audio = False
    codec = "h264"
    probe_proc = subprocess.run(
        [get_ffmpeg_exe(), "-hide_banner", "-i", str(video_path)],
        capture_output=True,
        text=True,
        timeout=20,
    )
    info = probe_proc.stderr or ""
    if "Audio:" in info:
        has_audio = True
    m_dur = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", info)
    if m_dur:
        hh, mm, ss = int(m_dur.group(1)), int(m_dur.group(2)), float(m_dur.group(3))
        parsed_dur = hh * 3600 + mm * 60 + ss
        if parsed_dur > 0:
            duration = parsed_dur
    m_cod = re.search(r"Video:\s*([a-zA-Z0-9_]+)", info)
    if m_cod:
        codec = m_cod.group(1).lower()

    if frame_count <= 0 and duration > 0:
        frame_count = int(round(duration * fps))

    aspect = "9:16"
    if width > height * 1.15:
        aspect = "16:9"
    elif abs(width - height) <= max(width, height) * 0.15:
        aspect = "1:1"

    return {
        "width": width,
        "height": height,
        "fps": round(fps, 3),
        "frame_count": frame_count,
        "duration": round(duration, 3),
        "has_audio": has_audio,
        "codec": codec,
        "aspect_ratio": aspect,
    }
