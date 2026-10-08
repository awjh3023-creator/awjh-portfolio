// Opt-in local acceptance probe. Never loaded by normal portfolio visits.
const probe = document.createElement('aside');
probe.id = 'portfolio-perf-probe';
probe.style.cssText = 'position:fixed;bottom:8px;left:8px;z-index:2147483647;font:12px monospace;background:#fff;color:#111;padding:8px;border:1px solid #555';
probe.innerHTML = '<button type="button">测量8秒</button><button type="button" data-sweep>连续滚动8秒</button><button type="button" data-position>定位C4D</button><button type="button" data-snapshot>读取状态</button><span aria-live="polite"> 待测量</span><output hidden></output>';
document.body.append(probe);
const button = probe.querySelector('button'), label = probe.querySelector('span'), output = probe.querySelector('output');
const sweepButton = probe.querySelector('[data-sweep]');
probe.querySelector('[data-position]').addEventListener('click', () => {
  document.querySelector('[data-triad-mount]')?.scrollIntoView({block:'start',behavior:'instant'});
});
probe.querySelector('[data-snapshot]').addEventListener('click', () => {
  if (!recording) output.textContent = JSON.stringify({snapshot:state()});
});
const tracedVideos = new WeakSet();
const mediaEvents = [];
const visibilityHistory = [];
document.addEventListener('visibilitychange', () => queueMicrotask(() => {
  const child = document.querySelector('#triad-exhibition-frame')?.contentDocument;
  visibilityHistory.push({at:round(performance.now()),visible:document.visibilityState,childMedia:child?mediaState(child):[],keyboard:child?keyboardState(child):null,film:child?filmState(child):null});
  if (visibilityHistory.length > 10) visibilityHistory.shift();
  probe.dataset.visibilityHistory = JSON.stringify(visibilityHistory);
}));
function traceVideos(doc) {
  for (const video of doc?.querySelectorAll('video') || []) {
    if (tracedVideos.has(video)) continue;
    tracedVideos.add(video);
    for (const type of ['waiting','stalled','playing','seeking','seeked','emptied','pause','error']) {
      video.addEventListener(type, () => {
        mediaEvents.push({at:round(performance.now()),type,id:video.id,time:round(video.currentTime),readyState:video.readyState,src:video.currentSrc.split('/').pop()});
        if (mediaEvents.length > 200) mediaEvents.shift();
      });
    }
  }
}
const capabilityConfigs = Object.freeze({
  h264High52At60Mbps: Object.freeze({type:'file',video:Object.freeze({contentType:'video/mp4; codecs="avc1.640034"',width:3840,height:2160,bitrate:60000000,framerate:60})}),
  h264High52At100Mbps: Object.freeze({type:'file',video:Object.freeze({contentType:'video/mp4; codecs="avc1.640034"',width:3840,height:2160,bitrate:100000000,framerate:60})}),
  h264High52At160Mbps: Object.freeze({type:'file',video:Object.freeze({contentType:'video/mp4; codecs="avc1.640034"',width:3840,height:2160,bitrate:160000000,framerate:60})}),
  h264High52At180Mbps: Object.freeze({type:'file',video:Object.freeze({contentType:'video/mp4; codecs="avc1.640034"',width:3840,height:2160,bitrate:180000000,framerate:60})}),
  hevcMain51: Object.freeze({type:'file',video:Object.freeze({contentType:'video/mp4; codecs="hvc1.1.6.L153.B0"',width:3840,height:2160,bitrate:80000000,framerate:60})}),
});
let mediaCapabilityResults = null;
window.__mediaCapabilityProbe = (async () => {
  const results = {};
  for (const [key, config] of Object.entries(capabilityConfigs)) {
    try {
      const result = await navigator.mediaCapabilities.decodingInfo(config);
      results[key] = {supported:result.supported,smooth:result.smooth,powerEfficient:result.powerEfficient};
    } catch (error) {
      results[key] = {error:error?.name || 'CapabilityError'};
    }
  }
  mediaCapabilityResults = Object.freeze(results);
  probe.dataset.mediaCapabilities = JSON.stringify(mediaCapabilityResults);
  return mediaCapabilityResults;
})();
let recording = false, sweeping = false, sweepStart = 0, raf = 0, observer, started = 0, last = 0, lastScroll = -Infinity, metrics;
const round = n => Math.round(n * 100) / 100;
const onScroll = () => { if (recording) { metrics.scrollEvents++; lastScroll = performance.now(); } };
addEventListener('scroll', onScroll, {passive: true});
function summarize(a) {
  const ordered = [...a].sort((a,b) => a-b);
  return {frames:a.length,p50:round(ordered[Math.floor(a.length*.5)]||0),p95:round(ordered[Math.floor(a.length*.95)]||0),max:round(ordered.at(-1)||0),over34:a.filter(v=>v>34).length,over50:a.filter(v=>v>50).length};
}
function mediaState(doc) {
  const lifetime = doc.defaultView?.__filmPlayback?.videoQuality;
  return [...doc.querySelectorAll('video')].map((v, index) => {
    const quality = lifetime?.[index] || v.getVideoPlaybackQuality?.();
    return {
      index, id:v.id || null, src:v.currentSrc.split('/').pop(), paused:v.paused,
      ended:v.ended, readyState:v.readyState, networkState:v.networkState,
      time:round(v.currentTime), width:v.videoWidth, height:v.videoHeight,
      total:quality?.totalVideoFrames??null, dropped:quality?.droppedVideoFrames??null,
    };
  });
}
function filmState(doc) {
  const playback = doc.defaultView?.__filmPlayback;
  if (!playback) return null;
  return {
    phase:playback.phase, activeIndex:playback.activeIndex, loopCount:playback.loopCount,
    handoffPending:playback.handoffPending, activeVideoPaused:playback.paused,
    currentTime:playback.currentTime, clip:playback.clip, started:playback.started,
    suspended:playback.suspended, hostSuspended:playback.hostSuspended,
    preparationAllowed:playback.preparationAllowed, userPaused:playback.userPaused,
    standbyReady:playback.standbyReady, standbyFirstFrameReady:playback.standbyFirstFrameReady,
    errorCount:playback.errorCount, lastFailure:playback.lastFailure,
    outpointViolations:playback.outpointViolations, history:playback.history,
  };
}
function keyboardState(doc) {
  const keyboard = doc.defaultView?.__keyboardLegends;
  if (!keyboard) return null;
  return {
    status:keyboard.status, visible:keyboard.visible, running:keyboard.running,
    pendingFrameCallbacks:keyboard.pendingFrameCallbacks,
    frameCallbacksFired:keyboard.frameCallbacksFired, paintCount:keyboard.paintCount,
    sourceFrame:keyboard.sourceFrame, underflowCount:keyboard.underflowCount, cache:keyboard.cache,
  };
}
function mediaDeltas(start = [], end = []) {
  return end.map((item, index) => {
    const before = start[index] || {};
    const total = item.total === null || before.total === null || before.total === undefined ? null : item.total - before.total;
    const dropped = item.dropped === null || before.dropped === null || before.dropped === undefined ? null : item.dropped - before.dropped;
    return {...item, deltaTotal:total, deltaDropped:dropped, dropRate:total > 0 ? round(dropped / total * 100) : null};
  });
}
function sampleVideoActivity(now) {
  if (!metrics || now - metrics.activity.lastSample < 50) return;
  const elapsed = Number.isFinite(metrics.activity.lastSample) ? now - metrics.activity.lastSample : 0;
  metrics.activity.lastSample = now;
  const frame = document.querySelector('#triad-exhibition-frame');
  const child = frame?.contentDocument;
  const videos = child ? [...child.querySelectorAll('video')] : [];
  traceVideos(child);
  const lifetime = child?.defaultView?.__filmPlayback?.videoQuality;
  const current = videos.map((video,index) => {
    const quality = lifetime?.[index] || video.getVideoPlaybackQuality?.();
    return {
      playing:!video.paused && !video.ended && video.readyState >= 2,
      total:quality?.totalVideoFrames??null,
    };
  });
  const playing = current.filter(item => item.playing).length;
  if (videos.some(video => !video.paused && video.readyState < 2)) metrics.activity.waitingMs += elapsed;
  let advancing = 0;
  current.forEach((item, index) => {
    const previous = metrics.activity.previous[index];
    if (item.total !== null && previous?.total !== null && previous?.total !== undefined && item.total > previous.total) advancing += 1;
  });
  metrics.activity.previous = current;
  metrics.activity.samples += 1;
  metrics.activity.maxPlayingVideos = Math.max(metrics.activity.maxPlayingVideos, playing);
  metrics.activity.maxAdvancingSlots = Math.max(metrics.activity.maxAdvancingSlots, advancing);
  if (playing > 1) metrics.activity.multiPlayingSamples += 1;
  if (advancing > 1) metrics.activity.multiAdvancingSamples += 1;
}
function animationState(doc) {
  const running = doc.getAnimations?.({subtree: true}).filter(animation => animation.playState === 'running') || [];
  const groups = {};
  for (const animation of running) {
    const target = animation.effect?.target;
    const key = animation.animationName || target?.className || target?.tagName || animation.constructor.name;
    groups[key] = (groups[key] || 0) + 1;
  }
  return {running:running.length,groups};
}
function memoryState(doc) {
  const memory = doc.defaultView?.performance?.memory;
  return memory ? {used:memory.usedJSHeapSize,total:memory.totalJSHeapSize,limit:memory.jsHeapSizeLimit} : null;
}
function resourceState(doc) {
  const resources = doc.defaultView?.performance?.getEntriesByType?.('resource') || [];
  const items = resources.map(entry => ({
    name: entry.name.replace(doc.location.origin, ''),
    type: entry.initiatorType,
    start: round(entry.startTime),
    duration: round(entry.duration),
    transfer: entry.transferSize || 0,
    encoded: entry.encodedBodySize || 0,
    decoded: entry.decodedBodySize || 0,
  }));
  return {
    count: items.length,
    transfer: items.reduce((sum, item) => sum + item.transfer, 0),
    encoded: items.reduce((sum, item) => sum + item.encoded, 0),
    decoded: items.reduce((sum, item) => sum + item.decoded, 0),
    items,
  };
}
function state() {
  const frame = document.querySelector('#triad-exhibition-frame');
  const child = frame?.contentDocument;
  traceVideos(document); traceVideos(child);
  const stage = child?.querySelector('.film__stage')?.getBoundingClientRect();
  const frameBox = frame?.getBoundingClientRect();
  const integration = window.__triadIntegration;
  const embed = child?.defaultView?.__triadEmbed;
  return {capturedAt:new Date().toISOString(),userAgent:navigator.userAgent,y:round(scrollY),viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,visible:document.visibilityState,media:mediaState(document),childMedia:child?mediaState(child):[],film:child?filmState(child):null,animations:animationState(document),childAnimations:child?animationState(child):null,memory:memoryState(document),childMemory:child?memoryState(child):null,resources:resourceState(document),childResources:child?resourceState(child):null,keyboard:child?keyboardState(child):null,exhibition:child?{...child.documentElement.dataset}:null,triadIntegration:integration?{loaded:integration.loaded,connected:integration.connected,ready:integration.ready,presented:integration.presented,visible:integration.visible,near:integration.near,focused:integration.focused}:null,triadEmbed:embed?{ready:embed.ready,active:embed.active,mediaActive:embed.mediaActive,prepareActive:embed.prepareActive,expanded:embed.expanded}:null,hostSyncCount:frame?.parentElement?.dataset.hostSyncCount??null,stage:stage&&frameBox?{top:round(frameBox.top+stage.top),bottom:round(frameBox.top+stage.bottom)}:null};
}
function finish() {
  recording=false; cancelAnimationFrame(raf); observer?.disconnect();
  const end = state();
  const activity = {...metrics.activity};
  delete activity.previous; delete activity.lastSample;
  const result = {url:location.href,mode:sweeping?'scripted-continuous':'manual',duration:round(performance.now()-started),mediaCapabilities:mediaCapabilityResults,start:metrics.start,end,memoryPeak:metrics.memoryPeak,mediaEvents:mediaEvents.filter(event=>event.at>=started),mediaDeltas:mediaDeltas(metrics.start.media,end.media),childMediaDeltas:mediaDeltas(metrics.start.childMedia,end.childMedia),activity,scrollEvents:metrics.scrollEvents,all:summarize(metrics.all),scroll:summarize(metrics.scroll),longFrames:metrics.longFrames,scripts:metrics.scripts,supported:PerformanceObserver.supportedEntryTypes};
  output.textContent=JSON.stringify(result); probe.dataset.complete='true';
  label.textContent=` 完成：滚动P95 ${result.scroll.p95}ms`; button.disabled=false;sweepButton.disabled=false;
}
function tick(now) {
  if(!recording)return;
  if(last){const dt=now-last;metrics.all.push(dt);if(now-lastScroll<180)metrics.scroll.push(dt);}
  sampleVideoActivity(now);
  const heap = performance.memory?.usedJSHeapSize;
  if (Number.isFinite(heap)) metrics.memoryPeak = Math.max(metrics.memoryPeak || 0, heap);
  last=now; if(now-started>=8000){finish();return;}
  if(sweeping)window.scrollTo({top:sweepStart-600*(.5-.5*Math.cos((now-started)/8000*Math.PI*6)),behavior:'instant'});
  raf=requestAnimationFrame(tick);
}
function start(sweep) {
  if(recording)return;
  metrics={start:state(),all:[],scroll:[],scrollEvents:0,longFrames:[],scripts:{},memoryPeak:performance.memory?.usedJSHeapSize??null,activity:{samples:0,maxPlayingVideos:0,maxAdvancingSlots:0,multiPlayingSamples:0,multiAdvancingSamples:0,waitingMs:0,lastSample:-Infinity,previous:[]}};
  sweeping=sweep;sweepStart=scrollY;
  output.textContent='';probe.dataset.complete='false';button.disabled=true;sweepButton.disabled=true;label.textContent=' 测量中';
  started=performance.now();last=0;lastScroll=-Infinity;recording=true;
  if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')) {
    observer=new PerformanceObserver(list=>{for(const e of list.getEntries()){if(!recording)continue;metrics.longFrames.push({duration:round(e.duration),blocking:round(e.blockingDuration),layout:round(e.styleAndLayoutStart?e.startTime+e.duration-e.styleAndLayoutStart:0)});for(const s of e.scripts||[]){const key=(s.sourceURL?.split('/').pop()||'unknown')+':'+(s.sourceFunctionName||s.invoker||'');metrics.scripts[key]=round((metrics.scripts[key]||0)+s.duration);}}});
    observer.observe({type:'long-animation-frame',buffered:false});
  }
  raf=requestAnimationFrame(tick);
}
button.addEventListener('click',()=>start(false));
sweepButton.addEventListener('click',()=>start(true));
addEventListener('pagehide',()=>{recording=false;cancelAnimationFrame(raf);observer?.disconnect();removeEventListener('scroll',onScroll);},{once:true});
