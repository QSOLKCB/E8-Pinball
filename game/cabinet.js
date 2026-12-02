// SPDX-License-Identifier: Apache-2.0
import {FixedClock} from '../vendor/vanillajs/modules/time/index.js';
import {TABLE, HZ, INPUT, createGame, stepGame} from './core/game.js';
import {TABLES,getTable,tableName} from './core/tables.js';
import {machineStatus} from './core/machine-rules.js';
import {createCollectionRecorder} from './core/collection-replay.js';
import {createRecorder} from './core/replay.js';
import {createMatchRecorder,matchScores,MAX_MATCH_TICKS} from './core/match.js';
import {campaignStatus} from './core/campaign.js';
import {createMultiRecorder,multiStatus,LOCK_SHOTS} from './core/multiball.js';
import {createFoundry} from './foundry.js';
import {createCopperPanel} from './copper-panel.js';
import {createLabPanel} from './lab.js';
import {verifyRecording} from './verify-recording.js';
import {createRenderer} from './render.js';
import {createTheatrePanel} from './replay-theatre-panel.js';
import {createTableFoundryPanel} from './table-foundry-panel.js';
import {createChampionshipPanel} from './championship-panel.js';
import {loadCabinet,normalizeCabinet,canvasDimensions} from './cabinet-options.js';
import {createCabinetService} from './cabinet-service.js';
import {createInput} from './input.js';
import {loadListening,saveListeningField} from './listening.js';
import {TRACKS} from './tracker.js';
import {ARCADE_TRACK} from './arcade-audio.js';
import {createAudio} from './audio.js';
import {createScoreSession,loadFlipperProfile,saveFlipperProfile,loadRulesMode,saveRulesMode,GAME_MODES,rankingCategory,loadTable,saveTable} from './persistence.js';

const $ = id => document.getElementById(id);
const text = (id, value) => {
  const node = $(id);
  const str = String(value);
  if (node.textContent !== str) node.textContent = str;
};
const format = n => n.toLocaleString('en-US');
$('playfield').tabIndex = -1;
const focusTable = () => $('playfield').focus({preventScroll:true});
let activeTable=getTable(loadTable());
let cabinetSettings=loadCabinet();
let renderer;
function applyCabinet(raw){
  cabinetSettings=normalizeCabinet(raw);
  const body=document.body,canvas=$('playfield');
  for(const field of ['view','trim','glass','lighting']){
    body.dataset['cabinet'+field[0].toUpperCase()+field.slice(1)]=cabinetSettings[field];
  }
  const size=canvasDimensions(cabinetSettings.resolution);
  if(canvas.width!==size.width||canvas.height!==size.height){canvas.width=size.width;canvas.height=size.height;renderer=null;}
  if(!renderer)renderer=createRenderer(canvas,activeTable);
}
applyCabinet(cabinetSettings);
const clock = new FixedClock({step:1 / HZ, maxFrame:0.1, maxSteps:12});
const audio = createAudio();
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = $('overlay');
let mode = 'attract';
let activeProfile=loadFlipperProfile();
$('flipper-profile').value=activeProfile;
let rulesMode=loadRulesMode();
$('game-rules').value=rulesMode;
const ranking=()=>rankingCategory(rulesMode,activeProfile,activeTable.id);
const newRecorder=()=>activeTable!==TABLE?createCollectionRecorder(activeTable.id,1,activeProfile,rulesMode):rulesMode==='classic'?createRecorder(1,activeProfile):rulesMode==='multiball'?createMultiRecorder(1,activeProfile):createMatchRecorder(1,activeProfile,rulesMode==='duel'?2:1);
let recorder=newRecorder();
let demo = createGame(8,activeTable.id);
const scoreSession=createScoreSession();
let scores=scoreSession.get(ranking());
let completed = null;
let previousFrame;
let cancelNext = false;
let neutralNext=false;
const arrangements = [['adaptive','Adaptive · Geometry Machine'],['classic','Eightfold · Classic'],...[...TRACKS,ARCADE_TRACK].map(track => [track.id,track.title])];
for (const [id,title] of arrangements) $('soundtrack').add(new Option(title,id));
const trackIds=arrangements.map(([id])=>id);
const listening=loadListening(trackIds);
const persistListening=name=>saveListeningField(name,listening[name],trackIds);
$('soundtrack').value = listening.track;
$('effects-style').value=listening.effectsStyle;
audio.setEffectsStyle(listening.effectsStyle);
$('volume').value = String(listening.volume);
function applySoundtrack(){
  const chosen=listening.track==='adaptive'&&activeTable.machine?activeTable.machine.track:listening.track;
  audio.setSoundtrack(chosen);
  $('soundtrack').options[0].textContent='Adaptive · '+tableName(activeTable);
}
applySoundtrack();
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
const theatre=createTheatrePanel();
const tableFoundry=createTableFoundryPanel();
$('table-foundry-menu').onclick=()=>{show('The Table Foundry',tableFoundry.host);tableFoundry.open();};
const completedJSON=()=>completed?JSON.stringify(completed):null;
const championship=createChampionshipPanel({getCompleted:completedJSON,canLaunch:()=>!['active','paused','handoff'].includes(mode),launchRound(id,profile){
  if(['active','paused','handoff'].includes(mode))throw Error('Finish current game first');
  selectMachine(id);rulesMode='beyond';activeProfile=profile;$('game-rules').value=rulesMode;$('flipper-profile').value=activeProfile;
  resetSelection();dialog.close();audio.activate();start();
}});
function openTheatre(json){show('Replay Theatre',theatre.host);theatre.open(json);}
$('replay-theatre-menu').onclick=()=>openTheatre();
$('championship-menu').onclick=()=>{show('The Eight Machines Championship',championship.host);championship.open();};
const cabinetService=createCabinetService({canvas:$('playfield'),getSettings:()=>cabinetSettings,
  applySettings:applyCabinet,getAudio:()=>audio.transport()});
$('cabinet-options').onclick=()=>{
  show('The Virtual Arcade Cabinet',cabinetService.host);
  cabinetService.open();
};
window.addEventListener('resize',()=>cabinetService.resize());
$('foundry').onclick = () => {
  show('Sound Foundry',foundryHost);
  inFoundry = true;
  foundry.open();
};
dialog.addEventListener('close',() => {
  if (!dialog.open && inFoundry) { foundry.close(); inFoundry = false; }
  if (!dialog.open) {cabinetService.close();theatre.close();championship.close();tableFoundry.close();}
});
window.addEventListener('blur',() => { foundry.stop(); tableFoundry.interrupt(); theatre.interrupt(); cabinetService.interrupt('Window lost focus'); audio.suspend(); });
document.addEventListener('visibilitychange',() => { if (document.hidden) {tableFoundry.interrupt();theatre.interrupt();cabinetService.interrupt('Document hidden');audio.suspend();} });
let lastNotice = '';
let noticeUntil = 0;
let awardUntil = 0;
let personalBest = false;
const dimLamps = [...document.querySelectorAll('[data-dimension]')];
function machineMarquee(){
  const t=activeTable,m=t.machine,heading=$('machine-title');
  document.body.dataset.table=t.id;
  text('machine-number','TABLE '+String(m?.number??1).padStart(2,'0'));
  heading.replaceChildren();
  if(!m){
    heading.append(element('small','THE'),document.createTextNode('GEOMETRY'),document.createElement('br'),document.createTextNode('MACHINE'));
    $('machine-tagline').replaceChildren(document.createTextNode('Eight dimensions. One steel ball.'),document.createElement('br'),document.createTextNode('Infinite possibilities.'));
  }else{
    heading.append(document.createTextNode(m.name.toUpperCase()));
    text('machine-tagline',m.tagline);
  }
  $('playfield').setAttribute('aria-label',tableName(t)+' pinball playfield');
  $('machine-poster').hidden=!!m;
  document.body.style.setProperty('--machine-accent',m?.theme[2]??'#d4b981');
  document.title=tableName(t)+' — E8 Pinball';
}
function selectMachine(id){
  if(['active','paused','handoff'].includes(mode))return false;
  const table=getTable(id);
  if(table!==activeTable){
    activeTable=table;saveTable(id);renderer=null;applyCabinet(cabinetSettings);machineMarquee();
    resetSelection();applySoundtrack();
  }
  return true;
}
machineMarquee();

function sync() {
  const s = recorder.state;
  const live = mode === 'active';
  document.body.dataset.mode = mode;
  document.body.dataset.phase = mode==='ended'?'over':s.phase;
  document.body.dataset.rules=rulesMode;
  const match=recorder.match,duel=match?.players.length===2;
  document.body.dataset.player=String((match?.active??0)+1);
  $('match-scores').hidden=!duel;
  if(duel){text('score-p1',format(match.players[0].score));text('score-p2',format(match.players[1].score));}
  text('player-label',duel?(mode==='ended'?'Winning score':'Player '+(match.active+1)+' score'):'Player score');
  text('score', String(duel&&mode==='ended'?Math.max(...matchScores(match)):s.score).padStart(7,'0'));
  const mission=machineStatus(s);
  const challenge=campaignStatus(s);
  const multi=multiStatus(s),required=multi?.required??LOCK_SHOTS;
  $('campaign-hud').hidden=!challenge&&!multi;
  if(multi){
    text('challenge-name',multi.active?'MULTIBALL MADNESS':'Physical ball locks');
    text('challenge-progress',multi.active?multi.balls+' balls live':multi.locked+'/2 locked');
    text('challenge-goal',multi.active?'Orbit +2,500 · Return +5,000':multi.locked===2?'Launch to release all three':multi.ready?'Launch the next ball':multi.armed?(activeTable.locks?.scoops.length===1?'Shoot the lit lock scoop':'Shoot a lit lock scoop'):'Hit '+(required-multi.targets)+' distinct dimension'+(required-multi.targets===1?'':'s'));
    text('chain-info','Starts '+multi.starts+' · Jackpots '+multi.jackpots);
  }else if(challenge){
    text('challenge-name',challenge.name);
    text('challenge-progress',challenge.active?challenge.progress+'/'+challenge.goal+' · '+Math.ceil(challenge.remaining/HZ)+'s':'Ready');
    text('challenge-goal',challenge.objective);
    text('chain-info','Chain '+challenge.chain+(challenge.chain?' · '+Math.ceil(challenge.chainRemaining/HZ)+'s':'')+' · Best '+challenge.bestChain+' · Cycles '+challenge.cycles);
  }
  text('best', format(scores[0] || 0));
  text('ball', s.ballNumber);
  document.body.dataset.layer = s.ball.layer;
  text('route-count', s.ascents + ' / ' + s.returns);
  text('multiplier', s.multiplier + '×');
  text('roots', s.rootCount);
  text('objective', mode === 'attract' ? 'Light all eight dimensions' :
    mode === 'paused' ? 'Press P to resume' : mode === 'handoff' ? 'Pass controls to Player '+(match.active+1)+' · press Start or Enter' : mode === 'ended' ? (duel?'Six balls complete':'Three balls complete') :
    s.tick < noticeUntil ? lastNotice : s.phase === 'shooter' ? 'Hold Space, then release to launch' : s.objective);
  if(mission){const line=mission.name+' '+mission.progress+'/'+mission.goal+' · '+mission.description+(mission.remaining===null?'':' · '+Math.ceil(mission.remaining/HZ)+'s')+' · +'+format(mission.points);
    text('machine-objective',line);$('machine-objective').hidden=false;
  }else $('machine-objective').hidden=true;
  text('status', live ? (multi?.active ? multi.balls+' balls in play' : s.phase === 'shooter' ? 'Ball in shooter' : ({ramp:'Climbing '+(activeTable.machine?.ramp??'Weyl Ascent'),wire:'On '+(activeTable.machine?.return??'Gosset Return'),field:'Ball in play'})[s.ball.layer]) :
    ({attract:'Attract mode', paused:'Paused', handoff:'Player '+((match?.active??0)+1)+' ready', ended:'Game over'})[mode]);
  text('primary-label', live ? 'Game in progress' : mode === 'paused' ? 'Resume game' : mode==='handoff'?'P'+(match.active+1)+' start':'Start game');
  $('start').disabled = live;
  $('flipper-profile').disabled = live || mode==='paused' || mode==='handoff';
  $('game-rules').disabled=$('flipper-profile').disabled;
  $('pause').disabled = !live && mode!=='paused';
  text('pause', mode === 'paused' ? 'Resume' : 'Pause');
  $('pause').setAttribute('aria-label', mode === 'paused' ? 'Resume game' : 'Pause game');
  $('sound').setAttribute('aria-pressed', String(listening.effects));
  $('music').setAttribute('aria-pressed', String(listening.music));
  for (const lamp of dimLamps) lamp.classList.toggle('lit', Boolean(s.litMask & (1 << Number(lamp.dataset.dimension))));
}

function start() {
  if (dialog.open) return;
  if (mode === 'active' || mode === 'paused') { togglePause(); return; }
  if(mode==='handoff'){
    input.release();neutralNext=true;cancelNext=false;
    mode='active';focusTable();previousFrame=undefined;clock.reset();clock.setPaused(false);
    audio.activate();sync();return;
  }
  audio.reset();
  recorder = newRecorder();
  noticeUntil = awardUntil = 0;
  personalBest = false;
  cancelNext = false;neutralNext=false;
  scores=scoreSession.get(ranking());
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
    if (dialog.open || mode==='handoff' || mode==='ended') return;
    if (action && mode === 'attract') start();
    if (audio.needsActivation()) audio.activate();
  }, onStart:start, onPause:togglePause, onBlur:pause
});
function show(title, ...nodes) {
  tableFoundry.close();theatre.close();championship.close();cabinetService.close();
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
  link.download = activeTable===TABLE?'e8-geometry-replay.json':'e8-'+activeTable.id+'-replay.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function scoreList() {
  scores=scoreSession.get(ranking());
  if (!scores.length) return element('p', 'Finish a game to set the first score.');
  const list = element('ol','');
  for (const score of scores) list.append(element('li',format(score)));
  return list;
}
function summary() {
  const s = recorder.state;
  const save = completed ? element('button', 'Save replay') : element('p', 'Replay limit of one hour reached.');
  if (completed) save.onclick = downloadReplay;
  const watch=element('button','Watch replay');watch.type='button';watch.disabled=!completed;watch.onclick=()=>{if(completed)openTheatre(completedJSON());};
  const tour=element('button','Championship');tour.type='button';tour.onclick=()=>{$('championship-menu').click();};
  if(recorder.match?.players.length===2){
    const players=recorder.match.players,values=matchScores(recorder.match),best=Math.max(...values);
    const headline=values[0]===values[1]?'Match tied':'Player '+(values.indexOf(best)+1)+' wins';
    const cards=players.map((p,i)=>{
      const card=element('div','');card.className='score-card';
      card.classList.toggle('victory',p.score===best);
      card.append(element('span','Player '+(i+1)),element('strong',format(p.score)),
        element('small','Best chain '+p.campaign.bestChain+' · Wizard cycles '+p.campaign.cycles+(p.machine?' · Machine awards '+p.machine.completed:'')));
      return card;
    });
    show('Game over',element('h3',headline),...cards,element('h3','Local duel rankings'),scoreList(),save,watch,tour);
    return;
  }
  const card = element('div','');
  card.className = 'score-card';
  card.classList.toggle('victory',personalBest);
  card.classList.toggle('illuminated',listening.copper && !motion.matches);
  card.append(element('span',personalBest ? 'New high score' : 'Final score'),
    element('strong',format(s.score)),element('small',s.rootCount+' roots collected'));
  show('Game over', card,
    element('p', 'Banks completed: ' + s.banks + ' · Final ball bonus: ' + format(s.bonusPaid)),
    element('p',s.ascents+' ascents · '+s.returns+' returns'),
    ...(s.campaign?[element('p','Best chain '+s.campaign.bestChain+' · Campaign bonus '+format(s.campaign.bonus)+' · Wizard cycles '+s.campaign.cycles)]:[]),
    ...(s.machine?[element('p','Machine objectives '+s.machine.completed+' · Bonus '+format(s.machine.bonus))]:[]),
    ...(s.multi?[element('p','Multiball starts '+s.multi.starts+' · Jackpots '+s.multi.jackpots+' · Ball locks '+s.multi.locks)]:[]),
    element('h3','Local high scores'), scoreList(), save,watch,tour);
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
function resetSelection(){
  recorder=newRecorder();demo=createGame(8,activeTable.id);scores=scoreSession.get(ranking());
  completed=null;personalBest=false;mode='attract';previousFrame=undefined;neutralNext=cancelNext=false;
  noticeUntil=awardUntil=0;audio.reset();input.release();clock.reset();clock.setPaused(false);sync();
}
$('game-rules').onchange=e=>{
  if(['active','paused','handoff'].includes(mode)||!GAME_MODES.includes(e.target.value)){e.target.value=rulesMode;return;}
  rulesMode=e.target.value;saveRulesMode(rulesMode);resetSelection();
};
$('flipper-profile').onchange=e=>{
  if(['active','paused','handoff'].includes(mode)){e.target.value=activeProfile;return;}
  const profile=e.target.value;
  if(!['precision','arcade'].includes(profile)){e.target.value=activeProfile;return;}
  activeProfile=profile;saveFlipperProfile(profile);
  resetSelection();
};
$('pause').onclick = togglePause;
$('dialog-close').onclick = () => dialog.close();
$('help').onclick = () => show('How to play',
  element('p','Hold Space to compress the spring. Release at 42–62% for a skill shot.'),
  element('p','Flip with left/right Shift, A/D or the arrow keys. Tap Z or X to nudge. Repeated nudges can tilt the machine. P or Escape pauses.'),
  element('p','Arcade flippers have faster rise and return; Precision preserves the original machine. Select a profile and rules before starting. Rankings are separate.'),
  element('p','Beyond: link distinct dimensions, the upper orbit and Gosset Return within six seconds for escalating chain awards. Complete Dimension Relay (3 targets in 18 seconds), Vector Circuit (orbit and return in 25 seconds), Root Storm (4 targets in 25 seconds) and Gosset Finale (orbit and return in 30 seconds). Each challenge starts at its first qualifying shot. Completed stages survive a lost ball; unfinished timers and chains do not.'),
  element('p','Two players: three balls each, alternate after a real drain, keep the same turn on a ball save. Pass controls and press Enter or Start. Both players share the chosen mechanical profile. Classic uses the original rules.'),
  element('p','Multiball Madness: hit '+(activeTable.locks?.shots??LOCK_SHOTS)+' distinct dimensions to light '+(activeTable.locks?.scoops.length===1?'the central lock scoop':'the lock scoops')+'. Capture a ball at a lit scoop, launch the replacement and repeat. Launch the third ball to release all three. Orbit and eligible return jackpots remain lit until one ball remains. The stock advances only when the last live ball drains.'),
  element('p','Hit the eight numbered targets. Neighbouring dimensions earn sequence bonuses. Complete a bank to raise your bonus multiplier and open the Gosset jackpot.'),
  element('p',activeTable.machine?'This machine: '+activeTable.machine.character+'. Shoot '+activeTable.machine.ramp+' and ride '+activeTable.machine.return+'. The same crest, return and momentum rules apply.':'Aim up the brass Weyl Ascent. Cross the crest for 1,000 points and ride the Gosset Return to the left inlane. Repeat within ten seconds to build momentum up to 4×.'),
  element('p','After a return, hit dimension 5–8 or complete the orbit within six seconds for 1,800. Hit the indicated dimension within four more seconds for a 1,200-point Precision Bonus.'),
  element('p','On a standard gamepad use the shoulders to flip, A to launch, X/B to nudge and Start to start or pause.'));
$('machines').onclick = () => {
  const list=element('ol','');list.className='machine-list';
  const busy=['active','paused','handoff'].includes(mode);
  for(const t of TABLES){
    const row=element('li','');row.classList.toggle('selected',t===activeTable);
    const choose=element('button',tableName(t));choose.type='button';choose.dataset.tableId=t.id;
    choose.disabled=busy||t===activeTable;choose.setAttribute('aria-pressed',String(t===activeTable));
    choose.onclick=()=>{if(selectMachine(t.id)){dialog.close();focusTable();}};
    const detail=element('small',t===activeTable?'Selected':busy?'Finish game first':'Playable');
    if(t.machine)choose.title=t.machine.character;
    row.append(choose,detail);list.append(row);
  }
  const play=element('button',(busy?'Resume ':'Play ')+tableName(activeTable));
  play.onclick=()=>{dialog.close();audio.activate();start();};
  show('The Eight Machines',list,play);
};
$('lab').onclick = () => show('Mechanical physics laboratory · Geometry Machine',createLabPanel());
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
      result.textContent = 'Verified · ' + (receipt.players===2?receipt.scores.map((score,i)=>'P'+(i+1)+' '+format(score)).join(' / '):format(receipt.score)+' points') + ' · ' + receipt.digest;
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
  applySoundtrack();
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
  'symmetry-circuit':'Symmetry Circuit +1,800',precision:'Precision +1,200',
  'relay-start':'Dimension Relay armed','relay-complete':'Dimension Relay +3,000',
  'circuit-start':'Vector Circuit armed','circuit-complete':'Vector Circuit +5,000',
  'storm-start':'ROOT STORM · Wizard I','storm-complete':'Root Storm +7,500',
  'finale-start':'GOSSET FINALE · Wizard II','finale-complete':'Gosset Finale +15,000',
  'machine-award':'Machine objective complete!',
  'multi-lock':'Ball locked · launch again','multi-start':'MULTIBALL MADNESS!','multi-end':'Multiball complete',
  'challenge-expired':'Challenge expired · retry the stage','challenge-cancelled':'Challenge cleared · retry the stage'};
function tick() {
  let mask;
  if(neutralNext){input.sample();mask=0;neutralNext=false;}
  else mask=input.sample() | (cancelNext ? INPUT.CANCEL : 0);
  // Polling a controller can synchronously pause the cabinet.
  if(mode!=='active')return;
  cancelNext = false;
  const result=recorder.step(mask),s=result?.state??recorder.state;
  const ended=result?.ended??s.phase==='over',switched=result?.switched??false;
  if(ended){
    scores=scoreSession.get(ranking());
    personalBest=(recorder.match?Math.max(...matchScores(recorder.match)):s.score)>(scores[0]||0);
  }
  // Admit the outgoing drain/bonus once; only the match end gets a fanfare.
  audio.update(s,{highScore:personalBest,handoff:switched});
  for (const event of s.events) {
    if (listening.copper && !motion.matches) {
      monitor.event(event.type);
      if (event.type === 'jackpot' || event.type === 'precision' || event.type.endsWith('-complete')) awardUntil = s.tick + 90;
    }
    if (event.type === 'bonus' && event.points) {
      lastNotice = 'Ball bonus +' + format(event.points);
      noticeUntil = s.tick + 2*HZ;
    } else if(activeTable.machine&&(event.type==='ramp-entry'||event.type==='wire-entry')){
      lastNotice=event.type==='ramp-entry'?activeTable.machine.ramp:activeTable.machine.return;noticeUntil=s.tick+HZ;
    } else if(event.type==='machine-award'){
      lastNotice='MACHINE AWARD +'+format(event.points);noticeUntil=s.tick+HZ;
    } else if(event.type==='multi-jackpot'){
      lastNotice='MULTIBALL JACKPOT +'+format(event.points);noticeUntil=s.tick+HZ;
    } else if(event.type==='shot-chain'){
      lastNotice='Chain '+event.id+' · +'+format(event.points);noticeUntil=s.tick+HZ;
    } else if(event.type==='storm-hit'){
      lastNotice='Root Storm +750';noticeUntil=s.tick+HZ;
    } else if (notices[event.type]) {
      lastNotice = notices[event.type];
      noticeUntil = s.tick + HZ;
    }
  }
  if(switched){
    mode='handoff';input.release();clock.setPaused(true);audio.handoff();
    noticeUntil=awardUntil=0;cancelNext=false;sync();return;
  }
  if(ended){
    mode='ended';clock.setPaused(true);input.release();
    completed=(recorder.match?.tick??s.tick)<=MAX_MATCH_TICKS?recorder.finish():null;
    for(const score of recorder.match?matchScores(recorder.match):[s.score])scores=scoreSession.record(ranking(),score);
    sync();summary();
  }
}
// The silent attract game uses the same hardware, without recording scores.
function attractTick() {
  if (demo.phase === 'over') demo = createGame(8,activeTable.id);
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
  if (!lamps) text('pattern-position',mode === 'paused' ? 'Paused' : mode==='handoff'?'Pass controls':'Standby');
  const measuring=cabinetService.measuring(),drawStart=measuring?performance.now():0;
  renderer.draw(animateDemo ? demo : recorder.state,{attract:mode === 'attract',reducedMotion:motion.matches,now});
  cabinetService.frame(now,measuring?performance.now()-drawStart:0);
  theatre.frame(now);championship.frame();tableFoundry.frame(now);
  requestAnimationFrame(frame);
}
window.addEventListener('pagehide',event => {
  foundry?.stop();cabinetService.close();theatre.close();championship.close();tableFoundry.close();
  if (event.persisted) audio.suspend();
  else audio.dispose();
});
sync();
requestAnimationFrame(frame);

// Read-only service readings used by the browser qualification and operator tools.
export function cabinetAudioStatus() { return audio.transport(); }
export function cabinetServiceStatus() { return cabinetService.status(); }

export function cabinetMatchStatus(){
  const match=recorder.match;
  return {mode,rules:rulesMode,profile:activeProfile,...(activeTable===TABLE?{}:{tableId:activeTable.id}),tick:match?.tick??recorder.state.tick,
    active:match?.active??0,players:(match?.players??[recorder.state]).map(s=>({
      tick:s.tick,phase:s.phase,ball:s.ballNumber,score:s.score,chargeTicks:s.chargeTicks,
      campaign:campaignStatus(s),multiball:multiStatus(s),...(s.machine?{machine:machineStatus(s)}:{})
    }))};
}
