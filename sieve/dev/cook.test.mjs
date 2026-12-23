// node dev/cook.test.mjs: one ingredient, one effect; the same ones add up; every effect can be had, and most worlds offer several
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { makeSystem } from '../src/universe/system.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { kindOf, propsOf, PROPS } from '../src/craft/matter.js';
import { cook, edible, stats, effectOf, gives, COFFEE } from '../src/craft/cook.js';
N.build(); const item = (s) => ({ kind: s.medium === 'water' ? 'fish' : kindOf(s), species: s.id, chord: s.chord, name: s.role, props: propsOf({ ...s, role: s.medium === 'water' ? 'fish' : s.role }), tint: [0.3, 0.4, 0.5] });
const food = (w) => { const e = ecologyOf(w); return [...e.flora, ...e.fish].filter((s) => s.veil < 0 && s.role !== 'tuft').map(item).filter(edible); };
{ const w = makeSystem(213799).bodies.find((b) => b.world.kind === 'land').world, F = food(w); for (const a of F) console.log(a.kind.padEnd(7), Object.values(a.props).join(' '), gives(cook([a]).effects[0]));
  for (const a of F) for (const b of F) for (const c of F) { const m = cook([a, b, c]), n = cook([c, a, b]); assert.equal(m.key, n.key); assert.deepEqual(m.effects, n.effects); for (const p of PROPS) assert.equal(m.effects.find((e) => e.prop === p)?.k || 0, [a, b, c].filter((x) => effectOf(x) === p).length, 'what goes in comes out'); } assert(new Set(F.map(effectOf)).size >= 3, 'the first world offers several'); }
const all = {}, per = []; for (let i = 0; i < 250; i++) { const w = makeWorld(300 + i * 41, N.sunOf(300 + i * 41)); if (w.kind !== 'land' || w.life < 0.3) continue; const S = new Set(food(w).map(effectOf)); for (const p of S) all[p] = (all[p] || 0) + 1; per.push(S.size); }
console.log(all, 'different effects on a world, of 5:', (per.reduce((a, b) => a + b, 0) / per.length).toFixed(1)); assert(Object.keys(all).length === 5); assert.equal(cook([{ kind: 'stone' }]), null); assert(stats(null).leap === 1 && stats(COFFEE).pace > 1); console.log('ok');
