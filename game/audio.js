// SPDX-License-Identifier: Apache-2.0
// Adapted from the bounded voice lifecycle in Games2 pinball/src/synth.js.
const tones = {flip:105, bumper:310, sling:165, rail:1000, target:587.33,
  launch:120, skill:783.99, bonus:392, over:146.83};

export function createAudio() {
  let context, bus, effects = true, volume = .65;
  const voices = new Set();
  function activate() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return;
    try {
      if (!context) {
        context = new Context();
        bus = context.createGain();
        bus.gain.value = volume;
        bus.connect(context.destination);
      }
      if (context.state === 'suspended') void context.resume().catch(() => {});
    } catch { /* The cabinet can continue in silence. */ }
  }
  function suspend() {
    for (const osc of voices) { osc.disconnect(); osc.stop(); }
    voices.clear();
  }
  function update(state) {
    if (!effects || context?.state !== 'running') return;
    for (const event of state.events) {
      if (!tones[event.type] || voices.size >= 10) continue;
      const now = context.currentTime;
      const osc = context.createOscillator();
      const envelope = context.createGain();
      osc.frequency.setValueAtTime(tones[event.type],now);
      osc.frequency.exponentialRampToValueAtTime(tones[event.type]*.68,now+.09);
      envelope.gain.setValueAtTime(.0001,now);
      envelope.gain.linearRampToValueAtTime(.12,now+.004);
      envelope.gain.exponentialRampToValueAtTime(.0001,now+.12);
      osc.connect(envelope).connect(bus);
      voices.add(osc);
      osc.onended = () => { osc.disconnect(); envelope.disconnect(); voices.delete(osc); };
      osc.start(now); osc.stop(now+.13);
    }
  }
  return {activate, update, suspend,
    setEffects(value) { effects = Boolean(value); if (!effects) suspend(); },
    setVolume(value) { if (Number.isFinite(value)) volume = Math.max(0,Math.min(1,value)); if (bus) bus.gain.value = volume; },
    setMusic() {}, // Mechanical foundation; the arcade score is supplied in the polish pass.
    dispose() { suspend(); if (context) void context.close(); }
  };
}
