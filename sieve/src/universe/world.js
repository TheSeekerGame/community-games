// A world from its number. Pure and serialisable: the same number gives the same plain
// object everywhere (main thread, workers, one day a server). No THREE in here.
//
//   makeWorld(n, sunPrime, { moonOf, slot, gen }) -> genome (see the return value at the bottom). gen: by which rules (universe/types.js); left out, the one this player finds it in
//
// Kinds: 'land'   most worlds: ground, air, life
//        'dark'   a number that is itself prime: black, lit from within, few living things
//        'silent' a power of two: no nature at all; white, flat, mirrored
//        'moon'   a prime factor of a land: small, airless, stars at noon
//        'one'    the last world of a few very deep suns

import { factor, isPrime, nameOf, tierOf, LIM } from '../core/numbers.js';
import { Rng, hash2, hash3, seedOf } from '../core/hash.js';
import { blend, mix, shift, hex, toLab } from '../core/color.js';
import { clamp, lerp, smooth } from '../core/math.js';
import { N, toneOf, STILL, EMBER, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { normalize, ranked, pure } from '../essence/essence.js';
import { PLACES, OTHER, dye, besides } from './palettes.js';
import { KEPT, keyOf, chordOf, genOf, firstOld, SEEN, typeOf, TYPES, GROW, HOUR_WORLD } from './types.js'; export { KEPT, SEEN, keyOf, chordOf };
import { ideaOf, airs, rockOf, smallOf, ringOf } from './idea.js';

// What the ground is dressed in (planet/ground.js draws them; the numbers are its uSkin). It never moves the ground.
export const SKIN = { none: 0, pan: 1, ripple: 2, bands: 3, slabs: 4, rings: 5, net: 6, mare: 7, rays: 8 };
//            Still Tide Ember Haze Gale Glass Loam Spark, how common; where: -1 in low places, 1 on high ground, 0 anywhere
const DRESS = { pan: [[.9, .5, .6, .3, .7, .6, .2, .3], -1], ripple: [[.2, .3, .8, .2, 1.3, .2, 0, .1], 0], bands: [[.7, .3, 1, .5, .5, .3, .4, .3], 0], slabs: [[.8, .1, .4, 0, .2, 1, .1, .9], 1], rings: [[.2, 1, .1, .9, .1, .1, 1.3, .2], 0], net: [[.2, .3, .2, .8, .1, .8, .3, .9], 0] };
function dress(seed, kind, chord, nature, pal, wet, must, rays, idea) {
  if (kind !== 'land' && kind !== 'moon') return [{ kind: 0, at: 0, cut: 1 }, pal.g1]; const r = new Rng(seed, 'skin'), ks = Object.keys(DRESS), moon = kind === 'moon';
  const k = moon ? 'mare' : must ? must : ks[r.weighted(ks.map((q) => chord.reduce((s, v, i) => s + v * DRESS[q][0][i], 0) ** 1.5 * (q === 'pan' ? 1.4 - wet : q === 'rings' ? 0.5 + wet : 1)))];
  const g = [toLab(pal.g0), toLab(pal.g1)], far = (c) => { const a = toLab(c); return Math.min(...g.map((b) => Math.hypot(a[0] - b[0], 1.6 * (a[1] - b[1]), 1.6 * (a[2] - b[2])))); };
  const from = [nature[1], nature[2], nature[0]].filter((t) => t !== undefined).flatMap((t) => OTHER[t]), list = from.map((c) => [c, far(c)]).filter((c) => c[1] > 0.12 && c[1] < (k === 'rings' ? 0.24 : 0.34)), c = (list.length ? list[r.int(0, Math.min(3, list.length - 1))] : [pal.sand])[0];
  if (rays) return [{ kind: SKIN.rays, at: 0, cut: 0.5 }, shift(mix(pal.g1, c, 0.12), { l: r.range(0.16, 0.22), c: 0.8 })];
  return [{ kind: SKIN[k], at: moon ? -1 : DRESS[k][1], cut: r.range(0.42, 0.6) - (DRESS[k]?.[1] || 0) * 0.06 }, moon ? shift(mix(pal.g0, c, 0.3), { l: -0.15 }) : shift(mix(c, pal.g0, r.range(0.12, 0.3)), { h: r.gauss() * 0.1 })];
}
// what is new since the great variety of 2026-12-30 asks isNew first: never where somebody had been before (SEEN in types.js), and never on the planet where everyone begins
export const FIRST_SEED = 2907729923;
export const isNew = (n, moonOf, seed, sun, gen = 0) => seed !== FIRST_SEED && (gen > 0 || !SEEN.has(keyOf(n, moonOf, sun)));      // from generation 1 on every world is, whether somebody has looked at it from space or not
// A great shape of its own for about two worlds in three (planet/terrain.js _shape). It moves the ground, so worlds somebody has been to
// before there were such shapes (KEPT in types.js) never get one, nor those of the sun where everyone begins, as it was at first. old: one of these two
function shapeOf(seed, old, sea, wet) {
  if (old) return null; const r = new Rng(seed, 'shape'); if (!r.chance(0.68)) return null;
  const ks = ['mesa', 'canyon', 'towers', 'scarp', 'pan', 'dunes', 'craters', 'fins', 'domes', 'holes'], dry = 1 - wet, kind = ks[r.weighted([1, 1, 0.9, 0.6, sea === null ? 5 : 0, wet < 0.62 ? 2.6 * dry : 0, 0.5 + dry, 0.9, 0.9, 0.7])], u = r.next(), v = r.next(), much = r.range(-0.04, 0.2);
  return { kind, much, ...{ mesa: { step: lerp(62, 135, u) }, canyon: { len: lerp(2300, 4200, v), deep: lerp(110, 260, u) }, towers: { len: lerp(300, 620, v), deep: lerp(90, 230, u) * lerp(0.75, 1.1, v) }, scarp: { len: lerp(1100, 2400, v), deep: lerp(80, 190, u) }, pan: { at: lerp(45, 120, u) },
    dunes: (() => { const len = lerp(190, 460, v); return { len, deep: len * lerp(0.145, 0.175, u) }; })(), craters: { len: lerp(1900, 4200, v), deep: lerp(0.8, 1.15, u) }, fins: { len: lerp(120, 230, v), deep: lerp(55, 150, u) }, domes: { len: lerp(300, 680, v), deep: lerp(0.62, 0.95, u) }, holes: { len: lerp(300, 620, v), deep: lerp(45, 130, u) } }[kind] };
}
// Moons: dust that has filled the hollows, cracks, ridges side by side, or crags that make a near horizon steep. And on many a few young craters, their rays
// thrown far over the old ground. As above: never where somebody has been, nor at the first sun
function scarOf(seed, old) {
  if (old) return null; const r = new Rng(seed, 'moon'), kind = ['dust', 'cracks', 'ridges', 'crags', ''][r.weighted([1, 1.1, 1, 1, 0.7])], u = r.next(), v = r.next(), much = r.range(-0.02, 0.22), a = r.next() * Math.PI * 2, rays = kind !== 'dust' && r.chance(0.62) ? r.int(2, 5) : 0;
  const o = { dust: { at: lerp(-45, 40, u) }, cracks: { len: lerp(1500, 2700, v), deep: lerp(70, 170, u), wide: lerp(26, 60, r.next()) }, ridges: { len: lerp(330, 760, v), deep: lerp(70, 170, u) * lerp(0.7, 1.25, v) }, crags: { len: lerp(1700, 3000, v), deep: lerp(300, 560, u) } }[kind] || {}, tone = rays ? -r.range(0.12, 0.24) : r.range(-0.2, 0.03);
  const young = Array.from({ length: rays }, (_, i) => { const y = r.range(-0.9, 0.9), b = r.next() * Math.PI * 2, l = Math.sqrt(1 - y * y), wide = lerp(110, 420, r.next() ** 1.6) * (i ? 1 : 1.25); return { d: [Math.cos(b) * l, y, Math.sin(b) * l], wide, reach: wide * r.range(7, 13), seed: r.next() * 90 }; });
  return { kind, much, tone, way: [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8], young, ...o };
}
// And on half of them one kind of great place, in a few spots far apart, large enough to be seen from space: something to travel to
function greatOf(seed, old, gen) {
  if (old) return null; const r = new Rng(seed, 'great'); if (!r.chance(0.5)) return null;
  const ks = ['cone', 'eye', 'wall', 'well', 'tower', 'crown'], kind = ks[r.weighted([1, 0.9, 1, 1, 0.8, 0.9])], u = r.next(), v = r.next(), count = r.int(3, 6), at = Array.from({ length: 16 }, () => { const y = r.range(-0.94, 0.94), a = r.next() * Math.PI * 2, l = Math.sqrt(1 - y * y); return [Math.cos(a) * l, y, Math.sin(a) * l]; });
  if (gen) { const q = new Rng(seed, 'greats'); for (let i = 0; i < 16; i++) { const y = q.range(-0.94, 0.94), a = q.next() * Math.PI * 2, l = Math.sqrt(1 - y * y); at.push([Math.cos(a) * l, y, Math.sin(a) * l]); } }      // on a larger world twice as many
  const o = { cone: { wide: lerp(2100, 3400, u), tall: lerp(620, 1150, v) }, eye: { wide: lerp(1500, 2700, u), tall: lerp(80, 170, v), turns: r.int(4, 7) + 0.05 }, wall: { wide: lerp(1300, 2400, u), tall: lerp(210, 420, v), thick: lerp(26, 48, r.next()), gap: lerp(24, 60, r.next()) }, well: { wide: lerp(620, 1200, u), tall: lerp(300, 620, v), turns: r.int(5, 8) }, tower: { wide: lerp(380, 700, u), tall: lerp(280, 520, v), turns: r.int(5, 8) }, crown: { wide: lerp(480, 1000, u), tall: lerp(130, 300, v), turns: r.int(7, 13), thick: lerp(24, 42, r.next()) } }[kind];
  return { kind, count: gen ? count * 2 : count, at, ...o };
}
//            Still  Tide  Ember  Haze  Gale  Glass  Loam  Spark
const HEAT = [-.10,  .02,  .85,  -.05, -.10, -.95,   .35,  .05];
const WET  = [.30,   .95,  .22,   .70,  .12,  .35,   .85,  .45];
const FOG  = [.35,   .55,  .35,   1.0,  .12,  .22,   .60,  .50];
const WIND = [.10,   .45,  .30,   .15,  1.0,  .40,   .20,  .80];
const CLOUD= [.35,   .70,  .30,   .75,  .30,  .25,   .55,  .95];
const LIFE = [.35,   .75,  .70,   .60,  .40,  .30,   1.0,  .55];
const mean = (chord, table) => chord.reduce((s, v, i) => s + v * table[i], 0);

export function makeWorld(n, sunPrime, { moonOf = 0, slot = 0, gen = genOf(n, moonOf, sunPrime) } = {}) {
  const first = firstOld({ sun: sunPrime, gen }), kept = !gen && KEPT.has(keyOf(n, moonOf, sunPrime)), old = first || kept;
  const seed = hash3(seedOf(n), seedOf(sunPrime), moonOf ? seedOf(977 + moonOf) : 0), r = new Rng(seed, 'world');
  const f = factor(n), odd = f.filter((x) => x[0] > 2), twos = f.length && f[0][0] === 2 ? f[0][1] : 0;
  const kind = n === 1 ? 'one' : moonOf ? 'moon' : isPrime(n) ? 'dark' : odd.length === 0 ? 'silent' : 'land';
  const chord = chordOf(n, sunPrime), nature = kind === 'silent' || kind === 'one' ? [] : ranked(chord);
  const t0 = nature[0] ?? STILL, t1 = nature[1] ?? t0, t2 = nature[2] ?? t1;
  const parts = f.reduce((s, x) => s + x[1], 0);

  // ---- body
  const size = clamp(r.next() * 0.6 + Math.log2(Math.max(2, n < LIM ? n : n / Math.log(n))) / 20 * 0.45, 0, 1);
  const radius = Math.round(kind === 'moon' ? lerp(3800, 7600, r.next()) : kind === 'one' ? 2600 : lerp(15000, 34000, size));
  const gravity = kind === 'moon' ? lerp(1.5, 3, r.next()) : lerp(5.8, 10.5, size * 0.6 + r.next() * 0.4);
  let day = Math.round(lerp(1300, 2600, r.next()));           // seconds from dawn to dawn
  const tilt = lerp(-0.5, 0.5, r.next()), az = r.next() * Math.PI * 2;
  const axis = [Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az)];

  // ---- climate, -1 cold .. 1 hot; 0 dry .. 1 wet
  const heat = kind === 'land' ? clamp(mean(chord, HEAT) + r.gauss() * 0.22, -1, 1) : kind === 'dark' ? -0.3 : -0.2;
  const wet = kind === 'land' ? clamp(mean(chord, WET) + r.gauss() * 0.16, 0, 1) : kind === 'silent' ? 1 : 0;
  const life = kind === 'land' ? clamp(mean(chord, LIFE) + r.gauss() * 0.12, 0.12, 1) : kind === 'dark' ? 0.18 : 0;

  // ---- colours: ground from the first nature, air from the second, what glows from the third
  const V = (t, tag) => PLACES[t][new Rng(seed, tag).int(0, 2)];
  const A = V(t0, 'A'), B = V(t1, 'B'), C = V(t2, 'C');
  const h1 = r.gauss() * 0.16, h2 = r.gauss() * 0.2, k1 = r.range(0.8, 1.12);
  const w0 = clamp(0.55 + (chord[t0] || 0) * 0.35, 0.55, 0.85);
  const two = (key, wa = w0) => blend([A[key], B[key]], [wa, 1 - wa]);
  const flip = r.chance(0.42);                                  // sometimes what grows belongs to the second nature
  const F = flip ? B : A, G = flip ? A : B;
  let pal = {
    g0: shift(two('g0'), { h: h1, c: k1 }), g1: shift(two('g1'), { h: h1, c: k1 }), rock: shift(two('rock'), { h: h1 * 0.5, c: 0.9 }), sand: shift(two('sand'), { h: h1, c: 0.9 }),
    f0: shift(F.f0, { h: h2, c: k1 }), f1: shift(F.f1, { h: h2 * 0.8, c: k1 }), f2: shift(G.f1, { h: -h2, c: 0.95 }), bark: shift(F.bark, { h: h2 * 0.5 }),
    accent: shift(C.accent, { h: r.gauss() * 0.14 }), accent2: shift(B.accent, { h: r.gauss() * 0.14 }),
    sky: shift(blend([B.sky, A.sky], [0.62, 0.38]), { h: r.gauss() * 0.14, c: r.range(0.95, 1.35) }), fog: shift(blend([B.fog, A.fog], [0.55, 0.45]), { h: h2 * 0.4, c: 0.95 }),
    water: shift(blend([A.water, B.water], [0.5, 0.5]), { h: h1 * 0.6 }), snow: hex('#DCE6EA'),
  };
  if (kind === 'dark') pal = { ...pal, g0: hex('#121418'), g1: hex('#23272E'), rock: hex('#0E1013'), sand: hex('#1D2127'), f0: hex('#1A1E24'), f1: hex('#39424D'), f2: pal.accent, bark: hex('#0E1013'), sky: mix(pal.sky, hex('#1A1E28'), 0.72), fog: mix(pal.fog, hex('#20242E'), 0.75), water: hex('#050709') };
  if (kind === 'moon') { const g = mix(two('g0'), hex('#7E8991'), 0.72); pal = { ...pal, g0: shift(g, { l: -0.1 }), g1: shift(g, { l: 0.08 }), rock: shift(g, { l: -0.2 }), sand: g, sky: hex('#000000'), fog: hex('#000000') }; }
  if (kind === 'silent' || kind === 'one') pal = { ...pal, g0: hex('#D9DEDF'), g1: hex('#EEF1F1'), rock: hex('#C3CACD'), sand: hex('#E6E9E8'), f0: hex('#C9D0D2'), f1: hex('#F2F4F4'), f2: hex('#FFFFFF'), bark: hex('#AEB6BA'), accent: hex('#FFFFFF'), accent2: hex('#FFFFFF'), sky: hex('#AFC2CC'), fog: hex('#E3E8EA'), water: hex('#9FB3BD') };

  // ---- ground: how much of each nature's landform. planet/terrain.js reads this.
  const forms = kind === 'land' ? chord.map((v) => v) : kind === 'dark' ? chord.map((v, i) => v * 0.5 + (i === GLASS ? 0.35 : 0) + (i === SPARK ? 0.15 : 0)) : new Array(N).fill(0);
  const land = {
    seed: hash2(seed, 0x7e44a1), forms: kind === 'land' || kind === 'dark' ? normalize(forms) : forms,
    rough: clamp(0.55 + 0.07 * parts + r.gauss() * 0.14, 0.45, 1.25),      // the more it divides, the more broken the ground
    relief: kind === 'moon' ? r.range(0.35, 0.7) : lerp(0.7, 1.25, r.next()),
    continent: lerp(6500, 15000, r.next()),                                 // meters, the largest shapes
    craters: kind === 'moon' ? 1 : kind === 'land' && wet < 0.25 ? r.next() * 0.5 : 0,
    grain: az, terraces: odd.length && odd[0][1] > 1 ? odd[0][1] : 0,
    sea: kind === 'land' ? (wet > 0.24 ? lerp(-90, 70, smooth(0.24, 1, wet)) + r.gauss() * 25 : null) : kind === 'silent' ? 0.0 : null,
    snow: clamp(lerp(1400, -250, smooth(0.35, -0.8, heat)), -250, 1400),      // height above the sea where snow stays
    veins: kind === 'dark' ? 1 : 0,
  };

  // ---- air. fog: how far you see on an ordinary day, in meters.
  const airy = kind === 'moon' ? 0 : kind === 'one' ? 0.3 : 1;
  const fogness = clamp(mean(chord, FOG) * 0.8 + r.gauss() * 0.22 + (kind === 'dark' ? 0.25 : 0), 0, 1);
  const air = {
    density: airy, height: lerp(0.052, 0.075, r.next()) * radius,           // top of the air above the ground
    see: kind === 'silent' ? 9000 : Math.round(9500 * Math.pow(0.085, fogness)), fogness,
    valley: clamp(0.25 + wet * 0.7 + r.gauss() * 0.15, 0.1, 1),              // how much fog lies in low places
    fogTop: lerp(45, 260, r.next()),
    haze: lerp(0.25, 1, fogness),
    wind: clamp(mean(chord, WIND) + r.gauss() * 0.12, 0.04, 1), windDir: r.next() * Math.PI * 2,
    cloud: airy ? clamp(mean(chord, CLOUD) + r.gauss() * 0.2, 0, 1) * (kind === 'silent' ? 0.35 : 1) : 0, cloudHeight: lerp(900, 1900, r.next()),
    // what falls: rain, snow, or something of the world's own
    falls: !airy || kind === 'silent' ? 'none' : heat < -0.25 && wet > 0.2 ? 'snow' : wet > 0.45 ? 'rain' : chord[LOAM] > 0.25 ? 'spores' : chord[EMBER] > 0.3 ? 'ash' : chord[GALE] > 0.25 ? 'dust' : wet > 0.3 ? 'rain' : 'none',
    storm: clamp(chord[SPARK] * 1.6 + chord[GALE] * 0.4, 0, 1), aurora: clamp(chord[GLASS] * 1.2 + chord[SPARK] * 0.8 + (heat < -0.3 ? 0.3 : 0) + (kind === 'dark' ? 0.6 : 0), 0, 1),
  };
  let rings = odd.some((x) => x[1] >= 2) && kind === 'land' ? { inner: 1.45 + r.next() * 0.2, outer: 1.95 + r.next() * 0.5, bands: odd.find((x) => x[1] >= 2)[0] % 23, tint: mix(pal.g1, pal.sky, 0.35) } : null;

  // the idea of the world (universe/idea.js; where a type of types.js says what a land is, it has none, nor has the one the first buried case comes from: the first door asks for its flower), and the ground that follows from it. Three worlds in four have a ground of the idea's own, the others one of the older great shapes
  const idea = (kind === 'dark' || (kind === 'land' && (!gen || (n !== HOUR_WORLD && ['remnant', 'bare'].includes(typeOf(n, sunPrime, gen)))))) && isNew(n, moonOf, seed, sunPrime, gen) ? ideaOf(seed, { chord, heat, wet, sea: land.sea, radius, kind }) : null, own = idea?.own;
  if (idea) land.sea = idea.sea;
  if (idea && kind === 'land') { pal = dye(pal, idea, seed); air.ink = idea.tone.air; day = airs(air, idea, seed, wet, heat); }
  if (own) { land.lay = idea.lay; land.rough *= lerp(0.9, 0.35, idea.hard) * clamp(idea.lay.deep / 60, 0.35, 1); }
  if (kind === 'land') { const s = own ? null : shapeOf(seed, old, land.sea, wet); if (s) land.shape = s; if (s?.kind === 'pan' && new Rng(seed, 'mirror').chance(0.7)) land.sheet = s.at + 0.42; const g = greatOf(seed, old, gen); if (g && !(g.kind === 'well' && land.sheet !== undefined)) land.great = g; }
  if (kind === 'moon') { const s = scarOf(seed, old); if (s) { land.scar = s; for (const k of ['g0', 'g1', 'rock', 'sand']) pal[k] = shift(pal[k], { l: s.tone }); } }
  // edges: life of its own at rims, shores, cliffs, heights and poles (essence/ecology.js, planet/edges.js), but not where somebody has been already
  // white poles, the wider the colder it is, none where it is hot. On some worlds what freezes has a colour. The first sun and worlds in the save keep the poles they had
  if (kind === 'land' && !first) { const q = new Rng(seed, 'poles'), c = clamp(lerp(0.76, 0.98, smooth(-0.6, 0.55, heat)) + q.gauss() * 0.05, 0.6, 0.98), hue = q.chance(0.35), k = q.range(0.10, 0.24); if (!kept) { land.edges = true; if (heat < 0.6) land.cap = c; } if (hue) { const a = pal.accent, l = Math.max(...a); pal.snow = mix(pal.snow, a.map((v) => v / l * 0.82), k); } }
  // the edge of its sea: ice where it is cold, foam, and on some a foam that glows by night
  if (land.sea !== null) { const q = new Rng(seed, 'shore'); land.shore = { ice: kind === 'land' ? smooth(-0.26, -0.6, heat) : 0, foam: kind === 'land' ? q.range(0.7, 1) : 0, glow: kind === 'land' && q.chance(0.3) && !first ? q.range(0.5, 1) : 0 }; }
  [land.skin, pal.g2] = dress(seed, kind, chord, nature, pal, wet, { pan: 'pan', dunes: 'ripple' }[land.shape?.kind], land.scar?.young.length > 0);
  if (idea && kind === 'land') { pal.g2 = besides(pal.g2, pal.g0, seed); land.rock = rockOf(idea, pal, seed); const s = smallOf(idea, seed); if (s) land.small = s; rings = ringOf(idea, pal, axis, seed) || rings; }
  if (land.lay) land.skin.side = new Rng(seed, 'side').chance(0.5) ? 1 : -1;

  const type = kind === 'land' ? typeOf(n, sunPrime, gen) : null, w = {
    n, sun: sunPrime, moonOf, slot, seed, kind, name: nameOf(moonOf ? hash2(seedOf(n), seedOf(moonOf)) & 0xffffff : n), tier: tierOf(n),
    factors: f, chord, nature, twos, parts, essence: { seed, chord: nature.length ? chord : pure(STILL) },
    radius, gravity, day, axis, heat, wet, life, pal, land, air, rings, ...(idea ? { idea } : {}),
    sunTone: sunPrime > 2 ? toneOf(sunPrime) : STILL,
    gen, family: type ? TYPES[type].family : null, type,
  };
  // from generation 1 on planets are half as large again, and with them their largest shapes (planet/terrain.js: wide, tall). Moons, dark and silent worlds
  // keep their size, and so do houses, trees, caves and crags: that is what makes the ground feel large. Then the type has its say (src/types)
  if (gen && kind === 'land') { w.radius = Math.round(radius * GROW); land.wide = GROW; land.tall = 1.3; land.continent *= GROW; air.height *= 1.2; TYPES[type].dress?.(w, new Rng(seed, 'type')); if (type === 'remnant' && idea && new Rng(seed, 'whose').chance(0.5)) w.order = true; }      // half of the living ones have regions (planet/biomes.js), the others one order all over (essence/order.js)
  return w;
}
