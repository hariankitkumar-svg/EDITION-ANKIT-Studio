/**
 * EDITION ANKIT — Soft 3D (Neumorphic) Light & Card Tilt Motion Engine
 * Exact interaction model from design-reference/UI-2.html:
 *  - Dynamic shadow light direction (--x, --y) follows cursor on mouse devices.
 *  - Raised Level 1 cards tilt towards the cursor (max 5 deg) with a soft radial glare behind text.
 *  - Strictly disabled on touch/coarse devices and when prefers-reduced-motion: reduce is active.
 */
(function () {
  "use strict";

  const mq = window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)");
  if (!mq.matches) return;

  const rootStyle = document.documentElement.style;
  const TILT_SELECTOR = [
    ".split-world-card",
    ".live-nle-deck",
    ".hero-hud-left",
    ".hero-hud-right",
    ".eu-tool-card",
    ".unlock-tool-card",
    ".tool-unlock-card",
    ".s3d-card",
  ].join(", ");

  // 1. Subtle global light-source shift as mouse moves across viewport
  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch") return;
      const nx = 4 + (0.5 - e.clientX / Math.max(1, window.innerWidth)) * 18;
      const ny = 6 + (0.5 - e.clientY / Math.max(1, window.innerHeight)) * 18;
      rootStyle.setProperty("--x", `${nx.toFixed(1)}px`);
      rootStyle.setProperty("--y", `${ny.toFixed(1)}px`);
    },
    { passive: true }
  );

  // 2. Card tilt (max 5 deg) + soft glare (--mx, --my) using clean delegation
  let activeCard = null;

  function resetCard(card) {
    if (!card) return;
    card.style.removeProperty("--rx");
    card.style.removeProperty("--ry");
    card.style.removeProperty("--mx");
    card.style.removeProperty("--my");
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch") return;
      const target = e.target && e.target.closest ? e.target.closest(TILT_SELECTOR) : null;
      if (activeCard && activeCard !== target) {
        resetCard(activeCard);
      }
      activeCard = target;
      if (!target) return;

      const r = target.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));

      // Max 5 degrees tilt towards the mouse
      const ry = Math.max(-5, Math.min(5, (x - 0.5) * 10));
      const rx = Math.max(-5, Math.min(5, (0.5 - y) * 10));
      target.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
      target.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      target.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      target.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    },
    { passive: true }
  );

  window.addEventListener("pointerleave", () => {
    resetCard(activeCard);
    activeCard = null;
  });
})();
