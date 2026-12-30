// Something about the life of a world that nobody has seen: on one world in ten one of these, on one in a hundred three at once and twice as large (universe/idea.js tier). Each is a rule laid over the form, the colours
// and the premise of that world (essence/order.js, tints.js, idea.js), not a finished thing.
//   choir    hundreds of small ones that stand together as one great body of the form, walk so for a while, and come apart again (life/swarm.js)
//   garden   a great animal with a garden of the other form on its back, and small ones that live with it (life/kindred.js)
//   pulse    all that grows is one being: from its oldest stem, or from wherever you stand, a wave of light or of folding goes out through all of it (gfx/materials.js HEAR, planet.js _beat)
//   ridge    plants and animals have the outline of the land they stand on: its cross section, its rhythm (life/kindred-plant.js, kindred.js)
//   guests   a chain of three: the tree carries plants of another form, and those carry lights that grow nowhere else (life/kindred-plant.js)
//   stroll   a wood that stands all day, and in the night goes somewhere else (life/herd.js _rooted)
//   wonderOf(w) -> null | { kinds, k: how large, pulse }      lineOf(idea) -> the outline, 33 heights 0..1
import { Rng } from '../core/hash.js';
import { BEATS } from '../universe/idea.js';
const KINDS = { choir: 1.2, garden: 1.1, pulse: 1, ridge: 0.9, guests: 1, stroll: 0.9 };
export function wonderOf(w) {
  const t = w.idea?.tier ?? 0; if (t < 2) return null; const r = new Rng(w.seed, 'wonder'), T = { ...KINDS }, kinds = [], take = () => { const K = Object.keys(T), k = K[r.weighted(K.map((x) => T[x]))]; delete T[k]; kinds.push(k); };
  for (let i = 0; i < (t === 3 ? 3 : 1); i++) take(); const tempo = w.idea.tempo;
  return { kinds, k: t === 3 ? 1.8 : 1, choir: { go: r.pick(['legs', 'legs', 'skirt', 'float', 'row']), tall: r.range(26, 46), stay: r.range(35, 70), loose: r.range(14, 30), hour: r.pick(['', '', 'day', 'night']) },
    // how long from one wave to the next, how fast it goes, how broad it is, whether they fold as it passes, how brightly, and where it comes from
    pulse: { every: [26, 15, 9][Math.floor(tempo * 2.99)] * r.range(0.8, 1.2), fast: r.range(28, 80), wide: r.pick([9, 22, 50]), fold: r.pick([0, 0.75, 0.75]), lit: r.range(0.5, 0.9), from: r.pick(['old', 'old', 'you']) } };
}
const S = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
// one cross section, x 0..1 (planet/terrain.js _edge, without its noise)
const CUT = {
  swell: (x, c) => 0.5 + 0.5 * Math.cos(Math.PI * c), crest: (x, c) => (1 - c) ** 1.6, blade: (x, c) => S(0.5, 0.3, c), cut: (x, c) => S(0.12, 0.3, c), bank: (x, c) => S(0.8, 0.35, c), lean: (x) => (x < 0.86 ? x / 0.86 : 1 - S(0.86, 1, x)), rib: (x, c) => (c < 0.75 ? Math.sqrt(1 - (c / 0.75) ** 2) : 0),
  stair: (x, c) => { const q = (1 - c) * 3.4, f = Math.floor(q); return Math.min(1, (f + S(0.7, 1, q - f)) / 3); }, step: (x) => { const q = x * 4, f = Math.floor(q); return (f + S(0.7, 1, q - f)) / 4; }, plate: (x, c) => S(0.95, 0.75, c), post: (x, c) => S(0.62, 0.42, c), pit: (x, c) => S(0.35, 0.7, c), tilt: (x, c) => (c < 0.9 ? x : 0), board: (x, c) => (c < 0.92 ? 1 : 0),
};
export function lineOf(idea) { const f = CUT[idea.edge] || CUT.swell, B = BEATS[idea.beat] || BEATS.even, n = Math.min(4, Math.max(2, B.length)), L = Array.from({ length: 33 }, (_, i) => { const u = Math.min(n - 1e-6, i / 32 * n), k = Math.floor(u), x = u - k; return f(x, Math.abs(x - 0.5) * 2) * (0.25 + 0.75 * B[k % B.length]); }), m = Math.max(...L) || 1; return L.map((v) => 0.16 + 0.84 * v / m); }
