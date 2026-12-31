// How the life of one world hangs together, for worlds that are new since the great variety (universe/world.js isNew): one form that its plants and its animals share (life/figure.js),
// what kinds of life there are at all (cast), the pattern things grow in (sow), and who has to do with whom (web). ecology.js asks here last, takes away what does not
// belong and adds what does; ids and names of what stays are as they were.
//   orderOf(w) -> null | { rare (wonder.js), cast, bare (nothing near, one strong thing far), dial, form, form2, sow, side, web }      side: the trees keep to the tops (1) or the hollows (-1) of the pattern the ground has, the bushes to the other
import { Rng } from '../core/hash.js';
import { place, chain } from '../core/numbers.js';
import { PLANS, DIVS, LINES, BODIES, ENDS, CORES } from '../life/figure.js';
import { isNew } from '../universe/world.js';
import { dialsOf } from './cast.js';
import { BEATS } from '../universe/idea.js';
import { makeOf } from '../life/shells.js';
import { wonderOf, lineOf } from './wonder.js';

const turn = (L, i) => L[((i % L.length) + L.length) % L.length];
// What goes with what. A form is drawn from axes that cross; these say which pairs look like nothing or like something from home, and are drawn again
const BAD = [
  (F) => F.spread > 1.2 && (F.end === 'again' || (F.line === 'knee' && F.sym !== 1 && F.div !== 'crown')),      // (far out and branching again: a heap of sticks)
  // (thin arms that break or stand every way and end in more thin ones: sticks and scraps; a body made of a surface has no arms to look at)
  (F) => ['thread', 'beads', 'cones'].includes(F.body) && ['knee', 'straight'].includes(F.line) && ['none', 'tassel', 'spines', 'fork', 'again'].includes(F.end) && F.sym !== 1, (F) => ['coil', 'pair', 'loop', 'bow'].includes(F.plan) && ['tassel', 'spines', 'again'].includes(F.end) && F.body !== 'vane', (F) => F.spread > 1.2 && F.fat < 1.7 && !['vane', 'oar', 'club'].includes(F.body),
  (F) => F.end === 'orb' && F.body === 'thread' && F.line === 'straight', (F) => F.body === 'vane' && F.end !== 'none' && F.end !== 'ring', (F) => F.body === 'oar' && F.end !== 'none', (F) => F.body === 'tusk' && !['none', 'orb', 'fork'].includes(F.end), (F) => F.body === 'club' && ['ring', 'cup', 'disc'].includes(F.end), (F) => F.body === 'thread' && F.end === 'none' && !F.web,
  (F) => F.line === 'volute' && F.body !== 'strap' && F.body !== 'tusk' && F.body !== 'thread' && F.body !== 'beads', (F) => F.line === 'volute' && !['none', 'orb'].includes(F.end), (F) => F.plan === 'mast' && F.div === 'crown' && F.line === 'fall' && (F.body === 'vane' || F.body === 'strap'),      // (a palm)
  (F) => F.plan === 'mast' && F.div === 'crown' && F.sym === 1, (F) => F.end === 'again' && (F.body === 'cones' || F.body === 'strap'), (F) => F.sym === 1 && F.div === 'whorl', (F) => F.sym === 2 && F.end === 'orb' && F.plan === 'mast', (F) => F.plan === 'mast' && F.div === 'crown' && F.sym === 5 && F.body === 'vane',      // (a flower on a stem)
  (F) => F.plan === 'stack' && (F.core === 'orb' || F.core === 'spindle'), (F) => ['bow', 'coil', 'loop'].includes(F.plan) && F.div === 'crown',      // (all of it bare but the tip)
  (F) => F.plan === 'cage' && (F.line === 'fall' || F.div === 'crown') , (F) => F.web === 'film' && (F.body === 'vane' || F.body === 'oar' || F.line === 'volute' || F.div === 'side' || F.div === 'spiral' || F.sym === 1), (F) => F.plan === 'tuft' && (F.line === 'under' || F.sym === 1),
];
export function formOf(r, at = r.int(0, 9999), like = null, lean = null) {
  for (let k = 0; k < 40; k++) {
    const F = { plan: k < 12 ? turn(PLANS, at) : r.pick(PLANS), sym: r.pick([1, 2, 3, 3, 4, 5, 6, 0, 0]), div: k < 3 ? turn(DIVS, Math.floor(at / 3) + at) : r.pick(DIVS), line: r.pick(Object.keys(LINES)), body: r.pick(Object.keys(BODIES)), end: r.pick(ENDS), web: r.chance(0.3) ? r.pick(['film', 'film', 'strings']) : null,
      fat: r.pick([0.9, 1.2, 1.2, 1.7, 2.4]), long: r.pick([0.85, 1.15, 1.6]), spread: r.pick([0.8, 1, 1, 1.7, 2.6]), el: r.range(-0.1, 1.05), tip: r.pick([1, 1.4, 2.1]), core: r.pick(k < 40 && (k < 12 ? turn(PLANS, at) : '') === 'stack' ? ['lens', 'urn', 'drum', 'pear'] : Object.keys(CORES)), env: r.int(0, 3), rows: r.pick([2, 3, 4, 6]), waves: r.int(3, 6), lean: r.chance(0.3) ? r.range(0.12, 0.34) : 0, twist: r.pick([0, 0, 0.35, 1.05]), light: r.pick(['end', 'end', 'arm', 'core', 'none']), wood: r.chance(0.22), seed: r.u32(), ...(k < 25 ? lean : null) };
    if (like && F.plan === like.plan) continue; if (!BAD.some((f) => f(F))) return F;
  } return { plan: 'cage', sym: 5, div: 'spiral', line: 'rise', body: 'tusk', end: 'none', web: null, fat: 1, long: 1, el: 0.4, tip: 1, core: 'orb', env: 1, rows: 3, waves: 4, lean: 0, twist: 0, light: 'arm', wood: true, seed: r.u32() };
}

// What lives here at all. How common, and what it asks of the world
const CASTS = { mixed: 1.5, one: 1, giants: 1, small: 0.9, afloat: 0.9, alone: 0.7, two: 0.9, walkers: 0.8, ages: 0.8, oasis: 0.8, herds: 0.7, sea: 0.9, heights: 0.8 };
// what a premise of the world (universe/idea.js) leans to, where there is one: the pattern of its ground, the shape of its bodies
const FIELD = { lines: 'rows', fan: 'rays', spiral: 'spiral', ponds: 'hollows', iso: 'steps', maze: 'stripes', quasi: 'grid', lattice: 'grid', cells: 'heaps', levels: 'steps' };
const FAMILY = {
  blade: [{ body: 'vane' }, { plan: 'slab' }, { body: 'strap', line: 'rise' }, { body: 'oar' }], orb: [{ end: 'orb' }, { plan: 'float', core: 'orb' }, { body: 'club' }, { plan: 'stand', core: 'orb' }, { plan: 'cage', core: 'orb' }], plate: [{ plan: 'slab' }, { end: 'disc' }, { plan: 'stack', core: 'lens' }, { plan: 'stand', core: 'lens' }, { plan: 'float', core: 'lens' }],
  spire: [{ body: 'tusk' }, { plan: 'mast', body: 'tusk' }, { plan: 'cage', core: 'spindle' }, { end: 'spines' }], coil: [{ line: 'volute' }, { plan: 'coil' }, { plan: 'bow', line: 'crook' }], lace: [{ web: 'film' }, { plan: 'pair', web: 'strings' }, { plan: 'loop' }, { body: 'thread', end: 'again' }],
  shard: [{ body: 'cones' }, { line: 'knee', body: 'tusk' }, { plan: 'slab', line: 'straight' }, { plan: 'stack', core: 'urn', body: 'tusk' }], column: [{ body: 'beads' }, { plan: 'stack', core: 'drum' }, { plan: 'stand' }, { plan: 'pair' }],
};
// what a premise makes likelier among the plans of life (cast.js)
const LIKES = (I) => ({ ...(I.lack === 'growth' ? { alone: 3, herds: 3, oasis: 2.5, small: 2, one: 0.3, sea: 0.2, mixed: 0.2 } : {}), ...(I.much === 'height' ? { giants: 2, ages: 2, heights: 2.5 } : {}), ...(I.lack === 'height' ? { small: 1.6, sea: 2, herds: 1.6, heights: 0 } : {}), ...(I.much === 'wind' ? { afloat: 0.4, small: 1.6 } : I.lack === 'wind' ? { afloat: 2.4 } : {}), ...(I.scale > 0.75 ? { giants: 1.8, alone: 1.8 } : I.scale < 0.2 ? { small: 1.8 } : {}), ...(I.much === 'mist' ? { heights: 2, giants: 1.6 } : {}), ...(I.agent === 'growth' ? { one: 1.8, sea: 1.6, walkers: 1.6 } : I.agent === 'impact' || I.agent === 'sink' ? { oasis: 1.8 } : I.agent === 'engine' ? { ages: 1.4, two: 1.4 } : {}) });
// How things stand on the land (planet/sowing.js): how common
const SOWS = { none: 1, rows: 1, grid: 0.8, rings: 1.2, spiral: 0.9, rays: 0.7, stripes: 1.2, steps: 0.9, heaps: 1, hollows: 0.9, apart: 0.8 };
const pick = (r, T) => { const k = Object.keys(T); return k[r.weighted(k.map((n) => T[n]))]; };
const r2f = (I) => I?.family || null;
export function orderOf(w) {
  if (w.kind !== 'land' || w.life < 0.13 || (w.gen && !w.order) || !isNew(w.n, w.moonOf, w.seed, w.sun, w.gen)) return null; const r = new Rng(w.seed, 'order'), [x, y] = place(w.sun), slot = Math.max(1, chain(w.sun).indexOf(w.n)), at = 3 * x + 5 * y + 4 * slot;
  const I = w.idea, like = I ? LIKES(I) : {}, cast = pick(r, Object.fromEntries(Object.entries(CASTS).map(([k, v]) => [k, v * (like[k] ?? 1)]))), l0 = r.chance(0.85) && FAMILY[I?.family], lean = l0 ? { ...r.pick(l0) } : null; if (lean && !lean.line && !r.chance(0.4)) { if (I.bend < 0.15) lean.line = r.pick(['straight', 'knee', 'rise']); else if (I.bend > 0.7) lean.line = r.pick(['wave', 'crook', 'rise', 'fall']); } const form = formOf(r, at, null, lean), form2 = formOf(r, at + 4, form), qm = new Rng(w.seed, 'made'), rare = wonderOf(w), s = new Rng(w.seed, 'sowing'), kind = (s.chance(0.6) && FIELD[w.idea?.field]) || pick(s, SOWS), a = s.next() * 6.2832, h = s.range(-0.9, 0.9), l = Math.sqrt(1 - h * h);
  const sow = kind === 'none' ? null : { kind, axis: I ? I.dir : [Math.cos(a) * l, h, Math.sin(a) * l], gap: s.pick([0.7, 0.85, 1, 1.25, 1.9]), cell: s.range(170, 330) * (I ? 0.7 + 0.7 * I.scale : 1), arms: s.int(1, 6), id: s.u32() % 9973, beat: I && s.chance(0.7) ? BEATS[I.beat] : null };
  if (qm.chance(0.62)) form.make = makeOf(form.seed, r2f(I)); if (qm.chance(0.5)) form2.make = makeOf(form2.seed, qm.chance(0.5) ? r2f(I) : null);      // built of a surface and not of arms (life/shells.js); its arms are still there in the grass, in legs, in what grows on it
  if (rare?.kinds.includes('ridge')) { const prof = lineOf(I); Object.assign(form, { plan: 'slab', prof, make: null, web: null, lean: 0, twist: form.twist > 0.5 ? 0.35 : form.twist, body: form.body === 'vane' ? 'tusk' : form.body }); }
  const bare = new Rng(w.seed, 'bare').chance({ alone: 0.8, herds: 0.6, oasis: 0.6, small: 0.35, sea: 0.1 }[cast] ?? 0.06);
  return { rare, cast, bare, dial: dialsOf(w, cast), form, form2, sow, side: I?.own && I.lay && s.chance(0.6) ? s.sign() : 0, web: webOf(new Rng(w.seed, 'web'), cast) };
}
// Who does what to whom.  hears: what the trees and bushes of the form do when something comes near (shut: fold up; open: stand folded till then; bow: lean away; none), night: they open with the dark
// gather: herds come to stand about one of the plants in the dusk     follow: the small ones go wherever a herd goes      rooted: some of what stands there like a plant is an animal
function webOf(r, cast) { const hears = r.pick(['shut', 'open', 'bow', 'none', 'none']); return { hears, night: hears !== 'open' && r.chance(0.35), gather: r.chance(0.7), follow: r.chance(0.5), rooted: cast === 'walkers' || r.chance(0.14) }; }
