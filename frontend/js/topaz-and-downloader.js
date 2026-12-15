/**
 * EDITION ANKIT — Topaz AI Photo & Video Enhancement Studio + 4K Multi-Resolution
 * Video & 1-Click Spotify HQ Music Downloader + Global Live Speed/Progress Dock
 * + Site-Wide Original Title Filename Helper.
 */
(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ── 1. SITE-WIDE ORIGINAL TITLE FILENAME HELPER ──────────────────────────
  function cleanDownloadName(rawTitle, suffix = "", ext = "mp4") {
    let base = String(rawTitle || "").trim();
    if (base.includes("/") || base.includes("\\")) {
      base = base.split(/[/\\]/).pop() || base;
    }
    base = base.replace(/\.[A-Za-z0-9]{2,5}$/, "");
    base = base.replace(/[<>:"/\\|?*\x00-\x1f]+/g, " - ").replace(/\s+/g, " ").trim();
    if (!base || /^(input|source|file|edition_ankit|kinetix)/i.test(base)) {
      base = base.replace(/^(edition_ankit_|EDITION_ANKIT_)/, "") || "Media";
    }
    base = base.slice(0, 95).trim();
    const suf = suffix ? ` ${suffix.trim()}` : "";
    const cleanExt = String(ext || "mp4").replace(/^\./, "").toLowerCase();
    return `${base}${suf}.${cleanExt}`;
  }

  function withDlParam(url, filename) {
    if (!url || !filename) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}dl=${encodeURIComponent(filename)}`;
  }

  window.EA_CLEAN_DL = cleanDownloadName;
  window.EA_DL_URL = withDlParam;

  // ── 2. GLOBAL FLOATING LIVE DOWNLOAD & RENDER SPEED HUD ──────────────────
  const activeJobs = new Map(); // id -> {id, kind, title, percent, speed_str, size_str, eta_str, phase, status, saveUrl, saveName}

  function ensureDock() {
    let dock = $("#ea-live-dl-dock");
    if (dock) return dock;
    const style = document.createElement("style");
    style.textContent = `
      .ea-dl-dock {
        position: fixed;
        right: 18px;
        bottom: 58px;
        width: min(370px, calc(100vw - 28px));
        z-index: 950;
        display: flex;
        flex-direction: column;
        gap: 10px;
        pointer-events: none;
      }
      .ea-dl-card {
        pointer-events: auto;
        background: #EEEDE9;
        border: 1px solid rgba(255,255,255,0.75);
        border-radius: 18px;
        padding: 12px 14px;
        color: #232428;
        box-shadow:
          inset 0 1.5px 0 #FFFFFF,
          8px 16px 28px rgba(60, 58, 52, 0.24),
          -4px -4px 12px rgba(255, 255, 255, 0.88);
        font-family: Inter, sans-serif;
      }
      .ea-dl-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;
      }
      .ea-dl-title {
        font-size: 0.78rem;
        font-weight: 800;
        color: #1F2024;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex: 1;
      }
      .ea-dl-close {
        border: none;
        background: #DFDED9;
        color: #3A3B40;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        cursor: pointer;
        font-weight: 800;
        font-size: 0.72rem;
      }
      .ea-dl-track {
        height: 10px;
        border-radius: 20px;
        background: #D9D8D3;
        box-shadow: inset 0 2px 5px rgba(80,76,68,.35), 0 1px 0 #FFF;
        overflow: hidden;
        margin: 6px 0;
      }
      .ea-dl-fill {
        height: 100%;
        border-radius: 20px;
        background: linear-gradient(90deg, #FD7979, #E35B5B);
        transition: width 0.25s ease;
      }
      .ea-dl-stats {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.68rem;
        font-weight: 700;
        color: #55544F;
        gap: 8px;
      }
      .ea-dl-speed {
        color: #D95050;
        font-weight: 800;
      }
      /* Topaz & Pro Downloader Workspace Styles */
      .tpz-grid {
        display: grid;
        grid-template-columns: 1.05fr 1fr;
        gap: 14px;
        margin-top: 10px;
      }
      @media (max-width: 920px) { .tpz-grid { grid-template-columns: 1fr; } }
      .tpz-panel {
        background: #EAE9E4;
        border: 1px solid rgba(255,255,255,0.68);
        border-radius: 18px;
        padding: 14px 16px;
        box-shadow: inset 0 1px 0 #FFF, 4px 8px 16px rgba(70,68,60,0.12), -3px -3px 10px rgba(255,255,255,0.82);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .tpz-panel-title {
        font-size: 0.70rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        color: #3A3B40;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .tpz-slider-row {
        display: grid;
        grid-template-columns: 148px 1fr 42px;
        align-items: center;
        gap: 10px;
        font-size: 0.73rem;
        font-weight: 700;
        color: #2B2C30;
      }
      .tpz-slider-row output {
        text-align: right;
        font-family: monospace;
        font-size: 0.72rem;
        color: #D95050;
        font-weight: 800;
      }
      .tpz-face-box {
        padding: 10px 12px;
        border-radius: 14px;
        background: #DFDED9;
        box-shadow: inset 0 3px 6px rgba(88,84,76,0.25), 0 1px 0 #FFF;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .dl-probe-card {
        display: grid;
        grid-template-columns: 200px 1fr;
        gap: 16px;
        padding: 14px;
        border-radius: 18px;
        background: #EAE9E4;
        border: 1px solid rgba(255,255,255,0.7);
        box-shadow: inset 0 1px 0 #FFF, 5px 10px 18px rgba(70,68,60,0.14);
        margin-top: 12px;
        align-items: start;
      }
      @media (max-width: 720px) { .dl-probe-card { grid-template-columns: 1fr; } }
      .dl-probe-thumb {
        width: 100%;
        border-radius: 12px;
        aspect-ratio: 16/9;
        object-fit: cover;
        background: #CCC;
      }
      .dl-q-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 8px;
      }
      .dl-q-btn {
        border: 1px solid rgba(255,255,255,0.72);
        border-radius: 22px;
        padding: 7px 13px;
        font-size: 0.74rem;
        font-weight: 800;
        cursor: pointer;
        background: #EEEDE9;
        color: #232428;
        box-shadow: inset 0 1px 0 #FFF, 3px 6px 12px rgba(70,68,60,0.15);
      }
      .dl-q-btn.is-4k {
        border-color: #FD7979;
        color: #B83B3B;
      }
      .dl-q-btn.active {
        background: linear-gradient(180deg, #FD7979, #D95050) !important;
        color: #FFFFFF !important;
      }
    `;
    document.head.appendChild(style);
    dock = document.createElement("div");
    dock.id = "ea-live-dl-dock";
    dock.className = "ea-dl-dock";
    document.body.appendChild(dock);
    return dock;
  }

  function renderDock() {
    const dock = ensureDock();
    if (!activeJobs.size) {
      dock.innerHTML = "";
      return;
    }
    dock.innerHTML = Array.from(activeJobs.values())
      .map((j) => {
        const pct = Math.max(0, Math.min(100, Number(j.percent || 0)));
        const sizeInfo = j.downloaded_str ? `${j.downloaded_str}${j.total_str ? ` / ${j.total_str}` : ""}` : "";
        const etaInfo = j.eta_str && j.status !== "completed" ? ` · ETA ${j.eta_str}` : "";
        return `
          <div class="ea-dl-card">
            <div class="ea-dl-top">
              <span class="ea-dl-title" title="${esc(j.title)}">${j.kind === "enhance" ? "✦ " : "↓ "}${esc(j.title)}</span>
              <button type="button" class="ea-dl-close" data-dock-close="${esc(j.id)}" title="Dismiss">✕</button>
            </div>
            <div class="ea-dl-track"><div class="ea-dl-fill" style="width:${pct}%"></div></div>
            <div class="ea-dl-stats mono">
              <span>${pct.toFixed(0)}% · ${esc(j.phase || j.status)}</span>
              <span class="ea-dl-speed">${esc(j.speed_str || "")}${esc(etaInfo)}</span>
            </div>
            ${sizeInfo ? `<div class="mono" style="font-size:0.65rem;color:#666;margin-top:3px;">${esc(sizeInfo)}</div>` : ""}
            ${j.saveUrl && j.status === "completed" ? `
              <div style="margin-top:8px;display:flex;justify-content:flex-end;">
                <a class="btn-cobalt btn-xs" href="${esc(j.saveUrl)}" download="${esc(j.saveName)}" style="text-decoration:none;">↓ Save "${esc(j.saveName.slice(0, 32))}"</a>
              </div>` : ""}
          </div>`;
      })
      .join("");

    dock.querySelectorAll("[data-dock-close]").forEach((b) => {
      b.addEventListener("click", () => {
        activeJobs.delete(b.dataset.dockClose);
        renderDock();
      });
    });
  }

  window.EA_DOWNLOAD_HUD = {
    update(id, patch) {
      const prev = activeJobs.get(id) || { id, percent: 0, title: "Processing..." };
      activeJobs.set(id, { ...prev, ...patch });
      renderDock();
    },
    remove(id) {
      activeJobs.delete(id);
      renderDock();
    },
  };

  // Trigger browser native file save once completed
  function triggerBrowserSave(url, filename) {
    const a = document.createElement("a");
    a.href = withDlParam(url, filename);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // ── 3. TOPAZ AI PHOTO & VIDEO ENHANCEMENT WORKSTATION ────────────────────
  const TOPAZ_PROFILES = {
    proteus: { label: "Proteus — 6-Param Fine-Tune", rc: 42, rd: 72, sh: 56, rn: 34, dh: 45, aa: 44, hdr: 28, gr: 8 },
    artemis_hq: { label: "Artemis HQ — Crisp Natural 4K", rc: 28, rd: 82, sh: 64, rn: 24, dh: 50, aa: 48, hdr: 32, gr: 10 },
    artemis_lq: { label: "Artemis LQ — Low-Res & Compression Rescue", rc: 78, rd: 76, sh: 52, rn: 68, dh: 62, aa: 58, hdr: 36, gr: 12 },
    iris_face: { label: "Iris — Face & Portrait Master", rc: 46, rd: 68, sh: 44, rn: 42, dh: 58, aa: 38, hdr: 26, gr: 6 },
    gaia_cg: { label: "Gaia HQ — Text, Anime & CGI", rc: 35, rd: 88, sh: 72, rn: 38, dh: 70, aa: 64, hdr: 20, gr: 0 },
    nyx_denoise: { label: "Nyx — High-ISO & Night Cinema Denoise", rc: 54, rd: 62, sh: 42, rn: 86, dh: 48, aa: 36, hdr: 56, gr: 14 },
  };

  let tpzMode = "photo"; // photo | video
  let tpzModel = "proteus";

  function mountTopazEnhance(stageBody, resultBox, helpers) {
    const p = TOPAZ_PROFILES[tpzModel] || TOPAZ_PROFILES.proteus;
    const isVid = tpzMode === "video";

    stageBody.innerHTML = `
      ${helpers.busBanner || ""}
      <div class="pp-mode-bar" role="tablist">
        <button type="button" class="pp-mode-btn ${!isVid ? "active" : ""}" data-tpz-mode="photo">🖼 Topaz Photo AI (Real-ESRGAN x4v3 Neural)</button>
        <button type="button" class="pp-mode-btn ${isVid ? "active" : ""}" data-tpz-mode="video">🎬 Topaz Video AI (Proteus + Chronos 60/120 FPS)</button>
      </div>

      ${helpers.filePickerHTML(
        "tk-file-input",
        isVid ? "video/*" : "image/*,video/*",
        isVid
          ? "Upload Video (MP4 / MOV / WebM / MKV) — Full Topaz Proteus + Face Lock Enhancement"
          : "Upload Photo (JPG / PNG / WebP) or Video — Real-ESRGAN x4v3 Neural Super-Resolution"
      )}

      <div class="tpz-grid">
        <!-- LEFT COLUMN: AI MODEL, OUTPUT RESOLUTION, FACE IDENTITY LOCK, VIDEO MOTION -->
        <div class="tpz-panel">
          <div class="tpz-panel-title mono"><span>01 · TOPAZ AI MODEL &amp; OUTPUT RESOLUTION</span><span>ONNX NEURAL</span></div>

          <label class="mono" style="font-size:0.72rem;font-weight:700;display:flex;flex-direction:column;gap:4px;">
            AI ENHANCEMENT MODEL
            <select id="tpz-ai-model" class="tk-select">
              ${Object.entries(TOPAZ_PROFILES)
                .map(([k, v]) => `<option value="${k}" ${k === tpzModel ? "selected" : ""}>${esc(v.label)}</option>`)
                .join("")}
            </select>
          </label>

          <label class="mono" style="font-size:0.72rem;font-weight:700;display:flex;flex-direction:column;gap:4px;">
            TARGET UPSCALE / RESOLUTION
            <select id="tpz-target-res" class="tk-select">
              <option value="2x_neural" selected>2x Neural Super-Resolution (Recommended)</option>
              <option value="4k_2160p">4K Ultra HD (3840×2160)</option>
              <option value="2k_1440p">2K QHD (2560×1440)</option>
              <option value="1080p">Full HD (1920×1080)</option>
              <option value="4x_neural">4x Real-ESRGAN Max Detail</option>
              <option value="1x_master">1x Original Size (Detail &amp; Denoise Remaster)</option>
            </select>
          </label>

          <!-- STRICT FACE IDENTITY LOCK -->
          <div class="tpz-face-box">
            <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;font-size:0.76rem;font-weight:800;">
              <span>🛡 Face Identity &amp; Detail Lock (Never Alter Faces)</span>
              <input type="checkbox" id="tpz-face-lock" checked style="width:18px;height:18px;accent-color:#FD7979;" />
            </label>
            <div class="mono" style="font-size:0.67rem;color:#55544F;">
              Uses OpenCV YuNet 5-Landmark Neural Face Detection so facial geometry, eyes, lips &amp; natural skin stay 100% authentic without AI distortion.
            </div>
            <div class="tpz-slider-row">
              <span>Identity Protection</span>
              <input type="range" id="tpz-face-str" min="25" max="100" step="1" value="88" />
              <output id="out-tpz-face-str">88%</output>
            </div>
          </div>

          <!-- VIDEO-SPECIFIC CHRONOS FPS & STABILIZATION -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;" class="${isVid ? "" : "hidden"}" id="tpz-vid-extra">
            <label class="mono" style="font-size:0.70rem;font-weight:700;display:flex;flex-direction:column;gap:4px;">
              CHRONOS FPS BOOST
              <select id="tpz-fps" class="tk-select">
                <option value="original" selected>Keep Original FPS</option>
                <option value="60">60 FPS Smooth Motion</option>
                <option value="120">120 FPS Ultra Smooth</option>
              </select>
            </label>
            <label class="mono" style="font-size:0.70rem;font-weight:700;display:flex;flex-direction:column;gap:4px;">
              STABILIZATION
              <select id="tpz-stab" class="tk-select">
                <option value="off" selected>Off (Preserve Camera)</option>
                <option value="smooth">Smooth Handheld</option>
                <option value="lock">Cinema Tripod Lock</option>
              </select>
            </label>
          </div>
        </div>

        <!-- RIGHT COLUMN: 6-PARAMETER PROTEUS FINE-TUNE + HDR & GRAIN -->
        <div class="tpz-panel">
          <div class="tpz-panel-title mono">
            <span>02 · PROTEUS 6-PARAMETER FINE-TUNE</span>
            <button type="button" class="btn-soft btn-xs mono" id="tpz-reset-auto">Auto Estimate</button>
          </div>

          <div class="tpz-slider-row"><span>Revert Compression</span><input type="range" id="tpz-rc" min="0" max="100" value="${p.rc}" /><output>${p.rc}</output></div>
          <div class="tpz-slider-row"><span>Recover Detail</span><input type="range" id="tpz-rd" min="0" max="100" value="${p.rd}" /><output>${p.rd}</output></div>
          <div class="tpz-slider-row"><span>Sharpen</span><input type="range" id="tpz-sh" min="0" max="100" value="${p.sh}" /><output>${p.sh}</output></div>
          <div class="tpz-slider-row"><span>Reduce Noise</span><input type="range" id="tpz-rn" min="0" max="100" value="${p.rn}" /><output>${p.rn}</output></div>
          <div class="tpz-slider-row"><span>Dehalo</span><input type="range" id="tpz-dh" min="0" max="100" value="${p.dh}" /><output>${p.dh}</output></div>
          <div class="tpz-slider-row"><span>Anti-Alias / Deblur</span><input type="range" id="tpz-aa" min="0" max="100" value="${p.aa}" /><output>${p.aa}</output></div>
          <hr style="border:none;border-top:1px solid rgba(0,0,0,0.08);margin:2px 0;" />
          <div class="tpz-slider-row"><span>HDR Tone Recovery</span><input type="range" id="tpz-hdr" min="0" max="100" value="${p.hdr}" /><output>${p.hdr}</output></div>
          <div class="tpz-slider-row"><span>35mm Film Grain</span><input type="range" id="tpz-gr" min="0" max="100" value="${p.gr}" /><output>${p.gr}</output></div>
        </div>
      </div>

      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:12px;">
        <button type="button" class="btn-cobalt btn-lg" id="tpz-run-btn">
          ✦ ${isVid ? "Enhance Video with Topaz AI Engine" : "Enhance Photo / Video in 4K Neural AI"}
        </button>
        <span class="mono text-muted" style="font-size:0.72rem;">Preserves exact facial identity &amp; saves under your original filename.</span>
      </div>
      <div id="tpz-inline-prog" class="hidden" style="margin-top:10px;"></div>
    `;

    // Mode switch
    stageBody.querySelectorAll("[data-tpz-mode]").forEach((b) => {
      b.addEventListener("click", () => {
        tpzMode = b.dataset.tpzMode;
        mountTopazEnhance(stageBody, resultBox, helpers);
      });
    });

    // Auto-switch to video mode if user drops a video file while in photo mode
    const fileInp = stageBody.querySelector("#tk-file-input");
    fileInp?.addEventListener("change", () => {
      const f = fileInp.files?.[0];
      if (!f) return;
      const lbl = fileInp.parentElement?.querySelector(".tk-file-label");
      if (lbl) lbl.textContent = `Selected: ${f.name}`;
      if (/\.(mp4|mov|webm|mkv|m4v)$/i.test(f.name) && tpzMode !== "video") {
        stageBody.querySelector("#tpz-vid-extra")?.classList.remove("hidden");
      }
    });

    // Live slider outputs
    stageBody.querySelectorAll(".tpz-slider-row input[type='range']").forEach((r) => {
      r.addEventListener("input", () => {
        const out = r.nextElementSibling;
        if (out) out.textContent = r.id === "tpz-face-str" ? `${r.value}%` : r.value;
      });
    });

    const applyProfileSliders = (key) => {
      const pr = TOPAZ_PROFILES[key] || TOPAZ_PROFILES.proteus;
      const map = { "#tpz-rc": pr.rc, "#tpz-rd": pr.rd, "#tpz-sh": pr.sh, "#tpz-rn": pr.rn, "#tpz-dh": pr.dh, "#tpz-aa": pr.aa, "#tpz-hdr": pr.hdr, "#tpz-gr": pr.gr };
      Object.entries(map).forEach(([sel, val]) => {
        const el = stageBody.querySelector(sel);
        if (el) {
          el.value = String(val);
          if (el.nextElementSibling) el.nextElementSibling.textContent = String(val);
        }
      });
    };

    stageBody.querySelector("#tpz-ai-model")?.addEventListener("change", (e) => {
      tpzModel = e.target.value;
      applyProfileSliders(tpzModel);
    });
    stageBody.querySelector("#tpz-reset-auto")?.addEventListener("click", () => applyProfileSliders(tpzModel));

    // Run Topaz Enhance with real live progress polling
    stageBody.querySelector("#tpz-run-btn")?.addEventListener("click", async () => {
      const btn = stageBody.querySelector("#tpz-run-btn");
      const progBox = stageBody.querySelector("#tpz-inline-prog");
      const f = fileInp?.files?.[0];
      const activeBus = window.EA_PIPELINE ? window.EA_PIPELINE.getActive() : null;

      if (!f && !activeBus?.url) {
        helpers.toast("UPLOAD A PHOTO OR VIDEO FIRST!");
        return;
      }

      const fd = new FormData();
      if (f) fd.append("file", f);
      else if (activeBus?.url) fd.append("source_url_path", activeBus.url);

      fd.append("ai_model", stageBody.querySelector("#tpz-ai-model").value);
      fd.append("target_res", stageBody.querySelector("#tpz-target-res").value);
      fd.append("revert_compression", stageBody.querySelector("#tpz-rc").value);
      fd.append("recover_detail", stageBody.querySelector("#tpz-rd").value);
      fd.append("sharpen", stageBody.querySelector("#tpz-sh").value);
      fd.append("reduce_noise", stageBody.querySelector("#tpz-rn").value);
      fd.append("dehalo", stageBody.querySelector("#tpz-dh").value);
      fd.append("anti_alias_deblur", stageBody.querySelector("#tpz-aa").value);
      fd.append("hdr_recovery", stageBody.querySelector("#tpz-hdr").value);
      fd.append("grain_amount", stageBody.querySelector("#tpz-gr").value);
      fd.append("face_lock", stageBody.querySelector("#tpz-face-lock").checked ? "true" : "false");
      fd.append("face_lock_strength", stageBody.querySelector("#tpz-face-str").value);
      fd.append("target_fps", stageBody.querySelector("#tpz-fps")?.value || "original");
      fd.append("stabilize", stageBody.querySelector("#tpz-stab")?.value || "off");

      btn.disabled = true;
      progBox.classList.remove("hidden");
      progBox.innerHTML = `<div class="mono" style="font-size:0.75rem;">Starting Topaz Neural AI Engine...</div>`;

      try {
        const res = await fetch("/api/v1/tools/enhance-topaz/start", { method: "POST", body: fd });
        const job = await res.json();
        if (!res.ok) throw new Error(job.detail || "Enhance failed to start");

        const poll = setInterval(async () => {
          try {
            const sr = await fetch(`/api/v1/tools/enhance-topaz/status/${job.enh_id}`);
            const st = await sr.json();
            const spdTxt = st.fps_speed > 0 ? `${st.fps_speed} fps` : "Neural ONNX";
            const etaTxt = st.eta_sec > 0 ? `${st.eta_sec}s` : "";

            window.EA_DOWNLOAD_HUD.update(job.enh_id, {
              kind: "enhance",
              title: st.title || (f ? f.name : "Enhance 4K"),
              percent: st.percent || 0,
              phase: st.phase || st.status,
              speed_str: spdTxt,
              eta_str: etaTxt,
              status: st.status,
            });

            progBox.innerHTML = `
              <div class="ea-dl-card" style="box-shadow:none;">
                <div class="ea-dl-stats mono">
                  <span><strong>${(st.percent || 0).toFixed(0)}%</strong> · ${esc(st.phase)}</span>
                  <span class="ea-dl-speed">${esc(spdTxt)}${etaTxt ? ` · ETA ${etaTxt}` : ""}</span>
                </div>
                <div class="ea-dl-track"><div class="ea-dl-fill" style="width:${st.percent || 0}%"></div></div>
              </div>`;

            if (st.status === "completed" && st.result) {
              clearInterval(poll);
              btn.disabled = false;
              const d = st.result;
              const afterUrl = `${d.file_base}/${encodeURIComponent(d.output_relpath)}`;
              const beforeUrl = d.original_relpath ? `${d.file_base}/${encodeURIComponent(d.original_relpath)}` : "";
              const dlName = d.download_name || cleanDownloadName(f?.name || st.title, "(4K Enhanced)", d.kind === "video" ? "mp4" : "png");
              const dlHref = withDlParam(afterUrl, dlName);

              window.EA_DOWNLOAD_HUD.update(job.enh_id, {
                percent: 100,
                status: "completed",
                phase: `${d.before_res} → ${d.after_res}`,
                speed_str: "Ready",
                saveUrl: dlHref,
                saveName: dlName,
              });

              const faceBadge = d.face_lock_enabled
                ? ` · 🛡 FACE LOCK ON (${d.faces_protected || 0} Face${d.faces_protected === 1 ? "" : "s"} Protected)`
                : "";

              if (d.kind === "image") {
                resultBox.innerHTML = `
                  <div class="mono text-emerald" style="font-size:0.80rem;font-weight:800;margin-bottom:10px;">
                    ✓ ${esc(d.engine)} · ${esc(d.before_res)} → ${esc(d.after_res)}${esc(faceBadge)} (${d.elapsed_sec}s)
                  </div>
                  <div class="compare-wrap">
                    <img src="${beforeUrl}" alt="Before" />
                    <div class="compare-after-clip" id="cmp-clip" style="clip-path: inset(0 0 0 50%);">
                      <img src="${afterUrl}" alt="After 4K" />
                    </div>
                  </div>
                  <input type="range" class="compare-slider-input" id="cmp-range" min="0" max="100" value="50" />
                  <div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap;">
                    <a class="btn-cobalt btn-sm" href="${dlHref}" download="${esc(dlName)}">↓ Download "${esc(dlName)}"</a>
                  </div>`;
                resultBox.querySelector("#cmp-range")?.addEventListener("input", (ev) => {
                  const cl = resultBox.querySelector("#cmp-clip");
                  if (cl) cl.style.clipPath = `inset(0 0 0 ${100 - Number(ev.target.value)}%)`;
                });
                if (window.EA_PIPELINE) {
                  window.EA_PIPELINE.setCurrent({ url: afterUrl, kind: "image", label: dlName, origin: { type: "tool", toolId: "enhance", label: "AI Enhance 4K" } });
                }
              } else {
                resultBox.innerHTML = `
                  <div class="mono text-emerald" style="font-size:0.80rem;font-weight:800;margin-bottom:10px;">
                    ✓ TOPAZ VIDEO ENHANCED · ${esc(d.before_res)} → ${esc(d.after_res)}${esc(faceBadge)} (${d.frames_processed || 0} frames in ${d.elapsed_sec}s)
                  </div>
                  <div style="display:grid;grid-template-columns:${beforeUrl ? "1fr 1fr" : "1fr"};gap:12px;">
                    ${beforeUrl ? `<div><div class="mono text-muted" style="font-size:0.68rem;margin-bottom:4px;">ORIGINAL (${esc(d.before_res)})</div><video class="tk-out-video" controls src="${beforeUrl}"></video></div>` : ""}
                    <div><div class="mono" style="font-size:0.68rem;margin-bottom:4px;color:#D95050;font-weight:800;">ENHANCED (${esc(d.after_res)})</div><video class="tk-out-video" controls src="${afterUrl}"></video></div>
                  </div>
                  <div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap;">
                    <a class="btn-cobalt btn-sm" href="${dlHref}" download="${esc(dlName)}">↓ Download "${esc(dlName)}"</a>
                  </div>`;
                if (window.EA_PIPELINE) {
                  window.EA_PIPELINE.setCurrent({ url: afterUrl, kind: "video", label: dlName, origin: { type: "tool", toolId: "enhance", label: "AI Enhance 4K" } });
                }
              }
              helpers.toast("✓ 4K ENHANCEMENT COMPLETE!");
            } else if (st.status === "failed") {
              clearInterval(poll);
              btn.disabled = false;
              window.EA_DOWNLOAD_HUD.remove(job.enh_id);
              resultBox.innerHTML = `<div class="ingest-error mono">${esc(st.error || "Enhancement failed")}</div>`;
            }
          } catch (err) {
            clearInterval(poll);
            btn.disabled = false;
          }
        }, 550);
      } catch (err) {
        btn.disabled = false;
        resultBox.innerHTML = `<div class="ingest-error mono">${esc(err.message)}</div>`;
      }
    });
  }

  // ── 4. SHARED LIVE DOWNLOAD STARTER (LIVE % + MB/s SPEED + ORIGINAL TITLE) ─
  function startTrackedDownload({ url, quality_id, title_hint, inlineHost, resultBox, helpers }) {
    if (inlineHost) {
      inlineHost.classList.remove("hidden");
      inlineHost.innerHTML = `<div class="mono" style="font-size:0.74rem;">Connecting &amp; starting high-speed stream...</div>`;
    }

    return fetch("/api/v1/tools/downloader/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, quality_id, title_hint: title_hint || "" }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.detail || "Could not start download");
        return d;
      })
      .then((job) => {
        return new Promise((resolve, reject) => {
          const poll = setInterval(async () => {
            try {
              const sr = await fetch(`/api/v1/tools/downloader/status/${job.dl_id}`);
              const st = await sr.json();
              const pct = Number(st.percent || 0);
              const sizeTxt = st.downloaded_str ? `${st.downloaded_str}${st.total_str ? ` / ${st.total_str}` : ""}` : "";

              window.EA_DOWNLOAD_HUD.update(job.dl_id, {
                kind: "download",
                title: st.title || title_hint || "Downloading...",
                percent: pct,
                phase: st.phase || st.status,
                speed_str: st.speed_str || "",
                downloaded_str: st.downloaded_str || "",
                total_str: st.total_str || "",
                eta_str: st.eta_str || "",
                status: st.status,
              });

              if (inlineHost) {
                inlineHost.innerHTML = `
                  <div class="ea-dl-card" style="box-shadow:none;">
                    <div class="ea-dl-top">
                      <span class="ea-dl-title">${esc(st.title || title_hint || "Downloading...")}</span>
                      <span class="ea-dl-speed mono">${esc(st.speed_str || "")}${st.eta_str ? ` · ETA ${esc(st.eta_str)}` : ""}</span>
                    </div>
                    <div class="ea-dl-track"><div class="ea-dl-fill" style="width:${pct}%"></div></div>
                    <div class="ea-dl-stats mono">
                      <span><strong>${pct.toFixed(1)}%</strong> · ${esc(st.phase || "")}</span>
                      <span>${esc(sizeTxt)}</span>
                    </div>
                  </div>`;
              }

              if (st.status === "completed" && st.result) {
                clearInterval(poll);
                const res = st.result;
                const mainUrl = `${res.file_base}/${encodeURIComponent(res.output_relpath)}`;
                const dlName = res.download_name || cleanDownloadName(res.title, "", res.kind === "audio" ? "mp3" : "mp4");
                const dlHref = withDlParam(mainUrl, dlName);

                window.EA_DOWNLOAD_HUD.update(job.dl_id, {
                  percent: 100,
                  status: "completed",
                  phase: `${res.quality_label} · ${res.size_mb} MB`,
                  speed_str: "Saved",
                  saveUrl: dlHref,
                  saveName: dlName,
                });

                if (resultBox) {
                  const audUrl = res.audio_relpath ? `${res.file_base}/${encodeURIComponent(res.audio_relpath)}` : "";
                  const audName = res.audio_download_name || cleanDownloadName(res.title, "", "mp3");
                  resultBox.innerHTML = `
                    <div class="mono text-emerald" style="font-size:0.80rem;font-weight:800;margin-bottom:10px;">
                      ✓ ${esc(res.platform.toUpperCase())} · ${esc(res.title)} (${esc(res.quality_label)} · ${res.size_mb} MB)
                    </div>
                    ${res.kind === "video"
                      ? `<video class="tk-out-video" controls src="${mainUrl}"></video>`
                      : `<audio controls src="${mainUrl}" style="width:100%;"></audio>`}
                    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">
                      <a class="btn-cobalt btn-sm" href="${dlHref}" download="${esc(dlName)}">↓ Save "${esc(dlName)}" (${res.size_mb} MB)</a>
                      ${audUrl ? `<a class="btn-soft btn-sm" href="${withDlParam(audUrl, audName)}" download="${esc(audName)}">↓ Save MP3 320k Audio</a>` : ""}
                      <button type="button" class="btn-soft btn-sm" id="btn-dl-to-vocal">🎙 Separate Vocals / Music →</button>
                    </div>`;
                  resultBox.querySelector("#btn-dl-to-vocal")?.addEventListener("click", () => {
                    window.EA_PIPELINE?.sendToTool("vocal_remover", { url: mainUrl, kind: res.kind, label: res.title, origin: { type: "tool", toolId: "downloader", label: "Downloader" } });
                  });
                }
                triggerBrowserSave(mainUrl, dlName);
                helpers?.toast(`✓ "${dlName}" READY!`);
                resolve(res);
              } else if (st.status === "failed") {
                clearInterval(poll);
                window.EA_DOWNLOAD_HUD.remove(job.dl_id);
                if (resultBox) resultBox.innerHTML = `<div class="ingest-error mono">${esc(st.error || "Download failed")}</div>`;
                reject(new Error(st.error || "Download failed"));
              }
            } catch (err) {
              clearInterval(poll);
              reject(err);
            }
          }, 500);
        });
      });
  }

  // ── 5. 4K MULTI-RESOLUTION VIDEO & SPOTIFY DOWNLOADER UI (#tool/downloader) ─
  function mountVideoDownloader(stageBody, resultBox, helpers) {
    let selectedQuality = "video_2160";
    let probedData = null;

    stageBody.innerHTML = `
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <input type="url" id="dl-pro-url" class="tk-text-input mono" style="flex:1;min-width:260px;" placeholder="Paste YouTube (4K/2K/1080p), Instagram, Facebook, TikTok, X, or Spotify Track/Playlist URL..." />
        <button type="button" class="btn-soft btn-md" id="dl-probe-btn">🔍 Check 4K &amp; Resolutions</button>
        <button type="button" class="btn-cobalt btn-md" id="dl-quick-best-btn">↓ Quick Best 4K/HD Download</button>
      </div>
      <div class="mono text-muted" style="font-size:0.72rem;margin-top:4px;">
        Auto-detects up to <strong>4K Ultra HD (2160p)</strong> &amp; <strong>2K (1440p)</strong> on YouTube, plus 1-click <strong>Spotify</strong> 320 kbps MP3 / Lossless FLAC. Saves with the exact original title &amp; shows live speed (MB/s) + %!
      </div>
      <div id="dl-probe-box"></div>
      <div id="dl-inline-prog" class="hidden" style="margin-top:10px;"></div>
    `;

    const urlInp = stageBody.querySelector("#dl-pro-url");
    const probeBox = stageBody.querySelector("#dl-probe-box");
    const inlineProg = stageBody.querySelector("#dl-inline-prog");

    const runProbe = async () => {
      const u = urlInp.value.trim();
      if (!u) { helpers.toast("PASTE A LINK FIRST"); return; }
      probeBox.innerHTML = `<div class="mono" style="padding:12px;font-size:0.76rem;">Inspecting available 4K / HD streams &amp; original platform title...</div>`;
      try {
        const r = await fetch("/api/v1/tools/downloader/probe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: u }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.detail || "Could not inspect link");
        probedData = d;

        if (d.is_spotify) {
          selectedQuality = "mp3_320";
          probeBox.innerHTML = `
            <div class="dl-probe-card">
              ${d.thumbnail ? `<img src="${esc(d.thumbnail)}" class="dl-probe-thumb" style="aspect-ratio:1/1;" alt="${esc(d.title)}" />` : `<div></div>`}
              <div>
                <div class="mono" style="font-size:0.68rem;color:#D95050;font-weight:800;">${esc(d.platform.toUpperCase())} · ${d.spotify_tracks.length} TRACK(S)</div>
                <h3 style="margin:4px 0;font-size:1.02rem;">${esc(d.title)}</h3>
                <div class="mono text-muted" style="font-size:0.72rem;margin-bottom:8px;">${esc(d.uploader)}</div>
                <div class="dl-q-grid">
                  ${d.audio_qualities.map((aq) => `<button type="button" class="dl-q-btn ${aq.id === selectedQuality ? "active" : ""}" data-dl-q="${aq.id}">${esc(aq.label)}</button>`).join("")}
                </div>
                <div style="max-height:240px;overflow-y:auto;margin-top:12px;display:flex;flex-direction:column;gap:6px;">
                  ${d.spotify_tracks.map((tr, idx) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;border-radius:12px;background:#EEEDE9;">
                      <span style="font-size:0.78rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${idx + 1}. ${esc(tr.title)} <small class="mono text-muted">(${esc(tr.duration_str)})</small></span>
                      <button type="button" class="btn-cobalt btn-xs" data-sp-dl="${idx}">↓ 1-Click HQ</button>
                    </div>`).join("")}
                </div>
              </div>
            </div>`;
          probeBox.querySelectorAll("[data-dl-q]").forEach((qb) => {
            qb.addEventListener("click", () => {
              selectedQuality = qb.dataset.dlQ;
              probeBox.querySelectorAll("[data-dl-q]").forEach((x) => x.classList.remove("active"));
              qb.classList.add("active");
            });
          });
          probeBox.querySelectorAll("[data-sp-dl]").forEach((sb) => {
            sb.addEventListener("click", async () => {
              const tr = d.spotify_tracks[Number(sb.dataset.spDl)];
              sb.disabled = true;
              try {
                await startTrackedDownload({ url: tr.url, quality_id: selectedQuality, title_hint: tr.title, inlineHost: inlineProg, resultBox, helpers });
              } finally { sb.disabled = false; }
            });
          });
          return;
        }

        selectedQuality = d.video_qualities[0]?.id || "video_best";
        probeBox.innerHTML = `
          <div class="dl-probe-card">
            ${d.thumbnail ? `<img src="${esc(d.thumbnail)}" class="dl-probe-thumb" alt="${esc(d.title)}" />` : `<div></div>`}
            <div>
              <div class="mono" style="font-size:0.68rem;color:#D95050;font-weight:800;">${esc(d.platform.toUpperCase())} · ${esc(d.duration_str)} · ${esc(d.uploader)}</div>
              <h3 style="margin:4px 0 8px;font-size:1.02rem;">${esc(d.title)}</h3>
              <div class="mono" style="font-size:0.68rem;font-weight:800;color:#444;">SELECT VIDEO RESOLUTION:</div>
              <div class="dl-q-grid">
                ${d.video_qualities.map((vq) => `
                  <button type="button" class="dl-q-btn ${vq.is_4k ? "is-4k" : ""} ${vq.id === selectedQuality ? "active" : ""}" data-dl-q="${vq.id}">
                    ${vq.is_4k ? "★ " : ""}${esc(vq.label)}
                  </button>`).join("")}
              </div>
              <div class="mono" style="font-size:0.68rem;font-weight:800;color:#444;margin-top:10px;">OR AUDIO ONLY (STUDIO HIGH QUALITY):</div>
              <div class="dl-q-grid">
                ${d.audio_qualities.map((aq) => `<button type="button" class="dl-q-btn" data-dl-q="${aq.id}">${esc(aq.label)}</button>`).join("")}
              </div>
              <div style="margin-top:14px;">
                <button type="button" class="btn-cobalt btn-md" id="dl-start-selected">↓ Download "${esc(d.title.slice(0, 46))}" Now</button>
              </div>
            </div>
          </div>`;

        probeBox.querySelectorAll("[data-dl-q]").forEach((qb) => {
          qb.addEventListener("click", () => {
            selectedQuality = qb.dataset.dlQ;
            probeBox.querySelectorAll("[data-dl-q]").forEach((x) => x.classList.remove("active"));
            qb.classList.add("active");
          });
        });

        probeBox.querySelector("#dl-start-selected")?.addEventListener("click", async (ev) => {
          const b = ev.currentTarget;
          b.disabled = true;
          try {
            await startTrackedDownload({ url: u, quality_id: selectedQuality, title_hint: d.title, inlineHost: inlineProg, resultBox, helpers });
          } finally { b.disabled = false; }
        });
      } catch (err) {
        probeBox.innerHTML = `<div class="ingest-error mono">${esc(err.message)}</div>`;
      }
    };

    stageBody.querySelector("#dl-probe-btn")?.addEventListener("click", runProbe);
    urlInp?.addEventListener("paste", () => setTimeout(runProbe, 120));
    stageBody.querySelector("#dl-quick-best-btn")?.addEventListener("click", () => {
      const u = urlInp.value.trim();
      if (!u) { helpers.toast("PASTE A LINK FIRST"); return; }
      startTrackedDownload({ url: u, quality_id: selectedQuality || "video_2160", title_hint: probedData?.title || "", inlineHost: inlineProg, resultBox, helpers }).catch(() => {});
    });
  }

  // ── 6. UNIVERSAL SONG FINDER + 1-CLICK SPOTIFY HQ DOWNLOADER (#tool/music_finder) ─
  function mountSongFinder(stageBody, resultBox, helpers) {
    let preferredFmt = "mp3_320";

    stageBody.innerHTML = `
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <input type="text" id="mf-query" class="tk-text-input" style="flex:1;min-width:260px;" placeholder="Paste ANY Spotify Track/Playlist/Album link OR search any song name, artist, lyrics..." />
        <select id="mf-default-fmt" class="tk-select" style="width:auto;">
          <option value="mp3_320" selected>MP3 320 kbps (Studio HQ)</option>
          <option value="flac">FLAC (Lossless 16-Bit)</option>
          <option value="wav">WAV (Uncompressed PCM)</option>
          <option value="m4a">M4A 256 kbps (AAC)</option>
          <option value="video_1080">MP4 HD Music Video</option>
        </select>
        <button type="button" class="btn-cobalt btn-md" id="mf-search-btn">♫ Search / Load Spotify</button>
      </div>
      <div class="sfx-pills mono">
        <button type="button" class="sfx-pill" data-mf-q="Arijit Singh Best Songs">Arijit Singh HQ</button>
        <button type="button" class="sfx-pill" data-mf-q="Trending Instagram Reel BGM 2026">Trending Reel BGM</button>
        <button type="button" class="sfx-pill" data-mf-q="Bollywood Lofi Slowed Reverb">Bollywood Lofi</button>
        <button type="button" class="sfx-pill" data-mf-q="Cinematic Travel Montage Instrumental">Travel Montage BGM</button>
      </div>
      <div id="mf-inline-prog" class="hidden" style="margin-top:8px;"></div>
      <div id="mf-results" class="song-results-grid"></div>
    `;

    const qInp = stageBody.querySelector("#mf-query");
    const fmtSel = stageBody.querySelector("#mf-default-fmt");
    const box = stageBody.querySelector("#mf-results");
    const inlineProg = stageBody.querySelector("#mf-inline-prog");

    fmtSel?.addEventListener("change", () => { preferredFmt = fmtSel.value; });

    const doSearch = async (qOverride = null) => {
      const q = (qOverride !== null ? qOverride : qInp.value).trim();
      if (!q) { helpers.toast("TYPE A SONG OR PASTE A SPOTIFY LINK"); return; }
      qInp.value = q;
      box.innerHTML = `<div class="mono" style="padding:14px;">Searching Spotify / YouTube Music / SoundCloud for "${esc(q)}"...</div>`;
      try {
        const res = await fetch("/api/v1/tools/music-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: q, limit: 10 }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Search failed");
        if (!data.items?.length) {
          box.innerHTML = `<div class="mono text-muted">No tracks found — try another song name or Spotify link.</div>`;
          return;
        }

        const headerBanner = data.is_spotify && data.items.length > 1
          ? `<div style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:14px;background:#EAE9E4;">
               <strong style="font-size:0.84rem;">Spotify ${esc(data.spotify_kind)}: ${esc(data.playlist_title)} (${data.items.length} tracks)</strong>
               <button type="button" class="btn-cobalt btn-xs" id="mf-dl-all-spotify">↓ 1-Click Download All (${Math.min(10, data.items.length)})</button>
             </div>`
          : "";

        box.innerHTML =
          headerBanner +
          data.items
            .map(
              (tr, i) => `
            <div class="song-card">
              <div class="song-card-top">
                <img src="${esc(tr.thumbnail)}" alt="${esc(tr.title)}" onerror="this.style.opacity=0.2" />
                <div class="song-card-meta">
                  <strong>${esc(tr.title)}</strong>
                  <small class="mono">${esc(tr.artist)} · ${esc(tr.duration_str)} · ${esc(tr.source)}</small>
                </div>
              </div>
              <div class="song-fmt-row mono">
                <button type="button" class="btn-cobalt btn-xs" data-dl-song="${i}" data-fmt="mp3_320">↓ 1-Click MP3 320k</button>
                <button type="button" class="btn-soft btn-xs" data-dl-song="${i}" data-fmt="flac">FLAC</button>
                <button type="button" class="btn-soft btn-xs" data-dl-song="${i}" data-fmt="wav">WAV</button>
                <button type="button" class="btn-soft btn-xs" data-dl-song="${i}" data-fmt="m4a">M4A</button>
                <button type="button" class="btn-soft btn-xs" data-dl-song="${i}" data-fmt="video_1080">HD MP4</button>
              </div>
            </div>`
            )
            .join("");

        box.querySelectorAll("[data-dl-song]").forEach((b) => {
          b.addEventListener("click", async () => {
            const tr = data.items[Number(b.dataset.dlSong)];
            const qid = b.dataset.fmt || preferredFmt;
            const orig = b.textContent;
            b.disabled = true;
            b.textContent = "Downloading...";
            try {
              await startTrackedDownload({ url: tr.url, quality_id: qid, title_hint: tr.title, inlineHost: inlineProg, resultBox, helpers });
            } catch (_) {
            } finally {
              b.disabled = false;
              b.textContent = orig;
            }
          });
        });

        box.querySelector("#mf-dl-all-spotify")?.addEventListener("click", async (ev) => {
          const btn = ev.currentTarget;
          btn.disabled = true;
          const batch = data.items.slice(0, 10);
          for (let i = 0; i < batch.length; i++) {
            btn.textContent = `Downloading ${i + 1}/${batch.length}...`;
            try {
              await startTrackedDownload({ url: batch[i].url, quality_id: preferredFmt, title_hint: batch[i].title, inlineHost: inlineProg, resultBox, helpers });
            } catch (_) {}
          }
          btn.disabled = false;
          btn.textContent = "✓ All Tracks Downloaded";
        });
      } catch (err) {
        box.innerHTML = `<div class="ingest-error mono">${esc(err.message)}</div>`;
      }
    };

    stageBody.querySelector("#mf-search-btn")?.addEventListener("click", () => doSearch());
    qInp?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); doSearch(); }
    });
    qInp?.addEventListener("paste", () => {
      setTimeout(() => {
        if (/open\.spotify\.com\//i.test(qInp.value)) doSearch();
      }, 120);
    });
    stageBody.querySelectorAll("[data-mf-q]").forEach((b) => b.addEventListener("click", () => doSearch(b.dataset.mfQ)));
  }

  window.EA_TOPAZ_ENHANCE = { mount: mountTopazEnhance };
  window.EA_PRO_DOWNLOADER = {
    mountVideoDownloader,
    mountSongFinder,
    startTrackedDownload,
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureDock);
  } else {
    ensureDock();
  }
})();
