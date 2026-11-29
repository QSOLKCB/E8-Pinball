// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import {createGame,stepGame,TABLE} from '../game/core/game.js';
import {routeModel,sampleRoute,routeExperimentStart,tryEnterRoute,stepRoute} from '../game/core/route.js';
import {hitTarget,resetRouteRules} from '../game/core/rules.js';
import {validateTable} from '../game/core/table.js';

const model=routeModel();
function run(speed,lateral=0) {
  const s=routeExperimentStart(createGame(17),speed,lateral), events=[], samples=[];
  for(let i=0;i<1600;i++) {
    stepGame(s);events.push(...s.events);samples.push({...s.ball});
    if(s.events.some(e=>e.type==='wire-exit'||e.type==='ramp-rollback'))break;
  }
  return {s,events,samples};
}
test('Weyl Ascent admits forward shots, carries one ball above the playfield and feeds the left inlane',()=>{
  for(const speed of [7,9,11]){
    const {s,events,samples}=run(speed);
    assert.equal(s.returns,1);assert.equal(s.ascents,1);assert.equal(s.ball.layer,'field');
    assert(s.ball.x>57 && s.ball.x<84 && s.ball.y>378 && s.ball.y<398);
    assert(s.ball.vx>0 && s.ball.vy>0);
    for(const type of ['ramp-entry','ascent','wire-entry','wire-exit'])assert.equal(events.filter(e=>e.type===type).length,1);
    const wire=samples.filter(b=>b.layer==='wire');
    assert(wire.length>15 && wire.some(b=>b.z>36) && wire.some(b=>b.z<2));
    for(let i=1;i<samples.length;i++)assert(Math.hypot(samples[i].x-samples[i-1].x,samples[i].y-samples[i-1].y)<14);
  }
});
test('low-energy shots roll back without scoring; side impact, reverse approach and underpass retain the ground layer',()=>{
  const {s,events}=run(2);
  assert.equal(s.score,0);assert.equal(s.ascents,0);assert.equal(s.returns,0);
  assert(events.some(e=>e.type==='ramp-rollback'));assert(s.ball.vy>0);
  const m=model.nodes[0];
  const away=routeExperimentStart(createGame(),7);
  Object.assign(away.ball,{x:m.x-m.tx,y:m.y-m.ty,vx:-m.tx*7,vy:-m.ty*7});
  assert.equal(tryEnterRoute(away,m.x+m.tx,m.y+m.ty),false);
  const side=routeExperimentStart(createGame(),7);
  side.ball.x+=m.nx*18;side.ball.y+=m.ny*18;
  stepGame(side);
  assert.equal(side.ball.layer,'field');assert(side.ball.vx*m.tx+side.ball.vy*m.ty<1);
  const under=createGame();under.phase='playing';under.inShooter=false;
  const bridge=sampleRoute(model,model.crestS+110);
  Object.assign(under.ball,{x:bridge.x,y:bridge.y,vx:2,vy:0});
  stepGame(under);
  assert.equal(under.ball.layer,'field');assert.equal(under.ball.z,0);
  assert(!under.events.some(e=>['guide-wall','wire-entry','ascent'].includes(e.type)));
});
test('elevated rail contact contains lateral motion; a reversed crest cannot pay twice',()=>{
  const s=routeExperimentStart(createGame(),8,8);
  for(let i=0;s.ball.layer==='field'&&i<8;i++)stepGame(s);
  s.ball.lateralV=5;
  for(let i=0;i<3;i++)stepRoute(s,1/3);
  assert(s.ball.lateralV<0);
  while(s.ball.layer==='ramp' && s.tick<400)stepGame(s);
  assert.equal(s.ball.layer,'wire');
  // Deliberately reverse across the crest and then push forward again.
  s.ball.pathV=-8;
  for(let i=0;s.ball.layer==='wire' && i<40;i++) stepRoute(s,1/3);
  assert.equal(s.ball.layer,'ramp');s.ball.pathV=8;
  for(let i=0;s.ball.layer==='ramp' && i<40;i++) stepRoute(s,1/3);
  assert.equal(s.ball.layer,'wire');assert.equal(s.ascents,1);assert.equal(s.score,1000);
  for(let i=0;s.ball.layer==='wire' && i<1600;i++)stepRoute(s,1/3);
  assert.equal(s.ball.layer,'field');assert.equal(s.returns,0);assert.equal(s.circuitUntil,-1);
});
test('momentum caps at four and circuit/precision pay once within bounded windows',()=>{
  const s=createGame();
  for(let i=0;i<6;i++){
    routeExperimentStart(s,8);
    const prior=s.returns;
    while(s.returns===prior && s.tick<2000)stepGame(s);
    assert.equal(s.returns,prior+1);
  }
  assert.equal(s.momentum,4);assert.equal(s.score,18000);
  s.events=[];hitTarget(s,5);hitTarget(s,5);hitTarget(s,6);hitTarget(s,6);
  assert.equal(s.events.filter(e=>e.type==='symmetry-circuit').length,1);
  assert.equal(s.events.filter(e=>e.type==='precision').length,1);
  resetRouteRules(s);s.events=[];hitTarget(s,5);assert(!s.events.some(e=>e.type==='symmetry-circuit'));
  s.circuitUntil=s.tick-1;s.precisionUntil=s.tick-1;s.precisionTarget=5;s.events=[];hitTarget(s,5);
  assert(!s.events.some(e=>e.type==='precision'||e.type==='symmetry-circuit'));
});
test('bad elevated state, non-finite route geometry and ambiguous transitions are rejected',()=>{
  for(const mutate of [x=>x.entry.from='wire',x=>x.layers.push('field'),x=>x.exit.type='teleport',
    x=>x.crest.node=0,x=>x.points[2]=x.points[1],x=>x.points[0][0]=NaN,x=>x.rollingDrag=-1,
    x=>x.points=Array(60).fill([1,2,3]),x=>x.wallRestitution=1.2]){
    const t=structuredClone(TABLE);mutate(t.route);assert.throws(()=>validateTable(t));
  }
  for(const patch of [{layer:'wire'},{z:Infinity},{lateralV:NaN},{pathS:model.length+1},{layer:'void'}]){
    const s=routeExperimentStart(createGame(),8);Object.assign(s.ball,patch);assert.throws(()=>stepGame(s));
  }
});

test('published-input fixtures reconstruct ordinary play, a powered ramp shot, return and rollback',async()=>{
  const {createRecorder,playReplay}=await import('../game/core/replay.js');
  const {readFile}=await import('node:fs/promises');
  for(const [name,required] of [
    ['geometry-v020',['over']],['weyl-ascent',['bat-contact','ramp-entry','ascent','wire-entry','wire-exit']],
    ['weyl-rollback',['ramp-entry','ramp-rollback']]]){
    const receipt=JSON.parse(await readFile(new URL('./fixtures/'+name+'.json',import.meta.url)));
    const s=playReplay(receipt),r=createRecorder(receipt.seed),events=[];
    let i=0,mask=0;for(let tick=0;tick<receipt.ticks;tick++){
      if (receipt.inputs[i]?.[0]===tick)mask=receipt.inputs[i++][1];
      r.step(mask);events.push(...r.state.events.map(e=>e.type));
    }
    for(const type of required)assert(events.includes(type),name+' lacks '+type);
    assert.equal(r.finish().finalDigest,receipt.finalDigest);
    assert.deepEqual(s,r.state);
  }
});

test('seed 653 enters the narrowing mouth within the local center clearance',async()=>{
  const {readFile}=await import('node:fs/promises');
  const failure=JSON.parse(await readFile(new URL('../docs/evidence/phys002/seed-653-original-failure.json',import.meta.url)));
  const {receipt:r}=failure,s=createGame(r.seed);
  let i=0,mask=0;
  while(s.tick<r.ticks) {
    if (r.inputs[i]?.[0]===s.tick)mask=r.inputs[i++][1];
    stepGame(s,mask);
  }
  assert.equal(s.tick,2906);
  assert.equal(s.ball.layer,'ramp');
  const p=sampleRoute(model,s.ball.pathS);
  assert(Math.abs(s.ball.lateral)<=p.halfWidth-TABLE.ballRadius-TABLE.route.railRadius);
  stepGame(s,failure.attemptedMask);
  assert.equal(s.tick,failure.attemptedTick);
});

test('guided nudge reports axial spin and full path speed on the inclined surface',()=>{
  const s=routeExperimentStart(createGame(),8);
  while(s.ball.z<4 && s.tick<200)stepGame(s);
  assert.equal(s.ball.layer,'ramp');
  const b={...s.ball,spin:.5};s.ball.spin=b.spin;
  const p=sampleRoute(model,b.pathS),trace=[];
  const energy=(v,u)=>.5*(v*v+u*u+.4*(b.r*b.spin)**2);
  const before=energy(b.pathV,b.lateralV);
  const after=energy(b.pathV+1.9*p.tx-2.5*p.ty,b.lateralV+1.9*p.nx-2.5*p.ny);
  stepGame(s,16,hit=>trace.push(hit));
  const n=trace.find(h=>h.kind==='nudge');
  assert(Math.abs(n.energyBefore-before)<1e-10);
  assert(Math.abs(n.energyAfter-after)<1e-10);
});

test('precision and circuit objectives survive simultaneous bank and jackpot awards',async()=>{
  const {hitRollover}=await import('../game/core/rules.js');
  const s=createGame();
  Object.assign(s,{circuitUntil:200,jackpotLit:true,orbitStart:0,orbitMiddle:true,orbitTick:0});
  hitRollover(s,1);
  assert(s.events.some(e=>e.type==='symmetry-circuit'));assert(s.events.some(e=>e.type==='jackpot'));
  assert.equal(s.objective,'Precision · shoot dimension 1');
  const t=createGame();Object.assign(t,{circuitUntil:200,litMask:127});hitTarget(t,7);
  assert(t.events.some(e=>e.type==='bank'));assert.equal(t.objective,'Precision · shoot dimension 1');
  const u=createGame();Object.assign(u,{circuitUntil:200,litMask:254});hitTarget(u,0);
  assert.equal(u.objective,'Gosset return · shoot right bank or orbit');
});

test('the shortest admitted route has valid painted supports and rail positions',async()=>{
  const {createRouteArt}=await import('../game/route-art.js');
  const t=structuredClone(TABLE);
  t.route.points=[0,1,6,15,16,17].map(i=>t.route.points[i]);
  t.route.crest.node=2;validateTable(t);
  let pins=0;
  const finite=(...args)=>assert(args.filter(x=>typeof x==='number').every(Number.isFinite));
  const ctx=Object.fromEntries(['scale','beginPath','moveTo','lineTo','stroke','closePath','fill',
    'save','restore','translate','rotate','fillRect','fillText'].map(name=>[name,finite]));
  ctx.arc=(...args)=>{finite(...args);pins++;};
  const sheet={getContext:()=>ctx};
  const canvas={width:720,height:988,ownerDocument:{createElement:()=>sheet}};
  assert.equal(createRouteArt(canvas,t),sheet);
  assert.equal(pins,7);
});
