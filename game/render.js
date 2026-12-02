// SPDX-License-Identifier: Apache-2.0
// Geometry Machine's original playfield print and physical hardware, in table units.
// Cache the printed field, static rails and dormant caps together at display resolution.
import {createRouteArt,projectedBallY} from './route-art.js';
import {lockGeometry,multiStatus} from './core/multiball.js';
const TAU = 2 * Math.PI;

function line(ctx, points, color, width = 1, close = false) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  if (close) ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function polygon(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function disc(ctx, x, y, r, fill, border, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (border) { ctx.strokeStyle = border; ctx.lineWidth = width; ctx.stroke(); }
}
function ellipse(ctx, x, y, rx, ry, tilt, color, width) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, tilt, 0, TAU);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}
function print(ctx, value, x, y, size, fill, face = 'bold monospace', align = 'center') {
  const split = face.lastIndexOf(' ');
  ctx.font = face.slice(0,split) + ' ' + size + 'px ' + face.slice(split+1);
  ctx.textAlign = align;
  ctx.fillStyle = fill;
  ctx.fillText(value, x, y);
}
function fillBox(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x,y,w,h);
}
function linear(ctx, x1, y1, x2, y2, stops) {
  const grad = ctx.createLinearGradient(x1,y1,x2,y2);
  for (const [pos,color] of stops) grad.addColorStop(pos,color);
  return grad;
}
function radial(ctx, x, y, radius, stops) {
  const grad = ctx.createRadialGradient(x,y,0,x,y,radius);
  for (const [pos,color] of stops) grad.addColorStop(pos,color);
  return grad;
}
function bolt(ctx, x, y, r = 2.5) {
  disc(ctx,x+.5,y+1,r+.6,'#111817');
  disc(ctx,x,y,r,linear(ctx,x-r,y-r,x+r,y+r,[[0,'#f6ecd3'],[.35,'#afb1a0'],[.6,'#4d584e'],[1,'#bbbbab']]));
  line(ctx,[[x-r*.55,y+r*.55],[x+r*.55,y-r*.55]],'#303733',r*.46);
}
function crest(ctx,x,y,scale,color) {
  // Two stencilled characters share the same cuts as the cabinet nameplate.
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.transform(1,0,-.19,1,0,0);
  polygon(ctx,[[-25,-12],[-5,-12],[-5,-7],[-19,-7],[-19,-3],[-8,-3],[-8,2],[-19,2],[-19,7],[-5,7],[-5,12],[-25,12]],color);
  const outline = new Path2D('M1 -12H19L23 -8V-3L20 0L23 3V8L19 12H1L-2 9V3L1 0L-2 -3V-9ZM4 -7V-3H17V-7ZM4 3V7H17V3Z');
  ctx.fillStyle=color;ctx.fill(outline,'evenodd');ctx.restore();
}
function arrow(ctx,x,y,angle,color,scale = 1) {
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);
  polygon(ctx,[[-5,4],[0,-5],[5,4],[0,1]],color);
  ctx.restore();
}

function centralPlate(ctx) {
  const x=160,y=246;
  ctx.save();ctx.translate(x,y);
  for(const [size,color,width] of [[85,'#18242a',7],[80,'#9b8764',1],[75,'#6c877c',1],[69,'#c2ab76',1.6]]) {
    disc(ctx,0,0,size,null,color,width);
  }
  for(let i=0;i<120;i++) {
    const a=i*TAU/120, outer=79, inner=i%10===0?71:i%5===0?74:77;
    line(ctx,[[Math.cos(a)*inner,Math.sin(a)*inner],[Math.cos(a)*outer,Math.sin(a)*outer]],i%5===0?'#cfb98c':'#93a297',.8);
  }
  const rosette = Array.from({length:24},(_,i)=>[Math.cos(i*TAU/24)*61,Math.sin(i*TAU/24)*61]);
  polygon(ctx,rosette,radial(ctx,-11,-15,86,[[0,'#46766d'],[.55,'#244e53'],[1,'#122d39']]));
  for(let i=0;i<24;i++){
    for(const k of [4,7,10]) line(ctx,[rosette[i],rosette[(i+k)%24]],k===7?'#d5ba82a6':'#9ac1ad77',.57);
    disc(ctx,...rosette[i],1.3,'#e2ca97');
  }
  ellipse(ctx,-1,1,91,26,-.48,'#b9a771',1.2);
  ellipse(ctx,-1,1,93,28,-.48,'#697e71',.7);
  disc(ctx,0,0,36,'#162e33','#d8c594',1.1);
  disc(ctx,0,0,32,null,'#668e80',.6);
  crest(ctx,1,0,1.02,'#f6dfac');
  print(ctx,'L A T T I C E',0,20,4,'#c4bc9d');
  ctx.restore();
  const ribbon=[ [64,293],[106,289],[207,289],[255,293],[238,302],[247,308],[198,303],[121,303],[74,309],[81,301] ];
  polygon(ctx,ribbon,'#152b2d');line(ctx,ribbon,'#b59c72',1,true);
  print(ctx,'G E O M E T R Y   M A C H I N E',159,299.7,7.4,'#efd8a7');
}

function paintField(ctx, table) {
  const {width:w,height:h}=table;
  fillBox(ctx,0,0,w,h,linear(ctx,0,0,w,h,[[0,'#121b2f'],[.18,'#233e4a'],[.46,'#1c3747'],[.78,'#1a293b'],[1,'#111e22']]));
  // Deliberately repeatable ink speckle. This sequence belongs only to the print.
  let grain=707;
  function random(){grain=(Math.imul(grain,1664525)+1013904223)>>>0;return grain/4294967296;}
  for(let i=0;i<7600;i++){
    const x=random()*w,y=random()*h;
    fillBox(ctx,x,y,.3+random()*.8,.5,random()>.5?'#e5ddad24':'#030d1c2b');
  }
  // Broad enamel orbits curve through the three powered pops.
  ctx.save();ctx.beginPath();ctx.rect(13,19,294,376);ctx.clip();
  const colors=['#aa754c','#c9aa72','#122a32','#90a697','#557c78','#234348','#b89566'];
  for(let i=0;i<7;i++){
    ctx.beginPath();ctx.moveTo(8,236+i*4);ctx.bezierCurveTo(57,201,42,32+i*3,158,36+i*1.8);
    ctx.bezierCurveTo(261,35+i*3,265,99,306,139+i*5);
    ctx.strokeStyle=colors[i];ctx.lineWidth=i===0?6:2;ctx.stroke();
  }
  for(const side of [-1,1]) {
    ctx.save();ctx.translate(160,0);ctx.scale(side,1);
    const wing=[[141,127],[129,148],[105,175],[75,207],[69,232],[94,214],[122,188],[140,181]];
    polygon(ctx,wing,'#32605e');line(ctx,wing,'#a19069',1,true);
    for(let i=0;i<7;i++)line(ctx,[[138,145+i*6],[94,195+i*4],[76,220+i*3]],i%2?'#dec294':'#6a9689',i%2?.9:1.5);
    for(let j=0;j<3;j++){
      ctx.beginPath();ctx.moveTo(41+j*4,182);ctx.bezierCurveTo(133+j*3,235,151,286,107+j*3,333);
      ctx.strokeStyle=j===0?'#bfaa7c':'#77988c';ctx.lineWidth=j===0?2.2:1;ctx.stroke();
    }
    ctx.restore();
  }
  // Lower field grid converges toward the central insert.
  for(let x=-150;x<500;x+=20)line(ctx,[[160,294],[x,445]],'#69877877',.6);
  for(let i=0;i<11;i++){
    const y=306+i*7+i*i*.65;
    line(ctx,[[10,y],[310,y]],'#69877877',.6);
  }
  ctx.restore();
  // Header badge and sunburst behind top hairpin.
  polygon(ctx,[[66,28],[119,5],[257,5],[292,24],[255,32],[126,32]],'#152629');
  line(ctx,[[59,28],[118,9],[254,9],[287,22]],'#bda675',.8);
  print(ctx,'G O S S E T   O R B I T',190,13,6.7,'#f2d7a1');
  for(let i=0;i<38;i++){
    const x=39+(i*73)%244,y=51+(i*103)%324;
    if(i%4===0){line(ctx,[[x-2,y],[x+2,y]],'#e2d7af',.65);line(ctx,[[x,y-2],[x,y+2]],'#e2d7af',.65);}
    else disc(ctx,x,y,.7,'#d3cdac');
  }
  // Overprinted trajectory charts: flat ink beneath the steel, with registration ticks.
  for(const [cx,cy,rot] of [[105,113,-.35],[214,113,.35]]) {
    ctx.save();ctx.translate(cx,cy);ctx.rotate(rot);
    ellipse(ctx,0,0,43,29,0,'#ccb486',.8);
    ellipse(ctx,0,0,46,31,0,'#8aa59a',.6);
    for(let i=0;i<44;i++) {
      const a=i*TAU/44;
      line(ctx,[[Math.cos(a)*50,Math.sin(a)*35],[Math.cos(a)*(i%4?48:45),Math.sin(a)*(i%4?33:30)]],i%4?'#7f998f':'#e1c397',i%4?.6:1.1);
    }
    ctx.restore();
  }
  for(const side of [-1,1]){
    ctx.save();ctx.translate(160,0);ctx.scale(side,1);
    polygon(ctx,[[3,152],[17,127],[64,79],[69,77],[46,111]],'#ab7956');
    line(ctx,[[5,149],[20,127],[66,80]],'#efd2a0',1.1);
    line(ctx,[[10,150],[31,120],[68,82]],'#6d8c80',1.2);
    ctx.restore();
  }
  centralPlate(ctx);
  for(const [x,angle] of [[48,-.52],[267,.48]]) {
    for(let i=0;i<3;i++)arrow(ctx,x+i*(x<150?2:-2),261-i*8,angle,'#b8905b',.78);
  }
  // Shooter well, graduated power strip, spring bed and return lanes.
  fillBox(ctx,312,110,36,368,linear(ctx,312,0,349,0,[[0,'#101b1c'],[.16,'#485952'],[.28,'#27383a'],[.65,'#1a2c30'],[.87,'#61716a'],[1,'#152429']]));
  for(let i=0;i<7;i++)arrow(ctx,331,125+i*15,0,'#91a392',.7);
  ctx.save();ctx.translate(333,264);ctx.rotate(-Math.PI/2);print(ctx,'S K I L L   S H O T',0,0,7,'#c1ba99');ctx.restore();
  for(const [x,a] of [[29,-.16],[292,.13]]){
    ctx.save();ctx.translate(x,369);ctx.rotate(a);print(ctx,'OUT',0,0,5,'#d1b583');ctx.restore();
  }
  for(const [sx,dir] of [[43,1],[279,-1]]){
    ctx.save();ctx.translate(sx,289);ctx.scale(dir,1);
    const face=[[0,0],[45,66],[11,43]];
    polygon(ctx,face,'#b9804e');line(ctx,face,'#ead6ae',1,true);
    polygon(ctx,[[5,12],[33,53],[15,40]],'#405b52');
    for(let i=0;i<3;i++)line(ctx,[[10+i*4,25+i*5],[15+i*5,38+i*4]],'#edc58e',.8);
    ctx.restore();
  }
  // Credited typography is printed on the return apron, clear of the flippers.
  polygon(ctx,[[0,413],[43,445],[116,460],[176,462],[252,458],[307,437],[307,494],[0,494]],'#172825');
  line(ctx,[[1,415],[44,447],[116,462],[176,464],[253,460],[307,439]],'#bca87c',2);
  for(let i=0;i<10;i++)line(ctx,[[8+i*3,446+i*.7],[8+i*3,482]],'#475246',1);
  for(let i=0;i<10;i++)line(ctx,[[295-i*3,456+i*.5],[295-i*3,482]],'#475246',1);
  fillBox(ctx,104,478,111,11,'#af9c75');fillBox(ctx,105,479,109,9,'#253832');
  print(ctx,'Q S O L   •   I M C',160,486,5.8,'#d6c7a1');
  for(const [x,y] of [[7,8],[350,8],[7,486],[350,486],[45,465],[273,466]])bolt(ctx,x,y);
}
// Thematic screenprints use the same table definition as the solver.
function paintMachineField(ctx,t){
  const m=t.machine,[dark,mid,accent]=m.theme;
  fillBox(ctx,0,0,t.width,t.height,linear(ctx,0,0,360,494,[[0,dark],[.5,mid],[1,dark]]));
  ctx.save();ctx.beginPath();ctx.rect(13,19,294,390);ctx.clip();
  for(let i=0;i<30;i++){const y=24+i*13;line(ctx,[[15,y],[307,y]],accent+'20',.6);}
  ctx.save();ctx.translate(161,245);
  if(m.motif==='reactor'){
    for(let i=1;i<=7;i++)disc(ctx,0,0,i*12,null,accent,i%2?1.4:.6);
    for(let i=0;i<12;i++){const a=i*TAU/12;line(ctx,[[Math.cos(a)*20,Math.sin(a)*20],[Math.cos(a)*89,Math.sin(a)*89]],accent+'80',2);}
  }else if(m.motif==='circuit'){
    for(let i=0;i<8;i++){const x=-100+i*24;line(ctx,[[x,-105],[x,-44],[x+22,-20],[x+22,63],[x+5,100]],accent,i%2?2:.75);}
  }else if(m.motif==='orbit'){
    for(let i=0;i<8;i++)ellipse(ctx,0,0,97,24+i*6,i*.38,accent+'a0',1.1);
  }else if(m.motif==='gear'){
    for(const [x,y,r] of [[-35,-23,46],[40,28,38],[7,80,25]]){
      const teeth=Array.from({length:48},(_,i)=>{const a=i*TAU/48,q=r-(i%4<2?0:5);return [x+Math.cos(a)*q,y+Math.sin(a)*q];});
      polygon(ctx,teeth,dark);line(ctx,teeth,accent,1.7,true);disc(ctx,x,y,r*.48,null,accent,1.1);
    }
  }else if(m.motif==='wave'){
    for(let lane=0;lane<4;lane++){
      const pts=Array.from({length:81},(_,i)=>[-120+i*3,-57+lane*37+Math.sin(i*.23+lane)*13]);
      line(ctx,pts,accent,1.8);
    }
  }else if(m.motif==='signal'){
    for(let i=0;i<9;i++){
      const x=-108+i*27;line(ctx,[[x,-100],[x,-52],[x+8,-52],[x+8,48],[x-5,48],[x-5,95]],accent+'a0',1.3);disc(ctx,x+8,0,3.5,accent);
    }
  }else{
    const pts=Array.from({length:16},(_,i)=>[Math.cos(i*TAU/16)*91,Math.sin(i*TAU/16)*91]);
    for(let i=0;i<pts.length;i++)for(const k of [1,5,7])line(ctx,[pts[i],pts[(i+k)%pts.length]],accent+'90',.7);
  }
  ctx.restore();ctx.restore();
  fillBox(ctx,64,276,194,18,dark);line(ctx,[[64,276],[258,276],[258,294],[64,294]],accent,1,true);
  print(ctx,m.name.toUpperCase(),161,287,8,accent);
  fillBox(ctx,312,110,36,368,linear(ctx,312,0,349,0,[[0,dark],[.35,mid],[.8,'#65716a'],[1,dark]]));
  for(let i=0;i<7;i++)arrow(ctx,331,125+i*15,0,accent,.7);
  polygon(ctx,[[0,413],[43,445],[116,460],[176,462],[252,458],[307,437],[307,494],[0,494]],dark);
  print(ctx,'Q S O L   •   I M C   /   0'+m.number,160,486,6,accent);
  print(ctx,m.mission.name.toUpperCase(),160,17,7,accent);
}

function rail(ctx,segment) {
  const [x,y]=segment.a,[xx,yy]=segment.b;
  const norm=Math.hypot(xx-x,yy-y),nx=(yy-y)/norm,ny=(x-xx)/norm;
  const stroke=(offset,dy,color,width)=>line(ctx,[[x+offset*nx,y+offset*ny+dy],[xx+offset*nx,yy+offset*ny+dy]],color,width);
  ctx.lineCap='round';
  stroke(0,3,'#071113cb',segment.r*2+2.8);
  stroke(0,0,'#091518',segment.r*2+2);
  const rubber=segment.kind==='sling';
  stroke(0,0,rubber?'#ab622f':'#52635c',segment.r*2+.5);
  stroke(-.8,-.4,rubber?'#ffd29c':'#e6e8c9',1.5);
  stroke(1.1,.3,rubber?'#bc804c':'#89998d',.65);
}

function cap(ctx,part,hot = false) {
  const {x,y,r,label}=part;
  disc(ctx,x+1.7,y+4,r+5,'#071419ac');
  disc(ctx,x,y+1,r+3.6,'#7e725d','#111b1c',1.8);
  disc(ctx,x,y,r+1.4,linear(ctx,x-r,y-r,x+r,y+r,[[0,'#f6edc9'],[.31,'#7e9185'],[.54,'#41504b'],[.81,'#b4b8a5'],[1,'#666f61']]));
  disc(ctx,x,y,r-1,'#323d35');
  const gold=part.id===1;
  const colors=hot?['#fff9d6','#ffe898','#f4b95c']:gold?['#fae7ad','#deb773','#a9784f']:['#ffd3a3','#e8ad79','#af704e'];
  disc(ctx,x,y,r-2.7,radial(ctx,x-r*.3,y-r*.42,r*1.65,[[0,colors[0]],[.58,colors[1]],[.83,colors[2]],[1,'#564937']]),'#ae7e51',1);
  for(let i=0;i<12;i++){
    const angle=i*TAU/12;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    polygon(ctx,[[-1.2,-r+4],[0,-r+7.8],[1.2,-r+4]],'#785c45');
    ctx.restore();
  }
  disc(ctx,x,y,r*.61,'#29433f','#f4e3ad',1.1);
  disc(ctx,x,y,r*.48,null,'#9aab91',.7);
  print(ctx,label,x,y+3.9,10.5,'#fbebc6','bold Georgia');
  line(ctx,[[x-r*.65,y-r*.52],[x-r*.45,y-r*.70],[x-r*.15,y-r*.8]],'#fff0bd',1.3);
}
function target(ctx,p,on) {
  const mirror=p.x>180?-1:1;
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(mirror,1);
  fillBox(ctx,-5,-p.r-1,10,2*p.r+3,'#101e22');
  fillBox(ctx,-4,-p.r,8,2*p.r,on?'#f4c578':'#c8aa7a');
  fillBox(ctx,3,-p.r,2,2*p.r,on?'#fff5c1':'#f1dbc1');
  const shape=[[9,0],[15,-6],[24,-6],[27,0],[24,6],[15,6]];
  polygon(ctx,shape,on?'#ecd099':'#355557');line(ctx,shape,on?'#fcf2b9':'#a5a58a',.8,true);
  ctx.scale(mirror,1);
  print(ctx,p.label,mirror*18.4,2.8,8,on?'#202f2b':'#efe5c8');
  ctx.restore();
}
function insert(ctx,x,y,on,number) {
  disc(ctx,x,y,5.8,'#182626','#ab9e7d',.8);
  disc(ctx,x,y,4.6,on?'#edc481':'#40594e');
  print(ctx,String(number),x,y+2,5.4,on?'#352f23':'#b9c4a3');
}
function printHardware(ctx,t){
  for(const p of t.rollovers){
    disc(ctx,p.x,p.y,9.2,'#172e31','#a6a88c',.9);
    disc(ctx,p.x,p.y,7.1,'#54796b','#c6b58b',.6);
    print(ctx,p.label,p.x,p.y+3,8,'#f3e2b5');
    for(const off of [-1,1])line(ctx,[[p.x+off*12,p.y-4],[p.x+off*12,p.y+4]],'#d3c8a4',1);
  }
  for(const s of t.rails)rail(ctx,s);
  const g=t.shooter.gate;
  ctx.save();ctx.setLineDash([3,1]);line(ctx,[g.a,g.b],'#a9b9a391',1);ctx.restore();
  const mounts=t.machine?t.rails.filter(r=>r.kind==='sling'||r.kind==='return').map(r=>r.a):[[12,129],[309,112],[44,392],[280,391],[43,289],[88,355],[279,289],[237,355],[33,343],[289,343]];
  for(const [x,y] of mounts)bolt(ctx,x,y,3.4);
  for(const p of t.targets)target(ctx,p,false);
  for(const p of t.bumpers)cap(ctx,p);
  print(ctx,'D I M E N S I O N S',161,332,5.7,'#e4d0a1');
  for(let i=0;i<8;i++){
    const a=(i-3.5)*.26;
    insert(ctx,161+Math.sin(a)*70,345+(1-Math.cos(a))*39,false,i+1);
  }
  for(let i=0;i<3;i++)arrow(ctx,161,367+i*7,0,'#d5ae71',.55);
  print(ctx,'S H O O T   A G A I N',161,396,5.2,'#c6c59e');
  // Paired red/green meter ticks and brackets are readable without hue alone.
  fillBox(ctx,322,314,17,96,'#112026');
  for(let i=0;i<20;i++){
    const inBand=i>=8&&i<=12;
    fillBox(ctx,323,406-i*4.55,inBand?13:i%5===0?11:8,2,inBand?'#a7d5b3':'#a59373');
  }
  const top=407-.62*91,bottom=407-.42*91;
  line(ctx,[[338,top],[341,top],[341,bottom],[338,bottom]],'#d6eeca',1.2);
  print(ctx,'POWER',330,420,5,'#dec89f');
  for(const [x,y] of [[98,447],[241,447]]){
    ctx.save();ctx.translate(x,y);ctx.rotate(x<160?.17:-.17);
    fillBox(ctx,-18,-4,36,9,'#223a39');ctx.strokeStyle='#a29876';ctx.lineWidth=.6;ctx.strokeRect(-18,-4,36,9);
    print(ctx,x<160?'BALL RETURN':'E8 • 00'+(t.machine?.number??1),0,2,4.8,'#d1c2a1');ctx.restore();
  }
}

function paddle(ctx,f) {
  const L=f.length,r=f.r;
  ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.angle);
  const body=()=>{
    ctx.beginPath();ctx.moveTo(0,-r*1.2);ctx.lineTo(L,-r*.83);ctx.arc(L,0,r*.83,-Math.PI/2,Math.PI/2);
    ctx.lineTo(0,r*1.2);ctx.arc(0,0,r*1.2,Math.PI/2,3*Math.PI/2);ctx.closePath();
  };
  ctx.save();ctx.translate(1.2,2.8);body();ctx.fillStyle='#0a171be0';ctx.fill();ctx.restore();
  body();ctx.fillStyle=linear(ctx,0,-r,0,r,[[0,'#fff5dc'],[.28,'#e3d5ad'],[.72,'#c5aa7c'],[1,'#897554']]);ctx.fill();ctx.strokeStyle='#433c30';ctx.lineWidth=1;ctx.stroke();
  line(ctx,[[r*.6,0],[L,0]],'#9e492e',r*.96);
  line(ctx,[[r*1.5,-.7],[L-1,-.7]],'#d58453',r*.32);
  bolt(ctx,0,0,r*.66);ctx.restore();
}

function steelBall(ctx,b) {
  const {x,r}=b, y=projectedBallY(b);
  disc(ctx,x+2+b.z*.12,b.y+2.8,r+.5+b.z*.02,'#04131898');
  const metal=linear(ctx,x-r*.7,y-r,x+r*.5,y+r,[[0,'#ffffff'],[.21,'#faf7dc'],[.48,'#afbcb7'],[.53,'#596969'],[.63,'#243741'],[.86,'#849c9e'],[1,'#e6e5d3']]);
  disc(ctx,x,y,r,metal,'#f8f9e3',.65);
  disc(ctx,x-r*.33,y-r*.42,r*.25,'#ffffff');
}

export function createRenderer(canvas,table) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const back=document.createElement('canvas');
  back.width=canvas.width;back.height=canvas.height;
  const ink=back.getContext('2d',{alpha:false});
  ink.scale(back.width/table.width,back.height/table.height);
  if(table.machine)paintMachineField(ink,table);else paintField(ink,table);
  printHardware(ink,table);
  const elevatedSheet=table.route?createRouteArt(canvas,table):null;
  return {draw(state,options={}){
    ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(back,0,0,canvas.width,canvas.height);
    ctx.scale(canvas.width/table.width,canvas.height/table.height);
    ctx.lineCap='round';ctx.lineJoin='round';
    const chase=options.attract && !options.reducedMotion ? Math.floor((options.now||0)/270)%8 : -1;
    for(const t of table.targets){
      if((state.litMask&(1<<t.id)) || t.id===chase) {
        target(ctx,t,true);
        const a=(t.id-3.5)*.26;
        insert(ctx,161+Math.sin(a)*70,345+(1-Math.cos(a))*39,true,t.id+1);
      }
    }
    for(const p of table.bumpers){
      if(state.tick-state.bumperTicks[p.id]<13) cap(ctx,p,true);
    }
    if(state.saveTicks>0)print(ctx,'S H O O T   A G A I N',161,396,5.2,'#fce3a2');
    for(const f of state.flippers)paddle(ctx,f);
    const s=table.shooter, pull=state.charge*9;
    line(ctx,[[s.x,486],[s.x,s.y+7+pull]],'#c5c7ac',3);
    for(let i=0;i<6;i++){
      const y=s.y+10+pull+i*(3.5-pull/7);
      line(ctx,[[s.x-5,y+1.2],[s.x+5,y-1.2]],'#7e745d',2.4);
      line(ctx,[[s.x-5,y+.4],[s.x+5,y-2]],'#e2d2a4',1.1);
    }
    line(ctx,[[s.x-5,s.y+7+pull],[s.x+5,s.y+7+pull]],'#d6c6a5',2.2);
    if(state.phase==='shooter'){
      const y=407-91*state.charge;
      const inBand=state.charge>=.42&&state.charge<=.62;
      polygon(ctx,[[331,y],[340,y-3],[340,y+3]],inBand?'#c6f5ce':'#ffc989');
      print(ctx,Math.round(state.charge*100)+'%',331,431,7,inBand?'#c6f5ce':'#ffdaa6');
    }
    const multi=multiStatus(state);
    const balls=state.phase==='over'?[]:state.multi?state.multi.slots.map(slot=>slot.ball):[state.ball];
    if(multi){
      const lock=lockGeometry(table);
      for(const p of lock.scoops){
        ctx.beginPath();ctx.arc(p.x,p.y,lock.radius,0,Math.PI*2);
        ctx.fillStyle=multi.armed&&!multi.active?'#80612b':'#192b2a';ctx.fill();
        ctx.strokeStyle=multi.armed&&!multi.active?'#ffe5a4':'#887a57';ctx.lineWidth=1.6;ctx.stroke();
        print(ctx,'LOCK',p.x,p.y+1,4,'#e9d6a2');
      }
      if(!table.machine)fillBox(ctx,15,23,38,18,'#1b2826');
      for(const {x,y} of lock.pockets){
        if(table.machine)disc(ctx,x,y,9,'#1b2826');
        ctx.beginPath();ctx.arc(x,y,7.5,0,Math.PI*2);ctx.strokeStyle='#bb9b63';ctx.lineWidth=1.2;ctx.stroke();
      }
    }
    for(const b of balls)if(b.layer==='field')steelBall(ctx,b);
    if(elevatedSheet)ctx.drawImage(elevatedSheet,0,0,table.width,table.height);
    for(const b of balls)if(b.layer!=='field')steelBall(ctx,b);
    if(state.ascents || state.ball.layer!=='field'){
      fillBox(ctx,110,369,97,10,'#172624');
      const name=state.ball.layer==='wire'?(table.machine?.return??'GOSSET RETURN'):state.ball.layer==='ramp'?(table.machine?.ramp??'WEYL ASCENT'):'ASCENTS '+state.ascents;
      print(ctx,name,159,376,6.2,state.ball.layer==='field'?'#c4aa79':'#f9d191');
    }
  }};
}
