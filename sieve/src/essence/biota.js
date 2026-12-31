// Which plant belongs to which biome (planet/biomes.js), on living planets of generation 1. Called by ecology.js last of all, so that every plant of its list keeps its name.
//   settle(world, out, { spec, beast, at, nat })      gives those already in the list their places and adds new ones, with draws of their own
// Each biome has one ruler (80% of what is large there), a companion (15%), a surprise (5%), and something it has not. How they stand: spec.niche.law (planet/stands.js).
// What grows by the water, under it, on cliffs, at the rim of woods or behind a veil has a place already and is left alone.
import { Rng } from '../core/hash.js';
import { mix, shift } from '../core/color.js';
import { clamp } from '../core/math.js';
import { biomesOf } from '../planet/biomes.js';
import { coatsOf } from '../planet/coats.js';

// how the large ones of a biome stand: how many on a hectare where they stand thickest, how far apart (m), the size of their clumps (m) and how strong these are
const WOODS = { tall: [175, 3.9, 44, 0.4], glades: [92, 5, 74, 0.97], snow: [165, 3.3, 40, 0.55], giant: [5, 26, 120, 0.3], burnt: [80, 4.4, 50, 0.5], lantern: [44, 7, 60, 0.7] };
const OPEN = { grass: [90, 0.9], fen: [30, 0.85], thorn: [60, 0.5], heath: [24, 0.6], moss: [22, 0.5], bloom: [60, 0.6] };      // the same for what is lower: size of clumps, how strong
export const HAUNT = {      // which animals like it where, and how lively a place is at all
  tall: { all: 0.8, grazer: 0.5, critter: 0.9, drifter: 1.6, stalker: 1.6, giant: 0.5 }, glades: { all: 1.1, grazer: 1.2, critter: 1, drifter: 1, stalker: 0.8, giant: 1 }, grass: { all: 1.35, grazer: 2.4, critter: 0.5, drifter: 0.4, stalker: 0.5, giant: 1.4 },
  fen: { all: 0.9, grazer: 0.7, critter: 0.6, drifter: 2.2, stalker: 0.8, giant: 0.8 }, thorn: { all: 1.3, grazer: 0.4, critter: 2.6, drifter: 0.3, stalker: 0.9, giant: 0.6 }, heath: { all: 0.9, grazer: 1.3, critter: 1.2, drifter: 0.5, stalker: 0.4, giant: 1.2 }, snow: { all: 0.55, grazer: 0.8, critter: 0.4, drifter: 0.7, stalker: 1.8, giant: 0.8 },
  moss: { all: 0.5, grazer: 0.4, critter: 0.6, drifter: 1.6, stalker: 0.4 }, giant: { all: 0.8, grazer: 0.6, critter: 1.2, drifter: 1.2, stalker: 0.6 }, bloom: { all: 1, grazer: 0.6, critter: 1.6, drifter: 1, stalker: 0.2 }, burnt: { all: 0.3, grazer: 0.4, critter: 0.8, drifter: 0.3, stalker: 1 }, lantern: { all: 0.9, grazer: 0.2, critter: 0.6, drifter: 2.4, stalker: 1 },
};

export function settle(w, out, { spec, beast, at, nat }) {
  const L = biomesOf(w); if (!L.length) return out; const p = w.pal, coat = coatsOf(w), F = out.flora, [t0, t1, t2] = nat, r = new Rng(w.seed, 'biota'), big = L.filter((b) => b.role === 'large').map((b) => b.id), has = (id) => L.some((b) => b.id === id), woods = big.filter((id) => WOODS[id]), alive = clamp(0.45 + w.life, 0.6, 1.15), wide = { wet: [0, 2], high: [0, 1] };
  const plain = (s) => s.veil < 0 && !s.niche.under && !s.niche.shore && !s.niche.at, old = F.filter(plain), trees = old.filter((s) => s.role === 'tree'), giants = old.filter((s) => s.role === 'giant');
  const lie = (s, bio, law) => { s.bio = bio; s.niche.wet = wide.wet; s.niche.high = law.high || [0, 1]; s.niche.law = { seed: s.id % 9973, by: 0, age: 0, ...law }; if (law.slope) s.niche.slope = law.slope; return s; };
  const made = (role, tone, o, bio, law, per, colors) => { const s = spec(role, tone, { ...wide, slope: 0.6, take: false, glows: 0, ...o }); lie(s, bio, law); s.per = per; if (colors) Object.assign(s.colors, colors); F.push(s); return s; };
  const wood = (s, id, rank) => {      // rank 0 the ruler, 1 the companion, 2 the surprise
    const [n, gap, len, much] = WOODS[id]; lie(s, { ...(s.bio || {}), [id]: 1 }, { age: 1, clump: [len, much], gap: rank < 2 ? gap : gap * 1.6, ...(rank ? { patch: [rank === 1 ? 130 : 90, 0.52] } : {}), high: [0, id === 'snow' ? 1.05 : 0.9] }); if (s.niche.slope > 0.21) s.niche.slope = Math.max(s.niche.slope, 0.45); s.per = n * alive * [0.8, 0.46, 0.3][rank]; s.niche.law.rank = rank; return s; };

  // ---- the woods. The first tree rules the Tall wood, the second the Glades, the snow has one of its own
  at(900); const crew = Object.fromEntries(woods.map((id) => [id, []])), free = trees.slice(), size = (s, a, b) => { s.size = r.range(a, b); return s; };
  const FREE = ['umbrella', 'tiers', 'weeping', 'arms', 'crook', 'tower', 'pagoda', 'palm', 'bolt', 'fiddle', 'globe', 'bottle', 'fan', 'clouds', 'mobile'], used = new Set(trees.map((s) => s.kin)), other = () => { let k; do k = r.pick(FREE); while (used.has(k)); used.add(k); return k; };
  const fresh = (tone, kin, sz, colors, bio, law = {}) => made('tree', tone, { kin, size: sz }, bio, law, 1, colors);
  const leaves = (c, d) => ({ a: shift(c, { l: -0.05, h: r.range(-0.12, 0.12) }), b: shift(d, { l: 0.03, h: r.range(-0.12, 0.12) }) });
  if (crew.tall) crew.tall.push(size(free.shift() || fresh(t0, other(), [16, 24], leaves(p.f0, p.f1), {}), 16, 25)); if (crew.glades) crew.glades.push(size(free.shift() || fresh(t1, other(), [7, 11], leaves(p.f1, p.f2), {}), 6.5, 11));
  if (crew.snow) crew.snow.push(fresh(t2, 'spire', [9, 16], { a: shift(mix(p.f0, p.bark, 0.45), { l: -0.16, c: 0.7 }), b: shift(mix(p.f0, p.bark, 0.25), { l: -0.1, c: 0.7 }), bark: shift(p.bark, { l: -0.1 }) }, {}));
  if (crew.snow) { const s = crew.snow[0]; s.organ = r.pick(['plume', 'pad', 'spikes']); }
  for (let i = 0; free.length; i++) crew[woods[i % woods.length]].push(free.shift());
  for (const id of woods) { const C = crew[id]; if (C.length < 2) C.push(id === 'snow' ? fresh(t1, r.pick(['bolt', 'flag', 'arms']), [4, 7], { a: shift(p.f2, { l: -0.06, c: 0.7 }), b: p.f2 }, {}) : fresh(id === 'tall' ? t1 : t2, other(), id === 'tall' ? [9, 14] : [4, 7], leaves(p.f2, p.f1), {})); C.slice(0, 3).forEach((s, i) => { if (i && trees.includes(s)) s.size = Math.min(s.size, C[0].size * 1.1); wood(s, id, i); }); C.slice(3).forEach((s) => wood(s, id, 2)); }
  // giants: in their grove, and now and then one over a wood or over the glades
  if (has('giant') && !giants.length) giants.push(made('giant', t1, { kin: r.pick(['umbrella', 'tiers', 'tower', 'clouds', 'palm']), size: [38, 60] }, {}, {}, 1, leaves(p.f0, p.f1)), );
  giants.forEach((s, i) => { const home = woods[(woods.length > 1 ? i + 1 : i) % woods.length]; lie(s, { [home]: i ? 0.05 : 0.09, ...(has('giant') ? { giant: i ? 0.25 : 1 } : {}) }, { age: 0.3, gap: 30, patch: [420, 0.3] }); s.per = has('giant') ? 4.6 : 0.5; if (!has('giant')) s.bio[home] = 1; });

  // ---- what stood low before finds its place: under the trees, in the open, on wet ground
  const share = (order, k = 1) => { const o = {}, l = order.filter((id) => big.includes(id)); (l.length ? l : big).slice(0, k).forEach((id) => { o[id] = 1; }); return o; }, low = (id, o = {}) => ({ clump: OPEN[id] || [WOODS[id][2], WOODS[id][3]], ...o }), first = (b) => Object.keys(b)[0], taken = {};
  const among = (order) => { const l = order.filter((id) => big.includes(id)).sort((a, b) => (taken[a] || 0) - (taken[b] || 0) || order.indexOf(a) - order.indexOf(b)), id = l[0] || big[0]; taken[id] = (taken[id] || 0) + 1; return { [id]: 1 }; };
  for (const s of old) {
    if (s.role === 'tree' || s.role === 'giant') continue; let b;
    if (s.role === 'tuft') { s.bio = null; delete s.bio; continue; }
    if (s.kin === 'parasols' || s.kin === 'bowl') { b = share(['tall', 'glades', 'snow']); lie(s, b, { ...low(first(b)), by: 1, under: 1, patch: [70, 0.42] }); }
    else if (s.kin === 'log') { b = share(['tall', 'snow', 'glades'], 2); if (has('burnt')) b.burnt = 1; lie(s, b, { age: 0, under: 1 }); s.niche.slope = 0.2; }
    else if (s.kin === 'drift') { b = share(['grass', 'glades', 'heath', 'thorn']); if (has('bloom')) b.bloom = 1; lie(s, b, { ...low(first(b)), patch: [38, 0.6] }); }
    else if (s.scenery) { b = among(['heath', 'glades', 'thorn', 'fen']); lie(s, b, { ...low(first(b)), patch: [50, 0.55] }); }
    else if (s.role === 'fungus') { b = among(['tall', 'fen', 'snow', 'glades']); lie(s, b, { ...low(first(b)), by: 1, patch: [60, 0.45] }); }
    else if (s.role === 'shrub') { b = among(['glades', 'heath', 'thorn', 'fen', 'snow', 'tall']); lie(s, b, { ...low(first(b)), by: first(b) === 'glades' ? -1 : 0, patch: [90, 0.4] }); }
    else { b = among(['glades', 'grass', 'heath', 'thorn', 'fen']); lie(s, b, { ...low(first(b)), by: -1, patch: [54, 0.48] }); }
  }
  const grass = old.find((s) => s.role === 'tuft'); if (grass && (has('glades') || !has('grass'))) { const c = coat[has('glades') ? 'glades' : big.find((id) => !WOODS[id]) || big[0]]; grass.colors.a = mix(grass.colors.a, c.leaf, 0.45); grass.colors.b = mix(grass.colors.b, shift(c.leaf, { l: 0.08 }), 0.45); }

  // ---- what is new: the rulers of the open land first, then what each wood and pocket still wants
  at(940); const C = (id) => coat[id].leaf, tint = (c, k = 0) => ({ a: shift(c, { l: -0.06 + k }), b: shift(c, { l: 0.07 + k, c: 1.05 }) });
  if (has('grass')) { const s = made('tuft', t0, { size: [0.75, 1.05], slope: 0.7 }, { grass: 1 }, {}, 500, tint(mix(C('grass'), p.sand, 0.25), 0.02)); s.high = true; made('flower', t2, { size: [0.9, 1.3], take: true }, { grass: 1 }, { ...low('grass'), patch: [70, 0.55] }, 90, { glow: p.accent2 }); made('shrub', t1, { kin: 'mound', size: [1.2, 2], take: true }, { grass: 1 }, { patch: [60, 0.68] }, 22, tint(p.f2)); }
  at(950); if (has('fen')) { const c = C('fen'); made('reed', t1, { size: [1.6, 2.9], take: true, slope: 0.4 }, { fen: 1 }, { clump: [26, 0.9], age: 0.4 }, 560, tint(mix(c, p.f1, 0.3))); made('shrub', t2, { kin: r.pick(['rings', 'spools', 'lanterns']), size: [2.2, 4], slope: 0.4 }, { fen: 1 }, { clump: [26, 0.8], by: -1, patch: [80, 0.5] }, 60, tint(mix(p.f2, p.water, 0.3), 0.03)); made('fungus', t0, { size: [0.4, 0.9], take: true, glows: 0.6 }, { fen: 1 }, { clump: [26, 0.8], by: -1, patch: [40, 0.55] }, 70); }
  at(960); if (has('thorn')) { const c = mix(p.f2, p.bark, 0.3); made('shrub', t2, { kin: 'mound', size: [0.9, 1.7], take: true, slope: 0.7 }, { thorn: 1 }, { stripe: 0.93, gap: 2.4 }, 230, tint(c)); made('shrub', t0, { kin: r.pick(['arms', 'paddles', 'bolt']), size: [2, 3.6], take: true }, { thorn: 1 }, { patch: [110, 0.52], gap: 6 }, 30, tint(mix(p.f0, p.sand, 0.35))); made('tree', t1, { kin: r.pick(['umbrella', 'flag', 'palm', 'arms']), size: [5, 8.5], slope: 0.4 }, { thorn: 1 }, { lead: 1, gap: 6, age: 0.5 }, 70, tint(p.f1, -0.02)); }
  at(970); if (has('heath')) { const c = mix(p.f2, p.accent2, 0.55); made('shrub', t2, { kin: 'mound', size: [0.4, 0.75], take: true, slope: 0.8 }, { heath: 1 }, { clump: [24, 0.6] }, 520, tint(c)); made('shrub', t1, { kin: 'spindles', size: [0.8, 1.5] }, { heath: 1 }, { clump: [24, 0.75], by: -1, patch: [70, 0.55] }, 130, tint(mix(p.f2, p.sand, 0.4))); made('flower', t0, { size: [0.35, 0.6], take: true }, { heath: 1 }, { patch: [46, 0.6] }, 150); }
  at(980); if (has('tall')) made('shrub', t1, { kin: 'rosette', size: [0.8, 1.5], take: true, slope: 0.7 }, { tall: 1 }, { clump: [44, 0.5], under: 1, patch: [60, 0.38] }, 170, tint(shift(p.f0, { l: -0.02 })));
  if (has('glades')) made('flower', t0, { size: [0.4, 0.8], take: true }, { glades: 1 }, { clump: [74, 0.9], by: -1, patch: [44, 0.52] }, 190);
  if (has('snow')) made('shrub', t0, { kin: 'huddle', size: [0.9, 1.7], glows: 0.4, take: true }, { snow: 1 }, { clump: [36, 0.6], by: -1, patch: [70, 0.6] }, 40, tint(mix(p.f2, p.snow, 0.35)));
  at(990); if (has('moss')) { made('shrub', t0, { kin: 'huddle', size: [0.7, 1.5], take: true, slope: 0.9 }, { moss: 1 }, { clump: [22, 0.5] }, 210, tint(shift(p.f0, { c: 1.2, l: 0.04 }))); made('fungus', t1, { size: [0.3, 0.8], take: true }, { moss: 1 }, { patch: [30, 0.5] }, 90); }
  if (has('giant')) made('shrub', t2, { kin: 'bowl', size: [1.4, 2.6], take: true }, { giant: 1 }, { patch: [50, 0.4] }, 90, tint(p.f0, 0.03));
  if (has('bloom')) { const s = made('flower', t2, { kin: 'drift', size: [0.5, 0.75] }, { bloom: 1 }, { patch: [26, 0.12] }, 1500); s.colors.glow = shift(p.accent, { l: 0.05 }); s.colors.b = mix(p.accent, s.colors.b, 0.25); made('flower', t0, { size: [0.6, 1], take: true }, { bloom: 1 }, { patch: [40, 0.45] }, 130, { glow: p.accent }); }
  at(1000); if (has('burnt')) { const c = shift(p.bark, { l: -0.2, c: 0.3 }), s = made('tree', t0, { kin: r.pick(['bolt', 'arms', 'crook', 'umbrella']), size: [8, 15] }, { burnt: 1 }, {}, 1, { a: c, b: shift(c, { l: 0.05 }), bark: c }); wood(s, 'burnt', 0); s.bare = true; s.per = WOODS.burnt[0]; made('shrub', t1, { kin: 'fountain', size: [0.5, 1.1], take: true }, { burnt: 1 }, { patch: [46, 0.5] }, 210, tint(shift(p.f1, { l: 0.08, c: 1.3 }))); }
  if (has('lantern')) { const s = made('tree', t2, { kin: r.pick(['weeping', 'globe', 'mobile', 'crook']), size: [7, 13], glows: 1 }, { lantern: 1 }, {}, 1, { a: shift(mix(p.f0, p.bark, 0.5), { l: -0.1 }), b: mix(p.f1, p.accent, 0.5), glow: p.accent }); wood(s, 'lantern', 0); made('fungus', t0, { size: [1.6, 4.5], glows: 1, take: true, slope: 0.5 }, { lantern: 1 }, { clump: [60, 0.6], patch: [40, 0.4] }, 80, { b: mix(p.accent, p.accent2, 0.4), glow: p.accent }); made('flower', t1, { size: [0.4, 0.9], glows: 1, take: true }, { lantern: 1 }, { patch: [36, 0.45] }, 170, { glow: p.accent2 }); }

  // the surprise of each wood: one in twenty, and of another kind and colour
  at(1010); for (const id of woods) { const C = crew[id]; if (C.length > 2) continue; const big0 = C[0].size, s = fresh(t2, other(), [big0 * 0.55, big0 * 0.8], leaves(mix(p.accent2, p.f2, 0.45), mix(p.accent, p.f1, 0.4)), {}); C.push(s); wood(s, id, 2); }

  // ---- animals: each kind has one biome where it is at home and is a guest in the others
  const homes = {}; for (const s of out.fauna) if (s.veil < 0 && !s.swarm && !s.aloft && HAUNT.tall[s.role] !== undefined) { const like = big.slice().sort((a, b) => HAUNT[b][s.role] - HAUNT[a][s.role]), n = homes[s.role] = (homes[s.role] ?? -1) + 1, home = like[n % like.length]; s.bio = {}; for (const b of L) s.bio[b.id] = (HAUNT[b.id][s.role] || 0.5) * (b.id === home ? 1 : 0.22); s.home = home; }
  return out;
}
