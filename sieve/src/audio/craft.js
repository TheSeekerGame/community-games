// Gathering and making, by ear: the cutter's beam, what is too hard for it, what comes down and comes
// apart, small things picked by hand, the scanner's wave, a creature becoming known, a shape that comes
// to mind, and the thing itself when it is made.
//
// The beam sings on the tones of what it cuts: it climbs them, rung by rung, as the cut goes through, and gets to
// the octave at the end. Off the seam it is thin, and two strings in it disagree; on it they agree, and a low one joins.
// Every plan has three notes of its own (motif). As an idea they are tiny and high; when the thing is built, the same
// three come together lower down, with ground under them, and the more the better the tool.
//
//   matter   wood: warm, a little dry. stone: low and gritty. metal: narrow, with overtones that lean. crystal: nearly nothing but tone
//   nodes    one standing voice for each matter (and one for the scanner), made when first needed, kept, unplugged when quiet.
//            In a frame only parameters move. Nobody says anything for HUSH seconds: the beam is off, whoever forgot to say so
//   K        the rack, as seen from here: what is played once goes through a door of our own, so leaving a world can shut it
//   fallSecs(size)   how long a tree of that height takes to come down; `felled` may say otherwise: { secs }
import { clamp, lerp, smooth } from '../core/math.js';
import { hash2, hashStr } from '../core/hash.js';
import { kindOf } from '../craft/matter.js';
import { ranked } from '../essence/essence.js';
import { STILL, TIDE, EMBER, HAZE, GLASS } from '../essence/tones.js';
import { ROOT, near, inBand, rough, even, intoHall } from './tuning.js';
import { hum, breath, glass, bend, felt } from './instruments.js';
import { petal } from './fork.js';
import { to } from './rack.js';

const PLAIN = [1, 0, 0, 0, 0, 0, 0, 0], HUSH = 0.35;
export const fallSecs = (size = 8) => clamp(1.15 + 0.4 * Math.sqrt(clamp(+size || 8, 0, 200)), 1.5, 5);   // (as CutView has it: craft/view.js, h.down)
// hz: where it starts. wave. lid: its colour off the seam, and on it. air: how much noise off, on; where (times its tone), how narrow, which
// high: overtones [nature, times, how much]. gain. bits: what flies off, and how loud
const MATTER = {
  wood: { hz: 196, wave: 'warm', lid: [760, 1500], air: [1.1, 0.22], band: 2.6, q: 1.1, src: 'pink', high: [], gain: 0.056, bits: [['stem', 0.05, 0.75, 1900], ['creak', 0.05, 1.35, 1000], ['unfold', 0.04, 0.9, 1500]] },
  heart: { hz: 110, wave: 'bow', lid: [520, 1100], air: [1.3, 0.3], band: 3, q: 0.9, src: 'pink', high: [], gain: 0.044, bits: [['creak', 0.08, 0.75, 700], ['stem', 0.05, 0.55, 1200]] },
  stone: { hz: 138, wave: 'sub', lid: [560, 1000], air: [2.4, 0.8], band: 3.2, q: 0.8, src: 'pink', high: [], gain: 0.04, bits: [['step-rock', 0.045, 0.8, 1300], ['chip', 0.035, 0.7, 1500]] },
  metal: { hz: 294, wave: 'soft', lid: [1500, 2700], air: [1.6, 0.2], band: 2, q: 7, src: 'pink', high: [[GLASS, 2.76, 0.16], [HAZE, 4.4, 0.05]], gain: 0.056, bits: [['settle', 0.03, 1.2, 2200], ['tick', 0.03, 0.8, 2600]] },
  crystal: { hz: 440, wave: null, lid: [2200, 3200], air: [2.6, 0.4], band: 2, q: 16, src: 'pink', high: [[STILL, 2, 0.09]], gain: 0.06, bits: [['chip', 0.022, 1.3, 2600], ['tick', 0.018, 1.2, 3000]] },
};
const matterOf = (spec) => { const k = spec ? kindOf(spec) : null; return MATTER[k] ? k : 'wood'; };
const chordIn = (x) => { const c = x?.chord || x?.spec?.chord || x?.item?.chord; return c?.length ? c : PLAIN; };
const spread = (list, least) => { const o = []; for (const f of list) if (!o.some((y) => Math.abs(y - f) < 1 || rough(f, y) > least)) o.push(f); return o; };
// the tones a beam climbs, from the thing's own up to its octave
export function rungs(chord, hz) {
  const T = ranked(chord), f = near(T[0] ?? STILL, hz), all = [...new Set([...T.slice(0, 3), STILL, TIDE, EMBER])].flatMap((t) => inBand(t, f * 1.05, f * 1.9)).sort((a, b) => a - b), o = [f]; for (const x of all) if (o.length < 5 && x / o[o.length - 1] > 1.1) o.push(x); o.push(f * 2); return o;
}
// three notes that belong to a plan, as harmonics of the root; the last is one of those that rest (the salt: so that no two of the twelve plans share a tune)
const TUNES = []; for (const a of [8, 9, 10, 12]) for (const b of [9, 10, 12, 15, 16]) for (const c of [10, 12, 16, 20]) if (a !== b && b !== c && a !== c && Math.max(rough(a * ROOT, c * ROOT), rough(b * ROOT, c * ROOT)) < 0.3 && Math.abs(Math.log2(b / a)) < 0.8 && rough(a * ROOT / 2, b * ROOT / 2) < 0.5) TUNES.push([a, b, c]);
export const motif = (plan) => TUNES[hash2(hashStr(String(plan || 'thing')), 58) % TUNES.length].map((h) => h * ROOT);
// 0 .. 1: how much of a tool it is
export function heft(gear) { const s = gear?.stats || {}, P = Array.isArray(gear?.parts) ? gear.parts : []; const x = s.band ? (s.band - 1) / 3 : s.level ? (s.level - 1) / 3 : P.length ? P.reduce((n, p) => n + (p.props?.hard || 0), 0) / P.length / 6 : 0.2; return Number.isFinite(x) ? clamp(x, 0, 1) : 0.2; }

export class Craft {
  constructor(R, S) {
    this.R = R; this.S = S; this.r = R.r; this.rigs = {}; this.beam = null; this.eye = null; this.walk = 0; this.dullAt = -9; this.dulls = 0; this.fell = null; this.hand = this.got = undefined; this.handAt = this.gotAt = -9; this.speakAt = 0; this.until = 0;
    this.wet = R.g(1, R.hallIn);                                  // (the hall belongs to the music's level; what we send there goes by the world's too)
    const me = this; this.K = Object.assign(Object.create(R), { hold(end, last, cuts) { me.until = Math.max(me.until, end); R.hold(end, last, cuts); } }); this._door();
  }
  get now() { return this.R.ctx.currentTime; }
  _door() { const R = this.R, K = this.K; K.here = K.forkBus = R.g(1, R.here); K.hall = R.g(1, this.wet); }
  shot(name, o) { const n = this.S.variants(name); return this.K.shot(name, o, n); }
  say(play, ...how) { if (this.K.free(1.1)) play(this.K, ...how); }    // (a long note, if there is room for one)
  level(v, now, tau) { to(this.wet.gain, v, now, tau); }
  // another world, or none: what was still falling here is not heard there
  setWorld() { const now = this.now, K = this.K; this.stop(); if (now < this.until) { for (const g of [K.here, K.hall]) { g.gain.setTargetAtTime(0, now, 0.09); this.R.hold(now + 1, g); } this._door(); this.until = 0; } this.speakAt = 0; }
  stop() { if (this.beam) this.cutStop({}); if (this.eye) this._shut(); }
  update(now) { this.watch(now); for (const k in this.rigs) { const g = this.rigs[k]; g.wire.set(g.on, now); } }
  watch(now) { if (this.beam && now - this.beam.at > HUSH) this.cutStop({}); if (this.eye && now - this.eye.at > HUSH) this._shut(); }

  // ---------------------------------------------------------------- the beam
  // one standing voice: two strings (a, b), the thin beam an octave up (c), a low one (d) that joins on the seam, overtones, air
  _rig(kind) {
    if (this.rigs[kind]) return this.rigs[kind]; const R = this.R, ctx = R.ctx, M = MATTER[kind], out = R.g(0), p = ctx.createStereoPanner(), end = R.g(1), lid = R.f('lowpass', M.lid[0], 0.5, out), m = R.g(0.7, lid), shake = R.g(0, m.gain), G = { M, out, p, end, lid, m, shake, on: false, quietAt: -9, all: [] };
    out.connect(p); p.connect(end); end.connect(R.g(0.17, this.wet)); G.wire = R.valve(end, R.here); R.quiver.connect(shake); const osc = (dest, wave) => { const o = ctx.createOscillator(); if (wave) o.setPeriodicWave(R.waves[wave]); o.connect(dest); o.start(); G.all.push(o); return o; };
    G.a = osc(R.g(0.62, m), M.wave); G.b = osc(R.g(0.4, m), M.wave); G.cv = R.g(0.12, m); G.c = osc(G.cv, null); G.dv = R.g(0, lid); G.d = osc(G.dv, 'hum'); G.high = M.high.map(([t, x, v]) => ({ t, x, o: osc(R.g(v, m), null) })); for (const [o, i] of [[G.a, 0], [G.b, 1]]) { G.vib ??= []; const v = R.g(0.6, o.detune); R.vib[i].connect(v); G.vib.push(v); }
    G.air = R.f('bandpass', 400, M.q); G.av = R.g(0, lid); R[M.src].connect(G.air); G.air.connect(G.av); return (this.rigs[kind] = G);
  }
  _tune(G, f, base, now, tau) { const go = (p, v) => { if (tau) return to(p, v, now, tau); p.cancelScheduledValues(now); p.setValueAtTime(v, now); p._to = v; }; go(G.a.frequency, f); go(G.b.frequency, f); go(G.c.frequency, f * (f < 420 ? 2 : 1)); go(G.d.frequency, base / 2 < 80 ? base : base / 2); go(G.air.frequency, f * G.M.band); for (const h of G.high) go(h.o.frequency, near(h.t, f * h.x)); G.f = f; }
  cutStart(d) {
    const now = this.now, kind = matterOf(d.spec), r = this.r; if (this.beam) { if (this.beam.kind === kind && this.beam.spec === (d.spec || null)) { this.beam.at = now; return; } this.cutStop({}); }
    const G = this._rig(kind); this.beam = { G, kind, spec: d.spec || null, up: rungs(chordIn(d), G.M.hz), i: -1, at: now, bit: now + r.range(0.2, 0.6), born: now, own: r.range(0.9, 1.12), sweet: 0 }; G.on = true; G.wire.set(true, now);
    this.shot('tap', { gain: 0.05, rate: r.range(1.05, 1.3), lp: 1300, pan: this.S._pan(d) * 0.4 });
  }
  cut(d) {
    if (!this.beam || (d.spec && this.beam.spec !== d.spec)) this.cutStart(d); const B = this.beam, G = B.G, M = G.M, now = this.now, k = clamp(+d.k || 0, 0, 1), on = d.on ? 1 : 0, n = B.up.length, i = Math.min(n - 1, Math.floor(k * n)); B.at = now;
    if (i !== B.i) { const f = B.up[i], fresh = B.i < 0 && now - G.quietAt > 0.6; this._tune(G, f, B.up[0], now, fresh ? 0 : 0.075); B.i = i; }
    const e = even(G.f), lit = on ? 0.05 : 0.09; to(G.out.gain, M.gain * e * (on ? 1.1 + 0.2 * k : 1), now, now - B.born < 0.15 ? 0.045 : lit); to(G.lid.frequency, M.lid[on] * B.own * (0.85 + 0.4 * k), now, 0.09); to(G.b.detune, on ? 4 : 43, now, lit); to(G.a.detune, on ? 0 : -9, now, lit); to(G.m.gain, on ? 0.86 : 0.6, now, lit); to(G.shake.gain, on ? 0.05 : 0.55, now, lit);
    to(G.dv.gain, on ? 0.32 : 0, now, on ? 0.12 : 0.07); to(G.cv.gain, on ? 0.2 : 0.3, now, lit); to(G.av.gain, M.air[on], now, lit); to(G.p.pan, this.S._pan(d) * 0.45, now, 0.1);
    if (now > B.bit) { const r = this.r, [name, g, rate, lp] = r.pick(M.bits); B.bit = now + r.range(0.35, 1.1) * (on ? 1 : 0.7); this.shot(name, { gain: g * r.range(0.6, 1.1), rate: rate * r.range(0.88, 1.14), lp, pan: clamp(this.S._pan(d) * 0.45 + r.range(-0.3, 0.3), -1, 1), weight: 0.6 }); }
  }
  // done: it lets go into what falls. Not done: it sinks a little, and is gone
  cutStop(d) { const B = this.beam; if (!B) return; this.beam = null; const G = B.G, now = this.now; G.on = false; G.quietAt = now; to(G.out.gain, 0, now, d.done ? 0.13 : 0.055); if (!d.done) for (const o of [G.a, G.b]) to(o.detune, -90, now, 0.09); }
  // a line is through: a knock when it was rough, one clear tone when it was clean, two when it was perfect. When all of it was perfect the last one opens into a chord, in the breath before it falls apart (craft/view.js BREATH)
  grade(d) { const now = this.now, pan = this.S._pan(d) * 0.4; this.shot('tap', { gain: 0.09, rate: d.grade ? 1.25 : 0.8, lp: d.grade ? 2600 : 900, pan }); for (let i = 0; i < d.grade; i++) petal(this.K, near(GLASS, 700) * (i ? 1.5 : 1), { when: now + 0.02 + i * 0.09, a: 0.01, r: 0.7, gain: 0.03, pan, bright: 2600, hall: 0.8, wave: 'hum', two: false, dest: this.K.here }); if (d.fine) for (let i = 0; i < 3; i++) petal(this.K, near(GLASS, 350) * [1, 1.25, 3][i], { when: now + 0.14 + i * 0.05, a: 0.02, r: 1.6, gain: 0.034, pan: pan * (i - 1), bright: 3200, hall: 1, wave: 'hum', two: false, dest: this.K.here }); }
  // not with this: a dull knock, and something glassy that finds no hold and skids off. Held on, it says so more quietly
  glance(d) {
    const now = this.now, r = this.r, K = this.K; if (this.beam) { this.beam.at = now; to(this.beam.G.out.gain, this.beam.G.M.gain * 0.12, now, 0.03); } if (now - this.dullAt < 0.15) return; this.dulls = now - this.dullAt < 0.9 ? this.dulls + 1 : 0; this.dullAt = now;
    const g = this.dulls ? Math.max(0.5, 0.85 - 0.08 * this.dulls) * r.range(0.8, 1.05) : 1, pan = this.S._pan(d) * 0.45, side = r.chance(0.5) ? 1 : -1, t = now + 0.006, T = r.range(0.13, 0.2), f = near(r.pick([GLASS, HAZE, TIDE]), 1250) * r.range(0.97, 1.03); this.shot('knock', { gain: 0.21 * g, rate: r.range(0.78, 0.94), lp: 640, pan });
    if (!K.free(0.75)) return; const o = K.ctx.createOscillator(), q = K.f('bandpass', f * 1.8, 5), e = K.g(0), v = K.g(0.5, e), a = K.g(3, e), p = K.ctx.createStereoPanner(); K.pink.connect(q); q.connect(a); o.connect(v); e.connect(p); p.connect(K.here); p.connect(K.g(0.25, K.hall)); p.pan.value = clamp(pan + side * 0.25, -1, 1);
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.72, t + T); q.frequency.setValueAtTime(f * 1.9, t); q.frequency.exponentialRampToValueAtTime(f * 1.1, t + T); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.055 * g, t + 0.014); e.gain.setTargetAtTime(0, t + 0.02, T * 0.32); e.gain.setValueAtTime(0, t + T * 2.6); o.start(t); o.stop(t + T * 2.6 + 0.02); K.hold(t + T * 2.6, p, [[K.pink, q]]);
  }

  // ---------------------------------------------------------------- it is down, or apart
  felled(d) {
    const now = this.now + (d.fine ? 0.16 : 0), kind = matterOf(d.spec || d.item), size = clamp(+(d.size ?? d.spec?.size) || (kind === 'heart' ? 45 : kind === 'wood' ? 10 : 1.2), 0.2, 90), pan = this.S._pan(d) * 0.55, T = ranked(chordIn(d)); this.fell = d.item ? { item: d.item, until: now + 8 } : null; if (this.beam) this.cutStop({ done: true });
    if (kind === 'wood' || kind === 'heart') this._tree(d, now, size, pan, T); else if (kind === 'stone') this._stone(now, size, pan, T); else if (kind === 'metal') this._metal(now, size, pan, T); else this._crystal(now, size, pan, T);
  }
  // fibres letting go, one long lean, air through the crown, and a soft weight; and then what it was comes apart in light
  _tree(d, now, size, pan, T) {
    const K = this.K, r = this.r, S = d.secs > 0 ? clamp(+d.secs, 0.4, 9) : fallSecs(size), q = smooth(4, 40, size), at = now + S, n = 2 + Math.round(q * 2), slow = lerp(1.2, 0.55, q); this.shot('stem', { gain: 0.13, rate: 0.6 * slow, lp: 1500, pan }); this.shot('knock', { gain: 0.1, rate: 0.8 * slow, lp: 600, pan });
    for (let i = 0; i < n; i++) this.shot('creak', { gain: lerp(0.15, 0.24, q) * r.range(0.8, 1.1), rate: slow * r.range(0.85, 1.15), lp: 950, pan: pan + r.range(-0.12, 0.12), when: now + 0.08 + S * 0.72 * Math.pow(i / n, 0.8) });
    if (K.free(1)) { const f = K.f('bandpass', 150, 0.8), e = K.g(0), p = K.ctx.createStereoPanner(), g = lerp(0.16, 0.3, q); p.pan.value = clamp(pan, -1, 1); K.pink.connect(f); f.connect(e); e.connect(p); p.connect(K.here); p.connect(K.g(0.2, K.hall)); f.frequency.setValueAtTime(150, now); f.frequency.exponentialRampToValueAtTime(lerp(620, 380, q), at); f.frequency.exponentialRampToValueAtTime(170, at + 1.2); e.gain.setValueAtTime(0, now + 0.01); e.gain.linearRampToValueAtTime(g * 0.16, now + S * 0.45); e.gain.linearRampToValueAtTime(g, at - 0.05); e.gain.setTargetAtTime(0, at, 0.24); e.gain.setValueAtTime(0, at + 2); K.hold(at + 2, p, [[K.pink, f]]); }
    this.shot('thunk', { gain: lerp(0.2, 0.33, q), rate: lerp(1.15, 0.6, q), lp: lerp(420, 260, q), pan, when: at }); this.shot('earth', { gain: lerp(0.08, 0.16, q), rate: lerp(1.15, 0.75, q), lp: 850, pan, when: at - 0.02 }); const m = 3 + Math.round(q * 4); for (let i = 0; i < m; i++) this.shot('unfold', { gain: 0.085 * r.range(0.5, 1), rate: r.range(0.65, 1), lp: 1900, pan: clamp(pan + r.range(-0.55, 0.55), -1, 1), when: at - 0.3 + 1.1 * Math.pow((i + r.next()) / m, 1.4), weight: 0.7 });
    spread([near(T[0] ?? STILL, lerp(220, 140, q)), near(T[1] ?? TIDE, 330), near(T[0] ?? STILL, 440)], 0.5).forEach((x, i) => petal(K, x, { when: at + 0.3 + i * r.range(0.13, 0.2), a: 0.16, r: 1.5 + q, gain: 0.03, pan: clamp(pan + (i - 1) * 0.4, -1, 1), bright: 1200, hall: 1.1, dest: K.here }));
  }
  _stone(now, size, pan, T) {
    const r = this.r, q = smooth(0.4, 5, size), slow = lerp(1.1, 0.62, q); this.shot('knock', { gain: 0.26, rate: 0.8 * slow, lp: 800, pan }); for (const t of [0, r.range(0.05, 0.1)]) this.shot('chip', { gain: 0.15, rate: slow * r.range(0.7, 0.95), lp: 2100, pan, when: now + t });
    if (q > 0.12) this.shot('grind', { gain: 0.09 + 0.14 * q, rate: lerp(1.5, 0.95, q), lp: 620, secs: 0.6 + 0.7 * q, pan, when: now + 0.06 }); const n = 3 + Math.round(3 * q); let t = now + 0.2; for (let i = 0; i < n; i++) { this.shot('step-rock', { gain: (0.15 + 0.1 * q) / (1 + i * 0.35), rate: slow * r.range(0.6, 0.85), lp: 1100, pan: clamp(pan + r.range(-0.35, 0.35), -1, 1), when: t }); t += r.range(0.09, 0.17) * (1 + i * 0.35); }
    this.shot('land', { gain: 0.11 + 0.12 * q, rate: 1.05 * slow, lp: 460, pan, when: now + 0.24 + 0.3 * q }); this.say(hum, near(T[0] ?? STILL, lerp(165, 98, q)), { when: now + 0.02, a: 0.07, h: 0.08, r: 1.3 + q, gain: 0.055, pan, hall: 0.5, dest: this.K.here });
  }
  _metal(now, size, pan, T) {
    const K = this.K, r = this.r, f = near(T[0] ?? STILL, size > 1.8 ? 196 : 262), o = { dest: K.here, bright: 3000, wave: 'hum' }; this.shot('stud', { gain: 0.14, rate: r.range(0.72, 0.85), lp: 2000, pan }); this.shot('step-rock', { gain: 0.08, rate: 0.7, lp: 1200, pan, when: now + 0.12 });
    [[f / 2, 0.055, 1.5], [f, 0.06, 2.1], [near(GLASS, f * 2.76), 0.028, 1.2], [near(HAZE, f * 5.2), 0.012, 0.6]].forEach(([x, g, len], i) => petal(K, x, { ...o, when: now + 0.012, a: 0.016 + 0.004 * i, r: len, gain: g, pan: clamp(pan + (i - 1.5) * 0.22, -1, 1), hall: 0.9 })); const t = now + r.range(0.42, 0.6); this.shot('settle', { gain: 0.06, rate: r.range(0.8, 1), lp: 1800, pan: pan + 0.15, when: t }); petal(K, near(GLASS, f * 1.4), { ...o, when: t, a: 0.02, r: 1, gain: 0.02, pan: clamp(pan + 0.3, -1, 1), hall: 1 });
  }
  // everything it held, at once; and then one after the other, each its own way, and later and later
  _crystal(now, size, pan, T) {
    const K = this.K, r = this.r, base = size > 2 ? 330 : 440, C = spread([near(T[0] ?? GLASS, base), near(T[1] ?? TIDE, base * 1.4), near(T[2] ?? STILL, base * 1.8), near(T[0] ?? GLASS, base * 2), near(TIDE, base * 2.5)], 0.45), n = C.length; this.shot('chip', { gain: 0.12, rate: 0.95, lp: 2700, pan }); this.shot('chip', { gain: 0.05, rate: 1.25, lp: 3000, pan: pan + 0.2, when: now + 0.09 });
    C.forEach((f, i) => petal(K, f, { when: now + 0.015 + i * 0.006, a: 0.03, r: 0.55, gain: 0.075 / Math.sqrt(1 + i * 0.4), pan: clamp(pan + (i / n - 0.4) * 0.4, -1, 1), bright: 2600, hall: 0.8, wave: 'hum', dest: K.here })); const left = C.slice().sort(() => r.next() - 0.5); let t = now + 0.34;
    for (let i = 0; i < n + 2; i++) { const f = left[i % n] * (left[i % n] < 700 ? 2 : 1); petal(K, f, { when: t, a: 0.02, r: r.range(0.4, 0.9), gain: 0.06 / (1 + i * 0.28), pan: clamp(pan + (i % 2 ? 1 : -1) * r.range(0.2, 0.8), -1, 1), bright: 2600, hall: 1.3, wave: 'hum', two: false, dest: K.here }); if (i % 3 === 1) this.shot('tick', { gain: 0.03, rate: r.range(1, 1.3), lp: 3000, pan, when: t }); t += r.range(0.07, 0.13) * (1 + i * 0.4); }
  }

  // ---------------------------------------------------------------- by hand
  // what comes into the satchel is told by `gather`, a moment after `picked` and some seconds after `felled`. Picked: it has been
  // said. Felled: the pieces arrive, soft, no stem snaps. -> true: nothing more to say
  took(d) { const now = this.now, x = d.item || null, F = this.fell; if (now - this.handAt < 0.7 && this.hand === x) { this.hand = undefined; return true; } if (F && now < F.until && F.item === x) { this.fell = null; this._arrive(x, now); return true; } this.gotAt = now; this.got = x; return false; }
  // one piece after the other drops into the bag, each a little higher than the last
  chunk(d) { const r = this.r, k = d.kind, up = 1 + 0.035 * Math.min(12, d.n || 0); if (k === 'stone' || k === 'metal') this.shot('step-rock', { gain: 0.05, rate: 0.95 * up * r.range(0.94, 1.06), lp: 1700, pan: r.range(-0.15, 0.15) }); else if (k === 'crystal') this.shot('chip', { gain: 0.03, rate: 1.05 * up * r.range(0.95, 1.05), lp: 2800, pan: r.range(-0.15, 0.15) }); else this.shot('tap', { gain: 0.085, rate: 0.72 * up * r.range(0.94, 1.06), lp: 1100, pan: r.range(-0.15, 0.15) }); }
  _arrive(x, now) { const r = this.r, K = this.K, T = ranked(chordIn(x)); this.shot('cloth', { gain: 0.07, rate: r.range(0.8, 0.95), lp: 2400, when: now + 0.02 }); for (const [i, t] of [0.03, r.range(0.12, 0.17), r.range(0.26, 0.36)].entries()) this.shot('tap', { gain: 0.06 / (1 + i * 0.3), rate: r.range(0.75, 1.05), lp: 900, pan: r.range(-0.2, 0.2), when: now + t }); [near(T[0] ?? STILL, 294), near(T[1] ?? TIDE, 420)].forEach((f, i) => petal(K, f, { when: now + 0.08 + i * r.range(0.11, 0.15), a: 0.04, r: 0.8, gain: 0.02, pan: (i - 0.5) * 0.3, bright: 1200, hall: 0.6, dest: K.here })); }
  picked(d) {
    const now = this.now, r = this.r, x = d.item || d.spec || d, k = x.role ? kindOf(x) : x.kind, pan = this.S._pan(d) * 0.35 + r.range(-0.08, 0.08), T = ranked(chordIn(d)); if (now - this.gotAt < 0.05 && this.got === (d.item || null)) return; this.handAt = now; this.hand = d.item || null; const s = (n, gain, rate, lp, t = 0) => this.shot(n, { gain: gain * 1.5, rate: rate * r.range(0.88, 1.14), lp, pan, when: now + t }); let hz = 440, g = 0.022, dry = false;
    if (k === 'fungus') { s('unfold', 0.12, 0.7, 1300); s('tap', 0.07, 0.75, 700, 0.05); hz = 262; } else if (k === 'kelp' || k === 'fish' || k === 'water') { s('plop', 0.1, 1.05, 1500); s('drip', 0.04, 0.95, 2200, r.range(0.16, 0.26)); hz = 294; } else if (k === 'stone' || k === 'metal') { s('step-rock', 0.1, 0.85, 1500); s('tap', 0.06, 0.8, 900, 0.09); hz = 196; dry = k === 'stone'; }
    else if (k === 'crystal') { s('chip', 0.075, 1.1, 2600); hz = 660; } else if (k === 'wood' || k === 'heart') { s('stem', 0.12, 0.72, 1700); s('tap', 0.06, 0.7, 800, 0.07); hz = 220; } else if (k === 'fibre') { s('stem', 0.12, 0.88, 2400); s('unfold', 0.07, 1, 2000, 0.06); hz = 330; } else { s('stem', 0.095, 1.12, 2800); s('unfold', 0.05, 1.15, 2400, 0.05); hz = 550; }
    s('cloth', 0.035, 1.05, 2600, 0.26); this.walk += r.int(1, 2); petal(this.K, near(T[this.walk % Math.max(1, T.length)] ?? STILL, hz * r.pick([1, 1, 1.4])), { when: now + 0.09, a: 0.035, r: 0.55, gain: dry ? g * 0.7 : g, pan, bright: 1300, hall: 0.6, dest: this.K.here });
  }

  // ---------------------------------------------------------------- the scanner
  // a wave: it starts at your feet and goes off to both sides, thinner as it goes. And then here and there something says: here
  scanOut(d) {
    const K = this.K, R = this.R, r = this.r, now = this.now, t = now + 0.02, far = clamp((+d.far || 45) / 45, 0.7, 3), L = 1.25 + 0.3 * far, C = ranked(this.S.score.place?.chord || PLAIN), f0 = near(C[0] ?? STILL, 165); if (now < (this.wavedAt || 0)) return; this.wavedAt = now + 0.4;
    this.say(bend, f0, f0 * 1.5, { when: t, a: 0.09, h: 0.08, r: 1.1, at: 0.04, over: 0.22, gain: 0.06, bright: 800, wave: 'hum', hall: 0.7, dest: K.here }); for (const side of R.low || !K.free(0.9) ? [0] : [-1, 1]) { const q = K.f('bandpass', 260, 1.6), e = K.g(0), p = K.ctx.createStereoPanner(); K.pink.connect(q); q.connect(e); e.connect(p); p.connect(K.here); p.connect(K.g(0.5, K.hall)); q.frequency.setValueAtTime(240, t); q.frequency.exponentialRampToValueAtTime(1500 + side * 160, t + L); p.pan.setValueAtTime(side * 0.05, t); p.pan.linearRampToValueAtTime(side * 0.95, t + L * 0.8); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.5, t + 0.13); e.gain.setTargetAtTime(0, t + 0.16, L * 0.24); e.gain.setValueAtTime(0, t + L * 1.5); K.hold(t + L * 1.5, p, [[K.pink, q]]); }
    const n = clamp(d.n ?? r.int(3, 4), 0, 6); let at = t + 0.5 + r.range(0, 0.15); for (let i = 0; i < n; i++) { const tone = C[(i + this.walk) % Math.max(1, C.length)] ?? TIDE, x = near(i % 3 === 2 ? TIDE : tone, r.pick([660, 880, 1100])); petal(K, x, { when: at, a: 0.05, r: r.range(0.5, 0.9), gain: 0.024 / (1 + i * 0.3), pan: (i % 2 ? 1 : -1) * r.range(0.35, 0.95), bright: 1700, hall: 1.8, wave: 'hum', two: false, dest: K.here }); at += r.range(0.16, 0.42) * far ** 0.5; } this.walk++;
  }
  // a creature held in the eye of it: at first only breath with a pitch in it; the more it is known, the more of a body the pitch has
  _scan() { if (this.rigs.scan) return this.rigs.scan; const R = this.R, ctx = R.ctx, out = R.g(0), p = ctx.createStereoPanner(), end = R.g(1), lid = R.f('lowpass', 1500, 0.4, out), G = { out, p, end, on: false }; out.connect(p); p.connect(end); end.connect(R.g(0.6, this.wet)); G.wire = R.valve(end, R.here); G.q = R.f('bandpass', 330, 14); G.av = R.g(3, lid); R.pink.connect(G.q); G.q.connect(G.av); G.v = [0, 0, 0].map(() => R.g(0, lid)); G.o = G.v.map((v, i) => { const o = ctx.createOscillator(); o.setPeriodicWave(R.waves.hum); o.connect(v); o.start(); return o; }); G.pulse = R.g(0.2, lid.detune); R.sway[1].connect(G.pulse); return (this.rigs.scan = G); }
  scanHold(d) {
    const now = this.now, k = clamp(+d.k || 0, 0, 1), G = this._scan(); if (!this.eye || this.eye.being !== (d.being || null)) { const T = ranked(chordIn(d.being)), f = near(T[0] ?? STILL, 294); let g = near(T[1] ?? TIDE, f * 1.4); if (rough(f, g) > 0.5) g *= 2; const fresh = !this.eye && now - (G.quietAt ?? -9) > 0.7; this.eye = { being: d.being || null, at: now, e: even(f) }; [[G.o[0], f], [G.o[1], g], [G.o[2], f * 2]].forEach(([o, x]) => { if (fresh) { o.frequency.cancelScheduledValues(now); o.frequency.setValueAtTime(x, now); o.frequency._to = x; } else to(o.frequency, x, now, 0.05); }); to(G.q.frequency, f, now, 0.02); G.on = true; G.wire.set(true, now); }
    const E = this.eye; E.at = now; to(G.out.gain, 0.026 * E.e * (0.5 + 0.7 * k), now, 0.12); to(G.av.gain, lerp(5, 1.4, k), now, 0.15); to(G.q.Q, lerp(7, 26, k), now, 0.15); to(G.v[0].gain, 0.9 * smooth(0.08, 0.7, k), now, 0.12); to(G.v[1].gain, 0.45 * smooth(0.42, 0.85, k), now, 0.12); to(G.v[2].gain, 0.22 * smooth(0.7, 1, k), now, 0.12); to(G.p.pan, this.S._pan({ pos: d.being?.pos || d.pos }) * 0.5, now, 0.1);
  }
  _shut(tau = 0.09) { const G = this.rigs.scan, now = this.now; this.eye = null; if (!G) return; G.on = false; G.quietAt = now; to(G.out.gain, 0, now, tau); }
  scanned(d) {
    const K = this.K, now = this.now, t = now + 0.03, T = ranked(chordIn(d.spec || d.being)), f = near(T[0] ?? STILL, 294), pan = this.S._pan({ pos: d.being?.pos || d.pos }) * 0.4, C = spread([f, near(T[1] ?? TIDE, f * 1.45), near(T[0] ?? STILL, f * 2), near(T[2] ?? TIDE, f * 2.8)], 0.45); if (this.eye) this._shut(0.2);
    this.S.dim(0.75, 0.4, 1.2, 2); this.shot('stud', { gain: 0.1, rate: 1.5, lp: 3000, pan, when: now }); this.shot('tick', { gain: 0.08, rate: 1.2, lp: 3400, pan, when: now + 0.07 });      // it is caught, as in a camera, and then its tones run up
    this.say(hum, f / 2, { when: t, a: 0.06, h: 0.3, r: 2.6, gain: 0.07, hall: 0.4, pan: pan * 0.5, dest: K.here }); this.say(felt, f, { when: t, gain: 0.11, pan, hall: 0.9, dest: K.here }); this.say(felt, f * 2, { when: t + 0.1 * C.length, gain: 0.07, pan, hall: 1, dest: K.here }); C.forEach((x, i) => petal(K, x, { when: t + 0.05 + i * 0.1, a: 0.03, r: 1.9, gain: 0.05 / (1 + i * 0.2), pan: clamp(pan + (i % 2 ? 0.35 : -0.25) * i * 0.6, -1, 1), bright: 1500, hall: 1.1, dest: K.here })); this.speakAt = now + 1.25;
  }

  // ---------------------------------------------------------------- it comes to mind
  // hardly there: a breath in, three small notes, and the last of them stays a while
  idea(d) {
    const K = this.K, now = this.now, r = this.r, t = Math.max(now + 0.12, this.speakAt), f = motif(d.plan?.id || d.plan); if (t > now + 4) return; this.speakAt = t + 1.5; const gap = r.range(0.17, 0.21), side = r.chance(0.5) ? 1 : -1; if (t < now + 0.3) this.S.dim(0.85, 0.55, 1.8, 5);
    this.say(breath, f[2], { when: t - 0.1, a: 0.06, h: 0.02, r: 0.4, gain: 0.012, q: 14, back: true, hall: 0.8, dest: K.here }); this.say(felt, f[0] / 2, { when: t + 0.25, gain: 0.02, hall: 1.2, bright: 1400, dest: K.here });
    f.forEach((x, i) => petal(K, x, { when: t + 0.25 + gap * i * (i === 2 ? 1.18 : 1), a: 0.03 + 0.015 * i, r: i === 2 ? 1.9 : 0.8, gain: [0.02, 0.018, 0.025][i], pan: side * (i - 1) * 0.28, bright: 2100, hall: 1.3, wave: 'hum', dest: K.here })); this.say(glass, f[2] * 2, { when: t + 0.8, a: 0.5, h: 0.1, r: 1.7, gain: 0.005, pan: -side * 0.4, hall: 1.8, dest: K.here });
  }
  // a goal is done: two soft notes, a fifth apart, after whatever is sounding
  goal() { const K = this.K, t = Math.max(this.now + 0.1, Math.min(this.speakAt, this.now + 2.2)); this.speakAt = t + 1; [1, 1.5].forEach((k, i) => { this.say(felt, 294 * k, { when: t + i * 0.16, gain: 0.05, hall: 0.9, dest: K.here }); petal(K, 588 * k, { when: t + i * 0.16, a: 0.03, r: 1.2, gain: 0.014, pan: i ? 0.2 : -0.2, bright: 1800, hall: 1.1, dest: K.here }); }); }
  // matter closing into a thing: everything is drawn in from both sides, bends to where it belongs, and holds
  built(d) {
    const K = this.K, now = this.now, r = this.r, w = heft(d.gear), f = motif(d.gear?.id).map((x) => x / 2), close = 0.62 + 0.2 * w, t = now + close; this.speakAt = Math.max(this.speakAt, t + 1.8); this.S.dim(0.7, 0.6, 2 + w, 4);
    for (const s of [-1, 1]) this.say(breath, s < 0 ? f[0] : f[2], { when: now + 0.01, a: 0.05, h: 0.02, r: close - 0.07, gain: 0.04 + 0.018 * w, q: 6, pan: s * 0.8, hall: 0.4, back: true, dest: K.here }); for (let i = 0; i < 3; i++) this.shot(['settle', 'tick', 'chip'][i], { gain: 0.035, rate: r.range(0.8, 1.1), lp: 1900, pan: [-0.6, 0.5, -0.2][i], when: now + close * (0.3 + 0.22 * i) });
    f.forEach((x, i) => this.say(bend, x * (i % 2 ? 0.9439 : 1.0595), x, { when: now + 0.04 + i * 0.05, a: close * 0.9, h: 0.5 + 0.5 * w, r: 2 + 1.6 * w, at: close * 0.45, over: close * 0.13, gain: 0.027 + 0.008 * w, bright: 1400, wave: w > 0.5 ? 'warm' : 'soft', pan: (i - 1) * 0.35, hall: 0.8, dest: K.here }));
    this.shot('stud', { gain: 0.13 + 0.05 * w, rate: lerp(1.08, 0.72, w), lp: 2200, when: t - 0.02 }); this.shot('thunk', { gain: 0.09 + 0.07 * w, rate: lerp(1.4, 0.75, w), lp: 520, when: t }); this.say(felt, f[0], { when: t, gain: 0.075, hall: 0.8, dest: K.here }); if (w > 0.3) this.say(felt, f[0] / 2, { when: t + 0.005, gain: 0.04 + 0.04 * w, hall: 0.4, dest: K.here });
    this.say(hum, ROOT * 2, { when: t - 0.05, a: 0.12, h: 0.4 + 0.5 * w, r: 1.8 + 2.4 * w, gain: 0.035 + 0.045 * w, hall: 0.3, dest: K.here }); if (w > 0.6) this.say(hum, ROOT * 3, { when: t, a: 0.2, h: 0.5, r: 3.2, gain: 0.03 * w, hall: 0.3, dest: K.here });
  }
}
