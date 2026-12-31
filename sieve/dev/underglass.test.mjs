// node dev/underglass.test.mjs: Underglass. Out of the water one always gets, the sea is deep enough, everyone agrees about ice, the ground costs no more than another, and caves find their slopes
import assert from 'node:assert/strict';
import * as Num from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { heapOf } from '../src/craft/heaps.js';
import { GEN, planetOf, fuelOf, reportOf } from '../src/universe/types.js';
import { Terrain } from '../src/planet/terrain.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { gradesOf } from '../src/craft/grades.js';
import { kindOf, bandOf, propsOf } from '../src/craft/matter.js';
import { sunkOf, deepOf } from '../src/ruins/finds.js';
import { cavesNear } from '../src/caves/plan.js';
import { buildRelic } from '../src/life/relics.js';
import { eyesOf, eyeNear } from '../src/types/underglass/eyes.js';
import { crackMap } from '../src/types/underglass/cracks.js';
import { Rng } from '../src/core/hash.js';
Num.build(); GEN.now = GEN.home = 1; const ok = (s) => console.log('ok ', s), H = Num.place(213799), near = [];
for (const s of Num.sunsNear(...H, 24, 400)) { const p = planetOf(s.n); if (p) near.push([Math.hypot(...Num.place(s.n).map((v, i) => v - H[i])), p, s.n]); } near.sort((a, b) => a[0] - b[0]);
const of = (t) => near.filter((l) => l[1].type === t && l[1].n !== 19110).map((l) => makeWorld(l[1].n, l[2])), W = of('underglass'), T = W.map((w) => new Terrain(w)), spin = (r) => { const y = r.range(-1, 1), a = r.range(0, 6.2832), l = Math.sqrt(1 - y * y); return [Math.cos(a) * l, y, Math.sin(a) * l]; }, unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
const axes = (d) => { const a = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], E = unit([a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]); return [E, [d[1] * E[2] - d[2] * E[1], d[2] * E[0] - d[0] * E[2], d[0] * E[1] - d[1] * E[0]]]; };
assert(W.length >= 3);
{ // out of the water: from any place in it there is a way to swim to a bank that one can walk up (seeker/controller.js slides back over 0.86 rad)
  let n = 0, most = 0, steep = 0; for (const [k, t] of T.slice(0, 3).entries()) { const r = new Rng(9 + k, 'swim'), R = t.R; for (let i = 0, m = 0; i < 6000 && m < 45; i++) {
    const d = spin(r); if (t.sample(...d).alt > t.sea - 3) continue; m++; n++; const [E, N] = axes(d); let best = 1e9;
    for (let a = 0; a < 16; a++) { const c = Math.cos(a * 0.3927), s = Math.sin(a * 0.3927), at = (x) => t.sample(...unit(d.map((v, j) => v + (E[j] * c + N[j] * s) * x / R))).alt - t.sea; let x = 0; for (; x < best && at(x) < 0; x += 6); if (x >= best || x > 900) continue; let q = x - 6; while (at(q) < 0) q += 0.5; let fine = true, was = at(q - 2), z = q - 2; for (; z < q + 40 && was < 1.2; z += 1) { const h = at(z + 1); if (Math.atan(h - was) > 0.8) { fine = false; break; } was = h; } if (fine && was >= 1.2) best = x; else steep++; }
    assert(best < 900, `${W[k].name}: no way out of the water at ${d}`); most = Math.max(most, best); } }
  assert(n > 90); ok(`${n} places in the water: a way out of each, ${Math.round(most)} m at most (${steep} banks too steep, another was near)`);
}
{ // the sea floor: deep enough for the two grades that lie there, and they can be reached
  const sunk = []; W.forEach((w, i) => { const G = gradesOf(w); assert([7, 8].includes(G.sea), w.name); if (i > 2) return; let k = 0; for (const d of [[0, 0, 1], [1, 0, 0], [0, 1, 0], [0.6, 0, 0.8], [-0.6, 0.8, 0], [0, -0.6, 0.8]]) for (const v of deepOf(w).near(d, 14000, []).slice(0, 40)) { const s = sunkOf(T[i], v); if (s) k++; } sunk.push(k); assert(k >= 6, `${w.name}: ${k} on the sea floor`); }); ok(`${W.length} seas, grades ${[...new Set(W.map((w) => gradesOf(w).sea))].sort().join(' and ')}, a place to dive for them in ${sunk.join(', ')} of 240 tries`);
}
{ // ice: the scan, the ground and the workshop say the same, and nothing takes it yet
  for (const w of W) { assert.equal(fuelOf(w), 'ice'); assert.equal(reportOf(w).fuel, 'ice'); const e = ecologyOf(w), I = [...e.flora, ...e.minerals].filter((s) => s.fuel); assert.equal(I.length, 2); for (const s of I) { assert.equal(kindOf(s), 'ice'); assert.equal(bandOf(s), 1); assert(!s.take); const it = { kind: 'ice', props: propsOf(s) }; assert.equal(heapOf(it), null, 'ice pays for nothing'); } }
  const w = W[0]; for (const s of ecologyOf(w).minerals.concat(ecologyOf(w).flora).filter((s) => s.relic)) { const b = buildRelic(s, w), tris = b.lods.map((g) => (g.index ? g.index.count : g.attributes.position.count) / 3); assert(tris[0] <= 1200 && tris[1] <= 300 && tris[2] <= 60, `${s.relic}: ${tris}`); } ok('ice is fuel, of level 1, and stays where it is');
}
{ // what a point of the ground costs, against a remnant in the same run, turn and turn about: seconds mean nothing on a busy computer
  const A = new Terrain(of('remnant')[0]), B = T[0], r = new Rng(3, 'time'), P = Array.from({ length: 40 }, () => spin(r)).flatMap((p) => Array.from({ length: 40 }, (_, i) => unit([p[0] + i * 3e-5, p[1] + (i % 7) * 3e-5, p[2]]))), run = (t) => { const c = performance.now(); for (const d of P) t.sample(d[0], d[1], d[2], 2); return performance.now() - c; }; let a = 1e9, b = 1e9; for (let i = 0; i < 50; i++) { a = Math.min(a, run(A)); b = Math.min(b, run(B)); } assert(b < a * 1.35, `${b / a} of a remnant`); ok(`a point costs ${(b / a).toFixed(2)} of one on a remnant`);
}
{ // slopes for caves: a mouth near most dry places
  let n = 0, k = 0, low = 0, all = 0; for (const [i, w] of W.slice(0, 3).entries()) { const r = new Rng(5, 'caves'); for (let m = 0; m < 34;) { const d = spin(r); if (T[i].alt(d) < T[i].sea) continue; m++; n++; const L = cavesNear(w, d, 350); if (L.length) k++; for (const s of L) { all++; if (s.alt < T[i].sea + 13.6) low++; assert(s.alt >= T[i].sea + 4.4); } } } assert(k >= n * 0.42, `${k} of ${n}`); assert(low >= all * 0.45, `${low} of ${all}`); ok(`a cave within 350 m of ${k} in ${n} places, ${low} of ${all} mouths at the height of the plain`);
}
{ // the same ground whoever asks and in whatever order, and no wall where a region or a plate ends
  const a = new Terrain(W[1]), b = new Terrain(W[1]), r = new Rng(4, 'same'), P = Array.from({ length: 400 }, () => spin(r)), x = P.map((d) => a.sample(...d).alt), y = P.slice().reverse().map((d) => b.sample(...d).alt).reverse(); assert.deepEqual(x, y);
  let most = 0; for (const d of P.slice(0, 60)) { const [E] = axes(d); let was = null; for (let m = 0; m < 300; m++) { const h = a.sample(...unit(d.map((v, i) => v + E[i] * m * 0.5 / a.R)), 0).alt; if (was !== null && was > a.sea && h > a.sea) most = Math.max(most, Math.abs(h - was)); was = h; } } assert(most < 5, `a step of ${most} m in half a meter`); ok(`no wall but the side of a block: at most ${most.toFixed(2)} m in half a meter`);
}
{ // the large ones: on two planets in three or so, few, always the same, under clear flat ice
  const with_ = W.filter((w) => eyesOf(w).length); assert(with_.length >= 2 && with_.length < W.length); const w = with_[0], t = T[W.indexOf(w)], L = eyesOf(w); let k = 0; for (const e of L.slice(100, 220)) { const q = eyeNear(t, e, 800); if (!q) continue; k++; assert(Math.abs(t.sample(q[0], q[1], q[2]).alt - t.sea - 1.6) < 1.5 && t.mark > 0.8); } assert(k > 10); const M = crackMap(); assert.equal(M.length, 1024 * 1024 * 4); ok(`${L.length} places for a large one on ${w.name}, ${k} of 120 under clear ice`);
}
