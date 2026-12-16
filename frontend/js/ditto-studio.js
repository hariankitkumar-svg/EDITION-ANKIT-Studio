/**
 * EDITION ANKIT — Exact Ditto Reel Clone & Hinglish AI Video Director (`ditto-studio.js`)
 * Crystal-clear 4-Step Guided UX inside Reel Clone (#tool/reel_recreate):
 *   Step 1: Paste/Upload Reference Reel + Hinglish/English AI Prompt + Upload Your Clips/Photos
 *   Step 2: Review Deep Moment-by-Moment Video Analysis + ▶ Play & ✓ Tick Recommended Song
 *   Step 3: Visual Moment Editor — Drag on Canvas to Fix Out-of-Frame Clips, Replace Media,
 *           Edit Masks/Split-Screens, Replace & Style Detected/Prompt Texts & Fonts,
 *           Auto-Paste Visual FX, and Search/Import External Elements at Exact Positions
 *   Step 4: Real 1080p H.264 + AAC MP4 Render & Download (1:1 identical to live preview)
 */
(function () {
  "use strict";

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = (p = "id") => `${p}_${Math.random().toString(36).slice(2, 8)}`;
  const lerp = (a, b, t) => a + (b - a) * t;

  const FONTS = [
    "Impact",
    "Anton",
    "Bebas Neue",
    "Oswald",
    "Archivo Black",
    "Montserrat",
    "Syne",
    "Playfair Display",
    "Poppins",
    "Inter",
    "Space Grotesk",
  ];

  const FX_CATALOG = [
    { id: "zoom_in", label: "Punch-In Zoom" },
    { id: "zoom_out", label: "Smooth Pull-Out" },
    { id: "handheld_shake", label: "Camera Impact Shake" },
    { id: "white_flash", label: "White Flash Cut" },
    { id: "black_fade", label: "Cinema Black Fade" },
    { id: "rgb_split", label: "RGB Chromatic Split" },
    { id: "dream_glow", label: "Optical Dream Glow" },
    { id: "teal_orange", label: "Teal & Orange Cinema LUT" },
    { id: "warm_golden", label: "Warm Golden Film" },
    { id: "moody_contrast", label: "Moody High-Contrast" },
    { id: "vibrant_pop", label: "Vibrant Color Pop" },
    { id: "bw_noir", label: "B&W Cinema Noir" },
    { id: "vintage_sepia", label: "Vintage Retro Film" },
    { id: "film_grain", label: "35mm Film Grain" },
    { id: "vignette", label: "Optical Cinema Vignette" },
    { id: "speed_ramp", label: "Velocity Speed Ramp" },
    { id: "blur_focus", label: "Rack-Focus Blur Intro" },
    { id: "motion_blur", label: "Whip Motion Blur" },
    { id: "strobe", label: "Beat Strobe Pulse" },
  ];

  const TRANSITIONS = [
    { id: "none", label: "Hard Match Cut" },
    { id: "rect_window_expand", label: "Expanding Rectangular Window" },
    { id: "rect_mask_cut", label: "Rectangular Mask Cut" },
    { id: "v_split_cut", label: "Vertical Split Mask Cut" },
    { id: "h_split_cut", label: "Horizontal Split Mask Cut" },
    { id: "sliding_mask", label: "Sliding Mask Wipe" },
    { id: "center_out", label: "Center-Out Reveal" },
    { id: "edge_to_center", label: "Edge-to-Center Reveal" },
    { id: "diagonal_wipe", label: "Diagonal Mask Wipe" },
    { id: "multi_panel_reveal", label: "Multi-Panel Shutter" },
    { id: "multi_window", label: "Multi-Window Grid Reveal" },
    { id: "split_to_full", label: "Split-to-Full-Screen" },
    { id: "custom_mask", label: "Custom Diamond Mask" },
  ];

  const TEXT_EFFECTS = [
    { id: "pop_zoom", reveal: "none", label: "Pop Scale-In" },
    { id: "fade_smooth", reveal: "none", label: "Smooth Cinema Fade" },
    { id: "slide_up", reveal: "none", label: "Slide-Up Reveal" },
    { id: "tracking_expand", reveal: "none", label: "Cinema Tracking Expand" },
    { id: "neon_glow", reveal: "none", label: "Neon Coral/Color Glow" },
    { id: "none", reveal: "word", label: "Word-by-Word Build" },
    { id: "none", reveal: "word_cut", label: "Single-Word Rapid Cut" },
    { id: "none", reveal: "letter", label: "Typewriter Letter-by-Letter" },
  ];

  const PROMPT_CHIPS = [
    {
      label: "✦ Exact Ditto Reel Clone",
      text: "Iss reference reel ko exact ditto clone karo — har cut, mask, transition, color look aur text timing same rakho mere clips ke saath.",
    },
    {
      label: "🎓 College Event / Fest (Hinglish)",
      text: 'Mujhe college fest event ki ek professional energetic video banani hai, fast beat cuts, flash aur zoom effect lagao, starting mai "CAMPUS FEST 2026" aur end mai "MEMORIES FOREVER" text paste karna.',
    },
    {
      label: "🏔 Travel Mask & Typography",
      text: 'Cinematic travel montage banao expanding window mask, split screen aur text ke andar live video ("EXTRA DAY" aur "INTO THE WILD") ke saath.',
    },
    {
      label: "✨ Wedding / Celebration",
      text: 'Warm golden cinematic celebration reel banao smooth mask transitions, soft dream glow aur "PURE MAGIC" title ke saath.',
    },
    {
      label: "⚡ Attitude / High-Energy Beat",
      text: 'High-energy fast beat-synced edit banao camera shake, RGB glitch, white flash cuts aur bold "BUILT DIFFERENT" text ke saath.',
    },
  ];

  // ── Studio State ────────────────────────────────────────────────────────
  const st = {
    step: 1, // 1: Input, 2: Analysis & Song Picker, 3: Visual Moment Editor, 4: Export
    refMode: "upload", // 'upload' | 'url' | 'prompt_only'
    refFile: null,
    refFilePreviewUrl: "",
    refUrl: "",
    prompt: PROMPT_CHIPS[0].text,
    userMedia: [], // [{media_id, filename, kind, url, width, height, duration_sec}]
    analyzing: false,
    building: false,
    statusMsg: "",
    errorMsg: "",

    // Step 2 analysis & songs
    refAnalysis: null,
    promptPlan: null,
    songs: [],
    selectedSongIdx: 0,
    playingSongId: "",
    preparedSong: null, // {media_id, url, bpm, beat_times, title}
    aspect: "9:16",
    fps: 30,

    // Step 3 visual editor
    comp: null,
    editorTab: "moments", // 'moments' | 'texts' | 'fx_global'
    selectedLayerId: "",
    slotSubTab: "frame", // 'replace' | 'frame' | 'mask_fx' | 'addons'
    showRefCompare: false,
    elementResults: [],
    elementQuery: "",
    searchingElements: false,
    currentTime: 0,
    playing: false,
    historyUndo: [],
    historyRedo: [],

    // Step 4 export
    rendering: false,
    renderProgress: 0,
    renderResult: null,
  };

  let hostEl = null;
  let rafId = null;
  let lastTick = 0;
  let renderPoll = null;
  const mediaEls = {};
  const previewAudio = new Audio();
  previewAudio.crossOrigin = "anonymous";
  const timelineAudio = new Audio();
  timelineAudio.crossOrigin = "anonymous";

  // Persistent offscreen compositing canvases
  const layerBuf = document.createElement("canvas");
  const maskBuf = document.createElement("canvas");
  const singleMaskBuf = document.createElement("canvas");
  const invBuf = document.createElement("canvas");
  let canvasDrag = null;

  function ensureBuffers(W, H) {
    for (const c of [layerBuf, maskBuf, singleMaskBuf, invBuf]) {
      if (c.width !== W || c.height !== H) {
        c.width = W;
        c.height = H;
      }
    }
  }

  function ease(t, mode = "ease_in_out") {
    t = Math.max(0, Math.min(1, Number(t) || 0));
    const m = String(mode || "ease_in_out").toLowerCase();
    if (m === "linear") return t;
    if (m === "ease_out") return 1 - Math.pow(1 - t, 3);
    if (m === "ease_in") return t * t * t;
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function pushUndo() {
    if (!st.comp) return;
    st.historyUndo.push(JSON.stringify(st.comp));
    if (st.historyUndo.length > 35) st.historyUndo.shift();
    st.historyRedo = [];
  }

  function undo() {
    if (!st.historyUndo.length) return;
    st.historyRedo.push(JSON.stringify(st.comp));
    st.comp = JSON.parse(st.historyUndo.pop());
    render();
  }

  function redo() {
    if (!st.historyRedo.length) return;
    st.historyUndo.push(JSON.stringify(st.comp));
    st.comp = JSON.parse(st.historyRedo.pop());
    render();
  }

  function allKnownMedia() {
    const list = [...st.userMedia];
    if (st.refAnalysis?.ref_media_entry && !list.some((x) => x.media_id === st.refAnalysis.ref_media_entry.media_id)) {
      list.push(st.refAnalysis.ref_media_entry);
    }
    return list;
  }

  function registerMediaEntry(entry) {
    if (!entry || !entry.media_id) return;
    if (!st.userMedia.some((x) => x.media_id === entry.media_id)) {
      st.userMedia.unshift(entry);
    }
  }

  function getMediaEl(mediaId) {
    if (!mediaId) return null;
    if (mediaEls[mediaId]) return mediaEls[mediaId];
    const meta = allKnownMedia().find((m) => m.media_id === mediaId);
    const url = meta ? meta.url : `/api/v1/tools/montage/files/media/${mediaId}.png`;
    const kind = meta ? meta.kind : "image";
    if (kind === "image") {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => drawCanvas();
      img.src = url;
      mediaEls[mediaId] = { el: img, kind: "image", meta };
      return mediaEls[mediaId];
    }
    if (kind === "video") {
      const v = document.createElement("video");
      v.src = url;
      v.muted = true;
      v.playsInline = true;
      v.loop = true;
      v.preload = "auto";
      v.crossOrigin = "anonymous";
      v.addEventListener("loadeddata", () => drawCanvas(), { once: true });
      mediaEls[mediaId] = { el: v, kind: "video", meta };
      return mediaEls[mediaId];
    }
    return null;
  }

  // ── 1:1 Live Preview Renderer (Fit Modes + Rotation + Masks + 18 FX + Add-Ons + Texts) ──
  function computeMotionFx(effects, localT, lProg) {
    let scMul = 1, dx = 0, dy = 0, spdMul = 1;
    for (const item of effects || []) {
      const id = String(typeof item === "string" ? item : item?.id || "").toLowerCase();
      const amt = Math.max(0, Math.min(1.5, Number(item?.intensity ?? 0.75)));
      if (id === "zoom_in") scMul *= 1 + 0.20 * amt * ease(lProg, "ease_out");
      else if (id === "zoom_out") scMul *= 1 + 0.20 * amt * (1 - ease(lProg, "ease_out"));
      else if (id === "handheld_shake" || id === "shake") {
        const dec = Math.max(0.35, 1 - lProg * 0.55);
        scMul *= 1 + 0.04 * amt;
        dx += Math.sin(localT * 34) * 0.032 * amt * dec;
        dy += Math.cos(localT * 27) * 0.024 * amt * dec;
      } else if (id === "speed_ramp") {
        spdMul *= 1.55 - 0.95 * Math.sin(Math.PI * lProg);
      }
    }
    return { scMul, dx, dy, spdMul: Math.max(0.25, spdMul) };
  }

  function buildCanvasCssFilter(effects, localT, lDur) {
    const parts = [];
    for (const item of effects || []) {
      const id = String(typeof item === "string" ? item : item?.id || "").toLowerCase();
      const amt = Math.max(0, Math.min(1.5, Number(item?.intensity ?? 0.75)));
      if (!id || amt <= 0.01) continue;
      if (id === "bw_noir" || id === "bw") parts.push(`grayscale(${Math.round(Math.min(100, amt * 100))}%) contrast(${Math.round(100 + 25 * amt)}%)`);
      else if (id === "moody_contrast") parts.push(`contrast(${Math.round(100 + 28 * amt)}%) saturate(${Math.round(Math.max(55, 100 - 22 * amt))}%) brightness(96%)`);
      else if (id === "vibrant_pop") parts.push(`saturate(${Math.round(100 + 34 * amt)}%) contrast(105%)`);
      else if (id === "vintage_sepia") parts.push(`sepia(${Math.round(Math.min(100, amt * 75))}%)`);
      else if (id === "teal_orange") parts.push(`contrast(${Math.round(100 + 14 * amt)}%) saturate(${Math.round(100 + 16 * amt)}%)`);
      else if (id === "blur_focus") {
        const fd = Math.min(0.5, Math.max(0.18, lDur * 0.32));
        if (localT < fd) parts.push(`blur(${((1 - localT / fd) * 7 * amt).toFixed(1)}px)`);
      } else if (id === "motion_blur") {
        const md = Math.min(0.32, Math.max(0.14, lDur * 0.24));
        if (localT < md) parts.push(`blur(${((1 - localT / md) * 5 * amt).toFixed(1)}px)`);
      } else if (id === "strobe") {
        const p = 100 + Math.round(36 * amt * Math.max(0, Math.sin(localT * 28)));
        parts.push(`brightness(${p}%)`);
      }
    }
    return parts.length ? parts.join(" ") : "none";
  }

  function applyPostCanvasFx(ctx, W, H, effects, localT, lDur) {
    for (const item of effects || []) {
      const id = String(typeof item === "string" ? item : item?.id || "").toLowerCase();
      const amt = Math.max(0, Math.min(1.5, Number(item?.intensity ?? 0.75)));
      if (!id || amt <= 0.01) continue;

      if (id === "white_flash" || id === "flash") {
        const fd = Math.min(0.38, Math.max(0.14, lDur * 0.28));
        if (localT < fd) {
          const a = Math.pow(1 - localT / fd, 2.1) * Math.min(1, amt * 1.15);
          ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
          ctx.fillRect(0, 0, W, H);
        }
      } else if (id === "black_fade") {
        const fd = Math.min(0.45, Math.max(0.16, lDur * 0.30));
        if (localT < fd) {
          const a = 1 - Math.pow(localT / fd, 1.4);
          ctx.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`;
          ctx.fillRect(0, 0, W, H);
        }
      } else if (id === "warm_golden") {
        ctx.save();
        ctx.globalCompositeOperation = "overlay";
        ctx.fillStyle = `rgba(255,172,75,${(0.22 * amt).toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      } else if (id === "teal_orange") {
        ctx.save();
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, `rgba(255,145,65,${(0.14 * amt).toFixed(3)})`);
        g.addColorStop(1, `rgba(18,145,170,${(0.16 * amt).toFixed(3)})`);
        ctx.globalCompositeOperation = "overlay";
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      } else if (id === "dream_glow") {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.24 * amt;
        ctx.filter = "blur(8px)";
        ctx.drawImage(ctx.canvas, 0, 0);
        ctx.restore();
      } else if (id === "rgb_split") {
        const sh = Math.max(2, Math.round(W * 0.011 * amt));
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = 0.36 * amt;
        ctx.drawImage(ctx.canvas, sh, 0);
        ctx.drawImage(ctx.canvas, -sh, 0);
        ctx.restore();
      } else if (id === "vignette") {
        const rg = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.28, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.56);
        rg.addColorStop(0, "rgba(0,0,0,0)");
        rg.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, 0.62 * amt).toFixed(3)})`);
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, W, H);
      } else if (id === "film_grain") {
        ctx.save();
        ctx.fillStyle = `rgba(255,255,255,${(0.08 * amt).toFixed(3)})`;
        for (let i = 0; i < Math.round(90 * amt); i++) {
          ctx.fillRect((Math.random() * W) | 0, (Math.random() * H) | 0, 2, 2);
        }
        ctx.restore();
      }
    }
  }

  function drawMediaWithFit(ctx, mediaId, tSec, dx, dy, dw, dh, opts = {}) {
    const entry = getMediaEl(mediaId);
    if (!entry) {
      const g = ctx.createLinearGradient(dx, dy, dx + dw, dy + dh);
      g.addColorStop(0, "#1E293B");
      g.addColorStop(1, "#0F172A");
      ctx.fillStyle = g;
      ctx.fillRect(dx, dy, dw, dh);
      ctx.fillStyle = "rgba(255,255,255,0.42)";
      ctx.font = `700 ${Math.max(11, Math.round(dw * 0.045))}px Inter, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("+ REPLACE WITH YOUR CLIP / PHOTO", dx + dw * 0.5, dy + dh * 0.5);
      return;
    }

    const el = entry.el;
    let sw = 0, sh = 0;
    if (entry.kind === "image") {
      if (!el.complete || !el.naturalWidth) return;
      sw = el.naturalWidth; sh = el.naturalHeight;
    } else {
      if (el.readyState < 2) return;
      const dur = el.duration || entry.meta?.duration_sec || 5;
      const tgt = ((tSec % dur) + dur) % dur;
      if (Math.abs(el.currentTime - tgt) > 0.09 && !st.playing) {
        try { el.currentTime = tgt; } catch (_) {}
      } else if (st.playing) {
        if (Math.abs(el.currentTime - tgt) > 0.35) {
          try { el.currentTime = tgt; } catch (_) {}
        }
        if (el.paused) el.play().catch(() => {});
      }
      sw = el.videoWidth; sh = el.videoHeight;
    }
    if (!sw || !sh) return;

    const scale = Math.max(0.15, Number(opts.scale ?? 1));
    const panX = Number(opts.panX || 0);
    const panY = Number(opts.panY || 0);
    const fitMode = String(opts.fitMode || "cover").toLowerCase();
    const rotDeg = Number(opts.rotationDeg || 0);
    const flipH = Boolean(opts.flipH);
    const rot90 = Math.abs(Math.round(rotDeg) % 180) === 90;
    const effSw = rot90 ? sh : sw;
    const effSh = rot90 ? sw : sh;

    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, dy, dw, dh);
    ctx.clip();

    if (opts.cssFilter && opts.cssFilter !== "none") ctx.filter = opts.cssFilter;

    // 1. Out-of-Frame Blurred Cinema Backdrop when fit_mode === "contain_blur"
    if (fitMode === "contain_blur") {
      const bgFit = Math.max(dw / effSw, dh / effSh) * 1.12;
      const bw = effSw * bgFit, bh = effSh * bgFit;
      ctx.save();
      ctx.filter = `${opts.cssFilter && opts.cssFilter !== "none" ? opts.cssFilter + " " : ""}blur(14px) brightness(54%)`;
      ctx.drawImage(el, dx + (dw - bw) * 0.5, dy + (dh - bh) * 0.5, bw, bh);
      ctx.restore();
    } else if (fitMode === "contain") {
      ctx.fillStyle = st.comp?.background || "#07070A";
      ctx.fillRect(dx, dy, dw, dh);
    }

    const baseFit = fitMode === "contain_blur" || fitMode === "contain"
      ? Math.min(dw / effSw, dh / effSh)
      : Math.max(dw / effSw, dh / effSh);
    const fit = baseFit * scale;
    const drawW = sw * fit;
    const drawH = sh * fit;
    const centerX = dx + dw * 0.5 + panX * dw * 0.5;
    const centerY = dy + dh * 0.5 + panY * dh * 0.5;

    ctx.translate(centerX, centerY);
    if (rotDeg) ctx.rotate((rotDeg * Math.PI) / 180);
    if (flipH) ctx.scale(-1, 1);
    ctx.drawImage(el, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
  }

  function roundedRectPath(ctx, cx, cy, rw, rh, rad) {
    const x0 = cx - rw * 0.5, y0 = cy - rh * 0.5;
    const r = Math.max(0, Math.min(rad, rw * 0.5, rh * 0.5));
    if (r <= 0.5) { ctx.rect(x0, y0, Math.max(0, rw), Math.max(0, rh)); return; }
    ctx.moveTo(x0 + r, y0);
    ctx.arcTo(x0 + rw, y0, x0 + rw, y0 + rh, r);
    ctx.arcTo(x0 + rw, y0 + rh, x0, y0 + rh, r);
    ctx.arcTo(x0, y0 + rh, x0, y0, r);
    ctx.arcTo(x0, y0, x0 + rw, y0, r);
    ctx.closePath();
  }

  function rasterizeMask(mask, W, H, prog) {
    const sctx = singleMaskBuf.getContext("2d");
    sctx.clearRect(0, 0, W, H);
    const mtype = String(mask?.type || "rect").toLowerCase();
    if (!mtype || mtype === "none") {
      sctx.fillStyle = "#FFFFFF";
      sctx.fillRect(0, 0, W, H);
      return singleMaskBuf;
    }
    if (mtype === "custom_mask") {
      return rasterizeMask({ ...mask, type: mask.shape || "diamond", w: 0.12, h: 0.12, w_end: 1.65, h_end: 1.65, x_end: 0.5, y_end: 0.5, animate: true }, W, H, prog);
    }
    const animate = mask.animate !== false;
    const e = ease(animate ? prog : 0, mask.easing || "ease_in_out");
    const te = ease(prog, mask.easing || "ease_in_out");
    const x0 = Number(mask.x ?? mask.cx ?? 0.5), y0 = Number(mask.y ?? mask.cy ?? 0.5);
    const mx = lerp(x0, Number(mask.x_end ?? x0), e), my = lerp(y0, Number(mask.y_end ?? y0), e);
    const mw = lerp(Number(mask.w ?? 0.7), Number(mask.w_end ?? mask.w ?? 0.7), e);
    const mh = lerp(Number(mask.h ?? 0.6), Number(mask.h_end ?? mask.h ?? 0.6), e);
    const dir = String(mask.direction || "left_to_right").toLowerCase();
    const featherPx = Math.max(0, Number(mask.feather || 0)) * (W / 1080);

    sctx.save();
    if (featherPx > 0.35) sctx.filter = `blur(${featherPx.toFixed(2)}px)`;
    sctx.fillStyle = "#FFFFFF";
    sctx.beginPath();

    if (mtype === "rect" || mtype === "rounded_rect") {
      const rad = mtype === "rounded_rect" ? Math.min(W * mw, H * mh) * Math.max(0.04, Number(mask.radius || 0.08)) : Math.min(W, H) * Number(mask.radius || 0);
      roundedRectPath(sctx, W * mx, H * my, W * mw, H * mh, rad);
    } else if (mtype === "rect_mask_cut" || mtype === "rect_window_expand") {
      const sw = mtype.includes("window") ? 0.22 : 0.04;
      roundedRectPath(sctx, lerp(x0, 0.5, te) * W, lerp(y0, 0.5, te) * H, lerp(sw, 1, te) * W, lerp(sw, 1, te) * H, 0);
    } else if (mtype === "circle") {
      sctx.arc(W * mx, H * my, Math.max(1, Math.min(W * mw, H * mh) * 0.5), 0, Math.PI * 2);
    } else if (mtype === "diamond") {
      const cx = W * mx, cy = H * my, hw = W * mw * 0.5, hh = H * mh * 0.5;
      sctx.moveTo(cx, cy - hh); sctx.lineTo(cx + hw, cy); sctx.lineTo(cx, cy + hh); sctx.lineTo(cx - hw, cy); sctx.closePath();
    } else if (mtype === "v_split" || mtype === "v_split_cut") {
      const cx = W * x0, half = Math.max(cx, W - cx) * te;
      sctx.rect(cx - half, 0, half * 2, H);
    } else if (mtype === "h_split" || mtype === "h_split_cut") {
      const cy = H * y0, half = Math.max(cy, H - cy) * te;
      sctx.rect(0, cy - half, W, half * 2);
    } else if (mtype === "center_out") {
      const cx = W * x0, cy = H * y0;
      sctx.arc(cx, cy, Math.max(1, Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * te), 0, Math.PI * 2);
    } else if (mtype === "edge_to_center") {
      const bw = W * 0.5 * te;
      sctx.rect(0, 0, bw, H); sctx.rect(W - bw, 0, bw, H);
    } else if (mtype === "slide" || mtype === "sliding_mask") {
      if (dir === "right_to_left") sctx.rect(W * (1 - te), 0, W * te, H);
      else if (dir === "top_to_bottom") sctx.rect(0, 0, W, H * te);
      else if (dir === "bottom_to_top") sctx.rect(0, H * (1 - te), W, H * te);
      else sctx.rect(0, 0, W * te, H);
    } else if (mtype === "diagonal" || mtype === "diagonal_wipe") {
      const sp = te * 2.04;
      sctx.moveTo(0, 0); sctx.lineTo(W * sp, 0); sctx.lineTo(0, H * sp); sctx.closePath();
    } else if (mtype === "multi_panel" || mtype === "multi_panel_reveal") {
      for (let i = 0; i < 3; i++) {
        const pe = ease(Math.max(0, Math.min(1, (prog - i * 0.14) / 0.72)), "ease_out");
        sctx.rect((i * W) / 3, 0, W / 3 + 1, H * pe);
      }
    } else if (mtype === "multi_window") {
      for (const [wx, wy, ww, wh, dly] of [[0.26, 0.30, 0.42, 0.38, 0], [0.74, 0.34, 0.42, 0.38, 0.1], [0.5, 0.72, 0.82, 0.4, 0.18]]) {
        const pe = ease(Math.max(0, Math.min(1, (prog - dly) / (1 - dly))));
        roundedRectPath(sctx, lerp(wx, 0.5, pe) * W, lerp(wy, 0.5, pe) * H, lerp(ww * 0.25, 1.05, pe) * W, lerp(wh * 0.25, 1.05, pe) * H, 0);
      }
    } else if (mtype === "split_to_full") {
      const pw = W / 3;
      for (let i = 0; i < 3; i++) roundedRectPath(sctx, (i + 0.5) * pw, H * 0.5, lerp(pw * 0.42, pw * 1.04, te), lerp(H * 0.62, H, te), 0);
    } else {
      sctx.rect(0, 0, W, H);
    }
    sctx.fill();
    sctx.restore();

    if (mask.invert) {
      const ictx = invBuf.getContext("2d");
      ictx.clearRect(0, 0, W, H);
      ictx.fillStyle = "#FFFFFF";
      ictx.fillRect(0, 0, W, H);
      ictx.globalCompositeOperation = "destination-out";
      ictx.drawImage(singleMaskBuf, 0, 0);
      ictx.globalCompositeOperation = "source-over";
      sctx.clearRect(0, 0, W, H);
      sctx.globalAlpha = Math.max(0, Math.min(1, Number(mask.opacity ?? 1)));
      sctx.drawImage(invBuf, 0, 0);
      sctx.globalAlpha = 1;
    }
    return singleMaskBuf;
  }

  function resolveText(layer, lProg) {
    const txt = String(layer.text || "");
    const mode = String(layer.reveal || "none").toLowerCase();
    if (!txt || mode === "none") return txt;
    if (mode === "word") {
      const w = txt.split(/\s+/).filter(Boolean);
      return w.slice(0, Math.max(1, Math.ceil(Math.max(0.001, lProg) * w.length))).join(" ");
    }
    if (mode === "word_cut") {
      const w = txt.replace(/\n/g, " ").split(/\s+/).filter(Boolean);
      return w[Math.min(w.length - 1, Math.floor(lProg * w.length))] || "";
    }
    if (mode === "letter") {
      return txt.slice(0, Math.max(1, Math.ceil(Math.max(0.001, lProg) * txt.length)));
    }
    return txt;
  }

  function drawAddonElement(ctx, ad, localT, W, H) {
    const entry = getMediaEl(ad.media_id);
    if (!entry) return;
    const el = entry.el;
    let sw = 0, sh = 0;
    if (entry.kind === "image") {
      if (!el.complete || !el.naturalWidth) return;
      sw = el.naturalWidth; sh = el.naturalHeight;
    } else {
      if (el.readyState < 2) return;
      sw = el.videoWidth; sh = el.videoHeight;
    }
    if (!sw || !sh) return;
    const tw = Math.max(12, W * Math.max(0.04, Number(ad.scale ?? 0.28)));
    const th = sh * (tw / sw);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, Number(ad.opacity ?? 1)));
    const bm = String(ad.blend_mode || "normal").toLowerCase();
    if (bm === "add") ctx.globalCompositeOperation = "lighter";
    else if (["screen", "multiply", "overlay"].includes(bm)) ctx.globalCompositeOperation = bm;
    ctx.translate(W * Number(ad.x ?? 0.5), H * Number(ad.y ?? 0.5));
    if (ad.rotation_deg) ctx.rotate((Number(ad.rotation_deg) * Math.PI) / 180);
    ctx.drawImage(el, -tw * 0.5, -th * 0.5, tw, th);
    ctx.restore();
  }

  function drawCanvas() {
    const canvas = hostEl?.querySelector("#dt-canvas");
    if (!canvas || !st.comp) return;
    const W = canvas.width, H = canvas.height;
    ensureBuffers(W, H);
    const scaleRatio = W / Math.max(1, Number(st.comp.width || 1080));
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = st.comp.background || "#07070A";
    ctx.fillRect(0, 0, W, H);
    const octx = layerBuf.getContext("2d");

    for (const layer of st.comp.layers || []) {
      if (layer.hidden) continue;
      const s = Number(layer.start_sec ?? 0);
      const e = Number(layer.end_sec ?? st.comp.duration_sec);
      if (st.currentTime < s || st.currentTime > e) continue;
      const lDur = Math.max(0.04, e - s);
      const localT = st.currentTime - s;
      const lProg = Math.max(0, Math.min(1, localT / lDur));
      let lOp = Math.max(0, Math.min(1, Number(layer.opacity ?? 1)));

      octx.clearRect(0, 0, W, H);
      octx.save();

      if (layer.type === "video" || layer.type === "image") {
        const mfx = computeMotionFx(layer.effects, localT, lProg);
        const cssF = buildCanvasCssFilter(layer.effects, localT, lDur);
        drawMediaWithFit(
          octx,
          layer.media_id,
          Number(layer.offset_sec || 0) + localT * Math.max(0.1, Number(layer.speed ?? 1)) * mfx.spdMul,
          0, 0, W, H,
          {
            scale: Number(layer.scale ?? 1) * mfx.scMul,
            panX: Number(layer.pan_x || 0) + mfx.dx,
            panY: Number(layer.pan_y || 0) + mfx.dy,
            fitMode: layer.fit_mode || "cover",
            rotationDeg: layer.rotation_deg || 0,
            flipH: layer.flip_h || false,
            cssFilter: cssF,
          }
        );
        if (layer.media_id) applyPostCanvasFx(octx, W, H, layer.effects, localT, lDur);
        for (const ad of layer.addons || []) drawAddonElement(octx, ad, localT, W, H);
      } else if (layer.type === "split_screen") {
        const panels = layer.panels || [];
        const n = Math.max(1, panels.length);
        const gap = Math.max(0, Number(layer.gap_px ?? 8) * scaleRatio);
        const isHoriz = String(layer.layout || "").includes("horizontal");
        octx.fillStyle = layer.gap_color || "#08080B";
        octx.fillRect(0, 0, W, H);
        panels.forEach((p, pi) => {
          const x0 = isHoriz ? 0 : (pi * W) / n + (pi === 0 ? 0 : gap * 0.5);
          const x1 = isHoriz ? W : ((pi + 1) * W) / n - (pi === n - 1 ? 0 : gap * 0.5);
          const y0 = isHoriz ? (pi * H) / n + (pi === 0 ? 0 : gap * 0.5) : 0;
          const y1 = isHoriz ? ((pi + 1) * H) / n - (pi === n - 1 ? 0 : gap * 0.5) : H;
          drawMediaWithFit(octx, p.media_id, Number(p.offset_sec || 0) + localT, x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0), {
            scale: p.scale || 1.04,
            panX: p.pan_x || 0,
            panY: p.pan_y || 0,
            fitMode: p.fit_mode || "cover",
          });
        });
      } else if (layer.type === "text_mask" || layer.type === "text") {
        const txt = resolveText(layer, lProg);
        if (txt) {
          const tAnim = String(layer.text_anim || "none").toLowerCase();
          const animIn = Math.min(1, localT / Math.max(0.12, Math.min(0.38, lDur * 0.3)));
          const animOut = Math.min(1, (lDur - localT) / Math.max(0.1, Math.min(0.28, lDur * 0.22)));
          let ts = Number(layer.text_scale ?? 1);
          let yN = Number(layer.y ?? 0.5);
          let sp = Number(layer.letter_spacing ?? 4) * scaleRatio;
          if (tAnim === "pop_zoom") { ts *= 0.58 + 0.46 * ease(animIn, "ease_out"); lOp *= Math.min(1, animIn * 1.8); }
          else if (tAnim === "fade_smooth") lOp *= ease(animIn) * ease(animOut);
          else if (tAnim === "slide_up") { yN += (1 - ease(animIn, "ease_out")) * 0.055; lOp *= ease(animIn); }
          else if (tAnim === "tracking_expand") sp += ease(lProg, "ease_out") * 14 * scaleRatio;

          const fpx = Math.max(10, Number(layer.font_size || 96) * scaleRatio * ts);
          const lines = txt.split("\n");
          const lh = fpx * 1.14;
          const startY = H * yN - ((lines.length - 1) * lh) * 0.5;
          const xPx = W * Number(layer.x ?? 0.5);

          octx.font = `${layer.font_weight || 900} ${fpx.toFixed(1)}px "${layer.font || "Impact"}", Impact, sans-serif`;
          octx.textAlign = layer.align || "center";
          octx.textBaseline = "middle";
          if ("letterSpacing" in octx) { try { octx.letterSpacing = `${sp.toFixed(2)}px`; } catch (_) {} }

          if (layer.type === "text_mask") {
            octx.fillStyle = "#FFFFFF";
            lines.forEach((ln, i) => octx.fillText(ln, xPx, startY + i * lh));
            octx.globalCompositeOperation = "source-in";
            drawMediaWithFit(octx, layer.media_id, Number(layer.offset_sec || 0) + localT, 0, 0, W, H, {
              scale: layer.scale || 1.1,
              panX: layer.pan_x || 0,
              panY: layer.pan_y || 0,
            });
            octx.globalCompositeOperation = "source-over";
            if (Number(layer.stroke_width || 0) > 0) {
              octx.strokeStyle = layer.stroke_color || "#FFFFFF";
              octx.lineWidth = Math.max(1, Number(layer.stroke_width) * scaleRatio);
              lines.forEach((ln, i) => octx.strokeText(ln, xPx, startY + i * lh));
            }
          } else if (layer.knockout) {
            let maxW = 0;
            lines.forEach((ln) => { maxW = Math.max(maxW, octx.measureText(ln).width); });
            const pad = 34 * scaleRatio;
            octx.fillStyle = layer.knockout_bg || "#08080B";
            octx.globalAlpha = 0.9;
            octx.fillRect(xPx - maxW * 0.5 - pad * 1.8, H * yN - (lines.length * lh) * 0.5 - pad * 0.8, maxW + pad * 3.6, lines.length * lh + pad * 1.6);
            octx.globalAlpha = 1;
            octx.globalCompositeOperation = "destination-out";
            octx.fillStyle = "#FFFFFF";
            lines.forEach((ln, i) => octx.fillText(ln, xPx, startY + i * lh));
            octx.globalCompositeOperation = "source-over";
          } else {
            if (tAnim === "neon_glow") {
              octx.shadowColor = layer.color || "#FD7979";
              octx.shadowBlur = Math.max(10, fpx * 0.35);
            } else if (layer.shadow !== false) {
              octx.shadowColor = "rgba(0,0,0,0.7)";
              octx.shadowBlur = Math.max(3, fpx * 0.1);
              octx.shadowOffsetY = Math.max(2, fpx * 0.05);
            }
            if (!layer.outline_only) {
              octx.fillStyle = layer.color || "#FFFFFF";
              lines.forEach((ln, i) => octx.fillText(ln, xPx, startY + i * lh));
            }
            if (layer.outline_only || Number(layer.stroke_width || 0) > 0) {
              octx.strokeStyle = layer.outline_only ? layer.color || "#FFFFFF" : layer.stroke_color || "#000000";
              octx.lineWidth = Math.max(1, Number(layer.stroke_width || 3) * scaleRatio);
              octx.lineJoin = "round";
              lines.forEach((ln, i) => octx.strokeText(ln, xPx, startY + i * lh));
            }
          }
          if ("letterSpacing" in octx) { try { octx.letterSpacing = "0px"; } catch (_) {} }
        }
      } else if (layer.type === "addon") {
        drawAddonElement(octx, layer, localT, W, H);
      }

      // Apply layer masks & transition-in
      const masks = (layer.masks || []).filter((m) => m && m.type && m.type !== "none");
      const tr = layer.transition_in || {};
      const trActive = tr.type && tr.type !== "none" && Number(tr.duration_sec || 0) > 0.01 && localT < Number(tr.duration_sec);
      if (masks.length || trActive) {
        const mctx = maskBuf.getContext("2d");
        mctx.clearRect(0, 0, W, H);
        if (!masks.length) {
          mctx.fillStyle = "#FFFFFF";
          mctx.fillRect(0, 0, W, H);
        } else {
          masks.forEach((m, mi) => {
            const sb = rasterizeMask(m, W, H, lProg);
            mctx.globalCompositeOperation = mi === 0 ? "source-over" : "destination-in";
            mctx.drawImage(sb, 0, 0);
          });
          mctx.globalCompositeOperation = "source-over";
        }
        if (trActive) {
          const sb = rasterizeMask(tr, W, H, localT / Number(tr.duration_sec));
          mctx.globalCompositeOperation = "destination-in";
          mctx.drawImage(sb, 0, 0);
          mctx.globalCompositeOperation = "source-over";
        }
        octx.globalCompositeOperation = "destination-in";
        octx.drawImage(maskBuf, 0, 0);
        octx.globalCompositeOperation = "source-over";
      }

      octx.restore();
      ctx.save();
      ctx.globalAlpha = lOp;
      ctx.drawImage(layerBuf, 0, 0);
      ctx.restore();
    }

    if (st.comp.global_effects?.length) {
      applyPostCanvasFx(ctx, W, H, st.comp.global_effects, st.currentTime, st.comp.duration_sec);
    }

    const tc = hostEl?.querySelector("#dt-tc");
    if (tc) tc.textContent = `${st.currentTime.toFixed(2)}s / ${Number(st.comp.duration_sec).toFixed(2)}s`;
    const scrub = hostEl?.querySelector("#dt-scrub");
    if (scrub && !scrub.matches(":active")) scrub.value = String(st.currentTime);
  }

  function tick(ts) {
    if (!st.playing || !st.comp) return;
    if (!lastTick) lastTick = ts;
    const dt = (ts - lastTick) / 1000;
    lastTick = ts;
    st.currentTime += dt;
    if (st.currentTime > Number(st.comp.duration_sec)) {
      st.currentTime = 0;
      if (timelineAudio.src) { try { timelineAudio.currentTime = 0; } catch (_) {} }
    }
    drawCanvas();
    const refVid = hostEl?.querySelector("#dt-ref-compare-vid");
    if (refVid && Math.abs(refVid.currentTime - st.currentTime) > 0.35) {
      try { refVid.currentTime = st.currentTime; } catch (_) {}
    }
    rafId = requestAnimationFrame(tick);
  }

  function setPlaying(play) {
    st.playing = play;
    lastTick = 0;
    const btn = hostEl?.querySelector("#dt-play-btn");
    if (btn) btn.textContent = st.playing ? "❚❚ Pause" : "▶ Play Preview";
    if (st.playing) {
      previewAudio.pause();
      if (st.preparedSong?.url) {
        if (timelineAudio.src !== new URL(st.preparedSong.url, location.origin).href) {
          timelineAudio.src = st.preparedSong.url;
        }
        try { timelineAudio.currentTime = st.currentTime; } catch (_) {}
        timelineAudio.play().catch(() => {});
      }
      const refVid = hostEl?.querySelector("#dt-ref-compare-vid");
      if (refVid) { try { refVid.currentTime = st.currentTime; refVid.play().catch(() => {}); } catch (_) {} }
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(tick);
    } else {
      timelineAudio.pause();
      hostEl?.querySelector("#dt-ref-compare-vid")?.pause();
      Object.values(mediaEls).forEach((x) => { if (x.kind === "video") x.el.pause(); });
      if (rafId) cancelAnimationFrame(rafId);
    }
  }

  // ── API Actions ─────────────────────────────────────────────────────────
  async function uploadUserClips(files) {
    if (!files.length) return;
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    st.statusMsg = `Uploading ${files.length} clip(s) / photo(s)...`;
    render();
    try {
      const res = await fetch("/api/v1/tools/montage/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");
      (data.items || []).forEach(registerMediaEntry);
      st.statusMsg = `✓ Added ${data.items.length} file(s)!`;
    } catch (err) {
      st.errorMsg = err.message;
    }
    render();
  }

  async function runStep1Analyze() {
    st.errorMsg = "";
    const hasRefFile = st.refMode === "upload" && st.refFile;
    const hasRefUrl = st.refMode === "url" && st.refUrl.trim();
    const hasPrompt = st.prompt.trim().length > 0;
    if (!hasRefFile && !hasRefUrl && !hasPrompt) {
      st.errorMsg = "Reference Reel upload/link dalein YA AI Prompt likhein!";
      render();
      return;
    }
    st.analyzing = true;
    st.statusMsg = hasRefFile || hasRefUrl
      ? "Deep frame-by-frame analysis chal raha hai (Cuts, Masks, On-Screen Texts, Effects & Matching Songs)..."
      : "AI Director aapka Hinglish/English prompt samajh kar matching playable songs dhund raha hai...";
    render();

    try {
      const fd = new FormData();
      if (hasRefFile) fd.append("ref_file", st.refFile);
      if (hasRefUrl) fd.append("ref_url", st.refUrl.trim());
      fd.append("prompt", st.prompt.trim());

      const res = await fetch("/api/v1/tools/ditto/analyze", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Analysis failed");

      st.refAnalysis = data.ref_analysis;
      if (st.refAnalysis?.video_meta?.aspect) st.aspect = st.refAnalysis.video_meta.aspect;
      st.promptPlan = data.prompt_plan;
      st.songs = data.recommended_songs || [];
      st.selectedSongIdx = 0;
      st.step = 2;
      st.statusMsg = "";
    } catch (err) {
      st.errorMsg = err.message;
    } finally {
      st.analyzing = false;
      render();
    }
  }

  async function searchCustomSongs(q) {
    if (!q.trim()) return;
    st.statusMsg = `Searching playable songs for "${q}"...`;
    render();
    try {
      const res = await fetch(`/api/v1/tools/ditto/search-songs?q=${encodeURIComponent(q.trim())}`);
      const data = await res.json();
      if (Array.isArray(data.items) && data.items.length) {
        const refOpt = st.songs.find((s) => s.source === "Reference Reel");
        st.songs = refOpt ? [refOpt, ...data.items] : data.items;
        st.selectedSongIdx = refOpt ? 1 : 0;
      }
      st.statusMsg = "";
    } catch (err) {
      st.errorMsg = err.message;
    }
    render();
  }

  function toggleSongPreview(song) {
    setPlaying(false);
    if (st.playingSongId === song.song_id && !previewAudio.paused) {
      previewAudio.pause();
      st.playingSongId = "";
      render();
      return;
    }
    previewAudio.src = song.preview_url;
    st.playingSongId = song.song_id;
    previewAudio.play().catch(() => {});
    previewAudio.onended = () => { st.playingSongId = ""; render(); };
    render();
  }

  async function runStep2BuildTimeline() {
    previewAudio.pause();
    st.playingSongId = "";
    st.building = true;
    st.errorMsg = "";
    st.statusMsg = "Selected song ke beats analyse karke aapke clips, masks, effects aur texts auto-assemble ho rahe hain...";
    render();

    try {
      const chosen = st.songs[st.selectedSongIdx];
      let audioId = "";
      let beats = st.refAnalysis?.beat_times || [];

      if (chosen) {
        const sRes = await fetch("/api/v1/tools/ditto/select-song", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            preview_url: chosen.preview_url || "",
            download_query: chosen.download_query || "",
            title: chosen.title || "Selected Song",
            local_media_id: chosen.local_media_id || "",
            full_track: false,
          }),
        });
        const sData = await sRes.json();
        if (!sRes.ok) throw new Error(sData.detail || "Song load failed");
        st.preparedSong = sData;
        audioId = sData.media_id;
        if (Array.isArray(sData.beat_times) && sData.beat_times.length) beats = sData.beat_times;
      }

      const bRes = await fetch("/api/v1/tools/ditto/build-composition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ref_analysis: st.refAnalysis,
          prompt_plan: st.promptPlan,
          user_media: st.userMedia,
          audio_media_id: audioId,
          beat_times: beats,
          aspect: st.aspect,
          fps: st.fps,
        }),
      });
      const bData = await bRes.json();
      if (!bRes.ok) throw new Error(bData.detail || "Timeline build failed");

      st.comp = bData.composition;
      const firstMoment = (st.comp.layers || []).find((l) => l.type === "video" || l.type === "split_screen");
      st.selectedLayerId = firstMoment?.id || st.comp.layers?.[0]?.id || "";
      st.currentTime = 0;
      st.step = 3;
      st.statusMsg = "";
      // Preload studio cinema overlays for instant Add-On tab
      fetchElements("");
    } catch (err) {
      st.errorMsg = err.message;
    } finally {
      st.building = false;
      render();
    }
  }

  async function fetchElements(q) {
    st.searchingElements = true;
    st.elementQuery = q;
    if (st.step === 3 && st.slotSubTab === "addons") render();
    try {
      const res = await fetch(`/api/v1/tools/ditto/search-elements?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      st.elementResults = data.items || [];
    } catch (_) {}
    st.searchingElements = false;
    if (st.step === 3) render();
  }

  async function pasteExternalElementIntoSlot(elItem, targetLayer) {
    if (!targetLayer) return;
    st.statusMsg = `Importing "${elItem.title}" into ${targetLayer.name}...`;
    render();
    try {
      const res = await fetch("/api/v1/tools/ditto/import-element", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          download_url: elItem.download_url || "",
          title: elItem.title || "Element",
          local_media_id: elItem.local_media_id || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Element import failed");
      registerMediaEntry(data.item);
      pushUndo();
      if (!Array.isArray(targetLayer.addons)) targetLayer.addons = [];
      targetLayer.addons.push({
        id: uid("ad"),
        title: elItem.title,
        media_id: data.item.media_id,
        x: 0.5,
        y: 0.5,
        scale: elItem.local_media_id === "fx_rec_hud" || elItem.local_media_id === "fx_film_frame" || elItem.local_media_id === "fx_warm_leak" ? 1.0 : 0.34,
        rotation_deg: 0,
        opacity: 0.95,
        blend_mode: elItem.local_media_id === "fx_warm_leak" || elItem.local_media_id === "fx_bokeh_dust" ? "screen" : "normal",
      });
      st.statusMsg = `✓ Pasted "${elItem.title}" into ${targetLayer.name}! Drag on preview or use sliders to position.`;
    } catch (err) {
      st.errorMsg = err.message;
    }
    render();
  }

  async function runStep4RenderMP4() {
    if (!st.comp) return;
    setPlaying(false);
    st.step = 4;
    st.rendering = true;
    st.renderProgress = 2;
    st.renderResult = null;
    st.errorMsg = "";
    render();

    const titleHint = st.refAnalysis?.ref_media_entry?.filename || st.userMedia[0]?.filename || st.comp.title || "Ditto Reel";
    try {
      const res = await fetch("/api/v1/tools/montage/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ composition: st.comp, title: titleHint }),
      });
      const job = await res.json();
      if (!res.ok) throw new Error(job.detail || "Render failed to start");

      if (renderPoll) clearInterval(renderPoll);
      renderPoll = setInterval(async () => {
        try {
          const sr = await fetch(`/api/v1/tools/montage/render/${job.render_id}`);
          const sj = await sr.json();
          st.renderProgress = sj.progress || st.renderProgress;
          const bar = hostEl?.querySelector("#dt-render-bar");
          const lbl = hostEl?.querySelector("#dt-render-pct");
          if (bar) bar.style.width = `${st.renderProgress}%`;
          if (lbl) lbl.textContent = `${st.renderProgress}%`;

          if (sj.status === "completed") {
            clearInterval(renderPoll);
            st.rendering = false;
            st.renderResult = sj;
            if (window.EA_PIPELINE?.publish) {
              window.EA_PIPELINE.publish({ url: sj.output_url, kind: "video", label: sj.download_name || "Ditto Reel.mp4" });
            }
            render();
          } else if (sj.status === "failed") {
            clearInterval(renderPoll);
            st.rendering = false;
            st.errorMsg = sj.error || "Render failed";
            render();
          }
        } catch (_) {}
      }, 550);
    } catch (err) {
      st.rendering = false;
      st.errorMsg = err.message;
      render();
    }
  }

  // ── UI Rendering (Clean 4-Step Matte Ceramic Soft-3D Studio) ────────────
  function momentLayers() {
    return (st.comp?.layers || []).filter((l) => l.type === "video" || l.type === "image" || l.type === "split_screen");
  }

  function textLayers() {
    return (st.comp?.layers || []).filter((l) => l.type === "text" || l.type === "text_mask");
  }

  function render() {
    if (!hostEl) return;

    const stepperHTML = `
      <div class="dt-stepper">
        ${[
          [1, "1. Reel / Prompt & Clips", "Upload reel or write Hinglish prompt"],
          [2, "2. Analysis & Pick Song", "Review blueprint · ▶ Play & ✓ Tick song"],
          [3, "3. Visual Moment Editor", "Fix frame, replace clips, texts, masks & FX"],
          [4, "4. Export 1080p Video", "Real H.264 + AAC MP4 download"],
        ]
          .map(([num, title, sub]) => {
            const canJump = num === 1 || (num === 2 && (st.refAnalysis || st.songs.length)) || (num >= 3 && st.comp);
            return `<button type="button" class="dt-step-pill ${st.step === num ? "active" : ""} ${st.step > num ? "done" : ""}" data-dt-step="${num}" ${canJump ? "" : "disabled"}>
              <span class="dt-step-num">${st.step > num ? "✓" : num}</span>
              <span class="dt-step-txt"><strong>${title}</strong><small>${sub}</small></span>
            </button>`;
          })
          .join("")}
      </div>`;

    let bodyHTML = "";

    // ── STEP 1: INPUT REFERENCE REEL / HINGLISH PROMPT + USER MEDIA ──
    if (st.step === 1) {
      bodyHTML = `
        <div class="dt-two-col">
          <div class="dt-card">
            <div class="dt-card-head">
              <div>
                <span class="dt-tag mono">PART A · REFERENCE REEL OR AI PROMPT</span>
                <h3>Clone Any Reel Exact Ditto — Or Create From Prompt</h3>
              </div>
            </div>
            <div class="dt-pill-tabs">
              <button type="button" class="dt-pill ${st.refMode === "upload" ? "active" : ""}" data-ref-mode="upload">↑ Upload Reference Reel</button>
              <button type="button" class="dt-pill ${st.refMode === "url" ? "active" : ""}" data-ref-mode="url">🔗 Paste Reel Link</button>
              <button type="button" class="dt-pill ${st.refMode === "prompt_only" ? "active" : ""}" data-ref-mode="prompt_only">✦ Prompt Only (No Reel)</button>
            </div>

            ${
              st.refMode === "upload"
                ? `<label class="dt-dropzone">
                    <input type="file" id="dt-ref-file" accept="video/*" hidden />
                    <span class="dt-drop-badge">↑ UPLOAD REFERENCE REEL</span>
                    <strong>${st.refFile ? esc(st.refFile.name) : "Click to select the Reel video you want to clone exact ditto"}</strong>
                    <small class="mono">Analyses every single cut, window mask, split-screen, on-screen text timing, font &amp; visual effect</small>
                  </label>
                  ${st.refFilePreviewUrl ? `<video src="${esc(st.refFilePreviewUrl)}" controls muted playsinline style="max-height:190px; border-radius:14px; background:#000; align-self:center;"></video>` : ""}`
                : st.refMode === "url"
                ? `<input type="url" id="dt-ref-url" class="tk-input" value="${esc(st.refUrl)}" placeholder="Paste Instagram Reel, YouTube Short, Facebook or direct .mp4 URL (https://...)" />
                   <small class="mono text-muted" style="font-size:.7rem;">Tip: Agar koi Instagram Reel private ho, to 'Upload Reference Reel' tab use karein.</small>`
                : `<div class="dt-info-note mono">AI Director Mode: Aap bas neeche Hinglish ya English mai likhein kaisi video chahiye — AI khud best songs suggest karega, beats nikalega, aur aapke clips + texts set kar dega!</div>`
            }

            <label class="dt-field" style="margin-top:6px;">
              <span class="mono" style="font-weight:800; font-size:.72rem;">DESCRIBE YOUR VIDEO (HINGLISH OR ENGLISH SUPPORTED)</span>
              <textarea id="dt-prompt" rows="4" class="tk-input" placeholder='Example: College event ki professional energetic video banao, starting mai "TECHFEST 2026" aur end mai "MEMORIES" text paste karna...'>${esc(st.prompt)}</textarea>
            </label>
            <div style="display:flex; flex-wrap:wrap; gap:6px;">
              ${PROMPT_CHIPS.map((c, idx) => `<button type="button" class="btn-soft btn-xs" data-pchip="${idx}">${esc(c.label)}</button>`).join("")}
            </div>
          </div>

          <div class="dt-card">
            <div class="dt-card-head">
              <div>
                <span class="dt-tag mono">PART B · YOUR CLIPS &amp; PHOTOS</span>
                <h3>Add Your Videos &amp; Photos to Put Inside</h3>
              </div>
              <label class="btn-cobalt btn-sm" style="cursor:pointer;">
                <input type="file" id="dt-user-files" multiple accept="video/*,image/*" hidden />
                + Add Clips / Photos
              </label>
            </div>
            <p class="text-muted" style="font-size:.78rem; margin:0;">Upload multiple videos or photos. Agar koi photo/video frame se bahar ja rahi hogi, Step 3 mai 1-click <strong>Fit Inside Frame</strong> aur manual drag-crop milega (aap baad mai bhi clips replace kar sakte hain).</p>
            <div class="dt-media-grid">
              ${
                st.userMedia.length
                  ? st.userMedia
                      .map(
                        (m, idx) => `
                  <div class="dt-media-chip">
                    <span class="dt-m-badge mono">${esc(m.kind)}</span>
                    <strong title="${esc(m.filename)}">${esc(m.filename)}</strong>
                    <small class="mono">${m.width || ""}×${m.height || ""}</small>
                    <button type="button" class="btn-soft btn-xs" data-rm-um="${idx}" title="Remove">✕</button>
                  </div>`
                      )
                      .join("")
                  : `<div class="dt-empty-well mono">Abhi koi custom clip add nahi ki hai — yaha apne event/travel photos &amp; videos add karein (ya pehle Reference Reel analyse kar lein).</div>`
              }
            </div>
          </div>
        </div>

        <div class="dt-cta-bar">
          <button type="button" class="dt-big-cta" id="dt-btn-analyze" ${st.analyzing ? "disabled" : ""}>
            ${st.analyzing ? "⏳ Deep Analysing Video & Finding Matching Songs..." : "✦ Step 1 → Deep Analyse Video & Suggest Best Songs"}
          </button>
        </div>`;
    }

    // ── STEP 2: DEEP ANALYSIS REPORT & PLAYABLE SONG TICK-PICKER ──
    else if (st.step === 2) {
      const ra = st.refAnalysis;
      const pp = st.promptPlan || {};
      bodyHTML = `
        ${
          ra
            ? `<div class="dt-card">
                <div class="dt-card-head">
                  <div>
                    <span class="dt-tag mono">DEEP FRAME-BY-FRAME REEL BLUEPRINT READY</span>
                    <h3>Every Moment, Mask, On-Screen Text &amp; Effect Detected</h3>
                  </div>
                  <button type="button" class="btn-soft btn-xs" data-dt-step="1">← Change Input</button>
                </div>
                <div class="dt-stat-strip">
                  <div class="dt-stat"><strong>${ra.summary.moments_count}</strong><span>Exact Moments / Cuts</span></div>
                  <div class="dt-stat"><strong>${ra.summary.masks_detected + ra.summary.splits_detected}</strong><span>Masks &amp; Split-Screens</span></div>
                  <div class="dt-stat"><strong>${ra.summary.texts_detected}</strong><span>Tracked Texts &amp; Fonts</span></div>
                  <div class="dt-stat"><strong>${ra.summary.effects_detected}</strong><span>Auto-Cloned Visual FX</span></div>
                  <div class="dt-stat"><strong>${ra.summary.bpm}</strong><span>Detected BPM</span></div>
                </div>
                <div class="dt-thumbs-strip">
                  ${(ra.moments || [])
                    .map(
                      (m) => `
                    <div class="dt-mom-mini">
                      <img src="${esc(m.thumb_url)}" alt="${esc(m.name)}" />
                      <div class="dt-mom-mini-meta">
                        <strong>${esc(m.name)} · ${m.start_sec.toFixed(1)}–${m.end_sec.toFixed(1)}s</strong>
                        <span>${esc(m.layout_badge)}${m.effects?.length ? " · " + esc(m.effects.map((f) => f.label).slice(0, 2).join(", ")) : ""}</span>
                      </div>
                    </div>`
                    )
                    .join("")}
                </div>
              </div>`
            : `<div class="dt-card">
                <div class="dt-card-head">
                  <div>
                    <span class="dt-tag mono">AI PROMPT DIRECTOR PLAN</span>
                    <h3>Theme: ${esc(pp.theme_label || "Custom AI Edit")} · Pacing: ${esc((pp.pacing || "medium").toUpperCase())}</h3>
                  </div>
                  <button type="button" class="btn-soft btn-xs" data-dt-step="1">← Edit Prompt / Clips</button>
                </div>
                <div class="mono text-muted" style="font-size:.75rem;">
                  Auto-Texts Ready to Place: <strong>${esc((pp.texts || []).join("  ·  "))}</strong>
                </div>
              </div>`
        }

        <div class="dt-card">
          <div class="dt-card-head" style="flex-wrap:wrap; gap:10px;">
            <div>
              <span class="dt-tag mono">CHOOSE YOUR SOUNDTRACK · PLAY &amp; TICK</span>
              <h3>Play Preview &amp; Tick (✓) the Best Song for Your Video</h3>
            </div>
            <div style="display:flex; gap:6px; align-items:center;">
              <input type="search" id="dt-song-q" class="tk-input" placeholder="Search any Hindi / English / Phonk song..." style="width:250px;" />
              <button type="button" class="btn-soft btn-sm" id="dt-song-search-btn">Search Song</button>
            </div>
          </div>

          <div class="dt-song-grid">
            ${st.songs
              .map((s, idx) => {
                const ticked = idx === st.selectedSongIdx;
                const isPlaying = st.playingSongId === s.song_id;
                return `
                <div class="dt-song-card ${ticked ? "ticked" : ""}" data-tick-song="${idx}">
                  <button type="button" class="dt-song-play ${isPlaying ? "playing" : ""}" data-play-song="${idx}" title="Play / Pause Audio Preview">
                    ${isPlaying ? "❚❚" : "▶"}
                  </button>
                  <div style="flex:1; min-width:0;">
                    <strong style="display:block; font-size:.82rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(s.title)}</strong>
                    <small class="text-muted" style="display:block; font-size:.72rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(s.artist)} · ${esc(s.vibe)}</small>
                  </div>
                  <span class="mono" style="font-size:.68rem; color:#666;">${esc(s.duration_str || "")}</span>
                  <button type="button" class="dt-tick-btn ${ticked ? "active" : ""}" data-tick-song="${idx}">
                    ${ticked ? "✓ Ticked" : "Select"}
                  </button>
                </div>`;
              })
              .join("")}
          </div>

          <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap; margin-top:6px;">
            <label class="mono" style="font-size:.72rem; display:flex; align-items:center; gap:6px;">FORMAT:
              <select id="dt-aspect" class="tk-select" style="width:auto;">
                <option value="9:16" ${st.aspect === "9:16" ? "selected" : ""}>9:16 Vertical Reel (1080×1920)</option>
                <option value="16:9" ${st.aspect === "16:9" ? "selected" : ""}>16:9 Landscape Event (1920×1080)</option>
                <option value="1:1" ${st.aspect === "1:1" ? "selected" : ""}>1:1 Square (1080×1080)</option>
              </select>
            </label>
            <label class="mono" style="font-size:.72rem; display:flex; align-items:center; gap:6px;">FRAME RATE:
              <select id="dt-fps" class="tk-select" style="width:auto;">
                <option value="30" ${st.fps === 30 ? "selected" : ""}>30 FPS</option>
                <option value="60" ${st.fps === 60 ? "selected" : ""}>60 FPS Smooth</option>
                <option value="24" ${st.fps === 24 ? "selected" : ""}>24 FPS Cinema</option>
              </select>
            </label>
            <label class="btn-soft btn-xs" style="cursor:pointer; margin-left:auto;">
              <input type="file" id="dt-more-clips-s2" multiple accept="video/*,image/*" hidden />
              + Upload More Clips (${st.userMedia.length} Ready)
            </label>
          </div>
        </div>

        <div class="dt-cta-bar">
          <button type="button" class="dt-big-cta" id="dt-btn-build" ${st.building ? "disabled" : ""}>
            ${st.building ? "⏳ Syncing Cuts, Masks, Effects & Texts to Song Beats..." : "✦ Step 2 → Auto-Adjust Clips to Song & Open Visual Editor"}
          </button>
        </div>`;
    }

    // ── STEP 3: VISUAL MOMENT EDITOR (LIVE DRAGGABLE CANVAS + SIMPLE CARDS) ──
    else if (st.step === 3 && st.comp) {
      const isLand = st.comp.width > st.comp.height;
      const isSq = st.comp.width === st.comp.height;
      const cw = isLand ? 540 : isSq ? 380 : 300;
      const ch = isLand ? 304 : isSq ? 380 : 533;
      const moments = momentLayers();
      const texts = textLayers();
      const sel = (st.comp.layers || []).find((l) => l.id === st.selectedLayerId) || moments[0] || st.comp.layers[0];

      bodyHTML = `
        <div class="dt-editor-grid">
          <!-- LEFT: BIG LIVE INTERACTIVE PREVIEW CANVAS -->
          <div class="dt-preview-stage">
            <div style="display:flex; justify-content:space-between; align-items:center; width:100%; flex-wrap:wrap; gap:6px;">
              <span class="mono" style="font-size:.68rem; font-weight:800;">LIVE PREVIEW · DRAG ON VIDEO TO RE-FRAME OR MOVE TEXT</span>
              <div style="display:flex; gap:5px;">
                ${st.refAnalysis?.video_meta?.ref_video_url ? `<button type="button" class="btn-soft btn-xs" id="dt-toggle-compare">${st.showRefCompare ? "Hide Reference" : "Compare Original"}</button>` : ""}
                <button type="button" class="btn-soft btn-xs" id="dt-undo" ${st.historyUndo.length ? "" : "disabled"}>↶ Undo</button>
                <button type="button" class="btn-soft btn-xs" id="dt-redo" ${st.historyRedo.length ? "" : "disabled"}>↷ Redo</button>
              </div>
            </div>

            <div style="display:flex; gap:12px; align-items:center; justify-content:center; flex-wrap:wrap;">
              ${
                st.showRefCompare && st.refAnalysis?.video_meta?.ref_video_url
                  ? `<div style="display:flex; flex-direction:column; align-items:center; gap:4px;">
                      <span class="mono" style="font-size:.63rem;">REFERENCE REEL</span>
                      <video id="dt-ref-compare-vid" src="${esc(st.refAnalysis.video_meta.ref_video_url)}" muted loop playsinline style="width:${Math.round(cw * 0.72)}px; height:${Math.round(ch * 0.72)}px; object-fit:cover; border-radius:14px; background:#000;"></video>
                    </div>`
                  : ""
              }
              <div class="dt-canvas-box" title="Drag directly on canvas to fix out-of-frame clip position or move selected text / sticker!">
                <canvas id="dt-canvas" width="${cw}" height="${ch}"></canvas>
              </div>
            </div>

            <div style="display:flex; gap:10px; align-items:center; width:100%; max-width:520px;">
              <button type="button" class="btn-cobalt btn-sm" id="dt-play-btn">${st.playing ? "❚❚ Pause" : "▶ Play Preview"}</button>
              <input type="range" id="dt-scrub" min="0" max="${st.comp.duration_sec}" step="0.01" value="${st.currentTime}" style="flex:1;" />
              <span class="mono" id="dt-tc" style="font-size:.72rem; min-width:100px; text-align:right;">${st.currentTime.toFixed(2)}s / ${Number(st.comp.duration_sec).toFixed(2)}s</span>
            </div>

            <button type="button" class="dt-big-cta" id="dt-btn-render" style="width:100%;">
              ✦ Render &amp; Download Final 1080p Video →
            </button>
          </div>

          <!-- RIGHT: CLEAN VISUAL MOMENT CARDS, TEXTS/FONTS & EXTERNAL ADD-ONS -->
          <div class="dt-card dt-right-panel">
            <div class="dt-pill-tabs">
              <button type="button" class="dt-pill ${st.editorTab === "moments" ? "active" : ""}" data-ed-tab="moments">🎬 Moments &amp; Masks (${moments.length})</button>
              <button type="button" class="dt-pill ${st.editorTab === "texts" ? "active" : ""}" data-ed-tab="texts">🔤 Texts &amp; Fonts (${texts.length})</button>
              <button type="button" class="dt-pill ${st.editorTab === "fx_global" ? "active" : ""}" data-ed-tab="fx_global">✨ Global Look &amp; Song</button>
            </div>

            ${renderRightPanelContent(moments, texts, sel)}
          </div>
        </div>`;
    }

    // ── STEP 4: REAL 1080P MP4 EXPORT & DOWNLOAD ──
    else if (st.step === 4) {
      const rr = st.renderResult;
      const mb = rr ? ((rr.size_bytes || 0) / (1024 * 1024)).toFixed(2) : "0.00";
      bodyHTML = `
        <div class="dt-card" style="align-items:center; text-align:center; padding:28px 20px;">
          <span class="dt-tag mono">${st.rendering ? "REAL FFMPEG 1080P COMPOSITOR RUNNING" : "RENDER COMPLETE"}</span>
          <h3 style="font-size:1.35rem; margin:4px 0 8px;">${st.rendering ? "Rendering Your Exact Video Frame by Frame..." : "✓ Your Video Is Ready to Watch & Download!"}</h3>
          ${
            st.rendering
              ? `<div style="width:100%; max-width:480px; height:16px; border-radius:99px; background:#D8D7D2; box-shadow:inset 0 3px 6px rgba(0,0,0,.22); overflow:hidden; margin:10px 0;">
                  <div id="dt-render-bar" style="height:100%; width:${st.renderProgress}%; background:linear-gradient(90deg,#FD7979,#E05252); transition:width .25s;"></div>
                 </div>
                 <div class="mono" id="dt-render-pct" style="font-size:.88rem; font-weight:800; color:#FD7979;">${st.renderProgress}%</div>`
              : rr
              ? `<video src="${esc(rr.output_url)}" controls autoplay loop playsinline style="max-height:420px; border-radius:18px; background:#000; box-shadow:0 16px 36px rgba(0,0,0,.28); margin:10px 0;"></video>
                 <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center; margin-top:10px;">
                   <a class="dt-big-cta" href="${esc(rr.output_url)}" download="${esc(rr.download_name || "Cinema Reel.mp4")}" style="text-decoration:none;">↓ Download ${esc(rr.download_name || "1080p MP4")} (${mb} MB)</a>
                   <button type="button" class="btn-soft btn-sm" data-dt-step="3">← Back to Visual Editor to Tweak Anything</button>
                 </div>`
              : `<button type="button" class="btn-soft btn-sm" data-dt-step="3">← Back to Editor</button>`
          }
        </div>`;
    }

    hostEl.innerHTML = `
      <div class="dt-wrap">
        ${stepperHTML}
        ${st.statusMsg ? `<div class="dt-banner mono">${esc(st.statusMsg)}</div>` : ""}
        ${st.errorMsg ? `<div class="dt-banner err mono">✗ ${esc(st.errorMsg)}</div>` : ""}
        ${bodyHTML}
      </div>`;

    bindEvents();
    if (st.step === 3) drawCanvas();
  }

  function renderRightPanelContent(moments, texts, sel) {
    // TAB A: MOMENTS, OUT-OF-FRAME FIX, MASKS, FX & EXTERNAL ELEMENTS
    if (st.editorTab === "moments") {
      return `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <small class="mono text-muted">Click any moment to jump &amp; edit its clip, frame fit, mask, FX or add-ons:</small>
          <label class="btn-soft btn-xs" style="cursor:pointer;">
            <input type="file" id="dt-add-more-s3" multiple accept="video/*,image/*" hidden />
            + Upload More Media
          </label>
        </div>
        <div class="dt-scroll-list">
          ${moments
            .map((m, idx) => {
              const isSel = sel && sel.id === m.id;
              const assigned = allKnownMedia().find((x) => x.media_id === (m.type === "split_screen" ? m.panels?.[0]?.media_id : m.media_id));
              return `
              <div class="dt-moment-card ${isSel ? "active" : ""}">
                <div class="dt-moment-head" data-sel-mom="${m.id}">
                  ${m.ref_thumb_url ? `<img src="${esc(m.ref_thumb_url)}" class="dt-ref-thumb" alt="" title="Reference Moment" />` : `<span class="dt-slot-idx mono">#${idx + 1}</span>`}
                  <div style="flex:1; min-width:0;">
                    <strong style="font-size:.8rem; display:block;">${esc(m.name)} <span class="mono text-muted" style="font-weight:600;">(${Number(m.start_sec).toFixed(2)}s – ${Number(m.end_sec).toFixed(2)}s)</span></strong>
                    <div class="dt-badges">
                      <span class="dt-b">${esc(m.layout_badge || (m.masks?.length ? "Masked Window" : "Full Frame"))}</span>
                      ${m.fit_mode === "contain_blur" ? `<span class="dt-b coral">Fit Frame (Blur BG)</span>` : ""}
                      ${(m.effects || []).slice(0, 3).map((f) => `<span class="dt-b">${esc(f.label || f.id)}</span>`).join("")}
                      ${(m.addons || []).length ? `<span class="dt-b coral">+${m.addons.length} Add-On</span>` : ""}
                    </div>
                    <small class="mono text-muted" style="font-size:.66rem;">Clip: ${esc(assigned ? assigned.filename : "Select or upload clip")}</small>
                  </div>
                </div>

                ${
                  isSel
                    ? `<div class="dt-slot-drawer">
                        <div class="dt-subtabs">
                          ${[
                            ["frame", "⛶ Fix Frame / Fit"],
                            ["replace", "⇄ Replace Media"],
                            ["mask_fx", "◐ Mask & FX"],
                            ["addons", "+ Add-On / Search"],
                          ]
                            .map(([k, lb]) => `<button type="button" class="dt-subtab ${st.slotSubTab === k ? "active" : ""}" data-subtab="${k}">${lb}</button>`)
                            .join("")}
                        </div>
                        ${renderSlotDrawerBody(m)}
                      </div>`
                    : ""
                }
              </div>`;
            })
            .join("")}
        </div>`;
    }

    // TAB B: TRACKED & PROMPT TEXTS, FONTS & TEXT EFFECTS
    if (st.editorTab === "texts") {
      return `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <small class="mono text-muted">Replace any detected/prompt text, change font, effect, timing, or drag on preview:</small>
          <button type="button" class="btn-cobalt btn-xs" id="dt-add-text">+ Add Text</button>
        </div>
        <div class="dt-scroll-list">
          ${
            texts.length
              ? texts
                  .map((t) => {
                    const curFxKey = `${t.text_anim || "none"}|${t.reveal || "none"}`;
                    return `
                  <div class="dt-moment-card ${sel?.id === t.id ? "active" : ""}" data-sel-txt="${t.id}" style="padding:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                      <span class="dt-b coral mono">${Number(t.start_sec).toFixed(2)}s – ${Number(t.end_sec).toFixed(2)}s · ${esc(t.effect_label || t.type)}</span>
                      <button type="button" class="btn-soft btn-xs" data-del-layer="${t.id}">✕ Delete</button>
                    </div>
                    <textarea class="tk-input" rows="2" data-t-text="${t.id}" placeholder="Type English / Hinglish / Hindi text...">${esc(t.text || "")}</textarea>
                    <div class="dt-row-3" style="margin-top:6px;">
                      <label class="dt-mini-f"><span>FONT</span>
                        <select class="tk-select" data-t-font="${t.id}">${FONTS.map((f) => `<option value="${esc(f)}" ${t.font === f ? "selected" : ""}>${esc(f)}</option>`).join("")}</select>
                      </label>
                      <label class="dt-mini-f"><span>TEXT STYLE</span>
                        <select class="tk-select" data-t-style="${t.id}">
                          <option value="solid" ${t.type === "text" && !t.outline_only && !t.knockout ? "selected" : ""}>Solid + Stroke</option>
                          <option value="text_mask" ${t.type === "text_mask" ? "selected" : ""}>Video Inside Text (Mask)</option>
                          <option value="outline" ${t.outline_only ? "selected" : ""}>Hollow Outline</option>
                          <option value="knockout" ${t.knockout ? "selected" : ""}>Knockout Banner</option>
                        </select>
                      </label>
                      <label class="dt-mini-f"><span>TEXT EFFECT</span>
                        <select class="tk-select" data-t-fx="${t.id}">
                          ${TEXT_EFFECTS.map((ef) => {
                            const k = `${ef.id}|${ef.reveal}`;
                            return `<option value="${k}" ${curFxKey === k ? "selected" : ""}>${esc(ef.label)}</option>`;
                          }).join("")}
                        </select>
                      </label>
                    </div>
                    <div class="dt-row-4" style="margin-top:6px;">
                      <label class="dt-mini-f"><span>SIZE</span><input type="number" class="tk-input" data-t-size="${t.id}" value="${Math.round(Number(t.font_size || 90))}" /></label>
                      <label class="dt-mini-f"><span>START (s)</span><input type="number" step="0.1" class="tk-input" data-t-s="${t.id}" value="${Number(t.start_sec).toFixed(2)}" /></label>
                      <label class="dt-mini-f"><span>END (s)</span><input type="number" step="0.1" class="tk-input" data-t-e="${t.id}" value="${Number(t.end_sec).toFixed(2)}" /></label>
                      <label class="dt-mini-f"><span>COLOR</span><input type="color" data-t-col="${t.id}" value="${esc(t.color || "#FFFFFF")}" style="width:100%; height:30px; border:none; border-radius:8px;" /></label>
                    </div>
                    ${
                      t.type === "text_mask"
                        ? `<label class="dt-mini-f" style="margin-top:6px;"><span>VIDEO / PHOTO INSIDE LETTERS</span>
                            <select class="tk-select" data-t-med="${t.id}">
                              ${allKnownMedia().filter((m) => m.kind !== "audio").map((m) => `<option value="${esc(m.media_id)}" ${t.media_id === m.media_id ? "selected" : ""}>${esc(m.filename)}</option>`).join("")}
                            </select>
                           </label>`
                        : ""
                    }
                  </div>`;
                  })
                  .join("")
              : `<div class="dt-empty-well mono">Koi text layer nahi hai — "+ Add Text" click karke apna title ya caption add karein!</div>`
          }
        </div>`;
    }

    // TAB C: GLOBAL LOOK & SOUNDTRACK
    return `
      <div class="dt-scroll-list" style="gap:12px;">
        <div class="dt-subbox">
          <strong class="mono" style="font-size:.72rem;">ACTIVE SOUNDTRACK</strong>
          <div style="font-size:.82rem; font-weight:700;">♪ ${esc(st.preparedSong?.filename || st.songs[st.selectedSongIdx]?.title || "Original Audio")}</div>
          <button type="button" class="btn-soft btn-xs" data-dt-step="2" style="align-self:flex-start;">← Change Song in Step 2</button>
        </div>
        <div class="dt-subbox">
          <strong class="mono" style="font-size:.72rem;">PASTE A GLOBAL MASTER EFFECT OVER ENTIRE REEL</strong>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            ${["teal_orange", "warm_golden", "moody_contrast", "vibrant_pop", "bw_noir", "dream_glow", "film_grain", "vignette"]
              .map((gid) => {
                const on = (st.comp.global_effects || []).some((x) => (x.id || x) === gid);
                const lbl = FX_CATALOG.find((f) => f.id === gid)?.label || gid;
                return `<button type="button" class="dt-pill ${on ? "active" : ""}" data-toggle-gfx="${gid}">${on ? "✓ " : "+ "}${esc(lbl)}</button>`;
              })
              .join("")}
          </div>
        </div>
      </div>`;
  }

  function renderSlotDrawerBody(m) {
    // 1. FIX OUT-OF-FRAME / MANUAL CROP, ZOOM, PAN & ROTATE
    if (st.slotSubTab === "frame") {
      const fm = m.fit_mode || "cover";
      return `
        <div class="dt-subbox">
          <span class="mono" style="font-size:.66rem; font-weight:800;">IF VIDEO / PHOTO IS GOING OUT OF FRAME — PICK FIT MODE OR DRAG ON PREVIEW:</span>
          <div style="display:flex; gap:5px; flex-wrap:wrap;">
            <button type="button" class="dt-pill ${fm === "contain_blur" ? "active" : ""}" data-set-fit="contain_blur">Fit Full Inside Frame (Blur BG)</button>
            <button type="button" class="dt-pill ${fm === "cover" ? "active" : ""}" data-set-fit="cover">Fill Edge-to-Edge (Cover)</button>
            <button type="button" class="dt-pill ${fm === "contain" ? "active" : ""}" data-set-fit="contain">Fit Full (Clean Matte)</button>
          </div>
          <div class="dt-row-3">
            <label class="dt-mini-f"><span>ZOOM (${Number(m.scale ?? 1).toFixed(2)}x)</span><input type="range" min="0.3" max="2.6" step="0.02" id="dt-m-sc" value="${m.scale ?? 1}" /></label>
            <label class="dt-mini-f"><span>MOVE LEFT/RIGHT</span><input type="range" min="-1" max="1" step="0.02" id="dt-m-px" value="${m.pan_x || 0}" /></label>
            <label class="dt-mini-f"><span>MOVE UP/DOWN</span><input type="range" min="-1" max="1" step="0.02" id="dt-m-py" value="${m.pan_y || 0}" /></label>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn-soft btn-xs" id="dt-m-rot">↻ Rotate 90° (${m.rotation_deg || 0}°)</button>
            <button type="button" class="btn-soft btn-xs" id="dt-m-flip">⇄ Flip Horizontal</button>
            <button type="button" class="btn-soft btn-xs" id="dt-m-reset">↺ Reset Center</button>
            <label class="mono" style="font-size:.65rem; margin-left:auto;">CLIP TRIM <input type="number" step="0.1" min="0" id="dt-m-off" value="${Number(m.offset_sec || 0).toFixed(1)}" class="tk-input" style="width:58px; padding:3px 5px;" />s</label>
          </div>
        </div>`;
    }

    // 2. REPLACE CLIP / PHOTO (OR SPLIT-SCREEN PANEL CLIPS)
    if (st.slotSubTab === "replace") {
      const visuals = allKnownMedia().filter((x) => x.kind === "video" || x.kind === "image");
      return `
        <div class="dt-subbox">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="mono" style="font-size:.66rem; font-weight:800;">CHOOSE REPLACEMENT CLIP / PHOTO FOR THIS MOMENT:</span>
            <label class="btn-cobalt btn-xs" style="cursor:pointer;">
              <input type="file" id="dt-slot-upload" accept="video/*,image/*" hidden />
              ↑ Upload Direct to Slot
            </label>
          </div>
          ${
            m.type === "split_screen"
              ? (m.panels || [])
                  .map(
                    (p, pi) => `
                <label class="dt-mini-f"><span>SPLIT PANEL #${pi + 1} CLIP</span>
                  <select class="tk-select" data-sp-pick="${pi}">
                    ${visuals.map((v) => `<option value="${esc(v.media_id)}" ${p.media_id === v.media_id ? "selected" : ""}>${esc(v.filename)} (${v.kind})</option>`).join("")}
                  </select>
                </label>`
                  )
                  .join("")
              : `<div style="display:flex; flex-wrap:wrap; gap:5px;">
                  ${visuals
                    .map(
                      (v) => `
                    <button type="button" class="dt-pill ${m.media_id === v.media_id ? "active" : ""}" data-pick-media="${esc(v.media_id)}">
                      ${esc(v.filename.slice(0, 24))}
                    </button>`
                    )
                    .join("")}
                </div>`
          }
        </div>`;
    }

    // 3. MASK SHAPE / SPLIT-SCREEN & AUTO-PASTED VISUAL EFFECTS
    if (st.slotSubTab === "mask_fx") {
      const curMask = m.type === "split_screen" ? m.layout : m.masks?.[0]?.type || "none";
      const mk = m.masks?.[0] || { type: "rounded_rect", x: 0.5, y: 0.5, w: 0.68, h: 0.56, w_end: 1.0, h_end: 1.0, feather: 4, invert: false, animate: false };
      return `
        <div class="dt-subbox">
          <div class="dt-row-2">
            <label class="dt-mini-f"><span>MASK / SPLIT LAYOUT</span>
              <select class="tk-select" id="dt-mask-mode">
                <option value="none" ${curMask === "none" ? "selected" : ""}>No Mask (Full Frame)</option>
                <option value="rounded_rect" ${curMask === "rounded_rect" && !mk.animate ? "selected" : ""}>Framed Rounded Window Mask</option>
                <option value="expanding_window" ${curMask === "rounded_rect" && mk.animate ? "selected" : ""}>Animated Expanding Window Mask</option>
                <option value="rect" ${curMask === "rect" ? "selected" : ""}>Sharp Rectangular Mask</option>
                <option value="circle" ${curMask === "circle" ? "selected" : ""}>Circle Mask</option>
                <option value="diamond" ${curMask === "diamond" ? "selected" : ""}>Diamond Shape Mask</option>
                <option value="2_vertical" ${curMask === "2_vertical" ? "selected" : ""}>2-Panel Vertical Split-Screen</option>
                <option value="3_vertical" ${curMask === "3_vertical" ? "selected" : ""}>3-Panel Vertical Split-Screen</option>
              </select>
            </label>
            <label class="dt-mini-f"><span>CUT TRANSITION IN</span>
              <select class="tk-select" id="dt-tr-pick">
                ${TRANSITIONS.map((t) => `<option value="${t.id}" ${(m.transition_in?.type || "none") === t.id ? "selected" : ""}>${esc(t.label)}</option>`).join("")}
              </select>
            </label>
          </div>
          ${
            m.type !== "split_screen" && m.masks?.length
              ? `<div class="dt-row-3">
                  <label class="dt-mini-f"><span>MASK WIDTH</span><input type="range" min="0.15" max="1" step="0.02" id="dt-mk-w" value="${mk.w ?? 0.7}" /></label>
                  <label class="dt-mini-f"><span>MASK HEIGHT</span><input type="range" min="0.15" max="1" step="0.02" id="dt-mk-h" value="${mk.h ?? 0.56}" /></label>
                  <label class="dt-mini-f"><span>FEATHER</span><input type="range" min="0" max="40" step="1" id="dt-mk-f" value="${mk.feather ?? 4}" /></label>
                 </div>`
              : ""
          }
          <hr style="border:none; border-top:1px solid rgba(0,0,0,.08); margin:4px 0;" />
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
            <span class="mono" style="font-size:.66rem; font-weight:800;">APPLIED VISUAL EFFECTS (AUTO-PASTED FROM REEL):</span>
            <button type="button" class="btn-soft btn-xs" id="dt-paste-fx-all">Paste FX to All Moments</button>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:5px;">
            ${(m.effects || []).map((fx, fi) => `
              <span class="dt-fx-chip">
                <strong>${esc(fx.label || FX_CATALOG.find((x) => x.id === fx.id)?.label || fx.id)}</strong>
                <input type="range" min="0.15" max="1.3" step="0.05" data-fx-int="${fi}" value="${fx.intensity ?? 0.75}" style="width:52px;" title="Effect Intensity" />
                <button type="button" data-fx-rm="${fi}" style="border:none;background:none;cursor:pointer;font-weight:800;">✕</button>
              </span>`).join("")}
          </div>
          <div style="display:flex; gap:6px;">
            <select class="tk-select" id="dt-add-fx-sel" style="flex:1;">
              <option value="">+ Add / Paste Another Effect...</option>
              ${FX_CATALOG.map((f) => `<option value="${f.id}">${esc(f.label)}</option>`).join("")}
            </select>
          </div>
        </div>`;
    }

    // 4. ADD-ONS: IMPORT EXTERNAL FILE OR SEARCH ONLINE ELEMENTS & PASTE AT EXACT POSITION
    return `
      <div class="dt-subbox">
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <input type="search" id="dt-el-q" class="tk-input" value="${esc(st.elementQuery)}" placeholder="Search missing element online (e.g. arrow, trophy, fire, frame, star)..." style="flex:1;" />
          <button type="button" class="btn-cobalt btn-xs" id="dt-el-search-btn">${st.searchingElements ? "..." : "🔍 Search"}</button>
          <label class="btn-soft btn-xs" style="cursor:pointer;">
            <input type="file" id="dt-addon-upload" accept="image/*,video/*" hidden />
            ↑ Import From Device
          </label>
        </div>

        ${
          (m.addons || []).length
            ? `<div style="display:flex; flex-direction:column; gap:5px;">
                ${m.addons.map((ad, ai) => `
                  <div style="display:flex; gap:6px; align-items:center; background:#F5F4F0; padding:5px 8px; border-radius:10px; font-size:.7rem;">
                    <strong style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(ad.title || "Element")}</strong>
                    <label class="mono" style="font-size:.62rem;">SIZE <input type="range" min="0.08" max="1.4" step="0.02" data-ad-sc="${ai}" value="${ad.scale ?? 0.3}" style="width:54px;" /></label>
                    <label class="mono" style="font-size:.62rem;">X <input type="range" min="0" max="1" step="0.02" data-ad-x="${ai}" value="${ad.x ?? 0.5}" style="width:46px;" /></label>
                    <label class="mono" style="font-size:.62rem;">Y <input type="range" min="0" max="1" step="0.02" data-ad-y="${ai}" value="${ad.y ?? 0.5}" style="width:46px;" /></label>
                    <button type="button" class="btn-soft btn-xs" data-ad-rm="${ai}">✕</button>
                  </div>`).join("")}
               </div>`
            : ""
        }

        <div class="dt-el-grid">
          ${st.elementResults
            .slice(0, 10)
            .map(
              (el, ei) => `
            <div class="dt-el-card">
              <img src="${esc(el.thumb_url)}" alt="${esc(el.title)}" loading="lazy" />
              <small title="${esc(el.title)}">${esc(el.title)}</small>
              <button type="button" class="btn-cobalt btn-xs" data-paste-el="${ei}">+ Paste Here</button>
            </div>`
            )
            .join("")}
        </div>
      </div>`;
  }

  // ── Event Binding & Direct Canvas Dragging ──────────────────────────────
  function bindEvents() {
    if (!hostEl) return;

    hostEl.querySelectorAll("[data-dt-step]").forEach((b) =>
      b.addEventListener("click", () => {
        setPlaying(false);
        st.step = +b.dataset.dtStep;
        render();
      })
    );

    // Step 1 events
    hostEl.querySelectorAll("[data-ref-mode]").forEach((b) =>
      b.addEventListener("click", () => {
        st.refMode = b.dataset.refMode;
        render();
      })
    );
    hostEl.querySelector("#dt-ref-file")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      st.refFile = f;
      if (st.refFilePreviewUrl) URL.revokeObjectURL(st.refFilePreviewUrl);
      st.refFilePreviewUrl = URL.createObjectURL(f);
      render();
    });
    hostEl.querySelector("#dt-ref-url")?.addEventListener("input", (e) => { st.refUrl = e.target.value; });
    hostEl.querySelector("#dt-prompt")?.addEventListener("input", (e) => { st.prompt = e.target.value; });
    hostEl.querySelectorAll("[data-pchip]").forEach((b) =>
      b.addEventListener("click", () => {
        const chip = PROMPT_CHIPS[+b.dataset.pchip];
        if (chip) { st.prompt = chip.text; render(); }
      })
    );
    hostEl.querySelector("#dt-user-files")?.addEventListener("change", (e) => uploadUserClips(Array.from(e.target.files || [])));
    hostEl.querySelectorAll("[data-rm-um]").forEach((b) =>
      b.addEventListener("click", () => {
        st.userMedia.splice(+b.dataset.rmUm, 1);
        render();
      })
    );
    hostEl.querySelector("#dt-btn-analyze")?.addEventListener("click", runStep1Analyze);

    // Step 2 events
    hostEl.querySelectorAll("[data-play-song]").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const song = st.songs[+b.dataset.playSong];
        if (song) toggleSongPreview(song);
      })
    );
    hostEl.querySelectorAll("[data-tick-song]").forEach((el) =>
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-play-song]")) return;
        st.selectedSongIdx = +el.dataset.tickSong;
        render();
      })
    );
    hostEl.querySelector("#dt-song-search-btn")?.addEventListener("click", () => {
      const q = hostEl.querySelector("#dt-song-q")?.value || "";
      searchCustomSongs(q);
    });
    hostEl.querySelector("#dt-song-q")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); searchCustomSongs(e.target.value); }
    });
    hostEl.querySelector("#dt-aspect")?.addEventListener("change", (e) => { st.aspect = e.target.value; });
    hostEl.querySelector("#dt-fps")?.addEventListener("change", (e) => { st.fps = +e.target.value; });
    hostEl.querySelector("#dt-more-clips-s2")?.addEventListener("change", (e) => uploadUserClips(Array.from(e.target.files || [])));
    hostEl.querySelector("#dt-btn-build")?.addEventListener("click", runStep2BuildTimeline);

    // Step 3 events
    hostEl.querySelector("#dt-play-btn")?.addEventListener("click", () => setPlaying(!st.playing));
    hostEl.querySelector("#dt-scrub")?.addEventListener("input", (e) => {
      st.currentTime = +e.target.value;
      if (timelineAudio.src && st.playing) { try { timelineAudio.currentTime = st.currentTime; } catch (_) {} }
      drawCanvas();
    });
    hostEl.querySelector("#dt-undo")?.addEventListener("click", undo);
    hostEl.querySelector("#dt-redo")?.addEventListener("click", redo);
    hostEl.querySelector("#dt-toggle-compare")?.addEventListener("click", () => { st.showRefCompare = !st.showRefCompare; render(); });
    hostEl.querySelector("#dt-btn-render")?.addEventListener("click", runStep4RenderMP4);
    hostEl.querySelector("#dt-add-more-s3")?.addEventListener("change", (e) => uploadUserClips(Array.from(e.target.files || [])));

    hostEl.querySelectorAll("[data-ed-tab]").forEach((b) =>
      b.addEventListener("click", () => {
        st.editorTab = b.dataset.edTab;
        render();
      })
    );

    // Direct canvas dragging to fix out-of-frame clips OR move texts/stickers!
    const canvas = hostEl.querySelector("#dt-canvas");
    canvas?.addEventListener("pointerdown", (ev) => {
      if (!st.comp) return;
      const lay = (st.comp.layers || []).find((l) => l.id === st.selectedLayerId);
      if (!lay) return;
      pushUndo();
      const rect = canvas.getBoundingClientRect();
      canvasDrag = {
        layer: lay,
        startX: ev.clientX,
        startY: ev.clientY,
        w: Math.max(1, rect.width),
        h: Math.max(1, rect.height),
        origPanX: Number(lay.pan_x || 0),
        origPanY: Number(lay.pan_y || 0),
        origX: Number(lay.x ?? 0.5),
        origY: Number(lay.y ?? 0.5),
      };
    });

    // Moment selection & subtabs
    hostEl.querySelectorAll("[data-sel-mom]").forEach((el) =>
      el.addEventListener("click", () => {
        const lid = el.dataset.selMom;
        st.selectedLayerId = lid;
        const lay = (st.comp.layers || []).find((x) => x.id === lid);
        if (lay) st.currentTime = Math.min(Number(st.comp.duration_sec), Number(lay.start_sec) + 0.08);
        render();
      })
    );
    hostEl.querySelectorAll("[data-subtab]").forEach((b) =>
      b.addEventListener("click", () => {
        st.slotSubTab = b.dataset.subtab;
        render();
      })
    );

    const sel = (st.comp?.layers || []).find((l) => l.id === st.selectedLayerId);
    if (sel) {
      // Frame controls
      hostEl.querySelectorAll("[data-set-fit]").forEach((b) =>
        b.addEventListener("click", () => {
          pushUndo();
          sel.fit_mode = b.dataset.setFit;
          render();
        })
      );
      hostEl.querySelector("#dt-m-sc")?.addEventListener("input", (e) => { sel.scale = +e.target.value; drawCanvas(); });
      hostEl.querySelector("#dt-m-px")?.addEventListener("input", (e) => { sel.pan_x = +e.target.value; drawCanvas(); });
      hostEl.querySelector("#dt-m-py")?.addEventListener("input", (e) => { sel.pan_y = +e.target.value; drawCanvas(); });
      hostEl.querySelector("#dt-m-rot")?.addEventListener("click", () => { pushUndo(); sel.rotation_deg = ((Number(sel.rotation_deg || 0) + 90) % 360); render(); });
      hostEl.querySelector("#dt-m-flip")?.addEventListener("click", () => { pushUndo(); sel.flip_h = !sel.flip_h; drawCanvas(); });
      hostEl.querySelector("#dt-m-reset")?.addEventListener("click", () => { pushUndo(); sel.scale = 1; sel.pan_x = 0; sel.pan_y = 0; sel.rotation_deg = 0; render(); });
      hostEl.querySelector("#dt-m-off")?.addEventListener("change", (e) => { sel.offset_sec = Math.max(0, +e.target.value); drawCanvas(); });

      // Replace media controls
      hostEl.querySelectorAll("[data-pick-media]").forEach((b) =>
        b.addEventListener("click", () => {
          pushUndo();
          sel.media_id = b.dataset.pickMedia;
          render();
        })
      );
      hostEl.querySelectorAll("[data-sp-pick]").forEach((s) =>
        s.addEventListener("change", () => {
          pushUndo();
          sel.panels[+s.dataset.spPick].media_id = s.value;
          drawCanvas();
        })
      );
      hostEl.querySelector("#dt-slot-upload")?.addEventListener("change", async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        await uploadUserClips([f]);
        if (st.userMedia[0]) {
          pushUndo();
          if (sel.type === "split_screen" && sel.panels?.[0]) sel.panels[0].media_id = st.userMedia[0].media_id;
          else sel.media_id = st.userMedia[0].media_id;
          render();
        }
      });

      // Mask & FX controls
      hostEl.querySelector("#dt-mask-mode")?.addEventListener("change", (e) => {
        pushUndo();
        const v = e.target.value;
        if (v === "2_vertical" || v === "3_vertical") {
          const n = v === "3_vertical" ? 3 : 2;
          const baseMid = sel.media_id || st.userMedia[0]?.media_id || "";
          sel.type = "split_screen";
          sel.layout = v;
          sel.gap_px = 8;
          sel.panels = Array.from({ length: n }, (_, pi) => ({
            media_id: st.userMedia[pi % Math.max(1, st.userMedia.length)]?.media_id || baseMid,
            weight: 1,
            scale: 1.05,
            offset_sec: 0,
          }));
          sel.layout_badge = `${n}-Panel Split`;
        } else {
          if (sel.type === "split_screen") {
            sel.media_id = sel.panels?.[0]?.media_id || st.userMedia[0]?.media_id || "";
            sel.type = "video";
          }
          if (v === "none") {
            sel.masks = [];
            sel.layout_badge = "Full Frame";
          } else if (v === "expanding_window") {
            sel.masks = [{ type: "rounded_rect", animate: true, x: 0.5, y: 0.5, x_end: 0.5, y_end: 0.5, w: 0.58, h: 0.46, w_end: 1.0, h_end: 1.0, radius: 0.04, feather: 4, opacity: 1, invert: false }];
            sel.layout_badge = "Expanding Window Mask";
          } else {
            sel.masks = [{ type: v, animate: false, x: 0.5, y: 0.5, w: 0.72, h: 0.58, w_end: 0.72, h_end: 0.58, radius: 0.04, feather: 4, opacity: 1, invert: false }];
            sel.layout_badge = `${v.toUpperCase()} Mask`;
          }
        }
        render();
      });
      hostEl.querySelector("#dt-tr-pick")?.addEventListener("change", (e) => {
        pushUndo();
        sel.transition_in = { type: e.target.value, duration_sec: e.target.value === "none" ? 0 : 0.42, feather: 5 };
        drawCanvas();
      });
      hostEl.querySelector("#dt-mk-w")?.addEventListener("input", (e) => { if (sel.masks?.[0]) { sel.masks[0].w = +e.target.value; if (!sel.masks[0].animate) sel.masks[0].w_end = +e.target.value; drawCanvas(); } });
      hostEl.querySelector("#dt-mk-h")?.addEventListener("input", (e) => { if (sel.masks?.[0]) { sel.masks[0].h = +e.target.value; if (!sel.masks[0].animate) sel.masks[0].h_end = +e.target.value; drawCanvas(); } });
      hostEl.querySelector("#dt-mk-f")?.addEventListener("input", (e) => { if (sel.masks?.[0]) { sel.masks[0].feather = +e.target.value; drawCanvas(); } });
      hostEl.querySelectorAll("[data-fx-int]").forEach((inp) =>
        inp.addEventListener("input", () => {
          if (sel.effects?.[+inp.dataset.fxInt]) {
            sel.effects[+inp.dataset.fxInt].intensity = +inp.value;
            drawCanvas();
          }
        })
      );
      hostEl.querySelectorAll("[data-fx-rm]").forEach((b) =>
        b.addEventListener("click", () => {
          pushUndo();
          sel.effects.splice(+b.dataset.fxRm, 1);
          render();
        })
      );
      hostEl.querySelector("#dt-add-fx-sel")?.addEventListener("change", (e) => {
        const fid = e.target.value;
        if (!fid) return;
        pushUndo();
        if (!Array.isArray(sel.effects)) sel.effects = [];
        const meta = FX_CATALOG.find((x) => x.id === fid);
        sel.effects.push({ id: fid, label: meta?.label || fid, intensity: 0.75 });
        render();
      });
      hostEl.querySelector("#dt-paste-fx-all")?.addEventListener("click", () => {
        pushUndo();
        const copyFx = JSON.stringify(sel.effects || []);
        momentLayers().forEach((ml) => { ml.effects = JSON.parse(copyFx); });
        st.statusMsg = `✓ Pasted ${(sel.effects || []).length} effect(s) across all ${momentLayers().length} moments!`;
        render();
      });

      // Add-ons & External Element Search
      hostEl.querySelector("#dt-el-search-btn")?.addEventListener("click", () => {
        const q = hostEl.querySelector("#dt-el-q")?.value || "";
        fetchElements(q);
      });
      hostEl.querySelector("#dt-el-q")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); fetchElements(e.target.value); }
      });
      hostEl.querySelectorAll("[data-paste-el]").forEach((b) =>
        b.addEventListener("click", () => {
          const item = st.elementResults[+b.dataset.pasteEl];
          if (item) pasteExternalElementIntoSlot(item, sel);
        })
      );
      hostEl.querySelector("#dt-addon-upload")?.addEventListener("change", async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        await uploadUserClips([f]);
        if (st.userMedia[0]) {
          pushUndo();
          if (!Array.isArray(sel.addons)) sel.addons = [];
          sel.addons.push({ id: uid("ad"), title: f.name, media_id: st.userMedia[0].media_id, x: 0.5, y: 0.5, scale: 0.36, rotation_deg: 0, opacity: 1, blend_mode: "normal" });
          render();
        }
      });
      hostEl.querySelectorAll("[data-ad-sc]").forEach((s) => s.addEventListener("input", () => { sel.addons[+s.dataset.adSc].scale = +s.value; drawCanvas(); }));
      hostEl.querySelectorAll("[data-ad-x]").forEach((s) => s.addEventListener("input", () => { sel.addons[+s.dataset.adX].x = +s.value; drawCanvas(); }));
      hostEl.querySelectorAll("[data-ad-y]").forEach((s) => s.addEventListener("input", () => { sel.addons[+s.dataset.adY].y = +s.value; drawCanvas(); }));
      hostEl.querySelectorAll("[data-ad-rm]").forEach((b) => b.addEventListener("click", () => { pushUndo(); sel.addons.splice(+b.dataset.adRm, 1); render(); }));
    }

    // Text cards controls
    hostEl.querySelector("#dt-add-text")?.addEventListener("click", () => {
      pushUndo();
      const nt = {
        id: uid("txt"),
        name: "Custom Text",
        type: "text",
        text: "YOUR TEXT HERE",
        font: "Montserrat",
        font_weight: 900,
        font_size: 88,
        letter_spacing: 4,
        align: "center",
        color: "#FFFFFF",
        stroke_color: "#000000",
        stroke_width: 3,
        shadow: true,
        reveal: "none",
        text_anim: "pop_zoom",
        effect_label: "Pop Scale-In",
        x: 0.5,
        y: 0.5,
        start_sec: Number(st.currentTime.toFixed(2)),
        end_sec: Number(Math.min(st.comp.duration_sec, st.currentTime + 2.5).toFixed(2)),
        opacity: 1,
      };
      st.comp.layers.push(nt);
      st.selectedLayerId = nt.id;
      render();
    });

    const findLayer = (id) => (st.comp?.layers || []).find((x) => x.id === id);
    hostEl.querySelectorAll("[data-sel-txt]").forEach((card) =>
      card.addEventListener("click", (e) => {
        if (e.target.closest("input,textarea,select,button")) return;
        const tl = findLayer(card.dataset.selTxt);
        if (tl) {
          st.selectedLayerId = tl.id;
          st.currentTime = Number(tl.start_sec) + 0.15;
          render();
        }
      })
    );
    hostEl.querySelectorAll("[data-del-layer]").forEach((b) =>
      b.addEventListener("click", () => {
        pushUndo();
        st.comp.layers = st.comp.layers.filter((x) => x.id !== b.dataset.delLayer);
        render();
      })
    );
    hostEl.querySelectorAll("[data-t-text]").forEach((inp) =>
      inp.addEventListener("input", () => {
        const tl = findLayer(inp.dataset.tText);
        if (tl) { tl.text = inp.value; st.selectedLayerId = tl.id; drawCanvas(); }
      })
    );
    hostEl.querySelectorAll("[data-t-font]").forEach((s) =>
      s.addEventListener("change", () => {
        const tl = findLayer(s.dataset.tFont);
        if (tl) { pushUndo(); tl.font = s.value; drawCanvas(); }
      })
    );
    hostEl.querySelectorAll("[data-t-style]").forEach((s) =>
      s.addEventListener("change", () => {
        const tl = findLayer(s.dataset.tStyle);
        if (!tl) return;
        pushUndo();
        const v = s.value;
        tl.type = v === "text_mask" ? "text_mask" : "text";
        tl.outline_only = v === "outline";
        tl.knockout = v === "knockout";
        tl.knockout_scope = "banner";
        if (tl.type === "text_mask" && !tl.media_id) tl.media_id = allKnownMedia().find((m) => m.kind !== "audio")?.media_id || "";
        render();
      })
    );
    hostEl.querySelectorAll("[data-t-fx]").forEach((s) =>
      s.addEventListener("change", () => {
        const tl = findLayer(s.dataset.tFx);
        if (!tl) return;
        pushUndo();
        const [anim, rev] = s.value.split("|");
        tl.text_anim = anim;
        tl.reveal = rev;
        const meta = TEXT_EFFECTS.find((x) => `${x.id}|${x.reveal}` === s.value);
        tl.effect_label = meta?.label || anim;
        st.currentTime = Number(tl.start_sec) + 0.1;
        render();
      })
    );
    hostEl.querySelectorAll("[data-t-size]").forEach((inp) => inp.addEventListener("input", () => { const tl = findLayer(inp.dataset.tSize); if (tl) { tl.font_size = +inp.value; drawCanvas(); } }));
    hostEl.querySelectorAll("[data-t-s]").forEach((inp) => inp.addEventListener("change", () => { const tl = findLayer(inp.dataset.tS); if (tl) { tl.start_sec = +inp.value; drawCanvas(); } }));
    hostEl.querySelectorAll("[data-t-e]").forEach((inp) => inp.addEventListener("change", () => { const tl = findLayer(inp.dataset.tE); if (tl) { tl.end_sec = +inp.value; drawCanvas(); } }));
    hostEl.querySelectorAll("[data-t-col]").forEach((inp) => inp.addEventListener("input", () => { const tl = findLayer(inp.dataset.tCol); if (tl) { tl.color = inp.value; drawCanvas(); } }));
    hostEl.querySelectorAll("[data-t-med]").forEach((s) => s.addEventListener("change", () => { const tl = findLayer(s.dataset.tMed); if (tl) { pushUndo(); tl.media_id = s.value; drawCanvas(); } }));

    // Global FX toggles
    hostEl.querySelectorAll("[data-toggle-gfx]").forEach((b) =>
      b.addEventListener("click", () => {
        pushUndo();
        const gid = b.dataset.toggleGfx;
        if (!Array.isArray(st.comp.global_effects)) st.comp.global_effects = [];
        const idx = st.comp.global_effects.findIndex((x) => (x.id || x) === gid);
        if (idx >= 0) st.comp.global_effects.splice(idx, 1);
        else st.comp.global_effects.push({ id: gid, intensity: 0.65 });
        render();
      })
    );
  }

  window.addEventListener("pointermove", (ev) => {
    if (!canvasDrag) return;
    const dx = (ev.clientX - canvasDrag.startX) / canvasDrag.w;
    const dy = (ev.clientY - canvasDrag.startY) / canvasDrag.h;
    const lay = canvasDrag.layer;
    if (lay.type === "text" || lay.type === "text_mask" || lay.type === "addon") {
      lay.x = Math.max(0.04, Math.min(0.96, canvasDrag.origX + dx));
      lay.y = Math.max(0.04, Math.min(0.96, canvasDrag.origY + dy));
    } else if (lay.addons?.length && st.slotSubTab === "addons") {
      const ad = lay.addons[lay.addons.length - 1];
      ad.x = Math.max(0.02, Math.min(0.98, Number(ad.x ?? 0.5) + dx * 0.15));
      ad.y = Math.max(0.02, Math.min(0.98, Number(ad.y ?? 0.5) + dy * 0.15));
      canvasDrag.startX = ev.clientX;
      canvasDrag.startY = ev.clientY;
    } else {
      lay.pan_x = Math.max(-1.2, Math.min(1.2, canvasDrag.origPanX + dx * 2));
      lay.pan_y = Math.max(-1.2, Math.min(1.2, canvasDrag.origPanY + dy * 2));
    }
    drawCanvas();
  });

  window.addEventListener("pointerup", () => {
    if (canvasDrag) {
      canvasDrag = null;
      if (st.step === 3) render();
    }
  });

  // ── Mount Inside `#view-reel-recreate` with Clean Mode Switcher ─────────
  function injectStyles() {
    if (document.getElementById("dt-studio-css")) return;
    const s = document.createElement("style");
    s.id = "dt-studio-css";
    s.textContent = `
      .dt-mode-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0 12px;padding:6px;border-radius:18px;background:#D8D7D2;box-shadow:inset 0 4px 8px rgba(89,84,74,.38),0 1px 0 #fff;}
      .dt-mode-btn{flex:1;min-width:220px;padding:10px 14px;border-radius:14px;border:none;font-weight:800;font-size:.78rem;cursor:pointer;background:transparent;color:#444;transition:all .18s;}
      .dt-mode-btn.active{background:#EAE9E4;color:#1F2023;box-shadow:0 3px 0 #C3C1B9,0 8px 16px rgba(65,60,51,.25),inset 0 1.5px 0 #fff;}
      .dt-mode-btn.active .dt-dot{color:#FD7979;}
      .dt-wrap{display:flex;flex-direction:column;gap:14px;}
      .dt-stepper{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;}
      @media(max-width:960px){.dt-stepper{grid-template-columns:1fr 1fr;}}
      .dt-step-pill{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;border:none;text-align:left;cursor:pointer;background:#E2E1DC;color:#333;box-shadow:inset 0 1.5px 0 #fff,0 3px 0 #C4C2BA;}
      .dt-step-pill:disabled{opacity:.52;cursor:not-allowed;}
      .dt-step-pill.active{background:#EAE9E4;box-shadow:inset 0 0 0 2px #FD7979,0 4px 12px rgba(253,121,121,.22);}
      .dt-step-num{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:.75rem;background:#D5D3CD;color:#222;flex-shrink:0;}
      .dt-step-pill.active .dt-step-num,.dt-step-pill.done .dt-step-num{background:#FD7979;color:#fff;}
      .dt-step-txt{display:flex;flex-direction:column;min-width:0;}
      .dt-step-txt strong{font-size:.76rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .dt-step-txt small{font-size:.64rem;color:#666;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .dt-two-col{display:grid;grid-template-columns:1.15fr .85fr;gap:14px;}
      @media(max-width:980px){.dt-two-col{grid-template-columns:1fr;}}
      .dt-card{display:flex;flex-direction:column;gap:11px;padding:18px;border-radius:22px;background:#EAE9E4;box-shadow:inset 0 2px 0 rgba(255,255,255,.96),0 4px 0 #C3C1B9,8px 18px 24px rgba(65,60,51,.25);}
      .dt-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;}
      .dt-card-head h3{margin:2px 0 0;font-size:1.04rem;}
      .dt-tag{font-size:.65rem;font-weight:800;color:#FD7979;letter-spacing:.08em;}
      .dt-pill-tabs{display:flex;gap:6px;flex-wrap:wrap;}
      .dt-pill{padding:6px 11px;border-radius:99px;border:none;font-size:.71rem;font-weight:700;cursor:pointer;background:#DCDAD4;color:#222;}
      .dt-pill.active{background:#FD7979;color:#fff;}
      .dt-dropzone{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:20px 14px;border-radius:18px;background:#D8D7D2;box-shadow:inset 0 5px 10px rgba(89,84,74,.42),0 1.5px 0 #fff;text-align:center;cursor:pointer;}
      .dt-drop-badge{padding:4px 10px;border-radius:99px;background:#FD7979;color:#fff;font-size:.66rem;font-weight:800;}
      .dt-info-note{padding:12px;border-radius:14px;background:#D8D7D2;font-size:.73rem;color:#333;}
      .dt-media-grid{display:flex;flex-direction:column;gap:7px;max-height:310px;overflow-y:auto;}
      .dt-media-chip{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:#F4F3EF;}
      .dt-media-chip strong{flex:1;font-size:.75rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .dt-m-badge{font-size:.62rem;font-weight:800;text-transform:uppercase;color:#FD7979;}
      .dt-empty-well{padding:18px 12px;border-radius:14px;background:#D8D7D2;text-align:center;font-size:.72rem;color:#555;}
      .dt-cta-bar{display:flex;justify-content:center;padding:4px 0;}
      .dt-big-cta{padding:13px 26px;border-radius:99px;border:none;font-size:.88rem;font-weight:800;cursor:pointer;background:#96979C;color:#fff;box-shadow:inset 0 2px 1px rgba(255,255,255,.55),0 5px 0 #6E6F74,0 12px 22px rgba(45,46,50,.32);transition:transform .14s;}
      .dt-big-cta:hover:not(:disabled){transform:translateY(-2px);background:#FD7979;box-shadow:inset 0 2px 1px rgba(255,255,255,.6),0 5px 0 #C95656,0 12px 22px rgba(253,121,121,.35);}
      .dt-banner{padding:9px 14px;border-radius:13px;background:#FFF4F4;color:#B83B3B;font-size:.73rem;font-weight:700;box-shadow:inset 0 0 0 1.5px #FD7979;}
      .dt-banner.err{background:#FEE2E2;color:#991B1B;}
      .dt-stat-strip{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;}
      @media(max-width:860px){.dt-stat-strip{grid-template-columns:repeat(2,1fr);}}
      .dt-stat{padding:10px;border-radius:14px;background:#F4F3EF;text-align:center;display:flex;flex-direction:column;}
      .dt-stat strong{font-size:1.15rem;color:#FD7979;}
      .dt-stat span{font-size:.66rem;color:#555;font-weight:700;}
      .dt-thumbs-strip{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;}
      .dt-mom-mini{flex:0 0 135px;border-radius:12px;overflow:hidden;background:#F4F3EF;display:flex;flex-direction:column;}
      .dt-mom-mini img{width:100%;height:96px;object-fit:cover;background:#111;}
      .dt-mom-mini-meta{padding:6px;display:flex;flex-direction:column;gap:2px;}
      .dt-mom-mini-meta strong{font-size:.67rem;}
      .dt-mom-mini-meta span{font-size:.6rem;color:#666;}
      .dt-song-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;}
      @media(max-width:900px){.dt-song-grid{grid-template-columns:1fr;}}
      .dt-song-card{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;background:#F4F3EF;cursor:pointer;box-shadow:0 2px 5px rgba(0,0,0,.05);}
      .dt-song-card.ticked{background:#FFF3F3;box-shadow:inset 0 0 0 2px #FD7979;}
      .dt-song-play{width:36px;height:36px;border-radius:50%;border:none;cursor:pointer;font-weight:800;background:#DCDAD4;color:#222;flex-shrink:0;}
      .dt-song-play.playing{background:#FD7979;color:#fff;}
      .dt-tick-btn{padding:6px 12px;border-radius:99px;border:none;font-size:.71rem;font-weight:800;cursor:pointer;background:#DCDAD4;color:#222;}
      .dt-tick-btn.active{background:#FD7979;color:#fff;}
      .dt-editor-grid{display:grid;grid-template-columns:minmax(320px,430px) 1fr;gap:16px;align-items:start;}
      @media(max-width:1040px){.dt-editor-grid{grid-template-columns:1fr;}}
      .dt-preview-stage{display:flex;flex-direction:column;align-items:center;gap:10px;padding:15px;border-radius:22px;background:#D8D7D2;box-shadow:inset 0 6px 12px rgba(89,84,74,.44),0 1.5px 0 #fff;position:sticky;top:76px;}
      .dt-canvas-box{border-radius:16px;overflow:hidden;box-shadow:0 16px 34px rgba(0,0,0,.35);background:#000;cursor:grab;}
      .dt-canvas-box:active{cursor:grabbing;}
      .dt-scroll-list{display:flex;flex-direction:column;gap:8px;max-height:600px;overflow-y:auto;padding-right:4px;}
      .dt-moment-card{border-radius:15px;background:#F4F3EF;overflow:hidden;box-shadow:0 2px 5px rgba(0,0,0,.05);}
      .dt-moment-card.active{box-shadow:inset 0 0 0 2px #FD7979;background:#FFF9F9;}
      .dt-moment-head{display:flex;gap:10px;align-items:center;padding:9px 11px;cursor:pointer;}
      .dt-ref-thumb{width:46px;height:64px;object-fit:cover;border-radius:8px;background:#111;flex-shrink:0;}
      .dt-slot-idx{width:36px;height:36px;border-radius:10px;background:#E2E0DA;display:grid;place-items:center;font-weight:800;font-size:.74rem;}
      .dt-badges{display:flex;flex-wrap:wrap;gap:4px;margin:3px 0;}
      .dt-b{padding:2px 7px;border-radius:99px;font-size:.61rem;font-weight:700;background:#E4E2DC;color:#333;}
      .dt-b.coral{background:#FFE2E2;color:#B83232;}
      .dt-slot-drawer{padding:9px 11px 12px;border-top:1px solid rgba(0,0,0,.07);display:flex;flex-direction:column;gap:8px;}
      .dt-subtabs{display:flex;gap:5px;flex-wrap:wrap;}
      .dt-subtab{padding:5px 9px;border-radius:9px;border:none;font-size:.66rem;font-weight:800;cursor:pointer;background:#E2E0DA;color:#333;}
      .dt-subtab.active{background:#FD7979;color:#fff;}
      .dt-subbox{display:flex;flex-direction:column;gap:8px;padding:9px;border-radius:12px;background:#EAE8E2;}
      .dt-row-2{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
      .dt-row-3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px;}
      .dt-row-4{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;}
      @media(max-width:680px){.dt-row-3,.dt-row-4{grid-template-columns:1fr 1fr;}}
      .dt-mini-f{display:flex;flex-direction:column;gap:3px;font-size:.63rem;font-weight:700;color:#444;}
      .dt-fx-chip{display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:99px;background:#FFF;font-size:.66rem;box-shadow:0 1px 3px rgba(0,0,0,.08);}
      .dt-el-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:7px;max-height:220px;overflow-y:auto;}
      .dt-el-card{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px;border-radius:11px;background:#F7F6F2;text-align:center;}
      .dt-el-card img{width:64px;height:64px;object-fit:contain;border-radius:6px;background:repeating-conic-gradient(#e5e5e5 0% 25%,#fff 0% 50%) 50%/12px 12px;}
      .dt-el-card small{font-size:.61rem;font-weight:700;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    `;
    document.head.appendChild(s);
  }

  function mountInsideReelClone() {
    const shell = document.querySelector("#view-reel-recreate .rr-v2-shell");
    if (!shell || document.getElementById("dt-studio-host")) return;
    injectStyles();

    const topbar = shell.querySelector(".rr-topbar");
    const classicFlow = shell.querySelector(".rr-v2-flowbar");
    const classicForm = shell.querySelector("#rr-composer-form");
    const classicFeed = shell.querySelector("#rr-feed");

    const modeBar = document.createElement("div");
    modeBar.className = "dt-mode-bar";
    modeBar.innerHTML = `
      <button type="button" class="dt-mode-btn active" id="dt-mode-ditto">
        <span class="dt-dot">✦</span> Exact Ditto Reel Clone &amp; Hinglish AI Director (Moment-by-Moment)
      </button>
      <button type="button" class="dt-mode-btn" id="dt-mode-classic">
        ⚡ Classic 13-Step Auto Batch &amp; NLE Project Export (.AEP / .XML / CapCut)
      </button>`;

    hostEl = document.createElement("div");
    hostEl.id = "dt-studio-host";

    if (topbar && topbar.nextSibling) {
      shell.insertBefore(modeBar, topbar.nextSibling);
      shell.insertBefore(hostEl, modeBar.nextSibling);
    } else {
      shell.prepend(hostEl);
      shell.prepend(modeBar);
    }

    function setMode(mode) {
      const isDitto = mode === "ditto";
      modeBar.querySelector("#dt-mode-ditto")?.classList.toggle("active", isDitto);
      modeBar.querySelector("#dt-mode-classic")?.classList.toggle("active", !isDitto);
      hostEl.style.display = isDitto ? "block" : "none";
      if (classicFlow) classicFlow.style.display = isDitto ? "none" : "";
      if (classicForm) classicForm.style.display = isDitto ? "none" : "";
      if (classicFeed) classicFeed.style.display = isDitto ? "none" : "";
      if (!isDitto) setPlaying(false);
    }

    modeBar.querySelector("#dt-mode-ditto")?.addEventListener("click", () => setMode("ditto"));
    modeBar.querySelector("#dt-mode-classic")?.addEventListener("click", () => setMode("classic"));

    // Preserve Beat Studio & Editor Handoff direct sub-tab links cleanly
    const origOpenSub = window.EA_OPEN_RR_SUBTAB;
    window.EA_OPEN_RR_SUBTAB = function (tab) {
      if (tab === "rr-audio" || tab === "rr-export") setMode("classic");
      else setMode("ditto");
      if (origOpenSub) origOpenSub(tab);
    };

    setMode("ditto");
    // Pre-load any recently uploaded studio clips so users don't even have to re-upload!
    fetch("/api/v1/tools/montage/media")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.items)) {
          d.items
            .filter((x) => (x.kind === "video" || x.kind === "image") && !String(x.media_id || "").startsWith("fx_") && !String(x.media_id || "").startsWith("ref_"))
            .slice(0, 10)
            .forEach(registerMediaEntry);
          if (st.step === 1) render();
        }
      })
      .catch(() => {});
    render();
  }

  window.EA_DITTO_STUDIO = {
    mount: mountInsideReelClone,
    getState: () => st,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(mountInsideReelClone, 30));
  } else {
    setTimeout(mountInsideReelClone, 30);
  }
})();
