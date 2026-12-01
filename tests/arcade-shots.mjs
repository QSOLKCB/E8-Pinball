// SPDX-License-Identifier: Apache-2.0
// Full timing sweep through the production Arcade profile. Record every
// contact and route outcome, not only favorable trajectories.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createGame,stepGame,INPUT} from '../game/core/game.js';
import {stateDigest} from '../game/core/replay.js';
function trial(side,delay) {
  const s=createGame(1);
  s.phase='playing';s.inShooter=false;
  Object.assign(s.ball,{x:side===0?52:258,y:side===0?356:362,vx:0,vy:1.4});
  const initial=structuredClone(s),events=[],hits=[],inputs=[];
  let crossing=null,previous=0;
  try {
    while(s.phase==='playing' && s.tick<delay+300) {
      const mask=s.tick>=delay && s.tick<delay+17 ? (side===0?INPUT.LEFT:INPUT.RIGHT) : 0;
      if(mask!==previous){inputs.push([s.tick,mask]);previous=mask;}
      const y=s.ball.y;
      stepGame(s,mask,{profile:'arcade',trace:h=>{
        if(h.kind==='flipper'&&h.id===side&&Math.abs(h.omega)>.001)hits.push({...h,tick:s.tick});
      }});
      assert(Math.hypot(s.ball.vx,s.ball.vy)<=11+1e-9);
      assert([s.ball.x,s.ball.y,s.ball.vx,s.ball.vy].every(Number.isFinite));
      if(crossing===null&&y>=275&&s.ball.y<275)crossing=s.tick;
      for(const e of s.events)if(['ramp-entry','ascent','wire-exit','ramp-rollback'].includes(e.type))events.push([s.tick,e.type]);
    }
  } catch(error) {
    const file=process.env.E8_SHOT_FAILURE??'/tmp/e8-arcade-shot-first-failure.json';
    try{writeFileSync(file,JSON.stringify({side,delay,initial,inputs,tick:s.tick,state:s,error:String(error)},null,2),{flag:'wx'});}
    catch(e){if(e.code!=='EEXIST')throw e;}
    throw error;
  }
  return {side,delay,crossing,hits,events,digest:stateDigest(s)};
}
const samples=[];
for(let side=0;side<2;side++)for(let delay=25;delay<=145;delay++){
  const first=trial(side,delay);assert.deepEqual(first,trial(side,delay));samples.push(first);
}
const summary=[0,1].map(side=>{
  const rows=samples.filter(s=>s.side===side);
  return {side,contacts:rows.filter(r=>r.hits.length).length,crossings:rows.filter(r=>r.crossing!==null).length,
    ascents:rows.filter(r=>r.events.some(([,e])=>e==='ascent')).map(r=>r.delay),
    returns:rows.filter(r=>r.events.some(([,e])=>e==='wire-exit')).map(r=>r.delay)};
});
console.log(JSON.stringify({profile:'arcade',trials:samples.length,summary,samples},null,2));
for(const side of summary)assert(side.contacts>0&&side.crossings>0,'No reachable inlane shot for side '+side.side);
assert(summary.some(s=>s.returns.length>0),'No timed shot reaches the Gosset Return');
