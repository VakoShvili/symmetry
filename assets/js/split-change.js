/* Changing motif: how her drawn half gives way to another (Text, Silk, Shimmer). The photograph stays where
   it is; only the motif changes. Three ways, to compare (client review, 2026-12-22), chosen in the string
   settings ("When the motif changes", __strings.P.change) or with ?change=materials|revolve|strum:

   materials  each motif leaves and arrives its own way. Shimmer scatters like stardust and gathers back in;
              Silk's threads let go of the cut and slip off past her outline, and are drawn back out of the
              seam; Text's letters loosen and fall, and the new lines write themselves in from the cut. The way
              out is drawn here, on a canvas over the hero, from the old motif's own strings (a canvas motif's
              leave() in split-motifs.js; the text's glyphs from a picture of it); the way in is the new
              motif's own draw-in on the page (split-strings.js, motifs.css).
   revolve    her drawn half rolls round her body like a turntable: every row is a band round her from the
              cut to her outline, the old motif turns away round her side out of sight, and the new one comes
              round from behind the cut. The other way when you pick the previous motif.
   strum      a strum runs crown to hem; each string swings, and at the top of its swing it turns into the
              new motif, sounding the new instrument as it goes (when the sound is on).

   revolve and strum turn pictures of the two motifs in WebGL; at rest a picture is the page, so the hand-over
   at either end does not show. While a change plays, [data-changing] on the hero says which (motifs.css,
   split-strings.js). Falls back to the plain fade without WebGL, with reduced motion and with ?still.
   Tests: window.__change (end of this file). */
(function () {
  'use strict';
  const root = document.querySelector('[data-split]');
  const stage = root && root.querySelector('[data-stage]');
  const layer = root && root.querySelector('[data-text]');
  if (!root || !stage || !layer) return;

  // ---------- the knobs ----------
  const STYLES = ['materials', 'revolve', 'strum'];
  const MAT = { OUT: 1100 };                         // materials: the old motif's way out, ms (the new one starts after 280, split-strings.js)
  const REV = { OUT: 640, IN: 820, OVERLAP: 0.55 };  // revolve: turning away, turning in, and when the turn in starts (share of OUT)
  const STRUM = { SWEEP: 760, RING: 900, AMP: 0.9, HZ: 3, NOTES: 36 };   // crown to hem in SWEEP ms; each string swings RING ms, AMP line heights
  const WAIT_MS = 400;     // longest wait for the new motif's picture before giving up
  const FADE_MS = 120;     // the canvas hands back to the page
  const MARGIN = 0.3;      // pictures cover the screen and this much of its height above and below

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isStill = () => document.documentElement.classList.contains('still') || /[?&]still\b/.test(location.search);
  const EDIT = /[?&]edit\b/.test(location.search);
  const qs = (location.search.match(/[?&]change=(materials|revolve|strum)\b/) || [])[1];
  if (qs && window.__strings) window.__strings.P.change = qs;
  const style = () => { const v = window.__strings && window.__strings.P.change; return STYLES.includes(v) ? v : 'materials'; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const easeIn = (t) => t * t * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  function hash(a, b) {
    let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  const dpr = () => Math.min(2, window.devicePixelRatio || 1);

  // ---------- the text, as a picture ----------
  /* The text is HTML. Its picture is an SVG of the same glyphs at the positions the browser set them
     (measured: kerning and justification included), with the face embedded so its width and contrast axes
     match. Made at idle after each layout: the text is laid out under every motif. */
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
  let text = null, textJob = null;
  const textKey = (sp) => [sp.x, sp.top, sp.Wf, sp.H, sp.Xc, sp.fs, sp.lh].map((v) => (+v).toFixed(2)).join(',') + '|' + layer.querySelectorAll('.ln').length;
  /** every glyph of the text: where its line's baseline is, and where each glyph starts and how wide it is */
  function measureText() {
    const els = layer.querySelectorAll('.ln');
    if (!els.length) return null;
    const lr = layer.getBoundingClientRect();
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    els[0].firstElementChild.appendChild(probe);
    const baseOff = probe.getBoundingClientRect().top - els[0].getBoundingClientRect().top;
    probe.remove();
    const range = document.createRange(), lines = [];
    els.forEach((el, i) => {
      const base = parseFloat(el.style.top) + baseOff, g = [];
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node, prev = null;
      while ((node = walk.nextNode())) {
        const t = node.data;
        for (let j = 0; j < t.length; j++) {
          const c = t[j];
          if (/\s/.test(c)) { prev = null; continue; }
          range.setStart(node, j); range.setEnd(node, j + 1);
          const r = range.getBoundingClientRect();
          // f-ligatures (fi, fl, ff, ft…) stay one unit, so the font still forms them
          if (prev && /f$/.test(prev.c) && /[fijlt]/.test(c)) { prev.c += c; prev.w = r.right - lr.left - prev.x; continue; }
          prev = { c, x: r.left - lr.left, w: r.width };
          g.push(prev);
        }
      }
      lines.push({ i, base, g });
    });
    const cs = getComputedStyle(els[0]);
    return { lines, fs: parseFloat(cs.fontSize), cs: { size: cs.fontSize, weight: cs.fontWeight, stretch: cs.fontStretch, fvs: cs.fontVariationSettings, color: cs.color } };
  }
  /** make (or reuse) the picture of the text for this layout; resolves to it, or null */
  function prepareText(sp) {
    const key = textKey(sp);
    if (text && text.key === key) return Promise.resolve(text);
    if (textJob && textJob.key === key) return textJob.p;
    const m = measureText();
    if (!m) return Promise.resolve(null);
    const box = { x0: Math.floor(sp.x) - 4, y0: Math.floor(sp.top) - 4, w: Math.ceil(sp.Wf) + 8, h: Math.ceil(sp.H) + 8 };
    const p = fontData().then((font) => {
      const body = m.lines.map((l) => '<text>' + l.g.map((g) => `<tspan x="${g.x.toFixed(2)}" y="${l.base.toFixed(2)}">${esc(g.c)}</tspan>`).join('') + '</text>').join('');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box.w}" height="${box.h}" viewBox="${box.x0} ${box.y0} ${box.w} ${box.h}">` +
        `<style>@font-face{font-family:"ChangeSerif";font-weight:100 900;font-stretch:50% 150%;src:url(${font}) format("woff2")}` +
        `text{font-family:"ChangeSerif";font-size:${m.cs.size};font-weight:${m.cs.weight};font-stretch:${m.cs.stretch};` +
        `font-variation-settings:${m.cs.fvs};font-kerning:normal;fill:${m.cs.color}}</style>${body}</svg>`;
      const im = new Image();
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      return (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; })).then(() => {
        if (textJob && textJob.key !== key) return null;   // a newer layout overtook it
        text = { key, im, box, lines: m.lines, fs: m.fs };
        return text;
      });
    }).catch(() => null).finally(() => { if (textJob && textJob.key === key) textJob = null; });
    textJob = { key, p };
    return p;
  }

  // ---------- pictures of her drawn half ----------
  /** the part of the stage a picture covers: her drawn half, on screen and some way above and below */
  function viewRect(sp) {
    const r = stage.getBoundingClientRect(), vh = window.innerHeight, m = vh * MARGIN;
    let y0 = Math.max(sp.top - 8, -r.top - m);
    const y1 = Math.min(sp.top + sp.H + 8, vh - r.top + m);
    if (y1 - y0 < 24) return null;
    const x0 = Math.floor(sp.Xc) - 4, x1 = Math.ceil(sp.x + sp.Wf) + 24;
    const k = Math.min(dpr(), 4096 / (x1 - x0), 4096 / (y1 - y0));
    y0 = Math.round((y0 + r.top) * k) / k - r.top;   // on the screen's pixel grid, so at rest it is sharp
    return { x0, y0, w: x1 - x0, h: y1 - y0, k };
  }
  /** a picture of the drawn half as it is now (canvas motifs at clock t), or null */
  function picture(rect, isText, t) {
    const c2 = document.createElement('canvas');
    c2.width = Math.ceil(rect.w * rect.k); c2.height = Math.ceil(rect.h * rect.k);
    const c = c2.getContext('2d');
    c.setTransform(rect.k, 0, 0, rect.k, -rect.x0 * rect.k, -rect.y0 * rect.k);
    if (isText) {
      if (!text) return null;
      c.drawImage(text.im, text.box.x0, text.box.y0, text.box.w, text.box.h);
    } else if (!(window.__strings && window.__strings.paint(c, rect.y0, rect.y0 + rect.h, t))) return null;
    return c2;
  }
  const isTextNow = () => !window.__strings || !window.__strings.scene.motif;

  // ---------- the canvases over the hero ----------
  function overlay(kind) {
    const c = document.createElement('canvas');
    c.className = 'split__change split__change--' + kind;
    c.setAttribute('aria-hidden', 'true');
    c.hidden = true;
    stage.appendChild(c);
    return c;
  }
  function fit(c) {
    const w = c.clientWidth || window.innerWidth, h = c.clientHeight || window.innerHeight, d = dpr();
    const bw = Math.round(w * d), bh = Math.round(h * d);
    if (c.width !== bw || c.height !== bh) { c.width = bw; c.height = bh; }
    return { w, h, d };
  }
  function show(c) { c.hidden = false; c.classList.remove('is-leaving'); }
  function hide(c, fade) {
    if (!c || c.hidden) return;
    if (!fade) { c.hidden = true; return; }
    c.classList.add('is-leaving');
    setTimeout(() => { if (c.classList.contains('is-leaving')) { c.hidden = true; c.classList.remove('is-leaving'); } }, FADE_MS + 40);
  }

  // ---------- materials: the old motif's own way out, on a 2D canvas ----------
  let c2d = null, g2d = null;
  /** the text's way out: its letters loosen and fall, tumbling a little and fading; crown first */
  function leaveText(c, o, p, order, vy0, vy1) {
    const T = (p * MAT.OUT) / 1000, k = o.rect.k, asc = o.fs * 0.98, desc = o.fs * 0.36, h = asc + desc;
    const base = c.getTransform();
    for (const l of o.lines) {
      if (l.base < vy0 - h || l.base > vy1 + h || l.base < o.rect.y0 + asc || l.base > o.rect.y0 + o.rect.h - desc) continue;
      const ord = order(l.base);
      for (let j = 0; j < l.g.length; j++) {
        const g = l.g[j], tau = T - (ord * 0.42 + hash(l.i, j) * 0.18);
        const sx = (g.x - o.rect.x0) * k, sy = (l.base - asc - o.rect.y0) * k;
        if (tau <= 0) { c.drawImage(o.bmp, sx, sy, g.w * k, h * k, g.x, l.base - asc, g.w, h); continue; }
        const a = 1 - smooth(0.04, 0.5, tau);
        if (a <= 0) continue;
        const dy = 0.5 * 1400 * tau * tau, dx = (hash(j, l.i + 7) - 0.5) * 70 * tau, rot = (hash(l.i + 3, j * 3) - 0.5) * 3.2 * tau;
        const cx = g.x + g.w / 2 + dx, cy = l.base - asc / 2 + dy, cs = Math.cos(rot), sn = Math.sin(rot);
        c.globalAlpha = a;
        c.setTransform(base.a * cs, base.a * sn, -base.a * sn, base.a * cs, base.e + cx * base.a, base.f + cy * base.a);
        c.drawImage(o.bmp, sx, sy, g.w * k, h * k, -g.w / 2, -asc / 2, g.w, h);
      }
    }
    c.setTransform(base);
    c.globalAlpha = 1;
  }
  function drawMaterials(a, now) {
    const p = clamp(((a.held != null ? a.held : now) - a.t0) / MAT.OUT, 0, 1);
    const { w, h, d } = fit(c2d), c = g2d;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c2d.width, c2d.height);
    const r = stage.getBoundingClientRect();
    c.setTransform(d, 0, 0, d, r.left * d, r.top * d);
    const vy0 = -r.top - 40, vy1 = h - r.top + 40, span = Math.max(1, vy1 - vy0);
    const order = (y) => clamp((y - vy0) / span, 0, 1);
    const o = a.old;
    // nothing crosses the cut onto her photograph
    const sp = window.__split;
    c.save();
    if (sp) { c.beginPath(); c.rect(sp.Xc - 0.5, vy0 - 400, 1e5, span + 800); c.clip(); }
    if (o.text) leaveText(c, o, p, order, vy0, vy1);
    else {
      const env = { t: o.t, P: o.P, geo: o.geo, u: () => 0, vel: () => 0, reveal: () => 1, arrival: null,
        near: (s, m = 0) => s.base >= vy0 - m && s.base <= vy1 + m, order: (s) => order(s.base) };
      o.motif.leave(c, o.S, env, p);
    }
    c.restore();
    void w;
    return p >= 1;
  }

  // ---------- revolve and strum: pictures turned in WebGL ----------
  let gl = null, prog = null, U = {}, cgl = null, disabled = false, mesh = null;
  const VS = `
    attribute vec2 aPos; attribute float aR;
    uniform float uMode, uXc, uPhi, uT, uY0, uY1, uSweep, uAmp, uHz;
    uniform vec2 uOff, uView; uniform vec4 uTex;
    varying vec2 vUV; varying float vA, vMix;
    void main() {
      vec2 p = aPos;
      float u = clamp((aPos.x - uXc) / max(aR, 1.0), 0.0, 1.0);
      vA = 1.0; vMix = 0.0;
      if (uMode < 0.5) {
        // revolve: the row is a band round her, from the cut (front) to her outline (her side)
        float a = asin(u) + uPhi;
        p.x = uXc + aR * sin(clamp(a, 0.0, 1.5707964));
        vA = (a < -0.0005 || a > 1.5712963) ? 0.0 : smoothstep(0.0, 0.45, cos(a));
      } else {
        // strum: crown to hem, each string swings (tied at both ends) and turns at the top of its swing
        float o = clamp((aPos.y - uY0) / max(uY1 - uY0, 1.0), 0.0, 1.0);
        float tau = (uT - o * uSweep) / 1000.0, t = max(tau, 0.0);
        p.y += uAmp * sin(3.14159265 * u) * sin(6.2831853 * uHz * t) * exp(-3.0 * t) * step(0.0, tau);
        vMix = smoothstep(0.03, 0.12, tau);
      }
      vec2 s = p + uOff;
      gl_Position = vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, 0.0, 1.0);
      vUV = (aPos - uTex.xy) / uTex.zw;
    }`;
  const FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform sampler2D uA, uB; uniform float uMode, uAlpha;
    varying vec2 vUV; varying float vA, vMix;
    void main() {
      if (vUV.x < 0.0 || vUV.y < 0.0 || vUV.x > 1.0 || vUV.y > 1.0) discard;
      vec4 c = texture2D(uA, vUV);
      if (uMode > 0.5) c = mix(c, texture2D(uB, vUV), vMix);
      gl_FragColor = c * vA * uAlpha;
    }`;
  function initGL() {
    if (gl) return true;
    if (disabled) return false;
    cgl = overlay('gl');
    const o = { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, stencil: false };
    try { gl = cgl.getContext('webgl', o) || cgl.getContext('experimental-webgl', o); } catch (e) { gl = null; }
    if (!gl) { disabled = true; return false; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS);
    if (!v || !f) { gl = null; disabled = true; return false; }
    prog = gl.createProgram();
    gl.attachShader(prog, v); gl.attachShader(prog, f);
    gl.bindAttribLocation(prog, 0, 'aPos'); gl.bindAttribLocation(prog, 1, 'aR');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; disabled = true; return false; }
    ['uMode', 'uXc', 'uPhi', 'uT', 'uY0', 'uY1', 'uSweep', 'uAmp', 'uHz', 'uOff', 'uView', 'uTex', 'uA', 'uB', 'uAlpha'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    cgl.addEventListener('webglcontextlost', (e) => { e.preventDefault(); disabled = true; gl = null; mesh = null; finish(true); });
    return true;
  }
  const meshKey = (sp) => [sp.x, sp.top, sp.Wf, sp.H, sp.Xc].map((v) => (+v).toFixed(1)).join(',');
  /** a grid over her drawn half; each point knows how far her outline is from the cut at its height */
  function ensureMesh(sp) {
    if (!initGL()) return null;
    if (mesh && mesh.key === meshKey(sp)) return mesh;
    const x0 = sp.Xc - 4, x1 = sp.x + sp.Wf + 24, y0 = sp.top - 8, y1 = sp.top + sp.H + 8;
    const nc = 72, nr = clamp(Math.round((y1 - y0) / 4), 40, 860), W = nc + 1, H = nr + 1;
    const vb = new Float32Array(W * H * 3);
    for (let j = 0; j < H; j++) {
      const y = y0 + ((y1 - y0) * j) / nr, r = sp.rightAt(y, y), R = r == null ? 0 : Math.max(0, r - sp.Xc);
      for (let i = 0; i < W; i++) { const o = (j * W + i) * 3; vb[o] = x0 + ((x1 - x0) * i) / nc; vb[o + 1] = y; vb[o + 2] = R; }
    }
    const ib = new Uint16Array(nc * nr * 6);
    let q = 0;
    for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) {
      const k = j * W + i;
      ib[q++] = k; ib[q++] = k + 1; ib[q++] = k + W; ib[q++] = k + 1; ib[q++] = k + W + 1; ib[q++] = k + W;
    }
    if (mesh) { gl.deleteBuffer(mesh.vbo); gl.deleteBuffer(mesh.ibo); }
    const vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ib, gl.STATIC_DRAW);
    mesh = { key: meshKey(sp), vbo, ibo, count: ib.length };
    return mesh;
  }
  function upload(canvas) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); } catch (e) { gl.deleteTexture(tex); return null; }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }
  /** passes: [{ tex, texB?, phi?, alpha }] */
  function drawGL(a, passes, strumT) {
    const { w, h } = fit(cgl);
    gl.viewport(0, 0, cgl.width, cgl.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8);
    const r = stage.getBoundingClientRect(), R = a.rect, sp = a.sp;
    gl.uniform2f(U.uOff, r.left, r.top);
    gl.uniform2f(U.uView, w, h);
    gl.uniform1f(U.uXc, sp.Xc);
    gl.uniform4f(U.uTex, R.x0, R.y0, R.w, R.h);
    gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1);
    gl.uniform1f(U.uMode, a.style === 'strum' ? 1 : 0);
    if (a.style === 'strum') {
      gl.uniform1f(U.uT, strumT);
      gl.uniform1f(U.uY0, -r.top); gl.uniform1f(U.uY1, h - r.top);
      gl.uniform1f(U.uSweep, STRUM.SWEEP);
      gl.uniform1f(U.uAmp, STRUM.AMP * sp.lh);
      gl.uniform1f(U.uHz, STRUM.HZ);
    }
    for (const ps of passes) {
      if (!ps.tex || ps.alpha <= 0.002) continue;
      gl.uniform1f(U.uPhi, ps.phi || 0);
      gl.uniform1f(U.uAlpha, ps.alpha);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ps.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ps.texB || ps.tex);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }
  }
  const HALF = Math.PI / 2;
  function drawRevolve(a, now) {
    const t = (a.held != null ? a.held : now) - a.t0;
    const po = clamp(t / REV.OUT, 0, 1), passes = [];
    passes.push({ tex: a.a, phi: a.dir * HALF * easeIn(po), alpha: 1 - smooth(0.6, 1, po) });
    let done = false;
    if (a.b) {
      if (a.inAt == null) a.inAt = Math.max(REV.OUT * REV.OVERLAP, t);
      const pi = clamp((t - a.inAt) / REV.IN, 0, 1);
      passes.push({ tex: a.b, phi: -a.dir * HALF * (1 - easeOut(pi)), alpha: smooth(0, 0.25, pi) });
      done = pi >= 1;
    }
    drawGL(a, passes);
    return done;
  }
  function drawStrum(a, now) {
    if (!a.b) { drawGL(a, [{ tex: a.a, alpha: 1 }], -1e6); return false; }
    const t = (a.held != null ? a.held : now) - a.started;
    drawGL(a, [{ tex: a.a, texB: a.b, alpha: 1 }], t);
    return t >= STRUM.SWEEP + STRUM.RING;
  }
  /** the strum sounds: the new motif's strings in turn, crown to hem, as each turns (no more than NOTES of them) */
  function ringStrum() {
    const api = window.__strings, S = api && api.scene.S;
    if (!S || !S.length) return;
    const r = stage.getBoundingClientRect(), y0 = -r.top, y1 = window.innerHeight - r.top;
    const seen = S.filter((s) => s.base >= y0 && s.base <= y1);
    const step = Math.max(1, Math.ceil(seen.length / STRUM.NOTES));
    seen.forEach((s, k) => {
      if (k % step) return;
      const o = clamp((s.base - y0) / (y1 - y0), 0, 1);
      api.ring(s.i, 0.42, (o * STRUM.SWEEP + 60) / 1000);
    });
  }

  // ---------- a change ----------
  let anim = null, pending = null, changedT = 0;
  function setChanging(v) {
    if (v) { root.setAttribute('data-changing', v); return; }
    root.removeAttribute('data-changing');
    root.removeAttribute('data-arrived');
    // the sound switch comes back quickly after a change (motifs.css)
    root.setAttribute('data-changed', '');
    clearTimeout(changedT);
    changedT = setTimeout(() => root.removeAttribute('data-changed'), 1600);
  }
  /** Change to motif id, turning dir (1: the next one, -1: the previous). apply(id, how) makes the switch on the
      page ('write': the text writes itself in; 'none': no way in of its own). Returns false when no change can
      play here; the caller then switches the plain way. */
  function play(id, dir, apply) {
    if (anim) { pending = { id, dir, apply }; return true; }
    const sp = window.__split, api = window.__strings;
    if (!sp || !api || disabled || reduce.matches || isStill() || EDIT) return false;
    const rect = viewRect(sp);
    if (!rect) return false;   // the hero is off screen: nothing to see
    const st = style(), sc = api.scene, wasText = !sc.motif, now = performance.now();
    if (wasText && (!text || text.key !== textKey(sp))) return false;   // its picture isn't ready yet
    if (st === 'materials') {
      let old;
      if (wasText) {
        const bmp = picture(rect, true, null);
        if (!bmp) return false;
        old = { text: true, bmp, rect, lines: text.lines, fs: text.fs };
      } else {
        if (!sc.motif.leave) return false;
        old = { motif: sc.motif, S: sc.S, t: sc.t, geo: sc.geo, P: sc.P };
      }
      if (!c2d) { c2d = overlay('2d'); g2d = c2d.getContext('2d'); }
      anim = { style: st, dir, t0: now, id, old };
      setChanging('materials');
      show(c2d);
      drawMaterials(anim, now);
      const onMotif = () => { root.removeEventListener('strings:motif', onMotif); root.setAttribute('data-arrived', ''); };
      root.addEventListener('strings:motif', onMotif);
      apply(id, 'write');
    } else {
      if (!ensureMesh(sp)) return false;
      const pic = picture(rect, wasText, null), tex = pic && upload(pic);
      if (!tex) return false;
      anim = { style: st, dir, t0: now, id, sp, rect, a: tex, b: null, inAt: null, started: null, held: null };
      setChanging(st);
      show(cgl);
      if (st === 'revolve') drawRevolve(anim, now); else drawStrum(anim, now);
      // switch underneath, then picture the new motif as it will look when the change has settled
      const end = now + (st === 'revolve' ? REV.OUT * REV.OVERLAP + REV.IN : STRUM.SWEEP + STRUM.RING + 60);
      const onMotif = () => {
        root.removeEventListener('strings:motif', onMotif);
        const go = () => {
          if (!anim || anim.a !== tex) return;
          const sp2 = window.__split;
          if (meshKey(sp2) !== mesh.key) { finish(true); return; }
          const pic2 = picture(anim.rect, isTextNow(), end / 1000), tex2 = pic2 && upload(pic2);
          if (!tex2) { finish(true); return; }
          anim.b = tex2;
          if (st === 'strum') { anim.started = performance.now(); ringStrum(); }
        };
        if (isTextNow()) prepareText(window.__split).then(go); else go();
      };
      root.addEventListener('strings:motif', onMotif);
      apply(id, 'none');
    }
    requestAnimationFrame(frame);
    return true;
  }
  function frame(now) {
    const a = anim;
    if (!a) return;
    let done;
    if (a.style === 'materials') done = drawMaterials(a, now);
    else {
      if (!gl) { finish(true); return; }
      // the new motif's picture didn't come in time: give up, show the page
      if (!a.b && now - a.t0 > (a.style === 'revolve' ? REV.OUT : 0) + WAIT_MS) { finish(true); return; }
      done = a.style === 'revolve' ? drawRevolve(a, now) : drawStrum(a, now);
    }
    if (done && a.held == null) { finish(false); return; }
    requestAnimationFrame(frame);
  }
  /** end the change and hand back to the page (fallback: true when it was given up) */
  function finish(fallback) {
    const a = anim;
    anim = null;
    if (a && gl) { if (a.a) gl.deleteTexture(a.a); if (a.b) gl.deleteTexture(a.b); }
    setChanging(null);
    hide(c2d, false);
    hide(cgl, !fallback);
    if (pending) {
      const p = pending;
      pending = null;
      requestAnimationFrame(() => {
        if (window.__motifs && window.__motifs.current === p.id) return;
        if (!play(p.id, p.dir, p.apply)) p.apply(p.id, 'fade');
      });
    }
  }

  // ---------- each layout: get the text's picture ready, so a change starts at once ----------
  let idleT = 0;
  root.addEventListener('split:layout', () => {
    const sp = window.__split;
    if (!sp) return;
    if (anim && anim.style !== 'materials' && mesh && meshKey(sp) !== mesh.key) finish(true);   // the window resized mid-change
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1));
      idle(() => { if (!anim && !reduce.matches && !isStill() && window.__split) prepareText(window.__split); });
    }, 250);
  });

  window.SplitChange = {
    play,
    get busy() { return !!anim; },
    get style() { return style(); },
    styles: STYLES,
  };
  /** tests and screenshots */
  window.__change = {
    /** hold a playing change at ms from its start; resume() lets it go. With materials, the new motif's way in
        runs on the page: __strings.seekReveal(ms) and the text's CSS animations hold that */
    hold(ms) { if (anim) { anim.held = (anim.style === 'strum' ? anim.started || anim.t0 : anim.t0) + ms; frame(performance.now()); } },
    resume() { if (anim && anim.held != null) { const base = anim.style === 'strum' ? 'started' : 't0'; anim[base] += performance.now() - anim.held; anim.held = null; requestAnimationFrame(frame); } },
    /** draw the materials way out at progress p (0–1) and hold it; release() clears it */
    async leaveAt(p) {
      const sp = window.__split, api = window.__strings;
      if (anim || !sp || !api) return false;
      if (isTextNow()) await prepareText(sp);
      const rect = viewRect(sp), sc = api.scene;
      let old;
      if (!sc.motif) { const bmp = rect && picture(rect, true, null); if (!bmp) return false; old = { text: true, bmp, rect, lines: text.lines, fs: text.fs }; }
      else old = { motif: sc.motif, S: sc.S, t: sc.t, geo: sc.geo, P: sc.P };
      if (!c2d) { c2d = overlay('2d'); g2d = c2d.getContext('2d'); }
      root.setAttribute('data-changing', 'materials');
      show(c2d);
      drawMaterials({ t0: performance.now() - p * MAT.OUT, old }, performance.now());
      return true;
    },
    release() { if (!anim) { root.removeAttribute('data-changing'); hide(c2d, false); hide(cgl, false); } },
    disable() { disabled = true; },
    get busy() { return !!anim; },
    get textReady() { return !!text; },
  };
})();
