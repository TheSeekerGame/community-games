// node dev/living.test.mjs [planets]: what grows where on the living planets of generation 1. Two places share few plants, every old plant has kept a home, each wood has its ruler,
// wood and fibre are near any landing, neighbours are told apart from a kilometre off, and generation 0 knows nothing of all this
import assert from 'node:assert/strict';
import * as Num from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { Terrain } from '../src/planet/terrain.js';
import { biomesOf, biomeAt } from '../src/planet/biomes.js';
import { coatsOf, seen } from '../src/planet/coats.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { Builder } from '../src/planet/build.js';
import { faceOf } from '../src/planet/cube.js';
import { toLab } from '../src/core/color.js';
import { Rng } from '../src/core/hash.js';
import { trial } from './biomes.js';
Num.build(); { const { GEN, SEEN, keyOf } = await import('../src/universe/types.js'); GEN.now = GEN.home = 0; for (let n = 1000; n < 3000; n += 37) SEEN.add(keyOf(n, 0, Num.sunOf(n))); }      // plain ones, without an order of their own
const COUNT = Number(process.argv[2] || 7), plain = []; for (let n = 1000; plain.length < COUNT; n += 37) { const w = makeWorld(n, Num.sunOf(n)); if (w.kind === 'land') plain.push(w); }
const med = (a) => a.sort((x, y) => x - y)[a.length >> 1], pct = (v) => (v * 100).toFixed(0) + '%', spin = (r) => { const y = r.range(-1, 1), a = r.range(0, 6.2832), l = Math.sqrt(1 - y * y); return [Math.cos(a) * l, y, Math.sin(a) * l]; };
const axes = (d) => { const l = Math.hypot(d[0], d[2]) || 1, e = [d[2] / l, 0, -d[0] / l]; return [e, [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]]]; }, go = (d, [e, f], a, s) => { const c = Math.cos(s), k = Math.sin(s); return d.map((v, i) => v * c + (e[i] * Math.cos(a) + f[i] * Math.sin(a)) * k); };
const open = (s) => !s.niche.under && !s.niche.shore && !s.niche.at && !(s.veil >= 0) && !s.niche.geo && !s.loose, o = {}, shares = [], rules = [0, 0, 0], hills = [0, 0], worst = { tree: 0, old: 1, apart: 9 };
for (const p of plain) {
  const w = trial(p), T = new Terrain(w), R = T.R, eco = ecologyOf(w), before = ecologyOf(p), L = biomesOf(w), r = new Rng(w.n, 'living'), F = eco.flora.filter((s) => open(s) && s.bio), dry = (d) => T.sea === null || T.sample(d[0], d[1], d[2], 100).alt > T.sea + 1;
  assert(before.flora.every((s) => !s.bio && !s.niche.law) && before.fauna.every((s) => !s.bio), 'generation 0 has no biomes'); assert.equal(new Set(eco.flora.map((s) => s.id)).size, eco.flora.length, 'no two alike');
  const share = {}, spots = []; let land = 0; for (let i = 0; i < 9000 && spots.length < 2400; i++) { const d = spin(r); if (!dry(d)) continue; land++; const b = biomeAt(T, ...d, o).here; share[b] = (share[b] || 0) + 1 / 1; spots.push(b); }
  const part = (s) => Object.keys(s.bio).reduce((a, id) => a + (share[id] || 0) / land, 0);
  // two random places: what they have in common of all that grows at both
  const sets = Object.fromEntries(L.map((b) => [b.id, F.filter((s) => s.bio[b.id] >= 0.05)])); let sum = 0, n = 0; for (let i = 0; i + 1 < spots.length; i += 2) { const a = sets[spots[i]], b = sets[spots[i + 1]]; assert(a.length && b.length, `something grows in ${spots[i]}`); sum += 2 * a.filter((s) => b.includes(s)).length / (a.length + b.length); n++; } shares.push(sum / n);
  for (const s of F) if (s.role === 'tree') worst.tree = Math.max(worst.tree, part(s));
  const now = new Map(eco.flora.map((s) => [s.id, s])); for (const s of before.flora) { assert(now.has(s.id), 'an old plant is gone'); const q = now.get(s.id); if (q.bio) worst.old = Math.min(worst.old, part(q)); }
  // the ruler, the companion and the surprise, by how many stand in the woods, and the same from another worker
  const A = new Builder(w, eco), B = new Builder(structuredClone(w), ecologyOf(structuredClone(w))), N = 2 ** Math.round(Math.log2(Math.PI / 2 * R / 78)), trees = eco.flora.filter((s) => s.role === 'tree' && s.bio), f = [0, 0, 0]; let nodes = 0;
  for (let i = 0; i < 6000 && nodes < 24; i++) { const d = spin(r); biomeAt(T, ...d, o); if (!['tall', 'glades', 'snow'].includes(o.bio) || o.gap < 110 || o.kind || !dry(d)) continue; faceOf(d, f); const at = (v) => Math.min(N - 1, Math.floor((v + 1) / 2 * N)), lv = Math.log2(N), S = A.scatter(f[0], lv, at(f[1]), at(f[2]), trees); S.sets.forEach((x, k) => { rules[trees[k].niche.law.rank] += x.length / 8; }); if (nodes++ < 3) assert.deepEqual(B.scatter(f[0], lv, at(f[1]), at(f[2]), trees).sets, S.sets, 'another worker plants the same'); }
  // from any landing: wood and fibre within 1.5 km
  const wood = new Set(L.filter((b) => F.some((s) => s.role === 'tree' && s.bio[b.id] >= 0.05)).map((b) => b.id)), fibre = new Set(L.filter((b) => F.some((s) => (s.role === 'shrub' || s.role === 'reed') && s.bio[b.id] >= 0.05)).map((b) => b.id)); let lost = 0, m = 0;
  for (let i = 0; m < 200 && i < 1200; i++) { const d = spin(r); if (!dry(d)) continue; m++; const X = axes(d); let a = false, b = false; for (let s = 0; s <= 1500 && !(a && b); s += 75) { const c = s ? Math.ceil(s * 6.2832 / 110) : 1; for (let k = 0; k < c && !(a && b); k++) { const q = go(d, X, k / c * 6.2832, s / R), id = biomeAt(T, ...q, o).here; if ((!a && wood.has(id) || !b && fibre.has(id)) && dry(q)) { a ||= wood.has(id); b ||= fibre.has(id); } } } if (!a || !b) lost++; }
  // hilltops: 30 m above what lies 500 m off. Two biomes in sight, along rays over the hills
  let tops = 0, two = 0; for (let i = 0; i < 2500 && tops < 30; i++) { let d = spin(r), h = T.alt(d); const X = axes(d); for (let k = 0; k < 14; k++) { let best = null; for (let a = 0; a < 6; a++) { const q = go(d, X, a * 1.0472, 70 / R), z = T.alt(q); if (z > h) { h = z; best = q; } } if (!best) break; d = best; } if (T.sea !== null && h < T.sea + 5) continue; const Y = axes(d); let low = 0; for (let a = 0; a < 8; a++) low += T.alt(go(d, Y, a * 0.7854, 500 / R)) / 8; if (h - low < 30) continue; tops++;
    const seenIds = new Set([biomeAt(T, ...d, o).bio]); for (let a = 0; a < 16 && seenIds.size < 2; a++) { let top = -9; for (let s = 60; s < 3000; s += s < 600 ? 60 : 150) { const q = go(d, Y, a * 0.3927, s / R), z = T.alt(q), rise = (z - h - 1.7 - s * s / (2 * R)) / s; if (rise < top - 0.0005) continue; top = Math.max(top, rise); if (T.sea !== null && z < T.sea) continue; seenIds.add(biomeAt(T, ...q, o).bio); if (seenIds.size > 1) break; } } two += seenIds.size > 1; } hills[0] += two; hills[1] += tops;
  // from a kilometre off: a colour and a height of trees
  const C = coatsOf(w), G = L.filter((b) => b.role === 'large'), tall = (id) => Math.max(0, ...F.filter((s) => s.role === 'tree' && s.bio[id] >= 0.5 && s.niche.law.rank === 0).map((s) => s.size)); for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { const a = toLab(seen(C[G[i].id])), b = toLab(seen(C[G[j].id])), c = Math.hypot(a[0] - b[0], 1.6 * (a[1] - b[1]), 1.6 * (a[2] - b[2])), t = Math.abs(tall(G[i].id) - tall(G[j].id)); worst.apart = Math.min(worst.apart, Math.max(c / 0.07, t / 5)); assert(c > 0.07 || t > 5, `${w.n}: ${G[i].id} and ${G[j].id} look alike from afar`); }
  console.log(String(w.n).padEnd(6), 'plants shared', pct(sum / n), ' landings without wood or fibre', `${lost} of ${m}`, ' hilltops with two biomes', `${two} of ${tops}`); assert(lost / m < 0.05, 'wood and fibre within 1.5 km');
}
const all = rules[0] + rules[1] + rules[2]; console.log('median', pct(med(shares)), 'worst', pct(shares[shares.length - 1]), ' most land of one tree', pct(worst.tree), ' least land of an old plant', pct(worst.old), ' ruler, companion, surprise', rules.map((v) => pct(v / all)).join(' '), ' hilltops', pct(hills[0] / hills[1]), ' least apart', worst.apart.toFixed(2));
assert(shares[shares.length >> 1] <= 0.35); assert(shares[shares.length - 1] <= 0.45); assert(worst.tree <= 0.4); assert(worst.old >= 0.08); assert(hills[0] / hills[1] >= 0.7); assert(rules[0] / all > 0.7 && rules[0] / all < 0.9 && rules[1] / all > 0.08 && rules[2] / all > 0.015 && rules[2] / all < 0.1);
{ // the third lamp asks for one flower of planet 8000 (ruins/elsewhere.js)
  for (const v of [makeWorld(8000, Num.sunOf(8000), { gen: 1 })]) { const s = ecologyOf(v).flora.find((x) => x.id === 191651742); assert(s, 'the ember flower grows'); }
}
console.log('ok');
