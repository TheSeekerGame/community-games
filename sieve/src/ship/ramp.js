// Where the ramp comes down. The door is a stiff panel on a hinge at the sill; steps slide out of its end, one out of the other,
// until they stand on the ground. So both the angle and the length belong to the place she stands on.
//
//   wayDown(ground) -> { down, total, foot, y }     ground(a): height of the soil in the ship's frame, a meters out from her middle line
//     down: how steep, total: how long, foot: how far out it ends, y: how high it ends there, met: whether it stands on something
//   groundBy(terra, pos, q) -> that ground, for a ship standing at pos and turned by q      .at(a, z): the same anywhere under her, for the legs
import * as THREE from '../three.js';
import { RAMP } from './exterior.js';
import { DOOR } from './hull.js';

export const STEPS = 5, STEEP = 0.75;                            // how many steps can slide out; as steep as it may stand (43 degrees)
const SILL = DOOR.y0, SHORT = RAMP.L + 0.25, LONG = RAMP.L + RAMP.ext * STEPS, FLAT = -0.2;
const end = (down, t, met) => ({ down, total: t, foot: RAMP.x0 + Math.cos(down) * t, y: SILL - Math.sin(down) * t, met });
export function wayDown(ground) {
  let best = null, bs = 1e9, near = null, gap = 1e9;
  for (let i = 0; i <= 38; i++) {
    const down = FLAT + (STEEP - FLAT) * i / 38, c = Math.cos(down), s = Math.sin(down); let t = 0.6, h = 0;
    for (; t <= LONG; t += 0.1) { h = SILL - s * t - ground(RAMP.x0 + c * t); if (h <= 0.03) break; }
    if (t > LONG) { if (h < gap) { gap = h; near = end(down, LONG, false); } continue; }
    if (t < SHORT) continue;                                     // the panel itself would go into the hill
    const score = t + Math.max(0, down - RAMP.down) * 9 + Math.max(0, RAMP.down - down) * 5; if (score < bs) { bs = score; best = end(down, t, true); }
  }
  return best || near || end(FLAT, SHORT, true);
}
const d = new THREE.Vector3(), u = new THREE.Vector3(), g = [0, 0, 0], STEP = 0.4;
export function groundBy(terra, pos, q) {
  u.set(0, 1, 0).applyQuaternion(q); const n = Math.ceil((RAMP.x0 + LONG) / STEP) + 1, H = new Float32Array(n + 1);
  const at = (a, z) => { d.set(-a, 0, z).applyQuaternion(q); for (let i = 0; i < 3; i++) g[i] = pos[i] + d.getComponent(i); const k = (terra.R + terra.altAt(g)) / Math.hypot(g[0], g[1], g[2]); return (g[0] * k - pos[0]) * u.x + (g[1] * k - pos[1]) * u.y + (g[2] * k - pos[2]) * u.z; };
  for (let i = 0; i <= n; i++) H[i] = i * STEP < RAMP.x0 - 0.5 ? 0 : (at(i * STEP, DOOR.zm - 0.3) + at(i * STEP, DOOR.zm + 0.3)) / 2;      // a few dozen looks at the ground, and straight lines between them
  const f = (a) => { const x = Math.min(a / STEP, n - 1), i = Math.floor(x); return H[i] + (H[i + 1] - H[i]) * (x - i); }; f.at = at; return f;
}
