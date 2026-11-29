// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createInput} from '../game/input.js';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

class Target {
  listeners = new Map();
  addEventListener(type,fn) { this.listeners.set(type,[...(this.listeners.get(type) || []),fn]); }
  removeEventListener(type,fn) { this.listeners.set(type,this.listeners.get(type).filter(f=>f!==fn)); }
  fire(type,props={}) {
    const event = {preventDefault() { this.defaultPrevented=true; },...props};
    for (const fn of this.listeners.get(type)||[]) fn(event);
    return event;
  }
}

function cabinet() {
  const window = new Target(), document = new Target(), button = new Target();
  const pads = [], signals = [];
  let dialog = false;
  window.navigator = {getGamepads:()=>pads};
  document.querySelectorAll = ()=>[button];
  document.querySelector = ()=>dialog;
  document.hasFocus = ()=>!document.hidden;
  button.dataset = {action:'plunger'};
  button.classList = {toggle() {}};
  button.setPointerCapture = () => {};
  const input = createInput({window,document,onActivate:a=>signals.push(a),
    onPause:()=>signals.push('pause'),onStart:()=>signals.push('start'),onBlur:()=>signals.push('blur')});
  const down = code => window.fire('keydown',{code});
  const up = code => window.fire('keyup',{code});
  return {input,down,up,window,document,button,signals,pads,dialog(v){dialog=v;}};
}

test('aliases retain independent ownership and taps survive a display frame',()=>{
  const c=cabinet();
  c.down('ShiftLeft'); c.down('KeyA'); c.down('ShiftRight'); c.up('KeyA');
  assert.equal(c.input.sample(),3);
  c.up('ShiftLeft'); assert.equal(c.input.sample(),2);
  c.up('ShiftRight'); c.down('Space'); c.up('Space');
  assert.equal(c.input.sample(),4); assert.equal(c.input.sample(),0);
  c.down('KeyZ'); c.down('KeyX'); assert.equal(c.input.sample(),24);
});

test('pointer handoff and charge cancellation do not release another owner',()=>{
  const c=cabinet();
  const pointer=type=>c.button.fire(type,{button:0,pointerId:10});
  c.down('Space'); pointer('pointerdown'); pointer('pointercancel');
  assert.equal(c.input.sample(),4);
  c.up('Space'); pointer('pointerdown'); assert.equal(c.input.sample(),4);
  pointer('lostpointercapture'); assert.equal(c.input.sample(),32); assert.equal(c.input.sample(),0);
  pointer('pointerdown'); pointer('pointerup'); pointer('lostpointercapture');
  assert.equal(c.input.sample(),4);
});

test('hidden and blurred windows release controls, preserve cancel, and pause through the cabinet',()=>{
  const c=cabinet();
  c.down('Space'); c.down('KeyA'); c.input.sample();
  c.window.fire('blur'); assert.equal(c.input.sample(),32); assert.equal(c.signals.at(-1),'blur');
  c.down('KeyA'); assert.equal(c.input.sample(),0); c.window.fire('focus');
  c.down('KeyP'); c.down('Escape'); assert.equal(c.signals.filter(s=>s==='pause').length,2);
  c.window.fire('keydown',{code:'KeyP',repeat:true}); assert.equal(c.signals.filter(s=>s==='pause').length,2);
  c.down('ShiftRight'); c.document.hidden=true;
  c.document.fire('visibilitychange'); c.down('ShiftLeft'); assert.equal(c.input.sample(),0);
  c.document.hidden=false; c.document.fire('visibilitychange'); c.dialog(true); c.down('KeyA');
  assert.equal(c.input.sample(),0); c.dialog(false); c.input.destroy();
  c.down('KeyA'); assert.equal(c.input.sample(),0);
});

test('standard controller uses shoulder buttons, Start edges and cancels a disconnected charge',()=>{
  const c=cabinet();
  const buttons=Array.from({length:17},()=>({pressed:false}));
  const pad={index:0,mapping:'standard',connected:true,axes:[0,0],buttons};
  c.pads.push(pad); buttons[4].pressed=buttons[5].pressed=buttons[0].pressed=buttons[9].pressed=true;
  c.input.poll(); assert.equal(c.input.sample(),7); assert.equal(c.signals.filter(s=>s==='start').length,1);
  c.window.fire('gamepaddisconnected',{gamepad:pad}); c.pads.length=0;
  assert.equal(c.input.sample(),32); assert.equal(c.input.sample(),0);
  c.pads.push(pad); c.input.sample(); c.input.release();
  assert.equal(c.input.sample(),32); assert.equal(c.input.sample(),0);
  for (const b of buttons) b.pressed=false;
  c.input.poll(); buttons[2].pressed=true; assert.equal(c.input.sample(),8);
  c.window.navigator.getGamepads=()=>{throw Error('permissions policy')};
  assert.equal(c.input.sample(),0);
});

test('vendor bytes match immutable engine receipt',async()=>{
  const base=new URL('../',import.meta.url);
  const receipt=JSON.parse(await readFile(new URL('vendor/ENGINE_PIN.json',base)));
  for (const source of receipt.sources) {
    assert.match(source.commit,/^[a-f0-9]{40}$/);
    for (const file of source.files) {
      if (file.usage !== 'verbatim') continue;
      const bytes=await readFile(new URL(file.local,base));
      assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path);
      assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),file.gitBlob);
    }
  }
});
