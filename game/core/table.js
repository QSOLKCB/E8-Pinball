// SPDX-License-Identifier: Apache-2.0
// Lower return geometry and shooter proportions adapted from Games2 pinball/src/world.js.
function path(points, kind = 'rail') {
  return points.slice(1).map((b, i) => ({a: points[i], b, r: 2, kind}));
}

import {WEYL_ROUTE,validateRoute,mouthRails} from './route-geometry.js';

const definition = {
  route:WEYL_ROUTE,
  schemaVersion: 3, id: 'geometry-machine', revision: 3, width: 360, height: 494, drainY: 462,
  ballRadius: 6, shooter: {x: 331, y: 455, gate: {a: [309,29], b: [309,112], r: 1}},
  mechanics: {
    gravity: .033, rollingDrag: .00012, railRestitution: .81, railFriction: .025,
    batRestitution: .69, batFriction: .09, riseSpeed: .18, returnSpeed: .085,
    riseAcceleration: .16, returnAcceleration: .075, springK: 12.25, springPreload: 6.6/3.5,
  },
  rails: [
    ...mouthRails(WEYL_ROUTE),
    ...path([[12,128],[24,69],[64,32],[124,18],[266,18],[309,29],[350,70],[350,477]]),
    ...path([[12,128],[12,389],[23,432],[43,466]]),
    ...path([[309,112],[309,426],[301,464]], 'divider'),
    ...path([[33,343],[44,392],[111,415]], 'return'),
    ...path([[289,343],[280,391],[230,414]], 'return'),
    ...path([[43,289],[88,355]], 'sling'),
    ...path([[88,355],[54,332],[43,289]], 'return'),
    ...path([[279,289],[237,355]], 'sling'),
    ...path([[237,355],[270,332],[279,289]], 'return'),
  ],
  bumpers: [
    {id: 0, x: 103, y: 111, r: 21, label: 'I'},
    {id: 1, x: 216, y: 111, r: 21, label: 'II'},
    {id: 2, x: 160, y: 174, r: 22, label: 'III'},
  ],
  targets: Array.from({length: 8}, (_, id) => ({
    id, x: id < 4 ? 18 : 303, y: 140 + 37 * (id < 4 ? id : 7 - id),
    r: 6, label: String(id + 1),
  })),
  rollovers: [
    {id: 0, x: 49, y: 80, r: 16, label: 'L'},
    {id: 1, x: 273, y: 70, r: 16, label: 'R'},
    {id: 2, x: 147, y: 52, r: 17, label: 'Ω'},
  ],
  flippers: [
    {x: 96, y: 415, length: 65, r: 6, rest: .46, active: -.57},
    {x: 246, y: 415, length: 65, r: 6, rest: Math.PI-.46, active: Math.PI+.57},
  ],
};

export function validateTable(t) {
  const finite = Number.isFinite;
  const length = (value, max) => finite(value) && value > 0 && value <= max;
  if (!t || t.schemaVersion !== 3 || typeof t.id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(t.id)
      || !Number.isSafeInteger(t.revision) || t.revision < 1 || !length(t.width,2048)
      || !length(t.height,2048) || !length(t.drainY,t.height) || !length(t.ballRadius,32)) throw new Error('Invalid table header');
  validateRoute(t.route,t);
  const limits = {gravity:.1,rollingDrag:.01,railRestitution:1,railFriction:1,
    batRestitution:1,batFriction:1,riseSpeed:.5,returnSpeed:.5,riseAcceleration:.5,
    returnAcceleration:.5,springK:100,springPreload:5};
  for (const [name,upper] of Object.entries(limits)) {
    const value = t.mechanics?.[name];
    const allowZero = ['rollingDrag','railFriction','batFriction','railRestitution','batRestitution'].includes(name);
    if (!finite(value) || value > upper || value < 0 || (!allowZero && value === 0)) throw new Error('Invalid mechanical parameter '+name);
  }
  const point = (x,y) => finite(x) && finite(y) && x >= 0 && x <= t.width && y >= 0 && y <= t.height;
  function segment(s) {
    return s && [s.a,s.b].every(p => Array.isArray(p) && p.length === 2 && point(...p))
      && [s.friction,s.restitution].every(v=>v===undefined || (finite(v) && v>=0 && v<=1))
      && (s.a[0] !== s.b[0] || s.a[1] !== s.b[1]) && length(s.r,16);
  }
  if (!Array.isArray(t.rails) || !t.rails.length || t.rails.length > 128
      || !Array.from(t.rails).every(s => segment(s) && ['rail','divider','return','sling'].includes(s.kind))
      || !t.shooter || !point(t.shooter.x,t.shooter.y) || !segment(t.shooter.gate)) throw new Error('Invalid table rails');
  const collection=t.id!=='geometry-machine'&&t.revision>=2;
  if(collection&&(!Array.isArray(t.bumpers)||t.bumpers.length<2||t.bumpers.length>5))throw Error('Invalid bumper count');
  for (const [parts,count] of [[t.targets,8],[t.bumpers,collection?t.bumpers.length:3],[t.rollovers,3]]) {
    if (!Array.isArray(parts) || parts.length !== count || !Array.from(parts).every((p,i) => p && p.id === i
        && point(p.x,p.y) && length(p.r,64) && typeof p.label === 'string')) throw new Error('Invalid table hardware');
  }
  if (!Array.isArray(t.flippers) || (collection?(t.flippers.length<2||t.flippers.length>4):t.flippers.length!==2) || !Array.from(t.flippers).every(f => f && point(f.x,f.y)
      && length(f.length,t.width) && length(f.r,32) && finite(f.rest) && finite(f.active)
      && Math.abs(f.active-f.rest)>=.05 && Math.abs(f.active-f.rest)<=Math.PI/2)) throw new Error('Invalid flippers');
  if(collection){
    if(t.flippers.some((f,i)=>![0,1].includes(f.control)||(i<2&&f.control!==i)))throw Error('Invalid flipper control');
    const l=t.locks;
    if(!l||![2,3].includes(l.shots)||!length(l.radius,24)||l.radius<t.ballRadius||!Array.isArray(l.scoops)||l.scoops.length<1||l.scoops.length>2||!Array.isArray(l.pockets)||l.pockets.length!==2||!Array.isArray(l.releases)||l.releases.length!==2||![...l.scoops,...l.pockets,...l.releases].every(p=>point(p.x,p.y))||!l.releases.every(p=>finite(p.vx)&&finite(p.vy)&&Math.hypot(p.vx,p.vy)<=11))throw Error('Invalid lock hardware');
  }
  return t;
}

function freeze(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
export const TABLE = freeze(validateTable(definition));
