"""
EDITION ANKIT — Exact KB/MB Image & PDF Resizer + Govt/Exam Form Presets.
Hits exact target file sizes (e.g., 20 KB, 50 KB, 200 KB, 1 MB) for:
  - Images (JPG, PNG, WebP) + optional Image-to-PDF conversion
  - PDFs (lossless cleanup + smart binary-search DPI/JPEG page compression via PyMuPDF)
"""
from __future__ import annotations

import io
from pathlib import Path
from typing import Any

from PIL import Image, ImageOps

FORM_PRESETS: dict[str, dict[str, Any]] = {
    "custom": {"name": "Custom Exact KB / MB", "width": 0, "height": 0, "target_kb": 100},
    "passport_photo": {"name": "Passport Photo (35×45mm · 50 KB)", "width": 413, "height": 531, "target_kb": 50},
    "upsc_ssc_photo": {"name": "UPSC / SSC / NEET Photo (200×230px · 45 KB)", "width": 200, "height": 230, "target_kb": 45},
    "signature": {"name": "Exam Signature (140×60px · 20 KB)", "width": 280, "height": 120, "target_kb": 20},
    "aadhaar_pdf": {"name": "Document / Marksheet PDF (200 KB)", "width": 0, "height": 0, "target_kb": 200},
    "form_pdf_500": {"name": "Application PDF Compress (500 KB)", "width": 0, "height": 0, "target_kb": 500},
    "hd_1mb": {"name": "High Quality Photo / PDF (1 MB)", "width": 0, "height": 0, "target_kb": 1000},
}


def _encode_image_bytes(img: Image.Image, fmt: str, quality: int) -> bytes:
    buf = io.BytesIO()
    f_up = fmt.upper()
    if f_up in ("JPG", "JPEG"):
        rgb = img.convert("RGB")
        rgb.save(buf, format="JPEG", quality=quality, optimize=True, progressive=True)
    elif f_up == "WEBP":
        img.save(buf, format="WEBP", quality=quality, method=5)
    else:
        # PNG (quantize if quality < 92 to hit tight KB targets cleanly!)
        if quality < 92:
            colors = max(16, min(256, int(quality * 2.7)))
            q_img = img.convert("RGBA").quantize(colors=colors, method=Image.Quantize.FASTOCTREE)
            q_img.save(buf, format="PNG", optimize=True)
        else:
            img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def resize_image_to_exact_size(
    src_path: Path,
    work_dir: Path,
    *,
    target_kb: float = 50.0,
    width: int = 0,
    height: int = 0,
    output_format: str = "jpg",
    dpi: int = 300,
) -> dict[str, Any]:
    work_dir.mkdir(parents=True, exist_ok=True)
    orig_bytes = src_path.stat().st_size
    im = ImageOps.exif_transpose(Image.open(str(src_path)))
    orig_w, orig_h = im.size

    # Apply explicit dimension resize if requested
    if width > 0 and height > 0:
        im = im.resize((width, height), Image.Resampling.LANCZOS)
    elif width > 0:
        nh = max(1, int(round(orig_h * (width / max(1, orig_w)))))
        im = im.resize((width, nh), Image.Resampling.LANCZOS)
    elif height > 0:
        nw = max(1, int(round(orig_w * (height / max(1, orig_h)))))
        im = im.resize((nw, height), Image.Resampling.LANCZOS)

    fmt_clean = output_format.lower().strip()
    if fmt_clean == "pdf":
        # Convert resized image directly into exact-KB PDF!
        tmp_jpg = work_dir / "_img_for_pdf.jpg"
        res_j = resize_image_to_exact_size(
            src_path, work_dir, target_kb=max(8.0, target_kb * 0.90), width=width, height=height, output_format="jpg", dpi=dpi
        )
        j_im = Image.open(str(work_dir / res_j["output_relpath"])).convert("RGB")
        out_pdf = work_dir / "edition_ankit_resized.pdf"
        j_im.save(str(out_pdf), "PDF", resolution=float(dpi))
        final_b = out_pdf.stat().st_size
        return {
            "kind": "pdf",
            "before_kb": round(orig_bytes / 1024.0, 2),
            "after_kb": round(final_b / 1024.0, 2),
            "target_kb": round(target_kb, 2),
            "before_res": f"{orig_w}×{orig_h}",
            "after_res": f"{j_im.width}×{j_im.height}",
            "format": "PDF",
            "output_relpath": out_pdf.name,
        }

    ext = "jpg" if fmt_clean in ("jpg", "jpeg") else ("webp" if fmt_clean == "webp" else "png")
    target_bytes = max(4096, int(target_kb * 1024))

    # Binary search quality [12..96], and gently downscale if even quality=14 exceeds target!
    cur_im = im
    best_data: bytes | None = None
    best_q = 85

    for scale_pass in range(7):
        lo, hi = 12, 96
        pass_best: bytes | None = None
        while lo <= hi:
            mid = (lo + hi) // 2
            cand = _encode_image_bytes(cur_im, ext, mid)
            if len(cand) <= target_bytes:
                pass_best = cand
                best_q = mid
                lo = mid + 1
            else:
                hi = mid - 1
        if pass_best is not None:
            best_data = pass_best
            break
        # Still larger than target -> scale down gently by 16% and re-search!
        nw = max(48, int(cur_im.width * 0.84))
        nh = max(48, int(cur_im.height * 0.84))
        cur_im = cur_im.resize((nw, nh), Image.Resampling.LANCZOS)

    if best_data is None:
        best_data = _encode_image_bytes(cur_im, ext, 12)
        best_q = 12

    out_path = work_dir / f"edition_ankit_resized.{ext}"
    out_path.write_bytes(best_data)

    # Save DPI metadata neatly for JPEG if room permits
    if ext == "jpg" and len(best_data) + 128 <= target_bytes:
        try:
            saved_im = Image.open(io.BytesIO(best_data))
            buf_dpi = io.BytesIO()
            saved_im.save(buf_dpi, format="JPEG", quality=best_q, dpi=(dpi, dpi), optimize=True)
            if len(buf_dpi.getvalue()) <= target_bytes:
                out_path.write_bytes(buf_dpi.getvalue())
                best_data = buf_dpi.getvalue()
        except Exception:
            pass

    return {
        "kind": "image",
        "before_kb": round(orig_bytes / 1024.0, 2),
        "after_kb": round(len(best_data) / 1024.0, 2),
        "target_kb": round(target_kb, 2),
        "before_res": f"{orig_w}×{orig_h}",
        "after_res": f"{cur_im.width}×{cur_im.height}",
        "quality_used": best_q,
        "format": ext.upper(),
        "output_relpath": out_path.name,
    }


def resize_pdf_to_exact_size(
    src_path: Path,
    work_dir: Path,
    *,
    target_kb: float = 200.0,
) -> dict[str, Any]:
    """Compresses any PDF cleanly to <= target_kb using PyMuPDF lossless cleanup + adaptive page compression."""
    import pymupdf  # type: ignore

    work_dir.mkdir(parents=True, exist_ok=True)
    orig_bytes = src_path.stat().st_size
    target_bytes = max(10_240, int(target_kb * 1024))
    out_pdf = work_dir / "edition_ankit_compressed.pdf"

    doc = pymupdf.open(str(src_path))
    n_pages = len(doc)

    # Pass 1: Lossless structural deflate & garbage collection
    doc.save(str(out_pdf), garbage=4, deflate=True, clean=True)
    if out_pdf.stat().st_size <= target_bytes:
        doc.close()
        final_b = out_pdf.stat().st_size
        return {
            "kind": "pdf",
            "pages": n_pages,
            "before_kb": round(orig_bytes / 1024.0, 2),
            "after_kb": round(final_b / 1024.0, 2),
            "target_kb": round(target_kb, 2),
            "mode": "Lossless Deflate",
            "format": "PDF",
            "output_relpath": out_pdf.name,
        }

    # Pass 2: Adaptive rasterize + JPEG re-encode search across DPI & quality tiers until <= target_bytes!
    configs = [
        (150, 78), (150, 62), (130, 55), (115, 48), (100, 42), (90, 35), (78, 28), (68, 22), (58, 18)
    ]
    best_size = out_pdf.stat().st_size
    used_mode = "Adaptive Compression"

    for dpi, q in configs:
        cand_doc = pymupdf.open()
        mat = pymupdf.Matrix(dpi / 72.0, dpi / 72.0)
        for page in doc:
            pix = page.get_pixmap(matrix=mat, alpha=False)
            pil_img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            buf = io.BytesIO()
            pil_img.save(buf, format="JPEG", quality=q, optimize=True)
            rect = page.rect
            new_p = cand_doc.new_page(width=rect.width, height=rect.height)
            new_p.insert_image(rect, stream=buf.getvalue())
        cand_path = work_dir / "_cand.pdf"
        cand_doc.save(str(cand_path), garbage=4, deflate=True)
        cand_doc.close()

        sz = cand_path.stat().st_size
        if sz < best_size:
            cand_path.replace(out_pdf)
            best_size = sz
            used_mode = f"{dpi} DPI · Q{q}"
        else:
            cand_path.unlink(missing_ok=True)
        if best_size <= target_bytes:
            break

    doc.close()
    return {
        "kind": "pdf",
        "pages": n_pages,
        "before_kb": round(orig_bytes / 1024.0, 2),
        "after_kb": round(out_pdf.stat().st_size / 1024.0, 2),
        "target_kb": round(target_kb, 2),
        "mode": used_mode,
        "format": "PDF",
        "output_relpath": out_pdf.name,
    }
