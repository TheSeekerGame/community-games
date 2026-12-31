// node dev/blackwell.test.mjs: the ground of the oil deserts, and what they are made of
import assert from 'node:assert/strict';
import * as Num from '../src/core/numbers.js';
import { Rng } from '../src/core/hash.js';
import { makeWorld } from '../src/universe/world.js';
import { heapOf } from '../src/craft/heaps.js';
import { GEN, planetOf, fuelOf } from '../src/universe/types.js';
import { Terrain } from '../src/planet/terrain.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { nameSpecies } from '../src/essence/names.js';
import { kindOf, bandOf } from '../src/craft/matter.js';
import { buildRelic } from '../src/life/relics.js';
import { cavesNear, realOf } from '../src/caves/plan.js';
import { spotOf, groveOf } from '../src/ruins/finds.js';
Num.build(); const ok = (s) => console.log('ok ', s); GEN.now = GEN.home = 1;
const H = Num.place(213799), W = []; for (const s of Num.sunsNear(...H, 60, 3000).map((s) => [Math.hypot(...Num.place(s.n).map((v, i) => v - H[i])), s.n]).sort((a, b) => a[0] - b[0])) { const p = planetOf(s[1]); if (p?.type === 'blackwell' && W.push(makeWorld(p.n, s[1])) === 4) break; } assert.equal(W.length, 4);
const Ts = W.map((w) => new Terrain(w)), r = new Rng(77), dirIn = (a = 0.8) => { const y = r.range(-a, a), f = r.range(0, 6.2832), l = Math.sqrt(1 - y * y); return [l * Math.sin(f), y, l * Math.cos(f)]; };
const frame = (u) => { const l = Math.hypot(u[2], u[0]), E = [u[2] / l, 0, -u[0] / l]; return [E, [u[1] * E[2] - u[2] * E[1], u[2] * E[0] - u[0] * E[2], u[0] * E[1] - u[1] * E[0]]]; }, step = (T, u, E, N, e, n) => { const p = u.map((v, i) => v + (E[i] * e + N[i] * n) / T.R), l = Math.hypot(...p); return p.map((v) => v / l); };

{ // pools: level, each in a basin with a dune over it, about one for every 500 m of their region
  let area = 0, count = 0, whole = 0, dunes = 0; const ST = 14, M = 90;
  for (const T of Ts) {
    const sheet = T.land.sheet, q = () => T.mine.q; for (let k = 0, got = 0; k < 4000 && got < 2; k++) {
      const u = dirIn(0.7); T.sample(...u); const [E, N] = frame(u), here = (e, n) => { T.sample(...step(T, u, E, N, e, n)); return q().host === 'pools' && q().wide >= 160 && !(T.o.mount > 0); }; if (![[0, 0], [600, 600], [600, -600], [-600, 600], [-600, -600]].every((v) => here(...v))) continue; got++; const wet = new Uint8Array(M * M), alt = new Float32Array(M * M), inside = new Uint8Array(M * M);
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = T.sample(...step(T, u, E, N, (i - M / 2) * ST, (j - M / 2) * ST)).alt, x = j * M + i; alt[x] = a; inside[x] = q().kind || q().wide < 160 || T.o.mount > 0 ? 0 : 1; wet[x] = a < sheet ? 1 : 0; if (wet[x]) assert(Math.abs(a - sheet + 0.4) < 0.45, `a floor at ${a}`); }
      area += inside.reduce((a, v) => a + v, 0) * ST * ST; const seen = new Uint8Array(M * M); for (let x = 0; x < M * M; x++) if (wet[x] && !seen[x]) { const Q = [x], P = []; seen[x] = 1; while (Q.length) { const c = Q.pop(); P.push(c); const i = c % M; for (const d of [i ? -1 : 0, i < M - 1 ? 1 : 0, -M, M]) { const e = c + d; if (e >= 0 && e < M * M && wet[e] && !seen[e]) { seen[e] = 1; Q.push(e); } } }
        const cx = P.reduce((a, c) => a + c % M, 0) / P.length, cy = P.reduce((a, c) => a + (c / M | 0), 0) / P.length; if (cx < 14 || cy < 14 || cx > M - 14 || cy > M - 14) { count++; continue; } count++; whole++; const big = P.length * ST * ST; assert(big > 2000 && big < 60000, `a pool of ${big} square m`);
        let top = -1e9, down = -1e9; for (let d = 40; d < 170; d += 7) { const n = Math.round(d / ST) * T.land.own.sign, v = alt[Math.round(cy - n) * M + Math.round(cx)], w = alt[Math.round(cy + n) * M + Math.round(cx)]; top = Math.max(top, v); down = Math.max(down, w); } if (top - sheet > 14) dunes++; }
    }
  }
  const every = Math.sqrt(area / count); assert(count > 25 && every > 420 && every < 620, `one pool in ${every} m`); assert(dunes / whole > 0.8, `${dunes} of ${whole} have their dune`); ok(`pools: ${count}, all level at the height of the sheet, one in ${every.toFixed(0)} m, a dune over ${dunes} of the ${whole} seen whole`);
}
{ // no walls where regions, pockets and blocks meet; the same height whoever asks, in whatever order; the river goes on
  let n = 0, steep = 0, most = 0; for (const T of Ts) { const B = new Terrain(T.world); for (let k = 0; k < 14; k++) { const u = dirIn(), [E, N] = frame(u), f = r.range(0, 6.28); let was = null; const L = []; for (let s = 0; s < 3000; s += 2) { const p = step(T, u, E, N, Math.cos(f) * s, Math.sin(f) * s), a = T.sample(...p).alt; if (s % 400 === 0) L.push([p, a]); if (was !== null && T.o.mount < 0.04) { const g = Math.abs(a - was) / 2; n++; if (g > 0.95) steep++; most = Math.max(most, g); } was = a; } for (const [p, a] of L.reverse()) assert(Math.abs(B.alt(p) - a) < 1e-6); } }
  assert(steep / n < 1e-3 && most < 3, `${steep} of ${n} steeper than sand lies, the worst ${most}`); let bed = 0, all = 0; for (const T of Ts) { T.sample(1, 0, 0); const R = T.mine.river; assert(R && R.n > 300, 'no river'); for (let i = 0; i < R.n - 1; i++) if (!R.last[i]) { const a = R.X.subarray(i * 5, i * 5 + 5), b = R.X.subarray(i * 5 + 5, i * 5 + 10); assert(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 150, 'a gap in the river: river.js looks no further'); if (i % 40 === 0 && a[4] > 0.95) { T.sample(a[0] / T.R, a[1] / T.R, a[2] / T.R); if (T.o.mount < 0.05) { all++; if (T.mark > 0.1 && T.mark < 0.35) bed++; } } } }
  assert(bed / all > 0.9, `${bed} of ${all} on clay`); ok(`one ground: ${n} steps, the steepest ${most.toFixed(2)}; the bed is clay in ${bed} of ${all} places along it`);
}
{ // residue: the same word in both places, seen and named, in the pools, and nothing takes it
  for (const w of W) {
    const all = ecologyOf(w), L = all.minerals.filter((s) => s.fuel), s = L[0]; assert.equal(L.length, 1); assert.equal(fuelOf(w), 'residue'); assert.deepEqual([s.fuel, kindOf(s), bandOf(s), s.take, nameSpecies(s, w)], ['residue', 'residue', 0, false, 'residue']); assert(s.niche.own[0] > 0.8);
    const it = { kind: 'residue', species: s.id, chord: s.chord, band: 0 }; assert.equal(heapOf(it), null, 'residue pays for nothing');
    const R = [...all.minerals, ...all.flora].filter((x) => x.relic); assert.deepEqual(R.filter((x) => x.great).map((x) => x.relic), ['bwRibs', 'bwSpine', 'bwSkull']); for (const x of R) { const m = buildRelic(x, w), t = m.lods.map((g) => g.index.count / 3); assert(t[0] <= 1200 && t[1] <= 300 && t[2] <= 60, `${x.relic} ${t}`); for (const g of m.lods) for (const v of g.attributes.position.array) assert(Number.isFinite(v)); }
    assert(all.flora.some((x) => x.role === 'shrub' && x.take)); assert(all.fauna.some((b) => b.night));
  } assert.equal(ecologyOf(makeWorld(1000, Num.sunOf(1000), { gen: 0 })).minerals.some((s) => s.fuel), false); ok('residue: fuelOf and ecologyOf agree, by hand, nothing takes it; three kinds of bones within their triangles');
}
{ // veins and strange trees find their places: finds.js takes T.mine.lone for a function that says where, and nothing here may bear that name and be something else
  let veins = 0; for (const T of Ts) { assert(T.mine.lone === undefined || typeof T.mine.lone === 'function'); for (let i = 0; i < 12; i++) { const v = { id: `t${i}`, dir: dirIn(0.9), seed: i + 1 }; if (spotOf(T, v)) veins++; groveOf(T, { ...v, id: `g${i}` }); } } assert(veins > 0, 'no vein at all'); ok(`finds: ${veins} veins`);
}
{ // steep enough for ways in, near enough: from half of all places a real cave within 350 m, and never more than 600 m to ground a cave could open in
  let have = 0, n = 0, far = 0; for (let i = 0; i < 80; i++) { const T = Ts[i % 4], w = T.world, u = dirIn(0.9); n++; if (cavesNear(w, u, 350).some((c) => realOf(c.site || c, T))) have++; const [E, N] = frame(u); let hit = false; for (let d = 0; d <= 600 && !hit; d += 40) for (let a = 0; a < 12 && !hit; a++) { const f = a * 0.5236 + d, e = Math.cos(f) * d, m = Math.sin(f) * d, h = T.alt(step(T, u, E, N, e, m)), g = Math.hypot(T.alt(step(T, u, E, N, e + 6, m)) - h, T.alt(step(T, u, E, N, e, m + 6)) - h) / 6; if (g > 0.1 && g < 0.8) hit = true; } if (!hit) far++; }
  console.log(`    a cave within 350 m of ${have} of ${n} places; ${far} with no slope in 600 m`); assert(have / n > 0.5); assert(far / n < 0.03); ok('slopes for caves');
}
{ // no slower than the ground of a Remnant, measured by turns: this machine is shared
  const R = [1000, 30030, 4389].map((n) => new Terrain(makeWorld(n, Num.sunOf(n), { gen: 0 }))), pts = Array.from({ length: 30 }, () => { const u = dirIn(0.95), [E, N] = frame(u); return Array.from({ length: 300 }, () => step(Ts[0], u, E, N, r.range(-300, 300), r.range(-300, 300))); }).flat(), run = (T) => { const t = performance.now(); for (const p of pts) T.sample(p[0], p[1], p[2], 0); return performance.now() - t; };
  let a = 0, b = 0; for (const T of [...Ts, ...R]) run(T); const A = [], B = []; for (let k = 0; k < 9; k++) { A.push(run(Ts[k % 3])); B.push(run(R[k % 3])); } for (let i = 0; i < 3; i++) { a += Math.min(A[i], A[i + 3], A[i + 6]); b += Math.min(B[i], B[i + 3], B[i + 6]); } console.log(`    ${(a / 3 / pts.length * 1000).toFixed(2)} us a sample, a Remnant ${(b / 3 / pts.length * 1000).toFixed(2)}`); assert(a < b * 1.35, `${(a / b).toFixed(2)} times a Remnant`); ok(`time: ${(a / b).toFixed(2)} times a Remnant`);
}
