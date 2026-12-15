"""
KINETIX v2 — High-Concurrency Reel-to-Template Studio & Universal NLE Compiler API.
Zero placeholder/demo data — 100% real Reel Ingestion, Cut Splitting, Song/Vocal Stem
Separation, Motion/FX/LUT Cloning, Duplicate Slice Template Rendering & Multi-NLE Exports.
"""
from __future__ import annotations

import asyncio
import json
import shutil
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, AsyncGenerator

import cv2
from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend.cache import ShardedLRUCache
from backend.config import CONFIG, FRONTEND_DIR
from backend.database import AsyncWALDatabase
from backend.exporters.nle_exporters import generate_export_artifact
from backend.exporters.nle_launcher import (
    check_aep_status,
    open_project_folder_in_explorer,
    prepare_and_launch_after_effects_for_job,
)
from backend.middleware import EngineTelemetry, HighConcurrencyMiddleware
from backend.pipeline.auto_match import auto_populate_template_from_url, auto_populate_template_from_video
from backend.pipeline.ingest import canonical_url_hash, detect_platform, validate_video_url
from backend.pipeline.orchestrator import PipelineOrchestrator, _make_steps_payload
from backend.pipeline.srt_engine import SRT_LANGUAGES, generate_reel_timeline_srt
from backend.tools_router import router as tools_router
from backend.tools.ai_module_router import router as ai_module_router

telemetry = EngineTelemetry()
cache = ShardedLRUCache(max_entries=CONFIG.cache_max_entries, default_ttl=CONFIG.cache_default_ttl)
db = AsyncWALDatabase(db_path=CONFIG.db_path, pool_size=CONFIG.db_pool_size)
orchestrator = PipelineOrchestrator(db=db, max_workers=CONFIG.max_media_workers)


class AnalyzeURLRequest(BaseModel):
    url: str = Field(..., min_length=8, max_length=1024)
    force_refresh: bool = False


class TemplateUpdateRequest(BaseModel):
    audio_stem: str | None = None
    fx_overrides: dict[str, Any] | None = None
    color_overrides: dict[str, Any] | None = None


class RenderTemplateRequest(BaseModel):
    format: str = Field(default="mp4", pattern="^(mp4|mov)$")


class AutoRemakeURLRequest(BaseModel):
    url: str = Field(..., min_length=8, max_length=1024)
    auto_render: bool = True


class ApplyBusToSlotRequest(BaseModel):
    source_url_path: str = Field(..., min_length=6)
    label: str = Field(default="Edited Clip")


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    CONFIG.jobs_dir.mkdir(parents=True, exist_ok=True)
    await db.initialize()
    try:
        yield
    finally:
        orchestrator.close()
        db.close()


app = FastAPI(
    title=CONFIG.app_name,
    version=CONFIG.version,
    docs_url="/api/docs",
    redoc_url=None,
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=CONFIG.gzip_min_bytes)
app.add_middleware(
    HighConcurrencyMiddleware,
    telemetry=telemetry,
    max_concurrency=CONFIG.max_concurrent_requests,
    rate_limit_rps=CONFIG.rate_limit_rps,
    rate_limit_burst=CONFIG.rate_limit_burst,
)
app.include_router(tools_router)
app.include_router(ai_module_router)


def _job_dir(job_id: str) -> Path:
    safe_id = "".join(c for c in job_id if c.isalnum() or c in "-_")
    return CONFIG.jobs_dir / safe_id


class EditorialUpdateRequest(BaseModel):
    opening_title: str = Field(default="")
    side_left: str = Field(default="")
    side_right: str = Field(default="")
    audio_stem: str = Field(default="song")
    captions: list[dict[str, Any]] | None = None


def _deserialize_job(row: dict[str, Any]) -> dict[str, Any]:
    blueprint = json.loads(row["blueprint_json"]) if row.get("blueprint_json") else {}
    template_state = json.loads(row["template_state_json"]) if row.get("template_state_json") else {}
    raw_stage = str(row.get("stage") or "")
    display_stage = raw_stage
    step_idx, step_pct, all_done, failed_idx = 0, 15, row.get("status") == "completed", -1
    if "||STEP:" in raw_stage:
        parts = raw_stage.split("||STEP:", 1)
        display_stage = parts[0]
        try:
            tokens = parts[1].split(":")
            step_idx = int(tokens[0])
            step_pct = int(tokens[1])
            all_done = (tokens[2] == "1") or all_done
            if len(tokens) >= 4:
                failed_idx = int(tokens[3])
        except Exception:
            pass
    steps = _make_steps_payload(step_idx, step_pct, all_done=all_done, failed_idx=failed_idx)

    # Real elapsed & estimated remaining time derived strictly from actual progress
    created_at = float(row.get("created_at") or time.time())
    updated_at = float(row.get("updated_at") or time.time())
    progress = int(row.get("progress") or 0)
    status = str(row.get("status") or "queued")
    if status in ("completed", "failed"):
        elapsed_sec = max(0.0, updated_at - created_at)
        eta_sec: float | None = 0.0 if status == "completed" else None
    else:
        elapsed_sec = max(0.0, time.time() - created_at)
        if progress >= 8 and elapsed_sec >= 1.0:
            eta_sec = round(max(1.0, elapsed_sec * (100 - progress) / max(1, progress)), 1)
        else:
            eta_sec = None

    return {
        "id": row["id"],
        "source_type": row["source_type"],
        "source_url": row["source_url"],
        "platform": row["platform"],
        "title": row["title"],
        "status": status,
        "stage": display_stage,
        "progress": progress,
        "step_index": step_idx,
        "total_steps": len(steps),
        "steps": steps,
        "elapsed_sec": round(elapsed_sec, 1),
        "eta_sec": eta_sec,
        "error_message": row["error_message"],
        "blueprint": blueprint,
        "template_state": template_state,
        "created_at": created_at,
        "updated_at": updated_at,
    }


# ---------- Health, Readiness & Live Engine Metrics ----------

@app.get("/api/v1/health")
async def health() -> dict[str, Any]:
    return {"status": "ok", "engine": CONFIG.app_name, "version": CONFIG.version}


@app.get("/api/v1/ready")
async def ready() -> dict[str, Any]:
    row = await db.fetch_one("SELECT 1 AS ok")
    if not row or row.get("ok") != 1:
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {"status": "ready", "db": "wal-online"}


@app.get("/api/v1/metrics")
async def metrics() -> dict[str, Any]:
    return {
        "engine": telemetry.snapshot(),
        "cache": cache.stats(),
        "database": db.stats(),
        "capacity": {
            "max_concurrent_requests": CONFIG.max_concurrent_requests,
            "media_workers": CONFIG.max_media_workers,
        },
    }


# ---------- Reel Deconstruction Ingestion (URL / Upload / Studio Sample) ----------

@app.post("/api/v1/analyze/url", status_code=202)
async def analyze_url(body: AnalyzeURLRequest) -> dict[str, Any]:
    url = body.url.strip()
    if not (url.startswith("http://") or url.startswith("https://")):
        raise HTTPException(status_code=422, detail="Please paste a valid https:// Instagram, YouTube, Facebook, or TikTok link.")

    url_hash = canonical_url_hash(url)
    platform = detect_platform(url)

    # 10,000-user Deduplication Cache: return instant completed job if same Reel was already analyzed!
    if not body.force_refresh:
        existing = await db.fetch_one(
            "SELECT id, status, stage, progress, title FROM jobs WHERE url_hash = ? AND status = 'completed' ORDER BY created_at DESC LIMIT 1",
            (url_hash,),
        )
        if existing and _job_dir(existing["id"]).exists():
            return {
                "job_id": existing["id"],
                "status": "completed",
                "cached": True,
                "platform": platform,
                "message": "Instant cache hit — Reel already deconstructed.",
            }

    job_id = f"job_{uuid.uuid4().hex[:10]}"
    now = time.time()
    jdir = _job_dir(job_id)
    jdir.mkdir(parents=True, exist_ok=True)

    await db.execute_write(
        """
        INSERT INTO jobs (id, source_type, source_url, url_hash, platform, title, status, stage, progress, created_at, updated_at)
        VALUES (?, 'url', ?, ?, ?, ?, 'queued', 'Queued for ingestion...', 4, ?, ?)
        """,
        (job_id, url, url_hash, platform, f"{platform.title()} Reel", now, now),
    )

    orchestrator.submit_analysis(job_id=job_id, job_dir=jdir, source_type="url", source_url=url)
    return {"job_id": job_id, "status": "queued", "cached": False, "platform": platform}


@app.post("/api/v1/analyze/upload", status_code=202)
async def analyze_upload(file: UploadFile = File(...)) -> dict[str, Any]:
    filename = file.filename or "reel.mp4"
    ext = Path(filename).suffix.lower() or ".mp4"
    if ext not in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}:
        raise HTTPException(status_code=422, detail="Unsupported video format. Please upload MP4, MOV, WebM, or MKV.")

    job_id = f"job_{uuid.uuid4().hex[:10]}"
    jdir = _job_dir(job_id)
    jdir.mkdir(parents=True, exist_ok=True)
    dest = jdir / f"source{ext}"

    size_bytes = 0
    max_bytes = CONFIG.max_upload_mb * 1024 * 1024
    with dest.open("wb") as out:
        while True:
            chunk = await file.read(1024 * 512)
            if not chunk:
                break
            size_bytes += len(chunk)
            if size_bytes > max_bytes:
                out.close()
                dest.unlink(missing_ok=True)
                raise HTTPException(status_code=413, detail=f"File exceeds {CONFIG.max_upload_mb} MB limit.")
            out.write(chunk)

    now = time.time()
    clean_title = Path(filename).stem[:80] or "Uploaded Reel"
    await db.execute_write(
        """
        INSERT INTO jobs (id, source_type, source_url, url_hash, platform, title, status, stage, progress, created_at, updated_at)
        VALUES (?, 'upload', '', '', 'upload', ?, 'queued', 'Upload received — starting deconstruction...', 6, ?, ?)
        """,
        (job_id, clean_title, now, now),
    )
    orchestrator.submit_analysis(job_id=job_id, job_dir=jdir, source_type="upload", uploaded_path=dest)
    return {"job_id": job_id, "status": "queued", "cached": False, "platform": "upload"}


@app.post("/api/v1/reel-recreate/start", status_code=202)
async def start_reel_recreate_workflow(
    reel_url: str = Form(default=""),
    instructions: str = Form(default=""),
    user_media_url: str = Form(default=""),
    opening_title: str = Form(default=""),
    side_left: str = Form(default=""),
    side_right: str = Form(default=""),
    audio_stem: str = Form(default="auto"),
    use_demo: bool = Form(default=False),
    reference_file: UploadFile | None = File(default=None),
    user_media: list[UploadFile] | None = File(default=None),
) -> dict[str, Any]:
    """
    Unified 7-Step Reel Recreate Launcher (matches edition_ankit_video.mp4!).
    Accepts any Instagram (/reel/ or /p/), YouTube (/shorts/ or /watch), Facebook or TikTok URL
    (or uploaded reference Reel, or Studio Demo), PLUS optional user replacement clips/photos & instructions!
    """
    url = reel_url.strip()
    has_ref_file = reference_file is not None and bool(reference_file.filename)
    if not use_demo and not url and not has_ref_file:
        raise HTTPException(status_code=422, detail="Paste a Reel link (Instagram/YouTube/Facebook/TikTok), upload a reference video, or click Demo.")

    # Merge explicit instruction fields into prompt string cleanly
    extra_parts = [instructions.strip()] if instructions.strip() else []
    if opening_title.strip():
        extra_parts.append(f"title: {opening_title.strip()}")
    if side_left.strip() or side_right.strip():
        extra_parts.append(f"side: {side_left.strip()}|{side_right.strip()}")
    if audio_stem.strip() == "master":
        extra_parts.append("keep original audio")
    elif audio_stem.strip() == "vocals":
        extra_parts.append("vocals only")
    elif audio_stem.strip() == "song":
        extra_parts.append("isolated song")
    merged_instructions = "\n".join(extra_parts)

    job_id = f"job_{uuid.uuid4().hex[:10]}"
    jdir = _job_dir(job_id)
    jdir.mkdir(parents=True, exist_ok=True)

    # Save any attached user replacement clips/photos (enforce 300MB per file)
    attached_paths: list[Path] = []
    max_file_bytes = 300 * 1024 * 1024
    if user_media:
        att_dir = jdir / "attached_user_media"
        att_dir.mkdir(parents=True, exist_ok=True)
        for idx, uf in enumerate(user_media):
            if not uf or not uf.filename:
                continue
            ext = Path(uf.filename).suffix.lower() or ".mp4"
            if ext not in {".mp4", ".mov", ".webm", ".mkv", ".m4v", ".avi", ".png", ".jpg", ".jpeg", ".webp"}:
                shutil.rmtree(jdir, ignore_errors=True)
                raise HTTPException(
                    status_code=422,
                    detail=f"Unsupported footage file format '{ext}'. Please upload MP4, MOV, WebM, MKV, JPG, PNG, or WebP files.",
                )
            dest = att_dir / f"user_{idx + 1:02d}{ext}"
            with dest.open("wb") as out:
                shutil.copyfileobj(uf.file, out)
            if dest.stat().st_size > max_file_bytes:
                shutil.rmtree(jdir, ignore_errors=True)
                raise HTTPException(status_code=413, detail=f"Footage file '{uf.filename}' exceeds the 300 MB limit.")
            attached_paths.append(dest)

    ref_path: Path | None = None
    if use_demo:
        src_type = "sample"
        platform = "studio_sample"
        url_hash = ""
        title = "Studio Reference Reel"
    elif has_ref_file and reference_file is not None:
        ext = Path(reference_file.filename or "ref.mp4").suffix.lower() or ".mp4"
        if ext not in {".mp4", ".mov", ".webm", ".mkv", ".m4v", ".avi"}:
            shutil.rmtree(jdir, ignore_errors=True)
            raise HTTPException(
                status_code=422,
                detail=f"Unsupported reference video format '{ext}'. Please upload an MP4, MOV, WebM, or MKV video.",
            )
        src_type = "upload"
        platform = "upload"
        url_hash = ""
        ref_path = jdir / f"source{ext}"
        with ref_path.open("wb") as out:
            shutil.copyfileobj(reference_file.file, out)
        if ref_path.stat().st_size > max_file_bytes:
            shutil.rmtree(jdir, ignore_errors=True)
            raise HTTPException(status_code=413, detail="Reference video exceeds the 300 MB upload limit.")
        title = Path(reference_file.filename or "Uploaded Reel").stem[:80]
    else:
        ok_url, url_err = validate_video_url(url)
        if not ok_url:
            shutil.rmtree(jdir, ignore_errors=True)
            raise HTTPException(status_code=422, detail=url_err)
        src_type = "url"
        platform = detect_platform(url)
        url_hash = canonical_url_hash(url)
        title = f"{platform.replace('_', ' ').title()} Reel"

    now = time.time()
    await db.execute_write(
        """
        INSERT INTO jobs (id, source_type, source_url, url_hash, platform, title, status, stage, progress, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'queued', 'Receiving Video...||STEP:0:25:0:-1', 2, ?, ?)
        """,
        (job_id, src_type, url, url_hash, platform, title, now, now),
    )

    orchestrator.submit_analysis(
        job_id=job_id,
        job_dir=jdir,
        source_type=src_type,
        source_url=url,
        uploaded_path=ref_path,
        attached_media=attached_paths,
        user_media_url=user_media_url,
        instructions=merged_instructions,
        auto_compile_preview=True,
    )
    return {
        "job_id": job_id,
        "status": "queued",
        "platform": platform,
        "attached_count": len(attached_paths),
    }


@app.post("/api/v1/templates/{job_id}/editorial", status_code=202)
async def update_editorial_and_rerender(job_id: str, body: EditorialUpdateRequest) -> dict[str, Any]:
    """Updates Opening Title, Side Labels, Audio Stem & Captions and starts an instant fast FFmpeg re-render."""
    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row or row["status"] != "completed":
        raise HTTPException(status_code=404, detail="Completed reel job not found")
    job = _deserialize_job(row)
    bp = job["blueprint"]
    tstate = job["template_state"] or {}
    tstate["audio_stem"] = body.audio_stem or "song"
    ed = dict(tstate.get("editorial") or bp.get("editorial") or {})
    ed["opening_title"] = body.opening_title.strip()
    ed["side_left"] = body.side_left.strip()
    ed["side_right"] = body.side_right.strip()
    if body.captions is not None:
        ed["captions"] = body.captions
    tstate["editorial"] = ed
    bp["editorial"] = ed
    await db.update_job_progress(job_id, blueprint=bp, template_state=tstate)

    render_id = f"rnd_{uuid.uuid4().hex[:8]}"
    now = time.time()
    await db.execute_write(
        "INSERT INTO render_tasks (id, job_id, format, status, progress, created_at, updated_at) VALUES (?, ?, 'mp4', 'queued', 0, ?, ?)",
        (render_id, job_id, now, now),
    )
    orchestrator.submit_render(render_id, _job_dir(job_id), bp, tstate, "mp4")
    return {"render_id": render_id, "job_id": job_id, "editorial": ed}


@app.post("/api/v1/analyze/sample", status_code=202)
async def analyze_studio_sample() -> dict[str, Any]:
    """Generates & analyzes a real multi-cut studio test reel so users can test every feature immediately."""
    job_id = f"job_{uuid.uuid4().hex[:10]}"
    jdir = _job_dir(job_id)
    jdir.mkdir(parents=True, exist_ok=True)
    now = time.time()
    await db.execute_write(
        """
        INSERT INTO jobs (id, source_type, source_url, url_hash, platform, title, status, stage, progress, created_at, updated_at)
        VALUES (?, 'sample', '', '', 'studio_sample', 'KINETIX Studio Reference Reel', 'queued', 'Booting studio reference reel...', 5, ?, ?)
        """,
        (job_id, now, now),
    )
    orchestrator.submit_analysis(job_id=job_id, job_dir=jdir, source_type="sample")
    return {"job_id": job_id, "status": "queued", "platform": "studio_sample"}


# ---------- Job Status, SSE Progress Stream & History ----------

@app.get("/api/v1/jobs")
async def list_jobs(limit: int = Query(default=12, ge=1, le=50)) -> dict[str, Any]:
    rows = await db.fetch_all(
        "SELECT id, source_type, platform, title, status, stage, progress, created_at FROM jobs ORDER BY created_at DESC LIMIT ?",
        (limit,),
    )
    return {"items": rows}


@app.get("/api/v1/jobs/{job_id}")
async def get_job(job_id: str) -> dict[str, Any]:
    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Job not found")
    return _deserialize_job(row)


@app.get("/api/v1/jobs/{job_id}/timeline")
async def get_job_timeline(job_id: str) -> dict[str, Any]:
    """Returns Phase 1 frame-by-frame analysis_timeline.json (cuts, beats, events, keyframes, not_matched)."""
    jdir = _job_dir(job_id)
    tl_path = jdir / "analysis_timeline.json"
    if not tl_path.is_file():
        raise HTTPException(status_code=404, detail="analysis_timeline.json not generated for this job yet")
    return json.loads(tl_path.read_text(encoding="utf-8"))


@app.post("/api/v1/jobs/{job_id}/classify-events")
async def classify_job_events(job_id: str) -> dict[str, Any]:
    """Optional Phase 3 Gemini frame-strip classifier (requires GEMINI_API_KEY env var)."""
    from backend.pipeline.event_ai import analyze_events_with_gemini

    jdir = _job_dir(job_id)
    tl_path = jdir / "analysis_timeline.json"
    src_vid = next(iter(sorted(jdir.glob("source.*"))), None)
    if not tl_path.is_file() or src_vid is None:
        raise HTTPException(status_code=404, detail="Source video or analysis_timeline.json missing for this job")
    tl = json.loads(tl_path.read_text(encoding="utf-8"))
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(orchestrator.executor, analyze_events_with_gemini, src_vid, tl)


@app.get("/api/v1/jobs/{job_id}/stream")
async def stream_job(job_id: str, request: Request) -> StreamingResponse:
    async def event_gen() -> AsyncGenerator[str, None]:
        while True:
            if await request.is_disconnected():
                break
            row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
            if not row:
                yield f"data: {json.dumps({'error': 'not_found'})}\n\n"
                break
            payload = _deserialize_job(row)
            yield f"data: {json.dumps(payload)}\n\n"
            if payload["status"] in ("completed", "failed"):
                break
            await asyncio.sleep(0.45)

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.get("/api/v1/jobs/{job_id}/files/{filepath:path}")
async def serve_job_file(job_id: str, filepath: str, dl: str = Query(default="")) -> FileResponse:
    jdir = _job_dir(job_id).resolve()
    target = (jdir / filepath).resolve()
    if not str(target).startswith(str(jdir)) or not target.is_file():
        raise HTTPException(status_code=404, detail="Media asset not found")
    if dl.strip():
        from backend.tools.pro_downloader import clean_platform_filename
        ext = target.suffix.lstrip(".") or "mp4"
        dl_stem = Path(dl.strip()).stem if Path(dl.strip()).suffix else dl.strip()
        dl_clean = clean_platform_filename(dl_stem, ext, target.stem)
        return FileResponse(str(target), filename=dl_clean, headers={"Cache-Control": "public, max-age=3600"})
    return FileResponse(str(target), headers={"Cache-Control": "public, max-age=3600"})


# ---------- Duplicate Slice Template Studio (Swap Images / Videos + FX & Color Controls) ----------

@app.post("/api/v1/templates/{job_id}/slots/{slot_id}/media")
async def replace_slot_media(job_id: str, slot_id: str, file: UploadFile = File(...)) -> dict[str, Any]:
    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row or row["status"] != "completed":
        raise HTTPException(status_code=404, detail="Completed job not found")

    job = _deserialize_job(row)
    valid_ids = {s["id"] for s in job["blueprint"].get("slices", [])}
    if slot_id not in valid_ids:
        raise HTTPException(status_code=404, detail=f"Slot {slot_id} not found in template")

    orig_name = file.filename or "replacement.png"
    ext = Path(orig_name).suffix.lower()
    image_exts = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
    video_exts = {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
    if ext in image_exts:
        kind = "image"
    elif ext in video_exts:
        kind = "video"
    else:
        raise HTTPException(status_code=422, detail="Drop a JPG/PNG/WebP image or MP4/MOV/WebM video.")

    jdir = _job_dir(job_id)
    up_dir = jdir / "uploads"
    up_dir.mkdir(parents=True, exist_ok=True)
    safe_file = f"{slot_id}_{uuid.uuid4().hex[:6]}{ext}"
    dest = up_dir / safe_file
    with dest.open("wb") as out:
        shutil.copyfileobj(file.file, out)

    # Generate thumbnail for UI preview
    thumb_rel = f"uploads/{safe_file}"
    if kind == "video":
        cap = cv2.VideoCapture(str(dest))
        ok, fr = cap.read()
        cap.release()
        if ok and fr is not None:
            thumb_name = f"{slot_id}_thumb_{uuid.uuid4().hex[:4]}.jpg"
            h, w = fr.shape[:2]
            tw = 360
            th = max(120, int(h * (tw / max(1, w))))
            cv2.imwrite(str(up_dir / thumb_name), cv2.resize(fr, (tw, th)), [cv2.IMWRITE_JPEG_QUALITY, 84])
            thumb_rel = f"uploads/{thumb_name}"

    tstate = job["template_state"] or {}
    tstate.setdefault("slot_media", {})[slot_id] = {
        "relpath": f"uploads/{safe_file}",
        "thumb_relpath": thumb_rel,
        "kind": kind,
        "filename": orig_name,
    }
    await db.update_job_progress(job_id, template_state=tstate)
    return {"slot_id": slot_id, "media": tstate["slot_media"][slot_id]}


@app.delete("/api/v1/templates/{job_id}/slots/{slot_id}/media")
async def reset_slot_media(job_id: str, slot_id: str) -> dict[str, Any]:
    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Job not found")
    job = _deserialize_job(row)
    tstate = job["template_state"] or {}
    tstate.get("slot_media", {}).pop(slot_id, None)
    await db.update_job_progress(job_id, template_state=tstate)
    return {"slot_id": slot_id, "reverted": True}


@app.post("/api/v1/templates/{job_id}/slots/{slot_id}/from-bus")
async def apply_tool_output_to_slot(job_id: str, slot_id: str, body: ApplyBusToSlotRequest) -> dict[str, Any]:
    """Cross-Tool Return Bus: copies any tool output directly back into a Reel Recreate slice slot with zero download/upload!"""
    from backend.tools_router import _resolve_local_bus_path

    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row or row["status"] != "completed":
        raise HTTPException(status_code=404, detail="Completed job not found")
    src = _resolve_local_bus_path(body.source_url_path)
    if src is None:
        raise HTTPException(status_code=404, detail="Tool output file not found on bus")

    jdir = _job_dir(job_id)
    up_dir = jdir / "uploads"
    up_dir.mkdir(parents=True, exist_ok=True)
    ext = src.suffix.lower() or ".mp4"
    kind = "image" if ext in {".png", ".jpg", ".jpeg", ".webp"} else "video"
    fname = f"bus_{slot_id}_{uuid.uuid4().hex[:6]}{ext}"
    dest = up_dir / fname
    shutil.copy2(src, dest)

    thumb_rel = f"uploads/{fname}"
    if kind == "video":
        cap = cv2.VideoCapture(str(dest))
        ok, fr = cap.read()
        cap.release()
        if ok and fr is not None:
            th_name = f"bus_{slot_id}_thumb_{uuid.uuid4().hex[:4]}.jpg"
            h, w = fr.shape[:2]
            cv2.imwrite(str(up_dir / th_name), cv2.resize(fr, (360, max(120, int(h * 360 / max(1, w))))), [cv2.IMWRITE_JPEG_QUALITY, 85])
            thumb_rel = f"uploads/{th_name}"

    job = _deserialize_job(row)
    tstate = job["template_state"] or {}
    tstate.setdefault("slot_media", {})[slot_id] = {
        "relpath": f"uploads/{fname}",
        "thumb_relpath": thumb_rel,
        "kind": kind,
        "filename": body.label,
    }
    await db.update_job_progress(job_id, template_state=tstate)
    return {"slot_id": slot_id, "media": tstate["slot_media"][slot_id]}


class GenerateReelSRTRequest(BaseModel):
    language: str = Field(default="hinglish", max_length=32)
    mode: str = Field(default="words", max_length=24)  # "word" | "words" | "sentence"
    words_per_cue: int = Field(default=3, ge=1, le=20)
    max_chars: int = Field(default=36, ge=10, le=100)
    max_lines: int = Field(default=2, ge=1, le=2)
    audio_source: str = Field(default="auto", max_length=24)  # "auto" | "vocals" | "master" | "recreated"
    uppercase: bool = False
    custom_transcript: str = Field(default="", max_length=25000)
    force_retranscribe: bool = False


@app.get("/api/v1/srt-languages")
async def list_srt_languages() -> dict[str, Any]:
    return {"languages": SRT_LANGUAGES}


@app.post("/api/v1/templates/{job_id}/generate-srt")
async def api_generate_reel_timeline_srt(job_id: str, body: GenerateReelSRTRequest) -> dict[str, Any]:
    """
    Analyses the full Reel timeline, generates multi-language / Hinglish transcript + exact
    word/sentence-length .SRT, and automatically syncs those cues into After Effects (.AEP),
    Premiere Pro (.XML), DaVinci Resolve (.FCPXML) & CapCut project exports!
    """
    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row or row["status"] != "completed":
        raise HTTPException(status_code=404, detail="Completed Reel Recreate job not found")
    job = _deserialize_job(row)
    bp = job["blueprint"] or {}
    tstate = job["template_state"] or {}
    jdir = _job_dir(job_id)

    src_rel = bp.get("source_relpath") or bp.get("recreated_relpath") or "source.mp4"
    media_path = jdir / src_rel
    if not media_path.exists():
        media_path = jdir / "recreated.mp4"

    loop = asyncio.get_running_loop()
    res = await loop.run_in_executor(
        None,
        lambda: generate_reel_timeline_srt(
            jdir,
            media_path,
            language=body.language,
            mode=body.mode,
            words_per_cue=body.words_per_cue,
            max_chars=body.max_chars,
            max_lines=body.max_lines,
            audio_source=body.audio_source,
            uppercase=body.uppercase,
            custom_transcript=body.custom_transcript,
            force_retranscribe=body.force_retranscribe,
        ),
    )

    # Sync generated timeline SRT cues straight into blueprint & template_state so AE/Pr/Resolve exports use them!
    bp["captions"] = res["cues"]
    bp["captions_srt_relpath"] = res["srt_relpath"]
    bp["transcript_relpath"] = res["transcript_relpath"]
    bp["full_transcript"] = res["full_transcript"]
    tstate.setdefault("editorial", {})["captions"] = res["cues"]
    tstate["srt_settings"] = {
        "language": body.language,
        "mode": body.mode,
        "words_per_cue": res["words_per_cue"],
        "max_chars": res["max_chars"],
        "max_lines": res["max_lines"],
        "audio_source": body.audio_source,
        "uppercase": body.uppercase,
    }
    await db.update_job_progress(job_id, blueprint=bp, template_state=tstate)

    return {
        "job_id": job_id,
        "srt_url": f"/api/v1/jobs/{job_id}/files/{res['srt_relpath']}",
        "transcript_url": f"/api/v1/jobs/{job_id}/files/{res['transcript_relpath']}",
        **res,
    }


@app.post("/api/v1/templates/{job_id}/launch/after-effects")
async def launch_after_effects_directly(job_id: str, launch_now: bool = Query(default=True)) -> dict[str, Any]:
    """Directly launches locally installed Adobe After Effects 2024 to build & save genuine native .AEP project!"""
    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row or row["status"] != "completed":
        raise HTTPException(status_code=404, detail="Completed job not found")
    job = _deserialize_job(row)
    return prepare_and_launch_after_effects_for_job(
        _job_dir(job_id), job["blueprint"], job["template_state"], launch_now=launch_now
    )


@app.get("/api/v1/templates/{job_id}/aep-status")
async def get_aep_status(job_id: str) -> dict[str, Any]:
    return check_aep_status(job_id)


@app.post("/api/v1/templates/{job_id}/open-ae-folder")
async def api_open_ae_folder(job_id: str) -> dict[str, Any]:
    return open_project_folder_in_explorer(job_id)


@app.get("/api/v1/templates/{job_id}/aep-download")
async def download_saved_aep(job_id: str) -> FileResponse:
    st = check_aep_status(job_id)
    if not st["aep_exists"]:
        raise HTTPException(status_code=404, detail="AEP not saved yet — wait 3 seconds after After Effects opens or press Ctrl+S inside AE.")
    return FileResponse(st["aep_path"], media_type="application/octet-stream", filename="EDITION_ANKIT_Project.aep")


@app.post("/api/v1/templates/{job_id}/auto-remake/upload")
async def auto_remake_from_upload(
    job_id: str,
    file: UploadFile = File(...),
    auto_render: bool = Query(default=True),
) -> dict[str, Any]:
    """
    Takes ONE full user video, automatically analyses & cuts the best highlight moments
    to fill EVERY cut slot of the Reference Reel template, and optionally starts MP4 rendering!
    """
    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row or row["status"] != "completed":
        raise HTTPException(status_code=404, detail="Completed reference reel job not found")

    job = _deserialize_job(row)
    orig_name = file.filename or "my_footage.mp4"
    ext = Path(orig_name).suffix.lower() or ".mp4"
    if ext not in {".mp4", ".mov", ".webm", ".mkv", ".m4v"}:
        raise HTTPException(status_code=422, detail="Please upload a valid MP4, MOV, WebM, or MKV video.")

    jdir = _job_dir(job_id)
    src_dir = jdir / "user_source"
    src_dir.mkdir(parents=True, exist_ok=True)
    src_path = src_dir / f"full_{uuid.uuid4().hex[:6]}{ext}"

    size_bytes = 0
    max_bytes = CONFIG.max_upload_mb * 1024 * 1024
    with src_path.open("wb") as out:
        while True:
            chunk = await file.read(1024 * 512)
            if not chunk:
                break
            size_bytes += len(chunk)
            if size_bytes > max_bytes:
                out.close()
                src_path.unlink(missing_ok=True)
                raise HTTPException(status_code=413, detail=f"File exceeds {CONFIG.max_upload_mb} MB limit.")
            out.write(chunk)

    loop = asyncio.get_running_loop()
    try:
        result = await loop.run_in_executor(
            orchestrator.executor,
            auto_populate_template_from_video,
            jdir,
            job["blueprint"],
            src_path,
            Path(orig_name).stem[:32] or "My Video",
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Auto-cut failed: {exc}") from exc

    tstate = job["template_state"] or {}
    tstate["slot_media"] = result["slot_media"]
    await db.update_job_progress(job_id, template_state=tstate)

    render_id = None
    if auto_render:
        render_id = f"rnd_{uuid.uuid4().hex[:8]}"
        now = time.time()
        await db.execute_write(
            "INSERT INTO render_tasks (id, job_id, format, status, progress, created_at, updated_at) VALUES (?, ?, 'mp4', 'queued', 0, ?, ?)",
            (render_id, job_id, now, now),
        )
        orchestrator.submit_render(render_id, jdir, job["blueprint"], tstate, "mp4")

    return {
        "job_id": job_id,
        "slots_filled": result["slots_filled"],
        "matches": result["matches"],
        "slot_media": result["slot_media"],
        "render_id": render_id,
    }


@app.post("/api/v1/templates/{job_id}/auto-remake/url")
async def auto_remake_from_url(job_id: str, body: AutoRemakeURLRequest) -> dict[str, Any]:
    """
    Takes the user's OWN Reel/Video URL (Instagram/YouTube/Facebook/TikTok), downloads it,
    automatically detects and cuts the best moments to match every Reference Reel slice,
    and optionally kicks off full MP4 video compilation!
    """
    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row or row["status"] != "completed":
        raise HTTPException(status_code=404, detail="Completed reference reel job not found")

    url = body.url.strip()
    if not (url.startswith("http://") or url.startswith("https://")):
        raise HTTPException(status_code=422, detail="Please enter a valid https:// Reel or Video URL.")

    job = _deserialize_job(row)
    jdir = _job_dir(job_id)
    loop = asyncio.get_running_loop()
    try:
        result = await loop.run_in_executor(
            orchestrator.executor,
            auto_populate_template_from_url,
            jdir,
            job["blueprint"],
            url,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    tstate = job["template_state"] or {}
    tstate["slot_media"] = result["slot_media"]
    await db.update_job_progress(job_id, template_state=tstate)

    render_id = None
    if body.auto_render:
        render_id = f"rnd_{uuid.uuid4().hex[:8]}"
        now = time.time()
        await db.execute_write(
            "INSERT INTO render_tasks (id, job_id, format, status, progress, created_at, updated_at) VALUES (?, ?, 'mp4', 'queued', 0, ?, ?)",
            (render_id, job_id, now, now),
        )
        orchestrator.submit_render(render_id, jdir, job["blueprint"], tstate, "mp4")

    return {
        "job_id": job_id,
        "slots_filled": result["slots_filled"],
        "matches": result["matches"],
        "slot_media": result["slot_media"],
        "render_id": render_id,
    }


@app.patch("/api/v1/templates/{job_id}")
async def update_template_state(job_id: str, body: TemplateUpdateRequest) -> dict[str, Any]:
    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Job not found")
    job = _deserialize_job(row)
    tstate = job["template_state"] or {}
    if body.audio_stem is not None:
        tstate["audio_stem"] = body.audio_stem
    if body.fx_overrides is not None:
        tstate.setdefault("fx_overrides", {}).update(body.fx_overrides)
    if body.color_overrides is not None:
        tstate.setdefault("color_overrides", {}).update(body.color_overrides)
    await db.update_job_progress(job_id, template_state=tstate)
    return {"job_id": job_id, "template_state": tstate}


# ---------- Full Template Video Rendering (MP4 / MOV) ----------

@app.post("/api/v1/templates/{job_id}/render", status_code=202)
async def render_template(job_id: str, body: RenderTemplateRequest) -> dict[str, Any]:
    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row or row["status"] != "completed":
        raise HTTPException(status_code=404, detail="Completed reel analysis required before rendering")

    job = _deserialize_job(row)
    render_id = f"rnd_{uuid.uuid4().hex[:8]}"
    now = time.time()
    await db.execute_write(
        "INSERT INTO render_tasks (id, job_id, format, status, progress, created_at, updated_at) VALUES (?, ?, ?, 'queued', 0, ?, ?)",
        (render_id, job_id, body.format, now, now),
    )
    orchestrator.submit_render(
        render_id=render_id,
        job_dir=_job_dir(job_id),
        blueprint=job["blueprint"],
        template_state=job["template_state"],
        output_format=body.format,
    )
    return {"render_id": render_id, "job_id": job_id, "format": body.format, "status": "queued"}


@app.get("/api/v1/renders/{render_id}")
async def get_render_status(render_id: str) -> dict[str, Any]:
    row = await db.fetch_one("SELECT * FROM render_tasks WHERE id = ?", (render_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Render task not found")
    return row


# ---------- Multi-NLE Editable Project Exporter ----------

@app.get("/api/v1/templates/{job_id}/export/{fmt}")
async def export_nle_project(job_id: str, fmt: str) -> FileResponse:
    row = await db.fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not row or row["status"] != "completed":
        raise HTTPException(status_code=404, detail="Completed job not found")

    job = _deserialize_job(row)
    try:
        out_path, dl_name, media_type = generate_export_artifact(
            _job_dir(job_id),
            job["blueprint"],
            job["template_state"],
            fmt,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    return FileResponse(
        str(out_path),
        media_type=media_type,
        filename=dl_name,
        headers={"Content-Disposition": f'attachment; filename="{dl_name}"'},
    )


# ---------- Frontend Static Delivery ----------

if (FRONTEND_DIR / "css").exists():
    app.mount("/css", StaticFiles(directory=str(FRONTEND_DIR / "css")), name="css")
if (FRONTEND_DIR / "js").exists():
    app.mount("/js", StaticFiles(directory=str(FRONTEND_DIR / "js")), name="js")
if (FRONTEND_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIR / "assets")), name="assets")


@app.get("/")
async def serve_index() -> FileResponse:
    index_path = FRONTEND_DIR / "index.html"
    if not index_path.exists():
        raise HTTPException(status_code=404, detail="index.html not found")
    return FileResponse(str(index_path), headers={"Cache-Control": "no-cache"})
