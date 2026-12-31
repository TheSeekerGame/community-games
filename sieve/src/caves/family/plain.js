// A plain walkable cave, for a family whose own is not made yet: some rooms, one large hall, one behind it. And small helpers any family may use. Pure.
//   rooms(c, { lake, n, wide }) -> what a carve gives back      few(c) the same for the small ones      ores(make, world) four finds that keep a player going
//   lakeIn(q, kind, o) -> a liquid in a hall, with a hollow for it and a beach all round
import { mix, shift } from '../../core/color.js';

// q becomes a hall with a level lake in the middle: edge how far the shore goes in (0..1 of its radius), deep how deep it is, bed how much of it is level
export function lakeIn(q, kind, { edge = 0.78, bed = 0.25, deep = 2.4, dry = 0.35, ...more } = {}) { q.flat = 0.35; q.bowl = { r: q.r * edge, flat: q.r * edge * bed, depth: deep + dry }; return { kind, x: q.x, z: q.z, y: q.y - dry, r: q.r * edge, deep, top: q.h * 0.8, ...more }; }
export function rooms(c, { lake = null, n = 3, hall = [14.5, 17.5], high = [11, 14] } = {}) {
  const { r, grow } = c; let at = c.first, turn = -c.side; const main = [at];
  for (let i = 0; i < n; i++) { const last = i === n - 1, go = (a, w, k) => grow(at, a, w, last ? [9, 14] : [9, 16], (last ? r.range(...hall) : r.range(6, 9)) * k, (last ? r.range(...high) : r.range(5, 7)) * k, last ? 'hall' : 'room'), q = go(at.a + turn * r.range(0.2, 0.9), 0.9, 1) || go(at.a - turn * 0.6, 2.4, 0.95); if (!q) continue; main.push(q); at = q; turn = -turn; }
  const big = main.find((q) => q.k === 'hall'), liquids = big && lake ? [lakeIn(big, lake)] : [], end = (big && grow(big, big.a, 1.6, [8, 14], r.range(5, 6.5), r.range(4.5, 6), 'nest')) || at;
  for (let i = 0; i < 3; i++) { const q = main[(i + 1) % main.length]; grow(q, q.a + r.sign() * r.range(1.1, 1.9), 0.7, [6, 13], r.range(3.6, 5), r.range(3.6, 4.8), 'pocket'); }
  return { end, liquids, full: !!big && big.r >= 13 && c.rooms.length >= 6 };
}
export function few(c) { const { r, grow } = c, q = grow(c.first, c.first.a, 1.6, [6, 11], r.range(8, 11), r.range(7, 9), 'hall') || grow(c.first, c.first.a, 3, [5, 11], 7, 6, 'hall'); if (!q) return { end: c.first, full: false }; const end = grow(q, q.a, 1.4, [7, 13], r.range(4.5, 6), r.range(4, 5.5), 'nest') || q; grow(q, q.a + r.sign() * 1.5, 0.8, [6, 12], 4.4, 4.2, 'pocket'); return { end, full: c.rooms.length >= 3 }; }
// shapes of today (like), in the colour of the rock: metal, something hard, something clear, something light
export function ores(make, world) {
  const rock = world.pal.rock, dark = shift(rock, { l: -0.12, c: 0.6 }), pale = [0.62, 0.60, 0.56], C = (a, b, glow = dark) => ({ a, b, bark: dark, glow });
  return [
    make('metal', { name: 'plain iron', role: 'stone', props: { hard: 4, light: 0, springy: 3, live: 0, clear: 0 }, like: 'ore', size: 1.4, band: 3, loot: 4, ore: true, colors: C(dark, mix(rock, pale, 0.5)) }),
    make('hard', { name: 'fast stone', role: 'stone', props: { hard: 5, light: 1, springy: 0, live: 0, clear: 1 }, like: 'eggs', size: 0.6, band: 1, loot: 3, loose: true, colors: C(pale, mix(pale, rock, 0.3)) }),
    make('clear', { name: 'still glass', role: 'crystal', props: { hard: 3, light: 2, springy: 0, live: 0, clear: 5 }, like: 'glass', size: 1.4, band: 2, loot: 3, colors: C(mix(rock, pale, 0.6), pale) }),
    make('light', { name: 'thin shale', role: 'crystal', props: { hard: 1, light: 5, springy: 3, live: 0, clear: 2 }, like: 'amber', size: 0.6, band: 1, loot: 2, colors: C(mix(rock, pale, 0.4), pale) }),
  ];
}
