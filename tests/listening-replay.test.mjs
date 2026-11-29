// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadListening,saveListening} from '../game/listening.js';
import {createAudio} from '../game/audio.js';
import {createRecorder} from '../game/core/replay.js';
import {verifyRecording} from '../game/verify-recording.js';
import {audioDevice} from './audio-device.mjs';

test('listening switches round-trip under a separate key and reject invalid preferences',()=>{
  const mem=new Map(), storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
  const allowed=['copper','classic'];
  const defaults=loadListening(allowed,storage);
  const custom={...defaults,track:'classic',music:false,copper:false,volume:.2};
  saveListening(custom,storage);
  assert.deepEqual(loadListening(allowed,storage),custom);
  mem.set([...mem.keys()][0],JSON.stringify({volume:12,effects:0,track:'future'}));
  assert.deepEqual(loadListening(allowed,storage),defaults);
});

const fixture=JSON.parse(readFileSync(new URL('./fixtures/geometry-v020.json',import.meta.url)));
test('one accepted three-ball input stream verifies through silence, live buses, device loss and repeated pauses',async()=>{
  assert.equal(verifyRecording(fixture).digest,fixture.finalDigest);
  for(const mode of ['silent','effects','classic','copper','adaptive','device failure','pause']) {
    const device=audioDevice({fail:mode==='device failure'});
    const audio=createAudio({AudioContext:device.Context});
    await audio.prepare();
    audio.setEffects(mode!=='silent');
    audio.setMusic(!['silent','effects'].includes(mode));
    if (['classic','copper','adaptive'].includes(mode)) audio.setSoundtrack(mode);
    audio.activate();
    const r=createRecorder(fixture.seed);
    let mask=0,index=0;
    while(r.state.tick<fixture.ticks) {
      const tick=r.state.tick;
      if(index<fixture.inputs.length && fixture.inputs[index][0]===tick) mask=fixture.inputs[index++][1];
      if(mode==='pause' && tick%71===0){audio.suspend();device.advance(.25);audio.activate();}
      device.advance(1/120);
      r.step(mask);
      audio.update(r.state,{highScore:r.state.phase==='over'});
    }
    const candidate=r.finish();
    assert.deepEqual(candidate,{...fixture,gameVersion:'0.3.0'},mode);
    assert.equal(verifyRecording(candidate).digest,fixture.finalDigest,mode);
    if(!['silent','device failure'].includes(mode)) assert(device.counts.started>0,mode);
    audio.dispose();
    assert.equal(device.live.size,0);
  }
});
