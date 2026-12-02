// SPDX-License-Identifier: Apache-2.0
// Voice lifecycle adapted from Games2 pinball/src/synth.js. Original score and
// mechanical voices for The Geometry Machine. See vendor/ENGINE_PIN.json.
import {CHIP_AUDIO_RATE, PAULA_CLOCK, createChipAudio, makeChipWave} from '../vendor/vanillajs/modules/chip-audio/index.js';

import {TRACKS, compilePattern, envelopeStage} from './tracker.js';
import {ARCADE_TRACK,ARCADE_CUES,renderArcadeCue} from './arcade-audio.js';
import {REWARD_CUES,rewardScore} from './reward-audio.js';
import {MAX_STRIKES, STEEL_GAINS, cabinetLevel, replacement, MECHANISMS, mechanicalPreset, mechanicalSource, rollingParameters, mapContact} from './steel.js';

// "Eightfold": a four-bar tracker pattern. Triangle bass on the left, narrow
// pulse answer on the right, alternating noise hats and triangle arpeggios.
export function composeTheme() {
  const rowFrames = Math.round(CHIP_AUDIO_RATE * .12);
  const frames = 64 * rowFrames;
  const events = [];
  const triangle = makeChipWave({wave:'triangle',frames:32});
  const pulse = makeChipWave({wave:'square',frames:32,duty:56});
  const noise = makeChipWave({wave:'noise',frames:1024,seed:240});
  const bass = [43,39,46,41];
  const chord = [[55,62,65,70],[55,58,63,67],[53,58,62,65],[53,57,60,67]];
  const response = [[67,70,69],[65,62,63],[70,74,72],[69,67,62]];
  function note(channel,row,midi,sample,rows,volume) {
    const duration = Math.min(frames-row*rowFrames,rows*rowFrames);
    const frequency = 440 * 2 ** ((midi-69)/12);
    events.push({id:events.length+1,channel,start:row*rowFrames,duration,
      gate:Math.floor(duration*.67),period:Math.max(124,Math.round(PAULA_CLOCK.pal/(frequency*32))),
      volume,sample,loop:true,attack:1,decay:3,sustain:6,release:2});
  }
  for (let bar=0; bar<4; bar++) {
    const at = bar*16;
    for (const row of [0,6,8,14]) note(0,at+row,bass[bar]+(row===6?12:0),triangle,2,36);
    for (const [i,row] of [3,9,13].entries()) note(1,at+row,response[bar][i],pulse,2,10);
    for (let i=0;i<8;i++) note(2,at+i*2,chord[bar][(i+bar)%4],triangle,1,15);
    for (const row of [2,4,10,12]) note(3,at+row,76,noise,1,row%4===0?12:5);
  }
  return createChipAudio({frames,clock:'pal',filter:'led-approx',events});
}

const RATE=CHIP_AUDIO_RATE;
export const FRAMES_PER_TICK=400;
export const AUDIO_LIMITS=Object.freeze({effects:MAX_STRIKES,rolling:1,musicSources:2,lookahead:.1,ledger:32});
export const CABINET_GAINS=Object.freeze({music:.16,...STEEL_GAINS,rolling:1});
const playbackTracks=[...TRACKS,ARCADE_TRACK];
const tracks=new Map(playbackTracks.map(track=>[track.id,track]));
// Only immutable, shipped presets enter this cache. Foundry renders stay private.
const assets=new Map();
function asset(key) {
  if(assets.has(key)) return assets.get(key);
  let data, summary=[], rowFrames=0;
  if(key==='high/finale') {
    const track=tracks.get('high');
    const parts=track.order.map(index=>asset('high/'+index));
    const frames=parts.reduce((sum,p)=>sum+p.frames,0);
    data=[new Float32Array(frames),new Float32Array(frames)];
    let at=0;
    for(const p of parts) {
      data.forEach((d,i)=>d.set(p.data[i],at));
      summary.push(...p.summary.map(e=>({...e,start:at+e.start})));
      rowFrames=p.rowFrames;at+=p.frames;
    }
  } else if(key.startsWith('r/')) {
    const song=rewardScore(key.slice(2)),pcm=song.renderAll();
    data=[new Float32Array(song.frames),new Float32Array(song.frames)];
    for(let i=0;i<song.frames;i++){data[0][i]=pcm[i*2]/32768;data[1][i]=pcm[i*2+1]/32768;}
  } else if(key.startsWith('a/')) {
    const id=key.slice(2),steel=asset('s/'+id).data[0],chip=renderArcadeCue(id,steel.length);
    const blend=['rail','glance','guide-wall','brass-wall','spring','flipper-stop','flipper-release'].includes(id)?.18:.42;
    data=[Float32Array.from(steel,(sample,i)=>sample*(1-blend)+chip[i]*blend)];
  } else if(key.startsWith('s/')) {
    const [,id,layer='field']=key.split('/');
    const preset=mechanicalPreset(id);
    if(id==='rolling') Object.assign(preset,{layer,material:rollingParameters(layer,8).material});
    const source=mechanicalSource(preset);
    data=[Float32Array.from(source,n=>n/32768)];
  } else {
    const [id,index]=key.split('/');
    const track=tracks.get(id);
    const song=id==='classic'?composeTheme():compilePattern(track,Number(index));
    rowFrames=track?120000*track.speed/track.tempo:5760;
    summary=song.eventSummary();
    const pcm=song.renderAll();
    data=[new Float32Array(song.frames),new Float32Array(song.frames)];
    for(let i=0;i<song.frames;i++) {data[0][i]=pcm[2*i]/32768;data[1][i]=pcm[2*i+1]/32768;}
  }
  const result={data,frames:data[0].length,summary,rowFrames};
  assets.set(key,result);
  return result;
}
const steelKeys=MECHANISMS.filter(id=>id!=='rolling').map(id=>'s/'+id)
  .concat(['field','ramp','wire'].map(layer=>'s/rolling/'+layer));
const arcadeKeys=ARCADE_CUES.map(id=>'a/'+id);
const rewardKeys=REWARD_CUES.map(id=>'r/'+id);
const firstKey=id=>id==='classic'?'classic/0':id+'/'+tracks.get(id).order[0];
let preparation;
function warm() {
  if(preparation) return preparation;
  // Warm the common cabinet first. Classic is prepared only when selected.
  const keys=[firstKey('copper'),firstKey('arcade'),firstKey('high'),...steelKeys,...arcadeKeys,...rewardKeys];
  for(const track of playbackTracks) track.patterns.forEach((_,i)=>keys.push(track.id+'/'+i));
  keys.push('high/finale');
  let at=0;
  preparation=new Promise((resolve,reject)=>{
    function next(){
      try {
        while(at<keys.length && assets.has(keys[at])) at++;
        if(at===keys.length) {resolve(); return;}
        asset(keys[at++]);
        setTimeout(next,0);
      } catch(error){reject(error);}
    }
    setTimeout(next,0);
  });
  return preparation;
}

export function createAudio({AudioContext:Context=globalThis.AudioContext||globalThis.webkitAudioContext}={}) {
  let context,master,mix,knee,roll,current,next,anchorTick,anchorTime,skipUntil=-1,lastTick=-1;
  let selected='copper',effectsStyle='steel',music=true,effects=true,volume=.65,paused=false,disposed=false,ended=false;
  let pending,decision, maxVoices=0,maxQueue=0,dropped=0,stolen=0,late=0,suspendedDevice=false;
  const lifts=[0,0,0,0];
  let previousMask=0,previousHeat=0;
  const buffers=new Map(), voices=new Set(), musicSources=new Set();
  const cueCounts=Object.create(null);
  let lastCue='', maxRolling=0,maxMusicSources=0;
  function drop(voice) {
    if(!voice || voice.done) return;
    voice.done=true;
    voice.node.onended=null;
    try {voice.node.stop();} catch { /* A completed source can be reclaimed. */ }
    voice.node.disconnect(); voice.gain?.disconnect(); voice.pan?.disconnect();
    voices.delete(voice);musicSources.delete(voice);
  }
  function quietRoll() {drop(roll);roll=null;}
  function quietEffects() {for(const voice of voices) drop(voice);quietRoll();}
  function quietMusic() {for(const v of musicSources)drop(v);current=next=pending=decision=null;}
  function reanchor() {anchorTick=undefined;skipUntil=-1;}
  function silence(){quietEffects();quietMusic();reanchor();}
  function suspend(){paused=true;silence();}
  function handoff(){
    // Let admitted drain and bonus strikes finish while the match waits.
    paused=true;quietRoll();quietMusic();reanchor();
    lastTick=-1;previousMask=previousHeat=0;lifts.fill(0);
  }
  function reset(){silence();paused=false;ended=false;lastTick=-1;previousMask=previousHeat=0;lifts.fill(0);}
  function detach() {
    silence();
    buffers.clear();
    mix?.disconnect(); knee?.disconnect(); master?.disconnect(); mix=knee=master=null;
    if(context) {
      context.onstatechange=null;
      try {void context.close().catch(()=>{});} catch {}
      context=null;
    }
  }
  function activate() {
    if(disposed) return;
    paused=false;
    if(!Context || (!effects && !music)) return;
    try {
      // Trusted interactions can arrive before the idle warm-up finished.
      // No procedural PCM rendering takes place in update().
      if(effects) {
        for(const key of steelKeys) asset(key);
        if(effectsStyle==='arcade') for(const key of [...arcadeKeys,...rewardKeys]) asset(key);
      }
      if(music) {asset(firstKey(selected==='adaptive'?'copper':selected));asset('high/finale');asset(effectsStyle==='arcade'?'a/over':'s/over');}
      if(!preparation) void warm().catch(()=>{});
      if(!context || context.state==='closed') {
        if(context) detach();
        context=new Context();
        master=context.createGain();
        master.gain.value=volume;
        master.connect(context.destination);
        mix=context.createGain();
        // 24 strikes at <=.24 plus music and rolling fit within +/-8 FS.
        // Encode that domain into the native WaveShaper's [-1,1] input.
        if(context.createWaveShaper) {
          mix.gain.value=.125;
          knee=context.createWaveShaper();
          knee.curve=Float32Array.from({length:8193},(_,i)=>cabinetLevel((i-4096)/512));
          mix.connect(knee).connect(master);
        } else {
          mix.gain.value=.125;mix.connect(master);
        }
        context.onstatechange=()=>{
          if(context?.state!=='running') {silence();suspendedDevice=true;}
        };
      }
      if(context.state==='suspended') void context.resume().catch(()=>{});
    } catch {detach();}
  }
  function buffer(key) {
    if(buffers.has(key)) return buffers.get(key);
    const a=assets.get(key);
    if(!a) return null;
    const b=context.createBuffer(a.data.length,a.frames,RATE);
    a.data.forEach((d,i)=>b.getChannelData(i).set(d));
    buffers.set(key,b);
    return b;
  }
  function source(key,gainValue,pan) {
    const b=buffer(key);
    if(!b) return null;
    const node=context.createBufferSource(), gain=context.createGain();
    node.buffer=b; gain.gain.value=gainValue;
    let panner;
    if(pan!==undefined && context.createStereoPanner) {
      panner=context.createStereoPanner();panner.pan.value=pan;
      node.connect(panner).connect(gain);
    } else node.connect(gain);
    gain.connect(mix);
    return {node,gain,pan:panner};
  }
  function chooseSlot(priority) {
    const weakest=replacement(voices,priority);
    if(weakest===false){dropped++;return false;}
    if(weakest){drop(weakest);stolen++;}
    return true;
  }
  function strike(cue,at) {
    if(!cue || !chooseSlot(cue.priority)) return;
    const key=cue.key??(effectsStyle==='arcade' && ARCADE_CUES.includes(cue.id) && assets.has('a/'+cue.id)?'a/'+cue.id:'s/'+cue.id);
    const voice=source(key,cue.strength*CABINET_GAINS[cue.bus],cue.pan);
    if(!voice) return;
    Object.assign(voice,{at,priority:cue.priority});
    voice.node.playbackRate.value=cue.rate;
    voices.add(voice);
    lastCue=cue.id;cueCounts[cue.id]=(cueCounts[cue.id]??0)+1;
    voice.node.onended=()=>drop(voice);
    voice.node.start(at);
    maxVoices=Math.max(maxVoices,voices.size);
  }
  function eventCue(event,state){
    if(!REWARD_CUES.includes(event.type))return mapContact(event,state);
    const id=event.type,complete=id.endsWith('-complete');
    const key=effectsStyle==='arcade'&&assets.has('r/'+id)?'r/'+id:
      complete?'s/award':id==='challenge-expired'?'s/warning':'s/score-pair';
    return {id,key,strength:complete?1:.72,rate:1,bus:'score',priority:complete?3:1};
  }
  function rolling(state,at) {
    if(state.phase!=='playing') {quietRoll();return;}
    const b=state.ball,layer=b.layer||'field';
    if(roll?.layer!==layer) {
      quietRoll();
      roll=source('s/rolling/'+layer,0,0);
      if(!roll) return;
      maxRolling=1;roll.layer=layer; roll.node.loop=true; roll.node.start(at);
    }
    if(state.tick%4!==0) return;
    const speed=layer==='field'?Math.hypot(b.vx,b.vy):Math.hypot(b.pathV,b.lateralV);
    const params=rollingParameters(layer,speed);
    roll.node.playbackRate.value=params.rate;
    roll.gain.gain.setTargetAtTime(params.gain,at,.024);
    if(roll.pan) roll.pan.pan.value=Math.max(-.85,Math.min(.85,((b.x??180)-180)/180));
  }
  function playPhrase(id,order,at,frame,offset=0,finale=false) {
    const pattern=id==='classic'?0:tracks.get(id).order[order];
    const key=finale?'high/finale':id+'/'+pattern, a=assets.get(key);
    if(!a || offset>=a.frames) return null;
    const voice=source(key,CABINET_GAINS.music);
    if(!voice) return null;
    Object.assign(voice,{id,order,pattern,key,at,frame,end:frame+a.frames,deviceEnd:at+(a.frames-offset)/RATE});
    voice.node.onended=()=>drop(voice);
    musicSources.add(voice);maxMusicSources=Math.max(maxMusicSources,musicSources.size);
    voice.node.start(at,offset/RATE);
    return voice;
  }
  function musicTick(state,at) {
    const frame=state.tick*FRAMES_PER_TICK;
    if(state.tilted) {quietMusic();return;}
    const normal=selected==='adaptive'?(state.ballNumber===3?'last':'copper'):selected;
    if(selected==='adaptive') {
      const choose=(id,priority)=>{if(!pending || priority>pending.priority)pending={id,priority};};
      for(let i=0;i<Math.min(state.events.length,AUDIO_LIMITS.ledger);i++) {
        const event=state.events[i];
        switch(event.type) {
          case 'finale-complete':case 'storm-complete':choose('high',6);break;
          case 'circuit-complete':case 'relay-complete':choose('lattice',4);break;
          case 'precision': case 'jackpot':choose('high',5);break;
          case 'symmetry-circuit':choose('lattice',4);break;
          case 'wire-entry':case 'wire-exit':choose('steel',3);break;
          case 'ascent':case 'ramp-entry':choose('weyl',2);break;
          case 'bank':choose('lattice',1);break;
        }
      }
    }
    if(!current) {
      if(state.phase==='playing') current=playPhrase(normal,0,at,frame);
      return;
    }
    if(next && frame>=next.frame) {current=next;next=null;}
    // Commit the next pattern eight ticks before its first sample. Events
    // arriving after this decision roll forward to the following boundary.
    if(!next && frame+8*FRAMES_PER_TICK>=current.end) {
      if(!decision) {
        const id=pending?.id??normal;
        const order=id==='classic'||id!==current.id?0:(current.order+1)%tracks.get(id).order.length;
        decision={id,order};pending=null;
      }
      const now=context.currentTime;
      const start=Math.max(now,current.deviceEnd);
      if(start>now+AUDIO_LIMITS.lookahead || musicSources.size>=2)return;
      const elapsed=Math.max(0,Math.round((now-current.deviceEnd)*RATE));
      // The next source starts where the preceding source actually ends in
      // device time. Late delivery trims elapsed samples from the new phrase.
      const pattern=decision.id==='classic'?0:tracks.get(decision.id).order[decision.order];
      const ready=assets.get(decision.id+'/'+pattern);
      if(!ready)return;
      const expired=elapsed>=ready.frames;
      next=playPhrase(decision.id,decision.order,start,expired?frame:current.end,expired?0:elapsed);
      if(next) decision=null;
    }
  }
  function transport() {
    const frame=lastTick*FRAMES_PER_TICK, voice=next && frame>=next.frame?next:current;
    const a=voice && assets.get(voice.key), channels=[0,0,0,0];
    const local=ended&&voice&&a?Math.floor(((context?.currentTime??0)-voice.at)*RATE):voice?frame-voice.frame:0;
    let row=0,pattern=voice?.pattern??0;
    if(a && local>=0 && local<a.frames && !voice.done) {
      row=Math.floor(local/a.rowFrames);
      if(voice.key==='high/finale') {
        const track=tracks.get('high'), length=assets.get(firstKey('high')).frames;
        const part=Math.floor(local/length);
        pattern=track.order[part];row=Math.floor((local-part*length)/a.rowFrames);
      }
      for(const e of a.summary) {
        const n=local-e.start;
        if(n<0 || n>=e.duration || (!e.loop && n*PAULA_CLOCK.pal>=e.sampleLength*e.period*RATE))continue;
        channels[e.channel]=Math.round(e.volume*envelopeStage(e,n,e.gate).level/255);
      }
    }
    let queue=0;
    const now=context?.currentTime??0;
    for(const v of voices) if(v.at>now) queue++;
    for(const v of musicSources) if(v.at>now)queue++;
    return {track:voice?.id??'',pattern,row,effectsStyle,
      channels,voices:voices.size,rolling:roll?1:0,musicSources:musicSources.size,pendingTrack:pending?.id??'',lastCue,cueCounts:{...cueCounts},maxRolling,maxMusicSources,
      queue,maxVoices,maxQueue,dropped,stolen,late,buffers:buffers.size,device:context?.state??'inactive'};
  }
  function observeHardware(state,play) {
    const mask=state.previousMask??0;
    if(lastTick===1) play({type:'start'});
    if(state.chargeTicks===1) play({type:'plunger-compress'});
    for(let i=0;i<(state.flippers?.length??0);i++) {
      const lift=state.flippers[i].lift,bit=1<<(state.flippers[i].control??i);
      if(lift===1 && lifts[i]<1) play({type:'flipper-stop',id:i});
      if(lifts[i]>0 && lift===0) play({type:'spring',id:i});
      if((previousMask&bit) && !(mask&bit) && lifts[i]>0) play({type:'flipper-release',id:i});
      lifts[i]=lift;
    }
    if(state.tiltHeat>=1.5 && previousHeat<1.5 && !state.tilted) play({type:'warning'});
    previousMask=mask;previousHeat=state.tiltHeat??0;
  }
  function update(state,{highScore=false,handoff=false}={}) {
    if(disposed || ended || !Number.isSafeInteger(state.tick) || state.tick<0 || state.tick<=lastTick) return;
    lastTick=state.tick;
    if(paused || context?.state!=='running' || !master) return;
    try {
      const now=context.currentTime;
      if(suspendedDevice) {reanchor();suspendedDevice=false;}
      if(anchorTick===undefined) {anchorTick=lastTick;anchorTime=now+.008;}
      let at=anchorTime+(lastTick-anchorTick)/120;
      if(at<now-.05 || at>now+AUDIO_LIMITS.lookahead) {
        // FixedClock can deliver twelve catch-up ticks after a long stall.
        // Silence that batch; recover from the new device epoch.
        if(at<now-.05) {skipUntil=lastTick+11;late++;}
        for(const voice of voices) if(voice.at>now) drop(voice);
        quietMusic();anchorTick=lastTick;anchorTime=at=now+.008;
      }
      at=Math.max(now,at);
      if(lastTick<=skipUntil && state.phase!=='over' && !handoff) return;
      if(state.phase==='over' || handoff) {
        ended=!handoff;quietEffects();quietMusic();
        if(effects) for(let i=0;i<Math.min(AUDIO_LIMITS.ledger,state.events.length);i++) {
          const e=state.events[i];
          if(e.type==='drain'||e.type==='bonus')strike(mapContact(e,state),at);
        }
        if(music && !handoff) {
          if(highScore) current=playPhrase('high',0,at,lastTick*FRAMES_PER_TICK,0,true);
          else {
            current=source(effectsStyle==='arcade' && assets.has('a/over')?'a/over':'s/over',.15);
            if(current) {
              const v=current;v.id='over';v.at=at;v.node.onended=()=>drop(v);
              musicSources.add(v);maxMusicSources=Math.max(maxMusicSources,1);v.node.start(at);
            }
          }
        }
      } else {
        const play=e=>{if(effects) strike(eventCue(e,state),at);};
        observeHardware(state,play);
        if(effects) {
          rolling(state,at);
          const count=Math.min(state.events.length,AUDIO_LIMITS.ledger);
          for(let i=0;i<count;i++) play(state.events[i]);
          dropped+=state.events.length-count;
        }
        if(music) musicTick(state,at);
      }
      let queue=0;
      for(const v of musicSources) if(v.at>now)queue++;
      for(const voice of voices) if(voice.at>now) queue++;
      maxQueue=Math.max(maxQueue,queue);
    } catch {detach();}
  }
  return {activate,prepare:warm,update,suspend,handoff,reset,transport,
    needsActivation(){return !disposed && (music||effects) && (paused||context?.state!=='running'||!master);},
    setEffectsStyle(value){
      if(value!=='steel' && value!=='arcade') throw RangeError('Unknown effects style');
      if(value===effectsStyle) return;
      effectsStyle=value;quietEffects();
      if(!disposed && value==='arcade' && context && effects) for(const key of [...arcadeKeys,...rewardKeys]) asset(key);
    },
    setMusic(value){music=Boolean(value);if(!music)quietMusic();},
    setEffects(value){effects=Boolean(value);if(!effects)quietEffects();},
    setVolume(value){if(Number.isFinite(value))volume=Math.max(0,Math.min(1,value));if(master)master.gain.value=volume;},
    setSoundtrack(id){
      if(id!=='classic' && id!=='adaptive' && !tracks.has(id)) throw RangeError('Unknown soundtrack');
      if(id===selected) return;
      selected=id;quietMusic();
      if(!disposed && music)asset(firstKey(id==='adaptive'?'copper':id));
    },
    dispose(){disposed=true;detach();}
  };
}
