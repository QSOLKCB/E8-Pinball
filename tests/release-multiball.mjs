// SPDX-License-Identifier: Apache-2.0
// Public-input witness of a real three-live-ball release on every table/profile.
import assert from 'node:assert/strict';
import {TABLE_IDS} from '../game/core/tables.js';
import {createMultiRecorder,playMultiReplay,multiStatus} from '../game/core/multiball.js';
import {createCollectionRecorder,playCollectionReplay} from '../game/core/collection-replay.js';
import {stateDigest} from '../game/core/replay.js';
const report={kind:'e8-release-multiball',schemaVersion:1,seedLimit:12,tickLimit:24000,rows:[],attempts:0,ticks:0,replayedTicks:0,covered:0};
for(const [ti,id] of TABLE_IDS.entries())for(const profile of ['precision','arcade']){
 const row={tableId:id,profile,attempts:[],success:false};report.rows.push(row);
 for(let seed=1;seed<=report.seedLimit&&!row.success;seed++){
  const rec=ti?createCollectionRecorder(id,seed,profile,'multiball'):createMultiRecorder(seed,profile),s=rec.state;
  let rng=seed,hold=0,charge=25,mask=0,attemptedTick=0;
  const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
  const attempt={seed};row.attempts.push(attempt);report.attempts++;
  try{
   for(let i=0;i<report.tickLimit&&s.phase!=='over';i++){
    mask=0;
    if(s.phase==='shooter'){if(s.chargeTicks<charge)mask=4;else charge=20+Math.floor(random()*20);}
    else{
     for(const q of s.multi.slots)if(q.status==='live'&&q.ball.y>360&&q.ball.vy>0&&random()<.87)mask|=q.ball.x<171?1:2;
     if(hold>0){hold--;mask|=3;}else if(random()<.015)hold=4+Math.floor(random()*10);
    }
    attemptedTick=s.tick+1;rec.step(mask);const status=multiStatus(s);
    if(status.active&&status.balls===3&&status.starts>0)break;
   }
   attempt.ticks=s.tick;attempt.status=multiStatus(s);attempt.receipt=rec.finish();report.ticks+=s.tick;
   const tape=JSON.parse(JSON.stringify(attempt.receipt)),reconstructed=ti?playCollectionReplay(tape):playMultiReplay(tape);
   assert.equal(stateDigest(reconstructed),tape.finalDigest);assert.equal(reconstructed.tick,s.tick);
   assert.deepEqual(multiStatus(reconstructed),attempt.status);report.replayedTicks+=reconstructed.tick;
   if(attempt.status.active&&attempt.status.balls===3&&attempt.status.starts>0){
    assert.equal(attempt.status.locked,0);assert.ok(attempt.status.locks>=2);
    assert.equal(new Set(reconstructed.multi.slots.filter(q=>q.status==='live').map(q=>q.id)).size,3);
    row.success=true;report.covered++;
   }
  }catch(e){
   attempt.error=String(e);attempt.attemptedTick=attemptedTick;attempt.attemptedMask=mask;
   if(!attempt.receipt)try{attempt.receipt=rec.finish();}catch(f){attempt.receiptError=String(f);}
   attempt.state=JSON.parse(JSON.stringify(s));break;
  }
 }
}
console.log(JSON.stringify(report,null,2));
if(report.rows.length!==16||report.covered!==16||report.ticks!==report.replayedTicks||report.rows.some(r=>r.attempts.some(a=>a.error)))process.exitCode=1;
