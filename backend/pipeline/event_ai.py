"""
EDITION ANKIT — Optional Multimodal Event-Frame Classifier (Gemini API via env var)
Extracts consecutive frames AROUND each cut / unmatched event (not just the whole video!)
so transitions, glitches, overlays, text animations, and motion graphics can be accurately labeled.
Strictly honest: if GEMINI_API_KEY is not configured, returns configured=False with zero fake output.
"""
from __future__ import annotations

import base64
import json
import os
from pathlib import Path
from typing import Any

import cv2


def extract_event_frame_strip(video_path: Path, center_frame: int, radius: int = 3) -> list[bytes]:
    """Extracts consecutive JPEG frames [center-radius .. center+radius] around an event."""
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        return []
    frames: list[bytes] = []
    try:
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        start = max(0, center_frame - radius)
        end = min(max(0, total - 1), center_frame + radius) if total > 0 else (center_frame + radius)
        for fi in range(start, end + 1):
            cap.set(cv2.CAP_PROP_POS_FRAMES, fi)
            ok, fr = cap.read()
            if not ok or fr is None:
                continue
            h, w = fr.shape[:2]
            tw = 320
            th = max(120, int(round(h * (tw / max(1, w)))))
            small = cv2.resize(fr, (tw, th), interpolation=cv2.INTER_AREA)
            ok_enc, buf = cv2.imencode(".jpg", small, [cv2.IMWRITE_JPEG_QUALITY, 78])
            if ok_enc:
                frames.append(buf.tobytes())
    finally:
        cap.release()
    return frames


def analyze_events_with_gemini(
    video_path: Path,
    timeline: dict[str, Any],
    *,
    max_events: int = 8,
) -> dict[str, Any]:
    """
    Sends consecutive frames around cuts & not_matched events to Gemini (when GEMINI_API_KEY is set).
    Never fabricates classifications when unconfigured.
    """
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        return {
            "configured": False,
            "model": None,
            "classified_events": [],
            "note": "GEMINI_API_KEY environment variable is not set. Set it to enable AI frame-strip classification of transitions, glitches, overlays & text animations.",
        }

    try:
        import urllib.request

        # Gather candidate event centers (cuts after frame 0 + not_matched items)
        targets: list[tuple[str, int, float]] = []
        for c in timeline.get("cuts", []):
            sf = int(c.get("start_frame", 0))
            if sf > 0:
                targets.append(("cut", sf, float(c.get("start_sec", 0.0))))
        for nm in timeline.get("not_matched", []):
            sf = int(nm.get("start_frame", 0))
            targets.append((str(nm.get("type", "event")), sf, float(nm.get("timestamp_sec", 0.0))))
        targets = targets[:max_events]

        results: list[dict[str, Any]] = []
        endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}"

        for kind, center_f, t_sec in targets:
            jpgs = extract_event_frame_strip(video_path, center_f, radius=2)
            if not jpgs:
                continue
            parts: list[dict[str, Any]] = [
                {
                    "text": (
                        f"These {len(jpgs)} consecutive frames surround a '{kind}' at frame {center_f} ({t_sec}s) in a short-form reel. "
                        "Reply ONLY with valid JSON: "
                        '{"label":"whip|spin|zoom|glitch|flash|film_burn|luma_wipe|overlay|text_anim|hard_cut|unknown",'
                        '"has_text":bool,"has_overlay":bool,"confidence":0.0-1.0,"notes":"short"}'
                    )
                }
            ]
            for raw in jpgs:
                parts.append({
                    "inline_data": {
                        "mime_type": "image/jpeg",
                        "data": base64.b64encode(raw).decode("ascii"),
                    }
                })
            body = json.dumps({"contents": [{"parts": parts}]}).encode("utf-8")
            req = urllib.request.Request(endpoint, data=body, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=25) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            txt = payload["candidates"][0]["content"]["parts"][0]["text"].strip()
            txt = txt.strip("`").replace("json\n", "", 1).strip()
            parsed = json.loads(txt)
            results.append({"center_frame": center_f, "timestamp_sec": t_sec, "source_kind": kind, **parsed})

        return {
            "configured": True,
            "model": "gemini-2.0-flash",
            "classified_events": results,
            "note": f"Classified {len(results)} event frame strips.",
        }
    except Exception as exc:
        return {
            "configured": True,
            "model": "gemini-2.0-flash",
            "classified_events": [],
            "note": f"Gemini API call failed: {str(exc)[:220]}",
        }
