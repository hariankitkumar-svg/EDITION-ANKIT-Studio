"""
EDITION ANKIT — Universal Multi-Platform Music & Song Finder + 1-Click Spotify & HQ Multi-Format Downloader.
Supports:
  - Spotify Track, Album & Playlist URLs (open.spotify.com/track|album|playlist/...) -> 1-click HQ 320k MP3 / FLAC / WAV / M4A!
  - YouTube Music & SoundCloud live search + direct links
  - Preserves the EXACT original song title as the downloaded filename (never 'edition_ankit_song')!
"""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Callable

from backend.tools.pro_downloader import (
    _SPOTIFY_RE,
    clean_platform_filename,
    execute_media_download,
    extract_spotify_public_metadata,
)


def search_songs_multiplatform(query: str, limit: int = 8) -> dict[str, Any]:
    """Live multi-platform song search across Spotify Links, YouTube Music & SoundCloud."""
    import yt_dlp  # type: ignore

    q = query.strip()
    if not q:
        raise ValueError("Type any song name, artist, or paste a Spotify / YouTube / SoundCloud link.")

    # 1. Direct Spotify Track / Album / Playlist URL -> instant track list!
    if _SPOTIFY_RE.search(q):
        sp = extract_spotify_public_metadata(q)
        return {
            "query": q,
            "is_spotify": True,
            "spotify_kind": sp["spotify_kind"],
            "playlist_title": sp["title"],
            "count": len(sp["tracks"]),
            "items": sp["tracks"],
        }

    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "extract_flat": True,
        "skip_download": True,
        "socket_timeout": 18,
    }

    results: list[dict[str, Any]] = []
    seen_titles: set[str] = set()

    # 2. Other direct URL (YouTube / SoundCloud / Instagram audio)
    if q.startswith("http://") or q.startswith("https://"):
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(q, download=False)
            entries = info.get("entries") if isinstance(info, dict) and info.get("entries") else [info]
            for e in entries[: max(limit, 25)]:
                if not isinstance(e, dict):
                    continue
                results.append(_format_entry(e, "Direct Link"))
        return {"query": q, "count": len(results), "items": results}

    # 3. YouTube Music / Official High-Bitrate Audio search
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        try:
            yt_info = ydl.extract_info(f"ytsearch{limit}:{q} official audio", download=False)
            for e in (yt_info.get("entries") or []):
                if not isinstance(e, dict):
                    continue
                item = _format_entry(e, "YouTube Music")
                key = re.sub(r"\W+", "", item["title"].lower())[:28]
                if key not in seen_titles and item["url"]:
                    seen_titles.add(key)
                    results.append(item)
        except Exception:
            pass

        # 4. SoundCloud search for remixes / phonk / indie / lofi tracks
        try:
            sc_info = ydl.extract_info(f"scsearch4:{q}", download=False)
            for e in (sc_info.get("entries") or []):
                if not isinstance(e, dict):
                    continue
                item = _format_entry(e, "SoundCloud")
                key = re.sub(r"\W+", "", item["title"].lower())[:28]
                if key not in seen_titles and item["url"]:
                    seen_titles.add(key)
                    results.append(item)
        except Exception:
            pass

    return {"query": q, "count": len(results), "items": results[: limit + 4]}


def _format_entry(e: dict[str, Any], source_label: str) -> dict[str, Any]:
    url = str(e.get("webpage_url") or e.get("url") or "")
    if url and not url.startswith("http") and e.get("id"):
        url = f"https://www.youtube.com/watch?v={e['id']}"
    dur = int(e.get("duration") or 0)
    mm, ss = divmod(dur, 60)
    thumb = ""
    if e.get("thumbnail"):
        thumb = str(e["thumbnail"])
    elif isinstance(e.get("thumbnails"), list) and e["thumbnails"]:
        thumb = str(e["thumbnails"][-1].get("url", ""))
    elif e.get("id") and "youtube" in url:
        thumb = f"https://i.ytimg.com/vi/{e['id']}/hqdefault.jpg"

    return {
        "id": str(e.get("id") or ""),
        "title": str(e.get("title") or "Untitled Track")[:100],
        "artist": str(e.get("uploader") or e.get("channel") or source_label)[:60],
        "duration_sec": dur,
        "duration_str": f"{mm}:{ss:02d}" if dur > 0 else "HQ Audio",
        "source": source_label,
        "thumbnail": thumb,
        "url": url,
    }


def download_song_hq(
    url: str,
    work_dir: Path,
    *,
    fmt: str = "mp3",
    title_hint: str = "",
    progress_cb: Callable[[dict[str, Any]], None] | None = None,
) -> dict[str, Any]:
    """Downloads highest-quality audio/video stream (including Spotify links/tracks) with original title filename."""
    target_fmt = fmt.lower().strip()
    qid_map = {
        "mp3": "mp3_320",
        "mp3_320": "mp3_320",
        "mp3_192": "mp3_192",
        "wav": "wav",
        "flac": "flac",
        "m4a": "m4a",
        "mp4": "video_1080",
        "mp4_4k": "video_2160",
    }
    qid = qid_map.get(target_fmt, "mp3_320")
    res = execute_media_download(
        url,
        work_dir,
        quality_id=qid,
        preferred_title=title_hint,
        progress_cb=progress_cb,
    )
    return {
        "title": res["title"],
        "format": Path(res["output_relpath"]).suffix.lstrip(".").upper(),
        "bitrate": res["quality_label"],
        "size_mb": res["size_mb"],
        "output_relpath": res["output_relpath"],
        "download_name": res["download_name"],
        "kind": res["kind"],
    }
