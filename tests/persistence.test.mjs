import test from 'node:test';
import assert from 'node:assert/strict';
import {loadScores, addScore} from '../game/persistence.js';

test('scores survive unavailable storage, invalid data and quota failures', () => {
  for (const raw of ['{}', '[null]', '[-1]', '[1.5]', 'x'.repeat(513), '[1,2,3,4,5,6]']) {
    assert.deepEqual(loadScores({getItem: () => raw}), []);
  }
  const broken = {getItem() { throw Error(); }, setItem() { throw Error(); }};
  assert.deepEqual(loadScores(broken), []);
  assert.deepEqual(addScore([12], 20, broken), [20,12]);
  let raw;
  const store = {setItem(k,v) { raw = v; }, getItem() { return raw; }};
  assert.deepEqual(addScore([10,9,8,7,6], 11, store), [11,10,9,8,7]);
  assert.deepEqual(loadScores(store), [11,10,9,8,7]);
});

test('a stale cabinet preserves scores recorded by a second tab, including ties', () => {
  let raw = '[900,800,800]';
  const store = {getItem() { return raw; }, setItem(k,v) { raw = v; }};
  assert.deepEqual(addScore([800,800,700],850,store),[900,850,800,800,700]);
});
