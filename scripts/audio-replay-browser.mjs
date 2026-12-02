// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const scenarios=[
  {id:'silence',music:false,effects:false},
  {id:'mechanics',music:false},
  {id:'classic',track:'classic'},
  {id:'expanded',track:'steel'},
  {id:'arcade-silence',profile:'arcade',music:false,effects:false},
  {id:'arcade',profile:'arcade',track:'arcade',effectsStyle:'arcade'},
  {id:'arcade-pause-foundry',profile:'arcade',track:'arcade',effectsStyle:'arcade',foundry:true,repeat:12},
  {id:'adaptive',track:'adaptive'},
  {id:'copper',copper:true},
  {id:'device-failure',fail:true},
  {id:'pause-resume',copper:true,reduced:true,repeat:12},
  {id:'foundry-before-play',foundry:true}
];
function configure(settings,fail){
  localStorage.clear();
  localStorage.setItem('qsol.e8-pinball.listening.v1',JSON.stringify(settings));
  localStorage.setItem('qsol.e8-pinball.flippers.v1',settings.profile);
  localStorage.setItem('qsol.e8-pinball.rules.v1','classic');
  window.matrixDeviceFailures=0;window.matrixStarts=0;window.matrixLampDraws=0;
  if(fail)window.AudioContext=class {
    constructor(){window.matrixDeviceFailures++;throw Error('Qualification device unavailable');}
  };
  const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){window.matrixStarts++;return start.apply(this,args);};
  const put=CanvasRenderingContext2D.prototype.putImageData;
  CanvasRenderingContext2D.prototype.putImageData=function(...args){
    if(this.canvas.id==='copper-display')window.matrixLampDraws++;
    return put.apply(this,args);
  };
}
async function acceptedGame(receipt,settings,repeated) {
  const {createRecorder,validateReplay}=await import('./game/core/replay.js');
  const {createAudio}=await import('./game/audio.js');
  const {createCopperPanel}=await import('./game/copper-panel.js');
  const {verifyRecording}=await import('./game/verify-recording.js');
  const validated=validateReplay(receipt);
  const profile=validated.gameVersion==='0.3.1'?'arcade':'precision';
  const current=createRecorder(receipt.seed,profile),audio=createAudio();
  audio.setMusic(settings.music);audio.setEffects(settings.effects);audio.setSoundtrack(settings.track);audio.setEffectsStyle(settings.effectsStyle);
  let inputIndex=0,mask=0;
  const cnv=document.createElement('canvas');cnv.width=120;cnv.height=25;
  const lamps=createCopperPanel(cnv);
  try{
    await audio.prepare();audio.activate();
    for(let i=0;i<50 && contexts.at(-1)?.state==='suspended';i++)await new Promise(r=>setTimeout(r,10));
    for(let tick=0;tick<receipt.ticks;tick++) {
      if(inputIndex<receipt.inputs.length && tick===receipt.inputs[inputIndex][0])mask=receipt.inputs[inputIndex++][1];
      if(repeated && tick%113===0){audio.suspend();audio.activate();}
      current.step(mask);audio.update(current.state,{highScore:current.state.phase==='over'});
      if(settings.copper && !matchMedia('(prefers-reduced-motion: reduce)').matches){
        for(const e of current.state.events)lamps.event(e.type);
        if(tick%2===0)lamps.update(tick*1000/120,true,audio.transport);
      }
    }
    const recorded=current.finish();
    return {receipt:recorded,verified:verifyRecording(recorded),legacy:verifyRecording(receipt)};
  } finally {audio.dispose();}
}
function playCabinet(repeat,profile) {
  const get=id=>document.getElementById(id);
  const balls=new Set();let frames=0,transitions=0,held=0,liveFrames=0;
  function flip(mask) {
    for(const [bit,code] of [[1,'ShiftLeft'],[2,'ShiftRight']]) {
      if((mask&bit)!==(held&bit))tapKey(code,Boolean(mask&bit));
    }
    held=mask;
  }
  const initialLamps=window.matrixLampDraws;
  drive(1);
  while(document.body.dataset.mode==='active' && frames<18000) {
    balls.add(get('ball').textContent);
    if(document.body.dataset.phase==='shooter'){
      flip(0);liveFrames=0;
      tapKey('Space',true);drive(10);tapKey('Space',false);drive(1);frames+=11;
    } else if(!transitions){
      // Every receipt includes the cabinet's intentional cancellation bit at
      // one identical boundary. Extra paused time samples no gameplay inputs.
      for(let i=0;i<repeat;i++){
        get('pause').click();if(document.body.dataset.mode!=='paused')throw Error('Pause failed');
        drive(3);get('start').click();if(document.body.dataset.mode!=='active')throw Error('Resume failed');
        transitions++;
      }
      drive(1);
    } else {
      if(profile==='arcade')flip(liveFrames<600?Math.floor(liveFrames/15)%4:0);
      drive(5);frames+=5;liveFrames+=5;
    }
  }
  flip(0);
  if(document.body.dataset.mode!=='ended')throw Error('Cabinet did not finish all three balls');
  document.querySelector('#dialog-body button').click();
  return {balls:[...balls],transitions,deviceFailures:window.matrixDeviceFailures,starts:window.matrixStarts,
    lampDraws:window.matrixLampDraws-initialLamps,score:Number(get('score').textContent),summary:get('dialog-title').textContent,
    reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
}

export async function replayMatrix({open,close,evaluate,call,downloadJson}){
  const accepted=JSON.parse(await readFile(new URL('../tests/fixtures/geometry-v020.json',import.meta.url),'utf8'));
  const cases=[];
  const references=Object.create(null);
  async function trustedClick(id) {
    const button=await evaluate('(()=>{const n=document.getElementById('+JSON.stringify(id)+');n.scrollIntoView({block:"center"});'+
      'const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
    await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...button});
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...button});
  }
  for(const scenario of scenarios){
    const settings={music:scenario.music??true,effects:scenario.effects??true,track:scenario.track??'copper',copper:scenario.copper??false,volume:.5,effectsStyle:scenario.effectsStyle??'steel',profile:scenario.profile??'precision'};
    const target=await open('('+configure.toString()+')('+JSON.stringify(settings)+','+Boolean(scenario.fail)+')',Boolean(scenario.reduced));
    try{
      const controls=await evaluate(`(()=>{const byId=id=>document.getElementById(id);return {
        effects:byId('sound').getAttribute('aria-pressed')==='true',music:byId('music').getAttribute('aria-pressed')==='true',
        copper:byId('copper-enabled').checked,track:byId('soundtrack').value,volume:Number(byId('volume').value),effectsStyle:byId('effects-style').value,profile:byId('flipper-profile').value};})()`);
      assert.deepEqual(controls,settings,scenario.id);
      let foundry;
      if(scenario.foundry){
        await trustedClick('foundry');await trustedClick('foundry-play');
        for(let i=0;i<50 && !(await evaluate('window.matrixStarts>0'));i++)await new Promise(r=>setTimeout(r,20));
        assert(await evaluate('window.matrixStarts>0'),'Foundry audition never started');
        await evaluate("document.getElementById('dialog-close').click()");
        for(let i=0;i<50 && !(await evaluate('contexts.at(-1).state==="closed"'));i++)await new Promise(r=>setTimeout(r,10));
        foundry=await evaluate('contexts.at(-1).state');
        assert.equal(foundry,'closed');
      }
      await trustedClick('start');
      if(settings.music || settings.effects){
        if(!scenario.fail){
          for(let i=0;i<50 && !(await evaluate('contexts.at(-1)?.state==="running"'));i++)await new Promise(r=>setTimeout(r,10));
          assert.equal(await evaluate('contexts.at(-1)?.state'),'running',scenario.id);
        }
      }
      const live=await evaluate('('+playCabinet.toString()+')('+(scenario.repeat??1)+','+JSON.stringify(settings.profile)+')');
      const receipt=await downloadJson('e8-geometry-replay.json');
      assert.deepEqual(live.balls,['1','2','3']);assert.equal(live.summary,'Game over');
      assert.equal(receipt.finalScore,live.score);
      const arcade=settings.profile==='arcade';
      assert.equal(receipt.tableRevision,arcade?4:3,scenario.id+' table revision');
      assert.equal(receipt.gameVersion,arcade?'0.3.1':'0.3.0',scenario.id+' producer');
      if(arcade)assert(receipt.inputs.some(([,mask])=>mask&3),'Arcade matrix must exercise flipper input');
      const reference=references[settings.profile]??=receipt;
      assert.deepEqual(receipt,reference,scenario.id+' same-profile live input and full receipt');
      const verified=await evaluate("(async()=>{const {verifyRecording}=await import('./game/verify-recording.js');return verifyRecording("+JSON.stringify(receipt)+");})()");
      assert.equal(verified.phase,'over');assert.equal(verified.digest,reference.finalDigest);
      assert.equal(live.reduced,Boolean(scenario.reduced));assert.equal(live.lampDraws>0,settings.copper && !live.reduced);
      assert.equal(live.starts>0,!scenario.fail && (settings.music || settings.effects));
      assert.equal(live.deviceFailures>0,Boolean(scenario.fail));
      // Historical Precision fixture remains a separate compatibility check.
      // The Arcade run is independently reconstructed with its downloaded
      // revision-4 input stream, not with a revision-3 historical fixture.
      const replayInput=arcade?receipt:accepted;
      const fixture=await evaluate('('+acceptedGame.toString()+')('+JSON.stringify(replayInput)+','+JSON.stringify(settings)+','+Boolean(scenario.repeat)+')');
      assert.deepEqual(fixture.receipt,arcade?receipt:{...accepted,gameVersion:'0.3.0'},scenario.id+' reconstructed inputs');
      assert.equal(fixture.verified.phase,'over');assert.equal(fixture.legacy.phase,'over');
      cases.push({id:scenario.id,settings,...live,foundryContextAfterClose:foundry,liveDigest:verified.digest,
        acceptedDigest:fixture.verified.digest,acceptedInputChanges:fixture.receipt.inputs.length});
    } finally {await close(target);}
  }
  return {accepted,liveReference:references.precision,arcadeReference:references.arcade,cases};
}
