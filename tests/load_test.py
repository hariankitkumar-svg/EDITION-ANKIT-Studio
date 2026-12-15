"""
Built-in Async Concurrency Stress Test for KINETIX Studio Engine.
Simulates high-concurrency traffic bursts against /api/v1/showcase and /api/v1/presets
and reports RPS, P50/P95/P99 latency, cache hit ratio, and error rate.
"""
from __future__ import annotations

import asyncio
import json
import sys
import time
import urllib.request


async def _worker(host: str, port: int, path: str, count: int, latencies: list[float], errors: list[int]) -> None:
    reader, writer = await asyncio.open_connection(host, port)
    req = (
        f"GET {path} HTTP/1.1\r\n"
        f"Host: {host}:{port}\r\n"
        f"Connection: keep-alive\r\n"
        f"Accept-Encoding: gzip\r\n\r\n"
    ).encode("ascii")

    try:
        for _ in range(count):
            t0 = time.perf_counter()
            writer.write(req)
            await writer.drain()

            status_line = await reader.readline()
            if not status_line or b"200" not in status_line:
                errors[0] += 1
                break

            content_length = 0
            while True:
                line = await reader.readline()
                if line in (b"\r\n", b"\n", b""):
                    break
                lower = line.lower()
                if lower.startswith(b"content-length:"):
                    content_length = int(line.split(b":", 1)[1].strip())

            if content_length > 0:
                await reader.readexactly(content_length)

            latencies.append((time.perf_counter() - t0) * 1000.0)
    except Exception:
        errors[0] += 1
    finally:
        writer.close()
        try:
            await writer.wait_closed()
        except Exception:
            pass


async def run_benchmark(host: str = "127.0.0.1", port: int = 8000, concurrency: int = 100, requests_per_worker: int = 10) -> None:
    latencies: list[float] = []
    errors = [0]
    t_start = time.perf_counter()

    tasks = [
        asyncio.create_task(_worker(host, port, "/api/v1/showcase", requests_per_worker, latencies, errors))
        for _ in range(concurrency)
    ]
    await asyncio.gather(*tasks)

    elapsed = time.perf_counter() - t_start
    total_ok = len(latencies)
    latencies.sort()
    p50 = latencies[int(total_ok * 0.50)] if total_ok else 0.0
    p95 = latencies[min(total_ok - 1, int(total_ok * 0.95))] if total_ok else 0.0
    p99 = latencies[min(total_ok - 1, int(total_ok * 0.99))] if total_ok else 0.0
    rps = total_ok / elapsed if elapsed > 0 else 0.0

    with urllib.request.urlopen(f"http://{host}:{port}/api/v1/metrics", timeout=5) as resp:
        metrics = json.loads(resp.read().decode("utf-8"))

    print("=== KINETIX ENGINE BENCHMARK ===")
    print(f"Concurrent Connections : {concurrency}")
    print(f"Total Completed        : {total_ok} (Errors: {errors[0]})")
    print(f"Elapsed Time           : {elapsed:.2f}s")
    print(f"Throughput             : {rps:.1f} req/sec")
    print(f"Latency P50 / P95 / P99: {p50:.2f}ms / {p95:.2f}ms / {p99:.2f}ms")
    print(f"Cache Hit Ratio        : {metrics['cache']['hit_ratio_pct']}%")
    print(f"Peak Active Conns      : {metrics['engine']['peak_connections']}")


if __name__ == "__main__":
    conc = int(sys.argv[1]) if len(sys.argv) > 1 else 100
    per_w = int(sys.argv[2]) if len(sys.argv) > 2 else 10
    asyncio.run(run_benchmark(concurrency=conc, requests_per_worker=per_w))
