// SPDX-License-Identifier: Apache-2.0
// Each seed tracks a full capped/uncapped collision trace and a moving-bat flight.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createGame,stepGame} from '../game/core/game.js';
import {advanceRails,kineticEnergy,MAX_IMPACTS} from '../game/core/mechanics.js';
import {stateDigest} from '../game/core/replay.js';

const profile=process.env.E8_FLIPPER_PROFILE??'precision';
assert(['precision','arcade'].includes(profile));
const count=Number(process.argv[2] ?? 1000);
assert(Number.isInteger(count) && count>0 && count<=100000);
const rows={profile,seeds:count,railFlights:0,flipperFlights:0,mirroredRight:0,staticHits:0,batHits:0,
  repeated:0,maxPositionError:0,maxVelocityError:0,maxToiError:0,maxPassiveEnergyGain:0,
  maxIterations:0,minBatFraction:1,maxBatFraction:0};
for(let seed=1;seed<=count;seed++){
  let n=seed;
  const random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
  const wall=Object.freeze([{a:[140,40],b:[140,160],r:2,friction:0,restitution:.81}]);
  const tip=seed%2===0;
  const x=54+random()*12,y=tip?40-(.2+7.5*random()):60+80*random();
  const vx=12+random()*69,vy=0;
  const side=seed%2, fraction=.38+.58*random(),speed=5+6*random(),slip=2*(random()-.5);
  const initial={static:{x,y,vx,vy,tip},flipper:{side,fraction,speed,slip}};
  let tick=0;
  try {
    const ny=tip?(y-40)/8:0,nx=-Math.sqrt(1-ny*ny);
    const arrival=(140+8*nx-x)/vx;
    const nxv=vx*nx+vy*ny,wx=vx-1.81*nxv*nx,wy=vy-1.81*nxv*ny;
    const ticks=Math.ceil(arrival)+3;
    function railFlight(record){
      const b={x,y,vx,vy,r:6,spin:0};const hits=[];
      for(tick=0;tick<ticks;tick++){
        const k=kineticEnergy(b);
        const contacts=advanceRails(b,1,wall,h=>hits.push({...h,time:tick+h.toi}));
        rows.maxIterations=Math.max(rows.maxIterations,contacts);
        assert(contacts<=MAX_IMPACTS);assert(kineticEnergy(b)<=k+1e-9);
      }
      assert.equal(hits.length,1);
      const positionError=Math.hypot(b.x-(x+vx*arrival+wx*(ticks-arrival)),b.y-(y+wy*(ticks-arrival)));
      const velocityError=Math.hypot(b.vx-wx,b.vy-wy),toiError=Math.abs(hits[0].time-arrival);
      assert(positionError<1e-7 && velocityError<1e-8 && toiError<1e-8);
      if(record){
        rows.maxPositionError=Math.max(rows.maxPositionError,positionError);
        rows.maxVelocityError=Math.max(rows.maxVelocityError,velocityError);
        rows.maxToiError=Math.max(rows.maxToiError,toiError);
        rows.maxPassiveEnergyGain=Math.max(rows.maxPassiveEnergyGain,hits[0].energyAfter-hits[0].energyBefore);
        rows.staticHits+=hits.length;
      }
      return stateDigest({b,hits});
    }
    function flipperFlight(record){
      const s=createGame(seed);s.phase='playing';s.inShooter=false;
      const f=s.flippers[side],px=f.x+(f.tx-f.x)*fraction,py=f.y+(f.ty-f.y)*fraction;
      const nx=(side?-1:1)*Math.sin(f.rest),ny=-(side?-1:1)*Math.cos(f.rest);
      Object.assign(s.ball,{x:px+nx*12.2,y:py+ny*12.2,vx:-speed*nx-slip*ny,vy:-speed*ny+slip*nx});
      const hits=[];
      for(tick=0;tick<70 && s.phase==='playing';tick++){
        stepGame(s,tick<10?1<<side:0,h=>{
          if(h.kind==='flipper' && h.id===side)hits.push(h);
        },profile);
        assert(Math.hypot(s.ball.vx,s.ball.vy)<=11+1e-9);
      }
      assert(hits.some(h=>Math.abs(h.omega)>.001),'no moving bat impact');
      for(const h of hits){
        assert(h.fraction>=0 && h.fraction<=1);
        assert(Math.abs(Math.hypot(h.nx,h.ny)-1)<1e-8);
        assert(Number.isFinite(h.energyAfter));assert(h.vyOut<30);
        if(record){
          rows.minBatFraction=Math.min(rows.minBatFraction,h.fraction);
          rows.maxBatFraction=Math.max(rows.maxBatFraction,h.fraction);
        }
      }
      if(record)rows.batHits+=hits.length;
      return stateDigest({s,hits});
    }
    assert.equal(railFlight(true),railFlight(false));
    assert.equal(flipperFlight(true),flipperFlight(false));
    rows.railFlights++;rows.flipperFlights++;rows.mirroredRight+=side;rows.repeated++;
  } catch(error) {
    const failure={profile,seed,initial,tick,inputs:'bat down ticks 0–9, then release',message:error.message};
    const path=process.env.E8_CONTACT_FAILURE??(profile==='arcade'?'/tmp/e8-arcade-contact-first-failure.json':'docs/evidence/phys001/contact-failure-'+seed+'.json');
    try {writeFileSync(path,JSON.stringify(failure,null,2)+'\n',{flag:'wx'});} catch(e){if(e.code!=='EEXIST')throw e;}
    console.error('Contact failure receipt:',path);
    throw error;
  }
}
console.log(JSON.stringify(rows,null,2));
