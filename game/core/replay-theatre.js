// SPDX-License-Identifier: Apache-2.0
// Read-only replay transport. Checkpoints preserve object aliasing and -0;
// they never pass through JSON or modify the released simulation kernels.
import * as legacy from '../legacy/v010/replay.js';
import {TABLE as LEGACY_TABLE,createGame as legacyGame,stepGame as legacyStep} from '../legacy/v010/game.js';
import {createGame,stepGame,HZ,TABLE} from './game.js';
import {validateReplay,stateDigest} from './replay.js';
import {createMatch,stepMatch,validateMatchReplay} from './match.js';
import {createMultiGame,stepMulti,validateMultiReplay} from './multiball.js';
import {validateCollectionReplay} from './collection-replay.js';
import {getTable} from './tables.js';

export const CHECKPOINT_TICKS=600;
export const TRAIL_TICKS=120;
export const MAX_REPLAY_BYTES=8*1024*1024;
export const REPLAY_HZ=HZ;
function copy(value,seen=new Map()){
 if(value===null||typeof value!=='object')return value;
 if(seen.has(value))return seen.get(value);
 const out=Array.isArray(value)?[]:{};seen.set(value,out);
 for(const key of Object.keys(value))Object.defineProperty(out,key,{value:copy(value[key],seen),enumerable:true,writable:true,configurable:true});
 return out;
}
// JSON is the public boundary. No caller-owned objects survive validation.
export function readReplayJSON(text){
 if(typeof text!=='string'||text.length>MAX_REPLAY_BYTES||new TextEncoder().encode(text).length>MAX_REPLAY_BYTES)throw Error('Replay exceeds size limit');
 return JSON.parse(text);
}
function setup(r){
 switch(r.gameVersion){
  case '0.1.0':
   legacy.validateReplay(r);return {model:legacyGame(r.seed),step:legacyStep,table:LEGACY_TABLE,profile:'precision',mode:'classic'};
  case '0.2.0':case '0.3.0':case '0.3.1':{
   validateReplay(r);const profile=r.gameVersion==='0.3.1'?'arcade':'precision';
   return {model:createGame(r.seed),step:(s,m)=>stepGame(s,m,profile),table:TABLE,profile,mode:'classic'};
  }
  case '0.4.0':
   validateMatchReplay(r);return {model:createMatch(r.seed,r.profile,r.playerCount),step:stepMatch,table:TABLE,profile:r.profile,mode:r.playerCount===2?'duel':'beyond'};
  case '0.5.0':
   validateMultiReplay(r);return {model:createMultiGame(r.seed,r.profile),step:stepMulti,table:TABLE,profile:r.profile,mode:'multiball'};
  case '0.7.0':{
   validateCollectionReplay(r);const table=getTable(r.tableId);
   if(r.mode==='duel'||r.mode==='beyond')return {model:createMatch(r.seed,r.profile,r.playerCount,r.tableId),step:stepMatch,table,profile:r.profile,mode:r.mode};
   if(r.mode==='multiball')return {model:createMultiGame(r.seed,r.profile,r.tableId),step:stepMulti,table,profile:r.profile,mode:r.mode};
   return {model:createGame(r.seed,r.tableId),step:(s,m)=>stepGame(s,m,r.profile),table,profile:r.profile,mode:r.mode};
  }
  default:throw Error('Unsupported replay producer');
 }
}
function active(model){return model.players?model.players[model.active]:model;}
function points(model){
 const s=active(model),player=model.active??0;
 if(s.phase==='over')return [];
 const balls=s.multi?s.multi.slots.filter(q=>q.status==='live').map(q=>[q.id,q.ball]):s.phase==='playing'?[[s.ballNumber,s.ball]]:[];
 return balls.map(([id,b])=>({id:player+':'+id,player,x:b.x,y:b.y,z:b.z??0,layer:b.layer??'field',vx:b.vx,vy:b.vy}));
}
function finishCheck(r,model){
 const scores=model.players?model.players.map(p=>p.score):[model.score];
 if(model.tick!==r.ticks||Math.max(...scores)!==r.finalScore||
   (r.finalScores&&scores.some((n,i)=>n!==r.finalScores[i]))||stateDigest(model)!==r.finalDigest)throw Error('Replay diverged');
}
function advance(cursor,r,step){
 if(cursor.model.phase==='over')throw Error('Replay extends past game over');
 if(cursor.index<r.inputs.length&&r.inputs[cursor.index][0]===cursor.model.tick)cursor.mask=r.inputs[cursor.index++][1];
 if(cursor.model.neutralNext&&cursor.mask!==0)throw Error('Non-neutral replay handoff');
 step(cursor.model,cursor.mask);
}
// Incremental verification: callers may yield between bounded batches. No
// frames can be inspected until the entire receipt verifies.
export function createReplayTheatre(json){
 const r=readReplayJSON(json),engine=setup(r);
 let build={model:engine.model,index:0,mask:0},cursor=null;
 const checkpoints=[copy(build)];
 let verified=false,failed=false;
 function verifyBatch(budget=600){
  if(!Number.isInteger(budget)||budget<1||budget>2400)throw RangeError('Invalid replay batch');
  if(failed)throw Error('Replay verification failed');
  if(!verified){
   try{
    for(let i=0;i<budget&&build.model.tick<r.ticks;i++){
     advance(build,r,engine.step);
     if(build.model.tick%CHECKPOINT_TICKS===0)checkpoints.push(copy(build));
    }
    if(build.model.tick===r.ticks){
     finishCheck(r,build.model);verified=true;cursor=copy(checkpoints[0]);
    }
   }catch(e){failed=true;throw e;}
  }
  return {verified,tick:build.model.tick,ticks:r.ticks,checkpoints:checkpoints.length};
 }
 function requireReady(){if(!verified)throw Error('Replay is not verified');}
 function seek(tick){
  requireReady();
  if(!Number.isInteger(tick)||tick<0||tick>r.ticks)throw RangeError('Invalid replay tick');
  if(tick<cursor.model.tick||tick-cursor.model.tick>CHECKPOINT_TICKS)cursor=copy(checkpoints[Math.floor(tick/CHECKPOINT_TICKS)]);
  while(cursor.model.tick<tick)advance(cursor,r,engine.step);
  return reading();
 }
 function reading(){
  requireReady();const s=active(cursor.model);
  return {tick:cursor.model.tick,ticks:r.ticks,player:cursor.model.active??0,players:cursor.model.players?.length??1,
   scores:cursor.model.players?cursor.model.players.map(p=>p.score):[s.score],phase:cursor.model.phase,mask:cursor.mask,
   state:copy(s),balls:points(cursor.model),digest:stateDigest(cursor.model)};
 }
 function trajectory(){
  requireReady();const end=cursor.model.tick,start=Math.max(0,end-TRAIL_TICKS);
  const local=copy(checkpoints[Math.floor(start/CHECKPOINT_TICKS)]),frames=[];
  while(local.model.tick<start)advance(local,r,engine.step);
  for(;;){
   frames.push({tick:local.model.tick,balls:points(local.model)});
   if(local.model.tick===end)break;
   advance(local,r,engine.step);
  }
  return frames;
 }
 return {verifyBatch,seek,reading,trajectory,info:()=>({table:engine.table,legacy:r.schemaVersion===1,profile:engine.profile,mode:engine.mode,
  ticks:r.ticks,score:r.finalScore,digest:r.finalDigest,version:r.gameVersion})};
}
