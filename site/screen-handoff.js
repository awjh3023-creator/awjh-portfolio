/* One transient, reversible scroll handoff for all five chapter boundaries.
   The first visible scene yields as a whole; chapter controllers keep media ownership. */
(() => {
  const chapters = [
    { id: 'ai-portfolio-copilot', from: '01', to: '02', label: '个人简介 → 作品问答', meta: 'DESIGN PRACTICE · PROJECT INQUIRY', source: '#75889b', destination: '#1664f1', surface: '#f8fafc', ink: '#52677c' },
    { id: 'case-cmb-crm', from: '02', to: '03', label: '作品问答 → 产品系统', meta: 'PROJECT INQUIRY · PRODUCT SYSTEM', source: '#1664f1', destination: '#e52336', surface: '#f7fafc', ink: '#52677c' },
    { id: 'case-xiaozhaomao-aigc', from: '03', to: '04', label: '产品系统 → 生成式品牌资产', meta: 'PRODUCT SYSTEM · GENERATIVE IP', source: '#75889b', destination: '#e52336', surface: '#f7fafc', ink: '#52677c' },
    { id: 'case-treasury-dashboard', from: '04', to: '05', label: '生成式品牌资产 → 经营决策', meta: 'GENERATIVE IP · DATA INSIGHT', source: '#e52336', destination: '#e2c273', surface: '#151512', ink: '#bdb7a8', fromSurface: '#eef3f7' },
    { id: 'case-c4d-visual', from: '05', to: '06', label: '经营决策 → 三维视觉', meta: 'DATA INSIGHT · SPATIAL EXPERIENCE', source: '#e2c273', destination: '#9beaf4', surface: '#040b10', ink: '#afc3cc', fromSurface: '#151512' }
  ];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = value => Math.max(0, Math.min(1, value));
  const range = (value, start, end) => clamp((value - start) / (end - start));
  const smooth = value => value * value * (3 - 2 * value);
  const sceneSelectors = {
    'ai-portfolio-copilot': '.showcase-hud, .showcase-stage',
    'case-cmb-crm': '.crm-showcase',
    'case-xiaozhaomao-aigc': '.xzm-main',
    'case-treasury-dashboard': '.td-one-screen__intro, .td-one-screen__story-track',
    'case-c4d-visual': '.triad-case__heading, .triad-case__mount, .triad-case__footer'
  };
  const items = chapters.map(chapter => {
    const section = document.getElementById(chapter.id);
    const rail = section?.querySelector('.project-index[data-project-index]');
    if (!section || !rail || section.dataset.screenHandoff === 'true') return null;
    const boundary = `${chapter.from}-${chapter.to}`;
    const bridgeId = `screen-handoff-${boundary}`;
    const existing = document.getElementById(bridgeId);
    const bridge = existing || document.createElement('div');
    const intro = chapter.id === 'ai-portfolio-copilot';
    if (!existing) {
      bridge.id = bridgeId;
      bridge.className = 'screen-handoff';
      bridge.setAttribute('aria-hidden', 'true');
      bridge.dataset.screenBoundary = boundary;
      const caption = document.createElement('p');
      caption.className = 'screen-handoff__caption';
      caption.textContent = 'PROJECT HANDOFF';
      const numbers = document.createElement('div');
      numbers.className = 'screen-handoff__numbers';
      const from = document.createElement('span');
      from.textContent = chapter.from;
      const arrow = document.createElement('i');
      arrow.textContent = '→';
      const to = document.createElement('strong');
      to.textContent = chapter.to;
      numbers.append(from, arrow, to);
      const label = document.createElement('p');
      label.className = 'screen-handoff__label';
      label.textContent = chapter.label;
      const meta = document.createElement('small');
      meta.textContent = chapter.meta;
      const signal = document.createElement('div');
      signal.className = 'screen-handoff__signal';
      const beam = document.createElement('span');
      signal.append(beam);
      bridge.append(caption, numbers, label, meta, signal);
      if (intro) bridge.classList.add('screen-handoff--intro');
      // Absolute decoration stays inside the chapter; it never allocates flow space.
      rail.insertAdjacentElement('afterend', bridge);
    }
    section.dataset.screenHandoff = 'true';
    section.classList.add('has-screen-handoff');
    // Keep the rail and AI composer usable. Only the scene behind the numeric
    // mark yields, including its images, cards and controls rather than titles alone.
    const scenes = [...(section.querySelectorAll?.(sceneSelectors[chapter.id]) || [])].map(node => {
      node.dataset.screenHandoffScene = 'true';
      return { node, gateActive: false, restoreInert: false };
    });
    const painter = section;
    painter.style.setProperty('--sh-source', chapter.source);
    painter.style.setProperty('--sh-destination', chapter.destination);
    painter.style.setProperty('--sh-surface', chapter.surface);
    painter.style.setProperty('--sh-from-surface', chapter.fromSurface || chapter.surface);
    painter.style.setProperty('--sh-ink', chapter.ink);
    // Retained styles remain fully readable; old entry painters opt out below.
    if (chapter.id === 'case-treasury-dashboard') section.style.setProperty('--td-entry', '1');
    return { chapter, section, rail, bridge, painter, scenes, anchor: rail, last: null };
  }).filter(Boolean);
  if (!items.length) return;
  let frame = 0;
  function render() {
    frame = 0;
    if (document.hidden) return;
    // Batch geometry reads before any paint writes.
    const height = Math.max(window.visualViewport?.height || window.innerHeight, 1);
    // A short landscape window cannot fit the numbered group during the crossing.
    // Keep its index color handoff, but never make content yield to clipped decoration.
    const decorate = !reduced.matches && height >= 600;
    const states = items.map(item => {
      const top = item.anchor.getBoundingClientRect().top;
      const signalWidth = item.bridge.querySelector?.('.screen-handoff__signal')?.clientWidth || 0;
      const progress = reduced.matches ? 1 : clamp((height - top) / (height * .92));
      return { item, top, signalWidth, progress, travel: reduced.matches ? 1 : smooth(range(progress, .06, .62)) };
    });
    states.forEach(({ item, top, signalWidth, progress, travel }) => {
      const outside = reduced.matches || top <= 0;
      const cache = `${progress}:${reduced.matches}:${decorate}:${outside}:${signalWidth}`;
      if (cache === item.last) return;
      item.last = cache;
      const { section, rail, chapter, painter } = item;
      const energy = reduced.matches ? 0 : 4 * travel * (1 - travel);
      // Match the old 03→04 disappearance window, with a short entry fade.
      // The entire caption/number/label/signal group disappears before content settles.
      const overlayOpacity = !decorate ? 0
        : smooth(range(progress, .06, .18)) * (1 - smooth(range(progress, .30, .60)));
      painter.style.setProperty('--sh-overlay-opacity', overlayOpacity.toFixed(4));
      painter.style.setProperty('--sh-overlay-visibility', overlayOpacity > 0 ? 'visible' : 'hidden');
      // Keep the title out until the number mark has fully left; crossfading
      // two text layers at the same position creates unreadable double text.
      const contentOpacity = !decorate || progress <= 0 ? 1
        : smooth(range(progress, .60, .79));
      const contentPaint = contentOpacity.toFixed(4);
      const contentVisible = Number(contentPaint) > 0;
      painter.style.setProperty('--sh-content-opacity', contentPaint);
      painter.style.setProperty('--sh-content-visibility', contentVisible ? 'visible' : 'hidden');
      item.scenes.forEach(scene => {
        // A transparent scene must not retain invisible click or Tab targets.
        // Own inert only while gated; a fullscreen reader may acquire its own
        // inert later, and visible-scene repaints must never unlock that state.
        if (!contentVisible && !scene.gateActive) {
          scene.restoreInert = Boolean(scene.node.inert || scene.node.hasAttribute?.('inert'));
          scene.node.inert = true;
          scene.gateActive = true;
        } else if (contentVisible && scene.gateActive) {
          scene.node.inert = scene.restoreInert;
          scene.gateActive = false;
        }
      });
      painter.style.setProperty('--sh-travel', travel.toFixed(4));
      painter.style.setProperty('--sh-energy', energy.toFixed(4));
      painter.style.setProperty('--sh-shift', `${reduced.matches ? 0 : -18 + travel * 18}px`);
      painter.style.setProperty('--sh-signal-x', `${signalWidth * (.25 + travel * .5)}px`);
      painter.style.setProperty('--sh-from-opacity', chapter.fromSurface ? '1' : '0');
      painter.style.setProperty('--sh-seam-surface', outside ? chapter.surface : chapter.fromSurface || chapter.surface);
      // Keep each index row on one legible canvas. The route line carries
      // the color handoff; no mid-gray full-width text surface is generated.
      if (chapter.id === 'case-treasury-dashboard') {
        rail.style.setProperty('--project-index-surface', outside ? '#151512' : '#eef3f7');
        const light = !outside;
        const sourcePhase = travel < .55;
        section.classList.toggle('is-light-rail', light);
        rail.style.setProperty('--project-index-text', light ? '#41566a' : '#ded0b4');
        rail.style.setProperty('--project-index-line', light ? '#a3b4bf' : '#685b3e');
        rail.style.setProperty('--sh-rail-destination', light ? '#805911' : '#e2c273');
        rail.style.setProperty('--sh-rail-source', light ? '#aa2130' : '#e07167');
        rail.style.setProperty('--project-index-source-active', light ? '#aa2130' : '#e07167');
        rail.style.setProperty('--project-index-hover', sourcePhase
          ? light ? '#9b1b29' : '#f58b82'
          : light ? '#6a490d' : '#f3d894');
        rail.style.setProperty('--project-index-pressed', sourcePhase
          ? light ? '#7f1420' : '#ffc7c2'
          : light ? '#543806' : '#fff0c9');
      } else if (chapter.id === 'case-c4d-visual') {
        rail.style.setProperty('--project-index-surface', outside ? '#071014' : '#151512');
      }
      rail.dataset.screenHandoffTravel = travel.toFixed(4);
      section.dataset.screenHandoffState = progress >= 1 ? 'settled' : progress <= 0 ? 'before' : 'entering';
    });
  }
  function schedule() {
    if (!document.hidden && !frame) frame = window.requestAnimationFrame(render);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.visualViewport?.addEventListener?.('resize', schedule, { passive: true });
  reduced.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && frame) { window.cancelAnimationFrame(frame); frame = 0; }
    else schedule();
  });
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(schedule);
    items.forEach(item => { observer.observe(item.section); observer.observe(item.bridge); });
  }
  render();
})();
