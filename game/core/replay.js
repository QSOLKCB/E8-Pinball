// SPDX-License-Identifier: Apache-2.0
import {TABLE,HZ,createGame,stepGame} from './game.js';
import {SUBSTEPS,MAX_IMPACTS,PHYSICS_VERSION,ARCADE_PHYSICS_VERSION,ARCADE_TABLE_REVISION,flipperMechanics} from './physics.js';

const VERSION = '0.3.0';
const ARCADE_VERSION = '0.3.1';
function identity(profile) {
  flipperMechanics(profile);
  return profile==='arcade' ? {gameVersion:ARCADE_VERSION,revision:ARCADE_TABLE_REVISION,physics:ARCADE_PHYSICS_VERSION} :
    {gameVersion:VERSION,revision:TABLE.revision,physics:PHYSICS_VERSION};
}
const RAIL_SOLVER = 'swept-capsule-v1';
const MAX_TICKS = HZ*60*60; // one hour of evidence per recording

// FNV-1a over the UTF-16 code units of canonical, construction-ordered state.
// A small deterministic checksum for game evidence, not an authenticity signature.
export function stateDigest(state) {
  let h = 2166136261;
  const data = JSON.stringify(state);
  for (let i=0; i<data.length; i++) h = Math.imul(h ^ data.charCodeAt(i),16777619);
  return (h >>> 0).toString(16).padStart(8,'0');
}
export function createRecorder(seed=1,profile='precision') {
  const id=identity(profile);
  const state = createGame(seed);
  const inputs = [];
  let lastMask = 0;
  return {
    state,
    step(mask=0) {
      if (state.phase === 'over') return;
      const tick = state.tick;
      stepGame(state,mask,undefined,profile);
      if (mask !== lastMask && tick < MAX_TICKS) inputs.push([tick,mask]);
      lastMask = mask;
    },
    finish() {
      if (state.tick > MAX_TICKS) throw new Error('Replay exceeds one hour');
      return {schemaVersion:2,gameVersion:id.gameVersion,tableId:TABLE.id,tableRevision:id.revision,
        simulation:{physicsVersion:id.physics,hz:HZ,substeps:SUBSTEPS,maxImpacts:MAX_IMPACTS,railSolver:RAIL_SOLVER},seed,inputs:inputs.map(p=>p.slice()),ticks:state.tick,
        finalScore:state.score,finalDigest:stateDigest(state)};
    },
  };
}
export function validateReplay(r) {
  if (r?.schemaVersion !== 2 || !['0.2.0', VERSION, ARCADE_VERSION].includes(r.gameVersion)) throw new Error('Unsupported game or replay schema version');
  const id=identity(r.gameVersion===ARCADE_VERSION?'arcade':'precision');
  if (r.tableId !== TABLE.id
      || r.tableRevision !== id.revision || r.simulation?.hz !== HZ || r.simulation?.substeps !== SUBSTEPS
      || r.simulation.physicsVersion !== id.physics || r.simulation.maxImpacts !== MAX_IMPACTS || r.simulation.railSolver !== RAIL_SOLVER
      || !Number.isInteger(r.seed) || r.seed < 0 || r.seed > 0xffffffff
      || !Number.isSafeInteger(r.ticks) || r.ticks < 0 || r.ticks > MAX_TICKS
      || !Number.isSafeInteger(r.finalScore) || r.finalScore < 0
      || typeof r.finalDigest !== 'string' || !/^[0-9a-f]{8}$/.test(r.finalDigest)
      || !Array.isArray(r.inputs) || r.inputs.length > r.ticks) throw new Error('Invalid replay header');
  let previous = -1, previousMask = 0;
  for (const pair of r.inputs) {
    if (!Array.isArray(pair) || pair.length !== 2 || !Number.isInteger(pair[0])
        || pair[0] <= previous || pair[0] >= r.ticks || !Number.isInteger(pair[1])
        || pair[1] < 0 || pair[1] > 63 || pair[1] === previousMask) throw new Error('Invalid replay inputs');
    [previous,previousMask] = pair;
  }
  return r;
}
export function playReplay(raw) {
  const r = validateReplay(raw);
  const profile=r.gameVersion===ARCADE_VERSION?'arcade':'precision';
  const state = createGame(r.seed);
  let index = 0, mask = 0;
  for (let tick=0; tick<r.ticks; tick++) {
    if (state.phase === 'over') throw new Error('Replay extends past game over');
    if (index < r.inputs.length && r.inputs[index][0] === tick) mask = r.inputs[index++][1];
    stepGame(state,mask,undefined,profile);
  }
  if (state.score !== r.finalScore || stateDigest(state) !== r.finalDigest) throw new Error('Replay diverged');
  return state;
}
