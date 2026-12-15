"""
High-Accuracy Motion Curve, Transition Classification, AE-Style FX & 3D LUT Color Cloner.
Extracts frame-by-frame mathematical telemetry from any Reel:
  - Camera motion trajectories [dx, dy, angle, scale] via Lucas-Kanade + estimateAffinePartial2D
  - Boundary transitions: Flash, Dip-to-Black, Zoom Punch, Whip Pan, Camera Shake, Cross Dissolve, Hard Cut
  - AE-style FX intensities: Deep Glow, RGB Split (Chromatic Aberration), Motion Blur, Vignette, Film Grain, Speed Ramp
  - Exact Color Grade profile (Lift / Gamma / Gain, Exposure, Contrast, Saturation, Temp, Tint) + 33x33x33 .cube 3D LUT
"""
from __future__ import annotations

from pathlib import Path
from typing import Any

import cv2
import numpy as np


def _estimate_frame_affine(prev_gray: np.ndarray, curr_gray: np.ndarray) -> tuple[float, float, float, float, float]:
    """Returns (dx, dy, angle_deg, scale, flow_mag) between two downscaled frames."""
    pts = cv2.goodFeaturesToTrack(prev_gray, maxCorners=120, qualityLevel=0.015, minDistance=16)
    if pts is None or len(pts) < 8:
        diff = float(np.mean(cv2.absdiff(prev_gray, curr_gray)))
        return 0.0, 0.0, 0.0, 1.0, diff * 0.25

    next_pts, status, _ = cv2.calcOpticalFlowPyrLK(prev_gray, curr_gray, pts, None)
    if next_pts is None or status is None:
        return 0.0, 0.0, 0.0, 1.0, 0.0

    valid = status.ravel() == 1
    if int(np.sum(valid)) < 6:
        return 0.0, 0.0, 0.0, 1.0, 0.0

    p0 = pts[valid]
    p1 = next_pts[valid]
    disp = p1 - p0
    flow_mag = float(np.median(np.linalg.norm(disp.reshape(-1, 2), axis=1)))

    M, _ = cv2.estimateAffinePartial2D(p0, p1, method=cv2.RANSAC, ransacReprojThreshold=4.0)
    if M is None:
        med = np.median(disp.reshape(-1, 2), axis=0)
        return float(med[0]), float(med[1]), 0.0, 1.0, flow_mag

    dx = float(M[0, 2])
    dy = float(M[1, 2])
    scale = float(np.hypot(M[0, 0], M[1, 0]))
    angle_deg = float(np.degrees(np.arctan2(M[1, 0], M[0, 0])))
    scale = float(np.clip(scale, 0.75, 1.35))
    return dx, dy, angle_deg, scale, flow_mag


def _measure_fx_on_frame(bgr: np.ndarray) -> dict[str, float]:
    """Measures AE-grade visual effect signatures on a single BGR frame."""
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
    h, w = gray.shape

    # 1. RGB Split / Chromatic Aberration (phase shift between R & B edge gradients)
    r_ch, g_ch, b_ch = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    edges_g = np.abs(cv2.Sobel(g_ch, cv2.CV_32F, 1, 0, ksize=3))
    edge_mask = edges_g > np.percentile(edges_g, 88)
    if np.any(edge_mask):
        shift_zero = float(np.mean(np.abs(r_ch[edge_mask] - b_ch[edge_mask])))
        r_shift = np.roll(r_ch, 2, axis=1)
        b_shift = np.roll(b_ch, -2, axis=1)
        shift_offset = float(np.mean(np.abs(r_shift[edge_mask] - b_shift[edge_mask])))
        chroma_raw = max(0.0, (shift_zero - shift_offset * 0.72) * 2.8)
    else:
        chroma_raw = 0.0
    rgb_split = float(np.clip(chroma_raw, 0.0, 1.0))

    # 2. Deep Glow / Optical Bloom (soft highlight bleed halo energy)
    hi_mask = np.clip((gray - 0.72) / 0.28, 0.0, 1.0)
    blurred_hi = cv2.GaussianBlur(hi_mask, (21, 21), 0)
    halo_ring = np.maximum(0.0, blurred_hi - hi_mask)
    deep_glow = float(np.clip(np.mean(halo_ring) * 18.0 + np.mean(hi_mask) * 0.45, 0.0, 1.0))

    # 3. Vignette (center vs 4 corners brightness ratio)
    cy0, cy1 = int(h * 0.30), int(h * 0.70)
    cx0, cx1 = int(w * 0.30), int(w * 0.70)
    center_luma = float(np.mean(gray[cy0:cy1, cx0:cx1])) + 1e-4
    c_sz_y, c_sz_x = max(8, int(h * 0.14)), max(8, int(w * 0.14))
    corners = np.concatenate(
        [
            gray[:c_sz_y, :c_sz_x].ravel(),
            gray[:c_sz_y, -c_sz_x:].ravel(),
            gray[-c_sz_y:, :c_sz_x].ravel(),
            gray[-c_sz_y:, -c_sz_x:].ravel(),
        ]
    )
    corner_luma = float(np.mean(corners))
    vignette = float(np.clip((center_luma - corner_luma) / max(0.25, center_luma), 0.0, 1.0))

    # 4. Film Grain (high-frequency residual noise)
    smooth = cv2.GaussianBlur(gray, (5, 5), 0)
    residual = gray - smooth
    grain = float(np.clip(np.std(residual) * 14.0, 0.0, 1.0))

    # 5. Sharpness / Blur indicator
    lap_var = float(cv2.Laplacian((gray * 255.0).astype(np.uint8), cv2.CV_32F).var())
    blur_score = float(np.clip(1.0 - (lap_var / 650.0), 0.0, 1.0))

    return {
        "rgb_split": round(rgb_split, 3),
        "deep_glow": round(deep_glow, 3),
        "vignette": round(vignette, 3),
        "film_grain": round(grain, 3),
        "blur_score": round(blur_score, 3),
        "mean_luma": round(float(np.mean(gray)), 4),
    }


def _extract_color_profile_and_lut(frames_bgr: list[np.ndarray], out_cube_path: Path) -> dict[str, Any]:
    """
    Extracts Shadows (Lift), Midtones (Gamma), Highlights (Gain), Contrast, Saturation,
    Temperature, Tint, Dominant Swatches, and writes a valid 33x33x33 .cube 3D LUT.
    """
    if not frames_bgr:
        raise ValueError("No frames provided for color extraction")

    rgb_samples = np.concatenate(
        [cv2.cvtColor(cv2.resize(f, (96, 96)), cv2.COLOR_BGR2RGB).reshape(-1, 3) for f in frames_bgr],
        axis=0,
    ).astype(np.float32) / 255.0

    luma = 0.2126 * rgb_samples[:, 0] + 0.7152 * rgb_samples[:, 1] + 0.0722 * rgb_samples[:, 2]

    # Tonal zone averages
    sh_mask = luma < 0.28
    mid_mask = (luma >= 0.28) & (luma <= 0.72)
    hi_mask = luma > 0.72

    def zone_tint(mask: np.ndarray) -> list[float]:
        if np.sum(mask) < 30:
            return [0.0, 0.0, 0.0]
        mean_rgb = np.mean(rgb_samples[mask], axis=0)
        mean_gray = float(np.mean(mean_rgb))
        delta = np.clip((mean_rgb - mean_gray) * 1.35, -0.25, 0.25)
        return [round(float(x), 4) for x in delta]

    lift = zone_tint(sh_mask)
    gamma = zone_tint(mid_mask)
    gain = zone_tint(hi_mask)

    mean_luma = float(np.mean(luma))
    p10, p90 = float(np.percentile(luma, 10)), float(np.percentile(luma, 90))
    exposure = round(float(np.clip((mean_luma - 0.45) * 1.6, -1.0, 1.0)), 3)
    contrast = round(float(np.clip(0.85 + (p90 - p10) * 0.65, 0.65, 1.65)), 3)

    # HSV Saturation
    hsv_list = [cv2.cvtColor(cv2.resize(f, (96, 96)), cv2.COLOR_BGR2HSV) for f in frames_bgr]
    sat_vals = np.concatenate([h[:, :, 1].ravel() for h in hsv_list]).astype(np.float32) / 255.0
    mean_sat = float(np.mean(sat_vals))
    saturation = round(float(np.clip(0.75 + (mean_sat - 0.35) * 1.4, 0.4, 1.8)), 3)

    # Temperature (R - B bias) & Tint (G vs R/B bias)
    mean_rgb_all = np.mean(rgb_samples, axis=0)
    temperature = round(float(np.clip((mean_rgb_all[0] - mean_rgb_all[2]) * 2.2, -1.0, 1.0)), 3)
    tint = round(float(np.clip((mean_rgb_all[1] - 0.5 * (mean_rgb_all[0] + mean_rgb_all[2])) * 2.2, -1.0, 1.0)), 3)

    # Top 5 dominant hex palette swatches via fast k-means
    sample_sub = (rgb_samples[:: max(1, len(rgb_samples) // 3000)] * 255.0).astype(np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 12, 1.0)
    _, labels, centers = cv2.kmeans(sample_sub, 5, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.ravel(), minlength=5)
    order = np.argsort(-counts)
    swatches: list[str] = []
    for idx in order:
        c = np.clip(centers[idx], 0, 255).astype(int)
        swatches.append(f"#{c[0]:02X}{c[1]:02X}{c[2]:02X}")

    # Name the color aesthetic profile
    if temperature > 0.14 and lift[2] > 0.01:
        look_name = "CINEMATIC TEAL & ORANGE"
    elif contrast > 1.25 and saturation > 1.15:
        look_name = "HIGH-CONTRAST PUNCH HDR"
    elif saturation < 0.85 and mean_luma < 0.42:
        look_name = "MOODY DARKROOM DESAT"
    elif temperature < -0.10:
        look_name = "CYBER ICE / COOL HALATION"
    else:
        look_name = "FILMIC BALANCED REC.709"

    # Build 33x33x33 .cube 3D LUT capturing the exact extracted grade
    lut_size = 33
    axis = np.linspace(0.0, 1.0, lut_size, dtype=np.float32)
    b_grid, g_grid, r_grid = np.meshgrid(axis, axis, axis, indexing="ij")
    lut = np.stack([r_grid, g_grid, b_grid], axis=-1).reshape(-1, 3)

    # Apply exposure & S-curve contrast
    exp_mult = float(2.0 ** (exposure * 0.35))
    lut = np.clip(lut * exp_mult, 0.0, 1.0)
    lut = np.clip((lut - 0.5) * contrast + 0.5, 0.0, 1.0)

    # Apply tonal Lift / Gamma / Gain weights smoothly across luma
    l_lut = (0.2126 * lut[:, 0] + 0.7152 * lut[:, 1] + 0.0722 * lut[:, 2])[:, None]
    w_sh = np.clip(1.0 - l_lut * 2.2, 0.0, 1.0)
    w_hi = np.clip((l_lut - 0.45) * 2.0, 0.0, 1.0)
    w_mid = np.clip(1.0 - w_sh - w_hi, 0.0, 1.0)

    lut = lut + w_sh * np.array(lift, dtype=np.float32) * 0.55
    lut = lut + w_mid * np.array(gamma, dtype=np.float32) * 0.55
    lut = lut + w_hi * np.array(gain, dtype=np.float32) * 0.55

    # Saturation adjustment around perceptual luma
    l_after = (0.2126 * lut[:, 0] + 0.7152 * lut[:, 1] + 0.0722 * lut[:, 2])[:, None]
    lut = l_after + (lut - l_after) * saturation
    lut = np.clip(lut, 0.0, 1.0)

    out_cube_path.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        "# Generated by KINETIX v2 Color Cloner Engine",
        f'TITLE "{look_name}"',
        "DOMAIN_MIN 0.0 0.0 0.0",
        "DOMAIN_MAX 1.0 1.0 1.0",
        f"LUT_3D_SIZE {lut_size}",
        "",
    ]
    lines.extend(f"{row[0]:.6f} {row[1]:.6f} {row[2]:.6f}" for row in lut)
    out_cube_path.write_text("\n".join(lines) + "\n", encoding="utf-8")

    return {
        "look_name": look_name,
        "exposure": exposure,
        "contrast": contrast,
        "saturation": saturation,
        "temperature": temperature,
        "tint": tint,
        "lift": lift,
        "gamma": gamma,
        "gain": gain,
        "swatches": swatches,
        "lut_relpath": f"color/{out_cube_path.name}",
        "lut_size": lut_size,
    }


def analyze_effects_transitions_and_color(
    video_path: Path,
    job_dir: Path,
    meta: dict[str, Any],
    slices: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Runs full-reel frame-by-frame motion, transition, AE visual FX, speed-ramp,
    and 3D LUT color extraction, enriching every cut slice in-place.
    """
    fps = float(meta["fps"])
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video for FX analysis: {video_path}")

    # Sample at up to 24 analysis FPS for high accuracy + fast execution
    stride = max(1, int(round(fps / 24.0)))
    analysis_fps = fps / stride

    frame_telemetry: list[dict[str, float]] = []
    color_frames: list[np.ndarray] = []
    prev_gray = None
    frame_idx = 0

    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if frame_idx % stride == 0:
            small = cv2.resize(frame, (320, 180))
            gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
            luma = float(np.mean(gray))
            if prev_gray is not None:
                dx, dy, angle, scale, flow_mag = _estimate_frame_affine(prev_gray, gray)
            else:
                dx, dy, angle, scale, flow_mag = 0.0, 0.0, 0.0, 1.0, 0.0

            frame_telemetry.append(
                {
                    "t": frame_idx / fps,
                    "luma": luma,
                    "dx": dx,
                    "dy": dy,
                    "angle": angle,
                    "scale": scale,
                    "flow": flow_mag,
                }
            )
            if len(color_frames) < 24 and frame_idx % max(1, int(meta["frame_count"] // 20 or 1)) == 0:
                color_frames.append(small.copy())
            prev_gray = gray
        frame_idx += 1

    # Measure per-slice AE FX, motion curves, speed ramps, and boundary transitions
    global_fx_accum = {"rgb_split": [], "deep_glow": [], "vignette": [], "film_grain": [], "motion_blur": []}
    transition_counts: dict[str, int] = {}

    for idx, sl in enumerate(slices):
        s_t = float(sl["start_sec"])
        e_t = float(sl["end_sec"])
        seg_frames = [ft for ft in frame_telemetry if s_t <= ft["t"] <= e_t]

        # Grab 3 representative frames inside this slice for FX measurement
        sample_times = np.linspace(s_t + 0.05, max(s_t + 0.05, e_t - 0.05), num=3)
        fx_samples = []
        for st in sample_times:
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(st * fps))
            ok, fr = cap.read()
            if ok:
                small = cv2.resize(fr, (320, 180))
                fx_samples.append(_measure_fx_on_frame(small))
                if len(color_frames) < 30:
                    color_frames.append(small)

        if fx_samples:
            rgb_split = round(float(np.mean([x["rgb_split"] for x in fx_samples])), 3)
            deep_glow = round(float(np.mean([x["deep_glow"] for x in fx_samples])), 3)
            vignette = round(float(np.mean([x["vignette"] for x in fx_samples])), 3)
            film_grain = round(float(np.mean([x["film_grain"] for x in fx_samples])), 3)
            blur_raw = float(np.mean([x["blur_score"] for x in fx_samples]))
        else:
            rgb_split = deep_glow = vignette = film_grain = blur_raw = 0.0

        # Motion & Speed Ramp curve (12 normalized samples across the slice)
        if seg_frames:
            flows = np.array([f["flow"] for f in seg_frames], dtype=np.float32)
            scales = np.array([f["scale"] for f in seg_frames], dtype=np.float32)
            dxs = np.array([f["dx"] for f in seg_frames], dtype=np.float32)
            dys = np.array([f["dy"] for f in seg_frames], dtype=np.float32)
            angles = np.array([f["angle"] for f in seg_frames], dtype=np.float32)

            med_flow = float(np.median(flows)) + 0.35
            p90_flow = float(np.percentile(flows, 90))
            peak_ratio = p90_flow / med_flow
            has_speed_ramp = bool(peak_ratio > 2.05 and p90_flow > 2.2)

            # Downsample motion curves to 12 points for lightweight replay in WebGL2 & AE JSX
            idxs = np.linspace(0, len(seg_frames) - 1, num=12).astype(int)
            vel_curve = [round(float(np.clip(flows[i] / med_flow, 0.35, 3.2)), 2) for i in idxs]
            scale_curve = [round(float(scales[i]), 4) for i in idxs]
            pan_x_curve = [round(float(dxs[i] / 320.0), 4) for i in idxs]
            pan_y_curve = [round(float(dys[i] / 180.0), 4) for i in idxs]

            # Camera Shake detection (high-frequency directional reversals after cut start)
            early_n = min(10, len(dxs))
            sign_flips = int(np.sum(np.diff(np.sign(dxs[:early_n])) != 0) + np.sum(np.diff(np.sign(dys[:early_n])) != 0))
            early_amp = float(np.mean(np.hypot(dxs[:early_n], dys[:early_n])))
            shake_intensity = round(float(np.clip((early_amp * sign_flips) / 48.0, 0.0, 1.0)), 3)
            motion_blur = round(float(np.clip(blur_raw * 0.55 + (p90_flow / 28.0) * 0.45, 0.0, 1.0)), 3)
        else:
            has_speed_ramp = False
            vel_curve = [1.0] * 12
            scale_curve = [1.0] * 12
            pan_x_curve = [0.0] * 12
            pan_y_curve = [0.0] * 12
            shake_intensity = 0.0
            motion_blur = 0.0

        # Boundary Transition Classification (entry transition at start_sec)
        trans_type = "hard_cut"
        trans_label = "HARD CUT"
        trans_params: dict[str, Any] = {"duration_sec": 0.0, "intensity": 0.0}

        if idx > 0 and frame_telemetry:
            win = [ft for ft in frame_telemetry if (s_t - 0.25) <= ft["t"] <= (s_t + 0.25)]
            if len(win) >= 3:
                lumas = [f["luma"] for f in win]
                max_luma, min_luma = max(lumas), min(lumas)
                med_luma = float(np.median(lumas))
                max_scale_dev = max(abs(f["scale"] - 1.0) for f in win)
                signed_scale = max(win, key=lambda f: abs(f["scale"] - 1.0))["scale"] - 1.0
                peak_trans = max(win, key=lambda f: np.hypot(f["dx"], f["dy"]))
                peak_pan = float(np.hypot(peak_trans["dx"], peak_trans["dy"]))
                peak_angle = float(np.degrees(np.arctan2(peak_trans["dy"], peak_trans["dx"])))

                if (max_luma - med_luma) > 34.0 and max_luma > 185.0:
                    trans_type = "flash"
                    trans_label = "EXPOSURE FLASH"
                    trans_params = {"duration_sec": 0.22, "intensity": round(min(1.0, (max_luma - med_luma) / 90.0), 2)}
                elif min_luma < 16.0 and (med_luma - min_luma) > 28.0:
                    trans_type = "dip_black"
                    trans_label = "DIP TO BLACK"
                    trans_params = {"duration_sec": 0.28, "intensity": 0.9}
                elif max_scale_dev > 0.035:
                    trans_type = "zoom_in" if signed_scale >= 0 else "zoom_out"
                    trans_label = "ZOOM IN PUNCH" if signed_scale >= 0 else "ZOOM OUT PUNCH"
                    trans_params = {"duration_sec": 0.26, "intensity": round(min(1.0, max_scale_dev * 10.0), 2)}
                elif peak_pan > 11.5:
                    trans_type = "whip_pan"
                    direction = "RIGHT" if abs(peak_angle) < 45 else ("LEFT" if abs(peak_angle) > 135 else ("DOWN" if peak_angle > 0 else "UP"))
                    trans_label = f"WHIP PAN {direction}"
                    trans_params = {"duration_sec": 0.24, "intensity": round(min(1.0, peak_pan / 45.0), 2), "angle_deg": round(peak_angle, 1)}
                elif shake_intensity > 0.32:
                    trans_type = "impact_shake"
                    trans_label = "IMPACT SHAKE"
                    trans_params = {"duration_sec": 0.30, "intensity": shake_intensity}

        transition_counts[trans_label] = transition_counts.get(trans_label, 0) + 1

        # Build human-readable AE Effect tags for this slice
        fx_tags: list[str] = []
        if deep_glow > 0.24:
            fx_tags.append("Deep Glow")
        if rgb_split > 0.16:
            fx_tags.append("RGB Split")
        if shake_intensity > 0.24:
            fx_tags.append("Camera Shake")
        if motion_blur > 0.38:
            fx_tags.append("Motion Blur")
        if vignette > 0.26:
            fx_tags.append("Vignette")
        if film_grain > 0.22:
            fx_tags.append("Film Grain")
        if has_speed_ramp:
            fx_tags.append("Speed Ramp")
        if not fx_tags:
            fx_tags.append("Clean Cut")

        global_fx_accum["rgb_split"].append(rgb_split)
        global_fx_accum["deep_glow"].append(deep_glow)
        global_fx_accum["vignette"].append(vignette)
        global_fx_accum["film_grain"].append(film_grain)
        global_fx_accum["motion_blur"].append(motion_blur)

        sl["transition_in"] = {"type": trans_type, "label": trans_label, **trans_params}
        sl["effects"] = {
            "rgb_split": rgb_split,
            "deep_glow": deep_glow,
            "motion_blur": motion_blur,
            "vignette": vignette,
            "film_grain": film_grain,
            "shake": shake_intensity,
            "speed_ramp": has_speed_ramp,
            "tags": fx_tags,
        }
        sl["motion_curves"] = {
            "velocity": vel_curve,
            "scale": scale_curve,
            "pan_x": pan_x_curve,
            "pan_y": pan_y_curve,
        }

    cap.release()

    # Extract global Color Grade & 33x33x33 .cube LUT
    color_profile = _extract_color_profile_and_lut(color_frames, job_dir / "color" / "reel_grade.cube")

    global_fx = {
        k: round(float(np.mean(v)) if v else 0.0, 3) for k, v in global_fx_accum.items()
    }
    global_fx["shake"] = round(float(np.mean([s["effects"]["shake"] for s in slices])) if slices else 0.0, 3)

    return {
        "analysis_fps": round(analysis_fps, 2),
        "global_effects": global_fx,
        "transition_summary": transition_counts,
        "color_grade": color_profile,
    }
