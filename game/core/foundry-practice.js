// SPDX-License-Identifier: Apache-2.0
import {createPracticeGame,stepGame,HZ} from './game.js';
import {compileProject} from './table-project.js';
import {stateDigest} from './replay.js';
export const PRACTICE_KIND='e8-foundry-practice';
export const PRACTICE_MAX_TICKS=HZ*600;
export const PRACTICE_MAX_BYTES=2*1024*1024;
export function createPracticeRecorder(projectJSON,profile='arcade',seed=1){
 if(!['arcade','precision'].includes(profile))throw Error('Invalid practice profile');
 const compiled=compileProject(projectJSON),state=createPracticeGame(seed,compiled.table),inputs=[];
 let last=0;
 return {state,table:compiled.table,projectDigest:compiled.digest,
  step(mask=0){
   if(!Number.isInteger(mask)||mask<0||mask>63)throw Error('Invalid practice mask');
   if(state.phase==='over'||state.tick>=PRACTICE_MAX_TICKS)return false;
   const tick=state.tick;stepGame(state,mask,profile);
   if(mask!==last)inputs.push([tick,mask]);last=mask;return true;
  },
  finish(){return {kind:PRACTICE_KIND,schemaVersion:1,mechanics:'foundry-practice-1',project:JSON.parse(compiled.canonical),
   projectDigest:compiled.digest,profile,seed,ticks:state.tick,inputs:inputs.map(p=>p.slice()),finalScore:state.score,
   finalDigest:stateDigest(state),phase:state.phase};}
 };
}
export function verifyPractice(text){
 if(typeof text!=='string'||text.length>PRACTICE_MAX_BYTES||new TextEncoder().encode(text).length>PRACTICE_MAX_BYTES)throw Error('Practice receipt exceeds size limit');
 const r=JSON.parse(text);
 if(!r||r.kind!==PRACTICE_KIND||r.schemaVersion!==1||r.mechanics!=='foundry-practice-1'||!Number.isSafeInteger(r.ticks)||r.ticks<0||r.ticks>PRACTICE_MAX_TICKS||
  !['arcade','precision'].includes(r.profile)||!Number.isInteger(r.seed)||r.seed<0||r.seed>0xffffffff||!Number.isSafeInteger(r.finalScore)||r.finalScore<0||!/^[0-9a-f]{8}$/.test(r.finalDigest)||
  !Array.isArray(r.inputs)||r.inputs.length>r.ticks)throw Error('Invalid practice receipt');
 const recorder=createPracticeRecorder(JSON.stringify(r.project),r.profile,r.seed);
 if(recorder.projectDigest!==r.projectDigest)throw Error('Project identity mismatch');
 let previous=-1,last=0;
 for(const pair of r.inputs){
  if(!Array.isArray(pair)||pair.length!==2||!Number.isInteger(pair[0])||pair[0]<=previous||pair[0]>=r.ticks||
   !Number.isInteger(pair[1])||pair[1]<0||pair[1]>63||pair[1]===last)throw Error('Invalid practice inputs');
  [previous,last]=pair;
 }
 let index=0,mask=0;
 for(let tick=0;tick<r.ticks;tick++){
  if(index<r.inputs.length&&r.inputs[index][0]===tick)mask=r.inputs[index++][1];
  if(!recorder.step(mask))throw Error('Practice extends past game over');
 }
 const actual=recorder.finish();
 if(actual.finalScore!==r.finalScore||actual.finalDigest!==r.finalDigest||actual.phase!==r.phase)throw Error('Practice diverged');
 return {projectDigest:actual.projectDigest,ticks:actual.ticks,score:actual.finalScore,digest:actual.finalDigest,phase:actual.phase};
}
