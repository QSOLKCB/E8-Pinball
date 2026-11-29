// SPDX-License-Identifier: Apache-2.0
import {CHIP_AUDIO_RATE} from '../vendor/vanillajs/modules/chip-audio/index.js';
import {ROOTS} from './core/e8.js';
import {validateInstrument, validateTrack, auditionInstrument, compilePattern, compileComposition} from './tracker.js';
import {validateMechanical, renderMechanical} from './steel.js';

export const AUDIO_FORMAT = 'e8.sound.v1';
export const AUDIO_RENDERER = 'copper-paula-steel-1';
export const MAX_DOCUMENT_BYTES = 256 * 1024;
export const MAX_FRAMES = 32 * CHIP_AUDIO_RATE;
const ENGINE = '9d95d74b355ec17add32db0b55f0f71130f9c004';
const GAME_VERSION = '0.3.0';
const kinds = ['instrument','pattern','order','composition','mechanical','sonification','receipt'];
function requireValue(ok, message) {
  if (!ok) throw new RangeError(message);
}
function fields(obj, names) {
  requireValue(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).length === names.length && names.every(key => Object.hasOwn(obj,key)), 'Unexpected document fields');
}
function integer(value, min, max, label) {
  requireValue(Number.isSafeInteger(value) && value >= min && value <= max, label+' outside range');
}

// Use data descriptors throughout. Browser file imports enter through JSON.parse.
// The object entry point also accepts frozen definitions from the native bank.
function copyData(root) {
  let budget = 20000;
  function copy(value, depth) {
    requireValue(--budget >= 0 && depth < 22,'Audio document too complex');
    if (value === null || typeof value === 'boolean' || Number.isFinite(value)) return value;
    if (typeof value === 'string') {
      requireValue(value.length <= 160,'String too long');
      return value;
    }
    requireValue(value && typeof value === 'object','Plain JSON data required');
    const array = Array.isArray(value);
    const proto = Object.getPrototypeOf(value);
    requireValue(array ? proto === Array.prototype : proto === null || proto === Object.prototype,'Plain data object required');
    if (array) integer(value.length,0,256,'Array length');
    const keys = Reflect.ownKeys(value);
    requireValue(keys.length <= (array ? 257 : 48),'Too many properties');
    const out = array ? [] : {};
    for (const key of keys) {
      if (array && key === 'length') continue;
      const descriptor = Object.getOwnPropertyDescriptor(value,key);
      requireValue(typeof key === 'string' && key.length <= 64 &&
        !['__proto__','constructor','prototype'].includes(key) && descriptor.enumerable &&
        Object.hasOwn(descriptor,'value'),'Unsafe property');
      if (array) requireValue(String(out.length) === key,'Dense array required');
      out[key] = copy(descriptor.value,depth+1);
    }
    if (array) requireValue(value.length === out.length,'Dense array required');
    return out;
  }
  return copy(root,0);
}
function validateRoot(config) {
  fields(config,['root','tonic','tempo','instrument']);
  integer(config.root,0,239,'Root'); integer(config.tonic,48,66,'Tonic'); integer(config.tempo,80,200,'Tempo');
  validateInstrument(config.instrument);
}

export function rootComposition(config) {
  config = copyData(config);
  validateRoot(config);
  const steps = [0,2,3,5,7,9,10,12];
  const row = (note,volume,gate) => ({note,volume,gate,instrument:config.instrument.id,effect:'none'});
  const rows = ROOTS[config.root].map((coordinate,i) => {
    const melody = coordinate && row(config.tonic+Math.sign(coordinate)*steps[i],24+8*Math.abs(coordinate),70);
    return [i%4 === 0 ? row(config.tonic-12,22,75) : null, melody || null,
      i%4 === 2 ? row(config.tonic+7,12,50) : null, null];
  });
  return {id:'root-study',title:'Root '+(config.root+1),tempo:config.tempo,speed:6,
    patterns:[{name:'Eight coordinates',rows}],order:[0]};
}

function validateSource(source) {
  switch (source?.kind) {
    case 'instrument':
      fields(source,['kind','instrument','note','volume','channel']);
      validateInstrument(source.instrument); integer(source.note,30,84,'Note');
      integer(source.volume,0,64,'Volume'); integer(source.channel,0,3,'Channel'); break;
    case 'composition':
      fields(source,['kind','track','bank','pattern']);
      validateTrack(source.track,source.bank);
      if (source.pattern !== null) integer(source.pattern,0,source.track.patterns.length-1,'Pattern');
      break;
    case 'sonification':
      fields(source,['kind','config']); validateRoot(source.config); break;
    case 'mechanical':
      fields(source,['kind','preset']); validateMechanical(source.preset); break;
    default: throw new RangeError('Unsupported render source');
  }
}
function sourceMetadata(source) {
  switch(source.kind) {
    case 'instrument': return {compositionId:source.instrument.id,seed:source.instrument.seed};
    case 'composition': return {compositionId:source.track.id,seed:0};
    case 'sonification': return {compositionId:'root-'+source.config.root,seed:source.config.instrument.seed};
    case 'mechanical': return {compositionId:source.preset.id,seed:source.preset.seed};
  }
}
function validateReceipt(receipt) {
  fields(receipt,['gameVersion','renderer','upstream','compositionId','sampleRate','channels','frames','seed','configuration',
    'pcmSHA256','peak','rms','clipping','dc']);
  requireValue(receipt.gameVersion === GAME_VERSION && receipt.renderer === AUDIO_RENDERER && receipt.upstream === ENGINE &&
    receipt.sampleRate === CHIP_AUDIO_RATE && receipt.channels === 2,'Unsupported audio renderer');
  integer(receipt.frames,1,MAX_FRAMES,'Frame count');
  validateSource(receipt.configuration);
  const meta = sourceMetadata(receipt.configuration);
  requireValue(meta.compositionId === receipt.compositionId && meta.seed === receipt.seed,'Incorrect source metadata');
  requireValue(typeof receipt.pcmSHA256 === 'string' && /^[a-f0-9]{64}$/.test(receipt.pcmSHA256),'Invalid SHA-256');
  for (const k of ['peak','rms']) requireValue(Number.isFinite(receipt[k]) && receipt[k]>=0 && receipt[k]<=1,'Invalid '+k);
  requireValue(Number.isFinite(receipt.dc) && Math.abs(receipt.dc)<=1,'Invalid DC offset');
  integer(receipt.clipping,0,receipt.frames*2,'Clipping count');
}
function validated(document) {
  fields(document,['schema','kind','data']);
  const {schema,kind,data} = document;
  requireValue(schema === AUDIO_FORMAT && kinds.includes(kind),'Unsupported audio format');
  switch (kind) {
    case 'instrument': validateInstrument(data); break;
    case 'composition': fields(data,['track','bank']); validateTrack(data.track,data.bank); break;
    case 'mechanical': validateMechanical(data); break;
    case 'sonification': validateRoot(data); break;
    case 'receipt': validateReceipt(data); break;
    case 'pattern':
      fields(data,['pattern','bank']);
      validateTrack({id:'phrase',title:'Phrase',tempo:125,speed:6,patterns:[data.pattern],order:[0]},data.bank);
      break;
    case 'order':
      fields(data,['order','patternCount']); integer(data.patternCount,1,8,'Pattern count');
      requireValue(Array.isArray(data.order),'Order list required');
      integer(data.order.length,1,16,'Order length');
      data.order.forEach(index=>integer(index,0,data.patternCount-1,'Order index'));
      break;
  }
  return document;
}
function sizeCheck(text) {
  requireValue(typeof text === 'string' && text.length <= MAX_DOCUMENT_BYTES &&
    new TextEncoder().encode(text).length <= MAX_DOCUMENT_BYTES,'Audio document exceeds 256 KiB');
}
export function readAudioDocument(text) {
  sizeCheck(text);
  return validated(copyData(JSON.parse(text)));
}
export function writeAudioDocument(kind,data) {
  const document = validated(copyData({schema:AUDIO_FORMAT,kind,data}));
  const text = JSON.stringify(document);
  sizeCheck(text);
  return text;
}

export function renderSource(configuration) {
  const source = copyData(configuration);
  validateSource(source);
  let score;
  switch (source.kind) {
    case 'instrument':
      score = auditionInstrument(source.instrument,source.note,source.volume,source.channel); break;
    case 'composition':
      score = source.pattern === null ? compileComposition(source.track,source.bank) :
        compilePattern(source.track,source.pattern,source.bank); break;
    case 'sonification':
      score = compilePattern(rootComposition(source.config),0,[source.config.instrument]); break;
    case 'mechanical':
      return {configuration:source,pcm:renderMechanical(source.preset),events:[]};
  }
  integer(score.frames,1,MAX_FRAMES,'Render length');
  return {configuration:source,pcm:score.renderAll(),events:score.eventSummary()};
}
function checkPCM(pcm) {
  requireValue(pcm instanceof Int16Array && pcm.length%2 === 0 &&
    pcm.length >= 2 && pcm.length <= MAX_FRAMES*2,'Bounded stereo PCM required');
}
export function measurePCM(pcm) {
  checkPCM(pcm);
  let peak=0, squares=0, total=0, clipping=0;
  for (let i=0;i<pcm.length;i++) {
    const s=pcm[i], normal=s/32768;
    total+=normal; squares+=normal*normal;
    peak=Math.max(peak,Math.abs(normal));
    if (s===32767 || s===-32768) clipping++;
  }
  return {peak,rms:Math.sqrt(squares/pcm.length),dc:total/pcm.length,clipping};
}
function writePCM(view,at,pcm) {
  for (let i=0;i<pcm.length;i++) view.setInt16(at+2*i,pcm[i],true);
}
export function wavBytes(pcm) {
  checkPCM(pcm);
  const bytes=new Uint8Array(44+pcm.byteLength);
  const view=new DataView(bytes.buffer);
  const ascii=(offset,str)=>{for (let i=0;i<str.length;i++) bytes[offset+i]=str.charCodeAt(i);};
  ascii(0,'RIFF'); view.setUint32(4,bytes.length-8,true); ascii(8,'WAVEfmt ');
  view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,2,true);
  view.setUint32(24,CHIP_AUDIO_RATE,true); view.setUint32(28,4*CHIP_AUDIO_RATE,true);
  view.setUint16(32,4,true); view.setUint16(34,16,true); ascii(36,'data');
  view.setUint32(40,pcm.byteLength,true); writePCM(view,44,pcm);
  return bytes;
}
export async function createAudioReceipt(render) {
  const {pcm,configuration}=render;
  checkPCM(pcm);
  const bytes=new Uint8Array(pcm.byteLength);
  writePCM(new DataView(bytes.buffer),0,pcm);
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  const pcmSHA256=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  return {gameVersion:GAME_VERSION,renderer:AUDIO_RENDERER,upstream:ENGINE,...sourceMetadata(configuration),
    sampleRate:CHIP_AUDIO_RATE,channels:2,frames:pcm.length/2,configuration,pcmSHA256,...measurePCM(pcm)};
}
export async function verifyAudioReceipt(data) {
  const expected=copyData(data);
  validateReceipt(expected);
  const render=renderSource(expected.configuration);
  const actual=await createAudioReceipt(render);
  for (const key of ['frames','pcmSHA256','peak','rms','clipping','dc'])
    requireValue(actual[key] === expected[key],'Receipt mismatch · '+key);
  return actual;
}
