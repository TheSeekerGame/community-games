// node dev/hand.test.mjs      What the three keys do, on a flat place with bodies that stand: does every blow meet, does it carry one there, does it stop at a wall, does the hammer weigh
import assert from 'node:assert/strict';
import { Arena } from './arena.mjs';
import { bare, KINDS, MOVES } from '../src/craft/weapon.js';
import { HURT, MOVES as ROWS } from '../src/fight/moves.js';
import { HANDS } from '../src/fight/aim.js';
import { Quaternion, Vector3 } from '../src/three.js';

const OLD = ['blade', 'lance', 'maul'], fight = (k, at, secs, want, o) => { const A = new Arena(at, o); A.arm(bare(k)).run(secs, want); A.dispose(); return A; };
for (const k of KINDS) for (const gap of [0.1, 1, 2, 3]) { const A = fight(k, [[0, 0.8 + gap]], 3, { hit: true }), f = A.foes[0], n = A.log.said.filter((x) => /^hit/.test(x[1])).length; if (k === 'maul' && gap > 2.7) continue; assert(f.hits >= n - 1, `${k} from ${gap} m: ${n} blows, ${f.hits} met`); assert(A.Y.pos[2] < 0.8 + gap - 0.7, `${k} runs into it`); assert(f.flung[2] > 0, `${k}: it is not pushed towards me`); }
// nobody there: it strikes all the same, and stands nearly where it stood. Too far off: one does not run after it
for (const k of KINDS) { assert(fight(k, [], 1.5, { hit: true }).Y.pos[2] < 1.6, `${k} runs off`); assert.equal(fight(k, [[0, 8]], 1.5, { hit: true }).foes[0].hits, 0); }
// a wall two metres ahead
for (const k of KINDS) assert(fight(k, [[0, 4]], 1.2, { hit: true }, { free: (p, q) => q[2] < 1 }).Y.pos[2] <= 1.4, `${k} goes through a wall`);
// walking away from it one does not jump back at it
for (const k of KINDS) assert(fight(k, [[0, 3]], 1, { hit: true, go: [0, -1] }).Y.pos[2] < 0, `${k} is dragged back`);
// the same harm in a second for all (within a tenth of what sword, spear and hammer do on an average; the whip where its tip meets); the hammer less often, and the world stands still for it
const S = Object.fromEntries(KINDS.map((k) => { const A = fight(k, [[0, k === 'whip' ? 3.9 : 1.6]], 12, { hit: true }); return [k, { a: A.foes[0].took / 12, n: A.log.said.filter((x) => /^hit/.test(x[1])).length, stop: A.log.stop, jolt: A.log.jolt }]; })), mean = OLD.reduce((a, k) => a + S[k].a / 3, 0); console.log(KINDS.map((k) => `${k} ${S[k].a.toFixed(1)} a second, ${S[k].n} blows in 12 s`).join('   ')); for (const k of KINDS) assert(OLD.includes(k) ? S[k].a > 38 && S[k].a < 50 : Math.abs(S[k].a / mean - 1) < 0.1, `${k}: ${S[k].a} a second, the first three ${mean}`); assert(S.maul.n < S.blade.n * 0.45 && S.maul.stop > S.blade.stop && S.maul.jolt > 0.5); assert(S.claws.n > S.blade.n && S.axe.n > S.maul.n && S.axe.n < S.lance.n);
// each of the three blows by itself meets one that stands at the end of its reach; every number stays a number; an axe and a scythe go edge first when they are at their fastest
for (const k of KINDS) { const A = new Arena([[0, 0.8 + HANDS[k].reach]]), met = {}, top = {}; A.arm(bare(k)); let was = 0; for (let i = 0; i < 400; i++) { A.step({ hit: true }); const x = A.hand.right, n = A.hand.act?.name, f = A.foes[0]; if (f.hits > was) met[n] = 1; was = f.hits; assert([...x.a, ...x.b, x.fast, ...A.Y.pos, f.took].every(Number.isFinite), `${k} ${n}: not a number`); if (n && ROWS[k][n]?.cut.some((c) => A.hand.act.u >= c[0] && A.hand.act.u <= c[1]) && x.fast > (top[n]?.v || 0)) { const V = new Vector3(...x.v).applyQuaternion(new Quaternion().copy(x.q).invert()); top[n] = { v: x.fast, e: Math.cos(A.hand.tool.object.children[0].rotation.y - Math.atan2(-V.z, V.x)) }; } }
  assert.deepEqual(Object.keys(met).sort(), ['hit1', 'hit2', 'hit3'], `${k}: only ${Object.keys(met)} met`); if (k === 'axe' || k === 'scythe') for (const n in top) assert(top[n].e > 0.7, `${k} ${n} does not go edge first: ${top[n].e}`); A.dispose(); }
// the special moves: each hurts whoever is marked, all of it and not more
for (const k of KINDS) for (const m of MOVES) { const w = bare(k), A = new Arena([[0, 2.6], [1.2, 3], [0.2, 4]]); w.keys.move = { do: m, mods: [], fork: null, then: null, at: "move", id: 1 }; A.arm(w); A.step({ move: true }); A.run(3, {}); const f = Math.max(...A.foes.map((b) => b.took)); assert(Math.abs(f / HURT[k][m] - 1) < 0.25, `${k} ${m}: ${f} of ${HURT[k][m]}`); assert.equal(A.hand.busy, false); A.dispose(); }
// a dash goes about four metres and cannot be done again at once
{ const A = new Arena([]).arm(bare('blade')); A.step({ dash: true, go: [1, 0] }); A.run(0.4, {}); assert(A.Y.pos[0] > 3.6 && A.Y.pos[0] < 4.8, String(A.Y.pos[0])); A.dispose(); }
console.log('ok');
