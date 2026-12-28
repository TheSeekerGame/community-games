// node dev/path.test.mjs: the long way up. Every level can be paid with what the level before can cut, every rare matter lies somewhere that is not far, and a base does in a fight what it says
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { START } from '../src/game/home-sun.js';
import { Terrain } from '../src/planet/terrain.js';
import { gradesOf, holds, whereIs, priceOf, fill, levelOf, FROM, MOST, plantOf } from '../src/craft/grades.js';
import { GRADES, matterOf, gradeOf, VEINS } from '../src/craft/finds.js';
import { propsOf, bandOf, kindOf } from '../src/craft/matter.js';
import { PLANS } from '../src/craft/plans.js';
import { Craft } from '../src/craft/bench.js';
import { beastItem, hideOf, BEASTLY } from '../src/beasts/matter.js';
import { sunkOf, deepOf, heldOf, spotOf, fruitOf, groveOf } from '../src/ruins/finds.js';
import { brew, richOf } from '../src/craft/potion.js';
import { Plot, rate, hold, traits } from '../src/craft/build.js';
import * as W from '../src/craft/works.js';
N.build(); const S = makeSystem(START), home = S.bodies.find((b) => b.world.seed === 2907729923).world, item = (s, n) => ({ kind: kindOf(s), species: s.id, seed: s.id, props: propsOf(s), count: n, name: s.name, find: s.find, grade: s.grade }), metal = (n) => ({ kind: 'metal', species: 5, seed: 5, props: { hard: 4, light: 0, springy: 0, live: 1, clear: 0 }, count: n, name: 'iron' });
{ // what lies where: five, seven and nine at home, everything else within reach, and never two that follow each other in the same place at home
  assert.deepEqual([gradesOf(home).cave, gradesOf(home).sea, gradesOf(home).guard], [5, 7, 9]); const at = []; for (let n = 5; n <= 12; n++) { const w = whereIs(n, S, home); assert(w, `level ${n} lies nowhere near`); at.push([n, w.place, w.world.name, w.sun || 'here']); assert.equal(holds(w.world, n), w.place); assert.equal(w.world === home, [5, 7, 9].includes(n)); } console.log(at.map((x) => x.join(' ')).join('; '));
  const find = (w, cells, spot) => { const t = new Terrain(w); t.R = w.radius; let k = 0; for (const d of [[0, 0, 1], [1, 0, 0], [0, 1, 0], [0.6, 0, 0.8], [-0.6, 0.8, 0]]) for (const v of cells(w).near(d, 9000, []).slice(0, 40)) if (spot(t, v)) k++; return k; };
  for (let n = 7; n <= 12; n++) { const w = whereIs(n, S, home), k = w.place === 'sea' ? find(w.world, deepOf, sunkOf) : find(w.world, heldOf, spotOf); assert(k >= 3, `${n} on ${w.world.name}: ${k}`); } assert(find(home, fruitOf, groveOf) > 5);
}
{ // each level is paid from three places, and never with anything the cutter of the level before could not cut
  for (const id of ['cutter', 'blade', 'boots']) for (let n = FROM; n <= MOST; n++) { const p = priceOf(id, n); assert.deepEqual(p.map((q) => q.what), ['plain', 'rare', 'part']); assert.equal(p[1].grade, n - 1); const m = n === 5 ? matterOf(VEINS[0]) : matterOf(GRADES[n - 1]); assert(bandOf(m) <= n - 1 && gradeOf(m) === n - 1); assert(p[1].n <= 12, 'one or two finds are enough'); assert(p[0].n <= 200, 'a box holds it'); } assert.equal(priceOf('cutter', 13), null); assert.equal(priceOf('cutter', 4), null);
  const c = new Craft(), items = Object.fromEntries(PLANS.cutter.slots.map((s) => [s.id, { kind: 'metal', species: 9, seed: 9, count: 9, props: { hard: 5, light: 0, springy: 2, live: 0, clear: 0 } }])); assert(c.make('cutter', items, [])); assert.equal(c.level('cutter'), 4); assert.equal(c.stat('cutter', 'band'), 4); const edge = c.stat('cutter', 'speed');
  for (let n = 5; n <= 12; n++) { const L = [metal(300), item(n === 5 ? matterOf(VEINS[1]) : matterOf(GRADES[n - 1]), 12), beastItem('plated', true, 9), beastItem('flesh', false, 9)]; assert.equal(c.raise('cutter', L.filter((x) => !x.beast)), null, 'not without all three'); const r = c.raise('cutter', L); assert.equal(r.level, n); assert.equal(c.stat('cutter', 'band'), n); assert(L[0].count < 300 && L[1].count < 12); } assert(c.stat('cutter', 'speed') > edge * 1.5); assert.equal(c.raise('cutter', [metal(999)]), null);
  const d = new Craft(JSON.parse(JSON.stringify(c.save()))); assert.equal(d.level('cutter'), 12, 'kept'); assert(d.make('cutter', { head: { kind: 'stone', species: 3, seed: 3, count: 9, props: { hard: 3, light: 0, springy: 0, live: 0, clear: 0 } }, grip: { kind: 'wood', species: 4, seed: 4, count: 9, props: { hard: 1, light: 1, springy: 3, live: 0, clear: 0 } } }, [])); assert.equal(d.level('cutter'), 12, 'made anew of anything, a level is never lost');
}
{ // the diamond has the strongest edge there is; a core makes it stronger still
  const c = new Craft(), of = (m) => { const e = item(m, 99), o = { kind: 'metal', species: 2, seed: 2, count: 99, props: { hard: 5, light: 0, springy: 0, live: 5, clear: 0 } }; c.ideas.push('blade'); c.make('blade', { edge: e, core: o, frame: o }, []); return c.stat('blade', 'edge'); }, all = [...VEINS, 'star', ...Object.values(GRADES)].map((k) => [of(matterOf(k)), k]).sort((a, b) => b[0] - a[0]); assert.equal(all[0][1], 'violet diamond'); const e = of(matterOf('violet diamond')); c.cores.blade = 1; assert(Math.abs(c.stat('blade', 'edge') / e - 1.5) < 1e-6);
}
{ // the fruit of strange trees: better than what grows in caves, and the more so the higher its level
  const w = S.bodies.map((b) => b.world).find((x) => gradesOf(x).plant), p = plantOf(w), it = item(p, 3), b = brew({ plant: it }); assert(b.rich > 1.3 && richOf({ ...it, grade: 12 }) > richOf(it)); assert.equal(plantOf(w), p); assert.equal(plantOf(S.bodies.find((x) => x.world.kind === 'moon').world), null);
}
{ // machines: what they are made of tells, a core doubles, and a machine that stands still says why
  const plot = new Plot({ id: 1, o: [0, 0, 1], yaw: 0, mats: [{ kind: 'metal', props: { hard: 4, light: 0, springy: 0, live: 0, clear: 0 } }, { kind: 'metal', props: { hard: 4, light: 0, springy: 3, live: 5, clear: 0 } }], p: [], next: 0 }), p = { t: 'collector', x: 0, y: 0, z: 0, r: 0, m: 0, s: { it: metal(1), every: 10, t: 0, n: 0 } }; plot.put(p); W.run(plot, 100); const slow = p.s.n; assert(Math.abs(slow - 10) <= 1); p.s.n = 0; p.m = 1; W.run(plot, 100); assert(p.s.n > slow * 1.4); assert.equal(hold(plot, p), 70); assert(rate(plot, p) > 1.5); p.s.n = 0; p.m = 0; p.core = 1; W.run(plot, 100); assert(Math.abs(p.s.n - 2 * slow) <= 2, `${p.s.n} with a core, ${slow} without`); W.run(plot, 4000); assert.equal(W.stuck(plot, p).why, 'full'); assert(traits({ props: { clear: 5 } }).extra > 0.2);
  const k = { t: 'pocket', x: 0, y: 0, z: 0, r: 0, m: 0, s: { it: metal(1), every: 12, t: 0, n: 0 } }, q = new Plot({ id: 2, o: [0, 0, 1], yaw: 0, mats: [{ kind: 'stone', props: {} }], p: [], next: 0, pocket: 1 }); q.put(k); W.run(q, 3600); assert.equal(W.offered(k).count, 20, 'twenty and no more'); const r = { t: 'refiner', x: 9, y: 0, z: 0, r: 0, m: 0 }; plot.put(r); assert.equal(W.stuck(plot, r).why, 'need');
}
for (const h in BEASTLY) for (const f of [false, true]) assert.equal(hideOf(beastItem(h, f)), h); assert.equal(levelOf(new Craft(), 'cutter'), 1); console.log('ok');
