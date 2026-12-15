"""
Sharded In-Memory LRU + TTL Cache & ETag Engine.
Zero-dependency ultra-low-latency cache with Redis-compatible key semantics.
"""
from __future__ import annotations

import hashlib
import json
import threading
import time
from collections import OrderedDict
from dataclasses import dataclass
from typing import Any


@dataclass(slots=True)
class CacheEntry:
    value: Any
    etag: str
    expires_at: float


class ShardedLRUCache:
    """
    16-shard LRU+TTL cache to minimize lock contention under high concurrency.
    """

    def __init__(self, max_entries: int = 4096, default_ttl: float = 30.0, shards: int = 16) -> None:
        self._shards = max(1, shards)
        self._per_shard_max = max(32, max_entries // self._shards)
        self._default_ttl = default_ttl
        self._stores: list[OrderedDict[str, CacheEntry]] = [OrderedDict() for _ in range(self._shards)]
        self._locks: list[threading.Lock] = [threading.Lock() for _ in range(self._shards)]

        self._hits = 0
        self._misses = 0
        self._evictions = 0

    def _shard_index(self, key: str) -> int:
        return hash(key) % self._shards

    @staticmethod
    def compute_etag(payload: Any) -> str:
        raw = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
        digest = hashlib.sha256(raw).hexdigest()[:16]
        return f'W/"{digest}"'

    def get(self, key: str) -> CacheEntry | None:
        idx = self._shard_index(key)
        now = time.monotonic()
        with self._locks[idx]:
            store = self._stores[idx]
            entry = store.get(key)
            if entry is None:
                self._misses += 1
                return None
            if entry.expires_at < now:
                store.pop(key, None)
                self._misses += 1
                return None
            store.move_to_end(key)
            self._hits += 1
            return entry

    def set(self, key: str, value: Any, ttl: float | None = None) -> CacheEntry:
        idx = self._shard_index(key)
        ttl_val = self._default_ttl if ttl is None else ttl
        entry = CacheEntry(
            value=value,
            etag=self.compute_etag(value),
            expires_at=time.monotonic() + ttl_val,
        )
        with self._locks[idx]:
            store = self._stores[idx]
            store[key] = entry
            store.move_to_end(key)
            while len(store) > self._per_shard_max:
                store.popitem(last=False)
                self._evictions += 1
        return entry

    def invalidate_prefix(self, prefix: str) -> int:
        removed = 0
        for idx in range(self._shards):
            with self._locks[idx]:
                store = self._stores[idx]
                keys = [k for k in store if k.startswith(prefix)]
                for k in keys:
                    store.pop(k, None)
                    removed += 1
        return removed

    def stats(self) -> dict[str, Any]:
        total_items = sum(len(s) for s in self._stores)
        total_lookups = self._hits + self._misses
        hit_ratio = (self._hits / total_lookups * 100.0) if total_lookups else 100.0
        return {
            "entries": total_items,
            "hits": self._hits,
            "misses": self._misses,
            "evictions": self._evictions,
            "hit_ratio_pct": round(hit_ratio, 2),
        }
