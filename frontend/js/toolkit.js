/**
 * EDITION ANKIT — 24 Interconnected Premium Studio Tools:
 *  - 1,034+ Pro Effects & Plugins Vault (Search + Software Filter + Manual Sliders + Active Rack + Apply)
 *  - Neural Kim_Vocal_2 MDX-Net AI Vocal & Music Remover (Zero Bleed Audio & Video)
 *  - Photoshop-Grade Multi-Layer Thumbnail & Graphic Designer
 *  - Exact KB/MB Image & PDF Resizer + Govt/Exam Form Presets
 *  - Universal Multi-Platform Song Finder & Multi-Format HQ Downloader (MP3 320k / WAV / FLAC / M4A / MP4)
 *  - AI Social Video Analyzer & Viral SEO Generator (Instagram · YouTube · X · Facebook + Copy + Regenerate)
 *  - Plus 6-Tab 3D Captions, Neural U2-Net Remove BG, AI Enhance 4K & All Smart Video Tools!
 */
(function () {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  // Realistic Sculpted 3D Glossy Studio Icons — ZERO duplicate SVG <defs> IDs!
  // Uses pure self-contained inline background gradients on each <svg> so colors stay
  // 100% vivid on Home, All 25 Tools, Sidebar & Modals everywhere simultaneously.
  const _mk3d = (bg, inner) =>
    `<svg viewBox="0 0 36 36" fill="none" style="border-radius:10px;background:${bg};box-shadow:inset 0 2px 1px rgba(255,255,255,.65),inset 0 -3px 5px rgba(0,0,0,.22),0 4px 10px rgba(15,23,42,.24);">${inner}</svg>`;

  const ICONS = {
    reel: _mk3d("linear-gradient(145deg,#4F8CFF,#0B4CA8)", `<rect x="5" y="7" width="26" height="22" rx="6" fill="rgba(255,255,255,.18)"/><rect x="5" y="13" width="26" height="2.4" fill="rgba(6,46,110,.38)"/><path d="M11 7l-2.4 6h4L15 7h-4Zm8 0-2.4 6h4L23 7h-4Z" fill="#FFF" opacity=".92"/><path d="M15.2 17.8c0-.8.9-1.3 1.6-.9l6.3 3.4c.7.4.7 1.4 0 1.8l-6.3 3.4c-.7.4-1.6-.1-1.6-.9v-6.8Z" fill="#FFF"/>`),
    montage: _mk3d("linear-gradient(145deg,#8B5CF6,#1D4ED8)", `<rect x="6" y="8" width="7" height="20" rx="2.2" fill="#FFF" opacity=".92"/><rect x="14.5" y="8" width="7" height="20" rx="2.2" fill="#FDE68A"/><rect x="23" y="8" width="7" height="20" rx="2.2" fill="#FFF" opacity=".78"/><path d="M10 18h16" stroke="#1E1B4B" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>`),
    aiassist: _mk3d("linear-gradient(145deg,#38BDF8,#1D4ED8)", `<path d="M8 11a4 4 0 014-4h12a4 4 0 014 4v9a4 4 0 01-4 4h-7l-5 4v-4h0a4 4 0 01-4-4v-9Z" fill="rgba(255,255,255,.94)"/><path d="M18 11l1.2 3.1L22.3 15.3l-3.1 1.2L18 19.6l-1.2-3.1-3.1-1.2 3.1-1.2L18 11Z" fill="#1D4ED8"/>`),
    fxvault: _mk3d("linear-gradient(145deg,#A78BFA,#5B21B6)", `<path d="M18 7l2.7 7.3L28 17l-7.3 2.7L18 27l-2.7-7.3L8 17l7.3-2.7L18 7Z" fill="#FFF"/><circle cx="26.5" cy="9.5" r="2.2" fill="#FDE68A"/><circle cx="9.5" cy="26" r="1.6" fill="#DDD6FE"/>`),
    vocal: _mk3d("linear-gradient(145deg,#34D399,#047857)", `<rect x="13.5" y="7" width="9" height="14" rx="4.5" fill="#FFF"/><path d="M10.5 16.5a7.5 7.5 0 0015 0M18 24v4.5M14 28.5h8" stroke="#FFF" stroke-width="2.4" stroke-linecap="round"/><path d="M14.8 11.5h3M14.8 15h3" stroke="#047857" stroke-width="1.4" stroke-linecap="round" opacity=".55"/>`),
    resizer: _mk3d("linear-gradient(145deg,#38BDF8,#0369A1)", `<rect x="8" y="8" width="20" height="20" rx="4" fill="rgba(255,255,255,.22)"/><rect x="10" y="10" width="16" height="16" rx="3" stroke="#FFF" stroke-width="2"/><path d="M13 23l10-10M18 13h5v5M18 23h-5v-5" stroke="#FFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`),
    songfind: _mk3d("linear-gradient(145deg,#FB7185,#BE123C)", `<circle cx="15.5" cy="15.5" r="8" fill="#FFF"/><path d="M21.5 21.5L27.5 27.5" stroke="#FFF" stroke-width="3.2" stroke-linecap="round"/><path d="M14.5 18.8v-6.5l5-1.2v5.8" stroke="#BE123C" stroke-width="1.9" stroke-linecap="round"/><circle cx="13" cy="18.8" r="2" fill="#BE123C"/><circle cx="18" cy="17.2" r="1.8" fill="#BE123C"/>`),
    seo: _mk3d("linear-gradient(145deg,#FBBF24,#B45309)", `<rect x="8.5" y="19" width="4.4" height="9" rx="1.5" fill="rgba(255,255,255,.78)"/><rect x="15.8" y="14.5" width="4.4" height="13.5" rx="1.5" fill="rgba(255,255,255,.9)"/><rect x="23.1" y="9" width="4.4" height="19" rx="1.5" fill="#FFF"/><path d="M8.5 16l6.5-5 4 3 7-6" stroke="#78350F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>`),
    enhance: _mk3d("linear-gradient(145deg,#60A5FA,#1D4ED8)", `<path d="M18 6v24" stroke="#FFF" stroke-width="1.8" stroke-dasharray="2.5 2.5" opacity=".75"/><rect x="7" y="9" width="9" height="18" rx="3" fill="rgba(255,255,255,.32)"/><rect x="20" y="9" width="9" height="18" rx="3" fill="#FFF"/><path d="M24.5 14l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1 1-2.6Z" fill="#1D4ED8"/>`),
    rembg: _mk3d("linear-gradient(145deg,#2DD4BF,#0F766E)", `<rect x="7" y="7" width="22" height="22" rx="5" fill="rgba(255,255,255,.22)"/><circle cx="18" cy="14" r="4.5" fill="#FFF"/><path d="M10.5 27c1-4.8 4-7 7.5-7s6.5 2.2 7.5 7H10.5Z" fill="#FFF"/>`),
    captions: _mk3d("linear-gradient(145deg,#818CF8,#4338CA)", `<rect x="7" y="13" width="12" height="3.2" rx="1.6" fill="#FFF"/><rect x="21" y="13" width="8" height="3.2" rx="1.6" fill="#FDE68A"/><rect x="7" y="19.5" width="17" height="3.2" rx="1.6" fill="rgba(255,255,255,.92)"/>`),
    clean: _mk3d("linear-gradient(145deg,#F472B6,#BE185D)", `<circle cx="11.5" cy="12" r="3.4" stroke="#FFF" stroke-width="2.4"/><circle cx="11.5" cy="24" r="3.4" stroke="#FFF" stroke-width="2.4"/><path d="M14.2 13.8L26.5 23M14.2 22.2L26.5 13" stroke="#FFF" stroke-width="2.5" stroke-linecap="round"/>`),
    edit: _mk3d("linear-gradient(145deg,#64748B,#1E293B)", `<path d="M8 24l6-6 4.5 4.5L27 11" stroke="#38BDF8" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="27" cy="11" r="3" fill="#FFF"/>`),
    shorts: _mk3d("linear-gradient(145deg,#F87171,#B91C1C)", `<rect x="11.5" y="6.5" width="13" height="23" rx="3.5" fill="#FFF"/><path d="M16 14.5l6.5 3.5-6.5 3.5v-7Z" fill="#B91C1C"/>`),
    match: _mk3d("linear-gradient(145deg,#38BDF8,#3730A3)", `<rect x="7" y="10" width="9.5" height="16" rx="2.8" fill="rgba(255,255,255,.88)"/><rect x="19.5" y="10" width="9.5" height="16" rx="2.8" fill="#FDE68A"/><rect x="14.5" y="16.5" width="7" height="3" rx="1.5" fill="#3730A3"/>`),
    gaming: _mk3d("linear-gradient(145deg,#C084FC,#6B21A8)", `<rect x="7" y="12" width="22" height="12" rx="6" fill="#FFF"/><path d="M12.5 15.5v5M10 18h5" stroke="#6B21A8" stroke-width="2.2" stroke-linecap="round"/><circle cx="22.5" cy="16.5" r="1.6" fill="#EC4899"/><circle cx="25" cy="19.5" r="1.6" fill="#3B82F6"/>`),
    zoom: _mk3d("linear-gradient(145deg,#60A5FA,#0C4A6E)", `<circle cx="16.5" cy="16.5" r="7.5" fill="#FFF"/><path d="M22 22l6 6" stroke="#FFF" stroke-width="3" stroke-linecap="round"/><path d="M16.5 13v7M13 16.5h7" stroke="#0C4A6E" stroke-width="2.2" stroke-linecap="round"/>`),
    slow: _mk3d("linear-gradient(145deg,#FCD34D,#C2410C)", `<circle cx="18" cy="18" r="10.5" fill="#FFF"/><path d="M18 11.5v7l4.8 3" stroke="#C2410C" stroke-width="2.4" stroke-linecap="round"/>`),
    intro: _mk3d("linear-gradient(145deg,#FBBF24,#DC2626)", `<path d="M20 7L9.5 20H17l-1.5 9L26.5 16H19l1-9Z" fill="#FFF"/>`),
    broll: _mk3d("linear-gradient(145deg,#38BDF8,#1E40AF)", `<rect x="7" y="9" width="22" height="18" rx="4" fill="rgba(255,255,255,.32)"/><rect x="15.5" y="15" width="12.5" height="9.5" rx="2.5" fill="#FFF"/>`),
    sfx: _mk3d("linear-gradient(145deg,#34D399,#065F46)", `<rect x="8.5" y="15" width="3.2" height="6" rx="1.6" fill="#FFF"/><rect x="13.5" y="10" width="3.2" height="16" rx="1.6" fill="#FFF"/><rect x="18.5" y="13" width="3.2" height="10" rx="1.6" fill="#A7F3D0"/><rect x="23.5" y="8.5" width="3.2" height="19" rx="1.6" fill="#FFF"/>`),
    mgfx: _mk3d("linear-gradient(145deg,#FB7185,#6D28D9)", `<rect x="7" y="19" width="22" height="8" rx="3" fill="#FFF"/><rect x="10" y="22" width="11" height="2.4" rx="1.2" fill="#6D28D9"/><rect x="8" y="10" width="20" height="4" rx="2" fill="rgba(255,255,255,.58)"/>`),
    thumb: _mk3d("linear-gradient(145deg,#38BDF8,#1E3A8A)", `<rect x="7" y="9" width="22" height="18" rx="4" fill="#FFF"/><circle cx="13" cy="14.5" r="2.5" fill="#F59E0B"/><path d="M8.5 25l6-6 4 4 4-4.5 5 6.5H8.5Z" fill="#2563EB"/>`),
    beat: _mk3d("linear-gradient(145deg,#F43F5E,#881337)", `<path d="M14.5 23.5V10.5l11-2.5v13" stroke="#FFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="23.5" r="3.4" fill="#FFF"/><circle cx="23" cy="21" r="3.2" fill="#FDE68A"/>`),
    dl: _mk3d("linear-gradient(145deg,#4ADE80,#15803D)", `<path d="M18 8v13m0 0l-5-5m5 5l5-5" stroke="#FFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="8.5" y="25" width="19" height="3" rx="1.5" fill="rgba(255,255,255,.92)"/>`),
    export: _mk3d("linear-gradient(145deg,#94A3B8,#334155)", `<path d="M7.5 13a3 3 0 013-3h5l2.5 2.5h7.5a3 3 0 013 3V24a3 3 0 01-3 3h-15a3 3 0 01-3-3V13Z" fill="#FFF"/><path d="M18 22.5v-6m0 0l-2.5 2.5M18 16.5l2.5 2.5" stroke="#1E293B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`),
  };

  const TOOLS = [
    { group: "FLAGSHIP PRO STUDIO", id: "reel_recreate", name: "Reel Recreate", sub: "Exact Ditto Moment Clone · Masks · OCR Text · Song Picker", icon: ICONS.reel, badge: "MAIN", rrTab: "rr-slices" },
    { group: "FLAGSHIP PRO STUDIO", id: "cinema_montage", name: "Cinema Montage Studio", sub: "Text Masking · Split-Screen · 12 Mask Transitions · 1080p", icon: ICONS.montage, badge: "NEW" },
    { group: "FLAGSHIP PRO STUDIO", id: "free_ai_assistant", name: "Free AI Assistant", sub: "Chat · Voice Mic · PDF/File AI · Image Gen · History", icon: ICONS.aiassist, badge: "AI" },
    { group: "FLAGSHIP PRO STUDIO", id: "srt_studio", name: "AI Subtitle & SRT Pro", sub: "All Languages · Hinglish · Word/Sentence · AE .AEP", icon: ICONS.captions, badge: "SRT" },
    { group: "FLAGSHIP PRO STUDIO", id: "effects_vault", name: "1,000+ Pro FX Vault", sub: "Sapphire, BCC, ResolveFX, CapCut + Manual", icon: ICONS.fxvault, badge: "1K+" },
    { group: "FLAGSHIP PRO STUDIO", id: "vocal_remover", name: "AI Vocal & Music AI", sub: "Neural Kim_Vocal_2 Zero-Bleed Split", icon: ICONS.vocal, badge: "AI" },
    { group: "FLAGSHIP PRO STUDIO", id: "thumbnail", name: "PS Thumbnail Studio", sub: "1,961 Fonts · Rotate, Crop, Cutout & Brushes", icon: ICONS.thumb, badge: "PS" },
    { group: "FLAGSHIP PRO STUDIO", id: "music_finder", name: "Universal Song Finder", sub: "1-Click Spotify + Search Any Song → 320k/FLAC/WAV", icon: ICONS.songfind, badge: "HQ" },
    { group: "FLAGSHIP PRO STUDIO", id: "social_seo", name: "AI Social Video SEO", sub: "Deep Vision + Whisper + Exact Cuts SEO", icon: ICONS.seo, badge: "SEO" },
    { group: "FLAGSHIP PRO STUDIO", id: "image_pdf_resizer", name: "Image & PDF Resizer", sub: "Exact KB / MB Target for Exam & Govt Forms", icon: ICONS.resizer, badge: "KB/MB" },

    { group: "AI ENHANCE & CAPTIONS", id: "auto_captions", name: "Auto Captions 3D", sub: "Whisper Speech Sync · 22 3D Styles + AE .AEP", icon: ICONS.captions },
    { group: "AI ENHANCE & CAPTIONS", id: "enhance", name: "AI Enhance 4K", sub: "Topaz Photo & Video AI · Real-ESRGAN + Face Lock", icon: ICONS.enhance, badge: "4K" },
    { group: "AI ENHANCE & CAPTIONS", id: "remove_bg", name: "Remove Background", sub: "Neural U2-Net Matte (Zero Halo)", icon: ICONS.rembg },

    { group: "SMART CUT & EDIT", id: "smart_clean", name: "Smart Clean", sub: "Remove dead silence automatically", icon: ICONS.clean },
    { group: "SMART CUT & EDIT", id: "smart_edit", name: "Smart Edit", sub: "Retake picker & filler trimmer", icon: ICONS.edit },
    { group: "SMART CUT & EDIT", id: "long_to_shorts", name: "Long to Shorts", sub: "16:9 → 9:16 viral vertical hooks", icon: ICONS.shorts },
    { group: "SMART CUT & EDIT", id: "match_cut", name: "Match Cut Finder", sub: "Seamless visual transition pairs", icon: ICONS.match },
    { group: "SMART CUT & EDIT", id: "gaming_highlights", name: "Gaming Highlights", sub: "Stream action peak auto-montage", icon: ICONS.gaming },

    { group: "MOTION & SFX", id: "smart_zoom", name: "Smart Zoom", sub: "Subject-tracked punch-in zooms", icon: ICONS.zoom },
    { group: "MOTION & SFX", id: "slow_motion", name: "Selective Slow-Mo", sub: "Peak-action speed ramps", icon: ICONS.slow },
    { group: "MOTION & SFX", id: "intro_create", name: "Intro Create", sub: "3s viral flash hooks & intros", icon: ICONS.intro },
    { group: "MOTION & SFX", id: "add_broll", name: "Add B-Roll", sub: "Cutaway or PiP B-roll overlay", icon: ICONS.broll },
    { group: "MOTION & SFX", id: "sound_design", name: "Sound Design", sub: "Auto Cinema SFX on every cut", icon: ICONS.sfx },
    { group: "MOTION & SFX", id: "motion_graphics", name: "Motion Graphics", sub: "Lower-thirds, popups & progress", icon: ICONS.mgfx },

    { group: "AUDIO & EXPORT", id: "beat_studio", name: "Beat Studio", sub: "Reel Song / Vocals / Drums & BPM", icon: ICONS.beat, rrTab: "rr-audio" },
    { group: "AUDIO & EXPORT", id: "downloader", name: "Video Downloader", sub: "4K 2160p YT / IG / FB / Spotify + Live Speed", icon: ICONS.dl, badge: "4K" },
    { group: "AUDIO & EXPORT", id: "editor_handoff", name: "Editor Handoff", sub: "Ae .AEP + Pr/Resolve/CapCut/AM/Blender", icon: ICONS.export, rrTab: "rr-export" },
  ];

  let activeToolId = "reel_recreate";
  let captionCatalog = {};
  let formPresets = {};
  let activeCapTab = "3d3";
  let selectedCapStyle = "d3_ground";
  let selectedEnhancePreset = "ultra_4k";
  let selectedSfx = "whoosh";
  let selectedBgColor = "transparent";

  // Effects Vault state
  let fxSearchQuery = "";
  let fxSoftwareFilter = "all";
  let fxCategoryFilter = "all";
  let fxRack = []; // [{ id, name, software, params }]
  let fxSelectedIdx = -1;

  // Social SEO state
  let seoPlatform = "instagram";
  let seoRegenSeed = 0;

  const sidebarList = $("#tk-sidebar-list");
  const searchInput = $("#tk-search-input");
  const stageBody = $("#tk-stage-body");
  const resultBox = $("#tk-result-box");

  fetch("/api/v1/tools/catalog").then((r) => r.json()).then((d) => {
    captionCatalog = d.caption_styles || {};
    formPresets = d.form_presets || {};
    if (activeToolId === "auto_captions") renderCaptionStylesGrid();
  }).catch(() => {});

  function toast(m) { if (window.EA_TOAST) window.EA_TOAST(m); }
  function esc(s) { return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function copyText(txt, lbl = "Copied!") {
    navigator.clipboard?.writeText(txt).then(() => toast(`✓ ${lbl}`)).catch(() => toast("Copy failed"));
  }

  function selectTool(toolId) {
    const tool = TOOLS.find((t) => t.id === toolId) || TOOLS[0];
    activeToolId = tool.id;
    $("#left-sidebar")?.classList.remove("open");

    $$(".top-tab").forEach((tb) => tb.classList.toggle("active", tb.dataset.openTool === tool.id));
    renderSidebar(searchInput ? searchInput.value : "");

    if (tool.rrTab) {
      $("#view-tool-stage")?.classList.remove("active");
      $("#view-reel-recreate")?.classList.add("active");
      if (window.EA_OPEN_RR_SUBTAB) window.EA_OPEN_RR_SUBTAB(tool.rrTab);
    } else {
      $("#view-reel-recreate")?.classList.remove("active");
      $("#view-tool-stage")?.classList.add("active");
      renderToolPanel(tool);
    }
    const cs = $("#center-stage");
    if (cs) cs.scrollTop = 0;
  }

  window.EA_TOOLS_LIST = TOOLS;
  window.EA_SELECT_TOOL_DIRECT = selectTool;
  window.EA_SELECT_TOOL = (id) => {
    if (window.EA_WORLDS && window.EA_WORLDS.openToolPage) {
      window.EA_WORLDS.openToolPage(id);
    } else {
      selectTool(id);
    }
  };
  window.EA_ACTIVE_TOOL = () => activeToolId;
  window.EA_REFRESH_ACTIVE_TOOL = () => {
    const t = TOOLS.find((x) => x.id === activeToolId);
    if (t && !t.rrTab) renderToolPanel(t);
  };

  $$(".top-tab").forEach((tb) => tb.addEventListener("click", () => window.EA_SELECT_TOOL(tb.dataset.openTool)));
  $("#brand-home-btn")?.addEventListener("click", () => {
    if (window.EA_WORLDS) window.EA_WORLDS.openHomePage(true);
    else selectTool("reel_recreate");
  });

  function renderSidebar(filter = "") {
    if (!sidebarList) return;
    const q = (filter || "").trim().toLowerCase();
    const list = TOOLS.filter((t) => !q || t.name.toLowerCase().includes(q) || t.sub.toLowerCase().includes(q) || t.group.toLowerCase().includes(q));
    let html = "";
    let lastGroup = "";
    list.forEach((t) => {
      if (t.group !== lastGroup) { html += `<div class="sb-group-lbl">${t.group}</div>`; lastGroup = t.group; }
      html += `
        <button type="button" class="tk-nav-item ${t.id === activeToolId ? "active" : ""}" data-tool="${t.id}">
          <span class="tk-icon">${t.icon}</span>
          <span class="tk-nav-text"><strong>${t.name}</strong><small>${t.sub}</small></span>
          ${t.badge ? `<span class="tk-badge mono">${t.badge}</span>` : ""}
        </button>`;
    });
    sidebarList.innerHTML = html;
    $$(".tk-nav-item").forEach((b) => b.addEventListener("click", () => selectTool(b.dataset.tool)));
  }
  searchInput?.addEventListener("input", () => renderSidebar(searchInput.value));

  function linkedBusBannerHTML() {
    const activeBus = window.EA_PIPELINE ? window.EA_PIPELINE.getActive() : null;
    if (!activeBus) return "";
    return `<div class="tk-bus-source-banner mono"><span>🔗 LINKED MEDIA READY: <strong>${esc(activeBus.label)}</strong> (${activeBus.kind.toUpperCase()}) — click Run directly without re-uploading!</span></div>`;
  }

  function filePickerHTML(id = "tk-file-input", accept = "video/*", label = "Choose File (or leave empty to use Linked Bus / Active Reel / Demo)") {
    return `<label class="tk-drop-input"><input type="file" id="${id}" accept="${accept}" /><span class="mono text-accent" style="font-weight:800;">↑ UPLOAD</span><span class="tk-file-label">${label}</span></label>`;
  }

  function renderCaptionStylesGrid() {
    const grid = $("#cap-styles-grid");
    if (!grid) return;
    const entries = Object.entries(captionCatalog).filter(([k, v]) => k !== "slanted_3d" && v.tab === activeCapTab);
    if (entries.length && !entries.some(([k]) => k === selectedCapStyle)) selectedCapStyle = entries[0][0];
    grid.innerHTML = entries.map(([k, st]) => {
      const rgb = `rgb(${st.fg.join(",")})`;
      const skew = Math.round((st.slant || 0) * -45);
      const rot = Math.round((st.tilt || 0) * 30);
      const shadow = `${Math.min(6, Math.round(st.extrude / 2))}px ${Math.min(6, Math.round(st.extrude / 2))}px 0 #000`;
      return `<button type="button" class="cap-style-card ${k === selectedCapStyle ? "selected" : ""}" data-cap-style="${k}"><span class="cap-sample" style="color:${rgb}; transform:skewX(${skew}deg) rotate(${rot}deg); text-shadow:${shadow};">${st.sample}</span><small class="mono">${st.name}</small></button>`;
    }).join("");
    $$(".cap-style-card").forEach((c) => c.addEventListener("click", () => { selectedCapStyle = c.dataset.capStyle; $$(".cap-style-card").forEach((x) => x.classList.remove("selected")); c.classList.add("selected"); }));
  }

  // =========================================================================
  // 1,034+ PRO EFFECTS VAULT CONTROLLER (3 SECTIONS: SEARCH + MANUAL + APPLY)
  // =========================================================================
  async function loadEffectsVaultGrid() {
    const grid = $("#fxv-grid");
    if (!grid) return;
    const params = new URLSearchParams({ q: fxSearchQuery, software: fxSoftwareFilter, category: fxCategoryFilter, limit: "90" });
    const res = await fetch(`/api/v1/tools/effects-catalog?${params.toString()}`);
    const data = await res.json();
    const countEl = $("#fxv-count-badge");
    if (countEl) countEl.textContent = `SHOWING ${data.items.length} OF ${data.total_matched} (${data.total_catalog} TOTAL PLUGINS)`;

    const swSel = $("#fxv-sw-filter");
    if (swSel && swSel.options.length <= 1) {
      data.softwares.forEach((s) => { const o = document.createElement("option"); o.value = s; o.textContent = s; swSel.appendChild(o); });
    }
    const catSel = $("#fxv-cat-filter");
    if (catSel && catSel.options.length <= 1) {
      data.categories.forEach((c) => { const o = document.createElement("option"); o.value = c; o.textContent = c; catSel.appendChild(o); });
    }

    grid.innerHTML = data.items.map((fx) => {
      const inRack = fxRack.some((r) => r.id === fx.id);
      return `
        <button type="button" class="fxv-card ${inRack ? "selected" : ""}" data-fx-add="${fx.id}">
          <strong>${esc(fx.name)}</strong>
          <small class="mono">${esc(fx.software)}</small>
          <small class="mono">${esc(fx.category)} · ${inRack ? "✓ IN RACK" : "+ ADD"}</small>
        </button>`;
    }).join("");

    grid.querySelectorAll("[data-fx-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fx = data.items.find((x) => x.id === btn.dataset.fxAdd);
        if (!fx) return;
        const existIdx = fxRack.findIndex((r) => r.id === fx.id);
        if (existIdx >= 0) {
          fxSelectedIdx = existIdx;
        } else {
          if (fxRack.length >= 6) { toast("MAX 6 STACKED EFFECTS PER RENDER"); return; }
          fxRack.push({ id: fx.id, name: fx.name, software: fx.software, params: { ...fx.params } });
          fxSelectedIdx = fxRack.length - 1;
        }
        renderEffectsManualRack();
        loadEffectsVaultGrid();
      });
    });
  }

  function renderEffectsManualRack() {
    const rackBox = $("#fxv-rack-list");
    const slidersBox = $("#fxv-manual-sliders");
    if (!rackBox || !slidersBox) return;

    if (!fxRack.length) {
      rackBox.innerHTML = `<div class="mono text-muted" style="font-size:0.76rem; padding:10px;">Click any effect on the left to add it to your Active FX Rack &amp; adjust parameters manually.</div>`;
      slidersBox.innerHTML = "";
      return;
    }
    if (fxSelectedIdx < 0 || fxSelectedIdx >= fxRack.length) fxSelectedIdx = 0;

    rackBox.innerHTML = fxRack.map((fx, idx) => `
      <div class="fxv-rack-chip" style="${idx === fxSelectedIdx ? "border-color:var(--ink); background:#FFFFFF;" : ""}" data-rack-sel="${idx}">
        <span style="cursor:pointer; flex:1;">${idx + 1}. ${esc(fx.name)} <small class="mono text-muted">(${esc(fx.software)})</small></span>
        <button type="button" class="ps-ly-mini" data-rack-rm="${idx}" title="Remove">✕</button>
      </div>
    `).join("");

    rackBox.querySelectorAll("[data-rack-sel]").forEach((el) => el.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      fxSelectedIdx = Number(el.dataset.rackSel);
      renderEffectsManualRack();
    }));
    rackBox.querySelectorAll("[data-rack-rm]").forEach((b) => b.addEventListener("click", () => {
      fxRack.splice(Number(b.dataset.rackRm), 1);
      fxSelectedIdx = Math.max(0, fxRack.length - 1);
      renderEffectsManualRack();
      loadEffectsVaultGrid();
    }));

    const cur = fxRack[fxSelectedIdx];
    const p = cur.params;
    const sliderDefs = [
      ["intensity", "INTENSITY", 0.05, 1.0, 0.05, (v) => `${Math.round(v * 100)}%`],
      ["radius", "RADIUS / SIZE", 0.05, 1.0, 0.05, (v) => `${Math.round(v * 100)}%`],
      ["speed", "SPEED / FREQ", 0.05, 1.0, 0.05, (v) => `${Math.round(v * 100)}%`],
      ["contrast", "CONTRAST", 0.6, 1.8, 0.04, (v) => v.toFixed(2)],
      ["saturation", "SATURATION", 0.0, 2.0, 0.05, (v) => v.toFixed(2)],
      ["temperature", "TEMPERATURE", -0.8, 0.8, 0.05, (v) => v.toFixed(2)],
      ["tint", "TINT", -0.8, 0.8, 0.05, (v) => v.toFixed(2)],
      ["vignette", "VIGNETTE", 0.0, 0.9, 0.05, (v) => `${Math.round(v * 100)}%`],
      ["mix", "BLEND MIX", 0.1, 1.0, 0.05, (v) => `${Math.round(v * 100)}%`],
    ];
    slidersBox.innerHTML = `
      <div class="mono text-accent" style="font-size:0.74rem; font-weight:800; margin-bottom:8px;">MANUAL CONTROLS: ${esc(cur.name.toUpperCase())}</div>
      <div class="sliders-grid mono">
        ${sliderDefs.map(([k, lbl, mn, mx, st, fmt]) => `
          <label class="slider-row" style="grid-template-columns:118px 1fr 48px;">
            <span>${lbl}</span>
            <input type="range" data-fxp="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k] ?? 0.5}" />
            <output>${fmt(Number(p[k] ?? 0.5))}</output>
          </label>`).join("")}
      </div>`;
    slidersBox.querySelectorAll("[data-fxp]").forEach((inp) => {
      const def = sliderDefs.find((d) => d[0] === inp.dataset.fxp);
      inp.addEventListener("input", () => {
        const val = Number(inp.value);
        cur.params[inp.dataset.fxp] = val;
        if (def) inp.nextElementSibling.textContent = def[5](val);
      });
    });
  }

  // =========================================================================
  // RENDER ACTIVE CREATOR TOOL PANEL (ALL 24 TOOLS!)
  // =========================================================================
  function renderToolPanel(tool) {
    $("#tk-active-kicker").textContent = `EDITION ANKIT > ${tool.name.toUpperCase()}`;
    $("#tk-active-title").textContent = tool.name;
    $("#tk-active-desc").textContent = tool.sub;
    const hdr = $("#tk-tool-hero-header");
    if (hdr) {
      const audioTools = ["srt_studio", "vocal_remover", "music_finder", "auto_captions", "sound_design", "smart_clean", "smart_edit"];
      const designTools = ["thumbnail", "image_pdf_resizer", "remove_bg", "enhance", "social_seo"];
      const imgUrl = audioTools.includes(tool.id)
        ? "/assets/studio-audio-mic.jpg"
        : (designTools.includes(tool.id) ? "/assets/studio-lens-detail.jpg" : "/assets/studio-cinema-hardware.jpg");
      hdr.style.setProperty("--tool-photo-bg", `url('${imgUrl}')`);
    }
    $("#tk-result-shell")?.classList.remove("hidden");
    resultBox.innerHTML = `<div class="mono text-muted" style="font-size:0.82rem; padding:10px 2px;">Configure above and run — preview, download, or chain straight into any other tool without exporting!</div>`;

    const busBanner = ["downloader", "music_finder", "image_pdf_resizer"].includes(tool.id) ? "" : linkedBusBannerHTML();

    // ── 0. DEDICATED AI SUBTITLE & SRT PRO STUDIO (ALL LANGUAGES + DIRECT AE .AEP) ─
    if (tool.id === "srt_studio") {
      const langOpts = `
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
        <option value="russian">Russian (Русский)</option>
        <option value="portuguese">Portuguese</option>
        <option value="indonesian">Indonesian</option>
      `;
      stageBody.innerHTML = `
        ${busBanner}
        ${filePickerHTML("tk-file-input", "video/*,audio/*", "Upload ANY Video (MP4/MOV/MKV) or Audio (MP3/WAV/M4A) — or pull from Linked Clip / Active Reel")}
        <div class="rr-srt-grid" style="margin-top:4px;">
          <label class="rr-field">
            <span class="mono">SPOKEN LANGUAGE IN VIDEO</span>
            <select id="srt-spoken-lang">
              <option value="auto" selected>Auto-Detect (Any Spoken Language)</option>
              ${langOpts.replace(' selected', '')}
            </select>
          </label>
          <label class="rr-field">
            <span class="mono">OUTPUT SUBTITLE LANGUAGE / SCRIPT</span>
            <select id="srt-out-lang">
              <option value="same">Same as Spoken Language</option>
              ${langOpts}
            </select>
          </label>
          <label class="rr-field">
            <span class="mono">SUBTITLE SPLIT MODE (WORD / SENTENCE)</span>
            <select id="srt-mode">
              <option value="word">Word-by-Word Pop (1 Word / Cue — Viral AE Style)</option>
              <option value="words" selected>Custom Word Count (N Words / Cue)</option>
              <option value="sentence">Sentence / Max Character Length</option>
            </select>
          </label>
          <label class="rr-field" id="srt-words-wrap">
            <span class="mono">WORDS PER SUBTITLE: <strong id="srt-w-out">3 words</strong></span>
            <input type="range" id="srt-words" min="1" max="15" value="3" />
          </label>
          <label class="rr-field hidden" id="srt-chars-wrap">
            <span class="mono">MAX SENTENCE LENGTH: <strong id="srt-c-out">36 chars</strong></span>
            <input type="range" id="srt-chars" min="12" max="90" value="36" />
          </label>
          <div style="display:flex; gap:16px; flex-wrap:wrap; align-items:center; padding-top:10px;" class="mono">
            <label style="display:inline-flex; gap:7px; align-items:center; font-size:0.74rem; font-weight:700;">
              <input type="checkbox" id="srt-clean-voc" style="width:16px; height:16px; accent-color:var(--accent);" />
              Clean Loud Music First (Kim_Vocal_2 AI)
            </label>
            <label style="display:inline-flex; gap:7px; align-items:center; font-size:0.74rem; font-weight:700;">
              <input type="checkbox" id="srt-upper" style="width:16px; height:16px; accent-color:var(--accent);" />
              ALL CAPS
            </label>
          </div>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
          <button type="button" class="btn-cobalt btn-lg" id="tk-run">Analyze Full Video &amp; Generate .SRT + Transcript + After Effects (.AEP)</button>
        </div>
      `;
      const mSel = $("#srt-mode");
      const syncSrtUi = () => {
        $("#srt-words-wrap")?.classList.toggle("hidden", mSel.value !== "words");
        $("#srt-chars-wrap")?.classList.toggle("hidden", mSel.value !== "sentence");
      };
      mSel.addEventListener("change", syncSrtUi);
      $("#srt-words").addEventListener("input", (e) => { $("#srt-w-out").textContent = `${e.target.value} word${e.target.value === "1" ? "" : "s"}`; });
      $("#srt-chars").addEventListener("input", (e) => { $("#srt-c-out").textContent = `${e.target.value} chars`; });
      $("#tk-file-input")?.addEventListener("change", () => { window.__eaSrtCachedRunId = ""; window.__eaSrtFileKey = ""; });
      syncSrtUi();

    // ── 1. 1,034+ PRO EFFECTS & PLUGINS VAULT (+ LIVE 60FPS SHARED WEBGL/GLSL SHADER LAB) ─
    } else if (tool.id === "effects_vault") {
      const glEngines = [
        ["rgb_split", "RGB Split"], ["glow", "Optical Glow"], ["shake", "Camera Shake"],
        ["zoom_blur", "Radial Blur"], ["whip_blur", "Whip Blur"], ["glitch", "Glitch"],
        ["flash", "Beat Flash"], ["strobe", "Strobe"], ["light_leak", "Light Leak"],
        ["film_burn", "Film Burn"], ["film_grain", "Film Grain"], ["teal_orange", "Teal & Orange"],
        ["bw_noir", "B&W Noir"], ["optics", "Wave Distort"], ["halftone", "Halftone"],
        ["spin", "Spin Trans"], ["vignette_fx", "Vignette"], ["vhs", "Retro VHS"],
        ["clean", "Original"],
      ];
      stageBody.innerHTML = `
        ${busBanner}
        <!-- SHARED LIVE 60FPS WEBGL/GLSL SHADER PREVIEW (Shared with Reel Clone!) -->
        <div class="fxv-panel" style="margin-bottom:16px;">
          <div class="fxv-head mono">
            <span>00 // LIVE 60FPS WEBGL / GLSL SHADER PREVIEW (SHARED ENGINE WITH REEL CLONE)</span>
            <span class="text-accent" id="fxgl-active-lbl">RGB SPLIT</span>
          </div>
          <div style="display:grid;grid-template-columns:minmax(260px,1.2fr) minmax(240px,1fr);gap:14px;align-items:center;margin-top:10px;">
            <canvas id="fxgl-live-canvas" width="640" height="360" style="width:100%;aspect-ratio:16/9;border-radius:14px;background:#0F172A;display:block;"></canvas>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;flex-wrap:wrap;gap:6px;" id="fxgl-pills">
                ${glEngines.map(([k, n], i) => `<button type="button" class="sfx-pill mono ${i === 0 ? "active" : ""}" data-gl-eng="${k}" style="padding:5px 10px;font-size:0.70rem;">${n}</button>`).join("")}
              </div>
              <div class="tk-options-row mono" style="margin-top:4px;">
                <label>INTENSITY <input type="range" id="fxgl-int" min="0" max="1" step="0.05" value="0.7" /></label>
                <label>RADIUS <input type="range" id="fxgl-rad" min="0" max="1" step="0.05" value="0.55" /></label>
                <label>SPEED <input type="range" id="fxgl-spd" min="0" max="1" step="0.05" value="0.55" /></label>
                <label>CONTRAST <input type="range" id="fxgl-con" min="0.6" max="1.6" step="0.05" value="1.05" /></label>
              </div>
            </div>
          </div>
        </div>

        ${filePickerHTML("tk-file-input", "video/*,image/*", "Drop Video (MP4/MOV) or Image (PNG/JPG) — previews live in WebGL GPU shader above!")}
        <div class="fxv-layout">
          <!-- SECTION 1: SEARCH & BROWSE 1,034+ SOFTWARE PLUGINS -->
          <div class="fxv-panel">
            <div class="fxv-head mono"><span>01 // SEARCH 1,034+ PRO EFFECTS &amp; PLUGINS</span><span class="text-accent" id="fxv-count-badge">LOADING...</span></div>
            <div class="fxv-search-row">
              <input type="search" id="fxv-search-input" class="tk-text-input mono" placeholder="Search Sapphire, Glow, Halation, VHS, Glitch, Winter, Kodak, Shake..." value="${esc(fxSearchQuery)}" />
              <select id="fxv-sw-filter" class="tk-select mono"><option value="all">All Software Plugins</option></select>
              <select id="fxv-cat-filter" class="tk-select mono"><option value="all">All Categories</option></select>
            </div>
            <div class="fxv-grid" id="fxv-grid"></div>
          </div>

          <!-- SECTION 2: MANUAL ADJUSTMENT STUDIO & ACTIVE FX RACK -->
          <div class="fxv-panel">
            <div class="fxv-head mono"><span>02 // MANUAL ADJUSTMENT &amp; ACTIVE FX RACK</span><button type="button" class="link-btn mono text-accent" id="fxv-clear-rack">Clear Rack</button></div>
            <div id="fxv-rack-list" style="display:flex; flex-direction:column; gap:6px;"></div>
            <div id="fxv-manual-sliders" style="margin-top:8px;"></div>
            <button type="button" class="btn-cobalt btn-lg" id="tk-run" style="width:100%; margin-top:10px;">✦ 03 // Apply Selected Effects Now</button>
          </div>
        </div>
      `;

      // Boot live shared WebGL/GLSL preview canvas!
      const glCanvas = $("#fxgl-live-canvas");
      if (glCanvas && window.EA_FX_WEBGL) {
        const glPlayer = window.EA_FX_WEBGL.create(glCanvas);
        window.__eaFxGlPlayer = glPlayer;
        glPlayer.setEffect("rgb_split", { intensity: 0.7, radius: 0.55, speed: 0.55, contrast: 1.05 });

        const syncParams = () => glPlayer.setEffect(
          ($("#fxgl-pills .active")?.dataset.glEng) || "rgb_split",
          {
            intensity: Number($("#fxgl-int")?.value || 0.7),
            radius: Number($("#fxgl-rad")?.value || 0.55),
            speed: Number($("#fxgl-spd")?.value || 0.55),
            contrast: Number($("#fxgl-con")?.value || 1.05),
          }
        );
        $$("[data-gl-eng]").forEach((btn) => btn.addEventListener("click", () => {
          $$("[data-gl-eng]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          if ($("#fxgl-active-lbl")) $("#fxgl-active-lbl").textContent = btn.textContent.toUpperCase();
          syncParams();
        }));
        ["#fxgl-int", "#fxgl-rad", "#fxgl-spd", "#fxgl-con"].forEach((sel) => {
          $(sel)?.addEventListener("input", syncParams);
        });

        // Feed uploaded image/video directly into WebGL GPU shader texture!
        $("#tk-file-input")?.addEventListener("change", (ev) => {
          const f = ev.target.files?.[0];
          if (!f) return;
          const url = URL.createObjectURL(f);
          if (f.type.startsWith("video/")) {
            const v = document.createElement("video");
            v.src = url; v.loop = true; v.muted = true; v.playsInline = true; v.play().catch(() => {});
            glPlayer.setSource(v);
          } else {
            const im = new Image();
            im.onload = () => glPlayer.setSource(im);
            im.src = url;
          }
        });
      }

      $("#fxv-search-input").addEventListener("input", (e) => { fxSearchQuery = e.target.value; loadEffectsVaultGrid(); });
      $("#fxv-sw-filter").addEventListener("change", (e) => { fxSoftwareFilter = e.target.value; loadEffectsVaultGrid(); });
      $("#fxv-cat-filter").addEventListener("change", (e) => { fxCategoryFilter = e.target.value; loadEffectsVaultGrid(); });
      $("#fxv-clear-rack").addEventListener("click", () => { fxRack = []; fxSelectedIdx = -1; renderEffectsManualRack(); loadEffectsVaultGrid(); });
      renderEffectsManualRack();
      loadEffectsVaultGrid();

    // ── 2. NEURAL AI VOCAL & MUSIC REMOVER (KIM_VOCAL_2 MDX-NET) ────────────
    } else if (tool.id === "vocal_remover") {
      stageBody.innerHTML = `
        ${busBanner}
        ${filePickerHTML("tk-file-input", "audio/*,video/*,.mp3,.wav,.m4a,.flac,.mp4,.mov", "Drop ANY Song (MP3/WAV/M4A/FLAC) or Video (MP4/MOV) — Neural Kim_Vocal_2 MDX-Net AI")}
        <div class="tk-options-row mono">
          <label>SEPARATION MODE
            <select id="vr-mode" class="tk-select">
              <option value="both" selected>Extract BOTH: Clean Vocals Only + Clean Music Only (Zero Bleed)</option>
              <option value="remove_vocals">Remove Vocals (Keep Pure Instrumental Music)</option>
              <option value="remove_music">Remove Background Music (Keep Pure Clean Voice)</option>
            </select>
          </label>
        </div>
        <button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">🎙 Separate Vocals &amp; Music (Neural MDX-Net AI)</button>
      `;

    // ── 3. EXACT KB / MB IMAGE & PDF RESIZER (SINGLE + MULTI-IMAGE BATCH!) ──
    } else if (tool.id === "image_pdf_resizer") {
      const presetBtns = Object.entries(formPresets).length ? Object.entries(formPresets) : [
        ["passport_photo", { name: "Passport Photo (50 KB)", width: 413, height: 531, target_kb: 50 }],
        ["upsc_ssc_photo", { name: "UPSC / SSC Photo (45 KB)", width: 200, height: 230, target_kb: 45 }],
        ["signature", { name: "Signature (20 KB)", width: 280, height: 120, target_kb: 20 }],
        ["aadhaar_pdf", { name: "Document / PDF (200 KB)", width: 0, height: 0, target_kb: 200 }],
        ["form_pdf_500", { name: "Application PDF (500 KB)", width: 0, height: 0, target_kb: 500 }],
      ];
      stageBody.innerHTML = `
        <label class="tk-dropzone" id="rs-multi-drop" style="cursor:pointer;">
          <input type="file" id="tk-file-input" accept="image/*,.pdf,application/pdf" multiple hidden />
          <span class="dz-lbl" id="rs-multi-lbl">Drop 1 or MULTIPLE Images (JPG/PNG/WebP) OR PDFs to resize to your exact KB / MB</span>
          <small class="mono text-muted" style="display:block;margin-top:4px;font-size:0.72rem;">Ctrl+Click / Drag-Select multiple images at once · All resized together + Download All (.ZIP)!</small>
        </label>
        <div id="rs-selected-chips" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;"></div>
        <div class="sfx-pills mono">
          ${presetBtns.map(([k, p]) => `<button type="button" class="sfx-pill" data-rs-preset="${k}" data-w="${p.width}" data-h="${p.height}" data-kb="${p.target_kb}">${esc(p.name)}</button>`).join("")}
        </div>
        <div class="tk-options-row mono">
          <label>EXACT TARGET SIZE <input type="number" id="rs-target" class="tk-num" style="width:92px;" value="50" min="5" step="1" /></label>
          <label>UNIT
            <select id="rs-unit" class="tk-select"><option value="KB" selected>KB</option><option value="MB">MB</option></select>
          </label>
          <label>WIDTH (px, 0=Auto) <input type="number" id="rs-w" class="tk-num" style="width:88px;" value="0" min="0" /></label>
          <label>HEIGHT (px, 0=Auto) <input type="number" id="rs-h" class="tk-num" style="width:88px;" value="0" min="0" /></label>
          <label>FORMAT (FOR IMAGES)
            <select id="rs-fmt" class="tk-select">
              <option value="jpg" selected>JPG (Best for Forms)</option>
              <option value="png">PNG</option>
              <option value="webp">WebP</option>
              <option value="pdf">Convert Image → Exact-KB PDF</option>
              <option value="combined_pdf">Combine ALL Images → Single PDF</option>
            </select>
          </label>
        </div>
        <label class="mono" style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:0.76rem;margin-top:-2px;">
          <input type="checkbox" id="rs-combine-pdf" style="width:16px;height:16px;accent-color:#4F46E5;" />
          <span>📄 Merge ALL selected images into 1 single PDF (under target KB/MB)</span>
        </label>
        <button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">⤢ Resize / Compress Selected Files to Exact Target Size</button>
      `;
      window.__eaResizeFiles = [];
      const renderRsChips = () => {
        const list = window.__eaResizeFiles || [];
        const chips = $("#rs-selected-chips");
        const lbl = $("#rs-multi-lbl");
        if (lbl) {
          lbl.textContent = list.length
            ? `✓ ${list.length} file${list.length > 1 ? "s" : ""} selected — click to add more images/PDFs`
            : "Drop 1 or MULTIPLE Images (JPG/PNG/WebP) OR PDFs to resize to your exact KB / MB";
        }
        if (!chips) return;
        chips.innerHTML = list
          .map((f, i) => `<span class="rr-att-chip" style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:0.74rem;">${f.name.toLowerCase().endsWith(".pdf") ? "📄" : "🖼"} ${esc(f.name.slice(0, 26))} (${Math.max(1, Math.round(f.size / 1024))} KB)<button type="button" data-rm-rs="${i}" style="border:none;background:none;cursor:pointer;font-weight:700;">×</button></span>`)
          .join("");
        chips.querySelectorAll("[data-rm-rs]").forEach((b) => {
          b.addEventListener("click", (ev) => {
            ev.stopPropagation();
            window.__eaResizeFiles.splice(Number(b.dataset.rmRs), 1);
            renderRsChips();
          });
        });
      };
      $("#tk-file-input")?.addEventListener("change", (e) => {
        const picked = Array.from(e.target.files || []);
        if (picked.length) {
          window.__eaResizeFiles = [...(window.__eaResizeFiles || []), ...picked];
          renderRsChips();
        }
        e.target.value = "";
      });
      $$("[data-rs-preset]").forEach((b) => b.addEventListener("click", () => {
        $$("[data-rs-preset]").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        $("#rs-target").value = b.dataset.kb;
        $("#rs-unit").value = "KB";
        $("#rs-w").value = b.dataset.w;
        $("#rs-h").value = b.dataset.h;
      }));

    // ── 4. UNIVERSAL MULTI-PLATFORM SONG FINDER & 1-CLICK SPOTIFY HQ DOWNLOADER ─
    } else if (tool.id === "music_finder") {
      if (window.EA_PRO_DOWNLOADER) {
        window.EA_PRO_DOWNLOADER.mountSongFinder(stageBody, resultBox, { busBanner, filePickerHTML, toast });
      }

    // ── 5. AI SOCIAL VIDEO ANALYZER & VIRAL SEO GENERATOR (IG / YT / X / FB) ─
    } else if (tool.id === "social_seo") {
      const plats = [
        { k: "instagram", n: "Instagram Reels", ico: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor"/></svg>` },
        { k: "youtube", n: "YouTube SEO", ico: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="2.5" y="5" width="19" height="14" rx="4" stroke="currentColor" stroke-width="2"/><path d="M10 9.5l5 2.5-5 2.5v-5z" fill="currentColor"/></svg>` },
        { k: "twitter", n: "X / Twitter", ico: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M4 4l16 16M20 4L4 20" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>` },
        { k: "facebook", n: "Facebook Reels", ico: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M14 8h3V4h-3a4 4 0 00-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8a1 1 0 011-1z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>` },
        { k: "tiktok", n: "TikTok", ico: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M14 4v11a3.5 3.5 0 11-3-3.46M14 4c1.2 2.4 3.2 3.8 5.5 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>` },
      ];
      stageBody.innerHTML = `
        ${busBanner}
        ${filePickerHTML("tk-file-input", "video/*", "Drop YOUR Video (or analyze your Active Reel / Linked Clip automatically)")}
        <div class="seo-plat-row">
          ${plats.map((p) => `<button type="button" class="seo-plat-btn ${p.k === seoPlatform ? "active" : ""}" data-seo-plat="${p.k}">${p.ico}<span>${p.n}</span></button>`).join("")}
        </div>
        <div class="tk-options-row mono">
          <input type="text" id="seo-topic" class="tk-text-input" style="flex:1; min-width:220px;" placeholder="Optional context hint (leave blank — AI actually watches every scene & hears speech!)" />
          <select id="seo-lang" class="tk-select"><option value="hinglish" selected>Hinglish (India Viral)</option><option value="english">English (Global)</option><option value="hindi">Hindi</option></select>
          <select id="seo-tone" class="tk-select"><option value="viral" selected>Viral High-CTR</option><option value="aesthetic">Aesthetic Minimal</option><option value="story">Emotional Story</option><option value="pro">Professional SEO</option></select>
        </div>
        <div class="mono text-muted" style="font-size:0.73rem;">DEEP VISION ENGINE: Detects exact scene cuts, watches every shot with ViT-GPT2 neural vision, and transcribes speech with Whisper AI (~8–20s first scan; Regenerate &amp; platform switch are instant!).</div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn-cobalt btn-lg" id="tk-run">Analyze Video Deeply &amp; Generate Viral SEO</button>
          <button type="button" class="btn-soft btn-lg" id="btn-seo-regen">↻ Regenerate Fresh Variation</button>
        </div>
      `;
      $$("[data-seo-plat]").forEach((b) => b.addEventListener("click", () => {
        seoPlatform = b.dataset.seoPlat;
        $$("[data-seo-plat]").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
      }));
      $("#tk-file-input")?.addEventListener("change", () => { window.__eaSeoCachedRunId = ""; window.__eaSeoFileKey = ""; });
      $("#btn-seo-regen").addEventListener("click", () => { seoRegenSeed++; executeActiveTool(tool); });

    // ── 6. PHOTOSHOP-GRADE MULTI-LAYER THUMBNAIL STUDIO ─────────────────────
    } else if (tool.id === "cinema_montage") {
      stageBody.innerHTML = `<div id="cinema-montage-host"></div>`;
      const mHost = $("#cinema-montage-host");
      if (window.EA_MONTAGE_STUDIO && mHost) window.EA_MONTAGE_STUDIO.mount(mHost);
      else if (mHost) mHost.innerHTML = `<div class="mono text-muted">Cinema Montage Studio failed to load. Refresh the page.</div>`;
    } else if (tool.id === "free_ai_assistant") {
      stageBody.innerHTML = `<div id="free-ai-assistant-host"></div>`;
      const aHost = $("#free-ai-assistant-host");
      if (window.EA_AI_ASSISTANT && aHost) window.EA_AI_ASSISTANT.mount(aHost);
      else if (aHost) aHost.innerHTML = `<div class="mono text-muted">Free AI Assistant failed to load. Refresh the page.</div>`;
    } else if (tool.id === "thumbnail") {
      $("#tk-result-shell")?.classList.add("hidden");
      stageBody.innerHTML = `
        ${busBanner}
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
          <div style="flex:1; min-width:260px;">${filePickerHTML("tk-file-input", "video/*", "Optional: Upload a Video to auto-extract 6 sharp Hero Frames into your Thumbnail Layers")}</div>
          <button type="button" class="btn-cobalt btn-md" id="tk-run">◫ Extract Hero Video Frames</button>
        </div>
        <div id="ps-studio-host"></div>
      `;
      if (window.EA_MOUNT_THUMB_STUDIO) {
        window.EA_MOUNT_THUMB_STUDIO($("#ps-studio-host"), { initialFrames: [], fileBase: "" });
      }

    // ── ALL EXISTING 18 CORE STUDIO TOOLS (TOPAZ ENHANCE 4K, REMOVE BG, 3D CAPTIONS, ETC.) ─
    } else if (tool.id === "enhance") {
      if (window.EA_TOPAZ_ENHANCE) {
        window.EA_TOPAZ_ENHANCE.mount(stageBody, resultBox, { busBanner, filePickerHTML, toast });
      }
    } else if (tool.id === "remove_bg") {
      const bgs = [
        { k: "transparent", n: "Transparent PNG" },
        { k: "#FFFFFF", n: "Pure White" },
        { k: "#2B6CB0", n: "Passport Blue" },
        { k: "#CFE4FF", n: "Sky Blue" },
        { k: "#E5E7EB", n: "Light Gray" },
        { k: "#DC2626", n: "Studio Red" },
        { k: "#0A0A0B", n: "Obsidian Dark" },
        { k: "#00FF00", n: "Chroma Green" },
      ];
      const ppPresets = [
        { k: "india_35x45", n: "India Passport / Visa (35×45 mm)" },
        { k: "us_2x2", n: "US Passport / Visa (2×2 in)" },
        { k: "uk_eu_35x45", n: "UK / EU / Schengen (35×45 mm)" },
        { k: "pan_ssc_35x45", n: "PAN / SSC / Exam Form (35×45 mm)" },
        { k: "stamp_25x30", n: "Stamp Size (25×30 mm)" },
      ];
      if (!window.__eaRbMode) window.__eaRbMode = "cutout";
      const isPP = window.__eaRbMode === "passport";
      stageBody.innerHTML = `
        ${busBanner}
        <div class="pp-mode-bar" role="tablist" aria-label="Background Remover Mode">
          <button type="button" class="pp-mode-btn ${!isPP ? "active" : ""}" data-rb-mode="cutout">◐ BG Remover</button>
          <button type="button" class="pp-mode-btn ${isPP ? "active" : ""}" data-rb-mode="passport">🪪 Passport Size Photo Maker</button>
        </div>
        ${filePickerHTML("tk-file-input", isPP ? "image/*" : "image/*,video/*", isPP ? "Upload Portrait Photo — Auto Face Detection & Clean Cutout" : "Drop Subject Photo or Video — Neural U2-Net AI")}
        <div id="rb-custom-bg-wrap" class="${isPP ? "hidden" : ""}">
          ${filePickerHTML("tk-bg-custom", "image/*", "Optional: Upload Custom Background Photo")}
        </div>
        <div class="sfx-pills mono">
          ${bgs.map((b) => `<button type="button" class="sfx-pill ${b.k === selectedBgColor ? "active" : ""}" data-bg="${b.k}">${b.n}</button>`).join("")}
          <label class="sfx-pill" style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
            <span>Custom</span>
            <input type="color" id="rb-bg-picker" value="#2B6CB0" style="width:20px;height:20px;border:none;background:none;cursor:pointer;padding:0;" />
          </label>
        </div>

        <div id="pp-options-panel" class="${isPP ? "" : "hidden"}">
          <div class="pp-grid-opts mono">
            <label>SIZE PRESET
              <select id="pp-preset" class="tk-select">
                ${ppPresets.map((p) => `<option value="${p.k}">${p.n}</option>`).join("")}
              </select>
            </label>
            <label>PRINT DPI
              <select id="pp-dpi" class="tk-select">
                <option value="300" selected>300 DPI (Studio Print)</option>
                <option value="600">600 DPI (Ultra HD)</option>
                <option value="150">150 DPI (Web / Form)</option>
              </select>
            </label>
            <label>SHEET COPIES (4×6 IN)
              <select id="pp-copies" class="tk-select">
                <option value="4">4 Copies</option>
                <option value="6">6 Copies</option>
                <option value="8" selected>8 Copies</option>
                <option value="12">12 Copies</option>
              </select>
            </label>
            <label style="display:flex;align-items:center;gap:8px;padding-top:18px;cursor:pointer;">
              <input type="checkbox" id="pp-border-on" checked style="width:16px;height:16px;accent-color:#4F46E5;" />
              <span>SIDE BORDER (ON/OFF)</span>
            </label>
            <label>BORDER WIDTH <input type="range" id="pp-border-px" min="2" max="20" step="1" value="6" /> <output>6px</output></label>
            <label>BORDER COLOR <input type="color" id="pp-border-color" value="#1F2937" style="width:42px;height:28px;border:none;background:none;cursor:pointer;" /></label>
          </div>
        </div>

        <div class="tk-options-row mono">
          <label>EDGE TRIM <input type="range" id="rb-trim" min="0" max="3" step="1" value="1" /> <output>1px</output></label>
          <label>FEATHER <input type="range" id="rb-feather" min="0" max="4" step="1" value="1" /> <output>1px</output></label>
        </div>
        <button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">
          ${isPP ? "🪪 Generate Clean Passport Size Photo + 4×6 Sheet" : "◐ Remove Background (Neural AI)"}
        </button>`;

      $$(".pp-mode-btn[data-rb-mode]").forEach((b) => {
        b.addEventListener("click", () => {
          window.__eaRbMode = b.dataset.rbMode;
          if (window.__eaRbMode === "passport" && selectedBgColor === "transparent") {
            selectedBgColor = "#FFFFFF";
          }
          renderToolPanel(tool);
        });
      });
      $$(".sfx-pill[data-bg]").forEach((p) => p.addEventListener("click", () => {
        selectedBgColor = p.dataset.bg;
        $$(".sfx-pill[data-bg]").forEach((x) => x.classList.remove("active"));
        p.classList.add("active");
      }));
      $("#rb-bg-picker")?.addEventListener("input", (e) => {
        selectedBgColor = e.target.value;
        $$(".sfx-pill[data-bg]").forEach((x) => x.classList.remove("active"));
      });
      $("#pp-border-px")?.addEventListener("input", (e) => {
        const out = e.target.parentElement?.querySelector("output");
        if (out) out.textContent = `${e.target.value}px`;
      });
    } else if (tool.id === "auto_captions") {
      const tabs = [{ k: "standard", n: "Standard" }, { k: "3d1", n: "3D1 Front" }, { k: "3d2", n: "3D2 Wall" }, { k: "3d3", n: "3D3 Ground/Corner" }, { k: "cinematic", n: "Cinematic Titles" }, { k: "important", n: "Important Words" }];
      stageBody.innerHTML = `
        ${busBanner}${filePickerHTML()}
        <div class="cap-tabs mono">${tabs.map((t) => `<button type="button" class="cap-tab-btn ${t.k === activeCapTab ? "active" : ""}" data-ctab="${t.k}">${t.n}</button>`).join("")}</div>
        <div class="cap-styles-grid" id="cap-styles-grid"></div>
        <div class="tk-options-row mono">
          <label>LANGUAGE
            <select id="ac-lang" class="tk-select">
              <option value="hinglish" selected>Hinglish (Auto Whisper)</option>
              <option value="english">English</option>
              <option value="hindi">Hindi (हिन्दी)</option>
              <option value="punjabi">Punjabi</option>
              <option value="marathi">Marathi</option>
              <option value="gujarati">Gujarati</option>
              <option value="tamil">Tamil</option>
              <option value="telugu">Telugu</option>
              <option value="bengali">Bengali</option>
              <option value="urdu">Urdu</option>
              <option value="spanish">Spanish</option>
              <option value="french">French</option>
              <option value="auto">Auto-Detect</option>
            </select>
          </label>
          <label>WORDS/POP <input type="range" id="ac-words" min="1" max="6" step="1" value="2" /> <output>2</output></label>
          <label>FONT SIZE <input type="range" id="ac-scale" min="0.7" max="1.4" step="0.05" value="1.00" /> <output>1.00x</output></label>
          <label>3D DEPTH <input type="range" id="ac-depth" min="0.4" max="2.0" step="0.1" value="1.0" /> <output>1.0x</output></label>
          <label>VERTICAL POS <input type="range" id="ac-y" min="0.22" max="0.86" step="0.02" value="0.74" /> <output>74%</output></label>
          <label>SFX <select id="ac-sfx" class="tk-select"><option value="none">No SFX</option><option value="pop">Pop</option><option value="whoosh">Whoosh</option></select></label>
        </div>
        <textarea id="ac-text" class="tk-textarea" rows="2" placeholder="Leave BLANK for automatic real Whisper AI speech transcription from your video — or type custom caption text here to override..."></textarea>
        <button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">Cc Auto-Transcribe &amp; Burn 3D Captions + Native After Effects (.AEP)</button>`;
      renderCaptionStylesGrid();
      $$(".cap-tab-btn").forEach((b) => b.addEventListener("click", () => { activeCapTab = b.dataset.ctab; $$(".cap-tab-btn").forEach((x) => x.classList.remove("active")); b.classList.add("active"); renderCaptionStylesGrid(); }));
    } else if (tool.id === "smart_clean") {
      stageBody.innerHTML = `${busBanner}${filePickerHTML()}<div class="tk-options-row mono"><label>THRESHOLD <input type="range" id="sc-db" min="-45" max="-16" step="1" value="-30" /> <output>-30 dB</output></label><label>MIN PAUSE <input type="range" id="sc-min" min="0.15" max="1.2" step="0.05" value="0.35" /> <output>0.35s</output></label><label>PAD <input type="range" id="sc-pad" min="0.02" max="0.25" step="0.01" value="0.08" /> <output>0.08s</output></label></div><button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">✂ Clean Silence</button>`;
    } else if (tool.id === "smart_edit") {
      stageBody.innerHTML = `${busBanner}${filePickerHTML()}<textarea id="se-script" class="tk-textarea" rows="2">So umm ye uh tool basically free matlab hai</textarea><div class="tk-checks mono"><label><input type="checkbox" id="se-retake" checked /> Auto-Pick Best Retake</label><label><input type="checkbox" id="se-filler" checked /> Strip Fillers</label></div><button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">⚡ Smart Edit</button>`;
    } else if (tool.id === "match_cut") {
      stageBody.innerHTML = `${busBanner}${filePickerHTML()}<button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">◎ Find Top Match Cuts</button>`;
    } else if (tool.id === "intro_create") {
      stageBody.innerHTML = `${busBanner}${filePickerHTML()}<div class="tk-options-row"><input type="text" id="ic-title" class="tk-text-input" value="STOP SCROLLING" /><input type="text" id="ic-sub" class="tk-text-input" value="EDITION ANKIT STUDIO" /></div><button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">▶ Generate 3s Viral Flash Intro</button>`;
    } else if (tool.id === "add_broll") {
      stageBody.innerHTML = `${busBanner}${filePickerHTML("tk-file-input", "video/*", "Main A-Roll Video")}${filePickerHTML("tk-broll-input", "video/*", "B-Roll Overlay Clip (Required)")}<div class="tk-options-row mono"><label>START (s) <input type="number" id="br-start" class="tk-num" value="1.0" step="0.2" /></label><label>DUR (s) <input type="number" id="br-dur" class="tk-num" value="2.5" step="0.2" /></label><label>MODE <select id="br-mode" class="tk-select"><option value="fullscreen">Full Cutaway</option><option value="pip">PiP</option></select></label></div><button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">▣ Composite B-Roll</button>`;
    } else if (tool.id === "smart_zoom") {
      stageBody.innerHTML = `${busBanner}${filePickerHTML()}<div class="tk-options-row mono"><label>ZOOM <input type="range" id="sz-str" min="1.10" max="1.50" step="0.02" value="1.26" /> <output>1.26x</output></label><label>MOMENTS <input type="range" id="sz-cnt" min="2" max="8" step="1" value="4" /> <output>4</output></label></div><button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">⊕ Apply Smart Zooms</button>`;
    } else if (tool.id === "sound_design") {
      const sfxList = [{ k: "whoosh", n: "Cinema Whoosh" }, { k: "bass_drop", n: "Sub Bass Drop" }, { k: "riser", n: "Tension Riser" }, { k: "pop", n: "UI Pop" }, { k: "glitch", n: "Glitch Zap" }, { k: "shutter", n: "Shutter" }];
      stageBody.innerHTML = `${busBanner}${filePickerHTML()}<div class="sfx-pills mono">${sfxList.map((s) => `<button type="button" class="sfx-pill ${s.k === selectedSfx ? "active" : ""}" data-sfx="${s.k}">${s.n}</button>`).join("")}</div><div class="tk-options-row mono"><label>LEVEL <input type="range" id="sd-gain" min="0.3" max="1.3" step="0.05" value="0.85" /> <output>85%</output></label></div><button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">♫ Layer Cinema SFX</button>`;
      $$(".sfx-pill[data-sfx]").forEach((p) => p.addEventListener("click", () => { selectedSfx = p.dataset.sfx; $$(".sfx-pill[data-sfx]").forEach((x) => x.classList.remove("active")); p.classList.add("active"); }));
    } else if (tool.id === "long_to_shorts") {
      stageBody.innerHTML = `${busBanner}${filePickerHTML()}<div class="tk-options-row mono"><label>COUNT <input type="range" id="lts-n" min="1" max="5" step="1" value="3" /> <output>3</output></label><label>LEN <input type="range" id="lts-dur" min="2" max="20" step="1" value="4" /> <output>4s</output></label></div><button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">▯ Extract 9:16 Shorts</button>`;
    } else if (tool.id === "motion_graphics") {
      stageBody.innerHTML = `${busBanner}${filePickerHTML()}<div class="tk-options-row"><select id="mg-preset" class="tk-select mono"><option value="lower_third">Lower-Third</option><option value="follow_popup">Follow Popup</option><option value="progress_bar">Champagne Gold Bar</option></select><input type="text" id="mg-head" class="tk-text-input" value="EDITION ANKIT" /><input type="text" id="mg-sub" class="tk-text-input" value="PRO STUDIO" /></div><button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">✦ Render Motion GFX</button>`;
    } else if (tool.id === "gaming_highlights") {
      stageBody.innerHTML = `${busBanner}${filePickerHTML()}<div class="tk-options-row mono"><label>CLIPS <input type="range" id="gh-n" min="2" max="6" step="1" value="3" /> <output>3</output></label><label>LEN <input type="range" id="gh-len" min="1" max="5" step="0.5" value="2" /> <output>2.0s</output></label></div><button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">★ Compile Highlights</button>`;
    } else if (tool.id === "slow_motion") {
      stageBody.innerHTML = `${busBanner}${filePickerHTML()}<div class="tk-options-row mono"><label>SLOW <input type="range" id="sm-slow" min="0.25" max="0.75" step="0.05" value="0.40" /> <output>0.40x</output></label><label>FAST <input type="range" id="sm-fast" min="1.10" max="2.50" step="0.05" value="1.55" /> <output>1.55x</output></label></div><button type="button" class="btn-cobalt btn-lg" id="tk-run" style="align-self:flex-start;">◔ Apply Speed Ramp</button>`;
    } else if (tool.id === "downloader") {
      if (window.EA_PRO_DOWNLOADER) {
        window.EA_PRO_DOWNLOADER.mountVideoDownloader(stageBody, resultBox, { busBanner, filePickerHTML, toast });
      }
    }

    stageBody.querySelectorAll('input[type="range"]').forEach((r) => {
      if (r.dataset.fxp) return;
      r.addEventListener("input", () => {
        const out = r.nextElementSibling;
        if (!out) return;
        if (r.id === "sc-db") out.textContent = `${r.value} dB`;
        else if (r.id === "rb-trim" || r.id === "rb-feather") out.textContent = `${r.value}px`;
        else if (["ac-y", "sd-gain", "enh-clarity", "enh-denoise", "enh-hdr"].includes(r.id)) out.textContent = `${Math.round(Number(r.value) * 100)}%`;
        else if (["sc-min", "sc-pad", "lts-dur", "gh-len"].includes(r.id)) out.textContent = `${r.value}s`;
        else if (["sz-str", "ac-scale", "ac-depth", "sm-slow", "sm-fast"].includes(r.id)) out.textContent = `${Number(r.value).toFixed(2)}x`;
        else out.textContent = r.value;
      });
    });
    stageBody.querySelectorAll('input[type="file"]').forEach((inp) => {
      inp.addEventListener("change", () => {
        const lbl = inp.parentElement.querySelector(".tk-file-label");
        if (inp.files && inp.files[0]) {
          if (lbl) lbl.textContent = `Selected: ${inp.files[0].name}`;
          window.__eaLastUploadedTitle = inp.files[0].name;
        }
      });
    });

    $("#tk-run")?.addEventListener("click", () => executeActiveTool(tool));
  }

  async function executeActiveTool(tool) {
    const runBtn = $("#tk-run");
    const origTxt = runBtn ? runBtn.textContent : "Run";
    if (runBtn) { runBtn.disabled = true; runBtn.textContent = "Processing on EDITION ANKIT Engine..."; }
    resultBox.innerHTML = `<div class="mono text-accent" style="font-size:0.82rem; font-weight:700; padding:12px 0;">Running ${esc(tool.name)}...</div>`;
    if (window.ANKIT_STAGE) window.ANKIT_STAGE.setPulse(1.0);

    try {
      let endpoint = "", fetchOpts = {};
      const activeJobId = window.KINETIX_ACTIVE_JOB_ID ? window.KINETIX_ACTIVE_JOB_ID() : "";
      const activeBus = window.EA_PIPELINE ? window.EA_PIPELINE.getActive() : null;

      if (tool.id === "downloader") {
        const url = ($("#dl-url-input")?.value || "").trim();
        if (!url) throw new Error("Paste a valid video URL first.");
        endpoint = "/api/v1/tools/download";
        fetchOpts = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) };
      } else {
        const fd = new FormData();
        const fMain = $("#tk-file-input")?.files?.[0];
        if (fMain) fd.append(tool.id === "add_broll" ? "aroll" : "file", fMain);
        else if (activeBus?.url && tool.id !== "image_pdf_resizer") fd.append("source_url_path", activeBus.url);
        if (activeJobId && !["remove_bg", "image_pdf_resizer"].includes(tool.id)) fd.append("job_id", activeJobId);

        if (tool.id === "srt_studio") {
          endpoint = "/api/v1/tools/srt-generate";
          fd.append("spoken_language", $("#srt-spoken-lang").value);
          fd.append("output_language", $("#srt-out-lang").value);
          fd.append("mode", $("#srt-mode").value);
          fd.append("words_per_cue", $("#srt-words").value);
          fd.append("max_chars", $("#srt-chars").value);
          fd.append("max_lines", "2");
          fd.append("clean_vocals", $("#srt-clean-voc").checked ? "true" : "false");
          fd.append("uppercase", $("#srt-upper").checked ? "true" : "false");
          if (window.__eaSrtCustomText) {
            fd.append("custom_transcript", window.__eaSrtCustomText);
            window.__eaSrtCustomText = "";
          }
          const fileSig = fMain ? `${fMain.name}:${fMain.size}:${fMain.lastModified}` : (activeBus?.url || "");
          if (window.__eaSrtCachedRunId && window.__eaSrtFileKey === fileSig) {
            fd.delete("file");
            fd.append("cached_run_id", window.__eaSrtCachedRunId);
          } else {
            window.__eaSrtFileKey = fileSig;
            window.__eaSrtCachedRunId = "";
          }
        } else if (tool.id === "effects_vault") {
          if (!fxRack.length) throw new Error("Select at least 1 effect from the 1,034+ Effects Vault on the left first!");
          endpoint = "/api/v1/tools/apply-effects";
          fd.append("effects_json", JSON.stringify(fxRack));
        } else if (tool.id === "vocal_remover") {
          endpoint = "/api/v1/tools/vocal-remover";
          fd.append("mode", $("#vr-mode").value);
        } else if (tool.id === "image_pdf_resizer") {
          const batchFiles = window.__eaResizeFiles || [];
          const filesToSend = batchFiles.length ? batchFiles : (fMain ? [fMain] : []);
          if (!filesToSend.length) throw new Error("Select 1 or more Images (JPG/PNG/WebP) or PDF documents first.");
          const wantCombine = Boolean($("#rs-combine-pdf")?.checked) || $("#rs-fmt").value === "combined_pdf";
          if (!wantCombine && filesToSend.length === 1) {
            endpoint = "/api/v1/tools/resize-file";
            fd.delete("file");
            fd.append("file", filesToSend[0]);
          } else {
            endpoint = "/api/v1/tools/resize-files-batch";
            fd.delete("file");
            filesToSend.forEach((f) => fd.append("files", f));
            fd.append("combine_pdf", String(wantCombine));
          }
          fd.append("target_size", $("#rs-target").value);
          fd.append("unit", $("#rs-unit").value);
          fd.append("width", $("#rs-w").value);
          fd.append("height", $("#rs-h").value);
          fd.append("output_format", $("#rs-fmt").value);
        } else if (tool.id === "social_seo") {
          endpoint = "/api/v1/tools/social-analyze";
          fd.append("platform", seoPlatform);
          fd.append("topic_hint", $("#seo-topic").value);
          fd.append("language", $("#seo-lang").value);
          fd.append("tone", $("#seo-tone").value);
          fd.append("regen_seed", String(seoRegenSeed));
          const fileSig = fMain ? `${fMain.name}:${fMain.size}:${fMain.lastModified}` : (activeBus?.url || "");
          if (window.__eaSeoCachedRunId && window.__eaSeoFileKey === fileSig) {
            fd.delete("file");
            fd.append("cached_run_id", window.__eaSeoCachedRunId);
          } else {
            window.__eaSeoFileKey = fileSig;
            window.__eaSeoCachedRunId = "";
          }
        } else if (tool.id === "enhance") {
          endpoint = "/api/v1/tools/enhance";
          fd.append("preset", selectedEnhancePreset); fd.append("upscale", $("#enh-upscale").value);
          fd.append("clarity", $("#enh-clarity").value); fd.append("denoise", $("#enh-denoise").value); fd.append("hdr_clahe", $("#enh-hdr").value);
        } else if (tool.id === "remove_bg") {
          if (!fMain && !activeBus?.url) throw new Error("Drop a Photo/Video first, or send one from another tool.");
          if (window.__eaRbMode === "passport") {
            endpoint = "/api/v1/tools/passport-photo";
            fd.append("preset", $("#pp-preset")?.value || "india_35x45");
            fd.append("dpi", $("#pp-dpi")?.value || "300");
            fd.append("sheet_copies", $("#pp-copies")?.value || "8");
            fd.append("bg_hex", selectedBgColor === "transparent" ? "#FFFFFF" : selectedBgColor);
            fd.append("add_border", String(Boolean($("#pp-border-on")?.checked)));
            fd.append("border_px", $("#pp-border-px")?.value || "6");
            fd.append("border_hex", $("#pp-border-color")?.value || "#1F2937");
            fd.append("edge_trim", $("#rb-trim")?.value || "1");
            fd.append("feather", $("#rb-feather")?.value || "1");
          } else {
            endpoint = "/api/v1/tools/remove-bg";
            fd.append("bg_hex", selectedBgColor); fd.append("edge_trim", $("#rb-trim").value); fd.append("feather", $("#rb-feather").value);
            const fBg = $("#tk-bg-custom")?.files?.[0];
            if (fBg) fd.append("bg_image", fBg);
          }
        } else if (tool.id === "auto_captions") {
          endpoint = "/api/v1/tools/auto-captions";
          fd.append("transcript", $("#ac-text").value); fd.append("language", $("#ac-lang").value);
          fd.append("style_key", selectedCapStyle); fd.append("words_per_chunk", $("#ac-words").value);
          fd.append("font_scale", $("#ac-scale").value); fd.append("depth_mult", $("#ac-depth").value);
          fd.append("y_pct", $("#ac-y").value); fd.append("sound_fx", $("#ac-sfx").value);
        } else if (tool.id === "smart_clean") {
          endpoint = "/api/v1/tools/smart-clean";
          fd.append("threshold_db", $("#sc-db").value); fd.append("min_silence_sec", $("#sc-min").value); fd.append("pad_sec", $("#sc-pad").value);
        } else if (tool.id === "smart_edit") {
          endpoint = "/api/v1/tools/smart-edit";
          fd.append("script_text", $("#se-script").value); fd.append("pick_best_retake", String($("#se-retake").checked)); fd.append("remove_fillers", String($("#se-filler").checked));
        } else if (tool.id === "match_cut") endpoint = "/api/v1/tools/match-cut";
        else if (tool.id === "intro_create") { endpoint = "/api/v1/tools/intro-create"; fd.append("hook_title", $("#ic-title").value); fd.append("subtitle", $("#ic-sub").value); }
        else if (tool.id === "add_broll") {
          const fb = $("#tk-broll-input")?.files?.[0];
          if (!fb) throw new Error("Select a B-Roll overlay video.");
          endpoint = "/api/v1/tools/add-broll";
          fd.append("broll", fb); fd.append("start_sec", $("#br-start").value); fd.append("duration_sec", $("#br-dur").value); fd.append("mode", $("#br-mode").value);
        } else if (tool.id === "smart_zoom") { endpoint = "/api/v1/tools/smart-zoom"; fd.append("zoom_strength", $("#sz-str").value); fd.append("zoom_count", $("#sz-cnt").value); }
        else if (tool.id === "sound_design") { endpoint = "/api/v1/tools/sound-design"; fd.append("sfx_type", selectedSfx); fd.append("sfx_gain", $("#sd-gain").value); }
        else if (tool.id === "long_to_shorts") { endpoint = "/api/v1/tools/long-to-shorts"; fd.append("num_shorts", $("#lts-n").value); fd.append("clip_duration", $("#lts-dur").value); }
        else if (tool.id === "motion_graphics") { endpoint = "/api/v1/tools/motion-graphics"; fd.append("preset", $("#mg-preset").value); fd.append("headline", $("#mg-head").value); fd.append("subtext", $("#mg-sub").value); }
        else if (tool.id === "gaming_highlights") { endpoint = "/api/v1/tools/gaming-highlights"; fd.append("max_clips", $("#gh-n").value); fd.append("clip_len", $("#gh-len").value); }
        else if (tool.id === "thumbnail") endpoint = "/api/v1/tools/thumbnails";
        else if (tool.id === "slow_motion") { endpoint = "/api/v1/tools/slow-motion"; fd.append("slow_factor", $("#sm-slow").value); fd.append("fast_factor", $("#sm-fast").value); }
        fetchOpts = { method: "POST", body: fd };
      }

      const res = await fetch(endpoint, fetchOpts);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Processing error.");
      renderToolResult(tool, data);
      toast(`✓ ${tool.name.toUpperCase()} READY`);
    } catch (err) {
      resultBox.innerHTML = `<div class="ingest-error mono">${esc(err.message || err)}</div>`;
    } finally {
      if (runBtn) { runBtn.disabled = false; runBtn.textContent = origTxt; }
    }
  }

  function buildChainNextHTML(outUrl, kind, currentTool) {
    const origin = window.EA_PIPELINE ? window.EA_PIPELINE.getOrigin() : null;
    const targets = (kind === "image"
      ? [{ id: "effects_vault", label: "→ 1,034+ Pro FX" }, { id: "enhance", label: "→ AI Enhance 4K" }, { id: "remove_bg", label: "→ Remove BG" }]
      : [
          { id: "effects_vault", label: "→ 1,034+ Pro FX" }, { id: "vocal_remover", label: "→ Vocal/Music AI" },
          { id: "auto_captions", label: "→ 3D Captions" }, { id: "enhance", label: "→ AI Enhance" },
          { id: "social_seo", label: "→ Viral IG/YT SEO" }, { id: "thumbnail", label: "→ PS Thumbnails" },
          { id: "smart_zoom", label: "→ Smart Zoom" }, { id: "sound_design", label: "→ Sound Design" },
        ]
    ).filter((t) => t.id !== currentTool.id);

    return `
      <div class="chain-next-box">
        <div class="chain-next-head mono">
          <span>🔗 CONTINUE EDITING IN ANOTHER TOOL (ZERO EXPORT / ZERO UPLOAD)</span>
          ${origin ? `<span class="text-emerald">ORIGIN: ${esc(origin.label.toUpperCase())}</span>` : ""}
        </div>
        <div class="chain-pills-row">
          ${origin ? `<button type="button" class="chain-pill-btn chain-pill-return" id="btn-chain-return-origin">← Apply Result &amp; Return to ${esc(origin.label)}</button>` : ""}
          ${targets.map((t) => `<button type="button" class="chain-pill-btn" data-next-tool="${t.id}">${t.label}</button>`).join("")}
        </div>
      </div>`;
  }

  function wireChainNextHandlers(outUrl, kind, currentTool) {
    if (window.EA_PIPELINE) window.EA_PIPELINE.updateLatestOutput(outUrl, kind, currentTool.id, currentTool.name);
    $("#btn-chain-return-origin")?.addEventListener("click", () => window.EA_PIPELINE.returnToOrigin());
    resultBox.querySelectorAll("[data-next-tool]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.EA_PIPELINE.sendToTool(btn.dataset.nextTool, {
          url: outUrl, kind, label: `${currentTool.name} Output`,
          origin: window.EA_PIPELINE.getOrigin() || { type: "tool", toolId: currentTool.id, label: currentTool.name },
        });
      });
    });
  }

  function renderToolResult(tool, data) {
    const base = data.file_base;
    const activeBus = window.EA_PIPELINE ? window.EA_PIPELINE.getActive() : null;
    const rawOriginTitle = data.title || data.source_title || window.__eaLastUploadedTitle || activeBus?.label || tool.name;
    const mkDl = (suffix, ext) => (window.EA_CLEAN_DL ? window.EA_CLEAN_DL(rawOriginTitle, suffix, ext) : `${rawOriginTitle}${suffix ? " " + suffix : ""}.${ext}`);
    const mkHref = (u, dlName) => (window.EA_DL_URL ? window.EA_DL_URL(u, dlName) : u);

    // ── DEDICATED AI SUBTITLE & SRT PRO RESULT (+ DIRECT AFTER EFFECTS .AEP) ─
    if (tool.id === "srt_studio") {
      window.__eaSrtCachedRunId = data.run_id || "";
      const mediaUrl = `${base}/${data.media_relpath}`;
      const srtUrl = `${base}/${data.srt_relpath}?t=${Date.now()}`;
      const vttUrl = `${base}/${data.vtt_relpath}?t=${Date.now()}`;
      const txtUrl = `${base}/${data.transcript_relpath}?t=${Date.now()}`;

      resultBox.innerHTML = `
        <div class="mono text-emerald" style="font-size:0.80rem; font-weight:800; margin-bottom:10px;">
          ✓ ${data.cue_count} TIMELINE SUBTITLE CUES · ${data.word_count} WORDS · SPOKEN: ${esc(data.spoken_language.toUpperCase())} → OUTPUT: ${esc(data.output_language.toUpperCase())} (${data.duration_sec}s · ${esc(data.audio_engine)})
        </div>

        <div class="srt-pro-res-grid">
          <div class="srt-pro-media-col">
            ${data.is_audio_only
              ? `<audio controls src="${mediaUrl}" id="srt-pro-player" style="width:100%;"></audio>`
              : `<video controls playsinline src="${mediaUrl}" id="srt-pro-player" class="tk-out-video" style="max-height:360px;"></video>`}
            <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">
              <button type="button" class="btn-ae-launch btn-sm" id="btn-srt-direct-ae" data-run-id="${data.run_id}">⚡ Ae Open Directly in After Effects (.AEP)</button>
              <a class="btn-emerald btn-sm mono" href="${mkHref(srtUrl, mkDl("", "srt"))}" download="${esc(mkDl("", "srt"))}">↓ Download .SRT</a>
              <a class="btn-soft btn-sm mono" href="${mkHref(vttUrl, mkDl("", "vtt"))}" download="${esc(mkDl("", "vtt"))}">↓ .VTT</a>
              <a class="btn-soft btn-sm mono" href="${mkHref(txtUrl, mkDl("(Transcript)", "txt"))}" download="${esc(mkDl("(Transcript)", "txt"))}">↓ Full Transcript (.TXT)</a>
              <button type="button" class="btn-soft btn-sm mono" id="btn-srt-copy-all">⧉ Copy Transcript</button>
            </div>
            <div class="ae-status-bar hidden mono" id="srt-ae-status-bar" style="margin-top:10px;">
              <span id="srt-ae-status-txt">⚡ Launching After Effects...</span>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" class="btn-soft btn-xs mono" id="btn-srt-open-folder">📂 Open Folder</button>
                <a class="btn-emerald btn-xs mono hidden" id="btn-srt-dl-aep" href="/api/v1/tools/srt-aep-download/${data.run_id}">↓ Download Real .AEP</a>
              </div>
            </div>
          </div>

          <div class="srt-pro-edit-col">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span class="mono text-accent" style="font-size:0.70rem; font-weight:800;">FULL TRANSCRIPT (EDIT ANY WORD &amp; REBUILD .SRT)</span>
              <button type="button" class="btn-cobalt btn-xs mono" id="btn-srt-rebuild">↻ Rebuild .SRT from Edited Text</button>
            </div>
            <textarea id="srt-full-ta" class="tk-textarea" rows="4">${esc(data.full_transcript || "")}</textarea>

            <div class="mono text-accent" style="font-size:0.70rem; font-weight:800; margin:12px 0 6px;">TIMELINE-SYNCED SRT CUES (${data.cue_count} — CLICK ANY ROW TO JUMP VIDEO!)</div>
            <div class="rr-srt-cues-list" style="max-height:260px;">
              ${(data.cues || []).map((c) => `
                <button type="button" class="rr-srt-cue-row" data-srt-jump="${c.start}">
                  <span class="mono rr-srt-idx">#${c.index}</span>
                  <span class="mono rr-srt-ts">${c.start_srt} → ${c.end_srt}</span>
                  <span class="rr-srt-txt">${esc(c.text).replace(/\n/g, " / ")}</span>
                </button>
              `).join("")}
            </div>
          </div>
        </div>
        ${!data.is_audio_only ? buildChainNextHTML(mediaUrl, "video", tool) : ""}
      `;

      resultBox.querySelectorAll("[data-srt-jump]").forEach((b) => b.addEventListener("click", () => {
        const pl = $("#srt-pro-player");
        if (pl) { pl.currentTime = Number(b.dataset.srtJump || 0); pl.play().catch(() => {}); }
      }));
      $("#btn-srt-copy-all")?.addEventListener("click", () => copyText($("#srt-full-ta")?.value || "", "Full Transcript Copied!"));
      $("#btn-srt-rebuild")?.addEventListener("click", () => {
        window.__eaSrtCustomText = $("#srt-full-ta")?.value || "";
        executeActiveTool(tool);
      });
      $("#btn-srt-open-folder")?.addEventListener("click", () => {
        fetch(`/api/v1/tools/srt-open-folder/${data.run_id}`, { method: "POST" }).catch(() => {});
        toast("📂 Opened SRT & After Effects folder in Explorer!");
      });
      $("#btn-srt-direct-ae")?.addEventListener("click", async () => {
        toast("LAUNCHING ADOBE AFTER EFFECTS & BUILDING TIMELINE SRT .AEP...");
        const bar = $("#srt-ae-status-bar");
        const txt = $("#srt-ae-status-txt");
        const dlBtn = $("#btn-srt-dl-aep");
        bar?.classList.remove("hidden");
        if (txt) txt.textContent = "⚡ Opening After Effects & creating editable timeline SRT layers...";
        try {
          const r = await fetch(`/api/v1/tools/srt-launch-ae/${data.run_id}`, { method: "POST" });
          const d = await r.json();
          if (!r.ok) throw new Error(d.detail || "Launch failed");
          if (txt) txt.innerHTML = d.launched
            ? `⚡ After Effects opened! Saving <strong>EDITION_ANKIT_SRT_Project.aep</strong> (or press Ctrl+S in AE)...`
            : `Script ready inside folder — open in After Effects via File → Scripts → Run Script File.`;
          let tries = 0;
          const poll = setInterval(async () => {
            tries++;
            try {
              const sr = await fetch(`/api/v1/tools/srt-aep-status/${data.run_id}`);
              const st = await sr.json();
              if (st.aep_exists) {
                clearInterval(poll);
                if (txt) txt.innerHTML = `✓ <strong>EDITION_ANKIT_SRT_Project.aep</strong> saved (${Math.round(st.size_bytes / 1024)} KB)!`;
                dlBtn?.classList.remove("hidden");
                toast("✓ REAL SRT .AEP SAVED ON DISK!");
              }
            } catch (_e) {}
            if (tries >= 14) clearInterval(poll);
          }, 1800);
        } catch (err) {
          if (txt) txt.textContent = `AE Error: ${err.message}`;
        }
      });
      if (!data.is_audio_only) wireChainNextHandlers(mediaUrl, "video", tool);
      return;
    }

    // ── VOCAL / MUSIC NEURAL REMOVER RESULT ─────────────────────────────────
    if (tool.id === "vocal_remover") {
      const vocMp3 = `${base}/${data.vocals_mp3_relpath}`;
      const vocWav = `${base}/${data.vocals_wav_relpath}`;
      const instMp3 = `${base}/${data.instrumental_mp3_relpath}`;
      const instWav = `${base}/${data.instrumental_wav_relpath}`;
      const vidMus = data.video_music_only_relpath ? `${base}/${data.video_music_only_relpath}` : "";
      const vidVoc = data.video_vocals_only_relpath ? `${base}/${data.video_vocals_only_relpath}` : "";

      resultBox.innerHTML = `
        <div class="mono text-emerald" style="font-size:0.80rem; font-weight:700; margin-bottom:12px;">✓ SEPARATED VIA ${esc(data.engine.toUpperCase())} (${data.duration_sec}s) — ZERO BLEED STUDIO STEMS</div>
        <div class="stems-grid">
          <div class="stem-card selected-stem">
            <div class="stem-head"><strong>🎵 Music Only (Vocals Removed)</strong><span class="mono text-emerald" style="font-size:0.68rem;">INSTRUMENTAL</span></div>
            <audio controls src="${instMp3}"></audio>
            <div class="stem-footer">
              <a class="btn-ink btn-xs" style="flex:1;" href="${mkHref(instMp3, mkDl("(Music Only 320k)", "mp3"))}" download="${esc(mkDl("(Music Only 320k)", "mp3"))}">↓ MP3 320k</a>
              <a class="btn-soft btn-xs mono" href="${mkHref(instWav, mkDl("(Music Only)", "wav"))}" download="${esc(mkDl("(Music Only)", "wav"))}">WAV</a>
            </div>
          </div>
          <div class="stem-card selected-stem">
            <div class="stem-head"><strong>🎙 Vocals Only (Music Removed)</strong><span class="mono text-accent" style="font-size:0.68rem;">CLEAN VOICE</span></div>
            <audio controls src="${vocMp3}"></audio>
            <div class="stem-footer">
              <a class="btn-ink btn-xs" style="flex:1;" href="${mkHref(vocMp3, mkDl("(Vocals Only 320k)", "mp3"))}" download="${esc(mkDl("(Vocals Only 320k)", "mp3"))}">↓ MP3 320k</a>
              <a class="btn-soft btn-xs mono" href="${mkHref(vocWav, mkDl("(Vocals Only)", "wav"))}" download="${esc(mkDl("(Vocals Only)", "wav"))}">WAV</a>
            </div>
          </div>
        </div>
        ${(vidMus || vidVoc) ? `
          <div class="stems-grid" style="margin-top:14px;">
            ${vidMus ? `<div class="tk-mini-card"><strong class="mono" style="font-size:0.74rem;">🎬 VIDEO — PURE MUSIC (VOCALS REMOVED)</strong><video controls src="${vidMus}"></video><a class="btn-cobalt btn-xs" href="${vidMus}" download="video_music_only.mp4">↓ Download MP4</a></div>` : ""}
            ${vidVoc ? `<div class="tk-mini-card"><strong class="mono" style="font-size:0.74rem;">🎬 VIDEO — PURE VOCALS (MUSIC REMOVED)</strong><video controls src="${vidVoc}"></video><a class="btn-cobalt btn-xs" href="${vidVoc}" download="video_vocals_only.mp4">↓ Download MP4</a></div>` : ""}
          </div>` : ""}
        ${vidMus ? buildChainNextHTML(vidMus, "video", tool) : ""}
      `;
      if (vidMus) wireChainNextHandlers(vidMus, "video", tool);
      return;
    }

    // ── EXACT KB/MB IMAGE & PDF RESIZER RESULT (SINGLE + MULTI-FILE BATCH) ──
    if (tool.id === "image_pdf_resizer") {
      if (data.kind === "batch") {
        const items = data.items || [];
        const zipUrl = data.zip_relpath ? `${base}/${data.zip_relpath}` : "";
        resultBox.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div class="mono text-emerald" style="font-size:0.82rem;font-weight:800;">
              ✓ BATCH RESIZED ${data.count} FILES (Target: ≤ ${data.target_kb} KB each)
            </div>
            ${zipUrl ? `<a class="btn-cobalt btn-sm mono" href="${mkHref(zipUrl, mkDl("(Resized Batch)", "zip"))}" download="${esc(mkDl("(Resized Batch)", "zip"))}">↓ Download All (${data.count} Files .ZIP)</a>` : ""}
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;">
            ${items.map((it) => {
              const u = `${base}/${it.output_relpath}`;
              const isPdf = it.kind === "pdf";
              return `
                <div class="glass-card" style="padding:10px;display:flex;flex-direction:column;gap:8px;">
                  ${!isPdf
                    ? `<img src="${u}" alt="${esc(it.original_name)}" style="width:100%;height:150px;object-fit:contain;border-radius:8px;background:#F1F5F9;" />`
                    : `<div class="mono" style="height:150px;display:grid;place-items:center;border-radius:8px;background:#F1F5F9;">📄 PDF (${it.after_kb} KB)</div>`}
                  <div class="mono" style="font-size:0.70rem;word-break:break-word;">
                    <strong>${esc(it.original_name)}</strong><br/>
                    ${it.before_kb} KB → <span class="text-emerald">${it.after_kb} KB</span> (${esc(it.format)})
                  </div>
                  <a class="btn-ink btn-xs" href="${u}" download="${esc(it.download_name)}">↓ Download (${it.after_kb} KB)</a>
                </div>`;
            }).join("")}
          </div>
        `;
        return;
      }
      const outUrl = `${base}/${data.output_relpath}`;
      const isPdf = data.kind === "pdf";
      resultBox.innerHTML = `
        <div class="mono text-emerald" style="font-size:0.82rem; font-weight:800; margin-bottom:12px;">
          ✓ RESIZED PERFECTLY: ${data.before_kb} KB → ${data.after_kb} KB (Target: ≤ ${data.target_kb} KB) · ${esc(data.format)} ${data.after_res ? `(${data.after_res})` : `(${data.pages || 1} pages · ${data.mode || ""})`}
        </div>
        ${!isPdf ? `<div class="checkerboard-box" style="max-height:360px;"><img src="${outUrl}" alt="Resized Image" style="max-height:320px;" /></div>` : `<div class="glass-card mono" style="padding:18px; text-align:center;">📄 Compressed PDF Ready (${data.after_kb} KB) — ready for form upload!</div>`}
        <div style="display:flex; gap:10px; margin-top:12px;">
          <a class="btn-cobalt btn-md" href="${mkHref(outUrl, mkDl(`(${data.after_kb}KB)`, isPdf ? "pdf" : String(data.format || "jpg").toLowerCase()))}" download="${esc(mkDl(`(${data.after_kb}KB)`, isPdf ? "pdf" : String(data.format || "jpg").toLowerCase()))}">↓ Download Exact-Size ${esc(data.format)} (${data.after_kb} KB)</a>
        </div>
      `;
      return;
    }

    // ── AI SOCIAL VIDEO ANALYZER & VIRAL SEO RESULT ─────────────────────────
    if (tool.id === "social_seo") {
      window.__eaSeoCachedRunId = data.run_id || "";
      const tel = data.telemetry || {};
      const scenes = tel.scenes || [];
      const allTagsStr = (data.hashtags || []).join(" ");
      const seoTagsCsv = (data.seo_tags || []).join(", ");
      const titlesTxt = (data.titles || []).map((t, i) => `${i + 1}. ${t}`).join("\n");

      resultBox.innerHTML = `
        <div class="mono text-emerald" style="font-size:0.80rem; font-weight:800; margin-bottom:10px;">
          ✓ ${esc(data.platform.toUpperCase())} DEEP ANALYSIS · HOOK SCORE: ${data.hook_score}/100 · ${tel.real_cuts_count ?? 0} EXACT CUTS DETECTED · BEST TIME: ${esc(data.best_time)}
        </div>

        <div class="glass-card" style="padding:16px 18px; margin-bottom:14px; background:var(--bg-page);">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:14px;">
            <div>
              <div class="mono text-accent" style="font-size:0.70rem; font-weight:800; margin-bottom:4px;">DETECTED CORE TOPIC &amp; WHAT IS HAPPENING</div>
              ${tel.primary_topic ? `<div style="font-size:0.95rem; font-weight:800; color:var(--ink); margin-bottom:4px;">${esc(tel.primary_topic)}</div>` : ""}
              <div style="font-size:0.90rem; color:var(--ink); line-height:1.5;">${esc(data.whats_happening || data.analysis_summary)}</div>
              ${(tel.on_screen_text && tel.on_screen_text.length) ? `<div class="mono" style="font-size:0.72rem; color:var(--slate); margin-top:6px;">ON-SCREEN TEXT (OCR): <strong>${esc(tel.on_screen_text.join(" · "))}</strong></div>` : ""}
            </div>
            <div>
              <div class="mono text-accent" style="font-size:0.70rem; font-weight:800; margin-bottom:4px;">CUT PACING &amp; RETENTION CRITIQUE</div>
              <div style="font-size:0.90rem; color:var(--slate); line-height:1.5;">${esc(data.analysis_summary)}</div>
              <div class="mono" style="font-size:0.72rem; color:var(--ink); margin-top:6px;">
                ${esc(tel.resolution || "")} · ${tel.duration_sec || 0}s · ${esc(tel.pacing || "")} · Audio: ${esc(tel.audio_type || "Detected")}
              </div>
            </div>
          </div>

          ${tel.speech_transcript ? `
            <div style="padding:10px 12px; border-radius:10px; background:#FFFFFF; border:1px solid var(--glass-border-strong); margin-bottom:14px;">
              <div class="mono text-accent" style="font-size:0.68rem; font-weight:800; margin-bottom:3px;">WHISPER AI SPOKEN TRANSCRIPT DETECTED</div>
              <div style="font-size:0.88rem; color:var(--ink); font-style:italic;">“${esc(tel.speech_transcript)}”</div>
            </div>
          ` : ""}

          ${scenes.length ? `
            <div class="mono text-accent" style="font-size:0.70rem; font-weight:800; margin-bottom:8px;">EXACT SCENE-BY-SCENE CUT TIMELINE (${scenes.length} SHOTS INSPECTED · ${tel.real_cuts_count ?? 0} REAL CUTS)</div>
            <div class="seo-scene-grid">
              ${scenes.map((sc) => `
                <div class="seo-scene-card">
                  <img src="${base}/${sc.thumbnail}" alt="Cut ${sc.scene_index}" />
                  <div class="seo-scene-meta">
                    <div class="seo-scene-top mono">
                      <strong>CUT #${sc.scene_index}</strong>
                      <span>${esc(sc.timestamp)}</span>
                    </div>
                    <div class="seo-scene-desc">${esc(sc.visual_description)}</div>
                    <div class="seo-scene-badges mono">
                      <span>${esc(sc.transition)}</span>
                      <span>${esc(sc.camera_motion)}</span>
                      ${sc.faces_detected > 0 ? `<span>${sc.faces_detected} Face${sc.faces_detected > 1 ? "s" : ""}</span>` : ""}
                    </div>
                  </div>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </div>

        <div class="seo-out-grid">
          <div class="seo-copy-card">
            <div class="seo-copy-head mono"><span>HIGH-CTR TITLES (${data.platform === "youtube" ? "YOUTUBE SEO" : "HOOKS"})</span><button type="button" class="btn-soft btn-xs mono" id="cp-titles">Copy All Titles</button></div>
            <div class="seo-copy-body">${(data.titles || []).map((t, i) => `<div style="display:flex; justify-content:space-between; gap:8px; padding:5px 0; border-bottom:1px dashed var(--glass-border);"><span><strong>${i + 1}.</strong> ${esc(t)}</span><button type="button" class="ps-ly-mini" data-cp-one="${esc(t)}" title="Copy this title">⧉</button></div>`).join("")}</div>
          </div>

          <div class="seo-copy-card">
            <div class="seo-copy-head mono"><span>VIRAL CAPTION (${esc(data.platform.toUpperCase())})</span><button type="button" class="btn-soft btn-xs mono" id="cp-caption">Copy Caption</button></div>
            <div class="seo-copy-body">${esc(data.caption)}</div>
          </div>

          <div class="seo-copy-card">
            <div class="seo-copy-head mono"><span>FULL SEO DESCRIPTION (WITH REAL CUT TIMESTAMPS)</span><button type="button" class="btn-soft btn-xs mono" id="cp-desc">Copy Description</button></div>
            <div class="seo-copy-body">${esc(data.description)}</div>
          </div>

          <div class="seo-copy-card">
            <div class="seo-copy-head mono"><span>TRENDING RELATABLE HASHTAGS (${(data.hashtags || []).length})</span><button type="button" class="btn-soft btn-xs mono" id="cp-hashtags">Copy Hashtags</button></div>
            <div class="seo-tag-cloud">${(data.hashtags || []).map((h) => `<span class="seo-tag-pill">${esc(h)}</span>`).join("")}</div>
            <div class="seo-copy-head mono" style="margin-top:10px;"><span>YOUTUBE SEO SEARCH TAGS (COMMA-SEPARATED)</span><button type="button" class="btn-soft btn-xs mono" id="cp-seotags">Copy Tags</button></div>
            <div class="seo-copy-body mono" style="font-size:0.76rem;">${esc(seoTagsCsv)}</div>
          </div>
        </div>
        <div style="margin-top:14px; display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn-cobalt btn-sm" id="btn-seo-regen-bottom">↻ Regenerate Fresh Titles, Caption &amp; Tags</button>
          <button type="button" class="btn-soft btn-sm" id="btn-seo-open-ai">✦ Open &amp; Customize IG / YT / FB SEO in Free AI Assistant →</button>
        </div>
      `;
      $("#cp-titles").addEventListener("click", () => copyText(titlesTxt, "Titles Copied!"));
      $("#cp-caption").addEventListener("click", () => copyText(`${data.caption}\n\n${allTagsStr}`, "Caption + Hashtags Copied!"));
      $("#cp-desc").addEventListener("click", () => copyText(data.description, "Full SEO Description Copied!"));
      $("#cp-hashtags").addEventListener("click", () => copyText(allTagsStr, "Trending Hashtags Copied!"));
      $("#cp-seotags").addEventListener("click", () => copyText(seoTagsCsv, "YouTube SEO Tags Copied!"));
      resultBox.querySelectorAll("[data-cp-one]").forEach((b) => b.addEventListener("click", () => copyText(b.dataset.cpOne, "Title Copied!")));
      $("#btn-seo-regen-bottom").addEventListener("click", () => { seoRegenSeed++; executeActiveTool(tool); });
      $("#btn-seo-open-ai")?.addEventListener("click", async () => {
        const btn = $("#btn-seo-open-ai");
        if (btn) { btn.disabled = true; btn.textContent = "Opening in Free AI Assistant..."; }
        try {
          const r = await fetch("/api/v1/ai/from-social-seo", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ seo_data: data }),
          });
          const res = await r.json();
          if (!r.ok) throw new Error(res.detail || "Failed to send to AI Assistant");
          window.__eaPendingAiConvId = res.conversation_id;
          if (window.EA_SELECT_TOOL) window.EA_SELECT_TOOL("free_ai_assistant");
        } catch (err) {
          toast(err.message || "Could not open Free AI Assistant");
          if (btn) { btn.disabled = false; btn.textContent = "✦ Open & Customize IG / YT / FB SEO in Free AI Assistant →"; }
        }
      });
      return;
    }

    // ── THUMBNAIL HERO FRAMES EXTRACTED INTO PHOTOSHOP STUDIO ───────────────
    if (tool.id === "thumbnail") {
      if (window.EA_MOUNT_THUMB_STUDIO) {
        window.EA_MOUNT_THUMB_STUDIO($("#ps-studio-host"), { initialFrames: data.candidates || [], fileBase: base });
      }
      return;
    }

    // ── IMAGE OUTPUTS (AI ENHANCE IMAGE / EFFECTS VAULT IMAGE / REMOVE BG) ──
    if ((tool.id === "enhance" || tool.id === "effects_vault") && data.kind === "image") {
      const beforeUrl = `${base}/${data.original_relpath}`;
      const afterUrl = `${base}/${data.output_relpath}`;
      resultBox.innerHTML = `
        <div class="mono text-emerald" style="font-size:0.78rem; font-weight:700; margin-bottom:10px;">✓ PROCESSED IMAGE · DRAG SLIDER TO COMPARE BEFORE / AFTER</div>
        <div class="compare-wrap"><img src="${beforeUrl}" alt="Before" /><div class="compare-after-clip" id="cmp-clip" style="clip-path: inset(0 0 0 50%);"><img src="${afterUrl}" alt="After" /></div></div>
        <input type="range" class="compare-slider-input" id="cmp-range" min="0" max="100" value="50" />
        <div style="margin-top:12px;"><a class="btn-ink btn-sm" href="${mkHref(afterUrl, mkDl("(Enhanced)", "png"))}" download="${esc(mkDl("(Enhanced)", "png"))}">↓ Download HD PNG</a></div>
        ${buildChainNextHTML(afterUrl, "image", tool)}`;
      $("#cmp-range").addEventListener("input", (e) => { $("#cmp-clip").style.clipPath = `inset(0 0 0 ${100 - Number(e.target.value)}%)`; });
      wireChainNextHandlers(afterUrl, "image", tool);
      return;
    }

    if (tool.id === "remove_bg" && data.kind === "passport") {
      const singleUrl = `${base}/${data.single_relpath}`;
      const sheetUrl = `${base}/${data.sheet_relpath}`;
      resultBox.innerHTML = `
        <div class="mono text-emerald" style="font-size:0.78rem; font-weight:700; margin-bottom:8px;">
          ✓ ${esc(data.preset_label)} · ${esc(data.dimensions_px)} (${data.dpi} DPI) · ${esc(data.engine)} · ${esc(data.detection_note)}
        </div>
        <div class="pp-result-cards">
          <div class="pp-res-card">
            <strong class="mono" style="font-size:0.74rem;">SINGLE PASSPORT PHOTO (${esc(data.dimensions_mm)})</strong>
            <img src="${singleUrl}" alt="Passport Photo" />
            <a class="btn-ink btn-sm" href="${mkHref(singleUrl, mkDl("(Passport Photo)", "png"))}" download="${esc(mkDl("(Passport Photo)", "png"))}">↓ Download Single HD PNG</a>
          </div>
          <div class="pp-res-card">
            <strong class="mono" style="font-size:0.74rem;">PRINTABLE 4×6 IN SHEET (${data.copies_on_sheet} COPIES + CUT GUIDES)</strong>
            <img src="${sheetUrl}" alt="Printable Passport Sheet" />
            <a class="btn-cobalt btn-sm" href="${mkHref(sheetUrl, mkDl("(Passport 4x6 Sheet)", "png"))}" download="${esc(mkDl("(Passport 4x6 Sheet)", "png"))}">↓ Download 4×6 Print Sheet</a>
          </div>
        </div>
        ${buildChainNextHTML(singleUrl, "image", tool)}`;
      wireChainNextHandlers(singleUrl, "image", tool);
      return;
    }

    if (tool.id === "remove_bg" && data.kind === "image") {
      const url = `${base}/${data.output_relpath}`;
      resultBox.innerHTML = `<div class="mono text-emerald" style="font-size:0.78rem; font-weight:700; margin-bottom:10px;">✓ ${esc(data.engine.toUpperCase())} (${data.width}×${data.height})</div><div class="checkerboard-box"><img src="${url}" alt="Cutout" /></div><div style="margin-top:12px;"><a class="btn-ink btn-sm" href="${mkHref(url, mkDl("(No BG)", "png"))}" download="${esc(mkDl("(No BG)", "png"))}">↓ Download Transparent PNG</a></div>${buildChainNextHTML(url, "image", tool)}`;
      wireChainNextHandlers(url, "image", tool);
      return;
    }

    if (tool.id === "long_to_shorts") {
      const firstUrl = (data.shorts || [])[0] ? `${base}/${data.shorts[0].relpath}` : "";
      resultBox.innerHTML = `<div class="mono text-emerald" style="font-size:0.78rem; font-weight:700; margin-bottom:10px;">✓ EXTRACTED ${(data.shorts || []).length} VERTICAL 9:16 SHORTS</div><div class="tk-cards-grid">${(data.shorts || []).map((s) => `<div class="tk-mini-card"><video controls src="${base}/${s.relpath}" poster="${base}/${s.thumb_relpath}"></video><a class="btn-ink btn-xs" href="${base}/${s.relpath}" download="short_${s.index}.mp4">↓ Download Short #${s.index}</a></div>`).join("")}</div>${firstUrl ? buildChainNextHTML(firstUrl, "video", tool) : ""}`;
      if (firstUrl) wireChainNextHandlers(firstUrl, "video", tool);
      return;
    }

    if (tool.id === "match_cut") {
      const prevUrl = data.preview_relpath ? `${base}/${data.preview_relpath}` : "";
      resultBox.innerHTML = `<div class="mono text-emerald" style="font-size:0.78rem; font-weight:700; margin-bottom:10px;">✓ FOUND ${(data.matches || []).length} MATCH CUT PAIRS</div>${prevUrl ? `<video class="tk-out-video" controls src="${prevUrl}"></video>` : ""}${prevUrl ? buildChainNextHTML(prevUrl, "video", tool) : ""}`;
      if (prevUrl) wireChainNextHandlers(prevUrl, "video", tool);
      return;
    }

    if (tool.id === "downloader") {
      const vUrl = `${base}/${data.video_relpath}`, aUrl = data.audio_relpath ? `${base}/${data.audio_relpath}` : "";
      resultBox.innerHTML = `<div class="mono text-emerald" style="font-size:0.78rem; font-weight:700; margin-bottom:10px;">✓ ${esc(data.platform.toUpperCase())} · ${esc(data.title)}</div><video class="tk-out-video" controls src="${vUrl}"></video><div style="display:flex; gap:10px; margin-top:12px;"><a class="btn-ink btn-sm" href="${mkHref(vUrl, mkDl("", "mp4"))}" download="${esc(mkDl("", "mp4"))}">↓ MP4</a>${aUrl ? `<a class="btn-soft btn-sm" href="${mkHref(aUrl, mkDl("", "mp3"))}" download="${esc(mkDl("", "mp3"))}">↓ MP3</a>` : ""}</div>${buildChainNextHTML(vUrl, "video", tool)}`;
      wireChainNextHandlers(vUrl, "video", tool);
      return;
    }

    // Standard Video Output (Effects Vault Video, Auto Captions, Enhance Video, Smart Clean, etc.)
    const outUrl = `${base}/${data.output_relpath}`;
    const meta = tool.id === "effects_vault" ? `APPLIED FX: ${(data.applied || []).join(" + ")}` : "PROCESSING COMPLETE";
    resultBox.innerHTML = `
      <div class="mono text-emerald" style="font-size:0.78rem; font-weight:700; margin-bottom:10px;">✓ ${esc(meta)}</div>
      <video class="tk-out-video" controls src="${outUrl}"></video>
      <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:14px;">
        <a class="btn-ink btn-sm" href="${mkHref(outUrl, mkDl("", "mp4"))}" download="${esc(mkDl("", "mp4"))}">↓ Download Output .MP4</a>
        ${data.srt_relpath ? `<a class="btn-soft btn-sm" href="${mkHref(`${base}/${data.srt_relpath}`, mkDl("", "srt"))}" download="${esc(mkDl("", "srt"))}">↓ .SRT</a>` : ""}
        ${data.ae_jsx_relpath ? `<button type="button" class="btn-ae-launch btn-sm" id="btn-launch-ae-captions" data-run-id="${data.run_id}">⚡ Ae Open Directly in After Effects (.AEP)</button>` : ""}
        ${data.audio_relpath ? `<a class="btn-soft btn-sm" href="${mkHref(`${base}/${data.audio_relpath}`, mkDl("", "wav"))}" download="${esc(mkDl("", "wav"))}">↓ .WAV</a>` : ""}
      </div>
      ${buildChainNextHTML(outUrl, "video", tool)}`;

    $("#btn-launch-ae-captions")?.addEventListener("click", async (e) => {
      toast("LAUNCHING AFTER EFFECTS & SAVING REAL CAPTIONS .AEP...");
      const res = await fetch(`/api/v1/tools/launch-ae-captions/${e.currentTarget.dataset.runId}`, { method: "POST" });
      const resp = await res.json();
      toast(resp.launched ? "✓ AFTER EFFECTS OPENED! SAVING EDITION_ANKIT_Captions.aep" : (resp.message || "Done"));
    });
    wireChainNextHandlers(outUrl, "video", tool);
  }

  renderSidebar();
})();
