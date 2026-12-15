# EDITION ANKIT Studio

**AI-Powered Video Editing, Cinema Montage, Topaz-Grade 4K Enhancement & Creator OS** — built with a high-concurrency **FastAPI + OpenCV + FFmpeg + ONNXRuntime + WebGL** engine and a tactile **Matte Ceramic Soft-3D (`#FD7979`)** interface.

---

## Flagship Modules (27 Integrated Studio Tools)

1. **AI Reel Clone & Recreate Studio** — Frame-accurate rapid cut detector (`2-frame` precision), `librosa` beat/drop detection, optical-flow shake/zoom/flash/speed-ramp analysis, Whisper Hinglish captions, MP4 rendering, and editable project export for **Adobe Premiere Pro (`.xml`)**, **DaVinci Resolve (`.fcpxml`)**, **CapCut (`draft_content.json`)**, and **After Effects (`.aep` / `.jsx`)**.
2. **Cinema Montage Studio** — Multi-layer compositor (`composition.json`) supporting live video inside text letters (`text_mask`), word/letter reveals, 2/3/4-panel split-screen + split-to-fullscreen animation, 12 mask-based cuts/transitions, 10 editable presets, multi-track timeline, Undo/Redo, and 1080p MP4 export.
3. **Dedicated Free AI Assistant** — Persistent SQLite chat history, streaming SSE responses (zero-key free AI + optional Groq / Gemini / OpenRouter), real PDF/DOCX/PPTX/XLSX/CSV/code/image/video analysis, Web Speech voice input (`en-IN` / `hi-IN`) & TTS playback, and inline AI image generation.
4. **Topaz-Style AI Enhance 4K (Photo & Video)** — Real tiled **Real-ESRGAN General x4v3 ONNX** super-resolution + **OpenCV YuNet 5-Landmark Face Identity Lock** (protects facial geometry & natural skin detail), 6-parameter Proteus controls (`Revert Compression`, `Recover Detail`, `Sharpen`, `Reduce Noise`, `Dehalo`, `Anti-Alias / Deblur`), **Chronos 60/120 FPS** motion interpolation, stabilization, HDR recovery, and 35mm film grain.
5. **4K Video & 1-Click Spotify HQ Downloader** — Probes exact available YouTube resolutions up to **4K Ultra HD (2160p)** & **2K (1440p)**, supports Instagram/Facebook/X/TikTok, parses **Spotify Tracks, Albums & Playlists** for 1-click **320 kbps MP3 / Lossless FLAC / WAV / M4A** downloads, displays real-time **`%` + live `MB/s` download speed + ETA**, and preserves original platform titles across all downloads.
6. **AI Social Video SEO v2.2** — Hallucination-guarded **ViT-GPT2 + RapidOCR On-Screen Text + Whisper Speech + Frame Cuts** deep video analyzer generating tailored titles, captions, timestamped descriptions, and search tags for Instagram, YouTube, Facebook, X & TikTok, with 1-click handoff to Free AI Assistant.
7. **1,000+ Pro FX Vault (WebGL/GLSL)**, **AI Subtitle & SRT Pro**, **Neural Vocal & Music Remover (`Kim_Vocal_2` ONNX)**, **Remove BG & Passport Size Photo Maker (`U2-NetP` ONNX)**, **Batch Exact KB/MB Image & PDF Resizer**, and **Photoshop-Grade Thumbnail Studio**.

---

## Quick Start (Windows / macOS / Linux)

```bash
# 1. Create & activate virtual environment
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS / Linux:
# source .venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Launch EDITION ANKIT Studio
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open **http://127.0.0.1:8000** in your browser. (On Windows, you can also double-click `START_EDITION_ANKIT.bat`.)
