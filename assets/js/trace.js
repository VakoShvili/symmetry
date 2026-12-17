/*
 * Silhouette text tracing.
 *
 * Lays text out line by line around the cut-out figure. For every line we
 * look up the figure's real outline (window.FIGURE_CONTOUR: the outermost
 * opaque pixel per row of the cut-out) across the full height of that line,
 * so no glyph ever touches her, and each line starts or ends exactly where
 * her body does.
 *
 * Source content stays in the DOM as normal, semantic HTML (read by screen
 * readers, shown as-is without JS). The engine draws an aria-hidden copy and
 * positions the real interactive elements (buttons, address) into the shape.
 */
(function () {
  'use strict';

  const C = window.FIGURE_CONTOUR;
  const hero = document.querySelector('[data-hero]');
  if (!C || !hero) return;

  const stage = hero.querySelector('[data-stage]');
  const figure = hero.querySelector('[data-figure]');
  const layer = hero.querySelector('[data-trace]');
  const root = document.documentElement;
  if (/[?&]still\b/.test(location.search)) root.classList.add('still');

  /* ---------- contour helpers ---------- */
  const N = C.n;
  const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const centres = (f0, f1) => {
    const out = [];
    for (let i = Math.floor(f0 * N); i < Math.floor(f1 * N); i++) if (C.R[i] > 0) out.push((C.L[i] + C.R[i]) / 2);
    return out;
  };
  const SPINE = median(centres(0.02, 0.95));          // horizontal centre of the figure
  const HEAD_BOTTOM = (() => {                          // where the shoulders start (head + neck zone ends)
    for (let i = Math.floor(0.12 * N); i < N; i++) if (C.R[i] - C.L[i] > 0.42) return i / N;
    return 0.17;
  })();
  const FIG_TOP = C.R.findIndex((r) => r > 0) / N;

  /** Figure extents (container px) across the vertical band [y0, y1], or null if she isn't there. */
  function extent(fig, y0, y1) {
    let i0 = Math.floor(((y0 - fig.y) / fig.h) * N);
    let i1 = Math.ceil(((y1 - fig.y) / fig.h) * N);
    if (i1 < 0 || i0 > N - 1) return null;
    i0 = Math.max(0, i0); i1 = Math.min(N - 1, i1);
    let l = Infinity, r = -Infinity;
    for (let i = i0; i <= i1; i++) {
      if (C.R[i] > 0) { if (C.L[i] < l) l = C.L[i]; if (C.R[i] > r) r = C.R[i]; }
    }
    if (r < 0) return null;
    return { l: fig.x + l * fig.w, r: fig.x + r * fig.w };
  }

  /* ---------- measuring ---------- */
  const ctx = document.createElement('canvas').getContext('2d');
  const cache = new Map();
  function textWidth(text, font) {
    const k = font + '\u0000' + text;
    let w = cache.get(k);
    if (w === undefined) { ctx.font = font; w = ctx.measureText(text).width; cache.set(k, w); }
    return w;
  }
  const charCount = (t) => Array.from(t).length;
  /** Vertical extent of the actual ink of `text` set in a line box of height L whose top is `top`. */
  function inkBand(text, font, top, L) {
    ctx.font = font;
    const m = ctx.measureText(text);
    const A = m.fontBoundingBoxAscent || 0, D = m.fontBoundingBoxDescent || 0;
    const base = top + (L - (A + D)) / 2 + A;
    return [base - (m.actualBoundingBoxAscent || A), base + (m.actualBoundingBoxDescent || D)];
  }

  /* ---------- typographic styles ---------- */
  // Read once from CSS custom properties so the look stays themeable in CSS.
  function readTokens() {
    const cs = getComputedStyle(root);
    const v = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
    return {
      serif: v('--serif', 'serif'),
      sans: v('--sans', 'sans-serif'),
    };
  }
  let T = readTokens();

  const STYLES = {
    // display list items: weight, italic, uppercase, size multiplier ceiling
    roman:   { w: 400, i: false, caps: false },
    italic:  { w: 400, i: true,  caps: false },
    caps:    { w: 500, i: false, caps: true  },
    heavy:   { w: 600, i: false, caps: false },
  };
  const fontOf = (st, px, family) => `${st.i ? 'italic ' : ''}${st.w} ${px}px ${family}`;

  /* ---------- layout ---------- */
  function readSources() {
    const blocks = [];
    hero.querySelectorAll('[data-src], [data-place]').forEach((el) => {
      blocks.push({
        el,
        kind: el.hasAttribute('data-place') ? 'place' : el.getAttribute('data-src'),
        side: el.getAttribute('data-side') || el.getAttribute('data-place') || 'left',
        sideNarrow: el.getAttribute('data-side-narrow'),
        gap: parseFloat(el.getAttribute('data-gap') || '0'),
      });
    });
    return blocks;
  }
  const blocks = readSources();
  const headline = blocks.find((b) => b.kind === 'headline');

  function chooseMode(W, vh) {
    // The figure is always horizontally centred. Its height sets everything.
    const aspect = C.w / C.h;
    let mode;
    if (W >= 1080) {
      mode = 'wide';
    } else if (W >= 700) {
      mode = 'mid';
    } else {
      mode = 'narrow';
    }
    let H;
    if (mode === 'wide') H = Math.min(vh * 1.9, W * 1.32);
    else if (mode === 'mid') H = Math.min(vh * 1.45, W * 1.75);
    else H = Math.min(W * 2.25, 980);
    H = Math.max(mode === 'narrow' ? 640 : 1050, Math.min(H, 2300));
    return { mode, H, w: H * aspect };
  }

  function layout(fill) {
    fill = fill || { left: 1, right: 1 };
    T = readTokens();
    const W = stage.clientWidth;
    const vh = Math.max(560, Math.min(window.innerHeight, 1400));
    const { mode, H, w } = chooseMode(W, vh);
    root.dataset.traceMode = mode;

    const margin = Math.max(16, Math.min(64, W * 0.044));
    const gap = Math.max(7, Math.min(18, w * 0.022));
    const navH = (document.querySelector('[data-nav]') || { offsetHeight: 64 }).offsetHeight;

    const fig = { w, h: H, x: W / 2 - SPINE * w, y: 0 };
    const spineX = W / 2;
    const unit = mode === 'narrow' ? 13.5 : Math.max(12.5, Math.min(23, H * 0.0124));   // base list size

    // Text bands: the inner edge is her outline, the outer edge is one straight line
    // (as in the printed spread), set so the band is never narrower than colMin.
    let maxR = 0, minL = 1;
    for (let i = Math.floor(HEAD_BOTTOM * N); i < Math.floor(0.9 * N); i++) {
      if (C.R[i] > 0) { maxR = Math.max(maxR, C.R[i]); minL = Math.min(minL, C.L[i]); }
    }
    // both bands share one minimum width, so the composition stays symmetric around her
    const colMinL = Math.max(170, Math.min(300, W * 0.155));
    const colMinR = Math.max(170, Math.min(300, W * 0.155));
    const outR = mode === 'narrow' ? W - margin : Math.min(W - margin, fig.x + maxR * w + gap + colMinR);
    const outL = mode === 'narrow' ? margin : Math.max(margin, fig.x + minL * w - gap - colMinL);

    // Scale of the headline type; it wraps around her head in wide/mid modes.
    const around = mode !== 'narrow';
    hero.classList.toggle('is-headline-above', !around);

    // Vertical placement: the figure sits just under the nav; in narrow mode the headline sits above her.
    let topPad = navH + Math.max(10, vh * 0.012);
    if (!around && headline) topPad = 0; // headline is in normal flow above the stage
    fig.y = topPad - FIG_TOP * H + (around ? Math.max(0, vh * 0.02) : 8);

    const frag = document.createDocumentFragment();
    const lines = [];
    let bottom = fig.y + H;

    /* side geometry for a band [y0,y1] */
    function slot(side, y0, y1, free) {
      const e = extent(fig, y0 - gap * 0.35, y1 + gap * 0.35);
      if (side === 'left') {
        const x1 = (e ? e.l : spineX) - gap;
        const x0 = free ? margin : outL;
        return { x0, x1, w: x1 - x0, hug: 'end', clear: !e };
      }
      const x0 = (e ? e.r : spineX) + gap;
      const x1 = free ? W - margin : outR;
      return { x0, x1, w: x1 - x0, hug: 'start', clear: !e };
    }

    function emit(cls, text, x, y, wpx, font, extra, align) {
      const s = document.createElement('span');
      s.className = 'tl ' + cls + (align === 'end' ? ' is-end' : '');
      s.textContent = text;
      s.style.cssText = `--i:${Math.min(lines.length, 60)};left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${Math.max(0, wpx).toFixed(1)}px;font:${font};${extra || ''}`;
      frag.appendChild(s);
      const rec = { x, y, w: wpx, text, cls, el: s };
      lines.push(rec);
      return rec;
    }

    /* ---- headline around the head ---- */
    const cursor = { left: 0, right: 0 };
    const start = { left: 0, right: 0 };
    const anchored = [];
    const sideOf = (b) => (mode === 'narrow' && b.sideNarrow) ? b.sideNarrow : b.side;
    if (headline) {
      const parts = Array.from(headline.el.querySelectorAll('[data-part]')).map((p) => p.textContent.trim());
      const st = { w: 400, i: false };
      const fam = T.serif;
      if (around && parts.length) {
        headline.el.classList.add('is-traced');
        // rows of [left, right]; one size for all rows, as large as the narrowest row allows
        const rows = [];
        for (let i = 0; i < parts.length; i += 2) rows.push([parts[i], parts[i + 1] || '']);
        const startY = fig.y + (FIG_TOP + 0.004) * H;
        const zoneBottom = fig.y + HEAD_BOTTOM * H;
        let size = Math.min(W * 0.085, H * 0.07, 140);
        for (let it = 0; it < 6; it++) {
          let ok = size;
          const lh = size * 1.0;
          rows.forEach((r, k) => {
            const y0 = startY + k * lh;
            const bl = inkBand(r[0], fontOf(st, size, fam), y0, lh), br = inkBand(r[1] || r[0], fontOf(st, size, fam), y0, lh);
            const L = slot('left', bl[0], bl[1]), R = slot('right', br[0], br[1]);
            const wl = textWidth(r[0], fontOf(st, 100, fam)) / 100;
            const wr = textWidth(r[1], fontOf(st, 100, fam)) / 100;
            ok = Math.min(ok, L.w / wl, r[1] ? R.w / wr : Infinity);
          });
          // keep the rows inside the head + neck zone where there is room
          ok = Math.min(ok, (zoneBottom - startY) / rows.length);
          size = Math.max(18, ok * 0.995);
        }
        const lh = size * 1.0;
        const font = fontOf(st, size, fam);
        rows.forEach((r, k) => {
          const y = startY + k * lh;
          const bl = inkBand(r[0], font, y, lh), br = inkBand(r[1] || r[0], font, y, lh);
          const L = slot('left', bl[0], bl[1]), R = slot('right', br[0], br[1]);
          const wl = textWidth(r[0], font), wr = textWidth(r[1], font);
          // generous boxes, anchored on the side that faces her: any rendering difference grows outward
          emit('tl--head', r[0], L.x1 - wl * 1.1, y, wl * 1.1, font, 'line-height:' + lh + 'px', 'end');
          if (r[1]) emit('tl--head', r[1], R.x0, y, wr * 1.1, font, 'line-height:' + lh + 'px');
        });
        cursor.left = cursor.right = startY + rows.length * lh + unit * 1.2;
      } else {
        headline.el.classList.remove('is-traced');
        cursor.left = cursor.right = fig.y + HEAD_BOTTOM * H * 0.55;
      }
    }

    // In narrow mode text starts where the columns open up (below the elbows' widest point is not required:
    // slots that are too narrow are simply skipped).
    const stopY = fig.y + H * 0.985;
    start.left = cursor.left; start.right = cursor.right;

    blocks.forEach((b) => {
      if (b.kind === 'headline') return;
      const side = sideOf(b);
      if (side === 'flow') {                       // shown in normal flow below the figure
        b.el.classList.remove('is-traced', 'is-placed');
        b.el.style.left = b.el.style.top = '';
        return;
      }
      const u = unit * (fill[side] || 1);
      let y = cursor[side] + b.gap * u;

      if (b.kind === 'para') {
        b.el.classList.add('is-traced');
        const serif = b.el.hasAttribute('data-serif');
        const rag = b.el.hasAttribute('data-rag');      // flush against her, ragged outer edge
        const size = serif ? Math.max(17, Math.min(30, unit * parseFloat(b.el.getAttribute('data-s') || '1.1')))
                           : Math.max(15.5, Math.min(18, unit * 0.86));
        const lh = Math.round(size * (serif ? 1.28 : 1.62));
        const font = serif ? `italic 400 ${size}px ${T.serif}` : `400 ${size}px ${T.sans}`;
        const minW = Math.max(serif ? 150 : 150, size * (serif ? 8.5 : 11));
        const words = b.el.textContent.trim().split(/\s+/);
        const ww = words.map((wd) => textWidth(wd, font));
        const space = textWidth(' ', font);
        const n = words.length;
        // usable line slots from here down (bands narrower than minW are skipped)
        const slots = [];
        const ink = inkBand('ÁHgjy', font, 0, lh);
        for (let yy = y, guard = 0; slots.length < n && guard < 4000 && yy < stopY + H; guard++) {
          const sl = slot(side, yy + Math.min(0, ink[0]), yy + Math.max(lh, ink[1]));
          if (sl.w >= minW) { sl.y = yy; slots.push(sl); yy += lh; } else yy += lh * 0.25;
        }
        // a paragraph never jumps across her arm: use the first unbroken run of lines it fits in
        const runs = [];
        slots.forEach((sl, idx) => {
          if (idx && sl.y - slots[idx - 1].y > lh * 1.5) runs.push([]);
          if (!runs.length) runs.push([]);
          runs[runs.length - 1].push(sl);
        });
        const solve = (sl) => {
          const slots = sl, K = sl.length;
          // optimal breaks (Knuth–Plass style): minimise total stretch across all lines,
          // each line having its own width because her outline changes line by line.
          const INF = 1e12;
          const best = Array.from({ length: n + 1 }, () => new Float64Array(K + 1).fill(INF));
          const next = Array.from({ length: n + 1 }, () => new Int32Array(K + 1).fill(-1));
          for (let k = 0; k <= K; k++) best[n][k] = 0;
          for (let i = n - 1; i >= 0; i--) {
            for (let k = K - 1; k >= 0; k--) {
              const wmax = slots[k].w;
              let nat = -space;
              for (let j = i + 1; j <= n; j++) {
                nat += space + ww[j - 1];
                if (nat > wmax && j > i + 1) break;
                if (best[j][k + 1] >= INF) continue;
                let c;
                const slack = wmax - nat;
                if (rag) {
                  const r = slack / wmax;                                   // ragged: keep line lengths even
                  c = (j === n ? 0 : r * r * 400) + (j - i === 1 ? 250 : 0) + (nat > wmax ? 1e6 : 0);
                } else if (j === n) c = (j - i === 1 ? 600 : 0) + (nat < wmax * 0.3 ? 60 : 0); // last line: a lone word is not ok
                else {
                  const gaps = j - i - 1;
                  if (gaps === 0) c = 5000 + 2000 * (slack / wmax);        // a single stretched word: avoid
                  else { const r = slack / gaps / space; c = 10 + r * r * 100 + (r > 2.2 ? 3000 : 0); }
                  if (nat > wmax) c += 1e6;                                // overfull (only a too-long word)
                }
                const t = c + best[j][k + 1];
                if (t < best[i][k]) { best[i][k] = t; next[i][k] = j; }
              }
            }
          }
          return { best, next, slots, K };
        };
        let sol = null;
        for (const run of runs) { const t = solve(run); if (t.best[0][0] < 1e6) { sol = t; break; } }
        if (!sol) sol = solve(slots);
        const { next, K } = sol;
        const slotsUsed = sol.slots;
        let i = 0, k = 0;
        while (i < n && k < K && next[i][k] > 0) {
          const j = next[i][k];
          const sl = slotsUsed[k];
          const last = j >= n;
          const text = words.slice(i, j).join(' ');
          const nat = textWidth(text, font);
          if (rag) emit('tl--para is-last' + (serif ? ' is-serif' : ''), text, sl.hug === 'end' ? sl.x1 - nat * 1.06 : sl.x0, sl.y, nat * 1.06, font, `line-height:${lh}px`, sl.hug === 'end' ? 'end' : '');
          else emit('tl--para' + (serif ? ' is-serif' : '') + (last ? ' is-last' : ''), text, sl.x0, sl.y, last ? nat + 1 : sl.w, font, `line-height:${lh}px`);
          y = sl.y + lh; i = j; k++;
        }
        cursor[side] = y;
        return;
      }

      if (b.kind === 'list') {
        b.el.classList.add('is-traced');
        const items = Array.from(b.el.querySelectorAll('li'));
        const fam = b.el.hasAttribute('data-sans') ? T.sans : T.serif;
        const tight = parseFloat(b.el.getAttribute('data-leading') || '1.04');
        const placed = [];
        for (const li of items) {
          const text = li.textContent.trim();
          const st = STYLES[li.getAttribute('data-style') || 'roman'] || STYLES.roman;
          const mult = parseFloat(li.getAttribute('data-s') || '1');
          const shown = st.caps ? text.toUpperCase() : text;
          const n = charCount(shown);
          const multiWord = /\s/.test(shown);
          const w1 = textWidth(shown, fontOf(st, 100, fam)) / 100;
          const fs = Math.min(fill[side] || 1, 1.18);           // type grows a little…
          const lead = (fill[side] || 1) / fs;                   // …leading takes the rest
          const sBase = unit * fs * mult;
          const sCap = sBase * (multiWord ? 2.15 : 1.5);     // may grow this much to fill its band
          const sMin = mode === 'narrow' ? 12.5 : Math.max(12, unit * 0.72);
          const lsCap = st.caps ? 0.32 : multiWord ? 0.02 : 0.05;  // em; lowercase barely tracked
          let size = 0, s;
          // find the next band wide enough for this item (bands that are too narrow are skipped);
          // an item that finds no room within a short distance is left out of the drawing
          // (it stays in the accessible source list)
          const L = (sz) => sz * tight * Math.min(lead, 1.3);
          const band = (sz, yy) => inkBand(shown, fontOf(st, sz, fam), yy, L(sz));
          for (let yy = y, limit = y + u * 14; yy < Math.min(limit, stopY); yy += u * 0.5) {
            const bb = band(sBase, yy);
            s = slot(side, bb[0], bb[1]);
            const fit = s.w / w1;
            if (fit >= sMin) { size = Math.min(sCap, fit); y = yy; break; }
          }
          if (!size) { if (y > stopY) break; continue; }
          // settle: the band for the final size may be narrower (taller lines see more of her)
          for (let k = 0; k < 3; k++) {
            const bb = band(size, y);
            s = slot(side, bb[0], bb[1]);
            size = Math.max(sMin * 0.9, Math.min(size, s.w / w1));
          }
          const lh = L(size);
          const font = fontOf(st, size, fam);
          const natural = textWidth(shown, font);
          const slack = s.w - natural;
          let ls = 0;
          if (n > 1 && slack > 0) ls = Math.min(slack / (n - 1), size * lsCap);
          const used = natural + ls * (n - 1);
          let x, wpx, cls = 'tl--item', al;
          const spaces = (shown.match(/\s/g) || []).length;
          const perGap = spaces ? (s.w - used) / spaces : Infinity;
          if (multiWord && perGap <= size * 0.3) { x = s.x0; wpx = s.w + ls; cls += ' is-justify'; } // justify across the band
          else if (s.hug === 'end') { wpx = (used + ls) * 1.06; x = s.x1 - wpx; al = 'end'; } // hug her outline,
          else { x = s.x0; wpx = (used + ls) * 1.06; }                                       // anchored on her side
          placed.push({ rec: emit(cls + (st.caps ? ' is-caps' : ''), shown, x, y, wpx, font,
            `line-height:${lh.toFixed(2)}px;letter-spacing:${ls.toFixed(2)}px`, al), y, lh });
          y += lh;
        }
        // a word stranded on its own beside her elbow or hem reads as a stray: drop it
        const groups = [];
        placed.forEach((p, k) => {
          if (!k || p.y - (placed[k - 1].y + placed[k - 1].lh) > p.lh * 1.5) groups.push([]);
          groups[groups.length - 1].push(p);
        });
        if (groups.length > 1) groups.filter((g) => g.length === 1).forEach(([p]) => {
          p.rec.el.remove();
          lines.splice(lines.indexOf(p.rec), 1);
        });
        cursor[side] = y;
        return;
      }

      if (b.kind === 'place' && b.el.hasAttribute('data-anchor')) { anchored.push({ b, side }); return; }
      if (b.kind === 'place') {
        const el = b.el;
        el.classList.add('is-placed');
        el.style.left = '0px'; el.style.top = '0px'; el.style.width = '';
        const natW = el.offsetWidth;
        const minW = parseFloat(el.getAttribute('data-minw') || '0') || Math.min(natW, 190);
        let s, guard = 0, bh = el.offsetHeight;
        while (true) {
          s = slot(side, y, y + bh);
          if (s.w >= minW || guard++ > 600) break;
          y += u * 0.5;
        }
        for (let k = 0; k < 3; k++) {             // wrap to the band, then re-check the taller band
          const wv = Math.min(natW, s.w);
          el.style.width = wv + 'px';
          bh = el.offsetHeight;
          s = slot(side, y, y + bh);
        }
        const bw = Math.min(natW, s.w);
        el.style.width = bw + 'px';
        const align = el.getAttribute('data-align') || 'hug';
        const x = align === 'outer' ? (side === 'left' ? s.x0 : s.x1 - bw) : (s.hug === 'end' ? s.x1 - bw : s.x0);
        el.style.left = x + 'px';
        el.style.top = y + 'px';
        y += el.offsetHeight;
        cursor[side] = y;
      }
    });
    // elements pinned beside her hem (address, scroll cue)
    anchored.forEach(({ b, side }) => {
      const el = b.el;
      el.classList.add('is-placed');
      el.style.left = '0px'; el.style.top = '0px'; el.style.width = '';
      const natW = el.offsetWidth, bh = el.offsetHeight;
      let yb = fig.y + H * parseFloat(el.getAttribute('data-anchor') || '0.97') - bh;
      let s = slot(side, yb, yb + bh);
      for (let k = 0; k < 80 && s.w < natW && yb > Math.max(cursor[side] + unit * 2, fig.y + H * 0.6); k++) {
        yb -= unit * 0.5; s = slot(side, yb, yb + bh);
      }
      if (s.w < natW * 0.92) {                       // no room beside her: it follows the figure instead
        el.classList.remove('is-placed');
        el.style.left = el.style.top = el.style.width = '';
        return;
      }
      el.style.width = natW + 'px';
      el.style.left = (s.hug === 'end' ? s.x1 - natW : s.x0) + 'px';
      el.style.top = yb + 'px';
      if (side === 'left') cursor.left = Math.max(cursor.left, 0); // anchored items don't count toward fill
    });

    bottom = Math.max(bottom, cursor.left, cursor.right);
    layer.replaceChildren(frag);
    const fix = [];
    layer.querySelectorAll('.is-justify, .tl--para:not(.is-last)').forEach((el) => {
      if (el.scrollWidth > el.clientWidth + 0.5) fix.push([el, el.clientWidth / el.scrollWidth]);
    });
    fix.forEach(([el, k]) => { el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * k * 0.995).toFixed(2) + 'px'; });

    figure.style.cssText = `left:${fig.x.toFixed(1)}px;top:${fig.y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${H.toFixed(1)}px`;
    stage.style.height = Math.ceil(bottom + Math.max(24, unit * 2)) + 'px';
    hero.classList.add('is-ready');
    // expose for tests / debugging
    window.__trace = { fig, lines, mode, W, margin, gap, fill, outL, outR, extent: (a, b2) => extent(fig, a, b2) };
    return { fig, start, end: { left: cursor.left, right: cursor.right }, mode };
  }

  const FILL_TO = 0.8;   // columns run from her head to just below the knee; the hem stays quiet

  /** Lay out, then scale each side's type so its column runs the length of her body. */
  function run() {
    let f = { left: 1, right: 1 };
    let r = layout(f);
    for (let pass = 0; pass < 2; pass++) {
      const target = r.fig.y + r.fig.h * (r.mode === 'narrow' ? 0.9 : FILL_TO);
      const nf = {};
      for (const side of ['left', 'right']) {
        const used = r.end[side] - r.start[side];
        const want = target - r.start[side];
        nf[side] = used > 40 ? Math.max(0.8, Math.min(1.55, f[side] * (want / used))) : f[side];
      }
      if (Math.abs(nf.left - f.left) < 0.01 && Math.abs(nf.right - f.right) < 0.01) break;
      f = nf;
      r = layout(f);
    }
  }

  /* ---------- scheduling ---------- */
  let raf = 0, lastW = 0, lastH = 0;
  function schedule() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const W = stage.clientWidth, Hh = window.innerHeight;
      // ignore pure height jitter from mobile URL bars
      if (W === lastW && Math.abs(Hh - lastH) < 120 && hero.classList.contains('is-ready')) return;
      lastW = W; lastH = Hh;
      run();
    });
  }
  const fontsReady = Promise.all([
    document.fonts.load(`400 40px ${getComputedStyle(root).getPropertyValue('--serif')}`),
    document.fonts.load(`italic 400 40px ${getComputedStyle(root).getPropertyValue('--serif')}`),
    document.fonts.load(`500 40px ${getComputedStyle(root).getPropertyValue('--serif')}`),
    document.fonts.load(`400 16px ${getComputedStyle(root).getPropertyValue('--sans')}`),
  ]).catch(() => {});
  fontsReady.then(() => document.fonts.ready).then(() => { cache.clear(); lastW = 0; schedule(); });
  new ResizeObserver(schedule).observe(stage);
  window.addEventListener('resize', schedule);
  window.__relayout = () => { cache.clear(); lastW = 0; run(); };
})();
