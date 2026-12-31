// The Skull at the far shore of the lake: one walks in at its mouth and on through it, and the lake runs from its eye. Deep behind the eyes glows black amber, the only light down here that nobody brought.
import { mix } from '../../../core/color.js';
import { boneOf } from './row.js';
import { skullMesh, SK } from './bones.js';
import { amber } from './decor.js';

export function raise(b, r, { k, plan }) {
  const s = plan.skull; if (!s) return null; const bone = boneOf(k.world), black = [0.016, 0.010, 0.006], K = s.k; b.push().rotateY(s.a).scale(K); skullMesh(b, r, bone, black, s.tear);
  const knot = (x, y, z, size, face) => { b.push().translate(x, y, z).rotateY(face); amber(b, r, size, true); b.pop(); }; knot(-s.tear * 0.5, 4.55, -2.3, 0.6, 0); knot(s.tear * 2.2, 1.5, -1.4, 0.5, -s.tear * 1.2); knot(-s.tear * 2.2, 2.6, 0.4, 0.4, s.tear * 1.6); b.pop(); void mix; void SK;
  const S = Math.sin(s.a) * K, C = Math.cos(s.a) * K, L = (x, y, z, v, rad) => [x * C + z * S, y * K, z * C - x * S, v, rad]; return { solids: [], lights: [L(0, 3.1, -1.6, 0.55, 7), L(0.5, 3.6, 5.6, 0.5, 11)], keep: { skull: s } };
}
export const fx = null;
