// node dev/cut.test.mjs: the lines on what one cuts, how a cut is judged, and what a careful or a careless hand gets for it
import assert from 'node:assert/strict';
import { linesOf, countOf, wayOf, Cut, GRADES, gradeOf, worth, SURE, TALL } from '../src/craft/cut.js';
const KINDS = [['loose stone', { role: 'stone', loose: true, band: 1, tall: 0.5, R: 0.3 }, 1], ['soft tree', { role: 'tree', band: 1, tall: 9, R: 0.2 }, 1], ['hard tree', { role: 'tree', band: 2, tall: 12, R: 0.4 }, 2], ['ore', { role: 'stone', band: 2, tall: 1.4, R: 0.9 }, 2], ['crystal', { role: 'crystal', band: 3, tall: 2, R: 0.5 }, 3], ['giant', { role: 'giant', band: 4, tall: 60, R: 3 }, 4], ['star opal', { role: 'crystal', band: 10, tall: 2, R: 0.6 }, 3]];
const D = 1.2, O = { tol: 0.055 * D, ahead: 0.16 * D, most: 0.75 * D }, need = (o) => (o.loose ? 0.9 : 1.5) + 0.7 * Math.min(4, o.band) + 0.25 * Math.max(0, o.band - 4) + (o.role === 'giant' ? 6 : Math.min(2, o.tall * 0.05));
// hand(cut, t) -> where it aims
function play(o, seed, hand) { const c = new Cut(linesOf(o, seed)), rate = 1 / need(o); let t = 0; while (!c.done && t < 90) { const [x, y] = hand(c, t); c.step(1 / 60, x, y, { rate, ...O }); t += 1 / 60; } assert(c.done, 'it always gets through'); return { t, more: worth(c.grades), grades: c.grades }; }
const sure = (c) => c.at(Math.min(c.line.len, c.s + 0.1)), away = () => [5, 5], still = () => [0, 0], shaky = (c, t) => { const [x, y] = sure(c); return [x + Math.sin(t * 5) * 0.05, y + Math.cos(t * 4.1) * 0.05]; };
for (const [name, o, n] of KINDS) {
  assert.equal(countOf(o), n, name); const T = { sure: 0, shaky: 0, still: 0, away: 0 }, M = { ...T };
  for (let s = 1; s <= 40; s++) {
    const L = linesOf(o, s * 7919); assert.deepEqual(L, linesOf(o, s * 7919), 'the same thing has the same lines'); assert.equal(L.lines.length, n); for (const l of L.lines) { assert(l.len > 0.15, `${name}: long enough to follow`); for (const [x, y] of l.pts) assert(Math.abs(x) <= L.W * 1.35 && Math.abs(y) <= L.H * 1.001, `${name}: on the thing`); }
    for (const [k, h] of Object.entries({ sure, shaky, still, away })) { const r = play(o, s * 7919, h); T[k] += r.t / 40; M[k] += r.more / 40; }
  }
  assert(M.sure > 1.45, `${name}: a sure hand cuts perfectly`); assert(Math.abs(M.away - 0.95) < 1e-9); assert(M.shaky < M.sure && M.shaky > 1, `${name}: a fair hand is in between`); assert(T.sure < need(o) * 1.1, `${name}: and is quicker for it`); assert(T.away < need(o) / 0.6 + 0.95 * n + 0.1, `${name}: a careless one is not kept long`);
  console.log(name.padEnd(12), Object.keys(T).map((k) => `${k} ${T[k].toFixed(1)} s x${M[k].toFixed(2)}`).join('   '));
}
{ // resting, and once more
  const o = KINDS[3][1], c = new Cut(linesOf(o, 5)), P = { rate: 1 / need(o), ...O }, go = (h, until) => { for (let i = 0; i < 6000 && !until(); i++) c.step(1 / 60, ...h(c), P); }; assert(!c.again(), 'nothing to do again yet');
  go(away, () => c.i === 1); assert.deepEqual(c.grades, [0]); const k = c.k; assert(k > 0.3 && k < 0.7); assert(c.again(), 'just begun: back to the one before'); assert.equal(c.i, 0); assert.deepEqual(c.grades, []); go(sure, () => c.i === 1); assert.deepEqual(c.grades, [2]);
  go(sure, () => c.s > c.line.len / 2); { const s = c.s; c.rest(); for (let i = 0; i < 30; i++) c.step(1 / 60, 9, 9, P); assert.equal(c.s, s, 'taken up again, it waits for the aim'); go(sure, () => c.s > s); assert(c.fine > 0.8); } assert(c.again()); assert.equal(c.i, 1); assert.equal(c.s, 0); assert.deepEqual(c.grades, [2], 'what was done stays'); go(sure, () => c.done); assert.equal(worth(c.grades), GRADES[2].more); assert(!c.again());
}
{ // which things are worth coming close to
  const way = (role, o, tall, band, tool, first) => wayOf({ role, ...o }, tall, band, tool, first), ore = { ore: true }, rare = { find: true };
  for (let tool = 2; tool < 13; tool++) { assert.equal(way('stone', { loose: true }, 0.6, 1, tool), '', 'loose stone is one press'); assert.equal(way('stone', {}, 4.8, 3, tool), '', 'and so is plain rock'); assert.equal(way('tree', {}, TALL - 1, 1, tool), '', 'and an ordinary tree'); assert.equal(way('crystal', {}, 0.6, 2, tool), '', 'and a small crystal'); }
  assert.equal(way('stone', ore, 1.4, 2, 2), 'near'); assert.equal(way('crystal', {}, 1.5, 2, 2), 'near'); assert.equal(way('tree', {}, TALL + 2, 1, 2), 'near'); assert.equal(way('tree', {}, TALL + 2, 1, 1, true), '', 'not with the cutter one sets out with'); assert.equal(way('stone', ore, 1.4, 2, 1), '', 'nor what is too hard');
  assert.equal(way('stone', ore, 1.4, 2, 4), 'near'); assert.equal(way('stone', ore, 1.4, 2, 5), 'sure', 'outgrown'); for (const tool of [4, 8, 12]) { assert.equal(way('giant', {}, 50, 4, tool), 'near', 'a giant always'); assert.equal(way('stone', { ...ore, ...rare }, 2.4, 4, tool), 'near', 'and what is rare'); }
  assert(SURE(0) >= GRADES[1].more && SURE(1) === GRADES[2].more, 'nothing is lost by a better cutter'); const o = { role: 'stone', band: 2 }; assert.deepEqual([0, 1, 2, 3].map((over) => countOf({ ...o, over })), [2, 2, 1, 1]); assert.deepEqual([0, 2, 8].map((over) => countOf({ role: 'giant', band: 4, over })), [4, 3, 2]);
}
assert.equal(gradeOf(1), 2); assert.equal(gradeOf(0.6), 1); assert.equal(gradeOf(0), 0); console.log('ok');
