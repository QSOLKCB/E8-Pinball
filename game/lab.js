// SPDX-License-Identifier: Apache-2.0
import {FixedClock} from '../vendor/vanillajs/modules/time/index.js';
import {EXPERIMENTS, createExperiment, stepExperiment, predictExperiment, referenceBall,
  energyReading, experimentReceipt} from './lab-model.js';
import {shotMap} from './core/mechanics-shots.js';
import {drawExperiment} from './lab-draw.js';

const fixed = value => Number.isFinite(value) ? value.toFixed(2) : '—';
const pair = (x,y) => fixed(x)+' / '+fixed(y);
function node(tag,text='',id='') {
  const el=document.createElement(tag);
  el.textContent=text;
  if(id)el.id=id;
  return el;
}
function options(select,entries) {
  for(const [value,label] of entries)select.append(new Option(label,String(value)));
}
function control(text,el) {
  const label=node('label',text);
  label.append(el);
  return label;
}
function button(text,id) {
  const el=node('button',text,id);el.type='button';return el;
}
function exportJSON(result) {
  const link=node('a');
  link.download='e8-physics-experiment.json';
  const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
  link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function createLabPanel() {
  const panel=node('section');
  panel.className='physics-lab';
  const experiment=node('select','','lab-experiment');
  options(experiment,EXPERIMENTS.map(s=>[s.id,s.name]));
  const description=node('p');description.className='lab-description';
  const header=node('div');header.className='lab-header';
  header.append(control('Experiment',experiment),description);
  const body=node('div');body.className='lab-bench';
  const scope=node('div');scope.className='lab-scope';
  const canvas=node('canvas','','lab-canvas');
  canvas.width=600; canvas.height=540;
  canvas.setAttribute('aria-label','Measured path, predicted path, collision boundary, contact impulse and normal');
  const legend=node('div');legend.className='lab-legend';
  for(const [symbol,name] of [['━','Path'],['┄','Prediction'],['↗','Impulse'],['⊥','Normal']]) {
    const span=node('span',symbol+' '+name);legend.append(span);
  }
  scope.append(canvas,legend);
  const readings=node('dl');readings.className='lab-readings';
  const terms={tick:'Tick',position:'Position · x / y',velocity:'Velocity · x / y',spin:'Spin · rad/tick',
    elevation:'Layer / height',guide:'Path distance / speed',energy:'Kinetic / potential',work:'Total E / last ΔK',contact:'Last contact',impulse:'Impulse · x / y',
    bat:'Left bat · angle / speed',event:'Switch / event',reference:'Reference error · units'};
  const outputs={};
  for(const [key,title] of Object.entries(terms)) {
    const item=node('div'),out=node('dd','—','lab-'+key);
    item.append(node('dt',title),out);readings.append(item);outputs[key]=out;
  }
  body.append(scope,readings);
  const controls=node('div');controls.className='lab-parameters';
  const value=node('input','','lab-value');value.type='range';
  const valueLabel=control('',value),valueText=node('span');valueLabel.prepend(valueText);
  const speed=node('select','','lab-speed');
  options(speed,[[1,'1×'],[.25,'¼×'],[.0625,'¹⁄₁₆×']]);
  const hz=node('select','','lab-hz'),steps=node('select','','lab-substeps');
  options(hz,[60,120,240,480].map(n=>[n,n+' Hz']));
  options(steps,[1,2,3,6].map(n=>[n,String(n)]));
  const hzLabel=control('Fixed rate',hz),stepsLabel=control('Substeps',steps);
  controls.append(valueLabel,control('Playback',speed),hzLabel,stepsLabel);
  const nav=node('div');nav.className='lab-transport';
  const run=button('Run','lab-run'),step=button('Step one tick','lab-step'),reset=button('Reset','lab-reset'),save=button('Export receipt','lab-export');
  nav.append(run,step,reset,save);
  const status=node('output','','lab-status');
  status.className='lab-status';status.setAttribute('role','status');
  panel.append(header,body,controls,nav,status);
  let exp,clock,running=false,frameId,lastTime,activeMap=[],cachedMap;
  let prediction=[],predictionTick=-Infinity;
  function render() {
    if(exp.ticks-predictionTick>=6 || !running) {
      prediction=predictExperiment(exp);
      predictionTick=exp.ticks;
    }
    drawExperiment(canvas,exp,prediction,activeMap);
    const b=exp.state.ball,contact=exp.lastContact,k=energyReading(exp);
    outputs.tick.textContent=String(exp.ticks);
    outputs.position.textContent=pair(b.x,b.y);
    outputs.velocity.textContent=pair(b.vx,b.vy);
    outputs.spin.textContent=fixed(b.spin);
    outputs.elevation.textContent=(b.layer||'field')+' / '+fixed(b.z||0);
    outputs.guide.parentElement.hidden=b.layer==='field';
    if(b.layer!=='field')outputs.guide.textContent=pair(b.pathS,b.pathV);
    outputs.energy.textContent=pair(k.kinetic,k.potential);
    outputs.work.textContent=pair(k.total,contact ? contact.energyAfter-contact.energyBefore : NaN);
    outputs.contact.textContent=contact?contact.kind+' · '+contact.tick:'—';
    outputs.impulse.textContent=contact?pair(contact.jx,contact.jy):'—';
    const f=exp.state.flippers[0];
    outputs.bat.textContent=exp.bench?'—':pair(f.angle,f.omega);
    outputs.event.textContent=exp.lastEvent||'—';
    const ref=referenceBall(exp);
    outputs.reference.textContent=ref?Math.hypot(ref.x-b.x,ref.y-b.y).toExponential(2):'—';
  }
  function halt(message) {
    running=false;cancelAnimationFrame(frameId);lastTime=undefined;
    run.textContent='Run';status.textContent=message;
  }
  function rebuild() {
    const spec=EXPERIMENTS.find(s=>s.id===experiment.value);
    halt('Paused');
    exp=createExperiment(spec.id,{value:Number(value.value),hz:Number(hz.value),substeps:Number(steps.value)});
    clock=new FixedClock({step:1/exp.hz,maxFrame:.1,maxSteps:48});
    predictionTick=-Infinity;
    valueText.textContent=spec.label+' · '+value.value;
    if(spec.id==='timing')cachedMap??=shotMap();
    activeMap=spec.id==='timing'?cachedMap:[];
    description.textContent=spec.description;
    run.disabled=step.disabled=false;
    render();
  }
  function configure() {
    const spec=EXPERIMENTS.find(s=>s.id===experiment.value);
    value.min=String(spec.min);value.max=String(spec.max);value.step=String(spec.step);value.value=String(spec.value);
    hz.value='120';steps.value='3';hzLabel.hidden=stepsLabel.hidden=spec.id!=='rate';
    rebuild();
  }
  function advance() {
    stepExperiment(exp);
    if(exp.done){halt('Trace complete');clock.setPaused(true);run.disabled=step.disabled=true;}
  }
  function fail(err) { halt('Fault at tick '+exp.ticks+' · '+err.message);run.disabled=step.disabled=true; }
  function frame(now) {
    if(!running)return;
    if(!panel.isConnected || !panel.closest('dialog[open]')){halt('Paused');return;}
    try {
      if(lastTime!==undefined)clock.advance(Math.max(0,now-lastTime)/1000,advance,Number(speed.value));
      lastTime=now;render();
    } catch(err){fail(err);return;}
    if(running)frameId=requestAnimationFrame(frame);
  }
  run.onclick=()=>{
    if(running){halt('Paused');return;}
    clock.setPaused(false);running=true;run.textContent='Pause';status.textContent='Running';
    frameId=requestAnimationFrame(frame);
  };
  step.onclick=()=>{halt('Paused');try {advance();render();} catch(err){fail(err);}};
  reset.onclick=rebuild;
  experiment.onchange=configure;value.oninput=rebuild;hz.onchange=rebuild;steps.onchange=rebuild;
  save.onclick=()=>exportJSON(experimentReceipt(exp));
  panel.addEventListener('focusout',()=>{if(document.hidden)halt('Paused');});
  const onHidden=()=>{if(document.hidden && running)halt('Paused');};
  document.addEventListener('visibilitychange',onHidden);
  queueMicrotask(()=>{
    panel.closest('dialog')?.addEventListener('close',()=>{
      halt('Paused');document.removeEventListener('visibilitychange',onHidden);
    },{once:true});
  });
  configure();
  return panel;
}
