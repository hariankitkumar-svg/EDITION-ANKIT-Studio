/**
 * EDITION ANKIT — Global Cursor-Reactive Particle System.
 * Reusable, lightweight HTML5 Canvas overlay mounted once globally across every
 * route and tool page (Home/Worlds, Live Lab, Showcase, Workflows, All 25 Tools,
 * Reel Recreate, and all dedicated tool workspaces).
 *
 * Design & Performance Highlights:
 *  - Zero permanent screen-covering particles: spawns exclusively around cursor movement.
 *  - On-demand requestAnimationFrame: automatically stops when all particles fade out
 *    (0% idle CPU/GPU during video rendering or reading).
 *  - Soft glowing orbs, micro-dots, 4-point cinema sparks, rotating diamonds & prism rings
 *    using EDITION ANKIT's signature Crimson, Champagne Gold, Indigo & Emerald palette.
 *  - Respects `prefers-reduced-motion: reduce`, disables mouse trail on coarse touch devices,
 *    pauses over Photoshop canvas, caps max particles, and cleans up listeners cleanly.
 */
(function () {
  "use strict";

  class GlobalCursorParticles {
    constructor(canvasEl) {
      this.canvas = canvasEl;
      this.ctx = canvasEl ? canvasEl.getContext("2d", { alpha: true }) : null;
      this.particles = [];
      this.rafId = null;
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.maxParticles = 85;
      this.lastX = null;
      this.lastY = null;
      this.lastSpawnTime = 0;
      this.destroyed = false;

      // Signature EDITION ANKIT harmonious palette (RGB tuples for fast gradient creation)
      this.basePalette = [
        [225, 29, 46],   // Cinema Crimson (#E11D2E)
        [244, 63, 94],   // Rose Glow (#F43F5E)
        [231, 199, 122], // Champagne Gold (#E7C77A)
        [245, 158, 11],  // Warm Amber (#F59E0B)
        [99, 102, 241],  // Studio Indigo (#6366F1)
        [16, 185, 129],  // Neural Emerald (#10B981)
      ];
      this.activeAccentRgb = [225, 29, 46];

      // Accessibility & device capability checks
      this.reducedMotionMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.coarsePointerMQ = window.matchMedia("(pointer: coarse)");
      this.reducedMotion = this.reducedMotionMQ.matches;
      this.isTouchDevice = this.coarsePointerMQ.matches;

      // Bound listeners for clean teardown
      this._onResize = this._resize.bind(this);
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerDown = this._handlePointerDown.bind(this);
      this._onVisibilityChange = this._handleVisibilityChange.bind(this);
      this._onReducedMotionChange = (e) => {
        this.reducedMotion = e.matches;
        if (this.reducedMotion) this._clearAll();
      };
      this._onCoarseChange = (e) => {
        this.isTouchDevice = e.matches;
      };
      this._tick = this._loop.bind(this);

      if (this.canvas && this.ctx) {
        this._init();
      }
    }

    _init() {
      this._resize();
      window.addEventListener("resize", this._onResize, { passive: true });
      window.addEventListener("pointermove", this._onPointerMove, { passive: true });
      window.addEventListener("pointerdown", this._onPointerDown, { passive: true });
      document.addEventListener("visibilitychange", this._onVisibilityChange);
      if (this.reducedMotionMQ.addEventListener) {
        this.reducedMotionMQ.addEventListener("change", this._onReducedMotionChange);
      }
      if (this.coarsePointerMQ.addEventListener) {
        this.coarsePointerMQ.addEventListener("change", this._onCoarseChange);
      }
    }

    _resize() {
      if (!this.canvas || !this.ctx) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    _hexToRgb(hex) {
      const clean = String(hex || "#E11D2E").replace("#", "").trim();
      const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
      const num = parseInt(full, 16);
      if (Number.isNaN(num)) return [225, 29, 46];
      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    }

    _pickColor() {
      // 35% chance to echo the active studio world's accent color, 65% harmonious palette
      if (Math.random() < 0.35) {
        return this.activeAccentRgb;
      }
      return this.basePalette[(Math.random() * this.basePalette.length) | 0];
    }

    _isBlockedTarget(target) {
      if (!target || !target.closest) return false;
      // Keep Photoshop drawing canvas completely clean while painting/cropping
      return Boolean(target.closest("#ps-canvas, .ps-canvas-viewport"));
    }

    _spawnParticle(x, y, vxBase, vyBase, isBurst = false) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const spread = isBurst ? (0.7 + Math.random() * 1.9) : (0.25 + Math.random() * 1.1);
      const jitterR = isBurst ? (2 + Math.random() * 6) : (3 + Math.random() * 14);

      const shapes = ["glow", "glow", "dot", "dot", "spark", "diamond", "ring"];
      const shape = shapes[(Math.random() * shapes.length) | 0];

      const size =
        shape === "glow"
          ? 2.6 + Math.random() * 3.4
          : shape === "ring"
            ? 2.8 + Math.random() * 2.6
            : shape === "spark"
              ? 2.4 + Math.random() * 2.8
              : 1.5 + Math.random() * 2.2;

      const lifeMax = isBurst
        ? 44 + Math.random() * 24
        : 38 + Math.random() * 32;

      this.particles.push({
        x: x + Math.cos(angle) * jitterR,
        y: y + Math.sin(angle) * jitterR,
        vx: vxBase * 0.14 + Math.cos(angle) * spread,
        vy: vyBase * 0.14 + Math.sin(angle) * spread - (0.15 + Math.random() * 0.25),
        size,
        shape,
        rgb: this._pickColor(),
        life: 0,
        lifeMax,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.08,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 0.015 + Math.random() * 0.025,
        peakAlpha: shape === "glow" ? 0.62 + Math.random() * 0.24 : 0.55 + Math.random() * 0.30,
      });
    }

    _handlePointerMove(e) {
      if (this.destroyed || this.reducedMotion || document.hidden) return;
      // Disable mouse-following trail on touch / coarse-pointer mobile devices
      if (this.isTouchDevice || e.pointerType === "touch") return;
      if (this._isBlockedTarget(e.target)) {
        this.lastX = null;
        this.lastY = null;
        return;
      }

      const x = e.clientX;
      const y = e.clientY;
      if (this.lastX === null || this.lastY === null) {
        this.lastX = x;
        this.lastY = y;
        return;
      }

      const dx = x - this.lastX;
      const dy = y - this.lastY;
      const dist = Math.hypot(dx, dy);

      // Require subtle minimum travel so resting hand jitter doesn't over-spawn
      if (dist < 7) return;

      const now = performance.now();
      if (now - this.lastSpawnTime < 18) return;
      this.lastSpawnTime = now;

      // Faster cursor movement creates slightly more particles (controlled 1..4 cap)
      const count = dist > 55 ? 4 : dist > 28 ? 3 : dist > 14 ? 2 : 1;
      const clampedVx = Math.max(-18, Math.min(18, dx));
      const clampedVy = Math.max(-18, Math.min(18, dy));

      for (let i = 0; i < count; i++) {
        // Interpolate slightly along the cursor path for silky continuity
        const t = count > 1 ? i / count : 0;
        const px = this.lastX + dx * t;
        const py = this.lastY + dy * t;
        this._spawnParticle(px, py, clampedVx, clampedVy, false);
      }

      this.lastX = x;
      this.lastY = y;
      this._ensureLoop();
    }

    _handlePointerDown(e) {
      if (this.destroyed || this.reducedMotion || document.hidden) return;
      if (this._isBlockedTarget(e.target)) return;
      // Lightweight subtle touch/click sparkle (5 particles on touch, 6 on desktop)
      const burstCount = this.isTouchDevice || e.pointerType === "touch" ? 5 : 6;
      for (let i = 0; i < burstCount; i++) {
        this._spawnParticle(e.clientX, e.clientY, 0, 0, true);
      }
      this._ensureLoop();
    }

    _handleVisibilityChange() {
      if (document.hidden) {
        this._clearAll();
      }
    }

    _ensureLoop() {
      if (this.rafId === null && !this.destroyed) {
        this.rafId = requestAnimationFrame(this._tick);
      }
    }

    _clearAll() {
      this.particles.length = 0;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.ctx) {
        this.ctx.clearRect(0, 0, this.width, this.height);
      }
    }

    _drawParticle(ctx, p, alpha, scale) {
      const [r, g, b] = p.rgb;
      const sz = p.size * scale;
      if (sz <= 0.25 || alpha <= 0.008) return;

      ctx.save();
      ctx.translate(p.x, p.y);

      if (p.shape === "glow") {
        // Soft radial gradient orb (fast, smooth glow without expensive shadowBlur)
        const outerR = sz * 2.6;
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, outerR);
        grad.addColorStop(0, `rgba(${r},${g},${b},${(alpha * 0.95).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(${r},${g},${b},${(alpha * 0.36).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === "dot") {
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, sz, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === "ring") {
        ctx.strokeStyle = `rgba(${r},${g},${b},${(alpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(0, 0, sz * 1.15, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === "diamond") {
        ctx.rotate(p.rotation);
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -sz * 1.25);
        ctx.lineTo(sz * 0.9, 0);
        ctx.lineTo(0, sz * 1.25);
        ctx.lineTo(-sz * 0.9, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === "spark") {
        // Subtle 4-point cinema star
        ctx.rotate(p.rotation);
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
        const arm = sz * 1.55;
        const waist = sz * 0.32;
        ctx.beginPath();
        ctx.moveTo(0, -arm);
        ctx.quadraticCurveTo(waist, -waist, arm, 0);
        ctx.quadraticCurveTo(waist, waist, 0, arm);
        ctx.quadraticCurveTo(-waist, waist, -arm, 0);
        ctx.quadraticCurveTo(-waist, -waist, 0, -arm);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    _loop() {
      this.rafId = null;
      if (this.destroyed || this.reducedMotion) {
        this._clearAll();
        return;
      }

      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += 1;

        if (p.life >= p.lifeMax) {
          this.particles.splice(i, 1);
          continue;
        }

        // Gentle floating zero-gravity drift + subtle sinusoidal sway + smooth drag
        p.swayPhase += 0.08;
        p.vx = p.vx * 0.962 + Math.cos(p.swayPhase) * p.swayAmp;
        p.vy = p.vy * 0.962 - 0.014; // soft upward float
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotSpeed;

        const progress = p.life / p.lifeMax;
        // Smooth fade-in (0..16%) and cubic ease-out fade-out (16%..100%)
        let env;
        if (progress < 0.16) {
          env = progress / 0.16;
        } else {
          const rem = 1 - (progress - 0.16) / 0.84;
          env = rem * rem;
        }
        const alpha = p.peakAlpha * env;
        const scale = 0.65 + 0.45 * Math.sin(Math.min(1, progress * 1.4) * Math.PI * 0.5) * (0.4 + 0.6 * (1 - progress));

        this._drawParticle(ctx, p, alpha, scale);
      }

      // On-demand RAF: stop completely when no particles remain!
      if (this.particles.length > 0) {
        this.rafId = requestAnimationFrame(this._tick);
      }
    }

    setPalette(primaryHex) {
      if (primaryHex) {
        this.activeAccentRgb = this._hexToRgb(primaryHex);
      }
    }

    setPulse() {
      // No-op hook preserved for backward compatibility with existing callers
    }

    destroy() {
      this.destroyed = true;
      this._clearAll();
      window.removeEventListener("resize", this._onResize);
      window.removeEventListener("pointermove", this._onPointerMove);
      window.removeEventListener("pointerdown", this._onPointerDown);
      document.removeEventListener("visibilitychange", this._onVisibilityChange);
      if (this.reducedMotionMQ.removeEventListener) {
        this.reducedMotionMQ.removeEventListener("change", this._onReducedMotionChange);
      }
      if (this.coarsePointerMQ.removeEventListener) {
        this.coarsePointerMQ.removeEventListener("change", this._onCoarseChange);
      }
    }
  }

  // Hide legacy unused webgl canvas if present
  const webglCanvas = document.getElementById("webgl-stage");
  if (webglCanvas) webglCanvas.style.display = "none";

  const canvas = document.getElementById("cursor-wave-canvas");
  const instance = new GlobalCursorParticles(canvas);

  // Expose reusable global controller + backward-compatible ANKIT_STAGE API
  window.EA_CURSOR_PARTICLES = instance;
  window.ANKIT_STAGE = {
    setPulse(v) {
      instance.setPulse(v);
    },
    setPalette(primaryHex) {
      instance.setPalette(primaryHex);
    },
    destroy() {
      instance.destroy();
    },
  };
})();
