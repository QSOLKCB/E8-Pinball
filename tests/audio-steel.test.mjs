// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {MECHANISMS,mechanicalPreset,renderMechanical,mechanicalSource,rollingParameters,impactLevel,mapContact} from '../game/steel.js';
import {createAudio,FRAMES_PER_TICK} from '../game/audio.js';
import {audioDevice} from './audio-device.mjs';

test('every cabinet impulse has a finite bounded tail, low DC, deterministic transients and panning',()=>{
  for(const id of MECHANISMS) {
    const preset={...mechanicalPreset(id),pan:-1};
    const pcm=renderMechanical(preset);
    assert.deepEqual(pcm,renderMechanical(preset),id);
    assert.ok(pcm.some(n=>n>0)&&pcm.some(n=>n<0),id);
    let dc=0;
    for(let i=0;i<pcm.length;i+=2) {dc+=pcm[i];assert.equal(pcm[i+1],0);assert.ok(Math.abs(pcm[i])<32767);}
    assert.ok(Math.abs(dc/(pcm.length/2))<180,id);
    if(id!=='rolling') assert.equal(Math.abs(pcm.at(-2)),0);
    assert.notDeepEqual(pcm,renderMechanical({...preset,seed:1234}));
  }
});
test('contact strength, material, layer, speed and position drive the shared canonical models',()=>{
  assert.equal(impactLevel(0),0);
  assert.ok(impactLevel(3)<impactLevel(12)); assert.equal(impactLevel(16),impactLevel(200));
  const p=mechanicalPreset('rail');
  assert.notDeepEqual(renderMechanical(p),renderMechanical({...p,material:'rubber'}));
  assert.notDeepEqual(renderMechanical(p),renderMechanical({...p,speed:16}));
  const roll=mechanicalPreset('rolling');
  assert.ok(renderMechanical({...roll,speed:0}).every(n=>n===0));
  const turn=renderMechanical({...roll,speed:12});
  assert.equal(turn.length/2,Math.round(9600/rollingParameters('field',12).rate));
  assert.ok(Math.abs(turn[0]-turn.at(-2))<=40);
  for(const layer of ['field','ramp','wire']){
    const a=rollingParameters(layer,16);
    assert.deepEqual(a,rollingParameters(layer,20));
    const source=mechanicalSource({...roll,layer,material:a.material});
    assert.ok(Math.abs(source[0]-source.at(-1))<1100);
    if(layer!=='field') assert.notDeepEqual(source,mechanicalSource(roll));
  }
  const state={ball:{x:12,y:0,vx:2,vy:4},flippers:[{x:14,y:0,length:60}]};
  const heel=mapContact({type:'bat-contact',id:0,impact:2},state);
  assert.equal(heel.id,'heel'); assert.ok(heel.pan<0);
  state.ball.x=330;
  assert.equal(mapContact({type:'bat-contact',id:0,impact:5},state).id,'tip');
  for(const type of ['drain','save','bonus'])assert.equal(mapContact({type,points:100},state).pan,0);
});
test('preset validation rejects missing fields, oversized durations, accessors and unsafe prototypes before synthesis',()=>{
  const preset=mechanicalPreset('rail');
  for(const invalid of [{...preset,seed:-1},{...preset,id:'other'},{...preset,pan:Infinity},
    {...preset,duration:1e15},{...preset,material:'other'},{...preset,extra:1},Object.create(preset)]) {
    assert.throws(()=>renderMechanical(invalid));
  }
  let reads=0;
  Object.defineProperty(preset,'speed',{get(){reads++;return 8;}});
  assert.throws(()=>mechanicalSource(preset));assert.equal(reads,0);
});
const playing=(tick,events=[])=>({tick,phase:'playing',ball:{x:142,y:100,vx:2,vy:7,layer:'field'},events,ballNumber:1});
test('native clock anchor, late batch discard, priority stealing, duplicate ticks, suspend and disposal',()=>{
  const d=audioDevice(),a=createAudio({AudioContext:d.Context});
  a.setMusic(false);a.activate();
  a.update(playing(10,[{type:'rail',impact:2}]));
  a.update(playing(11,[{type:'rail',impact:4}]));
  const [early,late]=[...d.live].filter(v=>!v.loop);
  assert.ok(Math.abs(late.at-early.at-FRAMES_PER_TICK/48000)<1e-12);
  const rain=Array(40).fill({type:'tilt'});
  a.update(playing(12,rain));const s=a.transport();
  assert.equal(s.voices,24);assert.ok(s.dropped>=8);assert.ok(s.stolen);
  a.update(playing(12,rain));assert.deepEqual(a.transport(),s);
  a.update(playing(13,[{type:'rail',impact:4}]));assert.equal(a.transport().dropped,s.dropped+1);
  d.advance(.6);
  for(let tick=14;tick<26;tick++) a.update(playing(tick,rain));
  assert.equal(a.transport().voices,0);assert.equal(a.transport().late,1);
  a.suspend();assert.equal(d.live.size,0);
  a.update(playing(26,rain));assert.equal(d.live.size,0);
  a.activate();a.update(playing(27,rain));assert.ok(d.live.size);
  const ctx=d.contexts[0];ctx.state='suspended';ctx.onstatechange();assert.equal(d.live.size,0);
  a.update(playing(28,rain));a.activate();a.update(playing(29));assert.equal(a.transport().voices,0);
  a.setVolume(.32);a.dispose();a.activate();a.update(playing(30,rain));assert.equal(d.live.size,0);assert.equal(d.counts.closed,1);
});
test('adaptive phrases resolve concurrent events at pattern boundaries and emit mechanical cues immediately',async()=>{
  const d=audioDevice(),a=createAudio({AudioContext:d.Context});
  await a.prepare();a.setSoundtrack('adaptive');a.activate();
  const active=new Set();
  for(let t=1;t<=510;t++){
    const events=t===40?[{type:'wire-entry'},{type:'bank'},{type:'precision'}]:[];
    d.advance(1/120);a.update(playing(t,events));const q=a.transport();
    if(t===40) {assert.equal(q.track,'copper');assert.equal(q.cueCounts.award,2);assert.equal(q.pendingTrack,'high');}
    active.add(q.track);assert.ok(q.musicSources<=2);
  }
  assert.ok(active.has('high'));assert.equal(a.transport().track,'copper');
  a.update({...playing(511,[{type:'tilt'}]),tilted:true});assert.equal(a.transport().musicSources,0);
  a.update({...playing(512),ballNumber:3});assert.equal(a.transport().track,'last');
  const end={...playing(513),phase:'over'};
  a.update(end,{highScore:true});assert.equal(a.transport().track,'high');
  const starts=d.counts.started;a.update(end,{highScore:true});assert.equal(d.counts.started,starts);
  a.dispose();assert.equal(d.live.size,0);
});
test('closed, refused and absent devices leave update, reset and disposal usable',()=>{
  for(const Context of [audioDevice({fail:true}).Context,null]){
    const a=createAudio({AudioContext:Context});a.activate();a.update(playing(22));a.reset();a.dispose();
    assert.equal(a.transport().voices,0);
  }
});
test('canonical one-shot bounce rejects duplicate timestamps and preserves sample-indexed onset order',async()=>{
  const {renderMechanicalSequence}=await import('../game/steel.js');
  const preset=mechanicalPreset('rail'), e={tick:1,ordinal:0,preset};
  const {pcm}=renderMechanicalSequence([e],10);
  assert.ok(pcm.slice(0,800).every(n=>!n));
  assert.ok(pcm.slice(800).some(n=>n));
  assert.throws(()=>renderMechanicalSequence([e,e],10));
  assert.throws(()=>renderMechanicalSequence([e],2**30));
  const rain=Array.from({length:32},(_,ordinal)=>({...e,ordinal}));
  const actual=renderMechanicalSequence(rain,5);
  assert.equal(actual.maxVoices,24);assert.equal(actual.stolen,8);
  assert.deepEqual(renderMechanicalSequence(rain,5),actual);
});
test('two adjacent native buffers meet at the same device sample despite delivery jitter',async()=>{
  const d=audioDevice(),a=createAudio({AudioContext:d.Context});
  await a.prepare();a.setEffects(false);a.activate();
  let first;
  for(let tick=1;tick<=225;tick++){
    d.advance(1/120+(tick===220?.032:0));a.update(playing(tick));
    if(tick===1) first=[...d.live][0];
  }
  assert.equal(a.transport().late,0);
  const next=[...d.live].find(v=>v!==first);
  assert.ok(next);assert.equal(next.at,first.end);
  a.dispose();
});
test('master transfer preserves quiet transients and bounds simultaneous full-scale workload',async()=>{
  const {cabinetLevel}=await import('../game/steel.js');
  assert.equal(cabinetLevel(.45),.45);
  for(let i=-610;i<=610;i++){
    const x=i/100;
    assert.ok(Math.abs(cabinetLevel(x))<=.98);
    assert.ok(cabinetLevel(x+.01)>=cabinetLevel(x));
    assert.ok(cabinetLevel(x)===-cabinetLevel(-x));
  }
});
test('rolling partials stay within signed PCM range at maximum noise and minimum damping',()=>{
  const p={...mechanicalPreset('rolling'),seed:12,resonance:0,noise:1,damping:0};
  const a=mechanicalSource(p);
  assert.ok(a[3422]<-26000);
  for(let i=1;i<a.length;i++){
    assert.ok(Math.abs(a[i])<29868);assert.ok(Math.abs(a[i]-a[i-1])<2700);
  }
});
