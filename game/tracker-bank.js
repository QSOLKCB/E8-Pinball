// SPDX-License-Identifier: Apache-2.0
// Original QSOL-IMC tables. Each melodic waveform describes one 32-byte period.
import {makeChipWave, PAULA_CLOCK, CHIP_AUDIO_RATE, createChipAudio} from '../vendor/vanillajs/modules/chip-audio/index.js';
import {freezeTree, identifier, integer, record, title} from './tracker-values.js';

const harmonics = {
  pulse: [1,.52,.10,-.21,-.17,-.015,.085],
  lead: [1,.26,.28,.06,.11,.05,.035],
  triangle: [1,0,-1/9,0,1/25,0,-1/49],
  bell: [1,0,.34,0,0,.27,0,0,.16],
  pluck: [1,.42,.19,.1,.055],
  organ: [1,.62,.10,.41,0,0,0,.18],
  chime: [.55,0,1,0,.26,0,0,0,0,0,.10],
  choir: [1,.11,.2,.54,.28,.05,.09],
  sub: [1,.11,.09],
  square: [1,0,1/3,0,1/5,0,1/7,0,1/9],
  saw: [1,-1/2,1/3,-1/4,1/5,-1/6,1/7,-1/8],
  bass: [1,.4,.07,.18,.07]
};
const percussion = {kick:1024, snare:1280, hat:768, relay:384, tom:1024, impact:1536};
const definitions = [
  ['copper','Copper Pulse','pulse',1,2,9,1], ['paula','Paula Lead','lead',1,3,9,1],
  ['triangle','Lattice Triangle','triangle',1,2,9,1], ['gosset','Gosset Bell','bell',0,4,3,1],
  ['weyl','Weyl Pluck','pluck',0,3,4,1], ['organ','Dimensional Organ','organ',2,3,10,2],
  ['steel','Resonant Steel','chime',0,3,3,1], ['choir','Eightfold Choir','choir',3,3,10,2],
  ['sub','Subharmonic Drive','sub',1,2,11,1], ['reactor','Square Reactor','square',1,2,8,1],
  ['saw','Industrial Saw','saw',1,2,7,1], ['bass','Mechanical Bass','bass',0,3,7,1],
  ['kick','Eight-bit Kick','kick',0,2,8,0], ['snare','Metallic Snare','snare',0,3,9,0],
  ['hat','Noise Hi-hat','hat',0,1,5,0], ['relay','Relay Percussion','relay',0,1,6,0],
  ['tom','Digital Tom','tom',0,3,8,1], ['impact','Industrial Impact','impact',0,3,8,1]
];
export const INSTRUMENTS = freezeTree(definitions.map(([id,name,voice,attack,decay,sustain,release],i) =>
  ({id,name,voice,attack,decay,sustain,release,seed:240+i})));
export function validateInstrument(def) {
  record(def,['id','name','voice','attack','decay','sustain','release','seed']);
  identifier(def.id); title(def.name);
  if (typeof def.voice !== 'string' || !(Object.hasOwn(harmonics,def.voice) || Object.hasOwn(percussion,def.voice))) throw RangeError('Unsupported voice');
  for (const field of ['attack','decay','sustain','release']) integer(def[field],0,15,field);
  integer(def.seed,0,0xffffffff,'Noise seed');
  return def;
}
export function instrumentLoop(def) {
  return Object.hasOwn(harmonics,validateInstrument(def).voice);
}

const tau = 2*Math.PI;
function drum(voice, t, u, noise, previous) {
  // t is nominal source time at 8 kHz. Playback time follows the note period.
  const tone = (hz, fall) => Math.sin(tau * hz * t) * Math.exp(-fall*u);
  switch (voice) {
    case 'kick': return .94*Math.sin(tau*(50*t+.98*(1-Math.exp(-60*t))))*Math.exp(-5*u) + .10*noise*Math.exp(-70*u);
    case 'snare': return .6*(noise-.38*previous)*Math.exp(-5*u)+.28*tone(191,7)+.19*tone(313,9);
    case 'hat': return .62*(noise-previous)*Math.exp(-6*u)+.09*tone(2901,9);
    case 'relay': return .60*tone(875,13)+.26*tone(2405,14)+.4*noise*Math.exp(-25*u);
    case 'tom': return Math.sin(tau*(103*t+.64*(1-Math.exp(-49*t))))*Math.exp(-4.4*u)+.16*tone(211,6);
    case 'impact': return .48*tone(123,6)+.29*tone(433,4)+.22*tone(727,3)+.30*noise*Math.exp(-18*u);
  }
}
export function renderInstrument(def) {
  validateInstrument(def);
  const periodic = Object.hasOwn(harmonics,def.voice);
  const length = periodic ? 32 : percussion[def.voice];
  const source = new Float64Array(length);
  const noise = periodic ? null : makeChipWave({wave:'noise',frames:length,seed:def.seed});
  let sum=0, weightSum=0;
  for (let i=0; i<length; i++) {
    const u = i/(length-1);
    if (periodic) {
      source[i] = harmonics[def.voice].reduce((v,a,h)=>v+a*Math.sin(tau*(h+1)*i/length),0);
    } else {
      source[i] = drum(def.voice,i/8000,u,noise[i]/128,(noise[i-1]||0)/128)
        * Math.min(1,i/4,(length-1-i)/16);
    }
    sum+=source[i];
    weightSum+=periodic ? 1 : Math.sin(Math.PI*u)**2;
  }
  let peak=0;
  for (let i=0; i<length; i++) {
    source[i]-=sum/weightSum*(periodic ? 1 : Math.sin(Math.PI*i/(length-1))**2);
    peak=Math.max(peak,Math.abs(source[i]));
  }
  const pcm=Int8Array.from(source,value=>Math.round(116*value/peak));
  if (!periodic) return pcm;
  // Rotate the cycle to its shallowest slope. The wrap is an ordinary
  // adjacent sample pair and pitch retains exactly 32 samples per cycle.
  let seam=0;
  for (let i=1;i<length;i++) {
    if (Math.abs(pcm[i]-pcm[i-1])<Math.abs(pcm[seam]-pcm[(seam+length-1)%length])) seam=i;
  }
  return Int8Array.from(pcm,(_,i)=>pcm[(i+seam)%length]);
}

export function notePeriod(midi, cycle=32) {
  integer(midi,30,96,'MIDI note'); integer(cycle,8,128,'Cycle length');
  return Math.max(124,Math.min(65535,Math.round(PAULA_CLOCK.pal/(440*2**((midi-69)/12)*cycle))));
}
// Model times published inside the pinned chip-audio implementation.
const ratesMs=[2,8,16,24,38,56,68,80,100,250,500,800,1000,3000,5000,8000];
export function releaseFrames(def) { return ratesMs[def.release]*144; }
export function envelopeStage(def,frame,gate) {
  for (const field of ['attack','decay','sustain','release']) {
    const entry=Object.getOwnPropertyDescriptor(def,field);
    if (!entry || !Object.hasOwn(entry,'value')) throw TypeError('Missing envelope field');
    integer(entry.value,0,15,field);
  }
  integer(frame,0,384000,'Envelope frame'); integer(gate,1,384000,'Gate frame');
  const attack=ratesMs[def.attack]*48, decay=ratesMs[def.decay]*144, sustain=def.sustain*17;
  const held=n=>n<attack?Math.floor((n+1)*255/attack):
    n<attack+decay?255-Math.floor((255-sustain)*(n-attack+1)/decay):sustain;
  if (frame<gate) return {stage:frame<attack?'attack':frame<attack+decay?'decay':'sustain',level:held(frame)};
  const elapsed=frame-gate, length=releaseFrames(def);
  return elapsed>=length?{stage:'off',level:0}:
    {stage:'release',level:Math.floor(held(gate-1)*(length-elapsed-1)/length)};
}
export function auditionInstrument(def,midi=60,volume=32,channel=1) {
  validateInstrument(def); integer(volume,0,64,'Volume'); integer(channel,0,3,'Channel');
  const gate=14400, frames=Math.min(8*CHIP_AUDIO_RATE,gate+releaseFrames(def));
  return createChipAudio({frames,events:[{id:1,start:0,duration:frames,gate,
    period:notePeriod(midi),channel,volume,attack:def.attack,decay:def.decay,sustain:def.sustain,release:def.release,
    sample:renderInstrument(def),loop:instrumentLoop(def)}]});
}
