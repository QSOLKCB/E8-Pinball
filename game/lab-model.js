// SPDX-License-Identifier: Apache-2.0
import {TABLE, HZ, INPUT, createGame, stepGame} from './core/game.js';
import {SUBSTEPS, PHYSICS_VERSION} from './core/physics.js';
import {rollVelocity, advanceRails, kineticEnergy} from './core/mechanics.js';
import {routeExperiments, seedRouteExperiment} from './lab-route.js';

// Each adjustment rebuilds a specimen from its starting conditions.
const fixtures = [
  ['rolling','Free roll','Watch slope acceleration compete with rolling resistance.','Slope acceleration',0,.09,.003,.033],
  ['rail','Rail impact','Measure normal restitution on a straight steel rail.','Incoming speed',2,11,.5,7],
  ['capsule','Capsule endpoint','Clip the rounded end of a horizontal capsule.','Vertical offset',-5,5,.25,-3],
  ['flipper','Moving flipper','Change pivot distance and measure the outgoing shot.','Bat fraction',.15,.94,.01,.65],
  ['timing','Flipper timing map','Pulse the left bat as the inlane delivers a reproducible feed.','Press tick',36,125,1,92],
  ['plunger','Spring plunger','Release after the selected compression time and follow the real shooter lane.','Charge ticks',1,50,1,25],
  ['bumper','Powered bumper','Resolve a controlled impact against the left pop bumper.','Incoming speed',1,10,.25,4],
  ['sling','Powered slingshot','Hit the left rubber and inspect its powered impulse.','Incoming speed',1,10,.25,4],
  ['spin','Spin and friction','Vary axial spin on the same glancing rail impact.','Spin · rad/tick',-2,2,.05,.8],
  ['high-speed','High-speed sweep','Cross the rail at a speed above the arcade cap in this isolated rig.','Incoming speed',12,96,1,48],
  ['nudge','Cabinet tilt','Apply three nudge edges at a fixed tick interval.','Edge interval',2,60,1,8],
  ['energy','Energy accounting','Read the kinetic and potential energy through a passive impact.','Incident speed',2,11,.25,5],
  ['rate','Timestep comparison','Compare the swept rail trace with a closed-form rebound at the same physical time.','Incoming speed',6,22,.5,10],
  ...routeExperiments
];
export const EXPERIMENTS = Object.freeze(fixtures.map(([id,name,description,label,min,max,step,value]) =>
  Object.freeze({id,name,description,label,min,max,step,value})));
const rates = [60,120,240,480];
const substeps = [1,2,3,6];
const benches = new Set(['rolling','rail','capsule','spin','high-speed','energy','rate']);
const pt = (x,y) => ({x,y});
const segment = (a,b,friction=TABLE.mechanics.railFriction) => ({kind:'rail',a,b,r:2,friction});
const straight = segment([246,32],[246,238]);
const endCap = segment([140,130],[258,130]);
const ideal = segment(straight.a,straight.b,0);
function seedField(state,id,value) {
  if (id === 'plunger') return;
  state.phase = 'playing';
  state.inShooter = false;
  const ball = state.ball;
  switch (id) {
    case 'flipper': {
      const bat = state.flippers[0];
      const d = value * bat.length;
      Object.assign(ball,{x:bat.x+d*Math.cos(bat.rest),y:bat.y+d*Math.sin(bat.rest)-17,vx:0,vy:.5});
      break;
    }
    case 'timing': Object.assign(ball,{x:52,y:356,vx:0,vy:1.4}); break;
    case 'bumper': Object.assign(ball,{x:103,y:155,vx:0,vy:-value}); break;
    case 'sling': Object.assign(ball,{x:94,y:308,vx:-value,vy:.2}); break;
    case 'nudge': Object.assign(ball,{x:140,y:246,vx:0,vy:-.7}); break;
    default: seedRouteExperiment(state,id,value);
  }
}

export function createExperiment(id,options={}) {
  const spec = EXPERIMENTS.find(item=>item.id===id);
  if (!spec) throw new RangeError('Unknown experiment');
  const value = options.value ?? spec.value, hz=options.hz ?? HZ, steps=options.substeps ?? SUBSTEPS;
  if (!Number.isFinite(value) || value < spec.min || value > spec.max ||
      Math.abs((value-spec.min)/spec.step-Math.round((value-spec.min)/spec.step)) > 1e-6 ||
      !rates.includes(hz) || !substeps.includes(steps) || (id!=='rate' && (hz!==HZ || steps!==SUBSTEPS))) {
    throw new RangeError('Invalid laboratory parameters');
  }
  const state = createGame(8);
  const bench = benches.has(id);
  const gravity = id==='rolling' ? value : bench ? 0 : .033;
  const rails = Object.freeze(id==='rolling' ? [] : id==='capsule' ? [endCap] : [id==='rate'?ideal:straight]);
  if (bench) {
    state.phase='playing'; state.inShooter=false;
    Object.assign(state.ball,{x:66,y:98,vx:value,vy:.7,spin:0});
    if (id==='rolling') Object.assign(state.ball,{x:62,y:46,vx:1.8,vy:0});
    if (id==='capsule') Object.assign(state.ball,{x:72,y:130+value,vx:4.2,vy:0});
    if (id==='spin') Object.assign(state.ball,{vx:6,vy:1.5,spin:value});
  } else seedField(state,id,value);
  return {id,value,hz,substeps:steps,bench,gravity,rails,state,initialBall:{...state.ball},ticks:0,done:false,
    trail:[pt(state.ball.x,state.ball.y)],contacts:[],eventCounts:{},contactCounts:{},work:{},
    lastEvent:'',lastContact:null,samples:[]};
}

function fieldInput(exp) {
  switch (exp.id) {
    case 'flipper': return exp.ticks<16 ? INPUT.LEFT : 0;
    case 'timing': return exp.ticks>=exp.value && exp.ticks<exp.value+17 ? INPUT.LEFT : 0;
    case 'plunger': return exp.ticks<exp.value ? INPUT.PLUNGER : 0;
    case 'nudge': return exp.ticks<=2*exp.value && exp.ticks%exp.value===0 ? INPUT.NUDGE_RIGHT : 0;
    default: return 0;
  }
}

function advance(exp,trace) {
  if (exp.bench) {
    const dt=HZ/(exp.hz*exp.substeps);
    for (let i=0;i<exp.substeps;i++) {
      // Rate control isolates exact drift and collision. All other specimens use floor resistance.
      if (exp.id!=='rate') rollVelocity(exp.state.ball,dt,exp.gravity);
      advanceRails(exp.state.ball,dt,exp.rails,trace);
    }
    exp.state.tick++;
  } else stepGame(exp.state,fieldInput(exp),trace);
  exp.ticks++;
  const b=exp.state.ball;
  if (![b.x,b.y,b.vx,b.vy,b.spin].every(Number.isFinite)) throw Error('Nonfinite laboratory state at tick '+exp.ticks);
  const limit = exp.bench ? 3 : 8;
  exp.done=exp.ticks>=exp.hz*limit || (exp.bench ? b.x<0 || b.x>360 || b.y<0 || b.y>270 :
    exp.state.events.some(e=>e.type==='drain'||e.type==='save'));
}

export function stepExperiment(exp) {
  if (exp.done) return;
  advance(exp,c=>{
    const contact={...c,tick:exp.ticks+1};
    exp.lastContact=contact;
    if (Number.isFinite(c.toi)) {
      const r=exp.state.ball.r;
      exp.trail.push(pt(c.x+c.nx*r,c.y+c.ny*r));
    }
    exp.contactCounts[c.kind]=(exp.contactCounts[c.kind]||0)+1;
    if (Number.isFinite(c.energyAfter-c.energyBefore)) exp.work[c.kind]=(exp.work[c.kind]||0)+c.energyAfter-c.energyBefore;
    exp.contacts.push(contact);
    if (exp.contacts.length>64) exp.contacts.shift();
  });
  const b=exp.state.ball;
  for (const {type} of exp.state.events) {
    exp.lastEvent=type;
    exp.eventCounts[type]=(exp.eventCounts[type]||0)+1;
  }
  exp.trail.push(pt(b.x,b.y));
  if (exp.trail.length>180) exp.trail.splice(0,exp.trail.length-180);
  if (exp.ticks%Math.max(1,Math.round(exp.hz/20))===0 || exp.done) {
    exp.samples.push({tick:exp.ticks,x:b.x,y:b.y,vx:b.vx,vy:b.vy,spin:b.spin,layer:b.layer||'field',z:b.z||0});
  }
}

// A short look-ahead on an independent copy consumes the same scripted inputs.
export function predictExperiment(exp,count=36) {
  const copy={...exp,state:structuredClone(exp.state)};
  const points=[pt(copy.state.ball.x,copy.state.ball.y)];
  for (let i=0;i<count && !copy.done;i++) {
    advance(copy);
    points.push(pt(copy.state.ball.x,copy.state.ball.y));
  }
  return points;
}

export function referenceBall(exp) {
  if (exp.id!=='rate') return null;
  const b=exp.initialBall, t=exp.ticks*HZ/exp.hz;
  const face=ideal.a[0]-ideal.r-b.r, impact=(face-b.x)/b.vx;
  return pt(t<impact ? b.x+b.vx*t : face-TABLE.mechanics.railRestitution*b.vx*(t-impact),b.y+b.vy*t);
}

export function energyReading(exp) {
  const b=exp.state.ball;
  function kinetic(ball) {
    if(ball.layer==='ramp' || ball.layer==='wire') {
      return .5*(ball.pathV**2+ball.lateralV**2)+.2*(ball.r*ball.spin)**2;
    }
    return kineticEnergy(ball);
  }
  const k=kinetic(b);
  const potential=-exp.gravity*b.y+(TABLE.route?.verticalGravity||0)*(b.z||0);
  return {kinetic:k,potential,total:k+potential,deltaKinetic:k-kinetic(exp.initialBall)};
}
export function experimentReceipt(exp) {
  return {schema:'e8.physics-experiment',schemaVersion:1,gameVersion:'0.2.0',physicsVersion:PHYSICS_VERSION,
    table:{id:TABLE.id,revision:TABLE.revision},experiment:exp.id,seed:8,
    parameters:{value:exp.value,hz:exp.hz,substeps:exp.substeps},ticks:exp.ticks,
    initialBall:{...exp.initialBall},finalBall:{...exp.state.ball},energy:energyReading(exp),
    events:{...exp.eventCounts},contacts:{...exp.contactCounts},contactEnergyChanges:{...exp.work},
    recentContacts:structuredClone(exp.contacts),samples:structuredClone(exp.samples)};
}

// Re-run the selected physical fixture; only observed quantities enter receipts.
export function verifyExperimentReceipt(raw) {
  if (!raw || raw.schema!=='e8.physics-experiment' || raw.schemaVersion!==1 ||
      raw.gameVersion!=='0.2.0' || raw.physicsVersion!==PHYSICS_VERSION || raw.seed!==8 ||
      raw.table?.id!==TABLE.id || raw.table?.revision!==TABLE.revision || !raw.parameters) {
    throw new Error('Unsupported laboratory receipt');
  }
  const exp=createExperiment(raw.experiment,raw.parameters);
  if (!Number.isInteger(raw.ticks) || raw.ticks<0 || raw.ticks>exp.hz*(exp.bench?3:8)) throw new Error('Invalid observation duration');
  while(exp.ticks<raw.ticks) {
    if(exp.done)throw new Error('Observation exceeds fixture duration');
    stepExperiment(exp);
  }
  const actual=experimentReceipt(exp);
  function equal(expected,provided) {
    if (expected===provided) return true;
    if (!expected || !provided || typeof expected!=='object' || typeof provided!=='object' ||
        Array.isArray(expected)!==Array.isArray(provided)) return false;
    const keys=Object.keys(expected);
    return keys.length===Object.keys(provided).length &&
      keys.every(k=>Object.hasOwn(provided,k) && equal(expected[k],provided[k]));
  }
  for (const key of Object.keys(actual)) {
    if(!equal(actual[key],raw[key])) throw new Error('Laboratory evidence diverged at '+key);
  }
  return actual;
}
