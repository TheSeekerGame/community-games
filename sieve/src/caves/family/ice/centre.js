// The Eye. It is not built: it is what the wall of the last room lets through (light.js), drawn behind the ice at plan.own.eye. Here only what fell from that wall when it cleared: a few panes on the floor, to both sides, so that the way up to it is open.
import { shift } from '../../../core/color.js';
export function raise(b, r, { hues, plan, R }) {
  const e = plan.own?.eye; if (!e) return null; const c = plan.centre, X = e.nz, Z = -e.nx;
  for (let i = 0; i < 6; i++) { const s = i & 1 ? 1 : -1, d = R + r.range(1.0, 2.3), f = r.range(-1.8, 0.6), x = X * s * d - e.nx * f, z = Z * s * d - e.nz * f, w = r.range(0.4, 0.9), h = r.range(0.2, 0.55); if (Math.hypot(c.x + x - plan.end.x, c.z + z - plan.end.z) > plan.end.r * 0.95) continue; b.push().translate(x, -0.12, z).rotateY(r.next() * 6.28).rotateX(r.sign() * r.range(0.5, 1.25)).rotateZ(r.range(-0.5, 0.5)); b.paint(shift(hues.wall2, { l: r.range(0, 0.12) }), { gloss: 0.9, ao: 0.95 }).box(w, h * 2, r.range(0.12, 0.26), { bevel: 0.05 }); b.pop(); }
  return {};
}
export const fx = null;
