// SPDX-License-Identifier: Apache-2.0
import {CABINET_CHOICES,CABINET_PRESETS,DEFAULT_CABINET,normalizeCabinet,saveCabinet,createFrameSampler,FRAME_SAMPLES,PROBE_KEYS,readStandardPad,hardwareSnapshot} from './cabinet-options.js';

const labels={
  view:['Flat · original overhead','Inclined · cabinet perspective','Deep · cabinet perspective'],
  trim:['Brushed steel','Antique brass','Graphite'],
  glass:['Matte · no reflection','Reflective glass'],
  lighting:['Original lighting','Warm arcade','Service bench'],
  resolution:['720 × 988 · native','360 × 494 · economy']
};
const actions=['Left','Right','Launch','Nudge L','Nudge R','Start'];
function make(tag,id,text){
  const node=document.createElement(tag);
  if(id)node.id=id;
  if(text!==undefined)node.textContent=text;
  return node;
}
export function createCabinetService({canvas,getSettings,applySettings,getAudio}){
  const host=make('section','cabinet-service');host.className='cabinet-service';
  const fields=make('div',null);fields.className='cabinet-fields';
  const selectors={};
  for(const [field,choices] of Object.entries(CABINET_CHOICES)){
    const label=make('label',null,field==='resolution'?'Backing resolution':field[0].toUpperCase()+field.slice(1));
    const select=make('select','cabinet-'+field);
    for(const [i,value] of choices.entries()){
      const option=make('option',null,labels[field][i]);option.value=value;select.append(option);
    }
    label.append(select);fields.append(label);selectors[field]=select;
    select.addEventListener('change',()=>update({...getSettings(),[field]:select.value}));
  }
  const presets=make('div',null);presets.className='cabinet-presets';
  for(const [key,title] of Object.entries({original:'Original',showroom:'Showroom',tournament:'Tournament',compact:'Compact'})){
    const b=make('button','cabinet-preset-'+key,title);b.type='button';
    b.addEventListener('click',()=>update(CABINET_PRESETS[key]));presets.append(b);
  }
  const storageStatus=make('output','cabinet-storage','Local preferences');
  const note=make('p',null,'Presentation only. All four game modes retain their original physics, input masks, rankings and replay formats.');
  const summary=make('pre','cabinet-hardware');
  const measure=make('button','cabinet-measure','Measure 120 frame intervals');
  const stop=make('button','cabinet-stop','Cancel measurement');
  const download=make('button','cabinet-export','Export hardware receipt');
  for(const b of [measure,stop,download])b.type='button';
  const status=make('output','cabinet-measure-status','Idle');status.setAttribute('role','status');
  const metrics=make('pre','cabinet-metrics','No measurement yet.');
  const probe=make('div','cabinet-input-probe','Focus here, then try A/D, Space, Z/X, Enter or standard gamepad controls. Tap here to test pointer input.');
  probe.tabIndex=0;probe.setAttribute('aria-label','Control observation area');
  const lamps=make('div',null);lamps.className='cabinet-probe-lamps';
  const indicators=actions.map(name=>{const span=make('span',null,name);lamps.append(span);return span;});
  const controls=make('output','cabinet-input-status');
  const reset=make('button','cabinet-reset-probe','Reset input observations');reset.type='button';
  host.append(make('h3',null,'Cabinet presentation'),presets,fields,storageStatus,note,
    make('h3',null,'Hardware characterisation'),make('p',null,'Measures the paused or idle cabinet behind this panel. Frame intervals are browser callbacks; draw cost is CPU submission time, not GPU completion or display latency. No device identifiers are collected.'),
    summary,measure,stop,status,metrics,make('h3',null,'Control observation'),probe,lamps,controls,reset,download);
  let open=false,sampler=null,context=null,pressed=new Set(),padMask=0,connected=0;
  let counts={keyboard:0,gamepad:0,touch:0,pen:0,mouse:0};
  const snapshot=()=>hardwareSnapshot(window,canvas,getAudio());
  function repaintSettings(){
    const value=getSettings();
    for(const [field,select] of Object.entries(selectors))select.value=value[field];
  }
  function drawHardware(){
    const h=snapshot();
    summary.textContent='Viewport '+h.viewport.width+' × '+h.viewport.height+' CSS px · DPR '+h.viewport.devicePixelRatio+
      '\nCanvas '+h.canvas.width+' × '+h.canvas.height+' backing px · '+h.canvas.displayWidth+' × '+h.canvas.displayHeight+' CSS px'+
      '\nScreen '+h.screen.width+' × '+h.screen.height+' CSS px · touch points '+(h.touchPoints??'unknown')+
      '\nAudio '+h.audioDevice+' · reduced motion '+(h.reducedMotion?'yes':'no');
  }
  function keyboardMask(){let mask=0;for(const key of pressed)mask|=PROBE_KEYS[key];return mask;}
  function drawControls(){
    const mask=keyboardMask()|padMask;
    indicators.forEach((lamp,i)=>lamp.classList.toggle('lit',Boolean(mask&(1<<i))));
    controls.textContent='Keyboard '+counts.keyboard+' · Gamepad '+counts.gamepad+' · Touch '+counts.touch+
      ' · Pen '+counts.pen+' · Mouse '+counts.mouse+' · Standard pads '+connected;
  }
  function drawMeasure(){
    const reading=sampler?.read();
    const running=reading?.status==='running';measure.disabled=running;stop.disabled=!running;
    status.textContent=running?'Measuring '+reading.samples+' / '+FRAME_SAMPLES:
      reading?.status==='complete'?'Complete · '+reading.samples+' intervals':
      reading?.status==='cancelled'?'Cancelled · '+reading.reason:'Idle';
    if(reading?.result){
      const m=reading.result;
      metrics.textContent='Callback mean '+m.meanCallbackHz+' Hz\nInterval p50 / p95 / max '+m.p50IntervalMs+' / '+m.p95IntervalMs+' / '+m.maxIntervalMs+' ms'+
        '\nIntervals > 1.5 × median: '+m.longIntervals+'\nCPU draw p50 / p95 / max '+m.p50DrawMs+' / '+m.p95DrawMs+' / '+m.maxDrawMs+' ms';
    }else metrics.textContent='No completed measurement.';
  }
  function interrupt(reason){
    if(sampler?.read().status==='running'){sampler.cancel(reason);drawMeasure();}
    pressed.clear();padMask=0;connected=0;drawControls();
  }
  function update(raw){
    interrupt('Presentation changed');sampler=null;context=null;
    const next=normalizeCabinet(raw);applySettings(next);
    storageStatus.textContent=saveCabinet(next)?'Saved locally':'Storage unavailable · session only';
    repaintSettings();drawHardware();drawMeasure();
  }
  function resetInput(){
    pressed.clear();const pad=readStandardPad(navigator);padMask=pad.mask;connected=pad.connected;
    counts={keyboard:0,gamepad:0,touch:0,pen:0,mouse:0};drawControls();
  }
  probe.addEventListener('keydown',e=>{
    if(!Object.hasOwn(PROBE_KEYS,e.code)||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();e.stopPropagation();
    if(!pressed.has(e.code)&&!e.repeat){pressed.add(e.code);counts.keyboard=Math.min(1000000,counts.keyboard+1);}
    drawControls();
  });
  probe.addEventListener('keyup',e=>{
    if(!Object.hasOwn(PROBE_KEYS,e.code))return;
    e.preventDefault();e.stopPropagation();pressed.delete(e.code);drawControls();
  });
  probe.addEventListener('blur',()=>{pressed.clear();drawControls();});
  probe.addEventListener('pointerdown',e=>{
    if(Object.hasOwn(counts,e.pointerType)&&['touch','pen','mouse'].includes(e.pointerType))
      counts[e.pointerType]=Math.min(1000000,counts[e.pointerType]+1);
    probe.focus({preventScroll:true});drawControls();
  });
  reset.addEventListener('click',resetInput);
  measure.addEventListener('click',()=>{
    if(!open||document.hidden)return;
    sampler=createFrameSampler();
    context={scene:'paused-or-idle-cabinet-with-service-dialog',settings:{...getSettings()},hardware:snapshot()};
    drawHardware();drawMeasure();
  });
  stop.addEventListener('click',()=>interrupt('Operator cancelled'));
  function receipt(){
    return {schemaVersion:1,kind:'e8-cabinet-hardware-observation',settings:{...getSettings()},
      hardware:snapshot(),measurement:sampler?{...sampler.read(),context}:null,
      inputs:{...counts,standardGamepads:connected},
      limits:['Browser callback intervals are not physical display refresh or scanout measurements.',
        'CPU draw duration is not GPU completion time. Input counts are not device latency measurements.',
        'The observed scene is paused or idle with the service dialog open.']};
  }
  download.addEventListener('click',()=>{
    if(!open)return;
    const link=make('a',null);const url=URL.createObjectURL(new Blob([JSON.stringify(receipt(),null,2)+'\n'],{type:'application/json'}));
    link.href=url;link.download='e8-cabinet-hardware.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  return {
    host,
    open(){open=true;sampler=null;context=null;storageStatus.textContent='Local preferences';repaintSettings();resetInput();drawHardware();drawMeasure();},
    close(){if(open)interrupt('Service panel closed');open=false;},
    interrupt(reason){if(open)interrupt(reason);},
    resize(){if(open){interrupt('Viewport changed');drawHardware();}},
    measuring(){return open&&sampler?.read().status==='running';},
    frame(stamp,drawMs){
      if(!open)return;
      if(document.hidden){interrupt('Document hidden');return;}
      const pad=readStandardPad(navigator);
      const rising=pad.mask&~padMask;
      if(pad.connected!==connected||pad.mask!==padMask){
        if(pad.connected===connected&&pad.connected>0)for(let i=0;i<6;i++)if(rising&(1<<i))counts.gamepad=Math.min(1000000,counts.gamepad+1);
        connected=pad.connected;padMask=pad.mask;drawControls();
      }
      if(sampler?.read().status==='running'){sampler.observe(stamp,drawMs);drawMeasure();}
    },
    status(){return {open,settings:{...getSettings()},measurement:sampler?.read()??null,inputs:{...counts}};}
  };
}
