// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createChipAudio, PAULA_CLOCK} from '../vendor/vanillajs/modules/chip-audio/index.js';
import {INSTRUMENTS,TRACKS,TRACKER_EFFECTS,auditionInstrument,compileComposition,compilePattern,
  envelopeStage,instrumentLoop,notePeriod,renderInstrument,rowFrame,validateInstrument,validateTrack} from '../game/tracker.js';

const empty=()=>[null,null,null,null];
const note=(extra={})=>({note:60,instrument:'copper',volume:32,gate:72,effect:'none',...extra});
function score(rows) {
  return {id:'study',title:'Study',tempo:125,speed:6,patterns:[{name:'Test',rows}],order:[0]};
}

test('the eighteen original tables are bounded, centered, deterministic and wrap at their shallowest slope',()=>{
  assert.equal(INSTRUMENTS.length,18);
  for (const def of INSTRUMENTS) {
    const a=renderInstrument(def);
    assert.ok(a instanceof Int8Array);
    assert.ok(a.length>=32 && a.length<=1536);
    assert.ok(a.some(n=>n>0) && a.some(n=>n<0));
    assert.ok(a.every(n=>Math.abs(n)<=116));
    assert.ok(Math.abs(a.reduce((sum,x)=>sum+x,0)/a.length)<.1);
    assert.deepEqual(renderInstrument({...def}),a);
    if (instrumentLoop(def)) {
      for (let i=1;i<a.length;i++) assert.ok(Math.abs(a[0]-a.at(-1))<=Math.abs(a[i]-a[i-1]));
    } else {
      assert.equal(a[0],0); assert.equal(a.at(-1),0);
    }
  }
  const snare=INSTRUMENTS.find(d=>d.id==='snare');
  assert.notDeepEqual(renderInstrument(snare),renderInstrument({...snare,seed:2}));
});

test('period quantisation, requested stereo lane and velocity reach the pinned engine',()=>{
  assert.equal(notePeriod(69),Math.round(PAULA_CLOCK.pal/(440*32)));
  assert.equal(notePeriod(84),124);
  const def=INSTRUMENTS[0];
  for (const channel of [0,1,2,3]) {
    const a=auditionInstrument(def,72,40,channel), [event]=a.eventSummary();
    assert.equal(event.period,notePeriod(72));
    assert.equal(event.volume,40); assert.equal(event.channel,channel);
    const pcm=a.renderAll(), side=[0,1,1,0][channel];
    assert.ok(pcm.some((n,i)=>i%2===side && n!==0));
    assert.ok(pcm.every((n,i)=>i%2===side || n===0));
    assert.equal(pcm.at(-1),0); assert.equal(pcm.at(-2),0);
  }
});

test('inspection of every ADSR stage matches PCM from an independently held constant sample',()=>{
  for (const gate of [30,100,1100]) {
    const def={...INSTRUMENTS[0],attack:0,decay:1,sustain:7,release:1};
    const frames=gate+1200;
    const score=createChipAudio({frames,events:[{id:1,channel:0,start:0,gate,duration:frames,
      period:124,volume:64,loop:true,sample:new Int8Array([127]),
      attack:def.attack,decay:def.decay,sustain:def.sustain,release:def.release}]});
    const pcm=score.renderAll();
    for (let n=0;n<frames;n++) {
      const {level,stage}=envelopeStage(def,n,gate);
      assert.equal(pcm[n*2],Math.trunc(127*64*2*level/255));
      if (n===0) assert.equal(stage,'attack');
      if (n===gate) assert.equal(stage,'release');
      if (n===gate+1152) assert.equal(stage,'off');
    }
  }
  assert.equal(envelopeStage(INSTRUMENTS[0],2687,3000).stage,'decay');
  assert.equal(envelopeStage(INSTRUMENTS[0],2688,3000).stage,'sustain');
});

test('row span, retrigger, cut and three-note arpeggio compile at absolute sample frames',()=>{
  const rows=Array.from({length:5},empty);
  rows[0][0]=note({span:5}); rows[1][0]=note({effect:'cut'});
  rows[2][0]=note({effect:'retrigger'}); rows[3][0]=note({effect:'arpeggio',span:2});
  const track=score(rows); track.tempo=137;
  const summary=compilePattern(track,0).eventSummary();
  const [held,cut,one,two,...arp]=summary;
  assert.equal(held.duration,rowFrame(track,1));
  assert.equal(cut.start,rowFrame(track,1));
  assert.equal(cut.gate,Math.round(cut.duration*.25));
  assert.equal(one.start,rowFrame(track,2));
  assert.equal(two.start,one.start+Math.floor((rowFrame(track,3)-one.start)/2));
  assert.equal(two.period,one.period);
  assert.deepEqual(arp.map(e=>e.period),[60,64,67].map(n=>notePeriod(n)));
  assert.equal(arp.at(-1).start+arp.at(-1).duration,rowFrame(track,5));
  assert.ok(summary.every(e=>e.gate>=1 && e.gate<=e.duration));
  assert.equal(TRACKER_EFFECTS.length,4);
});

test('repeated orders and tempo edits preserve exact phrase boundaries and concatenated ranges',()=>{
  const t=score([[note(),null,null,null],empty()]);
  t.patterns.push({name:'Answer',rows:[[null,note({note:67}),null,null]]});
  t.order=[0,1,0];
  for (const tempo of [80,127,200]) {
    t.tempo=tempo;
    const phrase=compilePattern(t,0), answer=compilePattern(t,1), order=compileComposition(t);
    const pcm=order.renderAll();
    assert.equal(order.frames,2*phrase.frames+answer.frames);
    assert.deepEqual(pcm.slice(0,phrase.frames*2),phrase.renderAll());
    assert.deepEqual(pcm.slice(-phrase.frames*2),phrase.renderAll());
    assert.deepEqual(order.renderRange(phrase.frames-2,9),pcm.slice((phrase.frames-2)*2,(phrase.frames+7)*2));
    assert.deepEqual(order.eventSummary().map(e=>e.start),[0,phrase.frames,phrase.frames+answer.frames]);
    assert.throws(()=>order.renderRange(-1,4)); assert.throws(()=>order.renderRange(order.frames,1));
  }
});

test('long user release retains an audible gate when the next row interrupts its release',()=>{
  const def={...INSTRUMENTS[0],release:15,attack:4};
  const track=score([[note(),null,null,null]]);
  const phrase=compilePattern(track,0,[def]);
  assert.equal(phrase.eventSummary()[0].gate,Math.round(phrase.frames*.72));
  assert.ok(phrase.renderAll().some(x=>Math.abs(x)>100));
});

test('all original arrangements exercise four voices, disjoint event ownership and bounded score data',()=>{
  assert.deepEqual(TRACKS.map(t=>t.id),['copper','weyl','steel','lattice','last','high']);
  for (const track of TRACKS) {
    assert.equal(validateTrack(track),track);
    const composition=compileComposition(JSON.parse(JSON.stringify(track)));
    assert.ok(composition.frames<=32*48000);
    const ends=[0,0,0,0];
    for (const e of composition.eventSummary()) {
      assert.ok(ends[e.channel]<=e.start);
      ends[e.channel]=e.start+e.duration;
    }
    assert.ok(ends.every(x=>x>0));
  }
});

test('authoring boundaries reject accessors without invoking them, sparse rows and unbounded orders',()=>{
  const track=()=>score([[note(),null,null,null]]);
  let touched=0;
  const def={...INSTRUMENTS[0]};
  Object.defineProperty(def,'seed',{get(){touched++;return 1;}});
  assert.throws(()=>validateInstrument(def));
  for (const mutate of [
    t=>Object.defineProperty(t.patterns[0].rows[0],0,{get(){touched++;return null;}}),
    t=>{delete t.patterns[0].rows[0][2];},
    t=>{t.patterns[0].rows[0][0].effect='portamento';},
    t=>{t.patterns[0].rows[0][0].span=undefined;},
    t=>{t.patterns[0].rows[0][0].instrument='unknown';},
    t=>{t.order=Array(17).fill(0);}, t=>{t.order=[1];},
    t=>{t.speed=0;}, t=>{t.tempo=201;},
    t=>{t.speed=8;t.tempo=80;t.patterns[0].rows=Array.from({length:16},empty);t.order=Array(9).fill(0);},
    t=>{t.patterns[0].rows=Array.from({length:16},()=>Array.from({length:4},()=>note({effect:'arpeggio'})));},
    t=>{Object.setPrototypeOf(t,{title:'inherited'});}
  ]) {
    const t=track(); mutate(t); assert.throws(()=>compileComposition(t));
  }
  assert.equal(touched,0);
});

test('all shipped orders reproduce their archived PCM16LE reference',async()=>{
  const url=new URL('../docs/evidence/audio001/tracker-qualification.json',import.meta.url);
  const {references}=JSON.parse(await readFile(url,'utf8'));
  for(const track of TRACKS) {
    const reference=references.find(item=>item.id==='order/'+track.id);
    const score=compileComposition(track);
    assert.equal(score.frames,reference.frames,track.title);
    const pcm=score.renderAll(), bytes=Buffer.alloc(pcm.length*2);
    for(let i=0;i<pcm.length;i++)bytes.writeInt16LE(pcm[i],i*2);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),reference.pcmSha256,track.title);
  }
});
