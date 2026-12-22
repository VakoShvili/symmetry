/* Motifs: what the strings beside her are drawn as (motifs.html, with the switcher in motif-switcher.js).

   Each entry is one motif. "article" is the text that split.js sets; every other motif
   is drawn on a canvas by split-strings.js, which owns the strings themselves: the physics, the hand,
   scrolling, the sound and the settings are the same whatever the strings look like.

   A canvas motif gives:
     pitch(split)        the distance between its rows, px
     slot(split, pitch)  options for split.js's slotsFor: gap at the cut, inset (half a row's thickness), minW,
                         crown (round the top of her head: rows start a little lower, short, and widen)
     extent(geo)         how far it draws around a row, px
     build(S, env, split) once per layout: anything it wants to keep on each string (s.m)
     draw(ctx, S, env)   every frame it is shown; s.base is the row's height, env.u(s, x) the string's
                         displacement, env.reveal(s) how much of it has been drawn in (0–1)
     idle                true if it moves by itself (drawn at 30 fps while the hero is on screen)
     restAt(s, x, env)   optional: its row's own offset at x, so the hand finds it where it is drawn
     smooth              optional, 0–0.4: rounder bends (see "round" in split-strings.js)
   A motif of loose particles instead of strings (shimmer) also gives hand(x, y, vx, vy) (null when the
   cursor leaves), advance(S, env, dt) every frame, busy(), tap(x, y) and strike(s, dir, speed, env);
   the strings then only sound.

   Changing motif (split-change.js, 'materials'): a sweep runs along every row from the cut to her outline,
   crown first; the new motif is revealed behind it (env.reveal), and the old one leaves its own way as it
   passes. A motif may give
     service             the treatment its button on the page is named after
     leave(c, S, env)    its own way out, drawn on the change's canvas each frame. env.q(s) is how far the sweep
                         has got along row s (0–1); env.since(s, u) the seconds since it passed a fraction u of it
                         (negative before) */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  /** small, repeatable random numbers, so a motif looks the same on every visit */
  function rng(seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  const gauss = (r) => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * r()); };
  /** a repeatable number in 0–1 for a pair of integers (a speck, a glyph), so a change looks the same each time */
  function hash(a, b) {
    let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /** points along a string, from its tie at the cut to xe: x, y pairs in a shared buffer; returns the count */
  const BUF = new Float32Array(8192);
  function points(s, env, xe, step, off) {
    const n = clamp(Math.ceil((xe - s.x0) / step) + 1, 2, 4096);
    const h = (xe - s.x0) / (n - 1);
    for (let i = 0; i < n; i++) {
      const x = s.x0 + i * h;
      BUF[2 * i] = x;
      BUF[2 * i + 1] = s.base + (s.active ? env.u(s, x) : 0) + (off ? off(s, x) : 0);
    }
    return n;
  }
  /** the points as one smooth curve: quadratic segments from midpoint to midpoint, no corners */
  function curve(c, n) {
    c.moveTo(BUF[0], BUF[1]);
    if (n < 3) { c.lineTo(BUF[2 * n - 2], BUF[2 * n - 1]); return; }
    for (let i = 1; i < n - 1; i++) {
      const x = BUF[2 * i], y = BUF[2 * i + 1];
      c.quadraticCurveTo(x, y, (x + BUF[2 * i + 2]) / 2, (y + BUF[2 * i + 3]) / 2);
    }
    c.lineTo(BUF[2 * n - 2], BUF[2 * n - 1]);
  }

  /** her photograph, small, for the motifs that borrow its colours or its light */
  let PH = null;
  function photo(sp) {
    const img = document.querySelector('[data-figure]');
    if (!img || !img.complete || !img.naturalWidth) return null;
    if (!PH || PH.src !== img.currentSrc) {
      const w = 200, h = Math.round((w * img.naturalHeight) / img.naturalWidth);
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const g = cv.getContext('2d', { willReadFrequently: true });
      try { g.drawImage(img, 0, 0, w, h); PH = { src: img.currentSrc, w, h, d: g.getImageData(0, 0, w, h).data }; } catch (e) { return null; }
    }
    const { w, h, d } = PH;
    const op = (i, j) => d[(j * w + i) * 4 + 3] > 200;
    return {
      /** [r, g, b] of the photograph at a stage point (the half the cut hides); outside her, the nearest
          part of her towards the cut. null above her head. */
      at(x, y) {
        const j = Math.round(clamp((y - sp.top) / sp.H, 0, 1) * (h - 1));
        let i = Math.round(clamp((x - sp.x) / sp.Wf, 0, 1) * (w - 1));
        while (i > 0 && !op(i, j)) i--;
        if (!op(i, j)) return null;
        let r = 0, g = 0, b = 0, n = 0;
        for (let dj = -2; dj <= 2; dj++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= w || jj >= h || !op(ii, jj)) continue;
          const k = (jj * w + ii) * 4;
          r += d[k]; g += d[k + 1]; b += d[k + 2]; n++;
        }
        return [r / n, g / n, b / n];
      },
    };
  }
  const list = {};

  // ---------- the text ----------
  list.article = {
    name: 'Text',
    service: 'Lines & volume',    // the text: lines
    icon: '<path d="M3 5h14M3 8.3h14M3 11.6h14M3 14.9h8.5"/>',
  };
  // ---------- Silk: fine threads draped like her gown ----------
  /** the drape: a broad fold falling across her, a finer one against it and a ripple, all breathing slowly.
      Where the threads crowd together the silk is in shadow; where they part, it catches the light. */
  function drape(s, x, t, sp) {
    const m = s.m;
    if (!m.a) return 0;
    const X = (x - sp.x) / sp.Wf, Y = m.Y, H = sp.H;
    // the ties stay where they are, and the thread leaves each one flat, over the same distance on every
    // row, so that neighbours fall together and none crosses another
    const taper = smooth(s.x0, s.x0 + m.ti, x) * smooth(s.x1, s.x1 - m.to, x);
    return m.a * taper * (
      0.0064 * H * Math.sin(TAU * (0.9 * X + 6.2 * Y) + 0.33 * t) +
      0.0036 * H * Math.sin(TAU * (-1.7 * X + 13.5 * Y) + 1.9 - 0.26 * t) +
      0.0013 * H * Math.sin(TAU * (2.9 * X + 27 * Y) + 4.2 + 0.47 * t));
  }
  /** the top of her head for the line motifs: from just below her hair at the cut, rounding out to her outline */
  const CROWN = { drop: 0, depth: 0.05 };
  list.silk = {
    name: 'Silk',
    service: 'Body contouring',   // the threads trace her contours
    idle: true,
    icon: '<path d="M2.5 6.2c3-2.2 5 2.2 7.5 0s4.5-2.2 7.5 0M2.5 10c3-2.2 5 2.2 7.5 0s4.5-2.2 7.5 0M2.5 13.8c3-2.2 5 2.2 7.5 0s4.5-2.2 7.5 0"/>',
    settings: { tone: 'musicbox', scale: 'pentatonic', root: 44 },   // its own sound: music box, pentatonic on G#2 (the text keeps its harp)
    smooth: 0.3,    // rounder bends than the text: see split-strings.js
    pitch: (s) => Math.max(3, s.lh * 0.36),
    slot: (s) => ({ gap: Math.round(s.fs * 0.25), minW: 2, crown: CROWN }),
    extent: (g) => g.lh * 1.2,
    build(S, env, sp) {
      this.sp = sp;
      // the top of her head stays still, so its round outline holds; the drape comes in at her brow
      // (about two fifths of the way from her crown to the narrowest row at her neck) and runs on down
      const Lm = env.geo.Lmax;
      let neck = null;
      S.forEach((s) => {
        const Y = (s.base - sp.top) / sp.H;
        if (Y > 0.05 && Y < 0.32 && (!neck || s.L < neck.L)) neck = { L: s.L, Y };
      });
      const Yc = (S[0].base - sp.top) / sp.H, Yn = neck ? neck.Y : 0.15, Yb = Yc + 0.4 * (Yn - Yc);
      S.forEach((s) => {
        const Y = (s.base - sp.top) / sp.H;
        s.m = { Y, a: smooth(Yb - 0.012, Yb + 0.018, Y) * smooth(0.12 * Lm, 0.45 * Lm, s.L), ti: Math.min(0.22 * s.L, 30), to: Math.min(0.3 * s.L, 64) };
      });
    },
    restAt(s, x, env) { return this.sp ? drape(s, x, env.t, this.sp) : 0; },
    draw(c, S, env) {
      const sp = this.sp, t = env.t;
      const off = (s, x) => drape(s, x, t, sp);
      c.lineWidth = 0.6;
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(23,20,18,.74)';
      c.beginPath();
      for (const s of S) {
        if (!env.near(s, 40)) continue;
        const rv = env.reveal(s);
        if (rv <= 0) continue;
        const xe = s.x0 + s.L * rv;
        if (!s.active && !s.m.a) { c.moveTo(s.x0, s.base); c.lineTo(xe, s.base); continue; }
        curve(c, points(s, env, xe, 4, off));
      }
      c.stroke();
    },
    /** its way out: each thread shrinks along its own path, from the cut to her outline, as the sweep passes;
        the new motif shows behind it */
    leave(c, S, env) {
      const sp = this.sp, t = env.t, d = new Path2D();
      for (const s of S) {
        if (!env.near(s, 40)) continue;
        const q = env.q(s);
        if (q >= 1) continue;
        const xf = s.x0 + s.L * q, n = clamp(Math.ceil((s.x1 - xf) / 4) + 1, 2, 2048);
        for (let k = 0; k < n; k++) {
          const x = xf + ((s.x1 - xf) * k) / (n - 1), y = s.base + drape(s, x, t, sp);
          if (k) d.lineTo(x, y); else d.moveTo(x, y);
        }
      }
      c.lineWidth = 0.6;
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(23,20,18,.74)';
      c.stroke(d);
    },
  };

  // ---------- Shimmer: powder and light, loose in the air ----------
  /* Not strings: every speck is a particle on a spring, tied to its home beside the row. The hand is a
     soft oval field that pushes them out of its way (a warp, as if it had its own gravity); they settle
     back when it has gone. A tap blows them outward; on a phone, a row the pick passes jumps. The rows
     still sound as the hand crosses them, so it plays the same as every other motif. */
  const ALPHA = [0.22, 0.36, 0.5, 0.66, 0.82];
  const SPRING = 55, DRAG = 7;   // per s²: about one bounce, settled in well under a second
  list.shimmer = {
    name: 'Shimmer',
    service: 'Laser & light',     // powder and light
    idle: true,
    // its own starting brush (client's request 2026-12-19): the strongest the slider allows, and 75% of its size range
    // its own brush, and its own sound: xylophone, pentatonic on A3, notes 20% longer than the text's (1.2)
    settings: { field: 112, strength: 10, tone: 'xylophone', scale: 'pentatonic', root: 57, ring: 1.45 },
    icon: '<g fill="currentColor" stroke="none"><circle cx="3.6" cy="6.2" r=".75"/><circle cx="6.6" cy="12.6" r=".75"/><circle cx="11.4" cy="16" r=".8"/><circle cx="3.8" cy="15.6" r=".55"/><circle cx="8.6" cy="4.2" r=".55"/><circle cx="16.4" cy="15.2" r=".55"/><circle cx="9.6" cy="9.4" r=".5"/></g><path d="M14.4 3.6v6.6M11.1 6.9h6.6"/>',
    pitch: (s) => s.lh * 0.78,
    slot: (s) => ({ gap: Math.round(s.fs * 0.35), minW: 4, crown: CROWN }),
    extent: (g) => g.pitch * 1.3 + 48,
    build(S, env, sp) {
      const p = env.geo.pitch, sig = p * 0.4, rnd = rng(23), ph = photo(sp);
      // where a speck may sit: inside her outline at its own height, round head included (a speck is
      // scattered above and below its row, and the row's end alone let them spill past her head)
      const edge = sp.edgeFor ? sp.edgeFor(this.slot(sp)) : null;
      this.p = p; this.S = S; this.h = null; this.awake = new Set();
      this.cut = (sp.Xc != null ? sp.Xc : Math.min(...S.map((s) => s.x0)) - 4) - 0.5;
      this.box = { x0: Math.min(...S.map((s) => s.x0)), x1: Math.max(...S.map((s) => s.x1)), y0: S[0].base, y1: S[S.length - 1].base };
      S.forEach((s) => {
        const xs = [], ys = [], rs = [], ks = [], gp = [], gi = [];
        const N = Math.round((s.L * p) / 6.5);
        for (let k = 0; k < N; k++) {
          const t = rnd(), x = s.x0 + t * s.L;
          // densest where the powder meets her at the cut, fading towards her edge; a faint rim along
          // her outline keeps her shape
          let dens = Math.max(0.06 + 0.94 * Math.pow(1 - t, 1.7), 0.3 * smooth(0.8, 1, t));
          if (ph) { const c = ph.at(x, s.base); if (c) dens *= 0.78 + 0.45 * (1 - (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255); }
          if (rnd() > dens) continue;
          const y = clamp(gauss(rnd) * sig, -p * 1.2, p * 1.2);
          if (edge) { const e = edge(s.base + y); if (e == null || x > e - 0.5) continue; }
          if (rnd() < 0.028) { gi.push(xs.length); xs.push(x); ys.push(y); rs.push(1.6 + rnd() * 2.2); ks.push(255); gp.push(rnd() * TAU); continue; }
          xs.push(x); ys.push(y); rs.push(0.3 + 0.8 * Math.pow(rnd(), 2.6)); ks.push((rnd() * 5) | 0); gp.push(0);
        }
        const n = xs.length;
        s.m = { xs: Float32Array.from(xs), ys: Float32Array.from(ys), rs: Float32Array.from(rs), ks: Uint8Array.from(ks),
          gp: Float32Array.from(gp), gi: Uint16Array.from(gi),
          ox: new Float32Array(n), oy: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n) };
      });
    },
    /** the field's size, from the brush size and strength in the settings */
    field(P) { const R = P.field * 1.15; return { RX: R * 1.35, RY: R * 0.8, F: SPRING * R * 0.14 * P.strength }; },
    hand(x, y, vx, vy) {
      const b = this.box, f = this.field(window.__strings ? window.__strings.P : { field: 60, strength: 4 });
      if (x === null || !b || y < b.y0 - f.RY * 2 || y > b.y1 + f.RY * 2 || x < this.cut - f.RX || x > b.x1 + f.RX * 2) { this.h = null; return; }
      this.h = { x, y, vx: clamp(vx || 0, -3000, 3000), vy: clamp(vy || 0, -3000, 3000) };
    },
    tap(x, y) {
      const P = window.__strings.P, R = P.field * 2.2, RX = R * 1.3, RY = R * 0.8;
      for (const s of this.S) {
        if (Math.abs(s.base - y) > RY + this.p * 1.3) continue;
        const m = s.m;
        let hit = false;
        for (let k = 0; k < m.xs.length; k++) {
          const px = m.xs[k] + m.ox[k] - x, py = s.base + m.ys[k] + m.oy[k] - y;
          const ex = px / RX, ey = py / RY, d = Math.sqrt(ex * ex + ey * ey);
          if (d >= 1) continue;
          const w = (1 - d) * (1 - d) * 520 * (0.5 + P.strength / 8), l = Math.hypot(px, py) || 1;
          m.vx[k] += (px / l) * w; m.vy[k] += (py / l) * w;
          hit = true;
        }
        if (hit) this.awake.add(s);
      }
    },
    strike(s, dir, speed, env) {
      const m = s.m, kick = dir * env.P.scrollStrength * clamp(70 + 140 * Math.sqrt(speed), 70, 240);
      for (let k = 0; k < m.xs.length; k++) m.vy[k] += kick * Math.sin(Math.PI * clamp((m.xs[k] - s.x0) / s.L, 0, 1)) * (0.7 + 0.3 * Math.sin(k * 2.3));
      this.awake.add(s);
    },
    busy() { return this.awake.size > 0; },
    advance(S, env, dt) {
      const h = this.h, { RX, RY, F } = this.field(env.P), P = this.p;
      if (h) {
        // the rows inside the field, and a little more, since it pushes them about
        for (const s of S) if (Math.abs(s.base - h.y) < RY + P * 1.3 + 24) this.awake.add(s);
        const fade = Math.exp(-dt * 10);
        h.vx *= fade; h.vy *= fade;
      }
      if (!this.awake.size) return;
      const sub = Math.max(1, Math.ceil(dt * 120)), st = dt / sub, damp = Math.exp(-DRAG * st);
      const rx2 = RX * RX, ry2 = RY * RY;
      for (const s of this.awake) {
        const m = s.m, n = m.xs.length, { xs, ys, ox, oy, vx, vy } = m;
        const inF = h && Math.abs(s.base - h.y) < RY + P * 1.3 + 24;
        let live = false;
        for (let k = 0; k < n; k++) {
          let x = ox[k], y = oy[k], u = vx[k], v = vy[k];
          if (!inF && x === 0 && y === 0 && u === 0 && v === 0) continue;
          for (let q = 0; q < sub; q++) {
            let ax = -SPRING * x, ay = -SPRING * y;
            if (inF) {
              const px = xs[k] + x - h.x, py = s.base + ys[k] + y - h.y;
              const d2 = (px * px) / rx2 + (py * py) / ry2;
              if (d2 < 1) {
                // outward across the oval (its gradient), strongest at the centre, nothing at its edge;
                // and a little of the hand's own movement, so the specks swirl after it
                const d = Math.sqrt(d2), w = (1 - d) * (1 - d);
                const gx = px / rx2, gy = py / ry2, gl = Math.hypot(gx, gy) || 1e-6;
                ax += (F * w * gx) / gl + h.vx * 2.5 * w;
                ay += (F * w * gy) / gl + h.vy * 2.5 * w;
              }
            }
            u = (u + ax * st) * damp; v = (v + ay * st) * damp;
            x += u * st; y += v * st;
          }
          if (Math.abs(x) + Math.abs(y) < 0.15 && Math.abs(u) + Math.abs(v) < 1.5) { x = y = u = v = 0; } else live = true;
          ox[k] = x; oy[k] = y; vx[k] = u; vy[k] = v;
        }
        if (!live && !inF) this.awake.delete(s);
      }
    },
    draw(c, S, env) {
      const t = env.t;
      const dots = ALPHA.map(() => new Path2D());
      c.save();
      c.beginPath(); c.rect(this.cut, -1e5, 1e6, 2e5); c.clip();   // the powder stays on her side of the cut
      for (const s of S) {
        if (!env.near(s, 60)) continue;
        const rv = env.reveal(s);
        if (rv <= 0) continue;
        const xe = s.x0 + s.L * rv, m = s.m;
        for (let k = 0; k < m.xs.length; k++) {
          const b = m.ks[k];
          if (b === 255 || m.xs[k] > xe) continue;
          const x = m.xs[k] + m.ox[k], y = s.base + m.ys[k] + m.oy[k], r = m.rs[k], d = dots[b];
          if (r < 0.75) d.rect(x - r, y - r, 2 * r, 2 * r); else { d.moveTo(x + r, y); d.arc(x, y, r, 0, TAU); }
        }
      }
      ALPHA.forEach((a, b) => { c.fillStyle = `rgba(62,47,36,${a})`; c.fill(dots[b]); });   // warm umber, like bronzer, not ash
      // the glints: a few twinkle on their own, and any that are moving catch the light
      c.lineCap = 'round';
      c.lineWidth = 0.6;
      for (const s of S) {
        if (!env.near(s, 60)) continue;
        const rv = env.reveal(s), m = s.m;
        if (rv <= 0 || !m.gi.length) continue;
        const xe = s.x0 + s.L * rv;
        for (const k of m.gi) {
          if (m.xs[k] > xe) continue;
          let a = Math.pow(Math.max(0, Math.sin(t * 0.8 + m.gp[k])), 10);
          a = Math.min(1, a + Math.hypot(m.vx[k], m.vy[k]) / 160);
          const x = m.xs[k] + m.ox[k], y = s.base + m.ys[k] + m.oy[k];
          // at rest a glint is a warm speck of mica; lit, a four-pointed star
          c.fillStyle = `rgba(166,128,74,${0.55 + 0.4 * a})`;
          c.beginPath(); c.arc(x, y, 0.55 + 0.35 * a, 0, TAU); c.fill();
          if (a < 0.04) continue;
          const L = m.rs[k] * (0.4 + 0.9 * a);
          c.strokeStyle = `rgba(176,136,76,${0.85 * a})`;
          c.beginPath();
          c.moveTo(x - L, y); c.lineTo(x + L, y);
          c.moveTo(x, y - L); c.lineTo(x, y + L);
          c.stroke();
        }
      }
      c.restore();
    },
    /** Its way out, as the sweep passes each speck (env.style, P.shimmerChange):
        dandelion  (the panel's "Breeze") each speck lets go and drifts away, slowly, up and to the right on one
                   breeze, fading into the sky: dust, not seeds, and no swaying (client's request);
        pixie      dust blown off a palm: a puff that streams away to the right, fast at first, then slowing,
                   swirling and spreading, while the glitter in it flickers and catches the light.
        The rest stay put until the sweep reaches them. Anything still in the air fades as the new motif comes
        near it (env.room), so the two never overlap. */
    leave(c, S, env) {
      const NB = 8, dots = Array.from({ length: NB * ALPHA.length }, () => new Path2D());
      const gold = Array.from({ length: 4 }, () => new Path2D()), stars = [];
      const pixie = env.style === 'pixie', room = env.room || (() => 1);
      const W = pixie ? -0.22 : -0.6;   // the breeze (a breath, for pixie dust): up and to the right
      const dot = (d, x, y, r) => { if (r < 0.75) d.rect(x - r, y - r, 2 * r, 2 * r); else { d.moveTo(x + r, y); d.arc(x, y, r, 0, TAU); } };
      for (const s of S) {
        if (!env.near(s, pixie ? 260 : 420)) continue;
        const m = s.m;
        for (let k = 0; k < m.xs.length; k++) {
          const hx = m.xs[k] + m.ox[k], hy = s.base + m.ys[k] + m.oy[k], b = m.ks[k];
          const tau = env.since(s, (m.xs[k] - s.x0) / s.L);
          if (tau <= 0) {
            // still in place
            if (b === 255) dot(dots[ALPHA.length * NB - 1], hx, hy, 0.7); else dot(dots[b * NB + NB - 1], hx, hy, m.rs[k]);
            continue;
          }
          const h1 = hash(k, s.i), h2 = hash(s.i, k), h3 = hash(k + 7, s.i), h4 = hash(k, s.i + 11);
          const life = pixie ? 0.8 + 1.0 * h1 : 1.1 + 1.0 * h1;
          if (tau >= life) continue;
          let x, y, ang;
          if (pixie) {
            // blown: fast, then slowing in the air, swirling as it spreads, and drifting up
            const kd = 2.6, ex = 1 - Math.exp(-kd * tau), v0 = 110 + 190 * h3;
            ang = W + (h2 - 0.5) * 0.9;
            const dist = (v0 / kd) * ex, swirl = (6 + 20 * h4) * ex * Math.sin(5.5 * tau + TAU * h1);
            x = hx + Math.cos(ang) * dist - Math.sin(ang) * swirl;
            y = hy + Math.sin(ang) * dist + Math.cos(ang) * swirl - 18 * tau;
          } else {
            // it lets go gently, then the breeze takes it, straight, a little faster as it rises
            const lift = smooth(0, 0.7, tau);
            ang = W + (h2 - 0.5) * 0.3;
            const dist = ((14 + 30 * h3) * tau + 0.5 * (6 + 16 * h4) * tau * tau) * lift;
            x = hx + Math.cos(ang) * dist;
            y = hy + Math.sin(ang) * dist - 7 * tau * lift;
          }
          const fade = (1 - smooth(life * (pixie ? 0.3 : 0.4), life, tau)) * room(x, y);
          if (fade <= 0.01) continue;
          const shrink = 1 - 0.35 * (tau / life);
          if (pixie) {
            // the glitter flickers as it turns in the air
            const tw = 0.5 + 0.5 * Math.sin(19 * tau + TAU * h2);
            if (b === 255) { stars.push(x, y, m.rs[k] * (0.7 + 0.6 * tw), fade * (0.35 + 0.65 * tw)); continue; }
            if (h4 < 0.12) { dot(gold[Math.min(3, Math.floor(fade * (0.4 + 0.6 * tw) * 4))], x, y, Math.max(0.5, m.rs[k] * shrink)); continue; }
          }
          dot(dots[(b === 255 ? ALPHA.length - 1 : b) * NB + Math.min(NB - 1, Math.floor(fade * NB))], x, y, (b === 255 ? 0.7 : m.rs[k]) * shrink);
        }
      }
      dots.forEach((d, i) => { c.fillStyle = `rgba(62,47,36,${(ALPHA[Math.floor(i / NB)] * (((i % NB) + 1) / NB)).toFixed(3)})`; c.fill(d); });
      gold.forEach((d, i) => { c.fillStyle = `rgba(176,136,76,${(0.9 * (i + 1) / 4).toFixed(3)})`; c.fill(d); });
      // pixie: the glints, each a four-pointed star catching the light
      c.lineCap = 'round';
      c.lineWidth = 0.6;
      for (let i = 0; i < stars.length; i += 4) {
        const x = stars[i], y = stars[i + 1], L = stars[i + 2] * 1.4, a = Math.min(1, stars[i + 3]);
        c.fillStyle = `rgba(176,136,76,${(0.9 * a).toFixed(3)})`;
        c.beginPath(); c.arc(x, y, 0.5 + 0.5 * a, 0, TAU); c.fill();
        c.strokeStyle = `rgba(186,146,84,${(0.85 * a).toFixed(3)})`;
        c.beginPath(); c.moveTo(x - L, y); c.lineTo(x + L, y); c.moveTo(x, y - L); c.lineTo(x, y + L); c.stroke();
      }
    },
  };

  window.SplitMotifs = {
    order: ['article', 'silk', 'shimmer'],
    list,
  };
})();
