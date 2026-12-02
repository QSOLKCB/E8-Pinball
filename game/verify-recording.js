// SPDX-License-Identifier: Apache-2.0
import * as legacy from './legacy/v010/replay.js';
import * as current from './core/replay.js';
import {MATCH_VERSION,playMatchReplay,matchScores} from './core/match.js';

import {MULTI_VERSION,playMultiReplay} from './core/multiball.js';

import {COLLECTION_VERSION,playCollectionReplay} from './core/collection-replay.js';
export function verifyRecording(receipt) {
 if(receipt?.gameVersion===COLLECTION_VERSION){
  const model=playCollectionReplay(receipt),scores=model.players?matchScores(model):[model.score];
  return {gameVersion:COLLECTION_VERSION,tableId:receipt.tableId,mode:receipt.mode,profile:receipt.profile,
   score:Math.max(...scores),scores,players:scores.length,ticks:model.tick,phase:model.phase,digest:current.stateDigest(model)};
 }
  if(receipt?.gameVersion===MULTI_VERSION){
    const s=playMultiReplay(receipt);
    return {gameVersion:MULTI_VERSION,score:s.score,profile:s.multi.profile,ticks:s.tick,phase:s.phase,digest:current.stateDigest(s)};
  }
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
