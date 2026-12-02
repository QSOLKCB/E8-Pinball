// SPDX-License-Identifier: Apache-2.0
import {createReplayTheatre,MAX_REPLAY_BYTES,REPLAY_HZ} from './core/replay-theatre.js';
import {createRenderer} from './render.js';
import {tableName} from './core/tables.js';
const make=(tag,id,text)=>{const n=document.createElement(tag);if(id)n.id=id;if(text!==undefined)n.textContent=text;return n;};
const button=(id,text)=>{const n=make('button',id,text);n.type='button';return n;};
export function createTheatrePanel(){
 const host=make('section','replay-theatre');host.className='replay-theatre';
 const file=make('input','theatre-file');file.type='file';file.accept='.json,application/json';
 const status=make('output','theatre-status','Choose a recording');status.setAttribute('role','status');
 const canvas=make('canvas','theatre-canvas');canvas.width=720;canvas.height=988;canvas.setAttribute('aria-label','Reconstructed playfield');
 const timeline=make('input','theatre-timeline');timeline.type='range';timeline.min='0';timeline.max='0';timeline.value='0';timeline.setAttribute('aria-label','Replay tick');
 const play=button('theatre-play','Play'),back=button('theatre-back','−1 tick'),forward=button('theatre-forward','+1 tick'),first=button('theatre-first','Start'),last=button('theatre-last','End');
 const speed=make('select','theatre-speed');speed.setAttribute('aria-label','Playback speed');
 for(const v of [.25,.5,1,2,4]){const n=make('option',null,v+'×');n.value=String(v);speed.append(n);}speed.value='1';
 const trail=make('input','theatre-trail');trail.type='checkbox';trail.checked=true;
 const trailLabel=make('label',null,'Inspect last second (paused) ');trailLabel.append(trail);
 const transport=make('div',null);transport.className='theatre-transport';transport.append(first,back,play,forward,last,speed,trailLabel);
 const reading=make('pre','theatre-reading','No verified recording.');
 const label=make('label',null,'Saved replay JSON ');label.append(file);
 const grid=make('div',null);grid.className='theatre-grid';grid.append(canvas,reading);
 host.append(label,status,timeline,transport,grid,make('p',null,'Silent read-only reconstruction. Trails are separated by ball identity and player; no game or ranking is modified. Legacy schema 1 uses its original flat mechanics and a reference screenprint.'));
 let open=false,epoch=0,engine=null,renderer=null,ready=false,running=false,previous=null,debt=0;
 function controls(){for(const n of [timeline,play,back,forward,first,last,speed,trail])n.disabled=!ready;play.textContent=running?'Pause':'Play';}
 function pause(){running=false;previous=null;debt=0;controls();}
 function reset(){epoch++;pause();engine=null;renderer=null;ready=false;timeline.value=timeline.max='0';reading.textContent='No verified recording.';canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);controls();}
 function loadJSON(json){
  reset();
  try{engine=createReplayTheatre(json);status.textContent='Verifying recording…';}
  catch(e){status.textContent='Rejected · '+e.message;}
 }
 function draw(){
  const info=engine.info(),v=engine.reading(),s=v.state;
  if(info.legacy){s.ball={...s.ball,layer:'field',z:0};s.ascents=0;s.returns=0;}
  renderer.draw(s,{reducedMotion:true});
  if(trail.checked&&!running){
   const ctx=canvas.getContext('2d'),frames=engine.trajectory(),previousPoints=new Map();
   ctx.save();ctx.setTransform(canvas.width/info.table.width,0,0,canvas.height/info.table.height,0,0);ctx.lineWidth=1.6;ctx.lineCap='round';
   for(const frame of frames){
    const next=new Map();
    for(const b of frame.balls){
     const p=previousPoints.get(b.id);const y=b.y-b.z*.24;
     if(p&&p.layer===b.layer){ctx.strokeStyle=b.player?'#ecba76':'#a6f4d5';ctx.beginPath();ctx.moveTo(p.x,p.y-p.z*.24);ctx.lineTo(b.x,y);ctx.stroke();}
     next.set(b.id,b);
    }
    previousPoints.clear();for(const [id,b] of next)previousPoints.set(id,b);
   }
   ctx.restore();
  }
  timeline.value=String(v.tick);
  reading.textContent=tableName(info.table)+'\n'+info.mode+' · '+info.profile+' · producer '+info.version+
   '\nTick '+v.tick+' / '+v.ticks+' · '+(v.tick/REPLAY_HZ).toFixed(3)+' s'+
   '\nPlayer '+(v.player+1)+' / '+v.players+' · '+v.phase+
   '\nScores '+v.scores.join(' / ')+'\nInput mask '+v.mask+'\nState digest '+v.digest+
   '\nFinal verified digest '+info.digest+'\n'+(v.balls.length?v.balls.map(b=>'Ball '+b.id+' · '+b.layer+'\n  x '+b.x.toFixed(2)+' y '+b.y.toFixed(2)+' z '+b.z.toFixed(2)+'\n  vx '+b.vx.toFixed(3)+' vy '+b.vy.toFixed(3)).join('\n'):'No live ball');
 }
 function seek(tick){if(!ready)return;pause();engine.seek(tick);draw();}
 timeline.oninput=()=>seek(Number(timeline.value));first.onclick=()=>seek(0);last.onclick=()=>seek(engine.info().ticks);
 back.onclick=()=>seek(Math.max(0,Number(timeline.value)-1));forward.onclick=()=>seek(Math.min(engine.info().ticks,Number(timeline.value)+1));
 play.onclick=()=>{if(!ready)return;if(running){pause();draw();return;}if(Number(timeline.value)===engine.info().ticks)engine.seek(0);running=true;previous=null;debt=0;controls();draw();};
 trail.onchange=()=>{if(ready)draw();};
 speed.onchange=()=>{previous=null;debt=0;};
 file.onchange=async()=>{const f=file.files[0];if(!f)return;reset();const token=epoch;
  if(f.size>MAX_REPLAY_BYTES){status.textContent='Rejected · replay exceeds size limit';return;}
  try{const json=await f.text();if(open&&token===epoch)loadJSON(json);}
  catch(e){if(open&&token===epoch)status.textContent='Read failed · '+e.message;}
 };
 controls();
 return {host,
  open(json){open=true;reset();file.value='';status.textContent='Choose a saved recording';if(json!==undefined)loadJSON(json);},
  close(){open=false;reset();},
  interrupt(){if(running){pause();if(ready)draw();}},
  frame(now){
   if(!open||!engine)return;
   try{
    if(!ready){
     const v=engine.verifyBatch(600);status.textContent='Verifying '+v.tick+' / '+v.ticks+' ticks';
     if(v.verified){ready=true;renderer=createRenderer(canvas,engine.info().table);timeline.max=String(v.ticks);status.textContent='Verified · '+engine.info().digest;controls();draw();}
    }else if(running){
     if(previous===null){previous=now;return;}
     debt+=Math.min(100,Math.max(0,now-previous))*REPLAY_HZ/1000*Number(speed.value);previous=now;
     const count=Math.floor(debt);if(!count)return;debt-=count;
     const tick=Math.min(engine.info().ticks,Number(timeline.value)+count);engine.seek(tick);
     if(tick===engine.info().ticks)pause();draw();
    }
   }catch(e){reset();status.textContent='Rejected · '+e.message;}
  }
 };
}
