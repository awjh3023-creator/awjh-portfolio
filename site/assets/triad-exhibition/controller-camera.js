const DURATION_MS = 850;
const FALLBACK_VIDEO_SIZE = Object.freeze({ width: 3840, height: 2160 });
// Conservative envelopes include the motion seen in the existing intro and
// loop contact sheets. Controller coordinates intentionally match its approved
// camera exactly; side envelopes also include rotor rings and keyboard edges.
const PRODUCTS = Object.freeze({
  controller: Object.freeze({ subject: { left: 0.38, right: 0.63, top: 0.36, bottom: 0.71 }, center: { x: 0.5, y: 0.53 }, desktopScale: 1.55 }),
  drone: Object.freeze({ subject: { left: 0.058, right: 0.312, top: 0.39, bottom: 0.60 }, center: { x: 0.18, y: 0.49 }, desktopScale: 1.65 }),
  keyboard: Object.freeze({ subject: { left: 0.71, right: 0.95, top: 0.425, bottom: 0.64 }, center: { x: 0.83, y: 0.525 }, desktopScale: 1.65 }),
});
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
const finite = (value) => Number.isFinite(value);

function validateRect(rect, name) {
  if (!rect || !['x', 'y', 'width', 'height'].every((key) => finite(rect[key])) || rect.width <= 0 || rect.height <= 0) {
    throw new RangeError(`${name} requires finite x/y and positive width/height.`);
  }
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

function project(rect, base, transform) {
  return {
    x: base.x + transform.x + rect.x * transform.scale,
    y: base.y + transform.y + rect.y * transform.scale,
    width: rect.width * transform.scale,
    height: rect.height * transform.scale,
  };
}

function profileFor(product) {
  if (!Object.hasOwn(PRODUCTS, product)) throw new RangeError(`Unknown product: ${product}`);
  return PRODUCTS[product];
}

function contains(outer, inner) {
  const tolerance = 0.001;
  return inner.x >= outer.x - tolerance && inner.y >= outer.y - tolerance &&
    inner.x + inner.width <= outer.x + outer.width + tolerance &&
    inner.y + inner.height <= outer.y + outer.height + tolerance;
}

function constrainAxis({ ideal, base, scale, subjectStart, subjectLength, sourceStart, sourceLength, targetStart, targetLength, coverageStart, coverageLength }) {
  const subjectMinimum = targetStart - base - subjectStart * scale;
  const subjectMaximum = targetStart + targetLength - base - (subjectStart + subjectLength) * scale;
  const minimum = Math.max(subjectMinimum, coverageStart + coverageLength - base - (sourceStart + sourceLength) * scale);
  const maximum = Math.min(subjectMaximum, coverageStart - base - sourceStart * scale);
  // If the source cannot cover the entire requested window at this scale, keep
  // the product complete and expose coverage metrics instead of silently crop.
  return minimum <= maximum ? clamp(ideal, minimum, maximum) : clamp(ideal, subjectMinimum, subjectMaximum);
}

// Pure geometry. All rects are CSS pixels; targetRect and stageRect use the
// viewport origin, while contain/subject/hotspot rects use the stage origin.
export function computeControllerCameraGeometry({ stageRect, videoSize, targetRect = null, preferredScale = null, product = 'controller', pixelRatio = 1 }) {
  const profile = profileFor(product);
  const subject = profile.subject;
  const anchor = profile.center;
  const base = validateRect(stageRect, 'stageRect');
  if (!videoSize || !finite(videoSize.width) || !finite(videoSize.height) || videoSize.width <= 0 || videoSize.height <= 0) {
    throw new RangeError('videoSize requires positive finite dimensions.');
  }
  if (preferredScale !== null && !finite(preferredScale)) throw new RangeError('preferredScale must be finite.');
  if (!finite(pixelRatio) || pixelRatio <= 0) throw new RangeError('pixelRatio must be positive and finite.');
  const target = targetRect ? validateRect(targetRect, 'targetRect') : null;
  const containScale = Math.min(base.width / videoSize.width, base.height / videoSize.height);
  const containRect = {
    x: (base.width - videoSize.width * containScale) / 2,
    y: (base.height - videoSize.height * containScale) / 2,
    width: videoSize.width * containScale,
    height: videoSize.height * containScale,
  };
  const subjectRect = {
    x: containRect.x + containRect.width * subject.left,
    y: containRect.y + containRect.height * subject.top,
    width: containRect.width * (subject.right - subject.left),
    height: containRect.height * (subject.bottom - subject.top),
  };
  const center = {
    x: containRect.x + containRect.width * anchor.x,
    y: containRect.y + containRect.height * anchor.y,
  };
  const halfWidth = Math.max(center.x - subjectRect.x, subjectRect.x + subjectRect.width - center.x);
  const halfHeight = Math.max(center.y - subjectRect.y, subjectRect.y + subjectRect.height - center.y);
  const fitScale = target ? Math.min(target.width / (2 * halfWidth), target.height / (2 * halfHeight)) : null;
  const desiredScale = preferredScale ?? (base.width <= 820 ? 2.35 : profile.desktopScale);
  const maximumScale = base.width <= 820 ? 2.65 : 1.65;
  // A very small detail area may require less than the preferred zoom: fitting
  // the whole controller takes priority over a minimum magnification.
  // The film keyboard occupies only part of a 4K frame. Do not magnify its
  // source pixels on high-density displays; keep the accepted camera pan.
  const nativeScaleLimit = product==='keyboard' ? 1/(containScale*Math.max(1,pixelRatio)) : Infinity;
  const scale = target ? Math.min(clamp(desiredScale, 0.01, maximumScale), fitScale, nativeScaleLimit) : 1;
  const transform = target ? {
    x: target.x + target.width / 2 - base.x - center.x * scale,
    y: target.y + target.height / 2 - base.y - center.y * scale,
    scale,
  } : { x: 0, y: 0, scale: 1 };
  const sourceCoverageRect = target ? {
    x: 0, y: target.y,
    width: base.width <= 820 ? base.width : target.x + target.width,
    height: target.height,
  } : null;
  if (target && product !== 'controller') {
    transform.x = constrainAxis({
      ideal: transform.x, base: base.x, scale,
      subjectStart: subjectRect.x, subjectLength: subjectRect.width,
      sourceStart: containRect.x, sourceLength: containRect.width,
      targetStart: target.x, targetLength: target.width,
      coverageStart: sourceCoverageRect.x, coverageLength: sourceCoverageRect.width,
    });
    transform.y = constrainAxis({
      ideal: transform.y, base: base.y, scale,
      subjectStart: subjectRect.y, subjectLength: subjectRect.height,
      sourceStart: containRect.y, sourceLength: containRect.height,
      targetStart: target.y, targetLength: target.height,
      coverageStart: sourceCoverageRect.y, coverageLength: sourceCoverageRect.height,
    });
  }
  const subjectProjectedBox = project(subjectRect, base, transform);
  const renderSourceRect = project(containRect, base, transform);
  const hotspotWidth = Math.min(base.width, Math.max(44, subjectRect.width + 16));
  const hotspotHeight = Math.min(base.height, Math.max(44, subjectRect.height + 16));
  const hotspotRect = {
    x: clamp(subjectRect.x + subjectRect.width / 2 - hotspotWidth / 2, 0, base.width - hotspotWidth),
    y: clamp(subjectRect.y + subjectRect.height / 2 - hotspotHeight / 2, 0, base.height - hotspotHeight),
    width: hotspotWidth,
    height: hotspotHeight,
  };
  const fitsTarget = !target || contains(target, subjectProjectedBox);
  return {
    product,
    baseRect: base, nativeVideoSize: { ...videoSize }, containRect, containScale,
    subjectRect, subjectCenter: center, hotspotRect, targetRect: target,
    transform, scale, fitScale, fitsTarget, subjectProjectedBox, desiredScale, maximumScale, nativeScaleLimit, pixelRatio,
    renderSourceRect, sourceCoverageRect,
    sourceCoversCanvas: !sourceCoverageRect || contains(renderSourceRect, sourceCoverageRect),
    nativeSubjectRect: { x: videoSize.width * subject.left, y: videoSize.height * subject.top, width: videoSize.width * (subject.right - subject.left), height: videoSize.height * (subject.bottom - subject.top) },
    centerBias: target ? {
      x: base.x + transform.x + center.x * scale - (target.x + target.width / 2),
      y: base.y + transform.y + center.y * scale - (target.y + target.height / 2),
    } : { x: 0, y: 0 },
    sourcePixelsPerCssPixel: 1 / (containScale * scale),
  };
}

function parseRestoreTransform(value) {
  if (value === 'none') return { x: 0, y: 0, scale: 1 };
  if (typeof value !== 'string') throw new TypeError('Restore transform must be a CSS transform string.');
  const number = '([-+]?\\d*\\.?\\d+(?:e[-+]?\\d+)?)';
  const pattern = new RegExp(`^translate(?:3d)?\\(\\s*${number}px\\s*,\\s*${number}px(?:\\s*,\\s*0(?:px)?)?\\s*\\)\\s+scale\\(\\s*${number}\\s*\\)$`, 'i');
  const match = value.trim().match(pattern);
  if (!match) throw new RangeError('Use translate(Xpx, Ypx) scale(S), with uniform positive scale.');
  const [x, y, scale] = match.slice(1).map(Number);
  if (![x, y, scale].every(finite) || scale <= 0) throw new RangeError('Restore transform must be finite with a positive scale.');
  return { x, y, scale };
}

export function createControllerCamera({ stage, hotspot = null, hotspots = {} }) {
  if (!stage?.ownerDocument?.defaultView) throw new TypeError('A mounted stage element is required.');
  const view = stage.ownerDocument.defaultView;
  const videos = [...stage.querySelectorAll('video')];
  const preference = view.matchMedia?.('(prefers-reduced-motion: reduce)');
  const originalStageStyle = Object.fromEntries(['transform', 'transformOrigin', 'transition'].map((key) => [key, stage.style[key]]));
  const productHotspots = Object.fromEntries(Object.keys(PRODUCTS).map((key) => [key, hotspots[key] || (key === 'controller' ? hotspot : null)]).filter(([, element]) => element));
  const originalHotspotStyles = new Map(Object.values(productHotspots).map((element) => [element, Object.fromEntries(['left', 'top', 'width', 'height'].map((key) => [key, element.style[key]]))]));
  let destroyed = false;
  let targetRect = null;
  let geometry = null;
  let mode = 'overview';
  let pending = null;
  let nativeSizeSource = 'fallback';
  let hasCommand = false;
  let commandId = 0;
  let restoreTransform = null;
  let product = 'controller';

  function measure() {
    const computed = view.getComputedStyle(stage);
    const width = stage.offsetWidth;
    const height = stage.offsetHeight;
    if (!(width > 0 && height > 0)) return null;
    // A fixed stage's computed left/top are its untransformed viewport origin.
    // For the overview only, the untransformed offset parent supplies its origin.
    // Never use stage.getBoundingClientRect(): it already includes the camera.
    const parent = stage.offsetParent;
    const parentRect = computed.position === 'fixed' ? null : parent?.getBoundingClientRect();
    const base = {
      x: computed.position === 'fixed' ? Number.parseFloat(computed.left) : (parentRect?.left || 0) + (parent?.clientLeft || 0) + stage.offsetLeft - (parent?.scrollLeft || 0),
      y: computed.position === 'fixed' ? Number.parseFloat(computed.top) : (parentRect?.top || 0) + (parent?.clientTop || 0) + stage.offsetTop - (parent?.scrollTop || 0),
      width, height,
    };
    if (!finite(base.x) || !finite(base.y)) return null;
    const active = videos.find((video) => video.classList.contains('is-active') && video.videoWidth > 0 && video.videoHeight > 0);
    const sizedVideo = active || videos.find((video) => video.videoWidth > 0 && video.videoHeight > 0);
    const videoSize = sizedVideo ? { width: sizedVideo.videoWidth, height: sizedVideo.videoHeight } : FALLBACK_VIDEO_SIZE;
    nativeSizeSource = sizedVideo ? 'video-metadata' : 'fallback';
    const result = computeControllerCameraGeometry({ stageRect: base, videoSize, targetRect, product, pixelRatio:view.devicePixelRatio||1 });
    if (restoreTransform) {
      result.transform = { ...restoreTransform };
      result.scale = restoreTransform.scale;
      result.subjectProjectedBox = project(result.subjectRect, result.baseRect, result.transform);
      result.renderSourceRect = project(result.containRect, result.baseRect, result.transform);
      result.sourcePixelsPerCssPixel = 1 / (result.containScale * result.scale);
    }
    return result;
  }

  function updateHotspot() {
    if (!geometry) return;
    for (const [key, element] of Object.entries(productHotspots)) {
      const rect = computeControllerCameraGeometry({ stageRect: geometry.baseRect, videoSize: geometry.nativeVideoSize, product: key }).hotspotRect;
      Object.assign(element.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    }
  }

  function finishPending(status) {
    if (!pending) return;
    const previous = pending;
    pending = null;
    view.clearTimeout(previous.timer);
    stage.removeEventListener('transitionend', previous.onEnd);
    previous.resolve({ status });
  }

  function apply(immediate = false) {
    if (destroyed) return Promise.resolve({ status: 'destroyed' });
    geometry = measure();
    updateHotspot();
    if (!geometry) {
      finishPending('unmeasurable');
      return Promise.resolve({ status: 'unmeasurable' });
    }
    if (!hasCommand) return Promise.resolve({ status: 'unchanged' });
    const { x, y, scale } = geometry.transform;
    const transform = `translate(${x}px, ${y}px) scale(${scale})`;
    const instant = immediate || Boolean(preference?.matches);
    if (!instant && stage.style.transform === transform) return pending?.promise || Promise.resolve({ status: 'unchanged' });
    finishPending('superseded');
    stage.style.transformOrigin = '0 0';
    stage.style.transition = instant ? 'none' : `transform ${DURATION_MS}ms var(--ease-in-out, cubic-bezier(0.77, 0, 0.175, 1))`;
    stage.style.transform = transform;
    if (instant) return Promise.resolve({ status: 'complete' });
    let resolve;
    const promise = new Promise((done) => { resolve = done; });
    const onEnd = (event) => {
      if (event.target === stage && event.propertyName === 'transform') finishPending('complete');
    };
    const timer = view.setTimeout(() => finishPending('fallback'), DURATION_MS + 160);
    // transitioncancel from an older retarget must not finish the new movement.
    stage.addEventListener('transitionend', onEnd);
    pending = { promise, resolve, onEnd, timer };
    return promise;
  }

  function renderedTransform() {
    const value = view.getComputedStyle(stage).transform;
    if (!value || value === 'none') return { x: 0, y: 0, scale: 1 };
    try {
      if (view.DOMMatrixReadOnly && value && value !== 'none') {
        const matrix = new view.DOMMatrixReadOnly(value);
        return { x: matrix.m41, y: matrix.m42, scale: matrix.m11 };
      }
    } catch { /* The intended transform remains available before composition. */ }
    return geometry?.transform || { x: 0, y: 0, scale: 1 };
  }

  function refresh() { return apply(false); }
  const onReducedMotionChange = () => { if (preference.matches) void apply(true); };
  preference?.addEventListener?.('change', onReducedMotionChange);
  videos.forEach((video) => video.addEventListener('loadedmetadata', refresh));
  const observer = view.ResizeObserver ? new view.ResizeObserver(() => { void refresh(); }) : null;
  observer?.observe(stage);
  if (!observer) view.addEventListener('resize', refresh);
  geometry = measure();
  updateHotspot();

  return Object.freeze({
    focus({ targetRect: nextTargetRect, immediate = false, product: nextProduct = 'controller' }) {
      if (destroyed) return Promise.resolve({ status: 'destroyed' });
      profileFor(nextProduct);
      targetRect = validateRect(nextTargetRect, 'targetRect');
      product = nextProduct;
      commandId += 1;
      hasCommand = true;
      restoreTransform = null;
      mode = 'focus';
      return apply(immediate);
    },
    reset({ transform = null, immediate = false } = {}) {
      if (destroyed) return Promise.resolve({ status: 'destroyed' });
      restoreTransform = transform === null ? null : parseRestoreTransform(transform);
      targetRect = null;
      mode = 'overview';
      hasCommand = true;
      const resetId = ++commandId;
      return apply(immediate).then((result) => {
        if (commandId === resetId) {
          hasCommand = false;
          restoreTransform = null;
        }
        return result;
      });
    },
    refresh,
    getMetrics() {
      const rendered = renderedTransform();
      return {
        mode, destroyed, animating: Boolean(pending), nativeSizeSource,
        reducedMotion: Boolean(preference?.matches), measurable: Boolean(geometry),
        ...(geometry ? structuredClone(geometry) : {}),
        renderedTransform: { ...rendered },
        renderedSubjectBox: geometry ? project(geometry.subjectRect, geometry.baseRect, rendered) : null,
        renderedSourceRect: geometry ? project(geometry.containRect, geometry.baseRect, rendered) : null,
      };
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      finishPending('destroyed');
      observer?.disconnect();
      if (!observer) view.removeEventListener('resize', refresh);
      videos.forEach((video) => video.removeEventListener('loadedmetadata', refresh));
      preference?.removeEventListener?.('change', onReducedMotionChange);
      Object.assign(stage.style, originalStageStyle);
      for (const [element, originalStyle] of originalHotspotStyles) Object.assign(element.style, originalStyle);
    },
  });
}
