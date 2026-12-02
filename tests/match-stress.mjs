// SPDX-License-Identifier: Apache-2.0
// Seeded public-input qualification of both mechanical profiles and match sizes.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createMatchRecorder,playMatchReplay} from '../game/core/match.js';
import {stateDigest} from '../game/core/replay.js';

const count=Number(process.argv[2]??1000);
assert(Number.isSafeInteger(count)&&count>0&&count<=10000);
const totals={matches:0,players:0,ticks:0,replayedTicks:0,turns:0,neutralTicks:0,events:{},profiles:{},maxTicks:0};
for(let seed=1;seed<=count;seed++){
  const profile=seed%2?'arcade':'precision',players=seed%4<2?1:2;
  const r=createMatchRecorder(seed,profile,players),turns=[0];
  let n=seed,mask=0,attemptedTick=0;
  const rand=()=>n=(Math.imul(n,1664525)+1013904223)>>>0;
  const controls=Array.from({length:players},()=>({launch:1+rand()%50,run:0,flip:0,hold:0}));
  const drains=Array(players).fill(0),saves=Array(players).fill(0);
  try{
    while(r.match.phase!=='over'){
      assert(r.match.tick<48000,'Match timeout');
      const i=r.match.active,s=r.state,c=controls[i],other=players===2?r.match.players[1-i]:null;
      const otherTick=other?.tick,otherScore=other?.score;
      // Offer a held launch on the neutral boundary without consuming the
      // incoming player's finite launch hold (which can be just one tick).
      if(r.match.neutralNext)mask=4;
      else if(s.phase==='shooter'){mask=c.launch-->0?4:0;c.run=0;}
      else{
        c.run++;
        if(c.hold--<=0){c.flip=(rand()>>>16)%4;c.hold=4+(rand()>>>16)%34;}
        mask=c.run<1800?c.flip:0;
        if(c.run<1800&&(rand()>>>16)%257===0)mask|=rand()&1?8:16;
      }
      attemptedTick=r.match.tick+1;
      const incoming=r.match.neutralNext,score=s.score,result=r.step(mask),b=s.ball;
      if(incoming){assert.equal(s.previousMask,0);assert.equal(s.chargeTicks,0);totals.neutralTicks++;}
      assert.equal(s.score-score,s.events.reduce((n,e)=>n+(e.points??0),0));
      assert([b.x,b.y,b.vx,b.vy,s.score].every(Number.isFinite));
      if(s.phase==='playing')assert(b.x>=0&&b.x<=360&&b.y>=0&&b.y<=500,'Escaped ball');
      if(other){assert.equal(other.tick,otherTick);assert.equal(other.score,otherScore);}
      assert(s.campaign.chainCount>=0&&s.campaign.chainCount<=10);
      assert(s.campaign.stage>=0&&s.campaign.stage<=3);
      for(const e of s.events){
        totals.events[e.type]=(totals.events[e.type]??0)+1;
        if(e.type==='save'){saves[i]++;assert(!result.switched);c.launch=1+(rand()>>>16)%50;}
        if(e.type==='drain'){drains[i]++;c.launch=1+(rand()>>>16)%50;}
      }
      if(result.switched){turns.push(r.match.active);totals.turns++;}
    }
    assert.deepEqual(drains,Array(players).fill(3));assert(saves.every(n=>n<=1));
    assert.deepEqual(turns,players===2?[0,1,0,1,0,1]:[0]);
    const receipt=r.finish();
    assert.equal(stateDigest(playMatchReplay(JSON.parse(JSON.stringify(receipt)))),receipt.finalDigest);
    totals.matches++;totals.players+=players;totals.ticks+=receipt.ticks;totals.replayedTicks+=receipt.ticks;
    totals.maxTicks=Math.max(totals.maxTicks,receipt.ticks);
    const key=profile+'/'+players;totals.profiles[key]=(totals.profiles[key]??0)+1;
  }catch(error){
    const path=process.env.E8_MATCH_FAILURE??'/tmp/e8-match-first-failure.json';
    try{writeFileSync(path,JSON.stringify({seed,profile,players,attemptedTick,mask,error:String(error),
      receipt:r.finish(),match:r.match},null,2),{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}
    console.error('Match failure receipt:',path);throw error;
  }
}
console.log(JSON.stringify(totals,null,2));
