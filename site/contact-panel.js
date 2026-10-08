(() => {
  "use strict";

  const layer = document.querySelector("[data-contact-layer]");
  const panel = layer?.querySelector(".contact-panel");
  if (!layer || !panel) return;

  const body = document.body;
  const status = panel.querySelector(".contact-status");
  const openers = [...document.querySelectorAll("[data-contact-open]")];
  const closers = [...layer.querySelectorAll("[data-contact-close]")];
  const copyButtons = [...panel.querySelectorAll("[data-contact-copy]")];
  const tabs = [...panel.querySelectorAll("[data-contact-tab]")];
  const views = [...panel.querySelectorAll("[data-contact-view]")];
  const capabilities = [...panel.querySelectorAll("[data-contact-capability]")];
  const localMotion = new Map();
  const entranceMotion = new Set();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const contact = {
    email: { value: "1150636346@qq.com", label: "邮箱" },
    wechat: { value: "Awjh0302-", label: "微信" },
    phone1: { value: "18268893023", label: "手机" },
    phone2: { value: "17263680632", label: "手机" },
    all: {
      value: "姓名：魏佳豪\n邮箱：1150636346@qq.com\n微信：Awjh0302-\n手机 1：18268893023\n手机 2：17263680632",
      label: "全部联系方式",
    },
  };
  const copyState = new Map(copyButtons.map((button) => {
    const feedback = button.querySelector("[data-copy-feedback]");
    return [button, {
      feedback,
      row: button.closest(".contact-detail"),
      label: feedback?.textContent || "复制",
      disabled: button.disabled,
      ariaDisabled: button.getAttribute("aria-disabled"),
      busy: button.getAttribute("aria-busy"),
      pending: null,
      timer: 0,
    }];
  }));
  const background = new Map();
  let backgroundObserver = null;
  let scrollState = null;
  let state = "closed";
  let returnFocus = null;
  let frame = 0;
  let motionTimer = 0;
  let motionListener = null;
  let motionVersion = 0;
  let copySession = 0;
  let latestCopy = 0;

  function changeState(next) {
    state = next;
    layer.dataset.contactState = next;
    document.dispatchEvent(new CustomEvent("portfolio:contactchange", {
      detail: { open: next !== "closed", state: next },
    }));
  }

  function cancelMotion() {
    motionVersion += 1;
    if (frame) cancelAnimationFrame(frame);
    if (motionTimer) clearTimeout(motionTimer);
    if (motionListener) panel.removeEventListener("transitionend", motionListener);
    frame = motionTimer = 0;
    motionListener = null;
  }

  function waitForMotion(expectedState, milliseconds, done) {
    const version = motionVersion;
    const finish = () => {
      if (version !== motionVersion || state !== expectedState) return;
      cancelMotion();
      done();
    };
    motionListener = (event) => {
      if (event.target === panel && event.propertyName === "transform") finish();
    };
    panel.addEventListener("transitionend", motionListener);
    motionTimer = setTimeout(finish, milliseconds);
  }

  function isolateElement(element) {
    if (!(element instanceof Element) || element === layer || /^(SCRIPT|STYLE|LINK)$/.test(element.tagName)) return;
    if (!background.has(element)) background.set(element, element.getAttribute("inert"));
    element.setAttribute("inert", "");
  }

  function isolatePage() {
    if (scrollState) return;
    const gap = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    const padding = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
    scrollState = {
      padding: body.style.getPropertyValue("padding-right"),
      priority: body.style.getPropertyPriority("padding-right"),
      hadClass: body.classList.contains("contact-is-open"),
    };
    if (gap) body.style.setProperty("padding-right", `${padding + gap}px`, scrollState.priority);
    body.classList.add("contact-is-open");
    [...body.children].forEach(isolateElement);
    backgroundObserver = new MutationObserver((records) => {
      records.forEach((record) => [...record.addedNodes].forEach(isolateElement));
    });
    backgroundObserver.observe(body, { childList: true });
  }

  function restorePage() {
    backgroundObserver?.disconnect();
    backgroundObserver = null;
    background.forEach((inert, element) => {
      if (inert === null) element.removeAttribute("inert");
      else element.setAttribute("inert", inert);
    });
    background.clear();
    if (!scrollState) return;
    if (scrollState.padding) body.style.setProperty("padding-right", scrollState.padding, scrollState.priority);
    else body.style.removeProperty("padding-right");
    if (!scrollState.hadClass) body.classList.remove("contact-is-open");
    scrollState = null;
  }

  function focusableElements() {
    return [...panel.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex], [contenteditable="true"]')]
      .filter((element) => element.tabIndex >= 0 && !element.disabled && element.getAttribute("type") !== "hidden"
        && !element.closest("[hidden], [inert]") && element.getClientRects().length
        && window.getComputedStyle(element).visibility !== "hidden");
  }

  function focusPanel() {
    const focusable = focusableElements();
    const closeButton = focusable.find((element) => element.hasAttribute("data-contact-close"));
    (closeButton || focusable[0] || panel).focus({ preventScroll: true });
  }

  function restoreReturnFocus() {
    const target = returnFocus;
    returnFocus = null;
    if (target instanceof HTMLElement && target.isConnected) {
      target.focus({ preventScroll: true });
      if (document.activeElement === target) return;
      const summary = target.closest("details")?.querySelector("summary");
      if (summary) {
        summary.focus({ preventScroll: true });
        if (document.activeElement === summary) return;
      }
    }
    openers.find((element) => element.isConnected && !element.closest("[inert]") && element.getClientRects().length)
      ?.focus({ preventScroll: true });
  }

  function restoreBusy(button, item) {
    button.disabled = item.disabled;
    if (item.ariaDisabled === null) button.removeAttribute("aria-disabled");
    else button.setAttribute("aria-disabled", item.ariaDisabled);
    if (item.busy === null) button.removeAttribute("aria-busy");
    else button.setAttribute("aria-busy", item.busy);
  }

  function resetCopies() {
    copySession += 1;
    latestCopy += 1;
    copyState.forEach((item, button) => {
      if (item.timer) clearTimeout(item.timer);
      item.timer = 0;
      item.pending = null;
      if (item.feedback) item.feedback.textContent = item.label;
      setCopyVisual(button, item, false);
      restoreBusy(button, item);
    });
    if (status) status.textContent = "";
  }

  function setCopyVisual(button, item, copied) {
    [button, item.row].filter(Boolean).forEach((element) => {
      if (copied) element.classList.add("is-copied");
      else element.classList.remove("is-copied");
    });
  }

  function clearLocalMotion() {
    localMotion.forEach((entry, element) => {
      clearTimeout(entry.timer);
      element.classList.remove(entry.className);
    });
    localMotion.clear();
  }

  function revealLocal(element, className) {
    const previous = localMotion.get(element);
    if (previous) clearTimeout(previous.timer);
    element.classList.remove(className);
    if (reducedMotion.matches) return;
    element.getClientRects();
    element.classList.add(className);
    const timer = setTimeout(() => {
      element.classList.remove(className);
      localMotion.delete(element);
    }, 160);
    localMotion.set(element, { timer, className });
  }

  function clearEntranceMotion() {
    entranceMotion.forEach((animation) => animation.cancel());
    entranceMotion.clear();
  }

  function entranceTargets(view) {
    if (!view) return [];
    if (view.getAttribute("data-contact-view") === "skills") {
      return [view.querySelector(".contact-capability-heading"), ...view.querySelectorAll(".contact-capability")]
        .filter(Boolean).map((element, index) => ({ element, step: index, capability: true }));
    }
    const identity = view.querySelector(".contact-identity");
    const intent = view.querySelector(".contact-intent");
    const details = view.querySelector(".contact-details");
    return [
      { element: identity?.querySelector(".contact-availability"), step: 0 },
      { element: identity?.querySelector("h2"), step: 0 },
      { element: identity?.querySelector(".contact-role"), step: 1 },
      { element: identity?.querySelector(".contact-location"), step: 1 },
      { element: intent?.querySelector(".contact-section-label"), step: 2 },
      { element: intent?.querySelector(".contact-roles"), step: 2 },
      { element: intent?.querySelector(".contact-skills"), step: 3 },
      ...[...(details?.children || [])].map((element, index) => ({ element, step: Math.min(6, 4 + index) })),
      { element: view.querySelector(".contact-copy-all"), step: 6 },
    ].filter(({ element }) => element);
  }

  function revealEntrance(view, opening) {
    clearEntranceMotion();
    if (reducedMotion.matches) return;
    entranceTargets(view).forEach(({ element, step, capability }) => {
      if (typeof element.animate !== "function") return;
      const animation = element.animate([
        { opacity: 0, transform: `translateY(${opening ? 10 : 6}px)` },
        { opacity: 1, transform: "translateY(0px)" },
      ], {
        duration: opening ? 180 : 160,
        delay: opening ? 120 + step * (capability ? 40 : 50) : Math.min(step, 6) * 25,
        easing: "cubic-bezier(.22, .7, .25, 1)",
        fill: "both",
      });
      entranceMotion.add(animation);
      animation.finished.then(() => {
        if (!entranceMotion.has(animation)) return;
        entranceMotion.delete(animation);
        animation.cancel();
      }).catch(() => entranceMotion.delete(animation));
    });
  }

  function activateTab(key, moveFocus = false, animate = true) {
    clearEntranceMotion();
    clearLocalMotion();
    const selected = tabs.find((tab) => tab.getAttribute("data-contact-tab") === key) || tabs[0];
    if (!selected) return;
    const selectedKey = selected.getAttribute("data-contact-tab");
    tabs.forEach((tab) => {
      const active = tab === selected;
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.setAttribute("tabindex", active ? "0" : "-1");
    });
    views.forEach((view) => {
      const active = view.getAttribute("data-contact-view") === selectedKey;
      view.hidden = !active;
      if (active && animate) revealEntrance(view, false);
    });
    const scroll = panel.querySelector(".contact-scroll");
    if (scroll) scroll.scrollTop = 0;
    if (moveFocus) selected.focus({ preventScroll: true });
  }

  function openContact(opener) {
    if (state === "opening" || state === "open") {
      focusPanel();
      return;
    }
    cancelMotion();
    clearEntranceMotion();
    clearLocalMotion();
    resetCopies();
    returnFocus = opener || document.activeElement;
    document.querySelectorAll(".mobile-menu").forEach((menu) => menu.removeAttribute("open"));
    layer.hidden = false;
    activateTab(opener?.dataset.contactStartTab === "skills" ? "skills" : "contact", false, false);
    layer.classList.remove("is-closing");
    isolatePage();
    openers.forEach((element) => element.setAttribute("aria-expanded", "true"));
    changeState("opening");
    focusPanel();
    revealEntrance(views.find((view) => !view.hidden), true);
    const start = () => {
      frame = 0;
      if (state !== "opening") return;
      layer.classList.add("is-open");
      if (reducedMotion.matches) changeState("open");
      else waitForMotion("opening", 300, () => changeState("open"));
    };
    if (reducedMotion.matches) start();
    else frame = requestAnimationFrame(start);
  }

  function finishClosing() {
    cancelMotion();
    layer.hidden = true;
    layer.classList.remove("is-open", "is-closing");
    restorePage();
    openers.forEach((element) => element.setAttribute("aria-expanded", "false"));
    changeState("closed");
    restoreReturnFocus();
  }

  function closeContact() {
    if (state === "closed" || state === "closing") return;
    cancelMotion();
    clearEntranceMotion();
    clearLocalMotion();
    resetCopies();
    layer.classList.add("is-closing");
    layer.classList.remove("is-open");
    changeState("closing");
    if (reducedMotion.matches) finishClosing();
    else waitForMotion("closing", 240, finishClosing);
  }

  function fallbackCopy(text, button, item, valid) {
    const active = document.activeElement;
    const selection = window.getSelection();
    const ranges = [];
    for (let index = 0; selection && index < selection.rangeCount; index += 1) {
      ranges.push(selection.getRangeAt(index).cloneRange());
    }
    let controlSelection = null;
    try {
      if (typeof active?.selectionStart === "number") {
        controlSelection = [active.selectionStart, active.selectionEnd, active.selectionDirection];
      }
    } catch { /* Some input types do not support a selection range. */ }
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.setAttribute("tabindex", "-1");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    textarea.style.fontSize = "16px";
    textarea.style.top = "0";
    textarea.style.left = "0";
    panel.append(textarea);
    try {
      textarea.focus({ preventScroll: true });
      textarea.select();
      return valid() && document.execCommand("copy") === true;
    } catch {
      return false;
    } finally {
      textarea.remove();
      if (valid()) {
        button.disabled = item.disabled;
        if (active instanceof HTMLElement && active.isConnected) active.focus({ preventScroll: true });
        if (controlSelection) {
          try { active.setSelectionRange(...controlSelection); } catch { /* Restore what the control supports. */ }
        }
        if (selection) {
          selection.removeAllRanges();
          ranges.forEach((range) => selection.addRange(range));
        }
      }
    }
  }

  async function copyContact(button) {
    const item = copyState.get(button);
    const field = contact[button.getAttribute("data-contact-copy")];
    if (!item || !field || item.pending || item.disabled || state === "closed" || state === "closing") return;
    const request = { session: copySession, sequence: ++latestCopy };
    item.pending = request;
    if (item.timer) clearTimeout(item.timer);
    item.timer = 0;
    if (item.feedback) item.feedback.textContent = item.label;
    setCopyVisual(button, item, false);
    button.setAttribute("aria-disabled", "true");
    button.setAttribute("aria-busy", "true");
    const valid = () => item.pending === request && request.session === copySession && state !== "closed" && state !== "closing";
    let copied = false;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(field.value);
      copied = true;
    } catch {
      if (valid()) copied = fallbackCopy(field.value, button, item, valid);
    } finally {
      if (valid()) {
        item.pending = null;
        restoreBusy(button, item);
        if (copied && item.feedback) {
          item.feedback.textContent = "已复制";
          setCopyVisual(button, item, true);
          item.timer = setTimeout(() => {
            item.timer = 0;
            if (request.session === copySession) {
              item.feedback.textContent = item.label;
              setCopyVisual(button, item, false);
            }
          }, 1800);
        }
        if (request.sequence === latestCopy && status) {
          status.textContent = copied ? `${field.label}已复制` : "复制失败，请长按或选中上方信息复制。";
        }
      }
    }
  }

  reducedMotion.addEventListener?.("change", () => {
    if (!reducedMotion.matches) return;
    clearEntranceMotion();
    clearLocalMotion();
    if (state === "opening") {
      cancelMotion();
      layer.classList.add("is-open");
      changeState("open");
    } else if (state === "closing") finishClosing();
  });

  openers.forEach((opener) => {
    opener.setAttribute("aria-haspopup", "dialog");
    opener.setAttribute("aria-expanded", "false");
    opener.addEventListener("click", (event) => {
      event.preventDefault();
      openContact(opener);
    });
  });
  closers.forEach((closer) => closer.addEventListener("click", (event) => {
    event.preventDefault();
    closeContact();
  }));
  copyButtons.forEach((button) => button.addEventListener("click", () => copyContact(button)));
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateTab(tab.getAttribute("data-contact-tab")));
    tab.addEventListener("keydown", (event) => {
      let next;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;
      else return;
      event.preventDefault();
      activateTab(tabs[next].getAttribute("data-contact-tab"), true);
    });
  });
  capabilities.forEach((group) => group.addEventListener("toggle", () => {
    if (state === "closed" || state === "closing") return;
    const content = group.querySelector("[data-capability-body]");
    if (!content) return;
    if (group.open) revealLocal(content, "is-revealing");
    else {
      const previous = localMotion.get(content);
      if (previous) clearTimeout(previous.timer);
      localMotion.delete(content);
      content.classList.remove("is-revealing");
    }
  }));

  document.addEventListener("keydown", (event) => {
    if (state === "closed") return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeContact();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = focusableElements();
    const current = document.activeElement;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!focusable.length) {
      event.preventDefault();
      panel.focus({ preventScroll: true });
    } else if (!focusable.includes(current) || (event.shiftKey && current === first) || (!event.shiftKey && current === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus({ preventScroll: true });
    }
  }, true);
  document.addEventListener("focusin", (event) => {
    if (state !== "closed" && !panel.contains(event.target)) focusPanel();
  }, true);
})();
