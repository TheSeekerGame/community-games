// The shapes. fjord: tall blue cracks that go gently down, then a wide hall under a clear roof, two thirds of it water, a shore all round, a room behind it with the Eye in its wall, and a small one only a swimmer gets to.
// crevasse: the same way, but the hall is one great crack, high, with a slit of day along its top. cleft: a small one, no Eye.
// The way down is laid by leg(), not by grow(): on smooth ice nothing of it may slope more than 17 degrees (GRADE is what the plan asks for, the uneven floor does the rest).
//   carve[name](c) -> { end, full, liquids, treasure, centre, own }      own { lid { x y z r, slot: half as wide as the slit, or 0, yaw, size: half of what the thing in the ice takes }, gaps [{ a, b, h, r }] the cracks with day at their top, eye { x y z r nx nz k } or null, seed }
//   reshape paint: see ../README.md
import { clamp, lerp } from '../../../core/math.js';

const GRADE = 0.17, DRY = 0.55, FRONT = 1.75;      // the shore stands DRY over the water; the Eye's middle is FRONT behind the wall
const P = (x, y, z) => ({ x, y, z });
// one straight length from a room, and the room it ends in. y: its floor, if that is settled. drop: how steep, 0..1 of GRADE
function leg(c, from, a, len, { w, h, rad, tall, k = 'room', spread = 0.35, drop = [0.45, 1], y: fix = null, want = null, tries = 14, rise = false, ...more }) {
  const { r, H, reach, deepest, clear, rooms, ways } = c;
  for (let n = 0; n < tries; n++) {
    const q = a + (r.next() - 0.5) * spread * (1 + n * 0.22), R = rad * (n > 9 ? 0.88 : 1), sa = (from.r || 0) * 0.92, sb = R * 0.9, d = sa + sb + len * (n > 6 ? 0.8 : 1) * r.range(0.9, 1.1), run = d - sa - sb, x = from.x + Math.sin(q) * d, z = from.z + Math.cos(q) * d; if (Math.hypot(x, z) > reach) continue;
    let roof = 1e9; for (let i = 0; i < 17; i++) { const t = i < 1 ? 0 : i < 9 ? 0.6 : 1, b = i * 0.7854; roof = Math.min(roof, H(x + Math.sin(b) * R * t, z + Math.cos(b) * R * t)); }
    const need = roof - tall - 5; let y = fix ?? Math.min(from.y + (rise ? 0.4 : -run * GRADE * r.range(...drop)), need); if (want !== null && want <= need && from.y > want && from.y - want < run * GRADE) y = want; if (y > need || from.y - y > run * GRADE || y < deepest) continue;
    let top = h; for (const t of [0, 0.25, 0.5, 0.75, 1]) for (const s of [-1, 0, 1]) top = Math.min(top, H(lerp(from.x, x, t) + Math.cos(q) * w * s, lerp(from.z, z, t) - Math.sin(q) * w * s) - lerp(from.y, y, t) - 4.6); if (top < Math.min(h, 4.4)) continue;
    const at = P(x, y, z); if (!clear(at, at, R, [from]) || !clear(from, at, w, [from])) continue; const room = { x, y, z, r: R, h: tall, k, a: q, up: from, lobes: [], flat: 1, rough: 0.8, ...more }; rooms.push(room); ways.push({ a: from, b: room, r: w, h: top, t0: sa / d, t1: 1 - sb / d }); return room;
  } return null;
}
// some hills are not high enough for a great crack: then the lower one
const tall = (c, from, a, len, o) => leg(c, from, a, len, o) || leg(c, from, a, len * 0.9, { ...o, h: o.h * 0.7, tall: o.tall * 0.72, spread: 0.9 });
// the lake, its shore and the roof over it
function lake(q, r, { edge, deep, bed = 0.2 }) { q.flat = 1; q.bowl = { r: q.r * edge, flat: q.r * edge * bed, depth: deep + DRY }; return { kind: 'water', x: q.x, z: q.z, y: q.y - DRY, r: q.r * edge + 0.6, deep, harm: 0.03, top: q.h * 0.9 }; }
// a room one only gets to over the water: its floor hangs on a channel cut through the shore. Its own bowl is part of the same lake
function cove(c, hall, wl, low, skip) {
  const { r, rooms, ways, H, clear } = c; for (let n = 0; n < 24; n++) {
    const q = r.next() * 6.2832; if (skip.some((a) => Math.cos(q - a) > 0.45)) continue; const R = r.range(6, 7.2), d = hall.r + R + r.range(3, 6), x = hall.x + Math.sin(q) * d, z = hall.z + Math.cos(q) * d, y = hall.y; let roof = 1e9; for (let i = 0; i < 8; i++) roof = Math.min(roof, H(x + Math.sin(i) * R * 0.9, z + Math.cos(i) * R * 0.9)); if (roof - y - 6 < 4 || !clear(P(x, y, z), P(x, y, z), R, [hall])) continue;
    const room = { x, y, z, r: R, h: 6, k: 'cove', a: q, up: hall, lobes: [], flat: 1, rough: 0.8, bowl: { r: R * 0.74, flat: R * 0.2, depth: 1.7 + DRY } }, m = P(hall.x + Math.sin(q) * hall.r * 0.62, wl - 1.6, hall.z + Math.cos(q) * hall.r * 0.62); rooms.push(room); ways.push({ a: hall, b: m, r: 2, h: 4.6, t0: 0, t1: 0.2 }, { a: m, b: room, r: 1.9, h: 4.5, t0: 1, t1: 1 }); const out = d + R * 0.74 + 0.5; return { room, r: (out + low) / 2, x: hall.x + Math.sin(q) * (out - low) / 2, z: hall.z + Math.cos(q) * (out - low) / 2 };      /* the one circle that holds both */
  } return null;
}
function halls(c, high) {
  const { r, first, side, grow } = c; void grow; let at = first, a = first.a, s = -side; const way = [], w = () => r.range(1.75, 2.15), fail = { end: first, full: false, own: own(first, r, []) };
  for (let i = 0, n = r.int(2, 3); i < n; i++) { const q = tall(c, at, a + s * r.range(0.35, 0.7), r.range(12, 17), { w: w(), h: r.range(11, 15), rad: r.range(4, 5), tall: r.range(7, 9.5), spread: 0.5 }); if (!q) continue; way.push(q); at = q; a = q.a; s = -s; }
  if (!way.length) return fail; let hall = null; /* want: its water is the sea itself, where the way down reaches it */ for (const k of [1, 0.88, 0.78]) { const R = (high ? r.range(15.5, 18) : r.range(19, 22.5)) * k; if (R < 14.2 || hall) continue; hall = leg(c, at, a + s * 0.25, r.range(9, 13), { w: 1.9, h: 9, rad: R, tall: high ? Math.max(15, r.range(18, 23) * k) : r.range(9, 11.5), k: 'hall', shaft: true, spread: 1, drop: [0.7, 1], want: c.world.land.sea == null ? null : c.world.land.sea - c.site.alt + DRY, tries: 24 }); } if (!hall) return fail;
  const back = Math.atan2(at.x - hall.x, at.z - hall.z), water = lake(hall, r, { edge: high ? 0.74 : 0.8, deep: high ? 2.7 : 3.1 }), yaw = high ? back + Math.PI + r.range(-0.3, 0.3) : 0;
  let end = null; for (const t of [0.5, -0.5, 1.1, -1.1, 0]) if (!end) end = leg(c, hall, back + Math.PI + t, r.range(6, 10), { w: 1.8, h: 7, rad: r.range(6.2, 7), tall: 6.2, k: 'nest', y: hall.y, tries: 8 }); if (!end) end = at;
  const e = end === at ? null : end, over = cove(c, hall, water.y, water.r, [back, e ? e.a : back]); if (over) { water.r = over.r; water.x = over.x; water.z = over.z; }
  // bays: the shore goes back here and there
  for (let i = 0; i < 4; i++) { const q = r.next() * 6.2832, d = hall.r * r.range(0.72, 0.9), R = r.range(5, 7.5), x = hall.x + Math.sin(q) * d, z = hall.z + Math.cos(q) * d; if ((over && Math.cos(q - over.room.a) > 0.6) || !c.over(x, hall.y, z, R, hall.h * 0.7) || !c.clear(P(x, hall.y, z), P(x, hall.y, z), R, [hall, ...(e ? [e] : []), at])) continue; hall.lobes.push({ x, z, r: R, h: Math.min(hall.h, 9) * r.range(0.7, 0.95) }); }
  for (const q of way) leg(c, q, q.a + r.sign() * r.range(1.2, 1.8), r.range(4, 7), { w: 1.6, h: 5.5, rad: r.range(3.6, 4.6), tall: 5, k: 'pocket', tries: 6 });
  const o = own(hall, r, c.ways, high ? { slot: r.range(1.6, 2.3), yaw } : { yaw: e ? e.a : 0 }); let centre, treasure; if (e) { o.eye = eyeIn(e, r); const n = o.eye; centre = { x: n.x + n.nx * (e.r * 0.7 + FRONT), y: e.y, z: n.z + n.nz * (e.r * 0.7 + FRONT), R: 1.2 }; const q = r.sign() * e.r * 0.55; treasure = { x: e.x + n.nz * q, y: e.y, z: e.z - n.nx * q }; }
  return { end, full: !!e && hall.r >= 13 && c.rooms.length >= 5 && (!!over || c.take > 5), liquids: [water], centre, treasure, own: o };
}
// tall enough to stand eye to eye with
const eyeIn = (q, r) => { const X = Math.sin(q.a), Z = Math.cos(q.a), d = q.r * 0.9 + FRONT; return { x: q.x + X * d, y: q.y + 1.6, z: q.z + Z * d, r: r.range(1.42, 1.52), nx: -X, nz: -Z, k: [r.next(), r.next(), r.next(), 0] }; };
function own(q, r, ways, { slot = 0, yaw = 0 } = {}) { return { lid: { x: q.x, y: q.y + q.h - 1.5, z: q.z, r: q.r, slot, yaw, size: q.r * 0.98 }, gaps: ways.filter((w) => w.h > 8.5 && w.b.r).slice(0, 6).map((w) => ({ a: P(w.a.x, w.a.y, w.a.z), b: P(w.b.x, w.b.y, w.b.z), h: w.h, r: w.r })), eye: null, seed: r.u32() }; }
export const carve = {
  fjord: (c) => (c.take > 16 ? carve.cleft(c) : halls(c, false)),      /* a hill with no room for a hall gets the small one */ crevasse: (c) => halls(c, true),
  cleft(c) {
    const { r, first } = c, w = r.range(1.6, 2), q = tall(c, first, first.a, r.range(9, 13), { w, h: 10, rad: 4, tall: 6.5, spread: 0.8 }), from = q || first, hall = leg(c, from, from.a, r.range(4, 7), { w: 1.8, h: 7.5, rad: r.range(9, 11), tall: r.range(6.5, 8), k: 'hall', shaft: true, spread: 2.4, tries: 24 }) || leg(c, from, from.a, 4, { w: 1.8, h: 6, rad: 7.6, tall: 6, k: 'hall', shaft: true, spread: 3.6, tries: 30 }); if (!hall) return { end: from, full: false, own: own(from, r, []) };
    const water = lake(hall, r, { edge: 0.72, deep: 1.9, bed: 0.15 }), end = leg(c, hall, hall.a, r.range(3, 6), { w: 1.7, h: 5, rad: r.range(4, 5), tall: 4.8, k: 'nest', y: hall.y, spread: 3, tries: 16 }) || hall; leg(c, from, from.a + r.sign() * 1.5, r.range(3, 6), { w: 1.6, h: 4.6, rad: 3.8, tall: 4.6, k: 'pocket', tries: 8 }); return { end, full: end !== hall && c.rooms.length >= 3, liquids: [water], own: own(hall, r, c.ways, { yaw: end.a }) };
  },
};
// flat under the roof, high over the slit, and even where the Eye is behind it
export function reshape(plan, N) {
  const o = plan.own; if (!o) return null; const { lid, eye } = o, X = Math.sin(lid.yaw), Z = Math.cos(lid.yaw), high = lid.slot ? plan.hall.h - 5.2 : 0;
  return (x, y, z, D) => {
    const u = x - lid.x, v = z - lid.z, l = Math.hypot(u, v); if (l < lid.r * 1.6) { let top = lid.y + N.n(x / 11, 3, z / 11) * 0.5 + Math.max(0, l - lid.r * 1.05) * 2.2; if (lid.slot) top -= high * (1 - (1 - clamp((Math.abs(u * Z - v * X) - lid.slot) / (lid.r - lid.slot), 0, 1)) ** 2.4); D = Math.min(D, top - y); }
    if (eye) { const a = x - eye.x, b = z - eye.z, s = a * eye.nx + b * eye.nz, w = a * eye.nz - b * eye.nx; if (s > -3 && s < 5 && Math.abs(w) < 4.2 && y > eye.y - 4 && y < eye.y + 3.4) { const k = clamp((4.2 - Math.hypot(w, (y - eye.y) * 1.1)) / 1.6, 0, 1); if (s < FRONT + 1) D = lerp(D, Math.min(D, s - FRONT), k); if (s > FRONT) D = Math.max(D, Math.min(s - FRONT, 2.7 - Math.abs(w), eye.y + 2.1 - y, y - eye.y + 1.4)); } }
    return D;
  };
}
// the ice: blue and clear below, white where it is broken, snow blown in on the floor near the mouth. Layers, for it froze from above
export function paint(plan, hues, N) {
  const { wall, wall2, floor } = hues, first = plan.first, c3 = [0, 0, 0]; return (x, y, z, up, c) => {
    const t = clamp(0.5 + N.n(x / 7, y / 1.7, z / 7) * 0.9, 0, 1), k = clamp((up - 0.55) / 0.35, 0, 1), snow = k * clamp(1.4 - Math.hypot(x - first.x, z - first.z) / 14, 0, 1), deep = k * clamp((plan.hall.y - 0.35 - y) / 1.6, 0, 1) * (plan.liquids?.length ? 1 : 0); void c;
    for (let i = 0; i < 3; i++) { let v = lerp(wall[i], wall2[i], t); v = lerp(v, floor[i], k * 0.8); v = lerp(v, 0.74 + i * 0.03, snow * 0.85); c3[i] = lerp(v, [0.05, 0.16, 0.20][i], deep * 0.75); } return c3;
  };
}
