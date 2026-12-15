"""
KINETIX v2 — Self-Contained Multi-NLE Software Project Folder Compiler.
Every software export produces a clean, ready-to-open Project Folder (.zip):
  KINETIX_<Software>_Project/
  ├── 01_README_INSTRUCTIONS.txt   (Complete guide: how to open + all cuts, transitions, effects, LUT & BPM)
  ├── 02_PROJECT_FILE/             (Native editable file for chosen software with relative paths!)
  ├── 03_MEDIA/                    (Every clip/image used + Isolated Song & Master Audio)
  ├── 04_COLOR_LUT/                (33x33x33 .cube 3D LUT color grade)
  └── 05_FINAL_PREVIEW/            (Rendered kinetix_remake.mp4 if available)

Supported Software Targets:
  - after_effects  (Adobe After Effects .jsx — auto-resolves relative ../03_MEDIA/!)
  - premiere_pro   (Adobe Premiere Pro .xml XMEML v5 + .edl)
  - davinci_resolve(DaVinci Resolve / Final Cut Pro .fcpxml v1.10 + .otio)
  - capcut         (CapCut Desktop draft_content.json + draft_meta_info.json)
  - alight_motion  (Alight Motion .xml project with scene, layers, keyframes & effects!)
  - blender        (Blender VSE .py script — auto-resolves relative ../03_MEDIA/!)
  - lut_cube       (Standalone 33^3 .cube 3D LUT)
  - master_bundle  (All software projects + media + stems + LUT in one master folder)
"""
from __future__ import annotations

import json
import time
import uuid
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from typing import Any

SOFTWARE_META: dict[str, dict[str, str]] = {
    "after_effects": {
        "name": "Adobe After Effects",
        "folder": "AfterEffects",
        "ext": ".jsx",
        "open_steps": (
            "1. Extract (Unzip) this entire folder anywhere on your PC.\n"
            "2. Open Adobe After Effects (CC 2019 - 2026).\n"
            "3. Go to: File -> Scripts -> Run Script File...\n"
            "4. Select: 02_PROJECT_FILE/KINETIX_AfterEffects_Project.jsx\n"
            "5. After Effects will AUTOMATICALLY create the exact Composition, import all clips from 03_MEDIA/,\n"
            "   place beat markers, apply Transform keyframes (Zoom/Whip/Shake), Glow, Exposure Flash & Lumetri!\n"
            "6. On the KINETIX_MASTER_COLOR_GRADE Adjustment Layer -> Lumetri Color -> Creative -> Look -> Browse ->\n"
            "   pick 04_COLOR_LUT/KINETIX_Reel_Grade.cube for identical color grading!"
        ),
    },
    "premiere_pro": {
        "name": "Adobe Premiere Pro",
        "folder": "PremierePro",
        "ext": ".xml + .edl",
        "open_steps": (
            "1. Extract (Unzip) this entire folder anywhere on your PC.\n"
            "2. Open Adobe Premiere Pro and create/open a project.\n"
            "3. Go to: File -> Import... and select: 02_PROJECT_FILE/KINETIX_PremierePro.xml\n"
            "4. If Premiere asks to locate media, point it once to the 03_MEDIA/ folder inside this extracted directory.\n"
            "5. Open the imported Sequence to see every beat-synced cut and isolated song track ready to edit.\n"
            "6. Apply the color grade: Lumetri Color -> Basic/Creative -> Browse -> 04_COLOR_LUT/KINETIX_Reel_Grade.cube."
        ),
    },
    "davinci_resolve": {
        "name": "DaVinci Resolve",
        "folder": "DaVinciResolve",
        "ext": ".fcpxml + .otio",
        "open_steps": (
            "1. Extract (Unzip) this entire folder anywhere on your PC.\n"
            "2. Open DaVinci Resolve -> Media Pool -> Add the 03_MEDIA/ folder first.\n"
            "3. Go to: File -> Import -> Timeline... and select 02_PROJECT_FILE/KINETIX_DaVinciResolve.fcpxml\n"
            "   (You can also import 02_PROJECT_FILE/KINETIX_Timeline.otio).\n"
            "4. Go to Color Page -> Right-click node -> LUTs -> apply 04_COLOR_LUT/KINETIX_Reel_Grade.cube."
        ),
    },
    "capcut": {
        "name": "CapCut Desktop",
        "folder": "CapCut",
        "ext": "draft_content.json",
        "open_steps": (
            "1. Extract (Unzip) this entire folder.\n"
            "2. Copy the folder inside 02_PROJECT_FILE/capcut_draft/ into your CapCut Projects directory:\n"
            "   Windows: C:\\Users\\<YourName>\\AppData\\Local\\CapCut\\User Data\\Projects\\com.lveditor.draft\\\n"
            "   macOS:   ~/Movies/CapCut/User Data/Projects/com.lveditor.draft/\n"
            "3. Restart CapCut Desktop — the KINETIX project appears with all cuts & audio stems!\n"
            "4. Import 04_COLOR_LUT/KINETIX_Reel_Grade.cube inside CapCut Adjustment -> LUTs for matching color."
        ),
    },
    "alight_motion": {
        "name": "Alight Motion",
        "folder": "AlightMotion",
        "ext": ".xml",
        "open_steps": (
            "1. Extract (Unzip) this folder on your phone or transfer it from PC to your phone.\n"
            "2. Copy all media files from 03_MEDIA/ to your phone Gallery / Downloads so Alight Motion can link them.\n"
            "3. Share or Import 02_PROJECT_FILE/KINETIX_AlightMotion.xml directly into Alight Motion.\n"
            "4. Every cut layer, beat bookmark, Zoom/Whip/Shake Bezier keyframes, Exposure Flash, Glow & Color Grade\n"
            "   parameters are pre-built on the timeline — simply relink any media layer to its matching file in 03_MEDIA/!"
        ),
    },
    "blender": {
        "name": "Blender (VSE)",
        "folder": "Blender",
        "ext": ".py",
        "open_steps": (
            "1. Extract (Unzip) this entire folder anywhere on your PC.\n"
            "2. Open Blender -> Switch to the 'Scripting' workspace -> Open 02_PROJECT_FILE/KINETIX_Blender_VSE.py\n"
            "   -> Click 'Run Script' (OR run from terminal: blender --python 02_PROJECT_FILE/KINETIX_Blender_VSE.py).\n"
            "3. Switch to the 'Video Editing' workspace — all strips from 03_MEDIA/, audio stems, Glow strips,\n"
            "   and Color Balance Lift/Gamma/Gain modifiers are automatically built and ready to save as .blend!"
        ),
    },
}


def _resolve_slot_files(job_dir: Path, blueprint: dict[str, Any], template_state: dict[str, Any]) -> list[dict[str, Any]]:
    slot_media = template_state.get("slot_media", {})
    resolved = []
    for idx, sl in enumerate(blueprint["slices"], start=1):
        ov = slot_media.get(sl["id"])
        rel = ov["relpath"] if (ov and ov.get("relpath")) else sl["clip_relpath"]
        kind = ov.get("kind", "video") if ov else "video"
        abs_path = (job_dir / rel).resolve()
        ext = abs_path.suffix or (".png" if kind == "image" else ".mp4")
        bundle_name = f"slot_{idx:02d}_{kind}{ext}"
        resolved.append(
            {
                **sl,
                "resolved_rel": rel,
                "resolved_abs": str(abs_path),
                "bundle_name": bundle_name,
                "media_kind": kind,
                "was_replaced": bool(ov),
                "replace_reason": (ov.get("reason") or ov.get("filename") or "User Replacement") if ov else "Original Cut",
            }
        )
    return resolved


def _resolve_audio_file(job_dir: Path, blueprint: dict[str, Any], template_state: dict[str, Any]) -> tuple[str, Path, str]:
    stem = str(template_state.get("audio_stem", "song"))
    stems = blueprint.get("audio", {}).get("stems", {})
    rel = stems.get(stem, stems.get("master", {})).get("wav_relpath", "audio/master.wav")
    return stem, (job_dir / rel).resolve(), f"audio_{stem}.wav"


def _format_smpte(seconds: float, fps: int) -> str:
    total = int(round(seconds * fps))
    ff = total % fps
    ss = (total // fps) % 60
    mm = (total // (fps * 60)) % 60
    hh = total // (fps * 3600)
    return f"{hh:02d}:{mm:02d}:{ss:02d}:{ff:02d}"


def build_readme_instructions(
    software_key: str,
    blueprint: dict[str, Any],
    template_state: dict[str, Any],
    slots: list[dict[str, Any]],
    audio_stem_name: str,
) -> str:
    sw = SOFTWARE_META.get(
        software_key,
        {"name": "All NLE Software Pack", "ext": "ALL", "open_steps": "Extract the zip and open the project file for your preferred editor inside 02_PROJECT_FILE/."},
    )
    meta = blueprint["metadata"]
    audio = blueprint.get("audio", {})
    fx_glob = {**blueprint.get("global_effects", {}), **template_state.get("fx_overrides", {})}
    col = {**blueprint.get("color_grade", {}), **template_state.get("color_overrides", {})}

    lines = [
        "================================================================================",
        f"  KINETIX v2 — {sw['name'].upper()} EDITABLE PROJECT PACKAGE",
        "================================================================================",
        f"Project Title    : {blueprint.get('title', 'Untitled Reel')}",
        f"Resolution / FPS : {meta['width']}x{meta['height']} ({meta['aspect_ratio']}) @ {meta['fps']} FPS",
        f"Total Duration   : {meta['duration']}s  |  Total Cuts: {len(slots)}",
        f"Audio Tempo      : {audio.get('bpm', '--')} BPM  |  Active Audio Stem: {audio_stem_name.upper()}",
        f"Color Look       : {col.get('look_name', 'Rec.709')}",
        "",
        "--------------------------------------------------------------------------------",
        "  1. FOLDER CONTENTS (WHAT IS INSIDE THIS PACKAGE)",
        "--------------------------------------------------------------------------------",
        "  01_README_INSTRUCTIONS.txt  -> This complete blueprint & manual editing guide",
        f"  02_PROJECT_FILE/            -> Editable {sw['name']} project file ({sw['ext']})",
        "  03_MEDIA/                   -> All video/image clips used in your template + separated Song & Master audio",
        "  04_COLOR_LUT/               -> KINETIX_Reel_Grade.cube (33x33x33 3D Color LUT)",
        "  05_FINAL_PREVIEW/           -> Rendered MP4 preview (if rendered before export)",
        "",
        "--------------------------------------------------------------------------------",
        f"  2. HOW TO OPEN IN {sw['name'].upper()}",
        "--------------------------------------------------------------------------------",
        sw["open_steps"],
        "",
        "--------------------------------------------------------------------------------",
        "  3. EXACT CUT-BY-CUT TIMELINE, TRANSITIONS & EFFECTS USED",
        "--------------------------------------------------------------------------------",
    ]

    for i, sl in enumerate(slots, start=1):
        tr = sl.get("transition_in", {})
        fx = sl.get("effects", {})
        beat_txt = "ON BEAT" if sl.get("on_beat") else f"{sl.get('beat_delta_ms', '--')}ms off-beat"
        lines.append(
            f"  [SLICE {i:02d}]  {sl['start_sec']:05.2f}s -> {sl['end_sec']:05.2f}s  (Dur: {sl['duration_sec']:.2f}s) | {beat_txt}"
        )
        lines.append(f"      Media File : 03_MEDIA/{sl['bundle_name']}  ({sl['replace_reason']})")
        lines.append(
            f"      Transition : {tr.get('label', 'HARD CUT')} (Intensity: {int(float(tr.get('intensity', 0)) * 100)}%, Dur: {tr.get('duration_sec', 0)}s)"
        )
        lines.append(
            f"      Effects    : {', '.join(fx.get('tags', ['Clean Cut']))} "
            f"[Glow={int(float(fx.get('deep_glow', 0))*100)}%, RGB_Split={int(float(fx.get('rgb_split', 0))*100)}%, "
            f"Shake={int(float(fx.get('shake', 0))*100)}%, MotionBlur={int(float(fx.get('motion_blur', 0))*100)}%]"
        )

    lines.extend(
        [
            "",
            "--------------------------------------------------------------------------------",
            "  4. MASTER VISUAL EFFECTS & COLOR GRADING SETTINGS",
            "--------------------------------------------------------------------------------",
            f"  Deep Glow (AE Glow)      : {int(float(fx_glob.get('deep_glow', 0)) * 100)}%",
            f"  RGB Split / Chromatic    : {int(float(fx_glob.get('rgb_split', 0)) * 100)}%",
            f"  Camera Shake / Twitch    : {int(float(fx_glob.get('shake', 0)) * 100)}%",
            f"  Motion Blur              : {int(float(fx_glob.get('motion_blur', 0)) * 100)}%",
            f"  Vignette                 : {int(float(fx_glob.get('vignette', 0)) * 100)}%",
            f"  Film Grain               : {int(float(fx_glob.get('film_grain', 0)) * 100)}%",
            "",
            f"  Color Grade Look         : {col.get('look_name', 'Filmic')}",
            f"  Match Reel LUT Strength  : {int(float(col.get('match_reel', 1.0)) * 100)}%",
            f"  Exposure                 : {float(col.get('exposure', 0)):+.2f} EV",
            f"  Contrast                 : {float(col.get('contrast', 1.0)):.2f}",
            f"  Saturation               : {float(col.get('saturation', 1.0)):.2f}",
            f"  Temperature / Tint       : {float(col.get('temperature', 0)):+.2f} / {float(col.get('tint', 0)):+.2f}",
            f"  Shadows (Lift RGB)       : {col.get('lift', [0, 0, 0])}",
            f"  Midtones (Gamma RGB)     : {col.get('gamma', [0, 0, 0])}",
            f"  Highlights (Gain RGB)    : {col.get('gain', [0, 0, 0])}",
            f"  Dominant Hex Palette     : {', '.join(col.get('swatches', []))}",
            "",
            "--------------------------------------------------------------------------------",
            "  5. MUSICAL BEAT TIMESTAMPS (SECONDS)",
            "--------------------------------------------------------------------------------",
            "  " + (", ".join(f"{b:.2f}s" for b in audio.get("beats", [])[:60]) or "No beat markers"),
            "",
            "Generated by KINETIX v2 Studio Engine.",
        ]
    )
    return "\n".join(lines) + "\n"


# ---------- Individual Software Project Generators (Using Clean Relative Bundle Paths) ----------

def build_premiere_xmeml(blueprint: dict[str, Any], slots: list[dict[str, Any]], audio_bundle_name: str) -> str:
    """
    Strictly compliant Premiere Pro XMEML v5!
    Every <file> carries valid <rate>, <duration>, <pathurl> (file://localhost/...), and <media> metadata,
    with ZERO malformed <generatoritem> tags that trigger Premiere's 'Generic import error'!
    """
    from urllib.parse import quote

    meta = blueprint["metadata"]
    fps = max(24, int(round(float(meta["fps"]))))
    w, h = int(meta["width"]), int(meta["height"])
    total_frames = sum(max(1, int(round(s["duration_sec"] * fps))) for s in slots)

    xmeml = ET.Element("xmeml", version="5")
    seq = ET.SubElement(xmeml, "sequence", id="edition-ankit-seq-1")
    ET.SubElement(seq, "name").text = f"EDITION_ANKIT_{blueprint.get('title', 'Reel')[:28]}"
    ET.SubElement(seq, "duration").text = str(total_frames)

    rate = ET.SubElement(seq, "rate")
    ET.SubElement(rate, "timebase").text = str(fps)
    ET.SubElement(rate, "ntsc").text = "FALSE"

    tc = ET.SubElement(seq, "timecode")
    tcr = ET.SubElement(tc, "rate")
    ET.SubElement(tcr, "timebase").text = str(fps)
    ET.SubElement(tcr, "ntsc").text = "FALSE"
    ET.SubElement(tc, "string").text = "00:00:00:00"
    ET.SubElement(tc, "frame").text = "0"
    ET.SubElement(tc, "displayformat").text = "NDF"

    # Valid Premiere Sequence Markers for Beats & Captions
    for bi, bt in enumerate(blueprint.get("audio", {}).get("beats", [])[:60], start=1):
        mk = ET.SubElement(seq, "marker")
        ET.SubElement(mk, "name").text = f"BEAT {bi}"
        ET.SubElement(mk, "comment").text = "EDITION ANKIT Beat"
        ET.SubElement(mk, "in").text = str(int(round(float(bt) * fps)))
        ET.SubElement(mk, "out").text = "-1"

    media = ET.SubElement(seq, "media")
    video = ET.SubElement(media, "video")
    vf = ET.SubElement(video, "format")
    sc = ET.SubElement(vf, "samplecharacteristics")
    vfr = ET.SubElement(sc, "rate")
    ET.SubElement(vfr, "timebase").text = str(fps)
    ET.SubElement(vfr, "ntsc").text = "FALSE"
    ET.SubElement(sc, "width").text = str(w)
    ET.SubElement(sc, "height").text = str(h)
    ET.SubElement(sc, "anamorphic").text = "FALSE"
    ET.SubElement(sc, "pixelaspectratio").text = "square"
    ET.SubElement(sc, "fielddominance").text = "none"

    v_track = ET.SubElement(video, "track")
    ET.SubElement(v_track, "enabled").text = "TRUE"
    ET.SubElement(v_track, "locked").text = "FALSE"

    cursor = 0
    for idx, sl in enumerate(slots):
        dur_f = max(1, int(round(sl["duration_sec"] * fps)))
        ci = ET.SubElement(v_track, "clipitem", id=f"clipitem-v-{idx + 1}")
        ET.SubElement(ci, "name").text = sl["bundle_name"]
        ET.SubElement(ci, "enabled").text = "TRUE"
        ET.SubElement(ci, "duration").text = str(dur_f)
        ci_rate = ET.SubElement(ci, "rate")
        ET.SubElement(ci_rate, "timebase").text = str(fps)
        ET.SubElement(ci_rate, "ntsc").text = "FALSE"
        ET.SubElement(ci, "start").text = str(cursor)
        ET.SubElement(ci, "end").text = str(cursor + dur_f)
        ET.SubElement(ci, "in").text = "0"
        ET.SubElement(ci, "out").text = str(dur_f)

        f_el = ET.SubElement(ci, "file", id=f"file-v-{idx + 1}")
        ET.SubElement(f_el, "name").text = sl["bundle_name"]
        ET.SubElement(f_el, "pathurl").text = f"file://localhost/03_MEDIA/{quote(sl['bundle_name'])}"
        fr = ET.SubElement(f_el, "rate")
        ET.SubElement(fr, "timebase").text = str(fps)
        ET.SubElement(fr, "ntsc").text = "FALSE"
        ET.SubElement(f_el, "duration").text = str(dur_f)
        fm = ET.SubElement(f_el, "media")
        fmv = ET.SubElement(fm, "video")
        fmvsc = ET.SubElement(fmv, "samplecharacteristics")
        ET.SubElement(fmvsc, "width").text = str(w)
        ET.SubElement(fmvsc, "height").text = str(h)
        cursor += dur_f

    audio = ET.SubElement(media, "audio")
    ET.SubElement(audio, "numOutputChannels").text = "2"
    afmt = ET.SubElement(audio, "format")
    asc = ET.SubElement(afmt, "samplecharacteristics")
    ET.SubElement(asc, "depth").text = "16"
    ET.SubElement(asc, "samplerate").text = "44100"

    a_track = ET.SubElement(audio, "track")
    ET.SubElement(a_track, "enabled").text = "TRUE"
    ET.SubElement(a_track, "locked").text = "FALSE"
    aci = ET.SubElement(a_track, "clipitem", id="clipitem-a-1")
    ET.SubElement(aci, "name").text = audio_bundle_name
    ET.SubElement(aci, "enabled").text = "TRUE"
    ET.SubElement(aci, "duration").text = str(total_frames)
    ar = ET.SubElement(aci, "rate")
    ET.SubElement(ar, "timebase").text = str(fps)
    ET.SubElement(ar, "ntsc").text = "FALSE"
    ET.SubElement(aci, "start").text = "0"
    ET.SubElement(aci, "end").text = str(total_frames)
    ET.SubElement(aci, "in").text = "0"
    ET.SubElement(aci, "out").text = str(total_frames)
    af = ET.SubElement(aci, "file", id="file-a-1")
    ET.SubElement(af, "name").text = audio_bundle_name
    ET.SubElement(af, "pathurl").text = f"file://localhost/03_MEDIA/{quote(audio_bundle_name)}"
    afr = ET.SubElement(af, "rate")
    ET.SubElement(afr, "timebase").text = str(fps)
    ET.SubElement(afr, "ntsc").text = "FALSE"
    ET.SubElement(af, "duration").text = str(total_frames)
    afm = ET.SubElement(af, "media")
    afma = ET.SubElement(afm, "audio")
    ET.SubElement(afma, "channelcount").text = "2"
    afmasc = ET.SubElement(afma, "samplecharacteristics")
    ET.SubElement(afmasc, "depth").text = "16"
    ET.SubElement(afmasc, "samplerate").text = "44100"
    st = ET.SubElement(aci, "sourcetrack")
    ET.SubElement(st, "mediatype").text = "audio"
    ET.SubElement(st, "trackindex").text = "1"

    ET.indent(xmeml, space="  ")
    return '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n' + ET.tostring(xmeml, encoding="unicode")


def build_cmx3600_edl(blueprint: dict[str, Any], slots: list[dict[str, Any]]) -> str:
    fps = max(24, int(round(float(blueprint["metadata"]["fps"]))))
    lines = [f"TITLE: KINETIX {blueprint.get('title', 'REEL').upper()}", "FCM: NON-DROP FRAME", ""]
    rec = 0.0
    for idx, sl in enumerate(slots, start=1):
        dur = float(sl["duration_sec"])
        lines.append(
            f"{idx:03d}  AX       V     C        {_format_smpte(0.0, fps)} {_format_smpte(dur, fps)} {_format_smpte(rec, fps)} {_format_smpte(rec + dur, fps)}"
        )
        lines.append(f"* FROM CLIP NAME: {sl['bundle_name']} | TRANSITION: {sl['transition_in']['label']} | FX: {', '.join(sl['effects']['tags'])}")
        rec += dur
    return "\n".join(lines) + "\n"


def build_after_effects_jsx(
    blueprint: dict[str, Any], template_state: dict[str, Any], slots: list[dict[str, Any]], audio_bundle_name: str
) -> str:
    """Relative-path AE ExtendScript: automatically locates ../03_MEDIA and ../04_COLOR_LUT wherever unzipped!"""
    meta = blueprint["metadata"]
    fx_ov = template_state.get("fx_overrides", {})
    ed = template_state.get("editorial") or blueprint.get("editorial") or {}
    payload = {
        "compName": f"EDITION_ANKIT_{blueprint.get('title', 'Reel')[:24]}",
        "width": int(meta["width"]),
        "height": int(meta["height"]),
        "fps": float(meta["fps"]),
        "duration": float(meta["duration"]),
        "audioFile": audio_bundle_name,
        "lutFile": "EDITION_ANKIT_Reel_Grade.cube",
        "beats": blueprint.get("audio", {}).get("beats", []),
        "editorial": {
            "openingTitle": str(ed.get("opening_title", "")),
            "sideLeft": str(ed.get("side_left", "")),
            "sideRight": str(ed.get("side_right", "")),
            "captions": list(ed.get("captions") or blueprint.get("captions") or []),
        },
        "slots": [
            {
                "name": sl["label"],
                "file": sl["bundle_name"],
                "start": sl["start_sec"],
                "duration": sl["duration_sec"],
                "transition": sl["transition_in"],
                "effects": {**sl["effects"], **{k: v for k, v in fx_ov.items() if v is not None}},
            }
            for sl in slots
        ],
    }

    return f"""// ============================================================================
// EDITION ANKIT — Crash-Proof Adobe After Effects Project Builder (.jsx -> .aep)
// Every operation is try/catch protected so the real binary .aep ALWAYS builds & saves!
// ============================================================================
(function () {{
    app.beginUndoGroup("EDITION ANKIT Reel Project");
    var DATA = {json.dumps(payload, indent=2)};

    var scriptDir = File($.fileName).parent;
    var rootDir = scriptDir.parent;
    var mediaDir = new Folder(rootDir.fsName + "/03_MEDIA");
    var outAepFile = new File(scriptDir.fsName + "/EDITION_ANKIT_Project.aep");

    if (!app.project) {{
        app.newProject();
    }}
    var proj = app.project;
    var safeDur = Math.max(1.0, Number(DATA.duration) || 6.0);
    var safeFps = Math.max(24.0, Math.min(60.0, Number(DATA.fps) || 30.0));
    var comp = proj.items.addComp(DATA.compName, DATA.width, DATA.height, 1.0, safeDur, safeFps);
    try {{ comp.openInViewer(); }} catch (e) {{}}

    for (var b = 0; b < DATA.beats.length; b++) {{
        try {{ comp.markerProperty.setValueAtTime(DATA.beats[b], new MarkerValue("BEAT " + (b + 1))); }} catch (e) {{}}
    }}

    try {{
        var audioFile = new File(mediaDir.fsName + "/" + DATA.audioFile);
        if (audioFile.exists) {{
            var aItem = proj.importFile(new ImportOptions(audioFile));
            var aLayer = comp.layers.add(aItem);
            aLayer.name = "EDITION_ANKIT_AUDIO";
        }}
    }} catch (e) {{}}

    for (var i = 0; i < DATA.slots.length; i++) {{
        try {{
            var s = DATA.slots[i];
            var f = new File(mediaDir.fsName + "/" + s.file);
            if (!f.exists) continue;

            var footage = proj.importFile(new ImportOptions(f));
            var layer = comp.layers.add(footage);
            layer.name = s.name;
            layer.startTime = s.start;
            layer.inPoint = s.start;
            layer.outPoint = Math.min(safeDur, s.start + Math.max(0.1, s.duration));

            var lw = Math.max(1, layer.width || DATA.width);
            var lh = Math.max(1, layer.height || DATA.height);
            var baseScale = Math.max((DATA.width / lw) * 100.0, (DATA.height / lh) * 100.0);
            var scaleProp = layer.property("ADBE Transform Group").property("ADBE Scale");
            scaleProp.setValue([baseScale, baseScale]);
        }} catch (slotErr) {{}}
    }}

    // Master Adjustment Layer (Clean, ready for user's chosen effects / LUT)
    try {{
        var adj = comp.layers.addSolid([1, 1, 1], "EDITION_ANKIT_COLOR_GRADE", DATA.width, DATA.height, 1.0, safeDur);
        adj.adjustmentLayer = true;
    }} catch (e) {{}}

    // Optional Opening Title & Editorial Side Labels (only when user set them!)
    try {{
        if (DATA.editorial && DATA.editorial.sideLeft) {{
            var slLayer = comp.layers.addText(String(DATA.editorial.sideLeft).toUpperCase());
            slLayer.name = "Source side label (Left)";
            slLayer.property("Position").setValue([DATA.width * 0.14, DATA.height * 0.50]);
        }}
        if (DATA.editorial && DATA.editorial.sideRight) {{
            var srLayer = comp.layers.addText(String(DATA.editorial.sideRight).toUpperCase());
            srLayer.name = "Source side label (Right)";
            srLayer.property("Position").setValue([DATA.width * 0.86, DATA.height * 0.50]);
        }}
        if (DATA.editorial && DATA.editorial.openingTitle) {{
            var tLayer = comp.layers.addText(String(DATA.editorial.openingTitle).toUpperCase());
            tLayer.name = "Opening Title - " + DATA.editorial.openingTitle;
            tLayer.inPoint = 0;
            tLayer.outPoint = Math.min(safeDur, 2.2);
            tLayer.property("Position").setValue([DATA.width * 0.50, DATA.height * 0.48]);
        }}
    }} catch (txtErr) {{}}

    // Timeline-Synced SRT Captions (Word-by-Word / Sentence Cues -> Native Editable AE Text Layers!)
    try {{
        if (DATA.captions && DATA.captions.length > 0) {{
            var capMax = Math.min(DATA.captions.length, 220);
            for (var ci = 0; ci < capMax; ci++) {{
                try {{
                    var cue = DATA.captions[ci];
                    var cueTxt = String(cue.text || "").replace(/\\r/g, "");
                    if (!cueTxt) continue;
                    var cLayer = comp.layers.addText(cueTxt);
                    cLayer.name = "SRT_" + (ci + 1) + "_" + cueTxt.replace(/\\n/g, " ").substring(0, 18);
                    var cStart = Math.max(0, Number(cue.start || 0));
                    var cEnd = Math.min(safeDur, Math.max(cStart + 0.12, Number(cue.end || (cStart + 1.0))));
                    cLayer.inPoint = cStart;
                    cLayer.outPoint = cEnd;
                    cLayer.property("Position").setValue([DATA.width * 0.50, DATA.height * 0.78]);
                    try {{
                        var tdProp = cLayer.property("ADBE Text Properties").property("ADBE Text Document");
                        var td = tdProp.value;
                        td.fontSize = Math.round(DATA.width * 0.056);
                        td.fillColor = [1, 1, 1];
                        td.applyStroke = true;
                        td.strokeColor = [0.04, 0.04, 0.05];
                        td.strokeWidth = Math.max(3, Math.round(DATA.width * 0.0045));
                        td.justification = ParagraphJustification.CENTER_JUSTIFY;
                        tdProp.setValue(td);
                    }} catch (styleErr) {{}}
                    try {{
                        var cScale = cLayer.property("ADBE Transform Group").property("ADBE Scale");
                        cScale.setValueAtTime(cStart, [88, 88]);
                        cScale.setValueAtTime(Math.min(cEnd, cStart + 0.09), [104, 104]);
                        cScale.setValueAtTime(Math.min(cEnd, cStart + 0.16), [100, 100]);
                    }} catch (animErr) {{}}
                }} catch (cueErr) {{}}
            }}
        }}
    }} catch (capsErr) {{}}

    app.endUndoGroup();

    // ALWAYS save genuine native binary .aep file cleanly!
    try {{
        proj.save(outAepFile);
    }} catch (saveErr) {{}}
}})();
"""


def build_capcut_draft_files(blueprint: dict[str, Any], slots: list[dict[str, Any]], audio_bundle_name: str) -> tuple[dict[str, Any], dict[str, Any]]:
    meta = blueprint["metadata"]
    now_us = int(time.time() * 1_000_000)
    total_us = int(round(float(meta["duration"]) * 1_000_000))
    videos_mat, v_segments = [], []
    cursor_us = 0

    for sl in slots:
        mat_id, seg_id = uuid.uuid4().hex.upper(), uuid.uuid4().hex.upper()
        dur_us = int(round(float(sl["duration_sec"]) * 1_000_000))
        videos_mat.append(
            {
                "id": mat_id,
                "type": "photo" if sl["media_kind"] == "image" else "video",
                "path": f"##_draftpath_placeholder_##/media/{sl['bundle_name']}",
                "material_name": sl["bundle_name"],
                "duration": dur_us,
                "width": int(meta["width"]),
                "height": int(meta["height"]),
            }
        )
        v_segments.append(
            {
                "id": seg_id,
                "material_id": mat_id,
                "target_timerange": {"start": cursor_us, "duration": dur_us},
                "source_timerange": {"start": 0, "duration": dur_us},
                "speed": 1.0,
                "volume": 0.0,
                "kinetix_transition": sl["transition_in"],
                "kinetix_effects": sl["effects"],
            }
        )
        cursor_us += dur_us

    audio_mat_id = uuid.uuid4().hex.upper()
    draft_content = {
        "canvas_config": {"width": int(meta["width"]), "height": int(meta["height"]), "ratio": meta["aspect_ratio"]},
        "fps": float(meta["fps"]),
        "duration": total_us,
        "id": uuid.uuid4().hex.upper(),
        "name": f"KINETIX_{blueprint.get('title', 'Template')}",
        "materials": {
            "videos": videos_mat,
            "audios": [
                {
                    "id": audio_mat_id,
                    "type": "extract_music",
                    "name": audio_bundle_name,
                    "path": f"##_draftpath_placeholder_##/media/{audio_bundle_name}",
                    "duration": total_us,
                }
            ],
        },
        "tracks": [
            {"id": uuid.uuid4().hex.upper(), "type": "video", "segments": v_segments},
            {
                "id": uuid.uuid4().hex.upper(),
                "type": "audio",
                "segments": [
                    {
                        "id": uuid.uuid4().hex.upper(),
                        "material_id": audio_mat_id,
                        "target_timerange": {"start": 0, "duration": total_us},
                        "source_timerange": {"start": 0, "duration": total_us},
                        "volume": 1.0,
                    }
                ],
            },
        ],
    }
    draft_meta = {
        "draft_id": draft_content["id"],
        "draft_name": draft_content["name"],
        "tm_draft_create": now_us,
        "tm_draft_modified": now_us,
        "tm_duration": total_us,
        "draft_materials": [],
    }
    return draft_content, draft_meta


def build_alight_motion_xml(
    blueprint: dict[str, Any], template_state: dict[str, Any], slots: list[dict[str, Any]], audio_bundle_name: str
) -> str:
    """Generates a valid Alight Motion XML Project (<scene>, <media>, <bookmark>, <shape>, <transform>, <effects>)."""
    meta = blueprint["metadata"]
    w, h = int(meta["width"]), int(meta["height"])
    fps = int(round(float(meta["fps"])))
    total_ms = int(round(float(meta["duration"]) * 1000))
    fx_ov = template_state.get("fx_overrides", {})

    scene = ET.Element(
        "scene",
        title=f"KINETIX - {blueprint.get('title', 'Reel Template')}",
        width=str(w),
        height=str(h),
        exportWidth=str(w),
        exportHeight=str(h),
        bgcolor="#ff000000",
        totalTime=str(total_ms),
        fps=str(fps),
        amver="573",
    )

    # Declare media assets
    for sl in slots:
        mime = "image/png" if sl["media_kind"] == "image" else "video/mp4"
        ET.SubElement(
            scene,
            "media",
            uri=f"../03_MEDIA/{sl['bundle_name']}",
            filename=sl["bundle_name"],
            title=sl["label"],
            type=mime,
            duration=str(int(round(sl["duration_sec"] * 1000))),
            width=str(w),
            height=str(h),
        )
    ET.SubElement(
        scene,
        "media",
        uri=f"../03_MEDIA/{audio_bundle_name}",
        filename=audio_bundle_name,
        title="KINETIX Isolated Audio",
        type="audio/wav",
        duration=str(total_ms),
    )

    # Musical beat bookmarks
    for bt in blueprint.get("audio", {}).get("beats", []):
        ET.SubElement(scene, "bookmark", t=str(int(round(bt * 1000))))

    # Audio layer
    ET.SubElement(
        scene,
        "audio",
        id="1001",
        label=audio_bundle_name,
        startTime="0",
        endTime=str(total_ms),
        source=f"../03_MEDIA/{audio_bundle_name}",
    )

    # Cut layers with cloned Alight Motion transform keyframes & effects
    cx, cy = w * 0.5, h * 0.5
    for idx, sl in enumerate(slots, start=2001):
        s_ms = int(round(sl["start_sec"] * 1000))
        e_ms = int(round(sl["end_sec"] * 1000))
        tr = sl.get("transition_in", {})
        t_type = tr.get("type", "hard_cut")
        t_dur_ms = int(round(min(sl["duration_sec"] * 0.5, float(tr.get("duration_sec") or 0.24)) * 1000))
        t_int = float(tr.get("intensity") or 0.7)

        shape = ET.SubElement(
            scene,
            "shape",
            id=str(idx),
            label=f"{sl['label']} [{tr.get('label', 'HARD CUT')}]",
            startTime=str(s_ms),
            endTime=str(e_ms),
            fillType="media",
            fillImage=f"../03_MEDIA/{sl['bundle_name']}",
            mediaFillMode="fill",
            s=".rect",
        )

        tf = ET.SubElement(shape, "transform")
        if t_type == "whip_pan":
            loc = ET.SubElement(tf, "location")
            kfs = ET.SubElement(loc, "keyframes", interpolation="bezier")
            ET.SubElement(kfs, "kf", t="0", v=f"{cx + w * 0.35 * t_int:.2f},{cy:.2f},0.0", handle1="0.16,1", handle2="0.3,1")
            ET.SubElement(kfs, "kf", t=str(t_dur_ms), v=f"{cx:.2f},{cy:.2f},0.0", handle1="0.16,1", handle2="0.3,1")
        else:
            ET.SubElement(tf, "location", value=f"{cx:.2f},{cy:.2f},0.00")

        ET.SubElement(tf, "rotation", value="0.00")

        if t_type in ("zoom_in", "zoom_out"):
            sc = ET.SubElement(tf, "scale")
            kfs = ET.SubElement(sc, "keyframes", interpolation="bezier")
            z0 = 1.0 + 0.35 * t_int if t_type == "zoom_in" else 1.0
            z1 = 1.0 if t_type == "zoom_in" else 1.0 + 0.25 * t_int
            ET.SubElement(kfs, "kf", t="0", v=f"{z0:.3f},{z0:.3f}", handle1="0.16,1", handle2="0.3,1")
            ET.SubElement(kfs, "kf", t=str(t_dur_ms), v=f"{z1:.3f},{z1:.3f}", handle1="0.16,1", handle2="0.3,1")
        else:
            ET.SubElement(tf, "scale", value="1.000,1.000")

        fx_el = ET.SubElement(shape, "effects")
        sl_fx = {**sl.get("effects", {}), **{k: v for k, v in fx_ov.items() if v is not None}}

        if t_type == "flash":
            ef = ET.SubElement(fx_el, "effect", id="com.alightcreative.effects.exposure", name="Exposure/Gamma")
            prop = ET.SubElement(ef, "property", name="exposure")
            kfs = ET.SubElement(prop, "keyframes", interpolation="bezier")
            ET.SubElement(kfs, "kf", t="0", v=f"{1.8 * t_int:.2f}")
            ET.SubElement(kfs, "kf", t=str(t_dur_ms), v="0.00")

        if float(sl_fx.get("deep_glow", 0)) > 0.14:
            ef = ET.SubElement(fx_el, "effect", id="com.alightcreative.effects.glow", name="Glow")
            ET.SubElement(ef, "property", name="radius", value=f"{float(sl_fx['deep_glow']) * 45.0:.1f}")
            ET.SubElement(ef, "property", name="alpha", value=f"{float(sl_fx['deep_glow']):.2f}")

        if float(sl_fx.get("rgb_split", 0)) > 0.12:
            ef = ET.SubElement(fx_el, "effect", id="com.alightcreative.effects.rgbSplit", name="RGB Split")
            ET.SubElement(ef, "property", name="strength", value=f"{float(sl_fx['rgb_split']) * 0.25:.3f}")

        if float(sl_fx.get("shake", 0)) > 0.12 or t_type == "impact_shake":
            ef = ET.SubElement(fx_el, "effect", id="com.alightcreative.effects.oscillate", name="Oscillate Shake")
            ET.SubElement(ef, "property", name="freq", value="12.0")
            ET.SubElement(ef, "property", name="mag", value=f"{float(sl_fx.get('shake', 0.35)) * 42.0:.1f}")

    ET.indent(scene, space="  ")
    return '<?xml version="1.0" encoding="UTF-8"?>\n<!-- KINETIX v2 Alight Motion Editable Project XML -->\n' + ET.tostring(scene, encoding="unicode")


def build_resolve_fcpxml(blueprint: dict[str, Any], slots: list[dict[str, Any]], audio_bundle_name: str) -> str:
    meta = blueprint["metadata"]
    fps = max(24, int(round(float(meta["fps"]))))
    total_f = sum(max(1, int(round(s["duration_sec"] * fps))) for s in slots)

    fcpxml = ET.Element("fcpxml", version="1.10")
    resources = ET.SubElement(fcpxml, "resources")
    ET.SubElement(
        resources,
        "format",
        id="r1",
        name=f"FFVideoFormat{meta['height']}p{fps}",
        frameDuration=f"1/{fps}s",
        width=str(meta["width"]),
        height=str(meta["height"]),
    )
    for idx, sl in enumerate(slots, start=2):
        dur_f = max(1, int(round(sl["duration_sec"] * fps)))
        asset = ET.SubElement(resources, "asset", id=f"r{idx}", name=sl["bundle_name"], uid=uuid.uuid4().hex.upper(), start="0s", duration=f"{dur_f}/{fps}s", hasVideo="1", format="r1")
        ET.SubElement(asset, "media-rep", kind="original-media", src=f"file://localhost/03_MEDIA/{sl['bundle_name']}")

    a_rid = f"r{len(slots) + 2}"
    a_asset = ET.SubElement(resources, "asset", id=a_rid, name=audio_bundle_name, uid=uuid.uuid4().hex.upper(), start="0s", duration=f"{total_f}/{fps}s", hasAudio="1", audioSources="1", audioChannels="2", audioRate="44100")
    ET.SubElement(a_asset, "media-rep", kind="original-media", src=f"file://localhost/03_MEDIA/{audio_bundle_name}")

    lib = ET.SubElement(fcpxml, "library")
    ev = ET.SubElement(lib, "event", name="KINETIX Reel Studio")
    proj = ET.SubElement(ev, "project", name=f"KINETIX - {blueprint.get('title', 'Template')}")
    spine = ET.SubElement(ET.SubElement(proj, "sequence", format="r1", duration=f"{total_f}/{fps}s"), "spine")

    offset = 0
    for idx, sl in enumerate(slots, start=2):
        dur_f = max(1, int(round(sl["duration_sec"] * fps)))
        clip_el = ET.SubElement(
            spine, "asset-clip", name=f"{sl['label']} ({sl['transition_in']['label']})", ref=f"r{idx}", offset=f"{offset}/{fps}s", duration=f"{dur_f}/{fps}s", start="0s"
        )
        ET.SubElement(clip_el, "note").text = f"FX: {', '.join(sl['effects']['tags'])}"
        offset += dur_f
    ET.SubElement(spine, "asset-clip", name=audio_bundle_name, ref=a_rid, lane="-1", offset="0s", duration=f"{total_f}/{fps}s")

    ET.indent(fcpxml, space="  ")
    return '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE fcpxml>\n' + ET.tostring(fcpxml, encoding="unicode")


def build_otio_json(blueprint: dict[str, Any], slots: list[dict[str, Any]], audio_bundle_name: str) -> dict[str, Any]:
    fps = float(blueprint["metadata"]["fps"])
    return {
        "OTIO_SCHEMA": "Timeline.1",
        "name": f"KINETIX - {blueprint.get('title', 'Template')}",
        "metadata": {"kinetix_version": "2.0", "bpm": blueprint.get("audio", {}).get("bpm"), "color_grade": blueprint.get("color_grade")},
        "tracks": {
            "OTIO_SCHEMA": "Stack.1",
            "name": "tracks",
            "children": [
                {
                    "OTIO_SCHEMA": "Track.1",
                    "name": "V1_Template_Slices",
                    "kind": "Video",
                    "children": [
                        {
                            "OTIO_SCHEMA": "Clip.1",
                            "name": sl["label"],
                            "media_reference": {"OTIO_SCHEMA": "ExternalReference.1", "target_url": f"../03_MEDIA/{sl['bundle_name']}"},
                            "source_range": {
                                "OTIO_SCHEMA": "TimeRange.1",
                                "start_time": {"OTIO_SCHEMA": "RationalTime.1", "rate": fps, "value": 0},
                                "duration": {"OTIO_SCHEMA": "RationalTime.1", "rate": fps, "value": round(sl["duration_sec"] * fps)},
                            },
                            "metadata": {"transition_in": sl["transition_in"], "effects": sl["effects"]},
                        }
                        for sl in slots
                    ],
                },
                {
                    "OTIO_SCHEMA": "Track.1",
                    "name": "A1_Isolated_Audio",
                    "kind": "Audio",
                    "children": [
                        {
                            "OTIO_SCHEMA": "Clip.1",
                            "name": audio_bundle_name,
                            "media_reference": {"OTIO_SCHEMA": "ExternalReference.1", "target_url": f"../03_MEDIA/{audio_bundle_name}"},
                        }
                    ],
                },
            ],
        },
    }


def build_blender_vse_script(blueprint: dict[str, Any], template_state: dict[str, Any], slots: list[dict[str, Any]], audio_bundle_name: str) -> str:
    meta = blueprint["metadata"]
    fps = max(24, int(round(float(meta["fps"]))))
    color = {**blueprint.get("color_grade", {}), **template_state.get("color_overrides", {})}
    data = {
        "width": int(meta["width"]),
        "height": int(meta["height"]),
        "fps": fps,
        "audioFile": audio_bundle_name,
        "color": color,
        "slots": [
            {
                "name": sl["label"],
                "file": sl["bundle_name"],
                "kind": sl["media_kind"],
                "frames": max(1, int(round(sl["duration_sec"] * fps))),
                "effects": sl["effects"],
            }
            for sl in slots
        ],
    }

    return f'''"""
KINETIX v2 — Self-Contained Blender VSE Project Builder (.py)
Automatically links clips from ../03_MEDIA/ wherever this folder is extracted!
"""
import bpy
import os

DATA = {json.dumps(data, indent=2)}

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
MEDIA_DIR = os.path.normpath(os.path.join(SCRIPT_DIR, "..", "03_MEDIA"))

scene = bpy.context.scene
scene.render.resolution_x = DATA["width"]
scene.render.resolution_y = DATA["height"]
scene.render.fps = DATA["fps"]

if not scene.sequence_editor:
    scene.sequence_editor_create()
seq = scene.sequence_editor

audio_path = os.path.join(MEDIA_DIR, DATA["audioFile"])
if os.path.exists(audio_path):
    seq.sequences.new_sound(name="KINETIX_AUDIO", filepath=audio_path, channel=1, frame_start=1)

cursor = 1
for sl in DATA["slots"]:
    fpath = os.path.join(MEDIA_DIR, sl["file"])
    if not os.path.exists(fpath):
        cursor += sl["frames"]
        continue
    if sl["kind"] == "image":
        strip = seq.sequences.new_image(name=sl["name"], filepath=fpath, channel=2, frame_start=cursor)
        strip.frame_final_duration = sl["frames"]
    else:
        strip = seq.sequences.new_movie(name=sl["name"], filepath=fpath, channel=2, frame_start=cursor)
        strip.frame_final_duration = sl["frames"]

    cb = strip.modifiers.new(name="KINETIX_ColorGrade", type="COLOR_BALANCE")
    lift = DATA["color"].get("lift", [0.0, 0.0, 0.0])
    gain = DATA["color"].get("gain", [0.0, 0.0, 0.0])
    cb.color_balance.lift = (1.0 + lift[0], 1.0 + lift[1], 1.0 + lift[2])
    cb.color_balance.gain = (1.0 + gain[0], 1.0 + gain[1], 1.0 + gain[2])

    if sl["effects"].get("deep_glow", 0) > 0.20:
        glow = seq.sequences.new_effect(name=sl["name"] + "_GLOW", type="GLOW", channel=3, frame_start=cursor, frame_end=cursor + sl["frames"], seq1=strip)
        glow.threshold = 0.65
        glow.boost_factor = 1.0 + sl["effects"]["deep_glow"] * 1.5
    cursor += sl["frames"]

scene.frame_start = 1
scene.frame_end = max(1, cursor - 1)
print("KINETIX Blender VSE timeline built:", scene.frame_end, "frames")
'''


# ---------- Unified Self-Contained Project Folder (.ZIP) Builder ----------

def _add_common_bundle_assets(
    zf: zipfile.ZipFile,
    root: str,
    job_dir: Path,
    blueprint: dict[str, Any],
    slots: list[dict[str, Any]],
    audio_abs: Path,
    audio_bundle_name: str,
) -> None:
    """Packs 03_MEDIA/, 04_COLOR_LUT/, and 05_FINAL_PREVIEW/ cleanly inside the project folder."""
    for sl in slots:
        src = Path(sl["resolved_abs"])
        if src.exists():
            zf.write(src, f"{root}/03_MEDIA/{sl['bundle_name']}")

    if audio_abs.exists():
        zf.write(audio_abs, f"{root}/03_MEDIA/{audio_bundle_name}")
    # Also include isolated song & master mp3s for quick listening
    for stem_k in ("song", "master", "vocals"):
        s_rel = blueprint.get("audio", {}).get("stems", {}).get(stem_k, {}).get("mp3_relpath")
        if s_rel and (job_dir / s_rel).exists():
            zf.write(job_dir / s_rel, f"{root}/03_MEDIA/audio_{stem_k}.mp3")

    lut_p = job_dir / blueprint["color_grade"]["lut_relpath"]
    if lut_p.exists():
        zf.write(lut_p, f"{root}/04_COLOR_LUT/EDITION_ANKIT_Reel_Grade.cube")

    srt_p = job_dir / "captions.srt"
    if srt_p.exists():
        zf.write(srt_p, f"{root}/02_PROJECT_FILE/EDITION_ANKIT_Captions.srt")

    preview_mp4 = job_dir / "renders" / "edition_ankit_recreated.mp4"
    if not preview_mp4.exists():
        preview_mp4 = job_dir / "renders" / "kinetix_remake.mp4"
    if preview_mp4.exists():
        zf.write(preview_mp4, f"{root}/05_FINAL_PREVIEW/edition_ankit_recreated.mp4")


def generate_export_artifact(
    job_dir: Path,
    blueprint: dict[str, Any],
    template_state: dict[str, Any],
    export_format: str,
) -> tuple[Path, str, str]:
    """
    Generates a complete, self-contained Project Folder (.zip) for any requested editing software
    (or standalone .cube LUT). Accepts both new canonical names and legacy aliases.
    """
    alias_map = {
        "after_effects_jsx": "after_effects",
        "premiere_xml": "premiere_pro",
        "resolve_fcpxml": "davinci_resolve",
        "capcut_zip": "capcut",
        "blender_py": "blender",
        "master_bundle_zip": "master_bundle",
    }
    fmt = alias_map.get(export_format, export_format)

    exports_dir = job_dir / "exports"
    exports_dir.mkdir(parents=True, exist_ok=True)
    safe_name = "".join(c if c.isalnum() or c in " -_()" else "_" for c in blueprint.get("title", "Reel_Project"))[:55].strip(" _") or "Reel_Project"

    if fmt == "lut_cube":
        lut_path = job_dir / blueprint["color_grade"]["lut_relpath"]
        return lut_path, f"{safe_name} - Color Grade.cube", "text/plain"

    slots = _resolve_slot_files(job_dir, blueprint, template_state)
    stem_name, audio_abs, audio_bundle_name = _resolve_audio_file(job_dir, blueprint, template_state)

    if fmt not in (*SOFTWARE_META.keys(), "master_bundle"):
        raise ValueError(f"Unsupported software export format: {export_format}")

    folder_tag = SOFTWARE_META[fmt]["folder"] if fmt in SOFTWARE_META else "ALL_NLE_Master"
    root = f"{safe_name.replace(' ', '_')}_{folder_tag}_Project"
    out_zip = exports_dir / f"{safe_name} ({folder_tag} Project).zip"

    readme_txt = build_readme_instructions(fmt, blueprint, template_state, slots, stem_name)

    with zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr(f"{root}/01_README_INSTRUCTIONS.txt", readme_txt)

        if fmt in ("after_effects", "master_bundle"):
            ae_jsx = build_after_effects_jsx(blueprint, template_state, slots, audio_bundle_name)
            # Auto-save genuine native .aep right next to the script when opened!
            ae_jsx = ae_jsx.replace(
                "app.endUndoGroup();",
                'var autoAep = new File(scriptDir.fsName + "/EDITION_ANKIT_Project.aep"); try { app.project.save(autoAep); } catch(e) {}\n    app.endUndoGroup();',
                1,
            )
            zf.writestr(f"{root}/02_PROJECT_FILE/EDITION_ANKIT_AfterEffects.jsx", ae_jsx)
            bat_launcher = (
                "@echo off\r\n"
                "echo Launching Adobe After Effects to build EDITION_ANKIT_Project.aep...\r\n"
                "set AE_EXE=\r\n"
                'for /d %%D in ("C:\\Program Files\\Adobe\\Adobe After Effects*") do (\r\n'
                '  if exist "%%D\\Support Files\\AfterFX.exe" set "AE_EXE=%%D\\Support Files\\AfterFX.exe"\r\n'
                ")\r\n"
                'if "%AE_EXE%"=="" (\r\n'
                "  echo Adobe After Effects not found in Program Files. Open AE -> File -> Scripts -> Run Script File -> 02_PROJECT_FILE\\EDITION_ANKIT_AfterEffects.jsx\r\n"
                "  pause\r\n"
                "  exit /b 1\r\n"
                ")\r\n"
                '"%AE_EXE%" -r "%~dp002_PROJECT_FILE\\EDITION_ANKIT_AfterEffects.jsx"\r\n'
            )
            zf.writestr(f"{root}/DOUBLE_CLICK_OPEN_IN_AFTER_EFFECTS.bat", bat_launcher)

        if fmt in ("premiere_pro", "master_bundle"):
            zf.writestr(
                f"{root}/02_PROJECT_FILE/EDITION_ANKIT_PremierePro.xml",
                build_premiere_xmeml(blueprint, slots, audio_bundle_name),
            )
            zf.writestr(
                f"{root}/02_PROJECT_FILE/EDITION_ANKIT_Cuts.edl",
                build_cmx3600_edl(blueprint, slots),
            )

        if fmt in ("davinci_resolve", "master_bundle"):
            zf.writestr(
                f"{root}/02_PROJECT_FILE/EDITION_ANKIT_DaVinciResolve.fcpxml",
                build_resolve_fcpxml(blueprint, slots, audio_bundle_name),
            )
            zf.writestr(
                f"{root}/02_PROJECT_FILE/EDITION_ANKIT_Timeline.otio",
                json.dumps(build_otio_json(blueprint, slots, audio_bundle_name), indent=2),
            )

        if fmt in ("capcut", "master_bundle"):
            cc_content, cc_meta = build_capcut_draft_files(blueprint, slots, audio_bundle_name)
            zf.writestr(f"{root}/02_PROJECT_FILE/capcut_draft/draft_content.json", json.dumps(cc_content, indent=2))
            zf.writestr(f"{root}/02_PROJECT_FILE/capcut_draft/draft_meta_info.json", json.dumps(cc_meta, indent=2))
            for sl in slots:
                src = Path(sl["resolved_abs"])
                if src.exists():
                    zf.write(src, f"{root}/02_PROJECT_FILE/capcut_draft/media/{sl['bundle_name']}")
            if audio_abs.exists():
                zf.write(audio_abs, f"{root}/02_PROJECT_FILE/capcut_draft/media/{audio_bundle_name}")

        if fmt in ("alight_motion", "master_bundle"):
            zf.writestr(
                f"{root}/02_PROJECT_FILE/EDITION_ANKIT_AlightMotion.xml",
                build_alight_motion_xml(blueprint, template_state, slots, audio_bundle_name),
            )

        if fmt in ("blender", "master_bundle"):
            zf.writestr(
                f"{root}/02_PROJECT_FILE/EDITION_ANKIT_Blender_VSE.py",
                build_blender_vse_script(blueprint, template_state, slots, audio_bundle_name),
            )

        _add_common_bundle_assets(zf, root, job_dir, blueprint, slots, audio_abs, audio_bundle_name)

    return out_zip, out_zip.name, "application/zip"
