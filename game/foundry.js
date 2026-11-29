// SPDX-License-Identifier: Apache-2.0
import {CHIP_AUDIO_RATE,PAULA_CLOCK} from '../vendor/vanillajs/modules/chip-audio/index.js';
import {ROOTS} from './core/e8.js';
import {TRACKS,INSTRUMENTS,renderInstrument,auditionInstrument,notePeriod,envelopeStage,validateTrack,validateInstrument} from './tracker.js';
import {MECHANISMS,MATERIALS,mechanicalPreset,validateMechanical} from './steel.js';
import {MAX_DOCUMENT_BYTES,renderSource,measurePCM,wavBytes,createAudioReceipt,verifyAudioReceipt,
  readAudioDocument,writeAudioDocument} from './foundry-format.js';

const clone = value=>structuredClone(value);
const fx = ['none','cut','retrigger','arpeggio'];
const modes=[['instrument','Instrument bench'],['tracker','Tracker workstation'],['mechanical','Mechanical bench'],['roots','E8 root study']];
const pitches=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const pitch=n=>pitches[n%12]+(Math.floor(n/12)-1);
const hex=n=>n.toString(16).toUpperCase().padStart(2,'0');
function el(tag,text) {
  const node=document.createElement(tag);
  if (text !== undefined) node.textContent=text;
  return node;
}
function options(select,entries,value) {
  select.replaceChildren();
  for(const entry of entries) {
    const [id,name]=Array.isArray(entry)?entry:[entry,entry];
    select.add(new Option(String(name),String(id)));
  }
  select.value=String(value);
}
function field(parent,label,tag,id) {
  const wrap=el('label',label),node=el(tag);
  node.id='foundry-'+id;wrap.append(node);parent.append(wrap);
  return node;
}
function select(parent,label,id,entries,value,change) {
  const node=field(parent,label,'select',id);
  options(node,entries,value);
  node.onchange=()=>change(node.value);
  return node;
}
function number(parent,label,id,value,min,max,step,change) {
  const node=field(parent,label,'input',id);
  Object.assign(node,{type:'number',value,min,max,step});
  node.onchange=()=>{
    if(!node.checkValidity() || !Number.isFinite(node.valueAsNumber)) {node.reportValidity();return;}
    change(node.valueAsNumber);
  };
  return node;
}
function group(parent,cls) {
  const div=el('div');div.className='sf-'+cls;parent.append(div);return div;
}
function action(parent,title,id,fn) {
  const b=el('button',title);b.type='button';b.id='foundry-'+id;b.onclick=fn;parent.append(b);return b;
}
function download(filename,data,mime) {
  const url=URL.createObjectURL(new Blob([data],{type:mime})),a=el('a');
  a.href=url;a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function trace(canvas,values,stride=1,divisor=128) {
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height,mid=h/2;
  g.fillStyle='#102020';g.fillRect(0,0,w,h);g.strokeStyle='#2a4340';
  g.beginPath();
  for(let x=0;x<=w;x+=w/16){g.moveTo(x,0);g.lineTo(x,h);}
  for(let y=0;y<=h;y+=h/4){g.moveTo(0,y);g.lineTo(w,y);}
  g.stroke(); if(!values?.length)return;
  // A bucket covers every frame within the pixel. Show stereo extrema together.
  g.strokeStyle='#e6b97d';g.beginPath();
  const frames=values.length/stride;
  if(frames<=w) {
    for(let i=0;i<frames;i++) {
      const x=(i/(frames-1 || 1))*w,y=mid-values[i*stride]/divisor*(mid-2);
      if(i)g.lineTo(x,y);else g.moveTo(x,y);
    }
  } else for(let x=0;x<w;x++) {
    const first=Math.floor(x*frames/w)*stride,last=Math.floor((x+1)*frames/w)*stride;
    let low=Infinity,high=-Infinity;
    for(let i=first;i<last;i++){low=Math.min(low,values[i]);high=Math.max(high,values[i]);}
    g.moveTo(x,mid-high/divisor*(mid-2));g.lineTo(x,mid-low/divisor*(mid-2)+1);
  }
  g.stroke();
}

export function createFoundry(container,{AudioContext:Context=globalThis.AudioContext || globalThis.webkitAudioContext}={}) {
  let mode='instrument',bank=clone(INSTRUMENTS),track=clone(TRACKS[0]),instrumentId=bank[0].id;
  let pattern=0,row=0,lane=1,note=60,volume=40,pan=1,part='pattern',loop=false;
  let preset=mechanicalPreset('rail'),rootIndex=0,tonic=60,rootTempo=125;
  let active=false,epoch=0,importEpoch=0,context,voice,frameId,started=0,rendered,auditionBuffer;
  let panel,body,status,scope,caption,metrics,activity,probe,transport,saveKind,modeMenu;
  const inst=()=>bank.find(x=>x.id===instrumentId);
  const instruments=()=>bank.map(x=>[x.id,x.name]);
  const tell=message=>{status.textContent=message;};
  function guarded(fn) {
    return async (...args)=>{
      try {await fn(...args);}catch(e){if(active)tell('Cannot complete · '+e.message);}
    };
  }
  function stop() {
    epoch++;cancelAnimationFrame(frameId);frameId=undefined;
    if(voice) {
      voice.onended=null;voice.disconnect();try{voice.stop();}catch{}voice=null;
    }
    if(active && status) tell('Stopped');
  }
  function dirty() {
    stop();importEpoch++;rendered=undefined;auditionBuffer=undefined;
    metrics.textContent='';activity.textContent='';probe.disabled=true;
    trace(scope,mode==='instrument'?renderInstrument(inst()):null);
    caption.textContent=mode==='instrument'?'Signed eight-bit source':'Canonical stereo output';
  }
  function source() {
    if(mode==='instrument')return {kind:'instrument',instrument:inst(),note,volume,channel:pan};
    if(mode==='tracker')return {kind:'composition',track,bank,pattern:part==='pattern'?pattern:null};
    if(mode==='mechanical')return {kind:'mechanical',preset};
    return {kind:'sonification',config:{root:rootIndex,tonic,tempo:rootTempo,instrument:inst()}};
  }
  function inspect(frame) {
    if(!rendered)return;
    const n=Math.min(rendered.pcm.length/2-1,Math.max(0,frame));
    probe.value=String(n);
    const lanes=['—','—','—','—'];
    let voices=0;
    for(const e of rendered.events) {
      if(n<e.start || n>=e.start+e.duration)continue;
      const env=envelopeStage(e,n-e.start,e.gate);
      const sourceFrame=Math.floor((n-e.start)*PAULA_CLOCK.pal/(e.period*CHIP_AUDIO_RATE));
      if(env.level>0 && e.volume>0 && (e.loop || sourceFrame<e.sampleLength)){
        lanes[e.channel]=env.stage;voices++;
      }
    }
    activity.textContent=mode==='mechanical'?'Frame '+n+' · 1 mechanical voice allocation':
      'Frame '+n+' · '+voices+' active · '+lanes.map((name,i)=>i+' '+name).join('  /  ');
  }
  function render() {
    if(rendered)return rendered;
    rendered=renderSource(source());
    const {pcm}=rendered,frames=pcm.length/2,m=measurePCM(pcm);
    trace(scope,pcm,2,32768);
    caption.textContent='Canonical stereo output';
    metrics.textContent=frames.toLocaleString('en-US')+' frames · '+(frames/CHIP_AUDIO_RATE).toFixed(3)+' s · 48 kHz · Peak '+
      m.peak.toFixed(4)+' · RMS '+m.rms.toFixed(4)+' · DC '+m.dc.toFixed(5)+' · Full scale '+m.clipping;
    probe.max=String(frames-1);probe.disabled=false;inspect(0);
    return rendered;
  }
  async function play() {
    stop();
    if(!Context)throw Error('Audio device unavailable');
    const generation=epoch;
    context??=new Context();
    if(context.state==='suspended')await context.resume();
    if(!active || generation!==epoch)return;
    if(context.state!=='running')throw Error('Audio device suspended');
    const {pcm}=render(),length=pcm.length/2;
    if(!auditionBuffer) {
      auditionBuffer=context.createBuffer(2,length,CHIP_AUDIO_RATE);
      for(let side=0;side<2;side++) {
        const dest=auditionBuffer.getChannelData(side);
        for(let i=0;i<length;i++)dest[i]=pcm[i*2+side]/32768*.65;
      }
    }
    voice=context.createBufferSource();voice.buffer=auditionBuffer;voice.loop=loop;
    voice.connect(context.destination);
    voice.onended=()=>{if(generation===epoch){stop();inspect(length-1);tell('Audition complete');}};
    started=context.currentTime;voice.start();tell(loop?'Playing · Loop':'Playing');
    let last=-Infinity;
    function advance() {
      if(!voice || generation!==epoch)return;
      if(context.state!=='running'){stop();return;}
      const time=context.currentTime;
      if(time-last>=.08) {
        const sample=Math.floor((time-started)*CHIP_AUDIO_RATE);
        inspect(loop?sample%length:sample);last=time;
      }
      frameId=requestAnimationFrame(advance);
    }
    advance();
  }
  function instrumentEditor() {
    const params=group(body,'fields');
    select(params,'Instrument','instrument',instruments(),instrumentId,id=>{instrumentId=id;display();});
    number(params,'MIDI note','note',note,30,84,1,value=>{note=value;display();});
    number(params,'Voice volume / 64','volume',volume,0,64,1,value=>{volume=value;dirty();});
    select(params,'Stereo channel','pan',[[0,'0 · Left'],[1,'1 · Right'],[2,'2 · Right'],[3,'3 · Left']],pan,
      value=>{pan=Number(value);dirty();});
    const def=inst();
    const seq=group(body,'fields');
    for(const name of ['attack','decay','sustain','release','seed']) {
      const title=name[0].toUpperCase()+name.slice(1);
      number(seq,name==='seed'?'Noise seed':title+(name==='sustain'?' level':' rate'),name,def[name],0,name==='seed'?4294967295:15,1,
        value=>{def[name]=value;display();});
    }
    const score=auditionInstrument(def,note,volume,pan).eventSummary()[0];
    const sample=renderInstrument(def),period=notePeriod(note);
    const detail=el('p',sample.length+' sample bytes · '+pitch(note)+' · PAL period '+period+
      ' · '+(PAULA_CLOCK.pal/(period*32)).toFixed(2)+' Hz reference · '+(score.loop?'Sample loop on':'One-shot sample'));
    body.append(detail);
    const plots=group(body,'plots'),envelope=el('figure'),canvas=el('canvas');
    canvas.width=320;canvas.height=72;
    const levels=Array.from({length:320},(_,i)=>envelopeStage(def,Math.floor(i*(score.duration-1)/319),score.gate).level);
    trace(canvas,levels,1,255);
    envelope.append(canvas,el('figcaption','Linear ADSR · gate at '+score.gate+' frames'));plots.append(envelope);
    const wave=el('figure'),wavetable=el('canvas');wavetable.width=320;wavetable.height=72;
    const repeated=score.loop?new Int8Array(sample.length*2):sample;
    if(score.loop){repeated.set(sample);repeated.set(sample,sample.length);}
    trace(wavetable,repeated);
    wave.append(wavetable,el('figcaption',score.loop?'Two sample loops · seam Δ '+(sample[0]-sample.at(-1)):'One-shot source sample'));plots.prepend(wave);
  }
  function trackerEditor() {
    const params=group(body,'fields');
    const catalog=TRACKS.map(t=>[t.id,t.title]);
    if(!catalog.some(([id])=>id===track.id))catalog.push([track.id,track.title]);
    select(params,'Composition','track',catalog,track.id,id=>{
      const t=TRACKS.find(t=>t.id===id);
      if(t){track=clone(t);bank=clone(INSTRUMENTS);instrumentId=bank[0].id;pattern=row=0;display();}
    });
    select(params,'Pattern','pattern',track.patterns.map((p,i)=>[i,hex(i)+' '+p.name]),pattern,id=>{pattern=+id;row=0;display();});
    function updateTiming(key,value) {
      const next={...track,[key]:value};validateTrack(next,bank);track=next;display();
    }
    number(params,'Tempo (BPM)','tempo',track.tempo,80,200,1,guarded(v=>updateTiming('tempo',v)));
    number(params,'Ticks per row','speed',track.speed,3,8,1,guarded(v=>updateTiming('speed',v)));
    const listing=el('table');listing.className='sf-grid';listing.setAttribute('aria-label','Four-channel pattern');
    const head=el('thead'),tr=el('tr');
    for(const s of ['Row','0 · Bass','1 · Lead','2 · Harmony','3 · Rhythm'])tr.append(el('th',s));
    head.append(tr);listing.append(head);
    const rows=el('tbody'),p=track.patterns[pattern];
    function selectCell(r,ch,focus=false) {
      row=r;lane=ch;display();
      if(focus)container.querySelector('#sf-selected')?.focus();
    }
    for(const [r,cells] of p.rows.entries()) {
      const line=el('tr');line.append(el('th',hex(r)));
      for(const [ch,cell] of cells.entries()) {
        const td=el('td'),button=el('button',cell?pitch(cell.note)+' '+hex(cell.volume):'··· ··');
        button.title=cell?cell.instrument+' · '+cell.effect:'Rest';
        button.setAttribute('aria-label','Row '+r+', channel '+ch+', '+button.textContent);
        button.type='button';button.tabIndex=-1;
        if(r===row && ch===lane){button.tabIndex=0;button.id='sf-selected';}
        button.onclick=()=>selectCell(r,ch,true);
        button.onkeydown=e=>{
          const delta={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];
          if(delta){e.preventDefault();selectCell(Math.max(0,Math.min(p.rows.length-1,r+delta[0])),Math.max(0,Math.min(3,ch+delta[1])),true);}
          if(e.key==='Delete' || e.key==='Backspace'){e.preventDefault();p.rows[r][ch]=null;selectCell(r,ch,true);}
          if(e.key==='Enter'){e.preventDefault();container.querySelector('#foundry-note')?.focus();}
        };
        td.append(button);line.append(td);
      }
      rows.append(line);
    }
    listing.append(rows);body.append(listing);
    const editor=group(body,'fields'),cell=p.rows[row][lane];
    const edit={note:60,instrument:instrumentId,volume:32,gate:70,effect:'none',span:1,...cell};
    number(editor,'MIDI note','note',edit.note,30,84,1,v=>{edit.note=v;});
    select(editor,'Instrument','cell-instrument',instruments(),edit.instrument,v=>{edit.instrument=v;});
    number(editor,'Volume','cell-volume',edit.volume,0,64,1,v=>{edit.volume=v;});
    select(editor,'Effect','effect',fx,edit.effect,v=>{edit.effect=v;});
    number(editor,'Gate %','gate',edit.gate,5,95,1,v=>{edit.gate=v;});
    number(editor,'Span (rows)','span',edit.span,1,16,1,v=>{edit.span=v;});
    const commands=group(body,'actions');
    action(commands,'Write cell','write',guarded(()=>{
      for(const field of editor.querySelectorAll('input')){
        if(!field.reportValidity() || !Number.isFinite(field.valueAsNumber))throw Error('Invalid '+field.parentElement.textContent);
      }
      const next=clone(track);
      next.patterns[pattern].rows[row][lane]=edit;
      validateTrack(next,bank);track=next;display();tell('Cell written · '+hex(row)+' / '+lane);
    }));
    action(commands,'Clear cell','clear',()=>{p.rows[row][lane]=null;display();tell('Cell cleared');});
    action(commands,'Duplicate pattern','duplicate',guarded(()=>{
      const next=clone(track),copy=clone(p);copy.name='Copy '+(track.patterns.length+1);next.patterns.push(copy);
      validateTrack(next,bank);track=next;pattern=next.patterns.length-1;display();
    }));
    action(commands,'Reset composition','reset',()=>{track=clone(TRACKS.find(t=>t.id===track.id)||TRACKS[0]);bank=clone(INSTRUMENTS);
      instrumentId=bank[0].id;pattern=row=0;display();tell('Original restored');});
    const arrangement=group(body,'fields'),order=field(arrangement,'Pattern order (decimal)','input','order');
    order.type='text';order.maxLength=60;order.value=track.order.join(' ');
    order.onchange=guarded(()=>{
      if(!/^\d+(?:[ ,]+\d+)*$/.test(order.value.trim()))throw Error('Enter pattern numbers separated by spaces');
      const next={...track,order:order.value.trim().split(/[ ,]+/).map(Number)};
      validateTrack(next,bank);track=next;display();tell('Order updated');
    });
    select(arrangement,'Playback and WAV','part',[['pattern','Selected pattern'],['song','Full order list']],part,value=>{part=value;dirty();});
  }
  function mechEditor() {
    const params=group(body,'fields');
    select(params,'Mechanism','mechanism',MECHANISMS,preset.id,id=>{preset=mechanicalPreset(id);display();});
    select(params,'Contact material','material',MATERIALS,preset.material,id=>{preset.material=id;dirty();});
    select(params,'Playfield layer','layer',['field','ramp','wire'],preset.layer,id=>{preset.layer=id;dirty();});
    const controls=[
      ['strength','Impact strength',0,1,.01],['speed','Ball speed',0,16,.1],['resonance','Resonance',0,1,.01],
      ['duration','Contact duration (s)',.02,.5,.001],['damping','Damping',0,1,.01],['noise','Noise mix',0,1,.01],['pan','Stereo position',-1,1,.01]
    ];
    for(const [key,title,min,max,step] of controls)
      number(params,title,key,preset[key],min,max,step,guarded(v=>{const next={...preset,[key]:v};validateMechanical(next);preset=next;dirty();}));
  }
  function rootsEditor() {
    const params=group(body,'fields');
    number(params,'Catalogue index','root',rootIndex,0,239,1,v=>{rootIndex=v;display();});
    number(params,'Tonic (MIDI)','tonic',tonic,48,66,1,v=>{tonic=v;display();});
    number(params,'Tempo (BPM)','tempo',rootTempo,80,200,1,v=>{rootTempo=v;dirty();});
    select(params,'Instrument','instrument',instruments(),instrumentId,id=>{instrumentId=id;dirty();});
    body.append(el('p','2α = ('+ROOTS[rootIndex].join(', ')+')'));
    body.append(el('p','Read the eight coordinates from left to right. Zero rests the lead. The sign reflects a Dorian interval around the tonic, and magnitude sets its accent.'));
  }
  function display() {
    dirty();body.replaceChildren();modeMenu.value=mode;
    ({instrument:instrumentEditor,tracker:trackerEditor,mechanical:mechEditor,roots:rootsEditor})[mode]();
    const kinds=mode==='tracker'?['composition','pattern','order']:[{roots:'sonification'}[mode]||mode];
    options(saveKind,kinds.map(s=>[s,s==='order'?'Order list':s[0].toUpperCase()+s.slice(1)]),kinds[0]);
    tell('Ready');
  }
  function exportContent() {
    const kind=saveKind.value;
    const data={instrument:inst(),mechanical:preset,sonification:{root:rootIndex,tempo:rootTempo,tonic,instrument:inst()},
      composition:{track,bank},pattern:{pattern:track.patterns[pattern],bank},order:{order:track.order,patternCount:track.patterns.length}}[kind];
    download('e8-'+kind+'.json',writeAudioDocument(kind,data),'application/json');tell('Exported '+kind);
  }
  function applyDocument({kind,data}) {
    switch(kind) {
      case 'composition':
        track=data.track;bank=data.bank;instrumentId=bank[0].id;mode='tracker';pattern=row=0;break;
      case 'pattern': {
        // A pattern can bring new timbres. Resolve collisions before editing the
        // bank so the other patterns in this project keep their original sound.
        const merged=clone(bank);
        for (const def of data.bank) {
          const other=merged.find(d=>d.id===def.id);
          if(other && Object.keys(def).some(k=>def[k]!==other[k]))throw Error('Instrument conflict · '+def.id);
          if(!other)merged.push(def);
        }
        const next=clone(track);next.patterns[pattern]=data.pattern;
        validateTrack(next,merged);track=next;bank=merged;mode='tracker';row=0;break;
      }
      case 'order': {
        if(data.patternCount!==track.patterns.length)throw Error('Pattern count differs from open composition');
        const next={...track,order:data.order};validateTrack(next,bank);track=next;mode='tracker';break;
      }
      case 'sonification':
      case 'instrument': {
        const def=kind==='instrument'?data:data.instrument;
        validateInstrument(def);
        const index=bank.findIndex(d=>d.id===def.id),next=clone(bank);
        if(index<0)next.push(def);else next[index]=def;
        validateTrack(track,next);bank=next;instrumentId=def.id;
        if(kind==='sonification'){rootIndex=data.root;rootTempo=data.tempo;tonic=data.tonic;mode='roots';}else mode='instrument';
        break;
      }
      case 'mechanical': preset=data;mode='mechanical';break;
    }
    display();tell('Imported '+kind);
  }
  function open() {
    if(active)return;
    active=true;
    panel=el('section');panel.className='sound-foundry';container.replaceChildren(panel);
    const header=group(panel,'header');
    modeMenu=select(header,'Workbench','mode',modes,mode,v=>{mode=v;display();});
    status=el('output');status.id='foundry-status';status.setAttribute('role','status');header.append(status);
    body=el('section');body.className='sf-body';panel.append(body);
    const figure=el('figure');figure.className='sf-scope';caption=el('figcaption');
    scope=el('canvas');scope.width=640;scope.height=96;scope.id='foundry-wave';scope.setAttribute('aria-label','Sample amplitude over time');
    figure.append(caption,scope);panel.append(figure);
    metrics=el('output');metrics.className='sf-metrics';panel.append(metrics);
    const readhead=group(panel,'probe');probe=field(readhead,'Inspect sample frame','input','probe');
    Object.assign(probe,{type:'range',min:0,max:0,step:1,value:0,disabled:true});probe.oninput=()=>inspect(probe.valueAsNumber);
    activity=el('output');readhead.append(activity);
    transport=group(panel,'actions');
    action(transport,'▶ Audition','play',guarded(play));action(transport,'Stop','stop',stop);
    const loopBox=field(transport,'Loop','input','loop');loopBox.type='checkbox';loopBox.checked=loop;
    loopBox.onchange=()=>{loop=loopBox.checked;if(voice)voice.loop=loop;};
    const files=group(panel,'files');
    saveKind=field(files,'Content','select','kind');
    action(files,'Export JSON','export',guarded(exportContent));
    action(files,'Save WAV','wav',guarded(()=>{download('e8-foundry.wav',wavBytes(render().pcm),'audio/wav');tell('Exported WAV');}));
    action(files,'Save receipt','receipt',guarded(async()=>{
      const current=render(),id=importEpoch;
      const receipt=await createAudioReceipt(current);
      if(id!==importEpoch || !active)return;
      download('e8-audio-receipt.json',writeAudioDocument('receipt',receipt),'application/json');tell('Exported audio receipt');
    }));
    files.append(el('small','Export a draft to keep it after reloading the cabinet.'));
    const file=field(files,'Import JSON or verify receipt','input','import');
    file.type='file';file.accept='.json,application/json';
    file.onchange=guarded(async()=>{
      const f=file.files[0];file.value='';if(!f)return;
      const id=++importEpoch;
      if(f.size>MAX_DOCUMENT_BYTES)throw Error('Audio document exceeds 256 KiB');
      const doc=readAudioDocument(await f.text());
      if(id!==importEpoch || !active)return;
      if(doc.kind==='receipt'){
        const verified=await verifyAudioReceipt(doc.data);
        if(active && id===importEpoch)tell('Verified · '+verified.frames+' frames · '+verified.pcmSHA256);
      }else applyDocument(doc);
    });
    document.addEventListener('visibilitychange',onVisibility);
    display();
  }
  function onVisibility(){if(document.hidden)stop();}
  function close(){
    active=false;importEpoch++;stop();rendered=undefined;auditionBuffer=undefined;
    document.removeEventListener('visibilitychange',onVisibility);
    if(context){void context.close().catch(()=>{});context=null;}
    container.replaceChildren();
    panel=body=status=scope=caption=metrics=activity=probe=transport=saveKind=modeMenu=null;
  }
  return {open,close,stop};
}
