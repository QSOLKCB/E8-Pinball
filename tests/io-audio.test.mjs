// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {audioDevice} from './audio-device.mjs';
import {createAudio,composeTheme} from '../game/audio.js';

test('the original tracker has four active voices and split rendering matches full rendering',()=>{
  const song = composeTheme();
  assert.equal(song.sampleRate,48000);
  assert.equal(song.frames,368640);
  assert.equal(createHash('sha256').update(song.wav().subarray(44)).digest('hex'),
    '8e353f44e602c98db5f5bc994dea3247e8d0cf55bc0e969d354a0fea1657b04b');
  assert.deepEqual(new Set(song.eventSummary().map(e=>e.channel)),new Set([0,1,2,3]));
  const pcm = song.renderAll(), offset=218438;
  assert.equal(pcm.length,2*song.frames);
  assert.ok(pcm.some(n=>n>0)); assert.ok(pcm.some(n=>n<0));
  assert.deepEqual(song.renderRange(offset,89),pcm.slice(offset*2,(offset+89)*2));
});

function fixture() {
  const device=audioDevice();
  const audio=createAudio({AudioContext:device.Context});
  return {audio,device,live:()=>[...device.live],contexts:()=>device.contexts.length};
}

test('activation, bounded voice ownership and independent rolling/effect and tracker buses',()=>{
  const f=fixture();
  const state={tick:8,phase:'playing',ball:{vx:1,vy:5},events:[{type:'bumper'}]};
  f.audio.update(state);assert.equal(f.contexts(),0);
  f.audio.activate();f.audio.activate();assert.equal(f.contexts(),1);
  state.tick++;
  const original=structuredClone(state);
  f.audio.update(state);assert.equal(f.live().length,3);
  for(let i=0;i<2000;i++) f.audio.update(state);
  assert.equal(f.live().length,3); // Re-reading one ledger cannot retrigger it.
  assert.deepEqual(state,original);
  f.device.advance(1/120);
  f.audio.update({...state,tick:10,events:Array(32).fill({type:'bumper'})});
  assert.equal(f.live().length,26);
  f.audio.setEffects(false); assert.equal(f.live().length,1);
  f.audio.setMusic(false); assert.equal(f.live().length,0);
  f.audio.update({...state,tick:11}); assert.equal(f.live().length,0);
  f.audio.setMusic(true);
  const end={...state,tick:12,phase:'over',events:[{type:'over'}]};
  f.audio.update(end); assert.equal(f.live().length,1);
  f.audio.update(end); assert.equal(f.live().length,1);
  f.device.advance(1);assert.equal(f.live().length,0);
  f.audio.reset();f.audio.setEffects(true);f.audio.update(state);
  f.audio.suspend();assert.equal(f.live().length,0);
  f.audio.dispose();
});

test('all mechanical one-shots and event fanfares produce bounded original voices',()=>{
  const f=fixture();
  f.audio.activate(); f.audio.setMusic(false);
  let tick=10;
  for (const type of ['flip','sling','bumper','rail','launch','nudge','tilt','target','skill','drain','bonus','bank','jackpot','rollover','ramp-entry','ramp-rollback','wire-entry','wire-exit','guide-wall','bat-contact','ascent','symmetry-circuit','precision']) {
    f.audio.update({tick:tick++,phase:'shooter',ball:{vx:0,vy:0},events:[{type,id:2,points:125}]});
    assert.ok(f.live().length>0,type);
    for (const voice of f.live()) voice.onended();
    assert.equal(f.live().length,0);
    f.device.advance(1/120);
  }
  f.audio.dispose();
});
