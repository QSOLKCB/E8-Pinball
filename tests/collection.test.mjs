// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {TABLE,createGame,stepGame} from '../game/core/game.js';
import {TABLES,TABLE_IDS,getTable} from '../game/core/tables.js';
import {validateTable} from '../game/core/table.js';
import {advanceMachine,machineStatus} from '../game/core/machine-rules.js';
import {createCollectionRecorder,playCollectionReplay,tableDigest} from '../game/core/collection-replay.js';
import {verifyRecording} from '../game/verify-recording.js';
import {rankingCategory,createScoreSession,loadTable,saveTable} from '../game/persistence.js';

test('eight immutable tables have distinct physical identities and no legacy state fields',()=>{
 assert.equal(TABLES.length,8);assert.equal(new Set(TABLE_IDS).size,8);
 assert.equal(new Set(TABLES.map(tableDigest)).size,8);assert.equal(getTable(),TABLE);
 assert.ok(!Object.hasOwn(createGame(),'tableId'));
 for(const t of TABLES){
  assert.equal(validateTable(t),t);assert.ok(Object.isFrozen(t.mechanics));
  const s=createGame(1,t.id);assert.deepEqual(s.flippers.map(f=>f.length),t.flippers.map(f=>f.length));
  assert.equal(s.ball.x,t.shooter.x);
  if(t!==TABLE){assert.equal(s.tableId,t.id);assert.ok(Object.isFrozen(t.machine.mission));}
 }
 assert.throws(()=>getTable('foreign'));
});
test('interleaved tables keep independent hardware and gravity',()=>{
 const a=createGame(4,'critical-mass'),b=createGame(4,'orbital-relay'),control=createGame(4,'critical-mass');
 for(let i=0;i<800;i++){const mask=i<25?4:i%21<8?1:i%31<8?2:0;stepGame(a,mask,'arcade');stepGame(b,mask,'arcade');}
 for(let i=0;i<800;i++)stepGame(control,i<25?4:i%21<8?1:i%31<8?2:0,'arcade');
 assert.deepEqual(a,control);assert.ok(a.ball.y!==b.ball.y||a.ball.x!==b.ball.x);
});
test('each machine objective pays once and rejects invalid returns, duplicate pair and tilt',()=>{
 for(const t of TABLES.slice(1)){
  const s=createGame(1,t.id),r=t.machine.mission;s.phase='playing';
  const events=r.kind==='types'?r.events.map(type=>({type,id:0,eligible:true})):
    Array.from({length:r.goal},(_,id)=>({type:r.events[0],id,eligible:true}));
  for(const e of events){s.tick++;s.events=[e];advanceMachine(s);}
  assert.equal(s.machine.completed,1);assert.equal(s.score,r.points);assert.equal(machineStatus(s).progress,0);
  s.events=[{type:'tilt'},...events];s.tilted=true;advanceMachine(s);assert.equal(s.machine.completed,1);
 }
 const s=createGame(1,'machine-dreams');s.phase='playing';s.events=[{type:'wire-exit',eligible:false}];advanceMachine(s);assert.equal(s.machine.count,0);
 const d=createGame(1,'difference-engine');d.phase='playing';d.events=[{type:'symmetry',id:0},{type:'symmetry',id:7}];advanceMachine(d);assert.equal(d.machine.count,1);
 d.tick=d.machine.deadline+1;d.events=[];advanceMachine(d);assert.equal(d.machine.count,0);
});
test('all 56 new table/mode/profile combinations reconstruct and reject substitution',()=>{
 for(const table of TABLES.slice(1))for(const mode of ['classic','beyond','duel','multiball'])for(const profile of ['precision','arcade']){
  const rec=createCollectionRecorder(table.id,9,profile,mode);
  for(let i=0;i<650;i++)rec.step(i<25?4:i%23<6?1:i%29<7?2:0);
  const receipt=rec.finish(),model=playCollectionReplay(receipt);
  assert.deepEqual(model,rec.match??rec.state);assert.equal(verifyRecording(receipt).tableId,table.id);
  assert.throws(()=>playCollectionReplay({...receipt,tableDigest:'00000000'}));
  assert.throws(()=>playCollectionReplay({...receipt,tableId:'geometry-machine'}));
  assert.throws(()=>playCollectionReplay({...receipt,mode:mode==='classic'?'beyond':'classic'}));
 }
});
test('64 table/mode/profile ranking categories are isolated; selection storage fails safely',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},scores=createScoreSession(store,null);
 let n=1;const categories=[];
 for(const t of TABLES)for(const mode of ['classic','beyond','duel','multiball'])for(const profile of ['precision','arcade']){
  const category=rankingCategory(mode,profile,t.id);categories.push(category);scores.record(category,n++);
 }
 assert.equal(new Set(categories).size,64);n=1;
 for(const category of categories)assert.deepEqual(scores.get(category),[n++]);
 assert.equal(loadTable(store),TABLE.id);saveTable('critical-mass',store);assert.equal(loadTable(store),'critical-mass');
 assert.equal(loadTable({getItem(){throw Error('denied');}}),TABLE.id);assert.throws(()=>saveTable('foreign',store));
});
