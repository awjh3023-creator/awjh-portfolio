(() => {
  const section = document.querySelector('[data-td-case]');
  if (!section) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopMotionQuery = window.matchMedia('(min-width: 761px)');
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const range = (value, start, end) => clamp((value - start) / (end - start));

  let transitionFrame = 0;
  let transitionNearViewport = true;
  let lastTransitionProgress = null;
  let transitionScrollRange = null;
  const renderTransition = () => {
    transitionFrame = 0;
    if (section.dataset.screenHandoff === 'true') return;
    if (document.hidden) return;

    const forceSettled = reducedMotionQuery.matches || !desktopMotionQuery.matches;
    const rect = forceSettled ? null : section.getBoundingClientRect();
    if (rect) transitionScrollRange = { start: rect.top + window.scrollY - window.innerHeight, distance: Math.max(window.innerHeight, 1) * .92 };
    const progress = forceSettled ? 1 : clamp((window.innerHeight - rect.top) / (Math.max(window.innerHeight, 1) * .92));
    const progressKey = forceSettled ? 'settled' : progress;
    if (progressKey === lastTransitionProgress) return;
    lastTransitionProgress = progressKey;
    const source = forceSettled ? 1 : range(progress, .06, .38);
    const visual = forceSettled ? 1 : range(progress, .24, .68);
    const copy = forceSettled ? 1 : range(progress, .43, .79);
    const tabsProgress = forceSettled ? 1 : range(progress, .66, .98);
    const sourceX = 50 + source * 20;

    section.style.setProperty('--td-entry', source.toFixed(4));
    section.style.setProperty('--td-source-x', `${sourceX.toFixed(3)}%`);
    section.style.setProperty('--td-copy-opacity', copy.toFixed(4));
    section.style.setProperty('--td-copy-y', `${(1 - copy) * 18}px`);
    section.style.setProperty('--td-story-opacity', visual.toFixed(4));
    section.style.setProperty('--td-story-y', `${(1 - visual) * 24}px`);
    section.style.setProperty('--td-visual-opacity', visual.toFixed(4));
    section.style.setProperty('--td-visual-y', `${(1 - visual) * 28}px`);
    section.style.setProperty('--td-visual-scale', `${(.965 + visual * .035).toFixed(4)}`);
    section.style.setProperty('--td-tabs-opacity', tabsProgress.toFixed(4));
    section.style.setProperty('--td-tabs-y', `${(1 - tabsProgress) * 22}px`);
    section.classList.toggle('is-light-rail', !forceSettled && source < .52);
    section.classList.toggle('is-source-xzm', !forceSettled && source < .55);
    section.classList.toggle('is-settled', source > .96 && tabsProgress > .96);

  };

  const requestTransition = () => {
    if (lastTransitionProgress === 'settled') return;
    if (!transitionNearViewport && transitionScrollRange &&
        clamp((window.scrollY - transitionScrollRange.start) / transitionScrollRange.distance) === lastTransitionProgress) return;
    scheduleTransition();
  };

  const scheduleTransition = () => {
    if (document.hidden || transitionFrame) return;
    transitionFrame = window.requestAnimationFrame(renderTransition);
  };

  const refreshTransition = () => {
    lastTransitionProgress = null;
    scheduleTransition();
  };

  const transitionVisibility = new IntersectionObserver(([entry]) => {
    transitionNearViewport = entry.isIntersecting;
    scheduleTransition();
  }, { rootMargin: '200px 0px' });
  transitionVisibility.observe(section.querySelector('.td-one-screen__rail') || section);

  window.addEventListener('scroll', requestTransition, { passive: true });
  window.addEventListener('resize', refreshTransition, { passive: true });
  reducedMotionQuery.addEventListener?.('change', refreshTransition);
  desktopMotionQuery.addEventListener?.('change', refreshTransition);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && transitionFrame) {
      cancelAnimationFrame(transitionFrame);
      transitionFrame = 0;
    } else if (!document.hidden) refreshTransition();
  });

  const stages = {
    needs: {
      index: '01',
      name: '用户需求分析',
      kicker: '01 / PAGE LAYOUT',
      title: '把现有数据组织成可连续阅读的信息分区。',
      summary: '从源文件标注中提取主要信息区、两侧分析区与区域下钻方式。',
      evidence: [
        {
          label: '主要信息区',
          copy: '地图作为导览入口，承载全国业务与区域分布。',
          meta: '信息框架 · 全国总览 / 区域分布',
          anchor: { x: 62, y: 53 }
        },
        {
          label: '两侧信息区',
          copy: '左侧集中客户分析，右侧呈现财资业务指标。',
          meta: '数据分区 · 客户分析 / 财资指标',
          anchor: { x: 87, y: 52 }
        },
        {
          label: '阅读与下钻',
          copy: '从总览进入区域，单击切省，双击继续查看省内分行。',
          meta: '交互路径 · 总览 / 省份 / 分行',
          anchor: { x: 61, y: 82 }
        }
      ],
      output: '页面布局、图表分布与区域下钻路径',
      caption: '用原图证据说明主要信息区、两侧分析区与下钻关系。',
      image: './assets/treasury/process-needs.png?media=20261004',
      alt: '财资云数据驾驶舱用户需求与页面布局分析'
    },
    architecture: {
      index: '02',
      name: '信息架构设计',
      kicker: '02 / STYLE EXPLORATION',
      title: '用金融视觉语言建立可信、克制的驾驶舱气质。',
      summary: '从色彩、金融图标和场景材质三个维度建立统一视觉语言。',
      evidence: [
        {
          label: '色彩策略',
          copy: '金色作为主色，橙色与银白辅助，避免大面积使用红色。',
          meta: '视觉规范 · 金色 / 橙色 / 银白',
          anchor: { x: 80, y: 18 }
        },
        {
          label: '金融元素',
          copy: '金币质感图标统一客户总量、新增、净增与流失指标。',
          meta: '指标语义 · 总量 / 新增 / 净增 / 流失',
          anchor: { x: 80, y: 46 }
        },
        {
          label: '场景氛围',
          copy: '暗色地形、悬浮地图、光感地标与FUI元素共同建立空间层次。',
          meta: '空间表达 · 地形 / 地标 / FUI',
          anchor: { x: 34, y: 49 }
        }
      ],
      output: '色彩、图标、材质与空间氛围规范',
      caption: '用源文件中的色板、图标与场景素材解释视觉方向的形成。',
      image: './assets/treasury/process-architecture.png?media=20261004',
      alt: '财资云数据驾驶舱信息架构与视觉语义设计'
    },
    components: {
      index: '03',
      name: 'UI组件体系',
      kicker: '03 / COMPONENT SYSTEM',
      title: '把复杂数据沉淀为统一、可复用的组件体系。',
      summary: '让趋势、对比、结构与实时事件使用稳定的数据表达方式。',
      evidence: [
        {
          label: '趋势组件',
          copy: '折线图与面积图统一表达新增、净增和流失趋势。',
          meta: '趋势判断 · 折线图 / 面积图',
          anchor: { x: 30, y: 20 }
        },
        {
          label: '对比组件',
          copy: '柱状图与横向排行支持资产、区域和版本之间的快速比较。',
          meta: '横向比较 · 柱状图 / 排行榜',
          anchor: { x: 58, y: 55 }
        },
        {
          label: '结构与事件',
          copy: '环图、指标卡和实时表格分别呈现占比、总量与业务事件。',
          meta: '结构监控 · 环图 / 指标卡 / 实时表格',
          anchor: { x: 80, y: 42 }
        }
      ],
      output: '沉淀可复用的数据驾驶舱组件体系',
      caption: '图表不是装饰，而是承担比较、趋势、结构与异常识别的组件。',
      image: './assets/treasury/process-components.png?media=20261004',
      alt: '财资云数据驾驶舱图表与UI组件体系'
    },
    final: {
      index: '04',
      name: '数据驾驶舱落地',
      kicker: '04 / DELIVERY',
      title: '把分散指标汇总成全国经营监控与决策入口。',
      summary: '最终界面把经营总览、区域监控和异常定位组织成连续决策路径。',
      evidence: [
        {
          label: '经营总览',
          copy: '顶部集中展示客户总数、新增、净增与流失四项核心指标。',
          meta: '核心指标 · 总量 / 新增 / 净增 / 流失',
          anchor: { x: 51, y: 15 }
        },
        {
          label: '区域监控',
          copy: '全国地图承载业务节点、区域分布与分行详情入口。',
          meta: '区域经营 · 节点 / 分布 / 分行',
          anchor: { x: 50, y: 52 }
        },
        {
          label: '异常定位',
          copy: '左看客户趋势与资产分布，右看版本、分行排行和实时事件。',
          meta: '异常识别 · 趋势 / 排行 / 实时事件',
          anchor: { x: 87, y: 51 }
        }
      ],
      output: '形成“总览—趋势—区域—事件”的决策路径',
      caption: '选择画面中的业务节点，查看每个数据模块承担的决策意义。',
      image: './assets/treasury/treasury-dashboard.png?media=20261004',
      alt: '财资云实时经营数据驾驶舱最终界面'
    }
  };

  const tabs = [...section.querySelectorAll('[data-td-stage]')];
  const visual = section.querySelector('[data-td-visual]');
  const process = section.querySelector('.td-one-screen__process');
  const stageImage = section.querySelector('[data-td-stage-image]');
  const finalSignals = section.querySelector('[data-td-final-signals]');
  const panel = section.querySelector('#td-stage-view');
  const evidenceItems = [...section.querySelectorAll('[data-td-evidence-index]')];
  const evidenceLayer = section.querySelector('[data-td-evidence-layer]');
  const evidenceHotspots = [...section.querySelectorAll('[data-td-evidence-hotspot]')];
  const zoomButton = section.querySelector('[data-td-zoom]');
  const fields = {
    index: section.querySelector('[data-td-stage-index]'),
    name: section.querySelector('[data-td-stage-name]'),
    summary: section.querySelector('[data-td-stage-summary]'),
    kicker: section.querySelector('[data-td-process-kicker]'),
    title: section.querySelector('[data-td-process-title]'),
    output: section.querySelector('[data-td-process-output]'),
    caption: section.querySelector('[data-td-stage-caption]')
  };

  const signalNote = section.querySelector('[data-td-signal-note]');
  const signalButtons = [...section.querySelectorAll('[data-td-signal]')];
  const signalFields = {
    kicker: section.querySelector('[data-td-signal-kicker]'),
    title: section.querySelector('[data-td-signal-title]'),
    copy: section.querySelector('[data-td-signal-copy]')
  };
  const signalContent = {
    trend: {
      kicker: '01 / CUSTOMER GROWTH',
      title: '客户增长趋势',
      copy: '把新增、净增与流失放在同一时间轴，帮助管理者判断增长质量。'
    },
    region: {
      kicker: '02 / REGIONAL CONTRIBUTION',
      title: '区域贡献度',
      copy: '将业务节点、区域贡献与异常状态关联，帮助管理者快速确定关注区域。'
    },
    efficiency: {
      kicker: '03 / OPERATION EFFICIENCY',
      title: '运营效率',
      copy: '通过区域排行、产品使用与实时事件，识别运营效率变化及行动优先级。'
    }
  };

  let activeStage = 'needs';
  let renderedStage = 'needs';
  let stageRevision = 0;
  let stageSwapTimer = 0;
  let stageSettleTimer = 0;
  let stageVisualTimer = 0;
  let stageEnterFrame = 0;

  const COPY_EXIT_MS = 150;
  const COPY_ENTER_MS = 260;

  const setEvidenceHighlight = (index = null) => {
    if (renderedStage === 'final') index = null;
    evidenceItems.forEach((item, itemIndex) => item.classList.toggle('is-active', itemIndex === index));
    evidenceLayer?.classList.toggle('has-active', index !== null);
    evidenceHotspots.forEach((hotspot, hotspotIndex) => hotspot.classList.toggle('is-active', hotspotIndex === index));
  };

  const renderEvidenceMarkers = (name = renderedStage) => {
    const item = stages[name];
    const shouldShow = name !== 'final';
    section.classList.toggle('is-final-stage', !shouldShow);
    evidenceItems.forEach((evidenceItem) => {
      evidenceItem.tabIndex = shouldShow ? 0 : -1;
    });
    if (evidenceLayer) evidenceLayer.hidden = !shouldShow;

    evidenceHotspots.forEach((hotspot, index) => {
      const anchor = item?.evidence?.[index]?.anchor;
      hotspot.hidden = !shouldShow || !anchor;
      if (!anchor) return;
      hotspot.style.setProperty('--td-anchor-x', `${anchor.x}%`);
      hotspot.style.setProperty('--td-anchor-y', `${anchor.y}%`);
      const marker = hotspot.querySelector('i');
      if (marker) marker.textContent = String(index + 1).padStart(2, '0');
    });

    setEvidenceHighlight(null);
  };

  const closeSignal = () => {
    signalButtons.forEach((button) => {
      button.classList.remove('is-active');
      button.setAttribute('aria-pressed', 'false');
    });
    if (signalNote) signalNote.hidden = true;
  };

  const showSignal = (name, trigger) => {
    const item = signalContent[name];
    if (!item || !signalNote) return;

    const isCurrent = trigger.classList.contains('is-active') && !signalNote.hidden;
    if (isCurrent) {
      closeSignal();
      return;
    }

    signalButtons.forEach((button) => {
      const isActive = button === trigger;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });

    signalFields.kicker.textContent = item.kicker;
    signalFields.title.textContent = item.title;
    signalFields.copy.textContent = item.copy;
    signalNote.hidden = false;
  };

  const applyStageContent = (name) => {
    const item = stages[name];
    if (!item) return;

    Object.entries(fields).forEach(([key, node]) => {
      if (node) node.textContent = item[key];
    });

    evidenceItems.forEach((itemNode, index) => {
      const evidence = item.evidence?.[index];
      if (!evidence) return;
      const label = itemNode.querySelector('[data-td-evidence-label]');
      const copy = itemNode.querySelector('[data-td-evidence-copy]');
      const meta = itemNode.querySelector('[data-td-evidence-meta]');
      if (label) label.textContent = evidence.label;
      if (copy) copy.textContent = evidence.copy;
      if (meta) meta.textContent = evidence.meta;
    });

    if (stageImage) {
      stageImage.src = item.image;
      stageImage.alt = item.alt;
    }

    if (zoomButton) zoomButton.setAttribute('aria-label', `放大查看${item.name}原图`);
    renderedStage = name;
    renderEvidenceMarkers(name);

    if (finalSignals) finalSignals.hidden = name !== 'final';
    if (panel) {
      panel.textContent = `当前展示：${item.name}`;
      panel.setAttribute('aria-labelledby', `td-tab-${name}`);
    }
  };

  const activateStage = (name, moveFocus = false) => {
    const item = stages[name];
    const nextTab = tabs.find((tab) => tab.dataset.tdStage === name);
    if (!item || !nextTab) return;

    if (name === activeStage) {
      if (moveFocus) nextTab.focus();
      return;
    }

    const revision = ++stageRevision;
    window.clearTimeout(stageSwapTimer);
    window.clearTimeout(stageSettleTimer);
    window.clearTimeout(stageVisualTimer);
    window.cancelAnimationFrame(stageEnterFrame);
    activeStage = name;
    closeSignal();

    tabs.forEach((tab) => {
      const isActive = tab === nextTab;
      tab.classList.toggle('is-active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
    });

    if (moveFocus) nextTab.focus();

    if (reducedMotionQuery.matches) {
      section.classList.remove('is-copy-leaving', 'is-copy-entering');
      visual?.classList.remove('is-switching');
      process?.setAttribute('aria-busy', 'false');
      applyStageContent(name);
      return;
    }

    process?.setAttribute('aria-busy', 'true');
    section.classList.remove('is-copy-entering');
    section.classList.add('is-copy-leaving');
    visual?.classList.add('is-switching');

    stageSwapTimer = window.setTimeout(() => {
      if (revision !== stageRevision) return;

      section.classList.add('is-copy-entering');
      section.classList.remove('is-copy-leaving');
      applyStageContent(name);

      stageVisualTimer = window.setTimeout(() => {
        if (revision !== stageRevision) return;
        visual?.classList.remove('is-switching');
      }, 90);

      // Lock the new copy at its entrance position for one frame, then reveal it.
      void section.offsetWidth;
      stageEnterFrame = window.requestAnimationFrame(() => {
        if (revision !== stageRevision) return;
        section.classList.remove('is-copy-entering');
        stageSettleTimer = window.setTimeout(() => {
          if (revision !== stageRevision) return;
          process?.setAttribute('aria-busy', 'false');
        }, COPY_ENTER_MS);
      });
    }, COPY_EXIT_MS);
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateStage(tab.dataset.tdStage));
    tab.addEventListener('keydown', (event) => {
      let nextIndex = null;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') nextIndex = 0;
      if (event.key === 'End') nextIndex = tabs.length - 1;
      if (nextIndex === null) return;
      event.preventDefault();
      activateStage(tabs[nextIndex].dataset.tdStage, true);
    });
  });

  evidenceItems.forEach((item, index) => {
    item.addEventListener('pointerenter', () => setEvidenceHighlight(index));
    item.addEventListener('pointerleave', () => setEvidenceHighlight(null));
    item.addEventListener('focus', () => setEvidenceHighlight(index));
    item.addEventListener('blur', () => setEvidenceHighlight(null));
  });

  const lightbox = section.querySelector('[data-td-lightbox]');
  const lightboxImage = section.querySelector('[data-td-lightbox-image]');
  const lightboxCaption = section.querySelector('[data-td-lightbox-caption]');
  const lightboxClose = section.querySelector('.td-one-screen__lightbox-close');
  let lightboxReturnFocus = null;

  const openLightbox = () => {
    const item = stages[renderedStage];
    if (!item || !lightbox || !lightboxImage) return;
    lightboxReturnFocus = document.activeElement;
    lightboxImage.src = item.image;
    lightboxImage.alt = item.alt;
    if (lightboxCaption) lightboxCaption.textContent = `${item.index} · ${item.name}`;
    lightbox.hidden = false;
    document.body.classList.add('td-lightbox-open');
    lightboxClose?.focus();
  };

  const closeLightbox = () => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.classList.remove('td-lightbox-open');
    lightboxImage?.removeAttribute('src');
    lightboxReturnFocus?.focus?.();
  };

  zoomButton?.addEventListener('click', openLightbox);
  section.querySelectorAll('[data-td-lightbox-close]').forEach((button) => button.addEventListener('click', closeLightbox));
  lightbox?.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    lightboxClose?.focus();
  });

  signalButtons.forEach((button) => {
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => showSignal(button.dataset.tdSignal, button));
  });

  section.querySelector('[data-td-signal-close]')?.addEventListener('click', closeSignal);
  visual?.addEventListener('click', (event) => {
    if (signalNote?.hidden || event.target.closest('[data-td-signal], [data-td-signal-note]')) return;
    closeSignal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    closeSignal();
    closeLightbox();
  });

  const alignToCase = () => {
    if (window.location.hash !== '#case-treasury-dashboard') return;
    const root = document.documentElement;
    const previousScrollBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    section.scrollIntoView({ block: 'start', behavior: 'auto' });
    root.style.scrollBehavior = previousScrollBehavior;
    requestTransition();
  };

  window.addEventListener('hashchange', alignToCase);
  window.addEventListener('load', () => {
    window.setTimeout(alignToCase, 120);
    window.setTimeout(requestTransition, 180);
  }, { once: true });

  if (window.location.hash === '#case-treasury-dashboard') {
    window.setTimeout(alignToCase, 0);
  }

  applyStageContent(activeStage);
  renderTransition();
})();
