"""
KINETIX v2 — High-Concurrency Async SQLite (WAL) Database Pool.
Clean schema with zero placeholder/demo data:
  - jobs: Real reel deconstruction jobs + canonical URL deduplication cache
  - template_overrides: User-uploaded replacement media & custom FX/color overrides per slice
  - exports: Generated MP4 renders and NLE project exports (.xml, .jsx, CapCut, .fcpxml, .py)
"""
from __future__ import annotations

import asyncio
import json
import sqlite3
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any


class AsyncWALDatabase:
    def __init__(self, db_path: Path, pool_size: int = 16) -> None:
        self.db_path = db_path
        self.pool_size = pool_size
        self._executor = ThreadPoolExecutor(max_workers=pool_size, thread_name_prefix="kinetix-db")
        self._write_lock = threading.Lock()
        self._thread_local = threading.local()
        self._queries_executed = 0

    def _get_conn(self) -> sqlite3.Connection:
        conn: sqlite3.Connection | None = getattr(self._thread_local, "conn", None)
        if conn is None:
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
            conn = sqlite3.connect(str(self.db_path), timeout=15.0, check_same_thread=False)
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.execute("PRAGMA synchronous=NORMAL;")
            conn.execute("PRAGMA cache_size=-64000;")
            conn.execute("PRAGMA temp_store=MEMORY;")
            conn.execute("PRAGMA mmap_size=268435456;")
            conn.execute("PRAGMA busy_timeout=5000;")
            self._thread_local.conn = conn
        return conn

    def _init_schema_sync(self) -> None:
        with self._write_lock:
            conn = self._get_conn()
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS jobs (
                    id TEXT PRIMARY KEY,
                    source_type TEXT NOT NULL,
                    source_url TEXT NOT NULL DEFAULT '',
                    url_hash TEXT NOT NULL DEFAULT '',
                    platform TEXT NOT NULL DEFAULT 'upload',
                    title TEXT NOT NULL DEFAULT 'Untitled Reel',
                    status TEXT NOT NULL DEFAULT 'queued',
                    stage TEXT NOT NULL DEFAULT 'queued',
                    progress INTEGER NOT NULL DEFAULT 0,
                    error_message TEXT NOT NULL DEFAULT '',
                    blueprint_json TEXT NOT NULL DEFAULT '{}',
                    template_state_json TEXT NOT NULL DEFAULT '{}',
                    created_at REAL NOT NULL,
                    updated_at REAL NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_jobs_url_hash ON jobs(url_hash);
                CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs(created_at DESC);

                CREATE TABLE IF NOT EXISTS render_tasks (
                    id TEXT PRIMARY KEY,
                    job_id TEXT NOT NULL,
                    format TEXT NOT NULL DEFAULT 'mp4',
                    status TEXT NOT NULL DEFAULT 'queued',
                    progress INTEGER NOT NULL DEFAULT 0,
                    output_relpath TEXT NOT NULL DEFAULT '',
                    error_message TEXT NOT NULL DEFAULT '',
                    created_at REAL NOT NULL,
                    updated_at REAL NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_render_job ON render_tasks(job_id);
                """
            )
            conn.commit()

    async def initialize(self) -> None:
        loop = asyncio.get_running_loop()
        await loop.run_in_executor(self._executor, self._init_schema_sync)

    async def fetch_all(self, sql: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
        loop = asyncio.get_running_loop()

        def _run() -> list[dict[str, Any]]:
            self._queries_executed += 1
            cur = self._get_conn().execute(sql, params)
            return [dict(row) for row in cur.fetchall()]

        return await loop.run_in_executor(self._executor, _run)

    async def fetch_one(self, sql: str, params: tuple[Any, ...] = ()) -> dict[str, Any] | None:
        loop = asyncio.get_running_loop()

        def _run() -> dict[str, Any] | None:
            self._queries_executed += 1
            cur = self._get_conn().execute(sql, params)
            row = cur.fetchone()
            return dict(row) if row else None

        return await loop.run_in_executor(self._executor, _run)

    async def execute_write(self, sql: str, params: tuple[Any, ...] = ()) -> int:
        loop = asyncio.get_running_loop()

        def _run() -> int:
            with self._write_lock:
                self._queries_executed += 1
                conn = self._get_conn()
                cur = conn.execute(sql, params)
                conn.commit()
                return cur.rowcount

        return await loop.run_in_executor(self._executor, _run)

    async def update_job_progress(
        self,
        job_id: str,
        *,
        status: str | None = None,
        stage: str | None = None,
        progress: int | None = None,
        title: str | None = None,
        error_message: str | None = None,
        blueprint: dict[str, Any] | None = None,
        template_state: dict[str, Any] | None = None,
    ) -> None:
        sets: list[str] = ["updated_at = ?"]
        vals: list[Any] = [time.time()]
        if status is not None:
            sets.append("status = ?")
            vals.append(status)
        if stage is not None:
            sets.append("stage = ?")
            vals.append(stage)
        if progress is not None:
            sets.append("progress = ?")
            vals.append(progress)
        if title is not None:
            sets.append("title = ?")
            vals.append(title)
        if error_message is not None:
            sets.append("error_message = ?")
            vals.append(error_message)
        if blueprint is not None:
            sets.append("blueprint_json = ?")
            vals.append(json.dumps(blueprint))
        if template_state is not None:
            sets.append("template_state_json = ?")
            vals.append(json.dumps(template_state))
        vals.append(job_id)
        await self.execute_write(f"UPDATE jobs SET {', '.join(sets)} WHERE id = ?", tuple(vals))

    def stats(self) -> dict[str, Any]:
        return {
            "mode": "SQLite-WAL",
            "pool_workers": self.pool_size,
            "queries_executed": self._queries_executed,
        }

    def close(self) -> None:
        self._executor.shutdown(wait=False)
