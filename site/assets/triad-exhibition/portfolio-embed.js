// Same-origin lifecycle adapter. Never recreate, move, seek or reload videos.
const embedded = window.parent !== window && new URLSearchParams(location.search).get('portfolio') === '1';
let host = null, ready = false, failure = null, visible = !embedded, near = !embedded, expanded = false;
let reportedHeight = 0, resizeFrame = 0, closeFocus = null;
let viewportHeight = null, stageVisible = !embedded, lastMediaVisible = null, lastHostVisible = null, visibilityUpdates = 0;
let lastFilmVisible = null, lastPrepareVisible = null;
let lastHostRevision = -1;
const prepareWaiters = new Set();
const visibilityMessage = 'triad:host-visibility';
const effectiveVisible = () => !embedded || (ready && (visible || expanded));
const effectiveMediaVisible = () => effectiveVisible() && (!embedded || expanded || stageVisible);
const effectivePrepareVisible = () => !document.hidden && (!embedded || expanded || near);
function whenPrepareAllowed() {
  if (effectivePrepareVisible()) return Promise.resolve();
  return new Promise((resolve) => prepareWaiters.add(resolve));
}
function resolvePrepareWaiters() {
  if (!effectivePrepareVisible()) return;
  for (const resolve of prepareWaiters) resolve();
  prepareWaiters.clear();
}
function syncFilmVisibility(next) {
  if (!window.filmControls || lastFilmVisible === next) return;
  window.filmControls.setHostVisible(next);
  lastFilmVisible = next;
}
function applyVisibility() {
  const next = effectiveMediaVisible();
  const hostVisible = effectiveVisible();
  const prepareVisible = effectivePrepareVisible();
  if (prepareVisible !== lastPrepareVisible) {
    lastPrepareVisible = prepareVisible;
    document.documentElement.dataset.prepareActive = String(prepareVisible);
    window.dispatchEvent(new CustomEvent('triadpreparechange', {detail:{visible:prepareVisible}}));
  }
  resolvePrepareWaiters();
  const mediaChanged = next !== lastMediaVisible;
  if (mediaChanged || hostVisible !== lastHostVisible) {
    lastMediaVisible = next;
    lastHostVisible = hostVisible;
    document.documentElement.dataset.mediaActive = String(next);
    document.documentElement.dataset.visibilityUpdates = String(++visibilityUpdates);
    // Paint the paused frame's labels before allowing playback to advance again.
    window.dispatchEvent(new CustomEvent('triadhostvisibilitychange', {detail:{visible:next,hostVisible}}));
  }
  // Visibility can be established before film-ui finishes importing. Always
  // synchronize the current state once the controller exists, even when the
  // effective value itself has not changed since the previous calculation.
  syncFilmVisibility(next);
}
function whenMediaVisible() {
  if (effectiveMediaVisible()) return Promise.resolve();
  return new Promise((resolve) => {
    const check = () => {
      if (!effectiveMediaVisible()) return;
      window.removeEventListener('triadhostvisibilitychange', check);
      document.removeEventListener('visibilitychange', check);
      resolve();
    };
    window.addEventListener('triadhostvisibilitychange', check);
    document.addEventListener('visibilitychange', check);
  });
}
function whenPresentedOrUserPaused() {
  if (window.__filmPlayback?.userPaused) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.removeEventListener('filmplaybackchange', check);
      resolve();
    };
    const check = () => {
      if (!window.__filmPlayback?.userPaused) return;
      finish();
    };
    window.addEventListener('filmplaybackchange', check);
    window.__filmLifecycle.presented.then(finish);
  });
}
async function markPresented() {
  await window.__filmLifecycle.prepared;
  while (true) {
    await whenMediaVisible();
    if (!window.__filmPlayback?.userPaused) {
      await whenPresentedOrUserPaused();
    }
    if (!effectiveMediaVisible()) continue;
    const keyboardReady = window.__keyboardLegends?.status === 'ready'
      ? window.__keyboardLegends.prime()
      : true;
    if (!keyboardReady) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      continue;
    }
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    // A quick anchor jump can leave the stage between readiness and the next
    // composite. Keep the parent placeholder latched until a visible frame is
    // truly stable; returning never reloads or rewinds either video.
    if (!effectiveMediaVisible()) continue;
    host?.presented?.(window);
    return;
  }
}
function reportHeight() {
  if (!embedded || expanded || !host) return;
  const film = document.querySelector('#exhibition');
  const height = Math.ceil(film?.getBoundingClientRect().height || 0);
  if (height > 0 && height !== reportedHeight) {
    reportedHeight = height;
    host.resize(window, height);
  }
}
function scheduleHeight() {
  if (resizeFrame) return;
  resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; reportHeight(); });
}
function setVisible(next, height, revision, nextNear = next) {
  const nextRevision = Number(revision);
  if (Number.isFinite(nextRevision)) {
    if (nextRevision <= lastHostRevision) {
      return;
    }
    lastHostRevision = nextRevision;
  }
  const nextVisible = Boolean(next);
  const nextPrepareVisible = Boolean(nextNear);
  const resized = Number.isFinite(height) && height > 0 && height !== viewportHeight;
  if (visible === nextVisible && near === nextPrepareVisible && !resized) return;
  visible = nextVisible;
  near = nextPrepareVisible;
  if (resized) {
    viewportHeight = height;
    document.documentElement.style.setProperty('--portfolio-viewport-height', `${height}px`);
  }
  applyVisibility();
  if (resized) scheduleHeight();
}
function receiveHostVisibility(event) {
  if (!embedded || event.source !== window.parent || event.origin !== location.origin) return;
  if (event.data?.type !== visibilityMessage) return;
  setVisible(event.data.visible, Number(event.data.viewportHeight), event.data.revision, event.data.near);
}
if (embedded) window.addEventListener('message', receiveHostVisibility);
window.__triadEmbed = Object.freeze({
  setVisible,
  get ready() { return ready; },
  get error() { return failure; },
  get active() { return effectiveVisible(); },
  get mediaActive() { return effectiveMediaVisible(); },
  get prepareActive() { return effectivePrepareVisible(); },
  get expanded() { return expanded; },
  whenPrepareAllowed,
  closeFocus() { return closeFocus?.(true); },
  enterFocus() {
    if (!embedded) return null;
    if (!ready || !host) throw new Error('Portfolio host is not ready');
    if (expanded) return {x:0,y:0};
    expanded = true;
    try {
      const offset = host.enterFocus(window);
      if (!offset || !Number.isFinite(offset.x) || !Number.isFinite(offset.y)) throw new Error('Invalid portfolio viewport offset');
      applyVisibility();
      return offset;
    } catch (error) {
      expanded = false;
      host.exitFocus(window);
      applyVisibility();
      throw error;
    }
  },
  overviewOffset() { return embedded && expanded ? host.overviewOffset(window) : null; },
  exitFocus() {
    if (!embedded || !expanded) return;
    host.exitFocus(window);
    expanded = false;
    applyVisibility();
    // The restored iframe may differ from the last focused viewport height.
    reportedHeight = 0;
    scheduleHeight();
  },
});
document.addEventListener('visibilitychange', applyVisibility);

try {
  if (embedded) {
    document.documentElement.classList.add('portfolio-embed');
    host = window.parent.__triadPortfolioHost;
    if (!host) throw new Error('Portfolio host is unavailable');
    const initial = host.connect(window);
    if (!initial) throw new Error('Portfolio host rejected this frame');
    setVisible(initial.visible, initial.viewportHeight, initial.revision, initial.near);
    // The mobile caption/rail can remain visible after the actual film leaves
    // the viewport. The implicit observer also clips to the host viewport.
    if ('IntersectionObserver' in window) {
      const stageObserver = new IntersectionObserver(([entry]) => {
        const next = entry.isIntersecting;
        if (next === stageVisible) return;
        stageVisible = next;
        applyVisibility();
      }, {threshold: 0});
      stageObserver.observe(document.querySelector('.film__stage'));
    } else stageVisible = true;
  }
  await whenPrepareAllowed();
  await import('./film-ui.js?v=c4d-loader-fix4-20260910&media=20261004');
  await import('./exhibition-ui.js?v=c4d-loader-fix4-20260910&media=20261004');
  ({closeControllerFocus: closeFocus} = await import('./controller-focus.js?v=c4d-loader-fix4-20260910&media=20261004'));
  if (!window.filmControls || !window.__productFocus) throw new Error('Exhibition modules are not ready');
  ready = true;
  if (embedded) {
    const observer = new ResizeObserver(scheduleHeight);
    observer.observe(document.querySelector('#exhibition'));
    window.addEventListener('resize', scheduleHeight);
    reportHeight();
    host.ready(window);
  }
  applyVisibility();
  // Keyboard calibration is a progressive enhancement. Keep the product
  // controls usable while its larger data file and worker cache are prepared.
  try {
    await import('./keyboard-legends.js?v=c4d-loader-fix4-20260910&media=20261004');
  } catch (error) {
    console.warn('Keyboard label layer could not initialize; original film retained.', error);
  }
  if (embedded) void markPresented().catch((error) => {
    failure = error?.message || 'Exhibition presentation failed';
    document.documentElement.dataset.portfolioError = 'true';
    host?.error?.(window, failure);
    console.warn('Portfolio exhibition could not present its first frame.', error);
  });
} catch (error) {
  ready = false;
  failure = error?.message || 'Exhibition initialization failed';
  applyVisibility();
  document.documentElement.dataset.portfolioError = 'true';
  host?.error?.(window, failure);
  console.warn('Portfolio exhibition could not initialize.', error);
}
