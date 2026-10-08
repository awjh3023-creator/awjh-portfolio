(() => {
  const transitionShell = document.querySelector("[data-hero-transition]");
  const copilot = document.querySelector("[data-copilot]");
  if (!transitionShell || !copilot) return;

  const CHAT_CONFIG = {
    mode: "edgeone-proxy",
    apiUrl: "/api/dify-chat",
    maxLength: 500,
    requestTimeoutMs: 58_000,
    userStorageKey: "wjh-copilot-anonymous-user-v1",
    conversationStorageKey: "wjh-copilot-conversation-v1",
  };

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const hero = transitionShell.querySelector(".hero");
  const workspace = copilot.querySelector("[data-chat-workspace]");
  const body = copilot.querySelector("[data-workspace-body]");
  const questionNav = copilot.querySelector("[data-question-nav]");
  const inspection = copilot.querySelector("[data-inspection]");
  const conversation = copilot.querySelector("[data-conversation]");
  const threadScroll = copilot.querySelector(".thread-dialogue-scroll");
  const turnStream = copilot.querySelector("[data-turn-stream]");
  const projectBadge = copilot.querySelector("[data-project-badge]");
  const projectTitle = copilot.querySelector("[data-project-title]");
  const projectLead = copilot.querySelector("[data-project-lead]");
  const projectMetrics = copilot.querySelector("[data-project-metrics]");
  const projectSteps = copilot.querySelector("[data-project-steps]");
  const projectInquiries = copilot.querySelector("[data-project-inquiries]");
  const projectDeliverables = copilot.querySelector("[data-project-deliverables]");
  const projectTags = copilot.querySelector("[data-project-tags]");
  const projectDeepCase = copilot.querySelector("[data-project-deepcase]");
  const projectDeepCaseLabel = copilot.querySelector("[data-project-deepcase-label]");
  const projectQuestionAction = copilot.querySelector("[data-project-question-action]");
  const projectQuestionLabel = copilot.querySelector("[data-project-question-label]");
  const projectEvidenceNote = copilot.querySelector("[data-project-evidence-note]");
  const projectArchive = copilot.querySelector("[data-project-archive]");
  const projectChips = [...copilot.querySelectorAll("[data-inspect-project]")];
  const toolbar = copilot.querySelector("[data-dialogue-toolbar]");
  const contextCount = copilot.querySelector("[data-context-count]");
  const form = copilot.querySelector("[data-chat-form]");
  const input = copilot.querySelector("[data-chat-input]");
  const inputClear = copilot.querySelector("[data-input-clear]");
  const submit = copilot.querySelector("[data-chat-submit]");
  const submitLabel = submit?.querySelector("[data-submit-label]");
  const submitArrow = submit?.querySelector("[data-submit-icon]");
  const sendGlyph = submit?.querySelector("[data-send-glyph]");
  const stopGlyph = submit?.querySelector("[data-stop-glyph]");
  const hint = copilot.querySelector("[data-composer-hint]");
  const status = copilot.querySelector("[data-chat-status]");
  const statusWrap = status?.closest(".workspace-status");
  // Each round announces its phase. The whole log and visual HUD stay quiet.
  conversation?.setAttribute("aria-live", "off");
  statusWrap?.setAttribute("aria-live", "off");
  const statusDot = copilot.querySelector("[data-chat-status-dot]");
  const aiState = copilot.querySelector("[data-ai-state]");
  const workflowSteps = [...copilot.querySelectorAll("[data-workflow-step]")];
  const questionCards = [...copilot.querySelectorAll("[data-project-card]")];
  const overviewPlaceholder = input?.getAttribute("placeholder") || "探索任何案例工程细节、架构决策，或直接追问…";

  const RESPONSE_LIBRARY = {
    hubei: {
      source: "hubei",
      title: "湖北招聘助手的岗位匹配链路",
      intro: "湖北招聘助手将真实招聘资料转化为结构化岗位数据，再通过RAG检索、任务分解、Agent工具调用和模型评测，形成可追溯、可解释的岗位推荐。",
      modules: [
        ["01", "数据结构化", "通过OCR提取企业、岗位、薪资、学历、经验及招聘要求，并完成字段清洗、标准化和岗位Schema映射。", "OCR · DATA CLEANING · SCHEMA"],
        ["02", "RAG检索", "从岗位知识库中召回符合技能、经验、学历及求职条件的岗位资料，为后续匹配与排序提供依据。", "RAG · RETRIEVAL · KNOWLEDGE BASE"],
        ["03", "CoT任务分解", "将岗位匹配拆分为条件校验、能力匹配、约束判断、证据组织和推荐理由生成等步骤。", "CoT · TASK DECOMPOSITION"],
        ["04", "Agent工具调用", "根据任务需要调用岗位检索、条件筛选、匹配评分和结果解释等工具，形成完整的任务执行链路。", "AGENT · TOOL CALLING"],
        ["05", "模型评测", "结合匹配结果、人工反馈和Bad Case分析，检查推荐准确性、可解释性与稳定性，并持续优化匹配策略。", "EVALUATION · BAD CASE"],
      ],
      track: [
        ["已识别", "项目技术架构与岗位匹配流程"],
        ["已检索", "湖北招聘助手项目知识库"],
        ["已命中", "OCR、Schema、RAG、CoT、Agent"],
        ["正在整理", "匹配流程、评测与可解释证据"],
        ["等待生成", "最终回答"],
      ],
      evidence: true,
      followUps: [
        "模型评测和Bad Case是如何完成的？",
        "为什么岗位推荐必须具有可解释性？",
        "OCR与岗位Schema如何形成完整数据链路？",
      ],
    },
    crm: {
      source: "crm",
      title: "招商银行对公CRM的复杂业务梳理",
      intro: "该项目围绕对公CRM场景，将复杂业务流程、角色任务与信息层级转化为清晰、可执行的B端产品体验。",
      modules: [
        ["01", "业务理解", "梳理业务目标、协作角色与关键任务，建立统一的问题边界。"],
        ["02", "流程建模", "把跨角色流程拆解为清晰的操作路径、状态与异常分支。"],
        ["03", "信息架构", "组织客户、任务与业务信息，降低复杂内容的理解成本。"],
        ["04", "交互设计", "围绕高频任务设计操作反馈与效率路径。"],
        ["05", "界面表达", "以克制的B端视觉层级承载数据密集型场景。"],
      ],
      followUps: ["复杂B端流程如何转化为页面结构？", "这个项目体现了哪些UI/UX能力？"],
    },
    aigc: {
      source: "aigc",
      title: "小招猫AIGC与LoRA工作链路",
      intro: "小招猫AIGC项目覆盖多模态数据准备、Image Caption、LoRA训练与视觉评测，用系统化流程控制生成内容的一致性与质量。",
      modules: [
        ["01", "数据准备", "整理图像样本、标签与数据规则，形成可复用的数据基础。"],
        ["02", "图像描述", "通过Image Caption建立图像内容与训练文本的对应关系。"],
        ["03", "LoRA训练", "围绕目标角色与视觉特征组织训练和参数验证。"],
        ["04", "生成测试", "对不同提示词、参数与场景进行对照测试。"],
        ["05", "视觉评测", "检查一致性、可用性与典型失败样本，不虚构结果指标。"],
      ],
      followUps: ["LoRA训练前如何准备数据？", "生成图片如何进行视觉质量判断？"],
    },
    c4d: {
      source: "c4d",
      title: "C4D三维视觉与产品表达",
      intro: "C4D三维视觉作品通过建模、材质、灯光、渲染与动态表达，把产品概念转化为可理解的视觉叙事。",
      modules: [
        ["01", "视觉目标", "先明确产品信息、受众和画面要传递的核心感受。"],
        ["02", "三维建模", "建立符合表达目标的形体、结构与画面比例。"],
        ["03", "材质灯光", "利用材质与光线控制质感、层级和视觉注意力。"],
        ["04", "产品渲染", "通过构图与渲染呈现产品细节和使用语境。"],
        ["05", "动态视觉", "用节奏和镜头变化解释功能或强化品牌表达。"],
      ],
      followUps: ["三维视觉如何与UI/UX协同？", "动态视觉的制作流程是什么？"],
    },
    automation: {
      source: "hubei",
      title: "湖北招聘助手的数据结构化链路",
      intro: "在湖北招聘助手项目中，OCR从招聘资料提取岗位信息；字段清洗和标准化后，再映射到岗位Schema，供后续检索、筛选与匹配使用。",
      modules: [
        ["01", "OCR提取", "从招聘资料提取企业、岗位、薪资、学历、经验及招聘要求。"],
        ["02", "字段清洗", "整理提取结果，统一字段表达，为岗位数据标准化做准备。"],
        ["03", "Schema映射", "将清洗后的信息映射到岗位Schema，形成可供后续使用的结构化岗位字段。"],
        ["04", "检索与匹配", "利用结构化岗位资料进行检索、条件筛选和岗位匹配。"],
      ],
      followUps: ["OCR和岗位Schema分别解决什么问题？", "结构化岗位数据如何用于检索与匹配？"],
    },
    jd: {
      source: "jd",
      title: "岗位JD匹配分析准备",
      intro: "请把完整岗位JD粘贴到输入框。助手会基于职责、技能与交付要求，对照已授权的履历和真实项目资料；不会生成虚构的匹配百分比。",
      modules: [
        ["01", "职责拆解", "识别岗位目标、主要任务与协作对象。"],
        ["02", "技能提取", "整理岗位要求中的工具、方法与能力关键词。"],
        ["03", "证据映射", "把真实项目经历对应到具体岗位要求。"],
        ["04", "差距说明", "区分已有证据、待补充信息与潜在短板。"],
        ["05", "表达建议", "形成可用于简历和面试的事实依据。"],
      ],
      followUps: ["如何粘贴一份完整岗位JD？", "匹配分析会检查哪些证据？"],
    },
    profile: {
      source: "profile",
      title: "魏佳豪的复合能力结构",
      intro: "魏佳豪连接产品设计、AI应用与多模态视觉，能够从业务梳理、数据处理和AI能力设计推进到UI/UX、模型评测与视觉表达。",
      modules: [
        ["01", "产品设计", "B端业务、信息架构、交互流程与UI/UX。"],
        ["02", "AI应用", "RAG、Agent、AIGC、LoRA与模型评测。"],
        ["03", "数据处理", "OCR、Schema、自动化与质量控制。"],
        ["04", "多模态", "图文理解、内容生成与图片视频质量判断。"],
        ["05", "视觉表达", "C4D三维、产品渲染与动态视觉。"],
      ],
      followUps: ["五个项目分别体现了哪些能力？", "哪些经历适合AI产品体验岗位？"],
    },
    general: {
      source: "general",
      title: "作品集项目与能力概览",
      intro: "这份作品集围绕五类真实项目展开，覆盖AI产品、B端体验、AIGC训练、数据可视化与三维视觉。你可以继续追问任一项目的目标、过程、技术路线或设计证据。",
      modules: [
        ["01", "湖北招聘助手", "招聘资料结构化、RAG检索、Agent工具调用、岗位匹配与模型评测。"],
        ["02", "招商银行对公CRM", "复杂B端业务梳理、信息架构、交互流程与数据密集型界面。"],
        ["03", "小招猫AIGC", "训练数据准备、WD1.4标签清洗、LoRA训练与生成质量评测。"],
        ["04", "财资云经营大屏", "经营数据组织、信息分层、区域下钻与可视化表达。"],
        ["05", "C4D三维视觉", "建模、材质、灯光、产品渲染与动态叙事。"],
      ],
      followUps: ["五个项目分别体现了哪些能力？", "湖北招聘助手的完整匹配链路是什么？", "哪个项目最能体现复杂业务设计能力？"],
    },
  };

  const TRACK_DEFAULTS = [
    ["已识别", "问题意图与项目范围"],
    ["已检索", "相关项目知识库"],
    ["已命中", "项目流程与能力证据"],
    ["正在整理", "可验证的项目信息"],
    ["等待生成", "最终回答"],
  ];

  function readStoredValue(key) {
    try {
      return window.localStorage.getItem(key) || "";
    } catch {
      return "";
    }
  }

  function writeStoredValue(key, value) {
    try {
      if (value) window.localStorage.setItem(key, value);
      else window.localStorage.removeItem(key);
    } catch {
      // Storage can be unavailable in private browsing; this session still works.
    }
  }

  function createAnonymousUserId() {
    const existing = readStoredValue(CHAT_CONFIG.userStorageKey);
    if (existing) return existing;
    const randomPart = window.crypto?.randomUUID?.()
      || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    const userId = `visitor-${randomPart}`;
    writeStoredValue(CHAT_CONFIG.userStorageKey, userId);
    return userId;
  }

  const anonymousUserId = createAnonymousUserId();

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const range = (value, start, end) => clamp((value - start) / (end - start), 0, 1);
  let transitionFrame = null;
  let transitionNearViewport = true;
  let lastTransitionProgress = null;
  let transitionScrollRange = null;
  let activeController = null;
  let busy = false;
  let conversationId = readStoredValue(CHAT_CONFIG.conversationStorageKey);
  let hasHistoricalConversation = Boolean(conversationId);
  let selectedCard = null;
  let activeRound = null;
  let rememberedRounds = 0;
  let roundSequence = 0;
  let uiGeneration = 0;
  let viewTimer = null;
  let viewGeneration = 0;
  let settleViewEntry = null;
  let followLatest = true;
  let programmaticScrollUntil = 0;
  let composing = false;
  let currentProjectKey = "general";
  let explicitScope = false;
  const projectBlueprints = window.WJH_SHOWCASE_BLUEPRINTS || {};
  const cardLightFrames = new Map();
  let viewportFrame = null;
  let viewportAnchorSuppressedUntil = 0;
  let followFrame = null;
  let followFrameTime = 0;
  let userPausedFollow = false;
  let lastManualScrollTop = 0;
  const consumedInquiries = new Map();
  const roundHistory = [];

  function updateTransition() {
    if (document.hidden || reducedMotion.matches) return;
    const heroHeight = hero?.offsetHeight || window.innerHeight;
    const transitionDistance = Math.max(transitionShell.offsetHeight - heroHeight, 1);
    const shellTop = transitionShell.getBoundingClientRect().top + window.scrollY;
    // Finish reading an oversized responsive hero before the existing handoff fades it.
    const transitionStart = shellTop + Math.max(0, heroHeight - window.innerHeight);
    transitionScrollRange = { start: transitionStart, distance: transitionDistance };
    const progress = clamp((window.scrollY - transitionStart) / transitionDistance, 0, 1);
    if (progress === lastTransitionProgress) return;
    lastTransitionProgress = progress;
    transitionShell.style.setProperty("--hero-copy-opacity", String(1 - range(progress, 0.08, 0.78)));
    transitionShell.style.setProperty("--hero-project-opacity", String(1 - range(progress, 0.18, 0.86)));
    transitionShell.style.setProperty("--hero-visual-opacity", String(1 - range(progress, 0.48, 1) * 0.56));
    transitionShell.style.setProperty("--hero-shift-x", `${progress * 3.8}vw`);
    transitionShell.style.setProperty("--hero-shift-y", `${progress * -5}vh`);
    transitionShell.style.setProperty("--hero-copy-shift", `${progress * -12}px`);
    copilot.style.setProperty("--transition-progress", String(progress));
  }

  function requestTransitionUpdate() {
    if (reducedMotion.matches || document.hidden || transitionFrame !== null) return;
    if (!transitionNearViewport && transitionScrollRange &&
        clamp((window.scrollY - transitionScrollRange.start) / transitionScrollRange.distance, 0, 1) === lastTransitionProgress) return;
    scheduleTransitionUpdate();
  }

  function scheduleTransitionUpdate() {
    if (document.hidden || transitionFrame !== null) return;
    transitionFrame = requestAnimationFrame(() => {
      transitionFrame = null;
      updateTransition();
    });
  }

  function refreshTransition() {
    lastTransitionProgress = null;
    scheduleTransitionUpdate();
  }

  const transitionVisibility = new IntersectionObserver(([entry]) => {
    transitionNearViewport = entry.isIntersecting;
    // One boundary update also settles a fast scroll that skipped the active range.
    scheduleTransitionUpdate();
  }, { rootMargin: "200px 0px" });
  transitionVisibility.observe(transitionShell);

  window.addEventListener("scroll", requestTransitionUpdate, { passive: true });
  window.addEventListener("resize", refreshTransition);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && transitionFrame !== null) {
      cancelAnimationFrame(transitionFrame);
      transitionFrame = null;
    } else if (!document.hidden) refreshTransition();
  });
  updateTransition();

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) copilot.classList.add("is-revealed");
      document.body.classList.toggle("copilot-in-view", entry.isIntersecting);
    });
  }, { threshold: 0.05 });
  revealObserver.observe(copilot);
  if (reducedMotion.matches) copilot.classList.add("is-revealed");

  function selectResponse(message) {
    const text = String(message || "").normalize("NFKC").toLowerCase()
      .replace(/(^|[^a-z])j\s+d(?=$|[^a-z])/g, "$1jd");
    if (/(?:^|[^a-z])jd(?:$|[^a-z])/.test(text) || hasChineseJdIntent(text)) return RESPONSE_LIBRARY.jd;
    if (/湖北|招聘助手/.test(text)) return RESPONSE_LIBRARY.hubei;
    if (/crm|客户关系|招商银行对公|招行对公/.test(text)) return RESPONSE_LIBRARY.crm;
    if (/小招猫|aigc/.test(text)) return RESPONSE_LIBRARY.aigc;
    if (/财资云/.test(text)) return { source: "treasury" };
    if (/c4d/.test(text)) return RESPONSE_LIBRARY.c4d;
    return RESPONSE_LIBRARY.general;
  }

  function hasChineseJdIntent(text) {
    const jobDocument = /职位描述|岗位描述|岗位要求|职位要求|任职要求/.test(text);
    const candidateExperience = /简历|履历|项目(?:经历|经验)|我的[^。！？\n]{0,16}(?:经历|经验)|的(?:经历|经验)/.test(text);
    const comparison = /对照|比对|比较|(?:分析|评估)[^。！？\n]{0,32}(?:匹配|适配)/.test(text);
    return jobDocument && candidateExperience && comparison;
  }

  function queryPrefix(key, question = "") {
    if (/^\s*(?:你好|您好|嗨|hi|hello|早上好|早安|上午好|中午好|下午好|晚上好|晚安)[\s?!？！。.]*$/i.test(question)) return "";
    if (key === "jd") return "【当前任务：岗位JD对照】\n";
    if (key === "general") return "";
    const chip = projectChips.find((item) => item.dataset.inspectProject === key);
    const label = chip?.textContent.trim() || projectBlueprints[key]?.title || key;
    return `【当前项目：${label}】\n`;
  }

  function resolveQuestionScope(question, { preserveQuestion = false, retryRound = null } = {}) {
    if (preserveQuestion && retryRound) return retryRound.projectKey;
    if (!explicitScope && roundHistory.length === 0 && ["explore", "returning"].includes(copilot.dataset.view)) {
      return selectResponse(question).source;
    }
    return currentProjectKey;
  }

  function updateQueryBudget(key = resolveQuestionScope(input?.value || "")) {
    if (!input) return;
    const limit = CHAT_CONFIG.maxLength - queryPrefix(key, input.value.trim()).length;
    input.maxLength = limit;
    const remaining = limit - input.value.trim().length;
    if (hint) hint.textContent = remaining < 0
      ? `当前范围最多可输入 ${limit} 个字符，已超出 ${-remaining} 个字符；请精简后发送。`
      : remaining <= 50 ? `还可输入 ${remaining} 个字符` : "";
  }

  function renderProjectBlueprint(key) {
    currentProjectKey = projectBlueprints[key] ? key : "general";
    const data = projectBlueprints[currentProjectKey] || {};
    selectedCard = null;
    if (projectBadge) projectBadge.textContent = data.badge || "// AUTHORIZED PROJECT ARCHIVES";
    if (projectTitle) projectTitle.textContent = data.title || "作品集项目与能力概览";
    if (projectLead) projectLead.textContent = data.leadText || "";
    projectChips.forEach((chip) => {
      const selected = chip.dataset.inspectProject === currentProjectKey;
      chip.classList.toggle("is-active", selected);
      chip.setAttribute("aria-pressed", String(selected));
    });
    questionCards.forEach((card) => {
      const selected = card.dataset.projectCard === currentProjectKey;
      card.classList.toggle("is-selected", selected);
      card.setAttribute("aria-pressed", String(selected));
      if (selected) selectedCard = card;
    });
    if (projectMetrics) {
      projectMetrics.replaceChildren();
      (data.metrics || []).forEach(([label, value]) => {
        const metric = document.createElement("div");
        metric.className = "metric-unit";
        const labelNode = document.createElement("span");
        labelNode.className = "metric-label";
        labelNode.textContent = label;
        const valueNode = document.createElement("span");
        valueNode.className = "metric-value";
        valueNode.textContent = value;
        metric.append(labelNode, valueNode);
        projectMetrics.append(metric);
      });
    }
    if (projectSteps) {
      projectSteps.replaceChildren();
      (data.steps || []).forEach(([number, title, detail], index) => {
        const step = document.createElement("button");
        step.type = "button";
        step.className = `step-track-item${index === 0 ? " is-selected" : ""}`;
        step.setAttribute("aria-expanded", String(index === 0));
        const code = document.createElement("span");
        code.className = "step-num-code";
        code.textContent = number;
        const content = document.createElement("span");
        content.className = "step-content";
        const titleNode = document.createElement("span");
        titleNode.className = "step-title";
        titleNode.textContent = title;
        const detailNode = document.createElement("span");
        detailNode.className = "step-detail-copy";
        detailNode.id = `copilot-${currentProjectKey}-step-${index}`;
        detailNode.textContent = detail;
        detailNode.hidden = index !== 0;
        step.setAttribute("aria-controls", detailNode.id);
        content.append(titleNode, detailNode);
        step.append(code, content);
        step.addEventListener("click", () => {
          const expand = step.getAttribute("aria-expanded") !== "true";
          projectSteps.querySelectorAll(".step-track-item").forEach((item) => {
            const selected = item === step && expand;
            item.classList.toggle("is-selected", selected);
            item.setAttribute("aria-expanded", String(selected));
            const description = item.querySelector(".step-detail-copy");
            if (description) description.hidden = !selected;
          });
        });
        projectSteps.append(step);
      });
    }
    if (projectDeliverables) {
      projectDeliverables.replaceChildren();
      (data.deliverables || []).forEach((text) => {
        const item = document.createElement("li");
        item.textContent = text;
        projectDeliverables.append(item);
      });
    }
    if (projectTags) {
      projectTags.replaceChildren();
      (data.tags || []).forEach((text) => {
        const tag = document.createElement("span");
        tag.className = "di-tech-tag";
        tag.textContent = text;
        projectTags.append(tag);
      });
    }
    renderCurrentInquiries();
    const questionAction = data.primaryAction?.type === "question";
    if (projectDeepCase) {
      projectDeepCase.hidden = questionAction || !data.targetHash;
      if (data.targetHash) projectDeepCase.setAttribute("href", data.targetHash);
      else projectDeepCase.removeAttribute("href");
    }
    if (projectQuestionAction) {
      projectQuestionAction.hidden = !questionAction;
      projectQuestionAction.disabled = busy;
      projectQuestionAction.onclick = questionAction ? () => handleQuestion(data.primaryAction.query) : null;
    }
    if (projectQuestionLabel) projectQuestionLabel.textContent = data.primaryAction?.label || "";
    if (projectEvidenceNote) {
      projectEvidenceNote.textContent = data.evidenceNote || "";
      projectEvidenceNote.hidden = !data.evidenceNote;
    }
    if (projectArchive && !reducedMotion.matches) {
      projectArchive.classList.remove("is-entering");
      void projectArchive.offsetWidth;
      projectArchive.classList.add("is-entering");
    }
    if (projectDeepCaseLabel) projectDeepCaseLabel.textContent = data.targetCaseName || "查看完整案例设计全貌";
    if (input) {
      input.placeholder = currentProjectKey === "jd"
        ? "粘贴岗位核心职责与任职要求，进行真实经历对照…"
        : `探索【${data.title || "作品集项目"}】细节，或直接继续追问…`;
    }
    updateQueryBudget();
  }

  function inspectProject(key, { scroll = true, onArrival = null } = {}) {
    if (busy) return;
    explicitScope = true;
    viewportAnchorSuppressedUntil = 0;
    uiGeneration += 1;
    renderProjectBlueprint(key);
    showConversation({ toLatest: false, scroll, onArrival });
    setStatus(`ACTIVE // ${currentProjectKey.toUpperCase()}`);
    if (currentProjectKey === "jd") input?.focus({ preventScroll: true });
  }

  function setStatus(message, mode = "idle") {
    if (status) status.textContent = message;
    statusWrap?.classList.toggle("is-active", mode === "active");
    statusWrap?.classList.toggle("is-error", mode === "error");
    statusDot?.classList.toggle("is-busy", mode === "active");
    copilot.dataset.state = mode === "active" ? "pending" : mode;
    if (aiState) aiState.textContent = mode === "active" ? "PROCESSING" : mode === "error" ? "CHECK CONNECTION" : "READY";
  }

  function updateContextCount() {
    if (contextCount) {
      contextCount.textContent = `本页已完成 ${rememberedRounds} 轮 · ${hasHistoricalConversation ? "沿用历史会话" : "本页新会话"}`;
      contextCount.title = "仅统计本页已确认的 AI 成功轮次；不含历史存储会话、本地资料回复、失败或取消。";
    }
  }

  function setBusy(value) {
    busy = value;
    submit?.classList.toggle("is-stop", value);
    submit?.setAttribute("aria-label", value ? "停止生成" : "发送问题");
    if (submitLabel) submitLabel.textContent = value ? "停止生成" : "发送问题";
    if (submitArrow) submitArrow.hidden = true;
    sendGlyph?.toggleAttribute("hidden", value);
    stopGlyph?.toggleAttribute("hidden", !value);
    input?.setAttribute("aria-busy", String(value));
    copilot.querySelectorAll(".di-follow-ups button, .di-round-error [data-round-retry], [data-project-inquiries] button, [data-project-card], [data-inspect-project], [data-project-question-action]").forEach((button) => {
      button.disabled = value || Number(button.dataset.retryAt || 0) > Date.now();
    });
  }

  function resizeInput() {
    if (!input) return;
    input.style.height = "auto";
    const nextHeight = Math.min(input.scrollHeight, 96);
    input.style.height = `${nextHeight}px`;
    form?.classList.toggle("is-multiline", nextHeight > 44);
    if (inputClear) inputClear.hidden = !input.value;
  }

  function clearInput({ blur = false } = {}) {
    if (input) {
      input.value = "";
      resizeInput();
      if (blur) input.blur();
    }
    updateQueryBudget();
  }

  function getDialogueScroller() {
    const overflow = inspection && window.getComputedStyle(inspection).overflowY;
    if (inspection && ["auto", "scroll"].includes(overflow)) return inspection;
    const threadOverflow = threadScroll && window.getComputedStyle(threadScroll).overflowY;
    return threadScroll && ["auto", "scroll"].includes(threadOverflow) ? threadScroll : conversation;
  }

  function latestScrollTarget(scroller) {
    const latestRound = activeRound?.element || turnStream?.lastElementChild;
    if (!latestRound) return scroller.scrollTop;
    const visibleBottom = scroller.getBoundingClientRect().top + (scroller.clientTop || 0) + scroller.clientHeight;
    return Math.min(Math.max(0, scroller.scrollHeight - scroller.clientHeight),
      Math.max(0, scroller.scrollTop + latestRound.getBoundingClientRect().bottom - visibleBottom + 28));
  }

  function stopFollowingLatest() {
    followLatest = false;
    userPausedFollow = true;
    lastManualScrollTop = getDialogueScroller()?.scrollTop || 0;
    if (followFrame !== null) cancelAnimationFrame(followFrame);
    followFrame = null;
    followFrameTime = 0;
    programmaticScrollUntil = 0;
  }

  function scrollLatest({ force = false } = {}) {
    if (force) {
      followLatest = true;
      userPausedFollow = false;
    }
    if (!conversation || conversation.hidden || !followLatest || document.hidden) return;
    if (followFrame !== null) return;
    const tick = (timestamp) => {
      followFrame = null;
      if (conversation.hidden || !followLatest || document.hidden) return;
      const scroller = getDialogueScroller();
      if (!scroller) return;
      const now = Number.isFinite(timestamp) ? timestamp : Date.now();
      const elapsed = Math.max(8, Math.min(64, followFrameTime ? now - followFrameTime : 16));
      followFrameTime = now;
      const target = latestScrollTarget(scroller);
      const delta = target - scroller.scrollTop;
      if (Math.abs(delta) > 0.5) {
        const amount = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 65);
        programmaticScrollUntil = Date.now() + 80;
        scroller.scrollTo({ top: Math.abs(delta) < 1 ? target : scroller.scrollTop + delta * amount, behavior: "auto" });
        followFrame = requestAnimationFrame(tick);
      } else followFrameTime = 0;
    };
    followFrame = requestAnimationFrame(tick);
  }

  function cancelViewTransition() {
    viewGeneration += 1;
    settleViewEntry = null;
    window.clearTimeout(viewTimer);
    viewTimer = null;
  }

  function bringDialogueIntoView() {
    const rect = copilot.getBoundingClientRect();
    const margin = Number.parseFloat(window.getComputedStyle(copilot).scrollMarginTop) || 0;
    if (rect.top < margin - 16 || rect.top > margin + 4 || rect.bottom > window.innerHeight + 4) {
      copilot.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
    }
  }

  function showConversation({ toLatest = true, scroll = true, onArrival = null } = {}) {
    followLatest = toLatest;
    const surface = inspection || conversation;
    const settleScroll = () => {
      if (toLatest) scrollLatest({ force: true });
      else {
        stopFollowingLatest();
        conversation?.scrollTo({ top: 0, behavior: "auto" });
        threadScroll?.scrollTo({ top: 0, behavior: "auto" });
        if (inspection) inspection.scrollTo({ top: 0, behavior: "auto" });
      }
    };
    if (!conversation.hidden) {
      cancelViewTransition();
      conversation.classList.remove("is-leaving", "is-entering");
      surface.hidden = false;
      surface.classList.add("is-active");
      surface.classList.remove("is-leaving", "is-entering");
      questionNav.hidden = true;
      questionNav.classList.remove("is-leaving", "is-entering");
      questionNav.classList.add("is-hidden");
      if (toolbar) toolbar.hidden = false;
      workspace?.classList.add("is-dialogue");
      copilot.dataset.view = "dialogue";
      if (scroll) bringDialogueIntoView();
      settleScroll();
      onArrival?.();
      return;
    }
    cancelViewTransition();
    const generation = viewGeneration;
    copilot.dataset.view = "entering";
    workspace?.classList.add("is-dialogue");
    questionNav.classList.remove("is-entering");
    conversation.classList.remove("is-leaving");
    surface.classList.remove("is-leaving");
    questionNav.classList.add("is-leaving");
    const enter = () => {
      if (generation !== viewGeneration || copilot.dataset.view !== "entering") return;
      window.clearTimeout(viewTimer);
      viewTimer = null;
      settleViewEntry = null;
      questionNav.hidden = true;
      questionNav.classList.remove("is-leaving");
      questionNav.classList.add("is-hidden");
      conversation.hidden = false;
      surface.hidden = false;
      surface.classList.add("is-active", "is-entering");
      if (toolbar) toolbar.hidden = false;
      copilot.dataset.view = "dialogue";
      if (!onArrival && questionNav.contains(document.activeElement)) {
        const chip = projectChips.find((item) => item.dataset.inspectProject === currentProjectKey);
        (chip || input)?.focus({ preventScroll: true });
      }
      onArrival?.();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (generation !== viewGeneration || conversation.hidden) return;
          surface.classList.remove("is-entering");
          if (scroll) bringDialogueIntoView();
          settleScroll();
        });
      });
    };
    settleViewEntry = enter;
    if (reducedMotion.matches) enter();
    else viewTimer = window.setTimeout(enter, 280);
  }

  function clearPendingTimers(round) {
    (round?.pendingTimers || []).forEach((timer) => window.clearTimeout(timer));
    if (round) round.pendingTimers = [];
  }

  function setRoundStatus(round, message, phase = "pending") {
    if (!round) return;
    round.phase = phase;
    round.status.hidden = phase !== "pending";
    if (round.announcement) {
      round.announcement.textContent = phase === "complete" ? "回答已完成。"
        : phase === "error" ? "回答生成失败。" : phase === "stopped" ? "已停止生成。" : message;
    }
    if (phase !== "pending") {
      clearPendingTimers(round);
      round.status.replaceChildren();
    } else if (!round.status.querySelector(".di-waiting-dots")) {
      const dots = document.createElement("span");
      dots.className = "di-waiting-dots";
      dots.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 3; i += 1) dots.append(document.createElement("span"));
      const copy = document.createElement("span");
      copy.className = "di-round-status__message";
      copy.setAttribute("aria-hidden", "true");
      copy.textContent = message;
      const elapsed = document.createElement("span");
      elapsed.className = "di-round-status__elapsed";
      elapsed.setAttribute("aria-hidden", "true");
      const stop = document.createElement("button");
      stop.type = "button";
      stop.className = "di-round-stop";
      stop.textContent = "停止";
      stop.hidden = true;
      stop.addEventListener("click", () => { if (activeRound === round) stopGeneration(); });
      round.status.replaceChildren(dots, copy, elapsed, stop);
      round.pendingStartedAt = Date.now();
      const updateElapsed = () => {
        if (round.phase !== "pending" || !round.element.isConnected) return;
        elapsed.textContent = `已等待 ${Math.floor((Date.now() - round.pendingStartedAt) / 1000)} 秒`;
        round.pendingTimers.push(window.setTimeout(updateElapsed, 1000));
      };
      round.pendingTimers = [window.setTimeout(updateElapsed, 8000), window.setTimeout(() => {
        if (round.phase !== "pending" || !round.element.isConnected) return;
        copy.textContent = "仍在处理中…";
        copy.setAttribute("aria-label", "回复仍在处理中，可继续等待或停止。");
        if (round.announcement) round.announcement.textContent = "回复仍在处理中，可继续等待或停止。";
        stop.hidden = false;
      }, 30000)];
    }
    ["pending", "complete", "error", "stopped"].forEach((state) => round.element.classList.toggle(`is-${state}`, phase === state));
    round.card.setAttribute("aria-busy", String(phase === "pending"));
  }

  function createRound(question) {
    const number = ++roundSequence;
    const element = document.createElement("article");
    element.className = reducedMotion.matches ? "di-round is-pending" : "di-round is-pending is-entering";
    element.addEventListener("animationend", (event) => {
      if (event.target === element) element.classList.remove("is-entering");
    });
    element.dataset.round = String(number);
    const userRow = document.createElement("div");
    userRow.className = "di-user-row";
    const userBubble = document.createElement("p");
    userBubble.className = "di-user-bubble";
    userBubble.textContent = question;
    userRow.append(userBubble);
    const card = document.createElement("section");
    card.className = "di-evidence-card";
    card.setAttribute("aria-label", `第 ${number} 轮设计证据回复`);
    card.setAttribute("aria-busy", "true");
    const header = document.createElement("header");
    header.className = "di-answer-header";
    header.hidden = true;
    const roundLabel = document.createElement("span");
    roundLabel.className = "di-round-label";
    roundLabel.textContent = `第 ${number} 轮`;
    const delivery = document.createElement("span");
    delivery.className = "di-delivery-label";
    delivery.textContent = "AI · 等待回复";
    header.append(roundLabel, delivery);
    const announcement = document.createElement("span");
    announcement.className = "di-round-phase-announcement sr-only";
    announcement.setAttribute("role", "status");
    announcement.setAttribute("aria-live", "polite");
    announcement.setAttribute("aria-atomic", "true");
    const roundStatus = document.createElement("div");
    roundStatus.className = "di-round-status";
    roundStatus.textContent = "正在准备回复…";
    const answerBody = document.createElement("div");
    answerBody.className = "di-answer-body";
    const followUps = document.createElement("div");
    followUps.className = "di-follow-ups";
    followUps.hidden = true;
    const errorArea = document.createElement("div");
    errorArea.className = "di-round-error";
    errorArea.hidden = true;
    card.append(header, roundStatus, answerBody, followUps, errorArea);
    element.append(userRow, announcement, card);
    (turnStream || conversation).append(element);
    const round = { number, question, projectKey: currentProjectKey, element, card, status: roundStatus, announcement, delivery, body: answerBody, followUps, errorArea, counted: false, phase: "pending" };
    roundHistory.push(round);
    copilot.classList.add("has-rounds");
    setRoundStatus(round, "正在准备回复…");
    return round;
  }

  function prepareRound(round) {
    clearPendingTimers(round);
    round.status.replaceChildren();
    round.body.replaceChildren();
    round.followUps.replaceChildren();
    round.followUps.hidden = true;
    round.errorArea.replaceChildren();
    round.errorArea.hidden = true;
    round.delivery.textContent = "AI · 等待回复";
    setRoundStatus(round, "正在准备回复…");
  }

  function appendAnswerPart(part, round) {
    if (part.kind === "live-answer-complete" || part.kind === "safe-answer") {
      round.body.replaceChildren();
      renderSafeAnswer(part.text, round.body);
      round.answerText = part.text;
    }
  }

  function returnToQuestions({ focus = true, scroll = false, animate = true } = {}) {
    const surface = inspection || conversation;
    const returnFocus = selectedCard || questionCards[0];
    if (busy && activeRound?.phase === "pending") {
      setRoundStatus(activeRound, "已停止生成，可重新尝试。", "stopped");
      showRoundNotice(activeRound, "已停止生成。已完成的对话保留在此。", { stopped: true });
    }
    stopFollowingLatest();
    uiGeneration += 1;
    activeController?.abort();
    activeController = null;
    setBusy(false);
    renderCurrentInquiries();
    cancelViewTransition();
    questionCards.forEach((card) => {
      card.classList.remove("is-selected");
      card.setAttribute("aria-pressed", "false");
    });
    selectedCard = null;
    setStatus("STANDBY · 5 FLAGSHIP ARCHIVES");
    if (input) input.placeholder = overviewPlaceholder;
    const generation = viewGeneration;
    const finish = () => {
      if (generation !== viewGeneration) return;
      viewTimer = null;
      conversation.hidden = true;
      conversation.classList.remove("is-entering", "is-leaving");
      surface.hidden = true;
      surface.classList.remove("is-active", "is-entering", "is-leaving");
      questionNav.hidden = false;
      questionNav.classList.remove("is-leaving", "is-hidden");
      copilot.dataset.view = "explore";
      workspace?.classList.remove("is-dialogue");
      if (toolbar) toolbar.hidden = true;
      if (animate && !reducedMotion.matches) {
        questionNav.classList.add("is-entering");
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (generation !== viewGeneration || questionNav.hidden) return;
            questionNav.classList.remove("is-entering");
          });
        });
      } else questionNav.classList.remove("is-entering");
      if (scroll) copilot.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
      if (focus) returnFocus?.focus({ preventScroll: true });
    };
    if (animate && !reducedMotion.matches && !conversation.hidden) {
      copilot.dataset.view = "returning";
      surface.classList.remove("is-entering");
      surface.classList.add("is-leaving");
      viewTimer = window.setTimeout(finish, 180);
    } else finish();
  }

  function clearConversation() {
    returnToQuestions({ animate: false });
    conversationId = "";
    hasHistoricalConversation = false;
    writeStoredValue(CHAT_CONFIG.conversationStorageKey, "");
    activeRound = null;
    rememberedRounds = 0;
    roundSequence = 0;
    roundHistory.forEach((round) => { clearPendingTimers(round); window.clearTimeout(round.retryEnableTimer); });
    roundHistory.length = 0;
    consumedInquiries.clear();
    explicitScope = false;
    copilot.classList.remove("has-rounds");
    (turnStream || conversation).replaceChildren();
    renderProjectBlueprint("general");
    renderCurrentInquiries();
    clearInput();
    updateContextCount();
  }

  function cleanInlineMarkdown(value) {
    return String(value || "")
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/__(.*?)__/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\*\*|__|`/g, "");
  }

  function appendInlineAnswer(target, value) {
    const text = String(value || "").trim();
    const links = /\[([^\]\n]+)\]\(([^\s)]+)\)/g;
    let offset = 0;
    for (const match of text.matchAll(links)) {
      target.append(document.createTextNode(cleanInlineMarkdown(text.slice(offset, match.index))));
      const [, rawLabel, destination] = match;
      const label = cleanInlineMarkdown(rawLabel).trim();
      let href = "";
      let external = false;
      if (destination.startsWith("#")) {
        try { if (document.getElementById(decodeURIComponent(destination.slice(1)))) href = destination; } catch {}
      } else if (/^https?:\/\//i.test(destination)) {
        try {
          const parsed = new URL(destination);
          if (["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password) {
            href = parsed.href;
            external = true;
          }
        } catch {}
      }
      if (href) {
        const anchor = document.createElement("a");
        anchor.textContent = label;
        anchor.setAttribute("href", href);
        if (external) {
          anchor.setAttribute("target", "_blank");
          anchor.setAttribute("rel", "noopener noreferrer");
          anchor.setAttribute("aria-label", `${label}（外部链接，新窗口打开）`);
          anchor.setAttribute("title", "外部链接 · 新窗口打开");
        }
        target.append(anchor);
      } else target.append(document.createTextNode(label));
      offset = match.index + match[0].length;
    }
    target.append(document.createTextNode(cleanInlineMarkdown(text.slice(offset))));
  }

  function renderSafeAnswer(text, target, className = "ai-answer-copy") {
    const content = document.createElement("div");
    content.className = className;
    let activeList = null;
    let activeListType = "";
    let orderedIndex = 0;

    String(text || "").replace(/\r\n?/g, "\n").split("\n").forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line) {
        activeList = null;
        activeListType = "";
        return;
      }

      const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
      if (headingMatch) {
        activeList = null;
        activeListType = "";
        const heading = document.createElement("h4");
        appendInlineAnswer(heading, headingMatch[1]);
        content.append(heading);
        return;
      }

      const unorderedMatch = line.match(/^[-*]\s+(.+)$/);
      const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/);
      if (unorderedMatch || orderedMatch) {
        const nextType = orderedMatch ? "ol" : "ul";
        if (!activeList || activeListType !== nextType) {
          activeList = document.createElement(nextType);
          activeListType = nextType;
          content.append(activeList);
        }
        const item = document.createElement("li");
        if (orderedMatch) item.value = ++orderedIndex;
        appendInlineAnswer(item, (orderedMatch || unorderedMatch)[1]);
        activeList.append(item);
        return;
      }

      activeList = null;
      activeListType = "";
      const paragraph = document.createElement("p");
      appendInlineAnswer(paragraph, line);
      content.append(paragraph);
    });

    if (!content.childElementCount) {
      const paragraph = document.createElement("p");
      paragraph.textContent = "AI助手暂时没有返回可显示的内容，请重新尝试。";
      content.append(paragraph);
    }
    if (!reducedMotion.matches) {
      [...content.children].filter((node) => node.tagName !== "H4").slice(0, 4).forEach((node, index) => {
        node.classList.add("di-paragraph-arrive");
        node.style.setProperty("--di-paragraph-delay", `${index * 40}ms`);
      });
    }
    target.append(content);
    return content;
  }

  function normalizeInquiry(question) {
    return String(question || "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
  }

  function consumeInquiry(question, key = currentProjectKey) {
    const normalized = normalizeInquiry(question);
    const inquiries = projectBlueprints[key]?.inquiries || [];
    if (!inquiries.some((item) => normalizeInquiry(item) === normalized)) return;
    if (!consumedInquiries.has(key)) consumedInquiries.set(key, new Set());
    consumedInquiries.get(key).add(normalized);
  }

  function renderCurrentInquiries() {
    roundHistory.forEach((round) => {
      round.followUps.hidden = true;
      round.followUps.replaceChildren();
    });
    if (projectInquiries) {
      projectInquiries.hidden = true;
      projectInquiries.replaceChildren();
    }
    if (busy || activeRound?.phase === "pending") return;
    const latestRound = roundHistory[roundHistory.length - 1];
    const target = latestRound?.phase === "complete" && latestRound.projectKey === currentProjectKey
      ? latestRound.followUps : projectInquiries;
    if (!target) return;
    const consumed = consumedInquiries.get(currentProjectKey);
    const remaining = (projectBlueprints[currentProjectKey]?.inquiries || [])
      .filter((question) => !consumed?.has(normalizeInquiry(question)));
    if (remaining.length) {
      remaining.forEach((question) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "inquiry-link";
        button.textContent = question;
        button.addEventListener("click", () => handleQuestion(question));
        target.append(button);
      });
    } else {
      const exhausted = document.createElement("p");
      exhausted.className = "inquiries-exhausted";
      exhausted.textContent = "暂无更多预设问题，可继续提问。";
      target.append(exhausted);
    }
    target.hidden = false;
  }

  function showRoundNotice(round, message, { error = false, timeout = false, stopped = false } = {}) {
    window.clearTimeout(round.retryEnableTimer);
    round.retryEnableTimer = null;
    round.errorArea.replaceChildren();
    round.errorArea.hidden = false;
    round.errorArea.classList.toggle("is-error", error || timeout);
    const copy = document.createElement("p");
    copy.textContent = message;
    const actions = document.createElement("div");
    actions.className = "di-notice-actions";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.dataset.roundRetry = "";
    retry.dataset.retryAt = String(round.retryAt || 0);
    retry.disabled = busy;
    retry.textContent = "重新尝试";
    retry.addEventListener("click", () => handleQuestion(round.question, { preserveQuestion: true, retryRound: round }));
    const back = document.createElement("button");
    back.type = "button";
    back.textContent = "返回案例全景";
    back.addEventListener("click", () => returnToQuestions({ scroll: true }));
    const retryAt = round.retryAt || 0;
    if (Date.now() < retryAt) {
      retry.disabled = true;
      const seconds = Math.ceil((retryAt - Date.now()) / 1000);
      retry.textContent = `${seconds} 秒后可重试`;
      round.retryEnableTimer = window.setTimeout(() => {
        round.retryEnableTimer = null;
        if (round.element.isConnected && round.phase === "error") {
          retry.disabled = busy;
          retry.textContent = "重新尝试";
        }
      }, retryAt - Date.now());
    }
    const local = document.createElement("details");
    local.className = "di-round-local-reference";
    const summary = document.createElement("summary");
    summary.textContent = "手动查看已有项目资料";
    const localCopy = document.createElement("p");
    const archive = projectBlueprints[round.projectKey] || {};
    localCopy.textContent = [archive.title, archive.leadText, ...(archive.deliverables || []), archive.evidenceNote]
      .filter(Boolean).join("\n");
    local.append(summary, localCopy);
    actions.append(retry, back);
    round.errorArea.append(copy, actions, local);
  }

  /**
   * Unified chat adapter boundary. The browser only calls the same-origin proxy;
   * the Dify credential remains in the cloud function environment.
   */
  function renderCompletedAnswer(text, callbacks, signal) {
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
    const answer = String(text || "").trim();
    callbacks.onMessage?.({ kind: "live-answer-start" });
    callbacks.onMessage?.({ kind: "live-answer-complete", text: answer });
  }

  async function sendChatMessage(message, currentConversationId, callbacks = {}) {
    const controller = new AbortController();
    const signal = controller.signal;
    let timedOut = false;
    let timeout = null;
    let abortListener;
    callbacks.onStart?.({ conversationId: currentConversationId || "", controller });
    try {
      const cancelled = new Promise((resolve, reject) => {
        abortListener = () => reject(new DOMException("Aborted", "AbortError"));
        signal.addEventListener("abort", abortListener, { once: true });
        if (signal.aborted) abortListener();
      });
      timeout = window.setTimeout(() => { timedOut = true; controller.abort(); }, CHAT_CONFIG.requestTimeoutMs);
      const request = (async () => {
        const upstream = await fetch(CHAT_CONFIG.apiUrl, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: message, conversation_id: currentConversationId || "", user: anonymousUserId }),
          signal, credentials: "omit",
        });
        let payload;
        try { payload = await upstream.json(); }
        catch (error) {
          if (signal.aborted) throw error;
          payload = {};
        }
        if (!upstream.ok) {
          const error = new Error(payload.message || "AI服务暂时不可用，请手动重试。");
          error.code = payload.code || `HTTP_${upstream.status}`;
          error.status = upstream.status;
          error.friendlyMessage = payload.message || "AI服务暂时不可用，请手动重试。";
          if (upstream.status === 429) {
            const retryAfter = upstream.headers?.get("Retry-After");
            const seconds = Number(retryAfter);
            error.retryAt = retryAfter ? Number.isFinite(seconds)
              ? Date.now() + Math.max(0, seconds) * 1000 : Math.max(Date.now(), Date.parse(retryAfter) || Date.now()) : 0;
            error.friendlyMessage = "请求过于频繁，请等待后手动重试。";
          }
          throw error;
        }
        if (typeof payload.answer !== "string" || !payload.answer.trim()) {
          const error = new Error("Empty AI response");
          error.code = "EMPTY_RESPONSE";
          error.friendlyMessage = "AI暂时没有返回内容，请手动重试。";
          throw error;
        }
        return payload;
      })();
      const payload = await Promise.race([request, cancelled]);
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      renderCompletedAnswer(payload.answer, callbacks, signal);
      callbacks.onComplete?.({ type: "answer", answerText: payload.answer,
        conversationId: typeof payload.conversation_id === "string" ? payload.conversation_id : "" });
    } catch (error) {
      if (signal.aborted && !timedOut) callbacks.onStop?.({ message: "已停止生成" });
      else if (timedOut) {
        const timeoutError = new Error("Timeout");
        timeoutError.code = "TIMEOUT";
        timeoutError.friendlyMessage = "AI回答超时，请手动重试。";
        callbacks.onError?.(timeoutError);
      } else {
        if (!error.code) { error.code = "NETWORK_ERROR"; error.friendlyMessage = "网络连接失败，请检查连接后手动重试。"; }
        callbacks.onError?.(error);
      }
    } finally {
      window.clearTimeout(timeout);
      signal.removeEventListener("abort", abortListener);
    }
    return controller;
  }

  function stopGeneration() {
    if (!busy) return;
    activeController?.abort();
  }

  function handleQuestion(rawQuestion, { preserveQuestion = false, retryRound = null } = {}) {
    const question = String(rawQuestion || "").trim();
    if (!question) {
      if (hint) hint.textContent = "请输入问题后再发送。";
      input?.focus({ preventScroll: true });
      return;
    }
    if (busy) return;
    if (preserveQuestion && retryRound?.retryAt > Date.now()) return;
    const scope = resolveQuestionScope(question, { preserveQuestion, retryRound });
    const wireQuery = preserveQuestion && retryRound ? retryRound.wireQuery : queryPrefix(scope, question) + question;
    if (wireQuery.length > CHAT_CONFIG.maxLength) {
      updateQueryBudget(scope);
      if (hint && !hint.textContent) hint.textContent = `问题与范围合计最多 ${CHAT_CONFIG.maxLength} 个字符，请精简后发送。`;
      input?.focus({ preventScroll: true });
      return;
    }
    viewportAnchorSuppressedUntil = 0;
    if (scope !== currentProjectKey) renderProjectBlueprint(scope);
    const round = preserveQuestion && retryRound?.element.isConnected ? retryRound : createRound(question);
    if (preserveQuestion) prepareRound(round);
    round.projectKey = scope;
    round.wireQuery = wireQuery;
    activeRound = round;
    const generation = ++uiGeneration;
    round.generation = generation;
    const isCurrent = () => generation === uiGeneration && activeRound === round && round.element.isConnected;
    let requestSettled = false;
    const stopAnswer = () => {
      if (!isCurrent()) return;
      requestSettled = true;
      activeController = null;
      setBusy(false);
      setRoundStatus(round, "已停止生成。", "stopped");
      setStatus("已停止生成");
      showRoundNotice(round, "已停止生成。可重新尝试或修改问题。", { stopped: true });
      renderCurrentInquiries();
      scrollLatest();
    };
    showConversation();
    if (!preserveQuestion) clearInput();
    setBusy(true);
    renderCurrentInquiries();
    setStatus("正在准备回复", "active");
    scrollLatest({ force: true });
    sendChatMessage(wireQuery, conversationId, {
      onStart({ controller }) {
        if (!isCurrent() || requestSettled) return;
        activeController = { abort() {
          controller.abort();
          if (isCurrent()) { stopAnswer(); uiGeneration += 1; }
        } };
      },
      onMessage(part) { if (isCurrent() && !requestSettled) appendAnswerPart(part, round); },
      onComplete(result) {
        if (!isCurrent() || requestSettled || round.phase !== "pending") return;
        requestSettled = true;
        if (round.answerText !== result.answerText) {
          round.body.replaceChildren();
          renderSafeAnswer(result.answerText, round.body);
        }
        conversationId = result.conversationId || conversationId;
        writeStoredValue(CHAT_CONFIG.conversationStorageKey, conversationId);
        activeController = null;
        setBusy(false);
        round.delivery.textContent = "";
        setRoundStatus(round, "", "complete");
        if (!round.counted) {
          round.counted = true;
          rememberedRounds += 1;
          consumeInquiry(round.question, round.projectKey);
        }
        updateContextCount();
        setStatus(`ACTIVE // ${currentProjectKey.toUpperCase()}`);
        renderCurrentInquiries();
        scrollLatest();
      },
      onError(error) {
        if (!isCurrent() || requestSettled || round.phase !== "pending") return;
        requestSettled = true;
        activeController = null;
        setBusy(false);
        round.retryAt = error?.retryAt || 0;
        const timeout = error?.code === "TIMEOUT" || error?.code === "AI_TIMEOUT";
        const friendlyMessage = error?.friendlyMessage || "回答生成失败，请手动重试。";
        setRoundStatus(round, friendlyMessage, "error");
        setStatus(timeout ? "回答超时" : "回答生成失败", "error");
        showRoundNotice(round, friendlyMessage, { error: true, timeout });
        renderCurrentInquiries();
        scrollLatest();
      },
      onStop() { if (isCurrent() && !requestSettled) { stopAnswer(); uiGeneration += 1; } },
    });
  }

  function leaveIndexView() {
    // Invalidate entry, wait and response generations before native history or rail scrolling.
    returnToQuestions({ focus: false, scroll: false, animate: false });
    viewportAnchorSuppressedUntil = Number.POSITIVE_INFINITY;
    if (viewportFrame !== null) cancelAnimationFrame(viewportFrame);
    viewportFrame = null;
  }

  function handleIndexNavigation(event) {
    const key = event.detail?.key;
    if (!["hubei", "crm", "aigc", "treasury", "c4d"].includes(key)) return;
    leaveIndexView();
    if (key === "hubei") {
      inspectProject("hubei", { scroll: false, onArrival() {
        projectTitle?.setAttribute("tabindex", "-1");
        projectTitle?.focus({ preventScroll: true });
      } });
      viewportAnchorSuppressedUntil = Number.POSITIVE_INFINITY;
    }
  }

  window.addEventListener("portfolio:index-navigate", handleIndexNavigation);
  window.addEventListener("portfolio:index-leave", leaveIndexView);

  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (busy) stopGeneration();
    else handleQuestion(input?.value || "");
  });

  input?.addEventListener("compositionstart", () => { composing = true; });
  input?.addEventListener("compositionend", () => { composing = false; });
  input?.addEventListener("keydown", (event) => {
    if (event.isComposing || composing || event.keyCode === 229) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!busy) form?.requestSubmit();
    }
  });

  input?.addEventListener("input", () => {
    resizeInput();
    updateQueryBudget();
  });

  inputClear?.addEventListener("click", () => {
    clearInput();
    input?.focus({ preventScroll: true });
  });

  questionCards.forEach((card) => {
    card.addEventListener("click", () => {
      inspectProject(card.dataset.projectCard);
    });
    card.addEventListener("pointermove", (event) => {
      if (reducedMotion.matches || event.pointerType === "touch") return;
      const { clientX, clientY } = event;
      const pendingFrame = cardLightFrames.get(card);
      if (pendingFrame) cancelAnimationFrame(pendingFrame);
      const frame = requestAnimationFrame(() => {
        cardLightFrames.delete(card);
        if (reducedMotion.matches || questionNav.hidden) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mouse-x", `${clientX - rect.left}px`);
        card.style.setProperty("--mouse-y", `${clientY - rect.top}px`);
      });
      cardLightFrames.set(card, frame);
    });
    card.addEventListener("pointerleave", () => {
      const frame = cardLightFrames.get(card);
      if (frame) cancelAnimationFrame(frame);
      cardLightFrames.delete(card);
      card.style.removeProperty("--mouse-x");
      card.style.removeProperty("--mouse-y");
    });
  });

  projectChips.forEach((chip) => {
    chip.addEventListener("click", () => inspectProject(chip.dataset.inspectProject));
  });

  copilot.addEventListener("click", (event) => {
    const back = event.target.closest("[data-question-back]");
    const clear = event.target.closest("[data-chat-clear]");
    if (back) returnToQuestions({ scroll: true });
    if (clear) clearConversation();
  });

  [...new Set([conversation, threadScroll, inspection].filter(Boolean))].forEach((surface) => {
    surface.addEventListener("wheel", () => {
      if (getDialogueScroller() === surface) stopFollowingLatest();
    }, { passive: true });
    surface.addEventListener("touchstart", () => {
      if (getDialogueScroller() === surface) stopFollowingLatest();
    }, { passive: true });
    surface.addEventListener("keydown", (event) => {
      if (getDialogueScroller() === surface && ["ArrowUp", "PageUp", "Home"].includes(event.key)) stopFollowingLatest();
    });
    surface.addEventListener("scroll", () => {
      if (getDialogueScroller() !== surface || (!userPausedFollow && Date.now() < programmaticScrollUntil)) return;
      const movingDown = surface.scrollTop > lastManualScrollTop;
      lastManualScrollTop = surface.scrollTop;
      if (userPausedFollow && !movingDown) return;
      followLatest = Math.abs(latestScrollTarget(surface) - surface.scrollTop) < 48;
      if (followLatest) {
        userPausedFollow = false;
        scrollLatest();
      }
    }, { passive: true });
  });

  window.addEventListener("resize", () => {
    if (document.hidden || viewportFrame !== null || Date.now() < viewportAnchorSuppressedUntil) return;
    const rect = copilot.getBoundingClientRect();
    if (rect.top >= window.innerHeight * 0.25 || rect.bottom <= window.innerHeight * 0.75) return;
    viewportFrame = requestAnimationFrame(() => {
      viewportFrame = null;
      if (document.hidden || Date.now() < viewportAnchorSuppressedUntil) return;
      const nextRect = copilot.getBoundingClientRect();
      if (nextRect.top >= window.innerHeight * 0.25 || nextRect.bottom <= window.innerHeight * 0.75) return;
      bringDialogueIntoView();
      if (conversation && !conversation.hidden && followLatest) scrollLatest();
    });
  });

  function isVisibleElement(element) {
    if (!element || element.hidden || element.closest("[hidden], [inert]")) return false;
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function canHandleEscape(event) {
    if (event.defaultPrevented || event.isComposing || composing || event.keyCode === 229) return false;
    if ([...document.querySelectorAll('[role="dialog"], [aria-modal="true"]')].some(isVisibleElement)) return false;
    const target = event.target;
    if (target && target !== document && target !== document.body && target !== document.documentElement && !copilot.contains(target)) return false;
    if (!isVisibleElement(copilot)) return false;
    const rect = copilot.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < window.innerHeight;
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !canHandleEscape(event)) return;
    event.preventDefault();
    if (input?.value) {
      clearInput({ blur: true });
    } else if (["dialogue", "entering", "returning"].includes(copilot.dataset.view)) {
      returnToQuestions({ scroll: true, animate: copilot.dataset.view !== "returning" });
    } else {
      viewportAnchorSuppressedUntil = Date.now() + 1000;
      window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
    }
  });

  reducedMotion.addEventListener?.("change", () => {
    if (reducedMotion.matches) {
      copilot.classList.add("is-revealed");
      cardLightFrames.forEach((frame) => cancelAnimationFrame(frame));
      cardLightFrames.clear();
      questionCards.forEach((card) => {
        card.style.removeProperty("--mouse-x");
        card.style.removeProperty("--mouse-y");
      });
      if (copilot.dataset.view === "entering") settleViewEntry?.();
      else if (copilot.dataset.view === "returning") returnToQuestions({ animate: false });
    } else refreshTransition();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (followFrame !== null) cancelAnimationFrame(followFrame);
      followFrame = null;
      followFrameTime = 0;
    } else {
      if (followLatest) scrollLatest();
    }
  });

  renderProjectBlueprint(currentProjectKey);
  updateContextCount();
  resizeInput();
  updateQueryBudget();
  setBusy(false);
  setStatus("STANDBY · 5 FLAGSHIP ARCHIVES");

  // Embedded previews can freeze `window`; expose the adapter only when safe.
  if (Object.isExtensible(window)) {
    window.portfolioCopilot = { CHAT_CONFIG, sendChatMessage };
  }
})();

