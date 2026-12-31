// What the sky of a world is like, chosen from its nature. Every choice has a draw of its own, so nothing else about a world moves when one is added.
//   skyOf(world) -> { cloud 0..6, aurora 0..3, fall, ring, ring2, pillar, bow, bowA, bowB, duskA, duskB, sheet, high 0..3, highPow, highC, starEach, starRun, starSlow }      airOf(world).sky is the same thing
import { Rng } from '../core/hash.js';
import { toLab, fromLab, hex } from '../core/color.js';
import { sky as tally } from '../types/tally/sky.js';
import { sky as blackwell } from '../types/blackwell/sky.js';
import { sky as stillwood } from '../types/stillwood/sky.js';
import { sky as underglass } from '../types/underglass/sky.js';
import { STILL, TIDE, HAZE, GLASS, LOAM, SPARK } from '../essence/tones.js';

// clouds: 0 banks, 1 streets (long rolls side by side), 2 cells (many small ones), 3 whales (large, smooth, alone), 4 strands (thin, combed by the wind), 5 ripples, 6 lace (a net with holes)
//               Still      Tide       Ember      Haze       Gale       Glass      Loam       Spark
const CLOUDS = [[3, 3, 4], [0, 2, 5], [4, 2, 1], [0, 5, 6], [1, 4, 1], [6, 4, 3], [2, 0, 5], [3, 1, 6]];
// lights of the night: 0 curtains in folds, 1 one great arc, 2 columns that stand alone, 3 a comb of thin sheets
const AURORA = [[1, 2], [0, 1], [0, 2], [2, 0], [3, 1], [3, 0], [0, 2], [2, 3, 0]];
// what falls (world.air.falls) in the form it has here. The rest of the game knows only the first word of each line: names, sound and what is gathered go by that
//   rain: rain, lit (each drop ends in a spark of the world's own light, seen by night), up (it leaves the ground)    snow: snow, glass (splinters that catch the sun)
//   ash: ash, embers (alight high up, out before they land)    spores: spores, seeds (hung from small hoops)    dust: dust, threads (long and fine, on the wind)
//   none: none, motes (grains that lift off the ground when it clouds over)
function fallOf(w) {
  const r = new Rng(w.seed, 'falls'), u = r.next(), c = w.chord; switch (w.air.falls) {
    case 'rain': return u < 0.4 * (c[STILL] + c[HAZE] + c[GLASS]) ? 'up' : u > 1 - 0.8 * (c[TIDE] + c[SPARK] + c[LOAM]) ? 'lit' : 'rain';
    case 'snow': return u < 0.15 + c[GLASS] * 1.1 + c[SPARK] * 0.5 ? 'glass' : 'snow'; case 'ash': return u < 0.6 ? 'embers' : 'ash'; case 'spores': return u < 0.5 ? 'seeds' : 'spores'; case 'dust': return u < 0.45 ? 'threads' : 'dust';
    default: return w.air.density && w.kind !== 'silent' && w.kind !== 'one' ? 'motes' : 'none'; } }

// what is seen about the sun, 0..1 each: ice makes rings and pillars, drops a bow across from it. In the world's own two lights, not in all colours
function haloOf(w) {
  const r = new Rng(w.seed, 'halos'), cold = w.heat < -0.2, ice = cold ? 0.55 + w.chord[GLASS] * 0.6 : w.chord[GLASS] * 0.9, wet = w.air.falls === 'rain', p = w.pal, on = w.air.density && w.kind !== 'one';
  return { ring: on && r.chance(0.35 + ice) ? Math.min(1, 0.35 + ice) : 0, ring2: on && ice > 0.5 && r.chance(0.5) ? 0.5 : 0, pillar: on && r.chance(0.25 + ice * 0.7) ? 0.5 + 0.5 * r.next() : 0, bow: on && wet ? 0.8 : 0, bowA: p.accent, bowB: p.accent2 };
}

// the two colours of dusk: about the sun, and across from it. Out of the world's own colours, a little towards fire or away from it. Hues are turned, not mixed: mixed they went grey
const hue = (c) => { const q = toLab(c); return Math.atan2(q[2], q[1]); }, turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, tame = (h, lo, hi) => { h = ((h % 6.2832) + 6.2832) % 6.2832; return h > lo && h < hi ? (h - lo < hi - h ? lo : hi) : h; }, vivid = (h, c) => fromLab([0.7, c * Math.cos(h), c * Math.sin(h)]);      // tame: no green about a low sun, it only looks ill
function duskOf(w) {
  const r = new Rng(w.seed, 'dusks'), p = w.pal, a = r.pick([p.accent, p.accent2, p.f1, p.f2, p.accent]), fire = r.chance(0.55), A = tame(turn(hue(a), hue(hex(fire ? '#F0703A' : r.pick(['#E0507A', '#8A6BE8', '#3FC8B8', '#E8C04A']))), r.range(0.25, 0.6)), 1.3, 3.35);
  return { duskA: vivid(A, 0.13), duskB: vivid(tame(turn(A + r.sign() * r.range(0.9, 1.8), hue(p.accent2), 0.3), 1.6, 2.9), 0.105) };
}

// 0..1: how often there is lightning far off in the clouds, without a bolt or a sound. Where storms are, and on some worlds that never have one
const sheetOf = (w) => { const r = new Rng(w.seed, 'sheets'), k = w.air.storm; return !w.air.density || w.kind === 'silent' ? 0 : k > 0.12 ? 0.35 + 0.65 * k : r.chance(0.2) ? 0.4 : 0; };

// a thin second layer high over the clouds: 0 none, 1 ripples, 2 combed, 3 veins. On about half of the worlds, always on the silent ones
function highOf(w) {
  const r = new Rng(w.seed, 'high'), on = w.air.density && w.kind !== 'one' && r.chance(w.kind === 'silent' ? 1 : 0.55), c = w.chord, k = r.weighted([0.5 + c[TIDE] + c[HAZE], 0.5 + c[STILL] + c[GLASS], 0.35 + c[SPARK] + c[LOAM]]) + 1;
  return { high: on ? k : 0, highPow: r.range(0.6, 1), highC: vivid(tame(hue(r.chance(0.6) ? w.pal.accent2 : w.pal.accent), 1.6, 2.6), 0.1) };
}

// lights that fall slowly at night: seconds from one to the next, and how many come together. Rare on most worlds, on a few the sky is hardly ever without one
const fallingOf = (w) => { const r = new Rng(w.seed, 'falling'), much = r.chance(0.18); return { starEach: w.air.density ? (much ? r.range(14, 30) : r.range(90, 260)) : 0, starRun: much ? r.int(1, 3) : 1, starSlow: r.range(2.6, 6) }; };

const TYPE = { tally, blackwell, stillwood, underglass };      // a type may fix some of all this, and name the sounds of its place: sound: { beds } (audio/outside.js)
const kept = new WeakMap();
export function skyOf(w) {
  let s = kept.get(w); if (s) return s; const of = (tag, table) => { const r = new Rng(w.seed, tag), N = w.nature; return r.pick(table[N.length ? N[r.weighted(N.map((t) => w.chord[t]))] : 0]); };
  const I = w.air.way ? new Rng(w.seed, 'heavens') : null;      // on worlds with an idea clouds and lights are free of the natures, and rings about the sun are not on most of them
  s = { cloud: of('clouds', CLOUDS), aurora: of('auroras', AURORA), fall: fallOf(w), ...haloOf(w), ...duskOf(w), sheet: sheetOf(w), ...highOf(w), ...fallingOf(w) }; if (TYPE[w.type]) s = TYPE[w.type](w, s) || s; if (I) { s.cloud = I.int(0, 6); s.aurora = I.int(0, 3); if (I.chance(0.55)) s.ring = s.ring2 = 0; if (I.chance(0.5)) s.pillar = 0; } kept.set(w, s); return s;
}
