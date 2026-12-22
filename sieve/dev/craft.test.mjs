// node dev/craft.test.mjs: what things are made of, what the analyser makes of them, and that every world can be begun on
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { makeSystem } from '../src/universe/system.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { PROPS, propsOf, bandOf, kindOf, lootOf, tintOf } from '../src/craft/matter.js';
import { PLANS } from '../src/craft/plans.js';
import { Craft, fits } from '../src/craft/bench.js';
N.build();
const item = (s, w, n = 9) => ({ kind: kindOf(s), species: s.id, seed: s.seed, chord: s.chord, count: n, name: s.role, tint: tintOf(s, w) });
{ // the first world has everything the first steps need
  const w = makeSystem(213799).bodies.find((b) => b.world.kind === 'land').world, E = ecologyOf(w), L = [...E.flora, ...E.minerals].filter((s) => s.veil < 0 && !s.niche.under && s.role !== 'tuft'); console.log(w.name); for (const s of L) console.log(' ', s.role.padEnd(8), s.size.toFixed(1).padStart(5), 'm  bands', bandOf(s), ' gives', lootOf(s), kindOf(s).padEnd(8), PROPS.map((p) => `${p} ${propsOf(s)[p]}`).join('  '));
  assert(L.some((s) => s.role === 'tree' && bandOf(s) === 1), 'soft wood to begin with'); const c = new Craft(), it = L.filter((s) => bandOf(s) <= 1).map((s) => item(s, w)); for (const x of it) c.meet(x); const S = c.shapes(it).find((s) => s.plan === 'cutter'); assert(S.ready && S.better, 'the first cutter can be made of what the old one can take'); const m = c.make('cutter', Object.fromEntries(S.slots.map((s) => [s.slot, s.best])), it); assert(m && c.stat('cutter', 'band') >= 2); assert.equal(m.used.reduce((a, u) => a + u.n, 0), 7); assert(!c.make('wing', {}), 'nothing of nothing'); const d = new Craft(JSON.parse(JSON.stringify(c.save()))); assert.deepEqual(d.gear.cutter, c.gear.cutter);
}
let worlds = 0, begin = 0; const bands = {}, idea = {}; for (let i = 0; i < 400; i++) {
  const w = makeWorld(300 + i * 37, N.sunOf(300 + i * 37)), E = ecologyOf(w); if (w.kind !== 'land' || w.life < 0.3) continue; worlds++; const L = [...E.flora, ...E.minerals].filter((s) => s.veil < 0 && !s.niche.under && s.role !== 'tuft'); for (const s of L) { const p = propsOf(s); for (const k of PROPS) assert(Number.isInteger(p[k]) && p[k] >= 0 && p[k] <= 5); assert.deepEqual(propsOf({ ...item(s, w) }), p, 'a thing is what its species is'); const b = `${s.role} ${bandOf(s)}`; bands[b] = (bands[b] || 0) + 1; }
  const it = L.filter((s) => bandOf(s) <= 1).map((s) => item(s, w)); if (PLANS.cutter.slots.every((q) => it.some((x) => fits(q, x)))) begin++; const c = new Craft(); for (const s of L) for (const id of c.meet(item(s, w))) idea[id] = (idea[id] || 0) + 1;
}
console.log(`${worlds} worlds with life; a better cutter can be made at once on ${(begin / worlds * 100).toFixed(0)}%`); console.log(bands); console.log('ideas from what grows there:', idea); console.log('ok');
