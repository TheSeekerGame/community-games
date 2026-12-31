// The colours of regions and biomes, on the ground (build.js), on the map (mapper.js) and on the globe (space/bodymap.js): two shades each, made of the planet's own palette.
//   coatsOf(world) -> null where a world has none, else { id: { low, high, leaf, much } }      low: hollows and even ground, high: rises and heights; leaf: what grows there seen from afar, much: how much of it
//   coatAt(world, o, out) -> null or out, the same mixed over a border. o: what biomeAt() or sample(.., true) said of the place
// A region of a type (src/types/<id>/regions.js) says its own: low: '#..', high: '#..', tint: 0..1, how far from the planet's own two colours toward these (0.85 if not said). Without them it has the planet's
import { hex, mix, shift, toLab } from '../core/color.js';
import { biomesOf } from './biomes.js';

const LIVING = {      // of the palette p: [low, high, leaf, how much leaf]
  tall: (p) => [shift(mix(p.g0, p.f0, 0.55), { l: -0.09 }), shift(mix(p.g0, p.f0, 0.4), { l: -0.04 }), shift(p.f0, { l: -0.05 }), 0.75],
  glades: (p) => [mix(p.g0, p.f1, 0.42), shift(mix(p.g1, p.f1, 0.3), { l: 0.02 }), shift(p.f1, { l: 0.02 }), 0.45],
  grass: (p) => [shift(mix(p.g1, p.sand, 0.55), { l: 0.05, c: 1.15 }), shift(mix(p.g1, p.sand, 0.75), { l: 0.1 }), shift(mix(p.sand, p.f1, 0.3), { l: 0.05 }), 0.25],
  fen: (p) => [shift(mix(mix(p.g0, p.bark, 0.5), p.water, 0.25), { l: -0.05 }), mix(p.g0, p.f2, 0.35), mix(p.f2, p.water, 0.25), 0.4],
  thorn: (p) => [shift(mix(p.sand, p.rock, 0.3), { h: -0.12, c: 1.25 }), shift(mix(p.sand, p.accent2, 0.18), { l: 0.03 }), mix(p.f2, p.sand, 0.4), 0.15],
  heath: (p) => [mix(mix(p.g1, p.rock, 0.3), p.accent2, 0.3), mix(mix(p.g1, p.rock, 0.45), p.accent2, 0.42), mix(p.f2, p.accent2, 0.5), 0.35],
  snow: (p) => [mix(p.g0, p.snow, 0.55), mix(p.g1, p.snow, 0.72), shift(mix(p.f0, p.bark, 0.5), { l: -0.08 }), 0.3],
  moss: (p) => [shift(p.f0, { l: 0.02, c: 1.25 }), shift(p.f1, { l: 0.04, c: 1.2 }), p.f0, 0.3],
  giant: (p) => [shift(mix(p.bark, p.f0, 0.4), { l: -0.08 }), shift(mix(p.g0, p.bark, 0.5), { l: -0.03 }), shift(p.f0, { l: -0.08 }), 0.5],
  bloom: (p) => [mix(p.g0, p.accent, 0.3), mix(p.g1, p.accent, 0.42), p.accent, 0.35],
  burnt: (p) => [shift(p.bark, { l: -0.16, c: 0.35 }), shift(mix(p.bark, p.rock, 0.4), { l: -0.08, c: 0.4 }), shift(p.bark, { l: -0.15, c: 0.4 }), 0.2],
  lantern: (p) => [shift(mix(p.bark, p.accent, 0.22), { l: -0.12 }), shift(mix(p.g0, p.accent, 0.25), { l: -0.08 }), shift(p.accent, { l: -0.1 }), 0.3],
};
const TOP = 0.79, MADE = new WeakMap(), far = (a, b) => { const x = toLab(a), y = toLab(b); return Math.hypot(x[0] - y[0], 1.6 * (x[1] - y[1]), 1.6 * (x[2] - y[2])); };
export function coatsOf(world) { let c = MADE.get(world); if (c === undefined) MADE.set(world, c = make(world)); return c; }
function make(world) {
  const L = biomesOf(world), p = world.pal; if (!L.length) return null; const C = {};
  for (const b of L) {
    if (b.ground) { const [low, high, leaf, much] = LIVING[b.id](p); C[b.id] = { low, high, leaf, much, wood: b.wood }; }
    else if (b.low) { const k = b.tint ?? 0.85, low = mix(p.g0, hex(b.low), k); C[b.id] = { low, high: b.high ? mix(p.g1, hex(b.high), k) : low, leaf: null, much: 1 }; } else C[b.id] = { low: p.g0, high: p.g1, leaf: null, much: 1 };
  }
  // only snow may be near white: other ground would burn out under the sun
  const cap = (g) => { const over = Math.max(...['low', 'high', 'leaf'].map((k) => toLab(g[k])[0])) - TOP; if (over > 0) for (const k of ['low', 'high', 'leaf']) g[k] = shift(g[k], { l: -over }); return over > -0.01; };
  const living = !world.type || world.type === 'remnant'; if (living) for (const id in C) if (id !== 'snow') cap(C[id]);
  // no two large biomes of a living planet look alike from afar: the one that lies higher in light goes up a little, the other down
  if (living) { const G = L.filter((b) => b.role === 'large').map((b) => C[b.id]); for (let t = 0; t < 30; t++) { let done = true; for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { const a = seen(G[i]), b = seen(G[j]); if (far(a, b) >= 0.115) continue; done = false; const s = toLab(a)[0] >= toLab(b)[0] ? 0.014 : -0.014; for (const [g, l] of [[G[i], s], [G[j], -s]]) { for (const k of ['low', 'high', 'leaf']) g[k] = shift(g[k], { l }); if (g !== C.snow) cap(g); } } if (done) break; } }
  return C;
}
// what is seen of it from a kilometre off
export const seen = (c) => mix(mix(c.low, c.high, 0.4), c.leaf || c.low, c.leaf ? c.much * 0.5 : 0);
export function coatAt(world, o, out) {
  const C = coatsOf(world), a = C && C[o.bio]; if (!a) return null; const b = o.bio2 && C[o.bio2]; if (!b) return a; const k = o.edge * 0.5;
  for (const q of ['low', 'high', 'leaf']) { const u = a[q] || a.low, v = b[q] || b.low, w = out[q] || (out[q] = [0, 0, 0]); for (let i = 0; i < 3; i++) w[i] = u[i] + (v[i] - u[i]) * k; } out.much = a.much + (b.much - a.much) * k; if (!a.leaf) out.leaf = null; return out;
}
