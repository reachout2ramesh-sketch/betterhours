(() => {
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const rail = document.querySelector('.friend-rail');
  const track = document.querySelector('.friend-track');
  if (rail && track) {
    const originalCards = [...track.children];
    const count = originalCards.length;
    if (count) {
      const before = document.createDocumentFragment();
      const after = document.createDocumentFragment();
      originalCards.forEach(card => { const clone = card.cloneNode(true); clone.setAttribute('aria-hidden', 'true'); before.append(clone); });
      originalCards.forEach(card => { const clone = card.cloneNode(true); clone.setAttribute('aria-hidden', 'true'); after.append(clone); });
      track.prepend(before);
      track.append(after);

      let cycleWidth = 0;
      const measure = () => {
        const cards = [...track.children];
        if (cards.length >= count * 2) {
          cycleWidth = cards[count].offsetLeft - cards[0].offsetLeft;
          rail.scrollLeft = cycleWidth + Math.max(0, (cycleWidth - rail.clientWidth) / 2);
        }
        updateArc();
      };
      const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
      const updateArc = () => {
        const railRect = rail.getBoundingClientRect();
        const center = railRect.left + railRect.width / 2;
        [...track.children].forEach(card => {
          const rect = card.getBoundingClientRect();
          const dx = (rect.left + rect.width / 2) - center;
          const d = clamp(Math.abs(dx) / Math.max(1, railRect.width * .54), 0, 1);
          const side = Math.sign(dx);
          const y = 6 + 45 * d * d;
          const rotation = side * d * 12.5;
          const scaleY = 1 + d * .13;
          card.style.setProperty('--arc-y', `${y.toFixed(1)}px`);
          card.style.setProperty('--arc-rot', `${rotation.toFixed(2)}deg`);
          card.style.setProperty('--arc-scale-y', scaleY.toFixed(3));
        });
      };
      requestAnimationFrame(measure);
      window.addEventListener('resize', measure, { passive: true });
      if ('ResizeObserver' in window) new ResizeObserver(measure).observe(rail);

      let dragging = false;
      let pointerStart = 0;
      let scrollStart = 0;
      let lastX = 0;
      let lastT = 0;
      let velocity = 0;
      let hovered = false;
      let lastFrame = 0;
      rail.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        dragging = true;
        pointerStart = event.clientX;
        lastX = event.clientX;
        lastT = performance.now();
        scrollStart = rail.scrollLeft;
        velocity = 0;
        rail.classList.add('is-dragging');
        rail.setPointerCapture?.(event.pointerId);
      });
      rail.addEventListener('pointermove', event => {
        if (!dragging) return;
        const now = performance.now();
        rail.scrollLeft = scrollStart - (event.clientX - pointerStart);
        const dt = Math.max(1, now - lastT);
        velocity = (lastX - event.clientX) / dt;
        lastX = event.clientX;
        lastT = now;
        updateArc();
      });
      const endDrag = () => { dragging = false; rail.classList.remove('is-dragging'); };
      rail.addEventListener('pointerup', endDrag);
      rail.addEventListener('pointercancel', endDrag);
      rail.addEventListener('lostpointercapture', endDrag);
      rail.addEventListener('mouseenter', () => { hovered = true; });
      rail.addEventListener('mouseleave', () => { hovered = false; });
      rail.addEventListener('scroll', updateArc, { passive: true });
      rail.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          rail.scrollBy({ left: event.key === 'ArrowRight' ? 220 : -220, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      });
      document.querySelector('.rail-prev')?.addEventListener('click', () => rail.scrollBy({ left: -230, behavior: reduceMotion ? 'auto' : 'smooth' }));
      document.querySelector('.rail-next')?.addEventListener('click', () => rail.scrollBy({ left: 230, behavior: reduceMotion ? 'auto' : 'smooth' }));

      const animate = now => {
        const dt = Math.min(40, now - (lastFrame || now));
        lastFrame = now;
        if (!reduceMotion && !dragging && !document.hidden) {
          if (Math.abs(velocity) > .015) {
            rail.scrollLeft += velocity * dt;
            velocity *= Math.pow(.92, dt / 16.67);
          } else if (!hovered) {
            rail.scrollLeft += .012 * dt; // slow studio-like drift, ~12px/s
          }
          if (cycleWidth > 0) {
            if (rail.scrollLeft >= cycleWidth * 2) rail.scrollLeft -= cycleWidth;
            else if (rail.scrollLeft < cycleWidth) rail.scrollLeft += cycleWidth;
          }
        }
        updateArc();
        requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
    }
  }

  const burger = document.querySelector('.landing-burger');
  const nav = document.querySelector('.landing-nav');
  if (burger && nav) {
    const close = () => {
      nav.classList.remove('menu-open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'Open navigation');
    };
    burger.addEventListener('click', () => {
      const open = !nav.classList.contains('menu-open');
      nav.classList.toggle('menu-open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    });
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', close));
    document.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
    window.addEventListener('resize', () => { if (window.innerWidth > 820) close(); }, { passive: true });
  }

  // MotionSites-style staggered, viewport-aware entrances with a no-JS/reduced-motion fail-safe.
  const reveal = [...document.querySelectorAll('.landing-nav, .landing-badge, .landing-hero-copy h1, .landing-lede, .landing-hero-actions, .landing-proof, .rail-label, .landing-section-kicker, .landing-section-head, .landing-feature, .manifesto-left, .manifesto-right, .landing-closing')];
  if (!reduceMotion && 'IntersectionObserver' in window) {
    reveal.forEach((element, index) => {
      element.classList.add('motion-ready');
      element.style.setProperty('--reveal-delay', `${Math.min(index * 35, 420)}ms`);
    });
    const observer = new IntersectionObserver((entries, instance) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        instance.unobserve(entry.target);
      });
    }, { threshold: .12, rootMargin: '0px 0px -4% 0px' });
    reveal.forEach(element => observer.observe(element));
    const railCards = [...document.querySelectorAll('.friend-card')];
    railCards.forEach((element, index) => {
      element.classList.add('rail-motion');
      element.style.setProperty('--rail-delay', `${Math.min(index * 35, 280)}ms`);
      observer.observe(element);
    });
    requestAnimationFrame(() => reveal.forEach(element => {
      const rect = element.getBoundingClientRect();
      if (rect.top < innerHeight * .94 && rect.bottom > 0) element.classList.add('is-visible');
    }));
  } else {
    reveal.forEach(element => element.classList.add('is-visible'));
    document.querySelectorAll('.friend-card').forEach(element => element.classList.add('is-visible'));
  }
})();
