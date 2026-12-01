// SPDX-License-Identifier: Apache-2.0
// E8-RULES-001: original stereo chip reward phrases, independent of the
// archived Vector Rush and mechanical/Foundry renderer identities.
import {CHIP_AUDIO_RATE,PAULA_CLOCK,createChipAudio,makeChipWave} from '../vendor/vanillajs/modules/chip-audio/index.js';
import {freezeTree} from './tracker-values.js';

const phrases=freezeTree({
  'shot-chain':{lead:[67,74],bass:[43,50],ms:48},
  'relay-start':{lead:[60,64,67],bass:[48,null,55],ms:58},
  'relay-complete':{lead:[64,67,72,76],bass:[48,52,55,60],ms:70},
  'circuit-start':{lead:[62,69,74],bass:[50,null,57],ms:68},
  'circuit-complete':{lead:[62,69,74,77,81],bass:[50,57,62,65,69],ms:70},
  'storm-start':{lead:[55,67,70,74,79],bass:[43,null,50,null,55],ms:78},
  'storm-hit':{lead:[76,79],bass:[52,55],ms:48},
  'storm-complete':{lead:[67,70,74,79,82,86],bass:[43,46,50,55,58,62],ms:85},
  'finale-start':{lead:[60,67,72,79,84],bass:[36,43,48,55,60],ms:92},
  'finale-complete':{lead:[60,64,67,72,76,79,84,88],bass:[36,40,43,48,52,55,60,64],ms:100},
  'challenge-expired':{lead:[64,60,55],bass:[48,null,43],ms:66}
});
export const REWARD_CUES=Object.freeze(Object.keys(phrases));
export function rewardScore(id) {
  if(!Object.hasOwn(phrases,id))throw RangeError('Unknown reward phrase');
  const p=phrases[id],step=Math.round(CHIP_AUDIO_RATE*p.ms/1000);
  const frames=p.lead.length*step,events=[];
  const waves=[makeChipWave({wave:'triangle',frames:16}),makeChipWave({wave:'square',frames:16,duty:96})];
  for(const [channel,notes] of [p.bass,p.lead].entries()){
    notes.forEach((note,index)=>{
      if(note===null)return;
      const period=Math.max(124,Math.round(PAULA_CLOCK.pal/(16*440*2**((note-69)/12))));
      events.push({id:events.length+1,channel,start:index*step,duration:step,gate:Math.floor(step*.65),
        period,volume:channel===0?36:42,attack:0,decay:1,sustain:9,release:0,sample:waves[channel],loop:true});
    });
  }
  return createChipAudio({frames,events,filter:'off'});
}
