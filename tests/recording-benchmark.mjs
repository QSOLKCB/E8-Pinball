// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
import {createGame,stepGame} from '../game/core/game.js';
import {createRecorder,playReplay,stateDigest} from '../game/core/replay.js';

function sample(record) {
  const rec=record && createRecorder(8);
  const state=record ? rec.state : createGame(8);
  const begin=performance.now();
  while (state.phase!=='over' && state.tick<24000) {
    const mask=state.phase==='shooter' ? (state.chargeTicks<25 ? 4 : 0) : Math.floor(state.tick/19)%4;
    if(record) rec.step(mask);
    else stepGame(state,mask);
  }
  const receipt=record && rec.finish();
  const elapsedMs=performance.now()-begin;
  assert.equal(state.phase,'over');
  const digest=stateDigest(state);
  const verifyStart=performance.now();
  if(record) assert.equal(stateDigest(playReplay(receipt)),digest);
  return {ticks:state.tick,elapsedMs,verificationMs:record ? performance.now()-verifyStart : undefined,digest,
    changes:record ? receipt.inputs.length : undefined};
}
for(let i=0;i<4;i++) sample(Boolean(i%2));
const trials=[];
for(let i=0;i<9;i++) {
  const sim=sample(false),record=sample(true);
  assert.equal(sim.digest,record.digest);
  trials.push({simulationMs:sim.elapsedMs,recordAndSimulateMs:record.elapsedMs,verifyMs:record.verificationMs,
    ticks:sim.ticks,digest:sim.digest,inputChanges:record.changes});
}
console.log(JSON.stringify({node:process.version,cpu:os.cpus()[0].model,trials},null,2));
