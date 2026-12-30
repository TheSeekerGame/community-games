// The one idea of the caves of a world, for worlds with an idea of their own (universe/idea.js); null for all others, whose caves stay as they were. Pure: axes that cross, never a list of finished caves.
//   deepOf(world) -> null | { tier, bend, hard,
//     ways: { large, small: [[sort, weight]] }      which sorts of cave there are (kinds.js): the pattern of the ground above says which
//     hall: { cut (its height: CUTS), sides (0 round, or a prism), slim (how much narrower across than along), tall, wide, rough }      way: how a passage is cut: round box slot tent
//     inner, over: { what (INNER), gap, thick, beat, from: 'all' 'low' 'high', deep, n, turn }      what stands or hangs in its halls, over or null
//     built: { kind (0..6 as in idea.js BUILT), thin, much, second, color } }      the stone, as above ground
//   axisOf(deep, site) -> the angle of the pattern in the cave's own numbers: walls down there run as the ridges do up here
//   roomAt(deep, q, a, x, y, z, over) -> how far into a room (below 0: in the rock)      wayAt(deep, r, h, q, over) the same for a passage     insideAt(deep, S, ..) -> how far from what stands in it
import { Rng, hash2, hash3, unit } from '../core/hash.js';
import { clamp, lerp, TAU } from '../core/math.js';
import { toLab, fromLab, shift, mix } from '../core/color.js';
import { beatOf, BUILT } from '../universe/idea.js';

export const CUTS = ['dome', 'drum', 'tent', 'bell', 'flare', 'stairs', 'keel'], INNER = ['none', 'fins', 'rays', 'shells', 'spiral', 'posts', 'ribs', 'steps', 'teeth', 'shelves', 'bars'], WAYS = ['round', 'box', 'slot', 'tent'];
// what the pattern of the ground asks for down there
const FIELD = {
  lines: { ways: { meander: 4, rift: 2, tube: 1 }, in: { fins: 4, ribs: 2, bars: 0.6 } }, fan: { ways: { hub: 4, gallery: 1 }, in: { rays: 4, ribs: 1 } }, spiral: { ways: { stair: 4, tube: 2, well: 1 }, in: { spiral: 4, shells: 1 } }, ponds: { ways: { string: 2, gallery: 2, well: 1 }, in: { shells: 3, steps: 3 } },
  iso: { ways: { tube: 2, well: 1, string: 2 }, in: { steps: 2, shelves: 3, ribs: 1 } }, maze: { ways: { warren: 2, grid: 2, rift: 2 }, in: { fins: 3, posts: 1, spiral: 1 } }, quasi: { ways: { hub: 2, grid: 1, gallery: 2 }, in: { posts: 2, bars: 2, teeth: 2 } }, lattice: { ways: { grid: 5, meander: 1 }, in: { posts: 3, bars: 2, teeth: 2 } },
  cells: { ways: { comb: 3, string: 1, gallery: 1 }, in: { posts: 2, teeth: 2, none: 1 } }, levels: { ways: { stair: 2, well: 2, gallery: 1 }, in: { shelves: 3, steps: 3 } },
}, ALL = { warren: 1, gallery: 1, rift: 1, tube: 1, well: 1, comb: 1, meander: 1, hub: 1, stair: 1, string: 1, grid: 1 };
const SHAPE = { blade: { keel: 3, tent: 1 }, orb: { dome: 3, bell: 1 }, plate: { drum: 2, stairs: 2 }, spire: { bell: 3, tent: 2 }, coil: { dome: 2, bell: 1, flare: 1 }, lace: { dome: 1, flare: 2 }, shard: { tent: 3, keel: 1 }, column: { drum: 3, flare: 1 } };
const HANGS = { teeth: 2, bars: 1, shelves: 1, ribs: 1.5 }, draw = (r, T) => { const k = Object.keys(T); return k[r.weighted(k.map((q) => T[q]))]; };
const memo = new WeakMap();
export function deepOf(world) {
  let D = memo.get(world); if (D !== undefined) return D; const I = world.idea; if (!I || world.kind !== 'land') { memo.set(world, null); return null; }
  const r = new Rng(world.seed, 'deep'), F = FIELD[I.field] || FIELD.cells, bold = I.tier / 3, main = draw(r, r.chance(0.7) ? F.ways : ALL), next = draw(r, ALL), cut = draw(r, r.chance(0.65) ? SHAPE[I.family] : Object.fromEntries(CUTS.map((k) => [k, 1]))), ruled = I.bend < 0.2;
  const large = Object.keys(ALL).map((k) => [k, k === main ? 6 : k === next ? 1.6 : 0.12]); large.push(['vault', lerp(1, 4, I.scale) + bold * 2]); const s = r.pick(['den', 'den', main === 'rift' || main === 'meander' ? 'slit' : 'warren', 'burrow', 'warren']);
  const what = draw(r, r.chance(0.68) ? F.in : Object.fromEntries(INNER.map((k) => [k, k === 'none' ? 1.6 : 1]))), fill = (what, deep = 1) => ({ what, gap: r.range(6.5, 12), thick: r.range(0.75, 1.35), beat: I.beat, from: what === 'fins' || what === 'posts' ? r.pick(['all', 'all', 'low', 'high', 'high']) : 'all', deep: r.range(0.5, 1) * deep, n: r.int(5, 9), turn: r.pick([0, 0.7, 1.6, 3.14]), square: ruled && r.chance(0.6), net: I.field === 'cells' ? 'loose' : I.field === 'lattice' ? r.pick(['square', 'six']) : r.pick(['square', 'six', 'loose']), waist: r.range(-0.5, 1.2), doors: r.range(9, 15) });
  const tall = { dome: r.range(0.7, 1.15), drum: r.range(0.6, 1.4), tent: r.range(1.1, 1.6), bell: r.range(1.3, 1.9), flare: r.range(0.75, 1.3), stairs: r.range(0.9, 1.5), keel: r.range(1.1, 1.7) }[cut];
  D = { tier: I.tier, bend: I.bend, hard: I.hard, dir: I.dir, ways: { large, small: ['warren', 'den', 'slit', 'burrow'].map((k) => [k, k === s ? 4 : k === 'den' ? 2 : 0.6]), main, next },
    hall: { cut, sides: ruled || r.chance(0.25) ? r.pick([3, 4, 4, 5, 6, 6]) : 0, slim: r.pick([1, 1, 1.25, 1.6]), tall, wide: r.range(0.9, 1.25), rough: lerp(0.95, 0.3, Math.max(I.hard * (1 - I.bend), ruled ? 0.8 : 0)), n: r.int(3, 6) }, way: r.pick(cut === 'drum' || cut === 'stairs' ? ['box', 'box', 'slot'] : cut === 'tent' || cut === 'keel' ? ['tent', 'slot'] : ['round', 'round', 'slot', 'tent']),
    inner: what === 'none' ? null : fill(what), over: null, built: builtOf(world.land.rock) };
  // light and air. Most of it is dark: only a few of these at once, and one of them strong
  { const q = new Rng(world.seed, 'deep light'), on = q.pick([['stars'], ['stars', 'dress'], ['dress'], ['veins'], ['veins', 'dress'], ['kin'], ['kin', 'stars'], ['foot'], ['foot', 'dress'], ['kin', 'veins']]), k = (n, low = 0.18) => (on.includes(n) ? q.range(0.9, 1.5) : low), clear = q.weighted([1.2, 1.6, 1]);
    D.light = { on, stars: k('stars', 0.06), veins: k('veins', q.chance(0.5) ? 0 : 0.35), dress: k('dress', 0.35), kin: k('kin', 0.4), foot: on.includes('foot') ? q.range(0.8, 1.3) : 0, net: q.pick(['strewn', 'lines', 'rings', 'lattice', 'clumps', 'lines']), key: q.pick([0.7, 1.1, 1.6]), run: q.pick(['old', 'lines', 'rings', 'floor', 'net']), size: q.pick([0.7, 1, 1.8]), threads: q.pick([0, 0.12, 0.4]) };
    D.air = { mist: [q.range(0, 0.25), q.range(0.6, 1.2), q.range(1.6, 2.6)][clear], thick: [q.range(0.55, 0.8), 1, q.range(1.1, 1.5)][clear], what: q.pick(['fall', 'rise', 'hang', 'fall', 'rise', 'sweep']), much: q.pick([0.25, 0.6, 1.2]), size: q.pick([0.6, 1, 1.9]), speed: lerp(0.08, 0.9, I.tempo * q.next()) };
    D.drip = q.pick([0, 0, 0.35, 0.8, 1.7]); D.lash = q.pick([0, 0, 0.6, 1.4]); D.water = q.pick([0, 0.5, 1, 1.6]); D.lush = q.pick([0.15, 0.5, 1, 1.5]); D.tone = q.range(0.075, 0.13) + (I.tone.key === 'pale' ? q.range(0.02, 0.1) : I.tone.key === 'mid' ? 0.02 : 0); D.floor = q.range(0.15, 0.7); D.glow = lightsOf(world, q); }
  // the rare ones (one world in ten, and one in a hundred) go too far in one thing, or in two
  D.grand = []; if (I.tier > 1) { const q = new Rng(world.seed, 'deep grand'), L = D.light; D.grand = q.shuffle(['black', 'white', 'mist', 'heart', 'sky', 'drowned', 'giants', 'vast']).slice(0, I.tier - 1); for (const g of D.grand) ({ black: () => { D.tone = 0.022; L.veins = Math.max(L.veins, 1.3); L.run = q.pick(['lines', 'rings', 'net']); L.key *= 0.5; }, white: () => { D.tone = 0.34; D.floor = 0; L.key *= 1.2; }, mist: () => { D.air.mist = 4; D.air.thick = 1.5; }, heart: () => { D.great = 1.7; }, sky: () => { L.stars = 2.6; L.size = q.pick([1, 2]); L.threads = 0.3; L.key *= 0.45; }, drowned: () => { D.water = 9; }, giants: () => { D.giants = true; }, vast: () => { D.ways.large.find((x) => x[0] === 'vault')[1] = 30; } })[g](); }
  if (r.chance(0.16 + 0.24 * bold) || !D.inner) { const T = { ...HANGS }; delete T[what]; if (r.chance(0.75)) D.over = fill(draw(r, T), 0.8); } memo.set(world, D); return D;
}
// the two colours of its light: out of the world's own accent, its night, or a free one; on some almost white. Neither is ever dull
function lightsOf(world, q) { const p = world.pal, vivid = (c, k = 1) => { const L = toLab(c), h = Math.atan2(L[2], L[1]), C = 0.13 * k; return fromLab([0.76, C * Math.cos(h), C * Math.sin(h)]); }, a = [() => vivid(p.accent), () => vivid(shift(p.accent, { h: q.range(0.8, 5.4) })), () => vivid(p.night || p.sky, 0.8), () => vivid(p.accent, 0.16)][q.weighted([1.6, 1.3, 0.6, 0.45])](), h = q.pick([0, 0.6, -0.6, 3.14, 2.3, -2.3]); return [a, h === 0 ? mix(a, [0.9, 0.9, 0.88], 0.55) : vivid(shift(a, { h, c: 3 }), 0.85)]; }
const builtOf = (k) => (k ? { kind: Math.max(0, BUILT.indexOf(k.kind)), thin: clamp(k.thick, 0.45, 1.5), much: k.much, second: k.second, color: k.color } : { kind: 0, thin: 1, much: 1, second: 0, color: [0.2, 0.2, 0.2] });
export function axisOf(D, site) { const X = site.F.x, Z = site.F.z, d = D.dir, a = d[0] * X[0] + d[1] * X[1] + d[2] * X[2], b = d[0] * Z[0] + d[1] * Z[1] + d[2] * Z[2]; return Math.hypot(a, b) < 0.02 ? 0.6 : Math.atan2(a, b); }

// half as wide as it is on the floor, at v of its height
const CUT = { drum: () => 1, tent: (v) => 1 - 0.96 * v, bell: (v) => 0.2 + 0.8 * Math.pow(1 - v, 2.4), flare: (v) => 0.62 + 0.38 * Math.sin(Math.min(1, v * 1.15) * 1.57), stairs: (v, n) => 1 - Math.floor(v * n) / n * 0.92, keel: (v) => (v < 0.3 ? 0.86 + 0.14 * v / 0.3 : Math.pow(1 - (v - 0.3) / 0.7, 0.62)) };
const SLOPE = { drum: 1, tent: 1.35, bell: 1.5, flare: 1.15, stairs: 1.15, keel: 1.3 };
export function roomAt(D, q, A, X, Z, over) {
  const H = D.hall, a = (X * A.s + Z * A.c) * (q.r > 9 ? H.slim : 1), b = X * A.c - Z * A.s; let u = Math.hypot(a, b); if (H.sides) { const w = TAU / (H.sides === 3 && q.r > 24 ? 6 : H.sides) /* the way down into the largest would cut off a sharp corner */, t = Math.atan2(a, b) + w / 2, m = t - Math.floor(t / w) * w - w / 2; u *= Math.cos(m) / Math.cos(w / 2) * lerp(1, Math.cos(w / 2), 0.4); }
  if (H.cut === 'dome') return (1 - Math.hypot(u / q.r, (over - q.h * 0.36) / (q.h * 0.64))) * Math.min(q.r, q.h * 0.64); let v = clamp(over / q.h, 0, 1); if (q.r > 24 && SLOPE[H.cut] > 1.14) v = Math.max(0, (v - 0.45) / 0.55);      /* the largest are entered high up in the wall: there it stands upright */ return Math.min((CUT[H.cut](v, H.n) * q.r - u) / (SLOPE[H.cut]), (q.h - over) * 0.85);
}
export function wayAt(D, r, h, q, over) { return D.way === 'box' ? Math.min(r - q, h - over) : D.way === 'tent' ? (r * 1.2 * (1 - Math.max(0, over) / (h * 1.08)) - q) * 0.85 : (1 - Math.hypot(q / r, (over - h * 0.4) / (h * 0.6))) * Math.min(r, h * 0.6) * 1.05; }

const near = (v, g) => Math.round(v / g);
// how far it is from what stands in a hall. wall: how far to its walls; the rest as above. Everything that stands on the floor has openings, so that nothing shuts anybody in
export function insideAt(S, q, A, x, z, X, Z, over, wall, n1, bend) {
  const g = Math.max(S.gap, q.r * 0.36), th = S.thick * (q.r > 20 ? 1.5 : 1), s = x * A.s + z * A.c + n1 * bend * 1.4, t = x * A.c - z * A.s, B = (k) => beatOf(S.beat, Math.abs(k)), h = q.h;
  const cut = (d, k) => (S.from === 'low' ? Math.max(d, over - h * (0.18 + 0.5 * B(k))) : S.from === 'high' ? Math.max(d, Math.max(3.3, h * (0.72 - 0.42 * B(k))) - over) : d);
  switch (S.what) {
    case 'fins': { const k = near(s, g), dl = t + k * 5.3, m = Math.abs(dl - near(dl, S.doors) * S.doors); return cut(Math.max(Math.abs(s - k * g) - th * (0.6 + 0.4 * B(k)), 2.1 - m), k); }
    case 'rays': { const u = Math.hypot(X, Z), a = Math.atan2(X * A.s + Z * A.c, X * A.c - Z * A.s) / TAU * S.n, k = near(a, 1), o = (a - k) / S.n * TAU; return Math.max(Math.abs(Math.sin(o)) * u - th * (0.6 + 0.4 * B(k)), Math.max(q.r * 0.34, (2.8 + 2 * th) * S.n / TAU) - u, over - h * (0.35 + 0.65 * B(k))); }
    case 'shells': { const u = Math.hypot(X, Z), p = S.square ? u : Math.hypot(u, over), k = near(p, g); if (k < 1 || k * g > q.r - 2.5) return 9; const a = Math.atan2(X, Z) - k * S.turn; return Math.max(Math.abs(p - k * g) - th * 0.8, 2.3 - Math.abs(Math.sin(a)) * u, Math.min(2.7 - wall, 3.4 - over)); /* one can always pass along the wall: it would cut off the corners */ }
    case 'spiral': { const u = Math.hypot(X, Z), p = u - g * (Math.atan2(X, Z) / TAU + 0.5), k = near(p, g); return Math.max(Math.abs(p - k * g) - th * 0.8, 3.4 - u, u - q.r + 3.4, over - h * (0.4 + 0.6 * S.deep)); }
    case 'posts': { const e = S.net === 'six' ? 0.866 : 1, j = near(t, g * e), sh = S.net === 'six' && j & 1 ? g / 2 : 0, i = near(s - sh, g); let ds = s - sh - i * g, dt = t - j * g * e; if (S.net === 'loose') { const o = hash3(i, j, 77); ds -= (unit(o) - 0.5) * g * 0.5; dt -= (unit(hash2(o, 5)) - 0.5) * g * 0.5; } const b = B(i + 2 * j); if (b < 0.15) return 9; const v = clamp(over / h, 0, 1), w = th * (0.65 + 0.6 * b) * (1 + S.waist * 2.2 * (v - 0.45) ** 2 * 2); return cut((S.square ? Math.max(Math.abs(ds), Math.abs(dt)) : Math.hypot(ds, dt)) - w, i + 2 * j); }
    case 'ribs': { const w = g * 0.62, k = near(s, w); return Math.max(wall - Math.min((0.8 + 1.9 * S.deep) * (0.4 + 0.6 * B(k)), over < 3 ? 0.8 : 9), Math.abs(s - k * w) - th * 0.7); }
    case 'steps': { const u = Math.hypot(X, Z) - q.r * 0.4; return u < 0 ? 9 : over - 0.52 * Math.floor(u / lerp(1.5, 2.3, S.deep)); }
    case 'teeth': { const w = g * 0.8, i = near(s, w), j = near(t, w), px = Math.abs(s - i * w) / w * 2, pz = Math.abs(t - j * w) / w * 2; if (over < 3.4) return 9; return (wall - (1 - (S.square ? Math.max(px, pz) : Math.min(1, Math.hypot(px, pz)))) * Math.min(w * 1.1, h * 0.42) * (0.35 + 0.65 * B(i + j)) * S.deep) * 0.75; }
    case 'shelves': { const w = Math.max(3.6, h * 0.24), k = near(over - 1.4, w); return k < 1 ? 9 : Math.max(Math.abs(over - 1.4 - k * w) - 0.55 * th, wall - q.r * (0.12 + 0.24 * S.deep) * (0.35 + 0.65 * B(k))); }
    case 'bars': { const w = Math.max(6, g * 0.9), y = over - 5, m = near(y, w * 2) * 2 * w, p = near(y - w, w * 2) * 2 * w + w, a = m < 0 ? 9 : Math.hypot(s - near(s, w) * w, y - m), b = p < 0 ? 9 : Math.hypot(t - near(t, w) * w, y - p); return Math.min(a, b) - th * 0.62; }
    default: return 9;
  }
}

// how the stone breaks, in the seven ways it is built above ground (idea.js BUILT). The same lines are drawn on it in look.js: change both
export function builtAt(B, x, y, z, n1, n2) {
  const f = B.thin, k = 0.45 + 0.55 * Math.min(1.3, B.much); switch (B.kind) {
    case 0: return n1 * 0.8 + n2 * 0.12 + clamp(Math.sin(y * 1.25 * f + n1 * 1.6) * 1.7, -0.5, 0.5) * 1.2 * k;
    case 1: return n1 * 0.7 + n2 * 0.15 + Math.sin((y * 1.3 + x * 0.65 + z * 0.3) * f + n1 * 4.5) * 0.72 * k;
    case 2: { const b = Math.floor((y * 0.9 * f + n1 * 0.5) / 1.6), e = b & 1 ? (unit(hash3(Math.round(x * 0.75 * f), Math.round(z * 0.75 * f), b)) - 0.5) * 1.1 : -0.55; return n1 * 0.6 + e * k; }
    case 3: { const j = Math.round(z * 0.72 * f), i = Math.round(x * 0.64 * f + (j & 1) * 0.5); return n1 * 0.7 + (unit(hash2(i, j)) - 0.5) * 2 * k; }
    case 4: { const j = Math.round(y * 0.62 * f + n1 * 0.2), i = Math.round(x * 0.46 * f + (j & 1) * 0.5), l = Math.round(z * 0.46 * f + (j & 1) * 0.3); return n1 * 0.55 + (unit(hash3(i, j, l)) - 0.5) * 1.8 * k; }
    case 5: return n1 * 1.05 + n2 * 0.4;
    default: return n1 * 0.95 + n2 * 0.06;
  }
}
export const DRIP = ['shelf', 'folds', 'shelf', 'columns', 'cells', 'worn', 'smooth'];      // how stone that drips is formed there (shapes.js drip)
