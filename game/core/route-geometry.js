// SPDX-License-Identifier: Apache-2.0
// Original Geometry Machine guide. Points are (x, y, height above playfield).
export const WEYL_ROUTE = {
  id:'weyl-ascent', layers:['field','ramp','wire'],
  entry:{from:'field',to:'ramp',type:'forward-plane'},
  crest:{from:'ramp',to:'wire',type:'forward-plane',node:6},
  exit:{from:'wire',to:'field',type:'open-end'},
  mouthWidth:36, wireWidth:21, railRadius:1.4,
  verticalGravity:.22, rollingDrag:.0008, wallRestitution:.32,
  points:[
    [221,300,0],[226,286,0],[243,247,7],[258,202,21],
    [268,168,32],[264,142,38],[247,132,40],[217,134,39],
    [175,144,36],[129,156,33],[87,176,30],[56,207,27],
    [40,248,24],[36,289,20],[41,328,13],[52,357,5],
    [64,375,0],[71,385,0],
  ],
};

export function validateRoute(route,table) {
  const bounded=(n,lo,hi)=>Number.isFinite(n) && n>=lo && n<=hi;
  const transition=(edge,from,to,type)=>edge && edge.from===from && edge.to===to && edge.type===type;
  if (!route || route.id!==(table.id==='geometry-machine'||table.revision<2?'weyl-ascent':table.id+'-ramp') || !Array.isArray(route.layers)
      || route.layers.join('|')!=='field|ramp|wire' || !transition(route.entry,'field','ramp','forward-plane')
      || !transition(route.crest,'ramp','wire','forward-plane') || !transition(route.exit,'wire','field','open-end')
      || !Array.isArray(route.points) || route.points.length<6 || route.points.length>48
      || !Number.isInteger(route.crest.node) || route.crest.node<2 || route.crest.node>route.points.length-3
      || !bounded(route.railRadius,.5,3) || !bounded(route.mouthWidth,2*table.ballRadius+4,48)
      || !bounded(route.wireWidth,2*(table.ballRadius+route.railRadius)+1,route.mouthWidth)
      || !bounded(route.verticalGravity,.05,1) || !bounded(route.rollingDrag,0,.015)
      || !bounded(route.wallRestitution,0,1)) throw Error('Invalid elevated route or transition owner');
  const pts=route.points;
  for (let i=0;i<pts.length;i++) {
    const p=pts[i];
    if (!Array.isArray(p) || p.length!==3 || !bounded(p[0],0,table.width)
        || !bounded(p[1],0,table.height) || !bounded(p[2],0,64)) throw Error('Invalid route control point');
    if (i>0 && Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1])<4) throw Error('Degenerate route segment');
  }
  if (pts[0][2]!==0 || pts[1][2]!==0 || pts.at(-1)[2]!==0 || pts.at(-2)[2]!==0
      || pts[route.crest.node][2]<=2*table.ballRadius) throw Error('Invalid route elevation transitions');
  for (let i=0;i<pts.length;i++) {
    const p=pts[i], q=pts[i-1];
    if (q && (i<=route.crest.node ? p[2]<q[2] : p[2]>q[2])) throw Error('Invalid ascent or return grade');
  }
  // The two low guide shoes own the aperture. Physics and artwork must share
  // their origin, material radius and normal for every accepted definition.
  const shoes=mouthRails(route);
  if (!shoes.every((shoe,i)=>{
    const r=table.rails?.[i];
    return r?.kind==='rail' && r.r===shoe.r &&
      ['a','b'].every(k=>Array.isArray(r[k]) && r[k][0]===shoe[k][0] && r[k][1]===shoe[k][1]);
  }))throw Error('Route mouth and ground shoes disagree');
  return route;
}

const models=new WeakMap();

// C1 cubic plan view. Height uses smoothstep between surveyed elevations,
// yielding level tangents at both the crest and the landing without overshoot.
function curve(pts,i,u) {
  const a=pts[Math.max(0,i-1)], b=pts[i], c=pts[i+1], d=pts[Math.min(pts.length-1,i+2)];
  const h=u*u*(3-2*u), t0=u*(1-u)*(1-u), t1=u*u*(u-1);
  const axis=j=>b[j]+h*(c[j]-b[j])+.5*t0*(c[j]-a[j])+.5*t1*(d[j]-b[j]);
  return {x:axis(0),y:axis(1),z:b[2]+h*(c[2]-b[2])};
}

export function buildRouteModel(table) {
  if (models.has(table)) return models.get(table);
  const route=validateRoute(table.route,table), pts=route.points, nodes=[];
  const subdivisions=12;
  for (let i=0;i<pts.length-1;i++) {
    for (let j=0;j<subdivisions;j++) nodes.push(curve(pts,i,j/subdivisions));
  }
  nodes.push(curve(pts,pts.length-2,1));
  let length=0;
  nodes.forEach((n,i)=>{
    const p=nodes[i-1], a=p??n, b=nodes[i+1]??n;
    if (p) length+=Math.hypot(n.x-p.x,n.y-p.y,n.z-p.z);
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z, flat=Math.hypot(dx,dy),len=Math.hypot(flat,dz);
    if (flat<1e-8 || !Number.isFinite(length)) throw Error('Invalid sampled route tangent');
    Object.assign(n,{s:length,tx:dx/len,ty:dy/len,tz:dz/len,nx:-dy/flat,ny:dx/flat});
  });
  const crestS=nodes[route.crest.node*subdivisions].s;
  for(const n of nodes){
    const u=Math.min(1,n.s/crestS), blend=u*u*(3-2*u);
    n.halfWidth=(route.mouthWidth+(route.wireWidth-route.mouthWidth)*blend)/2;
    Object.freeze(n);
  }
  const model=Object.freeze({nodes:Object.freeze(nodes),length,crestS,halfWidth:route.mouthWidth/2});
  if(Object.isFrozen(table))models.set(table,model);
  return model;
}

export function sampleRoute(model,distance,lateral=0) {
  const nodes=model.nodes, s=Math.min(model.length,Math.max(0,distance));
  let lo=0,hi=nodes.length-1;
  while (hi-lo>1) {
    const mid=(hi+lo)>>1;
    if(nodes[mid].s<=s)lo=mid;else hi=mid;
  }
  const a=nodes[lo], b=nodes[hi], t=(s-a.s)/(b.s-a.s);
  const mix=k=>a[k]+(b[k]-a[k])*t;
  const dx=mix('tx'),dy=mix('ty'),dz=mix('tz'), flat=Math.hypot(dx,dy), length=Math.hypot(flat,dz);
  const nx=-dy/flat,ny=dx/flat;
  return {x:mix('x')+lateral*nx,y:mix('y')+lateral*ny,z:mix('z'),
    tx:dx/length,ty:dy/length,tz:dz/length,nx,ny,halfWidth:mix('halfWidth')};
}

export function mouthRails(route) {
  const [p,q]=route.points,dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);
  const tx=dx/len,ty=dy/len;
  return [-1,1].map(side=>{
    const x=p[0]-side*ty*route.mouthWidth/2,y=p[1]+side*tx*route.mouthWidth/2;
    return {a:[x,y],b:[x+tx*7,y+ty*7],kind:'rail',r:route.railRadius};
  });
}
