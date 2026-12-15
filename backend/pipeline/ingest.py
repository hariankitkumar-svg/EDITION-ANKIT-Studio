"""
Multi-platform Reel & Short Ingestion Engine.
Supports Instagram Reels, YouTube Shorts, Facebook Reels, TikTok via yt-dlp
with canonical URL hashing (for 10,000-user deduplication) and direct MP4 upload.
"""
from __future__ import annotations

import hashlib
import re
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from backend.pipeline.ffmpeg_utils import get_ffmpeg_exe, run_ffmpeg

TRACKING_PARAMS = {
    "igsh",
    "igshid",
    "si",
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "fbclid",
    "feature",
    "pp",
    "t",
}


SUPPORTED_VIDEO_EXTS = {".mp4", ".mov", ".webm", ".mkv", ".m4v", ".avi"}
MAX_DIRECT_DOWNLOAD_BYTES = 300 * 1024 * 1024  # 300 MB safety cap


def detect_platform(url: str) -> str:
    host = (urlparse(url).hostname or "").lower()
    if "instagram.com" in host or "instagr.am" in host:
        return "instagram"
    if "youtube.com" in host or "youtu.be" in host:
        return "youtube"
    if "facebook.com" in host or "fb.watch" in host or "fb.com" in host:
        return "facebook"
    if "tiktok.com" in host:
        return "tiktok"
    path_lower = (urlparse(url).path or "").lower()
    if any(path_lower.endswith(ext) for ext in SUPPORTED_VIDEO_EXTS):
        return "direct_video"
    return "web"


def validate_video_url(url: str) -> tuple[bool, str]:
    """Validates a Reel or direct video URL before attempting download."""
    cleaned = (url or "").strip()
    if not cleaned:
        return False, "Please paste an Instagram Reel URL, a direct video URL, or upload a video file."
    parsed = urlparse(cleaned)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return False, "Invalid URL format. URLs must start with https:// or http://."
    host = (parsed.hostname or "").lower()
    if "instagram.com" in host or "instagr.am" in host:
        path = parsed.path or ""
        if not any(seg in path for seg in ("/reel/", "/reels/", "/p/", "/tv/")):
            return (
                False,
                "Invalid Instagram URL. Please paste a direct Instagram Reel link "
                "(for example: https://www.instagram.com/reel/...) or upload the video file manually.",
            )
    return True, ""


def _try_direct_video_download(url: str, job_dir: Path) -> dict[str, Any] | None:
    """Downloads a direct MP4/MOV/WebM URL cleanly without invoking yt-dlp."""
    import urllib.request
    import urllib.error

    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            )
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            ctype = (resp.headers.get("Content-Type") or "").lower()
            clen = int(resp.headers.get("Content-Length") or 0)
            if clen and clen > MAX_DIRECT_DOWNLOAD_BYTES:
                raise RuntimeError(
                    "The remote video exceeds the 300 MB direct-download limit. "
                    "Please compress or upload a smaller video file."
                )
            path_ext = Path(urlparse(url).path).suffix.lower()
            is_video_ct = ctype.startswith("video/") or ctype == "application/octet-stream"
            if not is_video_ct and path_ext not in SUPPORTED_VIDEO_EXTS:
                return None

            ext = path_ext if path_ext in SUPPORTED_VIDEO_EXTS else ".mp4"
            raw_file = job_dir / f"source_raw{ext}"
            total = 0
            with raw_file.open("wb") as out:
                while True:
                    chunk = resp.read(256 * 1024)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > MAX_DIRECT_DOWNLOAD_BYTES:
                        out.close()
                        raw_file.unlink(missing_ok=True)
                        raise RuntimeError("The remote video exceeded 300 MB during download.")
                    out.write(chunk)
            if total < 4096:
                raw_file.unlink(missing_ok=True)
                return None

            target_mp4 = job_dir / "source.mp4"
            if ext == ".mp4":
                raw_file.replace(target_mp4)
            else:
                run_ffmpeg(["-i", str(raw_file), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac", str(target_mp4)])
                raw_file.unlink(missing_ok=True)

            stem = Path(urlparse(url).path).stem or "Direct Video"
            return {
                "video_path": target_mp4,
                "title": re.sub(r"[_-]+", " ", stem).strip()[:84] or "Direct Video",
                "platform": "direct_video",
                "uploader": urlparse(url).hostname or "",
            }
    except RuntimeError:
        raise
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            raise RuntimeError(
                "This video URL is private or access-restricted (HTTP 401/403). "
                "Please download the video to your device and upload it manually."
            ) from exc
        if exc.code == 404:
            raise RuntimeError("Video URL not found (HTTP 404). Please check the link or upload the video manually.") from exc
        return None
    except Exception:
        return None


def canonicalize_url(url: str) -> str:
    cleaned = url.strip()
    parsed = urlparse(cleaned)
    query_pairs = [
        (k, v)
        for k, v in parse_qsl(parsed.query, keep_blank_values=False)
        if k.lower() not in TRACKING_PARAMS
    ]
    path = parsed.path.rstrip("/")
    return urlunparse((parsed.scheme or "https", parsed.netloc.lower(), path, "", urlencode(query_pairs), ""))


def canonical_url_hash(url: str) -> str:
    return hashlib.sha256(canonicalize_url(url).encode("utf-8")).hexdigest()[:20]


def download_reel_url(url: str, job_dir: Path) -> dict[str, Any]:
    """Downloads a reel/short from Instagram, YouTube, Facebook, TikTok, or direct video URL."""
    import yt_dlp  # type: ignore

    ok, err_msg = validate_video_url(url)
    if not ok:
        raise RuntimeError(err_msg)

    job_dir.mkdir(parents=True, exist_ok=True)
    platform = detect_platform(url)

    # Fast path for direct video URLs (.mp4, .mov, .webm, etc.)
    if platform == "direct_video":
        direct_res = _try_direct_video_download(url, job_dir)
        if direct_res is not None:
            return direct_res

    ffmpeg_path = get_ffmpeg_exe()
    out_template = str(job_dir / "source_raw.%(ext)s")

    ydl_opts: dict[str, Any] = {
        "outtmpl": out_template,
        "format": "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[height<=1080][ext=mp4]/best",
        "merge_output_format": "mp4",
        "ffmpeg_location": ffmpeg_path,
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "socket_timeout": 25,
        "retries": 2,
        "http_headers": {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            )
        },
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
    except Exception as exc:
        msg = str(exc)
        low = msg.lower()
        if platform == "instagram" and any(
            k in low for k in ("login", "private", "sign in", "cookies", "rate-limit", "429", "403", "empty media", "not available")
        ):
            raise RuntimeError(
                "This Instagram Reel is private, login-restricted, or temporarily rate-limited by Instagram. "
                "Please upload the Reel video manually using the Upload Video option."
            ) from exc
        if any(k in low for k in ("login", "private", "sign in", "cookies", "429", "403")):
            raise RuntimeError(
                f"{platform.title()} restricted anonymous access to this video. "
                "Please upload the video file manually from your device."
            ) from exc
        if any(k in low for k in ("unsupported url", "no video formats", "unable to extract")):
            # Try direct video fallback once if platform was generic web
            if platform == "web":
                direct_res = _try_direct_video_download(url, job_dir)
                if direct_res is not None:
                    return direct_res
            raise RuntimeError(
                "Unsupported video URL or no downloadable video stream was found. "
                "Please paste a valid Instagram Reel / direct MP4 URL, or upload the video file directly."
            ) from exc
        if any(k in low for k in ("timed out", "connection", "getaddrinfo", "network")):
            raise RuntimeError(
                "Network error while downloading the video. Please check your connection and try again, or upload the video manually."
            ) from exc
        raise RuntimeError(f"Video download failed from {platform.title()}: {msg[:220]}") from exc

    # Locate downloaded file and normalize to source.mp4
    candidates = sorted(job_dir.glob("source_raw.*"), key=lambda p: p.stat().st_size, reverse=True)
    if not candidates:
        raise RuntimeError("yt-dlp finished but produced no video file.")

    raw_file = candidates[0]
    target_mp4 = job_dir / "source.mp4"
    if raw_file.suffix.lower() == ".mp4":
        raw_file.replace(target_mp4)
    else:
        run_ffmpeg(["-i", str(raw_file), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac", str(target_mp4)])
        raw_file.unlink(missing_ok=True)

    raw_title = (info.get("title") or info.get("description") or f"{platform.title()} Reel") if isinstance(info, dict) else "Reel"
    clean_title = re.sub(r"\s+", " ", str(raw_title)).strip()[:84] or "Untitled Reel"
    uploader = str(info.get("uploader") or info.get("channel") or "") if isinstance(info, dict) else ""

    return {
        "video_path": target_mp4,
        "title": clean_title,
        "platform": platform,
        "uploader": uploader,
    }
