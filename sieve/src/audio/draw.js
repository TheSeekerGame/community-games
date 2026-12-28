// Sounds drawn sample by sample, once, into memory: noises, rain, thunder, feet, water, the
// rooms. Pure functions of a name and a seed, no Web Audio in here: the worker (loom.js) runs
// them off the main thread and node can test them. Continuous things loop without a seam:
// single events are written around the end of the loop, noise is folded over itself.
//   draw(name, arg) -> { rate, ch: [Float32Array, ...], loop }
// bubble, mode and burst come from Low Pass's foley (MIT OR Apache-2.0).
import { Rng, hash2, hashStr } from '../core/hash.js';
import { ROOT } from './tuning.js';

const TAU = Math.PI * 2;
// ---------------------------------------------------------------- a brush: drawing on one or two channels
class Brush {
  constructor(rate, sec, chans, seed, loop = false) { this.rate = rate; this.n = Math.ceil(rate * sec); this.ch = Array.from({ length: chans }, () => new Float32Array(this.n)); this.r = new Rng(seed, 'draw'); this.x = (seed | 1) >>> 0; this.loop = loop; }
  u(a = 0, b = 1) { return a + (b - a) * this.r.next(); }
  noise() { let x = this.x; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.x = x; return x * 4.656612873077393e-10; }    // quick and white: only for noise
  // add a function of time: f(t, i) for `sec`, at t0, placed left to right (-1 .. 1)
  put(t0, sec, pan, f) {
    const n = Math.ceil(sec * this.rate), i0 = Math.floor(t0 * this.rate), two = this.ch.length > 1, a = (pan + 1) * Math.PI / 4;
    const L = this.ch[0], R = two ? this.ch[1] : null, gl = two ? Math.cos(a) * 1.3 : 1, gr = Math.sin(a) * 1.3, late = Math.round(pan * 0.00035 * this.rate);
    for (let i = 0; i < n; i++) {
      const v = f(i / this.rate, i); let j = i0 + i + (late > 0 ? late : 0), k = i0 + i - (late < 0 ? late : 0);
      if (this.loop) { j %= this.n; k %= this.n; }
      if (j < this.n) L[j] += v * gl; if (R && k < this.n) R[k] += v * gr;
    }
  }
  // a body struck once: one damped partial, softly begun
  mode(t0, f, tau, amp, { glide = 0, pan = 0, soft = 0.0006 } = {}) {
    let ph = 0; const k = TAU / this.rate;
    this.put(t0, tau * 7, pan, (t) => { ph += f * (1 + glide * Math.min(1, t / (tau * 2))) * k; return amp * Math.sin(ph) * Math.exp(-t / tau) * (1 - Math.exp(-t / soft)); });
  }
  // a bubble: its pitch climbs as it nears the surface
  bubble(t0, f, tau, amp, { rise = 2, pan = 0 } = {}) {
    let ph = 0; const k = TAU / this.rate;
    this.put(t0, tau * 7, pan, (t) => { ph += f * (1 + (rise * t) / (tau * 3)) * k; return amp * Math.sin(ph) * Math.exp(-t / tau) * (1 - Math.exp(-t / 0.0005)); });
  }
  // a puff of noise: `dark` near 0 is dull, near 1 bright; `thin` takes the bottom out
  burst(t0, tau, amp, { dark = 0.3, thin = 0, pan = 0, soft = 0.0004 } = {}) {
    let lp = 0, hp = 0;
    this.put(t0, tau * 7, pan, (t) => { lp += dark * (this.noise() - lp); hp += thin * (lp - hp); return amp * (lp - hp) * Math.exp(-t / tau) * (1 - Math.exp(-t / soft)); });
  }
  // a rub: noise under a shape, broken into grains
  rub(t0, sec, amp, { dark = 0.3, thin = 0.05, grain = 0, pan = 0, shape = (x) => Math.sin(Math.PI * x) } = {}) {
    let lp = 0, hp = 0, g = 1, want = 1;
    this.put(t0, sec, pan, (t) => { lp += dark * (this.noise() - lp); hp += thin * (lp - hp); if (grain && (this.noise() + 1) * 0.5 < grain / this.rate) want = ((this.noise() + 1) * 0.5) ** 2 * 1.8; g += (want - g) * 0.02; return amp * (lp - hp) * g * shape(Math.min(1, t / sec)); });
  }
  // filtered noise over the whole length, folded over its own beginning so that it loops
  bed(make, fold = 0.6) {
    const m = Math.floor(fold * this.rate);
    this.ch.forEach((d, c) => {
      const step = make(c), x = new Float32Array(this.n + m); for (let i = -2000; i < 0; i++) step(this.noise(), 0);
      for (let i = 0; i < x.length; i++) x[i] = step(this.noise(), i / this.rate);
      for (let i = 0; i < this.n; i++) { let v = x[i]; if (i < m) { const k = i / m; v = v * Math.sin(k * Math.PI / 2) + x[this.n + i] * Math.cos(k * Math.PI / 2); } d[i] += v; }
    });
  }
  // level: to a peak, or to a loudness (rms) with the rare spikes rounded
  done({ peak = 0, rms = 0, energy = 0, fade = 0.004 } = {}) {
    for (const d of this.ch) { let s = 0; for (const v of d) s += v; s /= d.length; if (this.loop) for (let i = 0; i < d.length; i++) d[i] -= s; }
    let p = 1e-9, e = 0; for (const d of this.ch) for (const v of d) { p = Math.max(p, Math.abs(v)); e += v * v; }
    if (rms) { const k = rms / Math.sqrt(e / (this.n * this.ch.length)), top = rms * 7; for (const d of this.ch) for (let i = 0; i < d.length; i++) { const v = d[i] * k; d[i] = Math.abs(v) < top * 0.6 ? v : Math.sign(v) * (top * 0.6 + top * 0.4 * Math.tanh((Math.abs(v) - top * 0.6) / (top * 0.4))); } }
    else if (energy) {                                           // a room: as loud coming out as going in, for the middle of the range (150 .. 650 Hz), in each ear
      const heard = (d) => { let l = 0, h = 0, s = 0; const k = lp1(650, this.rate), kh = lp1(150, this.rate); for (let i = 0; i < d.length; i++) { l += k * (d[i] - l); h += kh * (l - h); s += (l - h) ** 2; } return s; }, click = new Float32Array(6000); click[0] = 1; const ref = heard(click);
      for (const d of this.ch) { const k = Math.sqrt(energy * ref / heard(d)); for (let i = 0; i < d.length; i++) d[i] *= k; }
    }
    else if (peak) for (const d of this.ch) for (let i = 0; i < d.length; i++) d[i] *= peak / p;
    if (!this.loop) { const f = Math.max(8, Math.floor(fade * this.rate)); for (const d of this.ch) for (let i = 0; i < f; i++) d[d.length - 1 - i] *= i / f; }
    return { rate: this.rate, ch: this.ch, loop: this.loop };
  }
}
const lp1 = (hz, rate) => 1 - Math.exp(-TAU * hz / rate);
// drops fall at random: call f(t, size) for each. Sizes: many small, few large.
const fall = (b, sec, rate, f) => { for (let t = 0; t < sec; t += -Math.log(1 - b.r.next()) / rate) f(t, Math.min(3.4, Math.pow(1 - b.r.next(), -0.45))); };
// the ship's plates ring with the root's own harmonics, so rain on the roof is very nearly a chord
const HULL = [3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20].map((h) => h * ROOT);

// ---------------------------------------------------------------- what is always there
const BEDS = {
  pink(seed) {
    const b = new Brush(32000, 11, 2, seed, true);
    b.bed(() => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; return (w) => { b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; const v = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926; return v; }; });
    return b.done({ rms: 0.14 });
  },
  brown(seed) { const b = new Brush(16000, 13, 2, seed, true); b.bed(() => { let l = 0, h = 0; const k = lp1(14, 16000); return (w) => { l = (l + 0.02 * w) / 1.012; h += k * (l - h); return l - h; }; }); return b.done({ rms: 0.14 }); },
  // slow uneven movement (not heard: it moves other things). Fast enough for a bow on glass.
  flutter(seed) { const b = new Brush(8000, 17, 1, seed, true); b.bed(() => { let x = 0, y = 0, z = 0; const k = lp1(5, 8000), h = lp1(0.7, 8000); return (w) => { x += k * (w - x); y += k * (x - y); z += h * (y - z); return y - z; }; }, 1); return b.done({ rms: 0.4 }); },
  // rain. On the ground: a hush, and dull small thuds in it
  'rain-ground'(seed) {
    const S = 11, b = new Brush(32000, S, 2, seed, true);
    b.bed(() => { let a = 0, h = 0; const k = lp1(3400, 32000), kh = lp1(420, 32000); return (w) => { a += k * (w - a); h += kh * (a - h); return (a - h) * 0.085; }; });
    fall(b, S, 420, (t, s) => b.burst(t, b.u(0.002, 0.005), 0.13 * s, { dark: b.u(0.12, 0.3), thin: 0.03, pan: b.u(-1, 1) }));
    fall(b, S, 34, (t, s) => { const p = b.u(-1, 1); b.mode(t, b.u(170, 420), b.u(0.006, 0.014), 0.05 * s, { glide: -0.3, pan: p }); b.burst(t, 0.004, 0.09 * s, { dark: 0.25, pan: p }); });
    fall(b, S, 5, (t, s) => b.bubble(t, b.u(700, 1700), b.u(0.006, 0.014), 0.035 * s, { pan: b.u(-0.9, 0.9) }));
    return b.done({ rms: 0.1 });
  },
  // on leaves: soft pats, near and far, and what runs off them
  'rain-leaves'(seed) {
    const S = 13, b = new Brush(32000, S, 2, seed, true);
    b.bed(() => { let a = 0, h = 0; const k = lp1(5200, 32000), kh = lp1(1300, 32000); return (w) => { a += k * (w - a); h += kh * (a - h); return (a - h) * 0.045; }; });
    fall(b, S, 300, (t, s) => b.burst(t, b.u(0.0015, 0.004), 0.12 * s, { dark: b.u(0.25, 0.6), thin: 0.12, pan: b.u(-1, 1) }));
    fall(b, S, 26, (t, s) => { const p = b.u(-1, 1), f = b.u(240, 620); b.mode(t, f, b.u(0.005, 0.012), 0.09 * s, { pan: p, glide: -0.2 }); b.burst(t, b.u(0.004, 0.009), 0.16 * s, { dark: 0.3, thin: 0.05, pan: p }); });
    fall(b, S, 3.4, (t) => { const p = b.u(-0.9, 0.9), n = b.r.int(2, 4); for (let i = 0; i < n; i++) b.burst(t + i * b.u(0.05, 0.13), 0.006, 0.3 / (i + 1), { dark: 0.22, thin: 0.03, pan: p }); });
    return b.done({ rms: 0.1 });
  },
  // on water: thousands of tiny bubbles closing
  'rain-water'(seed) {
    const S = 11, b = new Brush(32000, S, 2, seed, true);
    b.bed(() => { let a = 0, h = 0; const k = lp1(4200, 32000), kh = lp1(900, 32000); return (w) => { a += k * (w - a); h += kh * (a - h); return (a - h) * 0.05; }; });
    fall(b, S, 170, (t, s) => b.bubble(t, b.u(1100, 3600) / Math.sqrt(s), b.u(0.003, 0.007), 0.05 * s, { rise: b.u(0.4, 1.6), pan: b.u(-1, 1) }));
    fall(b, S, 14, (t, s) => { const p = b.u(-0.9, 0.9); b.burst(t, 0.003, 0.1, { dark: 0.4, pan: p }); b.bubble(t + b.u(0.012, 0.03), b.u(480, 1100), b.u(0.01, 0.022), 0.08 * s, { rise: b.u(1, 2.4), pan: p }); });
    return b.done({ rms: 0.1 });
  },
  // on the ship's roof, from inside. The plates answer, each at its own place in the chord
  'rain-roof'(seed) {
    const S = 17, b = new Brush(24000, S, 2, seed, true), plate = Array.from({ length: 90 }, () => { const i = b.r.weighted(HULL.map((_, i) => 1 / (1 + i * 0.36))), f = HULL[i] * b.u(0.985, 1.015); return { f, g: HULL[Math.min(HULL.length - 1, i + b.r.int(1, 4))] * b.u(0.98, 1.02), pan: b.u(-0.95, 0.95), tau: b.u(0.010, 0.024) * Math.pow(300 / f, 0.35), far: b.u(0.3, 1) * Math.min(1, Math.pow(420 / f, 0.9)) }; });
    b.bed(() => { let a = 0, c = 0, h = 0; const k = lp1(420, 24000), kh = lp1(90, 24000); return (w) => { a += k * (w - a); c += k * (a - c); h += kh * (c - h); return (c - h) * 0.3; }; });
    fall(b, S, 210, (t, s) => { const p = b.r.pick(plate); b.mode(t, p.f, p.tau * b.u(0.5, 0.9), 0.02 * s * p.far, { pan: p.pan, soft: 0.0011 }); b.burst(t, 0.0022, 0.035 * s * p.far, { dark: 0.16, pan: p.pan, soft: 0.0008 }); });
    fall(b, S, 17, (t, s) => { const p = b.r.pick(plate); b.mode(t, p.f, p.tau * 1.25, 0.05 * s * p.far, { pan: p.pan, soft: 0.0013 }); b.mode(t, p.g, p.tau * 0.5, 0.014 * s * p.far, { pan: p.pan, soft: 0.001 }); b.burst(t, 0.005, 0.07 * s * p.far, { dark: 0.09, pan: p.pan, soft: 0.001 }); });
    fall(b, S, 1.5, (t) => { const p = b.r.pick(plate), n = b.r.int(2, 5); for (let i = 0, x = t; i < n; i++, x += b.u(0.07, 0.2)) b.mode(x, p.g, 0.018, 0.034 * p.far / (1 + i * 0.5), { pan: p.pan, soft: 0.0015 }); });
    return b.done({ rms: 0.1 });
  },
  // running water
  stream(seed) {
    const S = 13, b = new Brush(32000, S, 2, seed, true);
    b.bed(() => { let a = 0, h = 0; const k = lp1(1500, 32000), kh = lp1(300, 32000); return (w) => { a += k * (w - a); h += kh * (a - h); return (a - h) * 0.1; }; });
    const eddies = Array.from({ length: 9 }, () => [b.u(-0.9, 0.9), b.u(320, 1300)]);
    fall(b, S, 95, (t, s) => { const [p, f] = b.r.pick(eddies); b.bubble(t, f * b.u(0.75, 1.35), b.u(0.006, 0.022), 0.055 * s, { rise: b.u(0.2, 1.8), pan: p }); });
    return b.done({ rms: 0.08 });
  },
  // under water, and in the still: slow bubbles, one after another
  bubbles(seed) {
    const S = 17, b = new Brush(16000, S, 2, seed, true);
    fall(b, S, 0.9, (t) => { const p = b.u(-0.7, 0.7), n = b.r.int(2, 9); let x = t, f = b.u(190, 420); for (let i = 0; i < n; i++) { b.bubble(x, f * b.u(0.85, 1.25), b.u(0.018, 0.05), b.u(0.3, 1) * 0.2, { rise: b.u(0.6, 1.8), pan: p + b.u(-0.1, 0.1) }); x += b.u(0.03, 0.14); f *= b.u(0.98, 1.09); } });
    return b.done({ rms: 0.05 });
  },
  // sand, ash, spores, dry snow: tiny grains landing
  grains(seed) {
    const S = 11, b = new Brush(24000, S, 2, seed, true);
    fall(b, S, 130, (t, s) => b.burst(t, b.u(0.0006, 0.002), 0.1 * s, { dark: b.u(0.3, 0.8), thin: 0.2, pan: b.u(-1, 1), soft: 0.0003 }));
    return b.done({ rms: 0.04 });
  },
  // the small ones that sing together at night (or by day). arg: { seed, f, kind, heat, many }
  chorus(seed, { f = 2000, kind = 0, pace = 1, many = 9 } = {}) {
    const S = 13 + (seed % 5), b = new Brush(16000, S, 2, seed, true);
    for (let q = 0; q < many; q++) {
      const pan = b.u(-1, 1), far = Math.pow(b.u(0.12, 1), 1.5), fq = f * b.u(0.985, 1.015), k = TAU * fq / 16000;
      if (kind === 0) {                                          // trills: runs of soft pulses, then a rest
        const rate = Math.max(1, Math.round((11 + pace * 9) * b.u(0.94, 1.06))); let t = b.u(0, S * 0.4);
        while (t < S - 0.5) { const n = b.r.int(5, 26); for (let i = 0; i < n && t < S; i++, t += 1 / rate) { const w = 0.55 / rate, g = far * Math.sin(Math.PI * Math.min(1, (i + 1) / (n + 1))); b.put(t, w, pan, (x, j) => g * Math.sin(k * j) * Math.sin(Math.PI * x / w) ** 2); } t += b.u(0.5, 3.4); }
      } else if (kind === 1) {                                   // single soft peeps, each answering another
        const gap = b.u(1.3, 2.9) / pace; for (let t = b.u(0, gap); t < S - 0.3; t += gap * b.u(0.9, 1.12)) { const w = b.u(0.07, 0.13), up = b.u(0.98, 1.05); let ph = 0; b.put(t, w, pan, (x) => { ph += k * (1 + (up - 1) * x / w); return far * Math.sin(ph) * Math.sin(Math.PI * x / w) ** 2; }); }
      } else {                                                   // a long seething, breathing in and out
        const w = b.u(1.6, 3.8), pul = Math.round(b.u(24, 40)); for (let t = b.u(0, 2); t < S - w; t += w + b.u(0.4, 2.5)) b.put(t, w, pan, (x, j) => 0.5 * far * Math.sin(k * j) * Math.sin(Math.PI * x / w) ** 2 * (0.55 + 0.45 * Math.sin(TAU * pul * x)));
      }
    }
    return b.done({ rms: 0.05 });
  },
};

// ---------------------------------------------------------------- rooms
const ROOMS = {
  room(seed, sr) {                                                  // the cabin: small, soft, a little boxy
    const b = new Brush(sr, 0.42, 2, seed);
    b.ch.forEach((d, c) => { let l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; l += (0.45 * Math.exp(-t * 6) + 0.05) * (b.noise() - l); d[i] = l * Math.exp(-t / 0.062) * Math.min(1, t / 0.003) * 0.6; } for (let k = 0; k < 9; k++) { const i = Math.floor(b.u(0.0018, 0.021) * sr); d[i] += b.u(0.25, 0.6) * (b.r.chance(0.5) ? 1 : -1) * (c ? 0.9 : 1); } });
    return b.done({ energy: 1, fade: 0.05 });
  },
  air(seed, sr) {                                                   // open country: nothing, then a hillside, then nothing
    const b = new Brush(sr, 2.0, 2, seed), hills = Array.from({ length: 6 }, () => [b.u(0.16, 1.15), b.u(0.05, 0.2), b.u(0.3, 1), b.u(-1, 1)]);
    b.ch.forEach((d, c) => { let l = 0, m = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, k = 0.16 * Math.exp(-t * 1.6) + 0.012; l += k * (b.noise() - l); m += k * 2 * (l - m); let e = 0.22 * Math.exp(-t / 0.55) * Math.min(1, t / 0.03); for (const [at, w, g, p] of hills) if (t > at) e += g * Math.exp(-(t - at) / w) * Math.min(1, (t - at) / 0.02) * Math.exp(-at * 1.1) * (c ? 1 + p * 0.7 : 1 - p * 0.7); d[i] = m * e; } });
    return b.done({ energy: 1, fade: 0.25 });
  },
  hall(seed, sr) {                                                  // only where the plate cannot run
    const b = new Brush(sr, 7, 2, seed);
    b.ch.forEach((d) => { let l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; l += (0.4 * Math.exp(-t * 0.7) + 0.02) * (b.noise() - l); d[i] = l * Math.exp(-t / 1.5) * Math.min(1, t / 0.04); } });
    return b.done({ energy: 1, fade: 0.5 });
  },
};

// ---------------------------------------------------------------- things that happen once
const crumbs = (b, t0, sec, n, amp, o = {}) => { for (let i = 0; i < n; i++) b.burst(t0 + sec * Math.pow(b.u(), 1.4), b.u(0.0008, 0.003), amp * b.u(0.2, 1), { dark: b.u(0.2, 0.5), thin: 0.1, ...o }); };
const FEET = {                                                  // heel, then toe
  soil(b) { b.mode(0, b.u(66, 84), 0.034, 0.9, { glide: -0.3, soft: 0.003 }); b.burst(0.002, 0.026, 0.8, { dark: 0.06, soft: 0.002 }); b.mode(b.u(0.07, 0.1), b.u(80, 100), 0.022, 0.32, { glide: -0.2, soft: 0.003 }); crumbs(b, 0.01, 0.16, 12, 0.13); },
  grass(b) { b.mode(0, b.u(62, 80), 0.03, 0.7, { glide: -0.3, soft: 0.004 }); b.rub(0, b.u(0.16, 0.22), 0.5, { dark: 0.38, thin: 0.12, grain: 260, shape: (x) => Math.sin(Math.PI * Math.pow(x, 0.6)) ** 1.5 }); b.rub(0.09, 0.14, 0.22, { dark: 0.3, thin: 0.1, grain: 180 }); },
  rock(b) { b.mode(0, b.u(120, 170), 0.014, 0.8, { glide: -0.2, soft: 0.001 }); b.burst(0, 0.005, 0.7, { dark: 0.2, thin: 0.02 }); b.mode(0, b.u(330, 480), 0.007, 0.25); b.burst(b.u(0.075, 0.1), 0.004, 0.34, { dark: 0.25, thin: 0.03 }); crumbs(b, 0.02, 0.13, 7, 0.16, { thin: 0.2 }); },
  sand(b) { b.mode(0, b.u(58, 74), 0.03, 0.5, { glide: -0.35, soft: 0.005 }); b.rub(0, b.u(0.18, 0.25), 0.55, { dark: 0.2, thin: 0.05, grain: 500, shape: (x) => Math.pow(1 - x, 1.4) * Math.min(1, x * 9) }); },
  snow(b) {                                                     // the pack giving way: hundreds of small breaks, tightening
    const S = b.u(0.2, 0.27); b.mode(0, b.u(70, 88), 0.03, 0.4, { glide: -0.3, soft: 0.006 });
    for (let i = 0; i < 90; i++) { const x = Math.pow(b.u(), 0.8); b.burst(x * S, b.u(0.0015, 0.004), 0.34 * Math.sin(Math.PI * Math.min(1, x * 0.93 + 0.05)) * b.u(0.3, 1), { dark: 0.16 + 0.2 * x, thin: 0.05 }); }
  },
  water(b) { b.burst(0, 0.03, 0.5, { dark: 0.12, thin: 0.02, soft: 0.004 }); b.rub(0.01, 0.26, 0.35, { dark: 0.3, thin: 0.06, grain: 140, shape: (x) => Math.pow(1 - x, 1.5) * Math.min(1, x * 6) }); for (let i = 0; i < 9; i++) b.bubble(b.u(0.03, 0.26), b.u(300, 1100), b.u(0.008, 0.026), b.u(0.08, 0.3), { rise: b.u(0.6, 2.4) }); },
  metal(b) { b.mode(0, ROOT * 1.5, 0.045, 0.8, { glide: -0.15, soft: 0.002 }); b.mode(0, ROOT * b.r.pick([3, 4, 5]), 0.05, 0.16, { soft: 0.0015 }); b.mode(0, ROOT * b.r.pick([7, 8, 9]), 0.026, 0.06, { soft: 0.001 }); b.burst(0.001, 0.012, 0.42, { dark: 0.08, soft: 0.001 }); b.burst(b.u(0.07, 0.095), 0.008, 0.18, { dark: 0.1 }); },
  glass(b) { b.mode(0, b.u(88, 110), 0.02, 0.6, { glide: -0.2, soft: 0.002 }); b.mode(0, b.u(820, 1300), 0.007, 0.13, { soft: 0.0012 }); b.burst(0, 0.003, 0.4, { dark: 0.3, thin: 0.04, soft: 0.001 }); crumbs(b, 0.02, 0.16, 6, 0.12, { dark: 0.6, thin: 0.25 }); },
};
const ONCE = {
  cloth: [4, 0.55, (b) => { b.rub(0, b.u(0.3, 0.5), 0.6, { dark: 0.17, thin: 0.035, grain: 70, shape: (x) => Math.sin(Math.PI * Math.pow(x, 0.7)) ** 2 }); b.rub(b.u(0.05, 0.16), 0.2, 0.3, { dark: 0.3, thin: 0.08, grain: 110 }); }],
  land: [3, 0.6, (b) => { b.mode(0, b.u(50, 58), 0.06, 1, { glide: -0.3, soft: 0.004 }); b.burst(0, 0.05, 0.8, { dark: 0.05, soft: 0.003 }); b.rub(0.03, 0.3, 0.2, { dark: 0.2, thin: 0.04, grain: 60 }); crumbs(b, 0.03, 0.25, 14, 0.1); }],
  splash: [3, 1.5, (b) => { b.mode(0, b.u(75, 95), 0.07, 0.7, { glide: 0.4, soft: 0.006 }); b.rub(0, 0.7, 1, { dark: 0.22, thin: 0.03, grain: 90, shape: (x) => Math.pow(1 - x, 2.2) * Math.min(1, x * 22) }); for (let i = 0; i < 44; i++) { const t = Math.pow(b.u(), 1.6) * 1.1 + 0.05; b.bubble(t, b.u(240, 1300), b.u(0.008, 0.034), b.u(0.05, 0.28) * Math.exp(-t * 1.6), { rise: b.u(0.5, 2.4), pan: b.u(-0.6, 0.6) }); } }, 2],
  stroke: [4, 1.0, (b) => { b.rub(0, b.u(0.6, 0.85), 0.8, { dark: 0.1, thin: 0.015, grain: 40, shape: (x) => Math.sin(Math.PI * Math.pow(x, 0.75)) ** 2 }); for (let i = 0; i < 9; i++) b.bubble(b.u(0.2, 0.85), b.u(260, 760), b.u(0.012, 0.03), b.u(0.03, 0.12), { rise: b.u(0.5, 2) }); }],
  // a lake against its shore: one slap, a gulp, a small run of bubbles
  lap: [9, 1.7, (b, v) => { const l = b.u(0.4, 1.1), p = b.u(-0.25, 0.25); b.rub(0, l, 0.7, { dark: b.u(0.04, 0.09), thin: 0.012, grain: 34, pan: p, shape: (x) => Math.pow(Math.sin(Math.PI * Math.pow(x, 0.55)), 2) }); if (v % 3 === 0) b.mode(b.u(0.05, 0.2), b.u(95, 160), 0.05, 0.4, { glide: 0.5, pan: p, soft: 0.012 }); const n = b.r.int(1, 7); for (let i = 0; i < n; i++) b.bubble(l * b.u(0.2, 1.1), b.u(230, 820), b.u(0.012, 0.036), 0.3 * b.u(0.25, 1), { rise: b.u(0.4, 2), pan: p + b.u(-0.35, 0.35) }); }, 2, 24000],
  drip: [6, 0.18, (b) => { b.burst(0, 0.0009, 0.12, { dark: 0.4, thin: 0.1 }); b.bubble(0.001, b.u(430, 760), b.u(0.011, 0.02), 1, { rise: b.u(1.4, 2.6) }); }],
  plop: [3, 0.4, (b) => { b.burst(0, 0.003, 0.2, { dark: 0.3 }); b.bubble(0.006, b.u(210, 290), 0.04, 1, { rise: 2.2 }); b.bubble(0.08, b.u(420, 560), 0.016, 0.24, { rise: 1.6 }); }],
  knock: [4, 0.4, (b) => { b.mode(0, b.u(104, 122), 0.036, 1, { glide: -0.18, soft: 0.002 }); b.mode(0, b.u(196, 236), 0.02, 0.42, { soft: 0.0015 }); b.mode(0, b.u(330, 380), 0.009, 0.16, { soft: 0.001 }); b.burst(0, 0.007, 0.5, { dark: 0.09, soft: 0.001 }); }],
  tap: [4, 0.12, (b) => { b.mode(0, b.u(260, 330), 0.009, 0.7, { soft: 0.0016 }); b.burst(0, 0.004, 0.5, { dark: 0.12, soft: 0.001 }); }],
  count: [4, 0.09, (b) => { b.mode(0, b.u(690, 740), 0.0048, 0.7, { soft: 0.0005 }); b.mode(0, b.u(1130, 1190), 0.003, 0.3); b.burst(0, 0.0014, 0.5, { dark: 0.4 }); }],
  tick: [6, 0.1, (b) => { b.mode(0, b.u(700, 1900), b.u(0.002, 0.005), 0.6, { soft: 0.0004 }); b.burst(0, 0.0008, 0.5, { dark: 0.5 }); }],
  settle: [5, 0.5, (b) => { const f = ROOT * b.r.pick([5, 6, 7, 9, 11]); b.mode(0, f, 0.03, 0.5, { glide: -0.05, soft: 0.001 }); b.burst(0, 0.0015, 0.5, { dark: 0.3 }); if (b.r.chance(0.5)) b.mode(b.u(0.08, 0.24), f * 1.13, 0.018, 0.2, { soft: 0.001 }); }],
  creak: [3, 1.3, (b) => { let ph = 0; const f0 = b.u(46, 70), T = b.u(0.7, 1.1); b.put(0, T, 0, (t) => { const x = t / T, f = f0 * (1 + 0.5 * Math.sin(x * 4) + 0.12 * Math.sin(x * 31)); ph += f / b.rate; const s = Math.pow(1 - (ph % 1), 9) - 0.1; return 0.55 * s * Math.sin(Math.PI * x) ** 2 * (0.6 + 0.4 * b.noise()); }); }],
  switch: [2, 0.3, (b) => { b.burst(0, 0.0012, 0.7, { dark: 0.35, thin: 0.05 }); b.mode(0, 190, 0.016, 0.5); b.burst(0.016, 0.0009, 0.3, { dark: 0.45, thin: 0.05 }); b.mode(0.13, 92, 0.05, 0.5, { glide: -0.25, soft: 0.002 }); b.burst(0.13, 0.02, 0.2, { dark: 0.08 }); }],
  key: [6, 0.09, (b) => { b.burst(0, 0.0014, 0.6, { dark: 0.34, thin: 0.05 }); b.mode(0, b.u(230, 330), 0.007, 0.5, { soft: 0.0008 }); b.burst(b.u(0.03, 0.045), 0.001, 0.22, { dark: 0.4, thin: 0.08 }); }],
  heat: [1, 5, (b) => { for (let s = 0.2; s < 4.8;) { s += 1 / (3 + s * 8) * b.u(0.4, 1.6); b.burst(s, 0.0007, b.u(0.2, 1), { dark: b.u(0.25, 0.45), thin: 0.12 }); } b.rub(0, 5, 0.32, { dark: 0.05, thin: 0.008, grain: 14, shape: (x) => x * x * (x > 0.94 ? (1 - x) / 0.06 : 1) }); }],
  gurgle: [4, 1.0, (b) => { const n = b.r.int(2, 3); for (let k = 0; k < n; k++) { const t0 = k * b.u(0.18, 0.3); b.mode(t0, b.u(105, 150), 0.03, 0.5, { glide: 0.4, soft: 0.003 }); b.burst(t0, 0.08, 0.18, { dark: 0.05 }); const m = b.r.int(4, 9); for (let i = 0; i < m; i++) b.bubble(t0 + b.u(0, 0.16), b.u(190, 520), b.u(0.012, 0.03), b.u(0.25, 0.6), { rise: b.u(1.5, 3) }); } }],
  pour: [2, 1.9, (b) => {                                       // the note climbs as the cup fills
    let a = 0, c = 0; const T = 1.6; b.put(0, T, 0, (t) => { const x = t / T, f = 380 + 620 * x * x, k = 2 * Math.sin(Math.PI * f / b.rate); const n = b.noise() * 0.3; a += k * c; const h = n - a - 0.42 * c; c += k * h; return c * 0.55 * Math.min(1, t / 0.08) * Math.min(1, (T - t) / 0.16) * (0.75 + 0.25 * Math.sin(t * 57 + Math.sin(t * 23) * 2)); });
    for (let i = 0; i < 38; i++) { const x = b.u(); b.bubble(x * 1.5 + 0.04, b.u(330, 620) * (1 + 0.5 * x), b.u(0.008, 0.018), b.u(0.08, 0.3), { rise: 2 }); } }],
  cup: [3, 0.24, (b) => { b.mode(0, b.u(450, 490), 0.02, 0.5, { soft: 0.001 }); b.mode(0, b.u(1080, 1160), 0.01, 0.16, { soft: 0.0008 }); b.mode(0, 130, 0.02, 0.4, { soft: 0.0015 }); b.burst(0, 0.002, 0.28, { dark: 0.3, thin: 0.05 }); }],
  sip: [3, 0.7, (b) => { b.rub(0, 0.46, 0.9, { dark: 0.2, thin: 0.035, grain: 90, shape: (x) => Math.min(1, x * 6) * Math.pow(1 - x, 0.7) }); for (let i = 0; i < 6; i++) b.bubble(b.u(0.05, 0.34), b.u(480, 800), 0.01, b.u(0.06, 0.18), { rise: 2 }); b.mode(0.56, 205, 0.035, 0.24, { glide: -0.45, soft: 0.004 }); }],
  exhale: [2, 1.9, (b) => b.rub(0, 1.8, 0.8, { dark: 0.075, thin: 0.022, grain: 9, shape: (x) => Math.pow(Math.sin(Math.PI * Math.pow(x, 0.45)), 1.6) })],
  thunk: [2, 1.2, (b) => { b.mode(0, 41, 0.16, 1, { glide: -0.2, soft: 0.006 }); b.mode(0, ROOT * 1.5, 0.08, 0.42, { soft: 0.004 }); b.burst(0, 0.07, 0.8, { dark: 0.03, soft: 0.004 }); b.mode(0.02, ROOT * 5, 0.05, 0.07, { soft: 0.003 }); b.rub(0.1, 0.9, 0.16, { dark: 0.16, thin: 0.03, grain: 40, shape: (x) => Math.pow(1 - x, 1.6) }); }],
  stem: [4, 0.3, (b) => { b.burst(0.05, 0.0024, 0.6, { dark: 0.3, thin: 0.05 }); b.mode(0.05, b.u(280, 420), 0.008, 0.4, { soft: 0.001 }); b.rub(0, 0.26, 0.4, { dark: 0.25, thin: 0.08, grain: 200 }); }],
  chip: [4, 0.3, (b) => { b.mode(0, b.u(560, 760), 0.012, 0.5, { soft: 0.001 }); b.burst(0, 0.003, 0.5, { dark: 0.3 }); crumbs(b, 0.03, 0.2, 10, 0.22, { dark: 0.5, thin: 0.2 }); }],
  reel: [1, 1.1, (b) => { for (let t = 0, k = 0; t < 0.95; k++) { b.burst(t, 0.0012, 0.35 * Math.exp(-t), { dark: 0.3, thin: 0.06 }); b.mode(t, 520, 0.004, 0.12 * Math.exp(-t)); t += 0.022 + k * 0.0021; } }],
  page: [2, 0.5, (b) => { b.rub(0, 0.34, 0.5, { dark: 0.35, thin: 0.12, grain: 150, shape: (x) => Math.sin(Math.PI * x) ** 1.4 }); }],
  // stone on stone, very heavy: it sticks, gives, runs, and comes to rest
  grind: [2, 3.8, (b) => {
    b.rub(0, 3.3, 0.75, { dark: 0.035, thin: 0.006, grain: 22, shape: (x) => Math.min(1, x * 7) * Math.pow(1 - x, 0.6) }); b.rub(0.1, 3.0, 0.2, { dark: 0.14, thin: 0.04, grain: 60, shape: (x) => Math.sin(Math.PI * Math.pow(x, 0.7)) });
    for (let t = 0.02; t < 3.0;) { const x = t / 3.0, a = Math.sin(Math.PI * Math.min(1, x * 0.9 + 0.08)); b.mode(t, b.u(58, 150), b.u(0.02, 0.05), 0.2 * a * b.u(0.3, 1), { glide: -0.15, soft: 0.005 }); t += b.u(0.02, 0.075) * (1 + 1.6 * x); } b.mode(3.12, 52, 0.13, 0.6, { glide: -0.2, soft: 0.008 }); crumbs(b, 0.4, 3, 34, 0.1);
  }],
  // a great iron hinge, long unused. It catches and lets go, and what it wakes in the iron is in key
  hinge: [2, 3.4, (b) => { const T = 2.7, M = [[2, 0.09, 0.5], [3.01, 0.08, 0.42], [5.03, 0.06, 0.16], [7.05, 0.05, 0.08]]; let t = 0; while (t < T) { const x = t / T, a = Math.pow(Math.sin(Math.PI * Math.min(1, x * 0.92 + 0.04)), 1.3) * b.u(0.5, 1), bend = 1 + 0.05 * Math.sin(x * 5); for (const [h, tau, g] of M) b.mode(t, ROOT * h * bend, tau, g * a * 0.3, { soft: 0.004 }); b.burst(t, 0.004, 0.06 * a, { dark: 0.1, soft: 0.0015 }); t += 1 / (15 + 16 * Math.sin(Math.PI * x) + b.u(-3, 3)); } }],
  // the ground giving something back
  earth: [3, 2.0, (b) => { b.rub(0, 1.5, 0.75, { dark: 0.05, thin: 0.01, grain: 48, shape: (x) => Math.pow(Math.sin(Math.PI * Math.pow(x, 0.6)), 1.2) }); b.rub(0.1, 1.4, 0.24, { dark: 0.22, thin: 0.06, grain: 130, shape: (x) => Math.sin(Math.PI * x) }); for (let i = 0; i < 16; i++) b.mode(b.u(0, 1.2), b.u(56, 120), b.u(0.02, 0.045), b.u(0.1, 0.4), { glide: -0.25, soft: 0.005 }); crumbs(b, 0.3, 1.5, 46, 0.2); }],
  // the lid of an old case: two iron catches, dry wood turning, and it lies open
  lid: [3, 1.3, (b) => { for (const t of [0, b.u(0.09, 0.15)]) { b.burst(t, 0.0016, 0.4, { dark: 0.3, thin: 0.05 }); b.mode(t, b.u(230, 300), 0.014, 0.4, { soft: 0.001 }); } let ph = 0; const f0 = b.u(70, 96); b.put(0.24, 0.62, 0, (t) => { const x = t / 0.62; ph += f0 * (1 + 0.45 * x + 0.1 * Math.sin(x * 19)) / b.rate; return 0.3 * (Math.pow(1 - (ph % 1), 8) - 0.11) * Math.sin(Math.PI * x) ** 2 * (0.65 + 0.35 * b.noise()); }); b.mode(0.9, b.u(98, 116), 0.04, 0.6, { glide: -0.15, soft: 0.003 }); b.burst(0.9, 0.009, 0.2, { dark: 0.08, soft: 0.002 }); }],
  // a metal stud pressed home through heavy cloth: two parts, one of them the answer
  stud: [3, 0.26, (b) => { b.rub(0, 0.03, 0.12, { dark: 0.2, thin: 0.06 }); b.mode(0.012, ROOT * 9, 0.011, 0.5, { soft: 0.0007 }); b.burst(0.012, 0.0013, 0.34, { dark: 0.3, thin: 0.04 }); b.mode(0.03, ROOT * 4, 0.024, 0.75, { glide: -0.04, soft: 0.0012 }); b.mode(0.03, ROOT * 2, 0.03, 0.55, { soft: 0.002 }); b.mode(0.031, ROOT * b.r.pick([16, 18, 20]), 0.007, 0.16, { soft: 0.0006 }); b.burst(0.03, 0.003, 0.3, { dark: 0.16, soft: 0.0007 }); }],
  // a leaf coming out of itself: a soft rub, a crease letting go, a small round sound as it stands
  unfold: [8, 0.42, (b) => { b.rub(0, b.u(0.2, 0.34), 0.5, { dark: b.u(0.16, 0.34), thin: 0.07, grain: 150, shape: (x) => Math.sin(Math.PI * Math.pow(x, 0.8)) ** 2 }); b.burst(b.u(0.03, 0.12), 0.0018, 0.22, { dark: 0.22, thin: 0.04, soft: 0.0008 }); b.bubble(b.u(0.08, 0.18), b.u(230, 480), b.u(0.016, 0.03), b.u(0.2, 0.42), { rise: b.u(0.5, 1.1) }); }],
  // a string struck by felt. arg: its pitch
  felt: [1, 4.6, (b, v, f = 220) => {
    const B = 0.00012; b.burst(0, 0.014, 0.16, { dark: 0.035, soft: 0.003 }); b.mode(0, 92, 0.022, 0.07, { soft: 0.004 });
    for (let n = 1; n <= 9; n++) { const fn = n * f * Math.sqrt(1 + B * n * n), amp = Math.pow(n, -1.75) * Math.exp(-Math.max(0, fn - 500) / 900), tau = 1.5 * Math.pow(220 / f, 0.35) / (1 + 0.42 * (n - 1)), beat = 0.17 + n * 0.05;
      const k = TAU * fn / b.rate, k2 = TAU * (fn + beat) / b.rate; b.put(0, 4.5, 0, (t, i) => amp * (0.62 * Math.sin(k * i) + 0.38 * Math.sin(k2 * i)) * (0.7 * Math.exp(-t / (tau * 0.42)) + 0.3 * Math.exp(-t / (tau * 1.5))) * (1 - Math.exp(-t / 0.0075)) ** 2 * Math.min(1, (4.5 - t) / 0.6)); }
  }],
  // far thunder is one long rolling thing; near thunder has a tear in front
  thunder: [4, 9, (b, v) => {
    const nearby = v >= 3, rolls = Array.from({ length: 16 }, (_, i) => [i ? Math.pow(b.u(), 1.35) * 5.4 : 0, b.u(0.03, 0.14), b.u(0.25, 1.1), b.u(0.3, 1)]);
    b.ch.forEach((d, c) => { let l = 0, m = 0, q = 0, h = 0; for (let i = 0; i < d.length; i++) { const t = i / b.rate; let e = 0; for (const [at, up, dn, g] of rolls) if (t > at) { const x = t - at; e += g * (1 - Math.exp(-x / up)) * Math.exp(-x / dn) * Math.exp(-at * 0.42); } const k = lp1(nearby ? 420 * Math.exp(-t * 0.7) + 90 : 150 * Math.exp(-t * 0.25) + 45, b.rate); l += k * (b.noise() - l); m += k * (l - m); q += k * (m - q); h += 0.012 * (q - h); d[i] = (q - h) * e * Math.min(1, (9 - t) / 1.5); } });
    if (nearby) { let t = 0; for (let i = 0; i < 9; i++) { b.burst(t, b.u(0.012, 0.05), 0.05 * Math.exp(-t * 3), { dark: 0.5, thin: 0.08, pan: b.u(-0.6, 0.6), soft: 0.002 }); t += b.u(0.015, 0.09); } }
  }, 2, 12000],
};
// ---- a fight (fray.js). A light blade: air torn, and a hum that bends as it goes by
const sweep = (b, T, at, f, deep, air) => { let ph = 0, ph2 = 0, l = 0, h = 0; b.put(0, T, 0, (t) => { const x = t / T, e = x < at ? (x / at) ** 2 : Math.exp(-(x - at) * 5.5) * (1 - x), d = f * (1 + deep * Math.exp(-(((x - at) / 0.22) ** 2))) / b.rate, k = lp1(500 + air * e, b.rate); ph += d; ph2 += d * 2.01; l += k * (b.noise() - l); h += lp1(260, b.rate) * (l - h); return e * ((l - h) * 1.5 + 0.34 * Math.sin(TAU * ph + 0.9 * Math.sin(TAU * ph2)) + 0.12 * Math.sin(TAU * ph * 3)); }); };
const partials = (b, t0, f, L, tau, amp, soft = 0.0007) => { for (const [k, g, d] of L) b.mode(t0, f * k * b.u(0.985, 1.015), tau * d, amp * g, { soft }); };
Object.assign(ONCE, {
  'sweep-a': [5, 0.36, (b) => sweep(b, 0.34, b.u(0.2, 0.26), b.u(150, 170), 0.75, 5200)], 'sweep-b': [5, 0.38, (b) => sweep(b, 0.36, b.u(0.22, 0.28), b.u(118, 134), 0.6, 4000)],
  'sweep-c': [4, 0.66, (b) => { sweep(b, 0.62, b.u(0.16, 0.2), b.u(62, 72), 0.85, 2600); b.mode(0.07, b.u(44, 50), 0.09, 0.5, { glide: -0.2, soft: 0.008 }); }],
  // plates: struck iron, its partials leaning, and a body behind it
  'hit-plated': [5, 0.62, (b) => { const f = b.u(265, 330); partials(b, 0, f, [[1, 0.5, 1], [1.483, 0.36, 0.8], [2.31, 0.34, 0.6], [3.87, 0.24, 0.34], [5.41, 0.15, 0.2]], 0.085, 1); b.mode(0, b.u(88, 104), 0.035, 0.9, { glide: -0.25, soft: 0.001 }); b.burst(0, 0.0035, 0.9, { dark: 0.5, thin: 0.08 }); b.rub(0.01, 0.07, 0.2, { dark: 0.6, thin: 0.3, grain: 900, shape: (x) => (1 - x) ** 2 }); }],
  // flesh: wet and dull. A slap, a weight, something that gives
  'hit-flesh': [6, 0.4, (b) => { b.mode(0, b.u(74, 92), 0.05, 1, { glide: -0.42, soft: 0.002 }); b.burst(0, 0.012, 1.1, { dark: 0.12, thin: 0.01, soft: 0.0008 }); b.burst(b.u(0.008, 0.016), 0.016, 0.6, { dark: 0.3, thin: 0.06 }); b.rub(0.02, b.u(0.12, 0.18), 0.55, { dark: 0.22, thin: 0.05, grain: 260, shape: (x) => (1 - x) ** 1.8 }); for (let i = 0; i < 4; i++) b.bubble(b.u(0.02, 0.12), b.u(190, 420), b.u(0.008, 0.016), b.u(0.06, 0.16), { rise: b.u(-0.4, 0.8) }); }],
  // crystal: it rings, and some of it breaks off
  'hit-crystal': [6, 0.95, (b) => { const f = b.u(900, 1180); partials(b, 0, f, [[1, 0.5, 1], [1.335, 0.3, 0.8], [2.02, 0.3, 0.7], [2.76, 0.22, 0.5], [4.1, 0.1, 0.25]], 0.15, 0.9, 0.0005); b.mode(0, b.u(190, 230), 0.02, 0.6, { soft: 0.0008 }); b.burst(0, 0.0014, 0.9, { dark: 0.7, thin: 0.15 }); for (let i = 0; i < 9; i++) { const t = 0.03 + 0.4 * b.u() ** 1.7; b.mode(t, b.u(1700, 4200), b.u(0.008, 0.03), 0.13 * (1 - t * 1.6), { soft: 0.0004 }); b.burst(t, 0.0008, 0.12, { dark: 0.7, thin: 0.3 }); } }],
  // jelly: a heavy drop into deep water
  'hit-jelly': [5, 0.62, (b) => { b.mode(0, b.u(60, 74), 0.075, 1, { glide: 0.45, soft: 0.005 }); b.burst(0, 0.03, 0.8, { dark: 0.07, soft: 0.003 }); b.bubble(0.012, b.u(120, 165), 0.055, 0.8, { rise: 1.6 }); for (let i = 0; i < 8; i++) b.bubble(b.u(0.04, 0.32), b.u(170, 620), b.u(0.012, 0.032), b.u(0.08, 0.26), { rise: b.u(0.8, 2.4) }); b.rub(0.01, 0.3, 0.3, { dark: 0.12, thin: 0.02, grain: 90, shape: (x) => (1 - x) ** 2 }); }],
  // dark: hardly a blow. It is swallowed, and the swallowing goes on for a moment
  'hit-dark': [5, 0.7, (b) => { let ph = 0; const f = b.u(96, 118); b.put(0, 0.6, 0, (t) => { const x = t / 0.6; ph += f * (0.32 + 0.68 * Math.exp(-x * 4.5)) / b.rate; return Math.sin(TAU * ph + 1.3 * Math.sin(TAU * ph * 0.5)) * Math.min(1, t / 0.012) * (1 - x) ** 1.6; }); b.rub(0, 0.3, 0.9, { dark: 0.05, thin: 0.01, shape: (x) => x * x * (x > 0.86 ? (1 - x) / 0.14 : 1) }); b.burst(0, 0.008, 0.5, { dark: 0.1 }); }],
  crack: [4, 0.24, (b) => { for (const t of [0, b.u(0.011, 0.02), b.u(0.03, 0.045)]) { b.burst(t, 0.0022, 0.8 - t * 9, { dark: 0.62, thin: 0.12 }); b.mode(t, b.u(620, 1100), 0.008, 0.4 - t * 4, { soft: 0.0004 }); } b.mode(0, b.u(150, 180), 0.02, 0.6, { glide: -0.3, soft: 0.001 }); }],
  'el-fire': [4, 0.62, (b) => { b.rub(0, 0.55, 0.9, { dark: 0.16, thin: 0.03, grain: 70, shape: (x) => Math.min(1, x * 14) * (1 - x) ** 1.7 }); for (let i = 0; i < 14; i++) b.burst(b.u(0.02, 0.5), b.u(0.0006, 0.002), b.u(0.1, 0.5), { dark: b.u(0.3, 0.6), thin: 0.1 }); }],
  'el-ice': [4, 0.6, (b) => { for (let i = 0; i < 16; i++) { const x = b.u() ** 0.8, t = x * 0.3; b.burst(t, 0.0009, 0.4 * (1 - x * 0.6), { dark: 0.75, thin: 0.3 }); b.mode(t, b.u(1300, 2400) * (1 + x * 0.6), b.u(0.006, 0.04), 0.2 * (1 - x * 0.5), { soft: 0.0004 }); } b.rub(0, 0.28, 0.24, { dark: 0.6, thin: 0.3, grain: 900, shape: (x) => x * (1 - x) * 4 }); }],
  'el-shock': [5, 0.42, (b) => { let t = 0; while (t < 0.26) { const e = 1 - t * 3.4; b.burst(t, b.u(0.0006, 0.003), 0.8 * e * b.u(0.4, 1), { dark: 0.66, thin: 0.12 }); t += b.u(0.002, 0.017); } let ph = 0; b.put(0, 0.3, 0, (x) => { ph += (110 + 40 * (b.noise() > 0.985 ? 1 : 0)) / b.rate; return 0.3 * (2 * (ph % 1) - 1) * (0.5 + 0.5 * Math.sign(Math.sin(x * 190))) * (1 - x / 0.3) ** 1.5; }); }],
  'el-acid': [4, 0.7, (b) => { b.rub(0, 0.62, 0.55, { dark: 0.6, thin: 0.26, grain: 520, shape: (x) => Math.min(1, x * 9) * (1 - x) ** 1.2 }); for (let i = 0; i < 13; i++) b.bubble(b.u(0, 0.5), b.u(340, 1300), b.u(0.005, 0.016), b.u(0.1, 0.34), { rise: b.u(1, 3) }); }],
  // how things leave: thin and fast; thrown; a slow ball; a line of light; many small; spinning; along the ground
  'loose-thin': [5, 0.3, (b) => { b.burst(0, 0.003, 0.8, { dark: 0.5, thin: 0.06 }); b.mode(0, b.u(330, 400), 0.028, 0.6, { glide: -0.5, soft: 0.0008 }); b.rub(0, 0.24, 0.7, { dark: 0.5, thin: 0.16, shape: (x) => Math.min(1, x * 20) * (1 - x) ** 2.4 }); }],
  'loose-lob': [4, 0.4, (b) => { b.mode(0, b.u(96, 118), 0.045, 1, { glide: 0.5, soft: 0.002 }); b.burst(0, 0.014, 0.7, { dark: 0.1, soft: 0.001 }); b.rub(0.02, 0.3, 0.35, { dark: 0.16, thin: 0.03, shape: (x) => Math.sin(Math.PI * x ** 0.6) }); }],
  'loose-orb': [4, 0.7, (b) => { let p = 0; const f = b.u(150, 180); b.put(0, 0.66, 0, (t) => { const x = t / 0.66; p += f * (1 + 0.35 * (1 - x) ** 3) / b.rate; return Math.sin(TAU * p + 2.2 * (1 - x) * Math.sin(TAU * p * 1.51)) * Math.min(1, t / 0.03) * (1 - x) ** 1.3 * (0.75 + 0.25 * Math.sin(t * 95)); }); b.burst(0, 0.02, 0.4, { dark: 0.08, soft: 0.002 }); }],
  'loose-beam': [4, 0.75, (b) => { let p = 0; const f = b.u(520, 600); b.put(0, 0.7, 0, (t) => { const x = t / 0.7; p += f * (0.42 + 0.58 * Math.exp(-x * 5)) / b.rate; return (0.55 * Math.sin(TAU * p + 1.7 * Math.sin(TAU * p * 2.003)) + 0.3 * Math.sin(TAU * p * 0.5)) * Math.min(1, t / 0.004) * (1 - x) ** 1.5; }); b.burst(0, 0.006, 0.8, { dark: 0.6, thin: 0.06 }); b.mode(0, 70, 0.09, 0.7, { glide: -0.3, soft: 0.002 }); }],
  'loose-small': [4, 0.5, (b) => { const n = b.r.int(5, 7); for (let i = 0; i < n; i++) { const t = i * b.u(0.03, 0.05); b.rub(t, 0.09, 0.5, { dark: 0.5, thin: 0.2, shape: (x) => Math.sin(Math.PI * x) }); b.mode(t, b.u(480, 900), 0.014, 0.34, { glide: 0.5, soft: 0.002 }); } }],
  'loose-spin': [4, 0.6, (b) => { let l = 0, h = 0, p = 0; const w = b.u(17, 21); b.put(0, 0.56, 0, (t) => { const x = t / 0.56, g = 0.5 + 0.5 * Math.sin(TAU * w * t * (1 + 0.3 * x)); l += 0.42 * (b.noise() - l); h += 0.1 * (l - h); p += (240 + 60 * g) / b.rate; return ((l - h) * 1.6 * g * g + 0.3 * Math.sin(TAU * p) * g) * Math.min(1, t / 0.02) * (1 - x) ** 1.2; }); b.burst(0, 0.003, 0.5, { dark: 0.4, thin: 0.05 }); }],
  'loose-wave': [4, 0.95, (b) => { b.rub(0, 0.88, 1, { dark: 0.09, thin: 0.012, grain: 60, shape: (x) => Math.min(1, x * 12) * (1 - x) ** 1.5 }); b.rub(0, 0.6, 0.35, { dark: 0.3, thin: 0.08, shape: (x) => Math.min(1, x * 6) * (1 - x) ** 2 }); b.mode(0, b.u(48, 58), 0.12, 0.9, { glide: 0.35, soft: 0.004 }); }],
  turn: [4, 0.85, (b) => { const f = b.u(690, 760); partials(b, 0, f, [[1, 0.5, 1], [1.504, 0.4, 0.9], [2.67, 0.26, 0.55], [4.2, 0.14, 0.3]], 0.16, 0.9, 0.0006); b.burst(0, 0.003, 1, { dark: 0.6, thin: 0.06 }); b.mode(0, 130, 0.03, 0.8, { glide: -0.3, soft: 0.001 }); let p = 0; b.put(0.01, 0.3, 0, (t) => { p += (320 + 2300 * t) / b.rate; return 0.26 * Math.sin(TAU * p) * Math.sin(Math.PI * t / 0.3); }); }],
  dash: [5, 0.42, (b) => { b.rub(0, 0.38, 1, { dark: 0.24, thin: 0.035, shape: (x) => Math.min(1, x * 9) * (1 - x) ** 1.8 }); b.rub(0.02, 0.25, 0.4, { dark: 0.12, thin: 0.02, grain: 80, shape: (x) => (1 - x) ** 1.3 }); b.mode(0, b.u(64, 78), 0.04, 0.5, { glide: 0.6, soft: 0.004 }); }],
  hurt: [5, 0.6, (b) => { b.mode(0, b.u(66, 76), 0.085, 1, { glide: -0.38, soft: 0.0015 }); b.burst(0, 0.012, 1, { dark: 0.16, soft: 0.0006 }); b.mode(0, b.u(168, 196), 0.045, 0.5, { glide: -0.3, soft: 0.001 }); b.mode(0.004, b.u(233, 262), 0.05, 0.3, { glide: -0.3, soft: 0.001 }); b.rub(0.02, 0.32, 0.4, { dark: 0.2, thin: 0.04, grain: 130, shape: (x) => (1 - x) ** 2 }); }],
  'hum-on': [2, 0.7, (b) => { let p = 0, q = 0; b.put(0, 0.66, 0, (t) => { const x = t / 0.66, f = ROOT * 2 * (0.5 + 0.5 * (1 - Math.exp(-x * 9))); p += f / b.rate; q += f * 3.01 / b.rate; return (0.6 * Math.sin(TAU * p + (2.4 * Math.exp(-x * 5) + 0.3) * Math.sin(TAU * q)) + 0.12 * Math.sin(TAU * p * 6)) * Math.min(1, t / 0.02) * (1 - x) ** 1.2; }); b.burst(0, 0.005, 0.5, { dark: 0.5, thin: 0.08 }); b.rub(0, 0.18, 0.4, { dark: 0.5, thin: 0.14, shape: (x) => (1 - x) ** 2 }); }],
  'hum-off': [2, 0.5, (b) => { let p = 0; b.put(0, 0.46, 0, (t) => { const x = t / 0.46, f = ROOT * 2 * (1 - 0.6 * x * x); p += f / b.rate; return (0.6 * Math.sin(TAU * p + 0.7 * Math.sin(TAU * p * 3.01)) + 0.1 * Math.sin(TAU * p * 6)) * Math.min(1, t / 0.015) * (1 - x) ** 1.6; }); b.burst(0.4, 0.002, 0.12, { dark: 0.3 }); }],
});
const SURFACES = Object.keys(FEET);
for (const s of SURFACES) ONCE['step-' + s] = [5, 0.42, (b) => FEET[s](b)];
export const VARIANTS = Object.fromEntries(Object.entries(ONCE).map(([k, v]) => [k, v[0]]));
export const NAMES = { beds: Object.keys(BEDS), rooms: Object.keys(ROOMS), once: Object.keys(ONCE), surfaces: SURFACES };

// name: 'pink', 'room', 'drip:3' (a variant), 'felt:0' with arg = pitch, 'chorus' with arg = {...}
export function draw(name, arg = null) {
  const [base, v = '0'] = name.split(':'), seed = hash2(hashStr(name), arg?.seed ?? 0x5e1f);
  if (BEDS[base]) return BEDS[base](seed, arg ?? undefined);
  if (ROOMS[base]) return ROOMS[base](seed, arg?.rate ?? 48000);
  const o = ONCE[base]; if (!o) throw new Error('no such sound: ' + name);
  const [, sec, f, chans = 1, rate = 32000] = o, b = new Brush(rate, sec, chans, seed);
  f(b, Number(v), arg ?? undefined); return b.done({ peak: 0.9 });
}
