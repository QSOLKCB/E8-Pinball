// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createExperiment,stepExperiment,experimentReceipt,predictExperiment,referenceBall,verifyExperimentReceipt,EXPERIMENTS} from '../game/lab-model.js';
import {FixedClock} from '../vendor/vanillajs/modules/time/index.js';
import {stepGame} from '../game/core/game.js';

test('every selectable rig resets exactly and exports bounded, deterministic observations',()=>{
  for(const {id} of EXPERIMENTS) {
    function run() {
      const exp=createExperiment(id);
      for(let j=0;j<200 && !exp.done;j++)stepExperiment(exp);
      return experimentReceipt(exp);
    }
    const a=run(),b=run();
    assert.deepEqual(a,b,id);assert.deepEqual(verifyExperimentReceipt(JSON.parse(JSON.stringify(a))),a);
    assert(a.ticks>0 && a.recentContacts.length<=64 && a.samples.length<=162,id);
    assert(Number.isFinite(a.energy.total),id);
  }
  for(const opts of [{value:NaN},{value:30.2},{hz:480},{substeps:4}])
    assert.throws(()=>createExperiment('rail',opts));
  assert.throws(()=>createExperiment('missing'));
  const receipt=experimentReceipt(createExperiment('rail'));
  assert.throws(()=>verifyExperimentReceipt({...receipt,ticks:99999999}),/duration/);
  assert.throws(()=>verifyExperimentReceipt({...receipt,finalBall:{}}),/diverged/);
});

test('forecasts exercise production ticks without advancing a specimen or mutating receipts',()=>{
  const exp=createExperiment('bumper');
  const before=experimentReceipt(exp),p=predictExperiment(exp,31);
  const state=structuredClone(exp.state);
  for(let n=0;n<31;n++)stepGame(state);
  assert.deepEqual(p.at(-1),{x:state.ball.x,y:state.ball.y});
  assert.deepEqual(before,experimentReceipt(exp));
  for(let n=0;n<31;n++)stepExperiment(exp);
  assert(exp.contactCounts['bumper-coil']>0);
  assert(exp.work['bumper-coil']>0);
});

test('controlled hardware fixtures exercise the named component',()=>{
  for(const [id,kind] of [['rail','rail'],['capsule','rail'],['flipper','flipper'],
    ['high-speed','rail'],['plunger','plunger'],['sling','sling-coil'],['timing','flipper'],['nudge','nudge']]) {
    const exp=createExperiment(id);
    while(!exp.done && !(exp.contactCounts[kind]>0))stepExperiment(exp);
    assert(exp.contactCounts[kind]>0,id);
  }
  const exp=createExperiment('spin'),initial=exp.state.ball.spin;
  while(!exp.contactCounts.rail && !exp.done)stepExperiment(exp);
  assert.notEqual(exp.state.ball.spin,initial);
  assert(exp.lastContact.energyAfter<=exp.lastContact.energyBefore);
});

test('slow playback changes wall duration and preserves solver results at equal ticks',()=>{
  function render(scale) {
    const exp=createExperiment('plunger'),clock=new FixedClock();
    for(let frame=0;frame<24/scale;frame++)clock.advance(1/60,()=>stepExperiment(exp),scale);
    return experimentReceipt(exp);
  }
  assert.deepEqual(render(1),render(.25));
  assert.deepEqual(render(1),render(.0625));
});
test('bounded laboratory rates reproduce the analytic rail endpoint at equal physical times',()=>{
  for(const hz of [60,120,240,480])for(const substeps of [1,2,3,6]) {
    const exp=createExperiment('rate',{hz,substeps});
    for(let tick=0;tick<hz/4;tick++)stepExperiment(exp);
    const reference=referenceBall(exp);
    assert.equal(exp.contactCounts.rail,1);
    assert(Math.hypot(reference.x-exp.state.ball.x,reference.y-exp.state.ball.y)<1e-7);
  }
});
