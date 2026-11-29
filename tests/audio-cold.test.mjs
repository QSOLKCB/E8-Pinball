// SPDX-License-Identifier: Apache-2.0
// Run in its own test process so the shipped PCM caches start empty.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createAudio} from '../game/audio.js?cold-cache';
import {audioDevice} from './audio-device.mjs';
test('a delayed cold phrase resumes once without replaying expired music',async()=>{
  const d=audioDevice(),a=createAudio({AudioContext:d.Context});
  a.setEffects(false);a.activate();
  const state={tick:0,phase:'playing',ballNumber:1,ball:{x:140,y:100,vx:2,vy:3,layer:'field'},events:[]};
  const run=end=>{while(state.tick<end){d.advance(1/120);state.tick++;a.update(state);}};
  run(800);
  assert.equal(a.transport().musicSources,0);
  await a.prepare();
  run(801);
  assert.equal(a.transport().musicSources,1);
  run(1200);
  assert.ok(a.transport().row<16);
  assert.ok(a.transport().musicSources>=1 && a.transport().musicSources<=2);
  a.dispose();
});
