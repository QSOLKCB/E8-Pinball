// SPDX-License-Identifier: Apache-2.0
import {readFile,stat} from 'node:fs/promises';
import {playReplay,stateDigest} from '../game/core/replay.js';

const file=process.argv[2];
if (!file) throw Error('Usage: node scripts/replay.mjs path/to/e8-geometry-replay.json');
if ((await stat(file)).size > 8*1024*1024) throw Error('Receipt exceeds the input size limit');
const state=playReplay(JSON.parse(await readFile(file,'utf8')));
console.log(JSON.stringify({score:state.score,ticks:state.tick,phase:state.phase,digest:stateDigest(state)}));
