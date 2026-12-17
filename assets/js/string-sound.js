/* Plucked-string sound for the hero strings (assets/js/split-strings.js). No sample files: every
   note is synthesised with Karplus–Strong (a burst of noise circulating in a delay line one period
   long, softened a little on each pass), with the usual refinements: a fractional-delay all-pass so
   high notes stay in tune, a pick-position comb for timbre, and a decay time per note. A small
   guitar-body EQ and a generated room reverb sit on the shared bus.

   window.StringSound: unlock(), pluck({ id, midi, intensity, pan, delay }), set({ volume, tone, ring }). */
(function () {
  'use strict';
  const AC = window.AudioContext || window.webkitAudioContext;

  // ring: seconds to fade by 60 dB at A3; bright: noise filter (0–1); pick: where along the string it
  // is plucked (0.5 = the middle, hollow; near 0 = by the bridge, bright); S: loop smoothing
  const TONES = {
    nylon: { ring: 2.6, bright: 0.3, pick: 0.16, S: 0.5, lp: 4200, body: [[98, 5, 1.2], [200, 3, 1.4], [2400, -3, 0.9]], gain: 1, attack: 0.004 },
    steel: { ring: 3.6, bright: 0.75, pick: 0.11, S: 0.45, lp: 10000, body: [[110, 3, 1.4], [230, 2, 1.4], [3200, 3, 0.7]], gain: 0.75, attack: 0.001 },
    harp:  { ring: 4.4, bright: 0.2, pick: 0.42, S: 0.5, lp: 3600, body: [[180, 3, 1], [520, 2, 1.2], [2600, -2, 1]], gain: 1, attack: 0.006 },
  };
  const st = { volume: 0.55, tone: 'nylon', ring: 1 };
  let ctx = null, bus, eq, lp, master;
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
    const wet = ctx.createGain(); wet.gain.value = 0.28;
    bus.connect(eq[0]); eq[0].connect(eq[1]); eq[1].connect(eq[2]); eq[2].connect(lp); lp.connect(master);
    master.connect(comp); master.connect(verb); verb.connect(wet); wet.connect(comp);
    comp.connect(ctx.destination);
    apply();
    return true;
  }
  function apply() {
    if (!ctx) return;
    const T = TONES[st.tone] || TONES.nylon;
    T.body.forEach(([f, g, q], i) => { eq[i].frequency.value = f; eq[i].gain.value = g; eq[i].Q.value = q; });
    lp.frequency.value = T.lp;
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

  /** One note, Karplus–Strong. */
  function render(freq) {
    const T = TONES[st.tone] || TONES.nylon, sr = ctx.sampleRate;
    const ring = T.ring * st.ring * Math.pow(220 / freq, 0.4);     // high notes die sooner
    const len = Math.ceil(sr * Math.min(7, ring + 0.2));
    const out = new Float32Array(len);
    const period = sr / freq, S = T.S;
    const N = Math.max(2, Math.floor(period - S - 0.2));
    const d = period - S - N;                       // the rest of the period, made up by the all-pass
    const C = (1 - d) / (1 + d);
    const g = Math.pow(0.001, 1 / (freq * ring));   // loss per pass, for a 60 dB fade in `ring` seconds
    // the pluck: filtered noise, with the harmonics that have a node at the pick point taken out
    const ex = new Float32Array(N);
    let f = 0;
    for (let i = 0; i < N; i++) { f += T.bright * ((Math.random() * 2 - 1) - f); ex[i] = f; }
    const M = Math.max(1, Math.round(T.pick * N));
    const line = new Float32Array(N);
    let mean = 0, peak = 0;
    for (let i = 0; i < N; i++) { line[i] = ex[i] - (i >= M ? ex[i - M] : 0); mean += line[i] / N; }
    for (let i = 0; i < N; i++) { line[i] -= mean; peak = Math.max(peak, Math.abs(line[i])); }
    for (let i = 0; i < N; i++) line[i] /= peak || 1;
    let idx = 0, prev = 0, apx = 0, apy = 0;
    for (let n = 0; n < len; n++) {
      const y = line[idx];
      out[n] = y;
      const sm = (1 - S) * y + S * prev; prev = y;
      const ap = C * sm + apx - C * apy; apx = sm; apy = ap;
      line[idx] = g * ap;
      if (++idx === N) idx = 0;
    }
    const a = Math.max(1, Math.floor(sr * T.attack)), z = Math.floor(sr * 0.08);
    for (let i = 0; i < a && i < len; i++) out[i] *= i / a;
    for (let i = 0; i < z && i < len; i++) out[len - 1 - i] *= i / z;
    const b = ctx.createBuffer(1, len, sr);
    b.getChannelData(0).set(out);
    return b;
  }
  function buffer(freq) {
    const key = st.tone + '|' + st.ring + '|' + Math.round(freq * 4);
    let b = cache.get(key);
    if (!b) { b = render(freq); cache.set(key, b); if (cache.size > 160) cache.delete(cache.keys().next().value); }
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
    get running() { return !!ctx && ctx.state === 'running'; },
    /** Call from a click, tap or key press: browsers start audio only after one. */
    unlock() {
      if (!init()) return Promise.resolve(false);
      if (ctx.state === 'running') return Promise.resolve(true);
      return ctx.resume().then(() => ctx.state === 'running', () => false);
    },
    set(o) {
      const retone = (o.tone && o.tone !== st.tone) || (o.ring != null && o.ring !== st.ring);
      Object.assign(st, o);
      if (retone) cache.clear();
      apply();
    },
    /** Synthesise a note ahead of time (the first pluck of a new note costs a few ms). */
    prepare(midi) { return ctx ? buffer(440 * Math.pow(2, (midi - 69) / 12)) : null; },
    /** id: the string (a new pluck damps its last note); midi: pitch; intensity 0–1; pan −1…1; delay s */
    pluck({ id, midi, intensity = 0.6, pan = 0, delay = 0 }) {
      if (!ctx || ctx.state !== 'running') return;
      const T = TONES[st.tone] || TONES.nylon;
      const t = ctx.currentTime + 0.004 + delay;
      const old = byId.get(id);
      if (old) fade(old, t, 0.04);
      for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < ctx.currentTime) voices.splice(i, 1);
      if (voices.length >= 18) fade(voices.shift(), t, 0.03);
      const src = ctx.createBufferSource();
      src.buffer = buffer(440 * Math.pow(2, (midi - 69) / 12));
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 700 + Math.pow(intensity, 1.5) * 9000;   // softer plucks are darker
      tone.Q.value = 0.4;
      const g = ctx.createGain();
      g.gain.value = 0.42 * Math.pow(intensity, 1.2) * T.gain;
      src.connect(tone); tone.connect(g);
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus); } else g.connect(bus);
      src.start(t);
      const v = { src, g, end: t + src.buffer.duration };
      voices.push(v);
      byId.set(id, v);
      src.onended = () => { if (byId.get(id) === v) byId.delete(id); src.disconnect(); g.disconnect(); };
    },
  };
})();
