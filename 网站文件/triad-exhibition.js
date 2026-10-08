const section = document.querySelector('#case-c4d-visual');
const mount = section.querySelector('[data-triad-mount]');
const status = section.querySelector('[data-triad-status]');
let frame = null, focused = false, connected = false, ready = false, presented = false;
let visible = false, near = false, height = Math.max(760, innerHeight), focusScroll = null;
let inertRecords = [], scrollStyles = null, loadingTimer = null, scrollFrame = 0;
const valid = child => frame && child === frame.contentWindow;
const viewportHeight = () => window.visualViewport?.height || innerHeight;
const entryMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clampEntry = value => Math.max(0, Math.min(1, value));
let lastEntryProgress = -1;
let lastSentVisible = null, lastSentNear = null, lastSentViewportHeight = null;
let hostSyncCount = 0;
let mountIntersecting = null;
let visibilityRevision = 0;
const visibilityMessage = 'triad:host-visibility';
section.dataset.presented = 'false';

function syncEntry(sectionTop, measuredHeight) {
  if (section.dataset.screenHandoff === 'true') return;
  if (focused || document.hidden) return;
  const vh = Math.max(1, measuredHeight ?? viewportHeight());
  const progress = entryMotion.matches ? 1 : clampEntry((vh - (sectionTop ?? section.getBoundingClientRect().top)) / (vh * .92));
  if (progress === lastEntryProgress) return;
  lastEntryProgress = progress;
  const range = (start, end) => clampEntry((progress - start) / (end - start));
  const source = range(.06, .4), copy = range(.28, .7), support = range(.38, .78);
  const distance = innerWidth <= 700 ? 10 : 18;
  section.style.setProperty('--triad-source', source.toFixed(4));
  section.style.setProperty('--triad-source-x', `${(70 + source * 20).toFixed(3)}%`);
  section.style.setProperty('--triad-copy', copy.toFixed(4));
  section.style.setProperty('--triad-copy-y', `${((1 - copy) * distance).toFixed(2)}px`);
  section.style.setProperty('--triad-support', support.toFixed(4));
  section.style.setProperty('--triad-support-y', `${((1 - support) * distance).toFixed(2)}px`);
  section.style.setProperty('--triad-line', range(.28, .82).toFixed(4));
  section.classList.toggle('is-source-treasury', source < .55);
  section.dataset.entry = progress >= .82 ? 'settled' : progress > 0 ? 'entering' : 'before';
}

function applyHeight(value) {
  if (!frame || focused || !Number.isFinite(value)) return;
  height = Math.ceil(Math.max(300, Math.min(5000, value)));
  const cssHeight = `${height}px`;
  if (frame.style.height !== cssHeight) frame.style.height = cssHeight;
  if (mount.style.height !== cssHeight) mount.style.height = cssHeight;
}
function syncLoadingTimeout() {
  if (!near || presented || !frame) {
    clearTimeout(loadingTimer);
    loadingTimer = null;
    return;
  }
  if (loadingTimer) return;
  loadingTimer = setTimeout(() => { if (!presented && near) showFallback(); }, 20000);
}
function syncVisibility() {
  scrollFrame = 0;
  // Measure before updating the entry CSS, rather than forcing another read
  // after those writes within the same scroll frame.
  const vh = viewportHeight();
  const sectionTop = !focused && !document.hidden ? section.getBoundingClientRect().top : 0;
  const rect = frame ? mount.getBoundingClientRect() : null;
  syncEntry(sectionTop, vh);
  if (!frame) return;
  const pixels = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
  const prewarmMargin = Math.min(320, vh * .4);
  near = !document.hidden && (focused || (rect.bottom > -prewarmMargin && rect.top < vh + prewarmMargin));
  // The direct measurement preserves the original 160px activation point.
  // A known-false observer state is an authoritative offscreen guard against
  // later ResizeObserver/layout callbacks accidentally reactivating playback.
  const mountVisible = pixels >= Math.min(160, vh * .2) && mountIntersecting !== false;
  visible = !document.hidden && (focused || mountVisible);
  if (document.body.classList.contains('triad-in-view') !== (visible || focused)) document.body.classList.toggle('triad-in-view', visible || focused);
  const adapter = connected ? frame.contentWindow.__triadEmbed : null;
  const adapterOutOfSync = adapter && (
    adapter.active !== (visible || focused) ||
    adapter.prepareActive !== near
  );
  if (visible !== lastSentVisible || near !== lastSentNear || vh !== lastSentViewportHeight || adapterOutOfSync) {
    lastSentVisible = visible;
    lastSentNear = near;
    lastSentViewportHeight = vh;
    const revision = ++visibilityRevision;
    // postMessage is a lifecycle-safe fallback for cases where a direct
    // cross-frame bridge is temporarily unavailable while modules initialize.
    frame.contentWindow.postMessage({type: visibilityMessage, visible, near, viewportHeight: vh, revision}, location.origin);
    try {
      adapter?.setVisible(visible, vh, revision, near);
    } catch {
      // The queued postMessage remains authoritative when the direct bridge is
      // temporarily unavailable during an iframe lifecycle transition.
    }
    mount.dataset.hostSyncCount = String(++hostSyncCount);
  }
  syncLoadingTimeout();
}
function scheduleVisibility() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(syncVisibility);
}
function setBackgroundInert() {
  inertRecords = [];
  let branch = frame;
  while (branch && branch !== document.body) {
    const owner = branch.parentElement;
    if (!owner) break;
    for (const sibling of owner.children) {
      if (sibling === branch || ['SCRIPT', 'STYLE', 'LINK'].includes(sibling.tagName)) continue;
      inertRecords.push([sibling, sibling.inert]);
      sibling.inert = true;
    }
    branch = owner;
  }
}
function exitFocus(child) {
  if (!valid(child) || !focused) return;
  focused = false;
  frame.classList.remove('is-focused');
  document.documentElement.classList.remove('triad-focus-open');
  document.body.style.overflow = scrollStyles.overflow;
  document.body.style.paddingRight = scrollStyles.paddingRight;
  for (const [element, wasInert] of inertRecords) element.inert = wasInert;
  inertRecords = [];
  frame.style.height = `${height}px`;
  // Undo only our scroll lock; retain the exact place in the portfolio.
  const behavior = document.documentElement.style.scrollBehavior;
  document.documentElement.style.scrollBehavior = 'auto';
  const resized = innerWidth !== focusScroll.width || viewportHeight() !== focusScroll.height;
  // A rotation reflows every earlier case. The old absolute scrollY would
  // return to a different project; preserve the exhibition's visual anchor.
  const anchor = Math.min(viewportHeight() * .2, Math.max(focusScroll.anchorY, -height + viewportHeight() * .6));
  const returnY = resized ? scrollY + mount.getBoundingClientRect().top - anchor : focusScroll.y;
  window.scrollTo({left: focusScroll.x, top: returnY, behavior: 'instant'});
  document.documentElement.style.scrollBehavior = behavior;
  focusScroll = null;
  syncVisibility();
}

window.__triadPortfolioHost = Object.freeze({
  connect(child) {
    if (!valid(child)) return null;
    connected = true;
    syncVisibility();
    return {visible, near, viewportHeight: viewportHeight(), revision: visibilityRevision};
  },
  ready(child) {
    if (!valid(child)) return;
    ready = true;
    section.dataset.ready = 'true';
    status.textContent = '互动展厅已打开，动态画面正在载入。';
    clearTimeout(loadingTimer);
    loadingTimer = null;
    syncVisibility();
  },
  presented(child) {
    if (!valid(child) || presented) return;
    presented = true;
    section.dataset.presented = 'true';
    clearTimeout(loadingTimer);
    loadingTimer = null;
    status.textContent = '展厅已准备好，可以选择产品查看细节。';
  },
  error(child) {
    if (!valid(child)) return;
    ready = false;
    section.dataset.ready = 'false';
    showFallback();
  },
  resize(child, value) { if (valid(child)) applyHeight(value); },
  enterFocus(child) {
    if (!valid(child)) return {x: 0, y: 0};
    const rect = frame.getBoundingClientRect();
    if (!focused) {
      focused = true;
      focusScroll = {x: scrollX, y: scrollY, width: innerWidth, height: viewportHeight(), anchorY: mount.getBoundingClientRect().top};
      scrollStyles = {overflow: document.body.style.overflow, paddingRight: document.body.style.paddingRight};
      const scrollbar = innerWidth - document.documentElement.clientWidth;
      if (scrollbar > 0) document.body.style.paddingRight = `${parseFloat(getComputedStyle(document.body).paddingRight) + scrollbar}px`;
      document.documentElement.classList.add('triad-focus-open');
      document.body.style.overflow = 'hidden';
      setBackgroundInert();
      frame.classList.add('is-focused');
      // Force the new iframe viewport before the child calculates its camera.
      frame.getBoundingClientRect();
      syncVisibility();
    }
    return {x: rect.left, y: rect.top};
  },
  overviewOffset(child) {
    if (!valid(child)) return {x: 0, y: 0};
    const rect = mount.getBoundingClientRect();
    return {x: rect.left, y: rect.top};
  },
  exitFocus,
});

function loadExhibition() {
  if (frame) return;
  frame = document.createElement('iframe');
  frame.className = 'triad-case__frame';
  frame.id = 'triad-exhibition-frame';
  frame.title = 'TRIAD 三产品动态展厅：选择手柄、键盘或无人机查看细节';
  frame.allow = 'autoplay';
  frame.src = './assets/triad-exhibition/index.html?portfolio=1&v=c4d-loader-fix4-20260910&media=20261004';
  frame.addEventListener('load', () => {
    if (!frame.contentDocument?.querySelector('#exhibition')) showFallback();
    syncVisibility();
  });
  frame.addEventListener('error', showFallback);
  mount.append(frame);
  applyHeight(height);
  syncVisibility();
}
function showFallback() {
  if (presented) return;
  status.replaceChildren('展厅载入较慢，可 ', Object.assign(document.createElement('a'), {
    href: './assets/triad-exhibition/index.html?media=20261004',
    textContent: '打开独立展厅',
  }));
}

if ('IntersectionObserver' in window) {
  const loader = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      loadExhibition();
      loader.disconnect();
    }
  }, {rootMargin: '600px 0px'});
  loader.observe(section);
} else loadExhibition();
// Scroll events can be coalesced while a 4K frame is being decoded. Keep an
// independent visibility observer on the actual media mount so an offscreen
// transition always reaches the child, even when no later scroll event runs.
if ('IntersectionObserver' in window) {
  const mediaVisibilityObserver = new IntersectionObserver(
    ([entry]) => {
      mountIntersecting = entry?.isIntersecting ?? null;
      syncVisibility();
    },
    {threshold: [0, 0.01, 0.2, 0.25, 1]},
  );
  mediaVisibilityObserver.observe(mount);
}
window.addEventListener('scroll', scheduleVisibility, {passive: true});
window.addEventListener('resize', () => { lastEntryProgress = -1; scheduleVisibility(); }, {passive: true});
entryMotion.addEventListener('change', () => { lastEntryProgress = -1; scheduleVisibility(); });
window.visualViewport?.addEventListener('resize', scheduleVisibility, {passive: true});
document.addEventListener('visibilitychange', syncVisibility);
window.addEventListener('pageshow', syncVisibility);
// Earlier case images and responsive layouts can move this section without a
// scroll event. Recompute the entry, without changing the user's scroll position.
if ('ResizeObserver' in window) {
  const layoutObserver = new ResizeObserver(scheduleVisibility);
  layoutObserver.observe(document.body);
  layoutObserver.observe(section);
}
window.addEventListener('hashchange', () => {
  if (location.hash === '#case-c4d-visual') loadExhibition();
  if (focused && location.hash !== '#case-c4d-visual') {
    const destination = location.hash;
    Promise.resolve(frame.contentWindow.__triadEmbed?.closeFocus?.()).then(() => {
      // Closing restores the exhibit scroll position. An explicit navigation
      // must then win over that return position, including browser Back.
      if (location.hash !== destination) return;
      let id;
      try { id = decodeURIComponent(destination.slice(1)); } catch { return; }
      const target = document.getElementById(id || 'home');
      target?.scrollIntoView({behavior: 'instant', block: 'start'});
      scheduleVisibility();
    });
  }
  scheduleVisibility();
});
if (location.hash === '#case-c4d-visual') loadExhibition();
scheduleVisibility();

window.__triadIntegration = Object.freeze({
  get loaded() { return !!frame; },
  get connected() { return connected; },
  get ready() { return ready; },
  get presented() { return presented; },
  get visible() { return visible; },
  get near() { return near; },
  get focused() { return focused; },
  get height() { return height; },
});
