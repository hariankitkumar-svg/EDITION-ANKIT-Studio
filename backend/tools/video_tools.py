"""
KINETIX v3 Tools — Part 3:
  1. Long to Shorts (Top Viral Hook Clipper + 16:9 -> 9:16 Face-Tracked Vertical Crop)
  2. Remove Background (Photo Transparent PNG + Video Chroma/Studio Cutout via GrabCut/Saliency)
  3. Match Cut Finder (Visual Composition + Color + Edge Similarity Match-Cut Detector & Stitcher)
  4. Add B-Roll (Full Cutaway or Rounded PiP Overlay preserving A-Roll Voice Audio)
  5. Sound Design (Synthesized Cinema SFX: Whoosh, Bass Drop, Riser, Pop, Glitch, Shutter auto-placed on cuts)
  6. Gaming Highlights (High-Action Visual + Audio Hype Spike Auto-Montage)
  7. Universal Downloader (IG / YT / FB / TikTok HD MP4 + MP3 Extractor)
"""
from __future__ import annotations

import math
import subprocess
import wave
from pathlib import Path
from typing import Any

import cv2
import numpy as np

from backend.pipeline.cuts import detect_and_slice_cuts
from backend.pipeline.ffmpeg_utils import get_ffmpeg_exe, probe_video, run_ffmpeg
from backend.pipeline.ingest import download_reel_url
from backend.tools.smart_clean import _detect_face_anchor, _extract_mono_pcm


# ---------- 1. LONG TO SHORTS (9:16 Face-Tracked Vertical Viral Clipper) ----------

def run_long_to_shorts(
    video_path: Path,
    work_dir: Path,
    *,
    num_shorts: int = 3,
    clip_duration: float = 8.0,
) -> dict[str, Any]:
    meta = probe_video(video_path)
    fps = float(meta["fps"])
    dur = float(meta["duration"])
    w, h = int(meta["width"]), int(meta["height"])

    eff_clip_dur = min(clip_duration, max(1.5, dur / max(1, min(num_shorts, 2))))

    # Score timeline every 0.5s combining audio energy + visual motion
    audio_scores: dict[int, float] = {}
    if meta["has_audio"]:
        wav_p = work_dir / "lts_mono.wav"
        samples, sr = _extract_mono_pcm(video_path, wav_p)
        hop = max(1, int(sr * 0.5))
        for b in range(len(samples) // hop):
            seg = samples[b * hop : (b + 1) * hop]
            audio_scores[b] = float(np.sqrt(np.mean(seg ** 2) + 1e-9))

    cap = cv2.VideoCapture(str(video_path))
    prev = None
    windows: list[tuple[float, float]] = []
    step_f = max(1, int(round(fps * 0.5)))
    fi = 0
    bin_idx = 0
    while True:
        cap.set(cv2.CAP_PROP_POS_FRAMES, fi)
        ok, fr = cap.read()
        if not ok:
            break
        g = cv2.cvtColor(cv2.resize(fr, (160, 90)), cv2.COLOR_BGR2GRAY)
        mot = float(np.mean(cv2.absdiff(prev, g))) / 25.0 if prev is not None else 0.0
        aud = min(1.0, audio_scores.get(bin_idx, 0.2) * 5.0)
        windows.append((fi / fps, 0.55 * aud + 0.45 * min(1.0, mot)))
        prev = g
        fi += step_f
        bin_idx += 1

    # Select top non-overlapping viral windows
    windows.sort(key=lambda x: -x[1])
    chosen_starts: list[tuple[float, float]] = []
    max_start = max(0.0, dur - eff_clip_dur)
    for t, sc in windows:
        st = min(max_start, max(0.0, t - 0.5))
        if all(abs(st - cs) >= eff_clip_dur * 0.75 for cs, _ in chosen_starts):
            chosen_starts.append((round(st, 2), round(min(99.0, 62.0 + sc * 36.0), 1)))
        if len(chosen_starts) >= num_shorts:
            break
    if not chosen_starts:
        chosen_starts = [(0.0, 88.0)]
    chosen_starts.sort(key=lambda x: x[0])

    # Compute 9:16 crop geometry
    target_ratio = 9.0 / 16.0
    crop_h = h
    crop_w = min(w, int(round(h * target_ratio)) & ~1)
    if crop_w < 100:
        crop_w = w
        crop_h = min(h, int(round(w / target_ratio)) & ~1)

    shorts_out: list[dict[str, Any]] = []
    for idx, (st, viral_score) in enumerate(chosen_starts, start=1):
        # Detect face X anchor inside this window for smart 9:16 framing
        cap.set(cv2.CAP_PROP_POS_FRAMES, int((st + eff_clip_dur * 0.4) * fps))
        ok, fr = cap.read()
        fx = _detect_face_anchor(fr)[0] if ok else 0.5
        cx = int(fx * w)
        x0 = max(0, min(w - crop_w, cx - crop_w // 2))
        y0 = max(0, (h - crop_h) // 2)

        out_name = f"short_{idx:02d}.mp4"
        thumb_name = f"short_{idx:02d}.jpg"
        out_p = work_dir / out_name

        vf = f"crop={crop_w}:{crop_h}:{x0}:{y0},scale=720:1280:flags=lanczos"
        args = [
            "-ss", f"{st:.3f}", "-i", str(video_path), "-t", f"{eff_clip_dur:.3f}",
            "-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        ]
        if meta["has_audio"]:
            args.extend(["-c:a", "aac", "-b:a", "160k"])
        args.append(str(out_p))
        run_ffmpeg(args, timeout=180)

        if ok:
            crop_fr = fr[y0 : y0 + crop_h, x0 : x0 + crop_w]
            cv2.imwrite(str(work_dir / thumb_name), cv2.resize(crop_fr, (270, 480)), [cv2.IMWRITE_JPEG_QUALITY, 86])

        shorts_out.append(
            {
                "index": idx,
                "start_sec": st,
                "end_sec": round(min(dur, st + eff_clip_dur), 2),
                "duration_sec": round(eff_clip_dur, 2),
                "viral_score": viral_score,
                "relpath": out_name,
                "thumb_relpath": thumb_name,
            }
        )
    cap.release()
    return {"shorts": shorts_out, "source_duration": round(dur, 2)}


# ---------- 2. REMOVE BACKGROUND (Photo Transparent PNG + Video Chroma/Studio Cutout) ----------

def _grabcut_alpha_mask(bgr: np.ndarray, iters: int = 5) -> np.ndarray:
    """Computes clean feathered foreground alpha mask [0..255] via GrabCut with center-subject prior."""
    h, w = bgr.shape[:2]
    scale = min(1.0, 480.0 / max(w, h))
    sw, sh = max(32, int(w * scale)), max(32, int(h * scale))
    small = cv2.resize(bgr, (sw, sh), interpolation=cv2.INTER_AREA)

    mask = np.zeros((sh, sw), np.uint8)
    rect = (int(sw * 0.08), int(sh * 0.05), int(sw * 0.84), int(sh * 0.90))
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    try:
        cv2.grabCut(small, mask, rect, bgd, fgd, iters, cv2.GC_INIT_WITH_RECT)
        fg = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    except Exception:
        fg = np.full((sh, sw), 255, dtype=np.uint8)

    # Clean noise & smooth edges
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, k)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, k)
    fg = cv2.GaussianBlur(fg, (7, 7), 0)
    return cv2.resize(fg, (w, h), interpolation=cv2.INTER_LINEAR)


def run_remove_background(
    media_path: Path,
    work_dir: Path,
    *,
    is_video: bool = False,
    bg_hex: str = "transparent",
) -> dict[str, Any]:
    if not is_video:
        bgr = cv2.imread(str(media_path))
        if bgr is None:
            raise RuntimeError("Unable to read image file.")
        alpha = _grabcut_alpha_mask(bgr, iters=6)
        out_png = work_dir / "bg_removed.png"
        if bg_hex == "transparent":
            bgra = cv2.cvtColor(bgr, cv2.COLOR_BGR2BGRA)
            bgra[:, :, 3] = alpha
            cv2.imwrite(str(out_png), bgra)
        else:
            hc = bg_hex.lstrip("#")
            rgb = tuple(int(hc[i : i + 2], 16) for i in (0, 2, 4)) if len(hc) == 6 else (0, 255, 0)
            bg_img = np.full_like(bgr, (rgb[2], rgb[1], rgb[0]), dtype=np.uint8)
            a = alpha[:, :, None].astype(np.float32) / 255.0
            comp = np.clip(bgr.astype(np.float32) * a + bg_img.astype(np.float32) * (1.0 - a), 0, 255).astype(np.uint8)
            cv2.imwrite(str(out_png), comp)
        return {"kind": "image", "output_relpath": out_png.name, "width": bgr.shape[1], "height": bgr.shape[0]}

    # Video background removal (outputs Green-Screen or custom studio BG MP4)
    meta = probe_video(media_path)
    fps = float(meta["fps"])
    w, h = int(meta["width"]), int(meta["height"])
    scale_cap = min(1.0, 720.0 / max(w, h))
    out_w = max(2, int(round(w * scale_cap)) & ~1)
    out_h = max(2, int(round(h * scale_cap)) & ~1)

    hc = "00FF00" if bg_hex == "transparent" else bg_hex.lstrip("#")
    rgb = tuple(int(hc[i : i + 2], 16) for i in (0, 2, 4)) if len(hc) == 6 else (0, 255, 0)
    bg_bgr = np.full((out_h, out_w, 3), (rgb[2], rgb[1], rgb[0]), dtype=np.float32)

    out_mp4 = work_dir / "bg_removed_video.mp4"
    cmd = [
        get_ffmpeg_exe(), "-y", "-hide_banner", "-loglevel", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo", "-s", f"{out_w}x{out_h}", "-pix_fmt", "bgr24", "-r", f"{fps:.3f}", "-i", "-",
    ]
    if meta["has_audio"]:
        cmd.extend(["-i", str(media_path), "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "160k", "-shortest"])
    cmd.extend(["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out_mp4)])

    cap = cv2.VideoCapture(str(media_path))
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    assert proc.stdin is not None
    # Compute GrabCut every 4 frames and smoothly interpolate alpha for fast performance
    cached_alpha = None
    f_idx = 0
    try:
        while True:
            ok, fr = cap.read()
            if not ok:
                break
            fr = cv2.resize(fr, (out_w, out_h))
            if cached_alpha is None or f_idx % 5 == 0:
                new_a = _grabcut_alpha_mask(fr, iters=3).astype(np.float32) / 255.0
                cached_alpha = new_a if cached_alpha is None else (0.55 * new_a + 0.45 * cached_alpha)
            a3 = cached_alpha[:, :, None]
            comp = np.clip(fr.astype(np.float32) * a3 + bg_bgr * (1.0 - a3), 0, 255).astype(np.uint8)
            proc.stdin.write(comp.tobytes())
            f_idx += 1
    finally:
        cap.release()
        proc.stdin.close()
        proc.wait(timeout=240)

    return {"kind": "video", "output_relpath": out_mp4.name, "bg_color": f"#{hc}"}


# ---------- 3. MATCH CUT FINDER ----------

def run_match_cut_finder(video_path: Path, work_dir: Path, top_k: int = 4) -> dict[str, Any]:
    """Finds the best visual composition + color + edge Match Cut transition pairs across non-adjacent scenes."""
    meta = probe_video(video_path)
    fps = float(meta["fps"])
    n_total = max(1, int(meta["frame_count"]))
    cap = cv2.VideoCapture(str(video_path))

    sample_ids = np.linspace(0, max(0, n_total - 1), num=min(48, n_total), dtype=int)
    feats = []
    for fi in sample_ids:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(fi))
        ok, fr = cap.read()
        if not ok:
            continue
        sm = cv2.resize(fr, (96, 96))
        hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV)
        hist = cv2.calcHist([hsv], [0, 1], None, [16, 12], [0, 180, 0, 256]).ravel()
        hist = hist / (np.linalg.norm(hist) + 1e-8)
        edges = cv2.Canny(cv2.cvtColor(sm, cv2.COLOR_BGR2GRAY), 60, 160).astype(np.float32)
        grid = cv2.resize(edges, (12, 12)).ravel()
        grid = grid / (np.linalg.norm(grid) + 1e-8)
        feats.append({"t": round(float(fi / fps), 2), "hist": hist, "grid": grid, "frame": fr})
    cap.release()

    pairs = []
    min_sep = max(1.0, float(meta["duration"]) * 0.22)
    for i in range(len(feats)):
        for j in range(i + 1, len(feats)):
            if abs(feats[j]["t"] - feats[i]["t"]) < min_sep:
                continue
            c_sim = float(np.dot(feats[i]["hist"], feats[j]["hist"]))
            e_sim = float(np.dot(feats[i]["grid"], feats[j]["grid"]))
            sim = 0.55 * c_sim + 0.45 * e_sim
            pairs.append((sim, i, j))
    pairs.sort(key=lambda x: -x[0])

    matches = []
    used = set()
    for sim, i, j in pairs:
        if i in used or j in used:
            continue
        used.add(i)
        used.add(j)
        idx = len(matches) + 1
        fa_name, fb_name = f"match_{idx}_a.jpg", f"match_{idx}_b.jpg"
        cv2.imwrite(str(work_dir / fa_name), cv2.resize(feats[i]["frame"], (320, 320)), [cv2.IMWRITE_JPEG_QUALITY, 86])
        cv2.imwrite(str(work_dir / fb_name), cv2.resize(feats[j]["frame"], (320, 320)), [cv2.IMWRITE_JPEG_QUALITY, 86])
        matches.append(
            {
                "index": idx,
                "from_sec": feats[i]["t"],
                "to_sec": feats[j]["t"],
                "similarity_pct": round(min(99.5, max(55.0, sim * 100.0)), 1),
                "frame_a_relpath": fa_name,
                "frame_b_relpath": fb_name,
            }
        )
        if len(matches) >= top_k:
            break

    # Stitch top match cut preview clip (1.0s before Frame A -> immediate cut -> 1.0s from Frame B)
    preview_rel = ""
    if matches:
        top = matches[0]
        a_s = max(0.0, top["from_sec"] - 0.9)
        a_e = min(float(meta["duration"]), top["from_sec"] + 0.05)
        b_s = top["to_sec"]
        b_e = min(float(meta["duration"]), top["to_sec"] + 1.0)
        if a_e > a_s + 0.15 and b_e > b_s + 0.15:
            out_p = work_dir / "match_cut_preview.mp4"
            fc = (
                f"[0:v]trim=start={a_s:.3f}:end={a_e:.3f},setpts=PTS-STARTPTS[v0];"
                f"[0:v]trim=start={b_s:.3f}:end={b_e:.3f},setpts=PTS-STARTPTS[v1];"
                "[v0][v1]concat=n=2:v=1:a=0[vout]"
            )
            run_ffmpeg(["-i", str(video_path), "-filter_complex", fc, "-map", "[vout]", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", str(out_p)])
            preview_rel = out_p.name

    return {"matches": matches, "preview_relpath": preview_rel}


# ---------- 4. ADD B-ROLL (Full Cutaway or Rounded Picture-in-Picture) ----------

def run_add_broll(
    aroll_path: Path,
    broll_path: Path,
    work_dir: Path,
    *,
    start_sec: float = 1.0,
    duration_sec: float = 2.5,
    mode: str = "fullscreen",
) -> dict[str, Any]:
    meta = probe_video(aroll_path)
    w, h = int(meta["width"]), int(meta["height"])
    end_sec = min(float(meta["duration"]), start_sec + duration_sec)
    out_mp4 = work_dir / "broll_output.mp4"

    if mode == "pip":
        pw = int(w * 0.42) & ~1
        ph = int(h * 0.36) & ~1
        fc = (
            f"[1:v]scale={pw}:{ph}:force_original_aspect_ratio=increase,crop={pw}:{ph},setpts=PTS-STARTPTS+{start_sec:.3f}/TB[br];"
            f"[0:v][br]overlay=x=W-w-28:y=28:enable='between(t,{start_sec:.3f},{end_sec:.3f})'[vout]"
        )
    else:
        fc = (
            f"[1:v]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},setpts=PTS-STARTPTS+{start_sec:.3f}/TB[br];"
            f"[0:v][br]overlay=0:0:enable='between(t,{start_sec:.3f},{end_sec:.3f})'[vout]"
        )

    args = ["-i", str(aroll_path), "-stream_loop", "-1", "-i", str(broll_path), "-filter_complex", fc, "-map", "[vout]"]
    if meta["has_audio"]:
        args.extend(["-map", "0:a:0", "-c:a", "aac", "-b:a", "160k"])
    args.extend(["-t", f"{meta['duration']:.3f}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out_mp4)])
    run_ffmpeg(args, timeout=240)
    return {"output_relpath": out_mp4.name, "mode": mode, "start_sec": start_sec, "end_sec": round(end_sec, 2)}


# ---------- 5. SOUND DESIGN (Auto Synthesized Cinema SFX Placed on Cuts) ----------

def _synth_sfx(sfx_type: str, sr: int = 44100) -> np.ndarray:
    if sfx_type == "bass_drop":
        t = np.linspace(0, 0.9, int(sr * 0.9), dtype=np.float32)
        sig = 0.85 * np.exp(-t * 4.5) * np.sin(2 * np.pi * (110 * np.exp(-t * 4.0) + 38) * t)
    elif sfx_type == "riser":
        t = np.linspace(0, 1.2, int(sr * 1.2), dtype=np.float32)
        f = 180 + (t / 1.2) ** 2.2 * 1400
        sig = 0.55 * (t / 1.2) * np.sin(2 * np.pi * np.cumsum(f) / sr)
    elif sfx_type == "pop":
        t = np.linspace(0, 0.14, int(sr * 0.14), dtype=np.float32)
        sig = 0.75 * np.exp(-t * 32.0) * np.sin(2 * np.pi * (620 + 260 * np.exp(-t * 25)) * t)
    elif sfx_type == "glitch":
        t = np.linspace(0, 0.25, int(sr * 0.25), dtype=np.float32)
        rng = np.random.default_rng(42)
        sig = 0.5 * np.sign(np.sin(2 * np.pi * 180 * t)) * rng.uniform(-1, 1, size=len(t)).astype(np.float32) * np.exp(-t * 10)
    elif sfx_type == "shutter":
        t = np.linspace(0, 0.16, int(sr * 0.16), dtype=np.float32)
        rng = np.random.default_rng(7)
        env = np.exp(-t * 48) + 0.7 * np.exp(-np.abs(t - 0.06) * 65)
        sig = 0.7 * env * rng.normal(0, 1, size=len(t)).astype(np.float32)
    else:  # cinema whoosh
        t = np.linspace(0, 0.45, int(sr * 0.45), dtype=np.float32)
        rng = np.random.default_rng(11)
        noise = rng.normal(0, 1, size=len(t)).astype(np.float32)
        # Smooth bell envelope + low-pass moving average for airy whoosh
        env = np.maximum(0.0, np.sin(math.pi * (t / 0.45))) ** 1.6
        k = np.ones(18, dtype=np.float32) / 18.0
        sig = 0.85 * env * np.convolve(noise, k, mode="same")
    return np.clip(sig, -0.95, 0.95).astype(np.float32)


def run_sound_design(
    video_path: Path,
    work_dir: Path,
    *,
    sfx_type: str = "whoosh",
    sfx_gain: float = 0.85,
) -> dict[str, Any]:
    """Detects every cut in the video, synthesizes studio SFX, layers SFX on every cut, and remuxes cleanly!"""
    meta = probe_video(video_path)
    dur = float(meta["duration"])
    sr = 44100

    # Detect cuts to place SFX automatically
    slices = detect_and_slice_cuts(video_path, work_dir / "sfx_scan", meta=meta)
    hit_times = [float(s["start_sec"]) for s in slices[1:]] or [round(dur * 0.3, 2), round(dur * 0.65, 2)]

    base_wav = work_dir / "sfx_base.wav"
    if meta["has_audio"]:
        run_ffmpeg(["-i", str(video_path), "-vn", "-acodec", "pcm_s16le", "-ar", str(sr), "-ac", "2", str(base_wav)])
        with wave.open(str(base_wav), "rb") as wf:
            raw = wf.readframes(wf.getnframes())
        stereo = (np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0).reshape(-1, 2).copy()
    else:
        stereo = np.zeros((max(1, int(dur * sr)), 2), dtype=np.float32)

    sfx = _synth_sfx(sfx_type, sr) * float(sfx_gain)
    for t_hit in hit_times:
        # Center whoosh/riser slightly before cut so climax lands right on the cut!
        offset_s = max(0.0, t_hit - (0.18 if sfx_type in ("whoosh", "riser") else 0.02))
        idx0 = int(offset_s * sr)
        idx1 = min(len(stereo), idx0 + len(sfx))
        if idx1 > idx0:
            chunk = sfx[: idx1 - idx0]
            stereo[idx0:idx1, 0] += chunk
            stereo[idx0:idx1, 1] += chunk

    stereo = np.nan_to_num(stereo, nan=0.0, posinf=0.0, neginf=0.0)
    peak = float(np.max(np.abs(stereo))) or 1.0
    if peak > 0.96:
        stereo = stereo * (0.96 / peak)

    mix_wav = work_dir / "sound_design_mix.wav"
    with wave.open(str(mix_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes((np.clip(stereo, -1.0, 1.0) * 32767.0).astype(np.int16).tobytes())

    out_mp4 = work_dir / "sound_designed.mp4"
    run_ffmpeg(["-i", str(video_path), "-i", str(mix_wav), "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", str(out_mp4)])
    return {"output_relpath": out_mp4.name, "audio_relpath": mix_wav.name, "sfx_type": sfx_type, "sfx_placements": [round(x, 2) for x in hit_times]}


# ---------- 6. GAMING HIGHLIGHTS (Stream Action + Hype Auto-Montage) ----------

def run_gaming_highlights(video_path: Path, work_dir: Path, *, max_clips: int = 4, clip_len: float = 2.0) -> dict[str, Any]:
    """Detects high-intensity action + hype audio bursts and compiles a punchy gaming montage!"""
    meta = probe_video(video_path)
    fps = float(meta["fps"])
    dur = float(meta["duration"])
    eff_len = min(clip_len, max(1.0, dur / max(1, max_clips)))

    cap = cv2.VideoCapture(str(video_path))
    prev = None
    peaks = []
    stride = max(1, int(fps * 0.25))
    fi = 0
    while True:
        cap.set(cv2.CAP_PROP_POS_FRAMES, fi)
        ok, fr = cap.read()
        if not ok:
            break
        g = cv2.cvtColor(cv2.resize(fr, (160, 90)), cv2.COLOR_BGR2GRAY)
        if prev is not None:
            mot = float(np.mean(cv2.absdiff(prev, g)))
            edge_burst = float(np.mean(cv2.Canny(g, 80, 180))) / 25.0
            peaks.append((fi / fps, mot + edge_burst * 8.0))
        prev = g
        fi += stride
    cap.release()

    peaks.sort(key=lambda x: -x[1])
    chosen: list[tuple[float, float]] = []
    for t, sc in peaks:
        st = max(0.0, min(dur - eff_len, t - eff_len * 0.45))
        if all(abs(st - cs) >= eff_len * 0.85 for cs, _ in chosen):
            chosen.append((round(st, 2), round(st + eff_len, 2)))
        if len(chosen) >= max_clips:
            break
    if not chosen:
        chosen = [(0.0, min(dur, eff_len))]
    chosen.sort(key=lambda x: x[0])

    out_mp4 = work_dir / "gaming_highlights.mp4"
    from backend.tools.smart_clean import _concat_video_segments

    _concat_video_segments(video_path, chosen, out_mp4, has_audio=bool(meta["has_audio"]))
    return {
        "output_relpath": out_mp4.name,
        "highlights_found": len(chosen),
        "clips": [{"index": i + 1, "start_sec": s, "end_sec": e} for i, (s, e) in enumerate(chosen)],
    }


# ---------- 7. UNIVERSAL DOWNLOADER (IG / YT / FB / TikTok) ----------

def run_universal_downloader(url: str, work_dir: Path) -> dict[str, Any]:
    ing = download_reel_url(url, work_dir)
    vpath = Path(ing["video_path"])
    meta = probe_video(vpath)
    mp3_path = work_dir / "extracted_audio.mp3"
    if meta["has_audio"]:
        run_ffmpeg(["-i", str(vpath), "-vn", "-codec:a", "libmp3lame", "-qscale:a", "2", str(mp3_path)])
    return {
        "title": ing["title"],
        "platform": ing["platform"],
        "uploader": ing["uploader"],
        "video_relpath": vpath.name,
        "audio_relpath": mp3_path.name if mp3_path.exists() else "",
        "metadata": meta,
    }
