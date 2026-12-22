// node dev/gate.test.mjs: the door and the string of lamps, without a screen. Sound numbers for every
// kind of lamp on several worlds, the same twice, lights that arrive, ways that keep to the ground, nothing left behind.
import * as Num from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { Terra } from '../src/planet/terrain.js';
import { Stage } from '../src/core/stage.js';
import { norm, dot } from '../src/core/math.js';
import { casters } from '../src/gfx/materials.js';
import { KINDS, toneColor } from '../src/game/gate-kinds.js';
import { frame, toWorld, toLocal, solidPush } from '../src/ruins/parts.js';
import { GateLook, buildGate, signOf } from '../src/ruins/gate.js';
import { LampString, place, MAX } from '../src/ship/string.js';
import { FLOOR, ceiling } from '../src/ship/hull.js';
import { Group } from '../src/three.js';
Num.build(); let bad = 0; const A = (c, m) => { if (!c) { bad++; if (bad < 30) console.error('FAIL', m); process.exitCode = 1; } }, W = (n) => makeWorld(n, Num.sunOf(n)), sound = (g, m) => { for (const k in g.attributes) A(g.attributes[k].array.every(Number.isFinite), `${m} ${k}`); };
const kinds = Object.keys(KINDS), three = (i) => [0, 1, 2].map((j) => ({ kind: kinds[(i + j) % kinds.length], tone: (i + j) % 8 })), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// the signs: every kind has its own, inside its glass, each piece turning left
const seen = new Set(); for (const k of kinds) for (let t = 0; t < (k === 'life' ? 8 : 1); t++) { const S = signOf({ kind: k, tone: t }), key = JSON.stringify(S); A(!seen.has(key), `${k} ${t} looks like another`); seen.add(key); for (const P of S) { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; A(Math.hypot(p[0], p[1]) < 1.06, `${k} ${t} sticks out of its lamp: ${p}`); }); A(a > 0.004, `${k} ${t} a piece is inside out: ${a}`); } }

let slow = 0, most = 0; const worlds = [19110, 1000, 30030, 4389, 1024, 97];
for (const [wi, n] of worlds.entries()) {
  const w = W(n), T = new Terra(w), up = norm([0.3, 0.8, 0.5]), at = (u) => { const k = T.R + Math.max(T.alt(u), T.sea ?? -1e9); return u.map((v) => v * k); }, base = at(up), F = frame(up, 0.7), stage = new Stage(), P = { pos: at(norm(toWorld(F, base, [3, 0, 30]))), speed: 0 }; stage.eye = P.pos.map((v, i) => v + up[i] * 1.6);
  const G = new GateLook({ stage, terra: T, world: w }), o = { shown: 0, open: 0, other: 0 }; let t = 0; const step = (s) => { for (let q = 0; q < s; q += 0.05) { t += 0.05; G.update(0.05, t, P, o); stage.place(); } }; A(stage.items.size === 0, 'nothing before it stands');
  for (let i = 0; i < 3; i++) { const t0 = performance.now(), L = three(wi + i * 3), a = buildGate({ seed: 5, lamps: L }, w); slow = Math.max(slow, performance.now() - t0); const b = buildGate({ seed: 5, lamps: L }, W(n)); sound(a.frame, `${n} frame`); sound(a.leaf, `${n} leaf`); for (const k of ['frame', 'leaf']) for (const q of ['position', 'color', 'mat']) A(a[k].attributes[q].array.every((v, j) => v === b[k].attributes[q].array[j]), `${n} ${k} differs from itself`); }
  G.stand({ base, F, lamps: [{ kind: 'echo' }, { kind: 'case' }, { kind: 'life', tone: 2 }], lit: [false, false, false], open: false, size: 1 }); step(0.2); A(await G.ready, 'made'); most = Math.max(most, G.triangles); A(G.triangles < 12000, `${G.triangles} triangles`); step(0.5);
  const drawn = () => { let c = 0; for (const m of stage.items) m.traverseVisible((x) => { if (x.isMesh) c++; }); return c; }; A(drawn() === 0 && !G.light && ![...casters].includes(G.frame), `${n}: not shown, not there (${drawn()})`);
  o.shown = 1; step(0.5); A(drawn() >= 3 && drawn() < 9 && casters.has(G.frame), `${n}: ${drawn()} draws`); A(!G.light || G.light.color.every((c) => c >= 0), 'light');
  // lights that fly: near, far, all at once; each arrives in its own colour after 2.4 s and not before
  const from = [5, 60, 400].map((d, i) => at(norm(toWorld(F, base, [Math.sin(i * 2) * d, 0, Math.cos(i * 2) * d])))); from.forEach((p, i) => G.fly(i, p, 3 + i)); let top = 0; for (let q = 0; q < 2.3; q += 0.05) { step(0.04); for (let i = 0; i < 3; i++) { const e = G._way(i, G.flights[i].t, [0, 0, 0]); A(e.every(Number.isFinite), 'way'); top = Math.max(top, dot(e, up) - dot(base, up)); } } A(G.lit.every((v) => !v), 'none too early'); step(0.3); A(G.lit.every((v) => v === 1), 'all three arrived'); A(top > 25, `a high arc: ${top}`);
  for (let i = 0; i < 3; i++) { const e = G._way(i, 1, [0, 0, 0]); A(len(e, G.lampAt(i)) < 0.05, `lands in its lamp, ${len(e, G.lampAt(i))}`); A(len(G._way(i, 0, [0, 0, 0]), from[i]) < 0.3, 'starts where it was'); A(len(G.color[i], toneColor(3 + i)) < 1e-6, 'burns in its colour'); } step(2); A(!G.tail.visible && !G.bits.visible, 'flights end');
  A(G.light && G.light.pos.every(Number.isFinite) && len(G.light.pos, base) < 9, 'lamps give light'); G.set(1, 0); A(len(G.color[1], toneColor(0)) < 1e-6, 'set'); G.mix([0.9, 0.2, 0.1]); step(5); A(G.mixNow[0] > G.mixNow[2] * 2, 'the gap takes the mix'); G.mix(null);
  // six ways through the grass, on the ground all along
  const to = Array.from({ length: 6 }, (_, i) => ({ pos: at(norm(toWorld(F, base, [Math.sin(i < 2 ? 0.1 * i : i) * (20 + i * 76), 0, Math.cos(i < 2 ? 0.1 * i : i) * (20 + i * 76)]))), color: toneColor(i) })); G.threads(P.pos, to, 6); step(1.4); A(G.run.visible && G.lines.every((l) => l.on && l.laid === 104), 'ways are laid');
  for (const l of G.lines) for (let j = 0; j < 104; j++) { const k = (l.i * 104 + j) * 4, q = [0, 1, 2].map((c) => G.ways[k + c] + G.org[c]), r = Math.hypot(...q), g = r - T.R - Math.max(T.alt(q.map((v) => v / r)), T.sea ?? -1e9); A(Math.abs(g - 0.3) < 0.1, `${g} off the ground`); if (j === 103) A(len(q, to[l.i].pos) < 1.5, `ends at its place, ${len(q, to[l.i].pos)}`); }
  P.pos = at(norm(toWorld(F, base, [-60, 0, -20]))); step(2.2); A(G.lines.some((l) => l.on && len(l.from, P.pos) < 1), 'it follows whoever goes another way'); step(6); A(!G.run.visible && G.lines.every((l) => !l.on), 'and ends');
  // the way up
  G.beam(1); step(1); A(G.ray.visible && G.Bu.uK.value > 0.5, 'beam'); G.point([-up[0], -up[1], -up[2]]); step(3); A(dot(G.Bu.uDir.value.toArray(), up) > 0.05, 'never into the ground'); G.point(null); G.beam(0); step(9); A(!G.ray.visible, 'and gone');
  // one can walk through when it is open and not before
  const through = () => { const p = toLocal(F, base, toWorld(F, base, [0.1, 0.2, 0.05])); return solidPush(G.solids, p, 0.3); }; A(through(), 'shut'); o.open = 1; step(0.1); A(!through(), 'open'); o.other = 1; step(0.1);
  o.shown = 0; step(0.2); A(drawn() === 0 && !G.light, 'gone again'); G.stand({ base, F, lamps: three(1), lit: [true, true, true], open: true, size: 1.2 }); await G.ready; o.shown = 1; step(1); A(G.light, 'stands open'); G.fly(0, P.pos, 1); G.threads(P.pos, to.slice(0, 2), 4); step(0.3); G.dispose(); A(stage.items.size === 0 && casters.size === 0 && stage.scene.children.length === 0, `${stage.items.size} things left behind`); G.update(0.1, 0, P, o); G.fly(0, P.pos); G.threads(P.pos, to);
}
// the string of lamps
{ const I = new Group(), L = new LampString(I); L.set([]); A(L.newest === null && L.wire && !L.halo.visible, 'bare wire'); sound(L.wire.geometry, 'wire'); L.set([[0.5, 0.6, 0.9]]); A(L.tw === 1 && L.newest, 'the newest twinkles'); for (let i = 0; i < 200; i++) L.update(0.05, i); A(L.tw === 0, 'for a moment'); L.set(Array.from({ length: 55 }, (_, i) => toneColor(i % 8))); A(L.g.instanceCount === MAX, 'forty at most'); sound(L.wire.geometry, 'full'); const tris = L.wire.geometry.index.count / 3; A(tris < 9000, `${tris} triangles`);
  for (let i = 0; i < MAX; i++) { const p = place(i), top = ceiling(p[2], p[0]); A(p[1] < top && p[1] - 0.12 > FLOOR + 2.35, `bulb ${i} hangs at ${(p[1] - FLOOR).toFixed(2)} under ${(top - FLOOR).toFixed(2)}`); } A(len(place(0), place(1)) > 0.2, 'room between them'); const M = new LampString(new Group()); M.set([[1, 0, 0], [0, 1, 0]]); A(M.tw === 0, 'what was there already is quiet'); L.dispose(); A(I.children.length === 0, 'taken down'); console.log(`string ${tris} triangles, full`); }
console.log(`${worlds.length} doors, ${kinds.length} kinds of lamp, up to ${most} triangles, slowest ${slow.toFixed(0)} ms`); console.log(bad ? `${bad} failures` : 'ok');
