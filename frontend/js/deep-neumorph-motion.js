/**
 * EDITION ANKIT — Deep Soft 3D Neumorphism Light Direction Tracker
 * Subtle shadow offset tracking strictly on hover-capable mouse devices;
 * respects prefers-reduced-motion: reduce.
 */
(function () {
  "use strict";

  const mq = window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)");
  if (!mq.matches) return;

  const rootStyle = document.documentElement.style;
  let ticking = false;
  let nx = 12;
  let ny = 30;

  function flush() {
    ticking = false;
    rootStyle.setProperty("--dn-x", `${nx.toFixed(1)}px`);
    rootStyle.setProperty("--dn-y", `${ny.toFixed(1)}px`);
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch") return;
      const rx = 0.5 - e.clientX / Math.max(1, window.innerWidth);
      const ry = 0.5 - e.clientY / Math.max(1, window.innerHeight);
      nx = 12 + rx * 14;
      ny = 30 + ry * 12;
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(flush);
      }
    },
    { passive: true }
  );
})();
