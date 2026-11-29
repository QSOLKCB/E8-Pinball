// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {INSTRUMENTS,TRACKS,envelopeStage} from '../game/tracker.js';
import {ROOTS} from '../game/core/e8.js';
import {mechanicalPreset} from '../game/steel.js';
import {AUDIO_FORMAT,MAX_DOCUMENT_BYTES,readAudioDocument,writeAudioDocument,rootComposition,
  measurePCM,renderSource,wavBytes,createAudioReceipt,verifyAudioReceipt} from '../game/foundry-format.js';

const data={
  instrument:INSTRUMENTS[0],
  pattern:{pattern:TRACKS[0].patterns[0],bank:INSTRUMENTS},
  order:{order:TRACKS[0].order,patternCount:TRACKS[0].patterns.length},
  composition:{track:TRACKS[0],bank:INSTRUMENTS},
  mechanical:mechanicalPreset('wire-entry'),
  sonification:{root:45,tonic:60,tempo:125,instrument:INSTRUMENTS[3]}
};
test('all portable content kinds validate, round trip independently and survive key reordering',()=>{
  for(const [kind,content] of Object.entries(data)){
    const serialized=writeAudioDocument(kind,content);
    const round=readAudioDocument(serialized);
    assert.deepEqual(round,{schema:AUDIO_FORMAT,kind,data:content});
    assert.notEqual(round.data,content);
    const unordered=JSON.stringify({data:round.data,kind,schema:AUDIO_FORMAT});
    assert.deepEqual(readAudioDocument(unordered),round);
  }
});

test('portable audio rejects oversized, malformed, accessor-backed, sparse and unsupported definitions',()=>{
  for(const text of ['', '{', ' '.repeat(MAX_DOCUMENT_BYTES+1), '"'+ '語'.repeat(100000)+'"'])
    assert.throws(()=>readAudioDocument(text));
  const base={schema:AUDIO_FORMAT,kind:'instrument',data:data.instrument};
  for(const change of [{schema:'other'},{kind:'__proto__'},{data:{...data.instrument,release:16}},{frameCount:88000}])
    assert.throws(()=>readAudioDocument(JSON.stringify({...base,...change})));
  assert.throws(()=>readAudioDocument('{"schema":"e8.sound.v1","kind":"mechanical","data":{"__proto__":{}}}'));
  let reads=0;
  const getter={...data.instrument,get attack(){reads++;return 0;}};
  assert.throws(()=>writeAudioDocument('instrument',getter));
  const ord=[0];Object.defineProperty(ord,0,{get(){reads++;return 0;}});
  assert.throws(()=>writeAudioDocument('order',{order:ord,patternCount:1}));
  assert.equal(reads,0);
  for(const bad of [new Date(), {order:new Array(9),patternCount:1},{order:[0,1],patternCount:1}])
    assert.throws(()=>writeAudioDocument('order',bad));
  assert.throws(()=>renderSource({kind:'composition',track:{...TRACKS[0],speed:2**31},bank:INSTRUMENTS,pattern:null}));
  assert.throws(()=>renderSource({kind:'mechanical',preset:{...data.mechanical,duration:2**31}}));
});

test('sample probe accepts actual compiled events including early gate release',()=>{
  const {events}=renderSource({kind:'instrument',instrument:{...data.instrument,attack:15},note:64,channel:1,volume:30});
  const event=events[0];
  assert.equal(envelopeStage(event,0,event.gate).stage,'attack');
  const released=envelopeStage(event,event.gate,event.gate);
  assert.equal(released.stage,'release');
  assert.ok(released.level<255);
});

test('all 240 root studies implement the stated reflection and zero-rest mapping',()=>{
  const scale=[0,2,3,5,7,9,10,12];
  for(const [i,coords] of ROOTS.entries()) {
    const config={...data.sonification,root:i};
    const rows=rootComposition(config).patterns[0].rows;
    for(let d=0;d<8;d++){
      const cell=rows[d][1];
      if(coords[d]===0)assert.equal(cell,null);
      else{
        assert.equal(cell.note,config.tonic+Math.sign(coords[d])*scale[d]);
        assert.equal(cell.volume,24+8*Math.abs(coords[d]));
      }
    }
  }
  assert.deepEqual(renderSource({kind:'sonification',config:data.sonification}).pcm,
    renderSource({kind:'sonification',config:structuredClone(data.sonification)}).pcm);
});

test('WAV excursions, interleaving, byte order and RMS use canonical signed-16 samples',()=>{
  const pcm=Int16Array.of(0,32767,-32768,-1);
  const bytes=wavBytes(pcm),view=new DataView(bytes.buffer),ascii=(a,b)=>new TextDecoder().decode(bytes.slice(a,b));
  assert.equal(bytes.length,52);assert.equal(ascii(0,4),'RIFF');assert.equal(ascii(8,16),'WAVEfmt ');
  assert.equal(view.getUint32(4,true),44);assert.equal(view.getUint16(20,true),1);
  assert.equal(view.getUint16(22,true),2);assert.equal(view.getUint32(24,true),48000);assert.equal(view.getUint32(28,true),192000);
  assert.equal(view.getUint16(32,true),4);assert.equal(view.getUint16(34,true),16);assert.equal(ascii(36,40),'data');assert.equal(view.getUint32(40,true),8);
  assert.deepEqual([...bytes.slice(44)],[0,0,255,127,0,128,255,255]);assert.deepEqual(wavBytes(pcm),bytes);
  const m=measurePCM(pcm);assert.equal(m.peak,1);assert.equal(m.dc,-.5/32768);assert.equal(m.clipping,2);
  assert.ok(Math.abs(m.rms-.707096)<.000001);
  assert.throws(()=>wavBytes(new Int16Array(3)));assert.throws(()=>measurePCM(new Float32Array(4)));
});

test('receipts verify independent renders of all four sources and reject tampered configuration, digest and measurements',async()=>{
  for(const source of [
    {kind:'instrument',instrument:data.instrument,note:69,volume:30,channel:0},
    {kind:'mechanical',preset:data.mechanical},
    {kind:'sonification',config:data.sonification},
    {kind:'composition',track:TRACKS[0],bank:INSTRUMENTS,pattern:0},
    {kind:'composition',track:TRACKS[5],bank:INSTRUMENTS,pattern:null},
  ]){
    const render=renderSource(source);
    const receipt=await createAudioReceipt(render);
    const reference=createHash('sha256').update(wavBytes(render.pcm).subarray(44)).digest('hex');
    assert.equal(receipt.pcmSHA256,reference);assert.ok(receipt.peak>0);
    const {data}=readAudioDocument(writeAudioDocument('receipt',receipt));
    assert.deepEqual(await verifyAudioReceipt(data),receipt);
    if(source.kind==='mechanical') {
      for(const invalid of [{frames:receipt.frames+1},{clipping:receipt.clipping+1},
        {configuration:{kind:'mechanical',preset:{...source.preset,pan:.95}}}]){
        await assert.rejects(verifyAudioReceipt({...receipt,...invalid}));
      }
      await assert.rejects(verifyAudioReceipt({...receipt,pcmSHA256:'a'.repeat(64)}));
    }
  }
});

test('archived root-120 Foundry receipt verifies against the shipping renderer',async()=>{
  const {readFile}=await import('node:fs/promises');
  const text=await readFile(new URL('../docs/evidence/audio002/root-study-receipt.json',import.meta.url),'utf8');
  const {data}=readAudioDocument(text);
  assert.equal((await verifyAudioReceipt(data)).frames,46080);
});
