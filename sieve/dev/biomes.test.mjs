// node dev/biomes.test.mjs [planets]: regions are wide, pockets make another biome near, no biome is a crumb, odd places are few, borders are as wide as said,
// and a point is the same whoever asks and in what order. Speed is measured against one call of the noise, so that a busy computer does not matter
import assert from 'node:assert/strict';
import * as Num from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { Terrain } from '../src/planet/terrain.js';
import { biomesOf, biomeAt, biosOf, LIVING } from '../src/planet/biomes.js';
import { Rng } from '../src/core/hash.js';
import { trial } from './biomes.js';
Num.build();
const COUNT = Number(process.argv[2] || 8), worlds = [], plain = []; for (let n = 1000; worlds.length < COUNT; n += 37) { const w = makeWorld(n, Num.sunOf(n)); if (w.kind === 'land') worlds.push(trial(w)), plain.push(w); }
const TYPES = ['tally', 'blackwell', 'stillwood', 'underglass'], lifeless = TYPES.map((t, i) => trial(plain[i % COUNT], t)), med = (a) => a.sort((x, y) => x - y)[a.length >> 1], pct = (v) => (v * 100).toFixed(0) + '%';
const spin = (r) => { const y = r.range(-1, 1), a = r.range(0, 6.2832), l = Math.sqrt(1 - y * y); return [Math.cos(a) * l, y, Math.sin(a) * l]; };
const way = (d, r) => { const t = spin(r), k = t[0] * d[0] + t[1] * d[1] + t[2] * d[2], e = t.map((v, i) => v - d[i] * k), l = Math.hypot(...e); return e.map((v) => v / l); }, go = (d, e, s) => d.map((v, i) => v * Math.cos(s) + e[i] * Math.sin(s)), o = {}, o2 = {};
{ // generation 0 and moons have none, and nothing breaks there
  const w = makeWorld(1000, Num.sunOf(1000)), T = new Terrain(w); assert.equal(biomesOf(w).length, 0); assert.equal(biomeAt(T, 0, 1, 0, o).bio, null); assert.equal(o.edge, 0);
}
let worst = 1; const all = { cross: [], near12: 0, near30: 0, land: 0, bare: 0, lost: 0 };
for (const w of [...worlds, ...lifeless]) {
  const T = new Terrain(w), R = T.R, B = biosOf(T), list = biomesOf(w), r = new Rng(w.n, 'test'), large = list.filter((b) => b.role === 'large'), share = {}, living = !w.type, wood = new Set(list.filter((b) => b.wood).map((b) => b.id)); let land = 0, pocket = 0, odd = 0, strip = 0;
  assert(large.length >= (living ? 4 : 3) && large.length <= 5, 'four or five biomes'); if (living) { assert(list.filter((b) => b.role === 'odd').length === 1); assert(large.some((b) => b.wood) && large.some((b) => !b.wood), 'a wood and an open one'); for (const b of large) assert(LIVING.includes(b)); }
  const dry = (d) => T.sea === null || T.sample(d[0], d[1], d[2], 100).alt > T.sea;
  for (let i = 0; i < 6000; i++) { const d = spin(r); if (!dry(d)) continue; land++; biomeAt(T, ...d, o); share[o.bio] = (share[o.bio] || 0) + 1; pocket += o.kind === 1; odd += o.kind === 2; strip += o.edge > 0; }
  const least = Math.min(...large.map((b) => (share[b.id] || 0) / land)); worst = Math.min(worst, least);
  // crossings of regions, pockets left out: walk 60 km in steps of 50 m
  const len = []; for (let k = 0; k < 6; k++) { const d = spin(r), e = way(d, r); let was = null, from = 0; for (let s = 0; s < 60000; s += 50) { biomeAt(T, ...go(d, e, s / R), o); if (o.kind) continue; if (o.bio !== was) { if (was && from) len.push(s - from); was = o.bio; from = s || 1e-9; } } }
  // landings: how far to another biome, and to wood, looking along rings
  let n12 = 0, n30 = 0, L = 0, open = 0, lost = 0; for (let i = 0; L < 40 && i < 900; i++) { const d = spin(r); if (!dry(d)) continue; L++; const here = biomeAt(T, ...d, o).bio, treeless = living && !wood.has(here) && o.kind !== 2; let far = 9e9, tree = 9e9; const e = way(d, r), f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
    for (let s = 60; s <= 3000 && (far > 1e9 || (treeless && tree > 1e9 && s <= 1500)); s += 80) { const m = Math.ceil(s * 6.2832 / 110); for (let k = 0; k < m; k++) { const a = k / m * 6.2832, q = go(d, e.map((v, c) => v * Math.cos(a) + f[c] * Math.sin(a)), s / R); biomeAt(T, ...q, o); if (o.bio !== here && far > s) far = s; if (wood.has(o.bio) && tree > s) tree = s; } }
    n12 += far <= 1200; n30 += far <= 3000; if (treeless) { open++; lost += tree > 1500; } }
  if (living) { all.cross.push(...len); all.near12 += n12; all.near30 += n30; all.land += L; all.bare += open; all.lost += lost; assert(B.odd.length >= 5 && B.odd.length <= 12, 'odd places: ' + B.odd.length); for (const s of B.odd) assert.equal(biomeAt(T, ...B.unbend([s.x, s.y, s.z], 9), o).kind, 2, 'an odd place is there'); }
  console.log(String(w.n).padEnd(6), (w.type || 'living').padEnd(11), `${(R / 1000).toFixed(0)} km`, 'crossing', String(Math.round(med(len))).padStart(5), 'm  within 1.2 km', pct(n12 / L), ' 3 km', pct(n30 / L), ' odd', B.odd.length, ' pockets', pct(pocket / land), ' strips', pct(strip / land), ' ', large.map((b) => `${b.id} ${pct((share[b.id] || 0) / land)}`).join(', '));
  assert(least >= 0.08, `${w.n} ${w.type}: every large biome holds 8% of the land`); assert(med(len) > 1800 && med(len) < 6000, 'regions are kilometres wide');
}
console.log('living planets together: median crossing', med(all.cross), 'm; another biome within 1.2 km of', pct(all.near12 / all.land), 'and within 3 km of', pct(all.near30 / all.land), '; open land without wood within 1.5 km', pct(all.lost / all.bare), '; smallest share', pct(worst));
assert(med(all.cross) >= 2300); assert(all.near12 / all.land > 0.8); assert(all.near30 / all.land > 0.99); assert(all.lost / all.bare < 0.05);
{ // the same from another worker, the other way round, and for a landform that asks while the ground is being made
  const w = worlds[COUNT - 1], a = new Terrain(w), c = new Terrain(structuredClone(w)), r = new Rng(5, 'order'), P = Array.from({ length: 6000 }, () => spin(r)), key = (T, d, k = 1) => { biomeAt(T, d[0] * k, d[1] * k, d[2] * k, o); return [o.bio, o.bio2, o.edge, o.gap, o.here, o.kind, o.place].join(); };
  a.sample(...P[0]); const alt = P.slice(0, 50).map((d) => a.alt(d)), A = P.map((d) => key(a, d)), Z = P.slice().reverse().map((d) => key(c, d)).reverse(); assert.deepEqual(A, Z); assert.equal(key(a, P[9]).split(',')[0], key(a, P[9], w.radius).split(',')[0], 'meters or a direction'); assert.deepEqual(P.slice(0, 50).map((d) => a.alt(d)), alt, 'asking leaves the ground alone');
  class Asks extends Terrain { sample(x, y, z, cut) { const q = super.sample(x, y, z, cut); q.alt += biomeAt(this, x, y, z, this.q || (this.q = {})).edge * 9; return q; } } const t = new Asks(structuredClone(w)); assert.deepEqual(P.slice(0, 2000).map((d) => key(t, d)), A.slice(0, 2000), 'ground that asks for its biome finds the same ones');
}
{ // borders: a strip is as wide as the pair wants, both sides say the same there, the two mix half and half on the line, in clumps
  const T = new Terrain(worlds[0]), B = biosOf(T), R = T.R, r = new Rng(3, 'edge'), ids = B.ids, ratio = [], clump = []; let half = 0, seen = 0, jump = 0, steps = 0;
  for (let k = 0; k < 40; k++) { const d = spin(r), e = way(d, r); biomeAt(T, ...d, o); for (let s = 25; s < 12000; s += 25) { const was = o.bio, kind = o.kind; biomeAt(T, ...go(d, e, s / R), o); if (o.bio === was || kind || o.kind) continue;
    let lo = s - 25, hi = s; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (biomeAt(T, ...go(d, e, m / R), o2).bio === was) lo = m; else hi = m; } const p = go(d, e, lo / R); biomeAt(T, ...p, o2); if (o2.edge < 0.97) { jump++; steps++; continue; } steps++; const pair = o2.bio2, W = B.half[ids.indexOf(o2.bio) * ids.length + ids.indexOf(pair)];
    // straight away from the line: the way on which gap grows most
    let best = 0; for (let a = 0; a < 24; a++) { const f = way(p, r), g = biomeAt(T, ...go(p, f, W * 0.7 / R), o2).bio === was ? o2.gap : 0; if (g > best) best = g; } if (best) ratio.push(best / (W * 0.7)); const f = way(p, r); let run = 0, h = null; for (let q = -400; q < 400; q += 4) { biomeAt(T, ...go(p, f, q / R), o2); if (o2.edge < 0.6) { h = null; run = 0; continue; } seen++; half += o2.here === o2.bio2; if (h !== null && o2.here !== h) { clump.push(run); run = 0; } h = o2.here; run += 4; } } }
  console.log('borders', steps, ' without a strip', jump, ' true width against said, middle half', med(ratio).toFixed(2), ratio[ratio.length >> 2].toFixed(2), 'to', ratio[(ratio.length * 3) >> 2].toFixed(2), ' the other plants in the inner strip', pct(half / seen), ' clumps', med(clump), 'm');
  assert(jump / steps < 0.03); assert(ratio[ratio.length >> 2] > 0.6 && ratio[(ratio.length * 3) >> 2] < 1.6); assert(half / seen > 0.3 && half / seen < 0.5); assert(med(clump) >= 12 && med(clump) <= 45);
}
{ // time, as the builder asks: patches of 33 by 33 points
  const T = new Terrain(worlds[0]), R = T.R, P = []; for (let k = 0; k < 60; k++) { const d = spin(new Rng(k, 'time')), s = [30, 120, 500][k % 3] / 33; for (let i = 0; i < 1089; i++) P.push([d[0] + (i % 33) * s / R, d[1] + ((i / 33) | 0) * s / R, d[2]]); } for (const p of P) biomeAt(T, p[0], p[1], p[2], o);
  const cpu = () => process.cpuUsage().user, best = (f) => { let b = 1e12; for (let k = 0; k < 7; k++) { const t = cpu(); for (const p of P) f(p); b = Math.min(b, cpu() - t); } return b / P.length; }, g = best((p) => T.sample(p[0], p[1], p[2])), b = best((p) => biomeAt(T, p[0], p[1], p[2], o)), N = biosOf(T).N; let sink = 0; const n = best((p) => { const x = p[0] * R, y = p[1] * R, z = p[2] * R; for (let i = 0; i < 10; i++) sink += N.n(x / 300 + i, y / 300, z / 300); }) / 10, calm = b / n * 0.04;      // one noise is 0.04 on this computer at rest (core/noise.js)
  console.log('time: ground', g.toFixed(2), 'biome', b.toFixed(3), 'microseconds a point here, now;', pct(b / g), 'of the ground; at rest about', calm.toFixed(2)); assert(calm < 0.4 && sink !== 0.5, 'a biome costs less than 0.4 microseconds');
}
console.log('ok');
