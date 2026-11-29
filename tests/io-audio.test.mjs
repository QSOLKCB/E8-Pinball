// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createAudio,composeTheme} from '../game/audio.js';

test('the original tracker has four active voices and split rendering matches full rendering',()=>{
  const song = composeTheme();
  assert.equal(song.sampleRate,48000);
  assert.deepEqual(new Set(song.eventSummary().map(e=>e.channel)),new Set([0,1,2,3]));
  const pcm = song.renderAll(), offset=218438;
  assert.equal(pcm.length,2*song.frames);
  assert.ok(pcm.some(n=>n>0)); assert.ok(pcm.some(n=>n<0));
  assert.deepEqual(song.renderRange(offset,89),pcm.slice(offset*2,(offset+89)*2));
});

class Parameter {
  value = 0;
  setValueAtTime(value) { this.value=value; }
  linearRampToValueAtTime(value) { this.value=value; }
  exponentialRampToValueAtTime(value) { this.value=value; }
  setTargetAtTime(value) { this.value=value; }
}
class Node {
  connected = false;
  frequency = new Parameter();
  gain = new Parameter();
  Q = new Parameter();
  playbackRate = new Parameter();
  connect(destination) { this.connected=true; return destination; }
  disconnect() { this.connected=false; }
  start() { this.started=true; }
  stop() { this.stopScheduled=true; }
}
function fixture() {
  const nodes = [];
  const make = () => {const node=new Node(); nodes.push(node); return node;};
  let contexts=0;
  class Context {
    constructor() { contexts++; }
    state = 'running';
    currentTime = 0;
    destination = new Node();
    createOscillator = make;
    createGain = make;
    createBufferSource = make;
    createBiquadFilter = make;
    close() { return Promise.resolve(); }
    createBuffer(channels,length) {
      const planes=Array.from({length:channels},()=>new Float32Array(length));
      return {getChannelData:i=>planes[i]};
    }
  }
  const audio=createAudio({AudioContext:Context});
  const live=()=>nodes.filter(n=>n.started && n.connected);
  return {audio,live,contexts:()=>contexts};
}

test('activation, bounded voice ownership and independent rolling/effect and tracker buses',()=>{
  const f=fixture();
  const state={tick:8,phase:'playing',ball:{vx:1,vy:5},events:[{type:'bumper'}]};
  const original=structuredClone(state);
  f.audio.update(state);
  assert.equal(f.contexts(),0);
  f.audio.activate(); f.audio.activate(); assert.equal(f.contexts(),1);
  f.audio.update(state); assert.equal(f.live().length,4);
  for (let i=0;i<2000;i++) f.audio.update(state);
  assert.equal(f.live().length,26); // 24 one-shots plus the rolling and music loops.
  assert.deepEqual(state,original);
  f.audio.setEffects(false); assert.equal(f.live().length,1);
  f.audio.setMusic(false); assert.equal(f.live().length,0);
  f.audio.update(state); assert.equal(f.live().length,0);
  f.audio.setMusic(true);
  f.audio.update({...state,phase:'over',events:[{type:'over'}]});
  assert.equal(f.live().length,5);
  for (const voice of f.live()) voice.onended();
  assert.equal(f.live().length,0);
  f.audio.setEffects(true); f.audio.update(state);
  f.audio.suspend(); assert.equal(f.live().length,0);
  f.audio.dispose();
});

test('all mechanical one-shots and event fanfares produce bounded original voices',()=>{
  const f=fixture();
  f.audio.activate(); f.audio.setMusic(false);
  for (const type of ['flip','sling','bumper','rail','launch','nudge','tilt','target','skill','drain','bonus','bank','jackpot','rollover','ramp-entry','ramp-rollback','wire-entry','wire-exit','guide-wall','bat-contact','ascent','symmetry-circuit','precision']) {
    f.audio.update({tick:1,phase:'shooter',ball:{vx:0,vy:0},events:[{type,id:2,points:125}]});
    assert.ok(f.live().length>0,type);
    for (const voice of f.live()) voice.onended();
    assert.equal(f.live().length,0);
  }
  f.audio.dispose();
});
