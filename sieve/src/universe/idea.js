// The one idea of a world: a premise put together out of axes that cross, never taken from a list of finished ones. Pure: the same number gives the same idea.
//   ideaOf(seed, w) -> world.idea, or null on worlds that somebody saw before there were ideas (world.js isNew), and on silent ones
//
// How to use it. Anything of a world (a plant, a beast, a machine, a sound) reads these and leans that way, so that all of it belongs together:
//   tier      0 common, 1 uncommon, 2 one world in ten, 3 one in a hundred. The higher, the bolder one may be
//   agent     what made the land: wind ice tide impact growth engine sink crystal dig heat
//   family    the shape bodies are built of: blade orb plate spire coil lace shard column
//   field     how the pattern runs over the globe: lines fan spiral ponds iso maze quasi (stripes) lattice cells (tiles) levels (steps)
//   edge      its cross section: swell crest blade cut bank lean rib stair (stripes), plate post pit tilt board (tiles), step (levels)
//   beat      the rhythm of anything that repeats: even pairs three grow broken rare.  beatOf(beat, k) -> how large the k-th one is, 0..1
//   scale     0 small and close .. 1 larger than one can see at once
//   bend      0 ruled straight .. 1 flowing
//   dir       unit vector, the axis of the pattern (a direction of the whole world)
//   material  sand ash clay chalk basalt ice glass salt metal resin.  hard 0..1, shine 0..1 say how it feels and how it takes the light
//   tone      { key: dark mid pale (the ground), sky: same beside against, air: how bright the air is (1 milky .. 0.2 like ink), vivid 0..1, life: dark pale loud kin (what grows, against the ground) }
//   tempo     0 almost still .. 1 hurried: days, weather, how things move
//   much      the one thing there is too much of: '' mist height wind light sky fall dark
//   lack      the one thing that is missing: '' height sky wind colour growth
//   day       { what: '' mist fall wind cloud clear, at: dawn noon dusk night }: what comes back each day at that hour
//   sea       height of the sea, or null.  own: whether the ground is the pattern below
//   aloft     land that hangs in the air, or null (planet/aloft.js)
//   lay       what planet/terrain.js needs to build the ground (numbers in metres), null if the land has a shape of the older kind
import { Rng } from '../core/hash.js';
import { clamp, lerp } from '../core/math.js';
import { mix } from '../core/color.js';

export const BEATS = { even: [1], pairs: [1, 0.4], three: [1, 0.3, 0.62], grow: [0.16, 0.3, 0.45, 0.62, 0.8, 1], broken: [0.7, 0.2, 1, 0.45, 0.9, 0.12, 0.6, 0.34, 1, 0.25, 0.8], rare: [1, 0.1, 0.14, 0.08, 0.7, 0.1, 0.12] };
export const beatOf = (beat, k) => { const b = BEATS[beat] || BEATS.even; k %= b.length; return b[k < 0 ? k + b.length : k]; };
export const STRIPES = ['lines', 'fan', 'spiral', 'ponds', 'iso', 'maze', 'quasi'], TILES = ['lattice', 'cells'];

// what each agent does: which fields and edges are its own (and how often), how far it bends, how hard its edges are, what it leaves behind, which shapes go with it
const AGENT = {
  wind: { on: [.1, .1, .3, .2, 2.4, .1, 0, .3], field: { lines: 3, iso: 1, spiral: 0.7, fan: 0.7 }, edge: { lean: 2, swell: 1, crest: 1.6, blade: 0.6, rib: 0.5 }, bend: [0.25, 1], hard: 0.15, stuff: ['sand', 'clay', 'ash'], shape: { blade: 2, coil: 1, lace: 1 } },
  ice: { on: [.6, .5, 0, .2, .4, 1.6, 0, .2], field: { lines: 1.6, fan: 1.4, cells: 1.4, levels: 0.6, iso: 0.5 }, edge: { cut: 2, blade: 1, bank: 1.2, plate: 2, tilt: 1.4 }, bend: [0, 0.45], hard: 0.8, stuff: ['ice', 'glass', 'chalk'], shape: { shard: 2, plate: 1.4, spire: 1 } },
  tide: { on: [.2, 2.4, .1, .7, .2, .2, .5, .2], field: { ponds: 1.4, iso: 1.6, lines: 1.3, levels: 0.8, spiral: 0.6 }, edge: { swell: 1.4, bank: 2, rib: 1, stair: 1, cut: 0.6 }, bend: [0.3, 1], hard: 0.35, stuff: ['salt', 'sand', 'chalk'], shape: { orb: 1.6, plate: 1.3, coil: 1.2 } },
  impact: { on: [.3, .1, 1.1, .1, .2, .3, .1, 1], field: { ponds: 3, fan: 1.6, cells: 0.8 }, edge: { crest: 2, cut: 1.2, lean: 1, pit: 2, bank: 0.7 }, bend: [0, 0.3], hard: 0.6, stuff: ['ash', 'basalt', 'glass'], shape: { shard: 1.6, orb: 1.2, plate: 0.6 } },
  growth: { on: [.1, .6, .2, .8, 0, .1, 2.4, .1], field: { maze: 2.4, iso: 1.6, spiral: 1.2, cells: 1, fan: 0.6 }, edge: { rib: 2.4, swell: 1.2, bank: 0.8, post: 1.4, plate: 0.6 }, bend: [0.4, 1], hard: 0.3, stuff: ['resin', 'chalk', 'clay'], shape: { coil: 1.6, orb: 1.4, lace: 1.6, column: 0.6 } },
  engine: { on: [1, .1, .3, .2, .1, .7, .1, 1.7], field: { lattice: 3, lines: 1.2, fan: 1.3, quasi: 1, spiral: 1 }, edge: { bank: 1.5, cut: 1.5, blade: 1.2, stair: 1.3, plate: 1.5, post: 1.6, pit: 1.2, board: 1.2 }, bend: [0, 0], hard: 1, stuff: ['metal', 'basalt', 'glass'], shape: { column: 2, plate: 1.6, blade: 0.8 } },
  sink: { on: [1.1, .4, .8, .7, .2, .2, .3, .1], field: { cells: 2, levels: 2, lines: 0.8, iso: 0.8 }, edge: { cut: 1.6, plate: 1.6, pit: 2, lean: 1, tilt: 1.2, bank: 0.7 }, bend: [0.1, 0.6], hard: 0.65, stuff: ['clay', 'salt', 'basalt'], shape: { plate: 2, column: 1.2, orb: 0.6 } },
  crystal: { on: [.5, .1, .1, .2, .1, 2, .1, .8], field: { quasi: 2.2, cells: 1.6, lattice: 0.8, fan: 0.8, levels: 0.6 }, edge: { crest: 1.2, stair: 1.5, plate: 1.4, tilt: 2, blade: 1, lean: 0.8, bank: 0.7 }, bend: [0, 0.15], hard: 1, stuff: ['glass', 'salt', 'metal'], shape: { shard: 2, spire: 1.6, lace: 0.8 } },
  dig: { on: [.4, .2, .3, 1, .2, .1, 1.4, .5], field: { maze: 2.2, ponds: 1, spiral: 1.4, iso: 1, lattice: 0.5 }, edge: { cut: 3, bank: 1, stair: 1, pit: 1.6 }, bend: [0.1, 0.8], hard: 0.6, stuff: ['clay', 'chalk', 'resin'], shape: { coil: 1.4, column: 1, orb: 1 } },
  heat: { on: [.2, .1, 2.2, .3, .2, .2, .2, .4], field: { cells: 1.6, iso: 1.3, ponds: 1.3, maze: 0.8, lines: 0.6 }, edge: { cut: 1.6, rib: 1.4, crest: 1.2, plate: 1.2, post: 1, stair: 0.6 }, bend: [0.3, 0.9], hard: 0.55, stuff: ['basalt', 'ash', 'glass'], shape: { spire: 1.4, shard: 1, orb: 1, blade: 0.6 } },
};
const HARD = { sand: 0.1, ash: 0.1, clay: 0.3, chalk: 0.5, basalt: 0.9, ice: 0.8, glass: 1, salt: 0.5, metal: 1, resin: 0.4 }, SHINE = { sand: 0, ash: 0, clay: 0.04, chalk: 0, basalt: 0.12, ice: 0.42, glass: 0.55, salt: 0.1, metal: 0.4, resin: 0.3 };
const TILE = { plate: 1, post: 1, pit: 1, tilt: 1, board: 1 };
// deep over long, how much of the way a wall may take, and the mean height (0..1) of each cross section, for a mesh too coarse to show it
const FORM = { swell: [0.09, 0.19], crest: [0.16, 0.36], blade: [0.18, 0.55], cut: [0.16, 0.42], bank: [0.12, 0.36], lean: [0.09, 0.17], rib: [0.14, 0.24], stair: [0.14, 0.3], plate: [0.12, 0.42], post: [0.2, 0.7], pit: [0.12, 0.38], tilt: [0.16, 0.3], board: [0.08, 0.3], step: [1, 1] };

// How the rock of a world is built, seen wherever it is steep (planet/ground.js): kind x how thick x how strong the shades x how much of a second colour, and which
export const BUILT = ['beds', 'folds', 'courses', 'columns', 'blocks', 'veins', 'smooth'];
const ROCK = { wind: [1.2, 1, 0.3, 0, 0, 0.3, 1.4], ice: [0.4, 0.8, 0, 0.6, 1.2, 1.4, 1], tide: [1.6, 1.2, 0.4, 0, 0, 0.3, 0.8], impact: [0.3, 1, 0, 0.3, 1.6, 1.4, 0.4], growth: [0, 1.4, 0, 0.8, 0.6, 1.4, 1], engine: [0.8, 0, 1.4, 1.6, 1.4, 0.2, 0.4], sink: [1.2, 0.2, 1, 1.2, 1, 0, 0.3], crystal: [0, 0.2, 0.4, 1.6, 1.4, 1.2, 0.6], dig: [0.8, 1.4, 0.2, 0.2, 0.8, 0.8, 0.8], heat: [0.2, 0.8, 0.8, 2, 0.6, 1.2, 0.6] };
export function rockOf(idea, pal, seed) {
  const r = new Rng(seed, 'rock'), kind = BUILT[r.weighted(ROCK[idea.agent])]; return { kind, thick: r.pick([0.3, 0.55, 1, 1.9]) * r.range(0.85, 1.15), much: r.range(0.4, 1.7), second: r.chance(0.3) ? 0 : r.range(0.25, 0.95), color: r.pick([pal.g1, pal.sand, pal.g2 || pal.g0, pal.g2 || pal.g0, pal.bark, kind === 'veins' ? pal.accent : pal.g1]) };
}

// The ground at walking size, over whatever lies there: small steps, furrows, hummocks, pocks or slabs, or nothing. planet/terrain.js _small
const SMALL = { wind: { furrow: 3, '': 1.5 }, ice: { slab: 2, pock: 0.6, '': 1.4 }, tide: { furrow: 1.4, step: 1.4, pock: 0.8, '': 1 }, impact: { pock: 3, slab: 0.8, '': 1 }, growth: { hummock: 3, '': 1 }, engine: { step: 1.4, slab: 0.8, furrow: 1, '': 1.6 }, sink: { step: 2, pock: 1.2, slab: 1, '': 1 }, crystal: { slab: 2.4, step: 0.8, '': 1 }, dig: { pock: 1.6, furrow: 1, hummock: 1.4, '': 1 }, heat: { hummock: 1.4, slab: 1.4, pock: 1, '': 1 } };
export function smallOf(idea, seed) {
  const r = new Rng(seed, 'small'), kind = draw(r, SMALL[idea.agent]), u = r.next(); if (!kind) return null; const len = lerp(...{ furrow: [9, 34], hummock: [16, 60], pock: [18, 70], slab: [14, 48], step: [8, 8] }[kind], u);
  return { kind, len, tall: kind === 'step' ? r.range(1.2, 4.5) : len * r.range(...{ furrow: [0.06, 0.1], hummock: [0.08, 0.17], pock: [0.07, 0.14], slab: [0.03, 0.08] }[kind]) };
}
// A ring of the world's own, on some of them: thin hoops, wide sheets, bands far out, whole or in pieces, seldom straight over the equator
export function ringOf(idea, pal, axis, seed) {
  const r = new Rng(seed, 'hoops'); if (!r.chance(idea.much === 'sky' ? 0.9 : idea.lack === 'sky' ? 0 : 0.13 + 0.1 * idea.tier)) return null;
  const inner = r.range(1.2, 2.3), w = r.pick([r.range(0.03, 0.09), r.range(0.15, 0.4), r.range(0.5, 1.4)]), v = axis.map((c) => c + r.gauss() * (r.chance(0.5) ? 0.7 : 0.1)), l = Math.hypot(...v);
  return { inner, outer: inner + w, bands: r.int(2, 22), tint: mix(r.pick([pal.g1, pal.sand, pal.fog, pal.accent]), pal.sky, 0.3), axis: v.map((c) => c / l), broken: r.chance(0.4) ? r.int(3, 14) : 0 };
}

const draw = (r, table) => { const k = Object.keys(table); return k[r.weighted(k.map((q) => table[q]))]; };

// Land that hangs in the air (planet/aloft.js), on about one world in twelve: how large, how high, how far apart, all alike or each its own way
function aloftOf(seed, tier, much) {
  const r = new Rng(seed, 'hang'); if (!r.chance([0.03, 0.06, 0.38, 1][tier])) return null; const size = 80 * Math.pow(4, r.next()), apart = Math.max(620, size * r.range(3.6, 7));
  return { size, high: r.range(130, 260) + size * r.range(0.4, 1.6), apart, share: r.pick([0.55, 0.8, 1]), loose: r.pick([0, 0.8, 0.95]), even: r.chance(0.45), turn: r.next() * 6.28, twist: r.pick([0, 0.5, r.range(0, 1)]), lean: r.pick([0, 1.57, r.range(0.3, 1.3)]), parts: r.int(1, 4), glow: r.chance(0.35) };
}

export function ideaOf(seed, { chord, heat, wet, sea, radius, kind }) {
  const r = new Rng(seed, 'idea'), T = r.next(), tier = T < 0.01 ? 3 : T < 0.11 ? 2 : T < 0.4 ? 1 : 0, bold = tier / 3, q = new Rng(seed, 'sea'), own = tier > 0 || new Rng(seed, 'own').chance(0.7);
  // the sea: none at all on one world in three, a low one, the usual, or one that leaves only what stands up
  let high = false; if (sea !== null) { const k = q.weighted([1, 0.5, 1.2, own ? 0.5 : 0]); high = k === 3; sea = k === 0 ? null : k === 1 ? sea - q.range(60, 160) : k === 3 ? Math.max(sea, 0) + q.range(50, 130) : sea; }
  const as = Object.keys(AGENT), agent = as[r.weighted(as.map((a) => (0.22 + chord.reduce((s, v, i) => s + v * AGENT[a].on[i], 0)) * (a === 'ice' ? (heat < -0.3 ? 2 : heat > 0.35 ? 0.05 : 1) : a === 'heat' ? (heat > 0.3 ? 2 : heat < -0.4 ? 0.1 : 1) : a === 'tide' ? 0.4 + wet * 1.3 : 1)))], A = AGENT[agent];
  const field = draw(r, A.field), tiles = TILES.includes(field), E = Object.keys(A.edge).filter((e) => field !== 'levels' && !!TILE[e] === tiles && !(field === 'quasi' && (e === 'lean' || e === 'blade')) && !(field === 'maze' && e === 'lean')), wide = tiles ? { plate: 1, pit: 1, tilt: 0.7, post: 0.8, ...(field === 'lattice' ? { board: 0.6 } : {}) } : { bank: 1, cut: 1, swell: 0.6, crest: 0.6 };
  const edge = field === 'levels' ? 'step' : draw(r, E.length ? Object.fromEntries(E.map((e) => [e, A.edge[e]])) : wide), beat = draw(r, field === 'maze' || field === 'quasi' ? { even: 1 } : { even: 1, pairs: 1, three: 1, grow: 1, broken: 1.4, rare: 0.9 });
  const u = r.next(), scale = clamp(u * 0.8 + (r.next() < 0.12 + bold * 0.4 ? 0.35 : 0), 0, 1), bend = lerp(A.bend[0], A.bend[1], r.next()), y = r.range(-1, 1), a = r.next() * Math.PI * 2, l = Math.sqrt(1 - y * y), dir = [Math.cos(a) * l, y, Math.sin(a) * l];
  const material = r.pick(A.stuff), family = draw(r, A.shape), hard = clamp(HARD[material] * 0.7 + A.hard * 0.3, 0, 1), shine = SHINE[material], tempo = clamp(0.5 + r.gauss() * 0.42 + (r.chance(0.12 + bold * 0.3) ? r.sign() * 0.4 : 0), 0, 1);

  const much = r.chance(0.42 + bold * 0.5) ? r.pick(['mist', 'height', 'wind', 'light', 'sky', 'fall', 'dark']) : '', lack = r.chance(0.35 + bold * 0.3) ? r.pick(['height', 'sky', 'wind', 'colour', 'growth'].filter((q) => q !== much)) : '';
  // ---- the ground in metres. Length from close furrows to land that is all one slope; how deep goes with it
  let lay = null; if (kind === 'land' || kind === 'dark') {
    const small = edge === 'swell' || edge === 'lean' ? 110 : edge === 'crest' || edge === 'rib' ? 80 : 95, far = field === 'lines' || field === 'fan' ? 9000 : field === 'ponds' || field === 'spiral' ? 3600 : field === 'levels' ? 1 : 2300;
    let len = small * Math.pow(far / small, Math.pow(scale, 1.1)), F = FORM[edge], deep = len * lerp(F[0], F[1], r.next()) * (much === 'height' ? 1.7 : lack === 'height' ? 0.4 : 1.2) * (field === 'quasi' ? 0.5 : field === 'maze' ? 0.75 : 1); deep = Math.min(deep, 110 + 330 * Math.min(1, len / 1500) + 480 * clamp((len - 1500) / 6000, 0, 1)); if (edge === 'blade' || edge === 'post') deep = clamp(deep, 14, 190 + bold * 110) * (lack === 'height' ? 0.5 : 1);
    if (field === 'levels') { len = 1; deep = lerp(14, 95, Math.pow(scale, 1.2)); }
    lay = { field, edge, beat, len, deep, dir, tiles, wob: bend * len * (field === 'lines' ? 1.5 : 0.7), wlen: len * r.range(3, 7), soft: lerp(9, 2.2, hard), wide: r.range(0.1, 0.17) + (edge === 'bank' ? r.range(0.26, 0.5) : edge === 'cut' ? r.range(0, 0.16) : 0), gap: r.chance(0.7) ? r.range(-0.1, 0.35) : 0.6,
      calm: r.range(0.72, 0.93), much: r.range(0.16, 0.34) + bold * 0.2, twist: field === 'spiral' ? r.sign() * r.range(0.35, 2.2) : 0, size: len * r.range(4.5, 9), arms: 6 * r.int(2, 5), phase: r.next() * 40, count: Math.max(4, Math.round(radius * Math.PI / 2 / len)), round: r.chance(0.5), drown: sea !== null && r.chance(0.4) };
    // on some a second, finer one: an echo of the first along it, or the same turned across it
    const k = r.next(), n2 = r.range(4, 9), o2 = r.next(); if (!tiles && field !== 'levels' && k < 0.42 && len > 420) lay.echo = { n: Math.round(n2), deep: Math.min(deep * 0.3, len / n2 * 0.16), edge: ['cut', 'swell', 'crest', 'bank'][Math.floor(o2 * 4)] };
    if (field === 'lines' && k > 0.72) { const s = [dir[1], dir[2], dir[0]], q = s[0] * dir[0] + s[1] * dir[1] + s[2] * dir[2], v = s.map((c, i) => c - dir[i] * q), m = Math.hypot(...v) || 1; lay.over = { dir: v.map((c) => c / m), len: len * lerp(0.6, 1.8, o2) }; }      // two sets of lines: blocks, or a weave
    if (high) { lay.much += 0.18; lay.drown &&= field !== 'levels'; if (field === 'levels') sea -= 70; }
    if (sea !== null) lay.base = lay.drown ? sea - deep * r.range(0.12, 0.35) : sea + r.range(6, 40); else lay.base = r.range(-10, 60);
  }
  const key = r.pick(['dark', 'dark', 'mid', 'mid', 'pale']), tone = { key, sky: r.pick(['same', 'beside', 'beside', 'against', 'against']), air: much === 'dark' ? r.range(0.16, 0.3) : much === 'light' ? r.range(1.05, 1.25) : [1, r.range(0.55, 0.8), r.range(0.18, 0.4)][r.weighted([1, 1.3, 1])], vivid: lack === 'colour' ? r.range(0, 0.12) : 0.22 + 0.78 * r.next() ** 1.5, life: r.pick(key === 'pale' ? ['dark', 'dark', 'loud', 'kin'] : key === 'dark' ? ['pale', 'loud', 'loud', 'kin'] : ['dark', 'pale', 'loud', 'kin']) };
  if (lay && much === 'mist') { lay.much += 0.15; lay.base = sea === null ? -20 : sea + 3; }
  const day = { what: r.pick(['', 'mist', 'fall', 'wind', 'cloud', 'clear']), at: r.pick(['dawn', 'noon', 'dusk', 'night']) };
  return { tier, agent, family, field, edge, beat, scale, bend, dir, material, hard, shine, tone, tempo, much, lack, day, sea, own, aloft: aloftOf(seed, tier, much), lay: own ? lay : null };
}

// The air of a world with an idea: how far one sees, wind, cloud, where the mist lies, how long a day is. Changes `air` in place (universe/world.js) and gives back the length of its day
export function airs(air, idea, seed, wet, heat) {
  const r = new Rng(seed, 'airs'), { much, lack, tempo, lay } = idea, k = much === 'sky' ? 2 : much === 'mist' ? 1 : r.weighted([1, 2.6, 2.4]);      // thick, as elsewhere, or clear a long way
  air.fogness = [r.range(0.72, 1), r.range(0.3, 0.6), r.range(0, 0.22)][k]; air.see = Math.round([r.range(700, 1500), r.range(2200, 4800), r.range(6000, 12000)][k]); air.haze = lerp(0.25, 1, air.fogness);
  air.valley = clamp([0.6, 0.45, 0.2][k] + r.gauss() * 0.3, 0.05, 1); air.fogTop = r.range(30, 190); if (much === 'mist') { air.valley = 1; air.fogTop = lay ? clamp(lay.deep * 0.5, 26, 190) : 120; }      // land that stands out of a sea of mist
  air.wind = much === 'wind' ? r.range(0.8, 1) : lack === 'wind' ? 0.03 : clamp(0.1 + tempo * 0.6 + r.gauss() * 0.25, 0.04, 0.9); air.cloud = much === 'sky' ? r.range(0, 0.12) : lack === 'sky' ? r.range(0.92, 1) : r.next(); air.cloudHeight = r.range(900, 2700);
  // What falls, and how. The kind is what the rest of the game knows (rain snow ash spores dust none), gfx/skies.js picks its form; the way it moves is free of both, and so are its size, how much, its rhythm and what it does to the light
  const F = { rain: 0.3 + wet * 1.6, snow: heat < -0.15 ? 1.6 : ['ice', 'salt', 'glass', 'chalk'].includes(idea.material) ? 0.7 : 0, ash: 0.3 + (idea.agent === 'heat' || idea.agent === 'impact' ? 1.5 : 0) + (idea.material === 'ash' ? 1 : 0), spores: 0.35 + (idea.agent === 'growth' ? 1.8 : 0) + (idea.material === 'resin' ? 0.7 : 0), dust: 0.3 + (idea.agent === 'wind' ? 1.8 : 0) + (idea.material === 'sand' || idea.material === 'clay' ? 0.6 : 0), none: much === 'fall' ? 0 : 0.8 };
  air.falls = draw(r, F); air.storm = r.chance(0.28) ? r.range(0.35, 1) : 0; air.aurora = r.chance(0.42) ? r.range(0.5, 1) : 0; const move = r.pick(['plain', 'plain', 'up', 'breath', 'halt', 'sweep', 'turn', 'slow']), size = [r.range(0.6, 0.9), 1, r.range(1.8, 3.4)][r.weighted([1, 1.4, 1])];
  air.way = { move, size, many: much === 'fall' ? 1.6 : r.range(0.45, 1.15) / Math.sqrt(size), beat: r.range(4, 13) * lerp(1.5, 0.7, tempo), gate: idea.beat, hue: r.chance(0.45) ? r.range(0.35, 0.9) : 0, light: r.pick([1, 1, 0.55, 0.4, 1.3]), own: r.chance(0.4) ? r.range(0.3, 0.75) : 0 };      // hue: how far it takes the colour of what glows; light: what the sky keeps while it falls; own: how far the fog takes that colour then
  if (air.falls === 'none' && idea.day.what === 'fall') idea.day.what = 'mist'; if (idea.day.what) air.daily = idea.day;
  return Math.round(3600 * Math.pow(0.2, tempo) + r.range(0, 500));
}
