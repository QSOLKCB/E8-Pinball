// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCopperPanel} from '../game/copper-panel.js';
import {renderSource,writeAudioDocument,readAudioDocument} from '../game/foundry-format.js';
import {INSTRUMENTS} from '../game/tracker.js';
import {createRecorder} from '../game/core/replay.js';

test('Foundry authoring before a game and Copper reacting to live ticks preserve the complete accepted receipt',()=>{
  const original=JSON.parse(readFileSync(new URL('./fixtures/geometry-v020.json',import.meta.url)));
  const draft={...INSTRUMENTS[0],release:3};
  const doc=readAudioDocument(writeAudioDocument('instrument',draft));
  assert(renderSource({kind:'instrument',instrument:doc.data,note:61,volume:45,channel:0}).pcm.some(Boolean));
  assert.notEqual(INSTRUMENTS[0].release,3);
  const prior=globalThis.ImageData;
  let draws=0,last;
  globalThis.ImageData=class {constructor(data){this.data=data;}};
  try {
    const panel=createCopperPanel({getContext:()=>({putImageData(img){draws++;last=img.data.slice();}})});
    const standby=last;
    const r=createRecorder(original.seed);
    let mask=0,edge=0;
    for(let tick=0;tick<original.ticks;tick++) {
      if(original.inputs[edge]?.[0]===tick) mask=original.inputs[edge++][1];
      r.step(mask);
      for(const e of r.state.events) panel.event(e.type);
      panel.update(tick*1000/120,true,()=>({channels:[40,20,50,55],pattern:1}));
    }
    assert(draws>20 && draws<original.ticks/5);
    assert.notDeepEqual(last,standby);
    panel.update(40000,false,()=>assert.fail('Disabled display sampled transport'));
    assert.deepEqual(last,standby);
    assert.deepEqual(r.finish(),{...original,gameVersion:'0.3.0'});
  }finally{if(prior)globalThis.ImageData=prior;else delete globalThis.ImageData;}
});
