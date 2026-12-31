// The mouth of Black Lakes: the cave goes in between ribs. Three pairs of them stand out of the sand, each lower than the one behind it, over a sill of dark rock; and a black trickle has run out over the ground.
import { shift } from '../../../core/color.js';
import { lerp } from '../../../core/math.js';
import { boneOf } from './row.js';
import { rib, ribPath } from './bones.js';

export function stand({ b, r, H, slab, solids, side, world, lip, w0 }) {
  const bone = shift(boneOf(world), { l: 0.03 }), black = [0.02, 0.014, 0.009], a = w0 + 1.3; slab(side * (a + 2.2), lip + 1.2, 3, r.range(4, 5.2), 1.3); slab(-side * (a + 1.8), lip + 1.6, 2.6, r.range(2.8, 3.8), 1.2); slab(side * r.range(-0.5, 0.5), lip + 5.2, 4.2, r.range(3, 4), 1.4); slab(-side * (a + 4.8), lip + 2.6, 2, r.range(1.8, 2.6), 1);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const z = lerp(lip + 1.6, -6.5, i / 3) + r.range(-0.4, 0.4), h = lerp(11.5, 4.6, i / 3) * r.range(0.93, 1.07), f = s * (a + lerp(0.9, 0.5, i / 3) + r.range(0, 0.4)), y = H(f, z), far = s * (a + lerp(3, 1.5, i / 3)), cut = i === 2 && s === side ? 0.5 : 1, P = ribPath([f, y - 1.4, z], [s * lerp(0.5, 1.5, i / 3), y + h, z - 0.8], [far, y + h * 0.52, z - 0.3]), m = Math.round((P.length - 1) * cut), w = lerp(0.52, 0.28, i / 3); rib(b, r, P.slice(0, m + 1), w * (cut < 1 ? 0.9 : 1), { bone, black, line: y + 0.3 }); for (const p of P) if (p[1] < y + 2.4) solids.push({ x: p[0], z: p[2], y0: p[1] - 1.4, y1: p[1] + 0.9, r: w * 0.9 }); }
}
