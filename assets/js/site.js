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
})();
