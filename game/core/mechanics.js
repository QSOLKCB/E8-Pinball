// SPDX-License-Identifier: Apache-2.0
import {TABLE} from './table.js';

export const MAX_IMPACTS = 3;
const EPS = 1e-9;
const inertiaFactor = .4;
const material = TABLE.mechanics;
const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));

export function kineticEnergy(b) {
  const guided=b.layer==='ramp' || b.layer==='wire';
  const u=guided?b.pathV:b.vx, v=guided?b.lateralV:b.vy;
  return .5*(u*u+v*v + inertiaFactor*(b.r*(b.spin ?? 0))**2);
}

export function rollVelocity(b,dt,gravity=material.gravity,tuning=material) {
  const drag = 1-tuning.rollingDrag*dt;
  b.vx *= drag;
  b.vy = (b.vy+gravity*dt)*drag;
  b.spin = (b.spin ?? 0)*drag;
}

export function springSpeed(charge,tuning=material) {
  return Math.sqrt(tuning.springK)*(tuning.springPreload+charge);
}

// Unit mass. Tangential relative slip at the contact includes axial spin.
// Cancel slip up to the Coulomb impulse budget |Jt| <= mu * Jn.
export function contactImpulse(b,nx,ny,e,mu=0,surfaceX=0,surfaceY=0) {
  const rx=b.vx-surfaceX, ry=b.vy-surfaceY;
  const vn=rx*nx+ry*ny;
  if (vn>=0) return 0;
  const normal=-(1+e)*vn;
  const slip=-rx*ny+ry*nx-b.r*(b.spin ?? 0);
  const tangent=clamp(-slip/(1+1/inertiaFactor),-mu*normal,mu*normal);
  b.vx+=normal*nx-tangent*ny;
  b.vy+=normal*ny+tangent*nx;
  if (tangent) b.spin=(b.spin ?? 0)-tangent/(inertiaFactor*b.r);
  return -vn;
}

export function emitContact(trace,b,kind,nx,ny,vxIn,vyIn,energyBefore,details) {
  if (!trace) return;
  trace({kind,x:b.x-b.r*nx,y:b.y-b.r*ny,nx,ny,jx:b.vx-vxIn,jy:b.vy-vyIn,
    vxIn,vyIn,vxOut:b.vx,vyOut:b.vy,energyBefore,energyAfter:kineticEnergy(b),...details});
}

const prepared=new WeakMap();
function prepare(rails) {
  return rails.map(rail=>{
    const [ax,ay]=rail.a,[bx,by]=rail.b;
    const dx=bx-ax,dy=by-ay,length=Math.hypot(dx,dy);
    return {rail,ax,ay,bx,by,length,ux:dx/length,uy:dy/length,
      minX:Math.min(ax,bx)-rail.r,maxX:Math.max(ax,bx)+rail.r,
      minY:Math.min(ay,by)-rail.r,maxY:Math.max(ay,by)+rail.r};
  });
}
function capTime(x,y,vx,vy,r,best) {
  const approach=x*vx+y*vy;
  if (approach>=0) return Infinity;
  const speed2=vx*vx+vy*vy;
  const c=x*x+y*y-r*r;
  const discriminant=approach*approach-speed2*c;
  if (discriminant<=0) return Infinity;
  const time=c/(-approach+Math.sqrt(discriminant));
  return time>=-EPS && time<=best ? Math.max(0,time) : Infinity;
}

function collisionTime(b,g,maxTime) {
  const rx=b.x-g.ax,ry=b.y-g.ay,R=b.r+g.rail.r;
  const along=rx*g.ux+ry*g.uy, dist=ry*g.ux-rx*g.uy;
  const at=clamp(along,0,g.length);
  const dx=rx-at*g.ux,dy=ry-at*g.uy;
  if (dx*dx+dy*dy < (R-EPS)*(R-EPS)) return 0;
  const vn=b.vy*g.ux-b.vx*g.uy;
  if (dist*vn<0) {
    const time=(Math.sign(dist)*R-dist)/vn;
    if (time>=-EPS && time<=maxTime) {
      const end=along+time*(b.vx*g.ux+b.vy*g.uy);
      if (end>=0 && end<=g.length) return Math.max(0,time);
    }
  }
  return Math.min(capTime(rx,ry,b.vx,b.vy,R,maxTime),
    capTime(b.x-g.bx,b.y-g.by,b.vx,b.vy,R,maxTime));
}

// Drift through a list of rounded segments. Each hit consumes real remaining
// time. Equal TOIs retain the first table segment in definition order.
export function advanceRails(b,dt,rails,trace,onRail,tuning=material) {
  let geometry=prepared.get(rails);
  if (!geometry) {
    geometry=prepare(rails);
    if (Object.isFrozen(rails)) prepared.set(rails,geometry);
  }
  let remaining=dt;
  let count=0;
  while (remaining>EPS && count<MAX_IMPACTS) {
    const ex=b.x+remaining*b.vx,ey=b.y+remaining*b.vy;
    const left=Math.min(b.x,ex)-b.r,right=Math.max(b.x,ex)+b.r;
    const top=Math.min(b.y,ey)-b.r,bottom=Math.max(b.y,ey)+b.r;
    let first=null,best=remaining;
    for (const g of geometry) {
      if (right<g.minX || left>g.maxX || bottom<g.minY || top>g.maxY) continue;
      const time=collisionTime(b,g,best);
      if (time<=best && (!first || time<best-EPS)) { best=time; first=g; }
    }
    if (!first) { b.x=ex;b.y=ey;break; }
    b.x+=best*b.vx;b.y+=best*b.vy;
    remaining-=best;
    const g=first;
    const at=clamp((b.x-g.ax)*g.ux+(b.y-g.ay)*g.uy,0,g.length);
    const px=g.ax+at*g.ux,py=g.ay+at*g.uy;
    const dx=b.x-px,dy=b.y-py,d=Math.hypot(dx,dy);
    let nx=d>EPS?dx/d:-g.uy,ny=d>EPS?dy/d:g.ux;
    if (d<=EPS && nx*b.vx+ny*b.vy>0) { nx=-nx;ny=-ny; }
    const R=b.r+g.rail.r;
    b.x=px+nx*(R+2*EPS);b.y=py+ny*(R+2*EPS);
    const vx=b.vx,vy=b.vy,energy=trace?kineticEnergy(b):0;
    const impact=contactImpulse(b,nx,ny,g.rail.restitution ?? tuning.railRestitution,g.rail.friction ?? tuning.railFriction);
    if (impact && trace) emitContact(trace,b,g.rail.kind ?? 'rail',nx,ny,vx,vy,energy,
      {toi:dt-remaining,penetration:Math.max(0,R-d),fraction:at/g.length});
    if (impact && onRail) onRail(g.rail,impact,nx,ny);
    count++;
  }
  return count;
}
