// SPDX-License-Identifier: Apache-2.0
import {TABLE,HZ,INPUT,createGame,validateMechanics} from './game.js';
import {physicsMultiTick,selectMultiBall,flipperMechanics,SUBSTEPS,MAX_IMPACTS,PHYSICS_VERSION,ARCADE_PHYSICS_VERSION,BALL_RESTITUTION} from './physics.js';
import {springSpeed} from './mechanics.js';
import {tableForState} from './tables.js';
import {advanceMachine} from './machine-rules.js';
import {routeCoordinates,nudgeRoute} from './route.js';
import {award,expireRouteRules,resetRouteRules,settleBall} from './rules.js';
import {stateDigest} from './replay.js';

export const MULTI_VERSION='0.5.0';
export const MULTI_RULES='multiball-madness-1';
export const MAX_MULTI_TICKS=HZ*3600;
export const LOCK_SHOTS=2;
export const LOCK_RADIUS=12;
export const LOCK_SCOOPS=Object.freeze(TABLE.rollovers.slice(0,2).map(({x,y})=>Object.freeze({x,y})));
const pockets=Object.freeze([{x:25,y:32},{x:43,y:32}].map(Object.freeze));
const releases=Object.freeze([{x:49,y:94,vx:1.2,vy:2.4},{x:70,y:93,vx:2.1,vy:2.8}].map(Object.freeze));
const originalLocks=Object.freeze({shots:LOCK_SHOTS,radius:LOCK_RADIUS,scoops:LOCK_SCOOPS,pockets,releases});
export const lockGeometry=(table=TABLE)=>table.locks??originalLocks;
const bitCount=n=>{let count=0;while(n){n&=n-1;count++;}return count;};
const live=m=>m.slots.filter(slot=>slot.status==='live');
const locked=m=>m.slots.filter(slot=>slot.status==='locked');
const ready=m=>m.slots.find(slot=>slot.status==='ready');
function newSlot(s) {
  return {id:s.multi.nextId++,status:'ready',ball:createGame(s.seed,s.tableId).ball,
    inShooter:true,armedShot:false,sensorMask:0,orbitStart:-1,orbitTick:-10000,orbitMiddle:false};
}
function syncView(s) {
  const slot=ready(s.multi)??live(s.multi)[0]??locked(s.multi)[0];
  if(slot)selectMultiBall(s,slot);
  if(s.phase!=='over')s.phase=ready(s.multi)?'shooter':'playing';
}
function configure(profile){
  flipperMechanics(profile);
  return {physicsVersion:profile==='arcade'?ARCADE_PHYSICS_VERSION:PHYSICS_VERSION,
    rulesVersion:MULTI_RULES,hz:HZ,substeps:SUBSTEPS,maxImpacts:MAX_IMPACTS,
    railSolver:'swept-capsule-v1',ballSolver:'equal-mass-ground-substep-1',ballRestitution:BALL_RESTITUTION};
}
const revision=profile=>profile==='arcade'?8:7;
export function createMultiGame(seed=1,profile='arcade',tableId=TABLE.id){
  configure(profile);
  const s=createGame(seed,tableId);
  s.multi={profile,slots:[],nextId:1,lockMask:0,active:false,starts:0,jackpots:0,collisions:0,locks:0};
  s.multi.slots.push(newSlot(s));syncView(s);
  return s;
}
export function multiStatus(s){
  const m=s.multi;
  if(!m)return null;
  const table=tableForState(s),required=lockGeometry(table).shots;
  return {balls:live(m).length,locked:locked(m).length,ready:!!ready(m),active:m.active,
    armed:bitCount(m.lockMask)>=required,targets:Math.min(required,bitCount(m.lockMask)),...(table===TABLE?{}:{required}),
    starts:m.starts,jackpots:m.jackpots,collisions:m.collisions,locks:m.locks};
}
function resetSlot(slot,position,status) {
  Object.assign(slot.ball,{...routeCoordinates(),layer:'field',z:0,spin:0,vx:0,vy:0,...position});
  Object.assign(slot,{status,inShooter:false,armedShot:false,sensorMask:0,orbitStart:-1,orbitTick:-10000,orbitMiddle:false});
}
function launch(s,slot){
  const m=s.multi;
  slot.status='live';
  slot.ball.vy=-springSpeed(s.charge,tableForState(s).mechanics);
  slot.armedShot=s.chargeTicks>=21&&s.chargeTicks<=31;
  s.charge=s.chargeTicks=0;
  if(!locked(m).length&&!m.active)s.saveTicks=s.saveAvailable?600:0;
  s.events.push({type:'launch',id:slot.id});
  const captive=locked(m);
  if(captive.length===2){
    captive.forEach((ball,i)=>resetSlot(ball,lockGeometry(tableForState(s)).releases[i],'live'));
    m.active=true;m.starts++;m.lockMask=0;
    award(s,'multi-start',1000);
  }
}
function nudge(s,mask){
  const slots=live(s.multi).filter(slot=>!slot.inShooter);
  const presses=mask&~s.previousMask&(INPUT.NUDGE_LEFT|INPUT.NUDGE_RIGHT);
  if(!presses||!slots.length||s.tilted)return;
  s.tiltHeat+=1;
  if(s.tiltHeat>2.6){s.tilted=true;s.events.push({type:'tilt'});return;}
  if(s.tick-s.lastNudge<240)return;
  const dx=(Number(!!(presses&INPUT.NUDGE_RIGHT))-Number(!!(presses&INPUT.NUDGE_LEFT)))*1.9;
  for(const {ball:b} of slots){
    if(b.layer==='field'){b.vx+=dx;b.vy-=2.5;}else nudgeRoute(b,dx,-2.5,tableForState(s));
  }
  s.lastNudge=s.tick;s.events.push({type:'nudge'});
}
function capture(s){
  const m=s.multi,slots=live(m),captive=locked(m);
  const lock=lockGeometry(tableForState(s));
  if(s.tilted||m.active||ready(m)||slots.length!==1||captive.length>=2||bitCount(m.lockMask)<lock.shots)return;
  const slot=slots[0],b=slot.ball;
  if(slot.inShooter||b.layer!=='field'||!lock.scoops.some(p=>(b.x-p.x)**2+(b.y-p.y)**2<=lock.radius**2))return;
  resetSlot(slot,lock.pockets[captive.length],'locked');
  m.lockMask=0;m.locks++;award(s,'multi-lock',500,captive.length+1);
  m.slots.push(newSlot(s));
}
function settle(s){
  const m=s.multi;
  resetRouteRules(s);
  const saved=!s.tilted&&s.saveAvailable&&s.saveTicks>0;
  if(saved){s.saveAvailable=false;s.events.push({type:'save'});}
  else {settleBall(s);s.events.push({type:'drain',id:s.ballNumber});}
  m.lockMask=0;m.active=false;m.slots.length=0;
  if(!saved&&s.ballNumber===3){s.phase='over';s.events.push({type:'over'});return;}
  if(!saved)s.ballNumber++;
  s.phase='shooter';s.charge=s.chargeTicks=s.saveTicks=s.tiltHeat=0;
  s.tilted=false;m.slots.push(newSlot(s));syncView(s);
}
export function stepMulti(s,mask=0){
  if(!Number.isInteger(mask)||mask<0||mask>63)throw RangeError('Invalid input mask');
  if(s.phase==='over')return;
  const m=s.multi;
  flipperMechanics(m.profile);
  for(const slot of m.slots){selectMultiBall(s,slot);validateMechanics(s);}
  syncView(s);
  s.tick++;s.events.length=0;expireRouteRules(s);
  if(mask&INPUT.CANCEL){s.charge=s.chargeTicks=s.previousMask=0;mask&=~INPUT.CANCEL;}
  if(s.saveTicks)s.saveTicks--;
  if(s.tiltHeat)s.tiltHeat=Math.max(0,s.tiltHeat-1/600);
  nudge(s,mask);
  const slot=ready(m);
  if(slot){
    if(mask&INPUT.PLUNGER){s.chargeTicks=Math.min(50,s.chargeTicks+1);s.charge=s.chargeTicks/50;}
    else if(s.chargeTicks)launch(s,slot);
  }
  physicsMultiTick(s,m.slots,!!(mask&INPUT.LEFT),!!(mask&INPUT.RIGHT),m.profile);
  const wasActive=m.active;
  for(const e of s.events.slice()){
    if(e.type==='multi-collision')m.collisions++;
    if(s.tilted)continue;
    if(wasActive&&(e.type==='orbit'||(e.type==='wire-exit'&&e.eligible===true))){
      m.jackpots++;award(s,'multi-jackpot',e.type==='orbit'?2500:5000);
    }else if(!wasActive&&e.type==='target'&&Number.isInteger(e.id)&&e.id>=0&&e.id<8)m.lockMask|=1<<e.id;
  }
  m.slots=m.slots.filter(b=>b.status!=='drained');
  if(m.active&&live(m).length<=1){m.active=false;m.lockMask=0;s.events.push({type:'multi-end'});}
  capture(s);
  if(!ready(m)&&!live(m).length)settle(s);
  else syncView(s);
  s.previousMask=mask;
  advanceMachine(s);
}

export function createMultiRecorder(seed=1,profile='arcade'){
  const state=createMultiGame(seed,profile),inputs=[];let last=0;
  return {state,step(mask=0){
    if(state.phase==='over')return;
    const tick=state.tick;stepMulti(state,mask);
    if(mask!==last&&tick<MAX_MULTI_TICKS)inputs.push([tick,mask]);
    last=mask;
  },finish(){
    if(state.tick>MAX_MULTI_TICKS)throw Error('Replay exceeds one hour');
    return {schemaVersion:4,gameVersion:MULTI_VERSION,tableId:TABLE.id,tableRevision:revision(profile),
      profile,simulation:configure(profile),seed,inputs:inputs.map(pair=>pair.slice()),ticks:state.tick,
      finalScore:state.score,finalDigest:stateDigest(state)};
  }};
}
export function validateMultiReplay(r){
  if(r?.schemaVersion!==4||r.gameVersion!==MULTI_VERSION||!['arcade','precision'].includes(r.profile)||
    r.tableId!==TABLE.id||r.tableRevision!==revision(r.profile)||!Number.isInteger(r.seed)||r.seed<0||r.seed>0xffffffff||
    !Number.isSafeInteger(r.ticks)||r.ticks<0||r.ticks>MAX_MULTI_TICKS||
    !Number.isSafeInteger(r.finalScore)||r.finalScore<0||typeof r.finalDigest!=='string'||!/^[0-9a-f]{8}$/.test(r.finalDigest)||
    !Array.isArray(r.inputs)||r.inputs.length>r.ticks)throw Error('Invalid multiball replay header');
  const expected=configure(r.profile);
  if(!r.simulation||Object.keys(r.simulation).length!==Object.keys(expected).length||
    Object.entries(expected).some(([k,v])=>!Object.hasOwn(r.simulation,k)||r.simulation[k]!==v))throw Error('Invalid multiball simulation identity');
  let previous=-1,mask=0;
  for(const p of r.inputs){
    if(!Array.isArray(p)||p.length!==2||!Number.isInteger(p[0])||p[0]<=previous||p[0]>=r.ticks||
      !Number.isInteger(p[1])||p[1]<0||p[1]>63||p[1]===mask)throw Error('Invalid multiball replay inputs');
    [previous,mask]=p;
  }
  return r;
}
export function playMultiReplay(raw){
  const r=validateMultiReplay(raw),s=createMultiGame(r.seed,r.profile);
  let i=0,mask=0;
  for(let tick=0;tick<r.ticks;tick++){
    if(s.phase==='over')throw Error('Multiball replay extends past game over');
    if(i<r.inputs.length&&r.inputs[i][0]===tick)mask=r.inputs[i++][1];
    stepMulti(s,mask);
  }
  if(s.score!==r.finalScore||stateDigest(s)!==r.finalDigest)throw Error('Multiball replay diverged');
  return s;
}
