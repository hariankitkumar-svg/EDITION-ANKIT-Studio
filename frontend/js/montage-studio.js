/**
 * EDITION ANKIT — Cinema Montage Studio
 * Frame-accurate multi-layer video compositor, text masking, split-screen,
 * 12 mask-based transitions, 10 editable presets, multi-track timeline,
 * Undo/Redo, and real 1080p MP4 export via shared composition.json schema.
 */
(function () {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = (p = "l") => `${p}_${Math.random().toString(36).slice(2, 8)}`;

  const MASK_TYPES = [
    "none",
    "rect",
    "circle",
    "ellipse",
    "v_split",
    "h_split",
    "center_out",
    "edge_to_center",
    "slide",
    "diagonal",
    "multi_panel",
    "rect_window_expand",
    "custom_rect",
  ];

  const TRANSITION_TYPES = [
    { id: "none", label: "None (Cut)" },
    { id: "rect_mask_cut", label: "Rectangular Mask Cut" },
    { id: "v_split_cut", label: "Vertical Split Mask Cut" },
    { id: "h_split_cut", label: "Horizontal Split Mask Cut" },
    { id: "multi_panel_reveal", label: "Multi-Panel Reveal" },
    { id: "center_out", label: "Center-Out Mask Reveal" },
    { id: "edge_to_center", label: "Edge-to-Center Reveal" },
    { id: "rect_window_expand", label: "Expanding Rectangular Window" },
    { id: "sliding_mask", label: "Sliding Mask Transition" },
    { id: "diagonal_wipe", label: "Diagonal Mask Wipe" },
    { id: "multi_window", label: "Multiple Rect Window" },
    { id: "split_to_full", label: "Split-to-Full-Screen" },
    { id: "custom_mask", label: "Custom Mask Transition" },
  ];

  const FONT_LIST = [
    "Impact",
    "Anton",
    "Bebas Neue",
    "Oswald",
    "Montserrat",
    "Playfair Display",
    "Inter",
    "Poppins",
    "Syne",
    "Archivo Black",
  ];

  const PRESETS = [
    {
      id: "text_mask_opening",
      name: "1. Text Mask Opening",
      desc: "Cinematic animated footage inside bold typography",
      build: (m) => ({
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#0A0A0D",
        audio_media_id: m.audio || "",
        layers: [
          { id: uid(), name: "Background Dim Footage", type: "video", media_id: m.v1, start_sec: 0, end_sec: 6, opacity: 0.25, scale: 1.08, pan_x: 0, pan_y: 0, offset_sec: 0, masks: [], transition_in: { type: "none", duration_sec: 0.5 } },
          { id: uid(), name: "Text Mask: WANDER", type: "text_mask", text: "WANDER\nTHE WORLD", media_id: m.v2, font: "Impact", font_size: 165, letter_spacing: 6, align: "center", reveal: "word", x: 0.5, y: 0.5, start_sec: 0, end_sec: 3.4, opacity: 1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0, masks: [], transition_in: { type: "center_out", duration_sec: 0.65 } },
          { id: uid(), name: "Full Reveal Shot", type: "video", media_id: m.v1, start_sec: 3.2, end_sec: 6, opacity: 1, scale: 1.02, pan_x: 0, pan_y: 0, offset_sec: 0.5, masks: [], transition_in: { type: "rect_window_expand", duration_sec: 0.7 } },
          { id: uid(), name: "Outline Title", type: "text", text: "CHAPTER 01", font: "Oswald", font_size: 68, letter_spacing: 10, align: "center", color: "#FFFFFF", outline_only: true, stroke_width: 3, stroke_color: "#FFFFFF", shadow: true, reveal: "letter", x: 0.5, y: 0.82, start_sec: 3.5, end_sec: 6, opacity: 0.95, masks: [], transition_in: { type: "none", duration_sec: 0.4 } },
        ],
      }),
    },
    {
      id: "three_vertical_panels",
      name: "2. 3-Vertical Panel Reveal",
      desc: "Three synchronized vertical video panels with title",
      build: (m) => ({
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#060608",
        audio_media_id: m.audio || "",
        layers: [
          {
            id: uid(), name: "3 Vertical Panels", type: "split_screen", layout: "vertical", gap_px: 8, combine_to_full_at: 1.1,
            start_sec: 0, end_sec: 6, opacity: 1,
            panels: [
              { media_id: m.v1, scale: 1.08, pan_x: 0, pan_y: 0, offset_sec: 0 },
              { media_id: m.v2, scale: 1.12, pan_x: 0, pan_y: 0, offset_sec: 0.8 },
              { media_id: m.v3, scale: 1.06, pan_x: 0, pan_y: 0, offset_sec: 1.4 },
            ],
            masks: [], transition_in: { type: "multi_panel_reveal", duration_sec: 0.9 },
          },
          { id: uid(), name: "Center Title", type: "text", text: "THREE\nPERSPECTIVES", font: "Impact", font_size: 96, letter_spacing: 5, align: "center", color: "#FFFFFF", outline_only: false, stroke_width: 3, stroke_color: "#000000", shadow: true, reveal: "word", x: 0.5, y: 0.5, start_sec: 0.4, end_sec: 5.8, opacity: 1, masks: [], transition_in: { type: "none", duration_sec: 0.3 } },
        ],
      }),
    },
    {
      id: "split_to_fullscreen",
      name: "3. Split → Full Screen",
      desc: "Starts split and smoothly merges into one full shot",
      build: (m) => ({
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#09090B",
        audio_media_id: m.audio || "",
        layers: [
          {
            id: uid(), name: "Split → Full Screen", type: "split_screen", layout: "vertical", gap_px: 6, combine_to_full_at: 0.52,
            start_sec: 0, end_sec: 6, opacity: 1,
            panels: [
              { media_id: m.v1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0 },
              { media_id: m.v2, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0.5 },
            ],
            masks: [], transition_in: { type: "v_split_cut", duration_sec: 0.6 },
          },
          { id: uid(), name: "Subtitle", type: "text", text: "ESCAPE ORDINARY", font: "Montserrat", font_size: 64, letter_spacing: 8, align: "center", color: "#FFFFFF", outline_only: true, stroke_width: 2, stroke_color: "#FFFFFF", shadow: true, reveal: "letter", x: 0.5, y: 0.78, start_sec: 3.1, end_sec: 5.9, opacity: 0.96, masks: [], transition_in: { type: "none", duration_sec: 0.3 } },
        ],
      }),
    },
    {
      id: "outline_typography",
      name: "4. Outline Type Over Video",
      desc: "Minimal hollow outline typography layered on footage",
      build: (m) => ({
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#0B0B0F",
        audio_media_id: m.audio || "",
        layers: [
          { id: uid(), name: "Base Footage", type: "video", media_id: m.v1, start_sec: 0, end_sec: 6, opacity: 1, scale: 1.04, pan_x: 0, pan_y: 0, offset_sec: 0, masks: [], transition_in: { type: "center_out", duration_sec: 0.6 } },
          { id: uid(), name: "Hollow Outline Top", type: "text", text: "CINEMA", font: "Impact", font_size: 168, letter_spacing: 8, align: "center", color: "#FFFFFF", outline_only: true, stroke_width: 4, stroke_color: "#FFFFFF", shadow: false, reveal: "none", x: 0.5, y: 0.35, start_sec: 0.2, end_sec: 6, opacity: 0.92, masks: [], transition_in: { type: "none", duration_sec: 0.3 } },
          { id: uid(), name: "Solid Center Word", type: "text", text: "TRAVEL", font: "Impact", font_size: 168, letter_spacing: 8, align: "center", color: "#FFFFFF", outline_only: false, stroke_width: 0, stroke_color: "#000000", shadow: true, reveal: "letter", x: 0.5, y: 0.50, start_sec: 0.4, end_sec: 6, opacity: 1, masks: [], transition_in: { type: "none", duration_sec: 0.3 } },
          { id: uid(), name: "Hollow Outline Bot", type: "text", text: "STORIES", font: "Impact", font_size: 168, letter_spacing: 8, align: "center", color: "#FFFFFF", outline_only: true, stroke_width: 4, stroke_color: "#FFFFFF", shadow: false, reveal: "none", x: 0.5, y: 0.65, start_sec: 0.6, end_sec: 6, opacity: 0.92, masks: [], transition_in: { type: "none", duration_sec: 0.3 } },
        ],
      }),
    },
    {
      id: "rect_mask_montage",
      name: "5. Rectangular Mask Montage",
      desc: "Animated framed rectangular window reveals",
      build: (m) => ({
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#0A0A0C",
        audio_media_id: m.audio || "",
        layers: [
          { id: uid(), name: "Soft Backdrop", type: "video", media_id: m.v2, start_sec: 0, end_sec: 6, opacity: 0.35, scale: 1.15, pan_x: 0, pan_y: 0, offset_sec: 0.3, masks: [], transition_in: { type: "none", duration_sec: 0.3 } },
          { id: uid(), name: "Framed Window 1", type: "video", media_id: m.v1, start_sec: 0, end_sec: 3.1, opacity: 1, scale: 1.0, pan_x: 0, pan_y: 0, offset_sec: 0, masks: [{ type: "rect", x: 0.5, y: 0.48, w: 0.72, h: 0.55, w_end: 0.92, h_end: 0.76, feather: 4, opacity: 1, invert: false }], transition_in: { type: "rect_window_expand", duration_sec: 0.6 } },
          { id: uid(), name: "Framed Window 2", type: "video", media_id: m.v3, start_sec: 2.8, end_sec: 6, opacity: 1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0.6, masks: [{ type: "rect", x: 0.5, y: 0.5, w: 0.62, h: 0.42, w_end: 1.0, h_end: 1.0, feather: 2, opacity: 1, invert: false }], transition_in: { type: "diagonal_wipe", duration_sec: 0.7 } },
          { id: uid(), name: "Corner Label", type: "text", text: "FRAME BY FRAME", font: "Oswald", font_size: 48, letter_spacing: 6, align: "center", color: "#FFFFFF", outline_only: false, stroke_width: 0, shadow: true, reveal: "word", x: 0.5, y: 0.88, start_sec: 0.3, end_sec: 5.8, opacity: 0.9, masks: [], transition_in: { type: "none", duration_sec: 0.2 } },
        ],
      }),
    },
    {
      id: "mask_cinematic_cuts",
      name: "6. Mask-Based Cinematic Cuts",
      desc: "Chain of vertical, horizontal & diagonal mask cuts",
      build: (m) => ({
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#050507",
        audio_media_id: m.audio || "",
        layers: [
          { id: uid(), name: "Shot 1 (Base)", type: "video", media_id: m.v1, start_sec: 0, end_sec: 2.4, opacity: 1, scale: 1.02, pan_x: 0, pan_y: 0, offset_sec: 0, masks: [], transition_in: { type: "none", duration_sec: 0.2 } },
          { id: uid(), name: "Shot 2 (V-Split Cut)", type: "video", media_id: m.v2, start_sec: 1.9, end_sec: 4.1, opacity: 1, scale: 1.04, pan_x: 0, pan_y: 0, offset_sec: 0.4, masks: [], transition_in: { type: "v_split_cut", duration_sec: 0.55 } },
          { id: uid(), name: "Shot 3 (Diagonal Cut)", type: "video", media_id: m.v3, start_sec: 3.6, end_sec: 6, opacity: 1, scale: 1.06, pan_x: 0, pan_y: 0, offset_sec: 0.8, masks: [], transition_in: { type: "diagonal_wipe", duration_sec: 0.65 } },
        ],
      }),
    },
    {
      id: "word_by_word_travel",
      name: "7. Word-by-Word Travel",
      desc: "Rapid kinetic words synced with footage cuts",
      build: (m) => ({
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#09090D",
        audio_media_id: m.audio || "",
        layers: [
          { id: uid(), name: "Clip A", type: "video", media_id: m.v1, start_sec: 0, end_sec: 2.2, opacity: 1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0, masks: [], transition_in: { type: "none", duration_sec: 0.2 } },
          { id: uid(), name: "Clip B", type: "video", media_id: m.v2, start_sec: 2.0, end_sec: 4.2, opacity: 1, scale: 1.08, pan_x: 0, pan_y: 0, offset_sec: 0.3, masks: [], transition_in: { type: "sliding_mask", duration_sec: 0.45 } },
          { id: uid(), name: "Clip C", type: "video", media_id: m.v3, start_sec: 4.0, end_sec: 6.0, opacity: 1, scale: 1.06, pan_x: 0, pan_y: 0, offset_sec: 0.7, masks: [], transition_in: { type: "h_split_cut", duration_sec: 0.45 } },
          { id: uid(), name: "Word Sequence", type: "text", text: "DREAM DISCOVER EXPLORE RETURN", font: "Impact", font_size: 118, letter_spacing: 4, align: "center", color: "#FFFFFF", outline_only: false, stroke_width: 3, stroke_color: "#000000", shadow: true, reveal: "word", x: 0.5, y: 0.5, start_sec: 0.1, end_sec: 5.9, opacity: 1, masks: [], transition_in: { type: "none", duration_sec: 0.2 } },
        ],
      }),
    },
    {
      id: "multi_window_reveal",
      name: "8. Multi Footage Window",
      desc: "Horizontal & multi-panel split grid reveal",
      build: (m) => ({
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#0A0A0D",
        audio_media_id: m.audio || "",
        layers: [
          {
            id: uid(), name: "Horizontal Split", type: "split_screen", layout: "horizontal", gap_px: 10, combine_to_full_at: 1.1,
            start_sec: 0, end_sec: 6, opacity: 1,
            panels: [
              { media_id: m.v1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0 },
              { media_id: m.v2, scale: 1.08, pan_x: 0, pan_y: 0, offset_sec: 0.6 },
              { media_id: m.v3, scale: 1.04, pan_x: 0, pan_y: 0, offset_sec: 1.2 },
            ],
            masks: [], transition_in: { type: "multi_window", duration_sec: 0.8 },
          },
        ],
      }),
    },
    {
      id: "black_screen_typo",
      name: "9. Black Screen Typography",
      desc: "Dramatic minimal black title card into full footage",
      build: (m) => ({
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#000000",
        audio_media_id: m.audio || "",
        layers: [
          { id: uid(), name: "Black Intro Text", type: "text", text: "SOME PLACES\nCHANGE YOU", font: "Playfair Display", font_size: 86, letter_spacing: 4, align: "center", color: "#FFFFFF", outline_only: false, stroke_width: 0, shadow: false, reveal: "letter", x: 0.5, y: 0.48, start_sec: 0, end_sec: 2.6, opacity: 1, masks: [], transition_in: { type: "none", duration_sec: 0.3 } },
          { id: uid(), name: "Cinematic Reveal", type: "video", media_id: m.v1, start_sec: 2.3, end_sec: 6.0, opacity: 1, scale: 1.04, pan_x: 0, pan_y: 0, offset_sec: 0, masks: [], transition_in: { type: "edge_to_center", duration_sec: 0.8 } },
        ],
      }),
    },
    {
      id: "rapid_match_cut",
      name: "10. Rapid Match Cut Montage",
      desc: "Fast rhythmic cuts with center-out & sliding wipes",
      build: (m) => ({
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#09090B",
        audio_media_id: m.audio || "",
        layers: [
          { id: uid(), name: "Cut 1", type: "video", media_id: m.v1, start_sec: 0, end_sec: 1.2, opacity: 1, scale: 1.02, pan_x: 0, pan_y: 0, offset_sec: 0, masks: [], transition_in: { type: "none", duration_sec: 0.1 } },
          { id: uid(), name: "Cut 2", type: "video", media_id: m.v2, start_sec: 1.0, end_sec: 2.2, opacity: 1, scale: 1.06, pan_x: 0, pan_y: 0, offset_sec: 0.4, masks: [], transition_in: { type: "rect_mask_cut", duration_sec: 0.25 } },
          { id: uid(), name: "Cut 3", type: "video", media_id: m.v3, start_sec: 2.0, end_sec: 3.2, opacity: 1, scale: 1.04, pan_x: 0, pan_y: 0, offset_sec: 0.8, masks: [], transition_in: { type: "sliding_mask", duration_sec: 0.25 } },
          { id: uid(), name: "Cut 4", type: "video", media_id: m.v1, start_sec: 3.0, end_sec: 4.5, opacity: 1, scale: 1.12, pan_x: 0, pan_y: 0, offset_sec: 1.5, masks: [], transition_in: { type: "center_out", duration_sec: 0.3 } },
          { id: uid(), name: "Cut 5", type: "video", media_id: m.v2, start_sec: 4.3, end_sec: 6.0, opacity: 1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 2.1, masks: [], transition_in: { type: "diagonal_wipe", duration_sec: 0.35 } },
          { id: uid(), name: "Pulse Label", type: "text", text: "MOTION", font: "Impact", font_size: 132, letter_spacing: 12, align: "center", color: "#FFFFFF", outline_only: true, stroke_width: 3, stroke_color: "#FFFFFF", shadow: true, reveal: "none", x: 0.5, y: 0.5, start_sec: 0, end_sec: 6, opacity: 0.88, masks: [], transition_in: { type: "none", duration_sec: 0.1 } },
        ],
      }),
    },
  ];

  // ── Shared State ────────────────────────────────────────────────────────
  let mediaLibrary = []; // [{media_id, filename, kind, url, duration_sec, width, height}]
  let mediaElements = {}; // media_id -> HTMLVideoElement | HTMLImageElement
  let comp = PRESETS[0].build({ v1: "", v2: "", v3: "", audio: "" });
  let selectedLayerId = comp.layers[1]?.id || comp.layers[0]?.id || "";
  let activeTab = "media";
  let currentTime = 0;
  let playing = false;
  let rafId = null;
  let lastTick = 0;
  let tlZoom = 1;
  let historyUndo = [];
  let historyRedo = [];
  let hostEl = null;
  let renderPollTimer = null;

  function ease(t, mode = "ease_in_out") {
    t = Math.max(0, Math.min(1, t));
    if (mode === "linear") return t;
    if (mode === "ease_out") return 1 - Math.pow(1 - t, 3);
    if (mode === "ease_in") return t * t * t;
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function pushUndo() {
    historyUndo.push(JSON.stringify(comp));
    if (historyUndo.length > 35) historyUndo.shift();
    historyRedo = [];
  }

  function undo() {
    if (!historyUndo.length) return;
    historyRedo.push(JSON.stringify(comp));
    comp = JSON.parse(historyUndo.pop());
    if (!comp.layers.some((l) => l.id === selectedLayerId)) selectedLayerId = comp.layers[0]?.id || "";
    renderUI();
  }

  function redo() {
    if (!historyRedo.length) return;
    historyUndo.push(JSON.stringify(comp));
    comp = JSON.parse(historyRedo.pop());
    if (!comp.layers.some((l) => l.id === selectedLayerId)) selectedLayerId = comp.layers[0]?.id || "";
    renderUI();
  }

  function getMediaIds() {
    const vids = mediaLibrary.filter((m) => m.kind === "video" || m.kind === "image").map((m) => m.media_id);
    const aud = mediaLibrary.find((m) => m.kind === "audio")?.media_id || "";
    return {
      v1: vids[0] || "",
      v2: vids[1] || vids[0] || "",
      v3: vids[2] || vids[1] || vids[0] || "",
      audio: aud,
    };
  }

  function ensureMediaEl(m) {
    if (!m || !m.media_id) return null;
    if (mediaElements[m.media_id]) return mediaElements[m.media_id];
    if (m.kind === "image") {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = m.url;
      mediaElements[m.media_id] = img;
      return img;
    }
    if (m.kind === "video") {
      const v = document.createElement("video");
      v.src = m.url;
      v.muted = true;
      v.playsInline = true;
      v.loop = true;
      v.preload = "auto";
      v.crossOrigin = "anonymous";
      mediaElements[m.media_id] = v;
      return v;
    }
    return null;
  }

  function drawMediaCover(ctx, mediaId, tSec, dx, dy, dw, dh, scale = 1, panX = 0, panY = 0) {
    const meta = mediaLibrary.find((m) => m.media_id === mediaId);
    if (!meta) {
      // Clean cinematic gradient placeholder when no clip is attached yet
      const g = ctx.createLinearGradient(dx, dy, dx + dw, dy + dh);
      g.addColorStop(0, "#1E293B");
      g.addColorStop(0.5, "#334155");
      g.addColorStop(1, "#0F172A");
      ctx.fillStyle = g;
      ctx.fillRect(dx, dy, dw, dh);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.font = `600 ${Math.max(11, Math.round(dw * 0.045))}px Inter, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("UPLOAD CLIP", dx + dw / 2, dy + dh / 2);
      return;
    }
    const el = ensureMediaEl(meta);
    if (!el) return;
    let sw = 0, sh = 0;
    if (meta.kind === "image") {
      if (!el.complete || !el.naturalWidth) return;
      sw = el.naturalWidth; sh = el.naturalHeight;
    } else {
      if (el.readyState < 2) return;
      const dur = el.duration || meta.duration_sec || 5;
      const tgt = ((tSec % dur) + dur) % dur;
      if (Math.abs(el.currentTime - tgt) > 0.08 && !playing) {
        try { el.currentTime = tgt; } catch (_) {}
      } else if (playing && el.paused) {
        el.play().catch(() => {});
      }
      sw = el.videoWidth; sh = el.videoHeight;
    }
    if (!sw || !sh) return;
    const fit = Math.max(dw / sw, dh / sh) * Math.max(0.2, scale);
    const rw = sw * fit;
    const rh = sh * fit;
    const cx = dx + (dw - rw) / 2 + panX * dw * 0.5;
    const cy = dy + (dh - rh) / 2 + panY * dh * 0.5;
    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, dy, dw, dh);
    ctx.clip();
    ctx.drawImage(el, cx, cy, rw, rh);
    ctx.restore();
  }

  function applyMaskPath(ctx, mask, W, H, prog) {
    const t = String(mask.type || "rect");
    const mx = Number(mask.x ?? 0.5) * W;
    const my = Number(mask.y ?? 0.5) * H;
    const w0 = Number(mask.w ?? 0.8), w1 = Number(mask.w_end ?? w0);
    const h0 = Number(mask.h ?? 0.6), h1 = Number(mask.h_end ?? h0);
    const e = ease(prog, mask.ease || "ease_in_out");
    const mw = (w0 + (w1 - w0) * e) * W;
    const mh = (h0 + (h1 - h0) * e) * H;
    ctx.beginPath();
    if (t === "circle" || t === "center_out") {
      const r = t === "center_out" ? Math.hypot(W, H) * 0.55 * e : Math.min(mw, mh) * 0.5;
      ctx.arc(mx, my, Math.max(1, r), 0, Math.PI * 2);
    } else if (t === "ellipse") {
      ctx.ellipse(mx, my, Math.max(1, mw * 0.5), Math.max(1, mh * 0.5), 0, 0, Math.PI * 2);
    } else if (t === "diagonal" || t === "diagonal_wipe") {
      const off = (e * 1.6 - 0.3) * (W + H);
      ctx.moveTo(0, 0); ctx.lineTo(off, 0); ctx.lineTo(0, off); ctx.closePath();
    } else if (t === "v_split" || t === "v_split_cut") {
      const hw = (W * 0.5) * e;
      ctx.rect(W * 0.5 - hw, 0, hw * 2, H);
    } else if (t === "h_split" || t === "h_split_cut") {
      const hh = (H * 0.5) * e;
      ctx.rect(0, H * 0.5 - hh, W, hh * 2);
    } else if (t === "slide" || t === "sliding_mask") {
      ctx.rect(0, 0, W * e, H);
    } else if (t === "multi_panel" || t === "multi_panel_reveal" || t === "multi_window") {
      const n = 3;
      for (let i = 0; i < n; i++) {
        const pw = W / n;
        ctx.rect(i * pw, 0, pw * e, H);
      }
    } else if (t === "edge_to_center") {
      const hw = (W * 0.5) * e;
      ctx.rect(0, 0, hw, H);
      ctx.rect(W - hw, 0, hw, H);
    } else if (t === "rect_window_expand" || t === "rect_mask_cut") {
      const rw = W * Math.max(0.02, e);
      const rh = H * Math.max(0.02, e);
      ctx.rect((W - rw) * 0.5, (H - rh) * 0.5, rw, rh);
    } else {
      ctx.rect(mx - mw * 0.5, my - mh * 0.5, mw, mh);
    }
  }

  function revealText(raw, mode, prog) {
    const txt = String(raw || "");
    if (!mode || mode === "none") return txt;
    if (mode === "word") {
      const words = txt.split(/\s+/).filter(Boolean);
      if (!words.length) return txt;
      const count = Math.max(1, Math.min(words.length, Math.ceil(prog * words.length * 1.15)));
      return words.slice(0, count).join(" ");
    }
    if (mode === "letter") {
      const count = Math.max(1, Math.min(txt.length, Math.ceil(prog * txt.length * 1.1)));
      return txt.slice(0, count);
    }
    return txt;
  }

  function renderTextLines(ctx, txt, x, y, fontStr, letterSpacing, drawMode, fillColor, strokeColor, strokeWidth, shadow) {
    const lines = String(txt || "").split("\n");
    const sizeMatch = fontStr.match(/(\d+(?:\.\d+)?)px/);
    const px = sizeMatch ? parseFloat(sizeMatch[1]) : 48;
    const lh = px * 1.12;
    const startY = y - ((lines.length - 1) * lh) * 0.5;
    ctx.font = fontStr;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (shadow) {
      ctx.shadowColor = "rgba(0,0,0,0.65)";
      ctx.shadowBlur = Math.max(4, px * 0.14);
      ctx.shadowOffsetY = Math.max(2, px * 0.05);
    } else {
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
    }
    lines.forEach((line, i) => {
      const ly = startY + i * lh;
      if (letterSpacing && "letterSpacing" in ctx) {
        try { ctx.letterSpacing = `${letterSpacing}px`; } catch (_) {}
      }
      if (drawMode === "fill" || drawMode === "both") {
        ctx.fillStyle = fillColor;
        ctx.fillText(line, x, ly);
      }
      if ((drawMode === "stroke" || drawMode === "both") && strokeWidth > 0) {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth;
        ctx.strokeText(line, x, ly);
      }
    });
    if ("letterSpacing" in ctx) { try { ctx.letterSpacing = "0px"; } catch (_) {} }
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
  }

  function drawPreview() {
    const canvas = hostEl?.querySelector("#mtg-canvas");
    if (!canvas) return;
    const W = canvas.width;
    const H = canvas.height;
    const scaleRatio = W / Math.max(1, Number(comp.width || 1080));
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = comp.background || "#0A0A0D";
    ctx.fillRect(0, 0, W, H);

    const off = document.createElement("canvas");
    off.width = W; off.height = H;
    const octx = off.getContext("2d");

    for (const layer of comp.layers || []) {
      const s = Number(layer.start_sec ?? 0);
      const e = Number(layer.end_sec ?? comp.duration_sec);
      if (currentTime < s || currentTime > e) continue;
      const localT = currentTime - s;
      const dur = Math.max(0.05, e - s);
      const lProg = Math.max(0, Math.min(1, localT / dur));
      const lOp = Math.max(0, Math.min(1, Number(layer.opacity ?? 1)));

      octx.clearRect(0, 0, W, H);
      octx.save();

      // Transition-in clipping
      const tr = layer.transition_in || {};
      const trType = tr.type || "none";
      const trDur = Number(tr.duration_sec || 0);
      if (trType !== "none" && trDur > 0 && localT < trDur) {
        applyMaskPath(octx, { type: trType }, W, H, localT / trDur);
        octx.clip();
      }

      // Layer masks clipping
      const masks = Array.isArray(layer.masks) ? layer.masks : [];
      for (const m of masks) {
        if (!m || m.type === "none") continue;
        octx.save();
        applyMaskPath(octx, m, W, H, lProg);
        octx.restore();
        octx.clip();
      }

      if (layer.type === "video" || layer.type === "image") {
        drawMediaCover(octx, layer.media_id, localT + Number(layer.offset_sec || 0), 0, 0, W, H, Number(layer.scale || 1), Number(layer.pan_x || 0), Number(layer.pan_y || 0));
      } else if (layer.type === "text_mask") {
        const txt = revealText(layer.text, layer.reveal, lProg);
        const fpx = Math.max(16, Math.round(Number(layer.font_size || 130) * scaleRatio));
        renderTextLines(
          octx, txt,
          Number(layer.x ?? 0.5) * W, Number(layer.y ?? 0.5) * H,
          `900 ${fpx}px "${layer.font || "Impact"}", Impact, sans-serif`,
          Number(layer.letter_spacing || 2) * scaleRatio,
          "fill", "#FFFFFF", "#FFFFFF", 0, false
        );
        octx.globalCompositeOperation = "source-in";
        drawMediaCover(octx, layer.media_id, localT + Number(layer.offset_sec || 0), 0, 0, W, H, Number(layer.scale || 1), Number(layer.pan_x || 0), Number(layer.pan_y || 0));
        octx.globalCompositeOperation = "source-over";
      } else if (layer.type === "text") {
        const txt = revealText(layer.text, layer.reveal, lProg);
        const fpx = Math.max(12, Math.round(Number(layer.font_size || 80) * scaleRatio));
        const mode = layer.outline_only ? "stroke" : (Number(layer.stroke_width || 0) > 0 ? "both" : "fill");
        renderTextLines(
          octx, txt,
          Number(layer.x ?? 0.5) * W, Number(layer.y ?? 0.5) * H,
          `800 ${fpx}px "${layer.font || "Impact"}", Impact, sans-serif`,
          Number(layer.letter_spacing || 2) * scaleRatio,
          mode,
          layer.color || "#FFFFFF",
          layer.stroke_color || "#FFFFFF",
          Math.max(1, Number(layer.stroke_width || 2) * scaleRatio),
          Boolean(layer.shadow)
        );
      } else if (layer.type === "split_screen") {
        const panels = Array.isArray(layer.panels) ? layer.panels : [];
        const nP = Math.max(1, panels.length);
        const layout = String(layer.layout || "vertical");
        const gap = Math.max(0, Number(layer.gap_px || 6) * scaleRatio);
        const combAt = Number(layer.combine_to_full_at ?? 1.1);
        const comb = combAt < 1 && lProg > combAt ? ease((lProg - combAt) / Math.max(0.05, 1 - combAt)) : 0;
        panels.forEach((p, pi) => {
          let x0, y0, x1, y1;
          if (layout === "horizontal") {
            const ph = H / nP;
            x0 = 0; y0 = pi * ph + gap * 0.5; x1 = W; y1 = (pi + 1) * ph - gap * 0.5;
          } else {
            const pw = W / nP;
            x0 = pi * pw + gap * 0.5; y0 = 0; x1 = (pi + 1) * pw - gap * 0.5; y1 = H;
          }
          if (comb > 0 && pi === 0) {
            x0 *= (1 - comb); y0 *= (1 - comb);
            x1 += (W - x1) * comb; y1 += (H - y1) * comb;
          } else if (comb > 0.95 && pi > 0) return;
          drawMediaCover(octx, p.media_id, localT + Number(p.offset_sec || 0), x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0), Number(p.scale || 1), Number(p.pan_x || 0), Number(p.pan_y || 0));
        });
      } else if (layer.type === "shape") {
        octx.fillStyle = layer.color || "#FFFFFF";
        octx.fillRect(0, 0, W, H);
      }

      octx.restore();
      ctx.save();
      ctx.globalAlpha = lOp;
      ctx.drawImage(off, 0, 0);
      ctx.restore();
    }

    const tc = hostEl?.querySelector("#mtg-tc");
    if (tc) tc.textContent = `${currentTime.toFixed(2)}s / ${Number(comp.duration_sec).toFixed(2)}s`;
    const scrub = hostEl?.querySelector("#mtg-scrub");
    if (scrub && !scrub.matches(":active")) scrub.value = String(currentTime);
    const playhead = hostEl?.querySelector("#mtg-playhead");
    if (playhead) playhead.style.left = `${(currentTime / Math.max(0.1, Number(comp.duration_sec))) * 100}%`;
  }

  function tick(ts) {
    if (!playing) return;
    if (!lastTick) lastTick = ts;
    const dt = (ts - lastTick) / 1000;
    lastTick = ts;
    currentTime += dt;
    if (currentTime > Number(comp.duration_sec)) currentTime = 0;
    drawPreview();
    rafId = requestAnimationFrame(tick);
  }

  function togglePlay() {
    playing = !playing;
    lastTick = 0;
    const btn = hostEl?.querySelector("#mtg-play-btn");
    if (btn) btn.textContent = playing ? "❚❚ Pause" : "▶ Play";
    Object.values(mediaElements).forEach((el) => {
      if (el.tagName === "VIDEO") {
        if (!playing) el.pause();
      }
    });
    if (playing) rafId = requestAnimationFrame(tick);
    else if (rafId) cancelAnimationFrame(rafId);
  }

  function selectedLayer() {
    return (comp.layers || []).find((l) => l.id === selectedLayerId) || null;
  }

  function mediaOptionsHTML(selectedId) {
    let html = `<option value="">— Select Uploaded Clip —</option>`;
    mediaLibrary.filter((m) => m.kind === "video" || m.kind === "image").forEach((m) => {
      html += `<option value="${esc(m.media_id)}" ${m.media_id === selectedId ? "selected" : ""}>${esc(m.filename)} (${m.kind})</option>`;
    });
    return html;
  }

  function renderInspector() {
    const box = hostEl?.querySelector("#mtg-inspector-body");
    if (!box) return;
    const l = selectedLayer();

    if (activeTab === "media") {
      box.innerHTML = `
        <div class="mtg-insp-group">
          <label class="btn-cobalt btn-sm" style="cursor:pointer; display:inline-flex; align-items:center; gap:6px; justify-content:center; width:100%;">
            <input type="file" id="mtg-upload-input" multiple accept="video/*,image/*,audio/*" hidden />
            + Upload Videos / Images / Audio
          </label>
          <div class="mtg-media-list">
            ${mediaLibrary.length ? mediaLibrary.map((m) => `
              <div class="mtg-media-item">
                <span class="mono" style="font-size:.68rem; text-transform:uppercase; color:#FD7979;">${esc(m.kind)}</span>
                <strong style="font-size:.76rem; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(m.filename)}</strong>
                <button type="button" class="btn-soft btn-xs" data-mtg-assign="${esc(m.media_id)}" title="Assign to selected layer">Use</button>
              </div>
            `).join("") : `<div class="mono text-muted" style="font-size:.72rem; padding:12px 4px;">Upload your clips/photos here. They auto-fill presets and stay synced for 1080p MP4 export.</div>`}
          </div>
          <label class="mtg-field"><span class="mono">BACKGROUND AUDIO</span>
            <select id="mtg-audio-sel" class="tk-select">
              <option value="">None (Silent)</option>
              ${mediaLibrary.filter((m) => m.kind === "audio" || m.kind === "video").map((m) => `<option value="${esc(m.media_id)}" ${comp.audio_media_id === m.media_id ? "selected" : ""}>${esc(m.filename)}</option>`).join("")}
            </select>
          </label>
        </div>`;
      box.querySelector("#mtg-upload-input")?.addEventListener("change", handleUpload);
      box.querySelector("#mtg-audio-sel")?.addEventListener("change", (ev) => { pushUndo(); comp.audio_media_id = ev.target.value; });
      box.querySelectorAll("[data-mtg-assign]").forEach((b) => {
        b.addEventListener("click", () => {
          const lay = selectedLayer();
          if (!lay) return;
          pushUndo();
          if (lay.type === "split_screen" && lay.panels?.length) lay.panels[0].media_id = b.dataset.mtgAssign;
          else lay.media_id = b.dataset.mtgAssign;
          drawPreview();
          renderInspector();
        });
      });
      return;
    }

    if (activeTab === "layers") {
      box.innerHTML = `
        <div class="mtg-insp-group">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn-soft btn-xs" data-add-layer="video">+ Video</button>
            <button type="button" class="btn-soft btn-xs" data-add-layer="text_mask">+ Text Mask</button>
            <button type="button" class="btn-soft btn-xs" data-add-layer="text">+ Text</button>
            <button type="button" class="btn-soft btn-xs" data-add-layer="split_screen">+ Split Screen</button>
          </div>
          <div class="mtg-layer-list">
            ${(comp.layers || []).map((ly, idx) => `
              <div class="mtg-layer-row ${ly.id === selectedLayerId ? "active" : ""}" data-sel-layer="${ly.id}">
                <div style="flex:1; min-width:0;">
                  <strong style="font-size:.78rem; display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(ly.name)}</strong>
                  <small class="mono text-muted">${esc(ly.type)} · ${Number(ly.start_sec).toFixed(1)}–${Number(ly.end_sec).toFixed(1)}s</small>
                </div>
                <button type="button" class="btn-soft btn-xs" data-mv-up="${idx}">↑</button>
                <button type="button" class="btn-soft btn-xs" data-mv-dn="${idx}">↓</button>
                <button type="button" class="btn-soft btn-xs" data-del-layer="${idx}">✕</button>
              </div>
            `).join("")}
          </div>
          ${l ? `
            <hr style="border:none; border-top:1px solid rgba(0,0,0,.08); margin:6px 0;" />
            <label class="mtg-field"><span class="mono">NAME</span><input type="text" id="mtg-l-name" class="tk-input" value="${esc(l.name)}" /></label>
            <div class="mtg-row-2">
              <label class="mtg-field"><span class="mono">START (s)</span><input type="number" step="0.1" id="mtg-l-start" class="tk-input" value="${Number(l.start_sec || 0)}" /></label>
              <label class="mtg-field"><span class="mono">END (s)</span><input type="number" step="0.1" id="mtg-l-end" class="tk-input" value="${Number(l.end_sec || comp.duration_sec)}" /></label>
            </div>
            <label class="mtg-field"><span class="mono">OPACITY: ${Math.round((l.opacity ?? 1) * 100)}%</span><input type="range" id="mtg-l-op" min="0" max="1" step="0.02" value="${l.opacity ?? 1}" /></label>
            ${(l.type === "video" || l.type === "image" || l.type === "text_mask") ? `
              <label class="mtg-field"><span class="mono">CLIP MEDIA</span><select id="mtg-l-media" class="tk-select">${mediaOptionsHTML(l.media_id)}</select></label>
              <label class="mtg-field"><span class="mono">ZOOM SCALE: ${Number(l.scale || 1).toFixed(2)}x</span><input type="range" id="mtg-l-scale" min="0.5" max="2.5" step="0.02" value="${l.scale || 1}" /></label>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">PAN X</span><input type="range" id="mtg-l-px" min="-1" max="1" step="0.02" value="${l.pan_x || 0}" /></label>
                <label class="mtg-field"><span class="mono">PAN Y</span><input type="range" id="mtg-l-py" min="-1" max="1" step="0.02" value="${l.pan_y || 0}" /></label>
              </div>` : ""}
          ` : ""}
        </div>`;

      box.querySelectorAll("[data-add-layer]").forEach((b) => {
        b.addEventListener("click", () => {
          pushUndo();
          const type = b.dataset.addLayer;
          const m = getMediaIds();
          const nl = type === "text_mask"
            ? { id: uid(), name: "Text Mask", type, text: "TRAVEL", media_id: m.v1, font: "Impact", font_size: 160, letter_spacing: 6, align: "center", reveal: "word", x: 0.5, y: 0.5, start_sec: 0, end_sec: comp.duration_sec, opacity: 1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0, masks: [], transition_in: { type: "center_out", duration_sec: 0.5 } }
            : type === "text"
            ? { id: uid(), name: "Title Layer", type, text: "CINEMA TITLE", font: "Impact", font_size: 96, letter_spacing: 4, align: "center", color: "#FFFFFF", outline_only: false, stroke_width: 2, stroke_color: "#000000", shadow: true, reveal: "letter", x: 0.5, y: 0.5, start_sec: 0, end_sec: comp.duration_sec, opacity: 1, masks: [], transition_in: { type: "none", duration_sec: 0.3 } }
            : type === "split_screen"
            ? { id: uid(), name: "Split Screen", type, layout: "vertical", gap_px: 6, combine_to_full_at: 1.1, start_sec: 0, end_sec: comp.duration_sec, opacity: 1, panels: [{ media_id: m.v1, scale: 1, pan_x: 0, pan_y: 0, offset_sec: 0 }, { media_id: m.v2, scale: 1, pan_x: 0, pan_y: 0, offset_sec: 0.5 }], masks: [], transition_in: { type: "multi_panel_reveal", duration_sec: 0.6 } }
            : { id: uid(), name: "Video Clip", type: "video", media_id: m.v1, start_sec: 0, end_sec: comp.duration_sec, opacity: 1, scale: 1, pan_x: 0, pan_y: 0, offset_sec: 0, masks: [], transition_in: { type: "none", duration_sec: 0.4 } };
          comp.layers.push(nl);
          selectedLayerId = nl.id;
          renderUI();
        });
      });
      box.querySelectorAll("[data-sel-layer]").forEach((row) => row.addEventListener("click", (e) => { if (e.target.closest("button")) return; selectedLayerId = row.dataset.selLayer; renderUI(); }));
      box.querySelectorAll("[data-mv-up]").forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.mvUp; if (i > 0) { pushUndo(); [comp.layers[i - 1], comp.layers[i]] = [comp.layers[i], comp.layers[i - 1]]; renderUI(); } }));
      box.querySelectorAll("[data-mv-dn]").forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.mvDn; if (i < comp.layers.length - 1) { pushUndo(); [comp.layers[i + 1], comp.layers[i]] = [comp.layers[i], comp.layers[i + 1]]; renderUI(); } }));
      box.querySelectorAll("[data-del-layer]").forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.delLayer; pushUndo(); comp.layers.splice(i, 1); selectedLayerId = comp.layers[0]?.id || ""; renderUI(); }));
      box.querySelector("#mtg-l-name")?.addEventListener("input", (e) => { if (l) l.name = e.target.value; renderTimeline(); });
      box.querySelector("#mtg-l-start")?.addEventListener("change", (e) => { if (l) { pushUndo(); l.start_sec = Math.max(0, +e.target.value); renderTimeline(); drawPreview(); } });
      box.querySelector("#mtg-l-end")?.addEventListener("change", (e) => { if (l) { pushUndo(); l.end_sec = Math.max(0.2, +e.target.value); renderTimeline(); drawPreview(); } });
      box.querySelector("#mtg-l-op")?.addEventListener("input", (e) => { if (l) { l.opacity = +e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-media")?.addEventListener("change", (e) => { if (l) { pushUndo(); l.media_id = e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-scale")?.addEventListener("input", (e) => { if (l) { l.scale = +e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-px")?.addEventListener("input", (e) => { if (l) { l.pan_x = +e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-py")?.addEventListener("input", (e) => { if (l) { l.pan_y = +e.target.value; drawPreview(); } });
      return;
    }

    if (activeTab === "text") {
      if (!l || (l.type !== "text" && l.type !== "text_mask")) {
        box.innerHTML = `<div class="mono text-muted" style="font-size:.74rem; padding:12px;">Select a <strong>Text</strong> or <strong>Text Mask</strong> layer in the Layers tab to edit typography &amp; animation.</div>`;
        return;
      }
      box.innerHTML = `
        <div class="mtg-insp-group">
          <label class="mtg-field"><span class="mono">TEXT CONTENT</span><textarea id="mtg-t-val" rows="3" class="tk-input">${esc(l.text || "")}</textarea></label>
          <label class="mtg-field"><span class="mono">FONT</span><select id="mtg-t-font" class="tk-select">${FONT_LIST.map((f) => `<option value="${esc(f)}" ${l.font === f ? "selected" : ""}>${esc(f)}</option>`).join("")}</select></label>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">SIZE (px)</span><input type="number" id="mtg-t-size" class="tk-input" value="${Number(l.font_size || 100)}" /></label>
            <label class="mtg-field"><span class="mono">SPACING</span><input type="number" id="mtg-t-sp" class="tk-input" value="${Number(l.letter_spacing || 2)}" /></label>
          </div>
          <label class="mtg-field"><span class="mono">REVEAL ANIMATION</span>
            <select id="mtg-t-rev" class="tk-select">
              <option value="none" ${l.reveal === "none" ? "selected" : ""}>Static (Full)</option>
              <option value="word" ${l.reveal === "word" ? "selected" : ""}>Word-by-Word Reveal</option>
              <option value="letter" ${l.reveal === "letter" ? "selected" : ""}>Letter-by-Letter Reveal</option>
            </select>
          </label>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">POS X</span><input type="range" id="mtg-t-x" min="0" max="1" step="0.01" value="${l.x ?? 0.5}" /></label>
            <label class="mtg-field"><span class="mono">POS Y</span><input type="range" id="mtg-t-y" min="0" max="1" step="0.01" value="${l.y ?? 0.5}" /></label>
          </div>
          ${l.type === "text" ? `
            <div class="mtg-row-2">
              <label class="mtg-field"><span class="mono">COLOR</span><input type="color" id="mtg-t-col" value="${esc(l.color || "#FFFFFF")}" /></label>
              <label class="mtg-field"><span class="mono">STROKE</span><input type="color" id="mtg-t-scol" value="${esc(l.stroke_color || "#000000")}" /></label>
            </div>
            <label class="mtg-field"><span class="mono">STROKE WIDTH</span><input type="range" id="mtg-t-sw" min="0" max="10" step="1" value="${Number(l.stroke_width || 0)}" /></label>
            <label style="display:flex; gap:8px; align-items:center; font-size:.76rem;"><input type="checkbox" id="mtg-t-out" ${l.outline_only ? "checked" : ""} /> Outline-Only Typography</label>
            <label style="display:flex; gap:8px; align-items:center; font-size:.76rem;"><input type="checkbox" id="mtg-t-sh" ${l.shadow ? "checked" : ""} /> Drop Shadow</label>
          ` : `<label class="mtg-field"><span class="mono">FOOTAGE INSIDE LETTERS</span><select id="mtg-t-med" class="tk-select">${mediaOptionsHTML(l.media_id)}</select></label>`}
        </div>`;
      box.querySelector("#mtg-t-val")?.addEventListener("input", (e) => { l.text = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-font")?.addEventListener("change", (e) => { pushUndo(); l.font = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-size")?.addEventListener("input", (e) => { l.font_size = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-sp")?.addEventListener("input", (e) => { l.letter_spacing = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-rev")?.addEventListener("change", (e) => { pushUndo(); l.reveal = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-x")?.addEventListener("input", (e) => { l.x = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-y")?.addEventListener("input", (e) => { l.y = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-col")?.addEventListener("input", (e) => { l.color = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-scol")?.addEventListener("input", (e) => { l.stroke_color = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-sw")?.addEventListener("input", (e) => { l.stroke_width = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-out")?.addEventListener("change", (e) => { l.outline_only = e.target.checked; drawPreview(); });
      box.querySelector("#mtg-t-sh")?.addEventListener("change", (e) => { l.shadow = e.target.checked; drawPreview(); });
      box.querySelector("#mtg-t-med")?.addEventListener("change", (e) => { pushUndo(); l.media_id = e.target.value; drawPreview(); });
      return;
    }

    if (activeTab === "masks") {
      if (!l) { box.innerHTML = `<div class="mono text-muted" style="font-size:.74rem; padding:12px;">Select a layer first.</div>`; return; }
      if (!Array.isArray(l.masks)) l.masks = [];
      box.innerHTML = `
        <div class="mtg-insp-group">
          <button type="button" class="btn-cobalt btn-sm" id="mtg-add-mask">+ Add Animated Mask</button>
          ${l.masks.map((m, mi) => `
            <div class="mtg-subcard">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong class="mono" style="font-size:.7rem;">MASK #${mi + 1}</strong>
                <button type="button" class="btn-soft btn-xs" data-del-mask="${mi}">Remove</button>
              </div>
              <select class="tk-select" data-m-type="${mi}">${MASK_TYPES.map((mt) => `<option value="${mt}" ${m.type === mt ? "selected" : ""}>${mt}</option>`).join("")}</select>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">WIDTH START</span><input type="range" min="0.05" max="1" step="0.02" data-m-w="${mi}" value="${m.w ?? 0.7}" /></label>
                <label class="mtg-field"><span class="mono">WIDTH END</span><input type="range" min="0.05" max="1" step="0.02" data-m-we="${mi}" value="${m.w_end ?? 1}" /></label>
              </div>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">HEIGHT START</span><input type="range" min="0.05" max="1" step="0.02" data-m-h="${mi}" value="${m.h ?? 0.55}" /></label>
                <label class="mtg-field"><span class="mono">HEIGHT END</span><input type="range" min="0.05" max="1" step="0.02" data-m-he="${mi}" value="${m.h_end ?? 1}" /></label>
              </div>
              <label class="mtg-field"><span class="mono">FEATHER (px)</span><input type="range" min="0" max="40" step="1" data-m-f="${mi}" value="${m.feather ?? 4}" /></label>
              <label style="display:flex; gap:8px; align-items:center; font-size:.74rem;"><input type="checkbox" data-m-inv="${mi}" ${m.invert ? "checked" : ""} /> Invert Mask</label>
            </div>
          `).join("")}
        </div>`;
      box.querySelector("#mtg-add-mask")?.addEventListener("click", () => { pushUndo(); l.masks.push({ type: "rect", x: 0.5, y: 0.5, w: 0.65, h: 0.5, w_end: 1.0, h_end: 1.0, feather: 4, opacity: 1, invert: false }); renderInspector(); drawPreview(); });
      box.querySelectorAll("[data-del-mask]").forEach((b) => b.addEventListener("click", () => { pushUndo(); l.masks.splice(+b.dataset.delMask, 1); renderInspector(); drawPreview(); }));
      box.querySelectorAll("[data-m-type]").forEach((s) => s.addEventListener("change", () => { l.masks[+s.dataset.mType].type = s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-w]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mW].w = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-we]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mWe].w_end = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-h]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mH].h = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-he]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mHe].h_end = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-f]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mF].feather = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-inv]").forEach((s) => s.addEventListener("change", () => { l.masks[+s.dataset.mInv].invert = s.checked; drawPreview(); }));
      return;
    }

    if (activeTab === "transition") {
      if (!l) { box.innerHTML = `<div class="mono text-muted" style="font-size:.74rem; padding:12px;">Select a layer to set its mask transition.</div>`; return; }
      const tr = l.transition_in || { type: "none", duration_sec: 0.5 };
      box.innerHTML = `
        <div class="mtg-insp-group">
          <label class="mtg-field"><span class="mono">MASK TRANSITION IN (12 TYPES)</span>
            <select id="mtg-tr-type" class="tk-select">${TRANSITION_TYPES.map((t) => `<option value="${t.id}" ${tr.type === t.id ? "selected" : ""}>${esc(t.label)}</option>`).join("")}</select>
          </label>
          <label class="mtg-field"><span class="mono">DURATION: ${Number(tr.duration_sec || 0.5).toFixed(2)}s</span>
            <input type="range" id="mtg-tr-dur" min="0.1" max="2.5" step="0.05" value="${Number(tr.duration_sec || 0.5)}" />
          </label>
          <div class="mono text-muted" style="font-size:.7rem;">Scrub near the layer's start time (${Number(l.start_sec || 0).toFixed(1)}s) to preview the live mask reveal.</div>
        </div>`;
      box.querySelector("#mtg-tr-type")?.addEventListener("change", (e) => { pushUndo(); l.transition_in = { ...tr, type: e.target.value }; drawPreview(); });
      box.querySelector("#mtg-tr-dur")?.addEventListener("input", (e) => { l.transition_in = { ...tr, duration_sec: +e.target.value }; drawPreview(); renderInspector(); });
      return;
    }

    if (activeTab === "split") {
      if (!l || l.type !== "split_screen") {
        box.innerHTML = `<div class="mono text-muted" style="font-size:.74rem; padding:12px;">Select a <strong>Split-Screen</strong> layer (or load Preset #2 / #3 / #8) to control independent panels.</div>`;
        return;
      }
      box.innerHTML = `
        <div class="mtg-insp-group">
          <label class="mtg-field"><span class="mono">LAYOUT</span>
            <select id="mtg-sp-lay" class="tk-select">
              <option value="vertical" ${l.layout === "vertical" ? "selected" : ""}>Vertical Panels</option>
              <option value="horizontal" ${l.layout === "horizontal" ? "selected" : ""}>Horizontal Panels</option>
            </select>
          </label>
          <label class="mtg-field"><span class="mono">PANEL GAP: ${Number(l.gap_px || 6)}px</span><input type="range" id="mtg-sp-gap" min="0" max="28" step="1" value="${Number(l.gap_px || 6)}" /></label>
          <label class="mtg-field"><span class="mono">SPLIT → FULL AT: ${l.combine_to_full_at >= 1 ? "OFF" : Math.round(l.combine_to_full_at * 100) + "%"}</span><input type="range" id="mtg-sp-comb" min="0.2" max="1.1" step="0.05" value="${Number(l.combine_to_full_at ?? 1.1)}" /></label>
          <button type="button" class="btn-soft btn-xs" id="mtg-sp-add">+ Add Panel</button>
          ${(l.panels || []).map((p, pi) => `
            <div class="mtg-subcard">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong class="mono" style="font-size:.7rem;">PANEL #${pi + 1}</strong>
                ${l.panels.length > 1 ? `<button type="button" class="btn-soft btn-xs" data-sp-del="${pi}">✕</button>` : ""}
              </div>
              <select class="tk-select" data-sp-med="${pi}">${mediaOptionsHTML(p.media_id)}</select>
              <label class="mtg-field"><span class="mono">ZOOM: ${Number(p.scale || 1).toFixed(2)}x</span><input type="range" min="0.6" max="2.4" step="0.02" data-sp-sc="${pi}" value="${p.scale || 1}" /></label>
            </div>
          `).join("")}
        </div>`;
      box.querySelector("#mtg-sp-lay")?.addEventListener("change", (e) => { pushUndo(); l.layout = e.target.value; drawPreview(); });
      box.querySelector("#mtg-sp-gap")?.addEventListener("input", (e) => { l.gap_px = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-sp-comb")?.addEventListener("input", (e) => { l.combine_to_full_at = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-sp-add")?.addEventListener("click", () => { pushUndo(); l.panels.push({ media_id: getMediaIds().v1, scale: 1, pan_x: 0, pan_y: 0, offset_sec: 0 }); renderInspector(); drawPreview(); });
      box.querySelectorAll("[data-sp-del]").forEach((b) => b.addEventListener("click", () => { pushUndo(); l.panels.splice(+b.dataset.spDel, 1); renderInspector(); drawPreview(); }));
      box.querySelectorAll("[data-sp-med]").forEach((s) => s.addEventListener("change", () => { l.panels[+s.dataset.spMed].media_id = s.value; drawPreview(); }));
      box.querySelectorAll("[data-sp-sc]").forEach((s) => s.addEventListener("input", () => { l.panels[+s.dataset.spSc].scale = +s.value; drawPreview(); }));
    }
  }

  function renderTimeline() {
    const tracks = hostEl?.querySelector("#mtg-tracks");
    if (!tracks) return;
    const total = Math.max(0.5, Number(comp.duration_sec || 6));
    tracks.style.width = `${Math.max(100, Math.round(tlZoom * 100))}%`;
    tracks.innerHTML = `<div class="mtg-playhead" id="mtg-playhead" style="left:${(currentTime / total) * 100}%"></div>` +
      (comp.layers || []).map((l) => {
        const left = (Number(l.start_sec || 0) / total) * 100;
        const width = Math.max(3, ((Number(l.end_sec || total) - Number(l.start_sec || 0)) / total) * 100);
        const cls = l.type === "text" ? "t-text" : l.type === "text_mask" ? "t-mask" : l.type === "split_screen" ? "t-split" : "t-vid";
        return `<div class="mtg-track-row">
          <div class="mtg-clip-bar ${cls} ${l.id === selectedLayerId ? "active" : ""}" data-tl-sel="${l.id}" style="left:${left}%; width:${width}%;">
            <span>${esc(l.name)}</span>
          </div>
        </div>`;
      }).join("");
    tracks.querySelectorAll("[data-tl-sel]").forEach((el) => {
      el.addEventListener("click", () => { selectedLayerId = el.dataset.tlSel; renderUI(); });
    });
  }

  async function handleUpload(ev) {
    const files = Array.from(ev.target.files || []);
    if (!files.length) return;
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    const status = hostEl?.querySelector("#mtg-export-status");
    if (status) status.textContent = `Uploading ${files.length} file(s)...`;
    try {
      const res = await fetch("/api/v1/tools/montage/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");
      mediaLibrary = [...(data.items || []), ...mediaLibrary];
      const ids = getMediaIds();
      // Auto-populate empty media slots in the current composition so preview comes alive instantly
      (comp.layers || []).forEach((l, idx) => {
        if ((l.type === "video" || l.type === "image" || l.type === "text_mask") && !l.media_id) {
          l.media_id = idx % 3 === 1 ? ids.v2 : idx % 3 === 2 ? ids.v3 : ids.v1;
        } else if (l.type === "split_screen" && Array.isArray(l.panels)) {
          l.panels.forEach((p, pi) => {
            if (!p.media_id) p.media_id = [ids.v1, ids.v2, ids.v3][pi % 3];
          });
        }
      });
      if (!comp.audio_media_id && ids.audio) comp.audio_media_id = ids.audio;
      if (status) status.textContent = `✓ Uploaded ${data.items.length} file(s). Ready to preview & export!`;
      renderUI();
    } catch (err) {
      if (status) status.textContent = `Upload error: ${err.message}`;
    }
  }

  async function exportMP4() {
    const btn = hostEl?.querySelector("#mtg-export-btn");
    const status = hostEl?.querySelector("#mtg-export-status");
    const outBox = hostEl?.querySelector("#mtg-export-output");
    if (btn) btn.disabled = true;
    if (status) status.textContent = "Starting real 1080p FFmpeg render...";
    if (outBox) outBox.innerHTML = "";
    try {
      const res = await fetch("/api/v1/tools/montage/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ composition: comp }),
      });
      const job = await res.json();
      if (!res.ok) throw new Error(job.detail || "Render failed to start");

      if (renderPollTimer) clearInterval(renderPollTimer);
      renderPollTimer = setInterval(async () => {
        try {
          const stRes = await fetch(`/api/v1/tools/montage/render/${job.render_id}`);
          const st = await stRes.json();
          if (status) status.textContent = `Rendering 1080p MP4: ${st.progress || 0}% (${st.status})`;
          if (st.status === "completed") {
            clearInterval(renderPollTimer);
            if (btn) btn.disabled = false;
            const mb = ((st.size_bytes || 0) / (1024 * 1024)).toFixed(2);
            if (status) status.textContent = `✓ Exported real ${comp.width}×${comp.height} MP4 (${mb} MB)`;
            if (outBox) {
              outBox.innerHTML = `
                <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap; margin-top:10px;">
                  <video src="${esc(st.output_url)}" controls playsinline style="max-height:220px; border-radius:14px; background:#000;"></video>
                  <div style="display:flex; flex-direction:column; gap:8px;">
                    <a class="btn-cobalt btn-sm" href="${esc(st.output_url)}" download="${esc(window.EA_CLEAN_DL ? window.EA_CLEAN_DL(mediaLibrary[0]?.filename || "Cinema Montage", "(Montage)", "mp4") : "Cinema Montage.mp4")}">↓ Download 1080p MP4</a>
                    <span class="mono text-muted" style="font-size:.7rem;">${comp.width}×${comp.height} · ${comp.fps} FPS · H.264 yuv420p · ${mb} MB</span>
                  </div>
                </div>`;
            }
          } else if (st.status === "failed") {
            clearInterval(renderPollTimer);
            if (btn) btn.disabled = false;
            if (status) status.textContent = `✗ Export failed: ${st.error}`;
          }
        } catch (err) {
          clearInterval(renderPollTimer);
          if (btn) btn.disabled = false;
        }
      }, 650);
    } catch (err) {
      if (btn) btn.disabled = false;
      if (status) status.textContent = `✗ ${err.message}`;
    }
  }

  function renderUI() {
    if (!hostEl) return;
    const isLand = comp.width > comp.height;
    const isSq = comp.width === comp.height;
    const cw = isLand ? 540 : isSq ? 360 : 288;
    const ch = isLand ? 304 : isSq ? 360 : 512;

    hostEl.innerHTML = `
      <style>
        .mtg-shell{display:flex;flex-direction:column;gap:14px;}
        .mtg-presets{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;}
        .mtg-preset-btn{flex:0 0 auto;padding:8px 12px;border-radius:14px;font-size:.72rem;font-weight:700;cursor:pointer;border:none;}
        .mtg-toolbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between;}
        .mtg-grid{display:grid;grid-template-columns:1fr 340px;gap:14px;align-items:start;}
        @media(max-width:980px){.mtg-grid{grid-template-columns:1fr;}}
        .mtg-preview-card{display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px;border-radius:20px;background:#D8D7D2;box-shadow:inset 0 6px 12px rgba(89,84,74,.45),0 1.5px 0 #fff;}
        .mtg-canvas-wrap{border-radius:14px;overflow:hidden;box-shadow:0 16px 32px rgba(0,0,0,.35);background:#000;}
        .mtg-inspector{padding:14px;border-radius:20px;background:linear-gradient(160deg,#FCFBF9,#E8E7E3 48%,#D2D0CA);box-shadow:inset 0 2px 0 rgba(255,255,255,.95),0 4px 0 #C3C1B9,8px 18px 24px rgba(65,60,51,.3);}
        .mtg-tabs{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px;}
        .mtg-tab{padding:5px 9px;border-radius:10px;font-size:.66rem;font-weight:700;border:none;cursor:pointer;background:#E2E0DB;color:#333;}
        .mtg-tab.active{background:#FD7979;color:#fff;}
        .mtg-insp-group{display:flex;flex-direction:column;gap:9px;max-height:430px;overflow-y:auto;padding-right:2px;}
        .mtg-field{display:flex;flex-direction:column;gap:4px;font-size:.68rem;}
        .mtg-row-2{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
        .mtg-subcard{padding:9px;border-radius:12px;background:rgba(255,255,255,.55);display:flex;flex-direction:column;gap:6px;}
        .mtg-media-item,.mtg-layer-row{display:flex;align-items:center;gap:6px;padding:7px 9px;border-radius:11px;background:rgba(255,255,255,.62);cursor:pointer;}
        .mtg-layer-row.active{box-shadow:inset 0 0 0 2px #FD7979;background:#FFF0F0;}
        .mtg-tl-wrap{padding:12px;border-radius:18px;background:#D8D7D2;box-shadow:inset 0 5px 10px rgba(89,84,74,.45),0 1.5px 0 #fff;overflow-x:auto;}
        .mtg-tracks{position:relative;display:flex;flex-direction:column;gap:6px;min-height:84px;padding:6px 0;}
        .mtg-playhead{position:absolute;top:0;bottom:0;width:2px;background:#FD7979;z-index:5;pointer-events:none;}
        .mtg-track-row{position:relative;height:28px;border-radius:8px;background:rgba(0,0,0,.06);}
        .mtg-clip-bar{position:absolute;top:2px;bottom:2px;border-radius:7px;padding:0 8px;display:flex;align-items:center;font-size:.68rem;font-weight:700;color:#fff;cursor:pointer;overflow:hidden;white-space:nowrap;}
        .mtg-clip-bar.t-vid{background:linear-gradient(90deg,#2563EB,#1D4ED8);}
        .mtg-clip-bar.t-mask{background:linear-gradient(90deg,#7C3AED,#5B21B6);}
        .mtg-clip-bar.t-text{background:linear-gradient(90deg,#059669,#047857);}
        .mtg-clip-bar.t-split{background:linear-gradient(90deg,#D97706,#B45309);}
        .mtg-clip-bar.active{box-shadow:0 0 0 2px #fff,0 0 0 4px #FD7979;}
      </style>
      <div class="mtg-shell">
        <div class="mtg-presets">
          ${PRESETS.map((p) => `<button type="button" class="btn-soft mtg-preset-btn" data-mtg-preset="${p.id}" title="${esc(p.desc)}">${esc(p.name)}</button>`).join("")}
        </div>
        <div class="mtg-toolbar">
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <select id="mtg-aspect" class="tk-select" style="width:auto;">
              <option value="9:16" ${comp.width === 1080 && comp.height === 1920 ? "selected" : ""}>9:16 (1080×1920)</option>
              <option value="16:9" ${comp.width === 1920 && comp.height === 1080 ? "selected" : ""}>16:9 (1920×1080)</option>
              <option value="1:1" ${comp.width === 1080 && comp.height === 1080 ? "selected" : ""}>1:1 (1080×1080)</option>
            </select>
            <select id="mtg-fps" class="tk-select" style="width:auto;">
              <option value="24" ${comp.fps === 24 ? "selected" : ""}>24 FPS</option>
              <option value="30" ${comp.fps === 30 ? "selected" : ""}>30 FPS</option>
              <option value="60" ${comp.fps === 60 ? "selected" : ""}>60 FPS</option>
            </select>
            <label class="mono" style="font-size:.7rem; display:flex; align-items:center; gap:5px;">DUR <input type="number" id="mtg-dur" min="1" max="60" step="0.5" value="${comp.duration_sec}" class="tk-input" style="width:64px;" />s</label>
            <button type="button" class="btn-soft btn-xs" id="mtg-undo">↶ Undo</button>
            <button type="button" class="btn-soft btn-xs" id="mtg-redo">↷ Redo</button>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <button type="button" class="btn-cobalt btn-sm" id="mtg-export-btn">Export 1080p MP4</button>
          </div>
        </div>
        <div class="mono" id="mtg-export-status" style="font-size:.72rem; color:#FD7979;"></div>
        <div id="mtg-export-output"></div>

        <div class="mtg-grid">
          <div class="mtg-preview-card">
            <div class="mtg-canvas-wrap">
              <canvas id="mtg-canvas" width="${cw}" height="${ch}"></canvas>
            </div>
            <div style="display:flex; gap:10px; align-items:center; width:100%; max-width:520px;">
              <button type="button" class="btn-cobalt btn-sm" id="mtg-play-btn">${playing ? "❚❚ Pause" : "▶ Play"}</button>
              <input type="range" id="mtg-scrub" min="0" max="${comp.duration_sec}" step="0.02" value="${currentTime}" style="flex:1;" />
              <span class="mono" id="mtg-tc" style="font-size:.72rem; min-width:96px; text-align:right;">0.00s / ${comp.duration_sec.toFixed(2)}s</span>
            </div>
          </div>

          <div class="mtg-inspector">
            <div class="mtg-tabs mono">
              ${[["media", "Media"], ["layers", "Layers"], ["text", "Text/Mask"], ["masks", "Masks"], ["transition", "Transition"], ["split", "Split-Screen"]].map(([k, lbl]) => `
                <button type="button" class="mtg-tab ${activeTab === k ? "active" : ""}" data-mtg-tab="${k}">${lbl}</button>
              `).join("")}
            </div>
            <div id="mtg-inspector-body"></div>
          </div>
        </div>

        <div class="mtg-tl-wrap">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mono" style="font-size:.68rem; font-weight:700;">MULTI-TRACK TIMELINE (VIDEO · TEXT MASK · SPLIT SCREEN)</span>
            <label class="mono" style="font-size:.66rem; display:flex; align-items:center; gap:6px;">ZOOM <input type="range" id="mtg-tl-zoom" min="1" max="3" step="0.1" value="${tlZoom}" /></label>
          </div>
          <div class="mtg-tracks" id="mtg-tracks"></div>
        </div>
      </div>`;

    hostEl.querySelectorAll("[data-mtg-preset]").forEach((b) => {
      b.addEventListener("click", () => {
        const pr = PRESETS.find((x) => x.id === b.dataset.mtgPreset);
        if (!pr) return;
        pushUndo();
        comp = pr.build(getMediaIds());
        selectedLayerId = comp.layers[0]?.id || "";
        currentTime = 0;
        renderUI();
      });
    });
    hostEl.querySelector("#mtg-aspect")?.addEventListener("change", (e) => {
      pushUndo();
      if (e.target.value === "16:9") { comp.width = 1920; comp.height = 1080; }
      else if (e.target.value === "1:1") { comp.width = 1080; comp.height = 1080; }
      else { comp.width = 1080; comp.height = 1920; }
      renderUI();
    });
    hostEl.querySelector("#mtg-fps")?.addEventListener("change", (e) => { pushUndo(); comp.fps = +e.target.value; });
    hostEl.querySelector("#mtg-dur")?.addEventListener("change", (e) => { pushUndo(); comp.duration_sec = Math.max(1, +e.target.value); renderUI(); });
    hostEl.querySelector("#mtg-undo")?.addEventListener("click", undo);
    hostEl.querySelector("#mtg-redo")?.addEventListener("click", redo);
    hostEl.querySelector("#mtg-play-btn")?.addEventListener("click", togglePlay);
    hostEl.querySelector("#mtg-export-btn")?.addEventListener("click", exportMP4);
    hostEl.querySelector("#mtg-scrub")?.addEventListener("input", (e) => { currentTime = +e.target.value; drawPreview(); });
    hostEl.querySelector("#mtg-tl-zoom")?.addEventListener("input", (e) => { tlZoom = +e.target.value; renderTimeline(); });
    hostEl.querySelectorAll("[data-mtg-tab]").forEach((b) => {
      b.addEventListener("click", () => { activeTab = b.dataset.mtgTab; renderUI(); });
    });

    renderInspector();
    renderTimeline();
    drawPreview();
  }

  async function syncMediaFromServer() {
    try {
      const res = await fetch("/api/v1/tools/montage/media");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.items) && data.items.length) {
        mediaLibrary = data.items;
      }
    } catch (_) {}
  }

  window.EA_MONTAGE_STUDIO = {
    async mount(el) {
      hostEl = el;
      await syncMediaFromServer();
      renderUI();
    },
    getComposition: () => comp,
    presets: PRESETS,
  };
})();
