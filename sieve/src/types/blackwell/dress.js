// High golden dunes round black pools. One wind made all of it: it blows from one end of the world's axis to the other, so every crest lies along a parallel,
// and only at the two ends, where it comes from everywhere at once, does the sand stand up in a star.
import { dry, drop, paint, skin, hex, mix } from '../kit.js';
const SETS = [      // all of them gold and black: honey, amber, straw
  { g0: '#A97634', g1: '#C9954C', sand: '#C98F3E', rock: '#6E4F34', sky: '#789EC2', fog: '#E3BE84' },
  { g0: '#A0632E', g1: '#C08045', sand: '#C27A38', rock: '#643F2B', sky: '#879EBC', fog: '#E2AC78' },
  { g0: '#AE8C48', g1: '#CDAE6A', sand: '#CFA354', rock: '#75603F', sky: '#709FB8', fog: '#E4CD96' },
];
export function dress(w, rng) {
  drop(dry(w), 'edges', 'great', 'cap', 'shape'); const L = w.land, A = w.air; w.life = 0.12; w.wet = 0.12; w.heat = 0.6;
  L.forms = L.forms.map(() => 0); L.range = rng.range(0.4, 0.55); L.craters = 0; L.snow = 3000; L.rough = Math.min(L.rough, 0.8); L.sheet = 20; L.mirror = 0.05; L.wave = 0.002;      // the pools: one level for all, and own.js cuts their basins down to it. Oil: black underfoot, a mirror further out, and nothing moves on it
  A.falls = 'dust'; A.wind = Math.max(A.wind, 0.5); A.windDir = rng.chance(0.5) ? Math.PI / 2 : -Math.PI / 2; A.cloud *= 0.25; A.storm *= 0.3; A.aurora *= 0.4; A.see = Math.round(rng.range(20000, 30000)); A.haze = 0.16; A.valley = 0.1; A.fogTop = rng.range(60, 110); A.density = 1;
  const set = SETS[rng.int(0, 2)]; paint(w, set, 0.08); paint(w, { water: '#050403', bark: '#4A3B2C', f0: '#6B6240', f1: '#8C7C4C', f2: '#2E1A26' }, 0.06); w.pal.g2 = mix(hex('#33241A'), w.pal.rock, 0.25); skin(w, 0.86);
  // len, deep: from crest to crest, and how high. sign: which way the wind blows along the axis. bone: what the dead are made of by now
  L.own = { kind: 'blackwell', sign: Math.sign(A.windDir), len: rng.range(300, 430), deep: rng.range(48, 72), pool: 500, lone: rng.range(330, 420), arms: rng.int(4, 6), bone: mix(hex('#DDD0B2'), w.pal.sand, rng.range(0.05, 0.22)), clay: mix(hex('#D8C3A0'), w.pal.sand, 0.25) };
}
