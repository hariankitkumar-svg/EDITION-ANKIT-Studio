/**
 * EDITION ANKIT — Homepage-Only Google Antigravity-Style Scattered Particle Field
 *
 * Strictly mounted ONLY inside #home-worlds-experience (the Homepage / Landing Page).
 * When the user navigates to ANY other page (Live Lab, Showcase, Workflows, All 25 Tools,
 * Reel Recreate, or any of the 24 other tool pages), the animation loop stops completely,
 * all event listeners are removed, and the canvas is cleared.
 *
 * Visual Behaviour:
 *  - Hundreds of tiny scattered dots + thin horizontal & diagonal dashes floating across
 *    the hero background (blue, indigo, purple + subtle cyan/slate accents).
 *  - Moving the mouse gently scatters/shifts nearby particles outward in an organic cloud,
 *    and spring physics smoothly return them to their home positions (NOT a cursor trail!).
 *  - Desktop: full interactive scattering. Tablet: reduced density. Mobile: subtle ambient
 *    drift (no mouse interaction). Respects prefers-reduced-motion: reduce.
 */
(function () {
  "use strict";

  const PALETTE = [
    [59, 130, 246],  // Blue (#3B82F6)
    [99, 102, 241],  // Indigo (#6366F1)
    [139, 92, 246],  // Purple (#8B5CF6)
    [56, 189, 248],  // Cyan accent (#38BDF8)
    [168, 85, 247],  // Violet (#A855F7)
    [199, 210, 254], // Soft Periwinkle (#C7D2FE)
  ];

  class HeroAntigravityField {
    constructor(hostEl) {
      this.host = hostEl;
      this.canvas = null;
      this.ctx = null;
      this.particles = [];
      this.rafId = null;
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.mounted = false;
      this.mouse = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };
      this.lastTime = 0;

      this.reducedMotionMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.coarseMQ = window.matchMedia("(pointer: coarse)");

      this._onResize = this._resizeAndSeed.bind(this);
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerLeave = () => {
        this.mouse.active = false;
        this.mouse.x = -9999;
        this.mouse.y = -9999;
      };
      this._onVisibility = () => {
        if (document.hidden) this._stopLoop();
        else if (this.mounted && !this.reducedMotionMQ.matches) this._startLoop();
      };
      this._onReducedChange = () => {
        if (this.reducedMotionMQ.matches) {
          this._stopLoop();
          this._drawStatic();
        } else if (this.mounted) {
          this._startLoop();
        }
      };
      this._tick = this._loop.bind(this);
    }

    mount() {
      if (this.mounted || !this.host) return;
      this.mounted = true;

      // Ensure canvas sits cleanly inside #home-worlds-experience hero background ONLY
      let canvas = this.host.querySelector("#hero-antigravity-canvas");
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.id = "hero-antigravity-canvas";
        canvas.setAttribute("aria-hidden", "true");
        this.host.insertBefore(canvas, this.host.firstChild);
      }
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: true });

      this._resizeAndSeed();

      window.addEventListener("resize", this._onResize, { passive: true });
      document.addEventListener("visibilitychange", this._onVisibility);
      if (this.reducedMotionMQ.addEventListener) {
        this.reducedMotionMQ.addEventListener("change", this._onReducedChange);
      }

      // Mouse scattering enabled strictly on non-touch desktop/pointer devices
      if (!this.coarseMQ.matches) {
        this.host.addEventListener("pointermove", this._onPointerMove, { passive: true });
        this.host.addEventListener("pointerleave", this._onPointerLeave, { passive: true });
      }

      if (this.reducedMotionMQ.matches) {
        this._drawStatic();
      } else {
        this._startLoop();
      }
    }

    unmount() {
      if (!this.mounted) return;
      this.mounted = false;
      this._stopLoop();

      window.removeEventListener("resize", this._onResize);
      document.removeEventListener("visibilitychange", this._onVisibility);
      if (this.reducedMotionMQ.removeEventListener) {
        this.reducedMotionMQ.removeEventListener("change", this._onReducedChange);
      }
      if (this.host) {
        this.host.removeEventListener("pointermove", this._onPointerMove);
        this.host.removeEventListener("pointerleave", this._onPointerLeave);
      }
      if (this.ctx) {
        this.ctx.clearRect(0, 0, this.width, this.height);
      }
      this.particles = [];
      this.mouse.active = false;
    }

    _resizeAndSeed() {
      if (!this.host || !this.canvas || !this.ctx) return;
      const rect = this.host.getBoundingClientRect();
      this.width = Math.max(320, Math.floor(rect.width || window.innerWidth));
      this.height = Math.max(520, Math.floor(rect.height || window.innerHeight));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Responsive particle density: full on desktop, reduced on tablet, light on mobile
      let targetCount = 260;
      if (this.width < 600) targetCount = 70;
      else if (this.width < 1024) targetCount = 150;

      // Stratified jittered grid so particles are naturally balanced (no clustering/holes)
      const aspect = this.width / Math.max(1, this.height);
      const cols = Math.max(6, Math.round(Math.sqrt(targetCount * aspect)));
      const rows = Math.max(5, Math.ceil(targetCount / cols));
      const cellW = this.width / cols;
      const cellH = this.height / rows;

      this.particles = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (this.particles.length >= targetCount) break;
          const hx = (c + 0.15 + Math.random() * 0.7) * cellW;
          const hy = (r + 0.15 + Math.random() * 0.7) * cellH;
          const color = PALETTE[(Math.random() * PALETTE.length) | 0];
          const roll = Math.random();
          // Mix of tiny dots, thin horizontal dashes, and thin diagonal dashes
          const kind = roll < 0.42 ? "dot" : roll < 0.74 ? "h_dash" : "d_dash";
          const baseRot =
            kind === "h_dash"
              ? (Math.random() - 0.5) * 0.18
              : kind === "d_dash"
                ? (Math.random() < 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.65)
                : 0;

          this.particles.push({
            hx,
            hy,
            x: hx,
            y: hy,
            vx: 0,
            vy: 0,
            size: kind === "dot" ? 0.9 + Math.random() * 1.45 : 3.2 + Math.random() * 5.2,
            thickness: 0.9 + Math.random() * 0.65,
            kind,
            baseRot,
            rot: baseRot,
            color,
            alpha: 0.22 + Math.random() * 0.42,
            phase: Math.random() * Math.PI * 2,
            driftSpeed: 0.45 + Math.random() * 0.65,
            driftAmp: 2.5 + Math.random() * 5.5,
          });
        }
      }
    }

    _handlePointerMove(e) {
      if (!this.mounted || !this.host || e.pointerType === "touch") return;
      const rect = this.host.getBoundingClientRect();
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      this.mouse.vx = this.mouse.active ? nx - this.mouse.x : 0;
      this.mouse.vy = this.mouse.active ? ny - this.mouse.y : 0;
      this.mouse.x = nx;
      this.mouse.y = ny;
      this.mouse.active = true;
    }

    _startLoop() {
      if (this.rafId === null && this.mounted) {
        this.lastTime = performance.now();
        this.rafId = requestAnimationFrame(this._tick);
      }
    }

    _stopLoop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _drawParticle(ctx, p, energy) {
      const [r, g, b] = p.color;
      const a = Math.min(0.88, p.alpha + energy * 0.4);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === "dot") {
        ctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, p.size + energy * 0.65, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.rotate(p.rot);
        const half = (p.size + energy * 2.2) * 0.5;
        ctx.strokeStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`;
        ctx.lineWidth = p.thickness + energy * 0.35;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-half, 0);
        ctx.lineTo(half, 0);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawStatic() {
      if (!this.ctx) return;
      this.ctx.clearRect(0, 0, this.width, this.height);
      for (let i = 0; i < this.particles.length; i++) {
        this._drawParticle(this.ctx, this.particles[i], 0);
      }
    }

    _loop(ts) {
      this.rafId = null;
      if (!this.mounted || !this.ctx) return;

      const t = ts * 0.001;
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      const interactRadius = this.width < 1024 ? 145 : 195;
      const isInteractive = !this.coarseMQ.matches && this.mouse.active;

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];

        // Gentle organic ambient floating around home coordinates
        const targetX = p.hx + Math.cos(t * p.driftSpeed + p.phase) * p.driftAmp;
        const targetY = p.hy + Math.sin(t * p.driftSpeed * 0.85 + p.phase) * p.driftAmp;

        // Smooth spring return back to home position
        p.vx += (targetX - p.x) * 0.032;
        p.vy += (targetY - p.y) * 0.032;

        let energy = 0;
        let targetRot = p.baseRot + Math.sin(t * 0.6 + p.phase) * 0.14;

        // Expanding & flowing scatter displacement around cursor
        if (isInteractive) {
          const dx = p.x - this.mouse.x;
          const dy = p.y - this.mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < interactRadius && dist > 0.5) {
            const norm = 1 - dist / interactRadius;
            const env = norm * norm;
            const nx = dx / dist;
            const ny = dy / dist;
            // Subtle radial outward push + gentle tangential swirl + soft wake
            p.vx += nx * env * 2.15 - ny * env * 0.45 + Math.max(-14, Math.min(14, this.mouse.vx)) * env * 0.035;
            p.vy += ny * env * 2.15 + nx * env * 0.45 + Math.max(-14, Math.min(14, this.mouse.vy)) * env * 0.035;
            energy = norm;
            if (p.kind !== "dot") {
              targetRot = Math.atan2(ny, nx);
            }
          }
        }

        // Smooth damping & integrate
        p.vx *= 0.86;
        p.vy *= 0.86;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += Math.sin(targetRot - p.rot) * 0.12;

        this._drawParticle(ctx, p, energy);
      }

      this.mouse.vx *= 0.78;
      this.mouse.vy *= 0.78;

      this.rafId = requestAnimationFrame(this._tick);
    }
  }

  let fieldInstance = null;

  function syncMountState() {
    const homePage = document.getElementById("home-worlds-experience");
    const heroStage = document.getElementById("hero-world-stage");
    if (!homePage || !heroStage) return;

    const isHomeActive = homePage.classList.contains("active-page");
    if (isHomeActive) {
      if (!fieldInstance) fieldInstance = new HeroAntigravityField(heroStage);
      fieldInstance.mount();
    } else if (fieldInstance) {
      fieldInstance.unmount();
    }
  }

  // Watch #home-worlds-experience class changes so navigating away ALWAYS unmounts cleanly!
  function initObserver() {
    const homePage = document.getElementById("home-worlds-experience");
    if (!homePage) return;
    const obs = new MutationObserver(syncMountState);
    obs.observe(homePage, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("hashchange", syncMountState);
    syncMountState();
  }

  // Ensure legacy global cursor-wave-canvas stays completely blank/hidden
  const legacyCanvas = document.getElementById("cursor-wave-canvas");
  if (legacyCanvas) {
    legacyCanvas.style.display = "none";
  }

  window.EA_HERO_PARTICLES = {
    sync: syncMountState,
    destroy() {
      if (fieldInstance) fieldInstance.unmount();
    },
  };

  // Backward-compatible safe no-op hook
  window.ANKIT_STAGE = { setPulse() {}, setPalette() {} };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initObserver, { once: true });
  } else {
    initObserver();
  }
})();
