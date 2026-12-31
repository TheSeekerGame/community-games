// The facing of a cut room: courses of square niches in stone slabs, all of one size and all empty, exact to the hand. Pure, for the Mesher.
//   facing(k, w, r, o) -> [{ x, y, z, yaw, w }]      builds one wall of plan.walls (carve.js) with the tools k; gives back its niches, each where something could stand in it
//   gate(k, g, r, o)      how thick a wall is where a door goes through it; in the first room, which has no facing, a plain frame      o: { stone, dust, dark, worn 0..1: how much of it has come off }
import { mix, shift } from '../../../core/color.js';
import { FACE, HALF, HIGH, FOOT } from './carve.js';

// a flat piece that looks toward n, whichever way round its corners were given
function face(b, n, p, q, s, t, o) { const a = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], c = [t[0] - p[0], t[1] - p[1], t[2] - p[2]], d = (a[1] * c[2] - a[2] * c[1]) * n[0] + (a[2] * c[0] - a[0] * c[2]) * n[1] + (a[0] * c[1] - a[1] * c[0]) * n[2]; d >= 0 ? b.quad(p, q, s, t, o) : b.quad(p, t, s, q, o); }

export function facing(k, w, r, { stone, dust, dark, worn }) {
  const out = [], N = k.F.N, Y = w.Y, top = w.h + 0.25, last = Y.length - 1, lit = (c, ao) => ({ color: c, mat: { ao } });
  for (let i = 0; i < w.pts.length - 1; i++) {
    const A = w.pts[i], B = w.pts[i + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, t = [(B[0] - A[0]) / l, 0, (B[1] - A[1]) / l]; let n = [t[2], 0, -t[0]]; const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2; if (n[0] * (w.x - mx) + n[2] * (w.z - mz) < 0) n = [-n[0], 0, -n[2]];
    const u0 = w.cum[i], border = w.plain && (i === 0 || i === w.pts.length - 2), door = w.doors.map((d) => [Math.max(0, d.u - HALF - u0), Math.min(l, d.u + HALF - u0), d.u - u0]).find((d) => d[1] > d[0]);
    k.at(mx, w.y, mz, (b) => {
      const at = (u, y, in_) => [A[0] - mx + t[0] * u - n[0] * in_, y, A[1] - mz + t[2] * u - n[2] * in_], tone = (v) => shift(stone, { l: r.range(-0.018, 0.018) + 0.03 * v }), low = (y) => 0.55 + 0.45 * Math.min(1, y / 1.6);
      const front = (a, c, y0, y1, col = tone(0)) => { if (c - a > 0.01 && y1 - y0 > 0.01) face(b, n, at(a, y0, 0), at(c, y0, 0), at(c, y1, 0), at(a, y1, 0), { color: col, mat: (u, v) => ({ ao: low(v ? y1 : y0) }) }); };
      // the step along its foot
      const foot = (a, c) => { if (c - a < 0.02) return; const p = -0.16, s = tone(-1); face(b, n, at(a, -0.5, p), at(c, -0.5, p), at(c, FOOT, p), at(a, FOOT, p), { color: s, mat: (u, v) => ({ ao: v ? 0.9 : 0.35 }) }); face(b, [0, 1, 0], at(a, FOOT, p), at(c, FOOT, p), at(c, FOOT, 0.02), at(a, FOOT, 0.02), lit(mix(s, dust, 0.8), 0.95)); };
      // where a door is: what stands beside it and what lies over it
      let from = 0; const Yt = door ? Y.find((y) => y > HIGH + 0.05) ?? top : 0; if (door) { const [a, c, m] = door; front(0, a, 0, Yt); front(c, l, 0, Yt); front(a, c, HIGH, Yt); foot(0, Math.min(a, m - HALF - 0.02)); foot(c, l); from = Yt; } else { foot(0, l); }
      if (border || last < 1) { front(0, l, from, top); return; } if (from < Y[1]) { front(0, l, from, Y[1]); from = Y[1]; } if (from < top) front(0, l, Math.max(from, Y[last]), top);
      for (let j = 1; j < last; j++) {
        const y0 = Y[j], y1 = Y[j + 1]; if (y0 < from - 0.01) continue; const p = y1 - y0, gone = worn > 0 && N.n(mx / 3.4 + 40, (w.y + y0) / 2.6, mz / 3.4) > 1.02 - worn, h = gone ? p * 0.5 : p * 0.335, um = l / 2, ym = (y0 + y1) / 2, e = (s) => s * r.range(-0.012, 0.012) * p, chip = !gone && r.chance(0.07) ? p * r.range(0.05, 0.12) : 0, c = tone(0), in_ = FACE - 0.03;
        const q = [[um - h + e(1), ym - h + e(1)], [um + h + e(1), ym - h + e(1)], [um + h + e(1) + chip, ym + h + e(1) + chip * 0.6], [um - h + e(1), ym + h + e(1)]], O = [[0, y0], [l, y0], [l, y1], [0, y1]], a = low(ym);
        if (!gone) for (let s = 0; s < 4; s++) { const z = (s + 1) % 4; face(b, n, at(...O[s], 0), at(...O[z], 0), at(...q[z], 0), at(...q[s], 0), lit(c, a)); }
        const deep = { mat: (u, v) => ({ ao: v ? 0.22 : 0.62 * a }) }, sill = mix(c, dust, 0.85), dirs = [[0, 1, 0], [-t[0], 0, -t[2]], [0, -1, 0], t]; for (let s = 0; s < 4; s++) { const z = (s + 1) % 4, up = s === 0 && !gone ? p * 0.05 : 0; face2(b, dirs[s], at(...q[s], 0), at(...q[z], 0), at(q[z][0], q[z][1] + up, in_), at(q[s][0], q[s][1] + up, in_), { color: s ? (gone ? shift(c, { l: 0.03 }) : c) : sill, mat: s ? deep.mat : (u, v) => ({ ao: v ? 0.4 : 0.95 * a }) }); }
        if (!gone) { face(b, n, at(...q[0], in_), at(...q[1], in_), at(...q[2], in_), at(...q[3], in_), { color: dark, mat: (u, v) => ({ ao: v ? 0.2 : 0.42 }) }); const P = at(um, ym - h + p * 0.03, FACE * 0.42); out.push({ x: P[0] + mx, y: P[1] + w.y, z: P[2] + mz, yaw: Math.atan2(n[0], n[2]), w: h, high: ym, u: u0 + um }); }
      }
    });
  } return out;
}
// as face(), but keeps which edge is the outer one: its first two corners have v = 0
function face2(b, n, p, q, s, t, o) { const a = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], c = [t[0] - p[0], t[1] - p[1], t[2] - p[2]], d = (a[1] * c[2] - a[2] * c[1]) * n[0] + (a[2] * c[0] - a[0] * c[2]) * n[1] + (a[0] * c[1] - a[1] * c[0]) * n[2]; d >= 0 ? b.quad(p, q, s, t, o) : b.quad(q, p, t, s, o); }

export function gate(k, g, r, { stone }) {
  const s = Math.sin(g.a), c = Math.cos(g.a), W = 3.1, T = 4.1, col = shift(stone, { l: 0.03 + r.range(-0.012, 0.012) }); k.at(g.x, g.y, g.z, (b) => {
    b.rotateY(g.a); if (g.first) { b.paint(col, { ao: 0.8 }); for (const i of [-1, 1]) b.push().translate(i * (HALF + 0.75), -0.5, -0.1).box(1.5, HIGH + 1.4 + r.range(-0.04, 0.04), 0.75, { bevel: 0.05 }).pop(); b.push().translate(0, HIGH, -0.12).box(HALF * 2 + 0.1, 0.85, 0.7, { bevel: 0.05 }).pop(); return; }
    // how thick the wall is: what one sees going through, and from the passage the plain end of it
    const z0 = -FACE - 0.03, z1 = 1.05, o = (q) => ({ color: col, mat: { ao: q } }); for (const i of [-1, 1]) { face(b, [-i, 0, 0], [i * HALF, -0.5, z0], [i * HALF, -0.5, z1], [i * HALF, HIGH, z1], [i * HALF, HIGH, z0], o(0.72)); face(b, [0, 0, 1], [i * HALF, -0.5, z1], [i * W, -0.5, z1], [i * W, T, z1], [i * HALF, T, z1], o(0.6)); } face(b, [0, -1, 0], [-HALF, HIGH, z0], [HALF, HIGH, z0], [HALF, HIGH, z1], [-HALF, HIGH, z1], o(0.5)); face(b, [0, 0, 1], [-HALF, HIGH, z1], [HALF, HIGH, z1], [HALF, T, z1], [-HALF, T, z1], o(0.55));
  });
  if (g.first) for (const i of [-1, 1]) k.solids.push({ x: g.x + c * i * (HALF + 0.35), z: g.z - s * i * (HALF + 0.35), y0: g.y - 1, y1: g.y + 3, r: 0.32 });
}
