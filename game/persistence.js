// SPDX-License-Identifier: Apache-2.0
import {TABLE_IDS} from './core/tables.js';
const KEY = 'qsol.e8-pinball.scores.v1';
const PROFILE_KEY = 'qsol.e8-pinball.flippers.v1';
function scoreKey(profile) {
  if(profile==='precision') return KEY;
  if(profile==='arcade') return KEY+'.arcade';
  if(['beyond-arcade','beyond-precision','duel-arcade','duel-precision','multiball-arcade','multiball-precision'].includes(profile))return KEY+'.'+profile;
  const parts=typeof profile==='string'?profile.split('/'):[];
  if(parts.length===3&&TABLE_IDS.slice(1).includes(parts[0])&&GAME_MODES.includes(parts[1])&&['arcade','precision'].includes(parts[2]))return KEY+'.layout2.'+parts.join('.');
  throw RangeError('Unknown ranking category');
}
export function loadFlipperProfile(storage) {
  try {return (storage ?? window.localStorage).getItem(PROFILE_KEY)==='precision'?'precision':'arcade';}
  catch {return 'arcade';}
}
export function saveFlipperProfile(profile,storage) {
  if(!['arcade','precision'].includes(profile))throw RangeError('Unknown flipper profile');
  try {(storage ?? window.localStorage).setItem(PROFILE_KEY,profile);} catch { /* Session only. */ }
}
const valid = n => Number.isSafeInteger(n) && n >= 0;

export function loadScores(storage,profile='precision') {
  const key=scoreKey(profile);
  try {
    const raw = (storage ?? window.localStorage).getItem(key);
    if (!raw || raw.length > 512) return [];
    const scores = JSON.parse(raw);
    if (!Array.isArray(scores) || scores.length > 5 || !scores.every(valid)) return [];
    return scores.sort((a, b) => b - a);
  } catch {
    return [];
  }
}

export function addScore(scores, score, storage,profile='precision') {
  const key=scoreKey(profile);
  if (!valid(score)) return scores;
  // The session list can include scores from a failed write. Merge overlapping
  // rankings without doubling entries that are already present on disk.
  const disk = loadScores(storage,profile);
  const pending = scores.slice();
  for (const n of disk) {
    const match = pending.indexOf(n);
    if (match >= 0) pending.splice(match,1);
  }
  const next = [...disk, ...pending, score].sort((a, b) => b - a).slice(0, 5);
  try {
    (storage ?? window.localStorage).setItem(key, JSON.stringify(next));
  } catch { /* The cabinet still has the current session's scores. */ }
  return next;
}

// Merge by maximum multiplicity: disk and saved session rankings can overlap.
function mergeRankings(disk,saved) {
  const pending=saved.slice();
  for(const score of disk) {
    const i=pending.indexOf(score);
    if(i>=0)pending.splice(i,1);
  }
  return rank([...disk,...pending]);
}
const rank=values=>values.sort((a,b)=>b-a).slice(0,5);

// Each finished game has one pending entry, including equal scores from separate
// games. Serialize the read/merge/write across same-origin cabinets where Web
// Locks are available. The fallback is best-effort localStorage; failed writes
// remain visible and can be retried on a later game.
export function createScoreSession(storage,locks=globalThis.navigator?.locks) {
  const profiles=new Map();
  function entry(profile) {
    scoreKey(profile);
    if(!profiles.has(profile)) profiles.set(profile,{saved:[],pending:[]});
    return profiles.get(profile);
  }
  function refresh(profile,e) {
    e.saved=mergeRankings(loadScores(storage,profile),e.saved);
    return rank([...e.saved,...e.pending]);
  }
  function get(profile) {return refresh(profile,entry(profile));}
  function record(profile,score) {
    const e=entry(profile);
    if(!valid(score))return get(profile);
    e.pending=rank([...e.pending,score]);
    const result=get(profile);
    const persist=()=>{
      if(!e.pending.length)return;
      const next=refresh(profile,e);
      try {
        (storage ?? window.localStorage).setItem(scoreKey(profile),JSON.stringify(next));
        e.saved=next;e.pending=[];
      } catch { /* Pending scores stay in the session. */ }
    };
    if(typeof locks?.request==='function') {
      try {void Promise.resolve(locks.request(scoreKey(profile),persist)).catch(persist);}
      catch {persist();}
    } else persist();
    return result;
  }
  return {get,record};
}

// Game rules are independent of the mechanical profile and listening settings.
const RULES_KEY='qsol.e8-pinball.rules.v1';
export const GAME_MODES=Object.freeze(['beyond','duel','classic','multiball']);
export function loadRulesMode(storage){
  try{
    const value=(storage??window.localStorage).getItem(RULES_KEY);
    return GAME_MODES.includes(value)?value:'beyond';
  }catch{return 'beyond';}
}
export function saveRulesMode(mode,storage){
  if(!GAME_MODES.includes(mode))throw RangeError('Unknown game mode');
  try{(storage??window.localStorage).setItem(RULES_KEY,mode);}catch{ /* Session only. */ }
}
export function rankingCategory(mode,profile,tableId=TABLE_IDS[0]){
  if(!GAME_MODES.includes(mode)||!['arcade','precision'].includes(profile))throw RangeError('Unknown ranking category');
  if(!TABLE_IDS.includes(tableId))throw RangeError('Unknown table');
  if(tableId!==TABLE_IDS[0])return tableId+'/'+mode+'/'+profile;
  return mode==='classic'?profile:mode+'-'+profile;
}

const TABLE_KEY='qsol.e8-pinball.table.v1';
export function loadTable(storage){
 try{const id=(storage??window.localStorage).getItem(TABLE_KEY);return TABLE_IDS.includes(id)?id:TABLE_IDS[0];}
 catch{return TABLE_IDS[0];}
}
export function saveTable(id,storage){
 if(!TABLE_IDS.includes(id))throw RangeError('Unknown table');
 try{(storage??window.localStorage).setItem(TABLE_KEY,id);}catch{/* Session only. */}
}
