// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {CABINET_KEY,CABINET_CHOICES,CABINET_PRESETS,DEFAULT_CABINET,normalizeCabinet,loadCabinet,saveCabinet,canvasDimensions,summarizeFrames,createFrameSampler,readStandardPad,hardwareSnapshot,FRAME_SAMPLES} from '../game/cabinet-options.js';

test('presets have complete bounded fields and canonical normalisation ignores accessors and inherited values',()=>{
  for(const preset of Object.values(CABINET_PRESETS)){
    assert.deepEqual(normalizeCabinet(preset),preset);
    for(const [key,choices] of Object.entries(CABINET_CHOICES))assert.ok(choices.includes(preset[key]));
  }
  let read=0;
  const raw=Object.create({view:'deep'});
  Object.defineProperty(raw,'trim',{get(){read++;throw Error('getter');}});
  raw.glass='reflective';raw.lighting='invalid';raw.resolution='economy';raw.extra='ignored';
  assert.deepEqual(normalizeCabinet(raw),{...DEFAULT_CABINET,glass:'reflective',resolution:'economy'});
  assert.equal(read,0);
  assert.deepEqual(normalizeCabinet(null),DEFAULT_CABINET);
  assert.deepEqual(canvasDimensions('native'),{width:720,height:988});
  assert.deepEqual(canvasDimensions('economy'),{width:360,height:494});
});
test('cabinet settings persist independently and invalid or unavailable storage is safe',()=>{
  const data=new Map([['unrelated','keep']]),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  assert.deepEqual(loadCabinet(storage),DEFAULT_CABINET);
  assert.equal(saveCabinet(CABINET_PRESETS.showroom,storage),true);
  assert.deepEqual(loadCabinet(storage),CABINET_PRESETS.showroom);
  assert.equal(data.get('unrelated'),'keep');
  for(const raw of ['not json','null','[]','x'.repeat(1025)]){
    data.set(CABINET_KEY,raw);assert.deepEqual(loadCabinet(storage),DEFAULT_CABINET);
  }
  data.set(CABINET_KEY,JSON.stringify({view:'deep',trim:'javascript:invalid'}));
  assert.deepEqual(loadCabinet(storage),{...DEFAULT_CABINET,view:'deep'});
  const denied={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
  assert.deepEqual(loadCabinet(denied),DEFAULT_CABINET);assert.equal(saveCabinet(DEFAULT_CABINET,denied),false);
});
test('known cadence distributions are summarized without mutating observations',()=>{
  const intervals=[20,10,10,10],draws=[2,1,3,0];
  assert.deepEqual(summarizeFrames(intervals,draws),{samples:4,meanIntervalMs:12.5,p50IntervalMs:10,p95IntervalMs:20,maxIntervalMs:20,meanCallbackHz:80,longIntervals:1,p50DrawMs:1,p95DrawMs:3,maxDrawMs:3});
  assert.deepEqual(intervals,[20,10,10,10]);assert.deepEqual(draws,[2,1,3,0]);
  for(const n of [0,-1,Infinity,NaN,1001])assert.throws(()=>summarizeFrames([n],[1]));
  assert.throws(()=>summarizeFrames([10],[-1]));assert.throws(()=>summarizeFrames([10],[1,2]));
  assert.throws(()=>summarizeFrames(Array(121).fill(10),Array(121).fill(1)));
});
test('sampling has an exact 120-interval bound, anchor, cancellation and immutable result copies',()=>{
  const sampler=createFrameSampler();
  sampler.observe(0,5);assert.equal(sampler.read().samples,0);
  for(let i=1;i<=FRAME_SAMPLES;i++)sampler.observe(i*16,1);
  const done=sampler.read();
  assert.equal(done.status,'complete');assert.equal(done.samples,120);assert.equal(done.result.meanCallbackHz,62.5);
  sampler.observe(99999,10);sampler.cancel('late');
  done.result.samples=0;assert.equal(sampler.read().result.samples,120);
  for(const stamp of [0,-1,1001,NaN]){
    const s=createFrameSampler();s.observe(0,1);s.observe(stamp,1);assert.equal(s.read().status,'cancelled');assert.equal(s.read().result,null);
  }
  const s=createFrameSampler();s.observe(0,1);s.cancel('hidden');s.observe(16,1);
  assert.deepEqual(s.read(),{status:'cancelled',reason:'hidden',samples:0,result:null});
});
test('standard-pad observations are bounded to mapped control bits, not device identifiers',()=>{
  const buttons=Array.from({length:16},(_,i)=>({pressed:[0,4,9,15].includes(i)}));
  const pad={connected:true,mapping:'standard',id:'private label',buttons};
  const nav={getGamepads:()=>[null,{connected:true,mapping:'',buttons},pad]};
  assert.deepEqual(readStandardPad(nav),{connected:1,mask:37});
  assert.deepEqual(readStandardPad({getGamepads(){throw Error('blocked');}}),{connected:0,mask:0});
  const win={innerWidth:800,innerHeight:600,devicePixelRatio:2,screen:{width:1920,height:1080},
    navigator:{...nav,maxTouchPoints:0},matchMedia:()=>({matches:false})};
  const result=hardwareSnapshot(win,{width:720,height:988,getBoundingClientRect:()=>({width:333.33333,height:400})},{device:'suspended',id:'private audio'});
  assert.equal(result.canvas.displayWidth,333.333);assert.equal(result.standardGamepads,1);assert.equal(result.audioDevice,'suspended');
  assert.ok(!JSON.stringify(result).includes('private'));assert.equal(result.viewport.devicePixelRatio,2);
});
