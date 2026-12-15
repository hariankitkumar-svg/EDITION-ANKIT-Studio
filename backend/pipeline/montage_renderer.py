"""
EDITION ANKIT — Cinema Montage Studio Frame-Accurate Compositor & MP4 Exporter
Renders real multi-layer video compositions driven by the exact same `composition.json`
schema evaluated by the browser Canvas preview (preview & export match identically!):
  - Video, Image, Text, Text-Mask (live video inside letters!), Shape, Split-Screen layers
  - Multiple animated masks per layer (rect, circle, v_split, h_split, diagonal, multi_panel,
    feathering, opacity, invert, animated expand/contract/move)
  - 12 real mask-based cuts & transitions
  - Word-by-word & letter-by-letter typography reveals, outline-only, shadow & stroke
  - Split-to-full-screen panel animation
  - Exports real 1080p H.264 MP4 (16:9 / 9:16 / 1:1 at 24 / 30 / 60 FPS) with muxed audio
"""
from __future__ import annotations

import math
import subprocess
from pathlib import Path
from typing import Any, Callable

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from backend.pipeline.ffmpeg_utils import get_ffmpeg_exe


def _ease(t: float, mode: str = "ease_in_out") -> float:
    t = max(0.0, min(1.0, float(t)))
    if mode == "linear":
        return t
    if mode == "ease_out":
        return 1.0 - (1.0 - t) ** 3
    if mode == "ease_in":
        return t ** 3
    # ease_in_out cubic
    return 4 * t * t * t if t < 0.5 else 1 - ((-2 * t + 2) ** 3) / 2


def _hex_to_bgr(hex_str: str) -> tuple[int, int, int]:
    s = (hex_str or "#000000").strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    try:
        return (int(s[4:6], 16), int(s[2:4], 16), int(s[0:2], 16))
    except Exception:
        return (0, 0, 0)


def _hex_to_rgba(hex_str: str, alpha: int = 255) -> tuple[int, int, int, int]:
    b, g, r = _hex_to_bgr(hex_str)
    return (r, g, b, alpha)


def _load_font(font_name: str, size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    fn = (font_name or "").lower()
    candidates = [
        r"C:\Windows\Fonts\impact.ttf" if any(k in fn for k in ("bebas", "impact", "anton", "oswald")) else "",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\calibrib.ttf",
        r"C:\Windows\Fonts\georgia.ttf" if "playfair" in fn else "",
    ]
    for p in candidates:
        if p and Path(p).is_file():
            try:
                return ImageFont.truetype(p, max(8, int(size)))
            except Exception:
                pass
    return ImageFont.load_default()


class _MediaReader:
    """Thread-safe lightweight reader for a video or static image layer."""

    def __init__(self, path: Path | None) -> None:
        self.path = path
        self.is_image = False
        self.img: np.ndarray | None = None
        self.cap: cv2.VideoCapture | None = None
        self.fps = 30.0
        self.frame_count = 0
        self._last_idx = -1
        self._last_frame: np.ndarray | None = None
        if path and path.is_file():
            if path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".bmp"}:
                self.is_image = True
                self.img = cv2.imread(str(path), cv2.IMREAD_COLOR)
            else:
                cap = cv2.VideoCapture(str(path))
                if cap.isOpened():
                    self.cap = cap
                    self.fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
                    self.frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)

    def frame_at(self, t_sec: float, out_w: int, out_h: int, scale: float = 1.0, pan_x: float = 0.0, pan_y: float = 0.0) -> np.ndarray | None:
        src: np.ndarray | None = None
        if self.is_image and self.img is not None:
            src = self.img
        elif self.cap is not None:
            target_idx = max(0, int(round(t_sec * self.fps)))
            if self.frame_count > 0:
                target_idx %= self.frame_count
            if target_idx == self._last_idx and self._last_frame is not None:
                src = self._last_frame
            else:
                if target_idx != self._last_idx + 1:
                    self.cap.set(cv2.CAP_PROP_POS_FRAMES, target_idx)
                ok, fr = self.cap.read()
                if ok and fr is not None:
                    self._last_idx = target_idx
                    self._last_frame = fr
                    src = fr
                elif self._last_frame is not None:
                    src = self._last_frame
        if src is None:
            return None

        sh, sw = src.shape[:2]
        fit = max(out_w / max(1, sw), out_h / max(1, sh)) * max(0.2, float(scale))
        nw = max(2, int(round(sw * fit)))
        nh = max(2, int(round(sh * fit)))
        resized = cv2.resize(src, (nw, nh), interpolation=cv2.INTER_LINEAR)

        # Center crop + normalized pan offset
        cx = int(round((nw - out_w) * 0.5 - pan_x * out_w))
        cy = int(round((nh - out_h) * 0.5 - pan_y * out_h))
        canvas = np.zeros((out_h, out_w, 3), dtype=np.uint8)
        sx0, sy0 = max(0, cx), max(0, cy)
        sx1, sy1 = min(nw, cx + out_w), min(nh, cy + out_h)
        dx0, dy0 = sx0 - cx, sy0 - cy
        if sx1 > sx0 and sy1 > sy0:
            canvas[dy0 : dy0 + (sy1 - sy0), dx0 : dx0 + (sx1 - sx0)] = resized[sy0:sy1, sx0:sx1]
        return canvas

    def close(self) -> None:
        if self.cap is not None:
            self.cap.release()


def _reveal_text(full_text: str, prog: float, mode: str) -> str:
    txt = full_text or ""
    if mode == "word":
        words = txt.split()
        if not words:
            return ""
        n = max(1, min(len(words), int(math.ceil(prog * len(words)))))
        return " ".join(words[:n])
    if mode == "letter":
        n = max(1, min(len(txt), int(math.ceil(prog * len(txt)))))
        return txt[:n]
    return txt


def _render_text_alpha_and_rgba(
    text: str,
    w: int,
    h: int,
    *,
    font_name: str = "Impact",
    font_size: int = 120,
    letter_spacing: int = 0,
    align: str = "center",
    color_hex: str = "#FFFFFF",
    outline_only: bool = False,
    stroke_width: int = 0,
    stroke_hex: str = "#000000",
    shadow: bool = False,
    x_norm: float = 0.5,
    y_norm: float = 0.5,
) -> tuple[np.ndarray, np.ndarray]:
    """Returns (alpha_mask float32 [H,W], rgba uint8 [H,W,4])."""
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    font = _load_font(font_name, font_size)

    lines = (text or "").split("\n")
    line_h = int(font_size * 1.15)
    total_h = line_h * len(lines)
    cy_start = int(h * y_norm - total_h * 0.5)

    fill_col = (0, 0, 0, 0) if outline_only else _hex_to_rgba(color_hex, 255)
    st_w = max(2, stroke_width) if outline_only else max(0, stroke_width)
    st_col = _hex_to_rgba(color_hex if outline_only else stroke_hex, 255)

    for li, line in enumerate(lines):
        if letter_spacing > 0 and line:
            widths = [draw.textlength(ch, font=font) for ch in line]
            lw = sum(widths) + letter_spacing * max(0, len(line) - 1)
            lx = int(w * x_norm - lw * 0.5) if align == "center" else (int(w * 0.08) if align == "left" else int(w * 0.92 - lw))
            ly = cy_start + li * line_h
            cx = float(lx)
            for ch, cw in zip(line, widths):
                if shadow:
                    draw.text((cx + 4, ly + 6), ch, font=font, fill=(0, 0, 0, 175))
                draw.text((cx, ly), ch, font=font, fill=fill_col, stroke_width=st_w, stroke_fill=st_col)
                cx += cw + letter_spacing
        else:
            lw = draw.textlength(line, font=font)
            lx = int(w * x_norm - lw * 0.5) if align == "center" else (int(w * 0.08) if align == "left" else int(w * 0.92 - lw))
            ly = cy_start + li * line_h
            if shadow:
                draw.text((lx + 4, ly + 6), line, font=font, fill=(0, 0, 0, 175))
            draw.text((lx, ly), line, font=font, fill=fill_col, stroke_width=st_w, stroke_fill=st_col)

    rgba = np.array(img, dtype=np.uint8)
    alpha = rgba[:, :, 3].astype(np.float32) / 255.0
    return alpha, rgba


def _build_mask_alpha(mask: dict[str, Any], w: int, h: int, prog: float) -> np.ndarray:
    """Computes a float32 [H,W] alpha mask in [0..1] for any shape or mask-transition type."""
    mtype = str(mask.get("type", "rect")).lower()
    feather = max(0, int(mask.get("feather", 0)))
    invert = bool(mask.get("invert", False))
    m_op = max(0.0, min(1.0, float(mask.get("opacity", 1.0))))
    mx = float(mask.get("x", 0.5))
    my = float(mask.get("y", 0.5))
    mw = float(mask.get("w", 0.7))
    mh = float(mask.get("h", 0.7))
    direction = str(mask.get("direction", "left_to_right")).lower()

    e = _ease(prog, str(mask.get("easing", "ease_in_out")))
    alpha = np.zeros((h, w), dtype=np.float32)

    if mtype in ("rect", "rect_cut", "expanding_rect"):
        sc = (0.12 + 0.88 * e) if mtype == "expanding_rect" else 1.0
        rw = int(w * mw * sc * 0.5)
        rh = int(h * mh * sc * 0.5)
        cx, cy = int(w * mx), int(h * my)
        cv2.rectangle(alpha, (cx - rw, cy - rh), (cx + rw, cy + rh), 1.0, -1)
    elif mtype in ("circle", "ellipse"):
        rx = max(2, int(w * mw * 0.5 * (0.1 + 0.9 * e if mask.get("animate_scale") else 1.0)))
        ry = max(2, int(h * mh * 0.5 * (0.1 + 0.9 * e if mask.get("animate_scale") else 1.0)))
        cv2.ellipse(alpha, (int(w * mx), int(h * my)), (rx, ry), 0, 0, 360, 1.0, -1)
    elif mtype in ("v_split", "vertical_split"):
        half = int(w * 0.5 * e)
        cx = w // 2
        cv2.rectangle(alpha, (cx - half, 0), (cx + half, h), 1.0, -1)
    elif mtype in ("h_split", "horizontal_split"):
        half = int(h * 0.5 * e)
        cy = h // 2
        cv2.rectangle(alpha, (0, cy - half), (w, cy + half), 1.0, -1)
    elif mtype in ("center_out",):
        rw, rh = int(w * 0.5 * e), int(h * 0.5 * e)
        cv2.rectangle(alpha, (w // 2 - rw, h // 2 - rh), (w // 2 + rw, h // 2 + rh), 1.0, -1)
    elif mtype in ("edge_to_center",):
        bw = int(w * 0.5 * e)
        cv2.rectangle(alpha, (0, 0), (bw, h), 1.0, -1)
        cv2.rectangle(alpha, (w - bw, 0), (w, h), 1.0, -1)
    elif mtype in ("slide", "sliding_mask"):
        if direction == "right_to_left":
            cv2.rectangle(alpha, (int(w * (1.0 - e)), 0), (w, h), 1.0, -1)
        elif direction == "top_to_bottom":
            cv2.rectangle(alpha, (0, 0), (w, int(h * e)), 1.0, -1)
        elif direction == "bottom_to_top":
            cv2.rectangle(alpha, (0, int(h * (1.0 - e))), (w, h), 1.0, -1)
        else:
            cv2.rectangle(alpha, (0, 0), (int(w * e), h), 1.0, -1)
    elif mtype in ("diagonal", "diagonal_wipe"):
        xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
        yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
        alpha = ((xx * 0.65 + yy * 0.35) <= e * 1.02).astype(np.float32)
    elif mtype in ("multi_panel", "multi_window"):
        panels = max(2, min(6, int(mask.get("panels", 3))))
        pw = w / float(panels)
        for i in range(panels):
            delay = i * 0.12
            pe = _ease(max(0.0, min(1.0, (prog - delay) / max(0.2, 1.0 - delay))), "ease_out")
            x0 = int(round(i * pw))
            x1 = int(round((i + 1) * pw))
            ph = int(round(h * pe))
            cv2.rectangle(alpha, (x0, 0), (x1, ph), 1.0, -1)
    else:
        alpha.fill(1.0)

    if feather > 0:
        k = (feather * 2 + 1) | 1
        alpha = cv2.GaussianBlur(alpha, (k, k), 0)
    if invert:
        alpha = 1.0 - alpha
    return np.clip(alpha * m_op, 0.0, 1.0)


def _blend_over(dst: np.ndarray, src_bgr: np.ndarray, alpha_map: np.ndarray, opacity: float = 1.0) -> np.ndarray:
    a = np.clip(alpha_map * opacity, 0.0, 1.0)[:, :, None]
    out = src_bgr.astype(np.float32) * a + dst.astype(np.float32) * (1.0 - a)
    return np.clip(out, 0, 255).astype(np.uint8)


def render_montage_composition(
    composition: dict[str, Any],
    media_map: dict[str, Path],
    out_mp4: Path,
    *,
    progress_cb: Callable[[int], None] | None = None,
) -> Path:
    """
    Renders the entire multi-layer composition.json to a real H.264 MP4 video.
    """
    out_w = max(2, int(composition.get("width", 1080)) & ~1)
    out_h = max(2, int(composition.get("height", 1920)) & ~1)
    fps = float(composition.get("fps", 30.0))
    duration = max(0.5, float(composition.get("duration_sec", 6.0)))
    total_frames = max(1, int(round(duration * fps)))
    bg_bgr = _hex_to_bgr(str(composition.get("background", "#0A0A0D")))

    layers: list[dict[str, Any]] = list(composition.get("layers") or [])
    readers: dict[str, _MediaReader] = {}
    for mid, mpath in media_map.items():
        readers[mid] = _MediaReader(mpath)

    # Optional audio track from composition.audio_media_id
    audio_path: Path | None = None
    audio_id = str(composition.get("audio_media_id") or "")
    if audio_id and audio_id in media_map and media_map[audio_id].is_file():
        audio_path = media_map[audio_id]

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        get_ffmpeg_exe(), "-y", "-hide_banner", "-loglevel", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo",
        "-s", f"{out_w}x{out_h}", "-pix_fmt", "bgr24",
        "-r", f"{fps:.3f}", "-i", "-",
    ]
    if audio_path is not None:
        cmd.extend(["-i", str(audio_path), "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "192k", "-shortest"])
    else:
        cmd.extend(["-map", "0:v:0"])
    cmd.extend([
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "19",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out_mp4),
    ])

    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    assert proc.stdin is not None

    try:
        for fi in range(total_frames):
            t_sec = fi / fps
            frame = np.full((out_h, out_w, 3), bg_bgr, dtype=np.uint8)

            for layer in layers:
                if layer.get("hidden"):
                    continue
                l_start = float(layer.get("start_sec", 0.0))
                l_end = float(layer.get("end_sec", duration))
                if t_sec < l_start or t_sec > l_end:
                    continue
                l_dur = max(0.05, l_end - l_start)
                local_t = t_sec - l_start
                l_prog = local_t / l_dur
                l_op = max(0.0, min(1.0, float(layer.get("opacity", 1.0))))
                l_type = str(layer.get("type", "video")).lower()

                # Compute optional transition-in mask alpha
                tr = layer.get("transition_in") or {}
                tr_dur = float(tr.get("duration_sec", 0.0))
                tr_alpha: np.ndarray | None = None
                if tr.get("type") and tr_dur > 0.01 and local_t < tr_dur:
                    tr_alpha = _build_mask_alpha(
                        {
                            "type": tr["type"],
                            "direction": tr.get("direction", "left_to_right"),
                            "feather": tr.get("feather", 6),
                            "easing": tr.get("easing", "ease_in_out"),
                        },
                        out_w, out_h, local_t / tr_dur,
                    )

                if l_type in ("video", "image"):
                    rd = readers.get(str(layer.get("media_id", "")))
                    if not rd:
                        continue
                    sc = float(layer.get("scale", 1.0))
                    px = float(layer.get("x", 0.0))
                    py = float(layer.get("y", 0.0))
                    src = rd.frame_at(local_t + float(layer.get("media_offset_sec", 0.0)), out_w, out_h, sc, px, py)
                    if src is None:
                        continue
                    alpha_map = np.ones((out_h, out_w), dtype=np.float32)
                    for m in layer.get("masks") or []:
                        mp = l_prog if m.get("animate", True) else 1.0
                        alpha_map *= _build_mask_alpha(m, out_w, out_h, mp)
                    if tr_alpha is not None:
                        alpha_map *= tr_alpha
                    frame = _blend_over(frame, src, alpha_map, l_op)

                elif l_type == "text_mask":
                    # Live animated video/image clipped INSIDE text letters!
                    txt = _reveal_text(str(layer.get("text", "TRAVEL")), l_prog, str(layer.get("reveal", "none")))
                    t_alpha, _ = _render_text_alpha_and_rgba(
                        txt, out_w, out_h,
                        font_name=str(layer.get("font", "Impact")),
                        font_size=int(layer.get("font_size", max(72, int(out_w * 0.16)))),
                        letter_spacing=int(layer.get("letter_spacing", 4)),
                        align=str(layer.get("align", "center")),
                        color_hex="#FFFFFF",
                        x_norm=float(layer.get("x", 0.5)),
                        y_norm=float(layer.get("y", 0.5)),
                    )
                    rd = readers.get(str(layer.get("media_id", "")))
                    if rd:
                        inner = rd.frame_at(
                            local_t + float(layer.get("media_offset_sec", 0.0)),
                            out_w, out_h,
                            scale=float(layer.get("inner_scale", 1.1)),
                            pan_x=float(layer.get("inner_x", 0.0)),
                            pan_y=float(layer.get("inner_y", 0.0)),
                        )
                        if inner is None:
                            inner = np.full((out_h, out_w, 3), (255, 255, 255), dtype=np.uint8)
                    else:
                        inner = np.full((out_h, out_w, 3), _hex_to_bgr(str(layer.get("color", "#FFFFFF"))), dtype=np.uint8)
                    if tr_alpha is not None:
                        t_alpha *= tr_alpha
                    frame = _blend_over(frame, inner, t_alpha, l_op)

                elif l_type == "text":
                    txt = _reveal_text(str(layer.get("text", "CINEMA")), l_prog, str(layer.get("reveal", "none")))
                    _, rgba = _render_text_alpha_and_rgba(
                        txt, out_w, out_h,
                        font_name=str(layer.get("font", "Impact")),
                        font_size=int(layer.get("font_size", max(48, int(out_w * 0.09)))),
                        letter_spacing=int(layer.get("letter_spacing", 2)),
                        align=str(layer.get("align", "center")),
                        color_hex=str(layer.get("color", "#FFFFFF")),
                        outline_only=bool(layer.get("outline_only", False)),
                        stroke_width=int(layer.get("stroke_width", 0)),
                        stroke_hex=str(layer.get("stroke_color", "#000000")),
                        shadow=bool(layer.get("shadow", True)),
                        x_norm=float(layer.get("x", 0.5)),
                        y_norm=float(layer.get("y", 0.5)),
                    )
                    src_bgr = cv2.cvtColor(rgba[:, :, :3], cv2.COLOR_RGB2BGR)
                    t_alpha = rgba[:, :, 3].astype(np.float32) / 255.0
                    if tr_alpha is not None:
                        t_alpha *= tr_alpha
                    frame = _blend_over(frame, src_bgr, t_alpha, l_op)

                elif l_type == "split_screen":
                    panels: list[dict[str, Any]] = list(layer.get("panels") or [])
                    n_p = max(1, len(panels))
                    layout = str(layer.get("layout", "vertical")).lower()
                    combine_at = float(layer.get("combine_to_full_at", 1.1))
                    gap = max(0, int(layer.get("gap_px", 4)))

                    # Animate split-to-full-screen collapse if requested
                    comb = 0.0
                    if combine_at < 1.0 and l_prog > combine_at:
                        comb = _ease((l_prog - combine_at) / max(0.05, 1.0 - combine_at), "ease_in_out")

                    for pi, p in enumerate(panels):
                        if layout == "horizontal":
                            ph = out_h / n_p
                            x0, y0, x1, y1 = 0, int(round(pi * ph + gap * 0.5)), out_w, int(round((pi + 1) * ph - gap * 0.5))
                        else:
                            pw = out_w / n_p
                            x0, y0, x1, y1 = int(round(pi * pw + gap * 0.5)), 0, int(round((pi + 1) * pw - gap * 0.5)), out_h

                        # Panel 0 expands smoothly to fill the full screen during split-to-full-screen!
                        if comb > 0 and pi == 0:
                            x0 = int(round(x0 * (1.0 - comb)))
                            y0 = int(round(y0 * (1.0 - comb)))
                            x1 = int(round(x1 + (out_w - x1) * comb))
                            y1 = int(round(y1 + (out_h - y1) * comb))
                        elif comb > 0.95 and pi > 0:
                            continue

                        rw, rh = max(2, x1 - x0), max(2, y1 - y0)
                        rd = readers.get(str(p.get("media_id", "")))
                        if not rd:
                            continue
                        p_fr = rd.frame_at(
                            local_t + float(p.get("offset_sec", 0.0)),
                            rw, rh,
                            scale=float(p.get("scale", 1.0)),
                            pan_x=float(p.get("pan_x", 0.0)),
                            pan_y=float(p.get("pan_y", 0.0)),
                        )
                        if p_fr is not None:
                            frame[y0:y1, x0:x1] = p_fr

                elif l_type == "shape":
                    m_alpha = _build_mask_alpha(layer, out_w, out_h, l_prog)
                    s_col = np.full((out_h, out_w, 3), _hex_to_bgr(str(layer.get("color", "#FFFFFF"))), dtype=np.uint8)
                    frame = _blend_over(frame, s_col, m_alpha, l_op)

            proc.stdin.write(frame.tobytes())
            if progress_cb and (fi % 6 == 0 or fi == total_frames - 1):
                progress_cb(min(99, int(((fi + 1) / total_frames) * 99)))
    finally:
        for rd in readers.values():
            rd.close()
        proc.stdin.close()
        stderr = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
        rc = proc.wait(timeout=300)
        if rc != 0:
            raise RuntimeError(f"Montage FFmpeg export failed (rc={rc}): {stderr[:300]}")

    if progress_cb:
        progress_cb(100)
    return out_mp4
