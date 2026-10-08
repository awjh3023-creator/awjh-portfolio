export function fillPlanePixels(pixels, node, mask, plane) {
  for (let y = 0; y < node.h; y++) {
    const ny = (node.y + y + .5 - mask.y) / (mask.h / 2);
    for (let x = 0; x < node.w; x++) {
      const nx = (node.x + x + .5 - mask.x) / (mask.w / 2);
      const offset = 4 * (y * node.w + x);
      for (let channel = 0; channel < 3; channel++) {
        pixels[offset + channel] = plane[channel] + nx * plane[channel + 3] + ny * plane[channel + 6];
      }
      pixels[offset + 3] = 255;
    }
  }
}

export function buildSourcePlanes(source, colors, nodes, masks) {
  const specs = [];
  let byteLength = 0;
  colors.forEach((color, index) => {
    if (!color?.plane) return;
    const node = nodes[index];
    const length = node.w * node.h * 4;
    specs.push({index, offset:byteLength, length, width:node.w, height:node.h, plane:color.plane});
    byteLength += length;
  });
  const buffer = new ArrayBuffer(byteLength);
  for (const spec of specs) {
    const pixels = new Uint8ClampedArray(buffer, spec.offset, spec.length);
    fillPlanePixels(pixels, nodes[spec.index], masks[spec.index], spec.plane);
  }
  return {
    type:'source', source:String(source), buffer,
    entries:specs.map(({index,offset,length,width,height}) => ({index,offset,length,width,height})),
  };
}

const workerScope = typeof self !== 'undefined' && typeof document === 'undefined' ? self : null;
if (workerScope) {
  let paused = false;
  const resumeWaiters = new Set();
  const prioritySources = [];
  const waitUntilResumed = () => paused ? new Promise((resolve) => resumeWaiters.add(resolve)) : Promise.resolve();
  workerScope.addEventListener('message', async ({data}) => {
    if (data?.type === 'pause') {
      paused = true;
      return;
    }
    if (data?.type === 'resume') {
      paused = false;
      for (const resolve of resumeWaiters) resolve();
      resumeWaiters.clear();
      return;
    }
    if (data?.type === 'priority') {
      prioritySources.push(String(data.source));
      return;
    }
    if (data?.type !== 'prepare') return;
    try {
      const seen = new Set();
      const order = [];
      for (const source of [...data.sourceOrder, ...Object.keys(data.colors)]) {
        const key = String(source);
        if (!seen.has(key) && data.colors[key]) { seen.add(key); order.push(key); }
      }
      const completed = new Set();
      let cursor = 0;
      while (completed.size < order.length) {
        await waitUntilResumed();
        let source = null;
        while (prioritySources.length && source === null) {
          const candidate = prioritySources.shift();
          if (data.colors[candidate] && !completed.has(candidate)) source = candidate;
        }
        while (source === null && cursor < order.length) {
          const candidate = order[cursor++];
          if (!completed.has(candidate)) source = candidate;
        }
        if (source === null) break;
        const result = buildSourcePlanes(source, data.colors[source], data.nodes, data.masks);
        completed.add(source);
        workerScope.postMessage(result, [result.buffer]);
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      workerScope.postMessage({type:'complete'});
    } catch {
      workerScope.postMessage({type:'error'});
    }
  });
}
