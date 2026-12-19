/* On-page outline editor for the split hero. Open index.html?edit.
   Drag a point to reshape the text; the article reflows as you drag.
   Click the line to add a point. Right-click a point (or select it and press Delete) to remove it.
   Drag the handle at the top of the dashed line to move the crop.
   Changes are saved in this browser; "Copy shape" copies them so they can be made permanent. */
(function () {
  'use strict';
  const api = window.__splitShape;
  const root = document.querySelector('[data-split]');
  const stage = root && root.querySelector('[data-stage]');
  if (!api || !stage) return;
  document.documentElement.classList.add('still');
  const { SHAPE } = api;
  const KEY = 'ivoire.split.shape.v2';
  const NS = 'http://www.w3.org/2000/svg';
  const undo = [];
  let live = true, selected = -1, drag = null;

  // ---------- styles ----------
  const css = document.createElement('style');
  css.textContent = `
    .sx { position:absolute; inset:0; z-index:30; pointer-events:none; overflow:visible; }
    .sx * { pointer-events:auto; }
    .sx__path { fill:none; stroke:#e0301e; stroke-width:2; cursor:copy; }
    .sx__hit { fill:none; stroke:transparent; stroke-width:14; cursor:copy; }
    .sx__pt { fill:#fff; stroke:#e0301e; stroke-width:2; cursor:grab; }
    .sx__pt:hover, .sx__pt.is-sel { fill:#e0301e; }
    .sx__crop { stroke:#1f6feb; stroke-width:1.5; stroke-dasharray:6 5; pointer-events:none; }
    .sx__croph { fill:#1f6feb; cursor:ew-resize; }
    .sx.is-dragging, .sx.is-dragging * { cursor:grabbing; }
    .sx-panel { position:fixed; right:16px; bottom:16px; z-index:100; width:300px; background:#fff; color:#171412;
      border:1px solid #d8d2ca; box-shadow:0 8px 30px rgba(0,0,0,.12); font:13px/1.45 Jost, system-ui, sans-serif; padding:14px; }
    .sx-panel h2 { font:500 11px/1 Jost, sans-serif; letter-spacing:.14em; text-transform:uppercase; margin:0 0 8px; }
    .sx-panel p { margin:0 0 10px; color:#6b645d; }
    .sx-panel .row { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px; }
    .sx-panel button { font:inherit; font-size:12px; padding:6px 10px; border:1px solid #171412; background:#fff; cursor:pointer; }
    .sx-panel button.primary { background:#171412; color:#fff; }
    .sx-panel label { display:flex; gap:6px; align-items:center; font-size:12px; }
    .sx-panel textarea { width:100%; height:90px; font:11px/1.35 ui-monospace, monospace; display:none; margin-top:6px; }
    .sx-panel .status { font-size:11px; color:#6b645d; min-height:1.4em; }
  `;
  document.head.appendChild(css);

  // ---------- overlay ----------
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'sx');
  const cropLine = el('line', { class: 'sx__crop' });
  const hit = el('path', { class: 'sx__hit' });
  const path = el('path', { class: 'sx__path' });
  const cropHandle = el('rect', { class: 'sx__croph', width: 14, height: 22, rx: 3 });
  const ptsG = el('g', {});
  svg.append(cropLine, hit, path, ptsG, cropHandle);
  stage.appendChild(svg);
  function el(name, attrs) { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }

  // ---------- panel ----------
  const panel = document.createElement('div');
  panel.className = 'sx-panel';
  panel.innerHTML = `
    <h2>Outline editor</h2>
    <p>Drag the red points. Click the line to add a point; right-click a point to remove it. The blue handle moves the crop.</p>
    <div class="row">
      <button class="primary" data-a="copy">Copy shape</button>
      <button data-a="undo">Undo</button>
      <button data-a="reset">Reset</button>
      <button data-a="hide">Hide points</button>
    </div>
    <label><input type="checkbox" data-a="live" checked> Reflow text while dragging</label>
    <textarea readonly></textarea>
    <div class="status" aria-live="polite"></div>`;
  document.body.appendChild(panel);
  const status = panel.querySelector('.status');
  const ta = panel.querySelector('textarea');
  const say = (t) => { status.textContent = t; };

  // ---------- geometry ----------
  const g = () => window.__split;
  const toPx = (p) => { const s = g(); return [s.x + p[1] * s.Wf, s.top + p[0] * s.H]; };
  const fromPx = (X, Y) => { const s = g(); return [(Y - s.top) / s.H, (X - s.x) / s.Wf]; };
  function local(e) { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  // same Catmull–Rom curve the layout uses
  function curve(f) {
    let i = 0;
    while (i < SHAPE.length - 2 && SHAPE[i + 1][0] < f) i++;
    const p0 = SHAPE[Math.max(0, i - 1)], p1 = SHAPE[i], p2 = SHAPE[i + 1], p3 = SHAPE[Math.min(SHAPE.length - 1, i + 2)];
    const t = (f - p1[0]) / (p2[0] - p1[0] || 1), t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  }

  function draw() {
    const s = g();
    if (!s) return;
    svg.setAttribute('width', stage.clientWidth);
    svg.setAttribute('height', stage.clientHeight);
    const f0 = SHAPE[0][0], f1 = SHAPE[SHAPE.length - 1][0];
    const [cx, cy0] = toPx([f0, api.crop]), cy1 = toPx([f1, api.crop])[1];
    let d = `M${cx.toFixed(1)} ${cy0.toFixed(1)}`;
    for (let k = 0; k <= 300; k++) {
      const f = f0 + (f1 - f0) * k / 300;
      const [X, Y] = toPx([f, curve(f)]);
      d += `L${X.toFixed(1)} ${Y.toFixed(1)}`;
    }
    d += `L${cx.toFixed(1)} ${cy1.toFixed(1)}`;
    path.setAttribute('d', d); hit.setAttribute('d', d);
    cropLine.setAttribute('x1', cx); cropLine.setAttribute('x2', cx);
    cropLine.setAttribute('y1', cy0 - 40); cropLine.setAttribute('y2', cy1 + 20);
    cropHandle.setAttribute('x', cx - 7); cropHandle.setAttribute('y', cy0 - 62);
    // points
    while (ptsG.childNodes.length > SHAPE.length) ptsG.lastChild.remove();
    while (ptsG.childNodes.length < SHAPE.length) ptsG.appendChild(el('circle', { class: 'sx__pt', r: 6 }));
    SHAPE.forEach((p, i) => {
      const c = ptsG.childNodes[i];
      const [X, Y] = toPx(p);
      c.setAttribute('cx', X); c.setAttribute('cy', Y);
      c.dataset.i = i;
      c.classList.toggle('is-sel', i === selected);
    });
  }

  function save() { localStorage.setItem(KEY, JSON.stringify({ crop: +api.crop.toFixed(4), shape: SHAPE.map((p) => [+p[0].toFixed(4), +p[1].toFixed(4)]) })); }
  function snapshot() { undo.push({ crop: api.crop, shape: SHAPE.map((p) => p.slice()) }); if (undo.length > 100) undo.shift(); }
  function apply(state) { SHAPE.splice(0, SHAPE.length, ...state.shape.map((p) => p.slice())); api.crop = state.crop; commit(true); }
  function commit(reflow) { save(); draw(); if (reflow) api.changed(); }

  // ---------- interaction ----------
  svg.addEventListener('pointerdown', (e) => {
    const t = e.target;
    if (e.button !== 0) return;
    if (t.classList.contains('sx__pt')) {
      snapshot();
      selected = +t.dataset.i;
      drag = { kind: 'pt', i: selected };
    } else if (t === cropHandle) {
      snapshot();
      drag = { kind: 'crop' };
    } else if (t === hit || t === path) {
      // add a point on the line at this height
      snapshot();
      const [X, Y] = local(e);
      const [f, xf] = fromPx(X, Y);
      if (f <= SHAPE[0][0] || f >= SHAPE[SHAPE.length - 1][0]) return;
      let i = 1;
      while (i < SHAPE.length && SHAPE[i][0] < f) i++;
      SHAPE.splice(i, 0, [f, Math.max(api.crop + 0.005, xf)]);
      selected = i;
      drag = { kind: 'pt', i };
      commit(true);
    } else return;
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    svg.classList.add('is-dragging');
    draw();
  });
  let pending = 0;
  svg.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const [X, Y] = local(e);
    let [f, xf] = fromPx(X, Y);
    if (drag.kind === 'pt') {
      const i = drag.i;
      const lo = i > 0 ? SHAPE[i - 1][0] + 0.002 : 0;
      const hi = i < SHAPE.length - 1 ? SHAPE[i + 1][0] - 0.002 : 1;
      SHAPE[i][0] = Math.max(lo, Math.min(hi, f));
      SHAPE[i][1] = Math.max(api.crop, Math.min(1.2, xf));
    } else {
      api.crop = Math.max(0.2, Math.min(0.85, xf));
    }
    draw();
    if (live) { cancelAnimationFrame(pending); pending = requestAnimationFrame(() => api.changed()); }
  });
  const end = () => {
    if (!drag) return;
    drag = null;
    svg.classList.remove('is-dragging');
    commit(true);
    say('Saved in this browser.');
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('contextmenu', (e) => {
    if (!e.target.classList.contains('sx__pt')) return;
    e.preventDefault();
    remove(+e.target.dataset.i);
  });
  function remove(i) {
    if (SHAPE.length <= 4) { say('An outline needs at least four points.'); return; }
    snapshot();
    SHAPE.splice(i, 1);
    selected = -1;
    commit(true);
  }
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Delete' || e.key === 'Backspace') && selected >= 0 && document.activeElement === document.body) { e.preventDefault(); remove(selected); }
    if ((e.metaKey || e.ctrlKey) && e.key === 'z' && undo.length) { e.preventDefault(); apply(undo.pop()); }
  });

  panel.addEventListener('click', async (e) => {
    const a = e.target.dataset && e.target.dataset.a;
    if (a === 'copy') {
      const text = JSON.stringify({ crop: +api.crop.toFixed(4), shape: SHAPE.map((p) => [+p[0].toFixed(4), +p[1].toFixed(4)]) });
      ta.style.display = 'block'; ta.value = text; ta.select();
      try { await navigator.clipboard.writeText(text); say('Copied. Paste it to Claude to make it permanent.'); }
      catch (err) { say('Select the text above and copy it.'); }
    } else if (a === 'undo') {
      if (undo.length) apply(undo.pop()); else say('Nothing to undo.');
    } else if (a === 'reset') {
      snapshot(); apply(api.DEFAULT); say('Back to the built-in outline.');
    } else if (a === 'hide') {
      const hidden = svg.style.display === 'none';
      svg.style.display = hidden ? '' : 'none';
      e.target.textContent = hidden ? 'Hide points' : 'Show points';
    }
  });
  panel.querySelector('[data-a="live"]').addEventListener('change', (e) => { live = e.target.checked; });

  root.addEventListener('split:layout', draw);
  draw();
  say(localStorage.getItem(KEY) ? 'Loaded your saved outline.' : 'Showing the built-in outline.');
})();
