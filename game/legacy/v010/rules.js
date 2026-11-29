// SPDX-License-Identifier: Apache-2.0
import {ROOTS} from './e8.js';

export function ruleState() {
  return {score:0, litMask:0, rootCount:0, lastRoot:-1, banks:0, multiplier:1,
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
export function hitTarget(s,id) {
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
    s.objective = 'Sweep the upper orbit for Gosset';
  }
}
export function hitRollover(s,id) {
  award(s,'rollover',125,id);
  if (id === 2) { s.orbitMiddle = true; return; }
  if (s.orbitStart !== -1 && s.orbitStart !== id && s.orbitMiddle && s.tick-s.orbitTick < 360) {
    award(s,'orbit',750,id);
    root(s);
    if (s.jackpotLit) {
      award(s,'jackpot',5000*s.multiplier);
      s.jackpotLit = false;
      s.objective = 'Light the eight dimensions';
    }
  }
  s.orbitStart = id;
  s.orbitTick = s.tick;
  s.orbitMiddle = false;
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
