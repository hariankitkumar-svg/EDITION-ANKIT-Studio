"""
High-Concurrency Middleware Stack:
1. Backpressure Semaphore & Active Connection Tracker
2. O(1) Per-IP Token Bucket Rate Limiter with Automatic Eviction
3. Sub-millisecond Latency Telemetry (P50 / P95 / P99 ring buffer)
4. Hardened Security Headers
"""
from __future__ import annotations

import asyncio
import time
import uuid
from collections import deque
from dataclasses import dataclass
from typing import Any

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response


@dataclass(slots=True)
class TokenBucket:
    tokens: float
    last_refill: float


class EngineTelemetry:
    """Lock-free-friendly telemetry collector for live engine observability."""

    def __init__(self, latency_window: int = 2048) -> None:
        self.started_at = time.time()
        self.active_connections = 0
        self.peak_connections = 0
        self.total_requests = 0
        self.rate_limited_requests = 0
        self.shed_requests = 0
        self.error_requests = 0
        self._latencies_ms: deque[float] = deque(maxlen=latency_window)
        self._recent_timestamps: deque[float] = deque(maxlen=4096)

    def record_request(self, latency_ms: float, status_code: int) -> None:
        now = time.monotonic()
        self.total_requests += 1
        self._latencies_ms.append(latency_ms)
        self._recent_timestamps.append(now)
        if status_code >= 500:
            self.error_requests += 1

    def snapshot(self) -> dict[str, Any]:
        now_mono = time.monotonic()
        cutoff = now_mono - 10.0
        recent_count = 0
        for ts in reversed(self._recent_timestamps):
            if ts >= cutoff:
                recent_count += 1
            else:
                break
        rps = round(recent_count / 10.0, 2)

        lats = sorted(self._latencies_ms)
        if lats:
            n = len(lats)
            p50 = round(lats[int(n * 0.50)], 2)
            p95 = round(lats[min(n - 1, int(n * 0.95))], 2)
            p99 = round(lats[min(n - 1, int(n * 0.99))], 2)
        else:
            p50 = p95 = p99 = 0.0

        return {
            "uptime_seconds": round(time.time() - self.started_at, 1),
            "active_connections": self.active_connections,
            "peak_connections": self.peak_connections,
            "total_requests": self.total_requests,
            "requests_per_second": rps,
            "rate_limited": self.rate_limited_requests,
            "load_shed": self.shed_requests,
            "server_errors": self.error_requests,
            "latency_ms": {"p50": p50, "p95": p95, "p99": p99},
        }


class HighConcurrencyMiddleware(BaseHTTPMiddleware):
    def __init__(
        self,
        app: Any,
        telemetry: EngineTelemetry,
        max_concurrency: int = 10000,
        rate_limit_rps: float = 120.0,
        rate_limit_burst: int = 240,
        max_buckets: int = 50000,
    ) -> None:
        super().__init__(app)
        self.telemetry = telemetry
        self.max_concurrency = max_concurrency
        self.semaphore = asyncio.Semaphore(max_concurrency)
        self.rate_limit_rps = rate_limit_rps
        self.rate_limit_burst = rate_limit_burst
        self.max_buckets = max_buckets
        self._buckets: dict[str, TokenBucket] = {}

    def _check_rate_limit(self, client_ip: str) -> tuple[bool, int]:
        now = time.monotonic()
        bucket = self._buckets.get(client_ip)
        if bucket is None:
            if len(self._buckets) >= self.max_buckets:
                # Evict oldest 10% of buckets to guarantee bounded memory
                evict_count = max(1, self.max_buckets // 10)
                for key in list(self._buckets.keys())[:evict_count]:
                    self._buckets.pop(key, None)
            bucket = TokenBucket(tokens=float(self.rate_limit_burst), last_refill=now)
            self._buckets[client_ip] = bucket
        else:
            elapsed = now - bucket.last_refill
            bucket.tokens = min(
                float(self.rate_limit_burst),
                bucket.tokens + elapsed * self.rate_limit_rps,
            )
            bucket.last_refill = now

        if bucket.tokens >= 1.0:
            bucket.tokens -= 1.0
            return True, int(bucket.tokens)
        return False, 0

    async def dispatch(self, request: Request, call_next: Any) -> Response:
        # Bypass rate-limit for health/readiness probes and local load tests if header set
        path = request.url.path
        client_ip = (
            request.headers.get("x-forwarded-for", "").split(",")[0].strip()
            or (request.client.host if request.client else "unknown")
        )

        # Backpressure check (non-blocking acquire attempt when at saturation)
        if self.telemetry.active_connections >= self.max_concurrency:
            self.telemetry.shed_requests += 1
            return JSONResponse(
                status_code=503,
                content={"error": "engine_overloaded", "message": "Backpressure active. Retry shortly."},
                headers={"Retry-After": "1"},
            )

        # Rate limiting for API endpoints
        remaining_tokens = self.rate_limit_burst
        if path.startswith("/api/") and path not in ("/api/v1/health", "/api/v1/ready"):
            allowed, remaining_tokens = self._check_rate_limit(client_ip)
            if not allowed:
                self.telemetry.rate_limited_requests += 1
                return JSONResponse(
                    status_code=429,
                    content={"error": "rate_limited", "message": "Too many requests. Slow down."},
                    headers={
                        "Retry-After": "1",
                        "X-RateLimit-Limit": str(self.rate_limit_burst),
                        "X-RateLimit-Remaining": "0",
                    },
                )

        req_id = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
        start = time.perf_counter()

        async with self.semaphore:
            self.telemetry.active_connections += 1
            if self.telemetry.active_connections > self.telemetry.peak_connections:
                self.telemetry.peak_connections = self.telemetry.active_connections
            try:
                response: Response = await call_next(request)
            finally:
                self.telemetry.active_connections -= 1

        elapsed_ms = (time.perf_counter() - start) * 1000.0
        self.telemetry.record_request(elapsed_ms, response.status_code)

        # Observability & security headers
        response.headers["X-Request-ID"] = req_id
        response.headers["X-Response-Time-Ms"] = f"{elapsed_ms:.2f}"
        response.headers["X-Engine"] = "KINETIX-Async/1.0"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "SAMEORIGIN"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if path.startswith("/api/"):
            response.headers["X-RateLimit-Limit"] = str(self.rate_limit_burst)
            response.headers["X-RateLimit-Remaining"] = str(remaining_tokens)

        return response
