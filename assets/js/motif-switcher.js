/* Motifs: what the strings beside her are drawn as (Text, Silk or Shimmer; the motifs are in
   split-motifs.js). The choice is made in the string settings panel (split-tune.js, "Drawn as"); this
   file keeps it: in this browser, and in the address (?motif=silk) when it is changed, so a link can
   open on one. An inline script in index.html applies it before the first layout.

   A new motif arrives as a turn of the platform she stands on (split-turn.js): the scene turns away one
   way and the new one turns in from the other. Picking a motif to the right of the current one (or the
   next with the arrow keys) turns it one way, to the left the other. Without the turntable it fades in. */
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
  /** switch on the page; fade: the plain way in (the text line by line, motifs.css; a canvas motif draws itself in) */
  function apply(id, fade) {
    current = id;
    root.setAttribute('data-motif', id);
    if (fade) {
      root.setAttribute('data-entering', '');
      clearTimeout(entering);
      entering = setTimeout(() => root.removeAttribute('data-entering'), 2400);
    }
    try { localStorage.setItem(KEY, id); } catch (e) { /* ignore */ }
    const u = new URL(location.href);
    if (id === ids[0]) u.searchParams.delete('motif'); else u.searchParams.set('motif', id);
    history.replaceState(null, '', u.pathname + u.search.replace(/=(?=&|$)/g, '') + u.hash);
    if (window.__relayoutSplit) window.__relayoutSplit();
  }
  /** dir: 1 or -1, which way the platform turns (default: by where the motif sits in the list) */
  function choose(id, dir) {
    if (!R.list[id]) return;
    const T = window.SplitTurn;
    if (id === current && !(T && T.busy)) return;
    dir = Math.sign(dir || 0) || Math.sign(ids.indexOf(id) - ids.indexOf(current)) || 1;
    if (T && T.play(id, dir, (i, fade) => apply(i, !!fade))) return;
    apply(id, true);
  }
  window.__motifs = { choose, get current() { return current; }, ids };
})();
