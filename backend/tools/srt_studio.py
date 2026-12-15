"""
EDITION ANKIT — Dedicated Standalone AI Subtitle & SRT Pro Studio (`srt_studio`).
Features:
  - Supports ANY Video (MP4, MOV, MKV, WebM) OR Audio (MP3, WAV, M4A, FLAC, OGG)
  - Spoken Language Selector (Auto-Detect + 18+ Indian & Global Languages)
  - Output Script / Translation Language Selector (Same as Spoken, Native Hinglish, Hindi, English,
    Punjabi, Marathi, Gujarati, Tamil, Telugu, Bengali, Urdu, Spanish, French, German, Arabic, Japanese, Korean)
  - Optional Kim_Vocal_2 Neural Vocal Isolation before transcription (strips loud background music!)
  - Subtitle Length Modes BEFORE building .SRT:
      * Word-by-Word Pop (1 Word / Cue)
      * Custom Word Count (1–15 Words / Cue)
      * Sentence / Max Char Length (12–90 chars + 1/2 balanced lines)
  - Instant Rebuild from Edited Full Transcript OR Edited Individual Cues
  - Exports: .SRT (SubRip), .VTT (WebVTT), .TXT (Full Transcript), Burned-in Subtitled MP4,
    AND Direct 1-Click Adobe After Effects (.AEP) Launcher with Native Timeline-Synced Text Layers!
"""
from __future__ import annotations

import json
import os
import subprocess
from pathlib import Path
from typing import Any

from backend.exporters.nle_launcher import detect_installed_editors
from backend.pipeline.ffmpeg_utils import probe_video
from backend.pipeline.srt_engine import (
    WHISPER_LANG_TOKENS,
    _decode_whisper_chunk_with_timestamps,
    _extract_full_audio_16k,
    _polish_or_translate_segments,
    build_cues_from_segments,
    devanagari_to_hinglish,
    render_srt_string,
)


def _format_vtt_ts(srt_ts: str) -> str:
    return srt_ts.replace(",", ".")


def render_vtt_string(cues: list[dict[str, Any]]) -> str:
    lines = ["WEBVTT", ""]
    for c in cues:
        lines.append(f"{_format_vtt_ts(c['start_srt'])} --> {_format_vtt_ts(c['end_srt'])}")
        lines.append(c["text"])
        lines.append("")
    return "\n".join(lines).strip() + "\n"


def _build_srt_ae_jsx(
    cues: list[dict[str, Any]],
    media_filename: str,
    width: int,
    height: int,
    fps: float,
    duration: float,
    aep_filename: str = "EDITION_ANKIT_SRT_Project.aep",
) -> str:
    payload = {
        "compName": "EDITION_ANKIT_SRT_Timeline",
        "width": max(320, int(width)),
        "height": max(320, int(height)),
        "fps": max(24.0, float(fps or 30.0)),
        "duration": max(1.0, float(duration or 10.0)),
        "mediaFile": media_filename,
        "aepFile": aep_filename,
        "cues": cues,
    }
    return f"""// EDITION ANKIT — Dedicated Subtitle & SRT Studio -> Native After Effects Builder (.jsx -> .aep)
// Imports your video/audio + builds timeline-synced animated editable Text Layers for EVERY SRT cue!
(function() {{
    app.beginUndoGroup("EDITION ANKIT SRT Timeline");
    var D = {json.dumps(payload, indent=2)};
    var scriptDir = new File($.fileName).parent;
    var proj = app.project || app.newProject();
    var comp = proj.items.addComp(D.compName, D.width, D.height, 1.0, D.duration, D.fps);
    try {{ comp.openInViewer(); }} catch (e) {{}}

    // Import Video or Audio track onto timeline
    try {{
        if (D.mediaFile) {{
            var mFile = new File(scriptDir.fsName + "/" + D.mediaFile);
            if (mFile.exists) {{
                var mItem = proj.importFile(new ImportOptions(mFile));
                var mLayer = comp.layers.add(mItem);
                mLayer.startTime = 0;
            }}
        }}
    }} catch (mErr) {{}}

    // Create Timeline-Synced Animated Subtitle Text Layer for EVERY SRT Cue
    var total = Math.min(D.cues.length, 320);
    for (var i = 0; i < total; i++) {{
        try {{
            var c = D.cues[i];
            var txt = String(c.text || "").replace(/\\r/g, "");
            if (!txt) continue;
            var ly = comp.layers.addText(txt);
            ly.name = "SRT_" + (i + 1) + "_" + txt.replace(/\\n/g, " ").substring(0, 18);
            var sT = Math.max(0, Number(c.start || 0));
            var eT = Math.min(D.duration, Math.max(sT + 0.12, Number(c.end || (sT + 1.0))));
            ly.inPoint = sT;
            ly.outPoint = eT;
            try {{
                ly.property("ADBE Transform Group").property("ADBE Position").setValue([D.width * 0.50, D.height * 0.80]);
            }} catch (pErr) {{}}
            try {{
                var tdProp = ly.property("ADBE Text Properties").property("ADBE Text Document");
                var td = tdProp.value;
                td.fontSize = Math.round(Math.min(D.width, D.height) * 0.062);
                td.fillColor = [1, 1, 1];
                td.applyStroke = true;
                td.strokeColor = [0.04, 0.04, 0.05];
                td.strokeWidth = Math.max(3, Math.round(Math.min(D.width, D.height) * 0.005));
                td.justification = ParagraphJustification.CENTER_JUSTIFY;
                tdProp.setValue(td);
            }} catch (stErr) {{}}
            try {{
                var sc = ly.property("ADBE Transform Group").property("ADBE Scale");
                sc.setValueAtTime(sT, [86, 86]);
                sc.setValueAtTime(Math.min(eT, sT + 0.09), [104, 104]);
                sc.setValueAtTime(Math.min(eT, sT + 0.17), [100, 100]);
            }} catch (anErr) {{}}
        }} catch (cueErr) {{}}
    }}

    app.endUndoGroup();

    // Auto-save genuine binary .aep file right inside the project folder!
    try {{
        var outAep = new File(scriptDir.fsName + "/" + D.aepFile);
        proj.save(outAep);
    }} catch (saveErr) {{}}
}})();
"""


def run_srt_studio(
    media_path: Path,
    work_dir: Path,
    *,
    spoken_language: str = "auto",      # auto | hinglish | hindi | english | punjabi | ...
    output_language: str = "hinglish",  # same | hinglish | hindi | english | ...
    mode: str = "words",                # word | words | sentence
    words_per_cue: int = 3,
    max_chars: int = 36,
    max_lines: int = 2,
    clean_vocals: bool = False,
    uppercase: bool = False,
    custom_transcript: str = "",
) -> dict[str, Any]:
    work_dir.mkdir(parents=True, exist_ok=True)
    is_audio_only = media_path.suffix.lower() in {".mp3", ".wav", ".m4a", ".flac", ".ogg", ".aac"}

    if is_audio_only:
        width, height, fps = 1080, 1920, 30.0
        dur = 0.0
    else:
        meta = probe_video(media_path)
        width = int(meta["width"] or 1080)
        height = int(meta["height"] or 1920)
        fps = float(meta["fps"] or 30.0)
        dur = float(meta["duration"] or 0.0)

    # Optional Kim_Vocal_2 neural music removal before Whisper listens!
    audio_input = media_path
    audio_note = "Direct Video/Audio Track"
    if clean_vocals:
        voc_cached = work_dir / "vocals_clean_for_srt.wav"
        if voc_cached.exists() and voc_cached.stat().st_size > 2000:
            audio_input = voc_cached
            audio_note = "Kim_Vocal_2 Isolated Vocals (Cached)"
        else:
            try:
                from backend.tools.vocal_separator import separate_vocals_and_music

                sep_dir = work_dir / "vocal_sep"
                sep = separate_vocals_and_music(media_path, sep_dir)
                vp = sep_dir / sep["vocals_wav_relpath"]
                if vp.exists() and vp.stat().st_size > 2000:
                    audio_input = vp
                    audio_note = "Kim_Vocal_2 Neural Isolated Vocals (Zero Music)"
            except Exception:
                pass

    pcm, audio_dur = _extract_full_audio_16k(audio_input, work_dir)
    total_dur = max(dur, audio_dur, 1.0)

    sp_lang = (spoken_language or "auto").lower().strip()
    out_lang = (output_language or "same").lower().strip()
    effective_out = sp_lang if out_lang == "same" else out_lang
    if effective_out == "auto":
        effective_out = "english"

    cache_key = f"srt_studio_raw_{sp_lang}_{effective_out}_{'voc' if clean_vocals else 'dir'}.json"
    cache_file = work_dir / cache_key
    segments: list[dict[str, Any]] = []

    if custom_transcript.strip():
        # User edited the full transcript -> re-sync cleanly across active speech window!
        full_words = " ".join(ln.strip() for ln in custom_transcript.splitlines() if ln.strip()).split()
        active_start, active_end = 0.0, total_dur
        if len(pcm) > 1600:
            win = 1600
            env = [float((pcm[i : i + win] ** 2).mean() ** 0.5) for i in range(0, len(pcm), win)]
            nz = [idx for idx, v in enumerate(env) if v > 0.015]
            if len(nz) >= 2:
                active_start = max(0.0, nz[0] * 0.1)
                active_end = min(total_dur, (nz[-1] + 1) * 0.1)
        if active_end - active_start < 1.0:
            active_start, active_end = 0.0, total_dur
        segments = [{"start": round(active_start, 3), "end": round(active_end, 3), "text": " ".join(full_words)}]
    else:
        if cache_file.exists():
            try:
                segments = json.loads(cache_file.read_text(encoding="utf-8"))
            except Exception:
                segments = []

        if not segments and len(pcm) > 0:
            # Choose best Whisper decoding language token based on what's spoken in the video!
            if sp_lang == "auto":
                # Auto: try Hindi/Hinglish if output is Hinglish/Hindi, else English
                lang_tok = 50276 if effective_out in ("hinglish", "hindi") else 50259
            else:
                lang_tok = WHISPER_LANG_TOKENS.get(sp_lang, 50259)

            chunk_samples = int(28.0 * 16000)
            off = 0
            while off < len(pcm):
                sl = pcm[off : off + chunk_samples]
                if len(sl) < 1600:
                    break
                off_s = off / 16000.0
                dur_s = len(sl) / 16000.0
                segs = _decode_whisper_chunk_with_timestamps(sl, off_s, dur_s, lang_tok)
                if not segs and lang_tok != 50259:
                    segs = _decode_whisper_chunk_with_timestamps(sl, off_s, dur_s, 50259)
                segments.extend(segs)
                off += chunk_samples

            if segments:
                segments = _polish_or_translate_segments(segments, effective_out)
                try:
                    cache_file.write_text(json.dumps(segments, ensure_ascii=False, indent=2), encoding="utf-8")
                except Exception:
                    pass

    if not segments:
        segments = [
            {
                "start": 0.0,
                "end": round(min(total_dur, 3.0), 3),
                "text": "[No clear speech detected — type your lyrics/transcript below and click Rebuild .SRT!]",
            }
        ]

    if effective_out == "hinglish":
        for s in segments:
            s["text"] = devanagari_to_hinglish(s["text"])

    cues = build_cues_from_segments(
        segments,
        pcm,
        mode=mode,
        words_per_cue=words_per_cue,
        max_chars=max_chars,
        max_lines=max_lines,
        uppercase=uppercase,
    )

    srt_txt = render_srt_string(cues)
    vtt_txt = render_vtt_string(cues)
    full_transcript = " ".join(s["text"] for s in segments).strip()

    srt_path = work_dir / "EDITION_ANKIT_Subtitles.srt"
    vtt_path = work_dir / "EDITION_ANKIT_Subtitles.vtt"
    txt_path = work_dir / "EDITION_ANKIT_Transcript.txt"
    jsx_path = work_dir / "EDITION_ANKIT_SRT_AfterEffects.jsx"
    meta_path = work_dir / "srt_studio_meta.json"

    srt_path.write_text(srt_txt, encoding="utf-8")
    vtt_path.write_text(vtt_txt, encoding="utf-8")
    txt_path.write_text(full_transcript + "\n", encoding="utf-8")
    jsx_path.write_text(
        _build_srt_ae_jsx(cues, media_path.name, width, height, fps, total_dur),
        encoding="utf-8",
    )

    result = {
        "media_relpath": media_path.name,
        "is_audio_only": is_audio_only,
        "width": width,
        "height": height,
        "fps": round(fps, 2),
        "duration_sec": round(total_dur, 2),
        "spoken_language": sp_lang,
        "output_language": effective_out,
        "mode": mode,
        "words_per_cue": 1 if mode == "word" else int(words_per_cue),
        "max_chars": int(max_chars),
        "audio_engine": audio_note,
        "cue_count": len(cues),
        "word_count": len(full_transcript.split()),
        "full_transcript": full_transcript,
        "srt_relpath": srt_path.name,
        "vtt_relpath": vtt_path.name,
        "transcript_relpath": txt_path.name,
        "ae_jsx_relpath": jsx_path.name,
        "cues": cues,
    }
    meta_path.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    return result


def launch_srt_in_after_effects(work_dir: Path, *, launch_now: bool = True) -> dict[str, Any]:
    jsx_path = (work_dir / "EDITION_ANKIT_SRT_AfterEffects.jsx").resolve()
    aep_path = (work_dir / "EDITION_ANKIT_SRT_Project.aep").resolve()
    if not jsx_path.exists():
        raise FileNotFoundError("Generate SRT first before opening in After Effects.")

    editors = detect_installed_editors()
    ae_exe = editors.get("after_effects")
    launched = False
    if launch_now and ae_exe:
        subprocess.Popen([ae_exe, "-r", str(jsx_path)], cwd=str(work_dir))
        launched = True

    return {
        "launched": launched,
        "after_effects_exe": ae_exe,
        "project_folder": str(work_dir.resolve()),
        "jsx_path": str(jsx_path),
        "aep_target_path": str(aep_path),
        "aep_exists": aep_path.is_file(),
        "size_bytes": aep_path.stat().st_size if aep_path.is_file() else 0,
        "message": (
            f"Adobe After Effects launched! Building timeline SRT text layers & saving {aep_path.name}."
            if launched
            else "SRT After Effects builder script ready (AfterFX.exe not detected automatically)."
        ),
    }


def open_srt_folder_in_explorer(work_dir: Path) -> dict[str, Any]:
    aep_path = (work_dir / "EDITION_ANKIT_SRT_Project.aep").resolve()
    srt_path = (work_dir / "EDITION_ANKIT_Subtitles.srt").resolve()
    if os.name == "nt":
        target = aep_path if aep_path.is_file() else srt_path
        if target.is_file():
            subprocess.Popen(["explorer", "/select,", str(target)])
        elif work_dir.exists():
            subprocess.Popen(["explorer", str(work_dir.resolve())])
    return {"opened": True, "folder": str(work_dir.resolve())}
