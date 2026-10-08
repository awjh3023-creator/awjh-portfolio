const hero = document.querySelector(".hero");
const video = document.querySelector(".hero-video");
const soundToggle = document.querySelector(".sound-toggle");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

let playAttemptInFlight = false;
let videoHasEnded = false;
let soundWasEnabledByUser = false;
let videoFrameRequest = null;
let heroInViewport = false;
let pageIsActive = true;
let playbackRevision = 0;
let resumeAfterPlayAttempt = false;
const heroActions = [...(hero?.querySelectorAll(".primary-action") || [])];
const actionVisibility = new Map(heroActions.map((action) => [action, false]));

function heroPlaybackAllowed() {
  return heroInViewport && pageIsActive && !document.hidden
    && !document.body.classList.contains("contact-is-open");
}

function stopVideoFrameSync() {
  if (videoFrameRequest !== null) {
    video?.cancelVideoFrameCallback?.(videoFrameRequest);
    videoFrameRequest = null;
  }
}

function syncHeroMotion() {
  const allowed = heroPlaybackAllowed();
  hero?.classList.toggle("is-motion-paused", !allowed);
  heroActions.forEach((action) => {
    action.classList.toggle("is-motion-paused", !allowed || !actionVisibility.get(action));
  });
  if (allowed) {
    if (playAttemptInFlight) resumeAfterPlayAttempt = true;
    else tryPlay();
  } else {
    playbackRevision += 1;
    resumeAfterPlayAttempt = false;
    video?.pause();
    stopVideoFrameSync();
  }
}

const INTRO_MILESTONES = [
  { phase: "eyebrow", time: 0.3 },
  { phase: "title-one", time: 2.7 },
  { phase: "title-two", time: 4.0 },
  { phase: "title-three", time: 5.3 },
  { phase: "cn-title", time: 7.2 },
  { phase: "description", time: 7.8 },
  { phase: "actions", time: 9.5 },
  { phase: "capabilities", time: 9.5 },
];

const revealedIntroPhases = new Set();
const introPhaseElements = new Map(
  INTRO_MILESTONES.map(({ phase }) => [
    phase,
    document.querySelector(`[data-intro-phase="${phase}"]`),
  ]),
);

let introCompleted = false;

function revealIntroPhase(phase) {
  if (revealedIntroPhases.has(phase)) return;
  revealedIntroPhases.add(phase);
  introPhaseElements.get(phase)?.classList.add("is-visible");
}

function revealAllIntro() {
  INTRO_MILESTONES.forEach(({ phase }) => revealIntroPhase(phase));
  introCompleted = true;
}

function syncIntroToVideo(mediaTime) {
  if (introCompleted || reducedMotionQuery.matches) {
    revealAllIntro();
    return;
  }

  INTRO_MILESTONES.forEach(({ phase, time }) => {
    if (mediaTime >= time) revealIntroPhase(phase);
  });

  if (revealedIntroPhases.size === INTRO_MILESTONES.length) {
    introCompleted = true;
  }
}

function frameSync(_now, metadata) {
  videoFrameRequest = null;
  if (!heroPlaybackAllowed()) return;
  syncIntroToVideo(metadata.mediaTime);

  if (!introCompleted && video && !video.paused && !video.ended) {
    videoFrameRequest = video.requestVideoFrameCallback(frameSync);
  }
}

function startVideoFrameSync() {
  if (!video || introCompleted || !heroPlaybackAllowed()) return;

  syncIntroToVideo(video.currentTime || 0);

  if ("requestVideoFrameCallback" in video && videoFrameRequest === null) {
    videoFrameRequest = video.requestVideoFrameCallback(frameSync);
  }
}

function markPlaying() {
  if (!heroPlaybackAllowed()) {
    video?.pause();
    stopVideoFrameSync();
    return;
  }
  hero?.classList.add("has-video");
  video?.classList.add("is-ready");
  startVideoFrameSync();
}

async function tryPlay() {
  if (!video || playAttemptInFlight || videoHasEnded || !heroPlaybackAllowed()) return;

  if (!soundWasEnabledByUser) {
    video.defaultMuted = true;
    video.muted = true;
  }

  if (!video.paused) {
    markPlaying();
    return;
  }

  playAttemptInFlight = true;
  const attemptRevision = playbackRevision;

  try {
    await video.play();
    markPlaying();
  } catch {
    // 浏览器或系统阻止自动播放时保留 Poster，同时保证页面内容可使用。
    if (heroPlaybackAllowed() && attemptRevision === playbackRevision) revealAllIntro();
  } finally {
    playAttemptInFlight = false;
    if (resumeAfterPlayAttempt) {
      resumeAfterPlayAttempt = false;
      // A visibility pause may abort an unresolved play; resume only that interrupted attempt.
      if (attemptRevision !== playbackRevision && heroPlaybackAllowed()) tryPlay();
    }
  }
}

if (reducedMotionQuery.matches) {
  revealAllIntro();
} else {
  hero?.classList.add("intro-active");
}

reducedMotionQuery.addEventListener?.("change", (event) => {
  if (event.matches) revealAllIntro();
});

video?.addEventListener("loadedmetadata", tryPlay);
video?.addEventListener("canplay", tryPlay);
video?.addEventListener("playing", markPlaying);
video?.addEventListener("timeupdate", () => {
  if (heroPlaybackAllowed()) syncIntroToVideo(video.currentTime);
});
video?.addEventListener("pause", stopVideoFrameSync);
video?.addEventListener("error", () => {
  hero?.classList.remove("has-video");
  video.classList.remove("is-ready");
  revealAllIntro();
});
video?.addEventListener("ended", () => {
  videoHasEnded = true;
  syncIntroToVideo(video.duration || 30.08);
  video.pause();
});

document.addEventListener("visibilitychange", syncHeroMotion);
window.addEventListener("pagehide", () => {
  pageIsActive = false;
  syncHeroMotion();
});
window.addEventListener("pageshow", () => {
  pageIsActive = true;
  refreshHeroVisibility();
});

function refreshHeroVisibility() {
  const inViewport = (element) => {
    const rect = element.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
  };
  heroInViewport = Boolean(hero && inViewport(hero));
  heroActions.forEach((action) => actionVisibility.set(action, inViewport(action)));
  syncHeroMotion();
}

if (hero) {
  const motionVisibility = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.target === hero) heroInViewport = entry.isIntersecting;
      else actionVisibility.set(entry.target, entry.isIntersecting);
    });
    syncHeroMotion();
  });
  motionVisibility.observe(hero);
  heroActions.forEach((action) => motionVisibility.observe(action));
}
window.addEventListener("resize", refreshHeroVisibility, { passive: true });

function syncSoundToggle() {
  if (!video || !soundToggle) return;

  const muted = video.muted;
  soundToggle.classList.toggle("is-unmuted", !muted);
  soundToggle.setAttribute("aria-label", muted ? "开启视频声音" : "关闭视频声音");
  soundToggle.setAttribute("aria-pressed", String(!muted));
}

soundToggle?.addEventListener("click", () => {
  if (!video) return;

  const shouldMute = !video.muted;
  soundWasEnabledByUser = !shouldMute;
  video.defaultMuted = shouldMute;
  video.muted = shouldMute;
  video.volume = 1;
  syncSoundToggle();

  if (!shouldMute && !videoHasEnded) {
    tryPlay();
  }
});

function enableSoundFromFirstPageClick(event) {
  if (!video) return;
  // IO callbacks may trail an anchor jump; check once at user activation, never every scroll.
  refreshHeroVisibility();
  if (!heroPlaybackAllowed()) return;

  const clickedSoundToggle =
    event.target instanceof Element && event.target.closest(".sound-toggle");
  if (clickedSoundToggle) return;

  document.removeEventListener("pointerdown", enableSoundFromFirstPageClick, true);
  soundWasEnabledByUser = true;
  video.defaultMuted = false;
  video.muted = false;
  video.volume = 1;
  syncSoundToggle();

  if (videoHasEnded) {
    videoHasEnded = false;
    video.currentTime = 0;
  }

  tryPlay();
}

document.addEventListener("pointerdown", enableSoundFromFirstPageClick, true);

if (video) {
  // Managed playback also covers a deep-link load before the first IO notification.
  video.autoplay = false;
  video.defaultMuted = true;
  video.muted = true;
}

syncSoundToggle();
refreshHeroVisibility();

const capabilityIndex = document.querySelector(".capability-index");
const capabilityItems = [...document.querySelectorAll("[data-capability]")];
const mobileCapabilityQuery = window.matchMedia("(max-width: 768px)");
const hoverCapabilityQuery = window.matchMedia("(hover: hover) and (pointer: fine)");

function activateCapability(activeItem) {
  capabilityIndex?.classList.toggle("has-active", Boolean(activeItem));

  capabilityItems.forEach((item) => {
    const active = item === activeItem;
    item.classList.toggle("is-active", active);
    item.setAttribute("aria-expanded", String(active));
  });
}

capabilityItems.forEach((item) => {
  item.addEventListener("pointerenter", () => {
    if (hoverCapabilityQuery.matches) activateCapability(item);
  });

  item.addEventListener("focus", () => {
    if (!mobileCapabilityQuery.matches) activateCapability(item);
  });

  item.addEventListener("click", (event) => {
    const targetId = item.dataset.targetId;
    const target = targetId ? document.getElementById(targetId) : null;

    if (mobileCapabilityQuery.matches) {
      const alreadyActive = item.classList.contains("is-active");

      if (!alreadyActive || !target) {
        event.preventDefault();
        activateCapability(alreadyActive ? null : item);
        return;
      }
    }

    if (!target) {
      event.preventDefault();
      activateCapability(item);
    }
  });
});

capabilityIndex?.addEventListener("pointerleave", () => {
  if (hoverCapabilityQuery.matches && !capabilityIndex.contains(document.activeElement)) {
    activateCapability(null);
  }
});

capabilityIndex?.addEventListener("focusout", () => {
  requestAnimationFrame(() => {
    if (
      hoverCapabilityQuery.matches &&
      !capabilityIndex.contains(document.activeElement)
    ) {
      activateCapability(null);
    }
  });
});

document.querySelectorAll("[data-future-target]").forEach((link) => {
  link.addEventListener("click", (event) => {
    const targetId = link.dataset.futureTarget;
    const target = targetId ? document.getElementById(targetId) : null;

    if (!target) event.preventDefault();
  });
});

document.querySelectorAll(".mobile-menu-panel a").forEach((link) => {
  link.addEventListener("click", () => link.closest("details")?.removeAttribute("open"));
});

// Contact drawer owns its modal lifecycle; keep hero playback in sync.
document.addEventListener("portfolio:contactchange", syncHeroMotion);

const TUNE_STORAGE_KEY = "future-ai-assistant.hero-tuning.desktop.v2";
const DESKTOP_QUERY = window.matchMedia("(min-width: 769px)");
const tuningParameters = [
  { key: "header-height", label: "网页顶部导航高度", min: 60, max: 110, step: 2, value: 60, unit: "px" },
  { key: "nav-gap", label: "菜单间距", min: 24, max: 56, step: 2, value: 42, unit: "px" },
  { key: "visual-scale", label: "人物大小", min: 0.9, max: 1.2, step: 0.01, value: 1.07, unit: "" },
  { key: "visual-x", label: "人物左右", min: 58, max: 76, step: 0.5, value: 64, unit: "%", hint: "数值减小向左，增大向右" },
  { key: "visual-y", label: "人物上下", min: 46, max: 58, step: 0.5, value: 51.5, unit: "%", hint: "数值减小向上，增大向下" },
  { key: "copy-x", label: "文案左右", min: 3, max: 9, step: 0.25, value: 9, unit: "vw", hint: "数值减小向左，增大向右" },
  { key: "copy-y", label: "文案上下", min: 44, max: 58, step: 0.5, value: 45.5, unit: "%", hint: "数值减小向上，增大向下" },
];

const getDefaultTuning = () =>
  Object.fromEntries(tuningParameters.map(({ key, value }) => [key, value]));

function readSavedTuning() {
  try {
    return {
      ...getDefaultTuning(),
      ...JSON.parse(localStorage.getItem(TUNE_STORAGE_KEY) || "{}"),
    };
  } catch {
    return getDefaultTuning();
  }
}

function clearInlineTuning() {
  tuningParameters.forEach(({ key }) =>
    document.documentElement.style.removeProperty(`--${key}`),
  );
}

function applyTuning(values) {
  if (!DESKTOP_QUERY.matches) {
    clearInlineTuning();
    return;
  }

  tuningParameters.forEach(({ key, unit }) =>
    document.documentElement.style.setProperty(`--${key}`, `${values[key]}${unit}`),
  );
}

let tuningValues = readSavedTuning();
applyTuning(tuningValues);
DESKTOP_QUERY.addEventListener?.("change", () => applyTuning(tuningValues));

function tuningCss(values) {
  return `:root {\n${tuningParameters
    .map(({ key, unit }) => `  --${key}: ${values[key]}${unit};`)
    .join("\n")}\n}`;
}

function createTuningPanel() {
  const hostname = window.location.hostname;
  const isLocalPreview =
    window.location.protocol === "file:" ||
    hostname === "localhost" ||
    hostname === "127.0.0.1";
  const queryRequestsPanel =
    new URLSearchParams(window.location.search).get("tune") === "1";

  if (!isLocalPreview && !queryRequestsPanel) return;

  const panel = document.createElement("details");
  panel.className = "tune-panel";
  panel.open = queryRequestsPanel;
  panel.innerHTML = `<summary class="tune-panel__summary">调整页面</summary><div class="tune-panel__body"><p class="tune-panel__mode" aria-live="polite"></p><div class="tune-panel__controls"></div><div class="tune-panel__actions"><button type="button" data-action="reset">恢复默认</button><button type="button" data-action="copy">复制当前参数</button></div><p class="tune-panel__status" role="status" aria-live="polite"></p></div>`;

  const controls = panel.querySelector(".tune-panel__controls");
  const mode = panel.querySelector(".tune-panel__mode");
  const status = panel.querySelector(".tune-panel__status");

  tuningParameters.forEach((parameter) => {
    const control = document.createElement("div");
    control.className = "tune-control";
    control.innerHTML = `<label for="tune-${parameter.key}">${parameter.label}</label><output for="tune-${parameter.key}">${tuningValues[parameter.key]}${parameter.unit}</output>${parameter.hint ? `<small>${parameter.hint}</small>` : ""}<input id="tune-${parameter.key}" type="range" min="${parameter.min}" max="${parameter.max}" step="${parameter.step}" value="${tuningValues[parameter.key]}" />`;

    const input = control.querySelector("input");
    const output = control.querySelector("output");
    input.addEventListener("input", () => {
      tuningValues[parameter.key] = Number(input.value);
      output.textContent = `${input.value}${parameter.unit}`;
      applyTuning(tuningValues);
      localStorage.setItem(TUNE_STORAGE_KEY, JSON.stringify(tuningValues));
      status.textContent = "";
    });
    controls.append(control);
  });

  function updateMode() {
    const mobile = !DESKTOP_QUERY.matches;
    mode.textContent = mobile
      ? "当前为移动端：保留桌面参数，但不会套用到移动端。"
      : "当前为桌面端：拖动滑杆即可实时预览。";
    controls.querySelectorAll("input").forEach((input) => {
      input.disabled = mobile;
    });
    if (!mobile) applyTuning(tuningValues);
  }

  panel.querySelector('[data-action="reset"]').addEventListener("click", () => {
    localStorage.removeItem(TUNE_STORAGE_KEY);
    tuningValues = getDefaultTuning();
    tuningParameters.forEach(({ key, unit }) => {
      const input = panel.querySelector(`#tune-${key}`);
      input.value = tuningValues[key];
      panel.querySelector(`output[for="tune-${key}"]`).textContent =
        `${tuningValues[key]}${unit}`;
    });
    applyTuning(tuningValues);
    status.textContent = "已恢复默认参数";
  });

  panel.querySelector('[data-action="copy"]').addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(tuningCss(tuningValues));
      status.textContent = "参数已复制";
    } catch {
      status.textContent = "复制失败，请允许浏览器访问剪贴板";
    }
  });

  DESKTOP_QUERY.addEventListener?.("change", updateMode);
  updateMode();
  document.body.append(panel);
}

createTuningPanel();
