// Near plants turn into far plants without a seam: slid all the way, each level holds every triangle of the next, corner for corner,
// and nothing else that could be seen.   node dev/slide.test.mjs [count]
import './old.mjs';
import * as Num from '../src/core/numbers.js'; import { makeWorld } from '../src/universe/world.js'; import { ecologyOf } from '../src/essence/ecology.js'; import { buildFlora } from '../src/life/flora.js'; import { buildMineral } from '../src/life/minerals.js'; import { Loom } from '../src/life/plantkit.js';
Num.build(); const want = Number(process.argv[2] || 200), bad = [], sums = {}; let done = 0, n = 1000;
const tri = (G, b) => { const a = G.attributes, I = G.index.array, A = (b ? ['posB', 'norB', 'colB', 'matB'] : ['position', 'normal', 'color', 'mat']).map((k) => a[k]), o = []; for (let t = 0; t < I.length; t += 3) { const k = [0, 1, 2].map((j) => A.map((q) => q.array.slice(I[t + j] * q.itemSize, (I[t + j] + 1) * q.itemSize).join()).join('/')); const s = k.indexOf([...k].sort()[0]); o.push([k[s], k[(s + 1) % 3], k[(s + 2) % 3]].join('|')); } return o; };
const cover = (P, G, h, w) => { const a = G.attributes; return Loom.prototype.mass.call({ P, C: a.color.array, I: G.index.array, M: Float32Array.from(a.mat.array, (v) => v / 255) }, h, w).cover; };
while (done < want) { const w = makeWorld(n, Num.sunOf(n)), e = ecologyOf(w); n += 17;
  for (const s of [...e.flora, ...e.minerals]) { if (done >= want || s.role === 'tuft' || s.great) continue; done++; const mineral = s.role === 'crystal' || s.role === 'stone', g = (mineral ? buildMineral : buildFlora)(s, w), L = g.lods, tag = `${w.n}/${s.role}/${g.stance}/${g.organ}`, r = Math.max(g.reach, 0.05), q = (sums[s.role] ||= { n: 0, v: 0, off: 0 }); q.n++; q.v += L[0].attributes.position.count / (L[0].index.count / 3);
    for (let l = 0; l < L.length - 1; l++) {
      const have = new Set(tri(L[l], true)), miss = tri(L[l + 1], false).filter((x) => !have.has(x)).length; if (miss) bad.push(`${tag} level ${l}: ${miss} triangles of the next are not there`);
      const a = cover(L[l].attributes.posB.array, L[l], s.size, r), b = cover(L[l + 1].attributes.position.array, L[l + 1], s.size, r), d = Math.abs(a - b) / (b || 1); q.off = Math.max(q.off, d); if (d > 0.02) bad.push(`${tag} level ${l} hides ${a} squares of sky at the end, the next one ${b}`);
      if (Object.values(L[l].attributes).some((A) => !A.array.every(Number.isFinite))) bad.push(`${tag} level ${l} not finite`);
    }
    if (L[L.length - 1].attributes.posB) bad.push(`${tag} the last level goes nowhere, yet says so`);
  } }
for (const k in sums) { const q = sums[k]; console.log(k.padEnd(8), String(q.n).padStart(4), `corners per triangle ${(q.v / q.n).toFixed(2)}, sky off by at most ${(q.off * 100).toFixed(1)}%`); }
console.log(bad.length ? `${bad.length} problems\n${bad.slice(0, 20).join('\n')}` : `${done} species, all well`); process.exitCode = bad.length ? 1 : 0;
