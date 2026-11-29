// SPDX-License-Identifier: Apache-2.0
import {TABLE,stepGame} from './core/game.js';
import {routeModel,routeExperimentStart} from './core/route.js';
export const routeExperiments=[
  ['ramp','Weyl Ascent','Cross the entry lips and test the crest energy threshold.','Entry speed',1,10,.25,7],
  ['wire','Gosset Return','Inspect an acquired wireform ball from crest to inlane.','Entry speed',6.5,10,.25,8]
];
export function seedRouteExperiment(state,id,value) {
  routeExperimentStart(state,value);
  if(id==='wire') {
    for(let n=0;n<400 && state.ball.layer!=='wire';n++)stepGame(state,0);
    if(state.ball.layer!=='wire')throw Error('Could not acquire wireform at the selected speed');
  }
}
export const routeOutline=()=>routeModel(TABLE);
