// The Seeker's skeleton on flat arrays: where every bone rests, and how a pose (poses.js)
// becomes bone places. Everything is in the root's own frame (origin between the feet, +y
// up, +z forward, +x to the LEFT), so nothing here depends on where the root stands.
//
// A bone's rotation is measured from the bind pose: identity = as modelled. Rotation about
// +x is a lean forward, about +y a turn to the left, about +z a lean to the right.

export const BONES = [                                         // name, parent, rest place
  ['hips', null, [0, 0.88, 0]], ['spine', 'hips', [0, 0.98, -0.012]], ['chest', 'spine', [0, 1.13, -0.018]],
  ['neck', 'chest', [0, 1.35, -0.02]], ['head', 'neck', [0, 1.43, 0]], ['tip', 'head', [0, 1.60, -0.10]],
];
const A = 0.61, SA = Math.sin(A), CA = Math.cos(A);            // arms are modelled hanging out at 35 degrees
export const UP = 0.262, FORE = 0.245, THIGH = 0.385, SHIN = 0.372, ANKLE = 0.088, BALL = 0.098;   // ankle height, ankle to ball of the foot
for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
  const at = (d, z = 0) => [s * (0.152 + SA * d), 1.312 - CA * d, -0.016 + z];
  BONES.push([`clav${k}`, 'chest', [s * 0.035, 1.325, -0.012]], [`arm${k}`, `clav${k}`, at(0)], [`fore${k}`, `arm${k}`, at(UP)], [`hand${k}`, `fore${k}`, at(UP + FORE)],
    [`finA${k}`, `hand${k}`, at(UP + FORE + 0.072)], [`finB${k}`, `finA${k}`, at(UP + FORE + 0.112)]);
}
for (const [s, k] of [[1, 'L'], [-1, 'R']]) BONES.push([`thigh${k}`, 'hips', [s * 0.086, 0.845, 0]], [`shin${k}`, `thigh${k}`, [s * 0.086, 0.845 - THIGH, 0]], [`foot${k}`, `shin${k}`, [s * 0.086, 0.845 - THIGH - SHIN, 0]], [`toe${k}`, `foot${k}`, [s * 0.086, 0.028, BALL]]);
BONES.push(['pack', 'chest', [0, 1.2, -0.15]], ['charm', 'pack', [0.142, 1.12, -0.24]], ['flask', 'pack', [0.13, 1.10, -0.222]], ['orb0', null, [0, 1.6, -0.3]], ['orb1', null, [0, 1.6, -0.3]], ['orb2', null, [0, 1.6, -0.3]]);

export const NB = BONES.length, B = Object.fromEntries(BONES.map((b, i) => [b[0], i]));
export const BIND = new Float32Array(NB * 3), PARENT = new Int8Array(NB);
BONES.forEach(([, p, at], i) => { BIND.set(at, i * 3); PARENT[i] = p ? B[p] : -1; });
export const HANG = [[SA, -CA, 0], [-SA, -CA, 0]];              // which way each arm points in the bind pose

// what a hand holds: its long axis along +y (out past the thumb), +z the way the fingers point
export const PALM = [0.066, 0.030];

// ---- quaternions [x y z w] in flat arrays at offsets
export function euler(o, i, x, y, z) {                          // turn, then lean, then roll
  const cx = Math.cos(x / 2), sx = Math.sin(x / 2), cy = Math.cos(y / 2), sy = Math.sin(y / 2), cz = Math.cos(z / 2), sz = Math.sin(z / 2);
  o[i] = sx * cy * cz + cx * sy * sz; o[i + 1] = cx * sy * cz - sx * cy * sz; o[i + 2] = cx * cy * sz - sx * sy * cz; o[i + 3] = cx * cy * cz + sx * sy * sz;
}
export function qmul(o, i, a, j, b, k) {
  const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
  o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function qrot(o, i, q, j, x, y, z) {
  const a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  o[i] = x + w * tx + b * tz - c * ty; o[i + 1] = y + w * ty + c * tx - a * tz; o[i + 2] = z + w * tz + a * ty - b * tx;
}
export function qinv(o, i, q, j, x, y, z) {                     // the same, backwards
  const a = -q[j], b = -q[j + 1], c = -q[j + 2], w = q[j + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  o[i] = x + w * tx + b * tz - c * ty; o[i + 1] = y + w * ty + c * tx - a * tz; o[i + 2] = z + w * tz + a * ty - b * tx;
}
const M = new Float64Array(9);
// the rotation whose axes are: y' along d, z' as near p as it can be. Written to o at i.
function frame(o, i, dx, dy, dz, px, py, pz) {
  let l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  let k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k; l = Math.hypot(px, py, pz);
  if (l < 1e-5) { if (Math.abs(dx) < 0.8) { px = 1 - dx * dx; py = -dx * dy; pz = -dx * dz; } else { px = -dy * dx; py = 1 - dy * dy; pz = -dy * dz; } l = Math.hypot(px, py, pz); }
  px /= l; py /= l; pz /= l;
  const ex = dy * pz - dz * py, ey = dz * px - dx * pz, ez = dx * py - dy * px;      // x' = y' x z'
  M[0] = ex; M[1] = dx; M[2] = px; M[3] = ey; M[4] = dy; M[5] = py; M[6] = ez; M[7] = dz; M[8] = pz;
  const t = M[0] + M[4] + M[8];
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); o[i + 3] = 0.25 / s; o[i] = (M[7] - M[5]) * s; o[i + 1] = (M[2] - M[6]) * s; o[i + 2] = (M[3] - M[1]) * s; }
  else if (M[0] > M[4] && M[0] > M[8]) { const s = 2 * Math.sqrt(1 + M[0] - M[4] - M[8]); o[i + 3] = (M[7] - M[5]) / s; o[i] = 0.25 * s; o[i + 1] = (M[1] + M[3]) / s; o[i + 2] = (M[2] + M[6]) / s; }
  else if (M[4] > M[8]) { const s = 2 * Math.sqrt(1 + M[4] - M[0] - M[8]); o[i + 3] = (M[2] - M[6]) / s; o[i] = (M[1] + M[3]) / s; o[i + 1] = 0.25 * s; o[i + 2] = (M[5] + M[7]) / s; }
  else { const s = 2 * Math.sqrt(1 + M[8] - M[0] - M[4]); o[i + 3] = (M[3] - M[1]) / s; o[i] = (M[2] + M[6]) / s; o[i + 1] = (M[5] + M[7]) / s; o[i + 2] = 0.25 * s; }
}
const T = new Float64Array(16), conj = (o, i) => { o[i] = -o[i]; o[i + 1] = -o[i + 1]; o[i + 2] = -o[i + 2]; };
// bind frames: arms (elbow points back), legs (knee points forward), hands (thumb points forward)
const F0 = new Float64Array(4 * 5);
frame(F0, 0, ...HANG[0], 0, 0, -1); frame(F0, 4, ...HANG[1], 0, 0, -1); frame(F0, 8, 0, -1, 0, 0, 0, 1); frame(F0, 12, ...HANG[0], 0, 0, 1); frame(F0, 16, ...HANG[1], 0, 0, 1);
for (let i = 0; i < 20; i += 4) conj(F0, i);
export const orient = (o, i, which, dx, dy, dz, px, py, pz) => { frame(T, 0, dx, dy, dz, px, py, pz); qmul(o, i, T, 0, F0, which * 4); };   // which: 0 armL 1 armR 2 leg 3 handL 4 handR

const S0 = new Float64Array(8); frame(S0, 0, 0, 0, 1, SA, -CA, 0); frame(S0, 4, 0, 0, 1, -SA, -CA, 0);
export class Rig {
  constructor() {
    this.p = new Float32Array(NB * 3); this.q = new Float32Array(NB * 4); this.l = new Float32Array(NB * 4);    // place, rotation, and the rotation asked for in the parent's frame
    this.m = new Float32Array(NB * 16); for (let i = 0; i < NB; i++) { this.q[i * 4 + 3] = 1; this.l[i * 4 + 3] = 1; this.m[i * 16 + 15] = 1; } this.p.set(BIND);
    this.t = new Float64Array(12); this.hide = new Uint8Array(NB);
  }
  local(b, x, y, z) { euler(this.l, b * 4, x, y, z); }
  // bone b from its parent and its own local rotation
  follow(b) {
    const a = PARENT[b], t = this.t; qrot(t, 0, this.q, a * 4, BIND[b * 3] - BIND[a * 3], BIND[b * 3 + 1] - BIND[a * 3 + 1], BIND[b * 3 + 2] - BIND[a * 3 + 2]);
    this.p[b * 3] = this.p[a * 3] + t[0]; this.p[b * 3 + 1] = this.p[a * 3 + 1] + t[1]; this.p[b * 3 + 2] = this.p[a * 3 + 2] + t[2]; qmul(this.q, b * 4, this.q, a * 4, this.l, b * 4);
  }
  // two bones from b (already placed) so that the end of the second reaches (x, y, z), the
  // joint between them pushed toward (px, py, pz). Places b's rotation, the next bone, and the end bone's place.
  limb(b, l1, l2, x, y, z, px, py, pz, kind) {
    const P = this.p, i = b * 3, ax = P[i], ay = P[i + 1], az = P[i + 2]; let dx = x - ax, dy = y - ay, dz = z - az, d = Math.hypot(dx, dy, dz) || 1e-4; const max = (l1 + l2) * 0.9985, min = Math.abs(l1 - l2) + 0.03;
    dx /= d; dy /= d; dz /= d; d = d > max ? max : d < min ? min : d;
    let k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k; let l = Math.hypot(px, py, pz); if (l < 1e-4) { px = 0; py = -dz; pz = dy; l = Math.hypot(py, pz) || 1; } px /= l; py /= l; pz /= l;
    const c = (l1 * l1 + d * d - l2 * l2) / (2 * d), s = Math.sqrt(Math.max(1e-8, l1 * l1 - c * c));
    const mx = ax + dx * c + px * s, my = ay + dy * c + py * s, mz = az + dz * c + pz * s, ex = ax + dx * d, ey = ay + dy * d, ez = az + dz * d;
    orient(this.q, b * 4, kind, mx - ax, my - ay, mz - az, px, py, pz); orient(this.q, b * 4 + 4, kind, ex - mx, ey - my, ez - mz, px, py, pz);
    P[i + 3] = mx; P[i + 4] = my; P[i + 5] = mz; P[i + 6] = ex; P[i + 7] = ey; P[i + 8] = ez;
  }
  at(o, i, b, x, y, z) {                                       // a point given in the bind pose, carried by bone b
    qrot(o, i, this.q, b * 4, x - BIND[b * 3], y - BIND[b * 3 + 1], z - BIND[b * 3 + 2]); o[i] += this.p[b * 3]; o[i + 1] += this.p[b * 3 + 1]; o[i + 2] += this.p[b * 3 + 2];
  }
  grip(side, pos, quat) {                                       // the held thing's frame for a hand (0 left, 1 right), into THREE objects
    const b = side ? B.handR : B.handL, s = side ? -1 : 1, d = HANG[side], t = this.t, i = b * 3, nx = -s * CA, ny = -SA; qrot(t, 0, this.q, b * 4, d[0] * PALM[0] + nx * PALM[1], d[1] * PALM[0] + ny * PALM[1], 0); pos.set(this.p[i] + t[0], this.p[i + 1] + t[1], this.p[i + 2] + t[2]); qmul(t, 0, this.q, b * 4, S0, side * 4); quat.set(t[0], t[1], t[2], t[3]);
  }
  socket(b, x, y, z, pos, quat) { this.at(this.t, 0, b, x, y, z); pos.set(this.t[0], this.t[1], this.t[2]); const i = b * 4, q = this.q; if (quat) quat.set(q[i], q[i + 1], q[i + 2], q[i + 3]); }
  skin() {                                                     // matrices for the shader: bind pose -> posed
    const { p, q, m } = this;
    for (let b = 0; b < NB; b++) {
      if (this.hide[b]) { for (let j = b * 16, e = j + 15; j < e; j++) m[j] = 0; m[b * 16 + 13] = 1; continue; }
      const i = b * 4, j = b * 16, k = b * 3, x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3], X = BIND[k], Y = BIND[k + 1], Z = BIND[k + 2];
      const a = 1 - 2 * (y * y + z * z), b1 = 2 * (x * y + z * w), c = 2 * (x * z - y * w), d = 2 * (x * y - z * w), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z + x * w), g = 2 * (x * z + y * w), h = 2 * (y * z - x * w), n = 1 - 2 * (x * x + y * y);
      m[j] = a; m[j + 1] = b1; m[j + 2] = c; m[j + 4] = d; m[j + 5] = e; m[j + 6] = f; m[j + 8] = g; m[j + 9] = h; m[j + 10] = n;
      m[j + 12] = p[k] - a * X - d * Y - g * Z; m[j + 13] = p[k + 1] - b1 * X - e * Y - h * Z; m[j + 14] = p[k + 2] - c * X - f * Y - n * Z;
    }
  }
}
