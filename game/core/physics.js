// SPDX-License-Identifier: Apache-2.0
// Adapted from QSOLKCB/Games2 pinball/src/world.js. See NOTICE and engine receipt.
import {TABLE} from './table.js';
import {award,hitTarget,hitRollover} from './rules.js';

export const SUBSTEPS = 3;
const DT = 1 / SUBSTEPS;
const MAX_SPEED = 11;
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
function railContact(b,rail) {
  return capsule(b,rail.a[0],rail.a[1],rail.b[0],rail.b[1],rail.r);
}
function postContact(s,post,isBumper) {
  const b = s.ball, dx = b.x-post.x, dy = b.y-post.y;
  const limit = b.r+post.r, d2 = dx*dx+dy*dy;
  if (d2 >= limit*limit) return;
  const d = Math.sqrt(d2), nx = d ? dx/d : 0, ny = d ? dy/d : -1;
  b.x = post.x+nx*limit;
  b.y = post.y+ny*limit;
  const impact = rebound(b,nx,ny,isBumper ? 1 : .8);
  const hits = isBumper ? s.bumperTicks : s.targetTicks;
  if (!impact || s.tick-hits[post.id] < 8 || s.tilted) return;
  hits[post.id] = s.tick;
  if (isBumper) {
    b.vx += nx*2.2;
    b.vy += ny*2.2;
    award(s,'bumper',100,post.id);
    s.bonusBase += 25;
  } else hitTarget(s,post.id);
}
function hardware(s) {
  const b = s.ball;
  for (const rail of TABLE.rails) {
    const impact = railContact(b,rail);
    if (rail.kind === 'sling' && impact > .25 && !s.tilted) {
      const side = rail.a[0] < TABLE.width/2 ? 0 : 1;
      if (s.tick-s.slingTicks[side] >= 12) {
        s.slingTicks[side] = s.tick;
        b.vx += side ? -2.4 : 2.4;
        b.vy -= 2.8;
        award(s,'sling',50,side);
      }
    } else if (impact > .8 && s.tick-s.railTick >= 4) {
      s.railTick = s.tick;
      s.events.push({type:'rail',impact});
    }
  }
  if (s.inShooter && b.x < TABLE.shooter.gate.a[0]-10) {
    s.inShooter = false;
    if (s.armedShot) award(s,'skill',250);
    s.armedShot = false;
  }
  if (!s.inShooter) railContact(b,TABLE.shooter.gate);
  for (const p of TABLE.bumpers) postContact(s,p,true);
  for (const p of TABLE.targets) postContact(s,p,false);
  for (const sensor of TABLE.rollovers) {
    const dx = b.x-sensor.x, dy = b.y-sensor.y;
    const bit = 1 << sensor.id;
    if (dx*dx+dy*dy < sensor.r*sensor.r) {
      if (!(s.sensorMask & bit) && !s.tilted) hitRollover(s,sensor.id);
      s.sensorMask |= bit;
    } else s.sensorMask &= ~bit;
  }
}
function moveFlipper(s,i,held) {
  const f = s.flippers[i];
  const lift = clamp(f.lift + (held ? .18 : -.085)*DT,0,1);
  if (lift === f.lift) {
    if (s.phase === 'playing') capsule(s.ball,f.x,f.y,f.tx,f.ty,f.r,0,0,.69);
    return;
  }
  if (held && !f.lift) s.events.push({type:'flip',id:i});
  const oldX = f.tx, oldY = f.ty;
  f.lift = lift;
  f.angle = f.rest+(f.active-f.rest)*lift;
  f.tx = f.x+f.length*Math.cos(f.angle);
  f.ty = f.y+f.length*Math.sin(f.angle);
  if (s.phase === 'playing') capsule(s.ball,f.x,f.y,f.tx,f.ty,f.r,(f.tx-oldX)/DT,(f.ty-oldY)/DT,.69);
}
function limitSpeed(b) {
  const speed2 = b.vx*b.vx+b.vy*b.vy;
  if (speed2 > MAX_SPEED*MAX_SPEED) {
    const scale = MAX_SPEED/Math.sqrt(speed2);
    b.vx *= scale;
    b.vy *= scale;
  }
}
export function physicsTick(s,left,right) {
  const b = s.ball;
  for (let i=0; i<SUBSTEPS; i++) {
    if (s.phase === 'playing') {
      // Limit displacement BEFORE contacts as well as after bat accelerations.
      b.vy += .033*DT;
      const drag = 1 - .00012*DT;
      b.vx *= drag;
      b.vy *= drag;
      limitSpeed(b);
      b.x += b.vx*DT;
      b.y += b.vy*DT;
      hardware(s);
    }
    moveFlipper(s,0,left && !s.tilted);
    moveFlipper(s,1,right && !s.tilted);
    limitSpeed(b);
    if ((!s.inShooter && b.y > TABLE.drainY) || b.y > TABLE.height+b.r) return true;
  }
  return false;
}
