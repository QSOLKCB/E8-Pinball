// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createGame,stepGame} from '../game/core/game.js';

function inlaneShot(side,delay) {
  const left=side==='left', s=createGame();
  s.phase='playing';s.inShooter=false;
  Object.assign(s.ball,{x:left?52:258,y:left?356:362,vy:1.4});
  const initial={...s.ball},events=[];
  let contact=null;
  for(let i=0;i<350 && s.phase==='playing';i++) {
    const down=delay!==null && i>=delay && i<delay+17;
    stepGame(s,down ? (left?1:2) : 0,h=>{
      if(!contact && h.kind==='flipper' && h.omega*(left?-1:1)>.001)
        contact={tick:s.tick,fraction:h.fraction,angle:h.angle,omega:h.omega,
          vxIn:h.vxIn,vyIn:h.vyIn,vxOut:h.vxOut,vyOut:h.vyOut};
    });
    for(const e of s.events) {
      if(['ramp-entry','ascent','wire-entry','wire-exit','ramp-rollback'].includes(e.type))
        events.push({tick:s.tick,type:e.type});
    }
    if(events.some(e=>e.type==='wire-exit'||e.type==='ramp-rollback'))break;
  }
  return {side,initial,delay,pressTicks:17,contact,events};
}

test('a true bat shot reaches the mouth from each inlane across nine consecutive right timings',()=>{
  const samples=[];
  function check(side,delay) {
    const sample=inlaneShot(side,delay);
    assert.deepEqual(sample,inlaneShot(side,delay));
    samples.push(sample);
    return sample;
  }
  for(const [side,delay] of [['left',78],...Array.from({length:9},(_,i)=>['right',61+i])]){
    const {contact,events}=check(side,delay);
    assert(contact && contact.tick>delay);
    assert.deepEqual(events.map(e=>e.type),['ramp-entry','ascent','wire-entry','wire-exit']);
    assert(events[0].tick>contact.tick);
  }
  const miss=check('right',77);
  assert(miss.contact);
  assert.deepEqual(miss.events.map(e=>e.type),['ramp-entry','ramp-rollback']);
  for(const side of ['left','right'])assert.deepEqual(check(side,null).events,[]);
  if(process.env.E8_RAMP_SHOT_EVIDENCE)writeFileSync(process.env.E8_RAMP_SHOT_EVIDENCE,
    JSON.stringify({schemaVersion:1,hz:120,samples},null,2)+'\n');
});
