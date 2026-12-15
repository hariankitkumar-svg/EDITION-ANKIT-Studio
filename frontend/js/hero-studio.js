/**
 * EDITION ANKIT — Clean UX Interactions:
 *  1. Replaces the Hero Camera Lens with an interactive Raw <-> Cinema Grade Before/After Card
 *  2. Fixes Top Navbar horizontal sliding with ‹ / › arrows + mouse-wheel scroll
 */
(function () {
  "use strict";

  // 1. Replace Camera Lens with Interactive Before/After Studio Frame Card
  function mountBeforeAfterCard() {
    const orb = document.getElementById("hero-centerpiece-orb");
    if (!orb || orb.dataset.baMounted === "1") return;
    orb.dataset.baMounted = "1";

    orb.removeAttribute("title");
    orb.innerHTML = `
      <div class="ba-studio-card" aria-label="Interactive Before and After Color Grade Preview">
        <div class="ba-top-bar">
          <span class="ba-live-dot">LIVE GRADE PREVIEW</span>
          <span>DRAG SLIDER ↔</span>
        </div>
        <div class="ba-viewport" id="hero-ba-viewport" style="--ba-split:52%;">
          <div class="ba-layer ba-raw">
            <span class="ba-frame-tag">RAW LOG</span>
          </div>
          <div class="ba-layer ba-graded">
            <span class="ba-frame-tag">CINEMA GRADE</span>
          </div>
          <div class="ba-divider" aria-hidden="true">
            <span class="ba-handle">↔</span>
          </div>
        </div>
        <div class="ba-timeline-mini" aria-hidden="true">
          <span class="ba-clip" style="flex:1.4;background:#4F46E5;"></span>
          <span class="ba-clip" style="flex:1.1;background:#3B82F6;"></span>
          <span class="ba-clip" style="flex:1.8;background:#8B5CF6;"></span>
          <span class="ba-clip" style="flex:0.9;background:#0EA5E9;"></span>
        </div>
      </div>
    `;

    const vp = document.getElementById("hero-ba-viewport");
    if (!vp) return;
    let dragging = false;

    function updateSplit(clientX) {
      const r = vp.getBoundingClientRect();
      if (!r.width) return;
      const pct = Math.max(8, Math.min(92, ((clientX - r.left) / r.width) * 100));
      vp.style.setProperty("--ba-split", `${pct.toFixed(1)}%`);
    }

    vp.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      dragging = true;
      vp.setPointerCapture?.(e.pointerId);
      updateSplit(e.clientX);
    });
    vp.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      e.stopPropagation();
      updateSplit(e.clientX);
    });
    vp.addEventListener("pointerup", () => { dragging = false; });
    vp.addEventListener("pointercancel", () => { dragging = false; });
    // Prevent clicking the card from triggering old orb world-spin click handler
    orb.addEventListener("click", (e) => e.stopPropagation(), true);
  }

  // 2. Fix Top Navbar Horizontal Sliding (smooth arrows + mouse-wheel support)
  function enhanceNavbarSliding() {
    const links = document.querySelector(".world-navbar .wnav-links");
    if (!links || links.parentElement.classList.contains("wnav-scroll-shell")) return;

    const shell = document.createElement("div");
    shell.className = "wnav-scroll-shell";
    links.parentNode.insertBefore(shell, links);

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "wnav-slide-btn";
    prevBtn.setAttribute("aria-label", "Slide navigation left");
    prevBtn.textContent = "‹";

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "wnav-slide-btn";
    nextBtn.setAttribute("aria-label", "Slide navigation right");
    nextBtn.textContent = "›";

    shell.appendChild(prevBtn);
    shell.appendChild(links);
    shell.appendChild(nextBtn);

    prevBtn.addEventListener("click", () => {
      links.scrollBy({ left: -180, behavior: "smooth" });
    });
    nextBtn.addEventListener("click", () => {
      links.scrollBy({ left: 180, behavior: "smooth" });
    });

    // Convert vertical mouse-wheel over navbar into smooth horizontal slide
    links.addEventListener(
      "wheel",
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && links.scrollWidth > links.clientWidth + 2) {
          e.preventDefault();
          links.scrollLeft += e.deltaY;
        }
      },
      { passive: false }
    );

    function syncArrows() {
      const canScroll = links.scrollWidth > links.clientWidth + 4;
      prevBtn.style.display = canScroll ? "grid" : "none";
      nextBtn.style.display = canScroll ? "grid" : "none";
    }
    window.addEventListener("resize", syncArrows, { passive: true });
    setTimeout(syncArrows, 120);
    setTimeout(syncArrows, 600);
  }

  function boot() {
    mountBeforeAfterCard();
    enhanceNavbarSliding();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
