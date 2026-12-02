// SPDX-License-Identifier: Apache-2.0
// Complete same-runtime games for every released table, mode and profile.
// Public input only. A partial or invalid game is a failed matrix case.
import assert from 'node:assert/strict';
import {TABLE_IDS} from '../game/core/tables.js';
import {createRecorder,stateDigest} from '../game/core/replay.js';
import {createMatchRecorder} from '../game/core/match.js';
import {createMultiRecorder} from '../game/core/multiball.js';
import {createCollectionRecorder} from '../game/core/collection-replay.js';
import {verifyRecording} from '../game/verify-recording.js';
import {rankingCategory} from '../game/persistence.js';
const modes=['classic','beyond','duel','multiball'],profiles=['precision','arcade'];
const report={kind:'e8-release-matrix',schemaVersion:1,seed:1,tickLimit:48000,rows:[],completed:0,failed:0,ticks:0,replayedTicks:0};
const keys=new Set();
for(const [ti,id] of TABLE_IDS.entries())for(const mode of modes)for(const profile of profiles){
 const rec=ti?createCollectionRecorder(id,1,profile,mode):mode==='classic'?createRecorder(1,profile):mode==='multiball'?createMultiRecorder(1,profile):createMatchRecorder(1,profile,mode==='duel'?2:1);
 const model=rec.match??rec.state,players=rec.match?.players??[rec.state];
 const events={},drains=players.map(()=>0),saves=players.map(()=>0);
 const key=rankingCategory(mode,profile,id);
 const row={tableId:id,mode,profile,ranking:key,events,drains,saves,completed:false};
 report.rows.push(row);let activeRun=0,launch=0,seed=1,mask=0,attemptedTick=0;
 const random=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 try{
  assert.ok(!keys.has(key),'Duplicate ranking identity');keys.add(key);
  for(let i=0;i<report.tickLimit&&model.phase!=='over';i++){
   const s=rec.state,player=model.active??0,score=s.score,neutral=!!model.neutralNext;
   mask=0;
   if(neutral)activeRun=0;
   else if(s.phase==='shooter'){activeRun=0;if(s.chargeTicks<20+(launch%4)*5)mask=4;else launch++;}
   else{activeRun++;if(activeRun<900&&s.ball.y>365&&s.ball.vy>0&&random()%4!==0)mask=s.ball.x<171?1:2;}
   attemptedTick=model.tick+1;rec.step(mask);
   assert.equal(s.score-score,s.events.reduce((sum,e)=>sum+(e.points??0),0),'Score ledger');
   if(neutral){assert.equal(s.previousMask,0);assert.equal(s.chargeTicks,0);}
   for(const e of s.events){events[e.type]=(events[e.type]??0)+1;if(e.type==='drain')drains[player]++;if(e.type==='save')saves[player]++;}
   const balls=s.multi?s.multi.slots.map(q=>q.ball):[s.ball];
   assert.ok(balls.length<=3&&balls.every(b=>[b.x,b.y,b.vx,b.vy].every(Number.isFinite)),'Invalid ball state');
   assert.ok(Number.isSafeInteger(s.score)&&s.score>=0&&s.ballNumber>=1&&s.ballNumber<=3);
  }
  row.receipt=rec.finish();row.ticks=model.tick;report.ticks+=model.tick;
  const verified=verifyRecording(JSON.parse(JSON.stringify(row.receipt)));
  assert.equal(verified.digest,row.receipt.finalDigest);assert.equal(verified.ticks,model.tick);
  assert.equal(verified.score,row.receipt.finalScore);report.replayedTicks+=verified.ticks;
  assert.equal(model.phase,'over','Game did not finish within the public-input budget');
  assert.deepEqual(drains,players.map(()=>3));assert.ok(saves.every(n=>n<=1));
  assert.equal(verified.phase,'over');
  row.completed=true;report.completed++;
 }catch(e){
  row.error=String(e);row.attemptedTick=attemptedTick;row.attemptedMask=mask;
  // Preserve first failing input prefix and state even when finish fails.
  if(!row.receipt)try{row.receipt=rec.finish();}catch(f){row.receiptError=String(f);}
  row.state=JSON.parse(JSON.stringify(model));report.failed++;
 }
}
report.rankingCategories=keys.size;
report.multiballCoverage=report.rows.filter(r=>r.mode==='multiball').map(r=>({tableId:r.tableId,profile:r.profile,starts:r.events['multi-start']??0}));
console.log(JSON.stringify(report,null,2));
if(report.rows.length!==64||report.completed!==64||report.failed!==0||report.rankingCategories!==64||report.ticks!==report.replayedTicks)process.exitCode=1;
