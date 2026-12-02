// SPDX-License-Identifier: Apache-2.0
// Hand-authored machine variants sharing only the proven outer footprint and shooter.
import {TABLE,validateTable} from './table.js';
import {applyLayout} from './layouts.js';
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){for(const v of Object.values(o))freeze(v);Object.freeze(o);}return o;};
const clone=o=>JSON.parse(JSON.stringify(o));
const designs=[
 {id:'critical-mass',name:'Critical Mass',tagline:'Contain the chain reaction.',theme:['#251d16','#503421','#e5af55'],motif:'reactor',track:'steel',
  bumpers:[[91,120,23],[228,120,23],[158,199,25]],targets:[137,177,217,257,257,217,177,137],flippers:[66,66],gravity:.035,drag:.00015,rail:.85,bat:.72,kick:2.5,
  guides:[[[58,219],[83,239]],[[264,211],[286,196]]],mission:{name:'Critical mass',description:'Strike all three different bumpers',kind:'distinct',events:['bumper'],goal:3,window:1800,points:3600}},
 {id:'circuit-overdrive',name:'Circuit Overdrive',tagline:'Every apex is an opportunity.',theme:['#172033','#263f57','#e9b55c'],motif:'circuit',track:'arcade',
  bumpers:[[82,135,18],[233,103,18],[190,195,19]],targets:[126,165,205,249,270,226,182,136],flippers:[63,63],gravity:.039,drag:.00009,rail:.88,bat:.75,kick:2.3,
  guides:[[[77,218],[109,237]],[[244,224],[268,208]]],mission:{name:'Overdrive',description:'Complete two ascending dimension combinations',kind:'count',events:['sequence'],goal:2,window:3600,points:4800}},
 {id:'orbital-relay',name:'Orbital Relay',tagline:'Complete the next revolution.',theme:['#151c32','#2b4161','#9bcce1'],motif:'orbit',track:'weyl',
  bumpers:[[107,146,18],[217,146,18],[163,213,20]],targets:[142,180,218,256,256,218,180,142],flippers:[67,67],gravity:.029,drag:.00011,rail:.84,bat:.70,kick:2.1,
  guides:[[[73,255],[102,269]],[[248,249],[276,233]]],mission:{name:'Orbital relay',description:'Complete two upper orbits',kind:'count',events:['orbit'],goal:2,window:3600,points:5200}},
 {id:'difference-engine',name:'The Difference Engine',tagline:'Precision in every increment.',theme:['#2a221b','#564331','#e4c58a'],motif:'gear',track:'classic',
  bumpers:[[99,112,19],[220,154,20],[143,213,18]],targets:[130,169,212,254,254,212,169,130],flippers:[65,64],gravity:.031,drag:.00022,rail:.77,bat:.66,kick:1.9,
  guides:[[[62,232],[91,249]],[[248,232],[277,215]]],mission:{name:'Difference engine',description:'Complete two different mirrored target combinations',kind:'distinct',events:['symmetry'],goal:2,window:3600,points:4600}},
 {id:'copper-paula',name:'Copper & Paula',tagline:'Four channels. One rhythm.',theme:['#202a24','#3f5142','#e8a775'],motif:'wave',track:'copper',
  bumpers:[[91,156,20],[231,156,20],[160,108,19]],targets:[141,184,226,266,266,226,184,141],flippers:[68,68],gravity:.032,drag:.00014,rail:.82,bat:.71,kick:2.2,
  guides:[[[69,219],[99,236]],[[243,231],[273,219]]],mission:{name:'Four-channel relay',description:'Trigger all three different upper rollovers',kind:'distinct',events:['rollover'],goal:3,window:2400,points:3900}},
 {id:'machine-dreams',name:'The Machine Dreams',tagline:'Follow the signal through the machine.',theme:['#212039','#453b5a','#d3b4e9'],motif:'signal',track:'last',
  bumpers:[[111,129,20],[222,114,19],[176,205,21]],targets:[145,181,222,262,262,222,181,145],flippers:[66,67],gravity:.030,drag:.00010,rail:.83,bat:.73,kick:2.0,
  guides:[[[65,234],[95,249]],[[249,221],[278,207]]],mission:{name:'Dream sequence',description:'Complete two eligible elevated returns',kind:'count',events:['wire-exit'],goal:2,window:3600,points:6000}},
 {id:'beyond-lattice',name:'Beyond the Lattice',tagline:'Complete the final lattice.',theme:['#14272b','#28525a','#b9dbc3'],motif:'lattice',track:'lattice',
  bumpers:[[86,110,20],[232,128,21],[154,203,23]],targets:[132,174,216,258,258,216,174,132],flippers:[67,66],gravity:.036,drag:.00013,rail:.86,bat:.74,kick:2.4,
  guides:[[[65,223],[98,242]],[[249,235],[278,218]]],mission:{name:'Lattice completion',description:'Hit a target, bumper, orbit and eligible return',kind:'types',events:['target','bumper','orbit','wire-exit'],goal:4,window:3600,points:7200}}
];
function build(d,index){
 const t=clone(TABLE);t.id=d.id;t.revision=1;
 t.bumpers=d.bumpers.map(([x,y,r],id)=>({id,x,y,r,label:['I','II','III'][id]}));
 t.targets=t.targets.map((p,i)=>({...p,y:d.targets[i]}));
 t.flippers=t.flippers.map((f,i)=>({...f,length:d.flippers[i]}));
 Object.assign(t.mechanics,{gravity:d.gravity,rollingDrag:d.drag,railRestitution:d.rail,batRestitution:d.bat});
 for(const [a,b] of d.guides)t.rails.push({a,b,r:2,kind:'rail'});
 t.machine={number:index+2,name:d.name,tagline:d.tagline,theme:d.theme.slice(),motif:d.motif,track:d.track,bumperKick:d.kick,mission:clone(d.mission)};
 return freeze(validateTable(applyLayout(t)));
}
export const TABLES=Object.freeze([TABLE,...designs.map(build)]);
export const TABLE_IDS=Object.freeze(TABLES.map(t=>t.id));
const byId=new Map(TABLES.map(t=>[t.id,t]));
export function getTable(id=TABLE.id){const t=byId.get(id);if(!t)throw RangeError('Unknown table');return t;}
// Practice definitions are bound to individual state objects, not registered
// in the released catalogue or looked up by an untrusted table ID.
const practiceTables=new WeakMap();
export function bindPracticeTable(state,table){
 if(table.id!=='foundry-machine'||!Object.isFrozen(table)||state.tableId!==table.id||practiceTables.has(state))throw Error('Invalid practice table binding');
 practiceTables.set(state,table);return state;
}
export const tableForState=s=>practiceTables.get(s)??getTable(s.tableId);
export const tableName=t=>t.machine?.name??'The Geometry Machine';
