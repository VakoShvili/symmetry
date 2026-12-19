/* Motifs: what the strings beside her are drawn as (Text, Silk or Shimmer; the motifs are in
   split-motifs.js). The choice is made in the string settings panel (split-tune.js, "Drawn as"); this
   file keeps it: in this browser, and in the address (?motif=silk) when it is changed, so a link can
   open on one. An inline script in split.html applies it before the first layout. */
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
  function choose(id) {
    if (id === current || !R.list[id]) return;
    current = id;
    root.setAttribute('data-motif', id);
    // the text fades back in line by line (motifs.css); a canvas motif draws itself in (split-strings.js)
    root.setAttribute('data-entering', '');
    clearTimeout(entering);
    entering = setTimeout(() => root.removeAttribute('data-entering'), 2400);
    try { localStorage.setItem(KEY, id); } catch (e) { /* ignore */ }
    const u = new URL(location.href);
    if (id === ids[0]) u.searchParams.delete('motif'); else u.searchParams.set('motif', id);
    history.replaceState(null, '', u.pathname + u.search.replace(/=(?=&|$)/g, '') + u.hash);
    if (window.__relayoutSplit) window.__relayoutSplit();
  }
  window.__motifs = { choose, get current() { return current; }, ids };
})();
