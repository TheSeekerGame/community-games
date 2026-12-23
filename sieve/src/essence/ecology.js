// What lives on a world: plain specs, pure functions of the world's genome. Generators in
// src/life turn a spec into a body; the scatter in src/planet decides where it stands.
import { Rng, hash2, hash3 } from '../core/hash.js';
import { mix, shift, scale, toLab } from '../core/color.js';
import { clamp, lerp } from '../core/math.js';
import { MUL, TINT, N, STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from './tones.js';
import { cross, pure } from './essence.js';

// role: how it is built and used. size: typical height in meters. per: how many on a hectare (100 x 100 m) where it is happy.
const ROLE = {
  tree: { size: [7, 22], per: [16, 62] }, giant: { size: [32, 78], per: [0.25, 0.9] }, shrub: { size: [0.7, 2.6], per: [50, 180] },
  flower: { size: [0.25, 0.9], per: [60, 260] }, fungus: { size: [0.3, 5], per: [12, 90] }, tuft: { size: [0.25, 0.8], per: [250, 700] },
  reed: { size: [1.2, 3.2], per: [200, 500] }, kelp: { size: [1.5, 9], per: [60, 200] }, crystal: { size: [0.5, 4.5], per: [3, 16] }, stone: { size: [0.4, 5], per: [8, 40] },
};

// how much of it lies on the plains, and how much in the mountains, beside what `per` says (terrain.js rocky). Loose stone is never far
export const GEO = { stone: [0.4, 2.2], crystal: [0.35, 2.4], ore: [0.3, 3.2], loose: [0.7, 1.6] };

// One must be able to see them: those that graze in the open stand apart from the ground and the leaves around them (what stalks does not)
function apart(body, p) {
  const around = [p.g0, p.g1, p.f0, p.f1, p.f2, p.sand].filter(Boolean).map(toLab), far = (c) => { const a = toLab(c); return Math.min(...around.map((b) => Math.hypot(a[0] - b[0], 2.2 * (a[1] - b[1]), 2.2 * (a[2] - b[2])))); };      // another hue tells more than another lightness
  let best = body, most = far(body); if (most >= 0.24) return body;
  for (const c of [mix(body, p.accent, 0.6), mix(body, p.accent, 0.8), mix(body, p.accent2, 0.6), shift(body, { l: 0.24, c: 0.9 }), shift(body, { l: -0.14 })]) { const d = far(c); if (d > most + 0.02) { best = c; most = d; } }
  return best;
}

export function ecologyOf(w) {
  if (w.kind === 'silent' || w.kind === 'one') return { flora: [], minerals: [], fauna: [], fish: [], singular: null, veils: [] };
  const r = new Rng(w.seed, 'ecology'), base = w.essence, out = { flora: [], minerals: [], fauna: [], fish: [], singular: null, veils: [] };
  const nat = w.nature.length ? w.nature : [STILL], [t0, t1 = t0, t2 = t1] = nat, p = w.pal, dark = w.kind === 'dark', moon = w.kind === 'moon';
  let k = 0;
  const essence = (tone, tag) => cross(base, { seed: hash3(w.seed, tag, tone), chord: pure(tone) }, tone < 0 ? 0 : 0.45, 0.35);
  const spec = (role, tone, o = {}) => {
    const id = hash3(w.seed, 0x0f10a, ++k), q = new Rng(id), e = essence(tone, k), R = ROLE[role], veil = o.veil ?? -1;
    const jit = () => ({ h: q.gauss() * 0.22, l: q.gauss() * 0.05, c: q.range(0.85, 1.15) });
    let a = shift(q.chance(0.65) ? p.f0 : p.f2, jit()), b = shift(q.chance(0.7) ? p.f1 : p.f2, jit()), glow = shift(p.accent, { h: q.gauss() * 0.2 });
    if (veil >= 0) { a = mix(a, shift(TINT[veil], jit()), 0.55); b = mix(b, shift(TINT[veil], { l: 0.1 }), 0.7); glow = mix(glow, shift(TINT[veil], { l: 0.12, c: 1.3 }), 0.75); }
    const s = o.size || R.size, u = q.next();
    return { id, seed: id, chord: e.chord, tone, role, veil, ...(o.ore ? { ore: true } : o.loose ? { loose: true } : {}), size: lerp(s[0], s[1], role === 'fungus' || role === 'crystal' ? u * u : u), per: lerp(R.per[0], R.per[1], q.next()) * clamp(0.35 + w.life, 0.3, 1.25) * (o.per ?? 1),
      take: o.take ?? ['flower', 'fungus', 'shrub', 'crystal', 'kelp'].includes(role), glows: o.glows ?? (veil >= 0 ? 1 : q.chance(0.22) ? 0.6 : 0),      // glow at night, 0..1
      colors: { a, b, bark: shift(p.bark, jit()), glow },
      // where it is happy: wetness and height bands (0..1 of the world's own range), steepest slope, how patchy, which patches
      niche: { wet: o.wet ?? [clamp(q.range(-0.2, 0.5), 0, 1), q.range(0.6, 1.2)], high: o.high ?? [0, q.range(0.45, 0.9)], slope: o.slope ?? q.range(0.35, 0.7), patch: o.patch ?? q.range(0.25, 0.75), scale: q.range(120, 520), shore: !!o.shore, under: !!o.under, deep: o.deep || 26, ...(o.geo ? { geo: o.geo } : {}) } };
  };
  if (!moon) {
    const F = out.flora;
    if (!dark) {
      if (w.life > 0.22) { F.push(spec('tree', t0, { patch: 0.45 })); if (w.life > 0.4) F.push(spec('tree', t1, { patch: 0.62 })); }
      if (w.life > 0.3 && r.chance(0.62)) F.push(spec('giant', r.pick([t0, t1, t2]), { patch: 0.4 }));
      F.push(spec('shrub', t1), spec('tuft', t0, { patch: 0.25 })); if (w.life > 0.35) F.push(spec(r.chance(0.5) ? 'shrub' : 'fungus', t2));
      F.push(spec('flower', t2), spec(w.wet > 0.5 || r.chance(0.4) ? 'fungus' : 'flower', t1, { per: 0.7 }));
      if (w.land.sea !== null) F.push(spec('reed', TIDE, { shore: true, patch: 0.45 }), spec('kelp', t1, { under: true }));
    } else F.push(spec('fungus', t0, { per: 0.5 }), spec('flower', t1, { per: 0.3 }));
    // the veils: each nature here has life of its own, seen only by someone who has it too; and one more, made of the first two
    const veils = [...new Set([...nat.slice(0, 4), MUL[t0][t1]])]; out.veils = veils;
    for (const v of veils) F.push(spec('flower', v, { veil: v, per: 0.55, wet: [0, 1.3], high: [0, 1.1] }), spec(r.pick(['giant', 'tree', 'fungus', 'tree']), v, { veil: v, per: 0.4, patch: 0.7, wet: [0, 1.3], high: [0, 0.95] }));
    out.minerals.push(spec('stone', t0, { wet: [0, 1.3], high: [0, 1.3], slope: 1.1, geo: GEO.stone }), spec('crystal', t1, { wet: [0, 1.3], high: [0, 1.3], slope: 1.0, patch: 0.75, geo: GEO.crystal }));
    if (veils.length) out.minerals.push(spec('crystal', veils[veils.length - 1], { veil: veils[veils.length - 1], wet: [0, 1.3], high: [0, 1.3], slope: 1.0, patch: 0.7 }));
  } else out.minerals.push(spec('stone', STILL, { wet: [0, 2], high: [0, 2], slope: 1.2 }), spec('crystal', t0, { wet: [0, 2], high: [0, 2], slope: 1.2, patch: 0.8 }));

  // ---- creatures
  const beast = (role, tone, o = {}) => {
    const id = hash3(w.seed, 0xfa03a, ++k), q = new Rng(id), e = essence(tone, k), veil = o.veil ?? -1;
    const size = { critter: q.range(0.18, 0.6), grazer: q.range(1.3, 3.2), stalker: q.range(1.2, 2.8), flyer: q.range(0.4, 2.4), drifter: q.range(1.2, 7), giant: q.range(22, 60), fish: q.range(0.2, 1.1), leviathan: q.range(9, 30) }[role];
    let body = veil >= 0 ? mix(shift(p.rock, { l: 0.1 }), TINT[veil], 0.5) : shift(q.pick([p.rock, p.bark, p.g1, p.f0]), { h: q.gauss() * 0.2, l: q.gauss() * 0.07 });
    if (veil < 0 && (role === 'grazer' || role === 'critter')) body = apart(body, p);
    return { id, seed: id, chord: e.chord, tone, role, veil, size, medium: role === 'flyer' || role === 'drifter' ? 'air' : role === 'fish' || role === 'leviathan' ? 'water' : 'ground',
      temper: o.temper ?? q.pick(role === 'stalker' ? ['hunter', 'hunter', 'proud'] : role === 'giant' || role === 'leviathan' ? ['calm'] : ['calm', 'shy', 'shy', 'curious', 'proud']), herd: { critter: [2, 7], grazer: [1, 9], stalker: [1, 2], flyer: [3, 24], drifter: [1, 6], giant: [1, 2], fish: [2, 12], leviathan: [1, 1] }[role],
      night: q.chance(0.3), glows: veil >= 0 ? 0.8 : q.chance(0.3) ? 0.5 : 0, colors: { body, belly: shift(body, { l: 0.12, c: 0.8 }), mark: shift(veil >= 0 ? TINT[veil] : q.pick([p.accent2, p.f1, p.sand]), { h: q.gauss() * 0.2 }), glow: veil >= 0 ? shift(TINT[veil], { l: 0.12, c: 1.3 }) : p.accent } };
  };
  if (!moon) {
    const B = out.fauna;
    if (!dark) {
      B.push(beast('grazer', t0)); if (w.life > 0.3) B.push(beast('critter', t1)); if (w.life > 0.45) B.push(beast('grazer', t1)); if (w.life > 0.25 && r.chance(0.75)) B.push(beast('flyer', t2));
      if (r.chance(0.45)) B.push(beast('drifter', r.pick([t1, t2]))); if (r.chance(0.32 + w.chord[SPARK] * 0.4)) B.push(beast('stalker', t1)); if (r.chance(0.42)) B.push(beast('giant', t0));
    } else { B.push(beast('drifter', t0)); if (r.chance(0.5)) B.push(beast('giant', t1)); }
    for (const v of out.veils.slice(0, 3)) B.push(beast(r.pick(['grazer', 'drifter', 'critter', 'flyer']), v, { veil: v }));
    if (w.land.sea !== null) { for (let i = 0, m = 2 + r.int(0, 2); i < m; i++) out.fish.push(beast('fish', nat[i % nat.length])); for (const v of out.veils.slice(0, 3)) out.fish.push(beast('fish', v, { veil: v })); if (r.chance(0.35)) B.push(beast('leviathan', TIDE)); }
    out.singular = { ...beast(r.pick(['grazer', 'drifter', 'stalker', 'grazer']), MUL[t0][t1], { temper: 'proud' }), singular: true, glows: 1 }; out.singular.size *= r.range(1.3, 2.4); out.singular.herd = [1, 1];
    // the bed of the sea is a garden too. Last, so that nothing above changes its name
    if (w.land.sea !== null) {
      const v = out.veils[0], S = { under: true, slope: 1.0 }; out.flora.push(spec('fungus', t1, { ...S, per: 1.1, glows: 0.7, deep: 60 }), spec('flower', t2, { ...S, per: 0.8, glows: 0.9, deep: 45 }), spec('reed', t0, { ...S, per: 0.7, take: true }), spec(r.chance(0.5) ? 'fungus' : 'shrub', TIDE, { ...S, per: 0.8, take: true, deep: 40 }));
      if (v !== undefined) out.flora.push(spec('flower', v, { ...S, veil: v, per: 0.5, deep: 60 })); out.minerals.push(spec('crystal', TIDE, { ...S, per: 1.2, glows: 0.8, deep: 70 }), spec('stone', t0, { ...S, per: 0.8, deep: 70 }));
    }
  }
  // something for the hands: loose stones, and veins of metal. After everything else, so that nothing else changes its name
  const bare = { wet: [0, 2], high: [0, 2], slope: 1.1 }; out.minerals.push(spec('stone', t0, { ...bare, size: [0.45, 0.95], per: 1.1, patch: 0.3, loose: true, geo: GEO.loose }), spec('stone', t1, { ...bare, size: [1.2, 2.2], per: 0.32, patch: 0.55, ore: true, geo: GEO.ore }));
  return out;
}
