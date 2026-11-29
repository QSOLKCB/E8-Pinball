// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir,cpus} from 'node:os';
import {join} from 'node:path';
import {TRACKS,INSTRUMENTS,TRACKER_EFFECTS,auditionInstrument,compilePattern,compileComposition,renderInstrument} from '../game/tracker.js';

const rate=48000;
const count=Number(process.argv[2]??1000);
assert(Number.isInteger(count) && count>=1 && count<=100000);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function bytes(pcm) {
  const buffer=Buffer.alloc(pcm.length*2);
  for (let i=0;i<pcm.length;i++) buffer.writeInt16LE(pcm[i],i*2);
  return buffer;
}
function stats(pcm) {
  let square=0,sum=0,peak=0,clip=0,maxAdjacent=0;
  const power=[0,0,0,0], poles=[[0,0,0],[0,0,0]];
  const coeff=[250,2000,8000].map(hz=>1-Math.exp(-2*Math.PI*hz/rate));
  for (let i=0;i<pcm.length;i++) {
    const x=pcm[i]/32768;
    sum+=x; square+=x*x; peak=Math.max(peak,Math.abs(x));
    if (pcm[i]===-32768 || pcm[i]===32767) clip++;
    if (i>1) maxAdjacent=Math.max(maxAdjacent,Math.abs(pcm[i]-pcm[i-2]));
    const z=poles[i%2];
    for (let k=0;k<3;k++) z[k]+=coeff[k]*(x-z[k]);
    power[0]+=z[0]**2; power[1]+=(z[1]-z[0])**2; power[2]+=(z[2]-z[1])**2; power[3]+=(x-z[2])**2;
  }
  return {peak,rms:Math.sqrt(square/pcm.length),dc:sum/pcm.length,clip,maxAdjacentPCM16:maxAdjacent,
    approximateBandRms:power.map(p=>Math.sqrt(p/pcm.length))};
}
const bankSha256=sha(JSON.stringify(INSTRUMENTS));
function reference(id,build,config) {
  const first=build(), pcm=first.renderAll(), digest=sha(bytes(pcm));
  const second=build(), whole=second.renderAll(), repeat=sha(bytes(whole));
  assert.equal(repeat,digest);
  assert.equal(pcm.length,first.frames*2); assert.equal(whole.length,pcm.length);
  const chunks=createHash('sha256');
  const cuts=[0,1,Math.floor(first.frames*.273),Math.floor(first.frames*.79),first.frames-1,first.frames];
  for (let i=1;i<cuts.length;i++) chunks.update(bytes(second.renderRange(cuts[i-1],cuts[i]-cuts[i-1])));
  const partitioned=chunks.digest('hex');
  assert.equal(partitioned,digest);
  const measure=stats(pcm); assert.equal(measure.clip,0);
  const phraseEdges=(first.eventSummary?.()??[]).filter(e=>e.orderIndex>0 && e.channel===0);
  const boundaries=new Map();
  for (const e of phraseEdges) if (!boundaries.has(e.orderIndex)) boundaries.set(e.orderIndex,e.start);
  const transitions=[...boundaries.values()].map(frame=>({frame,deltaL:pcm[2*frame]-pcm[2*frame-2],deltaR:pcm[2*frame+1]-pcm[2*frame-1]}));
  return {schemaVersion:1,gameVersion:'0.3.0',audioRenderer:'e8-tracker-1',engineRevision:'9d95d74b355ec17add32db0b55f0f71130f9c004',
    id,bankSha256,sourceSeed:'per-definition uint32, included in bank hash',config,rate,outputChannels:2,frames:first.frames,
    pcmSha256:digest,independentSha256:repeat,partitionedSha256:partitioned,cuts,firstStereo:[pcm[0],pcm[1]],lastStereo:[pcm.at(-2),pcm.at(-1)],
    measure,transitions};
}
const references=[];
for (const id of ['copper','snare','choir']) {
  const def=INSTRUMENTS.find(i=>i.id===id);
  references.push(reference('instrument/'+id,()=>auditionInstrument({...def},60,32,1),{note:60,volume:32,channel:1,seed:def.seed,filter:'off',clock:'pal'}));
}
references.push(reference('phrase/copper-0',()=>compilePattern(structuredClone(TRACKS[0]),0),{pattern:0,filter:'led-approx',clock:'pal'}));
for (const t of TRACKS) references.push(reference('order/'+t.id,()=>compileComposition(structuredClone(t)),
  {trackSha256:sha(JSON.stringify(t)),order:t.order,tempo:t.tempo,speed:t.speed,filter:'led-approx',clock:'pal'}));

function experiment(seed) {
  let u=seed>>>0;
  const random=n=>{u=(Math.imul(u,1664525)+1013904223)>>>0;return Math.floor(u/4294967296*n);};
  const bank=Array.from({length:4},(_,lane)=>({...INSTRUMENTS[(seed+5*lane)%INSTRUMENTS.length],
    seed:random(0xffffffff),attack:random(5),decay:random(7),release:random(6),sustain:random(16)}));
  function pattern(index) {
    return {name:'Trial '+index,rows:Array.from({length:2+random(3)},(_,row)=>
      bank.map((def,ch)=>row && random(4)===0?null:({
        note:34+random(48),instrument:def.id,volume:8+random(57),gate:5+random(91),
        span:1+random(3),effect:TRACKER_EFFECTS[(seed+row+ch+index)%4]})))};
  }
  const track={id:'trial',title:'Seed '+seed,tempo:80+random(121),speed:3+random(6),
    patterns:[pattern(0),pattern(1)],order:seed%2?[0,1,0]:[1,0,1]};
  return {bank,track};
}
const retainedHeap=[], coverage={}, aggregate=createHash('sha256');
let maxEvents=0, checkedFrames=0, samplePeak=0, maxSimultaneous=0, longest=0;
const trialStart=performance.now();
for (let seed=1;seed<=count;seed++) {
  const setup=experiment(seed);
  let frame=null, expected=null, actual=null;
  try {
    const {track,bank}=setup, first=compileComposition(track,bank), pcm=first.renderAll();
    const copy=JSON.parse(JSON.stringify(setup)), second=compileComposition(copy.track,copy.bank);
    const split=Math.floor(first.frames*(seed%97+1)/99);
    const a=second.renderRange(0,split), b=second.renderRange(split,second.frames-split);
    assert.equal(a.length+b.length,pcm.length); assert.equal(pcm.length,first.frames*2);
    const ends=[0,0,0,0], events=first.eventSummary();
    for (const e of events) {
      frame=e.start;
      assert(e.start>=ends[e.channel] && e.start+e.duration<=first.frames);
      ends[e.channel]=e.start+e.duration;
      maxSimultaneous=Math.max(maxSimultaneous,ends.filter(end=>end>e.start).length);
    }
    for (let i=0;i<pcm.length;i++) {
      const x=pcm[i], rerender=i<a.length?a[i]:b[i-a.length];
      if (x!==rerender || !Number.isFinite(x) || Math.abs(x)>29696) {
        frame=Math.floor(i/2);expected=x;actual=rerender;throw Error('PCM invariant at channel '+i%2);
      }
      samplePeak=Math.max(samplePeak,Math.abs(x));
    }
    const digest=sha(bytes(pcm)); aggregate.update(digest);
    for (const p of track.patterns) for (const row of p.rows) for (const cell of row) if (cell) coverage[cell.effect]=(coverage[cell.effect]||0)+1;
    checkedFrames+=first.frames;
    longest=Math.max(longest,first.frames); maxEvents=Math.max(maxEvents,events.length);
    if (global.gc && seed%100===0) { global.gc();retainedHeap.push({seed,heapUsed:process.memoryUsage().heapUsed}); }
  } catch (error) {
    const file=join(mkdtempSync(join(tmpdir(),'e8-tracker-trial-')),'failure.json');
    writeFileSync(file,JSON.stringify({seed,setup,firstFailingFrame:frame,expected,actual,error:String(error)},null,2));
    throw Error('Tracker failure saved at '+file,{cause:error});
  }
}
const elapsedMs=performance.now()-trialStart;
function benchmark(operation,iterations) {
  for (let i=0;i<5;i++) operation(i);
  const trials=[];
  for (let trial=0;trial<7;trial++) {
    const start=performance.now(); for (let i=0;i<iterations;i++) operation(i);
    trials.push((performance.now()-start)/iterations);
  }
  return {iterations,trialsMsPerOperation:trials,medianMs:[...trials].sort((a,b)=>a-b)[3]};
}
const phrase=compilePattern(TRACKS[0],0);
console.log(JSON.stringify({workload:'tracker-qualification-v1',runtime:process.version,platform:process.platform,
  cpu:cpus()[0].model,pcmFormat:'48 kHz stereo interleaved signed 16-bit little endian',references,
  endurance:{distinctSeeds:count,independentRoundTrips:count,checkedFrames,longest,maxEventsPerOrder:maxEvents,maxSimultaneous,
    samplePeak,acceptedSampleLimit:29696,coverage,combinedPcmHash:aggregate.digest('hex'),retainedHeap,elapsedMs},
  benchmarks:{makeInstrument:benchmark(i=>renderInstrument(INSTRUMENTS[i%INSTRUMENTS.length]),180),
    compileCopperPhrase:benchmark(()=>compilePattern(TRACKS[0],0),30),renderCopperPhrase:benchmark(()=>phrase.renderAll(),5)}},null,2));
