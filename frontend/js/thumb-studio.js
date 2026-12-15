/**
 * EDITION ANKIT PS PRO — Photoshop-Grade Multi-Layer Thumbnail & Graphic Design Studio.
 * Full Interactive Toolset:
 *  [V] Move & Free Transform (8-handle Resize Box + Top Rotation Handle + Smart Center Snap Guides)
 *  [C] Interactive Canvas & Layer Crop Tool (Rule-of-Thirds Marquee)
 *  [X] Freehand Lasso Cutout (Keep Inside / Delete Inside) + 1-Click Neural U2-Net AI Remove BG
 *  [T] Pro Typography Engine with 1,961 REAL Live Google Fonts (Searchable + Category Filter +
 *      Dynamic Font Loader + Arc Warp + Gradient Fill + Multi-Stroke + 3D Extrude + Drop Shadow)
 *  [U] Full Vector Shapes (Rect, Rounded, Circle, Triangle, Star, Hexagon, Line, Viral Arrow,
 *      Speech Bubble, Badge Pill, Radial Light Glow) with Gradient Fill & Border Stroke
 *  [B] 6-Engine Pro Brush Studio (Hard, Airbrush, Neon Glow, Spray, Calligraphy, Highlighter)
 *  [E] Real Pixel-Mask Eraser (Erases both Paint Layers AND cuts/masks any Image Layer directly!)
 *  [G] Background & Gradient Studio (Solid, Linear Angle, Radial, Transparent Checkerboard)
 *  [I] Eyedropper Pixel Color Sampler
 *  + Layers Stack (12 Blend Modes, Opacity, Visibility, Lock, Duplicate, Reorder)
 *  + Per-Layer Photoshop Filters (Brightness, Contrast, Saturation, Hue, Blur, Sepia, Sticker Outline)
 *  + Canvas Resizer (Custom WxH + Presets), Undo/Redo (Ctrl+Z / Ctrl+Y), PNG/JPG/WebP & .EAPS Save/Load!
 */
(function () {
  const loadedFontFamilies = new Set(["Syne", "Space Grotesk", "Inter", "JetBrains Mono"]);

  function ensureGoogleFont(family) {
    if (!family || loadedFontFamilies.has(family)) return Promise.resolve();
    loadedFontFamilies.add(family);
    const id = "ea-gfont-" + family.replace(/[^a-z0-9]/gi, "_");
    if (!document.getElementById(id)) {
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:ital,wght@0,400;0,700;0,900;1,700&display=swap`;
      document.head.appendChild(link);
    }
    if (document.fonts && document.fonts.load) {
      return document.fonts.load(`700 42px "${family}"`).catch(() => {});
    }
    return Promise.resolve();
  }

  function getFontsCatalog() {
    if (Array.isArray(window.EA_GOOGLE_FONTS) && window.EA_GOOGLE_FONTS.length > 50) {
      return window.EA_GOOGLE_FONTS;
    }
    return [
      ["Bebas Neue", "Display"], ["Anton", "Display"], ["Oswald", "Sans"], ["Montserrat", "Sans"],
      ["Poppins", "Sans"], ["Syne", "Display"], ["Bangers", "Display"], ["Playfair Display", "Serif"],
      ["Cinzel", "Serif"], ["Space Grotesk", "Sans"], ["Inter", "Sans"], ["Righteous", "Display"],
      ["Pacifico", "Script"], ["Caveat", "Script"], ["JetBrains Mono", "Mono"],
    ];
  }

  const BLEND_MODES = [
    ["source-over", "Normal"], ["multiply", "Multiply"], ["screen", "Screen"],
    ["overlay", "Overlay"], ["darken", "Darken"], ["lighten", "Lighten"],
    ["color-dodge", "Color Dodge"], ["color-burn", "Color Burn"], ["hard-light", "Hard Light"],
    ["soft-light", "Soft Light"], ["difference", "Difference"], ["luminosity", "Luminosity"],
  ];

  const SHAPE_TYPES = [
    ["rect", "Rectangle"], ["rounded", "Rounded Rect"], ["circle", "Circle / Ellipse"],
    ["triangle", "Triangle"], ["star", "5-Point Star"], ["hexagon", "Hexagon"],
    ["arrow", "Viral Arrow"], ["line", "Line"], ["bubble", "Speech Bubble"],
    ["badge", "Badge Pill"], ["glow_orb", "Light Glow"],
  ];

  const BRUSH_TYPES = [
    ["hard", "Hard Round"], ["soft", "Soft Airbrush"], ["neon", "Neon Glow"],
    ["spray", "Spray Splatter"], ["calligraphy", "Calligraphy"], ["marker", "Highlighter"],
  ];

  window.EA_MOUNT_THUMB_STUDIO = function mountPhotoshopStudio(container, { initialFrames = [], fileBase = "" } = {}) {
    if (!container) return;

    const allFonts = getFontsCatalog();
    let idSeq = 1;

    const state = {
      width: 1280,
      height: 720,
      zoom: 1,
      tool: "move", // move | crop | lasso | text | shape | brush | eraser | gradient | eyedropper
      bgMode: "linear", // solid | linear | radial | transparent
      bgColor1: "#141417",
      bgColor2: "#2C2416",
      bgAngle: 135,
      vignette: 0.28,
      activeColor: "#D4A94A",
      brushType: "hard",
      brushSize: 18,
      brushOpacity: 1.0,
      eraserSize: 34,
      eraserSoft: 0.35,
      shapeToolType: "rounded",
      layers: [],
      selectedId: null,
      undoStack: [],
      redoStack: [],
      fontQuery: "",
      fontCat: "All",
      inspectorTab: "props", // props | fx | bg
    };

    // Interactive transient state
    let modeAction = null; // null | "move" | "resize" | "rotate" | "crop" | "lasso" | "paint" | "erase" | "shape_drag"
    let activeHandle = null;
    let dragStart = { x: 0, y: 0, lx: 0, ly: 0, lw: 0, lh: 0, scale: 1, rot: 0, startAng: 0 };
    let cropRect = null; // { x, y, w, h }
    let lassoPts = [];   // [{x,y}, ...]
    let snapGuides = { x: false, y: false };
    let lastPaintPt = null;
    let activeShapeDraft = null;

    function createOffscreenCanvas(w, h) {
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w));
      c.height = Math.max(1, Math.round(h));
      return c;
    }

    function ensurePaintLayer(selectIt = true) {
      let p = state.layers.find((l) => l.id === state.selectedId && l.type === "paint");
      if (!p) p = [...state.layers].reverse().find((l) => l.type === "paint");
      if (!p) {
        p = {
          id: `ly_${idSeq++}`,
          type: "paint",
          name: "Brush Paint Layer",
          visible: true,
          locked: false,
          x: state.width / 2,
          y: state.height / 2,
          w: state.width,
          h: state.height,
          scale: 1,
          rotation: 0,
          flipH: false,
          flipV: false,
          opacity: 1,
          blend: "source-over",
          _canvas: createOffscreenCanvas(state.width, state.height),
        };
        state.layers.push(p);
      }
      if (selectIt) state.selectedId = p.id;
      return p;
    }

    function serializeState() {
      return JSON.stringify({
        width: state.width,
        height: state.height,
        bgMode: state.bgMode,
        bgColor1: state.bgColor1,
        bgColor2: state.bgColor2,
        bgAngle: state.bgAngle,
        vignette: state.vignette,
        selectedId: state.selectedId,
        layers: state.layers.map((l) => {
          const copy = { ...l };
          delete copy._imgObj;
          if (l._canvas) {
            copy._canvasData = l._canvas.toDataURL("image/png");
            delete copy._canvas;
          }
          return copy;
        }),
      });
    }

    function pushUndo() {
      try {
        state.undoStack.push(serializeState());
        if (state.undoStack.length > 32) state.undoStack.shift();
        state.redoStack = [];
      } catch (_e) {}
    }

    function restoreSnapshot(snapStr) {
      if (!snapStr) return;
      const snap = JSON.parse(snapStr);
      state.width = snap.width || 1280;
      state.height = snap.height || 720;
      state.bgMode = snap.bgMode || "solid";
      state.bgColor1 = snap.bgColor1 || "#141417";
      state.bgColor2 = snap.bgColor2 || "#2C2416";
      state.bgAngle = snap.bgAngle ?? 135;
      state.vignette = snap.vignette ?? 0.25;
      state.selectedId = snap.selectedId || null;

      state.layers = (snap.layers || []).map((l) => {
        const ly = { ...l };
        if (ly._canvasData) {
          const c = createOffscreenCanvas(ly.w || state.width, ly.h || state.height);
          const im = new Image();
          im.onload = () => { c.getContext("2d").drawImage(im, 0, 0); drawCanvas(); };
          im.src = ly._canvasData;
          ly._canvas = c;
          delete ly._canvasData;
        } else if (ly.type === "image" && ly.src) {
          const im = new Image();
          im.crossOrigin = "anonymous";
          im.onload = () => { ly._imgObj = im; drawCanvas(); };
          im.src = ly.src;
        }
        if (ly.type === "text" && ly.fontFamily) ensureGoogleFont(ly.fontFamily).then(drawCanvas);
        return ly;
      });
      syncSizeInputs();
      renderAll();
    }

    function doUndo() {
      if (!state.undoStack.length) return;
      state.redoStack.push(serializeState());
      restoreSnapshot(state.undoStack.pop());
    }
    function doRedo() {
      if (!state.redoStack.length) return;
      state.undoStack.push(serializeState());
      restoreSnapshot(state.redoStack.pop());
    }

    function getSelected() {
      return state.layers.find((l) => l.id === state.selectedId) || null;
    }

    // Measure any layer's local unrotated width/height
    function getLayerDims(ly) {
      if (!ly) return { w: 100, h: 100 };
      if (ly.type === "image") {
        const bw = ly._canvas ? ly._canvas.width : (ly._imgObj?.width || ly.w || 300);
        const bh = ly._canvas ? ly._canvas.height : (ly._imgObj?.height || ly.h || 300);
        return { w: Math.max(20, (ly.w || bw) * (ly.scale ?? 1)), h: Math.max(20, (ly.h || bh) * (ly.scale ?? 1)) };
      }
      if (ly.type === "paint") {
        return { w: (ly.w || state.width) * (ly.scale ?? 1), h: (ly.h || state.height) * (ly.scale ?? 1) };
      }
      if (ly.type === "shape") {
        return { w: Math.max(24, (ly.w || 220) * (ly.scale ?? 1)), h: Math.max(24, (ly.h || 140) * (ly.scale ?? 1)) };
      }
      if (ly.type === "text") {
        ctx.save();
        ctx.font = `${ly.italic ? "italic " : ""}${ly.weight || 900} ${ly.fontSize || 88}px "${ly.fontFamily || "Syne"}", sans-serif`;
        const lines = (ly.uppercase ? String(ly.text || "").toUpperCase() : String(ly.text || "")).split("\n");
        let maxW = 60;
        lines.forEach((ln) => {
          const extra = Math.max(0, ln.length - 1) * (ly.letterSpacing || 0);
          maxW = Math.max(maxW, ctx.measureText(ln).width + extra);
        });
        ctx.restore();
        const lh = (ly.fontSize || 88) * (ly.lineHeight || 1.12);
        return {
          w: Math.max(60, (maxW + 32) * (ly.scale ?? 1)),
          h: Math.max(40, (lines.length * lh + 24) * (ly.scale ?? 1)),
        };
      }
      return { w: 160, h: 100 };
    }

    // Convert canvas point into layer's local unrotated coordinates
    function worldToLocal(px, py, ly) {
      const dx = px - ly.x;
      const dy = py - ly.y;
      const rad = -((ly.rotation || 0) * Math.PI) / 180;
      const cos = Math.cos(rad), sin = Math.sin(rad);
      return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
    }

    function localToWorld(lx, lyCoord, layer) {
      const rad = ((layer.rotation || 0) * Math.PI) / 180;
      const cos = Math.cos(rad), sin = Math.sin(rad);
      return {
        x: layer.x + lx * cos - lyCoord * sin,
        y: layer.y + lx * sin + lyCoord * cos,
      };
    }

    // =========================================================================
    // LAYER CREATORS
    // =========================================================================
    function addTextLayer(text = "DOUBLE CLICK TO EDIT", xFrac = 0.5, yFrac = 0.5, opts = {}) {
      pushUndo();
      const fam = opts.fontFamily || "Bebas Neue";
      ensureGoogleFont(fam).then(drawCanvas);
      const layer = {
        id: `ly_${idSeq++}`,
        type: "text",
        name: `Text: ${text.slice(0, 16)}`,
        visible: true,
        locked: false,
        text,
        x: Math.round(state.width * xFrac),
        y: Math.round(state.height * yFrac),
        fontSize: opts.fontSize || 112,
        fontFamily: fam,
        weight: opts.weight || 800,
        italic: Boolean(opts.italic),
        uppercase: opts.uppercase ?? false,
        align: opts.align || "center",
        letterSpacing: opts.letterSpacing ?? 2,
        lineHeight: opts.lineHeight ?? 1.08,
        curve: opts.curve ?? 0,
        fillMode: opts.fillMode || "solid", // solid | gradient
        color: opts.color || "#FFFFFF",
        color2: opts.color2 || "#F3D999",
        strokeColor: opts.strokeColor || "#0A0A0B",
        strokeWidth: opts.strokeWidth ?? 10,
        extrude: opts.extrude ?? 0,
        extrudeColor: opts.extrudeColor || "#0A0A0B",
        shadowColor: opts.shadowColor || "#000000",
        shadowBlur: opts.shadowBlur ?? 18,
        shadowX: opts.shadowX ?? 0,
        shadowY: opts.shadowY ?? 8,
        bgBox: Boolean(opts.bgBox),
        bgBoxColor: opts.bgBoxColor || "#B8860B",
        rotation: opts.rotation ?? 0,
        scale: 1,
        flipH: false,
        flipV: false,
        opacity: 1,
        blend: "source-over",
      };
      state.layers.push(layer);
      state.selectedId = layer.id;
      state.tool = "move";
      renderAll();
      return layer;
    }

    function addShapeLayer(shape = "rounded", opts = {}) {
      pushUndo();
      const label = (SHAPE_TYPES.find((s) => s[0] === shape) || [shape, shape])[1];
      const layer = {
        id: `ly_${idSeq++}`,
        type: "shape",
        shape,
        name: opts.name || `Shape: ${label}`,
        visible: true,
        locked: false,
        text: shape === "badge" ? (opts.text || "NEW 2026") : (opts.text || ""),
        x: opts.x ?? Math.round(state.width * 0.5),
        y: opts.y ?? Math.round(state.height * 0.5),
        w: opts.w ?? (shape === "badge" ? 300 : shape === "line" ? 360 : 260),
        h: opts.h ?? (shape === "badge" ? 68 : shape === "line" ? 16 : 200),
        fillMode: opts.fillMode || (shape === "glow_orb" ? "radial" : "solid"),
        color: opts.color || state.activeColor || "#B8860B",
        color2: opts.color2 || "#F3D999",
        strokeColor: opts.strokeColor || "#FFFFFF",
        strokeWidth: opts.strokeWidth ?? (shape === "line" || shape === "arrow" ? 12 : 0),
        radius: opts.radius ?? 22,
        textColor: opts.textColor || "#FFFFFF",
        shadowColor: "#000000",
        shadowBlur: opts.shadowBlur ?? 14,
        shadowX: 0,
        shadowY: 6,
        rotation: opts.rotation ?? 0,
        scale: 1,
        flipH: false,
        flipV: false,
        opacity: opts.opacity ?? (shape === "glow_orb" ? 0.6 : 1),
        blend: opts.blend || (shape === "glow_orb" ? "screen" : "source-over"),
      };
      state.layers.push(layer);
      state.selectedId = layer.id;
      renderAll();
      return layer;
    }

    function addImageLayer(src, name = "Image Layer", isBg = false) {
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = () => {
        pushUndo();
        if (isBg) state.layers = state.layers.filter((l) => !l.isBg);
        // Copy into mutable offscreen canvas so Eraser & Lasso Cut work pixel-accurately!
        const c = createOffscreenCanvas(im.width, im.height);
        c.getContext("2d").drawImage(im, 0, 0);

        let initW = im.width, initH = im.height;
        if (isBg) {
          const sc = Math.max(state.width / im.width, state.height / im.height);
          initW = Math.round(im.width * sc);
          initH = Math.round(im.height * sc);
        } else {
          const maxFit = Math.min((state.width * 0.72) / im.width, (state.height * 0.78) / im.height, 1);
          initW = Math.round(im.width * maxFit);
          initH = Math.round(im.height * maxFit);
        }

        const layer = {
          id: `ly_${idSeq++}`,
          type: "image",
          isBg,
          name,
          visible: true,
          locked: false,
          src,
          _imgObj: im,
          _canvas: c,
          x: Math.round(state.width * 0.5),
          y: Math.round(state.height * 0.5),
          w: initW,
          h: initH,
          scale: 1,
          rotation: 0,
          flipH: false,
          flipV: false,
          opacity: 1,
          blend: "source-over",
          brightness: 100,
          contrast: 100,
          saturation: 100,
          hue: 0,
          blur: 0,
          sepia: 0,
          grayscale: 0,
          stickerGlow: 0,
          stickerColor: "#FFFFFF",
          shadowColor: "#000000",
          shadowBlur: 0,
          shadowX: 0,
          shadowY: 10,
        };
        if (isBg) state.layers.unshift(layer);
        else state.layers.push(layer);
        state.selectedId = layer.id;
        state.tool = "move";
        renderAll();
      };
      im.src = src;
    }

    function applyTemplate(tplKey) {
      pushUndo();
      state.layers = [];
      cropRect = null;
      lassoPts = [];
      if (tplKey === "blank") {
        state.bgMode = "solid"; state.bgColor1 = "#FFFFFF"; state.vignette = 0;
        renderAll(); return;
      }
      if (tplKey === "yt_impact") {
        state.width = 1280; state.height = 720;
        state.bgMode = "linear"; state.bgColor1 = "#0E1015"; state.bgColor2 = "#2A1F0D"; state.bgAngle = 125; state.vignette = 0.35;
        addShapeLayer("glow_orb", { x: 930, y: 360, w: 540, h: 540, color: "#D4A94A", opacity: 0.55, blend: "screen" });
        addShapeLayer("badge", { x: 245, y: 112, w: 320, h: 58, text: "STUDIO BREAKDOWN", color: "#B8860B", radius: 10 });
        addTextLayer("NEXT LEVEL\nEDITING", 0.32, 0.52, { fontFamily: "Anton", fontSize: 138, color: "#FFFFFF", strokeWidth: 14, extrude: 8, extrudeColor: "#B8860B", rotation: -2, align: "left" });
        addShapeLayer("arrow", { x: 700, y: 420, w: 220, h: 120, color: "#F59E0B", rotation: -12 });
      } else if (tplKey === "editorial") {
        state.width = 1280; state.height = 720;
        state.bgMode = "linear"; state.bgColor1 = "#F7F4EE"; state.bgColor2 = "#E7E0D3"; state.bgAngle = 140; state.vignette = 0.12;
        addShapeLayer("line", { x: 640, y: 120, w: 1080, h: 3, color: "#0A0A0B", strokeWidth: 3 });
        addTextLayer("WINTER CINEMA", 0.5, 0.44, { fontFamily: "Playfair Display", fontSize: 118, weight: 700, color: "#0A0A0B", strokeWidth: 0, shadowBlur: 0, letterSpacing: 6 });
        addTextLayer("A VISUAL STUDY IN LIGHT & MOTION", 0.5, 0.62, { fontFamily: "Space Grotesk", fontSize: 28, weight: 600, color: "#6E5007", strokeWidth: 0, shadowBlur: 0, letterSpacing: 8 });
      } else if (tplKey === "podcast") {
        state.width = 1280; state.height = 720;
        state.bgMode = "linear"; state.bgColor1 = "#0A0A0B"; state.bgColor2 = "#1D2432"; state.bgAngle = 90; state.vignette = 0.4;
        addShapeLayer("rounded", { x: 340, y: 360, w: 540, h: 520, color: "#1B1E24", strokeColor: "#D4A94A", strokeWidth: 4, radius: 24 });
        addTextLayer("EP. 01", 0.27, 0.24, { fontFamily: "JetBrains Mono", fontSize: 38, color: "#D4A94A", strokeWidth: 0, shadowBlur: 0 });
        addTextLayer("THE TRUTH\nABOUT AI", 0.27, 0.52, { fontFamily: "Oswald", fontSize: 104, color: "#FFFFFF", strokeWidth: 0, lineHeight: 1.04 });
      }
      syncSizeInputs();
      renderAll();
    }

    // =========================================================================
    // MOUNT FULL PHOTOSHOP UI SHELL
    // =========================================================================
    container.innerHTML = `
      <div class="ps-pro-shell" id="ps-pro-shell" tabindex="0">
        <!-- TOP PHOTOSHOP MENU & OPTIONS BAR -->
        <div class="ps-pro-topbar">
          <div class="ps-pro-grp">
            <select id="ps-template" class="tk-select mono" title="1-Click Starter Templates">
              <option value="">Templates...</option>
              <option value="yt_impact">YouTube High-CTR</option>
              <option value="editorial">Editorial Minimal</option>
              <option value="podcast">Podcast Split</option>
              <option value="blank">Blank White</option>
            </select>
            <select id="ps-aspect" class="tk-select mono" title="Canvas Size Presets">
              <option value="1280x720">16:9 YouTube (1280×720)</option>
              <option value="1920x1080">16:9 Full HD (1920×1080)</option>
              <option value="1080x1920">9:16 Reels (1080×1920)</option>
              <option value="1080x1080">1:1 Square (1080×1080)</option>
              <option value="1500x500">3:1 Banner (1500×500)</option>
              <option value="2560x1440">2K Banner (2560×1440)</option>
            </select>
            <div class="ps-dim-pair mono">
              <input type="number" id="ps-cw" min="100" max="4096" value="1280" title="Canvas Width px" />
              <span>×</span>
              <input type="number" id="ps-ch" min="100" max="4096" value="720" title="Canvas Height px" />
              <button type="button" class="btn-soft btn-xs" id="ps-apply-size" title="Resize Canvas">Resize</button>
            </div>
          </div>

          <div class="ps-pro-grp">
            <label class="btn-soft btn-xs mono" style="cursor:pointer;" title="Add any image as a movable/croppable/erasable layer">
              <input type="file" id="ps-upload-img" accept="image/*" hidden />+ Image
            </label>
            <label class="btn-cobalt btn-xs mono" style="cursor:pointer;" title="Upload person/object -> Neural U2-Net removes background automatically!">
              <input type="file" id="ps-upload-cutout" accept="image/*" hidden />+ AI Cutout
            </label>
            <button type="button" class="btn-soft btn-xs mono" id="ps-flip-h" title="Flip Selected Horizontal">⇆ Flip H</button>
            <button type="button" class="btn-soft btn-xs mono" id="ps-flip-v" title="Flip Selected Vertical">⇅ Flip V</button>
            <button type="button" class="btn-soft btn-xs mono" id="ps-rot-90" title="Rotate +90°">↻ 90°</button>
            <button type="button" class="btn-soft btn-xs mono" id="ps-center-ly" title="Center Layer on Canvas">⌖ Center</button>
            <button type="button" class="btn-soft btn-xs mono" id="ps-dup-ly" title="Duplicate Layer (Ctrl+D)">⧉ Dup</button>
            <button type="button" class="btn-soft btn-xs mono" id="ps-undo" title="Undo (Ctrl+Z)">↶</button>
            <button type="button" class="btn-soft btn-xs mono" id="ps-redo" title="Redo (Ctrl+Y)">↷</button>
          </div>

          <div class="ps-pro-grp">
            <button type="button" class="btn-soft btn-xs mono" id="ps-save-proj" title="Save Editable Layer Project (.eaps)">Save</button>
            <label class="btn-soft btn-xs mono" style="cursor:pointer;" title="Load Saved .eaps Project">
              <input type="file" id="ps-load-proj" accept=".eaps,.json" hidden />Load
            </label>
            <button type="button" class="btn-ink btn-xs mono" id="ps-exp-png">↓ PNG</button>
            <button type="button" class="btn-soft btn-xs mono" id="ps-exp-jpg">↓ JPG</button>
            <button type="button" class="btn-soft btn-xs mono" id="ps-exp-webp">↓ WebP</button>
          </div>
        </div>

        <!-- CONTEXTUAL TOOL ACTION BAR (Crop / Lasso / Brush / Eraser / Shape quick options) -->
        <div class="ps-context-bar mono" id="ps-context-bar"></div>

        ${initialFrames.length ? `<div class="thumb-strip" id="ps-hero-strip">${initialFrames.map((c, i) => `<img src="${fileBase}/${c.relpath}" class="thumb-pick ${i === 0 ? "selected" : ""}" data-ps-frame="${fileBase}/${c.relpath}" title="Click to load Hero Frame as background" />`).join("")}</div>` : ""}

        <!-- MAIN 3-COLUMN PHOTOSHOP WORKSPACE -->
        <div class="ps-pro-workspace">
          <!-- LEFT VERTICAL TOOL RAIL -->
          <div class="ps-tool-rail" id="ps-tool-rail">
            <button type="button" class="ps-tool-btn active" data-ps-tool="move" title="Move & Free Transform (V) — Drag, Resize 8 handles, Rotate top handle">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M5 3l14 8-6.5 2L10 19.5 5 3z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
              <span>V</span>
            </button>
            <button type="button" class="ps-tool-btn" data-ps-tool="crop" title="Crop Canvas or Image Layer (C)">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M6 2v14a2 2 0 002 2h14M18 22V8a2 2 0 00-2-2H2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
              <span>C</span>
            </button>
            <button type="button" class="ps-tool-btn" data-ps-tool="lasso" title="Lasso Cutout Tool (X) — Draw around object to Cut/Extract">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><ellipse cx="12" cy="10" rx="8" ry="6" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/><path d="M9 16c0 3 3 5 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
              <span>X</span>
            </button>
            <button type="button" class="ps-tool-btn" data-ps-tool="text" title="Typography Tool (T) — 1,961 Live Google Fonts">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M4 6V4h16v2M12 4v16M9 20h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
              <span>T</span>
            </button>
            <button type="button" class="ps-tool-btn" data-ps-tool="shape" title="Shapes & Vectors (U) — Drag on canvas to draw">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="8" height="8" rx="2" stroke="currentColor" stroke-width="2"/><circle cx="16.5" cy="16.5" r="4.5" stroke="currentColor" stroke-width="2"/><path d="M16 4l4 7h-8l4-7z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>
              <span>U</span>
            </button>
            <button type="button" class="ps-tool-btn" data-ps-tool="brush" title="Pro Brush Engine (B) — 6 Brushes">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M18.5 3.5a2.1 2.1 0 013 3L11 17l-4 1 1-4L18.5 3.5z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M4 20c1.5 0 2.5-.8 3-2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
              <span>B</span>
            </button>
            <button type="button" class="ps-tool-btn" data-ps-tool="eraser" title="Layer Mask & Paint Eraser (E) — Erases Images & Brush">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M20 20H7L3 16a2 2 0 010-2.8L12.6 3.6a2 2 0 012.8 0l5.6 5.6a2 2 0 010 2.8L13 20" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
              <span>E</span>
            </button>
            <button type="button" class="ps-tool-btn" data-ps-tool="gradient" title="Background & Gradient Fill (G)">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" stroke-width="2"/><path d="M3 15l6-6 4 4 8-8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
              <span>G</span>
            </button>
            <button type="button" class="ps-tool-btn" data-ps-tool="eyedropper" title="Eyedropper Color Picker (I)">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M19 5l-3 3m0 0l-9 9-3 1 1-3 9-9m3 0l2-2a1.4 1.4 0 00-2-2l-2 2m0 0l-2-2m2 2l2 2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>
              <span>I</span>
            </button>
            <div class="ps-color-well" title="Active Foreground Color">
              <input type="color" id="ps-fg-color" value="#D4A94A" />
            </div>
          </div>

          <!-- CENTER CANVAS STAGE -->
          <div class="ps-stage-col">
            <div class="ps-canvas-viewport" id="ps-canvas-viewport">
              <canvas id="ps-canvas" width="1280" height="720"></canvas>
            </div>
            <div class="ps-statusbar mono">
              <span id="ps-status-dim">1280 × 720 px</span>
              <span id="ps-status-tool">TOOL: MOVE / TRANSFORM (V)</span>
              <span id="ps-status-hint">Drag corners to resize · Drag top circle to rotate · Double-click text to edit</span>
              <div class="ps-zoom-ctl">
                <button type="button" class="ps-ly-mini" id="ps-z-out">−</button>
                <span id="ps-z-val">100%</span>
                <button type="button" class="ps-ly-mini" id="ps-z-in">+</button>
                <button type="button" class="ps-ly-mini" id="ps-z-fit" title="Fit">⤢</button>
              </div>
            </div>
          </div>

          <!-- RIGHT PHOTOSHOP INSPECTOR DOCK -->
          <div class="ps-pro-inspector">
            <div class="ps-ins-tabs mono">
              <button type="button" class="ps-ins-tab active" data-ins-tab="props">Properties</button>
              <button type="button" class="ps-ins-tab" data-ins-tab="fx">FX &amp; Grade</button>
              <button type="button" class="ps-ins-tab" data-ins-tab="bg">Background</button>
            </div>

            <div class="ps-panel-box ps-ins-scroll" id="ps-ins-body"></div>

            <!-- ALWAYS-VISIBLE LAYERS STACK -->
            <div class="ps-panel-box">
              <div class="ps-panel-head mono">
                <span>LAYERS (<span id="ps-layer-count">0</span>)</span>
                <div style="display:flex; gap:4px;">
                  <button type="button" class="ps-ly-mini" id="ps-quick-txt" title="Add Text Layer">T+</button>
                  <button type="button" class="ps-ly-mini" id="ps-quick-shp" title="Add Shape Layer">◇+</button>
                  <button type="button" class="ps-ly-mini" id="ps-quick-pnt" title="Add Paint Layer">✎+</button>
                </div>
              </div>
              <div class="ps-blend-row mono" id="ps-blend-bar"></div>
              <div class="ps-layers-list" id="ps-layers-list"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    const cv = container.querySelector("#ps-canvas");
    const ctx = cv.getContext("2d");

    function syncSizeInputs() {
      const cw = container.querySelector("#ps-cw");
      const ch = container.querySelector("#ps-ch");
      if (cw) cw.value = state.width;
      if (ch) ch.value = state.height;
      const st = container.querySelector("#ps-status-dim");
      if (st) st.textContent = `${state.width} × ${state.height} px`;
    }

    // =========================================================================
    // CANVAS RENDERING ENGINE (WITH LIVE TRANSFORM HANDLES, CROP & LASSO)
    // =========================================================================
    function renderBackground(targetCtx, W, H, forExport = false) {
      if (state.bgMode === "transparent") {
        if (!forExport) {
          const sq = 24;
          for (let y = 0; y < H; y += sq) {
            for (let x = 0; x < W; x += sq) {
              targetCtx.fillStyle = ((x / sq + y / sq) & 1) ? "#D6D3CE" : "#F2EFEA";
              targetCtx.fillRect(x, y, sq, sq);
            }
          }
        }
        return;
      }
      if (state.bgMode === "solid") {
        targetCtx.fillStyle = state.bgColor1;
        targetCtx.fillRect(0, 0, W, H);
      } else if (state.bgMode === "radial") {
        const g = targetCtx.createRadialGradient(W * 0.5, H * 0.5, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.7);
        g.addColorStop(0, state.bgColor2);
        g.addColorStop(1, state.bgColor1);
        targetCtx.fillStyle = g;
        targetCtx.fillRect(0, 0, W, H);
      } else {
        const rad = ((state.bgAngle || 135) * Math.PI) / 180;
        const dx = Math.cos(rad) * W * 0.6;
        const dy = Math.sin(rad) * H * 0.6;
        const g = targetCtx.createLinearGradient(W * 0.5 - dx, H * 0.5 - dy, W * 0.5 + dx, H * 0.5 + dy);
        g.addColorStop(0, state.bgColor1);
        g.addColorStop(1, state.bgColor2);
        targetCtx.fillStyle = g;
        targetCtx.fillRect(0, 0, W, H);
      }
    }

    function drawTextWithSpacing(targetCtx, text, x, y, spacing, stroke, fill) {
      if (!spacing || Math.abs(spacing) < 0.2) {
        if (stroke) targetCtx.strokeText(text, x, y);
        if (fill) targetCtx.fillText(text, x, y);
        return;
      }
      const chars = Array.from(text);
      const widths = chars.map((ch) => targetCtx.measureText(ch).width);
      const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
      let cx = targetCtx.textAlign === "center" ? x - total / 2 : (targetCtx.textAlign === "right" ? x - total : x);
      const prevAlign = targetCtx.textAlign;
      targetCtx.textAlign = "left";
      for (let i = 0; i < chars.length; i++) {
        if (stroke) targetCtx.strokeText(chars[i], cx, y);
        if (fill) targetCtx.fillText(chars[i], cx, y);
        cx += widths[i] + spacing;
      }
      targetCtx.textAlign = prevAlign;
    }

    function drawCurvedLine(targetCtx, text, curveDeg, radiusBase, stroke, fill) {
      const chars = Array.from(text);
      const totalRad = (curveDeg * Math.PI) / 180;
      const step = totalRad / Math.max(1, chars.length - 1);
      const start = -totalRad / 2;
      const r = Math.max(120, radiusBase * (90 / Math.max(15, Math.abs(curveDeg))));
      const sign = curveDeg >= 0 ? 1 : -1;
      for (let i = 0; i < chars.length; i++) {
        const ang = start + step * i;
        targetCtx.save();
        targetCtx.translate(0, sign * r);
        targetCtx.rotate(ang);
        targetCtx.translate(0, -sign * r);
        if (stroke) targetCtx.strokeText(chars[i], 0, 0);
        if (fill) targetCtx.fillText(chars[i], 0, 0);
        targetCtx.restore();
      }
    }

    function drawPolygonPath(c, sides, rx, ry) {
      c.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (i * 2 * Math.PI) / sides - Math.PI / 2;
        const px = Math.cos(a) * rx, py = Math.sin(a) * ry;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
    }

    function drawStarPath(c, spikes, rx, ry) {
      c.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const rMul = i % 2 === 0 ? 1 : 0.44;
        const a = (i * Math.PI) / spikes - Math.PI / 2;
        const px = Math.cos(a) * rx * rMul, py = Math.sin(a) * ry * rMul;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
    }

    function renderLayer(targetCtx, ly) {
      if (!ly.visible) return;
      targetCtx.save();
      targetCtx.globalAlpha = ly.opacity ?? 1;
      targetCtx.globalCompositeOperation = ly.blend || "source-over";
      targetCtx.translate(ly.x, ly.y);
      targetCtx.rotate(((ly.rotation || 0) * Math.PI) / 180);
      targetCtx.scale((ly.flipH ? -1 : 1) * (ly.scale ?? 1), (ly.flipV ? -1 : 1) * (ly.scale ?? 1));

      if (ly.type === "image" && (ly._canvas || ly._imgObj)) {
        const srcEl = ly._canvas || ly._imgObj;
        const dw = ly.w || srcEl.width;
        const dh = ly.h || srcEl.height;
        const flt = [
          `brightness(${ly.brightness ?? 100}%)`,
          `contrast(${ly.contrast ?? 100}%)`,
          `saturate(${ly.saturation ?? 100}%)`,
          ly.hue ? `hue-rotate(${ly.hue}deg)` : "",
          ly.sepia ? `sepia(${ly.sepia}%)` : "",
          ly.grayscale ? `grayscale(${ly.grayscale}%)` : "",
          ly.blur ? `blur(${ly.blur}px)` : "",
        ].filter(Boolean).join(" ");
        targetCtx.filter = flt || "none";

        if (ly.stickerGlow > 0) {
          // Crisp creator cutout sticker outline glow
          targetCtx.shadowColor = ly.stickerColor || "#FFFFFF";
          targetCtx.shadowBlur = ly.stickerGlow;
          targetCtx.shadowOffsetX = 0;
          targetCtx.shadowOffsetY = 0;
          targetCtx.drawImage(srcEl, -dw / 2, -dh / 2, dw, dh);
        }
        if (ly.shadowBlur > 0) {
          targetCtx.shadowColor = ly.shadowColor || "#000000";
          targetCtx.shadowBlur = ly.shadowBlur;
          targetCtx.shadowOffsetX = ly.shadowX || 0;
          targetCtx.shadowOffsetY = ly.shadowY || 0;
        }
        targetCtx.drawImage(srcEl, -dw / 2, -dh / 2, dw, dh);
        targetCtx.filter = "none";
      } else if (ly.type === "paint" && ly._canvas) {
        targetCtx.drawImage(ly._canvas, -(ly.w || state.width) / 2, -(ly.h || state.height) / 2, ly.w || state.width, ly.h || state.height);
      } else if (ly.type === "shape") {
        const bw = ly.w || 220, bh = ly.h || 160;
        if (ly.shadowBlur > 0) {
          targetCtx.shadowColor = ly.shadowColor || "#000000";
          targetCtx.shadowBlur = ly.shadowBlur;
          targetCtx.shadowOffsetX = ly.shadowX || 0;
          targetCtx.shadowOffsetY = ly.shadowY || 0;
        }
        let fillStyle = ly.color || "#B8860B";
        if (ly.fillMode === "gradient") {
          const g = targetCtx.createLinearGradient(-bw / 2, -bh / 2, bw / 2, bh / 2);
          g.addColorStop(0, ly.color || "#B8860B");
          g.addColorStop(1, ly.color2 || "#F3D999");
          fillStyle = g;
        } else if (ly.shape === "glow_orb" || ly.fillMode === "radial") {
          const g = targetCtx.createRadialGradient(0, 0, 4, 0, 0, Math.max(bw, bh) * 0.55);
          g.addColorStop(0, ly.color || "#D4A94A");
          g.addColorStop(1, "rgba(0,0,0,0)");
          fillStyle = g;
        }
        targetCtx.fillStyle = fillStyle;
        targetCtx.strokeStyle = ly.strokeColor || "#FFFFFF";
        targetCtx.lineWidth = ly.strokeWidth || 0;

        if (ly.shape === "glow_orb") {
          targetCtx.beginPath();
          targetCtx.arc(0, 0, Math.max(bw, bh) * 0.55, 0, Math.PI * 2);
          targetCtx.fill();
        } else if (ly.shape === "line") {
          targetCtx.strokeStyle = ly.color || "#0A0A0B";
          targetCtx.lineWidth = Math.max(2, ly.strokeWidth || bh * 0.4);
          targetCtx.lineCap = "round";
          targetCtx.beginPath();
          targetCtx.moveTo(-bw / 2, 0);
          targetCtx.lineTo(bw / 2, 0);
          targetCtx.stroke();
        } else if (ly.shape === "arrow") {
          targetCtx.strokeStyle = ly.color || "#F59E0B";
          targetCtx.lineWidth = Math.max(6, ly.strokeWidth || 12);
          targetCtx.lineCap = "round";
          targetCtx.lineJoin = "round";
          targetCtx.beginPath();
          targetCtx.moveTo(-bw * 0.46, bh * 0.28);
          targetCtx.quadraticCurveTo(-bw * 0.06, -bh * 0.42, bw * 0.42, -bh * 0.12);
          targetCtx.moveTo(bw * 0.20, -bh * 0.42);
          targetCtx.lineTo(bw * 0.44, -bh * 0.11);
          targetCtx.lineTo(bw * 0.18, bh * 0.24);
          targetCtx.stroke();
        } else {
          if (ly.shape === "rect") {
            targetCtx.beginPath(); targetCtx.rect(-bw / 2, -bh / 2, bw, bh);
          } else if (ly.shape === "rounded" || ly.shape === "badge") {
            targetCtx.beginPath(); targetCtx.roundRect(-bw / 2, -bh / 2, bw, bh, Math.min(bw / 2, bh / 2, ly.radius ?? 22));
          } else if (ly.shape === "circle") {
            targetCtx.beginPath(); targetCtx.ellipse(0, 0, bw / 2, bh / 2, 0, 0, Math.PI * 2);
          } else if (ly.shape === "triangle") {
            drawPolygonPath(targetCtx, 3, bw / 2, bh / 2);
          } else if (ly.shape === "hexagon") {
            drawPolygonPath(targetCtx, 6, bw / 2, bh / 2);
          } else if (ly.shape === "star") {
            drawStarPath(targetCtx, 5, bw / 2, bh / 2);
          } else if (ly.shape === "bubble") {
            const r = Math.min(24, bh * 0.25);
            targetCtx.beginPath();
            targetCtx.roundRect(-bw / 2, -bh / 2, bw, bh * 0.78, r);
            targetCtx.moveTo(-bw * 0.15, bh * 0.26);
            targetCtx.lineTo(-bw * 0.28, bh * 0.5);
            targetCtx.lineTo(bw * 0.05, bh * 0.26);
            targetCtx.closePath();
          }
          targetCtx.fill();
          if ((ly.strokeWidth || 0) > 0) targetCtx.stroke();
          if (ly.text) {
            targetCtx.shadowBlur = 0;
            targetCtx.fillStyle = ly.textColor || "#FFFFFF";
            targetCtx.font = `800 ${Math.max(16, Math.round(bh * 0.44))}px 'Space Grotesk', sans-serif`;
            targetCtx.textAlign = "center";
            targetCtx.textBaseline = "middle";
            targetCtx.fillText(ly.text.toUpperCase(), 0, ly.shape === "bubble" ? -bh * 0.1 : 1);
          }
        }
      } else if (ly.type === "text") {
        const displayTxt = ly.uppercase ? String(ly.text || "").toUpperCase() : String(ly.text || "");
        const lines = displayTxt.split("\n");
        const fSize = ly.fontSize || 92;
        const lh = fSize * (ly.lineHeight || 1.08);
        targetCtx.font = `${ly.italic ? "italic " : ""}${ly.weight || 800} ${fSize}px "${ly.fontFamily || "Syne"}", sans-serif`;
        targetCtx.textAlign = ly.align || "center";
        targetCtx.textBaseline = "middle";
        const totalH = lines.length * lh;
        const startY = -totalH / 2 + lh / 2;

        if (ly.bgBox) {
          let maxW = 0;
          lines.forEach((ln) => { maxW = Math.max(maxW, targetCtx.measureText(ln).width + Math.max(0, ln.length - 1) * (ly.letterSpacing || 0)); });
          targetCtx.fillStyle = ly.bgBoxColor || "#B8860B";
          targetCtx.beginPath();
          targetCtx.roundRect(-maxW / 2 - 22, -totalH / 2 - 12, maxW + 44, totalH + 24, 12);
          targetCtx.fill();
        }

        let textFill = ly.color || "#FFFFFF";
        if (ly.fillMode === "gradient") {
          const g = targetCtx.createLinearGradient(0, -totalH / 2, 0, totalH / 2);
          g.addColorStop(0, ly.color || "#FFFFFF");
          g.addColorStop(1, ly.color2 || "#D4A94A");
          textFill = g;
        }

        // 3D Extrude depth stack
        if ((ly.extrude || 0) > 0) {
          targetCtx.fillStyle = ly.extrudeColor || "#0A0A0B";
          for (let d = ly.extrude; d >= 1; d--) {
            lines.forEach((ln, idx) => {
              drawTextWithSpacing(targetCtx, ln, d * 1.3, startY + idx * lh + d * 1.3, ly.letterSpacing || 0, false, true);
            });
          }
        }

        if ((ly.shadowBlur || 0) > 0 || ly.shadowX || ly.shadowY) {
          targetCtx.shadowColor = ly.shadowColor || "#000000";
          targetCtx.shadowBlur = ly.shadowBlur || 0;
          targetCtx.shadowOffsetX = ly.shadowX || 0;
          targetCtx.shadowOffsetY = ly.shadowY || 0;
        }

        lines.forEach((ln, idx) => {
          const yPos = startY + idx * lh;
          if (Math.abs(ly.curve || 0) >= 6 && lines.length === 1) {
            targetCtx.lineWidth = ly.strokeWidth || 0;
            targetCtx.strokeStyle = ly.strokeColor || "#0A0A0B";
            targetCtx.lineJoin = "round";
            targetCtx.fillStyle = textFill;
            drawCurvedLine(targetCtx, ln, ly.curve, fSize * 2.5, (ly.strokeWidth || 0) > 0, true);
          } else {
            if ((ly.strokeWidth || 0) > 0) {
              targetCtx.lineWidth = ly.strokeWidth;
              targetCtx.strokeStyle = ly.strokeColor || "#0A0A0B";
              targetCtx.lineJoin = "round";
              drawTextWithSpacing(targetCtx, ln, 0, yPos, ly.letterSpacing || 0, true, false);
            }
            targetCtx.fillStyle = textFill;
            drawTextWithSpacing(targetCtx, ln, 0, yPos, ly.letterSpacing || 0, false, true);
          }
        });
      }
      targetCtx.restore();
    }

    function renderComposite(targetCtx, W, H, forExport = false) {
      targetCtx.clearRect(0, 0, W, H);
      renderBackground(targetCtx, W, H, forExport);
      state.layers.forEach((ly) => renderLayer(targetCtx, ly));
      if (state.vignette > 0.02) {
        const vg = targetCtx.createRadialGradient(W * 0.5, H * 0.5, W * 0.25, W * 0.5, H * 0.5, W * 0.72);
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, `rgba(10,10,11,${state.vignette})`);
        targetCtx.fillStyle = vg;
        targetCtx.fillRect(0, 0, W, H);
      }
    }

    // Draw Interactive Overlays (Blue Photoshop Transform Box + 8 Handles + Rotate Knob + Smart Guides + Crop + Lasso)
    function drawOverlays() {
      const W = state.width, H = state.height;
      // Smart center snap guides
      if (snapGuides.x || snapGuides.y) {
        ctx.save();
        ctx.strokeStyle = "#E11D48";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        if (snapGuides.x) { ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); }
        if (snapGuides.y) { ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke(); }
        ctx.restore();
      }

      // Free Transform Bounding Box + 8 Resize Handles + Top Rotation Knob
      const sel = getSelected();
      if (sel && sel.visible && state.tool === "move" && sel.type !== "paint") {
        const dims = getLayerDims(sel);
        const hw = dims.w / 2, hh = dims.h / 2;
        ctx.save();
        ctx.translate(sel.x, sel.y);
        ctx.rotate(((sel.rotation || 0) * Math.PI) / 180);

        ctx.strokeStyle = "#2563EB";
        ctx.lineWidth = 2.2;
        ctx.strokeRect(-hw, -hh, dims.w, dims.h);

        // Top rotation stem + knob
        const rotY = -hh - 36;
        ctx.beginPath();
        ctx.moveTo(0, -hh);
        ctx.lineTo(0, rotY);
        ctx.stroke();

        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = "#2563EB";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, rotY, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 8 Resize Handles
        const pts = [
          [-hw, -hh], [0, -hh], [hw, -hh],
          [hw, 0], [hw, hh], [0, hh],
          [-hw, hh], [-hw, 0],
        ];
        pts.forEach(([hx, hy]) => {
          ctx.fillStyle = "#FFFFFF";
          ctx.strokeStyle = "#2563EB";
          ctx.lineWidth = 2;
          ctx.fillRect(hx - 6, hy - 6, 12, 12);
          ctx.strokeRect(hx - 6, hy - 6, 12, 12);
        });

        // Live degree readout while rotating
        if (modeAction === "rotate") {
          ctx.fillStyle = "#0A0A0B";
          ctx.beginPath();
          ctx.roundRect(16, rotY - 14, 62, 26, 6);
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
          ctx.font = "700 13px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`${Math.round(sel.rotation || 0)}°`, 47, rotY - 1);
        }
        ctx.restore();
      }

      // Interactive Crop Marquee
      if (state.tool === "crop" && cropRect && Math.abs(cropRect.w) > 8 && Math.abs(cropRect.h) > 8) {
        const rx = Math.min(cropRect.x, cropRect.x + cropRect.w);
        const ry = Math.min(cropRect.y, cropRect.y + cropRect.h);
        const rw = Math.abs(cropRect.w), rh = Math.abs(cropRect.h);
        ctx.save();
        ctx.fillStyle = "rgba(10,10,11,0.52)";
        ctx.fillRect(0, 0, W, ry);
        ctx.fillRect(0, ry + rh, W, H - (ry + rh));
        ctx.fillRect(0, ry, rx, rh);
        ctx.fillRect(rx + rw, ry, W - (rx + rw), rh);

        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(rx, ry, rw, rh);
        // Rule of thirds
        ctx.strokeStyle = "rgba(255,255,255,0.45)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(rx + rw / 3, ry); ctx.lineTo(rx + rw / 3, ry + rh);
        ctx.moveTo(rx + (2 * rw) / 3, ry); ctx.lineTo(rx + (2 * rw) / 3, ry + rh);
        ctx.moveTo(rx, ry + rh / 3); ctx.lineTo(rx + rw, ry + rh / 3);
        ctx.moveTo(rx, ry + (2 * rh) / 3); ctx.lineTo(rx + rw, ry + (2 * rh) / 3);
        ctx.stroke();
        ctx.restore();
      }

      // Interactive Lasso Cutout Path
      if (state.tool === "lasso" && lassoPts.length > 1) {
        ctx.save();
        ctx.strokeStyle = "#F59E0B";
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.fillStyle = "rgba(245,158,11,0.16)";
        ctx.beginPath();
        ctx.moveTo(lassoPts[0].x, lassoPts[0].y);
        for (let i = 1; i < lassoPts.length; i++) ctx.lineTo(lassoPts[i].x, lassoPts[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawCanvas() {
      if (cv.width !== state.width || cv.height !== state.height) {
        cv.width = state.width;
        cv.height = state.height;
      }
      renderComposite(ctx, state.width, state.height, false);
      drawOverlays();
    }

    // =========================================================================
    // CROP & LASSO PIXEL OPERATIONS
    // =========================================================================
    function applyCropCanvas() {
      if (!cropRect) return;
      const rx = Math.max(0, Math.round(Math.min(cropRect.x, cropRect.x + cropRect.w)));
      const ry = Math.max(0, Math.round(Math.min(cropRect.y, cropRect.y + cropRect.h)));
      const rw = Math.min(state.width - rx, Math.round(Math.abs(cropRect.w)));
      const rh = Math.min(state.height - ry, Math.round(Math.abs(cropRect.h)));
      if (rw < 30 || rh < 30) return;
      pushUndo();
      state.width = rw;
      state.height = rh;
      state.layers.forEach((ly) => { ly.x -= rx; ly.y -= ry; });
      cropRect = null;
      state.tool = "move";
      syncSizeInputs();
      renderAll();
    }

    function applyCropSelectedImage() {
      const sel = getSelected();
      if (!sel || sel.type !== "image" || !sel._canvas || !cropRect) return;
      const rx = Math.min(cropRect.x, cropRect.x + cropRect.w);
      const ry = Math.min(cropRect.y, cropRect.y + cropRect.h);
      const rw = Math.abs(cropRect.w), rh = Math.abs(cropRect.h);
      if (rw < 20 || rh < 20) return;
      pushUndo();
      // Render just this image layer into a canvas-sized buffer, then crop out the marquee!
      const tmp = createOffscreenCanvas(state.width, state.height);
      renderLayer(tmp.getContext("2d"), { ...sel, opacity: 1, blend: "source-over", brightness: 100, contrast: 100, saturation: 100, blur: 0, shadowBlur: 0, stickerGlow: 0 });
      const cropped = createOffscreenCanvas(rw, rh);
      cropped.getContext("2d").drawImage(tmp, rx, ry, rw, rh, 0, 0, rw, rh);
      sel._canvas = cropped;
      sel.w = Math.round(rw);
      sel.h = Math.round(rh);
      sel.x = Math.round(rx + rw / 2);
      sel.y = Math.round(ry + rh / 2);
      sel.scale = 1;
      sel.rotation = 0;
      sel.flipH = false;
      sel.flipV = false;
      cropRect = null;
      state.tool = "move";
      renderAll();
    }

    function applyLassoCut(mode /* "keep" | "delete" */) {
      const sel = getSelected();
      if (!sel || sel.type !== "image" || !sel._canvas || lassoPts.length < 3) return;
      pushUndo();
      const tmp = createOffscreenCanvas(state.width, state.height);
      const tctx = tmp.getContext("2d");
      renderLayer(tctx, { ...sel, opacity: 1, blend: "source-over", brightness: 100, contrast: 100, saturation: 100, blur: 0, shadowBlur: 0, stickerGlow: 0 });

      tctx.save();
      tctx.globalCompositeOperation = mode === "keep" ? "destination-in" : "destination-out";
      tctx.fillStyle = "#000000";
      tctx.beginPath();
      tctx.moveTo(lassoPts[0].x, lassoPts[0].y);
      for (let i = 1; i < lassoPts.length; i++) tctx.lineTo(lassoPts[i].x, lassoPts[i].y);
      tctx.closePath();
      tctx.fill();
      tctx.restore();

      // Trim bounding box to tight canvas
      sel._canvas = tmp;
      sel.w = state.width;
      sel.h = state.height;
      sel.x = state.width / 2;
      sel.y = state.height / 2;
      sel.scale = 1;
      sel.rotation = 0;
      sel.flipH = false;
      sel.flipV = false;
      lassoPts = [];
      state.tool = "move";
      renderAll();
    }

    // =========================================================================
    // BRUSH & ERASER PIXEL STAMPING
    // =========================================================================
    function stampBrush(pCtx, x0, y0, x1, y1) {
      pCtx.save();
      pCtx.globalAlpha = state.brushOpacity;
      pCtx.strokeStyle = state.activeColor;
      pCtx.fillStyle = state.activeColor;
      pCtx.lineCap = "round";
      pCtx.lineJoin = "round";

      if (state.brushType === "hard") {
        pCtx.lineWidth = state.brushSize;
        pCtx.beginPath(); pCtx.moveTo(x0, y0); pCtx.lineTo(x1, y1); pCtx.stroke();
      } else if (state.brushType === "soft") {
        pCtx.lineWidth = state.brushSize;
        pCtx.shadowColor = state.activeColor;
        pCtx.shadowBlur = state.brushSize * 0.9;
        pCtx.globalAlpha = state.brushOpacity * 0.55;
        pCtx.beginPath(); pCtx.moveTo(x0, y0); pCtx.lineTo(x1, y1); pCtx.stroke();
      } else if (state.brushType === "neon") {
        pCtx.shadowColor = state.activeColor;
        pCtx.shadowBlur = state.brushSize * 1.4;
        pCtx.lineWidth = state.brushSize;
        pCtx.beginPath(); pCtx.moveTo(x0, y0); pCtx.lineTo(x1, y1); pCtx.stroke();
        pCtx.strokeStyle = "#FFFFFF";
        pCtx.lineWidth = Math.max(2, state.brushSize * 0.35);
        pCtx.beginPath(); pCtx.moveTo(x0, y0); pCtx.lineTo(x1, y1); pCtx.stroke();
      } else if (state.brushType === "spray") {
        const count = Math.max(12, Math.round(state.brushSize * 1.3));
        const rMax = state.brushSize * 1.35;
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * rMax;
          pCtx.beginPath();
          pCtx.arc(x1 + Math.cos(ang) * rad, y1 + Math.sin(ang) * rad, 0.9 + Math.random() * 2.2, 0, Math.PI * 2);
          pCtx.fill();
        }
      } else if (state.brushType === "calligraphy") {
        pCtx.lineWidth = Math.max(2, state.brushSize * 0.35);
        for (let k = -state.brushSize * 0.45; k <= state.brushSize * 0.45; k += 2.5) {
          pCtx.beginPath();
          pCtx.moveTo(x0 + k, y0 - k * 0.65);
          pCtx.lineTo(x1 + k, y1 - k * 0.65);
          pCtx.stroke();
        }
      } else if (state.brushType === "marker") {
        pCtx.globalAlpha = Math.min(0.32, state.brushOpacity * 0.35);
        pCtx.lineCap = "square";
        pCtx.lineWidth = state.brushSize * 1.6;
        pCtx.beginPath(); pCtx.moveTo(x0, y0); pCtx.lineTo(x1, y1); pCtx.stroke();
      }
      pCtx.restore();
    }

    function eraseAtPoint(wx0, wy0, wx1, wy1) {
      const sel = getSelected();
      if (!sel || sel.locked) return;
      if (sel.type === "paint" && sel._canvas) {
        const pCtx = sel._canvas.getContext("2d");
        pCtx.save();
        pCtx.globalCompositeOperation = "destination-out";
        pCtx.lineCap = "round";
        pCtx.lineJoin = "round";
        pCtx.lineWidth = state.eraserSize;
        pCtx.strokeStyle = "rgba(0,0,0,1)";
        pCtx.beginPath(); pCtx.moveTo(wx0, wy0); pCtx.lineTo(wx1, wy1); pCtx.stroke();
        pCtx.restore();
      } else if (sel.type === "image" && sel._canvas) {
        // Real Layer Mask Pixel Eraser mapped accurately to the image's local pixels!
        const l0 = worldToLocal(wx0, wy0, sel);
        const l1 = worldToLocal(wx1, wy1, sel);
        const sc = sel.scale ?? 1;
        const dw = sel.w * sc, dh = sel.h * sc;
        const fx = sel.flipH ? -1 : 1, fy = sel.flipV ? -1 : 1;
        const ix0 = ((l0.x * fx) / dw + 0.5) * sel._canvas.width;
        const iy0 = ((l0.y * fy) / dh + 0.5) * sel._canvas.height;
        const ix1 = ((l1.x * fx) / dw + 0.5) * sel._canvas.width;
        const iy1 = ((l1.y * fy) / dh + 0.5) * sel._canvas.height;
        const pCtx = sel._canvas.getContext("2d");
        pCtx.save();
        pCtx.globalCompositeOperation = "destination-out";
        pCtx.lineCap = "round";
        pCtx.lineJoin = "round";
        pCtx.lineWidth = state.eraserSize * (sel._canvas.width / Math.max(1, dw));
        if (state.eraserSoft > 0.05) {
          pCtx.shadowColor = "rgba(0,0,0,1)";
          pCtx.shadowBlur = pCtx.lineWidth * state.eraserSoft * 0.8;
        }
        pCtx.strokeStyle = "rgba(0,0,0,1)";
        pCtx.beginPath(); pCtx.moveTo(ix0, iy0); pCtx.lineTo(ix1, iy1); pCtx.stroke();
        pCtx.restore();
      }
    }

    // =========================================================================
    // CONTEXTUAL BAR + INSPECTOR + LAYERS UI
    // =========================================================================
    function renderContextBar() {
      const bar = container.querySelector("#ps-context-bar");
      const statusTool = container.querySelector("#ps-status-tool");
      if (statusTool) statusTool.textContent = `TOOL: ${state.tool.toUpperCase()}`;

      if (state.tool === "move") {
        bar.innerHTML = `<span>FREE TRANSFORM: Drag layer to move · Drag blue corners to resize · Drag top circle to rotate · Double-click text to edit</span>`;
      } else if (state.tool === "crop") {
        bar.innerHTML = `
          <span>CROP TOOL: Drag box on canvas</span>
          <button type="button" class="btn-cobalt btn-xs" id="ps-do-crop-canvas">✓ Crop Whole Canvas</button>
          <button type="button" class="btn-ink btn-xs" id="ps-do-crop-layer">✓ Crop Selected Image</button>
          <button type="button" class="btn-soft btn-xs" id="ps-cancel-crop">✕ Reset</button>
        `;
        bar.querySelector("#ps-do-crop-canvas").onclick = applyCropCanvas;
        bar.querySelector("#ps-do-crop-layer").onclick = applyCropSelectedImage;
        bar.querySelector("#ps-cancel-crop").onclick = () => { cropRect = null; drawCanvas(); };
      } else if (state.tool === "lasso") {
        bar.innerHTML = `
          <span>LASSO CUTOUT: Select an Image layer, draw around subject</span>
          <button type="button" class="btn-cobalt btn-xs" id="ps-lasso-keep">✂ Cut &amp; Keep Inside</button>
          <button type="button" class="btn-ink btn-xs" id="ps-lasso-del">✂ Cut &amp; Delete Inside</button>
          <button type="button" class="btn-soft btn-xs" id="ps-lasso-clr">✕ Clear</button>
        `;
        bar.querySelector("#ps-lasso-keep").onclick = () => applyLassoCut("keep");
        bar.querySelector("#ps-lasso-del").onclick = () => applyLassoCut("delete");
        bar.querySelector("#ps-lasso-clr").onclick = () => { lassoPts = []; drawCanvas(); };
      } else if (state.tool === "text") {
        bar.innerHTML = `
          <span>TYPE TOOL (1,961 Google Fonts): Click anywhere on canvas to place text</span>
          <button type="button" class="btn-cobalt btn-xs" id="ps-drop-text">+ Drop Center Headline</button>
        `;
        bar.querySelector("#ps-drop-text").onclick = () => addTextLayer("HEADLINE TEXT", 0.5, 0.5);
      } else if (state.tool === "shape") {
        bar.innerHTML = `
          <span>SHAPE:</span>
          <select id="ps-ctx-shape" class="tk-select" style="padding:3px 8px;">${SHAPE_TYPES.map(([k, n]) => `<option value="${k}" ${k === state.shapeToolType ? "selected" : ""}>${n}</option>`).join("")}</select>
          <button type="button" class="btn-cobalt btn-xs" id="ps-ctx-add-shape">+ Insert Shape</button>
          <span>or drag directly on canvas!</span>
        `;
        bar.querySelector("#ps-ctx-shape").onchange = (e) => { state.shapeToolType = e.target.value; };
        bar.querySelector("#ps-ctx-add-shape").onclick = () => addShapeLayer(state.shapeToolType);
      } else if (state.tool === "brush") {
        bar.innerHTML = `
          <span>BRUSH:</span>
          <select id="ps-ctx-btype" class="tk-select" style="padding:3px 8px;">${BRUSH_TYPES.map(([k, n]) => `<option value="${k}" ${k === state.brushType ? "selected" : ""}>${n}</option>`).join("")}</select>
          <label>SIZE <input type="range" id="ps-ctx-bsize" min="2" max="140" value="${state.brushSize}" style="width:86px;" /> <b>${state.brushSize}px</b></label>
          <label>OPAC <input type="range" id="ps-ctx-bop" min="0.1" max="1" step="0.05" value="${state.brushOpacity}" style="width:70px;" /></label>
          <button type="button" class="btn-soft btn-xs" id="ps-ctx-clr-paint">Clear Paint</button>
        `;
        bar.querySelector("#ps-ctx-btype").onchange = (e) => { state.brushType = e.target.value; };
        bar.querySelector("#ps-ctx-bsize").oninput = (e) => { state.brushSize = Number(e.target.value); e.target.nextElementSibling.textContent = `${state.brushSize}px`; };
        bar.querySelector("#ps-ctx-bop").oninput = (e) => { state.brushOpacity = Number(e.target.value); };
        bar.querySelector("#ps-ctx-clr-paint").onclick = () => {
          const p = state.layers.find((l) => l.type === "paint");
          if (p && p._canvas) { pushUndo(); p._canvas.getContext("2d").clearRect(0, 0, p._canvas.width, p._canvas.height); drawCanvas(); }
        };
      } else if (state.tool === "eraser") {
        bar.innerHTML = `
          <span>ERASER / MASK (Works on BOTH Image &amp; Brush layers!):</span>
          <label>SIZE <input type="range" id="ps-ctx-esize" min="4" max="160" value="${state.eraserSize}" style="width:90px;" /> <b>${state.eraserSize}px</b></label>
          <label>SOFT <input type="range" id="ps-ctx-esoft" min="0" max="1" step="0.05" value="${state.eraserSoft}" style="width:74px;" /></label>
        `;
        bar.querySelector("#ps-ctx-esize").oninput = (e) => { state.eraserSize = Number(e.target.value); e.target.nextElementSibling.textContent = `${state.eraserSize}px`; };
        bar.querySelector("#ps-ctx-esoft").oninput = (e) => { state.eraserSoft = Number(e.target.value); };
      } else if (state.tool === "gradient") {
        bar.innerHTML = `<span>BACKGROUND &amp; GRADIENT: Customize solid/linear/radial/transparent canvas in the right panel →</span>`;
        state.inspectorTab = "bg";
        renderInspector();
      } else if (state.tool === "eyedropper") {
        bar.innerHTML = `<span>EYEDROPPER (I): Click ANY pixel on the canvas to sample its exact HEX color (${state.activeColor})</span>`;
      }
    }

    function renderFontPickerHTML(currentFont) {
      const q = state.fontQuery.trim().toLowerCase();
      const cat = state.fontCat;
      const matched = allFonts.filter(([fam, c]) => {
        if (cat !== "All" && c !== cat) return false;
        if (q && !fam.toLowerCase().includes(q)) return false;
        return true;
      });
      const shown = matched.slice(0, 80);
      return `
        <div class="ps-font-picker">
          <div class="ps-font-head mono">
            <span>FONTS LIBRARY</span>
            <strong>${matched.length.toLocaleString()} / ${allFonts.length.toLocaleString()}</strong>
          </div>
          <input type="search" id="ps-font-search" class="tk-text-input mono" value="${state.fontQuery.replace(/"/g, "&quot;")}" placeholder="Search ${allFonts.length.toLocaleString()} Google Fonts (Bebas, Poppins, Playfair, Hind)..." />
          <div class="ps-font-cats mono">
            ${["All", "Display", "Sans", "Serif", "Script", "Mono"].map((c) => `<button type="button" class="ps-fcat ${c === cat ? "active" : ""}" data-fcat="${c}">${c}</button>`).join("")}
          </div>
          <div class="ps-font-list" id="ps-font-list">
            ${shown.map(([fam, c]) => `
              <button type="button" class="ps-font-opt ${fam === currentFont ? "active" : ""}" data-pick-font="${fam.replace(/"/g, "&quot;")}">
                <span style="font-family:'${fam}',sans-serif;">${fam}</span>
                <small class="mono">${c}</small>
              </button>
            `).join("")}
            ${matched.length > 80 ? `<div class="mono text-muted" style="font-size:0.66rem; padding:6px; text-align:center;">Type to filter all ${matched.length.toLocaleString()} matching fonts...</div>` : ""}
          </div>
        </div>
      `;
    }

    function wireFontPicker(ly) {
      const searchEl = container.querySelector("#ps-font-search");
      if (searchEl) {
        searchEl.addEventListener("input", (e) => {
          state.fontQuery = e.target.value;
          const keepPos = e.target.selectionStart;
          renderInspector();
          const nf = container.querySelector("#ps-font-search");
          if (nf) { nf.focus(); nf.setSelectionRange(keepPos, keepPos); }
        });
      }
      container.querySelectorAll("[data-fcat]").forEach((b) => b.addEventListener("click", () => {
        state.fontCat = b.dataset.fcat;
        renderInspector();
      }));
      container.querySelectorAll("[data-pick-font]").forEach((b) => {
        b.addEventListener("mouseenter", () => ensureGoogleFont(b.dataset.pickFont));
        b.addEventListener("click", () => {
          pushUndo();
          ly.fontFamily = b.dataset.pickFont;
          ensureGoogleFont(ly.fontFamily).then(() => drawCanvas());
          drawCanvas();
          renderInspector();
        });
      });
    }

    function renderInspector() {
      container.querySelectorAll("[data-ins-tab]").forEach((t) => t.classList.toggle("active", t.dataset.insTab === state.inspectorTab));
      const box = container.querySelector("#ps-ins-body");
      const ly = getSelected();

      if (state.inspectorTab === "bg") {
        box.innerHTML = `
          <div class="ps-mini-sliders mono">
            <label>BG MODE
              <select id="ps-bg-mode" class="tk-select" style="grid-column:span 2; padding:4px 6px;">
                <option value="linear" ${state.bgMode === "linear" ? "selected" : ""}>Linear Gradient</option>
                <option value="radial" ${state.bgMode === "radial" ? "selected" : ""}>Radial Spotlight</option>
                <option value="solid" ${state.bgMode === "solid" ? "selected" : ""}>Solid Fill</option>
                <option value="transparent" ${state.bgMode === "transparent" ? "selected" : ""}>Transparent PNG</option>
              </select>
            </label>
            <div style="display:flex; gap:8px; align-items:center;">
              <label style="display:flex; gap:4px; align-items:center;">C1 <input type="color" id="ps-bg-c1" value="${state.bgColor1}" /></label>
              <label style="display:flex; gap:4px; align-items:center;">C2 <input type="color" id="ps-bg-c2" value="${state.bgColor2}" /></label>
            </div>
            <label>ANGLE <input type="range" id="ps-bg-ang" min="0" max="360" value="${state.bgAngle}" /><output>${state.bgAngle}°</output></label>
            <label>VIGNETTE <input type="range" id="ps-g-vig" min="0" max="0.9" step="0.05" value="${state.vignette}" /><output>${Math.round(state.vignette * 100)}%</output></label>
          </div>
        `;
        box.querySelector("#ps-bg-mode").onchange = (e) => { pushUndo(); state.bgMode = e.target.value; drawCanvas(); };
        box.querySelector("#ps-bg-c1").oninput = (e) => { state.bgColor1 = e.target.value; drawCanvas(); };
        box.querySelector("#ps-bg-c2").oninput = (e) => { state.bgColor2 = e.target.value; drawCanvas(); };
        box.querySelector("#ps-bg-ang").oninput = (e) => { state.bgAngle = Number(e.target.value); e.target.nextElementSibling.textContent = `${state.bgAngle}°`; drawCanvas(); };
        box.querySelector("#ps-g-vig").oninput = (e) => { state.vignette = Number(e.target.value); e.target.nextElementSibling.textContent = `${Math.round(state.vignette * 100)}%`; drawCanvas(); };
        return;
      }

      if (!ly) {
        box.innerHTML = `<div class="mono text-muted" style="font-size:0.74rem; padding:10px 0;">Select a layer on the canvas or add Text / Image / Shape to edit its Photoshop properties.</div>`;
        return;
      }

      if (state.inspectorTab === "fx") {
        if (ly.type === "image") {
          box.innerHTML = `
            <div class="ps-mini-sliders mono">
              <label>BRIGHT <input type="range" id="fx-br" min="20" max="200" value="${ly.brightness ?? 100}" /><output>${ly.brightness ?? 100}%</output></label>
              <label>CONTRAST <input type="range" id="fx-co" min="20" max="220" value="${ly.contrast ?? 100}" /><output>${ly.contrast ?? 100}%</output></label>
              <label>SATURATE <input type="range" id="fx-sa" min="0" max="240" value="${ly.saturation ?? 100}" /><output>${ly.saturation ?? 100}%</output></label>
              <label>HUE ROT <input type="range" id="fx-hu" min="-180" max="180" value="${ly.hue ?? 0}" /><output>${ly.hue ?? 0}°</output></label>
              <label>BLUR <input type="range" id="fx-bl" min="0" max="24" value="${ly.blur ?? 0}" /><output>${ly.blur ?? 0}px</output></label>
              <label>SEPIA <input type="range" id="fx-sp" min="0" max="100" value="${ly.sepia ?? 0}" /><output>${ly.sepia ?? 0}%</output></label>
              <label>B&amp;W <input type="range" id="fx-gr" min="0" max="100" value="${ly.grayscale ?? 0}" /><output>${ly.grayscale ?? 0}%</output></label>
              <label>CUTOUT GLOW <input type="range" id="fx-sg" min="0" max="45" value="${ly.stickerGlow ?? 0}" /><output>${ly.stickerGlow ?? 0}px</output></label>
              <div style="display:flex; gap:10px; align-items:center;">
                <label style="display:flex; gap:4px; align-items:center;">GLOW COL <input type="color" id="fx-sc" value="${ly.stickerColor || "#FFFFFF"}" /></label>
                <label style="display:flex; gap:4px; align-items:center;">SHADOW <input type="color" id="fx-shc" value="${ly.shadowColor || "#000000"}" /></label>
              </div>
              <label>SHAD BLUR <input type="range" id="fx-shb" min="0" max="60" value="${ly.shadowBlur ?? 0}" /><output>${ly.shadowBlur ?? 0}px</output></label>
            </div>
          `;
          const bindR = (id, key, suf) => {
            box.querySelector(id).oninput = (e) => { ly[key] = Number(e.target.value); e.target.nextElementSibling.textContent = `${ly[key]}${suf}`; drawCanvas(); };
          };
          bindR("#fx-br", "brightness", "%"); bindR("#fx-co", "contrast", "%"); bindR("#fx-sa", "saturation", "%");
          bindR("#fx-hu", "hue", "°"); bindR("#fx-bl", "blur", "px"); bindR("#fx-sp", "sepia", "%");
          bindR("#fx-gr", "grayscale", "%"); bindR("#fx-sg", "stickerGlow", "px"); bindR("#fx-shb", "shadowBlur", "px");
          box.querySelector("#fx-sc").oninput = (e) => { ly.stickerColor = e.target.value; drawCanvas(); };
          box.querySelector("#fx-shc").oninput = (e) => { ly.shadowColor = e.target.value; drawCanvas(); };
        } else {
          box.innerHTML = `
            <div class="ps-mini-sliders mono">
              <label>ROTATION <input type="range" id="fx-rot" min="-180" max="180" value="${Math.round(ly.rotation || 0)}" /><output>${Math.round(ly.rotation || 0)}°</output></label>
              <label>SCALE <input type="range" id="fx-scl" min="0.15" max="3.5" step="0.05" value="${(ly.scale ?? 1).toFixed(2)}" /><output>${Math.round((ly.scale ?? 1) * 100)}%</output></label>
              <label>SHAD BLUR <input type="range" id="fx-shb" min="0" max="60" value="${ly.shadowBlur ?? 0}" /><output>${ly.shadowBlur ?? 0}px</output></label>
              <label>SHAD X <input type="range" id="fx-shx" min="-40" max="40" value="${ly.shadowX ?? 0}" /><output>${ly.shadowX ?? 0}</output></label>
              <label>SHAD Y <input type="range" id="fx-shy" min="-40" max="40" value="${ly.shadowY ?? 0}" /><output>${ly.shadowY ?? 0}</output></label>
              <label style="display:flex; gap:6px; align-items:center;">SHADOW COLOR <input type="color" id="fx-shc" value="${ly.shadowColor || "#000000"}" /></label>
            </div>
          `;
          box.querySelector("#fx-rot").oninput = (e) => { ly.rotation = Number(e.target.value); e.target.nextElementSibling.textContent = `${ly.rotation}°`; drawCanvas(); };
          box.querySelector("#fx-scl").oninput = (e) => { ly.scale = Number(e.target.value); e.target.nextElementSibling.textContent = `${Math.round(ly.scale * 100)}%`; drawCanvas(); };
          box.querySelector("#fx-shb").oninput = (e) => { ly.shadowBlur = Number(e.target.value); e.target.nextElementSibling.textContent = `${ly.shadowBlur}px`; drawCanvas(); };
          box.querySelector("#fx-shx").oninput = (e) => { ly.shadowX = Number(e.target.value); e.target.nextElementSibling.textContent = `${ly.shadowX}`; drawCanvas(); };
          box.querySelector("#fx-shy").oninput = (e) => { ly.shadowY = Number(e.target.value); e.target.nextElementSibling.textContent = `${ly.shadowY}`; drawCanvas(); };
          box.querySelector("#fx-shc").oninput = (e) => { ly.shadowColor = e.target.value; drawCanvas(); };
        }
        return;
      }

      // PROPERTIES TAB
      if (ly.type === "text") {
        box.innerHTML = `
          <div style="display:flex; flex-direction:column; gap:8px;">
            <textarea id="p-txt" class="tk-text-input" rows="2" placeholder="Enter text (supports multi-line)...">${ly.text}</textarea>
            <div style="display:flex; gap:5px; flex-wrap:wrap;">
              <button type="button" class="btn-soft btn-xs mono ${ly.weight >= 800 ? "active-pill" : ""}" id="p-bold">B</button>
              <button type="button" class="btn-soft btn-xs mono ${ly.italic ? "active-pill" : ""}" id="p-ital"><i>I</i></button>
              <button type="button" class="btn-soft btn-xs mono ${ly.uppercase ? "active-pill" : ""}" id="p-up">AA</button>
              <button type="button" class="btn-soft btn-xs mono ${ly.align === "left" ? "active-pill" : ""}" data-al="left">⫷</button>
              <button type="button" class="btn-soft btn-xs mono ${ly.align === "center" ? "active-pill" : ""}" data-al="center">≡</button>
              <button type="button" class="btn-soft btn-xs mono ${ly.align === "right" ? "active-pill" : ""}" data-al="right">⫸</button>
              <button type="button" class="btn-soft btn-xs mono ${ly.bgBox ? "active-pill" : ""}" id="p-bgbox">BG Box</button>
              <button type="button" class="btn-soft btn-xs mono ${ly.fillMode === "gradient" ? "active-pill" : ""}" id="p-tgrad">Grad</button>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;" class="mono">
              <label style="font-size:0.68rem;">FILL <input type="color" id="p-col" value="${ly.color}" /></label>
              <label style="font-size:0.68rem;">GRAD2 <input type="color" id="p-col2" value="${ly.color2 || "#F3D999"}" /></label>
              <label style="font-size:0.68rem;">STROKE <input type="color" id="p-scol" value="${ly.strokeColor || "#0A0A0B"}" /></label>
              <label style="font-size:0.68rem;">3D <input type="color" id="p-ecol" value="${ly.extrudeColor || "#0A0A0B"}" /></label>
            </div>
            <div class="ps-mini-sliders mono">
              <label>SIZE <input type="range" id="p-sz" min="16" max="280" value="${ly.fontSize}" /><output>${ly.fontSize}px</output></label>
              <label>ROTATE <input type="range" id="p-rot" min="-180" max="180" value="${Math.round(ly.rotation || 0)}" /><output>${Math.round(ly.rotation || 0)}°</output></label>
              <label>STROKE <input type="range" id="p-sw" min="0" max="34" value="${ly.strokeWidth || 0}" /><output>${ly.strokeWidth || 0}px</output></label>
              <label>3D DEPTH <input type="range" id="p-ext" min="0" max="24" value="${ly.extrude || 0}" /><output>${ly.extrude || 0}</output></label>
              <label>CURVE <input type="range" id="p-curv" min="-120" max="120" value="${ly.curve || 0}" /><output>${ly.curve || 0}°</output></label>
              <label>SPACING <input type="range" id="p-lsp" min="-6" max="36" value="${ly.letterSpacing || 0}" /><output>${ly.letterSpacing || 0}</output></label>
            </div>
            ${renderFontPickerHTML(ly.fontFamily)}
          </div>
        `;
        box.querySelector("#p-txt").oninput = (e) => { ly.text = e.target.value; ly.name = `Text: ${ly.text.slice(0, 14)}`; drawCanvas(); renderLayersUI(); };
        box.querySelector("#p-bold").onclick = () => { pushUndo(); ly.weight = ly.weight >= 800 ? 400 : 900; renderAll(); };
        box.querySelector("#p-ital").onclick = () => { pushUndo(); ly.italic = !ly.italic; renderAll(); };
        box.querySelector("#p-up").onclick = () => { pushUndo(); ly.uppercase = !ly.uppercase; renderAll(); };
        box.querySelector("#p-bgbox").onclick = () => { pushUndo(); ly.bgBox = !ly.bgBox; renderAll(); };
        box.querySelector("#p-tgrad").onclick = () => { pushUndo(); ly.fillMode = ly.fillMode === "gradient" ? "solid" : "gradient"; renderAll(); };
        box.querySelectorAll("[data-al]").forEach((b) => b.onclick = () => { ly.align = b.dataset.al; renderAll(); });
        box.querySelector("#p-col").oninput = (e) => { ly.color = e.target.value; drawCanvas(); };
        box.querySelector("#p-col2").oninput = (e) => { ly.color2 = e.target.value; drawCanvas(); };
        box.querySelector("#p-scol").oninput = (e) => { ly.strokeColor = e.target.value; drawCanvas(); };
        box.querySelector("#p-ecol").oninput = (e) => { ly.extrudeColor = e.target.value; drawCanvas(); };
        const bind = (id, key, suf) => { box.querySelector(id).oninput = (e) => { ly[key] = Number(e.target.value); e.target.nextElementSibling.textContent = `${ly[key]}${suf}`; drawCanvas(); }; };
        bind("#p-sz", "fontSize", "px"); bind("#p-rot", "rotation", "°"); bind("#p-sw", "strokeWidth", "px");
        bind("#p-ext", "extrude", ""); bind("#p-curv", "curve", "°"); bind("#p-lsp", "letterSpacing", "");
        wireFontPicker(ly);
      } else if (ly.type === "shape") {
        box.innerHTML = `
          <div class="ps-mini-sliders mono">
            <label>SHAPE
              <select id="p-sh-type" class="tk-select" style="grid-column:span 2; padding:4px 6px;">
                ${SHAPE_TYPES.map(([k, n]) => `<option value="${k}" ${k === ly.shape ? "selected" : ""}>${n}</option>`).join("")}
              </select>
            </label>
            <input type="text" id="p-sh-txt" class="tk-text-input" value="${(ly.text || "").replace(/"/g, "&quot;")}" placeholder="Optional label inside shape..." />
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <label style="font-size:0.68rem;">FILL <input type="color" id="p-col" value="${ly.color}" /></label>
              <label style="font-size:0.68rem;">GRAD2 <input type="color" id="p-col2" value="${ly.color2 || "#F3D999"}" /></label>
              <label style="font-size:0.68rem;">BORDER <input type="color" id="p-scol" value="${ly.strokeColor || "#FFFFFF"}" /></label>
              <button type="button" class="btn-soft btn-xs ${ly.fillMode === "gradient" ? "active-pill" : ""}" id="p-sgrad">Grad</button>
            </div>
            <label>WIDTH <input type="range" id="p-w" min="20" max="1400" value="${Math.round(ly.w)}" /><output>${Math.round(ly.w)}px</output></label>
            <label>HEIGHT <input type="range" id="p-h" min="10" max="1200" value="${Math.round(ly.h)}" /><output>${Math.round(ly.h)}px</output></label>
            <label>ROTATE <input type="range" id="p-rot" min="-180" max="180" value="${Math.round(ly.rotation || 0)}" /><output>${Math.round(ly.rotation || 0)}°</output></label>
            <label>RADIUS <input type="range" id="p-rad" min="0" max="120" value="${ly.radius || 0}" /><output>${ly.radius || 0}px</output></label>
            <label>BORDER <input type="range" id="p-sw" min="0" max="30" value="${ly.strokeWidth || 0}" /><output>${ly.strokeWidth || 0}px</output></label>
          </div>
        `;
        box.querySelector("#p-sh-type").onchange = (e) => { pushUndo(); ly.shape = e.target.value; drawCanvas(); };
        box.querySelector("#p-sh-txt").oninput = (e) => { ly.text = e.target.value; drawCanvas(); };
        box.querySelector("#p-col").oninput = (e) => { ly.color = e.target.value; drawCanvas(); };
        box.querySelector("#p-col2").oninput = (e) => { ly.color2 = e.target.value; drawCanvas(); };
        box.querySelector("#p-scol").oninput = (e) => { ly.strokeColor = e.target.value; drawCanvas(); };
        box.querySelector("#p-sgrad").onclick = () => { ly.fillMode = ly.fillMode === "gradient" ? "solid" : "gradient"; renderAll(); };
        const bind = (id, key, suf) => { box.querySelector(id).oninput = (e) => { ly[key] = Number(e.target.value); e.target.nextElementSibling.textContent = `${ly[key]}${suf}`; drawCanvas(); }; };
        bind("#p-w", "w", "px"); bind("#p-h", "h", "px"); bind("#p-rot", "rotation", "°"); bind("#p-rad", "radius", "px"); bind("#p-sw", "strokeWidth", "px");
      } else {
        box.innerHTML = `
          <div class="ps-mini-sliders mono">
            <label>SCALE <input type="range" id="p-scl" min="0.1" max="3.5" step="0.04" value="${(ly.scale ?? 1).toFixed(2)}" /><output>${Math.round((ly.scale ?? 1) * 100)}%</output></label>
            <label>ROTATE <input type="range" id="p-rot" min="-180" max="180" value="${Math.round(ly.rotation || 0)}" /><output>${Math.round(ly.rotation || 0)}°</output></label>
            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:4px;">
              <button type="button" class="btn-soft btn-xs" id="p-fit-cv">Fit to Canvas</button>
              ${ly.type === "image" ? `<button type="button" class="btn-cobalt btn-xs" id="p-cut-lasso">✂ Lasso Cut</button><button type="button" class="btn-soft btn-xs" id="p-mask-erase">⌫ Mask Eraser</button>` : ""}
            </div>
          </div>
        `;
        box.querySelector("#p-scl").oninput = (e) => { ly.scale = Number(e.target.value); e.target.nextElementSibling.textContent = `${Math.round(ly.scale * 100)}%`; drawCanvas(); };
        box.querySelector("#p-rot").oninput = (e) => { ly.rotation = Number(e.target.value); e.target.nextElementSibling.textContent = `${ly.rotation}°`; drawCanvas(); };
        box.querySelector("#p-fit-cv").onclick = () => {
          pushUndo();
          const sc = Math.max(state.width / Math.max(1, ly.w), state.height / Math.max(1, ly.h));
          ly.scale = sc; ly.x = state.width / 2; ly.y = state.height / 2; ly.rotation = 0; renderAll();
        };
        box.querySelector("#p-cut-lasso")?.addEventListener("click", () => setTool("lasso"));
        box.querySelector("#p-mask-erase")?.addEventListener("click", () => setTool("eraser"));
      }
    }

    function renderLayersUI() {
      const list = container.querySelector("#ps-layers-list");
      const blendBar = container.querySelector("#ps-blend-bar");
      container.querySelector("#ps-layer-count").textContent = String(state.layers.length);

      const sel = getSelected();
      blendBar.innerHTML = sel ? `
        <select id="ps-ly-blend" class="tk-select" style="flex:1; padding:3px 6px; font-size:0.70rem;">
          ${BLEND_MODES.map(([v, n]) => `<option value="${v}" ${(sel.blend || "source-over") === v ? "selected" : ""}>${n}</option>`).join("")}
        </select>
        <input type="range" id="ps-ly-op" min="0.05" max="1" step="0.05" value="${sel.opacity ?? 1}" style="width:76px;" title="Layer Opacity" />
        <span style="min-width:34px; text-align:right; font-size:0.68rem;">${Math.round((sel.opacity ?? 1) * 100)}%</span>
      ` : `<span class="text-muted" style="font-size:0.68rem;">No layer selected</span>`;

      if (sel) {
        blendBar.querySelector("#ps-ly-blend").onchange = (e) => { sel.blend = e.target.value; drawCanvas(); };
        blendBar.querySelector("#ps-ly-op").oninput = (e) => {
          sel.opacity = Number(e.target.value);
          e.target.nextElementSibling.textContent = `${Math.round(sel.opacity * 100)}%`;
          drawCanvas();
        };
      }

      const badges = { text: "T", image: "IMG", shape: "◇", paint: "✎" };
      list.innerHTML = [...state.layers].reverse().map((ly) => `
        <div class="ps-layer-row ${ly.id === state.selectedId ? "selected" : ""}" data-ly-sel="${ly.id}">
          <button type="button" class="ps-ly-mini" data-ly-vis="${ly.id}" title="Show/Hide">${ly.visible ? "●" : "○"}</button>
          <span class="ps-ly-badge mono">${badges[ly.type] || "L"}</span>
          <span class="ps-ly-name">${ly.name}</span>
          <button type="button" class="ps-ly-mini" data-ly-lock="${ly.id}" title="Lock">${ly.locked ? "🔒" : "🔓"}</button>
          <button type="button" class="ps-ly-mini" data-ly-up="${ly.id}" title="Move Up">↑</button>
          <button type="button" class="ps-ly-mini" data-ly-dn="${ly.id}" title="Move Down">↓</button>
          <button type="button" class="ps-ly-mini" data-ly-del="${ly.id}" title="Delete">✕</button>
        </div>
      `).join("");

      list.querySelectorAll("[data-ly-sel]").forEach((row) => row.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        state.selectedId = row.dataset.lySel;
        renderLayersUI(); renderInspector(); drawCanvas();
      }));
      list.querySelectorAll("[data-ly-vis]").forEach((b) => b.onclick = () => { const l = state.layers.find((x) => x.id === b.dataset.lyVis); if (l) { l.visible = !l.visible; renderAll(); } });
      list.querySelectorAll("[data-ly-lock]").forEach((b) => b.onclick = () => { const l = state.layers.find((x) => x.id === b.dataset.lyLock); if (l) { l.locked = !l.locked; renderLayersUI(); } });
      list.querySelectorAll("[data-ly-up]").forEach((b) => b.onclick = () => {
        const i = state.layers.findIndex((x) => x.id === b.dataset.lyUp);
        if (i >= 0 && i < state.layers.length - 1) { pushUndo(); [state.layers[i], state.layers[i + 1]] = [state.layers[i + 1], state.layers[i]]; renderAll(); }
      });
      list.querySelectorAll("[data-ly-dn]").forEach((b) => b.onclick = () => {
        const i = state.layers.findIndex((x) => x.id === b.dataset.lyDn);
        if (i > 0) { pushUndo(); [state.layers[i], state.layers[i - 1]] = [state.layers[i - 1], state.layers[i]]; renderAll(); }
      });
      list.querySelectorAll("[data-ly-del]").forEach((b) => b.onclick = () => {
        pushUndo();
        state.layers = state.layers.filter((x) => x.id !== b.dataset.lyDel);
        if (state.selectedId === b.dataset.lyDel) state.selectedId = state.layers[state.layers.length - 1]?.id || null;
        renderAll();
      });
    }

    function renderAll() {
      drawCanvas();
      renderContextBar();
      renderLayersUI();
      renderInspector();
    }

    function setTool(t) {
      state.tool = t;
      container.querySelectorAll("[data-ps-tool]").forEach((b) => b.classList.toggle("active", b.dataset.psTool === t));
      cv.style.cursor = t === "move" ? "default" : (t === "text" ? "text" : "crosshair");
      renderContextBar();
      drawCanvas();
    }

    // =========================================================================
    // CANVAS INTERACTIVE POINTER HANDLERS (MOVE / RESIZE / ROTATE / CROP / LASSO / BRUSH / ERASE / SHAPE / EYEDROPPER)
    // =========================================================================
    function getPt(e) {
      const r = cv.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) * state.width) / Math.max(1, r.width),
        y: ((e.clientY - r.top) * state.height) / Math.max(1, r.height),
      };
    }

    function hitTestHandle(pt, ly) {
      if (!ly || ly.locked || ly.type === "paint") return null;
      const loc = worldToLocal(pt.x, pt.y, ly);
      const dims = getLayerDims(ly);
      const hw = dims.w / 2, hh = dims.h / 2;
      const tol = 18;
      if (Math.hypot(loc.x - 0, loc.y - (-hh - 36)) <= 20) return "rotate";
      const handles = [
        ["nw", -hw, -hh], ["n", 0, -hh], ["ne", hw, -hh],
        ["e", hw, 0], ["se", hw, hh], ["s", 0, hh],
        ["sw", -hw, hh], ["w", -hw, 0],
      ];
      for (const [name, hx, hy] of handles) {
        if (Math.abs(loc.x - hx) <= tol && Math.abs(loc.y - hy) <= tol) return name;
      }
      return null;
    }

    function hitTestLayer(pt) {
      for (let i = state.layers.length - 1; i >= 0; i--) {
        const ly = state.layers[i];
        if (!ly.visible || ly.type === "paint") continue;
        const loc = worldToLocal(pt.x, pt.y, ly);
        const dims = getLayerDims(ly);
        if (Math.abs(loc.x) <= dims.w / 2 + 8 && Math.abs(loc.y) <= dims.h / 2 + 8) return ly;
      }
      return null;
    }

    cv.addEventListener("pointerdown", (e) => {
      cv.setPointerCapture(e.pointerId);
      const pt = getPt(e);

      if (state.tool === "eyedropper") {
        const px = ctx.getImageData(Math.max(0, Math.min(state.width - 1, Math.round(pt.x))), Math.max(0, Math.min(state.height - 1, Math.round(pt.y))), 1, 1).data;
        const hex = "#" + [px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, "0")).join("");
        state.activeColor = hex;
        container.querySelector("#ps-fg-color").value = hex;
        const sel = getSelected();
        if (sel && (sel.type === "text" || sel.type === "shape")) { sel.color = hex; drawCanvas(); renderInspector(); }
        if (window.EA_TOAST) window.EA_TOAST(`Sampled ${hex.toUpperCase()}`);
        renderContextBar();
        return;
      }

      if (state.tool === "text") {
        addTextLayer("NEW TEXT", pt.x / state.width, pt.y / state.height, { color: state.activeColor });
        return;
      }

      if (state.tool === "crop") {
        modeAction = "crop";
        cropRect = { x: pt.x, y: pt.y, w: 0, h: 0 };
        drawCanvas();
        return;
      }

      if (state.tool === "lasso") {
        modeAction = "lasso";
        lassoPts = [pt];
        drawCanvas();
        return;
      }

      if (state.tool === "shape") {
        modeAction = "shape_drag";
        activeShapeDraft = addShapeLayer(state.shapeToolType, { x: pt.x, y: pt.y, w: 20, h: 20 });
        dragStart = { x: pt.x, y: pt.y };
        return;
      }

      if (state.tool === "brush") {
        pushUndo();
        const pLayer = ensurePaintLayer(true);
        modeAction = "paint";
        lastPaintPt = pt;
        stampBrush(pLayer._canvas.getContext("2d"), pt.x, pt.y, pt.x + 0.1, pt.y + 0.1);
        drawCanvas();
        renderLayersUI();
        return;
      }

      if (state.tool === "eraser") {
        pushUndo();
        modeAction = "erase";
        lastPaintPt = pt;
        eraseAtPoint(pt.x, pt.y, pt.x + 0.1, pt.y + 0.1);
        drawCanvas();
        return;
      }

      // MOVE / FREE TRANSFORM TOOL
      const sel = getSelected();
      const handle = hitTestHandle(pt, sel);
      if (handle && sel) {
        pushUndo();
        activeHandle = handle;
        modeAction = handle === "rotate" ? "rotate" : "resize";
        dragStart = {
          x: pt.x, y: pt.y,
          lx: sel.x, ly: sel.y,
          lw: sel.w || 200, lh: sel.h || 140,
          scale: sel.scale ?? 1,
          rot: sel.rotation || 0,
          startAng: Math.atan2(pt.y - sel.y, pt.x - sel.x),
          dist0: Math.max(12, Math.hypot(pt.x - sel.x, pt.y - sel.y)),
        };
        return;
      }

      const hit = hitTestLayer(pt);
      if (hit) {
        state.selectedId = hit.id;
        renderLayersUI();
        renderInspector();
        if (!hit.locked) {
          pushUndo();
          modeAction = "move";
          dragStart = { x: pt.x, y: pt.y, lx: hit.x, ly: hit.y };
        }
        drawCanvas();
      } else {
        state.selectedId = null;
        renderLayersUI();
        renderInspector();
        drawCanvas();
      }
    });

    cv.addEventListener("pointermove", (e) => {
      if (!modeAction) return;
      const pt = getPt(e);

      if (modeAction === "crop" && cropRect) {
        cropRect.w = pt.x - cropRect.x;
        cropRect.h = pt.y - cropRect.y;
        drawCanvas();
        return;
      }
      if (modeAction === "lasso") {
        const last = lassoPts[lassoPts.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 5) {
          lassoPts.push(pt);
          drawCanvas();
        }
        return;
      }
      if (modeAction === "shape_drag" && activeShapeDraft) {
        activeShapeDraft.w = Math.max(24, Math.abs(pt.x - dragStart.x));
        activeShapeDraft.h = Math.max(20, Math.abs(pt.y - dragStart.y));
        activeShapeDraft.x = (pt.x + dragStart.x) / 2;
        activeShapeDraft.y = (pt.y + dragStart.y) / 2;
        drawCanvas();
        return;
      }
      if (modeAction === "paint" && lastPaintPt) {
        const pLayer = ensurePaintLayer(false);
        stampBrush(pLayer._canvas.getContext("2d"), lastPaintPt.x, lastPaintPt.y, pt.x, pt.y);
        lastPaintPt = pt;
        drawCanvas();
        return;
      }
      if (modeAction === "erase" && lastPaintPt) {
        eraseAtPoint(lastPaintPt.x, lastPaintPt.y, pt.x, pt.y);
        lastPaintPt = pt;
        drawCanvas();
        return;
      }

      const sel = getSelected();
      if (!sel) return;

      if (modeAction === "move") {
        let nx = dragStart.lx + (pt.x - dragStart.x);
        let ny = dragStart.ly + (pt.y - dragStart.y);
        // Smart Center Snap within 10px
        snapGuides.x = Math.abs(nx - state.width / 2) < 10;
        snapGuides.y = Math.abs(ny - state.height / 2) < 10;
        if (snapGuides.x) nx = state.width / 2;
        if (snapGuides.y) ny = state.height / 2;
        sel.x = Math.round(nx);
        sel.y = Math.round(ny);
        drawCanvas();
      } else if (modeAction === "rotate") {
        const curAng = Math.atan2(pt.y - sel.y, pt.x - sel.x);
        let deg = dragStart.rot + ((curAng - dragStart.startAng) * 180) / Math.PI;
        if (e.shiftKey) deg = Math.round(deg / 15) * 15;
        sel.rotation = Math.round(deg);
        drawCanvas();
      } else if (modeAction === "resize") {
        if (sel.type === "shape" && (activeHandle === "e" || activeHandle === "w" || activeHandle === "n" || activeHandle === "s")) {
          const loc = worldToLocal(pt.x, pt.y, sel);
          if (activeHandle === "e" || activeHandle === "w") sel.w = Math.max(24, Math.abs(loc.x) * 2 / (sel.scale ?? 1));
          if (activeHandle === "n" || activeHandle === "s") sel.h = Math.max(16, Math.abs(loc.y) * 2 / (sel.scale ?? 1));
        } else {
          const distNow = Math.max(12, Math.hypot(pt.x - sel.x, pt.y - sel.y));
          sel.scale = Math.max(0.1, Math.min(6, dragStart.scale * (distNow / dragStart.dist0)));
        }
        drawCanvas();
      }
    });

    function endPointer() {
      if (modeAction) {
        const wasTransform = modeAction === "rotate" || modeAction === "resize" || modeAction === "shape_drag";
        modeAction = null;
        activeHandle = null;
        activeShapeDraft = null;
        lastPaintPt = null;
        snapGuides = { x: false, y: false };
        drawCanvas();
        if (wasTransform) renderInspector();
      }
    }
    cv.addEventListener("pointerup", endPointer);
    cv.addEventListener("pointercancel", endPointer);

    // Double-click text layer to quickly edit text
    cv.addEventListener("dblclick", (e) => {
      const hit = hitTestLayer(getPt(e));
      if (hit && hit.type === "text") {
        state.selectedId = hit.id;
        state.inspectorTab = "props";
        renderAll();
        const ta = container.querySelector("#p-txt");
        if (ta) { ta.focus(); ta.select(); }
      }
    });

    // =========================================================================
    // TOPBAR, RAIL, INSPECTOR TABS, UPLOAD & KEYBOARD SHORTCUTS
    // =========================================================================
    container.querySelectorAll("[data-ps-tool]").forEach((b) => b.onclick = () => setTool(b.dataset.psTool));
    container.querySelectorAll("[data-ins-tab]").forEach((b) => b.onclick = () => { state.inspectorTab = b.dataset.insTab; renderInspector(); });
    container.querySelector("#ps-fg-color").oninput = (e) => { state.activeColor = e.target.value; };
    container.querySelector("#ps-template").onchange = (e) => { if (e.target.value) { applyTemplate(e.target.value); e.target.value = ""; } };

    container.querySelector("#ps-aspect").onchange = (e) => {
      const [w, h] = e.target.value.split("x").map(Number);
      pushUndo(); state.width = w; state.height = h; syncSizeInputs(); drawCanvas();
    };
    container.querySelector("#ps-apply-size").onclick = () => {
      const w = Math.max(100, Math.min(4096, Number(container.querySelector("#ps-cw").value) || 1280));
      const h = Math.max(100, Math.min(4096, Number(container.querySelector("#ps-ch").value) || 720));
      pushUndo(); state.width = w; state.height = h; syncSizeInputs(); drawCanvas();
    };

    container.querySelector("#ps-flip-h").onclick = () => { const s = getSelected(); if (s) { pushUndo(); s.flipH = !s.flipH; drawCanvas(); } };
    container.querySelector("#ps-flip-v").onclick = () => { const s = getSelected(); if (s) { pushUndo(); s.flipV = !s.flipV; drawCanvas(); } };
    container.querySelector("#ps-rot-90").onclick = () => { const s = getSelected(); if (s) { pushUndo(); s.rotation = ((s.rotation || 0) + 90) % 360; drawCanvas(); renderInspector(); } };
    container.querySelector("#ps-center-ly").onclick = () => { const s = getSelected(); if (s) { pushUndo(); s.x = Math.round(state.width / 2); s.y = Math.round(state.height / 2); drawCanvas(); } };
    container.querySelector("#ps-dup-ly").onclick = () => {
      const s = getSelected();
      if (!s) return;
      pushUndo();
      const cp = { ...s, id: `ly_${idSeq++}`, name: `${s.name} Copy`, x: s.x + 28, y: s.y + 28 };
      if (s._canvas) {
        const c = createOffscreenCanvas(s._canvas.width, s._canvas.height);
        c.getContext("2d").drawImage(s._canvas, 0, 0);
        cp._canvas = c;
      }
      state.layers.push(cp);
      state.selectedId = cp.id;
      renderAll();
    };
    container.querySelector("#ps-undo").onclick = doUndo;
    container.querySelector("#ps-redo").onclick = doRedo;

    container.querySelector("#ps-quick-txt").onclick = () => addTextLayer("PRO TITLE", 0.5, 0.5);
    container.querySelector("#ps-quick-shp").onclick = () => addShapeLayer(state.shapeToolType);
    container.querySelector("#ps-quick-pnt").onclick = () => { pushUndo(); ensurePaintLayer(true); setTool("brush"); renderLayersUI(); };

    // Zoom controls
    function applyZoom() {
      cv.style.transform = `scale(${state.zoom})`;
      container.querySelector("#ps-z-val").textContent = `${Math.round(state.zoom * 100)}%`;
    }
    container.querySelector("#ps-z-in").onclick = () => { state.zoom = Math.min(2.5, state.zoom + 0.15); applyZoom(); };
    container.querySelector("#ps-z-out").onclick = () => { state.zoom = Math.max(0.4, state.zoom - 0.15); applyZoom(); };
    container.querySelector("#ps-z-fit").onclick = () => { state.zoom = 1; applyZoom(); };

    // Upload Image & Neural AI Cutout
    container.querySelector("#ps-upload-img").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => addImageLayer(r.result, f.name.slice(0, 18), false);
      r.readAsDataURL(f);
      e.target.value = "";
    };
    container.querySelector("#ps-upload-cutout").onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (window.EA_TOAST) window.EA_TOAST("RUNNING NEURAL U2-NET AI CUTOUT...");
      try {
        const fd = new FormData();
        fd.append("file", f); fd.append("bg_hex", "transparent"); fd.append("edge_trim", "1"); fd.append("feather", "1.5");
        const res = await fetch("/api/v1/tools/remove-bg", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Cutout failed");
        addImageLayer(`${data.file_base}/${data.output_relpath}`, `Cutout: ${f.name.slice(0, 14)}`, false);
        if (window.EA_TOAST) window.EA_TOAST("✓ AI CUTOUT DROPPED ONTO CANVAS!");
      } catch (err) {
        if (window.EA_TOAST) window.EA_TOAST(`Cutout Error: ${err.message}`);
      }
      e.target.value = "";
    };

    // Hero frame picker
    container.querySelectorAll("[data-ps-frame]").forEach((imgEl) => imgEl.onclick = () => {
      container.querySelectorAll("[data-ps-frame]").forEach((x) => x.classList.remove("selected"));
      imgEl.classList.add("selected");
      addImageLayer(imgEl.dataset.psFrame, "Video Hero Frame", true);
    });

    // Save / Load Editable .EAPS Project & Export Clean PNG / JPG / WebP (WITHOUT UI bounding boxes!)
    container.querySelector("#ps-save-proj").onclick = () => {
      const blob = new Blob([serializeState()], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      const projTitle = (state.layers.find((l) => l.type === "text" && l.text)?.text || state.layers.find((l) => l.name)?.name || "Thumbnail Design").replace(/[<>:"/\\|?*]+/g, " ").trim().slice(0, 50) || "Thumbnail Design";
      a.download = `${projTitle}.eaps`;
      a.click();
    };
    container.querySelector("#ps-load-proj").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => { pushUndo(); restoreSnapshot(r.result); };
      r.readAsText(f);
      e.target.value = "";
    };

    function exportClean(mime, ext) {
      const exp = createOffscreenCanvas(state.width, state.height);
      renderComposite(exp.getContext("2d"), state.width, state.height, true);
      const a = document.createElement("a");
      a.href = exp.toDataURL(mime, 0.94);
      const thumbTitle = (state.layers.find((l) => l.type === "text" && l.text)?.text || state.layers.find((l) => l.name && !/^Background/i.test(l.name))?.name || "Thumbnail").replace(/[<>:"/\\|?*]+/g, " ").trim().slice(0, 50) || "Thumbnail";
      a.download = `${thumbTitle}.${ext}`;
      a.click();
      if (window.EA_TOAST) window.EA_TOAST(`✓ Exported ${ext.toUpperCase()} (${state.width}×${state.height})`);
    }
    container.querySelector("#ps-exp-png").onclick = () => exportClean("image/png", "png");
    container.querySelector("#ps-exp-jpg").onclick = () => exportClean("image/jpeg", "jpg");
    container.querySelector("#ps-exp-webp").onclick = () => exportClean("image/webp", "webp");

    // Keyboard shortcuts when working inside PS studio
    const shell = container.querySelector("#ps-pro-shell");
    shell.addEventListener("keydown", (e) => {
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "z" && !e.shiftKey) { e.preventDefault(); doUndo(); return; }
      if ((e.ctrlKey || e.metaKey) && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); doRedo(); return; }
      if ((e.ctrlKey || e.metaKey) && k === "d") { e.preventDefault(); container.querySelector("#ps-dup-ly").click(); return; }
      const map = { v: "move", c: "crop", x: "lasso", t: "text", u: "shape", b: "brush", e: "eraser", g: "gradient", i: "eyedropper" };
      if (map[k]) { e.preventDefault(); setTool(map[k]); return; }
      const sel = getSelected();
      if (!sel) return;
      if (k === "delete" || k === "backspace") {
        e.preventDefault(); pushUndo();
        state.layers = state.layers.filter((x) => x.id !== sel.id);
        state.selectedId = state.layers[state.layers.length - 1]?.id || null;
        renderAll();
      } else if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        if (k === "arrowup") sel.y -= step;
        if (k === "arrowdown") sel.y += step;
        if (k === "arrowleft") sel.x -= step;
        if (k === "arrowright") sel.x += step;
        drawCanvas();
      }
    });

    // Initial clean starter scene
    if (initialFrames.length) {
      addImageLayer(`${fileBase}/${initialFrames[0].relpath}`, "Video Hero Frame", true);
      addTextLayer("NEXT LEVEL EDIT", 0.5, 0.78, { fontFamily: "Bebas Neue", fontSize: 126, color: "#FFFFFF", strokeWidth: 12 });
    } else {
      applyTemplate("yt_impact");
    }
  };
})();
