import { playbackConfig } from './playback-config.js?v=c4d-web-final14-20260908&media=20261004';

const films = [
  document.querySelector('#exhibition-film'),
  document.querySelector('#exhibition-film-next'),
];
const state = document.querySelector('#film-state');
const time = document.querySelector('#film-time');
const progress = document.querySelector('#film-progress');
const frameDuration = 1 / playbackConfig.frameRate;
const standbyPrewarmSeconds = .75;
const blendMs = Math.max(0, Math.min(150, playbackConfig.blendMs));
const embedded = window.parent !== window && new URLSearchParams(window.location.search).get('portfolio') === '1';
const slots = films.map(() => ({ clip: null, ready: false, pending: null, warming: null, firstFrameReady: false, frameRequest: null, presentedFrame:null, generation:0, lifetime:new AbortController() }));
const history = [];
const releasedQuality = films.map(() => ({totalVideoFrames:0,droppedVideoFrames:0}));
let activeIndex = 0;
let phase = 'intro';
let handoffPending = false;
let started = false;
let suspended = document.hidden;
// Host visibility is independent of the user's pause preference and tab state.
let hostSuspended = embedded;
let userPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let playbackRevision = 0;
let frameRequest = null;
let boundaryTimer = null;
let loopCount = 0;
let errorCount = 0;
let outpointViolations = 0;
let lastFrameTime = 0;
let lastFailure = null;
let resuming = null;
let finalFrameDisplayEnd = 0;
let resolvePrepared, resolvePresented;
const preparedPromise = new Promise((resolve) => { resolvePrepared = resolve; });
const presentedPromise = new Promise((resolve) => { resolvePresented = resolve; });

window.__filmLifecycle = Object.freeze({
  prepared: preparedPromise,
  presented: presentedPromise,
});

const activeFilm = () => films[activeIndex];
const activeClip = () => slots[activeIndex].clip;
const playbackPaused = () => userPaused || suspended || hostSuspended;
const preparationAllowed = () => !document.hidden && (!embedded || window.__triadEmbed?.prepareActive);
const completeClip = (video, clip) => clip.out >= video.duration - frameDuration / 2;
const nativeLoopActive = () => phase === 'loop' && activeFilm().loop && completeClip(activeFilm(), activeClip());
const cutoff = (video, clip) => clip.out - (completeClip(video, clip) ? 0.001 : frameDuration);
const atBoundary = (video, clip) => video.currentTime >= cutoff(video, clip);
const format = (seconds) => {
  const value = Math.max(0, seconds);
  return `${String(Math.floor(value)).padStart(2, '0')}.${String(Math.floor((value % 1) * 100 + 0.00001)).padStart(2, '0')}`;
};
const label = () => { if (state) state.textContent = playbackPaused() ? 'PAUSED' : phase === 'intro' ? 'NOW PLAYING' : 'CONTINUOUS PLAYBACK'; };

function playbackChanged() {
  playbackRevision += 1;
  if (playbackPaused()) {
    stopSchedule();
    films.forEach((video) => video.pause());
    slots.forEach((slot, index) => {
      if (slot.frameRequest !== null) films[index].cancelVideoFrameCallback(slot.frameRequest);
      slot.frameRequest = null;
    });
  }
  label();
  window.dispatchEvent(new CustomEvent('filmplaybackchange', {
    detail: Object.freeze({ paused: playbackPaused(), userPaused, suspended, hostSuspended }),
  }));
  if (!playbackPaused()) void resume();
}

function whenPreparationAllowed(signal) {
  if (signal?.aborted) return Promise.resolve(false);
  if (preparationAllowed()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const finish = (allowed) => {
      window.removeEventListener('triadpreparechange', check);
      document.removeEventListener('visibilitychange', check);
      signal?.removeEventListener('abort', cancel);
      resolve(allowed);
    };
    const check = () => { if (preparationAllowed()) finish(true); };
    const cancel = () => finish(false);
    window.addEventListener('triadpreparechange', check);
    document.addEventListener('visibilitychange', check);
    signal?.addEventListener('abort', cancel, {once:true});
  });
}

function whenPlaybackAllowed(signal) {
  if (signal?.aborted) return Promise.resolve(false);
  if (!playbackPaused()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const finish = (allowed) => {
      window.removeEventListener('filmplaybackchange', check);
      signal?.removeEventListener('abort', cancel);
      resolve(allowed);
    };
    const check = () => { if (!playbackPaused()) finish(true); };
    const cancel = () => finish(false);
    window.addEventListener('filmplaybackchange', check);
    signal?.addEventListener('abort', cancel, {once:true});
  });
}

// A released slot is a different playback generation, even when it later
// receives the same URL. Its pending play promise must not reload that slot.
function withinSlotLifetime(promise, signal) {
  return new Promise((resolve, reject) => {
    const cancel = () => reject(new DOMException('Video slot released', 'AbortError'));
    const cleanup = () => signal.removeEventListener('abort', cancel);
    Promise.resolve(promise).then((value) => { cleanup(); resolve(value); }, (error) => { cleanup(); reject(error); });
    if (signal.aborted) cancel();
    else signal.addEventListener('abort', cancel, {once:true});
  });
}

function retryDelay(milliseconds, signal) {
  if (signal.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    const finish = (elapsed) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      resolve(elapsed);
    };
    const cancel = () => finish(false);
    const timer = setTimeout(() => finish(true), milliseconds);
    signal.addEventListener('abort', cancel, {once:true});
  });
}

Object.defineProperty(window, 'filmControls', {
  configurable: true,
  value: Object.freeze({
    pause() {
      if (userPaused) return;
      userPaused = true;
      playbackChanged();
    },
    resume() {
      if (!userPaused) return resume();
      userPaused = false;
      playbackChanged();
    },
    setHostVisible(visible) {
      const next = !Boolean(visible);
      // Host visibility messages and the film's async play() pipeline can
      // cross in the same task. If the state already says "suspended" but a
      // stale play promise still advanced a video, heal that drift instead of
      // treating the repeated visibility message as a no-op.
      if (hostSuspended === next) {
        if (next && films.some((video) => !video.paused)) playbackChanged();
        return;
      }
      hostSuspended = next;
      playbackChanged();
    },
    get activeIndex() { return activeIndex; },
    get userPaused() { return userPaused; },
    get paused() { return playbackPaused(); },
  }),
});

// Keep the film controller subscribed directly as a second lifecycle guard.
// portfolio-embed also calls filmControls.setHostVisible(); both paths are
// deliberately idempotent, and this event path prevents an import/observer
// timing race from leaving a 4K decoder active offscreen.
window.addEventListener('triadhostvisibilitychange', (event) => {
  window.filmControls.setHostVisible(event.detail?.visible);
});

function paint(atEnd = false) {
  if (!state && !time && !progress) return;
  const clip = activeClip();
  if (!clip) return;
  const duration = clip.out - clip.in;
  const elapsed = atEnd ? duration : Math.max(0, Math.min(duration, activeFilm().currentTime - clip.in));
  if (progress) progress.style.transform = `scaleX(${elapsed / duration})`;
  if (time) time.textContent = `${format(elapsed)} / ${format(duration)}`;
}

function recordFailure(error) {
  errorCount += 1;
  // Browser messages may contain local paths; expose only a generic error name.
  lastFailure = error?.name || 'PlaybackError';
}

function waitUntil(video, events, condition, timeout = 12000, signal) {
  if (signal?.aborted) return Promise.reject(new DOMException('Video slot released', 'AbortError'));
  if (condition()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      events.forEach((event) => video.removeEventListener(event, check));
      video.removeEventListener('error', fail);
      signal?.removeEventListener('abort', cancel);
    };
    const check = () => { if (condition()) { cleanup(); resolve(); } };
    const fail = () => { cleanup(); reject(new DOMException('Media could not be prepared', 'MediaError')); };
    const cancel = () => { cleanup(); reject(new DOMException('Video slot released', 'AbortError')); };
    const timer = setTimeout(() => { cleanup(); reject(new DOMException('Media preparation timed out', 'TimeoutError')); }, timeout);
    events.forEach((event) => video.addEventListener(event, check));
    video.addEventListener('error', fail);
    signal?.addEventListener('abort', cancel, {once:true});
    check();
  });
}

function prepare(index, requestedClip, reload = false) {
  const slot = slots[index];
  if (slot.pending) return slot.pending;
  if (slot.ready && slot.clip?.source === requestedClip.src && slot.clip?.in === requestedClip.in && !reload) return Promise.resolve();
  const video = films[index];
  const generation = slot.generation;
  const signal = slot.lifetime.signal;
  const assertCurrent = () => {
    if (signal.aborted || generation !== slot.generation) throw new DOMException('Video slot released', 'AbortError');
  };
  slot.ready = false;
  slot.firstFrameReady = false;
  slot.presentedFrame = null;
  if (slot.frameRequest !== null) video.cancelVideoFrameCallback(slot.frameRequest);
  slot.frameRequest = null;
  const pending = (async () => {
    assertCurrent();
    video.pause();
    const source = new URL(requestedClip.src, import.meta.url).href;
    // The markup intentionally has no bound media source. Bind and decode a
    // 4K clip only when this slot is actually being prepared for playback.
    video.preload = 'auto';
    if (typeof video.requestVideoFrameCallback === 'function') {
      const preparedFrame = (_now, metadata) => {
        if (signal.aborted || generation !== slot.generation) return;
        slot.frameRequest = null;
        if (video.currentSrc === source && !video.seeking && video.readyState >= 2 && Math.abs(metadata.mediaTime - requestedClip.in) < frameDuration / 2) slot.firstFrameReady = true;
        else if (video.paused) slot.frameRequest = video.requestVideoFrameCallback(preparedFrame);
      };
      slot.frameRequest = video.requestVideoFrameCallback(preparedFrame);
    }
    const currentSource = video.currentSrc || video.querySelector('source')?.src || video.src;
    if (currentSource !== source || reload || video.error || video.readyState === 0) {
      bankPlaybackQuality(index);
      video.src = source;
      video.load();
    }
    await waitUntil(video, ['loadedmetadata', 'durationchange'], () => video.readyState >= 1, 12000, signal);
    assertCurrent();
    const out = Math.min(requestedClip.out, video.duration);
    if (!Number.isFinite(out) || out - requestedClip.in <= frameDuration * 2) {
      throw new DOMException('Clip range is invalid', 'RangeError');
    }
    slot.clip = { source: requestedClip.src, in: requestedClip.in, out };
    if (Math.abs(video.currentTime - requestedClip.in) > 0.001) video.currentTime = requestedClip.in;
    await waitUntil(video, ['seeked', 'loadeddata', 'canplay', 'progress'], () => !video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - requestedClip.in) < frameDuration, 12000, signal);
    assertCurrent();
    // A paused, completed seek with HAVE_CURRENT_DATA has a decoded start
    // frame. Hidden videos do not consistently emit another compositor
    // callback after load/seek; do not turn that missing callback into a
    // pause-and-play wait at every otherwise fully prepared handoff.
    slot.firstFrameReady = slot.firstFrameReady || (
      video.paused && !video.seeking && video.readyState >= 2 &&
      Math.abs(video.currentTime - requestedClip.in) < frameDuration / 2
    );
    slot.ready = true;
  })().catch((error) => {
    if (generation === slot.generation) {
      if (slot.frameRequest !== null) video.cancelVideoFrameCallback(slot.frameRequest);
      slot.frameRequest = null;
      slot.ready = false;
    }
    throw error;
  }).finally(() => { if (slot.pending === pending) slot.pending = null; });
  slot.pending = pending;
  return pending;
}

function prepareWithRetry(index, clip) {
  const slot = slots[index];
  if (slot.warming) return slot.warming;
  const generation = slot.generation;
  const signal = slot.lifetime.signal;
  const current = () => !signal.aborted && generation === slot.generation;
  const warming = (async () => {
    let retries = 0;
    while (true) {
      if (!await whenPreparationAllowed(signal) || !current()) return false;
      try {
        await prepare(index, clip, retries > 0);
        return current();
      } catch (error) {
        if (!current()) return false;
        recordFailure(error);
        if (state && (handoffPending || !started)) state.textContent = 'RETRYING FILM';
        if (!await retryDelay(Math.min(8000, 500 * 2 ** retries), signal)) return false;
        if (!await whenPreparationAllowed(signal) || !current()) return false;
        retries += 1;
      }
    }
  })().finally(() => { if (slot.warming === warming) slot.warming = null; });
  slot.warming = warming;
  return warming;
}

// Register before play(): a resolved play promise alone does not prove that the
// first incoming frame has reached the compositor.
function firstPresentedFrame(video, clip, signal) {
  let cancel;
  const promise = new Promise((resolve, reject) => {
    let request = null;
    let animationFrame = null;
    let finished = false;
    const cleanup = () => {
      clearTimeout(timer);
      if (request !== null) video.cancelVideoFrameCallback(request);
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('filmplaybackchange', playback);
      video.removeEventListener('error', fail);
      signal?.removeEventListener('abort', abort);
    };
    const finish = (value, error) => {
      if (finished) return;
      finished = true;
      cleanup();
      if (error) reject(error); else resolve(value);
    };
    const visibility = () => { if (document.hidden) finish(false); };
    const playback = () => { if (playbackPaused()) finish(false); };
    const fail = () => finish(false, new DOMException('Incoming frame unavailable', 'MediaError'));
    const abort = () => finish(false);
    const timer = setTimeout(() => finish(false, new DOMException('Incoming frame timed out', 'TimeoutError')), 8000);
    cancel = () => finish(false);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('filmplaybackchange', playback);
    video.addEventListener('error', fail);
    signal?.addEventListener('abort', abort, {once:true});
    if (typeof video.requestVideoFrameCallback === 'function') {
      const check = (_now, metadata) => {
        request = null;
        if (!video.seeking && metadata.mediaTime >= clip.in - frameDuration / 2 && metadata.mediaTime < clip.out) finish({mediaTime:metadata.mediaTime,src:video.currentSrc});
        else request = video.requestVideoFrameCallback(check);
      };
      request = video.requestVideoFrameCallback(check);
    } else {
      let readyFrames = 0;
      const check = () => {
        if (!video.paused && !video.seeking && video.readyState >= 2 && video.currentTime >= clip.in) readyFrames += 1;
        else readyFrames = 0;
        if (readyFrames >= 2) finish(true);
        else animationFrame = requestAnimationFrame(check);
      };
      animationFrame = requestAnimationFrame(check);
    }
    visibility();
    playback();
    if (signal?.aborted) abort();
  });
  return { promise, cancel: () => cancel() };
}

async function playPrepared(index) {
  const slot = slots[index];
  const generation = slot.generation;
  const signal = slot.lifetime.signal;
  const current = () => !signal.aborted && generation === slot.generation;
  const video = films[index];
  if (slot.frameRequest !== null) video.cancelVideoFrameCallback(slot.frameRequest);
  slot.frameRequest = null;
  while (true) {
    if (!await whenPlaybackAllowed(signal) || !current()) return false;
    if (playbackPaused()) continue;
    // A pause can cancel play() after a quick resume has already occurred.
    // Keep that obsolete attempt from becoming a reload or a playback error.
    const revision = playbackRevision;
    const frame = firstPresentedFrame(video, slot.clip, signal);
    try {
      const [, ready] = await withinSlotLifetime(Promise.all([video.play(), frame.promise]), signal);
      if (!current()) return false;
      if (ready && !playbackPaused() && revision === playbackRevision) {
        slot.presentedFrame = typeof ready === 'object' ? ready : null;
        resolvePresented?.();
        resolvePresented = null;
        return true;
      }
      video.pause();
    } catch (error) {
      frame.cancel();
      // Never pause/reload the same element after it has been handed to a
      // newer generation. releaseSlot already stopped the obsolete playback.
      if (!current()) return false;
      video.pause();
      if (playbackPaused() || revision !== playbackRevision) continue;
      recordFailure(error);
      if (state) state.textContent = error?.name === 'NotAllowedError' ? 'TAP TO PLAY' : 'RETRYING FILM';
      if (error?.name === 'NotAllowedError') {
        userPaused = true;
        playbackChanged();
        if (state) state.textContent = 'TAP TO PLAY';
      } else {
        if (!await retryDelay(500, signal) || !current()) return false;
        slot.ready = false;
        if (!await prepareWithRetry(index, phase === 'intro' && !handoffPending ? playbackConfig.intro : playbackConfig.loop) || !current()) return false;
      }
    }
  }
}

function stopSchedule() {
  clearTimeout(boundaryTimer);
  boundaryTimer = null;
  if (frameRequest) {
    if (frameRequest.kind === 'video') frameRequest.video.cancelVideoFrameCallback(frameRequest.id);
    else cancelAnimationFrame(frameRequest.id);
    frameRequest = null;
  }
}

function bankPlaybackQuality(index) {
  const quality = films[index].getVideoPlaybackQuality?.();
  releasedQuality[index].totalVideoFrames += quality?.totalVideoFrames || 0;
  releasedQuality[index].droppedVideoFrames += quality?.droppedVideoFrames || 0;
}

function releaseSlot(index) {
  const slot = slots[index];
  const video = films[index];
  // Abort first-frame callbacks, private watchdogs, paused-state waits and
  // retries before clearing src. This slot may be reused for the same URL.
  slot.generation += 1;
  slot.lifetime.abort();
  slot.lifetime = new AbortController();
  slot.pending = null;
  slot.warming = null;
  if (slot.frameRequest !== null) video.cancelVideoFrameCallback(slot.frameRequest);
  slot.frameRequest = null;
  video.pause();
  video.loop = false;
  bankPlaybackQuality(index);
  video.removeAttribute('src');
  video.load();
  slot.clip = null;
  slot.ready = false;
  slot.firstFrameReady = false;
  slot.presentedFrame = null;
}

function recordNativeLoop(mediaTime) {
  const clip = activeClip();
  const previousFrameTime = lastFrameTime;
  lastFrameTime = mediaTime;
  if (!clip || previousFrameTime <= clip.out - .25 || mediaTime >= .25) return;
  loopCount += 1;
  history.push(Object.freeze({
    from: 'loop',
    to: 'loop',
    nativeLoop: true,
    outgoingTime: previousFrameTime,
    incomingTime: mediaTime,
    out: clip.out,
  }));
  if (history.length > 32) history.shift();
}

function schedule() {
  stopSchedule();
  if (playbackPaused() || handoffPending || !started) return;
  const video = activeFilm();
  const clip = activeClip();
  // Once the full loop clip owns the active slot, the browser's native loop
  // needs no second film-level callback on every decoded frame. The keyboard
  // overlay keeps its own active-video callback for frame-exact typography;
  // loop diagnostics can use the much lower-frequency timeupdate event.
  if (nativeLoopActive()) {
    recordNativeLoop(video.currentTime);
    return;
  }
  const warmStandby = () => {
    // A native loop flushed the decoder and stalled for ~49ms in the measured
    // browser. Prepare just the next start frame near each cut instead; the
    // standby stays paused and the outgoing source is released after reveal.
    const remaining = cutoff(video, clip) - video.currentTime;
    const standbyIndex = 1 - activeIndex;
    if (
      remaining <= standbyPrewarmSeconds &&
      preparationAllowed() &&
      !slots[standbyIndex].ready &&
      !slots[standbyIndex].warming
    ) {
      void prepareWithRetry(standbyIndex, playbackConfig.loop);
    }
  };
  const check = (_now, metadata) => {
    frameRequest = null;
    if (video !== activeFilm() || handoffPending || playbackPaused()) return;
    if (metadata) {
      lastFrameTime = metadata.mediaTime;
      if (metadata.mediaTime >= clip.out + 0.001) outpointViolations += 1;
    }
    paint();
    warmStandby();
    if (atBoundary(video, clip) || (metadata && metadata.mediaTime >= clip.out - frameDuration - 0.001)) {
      if (metadata && completeClip(video, clip) && metadata.mediaTime >= clip.out - frameDuration - 0.001) finalFrameDisplayEnd = metadata.expectedDisplayTime + frameDuration * 1000;
      void handoff();
      return;
    }
    armFrame();
  };
  const armFrame = () => {
    if (typeof video.requestVideoFrameCallback === 'function') {
      frameRequest = { kind: 'video', video, id: video.requestVideoFrameCallback(check) };
    } else frameRequest = { kind: 'animation', id: requestAnimationFrame(check) };
  };
  armFrame();
  warmStandby();
  // A second boundary guard covers a stalled decoder or missing frame callback.
  // Complete files retain the last frame's display period; partial ranges keep
  // the one-frame guard against revealing content beyond their outpoint.
  const remaining = Math.max(0, cutoff(video, clip) - video.currentTime);
  boundaryTimer = setTimeout(() => {
    boundaryTimer = null;
    if (video !== activeFilm() || handoffPending || playbackPaused()) return;
    if (atBoundary(video, clip)) void handoff();
    else schedule();
  }, Math.max(1, remaining * 1000 / Math.max(0.1, video.playbackRate)));
}

function reveal(incoming, outgoing) {
  return new Promise((resolve) => {
    let finished = false;
    let timer;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      incoming.removeEventListener('transitionend', onTransitionEnd);
      document.removeEventListener('visibilitychange', onVisibility);
      // The old frame remains fully opaque until its replacement is opaque.
      incoming.classList.add('is-active');
      incoming.classList.remove('is-incoming', 'is-revealed');
      outgoing.classList.remove('is-active');
      resolve();
    };
    const onTransitionEnd = (event) => { if (event.propertyName === 'opacity') finish(); };
    const onVisibility = () => { if (document.hidden) finish(); };
    incoming.classList.add('is-revealed');
    if (!blendMs || document.hidden) finish();
    else {
      incoming.addEventListener('transitionend', onTransitionEnd);
      document.addEventListener('visibilitychange', onVisibility);
      timer = setTimeout(finish, blendMs + 80);
    }
  });
}

async function handoff() {
  if (handoffPending || playbackPaused()) return;
  if (finalFrameDisplayEnd > performance.now()) {
    clearTimeout(boundaryTimer);
    boundaryTimer = setTimeout(() => { void handoff(); }, finalFrameDisplayEnd - performance.now());
    return;
  }
  handoffPending = true;
  stopSchedule();
  const outgoingIndex = activeIndex;
  const incomingIndex = 1 - outgoingIndex;
  const outgoing = films[outgoingIndex];
  const incoming = films[incomingIndex];
  const from = phase;
  const readyBeforeHandoff = slots[incomingIndex].ready;
  const heldSince = performance.now();
  // Freezing this real frame covers slow preload, rejected play, and retries.
  outgoing.pause();
  paint(true);
  incoming.classList.add('is-incoming');
  if (!await prepareWithRetry(incomingIndex, playbackConfig.loop)) {
    incoming.classList.remove('is-incoming');
    handoffPending = false;
    return false;
  }
  incoming.loop = false;
  while (playbackPaused()) await whenPlaybackAllowed();
  const fastHandoff = slots[incomingIndex].firstFrameReady && !incoming.seeking && incoming.readyState >= 2 && Math.abs(incoming.currentTime - slots[incomingIndex].clip.in) < frameDuration / 2;
  if (slots[incomingIndex].frameRequest !== null) incoming.cancelVideoFrameCallback(slots[incomingIndex].frameRequest);
  slots[incomingIndex].frameRequest = null;
  // Preserve the outgoing final frame until the incoming frame is confirmed
  // presented. A resolved play() promise alone is not enough under decode load.
  if (!await playPrepared(incomingIndex)) {
    incoming.classList.remove('is-incoming');
    handoffPending = false;
    return false;
  }
  // The slow path may finish on the same turn that a user pauses it.
  while (playbackPaused()) await whenPlaybackAllowed();
  await reveal(incoming, outgoing);
  history.push(Object.freeze({ from, to: 'loop', outgoingTime: outgoing.currentTime, incomingTime: incoming.currentTime, out: activeClip().out, readyBeforeHandoff, fastHandoff, heldMs: Math.round(performance.now() - heldSince) }));
  if (history.length > 32) history.shift();
  activeIndex = incomingIndex;
  outgoing.loop = false;
  // The incoming frame may have been decoded while the keyboard layer still
  // followed the outgoing slot. Repaint against the new active slot before
  // scheduling the next frame so no one-frame legend mismatch can appear.
  window.__keyboardLegends?.prime(slots[incomingIndex].presentedFrame);
  // The outgoing 4K surface is fully hidden after reveal and is not needed for
  // playback until the next near-boundary prewarm. Unbind it only now, after the new frame and its
  // keyboard overlay are both active, so the browser can release the inactive
  // decoder/surface without exposing a blank transition.
  releaseSlot(outgoingIndex);
  finalFrameDisplayEnd = 0;
  phase = 'loop';
  loopCount += 1;
  lastFrameTime = incoming.currentTime;
  handoffPending = false;
  label();
  paint();
  if (playbackPaused()) incoming.pause();
  else {
    if (incoming.paused) void resume();
    else schedule();
  }
  return true;
}

function resume() {
  if (!started || handoffPending || playbackPaused()) return;
  if (resuming) return resuming;
  if (!nativeLoopActive() && atBoundary(activeFilm(), activeClip())) { void handoff(); return; }
  const index = activeIndex;
  resuming = (async () => {
    if (!await playPrepared(index) || index !== activeIndex) return false;
    label();
    schedule();
    return true;
  })().finally(() => { resuming = null; });
  return resuming;
}

films.forEach((video) => {
  video.pause();
  video.autoplay = false;
  video.loop = false;
  video.muted = true;
  video.playsInline = true;
  // Avoid fetching both 4K sources while the portfolio iframe is still only
  // being staged ahead of the viewport. prepare() promotes one slot at a time.
  video.preload = 'none';
  video.style.setProperty('--film-blend-ms', `${blendMs}ms`);
  video.addEventListener('waiting', () => { if (state && video === activeFilm() && !handoffPending && !playbackPaused()) state.textContent = 'BUFFERING FILM'; });
  video.addEventListener('play', () => {
    // play() flips HTMLMediaElement.paused before a decoded frame is shown.
    // Stop obsolete async attempts at that earliest observable point.
    if (playbackPaused()) video.pause();
  });
  video.addEventListener('playing', () => {
    // Final lifecycle guard for any in-flight play promise that resolves after
    // the host, browser tab, or user has paused playback.
    if (playbackPaused()) {
      video.pause();
      return;
    }
    if (video === activeFilm() && !handoffPending) {
      label();
      schedule();
    }
  });
  video.addEventListener('ended', () => { if (video === activeFilm() && started) void handoff(); });
  video.addEventListener('error', () => { if (video === activeFilm() && started) { recordFailure({ name: 'MediaError' }); void handoff(); } });
  video.addEventListener('timeupdate', () => {
    if (video === activeFilm() && started && !handoffPending && !playbackPaused()) {
      paint();
      if (nativeLoopActive()) recordNativeLoop(video.currentTime);
      else if (atBoundary(video, activeClip())) void handoff();
    }
  });
});

document.addEventListener('visibilitychange', () => {
  suspended = document.hidden;
  playbackChanged();
});
window.addEventListener('pagehide', () => { suspended = true; playbackChanged(); });
window.addEventListener('pageshow', (event) => {
  if (event.persisted) { suspended = document.hidden; playbackChanged(); }
});

Object.defineProperty(window, '__filmPlayback', {
  configurable: true,
  get: () => Object.freeze({
    phase, activeIndex, loopCount, handoffPending, suspended, hostSuspended, hostMediaInactive:false, started, userPaused,
    nativeLoop:nativeLoopActive(),
    preparationAllowed:preparationAllowed(),
    preparedFrameHandoff: true,
    frameScheduler: nativeLoopActive() ? 'native-loop' : typeof activeFilm().requestVideoFrameCallback === 'function' ? 'requestVideoFrameCallback' : 'requestAnimationFrame',
    currentTime: activeFilm().currentTime,
    lastFrameTime,
    paused: activeFilm().paused,
    clip: activeClip() ? Object.freeze({ ...activeClip() }) : null,
    standbyReady: slots[1 - activeIndex].ready,
    standbyFirstFrameReady: slots[1 - activeIndex].firstFrameReady,
    errorCount, lastFailure, outpointViolations,
    videoQuality: films.map((video,index) => {
      const quality = video.getVideoPlaybackQuality?.();
      return {totalVideoFrames:releasedQuality[index].totalVideoFrames+(quality?.totalVideoFrames||0),droppedVideoFrames:releasedQuality[index].droppedVideoFrames+(quality?.droppedVideoFrames||0)};
    }),
    history: Object.freeze([...history]),
  }),
});

async function start() {
  // The parent creates this iframe 600px before the exhibit. Give the intro
  // that preparation window, but do not make the two 4K slots compete from
  // the first request: the loop starts warming only after the intro is ready.
  await whenPreparationAllowed();
  if (!await prepareWithRetry(0, playbackConfig.intro)) return false;
  paint();
  resolvePrepared?.();
  resolvePrepared = null;
  // playPrepared() retains the existing host/tab visibility gate.
  if (!await playPrepared(0)) return false;
  started = true;
  label();
  schedule();
  return true;
}

playbackChanged();
void start();
