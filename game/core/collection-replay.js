// SPDX-License-Identifier: Apache-2.0
import {TABLE,HZ,createGame,stepGame} from './game.js';
import {getTable} from './tables.js';
import {createMatch,stepMatch,matchScores} from './match.js';
import {createMultiGame,stepMulti,MULTI_RULES} from './multiball.js';
import {stateDigest} from './replay.js';
import {SUBSTEPS,MAX_IMPACTS,flipperMechanics,BALL_RESTITUTION} from './physics.js';
import {RULES_VERSION} from './campaign.js';
export const COLLECTION_VERSION='0.7.0';
export const COLLECTION_MODES=Object.freeze(['classic','beyond','duel','multiball']);
export const MAX_COLLECTION_TICKS=HZ*3600;
export function tableDigest(table){
 const {machine,...physical}=table;
 return stateDigest({...physical,bumperKick:machine?.bumperKick??2.2,mission:machine?.mission??null});
}
function identity(tableId,profile,mode){
 const table=getTable(tableId);
 if(table===TABLE||!COLLECTION_MODES.includes(mode)||!['arcade','precision'].includes(profile))throw RangeError('Invalid collection identity');
 flipperMechanics(profile,table);
 return {table,simulation:{physicsVersion:'collection-mechanics-1',rulesVersion:mode==='classic'?'collection-classic-1':mode==='multiball'?MULTI_RULES:RULES_VERSION,
  missionVersion:'machine-objectives-1',hz:HZ,substeps:SUBSTEPS,maxImpacts:MAX_IMPACTS,railSolver:'swept-capsule-v1',
  ...(mode==='multiball'?{ballSolver:'equal-mass-ground-substep-1',ballRestitution:BALL_RESTITUTION}:{})}};
}
export function createCollectionRecorder(tableId,seed=1,profile='arcade',mode='classic'){
 const {table,simulation}=identity(tableId,profile,mode);
 const match=mode==='beyond'||mode==='duel'?createMatch(seed,profile,mode==='duel'?2:1,tableId):null;
 const state=match?null:mode==='multiball'?createMultiGame(seed,profile,tableId):createGame(seed,tableId);
 const inputs=[];let last=0;const model=match??state;
 return {match:match??undefined,get state(){return match?match.players[match.active]:state;},
  step(mask=0){
   if(!Number.isInteger(mask)||mask<0||mask>63)throw RangeError('Invalid input mask');
   if(model.phase==='over')return;
   if(match?.neutralNext)mask=0;
   const tick=model.tick;let result;
   if(match)result=stepMatch(match,mask);else if(mode==='multiball')stepMulti(state,mask);else stepGame(state,mask,profile);
   if(mask!==last&&tick<MAX_COLLECTION_TICKS)inputs.push([tick,mask]);last=mask;return result;
  },
  finish(){
   if(model.tick>MAX_COLLECTION_TICKS)throw Error('Replay exceeds one hour');
   const finalScores=match?matchScores(match):[state.score];
   return {schemaVersion:5,gameVersion:COLLECTION_VERSION,tableId,tableRevision:table.revision,tableDigest:tableDigest(table),mode,profile,
    playerCount:finalScores.length,simulation:{...simulation},seed,inputs:inputs.map(p=>p.slice()),ticks:model.tick,finalScores,
    finalScore:Math.max(...finalScores),finalDigest:stateDigest(model)};
  }};
}
export function validateCollectionReplay(r){
 if(!r||r.schemaVersion!==5||r.gameVersion!==COLLECTION_VERSION||typeof r.tableId!=='string'||
  !['arcade','precision'].includes(r.profile)||!COLLECTION_MODES.includes(r.mode))throw Error('Invalid collection replay header');
 const {table,simulation}=identity(r.tableId,r.profile,r.mode),players=r.mode==='duel'?2:1;
 if(r.tableRevision!==table.revision||r.tableDigest!==tableDigest(table)||r.playerCount!==players||
  !Number.isInteger(r.seed)||r.seed<0||r.seed>0xffffffff||!Number.isSafeInteger(r.ticks)||r.ticks<0||r.ticks>MAX_COLLECTION_TICKS||
  !Array.isArray(r.finalScores)||r.finalScores.length!==players||!Array.from(r.finalScores).every(n=>Number.isSafeInteger(n)&&n>=0)||
  r.finalScore!==Math.max(...r.finalScores)||typeof r.finalDigest!=='string'||!/^[0-9a-f]{8}$/.test(r.finalDigest)||
  !Array.isArray(r.inputs)||r.inputs.length>r.ticks||!r.simulation||Object.keys(r.simulation).length!==Object.keys(simulation).length||
  Object.entries(simulation).some(([k,v])=>!Object.hasOwn(r.simulation,k)||r.simulation[k]!==v))throw Error('Invalid collection replay identity');
 let previous=-1,mask=0;
 for(const p of r.inputs){
  if(!Array.isArray(p)||p.length!==2||!Number.isInteger(p[0])||p[0]<=previous||p[0]>=r.ticks||
   !Number.isInteger(p[1])||p[1]<0||p[1]>63||p[1]===mask)throw Error('Invalid collection replay inputs');
  [previous,mask]=p;
 }
 return r;
}
export function playCollectionReplay(raw){
 const r=validateCollectionReplay(raw),rec=createCollectionRecorder(r.tableId,r.seed,r.profile,r.mode),model=rec.match??rec.state;
 let i=0,mask=0;
 for(let tick=0;tick<r.ticks;tick++){
  if(model.phase==='over')throw Error('Collection replay extends past game over');
  if(i<r.inputs.length&&r.inputs[i][0]===tick)mask=r.inputs[i++][1];
  if(rec.match?.neutralNext&&mask!==0)throw Error('Non-neutral collection handoff');
  rec.step(mask);
 }
 const scores=rec.match?matchScores(rec.match):[rec.state.score];
 if(scores.some((n,j)=>n!==r.finalScores[j])||stateDigest(model)!==r.finalDigest)throw Error('Collection replay diverged');
 return model;
}
