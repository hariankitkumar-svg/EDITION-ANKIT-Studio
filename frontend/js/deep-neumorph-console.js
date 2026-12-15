/**
 * EDITION ANKIT — Tactile 3D Studio Jog-Wheel Console (Replaces Hero Camera Lens)
 * Physical Deep Soft 3D editing controller with:
 *  - Recessed circular track & glossy blue arc gauge
 *  - Raised rotary jog dial with spherical 3D ball finger-dimple
 *  - Live pulsing studio EQ bars & active world readout
 *  - Clicking rotates smoothly to the next Studio World!
 */
(function () {
  "use strict";

  function mountJogConsole() {
    const orb = document.getElementById("hero-centerpiece-orb");
    if (!orb || orb.dataset.jogMounted === "1") return;
    orb.dataset.jogMounted = "1";
    orb.classList.add("dn-console-orb");
    orb.setAttribute("title", "Click dial to spin to the next Studio World");

    orb.innerHTML = `
      <div class="dn-jog-well" aria-label="3D Studio Jog-Wheel Controller">
        <div class="dn-jog-arc" id="dn-jog-arc" aria-hidden="true"></div>
        <div class="dn-jog-dial" id="dn-jog-dial">
          <span class="dn-jog-dimple" aria-hidden="true"></span>
          <span class="dn-jog-readout" id="dn-jog-readout">01 · READY</span>
          <div class="dn-jog-title" id="dn-jog-title">STUDIO</div>
          <div class="dn-jog-eq" aria-hidden="true">
            <i></i><i></i><i></i><i></i><i></i><i></i><i></i>
          </div>
          <span class="dn-jog-hint">TAP DIAL TO SWITCH →</span>
        </div>
      </div>
    `;

    // Sync readout cleanly with active hero world index & title
    const syncDial = () => {
      const idxEl = document.getElementById("hero-idx-big");
      const titleEl = document.getElementById("hero-giant-title");
      const readout = document.getElementById("dn-jog-readout");
      const dialTitle = document.getElementById("dn-jog-title");
      const arc = document.getElementById("dn-jog-arc");

      const numStr = (idxEl?.textContent || "01").trim();
      const idxNum = Math.max(1, parseInt(numStr, 10) || 1);
      if (readout) readout.textContent = `${String(idxNum).padStart(2, "0")} · 60 FPS`;
      if (dialTitle) {
        const raw = (titleEl?.textContent || "REEL CLONE").trim();
        dialTitle.textContent = raw.length > 10 ? raw.split(" ")[0] : raw;
      }
      if (arc) {
        arc.style.transform = `rotate(${(idxNum - 1) * 60}deg)`;
      }
    };

    const observer = new MutationObserver(syncDial);
    const titleEl = document.getElementById("hero-giant-title");
    const idxEl = document.getElementById("hero-idx-big");
    if (titleEl) observer.observe(titleEl, { childList: true, characterData: true, subtree: true });
    if (idxEl) observer.observe(idxEl, { childList: true, characterData: true, subtree: true });
    setTimeout(syncDial, 80);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountJogConsole, { once: true });
  } else {
    mountJogConsole();
  }
})();
