// Crisp web typography, registered to the unchanged film's keyboard plane.
// This is a label repair layer, not newly recovered photographic detail.
const stage = document.querySelector('.film__stage');
const dialog = document.querySelector('#controller-focus');
const videos = [...stage.querySelectorAll('video')];
let data, layer, svg, context, nodes = [], running = false, raf = 0, lastKey = '', status = 'loading', currentSourceFrame = -1;
let paintCount = 0, frameCallbacksFired = 0;
let baseScale = 1, resizeObserver;
const timestamps = new WeakMap();
const requests = new Map();
const videoFrameDriven = videos.length > 0 && videos.every((video) => typeof video.requestVideoFrameCallback === 'function');
const activeVideo = () => videos[window.filmControls?.activeIndex ?? 0];
// Cache only the original per-key RGBA planes, not full-frame textures.
// Source-frame keys are shared by intro/idle; the drawing and PTS path below
// remains synchronous. LRU eviction keeps retained pixel buffers <= 64 MiB.
const PATCH_CACHE_BUDGET = 64 * 1024 * 1024;
const patchCache = new Map();
let cacheBytes = 0, cacheHits = 0, cacheMisses = 0, cacheEvictions = 0;
// The worker prepares the exact same clamped RGBA planes off the main thread.
// A worker failure never changes rendering: planePixels() keeps the original
// synchronous implementation as a pixel-identical fallback.
const preparedPlanes = new Map();
let preparedBytes = 0, preparedHits = 0, precomputeStatus = 'idle', precomputeWorker = null;
let preparedSourceCount = 0;
let refreshPrecomputeTimeout = null;
let workerPrecomputeAvailable = false, underflowCount = 0;
let diagnosticKeyboardDisabled = false;
try {
  const parentSearch = window.parent !== window ? new URLSearchParams(window.parent.location.search) : null;
  diagnosticKeyboardDisabled = parentSearch?.get('perfKeyboard') === 'off';
} catch {
  diagnosticKeyboardDisabled = false;
}
function retainPatch(key, image) {
  const bytes = image.data.byteLength;
  if (bytes <= PATCH_CACHE_BUDGET) {
    while (cacheBytes + bytes > PATCH_CACHE_BUDGET && patchCache.size) {
      const oldest = patchCache.keys().next().value;
      cacheBytes -= patchCache.get(oldest).data.byteLength;
      patchCache.delete(oldest); cacheEvictions += 1;
    }
    patchCache.set(key, image); cacheBytes += bytes;
  }
  return image;
}
function planePixels(source, index, node, label, p) {
  const key = `${source}:${index}`;
  const cached = patchCache.get(key);
  if (cached) {
    cacheHits += 1;
    patchCache.delete(key); patchCache.set(key, cached);
    return cached;
  }
  const prepared = preparedPlanes.get(key);
  if (prepared) {
    preparedPlanes.delete(key);
    preparedBytes -= prepared.pixels.byteLength;
    preparedHits += 1;
    let image;
    try {
      image = new ImageData(prepared.pixels, node.w, node.h);
    } catch {
      image = node.pc.createImageData(node.w, node.h);
      image.data.set(prepared.pixels);
    }
    return retainPatch(key, image);
  }
  cacheMisses += 1;
  const image = node.pc.createImageData(node.w, node.h);
  const m = label.mask ?? label, pixels = image.data;
  for (let y = 0; y < node.h; y++) {
    const ny = (node.y + y + .5 - m.y) / (m.h / 2);
    for (let x = 0; x < node.w; x++) {
      const nx = (node.x + x + .5 - m.x) / (m.w / 2), offset = 4 * (y * node.w + x);
      for (let k = 0; k < 3; k++) pixels[offset + k] = p[k] + nx * p[k + 3] + ny * p[k + 6];
      pixels[offset + 3] = 255;
    }
  }
  return retainPatch(key, image);
}
function receivePreparedSource(message) {
  const source = String(message.source);
  let accepted = false;
  for (const entry of message.entries) {
    const key = `${source}:${entry.index}`;
    if (patchCache.has(key) || preparedPlanes.has(key)) continue;
    const node = nodes[entry.index];
    if (!node || node.w !== entry.width || node.h !== entry.height) continue;
    const pixels = new Uint8ClampedArray(message.buffer, entry.offset, entry.length);
    preparedPlanes.set(key, {pixels, width:entry.width, height:entry.height});
    preparedBytes += pixels.byteLength;
    accepted = true;
  }
  if (accepted) preparedSourceCount += 1;
  publishCacheStats();
}
function precomputeAllowed() {
  return !document.hidden && (window.__triadEmbed?.prepareActive ?? true);
}
function syncPrecomputeActivity() {
  precomputeWorker?.postMessage({type:precomputeAllowed()?'resume':'pause'});
  refreshPrecomputeTimeout?.();
}
function startPlanePrecompute() {
  if (typeof Worker !== 'function') {
    precomputeStatus = 'unsupported';
    publishCacheStats();
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    let finished = false, readySettled = false;
    const resolveReady = (value) => {
      if (readySettled) return;
      readySettled = true;
      resolve(value);
    };
    const finish = (nextStatus) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      refreshPrecomputeTimeout = null;
      precomputeStatus = nextStatus;
      precomputeWorker?.terminate();
      precomputeWorker = null;
      publishCacheStats();
      const usable = nextStatus === 'complete';
      workerPrecomputeAvailable = usable;
      resolveReady(usable);
    };
    let timeout = 0;
    const armTimeout = () => {
      clearTimeout(timeout);
      timeout = 0;
      // Time spent outside the prewarm range is an intentional pause, not a
      // worker failure. Restart the watchdog only while preparation is allowed.
      if (!finished && precomputeAllowed()) timeout = setTimeout(() => finish('timeout'), 8000);
    };
    refreshPrecomputeTimeout = armTimeout;
    try {
      precomputeStatus = 'running';
      precomputeWorker = new Worker(new URL('./keyboard-legends-worker.js?v=c4d-web-final4-20260907&media=20261004', import.meta.url), {type:'module'});
      precomputeWorker.addEventListener('message', ({data:message}) => {
        if (message?.type === 'source') {
          receivePreparedSource(message);
          armTimeout();
          // Twelve source frames cover the first 200ms of a 60fps entrance.
          // Continue filling the exact same cache in the background.
          if (preparedSourceCount >= 12) resolveReady(true);
        }
        if (message?.type === 'complete') finish('complete');
        if (message?.type === 'error') finish('failed');
      });
      precomputeWorker.addEventListener('error', () => finish('failed'), {once:true});
      const masks = data.labels.map((label) => {
        const mask = label.mask ?? label;
        return {x:mask.x, y:mask.y, w:mask.w, h:mask.h};
      });
      const sourceOrder = [...new Set([
        ...data.intro_output_frame_to_source_frame,
        ...data.idle_output_frame_to_source_frame,
      ])];
      precomputeWorker.postMessage({
        type:'prepare', masks, colors:data.colors, sourceOrder,
        nodes:nodes.map(({x,y,w,h}) => ({x,y,w,h})),
      });
      syncPrecomputeActivity();
    } catch {
      finish('failed');
    }
  });
}
function publishCacheStats() {
  // Runtime diagnostics are exposed through the read-only __keyboardLegends
  // getters below. Mirroring the same values into DOM data attributes caused
  // avoidable style invalidation in the frame-synchronised paint path.
}
export function multiply3(a,b) {
  return a.map((row,i)=>row.map((_,j)=>row.reduce((sum,x,k)=>sum+x*b[k][j],0)));
}
export function sourceFrameForTime(mapping,time,clock='presented') {
  // RVFC mediaTime is an actual frame PTS rounded to microseconds, not a
  // continuously advancing playback clock. floor(0.283333 * 60) selects
  // frame16 although the displayed frame is17. Never floor presented PTS.
  const index=clock==='presented'?Math.round(time*60):Math.floor(time*60+0.00001);
  return mapping[Math.max(0,Math.min(mapping.length-1,index))];
}
function projection(h) {
  return `matrix3d(${[h[0][0],h[1][0],0,h[2][0],h[0][1],h[1][1],0,h[2][1],0,0,1,0,h[0][2],h[1][2],0,h[2][2]].join(',')})`;
}
function sizeLayer() {
  if(!layer)return;
  const w=stage.clientWidth,h=stage.clientHeight;
  baseScale=Math.min(w/3840,h/2160);
  const transform=`translate(${(w-3840*baseScale)/2}px,${(h-2160*baseScale)/2}px) scale(${baseScale})`;
  if(layer.style.transform!==transform)layer.style.transform=transform;
}
function makeLayer() {
  layer=document.createElement('div');
  layer.className='keyboard-legend-layer'; layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{position:'absolute',left:'0',top:'0',width:'3840px',height:'2160px',pointerEvents:'none',transformOrigin:'0 0',zIndex:'2',display:'none'});
  // One transparent texture avoids 83 live SVG-filter surfaces competing with
  // the 4K video decoder. Typography is drawn at twice the native cap density.
  svg=document.createElement('canvas');svg.width=1680;svg.height=760;
  context=svg.getContext('2d',{alpha:true});
  Object.assign(svg.style,{position:'absolute',left:'0',top:'0',overflow:'visible',transformOrigin:'0 0'});
  data.labels.forEach((label,i)=>{
    const box=label.mask??label,pad=6;
    const w=Math.ceil(box.w+pad*2),h=Math.ceil(box.h+pad*2);
    const mask=document.createElement('canvas');mask.width=w;mask.height=h;
    const mc=mask.getContext('2d');
    const ramp=(length,horizontal)=>{const g=mc.createLinearGradient(0,0,horizontal?length:0,horizontal?0:length);[[0,0],[3/length,.3],[6/length,1],[1-6/length,1],[1-3/length,.3],[1,0]].forEach(([p,a])=>g.addColorStop(p,`rgba(255,255,255,${a})`));return g;};
    mc.fillStyle=ramp(w,true);mc.fillRect(0,0,w,h);mc.globalCompositeOperation='destination-in';mc.fillStyle=ramp(h,false);mc.fillRect(0,0,w,h);
    if(label.clipPolygon){
      mc.beginPath();label.clipPolygon.forEach(([px,py],j)=>mc[j?'lineTo':'moveTo'](px-(box.x-w/2),py-(box.y-h/2)));
      mc.closePath();mc.fillStyle='#fff';mc.fill();
    }
    const patch=document.createElement('canvas');patch.width=w;patch.height=h;
    const pc=patch.getContext('2d');
    nodes.push({mask,patch,pc,x:box.x-w/2,y:box.y-h/2,w,h});
  });
  layer.append(svg); stage.append(layer); sizeLayer();
  resizeObserver=new ResizeObserver(sizeLayer);resizeObserver.observe(stage);
}
function paint() {
  if(!data||!layer)return false;
  paintCount += 1;
  const video=activeVideo();
  if(!video){layer.style.display='none';return false;}
  // A native loop seek can briefly drop HAVE_CURRENT_DATA while the video
  // compositor still holds its previous image. Retain its matching labels
  // until the next presented frame instead of exposing the original ink.
  if(video.readyState<2)return false;
  const clip=video.currentSrc.includes('bright-idle-')?'idle':'intro';
  const frame=timestamps.get(video);
  const presented=frame?.src===video.currentSrc&&!video.seeking;
  // A late main-thread callback must not replace displayed PTS with the
  // playback clock. Keep that metadata until a new decoded frame arrives.
  const time=presented?frame.mediaTime:video.currentTime;
  const source=sourceFrameForTime(data[`${clip}_output_frame_to_source_frame`],time,presented?'presented':'clock');
  const key=`${clip}:${source}`;
  if(lastKey===key&&layer.style.display==='block'&&layer.style.visibility!=='hidden')return true;
  if(lastKey!==key){
    const colors=data.colors?.[String(source)];
    const sourceReady = nodes.every((_, index) => {
      if (!colors?.[index]?.plane) return true;
      const patchKey = `${source}:${index}`;
      return patchCache.has(patchKey) || preparedPlanes.has(patchKey);
    });
    if (workerPrecomputeAvailable && !sourceReady) {
      underflowCount += 1;
      precomputeWorker?.postMessage({type:'priority',source});
      publishCacheStats();
      // Do not leave the previous homography over a newer video frame. Missing
      // planes use the identical synchronous fallback below for this frame;
      // once the worker catches up, all later frames use the prepared cache.
    }
    const h=multiply3(data.homographies[String(source)],data.plane);
    svg.style.transform=projection(h);
    context.clearRect(0,0,svg.width,svg.height);
    nodes.forEach((node,i)=>{
      const c=colors?.[i],label=data.labels[i],pc=node.pc;
      pc.globalCompositeOperation='source-over';pc.clearRect(0,0,node.w,node.h);
      if(c?.plane){
        pc.putImageData(planePixels(source,i,node,label,c.plane),0,0);
      }else{
        if(c){const g=pc.createLinearGradient(c.x1-node.x,c.y1-node.y,c.x2-node.x,c.y2-node.y);g.addColorStop(0,`rgb(${c.start})`);g.addColorStop(1,`rgb(${c.end})`);pc.fillStyle=g;}else pc.fillStyle=`rgb(${label.color})`;
        pc.fillRect(0,0,node.w,node.h);
      }
      pc.globalCompositeOperation='destination-in';pc.drawImage(node.mask,0,0);
      context.save();
      if(label.clipPolygon){
        context.beginPath();label.clipPolygon.forEach(([px,py],j)=>context[j?'lineTo':'moveTo'](px,py));context.closePath();context.clip();
      }
      context.drawImage(node.patch,node.x,node.y);
      context.font=`600 ${label.size}px Arial, sans-serif`;context.textAlign='center';context.fillStyle='#e8edef';
      label.text.split('\n').forEach((line,j,lines)=>context.fillText(line,label.x,label.y+label.size*.32+(j-(lines.length-1)/2)*(label.lineGap??28),label.maxWidth??100));
      context.restore();
    });
    lastKey=key;
    publishCacheStats();
  }
  layer.style.display='block';
  layer.style.visibility='visible';
  currentSourceFrame=source;
  return true;
}
function tick() { if(!running||videoFrameDriven)return;paint();raf=requestAnimationFrame(tick); }
function active() {
  // The typography belongs to the filmed keyboard, not to the detail dialog.
  // Do not flash back to the original malformed ink during focus/return.
  // The DOM flag is also observed below. It is the cross-module lifecycle
  // contract and avoids depending on one custom event being delivered during
  // a busy 4K frame handoff.
  if (diagnosticKeyboardDisabled) return false;
  const mediaFlag=document.documentElement.dataset.mediaActive;
  return stage.isConnected&&!document.hidden&&mediaFlag!=='false'&&(window.__triadEmbed?.mediaActive??window.__triadEmbed?.active)!==false;
}
function sync() {
  syncPrecomputeActivity();
  const next=active();
  if(next&&!running){
    running=true;
    sizeLayer();
    paint();
    if(videoFrameDriven) syncFrameWatcher();
    else tick();
  }
  if(!next){
    running=false;
    cancelAnimationFrame(raf);
    for(const [video,id] of requests) video.cancelVideoFrameCallback(id);
    requests.clear();
    if(layer)layer.style.visibility='hidden';
  }
  publishCacheStats();
}
function watchFrames(video) {
  if(!running||!video.requestVideoFrameCallback||requests.has(video))return;
  const id=video.requestVideoFrameCallback((_,meta)=>{
    requests.delete(video);
    frameCallbacksFired += 1;
    if(video===activeVideo()){
      const frame=timestamps.get(video);
      if(frame&&frame.src===video.currentSrc)frame.mediaTime=meta.mediaTime;
      else timestamps.set(video,{mediaTime:meta.mediaTime,src:video.currentSrc});
      if(running)paint();
    }
    if(running)syncFrameWatcher();
  });
  requests.set(video,id);
}
function syncFrameWatcher(){
  const current=activeVideo();
  for(const [video,id] of requests){
    if(video===current)continue;
    video.cancelVideoFrameCallback(id);
    requests.delete(video);
  }
  if(running&&current)watchFrames(current);
}
const stateObserver = new MutationObserver(sync);
if (document.body) stateObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
stateObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-media-active']});
if (dialog) stateObserver.observe(dialog,{attributes:true,attributeFilter:['data-product','open']});
document.addEventListener('visibilitychange',sync);
window.addEventListener('triadpreparechange',syncPrecomputeActivity);
window.addEventListener('triadhostvisibilitychange',sync);
window.addEventListener('filmplaybackchange',()=>{if(running)paint();});
for(const video of videos){
  const resetTimestamp=()=>{timestamps.delete(video);};
  video.addEventListener('emptied',resetTimestamp);
  video.addEventListener('loadstart',resetTimestamp);
  video.addEventListener('seeked',()=>{
    resetTimestamp();
    if(video!==activeVideo())return;
    // rVFC supplies the actual presented PTS; seeked alone is not a paint.
    if(running&&!videoFrameDriven){lastKey='';paint();}
  });
}
window.__keyboardLegends={prime(presentedFrame){const video=activeVideo();if(video&&presentedFrame?.src===video.currentSrc&&Number.isFinite(presentedFrame.mediaTime))timestamps.set(video,presentedFrame);sizeLayer();const painted=paint();if(running&&videoFrameDriven)syncFrameWatcher();return painted;},get status(){return status;},get visible(){return layer?.style.display==='block'&&layer?.style.visibility!=='hidden';},get sourceFrame(){return currentSourceFrame;},get count(){return nodes.length;},get key(){return lastKey;},get baseScale(){return baseScale;},get running(){return running;},get pendingFrameCallbacks(){return requests.size;},get paintCount(){return paintCount;},get frameCallbacksFired(){return frameCallbacksFired;},get underflowCount(){return underflowCount;},get cache(){return Object.freeze({budgetBytes:PATCH_CACHE_BUDGET,bytes:cacheBytes,entries:patchCache.size,hits:cacheHits,misses:cacheMisses,evictions:cacheEvictions,preparedBytes,preparedEntries:preparedPlanes.size,preparedHits,precomputeStatus,workerPrecomputeAvailable,underflowCount,frameDriver:videoFrameDriven?'video-frame':'animation-frame'});}};
try {
  const response=await fetch(new URL('./assets/keyboard-legends-stable.json?v=keyboard-flicker-fix-20260906&media=20261004',import.meta.url));
  if(!response.ok)throw new Error('Keyboard label data unavailable');
  data=await response.json();
  if(data.labels.length!==83||Object.keys(data.homographies).length!==85)throw new Error('Invalid keyboard label data');
  makeLayer();workerPrecomputeAvailable=await startPlanePrecompute();status='ready';sync();
} catch(error){status='unavailable';running=false;cancelAnimationFrame(raf);for(const [video,id] of requests)video.cancelVideoFrameCallback(id);requests.clear();precomputeWorker?.terminate();precomputeWorker=null;layer?.remove();console.warn('Keyboard label layer unavailable; original film retained.');}
