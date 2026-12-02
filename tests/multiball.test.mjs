// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {INPUT,TABLE} from '../game/core/game.js';
import {collideBalls,BALL_RESTITUTION} from '../game/core/physics.js';
import {createMultiGame,stepMulti,multiStatus,createMultiRecorder,playMultiReplay,LOCK_SCOOPS} from '../game/core/multiball.js';
import {verifyRecording} from '../game/verify-recording.js';
import {createScoreSession,rankingCategory,loadScores} from '../game/persistence.js';

function launch(s){for(let i=0;i<25;i++)stepMulti(s,INPUT.PLUNGER);stepMulti(s,0);}
function capture(s){
  const slot=s.multi.slots.find(b=>b.status==='live');
  s.multi.lockMask=3;
  slot.inShooter=false;slot.armedShot=false;
  Object.assign(slot.ball,{x:LOCK_SCOOPS[0].x,y:LOCK_SCOOPS[0].y,vx:0,vy:0});
  stepMulti(s,0);
}
test('equal-mass collision preserves momentum and applies restitution; separating and elevated pairs do not attract',()=>{
  const a={x:0,y:0,vx:3,vy:2,r:6,layer:'field'},b={x:10,y:0,vx:-1,vy:2,r:6,layer:'field'};
  assert.equal(collideBalls(a,b),4);
  assert.ok(Math.abs(a.vx+b.vx-2)<1e-12);
  assert.ok(Math.abs(b.vx-a.vx-4*BALL_RESTITUTION)<1e-12);
  assert.equal(b.x-a.x,12);assert.equal(a.vy,2);assert.equal(b.vy,2);
  b.x-=1;assert.equal(collideBalls(a,b),0);
  b.layer='wire';b.x=a.x;assert.equal(collideBalls(a,b),0);
  b.layer='field';a.vx=b.vx=0;assert.equal(collideBalls(a,b),0);assert.equal(b.x-a.x,12);
});
test('two physical captures and the third launch release three balls, with one shared flipper and one stock',()=>{
  for(const profile of ['precision','arcade']){
    const s=createMultiGame(7,profile);
    launch(s);capture(s);
    assert.equal(multiStatus(s).locked,1);assert.equal(s.ballNumber,1);
    assert.equal(s.phase,'shooter');
    launch(s);capture(s);
    assert.equal(multiStatus(s).locked,2);assert.equal(s.ballNumber,1);
    const save=s.saveTicks;
    launch(s);
    assert.equal(multiStatus(s).balls,3);assert.equal(multiStatus(s).active,true);
    assert.equal(s.multi.starts,1);assert.equal(s.ballNumber,1);assert.ok(s.saveTicks<save);
    assert.equal(s.events.filter(e=>e.type==='multi-start').length,1);
    const [a,b,c]=s.multi.slots;
    for(const slot of [a,b]){
      slot.inShooter=false;
      Object.assign(slot.ball,{x:180,y:TABLE.drainY+5,vx:0,vy:1});
      stepMulti(s,0);
      assert.equal(s.ballNumber,1);
    }
    assert.equal(multiStatus(s).balls,1);assert.equal(multiStatus(s).active,false);
    s.saveTicks=0;c.inShooter=false;
    Object.assign(c.ball,{x:180,y:TABLE.drainY+5,vx:0,vy:1});
    stepMulti(s,0);
    assert.equal(s.ballNumber,2);assert.equal(s.phase,'shooter');
    assert.equal(s.events.filter(e=>e.type==='drain').length,1);
    assert.equal(s.events.filter(e=>e.type==='bonus').length,1);
  }
});
test('unarmed scoop does not capture, and tilt prevents capture',()=>{
  const s=createMultiGame();launch(s);
  const slot=s.multi.slots[0];slot.inShooter=false;
  Object.assign(slot.ball,{x:LOCK_SCOOPS[0].x,y:LOCK_SCOOPS[0].y,vx:0,vy:0});
  stepMulti(s,0);assert.equal(multiStatus(s).locked,0);
  s.multi.lockMask=3;s.tilted=true;stepMulti(s,0);assert.equal(multiStatus(s).locked,0);
});
test('public input receipts round trip for both profiles and reject altered identity or scores',()=>{
  for(const profile of ['precision','arcade']){
    const rec=createMultiRecorder(19,profile);
    for(let i=0;i<1300;i++)rec.step(i<25?INPUT.PLUNGER:i%23<6?INPUT.LEFT:i%29<7?INPUT.RIGHT:0);
    const receipt=rec.finish();
    assert.equal(receipt.schemaVersion,4);
    assert.equal(receipt.tableRevision,profile==='arcade'?8:7);
    assert.equal(verifyRecording(receipt).digest,receipt.finalDigest);
    assert.deepEqual(playMultiReplay(receipt),rec.state);
    assert.throws(()=>playMultiReplay({...receipt,finalScore:receipt.finalScore+1}));
    assert.throws(()=>playMultiReplay({...receipt,simulation:{...receipt.simulation,ballRestitution:.8}}));
    assert.throws(()=>playMultiReplay({...receipt,inputs:[[0,64]]}));
  }
});
test('multiball rankings remain separate from each other and released rules',()=>{
  const values=new Map(),store={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const scores=createScoreSession(store,null);
  let n=1;
  for(const mode of ['classic','beyond','duel','multiball'])for(const p of ['precision','arcade'])scores.record(rankingCategory(mode,p),n++);
  n=1;
  for(const mode of ['classic','beyond','duel','multiball'])for(const p of ['precision','arcade'])assert.deepEqual(loadScores(store,rankingCategory(mode,p)),[n++]);
});

test('ordinary public controls reach a three-ball release and complete a multiball game',()=>{
  const read=name=>JSON.parse(readFileSync(new URL('./fixtures/'+name+'.json',import.meta.url)));
  const release=read('multiball-release'),s=playMultiReplay(release);
  assert.equal(s.multi.active,true);assert.equal(multiStatus(s).balls,3);
  assert.equal(s.multi.starts,1);assert.equal(s.multi.locks,2);
  assert.equal(release.finalDigest,'9a4af9c3');
  const completed=read('multiball-complete'),end=playMultiReplay(completed);
  assert.equal(end.phase,'over');assert.equal(end.ballNumber,3);
  assert.equal(end.multi.starts,1);assert.equal(end.multi.jackpots,3);
  assert.equal(end.multi.collisions,14);assert.equal(completed.finalDigest,'900bbaef');
  assert.equal(verifyRecording(completed).score,completed.finalScore);
});
