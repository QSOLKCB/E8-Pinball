// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {TRACKS,compilePattern} from '../game/tracker.js';
import {CABINET_GAINS} from '../game/audio.js';
import {renderMechanical,mechanicalPreset,mapContact,cabinetLevel} from '../game/steel.js';
function signal(pcm) {
  let squares=0,peak=0,clipped=0;
  for(const x of pcm){squares+=x*x;peak=Math.max(peak,Math.abs(x));if(Math.abs(x)>=1)clipped++;}
  return {peak,rms:Math.sqrt(squares/pcm.length),peakDbFS:20*Math.log10(peak),
    rmsDbFS:10*Math.log10(squares/pcm.length),clipped};
}
const track=TRACKS.find(t=>t.id==='copper'),score=compilePattern(track,0).renderAll();
const music=Float32Array.from(score,v=>v/32768*CABINET_GAINS.music);
const levels={copperFirstPhrase:signal(music)},mixed=Float32Array.from(music);
const state={ball:{x:180,y:100,vx:4,vy:3,layer:'field'}};
for(const type of ['flip','rail','bumper','wire-entry']){
  const cue=mapContact({type,id:0,impact:4},state);
  const preset={...mechanicalPreset(cue.id),pan:cue.pan,speed:5,strength:cue.strength};
  const pcm=renderMechanical(preset);
  const voice=Float32Array.from(pcm,x=>x/32768*CABINET_GAINS[cue.bus]);
  levels[type]=signal(voice);
}
const coincide=Array.from({length:24},()=>renderMechanical({...mechanicalPreset('wire-entry'),strength:1,pan:-1}));
const roll=renderMechanical({...mechanicalPreset('rolling'),layer:'wire',material:'chrome',speed:16,pan:-1,strength:1});
for(let i=0;i<mixed.length;i++){
  let v=mixed[i]+roll[i%roll.length]/32768;
  for(const impulse of coincide)if(i<impulse.length)v+=impulse[i]/32768*CABINET_GAINS.mechanical;
  mixed[i]=cabinetLevel(v);
}
const summed=signal(mixed);assert.equal(summed.clipped,0);assert.ok(summed.peak<=.981);
console.log(JSON.stringify({runtime:process.version,gains:CABINET_GAINS,master:1,sourceRate:48000,
  domain:'Canonical arithmetic using the live presets and bus gains. Native resampling and speakers excluded.',
  levels,workload:'Copper pattern 0, 24 synchronous full-strength wire entry impacts panned left and continuous chrome rolling at speed 16',summed},null,2));
