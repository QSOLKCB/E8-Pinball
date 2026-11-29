// SPDX-License-Identifier: Apache-2.0
import {createGame,stepGame,INPUT} from './game.js';

// Fixed incoming feeds, identical for every input timing. Sample the first
// rising-bat contact and first crossing of the transverse scoring line.
export function timingShot(side,delay) {
  const s=createGame(1);
  s.phase='playing';s.inShooter=false;
  const left=side==='left';
  Object.assign(s.ball,{x:left?52:258,y:left?356:362,vx:0,vy:1.4});
  let contact=null, destination=null;
  const mask=left?INPUT.LEFT:INPUT.RIGHT;
  const observe=hit=>{
    if (!contact && hit.kind==='flipper' && hit.id===(left?0:1) && hit.omega*(left?-1:1)>.001)
      contact={...hit,tick:s.tick};
  };
  while (s.phase==='playing' && s.tick<delay+150) {
    const {x,y}=s.ball;
    stepGame(s,s.tick>=delay && s.tick<delay+17 ? mask : 0,observe);
    if (y>=275 && s.ball.y<275 && s.phase==='playing') {
      destination={x:x+(s.ball.x-x)*(275-y)/(s.ball.y-y),y:275};
      break;
    }
  }
  const shotAngle=contact ? Math.atan2(contact.vxOut,-contact.vyOut)*180/Math.PI : null;
  return {side,delay,contact,destination,shotAngle};
}

export function shotMap() {
  const samples=[];
  for (const side of ['left','right']) {
    for (let delay=25;delay<=145;delay++) samples.push(timingShot(side,delay));
  }
  return samples;
}
