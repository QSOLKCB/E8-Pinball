// SPDX-License-Identifier: Apache-2.0
// Isolated kernel study. Each row has identical launches and physical duration.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import os from 'node:os';
import {TABLE} from '../game/core/table.js';
import {capsule} from '../game/core/physics.js';
import {rollVelocity,advanceRails,kineticEnergy,springSpeed} from '../game/core/mechanics.js';

const count=256, baseHz=120, impactDuration=.25, rollDuration=.75;
const rail={a:[224,-2000],b:[224,2000],r:2,friction:0,restitution:.81,kind:'rail'};
const rails=Object.freeze([rail]), face=216;
const configurations=[];
for(const hz of [60,120,240,480]) {
  for(const steps of [1,2,3,6]) {
    for(const solver of ['discrete','swept']) configurations.push({hz,steps,solver});
  }
}
// Feasibility also requires the current cabinet's 120 Hz input quantization.
// One-half drawing unit is < 1/10 ball radius at the tabletop scale.
const gates={contactsPerShot:1,maxImpactError:1e-6,maxAngleErrorDeg:1e-7,
  maxFreeRollPositionError:.55,maxUnexplainedPositiveEnergy:1e-7,maxInputQuantumMs:1000/baseHz};
function initial(i) {
  const angle=((i*137%241)/240-.5)*.86, speed=7+(i*23%71);
  return {x:90+(i*31%81),y:110,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle),r:6,spin:0};
}
function evaluate(cfg,collect=true) {
  const {hz,steps,solver}=cfg,dt=baseHz/(hz*steps),nt=impactDuration*hz*steps;
  const endpoints=[];
  const stats={missed:0,duplicates:0,endpointError:0,velocityError:0,timingErrorBaseTicks:0,
    reboundAngleErrorDeg:0,penetration:0,unexplainedPositiveEnergy:0,energyError:0,endpointDispersionRMS:0};
  let squaredError=0;
  for(let i=0;i<count;i++) {
    const b=initial(i), {x,y,vx,vy}=b;
    const ti=(face-x)/vx, ex=face-.81*vx*(impactDuration*baseHz-ti), ey=y+vy*impactDuration*baseHz;
    const expectedK=.5*(.81*.81*vx*vx+vy*vy);
    let hits=0,hitAt=null,sub=0;
    const hit=c=>{
      hits++;
      if(hitAt===null)hitAt=sub*dt+c.toi;
      stats.penetration=Math.max(stats.penetration,c.penetration);
      stats.unexplainedPositiveEnergy=Math.max(stats.unexplainedPositiveEnergy,c.energyAfter-c.energyBefore);
    };
    for(sub=0;sub<nt;sub++) {
      if(solver==='swept') advanceRails(b,dt,rails,collect?hit:undefined);
      else {
        b.x+=b.vx*dt;b.y+=b.vy*dt;
        if(collect)stats.penetration=Math.max(stats.penetration,Math.max(0,b.r+rail.r-Math.abs(b.x-rail.a[0])));
        const energyBefore=collect ? kineticEnergy(b) : 0;
        const impact=capsule(b,...rail.a,...rail.b,rail.r);
        if(collect && impact)stats.unexplainedPositiveEnergy=Math.max(stats.unexplainedPositiveEnergy,kineticEnergy(b)-energyBefore);
        if(collect && impact) {hits++;if(hitAt===null)hitAt=(sub+1)*dt;}
      }
    }
    if(!collect)continue;
    stats.missed+=Number(hits===0);stats.duplicates+=Math.max(0,hits-1);
    const error=Math.hypot(b.x-ex,b.y-ey),velocityError=Math.hypot(b.vx+.81*vx,b.vy-vy);
    stats.endpointError=Math.max(stats.endpointError,error);
    squaredError+=error*error;
    stats.velocityError=Math.max(stats.velocityError,velocityError);
    if(hitAt!==null)stats.timingErrorBaseTicks=Math.max(stats.timingErrorBaseTicks,Math.abs(hitAt-ti));
    const det=b.vx*vy+b.vy*.81*vx,dot=-b.vx*.81*vx+b.vy*vy;
    stats.reboundAngleErrorDeg=Math.max(stats.reboundAngleErrorDeg,Math.abs(Math.atan2(det,dot)*180/Math.PI));
    stats.energyError=Math.max(stats.energyError,Math.abs(kineticEnergy(b)-expectedK));
    endpoints.push([b.x,b.y,b.vx,b.vy,hits,hitAt]);
  }
  if(!collect)return;
  stats.endpointDispersionRMS=Math.sqrt(squaredError/count);
  // Exact linear-drag ODE with gravity, in base ticks: v'=g-kv, r'=v.
  const g=TABLE.mechanics.gravity,k=TABLE.mechanics.rollingDrag,T=rollDuration*baseHz;
  const b={x:64,y:40,vx:1.8,vy:-.4,spin:0,r:6},x0=b.x,y0=b.y,vx0=b.vx,vy0=b.vy;
  const q=-Math.expm1(-k*T)/k,decay=Math.exp(-k*T),terminal=g/k;
  for(let j=0;j<rollDuration*hz*steps;j++) {
    rollVelocity(b,dt,g);
    advanceRails(b,dt,empty);
  }
  stats.freeRollPositionError=Math.hypot(b.x-(x0+vx0*q), b.y-(y0+terminal*T+(vy0-terminal)*q));
  stats.freeRollVelocityError=Math.hypot(b.vx-vx0*decay,b.vy-(terminal+(vy0-terminal)*decay));
  // Deliver identical release times at the next input boundary. Ignore drag and
  // gravity to isolate spatial error attributable to the switch quantizer.
  let delaySum=0,delaySq=0,maxDelay=0;
  for(let i=0;i<count;i++) {
    const requested=.04+.08*(i+.5)/count;
    const atTick=Math.ceil(requested*hz),actual=atTick/hz;
    const shot={x:0,y:0,vx:0,vy:0,r:6,spin:0},v=springSpeed(.5);
    for(let tick=0;tick<impactDuration*hz;tick++) {
      if(tick===atTick)shot.vx=v;
      for(let j=0;j<steps;j++)advanceRails(shot,dt,empty);
    }
    const error=shot.x-v*(impactDuration-requested)*baseHz;
    delaySum+=error;delaySq+=error*error;maxDelay=Math.max(maxDelay,(actual-requested)*1000);
    endpoints.push(shot.x);
  }
  stats.maxInputDelayMs=maxDelay;
  stats.quantizedShotBias=delaySum/count;
  stats.quantizedShotDispersion=Math.sqrt(Math.max(0,delaySq/count-stats.quantizedShotBias**2));
  const hash=createHash('sha256').update(JSON.stringify([endpoints,b])).digest('hex');
  return {stats,hash};
}
const empty=Object.freeze([]);
const rows=configurations.map(cfg=>{
  const {stats,hash}=evaluate(cfg);
  const repeated=evaluate(cfg);
  assert.equal(repeated.hash,hash);
  const admissible=stats.missed===0 && stats.duplicates===0 && stats.endpointError<gates.maxImpactError &&
    stats.unexplainedPositiveEnergy<=gates.maxUnexplainedPositiveEnergy && stats.reboundAngleErrorDeg<=gates.maxAngleErrorDeg &&
    stats.freeRollPositionError<=gates.maxFreeRollPositionError && 1000/cfg.hz<=gates.maxInputQuantumMs;
  return {...cfg,stats,hash,repeatable:true,admissible,trialMs:[]};
});
for(const cfg of configurations) evaluate(cfg,false);
for(let trial=0;trial<7;trial++) {
  // Alternate traversal order and exclude diagnostic callbacks, hashing and assertions.
  for(const row of trial%2 ? rows.slice().reverse():rows) {
    const start=performance.now();evaluate(row,false);row.trialMs.push(performance.now()-start);
  }
}
for(const row of rows)row.medianMs=row.trialMs.slice().sort((a,b)=>a-b)[3];
console.log(JSON.stringify({schema:'e8.physics-rate-study',schemaVersion:1,environment:{node:process.version,
  platform:os.platform(),arch:os.arch(),cpu:os.cpus()[0].model},count,impactDuration,rollDuration,gates,rows},null,2));
