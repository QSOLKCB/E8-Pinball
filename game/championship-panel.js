// SPDX-License-Identifier: Apache-2.0
import {TABLES,tableName,getTable} from './core/tables.js';
import {MAX_TOUR_BYTES,newChampionship,createChampionshipReview,candidateChampionshipAppend,loadChampionship,saveChampionship} from './core/championship.js';
const make=(tag,id,text)=>{const n=document.createElement(tag);if(id)n.id=id;if(text!==undefined)n.textContent=text;return n;};
const button=(id,text)=>{const n=make('button',id,text);n.type='button';return n;};
export function createChampionshipPanel({getCompleted,launchRound,canLaunch}){
 const host=make('section','championship-panel');host.className='championship-panel';
 const profile=make('select','tour-profile');profile.setAttribute('aria-label','Championship profile');
 for(const p of ['arcade','precision']){const n=make('option',null,p);n.value=p;profile.append(n);}
 const create=button('tour-new','New championship'),launch=button('tour-launch','Play next round'),submit=button('tour-submit','Submit last finished game'),exportButton=button('tour-export','Export championship');
 const status=make('output','tour-status','');status.setAttribute('role','status');
 const total=make('h3','tour-total','No championship');
 const list=make('ol','tour-rounds');list.className='tour-rounds';
 const roundFile=make('input','tour-round-file'),tourFile=make('input','tour-import');for(const n of [roundFile,tourFile]){n.type='file';n.accept='.json,application/json';}
 const label=make('label',null,'Import completed round ');label.append(roundFile);
 const importLabel=make('label',null,'Import championship ');importLabel.append(tourFile);
 const note=make('p',null,'Eight rounds in cabinet order · Beyond Solo · seed 1 · one fixed profile. Each completed game earns 0–1,000 points (one per 100 score, capped at 100,000 score); Bronze 25,000, Silver 50,000, Gold 100,000. Finish all eight to complete the tour. Ordinary gameplay still uses ordinary rankings; importing does not publish scores.');
 host.append(note,profile,create,total,list,launch,submit,label,importLabel,exportButton,status);
 let open=false,epoch=0,initialized=false,documentText=null,view=null,pending=null;
 function render(){
  total.textContent=view?(view.complete?'Championship complete · ':'Round '+(view.rounds.length+1)+' / 8 · ')+view.points+' / 8,000 points · '+view.score.toLocaleString('en-US')+' total score':'No championship';
  list.replaceChildren();
  for(const [i,t] of TABLES.entries()){
   const row=make('li',null,tableName(t));const round=view?.rounds[i];
   row.append(make('small',null,round?round.medal+' · '+round.score.toLocaleString('en-US')+' · '+round.points+' pts':view?.nextTable===t.id?'Next round':'Pending'));list.append(row);
  }
  const busy=!!pending;
  launch.disabled=busy||!view||view.complete||!canLaunch();submit.disabled=busy||!view||view.complete||!getCompleted();
  roundFile.disabled=busy||!view||view.complete;exportButton.disabled=busy||!view;profile.disabled=busy;create.disabled=busy;tourFile.disabled=busy;
 }
 function queue(text,message,save=true){
  if(pending)throw Error('Verification already running');
  const review=createChampionshipReview(text);epoch++;pending={review,text,message,save};status.textContent='Verifying championship…';render();
 }
 function append(json){if(!view||view.complete)throw Error('No pending round');queue(candidateChampionshipAppend(documentText,json),'Round verified');}
 function guard(fn){try{fn();}catch(e){status.textContent='Rejected · '+e.message;}}
 create.onclick=()=>guard(()=>{if(view?.rounds.length&&!window.confirm('Replace the current championship? Export it first if you wish to retain it.'))return;queue(newChampionship(profile.value),'New championship');});
 launch.onclick=()=>guard(()=>{if(pending||!view?.nextTable||!canLaunch())throw Error('Finish the current game first');launchRound(view.nextTable,view.profile);});
 submit.onclick=()=>guard(()=>{const json=getCompleted();if(!json)throw Error('No finished game');append(json);});
 async function receive(node,fn){
  const f=node.files[0];if(!f)return;const token=++epoch;
  if(f.size>MAX_TOUR_BYTES){status.textContent='Rejected · file exceeds championship size limit';return;}
  try{const text=await f.text();if(open&&token===epoch){node.value='';fn(text);}}
  catch(e){if(open&&token===epoch)status.textContent='Rejected · '+e.message;}
  finally{if(open&&token===epoch)node.value='';}
 }
 roundFile.onchange=()=>receive(roundFile,append);
 tourFile.onchange=()=>receive(tourFile,text=>{if(view?.rounds.length&&!window.confirm('Replace the current championship with this file?'))return;queue(text,'Championship verified');});
 exportButton.onclick=()=>{if(!view)return;const link=make('a');const url=URL.createObjectURL(new Blob([documentText],{type:'application/json'}));link.href=url;link.download='e8-championship.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 return {host,open(){open=true;epoch++;if(!initialized){initialized=true;const stored=loadChampionship();if(stored.error)status.textContent=stored.error;
  if(stored.text!==null)guard(()=>queue(stored.text,'Local championship verified',false));}
  render();},close(){open=false;epoch++;if(pending&&!pending.save)initialized=false;pending=null;},
  frame(){if(!open||!pending)return;try{
    const job=pending,v=job.review.verifyBatch(600);
    if(!v.verified){status.textContent='Verifying round '+v.round+' · '+v.tick+' / '+v.ticks+' ticks';return;}
    view=v.standing;documentText=job.text;profile.value=view.profile;pending=null;
    const saved=!job.save||saveChampionship(documentText);
    status.textContent=job.message+(saved?(job.save?' · saved locally':''):' · storage unavailable; export to retain');render();
   }catch(e){pending=null;status.textContent='Rejected · '+e.message;render();}}
 };
}
