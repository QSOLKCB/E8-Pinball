// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TABLES,TABLE_IDS,getTable,tableForState} from '../game/core/tables.js';
import {createGame,stepGame} from '../game/core/game.js';
import {stateDigest} from '../game/core/replay.js';
import {projectFromTable,compileProject,loadProject,saveProject,PROJECT_KEY,MAX_PROJECT_BYTES} from '../game/core/table-project.js';
import {createPracticeRecorder,verifyPractice,PRACTICE_MAX_TICKS} from '../game/core/foundry-practice.js';
import {verifyRecording} from '../game/verify-recording.js';
import {appendChampionship,newChampionship} from '../game/core/championship.js';
import {rankingCategory} from '../game/persistence.js';
const json=JSON.stringify,fixture=name=>readFileSync(new URL('./fixtures/'+name+'.json',import.meta.url),'utf8');
function custom(){return JSON.parse(fixture('foundry-project'));}
test('all eight templates compile, round-trip and freeze independently without registering a ninth table',()=>{
 const before=TABLES.map(stateDigest);
 for(const id of TABLE_IDS){
  const p=compileProject(json(projectFromTable(id))),q=compileProject(p.canonical);
  assert.equal(q.digest,p.digest);assert.equal(q.canonical,p.canonical);assert.ok(Object.isFrozen(p.table.rails[0].a));
  assert.deepEqual(p.table.rails.slice(2,14),TABLES[0].rails.slice(2,14));
  assert.equal(p.table.flippers.length,getTable(id).flippers.length);
  assert.equal(p.table.bumpers.length,getTable(id).bumpers.length);
 }
 assert.deepEqual(TABLES.map(stateDigest),before);assert.equal(TABLE_IDS.length,8);
 assert.throws(()=>getTable('foundry-machine'));assert.throws(()=>createGame(1,'foundry-machine'));
 assert.throws(()=>rankingCategory('classic','arcade','foundry-machine'));
});
test('canonical creator data ignores input object ordering, rejects unsupported fields and unsafe geometry',()=>{
 const raw=custom(),p=compileProject(json(raw)),reverse=Object.fromEntries(Object.entries(raw).reverse());
 assert.equal(compileProject(json(reverse)).canonical,p.canonical);
 for(const edit of [x=>x.schemaVersion=99,x=>x.sourceTable='foreign',x=>x.code='alert(1)',x=>x.theme[0]='url(https://example.org)',
  x=>x.bumpers[0].id=99,x=>x.bumpers[0].x=400,x=>x.rails[0].b=x.rails[0].a,x=>x.flippers[0].length=80,
  x=>x.route.points[0][2]=4,x=>x.route.points[2][0]=350,x=>x.mechanics.gravity=1,
  x=>x.rails.push(...Array.from({length:81},()=>({a:[120,200],b:[140,200],kind:'rail',r:2})))]){
  const copy=custom();edit(copy);assert.throws(()=>compileProject(json(copy)));
 }
 assert.throws(()=>compileProject(' '.repeat(MAX_PROJECT_BYTES+1)));assert.throws(()=>compileProject('null'));
});
test('project flippers respect the angular speed limit in both practice profiles',()=>{
 for(const direction of ['rise','return']){
  const project=projectFromTable();
  project.mechanics[direction+'Speed']=.5;
  project.mechanics[direction+'Acceleration']=.5;
  assert.throws(()=>compileProject(json(project)),/precision angular speed limit/);
  project.mechanics[direction+'Speed']=.48;
  const rec=createPracticeRecorder(json(project),'precision');
  for(let tick=0;tick<40;tick++)rec.step(tick%10<5?3:0);
  assert.equal(verifyPractice(json(rec.finish())).ticks,40);
 }
 const project=projectFromTable();
 project.flippers.push({x:100,y:220,length:30,r:4,rest:0,active:Math.PI/2,control:0});
 assert.throws(()=>compileProject(json(project)),/Flipper 3 exceeds the arcade angular speed limit/);
});
test('edited hardware compiles into real colliders and independent per-state physics',()=>{
 const p=custom(),q=custom();q.mechanics.gravity=.045;q.bumpers[0].x=130;
 const a=createPracticeRecorder(json(p)),b=createPracticeRecorder(json(q)),control=createPracticeRecorder(json(p));
 const original=createGame(1),official=createGame(1);
 for(let i=0;i<900;i++){
  const mask=i<25?4:i%31<5?1:0;a.step(mask);b.step(mask);stepGame(original,mask,'arcade');
 }
 for(let i=0;i<900;i++){const mask=i<25?4:i%31<5?1:0;control.step(mask);stepGame(official,mask,'arcade');}
 assert.deepEqual(a.finish(),control.finish());assert.deepEqual(original,official);
 assert.equal(tableForState(a.state),a.table);assert.equal(tableForState(b.state),b.table);
 assert.equal(a.table.bumpers[0].x,110);assert.equal(b.table.bumpers[0].x,130);assert.notEqual(a.finish().finalDigest,b.finish().finalDigest);
});
test('practice receipts bind full project, seed, profile, transitions and final digest; never enter official paths',()=>{
 const raw=JSON.parse(fixture('foundry-practice')),v=verifyPractice(json(raw));
 assert.equal(v.digest,raw.finalDigest);assert.equal(v.score,raw.finalScore);assert.equal(v.phase,'over');
 for(const edit of [r=>r.project.mechanics.gravity=.041,r=>r.projectDigest='00000000',r=>r.finalScore++,r=>r.finalDigest='00000000',
  r=>r.profile='invalid',r=>delete r.profile,r=>r.inputs=[[0,64]],r=>r.ticks=PRACTICE_MAX_TICKS+1,r=>r.phase='playing']){
  const copy=JSON.parse(fixture('foundry-practice'));edit(copy);assert.throws(()=>verifyPractice(json(copy)));
 }
 assert.throws(()=>verifyRecording(raw));assert.throws(()=>appendChampionship(newChampionship(),json(raw)));
});
test('practice reconstruction accepts bounded partial recordings across all eight templates and both profiles',()=>{
 for(const id of TABLE_IDS)for(const profile of ['arcade','precision']){
  const rec=createPracticeRecorder(json(projectFromTable(id)),profile);
  for(let i=0;i<800;i++)rec.step(i<25?4:i%31<5?1:0);
  const receipt=rec.finish(),verified=verifyPractice(json(receipt));assert.equal(verified.digest,receipt.finalDigest);
  assert.throws(()=>rec.step(64));
 }
});
test('local creator persistence is isolated; rejected drafts and denied storage preserve previous value',()=>{
 const values=new Map([['unrelated','keep']]),store={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const p=compileProject(json(custom()));assert.equal(loadProject(store).text,null);assert.equal(saveProject(p.canonical,store),true);
 assert.equal(loadProject(store).text,p.canonical);assert.equal(values.get('unrelated'),'keep');
 assert.throws(()=>saveProject('{}',store));assert.equal(values.get(PROJECT_KEY),p.canonical);
 const denied={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
 assert.equal(saveProject(p.canonical,denied),false);assert.ok(loadProject(denied).error);
});
