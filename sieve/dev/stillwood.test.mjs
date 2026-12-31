// node dev/stillwood.test.mjs: is Stillwood what it says it is? Wood and fibre for whoever strands there, stands by age, all that fell pointing away from one place, not a leaf, and no dearer than a Remnant
import assert from 'node:assert/strict';
import * as Num from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { GEN, planetOf } from '../src/universe/types.js';
import { START } from '../src/game/home-sun.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { Terrain } from '../src/planet/terrain.js';
import { Builder } from '../src/planet/build.js';
import { faceOf, dirOf } from '../src/planet/cube.js';
import { biomesOf } from '../src/planet/biomes.js';
import { kindOf, bandOf } from '../src/craft/matter.js';
import { buildRelic } from '../src/life/relics.js';
import { buildFlora } from '../src/life/flora.js';
import { cavesNear, realOf } from '../src/caves/plan.js';
Num.build(); GEN.now = GEN.home = 1; const ok = (s) => console.log('ok ', s), H = Num.place(START), near = Num.sunsNear(...H, 24, 400).map((s) => [Math.hypot(...Num.place(s.n).map((v, i) => v - H[i])), s.n]).sort((a, b) => a[0] - b[0]);
const all = (type) => near.map(([, s]) => [planetOf(s), s]).filter(([p]) => p?.type === type).map(([p, s]) => makeWorld(p.n, s)), W = all('stillwood'), at = (i, n) => { const y = 1 - 2 * (((i + 0.5) * 0.618034) % 1), l = Math.sqrt(1 - y * y), a = (i + n) * 2.399963; return [Math.cos(a) * l, y, Math.sin(a) * l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((v) => v / Math.hypot(...a));
assert(W.length >= 7);

{ // what grows, on every one near the start
  let whole = 0; for (const w of W) {
    const e = ecologyOf(w), seen = [...e.flora, ...e.minerals].filter((s) => s.veil < 0), S = (n) => seen.find((s) => s.relic === n); assert.equal(w.life, 0); assert.equal(w.land.sea, null); assert.deepEqual(biomesOf(w).map((b) => b.id), ['standing', 'fallen', 'stumps']);
    assert(e.flora.filter((s) => s.veil < 0).every((s) => s.relic), `${w.name}: something with leaves`); assert(e.fauna.every((s) => s.veil >= 0) && !e.fish.length && !e.singular, `${w.name}: animals`);
    for (const n of ['stillPole', 'stillTrunk', 'stillLog', 'stillCoins', 'stillStump']) { assert.equal(kindOf(S(n)), 'wood'); assert(bandOf(S(n)) <= 1, n); } assert.equal(kindOf(S('stillThread')), 'fibre'); assert.equal(bandOf(S('stillThread')), 0); assert(S('stillThread').take);
    const b = S('stillBead'); assert(b.fuel === 'residue' && b.role === 'residue' && b.band === 0 && b.name && !b.take, 'the beads can be seen, not taken'); if (S('stillWhole')) whole++; assert.equal(!!S('stillWhole'), w.land.own.tree); }
  assert(whole > W.length * 0.35 && whole < W.length, `${whole} of ${W.length}`); ok(`${W.length} planets: wood with the first cutter, fibre by hand, no leaf, no animal but behind the veils; on ${whole} of them one tree still stands`);
}
{ // where it stands: cells of the wood as the game asks for them, 250 of them on three planets
  let logs = 0, off = 0, cells = 0, tall = [0, 0, 0], many = [0, 0, 0], of = [0, 0, 0], bare = 0, wood = 0, fibre = 0; for (const w of W.slice(0, 3)) {
    const e = ecologyOf(w), B = new Builder(w, e), T = B.T, L = e.flora.filter((s) => s.relic && s.per), lv = Math.round(Math.log2(Math.PI / 2 * w.radius / 155)), n = 2 ** lv, f = [0, 0, 0], M = [T.mine.x, T.mine.y, T.mine.z]; void dirOf;
    for (let i = 0; i < 84; i++) {
      const d = at(i, w.n % 91); faceOf(d, f); const o = B.scatter(f[0], lv, Math.min(n - 1, Math.floor((f[1] + 1) / 2 * n)), Math.min(n - 1, Math.floor((f[2] + 1) / 2 * n)), L); cells++; let any = 0, hair = 0;
      o.sets.forEach((S, j) => { const s = L[j]; for (let q = 0; q < S.length; q += 8) {
        const u = unit([0, 1, 2].map((c) => o.center[c] + S[q + c])); T.sample(...u); const m = T.mark; assert(m >= s.niche.own[0] - 0.02 && m <= s.niche.own[1] + 0.02); if (kindOf(s) === 'wood') any++; else hair++;
        if (s.relic === 'stillPole' || s.relic === 'stillTrunk' || s.relic === 'stillElder') { const g = m < 0.13 ? 0 : m < 0.36 ? 1 : 2; tall[g] += s.size * S[q + 3]; many[g]++; }
        if (s.relic === 'stillLog') { const E = unit(cross(Math.abs(u[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], u)), F = cross(u, E), a = S[q + 4], x = E.map((v, c) => v * Math.cos(a) + F[c] * Math.sin(a)), up = dot(M, u), away = unit(u.map((v, c) => v * up - M[c])); logs++; if (dot(x, away) < 0.9) off++; }
      } }); if (any >= 3) wood++; if (hair) fibre++; if (!any) bare++;
      for (let k = 0; k < 9; k++) { T.sample(...unit(d.map((v, c) => v + (at(k, 3)[c]) * 60 / T.R))); of[T.mark < 0.13 ? 0 : T.mark < 0.36 ? 1 : 2]++; }
    } }
  const h = tall.map((v, i) => v / many[i]); assert(h[0] < 11 && h[1] > h[0] * 1.25 && h[2] > h[1] * 1.25, `heights ${h}`); const thick = many.map((v, i) => v / of[i]); assert(thick[0] > thick[1] && thick[1] > thick[2] * 1.5, `density ${thick}`); assert(logs > 200 && off <= logs * 0.01, `${off} of ${logs} logs lie another way`); assert(wood > cells * 0.8 && fibre > cells * 0.7, `${wood} ${fibre} of ${cells}`);
  ok(`${cells} pieces of 150 m: wood in ${wood}, fibre in ${fibre}; young ${h[0].toFixed(0)} m and thick, grown ${h[1].toFixed(0)} m, old ${h[2].toFixed(0)} m with gaps; ${logs} trunks lie away from one place`);
}
{ // what one costs: triangles, against the trees of a Remnant; and a sample of the ground against one there, in the same run
  const w = W[0], e = ecologyOf(w), R = all('remnant')[0], er = ecologyOf(R); let most = 0; for (const s of [...e.flora, ...e.minerals]) if (s.relic) { const o = buildRelic(s, w), t = o.lods.map((g) => g.index.count / 3); assert(s.great ? t[2] < 1200 : t[0] <= 1450 && t[1] <= 480 && t[2] <= 170, `${s.relic} ${t}`); for (let i = 1; i < t.length; i++) assert(t[i] < t[i - 1]); for (const g of o.lods) for (const v of g.attributes.position.array) assert(Number.isFinite(v)); if (o.slid) for (const g of o.lods.slice(0, -1)) { const P = g.attributes.position.array, Q = g.attributes.posB.array, to = new Map(); for (let i = 0; i < P.length; i += 3) { const k = [0, 1, 2].map((c) => Math.round(P[i + c] * 2000)).join(), q = [Q[i], Q[i + 1], Q[i + 2]].join(); if (!to.has(k)) to.set(k, q); assert(to.get(k) === q, `${s.relic} tears between near and far`); } } if (s.relic === 'stillTrunk' || s.relic === 'stillPole') most = Math.max(most, t[3]); }
  const tree = er.flora.find((s) => s.role === 'tree' && s.veil < 0), q = buildFlora(tree, R).lods.map((g) => g.index.count / 3), A = W.slice(0, 4).map((w) => new Terrain(w)), B = all('remnant').slice(0, 4).map((w) => new Terrain(w)), time = (T) => { const t = performance.now(); for (let i = 0; i < 1000; i++) { const a = 1 + i * 2e-5; T.sample(Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8); } return performance.now() - t; }; assert(most <= q[q.length - 1] * 1.4, `far trunk ${most}, far tree ${q}`);
  // short turns, many of them, so that some fall between what else the machine does; four planets of each, for they differ among themselves more than the types do
  const best = new Map(); for (let i = 0; i < 40; i++) for (const T of [...A, ...B]) best.set(T, Math.min(best.get(T) ?? 1e9, time(T))); const sum = (L) => L.reduce((q, T) => q + best.get(T), 0), a = sum(A), b = sum(B); assert(a < b * 1.4, `a sample takes ${a / b} of one on a Remnant`); ok(`a far trunk has ${most} triangles, a far tree of a Remnant ${q[q.length - 1]}; a sample of the ground takes ${(a / b).toFixed(2)} times one there`);
}
{ // slopes for the mouths of caves (types spec, test 7), on a sample
  let have = 0, n = 0; for (const w of W.slice(0, 2)) { const T = new Terrain(w); for (let i = 0; i < 40; i++) { n++; if (cavesNear(w, at(i, 17), 350).some((s) => realOf(s, T))) have++; } } assert(have >= n * 0.5, `${have} of ${n} places have a cave within 350 m`); ok(`${have} of ${n} places have a cave within 350 m`);
}
