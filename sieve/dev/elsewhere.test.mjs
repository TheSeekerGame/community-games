// node dev/elsewhere.test.mjs: what a ring shows, without a screen. Same world, same things in the
// same places; every form is sound; a case holds something real; what was recorded or dug up stays so.
import * as Num from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { Terra } from '../src/planet/terrain.js';
import { Bus } from '../src/core/bus.js';
import { Stage } from '../src/core/stage.js';
import { Self, gather } from '../src/essence/self.js';
import { nameThing } from '../src/essence/names.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { norm, dot } from '../src/core/math.js';
import { Rng } from '../src/core/hash.js';
import { Elsewhere, elsewhereOf, treasureOf, drawn, SENSE } from '../src/ruins/elsewhere.js';
import { FORMS, shapeOf, turning, flat, nameOfEcho, lineOfEcho } from '../src/ruins/shapes.js';
Num.build(); let bad = 0; const A = (c, m) => { if (!c) { bad++; if (bad < 30) console.error('FAIL', m); process.exitCode = 1; } }, W = (n) => makeWorld(n, Num.sunOf(n));

// the forms
let most = 0; for (const f of FORMS.all) for (let s = 1; s < 30; s++) {
  const seed = s * 7919, tone = s % 8, S = shapeOf(f, seed, tone), M = turning(f, seed, s * 3.7), n = S.V.length; most = Math.max(most, S.E.length); A(S.E.length > 9 && S.E.length < 900, `${f} lines ${S.E.length}`);
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { let d = 0; for (let k = 0; k < 4; k++) d += M[a * 4 + k] * M[b * 4 + k]; A(Math.abs(d - (a === b ? 1 : 0)) < 1e-5, `${f} is bent, not turned`); }
  A(S.E.every(([i, j]) => i !== j && i < n && j < n) && S.F.every((q) => q.length === 4 && q.every((i) => i < n)), `${f} points`); for (const v of S.V) { const q = flat(v, M); A(q.every((x) => Math.abs(x) < 1.8), `${f} flies apart`); } const G = drawn(S, 0.02); for (const g of [G.L, G.F]) if (g) for (const k in g.attributes) A(g.attributes[k].array.every(Number.isFinite), `${f} ${k}`); A(nameOfEcho(f, seed).length < 46 && lineOfEcho(f, seed, tone).every((l) => l.length > 9), `${f} words`);
}

// where they are, and that nobody has to walk far without one
const count = {}; let near = 0, tries = 0; for (const n of [19110, 1000, 30030, 4389, 1859, 7429, 1024, 97]) {
  const w = W(n), a = elsewhereOf(w), b = elsewhereOf(W(n)), r = new Rng(n, 'walk'); for (let i = 0; i < 40; i++) { const d = norm([r.gauss(), r.gauss(), r.gauss()]), L = a.near(d, SENSE, []).slice(), key = (l) => l.map((s) => `${s.id}${s.type}${s.form}${s.seed}`).sort().join(); A(key(L) === key(b.near(d, SENSE, [])), `${n} differs from itself`); tries++; if (L.length) near++; for (const s of L) count[s.form || s.type] = (count[s.form || s.type] || 0) + 1; }
  if (w.kind === 'silent') A(![...a.cache.values()].some((s) => s?.type === 'cache'), 'nobody buried anything on a silent world');
}
A(near / tries > 0.85, `something in reach of only ${(near / tries * 100).toFixed(0)}% of rings`); for (const f of [...FORMS.free, ...FORMS.stand, 'cache']) A(count[f] > 0, `never met: ${f}`);

// what is in a case
const me = new Self(), kinds = new Set(), places = new Set(); let slow = 0; for (let i = 0; i < 60; i++) { const t0 = performance.now(), b = treasureOf(i * 104729 + 3); slow = Math.max(slow, performance.now() - t0); A(b && Num.sunOf(b.world.n) === b.world.sun && !b.world.moonOf, 'a world one can go to'); const e = ecologyOf(b.world); A([...e.flora, ...e.minerals].some((s) => s.id === b.spec.id), 'it grows there'); const it = gather(me, b.spec, b.world, {}); it.name = nameThing(it, b.spec, b.world); A(it.from.n === b.world.n && it.name.length > 2, 'an item'); kinds.add(it.kind); places.add(b.world.n); A(treasureOf(i * 104729 + 3) === b, 'the same twice'); }
A(kinds.size >= 3 && places.size > 55, 'cases differ');

// ringing, recording, digging up, coming back
for (const n of [19110, 1024]) {
  const w = W(n), T = new Terra(w), up = norm([0.3, 0.8, 0.5]), pos = up.map((v) => v * (T.R + Math.max(T.alt(up), T.sea ?? -1e9))), bus = new Bus(), stage = new Stage(), said = {}, P = { pos, speed: 0 }; bus.on('*', (t) => { said[t] = (said[t] || 0) + 1; }); stage.eye = pos.slice();
  const X = new Elsewhere({ stage, terra: T, world: w, bus, self: me }), step = (s, x = X) => { for (let t = 0; t < s; t += 0.05) { x.update(0.05, t, P); stage.place(); } }; step(12); A(!said['echo-seen'] && X.near(pos, 400).length === 0, 'nothing shows by itself'); const t0 = performance.now(), L = X.ring(pos), took = performance.now() - t0; A(L.length > 0 || n !== 19110, 'the ring finds something'); console.log(`${w.name}: a ring shows ${L.length}, ${took.toFixed(1)} ms`); step(6);
  const lit = [...X.sites.values()].filter((o) => o.on > 0.5); A(lit.length === L.length, `${lit.length} of ${L.length} came through`); for (const { site: s } of L) { const l = Math.hypot(...s.base), g = T.alt(s.base.map((c) => c / l)); A(Math.abs(l - T.R - Math.max(g, s.wet ? T.sea : -1e9)) < 0.05, `${s.id} stands on something`); A(dot(norm(s.base), s.F.y) > 0.9999, `${s.id} stands upright`); }
  const e = L.find((x) => x.site.type === 'echo')?.site, c = L.find((x) => x.site.type === 'cache')?.site; if (e) { X.record(e); step(1); A(X.near(e.pos, 3).indexOf(e) < 0, 'recorded once'); }
  let got = 0; if (c) { X.open(c, () => { got++; return false; }); step(4); A(got === 1 && !c.done && c.rise === 0, 'no room for it: it goes back down'); X.ring(pos); step(6); A(c.on > 0.5, 'and can be rung for again'); X.open(c, () => { got++; return true; }); step(4); A(got === 2 && c.done && c.box, 'then it opens, and stays'); }
  step(45); A([...X.sites.values()].every((o) => o === e || o.on < 0.05), 'the rest goes back where it was'); if (e) A(e.on > 0.4 && e.ghost, 'what was recorded stays in sight');
  const Y = new Elsewhere({ stage, terra: T, world: w, bus, self: me, kept: [...X.kept], opened: [...X.opened] }); step(8, Y); Y.ring(pos); step(6, Y); if (e) A(Y.sites.get(e.id).kept && Y.sites.get(e.id).on > 0.4, 'remembered'); if (c) A(Y.sites.get(c.id).done && Y.near(c.pos, 3).indexOf(c) < 0, 'opened for good');
  const q = Y.found.length; void q; X.dispose(); Y.dispose(); A(stage.items.size === 0, `${stage.items.size} things left behind`);
}
// somebody still sitting there
{ const w = W(19110), T = new Terra(w), up = norm([0.1, 0.9, 0.2]), pos = up.map((v) => v * (T.R + T.alt(up))), stage = new Stage(), X = new Elsewhere({ stage, terra: T, world: w, self: me }), seats = Array.from({ length: 30 }, (_, i) => ({ seat: true, what: 'bench', pos: pos.map((c, k) => c + (k === 0 ? i * 3 : 0)), up, facing: [1, 0, 0], place: { id: `R${i}` } })); for (let i = 0; i < 12; i++) X.update(0.5, i, { pos, speed: 0 }, () => seats); const n = [...X.sites.values()].filter((o) => o.form === 'sitter').length; A(n > 10 && n < 29, `${n} of 30 seats taken`); X.dispose(); }
console.log(`${FORMS.all.length} forms, up to ${most} lines; a ring reaches something ${(near / tries * 100).toFixed(0)}% of the time; slowest case ${slow.toFixed(0)} ms`); console.log(bad ? `${bad} failures` : 'ok');
