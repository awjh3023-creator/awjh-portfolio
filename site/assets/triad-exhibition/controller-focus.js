import { createControllerCamera } from './controller-camera.js?v=keyboard-sharpness-20260906&media=20261004';
import { products } from './product-details.js?v=detail-motion-20260906&media=20261004';
const dialog = document.querySelector('#controller-focus');
const stage = document.querySelector('.film__stage');
const hotspot = document.querySelector('#controller-hotspot');
const hotspots = Object.fromEntries(Object.keys(products).map(key=>[key,document.querySelector(`#${key}-hotspot`)]));
const canvas = dialog.querySelector('.focus-canvas');
const panel = dialog.querySelector('.focus-panel');
const imageArea = dialog.querySelector('.focus-detail-image');
const crops = [...dialog.querySelectorAll('[data-crop]')];
const tabs = [...dialog.querySelectorAll('[data-feature]')];
const mapButtons = [...dialog.querySelectorAll('[data-map-index]')];
const mapImage = dialog.querySelector('#focus-map-image');
const mapSVG = dialog.querySelector('#focus-map-svg');
const mapArea = dialog.querySelector('#focus-map-area');
const sceneReturn = dialog.querySelector('.focus-scene-return');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const camera = createControllerCamera({stage, hotspots});
let state = 'overview', product = 'controller', feature = 'stick', generation = 0;
let trigger = null, placeholder = null, originalStyle = null, bodyOverflow = '', instant = false;
let imagePromise = null, imageState = 'idle', imageProduct = null, imageGeneration = 0, resizeFrame = 0;
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
async function waitForCamera(id) {
  while (generation===id && camera.getMetrics().animating) await nextFrame();
}

function contain(rect) {
  const video = stage.querySelector('video');
  const ratio = video.videoWidth > 0 ? video.videoWidth / video.videoHeight : 16/9;
  const width = Math.min(rect.width, rect.height*ratio), height = width/ratio;
  return { x:rect.x+(rect.width-width)/2, y:rect.y+(rect.height-height)/2, width, height };
}
function matrixTo(content) {
  const base = contain({x:0,y:0,width:stage.offsetWidth,height:stage.offsetHeight});
  const scale = content.width/base.width;
  return `translate(${content.x-base.x*scale}px, ${content.y-base.y*scale}px) scale(${scale})`;
}
function overviewContent() {
  const content = contain((placeholder || document.querySelector('#exhibition')).getBoundingClientRect());
  const offset = placeholder ? window.__triadEmbed?.overviewOffset() : null;
  if (offset) { content.x += offset.x; content.y += offset.y; }
  return content;
}
function targetRect() {
  const rect = canvas.getBoundingClientRect();
  // On phones the product window stays above the independently scrolling copy.
  return {x:rect.x,y:innerWidth<=820 ? 82 : rect.y,width:rect.width,height:rect.height};
}
function prepareStage() {
  const oldContent = contain(stage.getBoundingClientRect());
  // Capture embedded geometry first; the host expands this same iframe in place.
  const offset = window.__triadEmbed?.enterFocus();
  if (offset) { oldContent.x += offset.x; oldContent.y += offset.y; }
  originalStyle = stage.getAttribute('style');
  // Mirror the original stage layout at every breakpoint, including a resize
  // across desktop/mobile while the camera is focused. Video nodes never move.
  placeholder = document.createElement('div');
  placeholder.className = 'focus-placeholder';
  placeholder.setAttribute('aria-hidden','true');
  stage.after(placeholder);
  Object.assign(stage.style,{position:'fixed',inset:'0px',left:'0px',top:'0px',width:'100vw',height:'100dvh',zIndex:'1',transformOrigin:'0 0',transition:'none',willChange:'transform'});
  stage.style.transform = matrixTo(oldContent);
  stage.getBoundingClientRect();
}
function restoreStage() {
  if (originalStyle === null) stage.removeAttribute('style');
  else stage.setAttribute('style',originalStyle);
  placeholder?.remove(); placeholder = null;
  document.body.style.overflow = bodyOverflow;
  document.body.classList.remove('is-controller-focused');
  window.__triadEmbed?.exitFocus();
  camera.refresh();
}

function layoutCrops() {
  const data=products[product];
  const available = Math.max(100,imageArea.clientWidth-24);
  const maxHeight = Math.max(100,imageArea.clientHeight-36);
  crops.forEach(crop => {
    const [x,y,w,h] = data.features[crop.dataset.crop].crop;
    // Native dimensions vary by product; never upscale a detail into fake 4K.
    const scale = Math.min(available/w,maxHeight/h,1/Math.max(1,devicePixelRatio));
    const img = crop.querySelector('img');
    crop.style.width = `${w*scale}px`; crop.style.height = `${h*scale}px`;
    img.style.width = `${data.width*scale}px`;
    img.style.transform = `translate(${-x*scale}px,${-y*scale}px)`;
  });
  const selected = tabs.find(tab=>tab.dataset.feature===feature);
  if(selected) dialog.querySelector('.focus-tab-track').style.transform = `translateX(${selected.offsetLeft}px) scaleX(${selected.offsetWidth})`;
}
async function loadImages(retry = false) {
  if (imagePromise && imageProduct===product && !retry) return imagePromise;
  const request=++imageGeneration, requestedProduct=product, data=products[product];
  imageProduct=product;
  imageState = 'loading'; imageArea.classList.add('is-loading'); imageArea.classList.remove('is-error');
  const status = imageArea.querySelector('.focus-image-status');
  status.hidden = false; status.textContent = '正在读取高清原图…';
  imageArea.querySelector('button').hidden = true;
  mapImage.hidden = true;
  mapImage.src = new URL(data.source,import.meta.url).href;
  imagePromise = Promise.all(crops.map(async crop => {
    const img = crop.querySelector('img');
    img.src = new URL(data.source,import.meta.url).href + (retry ? `?retry=${Date.now()}` : '');
    await img.decode();
    if (img.naturalWidth !== data.width || img.naturalHeight !== data.height) throw new Error('Unexpected source dimensions');
  })).then(() => {
    if(request!==imageGeneration || requestedProduct!==product) return;
    imageState = 'ready'; imageArea.classList.remove('is-loading'); status.hidden = true;
    mapImage.hidden = false;
    layoutCrops();
  }).catch(() => {
    if(request!==imageGeneration || requestedProduct!==product) return;
    imageState = 'error'; imageArea.classList.remove('is-loading'); imageArea.classList.add('is-error');
    status.textContent = '高清原图暂时未能加载。'; imageArea.querySelector('button').hidden = false;
  });
  return imagePromise;
}
function selectFeature(key, immediate = false) {
  const data = products[product].features[key]; if (!data) return;
  const noMotion = immediate || instant || reduced.matches;
  dialog.classList.toggle('is-feature-instant',noMotion);
  feature = key;
  tabs.forEach(tab => {
    const selected = tab.dataset.feature===key;
    tab.setAttribute('aria-selected',String(selected)); tab.tabIndex = selected?0:-1;
  });
  crops.forEach(crop => {
    crop.hidden = false;
    crop.setAttribute('aria-hidden',String(crop.dataset.crop!==key));
    crop.classList.toggle('is-current',crop.dataset.crop===key);
  });
  document.querySelector('#focus-image-index').textContent=data.index;
  document.querySelector('#focus-image-caption').textContent=data.caption;
  document.querySelector('#focus-feature-title').textContent=data.title;
  document.querySelector('#focus-feature-copy').textContent=data.copy;
  document.querySelector('#focus-feature-tags').replaceChildren(...data.tags.map(text=>{const span=document.createElement('span');span.textContent=text;return span;}));
  document.querySelector('#focus-feature-observations').replaceChildren(...(data.details||[]).map((detail,index)=>{
    const row=document.createElement('li'),number=document.createElement('span'),body=document.createElement('div'),heading=document.createElement('h4'),copy=document.createElement('p');
    number.textContent=String(index+1).padStart(2,'0'); number.setAttribute('aria-hidden','true');
    heading.textContent=detail.title;copy.textContent=detail.body;body.append(heading,copy);row.append(number,body);return row;
  }));
  dialog.querySelector('#focus-map-label').textContent=data.label;
  const entries=Object.entries(products[product].features);
  mapButtons.forEach((button,index)=>{
    button.setAttribute('aria-pressed',String(entries[index][0]===key));
    button.setAttribute('aria-label',`定位${entries[index][1].label}`);
  });
  const [x,y,w,h]=data.crop;
  mapArea.setAttribute('x',x);mapArea.setAttribute('y',y);mapArea.setAttribute('width',w);mapArea.setAttribute('height',h);
  const featurePanel=document.querySelector('#focus-feature');
  featurePanel.setAttribute('aria-labelledby',`focus-tab-${key}`);
  featurePanel.getAnimations().forEach(animation=>animation.cancel());
  if (!noMotion) {
    featurePanel.animate([{opacity:.35,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(.23,1,.32,1)'});
  }
  layoutCrops();
}
function configureProduct(key) {
  if(product!==key) { ++imageGeneration; imagePromise=null; imageState='idle'; }
  product=key;
  const data=products[key], entries=Object.entries(data.features);
  dialog.dataset.product=key;
  panel.setAttribute('aria-label',`${data.name}设计细节`);
  dialog.querySelector('.focus-brand').replaceChildren('TRIAD ',Object.assign(document.createElement('i'),{textContent:'/'}),` ${data.category}`);
  dialog.querySelector('.focus-eyebrow').replaceChildren(document.createElement('span'),data.eyebrow);
  document.querySelector('#focus-title').replaceChildren(data.title[0],document.createElement('br'),Object.assign(document.createElement('em'),{textContent:data.title[1]}));
  dialog.querySelector('.focus-lede').replaceChildren(data.name,Object.assign(document.createElement('span'),{textContent:'/'}),data.lede);
  dialog.querySelector('.focus-scene-label span:first-child').textContent=data.category;
  dialog.querySelector('.focus-scene-label span:last-child').textContent=data.tagline;
  dialog.querySelector('.focus-study-heading>span').textContent=data.view;
  mapSVG.setAttribute('viewBox',`0 0 ${data.width} ${data.height}`);
  dialog.querySelector('.focus-map-visual').style.aspectRatio=`${data.width} / ${data.height}`;
  dialog.querySelector('#focus-design-facts').replaceChildren(...(data.designFacts||[]).map(fact=>{
    const row=document.createElement('div'),term=document.createElement('dt'),description=document.createElement('dd');
    term.textContent=fact.label;description.textContent=fact.value;row.append(term,description);return row;
  }));
  dialog.querySelector('#focus-palette').replaceChildren(...(data.palette||[]).map(color=>{
    const item=document.createElement('li'),swatch=document.createElement('i'),name=document.createElement('span');
    swatch.style.backgroundColor=color.color;swatch.setAttribute('aria-hidden','true');name.textContent=color.name;item.append(swatch,name);return item;
  }));
  dialog.querySelector('.focus-tabs').setAttribute('aria-label',`选择${data.name}细节`);
  imageArea.setAttribute('aria-label',`${data.name}原图局部特写`);
  dialog.querySelector('.focus-actions [data-focus-close]').setAttribute('aria-label',`关闭${data.name}详情`);
  entries.forEach(([featureKey,entry],index)=>{
    const crop=crops[index],tab=tabs[index];
    crop.dataset.crop=featureKey; crop.querySelector('img').alt=entry.alt;
    tab.dataset.feature=featureKey;tab.id=`focus-tab-${featureKey}`;
    tab.replaceChildren(Object.assign(document.createElement('span'),{textContent:String(index+1).padStart(2,'0')}),entry.label,document.createElement('i'));
    tab.querySelector('i').setAttribute('aria-hidden','true');
  });
  selectFeature(entries[0][0],true);
}
function reflectPlayback() {
  const control = window.filmControls;
  const button = document.querySelector('#focus-playback');
  const paused = control?.paused ?? true;
  button.disabled=!control; button.classList.toggle('is-paused',paused);
  button.setAttribute('aria-label',paused?'播放动态画面':'暂停动态画面');
  button.title=button.getAttribute('aria-label');
}
export async function openProductFocus(key, source = hotspots[key], {immediate = false} = {}) {
  if (state !== 'overview' || !Object.hasOwn(products,key)) return;
  const id = ++generation;
  state='opening'; trigger=source; instant=immediate||reduced.matches;
  configureProduct(key);
  bodyOverflow=document.body.style.overflow;
  try { prepareStage(); }
  catch (error) {
    state='overview'; window.__triadEmbed?.exitFocus();
    console.warn('Product focus could not enter the portfolio viewport.', error);
    return;
  }
  document.body.style.overflow='hidden';
  document.body.classList.add('is-controller-focused');
  dialog.classList.remove('is-ready','is-closing');
  dialog.classList.toggle('is-immediate',instant);
  dialog.showModal(); dialog.scrollTop=0; panel.scrollTop=0;
  dialog.querySelector('[data-focus-close]').focus({preventScroll:true});
  layoutCrops(); void loadImages(); reflectPlayback();
  await nextFrame();
  if (id!==generation) return;
  dialog.classList.add('is-ready');
  await camera.focus({targetRect:targetRect(),immediate:instant,product});
  await waitForCamera(id);
  if (id===generation) state='focused';
}
// Keep the accepted controller entry callable while all products share one modal.
export function openControllerFocus(source=hotspot,options={}) { return openProductFocus('controller',source,options); }
export async function closeControllerFocus(immediate = false) {
  if (state==='overview'||state==='closing') return;
  const id=++generation;
  state='closing'; dialog.classList.add('is-closing');
  await camera.reset({transform:matrixTo(overviewContent()),immediate:immediate||instant||reduced.matches});
  await waitForCamera(id);
  if(id!==generation)return;
  restoreStage(); state='overview'; dialog.classList.remove('is-ready','is-closing'); dialog.close();
  trigger?.focus({preventScroll:true});
}
Object.entries(hotspots).forEach(([key,button])=>button.addEventListener('click',event=>openProductFocus(key,button,{immediate:event.detail===0})));
dialog.querySelectorAll('[data-focus-close]').forEach(button=>button.addEventListener('click',event=>closeControllerFocus(event.detail===0)));
// Only an actual tap/click in the product scene dismisses it; dragging or
// scrolling a touch viewport must never be interpreted as a return gesture.
let sceneGesture = null;
sceneReturn.addEventListener('pointerdown',event=>{
  if(!event.isPrimary || event.button!==0) { sceneGesture=null;return; }
  sceneGesture={id:event.pointerId,x:event.clientX,y:event.clientY,scroll:dialog.scrollTop,moved:false};
});
sceneReturn.addEventListener('pointermove',event=>{
  if(sceneGesture?.id===event.pointerId && Math.hypot(event.clientX-sceneGesture.x,event.clientY-sceneGesture.y)>8) sceneGesture.moved=true;
});
sceneReturn.addEventListener('pointercancel',()=>{if(sceneGesture)sceneGesture.moved=true;});
sceneReturn.addEventListener('click',event=>{
  const gesture=sceneGesture;sceneGesture=null;
  if(event.detail===0) { void closeControllerFocus(true);return; }
  if(!gesture || gesture.moved || Math.abs(dialog.scrollTop-gesture.scroll)>4 || Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>8)return;
  void closeControllerFocus();
});
dialog.addEventListener('cancel',event=>{event.preventDefault();void closeControllerFocus(true);});
// Covers a direct close() from assistive/browser navigation as well as our path.
dialog.addEventListener('close',()=>{
  // Native close events are queued. An older close may arrive after another
  // product has already reopened the shared dialog; never tear down that view.
  if(dialog.open || state==='overview')return;
  ++generation; void camera.reset({immediate:true}); restoreStage(); state='overview';
  trigger?.focus({preventScroll:true});
});
tabs.forEach((tab,index)=>{
  tab.addEventListener('click',event=>selectFeature(tab.dataset.feature,event.detail===0));
  tab.addEventListener('keydown',event=>{
    let next;
    if(event.key==='ArrowRight')next=(index+1)%tabs.length;
    if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;
    if(event.key==='Home')next=0;
    if(event.key==='End')next=tabs.length-1;
    if(next===undefined)return;
    event.preventDefault(); tabs[next].focus(); selectFeature(tabs[next].dataset.feature,true);
  });
});
mapButtons.forEach((button,index)=>button.addEventListener('click',event=>selectFeature(Object.keys(products[product].features)[index],event.detail===0)));
imageArea.querySelector('button').addEventListener('click',()=>loadImages(true));
document.querySelector('#focus-playback').addEventListener('click',()=>{
  const controls=window.filmControls; if(!controls)return;
  if(controls.paused)controls.resume();else controls.pause(); reflectPlayback();
});
window.addEventListener('filmplaybackchange',reflectPlayback);
window.addEventListener('resize',()=>{
  cancelAnimationFrame(resizeFrame);
  resizeFrame=requestAnimationFrame(()=>{
    if (state==='overview') { camera.refresh(); return; }
    if (state==='closing') { void camera.reset({transform:matrixTo(overviewContent()),immediate:true}); return; }
    layoutCrops(); void camera.focus({targetRect:targetRect(),immediate:true,product});
  });
});
reduced.addEventListener('change',()=>{if(reduced.matches){dialog.classList.add('is-immediate');if(state==='opening'||state==='focused')void camera.focus({targetRect:targetRect(),immediate:true,product});}});
window.__productFocus = {get state(){return state;},get product(){return product;},get feature(){return feature;},get imageState(){return imageState;},get camera(){return camera.getMetrics();},get sources(){return crops.map(crop=>{const img=crop.querySelector('img');return{product,feature:crop.dataset.crop,src:img.currentSrc,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,crop:products[product].features[crop.dataset.crop].crop,displayWidth:crop.clientWidth,displayHeight:crop.clientHeight};});}};
window.__controllerFocus = window.__productFocus;
reflectPlayback();
