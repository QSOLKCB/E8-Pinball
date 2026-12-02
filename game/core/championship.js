// SPDX-License-Identifier: Apache-2.0
// A championship is an ordered collection of verified, completed solo games.
// No score or progression field from imported JSON is trusted.
import {TABLE_IDS} from './tables.js';
import {verifyRecording} from '../verify-recording.js';
export const CHAMPIONSHIP_ID='eight-machines-tour-1';
export const CHAMPIONSHIP_KEY='qsol.e8-pinball.championship.v1';
export const MAX_TOUR_BYTES=4*1024*1024;
export const TOUR_SEED=1;
export const ROUND_TARGETS=Object.freeze([100000,100000,100000,100000,100000,100000,100000,100000]);
const size=s=>new TextEncoder().encode(s).length;
function parse(text){
 if(typeof text!=='string'||text.length>MAX_TOUR_BYTES||size(text)>MAX_TOUR_BYTES)throw Error('Championship exceeds size limit');
 return JSON.parse(text);
}
export function newChampionship(profile='arcade'){
 if(!['arcade','precision'].includes(profile))throw Error('Invalid championship profile');
 return JSON.stringify({schemaVersion:1,kind:CHAMPIONSHIP_ID,profile,rounds:[]});
}
function inspectRound(receipt,profile,index){
 const tableId=TABLE_IDS[index];
 if(!receipt||receipt.tableId!==tableId||receipt.profile!==profile||receipt.seed!==TOUR_SEED||receipt.playerCount!==1||
   (index===0?(receipt.gameVersion!=='0.4.0'||receipt.schemaVersion!==3):(receipt.gameVersion!=='0.7.0'||receipt.schemaVersion!==5||receipt.mode!=='beyond')))throw Error('Wrong championship round, profile, seed or rules');
 const result=verifyRecording(receipt);
 if(result.phase!=='over'||result.players!==1)throw Error('Championship requires a completed solo game');
 const score=result.score,target=ROUND_TARGETS[index];
 return {tableId,score,ticks:result.ticks,digest:result.digest,
  points:Math.min(1000,Math.floor(score/(target/1000))),medal:score>=target?'Gold':score>=target/2?'Silver':score>=target/4?'Bronze':'Finisher'};
}
function inspect(raw){
 if(!raw||raw.schemaVersion!==1||raw.kind!==CHAMPIONSHIP_ID||!['arcade','precision'].includes(raw.profile)||
   !Array.isArray(raw.rounds)||raw.rounds.length>TABLE_IDS.length)throw Error('Invalid championship header');
 const rounds=raw.rounds.map((r,i)=>inspectRound(r,raw.profile,i));
 const points=rounds.reduce((sum,r)=>sum+r.points,0),score=rounds.reduce((sum,r)=>sum+r.score,0);
 if(!Number.isSafeInteger(score))throw Error('Championship score overflow');
 return {profile:raw.profile,rounds,points,score,complete:rounds.length===TABLE_IDS.length,nextTable:TABLE_IDS[rounds.length]??null};
}
export function verifyChampionship(text){return inspect(parse(text));}
export function appendChampionship(text,receiptJSON){
 const raw=parse(text);inspect(raw);
 if(raw.rounds.length===TABLE_IDS.length)throw Error('Championship already complete');
 const receipt=parse(receiptJSON);inspectRound(receipt,raw.profile,raw.rounds.length);
 raw.rounds.push(receipt);
 const next=JSON.stringify(raw);if(size(next)>MAX_TOUR_BYTES)throw Error('Championship exceeds size limit');
 return next;
}
export function loadChampionship(storage){
 try{
  const value=(storage??globalThis.localStorage).getItem(CHAMPIONSHIP_KEY);
  return value===null?{text:null,error:null}:{text:value,error:null};
 }catch{return {text:null,error:'Storage unavailable · session only'};}
}
export function saveChampionship(text,storage){
 // Only the UI's verified document is saved; never silently clear a bad file.
 if(typeof text!=='string'||text.length>MAX_TOUR_BYTES||size(text)>MAX_TOUR_BYTES)throw Error('Invalid championship storage payload');
 try{(storage??globalThis.localStorage).setItem(CHAMPIONSHIP_KEY,text);return true;}catch{return false;}
}
