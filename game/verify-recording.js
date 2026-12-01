// SPDX-License-Identifier: Apache-2.0
import * as legacy from './legacy/v010/replay.js';
import * as current from './core/replay.js';
import {MATCH_VERSION,playMatchReplay,matchScores} from './core/match.js';

export function verifyRecording(receipt) {
  if(receipt?.gameVersion===MATCH_VERSION){
    const match=playMatchReplay(receipt),scores=matchScores(match);
    return {gameVersion:MATCH_VERSION,score:Math.max(...scores),scores,players:scores.length,
      profile:match.profile,ticks:match.tick,phase:match.phase,digest:current.stateDigest(match)};
  }
  const engine = receipt?.gameVersion === '0.1.0' ? legacy : current;
  const state = engine.playReplay(receipt);
  return {gameVersion:receipt.gameVersion, score:state.score, ticks:state.tick,
    phase:state.phase, digest:engine.stateDigest(state)};
}
