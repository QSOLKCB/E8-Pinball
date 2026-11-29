// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {TABLE,HZ,INPUT,createGame,stepGame} from '../game/core/game.js';
import {validateTable} from '../game/core/table.js';
import {capsule} from '../game/core/physics.js';
import {ROOTS,enumerateRoots} from '../game/core/e8.js';
import {hitTarget,hitRollover} from '../game/core/rules.js';
import {createRecorder,playReplay,stateDigest,validateReplay} from '../game/core/replay.js';
import {FixedClock} from '../vendor/vanillajs/modules/time/index.js';

function serve(s,ticks=25) {
  for (let i=0;i<ticks;i++) stepGame(s,INPUT.PLUNGER);
  stepGame(s);
}
function liveBall() {
  const s = createGame();
  s.phase = 'playing';
  s.inShooter = false;
  return s;
}
function drop(s) {
  s.ball.y = TABLE.height+12;
  stepGame(s);
}
test('exact E8 vectors have the two families, uniform norm, negation closure and stable enumeration',()=>{
  const keys = new Set(ROOTS.map(x=>x.join(',')));
  assert.equal(ROOTS.length,240);
  assert.equal(keys.size,240);
  assert.deepEqual(enumerateRoots(),ROOTS);
  let sparse = 0;
  for (const r of ROOTS) {
    assert.equal(r.length,8);
    assert.equal(r.reduce((sum,x)=>sum+x*x,0),8);
    assert.ok(keys.has(r.map(x=>-x).join(',')));
    if (r.includes(0)) {
      sparse++;
      assert.deepEqual(r.filter(Boolean).map(Math.abs),[2,2]);
    } else {
      assert.ok(r.every(x=>Math.abs(x)===1));
      assert.equal(r.filter(x=>x<0).length%2,0);
    }
  }
  assert.equal(sparse,112);
});
test('120 Hz simulation is frame-partition independent, pauses clear debt',()=>{
  function frames(rate) {
    const clock = new FixedClock({step:1/HZ}), rec = createRecorder();
    for (let i=0;i<rate*5;i++) clock.advance(1/rate,()=>rec.step(rec.state.tick<25 ? 4 : 0));
    assert.equal(clock.ticks,600);
    clock.advance(.002,()=>assert.fail());
    clock.setPaused(true);
    clock.advance(60,()=>assert.fail());
    clock.setPaused(false);
    clock.advance(.007,()=>assert.fail());
    return rec.finish();
  }
  assert.deepEqual(frames(30),frames(144));
});
test('all 50 powers physically leave the lane and return with neutral bats',()=>{
  for (let ticks=1;ticks<=50;ticks++) {
    const s=createGame();
    serve(s,ticks);
    let entered=false, skills=0;
    while (s.phase==='playing' && s.tick<6000) {
      stepGame(s);
      if (!entered && !s.inShooter) {
        assert(s.tick-ticks<=90,'late shooter exit at power '+ticks);
        entered=true;
      }
      skills += s.events.filter(e=>e.type==='skill').length;
    }
    assert.equal(s.phase,'shooter','stuck at power '+ticks);
    assert.ok(entered,'did not enter at power '+ticks);
    assert.equal(skills,Number(ticks>=21 && ticks<=31));
  }
});
test('pause cancellation disarms the spring; first post-resume press works',()=>{
  const s=createGame();
  stepGame(s,INPUT.PLUNGER);
  stepGame(s,INPUT.CANCEL);
  assert.equal(s.phase,'shooter');
  assert.equal(s.charge,0);
  stepGame(s,INPUT.CANCEL|INPUT.PLUNGER);
  stepGame(s);
  assert.equal(s.phase,'playing');
  assert.ok(s.events.some(e=>e.type==='launch'));
});
test('high speed cannot cross rail face or tip; resting/separating contacts add no restitution',()=>{
  const s=liveBall();
  Object.assign(s.ball,{x:36,y:270,vx:-90,vy:0});
  for (let i=0;i<6;i++) {
    stepGame(s);
    assert.ok(s.ball.x>=20,'crossed outer wall');
    assert.ok(Math.hypot(s.ball.vx,s.ball.vy)<=11+1e-10);
  }
  assert.ok(s.ball.vx>0);
  const b={x:10,y:4,vx:0,vy:2,r:6};
  assert.equal(capsule(b,0,0,10,0,2),0);
  assert.equal(b.y,8);
  assert.equal(b.vy,2);
  Object.assign(b,{x:14,y:4,vx:-3,vy:-3});
  assert.ok(capsule(b,0,0,10,0,2)>0);
  assert.ok(b.vx>0 && b.vy>0);
});
test('active bats impart mirrored upward momentum and release independently',()=>{
  for (const side of [0,1]) {
    const s=liveBall(), f=s.flippers[side];
    Object.assign(s.ball,{x:(f.x+f.tx)/2,y:(f.y+f.ty)/2-10,vx:0,vy:1});
    stepGame(s,INPUT.LEFT|INPUT.RIGHT);
    assert.ok(s.ball.vy<-1 && (side ? s.ball.vx<0 : s.ball.vx>0));
    for (let i=0;i<10;i++) stepGame(s,INPUT.LEFT);
    assert.equal(s.flippers[0].lift,1);
    assert.equal(s.flippers[1].lift,0);
  }
});
test('a powered bumper scores once over sustained contact and can rearm',()=>{
  const s=liveBall(), p=TABLE.bumpers[0];
  function push() { Object.assign(s.ball,{x:p.x-p.r-6,y:p.y,vx:2,vy:0}); stepGame(s); }
  push();
  assert.ok(s.ball.vx < -3);
  for (let i=0;i<7;i++) push();
  assert.equal(s.score,100);
  push();
  assert.equal(s.score,200);
});
test('eight physical posts advance the bank, combos, collection, timer and jackpot',()=>{
  const s=liveBall(), events=[];
  for (const p of TABLE.targets) {
    const side = p.x<180 ? 1 : -1;
    Object.assign(s.ball,{x:p.x+side*(p.r+s.ball.r),y:p.y,vx:-2*side,vy:0});
    stepGame(s);
    events.push(...s.events);
  }
  assert.equal(s.litMask,0);
  assert.equal(s.banks,1);
  assert.equal(s.multiplier,2);
  assert.equal(s.rootCount,8);
  assert.ok(events.some(e=>e.type==='symmetry'));
  assert.equal(events.filter(e=>e.type==='sequence').length,7);
  assert.equal(s.score,8*300+7*450+600+2000);
  for (const id of [0,2,1]) hitRollover(s,id);
  assert.equal(s.jackpotLit,false);
  assert.equal(s.rootCount,9);
  assert.ok(s.events.some(e=>e.type==='jackpot' && e.points===10000));
  s.tick += 721;
  s.events.length=0;
  hitTarget(s,0);
  assert.deepEqual(s.events.map(e=>e.type),['target']);
});
test('one early save per game, multiplied bonus once per stock ball, score locked at game over',()=>{
  const s=createGame();
  serve(s,1); drop(s);
  assert.equal(s.ballNumber,1);
  assert.equal(s.saveAvailable,false);
  for (let n=1;n<=3;n++) {
    serve(s);
    s.bonusBase=500;
    s.multiplier=3;
    drop(s);
    assert.ok(s.events.some(e=>e.type==='bonus' && e.points===1500));
  }
  assert.equal(s.phase,'over');
  assert.equal(s.ballNumber,3);
  assert.equal(s.score,4500);
  const final=structuredClone(s);
  stepGame(s,63);
  assert.deepEqual(s,final);
});
test('nudge heat disarms flippers, prevents bonus and clears on next ball',()=>{
  const s=liveBall();
  Object.assign(s.ball,{x:155,y:275});
  for (let i=0;i<3;i++) {stepGame(s,INPUT.NUDGE_LEFT);stepGame(s);}
  assert.equal(s.tilted,true);
  stepGame(s,INPUT.LEFT);
  assert.equal(s.flippers[0].lift,0);
  s.bonusBase=300;
  drop(s);
  assert.equal(s.bonusPaid,0);
  assert.equal(s.tilted,false);
});
test('invalid geometry, noncanonical replays and diverging final evidence are rejected',()=>{
  assert.equal(validateTable(TABLE),TABLE);
  for (const mutation of [t=>t.rails[0].b=t.rails[0].a,t=>t.targets.pop(),t=>t.bumpers[1].id=2,
    t=>t.flippers[0].x=NaN,t=>delete t.targets[0],t=>t.drainY=999,t=>t.schemaVersion++,t=>t.shooter.gate.a[0]=-1]) {
    const t=structuredClone(TABLE); mutation(t); assert.throws(()=>validateTable(t));
  }
  const recorder=createRecorder(47);
  for (let i=0;i<500;i++) recorder.step(i<25 ? 4 : i%23===0 ? 3 : 0);
  const r=recorder.finish();
  assert.equal(stateDigest(playReplay(r)),r.finalDigest);
  for (const mutation of [r=>r.inputs.push([1000,0]),r=>r.inputs[0][1]=64,r=>r.seed=-1,
    r=>r.simulation.hz=240,r=>r.inputs.reverse(),r=>r.ticks=9000000,r=>r.tableRevision++]) {
    const bad=structuredClone(r); mutation(bad); assert.throws(()=>validateReplay(bad));
  }
  assert.throws(()=>playReplay({...r,finalScore:r.finalScore+1}),/diverged/);
});

test('outlanes drain past held flippers, inlanes feed a range of timed cross-field shots',()=>{
  function feed(x,y) {
    const s=liveBall();
    Object.assign(s.ball,{x,y,vx:0,vy:1.4});
    return s;
  }
  for (const x of [25,297]) {
    const s=feed(x,355);
    while (s.phase==='playing' && s.tick<100) stepGame(s,3);
    assert.equal(s.phase,'shooter');
    assert.equal(s.ballNumber,2);
  }
  for (const [x,y,side,start,end] of [[52,356,1,59,78],[258,362,2,55,79]]) {
    const landing=[];
    for (let delay=start;delay<=end;delay++) {
      const s=feed(x,y);
      while (s.phase==='playing' && s.tick<delay+150 && s.ball.y>=275) {
        stepGame(s,s.tick>=delay && s.tick<=delay+16 ? side : 0);
      }
      assert.ok(s.phase==='playing' && s.ball.y<275,'missed inlane return at delay '+delay);
      landing.push(s.ball.x);
    }
    assert.ok(Math.max(...landing)-Math.min(...landing)>100,'narrow range of shot directions');
  }
});
test('hour-long held input compresses to a single edge, replay limit preserves live play',()=>{
  const rec=createRecorder(99);
  const limit=HZ*3600;
  for (let i=0;i<limit;i++) rec.step(INPUT.PLUNGER);
  const r=rec.finish();
  assert.deepEqual(r.inputs,[[0,INPUT.PLUNGER]]);
  assert.equal(stateDigest(playReplay(r)),r.finalDigest);
  rec.step(0);
  assert.equal(rec.state.phase,'playing');
  assert.throws(()=>rec.finish(),/exceeds/);
});

test('root progression visits each indexed vector once and caps bonus multiplier at eight',()=>{
  const s=createGame(238), indices=[];
  for (let i=0;i<248;i++) {
    hitTarget(s,i%8);
    if (i<240) indices.push(s.lastRoot);
  }
  assert.equal(s.rootCount,240);
  assert.equal(new Set(indices).size,240);
  assert.deepEqual(indices.slice(0,4),[238,239,0,1]);
  assert.equal(s.multiplier,8);
});
