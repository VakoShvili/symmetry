/* String settings: a glass floater at the bottom right, beside the credits.
   Closed, it is a round button with a lyre. On hover it widens to say "String settings"; a click opens
   the panel, a small playground for visitors: how the strings feel, and how they sound.

   Visitors' changes last until the page reloads. Two tabs: "Basic" (a short list) and "All settings" (every
   control, grouped by theme, and "Copy settings", which gives JSON to paste over DEFAULTS in
   assets/js/split-strings.js). index.html?tune also keeps the changes in this browser. */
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
    musicbox: svg('<rect x="2.5" y="11" width="16" height="9.5" rx="1.2"/><path d="M2.5 14h16M18.5 15.75h2.2M20.7 13.9v3.7"/><path d="M9.6 7.8V3.4l4.4-1.2v4.4"/><circle cx="8.5" cy="7.8" r="1.15"/><circle cx="12.9" cy="6.6" r="1.15"/>'),
    push: svg('<circle cx="12" cy="8.6" r="4.4" stroke-dasharray="1.5 2"/><circle cx="12" cy="8.6" r=".9" fill="currentColor" stroke="none"/><path d="M2.5 16c4 0 6 3.6 9.5 3.6S17.5 16 21.5 16"/>'),
    pluck: svg('<path d="M2.5 9h19" stroke-dasharray="1.5 2" opacity=".55"/><path d="M2.5 9 12 16.2 21.5 9"/><circle cx="12" cy="18.6" r="1.7"/>'),
    minor: svg('<path d="M15.2 14.1A6.3 6.3 0 0 1 7.9 5.3a6.3 6.3 0 1 0 7.3 8.8z"/>', 20),
    major: svg('<circle cx="10" cy="10" r="3.1"/><path d="M10 2.6v1.8M10 15.6v1.8M2.6 10h1.8M15.6 10h1.8M4.8 4.8l1.3 1.3M13.9 13.9l1.3 1.3M4.8 15.2l1.3-1.3M13.9 6.1l1.3-1.3"/>', 20),
    pentatonic: svg('<g fill="currentColor" stroke="none"><circle cx="3.5" cy="15" r="1.3"/><circle cx="6.75" cy="12.5" r="1.3"/><circle cx="10" cy="10" r="1.3"/><circle cx="13.25" cy="7.5" r="1.3"/><circle cx="16.5" cy="5" r="1.3"/></g>', 20),
    free: svg('<path d="M2.5 10c1.9-4 3.1-4 5 0s3.1 4 5 0 3.1-4 5 0"/>', 20),
    strum: svg('<path d="M3 5.5h14M3 10c2.3-2.4 4.7 2.4 7 0s4.7-2.4 7 0M3 14.5h14"/>', 20),
    // when the motif changes (split-change.js): each its own way (a line scattering into dust), revolve (a band round her);
    // Shimmer's way out: a breeze, a puff of pixie dust; how the headline and intro change, and when (motif-switcher.js)
    materials: svg('<path d="M3 15.5h6.5"/><circle cx="12" cy="15" r="0.8" fill="currentColor" stroke="none"/><circle cx="14.6" cy="12.6" r="0.7" fill="currentColor" stroke="none"/><circle cx="16.2" cy="9.4" r="0.6" fill="currentColor" stroke="none"/><circle cx="17.6" cy="6" r="0.5" fill="currentColor" stroke="none"/><circle cx="13.2" cy="9" r="0.5" fill="currentColor" stroke="none"/>', 20),
    revolve: svg('<ellipse cx="10" cy="10" rx="7" ry="3"/><path d="M10 3v14" opacity=".5"/><path d="M14.2 12.3l2.2-.5-.4 2.2"/>', 20),
    breeze: svg('<path d="M3 15c3.5-1 6.5-3 9-6" opacity=".5"/><circle cx="12.6" cy="8.6" r="0.7" fill="currentColor" stroke="none"/><circle cx="14.6" cy="6.8" r="0.6" fill="currentColor" stroke="none"/><circle cx="16.4" cy="5" r="0.5" fill="currentColor" stroke="none"/><circle cx="15.6" cy="8.8" r="0.5" fill="currentColor" stroke="none"/>', 20),
    pixie: svg('<path d="M3 15.5c2.2-.4 3.6-1.6 4.6-3.2"/><circle cx="10" cy="10.5" r="0.8" fill="currentColor" stroke="none"/><circle cx="12.6" cy="8.4" r="0.6" fill="currentColor" stroke="none"/><circle cx="11.6" cy="12.6" r="0.5" fill="currentColor" stroke="none"/><circle cx="14.6" cy="10.6" r="0.55" fill="currentColor" stroke="none"/><circle cx="15.6" cy="6.6" r="0.7" fill="currentColor" stroke="none"/><circle cx="17.2" cy="9" r="0.45" fill="currentColor" stroke="none"/>', 20),
    wipe: svg('<path d="M11 5.5h6M11 10h6M11 14.5h3"/><path d="M3 5.5h6M3 10h6M3 14.5h6" opacity=".35" stroke-dasharray="1 2"/>', 20),
    hard: svg('<path d="M11 5.5h6M11 10h6M11 14.5h3"/><path d="M9 3v14"/>', 20),
    fade: svg('<path d="M3 5.5h14M3 10h14M3 14.5h9" opacity=".4"/>', 20),
    focus: svg('<path d="M3 5.5h14M3 10h14M3 14.5h9" stroke-width="3.2" opacity=".18"/><path d="M3 5.5h14M3 10h14M3 14.5h9" opacity=".6"/>', 20),
    rise: svg('<path d="M3 8h8.5M3 12.5h8.5"/><path d="M15.5 16V4.5M13 7l2.5-2.5L18 7"/>', 20),
    after: svg('<circle cx="5.2" cy="10" r="2.4"/><path d="M9.2 10h2.4"/><path d="M14 6.5h3.5M14 10h3.5M14 13.5h2.5"/>', 20),
    with: svg('<path d="M3 7h13M3 13h13"/><path d="M14 4.6 16.4 7 14 9.4M14 10.6l2.4 2.4-2.4 2.4"/>', 20),
    now: svg('<path d="M11.2 2.5 5 11h4.6L8.4 17.5 15 8.8h-4.6z"/>', 20),
    speaker: svg('<path class="snd__body" d="M3.5 7.75h2.9L10 4.6v10.8l-3.6-3.15H3.5z"/><path class="snd__wave" d="M12.9 7.4a3.7 3.7 0 0 1 0 5.2"/><path class="snd__wave" d="M15.1 5.2a6.8 6.8 0 0 1 0 9.6"/><path class="snd__x" d="M13 8.2l3.6 3.6m0-3.6L13 11.8"/>', 20),
    close: svg('<path d="M1.5 1.5l7 7m0-7l-7 7"/>', 10),
  };

  // ---------- what can be changed ----------
  // tiles: { k, tiles: [[value, name, note?]], small? } · slider: { k, label, min, max, step, ends, log?, show?, mode? } · { k, label, bool: true }
  const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const note = (v) => NOTES[v % 12] + (Math.floor(v / 12) - 1);
  // Two views of one list: "Basic" shows only the controls marked basic; "All settings" shows every control, grouped by theme.
  // A group's third entry shows it only with a cursor ('cursor'); a control's `when` does the same for one control
  // ('scroll': only where scrolling plays the lines), and `mode` shows it only for Brush ('push') or Pluck ('pluck').
  const GROUPS = [
    // how one motif gives way to another (split-change.js): two ways, for the client to compare
    ['When the motif changes', [
      { k: 'change', basic: true, small: true, tiles: [['materials', 'Its own way'], ['revolve', 'Revolve']] },
      { k: 'shimmerChange', basic: true, small: true, label: 'Shimmer leaves as', tiles: [['breeze', 'Breeze'], ['pixie', 'Pixie dust']] },
      { k: 'words', basic: true, small: true, cols: 3, label: 'The headline and intro change by',
        tiles: [['wipe', 'Wipe'], ['hard', 'Hard wipe'], ['fade', 'Fade'], ['focus', 'Soft focus'], ['rise', 'Rise']] },
      { k: 'wordsWhen', basic: true, small: true, label: 'They change', tiles: [['after', 'After the motif'], ['with', 'With the sweep'], ['now', 'At once']] },
    ]],
    ['How your cursor meets the strings', [
      { k: 'mode', basic: true, tiles: [['push', 'Brush', 'A soft field pushes the lines'], ['pluck', 'Pluck', 'Catch a line and let it slip']] },
      { k: 'field', label: 'Brush size', min: 20, max: 160, step: 1, ends: ['Small', 'Large'], mode: 'push' },
      { k: 'strength', label: 'Strength', min: 0.5, max: 10, step: 0.1, ends: ['Gentle', 'Strong'], mode: 'push' },
      { k: 'depth', basic: true, label: 'Pull', min: 0.1, max: 2, step: 0.05, ends: ['Light', 'Deep'], mode: 'pluck' },
      { k: 'finger', label: 'Fingertip', min: 1, max: 60, step: 1, ends: ['Fine', 'Broad'], mode: 'pluck' },
    ], 'cursor'],
    ['When the page scrolls', [
      { k: 'scroll', label: 'Scrolling plays the lines', small: true, tiles: [['touch', 'Touch screens'], ['always', 'Always'], ['off', 'Off']] },
      { k: 'scrollStrength', basic: true, when: 'scroll', label: 'Strength', min: 0.2, max: 2.5, step: 0.05, ends: ['Gentle', 'Strong'] },
      { k: 'pickAt', when: 'scroll', label: 'Where the lines are picked', min: 0.2, max: 0.9, step: 0.01, ends: ['High', 'Low'] },
    ]],
    ['How they move', [
      { k: 'tension', label: 'Tension', min: 0.1, max: 2.5, step: 0.01, log: true, ends: ['Loose', 'Tight'] },
      { k: 'damping', label: 'Sustain', min: 0.82, max: 0.995, step: 0.001, ends: ['Settles fast', 'Keeps moving'] },
      { k: 'coupling', label: 'Linked lines', min: 0, max: 0.8, step: 0.01, ends: ['Apart', 'Together'] },
      { k: 'tilt', label: 'Letter tilt', min: 0, max: 1.5, step: 0.01, ends: ['Upright', 'Leaning'] },
      { k: 'softening', label: 'Softening', min: 0, max: 1, step: 0.01, ends: ['Kinks', 'One curve'] },
      { k: 'maxSwing', label: 'Max swing', min: 0.2, max: 4, step: 0.05, ends: ['Small', 'Wide'] },
    ]],
    ['Instrument', [
      { k: 'tone', basic: true, preview: true, tiles: [['harp', 'Harp', 'Soft and round'], ['musicbox', 'Music box', 'Small, sparkling'], ['xylophone', 'Xylophone', 'Bright, wooden']] },
      { k: 'ring', label: 'Note length', min: 0.3, max: 3, step: 0.05, ends: ['Short', 'Long'], preview: true },
      { k: 'volume', label: 'Volume', min: 0, max: 1, step: 0.01, ends: ['Quiet', 'Loud'], show: (v) => Math.round(v * 100) + '%' },
    ]],
    ['Scale', [
      { k: 'scale', basic: true, preview: true, small: true, tiles: [['minor', 'Minor'], ['major', 'Major'], ['pentatonic', 'Pentatonic'], ['free', 'Free']] },
      { k: 'root', basic: true, label: 'Pitch', min: 40, max: 66, step: 1, ends: ['Low', 'High'], show: note, preview: true },
      { k: 'spread', label: 'Pitch spread', min: 0, max: 1.5, step: 0.01, ends: ['One note', 'Real string'], preview: true },
    ]],
    ['Sound switch', [
      { k: 'switch', label: 'Look', small: true, tiles: [['neck', 'Neck'], ['crown', 'Crown'], ['cursor', 'Cursor'], ['hem', 'Hem']] },
      { k: 'autoSound', label: 'First click anywhere turns the sound on', bool: true },
    ]],
  ];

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
          ${MIDS.length > 1 ? '<section class="tune__sec tune__look"><h3 id="tune-look">Drawn as</h3><div class="tiles tiles--sm" role="radiogroup" aria-labelledby="tune-look"></div></section>' : ''}
          <div class="tune__tabs" role="tablist" aria-label="Settings">
            <button class="tune__tab" type="button" role="tab" data-view="basic" aria-controls="tune-groups">Basic</button>
            <button class="tune__tab" type="button" role="tab" data-view="all" aria-controls="tune-groups">All settings</button>
          </div>
          <div class="tune__groups" id="tune-groups" role="tabpanel"></div>
          <div class="tune__actions">
            <button class="tune__btn tune__btn--primary" type="button" data-a="strum">${I.strum}<span>Strum</span></button>
            <button class="tune__btn" type="button" data-a="reset">Reset</button>
            <button class="tune__btn" type="button" data-a="copy" data-all aria-label="Copy settings">Copy<span class="tune__more"> settings</span></button>
            <span class="tune__status" aria-live="polite"></span>
          </div>
          <textarea class="tune__json" readonly hidden></textarea>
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
  const groups = root.querySelector('.tune__groups');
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

  GROUPS.forEach(([title, controls, when]) => {
    const sec = el('section', 'tune__sec', `<h3>${title}</h3>`);
    if (when) sec.dataset.when = when;
    controls.forEach((c) => {
      let r = c.tiles ? tiles(c) : c.bool ? bool(c) : slider(c);
      if (c.tiles && c.label) {   // a set of tiles with its own small label, inside a larger group
        const box = el('div', 'tune__set', `<div class="tr__top"><span>${c.label}</span></div>`);
        box.appendChild(r.row);
        r = { row: box, sync: r.sync };
      }
      Object.assign(r, { k: c.k, c });
      rows.push(r);
      sec.appendChild(r.row);
    });
    groups.appendChild(sec);
  });

  // ---------- Basic / All settings ----------
  const tabBtns = [...root.querySelectorAll('.tune__tab')];
  let view = 'basic';
  let easeEnd = 0;
  function showView(v, ease) {
    const from = groups.offsetHeight;
    view = v;
    tabBtns.forEach((t) => { const on = t.dataset.view === v; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    root.querySelectorAll('[data-all]').forEach((e) => { e.hidden = v !== 'all'; });
    if (v !== 'all') root.querySelector('.tune__json').hidden = true;
    syncAll();
    // ease to the new height; the panel grows upward, as it is pinned at the bottom
    if (!ease || !root.classList.contains('is-open')) return;
    groups.style.height = '';
    const to = groups.offsetHeight;
    if (Math.abs(to - from) < 2) return;
    clearTimeout(easeEnd);
    groups.style.overflow = 'hidden';
    groups.style.height = from + 'px';
    void groups.offsetHeight;
    groups.style.height = to + 'px';
    easeEnd = setTimeout(eased, 900);
  }
  function eased() { clearTimeout(easeEnd); groups.style.height = ''; groups.style.overflow = ''; }
  groups.addEventListener('transitionend', (e) => { if (e.target === groups && e.propertyName === 'height') eased(); });
  tabBtns.forEach((t) => t.addEventListener('click', () => showView(t.dataset.view, true)));
  root.querySelector('.tune__tabs').addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    const i = (tabBtns.findIndex((t) => t.dataset.view === view) + d + tabBtns.length) % tabBtns.length;
    tabBtns[i].click(); tabBtns[i].focus();
  });

  function syncAll() {
    // a touch screen has no cursor: there, scrolling plays the lines, and the cursor's settings are put away
    const scroll = api.scrolling, cursor = window.matchMedia('(hover: hover)').matches;
    rows.forEach((r) => {
      r.sync();
      const c = r.c;
      r.row.hidden = (view === 'basic' && !c.basic)
        || (c.mode && c.mode !== P.mode)
        || (c.when === 'scroll' && !scroll)
        || (c.k === 'tilt' && api.textual === false)    // letter tilt is for the text; the drawn motifs have no letters
        || (c.k === 'shimmerChange' && P.change !== 'materials');   // Shimmer's own way out is only for 'its own way'
    });
    groups.querySelectorAll('.tune__sec:not(.tune__look)').forEach((sec) => {
      sec.hidden = (sec.dataset.when === 'cursor' && !cursor) || ![...sec.children].some((e) => e.tagName !== 'H3' && !e.hidden);
    });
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
  showView('basic');
  // ---------- drawn as: the text, silk or shimmer ----------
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
  stage.addEventListener('strings:motif', () => {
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
