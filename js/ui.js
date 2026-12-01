// Navigation (incl. jumps into the pinned journey), mobile menu, FAQ accordion, quote form.

const JOURNEY_ANCHORS = { top: 0, 'who-we-are': 1, process: 2 };

export function initUi(depth) {
  const nav = document.getElementById('nav');
  const burger = document.getElementById('burger');
  const menu = document.getElementById('mobileMenu');

  const setMenu = (open) => {
    burger.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setMenu(menu.hidden));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    let y = null;
    if (id in JOURNEY_ANCHORS) y = depth.sceneScroll(JOURNEY_ANCHORS[id]);
    else {
      const el = document.getElementById(id);
      if (el) y = el.getBoundingClientRect().top + scrollY - (nav.offsetHeight + 24);
    }
    if (y == null) return;
    e.preventDefault();
    setMenu(false);
    const service = a.dataset.service;
    if (service) {
      const radio = document.querySelector(`#quote input[name="service"][value="${service}"]`);
      if (radio) radio.checked = true;
    }
    scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  // one FAQ open at a time
  const items = [...document.querySelectorAll('.faq__item')];
  items.forEach((d) => d.addEventListener('toggle', () => {
    if (d.open) items.forEach((o) => { if (o !== d) o.open = false; });
  }));

  // record ledger animates in when visible
  const ledger = document.querySelector('.ledger');
  if (ledger) {
    new IntersectionObserver((entries, io) => {
      if (entries.some((en) => en.isIntersecting)) { ledger.classList.add('in-view'); io.disconnect(); }
    }, { threshold: 0.35 }).observe(ledger);
  }

  initQuoteForm();
}

function initQuoteForm() {
  const form = document.getElementById('quote');
  const status = document.getElementById('quoteStatus');
  if (!form) return;
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let firstBad = null;
    form.querySelectorAll('input[required]').forEach((input) => {
      const v = input.value.trim();
      let ok = v.length > 0;
      if (ok && input.name === 'email') ok = emailOk(v);
      if (ok && input.name === 'year') ok = /^(19[6-9]\d|20[0-3]\d)$/.test(v);
      input.setAttribute('aria-invalid', String(!ok));
      if (!ok && !firstBad) firstBad = input;
    });
    if (firstBad) {
      status.textContent = 'Please complete the highlighted fields.';
      firstBad.focus();
      return;
    }
    const data = new FormData(form);
    status.textContent = `Thanks, ${data.get('first')}. This redesign preview doesn't send requests yet. Call or text 478-845-4040 to book your ${data.get('year')} ${data.get('make')}.`;
    form.reset();
  });
  form.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid') === 'true') e.target.setAttribute('aria-invalid', 'false'); });
}
