// All sounds are synthesised with WebAudio, so there are no audio files.
let ctx, master, drone;

export function unlock() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone(freq, dur, { type = 'sine', vol = 0.3, at = 0, pan = 0, slide } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const p = ctx.createStereoPanner();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  p.pan.value = pan;
  o.connect(g).connect(p).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.3, at = 0, freq = 800, pan = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource();
  s.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = vol;
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  s.connect(f).connect(g).connect(p).connect(master);
  s.start(t);
}

// low, uneasy hum: the "horror" half of the mismatch
export function ambience(on) {
  if (!ctx) return;
  if (on && !drone) {
    const g = ctx.createGain();
    g.gain.value = 0.05;
    const os = [55, 58.3, 82.4].map((f) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 220;
      o.connect(lp).connect(g);
      o.start();
      return o;
    });
    g.connect(master);
    drone = { g, os };
  } else if (!on && drone) {
    drone.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    const d = drone;
    setTimeout(() => d.os.forEach((o) => o.stop()), 500);
    drone = null;
  }
}

export const door = (dir) => { noise(0.25, { vol: 0.6, freq: 300 }); tone(dir === 'close' ? 70 : 90, 0.2, { type: 'square', vol: 0.15 }); };
export const buzz = () => tone(120, 0.15, { type: 'sawtooth', vol: 0.05 });
export const blip = () => tone(1400, 0.05, { type: 'square', vol: 0.06 });
export const camUp = () => { tone(600, 0.12, { type: 'triangle', vol: 0.1, slide: 1200 }); noise(0.2, { vol: 0.15, freq: 4000 }); };
export const knock = () => [0, 0.18, 0.36].forEach((at) => noise(0.08, { vol: 0.7, freq: 500, at }));
export const gasp = () => tone(300, 0.25, { type: 'triangle', vol: 0.12, slide: 520 });
export const footsteps = (pan) => [0, 0.4, 0.8, 1.2].forEach((at) => noise(0.07, { vol: 0.35, freq: 250, at, pan }));
export const powerDown = () => tone(440, 1.4, { type: 'sawtooth', vol: 0.2, slide: 40 });

// a sweet little music box tune in the dark
export function musicBox() {
  const notes = [784, 659, 523, 659, 784, 784, 784, 0, 698, 587, 494, 587, 698, 698, 698];
  notes.forEach((f, i) => f && tone(f, 0.5, { type: 'sine', vol: 0.15, at: 1.5 + i * 0.32 }));
}

// starts as a horror stab, then resolves into a happy jingle
export function sting() {
  noise(0.6, { vol: 0.9, freq: 3000 });
  [110, 116.5, 155.6, 164.8].forEach((f) => tone(f, 0.9, { type: 'sawtooth', vol: 0.18 }));
  [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.2, at: 1.0 + i * 0.12 }));
  [262, 330, 392].forEach((f) => tone(f, 1.2, { type: 'sine', vol: 0.12, at: 1.72 }));
}

export function chime() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.4, { type: 'sine', vol: 0.18, at: i * 0.35 }));
}

// a cute giggle, placed left or right so the guard can tell where it came from
export function giggle(pan = 0, vol = 0.25) {
  [880, 990, 880, 1100, 990].forEach((f, i) => tone(f, 0.11, { type: 'triangle', vol, at: i * 0.09, pan, slide: f * 1.15 }));
}
export const whoosh = () => noise(0.35, { vol: 0.25, freq: 1200 });
export const alarm = () => [0, 0.25].forEach((at) => tone(660, 0.18, { type: 'square', vol: 0.08, at }));
