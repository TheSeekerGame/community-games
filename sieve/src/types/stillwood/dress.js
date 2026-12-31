// Stillwood: a whole forest turned to stone without one leaf, by one blow that came down over one place. Ash-white light, grey stone, and the last brown there is inside the trunks (pal.wood)
import { dead, dry, drop, paint, skin, hex, mix } from '../kit.js';
export function dress(w, rng) {
  drop(dry(dead(w)), 'shape', 'great', 'cap'); w.wet = 0.15; const L = w.land, A = w.air; L.form = rng.range(0.42, 0.6); L.range = rng.range(0.3, 0.5); L.rough *= 0.8; L.snow = 1500;
  paint(w, { g0: '#6B6760', g1: '#827E76', rock: '#5B5955', sand: '#A9A59B', bark: '#645F58', f0: '#A8A79C', f1: '#96958C', f2: '#8A8A80', water: '#6B7172', sky: '#C6C9C9', fog: '#CDCDC8' }, 0.1);
  w.pal.g2 = mix(hex('#D6D2C8'), w.pal.sand, 0.15); w.pal.wood = mix(hex(rng.pick(['#8A6048', '#925544', '#7F5F4A', '#7A5B52'])), w.pal.accent, 0.12); skin(w, 0.95);
  A.falls = 'ash'; A.storm = 0; A.aurora = 0; A.wind = 0.05; A.cloud = rng.range(0.46, 0.56); A.see = rng.range(1900, 2500); A.valley = Math.min(A.valley ?? 0.2, 0.2);
  L.own = { kind: 'stillwood', tree: rng.chance(0.67), hills: rng.range(0.8, 1.2) };
}
