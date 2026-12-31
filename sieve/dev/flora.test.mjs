// 400 species: within budget, finite, the right height, quick to grow.   node dev/flora.test.mjs [count]
import './old.mjs';
import * as Num from '../src/core/numbers.js'; import { makeWorld } from '../src/universe/world.js'; import { ecologyOf } from '../src/essence/ecology.js';
import { buildFlora, budgetOf } from '../src/life/flora.js'; import { buildMineral } from '../src/life/minerals.js'; import { Mesher } from '../src/gfx/kit.js';
Num.build(); console.error = () => {};      // (three prints whole geometries when a number is off; the list below is enough)
const want = Number(process.argv[2] || 400), MIN = { crystal: [260, 70, 16], stone: [260, 70, 16] }, T = {}, bad = [], form = {}; let done = 0, n = 1000;
const like = new Mesher().box(1, 1, 1).build(), layout = Object.entries(like.attributes).map(([k, a]) => `${k}:${a.itemSize}${a.array.constructor.name}${a.normalized}`).sort().join();
while (done < want) {
  const w = makeWorld(n, Num.sunOf(n)), e = ecologyOf(w); n += 13;
  for (const s of [...e.flora, ...e.minerals]) {
    if (done >= want) break; done++; const mineral = s.role === 'crystal' || s.role === 'stone', f = mineral ? buildMineral : buildFlora, tag = `${w.n}/${s.role}/${s.id}`, B = s.great ? [760, 260, 84] : mineral ? MIN[s.role] : budgetOf(s), kind = s.scenery ? 'scenery' : s.great ? 'great' : s.role;
    let g; const t0 = performance.now(); try { g = f(s, w); } catch (x) { bad.push(`${tag} threw ${x.stack.split('\n').slice(0, 3).join(' ')}`); continue; } let ms = performance.now() - t0; for (let q = 0; q < 2; q++) { const t1 = performance.now(); f(s, w); ms = Math.min(ms, performance.now() - t1); }      // best of three: the machine is shared
   
    const t = (T[kind] ||= { B, n: 0, ms: 0, max: 0, tri: [0, 0, 0] }); t.n++; t.ms += ms; t.max = Math.max(t.max, ms); form[g.stance] = (form[g.stance] || 0) + 1;
    g.lods.forEach((L, i) => {
      for (const q of ['posB', 'norB', 'colB', 'matB', 'line', 'lineB']) L.deleteAttribute(q); const k = L.index.count / 3, P = L.attributes.position.array, b = L.boundingBox, a = Object.entries(L.attributes).map(([k, a]) => `${k}:${a.itemSize}${a.array.constructor.name}${a.normalized}`).sort().join(); t.tri[i] = (t.tri[i] || 0) + k;
      if (k > B[i] * (g.more || 1) * (s.order && i > 1 ? 1.7 : s.scenery ? 1.3 : s.role === 'tree' || s.role === 'giant' ? 1.22 : 1.15)) bad.push(`${tag} ${g.stance}/${g.organ} lod${i} ${k} triangles, budget ${B[i]}`); if (!s.great && k < B[i] * (g.more || 1) * 0.25) bad.push(`${tag} ${g.stance}/${g.organ} lod${i} only ${k} triangles`);      // scenery is made of a few large pieces: one piece more is a fifth of so small a budget
      if (!P.every(Number.isFinite) || !L.attributes.color.array.every((v) => Number.isFinite(v) && v >= 0)) bad.push(`${tag} ${g.stance}/${g.organ} lod${i} not finite`);
      if (Math.abs(b.max.y - s.size) > s.size * (s.order && i > 1 ? 0.45 : 0.1)) bad.push(`${tag} ${g.stance}/${g.organ} lod${i} ${b.max.y.toFixed(2)} m tall, wanted ${s.size.toFixed(2)}`); if (a !== layout) bad.push(`${tag} layout ${a}`);
      if (b.min.y < -s.size * 0.2) bad.push(`${tag} ${g.stance}/${g.organ} lod${i} sinks ${b.min.y.toFixed(2)} of ${s.size.toFixed(2)}`);
    });
    if (done % 25 === 0) { const h = f(s, w); if (h.lods[0].attributes.position.array.some((v, i) => v !== g.lods[0].attributes.position.array[i])) bad.push(`${tag} not the same twice`); }
  }
}
for (const [k, t] of Object.entries(T)) console.log(k.padEnd(8), String(t.n).padStart(4), `${(t.ms / t.n).toFixed(2)} ms, worst ${t.max.toFixed(1)}`.padEnd(26), t.tri.map((v) => Math.round(v / t.n)).join(' / '), ' budget', t.B.join(' / '));
console.log(Object.entries(form).sort((a, b) => b[1] - a[1]).map((x) => x.join(' ')).join(', '));
console.log(bad.length ? `${bad.length} problems\n${bad.slice(0, 25).join('\n')}` : `${done} species, all well`); process.exitCode = bad.length ? 1 : 0;
