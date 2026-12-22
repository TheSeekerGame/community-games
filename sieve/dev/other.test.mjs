// node dev/other.test.mjs: the other side of a door, without a screen. Every nature has its scene and every
// second nature its twist; the same door leads to the same place; the heart stands where one can get to it.
import * as THREE from '../src/three.js';
import * as Num from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { Terra } from '../src/planet/terrain.js';
import { Bus } from '../src/core/bus.js';
import { Stage } from '../src/core/stage.js';
import { Self } from '../src/essence/self.js';
import { Rng } from '../src/core/hash.js';
import { norm, dist, dot } from '../src/core/math.js';
import { frame, toLocal } from '../src/ruins/parts.js';
import { casters } from '../src/gfx/materials.js';
import { OTHER } from '../src/gfx/pipeline.js';
import { OtherSide, SCENES, TWISTS, sceneOf, heartSpot } from '../src/ruins/otherside.js';
Num.build(); let bad = 0; const A = (c, m) => { if (!c) { bad++; if (bad < 30) console.error('FAIL', m); process.exitCode = 1; } }, W = (n) => makeWorld(n, Num.sunOf(n));
const mixOf = (a, b) => { const c = new Array(8).fill(0); c[a] = b === null ? 1 : 0.6; if (b !== null) c[b] = 0.4; return c; }, sum = (O) => { let h = 0; O.root.traverse((o) => { if (o.geometry) for (const k in o.geometry.attributes) for (const v of o.geometry.attributes[k].array) h = (Math.imul(h, 31) + Math.round(v * 500)) | 0; }); return `${h} ${O.u.uLift.value} ${O.u.uWild.value} ${O.u.uTilt.value.x}`; };

A(new Set(Object.values(SCENES).map((s) => s.of)).size === 8 && new Set(Object.values(TWISTS).map((s) => s.of)).size === 8, 'one scene and one twist for each nature');
// where the heart stands
let far = [1e9, 0], wet = 0, steep = 0, hid = 0, n = 0; for (const w of [1000, 30030, 4389, 1859, 7429, 1024, 97, 2310].map(W)) { const T = new Terra(w), r = new Rng(w.n, 'doors'); for (let i = 0; i < 24; i++) { const u = norm([r.gauss(), r.gauss(), r.gauss()]), sea = T.sea ?? -1e9, h = T.alt(u); if (h < sea) continue; const base = u.map((c) => c * (T.R + h)), F = frame(u, r.next() * 6.28), q = heartSpot(T, base, F, i), d = dist(q.pos, base); n++; far = [Math.min(far[0], d), Math.max(far[1], d)]; const g = Math.hypot(...q.pos) - T.R; A(Math.abs(g - Math.max(T.alt(q.up), sea)) < 0.01, 'on the ground, or on the water'); A(q.pos.join() === heartSpot(T, base, F, i).pos.join(), 'always there'); if (q.wet) wet++; if (q.slope > 0.7) steep++; if (q.hid > 1) hid++; } }
A(far[0] >= 34 && far[1] <= 75, `the heart is ${far.map((v) => v.toFixed(0))} m away`); A(wet / n < 0.15 && steep / n < 0.15 && hid / n < 0.15, `of ${n}: wet ${wet}, steep ${steep}, hidden ${hid}`); console.log(`${n} doors: heart ${far.map((v) => v.toFixed(0)).join(' to ')} m off, on water ${wet}, steep ${steep}, out of sight ${hid}`);

const errs = [], ce = console.error, me = new Self(); const took = []; let most = [0, 0], frameMs = 0, frames = 0; const seen = new Set(), places = new Set();
for (const [wi, wn] of [30030, 1024].entries()) for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) {
  if (wi && b !== (a + 3) % 8) continue; const w = W(wn), T = globalThis['T' + wn] || (globalThis['T' + wn] = new Terra(w)), up = norm([0.3, 0.8, 0.5]), base = up.map((v) => v * (T.R + Math.max(T.alt(up), T.sea ?? -1e9))), F = frame(up, 1), stage = new Stage(), bus = new Bus(), chord = mixOf(a, a === b ? null : b), had = casters.size, o = { stage, terra: T, world: w, self: me, bus, base, F, seed: 77 + a, chord }, t0 = performance.now(), O = new OtherSide(o); took.push(performance.now() - t0); let ticks = 0; bus.on('other-tick', () => ticks++);
  const id = `${O.scene}/${O.twist}`; seen.add(id); A(O.scene === sceneOf(chord).scene && SCENES[O.scene].of === a && (a === b ? O.twist === null : TWISTS[O.twist].of === b), `${id} for ${a} ${b}`); const mark = sum(O); if (!wi) places.add(mark);
  if (b === (a + 3) % 8) { const Q = new OtherSide(o); A(sum(Q) === mark && Q.heart.pos.join() === O.heart.pos.join() && Q.heart.chord.join() === O.heart.chord.join(), `${id} is not itself again`); Q.dispose(); }
  let tris = 0, calls = 0; O.root.traverse((m) => { if (!m.geometry) return; calls++; tris += m.geometry.index.count / 3 * m.geometry.instanceCount; for (const k in m.geometry.attributes) A(m.geometry.attributes[k].array.every(Number.isFinite), `${id} ${k} not finite`); }); most = [Math.max(most[0], calls), Math.max(most[1], tris)]; A(calls <= 48 && tris < 420000, `${id}: ${calls} calls, ${tris | 0} triangles`);
  console.error = (...x) => errs.push(x.join(' ').slice(0, 200)); const P = { pos: base.slice(), up: new THREE.Vector3(...up), speed: 1.4 }; for (let i = 0; i < 5; i++) { O.update(0.016, i * 0.016, P, 0); stage.place(); } A(!O.root.visible && O.light === null && !O.answer.form?.mesh.visible && OTHER.keep.every((k) => !k.at), `${id} shows before anybody is in`);
  const H = O.heart.pos, near = b === 3 || b === 0; if (near) for (let i = 0; i < 60 && !O.answer.form; i++) await new Promise((r) => setTimeout(r, 5)); const t1 = performance.now(); for (let i = 0; i < 260; i++) { const f = Math.min(1, i / 120); P.speed = f < 1 ? 3 : 0; for (let k = 0; k < 3; k++) { P.pos[k] = base[k] + (H[k] - base[k]) * f * 0.96; stage.eye[k] = P.pos[k] + up[k] * 1.7; } O.update(0.05, i * 0.05, P, Math.min(1, i / 12)); stage.place(); frames++; } frameMs += performance.now() - t1; console.error = ce;
  A(O.root.visible && OTHER.keep[1].at && OTHER.uPale.value.x === O.pale[0], `${id} is there`); for (const [k, q] of Object.entries(O.u)) { const v = typeof q.value === 'number' ? [q.value] : q.value?.toArray?.() || []; A(v.every(Number.isFinite), `${id} ${k} ${v}`); } if (O.scene === 'clocks' || O.twist === 'ordered') A(ticks === 1, `${id} ticked ${ticks} times`);
  const c = O.heart.chord; A(Math.abs(c.reduce((x, y) => x + y) - 1) < 1e-6, 'a chord'); if (near && O.answer.form) { A(O.heart.ready && O.light?.radius > 0, `${id} the heart opens ${O.heart.open}`); const s = O.take(); A(s?.answer && O.heart.taken && !O.take(), 'taken once'); O.update(0.05, 20, P, 1); } else if (near) A(false, `${id} no heart grew`);
  O.update(0.05, 30, P, 0); A(!O.root.visible && OTHER.keep.every((k) => !k.at), `${id} goes`); O.update(0.05, 30, P, 1); O.dispose(); A(stage.items.size === 0 && stage.scene.children.length === 0 && casters.size === had && OTHER.keep.every((k) => !k.at), `${id} leaves ${stage.items.size} things`);
}
A(places.size === 64, `${places.size} places of 64`); A(!errs.length, errs[0]);
// other lamps, another heart; an emptied door has none; a door with no chord has the world's
{ const w = W(30030), T = globalThis.T30030, up = norm([0.3, 0.8, 0.5]), base = up.map((v) => v * (T.R + T.alt(up))), F = frame(up, 1), stage = new Stage(), P = { pos: base, up, speed: 0 }, o = { stage, terra: T, world: w, self: me, base, F, seed: 5 }, a = new OtherSide({ ...o, chord: mixOf(1, 2) }), b = new OtherSide({ ...o, chord: mixOf(5, 2) }); A(a.heart.chord.join() !== b.heart.chord.join(), 'the heart follows the lamps'); A(toLocal(F, base, a.heart.pos)[2] < 0 || a.spot.wet, 'behind the door'); const e = new OtherSide({ ...o, chord: mixOf(1, 2), taken: true }); e.update(0.05, 1, P, 1); A(e.heart.taken && !e.take() && !e.heart.ready && e.root.visible, 'an emptied door still leads somewhere'); const d = new OtherSide(o); A(d.scene === sceneOf(w.chord).scene, 'its own'); for (const x of [a, b, e, d]) x.dispose(); A(stage.items.size === 0, 'nothing left'); void dot; }
console.log(`${seen.size} kinds of place; laid out in ${took.sort((a, b) => a - b)[took.length >> 1].toFixed(0)} ms (slowest ${took[took.length - 1].toFixed(0)}); at most ${most[0]} draws, ${(most[1] / 1000).toFixed(0)}k triangles; ${(frameMs / frames).toFixed(3)} ms a frame`); console.log(bad ? `${bad} failures` : 'ok');
