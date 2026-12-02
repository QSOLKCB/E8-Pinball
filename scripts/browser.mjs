// SPDX-License-Identifier: Apache-2.0
// Chrome DevTools Protocol over inherited pipes. Node 22+, local Chrome, no test dependencies.
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp, readFile, rm, writeFile, copyFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import os from 'node:os';
import {exerciseFoundry} from './foundry-browser.mjs';

const root = new URL('../',import.meta.url);
const server = createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    if (!url.pathname.startsWith('/E8-Pinball/')) throw Error();
    const rel = url.pathname.slice(12) || 'index.html';
    if (rel === 'bench.html') {res.setHeader('Content-Type','text/html');res.end('<!doctype html><body></body>');return;}
    if (!/^(index\.html|standalone\.html|cabinet\.css|(?:game|vendor)\/[\w./-]+\.js)$/.test(rel)) throw Error();
    const data = await readFile(new URL(rel==='standalone.html'?'dist/e8-pinball.html':rel,root));
    res.setHeader('Content-Type',rel.endsWith('.js')?'text/javascript':rel.endsWith('.css')?'text/css':'text/html');
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((ok,fail) => server.once('error',fail).listen(0,'127.0.0.1',ok));
const hosted = 'http://127.0.0.1:' + server.address().port + '/E8-Pinball/';
const temp = await mkdtemp(join(tmpdir(),'e8-browser-'));
const chrome = spawn(process.env.CHROME || 'google-chrome', [
  ...(process.env.HEADED ? [] : ['--headless=new']),
  '--no-first-run','--disable-extensions','--disable-background-networking','--disable-sync',
  '--remote-debugging-pipe','--user-data-dir='+temp,'about:blank'
],{stdio:['ignore','ignore','pipe','pipe','pipe']});
let stderr = '';
chrome.stderr.on('data',buf => {stderr = (stderr+buf).slice(-4000);});
let serial=0, pending = new Map(), buf=Buffer.alloc(0);
const errors=[],requests=[];
chrome.stdio[4].on('data',chunk => {
  buf=Buffer.concat([buf,chunk]);
  for (let end; (end=buf.indexOf(0))!==-1;) {
    const msg=JSON.parse(buf.subarray(0,end).toString());
    buf=buf.subarray(end+1);
    if (msg.method==='Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
    if (msg.method==='Network.requestWillBeSent') requests.push(msg.params.request.url);
    if (msg.id) {
      const p=pending.get(msg.id);
      if (p) {pending.delete(msg.id);clearTimeout(p.timer);msg.error?p.reject(Error(msg.error.message)):p.resolve(msg.result);}
    }
  }
});
chrome.stdio[3].on('error',()=>{});
chrome.on('exit',code=>{
  for (const p of pending.values()) { clearTimeout(p.timer); p.reject(Error('Chrome exit '+code+' '+stderr)); }
  pending.clear();
});
function rpc(method,params={},sessionId) {
  const id=++serial;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{pending.delete(id);reject(Error('Timeout '+method+' '+stderr));},method==='Runtime.evaluate' && process.env.E8_LONG_RUN ? 180000 : 60000);
    pending.set(id,{resolve,reject,timer});
    chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
  });
}
let session;
const call=(method,params)=>rpc(method,params,session);
async function evaluate(expression) {
  const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function key(code,type) {
  const keys={KeyP:'p',Space:' ',ShiftLeft:'Shift',ShiftRight:'Shift',Escape:'Escape',Enter:'Enter'};
  await call('Input.dispatchKeyEvent',{type,code,key:keys[code] || code});
}
async function ready() {
  for(let i=0;i<200;i++) {
    if(await evaluate('document.body?.dataset.mode === "attract" && typeof window.drive==="function"')) return;
    if(errors.length) throw Error(errors.join('\n'));
    await new Promise(r=>setTimeout(r,20));
  }
  const page=await evaluate('({url:location.href,title:document.title,body:document.body?.innerText.slice(0,500)})');
  throw Error('Cabinet failed to boot '+JSON.stringify({page,requests:requests.filter(u=>!u.startsWith('data:')).slice(-10)}));
}
const harness = `
  window.meter = null;window.contexts=[];
  const nativeContext = window.AudioContext, connect = AudioNode.prototype.connect;
  window.AudioContext=class extends nativeContext {
    constructor(...args){ super(...args);window.contexts.push(this); }
  };
  AudioNode.prototype.connect=function(dest,...rest){
    if(dest instanceof AudioDestinationNode){
      const analyser=this.context.createAnalyser();
      analyser.fftSize=2048;connect.call(this,analyser);window.meter=analyser;
    }
    return connect.call(this,dest,...rest);
  };
  window.audioProof=()=>{const data=new Float32Array(2048);
    meter?.getFloatTimeDomainData(data);
    return {state:contexts[0]?.state,count:contexts.length,time:contexts[0]?.currentTime,
      sampleRate:contexts[0]?.sampleRate, min:Math.min(...data),max:Math.max(...data),
      rms:Math.sqrt(data.reduce((n,v)=>n+v*v,0)/data.length)};
  };

  const raf = requestAnimationFrame.bind(window);
  window.nativeFrame = raf;
  let queued=new Map(),stamp=0,frameId=0;
  window.requestAnimationFrame=cb=>{queued.set(++frameId,cb);return frameId;};
  window.cancelAnimationFrame=id=>queued.delete(id);
  window.driveStep = milliseconds => {
    const work=queued; queued=new Map(); stamp+=milliseconds; work.forEach(cb=>cb(stamp));
  };
  window.drive = frames => {for(let n=0;n<frames;n++)driveStep(1000/60);};
  window.tapKey = (code,down) => window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
`;

async function downloadJson(filename) {
  const path=join(temp,filename);
  for(let i=0;i<100;i++) {
    try {
      const receipt=JSON.parse(await readFile(path,'utf8'));
      await rm(path);
      return receipt;
    } catch(error) {
      if (error.code && error.code!=='ENOENT') throw error;
      await new Promise(r=>setTimeout(r,25));
    }
  }
  throw Error('Missing download '+filename);
}
async function exerciseLab(offline) {
  await evaluate('document.getElementById("lab").click();drive(1)');
  const tick=()=>evaluate('Number(document.getElementById("lab-tick").textContent)');
  assert.equal(await tick(),0);
  await evaluate('document.getElementById("lab-step").click()');
  assert.equal(await tick(),1);
  await evaluate('document.getElementById("lab-reset").click()');
  assert.equal(await tick(),0);
  await evaluate('document.getElementById("lab-run").click();drive(10);document.getElementById("lab-run").click()');
  const paused=await tick();
  assert(paused>1);
  await evaluate('drive(5)');
  assert.equal(await tick(),paused);
  assert.equal(await evaluate('document.getElementById("score").textContent'),'0000000');
  await evaluate('document.getElementById("lab-export").click()');
  const receipt=await downloadJson('e8-physics-experiment.json');
  assert.equal(receipt.ticks,paused);
  await evaluate('document.getElementById("lab-reset").click()');
  await evaluate('document.getElementById("lab-speed").value="0.25";document.getElementById("lab-run").click();drive(37);document.getElementById("lab-run").click()');
  assert.equal(await tick(),paused,'slow motion preserves step count for equivalent elapsed simulation time');
  await evaluate('document.getElementById("lab-export").click()');
  assert.deepEqual(await downloadJson('e8-physics-experiment.json'),receipt);
  const choices=await evaluate('Array.from(document.querySelector("#lab-experiment").options).map(o=>o.value)');
  assert.equal(choices.length,15);
  await evaluate(`(() => {
    const menu=document.getElementById('lab-experiment');
    menu.value='ramp';menu.dispatchEvent(new Event('change'));
    document.getElementById('lab-speed').value='1';
    document.getElementById('lab-run').click();drive(140);
    document.getElementById('lab-export').click();
  })()`);
  const guide=await downloadJson('e8-physics-experiment.json');
  assert.equal(guide.events['wire-exit'],1);
  assert.equal(guide.events.ascent,1);
  if (process.env.LAB_SCREENSHOT && !offline) {
    await evaluate('const menu=document.getElementById("lab-experiment");menu.value="timing";menu.dispatchEvent(new Event("change"));');
    const png=await call('Page.captureScreenshot',{format:'png'});
    await writeFile(process.env.LAB_SCREENSHOT,Buffer.from(png.data,'base64'));
  }
  await evaluate('document.getElementById("dialog-close").click();document.activeElement.blur()');
  return {choices,ticks:paused,guideEvents:guide.events};
}

// Exercise real cabinet controls and a completed schema-3 match in both
// hosted and disconnected builds, not just the pure match engine.
async function exerciseDuel(offline){
  const module=offline?'e8/game/cabinet.js':'./game/cabinet.js';
  const persistence=offline?'e8/game/persistence.js':'./game/persistence.js';
  await evaluate(`import(${JSON.stringify(module)}).then(m=>{
    window.readMatch=m.cabinetMatchStatus;window.readDuelAudio=m.cabinetAudioStatus;
  })`);
  const categories=['precision','arcade','beyond-precision','beyond-arcade','duel-precision','duel-arcade'];
  await evaluate(`import(${JSON.stringify(persistence)}).then(m=>{
    window.readRankings=()=>Object.fromEntries(${JSON.stringify(categories)}.map(c=>[c,m.loadScores(undefined,c)]));
  })`);
  const beforeRankings=await evaluate('readRankings()');
  assert.deepEqual(beforeRankings['duel-arcade'],[],'Duel qualification starts with an empty ranking');
  const original=await evaluate(`(()=>({profile:document.getElementById('flipper-profile').value,
    sound:document.getElementById('sound').getAttribute('aria-pressed')==='true',
    music:document.getElementById('music').getAttribute('aria-pressed')==='true',
    best:document.getElementById('best').textContent}))()`);
  await evaluate(`(()=>{for(const [id,value] of [['game-rules','duel'],['flipper-profile','arcade']]){
    const n=document.getElementById(id);n.value=value;n.dispatchEvent(new Event('change'));}
    for(const id of ['sound','music']){const n=document.getElementById(id);if(n.getAttribute('aria-pressed')!=='true')n.click();}
    document.activeElement.blur();})()`);
  await key('Enter','keyDown');await key('Enter','keyUp');
  await evaluate(`(async()=>{
    for(let i=0;i<120&&readDuelAudio().device!=='running';i++)await new Promise(nativeFrame);
    if(readDuelAudio().device!=='running')throw Error('Duel audio did not start');
    drive(1);
  })()`);
  await key('Space','keyDown');
  await evaluate(`(async()=>{
    // Keep fixed game frames on the audio device's clock, including the charge.
    // A delayed display callback can cover more than one 60 Hz frame.
    const device=contexts.at(-1), epoch=device.currentTime;
    let frames=0;
    window.driveDuelUntil=async (limit,done)=>{
      while(frames<limit&&!done()){
        await new Promise(nativeFrame);
        const due=Math.min(limit,Math.floor((device.currentTime-epoch)*60));
        while(frames<due&&!done()){drive(1);frames++;}
      }
    };
    await driveDuelUntil(13,()=>false);
  })()`);
  await key('Space','keyUp');
  const handoffAudio=await evaluate(`(async()=>{
    // Pace the outgoing turn against the native device, including its drain.
    await driveDuelUntil(2413,()=>readMatch().mode!=='active');
    if(readMatch().mode!=='handoff')throw Error('First duel drain did not hand off');
    return readDuelAudio();
  })()`);
  assert.equal(handoffAudio.cueCounts.drain,1);
  assert.equal(handoffAudio.cueCounts.score,1,'Earned ball bonus chime');
  assert.equal(handoffAudio.voices,2,'Drain and bonus tails survive the handoff');
  assert.equal(handoffAudio.musicSources,0,'No match-ending music at handoff');
  assert.equal(handoffAudio.late,0);assert.equal(handoffAudio.dropped,0);
  const waiting=await evaluate('JSON.stringify(readMatch())');
  await evaluate('drive(5)');assert.equal(await evaluate('JSON.stringify(readMatch())'),waiting);
  // All controls are up at confirmation. A new trusted press must survive
  // the discarded first sample and charge every subsequent incoming tick.
  await key('Enter','keyDown');await key('Enter','keyUp');await key('Space','keyDown');
  await evaluate(`drive(1);driveStep(1000/120)`);
  assert.equal(await evaluate('readMatch().players[1].tick'),1);
  assert.equal(await evaluate('readMatch().players[1].chargeTicks'),0);
  await evaluate(`for(const id of ['sound','music'])document.getElementById(id).click();
    drive(6);driveStep(1000/120)`);
  assert.equal(await evaluate('readMatch().players[1].tick'),14);
  assert.equal(await evaluate('readMatch().players[1].chargeTicks'),13);
  await key('Space','keyUp');await evaluate('drive(1)');
  assert.equal(await evaluate('readMatch().players[1].phase'),'playing','Fresh incoming press launches');
  const live=await evaluate(`(()=>{
    const turns=[0,1],drainChecks=[];
    let frames=0;
    while(document.body.dataset.mode!=='ended'&&frames<24000){
      let m=readMatch();
      if(m.mode==='handoff'){
        const snapshot=JSON.stringify(m);
        tapKey('Space',true);drive(5);
        if(JSON.stringify(readMatch())!==snapshot)throw Error('Handoff advanced the simulation');
        const rules=document.getElementById('game-rules');rules.value='classic';rules.dispatchEvent(new Event('change'));
        if(rules.value!=='duel')throw Error('Changed rules during a match');
        document.getElementById('start').click();drive(3);tapKey('Space',false);drive(2);
        m=readMatch();
        const p=m.players[m.active];
        if(p.phase!=='shooter'||p.chargeTicks!==0)throw Error('Outgoing held control leaked into next turn');
        turns.push(m.active);drainChecks.push(m.tick);frames+=10;
      } else if(m.mode==='active'){
        if(m.players[m.active].phase==='shooter'){
          // Distinct player launches make score ordering and winner checks sensitive.
          tapKey('Space',true);drive(m.active===0?13:7);tapKey('Space',false);drive(1);frames+=14;
        } else {drive(5);frames+=5;}
      } else throw Error('Unexpected mode '+m.mode);
    }
    if(document.body.dataset.mode!=='ended')throw Error('Duel did not finish');
    document.querySelector('#dialog-body button').click();
    return {turns,drainChecks,state:readMatch(),summary:document.querySelector('#dialog-body h3').textContent,
      cards:[...document.querySelectorAll('#dialog-body .score-card')].map(n=>({
        label:n.querySelector('span').textContent,score:n.querySelector('strong').textContent
      })),scoreboard:['score-p1','score-p2'].map(id=>document.getElementById(id).textContent)};
  })()`);
  assert.deepEqual(live.turns,[0,1,0,1,0,1]);
  assert.equal(live.state.players.length,2);
  assert(live.state.players.every(p=>p.phase==='over'&&p.ball===3));
  const receipt=await downloadJson('e8-geometry-replay.json');
  assert.equal(receipt.gameVersion,'0.4.0');assert.equal(receipt.schemaVersion,3);
  assert.equal(receipt.tableRevision,6);assert.equal(receipt.profile,'arcade');assert.equal(receipt.playerCount,2);
  assert.deepEqual(receipt.finalScores,live.state.players.map(p=>p.score));
  assert.notEqual(receipt.finalScores[0],receipt.finalScores[1],'Duel must exercise unequal ordered scores');
  const formatted=receipt.finalScores.map(n=>n.toLocaleString('en-US'));
  assert.deepEqual(live.scoreboard,formatted,'Labeled P1/P2 scoreboard order');
  assert.deepEqual(live.cards,formatted.map((score,i)=>({label:'Player '+(i+1),score})),'Labeled summary score order');
  assert.equal(live.summary,'Player '+(receipt.finalScores[0]>receipt.finalScores[1]?1:2)+' wins');
  const verifier=offline?'e8/game/verify-recording.js':'./game/verify-recording.js';
  const verified=await evaluate(`import(${JSON.stringify(verifier)}).then(m=>m.verifyRecording(${JSON.stringify(receipt)}))`);
  assert.equal(verified.phase,'over');assert.deepEqual(verified.scores,receipt.finalScores);
  assert.equal(verified.digest,receipt.finalDigest);
  // Wait for the queued same-origin ranking writes before reading storage.
  await evaluate(`navigator.locks?.request('qsol.e8-pinball.scores.v1.duel-arcade',()=>{})`);
  const afterRankings=await evaluate('readRankings()');
  for(const category of categories.filter(c=>c!=='duel-arcade')){
    assert.deepEqual(afterRankings[category],beforeRankings[category],category+' ranking isolation');
  }
  assert.deepEqual(afterRankings['duel-arcade'],receipt.finalScores.slice().sort((a,b)=>b-a),'Both scores reach Duel/Arcade');
  await evaluate(`(()=>{document.getElementById('dialog-close').click();
    for(const [id,value] of [['game-rules','classic'],['flipper-profile',${JSON.stringify(original.profile)}]]){
      const n=document.getElementById(id);n.value=value;n.dispatchEvent(new Event('change'));
    }
    for(const [id,wanted] of [['sound',${original.sound}],['music',${original.music}]]){
      const n=document.getElementById(id);if((n.getAttribute('aria-pressed')==='true')!==wanted)n.click();
    }
  })()`);
  assert.equal(await evaluate("document.getElementById('best').textContent"),original.best,'Classic ranking isolation');
  return {turns:live.turns,scores:verified.scores,digest:verified.digest,ticks:verified.ticks,receipt};
}


async function exerciseMultiball(offline){
  const module=offline?'e8/game/cabinet.js':'./game/cabinet.js';
  const verifier=offline?'e8/game/verify-recording.js':'./game/verify-recording.js';
  const persistence=offline?'e8/game/persistence.js':'./game/persistence.js';
  const receipt=JSON.parse(await readFile(new URL('tests/fixtures/multiball-release.json',root),'utf8'));
  const complete=JSON.parse(await readFile(new URL('tests/fixtures/multiball-complete.json',root),'utf8'));
  await evaluate(`import(${JSON.stringify(module)}).then(m=>{window.readMulti=m.cabinetMatchStatus;})`);
  const categories=['precision','arcade','beyond-precision','beyond-arcade','duel-precision','duel-arcade','multiball-precision','multiball-arcade'];
  await evaluate(`import(${JSON.stringify(persistence)}).then(m=>{window.readMultiRankings=()=>Object.fromEntries(${JSON.stringify(categories)}.map(c=>[c,m.loadScores(undefined,c)]));})`);
  const before=await evaluate('readMultiRankings()');
  // The cabinet uses seed 1; drive the actual keyboard path with the witness.
  assert.equal(receipt.seed,1);
  await evaluate(`(()=>{
    for(const [id,value] of [['game-rules','multiball'],['flipper-profile',${JSON.stringify(receipt.profile)}]]){
      const n=document.getElementById(id);n.value=value;n.dispatchEvent(new Event('change'));
    }
    for(const id of ['sound','music']){const n=document.getElementById(id);if(n.getAttribute('aria-pressed')==='true')n.click();}
    document.activeElement.blur();document.getElementById('start').click();driveStep(0);
  })()`);
  const actual=await evaluate(`(()=>{
    const receipt=${JSON.stringify(receipt)},keys=[[1,'ShiftLeft'],[2,'ShiftRight'],[4,'Space'],[8,'KeyZ'],[16,'KeyX']];
    let mask=0,tick=0;
    const transitions=[...receipt.inputs,[receipt.ticks,0]];
    for(const [next,newMask] of transitions){
      while(tick<next){
        const batch=Math.min(next-tick,8);
        driveStep(batch*1000/120+.00001);tick+=batch;
        if(readMulti().tick!==tick)throw Error('Multiball tick drift at '+tick);
      }
      if(next===receipt.ticks)break;
      if(newMask&32)throw Error('Unsupported witness cancel transition');
      for(const [bit,key] of keys)if((mask&bit)!==(newMask&bit))tapKey(key,!!(newMask&bit));
      mask=newMask;
    }
    const state=readMulti();
    for(const [bit,key] of keys)if(mask&bit)tapKey(key,false);
    return {state,stage:document.getElementById('challenge-name').textContent,
      progress:document.getElementById('challenge-progress').textContent};
  })()`);
  assert.equal(actual.state.rules,'multiball');assert.equal(actual.state.tick,receipt.ticks);
  assert.equal(actual.state.players[0].score,receipt.finalScore);
  assert.equal(actual.state.players[0].multiball.active,true);
  assert.equal(actual.state.players[0].multiball.balls,3);
  assert.equal(actual.stage,'MULTIBALL MADNESS');assert.equal(actual.progress,'3 balls live');
  const verified=await evaluate(`import(${JSON.stringify(verifier)}).then(m=>m.verifyRecording(${JSON.stringify(complete)}))`);
  assert.equal(verified.phase,'over');assert.equal(verified.digest,complete.finalDigest);
  assert.equal(verified.score,complete.finalScore);
  assert.deepEqual(await evaluate('readMultiRankings()'),before,'Partial play and verification do not publish scores');
  return {release:actual,verified};
}


async function exerciseCabinet(offline){
  const entry=offline?'e8/game/cabinet.js':'./game/cabinet.js';
  await evaluate(`import(${JSON.stringify(entry)}).then(m=>{window.readService=m.cabinetServiceStatus;window.readServiceGame=m.cabinetMatchStatus;})`);
  await evaluate(`(()=>{
    document.getElementById('start').click();drive(3);
    document.getElementById('cabinet-options').click();
  })()`);
  const before=await evaluate('readServiceGame()');
  assert.equal(before.mode,'paused');
  await evaluate("document.getElementById('cabinet-preset-showroom').click();drive(2)");
  assert.equal(await evaluate("document.body.dataset.cabinetView"),'inclined');
  assert.equal(await evaluate("document.body.dataset.cabinetTrim"),'brass');
  assert.notEqual(await evaluate("getComputedStyle(document.querySelector('.metal-rim')).transform"),'none');
  await evaluate(`(()=>{
    const set=(id,value)=>{const n=document.getElementById(id);n.value=value;n.dispatchEvent(new Event('change'));};
    set('cabinet-resolution','economy');set('cabinet-view','deep');drive(2);
  })()`);
  assert.deepEqual(await evaluate("[playfield.width,playfield.height]"),[360,494]);
  assert.equal(await evaluate("document.body.dataset.cabinetView"),'deep');
  await evaluate(`(()=>{
    const p=document.getElementById('cabinet-input-probe');p.focus();
    p.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true,cancelable:true}));
    p.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',bubbles:true,cancelable:true}));
    p.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',bubbles:true}));
    document.getElementById('cabinet-measure').click();drive(121);
  })()`);
  const observed=await evaluate('readService()');
  assert.equal(observed.measurement.status,'complete');assert.equal(observed.measurement.samples,120);
  assert.equal(observed.measurement.result.meanCallbackHz,60);
  assert.equal(observed.inputs.keyboard,1);assert.equal(observed.inputs.touch,1);
  assert.deepEqual(await evaluate('readServiceGame()'),before,'Cabinet controls and sampling must not advance the paused game');
  await evaluate("document.getElementById('cabinet-export').click()");
  const receipt=await downloadJson('e8-cabinet-hardware.json');
  assert.equal(receipt.schemaVersion,1);assert.equal(receipt.kind,'e8-cabinet-hardware-observation');
  assert.equal(receipt.hardware.canvas.width,360);assert.equal(receipt.measurement.result.samples,120);
  assert.equal(receipt.measurement.context.settings.view,'deep');
  await evaluate("document.getElementById('cabinet-measure').click();drive(4);document.getElementById('cabinet-stop').click()");
  assert.equal(await evaluate('readService().measurement.status'),'cancelled');
  await evaluate("document.getElementById('cabinet-measure').click();drive(3);document.getElementById('dialog-close').click()");
  // The dialog close event is asynchronous.
  await evaluate('(async()=>{await new Promise(nativeFrame);await new Promise(nativeFrame)})()');
  assert.equal(await evaluate('readService().open'),false);
  assert.equal(await evaluate('readService().measurement.status'),'cancelled');
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('qsol.e8-pinball.cabinet.v1')).view"),'deep');
  return {settings:observed.settings,callbackSamples:observed.measurement.samples,callbackHz:observed.measurement.result.meanCallbackHz,
    keyboard:observed.inputs.keyboard,touch:observed.inputs.touch,pausedTick:before.tick};
}

async function exerciseMachines(offline){
  const cabinet=offline?'e8/game/cabinet.js':'./game/cabinet.js';
  await evaluate(`import(${JSON.stringify(cabinet)}).then(m=>{window.readCollection=m.cabinetMatchStatus;})`);
  const ids=['geometry-machine','critical-mass','circuit-overdrive','orbital-relay','difference-engine','copper-paula','machine-dreams','beyond-lattice'];
  const readings=[];
  for(const id of ids.slice(1).concat(ids[0])){
    const reading=await evaluate(`(()=>{
      document.getElementById('machines').click();
      const choice=document.querySelector('[data-table-id="'+${JSON.stringify(id)}+'"]');
      if(!choice||choice.disabled)throw Error('Machine is not selectable');
      choice.click();drive(2);
      return {table:document.body.dataset.table,title:document.getElementById('machine-title').textContent,
        objective:document.getElementById('machine-objective').hidden,stored:localStorage.getItem('qsol.e8-pinball.table.v1'),
        tick:readCollection().tick};
    })()`);
    assert.equal(reading.table,id);assert.equal(reading.stored,id);assert.equal(reading.tick,0);
    assert.equal(reading.objective,id==='geometry-machine');readings.push(reading);
  }
  return readings;
}

async function exerciseReplayTheatre(){
  const recording=await readFile(new URL('tests/fixtures/multiball-release.json',root),'utf8');
  const tour=await readFile(new URL('tests/fixtures/championship-complete.json',root),'utf8');
  const before=await evaluate('readCollection()');
  async function upload(id,json){
    await evaluate(`(()=>{const n=document.getElementById(${JSON.stringify(id)}),d=new DataTransfer();
      d.items.add(new File([${JSON.stringify(json)}],'fixture.json',{type:'application/json'}));n.files=d.files;n.dispatchEvent(new Event('change'));})()`);
  }
  async function until(expression){
    for(let i=0;i<100;i++){await evaluate('drive(4)');if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,10));}
    throw Error('Replay/Championship browser verification did not finish: '+await evaluate("document.getElementById('dialog-body').innerText"));
  }
  await evaluate("document.getElementById('replay-theatre-menu').click()");
  await upload('theatre-file',recording);
  await until("document.getElementById('theatre-status').textContent.startsWith('Verified')");
  await evaluate("document.getElementById('theatre-last').click()");
  const final=await evaluate("document.getElementById('theatre-reading').textContent");
  assert.ok(final.includes('9a4af9c3')&&final.includes('Ball 0:'));
  await evaluate("document.getElementById('theatre-back').click()");
  assert.equal(await evaluate("Number(document.getElementById('theatre-timeline').value)"),2271);
  await evaluate("document.getElementById('theatre-first').click();document.getElementById('theatre-forward').click()");
  assert.equal(await evaluate("Number(document.getElementById('theatre-timeline').value)"),1);
  await evaluate("document.getElementById('theatre-play').click();drive(10);document.getElementById('theatre-play').click()");
  assert.ok(await evaluate("Number(document.getElementById('theatre-timeline').value)>1"));
  assert.deepEqual(await evaluate('readCollection()'),before,'Replay must not mutate cabinet state');
  await evaluate("document.getElementById('dialog-close').click();document.getElementById('championship-menu').click()");
  const ranks=await evaluate("JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('qsol.e8-pinball.scores')).sort().map(k=>[k,localStorage.getItem(k)]))");
  await upload('tour-import',tour);
  await until("document.getElementById('tour-total').textContent.startsWith('Championship complete')");
  const total=await evaluate("document.getElementById('tour-total').textContent");
  assert.ok(total.includes('2213 / 8,000')&&total.includes('221,475'));
  await evaluate("document.getElementById('tour-export').click()");
  assert.deepEqual(await downloadJson('e8-championship.json'),JSON.parse(tour));
  assert.equal(await evaluate("JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('qsol.e8-pinball.scores')).sort().map(k=>[k,localStorage.getItem(k)]))"),ranks);
  await evaluate("document.getElementById('dialog-close').click();localStorage.removeItem('qsol.e8-pinball.championship.v1')");
  return {final,total};
}

async function exerciseTableFoundry(){
  const before=await evaluate('readCollection()');
  const rankings=await evaluate("JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('qsol.e8-pinball.scores')).sort().map(k=>[k,localStorage.getItem(k)]))");
  await evaluate("document.getElementById('table-foundry-menu').click()");
  assert.ok(await evaluate("document.getElementById('tf-status').textContent.startsWith('Valid project')"));
  const templateIDs=['critical-mass','circuit-overdrive','orbital-relay','difference-engine','copper-paula','machine-dreams','beyond-lattice','geometry-machine'];
  const templateDigests=[];
  for(const id of templateIDs){
    const result=await evaluate(`(()=>{
      const n=document.getElementById('tf-template');n.value=${JSON.stringify(id)};n.dispatchEvent(new Event('change'));
      const p=JSON.parse(document.getElementById('tf-json').value);
      return {source:p.sourceTable,selector:n.value,name:p.name,gravity:p.mechanics.gravity,
       inspector:Number(document.getElementById('tf-x').value),x:p.bumpers[0].x,
       route:JSON.stringify(p.route.points),status:document.getElementById('tf-status').textContent,
       canvas:document.getElementById('tf-canvas').toDataURL()};
    })()`);
    assert.equal(result.source,id);assert.equal(result.selector,id);assert.equal(result.inspector,result.x);
    assert.ok(result.status.includes(result.name));templateDigests.push(result.route);
  }
  assert.equal(new Set(templateDigests).size,8,'Distinct source templates');
  // Cancel a change with an unapplied draft, preserving both source and text.
  const cancelled=await evaluate(`(()=>{
    const n=document.getElementById('tf-template'),j=document.getElementById('tf-json'),prior=j.value,confirm=window.confirm;
    try{j.value='{}';j.dispatchEvent(new Event('input'));window.confirm=()=>false;
      n.value='circuit-overdrive';n.dispatchEvent(new Event('change'));
      const result={source:n.value,draft:j.value,disabled:document.getElementById('tf-start').disabled};
      j.value=prior;document.getElementById('tf-apply').click();return result;
    }finally{window.confirm=confirm;}
  })()`);
  assert.deepEqual(cancelled,{source:'geometry-machine',draft:'{}',disabled:true});
  await evaluate(`(()=>{const select=document.getElementById('tf-part');select.value='bumpers:0';select.dispatchEvent(new Event('change'));
   document.getElementById('tf-x').value='110';document.getElementById('tf-y').value='120';document.getElementById('tf-move').click();
   document.getElementById('tf-add-rail').click();document.getElementById('tf-gravity').value='.035';document.getElementById('tf-tune').click();
   document.getElementById('tf-export').click();})()`);
  const project=await downloadJson('e8-table-project.json');
  assert.equal(project.bumpers[0].x,110);assert.equal(project.bumpers[0].y,120);assert.equal(project.mechanics.gravity,.035);
  const retained=await evaluate(`(()=>{
    const n=document.getElementById('tf-template'),j=document.getElementById('tf-json'),confirm=window.confirm;
    try{window.confirm=()=>false;n.value='orbital-relay';n.dispatchEvent(new Event('change'));
      return {source:n.value,x:JSON.parse(j.value).bumpers[0].x};
    }finally{window.confirm=confirm;}
  })()`);
  assert.deepEqual(retained,{source:'geometry-machine',x:110});
  await evaluate(`(()=>{const n=document.getElementById('tf-json');n.value='{}';n.dispatchEvent(new Event('input'));document.getElementById('tf-apply').click();})()`);
  assert.equal(await evaluate("document.getElementById('tf-start').disabled"),true);
  await evaluate(`(()=>{const n=document.getElementById('tf-json');n.value=${JSON.stringify(JSON.stringify(project))};document.getElementById('tf-apply').click();
   document.getElementById('tf-start').click();drive(2);})()`);
  await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
  // Deliver the entire gesture, including implicit capture loss, between simulation frames.
  for(const [bit,end] of [[1,'touchEnd'],[8,'touchEnd'],[4,'touchCancel'],[4,'touchEnd']]){
    const point=await evaluate(`(()=>{
      const button=document.getElementById('tf-control-'+${bit});
      button.scrollIntoView({block:'center'});
      window.foundryGestureEnded=new Promise(resolve=>
        button.addEventListener(${JSON.stringify(end==='touchCancel'?'pointercancel':'pointerup')},()=>resolve(),{once:true}));
      const r=button.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
    })()`);
    await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await call('Input.dispatchTouchEvent',{type:end,touchPoints:[]});
    await evaluate('foundryGestureEnded.then(()=>drive(2))');
  }
  await call('Emulation.setTouchEmulationEnabled',{enabled:false});
  await evaluate(`(()=>{const c=document.getElementById('tf-canvas');
   c.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true,cancelable:true}));drive(13);
   c.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',bubbles:true,cancelable:true}));drive(30);
   document.getElementById('tf-pause').click();document.getElementById('tf-receipt').click();})()`);
  const receipt=await downloadJson('e8-foundry-practice.json');assert.equal(receipt.kind,'e8-foundry-practice');assert.ok(receipt.ticks>25);
  assert.deepEqual(receipt.inputs.slice(0,8).map(([,mask])=>mask),[1,0,8,0,32,0,4,0]);
  assert.deepEqual(receipt.project,project);
  await evaluate("document.getElementById('tf-stop').click();document.getElementById('tf-save').click()");
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('qsol.e8-pinball.table-foundry.v1')).bumpers[0].x"),110);
  await evaluate(`(()=>{const n=document.getElementById('tf-verify'),d=new DataTransfer();d.items.add(new File([${JSON.stringify(JSON.stringify(receipt))}],'practice.json',{type:'application/json'}));n.files=d.files;n.dispatchEvent(new Event('change'));})()`);
  for(let i=0;i<100;i++){if(await evaluate("document.getElementById('tf-status').textContent.startsWith('Practice verified')"))break;await new Promise(r=>setTimeout(r,10));}
  assert.ok(await evaluate("document.getElementById('tf-status').textContent.startsWith('Practice verified')"));
  assert.deepEqual(await evaluate('readCollection()'),before);
  assert.equal(await evaluate("JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('qsol.e8-pinball.scores')).sort().map(k=>[k,localStorage.getItem(k)]))"),rankings);
  await evaluate("document.getElementById('dialog-close').click();localStorage.removeItem('qsol.e8-pinball.table-foundry.v1')");
  return {projectDigest:receipt.projectDigest,ticks:receipt.ticks,digest:receipt.finalDigest,templates:templateIDs};
}

async function run(url,offline) {
  const {targetId}=await rpc('Target.createTarget',{url:'about:blank'});
  session=(await rpc('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  await rpc('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:temp});
  await call('Runtime.enable');await call('Page.enable');await call('Network.enable');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  const standaloneHttp=offline&&url.startsWith('http:');
  const network=offline=>call('Network.emulateNetworkConditions',{offline,latency:0,downloadThroughput:0,uploadThroughput:0});
  async function reload(){
    if(standaloneHttp)await network(false);
    await call('Page.reload');await ready();
    if(standaloneHttp)await network(true);
  }
  if(standaloneHttp)await call('Storage.clearDataForOrigin',{origin:new URL(url).origin,storageTypes:'all'});
  if(offline&&!standaloneHttp) await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await call('Page.addScriptToEvaluateOnNewDocument',{source:harness});
  requests.length=0;
  await call('Page.navigate',{url});await ready();
  if(standaloneHttp)await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  const err=()=>assert.deepEqual(errors,[]);
  assert.equal(await evaluate('audioProof().count'),0);
  assert.equal(await evaluate("document.getElementById('game-rules').value"),'beyond');
  assert.equal(await evaluate("document.getElementById('flipper-profile').value"),'arcade');
  assert.equal(await evaluate("document.getElementById('soundtrack').value"),'arcade');
  assert.equal(await evaluate("document.getElementById('effects-style').value"),'arcade');
  await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
  const readLayout=()=>evaluate(`(()=>{const r=playfield.getBoundingClientRect();return {width:r.width,height:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight}})()`);
  const large=await readLayout();
  assert(large.height>900 && large.bottom<=1080 && large.scrollHeight<=1080 && large.scrollWidth<=1920,'large desktop field '+JSON.stringify(large));
  for(const [width,height] of [[900,1300],[1024,650]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    const layout=await readLayout();
    assert(layout.left>=0 && layout.top>=0 && layout.right<=width && layout.bottom<=height && layout.scrollWidth<=width && layout.scrollHeight<=height,'desktop layout '+JSON.stringify(layout));
    assert(Math.abs(layout.width/layout.height-360/494)<.003,'distorted field '+JSON.stringify(layout));
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  // Keep the historical Precision route audition and archived control sequence.
  await evaluate("(()=>{for(const [id,value] of [['game-rules','classic'],['flipper-profile','precision'],['soundtrack','copper'],['effects-style','steel']]){const n=document.getElementById(id);n.value=value;n.dispatchEvent(new Event('change'));}})()");
  await evaluate('drive(2)');
  if(process.env.SCREENSHOT && !offline) {
    const png=await call('Page.captureScreenshot',{format:'png'});
    await writeFile(process.env.SCREENSHOT,Buffer.from(png.data,'base64'));
  }
  const bounds=await evaluate('(()=>{const r=playfield.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})()');
  assert(bounds[0]>=0 && bounds[1]>=0 && bounds[2]<=1440 && bounds[3]<=900,'desktop playfield bounds '+bounds);
  await evaluate('document.getElementById("machines").click()');
  assert.equal(await evaluate('document.querySelectorAll("#dialog-body li").length'),8);
  await evaluate('document.getElementById("dialog-close").click();document.activeElement.blur()');
  const collection=await exerciseMachines(offline);
  const theatre=await exerciseReplayTheatre();
  const tableFoundry=await exerciseTableFoundry();
  const lab=await exerciseLab(offline);
  const cabinetModule=offline?'e8/game/cabinet.js':'./game/cabinet.js';
  await evaluate(`import(${JSON.stringify(cabinetModule)}).then(m=>{window.readAudio=m.cabinetAudioStatus})`);
  assert.equal(await evaluate("document.querySelector('#soundtrack').options.length"),9);
  // A trusted first gameplay gesture starts and charges, then pausing cancels it.
  await key('Space','keyDown');await evaluate('drive(12)');
  assert.equal(await evaluate('document.body.dataset.mode'),'active');
  await key('KeyP','keyDown');await key('KeyP','keyUp');await key('Space','keyUp');
  assert.equal(await evaluate('document.body.dataset.mode'),'paused');
  await key('Space','keyDown');await key('Space','keyUp');
  await evaluate('drive(100)');
  await key('KeyP','keyDown');await key('KeyP','keyUp');await evaluate('drive(5)');
  assert.equal(await evaluate('document.body.dataset.phase'),'shooter');
  await key('Space','keyDown');await evaluate('drive(13)');await key('Space','keyUp');await evaluate('drive(1)');
  assert.equal(await evaluate('document.body.dataset.phase'),'playing');
  // Let the real audio device clock advance while simulation remains paused by the harness.
  await new Promise(r=>setTimeout(r,250));
  const liveAudio=await evaluate('audioProof()');
  assert.equal(liveAudio.state,'running');
  assert(liveAudio.rms>0,'No audio signal after launch');
  await evaluate('document.getElementById("music").click()');
  assert.equal(await evaluate('readAudio().musicSources'),0);
  assert.equal(await evaluate('readAudio().rolling'),1);
  await evaluate('document.getElementById("sound").click()');
  await new Promise(r=>setTimeout(r,300));
  assert.equal(await evaluate('audioProof().rms'),0);
  await key('ShiftLeft','keyDown');await key('ShiftRight','keyDown');await evaluate('drive(3);window.dispatchEvent(new Event("blur"))');
  assert.equal(await evaluate('document.body.dataset.mode'),'paused');
  await evaluate('window.dispatchEvent(new Event("focus"))');
  await key('ShiftLeft','keyUp');await key('ShiftRight','keyUp');
  await key('KeyP','keyDown');await key('KeyP','keyUp');
  await evaluate(`document.getElementById('sound').click();document.getElementById('music').click();
    const select=document.getElementById('soundtrack');select.value='adaptive';select.dispatchEvent(new Event('change'));`);
  const result=await evaluate(`(()=>{
    const seen=new Set();
    let frames=0;
    while(document.body.dataset.mode==='active' && frames<20000) {
      seen.add(document.getElementById('ball').textContent);
      if(document.body.dataset.phase==='shooter') {
        tapKey('Space',true);drive(13);tapKey('Space',false);drive(1);frames+=14;
      } else {drive(5);frames+=5;}
    }
    return {balls:[...seen], frames, mode:document.body.dataset.mode,
      score:Number(document.getElementById('score').textContent.replaceAll(',','')),summary:document.getElementById('dialog-title').textContent};
  })()`);
  assert.deepEqual(result.balls,['1','2','3']);
  assert.equal(result.mode,'ended');assert.equal(result.summary,'Game over');assert(result.score>0);
  await evaluate('document.querySelector("#dialog-body button").click()');
  const receipt=await downloadJson('e8-geometry-replay.json');
  const replayModule=offline?'e8/game/core/replay.js':'./game/core/replay.js';
  const replayScore=await evaluate(`(async()=>{const {playReplay}=await import(${JSON.stringify(replayModule)});return playReplay(${JSON.stringify(receipt)}).score})()`);
  assert.equal(replayScore,result.score);
  result.digest=receipt.finalDigest;
  assert.equal(receipt.gameVersion,'0.3.0');
  const closing=await evaluate('readAudio()');
  assert.equal(closing.track,'high');
  result.gameOverTrack=closing.track;

  await evaluate('document.getElementById("dialog-close").click();document.getElementById("start").click();drive(1)');
  assert.equal(await evaluate('document.body.dataset.phase'),'shooter');
  const reads=requests.filter(s=>!s.startsWith('data:'));
  for(const name of reads) assert(offline ? name === url : name.startsWith(hosted), 'Unexpected request '+name);
  await reload();
  assert.equal(await evaluate('Number(document.getElementById("best").textContent.replaceAll(",",""))'),result.score);
  // Import the accepted release fixture through the same file chooser an owner uses.
  await evaluate("document.getElementById('scores').click()");
  const {root:dom}=await call('DOM.getDocument');
  const {nodeId}=await call('DOM.querySelector',{nodeId:dom.nodeId,selector:'#dialog-body input[type=file]'});
  await call('DOM.setFileInputFiles',{nodeId,files:[new URL('../tests/fixtures/geometry-v010.json',import.meta.url).pathname]});
  const legacyResult=await evaluate(`new Promise((resolve,reject)=>{
    const status=document.querySelector('#dialog-body [role=status]');
    let attempts=0;
    const check=()=>status.textContent?resolve(status.textContent):++attempts>100?reject(Error('Receipt verification timed out')):setTimeout(check,20);
    check();
  })`);
  assert.match(legacyResult,/Verified.*15,625.*70310ac2/);
  await evaluate("document.getElementById('dialog-close').click()");
  await evaluate(`import(${JSON.stringify(cabinetModule)}).then(m=>{window.readAudio=m.cabinetAudioStatus})`);
  assert.equal(await evaluate("document.querySelector('#soundtrack').value"),'adaptive');
  // Reconstruct the recorded four-tick launch and right-flipper pulse through cabinet keys.
  await evaluate("document.activeElement.blur()");
  await key('Enter','keyDown');await key('Enter','keyUp');
  await evaluate(`(async()=>{
    for(let i=0;i<120 && readAudio().device!=='running';i++)await new Promise(nativeFrame);
    if(readAudio().device!=='running') throw Error('Route audition requires running device');
    window.timedDrive=async n=>{for(let i=0;i<n;i++){await new Promise(nativeFrame);drive(1);}};
    drive(1);tapKey('Space',true); await timedDrive(2); tapKey('Space',false); await timedDrive(183);
    tapKey('ShiftRight',true); await timedDrive(8);
  })()`);
  const layer=()=>evaluate('document.body.dataset.layer');
  assert.equal(await layer(),'ramp');
  await evaluate("(async()=>{await timedDrive(1);tapKey('ShiftRight',false);await timedDrive(9)})()");
  assert.equal(await layer(),'wire');
  assert.equal(await evaluate("document.getElementById('route-count').textContent"),'1 / 0');
  if(process.env.ROUTE_SCREENSHOT && !offline) {
    const png=await call('Page.captureScreenshot',{format:'png'});
    await writeFile(process.env.ROUTE_SCREENSHOT,Buffer.from(png.data,'base64'));
  }
  await evaluate('timedDrive(20)');
  assert.equal(await layer(),'field');
  assert.equal(await evaluate("document.getElementById('route-count').textContent"),'1 / 1');
  const routeScore=await evaluate("Number(document.getElementById('score').textContent)");
  assert.equal(routeScore,1825);
  const routeAudio=await evaluate('readAudio()');
  for(const id of ['ramp-entry','wire-entry','wire-exit']) assert(routeAudio.cueCounts[id]>0,'Missing route cue '+id+' '+JSON.stringify(routeAudio));
  await reload();
  const foundry=await exerciseFoundry({evaluate,call,downloadJson,temp,screenshot:!offline && process.env.FOUNDRY_SCREENSHOT});
  const duel=await exerciseDuel(offline);
  await reload();
  const multiball=await exerciseMultiball(offline);
  await reload();
  const cabinet=await exerciseCabinet(offline);
  await reload();
  assert.equal(await evaluate("document.body.dataset.cabinetView"),'deep','Cabinet preferences survive reload');
  assert.deepEqual(await evaluate("[playfield.width,playfield.height]"),[360,494]);
  await evaluate("document.getElementById('cabinet-options').click();document.getElementById('cabinet-preset-original').click();document.getElementById('dialog-close').click()");
  await reload();
  assert.equal(await evaluate("document.body.dataset.cabinetView"),'flat');
  assert.deepEqual(await evaluate("[playfield.width,playfield.height]"),[720,988]);
  if(!offline) {
    await call('Emulation.setDeviceMetricsOverride',{width:375,height:568,deviceScaleFactor:1,mobile:true});
    await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    for(const rules of ['classic','beyond','duel','multiball']){
      await evaluate(`(()=>{const n=document.getElementById('game-rules');n.value=${JSON.stringify(rules)};
        n.dispatchEvent(new Event('change'));window.scrollTo(0,0);drive(2);})()`);
      for(const state of ['attract','active']){
        if(state==='active')await evaluate("document.getElementById('start').click();drive(2)");
        const portrait=await evaluate(`(()=>({scrollY,
          boxes:[playfield,...document.querySelectorAll('[data-action]')].map(n=>{
            const r=n.getBoundingClientRect();return {id:n.id||n.dataset.action,left:r.left,top:r.top,right:r.right,bottom:r.bottom};
          })}))()`);
        assert.equal(portrait.scrollY,0,'Portrait controls require no scrolling');
        for(const b of portrait.boxes)assert(b.left>=0&&b.top>=0&&b.right<=375&&b.bottom<=568,
          rules+' '+state+' short portrait '+JSON.stringify(b));
      }
      await reload();
    }
    await evaluate("(()=>{const n=document.getElementById('game-rules');n.value='classic';n.dispatchEvent(new Event('change'));})()");
    await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await evaluate('drive(2)');
    const phone=await evaluate('(()=>{const r=playfield.getBoundingClientRect();const t=document.querySelector("[data-action=plunger]").getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,t.bottom,document.body.scrollWidth]})()');
    assert(phone[0]>=0 && phone[1]>=0 && phone[2]<=390 && phone[3]<=844 && phone[4]<=844 && phone[5]<=390, 'mobile table and controls '+phone);
    // CDP touch acknowledgement is not a DOM pointer-event delivery barrier.
    // Observe real browser events before advancing the synthetic frame clock.
    // Do not synthesize pointer events, force focus, or retry gameplay input.
    await evaluate(`import('./game/cabinet.js').then(m=>{
      window.readPortrait=m.cabinetMatchStatus;
      window.portraitEvents=[];
      for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture']){
        document.addEventListener(type,e=>{
          const control=e.target.closest?.('[data-action]');
          if(control)portraitEvents.push({type,action:control.dataset.action,id:e.pointerId,
            pointerType:e.pointerType,trusted:e.isTrusted});
        },true);
      }
    })`);
    const portraitState=()=>evaluate(`({
      state:readPortrait(),phase:document.body.dataset.phase,
      held:[...document.querySelectorAll('[data-action].held')].map(n=>n.dataset.action).sort(),
      events:portraitEvents.slice(),focus:document.hasFocus(),hidden:document.hidden,
      scroll:[scrollX,scrollY],viewport:[innerWidth,innerHeight],
      dialog:!!document.querySelector('dialog[open]')
    })`);
    async function waitPortrait(type,actions){
      for(let i=0;i<100;i++){
        const reading=await portraitState();
        const delivered=actions.every(action=>reading.events.some(e=>
          e.type===type&&e.action===action&&e.pointerType==='touch'&&e.trusted));
        if(reading.events.some(e=>e.type==='pointercancel'))throw Error('Portrait touch cancelled '+JSON.stringify(reading));
        if(delivered)return reading;
        await new Promise(resolve=>setTimeout(resolve,20));
      }
      throw Error('Portrait touch delivery timeout '+type+' '+actions.join(',')+' '+JSON.stringify(await portraitState()));
    }
    const box=await evaluate(`(()=>{
      const btn=document.querySelector('[data-action=plunger]'),b=btn.getBoundingClientRect();
      const x=b.left+b.width/2,y=b.top+b.height/2;
      return {x,y,hit:document.elementFromPoint(x,y)?.closest('[data-action]')?.dataset.action??null};
    })()`);
    assert.equal(box.hit,'plunger','Portrait plunger hit target '+JSON.stringify(box));
    await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x,y:box.y,id:1}]});
    const pressed=await waitPortrait('pointerdown',['plunger']);
    assert.equal(pressed.state.mode,'active','Touch did not start cabinet '+JSON.stringify(pressed));
    assert.deepEqual(pressed.held,['plunger'],'Plunger not held '+JSON.stringify(pressed));
    await evaluate('drive(15)');
    const charged=await portraitState();
    assert.ok(charged.state.players[0].chargeTicks>0,'Touch did not charge plunger '+JSON.stringify(charged));
    assert.equal(charged.phase,'shooter','Ball launched before release '+JSON.stringify(charged));
    await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const released=await waitPortrait('pointerup',['plunger']);
    assert.deepEqual(released.held,[],'Plunger remains held '+JSON.stringify(released));
    await evaluate('drive(1)');
    const launched=await portraitState();
    assert.equal(launched.phase,'playing','Touch release did not launch '+JSON.stringify(launched));
    await evaluate('portraitEvents.length=0');
    const fingers=await evaluate(`['left','right'].map((action,id)=>{
      const r=document.querySelector('[data-action="'+action+'"]').getBoundingClientRect();
      const x=r.left+r.width/2,y=r.top+r.height/2;
      return {id:id+1,x,y,hit:document.elementFromPoint(x,y)?.closest('[data-action]')?.dataset.action??null};
    })`);
    assert.deepEqual(fingers.map(f=>f.hit),['left','right'],'Portrait flipper hit targets '+JSON.stringify(fingers));
    await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:fingers.map(({id,x,y})=>({id,x,y}))});
    const flipped=await waitPortrait('pointerdown',['left','right']);
    assert.deepEqual(flipped.held,['left','right'],'Both touch flippers must be held '+JSON.stringify(flipped));
    await evaluate('drive(3)');
    assert.equal(await evaluate("document.querySelectorAll('[data-action].held').length"),2);
    await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const fingersReleased=await waitPortrait('pointerup',['left','right']);
    assert.deepEqual(fingersReleased.held,[],'Touch flippers remain held '+JSON.stringify(fingersReleased));
    assert.equal(await evaluate('matchMedia("(prefers-reduced-motion: reduce)").matches'),true);
    assert.equal(await evaluate("document.getElementById('pattern-position').value"),'Standby');
  }
  err();
  await rpc('Target.closeTarget',{targetId});
  return {...result,lab,foundry,duel,multiball,cabinet,collection,theatre,tableFoundry,routeAudio,routeScore,legacyResult,resourceCount:reads.length,sampleRate:liveAudio.sampleRate,liveRms:liveAudio.rms,mutedRms:0};
}

// Measure diagnostic draw submission on one production-state trace. Exclude prediction,
// model advancement and DOM controls from this number.
async function overlayBenchmark() {
  const {targetId}=await rpc('Target.createTarget',{url:hosted+'bench.html'});
  session=(await rpc('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  const result=await evaluate(`(async()=>{
    const {createExperiment,stepExperiment,predictExperiment}=await import('./game/lab-model.js');
    const {drawExperiment}=await import('./game/lab-draw.js');
    const exp=createExperiment('flipper');
    for(let i=0;i<12;i++)stepExperiment(exp);
    const prediction=predictExperiment(exp);
    const canvas=document.createElement('canvas');
    canvas.width=600;canvas.height=540;document.body.replaceChildren(canvas);
    const times=[];
    for(let i=0;i<165;i++){
      await new Promise(r=>requestAnimationFrame(r));
      const start=performance.now();drawExperiment(canvas,exp,prediction,[]);
      if(i>=15)times.push(performance.now()-start);
    }
    times.sort((a,b)=>a-b);
    return {frames:times.length,canvas:[canvas.width,canvas.height],drawMedianMs:times[75],drawP95Ms:times[142]};
  })()`);
  await rpc('Target.closeTarget',{targetId});
  return result;
}

async function copperBenchmark() {
  const {targetId}=await rpc('Target.createTarget',{url:hosted+'bench.html'});
  session=(await rpc('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  const result=await evaluate(`(async()=>{
    const {createCopperPanel}=await import('./game/copper-panel.js');
    const canvas=document.createElement('canvas');canvas.width=120;canvas.height=25;
    document.body.append(canvas);
    const panel=createCopperPanel(canvas), times=[];
    let row=0;
    const position=()=>({channels:[row%64,52,25,14],pattern:Math.floor(row/16)%4});
    for(let trial=0;trial<25;trial++){
      const start=performance.now();
      for(let i=0;i<100;i++){row++;panel.event('rail');panel.update(row*125,true,position);}
      if(trial>=5)times.push((performance.now()-start)/100);
    }
    times.sort((a,b)=>a-b);
    return {size:[120,25],draws:2000,batchMedianMs:times[10],batchP95Ms:times[18]};
  })()`);
  await rpc('Target.closeTarget',{targetId});
  return result;
}
async function liveBenchmark(durationMs=15000) {
  const {targetId}=await rpc('Target.createTarget',{url:'about:blank'});
  session=(await rpc('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:hosted});
  await evaluate(`new Promise(resolve=>{
    const wait=()=>document.body?.dataset.mode==='attract'?resolve():setTimeout(wait,20); wait();
  })`);
  await evaluate(`(()=>{const menu=document.getElementById('soundtrack');menu.value='adaptive';
    menu.dispatchEvent(new Event('change'));for(const id of ['sound','music']) {
      const b=document.getElementById(id);if(b.getAttribute('aria-pressed')==='false')b.click();
    }
    if(!document.getElementById('copper-enabled').checked)document.getElementById('copper-enabled').click();
  })()`);
  await key('Space','keyDown');
  await new Promise(resolve=>setTimeout(resolve,220));
  await key('Space','keyUp');
  const sample=await evaluate(`(async()=>{
    const intervals=[];let last=await new Promise(r=>requestAnimationFrame(r));
    const {cabinetAudioStatus}=await import('./game/cabinet.js');
    const tracks=new Set();
    const start=last;let chargeFrames=0,liveFrames=0,completedGames=0,previousScore=0;
    const send=(code,pressed)=>window.dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
    while(last-start<${durationMs}) {
      const now=await new Promise(r=>requestAnimationFrame(r));
      intervals.push(now-last);last=now;
      if(intervals.length%6===0) tracks.add(cabinetAudioStatus().track);
      if(document.body.dataset.mode==='ended'){
        completedGames++;previousScore+=Number(document.querySelector('#score').textContent);
        document.querySelector('#dialog-close').click();document.querySelector('#start').click();
      }
      if(document.body.dataset.phase==='shooter'){
        if(chargeFrames===0)send('Space',true);
        if(++chargeFrames>12){send('Space',false);chargeFrames=0;}
      } else {
        chargeFrames=0;liveFrames++;
        if(liveFrames%30===0)send('KeyA',true);
        if(liveFrames%30===5)send('KeyA',false);
        if(liveFrames%46===0)send('KeyD',true);
        if(liveFrames%46===5)send('KeyD',false);
      }
    }
    intervals.sort((a,b)=>a-b);
    const percentile=p=>intervals[Math.floor(p*intervals.length)];
    return {tracks:[...tracks],audio:cabinetAudioStatus(),reactiveLamps:document.getElementById('copper-enabled').checked,elapsedMs:last-start,frames:intervals.length,liveFrames,completedGames,previousScore,
      rafP50Ms:percentile(.5),rafP99Ms:percentile(.99),meanFps:intervals.length*1000/(last-start),
      rafP95Ms:percentile(.95),maxIntervalMs:intervals.at(-1),
      finalPhase:document.body.dataset.phase,score:Number(document.querySelector('#score').textContent)};
  })()`);
  assert(sample.score+sample.previousScore>0 && sample.liveFrames>0);
  assert(sample.audio.maxVoices>0 && sample.audio.maxVoices<=24 && sample.audio.maxMusicSources<=2);
  if(durationMs===120000) assert(sample.tracks.filter(Boolean).length>=2,'Expected adaptive progression during sustained game');
  await rpc('Target.closeTarget',{targetId});
  return sample;
}
async function benchmark() {
  const {targetId}=await rpc('Target.createTarget',{url:hosted+'bench.html'});
  session=(await rpc('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  return await evaluate(`(async()=>{
    const {createRenderer}=await import('./game/render.js');
    const {TABLE,createGame,stepGame}=await import('./game/core/game.js');
    const canvas=document.createElement('canvas');
    canvas.width=720;canvas.height=988;canvas.style.width='480px';canvas.style.height='659px';
    document.body.replaceChildren(canvas);
    const draw=createRenderer(canvas,TABLE);
    const s=createGame(9);for(let i=0;i<25;i++)stepGame(s,4);stepGame(s,0);
    const states=[];
    for(let i=0;i<165;i++){
      stepGame(s,Math.floor(i/12)%4);stepGame(s,Math.floor(i/12)%4);states.push(structuredClone(s));
    }
    const native=requestAnimationFrame.bind(window);window.requestAnimationFrame=()=>0;
    let frame=t=>new Promise(r=>native(r));await frame();
    const times=[],cadence=[];let prior=0;
    for(let i=0;i<165;i++) {
      const now=await frame();
      const start=performance.now();draw.draw(states[i],{now,attract:false,reducedMotion:false});
      if(i>=15){times.push(performance.now()-start);cadence.push(now-prior);} prior=now;
    }
    const pct=(v,p)=>v.sort((a,b)=>a-b)[Math.floor(p*v.length)];
    return {frames:times.length,bitmap:[canvas.width,canvas.height],drawMedianMs:pct(times,.5),
      drawP95Ms:pct(times,.95),rafP95Ms:pct(cadence,.95), meanFps:1000*cadence.length/cadence.reduce((a,b)=>a+b)};
  })()`);
}
async function runMatrix(browser,mode) {
  const {replayMatrix}=await import('./audio-replay-browser.mjs');
  async function open(prelude,reduced) {
    const {targetId}=await rpc('Target.createTarget',{url:'about:blank'});
    session=(await rpc('Target.attachToTarget',{targetId,flatten:true})).sessionId;
    await rpc('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:temp});
    await call('Page.enable');await call('Runtime.enable');
    await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]});
    await call('Page.addScriptToEvaluateOnNewDocument',{source:harness+'\n'+prelude});
    await call('Page.navigate',{url:hosted});await ready();
    return targetId;
  }
  const result=await replayMatrix({open,close:targetId=>rpc('Target.closeTarget',{targetId}),evaluate,call,downloadJson});
  await writeFile(process.env.E8_REPLAY_MATRIX,JSON.stringify({browser,mode,...result},null,2)+'\n');
  console.log('Replay matrix',result.cases.length,'configurations',result.liveReference.finalDigest,result.accepted.finalDigest);
}
try {
  const browser=(await rpc('Browser.getVersion')).product, mode=process.env.HEADED?'headed':'headless';
  console.log('Browser',browser,mode);
  const gpu=(await rpc('SystemInfo.getInfo')).gpu;
  console.log('Graphics',gpu.auxAttributes?.glRenderer,gpu.featureStatus?.gpu_compositing);
  const hardware={cpu:os.cpus()[0].model,os:os.version(),kernel:os.release(),node:process.version,
    viewport:[1440,900],scale:1,devices:gpu.devices};
  if (process.env.E8_REPLAY_MATRIX) await runMatrix(browser,mode);
  else {
    const web=await run(hosted,false);
    console.log('Hosted',web);
    const standalone=join(temp,'cabinet.html');
    await copyFile(new URL('dist/e8-pinball.html',root),standalone);
    const standaloneUrl=process.env.E8_STANDALONE_HTTP?hosted+'standalone.html':pathToFileURL(standalone).href;
    const file=await run(standaloneUrl,true);
    console.log(process.env.E8_STANDALONE_HTTP?'Disconnected standalone over HTTP':'Offline file',file);
    assert.equal(web.digest,file.digest);
    assert.deepEqual(web.duel.receipt,file.duel.receipt,'Exact hosted/offline duel receipt, including every input');
    assert.deepEqual(web.duel.turns,file.duel.turns,'Hosted/offline duel turn order');
    assert.deepEqual(web.multiball,file.multiball,'Exact hosted/offline multiball witness readings');
    assert.deepEqual(web.collection,file.collection,'Hosted/offline table selection');
    assert.deepEqual(web.theatre,file.theatre,'Hosted/offline verified theatre and championship');
    assert.deepEqual(web.tableFoundry,file.tableFoundry,'Hosted/offline custom practice');
    assert.deepEqual(web.cabinet,file.cabinet,'Hosted/offline cabinet service contracts (synthetic callback cadence, not physical timing)');
    const render=await benchmark();
    console.log('Rendering',render);
    const overlay=await overlayBenchmark();
    console.log('Diagnostic overlay',overlay);
    const copper=await copperBenchmark();
    const liveGame=await liveBenchmark();
    console.log('Live cabinet',liveGame);
    const sustained=process.env.E8_LONG_RUN ? await liveBenchmark(120000) : undefined;
    if(sustained) console.log('Sustained cabinet',sustained);
    if(process.env.E8_EVIDENCE) await writeFile(process.env.E8_EVIDENCE,JSON.stringify({browser,mode,standaloneTransport:process.env.E8_STANDALONE_HTTP?'http':'file',hardware,renderer:gpu.auxAttributes?.glRenderer,compositing:gpu.featureStatus?.gpu_compositing,hosted:web,offline:file,render,overlay,copper,liveGame,sustained},null,2)+'\n');
  }
  assert.deepEqual(errors,[]);
} finally {
  chrome.kill();
  server.closeAllConnections();server.close();
  if(chrome.exitCode===null && chrome.signalCode===null) await new Promise(r=>chrome.once('exit',r));
  await rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:100});
}
