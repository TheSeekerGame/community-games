import * as Num from '../src/core/numbers.js';
import * as T from '../src/essence/tones.js';
import { cross, pure, ranked } from '../src/essence/essence.js';
let t = performance.now(); Num.build(); console.log('sieve ms', (performance.now() - t).toFixed(0), 'suns', Num.COUNT);
const A = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } };
A(Num.COUNT === 1077871, 'count'); A(Num.primeIndex(16777213) === Num.COUNT, 'last idx'); A(Num.primeIndex(2) === 1 && Num.primeIndex(1031) === 173 && Num.primeIndex(1021) === 172, 'idx');
for (const n of [1, 2, 3, 97, 5000, 123456, 9999991]) { const [x, y] = Num.spiral(n); A(Num.numberAt(x, y) === n, 'spiral ' + n); }
for (let i = 0; i < 200000; i++) { const n = (i * 8191) % (1 << 26); if (Num.numberFromName(Num.nameOf(n)) !== n) { A(false, 'name ' + n + ' ' + Num.nameOf(n)); break; } }
console.log([1, 2, 3, 5, 709, 5381, 52711].map((n) => Num.nameOf(n)).join(', '));
console.log(Num.chain(5381), Num.chain(52711));
for (const row of T.MUL) A(new Set(row).size === 8, 'closed');
console.log('Tide+Spark=' + T.NAME[T.MUL[1][7]], 'Ember+Glass=' + T.NAME[T.MUL[2][5]], 'Haze+Gale=' + T.NAME[T.MUL[3][4]]);
let me = { seed: 1, chord: pure(0) };
const seq = [1, 7, 2, 5, 6, 3, 4, 1];
for (const s of seq) { me = cross(me, { seed: s * 77, chord: pure(s) }, 0.4); console.log('+', T.NAME[s].padEnd(6), '->', ranked(me.chord).map((i) => `${T.NAME[i]} ${me.chord[i].toFixed(2)}`).join('  ')); }
const n = {}; for (let i = 1; i <= Num.COUNT; i++) { const d = Num.D[Num.PR[i - 1]]; n[d] = (n[d] || 0) + 1; } console.log('tiers', n);
