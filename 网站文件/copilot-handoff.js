/* Reversible CRM chapter reveal. Project navigation is owned by project-index.js. */
(() => {
  const crm = document.querySelector('[data-crm-case]');
  if (!crm) return;
  // Scroll owns these transforms; don't let legacy card transitions lag behind it.
  crm.classList.add('di-index-bridge');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.body.classList.add('di-handoff-ready');
  let frame = 0;
  let near = true;
  let lastProgress = null;
  const cards = [...crm.querySelectorAll('.crm-chapter-card')];
  const copyNodes = [...crm.querySelectorAll('.crm-showcase__head, .crm-showcase__footer')];
  const clamp = value => Math.max(0, Math.min(1, value));
  const range = (value, from, to) => clamp((value - from) / (to - from));
  const smooth = value => value * value * (3 - 2 * value);
  function render() {
    frame = 0;
    if (crm.dataset.screenHandoff === 'true') return;
    if (document.hidden) return;
    const top = crm.getBoundingClientRect().top;
    const height = Math.max(window.innerHeight, 1);
    const progress = reducedMotion.matches ? 1 : clamp((height - top) / (height * .9));
    if (progress === lastProgress) return;
    lastProgress = progress;
    const copy = reducedMotion.matches ? 1 : smooth(range(progress, .15, .56));
    copyNodes.forEach(node => {
      node.style.setProperty('opacity', String(copy), 'important');
      node.style.setProperty('transform', `translate3d(0, ${(1 - copy) * 16}px, 0)`, 'important');
    });
    cards.forEach((card, index) => {
      const visible = reducedMotion.matches ? 1 : smooth(range(progress, .23 + index * .035, .65 + index * .035));
      card.style.setProperty('opacity', String(visible), 'important');
      card.style.setProperty('transform', `translate3d(0, ${(1 - visible) * 22}px, 0)`, 'important');
    });
  }

  function schedule(force = false) {
    if ((near || force) && !document.hidden && !frame) frame = requestAnimationFrame(render);
  }
  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting;
    schedule(true);
  }, { rootMargin: '120px 0px' }).observe(crm);
  window.addEventListener('scroll', () => schedule(), { passive: true });
  window.addEventListener('resize', () => { lastProgress = null; schedule(true); }, { passive: true });
  reducedMotion.addEventListener('change', () => { lastProgress = null; schedule(true); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0; }
    else if (!document.hidden) { lastProgress = null; schedule(true); }
  });
  schedule(true);
})();
