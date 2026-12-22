// The pyramid has no end, and nothing in its first part has moved.   node dev/endless.test.mjs
import { readFileSync } from 'node:fs';
import { sums } from './endless.record.mjs';
import * as Num from '../src/core/numbers.js';
import { seedOf, hash2 } from '../src/core/hash.js';
import { makeSystem } from '../src/universe/system.js';
import { rng } from './rng.mjs';
let bad = 0; const A = (c, m) => { if (!c) { bad++; if (bad < 30) console.error('FAIL', m); process.exitCode = 1; } }, R = rng(5), ms = (t) => (performance.now() - t).toFixed(1);
const was = JSON.parse(readFileSync(new URL('./endless.sums.json', import.meta.url))), now = sums(); for (const k in was) A(was[k] === now[k], `${k} is not what it was`); console.log(Object.keys(was).length, 'sums of the first part compared');
const { LIM, SAFE, isPrime, sift, spiral, numberAt, nameOf, numberFromName, chain, sunOf, factor, tierOf } = Num;
// a slow sure test, all in big integers, to hold the quick one against
const slow = (n) => { const N = BigInt(n); if (N < 2n) return false; for (const q of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) if (N % q === 0n) return N === q; let d = N - 1n, s = 0; while (!(d & 1n)) { d >>= 1n; s++; } next: for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) { let x = 1n, b = a, e = d; while (e) { if (e & 1n) x = x * b % N; e >>= 1n; b = b * b % N; } if (x === 1n || x === N - 1n) continue; for (let r = 1; r < s; r++) { x = x * x % N; if (x === N - 1n) continue next; } return false; } return true; };
const SIZES = [LIM, 1e8, 4e9, 1e11, 3.4e14, 2 ** 50, 2 ** 51, 2 ** 52, 8.9e15], some = (k) => SIZES.flatMap((s) => Array.from({ length: k }, () => Math.floor(Math.min(SAFE - 3e5, s * (1 + R() * 0.02))))); let found = 0;
for (const n0 of some(400)) { const n = n0 | 1 ? n0 + (n0 % 2 ? 0 : 1) : n0, p = isPrime(n); found += p; A(p === slow(n), `prime ${n}`); } console.log(found, 'primes among the numbers tried');
for (const n of [3215031751, 341550071728321, 3825123056546413051 / 1e3 | 0, 25326001, 1122004669633, 4759123141]) A(isPrime(n) === slow(n), `liar ${n}`);
for (const n of some(300)) { const [x, y] = spiral(n); A(numberAt(x, y) === n, `spiral ${n}`); A(numberFromName(nameOf(n)) === n, `name ${n} ${nameOf(n)}`); }
for (const r of [2047, 5000, 4e5, 3e7, 4.7e7]) for (let k = r - 2; k < r + 3; k++) for (const n of [(2 * k + 1) ** 2, (2 * k + 1) ** 2 + 1]) { const [x, y] = spiral(n); A(numberAt(x, y) === n, `corner ${n}`); }
console.log(some(1).map(nameOf).join(' | ')); { const s = new Set(); for (let i = 0; i < 40000; i++) s.add(nameOf(1e10 + i)); A(s.size === 40000, 'names differ'); }
// a tile holds the primes of its places, all of them and nothing else, and nothing from the list
for (const [x, y] of [[2048, 0], [2040, 100], [-2050, -2050], [0, 2049], [5000, -5000], [-30000, 12], [100, -9e5], [4e7, 1e6], [-4.6e7, 4.6e7]]) {
  const bx = Math.floor(x / 64), by = Math.floor(y / 64), T = sift(bx, by), got = new Set(T.n); let c = 0; for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { const n = numberAt(bx * 64 + i, by * 64 + j); if (n >= LIM && isPrime(n)) { c++; A(got.has(n), `tile ${x} ${y}: ${n}`); } } A(c === T.n.length, `tile ${x} ${y}: ${T.n.length} for ${c}`);
}
for (const x of [5000, 1e6, 4.6e7]) { const t = performance.now(); let c = 0, most = 0; for (let i = 0; i < 60; i++) { const n = sift(Math.floor(x / 64), i).n.length; c += n; most = Math.max(most, n); } console.log(`tiles at depth ${2 * x}: ${(ms(t) / 60).toFixed(2)} ms each, ${(c / 60).toFixed(0)} suns, at most ${most}`); }
// worlds past the list: whole, the same every time, found again by their number and their name
const kinds = {}, tiers = {}; let t = performance.now(), count = 0; for (const n of some(130)) {
  const p = Num.nextPrime(n), S = makeSystem(p), c = chain(p); count++; tiers[S.tier] = (tiers[S.tier] || 0) + 1; A(S.tier === tierOf(p) && c.length === S.tier + 1 && S.bodies.length >= S.tier, `system ${p}`); A(JSON.stringify(S, (k, v) => (k === 'parent' ? 0 : v)).indexOf('null,null') < 0, `nothing missing in ${p}`);
  for (const b of S.bodies) { const w = b.world; kinds[w.kind] = (kinds[w.kind] || 0) + 1; A(w.pal.g0.every(Number.isFinite) && w.radius > 2000 && w.radius <= 34000 && Number.isFinite(w.gravity + w.air.see + w.land.relief), `world ${w.n}`); if (!w.moonOf) A(sunOf(w.n) === p || (w.kind === 'dark' && chain(sunOf(w.n)).includes(w.n)), `sun of ${w.n}: ${sunOf(w.n)} for ${p}`); }
  const w = c[c.length - 1], f = factor(w); A(f.reduce((a, [q, e]) => a * BigInt(q) ** BigInt(e), 1n) === BigInt(w) && f.every(([q]) => isPrime(q)), `factors of ${w}`); A(!isPrime(w), `living world ${w}`);
} console.log('kinds', kinds, 'depths', tiers, `${(ms(t) / count).toFixed(2)} ms a system`);
for (const n of [NaN, Infinity, -5, 2.5, 2 ** 60, 1e20]) { A(!isPrime(n) && !sunOf(n), `no nonsense for ${n}`); } A(sift(1e7, 0).n.length === 0, 'nothing past the last number'); A(seedOf(12345) === 12345 && seedOf(2 ** 40 + 7) % 16 === 7 && seedOf(2 ** 40 + 7) !== seedOf(2 ** 41 + 7) && hash2(1, 2) === hash2(1, 2), 'seeds');
{ const q = spiral(Num.nextPrime(1e12)), z = 1e6, a = Num.sunsNear(q[0], q[1], z, 20, 400); A(a.length > 5 && a.every((s) => isPrime(s.n)), `suns near, far out: ${a.length}`); }
{ const a = Num.sunsNear(2047, 10, 4096, 30, 900), n = a.map((s) => s.n); A(n.some((v) => v < LIM) && n.some((v) => v >= LIM) && new Set(n).size === n.length, 'across the end of the list'); }
console.log(bad ? `${bad} wrong` : 'endless: all well');
