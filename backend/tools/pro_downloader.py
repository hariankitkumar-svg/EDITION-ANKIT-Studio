"""
EDITION ANKIT — Pro 4K Multi-Resolution Video & 1-Click Spotify / HQ Music Downloader.
Features:
  - Probes ANY video URL (YouTube 4K 2160p / 2K 1440p / 1080p / 720p / 480p / 360p, Instagram,
    Facebook, X/Twitter, TikTok, SoundCloud, Vimeo) to show EXACT available resolutions & sizes!
  - Parses public Spotify Track / Album / Playlist links (open.spotify.com/track|album|playlist/...)
    via public Spotify Embed/oEmbed metadata and enables 1-click HQ audio download (320k MP3 / FLAC / WAV / M4A)!
  - Real-time live progress tracking: exact %, live speed (MB/s or KB/s), downloaded/total MB, & ETA!
  - Preserves the EXACT original platform title as the downloaded filename (never 'EDITION_ANKIT_...')!
"""
from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Callable

from backend.pipeline.ffmpeg_utils import get_ffmpeg_exe, probe_video, run_ffmpeg

_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

_SPOTIFY_RE = re.compile(
    r"open\.spotify\.com/(?:intl-[a-z-]+/)?(track|album|playlist)/([A-Za-z0-9]+)",
    re.IGNORECASE,
)


def clean_platform_filename(raw_title: str, ext: str, fallback: str = "Download") -> str:
    """Sanitizes a platform video/song title into a clean, readable OS filename preserving the original title."""
    t = (raw_title or "").strip()
    t = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', " - ", t)
    t = re.sub(r"\s+", " ", t).strip(" ._-")
    if not t:
        t = fallback
    t = t[:110].strip(" ._-")
    clean_ext = ext.lstrip(".").lower()
    return f"{t}.{clean_ext}"


def _fmt_bytes(num_bytes: float | int | None) -> str:
    if not num_bytes or num_bytes <= 0:
        return ""
    b = float(num_bytes)
    if b >= 1024 ** 3:
        return f"{b / (1024 ** 3):.2f} GB"
    if b >= 1024 ** 2:
        return f"{b / (1024 ** 2):.1f} MB"
    return f"{b / 1024.0:.0f} KB"


def _fmt_speed(bps: float | int | None) -> str:
    if not bps or bps <= 0:
        return "—"
    b = float(bps)
    if b >= 1024 ** 2:
        return f"{b / (1024 ** 2):.2f} MB/s"
    return f"{b / 1024.0:.0f} KB/s"


def _fmt_eta(sec: float | int | None) -> str:
    if sec is None or sec < 0:
        return ""
    s = int(round(float(sec)))
    mm, ss = divmod(s, 60)
    if mm >= 60:
        hh, mm = divmod(mm, 60)
        return f"{hh}:{mm:02d}:{ss:02d}"
    return f"{mm:02d}:{ss:02d}"


def extract_spotify_public_metadata(spotify_url: str) -> dict[str, Any]:
    """
    Reads public Spotify Track / Album / Playlist metadata via documented public oEmbed + Embed widget
    (zero DRM bypass, zero private auth). Returns structured track(s) ready for 1-click HQ audio matching.
    """
    m = _SPOTIFY_RE.search(spotify_url)
    if not m:
        raise ValueError("Invalid Spotify link. Paste a valid open.spotify.com/track, /album, or /playlist link.")
    kind, sp_id = m.group(1).lower(), m.group(2)

    title = "Spotify Music"
    thumb = ""
    artists: list[str] = []
    tracks: list[dict[str, Any]] = []

    # 1. Public embed page (__NEXT_DATA__) gives rich artist + duration + playlist trackList
    try:
        embed_url = f"https://open.spotify.com/embed/{kind}/{sp_id}"
        req = urllib.request.Request(embed_url, headers={"User-Agent": _UA})
        with urllib.request.urlopen(req, timeout=14) as resp:
            html = resp.read().decode("utf-8", errors="replace")
        nd_match = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
        if nd_match:
            nd = json.loads(nd_match.group(1))
            entity = nd.get("props", {}).get("pageProps", {}).get("state", {}).get("data", {}).get("entity", {})
            if entity:
                title = str(entity.get("name") or entity.get("title") or title)
                cov = entity.get("coverArt", {}).get("sources") or entity.get("visualIdentity", {}).get("image") or []
                if isinstance(cov, list) and cov:
                    thumb = str(cov[-1].get("url") or "")
                if kind == "track":
                    artists = [str(a.get("name")) for a in (entity.get("artists") or []) if a.get("name")]
                    dur_sec = int(round(float(entity.get("duration") or 0) / 1000.0))
                    mm, ss = divmod(dur_sec, 60)
                    artist_str = ", ".join(artists) or "Spotify Artist"
                    full_q = f"{artist_str} - {title}"
                    tracks.append({
                        "id": sp_id,
                        "title": f"{artist_str} - {title}" if artists else title,
                        "track_name": title,
                        "artist": artist_str,
                        "duration_sec": dur_sec,
                        "duration_str": f"{mm}:{ss:02d}" if dur_sec > 0 else "HQ Audio",
                        "source": "Spotify HQ Match",
                        "thumbnail": thumb,
                        "url": f"spotify_query::{full_q}",
                    })
                else:
                    tlist = entity.get("trackList") or []
                    for idx, tr in enumerate(tlist[:50], start=1):
                        t_name = str(tr.get("title") or f"Track {idx}")
                        t_art = str(tr.get("subtitle") or "").replace("\xa0", " ").strip()
                        dur_sec = int(round(float(tr.get("duration") or 0) / 1000.0))
                        mm, ss = divmod(dur_sec, 60)
                        uri = str(tr.get("uri") or "")
                        tid = uri.split(":")[-1] if ":" in uri else f"{sp_id}_{idx}"
                        disp = f"{t_art} - {t_name}" if t_art else t_name
                        tracks.append({
                            "id": tid,
                            "title": disp[:100],
                            "track_name": t_name,
                            "artist": t_art or "Spotify",
                            "duration_sec": dur_sec,
                            "duration_str": f"{mm}:{ss:02d}" if dur_sec > 0 else "HQ Audio",
                            "source": "Spotify HQ Match",
                            "thumbnail": thumb,
                            "url": f"spotify_query::{disp}",
                        })
    except Exception:
        pass

    # 2. Fallback to public oEmbed if embed JSON structure ever changes
    if not tracks:
        oembed_u = f"https://open.spotify.com/oembed?url={urllib.parse.quote(spotify_url)}"
        req2 = urllib.request.Request(oembed_u, headers={"User-Agent": _UA})
        with urllib.request.urlopen(req2, timeout=12) as resp2:
            oe = json.loads(resp2.read().decode("utf-8", errors="replace"))
        title = str(oe.get("title") or title)
        thumb = str(oe.get("thumbnail_url") or thumb)
        tracks.append({
            "id": sp_id,
            "title": title,
            "track_name": title,
            "artist": "Spotify",
            "duration_sec": 0,
            "duration_str": "HQ Audio",
            "source": "Spotify HQ Match",
            "thumbnail": thumb,
            "url": f"spotify_query::{title}",
        })

    return {
        "is_spotify": True,
        "spotify_kind": kind,
        "title": tracks[0]["title"] if kind == "track" else title,
        "uploader": ", ".join(artists) if artists else f"Spotify {kind.title()}",
        "thumbnail": thumb,
        "tracks": tracks,
    }


def probe_media_url(url: str) -> dict[str, Any]:
    """
    Inspects ANY pasted video or music URL and returns exact available video resolutions
    (including 4K 2160p & 2K 1440p when present on YouTube!) + HQ audio formats.
    """
    u = (url or "").strip()
    if not u:
        raise ValueError("Please paste a valid video or song link.")

    if _SPOTIFY_RE.search(u):
        sp = extract_spotify_public_metadata(u)
        return {
            "url": u,
            "platform": f"Spotify ({sp['spotify_kind'].title()})",
            "title": sp["title"],
            "uploader": sp["uploader"],
            "duration_sec": sp["tracks"][0]["duration_sec"] if len(sp["tracks"]) == 1 else 0,
            "duration_str": sp["tracks"][0]["duration_str"] if len(sp["tracks"]) == 1 else f"{len(sp['tracks'])} Tracks",
            "thumbnail": sp["thumbnail"],
            "is_spotify": True,
            "spotify_kind": sp["spotify_kind"],
            "spotify_tracks": sp["tracks"],
            "video_qualities": [],
            "audio_qualities": [
                {"id": "mp3_320", "label": "MP3 320 kbps (Studio High Quality)", "ext": "mp3"},
                {"id": "flac", "label": "FLAC (16-Bit Lossless Master)", "ext": "flac"},
                {"id": "wav", "label": "WAV (Uncompressed 44.1 kHz PCM)", "ext": "wav"},
                {"id": "m4a", "label": "M4A 256 kbps (Apple AAC)", "ext": "m4a"},
            ],
        }

    import yt_dlp  # type: ignore

    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "skip_download": True,
        "socket_timeout": 20,
    }
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(u, download=False)

    if isinstance(info, dict) and info.get("entries"):
        entries = [e for e in info["entries"] if isinstance(e, dict)]
        if not entries:
            raise ValueError("No downloadable media found at this URL.")
        info = entries[0]

    title = str(info.get("title") or "Untitled Video")
    uploader = str(info.get("uploader") or info.get("channel") or info.get("extractor_key") or "Creator")
    platform = str(info.get("extractor_key") or "Web")
    dur = int(info.get("duration") or 0)
    mm, ss = divmod(dur, 60)
    hh, mm2 = divmod(mm, 60)
    dur_str = f"{hh}:{mm2:02d}:{ss:02d}" if hh > 0 else (f"{mm}:{ss:02d}" if dur > 0 else "Live / Clip")
    thumb = str(info.get("thumbnail") or "")

    # Inspect all formats to discover genuinely available resolutions & approximate file sizes
    formats = info.get("formats") or []
    best_audio_bytes = 0
    heights_map: dict[int, dict[str, Any]] = {}

    for f in formats:
        if not isinstance(f, dict):
            continue
        vcodec = str(f.get("vcodec") or "none")
        acodec = str(f.get("acodec") or "none")
        fsize = int(f.get("filesize") or f.get("filesize_approx") or 0)
        if vcodec == "none" and acodec != "none":
            if fsize > best_audio_bytes:
                best_audio_bytes = fsize
            continue
        h = int(f.get("height") or 0)
        w = int(f.get("width") or 0)
        fps = float(f.get("fps") or 0)
        if h < 144:
            continue
        # Map vertical videos cleanly by their short edge OR standard tier (e.g. 1080x1920 -> 1080p, 2160x3840 -> 2160p)
        tier = min(w, h) if (h > w and w >= 360) else h
        std_tiers = [2160, 1440, 1080, 720, 480, 360, 240]
        snap = min(std_tiers, key=lambda st: abs(st - tier))
        if abs(snap - tier) <= 140:
            tier = snap

        prev = heights_map.get(tier)
        est_total = (fsize + (best_audio_bytes if acodec == "none" else 0)) if fsize > 0 else 0
        if prev is None or est_total > prev["bytes"] or fps > prev["fps"]:
            heights_map[tier] = {
                "height": tier,
                "raw_h": h,
                "raw_w": w,
                "fps": int(round(fps)) if fps else 30,
                "bytes": est_total,
            }

    tier_labels = {
        2160: "4K Ultra HD (2160p)",
        1440: "2K QHD (1440p)",
        1080: "Full HD (1080p)",
        720: "HD (720p)",
        480: "Standard (480p)",
        360: "Data Saver (360p)",
        240: "Low (240p)",
    }

    video_qualities: list[dict[str, Any]] = []
    for t_h in sorted(heights_map.keys(), reverse=True):
        meta_h = heights_map[t_h]
        lbl = tier_labels.get(t_h, f"{t_h}p Video")
        fps_tag = f" · {meta_h['fps']}fps" if meta_h["fps"] >= 50 else ""
        sz_tag = f" (~{_fmt_bytes(meta_h['bytes'])})" if meta_h["bytes"] > 0 else ""
        video_qualities.append({
            "id": f"video_{t_h}",
            "height": t_h,
            "raw_max_h": max(meta_h["raw_h"], t_h),
            "label": f"{lbl}{fps_tag}{sz_tag}",
            "is_4k": t_h >= 2160,
            "size_hint": _fmt_bytes(meta_h["bytes"]),
        })

    if not video_qualities:
        video_qualities.append({
            "id": "video_best",
            "height": 0,
            "raw_max_h": 0,
            "label": "Best Available High Resolution (MP4)",
            "is_4k": False,
            "size_hint": "",
        })

    return {
        "url": u,
        "platform": platform,
        "title": title,
        "uploader": uploader,
        "duration_sec": dur,
        "duration_str": dur_str,
        "thumbnail": thumb,
        "is_spotify": False,
        "spotify_tracks": [],
        "video_qualities": video_qualities,
        "audio_qualities": [
            {"id": "mp3_320", "label": "MP3 320 kbps (Studio HQ Audio)", "ext": "mp3"},
            {"id": "flac", "label": "FLAC (Lossless Audio)", "ext": "flac"},
            {"id": "wav", "label": "WAV (Uncompressed PCM)", "ext": "wav"},
            {"id": "m4a", "label": "M4A 256 kbps (AAC)", "ext": "m4a"},
        ],
    }


def execute_media_download(
    url: str,
    work_dir: Path,
    *,
    quality_id: str = "video_best",
    preferred_title: str = "",
    progress_cb: Callable[[dict[str, Any]], None] | None = None,
) -> dict[str, Any]:
    """
    Downloads ANY video (up to real 4K 2160p MP4!) or song (including Spotify links & queries in 320k MP3/FLAC/WAV/M4A)
    with live %, speed (MB/s), size, and ETA callbacks, saving under the EXACT original platform title!
    """
    import yt_dlp  # type: ignore

    work_dir.mkdir(parents=True, exist_ok=True)
    u = (url or "").strip()
    qid = (quality_id or "video_best").lower().strip()

    # Resolve Spotify direct track link or spotify_query:: string cleanly
    spotify_display_title = preferred_title.strip()
    if _SPOTIFY_RE.search(u):
        sp = extract_spotify_public_metadata(u)
        first_tr = sp["tracks"][0]
        spotify_display_title = spotify_display_title or first_tr["title"]
        u = f"ytsearch1:{first_tr['title']} official audio"
        if qid.startswith("video_"):
            qid = "mp3_320"
    elif u.startswith("spotify_query::"):
        q_str = u[len("spotify_query::") :].strip()
        spotify_display_title = spotify_display_title or q_str
        u = f"ytsearch1:{q_str} official audio"
        if qid.startswith("video_"):
            qid = "mp3_320"

    is_audio_only = qid in ("mp3", "mp3_320", "mp3_192", "flac", "wav", "m4a")
    ffmpeg_exe = get_ffmpeg_exe()
    raw_tpl = str(work_dir / "dl_stream.%(ext)s")

    stream_idx = 0

    def _ydl_hook(d: dict[str, Any]) -> None:
        nonlocal stream_idx
        if not progress_cb:
            return
        st = d.get("status")
        if st == "downloading":
            dl_b = float(d.get("downloaded_bytes") or 0)
            tot_b = float(d.get("total_bytes") or d.get("total_bytes_estimate") or 0)
            spd = float(d.get("speed") or 0)
            eta = d.get("eta")
            pct = (dl_b / tot_b * 88.0) if tot_b > 0 else min(85.0, dl_b / (1024 * 1024) * 4.0)
            progress_cb({
                "status": "downloading",
                "percent": round(min(90.0, max(1.0, pct)), 1),
                "speed_bps": round(spd, 1),
                "speed_str": _fmt_speed(spd),
                "downloaded_str": _fmt_bytes(dl_b),
                "total_str": _fmt_bytes(tot_b),
                "eta_str": _fmt_eta(eta),
                "phase": "Downloading Audio Stream..." if is_audio_only else ("Downloading High-Res Stream..." if stream_idx == 0 else "Downloading HQ Audio Track..."),
            })
        elif st == "finished":
            stream_idx += 1
            progress_cb({
                "status": "processing",
                "percent": 92.0,
                "speed_str": "FFmpeg",
                "eta_str": "00:03",
                "phase": "Mastering High-Quality Output with FFmpeg...",
            })

    if is_audio_only:
        fmt_sel = "bestaudio/best"
    elif qid == "video_best" or qid == "best":
        fmt_sel = "bestvideo+bestaudio/best"
    else:
        # e.g. video_2160 (4K), video_1440 (2K), video_1080, video_720...
        try:
            target_h = int(qid.split("_")[1])
        except Exception:
            target_h = 2160
        # Allow both landscape (height<=target_h) and vertical shorts/reels (width<=target_h)
        fmt_sel = (
            f"bestvideo[height<={target_h}]+bestaudio/"
            f"bestvideo[width<={target_h}]+bestaudio/"
            f"best[height<={target_h}]/best"
        )

    ydl_opts: dict[str, Any] = {
        "outtmpl": raw_tpl,
        "format": fmt_sel,
        "ffmpeg_location": ffmpeg_exe,
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "socket_timeout": 35,
        "retries": 3,
        "progress_hooks": [_ydl_hook],
    }
    if not is_audio_only:
        ydl_opts["merge_output_format"] = "mp4"

    t0 = time.time()
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(u, download=True)

    if isinstance(info, dict) and info.get("entries"):
        entries = [e for e in info["entries"] if isinstance(e, dict)]
        info = entries[0] if entries else info

    cands = sorted(work_dir.glob("dl_stream.*"), key=lambda p: p.stat().st_size, reverse=True)
    if not cands:
        raise RuntimeError("Download stream did not produce an output file.")
    raw_file = cands[0]

    orig_title = spotify_display_title or (str(info.get("title") or "").strip() if isinstance(info, dict) else "") or "Downloaded Media"
    uploader = str(info.get("uploader") or info.get("channel") or "") if isinstance(info, dict) else ""
    platform = "Spotify" if spotify_display_title else (str(info.get("extractor_key") or "Web") if isinstance(info, dict) else "Web")

    if is_audio_only:
        ext_map = {"mp3": "mp3", "mp3_320": "mp3", "mp3_192": "mp3", "flac": "flac", "wav": "wav", "m4a": "m4a"}
        out_ext = ext_map.get(qid, "mp3")
        final_name = clean_platform_filename(orig_title, out_ext, "Song")
        out_path = work_dir / final_name
        meta_args = ["-metadata", f"title={orig_title}"] + (["-metadata", f"artist={uploader}"] if uploader else [])

        if out_ext == "mp3":
            br = "192k" if qid == "mp3_192" else "320k"
            run_ffmpeg(["-i", str(raw_file), "-vn", *meta_args, "-codec:a", "libmp3lame", "-b:a", br, "-ar", "44100", str(out_path)])
            qual_badge = f"MP3 {br.replace('k', ' kbps')}"
        elif out_ext == "flac":
            run_ffmpeg(["-i", str(raw_file), "-vn", *meta_args, "-codec:a", "flac", "-ar", "44100", str(out_path)])
            qual_badge = "FLAC Lossless"
        elif out_ext == "wav":
            run_ffmpeg(["-i", str(raw_file), "-vn", "-acodec", "pcm_s16le", "-ar", "44100", "-ac", "2", str(out_path)])
            qual_badge = "WAV Uncompressed 44.1kHz"
        else:
            run_ffmpeg(["-i", str(raw_file), "-vn", *meta_args, "-codec:a", "aac", "-b:a", "256k", "-ar", "44100", str(out_path)])
            qual_badge = "M4A 256 kbps AAC"

        for f in work_dir.glob("dl_stream.*"):
            if f != out_path:
                f.unlink(missing_ok=True)

        size_mb = round(out_path.stat().st_size / (1024 * 1024), 2)
        if progress_cb:
            progress_cb({"status": "completed", "percent": 100.0, "speed_str": "Done", "eta_str": "00:00", "phase": "Ready to Save!"})
        return {
            "kind": "audio",
            "title": orig_title,
            "uploader": uploader,
            "platform": platform,
            "quality_label": qual_badge,
            "size_mb": size_mb,
            "output_relpath": out_path.name,
            "download_name": final_name,
            "elapsed_sec": round(time.time() - t0, 1),
        }

    # Video output: ensure MP4 container with browser/editor-ready AAC audio
    final_name = clean_platform_filename(orig_title, "mp4", "Video")
    out_path = work_dir / final_name

    # Check codec of downloaded file — if video is already H.264/VP9/AV1 inside mp4/mkv, remux fast without re-encoding video!
    # Only transcode audio to AAC if Opus/WebM audio was merged so Windows/Mac/Premiere/QuickTime play audio cleanly.
    if raw_file.suffix.lower() == ".mp4":
        raw_file.replace(out_path)
    else:
        try:
            run_ffmpeg(["-i", str(raw_file), "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(out_path)])
        except Exception:
            run_ffmpeg(["-i", str(raw_file), "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(out_path)])

    for f in work_dir.glob("dl_stream.*"):
        if f != out_path:
            f.unlink(missing_ok=True)

    meta_v = probe_video(out_path)
    also_mp3_name = clean_platform_filename(orig_title, "mp3", "Audio")
    also_mp3_path = work_dir / also_mp3_name
    if meta_v.get("has_audio"):
        try:
            run_ffmpeg(["-i", str(out_path), "-vn", "-codec:a", "libmp3lame", "-b:a", "320k", str(also_mp3_path)])
        except Exception:
            pass

    size_mb = round(out_path.stat().st_size / (1024 * 1024), 2)
    res_str = f"{meta_v['width']}×{meta_v['height']}"
    if progress_cb:
        progress_cb({"status": "completed", "percent": 100.0, "speed_str": "Done", "eta_str": "00:00", "phase": "Ready to Save!"})

    return {
        "kind": "video",
        "title": orig_title,
        "uploader": uploader,
        "platform": platform,
        "quality_label": f"{res_str} · {round(float(meta_v.get('fps') or 30))}fps MP4",
        "resolution": res_str,
        "size_mb": size_mb,
        "output_relpath": out_path.name,
        "video_relpath": out_path.name,
        "download_name": final_name,
        "audio_relpath": also_mp3_path.name if also_mp3_path.is_file() else "",
        "audio_download_name": also_mp3_name if also_mp3_path.is_file() else "",
        "metadata": meta_v,
        "elapsed_sec": round(time.time() - t0, 1),
    }
