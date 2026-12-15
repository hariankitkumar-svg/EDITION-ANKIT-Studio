/**
 * EDITION ANKIT — Multi-Page Blockbuster Studio Engine.
 * Pages:
 *   #home             -> 6-World Spinning Cinema Lens Hero + Live NLE Cards + 25-Tool Scroll Unlocker
 *   #page/lab         -> Interactive Real-Time 60fps FX Shader, Color Grade & Hinglish Caption Playground
 *   #page/showcase    -> Live 10,000-Concurrency Engine Telemetry + 6-NLE Ecosystem Matrix
 *   #page/workflows   -> 1-Click Multi-Tool Creator Blueprints
 *   #page/tools       -> Searchable & Filterable All-25-Tools Dedicated Directory
 *   #tool/<id>        -> Dedicated Full-Screen Workspace Page for every single one of the 25 tools!
 * Plus: Ctrl+K Spotlight Command Palette & Live Scroll Cinema Timecode HUD!
 */
(function () {
  const WORLDS = [
    {
      id: "reel_recreate",
      num: "01",
      kicker: "THE ORIGINAL CLONING ENGINE.",
      giantTitle: "REEL CLONE",
      subName: "7-STEP REEL RECREATE",
      desc: "Paste any Instagram, YouTube, or Facebook Reel link. Auto-splits cuts, isolates vocals/music, clones pacing & exports straight to After Effects, Premiere, Resolve & CapCut.",
      bgGlow: "#D61627", bgMain: "#A30A18", bgDeep: "#52030A",
      ink: "#FFFFFF", titleColor: "#FFFFFF", dotColor: "#E11D2E",
      floats: ["7-STEP AUTO CLONE", "AE · PR · RESOLVE", "124 BPM SYNC"],
      specs: ["SMART SHOT SCORER", "KIM_VOCAL_2 STEMS", "NATIVE .AEP & .XML", "TIMELINE SRT SYNC"],
      artType: "timeline",
    },
    {
      id: "effects_vault",
      num: "02",
      kicker: "TURN UP THE CINEMA HEAT.",
      giantTitle: "INFERNO FX",
      subName: "1,078 PRO PLUGIN VAULT",
      desc: "Sapphire Glow, Boris BCC, Red Giant Magic Bullet, DaVinci ResolveFX & CapCut shaders — search, manually dial every slider, stack up to 6 FX & render live.",
      bgGlow: "#521C14", bgMain: "#2C0E0A", bgDeep: "#140604",
      ink: "#FFFFFF", titleColor: "#E8C589", dotColor: "#D97736",
      floats: ["1,078 SHADERS", "SAPPHIRE · BCC", "6-LAYER STACK"],
      specs: ["SAPPHIRE & BCC", "RED GIANT UNIVERSE", "MANUAL DSP SLIDERS", "4K VIDEO + IMAGE"],
      artType: "scopes",
    },
    {
      id: "srt_studio",
      num: "03",
      kicker: "BOLD. TIMED. UNFORGETTABLE.",
      giantTitle: "SRT PRO",
      subName: "ALL-LANGUAGE & HINGLISH SRT",
      desc: "Speak in any language — Hinglish, Hindi, English, Punjabi, Tamil, Arabic or Spanish. Choose word-by-word pop or sentence length & open native text layers directly in After Effects.",
      bgGlow: "#54322B", bgMain: "#321C18", bgDeep: "#180C0A",
      ink: "#FFFFFF", titleColor: "#F5ECE6", dotColor: "#C07A6B",
      floats: ["WHISPER NEURAL AI", "HINGLISH NATIVE", "DIRECT AE .AEP"],
      specs: ["19+ LANGUAGES", "WORD-BY-WORD POP", "EDITABLE TRANSCRIPT", ".SRT · .VTT · .AEP"],
      artType: "captions",
    },
    {
      id: "vocal_remover",
      num: "04",
      kicker: "ZERO-BLEED PURITY IN EVERY TRACK.",
      giantTitle: "FRESH",
      subName: "NEURAL VOCAL & MUSIC AI",
      desc: "Powered by the 66.7 MB UVR Kim_Vocal_2 MDX-Net neural engine. Strip vocals from any song or isolate crystal-clear dialogue from noisy videos in 320k MP3, WAV & MP4.",
      bgGlow: "#068A65", bgMain: "#035C43", bgDeep: "#013224",
      ink: "#FFFFFF", titleColor: "#D5F7E8", dotColor: "#10B981",
      floats: ["UVR KIM_VOCAL_2", "320K MP3 + WAV", "ZERO BLEED"],
      specs: ["NEURAL MDX-NET", "VOCALS-ONLY MP4", "MUSIC-ONLY MP4", "STUDIO WAV STEMS"],
      artType: "eq",
    },
    {
      id: "thumbnail",
      num: "05",
      kicker: "PHOTOSHOP POWER IN YOUR BROWSER.",
      giantTitle: "PS STUDIO",
      subName: "PRO THUMBNAIL DESIGNER",
      desc: "1,961 live Google Fonts, 8-handle Free Transform & Rotate, Crop, Freehand Lasso Cutout, Neural U2-Net AI Remove BG, 6 Brush engines, Layer Mask Eraser & 12 Blend Modes.",
      bgGlow: "#2A2438", bgMain: "#16141C", bgDeep: "#0A090D",
      ink: "#FFFFFF", titleColor: "#DCE8A8", dotColor: "#DCE8A8",
      floats: ["1,961 GOOGLE FONTS", "FREE ROTATE & CROP", "LASSO + AI CUTOUT"],
      specs: ["8-HANDLE TRANSFORM", "6 PRO BRUSHES", "LAYER MASK ERASER", ".EAPS + HD PNG/JPG"],
      artType: "layers",
    },
    {
      id: "social_seo",
      num: "06",
      kicker: "DEEP MULTIMODAL VIDEO INTELLIGENCE.",
      giantTitle: "VIRAL SEO",
      subName: "AI VISION VIDEO ANALYZER",
      desc: "Actually watches every cut with ViT-GPT2 neural vision & hears spoken dialogue with Whisper AI — then crafts exact-cut YouTube chapters, CTR titles & 25 trending IG hashtags.",
      bgGlow: "#F3EFE7", bgMain: "#EAE5DA", bgDeep: "#DDD6C8",
      ink: "#11100E", titleColor: "#C91A2B", dotColor: "#C91A2B",
      floats: ["VIT-GPT2 VISION", "EXACT CUT TIMELINE", "IG · YT · X · FB"],
      specs: ["SCENE-BY-SCENE AI", "WHISPER TRANSCRIPT", "REAL CUT CHAPTERS", "25 VIRAL HASHTAGS"],
      artType: "curve",
    },
  ];

  let activeWorldIdx = 0;
  let spinAngle = 0;

  function applyHeroWorld(idx, animateSpin = true) {
    activeWorldIdx = (idx + WORLDS.length) % WORLDS.length;
    const w = WORLDS[activeWorldIdx];
    const stage = document.getElementById("hero-world-stage");
    if (!stage) return;

    stage.style.setProperty("--world-bg-glow", w.bgGlow);
    stage.style.setProperty("--world-bg-main", w.bgMain);
    stage.style.setProperty("--world-bg-deep", w.bgDeep);
    stage.style.setProperty("--world-ink", w.ink);
    stage.style.setProperty("--world-title", w.titleColor);

    const titleEl = document.getElementById("hero-giant-title");
    if (titleEl) {
      titleEl.classList.add("switching");
      setTimeout(() => {
        titleEl.textContent = w.giantTitle;
        titleEl.classList.remove("switching");
      }, 150);
    }

    const kicker = document.getElementById("hero-kicker");
    if (kicker) kicker.textContent = w.kicker;
    const idxEl = document.getElementById("hero-idx-big");
    if (idxEl) idxEl.textContent = w.num;
    const subEl = document.getElementById("hero-sub-name");
    if (subEl) subEl.textContent = w.subName;
    const descEl = document.getElementById("hero-desc");
    if (descEl) descEl.textContent = w.desc;

    const orb = document.getElementById("hero-centerpiece-orb");
    const disc = document.getElementById("hero-centerpiece-disc");
    if (animateSpin) spinAngle += 60;
    if (orb) orb.style.transform = `translateX(-50%) rotate(${spinAngle}deg)`;
    if (disc) {
      disc.style.setProperty("--lens-coat-1", w.dotColor);
      disc.style.setProperty("--lens-coat-2", w.bgDeep);
    }

    w.floats.forEach((txt, i) => {
      const el = document.getElementById(`hfc-${i + 1}`);
      if (el) el.textContent = txt;
    });

    const specsEl = document.getElementById("hero-specs-list");
    if (specsEl) specsEl.innerHTML = w.specs.map((s) => `<li>${s}</li>`).join("");

    document.querySelectorAll(".hw-dot").forEach((d, i) => d.classList.toggle("active", i === activeWorldIdx));

    const launchBtn = document.getElementById("btn-hero-launch-tool");
    if (launchBtn) {
      launchBtn.dataset.launchWorld = w.id;
      launchBtn.style.background = w.ink === "#11100E" ? "#11100E" : "#FFFFFF";
      launchBtn.style.color = w.ink === "#11100E" ? "#FFFFFF" : "#0A0A0B";
    }

    if (window.ANKIT_STAGE && window.ANKIT_STAGE.setPalette) {
      window.ANKIT_STAGE.setPalette(w.dotColor, w.ink);
    }
  }

  // Live Animated Software Micro-Art inside Split World Cards (ZERO AI Photos!)
  function buildCardMicroArt(type, accent) {
    if (type === "eq") {
      return `<div class="swc-live-art" style="color:${accent};"><div class="swc-bars">${"<i></i>".repeat(14)}</div></div>`;
    }
    if (type === "timeline") {
      return `
        <div class="swc-live-art mono" style="font-size:0.64rem;">
          <div style="display:flex;gap:4px;height:14px;margin-bottom:5px;">
            <span style="flex:2;border-radius:4px;background:${accent};opacity:0.85;"></span>
            <span style="flex:1.4;border-radius:4px;background:currentColor;opacity:0.25;"></span>
            <span style="flex:2.2;border-radius:4px;background:${accent};opacity:0.55;"></span>
          </div>
          <div style="display:flex;justify-content:space-between;opacity:0.7;"><span>CUT 01..08</span><span>AE .AEP READY</span></div>
        </div>`;
    }
    if (type === "captions") {
      return `
        <div class="swc-live-art mono" style="font-size:0.72rem;display:flex;justify-content:space-between;align-items:center;">
          <span style="font-weight:700;color:${accent};">“TOH FINALLY GUYS”</span>
          <span style="opacity:0.65;">00:01,240</span>
        </div>`;
    }
    if (type === "layers") {
      return `
        <div class="swc-live-art mono" style="font-size:0.65rem;display:flex;justify-content:space-between;align-items:center;">
          <span>LAYERS: 4 · 1,961 FONTS</span>
          <span style="padding:2px 7px;border-radius:6px;border:1px dashed ${accent};color:${accent};">ROT 12°</span>
        </div>`;
    }
    if (type === "scopes") {
      return `
        <div class="swc-live-art mono" style="font-size:0.66rem;display:flex;gap:8px;align-items:center;">
          <span style="width:18px;height:18px;border-radius:50%;background:radial-gradient(circle,${accent},transparent);border:1px solid ${accent};"></span>
          <span>S_GLOW · HALATION · 33³ LUT</span>
        </div>`;
    }
    return `
      <div class="swc-live-art mono" style="font-size:0.66rem;display:flex;justify-content:space-between;">
        <span>HOOK SCORE: 94/100</span>
        <span style="color:${accent};font-weight:700;">15 CUTS FOUND</span>
      </div>`;
  }

  function renderSplitWorldCards() {
    const grid = document.getElementById("split-cards-grid");
    if (!grid) return;
    const cardStyles = [
      { bg: "#F1EEE7", ink: "#11100E", accent: "#C91A2B" },
      { bg: "#151218", ink: "#FFFFFF", accent: "#E8C589" },
      { bg: "#045C43", ink: "#FFFFFF", accent: "#D5F7E8" },
      { bg: "#311612", ink: "#FFFFFF", accent: "#F2C185" },
      { bg: "#9B0B19", ink: "#FFFFFF", accent: "#FFFFFF" },
      { bg: "#1B1A22", ink: "#FFFFFF", accent: "#DCE8A8" },
    ];
    grid.innerHTML = WORLDS.map((w, i) => {
      const st = cardStyles[i % cardStyles.length];
      return `
        <article class="split-world-card" data-scroll-reveal="1" data-open-page="${w.id}" style="background:${st.bg}; color:${st.ink};">
          <div>
            <div class="swc-top"><span>( ${w.num} )</span><span>${w.specs[0]}</span></div>
            <h3 class="swc-title" style="color:${st.accent};">${w.giantTitle}</h3>
            <p class="swc-desc">${w.desc}</p>
            ${buildCardMicroArt(w.artType, st.accent)}
          </div>
          <button type="button" class="swc-explore-pill" style="${st.ink === "#11100E" ? "background:#11100E;color:#FFFFFF;" : ""}">OPEN ${w.giantTitle} →</button>
        </article>`;
    }).join("");

    grid.querySelectorAll("[data-open-page]").forEach((card) => {
      card.addEventListener("click", () => openToolPage(card.dataset.openPage));
    });
  }

  function renderToolCardHTML(t) {
    return `
      <button type="button" class="unlock-tool-card" data-open-page="${t.id}">
        <div class="utc-top">
          <span class="utc-ico">${t.icon || "✦"}</span>
          ${t.badge ? `<span class="utc-badge">${t.badge}</span>` : `<span class="utc-badge" style="background:#EFECE6;color:#11100E;">PRO</span>`}
        </div>
        <strong>${t.name}</strong>
        <small>${t.sub}</small>
        <span class="utc-open">OPEN DEDICATED PAGE →</span>
      </button>`;
  }

  function renderAll25UnlockGrid() {
    const host = document.getElementById("unlock-all-tools-host");
    const tools = Array.isArray(window.EA_TOOLS_LIST) ? window.EA_TOOLS_LIST : [];
    if (!tools.length) return;

    const groups = [];
    const map = {};
    tools.forEach((t) => {
      if (!map[t.group]) { map[t.group] = []; groups.push(t.group); }
      map[t.group].push(t);
    });

    if (host) {
      host.innerHTML = groups.map((g, gi) => `
        <div class="unlock-group-block" data-scroll-reveal="1" data-step-idx="${gi}">
          <div class="ugb-head">
            <span class="ugb-title">0${gi + 1} // ${g}</span>
            <span class="ugb-count">${map[g].length} DEDICATED STUDIO PAGES</span>
          </div>
          <div class="unlock-tools-grid">${map[g].map(renderToolCardHTML).join("")}</div>
        </div>
      `).join("");
      host.querySelectorAll("[data-open-page]").forEach((btn) => btn.addEventListener("click", () => openToolPage(btn.dataset.openPage)));
    }

    // Dedicated Tool Switcher Dropdown
    const sel = document.getElementById("dtp-tool-switcher");
    if (sel) {
      sel.innerHTML = groups.map((g) => `<optgroup label="${g}">${map[g].map((t) => `<option value="${t.id}">${t.name}</option>`).join("")}</optgroup>`).join("");
      sel.addEventListener("change", () => openToolPage(sel.value));
    }

    // Dedicated All-25 Directory Page (#page/tools)
    renderDirectoryPage(tools, groups);
  }

  function renderDirectoryPage(tools, groups) {
    const pillsEl = document.getElementById("dir-cat-pills");
    const gridEl = document.getElementById("dir-tools-grid");
    const searchEl = document.getElementById("dir-search-input");
    if (!pillsEl || !gridEl) return;

    let activeCat = "ALL";
    const cats = ["ALL", ...groups];

    function drawDir() {
      const q = (searchEl?.value || "").trim().toLowerCase();
      const filtered = tools.filter((t) => {
        if (activeCat !== "ALL" && t.group !== activeCat) return false;
        if (q && !(t.name.toLowerCase().includes(q) || t.sub.toLowerCase().includes(q) || t.group.toLowerCase().includes(q))) return false;
        return true;
      });
      gridEl.innerHTML = filtered.map(renderToolCardHTML).join("");
      gridEl.querySelectorAll("[data-open-page]").forEach((b) => b.addEventListener("click", () => openToolPage(b.dataset.openPage)));
    }

    pillsEl.innerHTML = cats.map((c) => `<button type="button" class="dir-cat-pill ${c === "ALL" ? "active" : ""}" data-dcat="${c}">${c}</button>`).join("");
    pillsEl.querySelectorAll("[data-dcat]").forEach((b) => {
      b.addEventListener("click", () => {
        activeCat = b.dataset.dcat;
        pillsEl.querySelectorAll("[data-dcat]").forEach((x) => x.classList.toggle("active", x === b));
        drawDir();
      });
    });
    searchEl?.addEventListener("input", drawDir);
    drawDir();
  }

  // ==================== INTERACTIVE 60FPS LIVE LAB PLAYGROUND (#page/lab) ====================
  function initLiveLabPlayground() {
    const cv = document.getElementById("live-lab-canvas");
    if (!cv) return;
    const ctx = cv.getContext("2d");
    const state = { glow: 0.65, chroma: 0.45, grain: 0.25, speed: 1.0, hue: 350, title: "EDITION ANKIT" };

    document.getElementById("lab-glow")?.addEventListener("input", (e) => { state.glow = Number(e.target.value); });
    document.getElementById("lab-chroma")?.addEventListener("input", (e) => { state.chroma = Number(e.target.value); });
    document.getElementById("lab-grain")?.addEventListener("input", (e) => { state.grain = Number(e.target.value); });
    document.getElementById("lab-hue")?.addEventListener("input", (e) => { state.hue = Number(e.target.value); });
    document.getElementById("lab-title-in")?.addEventListener("input", (e) => { state.title = e.target.value || "EDITION ANKIT"; });

    document.querySelectorAll("[data-lab-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-lab-preset]").forEach((x) => x.classList.remove("active"));
        btn.classList.add("active");
        const p = btn.dataset.labPreset;
        if (p === "crimson") { state.hue = 352; state.glow = 0.85; state.chroma = 0.55; }
        else if (p === "emerald") { state.hue = 156; state.glow = 0.72; state.chroma = 0.35; }
        else if (p === "gold") { state.hue = 38; state.glow = 0.90; state.chroma = 0.25; }
        else if (p === "cyber") { state.hue = 268; state.glow = 1.0; state.chroma = 0.90; }
      });
    });

    function drawLab(ts) {
      requestAnimationFrame(drawLab);
      if (!document.getElementById("page-lab")?.classList.contains("active-page")) return;
      const t = ts * 0.001 * state.speed;
      const W = (cv.width = cv.clientWidth || 720);
      const H = (cv.height = cv.clientHeight || 420);

      // Animated cinematic shader backdrop
      const grad = ctx.createRadialGradient(W * 0.5 + Math.sin(t) * 80, H * 0.5 + Math.cos(t * 0.8) * 50, 20, W * 0.5, H * 0.5, W * 0.75);
      grad.addColorStop(0, `hsla(${state.hue}, 82%, 44%, ${0.35 + state.glow * 0.45})`);
      grad.addColorStop(0.55, `hsla(${(state.hue + 28) % 360}, 45%, 14%, 0.92)`);
      grad.addColorStop(1, "#070709");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Reactive 36-bar cinema spectrum
      const bars = 36;
      const bw = (W - 80) / bars;
      for (let i = 0; i < bars; i++) {
        const amp = (0.25 + 0.75 * Math.abs(Math.sin(t * 2.4 + i * 0.34))) * (H * 0.28);
        ctx.fillStyle = `hsla(${state.hue}, 85%, 64%, 0.34)`;
        ctx.fillRect(40 + i * bw, H - 36 - amp, bw - 4, amp);
      }

      // Live Chromatic Aberration + 3D Poster Text
      const txt = state.title.toUpperCase();
      ctx.font = `900 ${Math.min(92, Math.max(40, W * 0.105))}px 'Anton', Impact, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const shift = state.chroma * 10;
      ctx.fillStyle = "rgba(255, 30, 80, 0.75)";
      ctx.fillText(txt, W * 0.5 - shift, H * 0.46);
      ctx.fillStyle = "rgba(30, 220, 255, 0.75)";
      ctx.fillText(txt, W * 0.5 + shift, H * 0.46);
      ctx.shadowColor = `hsla(${state.hue}, 95%, 60%, ${state.glow})`;
      ctx.shadowBlur = 32 * state.glow;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(txt, W * 0.5, H * 0.46);
      ctx.shadowBlur = 0;

      // Subtle film grain overlay
      if (state.grain > 0.05) {
        ctx.fillStyle = `rgba(255,255,255,${(state.grain * 0.14).toFixed(3)})`;
        for (let g = 0; g < Math.floor(state.grain * 240); g++) {
          ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
        }
      }
    }
    requestAnimationFrame(drawLab);
  }

  // ==================== LIVE ENGINE TELEMETRY ON SHOWCASE PAGE (#page/showcase) ====================
  async function loadShowcaseTelemetry() {
    try {
      const [h, fx] = await Promise.all([
        fetch("/api/v1/health").then((r) => r.json()),
        fetch("/api/v1/tools/effects-catalog?limit=1").then((r) => r.json()),
      ]);
      const fxEl = document.getElementById("tel-fx-count");
      if (fxEl && fx.total_catalog) fxEl.textContent = fx.total_catalog.toLocaleString();
      const stEl = document.getElementById("tel-engine-status");
      if (stEl) stEl.textContent = (h.status || "OK").toUpperCase();
    } catch (_e) {}
  }

  // ==================== CTRL+K SPOTLIGHT COMMAND PALETTE ====================
  function initCommandPalette() {
    const bd = document.getElementById("cmdk-backdrop");
    const inp = document.getElementById("cmdk-input");
    const list = document.getElementById("cmdk-list");
    if (!bd || !inp || !list) return;

    function getItems() {
      const pages = [
        { label: "Home — 6 Studio Worlds", sub: "PAGE · #home", action: () => openPage("home") },
        { label: "Live FX & Caption Lab", sub: "PAGE · Interactive 60fps Playground", action: () => openPage("lab") },
        { label: "Showcase & Live Engine Telemetry", sub: "PAGE · Benchmarks & NLE Matrix", action: () => openPage("showcase") },
        { label: "Creator Workflows & Blueprints", sub: "PAGE · 1-Click Multi-Tool Recipes", action: () => openPage("workflows") },
        { label: "All 25 Tools Directory", sub: "PAGE · Search & Filter Everything", action: () => openPage("tools") },
      ];
      const tools = (window.EA_TOOLS_LIST || []).map((t) => ({
        label: t.name,
        sub: `TOOL · ${t.group}`,
        action: () => openToolPage(t.id),
      }));
      return [...pages, ...tools];
    }

    function renderList() {
      const q = inp.value.trim().toLowerCase();
      const items = getItems().filter((it) => !q || it.label.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q)).slice(0, 14);
      list.innerHTML = items.map((it, i) => `<button type="button" class="cmdk-item" data-ci="${i}"><strong>${it.label}</strong><small>${it.sub}</small></button>`).join("");
      list.querySelectorAll("[data-ci]").forEach((b) => {
        b.addEventListener("click", () => {
          closeCmdk();
          items[Number(b.dataset.ci)]?.action();
        });
      });
    }

    function openCmdk() {
      bd.classList.remove("hidden");
      inp.value = "";
      renderList();
      setTimeout(() => inp.focus(), 20);
    }
    function closeCmdk() { bd.classList.add("hidden"); }

    inp.addEventListener("input", renderList);
    bd.addEventListener("click", (e) => { if (e.target === bd) closeCmdk(); });
    document.getElementById("btn-open-cmdk")?.addEventListener("click", openCmdk);
    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); bd.classList.contains("hidden") ? openCmdk() : closeCmdk(); }
      if (e.key === "Escape" && !bd.classList.contains("hidden")) closeCmdk();
    });
  }

  // ==================== MULTI-PAGE ROUTER (#home, #page/*, #tool/*) ====================
  function showOnlyPage(domId) {
    document.querySelectorAll(".ea-page-view").forEach((el) => el.classList.toggle("active-page", el.id === domId));
  }

  function openPage(pageName = "home", pushHash = true) {
    const p = pageName || "home";
    const map = {
      home: "home-worlds-experience",
      lab: "page-lab",
      showcase: "page-showcase",
      workflows: "page-workflows",
      tools: "page-tools",
    };
    const targetId = map[p] || "home-worlds-experience";
    showOnlyPage(targetId);

    const targetHash = p === "home" ? "#home" : `#page/${p}`;
    if (pushHash && window.location.hash !== targetHash) history.pushState(null, "", targetHash);

    document.querySelectorAll(".wnav-link").forEach((l) => l.classList.toggle("active", l.dataset.navPage === p));
    window.scrollTo({ top: 0, behavior: "instant" });

    if (p === "showcase") loadShowcaseTelemetry();
    if (p === "home") applyHeroWorld(activeWorldIdx, false);
    else if (window.ANKIT_STAGE) {
      const isLight = p === "workflows" || p === "tools";
      window.ANKIT_STAGE.setPalette("#E11D2E", isLight ? "#11100E" : "#FFFFFF");
    }
  }

  function openToolPage(toolId, pushHash = true) {
    const id = toolId || "reel_recreate";
    showOnlyPage("dedicated-tool-page");
    if (pushHash && window.location.hash !== `#tool/${id}`) history.pushState(null, "", `#tool/${id}`);

    const sel = document.getElementById("dtp-tool-switcher");
    if (sel) sel.value = id;
    document.querySelectorAll(".wnav-link").forEach((l) => l.classList.toggle("active", l.dataset.openTool === id));

    if (window.EA_SELECT_TOOL_DIRECT) window.EA_SELECT_TOOL_DIRECT(id);
    if (window.ANKIT_STAGE) window.ANKIT_STAGE.setPalette("#E11D2E", "#11100E");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function initScrollAndTimecode() {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("revealed");
            const sIdx = en.target.dataset.stepIdx;
            if (sIdx !== undefined) {
              const n = Number(sIdx);
              document.querySelectorAll(".eu-step-bar").forEach((b, i) => b.classList.toggle("active", i <= n));
            }
          }
        });
      },
      { threshold: 0.10, rootMargin: "0px 0px -30px 0px" }
    );
    document.querySelectorAll("[data-scroll-reveal]").forEach((el) => io.observe(el));

    const stretchFill = document.getElementById("cravings-stretch-fill");
    const playhead = document.getElementById("live-nle-playhead");
    const tcEl = document.getElementById("scroll-tc-val");

    window.addEventListener("scroll", () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const frac = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      const totalFrames = Math.round(frac * 60 * 30); // 60s @ 30fps
      const sec = Math.floor(totalFrames / 30);
      const fr = totalFrames % 30;
      if (tcEl) tcEl.textContent = `00:${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}:${String(fr).padStart(2, "0")}`;

      const secEl = document.getElementById("cravings-section");
      if (secEl && document.getElementById("home-worlds-experience")?.classList.contains("active-page")) {
        const r = secEl.getBoundingClientRect();
        const prog = Math.max(0, Math.min(1, (window.innerHeight - r.top) / (window.innerHeight + r.height)));
        if (stretchFill) stretchFill.style.width = `${Math.round(15 + prog * 85)}%`;
        if (playhead) playhead.style.left = `${Math.round(12 + prog * 78)}%`;
      }
    }, { passive: true });
  }

  function initWorlds() {
    const dotsBox = document.getElementById("hero-world-dots");
    if (dotsBox) {
      dotsBox.innerHTML = WORLDS.map((w, i) => `
        <button type="button" class="hw-dot ${i === 0 ? "active" : ""}" data-world-idx="${i}" title="${w.num} · ${w.subName}" style="background:${w.dotColor};"></button>
      `).join("");
      dotsBox.querySelectorAll(".hw-dot").forEach((b) => b.addEventListener("click", () => applyHeroWorld(Number(b.dataset.worldIdx), true)));
    }

    document.getElementById("btn-hero-prev")?.addEventListener("click", () => applyHeroWorld(activeWorldIdx - 1, true));
    document.getElementById("btn-hero-next")?.addEventListener("click", () => applyHeroWorld(activeWorldIdx + 1, true));
    document.getElementById("hero-centerpiece-orb")?.addEventListener("click", () => applyHeroWorld(activeWorldIdx + 1, true));
    document.getElementById("btn-hero-launch-tool")?.addEventListener("click", () => openToolPage(WORLDS[activeWorldIdx].id));

    document.getElementById("wnav-brand-home")?.addEventListener("click", () => openPage("home", true));
    document.getElementById("btn-dtp-back-home")?.addEventListener("click", () => openPage("home", true));
    document.querySelectorAll("[data-nav-page]").forEach((b) => b.addEventListener("click", () => openPage(b.dataset.navPage, true)));
    document.querySelectorAll("[data-open-tool]").forEach((b) => b.addEventListener("click", () => openToolPage(b.dataset.openTool, true)));

    // Free AI Button -> Opens the full dedicated Free AI Assistant module directly!
    const aiDrawer = document.getElementById("right-assistant");
    const aiBackdrop = document.getElementById("ai-drawer-backdrop");
    function toggleAiDrawer(forceOpen) {
      if (forceOpen === false) {
        aiDrawer?.classList.remove("open");
        aiBackdrop?.classList.add("hidden");
        return;
      }
      aiDrawer?.classList.remove("open");
      aiBackdrop?.classList.add("hidden");
      openToolPage("free_ai_assistant", true);
    }
    document.getElementById("btn-toggle-chat")?.addEventListener("click", () => toggleAiDrawer(true));
    document.getElementById("btn-close-ai-drawer")?.addEventListener("click", () => toggleAiDrawer(false));
    aiBackdrop?.addEventListener("click", () => toggleAiDrawer(false));

    renderSplitWorldCards();
    renderAll25UnlockGrid();
    applyHeroWorld(0, false);
    initScrollAndTimecode();
    initLiveLabPlayground();
    initCommandPalette();

    function syncFromHash() {
      const h = window.location.hash || "";
      if (h.startsWith("#tool/")) openToolPage(h.slice(6), false);
      else if (h.startsWith("#page/")) openPage(h.slice(6), false);
      else openPage("home", false);
    }
    window.addEventListener("hashchange", syncFromHash);
    syncFromHash();
  }

  window.EA_WORLDS = { openHomePage: (p) => openPage("home", p), openPage, openToolPage, applyHeroWorld };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(initWorlds, 20));
  else setTimeout(initWorlds, 20);
})();
