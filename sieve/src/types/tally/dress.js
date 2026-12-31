// Tally: a plain ruled with straight grooves. Something counted this world, and how long ago that was decides the rest: young ones are dark and cut deep under a sky
// without a grain in it, old ones pale, worn and dusty. The lines are the same distance apart on every one of them
import { dead, dry, drop, skin, hex, mix, lerp, clamp } from '../kit.js';
export function dress(w, rng) {
  const L = w.land, A = w.air, age = clamp(rng.next() * 1.1 - 0.05, 0, 1);
  drop(dry(dead(w)), 'shape', 'great', 'cap'); w.wet = 0.04; L.forms = L.forms.map(() => 0); L.range = 0; L.craters = 0; L.snow = 1400; L.relief = lerp(0.6, 0.95, rng.next()); L.rough = lerp(0.7, 1, age);      // no hills of the natures: the plain is one plain, and own.js digs its own craters, none on the poles
  Object.assign(A, { density: lerp(0.02, 0.045, age), see: 150000, fogness: 0, haze: lerp(0, 0.15, age), valley: 0, fogTop: 8, falls: 'none', cloud: 0, storm: 0, aurora: 0, wind: 0.05 });
  const at = (a, b) => mix(hex(a), hex(b), age), set = { g0: at('#5E5C58', '#91866F'), g1: at('#77746E', '#B3A588'), rock: at('#3D3C3A', '#665B4C'), sand: at('#85827B', '#BDAF96') }; for (const q in set) w.pal[q] = mix(set[q], w.pal[q], 0.14); w.pal.g2 = mix(at('#1C1C1F', '#352F2A'), w.pal.g0, 0.08); w.pal.fog = mix(hex('#8E8A84'), w.pal.sky, 0.25); w.pal.sky = mix(w.pal.sky, hex('#5E7C9C'), 0.5);
  skin(w, 1);
  const count = Math.round(Math.PI * w.radius / 64 / 2) * 2, seed = rng.u32();      // 64 m, and a whole number of them from pole to pole
  L.own = { kind: 'tally', count, seed, age, deep: lerp(5, 3.4, age), rim: lerp(1, 0.92, age), swell: lerp(16, 26, rng.next()), aside: lerp(0.3, 0.42, rng.next()), hides: ['plated', 'crystal', 'dark'], beasts: 0.3 };
  // the one thing here that is no line: a wall, long and level, that somebody set across them
  const g = [Math.cos(L.grain), Math.sin(L.grain * 1.7) * 0.6, Math.sin(L.grain)];      /* the axis of the lines, as in planet/terrain.js */
  const places = Array.from({ length: 24 }, () => { const y = rng.range(-0.94, 0.94), a = rng.next() * Math.PI * 2, l = Math.sqrt(1 - y * y); return [Math.cos(a) * l, y, Math.sin(a) * l]; }).filter((d) => Math.abs(d[0] * g[0] + d[1] * g[1] + d[2] * g[2]) < Math.cos(4700 / w.radius) * Math.hypot(...g));      // never on a pole of the lines
  L.great = { kind: 'wall', count: rng.int(4, 6), at: places, wide: rng.range(1300, 2300), tall: rng.range(170, 300), thick: rng.range(24, 36), gap: rng.range(26, 50) };
}
