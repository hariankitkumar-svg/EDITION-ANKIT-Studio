"""
EDITION ANKIT — Cinema Montage Studio v2.0 Frame-Accurate Compositor & MP4 Exporter
Renders real multi-layer video compositions driven by the exact same `composition.json`
schema evaluated by the browser Offscreen-Alpha Canvas preview (1:1 visual parity):
  - Layer types: video, image, text_mask (live animated footage inside letters),
    text (solid / outline-only / transparent knockout card), split_screen (2/3/4 vertical,
    horizontal, unequal 65/35, 25/50/25 triptych, 2x2 grid, custom weights), shape, overlay
  - Multiple keyframed masks per layer (rect, rounded_rect, circle, ellipse, diamond,
    polygon, v_split, h_split, center_out, edge_to_center, slide, diagonal, multi_panel)
    with moving x/y & expanding/contracting w/h, feathering, opacity, invert, and combine modes
  - All 12 parameterized mask-based cuts & transitions (duration, direction, position, feather, easing)
  - Word-by-word, single-word match-cut (with custom per-word timeline cues), & letter-by-letter
    cinematic typography with keyframed position, scale, opacity, and tracking
  - Split-to-Full-Screen hero panel expansion
  - Exports real 1080p H.264 MP4 (16:9 / 9:16 / 1:1 at 24 / 30 / 60 FPS) with muxed AAC audio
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


def _lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def _ease(t: float, mode: str = "ease_in_out") -> float:
    t = max(0.0, min(1.0, float(t)))
    m = (mode or "ease_in_out").lower()
    if m == "linear":
        return t
    if m == "ease_out":
        return 1.0 - (1.0 - t) ** 3
    if m == "ease_in":
        return t ** 3
    return 4.0 * t * t * t if t < 0.5 else 1.0 - ((-2.0 * t + 2.0) ** 3) / 2.0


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
    return (r, g, b, max(0, min(255, int(alpha))))


def _load_font(font_name: str, size: int, weight: int = 800) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    fn = (font_name or "Impact").lower()
    is_bold = int(weight or 800) >= 600
    win_fonts = Path(r"C:\Windows\Fonts")

    specific: list[str] = []
    if any(k in fn for k in ("impact", "anton", "bebas")):
        specific = ["impact.ttf", "arialbd.ttf"]
    elif "oswald" in fn or "archivo" in fn:
        specific = ["bahnschrift.ttf", "impact.ttf", "arialbd.ttf"]
    elif "playfair" in fn or "georgia" in fn or "serif" in fn:
        specific = ["georgiab.ttf" if is_bold else "georgia.ttf", "timesbd.ttf"]
    elif "syne" in fn or "montserrat" in fn or "poppins" in fn:
        specific = ["segoeuib.ttf" if is_bold else "segoeui.ttf", "arialbd.ttf"]
    else:
        specific = ["arialbd.ttf" if is_bold else "arial.ttf", "segoeuib.ttf", "calibrib.ttf"]

    for fname in specific + ["arialbd.ttf", "segoeuib.ttf", "impact.ttf", "calibrib.ttf"]:
        p = win_fonts / fname
        if p.is_file():
            try:
                return ImageFont.truetype(str(p), max(8, int(round(size))))
            except Exception:
                continue
    return ImageFont.load_default()


class _MediaReader:
    """Fast sequential-friendly reader for video, static image, or RGBA sticker layers with fit modes, pan, zoom, rotate & crop."""

    def __init__(self, path: Path | None) -> None:
        self.path = path
        self.is_image = False
        self.img: np.ndarray | None = None
        self.img_alpha: np.ndarray | None = None
        self.cap: cv2.VideoCapture | None = None
        self.fps = 30.0
        self.frame_count = 0
        self._last_idx = -1
        self._last_frame: np.ndarray | None = None
        if path and path.is_file():
            if path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".bmp"}:
                self.is_image = True
                raw = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
                if raw is not None:
                    if raw.ndim == 2:
                        self.img = cv2.cvtColor(raw, cv2.COLOR_GRAY2BGR)
                    elif raw.shape[2] == 4:
                        self.img = raw[:, :, :3]
                        self.img_alpha = raw[:, :, 3].astype(np.float32) / 255.0
                    else:
                        self.img = raw[:, :, :3]
            else:
                cap = cv2.VideoCapture(str(path))
                if cap.isOpened():
                    self.cap = cap
                    self.fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
                    self.frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)

    def _raw_at(self, t_sec: float) -> tuple[np.ndarray | None, np.ndarray | None]:
        if self.is_image and self.img is not None:
            return self.img, self.img_alpha
        if self.cap is not None:
            target_idx = max(0, int(round(max(0.0, t_sec) * self.fps)))
            if self.frame_count > 0:
                target_idx %= self.frame_count
            if target_idx == self._last_idx and self._last_frame is not None:
                return self._last_frame, None
            if target_idx != self._last_idx + 1:
                self.cap.set(cv2.CAP_PROP_POS_FRAMES, target_idx)
            ok, fr = self.cap.read()
            if ok and fr is not None:
                self._last_idx = target_idx
                self._last_frame = fr
                return fr, None
            if self._last_frame is not None:
                return self._last_frame, None
        return None, None

    def addon_at(
        self,
        t_sec: float,
        out_w: int,
        out_h: int,
        x_norm: float = 0.5,
        y_norm: float = 0.5,
        width_ratio: float = 0.28,
        rotation_deg: float = 0.0,
    ) -> tuple[np.ndarray, np.ndarray] | None:
        """Positions a sticker / PNG / video overlay element at exact (x_norm, y_norm) with RGBA transparency."""
        src, alpha = self._raw_at(t_sec)
        if src is None:
            return None
        sh, sw = src.shape[:2]
        tw = max(8, int(round(out_w * max(0.03, min(2.5, float(width_ratio))))))
        th = max(8, int(round(sh * (tw / max(1, sw)))))
        bgr_s = cv2.resize(src, (tw, th), interpolation=cv2.INTER_LINEAR)
        a_s = cv2.resize(alpha, (tw, th), interpolation=cv2.INTER_LINEAR) if alpha is not None else np.ones((th, tw), dtype=np.float32)

        if abs(rotation_deg) > 0.2:
            M = cv2.getRotationMatrix2D((tw * 0.5, th * 0.5), -float(rotation_deg), 1.0)
            cos_v, sin_v = abs(M[0, 0]), abs(M[0, 1])
            nw = max(8, int(round(th * sin_v + tw * cos_v)))
            nh = max(8, int(round(th * cos_v + tw * sin_v)))
            M[0, 2] += nw * 0.5 - tw * 0.5
            M[1, 2] += nh * 0.5 - th * 0.5
            bgr_s = cv2.warpAffine(bgr_s, M, (nw, nh), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0))
            a_s = cv2.warpAffine(a_s, M, (nw, nh), flags=cv2.INTER_LINEAR, borderValue=0.0)
            tw, th = nw, nh

        cx = int(round(out_w * float(x_norm) - tw * 0.5))
        cy = int(round(out_h * float(y_norm) - th * 0.5))
        canvas_bgr = np.zeros((out_h, out_w, 3), dtype=np.uint8)
        canvas_a = np.zeros((out_h, out_w), dtype=np.float32)

        dx0, dy0 = max(0, cx), max(0, cy)
        dx1, dy1 = min(out_w, cx + tw), min(out_h, cy + th)
        if dx1 > dx0 and dy1 > dy0:
            sx0, sy0 = dx0 - cx, dy0 - cy
            canvas_bgr[dy0:dy1, dx0:dx1] = bgr_s[sy0 : sy0 + (dy1 - dy0), sx0 : sx0 + (dx1 - dx0)]
            canvas_a[dy0:dy1, dx0:dx1] = a_s[sy0 : sy0 + (dy1 - dy0), sx0 : sx0 + (dx1 - dx0)]
        return canvas_bgr, canvas_a

    def frame_at(
        self,
        t_sec: float,
        out_w: int,
        out_h: int,
        scale: float = 1.0,
        pan_x: float = 0.0,
        pan_y: float = 0.0,
        crop_l: float = 0.0,
        crop_r: float = 0.0,
        crop_t: float = 0.0,
        crop_b: float = 0.0,
        fit_mode: str = "cover",
        rotation_deg: float = 0.0,
        flip_h: bool = False,
        bg_bgr: tuple[int, int, int] = (0, 0, 0),
    ) -> np.ndarray | None:
        raw_src, raw_alpha = self._raw_at(t_sec)
        if raw_src is None:
            return None
        src = raw_src
        if raw_alpha is not None:
            bg_tile = np.full_like(src, bg_bgr)
            src = np.clip(src.astype(np.float32) * raw_alpha[:, :, None] + bg_tile.astype(np.float32) * (1.0 - raw_alpha[:, :, None]), 0, 255).astype(np.uint8)

        if flip_h:
            src = cv2.flip(src, 1)
        rot = int(round(rotation_deg)) % 360
        if rot == 90:
            src = cv2.rotate(src, cv2.ROTATE_90_CLOCKWISE)
        elif rot == 180:
            src = cv2.rotate(src, cv2.ROTATE_180)
        elif rot == 270:
            src = cv2.rotate(src, cv2.ROTATE_90_COUNTERCLOCKWISE)
        elif abs(rotation_deg) > 0.3:
            sh0, sw0 = src.shape[:2]
            M = cv2.getRotationMatrix2D((sw0 * 0.5, sh0 * 0.5), -float(rotation_deg), 1.0)
            src = cv2.warpAffine(src, M, (sw0, sh0), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)

        sh, sw = src.shape[:2]
        fm = (fit_mode or "cover").lower()

        if fm == "contain_blur":
            # Soft blurred ambient backdrop so 100% of out-of-frame landscape/portrait clips stay visible!
            bg_fit = max(out_w / max(1, sw), out_h / max(1, sh)) * 1.10
            bw, bh = max(4, int(round(sw * bg_fit))), max(4, int(round(sh * bg_fit)))
            small = cv2.resize(src, (max(16, bw // 10), max(16, bh // 10)), interpolation=cv2.INTER_AREA)
            small = cv2.GaussianBlur(small, (15, 15), 0)
            blurred_full = cv2.resize(small, (bw, bh), interpolation=cv2.INTER_LINEAR)
            bx0, by0 = max(0, (bw - out_w) // 2), max(0, (bh - out_h) // 2)
            canvas = (blurred_full[by0 : by0 + out_h, bx0 : bx0 + out_w].astype(np.float32) * 0.52).astype(np.uint8)
            if canvas.shape[0] != out_h or canvas.shape[1] != out_w:
                canvas = cv2.resize(canvas, (out_w, out_h))
            fit = min(out_w / max(1, sw), out_h / max(1, sh)) * max(0.15, float(scale))
        elif fm == "contain":
            canvas = np.full((out_h, out_w, 3), bg_bgr, dtype=np.uint8)
            fit = min(out_w / max(1, sw), out_h / max(1, sh)) * max(0.15, float(scale))
        else:
            canvas = np.full((out_h, out_w, 3), bg_bgr, dtype=np.uint8)
            fit = max(out_w / max(1, sw), out_h / max(1, sh)) * max(0.15, float(scale))

        nw = max(2, int(round(sw * fit)))
        nh = max(2, int(round(sh * fit)))
        resized = cv2.resize(src, (nw, nh), interpolation=cv2.INTER_LINEAR)

        # Matches JS drawMediaCover 1:1:
        draw_x = int(round((out_w - nw) * 0.5 + float(pan_x) * out_w * 0.5))
        draw_y = int(round((out_h - nh) * 0.5 + float(pan_y) * out_h * 0.5))

        dx0 = max(0, draw_x)
        dy0 = max(0, draw_y)
        dx1 = min(out_w, draw_x + nw)
        dy1 = min(out_h, draw_y + nh)
        if dx1 > dx0 and dy1 > dy0:
            sx0 = dx0 - draw_x
            sy0 = dy0 - draw_y
            canvas[dy0:dy1, dx0:dx1] = resized[sy0 : sy0 + (dy1 - dy0), sx0 : sx0 + (dx1 - dx0)]

        # Optional inward edge crop (0..0.45)
        if any(v > 0.001 for v in (crop_l, crop_r, crop_t, crop_b)):
            cl = max(0, min(out_w // 2 - 1, int(round(out_w * float(crop_l)))))
            cr = max(0, min(out_w // 2 - 1, int(round(out_w * float(crop_r)))))
            ct = max(0, min(out_h // 2 - 1, int(round(out_h * float(crop_t)))))
            cb = max(0, min(out_h // 2 - 1, int(round(out_h * float(crop_b)))))
            if cl > 0:
                canvas[:, :cl] = bg_bgr
            if cr > 0:
                canvas[:, out_w - cr :] = bg_bgr
            if ct > 0:
                canvas[:ct, :] = bg_bgr
            if cb > 0:
                canvas[out_h - cb :, :] = bg_bgr
        return canvas

    def close(self) -> None:
        if self.cap is not None:
            self.cap.release()


def _resolve_active_text(layer: dict[str, Any], t_global: float, l_prog: float) -> str:
    """Evaluates word-by-word, single-word match-cut, custom word_cues, or letter-by-letter text."""
    cues = layer.get("word_cues")
    if isinstance(cues, list) and cues:
        active_words: list[str] = []
        mode = str(layer.get("reveal", "word_cut")).lower()
        for c in cues:
            cs = float(c.get("start_sec", 0.0))
            ce = float(c.get("end_sec", cs + 0.5))
            w_txt = str(c.get("text", "")).strip()
            if not w_txt:
                continue
            if mode == "word":
                if t_global >= cs:
                    active_words.append(w_txt)
            else:
                if cs <= t_global <= ce:
                    return w_txt
        if active_words:
            return " ".join(active_words)
        if str(layer.get("reveal", "")).lower() == "word_cut":
            return ""

    txt = str(layer.get("text", ""))
    mode = str(layer.get("reveal", "none")).lower()
    if not txt or mode in ("none", "static", ""):
        return txt
    if mode == "word":
        words = [w for w in txt.split() if w]
        if not words:
            return ""
        n = max(1, min(len(words), int(math.ceil(max(0.001, l_prog) * len(words)))))
        return " ".join(words[:n])
    if mode == "word_cut":
        words = [w for w in txt.replace("\n", " ").split() if w]
        if not words:
            return ""
        idx = min(len(words) - 1, max(0, int(math.floor(l_prog * len(words)))))
        return words[idx]
    if mode == "letter":
        n = max(1, min(len(txt), int(math.ceil(max(0.001, l_prog) * len(txt)))))
        return txt[:n]
    return txt


def _render_text_alpha_and_rgba(
    text: str,
    w: int,
    h: int,
    *,
    font_name: str = "Impact",
    font_weight: int = 800,
    font_size: int = 120,
    text_scale: float = 1.0,
    letter_spacing: float = 0.0,
    align: str = "center",
    color_hex: str = "#FFFFFF",
    outline_only: bool = False,
    stroke_width: int = 0,
    stroke_hex: str = "#000000",
    shadow: bool = False,
    x_norm: float = 0.5,
    y_norm: float = 0.5,
) -> tuple[np.ndarray, np.ndarray, tuple[int, int, int, int]]:
    """Returns (glyph_alpha float32 [H,W], rgba uint8 [H,W,4], bbox (x0,y0,x1,y1))."""
    eff_size = max(10, int(round(font_size * max(0.15, text_scale))))
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    if not text:
        z = np.zeros((h, w), dtype=np.float32)
        return z, np.zeros((h, w, 4), dtype=np.uint8), (w // 2, h // 2, w // 2, h // 2)

    draw = ImageDraw.Draw(img)
    font = _load_font(font_name, eff_size, font_weight)

    lines = text.split("\n")
    line_h = int(round(eff_size * 1.14))
    total_h = line_h * len(lines)
    cy_start = int(round(h * y_norm - total_h * 0.5))

    fill_col = (0, 0, 0, 0) if outline_only else _hex_to_rgba(color_hex, 255)
    st_w = max(2, int(round(stroke_width))) if outline_only else max(0, int(round(stroke_width)))
    st_col = _hex_to_rgba(color_hex if outline_only else stroke_hex, 255)
    sp = float(letter_spacing)

    min_x, min_y, max_x, max_y = w, h, 0, 0

    for li, line in enumerate(lines):
        if not line:
            continue
        widths = [float(draw.textlength(ch, font=font)) for ch in line]
        lw = sum(widths) + sp * max(0, len(line) - 1)
        if align == "left":
            lx = int(round(w * max(0.04, x_norm)))
        elif align == "right":
            lx = int(round(w * min(0.96, x_norm) - lw))
        else:
            lx = int(round(w * x_norm - lw * 0.5))
        ly = cy_start + li * line_h

        min_x = min(min_x, lx)
        max_x = max(max_x, int(round(lx + lw)))
        min_y = min(min_y, ly)
        max_y = max(max_y, ly + line_h)

        sh_off_x = max(2, int(round(eff_size * 0.035)))
        sh_off_y = max(3, int(round(eff_size * 0.05)))

        if abs(sp) > 0.25:
            cx = float(lx)
            for ch, cw in zip(line, widths):
                if shadow:
                    draw.text((cx + sh_off_x, ly + sh_off_y), ch, font=font, fill=(0, 0, 0, 175))
                draw.text((cx, ly), ch, font=font, fill=fill_col, stroke_width=st_w, stroke_fill=st_col)
                cx += cw + sp
        else:
            if shadow:
                draw.text((lx + sh_off_x, ly + sh_off_y), line, font=font, fill=(0, 0, 0, 175))
            draw.text((lx, ly), line, font=font, fill=fill_col, stroke_width=st_w, stroke_fill=st_col)

    rgba = np.array(img, dtype=np.uint8)
    alpha = rgba[:, :, 3].astype(np.float32) / 255.0
    if max_x <= min_x:
        bbox = (0, 0, w, h)
    else:
        bbox = (max(0, min_x), max(0, min_y), min(w, max_x), min(h, max_y))
    return alpha, rgba, bbox


def _draw_rounded_rect(alpha: np.ndarray, cx: float, cy: float, rw: float, rh: float, radius_px: int) -> None:
    x0, y0 = int(round(cx - rw * 0.5)), int(round(cy - rh * 0.5))
    x1, y1 = int(round(cx + rw * 0.5)), int(round(cy + rh * 0.5))
    if x1 <= x0 or y1 <= y0:
        return
    r = max(0, min(int(radius_px), (x1 - x0) // 2, (y1 - y0) // 2))
    if r <= 1:
        cv2.rectangle(alpha, (x0, y0), (x1, y1), 1.0, -1)
        return
    cv2.rectangle(alpha, (x0 + r, y0), (x1 - r, y1), 1.0, -1)
    cv2.rectangle(alpha, (x0, y0 + r), (x1, y1 - r), 1.0, -1)
    for px, py in ((x0 + r, y0 + r), (x1 - r, y0 + r), (x0 + r, y1 - r), (x1 - r, y1 - r)):
        cv2.circle(alpha, (px, py), r, 1.0, -1)


def _build_mask_alpha(mask: dict[str, Any], w: int, h: int, prog: float) -> np.ndarray:
    """
    Computes a float32 [H,W] alpha mask in [0..1] for all shape masks and all 12 mask transitions.
    Matches JS buildMaskAlpha / drawMaskShape 1:1.
    """
    mtype = str(mask.get("type", "rect")).lower()
    if mtype in ("none", ""):
        return np.ones((h, w), dtype=np.float32)

    animate = bool(mask.get("animate", True))
    e = _ease(prog if animate else 0.0, str(mask.get("easing") or mask.get("ease") or "ease_in_out"))
    # For transition masks, prog always runs 0 -> 1 regardless of animate flag
    te = _ease(prog, str(mask.get("easing") or mask.get("ease") or "ease_in_out"))

    x0_n = float(mask.get("x", mask.get("cx", 0.5)))
    y0_n = float(mask.get("y", mask.get("cy", 0.5)))
    x1_n = float(mask.get("x_end", x0_n))
    y1_n = float(mask.get("y_end", y0_n))
    mx = _lerp(x0_n, x1_n, e)
    my = _lerp(y0_n, y1_n, e)

    w0_n = float(mask.get("w", 0.7))
    h0_n = float(mask.get("h", 0.6))
    w1_n = float(mask.get("w_end", w0_n))
    h1_n = float(mask.get("h_end", h0_n))
    mw = _lerp(w0_n, w1_n, e)
    mh = _lerp(h0_n, h1_n, e)

    direction = str(mask.get("direction", "left_to_right")).lower()
    feather_ref = float(mask.get("feather", 0.0))
    feather_px = max(0, int(round(feather_ref * (w / 1080.0))))
    invert = bool(mask.get("invert", False))
    m_op = max(0.0, min(1.0, float(mask.get("opacity", 1.0))))
    corner_norm = float(mask.get("radius", 0.0))

    alpha = np.zeros((h, w), dtype=np.float32)

    if mtype in ("rect", "custom_rect"):
        _draw_rounded_rect(alpha, w * mx, h * my, w * mw, h * mh, int(round(min(w, h) * corner_norm)))

    elif mtype == "rounded_rect":
        rad = int(round(min(w * mw, h * mh) * max(0.08, corner_norm or 0.16)))
        _draw_rounded_rect(alpha, w * mx, h * my, w * mw, h * mh, rad)

    elif mtype in ("rect_mask_cut", "rect_cut", "rect_window_expand", "expanding_rect"):
        # Starts from framed window (start_w, start_h) at (cx, cy) and expands cleanly to full frame
        start_w = float(mask.get("start_w", 0.22 if "window" in mtype or "expand" in mtype else 0.04))
        start_h = float(mask.get("start_h", 0.22 if "window" in mtype or "expand" in mtype else 0.04))
        cw = _lerp(start_w, 1.0, te) * w
        ch = _lerp(start_h, 1.0, te) * h
        cx = _lerp(x0_n, 0.5, te) * w
        cy = _lerp(y0_n, 0.5, te) * h
        _draw_rounded_rect(alpha, cx, cy, cw, ch, int(round(min(cw, ch) * corner_norm * (1.0 - te))))

    elif mtype == "circle":
        r = max(1, int(round(min(w * mw, h * mh) * 0.5)))
        cv2.circle(alpha, (int(round(w * mx)), int(round(h * my))), r, 1.0, -1)

    elif mtype == "ellipse":
        rx = max(1, int(round(w * mw * 0.5)))
        ry = max(1, int(round(h * mh * 0.5)))
        cv2.ellipse(alpha, (int(round(w * mx)), int(round(h * my))), (rx, ry), 0, 0, 360, 1.0, -1)

    elif mtype == "diamond":
        cx, cy = w * mx, h * my
        hw, hh = w * mw * 0.5, h * mh * 0.5
        pts = np.array([[cx, cy - hh], [cx + hw, cy], [cx, cy + hh], [cx - hw, cy]], dtype=np.int32)
        cv2.fillConvexPoly(alpha, pts, 1.0)

    elif mtype == "polygon":
        raw_pts = mask.get("points")
        if isinstance(raw_pts, list) and len(raw_pts) >= 3:
            pts = np.array([[int(round(float(p[0]) * w)), int(round(float(p[1]) * h))] for p in raw_pts], dtype=np.int32)
            cv2.fillPoly(alpha, [pts], 1.0)
        else:
            sides = max(3, min(12, int(mask.get("sides", 6))))
            cx, cy = w * mx, h * my
            rx, ry = w * mw * 0.5, h * mh * 0.5
            pts = np.array(
                [
                    [
                        int(round(cx + rx * math.cos(2 * math.pi * i / sides - math.pi / 2))),
                        int(round(cy + ry * math.sin(2 * math.pi * i / sides - math.pi / 2))),
                    ]
                    for i in range(sides)
                ],
                dtype=np.int32,
            )
            cv2.fillConvexPoly(alpha, pts, 1.0)

    elif mtype in ("v_split", "v_split_cut", "vertical_split"):
        cx = int(round(w * x0_n))
        span = max(cx, w - cx)
        half = int(round(span * te))
        cv2.rectangle(alpha, (max(0, cx - half), 0), (min(w, cx + half), h), 1.0, -1)

    elif mtype in ("h_split", "h_split_cut", "horizontal_split"):
        cy = int(round(h * y0_n))
        span = max(cy, h - cy)
        half = int(round(span * te))
        cv2.rectangle(alpha, (0, max(0, cy - half)), (w, min(h, cy + half)), 1.0, -1)

    elif mtype == "center_out":
        shape = str(mask.get("shape", "circle")).lower()
        cx, cy = w * x0_n, h * y0_n
        max_r = math.hypot(max(cx, w - cx), max(cy, h - cy))
        if shape == "rect":
            cw, ch = w * te, h * te
            _draw_rounded_rect(alpha, _lerp(cx, w * 0.5, te), _lerp(cy, h * 0.5, te), cw, ch, 0)
        else:
            cv2.circle(alpha, (int(round(cx)), int(round(cy))), max(1, int(round(max_r * te))), 1.0, -1)

    elif mtype == "edge_to_center":
        if direction in ("top_to_bottom", "bottom_to_top", "vertical"):
            bh = int(round(h * 0.5 * te))
            cv2.rectangle(alpha, (0, 0), (w, bh), 1.0, -1)
            cv2.rectangle(alpha, (0, h - bh), (w, h), 1.0, -1)
        else:
            bw = int(round(w * 0.5 * te))
            cv2.rectangle(alpha, (0, 0), (bw, h), 1.0, -1)
            cv2.rectangle(alpha, (w - bw, 0), (w, h), 1.0, -1)

    elif mtype in ("slide", "sliding_mask"):
        if direction == "right_to_left":
            cv2.rectangle(alpha, (int(round(w * (1.0 - te))), 0), (w, h), 1.0, -1)
        elif direction == "top_to_bottom":
            cv2.rectangle(alpha, (0, 0), (w, int(round(h * te))), 1.0, -1)
        elif direction == "bottom_to_top":
            cv2.rectangle(alpha, (0, int(round(h * (1.0 - te)))), (w, h), 1.0, -1)
        else:
            cv2.rectangle(alpha, (0, 0), (int(round(w * te)), h), 1.0, -1)

    elif mtype in ("diagonal", "diagonal_wipe"):
        xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
        yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
        if direction == "right_to_left":
            plane = (1.0 - xx) * 0.5 + yy * 0.5
        elif direction == "bottom_to_top":
            plane = xx * 0.5 + (1.0 - yy) * 0.5
        else:
            plane = xx * 0.5 + yy * 0.5
        alpha = (plane <= te * 1.01).astype(np.float32)

    elif mtype in ("multi_panel", "multi_panel_reveal"):
        panels = max(2, min(8, int(mask.get("panels", 3))))
        horiz = direction in ("top_to_bottom", "bottom_to_top", "horizontal")
        for i in range(panels):
            delay = i * (0.28 / max(1, panels - 1))
            pe = _ease(max(0.0, min(1.0, (prog - delay) / max(0.2, 1.0 - delay))), "ease_out")
            if horiz:
                y0 = int(round(i * h / panels))
                y1 = int(round((i + 1) * h / panels))
                pw = int(round(w * pe))
                if direction == "right_to_left":
                    cv2.rectangle(alpha, (w - pw, y0), (w, y1), 1.0, -1)
                else:
                    cv2.rectangle(alpha, (0, y0), (pw, y1), 1.0, -1)
            else:
                x0 = int(round(i * w / panels))
                x1 = int(round((i + 1) * w / panels))
                ph = int(round(h * pe))
                if direction == "bottom_to_top":
                    cv2.rectangle(alpha, (x0, h - ph), (x1, h), 1.0, -1)
                else:
                    cv2.rectangle(alpha, (x0, 0), (x1, ph), 1.0, -1)

    elif mtype == "multi_window":
        # 2x2 or 3-window staggered floating rectangular windows expanding to merge full-screen
        windows = [
            (0.26, 0.30, 0.42, 0.38, 0.0),
            (0.74, 0.34, 0.42, 0.38, 0.10),
            (0.50, 0.72, 0.82, 0.40, 0.18),
        ]
        for wx, wy, ww, wh, dly in windows:
            pe = _ease(max(0.0, min(1.0, (prog - dly) / max(0.2, 1.0 - dly))), "ease_in_out")
            cw = _lerp(ww * 0.25, 1.05, pe) * w
            ch = _lerp(wh * 0.25, 1.05, pe) * h
            cx = _lerp(wx, 0.5, pe) * w
            cy = _lerp(wy, 0.5, pe) * h
            _draw_rounded_rect(alpha, cx, cy, cw, ch, 0)

    elif mtype == "split_to_full":
        panels = max(2, min(4, int(mask.get("panels", 3))))
        pw = w / panels
        for i in range(panels):
            cx = (i + 0.5) * pw
            strip_w = _lerp(pw * 0.42, pw * 1.04, te)
            strip_h = _lerp(h * 0.62, h * 1.0, te)
            _draw_rounded_rect(alpha, cx, h * 0.5, strip_w, strip_h, 0)

    elif mtype == "custom_mask":
        shape = str(mask.get("shape", "diamond")).lower()
        sub = dict(mask)
        sub["type"] = shape if shape in ("circle", "diamond", "rounded_rect", "rect", "polygon") else "diamond"
        sub["w"] = float(mask.get("start_w", 0.12))
        sub["h"] = float(mask.get("start_h", 0.12))
        sub["w_end"] = 1.65
        sub["h_end"] = 1.65
        sub["x_end"] = 0.5
        sub["y_end"] = 0.5
        sub["animate"] = True
        return _build_mask_alpha(sub, w, h, prog)

    else:
        alpha.fill(1.0)

    if feather_px > 0:
        k = (feather_px * 2 + 1) | 1
        alpha = cv2.GaussianBlur(alpha, (k, k), 0)
    if invert:
        alpha = 1.0 - alpha
    return np.clip(alpha * m_op, 0.0, 1.0)


def _combine_masks(masks: list[dict[str, Any]], w: int, h: int, l_prog: float) -> np.ndarray:
    if not masks:
        return np.ones((h, w), dtype=np.float32)
    valid = [m for m in masks if isinstance(m, dict) and str(m.get("type", "none")).lower() not in ("none", "")]
    if not valid:
        return np.ones((h, w), dtype=np.float32)

    acc: np.ndarray | None = None
    for m in valid:
        a = _build_mask_alpha(m, w, h, l_prog)
        mode = str(m.get("mode", "intersect")).lower()
        if acc is None:
            acc = a
        elif mode == "add":
            acc = np.clip(acc + a, 0.0, 1.0)
        elif mode == "subtract":
            acc = np.clip(acc - a, 0.0, 1.0)
        else:
            acc = acc * a
    return acc if acc is not None else np.ones((h, w), dtype=np.float32)


def _apply_visual_effects(
    img_bgr: np.ndarray,
    effects: list[Any],
    local_t: float,
    l_dur: float,
    l_prog: float,
) -> np.ndarray:
    """Applies real frame-level DSP / shader visual effects cloned from the reference reel or pasted by user."""
    if not effects:
        return img_bgr
    out = img_bgr
    h, w = out.shape[:2]

    for fx_item in effects:
        if isinstance(fx_item, str):
            fx_id, amt = fx_item.lower(), 0.75
        elif isinstance(fx_item, dict):
            fx_id = str(fx_item.get("id") or fx_item.get("type") or "").lower()
            amt = max(0.0, min(1.5, float(fx_item.get("intensity", 0.75))))
        else:
            continue
        if not fx_id or amt <= 0.01:
            continue

        if fx_id in ("rgb_split", "chromatic"):
            shift = max(2, int(round(w * 0.011 * amt)))
            res = out.copy()
            res[:, shift:, 2] = out[:, :-shift, 2]   # Red channel right
            res[:, :-shift, 0] = out[:, shift:, 0]   # Blue channel left
            out = res

        elif fx_id in ("white_flash", "flash"):
            flash_dur = min(0.38, max(0.14, l_dur * 0.28))
            if local_t < flash_dur:
                f_str = ((1.0 - local_t / flash_dur) ** 2.1) * min(1.0, amt * 1.15)
                out = np.clip(out.astype(np.float32) * (1.0 - f_str) + 255.0 * f_str, 0, 255).astype(np.uint8)

        elif fx_id == "black_fade":
            fade_dur = min(0.45, max(0.16, l_dur * 0.30))
            if local_t < fade_dur:
                f_mul = (local_t / fade_dur) ** 1.4
                out = (out.astype(np.float32) * f_mul).astype(np.uint8)

        elif fx_id in ("dream_glow", "glow", "halation"):
            small = cv2.resize(out, (max(8, w // 4), max(8, h // 4)), interpolation=cv2.INTER_AREA)
            blur = cv2.GaussianBlur(small, (17, 17), 0)
            bloom = cv2.resize(blur, (w, h), interpolation=cv2.INTER_LINEAR).astype(np.float32)
            # Screen-like highlight bloom
            of = out.astype(np.float32)
            hi = np.clip((bloom - 110.0) * 1.6, 0.0, 255.0)
            out = np.clip(of + hi * (0.48 * amt), 0, 255).astype(np.uint8)

        elif fx_id in ("film_grain", "grain"):
            rng = np.random.default_rng(int(local_t * 1000) & 0xFFFF)
            noise = rng.normal(0.0, 14.0 * amt, size=(h // 2 + 1, w // 2 + 1)).astype(np.float32)
            noise_up = cv2.resize(noise, (w, h), interpolation=cv2.INTER_NEAREST)[:, :, None]
            out = np.clip(out.astype(np.float32) + noise_up, 0, 255).astype(np.uint8)

        elif fx_id in ("bw_noir", "monochrome", "bw"):
            gray = cv2.cvtColor(out, cv2.COLOR_BGR2GRAY).astype(np.float32)
            gray = np.clip((gray - 128.0) * (1.0 + 0.25 * amt) + 128.0, 0, 255)
            bw3 = np.stack([gray, gray, gray], axis=-1)
            out = np.clip(out.astype(np.float32) * (1.0 - min(1.0, amt)) + bw3 * min(1.0, amt), 0, 255).astype(np.uint8)

        elif fx_id in ("warm_golden", "warm"):
            of = out.astype(np.float32)
            of[:, :, 2] *= 1.0 + 0.14 * amt  # Red
            of[:, :, 1] *= 1.0 + 0.05 * amt  # Green
            of[:, :, 0] *= 1.0 - 0.11 * amt  # Blue
            out = np.clip(of, 0, 255).astype(np.uint8)

        elif fx_id in ("teal_orange", "cinema_lut"):
            of = out.astype(np.float32)
            lum = (0.114 * of[:, :, 0] + 0.587 * of[:, :, 1] + 0.299 * of[:, :, 2]) / 255.0
            sh_w = (1.0 - lum)[:, :, None] * amt
            hi_w = lum[:, :, None] * amt
            of[:, :, 0:1] += 22.0 * sh_w - 12.0 * hi_w   # Teal shadows
            of[:, :, 2:3] += 22.0 * hi_w - 10.0 * sh_w   # Warm highlights
            of = (of - 128.0) * (1.0 + 0.12 * amt) + 128.0
            out = np.clip(of, 0, 255).astype(np.uint8)

        elif fx_id in ("moody_contrast", "moody"):
            of = out.astype(np.float32)
            of = (of - 128.0) * (1.0 + 0.28 * amt) + 122.0
            hsv = cv2.cvtColor(np.clip(of, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
            hsv[:, :, 1] *= max(0.55, 1.0 - 0.22 * amt)
            out = cv2.cvtColor(np.clip(hsv, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)

        elif fx_id in ("vibrant_pop", "vibrant"):
            hsv = cv2.cvtColor(out, cv2.COLOR_BGR2HSV).astype(np.float32)
            hsv[:, :, 1] = np.clip(hsv[:, :, 1] * (1.0 + 0.32 * amt), 0, 255)
            out = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)

        elif fx_id in ("vintage_sepia", "vintage"):
            of = out.astype(np.float32)
            tr = 0.393 * of[:, :, 2] + 0.769 * of[:, :, 1] + 0.189 * of[:, :, 0]
            tg = 0.349 * of[:, :, 2] + 0.686 * of[:, :, 1] + 0.168 * of[:, :, 0]
            tb = 0.272 * of[:, :, 2] + 0.534 * of[:, :, 1] + 0.131 * of[:, :, 0]
            sep = np.stack([tb, tg, tr], axis=-1)
            mix = min(1.0, amt * 0.75)
            out = np.clip(of * (1.0 - mix) + sep * mix, 0, 255).astype(np.uint8)

        elif fx_id == "vignette":
            xx = np.linspace(-1.0, 1.0, w, dtype=np.float32)[None, :]
            yy = np.linspace(-1.0, 1.0, h, dtype=np.float32)[:, None]
            rad = np.sqrt(xx * xx + yy * yy)
            vig = np.clip(1.0 - np.clip(rad - 0.45, 0.0, 1.0) * (0.95 * amt), 0.2, 1.0)[:, :, None]
            out = (out.astype(np.float32) * vig).astype(np.uint8)

        elif fx_id in ("blur_focus", "rack_focus"):
            focus_dur = min(0.5, max(0.18, l_dur * 0.32))
            if local_t < focus_dur:
                rad_px = int(round((1.0 - local_t / focus_dur) * 18 * amt))
                if rad_px >= 1:
                    k = (rad_px * 2 + 1) | 1
                    out = cv2.GaussianBlur(out, (k, k), 0)

        elif fx_id == "motion_blur":
            mb_dur = min(0.32, max(0.14, l_dur * 0.24))
            if local_t < mb_dur:
                ksize = max(3, int(round((1.0 - local_t / mb_dur) * 28 * amt)) | 1)
                kernel = np.zeros((1, ksize), dtype=np.float32)
                kernel[0, :] = 1.0 / ksize
                out = cv2.filter2D(out, -1, kernel)

        elif fx_id == "strobe":
            pulse = 1.0 + 0.38 * amt * max(0.0, math.sin(local_t * 28.0))
            out = np.clip(out.astype(np.float32) * pulse, 0, 255).astype(np.uint8)

    return out


def _compute_motion_fx_offsets(effects: list[Any], local_t: float, l_prog: float) -> tuple[float, float, float, float]:
    """Computes extra (scale_mul, dx_pan, dy_pan, time_warp_mul) from camera/speed effects."""
    sc_mul = 1.0
    dx, dy = 0.0, 0.0
    spd_mul = 1.0
    for fx_item in effects or []:
        if isinstance(fx_item, str):
            fx_id, amt = fx_item.lower(), 0.75
        elif isinstance(fx_item, dict):
            fx_id = str(fx_item.get("id") or fx_item.get("type") or "").lower()
            amt = max(0.0, min(1.5, float(fx_item.get("intensity", 0.75))))
        else:
            continue
        if fx_id == "zoom_in":
            sc_mul *= 1.0 + (0.20 * amt) * _ease(l_prog, "ease_out")
        elif fx_id == "zoom_out":
            sc_mul *= 1.0 + (0.20 * amt) * (1.0 - _ease(l_prog, "ease_out"))
        elif fx_id in ("handheld_shake", "shake"):
            decay = max(0.35, 1.0 - l_prog * 0.55)
            sc_mul *= 1.0 + 0.04 * amt
            dx += math.sin(local_t * 34.0) * 0.032 * amt * decay
            dy += math.cos(local_t * 27.0) * 0.024 * amt * decay
        elif fx_id == "speed_ramp":
            # Fast entry -> smooth slow-mo middle -> fast exit
            spd_mul *= 1.55 - 0.95 * math.sin(math.pi * l_prog)
    return sc_mul, dx, dy, max(0.25, spd_mul)


def _blend_over(
    dst: np.ndarray,
    src_bgr: np.ndarray,
    alpha_map: np.ndarray,
    opacity: float = 1.0,
    blend_mode: str = "normal",
) -> np.ndarray:
    a = np.clip(alpha_map * float(opacity), 0.0, 1.0)[:, :, None]
    d_f = dst.astype(np.float32)
    s_f = src_bgr.astype(np.float32)
    bm = (blend_mode or "normal").lower()

    if bm == "screen":
        blended = 255.0 - ((255.0 - d_f) * (255.0 - s_f) / 255.0)
    elif bm == "multiply":
        blended = (d_f * s_f) / 255.0
    elif bm == "add":
        blended = np.clip(d_f + s_f, 0.0, 255.0)
    elif bm == "overlay":
        low = (2.0 * d_f * s_f) / 255.0
        high = 255.0 - (2.0 * (255.0 - d_f) * (255.0 - s_f) / 255.0)
        blended = np.where(d_f < 128.0, low, high)
    else:
        blended = s_f

    out = blended * a + d_f * (1.0 - a)
    return np.clip(out, 0.0, 255.0).astype(np.uint8)


def _compute_split_panel_rects(
    layer: dict[str, Any],
    panels: list[dict[str, Any]],
    out_w: int,
    out_h: int,
    gap_px: int,
) -> list[tuple[float, float, float, float]]:
    """Computes normalized->pixel rectangles for 2/3/4 vertical, horizontal, unequal, 2x2 grid & custom weights."""
    n = len(panels)
    if n == 0:
        return []
    layout = str(layer.get("layout", "vertical")).lower()
    half_g = gap_px * 0.5

    if layout == "grid_2x2" and n >= 4:
        hw, hh = out_w * 0.5, out_h * 0.5
        return [
            (0.0, 0.0, hw - half_g, hh - half_g),
            (hw + half_g, 0.0, float(out_w), hh - half_g),
            (0.0, hh + half_g, hw - half_g, float(out_h)),
            (hw + half_g, hh + half_g, float(out_w), float(out_h)),
        ] + [(0.0, 0.0, float(out_w), float(out_h))] * max(0, n - 4)

    is_horiz = layout in ("horizontal", "horizontal_2", "horizontal_3")
    if layout == "unequal_65_35" and n >= 2:
        weights = [0.65, 0.35] + [0.35] * (n - 2)
    elif layout == "unequal_25_50_25" and n >= 3:
        weights = [0.25, 0.50, 0.25] + [0.25] * (n - 3)
    elif layout == "custom":
        weights = [max(0.1, float(p.get("weight", 1.0))) for p in panels]
    else:
        weights = [max(0.1, float(p.get("weight", 1.0))) if "weight" in p else 1.0 for p in panels]

    tot_w = sum(weights) or 1.0
    rects: list[tuple[float, float, float, float]] = []
    cursor = 0.0
    for idx, wt in enumerate(weights):
        span = wt / tot_w
        nxt = cursor + span
        if is_horiz:
            y0 = cursor * out_h + (0.0 if idx == 0 else half_g)
            y1 = nxt * out_h - (0.0 if idx == n - 1 else half_g)
            rects.append((0.0, y0, float(out_w), max(y0 + 2.0, y1)))
        else:
            x0 = cursor * out_w + (0.0 if idx == 0 else half_g)
            x1 = nxt * out_w - (0.0 if idx == n - 1 else half_g)
            rects.append((x0, 0.0, max(x0 + 2.0, x1), float(out_h)))
        cursor = nxt
    return rects


def render_montage_composition(
    composition: dict[str, Any],
    media_map: dict[str, Path],
    out_mp4: Path,
    *,
    progress_cb: Callable[[int], None] | None = None,
) -> Path:
    """Renders the entire multi-layer composition.json v2 to a real 1080p H.264 MP4 video."""
    out_w = max(2, int(composition.get("width", 1080)) & ~1)
    out_h = max(2, int(composition.get("height", 1920)) & ~1)
    ref_scale = out_w / 1080.0
    fps = max(12.0, min(60.0, float(composition.get("fps", 30.0))))
    duration = max(0.5, float(composition.get("duration_sec", 6.0)))
    total_frames = max(1, int(round(duration * fps)))
    bg_bgr = _hex_to_bgr(str(composition.get("background", "#0A0A0D")))

    layers: list[dict[str, Any]] = list(composition.get("layers") or [])
    readers: dict[str, _MediaReader] = {mid: _MediaReader(mpath) for mid, mpath in media_map.items()}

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
        cmd.extend(["-i", str(audio_path), "-map", "0:v:0", "-map", "1:a:0?", "-c:a", "aac", "-b:a", "192k", "-shortest"])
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
                l_dur = max(0.04, l_end - l_start)
                local_t = t_sec - l_start
                l_prog = max(0.0, min(1.0, local_t / l_dur))
                e_prog = _ease(l_prog, str(layer.get("easing", "ease_in_out")))

                op_start = float(layer.get("opacity", 1.0))
                op_end = float(layer.get("opacity_end", op_start)) if layer.get("opacity_end") is not None else op_start
                l_op = max(0.0, min(1.0, _lerp(op_start, op_end, e_prog)))
                blend_mode = str(layer.get("blend_mode", "normal"))
                l_type = str(layer.get("type", "video")).lower()

                # Combined layer masks + optional transition-in / transition-out mask
                mask_alpha = _combine_masks(list(layer.get("masks") or []), out_w, out_h, l_prog)

                tr_in = layer.get("transition_in") or {}
                tr_type = str(tr_in.get("type", "none")).lower()
                tr_dur = float(tr_in.get("duration_sec", 0.0))
                tr_delay = max(0.0, float(tr_in.get("delay_sec", 0.0)))
                if tr_type not in ("none", "") and tr_dur > 0.01 and local_t < (tr_delay + tr_dur):
                    if local_t <= tr_delay:
                        continue
                    tr_p = (local_t - tr_delay) / tr_dur
                    mask_alpha = mask_alpha * _build_mask_alpha(tr_in, out_w, out_h, tr_p)

                tr_out = layer.get("transition_out") or {}
                tro_type = str(tr_out.get("type", "none")).lower()
                tro_dur = float(tr_out.get("duration_sec", 0.0))
                if tro_type not in ("none", "") and tro_dur > 0.01 and (l_dur - local_t) < tro_dur:
                    tro_p = max(0.0, (l_dur - local_t) / tro_dur)
                    mask_alpha = mask_alpha * _build_mask_alpha(tr_out, out_w, out_h, tro_p)

                if l_type in ("video", "image", "overlay"):
                    rd = readers.get(str(layer.get("media_id", "")))
                    if not rd:
                        continue
                    fx_list = list(layer.get("effects") or [])
                    fx_sc, fx_dx, fx_dy, fx_spd = _compute_motion_fx_offsets(fx_list, local_t, l_prog)

                    sc0 = float(layer.get("scale", 1.0))
                    sc1 = float(layer.get("scale_end", sc0)) if layer.get("scale_end") is not None else sc0
                    px0 = float(layer.get("pan_x", 0.0))
                    px1 = float(layer.get("pan_x_end", px0)) if layer.get("pan_x_end") is not None else px0
                    py0 = float(layer.get("pan_y", 0.0))
                    py1 = float(layer.get("pan_y_end", py0)) if layer.get("pan_y_end") is not None else py0
                    off_s = float(layer.get("offset_sec", layer.get("media_offset_sec", 0.0)))
                    spd = max(0.1, float(layer.get("speed", 1.0))) * fx_spd

                    src = rd.frame_at(
                        off_s + local_t * spd,
                        out_w,
                        out_h,
                        scale=_lerp(sc0, sc1, e_prog) * fx_sc,
                        pan_x=_lerp(px0, px1, e_prog) + fx_dx,
                        pan_y=_lerp(py0, py1, e_prog) + fx_dy,
                        crop_l=float(layer.get("crop_l", 0.0)),
                        crop_r=float(layer.get("crop_r", 0.0)),
                        crop_t=float(layer.get("crop_t", 0.0)),
                        crop_b=float(layer.get("crop_b", 0.0)),
                        fit_mode=str(layer.get("fit_mode", "cover")),
                        rotation_deg=float(layer.get("rotation_deg", 0.0)),
                        flip_h=bool(layer.get("flip_h", False)),
                        bg_bgr=bg_bgr,
                    )
                    if src is None:
                        continue
                    if fx_list:
                        src = _apply_visual_effects(src, fx_list, local_t, l_dur, l_prog)

                    # Render any slot-attached add-ons (imported stickers, searched PNGs, overlays) inside the layer!
                    for ad in layer.get("addons") or []:
                        ad_rd = readers.get(str(ad.get("media_id", "")))
                        if not ad_rd:
                            continue
                        ad_pair = ad_rd.addon_at(
                            local_t,
                            out_w,
                            out_h,
                            x_norm=float(ad.get("x", 0.5)),
                            y_norm=float(ad.get("y", 0.5)),
                            width_ratio=float(ad.get("scale", 0.28)),
                            rotation_deg=float(ad.get("rotation_deg", 0.0)),
                        )
                        if ad_pair is not None:
                            src = _blend_over(src, ad_pair[0], ad_pair[1], float(ad.get("opacity", 1.0)), str(ad.get("blend_mode", "normal")))

                    eff_blend = str(layer.get("blend_mode", "screen" if l_type == "overlay" else "normal"))
                    frame = _blend_over(frame, src, mask_alpha, l_op, eff_blend)

                elif l_type == "addon":
                    ad_rd = readers.get(str(layer.get("media_id", "")))
                    if not ad_rd:
                        continue
                    ad_pair = ad_rd.addon_at(
                        local_t,
                        out_w,
                        out_h,
                        x_norm=float(layer.get("x", 0.5)),
                        y_norm=float(layer.get("y", 0.5)),
                        width_ratio=float(layer.get("scale", 0.28)),
                        rotation_deg=float(layer.get("rotation_deg", 0.0)),
                    )
                    if ad_pair is not None:
                        frame = _blend_over(frame, ad_pair[0], ad_pair[1] * mask_alpha, l_op, blend_mode)

                elif l_type == "text_mask":
                    txt = _resolve_active_text(layer, t_sec, l_prog)
                    if not txt:
                        continue
                    x_cur = _lerp(float(layer.get("x", 0.5)), float(layer.get("x_end", layer.get("x", 0.5))), e_prog)
                    y_cur = _lerp(float(layer.get("y", 0.5)), float(layer.get("y_end", layer.get("y", 0.5))), e_prog)
                    ts_cur = _lerp(float(layer.get("text_scale", 1.0)), float(layer.get("text_scale_end", layer.get("text_scale", 1.0))), e_prog)
                    sp0 = float(layer.get("letter_spacing", 4.0))
                    sp_cur = _lerp(sp0, float(layer.get("tracking_end", sp0)), e_prog) * ref_scale
                    fsize = int(round(float(layer.get("font_size", 160)) * ref_scale))

                    t_alpha, _, _ = _render_text_alpha_and_rgba(
                        txt,
                        out_w,
                        out_h,
                        font_name=str(layer.get("font", "Impact")),
                        font_weight=int(layer.get("font_weight", 900)),
                        font_size=fsize,
                        text_scale=ts_cur,
                        letter_spacing=sp_cur,
                        align=str(layer.get("align", "center")),
                        color_hex="#FFFFFF",
                        x_norm=x_cur,
                        y_norm=y_cur,
                    )

                    # Optional backdrop card behind the video-filled letters
                    if layer.get("backdrop_color") and float(layer.get("backdrop_opacity", 0.0)) > 0.01:
                        bd_col = np.full((out_h, out_w, 3), _hex_to_bgr(str(layer.get("backdrop_color"))), dtype=np.uint8)
                        frame = _blend_over(frame, bd_col, mask_alpha, l_op * float(layer.get("backdrop_opacity", 0.85)))

                    rd = readers.get(str(layer.get("media_id", "")))
                    sc0 = float(layer.get("scale", layer.get("inner_scale", 1.08)))
                    sc1 = float(layer.get("scale_end", sc0)) if layer.get("scale_end") is not None else sc0
                    px = float(layer.get("pan_x", layer.get("inner_x", 0.0)))
                    py = float(layer.get("pan_y", layer.get("inner_y", 0.0)))
                    off_s = float(layer.get("offset_sec", layer.get("media_offset_sec", 0.0)))
                    spd = max(0.1, float(layer.get("speed", 1.0)))

                    if rd:
                        inner = rd.frame_at(off_s + local_t * spd, out_w, out_h, scale=_lerp(sc0, sc1, e_prog), pan_x=px, pan_y=py)
                        if inner is None:
                            inner = np.full((out_h, out_w, 3), (255, 255, 255), dtype=np.uint8)
                    else:
                        inner = np.full((out_h, out_w, 3), _hex_to_bgr(str(layer.get("color", "#FFFFFF"))), dtype=np.uint8)

                    frame = _blend_over(frame, inner, t_alpha * mask_alpha, l_op, blend_mode)

                    # Optional crisp outline stroke / drop shadow around the video-masked glyphs
                    st_w = int(round(float(layer.get("stroke_width", 0)) * ref_scale))
                    if st_w > 0 or layer.get("shadow"):
                        _, st_rgba, _ = _render_text_alpha_and_rgba(
                            txt,
                            out_w,
                            out_h,
                            font_name=str(layer.get("font", "Impact")),
                            font_weight=int(layer.get("font_weight", 900)),
                            font_size=fsize,
                            text_scale=ts_cur,
                            letter_spacing=sp_cur,
                            align=str(layer.get("align", "center")),
                            color_hex=str(layer.get("stroke_color", "#FFFFFF")),
                            outline_only=True,
                            stroke_width=max(1, st_w),
                            stroke_hex=str(layer.get("stroke_color", "#FFFFFF")),
                            shadow=bool(layer.get("shadow", False)),
                            x_norm=x_cur,
                            y_norm=y_cur,
                        )
                        st_bgr = cv2.cvtColor(st_rgba[:, :, :3], cv2.COLOR_RGB2BGR)
                        st_a = (st_rgba[:, :, 3].astype(np.float32) / 255.0) * mask_alpha
                        frame = _blend_over(frame, st_bgr, st_a, l_op)

                elif l_type == "text":
                    txt = _resolve_active_text(layer, t_sec, l_prog)
                    if not txt:
                        continue
                    t_anim = str(layer.get("text_anim", "none")).lower()
                    anim_in = min(1.0, local_t / max(0.12, min(0.38, l_dur * 0.30)))
                    anim_out = min(1.0, (l_dur - local_t) / max(0.10, min(0.28, l_dur * 0.22)))
                    x_cur = _lerp(float(layer.get("x", 0.5)), float(layer.get("x_end", layer.get("x", 0.5))), e_prog)
                    y_cur = _lerp(float(layer.get("y", 0.5)), float(layer.get("y_end", layer.get("y", 0.5))), e_prog)
                    ts_cur = _lerp(float(layer.get("text_scale", 1.0)), float(layer.get("text_scale_end", layer.get("text_scale", 1.0))), e_prog)
                    sp0 = float(layer.get("letter_spacing", 2.0))
                    sp_cur = _lerp(sp0, float(layer.get("tracking_end", sp0)), e_prog) * ref_scale
                    eff_op = l_op

                    if t_anim == "pop_zoom":
                        ts_cur *= 0.58 + 0.46 * _ease(anim_in, "ease_out")
                        eff_op *= min(1.0, anim_in * 1.8)
                    elif t_anim == "fade_smooth":
                        eff_op *= _ease(anim_in) * _ease(anim_out)
                    elif t_anim == "slide_up":
                        y_cur += (1.0 - _ease(anim_in, "ease_out")) * 0.055
                        eff_op *= _ease(anim_in)
                    elif t_anim == "tracking_expand":
                        sp_cur += _ease(l_prog, "ease_out") * 14.0 * ref_scale

                    fsize = int(round(float(layer.get("font_size", 96)) * ref_scale))
                    st_w = int(round(float(layer.get("stroke_width", 0)) * ref_scale))

                    if layer.get("knockout"):
                        t_alpha, _, bbox = _render_text_alpha_and_rgba(
                            txt,
                            out_w,
                            out_h,
                            font_name=str(layer.get("font", "Impact")),
                            font_weight=int(layer.get("font_weight", 900)),
                            font_size=fsize,
                            text_scale=ts_cur,
                            letter_spacing=sp_cur,
                            align=str(layer.get("align", "center")),
                            color_hex="#FFFFFF",
                            outline_only=False,
                            stroke_width=0,
                            shadow=False,
                            x_norm=x_cur,
                            y_norm=y_cur,
                        )
                        card_alpha = np.zeros((out_h, out_w), dtype=np.float32)
                        if str(layer.get("knockout_scope", "full")) == "banner":
                            pad = int(round(36 * ref_scale))
                            bx0, by0, bx1, by1 = bbox
                            cv2.rectangle(card_alpha, (max(0, bx0 - pad * 2), max(0, by0 - pad)), (min(out_w, bx1 + pad * 2), min(out_h, by1 + pad)), 1.0, -1)
                        else:
                            card_alpha.fill(1.0)
                        punched = np.clip(card_alpha * (1.0 - t_alpha), 0.0, 1.0) * mask_alpha
                        k_col = np.full((out_h, out_w, 3), _hex_to_bgr(str(layer.get("knockout_bg", "#08080B"))), dtype=np.uint8)
                        k_op = float(layer.get("knockout_opacity", 0.92))
                        frame = _blend_over(frame, k_col, punched, eff_op * k_op)
                    else:
                        t_alpha_raw, rgba, _ = _render_text_alpha_and_rgba(
                            txt,
                            out_w,
                            out_h,
                            font_name=str(layer.get("font", "Impact")),
                            font_weight=int(layer.get("font_weight", 800)),
                            font_size=fsize,
                            text_scale=ts_cur,
                            letter_spacing=sp_cur,
                            align=str(layer.get("align", "center")),
                            color_hex=str(layer.get("color", "#FFFFFF")),
                            outline_only=bool(layer.get("outline_only", False)),
                            stroke_width=st_w,
                            stroke_hex=str(layer.get("stroke_color", "#000000")),
                            shadow=bool(layer.get("shadow", True)),
                            x_norm=x_cur,
                            y_norm=y_cur,
                        )
                        if t_anim == "neon_glow" or layer.get("glow"):
                            g_col = np.full((out_h, out_w, 3), _hex_to_bgr(str(layer.get("glow_color") or layer.get("color") or "#FD7979")), dtype=np.uint8)
                            gk = max(9, int(round(25 * ref_scale)) | 1)
                            g_alpha = cv2.GaussianBlur(t_alpha_raw, (gk, gk), 0) * mask_alpha
                            frame = _blend_over(frame, g_col, np.clip(g_alpha * 1.4, 0.0, 1.0), eff_op * 0.85, "screen")
                        src_bgr = cv2.cvtColor(rgba[:, :, :3], cv2.COLOR_RGB2BGR)
                        t_alpha = (rgba[:, :, 3].astype(np.float32) / 255.0) * mask_alpha
                        frame = _blend_over(frame, src_bgr, t_alpha, eff_op, blend_mode)

                elif l_type == "split_screen":
                    panels: list[dict[str, Any]] = list(layer.get("panels") or [])
                    if not panels:
                        continue
                    gap = max(0, int(round(float(layer.get("gap_px", 6)) * ref_scale)))
                    rects = _compute_split_panel_rects(layer, panels, out_w, out_h, gap)
                    combine_at = float(layer.get("combine_to_full_at", 1.1))
                    hero_idx = max(0, min(len(panels) - 1, int(layer.get("hero_panel", 0))))

                    comb = 0.0
                    if combine_at < 1.0 and l_prog > combine_at:
                        comb = _ease((l_prog - combine_at) / max(0.05, 1.0 - combine_at), "ease_in_out")

                    split_buf = np.full((out_h, out_w, 3), _hex_to_bgr(str(layer.get("gap_color", composition.get("background", "#0A0A0D")))), dtype=np.uint8)
                    split_valid = np.zeros((out_h, out_w), dtype=np.float32)

                    # Draw non-hero panels first, then hero panel last so hero smoothly expands over neighbors
                    order = [i for i in range(len(panels)) if i != hero_idx] + [hero_idx]
                    for pi in order:
                        if comb > 0.98 and pi != hero_idx:
                            continue
                        p = panels[pi]
                        rx0, ry0, rx1, ry1 = rects[pi]
                        if comb > 0.0 and pi == hero_idx:
                            rx0 = _lerp(rx0, 0.0, comb)
                            ry0 = _lerp(ry0, 0.0, comb)
                            rx1 = _lerp(rx1, float(out_w), comb)
                            ry1 = _lerp(ry1, float(out_h), comb)

                        ix0, iy0 = max(0, int(round(rx0))), max(0, int(round(ry0)))
                        ix1, iy1 = min(out_w, int(round(rx1))), min(out_h, int(round(ry1)))
                        rw, rh = ix1 - ix0, iy1 - iy0
                        if rw < 2 or rh < 2:
                            continue

                        # Per-panel entrance mask animation
                        p_anim = str(p.get("mask_anim", "none")).lower()
                        if p_anim != "none":
                            dly = pi * 0.10
                            pe = _ease(max(0.0, min(1.0, (local_t - dly) / 0.55)), "ease_out")
                            if p_anim == "slide_down":
                                iy1 = iy0 + max(2, int(round(rh * pe)))
                                rh = iy1 - iy0
                            elif p_anim == "slide_up":
                                iy0 = iy1 - max(2, int(round(rh * pe)))
                                rh = iy1 - iy0
                            elif p_anim == "center_expand":
                                cy_m = (iy0 + iy1) * 0.5
                                hh_m = max(1, int(round(rh * 0.5 * pe)))
                                iy0, iy1 = max(0, int(cy_m - hh_m)), min(out_h, int(cy_m + hh_m))
                                rh = max(2, iy1 - iy0)

                        rd = readers.get(str(p.get("media_id", "")))
                        if not rd or rh < 2 or rw < 2:
                            continue
                        sc0 = float(p.get("scale", 1.0))
                        sc1 = float(p.get("scale_end", sc0)) if p.get("scale_end") is not None else sc0
                        inset = float(p.get("crop_inset", 0.0))
                        p_fr = rd.frame_at(
                            float(p.get("offset_sec", 0.0)) + local_t * max(0.1, float(p.get("speed", 1.0))),
                            rw,
                            rh,
                            scale=_lerp(sc0, sc1, e_prog),
                            pan_x=float(p.get("pan_x", 0.0)),
                            pan_y=float(p.get("pan_y", 0.0)),
                            crop_l=inset,
                            crop_r=inset,
                            crop_t=inset,
                            crop_b=inset,
                        )
                        if p_fr is not None:
                            split_buf[iy0:iy1, ix0:ix1] = p_fr
                            split_valid[iy0:iy1, ix0:ix1] = 1.0

                    frame = _blend_over(frame, split_buf, split_valid * mask_alpha, l_op, blend_mode)

                elif l_type == "shape":
                    shape_kind = str(layer.get("shape_kind", "rect")).lower()
                    s_col = np.full((out_h, out_w, 3), _hex_to_bgr(str(layer.get("color", "#FFFFFF"))), dtype=np.uint8)
                    if shape_kind == "letterbox":
                        bar_pct = max(0.02, min(0.35, float(layer.get("bar_height", 0.11))))
                        bh = int(round(out_h * bar_pct))
                        lb_alpha = np.zeros((out_h, out_w), dtype=np.float32)
                        lb_alpha[:bh, :] = 1.0
                        lb_alpha[out_h - bh :, :] = 1.0
                        frame = _blend_over(frame, s_col, lb_alpha * mask_alpha, l_op, blend_mode)
                    elif shape_kind == "frame_border":
                        bw = max(2, int(round(float(layer.get("border_px", 14)) * ref_scale)))
                        pad = int(round(float(layer.get("inset_pct", 0.05)) * min(out_w, out_h)))
                        fb_alpha = np.zeros((out_h, out_w), dtype=np.float32)
                        cv2.rectangle(fb_alpha, (pad, pad), (out_w - pad, out_h - pad), 1.0, bw)
                        frame = _blend_over(frame, s_col, fb_alpha * mask_alpha, l_op, blend_mode)
                    else:
                        sh_mask = _build_mask_alpha(
                            {
                                "type": shape_kind if shape_kind in ("rect", "rounded_rect", "circle", "ellipse", "diamond") else "rect",
                                "x": layer.get("x", 0.5),
                                "y": layer.get("y", 0.5),
                                "w": layer.get("w", 1.0),
                                "h": layer.get("h", 1.0),
                                "x_end": layer.get("x_end", layer.get("x", 0.5)),
                                "y_end": layer.get("y_end", layer.get("y", 0.5)),
                                "w_end": layer.get("w_end", layer.get("w", 1.0)),
                                "h_end": layer.get("h_end", layer.get("h", 1.0)),
                                "radius": layer.get("radius", 0.0),
                                "feather": layer.get("feather", 0),
                            },
                            out_w,
                            out_h,
                            l_prog,
                        )
                        frame = _blend_over(frame, s_col, sh_mask * mask_alpha, l_op, blend_mode)

            if composition.get("global_effects"):
                frame = _apply_visual_effects(frame, list(composition["global_effects"]), t_sec, duration, t_sec / duration)

            proc.stdin.write(frame.tobytes())
            if progress_cb and (fi % 5 == 0 or fi == total_frames - 1):
                progress_cb(min(99, int(((fi + 1) / total_frames) * 99)))
    finally:
        for rd in readers.values():
            rd.close()
        proc.stdin.close()
        stderr = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
        rc = proc.wait(timeout=360)
        if rc != 0:
            raise RuntimeError(f"Montage FFmpeg export failed (rc={rc}): {stderr[:320]}")

    if progress_cb:
        progress_cb(100)
    return out_mp4
