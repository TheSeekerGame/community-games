// The score. A drone; the place, playing what it is made of; and you, a voice, singing what
// you are made of. Every voice walks a small ring of tones on a clock of its own, and no two
// clocks share a beat, so the same few notes never meet the same way twice. Over minutes it
// opens, thins, rests, and sometimes stops altogether.
//
//   place   a song (songOf) grown from the world's seed and chord: its clocks, its rings of
//           tones, its register, its colour, how it breathes. Come back and it is the same.
//   you     two voices and a theme from your own seed and chord. A drink turns them, and the
//           whole piece with them, over twenty seconds.
//   mood    where you are, what hour it is, what the sky does (moodOf): how full, how bright,
//           how far away. Sitting down opens everything, and lets the long line in.
//   over    through the door everything is turned over: few notes, each growing out of nothing and
//           shut where it should have begun, every interval upside down (tuning.js, mirror), your
//           theme from its last note to its first. What was playing on this side goes under.
import { N, STILL, TIDE, GALE, HARMONIC, MUL } from '../essence/tones.js';
import { ranked } from '../essence/essence.js';
import { Rng, hash2 } from '../core/hash.js';
import { clamp, lerp } from '../core/math.js';
import { ROOT, near, inBand, home, rough, themeOf, scaleOf, even, mirror } from './tuning.js';
import { MATERIAL, pad, hum, voice, breath, glass, felt, line } from './instruments.js';
import { to } from './rack.js';

const AHEAD = 1.5, TURN = 20;
const CLOCKS = [17, 19, 23, 29, 31, 37, 41];
const PART = [                                                   // place: four parts, you: two
  { who: 'place', name: 'bass', lo: 80, hi: 166, pan: 0.05, gain: 0.95, low: true },
  { who: 'place', name: 'left', lo: 190, hi: 420, pan: -0.6, gain: 0.9 },
  { who: 'place', name: 'right', lo: 245, hi: 560, pan: 0.6, gain: 0.8 },
  { who: 'place', name: 'high', lo: 430, hi: 1000, pan: 0.2, gain: 0.72, high: true },
  { who: 'you', name: 'chest', lo: 108, hi: 250, pan: -0.14, gain: 0.95 },
  { who: 'you', name: 'head', lo: 218, hi: 500, pan: 0.18, gain: 0.8 },
];
// where each material sounds like itself (Hz); outside it, a plain pad plays instead
const RANGE = [[60, 1100], [80, 900], [100, 620], [185, 1100], [240, 1100], [290, 1100], [70, 420], [240, 1000]];
// a nature's own material where it sounds like itself
export const matter = (t, f) => (f < RANGE[t][0] || f > RANGE[t][1] ? pad : MATERIAL[t]);
// what a stretch of the music is: how likely a voice is to take its turn, how loud, how bright, the drone, how long
const SECTION = {
  drift: { p: 0.74, level: 1, bright: 1, drone: 1, secs: [48, 96] },
  open: { p: 1, level: 1.12, bright: 1.22, drone: 1, secs: [50, 90] },
  thin: { p: 0.4, level: 0.86, bright: 0.9, drone: 0.7, secs: [40, 80], skip: ['bass', 'chest'] },
  low: { p: 0.75, level: 0.95, bright: 0.72, drone: 1.15, secs: [40, 75], skip: ['high', 'right'] },
  rest: { p: 0, level: 0.9, bright: 0.8, drone: 0.4, secs: [14, 30] },
  silence: { p: 0, level: 0.9, bright: 0.8, drone: 0, secs: [9, 17] },
  bloom: { p: 0.9, level: 1, bright: 1.3, drone: 1.1, secs: [120, 180] },
  climb: { p: 0, level: 1, bright: 1, drone: 0.35, secs: [600, 600] },
};

const nothing = (c) => !c || c.every((v) => !v);
// a small ring of tones: the strongest first, the others as often as they are strong
function ringOf(chord, r, n) {
  const w = chord.map((v) => Math.pow(v, 0.75)), top = ranked(chord)[0] ?? STILL, o = [top];
  for (let i = 1; i < n; i++) { const x = w.slice(); if (x.filter((v) => v > 0).length > 1) x[o[i - 1]] *= 0.4; if (i === n - 1 && o[0] !== undefined && x.filter((v) => v > 0).length > 1) x[o[0]] *= 0.3; o.push(r.weighted(x)); }
  return o;
}
// a chord with its near relations faintly around it: the root, the fifth, and what its strongest
// natures make together. A place of one nature still has harmony, and is still itself.
export function around(chord, k = 1) { const c = chord.slice(), T = ranked(chord), a = T[0] ?? STILL, b = T[1] ?? TIDE; c[STILL] += 0.13 * k; c[TIDE] += 0.1 * k; c[MUL[a][TIDE]] += 0.12 * k; c[MUL[a][b]] += 0.07 * k; return c; }
export function songOf(p) {                                      // p: { seed, chord, kind }
  const r = new Rng(p.seed, 'song'), c = p.chord, alone = p.kind === 'silent' || p.kind === 'one', wide = alone ? c : around(c), tilt = c[GALE] + c[5] + c[7] - c[0] - c[3] * 0.6 - c[6], one = alone, slow = r.range(0.88, 1.2) * (one ? 1.7 : p.kind === 'dark' ? 1.25 : 1);
  const clocks = r.shuffle(CLOCKS.slice()).slice(0, 4).map((x) => x * slow);
  return { key: p.seed, kind: p.kind, quiet: one, clocks, rings: [r.int(2, 3), r.int(3, 5), r.int(3, 5), r.int(2, 5)].map((n) => ringOf(wide, r, n)),
    reg: clamp(tilt * 0.3 + r.gauss() * 0.16, -0.4, 0.4), bright: r.range(0.82, 1.22) * (1 + tilt * 0.2), inn: r.range(0.2, 0.36), breath: r.range(6.5, 11) * (p.kind === 'dark' ? 1.25 : 1),
    tide: [r.range(71, 97), r.range(173, 229), r.next() * 6.28], favour: one ? 3 : r.chance(0.5) ? ranked(c)[1] ?? STILL : -1, side: r.sign(), theme: themeOf(hash2(p.seed, 0x50), 3, 4) };
}
export function moodOf(s) {                                      // s: the state the game gives, already without holes
  const m = { p: 0.8, bright: 1120, level: 1, hall: 0.62, reg: 0, decay: 0.87, damp: 0.45, felt: 1, rest: 1, breath: 1, far: 1, drone: 1 }, h = s.clock.hour, k = s.world?.kind, st = s.weather.storm || 0;
  const by = (o, w = 1) => { for (const a in o) m[a] = a === 'reg' ? m[a] + o[a] * w : m[a] * lerp(1, o[a], w); };
  if (s.world && s.mode !== 'space' && s.mode !== 'fold') by(h === 'dawn' ? { bright: 1.16, reg: 0.22, p: 0.95, rest: 0.8 } : h === 'dusk' ? { bright: 1.08, p: 1.22, level: 1.1, felt: 2, rest: 0.45, hall: 1.1 } : h === 'night' ? { bright: 0.66, p: 0.66, level: 0.9, hall: 0.66, reg: -0.14, rest: 1.5, damp: 1.15 } : { p: 0.86 });
  if (s.mode === 'space') by({ p: 0.66, bright: 0.86, hall: 1.45, decay: 1.06, rest: 1.35, far: 1.5, breath: 0.6, felt: 0.6 });
  if (s.mode === 'boot') by({ p: 0.7, bright: 0.85, hall: 1.35, decay: 1.05, rest: 0.4 });
  if (s.mode === 'chart') by({ p: 0.6, bright: 0.72, level: 0.85 });
  if (s.mode === 'cabin') by({ bright: 0.8, hall: 0.55, decay: 0.95, felt: 1.6, rest: 0.8, breath: 0.5 });
  if (s.mode === 'swim') by({ bright: 0.6, hall: 1.3, reg: -0.1 });
  if (st > 0.05) by({ bright: 0.5, reg: -0.34, felt: 0, p: 0.95, damp: 1.3, breath: 1.5 }, Math.min(1, st));
  if (k === 'silent' || k === 'one') by({ p: 0.72, bright: 0.8, hall: 1.35, rest: 2.2, felt: 0.4, decay: 1.05, breath: 0, drone: 0.5 });
  if (k === 'dark') by({ bright: 0.72, reg: -0.25, breath: 1.7, rest: 1.3, p: 0.85 });
  if (k === 'moon') by({ p: 0.7, hall: 1.3, rest: 1.3 });
  if (s.sitting) by({ p: 1.1, bright: 1.18, level: 1.3, rest: 0, felt: 2, hall: 1.08 });
  return m;
}

export class Score {
  constructor(R, seed = 1) {
    this.R = R; this.r = new Rng(seed, 'score'); this.sounding = []; this.log = null; this.t0 = R.ctx.currentTime; this.busy = 0;
    const still = new Array(N).fill(0); still[STILL] = 1;
    this.you = { from: still, to: still, now: still.slice(), at: -99, seed: 1, rings: null, theme: themeOf(1), clocks: [23, 31], turn: 0 };
    this.place = { seed: 0x5e, chord: this._space(null), kind: 'space' }; this.song = songOf(this.place); this.old = null;
    this.boost = new Array(N).fill(0); this.mood = null; this.parts = PART.map((p, i) => ({ ...p, i, next: this.t0 + [0.4, 3, 7, 12, 1.6, 9][i], k: 0, last: 0 }));
    this.section = 'drift'; this.until = this.t0 + 40; this.farAt = this.t0 + 21; this.feltAt = this.t0 + 150 + this.r.next() * 120; this.lineAt = Infinity; this.breathAt = this.t0 + 5; this.count = null; this.climbing = null; this.pedals = {}; this.over = false; this.overAt = 0; this.overLine = 0;
    this._retune(this.you.seed, still); this._drone();
  }
  _space(tone) { const c = new Array(N).fill(0); c[STILL] = 0.4; c[TIDE] = 0.25; c[tone ?? GALE] += 0.35; return c; }

  // ---------------------------------------------------------------- the drone: the root, and what you and the place most are
  _drone() {
    const R = this.R; this.drone = R.g(0, R.voices); this.droneHall = R.g(0.35, R.hall); this.drone.connect(this.droneHall);
    const q = R.f('lowpass', 420, 0.5, this.drone); this.droneTone = q;
    for (const [k, g, c, s] of [[1, 0.5, 0, 0], [1.0012, 0.2, 0, 1], [2, 0.16, 0, 2], [3, 0.05, 0, 0], [4, 0.03, 0, 1]]) { const o = R.ctx.createOscillator(), v = R.g(g, q), w = R.g(g * 0.3, v.gain); o.setPeriodicWave(R.waves[k < 2 ? 'sub' : 'hum']); o.frequency.value = ROOT * k; o.connect(v); R.sway[s].connect(w); o.start(); }
  }
  _pedal(who, t, now) {                                          // one long tone under everything, changed by letting go of it
    const p = this.pedals[who]; if (p && p.t === t) return; const R = this.R;
    if (p) { p.g.gain.cancelScheduledValues(now); p.g.gain.setTargetAtTime(0, now, 2.2); p.o.stop(now + 16); R.hold(now + 16, p.p, [[p.sway, p.w]]); }
    let f = home(t, 1); while (f > 420) f /= 2; while (f < 150) f *= 2; if (t === STILL) f = who === 'you' ? 220.5 : 110.25;
    const o = R.ctx.createOscillator(), g = R.g(0), q = R.ctx.createStereoPanner(), sway = R.sway[who === 'you' ? 0 : 2], w = R.g(0.35), a = R.g(0.65); q.pan.value = who === 'you' ? -0.25 : 0.3; o.setPeriodicWave(R.waves.hum); o.frequency.value = f; o.connect(a); sway.connect(w); w.connect(a.gain); a.connect(g); g.connect(q); q.connect(this.drone); o.start(now); g.gain.setTargetAtTime(0.11 * even(f), now + (p ? 5 : 1), 4);
    this.pedals[who] = { t, o, g, p: q, sway, w };
  }

  // ---------------------------------------------------------------- told
  setPlace(world, sun = null) {
    const p = world ? { seed: world.seed, chord: nothing(world.chord) || world.kind === 'silent' || world.kind === 'one' ? this._one() : world.chord, kind: world.kind } : { seed: hash2(0x5bace, sun ?? 0), chord: this._space(sun), kind: 'space' };
    if (p.seed === this.place.seed && p.kind === this.place.kind) return; this.place = p; this.song = songOf(p);
    const now = this.R.ctx.currentTime; for (const v of this.parts) if (v.who === 'place') { v.k = 0; v.next = Math.min(v.next, now + 2 + v.i * 3.1); }
  }
  _one() { const c = new Array(N).fill(0); c[STILL] = 1; return c; }
  _retune(seed, chord) {                                         // your rings and your theme
    const r = new Rng(seed, 'you'), full = around(chord, 0.55);
    const clocks = r.shuffle(CLOCKS.slice()).slice(0, 2).map((x) => x * r.range(0.95, 1.2)); this.you.old = this.you.rings; this.you.rings = [ringOf(full, r, r.int(2, 4)), ringOf(full, r, r.int(3, 5))]; this.you.clocks = clocks; this.you.theme = themeOf(seed); this.you.vowel = r.range(0.15, 0.6);
  }
  setYou(self) {
    if (!self?.chord) return; const c = self.chord, Y = this.you; let d = 0; for (let i = 0; i < N; i++) d += Math.abs(c[i] - Y.to[i]); if (d < 0.02 && (self.seed ?? Y.seed) === Y.seed) return;
    const first = Y.at < 0, now = this.R.ctx.currentTime; Y.from = Y.now.slice(); Y.to = c.slice(); Y.at = now; Y.turn = first ? 0.5 : TURN; Y.seed = self.seed ?? Y.seed; this._retune(Y.seed, Y.to);
    if (!first) { this.parts.forEach((v, i) => { v.next = Math.max(this.busy, now + 1.5 + ((i * 2 + 1) % 6) * 3); v.k = 0; }); if (this.section === 'rest' || this.section === 'silence') this._enter('drift', now); }   // everything takes a turn within the change
  }
  // how much of each nature there is to play with now
  field(w = 0.5) { const o = this.field_ ||= new Array(N); for (let i = 0; i < N; i++) o[i] = this.you.now[i] * w + this.place.chord[i] * (1 - w) + this.boost[i]; return o; }

  update(dt, s) {
    const now = this.R.ctx.currentTime, Y = this.you, m = this.mood = moodOf(s), x = Y.turn ? clamp((now - Y.at) / Y.turn, 0, 1) : 1, R = this.R; this.s = s; if (R.over !== this.over) this._cross(R.over, now);
    for (let i = 0; i < N; i++) { Y.now[i] = lerp(Y.from[i], Y.to[i], x * x * (3 - 2 * x)); this.boost[i] *= Math.exp(-dt / 25); }
    const S = SECTION[this.section], T = this.song.tide, tide = 0.56 + 0.44 * Math.sin(now * 6.283 / T[0] + T[2]) * Math.sin(now * 6.283 / T[1] + T[2] * 0.7);
    this.level = m.level * S.level * (s.sitting ? 0.62 + 0.36 * tide : 0.34 + 0.8 * tide); this.bright = m.bright * S.bright * this.song.bright;
    to(this.drone.gain, 0.085 * m.drone * S.drone * (0.45 + 0.6 * tide), now, S.drone ? 4 : 1.6); to(this.droneTone.frequency, 300 + m.bright * 0.16, now, 3);
    to(R.hallOut.gain, 0.78, now, 1); R.shape({ decay: this.over ? 0.915 : Math.min(0.925, m.decay), damping: this.over ? 0.3 : Math.min(0.75, m.damp), early: this.over ? 0.03 : s.mode === 'cabin' ? 0.3 : 0.16 });
    this._pedal('you', ranked(x > 0.4 ? Y.to : Y.from)[0] ?? STILL, now); this._pedal('place', ranked(this.place.chord)[0] ?? STILL, now);
  }

  // ---------------------------------------------------------------- the form
  _enter(name, now, secs = 0) { const r = this.r, S = SECTION[name], was = this.section; this.section = name; this.since = now; this.until = now + (secs || r.range(...S.secs)); if (this.log) this.log.push({ t: now, section: name }); if ((was === 'rest' || was === 'silence') && S.p) this.parts.forEach((v, i) => { v.next = now + 0.5 + i * r.range(1.6, 3.6); }); }
  _next(now) {
    const m = this.mood, was = this.section, s = this.s, w = { drift: 3, open: 1.6 * m.p, thin: 1.6 / m.p, low: 1.2 * (1 - m.reg), rest: 1.5 * m.rest, silence: 0.75 * m.rest };
    if (s.sitting) return this._enter('bloom', now); w[was] = 0; if (was === 'rest') w.silence = 0; if (was === 'silence') w.rest = 0; if (now - this.t0 < 120) { w.rest = 0; w.silence = 0; }
    const keys = Object.keys(w); this._enter(keys[this.r.weighted(keys.map((k) => Math.max(0, w[k])))], now);
  }
  sit(on) { const now = this.R.ctx.currentTime; if (on) { this._enter('bloom', now); this.parts.forEach((v, i) => { v.next = now + [0.2, 2.6, 5.4, 9, 1, 4][i]; }); this.lineAt = now + 11 + this.r.next() * 5; } else { this.lineAt = Infinity; if (this.section === 'bloom') this._enter('drift', now); } }
  climb(on, { secs = 0, tone = null } = {}) { const now = this.R.ctx.currentTime; if (on) { this._enter('climb', now); this.climbing = { at: now + 0.3, k: 0, tone, end: secs ? now + secs : Infinity, t0: now }; } else if (this.climbing) { this.climbing = null; this._enter('thin', now, 30); this.parts.forEach((v, i) => { v.next = now + 3 + i * 3; }); } }

  tick(now) {
    if (!this.mood) return; const m = this.mood, to = now + AHEAD, r = this.r;
    this.sounding = this.sounding.filter((x) => x.end > now); if (this.over) return this._over(now, to); if (now > this.until) this._next(now);
    const S = SECTION[this.section];
    for (const v of this.parts) while (v.next < to) { const t = Math.max(now + 0.05, v.next), c = this._clock(v); const turning = v.who === 'you' && this.you.turn > 1 && t - this.you.at < 26; if (turning || S.p && !S.skip?.includes(v.name) && r.next() < (S.p * m.p + (v.who === 'you' ? 0.12 : 0)) * (v.who === 'you' && this.song.quiet ? 0.22 : 1)) this._turn(v, t, c); else v.k += r.chance(0.5) ? 1 : 0; v.next = t + c * r.range(0.82, 1.2); }
    if (this.climbing) this._climb(to);
    // a single soft tone, like a light far off
    if (this.farAt < to) { if (S.p && r.chance(0.8)) this._far(this.farAt); this.farAt = Math.max(now, this.farAt) + r.range(26, 58) / m.far; }
    // rarely, a piano in some other room
    if (this.feltAt < to) { if (S.p && m.felt > 0.3) this._felt(this.feltAt); this.feltAt = Math.max(now, this.feltAt) + r.range(220, 520) / Math.max(0.4, m.felt); }
    // the long line: only for someone who has sat down; and once in a while, at dusk
    if (this.lineAt < to) { const len = this._line(this.lineAt); this.lineAt = Math.max(now, this.lineAt) + len + r.range(9, 24); }
    else if (this.lineAt === Infinity && this.s.sitting) this.lineAt = now + 6;
    else if (!this.s.sitting && this.s.clock.hour === 'dusk' && this.s.world && this.section === 'open' && !this.dusked) { this.dusked = true; this._line(now + 8, 0.72); } else if (this.s.clock.hour !== 'dusk') this.dusked = false;
    // the place breathing, or, when something is counting, the count
    if (this.count) this._count(now, to); else if (this.breathAt < to) { const t = Math.max(now + 0.05, this.breathAt), b = this.song.breath; if (m.breath > 0.05 && S.drone > 0.2) this._breathe(t, b, m.breath); this.breathAt = t + b * r.range(0.94, 1.08); }
  }
  _clock(v) { return v.who === 'you' ? this.you.clocks[v.i - 4] : this.song.clocks[v.i]; }

  // ---------------------------------------------------------------- notes
  _rough(f, t, g = 1) { let s = 0.18 * rough(f, 110.25) + 0.08 * rough(f, 220.5); for (const x of this.sounding) if (x.end > t + 0.5) s += rough(f, x.f) * x.g; return s * g; }
  // the more that sounds already, the softer the next: fullness, not loudness
  _room(t) { let n = 0; for (const x of this.sounding) if (x.end > t + 1) n += x.g; return Math.min(1.08, Math.sqrt(2.6 / Math.max(1, n + 0.6))); }
  _mark(f, end, g) { this.sounding.push({ f, end, g }); }
  _turn(v, t, clock) {
    const r = this.r, Y = this.you, m = this.mood, you = v.who === 'you', turning = you && Y.turn && (t - Y.at) / Y.turn < 0.35, ring = you ? ((turning && Y.old) || Y.rings)[v.i - 4] : this.song.rings[v.i];
    const lift = 2 ** ((m.reg + (you ? 0 : this.song.reg)) * (v.low ? 0.4 : 1)), lo = v.lo * lift, hi = Math.min(1000, v.hi * lift), src = you ? Y.now : this.place.chord; let best = null;
    for (let j = 0; j < 3; j++) { const t0 = ring[(v.k + j) % ring.length]; for (const f of inBand(t0, lo, hi)) { const ro = this._rough(f, t), same = this.sounding.some((x) => x.end > t + 3 && Math.abs(x.f - f) < 1), cost = ro * 1.5 + (same ? 0.55 : 0) + j * 0.22 + (v.last ? Math.abs(Math.log2(f / v.last)) * 0.22 : 0) + (f === v.last ? 0.12 : 0) + r.next() * 0.12; if (!best || cost < best.cost) best = { f, t: t0, cost, ro, j }; } }
    if (!best || best.ro > 0.62) { v.k++; return; } v.k += best.j + 1; v.last = best.f;
    const top = Math.max(...src) || 1, a = clock * (you ? 0.21 : this.song.inn * 0.85) * r.range(0.8, 1.2), h = clock * r.range(0.03, 0.2), rel = clock * r.range(0.4, 0.62), f = best.f;
    const o = { when: t, a, h, r: rel, gain: 0.078 * this._room(t) * v.gain * this.level * (0.62 + 0.5 * Math.sqrt((src[best.t] || 0.1) / top)), pan: v.pan * (you ? 1 : this.song.side), hall: m.hall * (v.high ? 1.3 : v.low ? 0.5 : 1), bright: this.bright, i: v.i };
    let airy = false; if (you) { if ((airy = r.chance(0.16))) breath(this.R, f, { ...o, loosen: true }); else voice(this.R, f, { ...o, gain: o.gain * 0.95, vowel: clamp(Y.vowel + (m.bright - 900) / 2600 + (this.s.sitting ? 0.18 : 0) + r.range(-0.12, 0.12), 0, 0.95) }); }
    else { let k = best.t; if (this.song.favour >= 0 && r.chance(0.3)) k = this.song.favour; if (v.low) (k === 6 || k === 1 ? MATERIAL[k] : r.chance(0.5) ? hum : pad)(this.R, f, o); else if (f < RANGE[k][0] || f > RANGE[k][1]) pad(this.R, f, o); else { airy = k === 3 || k === 4; MATERIAL[k](this.R, f, { ...o, vowel: 0.55, loosen: r.chance(0.25) }); } }
    this._mark(f, t + a + h + rel * 0.6, v.gain); if (this.log) this.log.push({ t, f, tone: best.t, who: v.who, part: v.name, len: a + h + rel, ro: best.ro, airy });
  }
  _pick(field, lo, hi, t, tries = 6) { let b = null; for (let i = 0; i < tries; i++) { const k = this.r.weighted(field), fs = inBand(k, lo, hi); if (!fs.length) continue; const f = this.r.pick(fs), c = this._rough(f, t); if (!b || c < b.c) b = { f, t: k, c }; } return b; }
  _far(t) {
    const r = this.r, b = this._pick(this.field(0.35), 430, 1000, t); if (!b || b.c > 0.6) return; const o = { when: t, a: r.range(3, 5), h: 1.2, r: r.range(8, 12), gain: 0.05 * this.level, pan: r.range(-0.85, 0.85), hall: 1.3, bright: 1300 };
    (r.chance(0.5) ? glass : r.chance(0.5) ? hum : breath)(this.R, b.f, o); this._mark(b.f, t + 9, 0.5); if (this.log) this.log.push({ t, f: b.f, tone: b.t, who: 'far', len: 14, ro: b.c });
  }
  _breathe(t, b, k) { const R = this.R; hum(R, ROOT, { when: t, a: b * 0.32, h: 0.1, r: b * 0.6, gain: 0.055 * k * this.level, hall: 0.2 }); if (k > 1.2) breath(R, 220.5, { when: t, a: b * 0.34, h: 0.1, r: b * 0.5, gain: 0.03 * (k - 1), q: 12, hall: 0.6 }); }

  // ---------------------------------------------------------------- melody
  _scale(w) { const F = this.field(w).slice(); F[STILL] = Math.max(F[STILL], 0.12); F[TIDE] = Math.max(F[TIDE], 0.06); return scaleOf(F, 215, 900, 0.055); }
  // a theme laid on the scale of the moment, turned a little each time it comes back
  _phrase(theme, scale, unit, t, v = 1) {
    const r = this.r, turn = r.weighted([4, 2, 2, 1.4]), S = theme.steps.slice(), B = theme.beats.slice(); if (turn === 1) for (let i = Math.ceil(S.length / 2); i < S.length; i++) S[i] = -S[i]; if (turn === 2) { S.push(r.pick([-1, 1, -2])); B.splice(B.length - 1, 0, 2); } if (turn === 3) { S.length = Math.max(3, S.length - 1); B.splice(0, B.length - S.length); }
    const home = scale.findIndex((x) => x.f >= 325); let i = clamp((home < 0 ? scale.length >> 1 : home) + r.int(-1, 1), 0, scale.length - 1), at = 0, last = 0; const out = [];
    S.forEach((step, k) => {
      let j = i + step; if (j < 0) j = -j; if (j > scale.length - 1) j = 2 * (scale.length - 1) - j; j = clamp(j, 0, scale.length - 1); let b = j, c = 9;
      const end = k === S.length - 1; for (let q = Math.max(0, j - 1); q <= Math.min(scale.length - 1, j + 1); q++) { const x = scale[q], cost = this._rough(x.f, t + at) * 0.8 + Math.abs(q - j) * 0.3 + (x.f === last ? 0.4 : 0) + (end && x.t !== STILL && x.t !== TIDE && x.t !== this.you.top ? 0.35 : 0); if (cost < c) { c = cost; b = q; } }
      i = b; const f = scale[b].f, d = B[k] * unit * r.range(0.92, 1.12); out.push({ f, t: at, d, v: v * (0.72 + 0.28 * Math.sin(Math.PI * (k + 0.7) / S.length)), tone: scale[b].t }); at += d + (r.chance(0.2) && !end ? 0.5 : 0); last = f;
    }); return out;
  }
  _line(t, quiet = 1) {
    const R = this.R, r = this.r, Y = this.you, scale = this._scale(0.6); if (scale.length < 2) return 20; Y.top = ranked(Y.to)[0] ?? STILL; const k = Y.top;
    const notes = this._phrase(Y.theme, scale, r.range(1.0, 1.3), t), look = [['hum', 0.3], ['line', 0.25], ['line', 0.2], ['hum', 0.75], ['hum', 0.9], ['soft', 0.2], ['bow', 0.15], ['soft', 0.35]][k];
    line(R, notes, { when: t, gain: 0.078 * Math.max(0.72, this._room(t)) * this.level * quiet, pan: r.range(-0.2, 0.2), hall: 1.0, bright: k === 6 ? 820 : 1250, wave: look[0], airy: look[1], slide: r.range(0.16, 0.34) });
    const n = notes[notes.length - 1], len = n.t + n.d; for (const x of notes) this._mark(x.f, t + x.t + x.d, 0.8); if (this.log) for (const x of notes) this.log.push({ t: t + x.t, f: x.f, tone: x.tone, who: 'line', len: x.d });
    if (r.chance(0.35)) { let q = t + len + r.range(0.6, 2); for (const x of notes.slice(0, r.int(2, 3))) { felt(R, x.f > 420 ? x.f / 2 : x.f, { when: q, gain: 0.14, pan: 0.3, hall: 1 }); q += x.d * 0.8 + 0.5; } }
    return len;
  }
  _felt(t) { const r = this.r, scale = this._scale(0.5); if (scale.length < 2) return; const n = this._phrase(r.chance(0.5) ? this.you.theme : this.song.theme, scale, r.range(1.1, 1.6), t).slice(0, r.int(2, 5)), pan = r.range(-0.5, 0.5); for (const x of n) felt(this.R, x.f, { when: t + x.t, gain: 0.13 * x.v * (x.f > 500 ? 0.7 : 1), pan: pan + r.range(-0.08, 0.08), hall: 1.1 }); if (this.log) for (const x of n) this.log.push({ t: t + x.t, f: x.f, tone: x.tone, who: 'felt', len: 3 }); }

  // ---------------------------------------------------------------- between suns: the series itself, climbing, one harmonic after another, without end
  _climb(until) {
    const C = this.climbing, R = this.R, r = this.r; while (C.at < until && C.at < C.end) {
      const H = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 21], two = [0, 9]; for (const q of two) {
        const i = (C.k + q) % H.length, x = i / (H.length - 1), h = H[i], f = ROOT * h, bell = Math.sin(Math.PI * (x * 0.86 + 0.07)) ** 1.3, odd = (() => { let o = h; while (o % 2 === 0) o /= 2; return HARMONIC.indexOf(o); })(), mine = odd >= 0 ? this.field()[odd] + (odd === C.tone ? 0.4 : 0) : 0.05;
        const fade = Math.min(1, (C.at - C.t0) / 7 + 0.35), o = { when: C.at + (q ? 1.3 : 0), a: 4.2, h: 0.6, r: 7.5, gain: 0.085 * bell * fade * (0.6 + Math.min(0.5, mine)), pan: Math.sin(C.k * 1.1 + q) * 0.7, hall: 1.3, bright: 1500, wide: false }; (h > 9 ? glass : h % 2 ? voice : pad)(R, f, { ...o, vowel: 0.2 + x * 0.5 }); this._mark(f, C.at + 7, 0.5); if (this.log) this.log.push({ t: C.at, f, tone: odd, who: 'climb', len: 12 });
      }
      C.k++; C.at += r.range(2.5, 3.0);
    }
    if (C.at >= C.end && until > C.end + 20) this.climb(false);   // nobody said we had arrived
  }
  // ---------------------------------------------------------------- the other side
  _cross(on, now) {
    this.over = on; this.sounding.length = 0; if (this.log) this.log.push({ t: now, section: on ? 'over' : 'back' }); if (on) { this.overAt = now + 1.6; this.overLine = now + this.r.range(17, 26); return; }
    if (!this.climbing && !this.count) this._enter('open', now, 45); this.parts.forEach((v, i) => { v.next = now + [2.4, 1.2, 4.6, 8, 0.4, 6][i]; }); this.farAt = Math.max(this.farAt, now + 12); this.feltAt = Math.max(this.feltAt, now + 40); this.breathAt = now + 3;
  }
  // one, two or three notes that begin apart and are shut together
  _over(now, to) {
    const R = this.R, r = this.r; while (this.overAt < to) {
      const t = Math.max(now + 0.05, this.overAt), len = r.range(5.5, 9.5), n = r.weighted([5, 3, 1.4]) + 1, F = this.field(0.5); for (let i = 0; i < n; i++) {
        let b = null; for (let j = 0; j < 5; j++) { const k = r.weighted(F), fs = inBand(k, i ? 200 : 120, i ? 760 : 340); if (!fs.length) continue; const f = mirror(r.pick(fs)), c = this._rough(f, t); if (!b || c < b.c) b = { f, t: k, c }; } if (!b || b.c > 0.5) continue;
        const late = i * r.range(0.9, 1.7), a = 0.22 + 0.1 * r.next(), o = { when: t + late, a, h: 0.06, r: len - late, gain: 0.085 * this._room(t), pan: (i ? (i % 2 ? 0.7 : -0.7) : r.range(-0.3, 0.3)) * r.range(0.6, 1), hall: 0.3, bright: 1250, vowel: 0.35, back: true }, m = b.t === 3 || b.t === 4 ? glass : matter(b.t, b.f); m(R, b.f, o); this._mark(b.f, t + len, 0.9); if (this.log) this.log.push({ t: o.when, f: b.f, tone: b.t, who: 'over', len: len - late, turned: true });
      } this.overAt = t + len + r.range(1.2, 5.5);
    }
    if (this.overLine < to) {                                      // who you are, from the last note to the first
      const sc = this._scale(0.8), Y = this.you.theme; let at = Math.max(now + 0.05, this.overLine), i = Math.floor(sc.length / 2); const steps = Y.steps.slice().reverse(), beats = Y.beats.slice().reverse(); if (sc.length > 1) steps.forEach((s, k) => { i = i - s; if (i < 0) i = -i; if (i >= sc.length) i = 2 * (sc.length - 1) - i; i = clamp(i, 0, sc.length - 1); const f = mirror(sc[i].f), d = Math.min(4.4, beats[k] * 0.95); (k % 2 ? hum : pad)(R, f, { when: at, a: 0.14, h: 0.02, r: d, gain: 0.07, pan: 0.45 - 0.9 * k / steps.length, hall: 0.45, bright: 1100, back: true }); this._mark(f, at + d, 0.6); if (this.log) this.log.push({ t: at, f, tone: sc[i].t, who: 'over', len: d, turned: true }); at += d + 0.1; });
      this.overAt = Math.max(this.overAt, at + 1); this.overLine = at + r.range(26, 44);
    }
  }
  // the music makes room for something else: nothing new for so long
  rest(secs) { const now = this.R.ctx.currentTime; if (this.climbing || this.count || this.over) return; this._enter('rest', now, secs); for (const k of ['farAt', 'feltAt', 'breathAt']) this[k] = Math.max(this[k], now + secs); }
  // and comes back wide, `after` seconds from now
  bloom(after, secs) { const now = this.R.ctx.currentTime; if (this.climbing || this.count || this.over || this.s?.sitting) return; this._enter('open', now, secs); this.parts.forEach((v, i) => { v.next = now + after + i * 2.1; }); this.farAt = Math.max(this.farAt, now + after); }

  // ---------------------------------------------------------------- something counting: dry, close, in the wrong kind of time
  counting(on, pan = 0) { const now = this.R.ctx.currentTime; if (on && !this.count) { this.count = { at: now + 0.8, n: 0, k: 0, pan }; this._enter('rest', now, 3600); } else if (!on && this.count) { this.count = null; this._enter('thin', now); this.breathAt = now + 4; } if (this.count) this.count.pan = pan; }
  // (when they are really there, each step they take is the count)
  countStep(dist = 30, rest = false, pan = 0) { if (!this.count) this.counting(true); const C = this.count; C.told = true; const g = 1 / (1 + dist / 22); this.R.shot(rest ? 'tap' : 'count', { gain: (rest ? 0.1 : 0.16) * g, rate: rest ? 0.7 : 1, lp: 900 + 3400 * g, far: 0.12 * (1 - g), room: 0.04, pan: pan * 0.8, weight: 1.2 }, 4); }
  _count(now, until) { const C = this.count; if (C.told) return; const P = [2, 3, 5, 7, 11, 13]; while (C.at < until) { this.R.shot('count', { gain: 0.085 * (C.k === 0 ? 1 : 0.78), pan: C.pan * 0.8, lp: 3200, room: 0.05, when: Math.max(now, C.at), weight: 1.2 }, 4); C.k++; C.at += 0.47; if (C.k >= P[C.n]) { C.k = 0; C.n = (C.n + 1) % P.length; C.at += 1.9; } } }

  // ---------------------------------------------------------------- answers, within the key
  chordTones(chord, n, lo, hi, base = null) { const o = []; for (const t of ranked(chord).slice(0, n)) { let f = base ? near(t, base) : inBand(t, lo, hi)[0]; if (!f) continue; for (let g = 0; g < 3 && o.some((x) => rough(x.f, f) > 0.5); g++) f *= 2; if (f <= hi * 1.5) o.push({ f, t }); } return o; }
  // a slow chord out of nothing. The way most things are said here
  say(chord, { n = 4, lo = 108, hi = 700, a = 3, h = 1.5, r = 9, gain = 0.08, gap = 0.7, kind = null, when = 0, hall = 1.1, bright = 1300, up = true, pan = 0, far = 0 } = {}) {
    const R = this.R, t = Math.max(R.ctx.currentTime + 0.05, when), T = this.chordTones(chord, n, lo, hi); if (this.over) for (const x of T) x.f = mirror(x.f); T.sort((x, y) => (up ? 1 : -1) * (x.f - y.f)); this.busy = t + a; gain *= Math.max(0.6, this._room(t));
    T.forEach((x, i) => { const w = t + i * gap, m = kind || (x.f < RANGE[x.t][0] || x.f > RANGE[x.t][1] ? pad : MATERIAL[x.t]); m(R, x.f, { when: w, a, h, r, gain: gain * (i ? 0.85 : 1), pan: pan + (T.length > 1 ? (i / (T.length - 1) - 0.5) * 0.9 : 0), hall, bright, vowel: 0.5, far }); this._mark(x.f, w + a + h + r * 0.4, 0.8); if (this.log) this.log.push({ t: w, f: x.f, tone: x.t, who: 'say', len: a + h + r, turned: this.over }); });
  }
  drink(brew, change) {
    const R = this.R, now = R.ctx.currentTime; hum(R, ROOT, { when: now + 0.3, a: 4, h: 3, r: 12, gain: 0.16, hall: 0.3 }); if (brew?.chord) this.say(brew.chord, { n: 4, a: 4.5, h: 2.5, r: 12, gain: 0.09, gap: 1.5, kind: voice, when: now + 0.6 });
    for (const w of change?.went || []) { const f = near(w.tone, 460), g = near(ranked(this.you.to)[0] ?? 0, 230); line(R, [{ f, t: 0, d: 4, v: 0.8 }, { f: g, t: 4, d: 5, v: 0.5 }], { when: now + 2, gain: 0.06, slide: 2.4, airy: 0.9, wave: 'hum', hall: 1.3, pan: -0.4 }); }
    for (const c of change?.came || []) { [165, 330, 660].forEach((hz, i) => { const f = near(c.tone, hz), m = matter(c.tone, f); m(R, f, { when: now + 7 + i * 2.2, a: 5, h: 3, r: 11, gain: 0.075, pan: (i - 1) * 0.5, hall: 1.1, bright: 1500, vowel: 0.6 }); this._mark(f, now + 20, 0.7); if (this.log) this.log.push({ t: now + 7 + i * 2.2, f, tone: c.tone, who: 'came', len: 19 }); }); this.boost[c.tone] += 0.3; }
  }
  veil(tone, open) {
    const R = this.R, now = R.ctx.currentTime, m = (f) => matter(tone, f);
    if (open) { [220, 440, 880].forEach((hz, i) => { const f = near(tone, hz); m(f)(R, f, { when: now + 0.2 + i * 1.5, a: 3.4, h: 2, r: 9, gain: 0.066 * (1 - i * 0.22), pan: (i - 1) * 0.6, hall: 1.2, bright: 1600, vowel: 0.6 }); this._mark(f, now + 10, 0.8); }); this.boost[tone] += 0.35; }
    else { const f = near(tone, 440); breath(R, f, { when: now + 0.1, a: 1.6, h: 0.6, r: 8, gain: 0.08, loosen: true, hall: 1.2 }); this.boost[tone] = 0; }
  }
  hour(h) {
    const now = this.R.ctx.currentTime; if (this.section === 'climb' || this.count || this.s?.sitting && this.section === 'bloom' && now - this.since < 20) return; const F = this.field(0.4).slice(), go = (...a) => { if (!this.s?.sitting) this._enter(...a); };      // (sitting, the hours only add to what is there)
    if (h === 'dawn') { go('open', now); F[STILL] = Math.max(F[STILL], 0.15); F[TIDE] = Math.max(F[TIDE], 0.1); const T = this.chordTones(F, 5, 108, 230); T.sort((a, b) => a.f - b.f); this.say(F, { n: 5, lo: 108, hi: 760, a: 6, h: 3, r: 13, gap: 4.2, gain: 0.078 }); }
    else if (h === 'dusk') { go('open', now, 100); this.say(F, { n: 4, lo: 100, hi: 520, a: 5, h: 3, r: 13, gap: 1.8, gain: 0.078, up: false }); } else if (h === 'night') go('thin', now, 70); else go('drift', now);
  }
  // nobody has moved for a while: something far off, soon
  idle() { const now = this.R.ctx.currentTime; if (this.section === 'rest' || this.section === 'silence' || this.count) return; this.farAt = Math.min(this.farAt, now + 2); }
  // the name of a place, said once, when you first set foot on it. First it is quiet for `wait` seconds: the engine has stopped
  land(first, wait = 0) {
    if (this.s?.sitting) return; const now = this.R.ctx.currentTime, t = now + wait; this.rest(wait + 1); if (!first) { this.say(this.place.chord, { n: 3, a: 3, r: 8, gain: 0.065, when: t }); return; }
    this.until = t + 1; hum(this.R, ROOT, { when: t, a: 3, h: 2, r: 10, gain: 0.105, hall: 0.3 }); const sc = scaleOf(this.place.chord.map((v, i) => v + (i === STILL ? 0.1 : 0)), 160, 700, 0.055);
    if (sc.length > 1) { const n = this._phrase(this.song.theme, sc, 1.7, t + 2.5); line(this.R, n, { when: t + 2.5, gain: 0.068, wave: 'bow', bright: 760, airy: 0.4, slide: 0.5, hall: 1.3, far: 0.6 }); } this.say(this.place.chord, { n: 4, a: 5, h: 3, r: 12, gap: 2, gain: 0.052, when: t + 4 });
  }
}
