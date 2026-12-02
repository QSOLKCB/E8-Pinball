// SPDX-License-Identifier: Apache-2.0
// E8-RULES-001: a deterministic post-physics event consumer. No device time.
export const RULES_VERSION='beyond-high-score-2';
export const CHAIN_WINDOW=720;
const stages=Object.freeze([
  Object.freeze({id:'relay',name:'Dimension Relay',duration:2160,goal:3,award:3000}),
  Object.freeze({id:'circuit',name:'Vector Circuit',duration:3000,goal:2,award:5000}),
  Object.freeze({id:'storm',name:'Root Storm · Wizard I',duration:3000,goal:4,award:7500}),
  Object.freeze({id:'finale',name:'Gosset Finale · Wizard II',duration:3600,goal:2,award:15000})
]);
export function createCampaign() {
  return {stage:0,deadline:-1,progress:0,chainMask:0,chainCount:0,chainUntil:-1,
    bestChain:0,completed:[0,0,0,0],cycles:0,bonus:0};
}
function pay(s,type,points,id) {
  s.score+=points;s.campaign.bonus+=points;
  s.events.push({type,points,...(id===undefined?{}:{id})});
}
function clearChallenge(c){c.deadline=-1;c.progress=0;}
function clearChain(c){c.chainMask=0;c.chainCount=0;c.chainUntil=-1;}
function shot(e) {
  if(e.type==='target'&&Number.isInteger(e.id)&&e.id>=0&&e.id<8)return e.id;
  if(e.type==='orbit')return 8;
  if(e.type==='wire-exit'&&e.eligible===true)return 9;
  return -1;
}
function bits(n){let count=0;while(n){n&=n-1;count++;}return count;}
function stageBit(stage,key){
  if(stage===0||stage===2)return key<8?1<<key:0;
  return key>=8?1<<(key-8):0;
}
// Call exactly once after a production tick. Only the original event prefix
// is consumed; awards cannot recursively qualify their own objectives.
export function advanceCampaign(s) {
  const c=s.campaign,tick=s.tick,events=s.events.slice();
  if(s.tilted||events.some(e=>['tilt','save','drain','over'].includes(e.type))) {
    if(c.deadline!==-1)s.events.push({type:'challenge-cancelled',id:c.stage});
    clearChallenge(c);clearChain(c);return;
  }
  if(c.chainUntil!==-1&&tick>c.chainUntil)clearChain(c);
  if(c.deadline!==-1&&tick>c.deadline){
    s.events.push({type:'challenge-expired',id:c.stage});clearChallenge(c);
  }
  if(s.phase!=='playing')return;
  for(const event of events){
    const key=shot(event);if(key===-1)continue;
    const bit=1<<key;
    if(!(c.chainMask&bit)){
      c.chainMask|=bit;c.chainCount++;c.chainUntil=tick+CHAIN_WINDOW;
      c.bestChain=Math.max(c.bestChain,c.chainCount);
      if(c.chainCount>1)pay(s,'shot-chain',200*(c.chainCount-1),c.chainCount);
    }
    const stage=c.stage,goal=stages[stage],mark=stageBit(stage,key);
    if(!mark)continue;
    if(c.deadline===-1){
      c.deadline=tick+goal.duration;
      s.events.push({type:goal.id+'-start',id:stage});
    }
    if(c.progress&mark)continue;
    c.progress|=mark;
    if(stage===2)pay(s,'storm-hit',750,key);
    if(bits(c.progress)<goal.goal)continue;
    pay(s,goal.id+'-complete',goal.award,stage);
    c.completed[stage]++;
    c.stage=(stage+1)%stages.length;
    if(stage===3)c.cycles++;
    clearChallenge(c);
  }
}
export function campaignStatus(s) {
  const c=s.campaign;if(!c)return null;
  const goal=stages[c.stage],active=c.deadline!==-1;
  const shotGoal=c.stage===0||c.stage===2?
    'New dimensions: '+Array.from({length:8},(_,i)=>i+1).filter(i=>!(c.progress&(1<<(i-1)))).join(' '):
    (c.progress&1?'Orbit done':'Orbit needed')+' · '+(c.progress&2?'Return done':'Return needed');
  return {name:goal.name,stage:c.stage,active,progress:bits(c.progress),goal:goal.goal,
    remaining:active?Math.max(0,c.deadline-s.tick):0,chain:c.chainCount,bestChain:c.bestChain,
    chainRemaining:c.chainUntil===-1?0:Math.max(0,c.chainUntil-s.tick),
    completed:c.completed.slice(),cycles:c.cycles,bonus:c.bonus,
    objective:active?shotGoal:(c.stage===0||c.stage===2?'Hit a numbered dimension to start':'Complete the upper orbit or Gosset Return to start')};
}
