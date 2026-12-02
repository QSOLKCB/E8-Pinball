// SPDX-License-Identifier: Apache-2.0
import {TABLES,tableName} from './core/tables.js';
import {projectFromTable,compileProject,loadProject,saveProject,MAX_PROJECT_BYTES} from './core/table-project.js';
import {createPracticeRecorder,verifyPractice,PRACTICE_MAX_TICKS,PRACTICE_MAX_BYTES} from './core/foundry-practice.js';
import {createRenderer} from './render.js';
const make=(tag,id,value)=>{const n=document.createElement(tag);if(id)n.id=id;if(value!==undefined)n.textContent=value;return n;};
const button=(id,label)=>{const n=make('button',id,label);n.type='button';return n;};
const opt=(id,label)=>{const n=make('option',null,label);n.value=id;return n;};
const label=(text,node)=>{const n=make('label',null,text+' ');n.append(node);return n;};
const bindings={KeyA:1,ShiftLeft:1,ArrowLeft:1,KeyD:2,ShiftRight:2,ArrowRight:2,Space:4,KeyZ:8,KeyX:16,KeyN:16};
function download(text,filename){
 const a=make('a'),url=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function createTableFoundryPanel(){
 const host=make('section','table-foundry');host.className='table-foundry';
 const template=make('select','tf-template');template.setAttribute('aria-label','Source template (changes load a new clone)');for(const t of TABLES)template.append(opt(t.id,tableName(t)));
 const fresh=button('tf-new','Reset to template'),apply=button('tf-apply','Validate / apply JSON'),save=button('tf-save','Save locally'),exportProject=button('tf-export','Export project');
 const projectFile=make('input','tf-import');projectFile.type='file';projectFile.accept='.json,application/json';
 const status=make('output','tf-status','');status.setAttribute('role','status');
 const json=make('textarea','tf-json');json.rows=12;json.spellcheck=false;json.setAttribute('aria-label','Portable project JSON');
 const canvas=make('canvas','tf-canvas');canvas.width=720;canvas.height=988;canvas.tabIndex=0;canvas.setAttribute('aria-label','Table Foundry layout and practice playfield');
 const select=make('select','tf-part');select.setAttribute('aria-label','Selected geometry handle');
 const x=make('input','tf-x'),y=make('input','tf-y'),z=make('input','tf-z');
 for(const n of [x,y,z]){n.type='number';n.step='0.5';}
 const move=button('tf-move','Move selected'),add=button('tf-add-rail','Add guide rail'),remove=button('tf-remove','Remove selected rail/bumper/aux bat');
 const addBumper=button('tf-add-bumper','Add bumper'),addBat=button('tf-add-bat','Add auxiliary bat');
 const gravity=make('input','tf-gravity');gravity.type='number';gravity.step='.001';gravity.min='.005';gravity.max='.1';
 const tune=button('tf-tune','Apply gravity');
 const profile=make('select','tf-profile');for(const p of ['arcade','precision'])profile.append(opt(p,p));
 const start=button('tf-start','Test play'),pause=button('tf-pause','Pause'),stop=button('tf-stop','Back to editor'),exportRun=button('tf-receipt','Export practice receipt');
 const verifyFile=make('input','tf-verify');verifyFile.type='file';verifyFile.accept='.json,application/json';
 const reading=make('pre','tf-reading','');
 const controls=make('div',null);controls.className='tf-controls';
 const held=new Map(),taps=new Set();let cancel=false;
 // A normal release queues one tick only if the press has not been sampled yet.
 function releaseInput(source,cancelled=false){
  const press=held.get(source);
  if(!press)return;
  held.delete(source);
  if(!cancelled&&!press.sampled)taps.add(press.bit);
  if(cancelled&&press.bit===4&&![...held.values()].some(other=>other.bit===4))cancel=true;
 }
 const touchButtons=[];
 for(const [bit,name] of [[1,'◀ Flip'],[8,'Nudge L'],[4,'Launch'],[16,'Nudge R'],[2,'Flip ▶']]){
  const b=button('tf-control-'+bit,name);touchButtons.push(b);controls.append(b);
  b.onpointerdown=e=>{if(!running||e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);held.set(e.pointerId,{bit,sampled:false});};
  b.onpointerup=e=>releaseInput(e.pointerId);
  b.onpointercancel=b.onlostpointercapture=e=>releaseInput(e.pointerId,true);
  b.onclick=e=>{if(running&&e.detail===0)taps.add(bit);};
 }
 const transport=make('div',null);transport.className='tf-toolbar';transport.append(profile,start,pause,stop,exportRun);
 const editor=make('div',null);editor.className='tf-editor';
 const selectionTools=make('div',null);selectionTools.className='tf-toolbar';selectionTools.append(select,label('X',x),label('Y',y),label('Z',z),move);
 const tools=make('div',null);tools.className='tf-toolbar';tools.append(add,addBumper,addBat,remove,label('Gravity',gravity),tune);
 const projectTools=make('div',null);projectTools.className='tf-toolbar';projectTools.append(template,fresh,save,exportProject,label('Import project',projectFile));
 editor.append(projectTools,selectionTools,tools,label('Full project definition',json),apply,label('Verify practice receipt',verifyFile));
 const stage=make('div',null);stage.className='tf-stage';stage.append(canvas,controls,transport,reading);
 const grid=make('div',null);grid.className='tf-grid';grid.append(stage,editor);
 host.append(make('p',null,'Choose a released table to load its clone immediately. Reset to template restores the selected source. Select a geometry handle and click the playfield to move it, or enter exact coordinates. Edit the JSON for radii, lengths, materials, route width, elevations and theme. The outer cabinet and spring shooter are protected. Practice is silent, solo and unranked.'),status,grid);
 let open=false,epoch=0,initialized=false,compiled=null,renderer=null,rec=null,playing=false,running=false,previous=null,debt=0,lastReceipt=null;
 let dirty=false;
 const editable=[template,fresh,apply,save,exportProject,projectFile,json,select,x,y,z,move,add,remove,addBumper,addBat,gravity,tune,profile,verifyFile];
 function setControls(){
  for(const n of editable)n.disabled=playing;
  // Do not let stale applied geometry be mistaken for the draft.
  start.disabled=playing||dirty||!compiled;save.disabled=playing||dirty||!compiled;exportProject.disabled=playing||dirty||!compiled;
  pause.disabled=!playing||rec.state.phase==='over'||rec.state.tick>=PRACTICE_MAX_TICKS;pause.textContent=running?'Pause':'Resume';
  stop.disabled=!playing;z.disabled=playing||selection()?.group!=='route';exportRun.disabled=running||!lastReceipt;for(const b of touchButtons)b.disabled=!running;
 }
 function clearInput(){held.clear();taps.clear();cancel=true;previous=null;debt=0;}
 function halt(){running=false;clearInput();if(rec)lastReceipt=rec.finish();setControls();}
 function handles(){
  if(!compiled)return [];
  const p=compiled.project,h=[];
  for(const [group,parts] of [['bumpers',p.bumpers],['targets',p.targets],['rollovers',p.rollovers],['flippers',p.flippers]]){
   for(const [i,v] of parts.entries())h.push({key:group+':'+i,group,i,x:v.x,y:v.y,z:0,label:group+' '+(i+1)});
  }
  for(const [i,v] of p.rails.entries())for(const end of ['a','b'])h.push({key:'rails:'+i+':'+end,group:'rails',i,end,x:v[end][0],y:v[end][1],z:0,label:'Rail '+(i+1)+' '+end.toUpperCase()});
  for(const [i,v] of p.route.points.entries())h.push({key:'route:'+i,group:'route',i,x:v[0],y:v[1],z:v[2],label:'Route node '+(i+1)});
  return h;
 }
 function selection(){return handles().find(h=>h.key===select.value);}
 function refreshHandles(preferred=select.value){
  select.replaceChildren(...handles().map(h=>opt(h.key,h.label)));
  if(handles().some(h=>h.key===preferred))select.value=preferred;
  const h=selection();if(h){x.value=String(h.x);y.value=String(h.y);z.value=String(h.z);z.disabled=h.group!=='route';}
 }
 function drawEditor(){
  if(!compiled)return;
  const ctx=canvas.getContext('2d');ctx.setTransform(2,0,0,2,0,0);ctx.fillStyle='#13201e';ctx.fillRect(0,0,360,494);
  ctx.strokeStyle='#293e36';ctx.lineWidth=.6;
  for(let i=0;i<=360;i+=20){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,494);ctx.stroke();}
  for(let i=0;i<=494;i+=20){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(360,i);ctx.stroke();}
  const t=compiled.table;
  for(const [i,r] of t.rails.entries()){ctx.strokeStyle=i<14?'#66766c':r.kind==='sling'?'#df9d61':'#bfc6aa';ctx.lineWidth=r.r*2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(...r.a);ctx.lineTo(...r.b);ctx.stroke();}
  ctx.strokeStyle='#bb9771';ctx.setLineDash([3,2]);ctx.beginPath();ctx.moveTo(...t.shooter.gate.a);ctx.lineTo(...t.shooter.gate.b);ctx.stroke();ctx.setLineDash([]);
  const p=t.route.points;ctx.strokeStyle='#76d7b5';ctx.lineWidth=2;ctx.beginPath();p.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.stroke();
  for(const [parts,color] of [[t.bumpers,'#d6ad6a'],[t.targets,'#b8d99a'],[t.rollovers,'#6aa1b8']])for(const v of parts){
   ctx.strokeStyle=color;ctx.fillStyle=color+'33';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(v.x,v.y,v.r,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  for(const f of t.flippers){ctx.strokeStyle='#e1cbaa';ctx.lineWidth=f.r*2;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x+f.length*Math.cos(f.rest),f.y+f.length*Math.sin(f.rest));ctx.stroke();}
  for(const h of handles()){ctx.fillStyle=h.key===select.value?'#fff3b0':'#c4d8c7';ctx.beginPath();ctx.arc(h.x,h.y,h.key===select.value?4:2.5,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#e6e5d0';ctx.font='8px monospace';ctx.fillText('PROTECTED CABINET / EDITABLE HANDLES',20,478);
 }
 function accept(text,preferred){
  const next=compileProject(text);epoch++;compiled=next;dirty=false;
  template.value=next.project.sourceTable;
  json.value=JSON.stringify(next.project,null,2);gravity.value=String(next.project.mechanics.gravity);
  lastReceipt=null;status.textContent='Valid project · '+next.project.name+' · '+next.digest+' · structural validation, playtest required';
  reading.textContent=next.project.name+' · '+next.project.author+'\n'+next.table.rails.length+' rails · '+next.table.bumpers.length+' bumpers · '+next.table.flippers.length+' bats · '+next.table.route.points.length+' route nodes';
  refreshHandles(preferred);drawEditor();setControls();
 }
 function guard(fn){try{fn();}catch(e){status.textContent='Rejected · '+e.message;setControls();}}
 function mutate(fn,preferred){if(dirty||playing)throw Error('Apply or replace the JSON draft first');const p=JSON.parse(compiled.canonical);fn(p);accept(JSON.stringify(p),preferred);}
 function moveSelected(nx,ny,nz){
  const h=selection();if(!h||![nx,ny,nz].every(Number.isFinite))throw Error('Invalid coordinate');
  mutate(p=>{if(h.group==='route')p.route.points[h.i]=[nx,ny,nz];else if(h.group==='rails')p.rails[h.i][h.end]=[nx,ny];else Object.assign(p[h.group][h.i],{x:nx,y:ny});},h.key);
 }
 select.onchange=()=>{refreshHandles();drawEditor();};
 move.onclick=()=>guard(()=>moveSelected(x.valueAsNumber,y.valueAsNumber,z.valueAsNumber));
 canvas.onclick=e=>{if(playing||dirty)return;const rect=canvas.getBoundingClientRect(),nx=(e.clientX-rect.left)*360/rect.width,ny=(e.clientY-rect.top)*494/rect.height;
  const nearby=handles().map(h=>({h,d:Math.hypot(nx-h.x,ny-h.y)})).sort((a,b)=>a.d-b.d)[0];
  if(nearby?.d<7){select.value=nearby.h.key;refreshHandles();drawEditor();}else guard(()=>moveSelected(Math.round(nx*2)/2,Math.round(ny*2)/2,selection().z));
 };
 function loadTemplate(id){
  // A select change is a real project replacement, not a second pending state.
  // Keep the source selector, JSON, inspector, canvas and practice in sync.
  const source=compiled?.project.sourceTable;
  if(playing){if(source)template.value=source;return;}
  epoch++; // supersede a file read started before this replacement request
  try{
   const next=JSON.stringify(projectFromTable(id));
   const modified=compiled&&compiled.canonical!==compileProject(JSON.stringify(projectFromTable(source))).canonical;
   if((dirty||modified)&&!window.confirm('Replace the current project with a fresh template? Save or export your edits first.')){
    if(source)template.value=source;
    status.textContent=dirty?'Unapplied JSON draft · template change cancelled':'Template change cancelled · current project retained';
    return;
   }
   accept(next,'bumpers:0');
  }catch(e){
   if(source)template.value=source;
   status.textContent='Rejected · '+e.message;setControls();
  }
 }
 template.onchange=()=>loadTemplate(template.value);
 fresh.onclick=()=>loadTemplate(template.value);
 json.oninput=()=>{epoch++;dirty=true;status.textContent='Unapplied JSON draft';setControls();};
 apply.onclick=()=>guard(()=>accept(json.value));
 save.onclick=()=>guard(()=>{if(dirty||!compiled)throw Error('Apply the draft first');status.textContent=saveProject(compiled.canonical)?'Saved locally · '+compiled.digest:'Storage unavailable · export your project';});
 exportProject.onclick=()=>{if(!dirty&&compiled)download(compiled.canonical,'e8-table-project.json');};
 add.onclick=()=>guard(()=>mutate(p=>p.rails.push({a:[140,230],b:[160,240],r:2,kind:'rail'}),'rails:'+compiled.project.rails.length+':a'));
 addBumper.onclick=()=>guard(()=>mutate(p=>p.bumpers.push({id:p.bumpers.length,x:160,y:225,r:16,label:'POP'}),'bumpers:'+compiled.project.bumpers.length));
 addBat.onclick=()=>guard(()=>mutate(p=>p.flippers.push({x:70,y:255,length:35,r:5,rest:.46,active:-.57,control:0}),'flippers:'+compiled.project.flippers.length));
 remove.onclick=()=>guard(()=>{const h=selection();if(!h||!['rails','bumpers','flippers'].includes(h.group)||h.group==='flippers'&&h.i<2)throw Error('Selected handle cannot be removed');
  mutate(p=>{p[h.group].splice(h.i,1);if(h.group==='bumpers')p.bumpers.forEach((v,i)=>v.id=i);});});
 tune.onclick=()=>guard(()=>mutate(p=>p.mechanics.gravity=gravity.valueAsNumber));
 async function receive(node,max,fn){
  const file=node.files[0];if(!file)return;const token=++epoch;node.value='';
  if(file.size>max){status.textContent='Rejected · file exceeds size limit';return;}
  try{const text=await file.text();if(open&&!playing&&epoch===token)fn(text);}
  catch(e){if(open&&epoch===token)status.textContent='Rejected · '+e.message;}
 }
 projectFile.onchange=()=>receive(projectFile,MAX_PROJECT_BYTES,text=>{const modified=compiled&&compiled.canonical!==compileProject(JSON.stringify(projectFromTable(compiled.project.sourceTable))).canonical;if((dirty||modified)&&!window.confirm('Replace the current project? Save or export your edits first.'))return;accept(text);});
 verifyFile.onchange=()=>receive(verifyFile,PRACTICE_MAX_BYTES,text=>{const v=verifyPractice(text);status.textContent='Practice verified · '+v.digest+' · '+v.score+' points · '+v.ticks+' ticks';});
 function drawGame(){renderer.draw(rec.state,{reducedMotion:true});reading.textContent='Unranked practice · '+rec.projectDigest+'\nTick '+rec.state.tick+' / '+PRACTICE_MAX_TICKS+' · '+rec.state.phase+'\nScore '+rec.state.score+' · Ball '+rec.state.ballNumber+' / 3\nA/D or Shift · Space · Z/X · touch buttons';}
 start.onclick=()=>guard(()=>{if(dirty||!compiled||playing)throw Error('Apply a valid project first');epoch++;rec=createPracticeRecorder(compiled.canonical,profile.value,1);renderer=createRenderer(canvas,rec.table);playing=running=true;lastReceipt=null;clearInput();cancel=false;setControls();drawGame();canvas.focus();});
 pause.onclick=()=>{if(!playing)return;if(running)halt();else if(rec.state.phase!=='over'&&rec.state.tick<PRACTICE_MAX_TICKS){running=true;clearInput();setControls();canvas.focus();}};
 stop.onclick=()=>{if(!playing)return;halt();playing=false;rec=null;renderer=null;drawEditor();setControls();};
 exportRun.onclick=()=>{if(!running&&lastReceipt)download(JSON.stringify(lastReceipt),'e8-foundry-practice.json');};
 canvas.onkeydown=e=>{if(!running||e.altKey||e.metaKey||e.ctrlKey||!Object.hasOwn(bindings,e.code))return;e.preventDefault();e.stopPropagation();if(!e.repeat){held.set(e.code,{bit:bindings[e.code],sampled:false});}};
 canvas.onkeyup=e=>{if(Object.hasOwn(bindings,e.code)){e.preventDefault();releaseInput(e.code);}};
 canvas.onblur=()=>{
  for(const source of held.keys())if(typeof source==='string')releaseInput(source,true);
  taps.clear();
 };
 return {host,
  open(){open=true;epoch++;if(!initialized){initialized=true;const stored=loadProject();guard(()=>accept(stored.text??JSON.stringify(projectFromTable())));if(stored.error)status.textContent=stored.error;}setControls();if(!playing)drawEditor();},
  close(){open=false;epoch++;if(playing){halt();playing=false;rec=null;renderer=null;}clearInput();},
  interrupt(){if(running)halt();},
  frame(now){
   if(!open||!running)return;
   if(previous===null){previous=now;return;}
   debt+=Math.max(0,Math.min(100,now-previous))*120/1000;previous=now;
   try{
    let n=Math.min(12,Math.floor(debt));debt-=n;if(!n)return;
    while(n--){
     let mask=0;
     for(const press of held.values()){mask|=press.bit;press.sampled=true;}
     for(const bit of taps)mask|=bit;
     taps.clear();
     if(cancel){mask|=32;cancel=false;}
     if(!rec.step(mask)||rec.state.phase==='over'||rec.state.tick>=PRACTICE_MAX_TICKS){halt();break;}}
    drawGame();
   }catch(e){halt();status.textContent='Practice stopped · '+e.message;}
  }
 };
}
