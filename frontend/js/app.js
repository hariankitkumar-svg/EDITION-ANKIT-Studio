/**
 * EDITION ANKIT — Core Studio Engine:
 *  0. Live 1-Click Luxury Palette Switcher (Obsidian + Champagne Gold default)
 *  1. manndamani.com-Inspired Multilingual Curtain Preloader
 *  2. Local Desktop Editor Auto-Detection (Adobe After Effects 2024 -> 1-Click Native .AEP)
 *  3. Global Linked Cross-Tool Pipeline Bus (window.EA_PIPELINE)
 *  4. Brand-New Exact 7-Step Reel Recreate Studio (matches edition_ankit_video.mp4!)
 *  5. Live ChatGPT Editing Copilot with /Slash Skills
 */
(function () {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  let activeJob = null;
  let detectedEditors = {};
  let attachedUserFiles = [];
  let attachedRefFile = null;
  let chatHistory = [];
  let attachedSkill = null;

  function showToast(msg) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.remove("show"), 3600);
  }
  window.EA_TOAST = showToast;

  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function formatElapsed(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `Elapsed ${m}m ${String(s).padStart(2, "0")}s`;
  }

  // =========================================================================
  // 0. SECTION 1 THEME SYSTEM: ATELIER BONE (LIGHT) <-> OBSIDIAN STUDIO (DARK)
  // =========================================================================
  const PALETTES = {
    atelier: { label: "Atelier Bone (Light)", primary: "#E04F26", ink: "#0A0A0B", nextLabel: "Darkroom" },
    obsidian: { label: "Obsidian Studio (Darkroom)", primary: "#E5A93C", ink: "#FAFAFA", nextLabel: "Atelier Light" },
  };
  let activeThemeKey = localStorage.getItem("ea_studio_theme_v2") || "atelier";
  if (!PALETTES[activeThemeKey]) activeThemeKey = "atelier";

  function applyStudioTheme(key, announce = false) {
    const pal = PALETTES[key] || PALETTES.atelier;
    activeThemeKey = key;
    document.documentElement.setAttribute("data-theme", key);
    localStorage.setItem("ea_studio_theme_v2", key);
    const lbl = $("#theme-toggle-label");
    if (lbl) lbl.textContent = pal.nextLabel;
    if (window.ANKIT_STAGE && window.ANKIT_STAGE.setPalette) {
      window.ANKIT_STAGE.setPalette(pal.primary, pal.ink);
    }
    if (announce) showToast(`STUDIO MODE: ${pal.label.toUpperCase()}`);
  }
  $("#btn-theme-toggle")?.addEventListener("click", () => {
    applyStudioTheme(activeThemeKey === "atelier" ? "obsidian" : "atelier", true);
  });
  applyStudioTheme(activeThemeKey, false);

  // =========================================================================
  // 1. MANNDAMANI-STYLE ~4.8s MULTILINGUAL SMOOTH-CURVED CURTAIN PRELOADER
  // =========================================================================
  const GREETINGS = [
    { word: "Hello", lang: "ENGLISH · EDITION ANKIT STUDIO" },
    { word: "नमस्ते", lang: "हिन्दी · 24 AI CREATOR TOOLS" },
    { word: "Bonjour", lang: "FRANÇAIS · 1,000+ PRO PLUGIN FX" },
    { word: "Hola", lang: "ESPAÑOL · 7-STEP REEL RECREATE" },
    { word: "こんにちは", lang: "日本語 · NEURAL VOCAL REMOVER" },
    { word: "Ciao", lang: "ITALIANO · PHOTOSHOP THUMBNAIL LAB" },
    { word: "Hallo", lang: "DEUTSCH · UNIVERSAL SONG FINDER" },
    { word: "안녕하세요", lang: "한국어 · VIRAL IG & YT SEO AI" },
    { word: "Olá", lang: "PORTUGUÊS · EXACT KB/MB RESIZER" },
    { word: "EDITION ANKIT", lang: "WINTER EDITION 2026 · WELCOME", brand: true },
  ];

  let preloaderTimers = [];
  function dismissPreloader() {
    preloaderTimers.forEach((id) => clearTimeout(id));
    preloaderTimers = [];
    const el = $("#ea-preloader");
    const curvePath = $("#preloader-curve-path");
    const curveCoral = $("#preloader-curve-coral");
    if (!el) return;
    // Animate smooth deep curved bottom arch with layered #FD7979 coral ribbon
    if (curvePath) {
      let start = null;
      const morphCurve = (ts) => {
        if (!start) start = ts;
        const p = Math.min(1, (ts - start) / 760);
        const arch = Math.sin(p * Math.PI) * 228 + 12;
        curvePath.setAttribute("d", `M0,0 L1440,0 L1440,18 Q720,${arch.toFixed(1)} 0,18 Z`);
        if (curveCoral) {
          const cArch = arch + 22 + Math.sin(p * Math.PI) * 18;
          curveCoral.setAttribute("d", `M0,0 L1440,0 L1440,34 Q720,${cArch.toFixed(1)} 0,34 Z`);
        }
        if (p < 1) requestAnimationFrame(morphCurve);
      };
      requestAnimationFrame(morphCurve);
    }
    el.classList.add("lift-away");
    sessionStorage.setItem("ea_intro_seen_v2", "1");
  }

  function runPreloader(force = false) {
    const el = $("#ea-preloader");
    if (!el) return;
    if (!force && sessionStorage.getItem("ea_intro_seen_v2") === "1") {
      el.classList.add("lift-away");
      return;
    }
    preloaderTimers.forEach((id) => clearTimeout(id));
    preloaderTimers = [];
    el.classList.remove("lift-away");
    const curvePath = $("#preloader-curve-path");
    const curveCoral = $("#preloader-curve-coral");
    if (curvePath) curvePath.setAttribute("d", "M0,0 L1440,0 L1440,12 Q720,12 0,12 Z");
    if (curveCoral) curveCoral.setAttribute("d", "M0,0 L1440,0 L1440,26 Q720,38 0,26 Z");

    const wordEl = $("#preloader-word");
    const langEl = $("#preloader-lang-tag");
    const pctEl = $("#preloader-pct");
    const barEl = $("#preloader-bar-fill");

    // Total ~4.8 seconds across 10 languages (within user's 4-6 sec target!)
    let elapsed = 0;
    GREETINGS.forEach((item, idx) => {
      const stepDelay = idx === 0 ? 520 : idx === GREETINGS.length - 1 ? 820 : 410;
      const tId = setTimeout(() => {
        wordEl.textContent = item.word;
        wordEl.classList.toggle("brand-final", Boolean(item.brand));
        langEl.textContent = item.lang;
        const pct = Math.min(100, Math.round(((idx + 1) / GREETINGS.length) * 100));
        pctEl.textContent = `${String(pct).padStart(2, "0")}%`;
        barEl.style.width = `${pct}%`;
      }, elapsed);
      preloaderTimers.push(tId);
      elapsed += stepDelay;
    });
    preloaderTimers.push(setTimeout(dismissPreloader, elapsed + 380));
  }

  $("#ea-preloader")?.addEventListener("click", dismissPreloader);
  $("#btn-replay-intro")?.addEventListener("click", () => runPreloader(true));
  runPreloader(false);

  // Winter Festive Banner Quick Open & Dismiss
  $$("[data-winter-open]").forEach((b) => {
    b.addEventListener("click", () => {
      if (window.EA_SELECT_TOOL) window.EA_SELECT_TOOL(b.dataset.winterOpen);
    });
  });
  $("#btn-dismiss-winter")?.addEventListener("click", () => {
    $("#winter-festive-banner")?.classList.add("hidden");
  });

  // =========================================================================
  // 2. DETECT INSTALLED DESKTOP EDITORS (AFTER EFFECTS 2024)
  // =========================================================================
  fetch("/api/v1/tools/installed-editors")
    .then((r) => r.json())
    .then((d) => {
      detectedEditors = d.editors || {};
      if (detectedEditors.after_effects) {
        $("#ae-detected-pill")?.classList.remove("hidden");
      }
    })
    .catch(() => {});
  window.EA_DETECTED_EDITORS = () => detectedEditors;

  // =========================================================================
  // 3. GLOBAL CROSS-TOOL LINKED PIPELINE BUS (ZERO EXPORT / ZERO UPLOAD!)
  // =========================================================================
  const pipelineState = { activeMedia: null, origin: null, trail: [] };

  function renderPipelineRibbon() {
    const bar = $("#ea-pipeline-bar");
    const crumbs = $("#ea-bus-crumbs");
    const retBtn = $("#btn-bus-return");
    if (!bar || !crumbs || !retBtn) return;

    if (!pipelineState.activeMedia) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    crumbs.innerHTML = pipelineState.trail
      .map((step, idx) => `${idx > 0 ? `<span class="text-muted">›</span>` : ""}<span class="bus-crumb-pill ${idx === pipelineState.trail.length - 1 ? "current" : ""}">${escHtml(step.label)}</span>`)
      .join("");

    if (pipelineState.origin) {
      retBtn.classList.remove("hidden");
      retBtn.textContent = pipelineState.origin.type === "reel_slot"
        ? `← Apply Result Back to ${pipelineState.origin.label}`
        : `← Return to ${pipelineState.origin.label}`;
    } else {
      retBtn.classList.add("hidden");
    }
  }

  window.EA_PIPELINE = {
    getActive() { return pipelineState.activeMedia; },
    getOrigin() { return pipelineState.origin; },
    sendToTool(targetToolId, { url, kind = "video", label, origin = null }) {
      if (!url) return;
      if (origin && (!pipelineState.origin || origin.type === "reel_slot")) {
        pipelineState.origin = origin;
        pipelineState.trail = [{ label: origin.label, toolId: origin.toolId || "reel_recreate" }];
      } else if (!pipelineState.trail.length) {
        pipelineState.trail = [{ label: label || "Studio Clip", toolId: window.EA_ACTIVE_TOOL ? window.EA_ACTIVE_TOOL() : "reel_recreate" }];
      }
      pipelineState.activeMedia = { url, kind, label: label || "Linked Media" };
      const targetName = targetToolId.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      if (!pipelineState.trail.length || pipelineState.trail[pipelineState.trail.length - 1].toolId !== targetToolId) {
        pipelineState.trail.push({ label: targetName, toolId: targetToolId });
      }
      renderPipelineRibbon();
      if (window.EA_SELECT_TOOL) window.EA_SELECT_TOOL(targetToolId);
      showToast(`LINKED → ${targetName.toUpperCase()} (ZERO UPLOAD!)`);
    },
    updateLatestOutput(url, kind, toolId, toolName) {
      if (!url) return;
      pipelineState.activeMedia = { url, kind, label: `${toolName} Output` };
      if (!pipelineState.trail.length) pipelineState.trail = [{ label: toolName, toolId }];
      else if (pipelineState.trail[pipelineState.trail.length - 1].toolId !== toolId) {
        pipelineState.trail.push({ label: toolName, toolId });
      }
      renderPipelineRibbon();
    },
    async returnToOrigin() {
      const orig = pipelineState.origin;
      const cur = pipelineState.activeMedia;
      if (!orig || !cur) return;

      if (orig.type === "reel_slot" && orig.jobId && orig.slotId) {
        try {
          showToast(`APPLYING BACK TO ${orig.label.toUpperCase()} & RE-RENDERING...`);
          const res = await fetch(`/api/v1/templates/${orig.jobId}/slots/${orig.slotId}/from-bus`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ source_url_path: cur.url, label: cur.label }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.detail || "Could not apply clip to slot.");

          // Refresh job & trigger fast re-render
          const rRes = await fetch(`/api/v1/templates/${orig.jobId}/render`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ format: "mp4" }),
          });
          const rData = await rRes.json();

          pipelineState.activeMedia = null;
          pipelineState.origin = null;
          pipelineState.trail = [];
          renderPipelineRibbon();
          if (window.EA_SELECT_TOOL) window.EA_SELECT_TOOL("reel_recreate");
          if (rRes.ok && rData.render_id) {
            pollFastRerender(orig.jobId, rData.render_id);
          }
          showToast(`✓ APPLIED TO ${orig.label.toUpperCase()} — RE-RENDERING VIDEO!`);
        } catch (err) {
          showToast(err.message || "Apply failed");
        }
        return;
      }

      const backTool = orig.toolId || "reel_recreate";
      pipelineState.origin = null;
      if (window.EA_SELECT_TOOL) window.EA_SELECT_TOOL(backTool);
      renderPipelineRibbon();
      showToast(`RETURNED TO ${orig.label.toUpperCase()}`);
    },
    clear() {
      pipelineState.activeMedia = null;
      pipelineState.origin = null;
      pipelineState.trail = [];
      renderPipelineRibbon();
      if (window.EA_REFRESH_ACTIVE_TOOL) window.EA_REFRESH_ACTIVE_TOOL();
    },
  };

  $("#btn-bus-return")?.addEventListener("click", () => window.EA_PIPELINE.returnToOrigin());
  $("#btn-bus-clear")?.addEventListener("click", () => window.EA_PIPELINE.clear());

  // Legacy sidebar/chat toggles (guarded for new Multi-World slide-over AI drawer)
  const appShell = $("#app-shell");
  const leftSb = $("#left-sidebar");
  const rightChat = $("#right-assistant");
  $("#btn-toggle-sidebar")?.addEventListener("click", () => leftSb?.classList.toggle("open"));
  if (appShell) {
    $("#btn-toggle-chat")?.addEventListener("click", () => {
      if (window.innerWidth <= 880) rightChat?.classList.toggle("open");
      else appShell.classList.toggle("chat-closed");
    });
  }

  // =========================================================================
  // 4. NATIVE 1-CLICK AFTER EFFECTS LAUNCH & EDITOR EXPORTS
  // =========================================================================
  async function launchAfterEffectsForJob(jobId) {
    const id = jobId || (activeJob ? activeJob.id : "");
    if (!id) { showToast("RECREATE A REEL FIRST"); return; }
    showToast("LAUNCHING ADOBE AFTER EFFECTS & BUILDING .AEP PROJECT...");
    try {
      const res = await fetch(`/api/v1/templates/${id}/launch/after-effects`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Launch failed");
      if (data.launched) {
        showToast("✓ AFTER EFFECTS LAUNCHED! CHECK YOUR AE WINDOW & FOLDER");
        appendChatMsg(
          "assistant",
          `⚡ Adobe After Effects 2024 launched!\nBuilding your comp & saving EDITION_ANKIT_Project.aep inside:\n${data.project_folder}\n\nNote: If AE asks for scripting permission, enable Edit → Preferences → Scripting & Expressions → Allow Scripts to Write Files, OR simply press Ctrl+S inside After Effects once the comp opens!`,
          "NATIVE AE LAUNCHER"
        );
        // Show instant Open Folder & Download .AEP strip on the active completion card
        const card = document.querySelector(`[data-job-card="${id}"] .rr-complete-card`);
        if (card) {
          let aeBar = card.querySelector(".ae-save-status-bar");
          if (!aeBar) {
            aeBar = document.createElement("div");
            aeBar.className = "ae-save-status-bar tk-bus-source-banner mono";
            card.insertBefore(aeBar, card.querySelector("[data-player-drawer]"));
          }
          aeBar.innerHTML = `
            <span data-ae-txt="1">⚡ After Effects opened! Auto-saving <strong>EDITION_ANKIT_Project.aep</strong>...</span>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn-soft btn-xs mono" data-open-ae-dir="${id}">📂 Open Folder</button>
              <a class="btn-ink btn-xs mono" href="/api/v1/templates/${id}/export/after_effects">↓ Backup .ZIP</a>
              <a class="btn-emerald btn-xs mono hidden" data-dl-real-aep="1" href="/api/v1/templates/${id}/aep-download">↓ Download Real .AEP</a>
            </div>
          `;
          aeBar.querySelector("[data-open-ae-dir]").addEventListener("click", () => {
            fetch(`/api/v1/templates/${id}/open-ae-folder`, { method: "POST" });
          });
          // Poll up to 25 seconds for AE to finish writing the real binary .aep file
          let tries = 0;
          const pInt = setInterval(async () => {
            tries++;
            try {
              const st = await (await fetch(`/api/v1/templates/${id}/aep-status`)).json();
              if (st.aep_exists) {
                clearInterval(pInt);
                aeBar.querySelector("[data-ae-txt]").innerHTML = `✓ <strong>EDITION_ANKIT_Project.aep</strong> saved (${Math.round(st.size_bytes / 1024)} KB)!`;
                aeBar.querySelector("[data-dl-real-aep]")?.classList.remove("hidden");
                showToast("✓ REAL .AEP PROJECT SAVED ON DISK!");
              } else if (tries >= 20) {
                clearInterval(pInt);
                aeBar.querySelector("[data-ae-txt]").innerHTML = `💡 Inside After Effects: press <strong>Ctrl+S</strong> to save your open comp, or click Open Folder!`;
              }
            } catch (_e) { clearInterval(pInt); }
          }, 1250);
        }
      } else {
        showToast("DOWNLOADING SELF-CONTAINED AFTER EFFECTS FOLDER (.ZIP)");
        window.location.href = `/api/v1/templates/${id}/export/after_effects`;
      }
    } catch (err) {
      showToast(err.message || "Could not launch After Effects");
    }
  }
  window.EA_LAUNCH_AE_JOB = launchAfterEffectsForJob;

  function triggerEditorExport(jobId, fmt) {
    if (!jobId) { showToast("RECREATE A REEL FIRST"); return; }
    if (fmt === "after_effects" && detectedEditors.after_effects) {
      launchAfterEffectsForJob(jobId);
      return;
    }
    window.location.href = `/api/v1/templates/${jobId}/export/${fmt}`;
    showToast(`EXPORTING ${fmt.replace(/_/g, " ").toUpperCase()} PROJECT FOLDER (.ZIP)...`);
  }

  // Official-style crisp SVG icons for CapCut, DaVinci, Premiere Pro, After Effects, Alight Motion, Blender
  const EDITOR_SVGS = {
    capcut: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#0A0A0B"/><path d="M9 12L27 24M27 12L9 24" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/><rect x="12" y="10" width="12" height="16" rx="3" stroke="#E7C77A" stroke-width="1.8"/></svg>`,
    davinci_resolve: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#111827"/><circle cx="18" cy="12" r="4.8" fill="#F43F5E"/><circle cx="12.5" cy="22" r="4.8" fill="#10B981"/><circle cx="23.5" cy="22" r="4.8" fill="#3B82F6"/></svg>`,
    premiere_pro: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#00005B"/><text x="18" y="23.5" text-anchor="middle" fill="#EA77FF" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="16">Pr</text></svg>`,
    after_effects: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#00005B"/><text x="18" y="23.5" text-anchor="middle" fill="#9999FF" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="16">Ae</text></svg>`,
    alight_motion: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#06202B"/><circle cx="18" cy="18" r="9.2" stroke="#2DD4BF" stroke-width="2.4"/><path d="M18 11.5C21.6 11.5 24.5 14.4 24.5 18C24.5 21.6 21.6 24.5 18 24.5" stroke="#60A5FA" stroke-width="2.4" stroke-linecap="round"/><circle cx="18" cy="18" r="3" fill="#FFFFFF"/></svg>`,
    blender: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#1E140E"/><circle cx="19" cy="19" r="7" stroke="#F97316" stroke-width="2.5"/><circle cx="19" cy="19" r="2.8" fill="#38BDF8"/><path d="M8.5 16H15M11 24.5L14.5 21.5M12 11L16.5 14" stroke="#F97316" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  };

  // =========================================================================
  // 5. REBUILT AI REEL RECREATE STUDIO (Attach -> Describe -> Analyse -> Edit -> Export)
  // =========================================================================
  const THIRTEEN_STEPS = [
    { key: "receiving", label: "Receiving Video" },
    { key: "downloading", label: "Downloading / Importing Video" },
    { key: "audio", label: "Extracting Audio" },
    { key: "analysing_ref", label: "Analysing Reference Video" },
    { key: "scenes_cuts", label: "Detecting Scenes and Cuts" },
    { key: "music_beats", label: "Detecting Music Beats" },
    { key: "editing_style", label: "Analysing Editing Style" },
    { key: "selecting_clips", label: "Selecting Best Clips" },
    { key: "timeline", label: "Creating Video Timeline" },
    { key: "transitions_fx", label: "Applying Transitions and Effects" },
    { key: "captions", label: "Generating Captions" },
    { key: "color_grade", label: "Applying Colour Grading" },
    { key: "rendering", label: "Rendering Final Video" },
  ];

  const rrFeed = $("#rr-feed");
  const rrStream = $("#rr-stream");
  const rrPromptInput = $("#rr-prompt-input");
  const rrRefUrlInput = $("#rr-ref-url-input");
  const rrRefPreviewBox = $("#rr-ref-preview-box");
  const rrRefPreviewVideo = $("#rr-ref-preview-video");
  const rrRefPreviewLinkCard = $("#rr-ref-preview-linkcard");
  const rrRefPreviewBadge = $("#rr-ref-preview-badge");
  let refPreviewObjectUrl = null;
  let lastRunPayload = null;

  function setFlowStage(stageName) {
    const order = ["attach", "describe", "analyse", "edit", "export"];
    const targetIdx = order.indexOf(stageName);
    $$(".rr-v2-flow-step").forEach((el) => {
      const idx = order.indexOf(el.dataset.flowStage);
      el.classList.toggle("done", idx >= 0 && idx < targetIdx);
      el.classList.toggle("active", idx === targetIdx);
    });
  }

  function switchRefTab(tabName) {
    $$(".rr-v2-tab").forEach((b) => b.classList.toggle("active", b.dataset.refTab === tabName));
    $$(".rr-v2-tab-pane").forEach((p) => p.classList.toggle("active", p.dataset.refPane === tabName));
  }

  $$(".rr-v2-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchRefTab(btn.dataset.refTab));
  });

  function clearReferencePreview() {
    attachedRefFile = null;
    if (refPreviewObjectUrl) {
      URL.revokeObjectURL(refPreviewObjectUrl);
      refPreviewObjectUrl = null;
    }
    if (rrRefPreviewVideo) {
      rrRefPreviewVideo.pause();
      rrRefPreviewVideo.removeAttribute("src");
      rrRefPreviewVideo.load();
      rrRefPreviewVideo.classList.add("hidden");
    }
    if (rrRefPreviewLinkCard) {
      rrRefPreviewLinkCard.innerHTML = "";
      rrRefPreviewLinkCard.classList.add("hidden");
    }
    rrRefPreviewBox?.classList.add("hidden");
    if ($("#rr-ref-file-label")) $("#rr-ref-file-label").textContent = "Click or drop your reference video here";
    if (rrRefUrlInput) rrRefUrlInput.value = "";
    setFlowStage("attach");
  }

  function showFileReferencePreview(file) {
    if (!file) return;
    attachedRefFile = file;
    if (refPreviewObjectUrl) URL.revokeObjectURL(refPreviewObjectUrl);
    refPreviewObjectUrl = URL.createObjectURL(file);
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    if ($("#rr-ref-file-label")) $("#rr-ref-file-label").textContent = `✓ ${file.name} (${sizeMb} MB)`;
    if (rrRefPreviewBadge) rrRefPreviewBadge.textContent = `✓ UPLOADED REFERENCE · ${file.name.slice(0, 34)} (${sizeMb} MB)`;
    if (rrRefPreviewVideo) {
      rrRefPreviewVideo.src = refPreviewObjectUrl;
      rrRefPreviewVideo.classList.remove("hidden");
    }
    rrRefPreviewLinkCard?.classList.add("hidden");
    rrRefPreviewBox?.classList.remove("hidden");
    setFlowStage("describe");
  }

  function detectUrlPlatformClient(url) {
    try {
      const u = new URL(url);
      const h = u.hostname.toLowerCase();
      if (h.includes("instagram.com") || h.includes("instagr.am")) return "Instagram Reel";
      if (h.includes("youtube.com") || h.includes("youtu.be")) return "YouTube Video / Short";
      if (h.includes("facebook.com") || h.includes("fb.watch")) return "Facebook Reel";
      if (h.includes("tiktok.com")) return "TikTok Video";
      if (/\.(mp4|mov|webm|mkv|m4v)(\?|$)/i.test(u.pathname)) return "Direct Video URL";
      return "Web Video URL";
    } catch {
      return "";
    }
  }

  function showUrlReferencePreview(url) {
    const cleaned = (url || "").trim();
    if (!cleaned) return;
    const plat = detectUrlPlatformClient(cleaned);
    if (!plat) {
      showToast("PLEASE ENTER A VALID HTTPS:// VIDEO OR REEL URL");
      return;
    }
    attachedRefFile = null;
    if (rrRefPreviewBadge) rrRefPreviewBadge.textContent = `✓ ${plat.toUpperCase()} READY`;
    const isDirect = plat === "Direct Video URL";
    if (isDirect && rrRefPreviewVideo) {
      rrRefPreviewVideo.src = cleaned;
      rrRefPreviewVideo.classList.remove("hidden");
      rrRefPreviewLinkCard?.classList.add("hidden");
    } else if (rrRefPreviewLinkCard) {
      rrRefPreviewVideo?.classList.add("hidden");
      rrRefPreviewLinkCard.innerHTML = `
        <div style="min-width:0; flex:1;">
          <strong style="display:block; font-size:0.84rem;">${escHtml(plat)} Attached</strong>
          <div class="mono text-muted" style="font-size:0.72rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(cleaned)}</div>
        </div>
        <span class="mono" style="font-size:0.70rem; color:var(--emerald); font-weight:700;">READY TO ANALYSE</span>
      `;
      rrRefPreviewLinkCard.classList.remove("hidden");
    }
    rrRefPreviewBox?.classList.remove("hidden");
    setFlowStage("describe");
  }

  $("#btn-rr-preview-url")?.addEventListener("click", () => showUrlReferencePreview(rrRefUrlInput?.value || ""));
  rrRefUrlInput?.addEventListener("change", () => {
    if ((rrRefUrlInput.value || "").trim().startsWith("http")) showUrlReferencePreview(rrRefUrlInput.value);
  });
  $("#btn-rr-clear-ref")?.addEventListener("click", clearReferencePreview);

  // Drag-and-drop support on Reference Video Dropzone
  const refDropzone = $("#rr-ref-dropzone");
  if (refDropzone) {
    ["dragenter", "dragover"].forEach((evt) => {
      refDropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        refDropzone.classList.add("dragover");
      });
    });
    ["dragleave", "drop"].forEach((evt) => {
      refDropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        refDropzone.classList.remove("dragover");
      });
    });
    refDropzone.addEventListener("drop", (e) => {
      const f = e.dataTransfer?.files?.[0];
      if (f) showFileReferencePreview(f);
    });
  }

  // Collapsible optional title/audio settings
  $("#btn-rr-instr-toggle")?.addEventListener("click", () => {
    const panel = $("#rr-instr-panel");
    const open = panel.classList.toggle("hidden") === false;
    $("#rr-instr-arrow").textContent = open ? "▾" : "▸";
    $("#btn-rr-instr-toggle").setAttribute("aria-expanded", String(open));
  });

  // Clickable example prompt chips
  $$(".rr-v2-ex-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const snippet = chip.dataset.exPrompt || "";
      if (!snippet || !rrPromptInput) return;
      const cur = rrPromptInput.value.trim();
      if (cur.includes(snippet)) {
        rrPromptInput.value = cur.replace(snippet, "").replace(/\s{2,}/g, " ").trim();
        chip.classList.remove("selected");
      } else {
        rrPromptInput.value = cur ? `${cur} ${snippet}` : snippet;
        chip.classList.add("selected");
      }
      rrPromptInput.focus();
    });
  });

  // Attach user replacement clips/photos
  function renderAttachedChips() {
    const wrap = $("#rr-attached-chips");
    if (!wrap) return;
    wrap.innerHTML = attachedUserFiles
      .map((f, idx) => `<span class="rr-att-chip">🎬 ${escHtml(f.name.slice(0, 26))}<button type="button" data-rm-att="${idx}">×</button></span>`)
      .join("");
    if ($("#rr-plus-hint")) {
      $("#rr-plus-hint").textContent = attachedUserFiles.length
        ? `${attachedUserFiles.length} footage file(s) attached — AI will select best shots & sync cuts to the reference.`
        : "No custom footage attached yet (AI will analyse & recreate the reference style directly, or you can swap clips after).";
    }
    wrap.querySelectorAll("[data-rm-att]").forEach((b) => {
      b.addEventListener("click", () => {
        attachedUserFiles.splice(Number(b.dataset.rmAtt), 1);
        renderAttachedChips();
      });
    });
  }

  $("#rr-user-media-input")?.addEventListener("change", (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length) {
      attachedUserFiles = [...attachedUserFiles, ...files];
      renderAttachedChips();
      showToast(`ATTACHED ${files.length} FOOTAGE FILE(S) FOR AI EDITING`);
    }
    e.target.value = "";
  });

  $("#rr-ref-file-input")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0];
    if (f) {
      showFileReferencePreview(f);
      showToast(`REFERENCE VIDEO LOADED: ${f.name}`);
    }
    e.target.value = "";
  });

  $("#btn-rr-quick-demo")?.addEventListener("click", () => {
    startReelRecreateRun({
      useDemo: true,
      promptText: rrPromptInput?.value.trim() || "Match the original video's editing style. Add cinematic transitions and smooth cuts. Sync every cut with the music beats. Use smooth cinematic colour grading.",
    });
  });

  $("#btn-rr-new-chat")?.addEventListener("click", () => {
    rrStream.innerHTML = "";
    clearReferencePreview();
    if (rrPromptInput) rrPromptInput.value = "";
    $$(".rr-v2-ex-chip").forEach((c) => c.classList.remove("selected"));
    attachedUserFiles = [];
    renderAttachedChips();
    setFlowStage("attach");
    rrRefUrlInput?.focus();
  });

  $("#rr-composer-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const explicitUrl = (rrRefUrlInput?.value || "").trim();
    const rawPrompt = (rrPromptInput?.value || "").trim();
    const foundUrl = explicitUrl || extractUrlFromText(rawPrompt);
    if (!foundUrl && !attachedRefFile) {
      showToast("PLEASE PASTE A REFERENCE REEL URL OR UPLOAD A REFERENCE VIDEO FIRST");
      return;
    }
    startReelRecreateRun({ promptText: rawPrompt, useDemo: false, explicitUrl: foundUrl });
  });

  function extractUrlFromText(text) {
    const m = String(text || "").match(/https?:\/\/[^\s<>"']+/i);
    return m ? m[0].replace(/[.,);]+$/, "") : "";
  }

  function formatEta(etaSec) {
    if (etaSec === null || etaSec === undefined || Number.isNaN(Number(etaSec))) return "Calculating...";
    const s = Math.max(0, Math.round(Number(etaSec)));
    if (s === 0) return "Done";
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return m > 0 ? `~${m}m ${String(rem).padStart(2, "0")}s left` : `~${rem}s left`;
  }

  async function startReelRecreateRun({ promptText = "", useDemo = false, explicitUrl = "" }) {
    if (window.EA_SELECT_TOOL) window.EA_SELECT_TOOL("reel_recreate");

    const foundUrl = explicitUrl || (rrRefUrlInput?.value || "").trim() || extractUrlFromText(promptText);
    const instructionsText = promptText.replace(foundUrl, "").trim();
    const openTitle = ($("#rr-opt-title")?.value || "").trim();
    const sideL = ($("#rr-opt-side-l")?.value || "").trim();
    const sideR = ($("#rr-opt-side-r")?.value || "").trim();
    const stem = $("#rr-opt-stem")?.value || "auto";
    const userMediaUrl = ($("#rr-opt-user-url")?.value || "").trim();

    if (!useDemo && !foundUrl && !attachedRefFile) {
      showToast("PLEASE ATTACH A REFERENCE VIDEO OR PASTE A REEL URL");
      return;
    }

    const filesToSend = [...attachedUserFiles];
    const refToSend = attachedRefFile;
    lastRunPayload = { promptText, useDemo, explicitUrl: foundUrl };

    setFlowStage("analyse");

    // Build Real-Time 13-Step Processing Dashboard (Strictly driven by backend SSE!)
    const dashWrap = document.createElement("div");
    dashWrap.className = "rr-v2-dash";
    dashWrap.innerHTML = `
      <div class="rr-v2-dash-top">
        <div>
          <span class="mono rr-v2-step-tag" data-dash-status="1">STATUS: QUEUED</span>
          <h3 class="rr-v2-dash-title" data-dash-stage="1">Receiving Video...</h3>
        </div>
        <div class="rr-v2-dash-pct mono" data-dash-pct="1">0%</div>
      </div>

      <div class="rr-pc-master-track"><div class="rr-pc-master-fill" data-dash-bar="1" style="width:2%;"></div></div>

      <div class="rr-v2-dash-meta mono">
        <span data-dash-count="1">0 / 13 steps completed</span>
        <span data-dash-elapsed="1">Elapsed: 0m 00s</span>
        <span data-dash-eta="1">ETA: Calculating...</span>
      </div>

      <div class="rr-v2-steps-grid" data-dash-grid="1">
        ${THIRTEEN_STEPS.map((st, idx) => `
          <div class="rr-v2-step-item ${idx === 0 ? "running" : ""}" data-step-i="${idx}">
            <span class="rr-v2-step-num" data-snum="1">${String(idx + 1).padStart(2, "0")}</span>
            <span style="flex:1; min-width:0;">
              <span style="display:block; line-height:1.2;">${escHtml(st.label)}</span>
              <small class="mono" style="font-size:0.66rem; opacity:0.78;" data-sstat="1">${idx === 0 ? "Starting..." : "Pending"}</small>
            </span>
          </div>
        `).join("")}
      </div>
    `;
    rrStream.prepend(dashWrap);
    dashWrap.scrollIntoView({ behavior: "smooth", block: "start" });

    const submitBtn = $("#btn-rr-submit");
    if (submitBtn) submitBtn.disabled = true;

    const startedAt = Date.now();
    const elStatus = dashWrap.querySelector("[data-dash-status]");
    const elStage = dashWrap.querySelector("[data-dash-stage]");
    const elPct = dashWrap.querySelector("[data-dash-pct]");
    const elBar = dashWrap.querySelector("[data-dash-bar]");
    const elCount = dashWrap.querySelector("[data-dash-count]");
    const elElapsed = dashWrap.querySelector("[data-dash-elapsed]");
    const elEta = dashWrap.querySelector("[data-dash-eta]");
    const stepNodes = Array.from(dashWrap.querySelectorAll(".rr-v2-step-item"));

    const timerInterval = setInterval(() => {
      elElapsed.textContent = `Elapsed: ${formatElapsed((Date.now() - startedAt) / 1000).replace(/^Elapsed\s*/i, "")}`;
    }, 500);

    function showDashError(msg) {
      dashWrap.classList.add("failed");
      elStatus.textContent = "STATUS: FAILED";
      elStage.textContent = "Processing Stopped";
      elEta.textContent = "ETA: —";
      const existing = dashWrap.querySelector(".rr-v2-error-box");
      if (existing) existing.remove();
      const errBox = document.createElement("div");
      errBox.className = "rr-v2-error-box";
      const isIgRestricted = /instagram|private|login|restricted|unsupported|url/i.test(msg);
      errBox.innerHTML = `
        <div style="font-size:0.86rem; font-weight:700;">⚠ ${escHtml(msg)}</div>
        <div class="rr-v2-error-actions">
          <button type="button" class="btn-cobalt btn-xs mono" data-rr-retry="1">↻ Retry</button>
          ${isIgRestricted ? `<button type="button" class="btn-soft btn-xs mono" data-rr-switch-upload="1">↑ Upload Video Manually</button>` : ""}
        </div>
      `;
      errBox.querySelector("[data-rr-retry]")?.addEventListener("click", () => {
        if (lastRunPayload) startReelRecreateRun(lastRunPayload);
      });
      errBox.querySelector("[data-rr-switch-upload]")?.addEventListener("click", () => {
        switchRefTab("upload");
        $("#rr-ref-file-input")?.click();
      });
      dashWrap.appendChild(errBox);
    }

    function paintThirteenSteps(job) {
      const steps = job.steps || [];
      const isComplete = job.status === "completed";
      const isFailed = job.status === "failed";
      const doneCount = isComplete ? 13 : steps.filter((s) => s.status === "done").length;
      const pct = isComplete ? 100 : Math.max(0, Math.min(100, Number(job.progress || 0)));

      elStatus.textContent = `STATUS: ${String(job.status || "processing").toUpperCase()}`;
      elStage.textContent = isComplete ? "Your Reel Has Been Recreated!" : (job.stage || "Processing...");
      elPct.textContent = `${pct}%`;
      elBar.style.width = `${Math.max(2, pct)}%`;
      elCount.textContent = `${doneCount} / 13 steps completed`;
      if (job.eta_sec !== undefined) {
        elEta.textContent = `ETA: ${formatEta(job.eta_sec)}`;
      }
      dashWrap.classList.toggle("completed", isComplete);

      // Sync high-level flowbar
      if (isComplete) setFlowStage("export");
      else if ((job.step_index || 0) >= 7) setFlowStage("edit");
      else setFlowStage("analyse");

      stepNodes.forEach((node, i) => {
        const st = steps[i] || { status: isComplete ? "done" : "waiting", pct: isComplete ? 100 : 0 };
        node.classList.toggle("done", st.status === "done" || isComplete);
        node.classList.toggle("running", !isComplete && !isFailed && st.status === "running");
        node.classList.toggle("failed", st.status === "failed");
        const numEl = node.querySelector("[data-snum]");
        const statEl = node.querySelector("[data-sstat]");
        if (st.status === "done" || isComplete) {
          numEl.textContent = "✓";
          statEl.textContent = "Completed";
        } else if (st.status === "failed") {
          numEl.textContent = "✕";
          statEl.textContent = "Failed";
        } else if (st.status === "running") {
          numEl.textContent = String(i + 1).padStart(2, "0");
          statEl.textContent = `In progress (${st.pct || 0}%)`;
        } else {
          numEl.textContent = String(i + 1).padStart(2, "0");
          statEl.textContent = "Pending";
        }
      });
      if (window.ANKIT_STAGE) window.ANKIT_STAGE.setPulse(0.65);
    }

    try {
      const fd = new FormData();
      fd.append("reel_url", foundUrl);
      fd.append("instructions", instructionsText);
      fd.append("user_media_url", userMediaUrl);
      fd.append("opening_title", openTitle);
      fd.append("side_left", sideL);
      fd.append("side_right", sideR);
      fd.append("audio_stem", stem);
      fd.append("use_demo", String(Boolean(useDemo)));
      if (refToSend) fd.append("reference_file", refToSend);
      filesToSend.forEach((f) => fd.append("user_media", f));

      const res = await fetch("/api/v1/reel-recreate/start", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || `Server rejected request (HTTP ${res.status}).`);

      const es = new EventSource(`/api/v1/jobs/${data.job_id}/stream`);
      es.onmessage = (ev) => {
        const job = JSON.parse(ev.data);
        if (job.error) {
          es.close();
          clearInterval(timerInterval);
          showDashError("Job stream not found on server. Please retry.");
          if (submitBtn) submitBtn.disabled = false;
          return;
        }
        paintThirteenSteps(job);
        if (job.status === "completed") {
          es.close();
          clearInterval(timerInterval);
          elElapsed.textContent = `Elapsed: ${formatElapsed((Date.now() - startedAt) / 1000).replace(/^Elapsed\s*/i, "")}`;
          elEta.textContent = "ETA: Done";
          activeJob = job;
          appendCompletionCard(job, true);
          refreshRecentReels();
          showToast("✓ YOUR REEL HAS BEEN RECREATED!");
          if (submitBtn) submitBtn.disabled = false;
        } else if (job.status === "failed") {
          es.close();
          clearInterval(timerInterval);
          showDashError(job.error_message || "Video processing failed. Please check your input or upload the video manually.");
          if (submitBtn) submitBtn.disabled = false;
        }
      };
      es.onerror = () => {
        es.close();
        clearInterval(timerInterval);
        showDashError("Network interruption while streaming live progress. Please retry.");
        if (submitBtn) submitBtn.disabled = false;
      };
    } catch (err) {
      clearInterval(timerInterval);
      showDashError(err.message || String(err));
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  // Final Output Card ("Your Reel Has Been Recreated!") + AI Editing Plan + Editable Project Exports + Studio Controls
  function appendCompletionCard(job, autoOpenDrawer = true) {
    activeJob = job;
    setFlowStage("export");
    const bp = job.blueprint || {};
    const recreatedRel = bp.recreated_relpath || bp.source_relpath || "source.mp4";
    const videoUrl = `/api/v1/jobs/${job.id}/files/${recreatedRel}`;
    const srtUrl = bp.captions_srt_relpath ? `/api/v1/jobs/${job.id}/files/${bp.captions_srt_relpath}` : "";
    const meta = bp.metadata || {};
    const ed = job.template_state?.editorial || bp.editorial || {};
    const plan = bp.editing_plan || {};
    const speechMeta = plan.speech_dialogue || bp.speech_meta || {};
    const durSec = Number(meta.duration || plan.duration_sec || 0).toFixed(1);
    const resStr = `${meta.width || "--"}×${meta.height || "--"}`;

    const reelOrigTitle = String(bp.title || job.title || "Recreated Reel").replace(/[<>:"/\\|?*]+/g, " - ").trim() || "Recreated Reel";
    const reelMp4Dl = `${reelOrigTitle}.mp4`;
    const reelSrtDl = `${reelOrigTitle}.srt`;
    const reelTxtDl = `${reelOrigTitle} (Transcript).txt`;
    const reelMp4Href = `${videoUrl}${videoUrl.includes("?") ? "&" : "?"}dl=${encodeURIComponent(reelMp4Dl)}`;
    const reelSrtHref = srtUrl ? `${srtUrl}${srtUrl.includes("?") ? "&" : "?"}dl=${encodeURIComponent(reelSrtDl)}` : "#";

    const wrap = document.createElement("div");
    wrap.className = "rr-editor-note";
    wrap.dataset.jobCard = job.id;
    wrap.innerHTML = `
      <div class="rr-complete-card" style="padding:20px;">
        <div class="rr-v2-out-hero">
          <div class="rr-v2-out-player">
            <video controls playsinline src="${videoUrl}?t=${Date.now()}" data-card-video="1"></video>
          </div>
          <div>
            <span class="mono rr-v2-step-tag" style="color:var(--emerald);">✓ RENDER COMPLETE · READY TO DOWNLOAD &amp; EDIT</span>
            <h2 style="margin:2px 0 6px; font-size:1.45rem; color:var(--ink);">Your Reel Has Been Recreated!</h2>
            <p class="text-muted" style="margin:0 0 10px; font-size:0.86rem;">
              ${escHtml(plan.overall_editing_style || bp.title || "AI Recreated Reel")}
            </p>

            <div class="rr-v2-out-specs">
              <span class="rr-v2-spec-pill">DURATION: ${durSec}s</span>
              <span class="rr-v2-spec-pill">RESOLUTION: ${resStr}</span>
              <span class="rr-v2-spec-pill">FORMAT: MP4 (H.264 / AAC)</span>
              <span class="rr-v2-spec-pill">SCENES / CUTS: ${(bp.slices || []).length}</span>
              <span class="rr-v2-spec-pill">MUSIC: ${bp.audio?.bpm || "--"} BPM</span>
              <span class="rr-v2-spec-pill">GRADE: ${escHtml(bp.color_grade?.look_name || "Natural Cinema")}</span>
            </div>

            <div class="rr-complete-btns" style="margin-bottom:14px;">
              <button type="button" class="btn-cobalt" data-play-pause="1">▶ Play / Pause Preview</button>
              <a class="btn-emerald" href="${reelMp4Href}" download="${escHtml(reelMp4Dl)}" data-dl-vid="1">↓ Download Video (MP4)</a>
              <button type="button" class="btn-soft btn-sm mono" data-toggle-player="1">⚙ Studio Timeline &amp; Swap Cuts</button>
              ${srtUrl ? `<a class="btn-soft btn-sm mono" data-quick-srt-dl="1" href="${reelSrtHref}" download="${escHtml(reelSrtDl)}">↓ Download .SRT</a>` : `<a class="btn-soft btn-sm mono hidden" data-quick-srt-dl="1" href="#" download="${escHtml(reelSrtDl)}">↓ .SRT</a>`}
            </div>

            <!-- AI Reference Analysis & Editing Plan Summary -->
            <details open style="margin-bottom:14px; border:1px solid var(--glass-border); border-radius:12px; padding:11px 13px; background:#FFFFFF;">
              <summary class="mono" style="cursor:pointer; font-size:0.74rem; font-weight:800; color:var(--accent-deep);">
                AI REFERENCE VIDEO ANALYSIS &amp; EDITING PLAN (15 SIGNALS)
              </summary>
              <div class="rr-v2-plan-grid">
                <div class="rr-v2-plan-cell">
                  <strong class="mono">OVERALL EDITING STYLE</strong>
                  <span>${escHtml(plan.overall_editing_style || "Rhythmic Cinematic Reel")}</span>
                </div>
                <div class="rr-v2-plan-cell">
                  <strong class="mono">PACING &amp; CUTS</strong>
                  <span>${(bp.slices || []).length} scenes · ${plan.cuts_per_minute || "--"} cuts/min · ${(plan.beat_timestamps || []).length} beats</span>
                </div>
                <div class="rr-v2-plan-cell">
                  <strong class="mono">CAMERA MOVEMENTS</strong>
                  <span>Dominant: ${escHtml((plan.camera_movements?.dominant || "static").replace(/_/g, " "))}</span>
                </div>
                <div class="rr-v2-plan-cell">
                  <strong class="mono">SPEECH &amp; CAPTIONS</strong>
                  <span>${speechMeta.cue_count || 0} cues (${escHtml(speechMeta.language || "auto")}) · ${plan.caption_style_placement?.enabled ? "Burned into MP4 + .SRT" : ".SRT Track Ready"}</span>
                </div>
                <div class="rr-v2-plan-cell">
                  <strong class="mono">COLOUR GRADING</strong>
                  <span>${escHtml(plan.color_grading?.look_name || "Natural Cinema")} · Skin-tone safe</span>
                </div>
                <div class="rr-v2-plan-cell">
                  <strong class="mono">APPLIED ACTIONS</strong>
                  <span>${escHtml((plan.applied_actions || []).slice(0, 3).join(" · ") || "Beat-synced cuts & render")}</span>
                </div>
              </div>
            </details>

            <!-- Genuine Editable Project Export Section -->
            <div style="border-top:1px solid var(--glass-border); padding-top:12px;">
              <div class="mono" style="font-size:0.72rem; font-weight:800; color:var(--ink);">
                EDITABLE PROJECT EXPORT (MULTI-TRACK TIMELINE + MEDIA + AUDIO + .SRT + .CUBE LUT)
              </div>
              <div class="rr-v2-proj-grid">
                <button type="button" class="rr-v2-proj-btn" data-ed-exp="premiere_pro">
                  ${EDITOR_SVGS.premiere_pro}
                  <span><strong>Adobe Premiere Pro</strong><small class="mono">Genuinely Supported · .XML + .SRT + LUT</small></span>
                </button>
                <button type="button" class="rr-v2-proj-btn" data-ed-exp="davinci_resolve">
                  ${EDITOR_SVGS.davinci_resolve}
                  <span><strong>DaVinci Resolve</strong><small class="mono">Genuinely Supported · .FCPXML + .OTIO</small></span>
                </button>
                <button type="button" class="rr-v2-proj-btn" data-ed-exp="capcut">
                  ${EDITOR_SVGS.capcut}
                  <span><strong>CapCut Draft</strong><small class="mono">Genuinely Supported · draft_content.json</small></span>
                </button>
                <button type="button" class="rr-v2-proj-btn" data-ed-exp="after_effects">
                  ${EDITOR_SVGS.after_effects}
                  <span><strong>After Effects (.AEP)</strong><small class="mono">Native .AEP Builder + Timeline .SRT</small></span>
                </button>
              </div>
              <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">
                <button type="button" class="btn-soft btn-xs mono" data-ed-exp="alight_motion">Alight Motion (.XML)</button>
                <button type="button" class="btn-soft btn-xs mono" data-ed-exp="blender">Blender VSE (.PY)</button>
                <button type="button" class="btn-soft btn-xs mono" data-ed-exp="lut_cube">33³ .CUBE Color LUT</button>
                <button type="button" class="btn-soft btn-xs mono" data-ed-exp="master_bundle">All-In-One Project Pack (.ZIP)</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Inline Expandable Studio Timeline Controls (Swap Clips / Title & Re-Render / Stems / Timeline SRT) -->
        <div class="rr-player-drawer ${autoOpenDrawer ? "" : "hidden"}" data-player-drawer="1" style="margin-top:16px;">
          <div>
            <div class="rr-inspect-tabs">
              <button type="button" class="rr-itab active" data-itab="slices">01 Swap Cuts (${(bp.slices || []).length})</button>
              <button type="button" class="rr-itab" data-itab="editorial">02 Title &amp; Re-Render</button>
              <button type="button" class="rr-itab" data-itab="stems">03 Song &amp; Vocals</button>
              <button type="button" class="rr-itab" data-itab="srt">04 Timeline .SRT &amp; Transcript</button>
              <button type="button" class="rr-itab" data-itab="p1tl">05 Frame Timeline JSON &amp; GLSL FX</button>
            </div>

            <!-- Pane 1: Swap Cuts / Auto-Cut Your Full Video -->
            <div class="rr-ipane active" data-ipane="slices">
              <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px; align-items:center;">
                <label class="btn-cobalt btn-xs" style="cursor:pointer;">
                  <input type="file" accept="video/*" hidden data-auto-remake-upload="${job.id}" />
                  ⚡ Auto-Cut 1 Full Video Into All Cuts
                </label>
                <span class="mono text-muted" style="font-size:0.72rem;">Or click any cut below to replace / edit in another tool:</span>
              </div>
              <div class="rr-mini-slices" data-slices-box="1"></div>
            </div>

            <!-- Pane 2: Edit Opening Title / Side Labels / Audio & Fast Re-Render -->
            <div class="rr-ipane" data-ipane="editorial">
              <div class="rr-instr-grid" style="grid-template-columns:1fr 1fr; margin-bottom:10px;">
                <label class="rr-field"><span class="mono">OPENING TITLE</span><input type="text" data-ed-title value="${escHtml(ed.opening_title || "")}" placeholder="e.g. OCTOBER" /></label>
                <label class="rr-field"><span class="mono">AUDIO STEM</span>
                  <select data-ed-stem>
                    <option value="song" ${(job.template_state?.audio_stem || "song") === "song" ? "selected" : ""}>Isolated Song</option>
                    <option value="master" ${job.template_state?.audio_stem === "master" ? "selected" : ""}>Original Master</option>
                    <option value="vocals" ${job.template_state?.audio_stem === "vocals" ? "selected" : ""}>Vocals Only</option>
                  </select>
                </label>
                <label class="rr-field"><span class="mono">SIDE LABEL LEFT</span><input type="text" data-ed-sl value="${escHtml(ed.side_left || "")}" placeholder="e.g. LIFE IN" /></label>
                <label class="rr-field"><span class="mono">SIDE LABEL RIGHT</span><input type="text" data-ed-sr value="${escHtml(ed.side_right || "")}" placeholder="e.g. OCTOBER" /></label>
              </div>
              <button type="button" class="btn-cobalt btn-sm" data-btn-rerender="${job.id}">⚡ Apply Changes &amp; Fast Re-Render</button>
              <div class="mono text-accent hidden" style="font-size:0.76rem; margin-top:8px;" data-rerender-status="1"></div>
            </div>

            <!-- Pane 3: Audio Stems -->
            <div class="rr-ipane" data-ipane="stems" data-stems-box="1"></div>

            <!-- Pane 4: Multi-Language / Hinglish Full-Timeline Word & Sentence SRT + Transcript -->
            <div class="rr-ipane" data-ipane="srt" data-srt-pane="1">
              <div class="rr-srt-config">
                <div class="rr-srt-grid">
                  <label class="rr-field">
                    <span class="mono">LANGUAGE / SCRIPT (ALL LANGUAGES + HINGLISH)</span>
                    <select data-srt-lang>
                      <option value="hinglish" selected>Hinglish (Roman Hindi + English)</option>
                      <option value="english">English (Global)</option>
                      <option value="hindi">Hindi (हिन्दी Devanagari)</option>
                      <option value="punjabi">Punjabi (ਪੰਜਾਬੀ)</option>
                      <option value="marathi">Marathi (मराठी)</option>
                      <option value="gujarati">Gujarati (ગુજરાતી)</option>
                      <option value="tamil">Tamil (தமிழ்)</option>
                      <option value="telugu">Telugu (తెలుగు)</option>
                      <option value="bengali">Bengali (বাংলা)</option>
                      <option value="urdu">Urdu (اردو)</option>
                      <option value="spanish">Spanish (Español)</option>
                      <option value="french">French (Français)</option>
                      <option value="german">German (Deutsch)</option>
                      <option value="arabic">Arabic (العربية)</option>
                      <option value="japanese">Japanese (日本語)</option>
                      <option value="korean">Korean (한국어)</option>
                      <option value="auto">Auto-Detect Spoken Language</option>
                    </select>
                  </label>
                  <label class="rr-field">
                    <span class="mono">WORD / SENTENCE MODE</span>
                    <select data-srt-mode>
                      <option value="word">Word-by-Word Pop (1 Word / Cue — Viral AE Style)</option>
                      <option value="words" selected>Custom Word Length (N Words / Cue)</option>
                      <option value="sentence">Sentence / Max Character Length</option>
                    </select>
                  </label>
                  <label class="rr-field" data-srt-w-wrap>
                    <span class="mono">WORDS PER SUBTITLE CUE: <strong data-srt-w-val>3 words</strong></span>
                    <input type="range" min="1" max="15" value="3" data-srt-words />
                  </label>
                  <label class="rr-field hidden" data-srt-c-wrap>
                    <span class="mono">MAX SENTENCE LENGTH: <strong data-srt-c-val>36 chars</strong></span>
                    <input type="range" min="12" max="90" value="36" data-srt-chars />
                  </label>
                  <label class="rr-field">
                    <span class="mono">AUDIO TRACK TO ANALYZE</span>
                    <select data-srt-src>
                      <option value="auto" selected>Auto (Kim_Vocal_2 Isolated Vocals First)</option>
                      <option value="vocals">Vocals Only (Zero Music Bleed)</option>
                      <option value="master">Original Reel Master Audio</option>
                      <option value="recreated">Recreated Video Audio</option>
                    </select>
                  </label>
                  <label class="rr-field" style="flex-direction:row; align-items:center; gap:8px; padding-top:14px;">
                    <input type="checkbox" data-srt-upper style="width:16px; height:16px; accent-color:var(--accent);" />
                    <span class="mono" style="margin:0;">ALL CAPS (BOLD REELS STYLE)</span>
                  </label>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-top:10px;">
                  <button type="button" class="btn-cobalt btn-sm" data-btn-gen-srt="${job.id}">⚡ Analyze Reel Timeline &amp; Generate .SRT + Full Transcript</button>
                  <span class="mono text-muted" style="font-size:0.70rem;">Syncs automatically into Premiere Pro, DaVinci Resolve, CapCut &amp; After Effects (.AEP)!</span>
                </div>
              </div>

              <div class="mono text-accent hidden" style="font-size:0.76rem; margin-top:10px;" data-srt-status="1"></div>

              <div class="rr-srt-result hidden" data-srt-result="1">
                <div class="rr-srt-res-head mono" data-srt-summary="1"></div>
                <div class="rr-srt-actions">
                  <a class="btn-emerald btn-xs mono" data-srt-dl="1" href="#" download="${escHtml(reelSrtDl)}">↓ Download .SRT</a>
                  <a class="btn-soft btn-xs mono" data-txt-dl="1" href="#" download="${escHtml(reelTxtDl)}">↓ Full Transcript (.TXT)</a>
                  <button type="button" class="btn-soft btn-xs mono" data-btn-copy-txt="1">⧉ Copy Transcript</button>
                  <button type="button" class="btn-ink btn-xs mono" data-btn-srt-ae="1">⚡ Open in After Effects (.AEP) With Timeline SRT Layers</button>
                </div>

                <div class="rr-srt-transcript-box">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                    <span class="mono text-accent" style="font-size:0.68rem; font-weight:800;">FULL GENERATED TRANSCRIPT (EDITABLE — FIX ANY WORD &amp; REBUILD SRT!)</span>
                    <button type="button" class="btn-soft btn-xs mono" data-btn-rebuild-srt="1">↻ Rebuild .SRT from Edited Text</button>
                  </div>
                  <textarea rows="3" class="tk-text-input" data-srt-transcript-ta="1" placeholder="Full transcript will appear here..."></textarea>
                </div>

                <div class="mono text-accent" style="font-size:0.68rem; font-weight:800; margin:10px 0 5px;">TIMELINE-SYNCED SRT CUES (CLICK ANY CUE TO JUMP VIDEO!)</div>
                <div class="rr-srt-cues-list" data-srt-cues-list="1"></div>
              </div>
            </div>

            <!-- Pane 5: Phase 1+2 Frame-by-Frame JSON Timeline + Phase 3 Overlays & Text Layers -->
            <div class="rr-ipane" data-ipane="p1tl" data-p1tl-pane="1">
              <div class="mono text-muted" style="font-size:0.74rem;" data-p1tl-host="1">Loading frame-by-frame analysis_timeline.json...</div>
              <div data-p3-host="1"></div>
            </div>
          </div>

          <!-- Cross-Tool Pipeline Continuation Strip -->
          <div class="chain-next-box" style="margin-top:14px;">
            <div class="chain-next-head mono">
              <span>🔗 CONTINUE THIS REEL IN ANY OTHER STUDIO TOOL (ZERO EXPORT / ZERO UPLOAD)</span>
            </div>
            <div class="chain-pills-row">
              <button type="button" class="chain-pill-btn" data-rr-chain="effects_vault">→ 1,034+ Pro FX Vault</button>
              <button type="button" class="chain-pill-btn" data-rr-chain="vocal_remover">→ Neural Vocal/Music AI</button>
              <button type="button" class="chain-pill-btn" data-rr-chain="auto_captions">→ 3D Auto Captions</button>
              <button type="button" class="chain-pill-btn" data-rr-chain="enhance">→ AI Enhance 4K</button>
              <button type="button" class="chain-pill-btn" data-rr-chain="social_seo">→ Viral IG/YT SEO</button>
              <button type="button" class="chain-pill-btn" data-rr-chain="thumbnail">→ Photoshop Thumbnails</button>
            </div>
          </div>
        </div>
      </div>
    `;
    rrStream.prepend(wrap);
    wrap.scrollIntoView({ behavior: "smooth", block: "start" });

    // Populate slices & audio stems inside the drawer
    populateCardSlices(wrap, job);
    populateCardStems(wrap, job);

    // Wire Play/Pause button on final preview video
    const cardVid = wrap.querySelector("[data-card-video]");
    const playPauseBtn = wrap.querySelector("[data-play-pause]");
    if (playPauseBtn && cardVid) {
      playPauseBtn.addEventListener("click", () => {
        if (cardVid.paused) {
          cardVid.play().catch(() => {});
          playPauseBtn.textContent = "⏸ Pause Preview";
        } else {
          cardVid.pause();
          playPauseBtn.textContent = "▶ Play Preview";
        }
      });
      cardVid.addEventListener("pause", () => { playPauseBtn.textContent = "▶ Play Preview"; });
      cardVid.addEventListener("play", () => { playPauseBtn.textContent = "⏸ Pause Preview"; });
    }

    // Wire Studio Timeline drawer toggle
    const drawer = wrap.querySelector("[data-player-drawer]");
    wrap.querySelector("[data-toggle-player]")?.addEventListener("click", () => {
      const opening = drawer.classList.toggle("hidden") === false;
      if (opening) drawer.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    // Wire Official Editor Export buttons
    wrap.querySelectorAll("[data-ed-exp]").forEach((btn) => {
      btn.addEventListener("click", () => triggerEditorExport(job.id, btn.dataset.edExp));
    });

    // Wire drawer tabs
    wrap.querySelectorAll("[data-itab]").forEach((tb) => {
      tb.addEventListener("click", () => {
        wrap.querySelectorAll("[data-itab]").forEach((x) => x.classList.toggle("active", x === tb));
        wrap.querySelectorAll("[data-ipane]").forEach((p) => p.classList.toggle("active", p.dataset.ipane === tb.dataset.itab));
        if (tb.dataset.itab === "p1tl") {
          const p3Host = wrap.querySelector("[data-p3-host]");
          const cardVideoEl = wrap.querySelector("[data-card-video]");
          if (p3Host && window.EA_PHASE3_STUDIO) {
            window.EA_PHASE3_STUDIO.mount(p3Host, cardVideoEl, job.id);
          }
          const host = wrap.querySelector("[data-p1tl-host]");
          if (host && !host.dataset.loaded) {
            host.dataset.loaded = "1";
            fetch(`/api/v1/jobs/${job.id}/timeline`)
              .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Timeline JSON not found for this older job — run a new Reel Clone!"))))
              .then((tl) => {
                const evs = tl.events || [];
                const nm = tl.not_matched || [];
                host.innerHTML = `
                  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
                    <span class="mono" style="font-weight:700;color:var(--dn-accent,#1A73E8);">
                      ${tl.fps} FPS · ${tl.total_frames} FRAMES · ${tl.bpm} BPM (${escHtml(tl.beat_engine)}) · ${(tl.cuts || []).length} CUTS · ${evs.length} EVENTS
                    </span>
                    <a class="btn-soft btn-xs mono" href="/api/v1/jobs/${job.id}/timeline" download="analysis_timeline_${job.id}.json">↓ Download JSON</a>
                  </div>
                  <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow:auto;">
                    ${evs.map((e) => `<div style="padding:7px 10px;border-radius:10px;background:#D8D7D2;display:flex;justify-content:space-between;font-size:0.72rem;"><strong>${escHtml(e.effect_id.toUpperCase())}</strong><span>frames ${e.start_frame}–${e.end_frame} (${e.start_sec}s) · conf ${e.confidence}</span></div>`).join("") || "<div>No phase-1 events detected.</div>"}
                  </div>
                  ${nm.length ? `<div style="margin-top:10px;"><strong class="mono" style="color:#B45309;font-size:0.70rem;">⚠ NOT MATCHED (${nm.length}):</strong> ${nm.map((n) => `<span style="display:inline-block;margin:3px 4px 0 0;padding:3px 8px;border-radius:99px;background:#FEF3C7;color:#92400E;font-size:0.68rem;">${escHtml(n.type)} @ ${n.timestamp_sec}s</span>`).join("")}</div>` : ""}
                `;
              })
              .catch((err) => {
                host.textContent = err.message || "Could not load timeline JSON.";
              });
          }
        }
      });
    });

    // Wire Quick "CC Timeline .SRT & Transcript" button right on the completion card
    wrap.querySelector("[data-open-srt-tab]")?.addEventListener("click", () => {
      drawer.classList.remove("hidden");
      const srtTabBtn = wrap.querySelector('[data-itab="srt"]');
      srtTabBtn?.click();
      drawer.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    // Wire Timeline SRT Controls (Word vs Sentence length toggles + Generate + Rebuild + AE Launch)
    const srtModeEl = wrap.querySelector("[data-srt-mode]");
    const srtWWrap = wrap.querySelector("[data-srt-w-wrap]");
    const srtCWrap = wrap.querySelector("[data-srt-c-wrap]");
    const srtWordsIn = wrap.querySelector("[data-srt-words]");
    const srtCharsIn = wrap.querySelector("[data-srt-chars]");
    const srtWVal = wrap.querySelector("[data-srt-w-val]");
    const srtCVal = wrap.querySelector("[data-srt-c-val]");

    function syncSrtModeUI() {
      const m = srtModeEl?.value || "words";
      if (srtWWrap) srtWWrap.classList.toggle("hidden", m !== "words");
      if (srtCWrap) srtCWrap.classList.toggle("hidden", m !== "sentence");
    }
    srtModeEl?.addEventListener("change", syncSrtModeUI);
    srtWordsIn?.addEventListener("input", () => { if (srtWVal) srtWVal.textContent = `${srtWordsIn.value} word${srtWordsIn.value === "1" ? "" : "s"}`; });
    srtCharsIn?.addEventListener("input", () => { if (srtCVal) srtCVal.textContent = `${srtCharsIn.value} chars`; });
    syncSrtModeUI();

    async function runReelTimelineSRT(useEditedText = false) {
      const stEl = wrap.querySelector("[data-srt-status]");
      const resWrap = wrap.querySelector("[data-srt-result]");
      const genBtn = wrap.querySelector("[data-btn-gen-srt]");
      if (stEl) {
        stEl.classList.remove("hidden");
        stEl.textContent = useEditedText
          ? "Rebuilding timeline-synced .SRT from your edited transcript..."
          : "Analyzing full Reel audio timeline with Whisper AI + Hinglish/Language engine (please wait ~4–12s)...";
      }
      if (genBtn) genBtn.disabled = true;
      try {
        const body = {
          language: wrap.querySelector("[data-srt-lang]")?.value || "hinglish",
          mode: srtModeEl?.value || "words",
          words_per_cue: Number(srtWordsIn?.value || 3),
          max_chars: Number(srtCharsIn?.value || 36),
          max_lines: 2,
          audio_source: wrap.querySelector("[data-srt-src]")?.value || "auto",
          uppercase: Boolean(wrap.querySelector("[data-srt-upper]")?.checked),
          custom_transcript: useEditedText ? (wrap.querySelector("[data-srt-transcript-ta]")?.value || "") : "",
        };
        const res = await fetch(`/api/v1/templates/${job.id}/generate-srt`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.detail || "Timeline SRT generation failed");

        if (stEl) stEl.classList.add("hidden");
        resWrap?.classList.remove("hidden");

        const sumEl = wrap.querySelector("[data-srt-summary]");
        if (sumEl) {
          sumEl.textContent = `✓ ${d.cue_count} TIMELINE CUES · ${d.word_count} WORDS · ${String(d.language || "").toUpperCase()} (${String(d.mode || "").toUpperCase()}) · AUDIO: ${d.audio_source_used} · SYNCED TO AE / PR / RESOLVE!`;
        }
        const dlSrt = wrap.querySelector("[data-srt-dl]");
        const quickSrt = wrap.querySelector("[data-quick-srt-dl]");
        const dlTxt = wrap.querySelector("[data-txt-dl]");
        const bust = `?t=${Date.now()}`;
        if (dlSrt) dlSrt.href = d.srt_url + bust;
        if (quickSrt) { quickSrt.href = d.srt_url + bust; quickSrt.classList.remove("hidden"); }
        if (dlTxt) dlTxt.href = d.transcript_url + bust;

        const ta = wrap.querySelector("[data-srt-transcript-ta]");
        if (ta) ta.value = d.full_transcript || "";

        const cuesList = wrap.querySelector("[data-srt-cues-list]");
        if (cuesList) {
          cuesList.innerHTML = (d.cues || []).map((c) => `
            <button type="button" class="rr-srt-cue-row" data-jump-sec="${c.start}">
              <span class="mono rr-srt-idx">#${c.index}</span>
              <span class="mono rr-srt-ts">${c.start_srt} → ${c.end_srt}</span>
              <span class="rr-srt-txt">${escHtml(c.text).replace(/\n/g, " / ")}</span>
            </button>
          `).join("");
          cuesList.querySelectorAll("[data-jump-sec]").forEach((rowBtn) => {
            rowBtn.addEventListener("click", () => {
              const v = wrap.querySelector("[data-card-video]");
              if (v) { v.currentTime = Number(rowBtn.dataset.jumpSec || 0); v.play().catch(() => {}); }
            });
          });
        }
        showToast(`✓ ${d.cue_count} ${String(d.language).toUpperCase()} TIMELINE SRT CUES READY & SYNCED TO AFTER EFFECTS!`);
      } catch (err) {
        if (stEl) stEl.textContent = `Error: ${err.message || err}`;
      } finally {
        if (genBtn) genBtn.disabled = false;
      }
    }

    wrap.querySelector("[data-btn-gen-srt]")?.addEventListener("click", () => runReelTimelineSRT(false));
    wrap.querySelector("[data-btn-rebuild-srt]")?.addEventListener("click", () => runReelTimelineSRT(true));
    wrap.querySelector("[data-btn-copy-txt]")?.addEventListener("click", () => {
      const txt = wrap.querySelector("[data-srt-transcript-ta]")?.value || "";
      navigator.clipboard?.writeText(txt).then(() => showToast("✓ Full Transcript Copied!"));
    });
    wrap.querySelector("[data-btn-srt-ae]")?.addEventListener("click", () => triggerEditorExport(job.id, "after_effects"));

    // Wire Auto-Cut 1 Full Video upload inside drawer
    wrap.querySelector("[data-auto-remake-upload]")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      showToast(`AUTO-CUTTING "${file.name}" ACROSS ALL ${(bp.slices || []).length} CUTS...`);
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/v1/templates/${job.id}/auto-remake/upload?auto_render=true`, { method: "POST", body: fd });
      const d = await res.json();
      e.target.value = "";
      if (!res.ok) { showToast(d.detail || "Auto-cut failed"); return; }
      job.template_state.slot_media = d.slot_media || {};
      populateCardSlices(wrap, job);
      if (d.render_id) pollFastRerender(job.id, d.render_id, wrap);
    });

    // Wire Editorial Title / Side Labels Fast Re-Render
    wrap.querySelector("[data-btn-rerender]")?.addEventListener("click", async () => {
      const stEl = wrap.querySelector("[data-rerender-status]");
      stEl.classList.remove("hidden");
      stEl.textContent = "Starting fast FFmpeg re-render...";
      const res = await fetch(`/api/v1/templates/${job.id}/editorial`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opening_title: wrap.querySelector("[data-ed-title]").value,
          side_left: wrap.querySelector("[data-ed-sl]").value,
          side_right: wrap.querySelector("[data-ed-sr]").value,
          audio_stem: wrap.querySelector("[data-ed-stem]").value,
        }),
      });
      const d = await res.json();
      if (!res.ok) { stEl.textContent = d.detail || "Re-render failed"; return; }
      pollFastRerender(job.id, d.render_id, wrap);
    });

    // Wire Cross-Tool Pipeline continuation buttons
    wrap.querySelectorAll("[data-rr-chain]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const curVid = wrap.querySelector("[data-dl-vid]").getAttribute("href");
        window.EA_PIPELINE.sendToTool(btn.dataset.rrChain, {
          url: curVid,
          kind: "video",
          label: bp.title || "Recreated Reel",
          origin: { type: "reel_full", jobId: job.id, toolId: "reel_recreate", label: "Reel Recreate" },
        });
      });
    });
  }

  function populateCardSlices(wrap, job) {
    const box = wrap.querySelector("[data-slices-box]");
    if (!box) return;
    const bp = job.blueprint || {};
    const slotMedia = job.template_state?.slot_media || {};

    box.innerHTML = (bp.slices || []).map((sl) => {
      const ov = slotMedia[sl.id];
      const thumb = ov ? `/api/v1/jobs/${job.id}/files/${ov.thumb_relpath}` : `/api/v1/jobs/${job.id}/files/${sl.thumb_relpath}`;
      const clipUrl = ov ? `/api/v1/jobs/${job.id}/files/${ov.relpath}` : `/api/v1/jobs/${job.id}/files/${sl.clip_relpath}`;
      const kind = ov ? ov.kind : "video";
      return `
        <div class="rr-mini-slice">
          <img src="${thumb}" alt="${escHtml(sl.label)}" loading="lazy" />
          <div class="rr-mini-slice-body">
            <strong class="mono">${escHtml(sl.label)} · ${sl.duration_sec.toFixed(1)}s</strong>
            <div class="rr-mini-slice-btns">
              <label class="slice-chain-pill" style="cursor:pointer;">
                <input type="file" accept="image/*,video/*" hidden data-swap-slot="${sl.id}" />
                ${ov ? "Swap ✓" : "Replace"}
              </label>
              <button type="button" class="slice-chain-pill" data-slot-tool="enhance" data-sid="${sl.id}" data-slbl="${escHtml(sl.label)}" data-surl="${clipUrl}" data-skind="${kind}">✦</button>
              <button type="button" class="slice-chain-pill" data-slot-tool="auto_captions" data-sid="${sl.id}" data-slbl="${escHtml(sl.label)}" data-surl="${clipUrl}" data-skind="${kind}">Cc</button>
              <button type="button" class="slice-chain-pill" data-slot-tool="remove_bg" data-sid="${sl.id}" data-slbl="${escHtml(sl.label)}" data-surl="${clipUrl}" data-skind="${kind}">◐</button>
            </div>
          </div>
        </div>
      `;
    }).join("");

    box.querySelectorAll("input[data-swap-slot]").forEach((inp) => {
      inp.addEventListener("change", async () => {
        const f = inp.files?.[0];
        if (!f) return;
        const sid = inp.dataset.swapSlot;
        const fd = new FormData();
        fd.append("file", f);
        const res = await fetch(`/api/v1/templates/${job.id}/slots/${sid}/media`, { method: "POST", body: fd });
        const d = await res.json();
        if (!res.ok) { showToast(d.detail || "Upload failed"); return; }
        job.template_state.slot_media = job.template_state.slot_media || {};
        job.template_state.slot_media[sid] = d.media;
        populateCardSlices(wrap, job);
        showToast(`${sid.toUpperCase()} SWAPPED — RE-RENDERING FAST...`);
        const rr = await fetch(`/api/v1/templates/${job.id}/render`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ format: "mp4" }) });
        const rd = await rr.json();
        if (rr.ok && rd.render_id) pollFastRerender(job.id, rd.render_id, wrap);
      });
    });

    box.querySelectorAll("[data-slot-tool]").forEach((b) => {
      b.addEventListener("click", () => {
        window.EA_PIPELINE.sendToTool(b.dataset.slotTool, {
          url: b.dataset.surl,
          kind: b.dataset.skind || "video",
          label: `Reel ${b.dataset.slbl}`,
          origin: { type: "reel_slot", jobId: job.id, slotId: b.dataset.sid, toolId: "reel_recreate", label: `Reel ${b.dataset.slbl}` },
        });
      });
    });
  }

  function populateCardStems(wrap, job) {
    const box = wrap.querySelector("[data-stems-box]");
    if (!box) return;
    const stems = job.blueprint?.audio?.stems || {};
    const defs = [
      { k: "song", n: "Isolated Song (Music)" },
      { k: "vocals", n: "Vocals / Speech" },
      { k: "drums", n: "Drums & Beat Hits" },
      { k: "master", n: "Original Master" },
    ];
    box.innerHTML = `<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">` + defs.map((d) => {
      const s = stems[d.k];
      if (!s) return "";
      const mp3 = `/api/v1/jobs/${job.id}/files/${s.mp3_relpath}`;
      const wav = `/api/v1/jobs/${job.id}/files/${s.wav_relpath}`;
      return `
        <div class="stem-card" style="padding:12px;">
          <strong style="font-size:0.84rem;">${d.n}</strong>
          <audio controls src="${mp3}" style="height:34px;"></audio>
          <div style="display:flex; gap:6px;">
            <a class="slice-mini-btn mono" href="${mp3}" download="${d.k}.mp3">MP3</a>
            <a class="slice-mini-btn mono" href="${wav}" download="${d.k}.wav">WAV</a>
          </div>
        </div>`;
    }).join("") + `</div>`;
  }

  function pollFastRerender(jobId, renderId, cardWrap = null) {
    const wrap = cardWrap || document.querySelector(`[data-job-card="${jobId}"]`);
    const stEl = wrap?.querySelector("[data-rerender-status]");
    if (stEl) { stEl.classList.remove("hidden"); stEl.textContent = "Re-rendering with native FFmpeg (5%)..."; }
    const poll = setInterval(async () => {
      try {
        const st = await (await fetch(`/api/v1/renders/${renderId}`)).json();
        if (stEl) stEl.textContent = `Fast FFmpeg compiling... ${st.progress}%`;
        if (st.status === "completed") {
          clearInterval(poll);
          const freshUrl = `/api/v1/jobs/${jobId}/files/${st.output_relpath}`;
          if (wrap) {
            const vid = wrap.querySelector("[data-card-video]");
            const dl = wrap.querySelector("[data-dl-vid]");
            if (vid) { vid.src = `${freshUrl}?t=${Date.now()}`; vid.play().catch(() => {}); }
            if (dl) dl.href = freshUrl;
            if (stEl) stEl.textContent = "✓ Updated video ready!";
          }
          showToast("✓ RECREATED VIDEO UPDATED!");
        } else if (st.status === "failed") {
          clearInterval(poll);
          if (stEl) stEl.textContent = `Render error: ${st.error_message}`;
        }
      } catch (_e) { clearInterval(poll); }
    }, 500);
  }

  async function refreshRecentReels() {
    try {
      const res = await fetch("/api/v1/jobs?limit=6");
      const data = await res.json();
      const completed = (data.items || []).filter((j) => j.status === "completed");
      if (!completed.length) return;
      $("#rr-recent-bar")?.classList.remove("hidden");
      $("#rr-recent-pills").innerHTML = completed
        .map((j) => `<button type="button" class="recent-pill" data-recent-job="${j.id}">${escHtml(j.platform.toUpperCase())} · ${escHtml((j.title || "Reel").slice(0, 26))}</button>`)
        .join("");
      $$("[data-recent-job]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const jr = await fetch(`/api/v1/jobs/${btn.dataset.recentJob}`);
          const job = await jr.json();
          rrStream.innerHTML = "";
          appendCompletionCard(job, true);
          showToast("LOADED COMPLETED REEL");
        });
      });
    } catch (_e) {}
  }
  refreshRecentReels();

  // Keep Beat Studio & Editor Handoff sidebar items seamlessly linked!
  window.EA_OPEN_RR_SUBTAB = (tabId) => {
    if (!activeJob) return;
    const wrap = document.querySelector(`[data-job-card="${activeJob.id}"]`);
    if (!wrap) return;
    const drawer = wrap.querySelector("[data-player-drawer]");
    if (tabId === "rr-audio" && drawer) {
      drawer.classList.remove("hidden");
      wrap.querySelector('[data-itab="stems"]')?.click();
      drawer.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else if (tabId === "rr-export") {
      wrap.querySelector(".rr-import-row")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  // =========================================================================
  // 6. RIGHT DOCK: LIVE CHATGPT / AI EDITING COPILOT + /SLASH SKILLS
  // =========================================================================
  const SLASH_SKILLS = [
    { id: "reel_recreate", cmd: "/Reel Recreate", desc: "Paste any Reel URL → 7-step AI template + CapCut/DaVinci/Pr/Ae" },
    { id: "srt_studio", cmd: "/SRT Studio", desc: "All Languages + Hinglish Subtitle & SRT Generator + Direct AE .AEP" },
    { id: "effects_vault", cmd: "/Effects Vault", desc: "Search 1,034+ Sapphire, BCC, ResolveFX, Premiere & CapCut FX" },
    { id: "vocal_remover", cmd: "/Vocal Remover", desc: "Neural Kim_Vocal_2 MDX-Net zero-bleed vocal & music splitter" },
    { id: "thumbnail", cmd: "/Thumbnail Studio", desc: "Photoshop-grade multi-layer graphic designer + AI Cutout" },
    { id: "music_finder", cmd: "/Song Finder", desc: "Search any song & download MP3 320k / WAV / FLAC / HD MP4" },
    { id: "social_seo", cmd: "/Social SEO", desc: "Deep video analysis -> IG hashtags + YT SEO titles & tags" },
    { id: "image_pdf_resizer", cmd: "/KB-MB Resizer", desc: "Resize Images & PDFs to exact KB/MB for exam & govt forms" },
    { id: "auto_captions", cmd: "/Auto Captions", desc: "6-Tab 22+ 3D Hinglish Captions + After Effects .AEP" },
    { id: "enhance", cmd: "/AI Enhance", desc: "Upscale 4K, denoise & HDR clarity for images and videos" },
    { id: "remove_bg", cmd: "/Remove BG", desc: "Neural U2-Net matting with zero side halos" },
  ];

  const keyInput = $("#openai-key-input");
  const savedKey = localStorage.getItem("ea_openai_key") || "";
  if (savedKey && keyInput) {
    keyInput.value = savedKey;
    $("#chat-mode-badge").textContent = "● CHATGPT LIVE KEY CONNECTED";
  }

  $("#btn-set-apikey")?.addEventListener("click", () => $("#apikey-drawer").classList.toggle("hidden"));
  $("#btn-save-apikey")?.addEventListener("click", () => {
    const val = keyInput.value.trim();
    if (val) {
      localStorage.setItem("ea_openai_key", val);
      $("#chat-mode-badge").textContent = "● CHATGPT LIVE KEY CONNECTED";
      showToast("CHATGPT API KEY SAVED LOCALLY");
    } else {
      localStorage.removeItem("ea_openai_key");
      $("#chat-mode-badge").textContent = "● READY · /SKILLS + LOCAL COPILOT";
      showToast("SWITCHED TO LOCAL COPILOT");
    }
    $("#apikey-drawer").classList.add("hidden");
  });

  function setAttachedSkill(skill) {
    attachedSkill = skill;
    const chip = $("#attached-skill-chip");
    if (!skill) { chip.classList.add("hidden"); return; }
    $("#attached-skill-name").textContent = `✦ ${skill.cmd.replace(/^\//, "")}`;
    chip.classList.remove("hidden");
    $("#chat-slash-menu").classList.add("hidden");
    const inp = $("#chat-input");
    if (inp.value.trim().startsWith("/")) inp.value = "";
    inp.placeholder = skill.id === "reel_recreate"
      ? "Paste any Instagram / YouTube / Facebook Reel link..."
      : `Describe what you want with ${skill.cmd}...`;
    inp.focus();
  }

  function renderSlashMenu(filter = "") {
    const q = filter.replace(/^\//, "").toLowerCase();
    const matches = SLASH_SKILLS.filter((s) => !q || s.cmd.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q));
    const list = $("#chat-slash-list");
    if (!matches.length) { $("#chat-slash-menu").classList.add("hidden"); return; }
    list.innerHTML = matches.map((s, i) => `
      <button type="button" class="slash-opt ${i === 0 ? "selected" : ""}" data-slash-id="${s.id}">
        <div><strong>${s.cmd}</strong><small>${s.desc}</small></div>
        <span class="mono text-accent" style="font-size:0.70rem;">SELECT ↵</span>
      </button>
    `).join("");
    $("#chat-slash-menu").classList.remove("hidden");
    $$(".slash-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sk = SLASH_SKILLS.find((x) => x.id === btn.dataset.slashId);
        if (sk) setAttachedSkill(sk);
      });
    });
  }

  $("#btn-open-slash")?.addEventListener("click", () => {
    const menu = $("#chat-slash-menu");
    if (menu.classList.contains("hidden")) renderSlashMenu("");
    else menu.classList.add("hidden");
  });
  $("#btn-clear-skill")?.addEventListener("click", () => setAttachedSkill(null));
  $("#chat-input")?.addEventListener("input", (e) => {
    const v = e.target.value;
    if (v.startsWith("/")) renderSlashMenu(v);
    else $("#chat-slash-menu").classList.add("hidden");
  });

  function appendChatMsg(role, text, badge = "") {
    const box = $("#chat-messages");
    if (!box) return;
    const div = document.createElement("div");
    div.className = `chat-msg ${role}`;
    if (role === "assistant") {
      div.innerHTML = `<strong>${escHtml(badge || "EDITION ANKIT · CHATGPT")}</strong><div></div>`;
      div.querySelector("div").textContent = text;
    } else {
      div.textContent = text;
    }
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  async function sendChatPrompt(rawText) {
    const text = rawText.trim();
    if (!text) return;
    const prefix = attachedSkill ? `${attachedSkill.cmd} ` : "";
    const fullMsg = text.startsWith("/") ? text : `${prefix}${text}`;
    appendChatMsg("user", fullMsg);
    $("#chat-input").value = "";
    $("#chat-slash-menu").classList.add("hidden");
    const usedSkill = attachedSkill;
    setAttachedSkill(null);

    const sendBtn = $("#btn-chat-send");
    sendBtn.disabled = true;

    try {
      const res = await fetch("/api/v1/tools/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: fullMsg,
          history: chatHistory.slice(-8),
          api_key: localStorage.getItem("ea_openai_key") || "",
          active_tool: window.EA_ACTIVE_TOOL ? window.EA_ACTIVE_TOOL() : "reel_recreate",
        }),
      });
      const data = await res.json();
      chatHistory.push({ role: "user", content: fullMsg }, { role: "assistant", content: data.reply || "" });
      appendChatMsg("assistant", data.reply || "Done!", data.mode || "EDITION ANKIT · CHATGPT");

      if (data.action?.run_reel_url) {
        startReelRecreateRun({ promptText: fullMsg, explicitUrl: data.action.run_reel_url, useDemo: false });
      } else if (data.action?.run_demo_reel) {
        startReelRecreateRun({ promptText: "Studio Demo Reel", useDemo: true });
      } else if (data.action?.switch_tool && window.EA_SELECT_TOOL) {
        window.EA_SELECT_TOOL(data.action.switch_tool);
      } else if (usedSkill && window.EA_SELECT_TOOL) {
        window.EA_SELECT_TOOL(usedSkill.id);
      }
    } catch (_e) {
      appendChatMsg("assistant", "Could not reach AI Copilot backend right now.");
    } finally {
      sendBtn.disabled = false;
    }
  }

  $("#chat-form")?.addEventListener("submit", (e) => { e.preventDefault(); sendChatPrompt($("#chat-input").value); });
  $$(".chat-chip[data-prompt]").forEach((c) => c.addEventListener("click", () => sendChatPrompt(c.dataset.prompt)));
  $$(".chat-chip[data-skill-pick]").forEach((c) => {
    c.addEventListener("click", () => {
      const sk = SLASH_SKILLS.find((x) => x.id === c.dataset.skillPick);
      if (sk) setAttachedSkill(sk);
    });
  });

  window.KINETIX_ACTIVE_JOB_ID = () => (activeJob ? activeJob.id : "");
})();
