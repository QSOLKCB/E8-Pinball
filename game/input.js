// SPDX-License-Identifier: Apache-2.0
// Adapted from QSOLKCB/Games2 pinball/src/app.js. See vendor/ENGINE_PIN.json.
import {createGamepadMapper, defaultGamepadProfile} from '../vendor/vanillajs/modules/gamepad/index.js';

const actions = Object.freeze({left: 1, right: 2, plunger: 4, nudgeLeft: 8, nudgeRight: 16});
const cancelCharge = 32;
const bindings = {
  ShiftLeft: 'left', KeyA: 'left', ArrowLeft: 'left',
  ShiftRight: 'right', KeyD: 'right', ArrowRight: 'right',
  Space: 'plunger', KeyZ: 'nudgeLeft', KeyX: 'nudgeRight', KeyN: 'nudgeRight'
};
const mapper = createGamepadMapper(defaultGamepadProfile({
  leftFlip: 4, rightFlip: 5, plunger: 0, nudgeLeft: 2, nudgeRight: 1, start: 9
}));

export function createInput({
  window: win = globalThis.window, document: doc = globalThis.document,
  onActivate = () => {}, onStart = () => {}, onPause = () => {}, onBlur = () => {}
} = {}) {
  const held = new Map();
  const taps = new Set();
  const listeners = [];
  const controls = Array.from(doc.querySelectorAll('[data-action]'))
    .filter(button => Object.hasOwn(actions, button.dataset.action));
  let cancel = false;
  let padMask = 0;
  let previousStart = false;
  let suppressPad = false;
  let currentPad = -1;
  let focused = true;

  function listen(target, event, listener) {
    target.addEventListener(event, listener);
    listeners.push(() => target.removeEventListener(event, listener));
  }
  function heldMask() {
    let value = padMask;
    for (const action of held.values()) value |= actions[action];
    return value;
  }
  function paintControls() {
    const mask = heldMask();
    for (const button of controls) button.classList.toggle('held', Boolean(mask & actions[button.dataset.action]));
  }
  function press(source, action) {
    if (held.has(source)) return;
    held.set(source, action);
    taps.add(action);
    paintControls();
    onActivate(action);
  }
  function lift(source, cancelled = false) {
    const action = held.get(source);
    if (!held.delete(source)) return;
    if (cancelled && !(heldMask() & actions[action])) {
      taps.delete(action);
      if (action === 'plunger') cancel = true;
    }
    paintControls();
  }
  function release() {
    cancel ||= Boolean(heldMask() & actions.plunger);
    held.clear();
    taps.clear();
    suppressPad ||= Boolean(padMask || previousStart);
    padMask = 0;
    paintControls();
  }
  function loseFocus() {
    focused = false;
    suppressPad = true;
    release();
    onBlur();
  }
  const modal = () => !!doc.querySelector('dialog[open], [role="dialog"]:not([hidden])');
  listen(win, 'blur', loseFocus);
  listen(win, 'focus', () => { focused = true; });
  listen(win, 'pageshow', () => { focused = doc.hasFocus(); });
  listen(win, 'pagehide', loseFocus);
  listen(doc, 'visibilitychange', () => {
    if (doc.hidden) loseFocus();
    else focused = doc.hasFocus();
  });
  listen(win, 'keydown', event => {
    if (!focused || doc.hidden || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || modal()) return;
    if (event.target?.closest?.('input, select, textarea, [contenteditable="true"]')) return;
    if ((event.code === 'Enter' || event.code === 'Space') && event.target?.closest?.('button, a, summary')) return;
    if (event.code === 'Enter' || event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      if (!event.repeat) {
        onActivate();
        if (event.code === 'Enter') onStart('keyboard');
        else onPause();
      }
    } else if (Object.hasOwn(bindings, event.code)) {
      event.preventDefault();
      if (!event.repeat) press(event.code, bindings[event.code]);
    }
  });
  listen(win, 'keyup', event => lift(event.code));

  for (const button of controls) {
    const action = button.dataset.action;
    listen(button, 'pointerdown', event => {
      if (event.button !== 0 || modal()) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      press(event.pointerId, action);
    });
    listen(button, 'pointerup', event => lift(event.pointerId));
    listen(button, 'pointercancel', event => lift(event.pointerId, true));
    listen(button, 'lostpointercapture', event => lift(event.pointerId, true));
    listen(button, 'click', event => {
      if (event.detail === 0 && !modal()) {
        taps.add(action);
        onActivate(action);
      }
    });
  }

  function forgetPad() {
    const lostCharge = Boolean(padMask & actions.plunger);
    padMask = 0;
    if (lostCharge && !(heldMask() & actions.plunger)) {
      taps.delete('plunger');
      cancel = true;
    }
    previousStart = false;
    currentPad = -1;
    paintControls();
  }
  listen(win, 'gamepaddisconnected', event => {
    if (event.gamepad.index === currentPad) forgetPad();
  });
  function poll() {
    if (!focused || doc.hidden || modal() || !win.navigator?.getGamepads) return;
    let pads;
    try { pads = win.navigator.getGamepads(); } catch { forgetPad(); return; }
    const pad = Array.from(pads).find(p => p?.connected && p.mapping === 'standard');
    if (currentPad !== -1 && currentPad !== pad?.index) forgetPad();
    if (!pad) { suppressPad = false; return; }
    currentPad = pad.index;
    const sample = mapper.read(pad);
    const nextMask = (sample.leftFlip ? 1 : 0) | (sample.rightFlip ? 2 : 0) |
      (sample.plunger ? 4 : 0) | (sample.nudgeLeft ? 8 : 0) | (sample.nudgeRight ? 16 : 0);
    if (suppressPad) {
      suppressPad = Boolean(nextMask || sample.start);
      previousStart = sample.start;
      return;
    }
    const rising = nextMask & ~padMask;
    if (sample.start && !previousStart) { onActivate(); onStart('gamepad'); }
    previousStart = sample.start;
    for (const [action, bit] of Object.entries(actions)) {
      if (rising & bit) { taps.add(action); onActivate(action); }
    }
    // A game-start callback may have reset input. The edge that started
    // play still belongs to this tick.
    if (rising) suppressPad = false;
    if (padMask !== nextMask) { padMask = nextMask; paintControls(); }
  }
  function sample() {
    poll();
    let mask = heldMask();
    for (const action of taps) mask |= actions[action];
    taps.clear();
    if (cancel) { mask |= cancelCharge; cancel = false; }
    return mask;
  }
  return {sample, poll, release, destroy() {
    release();
    for (const remove of listeners) remove();
  }};
}
