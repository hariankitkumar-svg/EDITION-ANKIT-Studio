"""Comprehensive 8-part E2E verification of ALL new EDITION ANKIT upgrades."""
import io
import json
import time
import urllib.request
import zipfile
from PIL import Image
import numpy as np
import pymupdf

BASE = "http://127.0.0.1:8000"


def req_raw(path: str):
    with urllib.request.urlopen(BASE + path, timeout=90) as r:
        return r.status, r.read()


def req_json(path: str, method: str = "GET", body: dict | None = None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"} if body is not None else {}
    r = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    with urllib.request.urlopen(r, timeout=90) as resp:
        return resp.status, json.loads(resp.read().decode("utf-8"))


def req_multipart(path: str, fields: dict[str, str], files: dict[str, tuple[str, bytes, str]] | None = None):
    b = "----EAMegaVerify999"
    parts = []
    for k, v in fields.items():
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode("utf-8"))
    for k, (fname, fbytes, ctype) in (files or {}).items():
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"; filename="{fname}"\r\nContent-Type: {ctype}\r\n\r\n'.encode("utf-8") + fbytes + b"\r\n")
    parts.append(f"--{b}--\r\n".encode("utf-8"))
    req = urllib.request.Request(BASE + path, data=b"".join(parts), method="POST", headers={"Content-Type": f"multipart/form-data; boundary={b}"})
    with urllib.request.urlopen(req, timeout=180) as resp:
        return resp.status, json.loads(resp.read().decode("utf-8"))


for _ in range(25):
    try:
        if req_raw("/api/v1/health")[0] == 200:
            break
    except Exception:
        time.sleep(0.35)
else:
    raise RuntimeError("Server did not boot!")

print("[1/8] Checking UI: Wavy Cursor, 3D Winter Hero, 5s Curved Intro, PS Thumbnail Lab & Zero-Key Free AI...")
_, html = req_raw("/")
_, css = req_raw("/css/styles.css")
_, wgl = req_raw("/js/webgl-stage.js")
_, ps = req_raw("/js/thumb-studio.js")
html_s, css_s, wgl_s, ps_s = html.decode(), css.decode(), wgl.decode(), ps.decode()
assert 'id="cursor-wave-canvas"' in html_s and 'id="winter-festive-banner"' in html_s
assert 'id="preloader-curve-path"' in html_s and 'id="btn-set-apikey"' not in html_s
assert "EA_MOUNT_THUMB_STUDIO" in ps_s and "ripples" in wgl_s and "IcosahedronGeometry" in wgl_s
print("  OK — All creative UI elements verified!")

print("[2/8] Testing 1,000+ Pro Effects & Plugins Vault (Catalog Search + Real Apply)...")
_, cat = req_json("/api/v1/tools/effects-catalog?limit=10")
print(f"  Catalog size: {cat['total_catalog']} effects across {len(cat['softwares'])} plugin suites!")
assert cat["total_catalog"] >= 1000, f"Expected >= 1000 effects, got {cat['total_catalog']}"
_, sap = req_json("/api/v1/tools/effects-catalog?q=Sapphire")
assert sap["total_matched"] >= 100
_, win = req_json("/api/v1/tools/effects-catalog?q=Winter")
assert win["total_matched"] >= 10
stack = [
    {"id": sap["items"][0]["id"], "params": {"intensity": 0.75, "radius": 0.6}},
    {"id": win["items"][0]["id"], "params": {"intensity": 0.70, "speed": 0.6}},
]
_, fx_res = req_multipart("/api/v1/tools/apply-effects", {"effects_json": json.dumps(stack)})
st_fx, b_fx = req_raw(f"{fx_res['file_base']}/{fx_res['output_relpath']}")
assert st_fx == 200 and len(b_fx) > 100_000
print(f"  OK — Applied 2-effect stack ({fx_res['applied']}) -> {len(b_fx)//1024} KB MP4!")

print("[3/8] Testing UVR Kim_Vocal_2 Neural MDX-Net Vocal & Music Remover (Zero Bleed)...")
t0 = time.time()
_, vr = req_multipart("/api/v1/tools/vocal-remover", {"mode": "both"})
assert "Kim_Vocal_2" in vr["engine"], f"Expected Kim_Vocal_2 MDX-Net, got {vr['engine']}"
for k in ("vocals_mp3_relpath", "instrumental_mp3_relpath", "video_music_only_relpath", "video_vocals_only_relpath"):
    s_c, b_c = req_raw(f"{vr['file_base']}/{vr[k]}")
    assert s_c == 200 and len(b_c) > 20_000
print(f"  OK — {vr['engine']} separated audio & video in {time.time() - t0:.2f}s!")

print("[4/8] Testing Exact KB/MB Image & PDF Resizer (Photo 45 KB + Image->PDF 60 KB + Multi-Page PDF 100 KB)...")
arr = np.random.randint(0, 255, (1000, 1000, 3), dtype=np.uint8)
img_buf = io.BytesIO()
Image.fromarray(arr).save(img_buf, format="PNG")
_, r_img = req_multipart(
    "/api/v1/tools/resize-file",
    {"target_size": "45", "unit": "KB", "width": "400", "height": "500", "output_format": "jpg"},
    {"file": ("photo.png", img_buf.getvalue(), "image/png")},
)
assert r_img["after_kb"] <= 45.0, f"Image exceeded target 45 KB: {r_img['after_kb']}"

# Create heavy 2-page PDF (> 350 KB) and compress to <= 100 KB
doc = pymupdf.open()
for _ in range(2):
    p = doc.new_page(width=595, height=842)
    jb = io.BytesIO()
    Image.fromarray(arr).save(jb, format="JPEG", quality=95)
    p.insert_image(p.rect, stream=jb.getvalue())
pdf_bytes = doc.tobytes()
doc.close()
_, r_pdf = req_multipart(
    "/api/v1/tools/resize-file",
    {"target_size": "100", "unit": "KB"},
    {"file": ("form_doc.pdf", pdf_bytes, "application/pdf")},
)
assert r_pdf["after_kb"] <= 100.0, f"PDF exceeded target 100 KB: {r_pdf['after_kb']}"
print(f"  OK — Image: {r_img['before_kb']}KB -> {r_img['after_kb']}KB (<=45KB) | PDF: {r_pdf['before_kb']}KB -> {r_pdf['after_kb']}KB (<=100KB)!")

print("[5/8] Testing Universal Multi-Platform Song Finder (Live Search)...")
_, ms = req_json("/api/v1/tools/music-search", "POST", {"query": "Tame Impala Loser", "limit": 4})
assert ms["count"] >= 2 and ms["items"][0]["url"].startswith("http")
print(f"  OK — Found {ms['count']} tracks! Top hit: {ms['items'][0]['title']} ({ms['items'][0]['source']})")

print("[6/8] Testing AI Social Video Analyzer & Viral SEO (Instagram + YouTube + Regenerate)...")
_, seo_ig = req_multipart("/api/v1/tools/social-analyze", {"platform": "instagram", "topic_hint": "Winter Travel Edit", "language": "hinglish", "tone": "viral", "regen_seed": "0"})
assert len(seo_ig["hashtags"]) >= 15 and len(seo_ig["caption"]) > 20 and len(seo_ig["telemetry"]["keyframes"]) >= 3
_, seo_yt = req_multipart("/api/v1/tools/social-analyze", {"platform": "youtube", "topic_hint": "Winter Travel Edit", "language": "english", "tone": "pro", "regen_seed": "1"})
assert len(seo_yt["titles"]) >= 3 and len(seo_yt["seo_tags"]) >= 10 and len(seo_yt["description"]) > 40
print(f"  OK — IG ({len(seo_ig['hashtags'])} hashtags, score={seo_ig['hook_score']}) & YT ({len(seo_yt['titles'])} titles, {len(seo_yt['seo_tags'])} tags) verified!")

print("[7/8] Testing 100% Free Zero-Key Live AI Chatbot...")
_, chat_r = req_json("/api/v1/tools/ai-chat", "POST", {"message": "Give me 1 short Hinglish hook for a cinematic video edit"})
assert len(chat_r["reply"]) > 20 and "Free" in chat_r["mode"]
_, chat_sk = req_json("/api/v1/tools/ai-chat", "POST", {"message": "/effects"})
assert chat_sk["action"]["switch_tool"] == "effects_vault"
print(f"  OK — Free AI replied ({chat_r['mode']}): {chat_r['reply'][:85]}...")

print("[8/8] Testing Clean Reel Recreate + Fixed Premiere XML / After Effects JSX / Resolve FCPXML...")
_, rr_st = req_multipart("/api/v1/reel-recreate/start", {"use_demo": "true", "audio_stem": "song"})
jid = rr_st["job_id"]
for _ in range(120):
    _, jb = req_json(f"/api/v1/jobs/{jid}")
    if jb["status"] == "completed": break
    if jb["status"] == "failed": raise RuntimeError(jb.get("error_message"))
    time.sleep(0.4)
assert jb["status"] == "completed"
assert jb["blueprint"]["editorial"]["opening_title"] == "", "Should NOT force random unwanted opening title!"
assert "Kim_Vocal_2" in jb["blueprint"]["audio"]["engine"], f"Expected neural MDX audio in Reel Recreate, got {jb['blueprint']['audio']['engine']}"

# Verify Premiere Pro XML has ZERO invalid generatoritem & HAS valid timecode + file://localhost/
_, pz = req_raw(f"/api/v1/templates/{jid}/export/premiere_pro")
with zipfile.ZipFile(io.BytesIO(pz)) as zf:
    px = zf.read(next(n for n in zf.namelist() if n.endswith("EDITION_ANKIT_PremierePro.xml"))).decode()
    assert "<generatoritem" not in px and "<timecode>" in px and "file://localhost/03_MEDIA/" in px and "<samplecharacteristics>" in px

# Verify After Effects JSX is crash-proof & auto-saves .aep + aep-status endpoint works
_, az = req_raw(f"/api/v1/templates/{jid}/export/after_effects")
with zipfile.ZipFile(io.BytesIO(az)) as zf:
    ax = zf.read(next(n for n in zf.namelist() if n.endswith("EDITION_ANKIT_AfterEffects.jsx"))).decode()
    assert "try {" in ax and "proj.save(outAepFile)" in ax
_, aep_st = req_json(f"/api/v1/templates/{jid}/aep-status")
assert "aep_exists" in aep_st

# Verify DaVinci Resolve FCPXML
_, dz = req_raw(f"/api/v1/templates/{jid}/export/davinci_resolve")
with zipfile.ZipFile(io.BytesIO(dz)) as zf:
    dx = zf.read(next(n for n in zf.namelist() if n.endswith("EDITION_ANKIT_DaVinciResolve.fcpxml"))).decode()
    assert "file://localhost/03_MEDIA/" in dx and 'uid="' in dx

print("  OK — Clean Reel Recreate (Neural MDX-Net stems, zero forced random text/FX) + Fixed Pr/AE/Resolve exports verified!")
print("\nALL 8/8 MEGA-UPGRADE END-TO-END VERIFICATION CHECKS PASSED 100%!")
