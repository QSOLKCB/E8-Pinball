// SPDX-License-Identifier: Apache-2.0
// Adapted from QSOLKCB/Games2 pinball/src/world.js. See NOTICE and engine receipt.
import {validateRouteBall,routeCoordinates,nudgeRoute} from './route.js';
import {expireRouteRules,resetRouteRules} from './rules.js';
import {TABLE} from './table.js';
import {getTable,tableForState,bindPracticeTable} from './tables.js';
import {createMachineProgress,advanceMachine} from './machine-rules.js';
import {kineticEnergy,emitContact,springSpeed} from './mechanics.js';
import {physicsTick,resolveStepOptions,MAX_FLIPPER_OMEGA} from './physics.js';
import {ruleState,settleBall} from './rules.js';
export {TABLE};
export const HZ = 120;
export const INPUT = Object.freeze({LEFT:1,RIGHT:2,PLUNGER:4,NUDGE_LEFT:8,NUDGE_RIGHT:16,CANCEL:32});
const shooterBall = (table=TABLE) => ({x:table.shooter.x,y:table.shooter.y,vx:0,vy:0,r:table.ballRadius,spin:0,layer:'field',z:0,...routeCoordinates()});

export function createGame(seed=1,tableId=TABLE.id) {
  return initialGame(seed,getTable(tableId));
}
export function createPracticeGame(seed,table){
  if(table?.id!=='foundry-machine'||!Object.isFrozen(table))throw Error('Invalid practice table');
  return bindPracticeTable(initialGame(seed,table),table);
}
function initialGame(seed,table){
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('Invalid seed');
  return {tick:0,seed,phase:'shooter',ballNumber:1,ball:shooterBall(table),charge:0,chargeTicks:0,
    inShooter:true,armedShot:false,saveAvailable:true,saveTicks:0,tilted:false,tiltHeat:0,
    lastNudge:-240,previousMask:0,sensorMask:0,events:[],railTick:-10,
    bumperTicks:Array(table.bumpers.length).fill(-20),targetTicks:Array(8).fill(-20),slingTicks:[-20,-20],
    flippers:table.flippers.map(f => ({...f,angle:f.rest,lift:0,omega:0,hitTick:-10,
      tx:f.x+f.length*Math.cos(f.rest),ty:f.y+f.length*Math.sin(f.rest)})),
    ...ruleState(),...(table===TABLE?{}:{tableId:table.id,machine:createMachineProgress()})};
}

function drain(s) {
  resetRouteRules(s);
  const saved = !s.tilted && s.saveAvailable && s.saveTicks > 0;
  if (saved) {
    s.saveAvailable = false;
    s.events.push({type:'save'});
  } else {
    settleBall(s);
    s.events.push({type:'drain',id:s.ballNumber});
  }
  if (!saved && s.ballNumber === 3) {
    s.phase = 'over';
    s.events.push({type:'over'});
    return;
  }
  if (!saved) s.ballNumber++;
  s.phase = 'shooter';
  s.ball = shooterBall(tableForState(s));
  s.charge = s.chargeTicks = s.sensorMask = s.saveTicks = s.tiltHeat = 0;
  s.armedShot = s.tilted = false;
  s.inShooter = true;
  s.orbitStart = -1;
  s.orbitMiddle = false;
}
function nudge(s,mask,trace) {
  const presses = mask & ~s.previousMask & (INPUT.NUDGE_LEFT|INPUT.NUDGE_RIGHT);
  if (!presses || s.phase !== 'playing' || s.inShooter || s.tilted) return;
  s.tiltHeat += 1;
  if (s.tiltHeat > 2.6) {
    s.tilted = true;
    s.events.push({type:'tilt'});
  } else if (s.tick-s.lastNudge >= 240) {
    const direction = Number(!!(presses & INPUT.NUDGE_RIGHT))-Number(!!(presses & INPUT.NUDGE_LEFT));
    const vx=s.ball.vx,vy=s.ball.vy,K=trace?kineticEnergy(s.ball):0;
    if (s.ball.layer==='field') {
      s.ball.vx += direction*1.9;
      s.ball.vy -= 2.5;
    } else nudgeRoute(s.ball,direction*1.9,-2.5,tableForState(s));
    if (trace) emitContact(trace,s.ball,'nudge',0,-1,vx,vy,K);
    s.lastNudge = s.tick;
    s.events.push({type:'nudge'});
  }
}
export function validateMechanics(s) {
  const b=s.ball;
  if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.vx)
      || !Number.isFinite(b.vy) || !Number.isFinite(b.spin) || b.r!==tableForState(s).ballRadius
      ) throw Error('Invalid physical ball state at tick '+s.tick);
  validateRouteBall(b,s.tick,tableForState(s));
  if (!Number.isInteger(s.ballNumber) || s.ballNumber<1 || s.ballNumber>3) throw Error('Invalid ball stock at tick '+s.tick);
  for (const f of s.flippers) {
    if (!(f.lift>=0 && f.lift<=1 && Math.abs(f.omega)<=MAX_FLIPPER_OMEGA && Number.isFinite(f.angle)
        && Number.isFinite(f.tx) && Number.isFinite(f.ty))) throw Error('Invalid flipper state at tick '+s.tick);
  }
}
export function stepGame(s,mask=0,traceOrOptions,profile) {
  const options=resolveStepOptions(traceOrOptions,profile);
  const {trace}=options; // Validate all arguments before mutating state.
  if (!Number.isInteger(mask) || mask<0 || mask>63) throw new Error('Invalid input mask');
  validateMechanics(s);
  if (s.phase === 'over') return;
  s.tick++;
  s.events.length = 0;
  expireRouteRules(s);
  if (mask & INPUT.CANCEL) {
    s.charge = s.chargeTicks = s.previousMask = 0;
    mask &= ~INPUT.CANCEL;
  }
  if (s.saveTicks) s.saveTicks--;
  if (s.tiltHeat) s.tiltHeat = Math.max(0,s.tiltHeat-1/600);
  nudge(s,mask,trace);
  if (s.phase === 'shooter') {
    if (mask & INPUT.PLUNGER) {
      s.chargeTicks = Math.min(50,s.chargeTicks+1);
      s.charge = s.chargeTicks/50;
    } else if (s.chargeTicks) {
      s.ball.vy = -springSpeed(s.charge,tableForState(s).mechanics);
      if (trace) emitContact(trace,s.ball,'plunger',0,-1,0,0,0);
      s.armedShot = s.chargeTicks >= 21 && s.chargeTicks <= 31;
      s.charge = s.chargeTicks = 0;
      s.saveTicks = s.saveAvailable ? 600 : 0;
      s.phase = 'playing';
      s.events.push({type:'launch'});
    }
  }
  if (physicsTick(s,!!(mask&INPUT.LEFT),!!(mask&INPUT.RIGHT),trace,options.profile)) drain(s);
  s.previousMask = mask;
  advanceMachine(s);
}
