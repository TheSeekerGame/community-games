// What matter looks like, on whatever is built of it: gear, houses, ruins.
//   stuff({ kind, tint } | null, worn) -> { kind, c, dark, pale, glow, gloss, lit }      a colour made fit for a dim world, and its shades. null: the worn one
//   matter(kind, ...colours)      Grained: a Mesher that writes the grain such a colour carries      beamColor(gear)      the light of a cutter
import { Mesher } from '../gfx/kit.js';
import { INK, mix, shift, toLab } from '../core/color.js';

const FEEL = { wood: { gloss: 0.22 }, heart: { gloss: 0.45 }, stone: { gloss: 0.12 }, metal: { gloss: 0.72 }, crystal: { gloss: 0.95, lit: 0.42 }, fibre: { gloss: 0.12 }, kelp: { gloss: 0.6 }, fish: { gloss: 0.75 }, flower: { gloss: 0.15, lit: 0.18 }, fungus: { gloss: 0.1, lit: 0.12 } };
const calm = (c, k) => { const q = toLab(c), l = Math.hypot(q[1], q[2]); return l > k ? shift(c, { c: k / l }) : c; };      // colours of a dim world, not of a toy
const between = (c, a, b) => { const l = toLab(c)[0]; return l < a ? shift(c, { l: a - l }) : l > b ? shift(c, { l: b - l }) : c; };      // never lost in the dark, never plain white
export function stuff(p, worn) {
  if (!p) return { kind: 'old', c: worn, dark: mix(worn, INK.void, 0.45), pale: mix(worn, INK.bone, 0.35), glow: INK.core, gloss: 0.3 };
  const f = FEEL[p.kind] || FEEL.wood, c = calm(between(p.tint || worn, 0.36, f.lit > 0.3 ? 0.74 : 0.62), f.lit > 0.3 ? 0.11 : 0.07);
  return { kind: p.kind, c, dark: between(shift(c, { l: -0.17, c: 0.9 }), 0.2, 0.5), pale: shift(c, { l: 0.12, c: 0.85 }), glow: between(shift(c, { l: 0.18, c: 1.35 }), 0.72, 0.86), ...f };
}
// the colour of a matter carries its grain with it, and a Grained mesh writes it where gfx/materials.js reads it: wood looks like wood on whatever is built of it
const KINDS = ['wood', 'heart', 'stone', 'metal', 'crystal', 'fibre', 'scrap'], coded = (v) => v > 0.18 && v < 0.7;
export const matter = (kind, ...L) => { const k = KINDS.indexOf(kind); for (const c of L) c.grain = k < 0 ? 0 : 0.2 + k * 0.06; return L[0]; };
export class Grained extends Mesher { paint(c, o) { super.paint(c, o); if (c && (c.grain ? !this.b.sway || coded(this.b.sway) : coded(this.b.sway))) this.b = { ...this.b, sway: c.grain || 0 }; return this; } }
// a cutter's light takes on what was paid for it; the first one is pale
export const beamColor = (gear) => (gear?.tints?.[0] ? stuff({ kind: 'metal', tint: gear.tints[0] }, INK.core).glow : mix(INK.core, INK.pale, 0.35));

// goes with its last reader: until ui/, view.js and the ship read gear-model.js themselves
export { gearTool as toolGeometry } from './gear-model.js';
export const SLOTS = { cutter: 'head grip', pocket: 'body spring', rod: 'shaft line', lamp: 'core glass', scanner: 'lens coil', boots: 'sole strap', wing: 'spar skin', bike: 'frame engine seat', scooter: 'shell motor', drive: 'ring core', glove: 'palm thread', cooker: 'plate coil', builder: 'frame core', plating: 'shell lining weave' };
