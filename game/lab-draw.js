// SPDX-License-Identifier: Apache-2.0
import {TABLE} from './core/table.js';
import {routeOutline} from './lab-route.js';
import {referenceBall} from './lab-model.js';

const ink={grid:'#213833',hardware:'#647c70',trace:'#bde4d4',prediction:'#74c4cf',amber:'#ffc47e',normal:'#ea9e78'};
const circle=(g,x,y,r)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);};
function line(g,x,y,xx,yy) {g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke();}
function path(g,points) {
  if(!points.length)return;
  g.beginPath();g.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++)g.lineTo(points[i].x,points[i].y);
  g.stroke();
}
function arrow(g,x,y,dx,dy,color) {
  if(![x,y,dx,dy].every(Number.isFinite))return;
  const length=Math.hypot(dx,dy);
  if(length<.2)return;
  g.strokeStyle=color;g.fillStyle=color;g.lineWidth=1.6;
  line(g,x,y,x+dx,y+dy);
  const a=Math.atan2(dy,dx);
  g.beginPath();g.moveTo(x+dx,y+dy);
  g.lineTo(x+dx-4*Math.cos(a-.6),y+dy-4*Math.sin(a-.6));
  g.lineTo(x+dx-4*Math.cos(a+.6),y+dy-4*Math.sin(a+.6));g.closePath();g.fill();
}
const guideLines=new WeakMap();
function edges(route) {
  let lines=guideLines.get(route);
  if(!lines) {
    lines=[-1,1].map(side=>route.nodes.map(p=>({x:p.x+side*p.halfWidth*p.nx,
      y:p.y+side*p.halfWidth*p.ny-p.z*.28})));
    guideLines.set(route,lines);
  }
  return lines;
}
function rail(g,r) {
  g.lineWidth=2*r.r+1;g.lineCap='round';g.strokeStyle=ink.hardware;
  line(g,...r.a,...r.b);
  g.lineWidth=.75;g.strokeStyle='#0c1b17';line(g,...r.a,...r.b);
}

export function drawExperiment(canvas,exp,predicted=[],map=[]) {
  const g=canvas.getContext('2d'), w=360, h=exp.bench?270:TABLE.height;
  const scale=Math.min(canvas.width/(w+12),canvas.height/(h+12));
  g.setTransform(1,0,0,1,0,0);g.fillStyle='#0c1817';g.fillRect(0,0,canvas.width,canvas.height);
  g.translate((canvas.width-w*scale)/2,(canvas.height-h*scale)/2);g.scale(scale,scale);
  g.lineWidth=.5;g.strokeStyle=ink.grid;
  for(let x=0;x<=w;x+=20)line(g,x,0,x,h);
  for(let y=0;y<=h;y+=20)line(g,0,y,w,y);
  g.lineWidth=1;g.strokeStyle='#567369';g.strokeRect(0,0,w,h);
  for(const r of exp.bench?exp.rails:TABLE.rails)rail(g,r);
  if(!exp.bench) {
    for (const part of [...TABLE.bumpers,...TABLE.targets,...TABLE.rollovers]) {
      g.lineWidth=1.2;g.strokeStyle=ink.hardware;circle(g,part.x,part.y,part.r);g.stroke();
    }
    const route=routeOutline();
    if(route) {
      g.strokeStyle='#8facad';g.setLineDash([4,3]);g.lineWidth=.9;
      for(const points of edges(route))path(g,points);
      g.setLineDash([]);
    }
    for(const f of exp.state.flippers) {
      g.lineWidth=2*f.r;g.strokeStyle='#b89c70';line(g,f.x,f.y,f.tx,f.ty);
      g.fillStyle='#11201e';circle(g,f.x,f.y,2.8);g.fill();
      if(f.omega)arrow(g,f.tx,f.ty,-(f.ty-f.y)*f.omega*4,(f.tx-f.x)*f.omega*4,ink.prediction);
    }
  }
  for(const shot of map) {
    if(!shot.contact || !shot.destination)continue;
    g.lineWidth=.55;g.strokeStyle=shot.side==='left'?'#bc925477':'#57bcc177';
    line(g,shot.contact.x,shot.contact.y,shot.destination.x,shot.destination.y);
    circle(g,shot.destination.x,shot.destination.y,1.3);g.stroke();
  }
  g.lineWidth=1.5;g.strokeStyle=ink.trace;path(g,exp.trail);
  g.lineWidth=1;g.strokeStyle=ink.prediction;g.setLineDash([3,3]);path(g,predicted);g.setLineDash([]);
  const b=exp.state.ball;
  const c=exp.lastContact;
  if(c && exp.ticks-c.tick < exp.hz && Number.isFinite(c.x+c.y)) {
    const contactY=c.y-(c.z||0)*.28;
    g.fillStyle=ink.normal;circle(g,c.x,contactY,2);g.fill();
    arrow(g,c.x,contactY,c.nx*23,c.ny*23,ink.normal);
    arrow(g,c.x,contactY,c.jx*3,c.jy*3,ink.amber);
  }
  if(b.z>0) {
    g.strokeStyle='#537568';circle(g,b.x,b.y,b.r);g.stroke();
    g.strokeStyle=ink.prediction;line(g,b.x,b.y,b.x,b.y-b.z*.28);
  }
  const y=b.y-(b.z||0)*.28;
  g.fillStyle=b.z>0?'#9ae9ea':ink.amber;circle(g,b.x,y,b.r);g.fill();
  g.fillStyle='#fff4d8';circle(g,b.x-1,y-1,1.2);g.fill();
  arrow(g,b.x,y,b.vx*3.5,b.vy*3.5,ink.prediction);
  const analytic=referenceBall(exp);
  if(analytic) {
    g.strokeStyle='#e5c0ef';g.lineWidth=1;circle(g,analytic.x,analytic.y,b.r+3);g.stroke();
  }
}
