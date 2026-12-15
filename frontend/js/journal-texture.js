/**
 * EDITION ANKIT — Vintage Field Journal Procedural Paper Texture & 3D Depth Engine.
 *  - Generates random paper grain, soft blotches, fibres & ink specks fresh on every page load
 *    on an offscreen canvas (baked to PNG dataURL so scrolling stays silky 60fps!).
 *  - Generates fine print speckle overlay with mix-blend-mode: screen.
 *  - Gently tilts the main Hero folder & shifts card edge shine towards the mouse
 *    (strictly on mouse devices, respecting prefers-reduced-motion).
 */
(function () {
  "use strict";

  // 1. Procedural Random Paper Grain, Soft Blotches, Fibres & Specks (Multiply Layer)
  function buildPaperTexture() {
    let el = document.getElementById("journal-paper-overlay");
    if (!el) {
      el = document.createElement("div");
      el.id = "journal-paper-overlay";
      el.setAttribute("aria-hidden", "true");
      document.body.appendChild(el);
    }

    const size = 512;
    const cv = document.createElement("canvas");
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext("2d");

    // Base warm off-white so multiply keeps paper crisp
    ctx.fillStyle = "#FBF8F3";
    ctx.fillRect(0, 0, size, size);

    // Soft aged blotches (randomized every load)
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 45 + Math.random() * 115;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const tone = i % 2 === 0 ? "214, 196, 172" : "195, 205, 185";
      g.addColorStop(0, `rgba(${tone}, ${(0.07 + Math.random() * 0.08).toFixed(3)})`);
      g.addColorStop(1, `rgba(${tone}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine organic pixel grain
    const imgData = ctx.getImageData(0, 0, size, size);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 18;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(imgData, 0, 0);

    // Curved paper fibres
    ctx.lineCap = "round";
    for (let i = 0; i < 95; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 8 + Math.random() * 24;
      const ang = Math.random() * Math.PI * 2;
      const cpx = x + Math.cos(ang + 0.5) * (len * 0.5);
      const cpy = y + Math.sin(ang + 0.5) * (len * 0.5);
      const ex = x + Math.cos(ang) * len;
      const ey = y + Math.sin(ang) * len;
      ctx.strokeStyle = i % 3 === 0 ? "rgba(109,138,108,0.16)" : "rgba(110,92,72,0.14)";
      ctx.lineWidth = 0.5 + Math.random() * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(cpx, cpy, ex, ey);
      ctx.stroke();
    }

    // Tiny botanical & ink flecks
    for (let i = 0; i < 160; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 0.4 + Math.random() * 1.1;
      ctx.fillStyle = `rgba(34, 35, 36, ${(0.08 + Math.random() * 0.16).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    el.style.backgroundImage = `url(${cv.toDataURL("image/png")})`;
  }

  // 2. Fine Print Speckle Overlay (Screen Layer over dark inks)
  function buildSpeckleTexture() {
    let el = document.getElementById("journal-speckle-overlay");
    if (!el) {
      el = document.createElement("div");
      el.id = "journal-speckle-overlay";
      el.setAttribute("aria-hidden", "true");
      document.body.appendChild(el);
    }
    const size = 320;
    const cv = document.createElement("canvas");
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, size, size);

    for (let i = 0; i < 420; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 0.4 + Math.random() * 0.9;
      ctx.fillStyle = `rgba(248, 240, 229, ${(0.05 + Math.random() * 0.12).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    el.style.backgroundImage = `url(${cv.toDataURL("image/png")})`;
  }

  // 3. Gentle Mouse-Driven 3D Page Tilt & Edge Shine (Mouse devices only)
  function initTiltAndShine() {
    const mq = window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)");
    if (!mq.matches) return;
    const rootStyle = document.documentElement.style;
    let ticking = false;
    let lx = 0.5, ly = 0.3;

    function flush() {
      ticking = false;
      const ry = (lx - 0.5) * 4.4;
      const rx = (0.5 - ly) * 3.8;
      rootStyle.setProperty("--j-ry", `${ry.toFixed(2)}deg`);
      rootStyle.setProperty("--j-rx", `${rx.toFixed(2)}deg`);
      rootStyle.setProperty("--j-mx", `${(lx * 100).toFixed(1)}%`);
      rootStyle.setProperty("--j-my", `${(ly * 100).toFixed(1)}%`);
    }

    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "touch") return;
        lx = Math.max(0, Math.min(1, e.clientX / Math.max(1, window.innerWidth)));
        ly = Math.max(0, Math.min(1, e.clientY / Math.max(1, window.innerHeight)));
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(flush);
        }
      },
      { passive: true }
    );
  }

  function boot() {
    buildPaperTexture();
    buildSpeckleTexture();
    initTiltAndShine();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
