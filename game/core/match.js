// SPDX-License-Identifier: Apache-2.0
// A match is one or two independent original physical machines, stepped in
// turn by a single recorded input stream. Presentation delays are not ticks.
import {TABLE,HZ,createGame,stepGame} from './game.js';
import {SUBSTEPS,MAX_IMPACTS,PHYSICS_VERSION,ARCADE_PHYSICS_VERSION,flipperMechanics} from './physics.js';
import {stateDigest} from './replay.js';
import {RULES_VERSION,createCampaign,advanceCampaign} from './campaign.js';
export const MATCH_VERSION='0.4.0';
export const MAX_MATCH_TICKS=HZ*3600;
const MAX_SEED=0xffffffff;
function identity(profile){
  flipperMechanics(profile);
  return {revision:profile==='arcade'?6:5,physicsVersion:profile==='arcade'?ARCADE_PHYSICS_VERSION:PHYSICS_VERSION};
}
function configuration(profile) {
  return {physicsVersion:identity(profile).physicsVersion,rulesVersion:RULES_VERSION,hz:HZ,
    substeps:SUBSTEPS,maxImpacts:MAX_IMPACTS,railSolver:'swept-capsule-v1'};
}
export function createMatch(seed=1,profile='arcade',playerCount=1,tableId=TABLE.id){
  identity(profile);
  if(!Number.isInteger(seed)||seed<0||seed>MAX_SEED||![1,2].includes(playerCount))throw RangeError('Invalid match setup');
  return {seed,profile,active:0,tick:0,phase:'active',
    players:Array.from({length:playerCount},()=>({...createGame(seed,tableId),campaign:createCampaign()}))};
}
function neutralize(s){
  s.previousMask=0;
  for(const f of s.flippers){
    f.lift=0;f.omega=0;f.angle=f.rest;
    f.tx=f.x+f.length*Math.cos(f.rest);f.ty=f.y+f.length*Math.sin(f.rest);
  }
}
function effectiveMask(match,mask){
  if(!Number.isInteger(mask)||mask<0||mask>63)throw RangeError('Invalid input mask');
  return match.neutralNext?0:mask;
}
export function stepMatch(match,mask=0) {
  mask=effectiveMask(match,mask);
  if(match.phase==='over')return {state:match.players[match.active],switched:false,ended:true};
  delete match.neutralNext;
  const player=match.active,s=match.players[player];
  stepGame(s,mask,match.profile);
  advanceCampaign(s);
  match.tick++;
  if(match.players.every(p=>p.phase==='over')){
    match.phase='over';return {state:s,switched:false,ended:true};
  }
  // Saved balls belong to the same player. Only a real drain passes control.
  // All players receive three balls. Same seed, independent score/ball state.
  if(match.players.length===2&&s.events.some(e=>e.type==='drain')){
    neutralize(s);
    const other=1-player;
    if(match.players[other].phase!=='over'){
      match.active=other;match.neutralNext=true;
    }
  }
  return {state:s,switched:match.active!==player,ended:false};
}
export function matchScores(match){return match.players.map(s=>s.score);}
export function createMatchRecorder(seed=1,profile='arcade',playerCount=1){
  const match=createMatch(seed,profile,playerCount),inputs=[];
  const id=identity(profile);let lastMask=0;
  return {
    match,get state(){return match.players[match.active];},
    step(mask=0){
      if(match.phase==='over')return {state:match.players[match.active],switched:false,ended:true};
      mask=effectiveMask(match,mask);
      const tick=match.tick,result=stepMatch(match,mask);
      if(mask!==lastMask&&tick<MAX_MATCH_TICKS)inputs.push([tick,mask]);
      lastMask=mask;
      return result;
    },
    finish(){
      if(match.tick>MAX_MATCH_TICKS)throw Error('Replay exceeds one hour');
      const finalScores=matchScores(match);
      return {schemaVersion:3,gameVersion:MATCH_VERSION,tableId:TABLE.id,tableRevision:id.revision,
        profile,playerCount,simulation:configuration(profile),seed,inputs:inputs.map(p=>p.slice()),
        ticks:match.tick,finalScores,finalScore:Math.max(...finalScores),finalDigest:stateDigest(match)};
    }
  };
}
export function validateMatchReplay(r){
  if(r?.schemaVersion!==3||r.gameVersion!==MATCH_VERSION||!['arcade','precision'].includes(r.profile)||
    ![1,2].includes(r.playerCount)||r.tableId!==TABLE.id||
    r.tableRevision!==identity(r.profile).revision||!Number.isInteger(r.seed)||r.seed<0||r.seed>MAX_SEED||
    !Number.isSafeInteger(r.ticks)||r.ticks<0||r.ticks>MAX_MATCH_TICKS||
    !Array.isArray(r.finalScores)||r.finalScores.length!==r.playerCount||
    !Array.from(r.finalScores).every(n=>Number.isSafeInteger(n)&&n>=0)||
    r.finalScore!==Math.max(...r.finalScores)||typeof r.finalDigest!=='string'||!/^[0-9a-f]{8}$/.test(r.finalDigest)||
    !Array.isArray(r.inputs)||r.inputs.length>r.ticks)throw Error('Invalid match replay header');
  const expected=configuration(r.profile);
  if(!r.simulation||Object.keys(r.simulation).length!==Object.keys(expected).length||
    Object.entries(expected).some(([key,value])=>r.simulation[key]!==value))throw Error('Invalid match simulation identity');
  let previous=-1,mask=0;
  for(const p of r.inputs){
    if(!Array.isArray(p)||p.length!==2||!Number.isInteger(p[0])||p[0]<=previous||p[0]>=r.ticks||
      !Number.isInteger(p[1])||p[1]<0||p[1]>63||p[1]===mask)throw Error('Invalid match replay inputs');
    [previous,mask]=p;
  }
  return r;
}
export function playMatchReplay(raw){
  const r=validateMatchReplay(raw),match=createMatch(r.seed,r.profile,r.playerCount);
  let index=0,mask=0;
  for(let tick=0;tick<r.ticks;tick++){
    if(match.phase==='over')throw Error('Match replay extends past game over');
    if(index<r.inputs.length&&r.inputs[index][0]===tick)mask=r.inputs[index++][1];
    if(match.neutralNext&&mask!==0)throw Error('Non-neutral handoff input');
    stepMatch(match,mask);
  }
  const scores=matchScores(match);
  if(scores.some((n,i)=>n!==r.finalScores[i])||stateDigest(match)!==r.finalDigest)throw Error('Match replay diverged');
  return match;
}
