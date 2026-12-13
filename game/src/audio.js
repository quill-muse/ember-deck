// Tiny generated sound effects: short WebAudio bleeps synthesised in code,
// no audio files. The context is created lazily on the first user gesture.

let ctx = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
  click() { tone(660, 0.06, 'triangle', 0.08); },
  card() { tone(420, 0.09, 'triangle', 0.1, 720); },
  draw() { tone(880, 0.05, 'sine', 0.05, 1180); },
  hit() { tone(180, 0.14, 'sawtooth', 0.13, 70); },
  block() { tone(320, 0.1, 'square', 0.06, 240); },
  hurt() { tone(140, 0.2, 'sawtooth', 0.14, 60); },
  gold() { tone(1180, 0.08, 'sine', 0.09); tone(1560, 0.12, 'sine', 0.09, null, 0.07); },
  heal() { tone(520, 0.16, 'sine', 0.09, 780); },
  reward() { [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, null, i * 0.09)); },
  death() { tone(300, 0.4, 'sawtooth', 0.12, 45); },
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.11, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, null, i * 0.17)); },
};
