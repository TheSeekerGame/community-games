// What stands round the mouth, seen from afar: a count of five, as anybody would scratch it into a wall, but in stone and as tall as a house. Four slabs at one distance from each other and a fifth fallen across them; on the other side a low square post.
//   stand(o) -> nothing      see README.md
import { shift } from '../../../core/color.js';
import * as THREE from '../../../three.js';

export function stand({ b, r, H, slab, solids, base, side, w0, lip }) {
  const a = w0 + 1.5, S = -side, gap = 2.15, h = r.range(8.2, 10.5), T = []; for (let i = 0; i < 4; i++) { const x = S * (a + i * gap), z = lip + 0.9 + r.range(-0.12, 0.12), l = h * r.range(0.95, 1.05); slab(x, z, 1.05 * r.range(0.95, 1.05), l, 0.85); T.push([x, z, l]); }
  // the fifth: from the foot of the last to the head of the first
  { const [x0, z0] = T[3], [x1, z1] = T[0], p = [x0 + S * 1.5, H(x0 + S * 1.5, z0 - 0.95) - 1, z0 - 0.95], q = [x1 - S * 0.75, Math.min(H(x1, z1), H(x0, z0)) + h * 0.86, z1 - 0.62], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d), m = new THREE.Matrix4(), Y = new THREE.Vector3(...d).normalize(), Z = new THREE.Vector3(0, 0, 1).addScaledVector(Y, -Y.z).normalize(), X = new THREE.Vector3().crossVectors(Y, Z); m.makeBasis(X, Y, Z); b.push().translate(...p).apply(m).paint(shift(base, { l: 0.03 }), { ao: 1, gloss: 0.05 }).box(0.95, l, 0.6, { bevel: 0.09 }).pop(); solids.push({ x: p[0], z: p[2], y0: p[1] - 2, y1: p[1] + 2.4, r: 0.6 }); }
  slab(-S * (a + 0.5), lip + 0.3, 1.7, r.range(2.4, 3.2), 1.6); slab(-S * (a + 3.4), lip + 1.4, 1.5, r.range(1.2, 1.8), 1.4);
}
