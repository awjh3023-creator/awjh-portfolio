(() => {
  const root = document.querySelector("[data-crm-case]");
  if (!root) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const qaPreviewMode = new URLSearchParams(location.search).get("crm");
  const posterOnly = qaPreviewMode === "poster";
  const assetBase = "./assets/crm-archive";
  const videoBase = "./assets/crm-videos";

  const makeSlide = (source, label, width, height, extension = "png", options = {}) => {
    const stem = String(source).replace(".", "-");
    return {
      source: String(source),
      label,
      src: `${assetBase}/full/crm-${stem}.${options.publicExtension || extension}`,
      thumb: `${assetBase}/thumbs/crm-${stem}.webp?media=20261004`,
      alt: options.alt || `招商银行对公CRM作品集第${source}张：${label}`,
      width,
      height,
    };
  };

  // 四张原章节Banner（08、18.1、32、39）已经由视频与网页文字替代，避免重复展示。
  const groups = [
    {
      id: "context", number: "00", title: "项目脉络", kicker: "PROJECT CONTEXT",
      problem: "原系统跨端信息与任务入口分散，改版前需要先还原客户经理的真实工作路径。",
      strategy: "从项目背景、用户研究与设计目标建立统一基线，再进入四个真实业务章节。",
      evidence: "原作品第04—07张 · 4张详情", tags: ["PROJECT CONTEXT", "USER RESEARCH", "DESIGN GOALS"],
      slides: [
        makeSlide(4, "产品与跨端全景", 3840, 2160), makeSlide(5, "项目与改版背景", 1920, 1080),
        makeSlide(6, "用户研究与定义阶段", 1920, 1080, "jpg"), makeSlide(7, "四项设计目标", 1920, 1080, "jpg"),
      ],
    },
    {
      id: "workbench", number: "01", title: "工作台效率", kicker: "DATA WORKBENCH",
      problem: "首页框架、日程、任务和客户动态缺少统一层级，客户经理需要在多个入口间切换。",
      strategy: "围绕任务优先级重构工作台与导航，把关键反馈前置，并建立桌面端与移动端的一致映射。",
      evidence: "原作品第09—18张 · 10张详情", tags: ["INFORMATION ARCHITECTURE", "TASK FLOW", "CROSS-PLATFORM"],
      slides: [
        makeSlide(9, "框架与信息层级", 1920, 1078), makeSlide(10, "工作台长页方案", 1920, 2760, "jpg"),
        makeSlide(11, "日历与工作台", 1920, 1077), makeSlide(12, "日程与业务反馈", 1920, 1077),
        makeSlide(13, "信息整合与数据追踪", 1920, 2137), makeSlide(14, "图标与视觉语言", 1920, 1078),
        makeSlide(15, "移动端工作台", 1920, 1078), makeSlide(16, "新手引导与任务反馈", 1920, 1078),
        makeSlide(17, "空状态与IP体验", 1920, 1077), makeSlide(18, "线索运营效率", 1920, 1078),
      ],
    },
    {
      id: "leads", number: "02", title: "线索管理", kicker: "LEAD MANAGEMENT",
      problem: "旧版线索页面字段拥挤、浏览密度单一，复杂筛选与详情阅读缺少连续路径。",
      strategy: "以沉浸式双面板、三档列表密度、高级筛选和详情视觉动线串联完整线索处理过程。",
      evidence: "原作品第19—31张 · 13张详情", tags: ["DATA DENSITY", "ADVANCED FILTER", "DETAIL VIEW"],
      slides: [
        makeSlide(19, "旧版线索页面", 1920, 1078), makeSlide(20, "沉浸式线索查看", 1920, 1078),
        makeSlide(21, "列表密度", 1920, 1078), makeSlide(22, "浏览与操作效率", 1920, 1078),
        makeSlide(23, "字段状态与标签", 1920, 1078), makeSlide(24, "移动线索卡片", 1920, 1077),
        makeSlide(25, "线索查找入口", 1920, 1078), makeSlide(26, "高级筛选", 1920, 1078),
        makeSlide(27, "移动筛选", 1920, 1078), makeSlide(28, "详情视觉动线", 1920, 1078),
        makeSlide(29, "附件与文档浏览", 1920, 1077), makeSlide(30, "图标与多格式识别", 1920, 1078),
        makeSlide(31, "组件与设计规范", 1920, 1078),
      ],
    },
    {
      id: "forms", number: "03", title: "营销录入与洞察", kicker: "MARKETING WORKFLOW",
      problem: "营销表单层级长、输入项多、状态反馈分散，录入过程容易产生理解与操作成本。",
      strategy: "通过信息分组、锚点定位、智能输入、条件复用与就近反馈降低复杂业务表单的负担。",
      evidence: "原作品第33—38张 · 6张详情", tags: ["FORM DESIGN", "SMART INPUT", "ERROR PREVENTION"],
      slides: [
        makeSlide(33, "表单改版概览", 1920, 1077), makeSlide(34, "新旧表单对比", 1920, 1078),
        makeSlide(35, "表单结构长页", 1920, 2237, "jpg"), makeSlide(36, "表单输入与配置", 1920, 1629, "jpg"),
        makeSlide(37, "操作效率与防错", 1920, 1078), makeSlide(38, "任务健康与提醒", 1920, 1078),
      ],
    },
    {
      id: "analytics", number: "04", title: "经营洞察", kicker: "DATA INSIGHT",
      problem: "客户、触点与经营数据分散，客户经理难以在同一视角下判断业务状态。",
      strategy: "整合内外部数据与分层指标，通过移动端排名和荣誉激励，帮助客户经理识别经营表现与下一步行动。",
      evidence: "原作品第40—44张 · 5张详情", tags: ["DATA VISUALIZATION", "MOBILE INSIGHT", "VALIDATION"],
      slides: [
        makeSlide(40, "经营数据洞察", 1920, 1078), makeSlide(41, "数据视觉与图表", 1920, 1078),
        makeSlide(42, "移动经营排名", 1920, 1078), makeSlide(43, "荣誉与激励", 1920, 1078),
        makeSlide(44, "设计验证", 1920, 1078),
      ],
    },
    {
      id: "treasury", number: "R", title: "财资云经营大屏", kicker: "RELATED B2B CASE",
      problem: "这六张属于独立的财资云经营大屏项目，不应被误写为招商银行CRM的第五章节。",
      strategy: "保持原始顺序与视觉完整性，作为关联B端案例单独收录。",
      evidence: "原作品第45—50张 · 6张详情", tags: ["DASHBOARD", "DATA VISUALIZATION", "RELATED CASE"],
      slides: [
        makeSlide(45, "财资云项目封面", 1920, 1077), makeSlide(46, "大屏界面展示", 1920, 1078),
        makeSlide(47, "页面布局结构", 1920, 1078), makeSlide(48, "视觉风格探索", 1920, 1079),
        makeSlide(49, "界面细节集合", 1920, 1079),
        makeSlide(50, "项目结束页（公开版）", 1920, 1079, "png", { publicExtension: "jpg", alt: "财资云经营大屏项目结束页，公开版已隐藏私人联系方式和二维码" }),
      ],
    },
  ];

  const chapters = [
    {
      id: "workbench", number: "01", headline: "高效读取数据，<br><em>提高</em>客户经理任务处理<em>效率</em>",
      summary: "以高频任务效率为起点，重组数据读取、待办处理和跨端协同，让客户经理更快进入业务判断。",
      video: `${videoBase}/chapter-01-browser.mp4?media=20261004`, poster: `${videoBase}/posters/chapter-01.png?media=20261004`,
    },
    {
      id: "leads", number: "02", headline: "优化线索的精细化查找，<br>营销触达<em>更准确</em>",
      summary: "围绕高频检索与营销触达，重组筛选、定位、保存和复用路径，减少复杂列表中的反复操作。",
      video: `${videoBase}/chapter-02-browser.mp4?media=20261004`, poster: `${videoBase}/posters/chapter-02.png?media=20261004`,
    },
    {
      id: "forms", number: "03", headline: "提高表单<em>录入效率</em>，助力营销推广获客<br>洞察营销过程，驱动业绩增长",
      summary: "将复杂营销信息拆分为连续的录入、校验与反馈步骤，降低字段理解与重复操作成本，并支撑推广获客与过程洞察。",
      video: `${videoBase}/chapter-03-browser.mp4?media=20261004`, poster: `${videoBase}/posters/chapter-03.png?media=20261004`,
    },
    {
      id: "analytics", number: "04", headline: "多维度服务数据分析，<br><em>提高</em>客户经理<em>服务质量</em>",
      summary: "通过分层指标、移动排名与荣誉激励，帮助客户经理快速识别经营表现与行动机会。",
      video: `${videoBase}/chapter-04-browser.mp4?media=20261004`, poster: `${videoBase}/posters/chapter-04.png?media=20261004`,
    },
  ];


  const pad = (value) => String(value).padStart(2, "0");
  const wrap = (value, length) => (value + length) % length;
  const setText = (node, value) => { if (node) node.textContent = value; };
  const isLong = (slide) => slide.height / slide.width > 1.05;
  const chapterCards = [...root.querySelectorAll("[data-crm-chapter-card]")];
  const detail = root.querySelector("[data-crm-detail]");
  const dialog = detail?.querySelector("[role='dialog']") || detail?.querySelector("aside");
  const track = root.querySelector("[data-crm-reader-track]");
  const carousel = root.querySelector("[data-crm-reader-carousel]");
  const previousButton = root.querySelector("[data-crm-reader-prev]");
  const nextButton = root.querySelector("[data-crm-reader-next]");
  const overviewToggle = root.querySelector("[data-crm-reader-overview-toggle]");
  const overview = root.querySelector("[data-crm-reader-overview]");
  const overviewList = root.querySelector("[data-crm-reader-overview-list]");
  const originalLink = root.querySelector("[data-crm-reader-original]");
  const directory = root.querySelector("[data-crm-directory]");
  const directoryList = root.querySelector("[data-crm-directory-list]");
  const nodes = {
    kicker: root.querySelector("[data-crm-detail-kicker]"),
    title: root.querySelector("[data-crm-detail-title]"),
    count: root.querySelector("[data-crm-reader-count]"),
    slideTitle: root.querySelector("[data-crm-reader-slide-title]"),
    problem: root.querySelector("[data-crm-problem]"),
    strategy: root.querySelector("[data-crm-strategy]"),
    evidence: root.querySelector("[data-crm-evidence]"),
    tags: root.querySelector("[data-crm-tags]"),
  };

  let activeGroup = 1;
  let activeSlide = 0;
  let readerTrigger = null;
  let directoryTrigger = null;
  let overviewOpen = false;
  let caseVisible = true;
  let transitionTimer = 0;
  let navigationToken = 0;
  let wheelTotal = 0;
  let wheelTimer = 0;
  let gesture = null;

  let pageSuspended = false;
  const chapterPlayback = chapterCards.flatMap((card) => {
    const video = card.querySelector("video");
    return video ? [{ card, video, visible: false, wanted: false, version: 0, pending: false, blocked: false, prepared: false }] : [];
  });
  let chapterMediaPrepared = false;
  const wantsChapterVideo = (state) => state.prepared && state.visible && !pageSuspended
    && document.visibilityState === "visible" && !reduceMotion.matches && !posterOnly
    && (detail?.hidden ?? true) && (directory?.hidden ?? true);

  const syncChapterVideo = (state) => {
    const { video } = state;
    const wanted = wantsChapterVideo(state);
    if (wanted !== state.wanted) state.version += 1;
    state.wanted = wanted;
    video.dataset.crmPlaybackWanted = String(wanted);
    if (!wanted) {
      video.pause();
      video.dataset.crmPlayback = posterOnly ? "poster" : reduceMotion.matches ? "reduced-motion"
        : pageSuspended || document.visibilityState !== "visible" ? "background"
        : (detail && !detail.hidden) || (directory && !directory.hidden) ? "overlay" : "offscreen";
      return;
    }
    if (state.blocked) {
      video.dataset.crmPlayback = "awaiting-gesture";
      return;
    }
    if (state.pending) return;
    if (!video.paused) {
      video.dataset.crmPlayback = "playing";
      return;
    }
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    const version = state.version;
    state.pending = true;
    video.dataset.crmPlayback = "starting";
    // A pending play may settle after pause(), a tab switch, or a quick re-entry.
    const settled = (error) => {
      state.pending = false;
      if (error) {
        video.dataset.crmPlaybackError = error.name || "PlaybackError";
        state.blocked = error.name === "NotAllowedError";
      } else {
        delete video.dataset.crmPlaybackError;
      }
      if (!wantsChapterVideo(state)) {
        syncChapterVideo(state);
      } else if (state.blocked) {
        video.dataset.crmPlayback = "awaiting-gesture";
      } else if (version !== state.version) {
        syncChapterVideo(state);
      } else {
        video.dataset.crmPlayback = error ? "error" : video.paused ? "paused" : "playing";
      }
    };
    try {
      Promise.resolve(video.play()).then(() => settled(), settled);
    } catch (error) {
      settled(error);
    }
  };
  const syncChapterVideos = (refreshVisibility = false) => {
    root.dataset.crmReducedMotion = String(reduceMotion.matches);
    chapterPlayback.forEach((state) => {
      if (refreshVisibility) {
        const rect = state.card.getBoundingClientRect();
        state.visible = rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0
          && rect.top < innerHeight && rect.left < innerWidth;
      }
      syncChapterVideo(state);
    });
  };
  const prepareChapterMedia = () => {
    if (chapterMediaPrepared) return;
    chapterMediaPrepared = true;
    chapterPlayback.forEach((state, index) => {
      const { card, video } = state;
      const chapter = chapters[index];
      const poster = video.dataset.crmPoster || chapter?.poster;
      const source = video.dataset.crmSrc || chapter?.video;
      if (poster) {
        card.style.backgroundImage = `url("${poster}")`;
        card.style.backgroundPosition = "center";
        card.style.backgroundSize = "cover";
        video.poster = poster;
      }
      state.prepared = true;
      video.dataset.crmMediaPrepared = "true";
      if (!posterOnly && source && !video.getAttribute("src")) {
        video.src = source;
        video.load();
      }
    });
    syncChapterVideos(true);
    window.setTimeout(() => syncChapterVideos(true), 280);
  };
  chapterPlayback.forEach((state) => {
    const { video } = state;
    video.autoplay = false;
    video.removeAttribute("autoplay");
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.pause();
    ["loadeddata", "canplay"].forEach((event) => video.addEventListener(event, () => syncChapterVideo(state)));
    ["play", "playing"].forEach((event) => video.addEventListener(event, () => {
      if (!wantsChapterVideo(state)) syncChapterVideo(state);
      else if (event === "playing") video.dataset.crmPlayback = "playing";
    }));
    video.addEventListener("error", () => {
      video.dataset.crmPlaybackError = `MediaError:${video.error?.code || "unknown"}`;
      if (wantsChapterVideo(state)) video.dataset.crmPlayback = "error";
    });
    if (posterOnly) video.dataset.crmPlayback = "poster";
  });

  const fitButton = root.querySelector('[data-crm-reader-fit]');
  const widthButton = root.querySelector('[data-crm-reader-width]');
  const zoomInButton = root.querySelector('[data-crm-reader-zoom-in]');
  const zoomOutButton = root.querySelector('[data-crm-reader-zoom-out]');
  const zoomLabel = root.querySelector('[data-crm-reader-zoom]');
  const status = root.querySelector('[data-crm-reader-status]');
  const feedback = root.querySelector('[data-crm-reader-feedback]');
  const retryButton = root.querySelector('[data-crm-reader-retry]');
  const explanation = root.querySelector('[data-crm-reader-explanation]');
  const directoryDialog = directory?.querySelector('aside');
  const directoryScroll = root.querySelector('[data-crm-directory-scroll]');
  const directoryNav = root.querySelector('[data-crm-directory-nav]');
  let viewMode = 'fit';
  let zoom = 1;
  let currentItem = null;
  let currentViewport = null;
  let currentImage = null;
  let overlayPublished = false;
  const imageRequests = new Map();
  const isolation = new Map();

  const restoreIsolation = () => {
    isolation.forEach((before, node) => {
      node.inert = before.inert;
      if (before.ariaHidden === null) node.removeAttribute('aria-hidden');
      else node.setAttribute('aria-hidden', before.ariaHidden);
    });
    isolation.clear();
  };
  const syncOverlay = () => {
    const open = Boolean((detail && !detail.hidden) || (directory && !directory.hidden));
    restoreIsolation();
    const active = detail && !detail.hidden ? detail : directory && !directory.hidden ? directory : null;
    if (active) {
      for (let node = active; node?.parentElement?.children; node = node.parentElement) {
        [...node.parentElement.children].forEach((sibling) => {
          if (sibling === node || /^(SCRIPT|STYLE|LINK)$/.test(sibling.tagName)) return;
          isolation.set(sibling, { inert: sibling.inert, ariaHidden: sibling.getAttribute('aria-hidden') });
          sibling.inert = true;
          sibling.setAttribute('aria-hidden', 'true');
        });
      }
    }
    document.body.classList.toggle('crm-overlay-open', open);
    syncChapterVideos(true);
    // Publish only aggregate modal state: switching from the archive to the reader never emits false.
    if (open || overlayPublished) {
      document.dispatchEvent(new CustomEvent('portfolio:overlaychange', { detail: { source: 'crm', open } }));
      overlayPublished = open;
    }
  };

  const setStatus = (message, failed = false) => {
    setText(status, message);
    if (feedback) feedback.hidden = !message;
    if (retryButton) retryButton.hidden = !failed;
    detail?.classList.toggle('has-image-error', failed);
    if (message && !failed) detail?.setAttribute('aria-busy', 'true');
    else detail?.removeAttribute('aria-busy');
  };
  const loadImage = (src, retry = false) => {
    if (retry) imageRequests.delete(src);
    if (imageRequests.has(src)) return imageRequests.get(src);
    const promise = new Promise((resolve) => {
      const image = new Image();
      image.decoding = 'async';
      let settled = false;
      const finish = (loaded) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        if (!loaded) imageRequests.delete(src);
        resolve(loaded);
      };
      const timer = window.setTimeout(() => finish(false), 20000);
      image.onload = async () => {
        try { await image.decode?.(); } catch { /* Loaded image may still be displayed when decode is unsupported. */ }
        finish(true);
      };
      image.onerror = () => finish(false);
      image.src = src;
    });
    imageRequests.set(src, promise);
    return promise;
  };

  const updateView = (resetScroll = false) => {
    if (!currentItem || !currentImage || !currentViewport) return;
    const slide = groups[activeGroup]?.slides[activeSlide];
    if (!slide) return;
    currentItem.dataset.mode = viewMode;
    currentItem.dataset.zoomed = String(zoom > 1);
    detail.dataset.crmZoom = String(zoom);
    fitButton?.setAttribute('aria-pressed', String(viewMode === 'fit'));
    widthButton?.setAttribute('aria-pressed', String(viewMode === 'width'));
    setText(zoomLabel, `${Math.round(zoom * 100)}%`);
    if (zoomOutButton) zoomOutButton.disabled = zoom <= 1;
    if (zoomInButton) zoomInButton.disabled = zoom >= 3;
    // Explicit geometry avoids the intrinsic-size grid expansion that clipped 16:9 originals.
    const frameWidth = Math.max(1, currentViewport.clientWidth - 24);
    const frameHeight = Math.max(1, currentViewport.clientHeight - 24);
    const ratio = slide.width / slide.height;
    const baseWidth = viewMode === 'width' ? frameWidth : Math.min(frameWidth, frameHeight * ratio);
    currentImage.style.width = `${Math.round(baseWidth * zoom)}px`;
    currentImage.style.height = `${Math.round(baseWidth * zoom / ratio)}px`;
    currentImage.style.maxWidth = 'none';
    currentImage.style.maxHeight = 'none';
    if (resetScroll) currentViewport.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  };
  const resetView = () => {
    viewMode = isLong(groups[activeGroup].slides[activeSlide]) ? 'width' : 'fit';
    zoom = 1;
    updateView(true);
  };
  const updateOverviewSelection = () => {
    overviewList?.querySelectorAll('[data-slide-index]').forEach((button) => {
      const current = Number(button.dataset.slideIndex) === activeSlide;
      button.classList.toggle('is-active', current);
      if (current) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  };
  const updateCopy = () => {
    const group = groups[activeGroup];
    const slide = group?.slides[activeSlide];
    if (!slide) return;
    setText(nodes.count, `${activeSlide + 1} / ${group.slides.length}`);
    setText(nodes.slideTitle, slide.label);
    setText(root.querySelector('[data-crm-reader-source]'), `原作 ${pad(slide.source)}`);
    if (originalLink) {
      originalLink.href = slide.src;
      originalLink.target = '_blank';
      originalLink.rel = 'noreferrer';
      originalLink.setAttribute('aria-label', `打开原作${slide.source}：${slide.label}`);
    }
    previousButton?.setAttribute('aria-label', `上一页：${group.slides[wrap(activeSlide - 1, group.slides.length)].label}`);
    nextButton?.setAttribute('aria-label', `下一页：${group.slides[wrap(activeSlide + 1, group.slides.length)].label}`);
    detail.dataset.crmGroup = group.id;
    detail.dataset.crmSlide = slide.source;
    updateOverviewSelection();
  };
  const renderCurrent = () => {
    const slide = groups[activeGroup]?.slides[activeSlide];
    if (!slide || !track) return;
    currentItem = document.createElement('article');
    currentItem.className = 'crm-reader-slide';
    currentItem.dataset.stage = 'current';
    currentItem.dataset.slideIndex = String(activeSlide);
    currentItem.setAttribute('aria-current', 'page');
    currentItem.setAttribute('aria-hidden', 'false');
    currentViewport = document.createElement('div');
    currentViewport.className = 'crm-reader-slide__viewport';
    currentViewport.tabIndex = 0;
    currentViewport.setAttribute('aria-label', `${slide.label}，可滚动阅读图片细节`);
    currentImage = document.createElement('img');
    currentImage.src = slide.thumb;
    currentImage.alt = slide.alt;
    currentImage.width = slide.width;
    currentImage.height = slide.height;
    currentImage.draggable = false;
    currentImage.decoding = 'async';
    currentViewport.append(currentImage);
    currentItem.append(currentViewport);
    track.replaceChildren(currentItem);
    resetView();
  };
  const requestCurrent = async (retry = false) => {
    const token = ++navigationToken;
    const groupIndex = activeGroup;
    const slideIndex = activeSlide;
    const group = groups[groupIndex];
    const slide = group.slides[slideIndex];
    const image = currentImage;
    setStatus('正在加载原图…');
    const loaded = await loadImage(slide.src, retry);
    if (token !== navigationToken || detail.hidden || groupIndex !== activeGroup || slideIndex !== activeSlide || image !== currentImage) return;
    if (loaded) {
      image.src = slide.src;
      setStatus('');
      // Only neighbours of the successfully displayed page are prepared; no hidden image is ever rewritten.
      [wrap(slideIndex - 1, group.slides.length), wrap(slideIndex + 1, group.slides.length)]
        .forEach((near) => { void loadImage(group.slides[near].src); });
    } else setStatus('原图加载失败，请重试。也可以打开原图查看。', true);
  };
  const syncReadingSurface = () => {
    const covered = overviewOpen || Boolean(explanation?.open);
    if (carousel) carousel.inert = covered;
    if (feedback) feedback.inert = covered;
  };
  const focusImage = () => currentViewport?.focus?.({ preventScroll: true });
  const setOverview = (open, restoreFocus = false) => {
    overviewOpen = Boolean(open);
    if (overview) overview.hidden = !overviewOpen;
    detail?.classList.toggle('is-overview-open', overviewOpen);
    overviewToggle?.setAttribute('aria-expanded', String(overviewOpen));
    setText(overviewToggle, overviewOpen ? '返回原图' : '目录');
    if (overviewOpen && explanation) explanation.open = false;
    syncReadingSurface();
    if (restoreFocus) overviewToggle?.focus({ preventScroll: true });
  };
  const navigateTo = (target, direction = 0) => {
    const group = groups[activeGroup];
    if (!group || detail?.classList.contains('is-closing')) return;
    const index = wrap(target, group.slides.length);
    if (index === activeSlide) return;
    const imageHadFocus = document.activeElement === currentViewport;
    activeSlide = index;
    gesture = null;
    detail.classList.add('is-slide-changing');
    renderCurrent();
    updateCopy();
    if (imageHadFocus) focusImage();
    void requestCurrent();
    window.setTimeout(() => detail?.classList.remove('is-slide-changing'), reduceMotion.matches ? 0 : 180);
  };
  const navigateBy = (delta) => navigateTo(activeSlide + delta, Math.sign(delta));
  const renderOverview = () => {
    const group = groups[activeGroup];
    if (!overviewList) return;
    const fragment = document.createDocumentFragment();
    group.slides.forEach((slide, index) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'crm-reader-overview__item';
      button.dataset.slideIndex = String(index);
      button.setAttribute('aria-label', `查看第${index + 1}页：${slide.label}`);
      button.innerHTML = `<img src="${slide.thumb}" alt="" loading="lazy" width="${slide.width}" height="${slide.height}"><span><strong>${index + 1}</strong><span>${slide.label}</span></span>`;
      button.addEventListener('click', () => { setOverview(false); navigateTo(index); focusImage(); });
      item.append(button);
      fragment.append(item);
    });
    overviewList.replaceChildren(fragment);
    updateOverviewSelection();
  };
  const renderGroup = (groupIndex, slideIndex = 0) => {
    activeGroup = groupIndex;
    const group = groups[groupIndex];
    activeSlide = wrap(slideIndex, group.slides.length);
    setText(nodes.kicker, `${group.number} / ${group.kicker}`);
    setText(nodes.title, group.title);
    setText(nodes.problem, group.problem);
    setText(nodes.strategy, group.strategy);
    setText(nodes.evidence, group.evidence);
    if (explanation) explanation.open = false;
    nodes.tags?.replaceChildren(...group.tags.map((tag) => { const item = document.createElement('span'); item.textContent = tag; return item; }));
    renderCurrent();
    renderOverview();
    setOverview(false);
    updateCopy();
  };
  const focusReader = () => {
    (detail?.querySelector('[data-crm-detail-close]') || dialog)?.focus?.({ preventScroll: true });
  };
  const openReader = (groupIndex, slideIndex = 0, trigger = document.activeElement, returnFocus = trigger) => {
    if (!detail || !track || groupIndex < 0) return;
    prepareChapterMedia();
    window.clearTimeout(transitionTimer);
    navigationToken += 1;
    readerTrigger = returnFocus;
    detail.hidden = false;
    detail.classList.remove('is-closing');
    detail.classList.add('is-open');
    renderGroup(groupIndex, slideIndex);
    syncOverlay();
    updateView(true);
    void requestCurrent();
    focusReader();
  };
  const finishClose = () => {
    detail.hidden = true;
    detail.removeAttribute('aria-busy');
    detail.classList.remove('is-closing', 'is-open', 'is-slide-changing', 'is-dragging');
    syncOverlay();
    readerTrigger?.focus?.({ preventScroll: true });
  };
  const closeReader = () => {
    if (!detail || detail.hidden || detail.classList.contains('is-closing')) return;
    window.clearTimeout(transitionTimer);
    navigationToken += 1;
    gesture = null;
    setOverview(false);
    if (reduceMotion.matches) finishClose();
    else { detail.classList.add('is-closing'); transitionTimer = window.setTimeout(finishClose, 180); }
  };
  root.querySelectorAll('[data-crm-card-open]').forEach((button) => button.addEventListener('click', () => {
    const index = groups.findIndex((group) => group.id === button.dataset.crmCardOpen);
    if (index >= 0) openReader(index, 0, button);
  }));
  root.querySelectorAll('[data-crm-detail-close]').forEach((button) => button.addEventListener('click', closeReader));
  previousButton?.addEventListener('click', () => navigateBy(-1));
  nextButton?.addEventListener('click', () => navigateBy(1));
  overviewToggle?.addEventListener('click', () => setOverview(!overviewOpen));
  explanation?.addEventListener('toggle', syncReadingSurface);
  retryButton?.addEventListener('click', () => { void requestCurrent(true); });
  fitButton?.addEventListener('click', () => { viewMode = 'fit'; zoom = 1; updateView(true); });
  widthButton?.addEventListener('click', () => { viewMode = 'width'; zoom = 1; updateView(true); });
  zoomInButton?.addEventListener('click', () => { zoom = Math.min(3, Math.round((zoom + .25) * 100) / 100); updateView(); });
  zoomOutButton?.addEventListener('click', () => { zoom = Math.max(1, Math.round((zoom - .25) * 100) / 100); updateView(); });
  if (typeof ResizeObserver !== 'undefined' && carousel) new ResizeObserver(() => updateView()).observe(carousel);
  window.addEventListener('resize', () => updateView());
  carousel?.addEventListener('wheel', (event) => {
    if (overviewOpen || zoom > 1) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.shiftKey ? event.deltaY : 0;
    if (!delta) return;
    event.preventDefault();
    wheelTotal += delta;
    window.clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(() => { wheelTotal = 0; }, 180);
    if (Math.abs(wheelTotal) >= 64) { const direction = Math.sign(wheelTotal); wheelTotal = 0; navigateBy(direction); }
  }, { passive: false });
  carousel?.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || overviewOpen || event.target?.closest('button,a')) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now(), dragging: false,
      pan: zoom > 1, left: currentViewport?.scrollLeft || 0, top: currentViewport?.scrollTop || 0 };
    if (gesture.pan) carousel.setPointerCapture?.(event.pointerId);
  });
  carousel?.addEventListener('pointermove', (event) => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const x = event.clientX - gesture.x, y = event.clientY - gesture.y;
    if (gesture.pan) {
      event.preventDefault();
      currentViewport.scrollLeft = gesture.left - x;
      currentViewport.scrollTop = gesture.top - y;
      gesture.dragging = Math.abs(x) + Math.abs(y) > 5;
      return;
    }
    if (!gesture.dragging && Math.abs(x) > Math.abs(y) + 5 && Math.abs(x) > 7) {
      gesture.dragging = true;
      carousel.setPointerCapture?.(event.pointerId);
      detail.classList.add('is-dragging');
    }
    if (gesture.dragging) event.preventDefault();
  });
  const finishGesture = (event, cancelled = false) => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const x = event.clientX - gesture.x;
    const speed = Math.abs(x) / Math.max(performance.now() - gesture.at, 1);
    const change = !cancelled && !gesture.pan && gesture.dragging && (Math.abs(x) > Math.min(72, innerWidth * .1) || (Math.abs(x) > 20 && speed > .45));
    detail?.classList.remove('is-dragging');
    gesture = null;
    if (change) navigateBy(x < 0 ? 1 : -1);
  };
  carousel?.addEventListener('pointerup', (event) => finishGesture(event));
  carousel?.addEventListener('pointercancel', (event) => finishGesture(event, true));
  carousel?.addEventListener('dragstart', (event) => event.preventDefault());

  const closeDirectory = (restoreFocus = true) => {
    if (!directory || directory.hidden || (detail && !detail.hidden)) return;
    directory.hidden = true;
    syncOverlay();
    if (restoreFocus) directoryTrigger?.focus?.({ preventScroll: true });
  };
  const openDirectory = () => {
    if (!directory) return;
    directoryTrigger = document.activeElement;
    directory.hidden = false;
    directoryScroll?.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    syncOverlay();
    directory.querySelector('aside > header button')?.focus({ preventScroll: true });
  };
  const archiveObserver = typeof IntersectionObserver !== 'undefined' && directoryScroll ? new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting || directory.hidden || target.dataset.loaded === 'true') return;
      target.dataset.loaded = 'true';
      target.src = target.dataset.fullSrc;
      archiveObserver.unobserve(target);
    });
  }, { root: directoryScroll, rootMargin: '600px 0px', threshold: 0 }) : null;
  const renderDirectory = () => {
    if (!directoryList) return;
    directoryList.replaceChildren();
    directoryNav?.replaceChildren();
    groups.forEach((group, groupIndex) => {
      const section = document.createElement('section');
      section.id = `crm-archive-${group.id}`;
      const heading = document.createElement('h4');
      heading.innerHTML = `<span>${group.number}</span><strong>${group.title}</strong><small>${group.slides.length} 张原作</small>`;
      const pages = document.createElement('div');
      pages.className = 'crm-directory__pages';
      const anchor = document.createElement('button');
      anchor.type = 'button';
      anchor.textContent = group.title;
      anchor.addEventListener('click', () => section.scrollIntoView({ block: 'start', behavior: reduceMotion.matches ? 'auto' : 'smooth' }));
      directoryNav?.append(anchor);
      group.slides.forEach((slide, slideIndex) => {
        const figure = document.createElement('figure');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.crmArchiveOpen = `${groupIndex}-${slideIndex}`;
        button.setAttribute('aria-label', `放大查看原作${slide.source}：${slide.label}`);
        const image = document.createElement('img');
        image.src = slide.thumb;
        image.alt = slide.alt;
        image.dataset.fullSrc = slide.src;
        image.dataset.crmDirectoryImage = `${groupIndex}-${slideIndex}`;
        image.setAttribute('width', String(slide.width));
        image.setAttribute('height', String(slide.height));
        image.loading = 'lazy';
        image.decoding = 'async';
        const caption = document.createElement('figcaption');
        caption.innerHTML = `<span>原作 ${pad(slide.source)}</span><strong>${slide.label}</strong><span>查看细节 ↗</span>`;
        button.append(image);
        figure.append(button, caption);
        button.addEventListener('click', () => openReader(groupIndex, slideIndex, button, button));
        image.addEventListener('error', () => {
          const existing = figure.querySelector('[data-crm-archive-retry]');
          if (existing) return;
          const retry = document.createElement('button');
          retry.type = 'button';
          retry.dataset.crmArchiveRetry = '';
          retry.className = 'crm-directory__retry';
          retry.textContent = '图片未能加载，点击重试';
          retry.addEventListener('click', () => { image.src = image.dataset.fullSrc; retry.remove(); });
          figure.append(retry);
        });
        pages.append(figure);
        if (archiveObserver) archiveObserver.observe(image);
        else image.src = slide.src; // Native loading=lazy is the progressive fallback.
      });
      section.append(heading, pages);
      directoryList.append(section);
    });
  };
  root.querySelector('[data-crm-directory-open]')?.addEventListener('click', openDirectory);
  root.querySelectorAll('[data-crm-directory-close]').forEach((button) => button.addEventListener('click', () => closeDirectory()));
  const trapFocus = (event, surface) => {
    const focusable = [...surface.querySelectorAll("a[href], button:not([disabled]), summary, [tabindex]:not([tabindex='-1'])")]
      .filter((node) => !node.closest('[hidden]') && !node.closest('[inert]') && node.getClientRects().length);
    const first = focusable[0], last = focusable.at(-1);
    if (!first) { event.preventDefault(); surface.focus(); return; }
    if (event.shiftKey && (document.activeElement === first || !surface.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !surface.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
  };
  document.addEventListener('keydown', (event) => {
    if (detail && !detail.hidden) {
      if (event.key === 'Escape' || event.key === 'Esc') {
        event.preventDefault(); event.stopImmediatePropagation();
        if (overviewOpen) setOverview(false, true);
        else if (explanation?.open) { explanation.open = false; syncReadingSurface(); explanation.querySelector('summary')?.focus({ preventScroll: true }); }
        else closeReader();
        return;
      }
      if (!overviewOpen && !explanation?.open && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        if (zoom > 1 && currentViewport) currentViewport.scrollLeft += event.key === 'ArrowLeft' ? -80 : 80;
        else navigateBy(event.key === 'ArrowLeft' ? -1 : 1);
        event.preventDefault(); event.stopPropagation(); return;
      }
      if (event.key === 'Tab' && dialog) trapFocus(event, dialog);
      return;
    }
    if (directory && !directory.hidden) {
      if (event.key === 'Escape' || event.key === 'Esc') { event.preventDefault(); event.stopImmediatePropagation(); closeDirectory(); }
      else if (event.key === 'Tab' && directoryDialog) trapFocus(event, directoryDialog);
    }
  }, true);


  document.addEventListener("visibilitychange", () => syncChapterVideos(true));
  window.addEventListener("pagehide", () => {
    pageSuspended = true;
    syncChapterVideos();
  });
  window.addEventListener("pageshow", () => {
    pageSuspended = false;
    syncChapterVideos(true);
  });
  window.addEventListener("focus", () => syncChapterVideos(true));
  const motionChanged = () => syncChapterVideos(true);
  if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", motionChanged);
  else reduceMotion.addListener(motionChanged);
  const retryBlockedVideos = (event) => {
    if (!event.isTrusted) return;
    if (event.type === "pointerdown" && event.pointerType !== "mouse") return;
    if (event.type === "pointerup" && event.pointerType === "mouse") return;
    chapterPlayback.forEach((state) => {
      if (!state.blocked) return;
      state.blocked = false;
      syncChapterVideo(state);
    });
  };
  if ("PointerEvent" in window) {
    document.addEventListener("pointerdown", retryBlockedVideos, { capture: true, passive: true });
    document.addEventListener("pointerup", retryBlockedVideos, { capture: true, passive: true });
  } else {
    document.addEventListener("mousedown", retryBlockedVideos, { capture: true, passive: true });
    document.addEventListener("touchend", retryBlockedVideos, { capture: true, passive: true });
  }
  document.addEventListener("keydown", retryBlockedVideos, true);

  const videoObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const state = chapterPlayback.find((item) => item.card === entry.target);
      if (!state) return;
      state.visible = entry.isIntersecting && entry.intersectionRatio > 0;
      syncChapterVideo(state);
    });
  }, { threshold: [0, .001] });
  chapterPlayback.forEach(({ card }) => videoObserver.observe(card));
  const mediaPrepareObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    prepareChapterMedia();
    mediaPrepareObserver.disconnect();
  }, { rootMargin: "120px 0px", threshold: 0 });
  mediaPrepareObserver.observe(root);

  // Near-section observation and explicit CRM entry prepare media; first-screen gestures do not.
  window.addEventListener("hashchange", () => {
    if (location.hash === "#case-cmb-crm") prepareChapterMedia();
  });
  if (location.hash === "#case-cmb-crm" || qaPreviewMode === "video" || posterOnly) prepareChapterMedia();
  // Keep the section observer for its existing visual classes only.
  const observer = new IntersectionObserver(([entry]) => {
    caseVisible = entry.isIntersecting;
    document.body.classList.toggle("crm-case-is-visible", caseVisible);
    root.classList.toggle("is-visible", caseVisible);
  }, { threshold: .15 });
  observer.observe(root);
  syncChapterVideos(true);
  renderDirectory();

  if (qaPreviewMode === "video" || qaPreviewMode === "poster") {
    addEventListener("load", () => setTimeout(() => root.scrollIntoView({ block: "start" }), 180), { once: true });
  }
})();
