// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,INPUT} from '../game/core/game.js';
import {routeExperimentStart} from '../game/core/route.js';
import {readFileSync} from 'node:fs';
import {createCampaign,advanceCampaign,campaignStatus} from '../game/core/campaign.js';
import {createMatch,stepMatch,createMatchRecorder,playMatchReplay,matchScores} from '../game/core/match.js';
import {verifyRecording} from '../game/verify-recording.js';
import {createRecorder} from '../game/core/replay.js';
import {createScoreSession,loadScores,rankingCategory,loadRulesMode,saveRulesMode} from '../game/persistence.js';
import {REWARD_CUES,rewardScore} from '../game/reward-audio.js';
import {createAudio,AUDIO_LIMITS} from '../game/audio.js';
import {audioDevice} from './audio-device.mjs';

function rig(){
  const s=createGame();s.phase='playing';s.campaign=createCampaign();
  return s;
}
const target=id=>({type:'target',id,points:300});
function eventTick(s,tick,...events){
  s.tick=tick;s.events=events;s.score+=events.reduce((n,e)=>n+(e.points??0),0);
  const before=s.score,prefix=events.length;advanceCampaign(s);
  assert.equal(s.score-before,s.events.slice(prefix).reduce((n,e)=>n+(e.points??0),0));
  return s.events.slice(prefix);
}
test('all four stages award once, advance in order and cycle; duplicates cannot farm progress',()=>{
  const s=rig();
  eventTick(s,1,target(0));assert.equal(s.campaign.deadline,2161);
  eventTick(s,10,target(0));assert.equal(s.campaign.chainCount,1);
  eventTick(s,20,target(1));const relay=eventTick(s,30,target(2));
  assert(relay.some(e=>e.type==='relay-complete'&&e.points===3000));
  assert.equal(s.campaign.stage,1);
  eventTick(s,40,{type:'wire-exit',eligible:true});eventTick(s,50,{type:'wire-exit',eligible:true});
  const circuit=eventTick(s,60,{type:'orbit',points:750});
  assert(circuit.some(e=>e.type==='circuit-complete'&&e.points===5000));
  assert.equal(s.campaign.stage,2);
  let stormHits=0;
  for(const [i,id] of [4,4,5,6,7].entries()){
    stormHits+=eventTick(s,70+i*10,target(id)).filter(e=>e.type==='storm-hit').length;
  }
  assert.equal(stormHits,4);assert.equal(s.campaign.stage,3);
  eventTick(s,130,{type:'orbit'});const finale=eventTick(s,140,{type:'wire-exit',eligible:true});
  assert(finale.some(e=>e.type==='finale-complete'&&e.points===15000));
  assert.deepEqual(s.campaign.completed,[1,1,1,1]);assert.equal(s.campaign.stage,0);
  assert.equal(s.campaign.cycles,1);assert.equal(s.campaign.chainCount,9);
  assert.equal(s.campaign.bonus,3000+5000+7500+15000+4*750+200*36);
  assert.equal(campaignStatus(s).objective,'Hit a numbered dimension to start');
});
test('chain and mission deadlines use inclusive simulation ticks; no duplicate extends a timer',()=>{
  const s=rig();eventTick(s,1,target(0));eventTick(s,200,target(0));
  assert.equal(s.campaign.chainUntil,721);assert.equal(s.campaign.deadline,2161);
  eventTick(s,721,target(1));assert.equal(s.campaign.chainCount,2);
  eventTick(s,2161,target(2));assert.equal(s.campaign.stage,1);
  eventTick(s,2200,{type:'orbit'});const expired=eventTick(s,5201,{type:'wire-exit',eligible:true});
  assert(expired.some(e=>e.type==='challenge-expired'));assert.equal(s.campaign.stage,1);
  assert.equal(s.campaign.progress,2);assert.equal(s.campaign.deadline,8201);
  eventTick(s,5202,{type:'tilt'},target(3));assert.equal(s.campaign.deadline,-1);
  assert.equal(s.campaign.chainCount,0);assert.equal(s.campaign.stage,1);
  assert.deepEqual(s.campaign.completed,[1,0,0,0]);
});
test('only an eligible Gosset Return can extend a chain or progress either return challenge',()=>{
  for(const stage of [1,3])for(const eligible of [false,undefined]){
    const s=rig();s.campaign.stage=stage;eventTick(s,1,{type:'orbit'});
    const before=structuredClone(s.campaign),score=s.score;
    assert.deepEqual(eventTick(s,2,{type:'wire-exit',eligible}),[]);
    assert.deepEqual(s.campaign,before);assert.equal(s.score,score);
    const awarded=eventTick(s,3,{type:'wire-exit',eligible:true});
    assert(awarded.some(e=>e.type===(stage===1?'circuit-complete':'finale-complete')));
  }
});
test('a production route disqualified by reversal cannot finish the seeded wizard finale',()=>{
  const receipt=JSON.parse(readFileSync(new URL('./fixtures/beyond-finale.json',import.meta.url)));
  const r=createMatchRecorder(receipt.seed,receipt.profile,receipt.playerCount);
  let index=0,mask=0;
  for(let tick=0;tick<3414;tick++){
    if(receipt.inputs[index]?.[0]===tick)mask=receipt.inputs[index++][1];
    r.step(mask);
  }
  assert.equal(r.state.campaign.stage,3);assert.equal(r.state.campaign.progress,1);
  routeExperimentStart(r.state,5.489);
  let exit;
  for(let tick=1;tick<=253;tick++){
    const before=structuredClone(r.state.campaign),score=r.state.score;
    r.step(tick===138?INPUT.NUDGE_LEFT:0);
    if(r.state.events.some(e=>e.type==='wire-exit')){
      exit=r.state.events.find(e=>e.type==='wire-exit');
      assert.deepEqual(r.state.campaign,before);assert.equal(r.state.score,score);
      assert(!r.state.events.some(e=>e.type==='shot-chain'||e.type==='finale-complete'));
    }
  }
  assert.deepEqual(exit,{type:'wire-exit',eligible:false});assert.equal(r.state.campaign.cycles,0);
});
test('drains and saves cancel transient objectives without deleting completed stages',()=>{
  for(const type of ['drain','save','over']){
    const s=rig();eventTick(s,1,target(0));eventTick(s,2,target(1));eventTick(s,3,target(2));
    eventTick(s,4,{type:'orbit'});const bonus=s.campaign.bonus;
    eventTick(s,5,{type}, {type:'wire-exit'});
    assert.equal(s.campaign.stage,1);assert.equal(s.campaign.progress,0);
    assert.equal(s.campaign.deadline,-1);assert.equal(s.campaign.bonus,bonus);
    assert.equal(s.campaign.chainCount,0);
  }
});
function forceDrain(s,save=false){
  s.phase='playing';s.inShooter=false;s.saveAvailable=save;s.saveTicks=save?100:0;
  Object.assign(s.ball,{x:170,y:480,vx:0,vy:1});
}
test('two-player handoff is driven only by a real drain and isolates all player state',()=>{
  const match=createMatch(7,'arcade',2),a=match.players[0],b=match.players[1];
  assert.notEqual(a.ball,b.ball);assert.notEqual(a.campaign,b.campaign);
  const fresh=JSON.stringify(b);
  forceDrain(a,true);const saved=stepMatch(match,0);
  assert(!saved.switched);assert.equal(match.active,0);assert.equal(a.ballNumber,1);
  assert.equal(JSON.stringify(b),fresh);
  forceDrain(a);const drain=stepMatch(match,INPUT.LEFT);
  assert(drain.switched);assert.equal(match.active,1);assert.equal(a.ballNumber,2);
  assert.equal(JSON.stringify(b),fresh);
  assert.equal(a.previousMask,0);assert(a.flippers.every(f=>f.lift===0&&f.omega===0));
  stepMatch(match,INPUT.PLUNGER);assert.equal(b.chargeTicks,0);assert.equal(b.previousMask,0);
  stepMatch(match,INPUT.PLUNGER);assert.equal(b.chargeTicks,1);
  assert.equal(a.chargeTicks,0);
});
test('recording normalizes every first incoming mask and replay rejects a non-neutral handoff',()=>{
  for(const profile of ['arcade','precision']){
    const r=createMatchRecorder(1,profile,2),handoffs=[];
    while(r.match.phase!=='over'&&r.match.tick<30000){
      const s=r.state,tick=r.match.tick;
      const mask=s.phase==='shooter'&&s.chargeTicks<26?INPUT.PLUNGER:0;
      const incoming=handoffs.at(-1)===tick;
      const result=r.step(mask);
      if(incoming){assert.equal(s.previousMask,0);assert.equal(s.chargeTicks,0);}
      if(result.switched){
        handoffs.push(r.match.tick);
        if(handoffs.length===1)assert.deepEqual(playMatchReplay(r.finish()),r.match,'Receipt at a pending handoff');
      }
    }
    assert.equal(r.match.phase,'over');assert.equal(handoffs.length,5);
    const receipt=r.finish();assert.deepEqual(playMatchReplay(receipt),r.match);
    for(const tick of handoffs){
      const bad=structuredClone(receipt);
      const index=bad.inputs.findIndex(p=>p[0]>=tick);
      if(bad.inputs[index]?.[0]===tick)bad.inputs[index][1]=INPUT.PLUNGER;
      else bad.inputs.splice(index,0,[tick,INPUT.PLUNGER]);
      // Keep the stream canonical after injecting the impossible first mask.
      bad.inputs=bad.inputs.filter((p,i,a)=>i===0?p[1]!==0:p[1]!==a[i-1][1]);
      assert.throws(()=>playMatchReplay(bad),/Non-neutral handoff input/);
    }
  }
});
function completedGame(profile,players){
  const r=createMatchRecorder(19,profile,players),turns=[0],drains=Array(players).fill(0),saves=Array(players).fill(0);
  let lastBallTick=0;
  while(r.match.phase!=='over'&&r.match.tick<30000){
    const s=r.state,active=r.match.active;
    const mask=s.phase==='shooter'?(s.chargeTicks<26?INPUT.PLUNGER:0):
      (s.tick-lastBallTick<1000?Math.floor(s.tick/17)%4:0);
    const other=players===2?JSON.stringify(r.match.players[1-active]):null;
    const before=s.score,result=r.step(mask);
    assert.equal(s.score-before,s.events.reduce((sum,e)=>sum+(e.points??0),0));
    if(players===2)assert.equal(JSON.stringify(r.match.players[1-active]),other);
    if(s.events.some(e=>e.type==='drain')){drains[active]++;lastBallTick=s.tick;}
    if(s.events.some(e=>e.type==='save')){saves[active]++;lastBallTick=s.tick;assert(!result.switched);}
    if(result.switched){turns.push(r.match.active);lastBallTick=r.state.tick;}
  }
  assert.equal(r.match.phase,'over');assert.deepEqual(drains,Array(players).fill(3));
  assert(saves.every(n=>n<=1));assert.deepEqual(turns,players===2?[0,1,0,1,0,1]:[0]);
  return r;
}
test('complete solo and duel receipts reconstruct both profiles, including per-player scores and turn order',()=>{
  for(const profile of ['arcade','precision'])for(const players of [1,2]){
    const r=completedGame(profile,players),receipt=r.finish();
    assert.equal(receipt.tableRevision,profile==='arcade'?6:5);
    assert.deepEqual(playMatchReplay(JSON.parse(JSON.stringify(receipt))),r.match);
    const result=verifyRecording(receipt);
    assert.deepEqual(result.scores,matchScores(r.match));
    assert.equal(result.phase,'over');
    for(const bad of [{...receipt,tableRevision:4},{...receipt,profile:profile==='arcade'?'precision':'arcade'},
      {...receipt,simulation:{...receipt.simulation,rulesVersion:'other'}},
      {...receipt,simulation:{...receipt.simulation,rulesVersion:'beyond-high-score-1'}},
      {...receipt,finalScore:receipt.finalScore+1},{...receipt,finalDigest:'00000000'},
      {...receipt,finalScores:receipt.finalScores.map(n=>n+1)}])assert.throws(()=>playMatchReplay(bad));
  }
  for(const p of ['precision','arcade']){
    const r=createRecorder(1,p);for(let i=0;i<300;i++)r.step(i<26?4:0);
    assert.equal(verifyRecording(r.finish()).digest,r.finish().finalDigest);
  }
});
test('classic, Beyond solo and duel rankings never share a persistence category',()=>{
  const map=new Map(),store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const s=createScoreSession(store,null);
  assert.equal(loadRulesMode(store),'beyond');
  saveRulesMode('duel',store);assert.equal(loadRulesMode(store),'duel');
  const modes=['classic','beyond','duel'],profiles=['precision','arcade'];
  let n=100;
  for(const mode of modes)for(const profile of profiles)s.record(rankingCategory(mode,profile),n++);
  n=100;
  for(const mode of modes)for(const profile of profiles)assert.deepEqual(loadScores(store,rankingCategory(mode,profile)),[n++]);
  assert.throws(()=>rankingCategory('bad','arcade'));
});
test('eleven new original stereo reward phrases are bounded, repeatable and split-render identical',()=>{
  assert.equal(REWARD_CUES.length,11);
  for(const id of REWARD_CUES){
    const a=rewardScore(id),b=rewardScore(id),pcm=a.renderAll();
    assert.equal(a.sampleRate,48000);assert(a.frames<=48000);
    assert(pcm.some((n,i)=>i%2===0&&n!==0));assert(pcm.some((n,i)=>i%2===1&&n!==0));
    assert.deepEqual(a.renderRange(123,64),pcm.slice(246,374));
    assert.deepEqual(b.renderAll(),pcm);
  }
  assert.throws(()=>rewardScore('unknown'));
});
test('reward playback obeys the existing voice cap, independent mute and teardown',async()=>{
  const d=audioDevice(),a=createAudio({AudioContext:d.Context});
  a.setEffectsStyle('arcade');a.setMusic(false);a.activate();await a.prepare();
  const s=rig();s.tick=1;
  s.events=Array.from({length:32},(_,i)=>({type:REWARD_CUES[i%REWARD_CUES.length]}));
  a.update(s);assert(a.transport().voices<=AUDIO_LIMITS.effects);
  assert(a.transport().cueCounts['finale-complete']>0);
  a.setEffects(false);assert.equal(d.live.size,0);
  a.dispose();assert.equal(d.live.size,0);
});
test('handoffs preserve bonus and drain tails without game-over music, then re-anchor incoming audio',async()=>{
  for(const phase of ['shooter','over']){
    const d=audioDevice(),a=createAudio({AudioContext:d.Context});
    a.activate();await a.prepare();
    const s=rig();s.tick=1535;s.phase=phase;
    s.events=[{type:'bonus',points:1400},{type:'drain',id:phase==='over'?3:1},
      ...(phase==='over'?[{type:'over'}]:[])];
    a.update(s,{handoff:true});a.handoff();
    const audio=a.transport();
    assert.equal(audio.cueCounts.score,1);assert.equal(audio.cueCounts.drain,1);
    assert.equal(audio.musicSources,0);assert.equal(audio.voices,2);assert.equal(d.live.size,2);
    d.advance(.02);assert.equal(d.live.size,2,'Drain and bonus were stopped during handoff');
    a.activate();const incoming=rig();incoming.tick=1;
    a.update(incoming);assert.equal(a.transport().late,0);
    assert.equal(a.transport().cueCounts.start,1);assert(a.transport().musicSources>0);
    a.dispose();assert.equal(d.live.size,0);
  }
});
