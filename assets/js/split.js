/* Version B hero.
   The photograph is cropped on one vertical line through her figure. To the right of that line,
   the opening of the article recreates her missing half: every line starts at the crop and ends
   exactly on her outline, so the paragraph itself draws her.

   How: line widths come from her outline (window.FIGURE_CONTOUR, written by scripts/export.py) at
   each line's height. A whole-paragraph optimiser (Knuth–Plass style) with light hyphenation picks
   the line breaks so that the spacing stays even where she is narrow; each line is then justified
   with a little word and letter spacing. Whatever does not fit inside her continues below in an
   ordinary column. The full article stays in the page as real text for screen readers and search;
   the drawn lines are aria-hidden.

   Tuning: data-crop on [data-split] = where the cut falls, as a fraction of the figure's width. */
(function () {
  'use strict';
  const C = window.FIGURE_CONTOUR;
  const root = document.querySelector('[data-split]');
  if (!C || !root) return;

  const stage = root.querySelector('[data-stage]');
  const img = root.querySelector('[data-figure]');
  const layer = root.querySelector('[data-text]');
  const head = root.querySelector('[data-head]');
  const cta = root.querySelector('[data-cta]');
  const article = document.querySelector('[data-article]');
  // the page's side margin (--m, set in split.css), read from the CSS so there is one source for it
  const mProbe = document.createElement('div');
  mProbe.setAttribute('aria-hidden', 'true');
  mProbe.style.cssText = 'position:absolute;left:0;top:0;width:var(--m);height:0;visibility:hidden;pointer-events:none';
  root.appendChild(mProbe);
    if (/[?&]still\b/.test(location.search)) document.documentElement.classList.add('still');

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- the article ----------
  const paras = Array.from(article.querySelectorAll('p')).map((p) => p.textContent.trim().replace(/\s+/g, ' '));
  // tokens in reading order; paragraphs run on, so the shape stays solid (the text is decorative)
  const words = [];
  paras.forEach((p, pi) => p.split(' ').forEach((t) => words.push({ t, p: pi })));

  // ---------- light, conservative hyphenation: morpheme boundaries only ----------
  const SUFFIX = ['tions', 'tion', 'sions', 'sion', 'ments', 'ment', 'nesses', 'ness', 'ings', 'ing', 'ably', 'able',
    'ibly', 'ible', 'fully', 'ful', 'ously', 'ous', 'ences', 'ence', 'ances', 'ance', 'ities', 'ity', 'ally', 'less',
    'ship', 'wards', 'ward', 'ular'].sort((a, b) => b.length - a.length);
  // [prefix, must the next letter be a consonant?]
  const PREFIX = [['photo', 0], ['under', 0], ['over', 0], ['after', 0], ['every', 0], ['some', 0], ['any', 1],
    ['there', 0], ['where', 0], ['counter', 0], ['micro', 0], ['trans', 0], ['super', 0], ['treat', 0], ['recom', 0],
    ['with', 0], ['out', 1], ['day', 1], ['sun', 1], ['half', 0], ['con', 1], ['com', 1], ['dis', 1], ['per', 1],
    ['sur', 1], ['in', 1], ['re', 1]].sort((a, b) => b[0].length - a[0].length);
  const VOWEL = /[aeiouy]/;
  const DIGRAPH = new Set(['th', 'sh', 'ch', 'ph', 'wh', 'gh', 'ck', 'ng', 'qu', 'wr', 'kn', 'gn']);
  const isV = (w, i) => i >= 0 && i < w.length && (/[aeiou]/.test(w[i]) || (w[i] === 'y' && i > 0));
  const hyCache = new Map();
  /** Break points (character offsets) inside a word, at least three letters from either end. */
  function hyphenate(word) {
    if (hyCache.has(word)) return hyCache.get(word);
    let out = [];
    const m = word.match(/^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/);
    if (m && m[2].length >= 7) {
      const lead = m[1].length, core = m[2], low = core.toLowerCase(), n = core.length;
      let pre = -1, suf = -1;
      for (const [p, cons] of PREFIX) {
        if (low.startsWith(p) && n - p.length >= 4 && !(cons && (VOWEL.test(low[p.length]) || low[p.length] === 'c'))) { pre = p.length; break; }
      }
      for (const s of SUFFIX) {
        if (low.endsWith(s) && n - s.length >= 4) {
          suf = n - s.length;
          // doubled consonant before -ing etc. splits between the pair: begin-ning, stop-ping
          if (low[suf - 1] === low[suf - 2] && !VOWEL.test(low[suf - 1]) && !'lsfz'.includes(low[suf - 1])) suf -= 1;
          break;
        }
      }
      if (pre > 0 && suf > 0 && suf - pre < 4) suf = -1;        // every-thing, not everyth-ing
      const pts = new Set([pre, suf]);
      // syllables: split a pair of consonants between vowels (win-dow, sum-mer, par-tic-u-lar),
      // never a digraph, and only inside the stem the prefix and suffix leave
      const lo = Math.max(3, pre > 0 ? pre + 2 : 3), hi = Math.min(n - 4, suf > 0 ? suf - 2 : n - 4);
      for (let i = lo; i <= hi; i++) {
        const v1 = isV(low, i - 2), c1 = !isV(low, i - 1), c2 = !isV(low, i), v2 = isV(low, i + 1);
        if (v1 && c1 && c2 && v2 && !DIGRAPH.has(low.slice(i - 1, i + 1))) pts.add(i);
      }
      const sorted = Array.from(pts).filter((i) => i >= 3 && n - i >= 3).sort((a, b) => a - b);
      out = sorted.filter((i, k) => k === 0 || i - sorted[k - 1] >= 2).map((i) => i + lead);
    } else {
      // explicit hyphens ("forty-minute") always allow a break after the hyphen
      for (let i = 2; i < word.length - 2; i++) if (word[i] === '-') out.push(i + 1);
    }
    hyCache.set(word, out);
    return out;
  }

  // fragments: the unit the optimiser places. A word is one or more fragments.
  const ELL = '...';   // three full stops, the client's choice, where the article is cut
  /* Highlights (the "keywords" motif, motifs.html): a few phrases of the article, listed in data-highlights
     on [data-article] and separated by "|", are set larger, each on lines of their own that run from the cut
     to her outline like every other line. A single word is sized to reach her outline; a phrase is broken
     over as few lines as it needs and justified. Each phrase is the first match after the one before it. */
  const norm = (t) => t.toLowerCase().replace(/[^a-z]/g, '');
  const HL = (article.getAttribute('data-highlights') || '').split('|')
    .map((p) => p.trim().split(/\s+/).map(norm).filter(Boolean)).filter((p) => p.length);
  const kwMode = () => HL.length > 0 && root.getAttribute('data-motif') === 'keywords';
  function makeFrags(withKw) {
    const hl = new Int16Array(words.length).fill(-1);
    if (withKw) {
      let from = 0;
      HL.forEach((p, id) => {
        for (let i = from; i + p.length <= words.length; i++) {
          let ok = true;
          for (let j = 0; j < p.length && ok; j++) ok = !words[i + j].pil && norm(words[i + j].t) === p[j];
          if (!ok) continue;
          for (let j = 0; j < p.length; j++) hl[i + j] = id;
          from = i + p.length;
          return;
        }
      });
    }
    const out = [];
    words.forEach((w, wi) => {
      const kw = hl[wi] >= 0, first = kw && (wi === 0 || hl[wi - 1] !== hl[wi]);
      const pts = w.pil || kw ? [] : hyphenate(w.t);   // a highlighted word is never broken
      let s = 0;
      pts.concat([w.t.length]).forEach((e, k, arr) => {
        const t = w.t.slice(s, e);
        out.push({ t, wi, end: k === arr.length - 1, pil: !!w.pil, explicit: t.endsWith('-'), kw, hl: hl[wi], hs: first });
        s = e;
      });
    });
    return out;
  }
  const FRAGS = { plain: makeFrags(false), kw: null };
  let frags = FRAGS.plain;

  // ---------- her outline ----------
  const N = C.n, L = C.L, R = C.R, aspect = C.w / C.h;
  let first = -1, last = -1, Lmin = 1, Rmax = 0;
  for (let i = 0; i < N; i++) {
    if (R[i] <= L[i]) continue;
    if (first < 0) first = i;
    last = i; Lmin = Math.min(Lmin, L[i]); Rmax = Math.max(Rmax, R[i]);
  }
  const TOP = first / N, BOT = (last + 1) / N;
  let crop = parseFloat(root.getAttribute('data-crop') || '0.6');
  /* The silhouette the text draws: her right half as a clean, idealised female outline rather than
     the photograph's raw edge (which includes her arm and hand). [height, x] as fractions of the
     figure, read off the photograph's proportions: crown, head, jaw, neck, shoulder, bust, waist,
     hip, knee and the gown's flare. Edit these to reshape the text. */
  const SHAPE = [
    // drawn by the client in the on-page editor (index.html?edit), refitted to the Gemini single-pass photo (take 4)
    [0.0001, 0.5732], [0.0052, 0.6281], [0.0211, 0.6588], [0.0336, 0.6793], [0.0545, 0.7006], [0.0748, 0.7031],
    [0.1026, 0.6967], [0.1198, 0.6774], [0.1343, 0.6556], [0.1490, 0.6329], [0.1619, 0.6679], [0.1680, 0.7326],
    [0.1755, 0.7947], [0.1912, 0.8316], [0.2071, 0.8416], [0.2260, 0.8355], [0.2543, 0.8216], [0.2767, 0.7959],
    [0.3037, 0.7676], [0.3145, 0.7610], [0.3281, 0.7379], [0.3445, 0.7267], [0.3535, 0.7441], [0.3709, 0.7992],
    [0.3900, 0.8477], [0.4148, 0.8734], [0.4455, 0.8879], [0.4937, 0.8868], [0.5383, 0.8747], [0.5998, 0.8502],
    [0.6497, 0.8170], [0.6847, 0.7893], [0.7307, 0.7849], [0.7653, 0.7960], [0.8024, 0.8166], [0.8408, 0.8394],
    [0.8810, 0.8645], [0.9220, 0.8890], [0.9520, 0.9123], [0.9731, 0.9430], [0.9915, 0.9969],
  ];
  // a page may carry its own outline (preview pages for alternative photos): data-shape='[[h,x],…]'
  try {
    const own = JSON.parse(root.getAttribute('data-shape') || 'null');
    if (Array.isArray(own) && own.length > 3) SHAPE.splice(0, SHAPE.length, ...own);
  } catch (e) { /* ignore a bad attribute */ }
  // ?edit: a saved outline from the on-page editor (assets/js/split-editor.js) replaces the built-in one
  const EDIT = /[?&]edit\b/.test(location.search);
  if (EDIT) {
    try {
      const saved = JSON.parse(localStorage.getItem('ivoire.split.shape.v2') || 'null');
      if (saved && Array.isArray(saved.shape) && saved.shape.length > 3) { SHAPE.splice(0, SHAPE.length, ...saved.shape); crop = saved.crop || crop; }
    } catch (e) { /* ignore a bad save */ }
  }
  const DEFAULT = { crop, shape: SHAPE.map((p) => p.slice()) };
  let SHAPE_MAX = Math.max(...SHAPE.map((p) => p[1]));
  /** Smooth (Catmull–Rom) interpolation of SHAPE at a height; -1 outside her. */
  function shapeAt(f) {
    if (f < SHAPE[0][0] || f > SHAPE[SHAPE.length - 1][0]) return -1;
    let i = 0;
    while (i < SHAPE.length - 2 && SHAPE[i + 1][0] < f) i++;
    const p0 = SHAPE[Math.max(0, i - 1)], p1 = SHAPE[i], p2 = SHAPE[i + 1], p3 = SHAPE[Math.min(SHAPE.length - 1, i + 2)];
    const t = (f - p1[0]) / (p2[0] - p1[0] || 1), t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  }
  /** The text's right edge (fraction of figure width) at its narrowest between two heights; -1 outside her. */
  function rightEdge(f0, f1) {
    const fEnd = SHAPE[SHAPE.length - 1][0];
    if (f0 <= fEnd && f1 > fEnd) f1 = fEnd;          // the last line may hang just past the hem point
    let r = Infinity;
    for (let j = 0; j <= 8; j++) {
      const v = shapeAt(f0 + (f1 - f0) * j / 8);
      if (v < 0) return -1;
      r = Math.min(r, v);
    }
    return r;
  }
  /** The top of her hair where the cut runs through it (fraction of the figure's height). */
  function crownAt() {
    for (let i = 0; i < N; i++) if (R[i] > L[i] && L[i] <= crop && R[i] >= crop) return i / N;
    return TOP;
  }
  /** The photograph's own right edge (unused for the text; kept for tests). */
  function photoEdge(f0, f1) {
    let r = Infinity;
    for (let i = Math.max(0, Math.floor(f0 * N)); i <= Math.min(N - 1, Math.ceil(f1 * N)); i++) {
      if (R[i] <= L[i]) return -1;
      r = Math.min(r, R[i]);
    }
    return r === Infinity ? -1 : r;
  }

  // ---------- measuring ----------
  const meter = document.createElement('div');
  meter.setAttribute('aria-hidden', 'true');
  meter.className = 'split__meter';
  document.body.appendChild(meter);
  function measure(strings, fs) {
    meter.style.fontSize = fs + 'px';
    const spans = strings.map((s) => { const e = document.createElement('span'); e.textContent = s; return e; });
    meter.replaceChildren(...spans);
    const out = new Map();
    spans.forEach((e, i) => out.set(strings[i], e.getBoundingClientRect().width));
    meter.replaceChildren();
    return out;
  }

  // ---------- the optimiser ----------
  /** Chooses every line break at once so the whole shape is evenly set. */
  function setLines(widths, fs) {
    const uniq = Array.from(new Set(frags.map((f) => f.t).concat(['xx', 'x x', '-', ELL])));
    const W = measure(uniq, fs);
    const sp = W.get('x x') - W.get('xx'), hy = W.get('-'), ell = W.get(ELL);
    const F = frags.length;
    const SW = new Float64Array(F + 1), SG = new Int32Array(F + 1), SC = new Int32Array(F + 1);
    for (let i = 0; i < F; i++) {
      SW[i + 1] = SW[i] + W.get(frags[i].t);
      SG[i + 1] = SG[i] + (frags[i].end ? 1 : 0);
      SC[i + 1] = SC[i] + frags[i].t.length;
    }
    const canBreak = (b) => !(frags[b - 1].end && frags[b - 1].pil);   // a pilcrow never ends a line
    const isHyph = (b) => b > 0 && b <= F && !frags[b - 1].end && !frags[b - 1].explicit;
    // the last line of a cut article ends on a whole word followed by an ellipsis
    const cut = (b) => b < F;
    const nat = (a, b, last) => SW[b] - SW[a] + (SG[b - 1] - SG[a]) * sp +
      (last && cut(b) ? ell : isHyph(b) ? hy : 0);
    const lineCost = (a, b, w, last) => {
      const gaps = SG[b - 1] - SG[a];
      const chars = SC[b] - SC[a];
      if (last && isHyph(b)) return Infinity;
      const diff = w - nat(a, b, last);
      let bad;
      if (gaps === 0) {                    // one word alone: letterspace a touch, the rest is rag
        if (diff < -0.5) return 1e9;
        const r = diff / w;
        bad = 40000 * r * r + 2500;   // no letter spacing: a lone word can't reach the outline, so avoid it
      } else {
        const stretch = gaps * sp * 1.4;
        const shrink = gaps * sp * 0.25;
        const r = diff >= 0 ? diff / stretch : diff / shrink;
        if (r < -1) return b - a <= 2 ? 1e9 : Infinity;
        const rr = Math.min(Math.abs(r), 8);
        bad = 100 * rr * rr * rr;
      }
      return (8 + bad) * (8 + bad) + (isHyph(b) ? (w < fs * 9 ? 600 : 2500) : 0);
    };

    const K = widths.length;
    let lastK = -1;
    widths.forEach((w, k) => { if (w > 0) lastK = k; });
    let cur = new Float64Array(F + 1).fill(Infinity);
    cur[0] = 0;
    const back = [];
    for (let k = 0; k < K; k++) {
      const w = widths[k];
      if (w <= 0) { back.push(null); continue; }         // no room on this line: skip it
      const next = new Float64Array(F + 1).fill(Infinity);
      const from = new Int32Array(F + 1).fill(-1);
      for (let a = 0; a < F; a++) {
        const base = cur[a];
        if (base === Infinity) continue;
        const prevHy = isHyph(a);
        for (let b = a + 1; b <= F; b++) {
          const minNat = SW[b] - SW[a] + (SG[b - 1] - SG[a]) * sp * 0.75;
          if (minNat > w && b > a + 2) break;
          if (!canBreak(b)) continue;
          let c = lineCost(a, b, w, k === lastK);
          if (c === Infinity) continue;
          if (prevHy && isHyph(b)) c += 9000;           // no two hyphens in a row
          c += base;
          if (c < next[b]) { next[b] = c; from[b] = a; }
        }
      }
      back.push(from);
      cur = next;
    }
    let end = -1, best = Infinity;
    for (let b = 1; b <= F; b++) {
      if (cur[b] === Infinity) continue;
      const c = cur[b] + (frags[b - 1].end ? 0 : 6000);  // finish on a whole word if possible
      if (c < best) { best = c; end = b; }
    }
    if (end < 0) return null;
    const lines = new Array(K).fill(null);
    let b = end;
    for (let k = K - 1; k >= 0; k--) {
      if (!back[k]) continue;
      const a = back[k][b];
      lines[k] = { a, b };
      b = a;
    }
    return { lines, bigs: [], end, sp, nat, isHyph, cut, lastK, SG, SC };
  }

  // ---------- highlights: the same optimiser, where a phrase takes a band of lines of its own ----------
  const meterKw = document.createElement('div');
  meterKw.setAttribute('aria-hidden', 'true');
  meterKw.className = 'split__meter split__meter--kw';
  document.body.appendChild(meterKw);
  /** widths per 100px in the highlights' face, at a given width axis (50 condensed … 150, its widest).
      Measured at 20px, inside the range highlights are set at: Reckless has an optical size axis, so the
      same words are a little wider small than large. */
  function measureKw(strings, wd) {
    meterKw.style.fontSize = '20px';
    meterKw.style.fontVariationSettings = `"wdth" ${wd}, "CNTR" 100`;
    const spans = strings.map((t) => { const e = document.createElement('span'); e.textContent = t; return e; });
    meterKw.replaceChildren(...spans);
    const out = new Map();
    spans.forEach((e, i) => out.set(strings[i], e.getBoundingClientRect().width * 5));
    meterKw.replaceChildren();
    return out;
  }
  const WD_MIN = 50, WD_MAX = 150;
  /* G: the band geometry from layout(): ys (row tops), wAt/wMax(y0, y1) (the room from the cut to her
     outline, at its narrowest / widest between two heights) and cap(y, short) (the largest size allowed
     for a band starting at y: 24px above the fold, a little more for a word or two below her hips). */
  function setLinesKW(widths, fs, lh, G) {
    const uniq = Array.from(new Set(frags.map((f) => f.t).concat(['xx', 'x x', '-', ELL])));
    const W = measure(uniq, fs);
    const sp = W.get('x x') - W.get('xx'), hy = W.get('-'), ell = W.get(ELL);
    const F = frags.length;
    const SW = new Float64Array(F + 1), SG = new Int32Array(F + 1), SC = new Int32Array(F + 1), KC = new Int32Array(F + 1);
    for (let i = 0; i < F; i++) {
      SW[i + 1] = SW[i] + W.get(frags[i].t);
      SG[i + 1] = SG[i] + (frags[i].end ? 1 : 0);
      SC[i + 1] = SC[i] + frags[i].t.length;
      KC[i + 1] = KC[i] + (frags[i].kw ? 1 : 0);
    }
    const canBreak = (b) => !(frags[b - 1].end && frags[b - 1].pil);
    const isHyph = (b) => b > 0 && b <= F && !frags[b - 1].end && !frags[b - 1].explicit;
    const cut = (b) => b < F;
    const nat = (a, b, last) => SW[b] - SW[a] + (SG[b - 1] - SG[a]) * sp +
      (last && cut(b) ? ell : isHyph(b) ? hy : 0);
    const lineCost = (a, b, w, last) => {
      const gaps = SG[b - 1] - SG[a];
      if (last && isHyph(b)) return Infinity;
      const diff = w - nat(a, b, last);
      let bad;
      if (gaps === 0) {
        if (diff < -0.5) return 1e9;
        const r = diff / w;
        bad = 40000 * r * r + 2500;
      } else {
        const r = diff >= 0 ? diff / (gaps * sp * 1.4) : diff / (gaps * sp * 0.25);
        if (r < -1) return b - a <= 2 ? 1e9 : Infinity;
        const rr = Math.min(Math.abs(r), 8);
        bad = 100 * rr * rr * rr;
      }
      return (8 + bad) * (8 + bad) + (isHyph(b) ? (w < fs * 9 ? 600 : 2500) : 0);
    };
    // the phrases: where each starts and ends, and its words' widths at both ends of the width axis
    const ph = [];
    frags.forEach((f, i) => { if (f.kw) { if (!ph[f.hl]) ph[f.hl] = { a0: i, a1: i + 1 }; else ph[f.hl].a1 = i + 1; } });
    const hw = Array.from(new Set(frags.filter((f) => f.kw).map((f) => f.t).concat(['xx', 'x x'])));
    // each whole phrase too: the space between its words, as the browser sets it there
    const phT = ph.map((P) => frags.slice(P.a0, P.a1).map((f) => f.t).join(' '));
    const H50 = measureKw(hw.concat(phT), WD_MIN), HMX = measureKw(hw.concat(phT), WD_MAX);
    const sp50 = H50.get('x x') - H50.get('xx'), spMX = HMX.get('x x') - HMX.get('xx');
    ph.forEach((P, i) => {
      const n = P.a1 - P.a0;
      let a0 = 0, a1 = 0;
      for (let j = P.a0; j < P.a1; j++) { a0 += H50.get(frags[j].t); a1 += HMX.get(frags[j].t); }
      P.sp0 = n > 1 ? (H50.get(phT[i]) - a0) / (n - 1) : sp50;
      P.sp1 = n > 1 ? (HMX.get(phT[i]) - a1) / (n - 1) : spMX;
    });

    const K = widths.length;
    let lastK = -1;
    widths.forEach((w, k) => { if (w > 0) lastK = k; });
    // C[k][a]: the best cost with slots before k filled and fragments before a set
    const C = [], FT = [], FA = [];
    for (let k = 0; k <= K; k++) { C.push(new Float64Array(F + 1).fill(Infinity)); FT.push(new Int8Array(F + 1)); FA.push(new Int32Array(F + 1).fill(-1)); }
    const bandAt = new Map();
    C[0][0] = 0;
    const relax = (k, b, c, t, a) => {
      if (!(c < C[k][b])) return false;
      C[k][b] = c; FT[k][b] = t; FA[k][b] = a;
      return true;
    };
    /** A phrase at the start of slot k: g lines at size S over mm slots (so its lines keep to the grid of the
        small lines), each line from the cut to her outline. For every way of
        breaking it, the size is solved exactly: the range in which every line can be justified to her
        outline, and in it the size nearest the one wanted. */
    const PATS = [];   // PATS[n][g]: the ways to break n words into g lines (each line two words or more, unless n is 1)
    function patterns(n, g) {
      PATS[n] = PATS[n] || [];
      if (PATS[n][g]) return PATS[n][g];
      const out = [], min = n === 1 ? 1 : 2;
      (function rec(i0, left, cur) {
        if (left === 1) { if (n - i0 >= min) out.push(cur.concat([[i0, n]])); return; }
        for (let i1 = i0 + min; i1 <= n - min * (left - 1); i1++) rec(i1, left - 1, cur.concat([[i0, i1]]));
      })(0, g, []);
      return (PATS[n][g] = out);
    }
    function band(k, a, base) {
      const P = ph[frags[a].hl];
      if (!P || P.a0 !== a) return;
      const n = P.a1 - P.a0, short = n <= 2;
      const w50 = [], wmx = [];
      for (let i = P.a0; i < P.a1; i++) { w50.push(H50.get(frags[i].t)); wmx.push(HMX.get(frags[i].t)); }
      const yTop = G.ys[k];
      const cap = G.cap(yTop, short);
      // a long phrase reads best at about one and a half times the text; a word or two as large as is allowed
      const target = short ? cap : Math.min(cap, fs * (n > 5 ? 1.55 : 1.8));
      const bestBy = new Map();   // the best band for each number of slots it takes
      for (let g = 1; g <= Math.min(4, n); g++) {
        const pats = patterns(n, g);
        if (!pats.length) continue;
        for (let mm = g; mm <= g * 3 && k + mm <= lastK; mm++) {     // keep clear of the last line (it carries the ellipsis)
          let rows = true;
          for (let j = 0; j < mm; j++) if (!(widths[k + j] > 0)) { rows = false; break; }
          if (!rows) break;
          const LH = (mm * lh) / g;
          // line height 100–140% between a phrase's lines; a phrase on one line may have a little more air
          const Shi = Math.min(LH, cap), Slo = Math.max(LH / (g === 1 ? 1.7 : 1.4), fs * 1.35);
          if (Shi < Slo) continue;
          // the room for each of its lines: the glyphs' height, at her narrowest across it
          const Wl = [];
          let edge = 0;
          for (let j = 0; j < g; j++) {
            const y0 = yTop + j * LH, wl = G.wAt(y0 + LH * 0.2, y0 + LH * 0.95);
            Wl.push(wl);
            edge += ((G.wMax(y0 + LH * 0.2, y0 + LH * 0.95) - wl) / fs) ** 2;
          }
          if (Wl.some((w) => !(w > fs * 3))) continue;
          for (const pat of pats) {
            // each line's natural width at 100px at both ends of the width axis, and its spaces
            const L0 = [], L1 = [], G0 = [], G1 = [];
            for (const [i0, i1] of pat) {
              let a0 = 0, a1 = 0;
              for (let i = i0; i < i1; i++) { a0 += w50[i]; a1 += wmx[i]; }
              L0.push(a0); L1.push(a1); G0.push((i1 - i0 - 1) * P.sp0); G1.push((i1 - i0 - 1) * P.sp1);
            }
            // the sizes at which every line can reach her outline: through the width axis, then the spaces
            // (from 80% of a space to two and a half); a word alone has only the width axis, and at its widest
            // may stop a hair short (4%, a few px) where the size cap holds it back
            let lo = Slo, hi = Shi;
            for (let j = 0; j < g && lo <= hi; j++) {
              const W = Wl[j];
              if (G0[j] === 0) { lo = Math.max(lo, (96 * W) / L1[j]); hi = Math.min(hi, (100 * W) / L0[j]); }
              else { lo = Math.max(lo, (100 * W) / (L1[j] + G1[j] * 2.5)); hi = Math.min(hi, (100 * W) / (L0[j] + G0[j] * 0.8)); }
            }
            if (lo > hi) continue;
            // the sizes worth trying: the one wanted, and those at which a line sets with natural spaces
            const cands = [clamp(target, lo, hi)];
            for (let j = 0; j < g; j++) {
              const W = Wl[j];
              if (G0[j]) cands.push((100 * W) / (L0[j] + G0[j]), (100 * W) / (L1[j] + G1[j]));
            }
            let pick = null;
            for (const S0 of cands) {
              const S = clamp(S0, lo, hi);
              if (pick && Math.abs(S - pick.S) < 0.05) continue;
              // each line: the width axis where its spaces are natural, as near the others' as it can
              const fws = [];
              let c = 0, fsum = 0;
              for (let j = 0; j < g; j++) {
                const want = (100 * Wl[j]) / S;
                const fw = clamp((want - L0[j] - G0[j]) / (L1[j] + G1[j] - L0[j] - G0[j] || 1), 0, 1);
                fws.push(fw); fsum += fw;
                const lw = L0[j] + (L1[j] - L0[j]) * fw, gw = G0[j] + (G1[j] - G0[j]) * fw;
                if (gw === 0) { const sh = (Math.max(0, want - lw) * S) / 100 / fs; c += 64 + 2e4 * sh * sh; continue; }
                const r = (want - lw - gw) / (want - lw - gw >= 0 ? gw * 1.2 : gw * 0.3);
                const bad = 100 * Math.min(Math.abs(r), 8) ** 3;
                c += (8 + bad) * (8 + bad);
              }
              const fm = fsum / g;
              let spread = 0;
              for (const fw of fws) spread += (fw - fm) ** 2;
              const cost = base + 600 + c + 6000 * ((target - S) / fs) ** 2 + 2400 * fm * fm + 1.5e5 * spread + (3e4 * edge) / g + 800 * (g - 1);
              if (!pick || cost < pick.cost) pick = { S, fws, cost };
            }
            const { S, fws, cost } = pick;
            const prev = bestBy.get(k + mm);
            if (prev && cost >= prev.cost) continue;
            bestBy.set(k + mm, { cost, k, mm, g, S, LH, sp0: P.sp0, sp1: P.sp1, lines: pat.map(([i0, i1], j) => ({ i0: P.a0 + i0, i1: P.a0 + i1, fw: fws[j], W: Wl[j] })), a: P.a0 });
          }
        }
      }
      // the optimiser weighs each against the text around it
      for (const [kEnd, bb] of bestBy) if (relax(kEnd, P.a1, bb.cost, 2, a)) bandAt.set(kEnd * (F + 1) + P.a1, bb);
    }
    for (let k = 0; k < K; k++) {
      const w = widths[k], Ck = C[k];
      for (let a = 0; a <= F; a++) {
        const base = Ck[a];
        if (base === Infinity) continue;
        if (w <= 0) { relax(k + 1, a, base, 1, a); continue; }
        if (a === F) continue;
        if (frags[a].hs) band(k, a, base);
        const prevHy = isHyph(a);
        for (let b = a + 1; b <= F; b++) {
          const minNat = SW[b] - SW[a] + (SG[b - 1] - SG[a]) * sp * 0.75;
          if (minNat > w && b > a + 2) break;
          if (!canBreak(b)) continue;
          let c = lineCost(a, b, w, k === lastK);
          if (c === Infinity) continue;
          if (prevHy && isHyph(b)) c += 9000;
          const nk = KC[b] - KC[a];
          if (nk) c += 1e9 * nk;            // a highlight set small: only where no band can take it
          relax(k + 1, b, base + c, 0, a);
        }
      }
    }
    let end = -1, best = Infinity;
    for (let b = 1; b <= F; b++) {
      if (C[K][b] === Infinity) continue;
      const c = C[K][b] + (frags[b - 1].end ? 0 : 6000);
      if (c < best) { best = c; end = b; }
    }
    if (end < 0) return null;
    const lines = new Array(K).fill(null), bigs = [];
    let k = K, b = end;
    while (k > 0) {
      const t = FT[k][b];
      if (t === 1) { k--; continue; }
      if (t === 0) { const a = FA[k][b]; lines[k - 1] = { a, b }; b = a; k--; continue; }
      const g = bandAt.get(k * (F + 1) + b);
      bigs.push(g);
      b = g.a; k = g.k;
    }
    return { lines, bigs, end, sp, nat, isHyph, cut, lastK, SG, SC, H50, HMX, sp50, spMX };
  }

  const textChars = words.reduce((t, w) => t + w.t.length + 1, 0);
  let charEm = 0.5;
  function calibrate() {
    const sample = paras.join(' ').slice(0, 1200);
    charEm = measure([sample], 100).get(sample) / 100 / sample.length;
  }

  // ---------- layout ----------
  function layout() {
    frags = kwMode() ? (FRAGS.kw || (FRAGS.kw = makeFrags(true))) : FRAGS.plain;
    const KW = frags !== FRAGS.plain && frags.some((f) => f.kw);
    const Wv = root.clientWidth, vh = window.innerHeight;
    const mode = Wv >= 1080 ? 'wide' : Wv >= 700 ? 'mid' : 'narrow';
    const margin = mProbe.getBoundingClientRect().width || clamp(Wv * 0.018, 16, 28);
    const top = Math.round(clamp(vh * 0.065, 50, 64));         // just below the navigation, close to the logo
    let H, Wf, x;
    // the cut always sits exactly on the page's centre line
    const half = Wv / 2 - margin;
    if (mode === 'narrow') {
      // phones: the text half fills the right side; the photograph may bleed off the left edge
      Wf = half / (SHAPE_MAX - crop);
      H = Wf / aspect;
    } else {
      H = mode === 'wide' ? clamp(vh * 1.84, 1200, 2160) : clamp(vh * 1.44, 1040, 1680);
      Wf = H * aspect;
      const maxW = half / Math.max(crop - Lmin, SHAPE_MAX - crop);
      if (Wf > maxW) { Wf = maxW; H = Wf / aspect; }
    }
    x = Wv / 2 - crop * Wf;
    const Xc = x + crop * Wf;
    let fs = Math.round(clamp(Wf * 0.0168, 7.5, 15.5) * 4) / 4;
    // one slot per line, crown to hem; each runs from the crop to her outline at that height
    function slots() {
      const y0 = top + TOP * H, y1 = top + Math.max(BOT, SHAPE[SHAPE.length - 1][0]) * H;
      const K = Math.floor((y1 - y0) / lh + 0.5);   // fill right down to the hem
      const minW = fs * 3.4;
      const widths = [], ys = [];
      for (let k = 0; k < K; k++) {
        const y = y0 + k * lh;
        const r = rightEdge((y + lh * 0.12 - top) / H, (y + lh * 0.88 - top) / H);
        const w = r < 0 ? 0 : x + r * Wf - left;
        widths.push(w >= minW ? w : 0);
        ys.push(y);
      }
      return { widths, ys };
    }
    let res = null, lh, gap, left, widths, ys;
    /** what the highlights' optimiser needs to know about the room beside her (see setLinesKW) */
    const stageTop = stage.getBoundingClientRect().top + window.scrollY;
    const bandGeo = () => ({
      ys,
      wAt: (y0, y1) => { const r = rightEdge((y0 - top) / H, (y1 - top) / H); return r < 0 ? 0 : x + r * Wf - left; },
      wMax: (y0, y1) => { let r = 0; for (let j = 0; j <= 8; j++) r = Math.max(r, shapeAt((y0 + ((y1 - y0) * j) / 8 - top) / H)); return x + r * Wf - left; },
      // 24px at most above the fold; below it and past her hips, a word or two may be a little larger
      cap: (y, short) => ((y - top) / H > 0.5 && stageTop + y > vh && short ? Math.min(40, fs * 3.4) : Math.min(24, fs * (short ? 2.4 : 2.2))),
    });
    // never set the article so small that it runs out before the hem: every line must be full.
    // capacity ∝ 1/fs² (lines get shorter and fewer), so solve for the size that just overfills her
    {
      lh = Math.round(fs * 1.1 * 4) / 4; gap = Math.round(fs * 0.5); left = Xc + gap;
      const cap = slots().widths.reduce((t, w) => t + w, 0) / (charEm * fs);
      if (cap > textChars * 0.93) fs = Math.ceil(fs * Math.sqrt(cap / (textChars * 0.93)) * 4) / 4;
    }
    // if the article is too short to fill her at this size, set it a little larger and try again
    for (let tries = 0; tries < 12 && !res; tries++, fs += 0.5) {
      lh = Math.round(fs * 1.1 * 4) / 4;
      gap = Math.round(fs * 0.5);
      left = Xc + gap;
      ({ widths, ys } = slots());
      res = KW ? setLinesKW(widths, fs, lh, bandGeo()) : setLines(widths, fs);
    }
    fs -= 0.5;
    if (!res) return;

    img.style.cssText = `left:${x.toFixed(1)}px;top:${top}px;width:${Wf.toFixed(1)}px;height:${H.toFixed(1)}px;` +
      `clip-path:inset(0 ${((1 - crop) * 100).toFixed(3)}% 0 0)`;



    // draw
    layer.style.cssText = `font-size:${fs}px;line-height:${lh}px`;
    const frag = document.createDocumentFragment();
    const drawn = [];
    const bigAt = new Map(res.bigs.map((g) => [g.k, g]));
    res.lines.forEach((ln0, k) => {
      const big = bigAt.get(k);
      if (big) {
        // a highlight: its lines at their own size, each from the cut to her outline
        big.lines.forEach((bl, j) => {
          const el = document.createElement('div');
          el.className = 'ln ln--kw';
          const span = document.createElement('span');
          let nw = 0;
          for (let i = bl.i0; i < bl.i1; i++) {
            const t = frags[i].t;
            span.append(t);
            if (i < bl.i1 - 1) span.append(' ');
            nw += ((res.H50.get(t) + (res.HMX.get(t) - res.H50.get(t)) * bl.fw) * big.S) / 100;
          }
          el.appendChild(span);
          const gaps = bl.i1 - bl.i0 - 1, sw = ((big.sp0 + (big.sp1 - big.sp0) * bl.fw) * big.S) / 100;
          const ws = gaps ? (bl.W - nw - gaps * sw) / gaps : 0;
          const wd = WD_MIN + (WD_MAX - WD_MIN) * bl.fw;
          el.style.cssText = `left:${left.toFixed(2)}px;top:${(ys[k] + j * big.LH).toFixed(2)}px;font-size:${big.S.toFixed(2)}px;` +
            `line-height:${big.LH.toFixed(2)}px;word-spacing:${ws.toFixed(3)}px;font-variation-settings:"wdth" ${wd.toFixed(2)}, "CNTR" 100;--i:${Math.min(drawn.length, 90)}`;
          frag.appendChild(el);
          drawn.push({ el, span, big, bl, w: bl.W, ls: 0, ws, gaps, k, chars: span.textContent.length, left, x0: Xc });
        });
      }
      const ln = ln0;
      if (!ln) return;
      const { a, b } = ln;
      const el = document.createElement('div');
      el.className = 'ln';
      const span = document.createElement('span');
      for (let i = a; i < b; i++) {
        const f = frags[i];
        span.append(f.t);
        if (f.end && i < b - 1) span.append(' ');
      }
      const last = k === res.lastK;
      let gaps = res.SG[b - 1] - res.SG[a];
      if (last && res.cut(b)) {
        // drop a trailing comma or full stop, then the ellipsis, set tight to the word
        span.textContent = span.textContent.replace(/[,.;:]+$/, '');
        const e = document.createElement('span');
        e.className = 'ln__ell';
        e.textContent = ELL;
        span.append(e);
      } else if (res.isHyph(b)) span.append('-');
      const chars = res.SC[b] - res.SC[a] + (res.isHyph(b) ? 1 : 0);
      const w = widths[k];
      const diff = w - res.nat(a, b, last);
      // no letter spacing on Reckless (client's request): lines are justified with word spacing only
      const ls = 0;
      const ws = gaps > 0 ? diff / gaps : 0;
      el.style.cssText = `top:${ys[k].toFixed(2)}px;left:${left.toFixed(2)}px;` +
        `letter-spacing:${ls.toFixed(3)}px;word-spacing:${ws.toFixed(3)}px;--i:${Math.min(drawn.length, 90)}`;
      el.appendChild(span);
      frag.appendChild(el);
      drawn.push({ el, span, w, ls, ws, gaps, k, chars });
    });
    layer.replaceChildren(frag);
    // true up: measure what the browser actually set, then correct the word spacing
    drawn.forEach((d) => { d.got = d.span.getBoundingClientRect().width - d.ls; });
    drawn.forEach((d) => {
      if (d.gaps > 0) { d.ws += (d.w - d.got) / d.gaps; d.el.style.wordSpacing = d.ws.toFixed(3) + 'px'; }
    });
    // a highlighted word alone on its line reaches her outline through the width axis: two measured steps
    drawn.forEach((d) => {
      if (!d.big || d.gaps) return;
      const t = d.span.textContent, S = d.big.S;
      const set = (fw) => { d.bl.fw = clamp(fw, 0, 1); d.el.style.fontVariationSettings = `"wdth" ${(WD_MIN + (WD_MAX - WD_MIN) * d.bl.fw).toFixed(2)}, "CNTR" 100`; return d.span.getBoundingClientRect().width; };
      let f0 = d.bl.fw, g0 = d.got, slope = ((res.HMX.get(t) - res.H50.get(t)) * S) / 100 || 1;
      for (let it = 0; it < 2 && Math.abs(d.w - g0) > 0.3; it++) {
        const f1 = clamp(f0 + (d.w - g0) / slope, 0, 1);
        if (Math.abs(f1 - f0) < 1e-4) break;
        const g1 = set(f1);
        if (Math.abs(g1 - g0) > 0.05) slope = (g1 - g0) / (f1 - f0);
        f0 = f1; g0 = g1;
      }
      d.got = g0;
    });
    // highlights: where each line's baseline sits, for its string
    if (res.bigs.length) {
      const baseOf = (el) => {
        const p = document.createElement('span');
        p.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
        el.firstElementChild.appendChild(p);
        const off = p.getBoundingClientRect().top - el.getBoundingClientRect().top;
        p.remove();
        return off;
      };
      drawn.forEach((d) => {
        if (!d.big) return;
        d.base = parseFloat(d.el.style.top) + baseOf(d.el);
        if (!d.gaps) d.w = d.got;
      });
    }

    // the article is decorative: whatever does not fit inside her outline is simply not shown
    const endTok = res.end >= frags.length ? words.length : frags[res.end - 1].wi + 1;

    // headline beside her head on the left, the call to action beside her waist on the right,
    // whenever the white space is wide enough; otherwise both sit above her (CSS default)
    const photoLeft = (f0, f1) => {
      let l = 1;
      for (let i = Math.floor(f0 * N); i <= Math.ceil(f1 * N); i++) if (R[i] > L[i]) l = Math.min(l, L[i]);
      return x + l * Wf;
    };
    const textRight = (f0, f1) => {
      let r = 0;
      for (let j = 0; j <= 40; j++) r = Math.max(r, shapeAt(f0 + (f1 - f0) * j / 40));
      return x + r * Wf;
    };
    const place = (el, ok, css) => {
      if (!el) return;
      el.classList.toggle('is-placed', ok);
      el.style.cssText = ok ? css : '';
    };
    const roomL = photoLeft(0.0, 0.2) - margin - 36;
    const ctaL = textRight(0.24, 0.5) + 44;
    const roomR = Wv - margin - ctaL;
    const sideBySide = mode !== 'narrow' && roomL >= 250 && roomR >= 250;
    place(head, sideBySide, `left:${margin}px;width:${roomL.toFixed(0)}px;top:${(top + 0.035 * H).toFixed(0)}px`);
    place(cta, sideBySide, `left:${ctaL.toFixed(0)}px;width:${Math.min(roomR, 380).toFixed(0)}px;top:${(top + 0.3 * H).toFixed(0)}px`);

    // stacked above her, the headline and the intro keep the height of their longest version (motif-switcher.js
    // swaps them with the motif), so she doesn't move when they change
    lockCopyHeights(!sideBySide);
    // stacked (headline above her): the stage need not clear the navigation, so close the gap
    stage.style.marginTop = sideBySide ? '' : (Math.min(0, 28 - top)) + 'px';
    stage.style.height = Math.ceil(top + H + Math.max(24, lh * 2)) + 'px';
    // the motif buttons (motif-switcher.js): at the page's margins, level with her shoulders, where there is room
    // beside her (as Chimes' buttons sit beside its roof); otherwise in a row above her
    const svc = root.querySelector('[data-services]');
    if (svc && !svc.hidden) {
      const room = Math.min(photoLeft(0.14, 0.3) - margin, Wv - margin - textRight(0.14, 0.3)) - 24;
      const side = mode !== 'narrow' && room >= 150;
      svc.classList.toggle('is-placed', side);
      svc.style.top = side ? (stage.offsetTop + top + 0.2 * H).toFixed(0) + 'px' : '';
    }
    root.classList.add('is-ready');
    root.setAttribute('data-split-mode', mode);
    window.__split = {
      mode, x, top, Wf, H, crop, Xc, left, fs, lh, widths, ys, endTok, total: words.length,
      lines: drawn.map((d) => {
        const o = { k: d.k, w: d.w, ws: d.ws, ls: d.ls, gaps: d.gaps, text: d.span.textContent };
        // a highlight's line: where it starts and where its string is tied, its size and baseline
        if (d.left != null) Object.assign(o, { left: d.left, x0: d.x0 });
        if (d.big) Object.assign(o, { kw: true, fs: d.big.S, base: d.base, weight: d.big.S / fs });
        return o;
      }),
      sp: res.sp,
      /** her right-hand outline (px from the stage's left) between two heights, or null */
      rightAt: (ya, yb) => { const r = rightEdge((ya - top) / H, (yb - top) / H); return r < 0 ? null : x + r * Wf; },
      /** Rows for a motif drawn instead of the text (motifs.html): one every `pitch` px from crown to hem,
          each from the cut (plus `gap`) to her outline. `inset`: the row's half-thickness, so a thick row
          ends where the outline is narrowest across it. */
      slotsFor(pitch, o = {}) {
        const minW = o.minW != null ? o.minW : 3, edge = this.edgeFor(o), x0 = Xc + (o.gap != null ? o.gap : gap);
        const f0 = Math.max(TOP, SHAPE[0][0], o.crown ? crownAt() + o.crown.drop : 0), f1 = Math.max(BOT, SHAPE[SHAPE.length - 1][0]);
        const out = [];
        for (let y = top + f0 * H + pitch * 0.5; y <= top + f1 * H; y += pitch) {
          const x1 = edge(y);
          if (x1 != null && x1 - x0 >= minW) out.push({ y, x0, x1 });
        }
        return out;
      },
      /** The right end of a motif's row at a stage height y (px), or null outside her; same options as slotsFor.
          `crown: { drop, depth }` (fractions of her height) rounds the top of her head: the rows begin `drop`
          below the top of her hair at the cut, start short and widen in a dome over `depth` until they meet
          her outline, as her head does, instead of starting full width on the outline's flat top. */
      edgeFor(o = {}) {
        const inset = o.inset || 0, x0 = Xc + (o.gap != null ? o.gap : gap), cr = o.crown;
        let y0 = 0, D = 0, Wd = 0;
        if (cr) {
          y0 = top + (crownAt() + cr.drop) * H; D = cr.depth * H;
          const r = rightEdge((y0 + D - top) / H, (y0 + D - top) / H);
          Wd = r < 0 ? 0 : x + r * Wf - x0;
        }
        return (y) => {
          const r = rightEdge((y - inset - top) / H, (y + inset - top) / H);
          if (r < 0) return null;
          let x1 = x + r * Wf - (o.end || 0);
          if (cr) {
            if (y < y0) return null;
            const t = (y - y0) / D;
            if (t < 1) x1 = Math.min(x1, x0 + Wd * Math.pow(1 - (1 - t) * (1 - t), 0.55));
          }
          return x1;
        };
      },
    };
    root.dispatchEvent(new CustomEvent('split:layout'));
  }

  // the headline and the intro of each treatment (index.html, <template data-copy>)
  const COPIES = Array.from(document.querySelectorAll('template[data-copy]')).map((t) => ({
    title: (t.content.querySelector('[data-title]') || {}).innerHTML, intro: (t.content.querySelector('[data-intro]') || {}).innerHTML,
  })).filter((c) => c.title && c.intro);
  function lockCopyHeights(on) {
    const t = head && head.querySelector('.split__title'), p = cta && cta.querySelector('.split__intro');
    if (!t || !p) return;
    t.style.minHeight = p.style.minHeight = '';
    if (!on || COPIES.length < 2) return;
    const keep = [t.innerHTML, p.innerHTML];
    let ht = 0, hp = 0;
    COPIES.forEach((c) => { t.innerHTML = c.title; p.innerHTML = c.intro; ht = Math.max(ht, t.offsetHeight); hp = Math.max(hp, p.offsetHeight); });
    t.innerHTML = keep[0]; p.innerHTML = keep[1];
    t.style.minHeight = ht + 'px'; p.style.minHeight = hp + 'px';
  }

  let raf = 0, lastW = -1, lastH = -1;
  function schedule(force) {
    const Wv = root.clientWidth, Hh = window.innerHeight;
    if (!force && Wv === lastW && Math.abs(Hh - lastH) < 120) return;  // ignore mobile toolbar jiggle
    lastW = Wv; lastH = Hh;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(layout);
  }
  const start = () => { calibrate(); schedule(true); };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(start);
  if ('ResizeObserver' in window) new ResizeObserver(() => schedule(false)).observe(root);
  window.addEventListener('resize', () => schedule(false));
  window.__relayoutSplit = start;
  // the editor's handle on the outline
  window.__splitShape = {
    SHAPE, DEFAULT,
    get crop() { return crop; },
    set crop(v) { crop = v; },
    changed() { SHAPE_MAX = Math.max(...SHAPE.map((p) => p[1])); cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); },
  };
  if (EDIT) {
    const sc = document.createElement('script');
    sc.src = 'assets/js/split-editor.js?v=' + Date.now();
    document.body.appendChild(sc);
  }
})();
