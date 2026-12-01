// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createGame,stepGame} from '../game/core/game.js';
import {routeModel,routeExperimentStart,sampleRoute,stepRoute} from '../game/core/route.js';
import {stateDigest} from '../game/core/replay.js';

const profile=process.env.E8_FLIPPER_PROFILE??'precision';
assert(['precision','arcade'].includes(profile));
const model=routeModel(),count=Number(process.argv[2]??1000);
assert(Number.isInteger(count)&&count>=1);
const coverage={}, totals={ticks:0,lateralWalls:0,rollback:0,completed:0};
let maxEnergyRise=0,maxDisplacement=0,longest=0,highest=0;
function workload(seed,record) {
  let u=seed>>>0;
  const random=()=>((u=(Math.imul(u,1664525)+1013904223)>>>0)/4294967296);
  const speed=(seed%2===0?7:1)+random()*(seed%2===0?3.85:3.35);
  const lateral=(random()-.5)*17;
  const s=routeExperimentStart(createGame(seed),speed,lateral);
  const side=(random()-.5)*3,m=model.nodes[0];
  s.ball.vx+=m.nx*side;s.ball.vy+=m.ny*side;
  const initial={...s.ball}, eventLog=[];
  try {
    let entry=0,ascent=0,exit=0,rollback=0,initialEnergy;
    while(exit+rollback===0){
      assert(s.tick<1600,'timeout before reaching either return plane');
      const x=s.ball.x,y=s.ball.y;
      stepGame(s,0,profile);
      for(const e of s.events){
        eventLog.push([s.tick,e.type]);
        if(record)coverage[e.type]=(coverage[e.type]||0)+1;
        if(e.type==='ramp-entry')entry++;
        if(e.type==='ascent')ascent++;
        if(e.type==='wire-exit')exit++;
        if(e.type==='ramp-rollback')rollback++;
      }
      const b=s.ball,d=Math.hypot(b.x-x,b.y-y);
      assert(d<14,'discontinuous motion across path transition');
      if(record)maxDisplacement=Math.max(maxDisplacement,d);
      if(b.layer!=='field'){
        const p=sampleRoute(model,b.pathS);
        const energy=(b.pathV*b.pathV+b.lateralV*b.lateralV)/2+.22*b.z-.033*b.y;
        initialEnergy??=energy;
        assert(Math.abs(b.lateral)<=p.halfWidth-b.r-1.4+1e-6,'side rail penetration');
        assert(energy-initialEnergy<1.1,'guide energy exceeds discretization allowance');
        if(record){highest=Math.max(highest,b.z);maxEnergyRise=Math.max(maxEnergyRise,energy-initialEnergy);}
      }
    }
    assert.equal(entry,1);assert.equal(exit+rollback,1);assert.equal(ascent,exit);
    assert.equal(s.score,1000*ascent);
    if(record){totals.ticks+=s.tick;totals.rollback+=rollback;totals.completed+=exit;longest=Math.max(longest,s.tick);}
    return stateDigest(s);
  }catch(err){
    const file=process.env.E8_ROUTE_FAILURE??('/tmp/e8-'+profile+'-route-first-failure.json');
    // The first failing input remains available after subsequent qualification runs.
    try { writeFileSync(file,JSON.stringify({workload:'route-v1',profile,seed,initial,inputs:[],tick:s.tick,
      eventLog,expected:err.message,state:s},null,2),{flag:'wx'}); } catch(e) {if(e.code!=='EEXIST')throw e;}
    throw Error('seed '+seed+' tick '+s.tick+' '+err.message+'; receipt '+file);
  }
}
const start=performance.now();
for(let seed=1;seed<=count;seed++)assert.equal(workload(seed,true),workload(seed,false));
const elapsed=performance.now()-start;
totals.lateralWalls=coverage['guide-wall']??0;
function guideTrial(){
  const s=routeExperimentStart(createGame(),8);
  stepGame(s,0,profile);
  while(s.ball.layer==='field')stepGame(s,0,profile);
  const initial={...s.ball};
  const t0=performance.now();
  for(let i=0;i<120000;i++){
    if(s.ball.layer==='field'){Object.assign(s.ball,initial);s.events.length=0;}
    stepRoute(s,1/3);
  }
  return performance.now()-t0;
}
guideTrial();
const trials=Array.from({length:5},guideTrial);
console.log(JSON.stringify({workload:'route-v1',profile,seeds:count,repeated:count,elapsedMs:elapsed,totals,coverage,
  highest,longest,maxDisplacement,maxEnergyRise,arcLength:model.length,crestDistance:model.crestS,
  guideBenchmark:{substepsPerTrial:120000,elapsedMs:trials}},null,2));
