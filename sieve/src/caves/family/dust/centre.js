// The one thing at the end that one remembers: the great wall, hundreds of niches, all of them empty but one. What stands in that one is taken like any find: `odd` (decor.js).
//   raise(b, r, at) -> { solids, lights }      fx: nothing glows here      see README.md
import { facing } from './wall.js';
import { stoneOf } from './decor.js';

export function raise(b, r, { k, plan }) {
  const w = plan.walls.find((o) => o.great); if (!w) return {}; const L = facing(k, w, r, stoneOf(k)), c = plan.centre; void b;
  // the full one: within reach, and before the place one is led to
  let best = null, m = 1e9; for (const q of L) { if (q.high < 1.55 || q.high > 2.5) continue; const d = Math.abs(Math.hypot(q.x - c.x, q.z - c.z) - 3) + r.range(0, 5); if (d < m) { m = d; best = q; } } if (best && k.spots.odd) k.spots.odd.push({ x: best.x, y: best.y, z: best.z, s: 1, yaw: best.yaw }); k.odd = best; return {};
}
export const fx = null;
