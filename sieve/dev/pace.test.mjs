// The pace (src/game/pace.js) on machines of different speed: node dev/pace.test.mjs
import assert from 'node:assert/strict';
import { Pace, SPARE } from '../src/game/pace.js';
const FULL = SPARE.length;
// cost(tier, how much is left out, seconds) -> ms a picture takes; the screen shows no more than 60 a second
function run(cost, secs, { has = () => true, tier = 0, out = 0, floor = 16.7 } = {}) {
  const log = [], h = { tier, tiers: 5, has, setTier(n) { this.tier = n; }, store: (t, o) => log.push([+s.toFixed(0), t, o]) }, p = new Pace(h, out); let s = 0;
  while (s < secs) { const dt = Math.max(floor, cost(h.tier, FULL - p.k.reduce((a, b) => a + b, 0), s)) / 1000; s += dt; p.ease(dt); p.tick(dt); } return { log, h, p };
}
{ const { log, p } = run(() => 12, 600); assert.equal(log.length, 0); assert.deepEqual(p.k, [1, 1, 1, 1]); }      // fast enough: never touched
{ const { log } = run(() => 15 , 300, { floor: 20 }); assert.equal(log.length, 0); }                                // a screen of 50 Hz
{ const { log, h, p } = run((t, o) => 24.5 - o * 1.1, 600); assert.equal(h.tier, 0); assert.ok(p.out > 0 && p.out < FULL); assert.deepEqual(log[0].slice(1), [0, FULL]); assert.ok(log.every((x) => x[1] === 0) && log.length <= 7, JSON.stringify(log)); }      // a little too slow: all of it goes, the picture stays sharp, and what there is time for comes back. What had to go again is tried later and later
{ const { log, h, p } = run((t, o) => 34 - o - t * 6, 600); assert.deepEqual(log[0].slice(1), [1, FULL]); assert.ok(h.tier > 0 && log.length <= 7 && p.out === FULL, JSON.stringify(log)); }      // far too slow: the picture gets coarser in the same step
{ const { log } = run((t, o) => 24 - o - t * 3, 600, { has: (i) => i === 3 }); assert.deepEqual(log[0].slice(1), [0, FULL]); }      // what is not here goes on the way
{ const { log, h } = run((t, o) => 24 - o - t * 3, 60, { has: () => false }); assert.deepEqual(log[0].slice(1), [1, FULL]); void h; }      // nothing to leave out: no time lost over it
{ const { log, h, p } = run((t, o, s) => (s < 120 ? 34 - o - t * 6 : 9), 900); assert.equal(h.tier, 0); assert.equal(p.out, 0); assert.deepEqual(p.k, [1, 1, 1, 1]); assert.ok(log.length < 14); }      // busy for a while, then not: all comes back
{ const { log, p } = run((t, o) => (o > 0.99 ? 12 : 24), 3600); const n = log.length; assert.ok(n <= 10, JSON.stringify(log)); assert.equal(p.k[0] < 1, p.out > 0); }      // on the edge between two: not to and fro for ever
{ const { h, p } = run(() => 33.3, 300, { floor: 33.3 }); assert.equal(h.tier, 0); assert.equal(p.out, 0); assert.ok(p.held); }      // a screen or a battery that gives 30: nothing helps, so nothing is taken
console.log('pace: ok');
