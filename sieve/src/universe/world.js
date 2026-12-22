// A world from its number. Pure and serialisable: the same number gives the same plain
// object everywhere (main thread, workers, one day a server). No THREE in here.
//
//   makeWorld(n, sunPrime, opts) -> genome (see the return value at the bottom)
//
// Kinds: 'land'   most worlds: ground, air, life
//        'dark'   a number that is itself prime: black, lit from within, few living things
//        'silent' a power of two: no nature at all; white, flat, mirrored
//        'moon'   a prime factor of a land: small, airless, stars at noon
//        'one'    the last world of a few very deep suns

import { factor, isPrime, nameOf, tierOf, LIM } from '../core/numbers.js';
import { Rng, hash2, hash3, seedOf } from '../core/hash.js';
import { blend, mix, shift, hex, scale } from '../core/color.js';
import { clamp, lerp, smooth } from '../core/math.js';
import { N, toneOf, STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { normalize, ranked, pure } from '../essence/essence.js';
import { PLACES } from './palettes.js';

export const EXP = 1;
//            Still  Tide  Ember  Haze  Gale  Glass  Loam  Spark
const HEAT = [-.10,  .02,  .85,  -.05, -.10, -.95,   .35,  .05];
const WET  = [.30,   .95,  .22,   .70,  .12,  .35,   .85,  .45];
const FOG  = [.35,   .55,  .35,   1.0,  .12,  .22,   .60,  .50];
const WIND = [.10,   .45,  .30,   .15,  1.0,  .40,   .20,  .80];
const CLOUD= [.35,   .70,  .30,   .75,  .30,  .25,   .55,  .95];
const LIFE = [.35,   .75,  .70,   .60,  .40,  .30,   1.0,  .55];
const mean = (chord, table) => chord.reduce((s, v, i) => s + v * table[i], 0);

export function chordOf(n, sunPrime) {
  const v = new Array(N).fill(0); let odd = 0;
  for (const [q, e] of factor(n)) if (q > 2) { v[toneOf(q)] += e * Math.log(q); odd += e * Math.log(q); }
  if (!odd) return new Array(N).fill(0);
  for (let i = 0; i < N; i++) v[i] /= odd;
  if (sunPrime > 2) v[toneOf(sunPrime)] += 0.22;               // a world takes a little of its sun
  return normalize(v);
}

export function makeWorld(n, sunPrime, { moonOf = 0, slot = 0 } = {}) {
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
  const day = Math.round(lerp(1300, 2600, r.next()));           // seconds from dawn to dawn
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
  const rings = odd.some((x) => x[1] >= 2) && kind === 'land' ? { inner: 1.45 + r.next() * 0.2, outer: 1.95 + r.next() * 0.5, bands: odd.find((x) => x[1] >= 2)[0] % 23, tint: mix(pal.g1, pal.sky, 0.35) } : null;

  return {
    n, sun: sunPrime, moonOf, slot, seed, kind, name: nameOf(moonOf ? hash2(seedOf(n), seedOf(moonOf)) & 0xffffff : n), tier: tierOf(n),
    factors: f, chord, nature, twos, parts, essence: { seed, chord: nature.length ? chord : pure(STILL) },
    radius, gravity, day, axis, heat, wet, life, pal, land, air, rings,
    sunTone: sunPrime > 2 ? toneOf(sunPrime) : STILL,
  };
}
