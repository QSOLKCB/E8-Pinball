// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {TABLES} from '../game/core/tables.js';
import {createCollectionRecorder,playCollectionReplay} from '../game/core/collection-replay.js';
import {stateDigest} from '../game/core/replay.js';
const count=Number(process.argv[2]??1000);
if(!Number.isInteger(count)||count<1||count>10000)throw RangeError('Invalid run count');
const modes=['classic','beyond','duel','multiball'],profiles=['precision','arcade'];
const report={runs:count,ticks:0,replayedTicks:0,completed:0,tables:{}};
for(let n=0;n<count;n++){
 const table=TABLES[1+n%7],mode=modes[Math.floor(n/7)%4],profile=profiles[Math.floor(n/28)%2],seed=n+1;
 const rec=createCollectionRecorder(table.id,seed,profile,mode),model=rec.match??rec.state;
 let rng=seed,charge=25,hold=0;
 const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
 const stats=report.tables[table.id]??={runs:0,completed:0,ticks:0,awards:0,locks:0,multiballStarts:0,events:{}};
 for(let i=0;i<24000&&model.phase!=='over';i++){
  const s=rec.state;let mask=0;
  if(s.phase==='shooter'){
   if(s.chargeTicks<charge)mask=4;else charge=20+Math.floor(random()*20);
  }else{
   for(const b of s.multi?s.multi.slots.filter(q=>q.status==='live').map(q=>q.ball):[s.ball]){
    if(b.y>360&&b.vy>0&&random()<.87)mask|=b.x<171?1:2;
   }
   if(hold>0){hold--;mask|=3;}else if(random()<.015)hold=4+Math.floor(random()*10);
  }
  const outgoing=rec.state;rec.step(mask);
  for(const e of outgoing.events)stats.events[e.type]=(stats.events[e.type]??0)+1;
 }
 const receipt=rec.finish(),replay=playCollectionReplay(receipt);assert.equal(stateDigest(replay),receipt.finalDigest);
 const states=rec.match?rec.match.players:[rec.state];
 stats.runs++;stats.ticks+=model.tick;stats.completed+=Number(model.phase==='over');
 for(const s of states){stats.awards+=s.machine.completed;stats.locks+=s.multi?.locks??0;stats.multiballStarts+=s.multi?.starts??0;}
 report.completed+=Number(model.phase==='over');report.ticks+=model.tick;report.replayedTicks+=replay.tick;
}
console.log(JSON.stringify(report,null,2));
