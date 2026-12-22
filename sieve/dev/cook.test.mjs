// node dev/cook.test.mjs: meals differ, every effect can be had, and most worlds offer several
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { makeSystem } from '../src/universe/system.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { kindOf, propsOf } from '../src/craft/matter.js';
import { cook, edible, stats } from '../src/craft/cook.js';
N.build(); const item = (s) => ({ kind: s.medium === 'water' ? 'fish' : kindOf(s), species: s.id, chord: s.chord, name: s.role, props: propsOf({ ...s, role: s.medium === 'water' ? 'fish' : s.role }), tint: [0.3, 0.4, 0.5] });
const food = (w) => { const e = ecologyOf(w); return [...e.flora, ...e.fish].filter((s) => s.veil < 0 && s.role !== 'tuft').map(item).filter(edible); };
{ const w = makeSystem(213799).bodies.find((b) => b.world.kind === 'land').world, F = food(w), seen = {}; for (const a of F) console.log(a.kind.padEnd(7), Object.values(a.props).join(' '), JSON.stringify(cook([a]).effects)); for (let i = 0; i < F.length; i++) for (let j = i; j < F.length; j++) for (let k = j; k < F.length; k++) { const m = cook([F[i], F[j], F[k]]), n = cook([F[k], F[i], F[j]]); assert.equal(m.key, n.key); assert.deepEqual(m.effects, n.effects); for (const e of m.effects) { const q = `${e.prop} ${e.k}`; seen[q] = (seen[q] || 0) + 1; } } console.log(w.name, seen); assert(Object.keys(seen).length >= 6); }
const all = {}, per = []; for (let i = 0; i < 250; i++) { const w = makeWorld(300 + i * 41, N.sunOf(300 + i * 41)); if (w.kind !== 'land' || w.life < 0.3) continue; const F = food(w), S = new Set(); for (const a of F) for (const b of F) for (const e of cook([a, b]).effects) { S.add(e.prop); all[e.prop] = (all[e.prop] || 0) + 1; } per.push(S.size); }
console.log(all, 'different effects on a world, of 5:', (per.reduce((a, b) => a + b, 0) / per.length).toFixed(1)); assert(Object.keys(all).length === 5); assert.equal(cook([{ kind: 'stone' }]), null); assert(stats(null).leap === 1); console.log('ok');
