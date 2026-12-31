// Plains of clear ice a little above a deep sea. The one cause of all that is here: the sea still moves under a lid that froze in one night
import { drop, paint, skin, hex } from '../kit.js';
export function dress(w, rng) {
  drop(w, 'edges', 'shape', 'great', 'cap'); const L = w.land, A = w.air; w.life = 0.1; w.heat = -0.8; w.wet = 0.45;
  L.form = 0; L.forms = L.forms.map(() => 0); L.range = 1; L.relief = rng.range(0.85, 1.05); L.rough = rng.range(0.5, 0.75); L.sea = rng.range(-10, 30); L.shore = { ice: 1, foam: 0.15, glow: 0 }; L.snow = 210;
  A.falls = 'snow'; A.aurora = 1; A.cloud = rng.range(0.12, 0.34); A.fogness = rng.range(0.05, 0.2); A.see = Math.round(rng.range(5200, 8200)); A.haze = 0.3; A.valley = 0.15; A.wind = rng.range(0.35, 0.65); A.storm = 0;
  paint(w, { g0: '#A9C8D0', g1: '#D3E4E8', rock: '#5E7F90', sand: '#C4DCE2', water: '#0B3344', snow: '#E4EEF2', sky: '#62B2CC', fog: '#B2D8DE', f0: '#7F9C97', f1: '#B9D6D0', bark: '#5D7076', accent: '#6FE0D0', accent2: '#A9B8FF' }, 0.1); w.pal.g2 = hex('#17566B'); skin(w, 0.86);
  // mouth: caves open low, at the edge of a lifted plate, so that their halls lie under the plain with the sea in them (caves/plan.js). eyes: on about one planet in three nothing large was under it
  L.own = { kind: 'underglass', mouth: [4.5, 13.5], plate: rng.range(600, 780), drift: rng.range(-0.12, 0.16), deep: rng.range(36, 46), eyes: rng.chance(0.7) ? 1 : 0, seed: rng.u32() };
}
