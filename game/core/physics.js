// SPDX-License-Identifier: Apache-2.0
// Adapted from QSOLKCB/Games2 pinball/src/world.js. See NOTICE and engine receipt.
import {stepRoute,tryEnterRoute} from './route.js';
import {TABLE} from './table.js';
import {tableForState} from './tables.js';
import {award,hitTarget,hitRollover} from './rules.js';

import {advanceRails,contactImpulse,emitContact,kineticEnergy,rollVelocity} from './mechanics.js';
export {MAX_IMPACTS} from './mechanics.js';
export const PHYSICS_VERSION = 'mechanical-precision-route-1';
export const ARCADE_PHYSICS_VERSION = 'mechanical-precision-route-arcade-1';
export const ARCADE_TABLE_REVISION = 4;
export const SUBSTEPS = 3;
export const MAX_FLIPPER_OMEGA = .5;
const DT = 1 / SUBSTEPS;
const MAX_SPEED = 11;
const closedRails = Object.freeze([...TABLE.rails,TABLE.shooter.gate]);
const M = TABLE.mechanics;
const arcade = Object.freeze({...M,riseSpeed:.32,riseAcceleration:.40,returnSpeed:.22,returnAcceleration:.32});
const closedByTable=new WeakMap(),arcadeByTable=new WeakMap();
function tableRails(table,shooter){
 if(shooter)return table.rails;
 if(table===TABLE)return closedRails;
 if(!closedByTable.has(table))closedByTable.set(table,Object.freeze([...table.rails,table.shooter.gate]));
 return closedByTable.get(table);
}
export function flipperMechanics(profile='precision',table=TABLE) {
 if(profile==='precision')return table.mechanics;
 if(profile==='arcade'){
  if(table===TABLE)return arcade;
  if(!arcadeByTable.has(table))arcadeByTable.set(table,Object.freeze({...table.mechanics,riseSpeed:.32,riseAcceleration:.40,returnSpeed:.22,returnAcceleration:.32}));
  return arcadeByTable.get(table);
 }
  throw RangeError('Unknown flipper profile');
}
const clamp = (value,low,high) => Math.min(high, Math.max(low,value));

export function rebound(ball,nx,ny,restitution,surfaceX=0,surfaceY=0) {
  const approach = (ball.vx-surfaceX)*nx + (ball.vy-surfaceY)*ny;
  if (approach >= 0) return 0;
  ball.vx -= (1+restitution)*approach*nx;
  ball.vy -= (1+restitution)*approach*ny;
  return -approach;
}

// Project to the nearest point on a rounded segment. The contact surface
// interpolates from a stationary pivot to the moving tip of a bat.
export function capsule(ball,x,y,tx,ty,thickness,tipVX=0,tipVY=0,restitution=.81) {
  const dx = tx-x, dy = ty-y;
  const t = clamp(((ball.x-x)*dx+(ball.y-y)*dy)/(dx*dx+dy*dy),0,1);
  const rx = ball.x-(x+t*dx), ry = ball.y-(y+t*dy), d2 = rx*rx+ry*ry;
  const reach = ball.r+thickness;
  if (d2 >= reach*reach) return 0;
  const distance = Math.sqrt(d2);
  const nx = distance ? rx/distance : 0, ny = distance ? ry/distance : -1;
  ball.x += nx*(reach-distance);
  ball.y += ny*(reach-distance);
  return rebound(ball,nx,ny,restitution,t*tipVX,t*tipVY);
}
function postContact(s,post,isBumper,trace,table) {
  const b = s.ball, dx = b.x-post.x, dy = b.y-post.y;
  const limit = b.r+post.r, d2 = dx*dx+dy*dy;
  if (d2 >= limit*limit) return;
  const d = Math.sqrt(d2), nx = d ? dx/d : 0, ny = d ? dy/d : -1;
  b.x = post.x+nx*limit;
  b.y = post.y+ny*limit;
  const beforeX=b.vx,beforeY=b.vy,energy=trace ? kineticEnergy(b) : 0;
  const impact = contactImpulse(b,nx,ny,isBumper ? 1 : .8,.015);
  if (impact && trace) emitContact(trace,b,isBumper?'bumper-rubber':'target',nx,ny,beforeX,beforeY,energy,{id:post.id});
  const hits = isBumper ? s.bumperTicks : s.targetTicks;
  if (!impact || s.tick-hits[post.id] < 8 || s.tilted) return;
  hits[post.id] = s.tick;
  if (isBumper) {
    const vx=b.vx,vy=b.vy,K=trace?kineticEnergy(b):0;
    const kick=table.machine?.bumperKick??2.2;
    b.vx += nx*kick;
    b.vy += ny*kick;
    if (trace) emitContact(trace,b,'bumper-coil',nx,ny,vx,vy,K,{id:post.id});
    award(s,'bumper',100,post.id);
    s.bonusBase += 25;
  } else hitTarget(s,post.id);
}
function railImpact(s,rail,impact,nx,ny,trace) {
  const b=s.ball;
  if (rail.kind === 'sling' && impact > .25 && !s.tilted) {
    const side = rail.a[0] < TABLE.width/2 ? 0 : 1;
    if (s.tick-s.slingTicks[side] >= 12) {
      s.slingTicks[side] = s.tick;
      const vx=b.vx,vy=b.vy,K=trace?kineticEnergy(b):0;
      b.vx += side ? -2.4 : 2.4;
      b.vy -= 2.8;
      if (trace) emitContact(trace,b,'sling-coil',nx,ny,vx,vy,K,{id:side});
      award(s,'sling',50,side);
    }
  } else if (impact > .8 && s.tick-s.railTick >= 4) {
    s.railTick = s.tick;
    s.events.push({type:'rail',impact});
  }
}
function hardware(s,trace,table) {
  const b = s.ball;
  if (s.inShooter && b.x < table.shooter.gate.a[0]-10) {
    s.inShooter = false;
    if (s.armedShot) award(s,'skill',250);
    s.armedShot = false;
  }
  for (const p of table.bumpers) postContact(s,p,true,trace,table);
  for (const p of table.targets) postContact(s,p,false,trace,table);
  for (const sensor of table.rollovers) {
    const dx = b.x-sensor.x, dy = b.y-sensor.y;
    const bit = 1 << sensor.id;
    if (dx*dx+dy*dy < sensor.r*sensor.r) {
      if (!(s.sensorMask & bit) && !s.tilted) hitRollover(s,sensor.id);
      s.sensorMask |= bit;
    } else s.sensorMask &= ~bit;
  }
}
// Preserve the historical positional trace API. A string is an explicit profile,
// never a trace callback; the options form avoids optional-argument ambiguity.
export function resolveStepOptions(traceOrOptions,profile) {
  let trace=traceOrOptions;
  if(typeof traceOrOptions==='string') {
    if(profile!==undefined) throw TypeError('Duplicate flipper profile');
    profile=traceOrOptions;trace=undefined;
  } else if(traceOrOptions && typeof traceOrOptions==='object') {
    if(profile!==undefined) throw TypeError('Duplicate flipper profile');
    const descriptors=Object.getOwnPropertyDescriptors(traceOrOptions);
    if(![Object.prototype,null].includes(Object.getPrototypeOf(traceOrOptions)) ||
        Reflect.ownKeys(descriptors).some(k=>!['trace','profile'].includes(k)||!Object.hasOwn(descriptors[k],'value')))
      throw TypeError('Invalid step options');
    trace=descriptors.trace?.value;profile=descriptors.profile?.value;
  }
  if(trace!==undefined && typeof trace!=='function') throw TypeError('Trace must be a callback');
  if(profile===undefined) profile='precision';
  const tuning=flipperMechanics(profile);
  return {trace,profile,tuning};
}

function advanceFlipper(s,i,held,tuning) {
  const f=s.flippers[i],span=f.active-f.rest;
  const goal=held ? 1 : 0;
  let omega=0;
  if (f.lift !== goal || f.omega !== 0) {
    if (held && !f.lift && !f.omega) s.events.push({type:'flip',id:i});
    const target=held ? tuning.riseSpeed : -tuning.returnSpeed;
    const dv=(held ? tuning.riseAcceleration : tuning.returnAcceleration)*DT;
    const rate=f.omega/span;
    const lift=clamp(f.lift+(rate+clamp(target-rate,-dv,dv))*DT,0,1);
    omega=span*(lift-f.lift)/DT;
    f.omega=lift===goal ? 0 : omega;
    f.lift=lift;
    f.angle=f.rest+span*lift;
    f.tx=f.x+f.length*Math.cos(f.angle);
    f.ty=f.y+f.length*Math.sin(f.angle);
  }
  return omega;
}
function flipperContact(s,i,omega,trace,tuning=M) {
  if (s.phase !== 'playing' || s.ball.layer!=='field') return;
  const f=s.flippers[i],b=s.ball;
  const dx=f.tx-f.x,dy=f.ty-f.y;
  const t=clamp(((b.x-f.x)*dx+(b.y-f.y)*dy)/(f.length*f.length),0,1);
  const cx=f.x+t*dx,cy=f.y+t*dy,rx=b.x-cx,ry=b.y-cy;
  const d2=rx*rx+ry*ry,R=b.r+f.r;
  if (d2>=R*R) return;
  const distance=Math.sqrt(d2);
  const nx=distance?rx/distance:0,ny=distance?ry/distance:-1;
  b.x=cx+nx*R;b.y=cy+ny*R;
  const qx=t*dx+nx*f.r,qy=t*dy+ny*f.r;
  const vx=b.vx,vy=b.vy,energy=trace?kineticEnergy(b):0;
  const impact=contactImpulse(b,nx,ny,tuning.batRestitution,tuning.batFriction,-omega*qy,omega*qx);
  if (!impact) return;
  if (trace) emitContact(trace,b,'flipper',nx,ny,vx,vy,energy,
    {id:i,fraction:t,angle:f.angle,omega,penetration:R-distance});
  if (impact>.8 && s.tick-f.hitTick>=5) {
    f.hitTick=s.tick;
    s.events.push({type:'bat-contact',id:i,impact});
  }
}
function moveFlipper(s,i,held,trace,tuning) {
  flipperContact(s,i,advanceFlipper(s,i,held,tuning),trace,tuning);
}
function limitSpeed(b,trace) {
  const speed2 = b.vx*b.vx+b.vy*b.vy;
  if (speed2 > MAX_SPEED*MAX_SPEED) {
    const vx=b.vx,vy=b.vy,energy=trace?kineticEnergy(b):0;
    const scale = MAX_SPEED/Math.sqrt(speed2);
    b.vx *= scale;
    b.vy *= scale;
    if (trace) emitContact(trace,b,'speed-limit',-b.vx/MAX_SPEED,-b.vy/MAX_SPEED,vx,vy,energy);
  }
}
export function physicsTick(s,left,right,traceOrOptions,profile) {
  const options=resolveStepOptions(traceOrOptions,profile),trace=options.trace;
  const table=tableForState(s),tuning=flipperMechanics(options.profile,table),material=table.mechanics;
  const b = s.ball;
  const onRail=(rail,impact,nx,ny)=>railImpact(s,rail,impact,nx,ny,trace);
  for (let i=0; i<SUBSTEPS; i++) {
    if (s.phase==='playing' && b.layer!=='field') {
      stepRoute(s,DT,trace);
    } else if (s.phase === 'playing') {
      const oldX=b.x,oldY=b.y;
      // Limit displacement BEFORE contacts as well as after bat accelerations.
      rollVelocity(b,DT,material.gravity,material);
      limitSpeed(b,trace);
      advanceRails(b,DT,tableRails(table,s.inShooter),trace,onRail,material);
      hardware(s,trace,table);
      tryEnterRoute(s,oldX,oldY);
    }
    for(let i=0;i<s.flippers.length;i++)moveFlipper(s,i,((s.flippers[i].control??i)?right:left)&&!s.tilted,trace,tuning);
    if(b.layer==='field')limitSpeed(b,trace);
    if ((!s.inShooter && b.y > TABLE.drainY) || b.y > TABLE.height+b.r) return true;
  }
  return false;
}

// E8-MULTI-001. Legacy integration order is retained above. The shared bats
// advance once per substep; every live ball uses the moving-capsule contact.
const SLOT_FIELDS=['inShooter','armedShot','sensorMask','orbitStart','orbitTick','orbitMiddle'];
export function selectMultiBall(s,slot) {
  s.ball=slot.ball;
  for(const key of SLOT_FIELDS)s[key]=slot[key];
}
function storeMultiBall(s,slot) {
  for(const key of SLOT_FIELDS)slot[key]=s[key];
}
export const BALL_RESTITUTION=.90;
// Equal masses, symmetric separation, deterministic axis at coincidence.
// Separating pairs receive no impulse; elevated layers are isolated.
export function collideBalls(a,b) {
  if(a.layer!=='field'||b.layer!=='field')return 0;
  const dx=b.x-a.x,dy=b.y-a.y,reach=a.r+b.r,d2=dx*dx+dy*dy;
  if(d2>=reach*reach)return 0;
  const d=Math.sqrt(d2),nx=d?dx/d:1,ny=d?dy/d:0;
  const correction=(reach-d)/2;
  a.x-=nx*correction;a.y-=ny*correction;
  b.x+=nx*correction;b.y+=ny*correction;
  const approach=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
  if(approach>=0)return 0;
  const impulse=-(1+BALL_RESTITUTION)*approach/2;
  a.vx-=impulse*nx;a.vy-=impulse*ny;
  b.vx+=impulse*nx;b.vy+=impulse*ny;
  return -approach;
}
export function physicsMultiTick(s,slots,left,right,profile) {
  const table=tableForState(s),tuning=flipperMechanics(profile,table),material=table.mechanics;
  const onRail=(rail,impact,nx,ny)=>railImpact(s,rail,impact,nx,ny);
  for(let i=0;i<SUBSTEPS;i++){
    for(const slot of slots){
      if(slot.status!=='live')continue;
      selectMultiBall(s,slot);s.phase='playing';
      const b=slot.ball;
      if(b.layer!=='field')stepRoute(s,DT);
      else {
        const oldX=b.x,oldY=b.y;
        rollVelocity(b,DT,material.gravity,material);limitSpeed(b);
        advanceRails(b,DT,tableRails(table,s.inShooter),undefined,onRail,material);
        hardware(s,undefined,table);
        if(!slots.some(other=>other!==slot&&other.status==='live'&&other.ball.layer!=='field'))
          tryEnterRoute(s,oldX,oldY);
      }
      storeMultiBall(s,slot);
    }
    for(let bat=0;bat<s.flippers.length;bat++){
      const omega=advanceFlipper(s,bat,((s.flippers[bat].control??bat)?right:left)&&!s.tilted,tuning);
      for(const slot of slots){
        if(slot.status!=='live')continue;
        selectMultiBall(s,slot);s.phase='playing';
        flipperContact(s,bat,omega,undefined,tuning);
      }
    }
    for(let a=0;a<slots.length;a++)for(let b=a+1;b<slots.length;b++){
      const first=slots[a],second=slots[b];
      if(first.status!=='live'||second.status!=='live'||first.inShooter||second.inShooter)continue;
      const impact=collideBalls(first.ball,second.ball);
      if(impact>.8)s.events.push({type:'multi-collision',impact,id:first.id,other:second.id});
    }
    for(const slot of slots){
      if(slot.status!=='live')continue;
      const b=slot.ball;
      if(b.layer==='field')limitSpeed(b);
      if((!slot.inShooter&&b.y>TABLE.drainY)||b.y>TABLE.height+b.r){
        slot.status='drained';s.events.push({type:'multi-ball-drain',id:slot.id});
      }
    }
  }
}
