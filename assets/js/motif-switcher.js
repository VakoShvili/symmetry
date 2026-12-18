/* The motif switcher (motifs.html): a glass tab bar at the bottom of the screen that changes what the
   strings beside her are drawn as. The motifs themselves are in split-motifs.js.

   The choice is kept in the address (?motif=silk) and in this browser, so a reload stays on it.
   Keys: the arrow keys move along the tabs; 1–5 jump to a motif from anywhere on the page. */
(function () {
  'use strict';
  const root = document.querySelector('[data-split]');
  const R = window.SplitMotifs;
  if (!root || !R) return;
  const KEY = 'symmetry.motif';
  const ids = R.order.filter((id) => R.list[id]);
  let current = root.getAttribute('data-motif');
  if (!ids.includes(current)) { current = ids[0]; root.setAttribute('data-motif', current); }

  const bar = document.createElement('nav');
  bar.className = 'motifs glass';
  bar.setAttribute('aria-label', 'What the strings are drawn as');
  bar.innerHTML = `<div class="motifs__tabs" role="tablist" aria-label="Motif">${ids.map((id, i) => {
    const m = R.list[id];
    return `<button class="motifs__tab" type="button" role="tab" data-id="${id}" title="${m.name} (${i + 1})">` +
      `<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">${m.icon}</svg><span>${m.name}</span></button>`;
  }).join('')}</div>`;
  document.body.appendChild(bar);
  const tabs = Array.from(bar.querySelectorAll('.motifs__tab'));
  const strip = bar.querySelector('.motifs__tabs');

  function sync(scroll) {
    tabs.forEach((t) => {
      const on = t.dataset.id === current;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && scroll && strip.scrollWidth > strip.clientWidth) {
        strip.scrollTo({ left: t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2, behavior: 'smooth' });
      }
    });
  }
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
    u.searchParams.set('motif', id);
    history.replaceState(null, '', u.pathname + u.search.replace(/=(?=&|$)/g, '') + u.hash);
    sync(true);
    fit();
    if (window.__relayoutSplit) window.__relayoutSplit();
  }
  tabs.forEach((t) => t.addEventListener('click', () => choose(t.dataset.id)));
  strip.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = clamp(ids.indexOf(current) + d, 0, ids.length - 1);
    choose(ids[i]);
    tabs[i].focus();
  });
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= ids.length) choose(ids[n - 1]);
  });
  // the clicks on the bar do not pluck the strings behind it
  bar.addEventListener('pointerdown', (e) => e.stopPropagation());
  // the bar is for the hero: it steps aside once the hero has scrolled away
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => bar.classList.toggle('is-away', !es[es.length - 1].isIntersecting)).observe(root);
  }
  // bottom centre when it clears the credits and the string settings; otherwise it rises above them
  function fit() {
    // the names, then icons with the chosen name, then narrower tabs, then icons alone: the first that fits
    const steps = ['is-compact', 'is-tight', 'is-icons'];
    const was = steps.filter((c) => bar.classList.contains(c)), raised = bar.classList.contains('is-raised');
    // measured with the transitions off, at the end widths; then put back and let the names slide to it
    bar.classList.add('is-measuring');
    bar.classList.remove('is-raised', ...steps);
    const need = [];
    for (const c of steps) { if (strip.scrollWidth <= strip.clientWidth + 1) break; bar.classList.add(c); need.push(c); }
    const b = bar.getBoundingClientRect(), gap = 14;
    bar.classList.remove(...need);
    bar.classList.add(...was);
    if (raised) bar.classList.add('is-raised');
    void bar.offsetWidth;
    bar.classList.remove('is-measuring');
    bar.classList.remove(...was);
    bar.classList.add(...need);
    const credit = document.querySelector('.credit'), tune = document.querySelector('.tune');
    const cr = credit ? credit.getBoundingClientRect().right : 0;
    const tl = tune ? tune.getBoundingClientRect().left : window.innerWidth;
    bar.classList.toggle('is-raised', b.left < cr + gap || b.right > tl - gap);
  }
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(fit);
  window.addEventListener('resize', fit);
  sync(false);
  requestAnimationFrame(() => { sync(true); fit(); });
  window.__motifs = { choose, get current() { return current; }, ids };
})();
