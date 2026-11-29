// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createExperiment,stepExperiment,experimentReceipt,verifyExperimentReceipt} from '../game/lab-model.js';
import {TABLE} from '../game/core/table.js';

test('Weyl Ascent lab distinguishes a rollback and a completed elevated route in reproducible receipts',()=>{
  for (const [speed,expected] of [[3,'ramp-rollback'],[8,'wire-exit']]) {
    const exp=createExperiment('ramp',{value:speed});
    const layers=new Set();
    while(!exp.done && !exp.eventCounts[expected]) {
      stepExperiment(exp);
      layers.add(exp.state.ball.layer);
    }
    assert.equal(exp.eventCounts['ramp-entry'],1);
    assert.equal(exp.eventCounts[expected],1);
    assert(layers.has('ramp'));assert.equal(layers.has('wire'),speed===8);
    assert.deepEqual(verifyExperimentReceipt(experimentReceipt(exp)).events,exp.eventCounts);
  }
});
test('wire specimen uses a physically acquired crest state for both speed limits',()=>{
  for(const speed of [6.5,10]) {
    const exp=createExperiment('wire',{value:speed});
    assert.equal(exp.state.ball.layer,'wire');
    assert(exp.state.ball.z>0 && exp.state.ball.pathS>0);
    const r=experimentReceipt(exp);
    assert.equal(r.energy.potential,TABLE.route.verticalGravity*exp.state.ball.z-TABLE.mechanics.gravity*exp.state.ball.y);
    while(!exp.done && !exp.eventCounts['wire-exit'])stepExperiment(exp);
    assert.equal(exp.eventCounts['wire-exit'],1);
    assert.equal(exp.state.ball.layer,'field');
    assert.equal(exp.state.ball.z,0);
  }
});
