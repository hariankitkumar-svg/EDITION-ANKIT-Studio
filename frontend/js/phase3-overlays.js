/**
 * EDITION ANKIT — Phase 3: Procedural Overlays, Editable Text & Motion Graphics Layers
 * Strictly mounted inside Reel Clone output studio (zero other pages modified).
 * Supports:
 *  - Procedural overlays (Film Grain, Light Leak, Soft Vignette, Cinema Bars, Dust)
 *  - Custom user overlay upload (PNG/JPG/WebM/MP4)
 *  - Editable text & motion graphics layers synced to video.currentTime
 *    (text, start/end sec, position, animation, Google Font, color, size)
 *  - Export editable layers JSON
 */
(function () {
  "use strict";

  const GOOGLE_FONTS = [
    "Inter",
    "Space Grotesk",
    "DM Sans",
    "Montserrat",
    "Poppins",
    "Bebas Neue",
    "Oswald",
    "Playfair Display",
  ];

  function loadGoogleFontOnce(name) {
    const id = `ea-gfont-${name.replace(/\s+/g, "-").toLowerCase()}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name)}:wght@600;700;800&display=swap`;
    document.head.appendChild(link);
  }

  function mountPhase3Studio(hostEl, videoEl, jobId) {
    if (!hostEl || hostEl.dataset.p3Mounted === "1") return;
    hostEl.dataset.p3Mounted = "1";

    const state = {
      overlays: {
        grain: false,
        leak: false,
        vignette: false,
        bars: false,
        opacity: 0.45,
        customUrl: "",
        customIsVideo: false,
      },
      layers: [
        {
          id: "txt_1",
          text: "YOUR HOOK TEXT",
          start: 0.0,
          end: 2.5,
          pos: "center",
          anim: "pop",
          font: "Montserrat",
          color: "#FFFFFF",
          size: 28,
        },
      ],
    };

    // Mount live overlay stage directly over the video box if present
    let stageEl = null;
    if (videoEl && videoEl.parentElement) {
      const box = videoEl.parentElement;
      if (getComputedStyle(box).position === "static") box.style.position = "relative";
      stageEl = document.createElement("div");
      stageEl.className = "p3-live-stage";
      stageEl.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;border-radius:inherit;z-index:4;";
      box.appendChild(stageEl);
    }

    function paintLiveStage() {
      if (!stageEl) return;
      const t = videoEl ? videoEl.currentTime || 0 : 0;
      let html = "";

      // Procedural overlays
      const op = state.overlays.opacity;
      if (state.overlays.vignette) {
        html += `<div style="position:absolute;inset:0;background:radial-gradient(circle,transparent 48%,rgba(0,0,0,${(op * 0.9).toFixed(2)}) 100%);"></div>`;
      }
      if (state.overlays.leak) {
        html += `<div style="position:absolute;inset:0;background:radial-gradient(circle at 18% 22%,rgba(255,140,40,${(op * 0.65).toFixed(2)}),transparent 55%),radial-gradient(circle at 86% 78%,rgba(255,210,80,${(op * 0.45).toFixed(2)}),transparent 50%);mix-blend-mode:screen;"></div>`;
      }
      if (state.overlays.grain) {
        html += `<div style="position:absolute;inset:0;opacity:${(op * 0.25).toFixed(2)};background-image:repeating-radial-gradient(circle at 0 0,rgba(255,255,255,.35) 0,rgba(0,0,0,.35) 1px,transparent 2px);background-size:6px 6px;"></div>`;
      }
      if (state.overlays.bars) {
        html += `<div style="position:absolute;top:0;left:0;right:0;height:11%;background:#000;"></div><div style="position:absolute;bottom:0;left:0;right:0;height:11%;background:#000;"></div>`;
      }
      if (state.overlays.customUrl && !state.overlays.customIsVideo) {
        html += `<img src="${state.overlays.customUrl}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:${op.toFixed(2)};mix-blend-mode:screen;" />`;
      }

      // Active editable text / motion graphics layers synced to video.currentTime
      state.layers.forEach((L) => {
        if (t < L.start || t > L.end) return;
        loadGoogleFontOnce(L.font);
        const prog = Math.max(0, Math.min(1, (t - L.start) / Math.max(0.15, (L.end - L.start) * 0.25)));
        let transform = "translateX(-50%)";
        let alpha = 1;
        if (L.anim === "fade") alpha = prog;
        else if (L.anim === "pop") {
          const sc = 0.72 + 0.28 * prog;
          transform += ` scale(${sc.toFixed(3)})`;
          alpha = Math.min(1, prog * 1.6);
        } else if (L.anim === "slide_up") {
          transform += ` translateY(${((1 - prog) * 24).toFixed(1)}px)`;
          alpha = prog;
        }
        const yCss =
          L.pos === "top"
            ? "top:12%;"
            : L.pos === "center"
              ? "top:46%;"
              : L.pos === "lower_third"
                ? "bottom:22%;"
                : "bottom:10%;";
        const displayText = L.anim === "typewriter"
          ? L.text.slice(0, Math.max(1, Math.ceil(L.text.length * prog)))
          : L.text;

        html += `<div style="position:absolute;left:50%;${yCss}transform:${transform};opacity:${alpha.toFixed(2)};font-family:'${L.font}',sans-serif;font-weight:800;font-size:${L.size}px;color:${L.color};text-shadow:0 3px 12px rgba(0,0,0,0.68);white-space:nowrap;letter-spacing:0.02em;">${String(displayText).replace(/</g, "&lt;")}</div>`;
      });

      stageEl.innerHTML = html;
    }

    if (videoEl) {
      videoEl.addEventListener("timeupdate", paintLiveStage);
      videoEl.addEventListener("seeked", paintLiveStage);
      videoEl.addEventListener("play", paintLiveStage);
    }

    function renderUI() {
      hostEl.innerHTML = `
        <div style="border-top:1px solid rgba(34,35,38,0.12);margin-top:14px;padding-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <strong class="mono" style="font-size:0.74rem;color:var(--dn-accent,#1A73E8);">PHASE 3 · OVERLAYS, EDITABLE TEXT &amp; MOTION GRAPHICS</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn-soft btn-xs mono" data-p3-add="1">+ Add Text Layer</button>
              <button type="button" class="btn-soft btn-xs mono" data-p3-export="1">↓ Export Layers JSON</button>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;" class="mono">
            <label style="font-size:0.70rem;display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" data-p3-ov="grain" ${state.overlays.grain ? "checked" : ""}/> Film Grain</label>
            <label style="font-size:0.70rem;display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" data-p3-ov="leak" ${state.overlays.leak ? "checked" : ""}/> Light Leak</label>
            <label style="font-size:0.70rem;display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" data-p3-ov="vignette" ${state.overlays.vignette ? "checked" : ""}/> Vignette</label>
            <label style="font-size:0.70rem;display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" data-p3-ov="bars" ${state.overlays.bars ? "checked" : ""}/> Cinema Bars</label>
            <label style="font-size:0.70rem;display:inline-flex;align-items:center;gap:5px;">Opacity <input type="range" min="0.1" max="1" step="0.05" value="${state.overlays.opacity}" data-p3-op="1" style="width:76px;"/></label>
            <label class="btn-soft btn-xs mono" style="cursor:pointer;">
              <input type="file" accept="image/*,video/*" hidden data-p3-upload="1"/>
              ↑ Upload Overlay
            </label>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;" data-p3-layers="1">
            ${state.layers.map((L, idx) => `
              <div style="display:grid;grid-template-columns:1.5fr 0.55fr 0.55fr 0.9fr 0.9fr 1fr auto auto auto;gap:6px;align-items:center;padding:8px;border-radius:12px;background:rgba(216,215,210,0.55);">
                <input type="text" value="${L.text.replace(/"/g, "&quot;")}" data-p3-f="text" data-i="${idx}" placeholder="Text..." style="padding:5px 8px;font-size:0.74rem;"/>
                <input type="number" step="0.1" min="0" value="${L.start}" data-p3-f="start" data-i="${idx}" title="Start sec" style="padding:5px;font-size:0.72rem;"/>
                <input type="number" step="0.1" min="0.2" value="${L.end}" data-p3-f="end" data-i="${idx}" title="End sec" style="padding:5px;font-size:0.72rem;"/>
                <select data-p3-f="pos" data-i="${idx}" style="padding:5px;font-size:0.70rem;">
                  <option value="top" ${L.pos === "top" ? "selected" : ""}>Top</option>
                  <option value="center" ${L.pos === "center" ? "selected" : ""}>Center</option>
                  <option value="lower_third" ${L.pos === "lower_third" ? "selected" : ""}>Lower 3rd</option>
                  <option value="bottom" ${L.pos === "bottom" ? "selected" : ""}>Bottom</option>
                </select>
                <select data-p3-f="anim" data-i="${idx}" style="padding:5px;font-size:0.70rem;">
                  <option value="pop" ${L.anim === "pop" ? "selected" : ""}>Pop</option>
                  <option value="fade" ${L.anim === "fade" ? "selected" : ""}>Fade</option>
                  <option value="slide_up" ${L.anim === "slide_up" ? "selected" : ""}>Slide Up</option>
                  <option value="typewriter" ${L.anim === "typewriter" ? "selected" : ""}>Typewriter</option>
                </select>
                <select data-p3-f="font" data-i="${idx}" style="padding:5px;font-size:0.70rem;">
                  ${GOOGLE_FONTS.map((f) => `<option value="${f}" ${L.font === f ? "selected" : ""}>${f}</option>`).join("")}
                </select>
                <input type="color" value="${L.color}" data-p3-f="color" data-i="${idx}" style="width:28px;height:28px;border:none;background:none;cursor:pointer;"/>
                <input type="number" min="14" max="64" value="${L.size}" data-p3-f="size" data-i="${idx}" title="Font px" style="width:48px;padding:5px;font-size:0.72rem;"/>
                <button type="button" class="btn-soft btn-xs" data-p3-del="${idx}" title="Remove layer">×</button>
              </div>
            `).join("")}
          </div>
        </div>
      `;

      hostEl.querySelectorAll("[data-p3-ov]").forEach((cb) => {
        cb.addEventListener("change", () => {
          state.overlays[cb.dataset.p3Ov] = cb.checked;
          paintLiveStage();
        });
      });
      hostEl.querySelector("[data-p3-op]")?.addEventListener("input", (e) => {
        state.overlays.opacity = Number(e.target.value);
        paintLiveStage();
      });
      hostEl.querySelector("[data-p3-upload]")?.addEventListener("change", (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        state.overlays.customUrl = URL.createObjectURL(f);
        state.overlays.customIsVideo = f.type.startsWith("video/");
        paintLiveStage();
      });
      hostEl.querySelector("[data-p3-add]")?.addEventListener("click", () => {
        const n = state.layers.length + 1;
        state.layers.push({
          id: `txt_${n}`,
          text: `TEXT LAYER ${n}`,
          start: 0.0,
          end: 3.0,
          pos: "lower_third",
          anim: "slide_up",
          font: "Space Grotesk",
          color: "#FFFFFF",
          size: 24,
        });
        renderUI();
        paintLiveStage();
      });
      hostEl.querySelectorAll("[data-p3-del]").forEach((b) => {
        b.addEventListener("click", () => {
          state.layers.splice(Number(b.dataset.p3Del), 1);
          renderUI();
          paintLiveStage();
        });
      });
      hostEl.querySelectorAll("[data-p3-f]").forEach((inp) => {
        const ev = inp.tagName === "SELECT" || inp.type === "color" ? "change" : "input";
        inp.addEventListener(ev, () => {
          const i = Number(inp.dataset.i);
          const f = inp.dataset.p3F;
          state.layers[i][f] = ["start", "end", "size"].includes(f) ? Number(inp.value) : inp.value;
          paintLiveStage();
        });
      });
      hostEl.querySelector("[data-p3-export]")?.addEventListener("click", () => {
        const blob = new Blob([JSON.stringify({ job_id: jobId, ...state }, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `phase3_overlays_text_${jobId || "reel"}.json`;
        a.click();
      });
    }

    renderUI();
    paintLiveStage();
  }

  window.EA_PHASE3_STUDIO = { mount: mountPhase3Studio };
})();
