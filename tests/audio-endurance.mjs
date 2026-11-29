// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {tmpdir,cpus,endianness} from 'node:os';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {AUDIO_LIMITS,createAudio} from '../game/audio.js';
import {MATERIALS,MECHANISMS,renderMechanicalSequence,mechanicalPreset,renderMechanical} from '../game/steel.js';
import {audioDevice} from './audio-device.mjs';

const mode=process.argv[2],trials=Number(process.argv[3]??1000);
assert.ok(['mechanical','lifecycle'].includes(mode));
assert.ok(Number.isSafeInteger(trials)&&trials>=1&&trials<=10000);
const start=performance.now(),stream=createHash('sha256'),heaps=[],rates=[];
const report={runtime:process.version,cpu:cpus()[0].model,mode,trials,seedRange:[1,trials],failures:0};
let active={},operations=0,samples=0,sum=0,squares=0,peak=0,clip=0,stolen=0,dropped=0;
let maxQueue=0,maxRolling=0,maxVoices=0,maxMusicSources=0,maxBuffers=0,allocations=0,closed=0,refused=0,late=0,maxStarts=0;
const scheduleMs=[],synthMs=[],rollingMs=[],allocationMs=[],materialSet=new Set(),layerSet=new Set();
const representative=[];
function random(seed) {
  let state=seed;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2**32;};
}
function milliseconds(fn,times) {
  const begin=performance.now(),result=fn();
  times.push(performance.now()-begin);return result;
}
function distribution(times) {
  times.sort((a,b)=>a-b);
  return {count:times.length,medianMs:times[Math.floor(times.length*.5)],p95Ms:times[Math.floor(times.length*.95)]};
}
function bytes(pcm) {
  if(endianness()==='LE')return new Uint8Array(pcm.buffer,pcm.byteOffset,pcm.byteLength);
  const out=Buffer.alloc(pcm.byteLength);
  pcm.forEach((n,i)=>out.writeInt16LE(n,2*i));return out;
}
function measure(pcm) {
  let peak=0,clip=0,sum=0,squares=0;
  for(const x of pcm) {
    assert.ok(Number.isFinite(x));
    peak=Math.max(peak,Math.abs(x));sum+=x;squares+=x*x;
    if(x===32767||x===-32768)clip++;
  }
  return {peak,clip,sum,squares};
}
const layers=['field','ramp','wire'];
function mechanical(seed) {
  const rand=random(seed),events=[],n=seed%50===0?32:4+Math.floor(rand()*5);
  const ids=MECHANISMS.filter(id=>id!=='rolling');
  let tick=0,ordinal=0;
  for(let i=0;i<n;i++) {
    const id=ids[Math.floor(rand()*ids.length)];
    const p=mechanicalPreset(id);
    Object.assign(p,{strength:rand(),speed:rand()*16,pan:rand()*2-1,
      material:MATERIALS[Math.floor(rand()*MATERIALS.length)],layer:layers[i%3],
      damping:rand(),noise:rand(),resonance:rand(),duration:.022+rand()*.045,seed:(rand()*2**32)>>>0});
    materialSet.add(p.material);layerSet.add(p.layer);
    if(i>0 && n!==32 && rand()>.45) {tick++;ordinal=0;}
    events.push({tick,ordinal:ordinal++,preset:p});
  }
  active={seed,events,ticks:tick+10};
  const a=milliseconds(()=>renderMechanicalSequence(events,active.ticks),rates);
  const b=renderMechanicalSequence(events,active.ticks);
  assert.deepEqual(a,b);
  assert.equal(a.pcm.length,active.ticks*800);
  const r=measure(a.pcm);
  assert.equal(r.clip,0);
  peak=Math.max(peak,r.peak);clip+=r.clip;sum+=r.sum;squares+=r.squares;samples+=a.pcm.length;
  stream.update(bytes(a.pcm));operations+=n;maxVoices=Math.max(maxVoices,a.maxVoices);
  stolen+=a.stolen;dropped+=a.dropped;
  milliseconds(()=>renderMechanical(events[0].preset),synthMs);
  const rp={...mechanicalPreset('rolling'),layer:layers[seed%3],speed:rand()*16,seed,material:MATERIALS[seed%5],
    noise:rand(),resonance:rand(),damping:rand()};
  assert.ok(renderMechanical(rp).some(Boolean));
  if(seed<=3 || seed===50) representative.push({seed,events:n,ticks:active.ticks,frames:a.pcm.length/2,
    pcmSHA256:createHash('sha256').update(bytes(a.pcm)).digest('hex'),peak:r.peak/32768,
    rms:Math.sqrt(r.squares/a.pcm.length)/32768,dc:r.sum/a.pcm.length/32768,clipped:r.clip});
}
function lifecycle(seed) {
  const rand=random(seed),fail=seed%17===0,d=audioDevice({fail}),a=createAudio({AudioContext:d.Context});
  active={seed,fail,script:[]};
  const mode=['classic','adaptive','copper','weyl','steel','last'][seed%6];
  a.setSoundtrack(mode);
  milliseconds(()=>a.activate(),allocationMs);
  const types=['rail','guide-wall','rollover','target','bumper','drain','bank','precision','nudge','bat-contact','launch'];
  let tick=0;
  const send=(i,events,layer,extra={})=>{
    const state={tick:++tick,phase:'playing',ballNumber:1,events,previousMask:8,
      ball:{x:rand()*360,y:75,vx:4,vy:rand()*12,pathV:rand()*14,lateralV:.6,layer},...extra};
    active.script.push({i,tick,layer,events});
    d.advance(1/120);
    milliseconds(()=>a.update(state),events.length?scheduleMs:rollingMs);
    let t=a.transport();
    assert.ok(t.voices<=AUDIO_LIMITS.effects && t.rolling<=1 && t.musicSources<=2 && t.queue<=26);
    const before=d.counts.started;a.update(state);assert.equal(d.counts.started,before);
    operations+=events.length;
  };
  for(let i=0;i<44;i++) {
    const layer=layers[Math.floor(rand()*3)];
    if(i===7){a.setEffects(false);assert.equal(a.transport().voices,0);}
    if(i===10) {a.setEffects(true);a.setMusic(false);}
    if(i===12) {a.suspend();assert.equal(d.live.size,0);}
    if(i===16) {a.activate();a.setMusic(true);}
    if(i===20) a.setVolume(rand());
    if(i===25 && !fail){const c=d.contexts[0];c.state='suspended';c.onstatechange();assert.equal(d.live.size,0);}
    if(i===27)a.activate();
    if(i===29){a.reset();tick=0;}
    if(i===32 && seed%3===0)d.advance(1);
    const n=i===4?40:i%5===0?0:Math.floor(rand()*5);
    const events=Array.from({length:n},()=>({type:types[Math.floor(rand()*types.length)],impact:rand()*22,points:100,id:1}));
    send(i,events,layer,i===43?{phase:'over'}:{});
  }
  const t=a.transport();
  maxQueue=Math.max(maxQueue,t.maxQueue);maxRolling=Math.max(maxRolling,t.maxRolling);
  maxVoices=Math.max(maxVoices,t.maxVoices);maxMusicSources=Math.max(maxMusicSources,t.maxMusicSources);
  maxBuffers=Math.max(maxBuffers,t.buffers);maxStarts=Math.max(maxStarts,d.counts.started);
  stolen+=t.stolen;dropped+=t.dropped;late+=t.late;
  allocations+=d.counts.created;
  a.dispose();a.dispose();a.activate();assert.equal(d.live.size,0);
  if(fail){assert.equal(d.contexts.length,0);refused++;}
  else {assert.equal(d.counts.closed,1);closed++;}
}
try {
  if(mode==='lifecycle')await createAudio({AudioContext:null}).prepare();
  for(let seed=1;seed<=trials;seed++) {
    if(mode==='mechanical') mechanical(seed);else lifecycle(seed);
    if(seed%100===0 && global.gc) {
      // Let the host dispatch close/resume promise reactions just as it
      // would between separate browser interactions before measuring retention.
      await new Promise(resolve=>setImmediate(resolve));
      global.gc();heaps.push(process.memoryUsage().heapUsed);
    }
  }
} catch(error) {
  const dir=mkdtempSync(join(tmpdir(),'e8-audio-failure-'));
  writeFileSync(join(dir,'failure.json'),JSON.stringify({active,stack:error.stack},null,2));
  console.error('First failing experiment saved in '+dir);throw error;
}
Object.assign(report,{elapsedMs:performance.now()-start,events:operations,stolen,dropped,maxVoices,heapAfterGCEvery100:heaps});
if(mode==='mechanical')Object.assign(report,{sampleRate:48000,channels:2,format:'signed PCM16 little endian',framesPerPass:samples/2,
  passes:2,rollingPreviews:trials,materials:[...materialSet],layers:[...layerSet],sha256OfConcatenatedPCM:stream.digest('hex'),
  peak:peak/32768,rms:Math.sqrt(squares/samples)/32768,dc:sum/samples/32768,clipped:clip,
  sequenceRendering:distribution(rates),singleStrikeRendering:distribution(synthMs),representative});
else Object.assign(report,{device:'Instrumented Web Audio fixture, 48 kHz sample clock',maxQueue,maxMusicSources,maxRolling,
  maxBuffers,allocations,closed,refused,late,maxStarts,schedulingWithEvents:distribution(scheduleMs),updateWithoutEvents:distribution(rollingMs),
  contextActivation:distribution(allocationMs)});
console.log(JSON.stringify(report,null,2));
