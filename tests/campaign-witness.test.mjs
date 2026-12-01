// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {playMatchReplay} from '../game/core/match.js';
import {verifyRecording} from '../game/verify-recording.js';

// Public-input receipt captured by the seeded campaign qualification, with no
// injected events, ball positions or awarded score.
test('a real seeded wizard finale completes and replays to its full match digest',()=>{
  const receipt=JSON.parse(readFileSync(new URL('./fixtures/beyond-finale.json',import.meta.url)));
  const match=playMatchReplay(receipt);
  assert.equal(match.phase,'over');
  assert(match.players.some(p=>p.campaign.cycles>0));
  assert.deepEqual(match.players.map(p=>p.score),receipt.finalScores);
  assert.equal(verifyRecording(receipt).digest,receipt.finalDigest);
});
