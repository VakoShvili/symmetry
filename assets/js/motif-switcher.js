/* Motifs: what the strings beside her are drawn as (Text, Silk or Shimmer; the motifs are in
   split-motifs.js). They are chosen with the two buttons beside her, named after the treatment each motif
   stands for (Lines & volume, Body contouring, Laser & light; as Chimes' buttons are named after the next
   countries), or in the string settings panel (split-tune.js, "Drawn as"). This file keeps the choice: in
   this browser, and in the address (?motif=silk) when it is changed, so a link can open on one. An inline
   script in index.html applies it before the first layout.

   The new motif arrives through split-change.js (its own way, a revolve or a strum); without it, it fades in. */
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
      in), 'write' (the text writes itself in from the cut) or 'none' (a change draws its way in itself) */
  function apply(id, how = 'fade') {
    current = id;
    root.setAttribute('data-motif', id);
    clearTimeout(entering);
    if (how === 'none') root.removeAttribute('data-entering');
    else {
      root.setAttribute('data-entering', how === 'write' ? 'write' : '');
      entering = setTimeout(() => root.removeAttribute('data-entering'), 2600);
    }
    try { localStorage.setItem(KEY, id); } catch (e) { /* ignore */ }
    const u = new URL(location.href);
    if (id === ids[0]) u.searchParams.delete('motif'); else u.searchParams.set('motif', id);
    history.replaceState(null, '', u.pathname + u.search.replace(/=(?=&|$)/g, '') + u.hash);
    sync();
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
  if (svc) {
    svc.hidden = ids.length < 2;
    svc.addEventListener('click', (e) => {
      const b = e.target.closest('[data-dir]');
      if (b) choose(b.getAttribute('data-motif'), +b.getAttribute('data-dir'));
    });
    sync();
  }
  window.__motifs = { choose, get current() { return current; }, ids };
})();
