// Small lights that play around things: points that twinkle, motes that drift, a ring of mist.
// Picture only. Everything hangs on a time in seconds and a seed, so the same moment gives the
// same picture; a time below zero is as good as any other.
import { col, hash2 } from './fb.js';
import { blend, disc } from './ornament.js';

const inks = new Map();
export const ink = (hex) => { let v = inks.get(hex); if (v === undefined) { v = col(hex); inks.set(hex, v); } return v; };
export const dot = (fb, x, y, hex, a = 1) => blend(fb, Math.round(x), Math.round(y), ink(hex), a);
export const ball = (fb, x, y, r, hex, a = 1) => disc(fb, x, y, r, ink(hex), a);
export const rnd = (i, k = 0) => (hash2(i | 0, k | 0) >>> 0) / 4294967296;
export const frac = (v) => v - Math.floor(v);
export const mod = (v, n) => ((v % n) + n) % n;
export const TAU = Math.PI * 2;

// Points of light that come and go around a place; at its brightest a point grows four arms.
export function twinkle(fb, x, y, t, { n = 3, rx = 8, ry = rx, hex = '#FFFFFF', life = 0.7, seed = 0, a = 1, plus = true } = {}) {
  for (let i = 0; i < n; i++) {
    const tt = t / life + rnd(i, seed + 5), cyc = Math.floor(tt), b = 1 - Math.abs(frac(tt) * 2 - 1);
    const sx = Math.round(x + (rnd(cyc * 7 + i, seed + 1) * 2 - 1) * rx), sy = Math.round(y + (rnd(cyc * 7 + i, seed + 2) * 2 - 1) * ry);
    dot(fb, sx, sy, hex, a * b);
    if (plus && b > 0.6) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(fb, sx + dx, sy + dy, hex, a * (b - 0.6) * 1.6);
  }
}

// Motes that leave a place and drift: embers that rise, frost that falls, drops that fall.
export function drift(fb, x, y, t, { n = 4, vx = 0, vy = -8, spread = 5, life = 1.2, hex = '#FFFFFF', seed = 0, a = 0.8, sway = 1.5 } = {}) {
  for (let i = 0; i < n; i++) {
    const tt = t / life + i / n + rnd(i, seed + 6) * 0.3, cyc = Math.floor(tt), u = frac(tt);
    const ox = (rnd(cyc * 5 + i, seed + 3) * 2 - 1) * spread, oy = (rnd(cyc * 5 + i, seed + 4) * 2 - 1) * spread * 0.4;
    dot(fb, x + ox + vx * u * life + sway * Math.sin(u * 6 + i), y + oy + vy * u * life, hex, a * (1 - u) * Math.min(1, u * 6));
  }
}

// A ring of mist that turns slowly: soft dabs on a circle.
export function mist(fb, x, y, t, { r = 11, n = 7, hex = '#8A5CA8', a = 0.22, size = 3, turn = 0.6, wob = 2 } = {}) {
  for (let i = 0; i < n; i++) { const ang = t * turn + i * TAU / n, rr = r + wob * Math.sin(t * 1.7 + i * 2.1); ball(fb, x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * 0.92, size * (0.75 + 0.25 * Math.sin(t * 2.3 + i)), hex, a); }
}
