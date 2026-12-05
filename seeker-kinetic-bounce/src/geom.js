// Rotated rectangles and the circle that hits them. y grows downward, so a positive angle
// turns clockwise on screen. Sides are numbered in the block's own frame:
// 0 = right (+x), 1 = bottom (+y), 2 = left (−x), 3 = top (−y).
import { sin, cos } from './trig.js';
export const SIDE_N = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export function toLocal(b, px, py) {
  const dx = px - b.x, dy = py - b.y, c = cos(b.a), s = sin(b.a);
  return [dx * c + dy * s, -dx * s + dy * c];
}

export function toWorld(b, lx, ly) {
  const c = cos(b.a), s = sin(b.a);
  return [b.x + lx * c - ly * s, b.y + lx * s + ly * c];
}

export function sideNormal(b, side) {
  const [nx, ny] = SIDE_N[side], c = cos(b.a), s = sin(b.a);
  return [nx * c - ny * s, nx * s + ny * c];
}

// Circle (px, py, r) against the rectangle b = { x, y, hw, hh, a }.
// Returns null, or the side that was hit and the position along it.
export function hitRect(b, px, py, r) {
  const [lx, ly] = toLocal(b, px, py);
  const cx = Math.max(-b.hw, Math.min(b.hw, lx)), cy = Math.max(-b.hh, Math.min(b.hh, ly));
  const dx = lx - cx, dy = ly - cy;
  if (dx * dx + dy * dy > r * r) return null;
  const ex = Math.abs(lx) - b.hw, ey = Math.abs(ly) - b.hh;
  const side = ex > ey ? (lx > 0 ? 0 : 2) : (ly > 0 ? 1 : 3);
  return { side, along: side % 2 === 0 ? cy : cx };
}

// Centre of a circle of radius r standing on a side at position `along`.
export function ridePos(b, side, along, r) {
  const [nx, ny] = SIDE_N[side];
  return toWorld(b, nx ? nx * (b.hw + r) : along, ny ? ny * (b.hh + r) : along);
}
