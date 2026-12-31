// The hands that furnish a cave: what decor.js uses for today's caves and what every family gets in its decor(k). Pure; runs with build.js in the worker. Everything in the cave's own numbers.
//   toolsOf(world, site, plan, F, way, hues, name) -> k
//     k.r          chance, an Rng called `name`; more of them: k.rng(name)
//     k.D(x, y, z) meters to the rock, below 0 in it        k.W(x, y, z) meters to the day on foot        k.up k.down (x, y, z, far) -> y of the ceiling or the floor, or null        k.tilt(x, y, z) -> the way the rock faces there
//     k.lane(x, y, z) how far it is to the middle of the nearest way        k.free(x, z, y, d) nothing stands within d        k.put(x, z, y, d) something does now
//     k.inRoom(q, from, to) k.byWay(w) -> { x, y, z } on the floor, or null: never in the water
//     k.at(x, y, z, (b) => ..) build something there with the Mesher b (gfx/kit.js): pieces near each other become one mesh        k.kit(x, y, z) that mesh
//     k.shine(x, y, z, color, strength, radius) light on the walls        k.stone(-0.5..0.5) a colour of the rock        k.solids.push({ x, z, y0, y1, r }) what stops the feet        k.stars.push(x, y, z, size, 0|1, 0..1) a small light
//     k.keys the strong lights in the stone itself, [x, y, z, r]        k.rockForm how it breaks and drips (deep.js), k.rise how much a floor of steps goes up toward the edge
//     k.sow(key, n, place, { d, flat, own, size: [0.85, 1.25] }) up to n finds of that key: d apart, on ground at least so flat (0..1), own meters off the ways        k.pick(0..1) a room, the deeper the higher
import { Mesher } from '../gfx/kit.js';
import { Rng } from '../core/hash.js';
import { mix } from '../core/color.js';
import { clamp, lerp, TAU } from '../core/math.js';
import { sampler } from './build.js';
import { toWay } from './plan.js';
import { DRIP } from './deep.js';

export function toolsOf(world, site, plan, F, way, hues, name) {
  const r = new Rng(site.seed, name), D = sampler({ ...F.grid, d: F.G }, 1, -8), W = sampler(way, 1, 0), { rooms, ways } = plan, glows = [], keys = [], solids = [], rockForm = plan.deep ? DRIP[plan.deep.built.kind] : plan.rock, rise = plan.deep?.inner?.what === 'steps' ? 0.2 : 0, stars = [], lakes = [], spots = { sleepers: [], pillars: [], motes: [], path: [], grazers: [], floaters: [], striders: [] };
  const down = (x, y, z, m = 46) => { if (D(x, y, z) <= 0) return null; for (let k = 0; k < m; k += 0.16) if (D(x, y - k, z) <= 0) return y - k + 0.06; return null; }, up = (x, y, z, m = 46) => { if (D(x, y, z) <= 0) return null; for (let k = 0; k < m; k += 0.16) if (D(x, y + k, z) <= 0) return y + k - 0.06; return null; };
  const tilt = (x, y, z) => { const e = 0.5, gx = D(x + e, y, z) - D(x - e, y, z), gy = D(x, y + e, z) - D(x, y - e, z), gz = D(x, y, z + e) - D(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l]; }, lane = (x, y, z) => { let m = 9; for (const w of ways) if (Math.abs(lerp(w.a.y, w.b.y, 0.5) - y) < 6) m = Math.min(m, toWay(w, x, z)); return m; };
  const used = [], free = (x, z, y, d) => used.every((o) => Math.hypot(o.x - x, o.z - z) > d + o.d || Math.abs(o.y - y) > 5), put = (x, z, y, d) => used.push({ x, z, y, d });
  for (const p of plan.pillars) put(p.x, p.z, p.y, p.r * 0.8 + 0.4);
  // somewhere on the floor of a room, or beside a way
  const liquids = plan.liquids || [], wet = (x, y, z) => { for (const o of liquids) if (Math.hypot(o.x - x, o.z - z) < o.r + 0.3 && y < o.y + 0.1 && y > o.y - 9) return true; return false; };
  const inRoom = (q, a = 0, b = 0.95) => { const t = r.next() * TAU, d = q.r * lerp(a, b, Math.sqrt(r.next())), x = q.x + Math.sin(t) * d, z = q.z + Math.cos(t) * d, y = down(x, q.y + (q.hill ? 3.4 : 1.6) + rise * q.r, z, (q.hill || q.bowl ? 9 : 6) + rise * q.r); return y === null || (plan.deep && !(W(x, y + 0.9, z) < 900)) || y < (q.lake ?? -1e9) + 0.1 || wet(x, y, z) ? null : { x, y, z }; };
  const byWay = (w) => { const t = r.range(0.1, 0.9), s = r.sign() * w.r * r.range(0.55, 0.85), dx = w.b.x - w.a.x, dz = w.b.z - w.a.z, l = Math.hypot(dx, dz), x = lerp(w.a.x, w.b.x, t) + dz / l * s, z = lerp(w.a.z, w.b.z, t) - dx / l * s, y = down(x, lerp(w.a.y, w.b.y, t) + 1.2, z, 4); return y === null ? null : { x, y, z }; };
  const placed = [], parts = new Map(), kit = (x, y, z) => { const k = `${Math.round(x / 22)},${Math.round(z / 22)},${Math.round(y / 14)}`; let o = parts.get(k); if (!o) parts.set(k, o = { at: [x, y, z], b: new Mesher() }); return o; }, at = (x, y, z, f) => { const o = kit(x, y, z), from = o.b.count; o.b.push().translate(x - o.at[0], y - o.at[1], z - o.at[2]); f(o.b); o.b.pop(); placed.push({ x, y, z, o, from, to: o.b.count }); };
  const shine = (x, y, z, c, k, rad) => glows.push({ x, y, z, c, k, r: rad }), stone = (y) => mix(hues.wall, hues.wall2, clamp(0.4 + y, 0, 1));
  let deep = null; const pick = (from) => { deep ||= [...rooms].map((q) => [W(q.x, q.y + 1.2, q.z), q]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); return deep[Math.min(deep.length - 1, Math.floor(lerp(from, 1, r.next()) * deep.length))]; };
  const sow = (key, n, place, { d = 0.8, flat = 0.5, own = 1.2, size = [0.85, 1.25] } = {}) => { const L = spots[key] || (spots[key] = []); for (let t = 0; t < n * 14 && L.length < n; t++) { const p = place(); if (!p || W(p.x, p.y + 0.6, p.z) < 6 || !free(p.x, p.z, p.y, d) || lane(p.x, p.y, p.z) < own) continue; if (tilt(p.x, p.y + 0.1, p.z)[1] < flat || D(p.x, p.y + 0.9, p.z) < 0.35) continue; put(p.x, p.z, p.y, d); L.push({ x: p.x, y: p.y - 0.05, z: p.z, s: r.range(...size), yaw: r.next() * TAU }); } return L; };
  return { world, site, plan, hues, F, rooms, ways, glows, keys, rockForm, rise, solids, stars, lakes, spots, liquids, placed, parts, r, rng: (n) => new Rng(site.seed, n), D, W, down, up, tilt, lane, free, put, inRoom, byWay, wet, kit, at, shine, stone, pick, sow };
}
