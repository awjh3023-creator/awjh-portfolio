import { openProductFocus } from './controller-focus.js?v=detail-motion-20260906&media=20261004';

const detailContent = Object.freeze({
  controller: {
    category: 'CONTROL', title: '游戏手柄', subtitle: '尽兴，不止一局。',
    copy: '下一段冒险，从掌心开始。烟熏透明的外观，搭配冰蓝色的细节，让投入游戏的时刻多一分个性。从独自挑战到与伙伴并肩，把热爱握在手中。',
    facts: [['形态', '双摇杆、十字方向键与独立 ABXY 按键'], ['材质', '烟熏透明外壳 · 枪灰金属质感'], ['光线', '冰蓝灯带与摇杆环形光晕']],
  },
  drone: {
    category: 'FLIGHT', title: '四旋翼无人机', subtitle: '换个视角，看世界。',
    copy: '熟悉的风景，也有未曾发现的一面。舒展的四臂轮廓与冰蓝细节，把探索的想象带向更开阔的地方。保持好奇，让每一次出发都有新的视角。',
    facts: [['形态', '四臂结构 · 四个独立旋翼'], ['材质', '深色机身 · 金属质感边缘'], ['光线', '机身冰蓝灯带与冷色轮廓光']],
  },
  keyboard: {
    category: 'TYPE', title: '机械键盘', subtitle: '把灵感，写成可能。',
    copy: '一个念头，一段文字，一个正在成形的作品。让表达从指尖出发。半透明键帽与冰蓝底光相映，清晰的排列与深色轮廓，为创作留下属于自己的节奏。',
    facts: [['形态', '紧凑排列 · 独立键帽'], ['材质', '半透明键帽 · 深色外壳 · 金属边框'], ['光线', '键隙冰蓝底光与边框轮廓光']],
  },
  language: {
    category: 'OUR PHILOSOPHY', title: '让热爱，有自己的形状。', subtitle: '三种表达，同样不设限的灵感。',
    copy: '为游戏投入，为未知出发，为灵感落笔。TRIAD 用深色轮廓、透明层次和一抹冰蓝，把三种不同的热爱联系起来。少一点繁复，多一点属于你的表达。',
    facts: [['轮廓', '清晰线条，保留每种产品的个性'], ['层次', '烟熏透明，与深色外观相映'], ['色彩', '一抹冰蓝，贯穿整个产品系列']],
  },
});

const sheet = document.querySelector('#detail-sheet');
let detailTrigger = null;
document.querySelectorAll('[data-detail]').forEach((button) => {
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', (event) => {
    if (['controller','keyboard','drone'].includes(button.dataset.detail)) {
      openProductFocus(button.dataset.detail, button, { immediate: event.detail === 0 });
      return;
    }
    const content = detailContent[button.dataset.detail];
    if (!content) return;
    document.querySelector('#detail-eyebrow').textContent = content.category;
    document.querySelector('#detail-title').textContent = content.title;
    document.querySelector('#detail-subtitle').textContent = content.subtitle;
    document.querySelector('#detail-copy').textContent = content.copy;
    const facts = document.querySelector('#detail-facts');
    facts.replaceChildren(...content.facts.map(([name, value]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = name;
      description.textContent = value;
      row.append(term, description);
      return row;
    }));
    detailTrigger = button;
    sheet.showModal();
    sheet.querySelector('.detail-close').focus();
  });
});
sheet.querySelectorAll('.detail-close, .detail-back').forEach((button) => button.addEventListener('click', () => sheet.close()));
sheet.addEventListener('click', (event) => {
  if (event.target !== sheet) return;
  const bounds = sheet.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) sheet.close();
});
sheet.addEventListener('close', () => detailTrigger?.focus({ preventScroll: true }));

// UI entrance is independent of video playback and runs once per element.
function setupEntrance() {
  const heading = document.querySelector('#exhibition-title');
  // Preserve the real heading and its text; only add inline animation wrappers.
  if (heading && !heading.dataset.motionTitle) {
    [...heading.childNodes].forEach(node => {
      if (node.nodeType === 3 && node.textContent.trim()) {
        const line = document.createElement('span');
        line.className = 'overview-title-line overview-title-line--primary';
        line.textContent = node.textContent;
        node.replaceWith(line);
      } else if (node.nodeType === 1 && node.tagName === 'SPAN') node.classList.add('overview-title-line');
    });
    heading.dataset.motionTitle = 'true';
  }
  const elements = [...document.querySelectorAll('[data-reveal]')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.product-entry[data-reveal]').forEach((entry,index) => entry.style.setProperty('--reveal-delay', `${index * 80}ms`));
  if (reducedMotion.matches || !('IntersectionObserver' in window)) {
    elements.forEach(element => { element.dataset.entrance = 'immediate'; });
    return;
  }
  let observer;
  const candidates = new Set();
  const visible = () => !document.hidden && window.__triadEmbed?.active !== false;
  const reveal = (element, immediate = false) => {
    if (element.dataset.entrance !== 'pending' && !immediate) return;
    if (!immediate && !visible()) return;
    element.dataset.entrance = immediate ? 'immediate' : 'entered';
    candidates.delete(element);
    observer?.unobserve(element);
  };
  const syncVisibility = () => {
    if (visible()) candidates.forEach(element => reveal(element));
    else {
      // Complete finite decoration offscreen; never let a returning scroll replay it.
      elements.filter(element => element.dataset.entrance === 'entered').forEach(element => {
        element.getAnimations?.({subtree:true}).forEach(animation => { try { animation.finish(); } catch {} });
      });
    }
  };
  try {
    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.intersectionRatio >= .15) {
          candidates.add(entry.target);
          reveal(entry.target);
        } else candidates.delete(entry.target);
      });
    }, { threshold: .15, rootMargin: '0px 0px -4% 0px' });
    elements.forEach((element) => {
      element.dataset.entrance = 'pending';
      observer.observe(element);
    });
    // Hidden, still-tabbable content must never leave keyboard focus invisible.
    document.addEventListener('focusin', (event) => {
      elements.forEach((element) => {
        if (element.contains(event.target)) reveal(element, true);
      });
    });
    reducedMotion.addEventListener('change', (event) => {
      if (event.matches) {
        observer.disconnect();
        elements.forEach((element) => reveal(element, true));
      }
    });
    window.addEventListener('triadhostvisibilitychange', syncVisibility);
    document.addEventListener('visibilitychange', syncVisibility);
  } catch {
    observer?.disconnect();
    elements.forEach((element) => reveal(element, true));
  }
}
setupEntrance();

// One visual relationship: the named product entry and its existing small
// hotspot hint respond together. No video, camera or hit-target transforms.
function setupProductFeedback() {
  const film = document.querySelector('#exhibition');
  if (!film) return;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const groups = new Map(['controller','drone','keyboard'].map(key => [key, [
    ...film.querySelectorAll(`.product-entry[data-detail="${key}"]`),
    document.querySelector(`#${key}-hotspot`),
  ].filter(Boolean)]));
  let hovered = null, focused = null, input = 'pointer', inView = true;
  const controls = [...film.querySelectorAll('.product-entry, .controller-hotspot, .wordmark')];
  const active = () => inView && !document.hidden && window.__triadEmbed?.active !== false && !document.body.classList.contains('is-controller-focused');
  const release = () => controls.forEach(control => control.classList.remove('is-overview-pressed'));
  const reflect = () => {
    const enabled = active();
    const selected = enabled ? hovered || focused : null;
    const immediate = input === 'keyboard' || reducedMotion.matches || !enabled;
    groups.forEach((nodes,key) => nodes.forEach(node => {
      node.classList.toggle('is-link-immediate', immediate);
      node.classList.toggle('is-product-linked', key === selected);
    }));
    controls.forEach(control => control.classList.toggle('is-overview-immediate', immediate));
    if (!enabled) { hovered = null; release(); }
  };
  groups.forEach((nodes,key) => nodes.forEach(node => {
    node.addEventListener('pointerenter', event => {
      if (!finePointer.matches || event.pointerType === 'touch') return;
      input = 'pointer'; hovered = key; reflect();
    });
    node.addEventListener('pointerleave', () => { if (hovered === key) hovered = null; reflect(); });
    node.addEventListener('focusin', () => {
      if (node.matches(':focus-visible')) input = 'keyboard';
      focused = input === 'keyboard' ? key : null; reflect();
    });
    node.addEventListener('focusout', () => queueMicrotask(() => {
      focused = [...groups].find(([,items]) => items.some(item => item.contains(document.activeElement) && (input === 'keyboard' || item.matches(':focus-visible'))))?.[0] || null;
      reflect();
    }));
  }));
  controls.forEach(control => {
    control.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !active()) return;
      input = 'pointer'; reflect(); control.classList.add('is-overview-pressed');
    });
    control.addEventListener('pointerleave', release);
  });
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);
  document.addEventListener('keydown', () => { input = 'keyboard'; hovered = null; release(); reflect(); });
  window.addEventListener('blur', () => { hovered = null; release(); reflect(); });
  window.addEventListener('triadhostvisibilitychange', reflect);
  document.addEventListener('visibilitychange', reflect);
  finePointer.addEventListener('change', () => { if (!finePointer.matches) hovered = null; reflect(); });
  reducedMotion.addEventListener('change', reflect);
  const bodyObserver = new MutationObserver(reflect);
  if (document.body) bodyObserver.observe(document.body, {attributes:true,attributeFilter:['class']});
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      inView = entries.some(entry => entry.isIntersecting);
      reflect();
    });
    observer.observe(film);
  }
  reflect();
}
setupProductFeedback();
