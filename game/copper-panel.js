// SPDX-License-Identifier: Apache-2.0
import {createCopperProgram,CopperDisplay} from '../vendor/vanillajs/modules/copper/index.js';

// A separate cabinet insert. Four channel VU strips share one scanline palette.
// The last strip at the right registers mechanical contacts and scoring relays.
const W = 120, H = 25;
const base = [[19,30,27],[43,54,47],[80,116,95],[153,110,67],[95,78,60]];
const palette = Array.from({length:16},(_,i) => [...(base[i] || base[0]),255]);
const programs = [0,1,2,3].map(phase => createCopperProgram({
  height:H,palette,commands:[
    {line:1,op:'palette',index:2,color:[159,125+phase*3,78,255]},
    {line:9,op:'palette',index:2,color:[113,132,96+phase*2,255]},
    {line:17,op:'palette',index:2,color:[87,115+phase*2,99,255]},
    {line:21,op:'palette',index:3,color:[134,104,74,255]}
  ]
}));
const relays = new Set(['rail','bat-contact','bumper','sling','guide-wall','wire-entry','ramp-entry','target','jackpot','precision','bank','over','shot-chain','relay-complete','circuit-complete','storm-hit','storm-complete','finale-complete']);
export function createCopperPanel(canvas) {
  const display = new CopperDisplay(W,H);
  const indices = new Uint8Array(W*H);
  const ctx = canvas.getContext('2d');
  const rgba = new ImageData(display.view(),W,H);
  let next = 0, pulse = 0, active = false;
  function draw(levels,phase) {
    indices.fill(0);
    for (let strip=0;strip<5;strip++) {
      const value = strip===4 ? pulse : Math.min(1,(levels?.[strip] || 0)/64);
      const first = strip*24+2;
      for (let led=0;led<6;led++) {
        const y = H-4-led*4;
        const lit = led < Math.ceil(value*6);
        const index = lit ? (strip===4 ? 3 : 2) : 1;
        for(let dy=0;dy<2;dy++) indices.fill(index,(y+dy)*W+first,(y+dy)*W+first+18);
      }
    }
    display.render(indices,programs[phase]);
    ctx.putImageData(rgba,0,0);
  }
  draw(null,0);
  return {
    event(type) { if (relays.has(type)) pulse = type==='over'||type==='jackpot'||type.endsWith('-complete') ? 1 : .55; },
    update(now,enabled,transport) {
      if (!enabled) {
        pulse=0;
        if (active) draw(null,0);
        active=false; next=0;
        return;
      }
      if (now < next) return;
      next=now+125;
      active=true;
      const position=transport();
      draw(position.channels,Math.abs(position.pattern || 0)%programs.length);
      pulse=Math.max(0,pulse-.17);
    }
  };
}
