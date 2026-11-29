// SPDX-License-Identifier: Apache-2.0
export function createRenderer(canvas, table) {
  const ctx = canvas.getContext('2d');
  function circle(x,y,r,color) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function line(a,b,r,color) {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.strokeStyle=color;
    ctx.lineWidth=r*2;
    ctx.lineCap='round';
    ctx.stroke();
  }
  return {draw(s) {
    ctx.setTransform(canvas.width/table.width,0,0,canvas.height/table.height,0,0);
    ctx.fillStyle='#111f32';
    ctx.fillRect(0,0,table.width,table.height);
    for (const r of table.rails) line(r.a,r.b,r.r,r.kind==='sling'?'#fe9c46':'#adbdc8');
    for (const p of table.bumpers) { circle(p.x,p.y,p.r,'#b88a48'); circle(p.x,p.y,p.r-4,'#273b47'); }
    for (const p of table.targets) circle(p.x,p.y,p.r,s.litMask&(1<<p.id)?'#ffd469':'#479aa0');
    for (const p of table.rollovers) circle(p.x,p.y,3,'#dfaf61');
    for (const f of s.flippers) line([f.x,f.y],[f.tx,f.ty],f.r,'#e6a343');
    circle(s.ball.x,s.ball.y,s.ball.r,'#e6f0ed');
    ctx.fillStyle='#deb977'; ctx.textAlign='center'; ctx.font='bold 18px Georgia';
    ctx.fillText('THE GEOMETRY MACHINE',160,265);
    if(s.phase==='shooter') {
      ctx.fillStyle='#e3ad59';ctx.fillRect(342,461-70*s.charge,4,70*s.charge);
    }
  }};
}
