// node dev/tree.test.mjs [weapons, 24] [each]      Trees of modules on weapons of three parts, in a real fight against bodies that stand: every order of modules works, no more flies than a phone can bear, and none is far stronger or weaker than another. each: also every module alone, on every place
import assert from 'node:assert/strict';
import { Arena } from './arena.mjs';
import * as T from '../src/craft/trio.js';
import * as X from '../src/craft/tree.js';
import { yields } from '../src/craft/modules.js';
import { rosterOf } from '../src/beasts/genome.js';
import { makeWorld } from '../src/universe/world.js';
import * as Num from '../src/core/numbers.js';
import { Rng } from '../src/core/hash.js';
const N = +process.argv[2] || 24, SECS = 7, ONE = [[0, 1.9]], FIVE = [[0, 1.9], [1.5, 2.6], [-1.5, 2.6], [0.8, 4.4], [-0.8, 4.4]], r = new Rng(11, 'tree'), P = { top: [], mid: [], low: [] }, bad = /undefined|NaN|null|\[object/;
for (let i = 0; i < 30; i++) for (const b of rosterOf(makeWorld(1003 + i * 397, Num.sunOf(1003 + i * 397)))) { const q = T.partsOf(b, yields(b), false); for (const k in q) if (q[k]) P[k].push(q[k]); }
const casts = P.top.filter(T.isCast), plain = P.top.filter((t) => !T.isCast(t)); console.log(`tops: ${plain.length} that strike, ${casts.length} that send something off: ${JSON.stringify(casts.reduce((o, t) => { const k = T.sentBy(t); o[k] = (o[k] || 0) + 1; return o; }, {}))}`); assert(casts.length > P.top.length * 0.2 && casts.length < P.top.length * 0.6);
let most = 0; const rate = (w, at, secs = SECS, all = true) => { const A = new Arena(at).arm(w); for (let i = 0; i < secs * 60; i++) { A.L.forEach((f, j) => { [f.b.pos[0], f.b.pos[2]] = [f.b.mid[0], f.b.mid[2]] = at[j]; }); [A.Y.pos[0], A.Y.pos[2]] = [0, 0]; A.step({ hit: true, hold: all, move: all }); most = Math.max(most, A.W.arms.mine()); } const s = A.foes.reduce((a, b) => a + b.took, 0) / secs; A.dispose(); return s; };
const S = { ...T.fresh(), level: {} }, up = (t, n) => ({ ...S, level: Object.fromEntries(T.PLACES.map((p) => [t[p], n])) }), ids = Object.keys(X.MODS), grow = (n) => { let t = null; for (let i = 0; i < n; i++) { const E = X.ends(t), at = r.pick(E), L = ids.filter((id) => X.may(t, at, id) && (!X.isPrism(id) || r.chance(0.5))); t = X.put(t, at, r.pick(L)); } return t; };
// what is written, for a thousand of them
for (let i = 0; i < 1000; i++) { const t = { top: r.pick(P.top), mid: r.pick(P.mid), low: r.pick(P.low) }, tree = Object.fromEntries(T.PLACES.map((p) => [p, grow(r.int(0, 7))])), w = T.build(t, up(t, 6), tree); for (const p of T.PLACES) for (const l of T.treeSays(w, p)) assert(l && !bad.test(l) && /^[A-Z].*\.$/.test(l), l); assert.deepEqual(X.clean(JSON.parse(JSON.stringify(tree.top))), tree.top); if (i < 3) console.log(T.says(t.top, t), '|', T.treeSays(w, 'top').join(' ')); }
const mid = (L) => [...L].sort((a, b) => a - b)[L.length >> 1], f2 = (v) => v.toFixed(2);
if (process.argv.includes('each')) for (const p of T.PLACES) for (const base of p === 'top' ? [plain[3], casts[2], casts.find((c) => T.sentBy(c) === 'bolt') || casts[5]] : [P[p][5]]) { const t = { ...T.START, [p]: base }, w0 = T.build(t, up(t, 3)), a = rate(w0, ONE), b = rate(w0, FIVE), out = []; for (const id of ids) { const w = T.build(t, up(t, 3), { [p]: { id, kids: Array(X.MODS[id].n || 1).fill(null) } }); out.push(`${id} ${f2(rate(w, ONE) / a)}/${f2(rate(w, FIVE) / b)}`); } console.log(`${p} ${T.part(base).name} ${w0.name} (${f2(a)}, ${f2(b)}): ${out.join('  ')}`); }
// from afar: whoever stands off is met, by every kind of shot
for (const what of new Set(casts.map(T.sentBy))) { const t = { ...T.START, top: casts.find((c) => T.sentBy(c) === what) }, w = T.build(t, up(t, 2)), v = [6, 11, 15].map((d) => rate(w, [[0, d]], 4, false) / rate(w, ONE, 4, false)); console.log(`${what} at 6, 11, 15 m: ${v.map(f2).join(' ')}`); assert(v[0] > 0.25, what); }
const G = { strike: [], cast: [] }, base = {}; for (let i = 0; i < N; i++) {
  const cast = i % 2, t = { top: r.pick(cast ? casts : plain), mid: r.pick(P.mid), low: r.pick(P.low) }, tree = Object.fromEntries(T.PLACES.map((p) => [p, grow(r.int(3, 6))])), w = T.build(t, up(t, 5), tree), w0 = T.build(t, up(t, 5)), v = [rate(w, ONE), rate(w, FIVE), rate(w0, ONE), rate(w0, FIVE)]; assert(v.every((x) => Number.isFinite(x) && x > 0), JSON.stringify(t)); G[cast ? 'cast' : 'strike'].push([Math.sqrt(v[0] * v[1]), Math.sqrt(v[2] * v[3]), w]); assert(Math.max(...T.PLACES.map((p) => X.many(w.fly[{ top: 'hit', mid: 'move', low: 'low' }[p]].root))) <= 40);
}
for (const k in G) { const A = G[k].map((x) => x[0]), B = G[k].map((x) => x[1]), m = mid(A); base[k] = m; console.log(`${k}: with modules ${f2(Math.min(...A) / m)} .. 1 .. ${f2(Math.max(...A) / m)}, that is ${f2(m)} a second; without ${f2(mid(B))}; the trees make it ${f2(mid(G[k].map((x) => x[0] / x[1])))} times as strong (${f2(Math.min(...G[k].map((x) => x[0] / x[1])))} .. ${f2(Math.max(...G[k].map((x) => x[0] / x[1])))})`); }
console.log(`from afar against near by: ${f2(base.cast / base.strike)}. At most ${most} in the air`); assert(most <= 70);
console.log('tree: ok');
