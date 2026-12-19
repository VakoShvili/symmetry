/* Sound for the hero strings (assets/js/split-strings.js). No sample files: every note is synthesised
   in the browser, once per pitch, and cached.

   - harp: Karplus–Strong (a burst of noise circulating in a delay line one period long, softened a
     little on each pass), with a fractional-delay all-pass so high notes stay in tune and a
     pick-position comb for timbre.
   - xylophone, musicbox, glass: modal synthesis, a few decaying sine partials at the ratios of the
     real object (a tuned bar, a steel tine, a crystal glass whose modes come in slowly beating pairs),
     plus a short noise click for the mallet or the pin.
   - piano: additive, with stretched (inharmonic) partials, a hammer that softens the highs, and two
     slightly detuned strings per note, one fading fast and one slow (the piano's two-stage decay).
   - violin: a band-limited sawtooth read with delayed vibrato, a bow swell, bow noise, and the body's
     resonances, so the harmonics shimmer as the vibrato sweeps them through.
   A body EQ per instrument and a generated room reverb sit on the shared bus.

   window.StringSound: unlock(), pluck({ id, midi, intensity, pan, delay }), set({ volume, tone, ring }),
   tones (the instrument ids). */
(function () {
  'use strict';
  const AC = window.AudioContext || window.webkitAudioContext;

  /* Every instrument: ring (seconds to fade by 60 dB at `ref` Hz; a higher note rings for
     (ref / f) ^ rk of that), oct (transposition, semitones), lp (bus low-pass), body (bus EQ:
     [Hz, dB, Q] × 3), wet (reverb), gain (loudness), soft (the darkest a soft note gets, as a multiple
     of its pitch; 0 = 700 Hz, the harp's old rule). */
  const TONES = {
    // ks: bright (noise filter, 0–1), pick (0.5 = the middle, hollow; near 0 = by the bridge, bright), S (loop smoothing)
    harp: { kind: 'ks', ring: 4.4, ref: 220, rk: 0.4, bright: 0.2, pick: 0.42, S: 0.5, attack: 0.006,
      lp: 3600, body: [[180, 3, 1], [520, 2, 1.2], [2600, -2, 1]], wet: 0.28, gain: 1, soft: 0 },
    // modal: modes [ratio, amplitude, ring factor, beat Hz?]; click: [seconds, amount, brightness 0–1]
    xylophone: { kind: 'modal', oct: 12, ring: 1.0, ref: 880, rk: 0.55, attack: 0.0006,
      modes: [[1, 1, 1], [3.0, 0.3, 0.36], [6.24, 0.1, 0.16], [10.1, 0.035, 0.08]], click: [0.004, 0.22, 0.7],
      lp: 12000, body: [[380, 2, 1], [1400, -2, 0.9], [5200, 2, 0.8]], wet: 0.22, gain: 0.6, soft: 2.5 },
    piano: { kind: 'piano', ring: 5.2, ref: 220, rk: 0.6, attack: 0.0015, B: 0.00028, strike: 1 / 7.3, hammer: 2600, detune: 1.4,
      lp: 10000, body: [[110, 2, 1], [900, -1.5, 1], [3200, 1.5, 0.8]], wet: 0.3, gain: 1, soft: 2.5 },
    violin: { kind: 'bowed', ring: 2.0, ref: 440, rk: 0.15, vib: [5.5, 0.011], bow: 0.06,
      res: [[280, 7, 5], [470, 4, 4], [1050, -4, 2], [2950, 6, 2.2]],
      lp: 9000, body: [[300, 2, 1.2], [1500, -2, 1], [3200, 2, 1]], wet: 0.34, gain: 0.38, soft: 3 },
    musicbox: { kind: 'modal', oct: 12, ring: 2.4, ref: 880, rk: 0.5, attack: 0.0004,
      modes: [[1, 1, 1], [2, 0.07, 0.6], [6.27, 0.26, 0.22], [17.55, 0.06, 0.07]], click: [0.0018, 0.16, 0.9],
      lp: 11000, body: [[650, 3, 1], [2200, 0, 1], [6500, -2, 1]], wet: 0.32, gain: 0.5, soft: 2.5 },
    glass: { kind: 'modal', oct: 12, ring: 5.5, ref: 660, rk: 0.35, attack: 0.02,
      modes: [[1, 1, 1, 0.9], [2.71, 0.17, 0.45, 1.7], [5.15, 0.05, 0.22, 2.6]], click: [0.003, 0.03, 0.8],
      lp: 9000, body: [[500, 0, 1], [1800, 1, 1], [6000, -3, 1]], wet: 0.42, gain: 0.65, soft: 2.5 },
  };
  const st = { volume: 0.55, tone: 'harp', ring: 1 };
  const T = () => TONES[st.tone] || TONES.harp;
  let ctx = null, bus, eq, lp, master, wet;
  const cache = new Map();
  const voices = [];
  const byId = new Map();

  function init() {
    if (ctx) return true;
    if (!AC) return false;
    ctx = new AC({ latencyHint: 'interactive' });
    bus = ctx.createGain();
    eq = [0, 1, 2].map(() => { const f = ctx.createBiquadFilter(); f.type = 'peaking'; return f; });
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5;
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
    const verb = ctx.createConvolver();
    verb.buffer = room(2.4);
    wet = ctx.createGain();
    bus.connect(eq[0]); eq[0].connect(eq[1]); eq[1].connect(eq[2]); eq[2].connect(lp); lp.connect(master);
    master.connect(comp); master.connect(verb); verb.connect(wet); wet.connect(comp);
    comp.connect(ctx.destination);
    apply();
    return true;
  }
  function apply() {
    if (!ctx) return;
    const t = T();
    t.body.forEach(([f, g, q], i) => { eq[i].frequency.value = f; eq[i].gain.value = g; eq[i].Q.value = q; });
    lp.frequency.value = t.lp;
    wet.gain.value = t.wet;
    master.gain.value = st.volume;
  }
  /** A soft, darkening room: decaying stereo noise (the convolver normalises it). */
  function room(seconds) {
    const sr = ctx.sampleRate, len = Math.floor(sr * seconds), b = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let f = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len, cut = 0.5 - 0.42 * t;     // the tail loses its highs
        f += cut * ((Math.random() * 2 - 1) - f);
        d[i] = i < sr * 0.012 ? 0 : f * Math.pow(1 - t, 4);
      }
    }
    return b;
  }

  // ---------- building blocks ----------
  /** Add a decaying sine (amplitude a, 60 dB down after t60 s, starting phase ph) into out. Two
      multiplies a sample: a damped resonator rather than Math.sin. */
  function osc(out, f, a, t60, sr, ph = 0) {
    const w = 2 * Math.PI * f / sr, r = Math.pow(0.001, 1 / (t60 * sr));
    const c = 2 * r * Math.cos(w), r2 = r * r;
    const n = Math.min(out.length, Math.ceil(t60 * sr * (5 + Math.log10(Math.max(a, 1e-6))) / 3));
    let y1 = a * Math.sin(ph), y2 = a * Math.sin(ph - w) / r;
    for (let i = 0; i < n; i++) { out[i] += y1; const y = c * y1 - r2 * y2; y2 = y1; y1 = y; }
  }
  /** A short burst of noise (a mallet, a pin, a hammer): `bright` 0–1 sets its colour. */
  function click(out, sec, amt, bright, sr) {
    const n = Math.max(2, Math.floor(sec * sr));
    let lo = 0;
    for (let i = 0; i < n && i < out.length; i++) {
      const x = Math.random() * 2 - 1;
      lo += 0.12 * (x - lo);                        // the thud; x − lo is the tick
      out[i] += amt * ((1 - bright) * 2.5 * lo + bright * (x - lo)) * Math.sin(Math.PI * i / n);
    }
  }
  /** One RBJ peaking filter, run over the buffer in place. */
  function peak(out, f, dB, Q, sr) {
    const A = Math.pow(10, dB / 40), w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * Q), cs = Math.cos(w);
    const a0 = 1 + al / A;
    const b0 = (1 + al * A) / a0, b1 = -2 * cs / a0, b2 = (1 - al * A) / a0, a1 = -2 * cs / a0, a2 = (1 - al / A) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < out.length; i++) {
      const x = out[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y;
    }
  }
  function normalise(out) {
    let p = 0;
    for (let i = 0; i < out.length; i++) p = Math.max(p, Math.abs(out[i]));
    if (p) for (let i = 0; i < out.length; i++) out[i] /= p;
  }

  // ---------- instruments ----------
  /** Karplus–Strong (harp). */
  function ks(t, freq, ring, out, sr) {
    const len = out.length, period = sr / freq, S = t.S;
    const N = Math.max(2, Math.floor(period - S - 0.2));
    const d = period - S - N;                       // the rest of the period, made up by the all-pass
    const C = (1 - d) / (1 + d);
    const g = Math.pow(0.001, 1 / (freq * ring));   // loss per pass, for a 60 dB fade in `ring` seconds
    // the pluck: filtered noise, with the harmonics that have a node at the pick point taken out
    const ex = new Float32Array(N);
    let f = 0;
    for (let i = 0; i < N; i++) { f += t.bright * ((Math.random() * 2 - 1) - f); ex[i] = f; }
    const M = Math.max(1, Math.round(t.pick * N));
    const line = new Float32Array(N);
    let mean = 0, pk = 0;
    for (let i = 0; i < N; i++) { line[i] = ex[i] - (i >= M ? ex[i - M] : 0); mean += line[i] / N; }
    for (let i = 0; i < N; i++) { line[i] -= mean; pk = Math.max(pk, Math.abs(line[i])); }
    for (let i = 0; i < N; i++) line[i] /= pk || 1;
    let idx = 0, prev = 0, apx = 0, apy = 0;
    for (let n = 0; n < len; n++) {
      const y = line[idx];
      out[n] = y;
      const sm = (1 - S) * y + S * prev; prev = y;
      const ap = C * sm + apx - C * apy; apx = sm; apy = ap;
      line[idx] = g * ap;
      if (++idx === N) idx = 0;
    }
  }
  /** Modal: a bar, a tine, a glass. A mode with a beat is two partials a few tenths of a Hz apart. */
  function modal(t, freq, ring, out, sr) {
    t.modes.forEach(([r, a, rf, beat]) => {
      const f = freq * r;
      if (f > sr * 0.45) return;
      if (beat) { osc(out, f - beat / 2, a / 2, ring * rf, sr); osc(out, f + beat / 2, a / 2, ring * rf, sr, 1.3); }
      else osc(out, f, a, ring * rf, sr);
    });
    if (t.click) click(out, t.click[0], t.click[1], t.click[2], sr);
  }
  /** Piano: stretched partials, hammer-shaped, each on two detuned strings (a fast and a slow decay). */
  function piano(t, freq, ring, out, sr, midi) {
    const B = t.B * Math.pow(2, (midi - 60) / 24), top = Math.min(sr * 0.45, 9000);
    const dc = Math.pow(2, t.detune / 1200);
    for (let n = 1; n <= 28; n++) {
      const f = n * freq * Math.sqrt(1 + B * n * n);
      if (f > top) break;
      const a = (0.25 + Math.abs(Math.sin(Math.PI * n * t.strike))) / Math.pow(n, 0.75) / (1 + Math.pow(f / t.hammer, 2));
      const tau = ring / (1 + Math.pow(f / 1600, 1.25));
      osc(out, f / dc, a * 0.55, tau * 0.3, sr);
      osc(out, f * dc, a * 0.45, tau, sr, 0.4);
    }
    click(out, 0.012, 0.05, 0.15, sr);               // the felt and the action
  }
  /** Violin: a sawtooth table read with delayed vibrato, swelled like a bow stroke, through the body. */
  function bowed(t, freq, ring, out, sr) {
    const L = 2048, tbl = new Float32Array(L + 1);
    const H = Math.min(48, Math.floor(sr * 0.43 / freq));
    for (let h = 1; h <= H; h++) {
      const a = 1 / h / (1 + Math.pow(h * freq / 5000, 2));
      for (let i = 0; i <= L; i++) tbl[i] += a * Math.sin(2 * Math.PI * h * i / L);
    }
    const len = out.length, dur = len / sr;
    const rate = t.vib[0] * (0.95 + Math.random() * 0.1), depth = t.vib[1];
    let ph = Math.random() * L, hp = 0, lpN = 0;
    for (let i = 0; i < len; i++) {
      const s = i / sr;
      const v = depth * Math.min(1, Math.max(0, (s - 0.15) / 0.4)) * Math.sin(2 * Math.PI * rate * s);
      ph += freq * (1 + v) * L / sr;
      if (ph >= L) ph -= L;
      const k = ph | 0, x = tbl[k] + (tbl[k + 1] - tbl[k]) * (ph - k);
      const env = (1 - Math.exp(-s / t.bow)) / (1 + Math.pow(s / (ring * 0.4), 2)) * Math.min(1, (dur - s) / 0.25);
      const nz = Math.random() * 2 - 1;               // bow hair on the string
      lpN += 0.35 * (nz - lpN); hp = nz - lpN;
      out[i] = env * (x + hp * (0.03 + 0.18 * Math.exp(-s / 0.05)));
    }
    t.res.forEach(([f, dB, Q]) => peak(out, f, dB, Q, sr));
  }

  /** One note at this MIDI pitch, in the current instrument. */
  function render(midi) {
    const t = T(), sr = ctx.sampleRate;
    const m = midi + (t.oct || 0), freq = 440 * Math.pow(2, (m - 69) / 12);
    const ring = t.ring * st.ring * Math.pow(t.ref / freq, t.rk);
    const len = Math.ceil(sr * Math.min(t.kind === 'bowed' ? 5 : 7, ring * (t.kind === 'bowed' ? 1.4 : 1) + 0.2));
    const out = new Float32Array(len);
    if (t.kind === 'ks') ks(t, freq, ring, out, sr);
    else if (t.kind === 'modal') modal(t, freq, ring, out, sr);
    else if (t.kind === 'piano') piano(t, freq, ring, out, sr, m);
    else bowed(t, freq, ring, out, sr);
    if (t.kind !== 'ks') normalise(out);
    const a = Math.max(1, Math.floor(sr * (t.attack || 0))), z = Math.floor(sr * 0.08);
    for (let i = 0; i < a && i < len; i++) out[i] *= i / a;
    for (let i = 0; i < z && i < len; i++) out[len - 1 - i] *= i / z;
    const b = ctx.createBuffer(1, len, sr);
    b.getChannelData(0).set(out);
    return b;
  }
  function buffer(midi) {
    const key = st.tone + '|' + st.ring + '|' + Math.round(midi * 4);
    let b = cache.get(key);
    if (!b) { b = render(midi); cache.set(key, b); if (cache.size > 160) cache.delete(cache.keys().next().value); }
    return b;
  }
  function fade(v, t, d) {
    try {
      v.g.gain.cancelScheduledValues(t);
      v.g.gain.setValueAtTime(v.g.gain.value, t);
      v.g.gain.linearRampToValueAtTime(0, t + d);
      v.src.stop(t + d + 0.01);
    } catch (e) { /* already stopped */ }
  }

  window.StringSound = {
    supported: !!AC,
    tones: Object.keys(TONES),
    get running() { return !!ctx && ctx.state === 'running'; },
    /** Call from a click, tap or key press: browsers start audio only after one. */
    unlock() {
      if (!init()) return Promise.resolve(false);
      if (ctx.state === 'running') return Promise.resolve(true);
      return ctx.resume().then(() => ctx.state === 'running', () => false);
    },
    set(o) {
      if (o.tone && !TONES[o.tone]) o = Object.assign({}, o, { tone: 'harp' });
      const retone = (o.tone && o.tone !== st.tone) || (o.ring != null && o.ring !== st.ring);
      Object.assign(st, o);
      if (retone) cache.clear();
      apply();
    },
    /** Synthesise a note ahead of time (the first pluck of a new note costs a few ms). */
    prepare(midi) { return ctx ? buffer(midi) : null; },
    /** id: the string (a new pluck damps its last note); midi: pitch; intensity 0–1; pan −1…1; delay s */
    pluck({ id, midi, intensity = 0.6, pan = 0, delay = 0 }) {
      if (!ctx || ctx.state !== 'running') return;
      const t = T(), hz = 440 * Math.pow(2, (midi + (t.oct || 0) - 69) / 12);
      const at = ctx.currentTime + 0.004 + delay;
      const old = byId.get(id);
      if (old) fade(old, at, 0.04);
      for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < ctx.currentTime) voices.splice(i, 1);
      if (voices.length >= 18) fade(voices.shift(), at, 0.03);
      const src = ctx.createBufferSource();
      src.buffer = buffer(midi);
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      // softer notes are darker, but never so dark that the note itself goes
      tone.frequency.value = Math.min(20000, Math.max(hz * t.soft, 700 + Math.pow(intensity, 1.5) * 9000));
      tone.Q.value = 0.4;
      const g = ctx.createGain();
      g.gain.value = 0.42 * Math.pow(intensity, 1.2) * t.gain;
      src.connect(tone); tone.connect(g);
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus); } else g.connect(bus);
      src.start(at);
      const v = { src, g, end: at + src.buffer.duration };
      voices.push(v);
      byId.set(id, v);
      src.onended = () => { if (byId.get(id) === v) byId.delete(id); src.disconnect(); g.disconnect(); };
    },
  };
})();
