"""
KINETIX v2 — Reel-to-Template Studio & High-Concurrency Engine Configuration.
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
DATA_DIR = BASE_DIR / "data"
JOBS_DIR = DATA_DIR / "jobs"


@dataclass(frozen=True)
class EngineConfig:
    app_name: str = "EDITION ANKIT Studio Engine"
    version: str = "3.0.0"
    host: str = os.getenv("KINETIX_HOST", "127.0.0.1")
    port: int = int(os.getenv("KINETIX_PORT", "8000"))
    workers: int = int(os.getenv("KINETIX_WORKERS", str(max(2, (os.cpu_count() or 2)))))
    max_concurrent_requests: int = int(os.getenv("KINETIX_MAX_CONCURRENCY", "10000"))
    max_media_workers: int = int(os.getenv("KINETIX_MEDIA_WORKERS", str(max(2, min(6, os.cpu_count() or 2)))))
    rate_limit_rps: float = float(os.getenv("KINETIX_RATE_LIMIT_RPS", "150.0"))
    rate_limit_burst: int = int(os.getenv("KINETIX_RATE_LIMIT_BURST", "300"))
    cache_max_entries: int = int(os.getenv("KINETIX_CACHE_MAX_ENTRIES", "4096"))
    cache_default_ttl: float = float(os.getenv("KINETIX_CACHE_TTL", "60.0"))
    db_path: Path = Path(os.getenv("KINETIX_DB_PATH", str(DATA_DIR / "kinetix_v2.db")))
    jobs_dir: Path = Path(os.getenv("KINETIX_JOBS_DIR", str(JOBS_DIR)))
    db_pool_size: int = int(os.getenv("KINETIX_DB_POOL_SIZE", "16"))
    max_upload_mb: int = int(os.getenv("KINETIX_MAX_UPLOAD_MB", "150"))
    gzip_min_bytes: int = 500


CONFIG = EngineConfig()
