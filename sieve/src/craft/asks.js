// What the old machines about the ruins ask for, and what they give for it: rich ore, the more the more was asked. Pure, and the same for everybody.
//   askOf(site) -> { h, n }      n of one heap (craft/heaps.js)      giftOf(ask) gift(n) -> item
//   WANT[property] -> the heap      what a request of an older save has become      GIFTS isGift(item)      what they gave then: it counts as rich ore
import { hash3, hashStr, Rng } from '../core/hash.js';
import { findItem } from './finds.js';

export const WANT = { hard: 'metal', light: 'plant', springy: 'wood', live: 'enemy', clear: 'crystal' };
export const GIFTS = [['light alloy', 'Light Metal'], ['storm glass', 'Electric Glass'], ['spring steel', 'Elastic Metal'], ['live wire', 'Electric Wire'], ['glass wool', 'Light Glass'], ['warm iron', 'Electric Metal']].map(([key, name]) => ({ key, name, id: hashStr(`gift ${key}`) >>> 0 }));
export const isGift = (it) => GIFTS.some((g) => g.id === it.species);
export function askOf(site) { const r = new Rng(hash3(site.seed, 0x3a5c, 5), 'ask'), h = r.pick(Object.values(WANT)); return { h, n: h === 'enemy' ? r.int(4, 6) : r.int(6, 10) }; }
export const gift = (n) => findItem('deep iron', n), giftOf = (a) => gift(Math.min(6, 2 + (a.n >> 1)));
