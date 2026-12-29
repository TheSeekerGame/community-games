// node dev/craft-view.test.mjs: every made thing has a sound model, a cutter shows its bands, and CutView lives through a day's work
import assert from 'node:assert/strict';
import * as THREE from '../src/three.js';
import * as N from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { buildFlora } from '../src/life/flora.js';
import { buildMineral } from '../src/life/minerals.js';
import { kindOf, tintOf } from '../src/craft/matter.js';
import { PLANS, GEAR0 } from '../src/craft/plans.js';
import { Craft, fits } from '../src/craft/bench.js';
import { toolGeometry } from '../src/craft/tool-model.js';
import { CutView } from '../src/craft/view.js';
import { Stage } from '../src/core/stage.js';
import { casters } from '../src/gfx/materials.js';
import { Rng } from '../src/core/hash.js';
N.build(); const err = console.error; let said = 0; console.error = (...a) => { said++; err(...a.map((x) => String(x).slice(0, 200))); };
const r = new Rng(7, 'test'), item = (s, w) => ({ kind: kindOf(s), species: s.id, seed: s.seed, chord: s.chord, count: 1e6, name: s.role, tint: tintOf(s, w) }), pool = []; for (let i = 0; i < 40; i++) { const n = 900 + i * 61, w = makeWorld(n, N.sunOf(n)); for (const s of [...ecologyOf(w).flora, ...ecologyOf(w).minerals]) if (s.role !== 'tuft') pool.push([s, w]); }
const things = pool.map(([s, w]) => item(s, w)), most = {}, rungs = (g) => { const C = g.attributes.mat.array, P = g.attributes.position.array, ys = new Set(); for (let i = 0; i < C.length / 4; i++) if (C[i * 4] / 64 > 1.4 && P[i * 3 + 1] > 0.115 && P[i * 3 + 1] < 0.245) ys.add(Math.round((P[i * 3 + 1] - 0.127) / 0.036)); return ys.size; };
for (const id of Object.keys(PLANS)) {
  if (GEAR0[id]) { const T = toolGeometry(GEAR0[id]); assert(T.geometry.index.count > 300, `the old ${id}`); if (id === 'cutter') assert.equal(rungs(T.geometry), 1); }
  for (let i = 0; i < 60; i++) { const picks = {}; for (const s of PLANS[id].slots) picks[s.id] = r.pick(things.filter((x) => fits(s, x))); const g = new Craft().make(id, picks).gear, T = toolGeometry(g), P = T.geometry.attributes.position.array, n = T.geometry.index.count / 3; most[id] = Math.max(most[id] || 0, n); assert(P.every(Number.isFinite) && T.geometry.attributes.color.array.every((v) => v >= 0 && v < 3), `${id} finite`); assert(n < (id === 'bike' ? 3000 : 1900), `${id} ${n} triangles`); assert(T.length > 0.1 && T.length < 3 && T.tip.length === 3 && T.grip.length === 3); const B = T.geometry.boundingBox; T.tip.forEach((v, k) => assert(v >= B.min.getComponent(k) - 0.03 && v <= B.max.getComponent(k) + 0.03, `${id} tip`)); if (id === 'cutter') assert.equal(rungs(T.geometry), g.stats.band, 'as many rungs as bands'); if (i < 5) assert.deepEqual(toolGeometry(JSON.parse(JSON.stringify(g))).geometry.attributes.position.array, P, 'the same twice'); }
}
console.log('most triangles', most);
{ // forty things cut down one after another, some at once, on the side of a round world
  const [, w] = pool[0], R = w.radius, stage = new Stage(), up = [0.36, 0.48, 0.8], at = (x, y) => [up[0] * (R + y) + x, up[1] * (R + y), up[2] * (R + y)], hits = [], terra = { world: w, R, height: (p) => Math.hypot(...p) - R }, planet = { world: w, terra, near: (p, d, out) => { out.length = 0; for (const h of hits) out.push(h); return out; } }, v = new CutView({ stage, planet, body: null }), me = { pos: at(3, 0), up: new THREE.Vector3(...up), facing: new THREE.Vector3(-1, 0, 0) }; stage.eye = at(6, 2); v.setTool(GEAR0.cutter); v.show(true);
  const src = new Map(), step = (n) => { for (let i = 0; i < n; i++) { v.update(1 / 60, i / 60, me); stage.place(); } }; let slow = 0;
  for (let k = 0; k < 40; k++) { const [s, W] = pool[(k * 7) % pool.length], f = (s.role === 'crystal' || s.role === 'stone' ? buildMineral : buildFlora)(s, W), h = { sp: { spec: s, slot: 0, lods: f.lods.map((G) => ({ G })), radius: f.radius, height: f.height }, spec: s, pos: at(0, 0), scale: 0.8 + 0.4 * r.next(), id: `h${k}`, i: 0, cell: { sets: [new Float32Array([0, 0, 0, 1, r.next() * 6, 0.5, r.next(), 1])] }, d: 1 }; hits[0] = h; src.set(f.lods[0], Object.keys(f.lods[0].attributes).length); const hard = ['tree', 'giant', 'stone', 'crystal'].includes(s.role);
    if (hard) { for (let i = 0; i < 40; i++) { v.beam({ from: at(2.5, 1.2), to: at(0.2, 1 + 0.01 * i), seam: at(0.2, 0.6 + 0.02 * i), on: i % 3 > 0, k: i / 40, spec: s, close: k % 3 === 0, eye: at(1.4, 1.1) }); if (i % 13 === 12) v.lineDone(i % 3); step(1); } const t0 = performance.now(), T = v.fell(h, [-1, 0, 0], null, k % 2 === 0); slow = Math.max(slow, performance.now() - t0); assert(T.down > 0 && T.home > T.down && T.home < 14, JSON.stringify(T)); v.beam(null); } else v.pick(h); if (k % 5 === 0) { v.beam({ from: at(2.5, 1.2), to: at(0.2, 1), dull: true, on: false, k: 0, spec: s }); v.glance(at(0.2, 1)); v.beam(null); } assert(!v.light || v.light.color.every(Number.isFinite)); step(k % 4 ? 30 : 700); }
  step(900); assert(v.husks.every((h) => !h.on && !h.m.visible) && v.heaps.every((h) => !h.on) && v.pieces.every((p) => !p.on), 'all has come to rest'); assert.equal(v.light, null); for (const [g, n] of src) assert.equal(Object.keys(g.attributes).length, n, 'the plants keep their leaves'); assert(v.bg.attributes.aP.array.every(Number.isFinite) && v.bg.attributes.aV.array.every(Number.isFinite), 'bits are finite'); v.dispose(); assert.equal(casters.size, 0, 'no shadow is left behind'); assert.equal(stage.items.size, 0); console.log(`slowest to begin falling ${slow.toFixed(1)} ms`);
}
assert.equal(said, 0, 'nothing complained'); console.log('ok');
