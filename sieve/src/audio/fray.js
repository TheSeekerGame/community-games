// A fight, by ear: the blade, what it meets, what is thrown, the beasts and what they are about to do, and a slow pulse under the music while one is not safe.
// What matters is heard first: a beast's windup and what hits one, then one's own hits, then everything else. Each sort has a few places, and when they are taken
// the next is quieter or not there at all; a hit pushes the beasts' own noise down for a moment. So six of them stay six, not a wall.
//
//   told by the bus, `fight-...` (COMBAT.md)      update(d, s, now)   s.fight { armed, heat 0..1 } | null      level(w, now, tau)      voiceOf(spec) -> how one of them sounds: pitch by size, colour by hide, manner by frame
//   near   what one does oneself and what happens to one (R.here)       out   what is over there: placed by `pos`, duller and quieter with the way (R.out, the open air R.far)
//   Drawn sounds are in draw.js: sweep-*, hit-*, el-*, loose-*, hurt, dash, hum-on, hum-off, turn
import { clamp, lerp } from '../core/math.js';
import { Rng } from '../core/hash.js';
import { ranked } from '../essence/essence.js';
import { MOVES } from '../beasts/moves.js';
import { near, ROOT } from './tuning.js';
import { petal } from './fork.js';
import { hum, bend, felt } from './instruments.js';
import { to } from './rack.js';

// how many of a sort at once, within how many seconds, and how long at least between two
const ROOM = { sweep: [3, 0.5, 0.05], hit: [4, 0.26, 0.022], crack: [2, 0.2, 0.05], el: [2, 0.35, 0.09], loose: [5, 0.5, 0.045], swing: [2, 0.3, 0.07], wind: [2, 0.6, 0.12], voice: [2, 1.5, 0.22], fall: [3, 0.8, 0.07], mote: [5, 0.5, 0.045], turn: [2, 0.3, 0.06], hurt: [2, 0.4, 0.1] };
// what each body gives back: pitch, loudness, how dull. A light blow is higher
const HIT = { plated: [1, 0.44, 7000], flesh: [1, 0.44, 3200], crystal: [1, 0.42, 9000], jelly: [1, 0.46, 2600], dark: [1, 0.38, 1500] };
// the colour of a voice. fm: how many times its pitch another tone shakes it, and how far; form: where its mouth lies; air; wave
const COLOUR = { plated: { fm: 1.414, deep: 1.7, form: [520, 1450], air: 0.25, wave: 'bow', k: 1.25 }, flesh: { fm: 0.5, deep: 1.1, form: [340, 880], air: 0.8, wave: 'voice', k: 0.95 }, crystal: { fm: 2.76, deep: 0.9, form: [1200, 2900], air: 0.3, wave: 'soft', k: 1.05 }, jelly: { fm: 0.25, deep: 0.6, form: [260, 620], air: 0.35, wave: 'warm', k: 0.62 }, dark: { fm: 1.06, deep: 2.2, form: [180, 470], air: 1.1, wave: 'sub', k: 0.5 } };      // k: evens out how loud they come out
// the manner: [times, how long each, from where to where its pitch goes (parts of itself), how fast the throat flutters]
const MANNER = { strider: [2, 0.22, [0.9, 1.25, 0.8], 0], hound: [3, 0.13, [1.2, 0.95, 0.75], 31], ram: [1, 0.7, [0.8, 1.05, 0.7], 19], crab: [5, 0.05, [1.3, 1.0, 1.1], 0], spider: [7, 0.045, [1.5, 1.2, 0.9], 0], tripod: [2, 0.5, [0.7, 0.7, 1.05], 11], worm: [1, 0.9, [0.6, 1.2, 0.5], 24], crawler: [2, 0.6, [1, 0.85, 0.9], 8], floater: [2, 0.8, [0.95, 1.12, 1.0], 5], drone: [3, 0.16, [1, 1, 1.5], 47], wing: [2, 0.3, [1.6, 1.1, 0.8], 14] };
const PLAIN = [1, 0, 0, 0, 0, 0, 0, 0], COLD = { shoot: { needle: 'loose-thin', lance: 'loose-thin', shard: 'loose-thin', blade: 'loose-spin', disc: 'loose-spin', rock: 'loose-lob', burr: 'loose-lob', clot: 'loose-lob', mine: 'loose-lob', orb: 'loose-orb', seed: 'loose-small', spark: 'loose-small', crest: 'loose-wave', ring: 'loose-wave', puff: 'loose-wave', beam: 'loose-beam', bolt: 'el-shock' } };
export function voiceOf(spec) {
  const q = new Rng(spec?.seed ?? spec?.id ?? 1, 'roar'), z = clamp(+spec?.size || 1, 0.3, 40), C = COLOUR[spec?.hide] || COLOUR.flesh, M = MANNER[spec?.frame] || [q.int(1, 4), q.range(0.12, 0.6), q.pick([[0.8, 1.2, 0.7], [1.3, 0.9, 1.0], [0.7, 0.75, 1.2]]), q.pick([0, 9, 22, 37])], T = ranked(spec?.chord?.length ? spec.chord : PLAIN);
  return { f: near(T[0] ?? 0, 340 / z ** 0.68), z, C, n: M[0], d: M[1] * (0.75 + 0.35 * Math.sqrt(z)), go: M[2], flutter: M[3] * q.range(0.85, 1.15) / (0.7 + 0.3 * Math.sqrt(z)), open: q.range(0.8, 1.25), fm: C.fm * q.range(0.97, 1.03) };
}
export class Fray {
  constructor(R, S) {
    this.R = R; this.S = S; this.r = R.r; const ctx = R.ctx; this.wet = R.g(1, R.hallIn); this.here = R.g(1, R.here); this.push = R.g(1, R.out); this.call = R.g(1, R.out); this.out = R.g(1, R.out); this.log = {}; this.voices = new Map(); this.run = 0; this.runAt = -9; this.armed = false; this.heat = 0; this.k = 0; this.side = 1; this.downAt = -9;      // push: what gives way to a hit; call: windups, only a little; out: what does not
    // the pulse under the music: a low tone that breathes, one a hair beside it, and air on the off-beat. Made once, unplugged when quiet
    const p = this.pulse = { out: R.g(0), on: false }, lid = p.lid = R.f('lowpass', 210, 0.7, p.out), osc = (hz, dest, wave) => { const o = ctx.createOscillator(); if (wave) o.setPeriodicWave(R.waves[wave]); o.frequency.value = hz; o.connect(dest); o.start(); return o; };
    p.beat = osc(1.45, R.g(0.5, (p.am = R.g(0.5, lid)).gain)); p.a = osc(ROOT, R.g(0.7, p.am), 'sub'); p.b = osc(ROOT * 1.0595, R.g(0.34, p.am), 'sub'); p.c = osc(ROOT * 3, p.cv = R.g(0, p.out), 'hum'); const q = R.f('bandpass', 640, 1.1), av = p.av = R.g(0, p.out), am = R.g(0.5, av), inv = R.g(-0.5, am.gain); R.pink.connect(q); q.connect(am); p.beat.connect(inv); R.quiver.connect(R.g(0.3, p.cv.gain)); p.wire = R.valve(p.out, R.musicLevel);
  }
  get now() { return this.R.ctx.currentTime; }
  level(v, now, tau) { to(this.wet.gain, v, now, tau); }
  // is there a place for one more of this sort? 0 no, else how loud. What cannot wait asks with `must`
  may(sort, must = false) { const [n, span, gap] = ROOM[sort], now = this.now, L = this.log[sort] || (this.log[sort] = []), wait = sort === 'voice' && now - (this.hitAt ?? -9) < 0.12; if (wait && !must) return 0; while (L.length && L[0] < now - span) L.shift(); const last = L[L.length - 1] ?? -9; if (!must && (L.length >= n || now - last < gap)) return 0; const g = 1 / (1 + 0.55 * L.length); L.push(now); return g; }
  // where it is: side, how loud, how dull
  where(d, ref = 7) { const e = this.S.s.player.eye, p = d?.pos, x = e && p ? Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) : +d?.dist || 5, dist = Number.isFinite(x) ? x : 5; return { pan: this.S._pan(d || {}) * 0.85, k: ref / (ref + Math.max(0, dist - 3)), lp: clamp(15000 / (1 + dist / 16), 900, 15000), far: clamp(dist / 70, 0.03, 0.8) }; }
  shot(name, o) { return this.R.shot(name, { weight: 1.15, dest: this.out, ...o }, this.S.variants(name)); }
  duck(k, secs) { const now = this.now; for (const [n, a] of [[this.push, k], [this.call, 0.45 + 0.55 * k]]) { const g = n.gain; g._to = undefined; g.cancelScheduledValues(now); g.setTargetAtTime(a, now, 0.008); g.setTargetAtTime(1, now + secs, 0.12); } }
  chord() { const c = this.S.s.world?.chord; return c?.length && c.some((v) => v) ? c : PLAIN; }
  note(f, o) { petal(this.R, f, { a: 0.02, r: 0.7, gain: 0.03, bright: 2400, hall: 0, dest: this.here, wave: 'hum', two: false, ...o }); }

  // ---------------------------------------------------------------- the blade
  // taken out or put away by will: only its hum, no pulse
  draw(on) { const r = this.r; if (this.armed) return; this.shot(on ? 'hum-on' : 'hum-off', { gain: on ? 0.16 : 0.10, rate: r.range(0.97, 1.03), dest: this.here, room: 0.1 }); }
  arm(on) {
    if (on === this.armed) return; this.armed = on; const r = this.r; this.shot(on ? 'hum-on' : 'hum-off', { gain: on ? 0.16 : 0.10, rate: r.range(0.97, 1.03), dest: this.here, room: 0.1 });
  }
  strike(d) { const g = this.may('sweep'), r = this.r, n = clamp(d.n | 0, 0, 2); if (!g) return; this.side = n === 1 ? -1 : 1; this.shot(['sweep-a', 'sweep-b', 'sweep-c'][n], { gain: [0.30, 0.31, 0.38][n] * g * (d.id === 'maul' ? 1.12 : 1), rate: r.range(0.94, 1.07) * (d.id === 'maul' ? 0.7 : d.id === 'lance' ? 1.24 : 1), pan: this.side * 0.12, dest: this.here, room: 0.08 }); if (n === 2 || d.id === 'maul') this.shot('thunk', { gain: 0.10, rate: r.range(1.05, 1.2), lp: 300, dest: this.here, when: this.now + 0.05 }); }
  // what it meets. k: how much it minds: more, a crack on top and it rings on; less, only the dull part, further off
  hit(d) {
    const small = (d.dmg || 0) < 4 && !(d.k > 1.3), g = this.may('hit', d.k > 1.3 && !this._same()) * (small ? 0.5 : 1); if (!g) return; const r = this.r, hide = HIT[d.hide] ? d.hide : 'flesh', [rate, gain, lp] = HIT[hide], k = clamp(+d.k || 1, 0.3, 2.4), z = clamp(d.on?.size || 1.5, 0.4, 16), W = this.where(d, 10), size = clamp(1.12 / z ** 0.16, 0.62, 1.3), heavy = clamp((d.dmg || 10) / 16, 0.6, 1.5), weak = k > 1.3, tough = k < 0.72; this.hitAt = this.now;
    this.shot(`hit-${hide}`, { gain: 1.12 * gain * g * W.k * heavy ** 0.4 * (tough ? 0.62 : 1), rate: rate * size * r.range(0.93, 1.08) * (tough ? 0.86 : weak ? 1.05 : 1), lp: Math.min(W.lp, tough ? lp * 0.3 : lp), pan: W.pan, far: W.far * 0.5 }); this.duck(0.3, 0.08);
    if (weak && this.may('crack')) { this.shot('crack', { gain: 0.24 * W.k, rate: size * r.range(0.95, 1.1), lp: W.lp, pan: W.pan }); const T = ranked(this.chord()); this.note(near(T[0] ?? 0, 660) * (1 + 0.5 * (this.r.int(0, 1))), { gain: 0.035 * W.k, r: 0.35, pan: W.pan }); } else if (tough && this.may('crack')) this.shot('knock', { gain: 0.16 * W.k, rate: r.range(0.62, 0.72), lp: 380, pan: W.pan });
    if (d.element) this.element(d.element, W, 0.8);
  }
  _same() { return this.now - (this.hitAt ?? -9) < 0.02; }
  element(e, W, k = 1) { if (!['fire', 'ice', 'shock', 'acid'].includes(e) || !this.may('el')) return; this.shot(`el-${e}`, { gain: 0.17 * k * W.k, rate: this.r.range(0.9, 1.12), lp: W.lp, pan: W.pan, far: W.far * 0.4 }); }
  // ---------------------------------------------------------------- what flies. Both sides say `fire`; `shoot` is only the hand behind one's own
  fire(d) {
    const S = d.S; if (!S) return; const own = d.by === this.me || d.by?.id === 0 || d.by?.side === 'you', g = this.may('loose', own); if (!g) return; const r = this.r, name = S.path === 'beam' && S.look !== 'bolt' ? 'loose-beam' : S.path === 'nova' || S.path === 'crawl' ? 'loose-wave' : COLD.shoot[S.look] || 'loose-thin', W = own ? { pan: 0.08, k: 1, lp: 12000, far: 0.12 } : this.where(d, 9), z = clamp(+S.size || 1, 0.5, 3), up = clamp(1.1 / z ** 0.5, 0.6, 1.4);
    this.shot(name, { gain: (own ? 0.27 : 0.21) * g * W.k * (S.heavy ? 1.2 : 1), rate: up * r.range(0.93, 1.08), lp: W.lp, pan: W.pan, far: W.far, dest: own ? this.here : this.push }); if (S.heavy || S.path === 'rain') this.shot('thunk', { gain: 0.14 * g * W.k, rate: 1.1 * up, lp: 420, pan: W.pan, dest: own ? this.here : this.push }); if (S.element && S.look !== 'bolt') this.element(S.element, W, own ? 0.7 : 0.55);
  }
  shoot() { this.shot('tap', { gain: 0.10, rate: this.r.range(0.7, 0.8), lp: 900, dest: this.here }); }
  empty() { this.shot('tap', { gain: 0.10, rate: 0.62, lp: 700, dest: this.here }); this.shot('tick', { gain: 0.05, rate: 0.7, lp: 1600, dest: this.here, when: this.now + 0.07 }); }
  // sent back: it rings, and goes up
  turned(d) { const g = this.may('turn'); if (!g) return; const W = this.where(d, 12), T = ranked(this.chord()), f = near(T[0] ?? 0, 880), t = this.now; this.shot('turn', { gain: 0.34 * g, rate: this.r.range(0.97, 1.06), pan: W.pan, room: 0.2 }); for (const [i, k] of [1, 1.5, 2].entries()) this.note(f * k, { when: t + 0.02 + i * 0.045, gain: 0.034 * g, r: 0.6, pan: (i - 1) * 0.3, hall: 0.5 }); this.duck(0.35, 0.16); }
  dash() { this.shot('dash', { gain: 0.24, rate: this.r.range(0.93, 1.09), dest: this.here, room: 0.06 }); }
  throwBack(d) { const r = this.r, t = this.now; this.shot('loose-wave', { gain: 0.27, rate: 0.72 * r.range(0.96, 1.04), dest: this.here, room: 0.2 }); this.shot('thunk', { gain: 0.2, rate: 0.9, lp: 500, dest: this.here }); const T = ranked(this.chord()), f = near(T[0] ?? 0, 165); if (this.R.free(1.1)) bend(this.R, f * 2, f, { when: t, a: 0.03, h: 0.05, r: 0.9, at: 0.02, over: 0.1, gain: 0.09, bright: 1500, wave: 'warm', hall: 0, dest: this.here }); this.duck(0.3, 0.3); void d; }
  // ---------------------------------------------------------------- what is done to one
  hurt(d) { const g = this.may('hurt'), r = this.r, k = clamp((d.dmg || 8) / 18, 0.5, 1.4); if (!g) return; this.shot('hurt', { gain: 0.42 * k ** 0.5, rate: r.range(0.94, 1.06) / k ** 0.15, dest: this.here, weight: 1.3 }); this.duck(0.35, 0.22); this.S.dim(0.55, 0.6, 0.35, 9); if (d.element) this.element(d.element, { pan: 0, k: 1, lp: 7000, far: 0 }, 0.8); }
  down() { const t = this.now, f = near(ranked(this.chord())[0] ?? 0, 110); if (t - this.downAt < 2) return; this.downAt = t; this.S.dim(0.12, 0.2, 3.2, 3); this.shot('hurt', { gain: 0.46, rate: 0.62, lp: 1600, dest: this.here, weight: 1.3 }); if (this.R.free(1.2)) { bend(this.R, f * 2, f * 0.5, { when: t + 0.02, a: 0.08, h: 0.5, r: 2.2, at: 0.1, over: 0.6, gain: 0.15, bright: 900, wave: 'sub', hall: 0, dest: this.here }); hum(this.R, f, { when: t + 0.1, a: 0.6, h: 0.5, r: 2.4, gain: 0.06, hall: 0, dest: this.here }); } this.duck(0.15, 2); }
  // ---------------------------------------------------------------- the beasts
  voice(spec) { const k = spec?.id ?? spec?.seed ?? 0; let v = this.voices.get(k); if (!v) { if (this.voices.size > 60) this.voices.clear(); this.voices.set(k, v = voiceOf(spec)); } return v; }
  // a throat: one tone shaken by another, through a mouth of two narrow places, with breath in it. Nothing in it is a bird, a dog or a child
  sing(v, W, { t = this.now + 0.01, n = v.n, d = v.d, go = v.go, up = 1, gain = 0.2, breathy = 1 } = {}) {
    const R = this.R, r = this.r, ctx = R.ctx; if (!R.free(1.05)) return; const C = v.C, f = v.f * up * r.range(0.96, 1.05), T = n * d * 1.35, env = R.g(0), lid = R.f('lowpass', clamp(W.lp * 0.7, 700, 7000), 0.4, env), lvl = R.g(gain * W.k * C.k * (v.z > 7 ? 1.5 : 1)), p = ctx.createStereoPanner(), cuts = []; env.connect(lvl); lvl.connect(p); p.pan.value = clamp(W.pan, -1, 1); p.connect(this.push); p.connect(R.g(W.far + 0.12, R.far));
    const o = ctx.createOscillator(), m = ctx.createOscillator(), dm = R.g(0, o.frequency), am = R.g(v.flutter ? 0.6 : 1); o.setPeriodicWave(R.waves[C.wave]); m.connect(dm); o.connect(R.f('bandpass', C.form[0] * v.open * (v.z > 4 ? 0.7 : 1), 2.4, R.g(1.5, am))); o.connect(R.f('bandpass', C.form[1] * v.open * (v.z > 4 ? 0.7 : 1), 4, R.g(0.7, am))); o.connect(R.f('lowpass', f * 2.2, 0.5, R.g(0.45, am))); am.connect(lid); let l = null; if (v.flutter) { l = ctx.createOscillator(); l.frequency.value = v.flutter * r.range(0.9, 1.1); l.connect(R.g(0.4, am.gain)); }
    if (C.air && !R.low) { const q = R.f('bandpass', C.form[0] * 1.8, 0.9), a = R.g(C.air * 1.6 * breathy, am); R.pink.connect(q); cuts.push([R.pink, q]); q.connect(a); } env.gain.setValueAtTime(0, t); for (let i = 0; i < n; i++) { const x = t + i * d * r.range(1.28, 1.4), k = i % 2 ? 0.94 : 1, a = Math.min(0.09, d * 0.25); o.frequency.setValueAtTime(f * go[0] * k, x); o.frequency.linearRampToValueAtTime(f * go[1] * k, x + d * 0.4); o.frequency.linearRampToValueAtTime(f * go[2] * k, x + d); dm.gain.setValueAtTime(f * C.deep * 0.35, x); dm.gain.linearRampToValueAtTime(f * C.deep, x + d * 0.35); dm.gain.linearRampToValueAtTime(f * C.deep * 0.2, x + d); env.gain.setValueAtTime(0, x); env.gain.linearRampToValueAtTime(1, x + a); env.gain.linearRampToValueAtTime(0.7, x + d * 0.6); env.gain.linearRampToValueAtTime(0, x + d); }
    m.frequency.setValueAtTime(f * v.fm, t); m.frequency.linearRampToValueAtTime(f * v.fm * 1.12, t + T); const end = t + n * d * 1.4 + d + 0.05; for (const x of [o, m, l]) if (x) { x.start(t); x.stop(end); } R.hold(end, p, cuts);
  }
  rouse(d) { if (!d.by?.spec) return; const big = d.by.spec.cls === 'mighty', g = this.may('voice', big); if (!g) return; const W = this.where(d, 14 + (d.by.size || 1) * 3); this.sing(this.voice(d.by.spec), W, { gain: 0.34 * g }); if (big) { this.shot('earth', { gain: 0.24 * W.k, rate: 0.6, lp: 500, pan: W.pan, dest: this.push }); this.S.dim(0.5, 0.6, 1.4, 3); } }
  // it is about to. Rising, and over exactly when it comes: from near a throat drawing breath, from afar a thin charge that quivers faster and faster
  wind(d) {
    const b = d.by, s = b?.spec; if (!s) return; const big = s.cls === 'mighty' || s.cls === 'large', g = this.may('wind', big), R = this.R, ctx = R.ctx; if (!g || !R.free(1.2)) return; const m = MOVES[d.move], T = clamp((m?.wind || 0.55) * (b.slowK || 1), 0.22, 2.6), aim = (m?.far || 0) > 14 && m?.near > 1, v = this.voice(s), W = this.where(d, 12 + (b.size || 1) * 2), t = this.now + 0.005, f = aim ? near(2, 520 / Math.sqrt(v.z)) : v.f * 0.8, e = R.g(0), lvl = R.g((aim ? 0.15 : 0.22 * v.C.k) * g * W.k * (big ? 1.35 : 1)), p = ctx.createStereoPanner(), lid = R.f('lowpass', 500, 1.2, e), cuts = [];
    e.connect(lvl); lvl.connect(p); p.pan.value = clamp(W.pan, -1, 1); p.connect(this.call); p.connect(R.g(W.far * 0.5, R.far)); const o = ctx.createOscillator(), o2 = ctx.createOscillator(), am = R.g(0.7, lid); o.setPeriodicWave(R.waves[aim ? 'soft' : v.C.wave]); o2.setPeriodicWave(R.waves[aim ? 'hum' : 'sub']); o.connect(am); o2.connect(R.g(0.5, am)); const up = aim ? 2 : 1.7; for (const [x, k] of [[o, 1], [o2, aim ? 1.498 : 1.03]]) { x.frequency.setValueAtTime(f * k, t); x.frequency.exponentialRampToValueAtTime(f * k * up, t + T); x.start(t); x.stop(t + T + 0.1); }
    const l = ctx.createOscillator(); l.frequency.setValueAtTime(aim ? 7 : 5, t); l.frequency.linearRampToValueAtTime(aim ? 26 : 13, t + T); l.connect(R.g(0.3, am.gain)); l.start(t); l.stop(t + T + 0.1); lid.frequency.setValueAtTime(Math.min(500, f * 2), t); lid.frequency.exponentialRampToValueAtTime(clamp(W.lp * 0.45, 900, 4200), t + T); if (!R.low) { const q = R.f('bandpass', 300, 1.4), a = R.g(aim ? 0.8 : 2.2, e); R.pink.connect(q); cuts.push([R.pink, q]); q.frequency.setValueAtTime(260, t); q.frequency.exponentialRampToValueAtTime(aim ? 3200 : 1500, t + T); q.connect(a); }
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.14, t + Math.min(0.06, T * 0.3)); e.gain.linearRampToValueAtTime(0.34, t + T * 0.55); e.gain.linearRampToValueAtTime(1, t + T * 0.94); e.gain.linearRampToValueAtTime(0, t + T + 0.05); R.hold(t + T + 0.12, p, cuts);
  }
  swing(d) { const g = this.may('swing'); if (!g) return; const z = clamp(d.size || 1.5, 0.4, 16), W = this.where(d, 8 + z); this.shot(z > 3 ? 'sweep-c' : 'sweep-b', { gain: 0.44 * g * W.k * (z > 3 ? 1.2 : 1), rate: clamp(0.92 / z ** 0.22, 0.5, 1.1) * this.r.range(0.92, 1.08), lp: Math.min(W.lp, 2600), pan: W.pan, far: W.far, dest: this.push }); }
  // it falls: what it was made of gives way, its voice runs down, and then its weight
  fell(d) {
    const b = d.beast, s = b?.spec || {}, z = clamp(d.size || b?.size || 1.5, 0.3, 16), g = this.may('fall', z > 3), r = this.r, t = this.now; if (!g) return; const W = this.where(d, 10 + z * 2), hide = HIT[s.hide] ? s.hide : 'flesh', slow = clamp(0.95 / z ** 0.2, 0.5, 1.1); this.shot(`hit-${hide}`, { gain: 0.4 * g * W.k, rate: slow * 0.72 * r.range(0.95, 1.05), lp: W.lp, pan: W.pan, far: 0.2 }); if (hide === 'crystal' || hide === 'plated') for (let i = 0; i < 3; i++) this.shot(hide === 'crystal' ? 'chip' : 'settle', { gain: 0.10 * g * W.k, rate: slow * r.range(0.7, 1.2), lp: 5000, pan: clamp(W.pan + r.range(-0.3, 0.3), -1, 1), when: t + 0.1 + i * r.range(0.07, 0.12), weight: 0.7 });
    if (z > 0.9 || r.chance(0.4)) this.sing(this.voice(s), W, { n: 1, d: 0.5 + 0.28 * Math.sqrt(z), go: [1.15, 0.8, 0.38], gain: 0.28 * g, breathy: 1.6 }); this.shot('land', { gain: clamp(0.13 + 0.05 * z, 0.13, 0.42) * g * W.k, rate: slow * 0.9, lp: 700, pan: W.pan, when: t + 0.16 + 0.05 * Math.sqrt(z) }); if (s.cls === 'mighty') { this.shot('earth', { gain: 0.34 * W.k, rate: 0.55, lp: 700, pan: W.pan, when: t + 0.3 }); this.S.dim(0.3, 0.4, 2.2, 2.5); }
  }
  stun(d) { const W = this.where(d, 12), f = near(5, 620), t = this.now; for (const [i, k] of [1, 1.335].entries()) this.note(f * k, { when: t + i * 0.09, gain: 0.12 * W.k, r: 0.5, pan: W.pan }); }
  // ---------------------------------------------------------------- what is left of them, and what one wins
  // many small ones: a scale that climbs while they keep coming
  mote() { const g = this.may('mote'), now = this.now; if (!g) return; this.run = now - this.runAt < 0.7 ? this.run + 1 : 0; this.runAt = now; const T = ranked(this.chord()), S = [near(T[0] ?? 0, 440), near(1, 660), near(T[1] ?? 2, 740), near(0, 880)], i = this.run % 4, f = S[i] * (this.run > 11 ? 2 : this.run > 3 && i < 2 ? 2 : 1); this.note(f, { gain: 0.11 * g, r: 0.32, a: 0.012, pan: this.r.range(-0.3, 0.3), bright: 2000, hall: 0.3 }); }
  tune(list, { gap = 0.1, gain = 0.05, r = 1.2, low = 0 } = {}) { const t = Math.max(this.now + 0.02, this.sayAt || 0), T = ranked(this.chord()), f = near(T[0] ?? 0, 294); if (t > this.now + 1.6) return; this.sayAt = t + gap * list.length + 0.15; list.forEach((k, i) => this.note(f * k, { when: t + gap * i, gain: gain / (1 + i * 0.12), r: i === list.length - 1 ? r * 1.8 : r * 0.6, pan: (i % 2 ? 0.25 : -0.25), hall: 0.8, two: i === list.length - 1 })); if (low && this.R.free(1.1)) { felt(this.R, f / 2, { when: t, gain: low, hall: 0, dest: this.here }); } }
  won() { this.shot('stud', { gain: 0.16, rate: 1.2, dest: this.here }); this.tune([1, 1.5, 1.125, 2], { gap: 0.095, gain: 0.062, low: 0.12 }); }
  again() { this.shot('stud', { gain: 0.09, rate: 1.35, dest: this.here }); this.tune([1.5, 2], { gap: 0.08, gain: 0.06, r: 0.7 }); }
  rise() { this.shot('hum-on', { gain: 0.12, rate: 1.25, dest: this.here }); this.tune([1, 1.25, 1.5, 2, 3], { gap: 0.075, gain: 0.06, r: 1.5, low: 0.14 }); }
  matter() { this.shot('cloth', { gain: 0.08, rate: 1, lp: 2600, dest: this.here }); this.shot('tap', { gain: 0.12, rate: this.r.range(0.8, 1), lp: 1200, dest: this.here, when: this.now + 0.05 }); this.tune([1.5], { gain: 0.03, r: 0.6 }); }
  learnt(d) { const s = d.form?.spec; this.S.dim(0.7, 0.45, 1.3, 2.5); if (s) this.sing(this.voice(s), { pan: 0, k: 1, lp: 5200, far: 0.3 }, { t: this.now + 0.5, gain: 0.22, up: 1.5 }); this.tune([1, 0.75, 1.5, 1.125, 2.25], { gap: 0.12, gain: 0.055, r: 1.6, low: 0.14 }); }
  wear(d) { const f = near(ranked(this.chord())[0] ?? 0, 165), on = !!d.form; this.shot('hum-on', { gain: 0.12, rate: on ? 0.7 : 1, dest: this.here }); if (this.R.free(1.1)) bend(this.R, on ? f * 2 : f, on ? f : f * 2, { a: 0.05, h: 0.1, r: 0.7, at: 0.06, over: 0.12, gain: 0.07, bright: 1300, wave: 'bow', hall: 0, dest: this.here }); }

  // ---------------------------------------------------------------- a slow part of every frame
  update(d, s, now) {
    const F = s.fight, P = this.pulse, foot = s.mode === 'foot' || s.mode === 'swim'; if (F !== undefined && F !== null && !F.armed && this.armed) this.arm(false); if (!foot) this.armed = false; const on = this.armed && foot, want = on ? 0.55 + 0.45 * clamp(F?.heat ?? 0.4, 0, 1) : 0; this.k += clamp(want - this.k, -d / 5, d / 2.6); const k = this.k = Math.max(0, this.k), live = k > 0.002; P.wire.set(live, now); if (!live) { if (P.on) { P.on = false; to(P.out.gain, 0, now, 0.2); } return; }
    if (!P.on) { P.on = true; const T = ranked(this.chord()), f = near(T[0] ?? 0, 62); for (const [o, x] of [[P.a, 1], [P.b, 1.0595], [P.c, 3]]) o.frequency.setTargetAtTime(f * x, now, 0.05); } to(P.out.gain, 0.17 * k, now, 0.3); to(P.beat.frequency, 1.15 + 0.85 * k, now, 0.8); to(P.lid.frequency, 150 + 170 * k, now, 0.5); to(P.cv.gain, 0.05 * k * k, now, 0.5); to(P.av.gain, 0.5 * k * k, now, 0.5);
  }
}
