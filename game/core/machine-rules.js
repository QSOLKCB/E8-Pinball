// SPDX-License-Identifier: Apache-2.0
import {tableForState} from './tables.js';
import {award} from './rules.js';
export function createMachineProgress(){return {mask:0,count:0,deadline:-1,completed:0,bonus:0};}
function reset(p){p.mask=0;p.count=0;p.deadline=-1;}
export function advanceMachine(s){
 const p=s.machine;if(!p)return;
 const rule=tableForState(s).machine.mission,events=s.events.slice();
 if(s.tilted||events.some(e=>['tilt','save','drain','over'].includes(e.type))){reset(p);return;}
 if(p.deadline!==-1&&s.tick>p.deadline)reset(p);
 if(s.phase!=='playing')return;
 for(const e of events){
  const type=rule.events.indexOf(e.type);
  if(type<0||(e.type==='wire-exit'&&e.eligible!==true))continue;
  const key=rule.kind==='types'?type:e.id;
  if(rule.kind!=='count'){
   if(!Number.isInteger(key)||key<0||key>7)continue;
   const bit=1<<(e.type==='symmetry'?Math.min(key,7-key):key);
   if(p.mask&bit)continue;p.mask|=bit;
  }
  if(p.deadline===-1)p.deadline=s.tick+rule.window;
  p.count++;
  if(p.count===rule.goal){p.completed++;p.bonus+=rule.points;award(s,'machine-award',rule.points,p.completed);reset(p);}
 }
}
export function machineStatus(s){
 if(!s.machine)return null;
 const r=tableForState(s).machine.mission,p=s.machine;
 return {name:r.name,description:r.description,progress:p.count,goal:r.goal,
  remaining:p.deadline===-1?null:Math.max(0,p.deadline-s.tick),completed:p.completed,bonus:p.bonus,points:r.points};
}
