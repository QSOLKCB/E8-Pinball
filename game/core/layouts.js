// SPDX-License-Identifier: Apache-2.0
// Surveyed revision-2 playfields. Ground obstacles and moving bats use these
// coordinates directly; the guide is a genuine per-table 3D centreline.
import {mouthRails} from './route-geometry.js';

const layouts={
 'critical-mass':{
  character:'Central reactor lift, five-pop cluster, wide drain',ramp:'REACTOR LIFT',return:'COOLANT',width:42,wire:24,
  points:[[165,310,0],[165,294,0],[166,258,6],[160,213,18],[154,166,32],[171,128,42],[213,126,42],[254,156,36],[275,210,28],[267,268,16],[230,316,6],[207,348,0],[200,365,0]],crest:6,
  bumpers:[[83,120,17],[235,114,17],[153,174,19],[103,200,15],[213,216,15]],
  rollovers:[[53,73,17],[269,72,17],[160,48,17]],
  left:[[37,300],[80,350],[48,333]],right:[[282,300],[242,350],[271,332]],
  returns:[[[29,354],[44,397],[91,415]],[[293,354],[277,397],[251,415]]],
  bats:[[91,415,64,0],[251,415,64,1]],islands:[[[139,249],[151,249]],[[181,249],[193,249]]],
  locks:{shots:3,radius:15,scoops:[{x:160,y:48}],pockets:[{x:25,y:32},{x:43,y:32}],releases:[{x:51,y:94,vx:1.5,vy:2.7},{x:274,y:96,vx:-1.5,vy:2.7}]}
 },
 'circuit-overdrive':{
  character:'Left-hand speed ramp, right inlane, upper-right flipper',ramp:'APEX RAMP',return:'PIT LANE',width:34,wire:21,
  points:[[117,304,0],[108,289,0],[92,250,6],[67,210,15],[55,164,26],[73,120,35],[118,91,38],[179,91,35],[236,129,30],[267,190,22],[259,258,13],[237,312,6],[216,349,0],[212,366,0]],crest:6,
  bumpers:[[86,132,19],[204,142,18],[165,209,18]],
  rollovers:[[54,79,16],[277,81,16],[157,44,16]],
  left:[[35,294],[80,346],[51,327]],right:[[290,285],[247,344],[273,323]],
  returns:[[[30,344],[45,388],[99,415]],[[291,341],[276,389],[243,415]]],
  bats:[[99,415,65,0],[243,415,63,1],[266,254,42,1]],islands:[[[126,223],[148,238]],[[219,191],[245,203]]],
  locks:{shots:2,radius:13,scoops:[{x:54,y:79},{x:277,y:81}],pockets:[{x:25,y:32},{x:43,y:32}],releases:[{x:60,y:96,vx:1.8,vy:3.3},{x:272,y:98,vx:-1.8,vy:3.3}]}
 },
 'orbital-relay':{
  character:'Long high horseshoe, split orbit lanes, two central pops',ramp:'ORBIT INJECT',return:'REENTRY',width:38,wire:23,
  points:[[244,303,0],[249,286,0],[263,242,7],[276,194,20],[274,138,34],[249,97,46],[195,77,48],[133,78,46],[80,104,40],[55,155,32],[50,218,24],[64,275,14],[85,322,7],[113,355,0],[122,370,0]],crest:6,
  bumpers:[[113,159,23],[207,167,23]],
  rollovers:[[46,91,17],[275,93,17],[159,50,18]],
  left:[[43,281],[93,341],[58,320]],right:[[277,307],[236,360],[266,340]],
  returns:[[[30,346],[47,394],[103,418]],[[291,361],[277,403],[239,418]]],
  bats:[[103,418,65,0],[239,418,65,1]],islands:[[[87,231],[111,249]],[[212,241],[240,217]]],
  locks:{shots:2,radius:14,scoops:[{x:46,y:91},{x:275,y:93}],pockets:[{x:25,y:32},{x:43,y:32}],releases:[{x:48,y:112,vx:1.0,vy:2.5},{x:273,y:114,vx:-1.0,vy:2.5}]}
 },
 'difference-engine':{
  character:'Diagonal gear transfer, upper-left auxiliary bat, narrow return',ramp:'GEAR TRAIN',return:'REGISTER',width:31,wire:19,
  points:[[126,309,0],[139,295,0],[164,265,7],[201,230,17],[231,186,27],[222,145,35],[188,119,39],[147,128,36],[117,166,31],[129,208,25],[171,246,19],[205,284,12],[215,326,5],[208,350,0],[203,365,0]],crest:6,
  bumpers:[[87,110,18],[235,113,17],[96,199,18],[248,203,18]],
  rollovers:[[57,82,15],[266,82,15],[153,48,16]],
  left:[[38,297],[86,353],[53,330]],right:[[282,299],[236,352],[271,333]],
  returns:[[[32,349],[49,397],[108,418]],[[290,349],[273,397],[234,418]]],
  bats:[[108,418,62,0],[234,418,62,1],[57,257,38,0]],islands:[[[157,186],[173,186]],[[146,230],[162,245]]],
  locks:{shots:3,radius:14,scoops:[{x:57,y:82},{x:266,y:82}],pockets:[{x:25,y:32},{x:43,y:32}],releases:[{x:64,y:102,vx:1.4,vy:2.6},{x:260,y:103,vx:-1.4,vy:2.6}]}
 },
 'copper-paula':{
  character:'Four-pop sound bank, curved same-side feed, broad lower bats',ramp:'COPPER BUS',return:'PAULA',width:40,wire:25,
  points:[[230,316,0],[213,301,0],[174,271,6],[132,243,15],[94,202,25],[79,159,34],[109,127,36],[160,126,34],[207,153,28],[238,197,22],[246,246,16],[233,293,9],[205,342,0],[198,363,0]],crest:6,
  bumpers:[[83,139,18],[237,139,18],[139,181,16],[185,181,16]],
  rollovers:[[43,82,18],[279,72,17],[159,49,18]],
  left:[[39,304],[79,350],[54,333]],right:[[283,303],[243,349],[269,330]],
  returns:[[[30,352],[45,392],[94,412]],[[293,351],[277,392],[248,412]]],
  bats:[[94,412,70,0],[248,412,70,1]],islands:[[[116,215],[145,215]],[[177,215],[205,215]]],
  locks:{shots:2,radius:14,scoops:[{x:43,y:82},{x:279,y:72}],pockets:[{x:25,y:32},{x:43,y:32}],releases:[{x:48,y:106,vx:1.2,vy:2.8},{x:270,y:95,vx:-1.2,vy:2.8}]}
 },
 'machine-dreams':{
  character:'Left return loop, asymmetric slings, two upper auxiliary bats',ramp:'DREAM LOOP',return:'SIGNAL',width:36,wire:22,
  points:[[91,297,0],[99,281,0],[120,239,7],[142,194,20],[170,151,31],[211,123,40],[248,139,43],[263,180,38],[241,222,31],[198,247,24],[153,266,17],[125,303,9],[136,342,0],[148,362,0]],crest:6,
  bumpers:[[97,125,18],[228,110,19],[191,207,18]],
  rollovers:[[47,79,16],[272,76,16],[143,48,17]],
  left:[[38,315],[79,362],[48,341]],right:[[286,273],[237,330],[267,303]],
  returns:[[[30,365],[44,401],[96,419]],[[294,337],[279,385],[246,419]]],
  bats:[[96,419,65,0],[246,419,66,1],[60,228,34,0],[267,259,35,1]],islands:[[[131,104],[151,119]],[[191,289],[219,303]]],
  locks:{shots:2,radius:14,scoops:[{x:143,y:48}],pockets:[{x:25,y:32},{x:43,y:32}],releases:[{x:53,y:99,vx:1.4,vy:2.5},{x:274,y:96,vx:-1.4,vy:2.5}]}
 },
 'beyond-lattice':{
  character:'Central branching ground lanes, crossing high guide, staggered bats',ramp:'LATTICE LIFT',return:'CONVERGE',width:33,wire:20,
  points:[[162,317,0],[162,300,0],[151,260,7],[112,222,19],[75,178,33],[83,127,44],[138,95,50],[206,105,47],[254,151,40],[270,213,31],[244,261,23],[199,286,15],[145,305,9],[104,345,0],[98,364,0]],crest:6,
  bumpers:[[88,117,19],[232,120,20],[169,195,20],[114,248,14]],
  rollovers:[[53,80,16],[274,85,16],[158,51,17]],
  left:[[37,289],[86,351],[53,325]],right:[[285,314],[245,363],[273,344]],
  returns:[[[29,345],[44,393],[98,416]],[[293,367],[279,406],[243,422]]],
  bats:[[98,416,66,0],[243,422,65,1]],islands:[[[128,153],[143,165]],[[190,154],[205,143]],[[208,239],[232,252]],[[137,279],[147,286]]],
  locks:{shots:3,radius:14,scoops:[{x:53,y:80},{x:274,y:85}],pockets:[{x:25,y:32},{x:43,y:32}],releases:[{x:52,y:101,vx:1.4,vy:2.9},{x:269,y:105,vx:-1.4,vy:2.9}]}
 }
};
const path=(points,kind='rail')=>points.slice(1).map((b,i)=>({a:points[i],b,r:2,kind}));
export function applyLayout(t){
 const d=layouts[t.id];if(!d)throw Error('Missing physical layout '+t.id);
 t.revision=2;
 t.route={...t.route,id:t.id+'-ramp',points:d.points,crest:{...t.route.crest,node:d.crest},mouthWidth:d.width,wireWidth:d.wire};
 // Retain outer enclosure and shooter divider, replace all old lower returns
 // and slings, and remove the earlier cosmetic-scale guide additions.
 const exterior=t.rails.slice(2).filter(r=>r.kind==='divider'||r.kind==='rail').slice(0,12);
 // Explicitly keep the original 7 upper/right and 3 left outer segments
 // and the two divider segments; all are in the first 12 after mouth shoes.
 t.rails=[...mouthRails(t.route),...exterior,...d.returns.flatMap(p=>path(p,'return'))];
 for(const tri of [d.left,d.right]){
  t.rails.push(...path(tri.slice(0,2),'sling'),...path([tri[1],tri[2],tri[0]],'return'));
 }
 for(const [a,b] of d.islands)t.rails.push({a,b,r:2,kind:'rail'});
 t.bumpers=d.bumpers.map(([x,y,r],id)=>({id,x,y,r,label:['I','II','III','IV','V'][id]}));
 t.rollovers=d.rollovers.map(([x,y,r],id)=>({id,x,y,r,label:['L','R','Ω'][id]}));
 t.flippers=d.bats.map(([x,y,length,control],i)=>({x,y,length,r:i<2?6:5,rest:control?Math.PI-.46:.46,active:control?Math.PI+.57:-.57,control}));
 t.locks=d.locks;
 t.machine.character=d.character;t.machine.ramp=d.ramp;t.machine.return=d.return;
 if(t.id==='critical-mass')t.machine.mission.description='Strike three different reactor bumpers';
 return t;
}
