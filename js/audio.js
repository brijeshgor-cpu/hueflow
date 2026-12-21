// Sound and haptics. Sounds are synthesised with Web Audio (no files), soft and short.

let ctx = null;
function ac() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ctx = new A();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, t0, dur, vol, type = 'sine', to = null) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime + t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, c.currentTime + t0 + dur);
  g.gain.setValueAtTime(0.0001, c.currentTime + t0);
  g.gain.exponentialRampToValueAtTime(vol, c.currentTime + t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + t0);
  o.stop(c.currentTime + t0 + dur + 0.02);
}

export const sfx = {
  prefs: null,
  on() { return this.prefs && this.prefs.sound && this.prefs.volume > 0; },
  v(x) { return x * (this.prefs?.volume ?? 0.6); },
  unlock() { if (this.on()) ac(); },
  select() { if (this.on()) tone(520, 0, 0.07, this.v(0.05), 'sine'); },
  // A soft run of bubbles for the length of the pour; the pitch climbs as the bottle fills.
  pour(n = 1, f0 = 0.3, f1 = 0.6, dur = 0.3) {
    const c = this.on() && ac(); if (!c) return;
    const t0 = c.currentTime + 0.01;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700; lp.connect(c.destination);
    const steps = Math.max(4, Math.round(dur / 0.055));
    for (let k = 0; k < steps; k++) {
      const x = k / steps, at = t0 + x * dur + Math.random() * 0.02;
      const f = 240 + (f0 + (f1 - f0) * x) * 420 + Math.random() * 50;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 1.45, at + 0.06);
      const v = this.v(0.045) * (0.6 + 0.4 * Math.sin(Math.PI * x));
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
      o.connect(g).connect(lp); o.start(at); o.stop(at + 0.1);
    }
  },
  seal() { if (this.on()) { tone(660, 0, 0.5, this.v(0.05), 'sine'); tone(990, 0.06, 0.55, this.v(0.04), 'sine'); tone(1320, 0.12, 0.6, this.v(0.025), 'sine'); } },
  bad() { if (this.on()) tone(180, 0, 0.12, this.v(0.05), 'triangle', 140); },
  win() { if (this.on()) [523, 659, 784, 988, 1046].forEach((f, k) => tone(f, 0.35 + k * 0.11, 0.7, this.v(0.045), 'sine')); },
};

export function buzz(prefs, ms = 10) {
  if (!prefs.haptics) return;
  try { navigator.vibrate?.(ms); } catch (e) { /* unsupported */ }
}
