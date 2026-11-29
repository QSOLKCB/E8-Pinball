// SPDX-License-Identifier: Apache-2.0
import * as legacy from './legacy/v010/replay.js';
import * as current from './core/replay.js';

export function verifyRecording(receipt) {
  const engine = receipt?.gameVersion === '0.1.0' ? legacy : current;
  const state = engine.playReplay(receipt);
  return {gameVersion:receipt.gameVersion, score:state.score, ticks:state.tick,
    phase:state.phase, digest:engine.stateDigest(state)};
}
