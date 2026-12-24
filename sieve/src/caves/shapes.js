// The shapes of the deep, for the mesh kit: what grows there, what can be taken, and the bodies of those who live there.
//   lamp(b, r, h, rad, foot, glow, hues)   shard(b, r, h, w, glow, hues)      parts of the large things (decor.js)
//   thing(key, spec) -> geometry      caps reeds glass ore eggs: one of each, about as tall as spec.size, standing on y = 0
//   being(key, spec) -> geometry      sleepers (hangs from y = 0), pillar, ribbon, for the materials in beings.js: `sway` says which part of the body it is
import { Mesher, bezier } from '../gfx/kit.js';
import { Rng } from '../core/hash.js';
import { mix, shift } from '../core/color.js';
import { lerp, TAU } from '../core/math.js';

const bone = [0.60, 0.57, 0.52];
// a cap on a stem, lit from below: its folds hold the light
export function lamp(b, r, h, rad, foot, c, hues) {
  const stem = mix(bone, hues.wall2, 0.35), lean = r.range(-0.12, 0.12) * h, top = h * 0.76, back = mix(shift(hues.wall2, { l: 0.03 }), c, 0.22), n = h > 2.4 ? 12 : 9, ph = r.next() * 9, wob = (a) => 1 + 0.07 * Math.sin(a * 3 + ph) + 0.04 * Math.sin(a * 5 + ph * 2);
  b.paint(stem, { ao: 0.9, gloss: 0.15 }).tube(bezier([0, -0.25, 0], [lean * 0.2, h * 0.3, 0], [lean, h * 0.5, 0], [lean, top + rad * 0.1, 0], 6), [foot * 1.5, foot * 1.05, foot * 0.85, foot * 0.75, foot * 0.75, foot * 0.8, foot * 0.9], { sides: 7, color: (u, v) => mix(stem, c, v * v * 0.5), mat: (u, v) => ({ ao: 0.7 + v * 0.3, glow: v > 0.75 ? 0.25 : 0, gloss: 0.15 }) });
  b.push().translate(lean, top, 0).rotateX(r.range(-0.14, 0.14)).rotateZ(r.range(-0.14, 0.14));
  b.lathe([[rad, 0], [rad * 1.02, rad * 0.10], [rad * 0.86, rad * 0.34], [rad * 0.5, rad * 0.56], [0, rad * 0.66]], { sides: n, warp: (a, q, y) => [q * wob(a), y], color: (u, v) => mix(mix(back, c, 0.5), back, Math.min(1, v * 2.5)), mat: (u, v) => ({ glow: v < 0.1 ? 0.7 : 0.05, ao: 1, gloss: 0.35 }) });      // the back of it
  b.lathe([[foot * 0.8, -rad * 0.05], [rad * 0.45, rad * 0.10], [rad * 0.8, rad * 0.07], [rad, 0]], { sides: n * 2, warp: (a, q, y) => [q * wob(a), y + (Math.round(a / TAU * n * 2) & 1 ? rad * 0.07 : 0) * (q > foot && q < rad * 0.95 ? 1 : 0)], color: (u, v) => mix(c, [1, 1, 1], 0.12), mat: (u, v) => ({ glow: 0.55 + 0.6 * v, ao: 1 }) }); b.pop();      // and the folds under it
}
export function shard(b, r, h, w, c, hues) {
  const s = r.int(5, 6), tip = r.range(0.14, 0.3), t = r.next() * TAU, deep = mix(shift(c, { l: -0.22, c: 0.8 }), hues.wall, 0.25), hi = mix(c, [1, 1, 1], 0.25), jag = Array.from({ length: s }, () => r.range(0.86, 1.14));
  b.lathe([[w * 0.82, -0.2], [w, h * 0.3], [w * 0.86, h * (1 - tip)], [w * 0.08, h]], { sides: s, start: t, warp: (a, q, y) => { const i = Math.round((a - t) / TAU * s) % s; return [q * jag[(i + s) % s], y + (y > h * 0.5 && y < h * 0.95 ? h * 0.06 * (jag[(i * 2 + s) % s] - 1) * 6 : 0)]; }, color: (u, v) => mix(deep, hi, v * 0.75 + 0.12 * Math.sin(u * 18.85)), mat: (u, v) => ({ gloss: 0.9, glow: 0.10 + 0.32 * v, ao: 0.6 + 0.4 * v }) });
}
export function thing(key, spec) {
  const r = new Rng(spec.seed, 'shape'), b = new Mesher(), { a, b: hue, glow, bark } = spec.colors, H = spec.size, hues = { wall: bark, wall2: mix(bark, bone, 0.4) };
  if (key === 'caps') for (let i = 0; i < 3; i++) { const h = H * (i ? r.range(0.4, 0.7) : 1), t = i * 2.3 + r.next(); b.push().translate(i ? Math.sin(t) * H * 0.33 : 0, 0, i ? Math.cos(t) * H * 0.33 : 0); lamp(b, r, h, h * r.range(0.34, 0.46), 0.03 + h * 0.03, glow, hues); b.pop(); }
  if (key === 'reeds') for (let i = 0; i < 6; i++) { const h = H * r.range(0.6, 1), t = i * 1.05 + r.next() * 0.4, l = r.range(0.05, 0.22) * H, d = 0.05 + 0.04 * i / 6, x = Math.sin(t), z = Math.cos(t), P = bezier([x * d, -0.08, z * d], [x * (d + l * 0.1), h * 0.4, z * (d + l * 0.1)], [x * (d + l * 0.5), h * 0.8, z * (d + l * 0.5)], [x * (d + l * 1.5), h * 0.93, z * (d + l * 1.5)], 6); b.paint(mix(bark, a, 0.5), { gloss: 0.4, sway: 0.3 }).tube(P, [0.018, 0.015, 0.013, 0.011, 0.009, 0.008, 0.006], { sides: 3, cap: false, color: (u, v) => mix(bark, glow, v * 0.6), mat: (u, v) => ({ glow: v * 0.35, gloss: 0.4 }) }); for (let j = 3; j <= 6; j++) { const p = P[j]; b.push().translate(p[0], p[1] - 0.02, p[2]).paint(glow, { glow: 1.1 }).ball(0.02 + 0.007 * (j - 2), { detail: 0 }).pop(); } }
  if (key === 'glass') { for (let i = 0; i < 7; i++) { const h = H * (i ? r.range(0.3, 0.72) : 1), t = i * 0.95 + r.range(-0.3, 0.3); b.push().rotateY(t).translate(0, 0, i ? H * 0.11 : 0).rotateX(i ? r.range(0.2, 0.75) : 0.05); shard(b, r, h, h * 0.085 + 0.045, glow, hues); b.pop(); } b.paint(bark, { ao: 0.7 }).push().scale(1, 0.35, 1).ball(H * 0.26, { detail: 1, warp: (v) => 1 + 0.22 * Math.sin(v[0] * 5 + v[2] * 4) }).pop(); }
  // a knot of dark metal, its layers standing open, light in between
  if (key === 'ore') { const n = 6; for (let i = 0; i < n; i++) { const t = i / n * TAU + r.range(-0.2, 0.2), h = H * r.range(0.55, 1), w = H * r.range(0.13, 0.2), P = [0, 0.3, 0.62, 1].map((k) => [Math.sin(t) * H * (0.14 + 0.24 * Math.sin(k * 2.2)), h * k - 0.12, Math.cos(t) * H * (0.14 + 0.24 * Math.sin(k * 2.2))]); b.paint(bark, { gloss: 0.6 }).tube(P, [w, w * 1.05, w * 0.7, w * 0.12], { sides: 5, color: (u, v) => mix(bark, hue, 0.1 + 0.25 * Math.max(0, Math.sin(v * 16))), mat: (u, v) => ({ gloss: 0.7, ao: 0.6 + 0.4 * v }) }); } b.push().translate(0, H * 0.34, 0).scale(1, 1.5, 1).paint(glow, { glow: 0.9, gloss: 0.4 }).ball(H * 0.2, { detail: 1, warp: (v) => 1 + 0.12 * Math.sin(v[1] * 9) }).pop(); }
  if (key === 'eggs') { b.paint(bark, { ao: 0.75 }).lathe([[H * 0.75, -0.06], [H * 0.6, H * 0.12], [H * 0.36, H * 0.1], [0, H * 0.04]], { sides: 11, warp: (t, q, y) => [q * (1 + 0.08 * Math.sin(t * 4)), y], color: (u, v) => mix(mix(bark, [0.2, 0.18, 0.17], 0.55), a, v * 0.4) }); for (let i = 0; i < 5; i++) { const t = i * 1.3 + r.next() * 0.3, d = i ? H * 0.27 : 0, s = H * r.range(0.17, 0.27); b.push().translate(Math.sin(t) * d, H * 0.08 + s * 0.85, Math.cos(t) * d).paint(mix(a, glow, 0.12 * i), { gloss: 0.75, glow: 0.10 }).ball(s, { detail: 1, color: (u, v) => mix(a, glow, 0.15 + 0.3 * Math.abs(Math.sin(v * 12 + i))) }).pop(); } }
  return b.build({ crease: key === 'glass' || key === 'ore' ? 20 : 48 });
}

// parts of a body, in `sway`: 0 it stays; what else it says is told in beings.js
export function being(key, spec) {
  const r = new Rng(spec.seed, 'body'), b = new Mesher(), { body, belly, glow } = spec.colors;
  if (key === 'sleepers') {                                    // a thread, a bud of six long leaves (sway 0.2 at the root .. 1 at the tip) round a bright heart
    b.paint(mix(body, bone, 0.2), { ao: 0.9 }).tube([[0, 0.1, 0], [0, -0.55, 0]], [0.03, 0.022], { sides: 4, cap: false }); b.push().translate(0, -0.55, 0); b.paint(body, { gloss: 0.3 }).lathe([[0, -0.2], [0.10, -0.13], [0.12, -0.02], [0.03, 0.05], [0, 0.06]], { sides: 8 });
    for (let i = 0; i < 6; i++) { const t = i / 6 * TAU, dx = Math.sin(t), dz = Math.cos(t), rows = []; for (let k = 0; k <= 6; k++) { const v = k / 6, w = 0.115 * Math.sin(Math.min(1, v * 1.15 + 0.12) * Math.PI) + 0.006, R = 0.10 + 0.07 * Math.sin(v * Math.PI), y = -0.05 - v * 0.82; rows.push([[dx * R + dz * w, y, dz * R - dx * w], [dx * (R + 0.035), y, dz * (R + 0.035)], [dx * R - dz * w, y, dz * R + dx * w]]); }
      const mat = (u, v) => ({ sway: 0.2 + 0.8 * v, gloss: 0.35, ao: 0.75 + 0.25 * v }); b.grid(rows, { flip: true, color: (u, v) => mix(body, shift(body, { l: 0.09 }), Math.abs(u - 0.5) * 2 * v), mat }); b.grid(rows, { color: (u, v) => mix(belly, glow, 0.35 + 0.5 * v), mat: (u, v) => ({ ...mat(u, v), glow: 0.25 + 0.65 * v }) }); }
    for (let i = 0; i < 5; i++) { const t = i / 5 * TAU + 0.3; b.push().translate(Math.sin(t) * 0.055, -0.27 - (i & 1) * 0.05, Math.cos(t) * 0.055).paint(mix(glow, [1, 1, 1], 0.45), { glow: 1.6 }).ball(0.026, { detail: 1 }).pop(); } b.pop();
  }
  if (key === 'pillar') {                                      // a stone like the others round it (sway 0.05), on six legs (0.2 .. 0.8, by turns) that fold under it; a ring of lights where it is thinnest (0.9)
    const c = spec.stone || body, H = 1.15; b.paint(c, { ao: 0.85, gloss: 0.3, sway: 0.05 }).lathe([[0.06, 0], [0.34, 0.02], [0.4, 0.16], [0.27, H * 0.42], [0.18, H * 0.68], [0.1, H * 0.9], [0.02, H * 1.05]], { sides: 9, warp: (t, q, y) => [q * (1 + 0.1 * Math.sin(t * 3 + y * 4) + 0.05 * Math.sin(t * 7)), y], color: (u, v) => mix(shift(c, { l: -0.03 }), shift(c, { l: 0.09 }), v), mat: () => ({ sway: 0.05, gloss: 0.3, ao: 0.9 }) });
    for (let i = 0; i < 7; i++) { const t = i / 7 * TAU; b.push().translate(Math.sin(t) * 0.225, H * 0.55, Math.cos(t) * 0.225).paint(glow, { glow: 1.4, sway: 0.9 }).ball(0.026, { detail: 0 }).pop(); }
    for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 * TAU, s = Math.sin(t), q = Math.cos(t), mat = { sway: i & 1 ? 0.3 : 0.6, gloss: 0.4, ao: 0.8 }; b.paint(shift(c, { l: -0.07 }), mat).tube([[s * 0.2, 0.08, q * 0.2], [s * 0.58, 0.28, q * 0.58], [s * 0.86, -0.75, q * 0.86]], [0.05, 0.04, 0.014], { sides: 4, mat: () => mat }); }
  }
  if (key === 'ribbon') {                                      // along +z from the head (0) to the tail (1); the material lays it on its way
    const n = 44, rows = []; for (let k = 0; k <= n; k++) { const v = k / n, w = (0.34 * Math.pow(Math.sin(Math.min(1, v * 6 + 0.18) * Math.PI / 2), 0.8) * (1 - v * 0.82)), row = []; for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, f = i === 0 || i === 4 ? 1.5 : 0.72; row.push([Math.cos(t) * w * f, Math.sin(t) * w * 0.8, v]); } rows.push(row); }
    b.grid(rows, { wrap: true, flip: true, color: (u, v) => mix(mix(body, belly, Math.sin(u * TAU) < 0 ? 0.8 : 0.1), glow, 0.12), mat: (u, v) => ({ gloss: 0.6, ao: 0.85 + 0.15 * Math.sin(u * TAU), glow: Math.abs(((u * 8) % 4) - 0) < 0.6 ? 0.5 : 0.04 }) });
    for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) b.push().translate(s * (0.2 - i * 0.07), 0.1 + i * 0.05, 0.012 + i * 0.012).scale(1, 1, 0.09).paint(mix(glow, [1, 1, 1], 0.4), { glow: 1.7 }).ball(0.05 - i * 0.012, { detail: 1 }).pop(); rows.length = 0; for (let k = 0; k <= 5; k++) { const v = k / 5; rows.push([[s * 0.3, 0, 0.035 + v * 0.10], [s * (0.35 + 0.75 * Math.sin(v * Math.PI)), 0.02, 0.05 + v * 0.13]]); } for (const flip of [false, true]) b.grid(rows, { flip, color: (u) => mix(belly, glow, 0.3 + u * 0.5), mat: (u) => ({ glow: 0.1 + u * 0.5, gloss: 0.5, sway: u }) }); }
  }
  void lerp; return b.build({ crease: 50 });
}
