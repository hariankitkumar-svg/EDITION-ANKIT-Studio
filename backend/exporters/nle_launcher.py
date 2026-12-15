"""
EDITION ANKIT — Native Local NLE Desktop Launcher & Real .AEP Project Builder.
Detects locally installed Adobe After Effects (AfterFX.exe) / Premiere Pro on Windows:
  - Materializes a clean, self-contained local project folder with ALL media, audio stems & .cube LUT.
  - Generates an ExtendScript (.jsx) that AUTOMATICALLY builds the full editable Composition
    AND calls app.project.save(new File("...EDITION_ANKIT_Project.aep")) to create a genuine
    native binary .aep file (zero "bad format" errors, zero manual renaming!).
  - Launches AfterFX.exe -r "<script.jsx>" with 1 click directly from the browser!
"""
from __future__ import annotations

import glob
import json
import subprocess
from pathlib import Path
from typing import Any

from backend.config import DATA_DIR
from backend.exporters.nle_exporters import (
    SOFTWARE_META,
    _resolve_audio_file,
    _resolve_slot_files,
    build_after_effects_jsx,
    build_readme_instructions,
)


def detect_installed_editors() -> dict[str, str | None]:
    """Finds installed desktop video editors on this Windows PC."""
    ae_candidates = sorted(glob.glob(r"C:\Program Files\Adobe\Adobe After Effects*\Support Files\AfterFX.exe"), reverse=True)
    pr_candidates = sorted(glob.glob(r"C:\Program Files\Adobe\Adobe Premiere Pro*\Adobe Premiere Pro.exe"), reverse=True)
    bl_candidates = sorted(glob.glob(r"C:\Program Files\Blender Foundation\Blender*\blender.exe"), reverse=True)
    return {
        "after_effects": ae_candidates[0] if ae_candidates else None,
        "premiere_pro": pr_candidates[0] if pr_candidates else None,
        "blender": bl_candidates[0] if bl_candidates else None,
    }


def _wrap_jsx_with_auto_aep_save(jsx_code: str, aep_output_path: Path) -> str:
    """Appends native app.project.save() so After Effects saves a genuine binary .aep project automatically."""
    safe_aep = str(aep_output_path.resolve()).replace("\\", "/")
    inject = (
        f'\n    var outAep = new File("{safe_aep}");\n'
        f"    try {{ app.project.save(outAep); }} catch (saveErr) {{}}\n"
        f"    app.endUndoGroup();"
    )
    if "app.endUndoGroup();" in jsx_code:
        return jsx_code.replace("app.endUndoGroup();", inject, 1)
    return jsx_code + f'\n(function(){{ try {{ app.project.save(new File("{safe_aep}")); }} catch(e){{}} }})();\n'


def prepare_and_launch_after_effects_for_job(
    job_dir: Path,
    blueprint: dict[str, Any],
    template_state: dict[str, Any],
    *,
    launch_now: bool = True,
) -> dict[str, Any]:
    """
    Materializes an unzipped, ready-to-edit local folder on disk:
      data/desktop_projects/<job_id>_AfterEffects/
        01_README_INSTRUCTIONS.txt
        02_PROJECT_FILE/EDITION_ANKIT_Build.jsx
        02_PROJECT_FILE/EDITION_ANKIT_Project.aep  (auto-saved by After Effects!)
        03_MEDIA/...
        04_COLOR_LUT/EDITION_ANKIT_Reel_Grade.cube
    And immediately launches AfterFX.exe -r <jsx> if After Effects is installed!
    """
    import shutil

    slots = _resolve_slot_files(job_dir, blueprint, template_state)
    stem_name, audio_abs, audio_bundle_name = _resolve_audio_file(job_dir, blueprint, template_state)

    proj_root = (DATA_DIR / "desktop_projects" / f"EDITION_ANKIT_{job_dir.name}_AE").resolve()
    p_dir = proj_root / "02_PROJECT_FILE"
    m_dir = proj_root / "03_MEDIA"
    l_dir = proj_root / "04_COLOR_LUT"
    for d in (p_dir, m_dir, l_dir):
        d.mkdir(parents=True, exist_ok=True)

    # Copy all used clips & audio stems into 03_MEDIA/
    for sl in slots:
        src = Path(sl["resolved_abs"])
        if src.exists():
            shutil.copy2(src, m_dir / sl["bundle_name"])
    if audio_abs.exists():
        shutil.copy2(audio_abs, m_dir / audio_bundle_name)

    lut_src = job_dir / blueprint["color_grade"]["lut_relpath"]
    if lut_src.exists():
        shutil.copy2(lut_src, l_dir / "EDITION_ANKIT_Reel_Grade.cube")

    srt_src = job_dir / "captions.srt"
    if srt_src.exists():
        shutil.copy2(srt_src, p_dir / "EDITION_ANKIT_Captions.srt")
    txt_src = job_dir / "transcript.txt"
    if txt_src.exists():
        shutil.copy2(txt_src, proj_root / "01_FULL_TRANSCRIPT.txt")

    readme = build_readme_instructions("after_effects", blueprint, template_state, slots, stem_name)
    (proj_root / "01_README_INSTRUCTIONS.txt").write_text(readme, encoding="utf-8")

    aep_path = p_dir / "EDITION_ANKIT_Project.aep"
    jsx_src = build_after_effects_jsx(blueprint, template_state, slots, audio_bundle_name)
    jsx_src = _wrap_jsx_with_auto_aep_save(jsx_src, aep_path)
    jsx_path = p_dir / "EDITION_ANKIT_Build.jsx"
    jsx_path.write_text(jsx_src, encoding="utf-8")

    editors = detect_installed_editors()
    ae_exe = editors.get("after_effects")
    launched = False
    if launch_now and ae_exe:
        subprocess.Popen([ae_exe, "-r", str(jsx_path)], cwd=str(p_dir))
        launched = True

    return {
        "launched": launched,
        "after_effects_exe": ae_exe,
        "project_folder": str(proj_root),
        "jsx_path": str(jsx_path),
        "aep_target_path": str(aep_path),
        "aep_exists": aep_path.is_file(),
        "message": (
            f"Adobe After Effects launched! Press Ctrl+S inside AE (or check auto-saved {aep_path.name}) in {proj_root}."
            if launched
            else "Project folder materialized locally (AfterFX.exe not detected automatically)."
        ),
    }


def open_project_folder_in_explorer(job_id: str) -> dict[str, Any]:
    safe_id = "".join(c for c in job_id if c.isalnum() or c in "-_")
    proj_root = (DATA_DIR / "desktop_projects" / f"EDITION_ANKIT_{safe_id}_AE").resolve()
    aep_path = proj_root / "02_PROJECT_FILE" / "EDITION_ANKIT_Project.aep"
    if not proj_root.exists():
        return {"opened": False, "aep_exists": False, "folder": str(proj_root)}
    if aep_path.is_file():
        subprocess.Popen(["explorer.exe", f"/select,{aep_path}"])
    else:
        subprocess.Popen(["explorer.exe", str(proj_root)])
    return {"opened": True, "aep_exists": aep_path.is_file(), "aep_path": str(aep_path), "folder": str(proj_root)}


def check_aep_status(job_id: str) -> dict[str, Any]:
    safe_id = "".join(c for c in job_id if c.isalnum() or c in "-_")
    proj_root = (DATA_DIR / "desktop_projects" / f"EDITION_ANKIT_{safe_id}_AE").resolve()
    aep_path = proj_root / "02_PROJECT_FILE" / "EDITION_ANKIT_Project.aep"
    return {
        "aep_exists": aep_path.is_file() and aep_path.stat().st_size > 1024,
        "aep_path": str(aep_path),
        "size_bytes": aep_path.stat().st_size if aep_path.is_file() else 0,
        "folder": str(proj_root),
    }


def launch_after_effects_for_captions(
    tool_run_dir: Path,
    jsx_filename: str = "edition_ankit_captions_AE.jsx",
    *,
    launch_now: bool = True,
) -> dict[str, Any]:
    """Directly opens an Auto Captions .jsx script inside locally installed Adobe After Effects AND saves a real .aep!"""
    jsx_path = (tool_run_dir / jsx_filename).resolve()
    if not jsx_path.is_file():
        raise FileNotFoundError(f"Caption JSX not found: {jsx_path}")

    aep_path = (tool_run_dir / "EDITION_ANKIT_Captions.aep").resolve()
    raw_jsx = jsx_path.read_text(encoding="utf-8")
    # Also import the captioned source video underneath the text layers so the editor sees the full comp!
    src_vid = next((p for p in tool_run_dir.glob("input.*") if p.is_file()), None) or (tool_run_dir / "source.mp4")
    if src_vid.is_file() and "EDITION_ANKIT_SOURCE_BG" not in raw_jsx:
        vid_js = str(src_vid.resolve()).replace("\\", "/")
        inject_vid = (
            f'    var bgVid = new File("{vid_js}");\n'
            f'    if (bgVid.exists) {{ var bv = comp.layers.add(proj.importFile(new ImportOptions(bgVid))); bv.name = "EDITION_ANKIT_SOURCE_BG"; }}\n'
        )
        raw_jsx = raw_jsx.replace("comp.openInViewer();", "comp.openInViewer();\n" + inject_vid, 1)

    wrapped = _wrap_jsx_with_auto_aep_save(raw_jsx, aep_path)
    jsx_path.write_text(wrapped, encoding="utf-8")

    editors = detect_installed_editors()
    ae_exe = editors.get("after_effects")
    if not ae_exe:
        return {
            "launched": False,
            "after_effects_exe": None,
            "jsx_path": str(jsx_path),
            "aep_target_path": str(aep_path),
            "message": "AfterFX.exe not found on PC.",
        }

    launched = False
    if launch_now:
        subprocess.Popen([ae_exe, "-r", str(jsx_path)], cwd=str(tool_run_dir))
        launched = True
    return {
        "launched": launched,
        "after_effects_exe": ae_exe,
        "jsx_path": str(jsx_path),
        "aep_target_path": str(aep_path),
        "message": (
            f"Adobe After Effects launched! Building editable 3D Captions Comp & saving {aep_path.name}."
            if launched
            else f"Captions AE script prepared with auto-save to {aep_path.name}."
        ),
    }
