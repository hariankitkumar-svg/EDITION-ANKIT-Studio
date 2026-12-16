"""
EDITION ANKIT — FastAPI Router for All 19 Creator Tools + Live ChatGPT Editing Assistant.
"""
from __future__ import annotations

import asyncio
import json
import shutil
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from backend.config import CONFIG, DATA_DIR
from backend.exporters.nle_launcher import detect_installed_editors, launch_after_effects_for_captions
from backend.pipeline.orchestrator import generate_studio_sample_reel
from backend.tools.ai_assistant import run_editing_assistant
from backend.tools.effects_vault import apply_effects_stack, search_effects_catalog
from backend.tools.music_finder import download_song_hq, search_songs_multiplatform
from backend.tools.pro_downloader import clean_platform_filename, execute_media_download, probe_media_url
from backend.tools.topaz_enhance import TOPAZ_MODEL_PROFILES, run_topaz_enhance, sanitize_original_stem
from backend.tools.resizer import FORM_PRESETS, resize_image_to_exact_size, resize_pdf_to_exact_size
from backend.tools.social_seo import analyze_video_for_social_seo
from backend.tools.srt_studio import (
    launch_srt_in_after_effects,
    open_srt_folder_in_explorer,
    run_srt_studio,
)
from backend.tools.vocal_separator import run_vocal_music_remover
from backend.tools.captions_mgfx import (
    CAPTION_STYLES,
    extract_thumbnail_candidates,
    run_auto_captions,
    run_intro_create,
    run_motion_graphics,
)
from backend.tools.enhance_matte import (
    ENHANCE_PRESETS,
    PASSPORT_PRESETS,
    run_enhance_media,
    run_passport_photo_maker,
    run_remove_background_pro,
)
from backend.tools.smart_clean import (
    run_selective_slow_motion,
    run_smart_clean,
    run_smart_edit,
    run_smart_zoom,
)
from backend.tools.video_tools import (
    run_add_broll,
    run_gaming_highlights,
    run_long_to_shorts,
    run_match_cut_finder,
    run_sound_design,
    run_universal_downloader,
)

TOOLS_DIR = DATA_DIR / "tools"
TOOLS_DIR.mkdir(parents=True, exist_ok=True)

_tool_pool = ThreadPoolExecutor(max_workers=CONFIG.max_media_workers, thread_name_prefix="ankit-tool")
router = APIRouter(prefix="/api/v1/tools", tags=["EDITION ANKIT Creator Tools"])


class DownloadURLBody(BaseModel):
    url: str = Field(..., min_length=8, max_length=1024)


class AIChatBody(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: list[dict[str, str]] = Field(default_factory=list)
    api_key: str = Field(default="")
    active_tool: str = Field(default="")


def _new_run_dir(prefix: str) -> tuple[str, Path]:
    run_id = f"{prefix}_{uuid.uuid4().hex[:8]}"
    rdir = TOOLS_DIR / run_id
    rdir.mkdir(parents=True, exist_ok=True)
    return run_id, rdir


def _save_upload(upload: UploadFile, dest_dir: Path, default_name: str = "input.mp4") -> Path:
    orig_raw = Path(upload.filename or default_name).name
    ext = Path(orig_raw).suffix.lower() or Path(default_name).suffix
    out = dest_dir / f"{Path(default_name).stem}{ext}"
    with out.open("wb") as f:
        shutil.copyfileobj(upload.file, f)
    try:
        (dest_dir / "_orig_title.txt").write_text(sanitize_original_stem(orig_raw, "Media"), encoding="utf-8")
    except Exception:
        pass
    return out


def _read_orig_title(work_dir: Path, fallback: str = "Media") -> str:
    p = work_dir / "_orig_title.txt"
    if p.is_file():
        t = p.read_text(encoding="utf-8", errors="ignore").strip()
        if t:
            return t
    return fallback


def _resolve_local_bus_path(source_url_path: str) -> Path | None:
    """Safely resolves a cross-tool internal URL (/api/v1/tools/files/... or /api/v1/jobs/.../files/...) to disk."""
    s = (source_url_path or "").strip().split("?")[0]
    if not s:
        return None
    if s.startswith("/api/v1/tools/files/"):
        rel = s[len("/api/v1/tools/files/") :]
        base = TOOLS_DIR.resolve()
        cand = (base / rel).resolve()
        if str(cand).startswith(str(base)) and cand.is_file():
            return cand
    if s.startswith("/api/v1/jobs/") and "/files/" in s:
        rest = s[len("/api/v1/jobs/") :]
        jid, rel = rest.split("/files/", 1)
        safe_j = "".join(c for c in jid if c.isalnum() or c in "-_")
        base = (CONFIG.jobs_dir / safe_j).resolve()
        cand = (base / rel).resolve()
        if str(cand).startswith(str(base)) and cand.is_file():
            return cand
    return None


def _resolve_input_video(file: UploadFile | None, job_id: str, work_dir: Path, source_url_path: str = "") -> Path:
    if file is not None and file.filename:
        return _save_upload(file, work_dir, "input.mp4")
    bus_file = _resolve_local_bus_path(source_url_path)
    if bus_file is not None:
        return bus_file
    if job_id.strip():
        safe_id = "".join(c for c in job_id if c.isalnum() or c in "-_")
        cand = CONFIG.jobs_dir / safe_id / "source.mp4"
        if cand.is_file():
            return cand
    return generate_studio_sample_reel(work_dir)


@router.get("/installed-editors")
async def api_installed_editors() -> dict[str, Any]:
    return {"editors": detect_installed_editors()}


@router.post("/launch-ae-captions/{run_id}")
async def api_launch_ae_captions(run_id: str, launch_now: bool = Query(default=True)) -> dict[str, Any]:
    safe_run = "".join(c for c in run_id if c.isalnum() or c in "-_")
    rdir = (TOOLS_DIR / safe_run).resolve()
    if not rdir.is_dir():
        raise HTTPException(status_code=404, detail="Caption run directory not found")
    try:
        return launch_after_effects_for_captions(rdir, launch_now=launch_now)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


async def _run_in_pool(fn: Any, *args: Any, **kwargs: Any) -> Any:
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(_tool_pool, lambda: fn(*args, **kwargs))


@router.get("/catalog")
async def tool_catalog() -> dict[str, Any]:
    return {
        "caption_styles": CAPTION_STYLES,
        "enhance_presets": ENHANCE_PRESETS,
        "form_presets": FORM_PRESETS,
    }


@router.get("/files/{run_id}/{filepath:path}")
async def serve_tool_file(run_id: str, filepath: str, dl: str = Query(default="")) -> FileResponse:
    safe_run = "".join(c for c in run_id if c.isalnum() or c in "-_")
    base = (TOOLS_DIR / safe_run).resolve()
    target = (base / filepath).resolve()
    if not str(target).startswith(str(base)) or not target.is_file():
        raise HTTPException(status_code=404, detail="Tool output file not found")
    dl_clean = ""
    if dl.strip():
        ext = target.suffix.lstrip(".") or "bin"
        dl_stem = Path(dl.strip()).stem if Path(dl.strip()).suffix else dl.strip()
        dl_clean = clean_platform_filename(dl_stem, ext, target.stem)
    if dl_clean:
        return FileResponse(str(target), filename=dl_clean, headers={"Cache-Control": "public, max-age=3600"})
    return FileResponse(str(target), headers={"Cache-Control": "public, max-age=3600"})


@router.post("/ai-chat")
async def api_ai_chat(body: AIChatBody) -> dict[str, Any]:
    return await _run_in_pool(
        run_editing_assistant,
        body.message,
        history=body.history,
        api_key=body.api_key,
        active_tool=body.active_tool,
    )


@router.post("/enhance")
async def api_enhance(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    preset: str = Form(default="ultra_4k"),
    upscale: float = Form(default=1.5),
    clarity: float = Form(default=0.72),
    denoise: float = Form(default=0.45),
    hdr_clahe: float = Form(default=0.50),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("enh")
    bus = _resolve_local_bus_path(source_url_path)
    if file is not None and file.filename:
        ext = Path(file.filename).suffix.lower()
        is_vid = ext in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
        if not is_vid and ext not in {".png", ".jpg", ".jpeg", ".webp", ".bmp"}:
            raise HTTPException(status_code=422, detail="Upload an Image (PNG/JPG/WebP) or Video (MP4/MOV/WebM).")
        mpath = _save_upload(file, wdir, f"input{ext}")
    elif bus is not None:
        ext = bus.suffix.lower()
        is_vid = ext in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
        mpath = bus
    else:
        is_vid = True
        mpath = _resolve_input_video(None, job_id, wdir)
    res = await _run_in_pool(
        run_enhance_media,
        mpath,
        wdir,
        is_video=is_vid,
        preset=preset,
        upscale=upscale,
        clarity=clarity,
        denoise=denoise,
        hdr_clahe=hdr_clahe,
    )
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/remove-bg")
async def api_remove_bg(
    file: UploadFile | None = File(default=None),
    source_url_path: str = Form(default=""),
    bg_hex: str = Form(default="transparent"),
    edge_trim: int = Form(default=1),
    feather: int = Form(default=1),
    bg_image: UploadFile | None = File(default=None),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("rembg")
    bus = _resolve_local_bus_path(source_url_path)
    if file is not None and file.filename:
        ext = Path(file.filename).suffix.lower()
        is_vid = ext in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
        if not is_vid and ext not in {".png", ".jpg", ".jpeg", ".webp", ".bmp"}:
            raise HTTPException(status_code=422, detail="Please upload a Photo (PNG/JPG/WebP) or Video (MP4/MOV).")
        mpath = _save_upload(file, wdir, f"input{ext}")
    elif bus is not None:
        ext = bus.suffix.lower()
        is_vid = ext in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
        mpath = bus
    else:
        raise HTTPException(status_code=422, detail="Please upload a Photo/Video or send media from another tool.")
    cbg = _save_upload(bg_image, wdir, "custom_bg.png") if (bg_image is not None and bg_image.filename) else None
    res = await _run_in_pool(
        run_remove_background_pro,
        mpath,
        wdir,
        is_video=is_vid,
        bg_hex=bg_hex,
        edge_trim=edge_trim,
        feather=feather,
        custom_bg_path=cbg,
    )
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/passport-photo")
async def api_passport_photo(
    file: UploadFile | None = File(default=None),
    source_url_path: str = Form(default=""),
    preset: str = Form(default="india_35x45"),
    width_mm: float = Form(default=0.0),
    height_mm: float = Form(default=0.0),
    dpi: int = Form(default=300),
    bg_hex: str = Form(default="#FFFFFF"),
    add_border: bool = Form(default=False),
    border_px: int = Form(default=6),
    border_hex: str = Form(default="#1F2937"),
    edge_trim: int = Form(default=1),
    feather: int = Form(default=1),
    sheet_copies: int = Form(default=8),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("passport")
    bus = _resolve_local_bus_path(source_url_path)
    if file is not None and file.filename:
        ext = Path(file.filename).suffix.lower()
        if ext not in {".png", ".jpg", ".jpeg", ".webp", ".bmp"}:
            raise HTTPException(status_code=422, detail="Please upload a JPG, PNG, or WebP portrait photo.")
        mpath = _save_upload(file, wdir, f"input{ext}")
    elif bus is not None:
        mpath = bus
    else:
        raise HTTPException(status_code=422, detail="Please upload a portrait photo first.")
    res = await _run_in_pool(
        run_passport_photo_maker,
        mpath,
        wdir,
        preset=preset,
        width_mm=width_mm,
        height_mm=height_mm,
        dpi=dpi,
        bg_hex=bg_hex,
        add_border=add_border,
        border_px=border_px,
        border_hex=border_hex,
        edge_trim=edge_trim,
        feather=feather,
        sheet_copies=sheet_copies,
    )
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/smart-clean")
async def api_smart_clean(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    threshold_db: float = Form(default=-30.0),
    min_silence_sec: float = Form(default=0.35),
    pad_sec: float = Form(default=0.08),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("clean")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(
        run_smart_clean, vpath, wdir, threshold_db=threshold_db, min_silence_sec=min_silence_sec, pad_sec=pad_sec
    )
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/smart-edit")
async def api_smart_edit(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    script_text: str = Form(default=""),
    pick_best_retake: bool = Form(default=True),
    remove_fillers: bool = Form(default=True),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("edit")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(
        run_smart_edit, vpath, wdir, script_text=script_text, pick_best_retake=pick_best_retake, remove_fillers=remove_fillers
    )
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/auto-captions")
async def api_auto_captions(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    transcript: str = Form(default=""),
    language: str = Form(default="hinglish"),
    style_key: str = Form(default="d3_ground"),
    font_scale: float = Form(default=1.0),
    y_pct: float = Form(default=0.72),
    words_per_chunk: int = Form(default=3),
    depth_mult: float = Form(default=1.0),
    sound_fx: str = Form(default="none"),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("cap")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(
        run_auto_captions,
        vpath,
        wdir,
        transcript=transcript,
        language=language,
        style_key=style_key,
        font_scale=font_scale,
        y_pct=y_pct,
        words_per_chunk=words_per_chunk,
        depth_mult=depth_mult,
        sound_fx=sound_fx,
    )
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/smart-zoom")
async def api_smart_zoom(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    zoom_strength: float = Form(default=1.24),
    zoom_count: int = Form(default=4),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("zoom")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(run_smart_zoom, vpath, wdir, zoom_strength=zoom_strength, zoom_count=zoom_count)
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/slow-motion")
async def api_slow_motion(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    slow_factor: float = Form(default=0.40),
    fast_factor: float = Form(default=1.55),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("slowmo")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(run_selective_slow_motion, vpath, wdir, slow_factor=slow_factor, fast_factor=fast_factor)
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/intro-create")
async def api_intro_create(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    hook_title: str = Form(default="STOP SCROLLING"),
    subtitle: str = Form(default="WATCH UNTIL THE END"),
    intro_duration: float = Form(default=3.0),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("intro")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(
        run_intro_create, vpath, wdir, hook_title=hook_title, subtitle=subtitle, intro_duration=intro_duration
    )
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/motion-graphics")
async def api_motion_graphics(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    preset: str = Form(default="lower_third"),
    headline: str = Form(default="EDITION ANKIT"),
    subtext: str = Form(default="FOLLOW FOR NEXT-LEVEL EDITS"),
    accent_hex: str = Form(default="#B8860B"),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("mgfx")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(
        run_motion_graphics, vpath, wdir, preset=preset, headline=headline, subtext=subtext, accent_hex=accent_hex
    )
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/thumbnails")
async def api_thumbnails(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    count: int = Form(default=6),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("thumb")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(extract_thumbnail_candidates, vpath, wdir, count=count)
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/long-to-shorts")
async def api_long_to_shorts(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    num_shorts: int = Form(default=3),
    clip_duration: float = Form(default=6.0),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("shorts")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(run_long_to_shorts, vpath, wdir, num_shorts=num_shorts, clip_duration=clip_duration)
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/match-cut")
async def api_match_cut(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("mcut")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(run_match_cut_finder, vpath, wdir)
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/add-broll")
async def api_add_broll(
    aroll: UploadFile | None = File(default=None),
    broll: UploadFile = File(...),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    start_sec: float = Form(default=1.0),
    duration_sec: float = Form(default=2.5),
    mode: str = Form(default="fullscreen"),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("broll")
    a_path = _resolve_input_video(aroll, job_id, wdir, source_url_path)
    b_path = _save_upload(broll, wdir, "broll.mp4")
    res = await _run_in_pool(run_add_broll, a_path, b_path, wdir, start_sec=start_sec, duration_sec=duration_sec, mode=mode)
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/sound-design")
async def api_sound_design(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    sfx_type: str = Form(default="whoosh"),
    sfx_gain: float = Form(default=0.85),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("sfx")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(run_sound_design, vpath, wdir, sfx_type=sfx_type, sfx_gain=sfx_gain)
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/gaming-highlights")
async def api_gaming_highlights(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    max_clips: int = Form(default=4),
    clip_len: float = Form(default=2.0),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("gaming")
    vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(run_gaming_highlights, vpath, wdir, max_clips=max_clips, clip_len=clip_len)
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/download")
async def api_universal_download(body: DownloadURLBody) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("dl")
    try:
        res = await _run_in_pool(run_universal_downloader, body.url.strip(), wdir)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



# ---------- NEW PRO TOOLS: 1,000+ Effects Vault · Neural Vocal/Music Remover · Resizer · Song Finder · Social SEO ----------

class MusicSearchBody(BaseModel):
    query: str = Field(..., min_length=1, max_length=256)
    limit: int = Field(default=8, ge=1, le=15)


class MusicDownloadBody(BaseModel):
    url: str = Field(..., min_length=8, max_length=1024)
    fmt: str = Field(default="mp3")
    title_hint: str = Field(default="")


@router.get("/effects-catalog")
async def api_effects_catalog(
    q: str = Query(default=""),
    software: str = Query(default=""),
    category: str = Query(default=""),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=48, ge=1, le=200),
) -> dict[str, Any]:
    return search_effects_catalog(q=q, software=software, category=category, offset=offset, limit=limit)


@router.post("/apply-effects")
async def api_apply_effects(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    effects_json: str = Form(default="[]"),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("fxvault")
    bus = _resolve_local_bus_path(source_url_path)
    if file is not None and file.filename:
        ext = Path(file.filename).suffix.lower() or ".mp4"
        is_vid = ext in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
        mpath = _save_upload(file, wdir, f"input{ext}")
    elif bus is not None:
        ext = bus.suffix.lower()
        is_vid = ext in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
        mpath = bus
    else:
        is_vid = True
        mpath = _resolve_input_video(None, job_id, wdir)

    try:
        stack = json.loads(effects_json) if effects_json.strip() else []
    except Exception:
        stack = []
    res = await _run_in_pool(apply_effects_stack, mpath, wdir, stack, is_video=is_vid)
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/vocal-remover")
async def api_vocal_remover(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    mode: str = Form(default="both"),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("vocal")
    bus = _resolve_local_bus_path(source_url_path)
    if file is not None and file.filename:
        ext = Path(file.filename).suffix.lower() or ".mp3"
        is_vid = ext in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
        mpath = _save_upload(file, wdir, f"input{ext}")
    elif bus is not None:
        ext = bus.suffix.lower()
        is_vid = ext in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
        mpath = bus
    else:
        is_vid = True
        mpath = _resolve_input_video(None, job_id, wdir)

    res = await _run_in_pool(run_vocal_music_remover, mpath, wdir, is_video=is_vid, mode=mode)
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/resize-file")
async def api_resize_file(
    file: UploadFile = File(...),
    target_size: float = Form(default=50.0),
    unit: str = Form(default="KB"),
    width: int = Form(default=0),
    height: int = Form(default=0),
    output_format: str = Form(default="jpg"),
    dpi: int = Form(default=300),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("resize")
    ext = Path(file.filename or "file.jpg").suffix.lower()
    if ext not in {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".pdf"}:
        raise HTTPException(status_code=422, detail="Upload an Image (JPG/PNG/WebP) or PDF document.")
    saved = _save_upload(file, wdir, f"input{ext}")
    target_kb = float(target_size) * (1024.0 if unit.upper() == "MB" else 1.0)
    target_kb = max(5.0, min(50_000.0, target_kb))

    if ext == ".pdf":
        res = await _run_in_pool(resize_pdf_to_exact_size, saved, wdir, target_kb=target_kb)
    else:
        res = await _run_in_pool(
            resize_image_to_exact_size,
            saved,
            wdir,
            target_kb=target_kb,
            width=max(0, width),
            height=max(0, height),
            output_format=output_format,
            dpi=max(72, min(600, dpi)),
        )
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}

@router.post("/resize-files-batch")
async def api_resize_files_batch(
    files: list[UploadFile] = File(...),
    target_size: float = Form(default=50.0),
    unit: str = Form(default="KB"),
    width: int = Form(default=0),
    height: int = Form(default=0),
    output_format: str = Form(default="jpg"),
    dpi: int = Form(default=300),
    combine_pdf: bool = Form(default=False),
) -> dict[str, Any]:
    """Batch resizes multiple images/PDFs to exact target KB/MB, or merges ALL images into 1 PDF."""
    import io
    import zipfile
    from PIL import Image

    if not files:
        raise HTTPException(status_code=422, detail="Select at least one Image or PDF file.")

    run_id, wdir = _new_run_dir("resize_batch")
    target_kb = float(target_size) * (1024.0 if unit.upper() == "MB" else 1.0)
    target_kb = max(5.0, min(50_000.0, target_kb))
    allowed = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".pdf"}
    want_combined = combine_pdf or output_format.lower() == "combined_pdf"

    # ── COMBINE ALL SELECTED IMAGES INTO ONE SINGLE EXACT-KB/MB PDF ──────────
    if want_combined:
        img_exts = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
        saved_imgs: list[Path] = []
        before_total_bytes = 0
        for idx, uf in enumerate(files, start=1):
            orig_name = Path(uf.filename or f"img_{idx}.jpg").name
            ext = Path(orig_name).suffix.lower() or ".jpg"
            if ext not in img_exts:
                continue
            p = _save_upload(uf, wdir, f"src_{idx:02d}{ext}")
            saved_imgs.append(p)
            before_total_bytes += p.stat().st_size

        if not saved_imgs:
            raise HTTPException(status_code=422, detail="Select at least 1 image (JPG/PNG/WebP/BMP) to combine into a PDF.")

        def _build_combined_pdf() -> dict[str, Any]:
            pil_pages: list[Image.Image] = []
            for p in saved_imgs:
                im = Image.open(p)
                if im.mode in ("RGBA", "LA", "P"):
                    bg = Image.new("RGB", im.size, (255, 255, 255))
                    rgba = im.convert("RGBA")
                    bg.paste(rgba, mask=rgba.split()[-1])
                    im = bg
                else:
                    im = im.convert("RGB")
                if width > 0 and height > 0:
                    im = im.resize((width, height), Image.Resampling.LANCZOS)
                elif width > 0:
                    nh = max(1, int(round(im.height * (width / max(1, im.width)))))
                    im = im.resize((width, nh), Image.Resampling.LANCZOS)
                elif height > 0:
                    nw = max(1, int(round(im.width * (height / max(1, im.height)))))
                    im = im.resize((nw, height), Image.Resampling.LANCZOS)
                pil_pages.append(im)

            target_bytes = int(target_kb * 1024)
            out_pdf = wdir / "edition_ankit_combined.pdf"
            best_bytes: bytes | None = None

            # Adaptive scale + JPEG quality loop so the final multi-page PDF fits cleanly <= target KB/MB
            for scale in (1.0, 0.85, 0.72, 0.60, 0.48, 0.36, 0.28):
                scaled_pages = []
                for im in pil_pages:
                    if scale < 1.0:
                        nw = max(120, int(round(im.width * scale)))
                        nh = max(120, int(round(im.height * scale)))
                        scaled_pages.append(im.resize((nw, nh), Image.Resampling.LANCZOS))
                    else:
                        scaled_pages.append(im)

                for q in (88, 76, 64, 52, 40, 30, 22):
                    buf = io.BytesIO()
                    scaled_pages[0].save(
                        buf,
                        format="PDF",
                        save_all=True,
                        append_images=scaled_pages[1:],
                        resolution=max(72, min(300, dpi)),
                        quality=q,
                    )
                    data = buf.getvalue()
                    if best_bytes is None or len(data) < len(best_bytes):
                        best_bytes = data
                    if len(data) <= target_bytes:
                        out_pdf.write_bytes(data)
                        return {
                            "kind": "pdf",
                            "combined": True,
                            "pages": len(pil_pages),
                            "format": "PDF",
                            "output_relpath": out_pdf.name,
                            "before_kb": round(before_total_bytes / 1024.0, 2),
                            "after_kb": round(len(data) / 1024.0, 2),
                            "target_kb": round(target_kb, 1),
                            "mode": f"{len(pil_pages)} images merged · q={q} · {int(scale*100)}%",
                        }

            # Fallback: write smallest achieved PDF
            final_data = best_bytes or b""
            out_pdf.write_bytes(final_data)
            return {
                "kind": "pdf",
                "combined": True,
                "pages": len(pil_pages),
                "format": "PDF",
                "output_relpath": out_pdf.name,
                "before_kb": round(before_total_bytes / 1024.0, 2),
                "after_kb": round(len(final_data) / 1024.0, 2),
                "target_kb": round(target_kb, 1),
                "mode": f"{len(pil_pages)} images merged (smallest size achieved)",
            }

        res = await _run_in_pool(_build_combined_pdf)
        return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}

    items: list[dict[str, Any]] = []
    zip_entries: list[tuple[Path, str]] = []

    for idx, uf in enumerate(files, start=1):
        orig_name = Path(uf.filename or f"file_{idx}.jpg").name
        ext = Path(orig_name).suffix.lower() or ".jpg"
        if ext not in allowed:
            continue
        item_dir = wdir / f"item_{idx:02d}"
        item_dir.mkdir(parents=True, exist_ok=True)
        saved = _save_upload(uf, item_dir, f"input{ext}")
        if ext == ".pdf":
            res = await _run_in_pool(resize_pdf_to_exact_size, saved, item_dir, target_kb=target_kb)
        else:
            res = await _run_in_pool(
                resize_image_to_exact_size,
                saved,
                item_dir,
                target_kb=target_kb,
                width=max(0, width),
                height=max(0, height),
                output_format=output_format,
                dpi=max(72, min(600, dpi)),
            )
        out_rel = f"item_{idx:02d}/{res['output_relpath']}"
        out_path = wdir / out_rel
        clean_stem = Path(orig_name).stem[:40] or f"file_{idx}"
        out_ext = Path(res["output_relpath"]).suffix or (".pdf" if ext == ".pdf" else f".{output_format}")
        dl_name = f"{idx:02d}_{clean_stem}_{int(round(res['after_kb']))}kb{out_ext}"
        if out_path.is_file():
            zip_entries.append((out_path, dl_name))
        items.append({
            **res,
            "original_name": orig_name,
            "download_name": dl_name,
            "output_relpath": out_rel,
        })

    if not items:
        raise HTTPException(status_code=422, detail="No supported Image (JPG/PNG/WebP/BMP) or PDF files found.")

    zip_rel = ""
    if len(zip_entries) >= 2:
        zip_path = wdir / "edition_ankit_resized_all.zip"
        with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for src_p, arc_name in zip_entries:
                zf.write(src_p, arcname=arc_name)
        zip_rel = zip_path.name

    return {
        "run_id": run_id,
        "file_base": f"/api/v1/tools/files/{run_id}",
        "kind": "batch",
        "count": len(items),
        "target_kb": round(target_kb, 1),
        "zip_relpath": zip_rel,
        "items": items,
    }



@router.post("/music-search")
async def api_music_search(body: MusicSearchBody) -> dict[str, Any]:
    try:
        return await _run_in_pool(search_songs_multiplatform, body.query, limit=body.limit)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/music-download")
async def api_music_download(body: MusicDownloadBody) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("song")
    try:
        res = await _run_in_pool(download_song_hq, body.url.strip(), wdir, fmt=body.fmt, title_hint=body.title_hint)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/social-analyze")
async def api_social_analyze(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    cached_run_id: str = Form(default=""),
    platform: str = Form(default="instagram"),
    topic_hint: str = Form(default=""),
    language: str = Form(default="hinglish"),
    tone: str = Form(default="viral"),
    regen_seed: int = Form(default=0),
) -> dict[str, Any]:
    reuse_dir = (TOOLS_DIR / Path(cached_run_id).name) if cached_run_id else None
    if reuse_dir and reuse_dir.exists() and (reuse_dir / "deep_analysis.json").exists() and (file is None or not file.filename):
        run_id = reuse_dir.name
        wdir = reuse_dir
        vpath = next((p for p in wdir.iterdir() if p.suffix.lower() in (".mp4", ".mov", ".mkv", ".webm")), wdir / "source.mp4")
    else:
        run_id, wdir = _new_run_dir("seo")
        vpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    res = await _run_in_pool(
        analyze_video_for_social_seo,
        vpath,
        wdir,
        platform=platform,
        topic_hint=topic_hint,
        language=language,
        tone=tone,
        regen_seed=regen_seed,
    )
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



# =============================================================================
# DEDICATED STANDALONE TOOL: AI SUBTITLE & SRT PRO STUDIO (+ DIRECT AFTER EFFECTS .AEP)
# =============================================================================
@router.post("/srt-generate")
async def api_srt_studio_generate(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    cached_run_id: str = Form(default=""),
    spoken_language: str = Form(default="auto"),
    output_language: str = Form(default="hinglish"),
    mode: str = Form(default="words"),
    words_per_cue: int = Form(default=3),
    max_chars: int = Form(default=36),
    max_lines: int = Form(default=2),
    clean_vocals: bool = Form(default=False),
    uppercase: bool = Form(default=False),
    custom_transcript: str = Form(default=""),
) -> dict[str, Any]:
    reuse_dir = (TOOLS_DIR / Path(cached_run_id).name) if cached_run_id else None
    media_exts = {".mp4", ".mov", ".mkv", ".webm", ".m4v", ".mp3", ".wav", ".m4a", ".flac", ".ogg", ".aac"}
    if reuse_dir and reuse_dir.exists() and (file is None or not file.filename):
        existing = next((p for p in reuse_dir.iterdir() if p.suffix.lower() in media_exts and not p.name.startswith("srt_full")), None)
        if existing:
            run_id, wdir, mpath = reuse_dir.name, reuse_dir, existing
        else:
            run_id, wdir = _new_run_dir("srtpro")
            mpath = _resolve_input_video(file, job_id, wdir, source_url_path)
    else:
        run_id, wdir = _new_run_dir("srtpro")
        bus = _resolve_local_bus_path(source_url_path)
        if file is not None and file.filename:
            ext = Path(file.filename).suffix.lower() or ".mp4"
            mpath = _save_upload(file, wdir, f"source{ext}")
        elif bus is not None and bus.exists():
            mpath = wdir / f"source{bus.suffix.lower() or '.mp4'}"
            shutil.copy2(bus, mpath)
        else:
            mpath = _resolve_input_video(None, job_id, wdir)

    res = await _run_in_pool(
        run_srt_studio,
        mpath,
        wdir,
        spoken_language=spoken_language,
        output_language=output_language,
        mode=mode,
        words_per_cue=words_per_cue,
        max_chars=max_chars,
        max_lines=max_lines,
        clean_vocals=clean_vocals,
        uppercase=uppercase,
        custom_transcript=custom_transcript,
    )
    return {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}



@router.post("/srt-launch-ae/{run_id}")
async def api_srt_launch_ae(run_id: str, launch_now: bool = Query(default=True)) -> dict[str, Any]:
    wdir = TOOLS_DIR / Path(run_id).name
    if not wdir.exists():
        raise HTTPException(status_code=404, detail="SRT Studio run not found")
    try:
        return launch_srt_in_after_effects(wdir, launch_now=launch_now)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/srt-aep-status/{run_id}")
async def api_srt_aep_status(run_id: str) -> dict[str, Any]:
    wdir = TOOLS_DIR / Path(run_id).name
    aep = wdir / "EDITION_ANKIT_SRT_Project.aep"
    return {
        "aep_exists": aep.is_file(),
        "size_bytes": aep.stat().st_size if aep.is_file() else 0,
        "folder": str(wdir.resolve()),
    }


@router.get("/srt-aep-download/{run_id}")
async def api_srt_aep_download(run_id: str) -> FileResponse:
    wdir = TOOLS_DIR / Path(run_id).name
    aep = wdir / "EDITION_ANKIT_SRT_Project.aep"
    if not aep.is_file():
        raise HTTPException(status_code=404, detail="AEP not saved yet — press Ctrl+S inside After Effects or wait 3s.")
    return FileResponse(str(aep), media_type="application/octet-stream", filename="EDITION_ANKIT_SRT_Project.aep")


@router.post("/srt-open-folder/{run_id}")
async def api_srt_open_folder(run_id: str) -> dict[str, Any]:
    wdir = TOOLS_DIR / Path(run_id).name
    if not wdir.exists():
        raise HTTPException(status_code=404, detail="SRT folder not found")
    return open_srt_folder_in_explorer(wdir)


# =============================================================================
# CINEMA MONTAGE STUDIO v2.0: UPLOAD, MANIFEST, BEAT-SYNC, BUS IMPORT & RENDER
# =============================================================================
import json as _json
import tempfile as _tempfile
import cv2 as _cv2
from backend.pipeline.audio import _detect_beats_and_waveform, _read_wav_stereo
from backend.pipeline.ffmpeg_utils import run_ffmpeg as _run_ffmpeg
from backend.pipeline.montage_renderer import render_montage_composition

MONTAGE_DIR = DATA_DIR / "montage"
MONTAGE_MEDIA_DIR = MONTAGE_DIR / "media"
MONTAGE_RENDERS_DIR = MONTAGE_DIR / "renders"
MONTAGE_MANIFEST = MONTAGE_DIR / "manifest.json"
MONTAGE_MEDIA_DIR.mkdir(parents=True, exist_ok=True)
MONTAGE_RENDERS_DIR.mkdir(parents=True, exist_ok=True)

_MONTAGE_RENDERS: dict[str, dict[str, Any]] = {}


def _load_montage_manifest() -> dict[str, dict[str, Any]]:
    if MONTAGE_MANIFEST.is_file():
        try:
            data = _json.loads(MONTAGE_MANIFEST.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except Exception:
            pass
    return {}


def _save_montage_manifest(manifest: dict[str, dict[str, Any]]) -> None:
    try:
        MONTAGE_MANIFEST.write_text(_json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception:
        pass


def _probe_montage_file(dest: Path, kind: str) -> tuple[float, int, int]:
    dur, w, h = 5.0, 1080, 1920
    if kind == "video":
        cap = _cv2.VideoCapture(str(dest))
        if cap.isOpened():
            fps = float(cap.get(_cv2.CAP_PROP_FPS) or 30.0)
            frames = float(cap.get(_cv2.CAP_PROP_FRAME_COUNT) or 0.0)
            w = int(cap.get(_cv2.CAP_PROP_FRAME_WIDTH) or 1080)
            h = int(cap.get(_cv2.CAP_PROP_FRAME_HEIGHT) or 1920)
            dur = round(frames / max(1.0, fps), 2) if frames > 0 else 5.0
            cap.release()
    elif kind == "image":
        img = _cv2.imread(str(dest))
        if img is not None:
            h, w = img.shape[:2]
        dur = 5.0
    return dur, w, h


class MontageRenderBody(BaseModel):
    composition: dict[str, Any]
    title: str = Field(default="")


class MontageBeatBody(BaseModel):
    media_id: str


class MontageBusImportBody(BaseModel):
    source_url_path: str
    label: str = Field(default="")


@router.post("/montage/upload")
async def api_montage_upload(files: list[UploadFile] = File(...)) -> dict[str, Any]:
    allowed_video = {".mp4", ".mov", ".mkv", ".webm", ".m4v"}
    allowed_image = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
    allowed_audio = {".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"}
    allowed = allowed_video | allowed_image | allowed_audio
    uploaded: list[dict[str, Any]] = []
    manifest = _load_montage_manifest()

    for uf in files:
        orig_name = Path(uf.filename or "clip.mp4").name
        ext = Path(orig_name).suffix.lower() or ".mp4"
        if ext not in allowed:
            continue
        media_id = f"m_{uuid.uuid4().hex[:10]}"
        saved_name = f"{media_id}{ext}"
        dest = MONTAGE_MEDIA_DIR / saved_name
        with dest.open("wb") as f:
            shutil.copyfileobj(uf.file, f)

        kind = "video" if ext in allowed_video else ("image" if ext in allowed_image else "audio")
        dur, w, h = _probe_montage_file(dest, kind)
        entry = {
            "media_id": media_id,
            "filename": orig_name,
            "saved_name": saved_name,
            "kind": kind,
            "url": f"/api/v1/tools/montage/files/media/{saved_name}",
            "duration_sec": dur,
            "width": w,
            "height": h,
        }
        manifest[media_id] = entry
        uploaded.append(entry)

    if not uploaded:
        raise HTTPException(status_code=422, detail="No supported video, image, or audio files found.")
    _save_montage_manifest(manifest)
    return {"items": uploaded}


@router.post("/montage/import-bus")
async def api_montage_import_bus(body: MontageBusImportBody) -> dict[str, Any]:
    src = _resolve_local_bus_path(body.source_url_path)
    if src is None or not src.is_file():
        raise HTTPException(status_code=404, detail="Linked media file not found on disk.")
    allowed_video = {".mp4", ".mov", ".mkv", ".webm", ".m4v"}
    allowed_image = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
    allowed_audio = {".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"}
    ext = src.suffix.lower()
    if ext not in (allowed_video | allowed_image | allowed_audio):
        raise HTTPException(status_code=422, detail=f"Unsupported linked file type: {ext}")

    media_id = f"m_{uuid.uuid4().hex[:10]}"
    saved_name = f"{media_id}{ext}"
    dest = MONTAGE_MEDIA_DIR / saved_name
    shutil.copy2(src, dest)
    kind = "video" if ext in allowed_video else ("image" if ext in allowed_image else "audio")
    dur, w, h = _probe_montage_file(dest, kind)
    clean_label = (Path(body.label).stem if body.label else src.stem).strip() or src.stem
    orig_name = f"{clean_label}{ext}"

    entry = {
        "media_id": media_id,
        "filename": orig_name,
        "saved_name": saved_name,
        "kind": kind,
        "url": f"/api/v1/tools/montage/files/media/{saved_name}",
        "duration_sec": dur,
        "width": w,
        "height": h,
    }
    manifest = _load_montage_manifest()
    manifest[media_id] = entry
    _save_montage_manifest(manifest)
    return {"item": entry}


@router.post("/montage/analyze-beats")
async def api_montage_analyze_beats(body: MontageBeatBody) -> dict[str, Any]:
    target: Path | None = None
    for p in MONTAGE_MEDIA_DIR.iterdir():
        if p.is_file() and p.stem == body.media_id:
            target = p
            break
    if target is None:
        raise HTTPException(status_code=404, detail="Selected audio/video clip not found in Montage Media.")

    def _extract_beats() -> dict[str, Any]:
        with _tempfile.TemporaryDirectory() as td:
            wav = Path(td) / "beat_probe.wav"
            _run_ffmpeg(["-i", str(target), "-vn", "-ac", "2", "-ar", "22050", "-c:a", "pcm_s16le", str(wav)])
            stereo, sr = _read_wav_stereo(wav)
            dur = round(len(stereo) / max(1, sr), 2)
            bpm, beats, waveform = _detect_beats_and_waveform(stereo, sr, num_bars=120)
            return {
                "media_id": body.media_id,
                "bpm": bpm,
                "beats": beats,
                "duration_sec": dur,
                "waveform": waveform,
            }

    try:
        return await _run_in_pool(_extract_beats)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not extract audio beats from this clip: {exc}") from exc


@router.get("/montage/media")
async def api_montage_list_media() -> dict[str, Any]:
    allowed_video = {".mp4", ".mov", ".mkv", ".webm", ".m4v"}
    allowed_image = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
    manifest = _load_montage_manifest()
    items: list[dict[str, Any]] = []
    for p in sorted(MONTAGE_MEDIA_DIR.iterdir(), key=lambda x: x.stat().st_mtime, reverse=True):
        if not p.is_file() or p.name == "manifest.json":
            continue
        ext = p.suffix.lower()
        kind = "video" if ext in allowed_video else ("image" if ext in allowed_image else "audio")
        meta = manifest.get(p.stem) or {}
        items.append({
            "media_id": p.stem,
            "filename": meta.get("filename") or p.name,
            "saved_name": p.name,
            "kind": meta.get("kind") or kind,
            "url": f"/api/v1/tools/montage/files/media/{p.name}",
            "duration_sec": meta.get("duration_sec", 5.0),
            "width": meta.get("width", 1080),
            "height": meta.get("height", 1920),
        })
    return {"items": items[:80]}


@router.post("/montage/render")
async def api_montage_render(body: MontageRenderBody) -> dict[str, Any]:
    comp = dict(body.composition or {})
    render_id = f"mtg_{uuid.uuid4().hex[:10]}"
    out_name = f"{render_id}.mp4"
    out_mp4 = MONTAGE_RENDERS_DIR / out_name
    dl_stem = sanitize_original_stem(body.title or str(comp.get("title") or ""), "Cinema Montage")
    dl_name = f"{dl_stem} (Montage).mp4"

    media_map: dict[str, Path] = {}
    for p in MONTAGE_MEDIA_DIR.iterdir():
        if p.is_file() and p.name != "manifest.json":
            media_map[p.stem] = p

    _MONTAGE_RENDERS[render_id] = {
        "render_id": render_id,
        "status": "queued",
        "progress": 0,
        "output_url": "",
        "download_name": dl_name,
        "error": "",
    }

    def _run_job() -> None:
        _MONTAGE_RENDERS[render_id]["status"] = "rendering"
        try:
            def _on_prog(pct: int) -> None:
                _MONTAGE_RENDERS[render_id]["progress"] = int(pct)

            render_montage_composition(comp, media_map, out_mp4, progress_cb=_on_prog)
            _MONTAGE_RENDERS[render_id].update({
                "status": "completed",
                "progress": 100,
                "output_url": f"/api/v1/tools/montage/files/renders/{out_name}",
                "download_name": dl_name,
                "size_bytes": out_mp4.stat().st_size if out_mp4.is_file() else 0,
            })
        except Exception as exc:
            _MONTAGE_RENDERS[render_id].update({
                "status": "failed",
                "error": str(exc),
            })

    _tool_pool.submit(_run_job)
    return _MONTAGE_RENDERS[render_id]


@router.get("/montage/render/{render_id}")
async def api_montage_render_status(render_id: str) -> dict[str, Any]:
    st = _MONTAGE_RENDERS.get(render_id)
    if not st:
        raise HTTPException(status_code=404, detail="Montage render job not found")
    return st


@router.get("/montage/files/{bucket}/{filename}")
async def api_montage_file(bucket: str, filename: str) -> FileResponse:
    if bucket == "media":
        base = MONTAGE_MEDIA_DIR.resolve()
    elif bucket == "renders":
        base = MONTAGE_RENDERS_DIR.resolve()
    else:
        raise HTTPException(status_code=400, detail="Invalid bucket")
    safe_name = Path(filename).name
    cand = (base / safe_name).resolve()
    if not str(cand).startswith(str(base)) or not cand.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(str(cand), filename=safe_name if bucket == "renders" else None)


# =============================================================================
# TOPAZ AI-GRADE NEURAL ENHANCE 4K (PHOTO & VIDEO + FACE LOCK + LIVE PROGRESS)
# =============================================================================
_ENHANCE_JOBS: dict[str, dict[str, Any]] = {}


@router.get("/enhance-topaz/models")
async def api_topaz_models() -> dict[str, Any]:
    return {"models": TOPAZ_MODEL_PROFILES}


@router.post("/enhance-topaz/start")
async def api_topaz_enhance_start(
    file: UploadFile | None = File(default=None),
    job_id: str = Form(default=""),
    source_url_path: str = Form(default=""),
    ai_model: str = Form(default="proteus"),
    target_res: str = Form(default="2x_neural"),
    revert_compression: float = Form(default=42.0),
    recover_detail: float = Form(default=72.0),
    sharpen: float = Form(default=56.0),
    reduce_noise: float = Form(default=34.0),
    dehalo: float = Form(default=45.0),
    anti_alias_deblur: float = Form(default=44.0),
    hdr_recovery: float = Form(default=28.0),
    grain_amount: float = Form(default=8.0),
    face_lock: bool = Form(default=True),
    face_lock_strength: float = Form(default=88.0),
    target_fps: str = Form(default="original"),
    stabilize: str = Form(default="off"),
) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("topaz")
    bus = _resolve_local_bus_path(source_url_path)
    orig_filename = ""
    if file is not None and file.filename:
        orig_filename = Path(file.filename).name
        ext = Path(orig_filename).suffix.lower()
        is_vid = ext in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
        if not is_vid and ext not in {".png", ".jpg", ".jpeg", ".webp", ".bmp"}:
            raise HTTPException(status_code=422, detail="Upload a Photo (JPG/PNG/WebP) or Video (MP4/MOV/WebM/MKV).")
        mpath = _save_upload(file, wdir, f"source{ext}")
    elif bus is not None:
        orig_filename = bus.name
        ext = bus.suffix.lower()
        is_vid = ext in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
        mpath = bus
    else:
        is_vid = True
        mpath = _resolve_input_video(None, job_id, wdir)
        orig_filename = mpath.name

    _ENHANCE_JOBS[run_id] = {
        "enh_id": run_id,
        "run_id": run_id,
        "status": "processing",
        "percent": 2,
        "phase": "Initializing Neural Engine...",
        "fps_speed": 0,
        "eta_sec": 0,
        "title": sanitize_original_stem(orig_filename, "Media"),
        "is_video": is_vid,
        "result": None,
        "error": "",
    }

    def _worker() -> None:
        try:
            def _on_prog(p: dict[str, Any]) -> None:
                _ENHANCE_JOBS[run_id].update(p)

            res = run_topaz_enhance(
                mpath,
                wdir,
                is_video=is_vid,
                original_filename=orig_filename,
                ai_model=ai_model,
                target_res=target_res,
                revert_compression=revert_compression,
                recover_detail=recover_detail,
                sharpen=sharpen,
                reduce_noise=reduce_noise,
                dehalo=dehalo,
                anti_alias_deblur=anti_alias_deblur,
                hdr_recovery=hdr_recovery,
                grain_amount=grain_amount,
                face_lock=face_lock,
                face_lock_strength=face_lock_strength,
                target_fps=target_fps,
                stabilize=stabilize,
                progress_cb=_on_prog,
            )
            full_res = {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}
            _ENHANCE_JOBS[run_id].update({
                "status": "completed",
                "percent": 100,
                "phase": "Completed!",
                "result": full_res,
            })
        except Exception as exc:
            _ENHANCE_JOBS[run_id].update({
                "status": "failed",
                "error": str(exc),
                "phase": f"Failed: {exc}",
            })

    _tool_pool.submit(_worker)
    return _ENHANCE_JOBS[run_id]


@router.get("/enhance-topaz/status/{enh_id}")
async def api_topaz_enhance_status(enh_id: str) -> dict[str, Any]:
    st = _ENHANCE_JOBS.get(enh_id)
    if not st:
        raise HTTPException(status_code=404, detail="Enhance job not found")
    return st


# =============================================================================
# PRO 4K VIDEO & 1-CLICK SPOTIFY / HQ MUSIC DOWNLOADER (LIVE % + SPEED MB/s)
# =============================================================================
_DOWNLOAD_JOBS: dict[str, dict[str, Any]] = {}


class DownloaderProbeBody(BaseModel):
    url: str = Field(..., min_length=6, max_length=2048)


class DownloaderStartBody(BaseModel):
    url: str = Field(..., min_length=6, max_length=2048)
    quality_id: str = Field(default="video_best")
    title_hint: str = Field(default="")


@router.post("/downloader/probe")
async def api_downloader_probe(body: DownloaderProbeBody) -> dict[str, Any]:
    try:
        return await _run_in_pool(probe_media_url, body.url.strip())
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/downloader/start")
async def api_downloader_start(body: DownloaderStartBody) -> dict[str, Any]:
    run_id, wdir = _new_run_dir("dlpro")
    _DOWNLOAD_JOBS[run_id] = {
        "dl_id": run_id,
        "run_id": run_id,
        "url": body.url.strip(),
        "quality_id": body.quality_id,
        "title": body.title_hint.strip() or "Fetching title...",
        "status": "downloading",
        "percent": 1.0,
        "speed_str": "Connecting...",
        "downloaded_str": "0 KB",
        "total_str": "",
        "eta_str": "",
        "phase": "Connecting to platform...",
        "result": None,
        "error": "",
    }

    def _dl_worker() -> None:
        try:
            def _on_prog(p: dict[str, Any]) -> None:
                _DOWNLOAD_JOBS[run_id].update(p)

            res = execute_media_download(
                body.url.strip(),
                wdir,
                quality_id=body.quality_id,
                preferred_title=body.title_hint,
                progress_cb=_on_prog,
            )
            full_res = {"run_id": run_id, "file_base": f"/api/v1/tools/files/{run_id}", **res}
            _DOWNLOAD_JOBS[run_id].update({
                "status": "completed",
                "percent": 100.0,
                "speed_str": "Done",
                "eta_str": "00:00",
                "phase": "Download Ready!",
                "title": res.get("title") or _DOWNLOAD_JOBS[run_id]["title"],
                "result": full_res,
            })
        except Exception as exc:
            _DOWNLOAD_JOBS[run_id].update({
                "status": "failed",
                "error": str(exc),
                "phase": f"Error: {exc}",
            })

    _tool_pool.submit(_dl_worker)
    return _DOWNLOAD_JOBS[run_id]


@router.get("/downloader/status/{dl_id}")
async def api_downloader_status(dl_id: str) -> dict[str, Any]:
    st = _DOWNLOAD_JOBS.get(dl_id)
    if not st:
        raise HTTPException(status_code=404, detail="Download job not found")
    return st


# =============================================================================
# EXACT DITTO REEL CLONE & HINGLISH AI VIDEO DIRECTOR ENDPOINTS
# =============================================================================
from backend.pipeline.ingest import download_reel_url as _download_reel_url
from backend.tools.ditto_analyzer import analyze_reference_reel_deep
from backend.tools.ditto_director import (
    build_ditto_composition,
    import_external_element_to_media,
    parse_director_prompt,
    prepare_selected_song_for_montage,
    recommend_playable_songs,
    search_external_elements,
)


class DittoSelectSongBody(BaseModel):
    preview_url: str = Field(default="")
    download_query: str = Field(default="")
    title: str = Field(default="Selected Song")
    local_media_id: str = Field(default="")
    full_track: bool = Field(default=False)


class DittoBuildBody(BaseModel):
    ref_analysis: dict[str, Any] | None = None
    prompt_plan: dict[str, Any] | None = None
    user_media: list[dict[str, Any]] = Field(default_factory=list)
    audio_media_id: str = Field(default="")
    beat_times: list[float] = Field(default_factory=list)
    aspect: str = Field(default="9:16")
    fps: int = Field(default=30)


class DittoImportElementBody(BaseModel):
    download_url: str = Field(default="")
    title: str = Field(default="Element")
    local_media_id: str = Field(default="")


@router.post("/ditto/analyze")
async def api_ditto_analyze(
    ref_file: UploadFile | None = File(default=None),
    ref_url: str = Form(default=""),
    prompt: str = Form(default=""),
) -> dict[str, Any]:
    has_file = ref_file is not None and bool(ref_file.filename)
    has_url = bool(ref_url.strip())
    has_prompt = bool(prompt.strip())
    if not has_file and not has_url and not has_prompt:
        raise HTTPException(
            status_code=422,
            detail="Paste a Reference Reel URL, upload a Reference Video, or enter an AI editing prompt (English / Hinglish).",
        )

    run_id, wdir = _new_run_dir("ditto")
    file_base = f"/api/v1/tools/files/{run_id}"
    montage_url_prefix = "/api/v1/tools/montage/files/media"

    ref_analysis: dict[str, Any] | None = None
    ref_song_option: dict[str, Any] | None = None
    ref_title = ""

    if has_file or has_url:
        if has_file and ref_file is not None:
            orig_name = Path(ref_file.filename or "reference_reel.mp4").name
            ext = Path(orig_name).suffix.lower() or ".mp4"
            if ext not in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}:
                raise HTTPException(status_code=422, detail="Upload an MP4, MOV, WebM, or MKV reference video.")
            ref_path = _save_upload(ref_file, wdir, f"reference{ext}")
            ref_title = Path(orig_name).stem
        else:
            try:
                dl_info = await _run_in_pool(_download_reel_url, ref_url.strip(), wdir)
                ref_path = dl_info["video_path"]
                ref_title = dl_info.get("title") or "Reference Reel"
            except Exception as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc

        ref_analysis = await _run_in_pool(
            analyze_reference_reel_deep,
            ref_path,
            wdir,
            file_url_base=file_base,
        )

        # Register reference video & extracted audio inside MONTAGE_MEDIA_DIR so preview & MP4 export work 1:1
        manifest = _load_montage_manifest()
        ref_mid = f"ref_{uuid.uuid4().hex[:8]}"
        ref_saved = f"{ref_mid}{ref_path.suffix.lower()}"
        shutil.copy2(ref_path, MONTAGE_MEDIA_DIR / ref_saved)
        vmeta = ref_analysis.get("video_meta") or {}
        ref_entry = {
            "media_id": ref_mid,
            "filename": f"{ref_title}{ref_path.suffix.lower()}",
            "saved_name": ref_saved,
            "kind": "video",
            "url": f"{montage_url_prefix}/{ref_saved}",
            "duration_sec": vmeta.get("duration_sec", 6.0),
            "width": vmeta.get("width", 1080),
            "height": vmeta.get("height", 1920),
        }
        manifest[ref_mid] = ref_entry
        ref_analysis["ref_media_id"] = ref_mid
        ref_analysis["ref_media_entry"] = ref_entry

        ref_mp3 = wdir / "ref_audio.mp3"
        if ref_mp3.is_file():
            aud_mid = f"refaud_{uuid.uuid4().hex[:8]}"
            aud_saved = f"{aud_mid}.mp3"
            shutil.copy2(ref_mp3, MONTAGE_MEDIA_DIR / aud_saved)
            manifest[aud_mid] = {
                "media_id": aud_mid,
                "filename": f"{ref_title} (Original Reel Audio).mp3",
                "saved_name": aud_saved,
                "kind": "audio",
                "url": f"{montage_url_prefix}/{aud_saved}",
                "duration_sec": vmeta.get("duration_sec", 6.0),
                "width": 0,
                "height": 0,
            }
            ref_analysis["ref_audio_media_id"] = aud_mid
            dur_s = int(round(float(vmeta.get("duration_sec") or 15)))
            mm, ss = divmod(dur_s, 60)
            ref_song_option = {
                "song_id": aud_mid,
                "title": f"Original Reel Audio — {ref_title[:42]}",
                "artist": f"Exact Ditto Timing · {ref_analysis.get('bpm', 120)} BPM",
                "vibe": "Exact Reference Song & Beat Grid",
                "duration_str": f"{mm}:{ss:02d}",
                "artwork_url": (ref_analysis.get("moments") or [{}])[0].get("thumb_url", ""),
                "preview_url": f"{montage_url_prefix}/{aud_saved}",
                "download_query": "",
                "local_media_id": aud_mid,
                "bpm": ref_analysis.get("bpm", 120.0),
                "beat_times": ref_analysis.get("beat_times", []),
                "source": "Reference Reel",
            }
        _save_montage_manifest(manifest)

    prompt_plan = await _run_in_pool(parse_director_prompt, prompt)
    songs = await _run_in_pool(
        recommend_playable_songs,
        prompt_plan.get("song_queries") or ["Ilahi Arijit Singh", "A Sky Full of Stars"],
        audio_cache_dir=MONTAGE_MEDIA_DIR,
        url_prefix=montage_url_prefix,
        limit=6,
    )
    if ref_song_option is not None:
        songs = [ref_song_option] + songs

    return {
        "run_id": run_id,
        "ref_title": ref_title,
        "ref_analysis": ref_analysis,
        "prompt_plan": prompt_plan,
        "recommended_songs": songs,
    }


@router.get("/ditto/search-songs")
async def api_ditto_search_songs(q: str = "Cinematic Bollywood") -> dict[str, Any]:
    songs = await _run_in_pool(
        recommend_playable_songs,
        [q.strip() or "Cinematic Bollywood"],
        audio_cache_dir=MONTAGE_MEDIA_DIR,
        url_prefix="/api/v1/tools/montage/files/media",
        limit=8,
    )
    return {"query": q, "items": songs}


@router.post("/ditto/select-song")
async def api_ditto_select_song(body: DittoSelectSongBody) -> dict[str, Any]:
    try:
        res = await _run_in_pool(
            prepare_selected_song_for_montage,
            preview_url=body.preview_url.strip(),
            download_query=body.download_query.strip(),
            title=body.title.strip() or "Selected Song",
            local_media_id=body.local_media_id.strip(),
            full_track=body.full_track,
            montage_media_dir=MONTAGE_MEDIA_DIR,
            url_prefix="/api/v1/tools/montage/files/media",
        )
        manifest = _load_montage_manifest()
        manifest[res["media_id"]] = {
            "media_id": res["media_id"],
            "filename": res["filename"],
            "saved_name": res["saved_name"],
            "kind": "audio",
            "url": res["url"],
            "duration_sec": res["duration_sec"],
            "width": 0,
            "height": 0,
        }
        _save_montage_manifest(manifest)
        return res
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/ditto/build-composition")
async def api_ditto_build_composition(body: DittoBuildBody) -> dict[str, Any]:
    comp = await _run_in_pool(
        build_ditto_composition,
        ref_analysis=body.ref_analysis,
        prompt_plan=body.prompt_plan,
        user_media=body.user_media,
        audio_media_id=body.audio_media_id,
        beat_times=body.beat_times,
        aspect=body.aspect,
        fps=body.fps,
    )
    return {"composition": comp}


@router.get("/ditto/search-elements")
async def api_ditto_search_elements(q: str = "") -> dict[str, Any]:
    items = await _run_in_pool(
        search_external_elements,
        q,
        media_dir=MONTAGE_MEDIA_DIR,
        url_prefix="/api/v1/tools/montage/files/media",
        limit=12,
    )
    return {"query": q, "items": items}


@router.post("/ditto/import-element")
async def api_ditto_import_element(body: DittoImportElementBody) -> dict[str, Any]:
    try:
        item = await _run_in_pool(
            import_external_element_to_media,
            download_url=body.download_url.strip(),
            title=body.title.strip() or "Element",
            local_media_id=body.local_media_id.strip(),
            media_dir=MONTAGE_MEDIA_DIR,
            url_prefix="/api/v1/tools/montage/files/media",
        )
        manifest = _load_montage_manifest()
        manifest[item["media_id"]] = item
        _save_montage_manifest(manifest)
        return {"item": item}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
