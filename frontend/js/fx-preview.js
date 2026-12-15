/**
 * KINETIX v2 — Live 60 FPS WebGL GPU Shader Compositor for Duplicate Slice Template Preview.
 * Replays cloned Transitions (Zoom Punch, Whip Pan, Flash, Dip-to-Black, Impact Shake),
 * AE-Style Visual FX (Deep Glow, RGB Split, Motion Blur, Vignette, Film Grain),
 * and Cloned Color Grading (Lift/Gamma/Gain + Exposure/Contrast/Saturation/Temp/Tint)
 * directly on the user's replaced Images & Videos in real time!
 */
(function () {
  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      vUv.y = 1.0 - vUv.y;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision mediump float;
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform vec2 uTexAspect; // (coverScaleX, coverScaleY)
    uniform float uTime;
    uniform float uScale;
    uniform vec2 uOffset;
    uniform float uRot;
    uniform float uFlash;
    uniform float uBlackFade;
    uniform float uRgbSplit;
    uniform float uGlow;
    uniform float uBlur;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uMatchReel;
    uniform float uExposure;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uTemp;
    uniform float uTint;
    uniform vec3 uLift;
    uniform vec3 uGamma;
    uniform vec3 uGain;

    vec2 coverUv(vec2 uv) {
      vec2 c = uv - 0.5;
      float cs = cos(uRot), sn = sin(uRot);
      c = mat2(cs, -sn, sn, cs) * c;
      c /= max(0.2, uScale);
      c += uOffset;
      c *= uTexAspect;
      return c + 0.5;
    }

    vec3 sampleSafe(vec2 uv) {
      vec2 m = abs(fract(uv * 0.5 + 0.5) * 2.0 - 1.0);
      return texture2D(uTex, clamp(uv, 0.001, 0.999)).rgb * step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0)
             + texture2D(uTex, m).rgb * (1.0 - step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0));
    }

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = coverUv(vUv);

      // RGB Split / Chromatic Aberration + Directional Blur
      float split = uRgbSplit * 0.018;
      vec3 col;
      if (uBlur > 0.05) {
        vec3 acc = vec3(0.0);
        float bAmt = uBlur * 0.014;
        for (int i = -2; i <= 2; i++) {
          float fi = float(i);
          acc.r += sampleSafe(uv + vec2(split + fi * bAmt, 0.0)).r;
          acc.g += sampleSafe(uv + vec2(fi * bAmt, 0.0)).g;
          acc.b += sampleSafe(uv + vec2(-split + fi * bAmt, 0.0)).b;
        }
        col = acc / 5.0;
      } else {
        col.r = sampleSafe(uv + vec2(split, 0.0)).r;
        col.g = sampleSafe(uv).g;
        col.b = sampleSafe(uv - vec2(split, 0.0)).b;
      }

      // AE Deep Glow / Optical Bloom (8-tap highlight screen blend)
      if (uGlow > 0.03) {
        vec3 bloom = vec3(0.0);
        float rad = 0.016 * (0.4 + uGlow);
        bloom += max(vec3(0.0), sampleSafe(uv + vec2(rad, 0.0)) - 0.58);
        bloom += max(vec3(0.0), sampleSafe(uv + vec2(-rad, 0.0)) - 0.58);
        bloom += max(vec3(0.0), sampleSafe(uv + vec2(0.0, rad)) - 0.58);
        bloom += max(vec3(0.0), sampleSafe(uv + vec2(0.0, -rad)) - 0.58);
        bloom += max(vec3(0.0), sampleSafe(uv + vec2(rad, rad) * 0.7) - 0.58);
        bloom += max(vec3(0.0), sampleSafe(uv + vec2(-rad, rad) * 0.7) - 0.58);
        bloom += max(vec3(0.0), sampleSafe(uv + vec2(rad, -rad) * 0.7) - 0.58);
        bloom += max(vec3(0.0), sampleSafe(uv + vec2(-rad, -rad) * 0.7) - 0.58);
        bloom = (bloom / 8.0) * (uGlow * 1.9);
        col = 1.0 - (1.0 - col) * (1.0 - clamp(bloom, 0.0, 0.85));
      }

      // Cloned Color Grade (Exposure, Contrast, Temp/Tint, Lift/Gamma/Gain, Saturation)
      vec3 graded = col * pow(2.0, uExposure * 0.55);
      graded = clamp((graded - 0.5) * uContrast + 0.5, 0.0, 1.0);
      graded.r = clamp(graded.r + uTemp * 0.14 - uTint * 0.05, 0.0, 1.0);
      graded.g = clamp(graded.g + uTint * 0.12, 0.0, 1.0);
      graded.b = clamp(graded.b - uTemp * 0.14 - uTint * 0.05, 0.0, 1.0);

      float luma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
      float wSh = clamp(1.0 - luma * 2.2, 0.0, 1.0);
      float wHi = clamp((luma - 0.45) * 2.0, 0.0, 1.0);
      float wMid = clamp(1.0 - wSh - wHi, 0.0, 1.0);
      graded += (wSh * uLift + wMid * uGamma + wHi * uGain) * 0.55;

      float lSat = dot(graded, vec3(0.2126, 0.7152, 0.0722));
      graded = mix(vec3(lSat), graded, uSaturation);
      col = mix(col, clamp(graded, 0.0, 1.0), uMatchReel);

      // Flash, Dip-to-Black, Vignette, Film Grain
      col = clamp(col + uFlash, 0.0, 1.0) * uBlackFade;
      float dist = length((vUv - 0.5) * 1.5);
      col *= 1.0 - smoothstep(0.45, 1.25, dist) * (uVignette * 0.72);
      if (uGrain > 0.03) {
        float g = (rand(vUv + fract(uTime)) - 0.5) * (uGrain * 0.12);
        col = clamp(col + g, 0.0, 1.0);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  class KinetixFXPreview {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = canvas.getContext("webgl", { antialias: true, preserveDrawingBuffer: false });
      this.slots = [];
      this.mediaCache = new Map();
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = "anonymous";

      this.jobId = null;
      this.duration = 0;
      this.aspectW = 9;
      this.aspectH = 16;
      this.currentTime = 0;
      this.playing = false;
      this.lastRaf = 0;
      this.activeSlotIdx = -1;
      this.onTimeUpdate = null;

      this.fx = { deep_glow: 0.2, rgb_split: 0.1, shake: 0.1, motion_blur: 0.15, vignette: 0.2, film_grain: 0.1 };
      this.color = {
        match_reel: 1.0,
        exposure: 0,
        contrast: 1.05,
        saturation: 1.05,
        temperature: 0,
        tint: 0,
        lift: [0, 0, 0],
        gamma: [0, 0, 0],
        gain: [0, 0, 0],
      };

      if (this.gl) this._initGL();
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    _initGL() {
      const gl = this.gl;
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
      gl.linkProgram(prog);
      gl.useProgram(prog);
      this.prog = prog;

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      this.u = {};
      [
        "uTexAspect", "uTime", "uScale", "uOffset", "uRot", "uFlash", "uBlackFade",
        "uRgbSplit", "uGlow", "uBlur", "uVignette", "uGrain",
        "uMatchReel", "uExposure", "uContrast", "uSaturation", "uTemp", "uTint",
        "uLift", "uGamma", "uGain",
      ].forEach((name) => {
        this.u[name] = gl.getUniformLocation(prog, name);
      });
    }

    loadJob(job) {
      this.pause();
      this.jobId = job.id;
      const bp = job.blueprint;
      const ts = job.template_state || {};
      this.slots = bp.slices || [];
      this.duration = Number(bp.metadata?.duration || 6);
      this.aspectW = Number(bp.metadata?.width || 540);
      this.aspectH = Number(bp.metadata?.height || 960);

      // Resize canvas to crisp preview resolution matching reel aspect
      const maxH = 640;
      const ratio = this.aspectW / Math.max(1, this.aspectH);
      this.canvas.height = maxH;
      this.canvas.width = Math.max(240, Math.round(maxH * ratio));
      if (this.gl) this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);

      this.setFX({ ...(bp.global_effects || {}), ...(ts.fx_overrides || {}) });
      this.setColor({ ...(bp.color_grade || {}), ...(ts.color_overrides || {}) });

      // Clear & preload slot media elements
      this.mediaCache.forEach((m) => {
        if (m.el && m.el.pause) m.el.pause();
      });
      this.mediaCache.clear();

      const overrides = ts.slot_media || {};
      this.slots.forEach((sl) => {
        const ov = overrides[sl.id];
        if (ov && ov.relpath) {
          this.setSlotMedia(sl.id, `/api/v1/jobs/${job.id}/files/${ov.relpath}`, ov.kind);
        } else {
          this.setSlotMedia(sl.id, `/api/v1/jobs/${job.id}/files/${sl.clip_relpath}`, "video");
        }
      });

      this.setAudioStem(bp, ts.audio_stem || "song");
      this.seek(0);
    }

    setAudioStem(bp, stemKey) {
      const stems = bp?.audio?.stems || {};
      const rel = (stems[stemKey] || stems.master || {}).mp3_relpath;
      if (rel && this.jobId) {
        const wasPlaying = this.playing;
        this.audioEl.src = `/api/v1/jobs/${this.jobId}/files/${rel}`;
        this.audioEl.currentTime = Math.min(this.currentTime, this.duration);
        if (wasPlaying) this.audioEl.play().catch(() => {});
      }
    }

    setSlotMedia(slotId, url, kind) {
      const prev = this.mediaCache.get(slotId);
      if (prev && prev.el && prev.el.pause) prev.el.pause();

      if (kind === "image") {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = url;
        this.mediaCache.set(slotId, { kind: "image", el: img, ready: false });
        img.onload = () => {
          const entry = this.mediaCache.get(slotId);
          if (entry) entry.ready = true;
        };
      } else {
        const vid = document.createElement("video");
        vid.crossOrigin = "anonymous";
        vid.src = url;
        vid.muted = true;
        vid.loop = true;
        vid.playsInline = true;
        vid.preload = "auto";
        this.mediaCache.set(slotId, { kind: "video", el: vid, ready: false });
        vid.onloadeddata = () => {
          const entry = this.mediaCache.get(slotId);
          if (entry) entry.ready = true;
        };
      }
    }

    setFX(next) {
      Object.assign(this.fx, next);
    }

    setColor(next) {
      Object.assign(this.color, next);
    }

    play() {
      if (!this.slots.length) return;
      this.playing = true;
      this.lastRaf = performance.now();
      this.audioEl.currentTime = this.currentTime;
      this.audioEl.play().catch(() => {});
    }

    pause() {
      this.playing = false;
      this.audioEl.pause();
      this.mediaCache.forEach((m) => {
        if (m.kind === "video" && m.el) m.el.pause();
      });
    }

    seek(sec) {
      this.currentTime = Math.max(0, Math.min(this.duration || 0, sec));
      if (!Number.isNaN(this.audioEl.duration) && this.audioEl.duration > 0) {
        this.audioEl.currentTime = Math.min(this.currentTime, this.audioEl.duration - 0.05);
      }
      this._syncSlotVideo(true);
    }

    _getActiveSlot() {
      if (!this.slots.length) return null;
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (this.currentTime >= s.start_sec && this.currentTime < s.end_sec) {
          return { slot: s, idx: i };
        }
      }
      return { slot: this.slots[this.slots.length - 1], idx: this.slots.length - 1 };
    }

    _syncSlotVideo(forceSeek = false) {
      const active = this._getActiveSlot();
      if (!active) return null;
      const { slot, idx } = active;
      const entry = this.mediaCache.get(slot.id);
      const localT = Math.max(0, this.currentTime - slot.start_sec);

      if (idx !== this.activeSlotIdx) {
        this.mediaCache.forEach((m, key) => {
          if (key !== slot.id && m.kind === "video" && m.el) m.el.pause();
        });
        this.activeSlotIdx = idx;
        forceSeek = true;
      }

      if (entry && entry.kind === "video" && entry.el) {
        const v = entry.el;
        if (forceSeek && v.readyState >= 1) {
          const target = v.duration > 0 ? localT % v.duration : 0;
          if (Math.abs(v.currentTime - target) > 0.12) v.currentTime = target;
        }
        if (this.playing && v.paused) v.play().catch(() => {});
        else if (!this.playing && !v.paused) v.pause();
      }
      return { slot, idx, entry, localT };
    }

    _loop(now) {
      requestAnimationFrame(this._loop);
      if (!this.slots.length || !this.gl) return;

      if (this.playing) {
        const dt = Math.min(0.08, (now - this.lastRaf) / 1000);
        this.lastRaf = now;
        if (!this.audioEl.paused && this.audioEl.currentTime > 0) {
          this.currentTime = this.audioEl.currentTime;
        } else {
          this.currentTime += dt;
        }
        if (this.currentTime >= this.duration) {
          this.currentTime = 0;
          this.audioEl.currentTime = 0;
        }
      }

      const info = this._syncSlotVideo(false);
      if (!info) return;
      const { slot, idx, entry, localT } = info;
      if (this.onTimeUpdate) this.onTimeUpdate(this.currentTime, slot, idx);
      if (!entry || !entry.el) return;
      if (entry.kind === "image" && (!entry.el.complete || !entry.el.naturalWidth)) return;
      if (entry.kind === "video" && entry.el.readyState < 2) return;

      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, entry.el);

      const srcW = entry.kind === "image" ? entry.el.naturalWidth : entry.el.videoWidth;
      const srcH = entry.kind === "image" ? entry.el.naturalHeight : entry.el.videoHeight;
      const cRatio = this.canvas.width / Math.max(1, this.canvas.height);
      const sRatio = srcW / Math.max(1, srcH);
      let ax = 1.0, ay = 1.0;
      if (sRatio > cRatio) ax = cRatio / sRatio;
      else ay = sRatio / cRatio;

      // Compute cloned transition & shake motion envelope
      const tr = slot.transition_in || { type: "hard_cut", duration_sec: 0.24, intensity: 0.7 };
      const tDur = Math.max(0.14, Number(tr.duration_sec || 0.24));
      const tInt = Number(tr.intensity || 0.75);
      let scale = entry.kind === "image" ? 1.0 + 0.08 * (localT / Math.max(0.1, slot.duration_sec)) : 1.0;
      let ox = 0, oy = 0, rot = 0, flash = 0, blackFade = 1.0, transBlur = 0;

      if (localT < tDur) {
        const u = 1.0 - localT / tDur;
        const ease = u * u * (3 - 2 * u);
        if (tr.type === "zoom_in") scale += 0.36 * tInt * ease;
        else if (tr.type === "zoom_out") scale += 0.28 * tInt * (1 - ease);
        else if (tr.type === "whip_pan") {
          const ang = ((tr.angle_deg || 0) * Math.PI) / 180;
          ox += Math.cos(ang) * 0.28 * tInt * ease;
          oy += Math.sin(ang) * 0.28 * tInt * ease;
          transBlur = ease * tInt;
        } else if (tr.type === "flash") {
          flash = 0.85 * tInt * Math.pow(ease, 1.4);
        } else if (tr.type === "dip_black") {
          blackFade = Math.max(0.05, 1.0 - ease * 0.95);
        } else if (tr.type === "impact_shake") {
          ox += Math.sin(localT * 75) * 0.03 * tInt * ease;
          oy += Math.cos(localT * 62) * 0.03 * tInt * ease;
          rot += Math.sin(localT * 48) * 0.04 * tInt * ease;
        }
      }

      const sh = Number(this.fx.shake || 0);
      if (sh > 0.03) {
        const dec = Math.exp(-localT * 3.0);
        ox += Math.sin(localT * 45) * sh * 0.018 * (0.35 + 0.65 * dec);
        oy += Math.cos(localT * 38) * sh * 0.018 * (0.35 + 0.65 * dec);
      }

      gl.uniform2f(this.u.uTexAspect, ax, ay);
      gl.uniform1f(this.u.uTime, now * 0.001);
      gl.uniform1f(this.u.uScale, scale);
      gl.uniform2f(this.u.uOffset, ox, oy);
      gl.uniform1f(this.u.uRot, rot);
      gl.uniform1f(this.u.uFlash, flash);
      gl.uniform1f(this.u.uBlackFade, blackFade);
      gl.uniform1f(this.u.uRgbSplit, Number(this.fx.rgb_split || 0));
      gl.uniform1f(this.u.uGlow, Number(this.fx.deep_glow || 0));
      gl.uniform1f(this.u.uBlur, Math.max(Number(this.fx.motion_blur || 0) * 0.45, transBlur));
      gl.uniform1f(this.u.uVignette, Number(this.fx.vignette || 0));
      gl.uniform1f(this.u.uGrain, Number(this.fx.film_grain || 0));

      gl.uniform1f(this.u.uMatchReel, Number(this.color.match_reel ?? 1.0));
      gl.uniform1f(this.u.uExposure, Number(this.color.exposure || 0));
      gl.uniform1f(this.u.uContrast, Number(this.color.contrast ?? 1.0));
      gl.uniform1f(this.u.uSaturation, Number(this.color.saturation ?? 1.0));
      gl.uniform1f(this.u.uTemp, Number(this.color.temperature || 0));
      gl.uniform1f(this.u.uTint, Number(this.color.tint || 0));
      const lift = this.color.lift || [0, 0, 0];
      const gamma = this.color.gamma || [0, 0, 0];
      const gain = this.color.gain || [0, 0, 0];
      gl.uniform3f(this.u.uLift, lift[0], lift[1], lift[2]);
      gl.uniform3f(this.u.uGamma, gamma[0], gamma[1], gamma[2]);
      gl.uniform3f(this.u.uGain, gain[0], gain[1], gain[2]);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  window.KinetixFXPreview = KinetixFXPreview;
})();
