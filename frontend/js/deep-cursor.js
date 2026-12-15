/**
 * EDITION ANKIT — Creative Tactile 3D Precision Studio Cursor
 * Matches the Deep Soft 3D video-editing control panel identity:
 *  - Precision 3D blue orb center dot + spring-lagged viewfinder reticle ring
 *  - Morphs smoothly over buttons, cards, links & dial (hover feedback)
 *  - Tactile press compression pulse on click
 *  - Hides cleanly over text inputs, touch devices & respects prefers-reduced-motion
 */
(function () {
  "use strict";

  const mq = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  if (!mq.matches) return;

  const dot = document.createElement("div");
  dot.id = "ea-cursor-dot";
  dot.setAttribute("aria-hidden", "true");

  const ring = document.createElement("div");
  ring.id = "ea-cursor-ring";
  ring.setAttribute("aria-hidden", "true");
  ring.innerHTML = `<span class="cr-tick t"></span><span class="cr-tick r"></span><span class="cr-tick b"></span><span class="cr-tick l"></span>`;

  document.body.appendChild(ring);
  document.body.appendChild(dot);

  let tx = window.innerWidth / 2;
  let ty = window.innerHeight / 2;
  let rx = tx;
  let ry = ty;
  let visible = false;
  let rafId = null;

  const HOVER_SEL = "a, button, [role='button'], .unlock-tool-card, .split-world-card, .dn-console-orb, .hw-dot, .wnav-link, label.tk-dropzone, label.rr-v2-dropzone";
  const INPUT_SEL = "input, textarea, select, [contenteditable='true']";

  function render() {
    rx += (tx - rx) * 0.20;
    ry += (ty - ry) * 0.20;
    dot.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, -50%)`;
    ring.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0) translate(-50%, -50%)`;
    if (visible && (Math.abs(tx - rx) > 0.25 || Math.abs(ty - ry) > 0.25)) {
      rafId = requestAnimationFrame(render);
    } else {
      rafId = null;
    }
  }

  function kick() {
    if (rafId === null) rafId = requestAnimationFrame(render);
  }

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    tx = e.clientX;
    ty = e.clientY;
    if (!visible) {
      visible = true;
      dot.classList.add("on");
      ring.classList.add("on");
    }
    const target = e.target;
    const isInput = Boolean(target && target.closest && target.closest(INPUT_SEL));
    const isHover = !isInput && Boolean(target && target.closest && target.closest(HOVER_SEL));
    dot.classList.toggle("hide", isInput);
    ring.classList.toggle("hide", isInput);
    ring.classList.toggle("hover", isHover);
    dot.classList.toggle("hover", isHover);
    kick();
  }, { passive: true });

  window.addEventListener("pointerdown", () => {
    ring.classList.add("press");
    dot.classList.add("press");
  }, { passive: true });

  window.addEventListener("pointerup", () => {
    ring.classList.remove("press");
    dot.classList.remove("press");
  }, { passive: true });

  window.addEventListener("pointerleave", () => {
    visible = false;
    dot.classList.remove("on");
    ring.classList.remove("on");
  });
})();
