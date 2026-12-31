// node dev/ghosts.test.mjs: life behind veils, without a screen. Outlines, finding, and coming up out of the ground.
// The workers are played by a stand-in that answers in this thread; ground and height maps are never answered.
import './old.mjs';
import * as Num from '../src/core/numbers.js'; import { makeWorld } from '../src/universe/world.js'; import { ecologyOf } from '../src/essence/ecology.js';
import { Builder, tufts } from '../src/planet/build.js'; import { buildFlora } from '../src/life/flora.js'; import { buildMineral } from '../src/life/minerals.js'; import { Stage } from '../src/core/stage.js'; import { Vector3 } from '../src/three.js';
const raw = (g) => { const o = { index: g.index.array, attrs: {} }; for (const k in g.attributes) { const a = g.attributes[k]; o.attrs[k] = { array: a.array, size: a.itemSize, norm: a.normalized }; } return o; }, wait = () => new Promise((r) => setTimeout(r, 0));
const built = new Map(), cells = new Map(); let mute = false;
globalThis.Worker = class { postMessage(m) {
  if (m.type === 'world') { this.b = new Builder(m.world, m.eco); return; } let r = null;
  if (m.type === 'scatter') { const k = [this.b.world.n, m.face, m.level, m.ix, m.iy].join(), o = cells.get(k) || this.b.scatter(m.face, m.level, m.ix, m.iy, m.species); cells.set(k, o); r = { ...o, sets: o.sets.map((x) => x.slice()) }; } else if (m.type === 'plant') { r = built.get(m.spec.id); if (!r) { const p = (m.mineral ? buildMineral : buildFlora)(m.spec, this.b.world); built.set(m.spec.id, r = { ...p, lods: p.lods.map(raw) }); } if (m.carpet) r = { ...r, carpet: m.carpet.map((c) => tufts(c[0], c[1])) }; } else return;
  queueMicrotask(() => { if (!mute) this.onmessage({ data: { job: m.job, r } }); });
} };
const { Planet } = await import('../src/planet/planet.js'), { waveTime } = await import('../src/gfx/materials.js');
Num.build(); let bad = 0, n = 0; const A = (c, m) => { n++; if (!c) { bad++; if (bad < 25) console.error('FAIL', m); process.exitCode = 1; } }, D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const look = new Vector3(0, 0, 1), at = (s) => [s.x, s.y, s.z];
async function place(num, open) {      // a planet with an eye on dry ground among plants, everything about it scattered
  const w = makeWorld(num, Num.sunOf(num)), eco = ecologyOf(w), P = new Planet({ stage: new Stage(), world: w, eco }), T = P.terra; P.sees = (v) => v < 0 || open.has(v); let eye = null;
  for (let i = 1; i < 900 && !eye; i++) { const z = 1 - 2 * i / 900, a = i * 2.39996, q = Math.sqrt(1 - z * z), d = [q * Math.cos(a), z, q * Math.sin(a)], h = T.alt(d); if ((T.sea === null || h > T.sea + 6) && T.o.high < 0.6 && T.o.veg > 0.4) eye = d.map((v) => v * (T.R + h + 1.7)); }
  let t = 0; const step = async (secs, dt = 0.25) => { for (let s = 0; s < secs - 1e-6; s += dt) { t += dt; P.update(dt, t, eye, look, {}); await null; } await wait(); }; await step(3); return { P, w, eco, eye, step, now: () => P.now };
}
for (const num of process.argv[2] ? [Number(process.argv[2])] : [1000, 4389]) {
  const open = new Set(), { P, w, eco, eye, step } = await place(num, open), tag = `${num}:`, feet = eye; A(P.species.every((s) => s.lods), `${tag} models`); A(P.classes.every((c) => !c.species.length || c.list.every((x) => x.sets)), `${tag} cells`);
  A(P.species.every((s) => s.spec.veil < 0 || s.lods.every((L) => L.G.instanceCount <= 1)), `${tag} nothing of a shut veil is drawn`);

  // outlines
  const veiled = P.species.filter((s) => s.spec.veil >= 0 && !s.spec.niche.under), r = P.ghosts(feet, 60, 6), Q = P.slots; A(r.n > 5 && r.n <= 42 && Q.length === r.n, `${tag} ${r.n} outlines`); A(r.tones.length > 0 && r.tones.length <= 3 && r.tones.every((v) => w && eco.veils.includes(v)), `${tag} tones ${r.tones}`);
  for (const g of Q) { const d = D(at(g), feet), s = g.sp.spec; A(s.veil >= 0 && !open.has(s.veil), `${tag} only what is shut`); A(d <= 60 * (s.role === 'giant' ? 4 : s.role === 'tree' ? 1.5 : 1) + 0.01, `${tag} ${s.role} at ${d}`); A(Math.abs(g.t0 - P.now - d / 24) < 1e-6 && Math.abs(g.t1 - g.t0 - 6) < 1e-6, `${tag} comes with the wave`); }
  A(Q.filter((g) => ['tree', 'giant'].includes(g.sp.spec.role)).length <= 2, `${tag} at most two large ones`); A(new Set(Q.map((g) => g.id)).size === Q.length, `${tag} each once`); const ids = Q.map((g) => g.id).sort().join();
  await step(0.2, 0.1); for (const sp of veiled) for (const G of sp.ghost) A(G.arr.subarray(0, G.n * 12).every(Number.isFinite), `${tag} finite`); let shown = 0; for (const sp of veiled) for (const G of sp.ghost) shown += G.n; A(shown === Q.length && P.ghostView.visible, `${tag} all are drawn`);
  const before = Q.length; P.ghosts(feet, 60, 9); A(P.slots.length === before, `${tag} a second ring keeps the same ones`); A(P.slots.every((g) => g.t1 > P.now + 8.9), `${tag} and they stay longer`);
  { const g = P.slots.find((x) => ['flower', 'fungus', 'crystal'].includes(x.sp.spec.role)); P.keepClear(at(g), 1); await step(0.2, 0.1); A(!P.slots.includes(g) || g.t1 <= P.now + 1.01, `${tag} what is cleared goes`); await step(1.2); A(!P.slots.includes(g), `${tag} and is gone`); }
  await step(21); A(P.slots.length === 0 && !P.ghostView.visible, `${tag} they fade: ${P.slots.length}`); const one = r.tones[0], q = P.ghosts(feet, 60, 3, [one]); A(q.tones.join() === String(one), `${tag} only one colour when asked`); await step(16);
  { const o = await place(num, new Set()); o.P.ghosts(o.eye, 60, 6); A(o.P.slots.map((g) => g.id).sort().join() === ids, `${tag} the same place shows the same`); o.P.dispose(); }

  // finding
  const all = (test) => { let b = null; for (const sp of P.species) if (test(sp.spec)) for (const c of sp.cls.cells.values()) if (c.sets) { const S = c.sets[sp.slot]; for (let i = 0; i < S.length; i += 8) if (S[i + 3]) { const p = [S[i] + c.center[0], S[i + 1] + c.center[1], S[i + 2] + c.center[2]], d = D(p, feet); if (d < 250 && (!b || d < b.d)) b = { d, p }; } } return b; };
  for (const test of [(s) => s.veil === one, (s) => s.role === 'flower' && s.veil < 0, (s) => s.role === 'tree', (s) => s.role === 'crystal']) { const f = P.find(feet, 250, test), b = all(test); A(!!f === !!b && (!f || (Math.abs(f.d - b.d) < 1e-6 && test(f.spec) && Math.abs(D(f.pos, feet) - f.d) < 1e-6)), `${tag} find`); } A(P.find(feet, 250, () => false) === null, `${tag} find nothing`);
  { const T = (s) => s.take && s.veil < 0 && !s.niche.under, f = P.find(feet, 250, T); if (f) { const h = P.near(f.pos, 0.5, []).find((x) => x.id === f.id); A(!!h, `${tag} find and near agree`); if (h) { P.take(h); A(P.find(feet, 250, T)?.id !== f.id, `${tag} what is taken is not found`); } } }
  const reach = P.classes.map((C) => { let m = 0; for (const c of C.list) for (const S of c.sets) for (let i = 0; i < S.length; i += 8) m = Math.max(m, D([S[i] + c.center[0], S[i + 1] + c.center[1], S[i + 2] + c.center[2]], eye)); return Math.round(m); });

  // coming up
  const mine = veiled.filter((s) => s.spec.veil === one), take = mine.find((s) => s.spec.take); await step(1); open.add(one); P.grow(feet, [one]); A(mine.every((s) => s.k === 1 && s.wave && s.birth.value.w === 0), `${tag} grows`); A(P.species.every((s) => s.spec.veil === one || !s.wave), `${tag} nothing else does`);
  const far = P.find(feet, 100, (s) => s === take.spec); await step(0.1, 0.1); if (far) { const T = waveTime(far.d), has = () => P.near(far.pos, 0.3, []).some((h) => h.id === far.id); if (far.d > 6) A(!has(), `${tag} not there before the wave (${far.d})`); await step(T + 1.2); A(has(), `${tag} there after it`); }
  A(mine.some((s) => s.lods.some((L) => L.n > 0)) || !far, `${tag} drawn`); await step(40); A(mine.every((s) => !s.wave && s.birth.value.w === -1 && s.k === 1), `${tag} and then it is only a plant`);
  P.grow(feet, [one]); A(mine.every((s) => !s.wave), `${tag} what is open does not grow again`); open.delete(one); await step(1); A(mine.every((s) => s.k > 0 && s.k < 1 && !s.wave), `${tag} shutting is quiet`); await step(4); A(mine.every((s) => s.k === 0), `${tag} and complete`);
  open.add(one); await step(1); A(mine.every((s) => !s.wave && s.k > 0 && s.k < 0.5), `${tag} opened without grow (a save): only a dissolve`);

  // thicker behind veils, but whatever stood there stands there still
  { const B = new Builder(w, eco); for (const C of P.classes) { const c = C.list[C.list.length >> 1]; if (!c) continue; const o = B.scatter(c.f, C.level, c.x, c.y, C.species); o.sets.forEach((S, j) => { const m = new Map(); for (let i = 0; i < c.sets[j].length; i += 8) m.set(c.sets[j][i + 7], i); for (let i = 0; i < S.length; i += 8) { const k = m.get(S[i + 7]); A(k !== undefined && S[i] === c.sets[j][k] && S[i + 2] === c.sets[j][k + 2], `${tag} ${C.species[j].role} kept its place and name`); } if (C.species[j].veil < 0) A(m.size === S.length / 8, `${tag} common life is as it was`); }); } }
  console.log(num, w.name, `${r.n} outlines of ${r.tones.length} kinds, reach`, P.classes.map((c, i) => `${c.roles[0]} ${reach[i]}`).join(', '), `${veiled.length} veiled species`); mute = true; P.dispose(); await wait(); mute = false;
}
{ let last = -1, ok = true; for (let d = 0; d < 3000; d += 7) { const t = waveTime(d); ok &&= t > last; last = t; } A(ok && Math.abs(waveTime(66) - 3) < 1e-9, 'the wave only goes outward'); }
console.log(bad ? `${bad} of ${n} failed` : `${n} checks, all well`); process.exit(process.exitCode || 0);
