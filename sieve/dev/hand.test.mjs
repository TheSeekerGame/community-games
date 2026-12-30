// node dev/hand.test.mjs      What the three keys do, on a flat place with bodies that stand: does every blow meet, does it carry one there, does it stop at a wall, does the hammer weigh
import assert from 'node:assert/strict';
import { Arena } from './arena.mjs';
import { bare, MOVES } from '../src/craft/weapon.js';
import { HURT } from '../src/fight/moves.js';

const KINDS = ['blade', 'lance', 'maul'], fight = (k, at, secs, want, o) => { const A = new Arena(at, o); A.arm(bare(k)).run(secs, want); A.dispose(); return A; };
for (const k of KINDS) for (const gap of [0.1, 1, 2, 3]) { const A = fight(k, [[0, 0.8 + gap]], 3, { hit: true }), f = A.foes[0], n = A.log.said.filter((x) => /^hit/.test(x[1])).length; if (k === 'maul' && gap > 2.7) continue; assert(f.hits >= n - 1, `${k} from ${gap} m: ${n} blows, ${f.hits} met`); assert(A.Y.pos[2] < 0.8 + gap - 0.7, `${k} runs into it`); assert(f.flung[2] > 0, `${k}: it is not pushed towards me`); }
// nobody there: it strikes all the same, and stands nearly where it stood. Too far off: one does not run after it
for (const k of KINDS) { assert(fight(k, [], 1.5, { hit: true }).Y.pos[2] < 1.6, `${k} runs off`); assert.equal(fight(k, [[0, 8]], 1.5, { hit: true }).foes[0].hits, 0); }
// a wall two metres ahead
for (const k of KINDS) assert(fight(k, [[0, 4]], 1.2, { hit: true }, { free: (p, q) => q[2] < 1 }).Y.pos[2] <= 1.4, `${k} goes through a wall`);
// walking away from it one does not jump back at it
for (const k of KINDS) assert(fight(k, [[0, 3]], 1, { hit: true, go: [0, -1] }).Y.pos[2] < 0, `${k} is dragged back`);
// the same harm in a second for all three; the hammer less often, and the world stands still for it
const S = KINDS.map((k) => { const A = fight(k, [[0, 1.6]], 12, { hit: true }); return { a: A.foes[0].took / 12, n: A.log.said.filter((x) => /^hit/.test(x[1])).length, stop: A.log.stop, jolt: A.log.jolt }; }); console.log(KINDS.map((k, i) => `${k} ${S[i].a.toFixed(1)} a second, ${S[i].n} blows in 12 s`).join('   ')); for (const s of S) assert(s.a > 38 && s.a < 50); assert(S[2].n < S[0].n * 0.45 && S[2].stop > S[0].stop && S[2].jolt > 0.5);
// the special moves: each hurts whoever is marked, all of it and not more
for (const k of KINDS) for (const m of MOVES) { const w = bare(k), A = new Arena([[0, 2.6], [1.2, 3], [0.2, 4]]); w.keys.move = { do: m, mods: [], fork: null, then: null, at: "move", id: 1 }; A.arm(w); A.step({ move: true }); A.run(3, {}); const f = Math.max(...A.foes.map((b) => b.took)); assert(Math.abs(f / HURT[k][m] - 1) < 0.25, `${k} ${m}: ${f} of ${HURT[k][m]}`); assert.equal(A.hand.busy, false); A.dispose(); }
// a dash goes about four metres and cannot be done again at once
{ const A = new Arena([]).arm(bare('blade')); A.step({ dash: true, go: [1, 0] }); A.run(0.4, {}); assert(A.Y.pos[0] > 3.6 && A.Y.pos[0] < 4.8, String(A.Y.pos[0])); A.dispose(); }
console.log('ok');
