// SPDX-License-Identifier: Apache-2.0
import {CHIP_AUDIO_RATE, createChipAudio} from '../vendor/vanillajs/modules/chip-audio/index.js';
import {INSTRUMENTS, instrumentLoop, notePeriod, releaseFrames, renderInstrument, validateInstrument} from './tracker-bank.js';
import {identifier, integer, list, record, title} from './tracker-values.js';
export {INSTRUMENTS, instrumentLoop, notePeriod, renderInstrument, validateInstrument, auditionInstrument, envelopeStage} from './tracker-bank.js';
export {TRACKS} from './tracker-scores.js';

export const TRACKER_EFFECTS=Object.freeze(['none','cut','retrigger','arpeggio']);
const offsets={none:[0],cut:[0],retrigger:[0,0],arpeggio:[0,4,7]};
export const rowFrame=(track,row)=>Math.round(row*120000*track.speed/track.tempo);

function inspect(track, bank) {
  list(bank,1,24,'Instrument bank');
  const voices=new Map();
  for (const def of bank) {
    validateInstrument(def);
    if (voices.has(def.id)) throw RangeError('Duplicate instrument ID');
    voices.set(def.id,def);
  }
  record(track,['id','title','tempo','speed','order','patterns']);
  identifier(track.id); title(track.title);
  integer(track.tempo,80,200,'Tempo'); integer(track.speed,3,8,'Speed');
  list(track.patterns,1,8,'Patterns'); list(track.order,1,16,'Order');
  for (const pattern of track.patterns) {
    record(pattern,['name','rows']); title(pattern.name);
    list(pattern.rows,1,16,'Pattern rows');
    let events=0;
    for (const row of pattern.rows) {
      list(row,4,4,'Four channels required');
      for (const cell of row) {
        if (cell===null) continue;
        record(cell,['note','instrument','volume','gate','effect'],['span']);
        integer(cell.note,30,84,'MIDI note'); integer(cell.volume,0,64,'Volume');
        integer(cell.gate,5,95,'Gate percentage');
        if (Object.hasOwn(cell,'span')) integer(cell.span,1,16,'Row span');
        if (!voices.has(cell.instrument) || !TRACKER_EFFECTS.includes(cell.effect)) throw RangeError('Unsupported instrument or effect');
        events+=offsets[cell.effect].length;
      }
    }
    if (events>128) throw RangeError('Pattern exceeds chip event budget');
  }
  let frames=0;
  for (const p of track.order) {
    integer(p,0,track.patterns.length-1,'Order pattern');
    frames+=rowFrame(track,track.patterns[p].rows.length);
  }
  if (frames>32*CHIP_AUDIO_RATE) throw RangeError('Order exceeds 32 seconds');
  return voices;
}
export function validateTrack(track,bank=INSTRUMENTS) { inspect(track,bank); return track; }

function buildPattern(track,index,voices,samples) {
  const rows=track.patterns[index].rows;
  const events=[];
  for (let channel=0;channel<4;channel++) {
    for (let row=0;row<rows.length;row++) {
      const cell=rows[row][channel];
      if (!cell) continue;
      const def=voices.get(cell.instrument);
      if (!samples.has(def.id)) samples.set(def.id,renderInstrument(def));
      const start=rowFrame(track,row);
      let until=Math.min(rows.length,row+(cell.span??1));
      for (let next=row+1;next<until;next++) if (rows[next][channel]) {until=next;break;}
      const end=rowFrame(track,until);
      const steps=offsets[cell.effect];
      for (let step=0;step<steps.length;step++) {
        const at=start+Math.floor((end-start)*step/steps.length);
        const duration=start+Math.floor((end-start)*(step+1)/steps.length)-at;
        const percent=cell.effect==='cut'?Math.min(25,cell.gate):cell.gate;
        // Reserve room for the natural release within the owned note interval.
        const requested=Math.max(1,Math.round(duration*percent/100));
        const available=duration-releaseFrames(def);
        const gate=available>0?Math.min(requested,available):requested;
        events.push({id:events.length+1,start:at,channel,duration,gate,period:notePeriod(cell.note+steps[step]),
          volume:cell.volume,attack:def.attack,decay:def.decay,sustain:def.sustain,release:def.release,
          sample:samples.get(def.id),loop:instrumentLoop(def)});
      }
    }
  }
  return createChipAudio({frames:rowFrame(track,rows.length),events,filter:'led-approx'});
}
export function compilePattern(track,index,bank=INSTRUMENTS) {
  const voices=inspect(track,bank);
  integer(index,0,track.patterns.length-1,'Pattern index');
  return buildPattern(track,index,voices,new Map());
}
export function compileComposition(track,bank=INSTRUMENTS) {
  const voices=inspect(track,bank), samples=new Map(), unique=new Map(), order=[];
  let frames=0;
  for (const index of track.order) {
    if (!unique.has(index)) unique.set(index,buildPattern(track,index,voices,samples));
    const score=unique.get(index);
    order.push({start:frames,score});
    frames+=score.frames;
  }
  function renderRange(start,count) {
    integer(start,0,frames,'Render start'); integer(count,0,frames-start,'Render count');
    const pcm=new Int16Array(count*2);
    for (const part of order) {
      const a=Math.max(start,part.start), b=Math.min(start+count,part.start+part.score.frames);
      if (b>a) pcm.set(part.score.renderRange(a-part.start,b-a),(a-start)*2);
    }
    return pcm;
  }
  return Object.freeze({frames,sampleRate:CHIP_AUDIO_RATE,channels:4,renderRange,renderAll:()=>renderRange(0,frames),
    eventSummary:()=>order.flatMap(({start,score},orderIndex)=>score.eventSummary().map(e=>({...e,start:e.start+start,orderIndex})))});
}
