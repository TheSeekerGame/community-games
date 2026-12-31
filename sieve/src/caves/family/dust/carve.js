// The shapes: rooms cut to measure. Every wall and every passage of a cave runs along one ruled direction or straight across it (on Tally that of the grooves above), floors are level, corners square.
//   nave: a pit with a crack over it, then a long hall with the great wall of niches at its far end      pits: round pits of one size in a row, then a great round one      cell: one square room
// What it leaves on the plan for decor.js, centre.js and reshape: `walls` (what faces a room: a line of points with columns between them, rows of niches, doors), `piles` of dust under the cracks, `cuts` the rooms made here.
import { clamp, lerp, TAU } from '../../../core/math.js';

const Q = Math.PI / 2, U = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export const FACE = 0.5, HALF = 1.7, HIGH = 2.75, FOOT = 0.8;      // how far the facing stands before the rock, half a door's width, its height, the step along every wall

// which way everything is ruled: as the grooves run over there, or straight into the hill
function bearing({ world, site, first, take }) {
  const L = world.land, a = first.a; if (L?.own?.kind !== 'tally' || take % 4 === 3) return a; const g = [Math.cos(L.grain), Math.sin(L.grain * 1.7) * 0.6, Math.sin(L.grain)], u = site.dir, d = [g[1] * u[2] - g[2] * u[1], g[2] * u[0] - g[0] * u[2], g[0] * u[1] - g[1] * u[0]], F = site.F, t = Math.atan2(d[0] * F.x[0] + d[1] * F.x[1] + d[2] * F.x[2], d[0] * F.z[0] + d[1] * F.z[1] + d[2] * F.z[2]); return t + Math.round((a - t) / Q) * Q;
}
// the tools of one cave: to and fro between its own numbers and the ruled ones, and what is taken already
function ruled(c) {
  const { r, H, ways, rooms, first } = c, th = bearing(c), C = Math.cos(th), S = Math.sin(th), to = (x, z) => [x * C - z * S, x * S + z * C], back = (X, Z) => [X * C + Z * S, -X * S + Z * C], taken = [], doors = [], cuts = [];
  const near = (x0, x1, z0, z1, y0, y1, own, more) => taken.some((o) => o.own !== own && o.x0 < x1 + more && o.x1 > x0 - more && o.z0 < z1 + more && o.z1 > z0 - more && o.y0 < y1 + 3.4 && o.y1 > y0 - 3.4), box = (x0, x1, z0, z1, y0, y1, own) => taken.push({ x0, x1, z0, z1, y0, y1, own });
  for (const w of ways) for (let i = 0; i < 4; i++) { const p = to(lerp(w.a.x, w.b.x, i / 4), lerp(w.a.z, w.b.z, i / 4)), q = to(lerp(w.a.x, w.b.x, (i + 1) / 4), lerp(w.a.z, w.b.z, (i + 1) / 4)), y = Math.min(w.a.y, w.b.y); box(Math.min(p[0], q[0]) - w.r, Math.max(p[0], q[0]) + w.r, Math.min(p[1], q[1]) - w.r, Math.max(p[1], q[1]) + w.r, y, Math.max(w.a.y, w.b.y) + w.h, w.b === first ? first : null); }
  // the first room is cut too, as wide as it was meant
  { const e = first.r * 0.8, [X, Z] = to(first.x, first.z); Object.assign(first, { shape: 'box', w: e, d: e, yaw: th, rough: 0.2, flat: 0.5, X, Z, ex: e, ez: e }); box(X - e, X + e, Z - e, Z + e, first.y, first.y + first.h, first); }
  // a room off `from` on its side k (0 on, 1 right, 2 back, 3 left), at the end of a straight flat passage. o: pit (round) or not, w across and d along it (half), h, L how long the passage, off and into: where the door is on either wall, -1..1
  const hew = (from, k, name, o) => {
    k = ((k % 4) + 4) % 4; const u = U[k], v = [u[1], -u[0]], n = o.tries || 14; for (let i = 0; i < n; i++) {
      const s = i > n * 0.6 && !o.exact ? 0.86 : 1, w = o.w * s, d = (o.d || o.w) * s, h = o.h * s, L = r.range(...o.L), side = (q, t) => (q.pit ? 0 : t * Math.max(0, (u[0] ? q.ez : q.ex) - HALF - 1.6)), a = side(from, o.off ?? 0), e = u[0] ? from.ex : from.ez, X0 = from.X + u[0] * e + v[0] * a, Z0 = from.Z + u[1] * e + v[1] * a, b = o.pit ? 0 : (o.into ?? 0) * Math.max(0, w - HALF - 1.6), X = X0 + u[0] * (L + d) + v[0] * b, Z = Z0 + u[1] * (L + d) + v[1] * b, ex = u[0] ? d : w, ez = u[0] ? w : d, [x, z] = back(X, Z);
      if (Math.hypot(x, z) + Math.max(ex, ez) * 0.5 > c.reach || Math.hypot(x, z - 5) < 15 + Math.hypot(ex, ez)) continue;
      let top = 1e9; for (let j = -2; j <= 2; j++) for (let m = -2; m <= 2; m++) { const [p, q] = back(X + ex * j / 2, Z + ez * m / 2); top = Math.min(top, H(p, q)); } const y = Math.min(from.y - L * r.range(0, 0.1 + Math.min(0.12, c.take * 0.02)), top - h - 3.8); if (y < c.deepest || from.y - y > 0.31 * (L - 0.6)) continue;
      const X1 = X0 + u[0] * L, Z1 = Z0 + u[1] * L, px0 = Math.min(X0, X1) - Math.abs(v[0]) * 2.1, px1 = Math.max(X0, X1) + Math.abs(v[0]) * 2.1, pz0 = Math.min(Z0, Z1) - Math.abs(v[1]) * 2.1, pz1 = Math.max(Z0, Z1) + Math.abs(v[1]) * 2.1; let dry = true; for (const t of [0.15, 0.5, 0.85]) { const [p, q] = back(lerp(X0, X1, t), lerp(Z0, Z1, t)); if (H(p, q) - lerp(from.y, y, t) < 6.7) dry = false; }
      if (!dry || near(X - ex, X + ex, Z - ez, Z + ez, y, y + h, null, 2.4) || near(px0, px1, pz0, pz1, y, from.y + 3.2, from, 1.4)) continue;
      const q = { x, y, z, r: o.r ? Math.max(o.r, Math.min(w, d)) : Math.min(w, d), h, k: name, a: th + k * Q, up: from, yaw: th, X, Z, ex, ez, flat: 0.5, rough: 0.2, pit: !!o.pit, ...(o.pit ? { shaft: true } : { shape: 'box', w: ex, d: ez }), pitch: o.pitch, rows: o.rows }, P = (X, Z, y) => { const [x, z] = back(X, Z); return { x, y, z }; }, A = P(X0 - u[0], Z0 - u[1], from.y), B = P(X1 + u[0], Z1 + u[1], y);
      c.way(from, A, 1.6, 2.7, {}); c.way(A, B, 2.15, 3.15, { box: true, t0: 1.3 / (L + 2), t1: 1 - 1.3 / (L + 2), cut: true }); c.way(B, q, 1.6, 2.7, {}); rooms.push(q); cuts.push(q); box(X - ex, X + ex, Z - ez, Z + ez, y, y + h, q); box(px0, px1, pz0, pz1, y, from.y + 3.2, q);
      doors.push({ X: X0, Z: Z0, k, y: from.y, room: from }, { X: X1, Z: Z1, k: (k + 2) % 4, y, room: q }); q.side = k; return q;
    } return null;
  };
  const any = (from, L, name, o) => { for (const [k, more] of L) { const q = hew(from, k, name, { ...o, ...more }); if (q) return q; } return null; };
  // small rooms with nothing in them, all of one size: they make the place larger than what one needs of it
  const stores = (n, size) => { let m = 0; for (let t = 0; t < n * 5 && m < n; t++) { const q = r.pick([first, ...cuts.filter((o) => o.k !== 'pocket')]); if (hew(q, r.int(0, 3), 'pocket', { w: size, h: 4, L: [3.4, 8], off: r.range(-1, 1), tries: 3, exact: true, pitch: 1.1, rows: 2 })) m++; } };
  return { r, th, to, back, hew, any, stores, doors, cuts, first };
}
// a crack in the ceiling of a room and the dust that came down through it: never on a way
function crack(c, o, q, { long, wide, yaw, at = null }) {
  const { r } = o; let best = null, m = -1; for (let i = 0; i < 40; i++) { const f = q.pit ? 0.5 : 0.62, e = i * 0.11, X = at ? at[0] + r.range(-e, e) : q.X + r.range(-f, f) * q.ex, Z = at ? at[1] + r.range(-e, e) : q.Z + r.range(-f, f) * q.ez, over = at ? Math.max(0, q.pit ? Math.hypot(X - q.X, Z - q.Z) - q.r * 0.7 : Math.max(Math.abs(X - q.X) - q.ex * 0.66, Math.abs(Z - q.Z) - q.ez * 0.66)) : 0, [x, z] = o.back(X, Z); let d = 9; for (const w of c.ways) { const dx = w.b.x - w.a.x, dz = w.b.z - w.a.z, t = clamp(((x - w.a.x) * dx + (z - w.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, Math.hypot(x - w.a.x - dx * t, z - w.a.z - dz * t)); } d = Math.min(d, at ? 3.2 : 4.2) - Math.hypot(X - (at ? at[0] : q.X), Z - (at ? at[1] : q.Z)) * (at ? 0.12 : 0.02) - over * 3; if (d > m) { m = d; best = [x, z]; } }
  if (!best) return null; const R = clamp(m - 0.4, 1, 3.1); return { beam: { x: best[0], y: q.y + q.h - 0.05, z: best[1], yaw, long, wide, fill: Math.max(q.ex, q.ez) * 1.15 + 3 }, pile: { x: best[0], z: best[1], y: q.y, r: R, h: R * r.range(0.26, 0.32) } };
}
// what faces each room: points along the wall, a column between two of them, the heights of the rows
function facing(o, great) {
  const walls = []; for (const q of o.cuts) {
    const D = o.doors.filter((d) => d.room === q), rise = (p, n) => { const y = [0, FOOT + 0.12]; for (let i = 0; i < n && y[y.length - 1] + p < q.h - 0.35; i++) y.push(y[y.length - 1] + p); return y; }, add = (pts, cum, p, rows, dd, own, closed) => { const Y = rise(p, rows); walls.push({ room: q.k, x: q.x, z: q.z, y: q.y, h: q.h, pts, cum, plain: closed ? 0 : 1, pitch: p, Y, doors: dd, great: own }); };
    if (q.pit) { const R = q.r - FACE, own = great?.q === q, n = Math.max(12, Math.round(TAU * R / (own ? great.p : q.pitch))), pts = [], cum = [0]; for (let i = 0; i <= n; i++) { const a = i / n * TAU; pts.push(o.back(q.X + Math.sin(a) * R, q.Z + Math.cos(a) * R)); } const l = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]); for (let i = 1; i <= n; i++) cum.push(i * l); add(pts, cum, l, own ? 30 : q.rows, D.map((d) => ({ u: ((Math.atan2(U[d.k][0], U[d.k][1]) + TAU) % TAU) / TAU * n * l })), own, true); continue; }
    for (let k = 0; k < 4; k++) { const u = U[k], v = [u[1], -u[0]], e = (u[0] ? q.ex : q.ez) - FACE, L = u[0] ? q.ez : q.ex, own = great?.q === q && great.k === k, p = own ? great.p : q.pitch, n = Math.floor((L - 1.1) * 2 / p), U0 = [-L]; for (let i = 0; i <= n; i++) U0.push((i - n / 2) * p); U0.push(L); add(U0.map((s) => o.back(q.X + u[0] * e + v[0] * s, q.Z + u[1] * e + v[1] * s)), U0.map((s) => s + L), p, own ? 30 : q.rows, D.filter((d) => d.k === k).map((d) => ({ u: (d.X - q.X) * v[0] + (d.Z - q.Z) * v[1] + L })), own, false); }
  }
  return walls;
}
function done(c, o, { hall, end, light, great, treasure }) {
  const out = { end, zones: [], bearing: o.th, cuts: o.cuts.map((q) => ({ x: q.x, z: q.z, y: q.y, h: q.h, ex: q.ex, ez: q.ez, pit: q.pit, r: q.r, yaw: o.th, k: q.k, doors: o.doors.filter((d) => d.room === q).map((d) => o.back(d.X, d.Z)) })), gates: o.doors.map((d) => { const [x, z] = o.back(d.X, d.Z); return { x, z, y: d.y, a: o.th + d.k * Q, first: d.room === o.first }; }) };
  const L = light.filter(Boolean); if (L.length) { out.beam = { ...L[0].beam, more: L.slice(1).map((l) => l.beam) }; out.piles = L.map((l) => l.pile); } else out.piles = [];
  out.walls = facing(o, great); if (treasure) out.treasure = treasure; if (hall && great) { const [x, z] = o.back(great.X, great.Z); out.centre = { x, y: hall.y, z, R: 2.2 }; } return out;
}
const corner = (o, q, k = 1) => { const s = q.pit ? 0.5 : 0.52, e = o.doors.filter((d) => d.room === q); let b = null, m = -1; for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = q.X + i * q.ex * s * k, Z = q.Z + j * q.ez * s * k; let d = 99; for (const g of e) d = Math.min(d, Math.hypot(g.X - X, g.Z - Z)); if (d > m) { m = d; b = [X, Z]; } } const [x, z] = o.back(...b); return { x, y: q.y + 0.4, z }; };      // the corner of a room that is farthest from its doors

export const carve = {
  nave(c) {
    const { r } = c, o = ruled(c), t = r.sign(), pit = o.any(o.first, [[0], [t], [-t], [0, { L: [9, 16], w: 5.4, h: 7 }]], 'room', { pit: true, w: r.range(6.2, 7.6), h: r.range(9, 12), L: [5, 11], pitch: 1.5, rows: 2 }) || o.first; let hall = null;
    const size = { w: r.range(7.6, 8.8), d: r.range(17, 20.5), h: r.range(10.5, 13), r: 13.4, L: [5, 11], pitch: 1.5, rows: r.int(4, 6) }, s = r.sign(); for (const [from, tries] of [[pit, 12], [pit, 12], [o.first, 8]]) { if (hall) break; for (const k of [from.side ?? 0, (from.side ?? 0) + s, (from.side ?? 0) - s]) if (!hall && (from === o.first || k !== (from.side + 2) % 4)) hall = o.hew(from, k, 'hall', { ...size, tries, L: from === o.first ? [7, 15] : size.L }); size.h *= 0.88; }
    if (!hall) return { end: o.first, full: false }; const f = hall.side, on = U[f], end = o.any(hall, [[f + s, { off: 0.72 * turnTo(f, f + s) }], [f - s, { off: 0.72 * turnTo(f, f - s) }], [f + s, { off: 0 }], [f - s, { off: 0 }]], 'nest', { w: r.range(4.8, 5.6), d: r.range(5.4, 7), h: r.range(5.2, 6.4), L: [5, 11], pitch: 1.1, rows: 2 }) || hall;
    o.stores(r.int(2, 4), r.range(2.9, 3.5)); const e = on[0] ? hall.ex : hall.ez, wall = { q: hall, k: f, p: 0.82, X: hall.X + on[0] * (e - 3), Z: hall.Z + on[1] * (e - 3) }, across = o.th + (f + 1) * Q;
    const at = e * r.range(0.3, 0.46), light = [crack(c, o, hall, { long: (on[0] ? hall.ez : hall.ex) * 0.74, wide: r.range(0.17, 0.25), yaw: across, at: [hall.X + on[0] * at + on[1] * 3.3 * s, hall.Z + on[1] * at - on[0] * 3.3 * s] }), pit !== o.first && crack(c, o, pit, { long: pit.r * r.range(0.26, 0.4), wide: r.range(0.14, 0.22), yaw: o.th + r.range(-0.5, 0.5) }), end !== hall && r.chance(0.5) && crack(c, o, end, { long: 1.1, wide: 0.1, yaw: across + r.range(-0.4, 0.4) })];
    return { ...done(c, o, { hall, end, light, great: wall, treasure: corner(o, end === hall ? hall : end) }), full: hall.r >= 13 && c.rooms.length >= 5 && end !== hall && !!light[0] };
  },
  pits(c) {
    const { r } = c, o = ruled(c), size = r.range(6, 7), high = r.range(8.5, 11); let at = o.first, k = 0; const row = []; for (let i = 0; i < 2; i++) { const s = r.sign(), q = o.any(at, [[k], [k + s], [k - s], [k, { L: [8, 15] }]], 'room', { pit: true, w: size, h: high, L: [4.5, 9], pitch: 1.5, rows: 2, exact: true, tries: 8 }); if (!q) continue; row.push(q); at = q; k = q.side; }
    let hall = null, h = r.range(12, 15), R = r.range(14.2, 16.4); const s = r.sign(); for (let i = 0; i < 4 && !hall; i++) { hall = o.any(at, [[k], [k + s], [k - s]], 'hall', { pit: true, w: R, h, r: 13.2, L: i ? [6, 15] : [5, 10], pitch: 1.6, rows: r.int(5, 7), exact: true, tries: 8 }); h *= 0.86; R = Math.max(13.2, R * 0.95); } if (!hall) return { end: at, full: false };
    const f = hall.side, end = o.any(hall, [[f + s], [f - s], [f]], 'nest', { w: r.range(4.8, 5.6), d: r.range(5.4, 7), h: r.range(5.2, 6.4), L: [5, 11], pitch: 1.1, rows: 2 }) || hall; o.stores(r.int(2, 4), r.range(2.9, 3.5));
    const on = U[f], a = r.range(0.3, 0.42), light = [crack(c, o, hall, { long: hall.r * 0.42, wide: r.range(0.2, 0.3), yaw: o.th + r.range(-0.6, 0.6), at: [hall.X + (on[0] * a + on[1] * a * s) * hall.r, hall.Z + (on[1] * a - on[0] * a * s) * hall.r] }), ...row.map((q) => crack(c, o, q, { long: q.r * r.range(0.26, 0.4), wide: r.range(0.14, 0.22), yaw: o.th + r.range(-0.6, 0.6) }))];
    return { ...done(c, o, { hall, end, light, great: { q: hall, p: 0.95, X: hall.X + (on[0] * 0.7 - on[1] * 0.7 * s) * (hall.r - 3), Z: hall.Z + (on[1] * 0.7 + on[0] * 0.7 * s) * (hall.r - 3) }, treasure: corner(o, end) }), full: row.length > 0 && end !== hall && c.rooms.length >= 5 && !!light[0] };
  },
  cell(c) {
    const { r } = c, o = ruled(c), s = r.sign(), hall = o.any(o.first, [[0], [s], [-s], [0, { w: 4.6, d: 5.6, h: 5 }]], 'hall', { w: r.range(5.2, 6.4), d: r.range(7, 9.5), h: r.range(6, 7.6), L: [4, 10], pitch: 1.5, rows: r.int(2, 3), into: r.range(-0.6, 0.6) }); if (!hall) return { end: o.first, full: false };
    const f = hall.side, end = o.any(hall, [[f], [f + s], [f - s]], 'nest', { w: r.range(3.4, 4.2), h: 4.4, L: [3.6, 9], off: r.range(-0.8, 0.8), pitch: 1.1, rows: 2 }) || hall; o.stores(1, 3);
    return { ...done(c, o, { hall, end, light: [crack(c, o, hall, { long: r.range(1.6, 2.6), wide: r.range(0.13, 0.2), yaw: o.th + r.range(-0.7, 0.7) })], great: null }), full: c.rooms.length >= 3 };
  },
};
// which end of a side wall is the far one: the door to the last room is there
function turnTo(f, k) { const u = U[((k % 4) + 4) % 4], v = [u[1], -u[0]], on = U[f]; return on[0] * v[0] + on[1] * v[1]; }

// the last word on the rock: the step along every wall, dust blown together against it, and the heap under each crack
export function reshape(plan, N) {
  const L = (plan.cuts || []).map((q) => ({ ...q, c: Math.cos(q.yaw), s: Math.sin(q.yaw), R: Math.hypot(q.ex, q.ez) + 1 })), P = plan.piles || [];
  return (x, y, z, D) => {
    if (D < -3) return D; for (const q of L) {
      const over = y - q.y; if (over < -2 || over > 3) continue; const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > q.R || Math.abs(dz) > q.R) continue; const w = q.pit ? q.r - Math.hypot(dx, dz) : Math.min(q.ex - Math.abs(dx * q.c - dz * q.s), q.ez - Math.abs(dx * q.s + dz * q.c)); if (w < 0) continue; let g = 9; for (const d of q.doors) g = Math.min(g, Math.hypot(x - d[0], z - d[1]));
      if (g > 2.4) D = Math.min(D, Math.max(w - FACE - 0.04, over - FOOT + 0.08)); const lie = Math.max(0, N.n(x / 5.1, 77, z / 5.1) + 0.35) * 0.62 * Math.exp(-Math.max(0, w - FACE) / 1.3) * clamp((g - 2) / 2, 0, 1); if (lie > 0.02) D = Math.min(D, (over - lie) * 0.86);
    }
    for (const p of P) { const u = Math.hypot(x - p.x, z - p.z) / p.r; if (u >= 1) continue; const over = y - p.y; if (over > -2 && over < 3) { const k = 1 - u * u; D = Math.min(D, (over - p.h * k * k - 0.03) * 0.86); } } return D;
  };
}
// the ceiling is dark, dust lies on whatever is level, and what fell through a crack is paler
export function paint(plan, hues, N) {
  const P = plan.piles || []; return (x, y, z, up, c) => { let k = up < -0.5 ? 0.62 : up < 0.5 ? 0.7 : 1; if (up > 0.5) { k = 1 + 0.10 * N.n(x / 7, 5, z / 7); for (const p of P) { const u = Math.hypot(x - p.x, z - p.z) / p.r; if (u < 1.6) k += 0.16 * (1 - u / 1.6); } } return [c[0] * k, c[1] * k, c[2] * k]; };
}
