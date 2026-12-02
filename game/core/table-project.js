// SPDX-License-Identifier: Apache-2.0
// Data-only, versioned creator interchange. No executable code, asset URLs,
// arbitrary table registration or changes to the protected cabinet footprint.
import {TABLE,validateTable} from './table.js';
import {getTable,TABLE_IDS} from './tables.js';
import {mouthRails,buildRouteModel} from './route-geometry.js';
import {flipperMechanics,MAX_FLIPPER_OMEGA,SUBSTEPS} from './physics.js';
import {stateDigest} from './replay.js';
export const PROJECT_KIND='e8-table-project';
export const PROJECT_VERSION=1;
export const MAX_PROJECT_BYTES=128*1024;
export const PROJECT_KEY='qsol.e8-pinball.table-foundry.v1';
const clone=x=>JSON.parse(JSON.stringify(x));
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
const fail=msg=>{throw Error(msg);};
const finite=(n,lo,hi,label)=>{if(!Number.isFinite(n)||n<lo||n>hi)fail('Invalid '+label);return Object.is(n,-0)?0:n;};
const integer=(n,lo,hi,label)=>{finite(n,lo,hi,label);if(!Number.isInteger(n))fail('Invalid '+label);return n;};
const str=(s,max,label)=>{if(typeof s!=='string'||s.length<1||s.length>max||/[\u0000-\u001f\u007f]/.test(s))fail('Invalid '+label);return s;};
function keys(o,expected,label){
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==expected.length||expected.some(k=>!Object.hasOwn(o,k)))fail('Invalid '+label+' fields');
}
function arr(a,min,max,label){if(!Array.isArray(a)||a.length<min||a.length>max)fail('Invalid '+label+' count');return a;}
function xy(a,label){arr(a,2,2,label);return [finite(a[0],0,360,label+' x'),finite(a[1],0,494,label+' y')];}
const mechanicsKeys=Object.keys(TABLE.mechanics);
const routeKeys=['points','crest','mouthWidth','wireWidth','railRadius','verticalGravity','rollingDrag','wallRestitution'];
const part=(p,i)=>({id:i,x:p.x,y:p.y,r:p.r,label:p.label});
const protectedRails=TABLE.rails.slice(2,14);
export function projectFromTable(id=TABLE_IDS[0]){
 const t=getTable(id),route=t.route;
 return {kind:PROJECT_KIND,schemaVersion:PROJECT_VERSION,name:'Custom '+(t.machine?.name??'Geometry Machine'),author:'Anonymous',
  sourceTable:t.id,theme:t.machine?clone(t.machine.theme):['#15272c','#324c49','#e0bd83'],
  mechanics:clone(t.mechanics),bumperKick:t.machine?.bumperKick??2.2,
  rails:clone(t.rails.slice(14)),bumpers:t.bumpers.map(part),targets:t.targets.map(part),rollovers:t.rollovers.map(part),
  flippers:t.flippers.map((f,i)=>({x:f.x,y:f.y,length:f.length,r:f.r,rest:f.rest,active:f.active,control:f.control??i})),
  route:{points:clone(route.points),crest:route.crest.node,mouthWidth:route.mouthWidth,wireWidth:route.wireWidth,railRadius:route.railRadius,
   verticalGravity:route.verticalGravity,rollingDrag:route.rollingDrag,wallRestitution:route.wallRestitution}};
}
function parse(text){
 if(typeof text!=='string'||text.length>MAX_PROJECT_BYTES||new TextEncoder().encode(text).length>MAX_PROJECT_BYTES)fail('Project exceeds 128 KiB');
 return JSON.parse(text);
}
function circle(p,i,label){
 keys(p,['id','x','y','r','label'],label);
 if(p.id!==i)fail('Non-contiguous '+label+' ID');
 return {id:i,x:finite(p.x,8,303,label+' x'),y:finite(p.y,8,450,label+' y'),r:finite(p.r,3,32,label+' radius'),label:str(p.label,12,label+' label')};
}
function segment(p,i){
 keys(p,['a','b','r','kind'],'rail '+i);
 if(!['rail','return','sling'].includes(p.kind))fail('Invalid editable rail kind');
 const a=xy(p.a,'rail start'),b=xy(p.b,'rail end');
 if(Math.hypot(a[0]-b[0],a[1]-b[1])<4||Math.max(a[0],b[0])>301||Math.min(a[0],b[0])<8||Math.max(a[1],b[1])>462)fail('Invalid editable rail endpoints');
 return {a,b,r:finite(p.r,1,8,'rail radius'),kind:p.kind};
}
function flipper(f,i){
 keys(f,['x','y','length','r','rest','active','control'],'flipper');
 const control=integer(f.control,0,1,'flipper control');
 if(i<2&&control!==i)fail('First two flippers must be left and right');
 return {x:finite(f.x,25,285,'flipper x'),y:finite(f.y,100,435,'flipper y'),length:finite(f.length,20,80,'flipper length'),
  r:finite(f.r,3,8,'flipper radius'),rest:finite(f.rest,-Math.PI*2,Math.PI*2,'rest angle'),
  active:finite(f.active,-Math.PI*2,Math.PI*2,'active angle'),control};
}
function normalize(raw){
 keys(raw,['kind','schemaVersion','name','author','sourceTable','theme','mechanics','bumperKick','rails','bumpers','targets','rollovers','flippers','route'],'project');
 if(raw.kind!==PROJECT_KIND||raw.schemaVersion!==PROJECT_VERSION||!TABLE_IDS.includes(raw.sourceTable))fail('Unsupported project identity');
 keys(raw.mechanics,mechanicsKeys,'mechanics');keys(raw.route,routeKeys,'route');
 const mechanics={};for(const k of mechanicsKeys)mechanics[k]=finite(raw.mechanics[k],0,100,'mechanics '+k);
 const q=raw.route;
 const route={points:arr(q.points,6,48,'route points').map(p=>{arr(p,3,3,'route point');return [...xy(p.slice(0,2),'route point'),finite(p[2],0,64,'elevation')];}),
  crest:integer(q.crest,2,q.points.length-3,'crest'),mouthWidth:finite(q.mouthWidth,16,48,'mouth width'),
  wireWidth:finite(q.wireWidth,16,48,'wire width'),railRadius:finite(q.railRadius,.5,3,'rail radius'),
  verticalGravity:finite(q.verticalGravity,.05,1,'vertical gravity'),rollingDrag:finite(q.rollingDrag,0,.015,'route drag'),
  wallRestitution:finite(q.wallRestitution,0,1,'guide restitution')};
 const theme=arr(raw.theme,3,3,'theme').map(s=>{if(typeof s!=='string'||!/^#[0-9a-fA-F]{6}$/.test(s))fail('Invalid theme colour');return s.toLowerCase();});
 return {kind:PROJECT_KIND,schemaVersion:PROJECT_VERSION,name:str(raw.name,40,'name'),author:str(raw.author,60,'author'),sourceTable:raw.sourceTable,theme,
  mechanics,bumperKick:finite(raw.bumperKick,0,4,'bumper kick'),rails:arr(raw.rails,0,80,'editable rails').map(segment),
  bumpers:arr(raw.bumpers,2,5,'bumpers').map((p,i)=>circle(p,i,'bumper')),
  targets:arr(raw.targets,8,8,'targets').map((p,i)=>circle(p,i,'target')),
  rollovers:arr(raw.rollovers,3,3,'rollovers').map((p,i)=>circle(p,i,'rollover')),
  flippers:arr(raw.flippers,2,4,'flippers').map(flipper),route};
}
function toTable(p){
 const t=clone(TABLE),q=p.route;
 t.id='foundry-machine';t.revision=2;t.mechanics=clone(p.mechanics);
 t.route={...t.route,id:'foundry-machine-ramp',points:clone(q.points),crest:{...t.route.crest,node:q.crest},
  mouthWidth:q.mouthWidth,wireWidth:q.wireWidth,railRadius:q.railRadius,verticalGravity:q.verticalGravity,
  rollingDrag:q.rollingDrag,wallRestitution:q.wallRestitution};
 t.rails=[...mouthRails(t.route),...clone(protectedRails),...clone(p.rails)];
 for(const k of ['bumpers','targets','rollovers','flippers'])t[k]=clone(p[k]);
 // Practice uses the classic rules plus a repeatable bank objective.
 t.machine={number:9,name:p.name,tagline:'Custom practice machine',theme:clone(p.theme),motif:'lattice',track:'classic',bumperKick:p.bumperKick,
  ramp:'FOUNDRY RAMP',return:'FOUNDRY RETURN',mission:{name:'Foundry bank',description:'Complete a dimension bank',kind:'count',events:['bank'],goal:1,window:3600,points:1000}};
 t.locks={shots:2,radius:12,scoops:[{x:t.rollovers[0].x,y:t.rollovers[0].y}],pockets:[{x:25,y:32},{x:43,y:32}],releases:[{x:49,y:94,vx:1.2,vy:2.4},{x:70,y:93,vx:2.1,vy:2.8}]};
 validateTable(t);
 for(const profile of ['precision','arcade']){
  const {riseSpeed,returnSpeed}=flipperMechanics(profile,t);
  // The kernel derives omega from the difference of two rounded lifts per substep.
  const maxLiftRate=Math.max(riseSpeed,returnSpeed)+SUBSTEPS*Number.EPSILON;
  for(const [i,f] of t.flippers.entries()){
   if(Math.abs(f.active-f.rest)*maxLiftRate>MAX_FLIPPER_OMEGA)
    fail('Flipper '+(i+1)+' exceeds the '+profile+' angular speed limit');
  }
 }
 // Hard minimum on the released lower-bat tips. Swept geometry and
 // shot reachability still need playtest; no universal feasibility claim.
 const [l,r]=t.flippers,tip=f=>[f.x+f.length*Math.cos(f.rest),f.y+f.length*Math.sin(f.rest)];
 const a=tip(l),b=tip(r);
 if(b[0]<=a[0]||Math.hypot(b[0]-a[0],b[1]-a[1])-l.r-r.r<2*t.ballRadius+4)fail('Resting lower flippers block the center drain');
 for(const f of t.flippers)for(let i=0;i<=16;i++){
  const angle=f.rest+(f.active-f.rest)*i/16,x=f.x+f.length*Math.cos(angle),y=f.y+f.length*Math.sin(angle);
  if(x-f.r<12||x+f.r>309||y-f.r<18||y+f.r>462)fail('Flipper sweep leaves playfield');
 }
 const model=buildRouteModel(t);
 for(const n of model.nodes){
  const half=n.halfWidth+t.route.railRadius;
  if(n.x-Math.abs(n.nx)*half<12||n.x+Math.abs(n.nx)*half>309||n.y-Math.abs(n.ny)*half<18||n.y+Math.abs(n.ny)*half>462)fail('Sampled guide leaves playfield');
 }
 return freeze(t);
}
export function compileProject(text){
 const project=normalize(parse(text)),table=toTable(project);
 return freeze({project,table,canonical:JSON.stringify(project),digest:stateDigest(project)});
}
export function loadProject(storage){
 try{const raw=(storage??globalThis.localStorage).getItem(PROJECT_KEY);return raw===null?{text:null,error:null}:{text:compileProject(raw).canonical,error:null};}
 catch(e){return {text:null,error:'Stored project unavailable or invalid: '+e.message};}
}
export function saveProject(text,storage){
 const compiled=compileProject(text);
 try{(storage??globalThis.localStorage).setItem(PROJECT_KEY,compiled.canonical);return true;}catch{return false;}
}
