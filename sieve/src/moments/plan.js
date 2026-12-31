// Moments: what comes over a world, or happens on it, once in a while. Never a list of finished ones: every one is put together from axes that cross, and this file
// draws them, says which go together, when they come and which way they take. Pure: the same world and the same second give the same thing.
//   momentsOf(world) -> [moment], at most three; none where somebody has been before (world.js isNew).  Where everyone begins: one great thing, once. Plain numbers and words, so a worker can build the body (body.js)
//   dueAt(moment, k) -> seconds on this world until its k-th coming (k = 0, 1, ..), or Infinity      fits(moment, clock, weather): the hour and the weather it waits for
//   wayOf(moment, high) -> { D, H, T }: half the way (m), height over the ground at its lowest, how long it takes (s)      poseAt(moment, way, u, out): where on it at u -1..1
//   traits(moment): the few words that make it a different one, for counting
// A moment is a `pass` (one body or a company of it goes by) or a `field` (many small bodies at places on the ground, on the sea or in the sky, one after another).
import { Rng, hash2 } from '../core/hash.js';
import { clamp, lerp, smooth, TAU } from '../core/math.js';
import { mix, shift, luma, hex, toLab } from '../core/color.js';
import { tintsOf } from '../essence/tints.js';
import { isNew, FIRST_SEED } from '../universe/world.js';

export const PLANS = ['fork', 'knot', 'horn', 'ring', 'sheet', 'arc', 'coil', 'star', 'stack', 'net', 'isle', 'cage', 'beam'], CUTS = ['round', 'blade', 'diamond', 'tri', 'box', 'cross', 'cee', 'fold'];
export const TAPERS = ['leaf', 'drop', 'spindle', 'even', 'waist'], BEATS = { even: [1], pairs: [1, 0.45], three: [1, 0.35, 0.65], grow: [0.25, 0.4, 0.55, 0.7, 0.85, 1], broken: [0.7, 0.25, 1, 0.45, 0.9, 0.2, 0.6, 0.35], rare: [1, 0.3, 0.34, 0.28, 0.75, 0.3] };
export const LIMBS = ['none', 'sail', 'vane', 'thread', 'spine', 'plate', 'hoop'], CARGO = ['none', 'beads', 'curtain', 'weight', 'rubble', 'lamp'], SKINS = ['dark', 'pale', 'two', 'seam', 'gloss', 'light', 'full'];
export const COMPANY = ['one', 'pair', 'file', 'wedge', 'shoal', 'round'], COURSES = ['over', 'dip', 'stay', 'wide', 'up', 'down', 'land', 'sea'], COMES = ['far', 'join', 'unroll'];
export const RELS = ['through', 'round', 'meet', 'under', 'after'], REPLIES = ['glow', 'turn', 'halt', 'low', 'dark'];
export const PLACES = ['ring', 'line', 'spiral', 'hills', 'low', 'grid', 'loose', 'sky', 'flow', 'level', 'pattern'], ACTS = ['rise', 'lift', 'fall', 'wave', 'stand', 'gather'];
export const beatOf = (b, k) => { const B = BEATS[b] || BEATS.even; return B[((k % B.length) + B.length) % B.length]; };

// which shapes go with the family of a world (world.idea.family where there is one)
const FAMILY = {
  blade: { plan: { arc: 3, star: 2, beam: 2, fork: 2, sheet: 1 }, cut: { blade: 4, diamond: 1, fold: 1 }, limb: { sail: 3, vane: 2, none: 1 } }, orb: { plan: { ring: 3, isle: 2, cage: 2, horn: 2, stack: 1 }, cut: { round: 5, cee: 1 }, limb: { thread: 2, hoop: 2, none: 2 } },
  plate: { plan: { stack: 3, sheet: 3, beam: 2, horn: 1, isle: 1 }, cut: { box: 3, fold: 3 }, limb: { plate: 3, none: 2, sail: 1 } }, spire: { plan: { star: 3, fork: 3, beam: 2, isle: 1, ring: 1 }, cut: { tri: 3, diamond: 2, cross: 1 }, limb: { spine: 3, thread: 1, none: 1 } },
  coil: { plan: { coil: 4, knot: 3, horn: 2, ring: 1, arc: 1 }, cut: { round: 2, cee: 3, tri: 1 }, limb: { hoop: 2, vane: 2, thread: 1, none: 2 } }, lace: { plan: { net: 4, cage: 3, fork: 2, knot: 1, sheet: 1 }, cut: { round: 1, diamond: 2, blade: 1 }, limb: { thread: 4, hoop: 1, none: 1 } },
  shard: { plan: { stack: 3, star: 2, fork: 2, isle: 2, arc: 1 }, cut: { diamond: 4, tri: 3 }, limb: { spine: 2, plate: 2, none: 2 } }, column: { plan: { beam: 3, stack: 3, cage: 1, ring: 2, knot: 1 }, cut: { box: 3, cross: 3, round: 1 }, limb: { none: 2, plate: 2, spine: 1, hoop: 1 } },
};
const FAMILIES = Object.keys(FAMILY), draw = (r, t, all = null) => { const k = all || Object.keys(t); return k[r.weighted(k.map((x) => t[x] ?? 0.22))]; };      // all: what is not the family's own comes too, now and then
const vivid = (c, k = 1) => { const m = Math.max(...c, 1e-4), q = c.map((v) => v / m), l = luma(q); return q.map((v) => Math.max(0, l + (v - l) * 1.35) * k); };

const level = (c, l, v) => { const o = toLab(c), h = Math.hypot(o[1], o[2]) || 1e-3; return shift(c, { l: l - o[0], c: Math.min(6, v / h) }); }, apart = (a, b) => { const x = toLab(a), y = toLab(b); return Math.hypot(x[1] - y[1], x[2] - y[2]); };
// how bright the sky is that it is seen against: dark things go before a bright one, pale ones before a dark one
const airOf = (w) => mix(w.pal.sky, w.pal.fog, 0.6), against = (world, w) => { const l = toLab(airOf(world))[0]; if (world.kind === 'dark') return [w[0] * 0.2, w[1] * 1.2, w[2] * 0.5, w[3] * 2.4, w[4] * 0.3, w[5] * 3.5, 0.6]; return l > 0.52 ? [w[0] * 1.8, w[1] * 0.25, w[2] * 1.1, w[3] * 1.2, w[4], w[5] * 0.7, 2] : l < 0.36 || !world.air.density ? [w[0] * 0.35, w[1] * 2, w[2] * 1.1, w[3] * 1.4, w[4] * 0.7, w[5] * 1.8, 1.8] : [...w, 2.2]; };
// The colours: what the animals of the world wear and what its ground is made of, as far from the colour of its air as it goes, and one light. The air takes most of a colour away, so they are full ones
const MATTER = { sand: '#C9A273', ash: '#4A4650', clay: '#A4553A', chalk: '#E6E0D2', basalt: '#2B2E36', ice: '#BFE0EA', glass: '#5FA79B', salt: '#E9DCDD', metal: '#7D7466', resin: '#B8661F' };
function coloursOf(world, r, skin) {
  const p = world.pal, T = tintsOf(world), V = T.livery, air = airOf(world), sky = toLab(air)[0], I = world.idea, own = I ? mix(hex(MATTER[I.material] || '#777777'), p.rock, 0.35) : p.rock, L = [V.tone, V.tone, V.mark, own, own, p.accent2, p.f1, V.inside], base = L[r.weighted(L.map((c) => 0.02 + apart(c, air)))], other = L[r.weighted(L.map((c) => 0.02 + apart(c, base)))], hue = r.pick([T.glow, T.glow, p.accent, V.inside]);
  const dark = level(base, r.range(0.17, 0.27), r.range(0.03, 0.075)), pale = level(base, r.range(0.82, 0.9), r.range(0.02, 0.05)), full = level(base, sky > 0.5 ? r.range(0.34, 0.46) : r.range(0.62, 0.74), r.range(0.09, 0.16)), far = level(other, sky > 0.5 ? r.range(0.3, 0.5) : r.range(0.55, 0.8), r.range(0.08, 0.15));
  const top = { dark, pale, two: dark, seam: dark, gloss: level(base, 0.3, 0.06), light: mix(pale, hue, 0.5), full }[skin], low = { dark: shift(dark, { l: 0.05 }), pale: level(base, 0.62, 0.07), two: sky > 0.5 ? far : pale, seam: level(other, 0.22, 0.06), gloss: dark, light: hue, full: shift(full, { l: -0.12, h: 0.25 }) }[skin];
  return { top, low, limb: r.chance(0.5) ? far : mix(top, far, r.range(0.2, 0.7)), glow: vivid(hue), mark: skin === 'full' ? dark : r.chance(0.5) ? far : other };
}

const SIZE = { pass: [[70, 190], [130, 360], [420, 1100], [1300, 2700]] };
function passOf(m, r, world, fam) {
  const F = FAMILY[fam], t = m.tier; m.plan = draw(r, F.plan, PLANS); m.cut = draw(r, F.cut, CUTS); m.limb = draw(r, F.limb, LIMBS); m.at = r.pick({ sail: ['side', 'side', 'round', 'rear'], vane: ['side', 'low', 'round'], thread: ['low', 'low', 'rear', 'round'], spine: ['round', 'high', 'side', 'low'], plate: ['high', 'side', 'low'], hoop: ['round'], none: [''] }[m.limb]);
  if (m.limb === 'hoop' && ['isle', 'net', 'sheet', 'star'].includes(m.plan)) m.limb = 'thread', m.at = 'low'; if (m.plan === 'isle' && m.limb !== 'none') { if (['sail', 'vane'].includes(m.limb)) m.limb = 'thread'; m.at = m.limb === 'thread' || m.limb === 'spine' ? 'low' : 'high'; } if (m.plan === 'net') { m.limb = m.limb === 'none' ? 'none' : 'thread'; m.at = 'low'; }      /* what looked silly on a sheet of a hundred */
  // Nothing that could be a fish: along a straight body limbs stand in whorls, three and more round it, never a pair at its sides, and it is as thick at its ends as elsewhere
  const straight = ['stack', 'horn', 'coil'].includes(m.plan); if (straight && ['sail', 'vane', 'plate', 'spine'].includes(m.limb)) m.at = 'whorl'; if (['knot', 'fork'].includes(m.plan) && ['sail', 'vane', 'plate'].includes(m.limb)) { m.limb = r.pick(['none', 'thread', 'spine']); m.at = m.limb === 'thread' ? 'low' : 'round'; } if (['knot', 'horn'].includes(m.plan) && m.limb === 'hoop') m.limb = 'none';
  m.taper = r.pick(straight || m.plan === 'sheet' ? ['even', 'waist', 'even', 'drop'] : TAPERS); if (m.plan === 'sheet' && m.taper === 'drop') m.taper = 'waist'; m.cargo = r.chance(t ? 0.55 : 0.3) ? r.pick(CARGO.slice(1)) : 'none'; m.skin = SKINS[r.weighted(against(world, [2, 1.5, 1.5, 1.6, 0.9, 0.6]))];
  const S = SIZE.pass[t]; m.size = lerp(S[0], S[1], r.next() ** 1.5); m.thick = r.range(0.7, 1.35); m.parts = r.int(5, 13); m.arms = r.pick([3, 5, 5, 6, 7, 9]); m.turns = r.range(2, 5); m.tilt = r.pick([0, 0, 1, 0.45]); m.arch = r.range(-0.1, 0.16); m.long = r.range(0.7, 1.4);
  // whole, in separate parts that hold together without touching, or a cloud of small ones that is only a shape from afar
  m.matter = ['whole', 'parts', 'grains'][r.weighted([1.5, ['fork', 'knot', 'horn', 'ring', 'arc', 'stack', 'coil', 'beam', 'star'].includes(m.plan) ? 1 : 0, t < 3 ? 0.55 : 0.2])]; if (m.plan === 'stack') m.matter = m.matter === 'grains' ? 'grains' : 'parts'; if (m.plan === 'net' && m.matter === 'grains') m.matter = 'whole'; m.grain = r.int(0, 2);
  m.company = t > 1 || m.matter === 'grains' ? (t === 2 && m.matter !== 'grains' && r.chance(0.25) ? 'pair' : 'one') : COMPANY[r.weighted([2, 1, 1.4, 1, 1.6, 0.7])]; m.n = { one: 1, pair: 2, file: r.int(4, 11), wedge: r.int(2, 5) * 2 + 1, shoal: r.int(9, 34), round: r.int(5, 12) }[m.company]; if (m.n > 3) m.size *= m.n > 12 ? 0.3 : 0.48;
  // how it moves: two of the ways at once, each with a strength. Slow, and the slower the larger
  const w = { swim: 0, snake: 0, row: 0, fold: 0, roll: 0, spin: 0, breath: 0 }, can = { swim: 1.6, snake: 1.2, row: m.limb === 'none' || m.limb === 'hoop' ? 0 : 2.4, fold: ['sail', 'plate', 'spine'].includes(m.limb) || m.plan === 'star' ? 1 : 0, roll: ['coil', 'fork', 'knot', 'horn', 'cage', 'star', 'stack'].includes(m.plan) && (m.limb === 'none' || m.at === 'round') ? 0.9 : 0, spin: ['ring', 'star', 'isle', 'arc', 'knot'].includes(m.plan) ? 1.6 : 0.1, breath: m.matter === 'parts' ? 1.6 : 0.5 }, stiff = ['isle', 'beam', 'cage', 'knot'].includes(m.plan);
  if (stiff) can.swim = can.snake = 0.15; const K = Object.keys(can); for (let i = 0; i < 2; i++) { const k = K[r.weighted(K.map((q) => (w[q] ? 0 : can[q])))]; w[k] = r.range(0.55, 1) * (i ? 0.5 : 1); } if (m.plan === 'sheet' && !w.swim) w.swim = 0.7; if (w.roll && w.spin) w.spin = 0; m.move = w; m.wave = r.range(0.7, 1.9); m.beat0 = r.range(0.75, 1.25);
  m.course = COURSES[r.weighted([3, t < 3 ? 1.3 : 0.2, 1.2, t < 3 ? 1.1 : 0.4, t < 3 ? 0.7 : 0.3, 0.8])]; if (m.n > 3 && ['up', 'down', 'stay'].includes(m.course)) m.course = 'over'; m.come = m.matter === 'whole' ? (r.chance(0.72) || ['knot', 'ring', 'isle'].includes(m.plan) ? 'far' : 'unroll') : r.chance(0.5) ? 'join' : 'far'; if (m.course === 'up' || m.course === 'down') m.come = 'far'; if (m.limb === 'none' && m.cargo === 'none' && m.plan === 'isle') m.cargo = 'rubble';
  m.mark = { kind: r.int(0, 4), k: r.pick([0, 0.35, 0.7, 0.9]), scale: r.pick([0.6, 1, 1.8]) };      // the pattern on it, in a colour of its own
  m.lights = r.chance(0.7);      // small lights on it, by which one sees at night how large it is
  m.side = r.range(-0.22, 0.22); m.back = r.chance(0.35);      // back: it comes from behind, and its shadow before it
  m.seed = r.u32();
}
// a field: what stands there, how high (m, by tier), how many, and what each of the doings can be done with
const GROWS = { needle: [[14, 44], [28, 90], [70, 190], [170, 420]], hoop: [[9, 30], [20, 64], [50, 150], [130, 330]], beam: [[70, 180], [120, 300], [260, 640], [500, 1300]], sheet: [[8, 26], [16, 54], [40, 120], [110, 260]], plate: [[3, 9], [6, 16], [12, 30], [26, 60]], rock: [[2, 7], [4, 13], [9, 30], [22, 64]], seed: [[4, 9], [6, 14], [8, 20], [16, 40]], orb: [[2, 7], [4, 13], [9, 30], [22, 64]] };
const MANY = { needle: [60, 190], hoop: [14, 48], beam: [22, 80], sheet: [44, 150], plate: [220, 520], rock: [120, 360], seed: [180, 460], orb: [70, 240] };
const DOES = { rise: { needle: 3, hoop: 2, sheet: 2, orb: 1 }, lift: { rock: 3, orb: 1.5, plate: 1.5, seed: 2 }, fall: { seed: 3, orb: 1.4, plate: 1, needle: 0.7 }, wave: { plate: 3, needle: 2, hoop: 1, sheet: 1.4 }, stand: { beam: 3, needle: 1, hoop: 1 }, gather: { rock: 2.4, plate: 1.6, orb: 1.4, needle: 0.8 } };
function fieldOf(m, r, world, fam) {
  const F = FAMILY[fam], t = m.tier, soft = fam === 'orb' || fam === 'coil', wet = world.land.sea !== null; m.act = r.pick(ACTS); m.plan = draw(r, DOES[m.act]); m.place = r.pick(m.act === 'gather' || m.act === 'lift' ? ['ring', 'loose', 'hills', 'low', 'spiral', 'level', 'pattern', 'pattern'] : m.act === 'fall' ? ['ring', 'line', 'loose', 'spiral'] : m.plan === 'plate' ? ['grid', 'spiral', 'ring', 'loose'] : ['ring', 'line', 'spiral', 'hills', 'flow', 'flow', 'level', 'level', 'pattern', 'pattern', 'grid']);
  if (m.act === 'stand' && r.chance(0.3)) { m.place = 'sky'; m.plan = r.pick(['orb', 'hoop', 'plate']); } void soft; void wet; const S = GROWS[m.plan][t], N = MANY[m.plan]; m.size = lerp(S[0], S[1], r.next() ** 1.3) * (m.place === 'sky' ? 1.6 : 1); m.n = Math.round(lerp(N[0], N[1], r.next())); m.cut = draw(r, F.cut, CUTS); m.taper = r.pick(TAPERS); m.skin = m.plan === 'beam' ? 'light' : m.place === 'sky' ? r.pick(['light', 'seam']) : m.plan === 'seed' ? r.pick(['light', 'seam', 'pale']) : SKINS[r.weighted(against(world, [1.6, 1.2, 1.1, 2.2, 0.8, 0.8]))];
  m.head = r.pick(m.plan === 'needle' ? ['none', 'none', 'twin', 'crown', 'bead'] : m.plan === 'seed' ? ['hoop', 'rod', 'wing'] : ['none']); m.thick = r.range(0.6, 1.4); m.parts = r.int(2, 6); m.arms = r.int(3, 6); m.reach = Math.max(lerp(150, 420, r.next()) * [1, 1.3, 2, 3.2][t], m.size * Math.min(5, 1.4 + m.n * 0.05)); if (m.place !== 'sky' && m.plan !== 'beam') m.reach = Math.min(m.reach, MANY[m.plan][0] > 100 ? 60 + m.size * 26 : 70 + m.size * 9); m.turns = r.range(1.5, 4); m.lines = r.int(1, m.n > 100 ? 5 : 2);
  m.from = ['flow', 'level'].includes(m.place) ? r.pick(['along', 'along', 'along', 'side']) : r.pick(['in', 'out', 'side', 'side', 'loose']); if (m.place === 'flow' || m.place === 'level') { m.lines = r.int(2, 6); m.reach = Math.max(m.reach, 240); } m.lean = r.range(0, 0.5); m.move = { swim: 0, snake: 0, row: 0, fold: m.plan === 'plate' ? 1 : 0, roll: 0, spin: ['hoop', 'orb', 'seed', 'plate'].includes(m.plan) && m.act !== 'wave' && r.chance(0.5) ? r.range(0.3, 1) : 0, breath: 0 }; m.wave = 1; m.beat0 = r.range(0.7, 1.3); m.mark = { kind: r.int(0, 4), k: r.pick([0, 0, 0.5, 0.8]), scale: 0.4 }; m.keep = r.chance(0.35) ? r.range(0.03, 0.09) : 0; m.seed = r.u32(); m.matter = r.chance(0.35) ? 'parts' : 'whole'; m.course = m.act; m.company = m.place; m.limb = m.head; m.at = ''; m.cargo = 'none'; m.tall = lerp(0.6, 1.3, r.next());
}

// What it has to do with whoever is there, and with others of its kind. The rare ones (tier 2, 3) are never one body going by: two or three on one way, and what they do to each other and to the light is the story
function more(m, r, world) {
  const t = m.tier, pass = m.kind === 'pass', big = t > 1; m.reply = pass ? r.pick(REPLIES) : 'glow'; m.with = []; m.light = null; m.into = null; if (m.minds === 'flee' && r.chance(0.35)) m.minds = pass ? 'follow' : 'gather'; m.pull = pass && r.chance(0.5) ? r.pick(['to', 'from']) : ''; if (!pass) return;
  // it comes down and stands on the land for a while, on legs; often with a floor under it, and a way up
  if (t < 3 && m.n === 1 && m.matter !== 'grains' && !['net', 'horn', 'coil', 'sheet'].includes(m.plan) && r.chance(t === 2 ? 0.3 : 0.42)) { m.course = 'land'; m.come = 'far'; m.cargo = 'none'; if (m.limb === 'thread' || m.limb === 'spine' || m.at === 'low' || m.at === 'round') { m.limb = 'none'; m.at = ''; } m.move.spin = m.move.roll = 0; if (m.plan === 'ring' || m.plan === 'star' || m.plan === 'knot') m.tilt = r.pick([0, 0, 1]); m.legs = r.int(3, 6); m.floor = r.chance(0.6); m.ways = r.int(1, 3); if (t === 0) m.size = Math.min(m.size, 120); }
  else if (world.land.sea !== null && t < 3 && m.n < 4 && r.chance(0.22)) { m.course = 'sea'; m.come = 'far'; }
  // one shape that comes apart and becomes another
  if (m.matter === 'grains' && r.chance([0.35, 0.6, 0.85, 1][t])) m.into = { plan: r.pick(PLANS.filter((p) => p !== m.plan && p !== 'net')), at: r.range(-0.2, 0.05) };
  if (!big && !(t === 1 && r.chance(0.22))) return; if (m.course === 'land' && !big) return;
  const rel = r.pick(m.course === 'land' ? ['round', 'round', 'after'] : RELS); if (['up', 'down', 'stay', 'wide', 'sea'].includes(m.course)) m.course = 'over'; if (m.n > 1) { m.n = 1; m.company = 'one'; }
  if (rel === 'through') { if (m.matter === 'grains' && !m.into) m.matter = 'whole'; m.plan = r.pick(['ring', 'ring', 'knot', 'horn']); m.into = null; if (m.matter === 'grains') m.matter = 'parts'; m.limb = m.limb === 'spine' ? 'spine' : 'none'; m.at = 'round'; m.cargo = 'none'; m.tilt = 1; m.upright = true; m.move.spin *= 0.4; m.move.roll = 0; }
  const n = 1 + (t === 3 ? 1 : 0); for (let i = 0; i < n; i++) m.with.push({ rel: i ? r.pick(['round', 'after', 'under']) : rel, seed: r.u32(), k: r.range(0.24, 0.42), side: r.sign(), pace: r.range(0.7, 1.3) });
  // it takes the light: goes before the sun, or colours all of the land by its own
  m.light = m.skin === 'light' || m.skin === 'seam' || r.chance(0.3) ? { kind: 'tint', k: r.range(0.4, 0.75) } : { kind: 'dim', k: r.range(0.5, 0.85) };
}
// one of those that go with it, as a moment of its own
export function otherOf(m, i, world) {
  const w = m.with[i], o = momentOf(w.seed, world, { tier: 0, fam: m.fam, beat: m.beat }), r = new Rng(w.seed, 'other'), S = m.size, many = w.rel === 'after' || (w.rel === 'through' && r.chance(0.6)); o.with = []; o.light = null; o.into = null; o.legs = 0; o.course = 'over'; o.come = 'far'; o.tier = m.tier; o.sweep = false; o.gust = 0; o.lights = true; if (o.matter === 'grains') o.matter = 'whole'; if (o.cargo === 'curtain' || w.rel === 'through') o.cargo = 'none';
  o.company = many ? 'file' : 'one'; o.n = many ? r.int(4, 8) : 1; o.size = w.rel === 'meet' ? S * r.range(0.8, 1.1) : many ? S * w.k * 0.55 : S * w.k; if (w.rel === 'through' && ['arc', 'beam', 'ring', 'star', 'net'].includes(o.plan)) { o.plan = r.pick(['fork', 'stack', 'coil', 'isle']); if (o.limb === 'hoop') o.limb = 'none'; }
  o.colours = { ...m.colours, top: m.colours.limb, low: m.colours.mark, limb: m.colours.top }; o.id = w.seed; return o;
}
// the one that goes by between a ship and the world under it: vast, and without a sound
export function spaceOf(world) {
  if (!isNew(world.n, world.moonOf, world.seed, world.sun, world.gen)) return null; const r = new Rng(world.seed, 'above'); if (!r.chance(world.idea?.tier > 1 ? 1 : 0.55)) return null; const m = momentOf(hash2(world.seed, 0x5ace), world, { tier: r.chance(0.12) ? 3 : 2, fam: world.idea?.family || null, beat: world.idea?.beat || 'even' });
  Object.assign(m, { size: lerp(1800, 7000, r.next() ** 1.6), course: 'over', come: m.matter === 'whole' ? 'far' : 'join', light: null, gust: 0, pull: '', minds: '', drops: false, mute: true, sweep: false, space: true, first: r.range(6, 30), when: 'any', every: Infinity, legs: 0, back: false, i: 0 }); if (m.cargo === 'curtain') m.cargo = 'none'; m.beat0 *= 0.45; m.lights = true; return m;
}

const memo = new WeakMap();
export function momentsOf(world, force = false) {
  let L = memo.get(world); if (L && !force) return L; L = []; if (!force) memo.set(world, L); if (!force && world.seed === FIRST_SEED) { const m = momentOf(24, world, { tier: 2 }); L.push(Object.assign(m, { course: 'over', first: 150, every: Infinity, drops: false, legs: 0 })); return L; }      // where everyone begins nothing is new but this one great thing, once
  if (!force && !isNew(world.n, world.moonOf, world.seed, world.sun, world.gen)) return L; if (world.kind === 'one') return L;
  const r = new Rng(world.seed, 'moments'), I = world.idea, moon = world.kind === 'moon', fam = I?.family && FAMILY[I.family] ? I.family : r.pick(FAMILIES), beat = I?.beat && BEATS[I.beat] ? I.beat : r.pick(Object.keys(BEATS)), top = I ? I.tier : [0, 1, 2, 3][r.weighted([0.64, 0.25, 0.1, 0.01])], n = moon || world.kind === 'silent' ? (r.chance(moon ? 0.85 : 0.8) ? 1 + (moon && r.chance(0.3) ? 1 : 0) : 0) : 1 + r.weighted([0.5, 0.38, 0.12]), field = r.chance(0.36);
  for (let i = 0; i < n; i++) L.push(momentOf(hash2(world.seed, 0x3a0 + i), world, { i, tier: i ? Math.min(top, r.weighted([0.8, 0.2])) : top, field: i % 2 ? !field : field, fam, beat })); return L;
}
// any one of them, by its number: what a test or the dev page asks for
export function momentOf(seed, world, { i = 0, tier = 0, field = false, fam = null, beat = 'even' } = {}) {
  const r = new Rng(seed, 'moment'), m = { id: seed >>> 0, i, tier, kind: field ? 'field' : 'pass', fam: fam || r.pick(FAMILIES), beat }; (field ? fieldOf : passOf)(m, r, world, m.fam); m.colours = coloursOf(world, r, m.skin);
  // when: the first of a world at any hour, soon; the others wait for theirs
  const falls = world.air.falls !== 'none'; m.when = i === 0 ? 'any' : r.pick(['any', 'night', 'dusk', 'dawn', 'day', ...(falls ? ['falls'] : []), 'clear', 'windy']); m.first = i === 0 ? r.range(70, 250) : i === 1 ? r.range(520, 1100) : r.range(1200, 2300); m.every = tier > 1 ? Infinity : r.range(1300, 3200); if (tier === 2 && r.chance(0.5)) m.every = r.range(3600, 6000);
  // what it does to the world below
  const big = m.kind === 'pass' && m.size * Math.sqrt(m.n) > 60; m.gust = m.kind === 'pass' && !world.air.density ? 0 : big ? r.range(0.25, 0.8) : 0; m.sweep = m.kind === 'pass' && (m.cargo === 'lamp' || m.skin === 'light' || (m.skin === 'seam' && r.chance(0.4))); m.minds = r.pick(['', 'stop', 'flee', 'flee']); m.drops = r.chance([0.22, 0.4, 0.7, 1][tier]); more(m, new Rng(seed, 'more'), world); m.voice = { kind: r.pick(['hum', 'call', 'glass', 'breath']), low: r.range(0, 1), n: r.int(1, 3) }; if (!world.air.density) { m.gust = 0; m.pull = ''; m.mute = true; m.beat0 *= 0.6; } return m;
}
export const dueAt = (m, k) => (k === 0 ? m.first : m.first + m.every * k);
export function fits(m, clock, w) { switch (m.when) { case 'night': return clock.night > 0.75; case 'day': return clock.hour === 'day'; case 'dusk': return clock.hour === 'dusk'; case 'dawn': return clock.hour === 'dawn'; case 'falls': return w.rain > 0.2; case 'clear': return w.cloud < 0.45 && w.rain < 0.1; case 'windy': return w.wind > 0.35; default: return true; } }

// how far it is seen decides how long its way is. high: how far the hills under it stand over the ground one is on
export function wayOf(m, world, high = 0) {
  const see = world.air.density ? world.air.see : 9000, S = m.size, wide = spreadOf(m); if (m.kind === 'field') return { D: m.reach, H: m.place === 'sky' ? 130 + m.reach * 0.35 : 0, T: { rise: 70, lift: 80, fall: 70, wave: 60, stand: 56, gather: 90 }[m.act] * (1 + 0.15 * m.tier) * (['flow', 'level'].includes(m.place) ? 1.25 : 1) * (world.air.density ? 1 : 1.5), wide: m.reach };
  if (m.space) return { D: S * 4.5, H: 0, T: 150, wide }; const story = m.with?.length ? 1 : 0, D = clamp(see * 0.8 + wide, 1100, 4600) * (1 + 0.35 * story), H = (14 + 0.46 * S ** 0.98 * (1 + 0.12 * Math.sqrt(m.n - 1)) * (m.plan === 'beam' ? 0.8 : 1)) * clamp(see / 2600, 0.6, 1) + Math.max(0, high) * 0.9, T = clamp(58 + 2.6 * Math.sqrt(wide), 66, 170) * (m.course === 'stay' ? 1.25 : m.course === 'land' ? 2.1 : 1) * (1 + story * [0.3, 0.3, 0.6, 1][m.tier]) * (world.air.density ? 1 : 1.35); return { D, H, T, wide };
}
export const spreadOf = (m) => (m.n <= 1 ? m.size : m.size * { pair: 2, file: 1.5 * m.n, wedge: 1.1 * m.n, shoal: 2.4 * Math.sqrt(m.n), round: 0.8 * m.n }[m.company]);
const ease = (x) => { const u = clamp(x, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
// out: along the way, to its side, over the ground (m); yaw against the way, pitch, bank (rad); come 0..1 how far it is all there; seen 0..1
export function poseAt(m, W, u, o) {
  const { D, H } = W, x = clamp(u, -1, 1), c = 0.24 * x + 0.76 * x * x * x, S = m.size; o.along = c * D; o.side = m.side * Math.min(S, 420) + 0; o.high = H * (1 + 0.1 * x * x); o.yaw = 0; o.pitch = 0; o.bank = 0.05 * Math.sin(x * 4 + m.beat0 * 9); o.come = 1; o.rest = 0; o.feet = 0; o.turned = m.into ? smooth(m.into.at - 0.2, m.into.at + 0.2, x) : 0; o.seen = smooth(-1, -0.94, x) * smooth(1, 0.94, x); if (m.space) { o.high = 0; o.side = 0; }
  if (m.course === 'dip') { const k = x * x; o.high = H * (0.62 + 1.9 * smooth(0, 0.8, k)); o.pitch = -0.32 * Math.sin(clamp(x * 1.5, -1, 1) * Math.PI) * -1; }
  else if (m.course === 'stay') { const y = Math.sign(x) * ease((Math.abs(x) - 0.38) / 0.62); o.along = (y * 0.98 + 0.02 * x) * D; o.high = H * (1 + 0.5 * y * y); o.yaw = 0.5 * (x + 0.2 * Math.sin(x * 5)) * (1 - Math.abs(y)); }
  else if (m.course === 'wide') { const R = Math.max(H * 1.6, W.wide * 0.9, 170), a = x * 2.3; o.along = R * Math.sin(a) + Math.sign(x) * D * 0.8 * ease((Math.abs(x) - 0.45) / 0.55); o.side = (m.side < 0 ? -1 : 1) * R * Math.cos(a * 0.8); o.high = H * (0.8 + 0.25 * x * x); o.yaw = (m.side < 0 ? 1 : -1) * a * 0.75 * (1 - 0.6 * ease((Math.abs(x) - 0.4) / 0.6)); o.bank += (m.side < 0 ? 1 : -1) * -0.22 * (1 - x * x); }
  else if (m.course === 'land') {      // down, onto its legs, and there it stands; then straight up, and away
    const s = W.spot, a = ease((x + 1) / 0.56), b = ease((x - 0.6) / 0.4), c2 = ease((x + 0.9) / 0.5); o.rest = smooth(-0.5, -0.4, x) * smooth(0.52, 0.46, x); o.feet = smooth(-0.62, -0.46, x) * smooth(0.9, 0.8, x); o.along = lerp(s.along - D, s.along, a) + D * b; o.side = s.side; o.high = s.high + H * 1.5 * (1 - c2) + 52 * ease((x - 0.46) / 0.2) + H * 1.6 * b; o.yaw = s.yaw * a; o.bank = 0; }
  else if (m.course === 'sea') { const s = W.spot, y = (x + 1) / 2; o.along = s.along + 60 * x; o.side = s.side; o.high = lerp(-S * 0.7, H * 0.75 + S * 0.3, ease((y - 0.04) / 0.42)) + Math.max(1400, H * 3) * ease((y - 0.66) / 0.34); o.yaw = 0.5 * x; o.seen = smooth(-1, -0.98, x) * smooth(1, 0.93, x); }
  else if (m.course === 'up' || m.course === 'down') { const y = m.course === 'up' ? (x + 1) / 2 : 1 - Math.abs(x) ** 1.4, top = Math.max(1500, H * 3.2), stand = Math.max(H * 0.9, S * 0.55); o.along = (S * 1.5 + 90) * (1 + 0.12 * x); o.side = m.side * S; o.high = m.course === 'up' ? lerp(-S * 0.75, Math.max(S * 0.9, H), ease(y / 0.5)) + top * ease((y - 0.62) / 0.38) : lerp(top, stand, ease(y)); o.yaw = x * 0.6; if (m.course === 'up') o.seen = smooth(-1, -0.98, x) * smooth(1, 0.93, x); }
  if (m.come === 'join') o.come = ease((x + 0.93) / 0.62) * (1 - ease((x - 0.42) / 0.55)); else if (m.come === 'unroll') o.come = smooth(-0.96, -0.4, x) * smooth(1, 0.7, x); return o;
}
// where another one is, along the way of the first: a, the pose of the first; o is filled
export function withAt(w, i, m, mo, W, u, a, o, clock) {
  const S = m.size, x = clamp(u, -1, 1), sg = w.side; Object.assign(o, { along: a.along, side: a.side, high: a.high, yaw: a.yaw, pitch: 0, bank: 0, come: 1, rest: 0, feet: 0, turned: 0, seen: a.seen }); const long = mo.n > 1 ? mo.size * 1.5 * mo.n : mo.size;
  if (w.rel === 'through') { const v = 1.2 * (x + 0.02); o.along += -(v + 1.6 * v * v * v) * (S * 2.4 + long); o.yaw += Math.PI; }
  else if (w.rel === 'round') { const g = clock * 0.055 * w.pace * sg * (260 / S) ** 0.3 + i * 2, R = S * (0.68 + 0.1 * i) + mo.size * 0.6; o.along += Math.sin(g) * R; o.side += Math.cos(g) * R; o.high += S * 0.16 * Math.sin(g * 1.7) + S * 0.1; o.yaw += g + Math.PI / 2 * sg; if (a.rest > 0) o.high += S * 0.1; }
  else if (w.rel === 'meet') { o.along = -a.along * 1.05; o.side += sg * (S * 0.5 + mo.size * 0.55) * (0.5 + 0.5 * smooth(0.6, 0, Math.abs(x)) + 0.5); o.high = a.high * (1.12 + 0.2 * smooth(0, 0.6, x)); o.yaw = Math.PI - a.yaw; }
  else if (w.rel === 'under') { o.along += S * 0.1 * sg; o.side += S * 0.12 * Math.sin(clock * 0.05); o.high = Math.max(a.high * 0.42, mo.size * 0.6 + 12); o.yaw += 0.3 * Math.sin(clock * 0.04); }
  else { o.along -= (S * 0.55 + long * 0.55); o.side += S * 0.1 * Math.sin(clock * 0.06 + i); o.high *= 0.94; } return o;
}
export const traits = (m) => (m.with?.length ? `${m.with.map((w) => w.rel).join('+')} ` : '') + (m.into ? `into ${m.into.plan} ` : '') + (m.legs ? `stands${m.floor ? ' with a floor' : ''} ` : '') + [m.kind, m.plan, m.limb + m.at, m.matter, m.company, m.kind === 'field' ? m.act : Object.entries(m.move).sort((a, b) => b[1] - a[1])[0][0], m.cargo, ['round', 'cee'].includes(m.cut) ? 'soft' : ['blade', 'fold'].includes(m.cut) ? 'flat' : 'edged', m.skin].join(' ');
void TAU;
