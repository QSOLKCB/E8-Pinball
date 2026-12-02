// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {TABLES} from '../game/core/tables.js';
import {createGame,stepGame} from '../game/core/game.js';
import {routeModel,routeExperimentStart,validateRouteBall} from '../game/core/route.js';
import {createMultiGame,stepMulti,lockGeometry,multiStatus} from '../game/core/multiball.js';
import {createCollectionRecorder,playCollectionReplay} from '../game/core/collection-replay.js';

test('eight physically different guides, mouths and exits; seven layout-2 tables',()=>{
 const tables=TABLES;
 for(const key of ['points','mouthWidth']){
  if(key==='points')assert.equal(new Set(tables.map(t=>JSON.stringify(t.route[key]))).size,8);
 }
 assert.equal(new Set(tables.map(t=>JSON.stringify(t.route.points[0]))).size,8);
 assert.equal(new Set(tables.map(t=>JSON.stringify(t.route.points.at(-1)))).size,8);
 assert.deepEqual(tables.map(t=>t.bumpers.length),[3,5,3,2,4,4,3,4]);
 assert.deepEqual(tables.map(t=>t.flippers.length),[2,2,3,2,3,2,4,2]);
 for(const t of tables.slice(1)){
  assert.equal(t.revision,2);assert.equal(t.route.id,t.id+'-ramp');
  assert.ok(routeModel(t).length>100);
 }
});
test('production solver traverses the individual guides from controlled ground entries',()=>{
 for(const t of TABLES)for(const profile of ['precision','arcade']){
  const s=routeExperimentStart(createGame(1,t.id),10);
  let entry=false,crest=false,exit=false;
  for(let tick=0;tick<1200&&!exit;tick++){
   stepGame(s,0,profile);
   entry||=s.events.some(e=>e.type==='ramp-entry');
   crest||=s.events.some(e=>e.type==='ascent');
   exit||=s.events.some(e=>e.type==='wire-exit'&&e.eligible);
   validateRouteBall(s.ball,s.tick,t);
  }
  assert.ok(entry&&crest&&exit,t.id+' '+profile+' controlled guide');
 }
});
test('auxiliary flippers follow the corresponding existing input bit',()=>{
 for(const t of TABLES.slice(1))for(const control of [0,1]){
  const s=createGame(1,t.id);
  for(let i=0;i<20;i++)stepGame(s,1<<control,'arcade');
  for(const f of s.flippers)assert.equal(f.lift,f.control===control?1:0);
  for(let i=0;i<20;i++)stepGame(s,0,'arcade');
  for(const f of s.flippers)assert.equal(f.lift,0);
 }
});
test('lock arming uses the table-specific threshold and rejects old receipt identities',()=>{
 for(const t of TABLES.slice(1)){
  const s=createMultiGame(1,'arcade',t.id),lock=lockGeometry(t);
  s.multi.lockMask=(1<<(lock.shots-1))-1;
  assert.equal(multiStatus(s).armed,false);
  s.multi.lockMask=(1<<lock.shots)-1;
  assert.equal(multiStatus(s).armed,true);
  const r=createCollectionRecorder(t.id,1,'arcade','classic').finish();
  assert.equal(r.tableRevision,2);
  assert.throws(()=>playCollectionReplay({...r,tableRevision:1}));
  assert.throws(()=>playCollectionReplay({...r,simulation:{...r.simulation,physicsVersion:'collection-mechanics-1'}}));
 }
});

test('revised outlanes leave a free corridor beside the shooter divider',()=>{
 for(const t of TABLES.slice(1))for(const profile of ['precision','arcade']){
  const start=t.rails.find(r=>r.kind==='return'&&r.a[0]>=280&&r.b[0]<r.a[0]&&r.b[1]>r.a[1]);
  assert.ok(start,t.id+' right return');
  assert.ok(309-start.a[0]>=24,t.id+' rail clearance');
  // Former pinch: the ball descended at x=301 into a 16-unit gap.
  const s=createGame(1,t.id);
  s.phase='playing';s.inShooter=false;s.ball.x=297;s.ball.y=start.a[1]-18;s.ball.vy=5;
  let drained=false;
  for(let i=0;i<240;i++){
   stepGame(s,0,profile);
   if(s.events.some(e=>e.type==='drain')){drained=true;break;}
  }
  assert.ok(drained,t.id+' '+profile+' right outlane failed to drain');
 }
});

test('released lower flippers leave a ball-width center drain on every machine',()=>{
 for(const t of TABLES){
  const [left,right]=t.flippers;
  const dx=right.x+right.length*Math.cos(right.rest)-left.x-left.length*Math.cos(left.rest);
  const dy=right.y+right.length*Math.sin(right.rest)-left.y-left.length*Math.sin(left.rest);
  const gap=Math.hypot(dx,dy)-left.r-right.r;
  assert.ok(gap>=2*t.ballRadius+4,t.id+' resting tip clearance '+gap);
  for(const profile of ['precision','arcade']){
   const s=createGame(1,t.id);
   s.phase='playing';s.inShooter=false;
   Object.assign(s.ball,{x:171,y:425,vx:0,vy:1});
   let drainTick=null;
   for(let tick=1;tick<=3000;tick++){
    stepGame(s,0,profile);
    if(s.events.some(e=>e.type==='drain')){drainTick=tick;break;}
   }
   assert.ok(drainTick!==null,t.id+' '+profile+' neutral center feed trapped');
   assert.equal(s.ballNumber,2);
   assert.equal(s.phase,'shooter');
   assert.ok(s.flippers.every(f=>f.lift===0));
  }
 }
});
