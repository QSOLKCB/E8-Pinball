// SPDX-License-Identifier: Apache-2.0
import {ROOTS} from './e8.js';

export function ruleState() {
  return {ascents:0,returns:0,momentum:0,momentumUntil:-1,circuitUntil:-1,precisionTarget:-1,precisionUntil:-1,score:0, litMask:0, rootCount:0, lastRoot:-1, banks:0, multiplier:1,
    bonusBase:0, bonusPaid:0, jackpotLit:false, previousTarget:-1, previousTargetTick:-10000,
    orbitStart:-1, orbitTick:-10000, orbitMiddle:false, objective:'Light the eight dimensions'};
}

export function award(s,type,points,id) {
  s.score += points;
  s.events.push({type,points,...(id === undefined ? {} : {id})});
}
function root(s) {
  if (s.rootCount < ROOTS.length) {
    s.lastRoot = ((s.seed % ROOTS.length) + s.rootCount) % ROOTS.length;
    s.rootCount++;
  }
  s.bonusBase += 100;
}
export function updateObjective(s) {
  if (s.precisionUntil>=s.tick) s.objective='Precision · shoot dimension '+(s.precisionTarget+1);
  else if (s.circuitUntil>=s.tick) s.objective='Gosset return · shoot right bank or orbit';
  else s.objective=s.jackpotLit?'Sweep the upper orbit for Gosset':'Light the eight dimensions';
}
function completeCircuit(s,nextTarget) {
  if (s.circuitUntil<s.tick) return;
  s.circuitUntil=-1;
  award(s,'symmetry-circuit',1800);
  s.precisionTarget=nextTarget;
  s.precisionUntil=s.tick+480;
  updateObjective(s);
}

export function hitTarget(s,id) {
  if (s.precisionTarget===id && s.tick<=s.precisionUntil) {
    s.precisionUntil=s.precisionTarget=-1;
    award(s,'precision',1200);
    updateObjective(s);
  }
  if (id>=4) completeCircuit(s,(id+1)%8);
  award(s,'target',300,id);
  if (!(s.litMask & (1 << id))) {
    s.litMask |= 1 << id;
    root(s);
  }
  if (s.previousTarget >= 0 && s.tick - s.previousTargetTick < 720) {
    if (id === 7 - s.previousTarget) award(s,'symmetry',600,id);
    if (id === (s.previousTarget + 1) % 8) award(s,'sequence',450,id);
  }
  s.previousTarget = id;
  s.previousTargetTick = s.tick;
  if (s.litMask === 255) {
    award(s,'bank',2000);
    s.litMask = 0;
    s.banks++;
    s.multiplier = Math.min(8,s.multiplier+1);
    s.jackpotLit = true;
    updateObjective(s);
  }
}
export function hitRollover(s,id) {
  award(s,'rollover',125,id);
  if (id === 2) { s.orbitMiddle = true; return; }
  if (s.orbitStart !== -1 && s.orbitStart !== id && s.orbitMiddle && s.tick-s.orbitTick < 360) {
    award(s,'orbit',750,id);
    completeCircuit(s,0);
    root(s);
    if (s.jackpotLit) {
      award(s,'jackpot',5000*s.multiplier);
      s.jackpotLit = false;
      updateObjective(s);
    }
  }
  s.orbitStart = id;
  s.orbitTick = s.tick;
  s.orbitMiddle = false;
}
export function expireRouteRules(s) {
  if (s.tick===s.circuitUntil+1 || s.tick===s.precisionUntil+1) {
    if(s.tick>s.circuitUntil)s.circuitUntil=-1;
    if(s.tick>s.precisionUntil)s.precisionTarget=s.precisionUntil=-1;
    updateObjective(s);
  }
}
export function resetRouteRules(s) {
  s.momentum=0;
  s.circuitUntil=s.precisionUntil=s.precisionTarget=s.momentumUntil=-1;
  updateObjective(s);
}
export function settleBall(s) {
  s.bonusPaid = s.tilted ? 0 : s.bonusBase * s.multiplier;
  award(s,'bonus',s.bonusPaid);
  s.bonusBase = 0;
  s.multiplier = 1;
  s.previousTarget = -1;
  s.orbitStart = -1;
  s.orbitMiddle = false;
}
