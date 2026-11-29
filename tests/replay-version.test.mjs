import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyRecording} from '../game/verify-recording.js';
import {createRecorder} from '../game/core/replay.js';

const legacy = JSON.parse(readFileSync(new URL('./fixtures/geometry-v010.json',import.meta.url)));

test('tagged 0.1.0 physics verifies its completed-game fixture',()=>{
  const result = verifyRecording(legacy);
  assert.equal(result.phase,'over');
  assert.equal(result.digest,legacy.finalDigest);
  assert.equal(result.score,legacy.finalScore);
});
test('schema dispatch rejects mixed versions, forged outcomes and unknown solver configurations',()=>{
  const recorder=createRecorder(12);
  for (let tick=0;tick<300;tick++) recorder.step(tick<23?4:0);
  const current=recorder.finish();
  assert.equal(verifyRecording(current).digest,current.finalDigest);
  for(const bad of [{...legacy,gameVersion:'0.2.0'},{...current,gameVersion:'0.1.0'},
    {...current,gameVersion:'9.9.9'},{...legacy,finalDigest:'badbeef0'},
    {...current,simulation:{...current.simulation,maxImpacts:10}}]) assert.throws(()=>verifyRecording(bad));
});
