// node dev/parcel.test.mjs: what was ordered comes: a place for the parcel is found nearly everywhere and is a good one, whatever is in it reaches one, once, and it also comes without a place, after a wait inside, and after leaving
import assert from 'node:assert/strict';
import * as THREE from '../src/three.js';
import * as N from '../src/core/numbers.js';
import { Rng } from '../src/core/hash.js';
import { norm, dot, len, cross } from '../src/core/math.js';
import { makeWorld } from '../src/universe/world.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { Terra } from '../src/planet/terrain.js';
import { Stage } from '../src/core/stage.js';
import { casters } from '../src/gfx/materials.js';
import { Craft } from '../src/craft/gear.js';
import { Bus } from '../src/core/bus.js';
import { Parcel } from '../src/game/parcel.js';
N.build();
const V = (a) => new THREE.Vector3(...a), r = new Rng(5, 'parcel');
function game(world, dir) {
  const T = new Terra(world), h = T.R + Math.max(T.alt(dir), T.sea === null ? -1e9 : T.sea), pos = dir.map((c) => c * h), f = norm(cross(dir, [r.next() - 0.5, r.next() - 0.5, r.next() - 0.5])), trees = [], e = ecologyOf(world), x = cross(dir, f);
  for (const s of [...e.flora, ...e.minerals]) if (['tree', 'giant', 'stone', 'crystal'].includes(s.role) && s.veil < 0) { const n = s.per * 0.16; for (let i = 0; i < Math.floor(n + r.next()); i++) { const a = r.range(-20, 20), b = r.range(-20, 20); trees.push({ spec: s, scale: 1, sp: { radius: Math.min(2, 0.06 * (s.size || 1)) }, pos: pos.map((c, j) => c + f[j] * a + x[j] * b) }); } }
  const g = { stage: new Stage(), bus: new Bus(), mode: 'foot', t: 0, saved: 0, save() { g.saved++; }, walker: { pos, up: V(dir), view: V(f), speed: 0, inside: false }, flight: { landed: false, pos: [0, 0, 0] }, env: { gap: () => 99, sight: () => 1, floor: () => ({ h: 0 }) }, said: [], face: { tell: (s) => g.said.push(s) } };
  g.place = { living: true, terra: T, world, parts: {}, planet: { near: (p, R, out) => { out.length = 0; for (const t of trees) { t.d = Math.hypot(...t.pos.map((c, i) => c - p[i])); if (t.d < R) out.push(t); } return out; } } }; g.work = { C: new Craft() }; g.parcel = new Parcel(g); return g;
}
{ // 400 places on 40 worlds
  let n = 0, good = 0, dry = 0, land = 0; const worlds = []; for (let k = 1000; worlds.length < 40; k += 37) { const w = makeWorld(k, N.sunOf(k)); if (['land', 'moon', 'dark', 'silent'].includes(w.kind)) worlds.push(w); }
  for (const w of worlds) for (let i = 0; i < 10; i++) { const d = norm([r.next() - 0.5, r.next() - 0.5, r.next() - 0.5]), g = game(w, d), T = g.place.terra, s = g.parcel.spot(), wet = T.sea !== null && T.alt(d) < T.sea - 1; n++; if (!wet) dry++; if (!s) continue; good++; if (!wet) land++;
    const G = T.ground(s.pos), u = norm(s.pos); assert(Math.abs(len(s.pos) - T.R - G.alt) < 0.4, 'on the ground'); assert(dot(G.normal, u) > 0.7, 'not on a wall'); assert(T.sea === null || G.alt > T.sea, 'dry'); assert(Math.hypot(...s.pos.map((c, j) => c - g.walker.pos[j])) < 28, 'near'); }
  console.log(`a place in ${good} of ${n}, on land ${land} of ${dry}`); assert(land / dry > 0.9);
}
{ // the whole of it: each thing once, in order; nothing stays in the scene
  const w = makeWorld(19110, N.sunOf(19110)); let g; do g = game(w, norm([r.next() - 0.5, r.next() - 0.5, r.next() - 0.5])); while (!g.parcel.spot()); const C = g.work.C, got = [], what = []; g.bus.on('built', (e) => got.push(`${e.gear.id}${e.gear.mark}`)); g.bus.on('parcel', (e) => what.push(e.what)); g.bus.on('parcel-land', () => what.push('land'));
  const order = (ids) => { for (const id of ids) { C.marks[id] = (C.marks[id] || 0) + 1; C.parcel.push({ id, mark: C.marks[id] }); } C._gear(); g.parcel.send(ids); }, run = (s) => { for (let i = 0; i < s * 60; i++) g.parcel.update(1 / 60); }, size = casters.size;
  g.walker.inside = true; order(['cutter', 'boots', 'drive']); run(40); assert.equal(got.length, 0, 'it waits while one is in the ship'); g.walker.inside = false; run(8); assert.deepEqual(got, ['cutter2', 'boots1', 'drive1']); assert.deepEqual(what.filter((x) => x !== 'home'), ['fall', 'land', 'slam', 'open', 'sit', 'row', 'row', 'row']); assert.equal(C.parcel.length, 0); assert.equal(g.stage.items.size, 0); assert.equal(casters.size, size); assert.deepEqual(g.said, ['You have 3 new things']); assert(g.saved > 0);
  got.length = what.length = 0; order(['lamp']); run(2.2); assert.equal(g.stage.items.size, 1); g.parcel.clear(); assert.equal(casters.size, size); assert.equal(C.parcel.length, 1, 'one left before it was there: it comes again'); run(9); assert.deepEqual(got, ['lamp2']); assert.equal(g.said.at(-1), 'You have Lamp II');
  const P = g.place.parts, waits = (why, set, back) => { set(); assert(!g.parcel.ready(), `it waits ${why}`); back(); assert(g.parcel.ready()); }; waits('in a cave', () => { P.caves = { inside: {} }; }, () => { P.caves.inside = null; }); waits('in a dome', () => { P.build = { indoors: () => true, under: () => false }; }, () => { P.build.indoors = () => false; }); waits('with a page open', () => { g.ui = { busy: true }; }, () => { g.ui.busy = false; }); waits('on the other side of a gate', () => { g.gate = { in: true }; }, () => { g.gate = null; });
  got.length = what.length = 0; g.parcel._try = () => null; order(['boots']); run(19); assert.equal(got.length, 0); run(5); assert.deepEqual(got, ['boots2'], 'no place: it comes without the parcel'); assert(!what.includes('land'));
}
console.log('ok');
