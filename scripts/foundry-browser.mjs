// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {readFile,writeFile,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

export async function exerciseFoundry({call,evaluate,downloadJson,temp,screenshot}) {
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const click=id=>evaluate('document.getElementById('+JSON.stringify(id)+').click()');
  const change=(id,value)=>evaluate('(()=>{const n=document.getElementById('+JSON.stringify(id)+');n.value='+
    JSON.stringify(String(value))+';n.dispatchEvent(new Event("change",{bubbles:true}));})()');
  const status=()=>evaluate('document.getElementById("foundry-status").textContent');
  async function until(prefix) {
    for(let i=0;i<120;i++){
      const s=await status();
      if(s.startsWith(prefix))return s;
      if(s.startsWith('Cannot complete'))throw Error(s);
      await wait(20);
    }
    throw Error('Foundry timed out waiting for '+prefix+' · '+await status());
  }
  async function load(doc) {
    const path=join(temp,'foundry-verify.json');
    await writeFile(path,JSON.stringify(doc));
    const {root}=await call('DOM.getDocument');
    const {nodeId}=await call('DOM.querySelector',{nodeId:root.nodeId,selector:'#foundry-import'});
    await call('DOM.setFileInputFiles',{nodeId,files:[path]});
    return until(doc.kind==='receipt'?'Verified':'Imported');
  }
  const usedHeap=async()=>{await call('HeapProfiler.collectGarbage');return (await call('Runtime.getHeapUsage')).usedSize;};
  const heapBefore=await usedHeap();
  const before=await evaluate('document.getElementById("score").textContent');
  await click('foundry');
  await change('foundry-attack',2);await click('foundry-loop');
  const btn=await evaluate('(()=>{const b=document.getElementById("foundry-play");b.scrollIntoView({block:"center"});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...btn});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...btn});
  await until('Playing');
  let rms=0;
  for(let i=0;i<20 && !rms;i++){await wait(20);rms=await evaluate('drive(1);audioProof().rms');}
  assert(rms>0,'Foundry analyser remained silent');
  const rate=await evaluate('contexts.at(-1).sampleRate');
  await click('foundry-stop');await wait(110);
  assert.equal(await evaluate('audioProof().rms'),0,'Foundry stop left a signal');
  await change('foundry-mode','tracker');
  await change('foundry-note',72);await click('foundry-write');await until('Cell written');
  await click('foundry-duplicate');
  await change('foundry-order','0 1 0');
  await until('Order updated');
  await click('foundry-export');const project=await downloadJson('e8-composition.json');
  assert.deepEqual(project.data.track.order,[0,1,0]);
  assert.equal(project.data.track.patterns.at(-1).rows[0][1].note,72);
  await click('foundry-reset');await load(project);
  await change('foundry-pattern',project.data.track.patterns.length-1);
  assert.equal(await evaluate('document.getElementById("foundry-note").value'),'72');
  await change('foundry-mode','mechanical');await change('foundry-mechanism','wire-entry');
  await change('foundry-strength',.5);await click('foundry-play');await until('Playing');
  await change('foundry-mode','roots');await change('foundry-root',120);
  const renderStart=performance.now();await click('foundry-play');await until('Playing');
  const renderRoundTripMs=performance.now()-renderStart;
  await click('foundry-receipt');
  const receipt=await downloadJson('e8-audio-receipt.json');
  assert.equal(receipt.data.configuration.config.root,120);
  await click('foundry-wav');
  const path=join(temp,'e8-foundry.wav');
  let wav;
  for(let i=0;i<120&&!wav;i++){
    try{wav=await readFile(path);}catch(err){if(err.code!=='ENOENT')throw err;await wait(20);}
  }
  assert(wav,'Missing Foundry WAV');await unlink(path);
  assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.readUInt32LE(24),48000);
  assert.equal(wav.length,44+receipt.data.frames*4);
  assert.equal(createHash('sha256').update(wav.subarray(44)).digest('hex'),receipt.data.pcmSHA256);
  const verified=await load(receipt);
  assert(verified.includes(receipt.data.pcmSHA256));
  // Exercise status, scope and channel displays through actual device time while
  // the harness explicitly advances cabinet animation callbacks.
  const times=[];
  for(let i=0;i<24;i++){
    await wait(16);
    times.push(await evaluate('(()=>{const t=performance.now();drive(1);return performance.now()-t;})()'));
  }
  const editAndRender=await evaluate(`(()=>{
    const timings=[];
    const change=(id,value)=>{const n=document.getElementById(id);n.value=value;n.dispatchEvent(new Event('change'));};
    change('foundry-mode','tracker');
    for(let i=0;i<12;i++){
      const begin=performance.now();
      change('foundry-note',String(55+i));
      document.getElementById('foundry-write').click();
      document.getElementById('foundry-play').click();
      drive(1);
      if(!document.querySelector('.sf-metrics').textContent.includes('frames'))throw Error('Missing measured PCM');
      timings.push(performance.now()-begin);
    }
    return timings.sort((a,b)=>a-b);
  })()`);
  if (screenshot) {
    await evaluate("document.getElementById('overlay').scrollTop=0");
    const capture=await call('Page.captureScreenshot',{format:'png'});
    await writeFile(screenshot,Buffer.from(capture.data,'base64'));
  }
  await click('dialog-close');
  for(let i=0;i<50 && await evaluate('contexts.at(-1).state!=="closed"');i++)await wait(10);
  assert.equal(await evaluate('contexts.at(-1).state'),'closed');
  assert.equal(await evaluate('document.getElementById("score").textContent'),before);
  times.sort((a,b)=>a-b);
  return {workbenches:4,editedMidi:72,nativeAnalyserRms:rms,mutedRms:0,sampleRate:rate,
    rootIndex:120,rootFrames:receipt.data.frames,pcmSHA256:receipt.data.pcmSHA256,wavBytes:wav.length,
    rootRenderControlRoundTripMs:renderRoundTripMs,activeDisplayFrameP95Ms:times[22],displaySamples:times.length,
    editAndRenderTrials:editAndRender.length,editAndRenderMedianMs:editAndRender[6],editAndRenderMaxMs:editAndRender.at(-1),
    heapBefore,heapAfterClose:await usedHeap(),closed:true};
}
