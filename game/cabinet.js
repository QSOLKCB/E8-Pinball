// SPDX-License-Identifier: Apache-2.0
import {FixedClock} from '../vendor/vanillajs/modules/time/index.js';
import {TABLE, HZ, INPUT, createGame, stepGame} from './core/game.js';
import {createRecorder} from './core/replay.js';
import {createFoundry} from './foundry.js';
import {createCopperPanel} from './copper-panel.js';
import {createLabPanel} from './lab.js';
import {verifyRecording} from './verify-recording.js';
import {createRenderer} from './render.js';
import {createInput} from './input.js';
import {loadListening,saveListeningField} from './listening.js';
import {TRACKS} from './tracker.js';
import {ARCADE_TRACK} from './arcade-audio.js';
import {createAudio} from './audio.js';
import {createScoreSession,loadFlipperProfile,saveFlipperProfile} from './persistence.js';

const $ = id => document.getElementById(id);
const text = (id, value) => {
  const node = $(id);
  const str = String(value);
  if (node.textContent !== str) node.textContent = str;
};
const format = n => n.toLocaleString('en-US');
$('playfield').tabIndex = -1;
const focusTable = () => $('playfield').focus({preventScroll:true});
const renderer = createRenderer($('playfield'), TABLE);
const clock = new FixedClock({step:1 / HZ, maxFrame:0.1, maxSteps:12});
const audio = createAudio();
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = $('overlay');
let mode = 'attract';
let activeProfile=loadFlipperProfile();
$('flipper-profile').value=activeProfile;
let recorder = createRecorder(1,activeProfile);
let demo = createGame(8);
const scoreSession=createScoreSession();
let scores=scoreSession.get(activeProfile);
let completed = null;
let previousFrame;
let cancelNext = false;
const arrangements = [['adaptive','Adaptive · Geometry Machine'],['classic','Eightfold · Classic'],...[...TRACKS,ARCADE_TRACK].map(track => [track.id,track.title])];
for (const [id,title] of arrangements) $('soundtrack').add(new Option(title,id));
const trackIds=arrangements.map(([id])=>id);
const listening=loadListening(trackIds);
const persistListening=name=>saveListeningField(name,listening[name],trackIds);
$('soundtrack').value = listening.track;
$('effects-style').value=listening.effectsStyle;
audio.setEffectsStyle(listening.effectsStyle);
$('volume').value = String(listening.volume);
audio.setSoundtrack(listening.track);
void audio.prepare().catch(()=>{});
const monitor = createCopperPanel($('copper-display'));
$('copper-enabled').checked = listening.copper;
$('copper-enabled').onchange = e => {
  listening.copper = e.target.checked;
  persistListening('copper');
};
const foundryHost = element('section','');
const foundry = createFoundry(foundryHost);
let inFoundry = false;
$('foundry').onclick = () => {
  show('Sound Foundry',foundryHost);
  inFoundry = true;
  foundry.open();
};
dialog.addEventListener('close',() => {
  if (!dialog.open && inFoundry) { foundry.close(); inFoundry = false; }
});
window.addEventListener('blur',() => { foundry.stop(); audio.suspend(); });
document.addEventListener('visibilitychange',() => { if (document.hidden) audio.suspend(); });
let lastNotice = '';
let noticeUntil = 0;
let awardUntil = 0;
let personalBest = false;
const dimLamps = [...document.querySelectorAll('[data-dimension]')];
const machines = ['The Geometry Machine', 'Critical Mass', 'Circuit Overdrive', 'Orbital Relay',
  'The Difference Engine', 'Copper & Paula', 'The Machine Dreams', 'Beyond the Lattice'];

function sync() {
  const s = recorder.state;
  const live = mode === 'active';
  document.body.dataset.mode = mode;
  document.body.dataset.phase = s.phase;
  text('score', String(s.score).padStart(7,'0'));
  text('best', format(scores[0] || 0));
  text('ball', s.ballNumber);
  document.body.dataset.layer = s.ball.layer;
  text('route-count', s.ascents + ' / ' + s.returns);
  text('multiplier', s.multiplier + '×');
  text('roots', s.rootCount);
  text('objective', mode === 'attract' ? 'Light all eight dimensions' :
    mode === 'paused' ? 'Press P to resume' : mode === 'ended' ? 'Three balls complete' :
    s.tick < noticeUntil ? lastNotice : s.phase === 'shooter' ? 'Hold Space, then release to launch' : s.objective);
  text('status', live ? (s.phase === 'shooter' ? 'Ball in shooter' : ({ramp:'Climbing Weyl Ascent',wire:'On Gosset Return',field:'Ball in play'})[s.ball.layer]) :
    ({attract:'Attract mode', paused:'Paused', ended:'Game over'})[mode]);
  text('primary-label', live ? 'Game in progress' : mode === 'paused' ? 'Resume game' : 'Start game');
  $('start').disabled = live;
  $('flipper-profile').disabled = live || mode==='paused';
  $('pause').disabled = mode === 'attract' || mode === 'ended';
  text('pause', mode === 'paused' ? 'Resume' : 'Pause');
  $('pause').setAttribute('aria-label', mode === 'paused' ? 'Resume game' : 'Pause game');
  $('sound').setAttribute('aria-pressed', String(listening.effects));
  $('music').setAttribute('aria-pressed', String(listening.music));
  for (const lamp of dimLamps) lamp.classList.toggle('lit', Boolean(s.litMask & (1 << Number(lamp.dataset.dimension))));
}

function start() {
  if (dialog.open) return;
  if (mode === 'active' || mode === 'paused') { togglePause(); return; }
  audio.reset();
  recorder = createRecorder(1,activeProfile);
  noticeUntil = awardUntil = 0;
  personalBest = false;
  cancelNext = false;
  mode = 'active';
  focusTable();
  previousFrame = undefined;
  clock.reset();
  clock.setPaused(false);
  sync();
}
function pause() {
  if (mode !== 'active') return;
  mode = 'paused';
  input.release();
  cancelNext = true;
  clock.setPaused(true);
  audio.suspend();
  sync();
}
function togglePause() {
  if (dialog.open) return;
  if (mode === 'active') pause();
  else if (mode === 'paused') {
    input.release();
    mode = 'active';
    focusTable();
    previousFrame = undefined;
    clock.setPaused(false);
    audio.activate();
    sync();
  }
}
const input = createInput({
  window, document, onActivate(action) {
    if (dialog.open) return;
    if (action && mode === 'attract') start();
    if (audio.needsActivation()) audio.activate();
  }, onStart:start, onPause:togglePause, onBlur:pause
});
function show(title, ...nodes) {
  pause();
  if (title !== 'Game over') audio.suspend();
  input.release();
  text('dialog-title', title);
  $('dialog-body').replaceChildren(...nodes);
  if (!dialog.open) dialog.showModal();
}
function element(tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
  return node;
}
function downloadReplay() {
  const link = element('a','Save replay');
  const url = URL.createObjectURL(new Blob([JSON.stringify(completed)], {type:'application/json'}));
  link.href = url;
  link.download = 'e8-geometry-replay.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function scoreList() {
  scores=scoreSession.get(activeProfile);
  if (!scores.length) return element('p', 'Finish a three-ball game to set the first score.');
  const list = element('ol','');
  for (const score of scores) list.append(element('li',format(score)));
  return list;
}
function summary() {
  const s = recorder.state;
  const save = completed ? element('button', 'Save replay') : element('p', 'Replay limit of one hour reached.');
  if (completed) save.onclick = downloadReplay;
  const card = element('div','');
  card.className = 'score-card';
  card.classList.toggle('victory',personalBest);
  card.classList.toggle('illuminated',listening.copper && !motion.matches);
  card.append(element('span',personalBest ? 'New high score' : 'Final score'),
    element('strong',format(s.score)),element('small',s.rootCount+' roots collected'));
  show('Game over', card,
    element('p', 'Banks completed: ' + s.banks + ' · Final ball bonus: ' + format(s.bonusPaid)),
    element('p',s.ascents+' ascents · '+s.returns+' returns'),
    element('h3','Local high scores'), scoreList(), save);
}
$('start').onclick = () => { start(); if(audio.needsActivation()) audio.activate(); };
$('fullscreen').hidden=!document.fullscreenEnabled;
$('fullscreen').setAttribute('aria-label','Toggle full screen');
$('fullscreen').onclick=async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { /* Browser may deny the optional presentation mode. */ }
  if(mode==='active') focusTable();
};
document.addEventListener('fullscreenchange',()=>{
  $('fullscreen').setAttribute('aria-pressed',String(Boolean(document.fullscreenElement)));
});
$('flipper-profile').onchange=e=>{
  if(mode==='active'||mode==='paused'){e.target.value=activeProfile;return;}
  const profile=e.target.value;
  if(!['precision','arcade'].includes(profile)){e.target.value=activeProfile;return;}
  activeProfile=profile;saveFlipperProfile(profile);
  recorder=createRecorder(1,profile);demo=createGame(8);scores=scoreSession.get(profile);
  completed=null;personalBest=false;mode='attract';previousFrame=undefined;
  audio.reset();clock.reset();clock.setPaused(false);sync();
};
$('pause').onclick = togglePause;
$('dialog-close').onclick = () => dialog.close();
$('help').onclick = () => show('How to play',
  element('p','Hold Space to compress the spring. Release at 42–62% for a skill shot.'),
  element('p','Flip with left/right Shift, A/D or the arrow keys. Tap Z or X to nudge. Repeated nudges can tilt the machine. P or Escape pauses.'),
  element('p','Arcade flippers have faster rise and return; Precision preserves the original machine. Select a profile before starting. Rankings are separate.'),
  element('p','Hit the eight numbered targets. Neighbouring dimensions earn sequence bonuses. Complete a bank to raise your bonus multiplier and open the Gosset jackpot.'),
  element('p','Aim up the brass Weyl Ascent. Cross the crest for 1,000 points and ride the Gosset Return to the left inlane. Repeat within ten seconds to build momentum up to 4×.'),
  element('p','After a return, hit dimension 5–8 or complete the orbit within six seconds for 1,800. Hit the indicated dimension within four more seconds for a 1,200-point Precision Bonus.'),
  element('p','On a standard gamepad use the shoulders to flip, A to launch, X/B to nudge and Start to start or pause.'));
$('machines').onclick = () => {
  const list = element('ol','');
  list.className = 'machine-list';
  for (const [i,name] of machines.entries()) {
    const row = element('li','');
    row.append(element('span',name),element('small',i ? 'Future machine' : 'Selected'));
    list.append(row);
  }
  const play = element('button', mode === 'active' || mode === 'paused' ? 'Resume Geometry Machine' : 'Play Geometry Machine');
  play.onclick = () => { dialog.close(); audio.activate(); start(); };
  show('The lost arcade collection',list,play);
};
$('lab').onclick = () => show('Mechanical physics laboratory',createLabPanel());
$('scores').onclick = () => {
  const label = element('label','Verify a saved replay ');
  const file = element('input','');
  file.type = 'file';
  file.accept = '.json,application/json';
  label.append(file);
  const result = element('p','');
  result.setAttribute('role','status');
  file.onchange = async () => {
    const recording = file.files[0];
    if (!recording) return;
    try {
      if (recording.size > 8*1024*1024) throw Error('File exceeds replay size limit');
      const receipt = verifyRecording(JSON.parse(await recording.text()));
      result.textContent = 'Verified · ' + format(receipt.score) + ' points · ' + receipt.digest;
    } catch (error) {
      result.textContent = 'Verification failed · ' + error.message;
    }
  };
  show('Local high scores',scoreList(),label,result);
};
for (const [id,setting] of [['sound','effects'],['music','music']]) {
  $(id).onclick = e => {
    listening[setting] = !listening[setting];
    if (setting === 'music') audio.setMusic(listening.music);
    else audio.setEffects(listening.effects);
    persistListening(setting);
    if (mode === 'active') audio.activate();
    sync();
    if (e.detail && mode === 'active') focusTable();
  };
}
$('volume').onpointerup = () => { if (mode === 'active') focusTable(); };
$('volume').oninput = e => {
  listening.volume = Number(e.target.value);
  audio.setVolume(listening.volume);
  persistListening('volume');
};
$('soundtrack').onchange = e => {
  listening.track = e.target.value;
  audio.setSoundtrack(listening.track);
  persistListening('track');
  if (mode === 'active') focusTable();
};
$('effects-style').onchange=e=>{
  if(!['steel','arcade'].includes(e.target.value)){e.target.value=listening.effectsStyle;return;}
  listening.effectsStyle=e.target.value;audio.setEffectsStyle(listening.effectsStyle);persistListening('effectsStyle');
  if(mode==='active') focusTable();
};
audio.setEffects(listening.effects);
audio.setMusic(listening.music);
audio.setVolume(listening.volume);
const notices = {skill:'Skill shot!', symmetry:'Symmetry combination', sequence:'Dimension sequence',
  bank:'Dimension bank complete', jackpot:'Gosset jackpot!', save:'Ball saved · launch again', tilt:'Tilt',
  'ramp-entry':'Weyl Ascent',ascent:'Crest reached!','wire-entry':'Gosset Return',
  'ramp-rollback':'Rollback · catch with a flipper','wire-exit':'Symmetry Circuit · shoot right bank or orbit',
  'symmetry-circuit':'Symmetry Circuit +1,800',precision:'Precision +1,200'};
function tick() {
  const mask = input.sample() | (cancelNext ? INPUT.CANCEL : 0);
  cancelNext = false;
  recorder.step(mask);
  const s = recorder.state;
  if (s.phase === 'over') {
    scores=scoreSession.get(activeProfile);
    personalBest = s.score > (scores[0] || 0);
  }
  audio.update(s,{highScore:personalBest});
  for (const event of s.events) {
    if (listening.copper && !motion.matches) {
      monitor.event(event.type);
      if (event.type === 'jackpot' || event.type === 'precision') awardUntil = s.tick + 90;
    }
    if (event.type === 'bonus' && event.points) {
      lastNotice = 'Ball bonus +' + format(event.points);
      noticeUntil = s.tick + 2*HZ;
    } else if (notices[event.type]) {
      lastNotice = notices[event.type];
      noticeUntil = s.tick + HZ;
    }
  }
  if (s.phase === 'over') {
    mode = 'ended';
    clock.setPaused(true);
    completed = s.tick <= HZ * 3600 ? recorder.finish() : null;
    scores=scoreSession.record(activeProfile,s.score);
    sync();
    summary();
  }
}
// The silent attract game uses the same hardware, without recording scores.
function attractTick() {
  if (demo.phase === 'over') demo = createGame(8);
  let mask = 0;
  if (demo.phase === 'shooter' && demo.tick > HZ*2 && demo.chargeTicks < 25) mask = INPUT.PLUNGER;
  if (demo.phase === 'playing' && demo.ball.y > 379 && demo.ball.vy > 0) {
    mask = demo.ball.x < 172 ? INPUT.LEFT : INPUT.RIGHT;
  }
  stepGame(demo,mask,undefined,activeProfile);
}
function frame(now) {
  input.poll();
  const animateDemo = mode === 'attract' && !motion.matches && !dialog.open && !document.hidden;
  if (previousFrame !== undefined) {
    const elapsed = Math.max(0,now-previousFrame)/1000;
    if (mode === 'active') clock.advance(elapsed,tick);
    else if (animateDemo) clock.advance(elapsed,attractTick);
  }
  previousFrame = now;
  if (mode === 'active') sync();
  const lamps = listening.copper && !motion.matches && !document.hidden &&
    (mode === 'active' || mode === 'ended');
  document.body.classList.toggle('award-lamps',lamps && mode === 'active' && recorder.state.tick < awardUntil);
  monitor.update(now,lamps,() => {
    const position = audio.transport();
    text('pattern-position',position.track ? position.track.toUpperCase() + ' / ' + String(position.pattern+1).padStart(2,'0') : 'Relay');
    return position;
  });
  if (!lamps) text('pattern-position',mode === 'paused' ? 'Paused' : 'Standby');
  renderer.draw(animateDemo ? demo : recorder.state,{attract:mode === 'attract',reducedMotion:motion.matches,now});
  requestAnimationFrame(frame);
}
window.addEventListener('pagehide',event => {
  foundry?.stop();
  if (event.persisted) audio.suspend();
  else audio.dispose();
});
sync();
requestAnimationFrame(frame);

// Read-only service readings used by the browser qualification and operator tools.
export function cabinetAudioStatus() { return audio.transport(); }
