// SPDX-License-Identifier: Apache-2.0
// Isolate the production capsule solver against a closed-form, single-impact trace.
import assert from 'node:assert/strict';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
import {capsule} from '../game/core/physics.js';

const trials = 8192;
const duration = .3;
const rates = [120,240];

function run(hz) {
  const steps = Math.round(duration*hz)*3;
  const dt = 120/(hz*3); // physics velocities are in playfield units per 120 Hz tick
  let maxError = 0, sumError = 0, failures = 0;
  const start = performance.now();
  for (let i=0;i<trials;i++) {
    const x = 53 + (i % 1009) / 16;
    const angle = ((i * 37 % 1021) / 1020 - .5) * .56;
    const vx = 11*Math.cos(angle), vy = 11*Math.sin(angle);
    const b = {x,y:233,vx,vy,r:6};
    let hits = 0, crossed = false;
    for (let j=0;j<steps;j++) {
      b.x += b.vx*dt;
      b.y += b.vy*dt;
      if (capsule(b,309,29,309,477,2)>0) hits++;
      if (b.x>301+1e-8) crossed=true;
    }
    const impactTime = (301-x)/vx;
    const expectedX = 301 - .81*vx*(duration*120-impactTime);
    const error = Math.abs(b.x-expectedX);
    if (crossed || hits!==1 || !Number.isFinite(error) || Math.abs(b.vx+.81*vx)>1e-8
        || Math.abs(b.y-(233+vy*duration*120))>1e-7) failures++;
    maxError = Math.max(maxError,error);
    sumError += error;
  }
  const elapsedMS = performance.now()-start;
  assert.equal(failures,0);
  return {failures,maxError,meanError:sumError/trials,elapsedMS};
}
const results={};
for (const hz of rates) {run(hz);results[hz]=[];}
for (let n=0;n<5;n++) {
  for (const hz of n%2 ? rates.slice().reverse() : rates) results[hz].push(run(hz));
}
console.log(JSON.stringify({node:process.version,cpu:os.cpus()[0].model,platform:process.platform,
  arch:process.arch,shotsPerTrial:trials,duration,substeps:3,speed:11,results},null,2));
