/**
 * EDITION ANKIT — Cinema Montage Studio v2.0
 * Real multi-layer video compositor, live text masking, knockout typography,
 * 2/3/4/unequal/grid split-screen panels, keyframed moving/expanding multi-masks
 * (feather, opacity, invert, intersect/add/subtract), all 12 parameterized mask transitions,
 * 10 editable presets, interactive drag/trim timeline with audio beat sync,
 * 35-step Undo/Redo, and 1:1 frame-accurate 1080p (24/30/60 FPS) MP4 export.
 */
(function () {
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = (p = "l") => `${p}_${Math.random().toString(36).slice(2, 8)}`;
  const lerp = (a, b, t) => a + (b - a) * t;

  const MASK_TYPES = [
    { id: "rect", label: "Rectangle Window" },
    { id: "rounded_rect", label: "Rounded Cinema Window" },
    { id: "circle", label: "Circle Mask" },
    { id: "ellipse", label: "Ellipse / Oval" },
    { id: "diamond", label: "Diamond Shape" },
    { id: "polygon", label: "Custom Polygon (3–10 Sides)" },
    { id: "v_split", label: "Vertical Split Reveal" },
    { id: "h_split", label: "Horizontal Split Reveal" },
    { id: "center_out", label: "Center-Out Reveal" },
    { id: "edge_to_center", label: "Edge-to-Center Curtains" },
    { id: "slide", label: "Directional Sliding Mask" },
    { id: "diagonal", label: "Diagonal Mask Wipe" },
    { id: "multi_panel", label: "Multi-Panel Shutter" },
  ];

  const TRANSITION_TYPES = [
    { id: "none", label: "None (Hard Cut)" },
    { id: "rect_mask_cut", label: "1. Rectangular Mask Cut" },
    { id: "v_split_cut", label: "2. Vertical Split Mask Cut" },
    { id: "h_split_cut", label: "3. Horizontal Split Mask Cut" },
    { id: "multi_panel_reveal", label: "4. Multi-Panel Reveal" },
    { id: "center_out", label: "5. Center-Out Mask Reveal" },
    { id: "edge_to_center", label: "6. Edge-to-Center Reveal" },
    { id: "rect_window_expand", label: "7. Expanding Rectangular Window" },
    { id: "sliding_mask", label: "8. Sliding Mask Transition" },
    { id: "diagonal_wipe", label: "9. Diagonal Mask Wipe" },
    { id: "multi_window", label: "10. Multiple Rect Window Reveal" },
    { id: "split_to_full", label: "11. Split-to-Full-Screen Transition" },
    { id: "custom_mask", label: "12. Custom Shape Mask Transition" },
  ];

  const DIRECTIONS = [
    { id: "left_to_right", label: "Left → Right" },
    { id: "right_to_left", label: "Right → Left" },
    { id: "top_to_bottom", label: "Top → Bottom" },
    { id: "bottom_to_top", label: "Bottom → Top" },
  ];

  const EASINGS = [
    { id: "ease_in_out", label: "Smooth Cinema (Ease In-Out)" },
    { id: "ease_out", label: "Fast Snap Out (Ease Out)" },
    { id: "ease_in", label: "Accelerate (Ease In)" },
    { id: "linear", label: "Linear Constant" },
  ];

  const SPLIT_LAYOUTS = [
    { id: "2_vertical", label: "2 Vertical Panels (50 / 50)", minPanels: 2 },
    { id: "3_vertical", label: "3 Vertical Panels (33 / 33 / 33)", minPanels: 3 },
    { id: "4_vertical", label: "4 Vertical Panels (25 × 4)", minPanels: 4 },
    { id: "horizontal_2", label: "Horizontal Split (Top / Bottom)", minPanels: 2 },
    { id: "horizontal_3", label: "3 Horizontal Stripes", minPanels: 3 },
    { id: "unequal_65_35", label: "Unequal Editorial (65% / 35%)", minPanels: 2 },
    { id: "unequal_25_50_25", label: "Cinema Triptych (25% / 50% / 25%)", minPanels: 3 },
    { id: "grid_2x2", label: "2×2 Quad Window Grid", minPanels: 4 },
    { id: "custom", label: "Custom Panel Sizes (Sliders)", minPanels: 2 },
  ];

  const FONT_LIST = [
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
  ];

  // ── 10 Ready-to-Use Editable Travel & Typography Presets ──────────────────
  const PRESETS = [
    {
      id: "text_mask_opening",
      name: "1. Text Mask Opening",
      desc: "Animated footage inside giant typography → expanding window into full shot",
      build: (m) => ({
        title: "Cinematic Text Mask Opening",
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#07070A",
        audio_media_id: m.audio || m.v1 || "",
        beat_times: [],
        layers: [
          { id: uid(), name: "Dim Ambient Backdrop", type: "video", media_id: m.v1, start_sec: 0, end_sec: 3.4, opacity: 0.22, scale: 1.04, scale_end: 1.14, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, masks: [], transition_in: { type: "none", duration_sec: 0.3 } },
          { id: uid(), name: "Text Mask: EXTRA DAY", type: "text_mask", text: "EXTRA\nDAY", media_id: m.v2, font: "Impact", font_weight: 900, font_size: 215, letter_spacing: 6, tracking_end: 16, text_scale: 0.94, text_scale_end: 1.06, align: "center", reveal: "word", x: 0.5, y: 0.49, start_sec: 0, end_sec: 3.35, opacity: 1, scale: 1.06, scale_end: 1.22, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, stroke_width: 2, stroke_color: "#FFFFFF", shadow: true, masks: [], transition_in: { type: "center_out", duration_sec: 0.55, cx: 0.5, cy: 0.5, feather: 8, easing: "ease_out" } },
          { id: uid(), name: "Hero Full Reveal", type: "video", media_id: m.v1, start_sec: 2.95, end_sec: 6.0, opacity: 1, scale: 1.08, scale_end: 1.0, pan_x: 0, pan_y: 0, offset_sec: 0.6, speed: 1, masks: [], transition_in: { type: "rect_window_expand", duration_sec: 0.75, cx: 0.5, cy: 0.5, feather: 4, easing: "ease_in_out" } },
          { id: uid(), name: "Hollow Chapter Subtitle", type: "text", text: "HIMALAYAN DISPATCH · 01", font: "Oswald", font_weight: 700, font_size: 56, letter_spacing: 10, tracking_end: 16, align: "center", color: "#FFFFFF", outline_only: true, stroke_width: 2, stroke_color: "#FFFFFF", shadow: true, reveal: "letter", x: 0.5, y: 0.84, start_sec: 3.45, end_sec: 6.0, opacity: 0.95, masks: [], transition_in: { type: "none", duration_sec: 0.3 } },
        ],
      }),
    },
    {
      id: "three_vertical_panels",
      name: "2. Three Vertical Panel Reveal",
      desc: "Staggered 3-column vertical split-screen reveal with kinetic headline",
      build: (m) => ({
        title: "Three Vertical Panel Reveal",
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#060608",
        audio_media_id: m.audio || m.v1 || "",
        beat_times: [],
        layers: [
          {
            id: uid(), name: "3 Vertical Panels", type: "split_screen", layout: "3_vertical", gap_px: 10, gap_color: "#060608", combine_to_full_at: 1.1, hero_panel: 1,
            start_sec: 0, end_sec: 6.0, opacity: 1,
            panels: [
              { media_id: m.v1, weight: 1, scale: 1.06, scale_end: 1.15, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, mask_anim: "slide_down" },
              { media_id: m.v2, weight: 1, scale: 1.12, scale_end: 1.02, pan_x: 0, pan_y: 0, offset_sec: 0.7, speed: 1, mask_anim: "center_expand" },
              { media_id: m.v3, weight: 1, scale: 1.06, scale_end: 1.15, pan_x: 0, pan_y: 0, offset_sec: 1.4, speed: 1, mask_anim: "slide_up" },
            ],
            masks: [], transition_in: { type: "multi_panel_reveal", duration_sec: 0.85, direction: "top_to_bottom", feather: 2 },
          },
          { id: uid(), name: "Center Knockout Banner", type: "text", text: "THREE WORLDS", font: "Anton", font_weight: 900, font_size: 108, letter_spacing: 6, tracking_end: 12, align: "center", color: "#FFFFFF", knockout: true, knockout_scope: "banner", knockout_bg: "#09090C", knockout_opacity: 0.88, reveal: "word", x: 0.5, y: 0.5, start_sec: 0.45, end_sec: 5.8, opacity: 1, masks: [], transition_in: { type: "h_split_cut", duration_sec: 0.45 } },
        ],
      }),
    },
    {
      id: "split_to_fullscreen",
      name: "3. Split → Full Screen",
      desc: "Unequal 25/50/25 cinema triptych smoothly merging Hero Panel #2 into full-screen",
      build: (m) => ({
        title: "Split Screen to Full Screen",
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#08080B",
        audio_media_id: m.audio || m.v1 || "",
        beat_times: [],
        layers: [
          {
            id: uid(), name: "Triptych → Full Screen", type: "split_screen", layout: "unequal_25_50_25", gap_px: 8, gap_color: "#08080B", combine_to_full_at: 0.48, hero_panel: 1,
            start_sec: 0, end_sec: 6.0, opacity: 1,
            panels: [
              { media_id: m.v2, weight: 0.5, scale: 1.08, pan_x: 0, pan_y: 0, offset_sec: 0.4, speed: 1, mask_anim: "slide_up" },
              { media_id: m.v1, weight: 1.0, scale: 1.04, scale_end: 1.10, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, mask_anim: "center_expand" },
              { media_id: m.v3, weight: 0.5, scale: 1.08, pan_x: 0, pan_y: 0, offset_sec: 0.9, speed: 1, mask_anim: "slide_down" },
            ],
            masks: [], transition_in: { type: "split_to_full", duration_sec: 0.65 },
          },
          { id: uid(), name: "Expanded Title", type: "text", text: "INTO THE WILD", font: "Montserrat", font_weight: 900, font_size: 74, letter_spacing: 8, tracking_end: 18, align: "center", color: "#FFFFFF", outline_only: true, stroke_width: 3, stroke_color: "#FFFFFF", shadow: true, reveal: "letter", x: 0.5, y: 0.80, start_sec: 3.0, end_sec: 5.9, opacity: 0.96, masks: [], transition_in: { type: "none", duration_sec: 0.3 } },
        ],
      }),
    },
    {
      id: "outline_typography",
      name: "4. Outline Type Over Footage",
      desc: "Stacked hollow outline & solid editorial typography with tracking expansion",
      build: (m) => ({
        title: "Outline Typography Over Footage",
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#0A0A0E",
        audio_media_id: m.audio || m.v1 || "",
        beat_times: [],
        layers: [
          { id: uid(), name: "Base Travel Shot", type: "video", media_id: m.v1, start_sec: 0, end_sec: 6.0, opacity: 1, scale: 1.02, scale_end: 1.12, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, masks: [], transition_in: { type: "center_out", duration_sec: 0.55 } },
          { id: uid(), name: "Hollow Top", type: "text", text: "BEYOND", font: "Impact", font_weight: 900, font_size: 168, letter_spacing: 6, tracking_end: 16, align: "center", color: "#FFFFFF", outline_only: true, stroke_width: 4, stroke_color: "#FFFFFF", shadow: false, reveal: "none", x: 0.5, y: 0.34, y_end: 0.32, start_sec: 0.15, end_sec: 6.0, opacity: 0.9, masks: [], transition_in: { type: "sliding_mask", duration_sec: 0.45, direction: "left_to_right" } },
          { id: uid(), name: "Solid Center", type: "text", text: "HORIZON", font: "Impact", font_weight: 900, font_size: 172, letter_spacing: 6, tracking_end: 14, align: "center", color: "#FFFFFF", outline_only: false, stroke_width: 0, stroke_color: "#000000", shadow: true, reveal: "letter", x: 0.5, y: 0.50, start_sec: 0.35, end_sec: 6.0, opacity: 1, masks: [], transition_in: { type: "none", duration_sec: 0.2 } },
          { id: uid(), name: "Hollow Bottom", type: "text", text: "STORIES", font: "Impact", font_weight: 900, font_size: 168, letter_spacing: 6, tracking_end: 16, align: "center", color: "#FFFFFF", outline_only: true, stroke_width: 4, stroke_color: "#FFFFFF", shadow: false, reveal: "none", x: 0.5, y: 0.66, y_end: 0.68, start_sec: 0.55, end_sec: 6.0, opacity: 0.9, masks: [], transition_in: { type: "sliding_mask", duration_sec: 0.45, direction: "right_to_left" } },
        ],
      }),
    },
    {
      id: "rect_mask_montage",
      name: "5. Rectangular Mask Montage",
      desc: "Moving & expanding rectangular clipping masks floating over dimmed backdrop",
      build: (m) => ({
        title: "Rectangular Mask Montage",
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#09090C",
        audio_media_id: m.audio || m.v1 || "",
        beat_times: [],
        layers: [
          { id: uid(), name: "Muted Backdrop", type: "video", media_id: m.v2, start_sec: 0, end_sec: 6.0, opacity: 0.28, scale: 1.18, pan_x: 0, pan_y: 0, offset_sec: 0.2, speed: 1, masks: [], transition_in: { type: "none", duration_sec: 0.2 } },
          { id: uid(), name: "Framed Window 01", type: "video", media_id: m.v1, start_sec: 0, end_sec: 3.1, opacity: 1, scale: 1.04, scale_end: 1.12, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, masks: [{ type: "rounded_rect", animate: true, mode: "intersect", x: 0.5, y: 0.46, x_end: 0.5, y_end: 0.5, w: 0.62, h: 0.44, w_end: 0.88, h_end: 0.72, radius: 0.04, feather: 3, opacity: 1, invert: false }], transition_in: { type: "rect_mask_cut", duration_sec: 0.45 } },
          { id: uid(), name: "Expanding Full Window 02", type: "video", media_id: m.v3, start_sec: 2.85, end_sec: 6.0, opacity: 1, scale: 1.08, scale_end: 1.0, pan_x: 0, pan_y: 0, offset_sec: 0.5, speed: 1, masks: [{ type: "rect", animate: true, mode: "intersect", x: 0.5, y: 0.52, x_end: 0.5, y_end: 0.5, w: 0.54, h: 0.36, w_end: 1.0, h_end: 1.0, feather: 2, opacity: 1, invert: false }], transition_in: { type: "diagonal_wipe", duration_sec: 0.55 } },
          { id: uid(), name: "Editorial Frame Border", type: "shape", shape_kind: "frame_border", color: "#FFFFFF", border_px: 4, inset_pct: 0.045, start_sec: 0.2, end_sec: 5.8, opacity: 0.45, masks: [], transition_in: { type: "none", duration_sec: 0.2 } },
          { id: uid(), name: "Caption Tag", type: "text", text: "FRAME // SEQUENCE", font: "Oswald", font_weight: 700, font_size: 46, letter_spacing: 10, align: "center", color: "#FFFFFF", outline_only: false, stroke_width: 0, shadow: true, reveal: "word", x: 0.5, y: 0.90, start_sec: 0.2, end_sec: 5.8, opacity: 0.92, masks: [], transition_in: { type: "none", duration_sec: 0.2 } },
        ],
      }),
    },
    {
      id: "mask_cinematic_cuts",
      name: "6. Mask-Based Cinematic Cuts",
      desc: "4-clip chain using Vertical Split, Expanding Window, Center-Out & Diagonal Wipe",
      build: (m) => ({
        title: "Mask Based Cinematic Cuts",
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#050507",
        audio_media_id: m.audio || m.v1 || "",
        beat_times: [],
        layers: [
          { id: uid(), name: "Shot 1 (Opening)", type: "video", media_id: m.v1, start_sec: 0, end_sec: 1.8, opacity: 1, scale: 1.02, scale_end: 1.08, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, masks: [], transition_in: { type: "none", duration_sec: 0.1 } },
          { id: uid(), name: "Shot 2 (V-Split Mask Cut)", type: "video", media_id: m.v2, start_sec: 1.45, end_sec: 3.3, opacity: 1, scale: 1.06, pan_x: 0, pan_y: 0, offset_sec: 0.4, speed: 1, masks: [], transition_in: { type: "v_split_cut", duration_sec: 0.48, cx: 0.5, feather: 4 } },
          { id: uid(), name: "Shot 3 (Expanding Window Cut)", type: "video", media_id: m.v3, start_sec: 2.95, end_sec: 4.7, opacity: 1, scale: 1.04, pan_x: 0, pan_y: 0, offset_sec: 0.8, speed: 1, masks: [], transition_in: { type: "rect_window_expand", duration_sec: 0.5, cx: 0.5, cy: 0.5, feather: 3 } },
          { id: uid(), name: "Shot 4 (Diagonal Mask Wipe)", type: "video", media_id: m.v1, start_sec: 4.35, end_sec: 6.0, opacity: 1, scale: 1.10, scale_end: 1.02, pan_x: 0, pan_y: 0, offset_sec: 1.6, speed: 1, masks: [], transition_in: { type: "diagonal_wipe", duration_sec: 0.52, direction: "left_to_right", feather: 6 } },
        ],
      }),
    },
    {
      id: "word_by_word_travel",
      name: "7. Word-by-Word Travel Montage",
      desc: "Exact timeline-cued single words synced 1:1 with each new footage cut",
      build: (m) => ({
        title: "Word by Word Travel Montage",
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#08080C",
        audio_media_id: m.audio || m.v1 || "",
        beat_times: [0.0, 1.5, 3.0, 4.5],
        layers: [
          { id: uid(), name: "Cut 01 · ROAM", type: "video", media_id: m.v1, start_sec: 0.0, end_sec: 1.55, opacity: 1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0.0, speed: 1, masks: [], transition_in: { type: "none", duration_sec: 0.1 } },
          { id: uid(), name: "Cut 02 · BREATHE", type: "video", media_id: m.v2, start_sec: 1.5, end_sec: 3.05, opacity: 1, scale: 1.08, pan_x: 0, pan_y: 0, offset_sec: 0.5, speed: 1, masks: [], transition_in: { type: "sliding_mask", duration_sec: 0.25, direction: "left_to_right" } },
          { id: uid(), name: "Cut 03 · ASCEND", type: "video", media_id: m.v3, start_sec: 3.0, end_sec: 4.55, opacity: 1, scale: 1.06, pan_x: 0, pan_y: 0, offset_sec: 1.0, speed: 1, masks: [], transition_in: { type: "h_split_cut", duration_sec: 0.25 } },
          { id: uid(), name: "Cut 04 · RETURN", type: "video", media_id: m.v1, start_sec: 4.5, end_sec: 6.0, opacity: 1, scale: 1.12, scale_end: 1.02, pan_x: 0, pan_y: 0, offset_sec: 1.8, speed: 1, masks: [], transition_in: { type: "rect_mask_cut", duration_sec: 0.25 } },
          {
            id: uid(), name: "Synced Match-Cut Words", type: "text", text: "ROAM BREATHE ASCEND RETURN", font: "Impact", font_weight: 900, font_size: 164, letter_spacing: 6, align: "center", color: "#FFFFFF", outline_only: false, stroke_width: 4, stroke_color: "#000000", shadow: true, reveal: "word_cut",
            word_cues: [
              { text: "ROAM", start_sec: 0.0, end_sec: 1.49 },
              { text: "BREATHE", start_sec: 1.5, end_sec: 2.99 },
              { text: "ASCEND", start_sec: 3.0, end_sec: 4.49 },
              { text: "RETURN", start_sec: 4.5, end_sec: 6.0 },
            ],
            x: 0.5, y: 0.5, start_sec: 0, end_sec: 6.0, opacity: 1, masks: [], transition_in: { type: "none", duration_sec: 0.1 },
          },
        ],
      }),
    },
    {
      id: "multi_window_reveal",
      name: "8. Multi Footage Window Reveal",
      desc: "2×2 Quad Window Grid opening with staggered Multi-Window mask transition",
      build: (m) => ({
        title: "Multiple Footage Window Reveal",
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#09090C",
        audio_media_id: m.audio || m.v1 || "",
        beat_times: [],
        layers: [
          {
            id: uid(), name: "2×2 Quad Footage Grid", type: "split_screen", layout: "grid_2x2", gap_px: 12, gap_color: "#09090C", combine_to_full_at: 0.72, hero_panel: 0,
            start_sec: 0, end_sec: 6.0, opacity: 1,
            panels: [
              { media_id: m.v1, weight: 1, scale: 1.06, pan_x: 0, pan_y: 0, offset_sec: 0.0, speed: 1, mask_anim: "center_expand" },
              { media_id: m.v2, weight: 1, scale: 1.08, pan_x: 0, pan_y: 0, offset_sec: 0.5, speed: 1, mask_anim: "slide_down" },
              { media_id: m.v3, weight: 1, scale: 1.08, pan_x: 0, pan_y: 0, offset_sec: 1.0, speed: 1, mask_anim: "slide_up" },
              { media_id: m.v1, weight: 1, scale: 1.14, pan_x: 0, pan_y: 0, offset_sec: 1.6, speed: 1, mask_anim: "center_expand" },
            ],
            masks: [], transition_in: { type: "multi_window", duration_sec: 0.85, feather: 2 },
          },
          { id: uid(), name: "Center Badge", type: "text", text: "ARCHIVE 26", font: "Syne", font_weight: 800, font_size: 72, letter_spacing: 6, align: "center", color: "#FFFFFF", knockout: true, knockout_scope: "banner", knockout_bg: "#09090C", knockout_opacity: 0.9, reveal: "letter", x: 0.5, y: 0.5, start_sec: 0.4, end_sec: 4.3, opacity: 1, masks: [], transition_in: { type: "center_out", duration_sec: 0.4 } },
        ],
      }),
    },
    {
      id: "black_screen_typo",
      name: "9. Black Screen Typography",
      desc: "Minimal black title card + transparent knockout punch into cinema letterbox reveal",
      build: (m) => ({
        title: "Cinematic Black Screen Typography",
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#000000",
        audio_media_id: m.audio || m.v1 || "",
        beat_times: [],
        layers: [
          { id: uid(), name: "Black Intro Serif", type: "text", text: "SOME PLACES\nNEVER LEAVE YOU", font: "Playfair Display", font_weight: 800, font_size: 82, letter_spacing: 4, tracking_end: 10, align: "center", color: "#FFFFFF", outline_only: false, stroke_width: 0, shadow: false, reveal: "letter", x: 0.5, y: 0.49, start_sec: 0, end_sec: 2.35, opacity: 1, opacity_end: 0.85, masks: [], transition_in: { type: "none", duration_sec: 0.2 } },
          { id: uid(), name: "Hero Footage Reveal", type: "video", media_id: m.v1, start_sec: 2.15, end_sec: 6.0, opacity: 1, scale: 1.12, scale_end: 1.0, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, masks: [], transition_in: { type: "edge_to_center", duration_sec: 0.85, direction: "left_to_right", feather: 6 } },
          { id: uid(), name: "2.39:1 Cinema Letterbox", type: "shape", shape_kind: "letterbox", color: "#000000", bar_height: 0.11, start_sec: 2.15, end_sec: 6.0, opacity: 1, masks: [], transition_in: { type: "none", duration_sec: 0.2 } },
        ],
      }),
    },
    {
      id: "rapid_match_cut",
      name: "10. Rapid Match Cut Montage",
      desc: "6 fast sub-second rhythmic match cuts with mask cuts + hollow overlay title",
      build: (m) => ({
        title: "Rapid Match Cut Montage",
        width: 1080, height: 1920, fps: 30, duration_sec: 6.0, background: "#07070A",
        audio_media_id: m.audio || m.v1 || "",
        beat_times: [0, 0.95, 1.9, 2.85, 3.8, 4.8],
        layers: [
          { id: uid(), name: "Match 01", type: "video", media_id: m.v1, start_sec: 0.0, end_sec: 1.05, opacity: 1, scale: 1.04, pan_x: 0, pan_y: 0, offset_sec: 0.0, speed: 1, masks: [], transition_in: { type: "none", duration_sec: 0.1 } },
          { id: uid(), name: "Match 02", type: "video", media_id: m.v2, start_sec: 0.95, end_sec: 2.0, opacity: 1, scale: 1.08, pan_x: 0, pan_y: 0, offset_sec: 0.3, speed: 1, masks: [], transition_in: { type: "rect_mask_cut", duration_sec: 0.22 } },
          { id: uid(), name: "Match 03", type: "video", media_id: m.v3, start_sec: 1.9, end_sec: 2.95, opacity: 1, scale: 1.06, pan_x: 0, pan_y: 0, offset_sec: 0.7, speed: 1, masks: [], transition_in: { type: "v_split_cut", duration_sec: 0.22 } },
          { id: uid(), name: "Match 04", type: "video", media_id: m.v1, start_sec: 2.85, end_sec: 3.9, opacity: 1, scale: 1.14, pan_x: 0, pan_y: 0, offset_sec: 1.2, speed: 1, masks: [], transition_in: { type: "center_out", duration_sec: 0.24 } },
          { id: uid(), name: "Match 05", type: "video", media_id: m.v2, start_sec: 3.8, end_sec: 4.9, opacity: 1, scale: 1.10, pan_x: 0, pan_y: 0, offset_sec: 1.7, speed: 1, masks: [], transition_in: { type: "sliding_mask", duration_sec: 0.22, direction: "right_to_left" } },
          { id: uid(), name: "Match 06", type: "video", media_id: m.v3, start_sec: 4.8, end_sec: 6.0, opacity: 1, scale: 1.08, scale_end: 1.0, pan_x: 0, pan_y: 0, offset_sec: 2.2, speed: 1, masks: [], transition_in: { type: "diagonal_wipe", duration_sec: 0.28 } },
          { id: uid(), name: "Hollow Kinetic Stamp", type: "text", text: "VELOCITY", font: "Impact", font_weight: 900, font_size: 148, letter_spacing: 10, tracking_end: 20, align: "center", color: "#FFFFFF", outline_only: true, stroke_width: 3, stroke_color: "#FFFFFF", shadow: true, reveal: "none", x: 0.5, y: 0.5, start_sec: 0, end_sec: 6.0, opacity: 0.88, masks: [], transition_in: { type: "none", duration_sec: 0.1 } },
        ],
      }),
    },
  ];

  // ── Editor State & Persistent Zero-GC Offscreen Buffers ─────────────────
  let mediaLibrary = [];
  let mediaElements = {};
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
  let detectedBpm = 0;
  let tlDrag = null; // { mode: 'move'|'trim_l'|'trim_r'|'scrub', layerId, startX, origStart, origEnd }

  // Persistent offscreen canvases (zero per-frame allocations)
  const layerBuf = document.createElement("canvas");
  const maskBuf = document.createElement("canvas");
  const singleMaskBuf = document.createElement("canvas");
  const invBuf = document.createElement("canvas");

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
    const aud = mediaLibrary.find((m) => m.kind === "audio")?.media_id || vids[0] || "";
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
      img.onload = () => drawPreview();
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
      v.addEventListener("loadeddata", () => drawPreview(), { once: true });
      mediaElements[m.media_id] = v;
      return v;
    }
    return null;
  }

  function drawMediaCover(ctx, mediaId, tSec, dx, dy, dw, dh, scale = 1, panX = 0, panY = 0, crops = null) {
    const meta = mediaLibrary.find((m) => m.media_id === mediaId);
    if (!meta) {
      const g = ctx.createLinearGradient(dx, dy, dx + dw, dy + dh);
      g.addColorStop(0, "#1E293B");
      g.addColorStop(0.5, "#334155");
      g.addColorStop(1, "#0F172A");
      ctx.fillStyle = g;
      ctx.fillRect(dx, dy, dw, dh);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.font = `700 ${Math.max(10, Math.round(dw * 0.042))}px Inter, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("UPLOAD CLIP / PHOTO", dx + dw / 2, dy + dh / 2);
      return;
    }
    const el = ensureMediaEl(meta);
    if (!el) return;
    let sw = 0, sh = 0;
    if (meta.kind === "image") {
      if (!el.complete || !el.naturalWidth) return;
      sw = el.naturalWidth;
      sh = el.naturalHeight;
    } else {
      if (el.readyState < 2) return;
      const dur = el.duration || meta.duration_sec || 5;
      const tgt = ((tSec % dur) + dur) % dur;
      if (Math.abs(el.currentTime - tgt) > 0.09 && !playing) {
        try { el.currentTime = tgt; } catch (_) {}
      } else if (playing) {
        if (Math.abs(el.currentTime - tgt) > 0.35) {
          try { el.currentTime = tgt; } catch (_) {}
        }
        if (el.paused) el.play().catch(() => {});
      }
      sw = el.videoWidth;
      sh = el.videoHeight;
    }
    if (!sw || !sh) return;

    const cl = crops ? Math.max(0, Math.min(0.45, Number(crops.l || 0))) : 0;
    const cr = crops ? Math.max(0, Math.min(0.45, Number(crops.r || 0))) : 0;
    const ct = crops ? Math.max(0, Math.min(0.45, Number(crops.t || 0))) : 0;
    const cb = crops ? Math.max(0, Math.min(0.45, Number(crops.b || 0))) : 0;

    const fit = Math.max(dw / sw, dh / sh) * Math.max(0.15, Number(scale || 1));
    const rw = sw * fit;
    const rh = sh * fit;
    const cx = dx + (dw - rw) * 0.5 + Number(panX || 0) * dw * 0.5;
    const cy = dy + (dh - rh) * 0.5 + Number(panY || 0) * dh * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.rect(
      dx + dw * cl,
      dy + dh * ct,
      Math.max(2, dw * (1 - cl - cr)),
      Math.max(2, dh * (1 - ct - cb))
    );
    ctx.clip();
    ctx.drawImage(el, cx, cy, rw, rh);
    ctx.restore();
  }

  function roundedRectPath(ctx, cx, cy, rw, rh, rad) {
    const x0 = cx - rw * 0.5;
    const y0 = cy - rh * 0.5;
    const r = Math.max(0, Math.min(rad, rw * 0.5, rh * 0.5));
    if (r <= 0.5) {
      ctx.rect(x0, y0, Math.max(0, rw), Math.max(0, rh));
      return;
    }
    ctx.moveTo(x0 + r, y0);
    ctx.arcTo(x0 + rw, y0, x0 + rw, y0 + rh, r);
    ctx.arcTo(x0 + rw, y0 + rh, x0, y0 + rh, r);
    ctx.arcTo(x0, y0 + rh, x0, y0, r);
    ctx.arcTo(x0, y0, x0 + rw, y0, r);
    ctx.closePath();
  }

  /**
   * Renders a single mask or transition mask onto `singleMaskBuf` with 1:1 math
   * matching Python `_build_mask_alpha` (including feathering, opacity, and invert!).
   */
  function rasterizeSingleMask(mask, W, H, prog) {
    const sctx = singleMaskBuf.getContext("2d");
    sctx.clearRect(0, 0, W, H);
    const mtype = String(mask.type || "rect").toLowerCase();
    if (!mtype || mtype === "none") {
      sctx.fillStyle = "#FFFFFF";
      sctx.fillRect(0, 0, W, H);
      return singleMaskBuf;
    }

    if (mtype === "custom_mask") {
      const sub = {
        ...mask,
        type: ["circle", "diamond", "rounded_rect", "rect", "polygon"].includes(String(mask.shape || "").toLowerCase())
          ? String(mask.shape).toLowerCase()
          : "diamond",
        w: Number(mask.start_w ?? 0.12),
        h: Number(mask.start_h ?? 0.12),
        w_end: 1.65,
        h_end: 1.65,
        x_end: 0.5,
        y_end: 0.5,
        animate: true,
      };
      return rasterizeSingleMask(sub, W, H, prog);
    }

    const animate = mask.animate !== false;
    const easingMode = mask.easing || mask.ease || "ease_in_out";
    const e = ease(animate ? prog : 0, easingMode);
    const te = ease(prog, easingMode);

    const x0n = Number(mask.x ?? mask.cx ?? 0.5);
    const y0n = Number(mask.y ?? mask.cy ?? 0.5);
    const mx = lerp(x0n, Number(mask.x_end ?? x0n), e);
    const my = lerp(y0n, Number(mask.y_end ?? y0n), e);

    const w0n = Number(mask.w ?? 0.7);
    const h0n = Number(mask.h ?? 0.6);
    const mw = lerp(w0n, Number(mask.w_end ?? w0n), e);
    const mh = lerp(h0n, Number(mask.h_end ?? h0n), e);

    const dir = String(mask.direction || "left_to_right").toLowerCase();
    const featherRef = Math.max(0, Number(mask.feather || 0));
    const featherPx = featherRef * (W / 1080);
    const invert = Boolean(mask.invert);
    const mOp = Math.max(0, Math.min(1, Number(mask.opacity ?? 1)));
    const cornerNorm = Number(mask.radius || 0);

    sctx.save();
    if (featherPx > 0.35) sctx.filter = `blur(${featherPx.toFixed(2)}px)`;
    sctx.fillStyle = "#FFFFFF";
    sctx.beginPath();

    if (mtype === "rect" || mtype === "custom_rect") {
      roundedRectPath(sctx, W * mx, H * my, W * mw, H * mh, Math.min(W, H) * cornerNorm);
    } else if (mtype === "rounded_rect") {
      const rad = Math.min(W * mw, H * mh) * Math.max(0.08, cornerNorm || 0.16);
      roundedRectPath(sctx, W * mx, H * my, W * mw, H * mh, rad);
    } else if (mtype === "rect_mask_cut" || mtype === "rect_cut" || mtype === "rect_window_expand" || mtype === "expanding_rect") {
      const sw = Number(mask.start_w ?? (mtype.includes("window") || mtype.includes("expand") ? 0.22 : 0.04));
      const sh = Number(mask.start_h ?? (mtype.includes("window") || mtype.includes("expand") ? 0.22 : 0.04));
      const cw = lerp(sw, 1.0, te) * W;
      const ch = lerp(sh, 1.0, te) * H;
      roundedRectPath(sctx, lerp(x0n, 0.5, te) * W, lerp(y0n, 0.5, te) * H, cw, ch, Math.min(cw, ch) * cornerNorm * (1 - te));
    } else if (mtype === "circle") {
      sctx.arc(W * mx, H * my, Math.max(1, Math.min(W * mw, H * mh) * 0.5), 0, Math.PI * 2);
    } else if (mtype === "ellipse") {
      sctx.ellipse(W * mx, H * my, Math.max(1, W * mw * 0.5), Math.max(1, H * mh * 0.5), 0, 0, Math.PI * 2);
    } else if (mtype === "diamond") {
      const cx = W * mx, cy = H * my, hw = W * mw * 0.5, hh = H * mh * 0.5;
      sctx.moveTo(cx, cy - hh); sctx.lineTo(cx + hw, cy); sctx.lineTo(cx, cy + hh); sctx.lineTo(cx - hw, cy); sctx.closePath();
    } else if (mtype === "polygon") {
      const sides = Math.max(3, Math.min(12, Number(mask.sides || 6)));
      const cx = W * mx, cy = H * my, rx = W * mw * 0.5, ry = H * mh * 0.5;
      for (let i = 0; i < sides; i++) {
        const ang = (2 * Math.PI * i) / sides - Math.PI / 2;
        const px = cx + rx * Math.cos(ang), py = cy + ry * Math.sin(ang);
        if (i === 0) sctx.moveTo(px, py); else sctx.lineTo(px, py);
      }
      sctx.closePath();
    } else if (mtype === "v_split" || mtype === "v_split_cut" || mtype === "vertical_split") {
      const cx = W * x0n;
      const half = Math.max(cx, W - cx) * te;
      sctx.rect(cx - half, 0, half * 2, H);
    } else if (mtype === "h_split" || mtype === "h_split_cut" || mtype === "horizontal_split") {
      const cy = H * y0n;
      const half = Math.max(cy, H - cy) * te;
      sctx.rect(0, cy - half, W, half * 2);
    } else if (mtype === "center_out") {
      const cx = W * x0n, cy = H * y0n;
      const maxR = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
      if (String(mask.shape || "circle") === "rect") {
        roundedRectPath(sctx, lerp(cx, W * 0.5, te), lerp(cy, H * 0.5, te), W * te, H * te, 0);
      } else {
        sctx.arc(cx, cy, Math.max(1, maxR * te), 0, Math.PI * 2);
      }
    } else if (mtype === "edge_to_center") {
      if (dir === "top_to_bottom" || dir === "bottom_to_top" || dir === "vertical") {
        const bh = H * 0.5 * te;
        sctx.rect(0, 0, W, bh);
        sctx.rect(0, H - bh, W, bh);
      } else {
        const bw = W * 0.5 * te;
        sctx.rect(0, 0, bw, H);
        sctx.rect(W - bw, 0, bw, H);
      }
    } else if (mtype === "slide" || mtype === "sliding_mask") {
      if (dir === "right_to_left") sctx.rect(W * (1 - te), 0, W * te, H);
      else if (dir === "top_to_bottom") sctx.rect(0, 0, W, H * te);
      else if (dir === "bottom_to_top") sctx.rect(0, H * (1 - te), W, H * te);
      else sctx.rect(0, 0, W * te, H);
    } else if (mtype === "diagonal" || mtype === "diagonal_wipe") {
      const span = te * 2.04;
      if (dir === "right_to_left") {
        sctx.moveTo(W, 0); sctx.lineTo(W * (1 - span), 0); sctx.lineTo(W, H * span); sctx.closePath();
      } else if (dir === "bottom_to_top") {
        sctx.moveTo(0, H); sctx.lineTo(W * span, H); sctx.lineTo(0, H * (1 - span)); sctx.closePath();
      } else {
        sctx.moveTo(0, 0); sctx.lineTo(W * span, 0); sctx.lineTo(0, H * span); sctx.closePath();
      }
    } else if (mtype === "multi_panel" || mtype === "multi_panel_reveal") {
      const panels = Math.max(2, Math.min(8, Number(mask.panels || 3)));
      const horiz = dir === "top_to_bottom" || dir === "bottom_to_top" || dir === "horizontal";
      for (let i = 0; i < panels; i++) {
        const dly = i * (0.28 / Math.max(1, panels - 1));
        const pe = ease(Math.max(0, Math.min(1, (prog - dly) / Math.max(0.2, 1 - dly))), "ease_out");
        if (horiz) {
          const y0 = (i * H) / panels, ph = H / panels, pw = W * pe;
          sctx.rect(dir === "right_to_left" ? W - pw : 0, y0, pw, ph + 1);
        } else {
          const x0 = (i * W) / panels, pw = W / panels, ph = H * pe;
          sctx.rect(x0, dir === "bottom_to_top" ? H - ph : 0, pw + 1, ph);
        }
      }
    } else if (mtype === "multi_window") {
      const wins = [
        [0.26, 0.30, 0.42, 0.38, 0.0],
        [0.74, 0.34, 0.42, 0.38, 0.10],
        [0.50, 0.72, 0.82, 0.40, 0.18],
      ];
      for (const [wx, wy, ww, wh, dly] of wins) {
        const pe = ease(Math.max(0, Math.min(1, (prog - dly) / Math.max(0.2, 1 - dly))), "ease_in_out");
        roundedRectPath(sctx, lerp(wx, 0.5, pe) * W, lerp(wy, 0.5, pe) * H, lerp(ww * 0.25, 1.05, pe) * W, lerp(wh * 0.25, 1.05, pe) * H, 0);
      }
    } else if (mtype === "split_to_full") {
      const panels = Math.max(2, Math.min(4, Number(mask.panels || 3)));
      const pw = W / panels;
      for (let i = 0; i < panels; i++) {
        roundedRectPath(sctx, (i + 0.5) * pw, H * 0.5, lerp(pw * 0.42, pw * 1.04, te), lerp(H * 0.62, H, te), 0);
      }
    } else {
      sctx.rect(0, 0, W, H);
    }

    sctx.fill();
    sctx.restore();

    if (invert) {
      const ictx = invBuf.getContext("2d");
      ictx.clearRect(0, 0, W, H);
      ictx.fillStyle = "#FFFFFF";
      ictx.fillRect(0, 0, W, H);
      ictx.globalCompositeOperation = "destination-out";
      ictx.drawImage(singleMaskBuf, 0, 0);
      ictx.globalCompositeOperation = "source-over";
      sctx.clearRect(0, 0, W, H);
      sctx.globalAlpha = mOp;
      sctx.drawImage(invBuf, 0, 0);
      sctx.globalAlpha = 1;
    } else if (mOp < 0.999) {
      const ictx = invBuf.getContext("2d");
      ictx.clearRect(0, 0, W, H);
      ictx.drawImage(singleMaskBuf, 0, 0);
      sctx.clearRect(0, 0, W, H);
      sctx.globalAlpha = mOp;
      sctx.drawImage(ictx.canvas, 0, 0);
      sctx.globalAlpha = 1;
    }
    return singleMaskBuf;
  }

  function buildCombinedLayerMask(layer, W, H, localT, lDur, lProg) {
    const masks = (Array.isArray(layer.masks) ? layer.masks : []).filter((m) => m && m.type && m.type !== "none");
    const trIn = layer.transition_in || {};
    const trInActive = trIn.type && trIn.type !== "none" && Number(trIn.duration_sec || 0) > 0.01 && localT < (Number(trIn.delay_sec || 0) + Number(trIn.duration_sec));
    const trOut = layer.transition_out || {};
    const trOutActive = trOut.type && trOut.type !== "none" && Number(trOut.duration_sec || 0) > 0.01 && (lDur - localT) < Number(trOut.duration_sec);

    if (!masks.length && !trInActive && !trOutActive) return null;

    const mctx = maskBuf.getContext("2d");
    mctx.clearRect(0, 0, W, H);

    if (!masks.length) {
      mctx.fillStyle = "#FFFFFF";
      mctx.fillRect(0, 0, W, H);
    } else {
      masks.forEach((m, idx) => {
        const sub = rasterizeSingleMask(m, W, H, lProg);
        const mode = String(m.mode || "intersect").toLowerCase();
        if (idx === 0) {
          mctx.globalCompositeOperation = "source-over";
        } else if (mode === "add") {
          mctx.globalCompositeOperation = "source-over";
        } else if (mode === "subtract") {
          mctx.globalCompositeOperation = "destination-out";
        } else {
          mctx.globalCompositeOperation = "destination-in";
        }
        mctx.drawImage(sub, 0, 0);
      });
      mctx.globalCompositeOperation = "source-over";
    }

    if (trInActive) {
      const delay = Math.max(0, Number(trIn.delay_sec || 0));
      if (localT <= delay) {
        mctx.clearRect(0, 0, W, H);
        return maskBuf;
      }
      const tp = (localT - delay) / Number(trIn.duration_sec);
      const sub = rasterizeSingleMask(trIn, W, H, tp);
      mctx.globalCompositeOperation = "destination-in";
      mctx.drawImage(sub, 0, 0);
      mctx.globalCompositeOperation = "source-over";
    }

    if (trOutActive) {
      const tp = Math.max(0, (lDur - localT) / Number(trOut.duration_sec));
      const sub = rasterizeSingleMask(trOut, W, H, tp);
      mctx.globalCompositeOperation = "destination-in";
      mctx.drawImage(sub, 0, 0);
      mctx.globalCompositeOperation = "source-over";
    }

    return maskBuf;
  }

  function resolveActiveText(layer, tGlobal, lProg) {
    const cues = layer.word_cues;
    const mode = String(layer.reveal || "none").toLowerCase();
    if (Array.isArray(cues) && cues.length) {
      const active = [];
      for (const c of cues) {
        const cs = Number(c.start_sec ?? 0);
        const ce = Number(c.end_sec ?? cs + 0.5);
        const w = String(c.text || "").trim();
        if (!w) continue;
        if (mode === "word") {
          if (tGlobal >= cs) active.push(w);
        } else if (tGlobal >= cs && tGlobal <= ce) {
          return w;
        }
      }
      if (active.length) return active.join(" ");
      if (mode === "word_cut") return "";
    }

    const txt = String(layer.text || "");
    if (!txt || mode === "none") return txt;
    if (mode === "word") {
      const words = txt.split(/\s+/).filter(Boolean);
      if (!words.length) return "";
      const n = Math.max(1, Math.min(words.length, Math.ceil(Math.max(0.001, lProg) * words.length)));
      return words.slice(0, n).join(" ");
    }
    if (mode === "word_cut") {
      const words = txt.replace(/\n/g, " ").split(/\s+/).filter(Boolean);
      if (!words.length) return "";
      const idx = Math.min(words.length - 1, Math.max(0, Math.floor(lProg * words.length)));
      return words[idx];
    }
    if (mode === "letter") {
      const n = Math.max(1, Math.min(txt.length, Math.ceil(Math.max(0.001, lProg) * txt.length)));
      return txt.slice(0, n);
    }
    return txt;
  }

  function renderTextLines(ctx, txt, W, H, opts) {
    const lines = String(txt || "").split("\n");
    const px = Math.max(8, opts.fontPx);
    const lh = px * 1.14;
    const totalH = lh * lines.length;
    const startY = H * opts.yNorm - (totalH - lh) * 0.5;
    const align = opts.align || "center";

    ctx.save();
    ctx.font = `${opts.weight || 800} ${px.toFixed(1)}px "${opts.font || "Impact"}", Impact, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = align;
    if ("letterSpacing" in ctx) {
      try { ctx.letterSpacing = `${(opts.letterSpacing || 0).toFixed(2)}px`; } catch (_) {}
    }

    let anchorX = W * opts.xNorm;
    if (align === "left") anchorX = W * Math.max(0.04, opts.xNorm);
    else if (align === "right") anchorX = W * Math.min(0.96, opts.xNorm);

    // Measure bounding box for knockout banner mode
    let maxW = 0;
    lines.forEach((ln) => {
      const m = ctx.measureText(ln);
      maxW = Math.max(maxW, m.width);
    });

    if (opts.shadow) {
      ctx.shadowColor = "rgba(0,0,0,0.68)";
      ctx.shadowBlur = Math.max(3, px * 0.10);
      ctx.shadowOffsetX = Math.max(1, px * 0.035);
      ctx.shadowOffsetY = Math.max(2, px * 0.05);
    }

    lines.forEach((line, i) => {
      const ly = startY + i * lh;
      if (opts.drawMode === "fill" || opts.drawMode === "both") {
        ctx.fillStyle = opts.fillColor || "#FFFFFF";
        ctx.fillText(line, anchorX, ly);
      }
      if ((opts.drawMode === "stroke" || opts.drawMode === "both") && opts.strokeWidth > 0) {
        ctx.strokeStyle = opts.strokeColor || "#FFFFFF";
        ctx.lineWidth = opts.strokeWidth;
        ctx.lineJoin = "round";
        ctx.strokeText(line, anchorX, ly);
      }
    });

    if ("letterSpacing" in ctx) {
      try { ctx.letterSpacing = "0px"; } catch (_) {}
    }
    ctx.restore();
    return { cx: anchorX, cy: H * opts.yNorm, w: maxW, h: totalH };
  }

  function computeSplitRects(layer, panels, W, H, gapPx) {
    const n = panels.length;
    if (!n) return [];
    const layout = String(layer.layout || "vertical").toLowerCase();
    const hg = gapPx * 0.5;

    if (layout === "grid_2x2" && n >= 4) {
      const hw = W * 0.5, hh = H * 0.5;
      const base = [
        [0, 0, hw - hg, hh - hg],
        [hw + hg, 0, W, hh - hg],
        [0, hh + hg, hw - hg, H],
        [hw + hg, hh + hg, W, H],
      ];
      while (base.length < n) base.push([0, 0, W, H]);
      return base;
    }

    const isHoriz = ["horizontal", "horizontal_2", "horizontal_3"].includes(layout);
    let weights;
    if (layout === "unequal_65_35" && n >= 2) weights = [0.65, 0.35, ...Array(Math.max(0, n - 2)).fill(0.35)];
    else if (layout === "unequal_25_50_25" && n >= 3) weights = [0.25, 0.50, 0.25, ...Array(Math.max(0, n - 3)).fill(0.25)];
    else if (layout === "custom") weights = panels.map((p) => Math.max(0.1, Number(p.weight ?? 1)));
    else weights = panels.map((p) => (p.weight !== undefined ? Math.max(0.1, Number(p.weight)) : 1));

    const tot = weights.reduce((a, b) => a + b, 0) || 1;
    let cur = 0;
    return weights.map((wt, idx) => {
      const span = wt / tot;
      const nxt = cur + span;
      let r;
      if (isHoriz) {
        const y0 = cur * H + (idx === 0 ? 0 : hg);
        const y1 = nxt * H - (idx === n - 1 ? 0 : hg);
        r = [0, y0, W, Math.max(y0 + 2, y1)];
      } else {
        const x0 = cur * W + (idx === 0 ? 0 : hg);
        const x1 = nxt * W - (idx === n - 1 ? 0 : hg);
        r = [x0, 0, Math.max(x0 + 2, x1), H];
      }
      cur = nxt;
      return r;
    });
  }

  function drawPreview() {
    const canvas = hostEl?.querySelector("#mtg-canvas");
    if (!canvas) return;
    const W = canvas.width;
    const H = canvas.height;
    ensureBuffers(W, H);
    const scaleRatio = W / Math.max(1, Number(comp.width || 1080));
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = comp.background || "#0A0A0D";
    ctx.fillRect(0, 0, W, H);

    const octx = layerBuf.getContext("2d");

    for (const layer of comp.layers || []) {
      if (layer.hidden) continue;
      const s = Number(layer.start_sec ?? 0);
      const e = Number(layer.end_sec ?? comp.duration_sec);
      if (currentTime < s || currentTime > e) continue;
      const lDur = Math.max(0.04, e - s);
      const localT = currentTime - s;
      const lProg = Math.max(0, Math.min(1, localT / lDur));
      const eProg = ease(lProg, layer.easing || "ease_in_out");

      const op0 = Number(layer.opacity ?? 1);
      const op1 = layer.opacity_end !== undefined && layer.opacity_end !== null ? Number(layer.opacity_end) : op0;
      const lOp = Math.max(0, Math.min(1, lerp(op0, op1, eProg)));

      octx.clearRect(0, 0, W, H);
      octx.save();

      if (layer.type === "video" || layer.type === "image" || layer.type === "overlay") {
        const sc0 = Number(layer.scale ?? 1);
        const sc1 = layer.scale_end !== undefined && layer.scale_end !== null ? Number(layer.scale_end) : sc0;
        const px0 = Number(layer.pan_x ?? 0);
        const px1 = layer.pan_x_end !== undefined ? Number(layer.pan_x_end) : px0;
        const py0 = Number(layer.pan_y ?? 0);
        const py1 = layer.pan_y_end !== undefined ? Number(layer.pan_y_end) : py0;
        const spd = Math.max(0.1, Number(layer.speed ?? 1));
        drawMediaCover(
          octx,
          layer.media_id,
          Number(layer.offset_sec || 0) + localT * spd,
          0, 0, W, H,
          lerp(sc0, sc1, eProg),
          lerp(px0, px1, eProg),
          lerp(py0, py1, eProg),
          { l: layer.crop_l, r: layer.crop_r, t: layer.crop_t, b: layer.crop_b }
        );
      } else if (layer.type === "text_mask") {
        const txt = resolveActiveText(layer, currentTime, lProg);
        if (txt) {
          const xCur = lerp(Number(layer.x ?? 0.5), Number(layer.x_end ?? layer.x ?? 0.5), eProg);
          const yCur = lerp(Number(layer.y ?? 0.5), Number(layer.y_end ?? layer.y ?? 0.5), eProg);
          const tsCur = lerp(Number(layer.text_scale ?? 1), Number(layer.text_scale_end ?? layer.text_scale ?? 1), eProg);
          const sp0 = Number(layer.letter_spacing ?? 4);
          const spCur = lerp(sp0, Number(layer.tracking_end ?? sp0), eProg) * scaleRatio;
          const fpx = Number(layer.font_size || 160) * scaleRatio * tsCur;

          renderTextLines(octx, txt, W, H, {
            font: layer.font || "Impact",
            weight: layer.font_weight || 900,
            fontPx: fpx,
            letterSpacing: spCur,
            align: layer.align || "center",
            xNorm: xCur,
            yNorm: yCur,
            drawMode: "fill",
            fillColor: "#FFFFFF",
            strokeWidth: 0,
            shadow: false,
          });

          octx.globalCompositeOperation = "source-in";
          const sc0 = Number(layer.scale ?? 1.08);
          const sc1 = layer.scale_end !== undefined ? Number(layer.scale_end) : sc0;
          const spd = Math.max(0.1, Number(layer.speed ?? 1));
          drawMediaCover(
            octx,
            layer.media_id,
            Number(layer.offset_sec || 0) + localT * spd,
            0, 0, W, H,
            lerp(sc0, sc1, eProg),
            Number(layer.pan_x || 0),
            Number(layer.pan_y || 0)
          );
          octx.globalCompositeOperation = "source-over";

          if (Number(layer.stroke_width || 0) > 0 || layer.shadow) {
            renderTextLines(octx, txt, W, H, {
              font: layer.font || "Impact",
              weight: layer.font_weight || 900,
              fontPx: fpx,
              letterSpacing: spCur,
              align: layer.align || "center",
              xNorm: xCur,
              yNorm: yCur,
              drawMode: "stroke",
              strokeColor: layer.stroke_color || "#FFFFFF",
              strokeWidth: Math.max(1, Number(layer.stroke_width || 2) * scaleRatio),
              shadow: Boolean(layer.shadow),
            });
          }
        }
      } else if (layer.type === "text") {
        const txt = resolveActiveText(layer, currentTime, lProg);
        if (txt) {
          const xCur = lerp(Number(layer.x ?? 0.5), Number(layer.x_end ?? layer.x ?? 0.5), eProg);
          const yCur = lerp(Number(layer.y ?? 0.5), Number(layer.y_end ?? layer.y ?? 0.5), eProg);
          const tsCur = lerp(Number(layer.text_scale ?? 1), Number(layer.text_scale_end ?? layer.text_scale ?? 1), eProg);
          const sp0 = Number(layer.letter_spacing ?? 2);
          const spCur = lerp(sp0, Number(layer.tracking_end ?? sp0), eProg) * scaleRatio;
          const fpx = Number(layer.font_size || 96) * scaleRatio * tsCur;

          if (layer.knockout) {
            // Draw knockout card first on invBuf, then punch letters out with destination-out!
            const kctx = invBuf.getContext("2d");
            kctx.clearRect(0, 0, W, H);
            const metrics = renderTextLines(kctx, txt, W, H, {
              font: layer.font || "Impact",
              weight: layer.font_weight || 900,
              fontPx: fpx,
              letterSpacing: spCur,
              align: layer.align || "center",
              xNorm: xCur,
              yNorm: yCur,
              drawMode: "fill",
              fillColor: "#FFFFFF",
              strokeWidth: 0,
              shadow: false,
            });
            octx.fillStyle = layer.knockout_bg || "#08080B";
            octx.globalAlpha = Number(layer.knockout_opacity ?? 0.92);
            if (String(layer.knockout_scope || "full") === "banner") {
              const pad = 36 * scaleRatio;
              octx.fillRect(
                Math.max(0, metrics.cx - metrics.w * 0.5 - pad * 2),
                Math.max(0, metrics.cy - metrics.h * 0.5 - pad),
                Math.min(W, metrics.w + pad * 4),
                Math.min(H, metrics.h + pad * 2)
              );
            } else {
              octx.fillRect(0, 0, W, H);
            }
            octx.globalAlpha = 1;
            octx.globalCompositeOperation = "destination-out";
            octx.drawImage(invBuf, 0, 0);
            octx.globalCompositeOperation = "source-over";
          } else {
            const mode = layer.outline_only ? "stroke" : Number(layer.stroke_width || 0) > 0 ? "both" : "fill";
            renderTextLines(octx, txt, W, H, {
              font: layer.font || "Impact",
              weight: layer.font_weight || 800,
              fontPx: fpx,
              letterSpacing: spCur,
              align: layer.align || "center",
              xNorm: xCur,
              yNorm: yCur,
              drawMode: mode,
              fillColor: layer.color || "#FFFFFF",
              strokeColor: layer.outline_only ? layer.color || "#FFFFFF" : layer.stroke_color || "#000000",
              strokeWidth: Math.max(1, Number(layer.stroke_width || (layer.outline_only ? 3 : 0)) * scaleRatio),
              shadow: Boolean(layer.shadow),
            });
          }
        }
      } else if (layer.type === "split_screen") {
        const panels = Array.isArray(layer.panels) ? layer.panels : [];
        if (panels.length) {
          const gap = Math.max(0, Number(layer.gap_px ?? 6) * scaleRatio);
          const rects = computeSplitRects(layer, panels, W, H, gap);
          const combAt = Number(layer.combine_to_full_at ?? 1.1);
          const heroIdx = Math.max(0, Math.min(panels.length - 1, Number(layer.hero_panel || 0)));
          const comb = combAt < 1 && lProg > combAt ? ease((lProg - combAt) / Math.max(0.05, 1 - combAt)) : 0;

          octx.fillStyle = layer.gap_color || comp.background || "#0A0A0D";
          octx.fillRect(0, 0, W, H);

          const order = panels.map((_, i) => i).filter((i) => i !== heroIdx).concat([heroIdx]);
          for (const pi of order) {
            if (comb > 0.98 && pi !== heroIdx) continue;
            const p = panels[pi];
            let [x0, y0, x1, y1] = rects[pi];
            if (comb > 0 && pi === heroIdx) {
              x0 = lerp(x0, 0, comb);
              y0 = lerp(y0, 0, comb);
              x1 = lerp(x1, W, comb);
              y1 = lerp(y1, H, comb);
            }
            const pAnim = String(p.mask_anim || "none").toLowerCase();
            if (pAnim !== "none") {
              const pe = ease(Math.max(0, Math.min(1, (localT - pi * 0.10) / 0.55)), "ease_out");
              const rh = y1 - y0;
              if (pAnim === "slide_down") y1 = y0 + Math.max(2, rh * pe);
              else if (pAnim === "slide_up") y0 = y1 - Math.max(2, rh * pe);
              else if (pAnim === "center_expand") {
                const cyM = (y0 + y1) * 0.5, hhM = Math.max(1, rh * 0.5 * pe);
                y0 = cyM - hhM; y1 = cyM + hhM;
              }
            }
            const sc0 = Number(p.scale ?? 1);
            const sc1 = p.scale_end !== undefined ? Number(p.scale_end) : sc0;
            const ins = Number(p.crop_inset || 0);
            drawMediaCover(
              octx,
              p.media_id,
              Number(p.offset_sec || 0) + localT * Math.max(0.1, Number(p.speed ?? 1)),
              x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0),
              lerp(sc0, sc1, eProg),
              Number(p.pan_x || 0),
              Number(p.pan_y || 0),
              { l: ins, r: ins, t: ins, b: ins }
            );
          }
        }
      } else if (layer.type === "shape") {
        const sk = String(layer.shape_kind || "rect").toLowerCase();
        octx.fillStyle = layer.color || "#FFFFFF";
        if (sk === "letterbox") {
          const bh = H * Math.max(0.02, Math.min(0.35, Number(layer.bar_height ?? 0.11)));
          octx.fillRect(0, 0, W, bh);
          octx.fillRect(0, H - bh, W, bh);
        } else if (sk === "frame_border") {
          const bw = Math.max(1.5, Number(layer.border_px ?? 14) * scaleRatio);
          const pad = Number(layer.inset_pct ?? 0.05) * Math.min(W, H);
          octx.strokeStyle = layer.color || "#FFFFFF";
          octx.lineWidth = bw;
          octx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
        } else {
          const shBuf = rasterizeSingleMask({
            type: ["rect", "rounded_rect", "circle", "ellipse", "diamond"].includes(sk) ? sk : "rect",
            x: layer.x ?? 0.5, y: layer.y ?? 0.5,
            w: layer.w ?? 1, h: layer.h ?? 1,
            x_end: layer.x_end ?? layer.x ?? 0.5, y_end: layer.y_end ?? layer.y ?? 0.5,
            w_end: layer.w_end ?? layer.w ?? 1, h_end: layer.h_end ?? layer.h ?? 1,
            radius: layer.radius ?? 0, feather: layer.feather ?? 0,
          }, W, H, lProg);
          octx.fillRect(0, 0, W, H);
          octx.globalCompositeOperation = "destination-in";
          octx.drawImage(shBuf, 0, 0);
          octx.globalCompositeOperation = "source-over";
        }
      }

      // Apply combined feathered / inverted / keyframed masks + transitions via alpha compositing
      const combinedMask = buildCombinedLayerMask(layer, W, H, localT, lDur, lProg);
      if (combinedMask) {
        octx.globalCompositeOperation = "destination-in";
        octx.drawImage(combinedMask, 0, 0);
        octx.globalCompositeOperation = "source-over";
      }
      octx.restore();

      ctx.save();
      ctx.globalAlpha = lOp;
      const bm = String(layer.blend_mode || (layer.type === "overlay" ? "screen" : "normal")).toLowerCase();
      if (bm === "add") ctx.globalCompositeOperation = "lighter";
      else if (["screen", "multiply", "overlay"].includes(bm)) ctx.globalCompositeOperation = bm;
      else ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(layerBuf, 0, 0);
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

  function togglePlay(forceState) {
    playing = typeof forceState === "boolean" ? forceState : !playing;
    lastTick = 0;
    const btn = hostEl?.querySelector("#mtg-play-btn");
    if (btn) btn.textContent = playing ? "❚❚ Pause" : "▶ Play";
    Object.values(mediaElements).forEach((el) => {
      if (el.tagName === "VIDEO" && !playing) el.pause();
    });
    if (playing) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(tick);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
    }
  }

  function selectedLayer() {
    return (comp.layers || []).find((l) => l.id === selectedLayerId) || null;
  }

  function mediaOptionsHTML(selectedId) {
    let html = `<option value="">— Select Clip / Image —</option>`;
    mediaLibrary
      .filter((m) => m.kind === "video" || m.kind === "image")
      .forEach((m) => {
        html += `<option value="${esc(m.media_id)}" ${m.media_id === selectedId ? "selected" : ""}>${esc(m.filename)} (${m.kind})</option>`;
      });
    return html;
  }

  // ── Inspector Tabs ──────────────────────────────────────────────────────
  function renderInspector() {
    const box = hostEl?.querySelector("#mtg-inspector-body");
    if (!box) return;
    const l = selectedLayer();

    // 1. MEDIA & BEAT SYNC TAB
    if (activeTab === "media") {
      const activeBus = window.EA_PIPELINE ? window.EA_PIPELINE.getActive() : null;
      box.innerHTML = `
        <div class="mtg-insp-group">
          <label class="btn-cobalt btn-sm" style="cursor:pointer; display:inline-flex; align-items:center; gap:6px; justify-content:center; width:100%;">
            <input type="file" id="mtg-upload-input" multiple accept="video/*,image/*,audio/*" hidden />
            + Upload Videos / Images / Music
          </label>
          ${activeBus ? `<button type="button" class="btn-soft btn-xs" id="mtg-import-bus" style="width:100%;">🔗 Import Linked Studio Media (${esc(activeBus.label)})</button>` : ""}
          <div class="mtg-media-list">
            ${
              mediaLibrary.length
                ? mediaLibrary
                    .map(
                      (m) => `
              <div class="mtg-media-item">
                <span class="mono" style="font-size:.64rem; text-transform:uppercase; color:#FD7979; font-weight:800;">${esc(m.kind)}</span>
                <strong style="font-size:.74rem; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${esc(m.filename)}">${esc(m.filename)}</strong>
                ${m.kind !== "audio" ? `<button type="button" class="btn-soft btn-xs" data-mtg-assign="${esc(m.media_id)}" title="Assign to selected layer">Use</button>` : ""}
              </div>`
                    )
                    .join("")
                : `<div class="mono text-muted" style="font-size:.71rem; padding:10px 4px;">Upload multiple clips, photos, or music tracks. They auto-fill presets and render identically in 1080p MP4.</div>`
            }
          </div>
          <label class="mtg-field"><span class="mono">AUDIO / MUSIC TRACK</span>
            <select id="mtg-audio-sel" class="tk-select">
              <option value="">None (Silent)</option>
              ${mediaLibrary
                .filter((m) => m.kind === "audio" || m.kind === "video")
                .map((m) => `<option value="${esc(m.media_id)}" ${comp.audio_media_id === m.media_id ? "selected" : ""}>${esc(m.filename)}</option>`)
                .join("")}
            </select>
          </label>
          <div class="mtg-subcard">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong class="mono" style="font-size:.68rem;">AUDIO BEAT &amp; CUT SYNC</strong>
              ${detectedBpm ? `<span class="mono" style="font-size:.66rem; color:#FD7979; font-weight:800;">${detectedBpm} BPM · ${(comp.beat_times || []).length} BEATS</span>` : ""}
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn-soft btn-xs" id="mtg-detect-beats" style="flex:1;">♪ Detect Audio Beats</button>
              <button type="button" class="btn-soft btn-xs" id="mtg-snap-beats" style="flex:1;" ${(comp.beat_times || []).length ? "" : "disabled"}>⚡ Snap Cuts &amp; Words</button>
            </div>
          </div>
        </div>`;
      box.querySelector("#mtg-upload-input")?.addEventListener("change", handleUpload);
      box.querySelector("#mtg-import-bus")?.addEventListener("click", handleImportBus);
      box.querySelector("#mtg-audio-sel")?.addEventListener("change", (ev) => {
        pushUndo();
        comp.audio_media_id = ev.target.value;
      });
      box.querySelector("#mtg-detect-beats")?.addEventListener("click", handleDetectBeats);
      box.querySelector("#mtg-snap-beats")?.addEventListener("click", snapLayersAndWordsToBeats);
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

    // 2. LAYERED COMPOSITING TAB
    if (activeTab === "layers") {
      box.innerHTML = `
        <div class="mtg-insp-group">
          <div style="display:flex; gap:5px; flex-wrap:wrap;">
            <button type="button" class="btn-soft btn-xs" data-add-layer="video">+ Video</button>
            <button type="button" class="btn-soft btn-xs" data-add-layer="image">+ Image</button>
            <button type="button" class="btn-soft btn-xs" data-add-layer="text_mask">+ Text Mask</button>
            <button type="button" class="btn-soft btn-xs" data-add-layer="text">+ Text</button>
            <button type="button" class="btn-soft btn-xs" data-add-layer="split_screen">+ Split</button>
            <button type="button" class="btn-soft btn-xs" data-add-layer="shape">+ Shape</button>
            <button type="button" class="btn-soft btn-xs" data-add-layer="overlay">+ Overlay</button>
          </div>
          <div class="mtg-layer-list">
            ${(comp.layers || [])
              .map(
                (ly, idx) => `
              <div class="mtg-layer-row ${ly.id === selectedLayerId ? "active" : ""}" data-sel-layer="${ly.id}">
                <button type="button" class="btn-soft btn-xs" data-vis-layer="${idx}" title="Show / Hide Layer">${ly.hidden ? "🚫" : "👁"}</button>
                <div style="flex:1; min-width:0;">
                  <strong style="font-size:.75rem; display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(ly.name)}</strong>
                  <small class="mono text-muted">${esc(ly.type)} · ${Number(ly.start_sec).toFixed(2)}–${Number(ly.end_sec).toFixed(2)}s</small>
                </div>
                <button type="button" class="btn-soft btn-xs" data-dup-layer="${idx}" title="Duplicate">⧉</button>
                <button type="button" class="btn-soft btn-xs" data-mv-up="${idx}" title="Move Back">↑</button>
                <button type="button" class="btn-soft btn-xs" data-mv-dn="${idx}" title="Bring Forward">↓</button>
                <button type="button" class="btn-soft btn-xs" data-del-layer="${idx}" title="Delete">✕</button>
              </div>`
              )
              .join("")}
          </div>
          ${
            l
              ? `
            <hr style="border:none; border-top:1px solid rgba(0,0,0,.09); margin:4px 0;" />
            <label class="mtg-field"><span class="mono">LAYER NAME</span><input type="text" id="mtg-l-name" class="tk-input" value="${esc(l.name)}" /></label>
            <div class="mtg-row-2">
              <label class="mtg-field"><span class="mono">START (s)</span><input type="number" step="0.05" id="mtg-l-start" class="tk-input" value="${Number(l.start_sec || 0)}" /></label>
              <label class="mtg-field"><span class="mono">END (s)</span><input type="number" step="0.05" id="mtg-l-end" class="tk-input" value="${Number(l.end_sec || comp.duration_sec)}" /></label>
            </div>
            <div class="mtg-row-2">
              <label class="mtg-field"><span class="mono">OPACITY START</span><input type="range" id="mtg-l-op" min="0" max="1" step="0.02" value="${l.opacity ?? 1}" /></label>
              <label class="mtg-field"><span class="mono">OPACITY END</span><input type="range" id="mtg-l-ope" min="0" max="1" step="0.02" value="${l.opacity_end ?? l.opacity ?? 1}" /></label>
            </div>
            <label class="mtg-field"><span class="mono">BLEND MODE</span>
              <select id="mtg-l-blend" class="tk-select">
                ${["normal", "screen", "multiply", "overlay", "add"].map((bm) => `<option value="${bm}" ${(l.blend_mode || "normal") === bm ? "selected" : ""}>${bm.toUpperCase()}</option>`).join("")}
              </select>
            </label>
            ${
              l.type === "video" || l.type === "image" || l.type === "overlay" || l.type === "text_mask"
                ? `
              <label class="mtg-field"><span class="mono">MEDIA SOURCE</span><select id="mtg-l-media" class="tk-select">${mediaOptionsHTML(l.media_id)}</select></label>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">ZOOM START (${Number(l.scale || 1).toFixed(2)}x)</span><input type="range" id="mtg-l-scale" min="0.4" max="2.6" step="0.02" value="${l.scale || 1}" /></label>
                <label class="mtg-field"><span class="mono">ZOOM END (${Number(l.scale_end ?? l.scale ?? 1).toFixed(2)}x)</span><input type="range" id="mtg-l-scale-end" min="0.4" max="2.6" step="0.02" value="${l.scale_end ?? l.scale ?? 1}" /></label>
              </div>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">PAN X</span><input type="range" id="mtg-l-px" min="-1" max="1" step="0.02" value="${l.pan_x || 0}" /></label>
                <label class="mtg-field"><span class="mono">PAN Y</span><input type="range" id="mtg-l-py" min="-1" max="1" step="0.02" value="${l.pan_y || 0}" /></label>
              </div>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">TRIM OFFSET (s)</span><input type="number" step="0.1" id="mtg-l-off" class="tk-input" value="${Number(l.offset_sec || 0)}" /></label>
                <label class="mtg-field"><span class="mono">SPEED (x)</span><input type="number" step="0.1" min="0.2" max="4" id="mtg-l-spd" class="tk-input" value="${Number(l.speed || 1)}" /></label>
              </div>`
                : ""
            }
            ${
              l.type === "shape"
                ? `
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">SHAPE TYPE</span>
                  <select id="mtg-sh-kind" class="tk-select">
                    ${[["letterbox", "2.39:1 Cinema Letterbox"], ["frame_border", "Editorial Frame Border"], ["rect", "Solid Rectangle"], ["rounded_rect", "Rounded Card"], ["circle", "Circle"]].map(([k, lb]) => `<option value="${k}" ${(l.shape_kind || "rect") === k ? "selected" : ""}>${lb}</option>`).join("")}
                  </select>
                </label>
                <label class="mtg-field"><span class="mono">COLOR</span><input type="color" id="mtg-sh-col" value="${esc(l.color || "#000000")}" /></label>
              </div>`
                : ""
            }`
              : ""
          }
        </div>`;

      box.querySelectorAll("[data-add-layer]").forEach((b) => {
        b.addEventListener("click", () => {
          pushUndo();
          const type = b.dataset.addLayer;
          const m = getMediaIds();
          let nl;
          if (type === "text_mask") {
            nl = { id: uid(), name: "Text Mask", type: "text_mask", text: "TRAVEL", media_id: m.v1, font: "Impact", font_weight: 900, font_size: 185, letter_spacing: 6, tracking_end: 12, text_scale: 1, text_scale_end: 1.05, align: "center", reveal: "word", x: 0.5, y: 0.5, start_sec: 0, end_sec: comp.duration_sec, opacity: 1, scale: 1.08, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, stroke_width: 2, stroke_color: "#FFFFFF", shadow: true, masks: [], transition_in: { type: "center_out", duration_sec: 0.5 } };
          } else if (type === "text") {
            nl = { id: uid(), name: "Cinema Title", type: "text", text: "NEW CHAPTER", font: "Impact", font_weight: 900, font_size: 104, letter_spacing: 4, tracking_end: 8, text_scale: 1, text_scale_end: 1, align: "center", color: "#FFFFFF", outline_only: false, knockout: false, knockout_scope: "banner", knockout_bg: "#08080B", knockout_opacity: 0.9, stroke_width: 2, stroke_color: "#000000", shadow: true, reveal: "letter", x: 0.5, y: 0.5, start_sec: 0, end_sec: comp.duration_sec, opacity: 1, masks: [], transition_in: { type: "none", duration_sec: 0.3 } };
          } else if (type === "split_screen") {
            nl = { id: uid(), name: "Split Screen", type: "split_screen", layout: "3_vertical", gap_px: 8, gap_color: "#08080B", combine_to_full_at: 1.1, hero_panel: 1, start_sec: 0, end_sec: comp.duration_sec, opacity: 1, panels: [{ media_id: m.v1, weight: 1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, mask_anim: "slide_down" }, { media_id: m.v2, weight: 1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0.5, speed: 1, mask_anim: "center_expand" }, { media_id: m.v3, weight: 1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 1.0, speed: 1, mask_anim: "slide_up" }], masks: [], transition_in: { type: "multi_panel_reveal", duration_sec: 0.65 } };
          } else if (type === "shape") {
            nl = { id: uid(), name: "Cinema Letterbox", type: "shape", shape_kind: "letterbox", color: "#000000", bar_height: 0.11, border_px: 6, inset_pct: 0.05, start_sec: 0, end_sec: comp.duration_sec, opacity: 1, masks: [], transition_in: { type: "none", duration_sec: 0.2 } };
          } else if (type === "overlay") {
            nl = { id: uid(), name: "Overlay (Screen)", type: "overlay", blend_mode: "screen", media_id: m.v2, start_sec: 0, end_sec: comp.duration_sec, opacity: 0.55, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, masks: [], transition_in: { type: "none", duration_sec: 0.3 } };
          } else {
            nl = { id: uid(), name: type === "image" ? "Photo Layer" : "Video Clip", type, media_id: m.v1, start_sec: 0, end_sec: comp.duration_sec, opacity: 1, scale: 1.02, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, masks: [], transition_in: { type: "none", duration_sec: 0.4 } };
          }
          comp.layers.push(nl);
          selectedLayerId = nl.id;
          renderUI();
        });
      });

      box.querySelectorAll("[data-sel-layer]").forEach((row) =>
        row.addEventListener("click", (e) => {
          if (e.target.closest("button")) return;
          selectedLayerId = row.dataset.selLayer;
          renderUI();
        })
      );
      box.querySelectorAll("[data-vis-layer]").forEach((b) =>
        b.addEventListener("click", () => {
          const ly = comp.layers[+b.dataset.visLayer];
          if (!ly) return;
          pushUndo();
          ly.hidden = !ly.hidden;
          renderUI();
        })
      );
      box.querySelectorAll("[data-dup-layer]").forEach((b) =>
        b.addEventListener("click", () => {
          const i = +b.dataset.dupLayer;
          const orig = comp.layers[i];
          if (!orig) return;
          pushUndo();
          const copy = JSON.parse(JSON.stringify(orig));
          copy.id = uid();
          copy.name = `${orig.name} Copy`;
          comp.layers.splice(i + 1, 0, copy);
          selectedLayerId = copy.id;
          renderUI();
        })
      );
      box.querySelectorAll("[data-mv-up]").forEach((b) =>
        b.addEventListener("click", () => {
          const i = +b.dataset.mvUp;
          if (i > 0) {
            pushUndo();
            [comp.layers[i - 1], comp.layers[i]] = [comp.layers[i], comp.layers[i - 1]];
            renderUI();
          }
        })
      );
      box.querySelectorAll("[data-mv-dn]").forEach((b) =>
        b.addEventListener("click", () => {
          const i = +b.dataset.mvDn;
          if (i < comp.layers.length - 1) {
            pushUndo();
            [comp.layers[i + 1], comp.layers[i]] = [comp.layers[i], comp.layers[i + 1]];
            renderUI();
          }
        })
      );
      box.querySelectorAll("[data-del-layer]").forEach((b) =>
        b.addEventListener("click", () => {
          const i = +b.dataset.delLayer;
          pushUndo();
          comp.layers.splice(i, 1);
          selectedLayerId = comp.layers[0]?.id || "";
          renderUI();
        })
      );
      box.querySelector("#mtg-l-name")?.addEventListener("input", (e) => { if (l) { l.name = e.target.value; renderTimeline(); } });
      box.querySelector("#mtg-l-start")?.addEventListener("change", (e) => { if (l) { pushUndo(); l.start_sec = Math.max(0, +e.target.value); renderTimeline(); drawPreview(); } });
      box.querySelector("#mtg-l-end")?.addEventListener("change", (e) => { if (l) { pushUndo(); l.end_sec = Math.max(0.1, +e.target.value); renderTimeline(); drawPreview(); } });
      box.querySelector("#mtg-l-op")?.addEventListener("input", (e) => { if (l) { l.opacity = +e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-ope")?.addEventListener("input", (e) => { if (l) { l.opacity_end = +e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-blend")?.addEventListener("change", (e) => { if (l) { pushUndo(); l.blend_mode = e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-media")?.addEventListener("change", (e) => { if (l) { pushUndo(); l.media_id = e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-scale")?.addEventListener("input", (e) => { if (l) { l.scale = +e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-scale-end")?.addEventListener("input", (e) => { if (l) { l.scale_end = +e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-px")?.addEventListener("input", (e) => { if (l) { l.pan_x = +e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-py")?.addEventListener("input", (e) => { if (l) { l.pan_y = +e.target.value; drawPreview(); } });
      box.querySelector("#mtg-l-off")?.addEventListener("change", (e) => { if (l) { pushUndo(); l.offset_sec = Math.max(0, +e.target.value); drawPreview(); } });
      box.querySelector("#mtg-l-spd")?.addEventListener("change", (e) => { if (l) { pushUndo(); l.speed = Math.max(0.15, +e.target.value); drawPreview(); } });
      box.querySelector("#mtg-sh-kind")?.addEventListener("change", (e) => { if (l) { pushUndo(); l.shape_kind = e.target.value; drawPreview(); } });
      box.querySelector("#mtg-sh-col")?.addEventListener("input", (e) => { if (l) { l.color = e.target.value; drawPreview(); } });
      return;
    }

    // 3. CINEMATIC TEXT MASKING & TYPOGRAPHY / MATCH-CUTS TAB
    if (activeTab === "text") {
      if (!l || (l.type !== "text" && l.type !== "text_mask")) {
        box.innerHTML = `<div class="mono text-muted" style="font-size:.73rem; padding:12px;">Select a <strong>Text Mask</strong> or <strong>Text</strong> layer (or click <em>+ Text Mask</em> in Layers) to edit video-filled typography, outline text, knockout cards &amp; word timing.</div>`;
        return;
      }
      const cues = Array.isArray(l.word_cues) ? l.word_cues : [];
      box.innerHTML = `
        <div class="mtg-insp-group">
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn-soft btn-xs" id="mtg-switch-tmask" style="flex:1; ${l.type === "text_mask" ? "background:#FD7979;color:#fff;" : ""}">Footage Inside Text</button>
            <button type="button" class="btn-soft btn-xs" id="mtg-switch-tstd" style="flex:1; ${l.type === "text" ? "background:#FD7979;color:#fff;" : ""}">Title / Outline / Knockout</button>
          </div>
          <label class="mtg-field"><span class="mono">TEXT CONTENT</span><textarea id="mtg-t-val" rows="2" class="tk-input">${esc(l.text || "")}</textarea></label>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">FONT</span><select id="mtg-t-font" class="tk-select">${FONT_LIST.map((f) => `<option value="${esc(f)}" ${l.font === f ? "selected" : ""}>${esc(f)}</option>`).join("")}</select></label>
            <label class="mtg-field"><span class="mono">WEIGHT &amp; ALIGN</span>
              <div style="display:flex; gap:4px;">
                <select id="mtg-t-wt" class="tk-select">${[400, 600, 700, 800, 900].map((w) => `<option value="${w}" ${Number(l.font_weight || 800) === w ? "selected" : ""}>${w}</option>`).join("")}</select>
                <select id="mtg-t-al" class="tk-select">${["left", "center", "right"].map((a) => `<option value="${a}" ${(l.align || "center") === a ? "selected" : ""}>${a[0].toUpperCase()}</option>`).join("")}</select>
              </div>
            </label>
          </div>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">SIZE (px)</span><input type="number" id="mtg-t-size" class="tk-input" value="${Number(l.font_size || 120)}" /></label>
            <label class="mtg-field"><span class="mono">REVEAL MODE</span>
              <select id="mtg-t-rev" class="tk-select">
                <option value="none" ${l.reveal === "none" ? "selected" : ""}>Static (Full)</option>
                <option value="word" ${l.reveal === "word" ? "selected" : ""}>Word-by-Word Build</option>
                <option value="word_cut" ${l.reveal === "word_cut" ? "selected" : ""}>Single-Word Match Cut</option>
                <option value="letter" ${l.reveal === "letter" ? "selected" : ""}>Letter-by-Letter</option>
              </select>
            </label>
          </div>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">TRACKING START</span><input type="number" id="mtg-t-sp" class="tk-input" value="${Number(l.letter_spacing ?? 4)}" /></label>
            <label class="mtg-field"><span class="mono">TRACKING END</span><input type="number" id="mtg-t-spe" class="tk-input" value="${Number(l.tracking_end ?? l.letter_spacing ?? 4)}" /></label>
          </div>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">SCALE START</span><input type="range" id="mtg-t-sc0" min="0.4" max="2.0" step="0.02" value="${l.text_scale ?? 1}" /></label>
            <label class="mtg-field"><span class="mono">SCALE END</span><input type="range" id="mtg-t-sc1" min="0.4" max="2.0" step="0.02" value="${l.text_scale_end ?? l.text_scale ?? 1}" /></label>
          </div>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">POS X</span><input type="range" id="mtg-t-x" min="0.05" max="0.95" step="0.01" value="${l.x ?? 0.5}" /></label>
            <label class="mtg-field"><span class="mono">POS Y</span><input type="range" id="mtg-t-y" min="0.05" max="0.95" step="0.01" value="${l.y ?? 0.5}" /></label>
          </div>
          ${
            l.type === "text_mask"
              ? `
            <div class="mtg-subcard">
              <strong class="mono" style="font-size:.68rem;">VIDEO / IMAGE INSIDE LETTERS</strong>
              <select id="mtg-t-med" class="tk-select">${mediaOptionsHTML(l.media_id)}</select>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">INNER ZOOM</span><input type="range" id="mtg-tm-sc" min="0.5" max="2.5" step="0.02" value="${l.scale || 1.08}" /></label>
                <label class="mtg-field"><span class="mono">ZOOM END</span><input type="range" id="mtg-tm-sce" min="0.5" max="2.5" step="0.02" value="${l.scale_end ?? l.scale ?? 1.08}" /></label>
              </div>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">FOOTAGE X</span><input type="range" id="mtg-tm-px" min="-1" max="1" step="0.02" value="${l.pan_x || 0}" /></label>
                <label class="mtg-field"><span class="mono">FOOTAGE Y</span><input type="range" id="mtg-tm-py" min="-1" max="1" step="0.02" value="${l.pan_y || 0}" /></label>
              </div>
            </div>`
              : `
            <div class="mtg-row-2">
              <label class="mtg-field"><span class="mono">FILL COLOR</span><input type="color" id="mtg-t-col" value="${esc(l.color || "#FFFFFF")}" /></label>
              <label class="mtg-field"><span class="mono">STROKE COLOR</span><input type="color" id="mtg-t-scol" value="${esc(l.stroke_color || "#000000")}" /></label>
            </div>
            <label style="display:flex; gap:8px; align-items:center; font-size:.74rem;"><input type="checkbox" id="mtg-t-out" ${l.outline_only ? "checked" : ""} /> Outline-Only Hollow Typography</label>
            <label style="display:flex; gap:8px; align-items:center; font-size:.74rem;"><input type="checkbox" id="mtg-t-ko" ${l.knockout ? "checked" : ""} /> Transparent Knockout Card Over Footage</label>
            ${l.knockout ? `
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">CARD STYLE</span><select id="mtg-t-kosc" class="tk-select"><option value="banner" ${l.knockout_scope === "banner" ? "selected" : ""}>Framed Banner</option><option value="full" ${l.knockout_scope !== "banner" ? "selected" : ""}>Full Screen Matte</option></select></label>
                <label class="mtg-field"><span class="mono">CARD COLOR</span><input type="color" id="mtg-t-kobg" value="${esc(l.knockout_bg || "#08080B")}" /></label>
              </div>` : ""}`
          }
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">STROKE WIDTH</span><input type="range" id="mtg-t-sw" min="0" max="12" step="1" value="${Number(l.stroke_width || 0)}" /></label>
            <label style="display:flex; gap:6px; align-items:center; font-size:.73rem; padding-top:14px;"><input type="checkbox" id="mtg-t-sh" ${l.shadow ? "checked" : ""} /> Shadow</label>
          </div>
          <div class="mtg-subcard">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong class="mono" style="font-size:.67rem;">WORD TIMELINE SYNC (${cues.length} CUES)</strong>
              <div style="display:flex; gap:4px;">
                <button type="button" class="btn-soft btn-xs" id="mtg-gen-cues">Auto-Cue Words</button>
                ${cues.length ? `<button type="button" class="btn-soft btn-xs" id="mtg-clr-cues">Clear</button>` : ""}
              </div>
            </div>
            ${cues.map((c, ci) => `
              <div style="display:grid; grid-template-columns:1fr 56px 56px; gap:4px; align-items:center;">
                <input type="text" class="tk-input" data-cue-w="${ci}" value="${esc(c.text)}" style="padding:4px 6px; font-size:.7rem;" />
                <input type="number" step="0.05" class="tk-input" data-cue-s="${ci}" value="${Number(c.start_sec).toFixed(2)}" style="padding:4px; font-size:.68rem;" />
                <input type="number" step="0.05" class="tk-input" data-cue-e="${ci}" value="${Number(c.end_sec).toFixed(2)}" style="padding:4px; font-size:.68rem;" />
              </div>`).join("")}
          </div>
        </div>`;

      box.querySelector("#mtg-switch-tmask")?.addEventListener("click", () => { pushUndo(); l.type = "text_mask"; if (!l.media_id) l.media_id = getMediaIds().v1; renderUI(); });
      box.querySelector("#mtg-switch-tstd")?.addEventListener("click", () => { pushUndo(); l.type = "text"; renderUI(); });
      box.querySelector("#mtg-t-val")?.addEventListener("input", (e) => { l.text = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-font")?.addEventListener("change", (e) => { pushUndo(); l.font = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-wt")?.addEventListener("change", (e) => { l.font_weight = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-al")?.addEventListener("change", (e) => { l.align = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-size")?.addEventListener("input", (e) => { l.font_size = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-rev")?.addEventListener("change", (e) => { pushUndo(); l.reveal = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-sp")?.addEventListener("input", (e) => { l.letter_spacing = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-spe")?.addEventListener("input", (e) => { l.tracking_end = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-sc0")?.addEventListener("input", (e) => { l.text_scale = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-sc1")?.addEventListener("input", (e) => { l.text_scale_end = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-x")?.addEventListener("input", (e) => { l.x = +e.target.value; l.x_end = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-y")?.addEventListener("input", (e) => { l.y = +e.target.value; l.y_end = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-col")?.addEventListener("input", (e) => { l.color = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-scol")?.addEventListener("input", (e) => { l.stroke_color = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-sw")?.addEventListener("input", (e) => { l.stroke_width = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-out")?.addEventListener("change", (e) => { pushUndo(); l.outline_only = e.target.checked; if (l.outline_only) l.knockout = false; renderInspector(); drawPreview(); });
      box.querySelector("#mtg-t-ko")?.addEventListener("change", (e) => { pushUndo(); l.knockout = e.target.checked; if (l.knockout) l.outline_only = false; renderInspector(); drawPreview(); });
      box.querySelector("#mtg-t-kosc")?.addEventListener("change", (e) => { l.knockout_scope = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-kobg")?.addEventListener("input", (e) => { l.knockout_bg = e.target.value; drawPreview(); });
      box.querySelector("#mtg-t-sh")?.addEventListener("change", (e) => { l.shadow = e.target.checked; drawPreview(); });
      box.querySelector("#mtg-t-med")?.addEventListener("change", (e) => { pushUndo(); l.media_id = e.target.value; drawPreview(); });
      box.querySelector("#mtg-tm-sc")?.addEventListener("input", (e) => { l.scale = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-tm-sce")?.addEventListener("input", (e) => { l.scale_end = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-tm-px")?.addEventListener("input", (e) => { l.pan_x = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-tm-py")?.addEventListener("input", (e) => { l.pan_y = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-gen-cues")?.addEventListener("click", () => {
        pushUndo();
        const words = String(l.text || "WORD ONE TWO THREE").replace(/\n/g, " ").split(/\s+/).filter(Boolean);
        if (!words.length) return;
        const vidStarts = (comp.layers || []).filter((x) => x.type === "video" || x.type === "image").map((x) => Number(x.start_sec)).sort((a, b) => a - b);
        const s0 = Number(l.start_sec || 0), e0 = Number(l.end_sec || comp.duration_sec);
        const step = (e0 - s0) / words.length;
        l.reveal = "word_cut";
        l.word_cues = words.map((w, i) => {
          const ws = vidStarts.length >= words.length ? vidStarts[i] : s0 + i * step;
          const we = vidStarts.length >= words.length ? (vidStarts[i + 1] !== undefined ? vidStarts[i + 1] - 0.01 : e0) : s0 + (i + 1) * step - 0.01;
          return { text: w, start_sec: +ws.toFixed(2), end_sec: +Math.max(ws + 0.1, we).toFixed(2) };
        });
        renderInspector();
        drawPreview();
      });
      box.querySelector("#mtg-clr-cues")?.addEventListener("click", () => { pushUndo(); l.word_cues = []; renderInspector(); drawPreview(); });
      box.querySelectorAll("[data-cue-w]").forEach((inp) => inp.addEventListener("input", () => { l.word_cues[+inp.dataset.cueW].text = inp.value; drawPreview(); }));
      box.querySelectorAll("[data-cue-s]").forEach((inp) => inp.addEventListener("change", () => { l.word_cues[+inp.dataset.cueS].start_sec = +inp.value; drawPreview(); }));
      box.querySelectorAll("[data-cue-e]").forEach((inp) => inp.addEventListener("change", () => { l.word_cues[+inp.dataset.cueE].end_sec = +inp.value; drawPreview(); }));
      return;
    }

    // 4. ADVANCED MULTI-MASKING TAB
    if (activeTab === "masks") {
      if (!l) {
        box.innerHTML = `<div class="mono text-muted" style="font-size:.73rem; padding:12px;">Select a layer first.</div>`;
        return;
      }
      if (!Array.isArray(l.masks)) l.masks = [];
      box.innerHTML = `
        <div class="mtg-insp-group">
          <button type="button" class="btn-cobalt btn-sm" id="mtg-add-mask">+ Add Animated Mask to "${esc(l.name)}"</button>
          ${l.masks.length === 0 ? `<div class="mono text-muted" style="font-size:.7rem;">Add 1 or multiple stacked masks (rectangle, rounded window, circle, diamond, polygon, split, diagonal) with live moving/expanding keyframes, feathering, opacity &amp; inversion.</div>` : ""}
          ${l.masks
            .map(
              (m, mi) => `
            <div class="mtg-subcard">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong class="mono" style="font-size:.69rem;">MASK #${mi + 1}</strong>
                <div style="display:flex; gap:4px; align-items:center;">
                  ${mi > 0 ? `<select class="tk-select" data-m-mode="${mi}" style="padding:2px 6px; font-size:.65rem;"><option value="intersect" ${m.mode !== "add" && m.mode !== "subtract" ? "selected" : ""}>Intersect</option><option value="add" ${m.mode === "add" ? "selected" : ""}>Add</option><option value="subtract" ${m.mode === "subtract" ? "selected" : ""}>Subtract</option></select>` : ""}
                  <button type="button" class="btn-soft btn-xs" data-del-mask="${mi}">✕</button>
                </div>
              </div>
              <div class="mtg-row-2">
                <select class="tk-select" data-m-type="${mi}">${MASK_TYPES.map((mt) => `<option value="${mt.id}" ${m.type === mt.id ? "selected" : ""}>${esc(mt.label)}</option>`).join("")}</select>
                <select class="tk-select" data-m-dir="${mi}">${DIRECTIONS.map((d) => `<option value="${d.id}" ${(m.direction || "left_to_right") === d.id ? "selected" : ""}>${esc(d.label)}</option>`).join("")}</select>
              </div>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">POS X (${Number(m.x ?? 0.5).toFixed(2)} → ${Number(m.x_end ?? m.x ?? 0.5).toFixed(2)})</span>
                  <div style="display:flex; gap:4px;"><input type="range" min="0" max="1" step="0.02" data-m-x="${mi}" value="${m.x ?? 0.5}" /><input type="range" min="0" max="1" step="0.02" data-m-xe="${mi}" value="${m.x_end ?? m.x ?? 0.5}" /></div>
                </label>
                <label class="mtg-field"><span class="mono">POS Y (${Number(m.y ?? 0.5).toFixed(2)} → ${Number(m.y_end ?? m.y ?? 0.5).toFixed(2)})</span>
                  <div style="display:flex; gap:4px;"><input type="range" min="0" max="1" step="0.02" data-m-y="${mi}" value="${m.y ?? 0.5}" /><input type="range" min="0" max="1" step="0.02" data-m-ye="${mi}" value="${m.y_end ?? m.y ?? 0.5}" /></div>
                </label>
              </div>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">WIDTH (START → END)</span>
                  <div style="display:flex; gap:4px;"><input type="range" min="0.05" max="1.2" step="0.02" data-m-w="${mi}" value="${m.w ?? 0.7}" /><input type="range" min="0.05" max="1.2" step="0.02" data-m-we="${mi}" value="${m.w_end ?? m.w ?? 0.7}" /></div>
                </label>
                <label class="mtg-field"><span class="mono">HEIGHT (START → END)</span>
                  <div style="display:flex; gap:4px;"><input type="range" min="0.05" max="1.2" step="0.02" data-m-h="${mi}" value="${m.h ?? 0.55}" /><input type="range" min="0.05" max="1.2" step="0.02" data-m-he="${mi}" value="${m.h_end ?? m.h ?? 0.55}" /></div>
                </label>
              </div>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">FEATHER: ${Number(m.feather ?? 4)}px</span><input type="range" min="0" max="60" step="1" data-m-f="${mi}" value="${m.feather ?? 4}" /></label>
                <label class="mtg-field"><span class="mono">OPACITY: ${Math.round((m.opacity ?? 1) * 100)}%</span><input type="range" min="0.05" max="1" step="0.02" data-m-op="${mi}" value="${m.opacity ?? 1}" /></label>
              </div>
              <div style="display:flex; gap:12px; align-items:center; font-size:.72rem;">
                <label style="display:flex; gap:5px; align-items:center;"><input type="checkbox" data-m-anim="${mi}" ${m.animate !== false ? "checked" : ""} /> Animate Keyframes</label>
                <label style="display:flex; gap:5px; align-items:center;"><input type="checkbox" data-m-inv="${mi}" ${m.invert ? "checked" : ""} /> Invert Mask</label>
              </div>
            </div>`
            )
            .join("")}
        </div>`;

      box.querySelector("#mtg-add-mask")?.addEventListener("click", () => {
        pushUndo();
        l.masks.push({ type: "rect", mode: "intersect", animate: true, direction: "left_to_right", x: 0.5, y: 0.5, x_end: 0.5, y_end: 0.5, w: 0.62, h: 0.48, w_end: 0.96, h_end: 0.88, radius: 0.03, feather: 6, opacity: 1, invert: false });
        renderInspector();
        drawPreview();
      });
      box.querySelectorAll("[data-del-mask]").forEach((b) => b.addEventListener("click", () => { pushUndo(); l.masks.splice(+b.dataset.delMask, 1); renderInspector(); drawPreview(); }));
      box.querySelectorAll("[data-m-mode]").forEach((s) => s.addEventListener("change", () => { l.masks[+s.dataset.mMode].mode = s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-type]").forEach((s) => s.addEventListener("change", () => { pushUndo(); l.masks[+s.dataset.mType].type = s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-dir]").forEach((s) => s.addEventListener("change", () => { l.masks[+s.dataset.mDir].direction = s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-x]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mX].x = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-xe]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mXe].x_end = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-y]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mY].y = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-ye]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mYe].y_end = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-w]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mW].w = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-we]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mWe].w_end = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-h]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mH].h = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-he]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mHe].h_end = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-f]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mF].feather = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-op]").forEach((s) => s.addEventListener("input", () => { l.masks[+s.dataset.mOp].opacity = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-m-anim]").forEach((s) => s.addEventListener("change", () => { l.masks[+s.dataset.mAnim].animate = s.checked; drawPreview(); }));
      box.querySelectorAll("[data-m-inv]").forEach((s) => s.addEventListener("change", () => { l.masks[+s.dataset.mInv].invert = s.checked; drawPreview(); }));
      return;
    }

    // 5. 12 MASK-BASED CUTS & TRANSITIONS TAB
    if (activeTab === "transition") {
      if (!l) {
        box.innerHTML = `<div class="mono text-muted" style="font-size:.73rem; padding:12px;">Select a layer to configure its mask-based cut / transition.</div>`;
        return;
      }
      const tr = l.transition_in || { type: "none", duration_sec: 0.5, direction: "left_to_right", cx: 0.5, cy: 0.5, feather: 4, easing: "ease_in_out" };
      box.innerHTML = `
        <div class="mtg-insp-group">
          <label class="mtg-field"><span class="mono">MASK-BASED CUT / TRANSITION (12 TYPES)</span>
            <select id="mtg-tr-type" class="tk-select">${TRANSITION_TYPES.map((t) => `<option value="${t.id}" ${tr.type === t.id ? "selected" : ""}>${esc(t.label)}</option>`).join("")}</select>
          </label>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">DURATION: ${Number(tr.duration_sec ?? 0.5).toFixed(2)}s</span>
              <input type="range" id="mtg-tr-dur" min="0.1" max="2.5" step="0.05" value="${Number(tr.duration_sec ?? 0.5)}" />
            </label>
            <label class="mtg-field"><span class="mono">TIMING DELAY: ${Number(tr.delay_sec ?? 0).toFixed(2)}s</span>
              <input type="range" id="mtg-tr-dly" min="0" max="1.5" step="0.05" value="${Number(tr.delay_sec ?? 0)}" />
            </label>
          </div>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">DIRECTION</span>
              <select id="mtg-tr-dir" class="tk-select">${DIRECTIONS.map((d) => `<option value="${d.id}" ${(tr.direction || "left_to_right") === d.id ? "selected" : ""}>${esc(d.label)}</option>`).join("")}</select>
            </label>
            <label class="mtg-field"><span class="mono">EASING</span>
              <select id="mtg-tr-ease" class="tk-select">${EASINGS.map((es) => `<option value="${es.id}" ${(tr.easing || "ease_in_out") === es.id ? "selected" : ""}>${esc(es.label)}</option>`).join("")}</select>
            </label>
          </div>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">ORIGIN X (${Number(tr.cx ?? 0.5).toFixed(2)})</span><input type="range" id="mtg-tr-cx" min="0.05" max="0.95" step="0.05" value="${Number(tr.cx ?? 0.5)}" /></label>
            <label class="mtg-field"><span class="mono">ORIGIN Y (${Number(tr.cy ?? 0.5).toFixed(2)})</span><input type="range" id="mtg-tr-cy" min="0.05" max="0.95" step="0.05" value="${Number(tr.cy ?? 0.5)}" /></label>
          </div>
          <label class="mtg-field"><span class="mono">EDGE FEATHER SOFTNESS: ${Number(tr.feather ?? 4)}px</span>
            <input type="range" id="mtg-tr-f" min="0" max="48" step="1" value="${Number(tr.feather ?? 4)}" />
          </label>
          ${tr.type === "custom_mask" ? `
            <label class="mtg-field"><span class="mono">CUSTOM MASK SHAPE</span>
              <select id="mtg-tr-shape" class="tk-select">
                ${["diamond", "circle", "rounded_rect", "polygon"].map((sh) => `<option value="${sh}" ${(tr.shape || "diamond") === sh ? "selected" : ""}>${sh.toUpperCase()}</option>`).join("")}
              </select>
            </label>` : ""}
          <button type="button" class="btn-soft btn-xs" id="mtg-tr-preview">▶ Preview This Transition From ${Number(l.start_sec || 0).toFixed(2)}s</button>
        </div>`;

      const updTr = (patch, rerender = false) => {
        l.transition_in = { ...tr, ...l.transition_in, ...patch };
        drawPreview();
        if (rerender) renderInspector();
      };
      box.querySelector("#mtg-tr-type")?.addEventListener("change", (e) => { pushUndo(); updTr({ type: e.target.value }, true); });
      box.querySelector("#mtg-tr-dur")?.addEventListener("input", (e) => updTr({ duration_sec: +e.target.value }));
      box.querySelector("#mtg-tr-dly")?.addEventListener("input", (e) => updTr({ delay_sec: +e.target.value }));
      box.querySelector("#mtg-tr-dir")?.addEventListener("change", (e) => updTr({ direction: e.target.value }));
      box.querySelector("#mtg-tr-ease")?.addEventListener("change", (e) => updTr({ easing: e.target.value }));
      box.querySelector("#mtg-tr-cx")?.addEventListener("input", (e) => updTr({ cx: +e.target.value }));
      box.querySelector("#mtg-tr-cy")?.addEventListener("input", (e) => updTr({ cy: +e.target.value }));
      box.querySelector("#mtg-tr-f")?.addEventListener("input", (e) => updTr({ feather: +e.target.value }));
      box.querySelector("#mtg-tr-shape")?.addEventListener("change", (e) => updTr({ shape: e.target.value }));
      box.querySelector("#mtg-tr-preview")?.addEventListener("click", () => {
        currentTime = Math.max(0, Number(l.start_sec || 0));
        togglePlay(true);
      });
      return;
    }

    // 6. SPLIT-SCREEN EDITING TAB
    if (activeTab === "split") {
      if (!l || l.type !== "split_screen") {
        box.innerHTML = `<div class="mono text-muted" style="font-size:.73rem; padding:12px;">Select a <strong>Split-Screen</strong> layer (or load Preset #2, #3, #8, or click <em>+ Split</em> in Layers) to edit multi-panel layouts.</div>`;
        return;
      }
      if (!Array.isArray(l.panels)) l.panels = [];
      box.innerHTML = `
        <div class="mtg-insp-group">
          <label class="mtg-field"><span class="mono">SPLIT-SCREEN LAYOUT</span>
            <select id="mtg-sp-lay" class="tk-select">
              ${SPLIT_LAYOUTS.map((sl) => `<option value="${sl.id}" ${l.layout === sl.id ? "selected" : ""}>${esc(sl.label)}</option>`).join("")}
            </select>
          </label>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">GAP: ${Number(l.gap_px ?? 8)}px</span><input type="range" id="mtg-sp-gap" min="0" max="32" step="1" value="${Number(l.gap_px ?? 8)}" /></label>
            <label class="mtg-field"><span class="mono">GAP COLOR</span><input type="color" id="mtg-sp-gcol" value="${esc(l.gap_color || "#08080B")}" /></label>
          </div>
          <div class="mtg-row-2">
            <label class="mtg-field"><span class="mono">SPLIT → FULL: ${Number(l.combine_to_full_at ?? 1.1) >= 1 ? "OFF" : Math.round(Number(l.combine_to_full_at) * 100) + "%"}</span>
              <input type="range" id="mtg-sp-comb" min="0.2" max="1.1" step="0.05" value="${Number(l.combine_to_full_at ?? 1.1)}" />
            </label>
            <label class="mtg-field"><span class="mono">HERO PANEL</span>
              <select id="mtg-sp-hero" class="tk-select">
                ${l.panels.map((_, i) => `<option value="${i}" ${Number(l.hero_panel || 0) === i ? "selected" : ""}>Panel #${i + 1}</option>`).join("")}
              </select>
            </label>
          </div>
          <button type="button" class="btn-soft btn-xs" id="mtg-sp-add">+ Add Panel (${l.panels.length} Active)</button>
          ${l.panels
            .map(
              (p, pi) => `
            <div class="mtg-subcard">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong class="mono" style="font-size:.69rem;">PANEL #${pi + 1}</strong>
                ${l.panels.length > 1 ? `<button type="button" class="btn-soft btn-xs" data-sp-del="${pi}">✕</button>` : ""}
              </div>
              <select class="tk-select" data-sp-med="${pi}">${mediaOptionsHTML(p.media_id)}</select>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">SIZE RATIO (${Number(p.weight ?? 1).toFixed(2)})</span><input type="range" min="0.25" max="2.5" step="0.05" data-sp-wt="${pi}" value="${p.weight ?? 1}" /></label>
                <label class="mtg-field"><span class="mono">ZOOM (${Number(p.scale || 1).toFixed(2)}x)</span><input type="range" min="0.5" max="2.5" step="0.02" data-sp-sc="${pi}" value="${p.scale || 1}" /></label>
              </div>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">PAN X</span><input type="range" min="-1" max="1" step="0.02" data-sp-px="${pi}" value="${p.pan_x || 0}" /></label>
                <label class="mtg-field"><span class="mono">PAN Y</span><input type="range" min="-1" max="1" step="0.02" data-sp-py="${pi}" value="${p.pan_y || 0}" /></label>
              </div>
              <div class="mtg-row-2">
                <label class="mtg-field"><span class="mono">OFFSET (s)</span><input type="number" step="0.1" class="tk-input" data-sp-off="${pi}" value="${Number(p.offset_sec || 0)}" /></label>
                <label class="mtg-field"><span class="mono">MASK REVEAL</span>
                  <select class="tk-select" data-sp-anim="${pi}">
                    ${[["none", "None"], ["slide_down", "Slide Down"], ["slide_up", "Slide Up"], ["center_expand", "Center Expand"]].map(([k, lb]) => `<option value="${k}" ${(p.mask_anim || "none") === k ? "selected" : ""}>${lb}</option>`).join("")}
                  </select>
                </label>
              </div>
            </div>`
            )
            .join("")}
        </div>`;

      box.querySelector("#mtg-sp-lay")?.addEventListener("change", (e) => {
        pushUndo();
        l.layout = e.target.value;
        const spec = SPLIT_LAYOUTS.find((x) => x.id === l.layout);
        const ids = getMediaIds();
        while (spec && l.panels.length < spec.minPanels) {
          l.panels.push({ media_id: [ids.v1, ids.v2, ids.v3][l.panels.length % 3], weight: 1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: l.panels.length * 0.4, speed: 1, mask_anim: "center_expand" });
        }
        renderInspector();
        drawPreview();
      });
      box.querySelector("#mtg-sp-gap")?.addEventListener("input", (e) => { l.gap_px = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-sp-gcol")?.addEventListener("input", (e) => { l.gap_color = e.target.value; drawPreview(); });
      box.querySelector("#mtg-sp-comb")?.addEventListener("input", (e) => { l.combine_to_full_at = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-sp-hero")?.addEventListener("change", (e) => { l.hero_panel = +e.target.value; drawPreview(); });
      box.querySelector("#mtg-sp-add")?.addEventListener("click", () => {
        pushUndo();
        const ids = getMediaIds();
        l.panels.push({ media_id: [ids.v1, ids.v2, ids.v3][l.panels.length % 3], weight: 1, scale: 1.05, pan_x: 0, pan_y: 0, offset_sec: 0, speed: 1, mask_anim: "slide_down" });
        renderInspector();
        drawPreview();
      });
      box.querySelectorAll("[data-sp-del]").forEach((b) => b.addEventListener("click", () => { pushUndo(); l.panels.splice(+b.dataset.spDel, 1); renderInspector(); drawPreview(); }));
      box.querySelectorAll("[data-sp-med]").forEach((s) => s.addEventListener("change", () => { pushUndo(); l.panels[+s.dataset.spMed].media_id = s.value; drawPreview(); }));
      box.querySelectorAll("[data-sp-wt]").forEach((s) => s.addEventListener("input", () => { l.layout = "custom"; l.panels[+s.dataset.spWt].weight = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-sp-sc]").forEach((s) => s.addEventListener("input", () => { l.panels[+s.dataset.spSc].scale = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-sp-px]").forEach((s) => s.addEventListener("input", () => { l.panels[+s.dataset.spPx].pan_x = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-sp-py]").forEach((s) => s.addEventListener("input", () => { l.panels[+s.dataset.spPy].pan_y = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-sp-off]").forEach((s) => s.addEventListener("change", () => { l.panels[+s.dataset.spOff].offset_sec = +s.value; drawPreview(); }));
      box.querySelectorAll("[data-sp-anim]").forEach((s) => s.addEventListener("change", () => { l.panels[+s.dataset.spAnim].mask_anim = s.value; drawPreview(); }));
    }
  }

  // ── Interactive Multi-Track Timeline (Ruler Scrub + Drag & Trim Bars + Beat Ticks) ──
  function renderTimeline() {
    const tracks = hostEl?.querySelector("#mtg-tracks");
    if (!tracks) return;
    const total = Math.max(0.5, Number(comp.duration_sec || 6));
    tracks.style.width = `${Math.max(100, Math.round(tlZoom * 100))}%`;

    // Build ruler second ticks + coral audio beat markers
    const tickStep = total <= 8 ? 0.5 : total <= 20 ? 1 : 2;
    let rulerTicks = "";
    for (let t = 0; t <= total + 0.001; t += tickStep) {
      const pct = (t / total) * 100;
      const isWhole = Math.abs(t - Math.round(t)) < 0.01;
      rulerTicks += `<span class="mtg-ruler-tick ${isWhole ? "major" : ""}" style="left:${pct}%;">${isWhole ? `${Math.round(t)}s` : ""}</span>`;
    }
    const beatMarkers = (comp.beat_times || [])
      .filter((bt) => bt >= 0 && bt <= total)
      .map((bt) => `<span class="mtg-beat-mark" style="left:${(bt / total) * 100}%" title="Beat @ ${Number(bt).toFixed(2)}s"></span>`)
      .join("");

    tracks.innerHTML =
      `<div class="mtg-playhead" id="mtg-playhead" style="left:${(currentTime / total) * 100}%"></div>` +
      `<div class="mtg-ruler" id="mtg-ruler" title="Click or drag to scrub playhead">${rulerTicks}${beatMarkers}</div>` +
      (comp.layers || [])
        .map((l) => {
          const left = (Number(l.start_sec || 0) / total) * 100;
          const width = Math.max(2.5, ((Number(l.end_sec || total) - Number(l.start_sec || 0)) / total) * 100);
          const cls =
            l.type === "text" ? "t-text" : l.type === "text_mask" ? "t-mask" : l.type === "split_screen" ? "t-split" : l.type === "shape" ? "t-shape" : "t-vid";
          const trBadge = l.transition_in?.type && l.transition_in.type !== "none" ? ` ✦` : "";
          return `<div class="mtg-track-row" data-tl-row="${l.id}">
            <div class="mtg-clip-bar ${cls} ${l.id === selectedLayerId ? "active" : ""} ${l.hidden ? "is-hidden" : ""}" data-tl-sel="${l.id}" style="left:${left}%; width:${width}%;">
              <span class="mtg-trim-h left" data-tl-trim-l="${l.id}" title="Drag to trim start"></span>
              <span class="mtg-clip-lbl">${esc(l.name)}${trBadge}</span>
              <span class="mtg-trim-h right" data-tl-trim-r="${l.id}" title="Drag to trim end"></span>
            </div>
          </div>`;
        })
        .join("");

    const ruler = tracks.querySelector("#mtg-ruler");
    ruler?.addEventListener("pointerdown", (ev) => {
      const rect = tracks.getBoundingClientRect();
      const setT = (clientX) => {
        const pct = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
        currentTime = +(pct * total).toFixed(3);
        drawPreview();
      };
      setT(ev.clientX);
      tlDrag = { mode: "scrub", moveFn: setT };
    });

    tracks.querySelectorAll("[data-tl-sel]").forEach((bar) => {
      bar.addEventListener("pointerdown", (ev) => {
        ev.stopPropagation();
        const lid = bar.dataset.tlSel;
        const lay = (comp.layers || []).find((x) => x.id === lid);
        if (!lay) return;
        selectedLayerId = lid;
        const trimL = ev.target.closest("[data-tl-trim-l]");
        const trimR = ev.target.closest("[data-tl-trim-r]");
        const mode = trimL ? "trim_l" : trimR ? "trim_r" : "move";
        pushUndo();
        const rect = tracks.getBoundingClientRect();
        tlDrag = {
          mode,
          layer: lay,
          startX: ev.clientX,
          trackW: Math.max(1, rect.width),
          origStart: Number(lay.start_sec || 0),
          origEnd: Number(lay.end_sec || total),
          total,
          moved: false,
        };
      });
    });
  }

  window.addEventListener("pointermove", (ev) => {
    if (!tlDrag) return;
    if (tlDrag.mode === "scrub") {
      tlDrag.moveFn(ev.clientX);
      return;
    }
    const dt = ((ev.clientX - tlDrag.startX) / tlDrag.trackW) * tlDrag.total;
    if (Math.abs(ev.clientX - tlDrag.startX) > 3) tlDrag.moved = true;
    const lay = tlDrag.layer;
    if (tlDrag.mode === "move") {
      const dur = tlDrag.origEnd - tlDrag.origStart;
      const ns = Math.max(0, Math.min(tlDrag.total - dur, tlDrag.origStart + dt));
      lay.start_sec = +ns.toFixed(2);
      lay.end_sec = +(ns + dur).toFixed(2);
    } else if (tlDrag.mode === "trim_l") {
      lay.start_sec = +Math.max(0, Math.min(tlDrag.origEnd - 0.12, tlDrag.origStart + dt)).toFixed(2);
    } else if (tlDrag.mode === "trim_r") {
      lay.end_sec = +Math.min(tlDrag.total, Math.max(tlDrag.origStart + 0.12, tlDrag.origEnd + dt)).toFixed(2);
    }
    renderTimeline();
    drawPreview();
  });

  window.addEventListener("pointerup", () => {
    if (!tlDrag) return;
    const shouldRefresh = tlDrag.mode !== "scrub";
    if (shouldRefresh && !tlDrag.moved) historyUndo.pop();
    tlDrag = null;
    if (shouldRefresh) renderUI();
  });

  // ── Media Upload, Bus Import, Beat Analysis & MP4 Export ────────────────
  function autoPopulateEmptySlots() {
    const ids = getMediaIds();
    (comp.layers || []).forEach((l, idx) => {
      if ((l.type === "video" || l.type === "image" || l.type === "text_mask" || l.type === "overlay") && !l.media_id) {
        l.media_id = idx % 3 === 1 ? ids.v2 : idx % 3 === 2 ? ids.v3 : ids.v1;
      } else if (l.type === "split_screen" && Array.isArray(l.panels)) {
        l.panels.forEach((p, pi) => {
          if (!p.media_id) p.media_id = [ids.v1, ids.v2, ids.v3][pi % 3];
        });
      }
    });
    if (!comp.audio_media_id && ids.audio) comp.audio_media_id = ids.audio;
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
      autoPopulateEmptySlots();
      if (status) status.textContent = `✓ Uploaded ${data.items.length} file(s). Ready to preview & export!`;
      renderUI();
    } catch (err) {
      if (status) status.textContent = `✗ Upload error: ${err.message}`;
    }
  }

  async function handleImportBus() {
    const activeBus = window.EA_PIPELINE ? window.EA_PIPELINE.getActive() : null;
    if (!activeBus) return;
    const status = hostEl?.querySelector("#mtg-export-status");
    if (status) status.textContent = `Importing "${activeBus.label}" from Linked Studio Bus...`;
    try {
      const res = await fetch("/api/v1/tools/montage/import-bus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_url_path: activeBus.url, label: activeBus.label }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Import failed");
      mediaLibrary = [data.item, ...mediaLibrary.filter((x) => x.media_id !== data.item.media_id)];
      autoPopulateEmptySlots();
      if (status) status.textContent = `✓ Imported "${data.item.filename}" into Montage Media!`;
      renderUI();
    } catch (err) {
      if (status) status.textContent = `✗ ${err.message}`;
    }
  }

  async function handleDetectBeats() {
    const targetId = comp.audio_media_id || getMediaIds().audio || getMediaIds().v1;
    const status = hostEl?.querySelector("#mtg-export-status");
    if (!targetId) {
      if (status) status.textContent = "Upload an audio track or video with sound first.";
      return;
    }
    if (status) status.textContent = "Analyzing audio BPM & beat timestamps...";
    try {
      const res = await fetch("/api/v1/tools/montage/analyze-beats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ media_id: targetId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Beat analysis failed");
      detectedBpm = data.bpm || 120;
      comp.beat_times = data.beats || [];
      if (status) status.textContent = `✓ Detected ${detectedBpm} BPM (${comp.beat_times.length} beat markers placed on timeline)!`;
      renderUI();
    } catch (err) {
      if (status) status.textContent = `✗ ${err.message}`;
    }
  }

  function snapLayersAndWordsToBeats() {
    const beats = [0, ...(comp.beat_times || []).filter((b) => b > 0.15 && b < comp.duration_sec - 0.15)];
    if (beats.length < 2) return;
    pushUndo();
    const vidLayers = (comp.layers || []).filter((l) => l.type === "video" || l.type === "image");
    if (vidLayers.length > 1) {
      vidLayers.forEach((vl, i) => {
        const s = beats[i] !== undefined ? beats[i] : (i * comp.duration_sec) / vidLayers.length;
        const e = i === vidLayers.length - 1 ? comp.duration_sec : (beats[i + 1] !== undefined ? beats[i + 1] + 0.15 : comp.duration_sec);
        vl.start_sec = +s.toFixed(2);
        vl.end_sec = +Math.min(comp.duration_sec, Math.max(s + 0.2, e)).toFixed(2);
      });
    }
    (comp.layers || []).forEach((tl) => {
      if (tl.type === "text" || tl.type === "text_mask") {
        const words = String(tl.text || "").replace(/\n/g, " ").split(/\s+/).filter(Boolean);
        if (words.length >= 2 && (tl.reveal === "word_cut" || tl.reveal === "word")) {
          tl.word_cues = words.map((w, i) => {
            const bs = beats[i % beats.length];
            const be = beats[(i + 1) % beats.length] > bs ? beats[(i + 1) % beats.length] - 0.02 : comp.duration_sec;
            return { text: w, start_sec: +bs.toFixed(2), end_sec: +be.toFixed(2) };
          });
        }
      }
    });
    const status = hostEl?.querySelector("#mtg-export-status");
    if (status) status.textContent = `✓ Snapped cuts & typography cues to ${detectedBpm || ""} BPM beat markers!`;
    renderUI();
  }

  async function exportMP4() {
    const btn = hostEl?.querySelector("#mtg-export-btn");
    const status = hostEl?.querySelector("#mtg-export-status");
    const outBox = hostEl?.querySelector("#mtg-export-output");
    if (btn) btn.disabled = true;
    if (status) status.textContent = `Starting real ${comp.width}×${comp.height} @ ${comp.fps} FPS FFmpeg render...`;
    if (outBox) outBox.innerHTML = "";
    const primaryTitle = mediaLibrary[0]?.filename || comp.title || "Cinema Montage";
    try {
      const res = await fetch("/api/v1/tools/montage/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ composition: comp, title: primaryTitle }),
      });
      const job = await res.json();
      if (!res.ok) throw new Error(job.detail || "Render failed to start");

      if (renderPollTimer) clearInterval(renderPollTimer);
      renderPollTimer = setInterval(async () => {
        try {
          const stRes = await fetch(`/api/v1/tools/montage/render/${job.render_id}`);
          const st = await stRes.json();
          if (status) status.textContent = `Rendering ${comp.width}×${comp.height} (${comp.fps} FPS): ${st.progress || 0}%`;
          if (st.status === "completed") {
            clearInterval(renderPollTimer);
            if (btn) btn.disabled = false;
            const mb = ((st.size_bytes || 0) / (1024 * 1024)).toFixed(2);
            const dlName = st.download_name || (window.EA_CLEAN_DL ? window.EA_CLEAN_DL(primaryTitle, "(Montage)", "mp4") : "Cinema Montage.mp4");
            if (status) status.textContent = `✓ Exported real ${comp.width}×${comp.height} @ ${comp.fps} FPS MP4 (${mb} MB)`;
            if (window.EA_PIPELINE && window.EA_PIPELINE.publish) {
              window.EA_PIPELINE.publish({ url: st.output_url, kind: "video", label: dlName });
            }
            if (outBox) {
              outBox.innerHTML = `
                <div class="mtg-subcard" style="flex-direction:row; gap:14px; align-items:center; flex-wrap:wrap; margin-top:6px;">
                  <video src="${esc(st.output_url)}" controls playsinline style="max-height:230px; border-radius:14px; background:#000;"></video>
                  <div style="display:flex; flex-direction:column; gap:8px;">
                    <strong style="font-size:.82rem;">✓ Your Cinema Montage Video Is Ready!</strong>
                    <a class="btn-cobalt btn-sm" href="${esc(st.output_url)}" download="${esc(dlName)}">↓ Download ${esc(dlName)}</a>
                    <span class="mono text-muted" style="font-size:.7rem;">${comp.width}×${comp.height} · ${comp.fps} FPS · H.264 + AAC · ${mb} MB</span>
                  </div>
                </div>`;
            }
          } else if (st.status === "failed") {
            clearInterval(renderPollTimer);
            if (btn) btn.disabled = false;
            if (status) status.textContent = `✗ Export failed: ${st.error}`;
          }
        } catch (_) {
          clearInterval(renderPollTimer);
          if (btn) btn.disabled = false;
        }
      }, 550);
    } catch (err) {
      if (btn) btn.disabled = false;
      if (status) status.textContent = `✗ ${err.message}`;
    }
  }

  function renderUI() {
    if (!hostEl) return;
    const isLand = comp.width > comp.height;
    const isSq = comp.width === comp.height;
    const cw = isLand ? 560 : isSq ? 380 : 297;
    const ch = isLand ? 315 : isSq ? 380 : 528;

    hostEl.innerHTML = `
      <style>
        .mtg-shell{display:flex;flex-direction:column;gap:14px;}
        .mtg-presets{display:flex;gap:8px;overflow-x:auto;padding:4px 2px 8px;}
        .mtg-preset-btn{flex:0 0 auto;padding:8px 13px;border-radius:14px;font-size:.72rem;font-weight:700;cursor:pointer;border:none;}
        .mtg-toolbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between;}
        .mtg-grid{display:grid;grid-template-columns:1fr 370px;gap:14px;align-items:start;}
        @media(max-width:1020px){.mtg-grid{grid-template-columns:1fr;}}
        .mtg-preview-card{display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px;border-radius:22px;background:#D8D7D2;box-shadow:inset 0 6px 12px rgba(89,84,74,.45),0 1.5px 0 #fff;}
        .mtg-canvas-wrap{border-radius:14px;overflow:hidden;box-shadow:0 16px 32px rgba(0,0,0,.35);background:#000;}
        .mtg-inspector{padding:14px;border-radius:22px;background:#EAE9E4;box-shadow:inset 0 2px 0 rgba(255,255,255,.95),0 4px 0 #C3C1B9,8px 18px 24px rgba(65,60,51,.28);}
        .mtg-tabs{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px;}
        .mtg-tab{padding:5px 9px;border-radius:10px;font-size:.66rem;font-weight:800;border:none;cursor:pointer;background:#DCDAD4;color:#222326;}
        .mtg-tab.active{background:#FD7979;color:#fff;}
        .mtg-insp-group{display:flex;flex-direction:column;gap:9px;max-height:470px;overflow-y:auto;padding-right:3px;}
        .mtg-field{display:flex;flex-direction:column;gap:4px;font-size:.67rem;}
        .mtg-row-2{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
        .mtg-subcard{padding:9px;border-radius:13px;background:#E2E0DA;box-shadow:inset 0 1px 0 rgba(255,255,255,.8),0 2px 5px rgba(0,0,0,.06);display:flex;flex-direction:column;gap:6px;}
        .mtg-media-item,.mtg-layer-row{display:flex;align-items:center;gap:6px;padding:7px 9px;border-radius:11px;background:#F3F2EE;cursor:pointer;box-shadow:0 2px 4px rgba(0,0,0,.05);}
        .mtg-layer-row.active{box-shadow:inset 0 0 0 2px #FD7979;background:#FFF3F3;}
        .mtg-tl-wrap{padding:12px;border-radius:20px;background:#D8D7D2;box-shadow:inset 0 5px 10px rgba(89,84,74,.45),0 1.5px 0 #fff;overflow-x:auto;}
        .mtg-tracks{position:relative;display:flex;flex-direction:column;gap:5px;min-height:110px;padding-bottom:6px;user-select:none;}
        .mtg-ruler{position:relative;height:22px;border-radius:7px;background:rgba(0,0,0,.08);cursor:ew-resize;margin-bottom:2px;overflow:hidden;}
        .mtg-ruler-tick{position:absolute;top:0;bottom:0;border-left:1px solid rgba(0,0,0,.18);font-size:.58rem;font-family:monospace;padding-left:3px;line-height:22px;color:#444;pointer-events:none;}
        .mtg-ruler-tick.major{border-left-color:rgba(0,0,0,.38);font-weight:700;}
        .mtg-beat-mark{position:absolute;bottom:0;height:9px;width:2px;background:#FD7979;pointer-events:none;}
        .mtg-playhead{position:absolute;top:0;bottom:0;width:2px;background:#FD7979;z-index:8;pointer-events:none;}
        .mtg-playhead::before{content:"";position:absolute;top:0;left:-5px;width:12px;height:10px;background:#FD7979;border-radius:3px;}
        .mtg-track-row{position:relative;height:28px;border-radius:8px;background:rgba(0,0,0,.06);}
        .mtg-clip-bar{position:absolute;top:2px;bottom:2px;border-radius:7px;padding:0 10px;display:flex;align-items:center;font-size:.67rem;font-weight:700;color:#fff;cursor:grab;overflow:hidden;white-space:nowrap;}
        .mtg-clip-bar.is-hidden{opacity:.38;}
        .mtg-clip-lbl{overflow:hidden;text-overflow:ellipsis;pointer-events:none;}
        .mtg-trim-h{position:absolute;top:0;bottom:0;width:7px;background:rgba(255,255,255,.32);cursor:ew-resize;}
        .mtg-trim-h.left{left:0;border-radius:7px 0 0 7px;}
        .mtg-trim-h.right{right:0;border-radius:0 7px 7px 0;}
        .mtg-clip-bar.t-vid{background:linear-gradient(90deg,#475569,#334155);}
        .mtg-clip-bar.t-mask{background:linear-gradient(90deg,#FD7979,#E05656);}
        .mtg-clip-bar.t-text{background:linear-gradient(90deg,#059669,#047857);}
        .mtg-clip-bar.t-split{background:linear-gradient(90deg,#D97706,#B45309);}
        .mtg-clip-bar.t-shape{background:linear-gradient(90deg,#64748B,#475569);}
        .mtg-clip-bar.active{box-shadow:0 0 0 2px #fff,0 0 0 4px #FD7979;z-index:4;}
      </style>
      <div class="mtg-shell">
        <div class="mtg-presets">
          ${PRESETS.map((p) => `<button type="button" class="btn-soft mtg-preset-btn" data-mtg-preset="${p.id}" title="${esc(p.desc)}">${esc(p.name)}</button>`).join("")}
        </div>
        <div class="mtg-toolbar">
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <select id="mtg-aspect" class="tk-select" style="width:auto;">
              <option value="9:16" ${comp.width === 1080 && comp.height === 1920 ? "selected" : ""}>9:16 Vertical (1080×1920)</option>
              <option value="16:9" ${comp.width === 1920 && comp.height === 1080 ? "selected" : ""}>16:9 Cinema (1920×1080)</option>
              <option value="1:1" ${comp.width === 1080 && comp.height === 1080 ? "selected" : ""}>1:1 Square (1080×1080)</option>
            </select>
            <select id="mtg-fps" class="tk-select" style="width:auto;">
              <option value="24" ${Number(comp.fps) === 24 ? "selected" : ""}>24 FPS (Film)</option>
              <option value="30" ${Number(comp.fps) === 30 ? "selected" : ""}>30 FPS</option>
              <option value="60" ${Number(comp.fps) === 60 ? "selected" : ""}>60 FPS (Smooth)</option>
            </select>
            <label class="mono" style="font-size:.7rem; display:flex; align-items:center; gap:5px;">DUR <input type="number" id="mtg-dur" min="1" max="90" step="0.5" value="${comp.duration_sec}" class="tk-input" style="width:64px;" />s</label>
            <label class="mono" style="font-size:.7rem; display:flex; align-items:center; gap:4px;" title="Canvas Background">BG <input type="color" id="mtg-bg-col" value="${esc(comp.background || "#0A0A0D")}" style="width:28px;height:26px;border:none;background:none;cursor:pointer;" /></label>
            <button type="button" class="btn-soft btn-xs" id="mtg-undo" ${historyUndo.length ? "" : "disabled"}>↶ Undo</button>
            <button type="button" class="btn-soft btn-xs" id="mtg-redo" ${historyRedo.length ? "" : "disabled"}>↷ Redo</button>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <button type="button" class="btn-cobalt btn-sm" id="mtg-export-btn">Export 1080p MP4</button>
          </div>
        </div>
        <div class="mono" id="mtg-export-status" style="font-size:.72rem; color:#FD7979; font-weight:700;"></div>
        <div id="mtg-export-output"></div>

        <div class="mtg-grid">
          <div class="mtg-preview-card">
            <div class="mtg-canvas-wrap">
              <canvas id="mtg-canvas" width="${cw}" height="${ch}"></canvas>
            </div>
            <div style="display:flex; gap:10px; align-items:center; width:100%; max-width:540px;">
              <button type="button" class="btn-cobalt btn-sm" id="mtg-play-btn">${playing ? "❚❚ Pause" : "▶ Play"}</button>
              <input type="range" id="mtg-scrub" min="0" max="${comp.duration_sec}" step="0.01" value="${currentTime}" style="flex:1;" />
              <span class="mono" id="mtg-tc" style="font-size:.72rem; min-width:104px; text-align:right;">${currentTime.toFixed(2)}s / ${Number(comp.duration_sec).toFixed(2)}s</span>
            </div>
          </div>

          <div class="mtg-inspector">
            <div class="mtg-tabs mono">
              ${[
                ["media", "Media"],
                ["layers", "Layers"],
                ["text", "Text/Mask"],
                ["masks", "Masks"],
                ["transition", "Transitions"],
                ["split", "Split-Screen"],
              ]
                .map(([k, lbl]) => `<button type="button" class="mtg-tab ${activeTab === k ? "active" : ""}" data-mtg-tab="${k}">${lbl}</button>`)
                .join("")}
            </div>
            <div id="mtg-inspector-body"></div>
          </div>
        </div>

        <div class="mtg-tl-wrap">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; flex-wrap:wrap; gap:8px;">
            <span class="mono" style="font-size:.67rem; font-weight:800;">INTERACTIVE TIMELINE — DRAG CLIPS TO MOVE · DRAG EDGES TO TRIM · CLICK RULER TO SCRUB</span>
            <label class="mono" style="font-size:.66rem; display:flex; align-items:center; gap:6px;">ZOOM <input type="range" id="mtg-tl-zoom" min="1" max="4" step="0.1" value="${tlZoom}" /></label>
          </div>
          <div class="mtg-tracks" id="mtg-tracks"></div>
        </div>
      </div>`;

    hostEl.querySelectorAll("[data-mtg-preset]").forEach((b) => {
      b.addEventListener("click", () => {
        const pr = PRESETS.find((x) => x.id === b.dataset.mtgPreset);
        if (!pr) return;
        pushUndo();
        const prevAspectW = comp.width, prevAspectH = comp.height, prevFps = comp.fps;
        comp = pr.build(getMediaIds());
        comp.width = prevAspectW;
        comp.height = prevAspectH;
        comp.fps = prevFps;
        selectedLayerId = comp.layers[1]?.id || comp.layers[0]?.id || "";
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
    hostEl.querySelector("#mtg-bg-col")?.addEventListener("input", (e) => { comp.background = e.target.value; drawPreview(); });
    hostEl.querySelector("#mtg-undo")?.addEventListener("click", undo);
    hostEl.querySelector("#mtg-redo")?.addEventListener("click", redo);
    hostEl.querySelector("#mtg-play-btn")?.addEventListener("click", () => togglePlay());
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

  // Keyboard shortcuts when Cinema Montage Studio is visible
  window.addEventListener("keydown", (ev) => {
    if (!hostEl || !hostEl.offsetParent) return;
    const tag = (ev.target?.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (ev.code === "Space") {
      ev.preventDefault();
      togglePlay();
    } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z" && !ev.shiftKey) {
      ev.preventDefault();
      undo();
    } else if ((ev.ctrlKey || ev.metaKey) && (ev.key.toLowerCase() === "y" || (ev.shiftKey && ev.key.toLowerCase() === "z"))) {
      ev.preventDefault();
      redo();
    }
  });

  async function syncMediaFromServer() {
    try {
      const res = await fetch("/api/v1/tools/montage/media");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.items) && data.items.length) {
        mediaLibrary = data.items;
        autoPopulateEmptySlots();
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
    setComposition: (c) => { pushUndo(); comp = c; selectedLayerId = comp.layers?.[0]?.id || ""; renderUI(); },
    presets: PRESETS,
    transitions: TRANSITION_TYPES,
    masks: MASK_TYPES,
  };
})();
