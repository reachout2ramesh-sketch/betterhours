(() => {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const nav = document.querySelector('.landing-nav');
  const burger = document.querySelector('.landing-burger');

  const closeMenu = () => {
    nav?.classList.remove('menu-open');
    burger?.setAttribute('aria-expanded', 'false');
    burger?.setAttribute('aria-label', 'Open navigation');
  };

  burger?.addEventListener('click', () => {
    const open = !nav.classList.contains('menu-open');
    nav.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  });

  nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeMenu();
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 820) closeMenu();
  }, { passive: true });

  const targets = [
    ...document.querySelectorAll('.landing-hero-copy, .landing-product-preview, .landing-section-head, .landing-feature')
  ];
  if (!reduced && 'IntersectionObserver' in window) {
    targets.forEach((element, index) => {
      element.classList.add('bh-reveal-ready');
      element.style.setProperty('--bh-reveal-delay', \`\${Math.min(index * 55, 220)}ms\`);
    });
    const observer = new IntersectionObserver((entries, instance) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('bh-revealed');
        instance.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    targets.forEach(element => observer.observe(element));
  }
})();
