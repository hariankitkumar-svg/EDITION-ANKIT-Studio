"""
Frame-Accurate Cut / Shot Boundary Detector & Clip Slicer.
Combines PySceneDetect (AdaptiveDetector + ContentDetector) with HSV histogram
fallback, slices each cut via FFmpeg, extracts thumbnails, and classifies each
slice as VIDEO vs IMAGE slot based on internal motion energy.
"""
from __future__ import annotations

from pathlib import Path
from typing import Any

import cv2
import numpy as np

from backend.pipeline.ffmpeg_utils import run_ffmpeg


def _detect_with_frame_by_frame(video_path: Path, fps: float, duration: float) -> list[tuple[float, float]]:
    """
    Frame-by-frame dual-metric (HSV Bhattacharyya + BGR MAD) cut detector.
    Reads EVERY single frame at native FPS with zero stride skipping and captures
    even rapid 2-to-4 frame image montage cuts (0.06s-0.13s) accurately.
    """
    cap = cv2.VideoCapture(str(video_path))
    prev_small: np.ndarray | None = None
    prev_hist: np.ndarray | None = None
    cut_frames: list[int] = [0]
    frame_idx = 0
    min_gap_frames = 2  # Allow ultra-fast 2-3 frame montage cuts without skipping!
    lumas: list[float] = []
    mads: list[float] = []
    hdiffs: list[float] = []

    try:
        while True:
            ok, frame = cap.read()
            if not ok or frame is None:
                break
            small = cv2.resize(frame, (160, 160), interpolation=cv2.INTER_AREA)
            gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
            lumas.append(float(np.mean(gray)) / 255.0)
            hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
            hist = cv2.calcHist([hsv], [0, 1], None, [24, 16], [0, 180, 0, 256])
            cv2.normalize(hist, hist, 0, 1, cv2.NORM_MINMAX)

            if prev_small is None or prev_hist is None:
                mads.append(0.0)
                hdiffs.append(0.0)
            else:
                mads.append(float(np.mean(cv2.absdiff(small, prev_small))))
                hdiffs.append(float(cv2.compareHist(prev_hist, hist, cv2.HISTCMP_BHATTACHARYYA)))

            prev_small = small
            prev_hist = hist
            frame_idx += 1
    finally:
        cap.release()

    total_frames = frame_idx
    if total_frames <= 1:
        return [(0.0, duration)]

    # Reject pure 1-frame white flash spikes so they don't split a continuous shot
    flash_flags = np.zeros(total_frames, dtype=bool)
    for i in range(1, total_frames - 1):
        nbrs = [lumas[j] for j in range(max(0, i - 3), min(total_frames, i + 4)) if abs(j - i) >= 2]
        if nbrs:
            base_l = float(np.median(nbrs))
            if (lumas[i] - base_l) >= 0.22 and lumas[i] >= 0.72 and hdiffs[i] < 0.25:
                flash_flags[i] = True

    for i in range(1, total_frames):
        if (flash_flags[i] or flash_flags[i - 1]) and hdiffs[i] < 0.25:
            continue
        mad = mads[i]
        hd = hdiffs[i]
        # Strong hard/rapid montage cut: either sharp histogram jump OR large visual MAD jump
        is_rapid_cut = (hd >= 0.30) or (mad >= 32.0 and hd >= 0.18) or (mad >= 48.0)
        if is_rapid_cut and (i - cut_frames[-1]) >= min_gap_frames:
            cut_frames.append(i)

    ranges: list[tuple[float, float]] = []
    for ci, sf in enumerate(cut_frames):
        ef = cut_frames[ci + 1] if (ci + 1 < len(cut_frames)) else total_frames
        s = round(sf / fps, 3)
        e = round(min(duration, ef / fps), 3)
        if e - s >= (1.5 / fps):
            ranges.append((s, e))

    return ranges or [(0.0, duration)]


def _detect_with_scenedetect(video_path: Path, fps: float, duration: float) -> list[tuple[float, float]]:
    from scenedetect import ContentDetector, AdaptiveDetector, detect  # type: ignore

    # Keep min_scene_len=2 so fast-paced Reels & rapid photo montages are NEVER merged!
    scenes = detect(str(video_path), AdaptiveDetector(adaptive_threshold=2.2, min_scene_len=2))
    if len(scenes) <= 1:
        scenes = detect(str(video_path), ContentDetector(threshold=20.0, min_scene_len=2))

    if not scenes:
        return [(0.0, duration)]

    result: list[tuple[float, float]] = []
    for start_tc, end_tc in scenes:
        s = round(start_tc.get_seconds(), 3)
        e = round(end_tc.get_seconds(), 3)
        if e - s >= (1.5 / fps):
            result.append((s, e))
    return result or [(0.0, duration)]


def _detect_with_histogram_fallback(video_path: Path, fps: float, duration: float) -> list[tuple[float, float]]:
    """Pure OpenCV frame-by-frame cut detector fallback."""
    return _detect_with_frame_by_frame(video_path, fps, duration)


def _measure_clip_motion_and_thumb(
    video_path: Path, start_s: float, end_s: float, fps: float, thumb_path: Path
) -> tuple[float, str]:
    """Samples frames inside a slice to measure internal motion energy and save mid-frame thumbnail."""
    cap = cv2.VideoCapture(str(video_path))
    start_f = int(start_s * fps)
    end_f = max(start_f + 1, int(end_s * fps))
    mid_f = (start_f + end_f) // 2

    sample_frames = np.linspace(start_f, max(start_f, end_f - 1), num=min(8, max(2, end_f - start_f)), dtype=int)
    prev_gray = None
    diffs: list[float] = []
    saved_thumb = False

    for fidx in sample_frames:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(fidx))
        ok, frame = cap.read()
        if not ok:
            continue
        if not saved_thumb and fidx >= mid_f:
            h, w = frame.shape[:2]
            tw = 360
            th = max(120, int(h * (tw / max(1, w))))
            cv2.imwrite(str(thumb_path), cv2.resize(frame, (tw, th)), [cv2.IMWRITE_JPEG_QUALITY, 84])
            saved_thumb = True
        gray = cv2.cvtColor(cv2.resize(frame, (160, 90)), cv2.COLOR_BGR2GRAY)
        if prev_gray is not None:
            diffs.append(float(np.mean(cv2.absdiff(prev_gray, gray))))
        prev_gray = gray

    if not saved_thumb:
        cap.set(cv2.CAP_PROP_POS_FRAMES, start_f)
        ok, frame = cap.read()
        if ok:
            h, w = frame.shape[:2]
            tw = 360
            th = max(120, int(h * (tw / max(1, w))))
            cv2.imwrite(str(thumb_path), cv2.resize(frame, (tw, th)), [cv2.IMWRITE_JPEG_QUALITY, 84])

    cap.release()
    motion_energy = float(np.mean(diffs)) if diffs else 0.0
    slot_type = "image" if motion_energy < 3.6 else "video"
    return round(motion_energy, 2), slot_type


def detect_and_slice_cuts(
    video_path: Path,
    job_dir: Path,
    meta: dict[str, Any],
    beat_times: list[float] | None = None,
) -> list[dict[str, Any]]:
    """Detects all reel cuts, slices individual clips via FFmpeg, and returns structured slice specs."""
    fps = float(meta["fps"])
    duration = float(meta["duration"])

    # PRIMARY: exact frame-by-frame dual-metric cut detector (catches 2-4 frame rapid montages!)
    ranges = _detect_with_frame_by_frame(video_path, fps, duration)
    if len(ranges) <= 1:
        try:
            sd_ranges = _detect_with_scenedetect(video_path, fps, duration)
            if len(sd_ranges) > len(ranges):
                ranges = sd_ranges
        except Exception:
            pass

    # Preserve rapid montage cuts! Only cap extreme multi-minute videos at 160 slices
    # without crushing genuine 0.08s-0.15s rapid image cuts into long shots.
    if len(ranges) > 160:
        ranges = ranges[:160]

    clips_dir = job_dir / "clips"
    thumbs_dir = job_dir / "thumbs"
    clips_dir.mkdir(parents=True, exist_ok=True)
    thumbs_dir.mkdir(parents=True, exist_ok=True)

    beats = beat_times or []
    slices: list[dict[str, Any]] = []

    for idx, (start_s, end_s) in enumerate(ranges):
        dur_s = round(max(0.06, end_s - start_s), 3)
        clip_name = f"clip_{idx + 1:02d}.mp4"
        thumb_name = f"clip_{idx + 1:02d}.jpg"
        clip_path = clips_dir / clip_name
        thumb_path = thumbs_dir / thumb_name

        # Frame-accurate re-encoded slice (fast libx264 veryfast so every cut starts on a clean keyframe!)
        run_ffmpeg(
            [
                "-ss",
                f"{start_s:.3f}",
                "-i",
                str(video_path),
                "-t",
                f"{dur_s:.3f}",
                "-c:v",
                "libx264",
                "-preset",
                "ultrafast",
                "-crf",
                "22",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                "-movflags",
                "+faststart",
                str(clip_path),
            ]
        )

        motion_energy, slot_type = _measure_clip_motion_and_thumb(video_path, start_s, end_s, fps, thumb_path)

        # Beat alignment check (within 110ms of a musical beat)
        beat_delta_ms = None
        on_beat = False
        if beats:
            nearest = min(beats, key=lambda b: abs(b - start_s))
            beat_delta_ms = round(abs(nearest - start_s) * 1000.0, 1)
            on_beat = beat_delta_ms <= 110.0

        slices.append(
            {
                "index": idx,
                "id": f"slot_{idx + 1:02d}",
                "label": f"CUT {idx + 1:02d}",
                "start_sec": round(start_s, 3),
                "end_sec": round(end_s, 3),
                "duration_sec": dur_s,
                "start_frame": int(round(start_s * fps)),
                "end_frame": int(round(end_s * fps)),
                "slot_type": slot_type,
                "motion_energy": motion_energy,
                "on_beat": on_beat,
                "beat_delta_ms": beat_delta_ms,
                "clip_relpath": f"clips/{clip_name}",
                "thumb_relpath": f"thumbs/{thumb_name}",
            }
        )

    return slices
