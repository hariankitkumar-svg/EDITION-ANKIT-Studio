"""
End-to-End Verification Suite for KINETIX v2.1:
  1. Verifies frontend assets, icons & health probes
  2. Runs real Reel Deconstruction (4-cut reference reel)
  3. Generates ONE 8-second raw user video -> uploads via POST /auto-remake/upload?auto_render=true
     -> asserts KINETIX automatically cuts & fills ALL slices + auto-renders final .MP4!
  4. Downloads & validates ALL 7 Self-Contained Software Project Folders (.zip):
     After Effects, Premiere Pro, DaVinci Resolve, CapCut, Alight Motion, Blender, Master Pack
     -> asserts EVERY folder contains 01_README_INSTRUCTIONS.txt, 02_PROJECT_FILE/, 03_MEDIA/,
        04_COLOR_LUT/KINETIX_Reel_Grade.cube, and 05_FINAL_PREVIEW/kinetix_remake.mp4!
"""
from __future__ import annotations

import ast
import io
import json
import tempfile
import time
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

import cv2
import numpy as np

from backend.pipeline.ffmpeg_utils import run_ffmpeg

BASE = "http://127.0.0.1:8000"


def http_get(path: str) -> bytes:
    with urllib.request.urlopen(f"{BASE}{path}", timeout=45) as resp:
        assert resp.status == 200, f"GET {path} -> {resp.status}"
        return resp.read()


def http_json(method: str, path: str, payload: dict | None = None) -> dict:
    data = json.dumps(payload).encode("utf-8") if payload is not None else b""
    req = urllib.request.Request(
        f"{BASE}{path}",
        data=data if method in ("POST", "PATCH") else None,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def upload_multipart(path: str, field: str, filename: str, content: bytes, content_type: str) -> dict:
    boundary = "----KinetixAutoRemakeBoundary777"
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="{field}"; filename="{filename}"\r\n'
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode("utf-8") + content + f"\r\n--{boundary}--\r\n".encode("utf-8")
    req = urllib.request.Request(
        f"{BASE}{path}",
        data=body,
        method="POST",
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode("utf-8"))


def make_raw_user_video_bytes() -> bytes:
    """Creates a synthetic 8-second raw user video with 4 distinct visual moments."""
    with tempfile.TemporaryDirectory() as td:
        raw = Path(td) / "raw.mp4"
        out = Path(td) / "user_footage.mp4"
        w, h, fps = 360, 640, 24
        wr = cv2.VideoWriter(str(raw), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
        for i in range(fps * 8):
            sec = i / fps
            fr = np.zeros((h, w, 3), dtype=np.uint8)
            if sec < 2.0:
                fr[:] = (60, 35, 25)
                cv2.circle(fr, (180 + int(sec * 30), 320), 90, (220, 180, 90), -1)
            elif sec < 4.0:
                fr[:] = (25, 70, 45)
                cv2.rectangle(fr, (50, 120 + int((sec - 2) * 90)), (310, 260 + int((sec - 2) * 90)), (80, 240, 190), -1)
            elif sec < 6.0:
                fr[:] = (80, 25, 70)
                for k in range(6):
                    cv2.line(fr, (0, (k * 110 + i * 9) % h), (w, (k * 110 + i * 9) % h), (255, 190, 240), 10)
            else:
                fr[:] = (20, 40, 95)
                cv2.circle(fr, (180, 320), 50 + int((sec - 6) * 70), (23, 254, 209), 12)
            wr.write(fr)
        wr.release()
        run_ffmpeg(["-i", str(raw), "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", str(out)])
        return out.read_bytes()


def main() -> None:
    # 1. Verify UI HTML has Auto-Remake + Alight Motion + Brand Icons
    html = http_get("/").decode("utf-8")
    for needle in ("auto-remake-url-form", "Alight Motion", "Adobe After Effects", "Adobe Premiere Pro", "DaVinci Resolve", "CapCut", "Blender", "folder-preview-box"):
        assert needle in html, f"Missing UI element: {needle}"
    print("[1/4] Frontend UI (Auto-Remake + 6 Software Brand Icons + Folder Tree) OK")

    # 2. Deconstruct Reference Reel
    started = http_json("POST", "/api/v1/analyze/sample", {})
    job_id = started["job_id"]
    for _ in range(90):
        job = http_json("GET", f"/api/v1/jobs/{job_id}")
        if job["status"] in ("completed", "failed"):
            break
        time.sleep(0.5)
    assert job["status"] == "completed", job.get("error_message")
    n_slices = len(job["blueprint"]["slices"])
    print(f"[2/4] Reference Reel analyzed ({job_id}): {n_slices} slices ready")

    # 3. Upload ONE full raw user video -> Auto-Cut ALL slices + Auto-Render MP4!
    user_vid_bytes = make_raw_user_video_bytes()
    auto_res = upload_multipart(
        f"/api/v1/templates/{job_id}/auto-remake/upload?auto_render=true",
        "file",
        "my_raw_vlog.mp4",
        user_vid_bytes,
        "video/mp4",
    )
    assert auto_res["slots_filled"] == n_slices, f"Expected {n_slices} filled slots, got {auto_res['slots_filled']}"
    rid = auto_res["render_id"]
    assert rid, "Expected auto_render render_id"
    for _ in range(90):
        rst = http_json("GET", f"/api/v1/renders/{rid}")
        if rst["status"] in ("completed", "failed"):
            break
        time.sleep(0.5)
    assert rst["status"] == "completed", f"Auto-render failed: {rst.get('error_message')}"
    mp4_bytes = http_get(f"/api/v1/jobs/{job_id}/files/{rst['output_relpath']}")
    assert len(mp4_bytes) > 20_000
    print(f"[3/4] Smart Auto-Remake OK: 1 raw video -> auto-cut {n_slices} highlights -> rendered final MP4 ({len(mp4_bytes):,} bytes)")

    # 4. Validate ALL 7 Self-Contained Software Project Folders (.zip)
    targets = {
        "after_effects": ("KINETIX_AfterEffects_Project", "02_PROJECT_FILE/KINETIX_AfterEffects_Project.jsx"),
        "premiere_pro": ("KINETIX_PremierePro_Project", "02_PROJECT_FILE/KINETIX_PremierePro.xml"),
        "davinci_resolve": ("KINETIX_DaVinciResolve_Project", "02_PROJECT_FILE/KINETIX_DaVinciResolve.fcpxml"),
        "capcut": ("KINETIX_CapCut_Project", "02_PROJECT_FILE/capcut_draft/draft_content.json"),
        "alight_motion": ("KINETIX_AlightMotion_Project", "02_PROJECT_FILE/KINETIX_AlightMotion.xml"),
        "blender": ("KINETIX_Blender_Project", "02_PROJECT_FILE/KINETIX_Blender_VSE.py"),
        "master_bundle": ("KINETIX_ALL_NLE_Master_Project", "02_PROJECT_FILE/KINETIX_AlightMotion.xml"),
    }

    for fmt, (root, proj_rel) in targets.items():
        zbytes = http_get(f"/api/v1/templates/{job_id}/export/{fmt}")
        with zipfile.ZipFile(io.BytesIO(zbytes)) as zf:
            names = set(zf.namelist())
            assert f"{root}/01_README_INSTRUCTIONS.txt" in names, f"{fmt}: missing README"
            assert f"{root}/{proj_rel}" in names, f"{fmt}: missing {proj_rel}"
            assert f"{root}/04_COLOR_LUT/KINETIX_Reel_Grade.cube" in names, f"{fmt}: missing LUT"
            assert f"{root}/05_FINAL_PREVIEW/kinetix_remake.mp4" in names, f"{fmt}: missing preview MP4"
            media_files = [n for n in names if n.startswith(f"{root}/03_MEDIA/")]
            assert len(media_files) >= n_slices + 1, f"{fmt}: missing media files ({len(media_files)})"

            # Strict syntax check on every software's project file
            raw_proj = zf.read(f"{root}/{proj_rel}")
            if fmt == "premiere_pro":
                assert ET.fromstring(raw_proj).tag == "xmeml"
            elif fmt == "davinci_resolve":
                assert ET.fromstring(raw_proj).tag == "fcpxml"
            elif fmt == "alight_motion":
                am_root = ET.fromstring(raw_proj)
                assert am_root.tag == "scene" and len(am_root.findall("shape")) == n_slices
            elif fmt == "capcut":
                cc = json.loads(raw_proj)
                assert len(cc["tracks"]) == 2
            elif fmt == "blender":
                ast.parse(raw_proj.decode("utf-8"))
            elif fmt == "after_effects":
                txt = raw_proj.decode("utf-8")
                assert "File($.fileName).parent" in txt and "03_MEDIA" in txt

    print("[4/4] ALL 7 SELF-CONTAINED PROJECT FOLDERS VALIDATED (After Effects, Premiere Pro, DaVinci Resolve, CapCut, Alight Motion, Blender, Master Pack)")
    print("=== KINETIX v2.1 VERIFICATION: 100% PASSED ===")


if __name__ == "__main__":
    main()
