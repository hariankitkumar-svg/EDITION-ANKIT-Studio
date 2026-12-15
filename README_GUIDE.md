# EDITION ANKIT — Complete Source Code & Developer Update Guide

Welcome to the clean, portable master folder for **EDITION ANKIT** (AI Video Editing Studio, 1,000+ FX Vault, Reel Recreate Engine & 24-Tool Creator Suite).

Every file in this folder uses relative paths — you can copy or move `EDITION-ANKIT-Studio` to **any drive, Desktop, GitHub repo, or another PC** and run it without breaking anything.

---

## 1. Quick Start (Double-Click to Run)

| File | What It Does |
| :--- | :--- |
| **`START_EDITION_ANKIT.bat`** | Starts the high-concurrency server (`10,000` concurrent limit) and opens `http://127.0.0.1:8000` automatically. |
| **`START_DEV_AUTOLOAD.bat`** | **Best for Editing & Updates!** Runs with `--reload` so whenever you edit & save any Python/HTML/CSS/JS file, your changes appear immediately. |
| **`SETUP_FIRST_TIME.bat`** | Run once if you move this folder to a brand-new PC — creates `.venv` and installs all libraries from `requirements.txt`. |

---

## 2. Complete Project Map (Konsi Cheez Kis File Mein Hai)

```text
EDITION-ANKIT-Studio/
├── START_EDITION_ANKIT.bat          # 1-Click Production Launcher
├── START_DEV_AUTOLOAD.bat           # 1-Click Live-Reload Dev Launcher (for coding updates)
├── SETUP_FIRST_TIME.bat             # 1-Click Python + Dependencies Installer
├── requirements.txt                 # Exact Python packages list
├── .gitignore                       # Git/GitHub ready ignore rules
├── README_GUIDE.md                  # This developer & update manual
│
├── frontend/                        # PURE HTML5 + CSS3 + MODULAR JS (Zero build step!)
│   ├── index.html                   # Main UI: 5s Curved Preloader, Winter Banner, Topbar, Sidebar, Reel Studio, AI Chat Dock
│   ├── css/
│   │   └── styles.css               # All styling: Light/Gold/Copper/Emerald/Noir palettes, Glassmorphism, Snowfall, Preloader
│   └── js/
│       ├── app.js                   # Preloader timing & arch curve, 7-Step Reel Recreate flow, NLE Export/AE polling, Free AI Chat, Cross-Tool Bus
│       ├── toolkit.js               # All 24 Studio Tools UI (1,000+ Effects Vault, Vocal Remover, KB/MB Resizer, Song Finder, Social SEO, etc.)
│       ├── thumb-studio.js          # Photoshop-Grade Multi-Layer Thumbnail Studio (Layers, Drag, AI Cutout, 3D Text, Brush, Export)
│       ├── webgl-stage.js           # Antigravity Wavy Magnetic Cursor Field + 3D Three.js Winter Cinema Crystal Stage
│       └── fx-preview.js            # Real-time canvas FX & transition previewer
│
├── backend/                         # FASTAPI PYTHON ENGINE (High-Concurrency Async + FFmpeg + AI ONNX)
│   ├── main.py                      # Main FastAPI server, Reel Recreate routes, NLE export & .AEP status/download routes
│   ├── tools_router.py              # All Studio Tool API endpoints (/effects-catalog, /vocal-remover, /resize-file, /music-search, /social-analyze, etc.)
│   ├── config.py                    # Port (8000), max concurrency (10,000), upload limit (150 MB), folder paths
│   ├── database.py                  # SQLite WAL connection pool for jobs & templates
│   ├── cache.py                     # Fast in-memory LRU API cache
│   ├── middleware.py                # Rate limiter, GZip compression, security headers, concurrency guard
│   │
│   ├── pipeline/                    # REEL RECREATE CORE ENGINE
│   │   ├── orchestrator.py          # Master 7-Step Reel analysis -> blueprint -> render coordinator
│   │   ├── ingest.py                # Downloads IG/YT/FB/TikTok links (via yt-dlp) & handles local uploads
│   │   ├── audio.py                 # Beat grid detection + UVR MDX-Net stem extraction
│   │   ├── cuts.py                  # Smart scene/beat cut detector
│   │   ├── effects.py               # Transition, motion energy, color grading & .cube LUT extraction
│   │   ├── auto_match.py            # Aesthetic Shot-Quality Scorer (picks sharp, clean shots without awkward cuts)
│   │   ├── template_renderer.py     # Ultra-fast native FFmpeg filtergraph compiler
│   │   └── ffmpeg_utils.py          # FFmpeg / FFprobe wrapper utilities
│   │
│   ├── exporters/                   # NATIVE SOFTWARE PROJECT EXPORTERS
│   │   ├── nle_exporters.py         # Generates Premiere Pro (.xml), After Effects (.jsx/.aep), DaVinci (.fcpxml), CapCut, Alight Motion, Blender
│   │   └── nle_launcher.py          # Auto-detects Adobe After Effects on Windows & builds real binary .aep projects
│   │
│   └── tools/                       # INDIVIDUAL AI STUDIO TOOLS (Easy to edit one tool at a time!)
│       ├── effects_vault.py         # 1,078 Pro Effects catalog across 8 suites + OpenCV/FFmpeg multi-effect renderer
│       ├── vocal_separator.py       # UVR Kim_Vocal_2 Neural MDX-Net Vocal & Music Remover
│       ├── enhance_matte.py         # U2-Net AI Background Remover + 4K Image/Video Enhancer
│       ├── captions_mgfx.py         # 6-Tab 22+ 3D Hinglish Captions + Native AE .AEP project builder
│       ├── resizer.py               # Exact KB/MB Image & Multi-Page PDF Resizer/Compressor (Govt/Exam presets)
│       ├── music_finder.py          # Universal Song Finder (YouTube Music + SoundCloud) & MP3/WAV/FLAC/MP4 downloader
│       ├── social_seo.py            # AI Video Analyzer & Viral SEO Generator (Instagram, YouTube, X, Facebook, TikTok)
│       ├── ai_assistant.py          # 100% Free Zero-API-Key Live AI Chatbot + /Slash Skills
│       ├── smart_clean.py           # AI Watermark / Object Cleaner & Retouch
│       └── video_tools.py           # Auto Shorts, Smart Zoom, Slow-Mo, Compressor, Aspect Reframer, Stabilizer
│
├── data/
│   └── models/
│       ├── Kim_Vocal_2.onnx         # 66.7 MB UVR MDX-Net Neural Vocal/Music Separation Model
│       └── u2netp.onnx              # 4.5 MB U2-Net AI Subject Cutout Model
│
├── deploy/                          # CLOUD / SERVER DEPLOYMENT CONFIGS
│   ├── Dockerfile                   # Docker production container build
│   └── nginx.conf                   # High-traffic Nginx reverse proxy
│
└── tests/                           # AUTOMATED VERIFICATION & LOAD TESTS
    ├── verify_mega_update.py        # Full 8-point end-to-end verification suite
    ├── verify_edition_ankit.py      # Brand & UI regression checks
    ├── verify_v2_e2e.py             # Reel pipeline E2E test
    ├── verify_v3_tools.py           # Toolkit endpoints test
    └── load_test.py                 # High-concurrency stress test
```

---

## 3. How to Easily Update Anything (Step-by-Step Cheat Sheet)

Because the frontend uses **plain HTML/CSS/JS** (no React/Webpack build step needed!), frontend edits appear **immediately** when you refresh `http://127.0.0.1:8000` (`Ctrl + Shift + R`). For Python edits, run `START_DEV_AUTOLOAD.bat` so the backend auto-reloads on save.

### A. Change Website Colors / Theme / Fonts
- Open **`frontend/css/styles.css`**
- At the top (`:root` and `[data-palette="..."]`), edit `--bg`, `--ink`, `--accent`, `--accent-soft`, `--surface`.
- The 4 live topbar themes (`gold`, `copper`, `emerald`, `noir`) are defined right at the top of `styles.css`.

### B. Edit the 5-Second Curved Preloader (Greetings, Duration, Curve)
- HTML structure & SVG curve path: **`frontend/index.html`** (search `preloader-curve-path`)
- Timing (~4.8s) & greeting words list: **`frontend/js/app.js`** (search `runPreloader`)

### C. Update or Change the Seasonal Banner (Winter/Christmas -> Holi/Diwali/Summer/etc.)
- HTML banner text & quick-launch buttons: **`frontend/index.html`** (search `winter-festive-banner`)
- Banner colors & snowfall animation: **`frontend/css/styles.css`** (search `.winter-banner`)
- 3D background particles & crystal color: **`frontend/js/webgl-stage.js`**

### D. Adjust the Antigravity Wavy Cursor Effect
- Open **`frontend/js/webgl-stage.js`** (search `cursor-wave-canvas`).
- Change wave speed, grid spacing, dot size, or wave amplitude directly in the top constants.

### E. Add New Effects to the `1,000+ Pro Effects Vault`
- Open **`backend/tools/effects_vault.py`**
- Add entries into `PLUGIN_SUITES` or custom DSP filters inside `apply_effects_stack()`.

### F. Add a Brand-New Studio Tool (3 Simple Places)
1. **Backend Logic:** Create `backend/tools/my_new_tool.py`
2. **API Route:** Register `@router.post("/my-new-tool")` in `backend/tools_router.py`
3. **Frontend UI:** Add one entry to the `TOOLS` array + render block in `frontend/js/toolkit.js` (and optionally a `/Slash Skill` in `frontend/js/app.js` & `backend/tools/ai_assistant.py`).

### G. Customize AI Chatbot Personality or Model
- Open **`backend/tools/ai_assistant.py`**
- Edit `SYSTEM_PROMPT` to tune tone/language (Hinglish, English, Hindi, etc.) or add new `/Slash` commands.

### H. Change Upload Size Limit or Server Port
- Open **`backend/config.py`**
- Change `port` (default `8000`), `max_upload_mb` (default `150`), or `max_concurrent_requests` (default `10000`).

---

## 4. Running the Verification Tests

Make sure the server is running on `http://127.0.0.1:8000`, then run:

```powershell
.venv\Scripts\python.exe tests\verify_mega_update.py
```

---

## 5. Deploying Online (VPS / Docker / Cloud)
Ready-to-use production configs are included inside `deploy/Dockerfile` and `deploy/nginx.conf`.
To push to GitHub, simply initialize Git inside this folder (`.gitignore` already ignores `.venv/`, `__pycache__/`, and temp renders):

```powershell
git init
git add .
git commit -m "EDITION ANKIT Studio v3.0 — Complete Source"
```
