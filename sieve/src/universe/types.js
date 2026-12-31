// What kind of place a planet is, told from its number alone, and by which rules a world is made. Pure, no THREE, nothing from world.js.
//   familyOf(n) -> 'counted' 'hollow' 'harsh' 'living'      planetOf(p) -> { n, family, type } of the one planet of star p that has a type, or null
//   typeOf(n, sun, gen) -> id or null (dark, silent, the last world)      fuelOf(world) -> 'residue' 'ice' 'plant' or null      reportOf(world) -> what a scan tells
//   genOf(n, moonOf, sun) -> the generation this player finds a world in: once landed on, or named by a buried case, it keeps the one it had
// Generation 0 is the game as it was before there were types. GEN_NOW goes up by one with a release that changes worlds nobody has been to. What
// has shipped never changes shape: something better is a new row with a new `since`. Which files a type is made of: src/types/README.md
import { chain, factor, isPrime } from '../core/numbers.js';
import { hash2, seedOf, unit } from '../core/hash.js';
import { TRIAL } from '../core/keep.js';
import { N, toneOf } from '../essence/tones.js';
import { normalize } from '../essence/essence.js';
import { START } from '../game/home-sun.js';
import { dress as barren } from '../types/bare/dress.js';
import { dress as tally } from '../types/tally/dress.js';
import { dress as blackwell } from '../types/blackwell/dress.js';
import { dress as stillwood } from '../types/stillwood/dress.js';
import { dress as underglass } from '../types/underglass/dress.js';

export const GEN_NOW = 1, GEN_TOP = 1;                         // what everybody plays; and the newest there is: with a later one, to try with index.html?gen=2 (core/keep.js keeps that journey apart)
export const GROW = 1.5, HOME = 19110, HOUR_WORLD = 8000;      // how much larger planets are from generation 1 on; the first planet; the one the first buried case comes from
export const FAMILIES = { counted: { name: 'Counted', kind: 'barren' }, hollow: { name: 'Hollow', kind: 'hollow' }, harsh: { name: 'Harsh', kind: 'harsh' }, living: { name: 'Living', kind: 'living' } };

const T = (id, family, name, since, fuel, danger, like, says, gives, dress = null) => ({ id, family, name, says, since, fuel, danger, gives, like, dress });
//                                                                        like: Still Tide Ember Haze Gale Glass Loam Spark
export const TYPES = Object.fromEntries([
  T('tally', 'counted', 'Tally', 1, null, null, [2, 1, .6, .8, .8, 1, .6, 1], 'A plain ruled with straight grooves from horizon to horizon', ['stone', 'metal', 'crystal'], tally),
  T('quarry', 'counted', 'Quarry', 2, null, null, [1.4, .6, 1.2, .5, .8, 1.4, 1.4, .8], 'Square pits kilometres wide, stepped down into shadow', ['much metal', 'stone', 'crystal']),
  T('husk', 'counted', 'Husk', 4, null, null, [.8, 1.2, 1, .7, .7, 1.6, .9, 1.4], 'A cracked shell, with a pale floor far down in the cracks', ['stone', 'metal', 'crystal']),
  T('powder', 'counted', 'Dustsea', 2, null, null, [1, 1.2, .6, 1.8, 1.6, .5, .9, .6], 'Black mountains standing in a level sea of dust', ['stone', 'metal', 'crystal']),
  T('lodestone', 'hollow', 'Lodestone', 4, null, null, [1.4, .4, 1, .6, 1, .8, .5, 2.2], 'Boulders hang still in the air', ['the best metal', 'stone', 'crystal']),
  T('geode', 'hollow', 'Geode', 4, null, null, [1, .6, .8, 1, .4, 2.2, .7, 1], 'Dull hills, broken open, bright inside', ['the best crystal', 'stone', 'metal']),
  T('stillwood', 'hollow', 'Stillwood', 1, 'residue', null, [1.2, .8, 1.2, 1, .7, .4, 2.4, .5], 'A whole forest turned to stone, without one leaf', ['wood', 'fibre', 'residue', 'stone'], stillwood),
  T('saltern', 'hollow', 'Saltern', 2, null, null, [.8, 2.2, .6, 1, .8, 1, .8, .4], 'White steps of salt, each holding a coloured pool', ['salt crystal', 'stone', 'metal']),
  T('blackwell', 'harsh', 'Blackwell', 1, 'residue', 'sandstorm', [.6, .8, 2, .4, 1.2, .3, 1.8, .4], 'Golden dunes round black pools, and ribs in the sand', ['residue', 'fibre', 'metal', 'stone'], blackwell),
  T('underglass', 'harsh', 'Underglass', 1, 'ice', 'whiteout', [1, 1.6, 0, .7, .7, 2.4, .3, .5], 'Clear ice, and something very large frozen under your feet', ['ice', 'clear crystal', 'fibre', 'metal'], underglass),
  T('leeward', 'harsh', 'Leeward', 3, 'plant', 'gale', [1.2, .5, .5, .4, 2.6, .5, .5, .8], 'A wind that never stops has made every hill point one way', ['fibre', 'stone', 'metal']),
  T('strikeglass', 'harsh', 'Strikeglass', 3, 'plant', 'lightning', [.4, .6, .7, .6, .7, 1, .4, 2.6], 'Black plain, glass rods, and lightning that finds them', ['electric metal', 'glass', 'fibre']),
  T('kiln', 'harsh', 'Kiln', 4, 'plant', 'heat', [.8, .2, 2.4, .4, .3, .3, .8, .9], 'By day grey crust, by night a red net to the horizon', ['hard metal', 'fibre', 'stone']),
  T('lowtide', 'harsh', 'Lowtide', 3, 'plant', 'fog', [.5, 1.2, .5, 2.6, .4, .3, 1.2, .5], 'Table mountains as islands in a poisonous fog that rises and falls', ['plants', 'wood', 'stone', 'metal']),
  T('remnant', 'living', 'Remnant', 0, 'plant', null, [1, 1, 1, 1, 1, 1, 1, 1], 'One of the few that still live', ['wood', 'fibre', 'plants', 'metal']),
  T('halfway', 'living', 'Halfway', 5, 'plant', null, [.25, .25, .25, .25, .25, .25, .25, .25], 'Green on one side of a straight line, counted on the other', ['wood', 'fibre', 'plants', 'stone']),
].map((t) => [t.id, t]));
// Where a type is drawn that is not built yet: how often one of its family that is stands in for it. Else the world is `bare`: dead, with a ground that is
// its own idea (idea.js), so that no two of them are alike. Each new type takes its place among those, never from a type that is there
const STAND = { counted: 0.25, hollow: 0.4, harsh: 1, living: 1 };
const BY = {}; for (const t of Object.values(TYPES)) (BY[t.family] = BY[t.family] || []).push(t);

TYPES.bare = T('bare', 'counted', 'Barren', 1, null, null, [1, 1, 1, 1, 1, 1, 1, 1], '', ['stone', 'metal', 'crystal'], barren);      // never drawn, see STAND

// ---- the generation of a world
export const GEN = { now: Math.max(GEN_NOW, Math.min(TRIAL, GEN_TOP)), home: Math.max(GEN_NOW, Math.min(TRIAL, GEN_TOP)) };      // now: of worlds nobody has been to. home: of the first planet and its moons in this journey (game/save.js)
// KEPT: been to before the ground had its great shapes (no `land` in the save), so it never gets one. PINS: the generation of each world that has been landed on
// or named by a case. Both are filled from the save by game/save.js. The sun is part of the key: many a planet's number belongs to two suns, and those are two worlds
// SEEN: been to before the great variety of 2026-12-30 (`land` below 2 in the save): no idea of its own there, no new life (isNew in world.js)
export const KEPT = new Set(), SEEN = new Set(), PINS = new Map(), keyOf = (n, moonOf, sun) => `${n}.${moonOf || 0}.${sun}`;
export function genOf(n, moonOf, sun) { const k = keyOf(n, moonOf, sun); return KEPT.has(k) ? 0 : sun === START ? GEN.home : PINS.get(k) ?? GEN.now; }
// the first sun as everybody knew it: what came to worlds later is not there. Takes a world, or { sun, gen }
export const firstOld = (w) => w.sun === START && !w.gen;

export function chordOf(n, sunPrime) {
  const v = new Array(N).fill(0); let odd = 0;
  for (const [q, e] of factor(n)) if (q > 2) { v[toneOf(q)] += e * Math.log(q); odd += e * Math.log(q); }
  if (!odd) return new Array(N).fill(0);
  for (let i = 0; i < N; i++) v[i] /= odd;
  if (sunPrime > 2) v[toneOf(sunPrime)] += 0.22;               // a world takes a little of its sun
  return normalize(v);
}

// ---- the draw. 52 and 53 were picked once and may never be touched
const fixed = (n) => n === HOME || n === HOUR_WORLD, bare = (n) => { while (n > 1 && n % 2 === 0) n /= 2; return n <= 1; };
export function familyOf(n) { if (fixed(n)) return 'living'; const u = unit(hash2(seedOf(n), 52)); return u < 0.5 ? 'counted' : u < 0.75 ? 'hollow' : u < 0.95 ? 'harsh' : 'living'; }
const suits = (t, chord) => { let s = 0; for (let i = 0; i < N; i++) s += chord[i] * t.like[i]; return Math.round(s * s * 1e9); };      // whole numbers, so that the last digit of an engine's sums decides nothing
function among(L, chord, u) { let all = 0; const W = L.map((t) => { const w = suits(t, chord); all += w; return w; }); u *= all; for (let i = 0; i < L.length; i++) { u -= W[i]; if (u < 0) return L[i]; } return L[L.length - 1]; }
export function typeOf(n, sun, gen = genOf(n, 0, sun)) {
  if (!(n > 2) || bare(n) || isPrime(n)) return null; if (!gen || fixed(n)) return 'remnant'; const L = BY[familyOf(n)], c = chordOf(n, sun), u = unit(hash2(seedOf(n), 53)), t = among(L, c, u); if (t.since <= gen) return t.id;
  const made = L.filter((x) => x.since <= gen); return made.length && unit(hash2(seedOf(n), 54)) < STAND[t.family] ? among(made, c, u).id : t.family === 'living' ? 'remnant' : 'bare';
}
// the last place in the chain of a sun is the one planet with a type. A planet of generation 0 counts as living
export function planetOf(p) { const c = chain(p), n = c[c.length - 1]; if (c.length < 2) return null; const gen = genOf(n, 0, p), type = typeOf(n, p, gen); return type ? { n, family: TYPES[type].family, type } : null; }
// Takes a world, an entry of the save or { n, sun }
export function fuelOf(w) { if (w.moonOf) return null; if (w.n === HOME) return 'plant'; const t = typeOf(w.n, w.sun, w.gen ?? genOf(w.n, 0, w.sun)); return t ? TYPES[t].fuel : null; }
export function reportOf(w) {
  const gen = w.gen ?? genOf(w.n, w.moonOf, w.sun), type = w.moonOf ? null : typeOf(w.n, w.sun, gen), t = TYPES[type];
  return { family: t ? t.family : null, type, dangers: t?.danger ? [t.danger] : [], resources: t ? [...new Set(t.gives.filter((x) => x !== 'residue' && x !== 'ice').map((x) => (x === 'fibre' ? 'plants' : x)))].slice(0, 4) : ['stone', 'metal', 'crystal'], fuel: fuelOf(w) };
}
