"""
EDITION ANKIT — Real Document, Spreadsheet, Presentation & Image Parser for AI Assistant.
Extracts actual readable text/structure from:
  - PDF (via PyMuPDF / pymupdf)
  - DOCX / PPTX / XLSX (via stdlib zipfile + xml.etree — zero extra dependencies!)
  - CSV / TXT / MD / JSON / Source Code files
  - Images (JPG/JPEG/PNG/WEBP) with dimensions, dominant color summary & base64 data URL
"""
from __future__ import annotations

import base64
import csv
import io
import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from typing import Any

from PIL import Image

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
VIDEO_EXTS = {".mp4", ".mov", ".mkv", ".webm", ".m4v"}
DOC_EXTS = {".pdf", ".docx", ".doc", ".pptx", ".ppt", ".xlsx", ".xls", ".csv", ".txt", ".md", ".json", ".py", ".js", ".ts", ".java", ".html", ".css", ".sql", ".xml"}
ALLOWED_EXTS = IMAGE_EXTS | VIDEO_EXTS | DOC_EXTS

MAX_EXTRACT_CHARS = 24000


def _clean_ws(txt: str) -> str:
    txt = re.sub(r"[ \t]+", " ", txt)
    txt = re.sub(r"\n{3,}", "\n\n", txt)
    return txt.strip()


def _extract_pdf(path: Path) -> str:
    import pymupdf  # type: ignore

    doc = pymupdf.open(str(path))
    parts: list[str] = [f"[PDF Metadata: {len(doc)} page(s)]"]
    for i, page in enumerate(doc):
        if i >= 40:
            parts.append(f"... ({len(doc) - 40} more pages omitted)")
            break
        text = page.get_text("text").strip()
        if text:
            parts.append(f"--- Page {i + 1} ---\n{text}")
    doc.close()
    return _clean_ws("\n\n".join(parts))[:MAX_EXTRACT_CHARS]


def _extract_docx(path: Path) -> str:
    with zipfile.ZipFile(path, "r") as z:
        xml_bytes = z.read("word/document.xml")
    root = ET.fromstring(xml_bytes)
    paras: list[str] = []
    for p in root.iter():
        if p.tag.endswith("}p"):
            texts = [t.text for t in p.iter() if t.tag.endswith("}t") and t.text]
            if texts:
                paras.append("".join(texts))
    return _clean_ws("\n".join(paras))[:MAX_EXTRACT_CHARS]


def _extract_pptx(path: Path) -> str:
    parts: list[str] = []
    with zipfile.ZipFile(path, "r") as z:
        slides = sorted(
            [n for n in z.namelist() if re.match(r"ppt/slides/slide\d+\.xml$", n)],
            key=lambda s: int(re.findall(r"\d+", s)[-1]),
        )
        for idx, sname in enumerate(slides[:50], start=1):
            root = ET.fromstring(z.read(sname))
            texts = [t.text.strip() for t in root.iter() if t.tag.endswith("}t") and t.text and t.text.strip()]
            if texts:
                parts.append(f"--- Slide {idx} ---\n" + "\n".join(texts))
    return _clean_ws("\n\n".join(parts))[:MAX_EXTRACT_CHARS]


def _extract_xlsx(path: Path) -> str:
    parts: list[str] = []
    with zipfile.ZipFile(path, "r") as z:
        shared: list[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            sroot = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in sroot.iter():
                if si.tag.endswith("}si"):
                    shared.append("".join(t.text or "" for t in si.iter() if t.tag.endswith("}t")))
        sheets = sorted([n for n in z.namelist() if re.match(r"xl/worksheets/sheet\d+\.xml$", n)])
        for idx, sh in enumerate(sheets[:10], start=1):
            root = ET.fromstring(z.read(sh))
            rows_out: list[str] = []
            for row in root.iter():
                if not row.tag.endswith("}row"):
                    continue
                vals: list[str] = []
                for c in row:
                    if not c.tag.endswith("}c"):
                        continue
                    ctype = c.attrib.get("t", "")
                    v_el = next((ch for ch in c if ch.tag.endswith("}v")), None)
                    val = v_el.text if (v_el is not None and v_el.text is not None) else ""
                    if ctype == "s" and val.isdigit() and int(val) < len(shared):
                        val = shared[int(val)]
                    vals.append(val)
                if any(v.strip() for v in vals):
                    rows_out.append(" | ".join(vals[:25]))
                if len(rows_out) >= 120:
                    rows_out.append("... (rows truncated)")
                    break
            if rows_out:
                parts.append(f"--- Sheet {idx} ---\n" + "\n".join(rows_out))
    return _clean_ws("\n\n".join(parts))[:MAX_EXTRACT_CHARS]


def _extract_csv(path: Path) -> str:
    raw = path.read_text(encoding="utf-8", errors="replace")
    reader = csv.reader(io.StringIO(raw))
    lines: list[str] = []
    for i, row in enumerate(reader):
        if i >= 150:
            lines.append("... (rows truncated)")
            break
        lines.append(" | ".join(row[:25]))
    return "\n".join(lines)[:MAX_EXTRACT_CHARS]


def _describe_image(path: Path) -> str:
    with Image.open(path) as img:
        w, h = img.size
        mode = img.mode
        fmt = img.format or path.suffix.upper().lstrip(".")
        rgb = img.convert("RGB")
        small = rgb.resize((32, 32))
        colors = small.getcolors(1024) or []
        colors.sort(key=lambda x: x[0], reverse=True)
        top_hex = [f"#{r:02X}{g:02X}{b:02X}" for _, (r, g, b) in colors[:4]]
    neural_cap = ""
    ocr_txt = ""
    try:
        import cv2
        from backend.tools.deep_video_vision import caption_frame_neural, extract_frame_ocr_text

        bgr = cv2.imread(str(path))
        if bgr is not None:
            ocr_list = extract_frame_ocr_text(bgr)
            ocr_txt = ", ".join(ocr_list)
            neural_cap = caption_frame_neural(bgr, ocr_texts=ocr_list)
    except Exception:
        pass
    extra = []
    if neural_cap:
        extra.append(f"visual_scene='{neural_cap}'")
    if ocr_txt:
        extra.append(f"text_in_image='{ocr_txt}'")
    extra_str = (", " + ", ".join(extra)) if extra else ""
    return f"[Image file: {fmt}, {w}x{h}px, mode={mode}, dominant_colors={', '.join(top_hex)}{extra_str}]"


def _analyze_video_for_ai(path: Path, original_name: str) -> str:
    """Runs EDITION ANKIT's REAL deep video analyzer (ViT-GPT2 Vision + Whisper + Exact Cuts)."""
    work_dir = path.parent / f"{path.stem}_deep"
    work_dir.mkdir(parents=True, exist_ok=True)
    try:
        from backend.tools.deep_video_vision import analyze_video_deep
        deep = analyze_video_deep(path, work_dir)
    except Exception as exc:
        # Lightweight OpenCV metadata fallback if heavy models are unavailable
        import cv2
        cap = cv2.VideoCapture(str(path))
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
        nf = float(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0.0)
        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
        cap.release()
        dur = round(nf / max(1.0, fps), 2)
        return f"[Video file: {original_name}, {w}x{h}, {fps:.1f}fps, {dur}s — deep analyzer note: {exc}]"

    scenes = deep.get("scenes") or []
    scene_lines = "\n".join(
        f"  - Cut #{s.get('scene_index')} [{s.get('timestamp')}] ({s.get('transition')}, {s.get('camera_motion')}"
        f"{', Face visible' if s.get('faces_detected', 0) > 0 else ''}): {s.get('visual_description')}"
        for s in scenes[:30]
    )
    transcript = deep.get("speech_transcript") or "(No spoken dialogue — visual/music driven)"
    ocr_line = ", ".join(deep.get("on_screen_text") or []) or "(No prominent on-screen text)"
    kws_line = ", ".join(deep.get("topic_keywords") or [])
    highlights = "; ".join(deep.get("visual_story_highlights") or [])
    summary = (
        f"[DEEP VIDEO ANALYSIS — {original_name}]\n"
        f"Core Detected Topic: {deep.get('primary_topic')}\n"
        f"Top Extracted Keywords: {kws_line}\n"
        f"On-Screen Text (RapidOCR): {ocr_line}\n"
        f"Whisper Speech Transcript: {transcript}\n"
        f"Duration: {deep.get('duration_sec')}s | Resolution: {deep.get('resolution')} ({deep.get('orientation')})\n"
        f"Exact Cuts Detected: {deep.get('real_cuts_count')} cuts across {deep.get('total_shots_detected')} shots "
        f"(avg {deep.get('avg_shot_duration_sec')}s/shot)\n"
        f"Mood & Lighting: {deep.get('mood')} | Color Vibe: {deep.get('color_vibe')}\n"
        f"Audio Track: {deep.get('audio_type')} | Faces Present: {deep.get('faces_present')}\n"
        f"Visual Story Highlights: {highlights}\n"
        f"Scene-by-Scene Neural Vision Timeline:\n{scene_lines}"
    )
    return summary[:MAX_EXTRACT_CHARS]


def parse_uploaded_file(path: Path, original_name: str) -> dict[str, Any]:
    """Extracts structured text/metadata from an uploaded image, video, or document."""
    ext = path.suffix.lower()
    if ext in IMAGE_EXTS:
        return {
            "kind": "image",
            "extracted_text": _describe_image(path),
        }
    if ext in VIDEO_EXTS:
        return {
            "kind": "video",
            "extracted_text": _analyze_video_for_ai(path, original_name),
        }
    try:
        if ext == ".pdf":
            txt = _extract_pdf(path)
        elif ext == ".docx":
            txt = _extract_docx(path)
        elif ext == ".pptx":
            txt = _extract_pptx(path)
        elif ext == ".xlsx":
            txt = _extract_xlsx(path)
        elif ext == ".csv":
            txt = _extract_csv(path)
        elif ext in {".doc", ".ppt", ".xls"}:
            txt = f"[Legacy binary Office format ({ext}). Tip: Convert to .docx/.pptx/.xlsx or .pdf for full text extraction.]"
        else:
            txt = path.read_text(encoding="utf-8", errors="replace")[:MAX_EXTRACT_CHARS]
    except Exception as exc:
        txt = f"[Could not extract full content from {original_name}: {exc}]"
    return {
        "kind": "document",
        "extracted_text": txt or f"[No readable text found in {original_name}]",
    }


def image_to_data_url(path: Path, max_side: int = 1024) -> str:
    """Resizes image cleanly and encodes as JPEG data URL for multimodal AI vision."""
    with Image.open(path) as img:
        rgb = img.convert("RGB")
        rgb.thumbnail((max_side, max_side))
        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=82)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/jpeg;base64,{b64}"
