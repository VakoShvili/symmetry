/* Changing motif: how her drawn half gives way to another (Text, Silk, Shimmer). The photograph stays where
   it is; only the motif changes. Two ways (client review, 2026-12-22), set in __strings.P.change (DEFAULTS in
   split-strings.js) or with ?change=materials|revolve (Shimmer's way out: P.shimmerChange, ?shimmer=pixie|breeze).
   The panel's controls for these were removed once the client had chosen:

   materials  a sweep runs along every row from the cut to her outline, crown first, measured from her outline so
              every motif is passed at the same x at the same moment. The old motif leaves its own way as the
              sweep passes, and the new one follows a gap behind, so the two never overlap:
                Silk     each thread shrinks along its own path towards her outline;
                Shimmer  Breeze (the specks let go and drift away, up and to the right, as dust, fading) or
                         Pixie dust (a puff blown off a palm that streams away, swirling, its glitter flickering):
                         P.shimmerChange. What is left of it fades as the new motif comes near (roomFor);
                Text     a reveal wipe, as GSAP's mask reveals: each line is wiped away from the cut by a hard
                         edge that runs with the sweep, and arriving, wiped on behind it.
              The way out is drawn on a canvas over the hero, from the old motif's own strings (a canvas motif's
              leave() in split-motifs.js) or the text (from a picture of it). A canvas motif arriving is revealed
              on the page (__strings.revealWith); the text arriving is drawn here until it is whole. The page is
              handed back as soon as the new motif is in; what is left of the old one floats on over it.
   revolve    her drawn half rolls round her body like a turntable: every row is a band round her from the
              cut to her outline, the old motif turns away round her side out of sight, and the new one comes
              round from behind the cut. The other way when you pick the previous motif. Pictures of the two
              motifs, turned in WebGL; at rest a picture is the page, so the hand-over does not show.

   While a change plays, [data-changing] on the hero says which (motifs.css, split-strings.js). Falls back to
   the plain fade without WebGL, with reduced motion and with ?still. Tests: window.__change (end of file). */
(function () {
  'use strict';
  const root = document.querySelector('[data-split]');
  const stage = root && root.querySelector('[data-stage]');
  const layer = root && root.querySelector('[data-text]');
  if (!root || !stage || !layer) return;

  // ---------- the knobs ----------
  const STYLES = ['materials', 'revolve'];
  // materials, by the motif leaving: the sweep from the cut to her outline, ms; the gap the new motif keeps behind
  // it, ms (or by the pair, PAIR), so the two never overlap and the old one's vanishing
  // edge shows; and how long anything of the old one lingers once the sweep has passed (Shimmer's dust)
  // (Shimmer's by its way out: breeze or pixie dust)
  const SWEEP = { article: 1600, silk: 1500, shimmer: { breeze: 1500, pixie: 1500 } };
  const GAP = { article: 260, silk: 0, shimmer: { breeze: 550, pixie: 520 } };
  // between a pair: the text and the silk, either way, keep no gap in time but a space of 4px between their edges
  // (client: none at first, then 140 ms, too much: "tiny, like 4px"). A gap in time widens as the sweep speeds up;
  // a space stays the same
  const PAIR = { 'article>silk': { gap: 0, px: 4 }, 'silk>article': { gap: 0, px: 4 } };
  const LINGER = { article: 0, silk: 0, shimmer: { breeze: 1400, pixie: 1800 } };
  const FEATHER = 0;       // px: the soft edge of the text's wipe; 0, a hard edge (client: the 22px fade distracted)
  const LAG = 0.45;        // how far down the screen the sweep has got before the last row starts: crown first
  const REV = { OUT: 640, IN: 820, OVERLAP: 0.55 };  // revolve: turning away, turning in, and when the turn in starts (share of OUT)
  const WAIT_MS = 400;     // longest wait for the new motif's picture before giving up
  const FADE_MS = 120;     // the canvas hands back to the page
  const MARGIN = 0.3;      // pictures cover the screen and this much of its height above and below

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isStill = () => document.documentElement.classList.contains('still') || /[?&]still\b/.test(location.search);
  const EDIT = /[?&]edit\b/.test(location.search);
  const qs = (location.search.match(/[?&]change=(materials|revolve)\b/) || [])[1];
  if (qs && window.__strings) window.__strings.P.change = qs;
  const qsWay = (location.search.match(/[?&]shimmer=(breeze|pixie)\b/) || [])[1];
  if (qsWay && window.__strings) window.__strings.P.shimmerChange = qsWay;
  const style = () => { const v = window.__strings && window.__strings.P.change; return STYLES.includes(v) ? v : 'materials'; };
  const shimmerWay = () => (window.__strings && window.__strings.P.shimmerChange === 'breeze' ? 'breeze' : 'pixie');
  const knob = (k, from, way) => (typeof k[from] === 'object' ? k[from][way] : k[from]);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const easeIn = (t) => t * t * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeIO = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
  const dpr = () => Math.min(2, window.devicePixelRatio || 1);
  /** how far the sweep has got along a row at screen position o (0 at the top, 1 at the bottom), el ms in */
  const frontQ = (o, el, sw) => easeIO(clamp((el / sw - o * LAG) / (1 - LAG), 0, 1));
  /** ms since the sweep passed a fraction u of that row (negative before) */
  const since = (o, u, el, sw) => el - (o * LAG + (Math.acos(clamp(1 - 2 * u, -1, 1)) / Math.PI) * (1 - LAG)) * sw;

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
        `font-variation-settings:${m.cs.fvs};font-kerning:normal;fill:${m.cs.color};` +
        // smoothed as the page's text is (site.css), or macOS draws the picture heavier than the page
        `-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}</style>${body}</svg>`;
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

  // ---------- materials: the sweep, drawn on a 2D canvas ----------
  let c2d = null, g2d = null;
  /** the screen as the sweep sees it: crown first, by each row's place on screen */
  function view(h) {
    const r = stage.getBoundingClientRect(), vy0 = -r.top - 40, vy1 = (h || window.innerHeight) - r.top + 40, span = Math.max(1, vy1 - vy0);
    return { r, vy0, vy1, order: (y) => clamp((y - vy0) / span, 0, 1) };
  }
  /** Her outline at every height on screen: the sweep runs from the cut to it, so every motif (silk rows, text
      lines, shimmer specks) is passed at the same x at the same moment, whatever its own row's length */
  function field(V) {
    const sp = window.__split, y0 = Math.floor(V.vy0 - 500), step = 2, n = Math.ceil((V.vy1 - V.vy0 + 1000) / step), R = new Float32Array(n);
    for (let i = 0; i < n; i++) { const y = y0 + i * step, r = sp.rightAt(y, y); R[i] = r == null ? 0 : Math.max(0, r - sp.Xc); }
    return { Xc: sp.Xc, R: (y) => R[clamp(Math.round((y - y0) / step), 0, n - 1)] };
  }
  /** where the sweep is at height y, el ms in (x, stage px). With a space between the two (a.px), the old motif's
      edge runs that far past her outline and the new one's keeps that far behind it (inn), so it ends on her
      outline */
  const edgeAt = (a, y, el, inn) => a.F.Xc + (a.F.R(y) + a.px) * frontQ(a.V.order(y), el, a.sw) - (inn ? a.px : 0);
  /** ms since the sweep passed x at height y (negative before) */
  function sinceAt(a, x, y, el) {
    const R = a.F.R(y);
    return R > 0 ? since(a.V.order(y), clamp((x - a.F.Xc) / (R + a.px), 0, 1), el, a.sw) : el - a.sw;
  }
  /** the text, line by line, ready to draw from a picture of it */
  function textBlock(rect) {
    const bmp = picture(rect, true, null), sp = window.__split;
    if (!bmp || !sp) return null;
    const fs = text.fs, lh = sp.lh || fs * 1.1;
    return { bmp, rect, k: rect.k, asc: lh * 0.78, h: lh,
      lines: text.lines.map((l) => {
        const g0 = l.g[0], z = l.g[l.g.length - 1];
        return g0 ? { base: l.base, x0: g0.x - 2, x1: z.x + z.w + 2 } : null;
      }).filter(Boolean) };
  }
  /* The text's reveal wipe, as GSAP's mask reveals do: each line is wiped by an edge that runs with the sweep.
     Leaving, the line is wiped away from the cut; arriving, it is wiped on behind the sweep. Drawn line by line
     on a layer of its own; the edge is hard (FEATHER 0), or soft, cut with a gradient. */
  let tl = null, tg = null;
  function wipeText(c, a, B, el, out) {
    const V = a.V, { d } = fit(c2d);
    if (!tl) { tl = document.createElement('canvas'); tg = tl.getContext('2d'); }
    if (tl.width !== c2d.width || tl.height !== c2d.height) { tl.width = c2d.width; tl.height = c2d.height; }
    tg.setTransform(1, 0, 0, 1, 0, 0);
    tg.clearRect(0, 0, tl.width, tl.height);
    tg.setTransform(d, 0, 0, d, V.r.left * d, V.r.top * d);
    const k = B.k, R = B.rect;
    for (const l of B.lines) {
      const top = l.base - B.asc;
      if (top + B.h < V.vy0 || top > V.vy1 || top < R.y0 || top + B.h > R.y0 + R.h) continue;
      // the edge: leaving, it starts a feather short of the cut and ends at her outline; arriving, it runs a
      // feather past her outline, so at either end the line is whole or gone. A space between the two (a.px):
      // leaving runs that much further, arriving keeps that far behind
      const Rr = a.F.R(l.base), q = frontQ(V.order(l.base), el, a.sw);
      const e = out ? a.F.Xc - FEATHER + (Rr + FEATHER + a.px) * q : a.F.Xc + (Rr + FEATHER + a.px) * q - a.px;
      if (out ? e >= l.x1 + FEATHER : e <= l.x0) continue;
      tg.globalCompositeOperation = 'source-over';
      tg.drawImage(B.bmp, (l.x0 - R.x0) * k, (top - R.y0) * k, (l.x1 - l.x0) * k, B.h * k, l.x0, top, l.x1 - l.x0, B.h);
      tg.globalCompositeOperation = 'destination-out';
      if (FEATHER > 0) {
        const gr = out ? tg.createLinearGradient(e, 0, e + FEATHER, 0) : tg.createLinearGradient(e - FEATHER, 0, e, 0);
        gr.addColorStop(0, out ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0)');
        gr.addColorStop(1, out ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,1)');
        tg.fillStyle = gr;
      } else tg.fillStyle = '#000';
      if (out) tg.fillRect(l.x0 - 1, top, e + FEATHER - l.x0 + 1, B.h);
      else tg.fillRect(e - FEATHER, top, l.x1 - e + FEATHER + 1, B.h);
    }
    tg.globalCompositeOperation = 'source-over';
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(tl, 0, 0);
    c.restore();
  }
  /** How clear of the new motif a point is (0–1): what is left of the old one (Shimmer's dust) fades out as the
      new one comes near it, so the two never overlap */
  const roomFor = (a, elIn) => (x, y) => (a.F.R(y) > 0 ? smooth(edgeAt(a, y, elIn, true) + 2, edgeAt(a, y, elIn, true) + 28, x) : 1);
  /** a frame of the sweep; returns how far in it is, ms */
  function drawMaterials(a, now) {
    const el = (a.held != null ? a.held : now) - a.t0;
    const { h, d } = fit(c2d), c = g2d;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c2d.width, c2d.height);
    const V = (a.V = view(h));
    a.F = field(V);
    c.setTransform(d, 0, 0, d, V.r.left * d, V.r.top * d);
    c.save();
    // nothing crosses the cut onto her photograph
    c.beginPath(); c.rect(a.F.Xc - 0.5, V.vy0 - 600, 1e5, V.vy1 - V.vy0 + 1200); c.clip();
    // the new text, wiped on a gap behind the sweep (a canvas motif is revealed on the page itself)
    if (a.inB) wipeText(c, a, a.inB, el - a.gap, false);
    // the old motif, leaving its own way
    const o = a.old;
    if (el < a.outEnd) {
      if (o.text) wipeText(c, a, o.B, el, true);
      else {
        const env = { t: o.t, P: o.P, geo: o.geo, style: a.way, u: () => 0, vel: () => 0, reveal: () => 1,
          near: (s, m = 0) => s.base >= V.vy0 - m && s.base <= V.vy1 + m,
          q: (s) => clamp((edgeAt(a, s.base, el) - s.x0) / s.L, 0, 1),
          since: (s, u) => sinceAt(a, s.x0 + u * s.L, s.base, el) / 1000,
          room: roomFor(a, el - a.gap) };
        o.motif.leave(c, o.S, env);
      }
    }
    c.restore();
    return el;
  }

  // ---------- revolve: pictures turned in WebGL ----------
  let gl = null, prog = null, U = {}, cgl = null, disabled = false, mesh = null;
  const VS = `
    attribute vec2 aPos; attribute float aR;
    uniform float uXc, uPhi;
    uniform vec2 uOff, uView; uniform vec4 uTex;
    varying vec2 vUV; varying float vA;
    void main() {
      vec2 p = aPos;
      // each row is a band round her, from the cut (her front) to her outline (her side)
      float u = clamp((aPos.x - uXc) / max(aR, 1.0), 0.0, 1.0);
      float a = asin(u) + uPhi;
      p.x = uXc + aR * sin(clamp(a, 0.0, 1.5707964));
      vA = (a < -0.0005 || a > 1.5712963) ? 0.0 : smoothstep(0.0, 0.45, cos(a));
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
    uniform sampler2D uA; uniform float uAlpha;
    varying vec2 vUV; varying float vA;
    void main() {
      if (vUV.x < 0.0 || vUV.y < 0.0 || vUV.x > 1.0 || vUV.y > 1.0) discard;
      gl_FragColor = texture2D(uA, vUV) * vA * uAlpha;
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
    ['uXc', 'uPhi', 'uOff', 'uView', 'uTex', 'uA', 'uAlpha'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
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
  /** passes: [{ tex, phi, alpha }] */
  function drawGL(a, passes) {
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
    gl.uniform1i(U.uA, 0);
    gl.activeTexture(gl.TEXTURE0);
    for (const ps of passes) {
      if (!ps.tex || ps.alpha <= 0.002) continue;
      gl.uniform1f(U.uPhi, ps.phi || 0);
      gl.uniform1f(U.uAlpha, ps.alpha);
      gl.bindTexture(gl.TEXTURE_2D, ps.tex);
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

  // ---------- a change ----------
  let anim = null, glow = null, pending = null, changedT = 0;
  function setChanging(v) {
    if (v) { root.setAttribute('data-changing', v); return; }
    root.removeAttribute('data-changing');
    root.removeAttribute('data-arrived');
    // the sound switch comes back quickly after a change (motifs.css)
    root.setAttribute('data-changed', '');
    clearTimeout(changedT);
    changedT = setTimeout(() => root.removeAttribute('data-changed'), 1600);
  }
  const motifOf = (id) => (window.SplitMotifs && window.SplitMotifs.list[id]) || null;
  /** Change to motif id, turning dir (1: the next one, -1: the previous; revolve). apply(id, how) makes the
      switch on the page. Returns false when no change can play here; the caller then switches the plain way. */
  function play(id, dir, apply) {
    if (anim) { pending = { id, dir, apply }; return true; }
    const sp = window.__split, api = window.__strings;
    if (!sp || !api || disabled || reduce.matches || isStill() || EDIT) return false;
    const rect = viewRect(sp);
    if (!rect) return false;   // the hero is off screen: nothing to see
    const st = style(), sc = api.scene, wasText = !sc.motif, toText = !(motifOf(id) && motifOf(id).draw), now = performance.now();
    const textOK = text && text.key === textKey(sp);
    if ((wasText || toText) && !textOK) return false;   // the text's picture isn't ready yet
    if (glow) { glow = null; hide(c2d, false); }          // the last change's seeds give way to this one
    if (st === 'materials') {
      const from = sc.id in SWEEP ? sc.id : 'article', way = shimmerWay(), sw = knob(SWEEP, from, way);
      const pr = PAIR[`${from}>${toText ? 'article' : id}`], gap = pr ? pr.gap : knob(GAP, from, way), px = pr ? pr.px : 0;
      let old;
      if (wasText) { const B = textBlock(rect); if (!B) return false; old = { text: true, B }; }
      else { if (!sc.motif.leave) return false; old = { motif: sc.motif, S: sc.S, t: sc.t, geo: sc.geo, P: sc.P }; }
      const inB = toText ? textBlock(rect) : null;
      if (toText && !inB) return false;
      if (!c2d) { c2d = overlay('2d'); g2d = c2d.getContext('2d'); }
      const a = anim = { style: st, way, dir, t0: now, id, old, sw, gap, px, inB, held: null, V: null, F: null, key: meshKey(sp),
        outEnd: sw + knob(LINGER, from, way), revealEnd: sw + gap };
      setChanging('materials');
      show(c2d);
      drawMaterials(a, now);
      // a canvas motif arriving is revealed behind the sweep, on the page
      if (!toText) api.revealWith((s) => (a.F ? clamp((edgeAt(a, s.base, (a.held != null ? a.held : performance.now()) - a.t0 - a.gap, true) - s.x0) / s.L, 0, 1) : 0));
      const onMotif = () => { root.removeEventListener('strings:motif', onMotif); root.setAttribute('data-arrived', ''); };
      root.addEventListener('strings:motif', onMotif);
      apply(id, 'none');
    } else {
      if (!ensureMesh(sp)) return false;
      const pic = picture(rect, wasText, null), tex = pic && upload(pic);
      if (!tex) return false;
      anim = { style: st, dir, t0: now, id, sp, rect, a: tex, b: null, inAt: null, held: null, key: meshKey(sp) };
      setChanging(st);
      show(cgl);
      drawRevolve(anim, now);
      // switch underneath, then picture the new motif as it will look when the change has settled
      const end = now + REV.OUT * REV.OVERLAP + REV.IN;
      const onMotif = () => {
        root.removeEventListener('strings:motif', onMotif);
        const go = () => {
          if (!anim || anim.a !== tex) return;
          const sp2 = window.__split;
          if (meshKey(sp2) !== mesh.key) { finish(true); return; }
          const pic2 = picture(anim.rect, isTextNow(), end / 1000), tex2 = pic2 && upload(pic2);
          if (!tex2) { finish(true); return; }
          anim.b = tex2;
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
    const a = anim || glow;
    if (!a) return;
    if (a.style === 'materials') {
      const el = drawMaterials(a, now);
      if (a.held == null) {
        // the new motif is in: the page is handed back; what is left of the old one floats on over it
        if (a === anim && el >= a.revealEnd) handOver(a);
        if (el >= Math.max(a.outEnd, a.revealEnd)) { if (glow === a) glow = null; hide(c2d, false); return; }
      }
    } else {
      if (!gl) { finish(true); return; }
      // the new motif's picture didn't come in time: give up, show the page
      if (!a.b && now - a.t0 > REV.OUT + WAIT_MS) { finish(true); return; }
      if (drawRevolve(a, now) && a.held == null) { finish(false); return; }
    }
    requestAnimationFrame(frame);
  }
  /** the new motif is in: the headline and the intro may follow now (motif-switcher.js, "After the motif") */
  const arrived = (id) => root.dispatchEvent(new CustomEvent('change:in', { detail: { id } }));
  function handOver(a) {
    arrived(a.id);
    if (window.__strings) window.__strings.revealWith(null);
    a.inB = null;          // the page's own text shows now, where the arriving text has settled
    a.gap = Math.min(a.gap, (a.held != null ? a.held : performance.now()) - a.t0 - a.sw);   // and all of it is in
    anim = null;
    glow = a;
    setChanging(null);
    next();
  }
  /** end the change and hand back to the page (fallback: true when it was given up) */
  function finish(fallback) {
    const a = anim;
    anim = null;
    if (a) arrived(a.id);
    if (a && a.style !== 'materials' && gl) { if (a.a) gl.deleteTexture(a.a); if (a.b) gl.deleteTexture(a.b); }
    if (window.__strings) window.__strings.revealWith(null);
    setChanging(null);
    if (glow === a) glow = null;
    hide(c2d, false);
    hide(cgl, !fallback);
    next();
  }
  /** a motif picked during the change: its turn now */
  function next() {
    if (!pending) return;
    const p = pending;
    pending = null;
    requestAnimationFrame(() => {
      if (window.__motifs && window.__motifs.current === p.id) return;
      if (!play(p.id, p.dir, p.apply)) p.apply(p.id, 'fade');
    });
  }

  // ---------- each layout: get the text's picture ready, so a change starts at once ----------
  let idleT = 0;
  root.addEventListener('split:layout', () => {
    const sp = window.__split;
    if (!sp) return;
    if (anim && anim.key !== meshKey(sp)) finish(true);   // the window resized mid-change
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1));
      idle(() => { if (!anim && !reduce.matches && !isStill() && window.__split) prepareText(window.__split); }, { timeout: 1500 });
    }, 250);
  });

  window.SplitChange = {
    play,
    get busy() { return !!anim; },
    get style() { return style(); },
    styles: STYLES,
    /** while a change plays: ms from now until the old motif has gone (gone) and the new one is in (in) */
    timing() {
      const a = anim;
      if (!a) return null;
      const el = (a.held != null ? a.held : performance.now()) - a.t0;
      if (a.style === 'materials') return { gone: Math.max(0, a.sw - el), in: Math.max(0, a.revealEnd - el) };
      return { gone: Math.max(0, REV.OUT - el), in: Math.max(0, REV.OUT * REV.OVERLAP + REV.IN - el) };
    },
  };
  /** tests and screenshots */
  window.__change = {
    /** hold a playing change at ms from its start (screenshots of a moment); resume() lets it go */
    hold(ms) { const a = anim || glow; if (a) { a.held = a.t0 + ms; frame(performance.now()); } },
    resume() { const a = anim || glow; if (a && a.held != null) { a.t0 += performance.now() - a.held; a.held = null; requestAnimationFrame(frame); } },
    disable() { disabled = true; },
    get busy() { return !!anim; },
    get floating() { return !!glow; },
    get textReady() { return !!text; },
  };
})();
