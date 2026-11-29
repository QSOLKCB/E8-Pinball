// SPDX-License-Identifier: Apache-2.0
// Voice lifecycle adapted from Games2 pinball/src/synth.js. Original score and
// mechanical voices for The Geometry Machine. See vendor/ENGINE_PIN.json.
import {CHIP_AUDIO_RATE, PAULA_CLOCK, createChipAudio, makeChipWave} from '../vendor/vanillajs/modules/chip-audio/index.js';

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

export function createAudio({AudioContext: Context = globalThis.AudioContext || globalThis.webkitAudioContext} = {}) {
  let context, master, noiseBuffer, theme, musicVoice, roll;
  let effects = true, music = true, volume = .65;
  const voices = new Set();
  function activate() {
    if (!Context || (!music && !effects)) return;
    try {
      if (!context) {
        context = new Context();
        master = context.createGain();
        master.gain.value = volume;
        master.connect(context.destination);
        noiseBuffer = context.createBuffer(1,4096,24000);
        const channel = noiseBuffer.getChannelData(0);
        const pcm = makeChipWave({wave:'noise',seed:0xe8,frames:4096});
        for (let i=0;i<pcm.length;i++) channel[i] = pcm[i]/128;
      }
      if (context.state === 'suspended') void context.resume().catch(() => {});
    } catch { /* Unavailable sound devices leave the cabinet playable. */ }
  }
  function stop(node) {
    if (!node) return;
    node.disconnect();
    node.stop();
  }
  function quietEffects() {
    for (const voice of [...voices]) if (voice.bus === 'effects') { stop(voice.node); voice.release(); }
    if (roll) { stop(roll.node); roll.level.disconnect(); roll.filter.disconnect(); roll = null; }
  }
  function quietMusic() {
    stop(musicVoice);
    musicVoice = null;
    for (const voice of [...voices]) if (voice.bus === 'music') { stop(voice.node); voice.release(); }
  }
  function suspend() { quietEffects(); quietMusic(); }

  // Each one-shot disconnects its entire chain. Two reserved loop sources
  // provide the tracker and the speed-dependent low rolling sound.
  function hit({hz=160,end=hz,length=.09,volume=.12,delay=0,wave='sine',bus='effects'}) {
    if (voices.size >= 24 || (bus === 'effects' ? !effects : !music)) return;
    const at = context.currentTime + delay;
    const node = wave === 'noise' ? context.createBufferSource() : context.createOscillator();
    const gain = context.createGain();
    let filter;
    if (wave === 'noise') {
      node.buffer = noiseBuffer;
      node.loop = true;
      filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(hz,at);
      filter.frequency.exponentialRampToValueAtTime(end,at+length);
      filter.Q.value = .85;
      node.connect(filter).connect(gain);
    } else {
      node.type = wave;
      node.frequency.setValueAtTime(hz,at);
      node.frequency.exponentialRampToValueAtTime(end,at+length);
      node.connect(gain);
    }
    gain.gain.setValueAtTime(.0001,at);
    gain.gain.linearRampToValueAtTime(volume,at+.002);
    gain.gain.exponentialRampToValueAtTime(.0001,at+length);
    gain.connect(master);
    const voice = {node,bus,release() {
      node.onended = null;
      node.disconnect(); filter?.disconnect(); gain.disconnect(); voices.delete(voice);
    }};
    voices.add(voice);
    node.onended = voice.release;
    node.start(at); node.stop(at+length+.005);
  }
  function playTheme() {
    if (!music || musicVoice) return;
    if (!theme) {
      const song = composeTheme();
      const pcm = song.renderAll();
      theme = context.createBuffer(2,song.frames,CHIP_AUDIO_RATE);
      for (let side=0;side<2;side++) {
        const ch = theme.getChannelData(side);
        for (let i=0;i<ch.length;i++) ch[i] = pcm[i*2+side] / 32768 * .46;
      }
    }
    musicVoice = context.createBufferSource();
    musicVoice.buffer = theme;
    musicVoice.loop = true;
    musicVoice.connect(master);
    musicVoice.start();
  }
  function rolling(state) {
    const guided=state.ball.layer==='wire' || state.ball.layer==='ramp';
    const speed=Math.min(12,guided?Math.hypot(state.ball.pathV,state.ball.lateralV):Math.hypot(state.ball.vx,state.ball.vy));
    if (!roll && state.phase === 'playing') {
      const node = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const level = context.createGain();
      node.buffer = noiseBuffer; node.loop = true;
      filter.type = 'lowpass'; level.gain.value = 0;
      node.connect(filter).connect(level).connect(master);
      node.start(); roll = {node,filter,level};
    }
    if (roll && state.tick % 4 === 0) {
      roll.filter.type = guided?'bandpass':'lowpass';
      roll.filter.Q.value = state.ball.layer==='wire'?2.4:.75;
      roll.filter.frequency.value = (guided?330:130) + (state.ball.layer==='wire'?95:34)*speed;
      roll.node.playbackRate.value = .36 + speed/12;
      roll.level.gain.setTargetAtTime(state.phase==='playing' ? speed*.013 : 0,context.currentTime,.032);
    }
  }
  function fanfare(pitches,bus='effects') {
    pitches.forEach((hz,i)=>hit({hz,length:.22,volume:.09,delay:i*.095,wave:'triangle',bus}));
  }
  function cue(event) {
    switch (event.type) {
      case 'flip':
        hit({wave:'noise',hz:1650,end:280,length:.033,volume:.46});
        hit({hz:186,end:57,length:.063,volume:.22}); break;
      case 'bumper':
        hit({hz:231,end:72,length:.16,volume:.30,wave:'triangle'});
        hit({wave:'noise',hz:2200,end:580,length:.04,volume:.16}); break;
      case 'ramp-entry': hit({wave:'noise',hz:750,end:1400,length:.08,volume:.22}); break;
      case 'ramp-rollback': hit({hz:263,end:154,length:.16,volume:.15,wave:'triangle'}); break;
      case 'wire-entry': case 'wire-exit':
        hit({hz:event.type==='wire-entry'?1250:790,end:670,length:.14,volume:.10});
        hit({hz:1520,end:1450,length:.08,volume:.055}); break;
      case 'guide-wall': case 'bat-contact':
        hit({wave:'noise',hz:event.type==='bat-contact'?490:2300,end:310,length:.045,
          volume:Math.min(.25,.035+.02*(event.impact||0))}); break;
      case 'ascent': case 'symmetry-circuit': case 'precision': fanfare([392,523.25,659.25]); break;
      case 'sling':
        hit({hz:460,end:85,length:.075,wave:'triangle',volume:.28}); break;
      case 'rail':
        hit({hz:1310,end:998,length:.034,volume:Math.min(.10,.016+.009*(event.impact||1))}); break;
      case 'launch':
        hit({wave:'noise',hz:520,end:2200,length:.12,volume:.28});
        hit({hz:161,end:48,length:.12,volume:.26}); break;
      case 'target':
        hit({hz:440*2**((event.id||0)/12),length:.14,volume:.17}); break;
      case 'rollover': hit({hz:880,length:.065,volume:.066}); break;
      case 'skill': fanfare([523.25,659.26,783.99,1046.5]); break;
      case 'bonus': if (event.points) fanfare([392,493.88,587.33]); break;
      case 'bank': case 'jackpot': fanfare([392,523.25,659.26,783.99,1046.5]); break;
      case 'symmetry': case 'sequence': case 'orbit': fanfare([523.25,783.99]); break;
      case 'drain': hit({hz:175,end:48,length:.2,volume:.25}); break;
      case 'save': fanfare([392,523.25]); break;
      case 'tilt': hit({hz:93,end:58,length:.35,wave:'sawtooth'}); break;
      case 'nudge': hit({wave:'noise',hz:560,end:250,length:.075,volume:.28}); break;
    }
  }
  function update(state) {
    if (context?.state !== 'running' || !master) return;
    if (state.phase === 'over') {
      quietEffects(); quietMusic();
      for (const event of state.events) if (event.type === 'bonus' || event.type === 'drain') cue(event);
      fanfare([523.25,466.16,392,311.13,261.63],'music');
      return;
    }
    if (music && state.phase === 'playing') playTheme();
    if (effects) {
      rolling(state);
      for (const event of state.events) cue(event);
    }
  }
  return {activate,update,suspend,
    setMusic(value) { music = Boolean(value); if (!music) quietMusic(); },
    setEffects(value) { effects = Boolean(value); if (!effects) quietEffects(); },
    setVolume(value) {
      if (Number.isFinite(value)) volume = Math.min(1,Math.max(0,value));
      if (master) master.gain.value = volume;
    },
    dispose() { suspend(); master?.disconnect(); if (context) void context.close(); }
  };
}
