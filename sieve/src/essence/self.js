// Who you are, and what becomes of things in your hands. Pure rules over plain data: the
// ledger (ledger.js) is a list of events, and self is what you get by replaying it.
//
// A thing (item): { uid, kind: 'flower'|'fungus'|'crystal'|'shrub'|'kelp'|'water'|'fish'|'note'|'answer'|'graft'|'brew',
//   seed, chord[8], depth, tone, species, veil, from: { n, sun }, hour, sky, clean 0..1, name, colors? , count }
//   a brew also has: keep 0..1 (how much of it is notes: what it leaves alone in you), mix (what went in, in order: see mixKey)
//
// What goes into a mix, and what it does there (steps, brew):
//   what grows   gives its colour. The first in is the ground, the rest are worked into it, and now and then two make a third
//   a crystal    half of everything goes over to the strongest. If two are nearly even, its own colour decides which that is
//   a fish       turns all of it over (FLIP), then leaves a trace of itself
//   a note       is added on top. Nothing else moves, and whoever drinks it keeps what they were
//   alone, or first: a crystal is its own colour, made strong; a fish is its own colour, turned over. Water, if there is any, is
//   the ground instead, and they work on that
import { N, TOUCHED, GIVEN, STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK, NAME, TINT } from './tones.js';
import { shift } from '../core/color.js';
import { lerp } from '../core/math.js';
import { cross, pure, ranked, kinship, normalize } from './essence.js';
import { hash2, hash3, hashStr } from '../core/hash.js';

// the hour and the weather get into whatever is picked in them
export const HOUR = { dawn: [EMBER, 0.08], day: [STILL, 0], dusk: [HAZE, 0.1], night: [HAZE, 0.05] };
export const SKY = { clear: null, cloud: null, rain: [TIDE, 0.14], snow: [GLASS, 0.14], storm: [SPARK, 0.18], fog: [HAZE, 0.14], ash: [EMBER, 0.12], dust: [GALE, 0.14], spores: [LOAM, 0.12], aurora: [GLASS, 0.1] };

const FIRST = [0.8, 0.6, 0.5, 0.45];                           // how far a ring moves you: the first ones most
const SPARK_IN = 0.75;                                         // how much of what you and a brew make together comes of it
const HELD = TOUCHED + 0.015, KEPT = 3;                        // a ring with a note in it leaves you at least this much of so many natures
export const DOSE = 180;                                       // how long a flask lasts, in seconds
export class Self {
  constructor() { this.seed = 0x51e7e; this.chord = pure(STILL); this.rings = []; this.fork = { seed: 7, chord: pure(STILL), depth: 0, name: '' }; this.heart = { seed: 11, chord: pure(STILL), depth: 0, name: '' }; this.veils = new Array(N).fill(0); this.buttons = []; this.dose = null; }
  get depth() { return this.rings.reduce((m, r) => Math.max(m, r.depth), 0); }
  get essence() { return { seed: this.seed, chord: this.chord }; }
  amount(t) { return this.chord[t]; }
  // what counts, everywhere: what you are, what the flask lends you, and what the buttons on your coat never let go
  have(t) { const D = this.dose, v = D ? Math.min(1, this.chord[t] + D.chord[t] * D.size) : this.chord[t]; return v < TOUCHED && this.buttons.length && this.buttons.includes(t) ? TOUCHED : v; }
  // 0 none, 1 a little (its veil, its lesser gift), 2 a lot (its greater gift)
  level(t) { const v = this.have(t); return v >= GIVEN ? 2 : v >= TOUCHED ? 1 : 0; }
  sees(veil) { return veil < 0 || this.have(veil) >= TOUCHED; }
  // how deep a thing from behind this veil is: one more than the ring that opened it
  veilDepth(veil) { return veil < 0 ? 0 : this.veils[veil] || (this.dose && this.sees(veil) ? this.dose.depth || 0 : 0); }

  _settle(depth) { for (let t = 0; t < N; t++) { if (this.chord[t] >= TOUCHED || this.buttons.includes(t)) { if (!this.veils[t] && t !== STILL) this.veils[t] = depth; } else this.veils[t] = 0; } }
  drink(brew) {                                                // a ring: a brew crossed into you, for good
    const before = this.chord.slice(), k = brew.keep || 0, e = cross(this, brew, FIRST[Math.min(this.rings.length, FIRST.length - 1)] * (1 - 0.35 * k), SPARK_IN * (1 - k), lerp(1.5, 1.1, k)); if (k) keepOf(before, e.chord);
    this.rings.push({ name: brew.name || '', seed: brew.seed, chord: brew.chord.slice(), depth: Math.max(1, brew.depth || 1), before, was: this.seed, veilsWere: this.veils.slice() });
    this.seed = e.seed; this.chord = e.chord; this._settle(Math.max(1, brew.depth || 1));
    return this.change(before);
  }
  // the flask: on top of what you are, for a while. The purer the mix, the more of it takes
  sip(brew) { const top = Math.max(...brew.chord); this.dose = { chord: brew.chord.slice(), left: DOSE, size: 0.45 + 0.17 * top ** 4, depth: Math.max(1, brew.depth || 1) }; return this.dose; }
  tickDose(dt) { const D = this.dose; if (!D) return false; D.left -= dt; if (D.left > 0) return false; this.dose = null; return true; }
  letGo() {                                                    // the outermost ring, poured out. Nothing comes back for it.
    const r = this.rings.pop(); if (!r) return null; const before = this.chord.slice();
    this.seed = r.was; this.chord = r.before.slice(); this.veils = r.veilsWere.slice(); return { ring: r, ...this.change(before) };
  }
  change(before) {                                             // which veils and gifts came and went
    const lv = (v) => (v >= GIVEN ? 2 : v >= TOUCHED ? 1 : 0), came = [], went = [], own = (v, t) => lv(this.buttons.includes(t) ? Math.max(v, TOUCHED) : v);
    for (let t = 0; t < N; t++) { const a = own(before[t], t), b = own(this.chord[t], t); if (b > a) came.push({ tone: t, level: b, from: a }); if (b < a) went.push({ tone: t, level: b, from: a }); }
    return { came, went, before, after: this.chord.slice() };
  }
  // your own signature on this ring: decides the Answer each world grows for you
  signature(worldSeed) { return hash3(this.seed, worldSeed, this.rings.length); }
}

// what you get when you gather `spec` (from ecology.js, or anything with seed/chord/tone/veil) on world w
export function gather(self, spec, w, { hour = 'day', sky = 'clear', clean = 1, kind = null, n = 0 } = {}) {
  let e = cross({ seed: spec.seed, chord: spec.chord }, self.essence, 0.2 + 0.14 * (1 - clean), 0.8, 1.12);
  e = { seed: e.seed, chord: cross(e, self.fork, 0.14, 0.6, 1.1).chord };
  for (const m of [HOUR[hour], SKY[sky]]) if (m && m[1]) { const c = e.chord.slice(); c[m[0]] += m[1]; e = { seed: hash2(e.seed, m[0] + 3), chord: normalize(c) }; }
  const depth = spec.answer ? self.depth + 1 : 1 + Math.max(self.veilDepth(spec.veil ?? -1), spec.depth || 0);
  return { uid: hash3(e.seed, spec.id || spec.seed, n), kind: kind || spec.role || 'flower', seed: e.seed, chord: e.chord, depth, tone: ranked(e.chord)[0], species: spec.id || spec.seed, veil: spec.veil ?? -1, from: { n: w.n, sun: w.sun }, hour, sky, clean, name: '', colors: spec.colors, count: 1 };
}

// what each nature turns into when a fish has been in the glass: Still and Spark, Tide and Ember, Haze and Glass, Gale and Loam
export const FLIP = [SPARK, EMBER, TIDE, GLASS, LOAM, HAZE, GALE, STILL];
const strongest = (c, by) => { let k = 0, m = -1; for (let t = 0; t < N; t++) { const v = c[t] ? c[t] + 0.12 * by[t] : 0; if (v > m) { m = v; k = t; } } return k; };
const harden = (c, by) => { const k = strongest(c, by); return c.map((v, t) => v * 0.5 + (t === k ? 0.5 : 0)); };
const turned = (c, by) => { const o = new Array(N); for (let t = 0; t < N; t++) o[FLIP[t]] = c[t]; return by ? normalize(o.map((v, t) => v + 0.16 * by[t])) : o; };
const works = { crystal: harden, fish: turned, note: (c, by) => normalize(c.map((v, t) => v + 0.5 * by[t])) };
function into(e, it, first) {                                  // one more thing in the glass. e: null when it is empty
  if (!e) return { seed: hash2(0xc0ffee, it.seed), chord: it.kind === 'crystal' ? harden(it.chord, it.chord) : it.kind === 'fish' ? turned(it.chord) : it.chord.slice() };
  const x = cross(e, it, first ? 0.7 : 0.36, 0.7, 1.15), f = works[it.kind]; return f ? { seed: x.seed, chord: f(e.chord, it.chord) } : x;
}
// the mix after each thing that goes in
export function steps(items, water = null) { let e = water; return items.map((it, i) => (e = into(e, it, i === 0)).chord); }
// up to three things steeped in water, in order. An empty cup is black coffee: it changes nothing.
export function brew(items, water = null) {
  let e = water ? { seed: water.seed, chord: water.chord } : null; items.forEach((it, i) => { e = into(e, it, i === 0); }); if (!e) e = { seed: 0xc0ffee, chord: pure(STILL) };
  return { uid: hash2(e.seed, items.length), kind: 'brew', seed: e.seed, chord: e.chord, depth: items.reduce((m, i) => Math.max(m, i.depth), water?.depth || 0), tone: ranked(e.chord)[0], parts: items.map((i) => i.uid), names: items.map((i) => i.name), name: '', count: 1, keep: items.length ? items.filter((i) => i.kind === 'note').length / items.length : 0, mix: `${water ? water.species || water.seed : 0}:${items.map((i) => `${i.kind}.${i.species || i.seed}`).join('>')}` };
}
// the same for the same things in the same order, whoever gathered them and when
export const mixKey = (b) => b.mix || `s${b.seed}`;
// what a note leaves alone: the strongest natures somebody had stay with them, a little is taken off whatever there is most of
function keepOf(was, c) {
  const mine = ranked(was).filter((t) => was[t] >= TOUCHED).slice(0, KEPT); let need = 0, over = 0; for (const t of mine) if (c[t] < HELD) { need += HELD - c[t]; c[t] = HELD; } if (!need) return;
  for (let t = 0; t < N; t++) if (!mine.includes(t) || c[t] > HELD) over += Math.max(0, c[t] - HELD); const k = Math.max(0, 1 - need / (over || 1)); for (let t = 0; t < N; t++) if (c[t] > HELD) c[t] = HELD + (c[t] - HELD) * k;
  const s = c.reduce((a, b) => a + b, 0); for (let t = 0; t < N; t++) c[t] /= s;
}
// something planted: a new species, of that place and what was planted
export function graft(item, w, self) {
  const e = cross({ seed: item.seed, chord: item.chord }, w.essence, 0.42, 1), id = hash3(e.seed, w.seed, self.seed);
  return { ...e, id, seed: id, tone: ranked(e.chord)[0], role: item.kind === 'crystal' ? 'crystal' : item.kind === 'fungus' ? 'fungus' : item.kind === 'kelp' ? 'kelp' : item.kind === 'shrub' ? 'shrub' : 'flower', veil: -1, depth: item.depth, take: true, glows: 1, size: 0.5 + (id % 1000) / 1000, colors: colorsOf(item), planted: true };
}
// colours of a thing that never had any of its own (an Answer, a note): from its chord
export function colorsOf(it) {
  const c = it.colors; if (c && c.a && c.b && c.bark && c.glow) return c; const r = ranked(it.chord), t0 = r[0] ?? STILL, t1 = r[1] ?? t0; return { a: shift(TINT[t0], { l: -0.12 }), b: TINT[t1], bark: shift(TINT[t0], { l: -0.34, c: 0.5 }), glow: shift(TINT[t1], { l: 0.08 }) };
}
export const water = (w, self) => gather(self, { id: hash2(w.seed, 0x3a7e), seed: hash2(w.seed, 0x3a7e), chord: cross(w.essence, { seed: 3, chord: pure(TIDE) }, 0.4, 0.4).chord, role: 'water', veil: -1 }, w, { kind: 'water' });
export const catchOf = (self, fish, bait, w, o) => { const e = bait ? cross(fish, bait, 0.35, 0.9) : fish; return gather(self, { ...fish, seed: e.seed, chord: e.chord, depth: bait ? bait.depth : 0 }, w, { ...o, kind: 'fish' }); };
// how near a sun is to the ship's heart: 0 strange .. 1 its own nature. Sets how far you can fold to it.
export const reach = (self, tone, tier) => 7 + 90 * Math.pow(self.heart.chord[tone] || 0, 0.8) + 5 * Math.max(0, tier - 1);
export const nearness = (self, spec) => 0.12 + 0.88 * (0.55 * kinship(self.chord, spec.chord) + 0.45 * kinship(self.fork.chord, spec.chord));   // how easily the fork matches it
