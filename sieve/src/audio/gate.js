// The door, by ear. Its three lamps are three notes: those of the natures that lit them, so every
// door has a chord of its own. The first asks. The second leans on it, and between the two hangs a
// tone that belongs to neither and wants to go somewhere. With the third it goes there: the ground
// comes in underneath, and every note moves to where it stands in one single tone's own harmonics,
// which is the most at rest that any three of the eight can be. (chordOf, below; no luck in it.)
//
//   lamp   a light crosses the sky for 2.4 s: breath and a thin line, climbing to the note it will be,
//          while the lamps that burn already begin to hum, waiting for it
//   lit    the note        open   stone and iron, the ground's swell, air drawn through the gap
//   seen   the door stands there for the first time: the music holds its breath, something low answers
//   cross  in: the air is taken away. Back: it returns      done   what grew for you is in your hands
import { clamp, norm } from '../core/math.js';
import { toneOf, STILL, TIDE, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { hash2 } from '../core/hash.js';
import { ranked } from '../essence/essence.js';
import { ROOT, near, inBand, rough, even, intoHall, scaleOf } from './tuning.js';
import { hum, voice, breath, glass, pad, felt } from './instruments.js';
import { around, matter } from './score.js';
import { swell, to } from './rack.js';

export const FLIGHT = 2.4;
const HOME = [220.5, 330.75, 275.625, 385.875, 496.125, 606.375, 716.625, 826.875];      // each nature as a harmonic of the root
const GROUND = [110.25, 165.375], REST = [220.5, 275.625, 330.75, 441, 551.25, 661.5], WANTS = [HAZE, GALE, SPARK, GLASS, LOAM], ASKS = [0.05, 0.35, 0.6, 1, 1, 0.9, 0.9, 0.8];
const cents = (a, b) => 1200 * Math.log2(b / a);
// three natures, in the order they came -> where they sound. ask, lean: the first two, close together; hang: what is between them;
// goes: where that goes; home: all three, open, over the ground
export function chordOf(t1, t2, t3 = STILL) {
  const ask = near(t1, 370);
  // where each would stand by nature, or an octave off if that is calmer (and never two in one place)
  const at = (t) => [HOME[t], HOME[t] / 2, HOME[t] * 2].filter((f) => f > 150 && f < 900); let home = null, calm = 9; for (const x of at(t1)) for (const y of at(t2)) for (const z of at(t3)) { if (x === y || y === z || x === z) continue; const c = unrest([...GROUND, x, y, z]) + 0.02 * ((x !== HOME[t1]) + (y !== HOME[t2]) + (z !== HOME[t3])); if (c < calm) { calm = c; home = [x, y, z]; } }
  if (!home) home = [HOME[t1], HOME[t1] * 2, HOME[t1] / 2];         // (the same high nature three times)
  // the second and what hangs between, chosen together: near enough to rub, never so near that it hurts, and a short step from rest
  let o = null, best = 1e9; for (const lean of inBand(t2, 160, 730)) for (const t of WANTS) for (const hang of inBand(t, 190, 640)) {
    const x = rough(ask, lean), a = rough(hang, ask), b = rough(hang, lean); if (Math.abs(lean - ask) < 1 || Math.abs(hang - ask) < 1 || Math.abs(hang - lean) < 1 || Math.max(a, b) > 0.8) continue;
    for (const goes of REST) { const d = Math.abs(cents(hang, goes)); if (d > 330) continue; const c = 2 * Math.abs(x + a + b - 1.15) + 0.6 * Math.abs(x - 0.45) + d / 1200 + 0.12 * Math.abs(Math.log2(lean / ask)) + home.reduce((s, h) => s + (Math.abs(h - goes) < 1 ? 0 : rough(h, goes)), 0); if (c < best) { best = c; o = { ask, lean, hang, goes, home }; } }
  }
  return o;
}
// how much a handful of notes rubs, on average
export const unrest = (fs) => { let s = 0, n = 0; for (let i = 0; i < fs.length; i++) for (let j = 0; j < i; j++) { s += rough(fs[i], fs[j]); n++; } return s / n; };
// what a world's door would sing if nobody said what lit it: what is most restless in the place, then the next, then the ground
export function ownTones(chord) { const c = around(chord || [1, 0, 0, 0, 0, 0, 0, 0]).map((v, i) => v * ASKS[i]), T = ranked(c); return [T[0], T[1] ?? GALE, STILL]; }

export class Gate {
  constructor(R, S) { this.R = R; this.r = R.r; this.S = S; this.tones = []; this.flights = []; this.hung = []; this.star = null; this.relief = 0; this.flown = -9; this.n = 0; }
  setWorld() { this.tones = []; this.n = 0; }
  _chord() { const own = ownTones(this.S.score.place.chord), T = [0, 1, 2].map((i) => this.tones[i] ?? own[i]); return { ...chordOf(...T), T }; }
  _tell(d, n) { if (d.tone >= 0 && d.tone < 8) this.tones[n - 1] = d.tone | 0; this.n = n; }
  // a note of the door: two bows a little apart and a mouth's worth of the octave under them. It can be moved while it sounds
  _note(f, { when = 0, a = 0.1, h = 1, r = 8, gain = 0.08, pan = 0, hall = 0.9, bright = 1250, wave = f > 560 ? 'soft' : 'bow' } = {}) {
    const R = this.R, ctx = R.ctx; if (!R.free(1.2)) return null; const t = Math.max(ctx.currentTime + 0.01, when), T = a + h + r, e = R.g(0), l = R.g(gain * even(f)), p = ctx.createStereoPanner(), q = R.f('lowpass', bright, 0.4), m = R.g(0.82, e), d = R.g(0.2, m.gain), all = [];
    q.connect(m); R.bowing.connect(d); e.connect(l); l.connect(p); p.pan.value = clamp(pan, -1, 1); p.connect(R.forkBus); if (hall) p.connect(R.g(hall * intoHall(f), R.hallIn));
    q.frequency.setValueAtTime(Math.max(f * 1.2, bright * 0.5), t); q.frequency.linearRampToValueAtTime(Math.max(f * 1.7, bright), t + a + 0.25); q.frequency.exponentialRampToValueAtTime(Math.max(f * 1.1, 330), t + T);
    e.gain.setValueAtTime(0, t); e.gain.setTargetAtTime(1, t, a / 2.4); e.gain.setTargetAtTime(0, t + a + h, r / 7); e.gain.setValueAtTime(0, t + T);
    for (const [k, c, g, w] of R.low ? [[1, 0, 1, wave]] : [[1, -2, 0.72, wave], [1, 5, 0.42, wave], [f > 250 ? 0.5 : 1, 0, 0.42, 'hum']]) { const o = ctx.createOscillator(); o.setPeriodicWave(R.waves[w]); o.frequency.value = f * k; o.detune.value = c; o.connect(R.g(g, q)); o.start(t); o.stop(t + T + 0.03); all.push([o, k]); }
    R.hold(t + T, p, [[R.bowing, d]]); return { t, end: t + T, to: (g, at, tau) => { for (const [o, k] of all) { o.frequency.setValueAtTime(f * k, at); o.frequency.setTargetAtTime(g * k, at, tau); } } };
  }
  // the moment it is there: felt on a string, close
  _touch(f, gain, when, pan = 0) { felt(this.R, f, { when, gain, pan, hall: 0.9, bright: 1700, dest: this.R.forkBus }); }

  update(now) {
    if (this.relief && now > this.relief) { this.relief = 0; this._back(now); }
    if (this.flights.length) { const S = this.S; for (const F of this.flights) { const x = clamp((now + 0.05 - F.t) / FLIGHT, 0, 1); if (!F.here) continue; const k = x * x * (3 - 2 * x), p = F.at; for (let i = 0; i < 3; i++) p[i] = F.from[i] + (F.pos[i] - F.from[i]) * k + F.up[i] * F.high * Math.sin(Math.PI * k); to(F.p.pan, S._pan(F.here) * 0.85, now, 0.09); } this.flights = this.flights.filter((F) => now < F.t + FLIGHT + 1); }
    if (this.star) { if (now > this.star.end) this.star = null; else if (this.star.dir) to(this.star.p.pan, this.S._pan(this.star) * 0.95, now, 0.15); }
  }

  // ---------------------------------------------------------------- a light, on its way
  lamp(d) {
    const R = this.R, ctx = R.ctx, now = ctx.currentTime, t = now + 0.02, n = clamp(d.n | 0 || this.n + 1, 1, 3), T = FLIGHT; this._tell(d, n); const C = this._chord(), goal = n === 1 ? C.ask : n === 2 ? C.lean : C.home[2], F = { t, from: d.from, pos: d.pos, at: d.from ? d.from.slice() : null, here: null, up: d.from ? norm(d.from) : null, high: 0, p: ctx.createStereoPanner() }, p = F.p; this.flown = now; this.S.dim(0.55, 0.75, T + 1.2);
    if (d.from && d.pos) { F.here = { pos: F.at }; F.high = 0.28 * Math.hypot(d.pos[0] - d.from[0], d.pos[1] - d.from[1], d.pos[2] - d.from[2]); p.pan.value = this.S._pan({ pos: d.from }) * 0.6; } p.connect(R.forkBus); const send = R.g(0.4, R.hallIn); p.connect(send); send.gain.setValueAtTime(0.4, t); send.gain.linearRampToValueAtTime(1.1, t + T);
    // breath, rising
    const q = R.f('bandpass', 260, 1.7), e = R.g(0, p); R.pink.connect(q); q.connect(e); q.frequency.setValueAtTime(260, t); q.frequency.exponentialRampToValueAtTime(1500, t + T); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.09, t + 0.3); e.gain.linearRampToValueAtTime(0.055, t + 0.9); e.gain.linearRampToValueAtTime(0.19, t + T - 0.1); e.gain.setTargetAtTime(0, t + T - 0.08, 0.13); e.gain.setValueAtTime(0, t + T + 1.2);
    // and in it a line, four steps up to the note
    const sc = scaleOf(this.S.score.place.chord.map((v, i) => v + (i === STILL || i === TIDE ? 0.12 : 0)), goal * 0.49, goal * 0.99, 0.055), way = [0, 0.36, 0.7].map((x) => sc[Math.floor(x * (sc.length - 1))]?.f || goal * (0.5 + x * 0.25)), l = R.g(0, p), oct = goal < 420 ? 2 : 1;
    for (const [c, g] of R.low ? [[0, 1]] : [[-3, 0.7], [4, 0.45]]) { const o = ctx.createOscillator(); o.setPeriodicWave(R.waves.hum); o.detune.value = c; o.connect(R.g(g, l)); o.frequency.setValueAtTime(way[0] * oct, t); [way[1], way[2], goal].forEach((f, i) => o.frequency.setTargetAtTime(f * oct, t + 0.62 + i * 0.62, 0.11)); o.start(t); o.stop(t + T + 1.25); }
    const v = 0.042 * even(goal * oct); l.gain.setValueAtTime(0, t); l.gain.linearRampToValueAtTime(v * 0.6, t + 0.35); l.gain.linearRampToValueAtTime(v, t + T - 0.1); l.gain.setTargetAtTime(0, t + T, 0.22); l.gain.setValueAtTime(0, t + T + 1.2); R.hold(t + T + 1.25, p, [[R.pink, q]]); this.flights.push(F);
    this._recall(C, n, now + 0.35, 1.7);
  }
  // the lamps that burn already
  _recall(C, n, when, a) { if (n > 1) this._note(C.ask, { when, a, h: 1.2, r: n > 2 ? 4 : 8, gain: 0.052, pan: -0.35 }); if (n > 2) { this._note(C.lean, { when: when + 0.45, a: a * 0.75, h: 1, r: 4, gain: 0.05, pan: 0.35 }); this._hang(C.hang, { when: when + 0.8, a: a * 0.7, h: 2.6, r: 7, gain: 0.05, pan: 0.05 }); } }
  _hang(f, o) { const n = this._note(f, o); if (n) this.hung.push(n); }

  // ---------------------------------------------------------------- the note
  lit(d) {
    const R = this.R, now = R.ctx.currentTime, t = now + 0.012, n = clamp(d.n | 0 || this.n || 1, 1, 3); this._tell(d, n); const C = this._chord(), pan = this.S._pan(d) * 0.45, [t1, t2, t3] = C.T, late = now - this.flown > 4; this.flown = now; if (late) this._recall(C, n, now, 0.5); this.S.dim(0.5, 0.8, 2.6);
    const own = (k, f, o = {}) => matter(k, f)(R, f, { when: t, a: 0.5, h: 0.8, r: 6.5, gain: 0.034, hall: 1.2, pan: pan + 0.3, bright: 1500, vowel: 0.6, dest: R.forkBus, ...o });
    if (n < 3) {
      const f = n === 1 ? C.ask : C.lean; this._touch(f, 0.2, t, pan); this._note(f, { when: t, a: 0.09, h: 1.4, r: 9.5, gain: n === 1 ? 0.112 : 0.15, pan }); own(n === 1 ? t1 : t2, f);
      // (left open: what would answer is only breathed)
      if (n === 1) breath(R, C.hang, { when: t + 1.3, a: 1.4, h: 0.4, r: 4, gain: 0.03, q: 30, hall: 1.3, pan: pan - 0.4, dest: R.forkBus }); else this._hang(C.hang, { when: t + 0.55, a: 0.7, h: 1.6, r: 7, gain: 0.056, pan: pan - 0.35 }); this.S.score.boost[n === 1 ? t1 : t2] += 0.2; return;
    }
    // the third. What hung in the air goes home, and the ground is there
    for (const h of this.hung) if (h.end > t + 0.3) h.to(C.goes, Math.max(h.t, t + 0.1), 0.11); this.hung.length = 0; const [h1, h2, h3] = C.home;
    this._touch(h3, 0.2, t, pan); this._touch(110.25, 0.16, t + 0.02, 0); hum(R, ROOT, { when: t, a: 0.6, h: 2.2, r: 9.5, gain: 0.085, hall: 0, dest: R.forkBus }); this._note(110.25, { when: t, a: 0.16, h: 2.4, r: 10, gain: 0.09, hall: 0.2, bright: 800 }); hum(R, 165.375, { when: t + 0.1, a: 0.7, h: 2, r: 9, gain: 0.06, hall: 0.4, dest: R.forkBus, pan: -0.15 });
    this._note(h3, { when: t, a: 0.09, h: 2.2, r: 11, gain: 0.128, pan: pan * 0.6 }); this._note(h1, { when: t + 0.16, a: 0.3, h: 2, r: 10, gain: 0.088, pan: -0.55 }); this._note(h2, { when: t + 0.3, a: 0.3, h: 2, r: 10, gain: 0.088, pan: 0.55 }); own(t3, h3, { a: 0.9, r: 8 });
    // many mouths, far off
    for (const [f, x, w] of [[C.goes < 400 ? C.goes : C.goes / 2, -0.75, 0.5], [330.75, 0.75, 0.75]]) voice(R, f, { when: t + w, a: 1.7, h: 1.6, r: 8.5, gain: 0.058, pan: x, hall: 1.5, bright: 1700, vowel: 0.75, wide: false, dest: R.forkBus });
    const top = ranked(this.S.score.place.chord)[0] ?? STILL, g = near(top, 930); glass(R, g, { when: t + 1.5, a: 1.6, h: 1, r: 7, gain: 0.016, pan: 0.5, hall: 1.8, dest: R.forkBus }); for (const k of C.T) this.S.score.boost[k] += 0.25; this.S.score.bloom(9, 70);
  }

  // ---------------------------------------------------------------- the door
  open(d) {
    const R = this.R, r = this.r, now = R.ctx.currentTime, t = now + 1.15, pan = this.S._pan(d) * 0.6, P = this.S.hands, top = ranked(this.S.score.place.chord)[0] ?? STILL;
    P.play('knock', { gain: 0.16, rate: 0.5, lp: 420, when: t - 0.06, pan, dest: R.forkBus, far: 0.3, weight: 1.2 }); P.play('grind', { gain: 0.42, rate: r.range(0.9, 1), lp: 1500, when: t, pan, dest: R.forkBus, far: 0.35, weight: 1.2 }); P.play('hinge', { gain: 0.115, rate: 1, lp: 1100, when: t + 0.12, pan, dest: R.forkBus, far: 0.4, hall: 0.35, weight: 1.2 });
    hum(R, ROOT * 1.5, { when: t, a: 2.4, h: 0.6, r: 5, gain: 0.075, hall: 0.3, dest: R.forkBus }); this.draught(t + 0.5, 1.8, 5.5, 0.1, pan); breath(R, near(top, 480), { when: t + 1.1, a: 2, h: 0.6, r: 5, gain: 0.042, q: 34, loosen: true, hall: 1.4, pan, dest: R.forkBus });
  }
  // air on its way through somewhere narrow
  draught(t, a, rel, gain, pan) { const R = this.R, q = R.f('bandpass', 260, 1.1), e = R.g(0), l = R.g(gain), p = R.ctx.createStereoPanner(), T = a + 0.4 + rel; R.pink.connect(q); q.connect(e); e.connect(l); l.connect(p); p.connect(R.forkBus); p.connect(R.g(0.5, R.hallIn)); p.pan.setValueAtTime(clamp(pan, -1, 1), t); p.pan.linearRampToValueAtTime(0, t + T); q.frequency.setValueAtTime(240, t); q.frequency.exponentialRampToValueAtTime(760, t + a + 0.4); q.frequency.exponentialRampToValueAtTime(230, t + T); e.gain.setValueCurveAtTime(swell(a, 0.4, rel), t, T); R.hold(t + T, p, [[R.pink, q]]); }
  // it was not there, and it is. Three mouths open over it and nothing comes out of them yet
  seen(d) {
    const R = this.R, now = R.ctx.currentTime, t = now + 0.35, first = d.first !== false, k = first ? 1 : 0.7, pan = this.S._pan(d) * 0.5; this.tones = []; this.n = 0; this.S.dim(0.16, 0.45, 3.6, 2.6); this.S.score.rest(first ? 9 : 6);
    hum(R, ROOT, { when: t, a: 1.5, h: 1.4, r: 7, gain: 0.115 * k, dest: R.forkBus, hall: 0, far: 0.4 }); pad(R, 110.25, { when: t + 0.15, a: 1.7, h: 1, r: 7, gain: 0.11 * k, bright: 520, wave: 'sub', dest: R.forkBus, hall: 0.6, pan: pan * 0.5 }); pad(R, 165.375, { when: t + 0.5, a: 2, h: 0.6, r: 5.5, gain: 0.04 * k, bright: 480, dest: R.forkBus, hall: 1, pan: -pan * 0.5 }); breath(R, 82.6875, { when: t, a: 1.2, h: 0.5, r: 5, gain: 0.05 * k, q: 3, dest: R.forkBus, pan });
    const C = this._chord(); [C.ask, C.lean, C.home[2]].forEach((f, i) => breath(R, f, { when: t + 2.3 + i * 0.62, a: 0.7, h: 0.15, r: 2.4, gain: 0.03 * k, q: 14, loosen: true, hall: 1.7, pan: pan + (i - 1) * 0.35, dest: R.forkBus }));
  }
  cross(d) {
    const R = this.R, ctx = R.ctx, now = ctx.currentTime, t = now + 0.02, inn = d.in !== false, air = Math.min(1, 0.45 + 0.55 * (this.S.s.world?.air?.density ?? 1));
    for (const s of [-1, 1]) { const q = R.f('lowpass', 300, 0.6), h = R.f('highpass', 130, 0.5, q), e = R.g(0), p = ctx.createStereoPanner(), T = inn ? 0.8 : 5; R.pink.connect(h); q.connect(e); e.connect(p); p.connect(R.forkBus);
      if (inn) { q.frequency.setValueAtTime(1900, t); q.frequency.exponentialRampToValueAtTime(190, t + 0.6); p.pan.setValueAtTime(s, t); p.pan.linearRampToValueAtTime(0, t + 0.6); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.17 * air, t + 0.42); e.gain.setTargetAtTime(0, t + 0.46, 0.045); e.gain.setValueAtTime(0, t + T); }
      else { q.frequency.setValueAtTime(260, t); q.frequency.exponentialRampToValueAtTime(3000, t + 0.5); q.frequency.exponentialRampToValueAtTime(320, t + 4.5); p.pan.setValueAtTime(0, t); p.pan.linearRampToValueAtTime(s * 0.95, t + 0.7); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.2 * air, t + 0.34); e.gain.setTargetAtTime(0, t + 0.4, 0.75); e.gain.setValueAtTime(0, t + T); } R.hold(t + T, p, [[R.pink, h]]); }
    if (inn) { glass(R, 661.5, { when: t, a: 0.07, h: 0.02, r: 0.62, gain: 0.03, hall: 0.2, back: true, dest: R.forkBus }); hum(R, ROOT, { when: t + 0.42, a: 0.12, h: 0.1, r: 2.4, gain: 0.13, hall: 0, dest: R.forkBus }); return; }
    this.S.hands.play('exhale', { gain: 0.09, when: t + 1.1, lp: 1800 }); this.relief = now + 0.15;
  }
  // the place takes you back (unless you have something in your hands: that is a chord of its own)
  _back(now) { const R = this.R, t = now + 0.02; hum(R, 110.25, { when: t + 0.15, a: 0.9, h: 1, r: 7, gain: 0.1, hall: 0.4, dest: R.forkBus }); const T = ranked(around(this.S.score.place.chord, 0.6)).slice(0, 3); T.forEach((k, i) => { const f = [220.5, 330.75, HOME[k]][i === 2 ? 2 : i]; (i === 2 ? matter(k, f) : pad)(R, f, { when: t + 0.35 + i * 0.3, a: 1.1, h: 0.8, r: 7, gain: 0.05, pan: (i - 1) * 0.5, hall: 1.1, bright: 1350, vowel: 0.6, dest: R.forkBus }); }); }
  // long, wide, and then nobody says anything for a while. The far tone is the star: it stays where the star is when you turn your head
  done(d) {
    const R = this.R, now = R.ctx.currentTime, t = now + 0.1, place = this.S.score.place.chord, C = this._chord(), star = d.tone ?? (d.star > 2 ? toneOf(d.star) : d.star?.sun?.tone ?? d.star?.tone ?? ranked(place)[0] ?? 0); this.relief = 0; this.S.score.rest(17); this.S.dim(0.4, 0.55, 7);
    hum(R, ROOT, { when: t, a: 1.8, h: 3, r: 9, gain: 0.06, hall: 0, dest: R.forkBus }); hum(R, 110.25, { when: t + 0.2, a: 2, h: 2.5, r: 10, gain: 0.065, hall: 0.4, dest: R.forkBus, pan: -0.1 }); const L = [165.375, 220.5, ...C.home].filter((f, i, a) => a.findIndex((g) => Math.abs(g - f) < 1) === i).sort((a, b) => a - b), n = L.length;
    L.forEach((f, i) => (i % 2 ? voice : pad)(R, f, { when: t + 0.35 + i * 0.42, a: 2.1, h: 2, r: 10.5, gain: 0.086, pan: (i % 2 ? 1 : -1) * (0.25 + 0.65 * i / n), hall: 1.4, bright: 1150, vowel: 0.45, wide: false, dest: R.forkBus })); this.S.hands.play('page', { gain: 0.05, when: t + 1.0, lp: 2200, room: 0.1 });
    // there
    const ctx = R.ctx, f = near(star, 1300), at = t + 4.2, T = 11.5, p = ctx.createStereoPanner(), e = R.g(0), l = R.g(0.026), m = R.g(0.84, e), trem = R.g(0.14, m.gain); R.bowing.connect(trem); e.connect(l); l.connect(p); p.connect(R.forkBus); p.connect(R.g(1.3, R.hallIn)); const dir = Array.isArray(d.dir) ? d.dir : null, pan = dir ? this.S._pan({ dir }) * 0.95 : (hash2(Number(d.star) || 1, 0x57a2) & 1 ? -0.72 : 0.72); p.pan.value = pan;
    for (const [x, g] of [[f, 0.7], [f + 0.31, 0.45], [f / 2, 0.2]]) { const o = ctx.createOscillator(); o.frequency.value = x; o.connect(R.g(g, m)); o.start(at); o.stop(at + T + 0.03); } e.gain.setValueCurveAtTime(swell(3, 2, 6.5), at, T); R.hold(at + T, p, [[R.bowing, trem]]); this.star = { dir, p, end: at + T };
  }
}
