// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceRails,contactImpulse,kineticEnergy,rollVelocity,springSpeed,MAX_IMPACTS} from '../game/core/mechanics.js';
import {createGame,stepGame} from '../game/core/game.js';
import {TABLE,validateTable} from '../game/core/table.js';

const near=(v,w,tol=1e-7)=>assert.ok(Math.abs(v-w)<=tol,`${v} vs ${w}`);
const wall={a:[70,0],b:[70,100],r:2,kind:'rail',restitution:.8,friction:0};
const ball=(x,y,vx,vy)=>({x,y,vx,vy,r:6,spin:0});
test('swept face and cap preserve remaining flight time even beyond a capsule diameter',()=>{
  const b=ball(25,20,110,12),log=[];
  advanceRails(b,1,[wall],r=>log.push(r));
  near(b.x,62-(110-37)*.8);near(b.y,32);
  assert.equal(log.length,1);near(log[0].toi,37/110);near(log[0].nx,-1);near(log[0].jy,0);
  const tip=ball(25,-4,110,0),edge=[];
  advanceRails(tip,.6,[wall],r=>edge.push(r));
  assert.equal(edge.length,1);near(edge[0].toi,(45-Math.sqrt(48))/110);
  near(edge[0].fraction,0);near(edge[0].ny,-.5);
});

test('equal-time corner resolves in stable table order within budget',()=>{
  const floor={...wall,a:[0,70],b:[100,70],kind:'bottom'};
  const b=ball(32,32,40,40),hits=[];
  const n=advanceRails(b,1,[wall,floor],h=>hits.push(h));
  assert.equal(n,2);assert(n<=MAX_IMPACTS);
  assert.deepEqual(hits.map(h=>h.kind),['rail','bottom']);
  near(b.vx,-32);near(b.vy,-32);
  for(const h of hits) {near(Math.hypot(h.nx,h.ny),1);assert(h.energyAfter<=h.energyBefore);}
});

test('resting overlap moves clear once without repeated scoring or impulse',()=>{
  const b=ball(64,30,0,0), ledger=[];
  for(let i=0;i<300;i++)advanceRails(b,1/3,[wall],h=>ledger.push(h));
  near(b.x,62);near(kineticEnergy(b),0);assert.equal(ledger.length,0);
});

test('Coulomb slip transfers spin and dissipates total energy',()=>{
  for(const spin of [-2,0,2]){
    const b=ball(0,0,-8,5);b.spin=spin;
    const before=kineticEnergy(b),slip=b.vy-b.r*b.spin;
    const impact=contactImpulse(b,1,0,.81,.07);
    near(impact,8);assert(kineticEnergy(b)<=before);
    assert(Math.abs(b.vy-b.r*b.spin)<Math.abs(slip));
  }
});
test('flat rolling drag dissipates energy while preload maps all fifty strengths monotonically',()=>{
  const b=ball(0,0,2,-3);b.spin=.2;
  const before=kineticEnergy(b);rollVelocity(b,1/3,0);
  assert(kineticEnergy(b)<before);
  let prev=0;
  for(let ticks=1;ticks<=50;ticks++){
    const speed=springSpeed(ticks/50);assert(speed>prev);
    near(speed,6.6+3.5*ticks/50);prev=speed;
  }
});
test('mechanical data rejects invalid parameters and physical state identifies failing tick',()=>{
  for(const key of ['riseSpeed','returnAcceleration','rollingDrag','batFriction','springPreload']){
    for(const bad of [-1,NaN,Infinity,999]) {
      const t=structuredClone(TABLE);t.mechanics[key]=bad;assert.throws(()=>validateTable(t),/mechanical/);
    }
  }
  for(const change of [t=>t.rails[0].friction=-.1,t=>t.rails[1].restitution=1.1,
    t=>t.shooter.gate.friction=NaN,t=>t.flippers[0].active=t.flippers[0].rest,t=>t.flippers[1].active=12]) {
    const t=structuredClone(TABLE);change(t);assert.throws(()=>validateTable(t));
  }
  for(const key of ['x','y','vx','vy','spin','z']){
    const s=createGame();s.ball[key]=NaN;assert.throws(()=>stepGame(s,0),/tick 0/);
  }
  const s=createGame();s.ball.layer='missing';assert.throws(()=>stepGame(s),/tick 0/);
  s.ball.layer='field';s.flippers[1].omega=Infinity;assert.throws(()=>stepGame(s),/flipper/);
});
test('both raised flippers trap an incoming slow feed and release it toward the tip',()=>{
  for (const [mask,x] of [[1,65],[2,220]]) {
    const s=createGame();
    for(let i=0;i<12;i++)stepGame(s,mask);
    s.phase='playing';s.inShooter=false;
    Object.assign(s.ball,{x,y:368,vy:.3});
    for(let i=0;i<475;i++)stepGame(s,mask);
    assert.equal(s.phase,'playing');assert(Math.hypot(s.ball.vx,s.ball.vy)<.15);
    const trappedX=s.ball.x;
    for(let i=0;i<100;i++)stepGame(s,0);
    assert.equal(s.phase,'playing');
    assert((s.ball.x-trappedX)*(mask===1?1:-1)>35);
  }
});

test('seed 9 heel feed first strikes the inlane guide covering that part of the bat',()=>{
  const s=createGame(9);s.phase='playing';s.inShooter=false;
  Object.assign(s.ball,{x:230.05748851558457,y:409.2834239953985,vx:2.9713428817539986,vy:6.667600518550945});
  const hits=[];stepGame(s,2,h=>hits.push(h));
  assert.equal(hits[0].kind,'return');assert(hits[0].vyOut<0);
});
