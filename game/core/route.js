// SPDX-License-Identifier: Apache-2.0
import {TABLE} from './table.js';
import {tableForState} from './tables.js';
import {buildRouteModel,sampleRoute} from './route-geometry.js';
import {kineticEnergy} from './mechanics.js';
import {award,updateObjective} from './rules.js';
export {sampleRoute};
export const routeModel=(table=TABLE)=>buildRouteModel(table);
export const routeCoordinates=()=>({pathS:0,pathV:0,lateral:0,lateralV:0,ascentArmed:false,returnArmed:false});
// Route identity belongs to the table, never to a global cabinet selection.

function syncBall(b,p) {
  b.x=p.x+p.nx*b.lateral;
  b.y=p.y+p.ny*b.lateral;
  b.z=p.z;
  b.vx=p.tx*b.pathV+p.nx*b.lateralV;
  b.vy=p.ty*b.pathV+p.ny*b.lateralV;
}

export function validateRouteBall(b,tick,table=TABLE) {
  const model=routeModel(table),coefficients=table.route;
  if (b.layer==='field') {
    if (b.returnArmed!==false || b.ascentArmed!==false || b.pathS!==0 || b.pathV!==0 || b.lateral!==0 || b.lateralV!==0 || b.z!==0) throw Error('Dangling route state on playfield at tick '+tick);
    return;
  }
  if (typeof b.returnArmed!=='boolean' || typeof b.ascentArmed!=='boolean' || (b.layer!=='ramp' && b.layer!=='wire') || !Number.isFinite(b.pathS) || !Number.isFinite(b.pathV)
     || !Number.isFinite(b.lateralV) || !Number.isFinite(b.lateral) || b.pathS<0 || b.pathS>model.length
     || b.z<0 || b.z>64 || !Number.isFinite(b.z) || Math.abs(b.lateral)>model.halfWidth-b.r+1e-6
     || Math.abs(b.pathV)>32 || Math.abs(b.lateralV)>32
     || (b.layer==='wire' && (b.pathS<model.crestS || b.ascentArmed)) || (b.layer==='ramp' && (b.pathS>=model.crestS || b.returnArmed))) {
    throw Error('Invalid elevated ball state at tick '+tick);
  }
  const p=sampleRoute(model,b.pathS,b.lateral);
  if (Math.abs(b.x-p.x)>1e-6 || Math.abs(b.y-p.y)>1e-6 || Math.abs(b.z-p.z)>1e-6
      || Math.abs(b.vx-(p.tx*b.pathV+p.nx*b.lateralV))>1e-6
      || Math.abs(b.vy-(p.ty*b.pathV+p.ny*b.lateralV))>1e-6
      || Math.abs(b.lateral)>p.halfWidth-b.r-coefficients.railRadius+1e-6) throw Error('Inconsistent elevated position at tick '+tick);
}

// The plane is finite, directional and belongs exclusively to the ground mouth.
// Side collars are ordinary, visible ground capsules.
export function tryEnterRoute(s,oldX,oldY) {
  const table=tableForState(s),model=routeModel(table),mouth=model.nodes[0],coefficients=table.route;
  const b=s.ball;
  if (s.inShooter || b.layer!=='field' || Math.abs(b.x-mouth.x)>28 || Math.abs(b.y-mouth.y)>28) return false;
  const prev=(oldX-mouth.x)*mouth.tx+(oldY-mouth.y)*mouth.ty;
  const next=(b.x-mouth.x)*mouth.tx+(b.y-mouth.y)*mouth.ty;
  if (prev>0 || next<=0 || next<=prev) return false;
  const u=-prev/(next-prev), crossX=oldX+(b.x-oldX)*u, crossY=oldY+(b.y-oldY)*u;
  const lateral=(crossX-mouth.x)*mouth.nx+(crossY-mouth.y)*mouth.ny;
  const clear=mouth.halfWidth-b.r-coefficients.railRadius;
  const along=b.vx*mouth.tx+b.vy*mouth.ty;
  if (Math.abs(lateral)>clear || along<=0) return false;
  b.layer='ramp';
  b.ascentArmed=true;
  b.returnArmed=false;
  b.pathS=next;
  b.pathV=along;
  const destination=sampleRoute(model,b.pathS);
  const innerWall=destination.halfWidth-b.r-coefficients.railRadius;
  b.lateral=Math.max(-innerWall,Math.min(innerWall,(b.x-mouth.x)*mouth.nx+(b.y-mouth.y)*mouth.ny));
  b.lateralV=b.vx*mouth.nx+b.vy*mouth.ny;
  if (Math.abs(b.lateral)===innerWall && b.lateral*b.lateralV>0) b.lateralV*=-coefficients.wallRestitution;
  syncBall(b,destination);
  s.sensorMask=0;
  s.events.push({type:'ramp-entry'});
  return true;
}

function leave(s,p,overshoot,complete) {
  const b=s.ball;
  syncBall(b,p);
  b.x+=p.tx*overshoot;
  b.y+=p.ty*overshoot;
  b.layer='field';
  const eligible=b.returnArmed;
  b.ascentArmed=b.returnArmed=false;
  b.z=b.pathS=b.pathV=b.lateral=b.lateralV=0;
  if (!complete) {
    s.momentum=0;
    s.events.push({type:'ramp-rollback'});
    return;
  }
  if (eligible) s.returns++;
  s.events.push({type:'wire-exit',eligible});
  if (eligible && !s.tilted) {
    s.circuitUntil=s.tick+720;
    updateObjective(s);
  }
}

export function nudgeRoute(b,dx,dy,table=TABLE) {
  const p=sampleRoute(routeModel(table),b.pathS);
  b.pathV+=dx*p.tx+dy*p.ty;
  b.lateralV+=dx*p.nx+dy*p.ny;
  syncBall(b,p);
}

export function stepRoute(s,dt,trace) {
  const table=tableForState(s),model=routeModel(table),coefficients=table.route,gravityY=table.mechanics.gravity;
  const b=s.ball,p=sampleRoute(model,b.pathS),drag=Math.max(0,1-coefficients.rollingDrag*dt);
  b.pathV=(b.pathV+(gravityY*p.ty-coefficients.verticalGravity*p.tz)*dt)*drag;
  b.lateralV=(b.lateralV+gravityY*p.ny*dt)*drag;
  b.lateral+=b.lateralV*dt;
  const next=b.pathS+b.pathV*dt;
  const dest=sampleRoute(model,next);
  const clear=dest.halfWidth-b.r-coefficients.railRadius;
  if (Math.abs(b.lateral)>clear) {
    const side=Math.sign(b.lateral);
    b.lateral=side*clear;
    if (side*b.lateralV>0) {
      const impact=Math.abs(b.lateralV);
      b.lateralV=-b.lateralV*coefficients.wallRestitution;
      if(impact>.5)s.events.push({type:'guide-wall',impact});
      if(trace) {
        const delta=-(1+coefficients.wallRestitution)*side*impact;
        const jx=dest.nx*delta,jy=dest.ny*delta;
        const vxOut=dest.tx*b.pathV+dest.nx*b.lateralV,vyOut=dest.ty*b.pathV+dest.ny*b.lateralV;
        const energyAfter=kineticEnergy(b);
        trace({kind:'guide-wall',nx:-side*dest.nx,ny:-side*dest.ny,
          x:dest.x+dest.nx*(b.lateral+side*b.r),y:dest.y+dest.ny*(b.lateral+side*b.r),
          jx,jy,vxIn:vxOut-jx,vyIn:vyOut-jy,vxOut,vyOut,energyAfter,
          energyBefore:energyAfter+.5*(impact*impact-b.lateralV*b.lateralV)});
      }
    }
  }
  if (next<=0) {leave(s,dest,next,false);return;}
  if (next>=model.length) {leave(s,dest,next-model.length,true);return;}
  b.pathS=next;
  if (b.layer==='ramp' && next>=model.crestS) {
    b.layer='wire';
    if (b.ascentArmed) s.ascents++;
    if (b.ascentArmed && !s.tilted) {
      s.momentum=s.tick<=s.momentumUntil ? Math.min(s.momentum+1,4) : 1;
      s.momentumUntil=s.tick+1200;
      award(s,'ascent',1000*s.momentum);
    }
    b.returnArmed=b.ascentArmed;
    b.ascentArmed=false;
    s.events.push({type:'wire-entry'});
  } else if (b.layer==='wire' && next<model.crestS) {
    // Route potential decreases after the crest. A reverse crossing needs an
    // external intervention. Disarm the traversal until a fresh ground entry.
    b.layer='ramp';
    b.returnArmed=false;
    s.momentum=0;
    s.events.push({type:'wire-reverse'});
  }
  syncBall(b,dest);
}

// Shared controlled start for the laboratory and seeded mechanism qualification.
export function routeExperimentStart(s,speed=7,lateral=0) {
  const table=tableForState(s),model=routeModel(table),mouth=model.nodes[0],coefficients=table.route;
  if (!Number.isFinite(speed) || speed<.1 || speed>11 || !Number.isFinite(lateral)
      || Math.abs(lateral)>mouth.halfWidth-s.ball.r-coefficients.railRadius) throw Error('Invalid route experiment launch');
  s.phase='playing';s.inShooter=false;
  Object.assign(s.ball,routeCoordinates(),{layer:'field',z:0,x:mouth.x+mouth.nx*lateral-mouth.tx*4,
    y:mouth.y+mouth.ny*lateral-mouth.ty*4,vx:mouth.tx*speed,vy:mouth.ty*speed});
  return s;
}
