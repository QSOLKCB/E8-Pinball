// SPDX-License-Identifier: Apache-2.0
// Original cabinet impulse responses. Frequencies are tuning choices, in Hz.
import {CHIP_AUDIO_RATE as RATE} from '../vendor/vanillajs/modules/chip-audio/index.js';

const materials = {
  rubber: [1,2.08,3.42], wood: [1,1.53,2.86], steel: [1,2.71,4.16],
  brass: [1,1.91,3.38], chrome: [1,2.36,5.11],
};
export const MATERIALS = Object.freeze(Object.keys(materials));
// Material, lowest mode Hz, duration seconds, damping, transient noise, and
// optional secondary striker delays (seconds) / pitch ratios.
const designs = {
  flip: ['steel',153,.078,.82,.40,[[.009,1.63]]],
  'flipper-stop':['wood',310,.048,.83,.42],
  'flipper-release':['steel',213,.064,.7,.35],
  spring:['steel',489,.092,.46,.19],
  heel:['rubber',129,.065,.87,.40],
  tip:['rubber',243,.071,.74,.34],
  rail:['steel',1061,.13,.50,.14],
  glance:['steel',1741,.065,.65,.22],
  bumper:['rubber',152,.16,.83,.24,[[.012,.69]]],
  sling:['rubber',247,.098,.82,.34,[[.009,.57]]],
  target:['steel',626,.095,.68,.42],
  rollover:['wood',759,.039,.94,.51,[[.014,.84]]],
  'plunger-compress':['steel',389,.10,.64,.35],
  launch:['wood',173,.13,.7,.46,[[.016,2.2]]],
  drain:['wood',107,.25,.70,.35,[[.045,1.49],[.113,.79]]],
  save:['steel',252,.23,.72,.30,[[.074,.71]]],
  'ramp-entry':['brass',647,.14,.52,.19],
  'ramp-rollback':['brass',389,.17,.48,.26,[[.044,.82]]],
  'wire-entry':['chrome',1173,.19,.38,.14],
  'wire-reverse':['chrome',890,.14,.53,.18],
  'wire-exit':['wood',242,.18,.64,.29,[[.012,3.1]]],
  'guide-wall':['chrome',1441,.09,.52,.18],
  'brass-wall':['brass',783,.093,.53,.20],
  nudge:['wood',83,.17,.8,.47],
  warning:['steel',423,.15,.67,.25,[[.071,1]]],
  tilt:['steel',131,.36,.46,.26,[[.106,1.19],[.212,.79]]],
  start:['wood',201,.21,.73,.36,[[.056,1.5]]],
  score:['brass',659,.12,.62,.045],
  'score-pair':['brass',523.25,.26,.46,.03,[[.09,1.5]]],
  award:['brass',392,.40,.45,.025,[[.075,1.25],[.15,1.5],[.23,2]]],
  over:['brass',392,.5,.52,.035,[[.105,.84],[.215,.75],[.319,.667]]],
  rolling:['wood',168,.2,.5,.65],
};
export const MECHANISMS = Object.freeze(Object.keys(designs));
const fields = ['id','material','strength','speed','resonance','duration','damping','noise','pan','layer','seed'];
export function mechanicalPreset(id) {
  if (!MECHANISMS.includes(id)) throw RangeError('Unknown cabinet mechanism');
  const [material,,duration,damping,noise] = designs[id];
  return {id,material,strength:.8,speed:8,resonance:.52,duration,damping,noise,pan:0,layer:'field',seed:0xe8};
}
export function validateMechanical(p) {
  if (!p || ![Object.prototype,null].includes(Object.getPrototypeOf(p)) ||
      Reflect.ownKeys(p).length!==fields.length || fields.some(k=>{
        const d=Object.getOwnPropertyDescriptor(p,k);
        return !d || !Object.hasOwn(d,'value') || !d.enumerable;
      })) throw TypeError('Invalid cabinet preset fields');
  if (!MECHANISMS.includes(p.id) || !MATERIALS.includes(p.material) ||
      !['field','ramp','wire'].includes(p.layer)) throw RangeError('Invalid cabinet voice or surface');
  for (const [key,lo,hi] of [['strength',0,1],['speed',0,16],['resonance',0,1],['duration',.02,.5],
      ['damping',0,1],['noise',0,1],['pan',-1,1],['seed',0,0xffffffff]]) {
    if (!Number.isFinite(p[key]) || p[key]<lo || p[key]>hi) throw RangeError('Invalid '+key);
  }
  if (!Number.isInteger(p.seed)) throw RangeError('Invalid noise seed');
  return p;
}
export function rollingParameters(layer,speed) {
  const s = Math.min(16,Math.max(0,speed));
  return {rate:.38+.092*s,gain:.075*Math.sqrt(s/16),material:
    layer==='wire'?'chrome':layer==='ramp'?'brass':'wood'};
}
const contactRate=speed=>.85+.01875*speed;
export function impactLevel(impact) {return Math.sqrt(Math.min(16,Math.max(0,impact))/16);}

// Source is private to each call. Hardware playback applies strength and pan
// outside this buffer so rapidly changing contacts share a single original sample.
export function mechanicalSource(p) {
  validateMechanical(p);
  const frames=Math.round(RATE*p.duration);
  const samples=new Int16Array(frames);
  let rng=p.seed||0x9270;
  const noise=()=>{rng^=rng<<13; rng^=rng>>>17; rng^=rng<<5; return (rng>>>0)/2147483648-1;};
  if (p.id==='rolling') {
    // A periodic roughness profile. Integer cycles close exactly at the seam.
    const cycles= p.layer==='wire'?[31,67,155]:p.layer==='ramp'?[19,43,95]:[9,17,37];
    const modes=[...cycles,...cycles.map(n=>n*3+1)];
    const phases=modes.map(()=>noise()*Math.PI);
    const ratios=materials[p.material];
    for(let i=0;i<frames;i++) {
      const theta=2*Math.PI*i/frames;
      let value=0;
      for(let k=0;k<modes.length;k++) {
        const harmonic=modes[k]+Math.round(ratios[k%3]*p.resonance);
        const weight=k<3?1/(k+2):p.noise/(k*(1+p.damping));
        value+=Math.sin(theta*harmonic+phases[k])*weight;
      }
      // At maximum noise and minimum damping the six weights sum to <1.867.
      samples[i]=Math.round(value*16000);
    }
    return samples;
  }
  const [,pitch,,,,strikers=[]]=designs[p.id];
  for (const [delay,ratio] of [[0,1],...strikers]) {
    const start=Math.round(delay*RATE),length=frames-start;
    if(length<1) continue;
    const frequency=pitch*ratio, frequencies=materials[p.material];
    const decay=4+p.damping*10, amplitude=delay===0?1:.73;
    let prev=0;
    for(let i=0;i<length;i++) {
      const fraction=i/length, t=i/RATE, theta=t*2*Math.PI*frequency;
      // Fast attack and tail pinned to zero, including shortened custom presets.
      const window=Math.min(1,i/24,(length-1-i)/96);
      const modal=Math.sin(theta)+p.resonance*(.51*Math.sin(theta*frequencies[1])+
        .28*Math.sin(theta*frequencies[2]));
      const random=noise(), transient=(random-prev)*.5;
      prev=random;
      const sample=(modal*(1-.42*p.noise)*Math.exp(-decay*fraction)+
        transient*p.noise*Math.exp(-32*fraction))*window*amplitude;
      // Convex headroom even when mechanically delayed strikes overlap.
      samples[start+i]+=Math.round(sample*13600/(1+strikers.length*.73));
    }
  }
  let area=0, weight=0;
  for(let i=0;i<frames;i++) {
    area+=samples[i];weight+=Math.min(1,i/96,(frames-1-i)/96);
  }
  const bias=area/weight;
  for(let i=0;i<frames;i++) samples[i]-=Math.round(bias*Math.min(1,i/96,(frames-1-i)/96));
  return samples;
}
export function renderMechanical(p) {
  const source=mechanicalSource(p);
  const rolling=p.id==='rolling', roll=rolling?rollingParameters(p.layer,p.speed):null;
  const requested=rolling?roll.rate:contactRate(p.speed);
  const frames=rolling?Math.round(source.length/requested):Math.ceil(source.length/requested);
  // An exported rolling preview owns exactly one source turn, including
  // fractional playback rates rounded to a whole number of destination frames.
  const rate=rolling?source.length/frames:requested;
  const pcm=new Int16Array(frames*2);
  const level=rolling?p.strength*roll.gain:p.strength;
  const angle=(p.pan+1)*Math.PI/4;
  const left=level*Math.cos(angle), right=level*Math.sin(angle);
  for(let i=0;i<frames;i++) {
    const at=i*rate,index=Math.floor(at),fraction=at-index;
    const a=source[index%source.length];
    const b=rolling?source[(index+1)%source.length]:(source[index+1]??0);
    const s=a+(b-a)*fraction;
    pcm[2*i]=Math.round(s*left);
    pcm[2*i+1]=Math.round(s*right);
  }
  return pcm;
}

const cues={ 'bat-contact':'heel','skill':'award','bank':'award','jackpot':'award',
  'ascent':'score-pair','symmetry-circuit':'award',precision:'award',symmetry:'score-pair',
  sequence:'score-pair',orbit:'score-pair',bonus:'score',
  'machine-award':'award','multi-lock':'award','multi-start':'award','multi-jackpot':'award','multi-end':'score-pair',
  'multi-collision':'rail','multi-ball-drain':'drain' };
const scoring=new Set(['score','score-pair','award']);
export const STEEL_GAINS=Object.freeze({mechanical:.24,score:.10,cabinet:.16});
// Unitless sample amplitude at the master input. Unity slope to 0.70 FS,
// then a continuous soft knee towards 0.98 FS. No envelope or timing state.
export function cabinetLevel(x) {
  const a=Math.abs(x);
  return a<=.7?x:Math.sign(x)*(.98-.28*Math.exp(-((a-.7)/.28)));
}
export const MAX_STRIKES=24;
function cueBus(id) {
  return scoring.has(id)?'score':['nudge','start','warning','tilt'].includes(id)?'cabinet':'mechanical';
}
function cuePriority(id) {
  if(['tilt','over','drain','save','launch'].includes(id)) return 3;
  if(['rail','glance','guide-wall','brass-wall','score','rollover'].includes(id)) return 0;
  return cueBus(id)==='score'?1:2;
}
// Ties retire the oldest voice in insertion order. A lower priority newcomer drops.
export function replacement(voices,priority) {
  if(voices.size<MAX_STRIKES)return null;
  let oldest;
  for(const v of voices)if(!oldest || v.priority<oldest.priority)oldest=v;
  return oldest.priority<=priority?oldest:false;
}
export function mapContact(event,state) {
  // The original stock drain/save cue owns the final loss of a live set.
  if(event.type==='multi-ball-drain'&&state.events?.some(e=>e.type==='drain'||e.type==='save'))return null;
  if(event.type==='bonus' && !event.points) return null;
  const ball=state.ball, x=ball.x??180;
  let id=cues[event.type]??event.type;
  if (event.type==='bat-contact') {
    const bat=state.flippers?.[event.id];
    if(bat && Math.hypot(x-bat.x,ball.y-bat.y)>bat.length*.57) id='tip';
  }
  if(id==='guide-wall' && ball.layer==='ramp') id='brass-wall';
  if(event.type==='rail' && event.impact<2) id='glance';
  if(!MECHANISMS.includes(id) || id==='rolling') return null;
  const speed=ball.layer==='wire'||ball.layer==='ramp'?Math.hypot(ball.pathV,ball.lateralV):Math.hypot(ball.vx,ball.vy);
  const dynamic=event.impact??(event.type==='launch'||event.type==='target'||event.type==='bumper'?speed+1:8);
  let pan=Math.max(-.85,Math.min(.85,(x-180)/180));
  if(['flip','spring','flipper-stop','flipper-release'].includes(id)) pan=(state.flippers?.[event.id]?.control??event.id)===1?.55:-.55;
  // Settling a stock ball replaces its position with shooter coordinates.
  if(id==='drain'||id==='save'||event.type==='bonus') pan=0;
  if(id==='nudge') pan=((state.previousMask&16?1:0)-(state.previousMask&8?1:0))*.82;
  return {id,pan,strength:impactLevel(dynamic),rate:contactRate(Math.min(16,speed)),priority:cuePriority(id),bus:cueBus(id)};
}

// Canonical one-shot bus bounce for bounded archival and engineering workloads.
// Order within a tick is ledger order. tick / ordinal identify each onset.
// Continuous rolling and music each have their own transport.
export function renderMechanicalSequence(events,ticks) {
  if(!Number.isInteger(ticks)||ticks<1||ticks>240)throw RangeError('Bounce length must be 1..240 ticks');
  if(!Array.isArray(events)||Object.getPrototypeOf(events)!==Array.prototype||events.length>128||
    Reflect.ownKeys(events).length!==events.length+1)throw TypeError('Invalid strike list');
  let lastTick=-1,lastOrdinal=-1;
  for(let i=0;i<events.length;i++) {
    const item=Object.getOwnPropertyDescriptor(events,i);
    if(!item || !Object.hasOwn(item,'value'))throw TypeError('Invalid strike slot');
    const e=item.value;
    if(!e || ![Object.prototype,null].includes(Object.getPrototypeOf(e)) || Reflect.ownKeys(e).length!==3 ||
        ['tick','ordinal','preset'].some(k=>!Object.hasOwn(Object.getOwnPropertyDescriptor(e,k)??{},'value'))) {
      throw TypeError('Invalid strike fields');
    }
    if(!Number.isInteger(e.tick)||e.tick<0||e.tick>=ticks||e.tick<lastTick||
       !Number.isInteger(e.ordinal)||e.ordinal<0||e.ordinal>=32||(e.tick===lastTick && e.ordinal<=lastOrdinal)) {
      throw RangeError('Strike order or timestamp');
    }
    validateMechanical(e.preset);
    if(e.preset.id==='rolling')throw RangeError('Rolling belongs to its continuous bus');
    lastTick=e.tick;lastOrdinal=e.ordinal;
  }
  const pcm=new Int16Array(ticks*400*2),voices=new Set();
  let frame=0,maxVoices=0,dropped=0,stolen=0;
  function advance(end) {
    for(;frame<end;frame++) {
      let left=0,right=0;
      for(const voice of voices) {
        const i=2*(frame-voice.start);
        if(i>=voice.data.length){voices.delete(voice);continue;}
        left+=voice.data[i]*voice.level;
        right+=voice.data[i+1]*voice.level;
      }
      pcm[2*frame]=Math.round(32768*cabinetLevel(left/32768));
      pcm[2*frame+1]=Math.round(32768*cabinetLevel(right/32768));
    }
    for(const voice of voices)if(2*(frame-voice.start)>=voice.data.length)voices.delete(voice);
  }
  for(const e of events) {
    const start=e.tick*400;
    advance(start);
    const priority=cuePriority(e.preset.id), weak=replacement(voices,priority);
    if(weak===false){dropped++;continue;}
    if(weak){voices.delete(weak);stolen++;}
    voices.add({data:renderMechanical(e.preset),start,level:STEEL_GAINS[cueBus(e.preset.id)],priority});
    maxVoices=Math.max(maxVoices,voices.size);
  }
  advance(ticks*400);
  return {pcm,maxVoices,dropped,stolen};
}
