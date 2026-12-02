// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {INPUT} from '../game/core/game.js';
import {createMultiRecorder,playMultiReplay,multiStatus} from '../game/core/multiball.js';
import {stateDigest} from '../game/core/replay.js';

const count=Number(process.argv[2]??1000);
if(!Number.isInteger(count)||count<1||count>10000)throw RangeError('Invalid game count');
const report={games:count,completed:0,ticks:0,replayedTicks:0,locks:0,starts:0,jackpots:0,collisions:0,firstStart:null};
for(let seed=1;seed<=count;seed++){
  const profile=seed%2?'precision':'arcade',rec=createMultiRecorder(seed,profile),s=rec.state;
  let rng=seed;
  const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
  let hold=0,charge=20+Math.floor(random()*20);
  for(let i=0;i<24000&&s.phase!=='over';i++){
    let mask=0;
    if(s.phase==='shooter'){
      if(s.chargeTicks<charge)mask=INPUT.PLUNGER;
      else charge=20+Math.floor(random()*20);
    }else {
      const balls=s.multi.slots.filter(b=>b.status==='live');
      for(const {ball:b} of balls){
        if(b.y>360&&b.vy>0&&random()<.87)mask|=b.x<171?INPUT.LEFT:INPUT.RIGHT;
      }
      if(hold>0){hold--;mask|=INPUT.LEFT|INPUT.RIGHT;}
      else if(random()<.015)hold=4+Math.floor(random()*10);
    }
    rec.step(mask);
    const status=multiStatus(s);
    assert.ok(s.multi.slots.length<=3);
    assert.ok(status.balls+status.locked+Number(status.ready)<=3);
    assert.ok(s.ballNumber>=1&&s.ballNumber<=3);
  }
  const receipt=rec.finish(),replayed=playMultiReplay(receipt),status=multiStatus(s);
  assert.equal(stateDigest(replayed),receipt.finalDigest);
  report.completed+=Number(s.phase==='over');report.ticks+=s.tick;report.replayedTicks+=replayed.tick;
  for(const key of ['locks','starts','jackpots','collisions'])report[key]+=status[key];
  if(status.starts&&report.firstStart===null)report.firstStart={seed,profile,ticks:s.tick,score:s.score,digest:receipt.finalDigest};
}
console.log(JSON.stringify(report,null,2));
