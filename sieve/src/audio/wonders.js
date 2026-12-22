// What is found, and what is made of it: air that trembles where something is not seen yet, things
// from elsewhere, buried cases, outlines, a hillside filling; two natures meeting, a mix, a button;
// and what minds you, or asks more of you than you have.
//
// One language throughout. Hollow (a breath with a pitch in it and no tone) is what is not there
// for you, or not yet; the same pitch with a body is what is. What belongs to elsewhere is heard
// upside down (tuning.js, mirror) until it is recorded, and then the right way up.
import { clamp, lerp, smooth } from '../core/math.js';
import { ranked } from '../essence/essence.js';
import { MUL, STILL, TIDE } from '../essence/tones.js';
import { ROOT, near, even, mirror, rough, intoHall } from './tuning.js';
import { hum, voice, breath, glass, pad, bend, felt } from './instruments.js';
import { matter } from './score.js';
import { petal } from './fork.js';
import { to } from './rack.js';

const PLAIN = [1, 0, 0, 0, 0, 0, 0, 0];
export const OPPOSITE = [7, 2, 1, 5, 6, 3, 4, 0];                // what a fish makes of each: Still and Spark, Tide and Ember, Haze and Glass, Gale and Loam
const GROW = 5, V = 22;                                         // seconds a hillside takes to fill; meters a second
// a hard place's own air, by nature: the band its noise is in (times its tone), how narrow, how much of it, what wave, what shakes it
const HARD = [[2, 0.8, 0.5, 'sub', 0], [3, 0.7, 1, 'hum', 1], [2.5, 0.6, 1, 'warm', 1], [3, 2.5, 1.5, 'hum', 1], [4, 9, 2.6, 'hum', 2], [6, 16, 1.6, 'hum', 2], [2, 1.2, 0.8, 'bow', 2], [5, 4, 1, 'soft', 3]];

export class Wonders {
  constructor(R, S) { this.R = R; this.r = R.r; this.S = S; this.thin = null; this.waves = []; this.behind = null; this.hard = null; this.seenAt = -9; this.turn = 0; this.mixed = null; }
  get now() { return this.R.ctx.currentTime; }
  setWorld() { this.thin = null; this.waves.length = 0; }
  shot(name, o) { return this.S.hands.play(name, o); }
  // meters from here, or what is given instead
  _dist(pos, d = 12) { const e = this.S.s.player.eye || this.S.s.player.pos; const l = pos && e ? Math.hypot(pos[0] - e[0], pos[1] - e[1], pos[2] - e[2]) : d; return Number.isFinite(l) ? l : d; }

  update(dt, s, now) {
    this._air(s, now); this._behind(s, now); this._hard(dt, s, now); for (const W of this.waves) this._wave(W, s, now); if (this.waves.length && now > this.waves[0].t + GROW + 1) this.waves.shift();
  }
  // something that sounds until it is told to stop: { on, out, all, cuts, p }
  _live() { const R = this.R, out = R.g(0), p = R.ctx.createStereoPanner(), now = this.now; out.connect(p); p.connect(R.forkBus); const L = { out, p, all: [], cuts: [], osc: (hz, dest, wave = null) => { const o = R.ctx.createOscillator(); if (wave) o.setPeriodicWave(R.waves[wave]); o.frequency.value = hz; o.connect(dest); o.start(now); L.all.push(o); return o; }, from: (src, dest) => { src.connect(dest); L.cuts.push([src, dest]); } }; return L; }
  _end(L, tau) { const now = this.now, T = now + tau * 8 + 0.05; L.out.gain.cancelScheduledValues(now); L.out.gain.setTargetAtTime(0, now, tau); L.out.gain.setValueAtTime(0, T); for (const o of L.all) o.stop(T + 0.03); this.R.hold(T, L.p, L.cuts); }

  // ---------------------------------------------------------------- where the air is thin
  // It trembles, faster as you come near, and does not say what it is. The ring answers it.
  trembles(d) { this.thin = { pos: d.pos || null, until: this.now + (d.pos ? 240 : 7), at: this.now, L: this.thin?.L || null }; }
  _air(s, now) {
    const T = this.thin, R = this.R; if (!T) { if (this.airL) { this._end(this.airL, 0.3); this.airL = null; } return; }
    const d = this._dist(T.pos, 14), on = s.mode === 'foot' && !(s.other > 0.3) && now < T.until ? 1 : 0, k = on * smooth(50, 9, d); if (d > 160 || now > T.until + 3) { this.thin = null; return; }
    if (!this.airL) { if (k < 0.02) return; const L = this.airL = this._live(), C = ranked(s.world?.chord || PLAIN), t = C[1] ?? C[0] ?? STILL, f = near(t, 470), am = R.g(0.6, L.out), lfo = R.g(0.4, am.gain); L.beat = L.osc(3, lfo); L.osc(f, R.g(0.62 * even(f), am), 'hum'); L.osc(f * 1.5 + 0.7, R.g(0.17 * even(f * 1.5), am), 'hum'); const q = R.f('bandpass', f * 2, 9), g = R.g(1.5, am); q.connect(g); L.from(R.pink, q); L.p.connect(R.g(0.9 * intoHall(f), R.hall)); }
    const L = this.airL; to(L.out.gain, 0.034 * k * (0.35 + 0.65 * k), now, k ? 0.7 : 0.4); to(L.beat.frequency, 2.6 + 3.6 * k, now, 0.5); if (T.pos) to(L.p.pan, this.S._pan(T) * 0.8, now, 0.15); if (k < 0.004) { this._end(L, 0.2); this.airL = null; }
  }

  // ---------------------------------------------------------------- from elsewhere
  // a ring has reached it. The air is drawn in, and there it is: its own chord, the wrong way up
  shown(d) {
    this.thin = null; const R = this.R, r = this.r, now = this.now, S = this.S.score, pan = this.S._pan(d) * 0.75, chord = d.site?.chord || [0, 0, 0, 0.5, 0, 0.5, 0, 0], far = clamp((d.dist ?? this._dist(d.pos)) / 90, 0.1, 1), more = now - this.seenAt < 2.2; this.seenAt = now; const g = (more ? 0.6 : 1) * lerp(1, 0.62, far);
    const T = ranked(chord), fs = []; for (const x of [near(T[0] ?? 5, 300), near(T[1] ?? TIDE, 420), near(T[2] ?? T[0] ?? 3, 600), near(STILL, 880)]) { let f = mirror(x); if (S._rough(f, now) > 0.55) f = x; if (!fs.some((y) => Math.abs(y - f) < 1 || rough(y, f) > 0.55)) fs.push(f); } if (more) fs.length = Math.min(2, fs.length); fs.sort((a, b) => a - b); if (this.turn++ % 3 === 1) fs.reverse();
    const gap = r.range(0.14, 0.24); breath(R, fs[fs.length - 1], { when: now + 0.02, a: 0.09, h: 0.02, r: 0.62, gain: 0.05 * g, q: 9, hall: 0.6, pan, back: true, dest: R.forkBus });
    fs.forEach((f, i) => (i ? glass : hum)(R, f, { when: now + 0.6 + i * gap, a: 0.28 + i * 0.1, h: 0.5, r: r.range(4.4, 6), gain: 0.058 * g / (1 + i * 0.12), pan: pan + (i % 2 ? 0.3 : -0.3), hall: 1.3 + far * 0.5, bright: 1500, dest: R.forkBus }));
  }
  // it is in the book: the same chord, the right way up, with a floor
  recorded(d) {
    const R = this.R, now = this.now, chord = d.echo?.chord || [0, 0, 0, 0.4, 0, 0.6, 0, 0], T = ranked(chord), t = now + 0.12; this.shot('page', { gain: 0.055, when: now + 0.3, lp: 2300, room: 0.1 }); this.S.dim(0.6, 0.8, 2);
    hum(R, 110.25, { when: t, a: 0.35, h: 0.8, r: 5.5, gain: 0.12, hall: 0.3, dest: R.forkBus }); const fs = [220.5]; for (const x of [near(T[0] ?? 5, 330), near(T[1] ?? TIDE, 480), near(T[2] ?? T[0] ?? 3, 660)]) if (!fs.some((y) => Math.abs(y - x) < 1 || rough(x, y) > 0.55)) fs.push(x);
    fs.forEach((f, i) => { voice(R, f, { when: t + i * 0.13, a: 0.32, h: 0.7, r: 5.6, gain: 0.058, pan: (i / Math.max(1, fs.length - 1) - 0.5) * 1.1, hall: 1.2, bright: 1700, vowel: 0.62, wide: false, dest: R.forkBus }); }); felt(R, fs[1] ?? 220.5, { when: t, gain: 0.13, hall: 1, dest: R.forkBus }); glass(R, near(T[0] ?? 5, 990), { when: t + 0.75, a: 0.8, h: 0.4, r: 4.5, gain: 0.018, pan: 0.45, hall: 1.8, dest: R.forkBus });
  }

  // ---------------------------------------------------------------- buried
  // it knocks, down there
  under(d) { this.thin = null; const now = this.now, pan = this.S._pan(d) * 0.7, k = 1 / (1 + (d.dist ?? this._dist(d.pos)) / 60); for (const [t, g, rt] of [[0.1, 0.3, 0.62], [0.42, 0.22, 0.58]]) this.shot('knock', { gain: (0.09 + 0.75 * g) * k, rate: rt, lp: 340, pan, when: now + t, far: 0.35, dest: this.R.forkBus }); hum(this.R, 82.6875, { when: now + 0.05, a: 0.5, h: 0.2, r: 2.6, gain: 0.09 * k, pan, hall: 0.2, dest: this.R.forkBus }); }
  // up out of the ground (1.3 s), then the lid
  unearth(d) {
    const R = this.R, r = this.r, now = this.now, pan = this.S._pan(d) * 0.4, o = { pan, dest: R.forkBus, room: 0 }; this.shot('earth', { gain: 0.36, rate: r.range(0.92, 1.05), lp: 2600, when: now + 0.02, ...o }); this.shot('step-soil', { gain: 0.16, lp: 700, rate: 0.6, ...o });
    bend(R, ROOT, ROOT * 2, { when: now + 0.02, a: 0.8, h: 0.3, r: 1.9, at: 0.15, over: 0.42, gain: 0.15, wave: 'sub', bright: 420, hall: 0.3, pan, dest: R.forkBus }); this.shot('knock', { gain: 0.2, rate: 0.72, lp: 700, when: now + 1.22, ...o }); this.shot('lid', { gain: 0.17, rate: r.range(0.94, 1.05), lp: 2400, when: now + 1.4, ...o });
  }
  // and what is in it: warm air that has been shut in for a long time, the thing itself, and far off the place it grew
  opened(d) {
    const R = this.R, now = this.now, t = now + 0.12, chord = d.item?.chord || PLAIN, from = ranked(d.from?.chord || chord), T = ranked(chord); this.shot('exhale', { gain: 0.12, rate: 1.25, lp: 1700, when: now + 0.02 });
    hum(R, 165.375, { when: t, a: 0.4, h: 0.6, r: 4, gain: 0.07, hall: 0.6, dest: R.forkBus }); [near(T[0] ?? 0, 330), near(T[1] ?? TIDE, 440), near(T[0] ?? 0, 661.5)].forEach((f, i) => petal(R, f, { when: t + 0.05 + i * 0.16, a: 0.08, r: 2.4, gain: 0.05 - i * 0.008, pan: (i - 1) * 0.35, bright: 1500, hall: 1 }));
    const a = near(from[0] ?? 0, 480); matter(from[0] ?? 0, a)(R, a, { when: t + 1.0, a: 1.4, h: 0.6, r: 5.5, gain: 0.034, pan: 0.6, hall: 1.9, bright: 1400, vowel: 0.6, dest: R.forkBus }); if (from[1] !== undefined) breath(R, near(from[1], 620), { when: t + 1.7, a: 1.2, h: 0.4, r: 4.5, gain: 0.03, pan: -0.6, hall: 1.9, dest: R.forkBus });
  }

  // ---------------------------------------------------------------- life that is not there for you, and then is
  // what gathering sounds like, without the thing: the same tones as breath, leaning up toward a note they never reach
  ghosts(d) {
    const R = this.R, r = this.r, now = this.now, T = [...new Set((d.tones || [0]).filter((t) => t >= 0 && t < 8))].slice(0, 4), again = now < (this.ghosted || 0); this.ghosted = now + 14; if (again && T.length > 1) { const k = this.turn++ % T.length; T.splice(0, T.length, T[k]); }     // (each ring shows them; after the first, one of them speaks for the rest)
    const n = T.length * (again ? 2 : 1); T.forEach((t, j) => {
      const base = now + 0.25 + j * 0.42; [near(t, 330), near(t, 495)].forEach((f, i) => { const w = base + i * r.range(0.32, 0.5), pan = clamp((T.length > 1 ? j / (T.length - 1) - 0.5 : 0) * 1.4 + (i ? 0.45 : -0.45) + r.range(-0.15, 0.15), -0.95, 0.95); breath(R, f, { when: w, a: 0.55, h: 0.1, r: 1.9, gain: (i ? 0.058 : 0.08) / Math.sqrt(n), q: 17, loosen: true, hall: 1.4, pan, dest: R.forkBus }); if (!i) bend(R, f * 0.955, f * 0.99, { when: w + 0.05, a: 0.6, h: 0.05, r: 0.8, at: 0.1, over: 0.45, gain: 0.02 / Math.sqrt(n), bright: 800, hall: 1.2, wave: 'soft', pan, dest: R.forkBus }); });
      this.shot('unfold', { gain: 0.05, rate: 0.8, lp: 900, when: base + 0.2, pan: r.range(-0.7, 0.7), dest: R.forkBus });
    });
  }
  // and the hillside fills: from your feet outward, leaf by leaf, for five seconds
  grow(tone) { const now = this.now, W = this.waves[this.waves.length - 1]; if (W && now - W.t < 0.6) { if (!W.tones.includes(tone)) W.tones.push(tone); return; } if (this.waves.length > 1) return; const R = this.R, t = now + 0.5; this.waves.push({ t, tones: [tone], next: t, k: 0 });
    // the ground under it: one long swell that opens as it goes
    const q = R.f('bandpass', 180, 0.7), e = R.g(0), T = GROW + 1.6; R.pink.connect(q); q.connect(e); e.connect(R.wet); e.connect(R.g(0.4, R.hallIn)); q.frequency.setValueAtTime(180, t); q.frequency.exponentialRampToValueAtTime(1100, t + GROW * 0.7); q.frequency.exponentialRampToValueAtTime(600, t + T); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.1, t + 1.1); e.gain.linearRampToValueAtTime(0.045, t + GROW * 0.75); e.gain.linearRampToValueAtTime(0, t + T); R.hold(t + T, e, [[R.pink, q]]); }
  _wave(W, s, now) {
    const R = this.R, r = this.r, inside = s.player.indoor > 0.5; while (W.next < now + 0.1 && W.next < W.t + GROW) {
      const x = (W.next - W.t) / GROW, at = Math.max(now + 0.01, W.next), side = (W.k % 2 ? 1 : -1) * r.range(0.25, 1) * smooth(-0.1, 0.35, x), d = x * GROW * V, near_ = 1 / (1 + d / 30), t = W.tones[W.k % W.tones.length], hz = lerp(210, 760, Math.pow(x, 0.7)) * r.range(0.8, 1.25), f = near([t, t, STILL, TIDE, t][W.k % 5], hz), lp = lerp(3600, 1300, x) * (inside ? 0.7 : 1);
      this.shot('unfold', { gain: (0.09 + 0.3 * near_) * r.range(0.6, 1) * (inside ? 1.15 : 1), rate: r.range(0.75, 1.15) * lerp(0.85, 1.25, x), pan: side, lp, when: at, dest: R.wet, hall: 0.15 + 0.5 * x, weight: 0.7 });
      if (W.k % 2 === 0 && R.free(0.75)) petal(R, f, { when: at + 0.05, a: 0.1, r: 0.9 + 0.9 * x, gain: 0.042 * lerp(1, 0.6, x) * r.range(0.7, 1), pan: side, bright: lerp(1500, 1000, x), hall: 0.6 + 1.1 * x, dest: R.wet, two: false }); W.k++;
      W.next += lerp(0.15, 0.075, Math.sin(Math.PI * Math.min(1, x * 1.1))) * r.range(0.6, 1.5) * (x > 0.75 ? 1.6 : 1) * (R.low ? 2 : 1);
    }
  }
  sprout(d) { const R = this.R, now = this.now, pan = this.S._pan(d) * 0.6, T = ranked(d.chord || d.spec?.chord || d.item?.chord || this.S.score.place.chord); this.shot('unfold', { gain: 0.2, pan, lp: 3000, dest: R.forkBus }); this.shot('unfold', { gain: 0.13, rate: 1.2, pan, lp: 3000, when: now + 0.3, dest: R.forkBus }); [near(T[0] ?? 0, 330), near(T[1] ?? TIDE, 495), near(MUL[T[0] ?? 0][T[1] ?? TIDE], 661.5)].forEach((f, i) => petal(R, f, { when: now + 0.15 + i * 0.2, a: 0.07, r: 1.8, gain: 0.034, pan: pan + (i === 2 ? 0 : i ? 0.3 : -0.3), hall: 1, bright: 1400 })); }

  // ---------------------------------------------------------------- made
  // two natures in one person for the first time: two notes, apart and rubbing, that find each other; and then what they make together
  pair(d) {
    const R = this.R, t = this.now + 0.4, a = d.a ?? 0, b = d.b ?? 1, k = d.first === false ? 0.6 : 1, fa = near(a, 262); let fb = near(b, 400); if (rough(fa, fb) > 0.5) fb = near(b, 760); this.S.dim(0.45, 0.7, 6);
    for (const [f, from, side] of [[fa, fa * 1.06, -1], [fb, fb * 0.944, 1]]) for (const [when, pan, g, r, x] of [[t, side * 0.9, 0.06, 2.4, from], [t + 1.9, side * 0.28, 0.064, 7, x0(from, f)]]) bend(R, x, f, { when, a: 1.2, h: 1, r, at: when === t ? 1.4 : 0.1, over: 0.5, gain: g * k, bright: 1300, wave: side < 0 ? 'warm' : 'soft', pan, hall: 1.1, dest: R.forkBus });
    const c = MUL[a][b], fc = near(c, 620); hum(R, 110.25, { when: t + 2.9, a: 0.9, h: 1, r: 6, gain: 0.085 * k, hall: 0.3, dest: R.forkBus }); felt(R, fa, { when: t + 3.1, gain: 0.12 * k, pan: -0.15, dest: R.forkBus }); felt(R, fb, { when: t + 3.18, gain: 0.1 * k, pan: 0.15, dest: R.forkBus }); matter(c, fc)(R, fc, { when: t + 3.9, a: 1.2, h: 0.8, r: 6, gain: 0.034 * k, hall: 1.6, bright: 1600, vowel: 0.65, dest: R.forkBus });
  }
  // nobody has had this before: everything in it is drawn together, and opens
  made(d) {
    const R = this.R, now = this.now, t = now + 0.75, v = d.first === false ? 0.6 : 1, T = ranked(d.item?.chord || PLAIN), fs = [near(T[0] ?? 0, 220)]; for (const x of [near(T[1] ?? TIDE, 330), near(T[2] ?? T[0] ?? 0, 495), near(T[0] ?? 0, 700), near(T[1] ?? STILL, 880)]) if (!fs.some((y) => Math.abs(x - y) < 1 || rough(x, y) > 0.5)) fs.push(x);
    for (const s of [-1, 1]) breath(R, fs[fs.length - 1] * (s < 0 ? 0.5 : 1), { when: now + 0.02, a: 0.1, h: 0.02, r: 0.66, gain: 0.042 * v, q: 8, pan: s * 0.8, hall: 0.4, back: true, dest: R.face }); hum(R, 110.25, { when: t, a: 0.25, h: 0.5, r: 3.6, gain: 0.08 * v, hall: 0.3, dest: R.face }); fs.forEach((f, i) => petal(R, f, { when: t + i * 0.075, a: 0.07, r: 2.6, gain: 0.062 * v / (1 + i * 0.15), pan: (i % 2 ? 1 : -1) * 0.18 * i, bright: 1500, hall: 1, dest: R.face }));
  }
  // one more thing into the glass. Each kind does to the sound what it does to the mix
  mix(d) {
    const R = this.R, now = this.now, t = now + 0.03, k = d.kind, tone = d.tone ?? 0, i = clamp(d.step | 0, 0, 4), f = near(tone, 262 + i * 70), pan = (i - 1) * 0.16, o = { dest: R.face, pan }; this.mixed = { tone, f };
    if (k === 'crystal') { this.shot('chip', { gain: 0.075, lp: 2400, ...o }); for (const c of [0.952, 1.05]) bend(R, f * c, f, { when: t, a: 0.12, h: 0.35, r: 1.5, at: 0.12, over: 0.16, gain: 0.036, bright: 1700, hall: 0.6, wave: 'soft', dest: R.face, pan: c < 1 ? -0.4 : 0.4 }); petal(R, f * 2, { when: t + 0.55, a: 0.05, r: 1.1, gain: 0.018, bright: 1900, hall: 0.8, ...o }); }
    else if (k === 'fish') { this.shot('plop', { gain: 0.09, lp: 1800, ...o }); const g = near(OPPOSITE[tone], f), low = f / 2; bend(R, f, g, { when: t, a: 0.12, h: 0.4, r: 1.6, at: 0.35, over: 0.13, gain: 0.046, bright: 1500, hall: 0.7, wave: 'soft', dest: R.face, pan: -0.3 }); bend(R, near(OPPOSITE[tone], low), near(tone, low), { when: t, a: 0.12, h: 0.4, r: 1.6, at: 0.35, over: 0.13, gain: 0.036, bright: 1300, hall: 0.7, wave: 'warm', dest: R.face, pan: 0.3 }); }
    else if (k === 'note') { voice(R, near(tone, 480), { when: t, a: 0.3, h: 0.6, r: 2.6, gain: 0.05, bright: 1700, vowel: 0.7, wide: false, hall: 1.1, ...o }); }
    else { this.shot('pour', { gain: 0.09, rate: 1.05 + 0.09 * i, lp: 2200, secs: 0.75, ...o }); petal(R, f, { when: t + 0.12, a: 0.13, r: 1.5, gain: 0.044, bright: 1300, hall: 0.6, ...o }); if (k !== 'water') petal(R, f * 1.5, { when: t + 0.3, a: 0.2, r: 1.2, gain: 0.012, bright: 1300, hall: 0.8, dest: R.face, pan: -pan }); }
  }

  // ---------------------------------------------------------------- what minds you
  // a herd looks up: the grazing stops, and so does everything small
  watch(d) { const now = this.now; if (now < (this.watched || 0)) return; this.watched = now + 5; this.S.outside.still = 0; this.S.dim(0.7, 0.45, 1.6, 6); const k = 1 / (1 + (d.dist ?? this._dist(d.pos, 25)) / 30), pan = this.S._pan(d) * 0.8, o = { pan, dest: this.R.out, far: 0.12 }; this.shot('exhale', { gain: 0.2 * k, rate: 2.5, lp: 1500, when: now + 0.12, ...o }); this.shot('step-grass', { gain: 0.16 * k, rate: 0.85, lp: 1800, ...o }); }
  // it moves while you look away. Nothing one could point at: two low tones that do not agree, the wrong way round between the ears. Turn, and it was never there
  stalks(d) { if (d.seen) { this.behind = null; return; } this.behind = { pos: d.pos || null, dist: d.dist ?? 20, being: d.being || null, until: this.now + 6 }; }
  _behind(s, now) {
    const B = this.behind, R = this.R; if (!B || now > B.until || B.being?.lit > 0 || s.mode !== 'foot' || s.other > 0.3) { if (!(B?.being && now < B.until)) this.behind = null; if (this.backL) { this._end(this.backL, 0.035); this.backL = null; } return; }
    if (!this.backL) { const L = this.backL = this._live(), q = R.f('lowpass', 620, 0.4, L.out), l = R.g(1), rr = R.g(-0.85), m = R.ctx.createStereoPanner(), n = R.ctx.createStereoPanner(); m.pan.value = -1; n.pan.value = 1; l.connect(m); rr.connect(n); m.connect(q); n.connect(q); for (const [hz, g] of [[ROOT * 2, 0.5], [ROOT * 2 * 16 / 15, 0.42], [ROOT * 3 * 1.02, 0.2]]) { const a = R.g(g); L.osc(hz, a, 'hum'); a.connect(l); a.connect(rr); } const b = R.f('bandpass', 260, 1.2), bg = R.g(1.1); L.from(R.pink, b); b.connect(bg); bg.connect(l); bg.connect(rr); }
    const d = B.pos ? this._dist(B.pos) : B.dist; to(this.backL.out.gain, 0.045 / (1 + d / 14), now, 1.3);
  }
  // it has gone by, and something of yours with it
  took(d) { this.behind = null; const R = this.R, now = this.now; this.S.dim(0.2, 0.4, 1.6, 7); this.shot('cloth', { gain: 0.21, rate: 1.4, pan: -0.5, lp: 3400 }); this.shot('cloth', { gain: 0.16, rate: 1.15, pan: 0.6, when: now + 0.16, lp: 2600 }); this.shot('exhale', { gain: 0.16, rate: 2.3, lp: 1300, pan: 0.7, when: now + 0.2, far: 0.3 }); hum(R, 82.6875, { when: now + 0.1, a: 0.12, h: 0.1, r: 2.2, gain: 0.11, hall: 0.2, dest: R.forkBus }); if (d.item?.chord) { const f = near(ranked(d.item.chord)[0] ?? 0, 330); bend(R, f, f * 0.8909, { when: now + 0.5, a: 0.15, h: 0.1, r: 1.6, at: 0.2, over: 0.4, gain: 0.03, hall: 1, bright: 900, dest: R.forkBus }); } }
  // it wants you to come along; and it is here that it wanted you
  leads(d) { const spec = d.being?.spec || d.spec, pos = d.pos || d.being?.pos, pan = this.S._pan({ pos }), dist = this._dist(pos); if (spec) this.S.calls.speak(spec, { dist, pan, quiet: 0.8 }); const t = ranked(spec?.chord || PLAIN)[0] ?? 0, now = this.now; [near(t, 330), near(t, 330) * 1.5].forEach((f, i) => petal(this.R, f, { when: now + 1.1 + i * 0.28, a: 0.12, r: 1.4, gain: 0.02, pan: pan * 0.7, hall: 1.2, bright: 1100 })); }
  there(d) { const spec = d.being?.spec || d.spec, pos = d.pos || d.being?.pos, pan = this.S._pan({ pos }), dist = this._dist(pos); if (spec) this.S.calls.speak(spec, { dist, pan, quiet: 0.7 }); const t = ranked(spec?.chord || PLAIN)[0] ?? 0, now = this.now; [near(t, 330) * 1.5, near(t, 330), 220.5].forEach((f, i) => petal(this.R, f, { when: now + 0.9 + i * 0.22, a: 0.1, r: 1.7, gain: 0.022, pan: pan * 0.7, hall: 1.2, bright: 1100 })); }

  // ---------------------------------------------------------------- what asks who you are
  // a hard place has a sound before it has a look. Not ready, it is two notes that cannot agree and it comes in from the sides; ready, they are one, and it hums
  _hard(dt, s, now) {
    const H = s.hold, R = this.R; if (!H || s.mode === 'boot') { if (this.hardL) { this._end(this.hardL, 0.5); this.hardL = null; this.close = 0; } return; }
    const tone = clamp(H.tone | 0, 0, 7), depth = clamp(+H.depth || 0, 0, 1), by = clamp(+(H.near ?? 1) || 0, 0, 1), ready = clamp(+H.ready || 0, 0, 1), close = clamp(+H.close || 0, 0, 1); this.close = close; if (this.hardL && this.hardL.tone !== tone) { this._end(this.hardL, 0.4); this.hardL = null; }
    const [band, Q, air, wave, shake] = HARD[tone], f = near(tone, 150); if (!this.hardL) { const L = this.hardL = this._live(); L.tone = tone; const lid = L.lid = R.f('lowpass', 500, 0.4, L.out), m = R.g(0.8, lid); L.a = L.osc(f, R.g(0.5, m), wave); L.b = L.osc(f, R.g(0.42, m), wave); L.fifth = R.g(0, lid); L.osc(f * 1.5, L.fifth, 'hum'); L.osc(f / 2, R.g(0.35, lid), 'hum');
      if (shake) { const d = R.g([0, 0.2, 0.3, 0.6][shake], m.gain); L.from([null, R.sway[1], R.bowing, R.quiver][shake], d); }
      // its air, wide: one side a little late
      const q = L.q = R.f('bandpass', f * band, Q), late = R.ctx.createDelay(0.05), x = R.ctx.createStereoPanner(), y = R.ctx.createStereoPanner(), g = L.air = R.g(0); late.delayTime.value = 0.021; x.pan.value = -0.9; y.pan.value = 0.9; L.from(R.pink, q); q.connect(g); g.connect(x); g.connect(late); late.connect(y); x.connect(L.out); y.connect(L.out); L.p.connect(R.g(0.5, R.hallIn)); }
    const L = this.hardL, ok = smooth(0.55, 1, ready), no = 1 - ok; to(L.out.gain, (0.03 * by * by + 0.073 * depth) * (1 + 0.7 * close * no) * lerp(1, 0.72, ok), now, 0.6); to(L.b.frequency, f + no * (1.6 + 4.2 * depth), now, 0.5); to(L.fifth.gain, 0.3 * ok, now, 0.8); to(L.lid.frequency, lerp(lerp(420, 1150, depth), 760, ok), now, 0.5); to(L.air.gain, air * (0.5 + 0.9 * depth) * lerp(1, 0.4, ok), now, 0.6); to(L.q.frequency, f * band * (1 + 0.3 * close * no), now, 0.6);
  }
  rim(d) { const R = this.R, t = clamp(d.hold?.tone ?? d.tone ?? 0, 0, 7), f = near(t, 330), now = this.now; if ((d.ready ?? 0) >= 1) { [f, f * 1.5].forEach((x, i) => petal(R, x, { when: now + 0.05 + i * 0.16, a: 0.12, r: 1.9, gain: 0.04, hall: 1, bright: 1300 })); return; } breath(R, f, { when: now + 0.05, a: 0.4, h: 0.2, r: 1.8, gain: 0.055, q: 24, loosen: true, hall: 1, dest: R.forkBus }); }
  afar(d) { const R = this.R, t = clamp(d.hold?.tone ?? d.tone ?? 0, 0, 7), f = near(t, 300), pan = this.S._pan(d.hold?.pos ? d.hold : d) * 0.8, now = this.now; matter(t, f)(R, f, { when: now + 0.1, a: 2.2, h: 0.6, r: 5, gain: 0.04, hall: 1.7, pan, bright: 1100, vowel: 0.3, far: 0.4, dest: R.forkBus }); }
  // you wake: nothing, for as long as it takes to notice; then the cabin, and somebody has left the coffee on
  lost() { const R = this.R, now = this.now; this.close = 0; this.thin = null; this.S.dim(0.03, 0.05, 3.2, 9); this.S.score.rest(12); breath(R, 220.5, { when: now + 0.01, a: 0.1, h: 0.02, r: 0.5, gain: 0.07, q: 3, hall: 0, back: true, dest: R.forkBus }); hum(R, ROOT, { when: now + 0.45, a: 0.1, h: 0.1, r: 2, gain: 0.1, hall: 0, dest: R.forkBus }); const at = { room: 0.4, pan: 0.15 }; this.shot('gurgle', { gain: 0.12, lp: 2000, when: now + 3.1, ...at }); for (const [t, g] of [[4.1, 0.09], [4.7, 0.07], [5.6, 0.05], [7, 0.04]]) this.shot('drip', { gain: g, when: now + t, lp: 2300, ...at }); this.shot('cup', { gain: 0.07, when: now + 6.2, lp: 2000, rate: 0.95, room: 0.4 }); hum(R, 110.25, { when: now + 3.4, a: 2.2, h: 1.4, r: 6, gain: 0.07, hall: 0.4, dest: R.forkBus }); }
  // a swallow of something warm, out here; and three minutes later, that it was only lent
  flask(d) {
    const R = this.R, now = this.now, T = ranked(d.brew?.chord || this.S.s.self?.chord || PLAIN), a = T[0] ?? 0, b = T[1] ?? TIDE; if (d.on === false) { [near(b, 440), near(a, 300)].forEach((f, i) => bend(R, f, f * (i ? 1 : 0.944), { when: now + 0.1 + i * 0.9, a: 0.6, h: 0.2, r: 3.2, at: 0.8, over: 0.6, gain: 0.045, bright: 900, wave: 'hum', hall: 1.1, pan: i ? 0.15 : -0.25, dest: R.forkBus })); this.shot('exhale', { gain: 0.07, when: now + 1.4, rate: 0.9, lp: 1500 }); return; }
    this.shot('tap', { gain: 0.09, rate: 0.9, lp: 1500 }); this.shot('sip', { gain: 0.15, when: now + 0.3, lp: 2500 }); this.shot('exhale', { gain: 0.1, when: now + 1.3 }); hum(R, 110.25, { when: now + 0.95, a: 1.3, h: 1.4, r: 6, gain: 0.13, hall: 0.3, dest: R.forkBus }); [near(a, 220), near(b, 330), near(a, 495)].forEach((f, i) => pad(R, f, { when: now + 1.1 + i * 0.28, a: 1, h: 1.2, r: 5.5, gain: 0.05, pan: (i - 1) * 0.45, bright: 1050, hall: 0.8, wave: 'warm', dest: R.forkBus }));
  }
  // it goes on, and it is on: a stud finding its place, and one clean note with everything under it
  button(d) {
    const R = this.R, now = this.now, t = now + 0.115, tone = clamp(d.tone ?? 0, 0, 7), f = near(tone, 330); this.S.dim(0.35, 0.6, 2.2, 6); this.shot('cloth', { gain: 0.07, rate: 1.1, when: now }); this.shot('stud', { gain: 0.24, when: t - 0.01, room: 0.12 });
    felt(R, f, { when: t, gain: 0.18, hall: 0.8, bright: 2100, dest: R.forkBus }); felt(R, f / 2, { when: t + 0.004, gain: 0.1, hall: 0.4, bright: 1200, dest: R.forkBus }); petal(R, f, { when: t, a: 0.035, r: 2.6, gain: 0.044, bright: 1700, hall: 0.9 }); petal(R, f * 2, { when: t + 0.05, a: 0.06, r: 1.9, gain: 0.02, bright: 2200, hall: 1.2, pan: 0.2 }); hum(R, 110.25, { when: t, a: 0.12, h: 0.6, r: 4.4, gain: 0.085, hall: 0.3, dest: R.forkBus });
    if (d.first !== false) matter(tone, f * 2 > 900 ? f : f * 2)(R, f * 2 > 900 ? f : f * 2, { when: t + 0.9, a: 1.2, h: 0.6, r: 5, gain: 0.026, pan: -0.3, hall: 1.7, bright: 1500, vowel: 0.6, dest: R.forkBus });
  }
}
// where the second of the two notes sets out from: most of the way there
const x0 = (from, f) => f * Math.pow(from / f, 0.35);
