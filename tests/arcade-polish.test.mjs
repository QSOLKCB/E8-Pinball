// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,stepGame,INPUT,HZ} from '../game/core/game.js';
import {createRecorder,playReplay} from '../game/core/replay.js';
import {verifyRecording} from '../game/verify-recording.js';
import {ARCADE_TRACK,ARCADE_CUES,renderArcadeCue} from '../game/arcade-audio.js';
import {compileComposition,validateTrack,TRACKS} from '../game/tracker.js';
import {createAudio} from '../game/audio.js';
import {mechanicalSource,mechanicalPreset} from '../game/steel.js';
import {loadScores,addScore,loadFlipperProfile,saveFlipperProfile} from '../game/persistence.js';
import {loadListening,saveListening} from '../game/listening.js';
import {audioDevice} from './audio-device.mjs';
import {readFileSync} from 'node:fs';

function stroke(profile) {
  const s=createGame();let rise=0,fall=0;
  while(s.flippers[0].lift<1 && rise<20){stepGame(s,INPUT.LEFT|INPUT.RIGHT,undefined,profile);rise++;}
  assert.equal(s.flippers[0].lift,1);assert.equal(s.flippers[1].lift,1);
  while(s.flippers[0].lift>0 && fall<30){stepGame(s,0,undefined,profile);fall++;}
  assert.equal(s.flippers[0].lift,0);assert.equal(s.flippers[1].lift,0);
  return {rise,fall};
}
test('arcade flippers move on the first fixed tick and reach both stops sooner',()=>{
  const baseline=stroke('precision'),candidate=stroke('arcade');
  assert.equal(HZ,120);assert(candidate.rise<=4);assert(candidate.fall<=6);
  assert(candidate.rise<baseline.rise && candidate.fall<baseline.fall);
  const s=createGame();stepGame(s,INPUT.LEFT,undefined,'arcade');
  assert(s.flippers[0].lift>0.20);assert.equal(s.flippers[1].lift,0);
  const frozen=JSON.stringify(s);assert.throws(()=>stepGame(s,0,undefined,'unknown'));
  assert.equal(JSON.stringify(s),frozen);
});
test('arcade receipts have a distinct solver identity and round-trip while legacy receipts remain valid',()=>{
  const a=createRecorder(7,'arcade'),p=createRecorder(7);
  for(let tick=0;tick<600;tick++){
    const mask=tick<26?INPUT.PLUNGER:tick%30<7?INPUT.LEFT:tick%31<7?INPUT.RIGHT:0;
    a.step(mask);p.step(mask);
  }
  const r=a.finish(),old=p.finish();
  assert.equal(r.gameVersion,'0.3.1');assert.equal(r.tableRevision,4);
  assert.equal(old.tableRevision,3);assert.notEqual(r.simulation.physicsVersion,old.simulation.physicsVersion);
  assert.deepEqual(playReplay(JSON.parse(JSON.stringify(r))),a.state);
  assert.deepEqual(playReplay(old),p.state);
  for(const bad of [{...r,tableRevision:3},{...r,gameVersion:'0.3.0'},
    {...r,simulation:old.simulation},{...old,gameVersion:'0.3.1'}])assert.throws(()=>playReplay(bad));
  for(const name of ['geometry-v010','geometry-v020','weyl-ascent','weyl-rollback']){
    const fixture=JSON.parse(readFileSync(new URL('./fixtures/'+name+'.json',import.meta.url)));
    assert.equal(verifyRecording(fixture).digest,fixture.finalDigest);
  }
});
test('flipper profile and rankings are independently persisted',()=>{
  const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
  assert.equal(loadFlipperProfile(store),'arcade');
  saveFlipperProfile('precision',store);assert.equal(loadFlipperProfile(store),'precision');
  assert.deepEqual(addScore([],100,store),[100]);
  assert.deepEqual(addScore([],20,store,'arcade'),[20]);
  assert.deepEqual(loadScores(store),[100]);assert.deepEqual(loadScores(store,'arcade'),[20]);
});
test('new arcade track and chip accents are deterministic and bounded without modifying the archive',()=>{
  assert.equal(TRACKS.length,6);assert.equal(validateTrack(ARCADE_TRACK),ARCADE_TRACK);
  const composition=compileComposition(ARCADE_TRACK),pcm=composition.renderAll();
  assert(composition.frames<=32*48000);assert(pcm.some(x=>x>100));assert(pcm.some(x=>x< -100));
  assert.deepEqual(composition.renderRange(12345,180),pcm.slice(24690,25050));
  assert.deepEqual(compileComposition(ARCADE_TRACK).renderRange(0,1024),pcm.slice(0,2048));
  for(const id of ARCADE_CUES){
    const frames=mechanicalSource(mechanicalPreset(id)).length;
    const a=renderArcadeCue(id,frames);
    assert.equal(a.length,frames);assert(a.some(v=>v!==0),id);
    assert(a.every(v=>Number.isFinite(v)&&Math.abs(v)<=1),id);
    assert.deepEqual(a,renderArcadeCue(id,frames));
  }
});
test('independent arcade listening preferences and native voice ownership',async()=>{
  const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
  const defaults=loadListening(['arcade','copper'],store);
  assert.equal(defaults.track,'arcade');assert.equal(defaults.effectsStyle,'arcade');
  saveListening({...defaults,track:'copper',effectsStyle:'steel'},store);
  assert.equal(loadListening(['arcade','copper'],store).effectsStyle,'steel');
  const d=audioDevice(),a=createAudio({AudioContext:d.Context});
  a.setSoundtrack('arcade');a.setEffectsStyle('arcade');a.activate();
  assert.equal(a.needsActivation(),false);
  await a.prepare();
  const state={tick:8,phase:'playing',ballNumber:1,ball:{x:150,y:170,vx:1,vy:5,layer:'field'},events:[{type:'bumper'}]};
  a.update(state);
  assert.equal(a.transport().track,'arcade');assert.equal(a.transport().effectsStyle,'arcade');
  assert.equal(a.transport().cueCounts.bumper,1);
  assert.equal(a.transport().voices,1);
  a.setEffects(false);assert.equal(a.transport().voices,0);assert.equal(a.transport().musicSources,1);
  a.setMusic(false);assert.equal(d.live.size,0);
  a.dispose();
});
