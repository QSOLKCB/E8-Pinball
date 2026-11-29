// SPDX-License-Identifier: Apache-2.0
// Compare broad-phase work on an identical sequence of measured field states.
import {performance} from 'node:perf_hooks';
import os from 'node:os';
import assert from 'node:assert/strict';
import {createGame,stepGame,TABLE} from '../game/core/game.js';
import {capsule} from '../game/core/physics.js';
import {advanceRails} from '../game/core/mechanics.js';
import {shotMap} from '../game/core/mechanics-shots.js';
import {writeFileSync} from 'node:fs';

const frames=[];
let s=createGame();
while(frames.length<30000){
  if(s.phase==='over')s=createGame();
  const mask=s.phase==='shooter' ? (s.chargeTicks<25?4:0) : Math.floor(s.tick/17)%4;
  stepGame(s,mask);
  if(s.phase==='playing' && s.ball.layer==='field') frames.push({...s.ball});
}
const bounds=TABLE.rails.map(({a,b,r})=>[Math.min(a[0],b[0])-r,Math.max(a[0],b[0])+r,
  Math.min(a[1],b[1])-r,Math.max(a[1],b[1])+r]);
function measure(kind){
  let sum=0,candidates=0;
  const start=performance.now();
  for(const f of frames){
    const b={...f};
    if(kind==='swept'){
      advanceRails(b,1/3,TABLE.rails);
    }else{
      b.x+=b.vx/3;b.y+=b.vy/3;
      for(let i=0;i<TABLE.rails.length;i++){
        const [x0,x1,y0,y1]=bounds[i];
        if(kind==='filtered' && (b.x+b.r<x0 || b.x-b.r>x1 || b.y+b.r<y0 || b.y-b.r>y1))continue;
        const r=TABLE.rails[i];
        capsule(b,r.a[0],r.a[1],r.b[0],r.b[1],r.r);candidates++;
      }
    }
    sum+=b.x+b.vy;
  }
  return {elapsedMs:performance.now()-start,sum,candidates};
}
const modes=['naive','filtered','swept'];
for(const name of modes)measure(name);
const modesResult={naive:[],filtered:[],swept:[]};
for(let n=0;n<7;n++){
  const row={};
  for(const name of n%2?modes.toReversed():modes){
    row[name]=measure(name);modesResult[name].push(row[name]);
  }
  assert.equal(row.naive.sum,row.filtered.sum);
}
const samples=shotMap();
const report={platform:process.platform,cpu:os.cpus()[0].model,node:process.version,frames:frames.length,
  repeats:7,contactBenchmark:modesResult,
  shots:samples.map(({side,delay,contact,destination,shotAngle})=>({side,delay,contact,destination,shotAngle}))};
console.log(JSON.stringify(report));
if(process.argv[2]){
  const colour={left:'#f8bd78',right:'#8cddcf'};
  const marks=samples.filter(s=>s.contact && s.destination).map(s=>{
    const x=68+s.destination.x*1.6,y=44+(s.delay-20)*3;
    return '<circle cx="'+x.toFixed(2)+'" cy="'+y+'" r="3" fill="'+colour[s.side]+'"/>';
  }).join('\n');
  let grid='';
  for(let i=0;i<=360;i+=60)grid+='<path d="M'+(68+i*1.6)+' 44v375"/><text x="'+(68+i*1.6)+'" y="440">'+i+'</text>';
  for(let i=20;i<=140;i+=20)grid+='<path d="M68 '+(44+(i-20)*3)+'h576"/><text x="36" y="'+(49+(i-20)*3)+'">'+i+'</text>';
  writeFileSync(process.argv[2],`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 704 492" role="img" aria-label="Flipper timing plotted against the horizontal landing coordinate">
<rect width="704" height="492" fill="#142427"/><style>text{font:13px monospace;fill:#e9e4cf;stroke:none}path{stroke:#35474a;fill:none}</style>
<text x="20" y="23">INPUT DELAY (ticks)</text><text x="432" y="23" style="fill:#f8bd78">● LEFT BAT</text><text x="551" y="23" style="fill:#8cddcf">● RIGHT BAT</text>
${grid}${marks}
<text x="164" y="476">CROSSING POSITION X AT Y = 275 (table units)</text></svg>\n`);
}
