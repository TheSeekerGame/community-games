// node dev/asks.test.mjs: what the old machines want can be had, what they give is like nothing else, and one of them does not ask twice
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { propsOf, kindOf, PROPS } from '../src/craft/matter.js';
import { askOf, giftOf, fitsAsk, pick, GIFTS, isGift } from '../src/craft/asks.js';
import { refine } from '../src/craft/refine.js';
import { SCRAP, scrapItem } from '../src/craft/scrap.js';
import { remaindersOf } from '../src/ruins/remainders.js';
import { START } from '../src/game/home-sun.js';
N.build(); const B = makeSystem(START).bodies.map((b) => b.world), S = B.flatMap((w) => { const e = ecologyOf(w); return [...e.flora, ...e.minerals].filter((s) => s.veil < 0).map((s) => ({ kind: kindOf(s), species: s.id, seed: s.seed, name: s.role, props: propsOf(s), count: 20 })); });
const seen = new Set(); let n = 0; for (const w of B) for (const u of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0]]) for (const s of remaindersOf(w).near(u, 6000, []).filter((x) => x.machine)) {
  n++; const a = askOf(s, true), g = giftOf(s, a); seen.add(`${a.prop}${a.v}`); assert.deepEqual(a, askOf(s, true)); assert(a.n >= 3 && a.n <= 10 && a.v >= 3 && a.v <= 5); assert(S.some((x) => fitsAsk(a, x)) || S.some((x) => S.some((y) => fitsAsk(a, refine(x, y)))), `${a.prop} ${a.v} can be had by the first sun`); assert(g.count >= 4 && g.count <= 6 && PROPS.filter((p) => g.props[p] === 5).length === 2); assert(!fitsAsk(a, g), 'a gift is not taken back');
} assert(n > 30, `${n} machines`); assert(seen.size >= 6);
for (const x of S) assert(!(PROPS.filter((p) => x.props[p] === 5).length > 1), 'nothing that grows has two'); assert.equal(new Set([...GIFTS.map((g) => g.id), ...Object.keys(SCRAP).map((p) => scrapItem(p).species)]).size, GIFTS.length + 5); assert(isGift({ species: GIFTS[0].id }) && !isGift(scrapItem('hard')));
{ const a = { prop: 'hard', v: 3 }, Z = { light: 0, springy: 0, live: 0, clear: 0 }, stone = { kind: 'stone', props: { ...Z, hard: 3 }, count: 9 }, metal = { kind: 'metal', props: { ...Z, hard: 4 }, count: 9 }; assert.equal(pick(a, [scrapItem('hard'), metal, stone]), stone, 'the plainest first'); assert.equal(pick(a, [{ ...stone, count: 0 }]), null); assert.equal(pick({ prop: 'clear', v: 3 }, [stone]), null); }
console.log('ok', n, 'machines', [...seen].sort().join(' '));
