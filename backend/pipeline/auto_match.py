"""
EDITION ANKIT — Aesthetic Shot-Quality Auto-Cut & Highlight Selector.
Instead of cutting random timestamps, scans the user's video for:
  1. Clean Shot Boundaries (never slices awkwardly across a scene jump or camera whip!)
  2. Focus Sharpness (strict Laplacian threshold rejecting blurry/out-of-focus frames)
  3. Subject / Face Composition (center-weighted YCrCb skin-chroma + Rule-of-Thirds saliency)
  4. Balanced Lighting & Color Richness (rejects underexposed/overexposed flash garbage)
  5. Smooth Intentional Motion (rewards cinematic movement, penalizes chaotic camera shake)
  6. Chronological Visual Variety (picks visually distinct hero shots in clean narrative order!)
"""
from __future__ import annotations

import uuid
from pathlib import Path
from typing import Any

import cv2
import numpy as np

from backend.pipeline.ffmpeg_utils import probe_video, run_ffmpeg
from backend.pipeline.ingest import download_reel_url


def _score_video_shots(video_path: Path, fps: float, duration: float) -> list[dict[str, Any]]:
    """Samples the source video at ~4 Hz and computes aesthetic quality + shot boundary markers."""
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError("Could not open source video for aesthetic shot analysis.")

    stride = max(1, int(round(fps / 4.0)))
    samples: list[dict[str, Any]] = []
    prev_gray = None
    prev_hist = None
    shot_id = 0
    idx = 0

    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if idx % stride == 0:
            t_sec = idx / max(1.0, fps)
            small = cv2.resize(frame, (240, 135))
            gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
            hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
            ycrcb = cv2.cvtColor(small, cv2.COLOR_BGR2YCrCb)

            hist = cv2.calcHist([hsv], [0, 1], None, [16, 12], [0, 180, 0, 256])
            cv2.normalize(hist, hist)

            # Detect internal shot cuts inside the user's video so we avoid straddling cuts!
            hist_diff = float(cv2.compareHist(prev_hist, hist, cv2.HISTCMP_BHATTACHARYYA)) if prev_hist is not None else 0.0
            if hist_diff > 0.42:
                shot_id += 1

            # 1. Focus sharpness (heavily penalize blurry frames!)
            sharp = float(cv2.Laplacian(gray, cv2.CV_32F).var())
            sharp_norm = min(1.0, sharp / 360.0)
            blur_pen = 0.25 if sharp < 38.0 else 1.0

            # 2. Subject / face composition in center 60% of frame
            ch0, ch1 = int(135 * 0.15), int(135 * 0.85)
            cw0, cw1 = int(240 * 0.18), int(240 * 0.82)
            cr = ycrcb[ch0:ch1, cw0:cw1, 1]
            cb = ycrcb[ch0:ch1, cw0:cw1, 2]
            skin_ratio = float(np.mean((cr >= 133) & (cr <= 173) & (cb >= 77) & (cb <= 127)))
            subject_score = min(1.0, skin_ratio * 4.2)
            # Also center edge detail (hero object / architecture / product)
            center_edges = float(np.mean(np.abs(cv2.Sobel(gray[ch0:ch1, cw0:cw1], cv2.CV_32F, 1, 0)))) / 35.0
            comp_score = min(1.0, 0.55 * subject_score + 0.45 * min(1.0, center_edges))

            # 3. Balanced lighting & rich color (reject pitch-dark / washed-out frames)
            mean_luma = float(np.mean(gray))
            luma_score = 1.0 - min(1.0, abs(mean_luma - 122.0) / 105.0)
            if mean_luma < 24.0 or mean_luma > 236.0:
                luma_score *= 0.12
            sat_norm = min(1.0, float(np.mean(hsv[:, :, 1])) / 170.0)
            contrast_norm = min(1.0, float(np.std(gray)) / 68.0)

            # 4. Sweet-spot cinematic motion (smooth movement good; chaotic wild whip-blur bad!)
            motion_raw = float(np.mean(cv2.absdiff(prev_gray, gray))) if prev_gray is not None else 0.0
            if motion_raw <= 18.0:
                motion_appeal = min(1.0, motion_raw / 12.0)
            else:
                motion_appeal = max(0.15, 1.0 - (motion_raw - 18.0) / 30.0)

            aesthetic_score = blur_pen * (
                0.34 * sharp_norm
                + 0.24 * comp_score
                + 0.18 * luma_score
                + 0.14 * (0.55 * contrast_norm + 0.45 * sat_norm)
                + 0.10 * motion_appeal
            )

            samples.append(
                {
                    "t": t_sec,
                    "shot_id": shot_id,
                    "sharp": sharp_norm,
                    "comp": comp_score,
                    "motion": motion_appeal,
                    "aesthetic": float(aesthetic_score),
                    "hist": hist,
                }
            )
            prev_gray = gray
            prev_hist = hist
        idx += 1

    cap.release()
    return samples


def _pick_best_aesthetic_windows(
    samples: list[dict[str, Any]],
    user_duration: float,
    target_slices: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """
    Selects ONLY the sharpest, cleanest, best-composed continuous windows from the user's video
    (never cutting mid-scene-jump), spaced cleanly in narrative chronological order!
    """
    n_slots = len(target_slices)
    if not samples or user_duration <= 0.2:
        return [{"start_sec": 0.0, "score": 0.6, "reason": "Full clean clip"} for _ in target_slices]

    selected_hists: list[np.ndarray] = []
    used_intervals: list[tuple[float, float]] = []
    chosen: list[dict[str, Any]] = []

    for slot_idx, sl in enumerate(target_slices):
        need_dur = max(0.30, float(sl["duration_sec"]))
        max_start = max(0.0, user_duration - need_dur)

        # Divide source video into gentle progressive narrative bands so shots flow naturally
        band_start = (slot_idx / max(1, n_slots)) * max_start
        band_end = ((slot_idx + 1) / max(1, n_slots)) * max_start

        best_cand = None
        best_val = -1e9

        for i, s in enumerate(samples):
            cand_start = min(max_start, s["t"])
            cand_end = cand_start + need_dur

            # Evaluate the ENTIRE window [cand_start, cand_end] — NOT just the first frame!
            win_samples = [x for x in samples[i : i + 16] if x["t"] <= cand_end + 0.05]
            if not win_samples:
                win_samples = [s]

            mean_aesthetic = float(np.mean([x["aesthetic"] for x in win_samples]))
            min_sharp = float(np.min([x["sharp"] for x in win_samples]))

            # Heavily penalize windows that straddle an internal cut inside the user's raw video!
            shot_ids = {x["shot_id"] for x in win_samples}
            cut_straddle_pen = 0.38 * (len(shot_ids) - 1)

            # Avoid reusing identical timestamps
            overlap_pen = 0.0
            for us, ue in used_intervals:
                ov = max(0.0, min(cand_end, ue) - max(cand_start, us))
                if ov > 0:
                    overlap_pen += (ov / need_dur) * 1.8

            # Reward visually fresh shots
            diversity_bonus = 0.0
            if selected_hists:
                min_dist = min(float(cv2.compareHist(s["hist"], h, cv2.HISTCMP_BHATTACHARYYA)) for h in selected_hists)
                diversity_bonus = min_dist * 0.35

            # Gentle chronological progression inside the video
            in_band_bonus = 0.14 if (band_start - 0.8 <= cand_start <= band_end + 0.8) else 0.0

            total_val = mean_aesthetic + 0.18 * min_sharp + diversity_bonus + in_band_bonus - cut_straddle_pen - overlap_pen
            if total_val > best_val:
                best_val = total_val
                best_cand = (cand_start, mean_aesthetic, min_sharp, s["hist"], len(shot_ids) == 1)

        if best_cand is None:
            start_s = (slot_idx / max(1, n_slots)) * max_start
            chosen.append({"start_sec": round(start_s, 3), "score": 0.6, "reason": "Clean chronological shot"})
        else:
            cand_start, aes, msharp, hist, single_shot = best_cand
            used_intervals.append((cand_start, cand_start + need_dur))
            selected_hists.append(hist)
            tag = "Clean Hero Shot" if single_shot else "Best Aesthetic Moment"
            chosen.append(
                {
                    "start_sec": round(cand_start, 3),
                    "score": round(aes, 3),
                    "reason": f"{tag} ({int(aes * 100)}% appeal · {int(msharp * 100)}% sharp)",
                }
            )

    return chosen


def auto_populate_template_from_video(
    job_dir: Path,
    blueprint: dict[str, Any],
    source_video: Path,
    source_label: str = "My Video",
) -> dict[str, Any]:
    """
    Scans ONE full user video, selects ONLY the cleanest, sharpest, highest-aesthetic shots
    to fill every slice of the Reference Reel template, and writes frame-accurate clips + thumbnails!
    """
    meta = probe_video(source_video)
    fps = float(meta["fps"] or 30.0)
    duration = float(meta["duration"] or 1.0)
    slices = blueprint["slices"]

    samples = _score_video_shots(source_video, fps, duration)
    picks = _pick_best_aesthetic_windows(samples, duration, slices)

    uploads_dir = job_dir / "uploads"
    uploads_dir.mkdir(parents=True, exist_ok=True)
    batch_id = uuid.uuid4().hex[:5]

    slot_media: dict[str, dict[str, Any]] = {}
    matches: list[dict[str, Any]] = []

    for sl, pick in zip(slices, picks):
        sid = sl["id"]
        need_dur = max(0.25, float(sl["duration_sec"]))
        start_s = max(0.0, min(float(pick["start_sec"]), max(0.0, duration - 0.25)))

        clip_name = f"auto_{sid}_{batch_id}.mp4"
        thumb_name = f"auto_{sid}_{batch_id}.jpg"
        clip_path = uploads_dir / clip_name
        thumb_path = uploads_dir / thumb_name

        # Frame-accurate re-encode cut (clean keyframes so Premiere/AE/FFmpeg never stutter!)
        run_ffmpeg(
            [
                "-ss", f"{start_s:.3f}",
                "-i", str(source_video),
                "-t", f"{need_dur:.3f}",
                "-an",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p",
                str(clip_path),
            ]
        )

        # Grab sharp mid-clip thumbnail
        cap = cv2.VideoCapture(str(clip_path))
        total_f = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 1)
        cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, total_f // 2))
        ok, frame = cap.read()
        cap.release()
        if ok and frame is not None:
            h, w = frame.shape[:2]
            tw = 360
            th = max(120, int(h * (tw / max(1, w))))
            cv2.imwrite(str(thumb_path), cv2.resize(frame, (tw, th)), [cv2.IMWRITE_JPEG_QUALITY, 86])

        slot_media[sid] = {
            "relpath": f"uploads/{clip_name}",
            "thumb_relpath": f"uploads/{thumb_name}" if thumb_path.exists() else f"uploads/{clip_name}",
            "kind": "video",
            "filename": f"{source_label} @ {start_s:.1f}s",
            "source_start_sec": start_s,
            "reason": pick["reason"],
        }
        matches.append(
            {
                "slot_id": sid,
                "slot_label": sl["label"],
                "slot_duration_sec": sl["duration_sec"],
                "source_start_sec": start_s,
                "score": pick["score"],
                "reason": pick["reason"],
            }
        )

    return {
        "source_label": source_label,
        "source_duration_sec": round(duration, 2),
        "slots_filled": len(slot_media),
        "slot_media": slot_media,
        "matches": matches,
    }


def auto_populate_template_from_url(
    job_dir: Path,
    blueprint: dict[str, Any],
    user_video_url: str,
) -> dict[str, Any]:
    """Downloads the user's own video URL and runs aesthetic shot selection to populate all template slots."""
    user_dl_dir = job_dir / "user_url_source"
    user_dl_dir.mkdir(parents=True, exist_ok=True)
    ing = download_reel_url(user_video_url, user_dl_dir)
    return auto_populate_template_from_video(
        job_dir=job_dir,
        blueprint=blueprint,
        source_video=Path(ing["video_path"]),
        source_label=ing["title"][:36] or "My Link Video",
    )
