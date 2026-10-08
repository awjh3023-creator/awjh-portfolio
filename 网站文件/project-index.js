/* Shared project navigation. Chapter scripts own content and media lifecycles. */
(() => {
  const keys = ['hubei', 'crm', 'aigc', 'treasury', 'c4d'];
  const targets = ['ai-portfolio-copilot', 'case-cmb-crm', 'case-xiaozhaomao-aigc', 'case-treasury-dashboard', 'case-c4d-visual'];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const inquiry = document.querySelector('[data-copilot]');
  const rails = [...document.querySelectorAll('.project-index[data-project-index]')].map(rail => {
    const index = keys.indexOf(rail.dataset.projectIndex);
    const track = rail.querySelector('.project-index__track');
    const links = [...rail.querySelectorAll('.project-index__link')];
    const dot = rail.querySelector('.project-index__dot');
    const handoffDot = rail.querySelector('.project-index__handoff-dot');
    const section = document.getElementById(targets[index]);
    return { rail, index, track, links, dot, handoffDot, section, drag: null, consumed: false, manual: false };
  }).filter(item => item.index >= 0 && item.track && item.dot && item.section && item.links.length === 5);
  if (!rails.length) return;
  let frame = 0;
  let lastHash = null;
  let activeRail = null;
  let revealOnResize = false;
  const clamp = value => Math.max(0, Math.min(1, value));
  const range = (value, start, end) => clamp((value - start) / (end - start));
  const smooth = value => value * value * (3 - 2 * value);
  const center = link => link.offsetLeft + link.offsetWidth / 2;
  function reveal(item) {
    const focused = item.links.find(link => link.contains(document.activeElement));
    if ((item.manual && !focused) || item.drag || item.track.scrollWidth <= item.track.clientWidth) return;
    const link = focused || item.links[keys.indexOf(item.rail.dataset.projectIndexCurrent)];
    const start = link.offsetLeft;
    const end = start + link.offsetWidth;
    const left = item.track.scrollLeft;
    if (start < left) item.track.scrollLeft = start;
    else if (end > left + item.track.clientWidth) item.track.scrollLeft = end - item.track.clientWidth;
  }
  function render() {
    frame = 0;
    if (document.hidden) return;
    let visible = rails[0];
    const height = Math.max(window.innerHeight, 1);
    rails.forEach(item => {
      const top = item.section.getBoundingClientRect().top;
      if (top <= height * .45) visible = item;
      // Preserve each chapter's original reversible handoff while sharing the
      // measured link geometry and navigation interactions.
      const entryHeight = item.index === 4 ? Math.max(window.visualViewport?.height || height, 1) : height;
      const progress = clamp((entryHeight - top) / (entryHeight * (item.index === 1 ? .9 : .92)));
      const forceSettled = item.index === 0 || reduced.matches || ((item.index === 2 || item.index === 3) && window.innerWidth < 761);
      const normalized = item.index === 1 ? range(progress, .04, .6) : range(progress, .06, item.index === 4 ? .4 : .38);
      const sharedTravel = Number(item.rail.dataset.screenHandoffTravel);
      const travel = item.rail.dataset.screenHandoffTravel !== undefined && Number.isFinite(sharedTravel)
        ? clamp(sharedTravel)
        : forceSettled ? 1 : item.index === 1 ? smooth(normalized) : normalized;
      const selected = inquiry?.querySelector('[data-inspect-project][aria-pressed="true"]')?.dataset.inspectProject;
      const previous = item.index === 1 ? Math.max(0, keys.indexOf(selected)) : Math.max(0, item.index - 1);
      const startX = center(item.links[previous]);
      const endX = center(item.links[item.index]);
      const reverseRoute = endX < startX;
      const routeWidth = Math.abs(endX - startX);
      const x = startX + (endX - startX) * travel;
      item.dot.style.left = '0px';
      item.dot.style.transform = `translate3d(${x}px, 0, 0) translate(-50%, -50%)`;
      if (item.handoffDot && (item.index === 3 || item.index === 4)) {
        const fixedX = item.index === 3 ? endX : startX;
        item.handoffDot.style.left = '0px';
        item.handoffDot.style.transform = `translate3d(${fixedX}px, 0, 0) translate(-50%, -50%)`;
        item.handoffDot.style.opacity = String(item.index === 3 ? travel : 1 - .65 * travel);
      }
      item.rail.style.setProperty('--project-index-travel', String(travel));
      item.rail.style.setProperty('--project-index-route-start', `${Math.min(startX, endX)}px`);
      item.rail.style.setProperty('--project-index-route-width', `${routeWidth}px`);
      item.rail.style.setProperty('--project-index-route-origin', reverseRoute ? 'right' : 'left');
      item.rail.style.setProperty('--project-index-route-direction', reverseRoute ? '270deg' : '90deg');
      item.rail.style.setProperty('--project-index-energy', String(routeWidth ? 4 * travel * (1 - travel) : 0));
      item.rail.dataset.projectIndexOverflow = String(item.track.scrollWidth > item.track.clientWidth);
      const sourcePhase = travel < (item.index === 1 ? .5 : .55);
      const current = sourcePhase ? previous : item.index;
      item.rail.dataset.projectIndexPhase = sourcePhase ? 'source' : 'destination';
      item.rail.dataset.projectIndexCurrent = keys[current];
      item.links.forEach((link, i) => {
        link.classList.toggle('is-current', i === current);
        if (i === current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    });
    if (visible !== activeRail) {
      activeRail = visible;
      visible.manual = false;
      reveal(visible);
    } else if (revealOnResize) reveal(visible);
    revealOnResize = false;
  }
  function schedule() {
    if (!document.hidden && !frame) frame = requestAnimationFrame(render);
  }
  function announce(key) {
    window.dispatchEvent(new CustomEvent('portfolio:index-navigate', { detail: { key } }));
  }
  function focusHeading(target) {
    const archiveTitle = target.querySelector('[data-project-title]');
    let archiveVisible = Boolean(archiveTitle);
    for (let node = archiveTitle; node; node = node.parentElement) if (node.hidden) archiveVisible = false;
    const heading = archiveVisible ? archiveTitle : target.querySelector('h2, h1');
    if (!heading) return;
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }
  function navigate(key) {
    const index = keys.indexOf(key);
    const target = document.getElementById(targets[index]);
    if (!target) return;
    announce(key);
    const hash = `#${targets[index]}`;
    lastHash = hash;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    target.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'auto' : 'smooth' });
    focusHeading(target);
    schedule();
  }
  rails.forEach(item => {
    const { track, links } = item;
    track.addEventListener('click', event => {
      if (event.detail === 0) { item.consumed = false; return; }
      if (item.consumed) {
        item.consumed = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
    links.forEach((link, index) => {
      // Anchor DND would cancel the pointer sequence before horizontal dragging finishes.
      link.setAttribute('draggable', 'false');
      link.addEventListener('dragstart', event => event.preventDefault());
      link.addEventListener('click', event => {
        if (event.defaultPrevented || (event.button != null && event.button !== 0) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.hasAttribute('download') || (link.getAttribute('target') && link.getAttribute('target') !== '_self')) return;
        const key = link.dataset.projectIndexKey;
        if (!keys.includes(key)) return;
        event.preventDefault();
        navigate(key);
      });
      link.addEventListener('keydown', event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        const next = Math.max(0, Math.min(links.length - 1, index + (event.key === 'ArrowRight' ? 1 : -1)));
        links[next].focus({ preventScroll: true });
        // Horizontal-only positioning never scrolls the page.
        const start = links[next].offsetLeft;
        const end = start + links[next].offsetWidth;
        if (start < track.scrollLeft) track.scrollLeft = start;
        else if (end > track.scrollLeft + track.clientWidth) track.scrollLeft = end - track.clientWidth;
      });
    });
    track.addEventListener('pointerdown', event => {
      item.consumed = false;
      if (event.pointerType === 'touch') { item.manual = true; return; }
      if (event.pointerType !== 'mouse' || event.button !== 0 || track.scrollWidth <= track.clientWidth) return;
      item.drag = { id: event.pointerId, x: event.clientX, left: track.scrollLeft };
    });
    track.addEventListener('pointermove', event => {
      if (!item.drag || item.drag.id !== event.pointerId) return;
      const delta = event.clientX - item.drag.x;
      if (!item.consumed && Math.abs(delta) > 6) {
        item.consumed = true;
        item.manual = true;
        track.classList.add('is-dragging');
        track.setPointerCapture?.(event.pointerId);
      }
      if (item.consumed) { track.scrollLeft = item.drag.left - delta; event.preventDefault(); }
    });
    const end = () => { item.drag = null; track.classList.remove('is-dragging'); };
    track.addEventListener('pointerup', end);
    track.addEventListener('lostpointercapture', end);
    track.addEventListener('pointercancel', () => { end(); item.consumed = false; });
    track.addEventListener('pointerleave', () => { if (!item.consumed) end(); });
    track.addEventListener('wheel', event => {
      if (Math.abs(event.deltaX) > 0 || (event.shiftKey && Math.abs(event.deltaY) > 0)) item.manual = true;
    }, { passive: true });
  });
  function restoreHash() {
    if (window.location.hash === lastHash) return;
    const hadHash = lastHash !== null;
    lastHash = window.location.hash;
    const key = keys[targets.indexOf(window.location.hash.slice(1))];
    if (key) {
      announce(key);
      focusHeading(document.getElementById(targets[keys.indexOf(key)]));
    } else if (hadHash) {
      window.dispatchEvent(new CustomEvent('portfolio:index-leave'));
    }
    schedule();
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => { revealOnResize = true; schedule(); }, { passive: true });
  window.visualViewport?.addEventListener?.('resize', schedule, { passive: true });
  window.addEventListener('popstate', restoreHash);
  window.addEventListener('hashchange', restoreHash);
  reduced.addEventListener('change', schedule);
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(() => { revealOnResize = true; schedule(); });
    rails.forEach(item => observer.observe(item.track));
  }
  if (inquiry && typeof MutationObserver === 'function') {
    const observer = new MutationObserver(schedule);
    observer.observe(inquiry, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0; }
    else schedule();
  });
  restoreHash();
})();
