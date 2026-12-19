/* String settings: a glass floater at the bottom right, beside the credits.
   Closed, it is a round button with a lyre. On hover it widens to say "String settings"; a click opens
   the panel, a small playground for visitors: how the strings feel, and how they sound.

   Visitors' changes last until the page reloads. index.html?tune adds the owner's controls (an
   "Advanced" tab and "Copy settings"); there, changes are saved in this browser and "Copy settings"
   gives JSON to paste over DEFAULTS in assets/js/split-strings.js. */
(function () {
  'use strict';
  const api = window.__strings;
  const stage = document.querySelector('[data-split]');
  if (!api || !stage) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // the strings are off
  const { P, DEFAULTS, KEY } = api;
  const START = api.START || DEFAULTS;   // this device's starting values (a touch screen starts quieter)
  const TUNE = /[?&]tune\b/.test(location.search);
  const SND = () => window.StringSound;
  // what the strings are drawn as (split-motifs.js; kept by motif-switcher.js)
  const MOT = window.SplitMotifs;
  const MIDS = MOT ? MOT.order.filter((id) => MOT.list[id]) : [];

  // ---------- icons (hairline) ----------
  const svg = (body, vb = 24) => `<svg viewBox="0 0 ${vb} ${vb}" aria-hidden="true" focusable="false">${body}</svg>`;
  const I = {
    harp: svg('<path d="M6 20.5V3.8"/><path d="M6 3.8c2.6-1.2 5 1.6 8 .9 2-.5 3.2-1.9 4.6-1.4"/><path d="M6 20.5 18.6 3.6"/><path d="M9 3.6v12.8M12 4.5v7.9M15 4.6v3.8"/><path d="M4.5 20.5H8"/>'),
    lyre: svg('<path fill="currentColor" d="M108.656 35.063c-15.053.138-33.413 5.378-46.97 15.812c-10.75 8.276-18.777 19.27-21.186 34.438c.21-.126.414-.252.625-.376a30.9 30.9 0 0 0-1.313 8.876c0 17.087 13.85 30.937 30.938 30.937c14.293 0 26.324-9.705 29.875-22.875c.028-.115.067-.23.094-.344c.48-2.082.768-4.042.905-5.843c.025-.327.017-.65.03-.968c.005-.126.03-.25.032-.376c.007-.182-.002-.353 0-.53c0-1.526-.098-3.036-.312-4.5c-1.367-8.018-6.778-12.156-12.594-13.72c-8.527-2.293-19.055.637-23.75 18.156l-.468-.125C62.04 74.12 72.213 63.885 83.94 60.78c2.476-.654 5.053-1.005 7.656-.968c9.072.13 18.445 4.88 24.562 17.126c.087.173.165.355.25.53c5.208 15.233 2.11 43.32-3.344 57.626c-7.288 18.753-22.376 40.504-47.687 65.5C6.99 258.252 4 329.824 39.97 388.814C75.936 447.8 152.13 493.56 254.437 493.56c102.306 0 178.47-45.76 214.437-104.75c35.882-58.848 32.982-130.225-25-187.812l-.406-.406h-.033c-25.31-24.996-40.367-46.747-47.656-65.5c-5.23-16.453-9.09-42.988-2.655-57.625c.058-.128.128-.25.188-.376c.025-.05.037-.106.062-.156c6.117-12.246 15.49-16.996 24.563-17.126c2.602-.037 5.18.314 7.656.97c11.724 3.102 21.87 13.337 19.344 32.843l-.438.125c-4.694-17.52-15.222-20.45-23.75-18.156c-4.41 1.185-8.603 3.85-10.97 8.562c-.012.04-.017.085-.03.125a30.8 30.8 0 0 0-1.5 9.532c0 17.088 13.85 30.938 30.938 30.938c17.087 0 30.937-13.85 30.937-30.938c0-4.355-.907-8.49-2.53-12.25c-3.058-13.244-10.598-23.112-20.44-30.687c-14.458-11.13-34.39-16.363-49.936-15.78c-13.378.5-24.85 4.108-33.22 10.53c-3.412 2.617-6.383 5.702-8.844 9.375c-69.455 35.508-138.89 38.75-208.344-7.75a42 42 0 0 0-1.968-1.625c-8.37-6.422-19.843-10.03-33.22-10.53a62 62 0 0 0-2.968-.032zm52.78 53.124a243 243 0 0 0 19 7.032v313.06c-30.732-8.258-57.886-22.005-77.374-41.31c-17.1-16.94-28.077-38.626-28.906-63.595s8.274-52.702 28.97-82.625c41.323-59.752 57.163-103.6 58.31-132.563zm186.033 1.407c1.6 28.97 17.593 72.37 58.25 131.156c20.693 29.923 29.796 57.656 28.967 82.625c-.828 24.97-11.807 46.654-28.906 63.594c-19.023 18.846-45.374 32.4-75.217 40.717V94.844a372 372 0 0 0 16.906-5.25m-35.595 10v312.53c-8.21 1.63-16.606 2.878-25.125 3.782V104.094a295 295 0 0 0 25.125-4.5m-112.75.78a231 231 0 0 0 25.344 4.44v311.342c-8.59-.84-17.057-2.05-25.345-3.625V100.376zm68.938 5.564v311.375c-4.54.198-9.088.312-13.657.312c-3.76 0-7.506-.053-11.25-.188V106.28c8.293.314 16.614.18 24.906-.343z"/>', 512),   // the floater's button
    xylophone: svg('<rect x="2.5" y="4.5" width="2.8" height="15" rx="1"/><rect x="6.6" y="6" width="2.8" height="12" rx="1"/><rect x="10.7" y="7.5" width="2.8" height="9" rx="1"/><path d="M21.6 20.2 18.4 9.6"/><circle cx="18" cy="8.2" r="1.5"/>'),
    piano: svg('<rect x="2.5" y="5.5" width="19" height="13" rx="1.5"/><path d="M7.25 12v6.5M12 12v6.5M16.75 12v6.5"/><g fill="currentColor" stroke="none"><rect x="6.15" y="5.5" width="2.2" height="6.5" rx=".4"/><rect x="10.9" y="5.5" width="2.2" height="6.5" rx=".4"/><rect x="15.65" y="5.5" width="2.2" height="6.5" rx=".4"/></g>'),
    violin: svg('<path d="M12 7.6c2.4 0 3.6 1 3.6 2.6 0 1.2-1 1.7-1 2.8 0 1 1.8 1.6 1.8 4.2s-2 4-4.4 4-4.4-1.4-4.4-4 1.8-3.2 1.8-4.2c0-1.1-1-1.6-1-2.8 0-1.6 1.2-2.6 3.6-2.6z"/><path d="M12 7.6V3.4"/><circle cx="12" cy="2.4" r="1"/><path d="M10.3 13.4c-.35 1 .35 1.9 0 2.9M13.7 13.4c.35 1-.35 1.9 0 2.9M10.7 17.6h2.6"/>'),
    musicbox: svg('<rect x="2.5" y="11" width="16" height="9.5" rx="1.2"/><path d="M2.5 14h16M18.5 15.75h2.2M20.7 13.9v3.7"/><path d="M9.6 7.8V3.4l4.4-1.2v4.4"/><circle cx="8.5" cy="7.8" r="1.15"/><circle cx="12.9" cy="6.6" r="1.15"/>'),
    glass: svg('<path d="M8 3h8c0 4.6-1.3 8.4-4 8.4S8 7.6 8 3z"/><path d="M12 11.4v8.2M8.7 20.6h6.6"/><path d="M18.3 4.6c.9.8.9 2.2 0 3M5.7 4.6c-.9.8-.9 2.2 0 3"/>'),
    push: svg('<circle cx="12" cy="8.6" r="4.4" stroke-dasharray="1.5 2"/><circle cx="12" cy="8.6" r=".9" fill="currentColor" stroke="none"/><path d="M2.5 16c4 0 6 3.6 9.5 3.6S17.5 16 21.5 16"/>'),
    pluck: svg('<path d="M2.5 9h19" stroke-dasharray="1.5 2" opacity=".55"/><path d="M2.5 9 12 16.2 21.5 9"/><circle cx="12" cy="18.6" r="1.7"/>'),
    minor: svg('<path d="M15.2 14.1A6.3 6.3 0 0 1 7.9 5.3a6.3 6.3 0 1 0 7.3 8.8z"/>', 20),
    major: svg('<circle cx="10" cy="10" r="3.1"/><path d="M10 2.6v1.8M10 15.6v1.8M2.6 10h1.8M15.6 10h1.8M4.8 4.8l1.3 1.3M13.9 13.9l1.3 1.3M4.8 15.2l1.3-1.3M13.9 6.1l1.3-1.3"/>', 20),
    pentatonic: svg('<g fill="currentColor" stroke="none"><circle cx="3.5" cy="15" r="1.3"/><circle cx="6.75" cy="12.5" r="1.3"/><circle cx="10" cy="10" r="1.3"/><circle cx="13.25" cy="7.5" r="1.3"/><circle cx="16.5" cy="5" r="1.3"/></g>', 20),
    free: svg('<path d="M2.5 10c1.9-4 3.1-4 5 0s3.1 4 5 0 3.1-4 5 0"/>', 20),
    strum: svg('<path d="M3 5.5h14M3 10c2.3-2.4 4.7 2.4 7 0s4.7-2.4 7 0M3 14.5h14"/>', 20),
    touch: svg('<circle cx="10" cy="6.6" r="3.4" stroke-dasharray="1.3 1.7"/><path d="M2.5 12.5c3 0 4.5 3 7.5 3s4.5-3 7.5-3"/>', 20),
    strings: svg('<path d="M2.5 5.5h15M2.5 10c2.5-3 5 3 7.5 0s5-3 7.5 0M2.5 14.5h15"/>', 20),
    sound: svg('<path d="M3.5 7.75h2.9L10 4.6v10.8l-3.6-3.15H3.5z"/><path d="M12.9 7.4a3.7 3.7 0 0 1 0 5.2M15.1 5.2a6.8 6.8 0 0 1 0 9.6"/>', 20),
    advanced: svg('<path d="M4 5.5h12M4 10h12M4 14.5h12"/><circle cx="7" cy="5.5" r="1.6" fill="#fff"/><circle cx="13" cy="10" r="1.6" fill="#fff"/><circle cx="9" cy="14.5" r="1.6" fill="#fff"/>', 20),
    speaker: svg('<path class="snd__body" d="M3.5 7.75h2.9L10 4.6v10.8l-3.6-3.15H3.5z"/><path class="snd__wave" d="M12.9 7.4a3.7 3.7 0 0 1 0 5.2"/><path class="snd__wave" d="M15.1 5.2a6.8 6.8 0 0 1 0 9.6"/><path class="snd__x" d="M13 8.2l3.6 3.6m0-3.6L13 11.8"/>', 20),
    close: svg('<path d="M1.5 1.5l7 7m0-7l-7 7"/>', 10),
  };

  // ---------- what can be changed ----------
  // tiles: { k, tiles: [[value, name, note?]], small?, cols? } · slider: { k, label, min, max, step, ends, log?, show?, mode? } · { k, label, bool: true }
  const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const note = (v) => NOTES[v % 12] + (Math.floor(v / 12) - 1);
  const TABS = [
    // a group's third entry: shown only with a cursor ('cursor') or only where scrolling plays the lines ('scroll')
    { id: 'touch', name: 'Touch', groups: [
      ['When the page scrolls', [
        { k: 'scrollStrength', label: 'Strength', min: 0.2, max: 2.5, step: 0.05, ends: ['Gentle', 'Strong'] },
      ], 'scroll'],
      ['How your cursor meets the strings', [
        { k: 'mode', tiles: [['push', 'Brush', 'A soft field pushes the lines'], ['pluck', 'Pluck', 'Catch a line and let it slip']] },
        { k: 'field', label: 'Brush size', min: 20, max: 160, step: 1, ends: ['Small', 'Large'], mode: 'push' },
        { k: 'strength', label: 'Strength', min: 0.5, max: 10, step: 0.1, ends: ['Gentle', 'Strong'], mode: 'push' },
        { k: 'depth', label: 'Pull', min: 0.1, max: 2, step: 0.05, ends: ['Light', 'Deep'], mode: 'pluck' },
      ], 'cursor'],
    ] },
    { id: 'strings', name: 'Strings', groups: [
      ['How they move', [
        { k: 'tension', label: 'Tension', min: 0.1, max: 2.5, step: 0.01, log: true, ends: ['Loose', 'Tight'] },
        { k: 'damping', label: 'Sustain', min: 0.82, max: 0.995, step: 0.001, ends: ['Settles fast', 'Keeps moving'] },
        { k: 'coupling', label: 'Linked lines', min: 0, max: 0.8, step: 0.01, ends: ['Apart', 'Together'] },
        { k: 'tilt', label: 'Letter tilt', min: 0, max: 1.5, step: 0.01, ends: ['Upright', 'Leaning'] },
      ]],
    ] },
    { id: 'sound', name: 'Sound', groups: [
      ['Instrument', [
        { k: 'tone', preview: true, cols: 3, tiles: [['harp', 'Harp', 'Soft and round'], ['xylophone', 'Xylophone', 'Bright, wooden'], ['piano', 'Piano', 'Rich and clear'],
          ['violin', 'Violin', 'Bowed, singing'], ['musicbox', 'Music box', 'Small, sparkling'], ['glass', 'Glass', 'Crystal, floating']] },
      ]],
      ['Scale', [
        { k: 'scale', preview: true, small: true, tiles: [['minor', 'Minor'], ['major', 'Major'], ['pentatonic', 'Pentatonic'], ['free', 'Free']] },
        { k: 'root', label: 'Pitch', min: 40, max: 66, step: 1, ends: ['Low', 'High'], show: note, preview: true },
        { k: 'ring', label: 'Note length', min: 0.3, max: 3, step: 0.05, ends: ['Short', 'Long'], preview: true },
        { k: 'volume', label: 'Volume', min: 0, max: 1, step: 0.01, ends: ['Quiet', 'Loud'], show: (v) => Math.round(v * 100) + '%' },
      ]],
    ] },
  ];
  if (TUNE) TABS.push({ id: 'advanced', name: 'More', groups: [
    ['Physics', [
      { k: 'softening', label: 'Softening', min: 0, max: 1, step: 0.01, ends: ['Kinks', 'One curve'] },
      { k: 'maxSwing', label: 'Max swing (line heights)', min: 0.2, max: 4, step: 0.05, ends: ['0.2', '4'] },
      { k: 'finger', label: 'Fingertip (pluck, px)', min: 1, max: 60, step: 1, ends: ['1', '60'] },
      { k: 'spread', label: 'Pitch spread', min: 0, max: 1.5, step: 0.01, ends: ['One note', 'Real string'] },
    ]],
    ['Scrolling plays the lines', [
      { k: 'scroll', small: true, tiles: [['touch', 'Touch screens'], ['always', 'Always'], ['off', 'Off']] },
      { k: 'pickAt', label: 'Pick, from the top of the screen', min: 0.2, max: 0.9, step: 0.01, ends: ['High', 'Low'] },
    ]],
    ['Sound switch', [
      { k: 'autoSound', label: 'First click anywhere turns the sound on', bool: true },
      { k: 'switch', small: true, tiles: [['neck', 'Neck'], ['crown', 'Crown'], ['cursor', 'Cursor'], ['hem', 'Hem']] },
    ]],
  ] });

  // ---------- markup ----------
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const root = el('aside', 'tune glass');
  root.setAttribute('aria-label', 'String settings');
  root.innerHTML = `
    <div class="tune__panel" id="tune-panel" inert>
      <div class="tune__clip">
        <div class="tune__body">
          <div class="tune__head">
            <h2 class="tune__title">Play the strings</h2>
            <button class="tune__sound" type="button" data-sound-toggle aria-pressed="false">${I.speaker}<span>Sound off</span></button>
          </div>
          <p class="tune__lede"><span data-what>Every line of text beside her is a string, tied at the cut and at her outline.</span> <span data-how></span></p>
          ${MIDS.length > 1 ? '<section class="tune__sec tune__look"><h3 id="tune-look">Drawn as</h3><div class="tiles tiles--sm" role="radiogroup" aria-labelledby="tune-look"></div></section>' : ''}
          <div class="tune__tabs" role="tablist" aria-label="Settings"></div>
          <div class="tune__panes"></div>
          <div class="tune__actions">
            <button class="tune__btn tune__btn--primary" type="button" data-a="strum">${I.strum}<span>Strum</span></button>
            <button class="tune__btn" type="button" data-a="reset">Reset</button>
            ${TUNE ? '<button class="tune__btn" type="button" data-a="copy">Copy settings</button>' : ''}
            <span class="tune__status" aria-live="polite"></span>
          </div>
          ${TUNE ? '<textarea class="tune__json" readonly hidden></textarea>' : ''}
        </div>
      </div>
    </div>
    <button class="tune__bar" type="button" aria-expanded="false" aria-controls="tune-panel">
      <span class="tune__icon">${I.lyre.replace('<svg', '<svg class="tune__lyre"')}<span class="tune__x">${I.close}</span></span>
      <span class="tune__label">String settings</span>
    </button>`;
  document.body.appendChild(root);

  const bar = root.querySelector('.tune__bar');
  const panel = root.querySelector('.tune__panel');
  const tabsEl = root.querySelector('.tune__tabs');
  const panes = root.querySelector('.tune__panes');
  const status = root.querySelector('.tune__status');
  const soundBtn = root.querySelector('[data-sound-toggle]');
  let sayTimer = 0;
  const say = (t) => { status.textContent = t; clearTimeout(sayTimer); sayTimer = setTimeout(() => { status.textContent = ''; }, 2600); };
  const rows = [];   // { row, sync() }

  // ---------- controls ----------
  const pos = (c, v) => c.log ? Math.log(v / c.min) / Math.log(c.max / c.min) : (v - c.min) / (c.max - c.min);
  const val = (c, t) => {
    const v = c.log ? c.min * Math.pow(c.max / c.min, t) : c.min + t * (c.max - c.min);
    const d = String(c.step).split('.')[1]?.length || 0;
    return +(Math.round(v / c.step) * c.step).toFixed(d);
  };
  let previewTimer = 0;
  /** a short run of notes, so a change to the sound is heard at once */
  function preview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => {
      if (!P.sound || !SND()) return;
      SND().unlock().then((ok) => {
        const n = api.strings.length;
        if (!ok || !n) return;
        [0.22, 0.34, 0.46, 0.58, 0.7].forEach((f, k) => setTimeout(() => api.pluck(Math.round((n - 1) * f), 0.55, 0.3), k * 120));
      });
    }, 140);
  }

  function tiles(c) {
    const wrap = el('div', 'tiles' + (c.small ? ' tiles--sm' : ''));
    wrap.setAttribute('role', 'radiogroup');
    wrap.style.setProperty('--n', c.cols || c.tiles.length);
    const btns = c.tiles.map(([v, name, sub]) => {
      const b = el('button', 'tile', (I[v] || '') + `<span class="tile__text"><span class="tile__name">${name}</span>${sub ? `<span class="tile__note">${sub}</span>` : ''}</span>`);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.dataset.v = v;
      b.addEventListener('click', () => { set(c.k, v); if (c.preview) preview(); });
      wrap.appendChild(b);
      return b;
    });
    // arrow keys move the choice, as in any radio group
    wrap.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const i = (btns.findIndex((b) => b.dataset.v === String(P[c.k])) + d + btns.length) % btns.length;
      btns[i].click(); btns[i].focus();
    });
    const sync = () => btns.forEach((b) => {
      const on = b.dataset.v === String(P[c.k]);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    return { row: wrap, sync };
  }

  function slider(c) {
    const id = 'tune-' + c.k;
    const row = el('div', 'tr');
    row.innerHTML = `<div class="tr__top"><label for="${id}">${c.label}</label><output for="${id}"></output></div>
      <input id="${id}" type="range" min="0" max="1000" step="1">
      <div class="tr__ends" aria-hidden="true"><span>${c.ends[0]}</span><span>${c.ends[1]}</span></div>`;
    const inp = row.querySelector('input'), out = row.querySelector('output');
    const show = () => {
      const t = Math.max(0, Math.min(1, pos(c, P[c.k])));
      inp.style.setProperty('--p', (t * 100).toFixed(1) + '%');
      out.textContent = c.show ? c.show(P[c.k]) : TUNE ? String(P[c.k]) : '';
      inp.setAttribute('aria-valuetext', c.show ? c.show(P[c.k]) : `${Math.round(t * 100)}%, from ${c.ends[0].toLowerCase()} to ${c.ends[1].toLowerCase()}`);
    };
    const sync = () => { inp.value = Math.round(pos(c, P[c.k]) * 1000); show(); };
    inp.addEventListener('input', () => { set(c.k, val(c, inp.value / 1000), true); show(); });
    if (c.preview) inp.addEventListener('change', preview);
    return { row, sync };
  }

  function bool(c) {
    const row = el('label', 'tune__check', `<input type="checkbox"><span>${c.label}</span>`);
    const inp = row.querySelector('input');
    inp.addEventListener('change', () => set(c.k, inp.checked));
    return { row, sync: () => { inp.checked = !!P[c.k]; } };
  }

  TABS.forEach((tab, i) => {
    const t = el('button', 'tune__tab', I[tab.id] + `<span>${tab.name}</span>`);
    t.type = 'button';
    t.id = 'tune-tab-' + tab.id;
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-controls', 'tune-pane-' + tab.id);
    tabsEl.appendChild(t);
    const pane = el('div', 'tune__pane');
    pane.id = 'tune-pane-' + tab.id;
    pane.setAttribute('role', 'tabpanel');
    pane.setAttribute('aria-labelledby', t.id);
    tab.groups.forEach(([title, controls, when]) => {
      const sec = el('section', 'tune__sec', `<h3>${title}</h3>`);
      if (when) sec.dataset.when = when;
      controls.forEach((c) => {
        const r = c.tiles ? tiles(c) : c.bool ? bool(c) : slider(c);
        if (c.mode) r.row.dataset.mode = c.mode;
        r.k = c.k;
        rows.push(r);
        sec.appendChild(r.row);
      });
      pane.appendChild(sec);
    });
    panes.appendChild(pane);
    t.addEventListener('click', () => select(i, true));
  });
  tabsEl.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    const ts = [...tabsEl.children], i = (ts.indexOf(document.activeElement) + d + ts.length) % ts.length;
    select(i, true); ts[i].focus();
  });
  let easeEnd = 0;
  function select(i, ease) {
    const from = panes.offsetHeight;
    [...tabsEl.children].forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; });
    [...panes.children].forEach((p, j) => { p.hidden = i !== j; });
    // ease the panel to the new tab's height; it grows upward, as it is pinned at the bottom
    if (!ease || !root.classList.contains('is-open')) return;
    panes.style.height = '';
    const to = panes.offsetHeight;
    if (Math.abs(to - from) < 2) return;
    clearTimeout(easeEnd);
    panes.style.overflow = 'hidden';
    panes.style.height = from + 'px';
    void panes.offsetHeight;
    panes.style.height = to + 'px';
    easeEnd = setTimeout(done, 900);
  }
  function done() { clearTimeout(easeEnd); panes.style.height = ''; panes.style.overflow = ''; }
  panes.addEventListener('transitionend', (e) => { if (e.target === panes && e.propertyName === 'height') done(); });
  select(0);

  const how = root.querySelector('[data-how]');
  function syncAll() {
    rows.forEach((r) => r.sync());
    rows.forEach((r) => { if (r.row.dataset.mode) r.row.hidden = r.row.dataset.mode !== P.mode; });
    // letter tilt is for the text; the drawn motifs (motifs.html) have no letters to tilt
    rows.forEach((r) => { if (r.k === 'tilt') r.row.hidden = api.textual === false; });
    // a touch screen has no cursor: there, scrolling plays the lines, and the cursor's settings are put away
    const scroll = api.scrolling, cursor = window.matchMedia('(hover: hover)').matches;
    panes.querySelectorAll('[data-when]').forEach((sec) => { sec.hidden = sec.dataset.when === 'scroll' ? !scroll : !cursor; });
    how.textContent = cursor && scroll ? 'Run your cursor across them, scroll past them, or click one.'
      : cursor ? 'Run your cursor across them, or tap one.' : 'Scroll past them and they play, or tap one.';
  }
  function save() {
    if (!TUNE) return;   // a visitor's changes last until the page reloads
    const diff = {};
    // a motif's own settings (shimmer's brush) aren't saved: what is kept is the text's
    const vals = Object.assign({}, P, api.textValues || {});
    Object.keys(START).forEach((k) => { if (vals[k] !== START[k]) diff[k] = vals[k]; });
    try { localStorage.setItem(KEY, JSON.stringify(diff)); } catch (e) { /* ignore */ }
  }
  function set(k, v, quiet) {
    if (P[k] === v) return;
    P[k] = v;
    api.changed(k);
    save();
    if (!quiet) syncAll();
  }
  syncAll();
  // ---------- drawn as: the text, silk or shimmer ----------
  const what = root.querySelector('[data-what]');
  const look = root.querySelector('.tune__look .tiles');
  let lookBtns = [];
  if (look) {
    look.style.setProperty('--n', MIDS.length);
    lookBtns = MIDS.map((id) => {
      const m = MOT.list[id];
      const b = el('button', 'tile', `<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">${m.icon}</svg><span class="tile__text"><span class="tile__name">${m.name}</span></span>`);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.dataset.v = id;
      b.addEventListener('click', () => { if (window.__motifs) window.__motifs.choose(id); syncLook(); });
      look.appendChild(b);
      return b;
    });
    look.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const i = (MIDS.indexOf(stage.getAttribute('data-motif')) + d + MIDS.length) % MIDS.length;
      lookBtns[i].click(); lookBtns[i].focus();
    });
  }
  function syncLook() {
    const cur = stage.getAttribute('data-motif') || MIDS[0];
    lookBtns.forEach((b) => { const on = b.dataset.v === cur; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  }
  syncLook();
  // the lede says what the strings are drawn as
  stage.addEventListener('strings:motif', (e) => {
    const m = e.detail.motif;
    what.textContent = (m && m.lede) || 'Every line of text beside her is a string, tied at the cut and at her outline.';
    syncLook();
    syncAll();
  });

  // ---------- sound (mirrors the switch beside her neck) ----------
  function soundLabel(on) {
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.querySelector('span').textContent = on ? 'Sound on' : 'Sound off';
  }
  soundLabel(api.audible);
  stage.addEventListener('strings:sound', (e) => soundLabel(e.detail.on));
  if (!SND() || !SND().supported) soundBtn.hidden = true;
  soundBtn.addEventListener('click', () => api.setSound(!api.audible));

  // ---------- open and close ----------
  // closed: the lyre alone; hover: it widens to say "String settings"; click: the panel opens
  const fit = () => {
    const label = root.querySelector('.tune__label');
    root.style.setProperty('--wp', Math.ceil(label.getBoundingClientRect().width + 44) + 'px');
  };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(fit);
  window.addEventListener('resize', fit);

  function open(on) {
    if (on === root.classList.contains('is-open')) return;
    root.classList.toggle('is-open', on);
    bar.setAttribute('aria-expanded', String(on));
    panel.inert = !on;
    const de = document.documentElement;   // narrow screens show one open floater at a time
    if (on) de.dataset.floater = 'tune'; else if (de.dataset.floater === 'tune') delete de.dataset.floater;
  }
  bar.addEventListener('click', () => open(!root.classList.contains('is-open')));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !root.classList.contains('is-open')) return;
    const inside = root.contains(document.activeElement);
    open(false);
    if (inside) bar.focus();
  });
  // the panel stays open while the strings are played; its own clicks don't pluck the strings behind it
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  // the credits, opened on a narrow screen, put this one away
  const narrow = window.matchMedia('(max-width: 859px)');
  new MutationObserver(() => { if (narrow.matches && document.documentElement.dataset.floater === 'credit') open(false); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-floater'] });

  // ---------- buttons ----------
  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]');
    if (!a) return;
    const act = a.dataset.a;
    if (act === 'strum') {
      if (SND() && P.sound) SND().unlock();
      api.strum();
    } else if (act === 'reset') {
      const start = api.startFor ? api.startFor() : START;   // a motif may start some settings elsewhere
      Object.keys(DEFAULTS).forEach((k) => {
        if (k === 'sound' || P[k] === start[k]) return;
        P[k] = start[k]; api.changed(k);
      });
      save(); syncAll();
      say('Back to the original settings.');
    } else if (act === 'copy') {
      // DEFAULTS holds the text's values; a motif's own (shimmer's brush) live in split-motifs.js
      const out = Object.assign(Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, P[k]])), api.textValues || {});
      // on a touch screen the volume slider sets the touch volume; the desktop one stays as it was
      if (api.touch) Object.assign(out, { volume: DEFAULTS.volume, touchVolume: P.volume });
      const json = JSON.stringify(out, null, 2);
      const ta = root.querySelector('.tune__json');
      const show = () => { ta.hidden = false; ta.value = json; ta.select(); say('Copy the text above.'); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(json).then(() => say('Copied. Paste over DEFAULTS.'), show);
      else show();
    }
  });

  window.__tune = { open, root };
})();
