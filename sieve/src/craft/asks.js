// What the old machines about the ruins want, and what they give for it. Pure, and the same for everybody.
//   askOf(site, near) -> { prop, v, n }      n pieces, each with at least v of prop. near: by the first sun, where nothing is asked that is not to be had there
//   fitsAsk(ask, item)     pick(ask, items) -> the one of those that fit which is worth least, or null
//   giftOf(site, ask) -> item   the more of it the more was asked for: a matter with two properties at their highest: nothing that grows is like it, and nothing one can refine
import { hash3, hashStr, Rng } from '../core/hash.js';
import { propsOf, PROPS } from './matter.js';
import { mix } from '../core/color.js';
import { SCRAP } from './scrap.js';

const NOT = new Set(['water', 'brew', 'note', 'answer', 'graft']), P = (o) => ({ hard: 0, light: 0, springy: 0, live: 0, clear: 0, ...o });
export const GIFTS = [['hard', 'light', 'light alloy', 'Light Metal'], ['live', 'clear', 'storm glass', 'Electric Glass'], ['hard', 'springy', 'spring steel', 'Elastic Metal'], ['springy', 'live', 'live wire', 'Electric Wire'], ['light', 'clear', 'glass wool', 'Light Glass'], ['hard', 'live', 'warm iron', 'Electric Metal']].map(([a, b, key, name]) => ({ name, key, id: hashStr(`gift ${key}`) >>> 0, props: P({ [a]: 5, [b]: 5 }), tint: mix(SCRAP[a].tint, SCRAP[b].tint, 0.5), tone: SCRAP[a].tone }));
export const isGift = (it) => GIFTS.some((g) => g.id === it.species);
export function askOf(site, near = false) { const r = new Rng(hash3(site.seed, 0x3a5c, 5), 'ask'), prop = PROPS[r.int(0, PROPS.length - 1)], much = r.next() < 0.4, v = 4 + (near ? (prop === 'light' || prop === 'springy' ? +much : prop === 'hard' ? 0 : much ? 0 : -1) : +much); return { prop, v, n: v === 5 ? (near ? r.int(6, 8) : r.int(3, 4)) : v === 4 ? r.int(6, 8) : r.int(8, 10) }; }
export const giftItem = (i, n) => { const g = GIFTS[i % GIFTS.length]; return { uid: g.id, kind: 'scrap', seed: g.id, species: g.id, chord: [0, 1, 2, 3, 4, 5, 6, 7].map((t) => (t === g.tone ? 1 : 0)), depth: 1, tone: g.tone, veil: -1, from: null, count: n, tint: g.tint, props: { ...g.props }, name: g.name }; };
export function giftOf(site, ask) { const r = new Rng(hash3(site.seed, 0x61f7, 9), 'gift'); return giftItem(r.int(0, GIFTS.length - 1), ask.v + 1); }
export const fitsAsk = (ask, it) => !!it && !NOT.has(it.kind) && !isGift(it) && propsOf(it)[ask.prop] >= ask.v;
const worth = (it) => { const p = propsOf(it); return PROPS.reduce((a, k) => a + 2 ** p[k], 0) + (it.refined || 0) * 8 + (it.kind === 'scrap' ? 40 : 0); };
export const pick = (ask, items) => items.filter((x) => fitsAsk(ask, x) && (x.count ?? 1) > 0).sort((a, b) => worth(a) - worth(b))[0] || null;
