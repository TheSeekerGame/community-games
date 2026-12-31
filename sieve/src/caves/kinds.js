// What sort of cave each one is, and what all the caves of a world have in common. Pure.
//   styleOf(world) -> { large, small: [[kind, weight]], rock, moods: [three of MOODS], lush, water (how often there are lakes) }      no two worlds have the same: two or three sorts are usual there, the others are rare
//   kindOf(world, seed, small) -> kind        the sort of one cave
//   carve[kind](c) -> plan of its rooms       c: the tools plan.js gives (see draw there): r, rooms, ways, grow(), run(), seat(), first, depth
// Sorts:  warren  small rooms, narrow ways     gallery  one large hall after another     vault  one enormous space, entered high up, a ledge leads down round its wall
//         rift    a deep narrow gorge          tube     one long round tunnel            well   a shaft with a way winding down it      comb  very many small round rooms, joined everywhere
// On worlds with an idea of their own (deep.js) also:  grid  halls at right angles     hub  one hall and ways out of it all round     stair  a way that winds down through the rock     string  rooms like beads, one behind another     meander  long halls side by side, there and back
// Small:  warren, den (one round hall), slit (a short gorge), burrow (a short tunnel)
import { Rng, hash2, unit } from '../core/hash.js';
import { lerp } from '../core/math.js';
import { deepOf } from './deep.js';
import { beatOf } from '../universe/idea.js';

export const LARGE = ['warren', 'gallery', 'vault', 'rift', 'tube', 'well', 'comb'], SMALL = ['warren', 'den', 'slit', 'burrow'];
export const ROCKS = ['worn', 'shelf', 'smooth', 'cells', 'columns', 'folds'];      // how the stone of a world breaks: build.js
export const MOODS = ['caps', 'glass', 'ribs', 'drops', 'pipes', 'webs'];            // what a cave is dressed with: decor.js
const memo = new WeakMap();
export function styleOf(world) {
  let s = memo.get(world); if (s) return s; const r = new Rng(hash2(world.seed, 0x57e1), 'cave style'), deal = (L, n) => { const a = L.slice(), o = []; while (o.length < n && a.length) o.push(a.splice(r.int(0, a.length - 1), 1)[0]); return o; };
  const own = deal(LARGE.filter((k) => k !== 'vault'), 3), two = deal(SMALL, 2); s = { large: LARGE.map((k) => [k, k === 'vault' ? 3 : own[0] === k ? 5 : own[1] === k ? 3 : own[2] === k ? 1.6 : 0.3]), small: SMALL.map((k) => [k, two[0] === k ? 4 : two[1] === k ? 2 : 0.5]), rock: r.pick(ROCKS), moods: deal(MOODS, 3), lush: r.range(0.55, 1.3), own, water: 0.55 };
  // and it goes with what the world is like above: crystal under the cold ones, chimneys under the hot, dripping stone and more lakes under the wet
  { const h = world.heat ?? 0, w = world.wet ?? 0.4, m = h < -0.25 ? 'glass' : h > 0.4 ? 'pipes' : w > 0.6 ? 'drops' : null; if (m) s.moods = [m, ...s.moods.filter((x) => x !== m)].slice(0, 3); s.water = Math.min(0.95, 0.2 + w); if (world.kind === 'moon') { s.water = 0.12; s.lush *= 0.7; } }      // an enormous one is to be found on every world
  { const D = deepOf(world); if (D) { s.large = D.ways.large; s.small = D.ways.small; s.deep = D; } } memo.set(world, s); return s;
}
// the same for a cave of a family (families.js): its layouts and rocks from the row, which of them is usual here from the world
const other = new WeakMap();
export function styleFor(world, row) {
  if (row.key === 'living') return styleOf(world); let M = other.get(world); if (!M) other.set(world, M = {}); let s = M[row.key]; if (s) return s; const r = new Rng(hash2(world.seed, 0x57e1), `cave style ${row.key}`), list = (o) => { const L = Object.entries(o).map(([k, v]) => [k, v.w ?? 1]); if (L.length > 1) L[r.int(0, L.length - 1)][1] *= 2; return L; };
  return (M[row.key] = { large: list(row.shape.large), small: list(row.shape.small), rock: r.pick(row.rock.breaks), moods: [row.key, row.key, row.key], lush: 0, own: [], water: row.liquid.chance });
}
export function kindOf(world, seed, small, row = null) { const L = (row ? styleFor(world, row) : styleOf(world))[small ? 'small' : 'large']; let n = 0; for (const x of L) n += x[1]; n *= unit(hash2(seed, 0x91d)); for (const x of L) if ((n -= x[1]) <= 0) return x[0]; return L[0][0]; }

const chain = (c, n, hall, step) => { let at = c.first, turn = -c.side; const main = [c.first]; for (let i = 0; i < n; i++) { const q = step(at, turn, i === n - 1, i); if (!q) continue; main.push(q); at = q; turn = c.r.chance(0.7) ? -turn : turn; } return { main, at }; };
const pockets = (c, main, n) => { for (let i = 0; i < n; i++) { const q = main[(i + 1) % main.length]; c.grow(q, (q.a || 0) + c.r.sign() * c.r.range(1.1, 1.9), 0.7, [6, 14], c.r.range(3.4, 5.4), c.r.range(3.4, 5), 'pocket'); } };
const nest = (c, at) => c.grow(at, (at.a || 0) + c.r.range(-0.8, 0.8), 1.2, [9, 15], c.r.range(5, 6.5), c.r.range(4.5, 6), 'nest') || at;
export const carve = {
  warren(c) {
    const { r, grow } = c, { main, at } = chain(c, r.int(3, 4), 1, (at, turn, hall) => grow(at, at.a + turn * r.range(0.15, 0.95), 0.9, hall ? [9, 14] : [10, 18], hall ? r.range(13, 17) : r.range(5.5, 9), hall ? r.range(11, 15) : r.range(5, 8.5), hall ? 'hall' : 'room') || grow(at, at.a - turn * 0.6, 2.4, [8, 16], hall ? 10 : 5, hall ? 8.5 : 4.6, hall ? 'hall' : 'room'));
    const end = nest(c, at); pockets(c, main, r.int(3, 5)); c.loops(1, 0.75); return { end, full: c.rooms.length >= (c.small ? 5 : 7) && c.rooms.some((q) => q.k === 'hall') };
  },
  gallery(c) {
    const { r, grow } = c, o = { w: [3.2, 4.6], hk: 1.55 }, { main, at } = chain(c, r.int(4, 5), 1, (at, turn, last) => grow(at, at.a + turn * r.range(0.2, 1), 0.9, [7, 13], last ? r.range(17, 22) : r.range(11, 16), last ? r.range(14, 19) : r.range(9, 15), last ? 'hall' : 'room', o) || grow(at, at.a - turn * 0.6, 2.6, [6, 13], 10, 9, last ? 'hall' : 'room', o));
    const end = nest(c, at); pockets(c, main, r.int(2, 4)); c.loops(1, 0.6); for (const q of main) if (q.r > 10) q.hill = r.range(0.6, 1.2); return { end, full: main.length >= 4 && main.some((q) => q.r > 13) };
  },
  comb(c) {
    const { r, grow, rooms } = c; for (let t = 0; t < 90 && rooms.length < 20; t++) { const q = r.pick(rooms), k = grow(q, r.next() * 6.2832, 1.2, [2.2, 6], r.range(3.8, 6), r.range(3.8, 6), 'room', { w: [1.8, 2.3], hk: 1.65, tries: 4 }); void k; }
    let end = c.first; for (const q of rooms) if (Math.hypot(q.x, q.z) > Math.hypot(end.x, end.z)) end = q; end.k = 'nest'; c.loops(7, 1); return { end, full: rooms.length >= 13 };
  },
  // a tunnel: long pieces, each a little turned. bend: always the same way round, so that it winds
  tube(c) {
    const { r, run } = c; let at = c.first, a = at.a, bend = r.sign() * r.range(0.12, 0.4); const main = [at], w = c.small ? r.range(3.4, 4.4) : r.range(5, 6.6), h = w * r.range(1.45, 1.65); for (let i = 0, n = c.small ? 4 : r.int(7, 10); i < n; i++) { a += bend + r.range(-0.2, 0.2); if (r.chance(0.2)) bend = -bend; const q = run(at, a, c.small ? r.range(11, 15) : r.range(17, 24), w * r.range(0.9, 1.1), h, w + r.range(0.6, 1.6)); if (!q) { a -= bend * 3; continue; } main.push(q); at = q; a = q.a; }
    const end = c.small ? at : c.grow(at, a, 1.4, [6, 12], r.range(11, 15), r.range(9, 13), 'hall', { w: [w * 0.6, w * 0.75], hk: 1.5 }) || at; pockets(c, main, c.small ? 2 : r.int(3, 5)); return { end, full: main.length >= (c.small ? 4 : 7) };
  },
  burrow(c) { return carve.tube(c); },
  // a gorge: narrow, and higher than one can see. Stone lies across it here and there
  rift(c) {
    const { r, run } = c; let at = c.first, a = at.a, turn = r.sign(); const main = [at], tall = c.small ? r.range(9, 13) : r.range(17, 27); for (let i = 0, n = c.small ? 3 : r.int(5, 8); i < n; i++) { const w = c.small ? r.range(2.6, 3.6) : r.range(3, 5.2), q = run(at, a + turn * r.range(0.25, 0.85), c.small ? r.range(11, 16) : r.range(16, 26), w, tall * r.range(0.85, 1.1), w + r.range(1, 3.2), c.small ? 7 : 11); turn = r.chance(0.75) ? -turn : turn; if (!q) continue; main.push(q); at = q; a = q.a; const p = q.up, s = r.range(0.35, 0.7), nx = Math.cos(q.a), nz = -Math.sin(q.a), y = lerp(p.y, q.y, s) + r.range(5.5, Math.max(6, tall * 0.55)), x = lerp(p.x, q.x, s), z = lerp(p.z, q.z, s), l = w + 3; if (r.chance(0.6)) c.beams.push({ a: { x: x - nx * l, y: y + r.range(-1.5, 1.5), z: z - nz * l }, b: { x: x + nx * l, y: y + r.range(-1.5, 1.5), z: z + nz * l }, r: r.range(0.7, 1.5) }); }
    const end = c.small ? at : c.grow(at, a, 1.6, [6, 13], r.range(10, 14), r.range(9, 14), 'hall') || at; pockets(c, main, c.small ? 2 : r.int(3, 5)); return { end, full: main.length >= (c.small ? 3 : 5) };
  },
  slit(c) { return carve.rift(c); },
  den(c) { const { r, grow } = c, q = grow(c.first, c.first.a, 1.6, [6, 11], r.range(11, 14.5), r.range(9, 12.5), 'hall') || grow(c.first, c.first.a, 3, [5, 11], 9, 8, 'hall'); if (!q) return { end: c.first, full: false }; const end = nest(c, q); pockets(c, [c.first, q, q], 3); return { end, full: c.rooms.length >= 4 }; },
  // one enormous space. One comes out high up in its wall and sees all of it; a ledge goes down round the wall
  vault(c) {
    const { r, first, way, seat, rooms } = c; for (let n = 0; n < 26; n++) {
      const R = lerp(47, 27, n / 25) * r.range(0.93, 1.05), h = R * r.range(0.62, 0.8), a = (first.a || 0) + (r.next() - 0.5) * (1.6 + n * 0.12), L = first.r + r.range(11, 21), d = L + R * 0.8, x = first.x + Math.sin(a) * d, z = first.z + Math.cos(a) * d; if (Math.hypot(x, z) > 118 || z - R < 12) continue;
      const steep = r.range(0.16, 0.42), ye = first.y - (L - first.r) * steep, F = Math.min(seat(x, z, R, h), ye - r.range(6, Math.max(7, h * 0.4))), up = ye - F; if (F < -c.depth || up > h * 0.5) continue;
      const rl = R * 0.8, t0 = Math.atan2(first.x - x, first.z - z), s = r.sign(), m = Math.max(3, Math.ceil(up / 0.3 / 7)), da = up / 0.29 / m / rl; if (m * da > 5) continue; const at = (i) => ({ x: x + Math.sin(t0 + s * da * i) * rl, y: ye - up * i / m, z: z + Math.cos(t0 + s * da * i) * rl }), E = at(0), sa = first.r * 0.85, l = L; if (!c.over(E.x, E.y, E.z, 2.4, 4.4) || !c.over((E.x + first.x) / 2, (E.y + first.y) / 2, (E.z + first.z) / 2, 2.4, 4.4)) continue;
      way(first, E, 2.5, 4.4, { t0: sa / l, t1: 1 }); let p = E; for (let i = 1; i <= m; i++) { const q = at(i); way(p, q, 2.3, 4.6, { solid: true, ledge: true }); p = q; } const q = { x, y: F, z, r: R, h, k: 'hall', a, up: null, lobes: [], hill: r.range(0.9, 1.7) }; rooms.push(q); way(p, q, 2.2, 4, {});
      // under it, over it: a few more, which start at its wall
      for (let i = 0, k = r.int(3, 5); i < k; i++) c.grow(q, r.next() * 6.2832, 0.8, [7, 14], r.range(4.5, 8), r.range(4.5, 7.5), i ? 'pocket' : 'room', { tries: 10 }); let end = q; for (const o of rooms) if (o.up === q && (end === q || o.y < end.y)) end = o; if (end !== q) end = c.grow(end, end.a, 1.6, [7, 13], r.range(5, 7), r.range(4.5, 6), 'nest') || end;
      for (let i = 0, k = r.int(0, 3); i < k; i++) { const b = r.next() * 6.2832, e = b + r.range(1.2, 2.4), y = F + h * r.range(0.36, 0.6); c.beams.push({ a: { x: x + Math.sin(b) * R * 1.1, y, z: z + Math.cos(b) * R * 1.1 }, b: { x: x + Math.sin(e) * R * 1.1, y: y + r.range(-5, 5), z: z + Math.cos(e) * R * 1.1 }, r: r.range(1.4, 2.8) }); }
      return { end, full: true };
    } return { end: first, full: false };
  },
  // ---- what follows is there only on worlds with an idea of their own. c.axis: the way its pattern runs, c.beat its rhythm: how large the k-th hall is
  grid(c) {
    const { r, grow } = c, Q = Math.PI / 2, sq = (a) => c.axis + Math.round((a - c.axis) / Q) * Q, o = { w: [2.3, 3.4], hk: 1.6, tries: 7, bow: 0 }, size = (k, last) => (last ? r.range(14, 18) : 5.5 + 8 * beatOf(c.beat, k)); let at = c.first, a = sq(at.a), k = 0; const main = [at], n = r.int(5, 8); for (let t = 0; t < 40 && main.length <= n; t++) { const last = main.length === n, s = size(k, last), q = grow(at, a + [0, 1, -1, 1, -1][r.weighted([3, 2, 2, 0, 0])] * Q, 0.03, [4, 11], s, s * 0.78 + 1, last ? 'hall' : 'room', o); if (!q) { if (t % 5 === 4) at = r.pick(main); continue; } q.a = sq(q.a); main.push(q); at = q; a = q.a; k++; }
    for (let i = 0; i < 5; i++) { const q = main[1 + i % (main.length - 1 || 1)]; if (q) grow(q, q.a + r.sign() * Q, 0.03, [4, 10], r.range(3.8, 6), r.range(3.8, 5.6), 'pocket', o); } if (!c.rooms.some((q) => q.k === 'hall')) { let b = main[main.length - 1]; for (const q of main) if (q.r > b.r) b = q; b.k = 'hall'; } const end = nest(c, at); c.loops(2, 0.7); return { end, full: main.length >= 5 };
  },
  hub(c) {
    const { r, grow } = c, R = r.range(15, 20), q = grow(c.first, c.first.a, 0.9, [7, 14], R, R * 0.8, 'hall') || grow(c.first, c.first.a, 2.6, [6, 14], 12, 10, 'hall'); if (!q) return { end: c.first, full: false }; const n = r.int(5, 8), o = { w: [2.2, 3], hk: 1.7, tries: 6, bow: 0 }; let end = q, far = 0; for (let i = 1; i < n; i++) { const a = q.a + Math.PI + i / n * 6.2832, s = 4 + 5 * beatOf(c.beat, i), p = grow(q, a, 0.12, [9, 17], s, s * 0.85 + 0.8, 'room', o); if (!p) continue; const e = r.chance(0.6) ? grow(p, a, 0.3, [6, 13], r.range(4.5, 8), r.range(4.5, 7), 'pocket', o) || p : p, d = Math.hypot(e.x - q.x, e.z - q.z); if (d > far) { far = d; end = e; } } end.k = end === q ? 'hall' : 'nest'; return { end, full: c.rooms.length >= 6 };
  },
  string(c) {
    const { r, grow } = c, n = r.int(6, 9), bend = r.range(-0.35, 0.35), o = { w: [2.1, 3], hk: 1.7, bow: 0.4 }, main = [c.first]; let at = c.first, big = null; for (let i = 0; i < n; i++) { const s = 4.4 + 11 * beatOf(c.beat, i), q = grow(at, at.a + bend, 0.5, [1.8, 4.5], s, s * 0.85, 'room', o) || grow(at, at.a - bend * 2, 1.8, [1.8, 6], s * 0.7, s * 0.6 + 1, 'room', o); if (!q) continue; main.push(q); at = q; if (!big || q.r > big.r) big = q; } if (big) big.k = 'hall'; const end = nest(c, at); pockets(c, main, 2); return { end, full: main.length >= 6 };
  },
  // long halls side by side, there and back, and every wall between them runs as the pattern of the world does
  meander(c) {
    const { r, run } = c, Q = Math.PI / 2, side = r.sign(), base = c.axis + Q + (Math.cos(c.first.a - c.axis - Q) < 0 ? Math.PI : 0), w = r.range(3.4, 4.8), h = r.range(8, 13), main = [c.first]; let at = c.first, n = 0; for (let i = 0; i < 9; i++) { const long = i % 2 === 0, a = long ? base + (i % 4 === 2 ? Math.PI : 0) : base + side * Q, q = run(at, a, long ? r.range(28, 44) : w * 2 + r.range(5, 9), w, h * (0.7 + 0.5 * beatOf(c.beat, i >> 1)), w + 0.6, 4.5); if (!q) { if (++n > 2) break; continue; } main.push(q); at = q; }
    const end = c.grow(at, at.a, 2, [6, 12], r.range(12, 16), r.range(9, 13), 'hall') || at; pockets(c, main, 3); return { end, full: main.length >= 5 };
  },
  // it winds down through the rock, two or three times round, and at the foot of it is a hall
  stair(c) {
    const { r, first, way, rooms, over } = c; for (let n = 0; n < 24; n++) {
      const rl = r.range(8, 13) * (1 - n * 0.012), a = (first.a || 0) + (r.next() - 0.5) * (1.4 + n * 0.12), L = first.r + r.range(6, 12), d = L + rl, x = first.x + Math.sin(a) * d, z = first.z + Math.cos(a) * d; if (Math.hypot(x, z) > 116 || z - rl < 12) continue; const ye = first.y - (L - first.r) * 0.2, grade = r.range(0.24, 0.31), each = grade * rl * 6.2832; if (each < 10) continue; const down = Math.min(c.depth + ye - 1, each * r.range(1.6, 3)); if (down < 15) continue; const h = Math.min(6.4, each - 6), m = Math.ceil(down / grade / 5), da = down / grade / m / rl, t0 = Math.atan2(first.x - x, first.z - z), s = r.sign(), at = (i) => ({ x: x + Math.sin(t0 + s * da * i) * rl, y: ye - down * i / m, z: z + Math.cos(t0 + s * da * i) * rl, a: t0 + s * da * i + s * Math.PI / 2, r: 2.8 }); let ok = true; for (let i = 0; i <= m && ok; i += 2) { const q = at(i); ok = over(q.x, q.y, q.z, 3, h + 1); } if (!ok) continue;
      const E = at(0); way(first, E, 2.5, h, { t0: first.r * 0.85 / L, t1: 1 }); const steps = [E]; let p = E; for (let i = 1; i <= m; i++) { const q = at(i); way(p, q, 2.7, h, { ledge: true }); steps.push(q); p = q; } for (let i = 4; i < m - 1; i += r.int(4, 6)) c.grow(steps[i], steps[i].a - s * Math.PI / 2, 0.6, [5, 11], r.range(4, 7), r.range(4, 6.5), 'pocket', { tries: 6 });
      const q = c.grow(p, p.a, 2.2, [5, 11], r.range(14, 19), r.range(12, 16), 'hall', { w: [2.6, 3.2], hk: 1.6, tries: 20 }); if (!q) { rooms.push({ ...p, r: 5, h: 5, k: 'hall', up: first, lobes: [] }); return { end: rooms[rooms.length - 1], full: false }; } let end = q; for (let i = 0; i < 3; i++) { const o = c.grow(q, r.next() * 6.2832, 1.2, [6, 12], r.range(5, 8), r.range(5, 7), 'room', { tries: 8 }); if (o) end = o; } return { end: end === q ? q : nest(c, end), full: true };
    } return { end: first, full: false };
  },
  // a shaft, and a way winding down along its wall. Rooms open off it at every height
  well(c) {
    const { r, first, way, rooms } = c; for (let n = 0; n < 24; n++) {
      const R = lerp(16, 12, n / 23) * r.range(0.95, 1.05), a = (first.a || 0) + (r.next() - 0.5) * (1.4 + n * 0.12), L = first.r + r.range(8, 14), rl = R * 0.72, d = L + rl, x = first.x + Math.sin(a) * d, z = first.z + Math.cos(a) * d; if (Math.hypot(x, z) > 120 || z - R < 12) continue; const ye = first.y - (L - first.r) * 0.2, down = Math.min(c.depth + ye, r.range(24, 38)); if (down < 17) continue; const F = ye - down, h = down + r.range(7, 10); if (!c.over(x, F, z, R * 0.8, h)) continue;
      const t0 = Math.atan2(first.x - x, first.z - z), s = r.sign(), m = Math.ceil(down / 0.29 / 5), da = down / 0.29 / m / rl, at = (i) => ({ x: x + Math.sin(t0 + s * da * i) * rl, y: ye - down * i / m, z: z + Math.cos(t0 + s * da * i) * rl, a: t0 + s * da * i, r: 2.6 }), E = at(0); way(first, E, 2.4, 4.2, { t0: first.r * 0.85 / L, t1: 1 }); const steps = [E]; let p = E; for (let i = 1; i <= m; i++) { const q = at(i); way(p, q, 2, 4.2, { ledge: true }); steps.push(q); p = q; }
      const q = { x, y: F, z, r: R, h, k: 'hall', a, up: null, lobes: [], shaft: true }; rooms.push(q); way(p, q, 2, 3.6, {}); for (let i = 3; i < m - 1; i += r.int(3, 5)) c.grow(steps[i], steps[i].a, 0.7, [R * 0.28 + 4, R * 0.28 + 10], r.range(4, 7), r.range(4, 6.5), 'pocket', { tries: 6 }); let end = q; for (let i = 0; i < 3; i++) { const o = c.grow(q, r.next() * 6.2832, 1.2, [6, 12], r.range(6, 10), r.range(5.5, 9), 'room', { tries: 10 }); if (o) end = o; } end = end === q ? q : nest(c, end); return { end, full: rooms.length >= 5 };
    } return { end: first, full: false };
  },
};
