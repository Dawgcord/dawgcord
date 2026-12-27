(() => {
  "use strict";
  const toggle = document.getElementById('mobile-menu-toggle');
  const menu = document.getElementById('mobile-navigation');
  if (!toggle || !menu) return;
  const close = () => {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open navigation');
    document.body.classList.remove('mobile-navigation-open');
  };
  toggle.addEventListener('click', () => {
    const opening = menu.hidden;
    menu.hidden = !opening;
    toggle.setAttribute('aria-expanded', String(opening));
    toggle.setAttribute('aria-label', opening ? 'Close navigation' : 'Open navigation');
    document.body.classList.toggle('mobile-navigation-open', opening);
  });
  menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', close));
  window.addEventListener('scroll', () => { if (window.scrollY > 12) close(); }, { passive: true });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
  document.addEventListener('click', (event) => { if (!menu.hidden && !menu.contains(event.target) && !toggle.contains(event.target)) close(); });
  window.addEventListener('resize', () => { if (window.matchMedia('(min-width: 851px)').matches) close(); });
})();
