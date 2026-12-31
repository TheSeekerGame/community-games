// What lies and lives on Blackwell. `own` is T.mark (own.js): 0 sand, 0.2 the river's clay, 0.5 gravel, 0.8 and more the black rim and floor of a pool.
// Names come from the order of the calls: what has shipped keeps its place, new things go last.
import { hex, mix, shift } from '../../core/color.js';
export function livesOn(w, kit) {
  const out = kit.base(), [t0, t1, t2] = kit.nat, p = w.pal, r = kit.r, F = out.flora, dry = { wet: [0, 2], high: [0, 2] }, own = (s, a, b) => { s.niche.own = [a, b]; return s; };
  // no loose crystals or stone in the sand: there is none under it
  for (const s of out.minerals) if (!(s.veil >= 0)) s.niche.own = [0.4, 0.62];
  // the giants. Each stands in the sand to another depth
  const bone = (s) => { s.beds = false; s.bone = true; return s; }, lies = { large: true, patch: 0, scale: 700, slope: 0.3 };
  const ribs = bone(kit.relic('bwRibs', t0, { ...lies, size: [27, 35], per: 0.026, own: [0, 0.6] })); ribs.niche.hover = [-ribs.size * 0.34, 0]; const spine = bone(kit.relic('bwSpine', t0, { ...lies, size: [20, 27], per: 0.018, own: [0, 0.6] })); spine.niche.hover = [-spine.size * 0.2, 0]; const skull = bone(kit.relic('bwSkull', t0, { ...lies, size: [17, 22], per: 0.012, own: [0.15, 0.6], slope: 0.2 })); skull.niche.hover = [-skull.size * 0.2, 0]; out.minerals.push(ribs, spine, skull);
  // the matter of this world: seen and named, not taken (universe/types.js fuelOf says the same word)
  const seep = kit.relic('bwSeep', t0, { size: [0.5, 0.7], per: 2.6, own: [0.89, 1], patch: 0, hover: [0.33, 0.4] }); Object.assign(seep, { role: 'residue', fuel: 'residue', find: true, name: 'residue', band: 0 }); seep.colors.a = mix(p.water, p.accent, 0.25); out.minerals.push(seep);
  // thorns along the dry river, and a few in the gravel; the dark lily stands only on the rim of a pool
  const dark = (s, a, b, bark, glow) => { Object.assign(s.colors, { a, b, bark, glow }); return s; };
  F.push(dark(kit.relic('bwThorn', t1, { ...dry, role: 'shrub', take: true, size: [1.5, 2.3], per: 70, own: [0.13, 0.46], patch: 0.42, scale: 45, slope: 0.35 }), mix(p.bark, p.f1, 0.4), mix(p.f1, p.sand, 0.5), p.bark, p.accent), dark(own(kit.spec('shrub', t2, { ...dry, size: [0.6, 1.1], per: 0.5, patch: 0.5, scale: 90, slope: 0.3 }), 0.42, 0.6), p.f1, p.f0, p.bark, p.accent),
    dark(kit.relic('bwLily', t0, { ...dry, role: 'flower', take: true, size: [0.8, 1.15], per: 260, own: [0.58, 0.87], patch: 0.4, scale: 14, slope: 0.4 }), hex('#2C0F1F'), hex('#140A12'), hex('#2B2620'), hex('#8C3A22')));
  F[F.length - 1].glows = 0.6;
  // small runners, out when the sand is cool
  const run = kit.beast('critter', t1); run.night = true; run.herd = [3, 8]; out.fauna.push(run); if (r.chance(0.5)) { const two = kit.beast('critter', t2, { temper: 'curious' }); two.night = true; two.herd = [1, 3]; out.fauna.push(two); }
  return out;
}
