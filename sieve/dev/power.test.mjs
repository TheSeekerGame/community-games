// node dev/power.test.mjs [n]      Is a weapon as strong as its number of cards says? n of each kind (8), grown by chance, fight bodies that stand: one, then five. No card may break anything, and the damage a second must stay near the table of BUILD.md, section 4
import assert from 'node:assert/strict';
import { Arena } from './arena.mjs';
import { KINDS, bare, offer, open, apply } from '../src/craft/weapon.js';
import { Rng } from '../src/core/hash.js';

const N = +process.argv[2] || 8, loud = +process.argv[3], SECS = 14, T = [1, 1.4, 1.8, 3, 3.3, 3.7, 4, 4.4, 4.8, 5.2, 5.8, 6.4, 7.6, 9, 10.6, 12.6], ONE = [[0, 1.7]], FIVE = [[0, 1.7], [1.2, 2.1], [-1.2, 2.1], [0.6, 3.1], [-0.6, 3.1]], r = new Rng(7, 'power');
// all three keys as fast as they come back, the dash every two and a half seconds
export function rate(w, at) {
  const A = new Arena(at).arm(w), dash = w.keys.dash.mods.length || w.keys.dash.then; let due = 0, most = 0;
  for (let i = 0; i < SECS * 60; i++) { A.L.forEach((f, j) => { [f.b.pos[0], f.b.pos[2]] = [f.b.mid[0], f.b.mid[2]] = at[j]; }); if (dash && i % 150 === 149) due = A.log.said.length + 1; A.step({ hit: true, hold: true, move: !!w.keys.move, dash: due > 0 }); if (due && A.log.said.slice(due - 1).some((x) => x[0] === 'dash')) due = 0; most = Math.max(most, A.W.arms.mine()); }
  const s = A.foes.reduce((a, b) => a + b.took, 0) / SECS; A.dispose(); assert(most <= 64, `${most} shots in the air`); return s;
}
export function grow(kind, n) { let w = bare(kind); while (w.steps < n) { const L = open(w), at = w.steps === 2 && L.includes('move') ? 'move' : r.pick(L), o = offer(w, at); w = apply(w, at, r.pick(o)) || w; } return w; }
for (const k of process.argv[4] ? [process.argv[4]] : KINDS) {
  const b = bare(k), b1 = rate(b, ONE), b5 = rate(b, FIVE), all = []; for (let i = 0; i < N; i++) { const n = 1 + Math.floor((i + 0.5) / N * 15), w = grow(k, n), g = Math.sqrt(rate(w, ONE) / b1 * rate(w, FIVE) / b5) / T[n]; all.push([g, n, w]); if (loud) console.log(k, n, g.toFixed(2), w.crown || '', w.parts.map((p) => `${p.at}:${p.card}`).join(' ')); }
  const L = all.map((q) => q[0]).sort((x, y) => x - y), mid = L[L.length >> 1]; console.log(`${k}: ${N} weapons, against the table ${L[0].toFixed(2)} .. ${mid.toFixed(2)} .. ${L.at(-1).toFixed(2)}`); assert(mid > 0.8 && mid < 1.25, `${k}: ${mid}`); assert(L[0] > 0.5 && L.at(-1) < 2.1, `${k}: one is far off`);
}
console.log('ok');
