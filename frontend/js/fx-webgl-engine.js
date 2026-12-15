/**
 * EDITION ANKIT — Shared Real-Time WebGL / GLSL FX & Transition Engine
 * Used by BOTH "Reel Clone" and "1,000+ Pro FX Vault".
 * Zero fake previews: compiles genuine GLSL ES fragment shaders on the GPU (60fps!)
 * covering shakes, zooms, radial/whip blur, RGB split, glow, flash, strobe, glitch,
 * film burn, light leak, distortion, film grain, vignette, halftone, LUT/grade & transitions.
 */
(function () {
  "use strict";

  const VERT_SRC = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  // Single unified parameterized GLSL fragment shader supporting 18+ real-time FX modes!
  const FRAG_SRC = `
    precision mediump float;
    varying vec2 v_uv;
    uniform sampler2D u_tex;
    uniform vec2 u_res;
    uniform float u_time;
    uniform int u_mode;       // 0=clean, 1=rgb_split, 2=glow, 3=shake, 4=radial_blur, 5=whip_blur, 6=glitch, 7=flash, 8=strobe, 9=light_leak, 10=film_burn, 11=film_grain, 12=teal_orange, 13=bw_noir, 14=distortion, 15=halftone, 16=spin, 17=vignette, 18=vhs
    uniform float u_intensity;
    uniform float u_radius;
    uniform float u_speed;
    uniform float u_contrast;
    uniform float u_sat;
    uniform float u_temp;
    uniform float u_mix;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    vec3 applyGrade(vec3 c) {
      c = (c - 0.5) * u_contrast + 0.5;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, u_sat);
      c.r += u_temp * 0.14;
      c.b -= u_temp * 0.14;
      return clamp(c, 0.0, 1.0);
    }

    void main() {
      vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
      vec2 origUv = uv;
      vec3 base = texture2D(u_tex, origUv).rgb;
      vec3 col = base;
      float t = u_time * (0.6 + u_speed * 2.2);

      if (u_mode == 3) {
        // Shake (x, y, slight roll)
        float ox = sin(t * 14.0) * 0.025 * u_intensity;
        float oy = cos(t * 11.7) * 0.022 * u_intensity;
        float ang = sin(t * 9.0) * 0.045 * u_intensity;
        vec2 p = (uv - 0.5) * (1.0 - 0.08 * u_intensity);
        uv = vec2(p.x * cos(ang) - p.y * sin(ang), p.x * sin(ang) + p.y * cos(ang)) + 0.5 + vec2(ox, oy);
        col = texture2D(u_tex, clamp(uv, 0.002, 0.998)).rgb;
      } else if (u_mode == 16) {
        // Spin / Zoom Transition
        float ang = sin(t * 1.4) * 0.35 * u_intensity;
        float sc = 1.0 - 0.22 * u_intensity * (0.5 + 0.5 * sin(t * 1.8));
        vec2 p = (uv - 0.5) * sc;
        uv = vec2(p.x * cos(ang) - p.y * sin(ang), p.x * sin(ang) + p.y * cos(ang)) + 0.5;
        col = texture2D(u_tex, clamp(uv, 0.002, 0.998)).rgb;
      } else if (u_mode == 14) {
        // Wave / Optics Distortion
        vec2 p = uv - 0.5;
        float d = length(p);
        uv = 0.5 + p * (1.0 + d * d * 0.65 * u_intensity);
        uv.x += sin(uv.y * 18.0 + t * 4.0) * 0.012 * u_intensity;
        col = texture2D(u_tex, clamp(uv, 0.002, 0.998)).rgb;
      } else if (u_mode == 1) {
        // RGB Split / Chromatic Aberration
        float off = (0.004 + 0.022 * u_intensity) * (0.7 + 0.3 * sin(t * 5.0));
        col.r = texture2D(u_tex, clamp(uv + vec2(off, 0.0), 0.0, 1.0)).r;
        col.g = texture2D(u_tex, uv).g;
        col.b = texture2D(u_tex, clamp(uv - vec2(off, 0.0), 0.0, 1.0)).b;
      } else if (u_mode == 2) {
        // Optical Glow / Bloom
        vec3 acc = vec3(0.0);
        float spread = 0.006 + u_radius * 0.018;
        for (int x = -2; x <= 2; x++) {
          for (int y = -2; y <= 2; y++) {
            vec3 s = texture2D(u_tex, clamp(uv + vec2(float(x), float(y)) * spread, 0.0, 1.0)).rgb;
            float hi = max(0.0, dot(s, vec3(0.299, 0.587, 0.114)) - (0.62 - 0.25 * u_intensity));
            acc += s * hi;
          }
        }
        acc /= 25.0;
        col = clamp(base + acc * (1.6 + u_intensity * 2.2), 0.0, 1.0);
      } else if (u_mode == 4) {
        // Radial Zoom Blur
        vec2 dir = uv - 0.5;
        vec3 acc = vec3(0.0);
        float strength = (0.04 + 0.14 * u_radius) * u_intensity;
        for (int i = 0; i < 8; i++) {
          float f = float(i) / 7.0;
          acc += texture2D(u_tex, clamp(uv - dir * f * strength, 0.0, 1.0)).rgb;
        }
        col = acc / 8.0;
      } else if (u_mode == 5) {
        // Directional Whip Blur
        vec3 acc = vec3(0.0);
        float stepX = (0.008 + 0.025 * u_radius) * u_intensity;
        for (int i = -4; i <= 4; i++) {
          acc += texture2D(u_tex, clamp(uv + vec2(float(i) * stepX * 0.25, 0.0), 0.0, 1.0)).rgb;
        }
        col = acc / 9.0;
      } else if (u_mode == 6) {
        // Digital Slice Glitch + RGB tear
        float band = floor(uv.y * (10.0 + u_radius * 18.0));
        float rnd = hash(vec2(band, floor(t * 8.0)));
        float shift = (rnd > 0.72) ? (rnd - 0.86) * 0.35 * u_intensity : 0.0;
        vec2 guv = vec2(fract(uv.x + shift), uv.y);
        float chr = 0.012 * u_intensity;
        col.r = texture2D(u_tex, clamp(guv + vec2(chr, 0.0), 0.0, 1.0)).r;
        col.g = texture2D(u_tex, guv).g;
        col.b = texture2D(u_tex, clamp(guv - vec2(chr, 0.0), 0.0, 1.0)).b;
      } else if (u_mode == 7) {
        // Beat Flash
        float pulse = pow(abs(sin(t * 2.4)), 6.0);
        col = clamp(base + vec3(pulse * u_intensity * 0.92), 0.0, 1.0);
      } else if (u_mode == 8) {
        // Strobe Flicker
        float st = step(0.5, fract(t * 6.0));
        col = clamp(base * mix(1.0 - 0.28 * u_intensity, 1.0 + 0.38 * u_intensity, st), 0.0, 1.0);
      } else if (u_mode == 9) {
        // Warm Light Leak
        vec2 c = vec2(0.2 + 0.6 * (0.5 + 0.5 * sin(t * 0.8)), 0.3);
        float d = length(uv - c);
        float leak = smoothstep(0.65, 0.0, d);
        vec3 lc = mix(vec3(1.0, 0.45, 0.15), vec3(1.0, 0.82, 0.35), uv.x);
        col = clamp(base + lc * leak * u_intensity * 0.85, 0.0, 1.0);
      } else if (u_mode == 10) {
        // Film Burn Transition
        float edge = sin(uv.x * 6.0 + t * 2.2) * 0.5 + 0.5;
        float burn = smoothstep(0.25, 0.95, edge + sin(uv.y * 4.0) * 0.2);
        vec3 bc = vec3(1.0, 0.32, 0.05) * burn * u_intensity;
        col = clamp(base + bc, 0.0, 1.0);
      } else if (u_mode == 11) {
        // 35mm Film Grain
        float n = (hash(uv * u_res + fract(t) * 100.0) - 0.5) * 0.18 * u_intensity;
        col = clamp(base + vec3(n), 0.0, 1.0);
      } else if (u_mode == 12) {
        // Teal & Orange Cinema
        float l = dot(base, vec3(0.299, 0.587, 0.114));
        vec3 sh = vec3(0.0, 0.14, 0.22) * (1.0 - smoothstep(0.0, 0.55, l));
        vec3 hi = vec3(0.22, 0.09, -0.05) * smoothstep(0.45, 1.0, l);
        col = clamp(base + (sh + hi) * u_intensity, 0.0, 1.0);
      } else if (u_mode == 13) {
        // B&W Noir
        float g = dot(base, vec3(0.299, 0.587, 0.114));
        g = clamp((g - 0.5) * (1.0 + u_intensity * 0.65) + 0.5, 0.0, 1.0);
        col = vec3(g);
      } else if (u_mode == 15) {
        // Halftone Print Dots
        float cell = 4.0 + u_radius * 8.0;
        vec2 gv = fract(gl_FragCoord.xy / cell) - 0.5;
        float l = dot(base, vec3(0.299, 0.587, 0.114));
        float dotMask = smoothstep(0.48 * l + 0.06, 0.42 * l, length(gv));
        col = mix(base, base * (0.35 + 0.65 * dotMask), u_intensity);
      } else if (u_mode == 17) {
        // Cinema Vignette
        float d = length(uv - 0.5) * 1.45;
        float v = smoothstep(0.95, 0.35, d);
        col = base * mix(1.0 - u_intensity * 0.72, 1.0, v);
      } else if (u_mode == 18) {
        // Retro VHS Scanlines + Chroma
        float scan = 0.85 + 0.15 * sin(uv.y * u_res.y * 1.6);
        float off = 0.008 * u_intensity;
        col.r = texture2D(u_tex, clamp(uv + vec2(off, 0.0), 0.0, 1.0)).r;
        col.b = texture2D(u_tex, clamp(uv - vec2(off, 0.0), 0.0, 1.0)).b;
        col *= scan;
        col += (hash(uv * u_res + t) - 0.5) * 0.08 * u_intensity;
      }

      col = applyGrade(col);
      gl_FragColor = vec4(mix(base, col, clamp(u_mix, 0.0, 1.0)), 1.0);
    }
  `;

  const ENGINE_TO_MODE = {
    clean: 0,
    rgb_split: 1,
    glow: 2,
    halation: 2,
    rays: 2,
    shake: 3,
    zoom_blur: 4,
    whip_blur: 5,
    glitch: 6,
    flash: 7,
    strobe: 8,
    light_leak: 9,
    film_burn: 10,
    film_grain: 11,
    teal_orange: 12,
    bw_noir: 13,
    optics: 14,
    halftone: 15,
    spin: 16,
    vignette_fx: 17,
    vhs: 18,
    crt: 18,
  };

  class SharedFXWebGLRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = canvas.getContext("webgl", { preserveDrawingBuffer: true, premultipliedAlpha: false });
      this.ready = false;
      this.rafId = null;
      this.sourceEl = null;
      this.state = {
        mode: 0,
        intensity: 0.65,
        radius: 0.5,
        speed: 0.5,
        contrast: 1.05,
        saturation: 1.05,
        temperature: 0.0,
        mix: 1.0,
      };
      if (this.gl) this._initGL();
    }

    _compile(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn("GLSL compile error:", gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    }

    _initGL() {
      const gl = this.gl;
      const vs = this._compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = this._compile(gl.FRAGMENT_SHADER, FRAG_SRC);
      if (!vs || !fs) return;
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
      gl.useProgram(prog);
      this.program = prog;

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "a_pos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      // Default procedural gradient preview image so preview ALWAYS looks crisp even before upload!
      const tmp = document.createElement("canvas");
      tmp.width = 480;
      tmp.height = 270;
      const tctx = tmp.getContext("2d");
      const g = tctx.createLinearGradient(0, 0, 480, 270);
      g.addColorStop(0, "#1E293B");
      g.addColorStop(0.5, "#1A73E8");
      g.addColorStop(1, "#0F172A");
      tctx.fillStyle = g;
      tctx.fillRect(0, 0, 480, 270);
      tctx.fillStyle = "rgba(255,255,255,0.18)";
      tctx.beginPath();
      tctx.arc(340, 90, 62, 0, Math.PI * 2);
      tctx.fill();
      tctx.fillStyle = "#FFFFFF";
      tctx.font = "700 22px Inter, sans-serif";
      tctx.fillText("LIVE WEBGL SHADER", 32, 132);
      tctx.font = "500 13px monospace";
      tctx.fillStyle = "rgba(255,255,255,0.8)";
      tctx.fillText("60FPS GPU PREVIEW · DROP MEDIA OR PICK FX", 32, 160);
      this.sourceEl = tmp;

      this.u = {
        res: gl.getUniformLocation(prog, "u_res"),
        time: gl.getUniformLocation(prog, "u_time"),
        mode: gl.getUniformLocation(prog, "u_mode"),
        intensity: gl.getUniformLocation(prog, "u_intensity"),
        radius: gl.getUniformLocation(prog, "u_radius"),
        speed: gl.getUniformLocation(prog, "u_speed"),
        contrast: gl.getUniformLocation(prog, "u_contrast"),
        sat: gl.getUniformLocation(prog, "u_sat"),
        temp: gl.getUniformLocation(prog, "u_temp"),
        mix: gl.getUniformLocation(prog, "u_mix"),
      };
      this.ready = true;
      this.start();
    }

    setEffect(engineName, params = {}) {
      this.state.mode = ENGINE_TO_MODE[String(engineName || "clean").toLowerCase()] ?? 0;
      if (params.intensity !== undefined) this.state.intensity = Number(params.intensity);
      if (params.radius !== undefined) this.state.radius = Number(params.radius);
      if (params.speed !== undefined) this.state.speed = Number(params.speed);
      if (params.contrast !== undefined) this.state.contrast = Number(params.contrast);
      if (params.saturation !== undefined) this.state.saturation = Number(params.saturation);
      if (params.temperature !== undefined) this.state.temperature = Number(params.temperature);
      if (params.mix !== undefined) this.state.mix = Number(params.mix);
    }

    setSource(el) {
      if (el) this.sourceEl = el;
    }

    start() {
      if (!this.ready || this.rafId !== null) return;
      const tick = (ts) => {
        if (!this.canvas.isConnected) {
          this.stop();
          return;
        }
        const gl = this.gl;
        const w = this.canvas.width;
        const h = this.canvas.height;
        gl.viewport(0, 0, w, h);
        gl.bindTexture(gl.TEXTURE_2D, this.tex);
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sourceEl);
        } catch (_e) {}
        gl.uniform2f(this.u.res, w, h);
        gl.uniform1f(this.u.time, ts * 0.001);
        gl.uniform1i(this.u.mode, this.state.mode);
        gl.uniform1f(this.u.intensity, this.state.intensity);
        gl.uniform1f(this.u.radius, this.state.radius);
        gl.uniform1f(this.u.speed, this.state.speed);
        gl.uniform1f(this.u.contrast, this.state.contrast);
        gl.uniform1f(this.u.sat, this.state.saturation);
        gl.uniform1f(this.u.temp, this.state.temperature);
        gl.uniform1f(this.u.mix, this.state.mix);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    stop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }
  }

  window.EA_FX_WEBGL = {
    engines: Object.keys(ENGINE_TO_MODE),
    create(canvas) {
      return new SharedFXWebGLRenderer(canvas);
    },
  };
})();
