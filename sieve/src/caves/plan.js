// Where the caves are, and the shape of one: pure functions of the world, the same for everybody.
//
//   cavesNear(world, dir, meters, most) -> [site]       site { id, dir, yaw, alt, seed, F (axes), drop, reach (small ones: how far in it goes) }.  Looking for a site takes a fifth of a ms: at most `most` new ones a call
//     Two nets of them: the large ones, K, one try in 700 m; and small ones, J, between those, so that there is one within a short walk nearly everywhere. A J is never near a K, another J, a ruin or a landmark
//   realOf(site, T) -> can it be made at all? Some hills have no room for one: those are no caves, on no map (some ms the first time, kept in site.ok)
//   planOf(site, T) -> plan      the skeleton: rooms and the ways between them, in the cave's own frame
//   frameOf(site, R): x y z -> the world and back. y is the height over the mouth (along the radius), z goes in, x to the side
//
// A room is { x, y (its floor), z, r, h, k }, a way { a, b, r, h } between two points with floors of their own. rooms[0] is the first one in.
import { Rng, hash2 } from '../core/hash.js';
import { norm, dot, clamp, lerp, smooth } from '../core/math.js';
import { Cells, landmarksOf, settle, spanOf } from '../ruins/landmarks.js';
import { remaindersOf } from '../ruins/remainders.js';
import { frame } from '../ruins/parts.js';
import { Terra } from '../planet/terrain.js';

const CLOSE = 340, APART = 170, OFF = 250, REACH = 72;      // the small ones: one try in so many meters; meters between two of them, and from a large one (which goes in up to 160 m); how far in their rooms may lie
export const CELL = 700, ZONE = 12.5, ZONE_Z = 5;            // one try in so many meters; the piece of ground about a mouth that belongs to the cave: how wide, where its middle is
export const MOODS = ['caps', 'glass', 'ribs', 'drops'];     // what a cave is full of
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
  let best = null, most = 0.2;
  for (let k = 0; k < tries; k++) {
    const a = r.next() * 6.2832, d = span * Math.sqrt(r.next()), u = norm(u0.map((c, i) => c + (F0.x[i] * Math.cos(a) + F0.z[i] * Math.sin(a)) * d / R)), h = T.alt(u); if ((sea !== null && h < sea + 15) || (world.seed === HOME.seed && Math.acos(Math.min(1, dot(u, HOME.dir))) * R < HOME.far)) continue;
    const e = 9, gx = (alt(e, 0, F0, u) - alt(-e, 0, F0, u)) / (2 * e), gz = (alt(0, e, F0, u) - alt(0, -e, F0, u)) / (2 * e), s = Math.hypot(gx, gz); if (s < 0.1 || s > 0.8) continue;
    const F = frame(u, 0), Y = Math.atan2(F0.x.reduce((q, c, i) => q + c * gx * F.x[i], 0) + F0.z.reduce((q, c, i) => q + c * gz * F.x[i], 0), F0.x.reduce((q, c, i) => q + c * gx * F.z[i], 0) + F0.z.reduce((q, c, i) => q + c * gz * F.z[i], 0)), G = frame(u, Y);
    const at = (x, z) => alt(x, z, G, u) - h, front = at(0, -11), in1 = at(0, 14), in2 = at(0, 30), l = at(-9, 4), q = at(9, 4), near = at(0, -5); if (front < -9 || front > 0.8 || in1 < 1.1 || in2 < 1.2 || Math.abs(l - q) > 5 || near > 0.5) continue;
    const good = 1 - Math.abs(s - 0.42) * 1.1 + smooth(3, 16, in2) * 0.7 - Math.abs(l - q) * 0.08 + r.next() * 0.2; if (good > most) { most = good; best = { id, dir: u, yaw: Y, alt: h, seed, F: G, drop: sea === null ? 30 : Math.min(30, h - sea - 4) }; if (reach) best.reach = reach; }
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
const seg2 = (a, b, c, d) => {                               // how near two ways come: a few points of each are enough
  let m = 1e9; for (let i = 0; i <= 6; i++) { const t = i / 6, x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t), z = lerp(a.z, b.z, t); for (let j = 0; j <= 6; j++) { const s = j / 6, dx = x - lerp(c.x, d.x, s), dy = (y - lerp(c.y, d.y, s)) * 1.6, dz = z - lerp(c.z, d.z, s), q = dx * dx + dy * dy + dz * dz; if (q < m) m = q; } } return Math.sqrt(m);
};
// some hills have no room for the first idea: then another, and steeper
export function planOf(site, T) { let best = null; for (let k = 0; k < 16; k++) { const p = draw(site, T, k); if (p && (!best || p.rooms.length > best.rooms.length)) best = p; if (best && best.rooms.length >= (site.reach ? 5 : 7) && best.hall.k === 'hall') break; } return best && best.rooms.length >= 4 ? best : null; }
function draw(site, T, take) {
  const r = new Rng(site.seed + take, 'cave'), fr = frameOf(site, T.R), H = (x, z) => T.alt(fr.dir(x, z)) - site.alt, mood = MOODS[r.int(0, 3)], rooms = [], ways = [], P = (x, y, z) => ({ x, y, z });
  // the way in: down gently, then round a corner, so that the day is lost behind one
  const w0 = r.range(2.3, 2.7), h0 = r.range(3.7, 4.3), fall = 0.27, side = r.sign(), p0 = P(0, -0.05, -1.5), p1 = P(r.range(-0.8, 0.8), -fall * 11, 11), p2 = P(p1.x + side * r.range(2.5, 4), -fall * 17.5, 17); ways.push({ a: p0, b: p1, r: w0, h: h0, mouth: true }, { a: p1, b: p2, r: w0 * 0.92, h: h0 * 0.95 });
  const clear = (a, b, wide, skip) => { for (const w of ways) if (!skip.includes(w.a) && !skip.includes(w.b)) if (seg2(a, b, w.a, w.b) < wide + w.r + 3) return false; for (const q of rooms) if (!skip.includes(q) && seg2(a, b, q, q) < wide + q.r + 3) return false; return true; };
  // is there rock over it?
  const over = (x, y, z, w, h) => { for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (H(x + i * w, z + j * w) - y - h < 3.4) return false; return true; };
  let low = p2.y; const deepest = -site.drop + 1;
  // a room off `from`, somewhere ahead of heading `a`. Tried a few times, and smaller each time
  const grow = (from, a, wide, far, rr, hh, k) => {
    for (let n = 0; n < 16; n++) {
      const small = n > 8 ? 0.75 : 1, q = a + (r.next() - 0.5) * wide * (1 + n * 0.12), rad = rr * small * r.range(0.9, 1.1), h = hh * small * r.range(0.9, 1.1), d = r.range(...far) + rad + (from.r || 0) * 0.8, sa = (from.r || 0) * 0.85, sb = rad * 0.9, run = d - sa - sb, dy = Math.max(deepest - from.y, -Math.min(d * (n % 3 === 2 ? 0.34 : r.range(0.05 + Math.min(0.17, take * 0.03), 0.26)), run * STEEP)), fall_ = (s) => from.y + Math.min(0, dy) * clamp((s - sa) / run, 0, 1), x = from.x + Math.sin(q) * d, z = from.z + Math.cos(q) * d, y = from.y + Math.min(0, dy);
      if (Math.hypot(x, z) > (site.reach || 150) || !over(x, y, z, rad * 0.8, h) || !clear(P(x, y, z), P(x, y, z), rad, [from])) continue; const w = r.range(1.9, 2.5), o = r.range(-1, 1) * d * 0.14, mid = P(lerp(from.x, x, 0.5) + Math.cos(q) * o, fall_(d / 2), lerp(from.z, z, 0.5) - Math.sin(q) * o); if (!over(mid.x, mid.y, mid.z, w, w * 1.7) || !clear(from, mid, w, [from]) || !clear(mid, P(x, y, z), w, [from])) continue;
      const room = { x, y, z, r: rad, h, k, a: q, up: from, lobes: [] }; rooms.push(room); const m = d / 2; ways.push({ a: from, b: mid, r: w, h: Math.max(2.9, w * 1.65), t0: Math.min(0.99, sa / m), t1: Math.min(1, (d - sb) / m) }, { a: mid, b: room, r: w * r.range(0.9, 1.15), h: Math.max(2.9, w * 1.65), t0: Math.max(0, (sa - m) / m), t1: clamp((m - sb) / m, 0.01, 1) });      /* the slope lies between the rooms: a floor that fell inside one would be a wall on the way back */ low = Math.min(low, y); return room;
    }
    return null;
  };
  const first = grow(p2, side * r.range(0.7, 1.05), 0.5, [5, 9], r.range(5.6, 7.2), r.range(4.6, 6), 'first') || grow(p2, side * 0.5, 2, [4, 9], 4.6, 4.2, 'first'); if (!first) return null;
  // the main way: rooms one after another, one of them large
  const n = r.int(3, 4); let at = first, turn = -side; const main = [first];
  for (let i = 0; i < n; i++) { const hall = i === n - 1, q = grow(at, at.a + turn * r.range(0.15, 0.95), 0.9, hall ? [9, 14] : [10, 18], hall ? r.range(13, 17) : r.range(5.5, 9), hall ? r.range(11, 15) : r.range(5, 8.5), hall ? 'hall' : 'room') || grow(at, at.a - turn * 0.6, 2.4, [8, 16], hall ? 10 : 5, hall ? 8.5 : 4.6, hall ? 'hall' : 'room'); if (!q) continue; main.push(q); at = q; turn = r.chance(0.7) ? -turn : turn; }
  const end = grow(at, at.a + r.range(-0.8, 0.8), 1.2, [9, 15], r.range(5, 6.5), r.range(4.5, 6), 'nest') || at;
  // and smaller ones to the sides, which end
  for (let i = 0, m = r.int(3, 5); i < m; i++) { const q = main[(i + 1) % main.length]; grow(q, q.a + r.sign() * r.range(1.1, 1.9), 0.7, [6, 14], r.range(3.4, 5.4), r.range(3.4, 5), 'pocket'); }
  // sometimes two of them meet
  if (r.chance(0.75)) { let best = 34, pair = null; for (const a of rooms) for (const b of rooms) { if (a === b || a.up === b || b.up === a || a === first || b === first) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < best && Math.abs(a.y - b.y) < (d - (a.r + b.r) * 0.9) * STEEP && clear(a, b, 2, [a, b]) && [0.3, 0.5, 0.7].every((t) => over(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t), 2, 3.4))) { best = d; pair = [a, b]; } } if (pair) ways.push({ a: pair[0], b: pair[1], r: 1.9, h: 3.1, loop: true, t0: pair[0].r * 0.9 / best, t1: 1 - pair[1].r * 0.9 / best }); }
  for (const q of rooms) if (q.r > 5) for (let i = 0; i < 2; i++) { const a = r.next() * 6.2832, d = q.r * r.range(0.35, 0.6); const x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, rr = q.r * r.range(0.5, 0.75), h = q.h * r.range(0.6, 1.05); if (over(x, q.y, z, rr * 0.8, h)) q.lobes.push({ x, z, r: rr, h }); }
  // stone left standing, off the ways
  const pillars = []; for (const q of rooms) if (q.r > 7) for (let i = 0, m = Math.round(q.r * 0.42); i < m; i++) { const a = r.next() * 6.2832, d = q.r * r.range(0.3, 0.82), x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, w = r.range(0.7, 0.95) + q.r * 0.03; if (ways.every((s) => toWay(s, x, z) > w + 1.9) && Math.hypot(x - q.x, z - q.z) > w + 2.4 && pillars.every((o) => Math.hypot(o.x - x, o.z - z) > 5)) pillars.push({ x, z, y: q.y, h: q.h, r: w, whole: r.chance(0.55), top: r.range(1.6, 3.6) }); }
  // the frame of rock over the mouth: where the ceiling goes under the ground, and how much the ground is raised for it
  const s = Math.max(0.1, H(0, 8) / 8), lip = clamp((h0 + 0.2) / (s + fall), 4, 7.5); let raise = 0; const lift = (x, z) => Math.exp(-((x / 5) ** 2) - ((z - lip - 3) / 4.2) ** 2) * smooth(ZONE - 0.6, ZONE - 5, Math.hypot(x, z - ZONE_Z));
  for (let z = lip + 1; z < 15; z += 1) { const k = lift(0, z); if (k > 0.2) raise = Math.max(raise, (-fall * z + h0 + 1.7 - H(0, z)) / k); } raise = clamp(raise, 0.6, 7);
  const rocks = []; for (let i = 0; i < 11; i++) { const a = lerp(-1.75, 1.75, i / 10) + r.range(-0.08, 0.08), k = r.range(1.0, 1.75), y = -fall * lip + 1.5 + Math.cos(a) * (h0 - 1.2 + k * 0.72); rocks.push({ x: Math.sin(a) * (w0 + k * 0.7), y, z: lip + r.range(-0.7, 0.8), rx: k * r.range(0.9, 1.3), ry: k * r.range(0.8, 1.15), rz: k * r.range(1, 1.5), t: r.range(-0.4, 0.4) }); }
  for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, k = r.range(0.7, 1.5), x = sx * (w0 + r.range(1, 3.2)), z = r.range(-0.8, 3); rocks.push({ x, y: H(x, z) + k * 0.15, z, rx: k, ry: k * 0.85, rz: k * 1.2, t: r.range(-1, 1) }); }
  return { site, mood, rooms, ways, pillars, rocks, lip, raise, lift, fall, w0, h0, first, end, hall: rooms.find((q) => q.k === 'hall') || end, low, dark: r.range(0, 1) };
}
export function toWay(w, x, z) { const dx = w.b.x - w.a.x, dz = w.b.z - w.a.z, t = clamp(((x - w.a.x) * dx + (z - w.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - w.a.x - dx * t, z - w.a.z - dz * t); }
