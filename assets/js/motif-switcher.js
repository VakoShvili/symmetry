/* Motifs: what the strings beside her are drawn as (Text, Silk or Shimmer; the motifs are in
   split-motifs.js). They are chosen with the two buttons beside her, named after the treatment each motif
   stands for (Lines & volume, Body contouring, Laser & light; as Chimes' buttons are named after the next
   countries), or in the string settings panel (split-tune.js, "Drawn as"). This file keeps the choice: in
   this browser, and in the address (?motif=silk) when it is changed, so a link can open on one. An inline
   script in index.html applies it before the first layout.

   The new motif arrives through split-change.js (its own way, or a revolve); without it, it fades in. */
(function () {
  'use strict';
  const root = document.querySelector('[data-split]');
  const R = window.SplitMotifs;
  if (!root || !R) return;
  const KEY = 'symmetry.motif';
  const ids = R.order.filter((id) => R.list[id]);
  let current = root.getAttribute('data-motif');
  if (!ids.includes(current)) { current = ids[0]; root.setAttribute('data-motif', current); }

  let entering = 0;
  /** switch on the page. how: 'fade' (the text comes back line by line, motifs.css; a canvas motif draws itself
      in) or 'none' (a change brings it in itself). The headline and the intro follow (words) */
  function apply(id, how = 'fade') {
    current = id;
    root.setAttribute('data-motif', id);
    clearTimeout(entering);
    if (how === 'none') root.removeAttribute('data-entering');
    else {
      root.setAttribute('data-entering', '');
      entering = setTimeout(() => root.removeAttribute('data-entering'), 2600);
    }
    try { localStorage.setItem(KEY, id); } catch (e) { /* ignore */ }
    const u = new URL(location.href);
    if (id === ids[0]) u.searchParams.delete('motif'); else u.searchParams.set('motif', id);
    history.replaceState(null, '', u.pathname + u.search.replace(/=(?=&|$)/g, '') + u.hash);
    sync();
    words(id, how !== 'instant');
    if (window.__relayoutSplit) window.__relayoutSplit();
  }
  /** dir: 1 (the next motif) or -1 (the previous); by default, by where it sits in the list */
  function choose(id, dir) {
    if (!R.list[id]) return;
    const C = window.SplitChange;
    if (id === current && !(C && C.busy)) return;
    dir = Math.sign(dir || 0) || Math.sign(ids.indexOf(id) - ids.indexOf(current)) || 1;
    if (C && C.play(id, dir, apply)) return;
    apply(id, 'fade');
  }

  // ---------- the words: the headline and the intro follow the treatment ----------
  /* Each motif's headline (named after its treatment) and intro are in index.html (<template data-copy>). With
     the motif they leave and arrive again (motifs.css, [data-words]). Two choices (client review, 2026-12-22),
     set in DEFAULTS (split-strings.js) or with ?words= and ?wordsWhen= (their panel controls were removed once
     the client had chosen):
       how   P.words      rise (the default, the client's pick: fade out upward, in from below) | wipe (a soft edge,
                          left to right, the way the sweep runs) | hard (the same, a hard edge)
                          | fade | focus (fade through a soft blur)
       when  P.wordsWhen  with (the default, the client's pick: paced with the sweep, out as the old motif goes,
                          in as the new one comes) | after (once the new motif is in, so the eye stays on it first)
                          | now (at once, quickly: what they did first, ahead of the motif) */
  const head = document.querySelector('[data-head]'), cta = document.querySelector('[data-cta]');
  const titleEl = head && head.querySelector('.split__title'), introEl = cta && cta.querySelector('.split__intro');
  const copyOf = (id) => {
    const t = document.querySelector(`template[data-copy="${id}"]`), f = t && t.content;
    const ti = f && f.querySelector('[data-title]'), it = f && f.querySelector('[data-intro]');
    return ti && it ? { title: ti.innerHTML, intro: it.innerHTML } : null;
  };
  const calm = () => document.documentElement.classList.contains('still') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LOOKS = ['rise', 'wipe', 'hard', 'fade', 'focus'], WHENS = ['with', 'after', 'now'];   // the first is the default
  const qsOpt = (k, list) => { const m = location.search.match(new RegExp(`[?&]${k}=([a-z]+)`)); return m && list.includes(m[1]) ? m[1] : null; };
  const QS = { words: qsOpt('words', LOOKS), wordsWhen: qsOpt('wordsWhen', WHENS) };
  const opt = (k, list) => { const P = window.__strings && window.__strings.P, v = P && P[k]; return list.includes(v) ? v : QS[k] || list[0]; };
  if (window.__strings) Object.keys(QS).forEach((k) => { if (QS[k]) window.__strings.P[k] = QS[k]; });
  const LAG = 90;   // ms: the intro follows the headline (--words-lag in motifs.css)
  let shown = 'landing', timers = [], waiting = null;   // the page opens on the clinic's own words
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  function clear() {
    timers.forEach(clearTimeout); timers = [];
    if (waiting) { root.removeEventListener('change:in', waiting); waiting = null; }
  }
  // (the timing goes on the headline and intro themselves: split.js rewrites the style of their boxes at each layout)
  const mark = (v, ms, look) => {
    [titleEl, introEl].forEach((e) => { if (v) e.style.setProperty('--words-dur', ms + 'ms'); });
    if (v) introEl.style.setProperty('--words-lag', LAG + 'ms');
    [head, cta].forEach((e) => {
      if (!v) { e.removeAttribute('data-words'); e.removeAttribute('data-words-look'); return; }
      e.setAttribute('data-words-look', look);
      e.setAttribute('data-words', v);
    });
  };
  function put(c) { titleEl.innerHTML = c.title; introEl.innerHTML = c.intro; }
  function words(id, animate) {
    const c = copyOf(id);
    if (!c || !titleEl || !introEl || id === shown) return;
    clear();
    shown = id;
    if (!animate || calm()) { put(c); mark(null); return; }
    const C = window.SplitChange, T = C && C.busy && C.timing ? C.timing() : null;
    const look = opt('words', LOOKS), when = T ? opt('wordsWhen', WHENS) : 'now';
    // how long they take to leave, the pause while they are gone, and how long they take to arrive (ms)
    let out = 520, pause = 0, inn = 820;
    if (when === 'with') {
      out = Math.min(1000, Math.max(500, T.gone * 0.5));
      inn = Math.min(1200, Math.max(700, T.gone * 0.6));
      pause = Math.max(140, T.in - out - inn);    // in, as the new motif finishes coming in
    } else if (when === 'after') { out = 620; pause = 100; inn = 1000; }
    const run = () => {
      mark(null); void head.offsetWidth; mark('out', out, look);
      later(() => {
        put(c);
        mark(null); void head.offsetWidth; mark('in', inn, look);
        later(() => mark(null), inn + LAG);
      }, out + LAG + pause);
    };
    if (when !== 'after') { run(); return; }
    // after: they stay as they are until the new motif is in (split-change.js tells), a little after
    const go = () => { if (waiting) { root.removeEventListener('change:in', waiting); waiting = null; } clear(); later(run, 160); };
    waiting = (e) => { if (!e.detail || e.detail.id === id) go(); };
    root.addEventListener('change:in', waiting);
    // in case it never says: once no change is playing
    const guard = () => (window.SplitChange && window.SplitChange.busy ? later(guard, 400) : go());
    later(guard, T.in + 600);
  }
  // the page opens on its own words (the clinic's: "Wear your years beautifully."), whatever the motif; the first
  // change brings in the treatment's, and the clinic's don't come back (client's request)

  // ---------- the buttons beside her: the previous and the next treatment ----------
  const svc = document.querySelector('[data-services]');
  const next = (d) => ids[(ids.indexOf(current) + d + ids.length) % ids.length];
  function sync() {
    if (!svc) return;
    svc.querySelectorAll('[data-dir]').forEach((b) => {
      const d = +b.getAttribute('data-dir'), id = next(d), m = R.list[id];
      b.setAttribute('data-motif', id);
      b.setAttribute('aria-label', `${d < 0 ? 'Previous' : 'Next'}: ${m.service || m.name}`);
      b.querySelector('.svc__icon').innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">${m.icon}</svg>`;
      b.querySelector('.svc__label').textContent = m.service || m.name;
    });
  }
  /* Where the column beside her is too narrow for the two side by side, the row first tightens (svc--tight), then
     the two stack, icons in line (svc--stack). Judged on the widest pair of names, so it doesn't change from one
     motif to the next. */
  function fitServices() {
    if (!svc || svc.hidden) return;
    const was = svc.className, labels = [...svc.querySelectorAll('.svc__label')], keep = labels.map((l) => l.textContent);
    const name = (id) => R.list[id].service || R.list[id].name, n = ids.length;
    const wraps = () => ids.some((id, i) => {
      labels[0].textContent = name(ids[(i - 1 + n) % n]); labels[1].textContent = name(ids[(i + 1) % n]);
      return Math.abs(labels[0].getBoundingClientRect().top - labels[1].getBoundingClientRect().top) > 2;
    });
    svc.classList.remove('svc--tight', 'svc--stack');
    if (root.getAttribute('data-split-mode') === 'narrow') return;   // phones: one at each side of the page
    if (wraps()) { svc.classList.add('svc--tight'); if (wraps()) svc.classList.replace('svc--tight', 'svc--stack'); }
    labels.forEach((l, i) => { l.textContent = keep[i]; });
    // its height changed: lay out again (above her, the photo sits under the call to action)
    if (svc.className !== was && window.__relayoutSplit) window.__relayoutSplit();
  }
  if (svc) {
    svc.hidden = ids.length < 2;
    root.addEventListener('split:layout', fitServices);
    svc.addEventListener('click', (e) => {
      const b = e.target.closest('[data-dir]');
      if (b) choose(b.getAttribute('data-motif'), +b.getAttribute('data-dir'));
    });
    sync();
    fitServices();
  }
  window.__motifs = { choose, get current() { return current; }, ids };
})();
