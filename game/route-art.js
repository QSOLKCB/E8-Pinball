// SPDX-License-Identifier: Apache-2.0
import {buildRouteModel,sampleRoute} from './core/route-geometry.js';
const lift=.24;

export function createRouteArt(canvas,table) {
  const model=buildRouteModel(table);
  const sheet=canvas.ownerDocument.createElement('canvas');
  sheet.width=canvas.width;sheet.height=canvas.height;
  const ctx=sheet.getContext('2d');
  ctx.scale(sheet.width/table.width,sheet.height/table.height);
  ctx.lineJoin=ctx.lineCap='round';
  const ramp=model.nodes.filter(p=>p.s<=model.crestS),wire=model.nodes.filter(p=>p.s>=model.crestS);
  function vertex(p,side=0) {
    return [p.x+side*p.nx*p.halfWidth,p.y+side*p.ny*p.halfWidth-p.z*lift];
  }
  function stroke(points,color,width) {
    ctx.beginPath();
    for (const [i,p] of points.entries()) {
      if (i===0)ctx.moveTo(p[0],p[1]);else ctx.lineTo(p[0],p[1]);
    }
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function face(points,color) {
    ctx.beginPath();ctx.moveTo(...points[0]);
    for(const p of points.slice(1))ctx.lineTo(...p);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function pin(x,y,r,fill) {
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  }
  // Wire standoffs and transparent trough permit a clear view of ground shots.
  for (const fraction of [.071,.239,.308,.446,.666,.844,.942]) {
    const p=sampleRoute(model,fraction*model.length),a=vertex(p,-1),b=vertex(p,1);
    stroke([[a[0]+1,a[1]+p.z*lift+2],a,b,[b[0]+1,b[1]+p.z*lift+2]],'#172526',2.7);
    stroke([[a[0]+1,a[1]+p.z*lift+1],a,b],'#bca787',1.1);
    pin(b[0],b[1]+p.z*lift+1,1.7,'#82765f');
  }
  const left=ramp.map(n=>vertex(n,-1)),right=ramp.map(n=>vertex(n,1));
  face([...left,...right.toReversed()],'#1c626a6e');
  for(let i=5;i<ramp.length;i+=6){
    const n=ramp[i];
    stroke([vertex(n,-.84),vertex(n,.82)],'#c0d7b845',.75);
  }
  for(const nodes of [ramp,wire]){
    for (const side of [-1,1]){
      const points=nodes.map(p=>vertex(p,side));
      stroke(points.map(([x,y])=>[x+1.2,y+2.1]),'#071518c9',3);
      stroke(points,'#302d28',3.7);
      stroke(points,nodes===ramp?'#b58c4e':'#96a5a2',2.5);
      stroke(points.map(([x,y])=>[x-.45,y-.45]),nodes===ramp?'#f2d5a0':'#eef4e9',.85);
    }
  }
  for(let i=7;i<wire.length-2;i+=13) {
    const n=wire[i],a=vertex(n,-1),b=vertex(n,1);
    stroke([a,b],'#b8c1baaf',1.15);
  }
  const m=model.nodes[0];
  ctx.save();ctx.translate(m.x,m.y);ctx.rotate(Math.atan2(m.ty,m.tx)+Math.PI/2);
  for (const y of [-4,-10,-16]) {
    stroke([[-3,y+1],[0,y-1.6],[3,y+1]],'#e9d2a5',1.15);
  }
  ctx.font='bold 4.7px monospace';ctx.textAlign='center';
  ctx.fillStyle='#0e2129';ctx.fillRect(-17,4,34,8);
  ctx.fillStyle='#f7d39a';ctx.fillText(table.machine?.ramp??'WEYL ASCENT',0,10);
  ctx.restore();
  const w=wire[Math.floor(wire.length*.55)];
  ctx.save();ctx.translate(w.x,w.y-w.z*lift);ctx.rotate(Math.atan2(w.ty,w.tx)-Math.PI/2);
  ctx.fillStyle='#17252a';ctx.fillRect(-13,-3,26,6);
  ctx.fillStyle='#d8c49c';ctx.font='bold 4.5px monospace';ctx.textAlign='center';ctx.fillText(table.machine?.return??'GOSSET',0,1.7);
  ctx.restore();
  return sheet;
}
export const projectedBallY=b=>b.y-b.z*lift;
