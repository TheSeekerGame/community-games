// The parts of a cave that do something to whoever is there. Pure.
//   zone { x, z, r, y0, y1 } a round place, or { a, b, r, h } along a way, and what it does: slip 0..1, slide (loose ground runs down under one's feet: m/s times how steep it is), push [x, y, z] m/s in the cave's own axes, lift m/s up, grip (radians one can climb), harm (suit shield a second, 0..1 of it)
//   within(zone, x, y, z) -> 0 outside .. 1 inside, soft over its last meter         porch(plan, x, y, z) -> 0..1: the way in and the first room, where nothing may do anything to anybody
import { clamp, lerp } from '../core/math.js';
const soft = (d) => clamp(d, 0, 1);
export function within(o, x, y, z) {
  if (o.a) { const dx = o.b.x - o.a.x, dz = o.b.z - o.a.z, t = clamp(((x - o.a.x) * dx + (z - o.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), f = lerp(o.a.y, o.b.y, t); return soft(o.r - Math.hypot(x - o.a.x - dx * t, z - o.a.z - dz * t)) * soft(y - f + 3) * soft(f + (o.h || 6) - y); }
  return soft(o.r - Math.hypot(x - o.x, z - o.z)) * soft(y - (o.y0 ?? -1e9)) * soft((o.y1 ?? 1e9) - y);
}
const pad = { a: null, b: null, r: 0, h: 0 };
export function porch(plan, x, y, z) {
  const q = plan.first; let k = soft(q.r + 1.5 - Math.hypot(x - q.x, z - q.z)) * soft(y - q.y + 3) * soft(q.y + q.h + 1 - y); if (z < 2) return 1;
  for (let i = 0; i < 4 && k < 1; i++) { const w = plan.ways[i]; if (!w) break; pad.a = w.a; pad.b = w.b; pad.r = w.r + 1.5; pad.h = w.h + 1; k = Math.max(k, within(pad, x, y, z)); } return k;      // the first four ways lead from the mouth into it
}
