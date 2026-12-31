// The shapes: a long slope of sand with a stair of rock beside it, then a wide low hall half full of sand with one lake at its bottom, ribs from the sand to the roof, and at the far shore the Skull. The way on leads through its mouth.
//   sandhall  one long slope, straight down into the great hall        basin  a dry hall first, and two slopes        sump  the small one: a short slope and a small lake
// Besides what ../README.md names, the plan says for decor.js and centre.js: slopes [{ x y z of its top, a the way it goes, L, drop, s the side the sand is on, w how far off }], ribs [{ P, w, stump, solid }], axes [{ q, x z y, a, from, to }] of the backbones, skull { x y z, a the way it looks, k its size, tear }
import { clamp, lerp, smooth } from '../../../core/math.js';
import { toWay } from '../../plan.js';
import { ribPath, skullAir, SK } from './bones.js';

const P = (x, y, z) => ({ x, y, z }), OFF = 4.2, DRY = 0.35, DEEP = 1.05;      // how far beside the stair the sand runs; how far below the shore the lake stands; how deep it is: one wades it
export const roof = (q, u) => q.y + q.h * (0.36 + 0.64 * Math.sqrt(Math.max(0, 1 - (u / q.r) ** 2)));
// down from a room: the stair is the way itself, the sand runs beside it
function slope(c, plan, from, a0, long, fall, R, h, k, tries = 22) {
  const { r } = c; for (let n = 0; n < tries; n++) {
    const a = a0 + (r.next() - 0.5) * (0.4 + n * 0.2), L = r.range(...long) * (n > 14 ? 0.6 : n > 8 ? 0.8 : 1), rr = R * r.range(0.95, 1.05) * (1 - 0.012 * n), hh = h * r.range(0.95, 1.05) * (1 - 0.01 * n), sa = from.r * 0.85, sb = rr * 0.9, d = sa + L + sb, drop = Math.min(L * fall, from.y - c.deepest), s = n & 1 ? -1 : 1, S = Math.sin(a), C = Math.cos(a), pt = (t, o, y) => P(from.x + S * t + C * o * s, y, from.z + C * t - S * o * s), y = from.y - drop, to = pt(d, 0, y);
    if (drop < L * 0.3 || Math.hypot(to.x, to.z) > c.reach || !c.over(to.x, y, to.z, rr * 0.8, hh) || !c.clear(to, to, rr, [from]) || !c.clear(pt(sa + 1, OFF * 0.5, from.y), to, 5, [from])) continue; if (![0.1, 0.5, 0.9].every((t) => { const p = pt(sa + L * t, OFF * 0.55, 0); return c.over(p.x, from.y - drop * t, p.z, 4.4, 5); })) continue;
    const q = { x: to.x, y, z: to.z, r: rr, h: hh, k, a, up: from, lobes: [], flat: 0.5, bank: true }; c.rooms.push(q); c.way(from, q, 1.9, 4.4, { t0: sa / d, t1: (d - sb) / d }); const A = pt(sa, OFF, from.y - 0.1), B = pt(sa + L, OFF, y - 0.1); c.way(A, B, 2.7, 5, { t0: 0, t1: 1 });
    plan.zones.push({ a: A, b: B, r: 2.9, h: 6, slide: 10 }); plan.slopes.push({ x: from.x + S * sa, y: from.y, z: from.z + C * sa, a, L, drop, s, w: OFF }); return q;
  } return null;
}
function lake(plan, q, edge) { const R = q.r * edge, flat = Math.max(R * 0.4, R - 4.3); q.bowl = { r: R, flat, depth: DEEP + DRY }; plan.liquids.push({ kind: 'oil', x: q.x, y: q.y - DRY, z: q.z, r: R, deep: DEEP, top: q.h * 0.8, slow: 0.4 }); plan.zones.push({ x: q.x, z: q.z, r: q.r, y0: q.y - 2, y1: q.y + 6, slide: 3.5 }); }
// pairs of ribs along a back that lies under the roof. They are gone where a way goes, and one is broken: its upper half lies in the lake
function ribs(c, plan, q, a, from, to, gap, k) {
  const { r } = c, S = Math.sin(a), C = Math.cos(a), L = []; plan.axes.push({ x: q.x, y: q.y, z: q.z, r: q.r, h: q.h, a, from: from - 1.5, to: to + 1.5, k });
  for (let s = from; s <= to; s += gap * r.range(0.93, 1.07)) for (const e of [-1, 1]) {
    const wide = Math.sqrt(Math.max(1, q.r * q.r - s * s)), u = s + r.range(-0.25, 0.25), pt = (o, y, more = 0) => [q.x + S * (u + more) + C * o * e, y, q.z + C * (u + more) - S * o * e], f = wide * r.range(0.45, 0.50), at = pt(f, 0), top = roof(q, Math.abs(u)); if (c.ways.some((w) => w.a !== q && w.b !== q && toWay(w, at[0], at[2]) < w.r + 0.8) || c.ways.some((w) => (w.a === q || w.b === q) && toWay(w, at[0], at[2]) < 1.9)) continue;
    L.push({ P: ribPath(pt(f, q.y - 2.1, r.range(-0.3, 0.3)), pt(0.25, top + 0.3), pt(wide * r.range(0.70, 0.76), q.y + q.h * 0.46, r.range(-0.4, 0.2))), w: 0.5 * k * r.range(0.93, 1.08), e }); }
  if (L.length > 5) L[3 + (r.next() * (L.length - 5) | 0)].stump = r.range(0.42, 0.5); plan.ribs.push(...L);
}
// the hall with the lake, the Skull at its far shore and what lies behind that. null: no room for it
function great(c, plan, q) {
  const { r } = c, k = clamp(q.r / 18, 0.74, 1.04), back = q.r - 4.1 * k; lake(plan, q, 0.62); for (let n = 0; n < 30; n++) {
    const a = q.a + (r.next() - 0.5) * (0.5 + n * 0.09), re = r.range(5.2, 6.4) * (n > 14 ? 0.85 : 1), L = r.range(5, 9), d = q.r * 0.86 + L + re * 0.9, S = Math.sin(a), C = Math.cos(a), y = q.y - r.range(0.2, 1.1), t = P(q.x + S * d, y, q.z + C * d), h = r.range(4.6, 5.6); if (Math.hypot(t.x, t.z) > c.reach || !c.over(t.x, y, t.z, re * 0.8, h) || !c.clear(t, t, re, [q]) || !c.clear(P(q.x + S * q.r, q.y, q.z + C * q.r), t, 2.4, [q])) continue;
    const end = { ...t, r: re, h, k: 'nest', a, up: q, lobes: [], flat: 0.8 }; c.rooms.push(end); c.way(q, end, 1.9, 3.5, { t0: (q.r * 0.86 + 2) / d, t1: (d - re * 0.9) / d }); const s = plan.skull = { x: q.x + S * back, y: q.y, z: q.z + C * back, a: a + Math.PI, k, tear: r.sign() }, X = Math.cos(s.a), Z = -Math.sin(s.a); plan.centre = { x: s.x, y: s.y, z: s.z, R: 3.4 * k }; plan.treasure = P(s.x + X * 1.45 * k * -s.tear, s.y + 0.1, s.z + Z * 1.45 * k * -s.tear); plan.axis = a; return end;
  } return null;
}
const fresh = () => ({ liquids: [], zones: [], slopes: [], ribs: [], axes: [], skull: null });
// side rooms, off everything but the lake's own ends
function pockets(c, L, n) { const { r } = c; for (let i = 0; i < n * 2 && c.rooms.filter((q) => q.k === 'pocket').length < n; i++) { const [q, a] = L[i % L.length]; if (q) c.grow(q, a + r.sign() * r.range(1.2, 1.9), 0.7, [4, 11], r.range(3.8, 5.2), r.range(3.6, 4.6), 'pocket'); } }
export const carve = {
  sandhall(c) { const { r } = c, plan = fresh(), q = slope(c, plan, c.first, c.first.a, [15, 21], 0.45, r.range(17, 19), r.range(10.4, 11.8), 'hall'); if (!q) return { end: c.first, full: false, ...plan }; const end = great(c, plan, q); pockets(c, [[q, plan.axis ?? q.a], [c.first, c.first.a], [end, end?.a], [q, plan.axis ?? q.a]], 3); if (end) ribs(c, plan, q, plan.axis, -q.r * 0.66, q.r * 0.3, 3.6 * plan.skull.k, plan.skull.k); return { end: end || q, full: !!end && q.r >= 13 && c.rooms.length >= 5, ...plan }; },
  basin(c) {
    const { r } = c, plan = fresh(), m = slope(c, plan, c.first, c.first.a, [8, 12], 0.42, r.range(9, 10.5), r.range(6.2, 7), 'room'); if (!m) return { end: c.first, full: false, ...plan }; plan.zones.push({ x: m.x, z: m.z, r: m.r, y0: m.y - 1, y1: m.y + 5, slide: 3.5 });
    const q = slope(c, plan, m, m.a + r.range(-0.7, 0.7), [11, 16], 0.45, r.range(16, 18), r.range(9.8, 11), 'hall'); if (!q) return { end: m, full: false, ...plan }; const end = great(c, plan, q); pockets(c, [[q, plan.axis ?? q.a], [m, m.a], [end, end?.a], [c.first, c.first.a]], 3); if (end) ribs(c, plan, q, plan.axis, -q.r * 0.66, q.r * 0.3, 3.6 * plan.skull.k, plan.skull.k); ribs(c, plan, m, m.a + 0.5, -m.r * 0.5, m.r * 0.5, 3, 0.62); return { end: end || q, full: !!end && q.r >= 13 && c.rooms.length >= 6, ...plan };
  },
  sump(c) { const { r } = c, plan = fresh(), q = slope(c, plan, c.first, c.first.a, [6, 9], 0.42, r.range(9, 11), r.range(6.4, 7.6), 'hall') || slope(c, plan, c.first, c.first.a, [5, 7], 0.4, 7.5, 5.8, 'hall'); if (!q) return { end: c.first, full: false, ...plan }; lake(plan, q, 0.68); const end = c.grow(q, q.a, 1.4, [5, 11], r.range(4.4, 5.6), r.range(4, 5), 'nest') || q; c.grow(q, q.a + r.sign() * 1.5, 0.8, [5, 11], 4.2, 4, 'pocket'); ribs(c, plan, q, q.a, -q.r * 0.5, q.r * 0.55, 2.9, 0.6); return { end, full: c.rooms.length >= 3, ...plan }; },
};
const loc = [0, 0, 0], local = (s, x, y, z) => { const a = x - s.x, b = z - s.z, S = Math.sin(s.a), C = Math.cos(s.a); loc[0] = (a * C - b * S) / s.k; loc[1] = (y - s.y) / s.k; loc[2] = (a * S + b * C) / s.k; return loc; };
// sand in heaps against the walls and in tongues into the lake, never on a way; and the bone of the Skull, which is as hard as the rock
function heaps(plan, N) {
  const L = plan.rooms.filter((q) => q.bank).map((q) => ({ q, ways: plan.ways.filter((w) => toWay(w, q.x, q.z) < q.r + 1), R0: q.bowl ? q.bowl.r + 1.2 : q.r * 0.5 }));
  return (x, z) => { for (const { q, ways, R0 } of L) { const u = Math.hypot(x - q.x, z - q.z); if (u > q.r * 1.12) continue; let k = 1; for (const w of ways) k = Math.min(k, smooth(w.r + 0.1, w.r + 3, toWay(w, x, z))); if (plan.skull) k *= smooth(4.4 * plan.skull.k, 6.6 * plan.skull.k, Math.hypot(x - plan.skull.x, z - plan.skull.z)); if (k < 0.02) continue; const n = N.n(x / 9, 3, z / 9), b = smooth(R0, q.r * 1.05, u) ** 1.2 * (q.r - R0) * 0.5 * (0.75 + 0.7 * n), t = q.bowl ? Math.max(0, N.n(x / 6.5, 19, z / 6.5) + 0.1) * 0.75 * smooth(q.bowl.flat - 1, R0, u) : 0, up = (Math.max(0, b) + t) * k; if (up < 0.03) continue; return q.y + up - (q.bowl ? q.bowl.depth * smooth(q.bowl.r, q.bowl.flat, u) : 0); } return null; };
}
export const reshape = (plan, N) => {
  const h = heaps(plan, N), s = plan.skull, far = s ? SK.reach * s.k : 0; let X = NaN, Z = NaN, y0 = null; return (x, y, z, D) => {
    if (x !== X || z !== Z) { X = x; Z = z; y0 = h(x, z); } if (y0 !== null) D = Math.min(D, (y - y0) * 0.9);
    if (s && Math.abs(x - s.x) < far && Math.abs(z - s.z) < far && y < s.y + 9 * s.k && y > s.y - 3) { const p = local(s, x, y, z); D = Math.min(D, skullAir(p[0], p[1], p[2]) * s.k); const inn = (1 - Math.hypot(p[0] / 2.95, (p[1] - 2.5) / 3.15, p[2] / 3.2)) * 2.9 * s.k; if (inn > -1) D = Math.max(D, Math.min(inn, y - s.y)); } return D;
  };
};
export const paint = (plan, hues, N) => {
  const o = plan.liquids[0], q = plan.hall, s = plan.skull, black = [0.018, 0.012, 0.007], bone = [0.42, 0.34, 0.22], inside = [0.085, 0.058, 0.032], ink = [0.055, 0.036, 0.020]; return (x, y, z, up, c) => {
    if (s) { const p = local(s, x, y, z), l = Math.hypot(p[0], p[2]); if (l < 5.4 && p[1] < 8.2 && p[1] > -0.2 && !(up > 0.6 && p[1] < 0.6) && skullAir(p[0], p[1], p[2]) < 0.5) c = mixTo(c, Math.hypot(p[0], p[1] - 2.8, p[2]) < 3.75 && p[1] > 0.3 ? inside : bone, 0.9 * smooth(5.4, 4.6, l)); }
    if (o && Math.hypot(x - o.x, z - o.z) < q.r * 1.15) { const n = N.n(x / 2.6, y / 2.6, z / 2.6), h = y - o.y; c = mixTo(c, black, 0.93 * smooth(0.42 + n * 0.35, 0.12 + n * 0.35, h)); /* wet at its edge; and a dark line where it once stood */ c = mixTo(c, ink, (up > 0.5 ? 0.4 : 0.75) * smooth(0.26, 0.05, Math.abs(h - 1.45 - n * 0.2))); }
    if (up < 0) c = mixTo(c, ink, 0.35 * -up); return c;
  };
};
const mixTo = (a, b, t) => (t <= 0 ? a : [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]);
