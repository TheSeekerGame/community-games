// The parcel by ear: air torn by two shut blades, the blow of it, the blades that drive in, and all it does until it rows itself up again; and the pot. Machinery: nothing is sung, only
// what is let out of it leaves a trace of a note.
//   const P = new ParcelSound(rack)      P.play(what, i)      what: fall land slam open pop sit home row (game/parcel.js), in boil (ui/pot.js)
import { clamp } from '../core/math.js';

const NOTE = [0, 2, 4, 7, 9, 12, 14, 16].map((n) => 392 * 2 ** (n / 12)), PLATE = [1, 1.47, 2.09, 2.83, 3.71, 5.3];
export class ParcelSound {
  constructor(R) { this.R = R; this.out = R.g(0.4, R.here); }
  play(what, i = 0) { const T = this.R.ctx.currentTime + 0.005; if (this.R.free(1.1)) this[what]?.(T, clamp(i, 0, NOTE.length - 1)); }
  // a swell of `a` seconds and a fall of `dec`, taken apart at its end
  _env(from, t, a, peak, dec, wet, cuts) { const R = this.R, g = R.g(0), p = g.gain; from.connect(g); p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(peak, t + a); p.exponentialRampToValueAtTime(0.0001, t + a + dec); g.connect(this.out); if (wet) g.connect(R.g(wet * 0.4, R.far)); R.hold(t + a + dec, g, cuts); return t + a + dec; }
  tone(t, f0, f1, dec, peak, { type = 'sine', a = 0.004, wet = 0, bend = 0.5 } = {}) { const o = this.R.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + dec * bend); const end = this._env(o, t, a, peak, dec, wet); o.start(t); o.stop(end + 0.03); }
  air(t, kind, f0, f1, dec, peak, { q = 0.8, a = 0.003, wet = 0, bend = 1 } = {}) { const R = this.R, f = R.f(kind, f0, q); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + dec * bend); R.pink.connect(f); this._env(f, t, a, peak * 3, dec, wet, [[R.pink, f]]); }
  // a struck plate: partials that belong to no scale, the high ones gone first
  plate(t, f, dec, peak, wet = 0.4) { PLATE.forEach((k, i) => this.tone(t, f * k, f * k * 0.996, dec / (1 + i * 0.55), peak / (1 + i * 0.7), { type: i < 2 ? 'triangle' : 'sine', a: 0.001, wet })); }
  fall(t) { t += 0.4; this.air(t, 'bandpass', 1500, 190, 0.05, 0.5, { q: 1.6, a: 0.7, wet: 0.3 }); this.tone(t, 88, 41, 0.05, 0.25, { type: 'sawtooth', a: 0.7, bend: 1 }); }
  land(t) { this.tone(t, 96, 29, 0.95, 1, { a: 0.002, wet: 0.25, bend: 0.25 }); this.tone(t + 0.01, 52, 36, 1.2, 0.55, { bend: 0.4 }); this.air(t, 'lowpass', 1700, 80, 0.5, 0.8, { q: 0.5, a: 0.001, wet: 0.6, bend: 0.5 }); this.plate(t, 83, 0.8, 0.26); for (let i = 0; i < 4; i++) this.air(t + 0.46 + i * 0.085, 'bandpass', 420 + i * 120, 300 + i * 90, 0.05, 0.08, { q: 4 }); }      // the last ones: clods coming down
  slam(t) { for (const [d, k] of [[0, 1], [0.018, 0.89]]) { this.tone(t + d, 120 * k, 44, 0.24, 0.5, { a: 0.001, bend: 0.3 }); this.plate(t + d, 148 * k, 0.55, 0.17, 0.6); } this.air(t, 'highpass', 1900, 1500, 0.03, 0.22, { a: 0.001 }); }
  open(t) { this.air(t, 'bandpass', 240, 620, 0.16, 0.24, { a: 0.03, q: 1.4 }); this.tone(t, 58, 74, 0.2, 0.22, { type: 'sawtooth', a: 0.03 }); this.plate(t, 196, 0.12, 0.08); }
  sit(t) { this.tone(t, 88, 38, 0.3, 0.5, { a: 0.002, bend: 0.3 }); this.plate(t, 104, 0.35, 0.12); this.air(t, 'bandpass', 700, 260, 0.35, 0.09, { a: 0.02, q: 1.2 }); }
  pop(t, i) { const f = NOTE[i] / 2; this.plate(t, 262, 0.07, 0.11, 0.2); this.tone(t, 94, 52, 0.12, 0.34, { a: 0.002, bend: 0.4 }); this.air(t, 'bandpass', 520, 1300, 0.12, 0.13, { a: 0.01, q: 1 }); this.tone(t, f, f, 0.6, 0.045, { wet: 0.9 }); }
  home(t, i) { const f = NOTE[i] * 0.75; this.air(t, 'bandpass', 1500, 900, 0.05, 0.3, { q: 2 }); this.tone(t, 210, 140, 0.09, 0.32, { a: 0.001 }); this.tone(t + 0.03, f, f, 0.5, 0.035, { wet: 0.9 }); }
  row(t, i) { const k = 1 - i * 0.26; if (!i) this.plate(t, 172, 0.3, 0.1, 0.6); this.tone(t, 70, 34, 0.26, 0.5 * k, { a: 0.012, bend: 0.4 }); this.air(t, 'lowpass', 900, 140, 0.3, 0.62 * k, { a: 0.03, q: 0.7, wet: 0.5 }); this.plate(t + 0.1, 121 + i * 9, 0.18, 0.05 * k, 0.5); }
  in(t, i) { this.tone(t, 240 + i * 55, 520 + i * 90, 0.1, 0.24, { bend: 0.9 }); this.air(t, 'bandpass', 1000, 700, 0.05, 0.1, { q: 2 }); }
  boil(t) { for (let i = 0; i < 13; i++) { const f = 170 + ((i * 97) % 7) * 34 + i * 12; this.tone(t + i / 13, f, f * 1.9, 0.07, 0.12, { bend: 0.9 }); } this.air(t, 'lowpass', 300, 1400, 0.4, 0.12, { a: 0.6, q: 0.6 }); }
}
