/* Turntable: a new motif (Text, Silk, Shimmer) arrives as a turn of a round platform she stands on.
   The scene turns away and fades; the new one turns in from the other side and settles, as Chimes
   slides its roofs, but round. On her first appearance she turns in the same way.

   Her depth. There is no 3D model of her: her silhouette is inflated into a relief. Every point inside
   her outline (the photograph's own edge left of the cut, the drawn outline right of it) is covered by
   the largest round ball that fits inside her there; the relief is the top of those balls. So her head
   is a dome, her neck and arms are tubes, her body is wide and round, and her drawn half is as deep as
   the half it mirrors. The photograph and her drawn half are painted onto that relief and turned in
   WebGL, round an upright axis through the cut. At these small angles (and fading) it reads as a body
   turning, not a card: near parts travel further than her edges, the far side foreshortens, and the
   light falls off on the side turning away. The text, silk and shimmer wrap round her as she turns.

   While a turn plays, the page's own figure and strings are hidden ([data-turning] on the hero,
   motifs.css) and this canvas shows a picture of them instead: the scene as it was, then the new
   motif, drawn underneath while the old one turns away. At rest the picture matches the page, so the
   hand-over at either end does not show.

   Falls back to the plain fade (motif-switcher.js) without WebGL, with reduced motion, and with ?still.
   Tests: window.__turn (see the end of this file). */
(function () {
  'use strict';
  const root = document.querySelector('[data-split]');
  const stage = root && root.querySelector('[data-stage]');
  const img = root && root.querySelector('[data-figure]');
  const layer = root && root.querySelector('[data-text]');
  if (!root || !stage || !img || !layer) return;

  // ---------- the knobs ----------
  const ANGLE = 38;        // degrees a scene turns before it has faded out (or from where it turns in)
  const OUT_MS = 420;      // the old scene turning away
  const IN_MS = 620;       // the new one turning in
  const OVERLAP = 0.85;    // the new one starts after this share of the old one's turn
  const INTRO_MS = 1100;   // her first turn, on page load
  const INTRO_DELAY = 120;
  const PUSH = 40;         // px the platform sinks back at the far end of a turn
  const DEPTH = 0.8;       // her depth, as a share of a round cross-section (1: round as a tube)
  const SHADE = 0.5;       // how much the light falls off on a side turning away (0: not at all)
  const PERSP = 2.2;       // the camera's distance, in viewport heights
  const FADE_MS = 120;     // the canvas hands back to the page
  const COLS = 112;        // relief points across her width
  const WAIT_MS = 300;     // longest wait for the new motif's picture before giving up on the turn
  const INTRO_WAIT = 1500; // longest wait on load for the photograph and the text

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isStill = () => document.documentElement.classList.contains('still') || /[?&]still\b/.test(location.search);
  const EDIT = /[?&]edit\b/.test(location.search);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let lo = 0, hi = 1, t = x;
      for (let i = 0; i < 20; i++) { const e = X(t) - x; if (Math.abs(e) < 1e-5) break; if (e > 0) hi = t; else lo = t; t = (lo + hi) / 2; }
      return Y(t);
    };
  }
  const easeIn = bezier(0.42, 0, 1, 1);      // Chimes' scene easing
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  // ---------- WebGL ----------
  let gl = null, prog = null, U = {}, cvs = null, maxTex = 4096, disabled = false;
  const VS = `
    attribute vec2 aPos; attribute float aZ; attribute vec3 aN;
    uniform float uCos, uSin, uPivot, uPush, uD, uShade;
    uniform vec2 uOff, uView; uniform vec4 uTex; uniform vec3 uL;
    varying vec2 vUV; varying float vShade;
    void main() {
      float X = aPos.x - uPivot;
      float xr = X * uCos + aZ * uSin;
      float zr = -X * uSin + aZ * uCos;
      // perspective on the change only, so at rest the picture is the page, pixel for pixel
      float s = uD / (uD - (zr - aZ + uPush));
      vec2 c = uView * 0.5;
      vec2 p = c + (vec2(uPivot + xr, aPos.y) + uOff - c) * s;
      gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, -(zr + uPush) / 8000.0, 1.0);
      vUV = (aPos - uTex.xy) / uTex.zw;
      vec3 n1 = vec3(aN.x * uCos + aN.z * uSin, aN.y, -aN.x * uSin + aN.z * uCos);
      float l0 = max(dot(aN, uL), 0.0) * 0.7 + 0.3, l1 = max(dot(n1, uL), 0.0) * 0.7 + 0.3;
      vShade = mix(1.0, clamp(l1 / l0, 0.55, 1.3), uShade);
    }`;
  const FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform sampler2D uImg; uniform float uAlpha;
    varying vec2 vUV; varying float vShade;
    void main() {
      if (vUV.x < 0.0 || vUV.y < 0.0 || vUV.x > 1.0 || vUV.y > 1.0) discard;
      vec4 c = texture2D(uImg, vUV);
      if (c.a < 0.004) discard;
      gl_FragColor = vec4(c.rgb * vShade, c.a) * uAlpha;
    }`;
  function initGL() {
    if (gl) return true;
    if (disabled) return false;
    cvs = document.createElement('canvas');
    cvs.className = 'split__turn';
    cvs.setAttribute('aria-hidden', 'true');
    cvs.hidden = true;
    const o = { alpha: true, premultipliedAlpha: true, antialias: false, depth: true, stencil: false };
    try { gl = cvs.getContext('webgl', o) || cvs.getContext('experimental-webgl', o); } catch (e) { gl = null; }
    if (!gl) { disabled = true; return false; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS);
    if (!v || !f) { gl = null; disabled = true; return false; }
    prog = gl.createProgram();
    gl.attachShader(prog, v); gl.attachShader(prog, f);
    gl.bindAttribLocation(prog, 0, 'aPos'); gl.bindAttribLocation(prog, 1, 'aZ'); gl.bindAttribLocation(prog, 2, 'aN');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; disabled = true; return false; }
    ['uCos', 'uSin', 'uPivot', 'uPush', 'uD', 'uShade', 'uOff', 'uView', 'uTex', 'uL', 'uImg', 'uAlpha'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    maxTex = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096);
    cvs.addEventListener('webglcontextlost', (e) => { e.preventDefault(); disabled = true; gl = null; mesh = null; finish(true); });
    stage.appendChild(cvs);
    return true;
  }

  // ---------- her relief ----------
  let mesh = null;   // { key, vbo, ibo, count, z, W, H } for the layout it was built for
  const keyOf = (sp) => [sp.x, sp.top, sp.Wf, sp.H, sp.crop, sp.Xc].map((v) => v.toFixed(1)).join(',');
  const photoReady = () => img.complete && img.naturalWidth > 0;
  /** the photograph's opacity at every relief point */
  function alphaGrid(W, H) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data, a = new Float32Array(W * H);
    for (let k = 0; k < a.length; k++) a[k] = d[4 * k + 3] / 255;
    return a;
  }
  function buildRelief(sp) {
    const t0 = performance.now();
    const nc = COLS, cw = sp.Wf / nc;
    const nr = Math.min(Math.round(sp.H / cw), Math.floor(65000 / (nc + 1)) - 1), ch = sp.H / nr;
    const W = nc + 1, H = nr + 1, N = W * H;
    // inside her: the photograph's own edge left of the cut, the drawn outline right of it
    const a = alphaGrid(W, H), inside = new Uint8Array(N);
    for (let j = 0; j < H; j++) {
      const y = sp.top + j * ch, r = sp.rightAt(y, y);
      for (let i = 0; i < W; i++) {
        const x = sp.x + i * cw, k = j * W + i;
        inside[k] = x < sp.Xc ? (a[k] > 0.5 ? 1 : 0) : (r != null && x <= r ? 1 : 0);
      }
    }
    // how far each point is from her edge (two passes, in relief points)
    const S2 = Math.SQRT2, d = new Float32Array(N);
    for (let k = 0; k < N; k++) d[k] = inside[k] ? 1e9 : 0;
    const at = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? 0 : d[j * W + i]);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (!d[k]) continue;
      d[k] = Math.min(d[k], at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + S2, at(i + 1, j - 1) + S2);
    }
    for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
      const k = j * W + i;
      if (!d[k]) continue;
      d[k] = Math.min(d[k], at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + S2, at(i - 1, j + 1) + S2);
    }
    // the largest ball inside her at each point: painted from her middle (the ridge of the distances)
    const z = new Float32Array(N);
    const NB = [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, S2], [1, -1, S2], [-1, 1, S2], [1, 1, S2]];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const dk = d[j * W + i];
      if (dk < 1) continue;
      let ridge = true;
      for (const [di, dj, st] of NB) if (at(i + di, j + dj) - dk > 0.5 * st) { ridge = false; break; }
      if (!ridge) continue;
      const R2 = dk * dk, rj = Math.floor(dk);
      for (let v = -rj; v <= rj; v++) {
        const jj = j + v;
        if (jj < 0 || jj >= H) continue;
        const rem = R2 - v * v, ri = Math.floor(Math.sqrt(rem));
        for (let u = -ri; u <= ri; u++) {
          const ii = i + u;
          if (ii < 0 || ii >= W) continue;
          const kk = jj * W + ii;
          if (!inside[kk]) continue;
          const h = Math.sqrt(rem - u * u);
          if (h > z[kk]) z[kk] = h;
        }
      }
    }
    // to px, a little flatter than round, and smoothed so the photograph doesn't ripple
    for (let k = 0; k < N; k++) z[k] *= DEPTH * cw;
    const tmp = new Float32Array(N);
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const l = i > 0 ? i - 1 : i, r = i < W - 1 ? i + 1 : i;
        tmp[j * W + i] = (z[j * W + l] + 2 * z[j * W + i] + z[j * W + r]) / 4;
      }
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const u = j > 0 ? j - 1 : j, b = j < H - 1 ? j + 1 : j;
        z[j * W + i] = (tmp[u * W + i] + 2 * tmp[j * W + i] + tmp[b * W + i]) / 4;
      }
    }
    // vertices: stage position, depth, and the surface's normal at rest
    const vb = new Float32Array(N * 6);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, o = k * 6;
      const zl = z[j * W + Math.max(0, i - 1)], zr = z[j * W + Math.min(W - 1, i + 1)];
      const zu = z[Math.max(0, j - 1) * W + i], zd = z[Math.min(H - 1, j + 1) * W + i];
      let nx = -(zr - zl) / (2 * cw), ny = -(zd - zu) / (2 * ch), nz = 1;
      const nl = Math.hypot(nx, ny, nz);
      vb[o] = sp.x + i * cw; vb[o + 1] = sp.top + j * ch; vb[o + 2] = z[k];
      vb[o + 3] = nx / nl; vb[o + 4] = ny / nl; vb[o + 5] = nz / nl;
    }
    const ib = new Uint16Array(nc * nr * 6);
    let q = 0;
    for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) {
      const k = j * W + i;
      ib[q++] = k; ib[q++] = k + 1; ib[q++] = k + W;
      ib[q++] = k + 1; ib[q++] = k + W + 1; ib[q++] = k + W;
    }
    if (mesh) { gl.deleteBuffer(mesh.vbo); gl.deleteBuffer(mesh.ibo); }
    const vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ib, gl.STATIC_DRAW);
    mesh = { key: keyOf(sp), vbo, ibo, count: ib.length, z, W, H, ms: Math.round(performance.now() - t0) };
    return mesh;
  }
  function ensureMesh(sp) {
    if (!initGL() || !photoReady()) return null;
    return mesh && mesh.key === keyOf(sp) ? mesh : buildRelief(sp);
  }

  // ---------- the text, as a picture ----------
  /* The text is HTML; a picture of it is an SVG of the same glyphs at the positions the browser set
     them (measured, kerning and justification included), with the face embedded so its width and
     contrast axes match. It is made once per layout, at idle: the text is laid out under every motif. */
  let fontURL = null;
  function fontData() {
    if (!fontURL) {
      const link = document.querySelector('link[rel="preload"][as="font"][href*="reckless"]');
      const href = link ? link.getAttribute('href') : 'assets/fonts/reckless-vf-latin.woff2';
      fontURL = fetch(href).then((r) => r.blob()).then((b) => new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(String(fr.result).replace(/^data:[^;,]*/, 'data:font/woff2'));
        fr.onerror = rej;
        fr.readAsDataURL(b);
      }));
      fontURL.catch(() => { fontURL = null; });
    }
    return fontURL;
  }
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let text = null, textKey = '', textJob = null;
  function textKeyOf(sp) { return keyOf(sp) + '|' + sp.fs + '|' + sp.lh + '|' + layer.querySelectorAll('.ln').length; }
  function measureText(sp) {
    const els = layer.querySelectorAll('.ln');
    if (!els.length) return null;
    const lr = layer.getBoundingClientRect();
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    els[0].firstElementChild.appendChild(probe);
    const baseOff = probe.getBoundingClientRect().top - els[0].getBoundingClientRect().top;
    probe.remove();
    const range = document.createRange();
    const lines = [];
    els.forEach((el) => {
      const base = parseFloat(el.style.top) + baseOff, out = [];
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node, prev = null;
      while ((node = walk.nextNode())) {
        const t = node.data;
        for (let i = 0; i < t.length; i++) {
          const c = t[i];
          if (/\s/.test(c)) { prev = null; continue; }
          range.setStart(node, i); range.setEnd(node, i + 1);
          const r = range.getBoundingClientRect();
          // f-ligatures (fi, fl, ff, ft…) stay one unit, so the font still forms them
          if (prev && /f$/.test(prev.c) && /[fijlt]/.test(c)) { prev.c += c; continue; }
          prev = { c, x: r.left - lr.left };
          out.push(prev);
        }
      }
      lines.push({ base, g: out });
    });
    const cs = getComputedStyle(els[0]);
    return { lines, cs: { size: cs.fontSize, weight: cs.fontWeight, stretch: cs.fontStretch, fvs: cs.fontVariationSettings, color: cs.color } };
  }
  /** make (or reuse) the picture of the text for this layout; resolves to it, or null */
  function prepareText(sp) {
    const key = textKeyOf(sp);
    if (text && textKey === key) return Promise.resolve(text);
    if (textJob && textJob.key === key) return textJob.p;
    const m = measureText(sp);
    if (!m) return Promise.resolve(null);
    const box = { x0: Math.floor(sp.x) - 4, y0: Math.floor(sp.top) - 4, w: Math.ceil(sp.Wf) + 8, h: Math.ceil(sp.H) + 8 };
    const p = fontData().then((font) => {
      const body = m.lines.map((l) => '<text>' + l.g.map((g) => `<tspan x="${g.x.toFixed(2)}" y="${l.base.toFixed(2)}">${esc(g.c)}</tspan>`).join('') + '</text>').join('');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box.w}" height="${box.h}" viewBox="${box.x0} ${box.y0} ${box.w} ${box.h}">` +
        `<style>@font-face{font-family:"TurnSerif";font-weight:100 900;font-stretch:50% 150%;src:url(${font}) format("woff2")}` +
        `text{font-family:"TurnSerif";font-size:${m.cs.size};font-weight:${m.cs.weight};font-stretch:${m.cs.stretch};` +
        `font-variation-settings:${m.cs.fvs};font-kerning:normal;fill:${m.cs.color}}</style>${body}</svg>`;
      const im = new Image();
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      return (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; })).then(() => {
        if (textJob && textJob.key !== key) return null;   // a newer layout overtook it
        text = { im, box }; textKey = key;
        return text;
      });
    }).catch(() => null).finally(() => { if (textJob && textJob.key === key) textJob = null; });
    textJob = { key, p };
    return p;
  }

  // ---------- pictures of a scene ----------
  /** the part of the stage a picture covers: what is on screen, and some more for the perspective */
  function sceneRect(sp) {
    const r = stage.getBoundingClientRect(), vh = window.innerHeight, m = vh * 0.3;
    let y0 = Math.max(sp.top - 4, -r.top - m);
    const y1 = Math.min(sp.top + sp.H + 4, vh - r.top + m);
    if (y1 - y0 < 24) return null;
    const x0 = Math.floor(sp.x) - 4, x1 = Math.ceil(sp.x + sp.Wf) + 4;
    const k = Math.min(Math.min(2, window.devicePixelRatio || 1), maxTex / (x1 - x0), maxTex / (y1 - y0));
    y0 = Math.round((y0 + r.top) * k) / k - r.top;   // on the screen's pixel grid, so at rest it is sharp
    return { x0, y0, w: x1 - x0, h: y1 - y0, k, sx: r.left, sy: r.top };
  }
  const pool = [];
  function paintScene(sp, rect, motifText, t) {
    const c2 = pool.pop() || document.createElement('canvas');
    c2.width = Math.ceil(rect.w * rect.k); c2.height = Math.ceil(rect.h * rect.k);
    const c = c2.getContext('2d');
    c.setTransform(rect.k, 0, 0, rect.k, -rect.x0 * rect.k, -rect.y0 * rect.k);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    // her photograph, cut where the page cuts it
    c.save();
    c.beginPath(); c.rect(sp.x - 2, rect.y0, sp.Xc - sp.x + 2, rect.h); c.clip();
    c.drawImage(img, sp.x, sp.top, sp.Wf, sp.H);
    c.restore();
    // her other half
    if (motifText) {
      if (!text) { pool.push(c2); return null; }
      c.drawImage(text.im, text.box.x0, text.box.y0, text.box.w, text.box.h);
    } else if (!(window.__strings && window.__strings.paint(c, rect.y0, rect.y0 + rect.h, t))) { pool.push(c2); return null; }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c2); } catch (e) { gl.deleteTexture(tex); pool.push(c2); return null; }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    pool.push(c2);
    return { tex, rect };
  }
  const textual = () => !window.__strings || window.__strings.textual;

  // ---------- drawing ----------
  const L = (() => { const v = [-0.35, -0.3, 0.88], l = Math.hypot(...v); return v.map((x) => x / l); })();
  function draw(sp, scenes) {
    const w = cvs.clientWidth || window.innerWidth, h = cvs.clientHeight || window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1), bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (cvs.width !== bw || cvs.height !== bh) { cvs.width = bw; cvs.height = bh; }
    gl.viewport(0, 0, bw, bh);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 24, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 24, 12);
    const r = stage.getBoundingClientRect();
    gl.uniform2f(U.uOff, r.left, r.top);
    gl.uniform2f(U.uView, w, h);
    gl.uniform1f(U.uD, PERSP * h);
    gl.uniform1f(U.uPivot, sp.Xc);
    gl.uniform3f(U.uL, L[0], L[1], L[2]);
    gl.uniform1f(U.uShade, SHADE);
    gl.uniform1i(U.uImg, 0);
    gl.activeTexture(gl.TEXTURE0);
    for (const s of scenes) {
      if (!s || !s.pic || s.alpha <= 0.002) continue;
      gl.clear(gl.DEPTH_BUFFER_BIT);   // each scene hides only its own far side
      const th = (s.theta * Math.PI) / 180, R = s.pic.rect;
      gl.uniform1f(U.uCos, Math.cos(th)); gl.uniform1f(U.uSin, Math.sin(th));
      gl.uniform1f(U.uPush, -s.push);
      gl.uniform1f(U.uAlpha, s.alpha);
      gl.uniform4f(U.uTex, R.x0, R.y0, R.w, R.h);
      gl.bindTexture(gl.TEXTURE_2D, s.pic.tex);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }
  }
  function show() {
    clearTimeout(hideT);
    cvs.hidden = false;
    cvs.classList.remove('is-leaving');
  }
  let hideT = 0;
  function hide(fade) {
    if (!cvs) return;
    clearTimeout(hideT);
    if (!fade) { cvs.hidden = true; cvs.classList.remove('is-leaving'); return; }
    cvs.classList.add('is-leaving');
    hideT = setTimeout(() => { cvs.hidden = true; cvs.classList.remove('is-leaving'); }, FADE_MS + 40);
  }
  const drop = (pic) => { if (pic && gl) gl.deleteTexture(pic.tex); };

  // ---------- a turn ----------
  let anim = null, pending = null, turnedT = 0;
  function setTurning(v) {
    if (v) { root.setAttribute('data-turning', v); return; }
    root.removeAttribute('data-turning');
    // the sound switch comes back quickly after a turn (motifs.css)
    root.setAttribute('data-turned', '');
    clearTimeout(turnedT);
    turnedT = setTimeout(() => root.removeAttribute('data-turned'), 1600);
  }
  /** Turn to motif id. apply(id) makes the switch on the page (it runs hidden, under the turn).
      Returns false when no turn can play; the caller then switches the plain way. */
  function play(id, dir, apply) {
    if (anim) { pending = { id, dir, apply }; return true; }
    const sp = window.__split;
    if (!sp || disabled || reduce.matches || isStill() || EDIT || !window.__strings) return false;
    if (!ensureMesh(sp)) return false;
    const rect = sceneRect(sp);
    if (!rect) return false;   // the hero is off screen: nothing to turn
    const out = paintScene(sp, rect, textual(), null);
    if (!out) return false;
    const now = performance.now();
    anim = { kind: 'switch', sp, dir: dir || 1, t0: now, out, in: null, inAt: null, held: null };
    setTurning('switch');
    show();
    draw(sp, scenes(now));
    // switch underneath, then picture the new motif as it will look when the turn has settled
    const end = now + OUT_MS * OVERLAP + IN_MS;
    const onMotif = () => {
      root.removeEventListener('strings:motif', onMotif);
      if (!anim || anim.kind !== 'switch') return;
      const go = () => {
        if (!anim || anim.kind !== 'switch') return;
        const sp2 = window.__split;
        if (keyOf(sp2) !== mesh.key) { finish(true); return; }
        const pic = paintScene(sp2, sceneRect(sp2) || rect, textual(), end / 1000);
        if (pic) anim.in = pic; else finish(true);
      };
      if (textual()) prepareText(window.__split).then(go); else go();
    };
    root.addEventListener('strings:motif', onMotif);
    apply(id);
    requestAnimationFrame(frame);
    return true;
  }
  /** the scenes at time now: the old one turning away, the new one turning in */
  function scenes(now) {
    const a = anim, t = (a.held != null ? a.held : now) - a.t0, list = [];
    if (a.out) {
      const p = clamp(t / OUT_MS, 0, 1), e = easeIn(p);
      list.push({ pic: a.out, theta: -a.dir * ANGLE * e, push: PUSH * e, alpha: 1 - smooth(0.15, 1, p) });
    }
    if (a.in) {
      if (a.inAt == null) a.inAt = Math.max(a.kind === 'intro' ? INTRO_DELAY : OUT_MS * OVERLAP, t);
      const dur = a.kind === 'intro' ? INTRO_MS : IN_MS;
      const p = clamp((t - a.inAt) / dur, 0, 1), e = easeOut(p);
      list.push({ pic: a.in, theta: a.dir * ANGLE * (1 - e), push: PUSH * (1 - e), alpha: smooth(0, 0.6, p) });
      a.done = p >= 1;
    }
    return list;
  }
  function frame(now) {
    const a = anim;
    if (!a) return;
    if (!gl) { finish(true); return; }
    const t = now - a.t0;
    // the new motif's picture did not come in time: give up and fade it in the plain way
    if (!a.in && t > (a.kind === 'intro' ? INTRO_WAIT : OUT_MS + WAIT_MS)) { finish(true); return; }
    draw(a.sp, scenes(now));
    if (a.done && a.held == null) { finish(false); return; }
    requestAnimationFrame(frame);
  }
  /** end the turn: hand back to the page (fallback: true when the turn was given up) */
  function finish(fallback) {
    const a = anim;
    anim = null;
    if (a) { drop(a.out); drop(a.in); }
    if (root.getAttribute('data-turning') === 'freeze') return;
    setTurning(null);
    if (fallback) {
      hide(false);
      fadeIn(a && a.kind === 'intro');
    } else hide(true);
    if (pending) {
      const p = pending;
      pending = null;
      requestAnimationFrame(() => { if (!window.__motifs || window.__motifs.current !== p.id) { if (!play(p.id, p.dir, p.apply)) p.apply(p.id, true); } });
    }
  }
  /** the plain way in: the photograph fades, the lines come back one by one (motifs.css) */
  function fadeIn(photo) {
    if (photo) {
      img.style.transition = 'none'; img.style.opacity = '0';
      void img.offsetWidth;
      img.style.transition = ''; img.style.opacity = '';
    }
    root.setAttribute('data-entering', '');
    setTimeout(() => root.removeAttribute('data-entering'), 2400);
  }

  // ---------- her first turn, on page load ----------
  let intro = !disabled && !reduce.matches && !isStill() && !EDIT && initGL();
  if (intro) setTurning('intro');   // before the first layout: the page's own fade-in waits under it
  function startIntro() {
    intro = false;
    const t0 = performance.now();
    const giveUp = () => { if (!anim && root.getAttribute('data-turning') === 'intro') { setTurning(null); fadeIn(true); } };
    const timer = setTimeout(giveUp, INTRO_WAIT);
    const decoded = photoReady() ? Promise.resolve() : (img.decode ? img.decode() : new Promise((res) => img.addEventListener('load', res, { once: true })));
    decoded.then(() => (textual() ? prepareText(window.__split) : null)).then(() => {
      clearTimeout(timer);
      if (root.getAttribute('data-turning') !== 'intro' || performance.now() - t0 > INTRO_WAIT) return giveUp();
      const sp = window.__split;
      const rect = sp && ensureMesh(sp) && sceneRect(sp);
      const pic = rect && paintScene(sp, rect, textual(), (performance.now() + INTRO_DELAY + INTRO_MS) / 1000);
      if (!pic) return giveUp();
      anim = { kind: 'intro', sp, dir: 1, t0: performance.now(), out: null, in: pic, inAt: null, held: null };
      show();
      draw(sp, scenes(anim.t0));
      requestAnimationFrame(frame);
    }).catch(() => { clearTimeout(timer); giveUp(); });
  }

  // ---------- each layout ----------
  let idleT = 0;
  root.addEventListener('split:layout', () => {
    const sp = window.__split;
    if (!sp) return;
    if (intro) { startIntro(); return; }
    // a new layout in the middle of a turn (the window resized): stop turning, show the page
    if (anim && mesh && keyOf(sp) !== mesh.key) finish(true);
    // get the relief and the picture of the text ready, so a switch starts at once
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1));
      idle(() => { if (anim || disabled || reduce.matches || isStill()) return; const s = window.__split; if (s && ensureMesh(s)) prepareText(s); });
    }, 250);
  });

  window.SplitTurn = {
    play,
    get busy() { return !!anim; },
  };
  /** tests and screenshots */
  window.__turn = {
    /** draw the scene as it is, turned by deg, and hold it (alpha: its opacity) */
    async freeze(deg = 20, alpha = 1) {
      const sp = window.__split;
      if (anim || !sp || !ensureMesh(sp)) return false;
      if (textual()) await prepareText(sp);
      const rect = sceneRect(sp), pic = rect && paintScene(sp, rect, textual(), null);
      if (!pic) return false;
      if (this._pic) drop(this._pic);
      this._pic = pic;
      setTurning('freeze');
      show();
      draw(sp, [{ pic, theta: deg, push: PUSH * Math.abs(deg) / ANGLE, alpha }]);
      return true;
    },
    release() { if (this._pic) { drop(this._pic); this._pic = null; } if (root.getAttribute('data-turning') === 'freeze') setTurning(null); hide(false); },
    /** hold a playing turn at ms from its start (screenshots of the middle of a turn); resume() lets it go */
    hold(ms) { if (anim) { anim.held = anim.t0 + ms; draw(anim.sp, scenes(performance.now())); } },
    resume() { if (anim) { anim.t0 += performance.now() - anim.held; anim.held = null; requestAnimationFrame(frame); } },
    play: (id, dir) => window.__motifs && window.__motifs.choose(id, dir),
    /** no more turns: switches fade the plain way */
    disable() { disabled = true; },
    get busy() { return !!anim; },
    get relief() { return mesh && { cols: mesh.W, rows: mesh.H, ms: mesh.ms }; },
    get textReady() { return !!text; },
    /** the relief as a grey picture (white: nearest), for a look at her depth */
    depthImage() {
      if (!mesh) return null;
      const { W, H, z } = mesh, c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d'), im = g.createImageData(W, H);
      let mx = 0;
      for (let k = 0; k < z.length; k++) mx = Math.max(mx, z[k]);
      for (let k = 0; k < z.length; k++) { const v = Math.round((255 * z[k]) / (mx || 1)); im.data.set([v, v, v, 255], 4 * k); }
      g.putImageData(im, 0, 0);
      return c.toDataURL();
    },
  };
})();
