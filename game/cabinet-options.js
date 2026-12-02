// SPDX-License-Identifier: Apache-2.0
// Presentation-only settings and bounded diagnostic arithmetic. Never imported
// by the simulation, scoring, input recorder or replay verifier.
export const CABINET_KEY='qsol.e8-pinball.cabinet.v1';
export const CABINET_CHOICES=Object.freeze({
  view:Object.freeze(['flat','inclined','deep']),
  trim:Object.freeze(['steel','brass','graphite']),
  glass:Object.freeze(['matte','reflective']),
  lighting:Object.freeze(['original','warm','service']),
  resolution:Object.freeze(['native','economy'])
});
export const CABINET_PRESETS=Object.freeze({
  original:Object.freeze({view:'flat',trim:'steel',glass:'matte',lighting:'original',resolution:'native'}),
  showroom:Object.freeze({view:'inclined',trim:'brass',glass:'reflective',lighting:'warm',resolution:'native'}),
  tournament:Object.freeze({view:'flat',trim:'graphite',glass:'matte',lighting:'service',resolution:'native'}),
  compact:Object.freeze({view:'deep',trim:'graphite',glass:'matte',lighting:'original',resolution:'economy'})
});
export const DEFAULT_CABINET=CABINET_PRESETS.original;
export function normalizeCabinet(raw){
  const value={...DEFAULT_CABINET};
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return value;
  for(const [key,choices] of Object.entries(CABINET_CHOICES)){
    const d=Object.getOwnPropertyDescriptor(raw,key);
    if(d&&Object.hasOwn(d,'value')&&choices.includes(d.value))value[key]=d.value;
  }
  return value;
}
export function loadCabinet(storage){
  try {
    const raw=(storage??globalThis.localStorage).getItem(CABINET_KEY);
    if(typeof raw!=='string'||raw.length>1024)return {...DEFAULT_CABINET};
    return normalizeCabinet(JSON.parse(raw));
  }catch{return {...DEFAULT_CABINET};}
}
export function saveCabinet(value,storage){
  const settings=normalizeCabinet(value);
  try{(storage??globalThis.localStorage).setItem(CABINET_KEY,JSON.stringify(settings));return true;}
  catch{return false;}
}
export function canvasDimensions(value){
  return value==='economy'?{width:360,height:494}:{width:720,height:988};
}
export const FRAME_SAMPLES=120;
const round=n=>Math.round(n*1000)/1000;
function percentile(sorted,p){
  return sorted[Math.max(0,Math.ceil(p*sorted.length)-1)];
}
export function summarizeFrames(intervals,draws){
  if(!Array.isArray(intervals)||!Array.isArray(draws)||intervals.length!==draws.length||
    intervals.length<1||intervals.length>FRAME_SAMPLES||
    !Array.from(intervals).every(n=>Number.isFinite(n)&&n>0&&n<=1000)||
    !Array.from(draws).every(n=>Number.isFinite(n)&&n>=0))throw RangeError('Invalid frame observations');
  const sorted=intervals.slice().sort((a,b)=>a-b),cpu=draws.slice().sort((a,b)=>a-b);
  const median=percentile(sorted,.5),mean=intervals.reduce((a,b)=>a+b,0)/intervals.length;
  return {samples:intervals.length,meanIntervalMs:round(mean),p50IntervalMs:round(median),
    p95IntervalMs:round(percentile(sorted,.95)),maxIntervalMs:round(sorted.at(-1)),
    meanCallbackHz:round(1000/mean),longIntervals:intervals.filter(n=>n>median*1.5).length,
    p50DrawMs:round(percentile(cpu,.5)),p95DrawMs:round(percentile(cpu,.95)),maxDrawMs:round(cpu.at(-1))};
}
// First timestamp is only an anchor. One subsequent draw observation per
// interval. Discontinuity invalidates the whole sample rather than hiding it.
export function createFrameSampler(){
  let previous=null,status='running',reason='',result=null;
  const intervals=[],draws=[];
  return {
    observe(stamp,drawMs){
      if(status!=='running')return;
      if(!Number.isFinite(stamp)||!Number.isFinite(drawMs)||drawMs<0){this.cancel('Invalid timestamp or draw observation');return;}
      if(previous===null){previous=stamp;return;}
      const delta=stamp-previous;previous=stamp;
      if(!(delta>0&&delta<=1000)){this.cancel('Frame clock discontinuity');return;}
      intervals.push(delta);draws.push(drawMs);
      if(intervals.length===FRAME_SAMPLES){result=summarizeFrames(intervals,draws);status='complete';}
    },
    cancel(why='Cancelled'){if(status==='running'){status='cancelled';reason=String(why).slice(0,160);}},
    read(){return {status,reason,samples:intervals.length,result:result?{...result}:null};}
  };
}
// No gamepad identifiers, device labels, user agent or raw key history.
export const PROBE_KEYS=Object.freeze({
  ShiftLeft:1,KeyA:1,ArrowLeft:1,ShiftRight:2,KeyD:2,ArrowRight:2,Space:4,KeyZ:8,KeyX:16,KeyN:16,Enter:32
});
export function readStandardPad(nav){
  try{
    const pads=Array.from(nav?.getGamepads?.()??[]);
    const standard=pads.filter(p=>p?.connected&&p.mapping==='standard');
    const pad=standard[0];
    if(!pad)return {connected:standard.length,mask:0};
    const indices=[4,5,0,2,1,9];
    return {connected:standard.length,mask:indices.reduce((mask,index,bit)=>mask|(pad.buttons?.[index]?.pressed?1<<bit:0),0)};
  }catch{return {connected:0,mask:0};}
}
export function hardwareSnapshot(win,canvas,audio){
  const finite=n=>Number.isFinite(n)&&n>=0?n:null;
  const query=q=>{try{return Boolean(win.matchMedia(q).matches);}catch{return null;}};
  const rect=canvas.getBoundingClientRect();
  return {viewport:{width:finite(win.innerWidth),height:finite(win.innerHeight),devicePixelRatio:finite(win.devicePixelRatio)},
    screen:{width:finite(win.screen?.width),height:finite(win.screen?.height)},
    canvas:{width:canvas.width,height:canvas.height,displayWidth:round(rect.width),displayHeight:round(rect.height)},
    coarsePointer:query('(pointer: coarse)'),reducedMotion:query('(prefers-reduced-motion: reduce)'),
    touchPoints:finite(win.navigator?.maxTouchPoints),standardGamepads:readStandardPad(win.navigator).connected,
    audioDevice:['running','suspended','closed','interrupted','inactive'].includes(audio?.device)?audio.device:'unknown'};
}
