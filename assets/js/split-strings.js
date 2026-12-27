/* Strings: every line of the silhouette text is a string, stretched from the cut to her outline.
   Run the cursor across the lines and they vibrate like guitar strings, and sound.

   Physics. The reference (Marina Budarina's "Chimes") hangs a cloth of characters from a roof:
   Verlet particles joined by springs, held taut by gravity, loose at the bottom. Here the same idea
   is turned on its side: the tension runs horizontally and both ends are tied, at the cut and at her
   outline. Each line is a 1D wave equation (sideways movement only) solved with finite differences,
   with as many small time steps per frame as stability needs, per-frame damping, and a "softening"
   term that takes out the small kinks. Shorter strings vibrate faster, as on a guitar.

   Drawing. A line at rest is the ordinary HTML line that split.js set. While it moves, it is
   swapped for an SVG copy whose glyphs sit at exactly the positions measured from the HTML line,
   each lifted (and a little tilted) by the string under it. When it settles, the HTML line returns.

   Sound. assets/js/string-sound.js (Karplus–Strong plucked strings). Pitch follows the length of
   the line, so her outline is the melody: high at the neck, low at the hips.

   Scrolling. Phones and tablets have no cursor, so there the page itself plays them: an invisible pick
   lies across the screen a little below its middle, and every line that scrolls past it is struck in
   turn, crown to hem (or back), harder the faster the page moves. Scrolling through her plays her.

   Settings. The "String settings" floater (assets/js/split-tune.js) lets visitors play with the feel
   and the sound. index.html?tune adds every setting and "Copy settings", whose output pastes into
   DEFAULTS below.

   Motifs (motifs.html). [data-motif] on the hero picks what the strings are drawn as. "article" and
   "keywords" are the text (keywords: a few words set large by split.js; those strings are heavier and
   lower). Every other motif comes from assets/js/split-motifs.js and is drawn on one canvas: the motif
   gives the spacing of its rows (split.js's slotsFor) and draws them; the physics, the hand, scrolling,
   the sound and the settings are the same for all of them. */
(function () {
  'use strict';
  const root = document.querySelector('[data-split]');
  const stage = root && root.querySelector('[data-stage]');
  const layer = root && root.querySelector('[data-text]');
  if (!root || !stage || !layer) return;
  const NS = 'http://www.w3.org/2000/svg';
  const TUNE = /[?&]tune\b/.test(location.search);
  const KEY = 'symmetry.strings.v1';
  const MUTE_KEY = 'symmetry.sound';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

  // ---------- settings (the ?tune panel edits these live) ----------
  const DEFAULTS = {
    // feel
    tension: 0.2,      // how tight the strings are: higher vibrates faster
    damping: 0.9,      // share of movement kept each frame (as in the reference): closer to 1 rings longer
    softening: 0.35,   // takes the small kinks out, so the string swings in one smooth curve
    coupling: 0.1,     // 0: every line is its own string; higher: a moving line sets its neighbours going
    maxSwing: 0.6,     // the furthest a string may swing, in line heights
    tilt: 0,           // how much the letters lean with the slope of the string
    // hand
    mode: 'push',      // 'pluck': the cursor catches a string and lets it slip; 'push': a soft field, as in the reference
    depth: 0.8,        // pluck: how far a string is drawn before it slips, in line heights
    finger: 55,        // pluck: width of the fingertip, px
    field: 60,         // push: radius of the field, px
    strength: 4,       // push: how hard the field pushes
    noteGap: 0,        // push: how far the hand moves from one note to the next, px (0: as often as the field allows; Shimmer sets it)
    // scrolling (phones and tablets have no cursor to run across the lines)
    scroll: 'touch',   // 'touch': scrolling plays the lines on devices without hover | 'always' | 'off'
    scrollStrength: 1, // how hard a line passing the pick is struck
    pickAt: 0.55,      // where the pick sits, as a fraction of the screen's height from the top
    // sound
    sound: true,
    switch: 'neck',    // where the sound switch sits: 'crown' | 'neck' | 'cursor' | 'hem' (see "sound switch")
    autoSound: true,   // the first click or tap anywhere turns the sound on (browsers need one)
    volume: 0.4,
    touchVolume: 0.05, // the volume on touch screens (phones and tablets), where the speaker is close
    tone: 'harp',      // 'harp' | 'musicbox' | 'xylophone' (string-sound.js); Silk and Shimmer start on their own (split-motifs.js)
    ring: 1.2,         // how long a note rings, times the tone's own length
    scale: 'minor',    // 'pentatonic' | 'major' | 'minor' | 'free'
    root: 54,          // MIDI note of the longest line (54 = F#3)
    spread: 0.85,      // 1: pitch exactly follows string length, as on a real instrument; 0: one note
    // changing motif (split-change.js)
    change: 'materials', // 'materials': each motif leaves its own way, the new one following a gap behind | 'revolve'
    shimmerChange: 'pixie', // Shimmer's own way out: 'pixie' (blown off a palm; client's pick) | 'breeze' (drifts away up and right)
    words: 'rise',       // how the headline and intro change (motif-switcher.js): 'rise' (client's pick) | 'wipe' | 'hard' | 'fade' | 'focus'
    wordsWhen: 'with',   // and when: 'with' the sweep (client's pick) | 'after' the new motif is in | 'now', ahead of it
  };
  // devices without hover (phones and tablets): scrolling plays the lines, and the sound starts quieter
  const hover = window.matchMedia('(hover: hover)');
  const START = Object.assign({}, DEFAULTS, hover.matches ? {} : { volume: DEFAULTS.touchVolume });
  const P = Object.assign({}, START);
  if (TUNE) { try { Object.assign(P, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* ignore */ } }
  if (window.StringSound && !window.StringSound.tones.includes(P.tone)) P.tone = 'harp';   // a saved instrument since dropped
  // a mute lasts for this visit only: on the next one, the first click turns the sound on again
  try { localStorage.removeItem(MUTE_KEY); if (sessionStorage.getItem(MUTE_KEY) === 'off') P.sound = false; } catch (e) { /* ignore */ }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SND = () => window.StringSound;

  let S = [];               // one string per drawn line, top to bottom
  let geo = null;           // the layout these strings were built for
  let svg = null;
  let enableAt = Infinity;  // after the lines have faded in
  let running = false, lastT = 0, lastNote = 0;
  const ptr = { x: 0, y: 0, px: 0, py: 0, t: 0, scroll: 0, valid: false };
  // while one motif gives way to another (split-change.js) the strings can't be played
  const changing = () => root.getAttribute('data-changing');
  const enabled = () => !reduce.matches && S.length > 0 && performance.now() >= enableAt && !changing();
  const still = () => document.documentElement.classList.contains('still');

  // ---------- motifs: what the strings are drawn as ----------
  const MOTIFS = () => (window.SplitMotifs && window.SplitMotifs.list) || {};
  /* A motif may start some settings elsewhere (motif.settings; shimmer: a bigger, stronger brush). Each
     motif keeps its own values of those, so a change made on one doesn't carry into another. */
  const BASE = Object.assign({}, P);   // where a motif without settings of its own starts (incl. ?tune)
  const own = {};                      // motif id -> its values of the settings some motif sets
  const motifKeys = () => {
    const ks = new Set();
    Object.values(MOTIFS()).forEach((m) => m && m.settings && Object.keys(m.settings).forEach((k) => ks.add(k)));
    return [...ks];
  };
  /** where the settings start for a motif (this device's START, with the motif's own settings over it) */
  function startFor(id) {
    const M = MOTIFS()[id];
    return Object.assign({}, START, (M && M.settings) || {});
  }
  function swapSettings(from, to) {
    const ks = motifKeys();
    if (!ks.length) return;
    if (from) { own[from] = {}; ks.forEach((k) => { own[from][k] = P[k]; }); }
    const M = MOTIFS()[to], set = (M && M.settings) || {};
    ks.forEach((k) => { P[k] = own[to] && k in own[to] ? own[to][k] : k in set ? set[k] : BASE[k]; });
  }
  let motif = null;         // a canvas motif, or null for the text
  let motifId = null;
  let cvs = null, cx = null, view = null;   // the motif's canvas and where it sits in the stage
  let rv = null;            // the motif drawing itself in: { t0, stagger, dur, end }
  let revealBy = null;      // or a change revealing it (split-change.js): row => how much of it shows, 0–1
  let inView = true;        // the hero is on screen (idle motifs only animate then)
  let lastIdle = 0;

  // ---------- strings from the layout ----------
  function build() {
    const s = window.__split;
    if (!s || !s.lines.length) return;
    S.forEach(sleep);
    const id = root.getAttribute('data-motif') || 'article';
    const M = MOTIFS()[id];
    const changed = motifId !== null && id !== motifId;
    const first = motifId === null;
    if (first || changed) {
      swapSettings(first ? null : motifId, id);
      if (SND()) SND().set({ volume: P.volume, tone: P.tone, ring: P.ring });   // a motif may have its own instrument
    }
    motifId = id;
    motif = M && M.draw ? M : null;
    root.setAttribute('data-motif-kind', motif ? 'canvas' : 'text');
    if (motif) buildCanvas(s); else buildText(s);
    if (!S.length) return;
    warm();
    stageH = null;
    placeSwitch();
    const now = performance.now();
    if (enableAt === Infinity) enableAt = now + (still() ? 0 : 2300);
    if (motif) {
      // a canvas motif draws itself in, row by row from the crown: on load, and when it is chosen. A change
      // (split-change.js) brings it in itself: revolve draws it, materials reveals it behind the old one (revealWith)
      const ch = changing();
      if ((first || changed) && !still() && !reduce.matches && !ch) {
        const total = 1100, dur = 750, delay = first ? 250 : 60;
        rv = { t0: now + delay, stagger: total / S.length, dur, end: now + delay + total + dur };
        enableAt = Math.max(enableAt, now + delay + total * 0.6);
      } else rv = null;
      render();
      kick();
    } else if (changed) {
      enableAt = Math.max(enableAt, now + (still() ? 0 : 1100));   // the lines fade in (motifs.css)
    }
    root.dispatchEvent(new CustomEvent('strings:motif', { detail: { id, motif: M || null } }));
  }
  /** the text: one string per HTML line that split.js set */
  function buildText(s) {
    if (!svg) {
      svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'split__strings');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
    }
    layer.appendChild(svg);        // split.js replaces the layer's children on every layout
    svg.style.width = stage.clientWidth + 'px';
    svg.style.height = stage.clientHeight + 'px';
    const els = layer.querySelectorAll('.ln');
    if (els.length !== s.lines.length) { S = []; return; }
    // where the baseline sits inside a line box: measured once, the same for every line
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    const plain = Array.from(els).find((e, i) => !s.lines[i].kw) || els[0];
    plain.firstElementChild.appendChild(probe);
    const baseOff = probe.getBoundingClientRect().top - plain.getBoundingClientRect().top;
    probe.remove();
    S = s.lines.map((ln, i) => {
      // pinned at the cut on the left (or just past a keyword), and just past the end of the line (her outline) on the right
      const fsz = ln.fs || s.fs;
      const left = ln.left != null ? ln.left : s.left;
      const x0 = ln.x0 != null ? ln.x0 : s.Xc, x1 = left + ln.w + fsz * (ln.kw ? 0.12 : 0.25), L = x1 - x0;
      const n = clamp(Math.round(L / 5), 6, 160) + 1;
      const base = ln.base != null ? ln.base : s.ys[ln.k] + baseOff;
      return {
        i, el: els[i], x0, x1, L, n, dx: L / (n - 1), base, yc: base - fsz * 0.33, weight: ln.weight || 1,
        u: new Float32Array(n), v: new Float32Array(n), nb: null, peak: 0,
        hold: null, active: false, text: null, glyphs: null, lastSound: 0,
      };
    });
    geo = { fs: s.fs, lh: s.lh, w: stage.clientWidth, h: stage.clientHeight, Lmax: Math.max(...S.map((t) => t.L)) };
  }
  /** a canvas motif: its own rows, from the cut to her outline */
  function buildCanvas(s) {
    const M = motif;
    const pitch = M.pitch(s);
    const rows = s.slotsFor(pitch, M.slot ? M.slot(s, pitch) : {});
    S = rows.map((r, i) => {
      const L = r.x1 - r.x0, n = clamp(Math.round(L / 5), 6, 160) + 1;
      return {
        i, el: null, x0: r.x0, x1: r.x1, L, n, dx: L / (n - 1), base: r.y, yc: r.y, weight: 1,
        u: new Float32Array(n), v: new Float32Array(n), nb: null, peak: 0,
        hold: null, active: false, lastSound: 0, m: null,
      };
    });
    if (!S.length) return;
    geo = { fs: s.fs, lh: s.lh, w: stage.clientWidth, h: stage.clientHeight, Lmax: Math.max(...S.map((t) => t.L)), pitch };
    if (!cvs) {
      cvs = document.createElement('canvas');
      cvs.className = 'split__canvas';
      cvs.setAttribute('aria-hidden', 'true');
      cx = cvs.getContext('2d');
    }
    layer.appendChild(cvs);
    // room for the widest swing the settings allow, and for whatever the motif draws around a row
    const ext = M.extent ? M.extent(geo) : pitch;
    const pad = Math.ceil(Math.max(4.2 * s.lh, ext) + 4);
    const ox = Math.floor(Math.min(...S.map((t) => t.x0)) - ext - 4);
    const oy = Math.floor(S[0].base - pad);
    const w = Math.ceil(Math.max(...S.map((t) => t.x1)) + ext + 4 - ox);
    const h = Math.ceil(S[S.length - 1].base + pad - oy);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
    cvs.style.cssText = `left:${ox}px;top:${oy}px;width:${w}px;height:${h}px`;
    view = { ox, oy, w, h, dpr, pad };
    env.geo = geo; env.split = s; env.dpr = dpr; env.ctx = cx;
    if (M.build) M.build(S, env, s);
  }

  // ---------- drawing a canvas motif ----------
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  /** what a motif draws with: the settings, the clock, and each string's shape */
  const env = {
    P, geo: null, split: null, dpr: 1, t: 0, dt: 0, y0: -Infinity, y1: Infinity,
    /** displacement of a string at x (0 when it is at rest) */
    u: (s, x) => (s.active ? sample(s, x) : 0),
    /** its sideways speed at x, px/s */
    vel(s, x) {
      if (!s.active) return 0;
      const f = (x - s.x0) / s.dx;
      if (f <= 0 || f >= s.n - 1) return 0;
      const j = f | 0;
      return s.v[j] + (s.v[j + 1] - s.v[j]) * (f - j);
    },
    /** how much of the string has been drawn in so far, 0–1 */
    reveal(s) {
      if (revealBy) return revealBy(s);
      if (!rv) return 1;
      const t = (performance.now() - rv.t0 - s.i * rv.stagger) / rv.dur;
      return t <= 0 ? 0 : t >= 1 ? 1 : ease(t);
    },
    /** is the row near the part of the canvas being drawn? */
    near: (s, m = 0) => s.base >= env.y0 - m && s.base <= env.y1 + m,
  };
  function render() {
    if (!motif || !cx || !view) return;
    const { ox, oy, w, h, dpr, pad } = view;
    // only what is on screen (and a margin): the rest is drawn when it scrolls into view
    const r = stage.getBoundingClientRect();
    const v0 = Math.max(oy, -r.top - 60), v1 = Math.min(oy + h, window.innerHeight - r.top + 60);
    if (v1 <= v0) return;
    const now = performance.now();
    env.dt = env.t ? Math.min(0.05, now / 1000 - env.t) : 0;
    env.t = now / 1000;
    env.y0 = v0 - pad; env.y1 = v1 + pad;
    cx.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr);
    cx.clearRect(ox, v0, w, v1 - v0);
    cx.save();
    cx.beginPath(); cx.rect(ox, v0, w, v1 - v0); cx.clip();
    motif.draw(cx, S, env);
    cx.restore();
  }
  let rr = 0;
  function requestRender() {
    if (rr || running || !motif) return;
    rr = requestAnimationFrame(() => { rr = 0; if (!running) render(); });
  }
  window.addEventListener('scroll', requestRender, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { inView = es[es.length - 1].isIntersecting; if (inView) kick(); }, { rootMargin: '80px' }).observe(stage);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  // ---------- drawing a moving line ----------
  /** Glyph positions as the browser set the HTML line (kerning and justification included). */
  function measure(s) {
    const lr = layer.getBoundingClientRect();
    const range = document.createRange();
    const walk = document.createTreeWalker(s.el, NodeFilter.SHOW_TEXT);
    const out = [];
    let node, prev = null;
    while ((node = walk.nextNode())) {
      const t = node.data;
      for (let i = 0; i < t.length; i++) {
        const ch = t[i];
        if (/\s/.test(ch)) { prev = null; continue; }
        range.setStart(node, i); range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect();
        // keep f-ligatures (fi, fl, ff, ft…) as one unit so the font can still form them
        if (prev && /f$/.test(prev.ch) && /[fijlt]/.test(ch)) { prev.ch += ch; prev.w = r.right - lr.left - prev.x; continue; }
        prev = { ch, x: r.left - lr.left, w: r.width, el: null, y: NaN };
        out.push(prev);
      }
    }
    return out;
  }
  function makeText(s) {
    const t = document.createElementNS(NS, 'text');
    if (s.weight > 1) {
      // a keyword: its own size and face
      const cs = getComputedStyle(s.el);
      t.style.fontSize = cs.fontSize;
      t.style.fontWeight = cs.fontWeight;
      t.style.fontStretch = cs.fontStretch;
      t.style.fontVariationSettings = cs.fontVariationSettings;
    }
    s.glyphs.forEach((g) => {
      const ts = document.createElementNS(NS, 'tspan');
      ts.textContent = g.ch;
      ts.setAttribute('x', g.x.toFixed(2));
      ts.setAttribute('y', s.base.toFixed(2));
      g.el = ts; g.y = s.base; g.rot = 0;
      t.appendChild(ts);
    });
    return t;
  }
  function draw(s) {
    const { u, dx, x0, n, base } = s, tilt = P.tilt;
    for (const g of s.glyphs) {
      const cx = g.x + g.w / 2;
      const f = clamp((cx - x0) / dx, 0, n - 1.0001);
      const j = f | 0, t = f - j;
      const d = u[j] + (u[j + 1] - u[j]) * t;
      if (tilt) {
        const a = Math.atan((u[j + 1] - u[j]) / dx) * tilt;
        const c = Math.cos(a), sn = Math.sin(a), half = g.w / 2;
        const y = base + d - half * sn, deg = a * 57.29578;
        if (Math.abs(y - g.y) < 0.03 && Math.abs(deg - g.rot) < 0.1) continue;
        g.el.setAttribute('x', (cx - half * c).toFixed(2));
        g.el.setAttribute('y', y.toFixed(2));
        g.el.setAttribute('rotate', deg.toFixed(2));
        g.y = y; g.rot = deg;
      } else {
        const y = base + d;
        if (Math.abs(y - g.y) < 0.03 && !g.rot) continue;
        if (g.rot) { g.el.setAttribute('x', g.x.toFixed(2)); g.el.removeAttribute('rotate'); g.rot = 0; }
        g.el.setAttribute('y', y.toFixed(2));
        g.y = y;
      }
    }
  }
  function wake(s) {
    if (s.active) return;
    if (s.el) {
      if (!s.glyphs) s.glyphs = measure(s);
      s.text = makeText(s);
      svg.appendChild(s.text);
      s.el.style.visibility = 'hidden';
    }
    s.active = true;
    kick();
  }
  function sleep(s) {
    if (!s.active) return;
    s.active = false; s.hold = null; s.peak = 0;
    s.u.fill(0); s.v.fill(0);
    if (s.text) { s.text.remove(); s.text = null; }
    if (s.el) s.el.style.visibility = '';
  }

  // ---------- physics ----------
  function sample(o, x) {
    const f = (x - o.x0) / o.dx;
    if (f <= 0 || f >= o.n - 1) return 0;
    const j = f | 0;
    return o.u[j] + (o.u[j + 1] - o.u[j]) * (f - j);
  }
  /** The average displacement of the lines above and below, at this string's nodes. */
  function neighbours(s) {
    const out = s.nb || (s.nb = new Float32Array(s.n));
    out.fill(0);
    // a missing neighbour (the first and last lines) counts as a line at rest
    for (const o of [S[s.i - 1], S[s.i + 1]]) if (o && o.active) for (let j = 0; j < s.n; j++) out[j] += 0.5 * sample(o, s.x0 + j * s.dx);
    return out;
  }
  /** The fingertip holds the string at the cursor while a pluck is drawn back. */
  function applyHold(s) {
    const h = s.hold, u = s.u, v = s.v;
    const r = Math.max(P.finger / 2, s.dx * 0.75);
    const j0 = Math.max(1, Math.ceil((h.x - r - s.x0) / s.dx));
    const j1 = Math.min(s.n - 2, Math.floor((h.x + r - s.x0) / s.dx));
    for (let j = j0; j <= j1; j++) {
      const d = Math.abs(s.x0 + j * s.dx - h.x) / r;
      if (d >= 1) continue;
      const w = 0.5 + 0.5 * Math.cos(Math.PI * d);
      u[j] += (h.target - u[j]) * w;
      v[j] *= 1 - w;
    }
  }
  /* A motif may ask for rounder bends (silk: motif.smooth, 0–0.4): the shape is smoothed harder, the
     furthest swing is a soft ceiling rather than a wall (a wall flattens the top of a bend into a shelf
     with two corners), a pluck draws the string into an arc rather than a triangle, and a short row
     swings less than a long one, as a real string does. The text keeps the client's tuned feel. */
  const round = () => (motif && motif.smooth) || 0;
  function reach(s) {
    const m = P.maxSwing * geo.lh;
    return round() ? m * clamp(s.L / (geo.lh * 10), 0.35, 1) : m;
  }
  function step(dt) {
    const maxU = P.maxSwing * geo.lh, soft = P.softening * 0.25, sm = 0.06 + round();
    const kc = P.coupling * 3000;
    const woken = [];
    for (const s of S) {
      if (!s.active) continue;
      const { n, dx, u, v } = s;
      // wave speed: tension, a little slower on longer strings, and never faster than the eye can follow;
      // a heavy string (a keyword) is slower still, as a bass string is
      const c = Math.min(2000 * P.tension * Math.sqrt(s.L / 300), 2 * s.L * 12) / Math.sqrt(s.weight || 1);
      const sub = Math.max(1, Math.ceil((c * dt) / (0.8 * dx)));
      const h = dt / sub, k = (c * c) / (dx * dx);
      const damp = Math.pow(P.damping, 60 * h);
      const nb = kc > 0 ? neighbours(s) : null;
      for (let q = 0; q < sub; q++) {
        for (let j = 1; j < n - 1; j++) {
          let a = k * (u[j - 1] - 2 * u[j] + u[j + 1]);
          if (nb) a += kc * (nb[j] - u[j]);
          v[j] = (v[j] + a * h) * damp;
        }
        for (let j = 1; j < n - 1; j++) u[j] += v[j] * h;
        if (s.hold) applyHold(s);
      }
      // softening: velocity diffusion, which calms the short ripples and spares the long swing
      if (soft > 0) {
        let prev = v[0];
        for (let j = 1; j < n - 1; j++) { const cur = v[j]; v[j] = cur + soft * (prev - 2 * cur + v[j + 1]); prev = cur; }
      }
      // and a light smoothing of the shape itself, so no letter-by-letter zigzag can linger. In passes of
      // at most 0.2: a single pass above 0.25 overshoots a point-to-point zigzag (flips it rather than
      // flattening it), and with the string's own motion that feeds it until it fills the row (silk did)
      for (let p = Math.ceil(sm / 0.2), f = sm / p; p > 0; p--) {
        let prev = u[0];
        for (let j = 1; j < n - 1; j++) { const cur = u[j]; u[j] = cur + f * (prev - 2 * cur + u[j + 1]); prev = cur; }
      }
      let peak = 0;
      if (sm > 0.06) {
        // a soft ceiling: past 60% of its reach the string gives less and less, and never passes it
        const top = reach(s), knee = top * 0.6, span = top - knee;
        for (let j = 1; j < n - 1; j++) {
          const a = Math.abs(u[j]);
          if (a > knee) {
            u[j] = Math.sign(u[j]) * (knee + span * Math.tanh((a - knee) / span));
            if (u[j] * v[j] > 0) v[j] *= 0.85;
          }
          peak = Math.max(peak, Math.abs(u[j]));
        }
      } else {
        for (let j = 1; j < n - 1; j++) {
          if (u[j] > maxU) { u[j] = maxU; v[j] = Math.min(0, v[j]); } else if (u[j] < -maxU) { u[j] = -maxU; v[j] = Math.max(0, v[j]); }
          peak = Math.max(peak, Math.abs(u[j]));
        }
      }
      s.peak = peak;
      if (kc > 0 && peak > 0.4) woken.push(S[s.i - 1], S[s.i + 1]);
    }
    woken.forEach((o) => { if (o && !o.active) wake(o); });
  }
  function settled(s) {
    if (s.hold) return false;
    let mu = 0, mv = 0;
    for (let j = 1; j < s.n - 1; j++) { mu = Math.max(mu, Math.abs(s.u[j])); mv = Math.max(mv, Math.abs(s.v[j])); }
    return mu < 0.12 && mv < 4;
  }
  let paused = false; // tests: hold the picture still (see __strings.pause)
  function frame(t) {
    // (paused, or woken before the strings were first built: the tab shown while the page loads)
    if (paused || !geo) { running = false; return; }
    const dt = clamp((t - lastT) / 1000, 1 / 240, 1 / 30);
    lastT = t;
    step(dt);
    if (motif && motif.advance) motif.advance(S, env, dt);
    let any = false;
    for (const s of S) {
      if (!s.active) continue;
      if (settled(s)) sleep(s); else { if (!motif) draw(s); any = true; }
    }
    if (rv && t > rv.end) rv = null;
    // a motif that moves by itself (a helix turning, silk breathing) keeps going while the hero is on screen,
    // at 30 frames a second when nothing is being played
    const idle = !!(motif && motif.idle && inView && !document.hidden && !reduce.matches);
    const busy = !!(motif && motif.busy && motif.busy());   // a motif's own particles are moving
    if (motif && (any || rv || revealBy || busy || !idle || t - lastIdle > 30)) { render(); lastIdle = t; }
    if (any || rv || revealBy || idle || busy) requestAnimationFrame(frame); else running = false;
  }
  function kick() {
    if (running || paused) return;
    running = true;
    lastT = performance.now();
    requestAnimationFrame(frame);
  }

  // ---------- plucking ----------
  /** The string drawn into a triangle with its peak at x, then let go (for a rounder motif, an arc). */
  function pluckShape(s, x, amp) {
    const jp = clamp((x - s.x0) / s.dx, 1, s.n - 2), last = s.n - 1;
    if (round()) {
      const p = jp / last, a = clamp(amp, -reach(s), reach(s));
      for (let j = 0; j < s.n; j++) {
        const t = j / last, w = t < p ? (0.5 * t) / p : 0.5 + (0.5 * (t - p)) / (1 - p);
        s.u[j] = a * Math.sin(Math.PI * w); s.v[j] = 0;
      }
    } else {
      for (let j = 0; j < s.n; j++) { s.u[j] = j <= jp ? (amp * j) / jp : (amp * (last - j)) / (last - jp); s.v[j] = 0; }
    }
    s.u[0] = s.u[last] = 0;
  }
  const SCALES = { pentatonic: [0, 2, 4, 7, 9], major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 3, 5, 7, 10] };
  /** Pitch from the length of the line, as on an instrument, then onto a scale. */
  function noteFor(s) {
    // a heavy string (a keyword) sounds lower: about an octave for a word three lines tall
    const m = P.root + P.spread * 12 * Math.log2(geo.Lmax / s.L) - 7.5 * Math.log2(s.weight || 1);
    const sc = SCALES[P.scale];
    if (!sc) return m;
    const rel = m - P.root, oct = Math.floor(rel / 12), deg = rel - oct * 12;
    let best = 0;
    sc.concat(12).forEach((d) => { if (Math.abs(deg - d) < Math.abs(deg - best)) best = d; });
    return P.root + oct * 12 + best;
  }
  /** Render every note this layout can play, a few at a time while the page is idle. */
  function warm() {
    const snd = SND();
    if (!snd || !snd.running || !geo) return;
    const todo = Array.from(new Set(S.map(noteFor)));
    const idle = window.requestIdleCallback || ((f) => setTimeout(() => f({ timeRemaining: () => 8 }), 30));
    const run = (dl) => { while (todo.length && dl.timeRemaining() > 3) snd.prepare(todo.pop()); if (todo.length) idle(run); };
    idle(run);
  }
  function sound(s, x, intensity, delay) {
    const snd = SND();
    if (!P.sound || !snd) return;
    const now = performance.now();
    if (now - s.lastSound < 60) return;
    s.lastSound = now; lastNote = now;
    snd.pluck({ id: s.i, midi: noteFor(s), intensity: clamp(intensity, 0.05, 1), pan: clamp((x / geo.w - 0.5) * 0.9, -0.6, 0.6), delay });
    return true;
  }
  function letGo(s, speed) {
    const h = s.hold;
    if (!h) return;
    s.hold = null;
    const amp = Math.abs(h.target) / (P.depth * geo.lh);
    sound(s, h.x, 0.25 + 0.55 * amp + Math.min(0.3, speed * 0.15), 0);
  }
  function letGoAll() { S.forEach((s) => letGo(s, 0)); }

  // ---------- the hand ----------
  function local(e) {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  function onMove(e) {
    if (!enabled()) return;
    const [x, y] = local(e);
    const now = performance.now(), sc = window.scrollY;
    const fresh = !ptr.valid || sc !== ptr.scroll;        // after a scroll, the old point means nothing
    const dt = fresh ? 16 : Math.max(1, now - ptr.t);
    Object.assign(ptr, { px: fresh ? x : ptr.x, py: fresh ? y : ptr.y, x, y, t: now, scroll: sc, valid: true });
    if (y < -geo.lh * 4 || y > geo.h + geo.lh * 4) { letGoAll(); handOff(); return; }
    const speed = Math.hypot(x - ptr.px, y - ptr.py) / dt;   // px per ms
    if (motif && motif.hand) {
      // a motif of loose particles (shimmer) moves them itself; the rows under the hand still sound
      motif.hand(x, y, ((x - ptr.px) / dt) * 1000, ((y - ptr.py) / dt) * 1000);
      kick();
      push(speed);
      return;
    }
    if (P.mode === 'push') push(speed); else pluckMove(speed, dt);
  }
  function pluckMove(speed, dt) {
    const { px, py, x, y } = ptr;
    const depth = P.depth * geo.lh;
    // strings already under the finger follow it, until drawn too far or left behind
    for (const s of S) {
      if (!s.hold) continue;
      const d = y - s.yc;
      if (Math.abs(d) > depth || x < s.x0 + 2 || x > s.x1 - 2) letGo(s, speed);
      else { s.hold.x = x; s.hold.target = d; }
    }
    if (py === y) return;
    // strings crossed by this movement, in the order the cursor met them
    const hits = [];
    for (const s of S) {
      if (s.hold || (py - s.yc) * (y - s.yc) > 0) continue;
      const t = (s.yc - py) / (y - py), xc = px + (x - px) * t;
      if (xc > s.x0 + 2 && xc < s.x1 - 2) hits.push({ s, t, xc });
    }
    hits.sort((a, b) => a.t - b.t);
    let notes = 0;
    for (const { s, t, xc } of hits) {
      const d = y - s.yc;
      wake(s);
      if (Math.abs(d) >= depth) {
        // the hand is already past: the string is caught and slips in the same instant (a strum)
        pluckShape(s, xc, Math.sign(d) * depth);
        if (notes++ < 8) sound(s, xc, 0.35 + Math.min(0.6, speed * 0.3), (t * Math.min(dt, 60)) / 1000);
      } else {
        s.hold = { x, target: d };
      }
    }
  }
  const handOff = () => { if (motif && motif.hand) motif.hand(null); };
  /* With P.noteGap, notes are spaced by distance, not time: one each time the hand is that far from where
     the last one sounded, so a small or trembling move stays silent. Sideways counts half, as the hand
     stays on the same row (the same note). */
  const noteAt = { x: NaN, y: NaN };
  const farEnough = (x, y) => !(Math.hypot((x - noteAt.x) / 2, y - noteAt.y) < P.noteGap);
  const noteHere = (x, y) => { noteAt.x = x; noteAt.y = y; };
  function push(speed) {
    const { x, y, py } = ptr, r = P.field, r2 = r * r;
    const own = !!(motif && motif.hand);   // the motif moves its own particles: here, only the notes
    if (speed < 0.02) return;
    const gain = P.strength * 30 * Math.min(1.5, speed * 2);
    const now = performance.now();
    let near = null, nearD = Infinity;     // P.noteGap: the row closest to the hand is the one that sounds
    for (const s of S) {
      if (Math.abs(s.yc - y) > r + P.maxSwing * geo.lh) continue;
      // the whole line bends one way, away from the cursor (or the way the cursor moves when it is
      // right on the line). Choosing up or down point by point made the letters zigzag.
      const ey = s.yc + sample(s, x) + (motif && motif.restAt ? motif.restAt(s, x, env) : 0) - y;
      if (ey * ey >= r2) continue;
      const dir = Math.abs(ey) > 1.5 ? Math.sign(ey) : Math.sign(y - py) || Math.sign(ey) || 1;
      const fy = r2 - ey * ey;          // what is left of the field at the line's height
      const j0 = Math.max(1, Math.floor((x - r - s.x0) / s.dx)), j1 = Math.min(s.n - 2, Math.ceil((x + r - s.x0) / s.dx));
      let hit = false;
      for (let j = j0; j <= j1; j++) {
        const ex = s.x0 + j * s.dx - x;
        if (ex * ex >= fy) continue;
        if (own) { hit = true; break; }
        if (!hit) { wake(s); hit = true; }
        s.v[j] += dir * smooth(r2, 0, ex * ex + ey * ey) * gain;
      }
      if (!hit) continue;
      if (P.noteGap) { if (Math.abs(ey) < nearD) { near = s; nearD = Math.abs(ey); } }
      else if (now - lastNote > 35) sound(s, x, 0.2 + 0.7 * (1 - (ey * ey) / r2), 0);
    }
    if (near && now - lastNote > 35 && farEnough(x, y) && sound(near, x, 0.3 + Math.min(0.25, speed * 0.2), 0)) noteHere(x, y);
  }
  function onDown(e) {
    if (!enabled() || e.button > 0) return;
    const [x, y] = local(e);
    let best = null;
    for (const s of S) if (Math.abs(s.yc - y) < geo.lh * 0.7 && x > s.x0 + 2 && x < s.x1 - 2 && (!best || Math.abs(s.yc - y) < Math.abs(best.yc - y))) best = s;
    if (motif && motif.tap) { motif.tap(x, y); kick(); }
    if (!best) return;
    if (!(motif && motif.tap)) {
      wake(best);
      best.hold = null;
      pluckShape(best, x, P.depth * geo.lh * (y > best.yc ? -1 : 1));
    }
    if (sound(best, x, 0.8, 0)) noteHere(x, y);
  }
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('pointerout', (e) => { if (!e.relatedTarget) { ptr.valid = false; letGoAll(); handOff(); } });
  window.addEventListener('blur', () => { ptr.valid = false; letGoAll(); handOff(); });
  window.addEventListener('scroll', () => { if (S.some((s) => s.hold)) letGoAll(); handOff(); }, { passive: true });

  // ---------- scrolling plays them ----------
  /* The pick is fixed on the screen; as the page moves, the lines pass it. Each one it meets swings
     in one smooth arc (as with the brush), its peak a little off the middle, and sounds its note. */
  const qsScroll = (location.search.match(/[?&]scroll=(touch|always|off)\b/) || [])[1];
  if (qsScroll) P.scroll = qsScroll;
  const scrolling = () => P.scroll === 'always' || (P.scroll === 'touch' && !hover.matches);
  const pick = { y: NaN, t: 0, vh0: 0 };
  let lastScrollNote = 0;
  function strike(s, dir, speed) {
    if (motif && motif.strike) { motif.strike(s, dir, speed, env); kick(); return; }
    wake(s);
    s.hold = null;
    // the arc's peak: a little either side of the middle, varying from line to line
    const p = 0.5 + 0.14 * Math.sin(s.i * 0.83), last = s.n - 1;
    const hit = dir * P.scrollStrength * geo.lh * clamp(5 + 7 * Math.sqrt(speed), 5, 14);   // ≈ .3 line heights slow, .55 fast
    for (let j = 1; j < last; j++) {
      const t = j / last, w = t < p ? 0.5 * t / p : 0.5 + 0.5 * (t - p) / (1 - p);
      s.v[j] += hit * Math.sin(Math.PI * w);
    }
  }
  function onScroll() {
    if (!geo || !scrolling() || !enabled()) { pick.y = NaN; return; }
    const vh = window.innerHeight;
    pass(vh * P.pickAt - stage.getBoundingClientRect().top, vh, performance.now());   // the pick, in stage px
  }
  function pass(y, vh, now) {
    const y0 = pick.y, dt = clamp(now - pick.t, 8, 60);
    Object.assign(pick, { y, t: now });
    // a new screen height (a phone's toolbar folding away) moves the pick, not the page; and a jump of
    // more than a screen (a reload, a link) is not a scroll: no notes for either
    if (vh !== pick.vh0 || isNaN(y0) || Math.abs(y - y0) > vh) { pick.vh0 = vh; return; }
    if (y === y0) return;
    const dir = Math.sign(y - y0), speed = Math.abs(y - y0) / dt;   // px per ms
    // the lines the pick has passed since the last scroll event, in the order it met them
    const hit = S.filter((s) => (s.yc - y0) * dir > 0 && (s.yc - y) * dir <= 0);
    if (dir < 0) hit.reverse();
    const span = Math.min(dt, 80);
    hit.forEach((s, k) => {
      strike(s, dir, speed);
      // a fast fling would pass dozens at once: sound them spread over the frame, a few dozen a second at most
      const delay = (span * (k + 1)) / (hit.length + 1);
      if (now + delay - lastScrollNote < 22) return;
      lastScrollNote = now + delay;
      sound(s, s.x0 + s.L * 0.5, 0.25 + Math.min(0.6, speed * 0.35), delay / 1000);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  // ---------- sound switch ----------
  /* Four ways to show it, beside the strings (P.switch, or ?sound=crown|neck|cursor|hem):
     crown:  speaker icon and label, bare, beside the first lines at the top of her head
     neck:   a round glass button in the hollow beside her neck; the label shows on hover
     cursor: a small tag that follows the cursor over the text while the sound is off,
             plus an icon-only button beside the crown to turn it off again
     hem:    an outlined pill under the last line, with a hint */
  const btn = document.querySelector('[data-sound]');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const qs = (location.search.match(/[?&]sound=(crown|neck|cursor|hem)\b/) || [])[1];
  if (qs) P.switch = qs;
  let tag = null, stageH = null;
  const audible = () => !!(P.sound && SND() && SND().running);
  function label() {
    const on = audible();
    if (!btn) { root.dispatchEvent(new CustomEvent('strings:sound', { detail: { on } })); return; }
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.querySelector('[data-sound-label]').textContent = on ? 'Sound on' : 'Sound off';
    if (tag && on) tag.classList.remove('is-on');
    root.dispatchEvent(new CustomEvent('strings:sound', { detail: { on } }));
  }
  function setSound(on, remember) {
    P.sound = on;
    if (remember) { try { sessionStorage.setItem(MUTE_KEY, on ? 'on' : 'off'); } catch (e) { /* ignore */ } }
    if (on && SND()) SND().unlock().then(() => { label(); warm(); }); else label();
  }
  /** Furthest right the text reaches between two heights (stage px). */
  function textRight(y0, y1) {
    let r = 0;
    for (const s of S) if (s.base > y0 && s.base - geo.fs < y1) r = Math.max(r, s.x1);
    return r;
  }
  function placeSwitch() {
    if (!btn) return;
    const sp = window.__split;
    // with a cursor (not in the narrow layout), or on a touch screen where scrolling plays the lines
    const ok = !!(SND() && SND().supported && !reduce.matches && sp && S.length &&
      ((fine.matches && sp.mode !== 'narrow') || scrolling()));
    btn.hidden = !ok;
    if (!ok) return;
    // the cursor look needs a cursor: on a touch screen, the button sits by her neck
    const look = P.switch === 'cursor' && !fine.matches ? 'neck' : P.switch;
    btn.setAttribute('data-look', look);
    let x, y;
    if (look === 'hem') {
      const last = S[S.length - 1];
      x = sp.left; y = last.base + geo.lh * 1.6;
    } else if (look === 'neck') {
      // the hollow beside her neck, under the chin and above the shoulder: the height where the button,
      // with a little air round it, comes closest to her outline; centred in that hollow when it is taller
      // than the button needs. (It used to hang off the narrowest line, which on a 1440 screen put it low
      // and out past the hollow.)
      const B = btn.offsetWidth || 40, ax = 12, ay = Math.max(8, geo.lh * 0.5), st = 2;
      const y0 = sp.top + 0.08 * sp.H, y1 = sp.top + 0.28 * sp.H, span = Math.ceil((B + 2 * ay) / st);
      const edge = [];
      for (let yy = y0; yy <= y1 + (span + 1) * st; yy += st) edge.push(Math.max(sp.rightAt(yy, yy) || 0, textRight(yy - geo.fs * 0.8, yy)));
      let best = Infinity, from = 0, to = 0;
      for (let i = 0; y0 + i * st <= y1; i++) {
        let m = 0;
        for (let k = i; k <= i + span; k++) m = Math.max(m, edge[k]);
        if (m < best - 0.5) { best = m; from = to = i; } else if (m <= best + 0.5 && i === to + 1) to = i;
      }
      if (best < Infinity && best > 0) {
        y = y0 + ((from + to) / 2) * st + ay; x = best + ax;
      } else {
        const neck = S[Math.floor(S.length / 6)];
        y = neck.yc - 20; x = neck.x1 + 14;
      }
    } else {
      y = S[0].base - geo.fs * 0.9;
      x = textRight(y - 4, y + 26) + 22;
    }
    // the hero clips its overflow: make room under the last line for the hem pill
    if (stageH == null) stageH = parseFloat(stage.style.height) || stage.clientHeight;
    stage.style.height = (look === 'hem' ? Math.max(stageH, Math.ceil(y + 72)) : stageH) + 'px';
    btn.style.left = x.toFixed(1) + 'px';
    btn.style.top = y.toFixed(1) + 'px';
    if (look === 'cursor' && !tag) {
      tag = document.createElement('div');
      tag.className = 'snd-tag';
      tag.setAttribute('aria-hidden', 'true');
      tag.innerHTML = btn.querySelector('svg').outerHTML + '<span>Click for sound</span>';
      document.body.appendChild(tag);
    }
    if (tag) tag.classList.remove('is-on');
  }
  /** cursor look: the tag follows the cursor while it is over the text and the sound is off */
  function moveTag(e) {
    if (!tag) return;
    let over = false;
    if (P.switch === 'cursor' && !btn.hidden && !audible() && enabled()) {
      const [x, y] = local(e);
      for (const s of S) if (y > s.base - geo.lh && y <= s.base + geo.lh * 0.3) { over = x > s.x0 - 4 && x < s.x1 + 12; break; }
    }
    tag.classList.toggle('is-on', over);
    if (over) tag.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`;
  }
  window.addEventListener('pointermove', moveTag, { passive: true });
  if (btn) {
    btn.addEventListener('click', () => setSound(!audible(), true));
    fine.addEventListener && fine.addEventListener('change', placeSwitch);
    hover.addEventListener && hover.addEventListener('change', placeSwitch);
    label();
  }
  // browsers start sound only after a click, tap or key press
  const gesture = (e) => {
    if (!SND() || !P.sound || !P.autoSound || SND().running) return;
    if (e.target && e.target.closest && e.target.closest('[data-sound], [data-sound-toggle]')) return;   // those switch it themselves
    SND().unlock().then(() => { label(); warm(); });
  };
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((t) => window.addEventListener(t, gesture, { capture: true, passive: true }));
  if (SND()) SND().set({ volume: P.volume, tone: P.tone, ring: P.ring });

  // ---------- hooks ----------
  root.addEventListener('split:layout', build);
  if (window.__split) build();
  reduce.addEventListener && reduce.addEventListener('change', () => { if (reduce.matches) S.forEach(sleep); });

  /** Pluck every line from crown to hem, at the given fraction of its length (the panel's "Strum"). */
  function strum(gapMs = 16, at = 0.6) {
    if (!S.length) return;
    S.forEach((s, k) => setTimeout(() => {
      if (!S.includes(s)) return;
      wake(s);
      s.hold = null;
      pluckShape(s, s.x0 + s.L * at, P.depth * geo.lh);
      sound(s, s.x0 + s.L * at, 0.6, 0);
    }, k * gapMs));
  }
  window.__strings = {
    P, DEFAULTS, KEY,
    /** where the settings start on this device (DEFAULTS, with touchVolume as the volume on touch screens) */
    START,
    /** where the settings start for a motif (default: the one drawn now), and the settings motifs may set */
    startFor: (id) => startFor(id || motifId || 'article'),
    get motifKeys() { return motifKeys(); },
    /** the text's values of those (for Copy settings: DEFAULTS holds the text's) */
    get textValues() { const o = {}; motifKeys().forEach((k) => { o[k] = motifId === 'article' ? P[k] : own.article ? own.article[k] : BASE[k]; }); return o; },
    get touch() { return !hover.matches; },
    get strings() { return S; },
    get geo() { return geo; },
    get enabled() { return enabled(); },
    /** for tests: pluck line i at a fraction of its length by amp line heights */
    pluck(i, at = 0.5, amp = 0.6) { const s = S[i]; if (!s) return; wake(s); pluckShape(s, s.x0 + s.L * at, amp * geo.lh); sound(s, s.x0 + s.L * at, 0.7, 0); },
    wake: (i) => S[i] && wake(S[i]),
    /** for tests: advance the physics by ms in 60 fps steps, without waiting for the screen */
    tick(ms, fps = 60) { for (let t = 0; t < ms; t += 1000 / fps) { step(1 / fps); if (motif && motif.advance) motif.advance(S, env, 1 / fps); S.forEach((s) => { if (s.active && settled(s)) sleep(s); }); } if (motif) render(); else S.forEach((s) => s.active && draw(s)); },
    /** the motif being drawn ('article', 'silk', 'shimmer'), and whether it is the text */
    get motif() { return motifId; },
    get textual() { return !motif; },
    render: () => render(),
    /** for changes (split-change.js): draw the canvas motif whole (no draw-in) between two stage heights,
        into a 2D context already set to stage coordinates, at clock t (s; default: its own). false for the text */
    paint(c, y0, y1, t) {
      if (!motif || !S.length) return false;
      const keep = { rv, t: env.t, y0: env.y0, y1: env.y1 };
      rv = null; env.y0 = y0; env.y1 = y1;
      if (t != null) env.t = t;
      c.save();
      try { motif.draw(c, S, env); } finally {
        c.restore();
        rv = keep.rv; env.t = keep.t; env.y0 = keep.y0; env.y1 = keep.y1;
      }
      return true;
    },
    /** what a change needs to let the motif leave its own way: the motif, its strings and its clock */
    get scene() { return { id: motifId, motif, S, geo, t: env.t || performance.now() / 1000, P }; },
    /** for changes (split-change.js): reveal the canvas motif row by row with fn(row) => 0–1 (null: all of it) */
    revealWith(fn) { revealBy = fn || null; if (fn) kick(); else if (motif) render(); },
    /** for tests: show a canvas motif's draw-in at ms from its start (screenshots of a motif arriving) */
    seekReveal(ms) { if (rv) { const d = rv.end - rv.t0; rv.t0 = performance.now() - ms; rv.end = rv.t0 + d; render(); } },
    /** for tests: stop the clock (true) so tick() alone moves the strings, or start it again (false) */
    pause(on = true) { paused = !!on; if (!paused) kick(); },
    strum,
    get audible() { return audible(); },
    /** true where scrolling plays the lines (touch screens, unless P.scroll says otherwise) */
    get scrolling() { return scrolling(); },
    /** for tests: as if the pick had moved from one stage y to another over ms (the page scrolling) */
    scrollPast(y0, y1, ms = 16) { const now = performance.now(); Object.assign(pick, { y: y0, t: now - ms, vh0: window.innerHeight }); pass(y1, window.innerHeight, now); },
    /** switch the sound, as the neck button does (remembered for this visit) */
    setSound: (on) => setSound(on, true),
    changed(k) {
      if (k === 'sound') setSound(P.sound, false);
      if (SND() && ['volume', 'tone', 'ring'].includes(k)) SND().set({ volume: P.volume, tone: P.tone, ring: P.ring });
      if (['tone', 'ring', 'scale', 'root', 'spread'].includes(k)) warm();
      if (k === 'mode') letGoAll();
      if (k === 'switch' || k === 'scroll') placeSwitch();
      if (k === 'scroll') pick.y = NaN;
    },
  };
})();
