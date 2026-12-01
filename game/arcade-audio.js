// SPDX-License-Identifier: Apache-2.0
// Original late-1980s arcade arrangement and cues for the pinned VANILLAJS chip mixer.
import {CHIP_AUDIO_RATE,PAULA_CLOCK,createChipAudio,makeChipWave} from '../vendor/vanillajs/modules/chip-audio/index.js';
import {freezeTree} from './tracker-values.js';

const sections=[
  ['Insert coin',40,[0,3,7,12],[64,67,69,71,74,71]],
  ['Vector rush',43,[0,4,7,12],[67,71,74,76,79,74]],
  ['Bonus stage',45,[0,3,7,12],[69,72,76,79,81,76]],
  ['Last credit',47,[0,3,7,10],[71,74,76,78,81,78]]
];
function pattern([name,root,chord,lead],index) {
  const rows=Array.from({length:16},()=>[null,null,null,null]);
  function put(row,ch,note,instrument,volume,span=1,gate=70,effect='none') {
    rows[row][ch]={note,instrument,volume,span,gate,effect};
  }
  for(let row=0;row<16;row+=2) {
    put(row,0,root+[0,12,0,7,0,12,10,7][row/2],'reactor',row%4===0?36:28,2,72);
  }
  const onsets=[0,3,6,8,11,14];
  onsets.forEach((row,i)=>put(row,1,lead[i],'paula',i===0?34:27,(onsets[i+1]??16)-row,78));
  for(let row=0;row<16;row++) put(row,2,root+12+chord[(row+index)%4],'copper',row%4===0?20:13,1,58);
  for(let row=0;row<16;row+=2) {
    const drum=row%8===0?'kick':row%8===4?'snare':row===14&&index%2?'tom':'hat';
    put(row,3,{kick:53,snare:63,tom:56,hat:70}[drum],drum,drum==='hat'?13:32,1,82);
  }
  return {name,rows};
}
export const ARCADE_TRACK=freezeTree({id:'arcade',title:'Vector Rush · 1988',tempo:148,speed:6,
  order:[0,1,0,2,1,3,2,3],patterns:sections.map(pattern)});

// Keep the electromechanical impact underneath a short, original chip accent.
const cues=freezeTree({
  flip:[48,55],heel:[47,52],tip:[57,64],bumper:[55,67,74],sling:[65,57],
  target:[72,79],rollover:[76],launch:[48,60,67,72],save:[67,72,79],
  'ramp-entry':[60,67], 'wire-entry':[72,76], 'wire-exit':[76,72],
  score:[72,79],'score-pair':[67,72,76],award:[60,64,67,72,79],
  start:[48,55,60,67],warning:[57,54],tilt:[48,43,36],drain:[60,55,48,43],
  'flipper-stop':[43],'flipper-release':[52,43],spring:[57,48],rail:[60],glance:[72],
  'plunger-compress':[43,48],'ramp-rollback':[64,55],'wire-reverse':[72,65],
  'guide-wall':[76],'brass-wall':[67],nudge:[40,36],over:[67,64,60,48]
});
export const ARCADE_CUES=Object.freeze(Object.keys(cues));
export function renderArcadeCue(id,frames) {
  if(!Object.hasOwn(cues,id) || !Number.isSafeInteger(frames) || frames<1000 || frames>CHIP_AUDIO_RATE) throw RangeError('Invalid arcade cue');
  const notes=cues[id],sample=makeChipWave({wave:['flip','heel','tip','drain','rail','glance','guide-wall','brass-wall','spring','flipper-stop','flipper-release','nudge','plunger-compress'].includes(id)?'triangle':'square',frames:32,duty:128});
  const events=notes.map((note,i)=>{
    const start=Math.floor(i*frames/notes.length);
    const duration=Math.floor((i+1)*frames/notes.length)-start;
    const frequency=440*2**((note-69)/12);
    return {id:i+1,channel:0,start,duration,gate:Math.max(1,Math.floor(duration*.55)),
      period:Math.max(124,Math.round(PAULA_CLOCK.pal/(32*frequency))),volume:48,attack:0,decay:1,sustain:8,release:0,sample,loop:true};
  });
  const pcm=createChipAudio({frames,events,filter:'off'}).renderAll();
  return Float32Array.from({length:frames},(_,i)=>pcm[2*i]/16384);
}
