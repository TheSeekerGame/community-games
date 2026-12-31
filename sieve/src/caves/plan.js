// Where the caves are, and the shape of one: pure functions of the world, the same for everybody.
//
//   cavesNear(world, dir, meters, most) -> [site]       site { id, dir, yaw, alt, seed, F (axes), drop, reach (small ones: how far in it goes) }.  Looking for a site takes a fifth of a ms: at most `most` new ones a call
//     Two nets of them: the large ones, K, one try in 700 m; and small ones, J, between those, so that there is one within a short walk nearly everywhere. A J is never near a K, another J, a ruin or a landmark
//   realOf(site, T) -> can it be made at all? Some hills have no room for one: those are no caves, on no map (some ms the first time, kept in site.ok)
//   planOf(site, T) -> plan      the skeleton: rooms and the ways between them, in the cave's own frame. What sort of cave it is, and how that one is laid out: kinds.js
//   frameOf(site, R): x y z -> the world and back. y is the height over the mouth (along the radius), z goes in, x to the side
//
// A cave of a family (families.js) is laid out by its own carve, family/<key>/carve.js; its plan has liquids, zones, treasure, beam, heart and centre besides (family/README.md).
//
// A room is { x, y (its floor), z, r, h, k, hill (how uneven), shaft (straight walls) }, a way { a, b, r, h, solid (rock under it all the way down) } between two points with floors of their own. rooms[0] is the first one in. beams: stone lying across.
import { Rng, hash2 } from '../core/hash.js';
import { norm, dot, clamp, lerp, smooth } from '../core/math.js';
import { Cells, landmarksOf, settle, spanOf } from '../ruins/landmarks.js';
import { remaindersOf } from '../ruins/remainders.js';
import { frame } from '../ruins/parts.js';
import { beginAt } from '../game/home-sun.js';
import { Terra } from '../planet/terrain.js';
import { styleFor, kindOf, carve } from './kinds.js';
import { caveOf, partsOf } from './families.js';
import { deepOf, axisOf } from './deep.js';
import { heartOf } from './heart-of.js';

const CLOSE = 340, APART = 170, OFF = 250, REACH = 72;      // the small ones: one try in so many meters; meters between two of them, and from a large one (which goes in up to 160 m); how far in their rooms may lie
export const CELL = 700, ZONE = 12.5, ZONE_Z = 5;            // one try in so many meters; the piece of ground about a mouth that belongs to the cave: how wide, where its middle is
const WAY = { w: [1.9, 2.5], hk: 1.65, tries: 16 };
const memo = new WeakMap(), HOME = { seed: 2907729923, dir: norm([-0.19243, 0.25886, 0.94655]), far: 170 };      // not on top of the place where every journey begins (game/opening.js)
export function cavesOf(world) {
  let c = memo.get(world); if (c) return c; const some = world.kind === 'land' || world.kind === 'moon', T = some ? new Terra(world) : null, cells = (size, tag, k, name) => new Cells(world, size, tag, (id, dir, r) => (some && r.chance(k) ? { dir, r, id: `${name}${id}`, raw: undefined, site: c.news.get(`${name}${id}`) } : null));
  c = { T, far: cells(CELL, 0xca7e, 0.9, 'K'), close: cells(CLOSE, 0xca7f, 0.96, 'J'), marks: new Map(), news: new Map() }; memo.set(world, c); return c;
}
const found = [], round = [], meet = [], away = (a, b, R) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * R;
const large = (world, C, c) => (c.site === undefined ? (c.site = siteOf(world, C.T, c.id, c.dir, c.r)) : c.site), first = (world, C, c) => (c.raw === undefined ? (c.raw = siteOf(world, C.T, c.id, c.dir, c.r, 110, 24, REACH)) : c.raw);
// a small one gives way to whatever else is there
function small(world, C, c) {
  if (c.site !== undefined) return c.site; c.site = null; const s = first(world, C, c), R = world.radius; if (!s) return null; for (const k of C.far.near(s.dir, OFF + 240, round)) { const q = large(world, C, k); if (q && away(q.dir, s.dir, R) < OFF) return null; }
  for (const k of C.close.near(s.dir, APART + 120, round)) { const q = k !== c && first(world, C, k); if (q && q.seed < s.seed && away(q.dir, s.dir, R) < APART) return null; }
  const at = (m, reach) => { let p = C.marks.get(m.id); if (p === undefined) C.marks.set(m.id, p = settle(m, C.T, reach)?.up || m.dir); return p; }; for (const m of remaindersOf(world).near(s.dir, 130, meet)) if (away(at(m, 70), s.dir, R) < 48) return null; for (const m of landmarksOf(world).near(s.dir, 560, meet)) if (away(at(m, 260), s.dir, R) < spanOf(m) + 30) return null; return (c.site = s);
}
export function cavesNear(world, dir, m, most = 1e9, out = []) {
  const C = cavesOf(world), k = Math.cos(Math.min(3, m / world.radius)); out.length = 0; for (const [net, make, more] of [[C.far, large, 270], [C.close, small, 130]]) for (const c of net.near(dir, m + more, found)) { if (c.site === undefined) { if (most-- <= 0) continue; make(world, C, c); } if (c.site && dot(c.site.dir, dir) > k) out.push(c.site); } return out;
}
// everything there is to know about here, worked out in the worker so that nobody waits for it: [[id, site or null]]. told() takes it in on the other side
export function survey(world, dir) {
  const C = cavesOf(world), out = []; for (const [net, make, m] of [[C.close, small, 1350], [C.far, large, 2700]]) for (const c of net.near(dir, m, [])) { const s = make(world, C, c); if (s && (net === C.far || away(s.dir, dir, world.radius) < 1000)) realOf(s, C.T); out.push([c.id, s]); } return out;
}
export function told(world, list) { const C = cavesOf(world); for (const [id, s] of list) { const c = (id[0] === 'J' ? C.close : C.far).cache.get(+id.slice(1)); if (c && c.site === undefined) c.site = s; else if (c?.site && s) c.site.ok ??= s.ok; else if (!c) C.news.set(id, s); } if (C.news.size > 6000) C.news.clear(); }
export const realOf = (site, T) => (site.ok === undefined ? (site.ok = !!planOf(site, T)) : site.ok);
// a slope one can walk up to, dry, with a hill behind it
function siteOf(world, T, id, dir, r, span = 230, tries = 26, reach = 0) {
  const R = world.radius, sea = T.sea, u0 = norm(dir), F0 = frame(u0, 0), seed = hash2(r.u32(), 0x5eed), alt = (x, z, F, u) => T.alt(norm(u.map((c, i) => c + (F.x[i] * x + F.z[i] * z) / R)));
  let best = null, most = 0.2; const [lo, hi] = world.land.own?.mouth || [15, 1e9];      // meters over the sea: no mouth lies lower than lo, and one over hi is taken only where there is hardly another. A type of world may say so (land.own.mouth)
  for (let k = 0; k < tries; k++) {
    const a = r.next() * 6.2832, d = span * Math.sqrt(r.next()), u = norm(u0.map((c, i) => c + (F0.x[i] * Math.cos(a) + F0.z[i] * Math.sin(a)) * d / R)), h = T.alt(u); if ((sea !== null && h < sea + lo) || (world.seed === HOME.seed && Math.acos(Math.min(1, dot(u, world.gen ? norm(beginAt(world).dir) : HOME.dir))) * R < HOME.far)) continue;
    const e = 9, gx = (alt(e, 0, F0, u) - alt(-e, 0, F0, u)) / (2 * e), gz = (alt(0, e, F0, u) - alt(0, -e, F0, u)) / (2 * e), s = Math.hypot(gx, gz); if (s < 0.1 || s > 0.8) continue;
    const F = frame(u, 0), Y = Math.atan2(F0.x.reduce((q, c, i) => q + c * gx * F.x[i], 0) + F0.z.reduce((q, c, i) => q + c * gz * F.x[i], 0), F0.x.reduce((q, c, i) => q + c * gx * F.z[i], 0) + F0.z.reduce((q, c, i) => q + c * gz * F.z[i], 0)), G = frame(u, Y);
    const at = (x, z) => alt(x, z, G, u) - h, front = at(0, -11), in1 = at(0, 14), in2 = at(0, 30), l = at(-9, 4), q = at(9, 4), near = at(0, -5); if (front < -9 || front > 0.8 || in1 < 1.1 || in2 < 1.2 || Math.abs(l - q) > 5 || near > 0.5) continue;
    const good = 1 - Math.abs(s - 0.42) * 1.1 + smooth(3, 16, in2) * 0.7 - Math.abs(l - q) * 0.08 + r.next() * 0.2 - (sea !== null && h > sea + hi ? 0.9 : 0); if (good > most) { most = good; best = { id, dir: u, yaw: Y, alt: h, seed, F: G, drop: sea === null ? 62 : Math.min(62, h - sea - 4) }; if (reach) best.reach = reach; }
    if (most > 1.45) break;
  }
  return best;
}
// from the cave's own numbers to the world, exactly, and back
export function frameOf(site, R) {
  const { x: X, y: U, z: Z } = site.F, L = R + site.alt;
  return { L, X, U, Z,
    out(x, y, z, o = [0, 0, 0]) { for (let i = 0; i < 3; i++) o[i] = U[i] * L + X[i] * x + Z[i] * z; const k = (L + y) / Math.hypot(o[0], o[1], o[2]); o[0] *= k; o[1] *= k; o[2] *= k; return o; },
    in(p, o = [0, 0, 0]) { const d = dot(p, U); if (d <= 0) { o[0] = o[1] = o[2] = 1e9; return o; } const s = L / d; o[0] = dot(p, X) * s; o[2] = dot(p, Z) * s; o[1] = Math.hypot(p[0], p[1], p[2]) - L; return o; },
    dir(x, z, o = [0, 0, 0]) { for (let i = 0; i < 3; i++) o[i] = U[i] * L + X[i] * x + Z[i] * z; const k = 1 / Math.hypot(o[0], o[1], o[2]); o[0] *= k; o[1] *= k; o[2] *= k; return o; } };
}

const STEEP = 0.5;                                          // a slope one can still walk up
const seg2 = (a, b, c, d, under = 0) => {                               // how near two ways come: a few points of each are enough
  let m = 1e9; for (let i = 0; i <= 6; i++) { const t = i / 6, x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t), z = lerp(a.z, b.z, t); for (let j = 0; j <= 6; j++) { const s = j / 6, dx = x - lerp(c.x, d.x, s), h = y - lerp(c.y, d.y, s), dy = (h < 0 ? Math.min(0, h + under) : h) * 1.6, dz = z - lerp(c.z, d.z, s), q = dx * dx + dy * dy + dz * dz; if (q < m) m = q; } } return Math.sqrt(m);
};
// some hills have no room for the first idea: then another, and steeper. If it cannot be the sort it should be, it is a common one
export function planOf(site, T) { if (!site) return null; let best = null; const w = T.world, row = caveOf(w, site), own = site.kind || kindOf(w, site.seed, !!site.reach, row), back = row.key === 'living' ? null : row.shape.back?.[site.reach ? 1 : 0] || own; for (let k = 0; k < 24; k++) { const p = draw(site, T, k, k < 10 ? own : back || (k < 14 ? 'gallery' : 'warren'), row); if (p?.full) return p; if (p && p.rooms.length >= 4 && (!best || p.rooms.length > best.rooms.length)) best = p; } return best; }
function draw(site, T, take, kind, row) {
  const kin = partsOf(row), L_ = kin && (row.shape.large[kind] || row.shape.small[kind] || {});      // null: a cave as they were, and none of what follows may touch it
  const r = new Rng(site.seed + take, 'cave'), fr = frameOf(site, T.R), H = (x, z) => T.alt(fr.dir(x, z)) - site.alt, S = styleFor(T.world, row), mood = S.moods[r.weighted([5, 3, 1.5])], rooms = [], ways = [], beams = [], P = (x, y, z) => ({ x, y, z }), big = kin ? (L_.deep || 32) > 40 : kind === 'vault' || kind === 'well' || kind === 'rift' || kind === 'stair', small = !!site.reach, deep = kin ? null : deepOf(T.world), wide_ = deep ? deep.hall.wide : 1, tall_ = deep ? deep.hall.tall : 1;
  // the way in: down gently, then round a corner, so that the day is lost behind one
  const w0 = r.range(2.3, 2.7), h0 = r.range(3.7, 4.3), fall = 0.27, side = r.sign(), p0 = P(0, -0.05, -1.5), p1 = P(r.range(-0.8, 0.8), -fall * 11, 11), p2 = P(p1.x + side * r.range(2.5, 4), -fall * 17.5, 17); ways.push({ a: p0, b: p1, r: w0, h: h0, mouth: true }, { a: p1, b: p2, r: w0 * 0.92, h: h0 * 0.95 });
  const clear = (a, b, wide, skip) => { for (const w of ways) if (!skip.includes(w.a) && !skip.includes(w.b)) if (seg2(a, b, w.a, w.b, w.solid ? 60 : w.ledge ? 5 : 0) < wide + w.r + (w.ledge ? 2 : 3)) return false; for (const q of rooms) if (!skip.includes(q) && seg2(a, b, q, q) < wide + q.r + 3) return false; return true; };
  // is there rock over it?
  const over = (x, y, z, w, h) => { for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (H(x + i * w, z + j * w) - y - h < 3.4) return false; return true; };
  // the highest floor a wide dome may have, with rock over all of it
  const seat = (x, z, R, h) => { let y = H(x, z) - h; for (const t of [0.45, 0.7, 0.92]) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; y = Math.min(y, H(x + Math.sin(a) * R * t, z + Math.cos(a) * R * t) - h * (0.36 + 0.64 * Math.sqrt(1 - t * t))); } return y - 5; };
  let low = p2.y; const depth = Math.min(row.below ? 62 : site.drop, kin ? L_.deep || 32 : big ? 60 : 32) - 1, deepest = -depth, reach = site.reach || L_?.reach || (big ? 165 : 150);
  const way = (a, b, w, h, more) => { ways.push({ a, b, r: w, h, ...more }); low = Math.min(low, a.y, b.y); };
  // a room off `from`, somewhere ahead of heading `a`. Tried a few times, and smaller each time. o: how wide the way there is, how high compared to that
  const grow = (from, a, wide, far, rr, hh, k, o = WAY) => {
    if (deep) { rr *= wide_; hh = Math.max(3.8, hh * tall_); }
    for (let n = 0; n < (o.tries || 16); n++) {
      const small = n > 8 ? 0.75 : 1, q = a + (r.next() - 0.5) * wide * (1 + n * 0.12), rad = rr * small * r.range(0.9, 1.1), h = hh * small * r.range(0.9, 1.1), d = r.range(...far) + rad + (from.r || 0) * 0.8, sa = (from.r || 0) * 0.85, sb = rad * 0.9, run = d - sa - sb, dy = Math.max(deepest - from.y, -Math.min(d * (n % 3 === 2 ? 0.34 : r.range(0.05 + Math.min(0.17, take * 0.03), 0.26)), run * STEEP)), fall_ = (s) => from.y + Math.min(0, dy) * clamp((s - sa) / run, 0, 1), x = from.x + Math.sin(q) * d, z = from.z + Math.cos(q) * d, y = from.y + Math.min(0, dy);
      if (run < 1.5 || Math.hypot(x, z) > reach || !over(x, y, z, rad * 0.8, h) || !clear(P(x, y, z), P(x, y, z), rad, [from])) continue; const w = r.range(...(o.w || WAY.w)), tall = Math.max(2.9, w * (o.hk || WAY.hk)), g = r.range(-1, 1) * d * 0.14 * (o.bow ?? 1), m0 = clamp((sa + (d - sb)) / 2 / d, 0.3, 0.92), mid = P(lerp(from.x, x, m0) + Math.cos(q) * g, fall_(d * m0), lerp(from.z, z, m0) - Math.sin(q) * g); if (!over(mid.x, mid.y, mid.z, w, tall) || !clear(from, mid, w, [from]) || !clear(mid, P(x, y, z), w, [from])) continue;
      const room = { x, y, z, r: rad, h, k, a: q, up: from, lobes: [] }; rooms.push(room); const m = d * m0, m2 = d - m; ways.push({ a: from, b: mid, r: w, h: tall, t0: Math.min(0.99, sa / m), t1: Math.min(1, (d - sb) / m) }, { a: mid, b: room, r: w * r.range(0.9, 1.15), h: tall, t0: Math.max(0, (sa - m) / m2), t1: clamp((d - sb - m) / m2, 0.01, 1) });      /* the slope lies between the rooms: a floor that fell inside one would be a wall on the way back */ low = Math.min(low, y); return room;
    }
    return null;
  };
  // one straight piece of a tunnel or a gorge, and the wider place it ends in. least: how high it must be able to be
  const run = (from, a, len, w, h, rad, least = 5) => {
    if (deep) h *= clamp(tall_, 0.8, 1.35);
    for (let n = 0; n < 12; n++) {
      const q = a + (r.next() - 0.5) * n * 0.32, d = len * (1 - n * 0.02) + (from === first ? from.r * 0.8 : 0), sa = from.r * 0.8, sb = rad * 0.8, dy = -Math.min(from.y - deepest, (d - sa - sb) * r.range(0.06, big ? 0.36 : 0.2)), x = from.x + Math.sin(q) * d, z = from.z + Math.cos(q) * d, y = from.y + dy; if (Math.hypot(x, z) > reach || d - sa - sb < 2) continue; let top = h; for (const t of [0.4, 0.7, 1]) for (const s of [-1, 0, 1]) { const u = lerp(from.x, x, t) + Math.cos(q) * w * s, v = lerp(from.z, z, t) - Math.sin(q) * w * s; top = Math.min(top, H(u, v) - lerp(from.y, y, t) - 4.4); }
      if (top < least || !clear(P(x, y, z), P(x, y, z), rad, [from]) || !clear(from, P(x, y, z), w, [from])) continue; const room = { x, y, z, r: rad, h: top, k: 'room', a: q, up: from, lobes: [], run: true }; rooms.push(room); ways.push({ a: from, b: room, r: w, h: top * 0.97, t0: sa / d, t1: 1 - sb / d }); low = Math.min(low, y); return room;
    } return null;
  };
  // sometimes two of them meet
  // two ways in one place would lie on each other, and the upper floor would shut the lower one (looked at on worlds with an idea only: the others stay as they are)
  const lies = (a, b, d) => deep && ways.some((w) => { const dx = w.b.x - w.a.x, dz = w.b.z - w.a.z, l = dx * dx + dz * dz || 1; for (let v = a.r * 0.9; v < d - b.r * 0.9; v += 1) { const t = v / d, x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t), z = lerp(a.z, b.z, t), k = clamp(((x - w.a.x) * dx + (z - w.a.z) * dz) / l, 0, 1); if (Math.hypot(x - w.a.x - dx * k, z - w.a.z - dz * k) < w.r + 2.6 && Math.abs(y - lerp(w.a.y, w.b.y, k)) < 5) return true; } return false; });
  const loops = (n, chance) => { for (let i = 0; i < n; i++) { if (!r.chance(chance)) continue; let best = 34, pair = null; for (const a of rooms) for (const b of rooms) { if (a === b || a.up === b || b.up === a || a === first || b === first) continue; if (ways.some((w) => w.loop && ((w.a === a && w.b === b) || (w.a === b && w.b === a)))) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < best && Math.abs(a.y - b.y) < (d - (a.r + b.r) * 0.9) * STEEP && clear(a, b, 2, [a, b]) && !lies(a, b, d) && [0.3, 0.5, 0.7].every((t) => over(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t), 2, 3.4))) { best = d; pair = [a, b]; } } if (!pair) return; ways.push({ a: pair[0], b: pair[1], r: 1.9, h: 3.1, loop: true, t0: pair[0].r * 0.9 / best, t1: 1 - pair[1].r * 0.9 / best }); } };
  const first = grow(p2, side * r.range(0.7, 1.05), 0.5, [5, 9], r.range(5.6, 7.2), r.range(4.6, 6), 'first') || grow(p2, side * 0.5, 2, [4, 9], 4.6, 4.2, 'first'); if (!first) return null;
  const pillars = [], c = { axis: deep ? axisOf(deep, site) : 0, beat: T.world.idea?.beat, r, rooms, ways, beams, first, side, small, depth, grow, run, way, seat, over, loops }; if (kin) Object.assign(c, { pillars, clear, H, reach, deepest, take, world: T.world, site, kind });
  const { end, full, ...own } = (kin ? kin.carve : carve)[kind](c); for (const q of rooms) { q.lobes ||= []; if (q.shape === 'box') { q.r ||= Math.min(q.w, q.d); q.far = Math.hypot(q.w, q.d); } }
  if (deep) for (const q of rooms) if (q.r > 7.5 && !q.shaft && !q.run && deep.water && deep.inner?.what !== 'steps') q.hill ??= r.range(0.5, 1.2);
  if (!kin || row.shape.lobes) for (const q of rooms) if (!q.shape && !q.bowl && q.r > 5 && !q.shaft && !q.run) for (let i = 0; i < 2; i++) { const a = r.next() * 6.2832, d = q.r * r.range(0.35, 0.6); const x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, rr = q.r * r.range(0.5, 0.75), h = q.h * r.range(0.6, 1.05); if (q.r > 24 ? seat(x, z, rr, h) >= q.y : over(x, q.y, z, rr * 0.8, h)) q.lobes.push({ x, z, r: rr, h }); }
  // where the heart will be (heart.js): over the middle of the great hall, and nothing else stands there
  const great = rooms.find((q) => q.k === 'hall') || end; let heart = null; if (deep && great.r > 8.5 && great.h > 7.4) { const G = heartOf(T.world); heart = { x: great.x, z: great.z, R: clamp(Math.min((great.h - 3.6) * 0.5, great.r * 0.42) * G.size, 1.4, 11) }; }
  // stone left standing, off the ways
  if (deep) for (const q of rooms) q.lobes.length = 0; if (deep && beams.length && kind !== 'rift' && kind !== 'slit') beams.length = 0; if ((!kin || row.shape.pillars) && (!deep || (!deep.inner && !deep.hall.sides))) for (const q of rooms) if (!q.shape && !q.bowl && q.r > 7 && !q.shaft && !q.run) for (let i = 0, m = Math.round(Math.min(11, q.r * 0.42)); i < m; i++) { const a = r.next() * 6.2832, d = q.r * r.range(0.3, 0.82), x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, w = r.range(0.7, 0.95) + q.r * 0.03; if (ways.every((s) => toWay(s, x, z) > w + 1.9) && Math.hypot(x - q.x, z - q.z) > w + 2.4 && pillars.every((o) => Math.hypot(o.x - x, o.z - z) > 5)) pillars.push({ x, z, y: q.y, h: q.h, r: w, whole: r.chance(0.55), top: r.range(1.6, 3.6) }); }
  // the frame of rock over the mouth: where the ceiling goes under the ground, and how much the ground is raised for it
  const s = Math.max(0.1, H(0, 8) / 8), lip = clamp((h0 + 0.2) / (s + fall), 4, 7.5); let raise = 0; const lift = (x, z) => Math.exp(-((x / 5) ** 2) - ((z - lip - 3) / 4.2) ** 2) * smooth(ZONE - 0.6, ZONE - 5, Math.hypot(x, z - ZONE_Z));
  for (let z = lip + 1; z < 15; z += 1) { const k = lift(0, z); if (k > 0.2) raise = Math.max(raise, (-fall * z + h0 + 1.7 - H(0, z)) / k); } raise = clamp(raise, 0.6, 7);
  const rocks = []; for (let i = 0; i < 11; i++) { const a = lerp(-1.75, 1.75, i / 10) + r.range(-0.08, 0.08), k = r.range(1.0, 1.75), y = -fall * lip + 1.5 + Math.cos(a) * (h0 - 1.2 + k * 0.72); rocks.push({ x: Math.sin(a) * (w0 + k * 0.7), y, z: lip + r.range(-0.7, 0.8), rx: k * r.range(0.9, 1.3), ry: k * r.range(0.8, 1.15), rz: k * r.range(1, 1.5), t: r.range(-0.4, 0.4) }); }
  for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, k = r.range(0.7, 1.5), x = sx * (w0 + r.range(1, 3.2)), z = r.range(-0.8, 3); rocks.push({ x, y: H(x, z) + k * 0.15, z, rx: k, ry: k * 0.85, rz: k * 1.2, t: r.range(-1, 1) }); }
  return { site, kind, full, mood, deep, heart, rock: deep ? 'built' : S.rock, beams, rooms, ways, pillars, rocks, lip, raise, lift, fall, w0, h0, first, end, hall: rooms.find((q) => q.k === 'hall') || end, low, dark: r.range(0, 1), ...(kin ? { family: row.key, liquids: [], zones: [], ...own } : null) };
}
export function toWay(w, x, z) { const dx = w.b.x - w.a.x, dz = w.b.z - w.a.z, t = clamp(((x - w.a.x) * dx + (z - w.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - w.a.x - dx * t, z - w.a.z - dz * t); }
