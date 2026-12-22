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
  /* Each motif's headline and intro are in index.html (<template data-copy>). With the motif they change as
     GSAP's SplitText would have them: the headline folds flat word by word, as the text's letters do, and
     unfolds in its new words; the intro's words drift out and back in (motifs.css, [data-words]). While they
     animate, each word is a span; afterwards the words are plain text again, so the face keeps its kerning. */
  const head = document.querySelector('[data-head]'), cta = document.querySelector('[data-cta]');
  const titleEl = head && head.querySelector('.split__title'), introEl = cta && cta.querySelector('.split__intro');
  const copyOf = (id) => {
    const t = document.querySelector(`template[data-copy="${id}"]`), f = t && t.content;
    const ti = f && f.querySelector('[data-title]'), it = f && f.querySelector('[data-intro]');
    return ti && it ? { title: ti.innerHTML, intro: it.innerHTML } : null;
  };
  const calm = () => document.documentElement.classList.contains('still') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** wrap each word in a span numbered for the stagger, keeping the markup (the first line's span, the break) */
  function split(el) {
    let i = 0;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    nodes.forEach((n) => {
      const f = document.createDocumentFragment();
      n.data.split(/(\s+)/).forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w)) { f.append(w); return; }
        const sp = document.createElement('span');
        sp.className = 'w'; sp.style.setProperty('--i', i++); sp.textContent = w;
        f.append(sp);
      });
      n.replaceWith(f);
    });
    return i;
  }
  let shown = 'article', wordsT = 0;
  function put(c) { titleEl.innerHTML = c.title; introEl.innerHTML = c.intro; }
  function words(id, animate) {
    const c = copyOf(id), was = copyOf(shown);
    if (!c || !titleEl || !introEl || id === shown) return;
    clearTimeout(wordsT);
    shown = id;
    if (!animate || calm() || !was) { put(c); head.removeAttribute('data-words'); cta.removeAttribute('data-words'); return; }
    // out: the words as they were fold away; in: the new ones arrive; then plain text again
    put(was);
    const nt = split(titleEl), ni = split(introEl);
    head.setAttribute('data-words', 'out'); cta.setAttribute('data-words', 'out');
    const out = Math.max((nt - 1) * 45 + 280, (ni - 1) * 10 + 240) + 40;
    wordsT = setTimeout(() => {
      put(c);
      const mt = split(titleEl), mi = split(introEl);
      head.setAttribute('data-words', 'in'); cta.setAttribute('data-words', 'in');
      const inn = Math.max((mt - 1) * 70 + 560, 120 + (mi - 1) * 16 + 520) + 40;
      wordsT = setTimeout(() => { put(c); head.removeAttribute('data-words'); cta.removeAttribute('data-words'); }, inn);
    }, out);
  }
  // the words of the motif the page opens on (the page's own are the text's)
  words(current, false);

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
