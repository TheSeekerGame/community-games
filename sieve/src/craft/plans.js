// What can be made. Nobody has a list of it: the analyser works it out from what one has found (bench.js), and shows
// the shape of a thing with empty places in it. A place says only what kind of matter it wants.
//
//   PLANS[id] = { id, name, slots: [{ id, needs: { prop: least }, not?: [kinds], n }], idea, does(parts) -> stats }
//     idea: what puts it into one's head. 'start' | { prop, least }: such a material was held | { scan: role }: such a creature was
//     scanned | { made: id }: that was made. The first plan is there from the beginning
//     group: 'vehicles' | 'ship', or a tool. What each is for, in words: uses.js
//   GEAR0: what one sets out with
import { gradeOf } from './finds.js';

const P = (parts, id) => parts.find((x) => x.slot === id)?.props || {};
// what a weapon hurts with, in parts: what its edge is made of counts for most, the rest a little (fight/hides.js against)
export function mixOf(parts) { const o = { hard: 0, light: 0, springy: 0, live: 0, clear: 0 }; let s = 0; for (const x of parts || []) { const k = x.slot === 'edge' ? 1 : 0.14; for (const p in o) { const v = (x.props?.[p] || 0) ** 2 * k; o[p] += v; s += v; } } if (s > 0) for (const p in o) o[p] /= s; else o.hard = 1; return o; }
const good = (p) => { const m = mixOf(p), K = Object.keys(m); return K.indexOf(K.reduce((a, k) => (m[k] > m[a] ? k : a))); }, top = (q) => Math.max(q.hard || 0, q.light || 0, q.springy || 0, q.live || 0, q.clear || 0), rich = (p) => 1 + 0.075 * Math.max(0, gradeOf(p.find((x) => x.slot === 'edge')) - 4), force = (p, a) => a * rich(p) * (0.55 + 0.17 * top(P(p, 'edge')) + 0.11 * (P(p, 'core').live || 0) + 0.08 * (P(p, 'frame').hard || 0));
// the edge of a weapon takes anything: what it is made of is what it hurts with
const EDGE = (n) => ({ id: 'edge', any: true, needs: { hard: 0 }, n });
// what a place of a plan is called where its own name is not a word everybody knows
const PART = { grip: 'handle', shaft: 'pole', coil: 'wire', sole: 'bottom', strap: 'belt', spar: 'frame', shell: 'outside', nozzle: 'pipe', vane: 'fin', palm: 'inside', thread: 'string', drum: 'tank', lining: 'inside', weave: 'cloth' };
export const partName = (id) => PART[id] || id;
export const PLANS = {
  cutter: {
    name: 'cutter', idea: 'start', slots: [{ id: 'head', needs: { hard: 3 }, n: 4 }, { id: 'grip', needs: { springy: 2 }, n: 3 }],
    does(p) { const h = P(p, 'head'), g = P(p, 'grip'); return { band: Math.min(4, h.hard - 1), speed: 1 + 0.12 * (g.light || 0) + 0.08 * (h.live || 0), gain: 1 + 0.1 * (h.clear || 0) }; },      // hard 3, 4, 5: bands 2, 3, 4
  },
  // two small machines one carries and lays down beside a rock (game/pocket.js)
  pocket: {
    name: 'small collector', idea: { prop: 'hard', least: 4 }, slots: [{ id: 'body', needs: { hard: 3 }, n: 4 }, { id: 'spring', needs: { springy: 2 }, n: 3 }],
    does(p) { return { quick: 1 + 0.12 * (P(p, 'body').live || 0) + 0.06 * ((P(p, 'spring').springy || 2) - 2) }; },
  },
  rod: {
    name: 'fishing rod', idea: { prop: 'springy', least: 3 }, slots: [{ id: 'shaft', needs: { springy: 3 }, not: ['fish', 'kelp', 'fungus', 'flower'], n: 3 }, { id: 'line', needs: { light: 3 }, not: ['wood', 'crystal', 'fish'], n: 4 }],
    does(p) { const s = P(p, 'shaft'), l = P(p, 'line'); return { ease: 0.06 * (s.springy - 3) + 0.03 * l.springy, far: 1 + 0.12 * l.light, lure: 0.08 * l.live }; },
  },
  lamp: {
    name: 'lamp', idea: { prop: 'live', least: 2 }, slots: [{ id: 'core', needs: { live: 2 }, n: 2 }, { id: 'glass', needs: { clear: 1 }, n: 2 }],
    does(p) { return { light: 1 + 0.35 * P(p, 'core').live + 0.12 * P(p, 'glass').clear }; },
  },
  scanner: {
    name: 'scanner', idea: { prop: 'clear', least: 3 }, slots: [{ id: 'lens', needs: { clear: 4 }, n: 3 }, { id: 'coil', needs: { live: 3 }, n: 3 }],
    does(p) { return { level: 2, far: 60 + 14 * P(p, 'lens').clear, quick: 1 + 0.12 * P(p, 'coil').live }; },
  },
  boots: {
    name: 'boots', idea: { scan: 'critter' }, slots: [{ id: 'sole', needs: { springy: 4 }, n: 3 }, { id: 'strap', needs: { light: 3 }, n: 3 }],
    does(p) { return { leap: 1.25 + 0.14 * (P(p, 'sole').springy - 3), pace: 1 + 0.03 * P(p, 'strap').light }; },
  },
  wing: {
    name: 'wing', idea: { scan: 'flyer' }, slots: [{ id: 'spar', needs: { springy: 4 }, not: ['fish', 'flower', 'fungus', 'kelp'], n: 5 }, { id: 'skin', needs: { light: 4 }, n: 8 }],
    does(p) { return { glide: 1 + 0.15 * (P(p, 'skin').light - 4) + 0.08 * (P(p, 'spar').springy - 3) }; },
  },
  bike: {
    name: 'hoverbike', group: 'vehicles', idea: { prop: 'hard', least: 4 }, slots: [{ id: 'frame', needs: { hard: 4 }, n: 5 }, { id: 'engine', needs: { live: 2 }, not: ['fish', 'flower', 'fungus', 'kelp', 'fibre'], n: 3 }, { id: 'seat', needs: { springy: 3 }, not: ['fish', 'fungus', 'kelp'], n: 3 }],
    does(p) { return { speed: 17 + 2.4 * P(p, 'engine').live + 0.8 * P(p, 'frame').light, leap: 2 + 0.7 * (P(p, 'seat').springy - 3) + 0.2 * P(p, 'frame').springy }; },      // meters a second, meters
  },
  scooter: {
    name: 'sea scooter', group: 'vehicles', idea: { made: 'rod' }, slots: [{ id: 'shell', needs: { hard: 3 }, n: 4 }, { id: 'motor', needs: { live: 2 }, n: 3 }],
    does(p) { return { swim: 1.7 + 0.25 * P(p, 'motor').live + 0.05 * P(p, 'shell').live }; },
  },
  drive: {
    name: 'engine', group: 'ship', idea: { made: 'bike' }, slots: [{ id: 'ring', needs: { hard: 4 }, n: 12 }, { id: 'core', needs: { live: 4 }, n: 6 }],
    does(p) { return { speed: 1 + 0.35 * P(p, 'core').live + 0.1 * P(p, 'core').clear }; },
  },
  jets: {
    name: 'side engines', group: 'ship', idea: { made: 'drive' }, slots: [{ id: 'nozzle', needs: { hard: 4 }, n: 10 }, { id: 'vane', needs: { light: 3 }, not: ['fish', 'flower', 'fungus', 'kelp'], n: 8 }],
    does(p) { return { jet: 1 + 0.1 * P(p, 'nozzle').hard + 0.08 * P(p, 'vane').light }; },
  },
  glove: {
    name: 'glove', idea: { made: 'rod' }, slots: [{ id: 'palm', needs: { springy: 4 }, n: 4 }, { id: 'thread', needs: { light: 4 }, n: 6 }],
    does(p) { return { pick: 2 + 0.6 * P(p, 'palm').springy + 0.3 * P(p, 'thread').light }; },      // meters
  },
  radar: {
    name: 'ship scanner', group: 'ship', idea: { made: 'drive' }, slots: [{ id: 'dish', needs: { light: 4 }, n: 8 }, { id: 'lens', needs: { clear: 4 }, n: 5 }],
    does(p) { return { range: 2000 + 900 * P(p, 'lens').clear + 400 * P(p, 'dish').light }; },      // meters
  },
  cooker: {
    name: 'kitchen', group: 'ship', idea: { made: 'bike' }, slots: [{ id: 'plate', needs: { hard: 4 }, n: 6 }, { id: 'coil', needs: { live: 4 }, n: 4 }],
    does(p) { return { long: 1 + 0.15 * P(p, 'coil').live, rich: 1 + 0.08 * P(p, 'plate').hard }; },
  },
  refinery: {
    name: 'refinery', group: 'ship', idea: { made: 'drive' }, slots: [{ id: 'drum', needs: { hard: 4 }, n: 10 }, { id: 'filter', needs: { clear: 4 }, n: 6 }],
    does(p) { return { makes: Math.max(3, P(p, 'drum').hard - 1) }; },      // hard 4: three pieces; hard 5: four
  },
  builder: {
    name: 'builder', idea: { made: 'bike' }, slots: [{ id: 'frame', needs: { hard: 4 }, n: 4 }, { id: 'core', needs: { live: 2 }, not: ['fish', 'flower', 'fungus', 'kelp', 'fibre'], n: 2 }],
    does(p) { return { reach: 7 + P(p, 'core').live + 0.4 * P(p, 'frame').light }; },      // meters
  },
  // three ways to fight. blade: quick, all round. lance: far and narrow. maul: slow, throws and stuns
  blade: {
    name: 'sword', group: 'weapons', idea: { made: 'cutter' }, slots: [EDGE(6), { id: 'core', needs: { live: 2 }, not: ['fish', 'flower', 'fungus', 'kelp', 'fibre'], n: 4 }, { id: 'frame', needs: { hard: 3 }, n: 5 }],
    does(p) { return { edge: force(p, 1), good: good(p), rate: 1 + 0.05 * (P(p, 'frame').light || 0) + 0.04 * (P(p, 'core').light || 0), reach: 1.05 + 0.03 * (P(p, 'core').live || 0), weight: 1 + 0.05 * (P(p, 'frame').hard || 0) }; },
  },
  lance: {
    name: 'spear', group: 'weapons', idea: { made: 'blade' }, slots: [EDGE(5), { id: 'core', needs: { live: 3 }, n: 5 }, { id: 'frame', needs: { springy: 3 }, not: ['fish', 'flower', 'fungus', 'kelp'], n: 8 }],
    does(p) { return { edge: force(p, 1.32), good: good(p), rate: 0.86 + 0.05 * (P(p, 'frame').light || 0), reach: 1.5 + 0.05 * (P(p, 'frame').springy || 0), weight: 0.8 + 0.05 * (P(p, 'frame').hard || 0) }; },
  },
  maul: {
    name: 'hammer', group: 'weapons', idea: { made: 'blade' }, slots: [EDGE(12), { id: 'core', needs: { live: 3 }, n: 6 }, { id: 'frame', needs: { hard: 4 }, n: 8 }],
    does(p) { return { edge: force(p, 1.9), good: good(p), rate: 0.6 + 0.04 * (P(p, 'frame').light || 0) + 0.02 * (P(p, 'core').live || 0), reach: 1.12, weight: 1.9 + 0.12 * (P(p, 'frame').hard || 0) }; },
  },
  plating: {
    name: 'armor', group: 'weapons', idea: { made: 'blade' }, slots: [{ id: 'shell', needs: { hard: 4 }, n: 8 }, { id: 'lining', needs: { springy: 3 }, n: 6 }, { id: 'weave', needs: { light: 3 }, n: 6 }],
    does(p) { return { guard: 0.06 + 0.05 * ((P(p, 'shell').hard || 0) - 2), life: 100 + 8 * (P(p, 'lining').springy || 0) + 4 * (P(p, 'weave').live || 0), nimble: 1 + 0.06 * (P(p, 'weave').light || 0) }; },
  },
};
for (const k in PLANS) PLANS[k].id = k;
// what one sets out with: an old cutter that takes soft wood and loose stone, a scanner that tells names, a dim lamp
export const GEAR0 = { cutter: { id: 'cutter', parts: [], stats: { band: 1, speed: 0.85, gain: 1 } }, scanner: { id: 'scanner', parts: [], stats: { level: 1, far: 45, quick: 1 } }, lamp: { id: 'lamp', parts: [], stats: { light: 1 } } };
