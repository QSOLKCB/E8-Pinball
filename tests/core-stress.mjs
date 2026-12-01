// SPDX-License-Identifier: Apache-2.0
// Deterministic full games using only public input. Independently replay every game.
import assert from 'node:assert/strict';
import os from 'node:os';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {createRecorder,playReplay,stateDigest} from '../game/core/replay.js';
import {createGame,stepGame} from '../game/core/game.js';

function random(seed) {
  let n = seed;
  return () => (n = (Math.imul(n,1664525)+1013904223) >>> 0);
}
const profile=process.env.E8_FLIPPER_PROFILE??'precision';
assert(['precision','arcade'].includes(profile));
const count = Number(process.argv[2] ?? 1000);
assert.ok(Number.isInteger(count) && count > 0);
const events = {}, targets = Array(8).fill(0);
let ticks = 0, longest = 0, maxRun = 0, maxInputChanges = 0;
const retainedHeapSamples = [];
let activeRecorder, attemptedMask, attemptedTick, replayMs=0;
const layers = {};
process.on('uncaughtExceptionMonitor',error=>{
  if (!activeRecorder) return;
  const dir=mkdtempSync(join(process.env.E8_FAILURE_DIR || os.tmpdir(),'e8-failure-'));
  const path=join(dir,'game.json');
  writeFileSync(path,JSON.stringify({workload:'seeded three-ball game',profile,error:error.message,
    attemptedTick,attemptedMask,state:activeRecorder.state,receipt:activeRecorder.finish()},null,2));
  console.error('Saved first-failure state and input prefix',path);
});
const start = performance.now();
for (let seed=1; seed<=count; seed++) {
  const rec = createRecorder(seed,profile), s = rec.state, rng = random(seed);
  activeRecorder=rec;
  let held = 0, nextFlip = 0, launchTicks = 1 + rng()%50, run = 0, idle = 0;
  let lastX = 0, lastY = 0, lastBall = 1, drains = 0, saves = 0;
  const lastHit = new Map();
  let onRoute=false,creditedThisEntry=false;
  while (s.phase !== 'over') {
    assert.ok(s.tick < 24000,'Game timeout at seed '+seed);
    let mask;
    if (s.phase === 'shooter') {
      mask = launchTicks-- > 0 ? 4 : 0;
      run = idle = 0;
    } else {
      run++;
      if (nextFlip-- <= 0) {
        held = (rng() >>> 16) % 4;
        nextFlip = 4 + (rng() >>> 16)%34;
      }
      mask = run < 1800 ? held : 0;
      if ((rng() >>> 16)%257 === 0 && run < 1800) mask |= (rng() & 1) ? 8 : 16;
    }
    attemptedMask=mask;attemptedTick=s.tick+1;
    const beforeScore=s.score;
    rec.step(mask);
    const layer=s.ball.layer ?? 'playfield';
    layers[layer]=(layers[layer] || 0)+1;
    const b = s.ball;
    if (![b.x,b.y,b.vx,b.vy,s.score].every(Number.isFinite)) throw new Error('Nonfinite state at seed '+seed);
    assert.ok(s.ballNumber >= lastBall && s.ballNumber <= 3);
    lastBall = s.ballNumber;
    if (s.phase === 'playing') {
      if (b.x < 0 || b.x > 360 || b.y < 0 || b.y > 500) throw new Error('Escaped ball at seed '+seed);
      idle = Math.hypot(b.x-lastX,b.y-lastY) < .01 ? idle+1 : 0;
      if (idle >= 720 && !(mask & 3)) throw new Error('Idle ball at seed '+seed);
    }
    lastX = b.x; lastY = b.y;
    assert.equal(s.score-beforeScore,s.events.reduce((sum,e)=>sum+(e.points??0),0),'Score event ledger at seed '+seed);
    for (const e of s.events) {
      if (e.type==='ramp-entry') {
        assert.equal(onRoute,false,'Duplicate entry at seed '+seed);
        onRoute=true;creditedThisEntry=false;
      } else if(e.type==='ascent') {
        assert(onRoute && !creditedThisEntry,'Duplicate or unowned crest at seed '+seed);
        creditedThisEntry=true;
      } else if(e.type==='wire-exit' || e.type==='ramp-rollback') {
        assert(onRoute,'Unowned guide exit at seed '+seed);
        onRoute=false;
      }
      events[e.type] = (events[e.type]||0)+1;
      if (e.type === 'target') targets[e.id]++;
      if (['target','bumper','sling'].includes(e.type)) {
        const key = e.type+'-'+e.id, cooldown = e.type === 'sling' ? 12 : 8;
        assert.ok(!lastHit.has(key) || s.tick-lastHit.get(key)>=cooldown);
        lastHit.set(key,s.tick);
      }
      if (e.type === 'save' || e.type === 'drain') {
        if (e.type === 'save') saves++; else drains++;
        launchTicks = 1+(rng()>>>16)%50;
      }
    }
    assert.equal(onRoute,b.layer!=='field','Route switch disagrees with layer at seed '+seed);
    maxRun = Math.max(maxRun,run);
  }
  assert.equal(drains,3);
  assert.ok(saves <= 1);
  const receipt = rec.finish();
  const replayStart=performance.now();
  assert.equal(stateDigest(playReplay(JSON.parse(JSON.stringify(receipt)))),receipt.finalDigest);
  replayMs+=performance.now()-replayStart;
  maxInputChanges = Math.max(maxInputChanges,receipt.inputs.length);
  longest = Math.max(longest,s.tick);
  ticks += s.tick;
  if (global.gc && seed%100 === 0) {
    global.gc();
    retainedHeapSamples.push({games:seed,bytes:process.memoryUsage().heapUsed});
  }
}
if(count>=1000) {
  for(const kind of ['ascent','wire-exit','ramp-rollback','precision','symmetry-circuit','save','bat-contact']) {
    assert(events[kind]>0,'Missing complete-game coverage for '+kind);
  }
}
activeRecorder=null;
const stressElapsedMS = performance.now()-start;
// Simulation-only measurement excludes replay, assertions, RNG, and JSON.
// The same scripted stream drives each repetition. Re-serve on game over.
function simulationBenchmark(n) {
  let s = createGame(), serve = 0;
  const start = performance.now();
  for (let i=0; i<n; i++) {
    if (s.phase === 'over') s = createGame();
    if (s.phase === 'shooter') {
      stepGame(s,serve++<25 ? 4 : 0,profile);
    } else {
      serve = 0;
      stepGame(s,Math.floor(i/17)%4,profile);
    }
  }
  return performance.now()-start;
}
simulationBenchmark(20000);
const times = Array.from({length:5},()=>simulationBenchmark(120000));
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0].model,
  profile,games:count,ticks,replayedTicks:ticks,longestGameTicks:longest,longestLiveBallTicks:maxRun,
  maxInputChanges,events,targets,layers,replayMs,retainedHeapSamples,stressElapsedMS,simulationBenchmark:{ticksPerTrial:120000,elapsedMS:times}},null,2));
