/**
 * EDITION ANKIT — Premium Glassmorphism Subtle Tilt & Light Reflection Engine
 *  - Cards tilt gently towards the mouse (maximum 4 degrees).
 *  - Soft moving light reflection sheen follows the cursor across frosted glass.
 *  - Strictly mouse/hover devices only; respects prefers-reduced-motion: reduce.
 */
(function () {
  "use strict";

  const mq = window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)");
  if (!mq.matches) return;

  const SELECTOR = [
    "#home-worlds-experience .hero-hud-left",
    "#home-worlds-experience .hero-hud-right",
    "#home-worlds-experience .split-world-card",
    "#home-worlds-experience .live-nle-deck",
    "#home-worlds-experience .unlock-tool-card",
  ].join(", ");

  let activeCard = null;

  function resetCard(card) {
    if (!card) return;
    card.style.removeProperty("--grx");
    card.style.removeProperty("--gry");
    card.style.removeProperty("--gmx");
    card.style.removeProperty("--gmy");
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch") return;
      const target = e.target && e.target.closest ? e.target.closest(SELECTOR) : null;
      if (activeCard && activeCard !== target) resetCard(activeCard);
      activeCard = target;
      if (!target) return;

      const r = target.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));

      // Max 4 degrees tilt towards mouse
      const ry = Math.max(-4, Math.min(4, (x - 0.5) * 8));
      const rx = Math.max(-4, Math.min(4, (0.5 - y) * 8));
      target.style.setProperty("--gry", `${ry.toFixed(2)}deg`);
      target.style.setProperty("--grx", `${rx.toFixed(2)}deg`);
      target.style.setProperty("--gmx", `${(x * 100).toFixed(1)}%`);
      target.style.setProperty("--gmy", `${(y * 100).toFixed(1)}%`);
    },
    { passive: true }
  );

  window.addEventListener("pointerleave", () => {
    resetCard(activeCard);
    activeCard = null;
  });
})();
