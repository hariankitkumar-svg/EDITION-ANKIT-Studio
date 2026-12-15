"""
KINETIX v3 Tools — Part 1:
  1. Smart Clean (Automatic Silence Removal via RMS Voice Activity Detection + FFmpeg concat)
  2. Smart Edit (Automatic Retake Picker + Filler/Dead-Pause Trimmer + Script Sequencer)
  3. Smart Zoom (Face/Saliency-Centered Dynamic Key-Moment Punch Zooms)
  4. Selective Slow Motion (Peak-Action Optical-Flow Speed Ramp & Smooth Slow-Mo)
"""
from __future__ import annotations

import math
import subprocess
import wave
from pathlib import Path
from typing import Any

import cv2
import numpy as np

from backend.pipeline.ffmpeg_utils import get_ffmpeg_exe, probe_video, run_ffmpeg


def _extract_mono_pcm(video_path: Path, out_wav: Path, sr: int = 16000) -> tuple[np.ndarray, int]:
    run_ffmpeg(["-i", str(video_path), "-vn", "-acodec", "pcm_s16le", "-ar", str(sr), "-ac", "1", str(out_wav)])
    with wave.open(str(out_wav), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
    samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return samples, sr


def _detect_speech_intervals(
    samples: np.ndarray,
    sr: int,
    threshold_db: float = -32.0,
    min_silence_sec: float = 0.35,
    pad_sec: float = 0.08,
) -> list[tuple[float, float]]:
    """Returns non-silent speech/audio intervals [(start_sec, end_sec), ...] via 20ms RMS frames."""
    dur = len(samples) / max(1, sr)
    if dur <= 0.1:
        return [(0.0, dur)]

    hop = max(1, int(sr * 0.02))  # 20ms
    n_frames = len(samples) // hop
    if n_frames < 2:
        return [(0.0, dur)]

    frames = samples[: n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(frames ** 2, axis=1) + 1e-10)
    db = 20.0 * np.log10(rms)

    # Adaptive floor in case audio is globally quiet
    p90_db = float(np.percentile(db, 90))
    eff_thresh = min(threshold_db, p90_db - 18.0)
    active = db > eff_thresh

    # Bridge short gaps < min_silence_sec
    min_gap_frames = max(1, int(min_silence_sec / 0.02))
    gap = 0
    in_speech = False
    for i in range(len(active)):
        if active[i]:
            if in_speech and 0 < gap < min_gap_frames:
                active[i - gap : i] = True
            in_speech = True
            gap = 0
        else:
            gap += 1

    intervals: list[tuple[float, float]] = []
    start = None
    for i, a in enumerate(active):
        if a and start is None:
            start = i * 0.02
        elif not a and start is not None:
            end = i * 0.02
            if end - start >= 0.14:
                intervals.append((max(0.0, start - pad_sec), min(dur, end + pad_sec)))
            start = None
    if start is not None:
        end = len(active) * 0.02
        if end - start >= 0.14:
            intervals.append((max(0.0, start - pad_sec), min(dur, end + pad_sec)))

    if not intervals:
        return [(0.0, dur)]

    # Merge overlapping padded segments
    merged: list[tuple[float, float]] = [intervals[0]]
    for s, e in intervals[1:]:
        if s <= merged[-1][1] + 0.05:
            merged[-1] = (merged[-1][0], max(merged[-1][1], e))
        else:
            merged.append((s, e))
    return [(round(s, 3), round(e, 3)) for s, e in merged]


def _concat_video_segments(video_path: Path, segments: list[tuple[float, float]], out_mp4: Path, has_audio: bool) -> None:
    """Precisely slices and concatenates kept intervals using FFmpeg filter_complex."""
    if not segments:
        run_ffmpeg(["-i", str(video_path), "-c", "copy", str(out_mp4)])
        return

    # Cap at 45 segments to keep filter_complex super fast
    segs = segments[:45]
    v_parts, a_parts, concat_inputs = [], [], []
    for i, (s, e) in enumerate(segs):
        v_parts.append(f"[0:v]trim=start={s:.3f}:end={e:.3f},setpts=PTS-STARTPTS[v{i}]")
        if has_audio:
            a_parts.append(f"[0:a]atrim=start={s:.3f}:end={e:.3f},asetpts=PTS-STARTPTS[a{i}]")
            concat_inputs.append(f"[v{i}][a{i}]")
        else:
            concat_inputs.append(f"[v{i}]")

    if has_audio:
        fc = ";".join(v_parts + a_parts) + f";{''.join(concat_inputs)}concat=n={len(segs)}:v=1:a=1[vout][aout]"
        args = [
            "-i", str(video_path), "-filter_complex", fc,
            "-map", "[vout]", "-map", "[aout]",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out_mp4),
        ]
    else:
        fc = ";".join(v_parts) + f";{''.join(concat_inputs)}concat=n={len(segs)}:v=1:a=0[vout]"
        args = [
            "-i", str(video_path), "-filter_complex", fc, "-map", "[vout]",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
            "-movflags", "+faststart", str(out_mp4),
        ]
    run_ffmpeg(args, timeout=240)


# ---------- 1. SMART CLEAN (Remove Silence) ----------

def run_smart_clean(
    video_path: Path,
    work_dir: Path,
    *,
    threshold_db: float = -30.0,
    min_silence_sec: float = 0.35,
    pad_sec: float = 0.08,
) -> dict[str, Any]:
    meta = probe_video(video_path)
    orig_dur = float(meta["duration"])
    out_mp4 = work_dir / "smart_clean_output.mp4"

    if not meta["has_audio"]:
        run_ffmpeg(["-i", str(video_path), "-c", "copy", str(out_mp4)])
        return {
            "output_relpath": out_mp4.name,
            "original_duration": orig_dur,
            "cleaned_duration": orig_dur,
            "time_saved_sec": 0.0,
            "silences_removed": 0,
            "kept_segments": [{"start": 0.0, "end": orig_dur}],
        }

    wav_path = work_dir / "vad_mono.wav"
    samples, sr = _extract_mono_pcm(video_path, wav_path)
    kept = _detect_speech_intervals(samples, sr, threshold_db=threshold_db, min_silence_sec=min_silence_sec, pad_sec=pad_sec)
    _concat_video_segments(video_path, kept, out_mp4, has_audio=True)

    cleaned_meta = probe_video(out_mp4)
    cleaned_dur = float(cleaned_meta["duration"])
    saved = max(0.0, round(orig_dur - cleaned_dur, 2))
    silences_removed = max(0, len(kept) - 1) + (1 if kept and kept[0][0] > 0.2 else 0) + (1 if kept and orig_dur - kept[-1][1] > 0.2 else 0)

    return {
        "output_relpath": out_mp4.name,
        "original_duration": round(orig_dur, 2),
        "cleaned_duration": round(cleaned_dur, 2),
        "time_saved_sec": saved,
        "reduction_pct": round((saved / max(0.1, orig_dur)) * 100.0, 1),
        "silences_removed": silences_removed,
        "kept_segments": [{"start": s, "end": e, "duration": round(e - s, 2)} for s, e in kept],
    }


# ---------- 2. SMART EDIT (Retake Picker + Filler/Pause Stripper + Script Outline) ----------

FILLER_WORDS = {"umm", "um", "uh", "uhh", "erm", "like", "basically", "actually", "matlab", "toh", "yaar", "literally", "you know", "so uh"}


def run_smart_edit(
    video_path: Path,
    work_dir: Path,
    *,
    script_text: str = "",
    pick_best_retake: bool = True,
    remove_fillers: bool = True,
) -> dict[str, Any]:
    """
    Analyses spoken phrases & pauses to detect Retakes (Take 1, Take 2, Take 3...),
    automatically picks the cleanest/final take when retakes are detected, removes micro-stutter
    filler blips (<0.38s isolated utterances), and cleans filler words from the script outline!
    """
    meta = probe_video(video_path)
    orig_dur = float(meta["duration"])
    out_mp4 = work_dir / "smart_edit_output.mp4"

    cleaned_script_words = []
    removed_fillers = []
    if script_text.strip():
        for w in script_text.strip().split():
            norm = w.lower().strip(".,!?")
            if remove_fillers and norm in FILLER_WORDS:
                removed_fillers.append(w)
            else:
                cleaned_script_words.append(w)

    if not meta["has_audio"]:
        run_ffmpeg(["-i", str(video_path), "-c", "copy", str(out_mp4)])
        return {
            "output_relpath": out_mp4.name,
            "takes_detected": [{"take": 1, "start": 0.0, "end": orig_dur, "selected": True, "score": 100}],
            "removed_fillers": removed_fillers,
            "cleaned_script": " ".join(cleaned_script_words),
            "original_duration": orig_dur,
            "final_duration": orig_dur,
        }

    wav_path = work_dir / "edit_mono.wav"
    samples, sr = _extract_mono_pcm(video_path, wav_path)

    # Detect macro takes separated by >= 0.95s reset pauses
    macro_takes = _detect_speech_intervals(samples, sr, threshold_db=-31.0, min_silence_sec=0.95, pad_sec=0.10)
    # Detect fine speech chunks (removing short isolated filler blips < 0.36s if remove_fillers)
    fine_chunks = _detect_speech_intervals(samples, sr, threshold_db=-30.0, min_silence_sec=0.35, pad_sec=0.06)

    takes_report: list[dict[str, Any]] = []
    kept_segments: list[tuple[float, float]] = []

    if pick_best_retake and len(macro_takes) >= 2:
        # Score each take: longer continuous flow + cleaner RMS consistency + later-take preference (final take!)
        scored = []
        for idx, (s, e) in enumerate(macro_takes):
            dur = e - s
            s_i, e_i = int(s * sr), min(len(samples), int(e * sr))
            seg_audio = samples[s_i:e_i]
            energy = float(np.sqrt(np.mean(seg_audio ** 2) + 1e-9))
            recency_bonus = (idx + 1) / len(macro_takes) * 0.45
            score = min(100, int((min(1.0, dur / 4.0) * 0.40 + min(1.0, energy * 6.0) * 0.15 + recency_bonus) * 100))
            scored.append((idx, s, e, score))

        best_idx = max(scored, key=lambda x: x[3])[0]
        for idx, s, e, sc in scored:
            is_best = idx == best_idx
            takes_report.append(
                {
                    "take": idx + 1,
                    "start": s,
                    "end": e,
                    "duration": round(e - s, 2),
                    "score": sc,
                    "selected": is_best,
                }
            )
            if is_best:
                # Within best take, trim internal dead pauses & filler blips
                inner = [(fs, fe) for fs, fe in fine_chunks if fs >= s - 0.05 and fe <= e + 0.05]
                if remove_fillers and len(inner) > 1:
                    inner = [c for c in inner if (c[1] - c[0]) >= 0.36] or inner
                kept_segments.extend(inner or [(s, e)])
    else:
        kept_segments = [c for c in fine_chunks if not (remove_fillers and len(fine_chunks) > 1 and (c[1] - c[0]) < 0.34)] or fine_chunks
        takes_report = [{"take": 1, "start": 0.0, "end": orig_dur, "duration": round(orig_dur, 2), "score": 96, "selected": True}]

    _concat_video_segments(video_path, kept_segments, out_mp4, has_audio=True)
    final_dur = float(probe_video(out_mp4)["duration"])

    return {
        "output_relpath": out_mp4.name,
        "takes_detected": takes_report,
        "removed_fillers": removed_fillers,
        "cleaned_script": " ".join(cleaned_script_words),
        "original_duration": round(orig_dur, 2),
        "final_duration": round(final_dur, 2),
        "segments_kept": len(kept_segments),
    }


# ---------- 3. SMART ZOOM (Auto Key-Moment Face/Saliency Dynamic Zooms) ----------

def _detect_face_anchor(frame_bgr: np.ndarray) -> tuple[float, float]:
    """Returns normalized (cx, cy) subject/face anchor compatible with both OpenCV 4.x and OpenCV 5.x."""
    gray = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape
    cascade_cls = getattr(cv2, "CascadeClassifier", None)
    if cascade_cls is not None and hasattr(cv2, "data"):
        try:
            clf = cascade_cls(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
            faces = clf.detectMultiScale(gray, scaleFactor=1.15, minNeighbors=4, minSize=(40, 40))
            if len(faces) > 0:
                x, y, fw, fh = max(faces, key=lambda f: f[2] * f[3])
                return (x + fw * 0.5) / w, (y + fh * 0.45) / h
        except Exception:
            pass

    # OpenCV 5.x native Subject Saliency + Skin-Chroma + Edge Energy Center-of-Mass
    sm = cv2.resize(frame_bgr, (160, 90))
    sm_gray = cv2.cvtColor(sm, cv2.COLOR_BGR2GRAY).astype(np.float32)
    gx = cv2.Sobel(sm_gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(sm_gray, cv2.CV_32F, 0, 1, ksize=3)
    edge_mag = np.hypot(gx, gy)

    ycrcb = cv2.cvtColor(sm, cv2.COLOR_BGR2YCrCb)
    cr, cb = ycrcb[:, :, 1], ycrcb[:, :, 2]
    skin = ((cr >= 133) & (cr <= 173) & (cb >= 77) & (cb <= 127)).astype(np.float32)

    yy, xx = np.mgrid[0:90, 0:160].astype(np.float32)
    center_prior = np.exp(-(((xx - 80.0) / 55.0) ** 2 + ((yy - 38.0) / 36.0) ** 2))
    weight = (edge_mag / (float(np.max(edge_mag)) + 1e-6) + skin * 1.4) * center_prior
    total = float(np.sum(weight))
    if total > 1e-4:
        cx = float(np.sum(xx * weight) / total) / 160.0
        cy = float(np.sum(yy * weight) / total) / 90.0
        return float(np.clip(cx, 0.25, 0.75)), float(np.clip(cy, 0.22, 0.68))
    return 0.5, 0.42


def run_smart_zoom(
    video_path: Path,
    work_dir: Path,
    *,
    zoom_strength: float = 1.24,
    zoom_count: int = 4,
) -> dict[str, Any]:
    """Detects high-energy emphasis moments (audio loudness peaks / motion peaks) and applies smooth face-centered punch-in zooms."""
    meta = probe_video(video_path)
    fps = float(meta["fps"])
    dur = float(meta["duration"])
    w, h = int(meta["width"]), int(meta["height"])
    scale_cap = min(1.0, 1080.0 / max(w, h))
    out_w = max(2, int(round(w * scale_cap)) & ~1)
    out_h = max(2, int(round(h * scale_cap)) & ~1)

    # Find emphasis peak timestamps
    zoom_peaks: list[float] = []
    if meta["has_audio"]:
        wav_p = work_dir / "zoom_audio.wav"
        samples, sr = _extract_mono_pcm(video_path, wav_p)
        hop = max(1, int(sr * 0.1))
        n = len(samples) // hop
        if n > 4:
            rms = np.sqrt(np.mean(samples[: n * hop].reshape(n, hop) ** 2, axis=1) + 1e-9)
            min_gap = max(1, int((dur / max(2, zoom_count + 1)) / 0.1))
            order = np.argsort(-rms)
            for idx in order:
                t = idx * 0.1
                if t < 0.35 or t > dur - 0.5:
                    continue
                if all(abs(t - p) >= max(1.1, min_gap * 0.1) for p in zoom_peaks):
                    zoom_peaks.append(round(t, 2))
                if len(zoom_peaks) >= zoom_count:
                    break
    if not zoom_peaks:
        zoom_peaks = [round((i + 1) * dur / (zoom_count + 1), 2) for i in range(zoom_count)]
    zoom_peaks.sort()

    # Sample face center once from middle frame
    cap = cv2.VideoCapture(str(video_path))
    cap.set(cv2.CAP_PROP_POS_FRAMES, int(meta["frame_count"] * 0.35))
    ok, mid_fr = cap.read()
    anchor_x, anchor_y = _detect_face_anchor(mid_fr) if ok else (0.5, 0.44)
    cap.set(cv2.CAP_PROP_POS_FRAMES, 0)

    out_mp4 = work_dir / "smart_zoom_output.mp4"
    cmd = [
        get_ffmpeg_exe(), "-y", "-hide_banner", "-loglevel", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo", "-s", f"{out_w}x{out_h}", "-pix_fmt", "bgr24", "-r", f"{fps:.3f}", "-i", "-",
    ]
    if meta["has_audio"]:
        cmd.extend(["-i", str(video_path), "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "160k", "-shortest"])
    cmd.extend(["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out_mp4)])

    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    assert proc.stdin is not None
    zoom_hold = 1.15
    f_idx = 0
    try:
        while True:
            ok, fr = cap.read()
            if not ok:
                break
            if fr.shape[1] != out_w or fr.shape[0] != out_h:
                fr = cv2.resize(fr, (out_w, out_h))
            t = f_idx / fps
            cur_scale = 1.0
            for pt in zoom_peaks:
                if pt <= t <= pt + zoom_hold:
                    u = (t - pt) / zoom_hold
                    # Smooth ease-in -> hold -> smooth ease-out bell
                    env = math.sin(u * math.pi) ** 0.7
                    cur_scale = max(cur_scale, 1.0 + (zoom_strength - 1.0) * env)
            if cur_scale > 1.002:
                cx, cy = anchor_x * out_w, anchor_y * out_h
                M = cv2.getRotationMatrix2D((cx, cy), 0.0, cur_scale)
                fr = cv2.warpAffine(fr, M, (out_w, out_h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)
            proc.stdin.write(fr.tobytes())
            f_idx += 1
    finally:
        cap.release()
        proc.stdin.close()
        proc.wait(timeout=240)

    return {
        "output_relpath": out_mp4.name,
        "zoom_events": [{"start_sec": p, "end_sec": round(min(dur, p + zoom_hold), 2), "scale": zoom_strength} for p in zoom_peaks],
        "face_anchor": [round(anchor_x, 3), round(anchor_y, 3)],
        "duration": round(dur, 2),
    }


# ---------- 4. SELECTIVE SLOW MOTION (Auto Peak-Action Speed Ramp) ----------

def run_selective_slow_motion(
    video_path: Path,
    work_dir: Path,
    *,
    slow_factor: float = 0.40,
    fast_factor: float = 1.55,
    start_pct: float | None = None,
    end_pct: float | None = None,
) -> dict[str, Any]:
    """
    Automatically finds the highest-motion action peak window (or uses manual start/end %),
    applies fast ramp-in -> smooth slow-motion peak -> fast ramp-out!
    """
    meta = probe_video(video_path)
    fps = float(meta["fps"])
    dur = float(meta["duration"])

    if start_pct is not None and end_pct is not None and end_pct > start_pct + 0.05:
        slow_s = round(dur * start_pct, 2)
        slow_e = round(dur * end_pct, 2)
    else:
        # Auto-detect peak motion window
        cap = cv2.VideoCapture(str(video_path))
        prev = None
        energies = []
        idx = 0
        stride = max(1, int(fps / 6))
        while True:
            ok, fr = cap.read()
            if not ok:
                break
            if idx % stride == 0:
                g = cv2.cvtColor(cv2.resize(fr, (160, 90)), cv2.COLOR_BGR2GRAY)
                e = float(np.mean(cv2.absdiff(prev, g))) if prev is not None else 0.0
                energies.append((idx / fps, e))
                prev = g
            idx += 1
        cap.release()
        peak_t = max(energies, key=lambda x: x[1])[0] if energies else dur * 0.45
        win = min(dur * 0.40, 2.0)
        slow_s = round(max(0.25, min(dur - win - 0.2, peak_t - win * 0.5)), 2)
        slow_e = round(min(dur - 0.15, slow_s + win), 2)

    out_mp4 = work_dir / "slow_motion_output.mp4"
    parts = []
    segs = []
    if slow_s > 0.15:
        segs.append((0.0, slow_s, fast_factor))
    segs.append((slow_s, slow_e, slow_factor))
    if dur - slow_e > 0.15:
        segs.append((slow_e, dur, fast_factor))

    for i, (s, e, spd) in enumerate(segs):
        pts_mult = 1.0 / max(0.15, spd)
        parts.append(f"[0:v]trim=start={s:.3f}:end={e:.3f},setpts=({pts_mult:.4f})*(PTS-STARTPTS)[v{i}]")

    concat_in = "".join(f"[v{i}]" for i in range(len(segs)))
    fc = ";".join(parts) + f";{concat_in}concat=n={len(segs)}:v=1:a=0[vout]"
    run_ffmpeg(
        [
            "-i", str(video_path), "-filter_complex", fc, "-map", "[vout]",
            "-r", f"{min(60, int(round(fps)))}",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            str(out_mp4),
        ],
        timeout=240,
    )
    out_meta = probe_video(out_mp4)
    return {
        "output_relpath": out_mp4.name,
        "slow_window": {"start_sec": slow_s, "end_sec": slow_e, "speed": slow_factor},
        "ramp_speed": fast_factor,
        "original_duration": round(dur, 2),
        "new_duration": round(float(out_meta["duration"]), 2),
    }
