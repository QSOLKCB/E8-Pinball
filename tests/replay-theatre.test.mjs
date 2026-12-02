// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createReplayTheatre,CHECKPOINT_TICKS,TRAIL_TICKS} from '../game/core/replay-theatre.js';
import {createMatchRecorder} from '../game/core/match.js';
import {createCollectionRecorder} from '../game/core/collection-replay.js';
import {verifyRecording} from '../game/verify-recording.js';
import {stateDigest} from '../game/core/replay.js';
import {TABLE_IDS} from '../game/core/tables.js';
import {newChampionship,appendChampionship,verifyChampionship,createChampionshipReview,candidateChampionshipAppend,loadChampionship,saveChampionship,CHAMPIONSHIP_KEY} from '../game/core/championship.js';
const fixture=name=>readFileSync(new URL('./fixtures/'+name+'.json',import.meta.url),'utf8');
function verified(json){const t=createReplayTheatre(json);let result;do{result=t.verifyBatch(600);}while(!result.verified);return t;}
test('theatre reconstructs historical fixtures with bounded checkpoints, backwards seeks and detached readings',()=>{
 for(const name of ['geometry-v010','geometry-v020','weyl-ascent','weyl-rollback','beyond-finale','multiball-release','multiball-complete']){
  const json=fixture(name),r=JSON.parse(json),t=createReplayTheatre(json);
  assert.throws(()=>t.reading());assert.throws(()=>t.seek(0));assert.throws(()=>t.verifyBatch(0));
  let v;do{v=t.verifyBatch(37);}while(!v.verified);
  assert.equal(v.checkpoints,Math.floor(r.ticks/CHECKPOINT_TICKS)+1);
  assert.equal(t.seek(r.ticks).digest,verifyRecording(r).digest);
  const middle=Math.floor(r.ticks/2),a=t.seek(middle);a.state.score=-1;t.seek(0);
  assert.equal(t.seek(middle).digest,a.digest);
  const trail=t.trajectory();assert.equal(trail.at(-1).tick,middle);assert.ok(trail.length<=TRAIL_TICKS+1);
  assert.equal(t.reading().tick,middle);assert.throws(()=>t.seek(-1));assert.throws(()=>t.seek(r.ticks+1));
 }
});
test('multiball checkpoint seeks preserve live slot identity and reconstruction',()=>{
 const r=JSON.parse(fixture('multiball-release')),t=verified(JSON.stringify(r)),end=t.seek(r.ticks);
 assert.equal(end.balls.length,3);assert.equal(new Set(end.balls.map(b=>b.id)).size,3);
 t.seek(601);assert.equal(t.seek(r.ticks).digest,end.digest);
 assert.equal(t.reading().state.multi.active,true);
});
test('duel handoff and collection modes reconstruct exact model digests at arbitrary ticks',()=>{
 for(const id of TABLE_IDS)for(const mode of ['classic','beyond','duel','multiball']){
  if(id===TABLE_IDS[0]&&mode!=='duel')continue;
  const rec=id===TABLE_IDS[0]?createMatchRecorder(1,'arcade',2):createCollectionRecorder(id,1,'arcade',mode);
  const states=new Map();let handoff=false;
  for(let i=0;i<3000;i++){
   if((rec.match??rec.state).phase==='over')break;
   const s=rec.state,mask=s.phase==='shooter'&&s.chargeTicks<25?4:0;
   const result=rec.step(mask);handoff||=!!result?.switched;
   const model=rec.match??rec.state;
   if(model.tick%613===0||result?.switched)states.set(model.tick,stateDigest(model));
  }
  if(mode==='duel')assert.ok(handoff,id);
  const r=rec.finish(),t=verified(JSON.stringify(r));assert.equal(t.seek(r.ticks).digest,r.finalDigest);
  for(const [tick,digest] of [...states].reverse())assert.equal(t.seek(tick).digest,digest,id+' '+mode+' '+tick);
 }
});
test('divergent and malformed replay files never expose a frame',()=>{
 const r=JSON.parse(fixture('multiball-release'));
 const t=createReplayTheatre(JSON.stringify({...r,finalScore:r.finalScore+1}));
 assert.throws(()=>{while(!t.verifyBatch().verified){};});assert.throws(()=>t.seek(0));assert.throws(()=>t.verifyBatch());
 assert.throws(()=>createReplayTheatre(JSON.stringify({...r,inputs:[[0,64]]})));
 assert.throws(()=>createReplayTheatre('null'));
});
test('championship advances only by verified ordered completed rounds; totals are derived',()=>{
 const json=fixture('championship-complete'),raw=JSON.parse(json);let tour=newChampionship('arcade');
 for(const [i,r] of raw.rounds.entries()){
  assert.equal(verifyChampionship(tour).nextTable,TABLE_IDS[i]);
  assert.throws(()=>appendChampionship(tour,JSON.stringify({...r,seed:2})));
  assert.throws(()=>appendChampionship(tour,JSON.stringify({...r,finalScore:r.finalScore+1})));
  tour=appendChampionship(tour,JSON.stringify(r));
  assert.equal(verifyChampionship(tour).rounds.length,i+1);
 }
 const final=verifyChampionship(tour);assert.equal(final.complete,true);assert.equal(final.points,2211);assert.equal(final.score,221350);
 assert.throws(()=>appendChampionship(tour,JSON.stringify(raw.rounds[0])));
 assert.throws(()=>appendChampionship(newChampionship('arcade'),JSON.stringify(raw.rounds[1])));
 assert.throws(()=>appendChampionship(newChampionship('precision'),JSON.stringify(raw.rounds[0])));
 assert.throws(()=>appendChampionship(newChampionship('arcade'),JSON.stringify(createMatchRecorder(1,'arcade',1).finish())));
 assert.deepEqual(verifyChampionship(JSON.stringify({...raw,points:8000,score:99999999})),final);
 const review=createChampionshipReview(json);let v;do{v=review.verifyBatch(211);}while(!v.verified);
 assert.deepEqual(v.standing,final);
 const bad=candidateChampionshipAppend(newChampionship('arcade'),JSON.stringify({...raw.rounds[0],finalScore:raw.rounds[0].finalScore+1}));
 const reviewBad=createChampionshipReview(bad);assert.throws(()=>{while(!reviewBad.verifyBatch().verified){};});
});
test('championship storage is isolated and unavailable storage is recoverable',()=>{
 const data=new Map(),store={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const doc=newChampionship('precision');assert.equal(loadChampionship(store).text,null);
 assert.equal(saveChampionship(doc,store),true);assert.equal(data.get(CHAMPIONSHIP_KEY),doc);
 assert.equal(verifyChampionship(loadChampionship(store).text).profile,'precision');
 const denied={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
 assert.equal(saveChampionship(doc,denied),false);assert.ok(loadChampionship(denied).error);
});
