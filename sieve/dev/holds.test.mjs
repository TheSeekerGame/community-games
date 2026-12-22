// node dev/holds.test.mjs: hard places, without a screen. The same world has the same ones, on sound ground, never of
// its strongest nature; one is always within a walk; it knows where one stands in it; and nothing is left when it goes.
import * as Num from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { Terra } from '../src/planet/terrain.js';
import { Stage } from '../src/core/stage.js';
import { Bus } from '../src/core/bus.js';
import { casters } from '../src/gfx/materials.js';
import { norm, dot } from '../src/core/math.js';
import { Rng } from '../src/core/hash.js';
import { NAME } from '../src/essence/tones.js';
import { Holds, holdsOf, buildHold, RIM, AWAY } from '../src/ruins/holds.js';
import { patchOf, toWorld } from '../src/ruins/parts.js';
Num.build(); let bad = 0; const A = (c, m) => { if (!c) { bad++; if (bad < 30) console.error('FAIL', m); process.exitCode = 1; } }, W = (n) => makeWorld(n, Num.sunOf(n)), LIST = [19110, 1000, 30030, 4389, 1155, 1859, 7429, 2310, 5005, 97], count = new Array(8).fill(0), D = [], gone = [];

// where: from places one might land on (dry, fairly even), how far is the nearest
let slow = 0, first = 0, asked = 0; for (const n of LIST) {
  const w = W(n), T = new Terra(w), r = new Rng(n, 'walk'), H = new Holds({ stage: new Stage(), terra: T, world: w }), mine = []; let tries = 0;
  for (let i = 0; i < 400 && tries < 14; i++) {
    const u = norm([r.gauss(), r.gauss(), r.gauss()]), h = T.alt(u); if (T.sea !== null && h < T.sea + 3) continue; const p = u.map((c) => c * (T.R + h)), g = T.ground(p); if (dot(g.normal, u) < 0.93) continue; tries++;
    const t0 = process.cpuUsage().user, L = H.near(p, 1000).slice(); const ms = (process.cpuUsage().user - t0) / 1000; slow = Math.max(slow, ms); first += ms; asked++; const e = L.find((s) => s.dist >= AWAY); if (e) mine.push(e.dist); else gone.push(n); for (const s of L) { count[s.tone]++; A(s.tone !== w.nature[0], `${w.name}: ${s.name} is of its strongest nature`); }
  }
  mine.sort((a, b) => a - b); D.push(...mine); console.log(`${w.name.padEnd(12)} ${w.kind} ${tries} landings, nearest ${mine.length ? `${mine[0].toFixed(0)} .. ${mine[mine.length >> 1].toFixed(0)} .. ${mine.at(-1).toFixed(0)} m` : 'none'}`);
}
D.sort((a, b) => a - b); const all = D.length + gone.length; console.log(`nearest: half within ${D[D.length >> 1].toFixed(0)} m, nine of ten within ${D[(D.length * 0.9) | 0].toFixed(0)} m; none within 1000 m from ${gone.length} of ${all}; slowest look ${slow.toFixed(0)} ms, mean ${(first / asked).toFixed(1)} ms`);
console.log('met:', count.map((c, i) => `${NAME[i]} ${c}`).join(', ')); A(count.every((c) => c > 0), 'all eight are met'); A(D.length / all > 0.9, 'one within a walk nearly everywhere');
for (const n of [1024]) { const w = W(n); A(holdsOf(w, new Terra(w)).near([0, 1, 0], 3000).length === 0, 'a silent world has no natures and no hard places'); }

// the same twice; sound ground
for (const n of [19110, 30030, 4389, 97]) {
  const a = holdsOf(W(n), new Terra(W(n))), w = W(n), T = new Terra(w), b = holdsOf(w, T), r = new Rng(n, 'x'); let seen = 0; for (let i = 0; i < 5; i++) { const d = norm([r.gauss(), r.gauss(), r.gauss()]), L = a.near(d, 900, []).slice(), M = b.near(d, 900, []).slice(), key = (l) => JSON.stringify(l.map((s) => [s.id, s.tone, s.radius, s.need, s.name, s.pos, s.F]).sort()); A(key(L) === key(M), `${n} differs from itself`);
    for (const s of M) { seen++; for (const o of M) A(o === s || Math.hypot(o.pos[0] - s.pos[0], o.pos[1] - s.pos[1], o.pos[2] - s.pos[2]) > s.radius + o.radius + 40, 'two never touch'); const l = Math.hypot(...s.pos); A(Math.abs(l - T.R - T.alt(s.up)) < 0.01, 'its middle is on the ground'); A(T.depth(s.pos) === 0, 'and dry'); A(s.radius >= 45 && s.radius <= 90, `radius ${s.radius}`); A(s.need >= 0.3 && s.need <= 0.5, `need ${s.need}`); A(s.name.length > 6 && !/[—–!]/.test(s.name), 'a name'); const h = patchOf(T, s.pos, s.F, s.radius, 7); let hi = 0; h.y.forEach((y, i) => { if (Math.hypot(i % 7 - 3, (i / 7 | 0) - 3) <= 3) hi = Math.max(hi, Math.abs(y)); }); A(hi < s.radius * 0.75, `${n} ${s.name}: ground ${hi.toFixed(0)} m off level in ${s.radius}`); } }
  console.log(`${w.name}: ${seen} looked at`);
}

// what stands there: sound, within budget, the same twice; and near the button nothing in the way of a hand
{ const w = W(19110), flat = (R) => ({ n: 5, half: R * 1.22, y: new Float32Array(25) }), sum = (g) => { let h = 0; for (const k in g.attributes) for (const v of g.attributes[k].array) h = (Math.imul(h, 31) + Math.round(v * 1000)) | 0; return h; };
  for (let t = 0; t < 8; t++) { const s = { tone: t, seed: 77 + t, size: 24, radius: 70, top: 3.4, tx: 0, tz: 0, h: flat(70) }, t0 = process.cpuUsage().user, q = buildHold(s, w), ms = (process.cpuUsage().user - t0) / 1000; for (const k in q.geo.attributes) A(q.geo.attributes[k].array.every(Number.isFinite), `${NAME[t]} ${k}`); A(q.tris > 800 && q.tris < 14000, `${NAME[t]} ${q.tris} triangles`); A(q.button[1] > 1 && q.button[1] < 2.2, 'the button hangs at breast height'); A(q.solids.every((o) => Object.values(o).every(Number.isFinite)), 'solids'); A(sum(buildHold(s, w).geo) === sum(q.geo), `${NAME[t]} builds the same`); A((t === 7) === q.tops.length > 0, 'rods'); console.log(`${NAME[t].padEnd(6)} ${q.tris} triangles, ${ms.toFixed(0)} ms`); } }

// walking into one, taking what hangs there, going away
for (let tone = 0; tone < 8; tone++) {
  const w = W(19110), T = new Terra(w), stage = new Stage(), bus = new Bus(), up = norm([0.3, 0.8, 0.5]), pos = up.map((v) => v * (T.R + T.alt(up))), P = { pos: pos.slice(), speed: 0 }, clear = [], planet = { keepClear: (p, r) => clear.push(r) }; stage.eye = P.pos;
  const H = new Holds({ stage, terra: T, world: w, bus, planet, from: pos, tone }), s = H.nearest(pos); A(s && s.tone === tone, `${NAME[tone]} on asking`); if (!s) continue; A(s.dist >= AWAY, 'not where one lands'); const put = (x, y, z) => { toWorld(s.F, s.pos, [x, y, z], P.pos); const l = Math.hypot(...P.pos), g = T.R + T.alt(P.pos.map((c) => c / l)); for (let i = 0; i < 3; i++) P.pos[i] *= (g + 0.02 + y) / l; }; let t = 0; const step = async (secs) => { for (let i = 0; i < secs * 20; i++) { H.update(0.05, t += 0.05, P); stage.place(); if (i % 20 === 0) await new Promise((r) => setTimeout(r, 1)); } };
  put(s.radius + 30, 0, 0); await step(3); for (let i = 0; i < 80 && !H.live.get(s.id)?.mesh; i++) { await new Promise((r) => setTimeout(r, 25)); await step(0.1); } A(H.live.get(s.id)?.mesh, 'it stands'); A(H.at === null, 'outside, nothing is asked'); A(clear.length > 0, 'and plants keep off');
  put(s.radius * 0.98, 0, 0); await step(0.1); A(H.at?.hold.id === s.id && H.at.depth < 0.05 && Math.abs(H.at.asks - RIM) < 0.02, `at the rim ${H.at?.depth} ${H.at?.asks}`); let was = 0; for (const k of [0.8, 0.6, 0.4, 0.2, 0.02]) { put(0, 0, s.radius * k); await step(0.05); A(H.at && H.at.asks > was, 'more the farther in'); was = H.at?.asks; } A(Math.abs(was - s.need) < 1e-6, `in the middle ${was} of ${s.need}`);
  const b = H.button(s); A(!b.taken && Math.hypot(b.pos[0] - s.pos[0], b.pos[1] - s.pos[1], b.pos[2] - s.pos[2]) < 2.4, 'the button is in the middle'); A(H.light && H.light.color.every(Number.isFinite), 'and it lights the hand'); put(0, 60, 0); await step(0.05); A(H.at === null, 'over it one is not in it');
  put(1, 0, 1); A(H.take(s) && !H.take(s), 'taken once'); await step(8); A(H.button(s).taken && !H.live.get(s.id).btn.visible && H.live.get(s.id).calm > 0.98, 'then it is calmer'); const K = new Holds({ stage, terra: T, world: w, tone, taken: [...H.taken] }); A(K.near(s.pos, 5)[0]?.taken, 'remembered'); K.dispose();
  const live = H.live.size; toWorld(s.F, s.pos, [0, 0, 3000], P.pos); await step(2); A(!H.live.has(s.id), 'gone when one is far away'); H.dispose(); A(stage.items.size === 0 && stage.scene.children.length === 0, `${NAME[tone]}: ${stage.items.size} things left behind of ${live}`); A(casters.size === 0, `${casters.size} shadows left behind`);
}
console.log(bad ? `${bad} failures` : 'ok');
