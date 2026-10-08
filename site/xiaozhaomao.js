(() => {
  const section = document.querySelector("[data-xzm-case]");
  if (!section) return;

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const desktopMotionQuery = window.matchMedia("(min-width: 761px)");
  const reducedMotion = reducedMotionQuery.matches;
  const video = section.querySelector("[data-xzm-video]");
  section.classList.add("is-scroll-enhanced");

  let videoNearViewport = false;
  let syncTabAutoplay = () => {};
  const videoShouldPlay = () => videoNearViewport && !document.hidden;
  const syncVideo = () => {
    if (!video) return;
    if (videoShouldPlay()) {
      video.play().then(() => {
        // A newer play request can share the same HTMLMediaElement promise.
        // Only the current desired visibility may stop playback; a stale
        // revision alone must not pause a newer valid request.
        if (!videoShouldPlay()) video.pause();
      }).catch(() => {});
    } else {
      video.pause();
    }
  };

  if (video) {
    video.autoplay = false;
    video.removeAttribute("autoplay");
    video.pause();
    video.addEventListener("play", () => {
      if (!videoShouldPlay()) video.pause();
    });

    const videoVisibilityObserver = new IntersectionObserver(
      ([entry]) => {
        videoNearViewport = entry.isIntersecting;
        syncVideo();
      },
      { rootMargin: "200px 0px", threshold: 0 },
    );
    videoVisibilityObserver.observe(section.querySelector(".xzm-project-hero__media") || video);
  }

  document.addEventListener("visibilitychange", () => {
    syncVideo();
    syncTabAutoplay();
  });

  const clamp = (value) => Math.min(1, Math.max(0, value));
  const range = (value, start, end) => clamp((value - start) / (end - start));
  let scrollFrame = 0;
  let handoffNearViewport = true;
  let lastHandoffProgress = null;
  let handoffScrollRange = null;

  const renderScrollHandoff = () => {
    scrollFrame = 0;
    if (section.dataset.screenHandoff === 'true') return;
    if (document.hidden) return;

    if (reducedMotionQuery.matches || !desktopMotionQuery.matches) {
      if (lastHandoffProgress === "settled") return;
      lastHandoffProgress = "settled";
      section.style.setProperty("--xzm-source-x", "50%");
      section.style.setProperty("--xzm-bridge-opacity", "0");
      section.style.setProperty("--xzm-copy-opacity", "1");
      section.style.setProperty("--xzm-copy-y", "0px");
      section.style.setProperty("--xzm-video-opacity", "1");
      section.style.setProperty("--xzm-video-clip", "0%");
      section.style.setProperty("--xzm-video-y", "0px");
      section.style.setProperty("--xzm-video-scale", "1");
      section.style.setProperty("--xzm-tabs-opacity", "1");
      section.style.setProperty("--xzm-tabs-y", "0px");
      section.classList.remove("is-source-crm");
      return;
    }

    const rect = section.getBoundingClientRect();
    handoffScrollRange = { start: rect.top + window.scrollY - window.innerHeight, distance: window.innerHeight * .92 };
    const progress = clamp((window.innerHeight - rect.top) / (window.innerHeight * .92));
    if (progress === lastHandoffProgress) return;
    lastHandoffProgress = progress;
    const sourceProgress = range(progress, .06, .38);
    const videoProgress = range(progress, .24, .68);
    const copyProgress = range(progress, .43, .79);
    const tabsProgress = range(progress, .66, .98);
    const bridgeProgress = 1 - range(progress, .3, .6);

    section.style.setProperty("--xzm-source-x", `${30 + sourceProgress * 20}%`);
    section.style.setProperty("--xzm-bridge-opacity", bridgeProgress.toFixed(3));
    section.style.setProperty("--xzm-bridge-y", `${-18 + sourceProgress * 18}px`);
    section.style.setProperty("--xzm-copy-opacity", copyProgress.toFixed(3));
    section.style.setProperty("--xzm-copy-y", `${(1 - copyProgress) * 24}px`);
    section.style.setProperty("--xzm-video-opacity", videoProgress.toFixed(3));
    section.style.setProperty("--xzm-video-clip", `${(1 - videoProgress) * 44}%`);
    section.style.setProperty("--xzm-video-y", `${(1 - videoProgress) * 28}px`);
    section.style.setProperty("--xzm-video-scale", String(.965 + videoProgress * .035));
    section.style.setProperty("--xzm-tabs-opacity", tabsProgress.toFixed(3));
    section.style.setProperty("--xzm-tabs-y", `${(1 - tabsProgress) * 22}px`);
    section.classList.toggle("is-source-crm", sourceProgress < .55);
  };

  const requestScrollHandoff = () => {
    if (lastHandoffProgress === "settled") return;
    if (!handoffNearViewport && handoffScrollRange &&
        clamp((window.scrollY - handoffScrollRange.start) / handoffScrollRange.distance) === lastHandoffProgress) return;
    scheduleScrollHandoff();
  };

  const scheduleScrollHandoff = () => {
    if (document.hidden || scrollFrame) return;
    scrollFrame = window.requestAnimationFrame(renderScrollHandoff);
  };

  const refreshScrollHandoff = () => {
    lastHandoffProgress = null;
    scheduleScrollHandoff();
  };

  const handoffVisibility = new IntersectionObserver(([entry]) => {
    handoffNearViewport = entry.isIntersecting;
    // Settle once on either boundary, including a large anchor jump.
    scheduleScrollHandoff();
  }, { rootMargin: "200px 0px" });
  handoffVisibility.observe(section.querySelector(".xzm-handoff") || section);

  window.addEventListener("scroll", requestScrollHandoff, { passive: true });
  window.addEventListener("resize", refreshScrollHandoff, { passive: true });
  desktopMotionQuery.addEventListener?.("change", refreshScrollHandoff);
  reducedMotionQuery.addEventListener?.("change", refreshScrollHandoff);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && scrollFrame) {
      cancelAnimationFrame(scrollFrame);
      scrollFrame = 0;
    } else if (!document.hidden) refreshScrollHandoff();
  });
  renderScrollHandoff();

  const tabs = [...section.querySelectorAll("[data-xzm-tab]")];
  const panels = [...section.querySelectorAll("[data-xzm-panel]")];
  const caseStudy = section.querySelector(".xzm-case-study");
  const tabBar = section.querySelector(".xzm-tabs");
  const tabSequence = tabs.map((tab) => tab.dataset.xzmTab).filter(Boolean);
  const tabAutoplayDelay = 2000;
  tabBar?.style.setProperty("--xzm-tab-autoplay-duration", `${tabAutoplayDelay}ms`);
  let activeTab = tabs.find((tab) => tab.getAttribute("aria-selected") === "true")?.dataset.xzmTab || "efficiency";
  let panelTimer = 0;
  let tabAutoplayTimer = 0;
  let tabBarIsVisible = false;
  let tabKeyboardPaused = false;
  let manualStopped = false;
  const openOverlays = new Map();

  const exposeTabHorizontally = (name) => {
    const button = tabs.find((tab) => tab.dataset.xzmTab === name);
    if (!button || !tabBar || tabBar.scrollWidth <= tabBar.clientWidth) return;
    const barRect = tabBar.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const start = tabBar.scrollLeft + buttonRect.left - barRect.left;
    const end = start + buttonRect.width;
    const visibleStart = tabBar.scrollLeft;
    const visibleEnd = visibleStart + tabBar.clientWidth;
    if (start < visibleStart) tabBar.scrollTo({ left: start, behavior: "auto" });
    else if (end > visibleEnd) tabBar.scrollTo({ left: end - tabBar.clientWidth, behavior: "auto" });
  };

  const setTabState = (name) => {
    tabs.forEach((tab) => {
      const isActive = tab.dataset.xzmTab === name;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
    });
  };

  const activateTab = (name, moveFocus = false) => {
    const next = panels.find((panel) => panel.dataset.xzmPanel === name);
    if (!next || name === activeTab) {
      if (moveFocus) tabs.find((tab) => tab.dataset.xzmTab === name)?.focus({ preventScroll: true });
      exposeTabHorizontally(name);
      return;
    }

    window.clearTimeout(panelTimer);
    const current = panels.find((panel) => panel.dataset.xzmPanel === activeTab && !panel.hidden);
    activeTab = name;
    setTabState(name);
    if (moveFocus) tabs.find((tab) => tab.dataset.xzmTab === name)?.focus({ preventScroll: true });
    exposeTabHorizontally(name);

    panels.forEach((panel) => panel.classList.remove("is-entering", "is-leaving"));

    if (reducedMotionQuery.matches || !current) {
      panels.forEach((panel) => {
        const isNext = panel === next;
        panel.hidden = !isNext;
        panel.classList.toggle("is-active", isNext);
        panel.classList.remove("is-entering", "is-leaving");
      });
      return;
    }

    current.classList.add("is-leaving");
    panelTimer = window.setTimeout(() => {
      panels.forEach((panel) => {
        panel.hidden = panel !== next;
        panel.classList.remove("is-active", "is-entering", "is-leaving");
      });
      next.hidden = false;
      next.classList.add("is-active", "is-entering");
      panelTimer = window.setTimeout(() => next.classList.remove("is-entering"), 180);
    }, 120);
  };

  const clearTabAutoplay = () => {
    window.clearTimeout(tabAutoplayTimer);
    tabAutoplayTimer = 0;
  };

  const isReadable = (element) => {
    for (let node = element; node; node = node.parentElement) {
      if (node.hidden || node.inert || node.hasAttribute("inert")) return false;
      const style = window.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) < .99) return false;
    }
    return true;
  };

  const hasVisibleOverlay = () => [...document.querySelectorAll('[aria-modal="true"], dialog[open]')]
    .some((modal) => !modal.hidden && !modal.hasAttribute("hidden") && isReadable(modal));

  const setAutoplayState = (state) => {
    if (!caseStudy) return;
    if (caseStudy.dataset.xzmAutoplay !== state) caseStudy.dataset.xzmAutoplay = state;
    caseStudy.classList.toggle("is-tab-autoplay-paused", state !== "running");
    caseStudy.classList.toggle("is-tab-autoplay-running", state === "running");
  };

  const scheduleTabAutoplay = () => {
    const shouldPause =
      manualStopped ||
      !tabBarIsVisible ||
      !isReadable(tabBar) ||
      document.hidden ||
      reducedMotionQuery.matches ||
      tabKeyboardPaused ||
      [...openOverlays.values()].some(Boolean) ||
      hasVisibleOverlay() ||
      tabSequence.length < 2;

    if (shouldPause) {
      clearTabAutoplay();
      setAutoplayState(manualStopped ? "stopped" : "paused");
      return;
    }
    // Repeated visibility and style events must not postpone an already
    // running interval. Only an actual pause gets a fresh two seconds.
    if (tabAutoplayTimer) return;

    setAutoplayState("paused");
    if (caseStudy) void caseStudy.offsetWidth;
    setAutoplayState("running");
    tabAutoplayTimer = window.setTimeout(() => {
      tabAutoplayTimer = 0;
      if (!tabBarIsVisible || !isReadable(tabBar) || document.hidden || reducedMotionQuery.matches ||
          tabKeyboardPaused || manualStopped || [...openOverlays.values()].some(Boolean) || hasVisibleOverlay()) {
        scheduleTabAutoplay();
        return;
      }
      const currentIndex = tabSequence.indexOf(activeTab);
      const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % tabSequence.length;
      activateTab(tabSequence[nextIndex]);
      scheduleTabAutoplay();
    }, tabAutoplayDelay);
  };

  syncTabAutoplay = scheduleTabAutoplay;

  const stopTabAutoplay = () => {
    manualStopped = true;
    clearTabAutoplay();
    setAutoplayState("stopped");
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      stopTabAutoplay();
      activateTab(tab.dataset.xzmTab);
    });
    tab.addEventListener("keydown", (event) => {
      let nextIndex = index;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = tabs.length - 1;
      else if (event.key === "Enter" || event.key === " ") nextIndex = index;
      else return;
      event.preventDefault();
      stopTabAutoplay();
      activateTab(tabs[nextIndex].dataset.xzmTab, true);
    });
  });

  caseStudy?.addEventListener("focusin", () => {
    tabKeyboardPaused = true;
    scheduleTabAutoplay();
  });

  caseStudy?.addEventListener("focusout", () => {
    window.setTimeout(() => {
      if (caseStudy.contains(document.activeElement)) return;
      tabKeyboardPaused = false;
      scheduleTabAutoplay();
    }, 0);
  });

  caseStudy?.addEventListener("click", (event) => {
    if (event.target.closest('button, a, input, select, textarea, [role="button"], img')) stopTabAutoplay();
  }, true);
  caseStudy?.addEventListener("keydown", (event) => {
    if (["Enter", " ", "ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) &&
        event.target.closest('button, a, input, select, textarea, [role="button"], [role="tab"]')) stopTabAutoplay();
  }, true);

  const tabVisibilityObserver = new IntersectionObserver(([entry]) => {
    tabBarIsVisible = entry.isIntersecting && entry.intersectionRatio >= .5;
    scheduleTabAutoplay();
  }, { threshold: [0, .5, 1] });
  if (tabBar) tabVisibilityObserver.observe(tabBar);

  document.addEventListener("portfolio:overlaychange", (event) => {
    const source = event.detail?.source;
    if (!source) return;
    openOverlays.set(source, Boolean(event.detail.open));
    scheduleTabAutoplay();
  });
  document.addEventListener("portfolio:contactchange", (event) => {
    openOverlays.set("contact", Boolean(event.detail?.open));
    scheduleTabAutoplay();
  });

  // Handoff paint and third-party dialogs may change without emitting an
  // event. Ignore tab-panel hidden/class changes: they belong to our own
  // switch and must not restart the next two-second timer.
  const autoplayVisibilityObserver = new MutationObserver((records) => {
    if (records.some(({ target }) => target === document.body || target === section ||
        target === caseStudy || target === section.querySelector(".xzm-main") ||
        target === section.querySelector(".xzm-shell") ||
        target.closest?.('[aria-modal="true"], [role="dialog"], dialog') ||
        target.querySelector?.('[aria-modal="true"], dialog'))) scheduleTabAutoplay();
  });
  autoplayVisibilityObserver.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "inert", "open", "aria-modal"] });
  reducedMotionQuery.addEventListener?.("change", () => {
    if (reducedMotionQuery.matches) {
      window.clearTimeout(panelTimer);
      panels.forEach((panel) => {
        const isActive = panel.dataset.xzmPanel === activeTab;
        panel.hidden = !isActive;
        panel.classList.toggle("is-active", isActive);
        panel.classList.remove("is-entering", "is-leaving");
      });
    }
    scheduleTabAutoplay();
  });
  scheduleTabAutoplay();

  const trainingStages = {
    1: {
      title: "IP角色资产构建",
      count: "01—02 / 05",
      src: "./assets/xiaozhaomao/training-stage-02.jpg?v=2&media=20261004",
      alt: "小招猫从平面IP到三维角色素材的完整构建过程",
      action: "将二维IP基线整理为可训练的3D角色素材",
      method: "平面基线 → 3D构建 → 动态资产",
      result: "形成统一角色资产输入",
    },
    3: {
      title: "WD1.4标签器",
      src: "./assets/xiaozhaomao/training-stage-03.jpg?v=2&media=20261004",
      alt: "WD1.4标签器的数据预处理与标签整理界面",
      action: "清洗数据并建立图像—触发词映射",
      method: "WD1.4 Tagger",
      result: "获得结构化训练集",
    },
    4: {
      title: "LoRA模型训练",
      src: "./assets/xiaozhaomao/training-stage-04.jpg?v=2&media=20261004",
      alt: "LoRA训练的学习率、Loss与Epoch过程图表",
      action: "调试学习率、Loss与训练轮次",
      method: "LoRA模型训练",
      result: "获得可复用角色模型",
    },
    5: {
      title: "测试验证",
      src: "./assets/xiaozhaomao/training-stage-05.jpg?v=2&media=20261004",
      alt: "小招猫LoRA模型的稳定性、泛化性与收敛性验证对比",
      action: "对比不同参数与生成场景",
      method: "多轮抽样验证",
      result: "验证稳定 / 泛化 / 收敛",
    },
  };

  Object.values(trainingStages).forEach(({ src }) => {
    const image = new Image();
    image.src = src;
  });

  const stageButtons = [...section.querySelectorAll("[data-xzm-training-stage]")];
  const trainingVisual = section.querySelector("[data-xzm-training-visual]");
  const trainingMedia = section.querySelector("[data-xzm-training-media]");
  const trainingScenes = [...section.querySelectorAll("[data-xzm-training-scene]")];
  const trainingCount = section.querySelector("[data-xzm-training-count]");
  const trainingTitle = section.querySelector("[data-xzm-training-title]");
  const trainingAction = section.querySelector("[data-xzm-training-do]");
  const trainingMethod = section.querySelector("[data-xzm-training-method]");
  const trainingResult = section.querySelector("[data-xzm-training-result]");
  let stageTimer = 0;
  let activeTrainingStage = 4;

  const activateTrainingStage = (stageNumber) => {
    const data = trainingStages[stageNumber];
    if (!data || !trainingVisual || !trainingMedia || stageNumber === activeTrainingStage) return;
    activeTrainingStage = stageNumber;
    stageButtons.forEach((button) => {
      const isActive = button.dataset.xzmTrainingStage === String(stageNumber);
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
    trainingVisual.classList.add("is-switching");
    window.clearTimeout(stageTimer);
    stageTimer = window.setTimeout(() => {
      trainingScenes.forEach((scene) => {
        const isActive = scene.dataset.xzmTrainingScene === String(stageNumber);
        scene.hidden = !isActive;
        scene.classList.toggle("is-active", isActive);
      });
      trainingMedia.dataset.xzmZoomSrc = data.src;
      trainingMedia.dataset.xzmZoomCaption = `${String(stageNumber).padStart(2, "0")} · ${data.title}`;
      trainingMedia.setAttribute("aria-label", `放大查看${data.title}证据图`);
      if (trainingCount) trainingCount.textContent = data.count || `${String(stageNumber).padStart(2, "0")} / 05`;
      if (trainingTitle) trainingTitle.textContent = data.title;
      if (trainingAction) trainingAction.textContent = data.action;
      if (trainingMethod) trainingMethod.textContent = data.method;
      if (trainingResult) trainingResult.textContent = data.result;
      requestAnimationFrame(() => trainingVisual.classList.remove("is-switching"));
    }, reducedMotion ? 0 : 150);
  };

  stageButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.xzmTrainingStage === "4"));
    button.addEventListener("click", () => activateTrainingStage(Number(button.dataset.xzmTrainingStage)));
  });

  const efficiencyPoints = [...section.querySelectorAll("[data-xzm-efficiency-point]")];
  const efficiencySteps = [...section.querySelectorAll("[data-xzm-efficiency-step]")];
  const efficiencyResultCards = [...section.querySelectorAll("[data-xzm-efficiency-result]")];
  const efficiencyImpact = section.querySelector(".xzm-ai-impact");
  const efficiencyBefore = section.querySelector("[data-xzm-efficiency-before]:not(button)");
  const efficiencyAfter = section.querySelector("[data-xzm-efficiency-after]:not(button)");

  const activateEfficiencyPoint = (point) => {
    const activeButton = efficiencyPoints.find((button) => button.dataset.xzmEfficiencyPoint === String(point));
    if (!activeButton) return;
    efficiencyPoints.forEach((button) => {
      const isActive = button === activeButton;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
    efficiencySteps.forEach((step) => step.classList.toggle("is-focus", step.dataset.xzmEfficiencyStep === String(point)));
    efficiencyResultCards.forEach((card) => {
      const isActive = card.dataset.xzmEfficiencyResult === String(point);
      card.classList.toggle("is-active", isActive);
      card.setAttribute("aria-pressed", String(isActive));
      if (isActive && !reducedMotionQuery.matches) {
        card.classList.remove("is-updating");
        void card.offsetWidth;
        card.classList.add("is-updating");
      }
    });
    section.dataset.xzmEfficiencyActive = String(point);
    if (efficiencyBefore) efficiencyBefore.textContent = activeButton.dataset.xzmEfficiencyBefore || "";
    if (efficiencyAfter) efficiencyAfter.textContent = activeButton.dataset.xzmEfficiencyAfter || "";
    if (efficiencyImpact && !reducedMotionQuery.matches) {
      efficiencyImpact.classList.remove("is-updating");
      void efficiencyImpact.offsetWidth;
      efficiencyImpact.classList.add("is-updating");
    }
  };

  efficiencyPoints.forEach((button) => button.addEventListener("click", () => activateEfficiencyPoint(button.dataset.xzmEfficiencyPoint)));
  efficiencyResultCards.forEach((card) => card.addEventListener("click", () => activateEfficiencyPoint(card.dataset.xzmEfficiencyResult)));
  efficiencySteps.forEach((step) => {
    step.setAttribute("role", "button");
    step.setAttribute("tabindex", "0");
    step.setAttribute("aria-label", `查看第 ${step.dataset.xzmEfficiencyStep} 个 AI 增效点`);
    step.addEventListener("click", () => activateEfficiencyPoint(step.dataset.xzmEfficiencyStep));
    step.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      activateEfficiencyPoint(step.dataset.xzmEfficiencyStep);
    });
  });
  activateEfficiencyPoint(3);

  const traditionalWorkflowSteps = [...section.querySelectorAll("[data-xzm-traditional-step]")];
  const traditionalWorkflowGroup = section.querySelector(".xzm-traditional-steps");
  const traditionalHoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  let committedTraditionalStep = "1";
  let previewTraditionalStep = null;

  const activateTraditionalStep = (stepNumber) => {
    const activeStep = traditionalWorkflowSteps.find((button) => button.dataset.xzmTraditionalStep === String(stepNumber));
    if (!activeStep) return;
    const activeIndex = traditionalWorkflowSteps.indexOf(activeStep);

    traditionalWorkflowSteps.forEach((button, index) => {
      const isActive = button === activeStep;
      button.classList.toggle("is-active", isActive);
      button.classList.toggle("is-passed", index < activeIndex);
      button.setAttribute("aria-pressed", String(isActive));
      if (isActive) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      const detail = button.querySelector("[data-xzm-traditional-detail]");
      if (detail) detail.setAttribute("aria-hidden", String(!isActive));
    });
  };

  const restoreCommittedTraditionalStep = () => {
    if (!previewTraditionalStep) return;
    previewTraditionalStep = null;
    activateTraditionalStep(committedTraditionalStep);
  };

  traditionalWorkflowSteps.forEach((button) => {
    button.addEventListener("click", () => {
      committedTraditionalStep = button.dataset.xzmTraditionalStep;
      previewTraditionalStep = null;
      activateTraditionalStep(committedTraditionalStep);
    });

    button.addEventListener("pointerenter", (event) => {
      if (!traditionalHoverQuery.matches || event.pointerType === "touch") return;
      previewTraditionalStep = button.dataset.xzmTraditionalStep;
      activateTraditionalStep(previewTraditionalStep);
    });
  });

  traditionalWorkflowGroup?.addEventListener("pointerleave", (event) => {
    if (!traditionalHoverQuery.matches || event.pointerType === "touch") return;
    restoreCommittedTraditionalStep();
  });
  traditionalWorkflowGroup?.addEventListener("pointercancel", restoreCommittedTraditionalStep);
  activateTraditionalStep(committedTraditionalStep);

  const aiWorkflowStages = [...section.querySelectorAll("[data-xzm-ai-stage]")];
  const aiWorkflowEvidence = [...section.querySelectorAll("[data-xzm-ai-evidence]")];
  let activeAiWorkflowStage = "1";

  const activateAiWorkflowStage = (stageNumber, moveFocus = false) => {
    const stage = String(stageNumber);
    const activeButton = aiWorkflowStages.find((button) => button.dataset.xzmAiStage === stage);
    const activeEvidence = aiWorkflowEvidence.find((panel) => panel.dataset.xzmAiEvidence === stage);
    if (!activeButton || !activeEvidence) return;

    activeAiWorkflowStage = stage;
    aiWorkflowStages.forEach((button) => {
      const isActive = button === activeButton;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-selected", String(isActive));
      button.tabIndex = isActive ? 0 : -1;
    });
    aiWorkflowEvidence.forEach((panel) => {
      const isActive = panel === activeEvidence;
      panel.hidden = !isActive;
      panel.classList.toggle("is-active", isActive);
    });
    if (moveFocus) activeButton.focus();
  };

  aiWorkflowStages.forEach((button, index) => {
    button.addEventListener("click", () => activateAiWorkflowStage(button.dataset.xzmAiStage));
    button.addEventListener("keydown", (event) => {
      let nextIndex = index;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (index + 1) % aiWorkflowStages.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (index - 1 + aiWorkflowStages.length) % aiWorkflowStages.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = aiWorkflowStages.length - 1;
      else return;

      event.preventDefault();
      activateAiWorkflowStage(aiWorkflowStages[nextIndex].dataset.xzmAiStage, true);
    });
  });
  activateAiWorkflowStage(activeAiWorkflowStage);

  const aiApplicationOptions = [...section.querySelectorAll("[data-xzm-app-option]")];
  const aiApplicationPrimary = section.querySelector("[data-xzm-app-primary]");
  const aiApplicationPrimaryImage = section.querySelector("[data-xzm-app-primary-image]");
  const aiApplicationPrimaryLabel = section.querySelector("[data-xzm-app-primary-label]");
  const aiApplicationCurrentTitle = section.querySelector("[data-xzm-app-current-title]");

  const activateAiApplication = (applicationNumber, moveFocus = false) => {
    const option = aiApplicationOptions.find((button) => button.dataset.xzmAppOption === String(applicationNumber));
    if (!option || !aiApplicationPrimary || !aiApplicationPrimaryImage) return;

    const number = String(option.dataset.xzmAppOption).padStart(2, "0");
    const title = option.dataset.xzmAppTitle || "业务应用";
    const source = option.dataset.xzmAppSrc || option.querySelector("img")?.src;
    const alt = option.dataset.xzmAppAlt || option.querySelector("img")?.alt || title;
    const caption = `业务应用 ${number} · ${title}`;

    aiApplicationOptions.forEach((button) => {
      const isActive = button === option;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
      button.setAttribute("aria-label", isActive ? `当前主图：${title}` : `切换主图为${button.dataset.xzmAppTitle}业务应用`);
      const action = button.querySelector("em");
      if (action) action.textContent = isActive ? "当前主图" : "切换主图";
    });

    aiApplicationPrimary.classList.remove("is-image-selected");
    aiApplicationPrimary.removeAttribute("aria-pressed");
    aiApplicationPrimary.dataset.xzmZoomSrc = source;
    aiApplicationPrimary.dataset.xzmZoomCaption = caption;
    aiApplicationPrimary.setAttribute("aria-label", `放大查看${title}业务主视觉`);
    aiApplicationPrimaryImage.src = source;
    aiApplicationPrimaryImage.alt = alt;
    if (aiApplicationPrimaryLabel) aiApplicationPrimaryLabel.textContent = `${number} / ${title} · 点击放大 ↗`;
    if (aiApplicationCurrentTitle) aiApplicationCurrentTitle.textContent = title;

    aiApplicationPrimary.classList.remove("is-switching");
    void aiApplicationPrimary.offsetWidth;
    aiApplicationPrimary.classList.add("is-switching");
    if (moveFocus) option.focus();
  };

  aiApplicationOptions.forEach((button, index) => {
    button.addEventListener("click", () => activateAiApplication(button.dataset.xzmAppOption));
    button.addEventListener("keydown", (event) => {
      let nextIndex = index;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (index + 1) % aiApplicationOptions.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (index - 1 + aiApplicationOptions.length) % aiApplicationOptions.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = aiApplicationOptions.length - 1;
      else return;

      event.preventDefault();
      activateAiApplication(aiApplicationOptions[nextIndex].dataset.xzmAppOption, true);
    });
  });
  activateAiApplication(4);

  const setupHorizontalCarousel = ({ railSelector, itemSelector, countSelector, prevSelector, nextSelector }) => {
    const rail = section.querySelector(railSelector);
    const items = [...section.querySelectorAll(itemSelector)];
    const count = section.querySelector(countSelector);
    if (!rail || !items.length) return null;

    const state = { index: 0, dragged: false };
    const render = (shouldScroll = false) => {
      items.forEach((item, index) => {
        const isActive = index === state.index;
        item.classList.toggle("is-active", isActive);
        item.classList.toggle("is-image-selected", isActive);
        item.setAttribute("aria-current", isActive ? "true" : "false");
        item.setAttribute("aria-pressed", String(isActive));
      });
      if (count) count.textContent = String(state.index + 1).padStart(2, "0");
      if (shouldScroll) {
        const item = items[state.index];
        const railRect = rail.getBoundingClientRect();
        const itemRect = item.getBoundingClientRect();
        const left = rail.scrollLeft + itemRect.left - railRect.left - Math.max(0, (rail.clientWidth - item.clientWidth) / 2);
        rail.scrollTo({ left, behavior: reducedMotionQuery.matches ? "auto" : "smooth" });
      }
    };

    const setIndex = (index, shouldScroll = true) => {
      state.index = (index + items.length) % items.length;
      render(shouldScroll);
    };

    section.querySelector(prevSelector)?.addEventListener("click", () => setIndex(state.index - 1));
    section.querySelector(nextSelector)?.addEventListener("click", () => setIndex(state.index + 1));

    let startX = 0;
    let startY = 0;
    let startScrollLeft = 0;
    rail.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      state.dragged = false;
      startX = event.clientX;
      startY = event.clientY;
      startScrollLeft = rail.scrollLeft;
      rail.classList.add("is-dragging");
    });
    rail.addEventListener("pointermove", (event) => {
      if (!rail.classList.contains("is-dragging")) return;
      const distance = event.clientX - startX;
      if (Math.abs(distance) > 8 && Math.abs(distance) > Math.abs(event.clientY - startY) * 1.25 && !state.dragged) {
        state.dragged = true;
        stopTabAutoplay();
        rail.setPointerCapture?.(event.pointerId);
      }
      if (state.dragged) rail.scrollLeft = startScrollLeft - distance;
    });
    const finishDrag = (event) => {
      if (!rail.classList.contains("is-dragging")) return;
      const wasDragged = state.dragged;
      rail.classList.remove("is-dragging");
      if (rail.hasPointerCapture?.(event.pointerId)) rail.releasePointerCapture(event.pointerId);
      if (!wasDragged) return;
      const railCenter = rail.scrollLeft + rail.clientWidth / 2;
      let nearest = 0;
      let nearestDistance = Infinity;
      items.forEach((item, index) => {
        const itemCenter = item.offsetLeft + item.clientWidth / 2;
        const distance = Math.abs(itemCenter - railCenter);
        if (distance < nearestDistance) {
          nearest = index;
          nearestDistance = distance;
        }
      });
      setIndex(nearest);
      window.setTimeout(() => { state.dragged = false; }, 0);
    };
    rail.addEventListener("pointerup", finishDrag);
    rail.addEventListener("pointercancel", finishDrag);
    render();
    return { rail, items, state, setIndex };
  };

  const brandCarousel = setupHorizontalCarousel({
    railSelector: "[data-xzm-brand-carousel]",
    itemSelector: "[data-xzm-brand-item]",
    countSelector: "[data-xzm-brand-count]",
    prevSelector: "[data-xzm-brand-prev]",
    nextSelector: "[data-xzm-brand-next]",
  });

  const applicationCarousel = setupHorizontalCarousel({
    railSelector: "[data-xzm-carousel]",
    itemSelector: "[data-xzm-carousel-item]",
    countSelector: "[data-xzm-carousel-count]",
    prevSelector: "[data-xzm-carousel-prev]",
    nextSelector: "[data-xzm-carousel-next]",
  });

  const lightbox = section.querySelector("[data-xzm-lightbox]");
  const lightboxImage = section.querySelector("[data-xzm-lightbox-image]");
  const lightboxCaption = section.querySelector("[data-xzm-lightbox-caption]");
  let lastFocusedElement = null;

  const openLightbox = (trigger) => {
    if (!lightbox || !lightboxImage || !trigger?.dataset.xzmZoomSrc) return;
    lastFocusedElement = trigger;
    lightboxImage.src = trigger.dataset.xzmZoomSrc;
    lightboxImage.alt = trigger.dataset.xzmZoomCaption || trigger.querySelector("img")?.alt || "小招猫AIGC项目图片";
    if (lightboxCaption) lightboxCaption.textContent = trigger.dataset.xzmZoomCaption || "";
    lightbox.hidden = false;
    document.body.classList.add("xzm-lightbox-open");
    document.dispatchEvent(new CustomEvent("portfolio:overlaychange", { detail: { source: "aigc", open: true } }));
    lightbox.querySelector(".xzm-lightbox__close")?.focus();
  };

  const closeLightbox = () => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.classList.remove("xzm-lightbox-open");
    document.dispatchEvent(new CustomEvent("portfolio:overlaychange", { detail: { source: "aigc", open: false } }));
    lightboxImage?.removeAttribute("src");
    lastFocusedElement?.focus();
  };

  const selectImage = (trigger) => {
    if (!trigger) return;

    const panel = trigger.closest("[data-xzm-panel]") || section;
    panel.querySelectorAll("[data-xzm-zoom-src]").forEach((item) => {
      const isSelected = item === trigger;
      item.classList.toggle("is-image-selected", isSelected);
      item.setAttribute("aria-pressed", String(isSelected));
    });
  };

  const syncCarouselSelection = (carouselItem) => {
    if (!carouselItem) return true;

    const isBrandItem = carouselItem.hasAttribute("data-xzm-brand-item");
    const controller = isBrandItem ? brandCarousel : applicationCarousel;
    if (!controller || controller.state.dragged) {
      if (controller) controller.state.dragged = false;
      return false;
    }

    const itemIndex = Number(isBrandItem ? carouselItem.dataset.xzmBrandItem : carouselItem.dataset.xzmCarouselItem);
    // 单击更新选中态、计数，并将当前素材轻移到浏览中心。
    controller.setIndex(itemIndex, true);
    return true;
  };

  section.addEventListener("click", (event) => {
    const zoomTrigger = event.target.closest("[data-xzm-zoom-src]");
    if (!zoomTrigger) return;

    const carouselItem = zoomTrigger.matches("[data-xzm-carousel-item], [data-xzm-brand-item]")
      ? zoomTrigger
      : null;
    if (!syncCarouselSelection(carouselItem)) return;
    if (!zoomTrigger.hasAttribute("data-xzm-app-primary")) selectImage(zoomTrigger);
    if (zoomTrigger.hasAttribute("data-xzm-open-lightbox")) openLightbox(zoomTrigger);
  });

  section.addEventListener("dblclick", (event) => {
    const zoomTrigger = event.target.closest("[data-xzm-zoom-src]");
    if (!zoomTrigger) return;

    event.preventDefault();
    const carouselItem = zoomTrigger.matches("[data-xzm-carousel-item], [data-xzm-brand-item]")
      ? zoomTrigger
      : null;
    if (!syncCarouselSelection(carouselItem)) return;
    if (!zoomTrigger.hasAttribute("data-xzm-app-primary")) selectImage(zoomTrigger);
    openLightbox(zoomTrigger);
  });

  section.querySelectorAll("[data-xzm-lightbox-close]").forEach((button) => button.addEventListener("click", closeLightbox));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeLightbox();
  });
})();
