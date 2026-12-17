(function () {
  'use strict';

  /* mobile menu */
  const toggle = document.querySelector('[data-menu-toggle]');
  const menu = document.querySelector('[data-menu]');
  if (toggle && menu) {
    const set = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      menu.hidden = !open;
      toggle.querySelector('.nav__toggle-label').textContent = open ? 'Close' : 'Menu';
    };
    toggle.addEventListener('click', () => set(menu.hidden));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { set(false); toggle.focus(); } });
  }

  /* consultation form: client-side validation; connect `submit` to your booking system */
  const form = document.querySelector('[data-form]');
  if (form) {
    const status = form.querySelector('[data-form-status]');
    const check = (input) => {
      const err = document.getElementById(input.id + '-err');
      const ok = input.checkValidity() && input.value.trim() !== '';
      input.setAttribute('aria-invalid', String(!ok));
      if (err) { err.hidden = ok; input.setAttribute('aria-describedby', ok ? '' : err.id); }
      return ok;
    };
    form.querySelectorAll('input[required]').forEach((i) => i.addEventListener('blur', () => { if (i.value) check(i); }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fields = Array.from(form.querySelectorAll('input[required]'));
      const bad = fields.filter((f) => !check(f));
      if (bad.length) { bad[0].focus(); status.textContent = ''; return; }
      const name = form.elements.name.value.trim().split(/\s+/)[0];
      status.textContent = `Thank you, ${name}. We’ll reply by email to suggest a time.`;
      form.reset();
    });
  }

  /* credits floater: opens on hover (mouse), click or tap (stays open), or keyboard; Escape or a click outside closes it */
  const credit = document.querySelector('[data-credit]');
  if (credit) {
    const bar = credit.querySelector('[data-credit-toggle]');
    const panel = credit.querySelector('[data-credit-panel]');
    const hover = window.matchMedia('(hover: hover) and (pointer: fine)');
    let pinned = false, timer = 0;
    // the closed width is the bar's own; the open width comes from CSS (--w1)
    const fit = () => {
      const cs = getComputedStyle(bar), kids = Array.from(bar.children).filter((k) => k.getBoundingClientRect().width > 0);
      const w = kids.reduce((t, k) => t + k.getBoundingClientRect().width, 0) + parseFloat(cs.columnGap || 0) * (kids.length - 1) +
        parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      credit.style.setProperty('--w0', Math.ceil(w + 2) + 'px');
    };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(fit);
    window.addEventListener('resize', fit);
    const set = (open) => {
      clearTimeout(timer);
      if (open === credit.classList.contains('is-open')) return;
      credit.classList.toggle('is-open', open);
      bar.setAttribute('aria-expanded', String(open));
      panel.inert = !open;
      // narrow screens show one open floater at a time (see .glass in site.css)
      const de = document.documentElement;
      if (open) de.dataset.floater = 'credit'; else if (de.dataset.floater === 'credit') delete de.dataset.floater;
      if (!open) pinned = false;
    };
    credit.addEventListener('mouseenter', () => { if (hover.matches) set(true); });
    credit.addEventListener('mouseleave', () => { if (hover.matches && !pinned) timer = setTimeout(() => set(false), 260); });
    bar.addEventListener('click', () => {
      const open = credit.classList.contains('is-open');
      if (open && !pinned && hover.matches) { pinned = true; return; }   // opened by hover: a click keeps it open
      pinned = !open;
      set(!open);
    });
    document.addEventListener('pointerdown', (e) => { if (!credit.contains(e.target)) set(false); });
    credit.addEventListener('pointerdown', (e) => e.stopPropagation());   // not a pluck on the strings behind it
    // the string settings, opened on a narrow screen, put this one away (one open floater at a time there)
    const narrow = window.matchMedia('(max-width: 859px)');
    new MutationObserver(() => { if (narrow.matches && document.documentElement.dataset.floater === 'tune') set(false); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-floater'] });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && credit.classList.contains('is-open')) { set(false); bar.focus(); }
    });
  }
})();
