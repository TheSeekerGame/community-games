// The Seeker's body as one skinned mesh: hood with nothing in it, cowl, shoulder mantle,
// tunic, sleeves, gloves, wrapped boots, straps, pack with its rolled mat, thermos and small
// lights. (The long cloak and the scarf are cloth: cloak.js.) Modelled with the arms hanging
// out at 35 degrees; regions are painted as "bones" in the Mesher and turned into smooth
// weights here, so elbows, knees, shoulders and hood bend without a seam.
import * as THREE from '../three.js';
import { Mesher } from '../gfx/kit.js';
import { INK, mix, scale, hex } from '../core/color.js';
import { clamp, smooth, lerp, TAU } from '../core/math.js';
import { B, BIND, BONES, HANG, UP, FORE, THIGH, SHIN } from './rig.js';

const warm = (c, k) => [c[0] * k * 1.07, c[1] * k * 0.915, c[2] * k * 0.94];                      // cloth drinks light: a little under the brand's flat colour, so that lit it lands on it
export const GOLD = warm(INK.gold, 0.72), GOLD1 = warm(mix(INK.gold, INK.goldDark, 0.5), 0.74), GOLD2 = warm(INK.goldDark, 0.76), TRIM = scale(GOLD2, 0.52), GOLD3 = INK.goldDeep, GOLD4 = mix(INK.goldDeep, INK.shadow, 0.45);
const DARK = INK.hull1, DARK2 = INK.hull2, CLOTH2 = mix(INK.hull2, INK.goldDeep, 0.28), GLOVE = mix(INK.hull0, INK.hull2, 0.5), VOID = [0.0016, 0.0015, 0.0022];

// regions
const R = { TORSO: 0, HOOD: 1, RIM: 2, INNER: 3, COWL: 4, MANTLE: 5, EDGE: 6, SKIRT: 7, ARML: 8, ARMR: 9, LEGL: 10, LEGR: 11, PACK: 12, CHARM: 13, STRAP: 14, VISOR: 15, CLASP: 16, FLASK: 17, PANEL: 18 };
const CLOTHY = new Set([R.HOOD, R.RIM, R.COWL, R.MANTLE, R.EDGE]);
const poly = (pts, t) => { const x = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), f = x - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
const pipe = (x) => { const f = x - Math.floor(x) - 0.5; return 1 - 4 * f * f - 0.55; };             // round ridges, sharp valleys: how heavy cloth hangs

// ---- the mantle: a short cape over the shoulders. th: 0 front, toward +x; v: 0 neck .. 1 edge
const SIDE = [[0.100, 1.380], [0.172, 1.362], [0.228, 1.325], [0.288, 1.236], [0.338, 1.150], [0.376, 1.066]];
const FRONT = [[0.088, 1.362], [0.122, 1.336], [0.150, 1.288], [0.168, 1.225], [0.176, 1.160], [0.180, 1.098]];
const BACK = [[0.100, 1.378], [0.134, 1.350], [0.154, 1.290], [0.163, 1.210], [0.168, 1.125], [0.171, 1.030]];
export function mantle(th, v, out = 0) {
  const s = Math.sin(th), c = Math.cos(th), a = poly(SIDE, v), b = poly(c > 0 ? FRONT : BACK, v), k = s * s;
  const f = v * v * 0.013 * pipe(th * 1.75 + 0.35 * Math.sin(th * 2 + 1) + v * 0.35) + v * 0.004 * Math.sin(th * 13 + v * 3), dip = 0.018 * v * Math.sin(th + 0.9) + 0.012 * v * Math.sin(3 * th);
  return [(a[0] + f + out) * s, lerp(b[1], a[1], k) + dip + out * 0.4, (b[0] + f + out) * c - 0.008, f];
}

function hood(m) {
  m.paint(GOLD, {});
  // loops from deep inside, forward to the rim, then back over the outside to the tip
  //        z      y      w      up     down   tilt   what
  const L = [[-0.02, 1.510, 0, 0, 0, 0.00, 'v'], [-0.015, 1.510, 0.080, 0.105, 0.115, 0.00, 'v'], [0.058, 1.508, 0.090, 0.112, 0.128, 0.008, 'v'], [0.112, 1.505, 0.087, 0.112, 0.130, 0.010, 'i'],
    [0.137, 1.503, 0.090, 0.116, 0.134, 0.012, 'r'], [0.146, 1.503, 0.101, 0.130, 0.144, 0.010, 'r'], [0.133, 1.504, 0.112, 0.152, 0.152, 0.006, 'o'],
    [0.098, 1.507, 0.125, 0.179, 0.158, 0.004, 'o'], [0.044, 1.514, 0.140, 0.199, 0.166, 0.002, 'o'], [-0.020, 1.521, 0.146, 0.199, 0.166, 0.00, 'o'], [-0.078, 1.532, 0.137, 0.170, 0.152, -0.010, 'o'],
    [-0.124, 1.528, 0.112, 0.132, 0.130, -0.022, 'o'], [-0.160, 1.516, 0.079, 0.092, 0.092, -0.030, 'o'], [-0.190, 1.500, 0.047, 0.056, 0.056, -0.030, 'o'], [-0.213, 1.482, 0.020, 0.026, 0.026, -0.020, 'o'], [-0.222, 1.470, 0, 0, 0, 0, 'o']];
  const n = 20, rows = L.map(([z, cy, w, hu, hd, tilt, k], j) => Array.from({ length: n }, (_, i) => {
    const a = i / n * TAU, s = Math.sin(a), c = Math.cos(a), arch = 1 - 0.26 * Math.pow(Math.max(0, c), 2.2); let f = 0;
    if (k === 'o') { const low = smooth(0.5, -0.45, c), e = smooth(-0.222, -0.14, z); f = e * (0.011 * Math.sin(z * 66 + c * 3.2 + s * 1.6) * low * smooth(0.11, -0.02, z) + 0.0075 * Math.sin(a * 5 + z * 26 + 0.6) * smooth(0.135, 0.06, z) + 0.006 * Math.sin(z * 38 - c * 5 + s * 2 + 1) * (1 - low) * smooth(0.08, -0.05, z)); }
    return [(w * arch + f) * s + 0.016 * smooth(-0.05, -0.22, z), cy + (c > 0 ? hu : hd) * c + f * c, z + tilt * c - (k !== 'v' ? 0.020 * s * s : 0)];
  }));
  const kind = (v) => L[Math.min(L.length - 1, Math.round(v * (L.length - 1)))];
  const part = (from, to, region, col, mat) => { m.setBone(region); const sub = rows.slice(from, to + 1); m.grid(sub, { wrap: true, color: (u, v, p) => col(kind((from + v * (to - from)) / (L.length - 1)), u, p), mat: (u, v, p) => mat(kind((from + v * (to - from)) / (L.length - 1)), u, p) }); };
  part(0, 3, R.INNER, ([, , , , , , k]) => (k === 'v' ? VOID : scale(GOLD4, 0.35)), ([, , , , , , k]) => ({ ao: k === 'v' ? 0 : 0.3 }));
  part(3, 6, R.RIM, ([, , , , , , k]) => (k === 'i' ? scale(GOLD4, 0.35) : k === 'r' ? mix(GOLD, GOLD1, 0.3) : GOLD), ([, , , , , , k]) => ({ ao: k === 'i' ? 0.3 : 0.95 }));
  part(6, L.length - 1, R.HOOD, ([z], u, p) => mix(GOLD, GOLD2, 0.55 * smooth(1.50, 1.38, p[1]) + 0.18 * smooth(-0.1, -0.25, p[2])), ([z], u, p) => ({ ao: 0.62 + 0.38 * smooth(1.36, 1.47, p[1]) }));
  // the slit
  m.setBone(R.VISOR); const X = [-0.062, -0.045, -0.02, 0.005, 0.03, 0.05, 0.064], bow = (x) => 0.090 - x * x * 3.5;
  const row = (dy, dz) => X.map((x, i) => [x, 1.513 - x * x * 1.2 + dy * Math.sin(Math.PI * (0.12 + 0.76 * i / 6)), bow(x) + dz]);
  m.grid([row(-0.0075, 0), row(0, 0.003), row(0.0075, 0)], { color: (u) => mix(INK.pale, [1, 1, 1], 0.5 + 0.5 * Math.sin(u * Math.PI)), mat: () => ({ glow: 2.4, ao: 0 }) });
}

function cowl(m) {
  m.paint(GOLD, {});
  const P = [[0.176, 0.142, 1.312], [0.200, 0.162, 1.326], [0.207, 0.170, 1.352], [0.192, 0.158, 1.374], [0.170, 0.140, 1.379], [0.178, 0.146, 1.394], [0.178, 0.144, 1.421], [0.160, 0.128, 1.440], [0.118, 0.094, 1.428]];
  const n = 20, rows = P.map(([rx, rz, y], j) => Array.from({ length: n }, (_, i) => {
    const a = i / n * TAU, s = Math.sin(a), c = Math.cos(a), fr = Math.max(0, c), w = Math.sin(a * 2 + 0.6 + j * 0.25) * 0.007 + Math.sin(a * 5 + 1 + j * 0.9) * 0.0035;
    return [s * (rx + w), y - 0.044 * fr * fr * (j < 4 ? 1.1 : 0.8) + 0.011 * Math.sin(a + 0.8 + (j > 4 ? 1.9 : 0)) + w * 0.6, c * (rz + w) + 0.012 * fr - 0.004];
  }));
  m.setBone(R.COWL).grid(rows, { wrap: true, color: (u, v) => (v > 0.4 && v < 0.5 ? GOLD2 : v > 0.9 ? GOLD3 : v < 0.45 ? mix(GOLD, GOLD1, 0.35) : GOLD), mat: (u, v) => ({ ao: v > 0.38 && v < 0.5 ? 0.45 : v > 0.8 ? 0.4 : v < 0.05 ? 0.5 : 1 }) });
}

function shoulders(m) {
  m.paint(GOLD, {});
  const n = 24, V = [1, 0.9, 0.66, 0.44, 0.22, 0.02], rows = V.map((v) => Array.from({ length: n }, (_, i) => mantle(i / n * TAU, v)));
  m.setBone(R.EDGE);                                           // the edge turns under: cloth has a thickness
  const under = rows[0].map((p, i) => { const q = mantle(i / n * TAU, 0.93, -0.016); return [q[0], q[1], q[2]]; }), lip = rows[0].map((p, i) => { const q = mantle(i / n * TAU, 1, -0.006); return [q[0], q[1] - 0.008, q[2]]; });
  m.grid([under, lip, rows[0]], { wrap: true, color: (u, v) => (v < 0.3 ? GOLD4 : GOLD2), mat: (u, v) => ({ ao: v < 0.3 ? 0.3 : 0.8 }) });
  m.grid([rows[0], rows[1]], { wrap: true, color: TRIM, mat: { ao: 0.95 } });
  const cf = (u, v, p) => { const f = mantle(u * TAU, 0.9 - v * 0.9)[3]; return mix(GOLD, GOLD2, clamp(0.12 - f * 40, 0, 0.7)); };
  m.setBone(R.MANTLE).grid(rows.slice(1), { wrap: true, color: cf, mat: (u, v) => ({ ao: v > 0.8 ? 0.55 : clamp(0.9 + mantle(u * TAU, 0.9 - v * 0.9)[3] * 16, 0.55, 1) }) });
  // the clasp: a pale ring of bone with a dark pin
  const c = mantle(0.06, 0.18, 0.012); m.setBone(R.CLASP).push().translate(c[0], c[1] - 0.028, c[2] + 0.014).rotateX(1.25);
  m.paint(INK.bone, { gloss: 0.45 }).lathe([[0.017, -0.006], [0.027, -0.003], [0.028, 0.004], [0.022, 0.008], [0.015, 0.005]], { sides: 9 }); m.paint(INK.hull0, { gloss: 0.5 }).lathe([[0.017, 0], [0, 0.004]], { sides: 7 }).pop();
}

function torso(m) {
  m.paint(GOLD3, {});
  const E = [[0.130, 0.110, 0.90], [0.124, 0.102, 0.98], [0.138, 0.109, 1.10], [0.150, 0.114, 1.22], [0.112, 0.09, 1.335], [0.062, 0.06, 1.39]];
  const el = (T, n, w = null) => T.map(([rx, rz, y], j) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, k = w ? w(a, j, T.length) : 0; return [Math.sin(a) * (rx + k), y, Math.cos(a) * (rz + k) - 0.006]; }));
  m.setBone(R.TORSO).grid(el(E, 10), { wrap: true, color: (u, v, p) => (Math.abs(p[0] + (p[1] - 1.1) * 0.35) < 0.02 && p[2] > 0 ? GOLD4 : mix(GOLD3, GOLD4, 0.35)), mat: { ao: 0.75 } });
  // belt, buckle
  m.paint(INK.hull0, { gloss: 0.35 }).grid(el([[0.134, 0.114, 0.925], [0.142, 0.122, 0.930], [0.142, 0.122, 0.968], [0.132, 0.112, 0.973]], 12), { wrap: true });
  m.paint(INK.hull4, { gloss: 0.6 }).push().translate(0.02, 0.930, 0.118).box(0.05, 0.036, 0.014).pop();
  m.paint(GOLD2, {}).grid(el([[0.128, 0.106, 0.966], [0.143, 0.121, 0.976], [0.144, 0.120, 1.000], [0.139, 0.116, 1.008], [0.142, 0.118, 1.018], [0.132, 0.108, 1.034]], 12, (a, j) => 0.002 * Math.sin(a * 3 + j)), { wrap: true, color: (u, v) => (Math.abs(v - 0.6) < 0.05 ? GOLD4 : mix(GOLD2, GOLD3, 0.35)), mat: { ao: 0.85 } });       // a sash
  // the tunic's skirt, and a long panel hanging before the legs
  const S = [[0.160, 0.134, 0.655], [0.166, 0.140, 0.647], [0.160, 0.134, 0.73], [0.152, 0.126, 0.84], [0.137, 0.116, 0.935]];
  m.setBone(R.SKIRT).grid(el(S, 16, (a, j, n) => 0.016 * (1 - j / (n - 1)) * pipe(a * 1.6 + 0.4 * Math.sin(a * 2))).map((row, j) => row.map((p) => [p[0], p[1] + (j < 2 ? 0.05 * Math.abs(p[0]) / 0.16 : 0), p[2]])), { wrap: true, color: (u, v) => (v < 0.3 ? GOLD4 : mix(GOLD3, GOLD4, 0.4)), mat: (u, v) => ({ ao: 0.55 + 0.3 * (1 - v) }) });
  const T = [[0.930, 0.056, 0.126], [0.80, 0.062, 0.140], [0.66, 0.070, 0.156], [0.53, 0.076, 0.164], [0.455, 0.072, 0.166]].map(([y, w, z], j) => [-1, -0.86, 0, 0.86, 1].map((k) => [0.014 + k * w + 0.004 * j * Math.sin(j * 1.7), y - (j === 4 ? 0.055 * (1 - Math.abs(k)) : 0), z - 0.022 * k * k + 0.006 * Math.sin(k * 4 + j)]));
  m.setBone(R.PANEL).grid(T, { flip: true, color: (u, v) => (u < 0.2 || u > 0.8 || v > 0.95 ? GOLD2 : mix(GOLD3, GOLD2, 0.22)), mat: (u, v) => ({ ao: 0.7 + 0.25 * v }) });
}

function arm(m, s) {
  m.paint(GOLD3, {});
  const L = s > 0, reg = L ? R.ARML : R.ARMR; m.setBone(reg).push().translate(s * 0.152, 1.312, -0.016).rotateZ(s * 0.61);
  const warp = (a, r, y) => [r + 0.0045 * Math.sin(y * 95 + a * 1.0) * smooth(0.1, 0.03, Math.abs(y + 0.262)) + 0.002 * Math.sin(a * 3 + y * 30), y];
  m.lathe([[0.036, -0.412], [0.055, -0.424], [0.058, -0.410], [0.052, -0.33], [0.048, -0.262], [0.045, -0.18], [0.044, -0.06], [0.034, 0.02]], { sides: 8, warp, color: (u, v, p) => (p[1] < -0.40 ? GOLD4 : GOLD3), mat: (u, v, p) => ({ ao: p[1] < -0.414 ? 0.3 : 0.85 }) });
  // wrapped wrist
  m.lathe([[0.034, -0.510], [0.037, -0.480], [0.032, -0.478], [0.039, -0.448], [0.034, -0.446], [0.040, -0.415]], { sides: 7, warp: (a, r, y) => [r, y + a * 0.0022], color: (u, v) => (Math.round(v * 5) % 2 ? CLOTH2 : DARK2) });
  // the glove: palm, four fingers in two bends, a thumb. Palm faces the body (-s x), thumb forward (+z)
  m.paint(GLOVE, { gloss: 0.12 }); const y0 = -UP - FORE, pal = [[0.026, 0.021, 0.006, 0], [0.030, 0.019, -0.03, 0.002], [0.040, 0.017, -0.062, 0.002], [0.038, 0.014, -0.080, 0]];
  m.grid(pal.map(([w, t, y, z]) => Array.from({ length: 8 }, (_, i) => { const a = -i / 8 * TAU; return [Math.sin(a) * t, y0 + y, Math.cos(a) * w + z]; })), { wrap: true });
  for (let f = 0; f < 4; f++) { const z = 0.029 - f * 0.0195, l = [0.92, 1, 0.94, 0.76][f]; m.tube([[0, y0 - 0.066, z], [-s * 0.002, y0 - 0.096, z * 1.04], [-s * 0.005, y0 - 0.072 - 0.043 * l, z * 1.06], [-s * 0.012, y0 - 0.072 - 0.078 * l, z * 1.04]], [0.0112, 0.0114, 0.0108, 0.0074], { sides: 4 }); }
  m.tube([[-s * 0.004, y0 - 0.018, 0.022], [-s * 0.016, y0 - 0.040, 0.043], [-s * 0.026, y0 - 0.064, 0.050], [-s * 0.034, y0 - 0.082, 0.046]], [0.0125, 0.013, 0.0115, 0.0075], { sides: 4 });
  if (L) m.paint(INK.hull0, { gloss: 0.7 }).push().translate(0.036, -0.462, 0.0).box(0.014, 0.036, 0.042).paint(INK.core, { glow: 0.9 }).translate(0.0075, 0.014, 0).box(0.002, 0.006, 0.022).pop();   // a small dark instrument on the left wrist
  m.pop();
}

function leg(m, s) {
  m.paint(DARK, {});
  m.setBone(s > 0 ? R.LEGL : R.LEGR).push().translate(s * 0.086, 0, 0);
  const cz = (y) => -0.012 * smooth(0.36, 0.24, y) * smooth(0.06, 0.16, y), sh = (rows, n) => rows.map(([r, y]) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, k = 1 + 0.05 * Math.sin(y * 85 + a) * smooth(0.12, 0.04, Math.abs(y - 0.46)); return [Math.sin(a) * r * k * 0.96, y, Math.cos(a) * r * k + cz(y)]; }));
  m.paint(DARK, { ao: 0.85 }).grid(sh([[0.052, 0.34], [0.056, 0.42], [0.057, 0.47], [0.061, 0.54], [0.072, 0.66], [0.080, 0.84]], 8), { wrap: true, color: (u, v) => mix(DARK, INK.hull0, 0.4 * v) });
  // the wraps: cloth wound round and round, each turn lying on the last
  const W = []; for (let k = 0; k <= 4; k++) { const y = 0.064 + k * 0.062, r = 0.043 + 0.018 * smooth(0.05, 0.27, y); W.push([r + 0.0070, y], [r, y + 0.056]); } W.push([0.050, 0.372]);
  m.grid(W.map(([r, y]) => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return [Math.sin(a) * r, y + 0.007 * Math.sin(a + 1), Math.cos(a) * r + cz(y)]; })), { wrap: true, color: (u, v) => { const k = Math.round(v * 10); return k % 2 ? mix(GOLD4, DARK, 0.45) : mix(GOLD3, CLOTH2, 0.45); }, mat: (u, v) => ({ ao: Math.round(v * 10) % 2 ? 0.55 : 0.95 }) });
  // the boot
  const F = [[-0.066, 0.045, 0.020, 0.026], [-0.058, 0.046, 0.036, 0.040], [-0.025, 0.056, 0.042, 0.054], [0.02, 0.058, 0.043, 0.056], [0.062, 0.046, 0.045, 0.044], [0.102, 0.036, 0.047, 0.034], [0.140, 0.033, 0.040, 0.027], [0.166, 0.036, 0.022, 0.016]];
  const lift = (z) => 0.10 * Math.max(0, z - 0.11), ring = ([z, cy, w, h], k = 1) => Array.from({ length: 8 }, (_, i) => { const a = -i / 8 * TAU, c = Math.cos(a) * k; return [Math.sin(a) * k * w * (c < -0.2 ? 1.05 : 1), Math.max(0.013 + lift(z), cy + h * c), z]; });
  m.grid([ring(F[0], 0.02), ...F.map((f) => ring(f)), ring(F[7], 0.02)], { wrap: true, color: (u, v, p) => (p[2] > 0.1 ? mix(DARK2, INK.hull3, 0.35) : p[2] < -0.03 ? DARK2 : DARK), mat: (u, v, p) => ({ gloss: p[2] > 0.1 ? 0.3 : 0.12, ao: p[1] < 0.02 ? 0.6 : 0.95 }) });
  // the sole: it stands out all round, a heel under it, bars across to hold on with
  const Z = [-0.070, -0.052, -0.012, -0.010, 0.03, 0.07, 0.11, 0.145, 0.170], W2 = [0.026, 0.042, 0.043, 0.042, 0.046, 0.050, 0.051, 0.042, 0.022], up = Z.map((z, i) => [[W2[i], 0.017 + lift(z), z], [-W2[i], 0.017 + lift(z), z]]), low = Z.map((z, i) => [[W2[i] * 0.96, (i < 3 ? -0.002 : 0.004) + lift(z), z], [-W2[i] * 0.96, (i < 3 ? -0.002 : 0.004) + lift(z), z]]), rim = { color: (u, v, p) => (p[1] - lift(p[2]) > 0.012 ? INK.hull3 : INK.hull0), mat: { gloss: 0.1, ao: 0.8 } };
  for (let i = 0; i < Z.length - 1; i++) { const [A, B] = up[i], [C, D] = up[i + 1], [a, b] = low[i], [c, d] = low[i + 1]; m.quad(a, c, C, A, rim).quad(d, b, B, D, rim).quad(b, d, c, a, { color: i & 1 ? INK.hull0 : DARK2, mat: { ao: 0.7 } }).quad(A, C, D, B, { color: INK.hull0, mat: { ao: 0.5 } }); } m.quad(low[0][1], low[0][0], up[0][0], up[0][1], rim).quad(low[8][0], low[8][1], up[8][1], up[8][0], rim);
  m.paint(mix(GOLD3, CLOTH2, 0.5), { ao: 0.9 }).tube([[-0.050, 0.030, 0.045], [-0.038, 0.076, 0.040], [0, 0.096, 0.034], [0.038, 0.076, 0.040], [0.050, 0.030, 0.045]], [0.010, 0.011, 0.012, 0.011, 0.010], { sides: 4, cap: false });
  m.pop();
}

export const PZ = -0.226;                                       // the middle of the pack, front to back
export function flask(m) {                                      // the thermos, standing on its base
  m.lathe([[0, 0], [0.027, 0], [0.029, 0.004], [0.029, 0.128], [0.0245, 0.138], [0.0225, 0.142], [0.027, 0.144], [0.027, 0.180], [0, 0.187]], { sides: 8, color: (u, v) => (v > 0.72 ? mix(INK.hull3, INK.bone, 0.35) : v > 0.6 ? INK.hull0 : mix(INK.hull2, INK.hull3, 0.35)), mat: { gloss: 0.4 } });
}
function pack(m) {
  m.setBone(R.PACK); const z = PZ;
  const worn = mix(INK.hull3, INK.goldDeep, 0.35);
  m.paint(DARK, { gloss: 0.08 }).push().translate(0, 1.078, z).box(0.206, 0.226, 0.112, { bevel: 0.026, edge: DARK2 }).pop();
  m.paint(DARK2, { gloss: 0.12 }).push().translate(0, 1.264, z - 0.004).rotateX(-0.08).box(0.226, 0.060, 0.138, { bevel: 0.022, edge: worn }).pop();          // the lid
  m.paint(DARK2, { gloss: 0.08, ao: 0.9 }).push().translate(0.010, 1.100, z - 0.062).box(0.112, 0.092, 0.030, { bevel: 0.011, edge: mix(DARK2, worn, 0.7) }).pop();                 // back pocket
  m.paint(INK.hull0, { gloss: 0.05 }); for (const x of [-0.064, 0.064]) m.push().translate(x, 1.082, z - 0.060).box(0.015, 0.192, 0.011).pop();        // webbing
  m.paint(INK.hull4, { gloss: 0.4 }); for (const x of [-0.064, 0.064]) m.push().translate(x, 1.230, z - 0.067).box(0.020, 0.016, 0.010).pop();
  m.paint(INK.pale, { glow: 1.5 }).push().translate(-0.030, 1.210, z - 0.0595).box(0.032, 0.0075, 0.006).pop();                                         // a line of light, as in the hood
  // the mat, rolled, under the pack
  m.paint(DARK, {});
  const n = 10, r = 0.046, L = 0.158, turn = (x, k) => Array.from({ length: n }, (_, i) => { const a = -i / n * TAU; return [x, 1.030 + Math.cos(a) * r * k, z + 0.002 + Math.sin(a) * r * k]; });
  const mat0 = mix(INK.hull3, INK.goldDeep, 0.30), mat1 = mix(INK.hull2, INK.goldDeep, 0.2); m.grid([turn(-L + 0.010, 0.0), turn(-L + 0.006, 0.5), turn(-L, 0.92), turn(-L + 0.012, 1.02), turn(-0.092, 1), turn(-0.079, 0.94), turn(-0.066, 1.01), turn(0.066, 1.01), turn(0.079, 0.94), turn(0.092, 1), turn(L - 0.012, 1.02), turn(L, 0.92), turn(L - 0.006, 0.5), turn(L - 0.010, 0)], { wrap: true, color: (u, v) => { const k = Math.round(v * 13); return k === 5 || k === 8 ? INK.hull0 : k === 1 || k === 12 ? mat1 : mat0; }, mat: (u, v) => { const k = Math.round(v * 13); return { gloss: 0, ao: k < 2 || k > 11 ? 0.6 : 1 }; } });
  // side pocket on the left, for the thermos
  m.paint(DARK2, { gloss: 0.05 }).push().translate(0.128, 1.082, z + 0.004).box(0.054, 0.086, 0.072, { bevel: 0.013 }).pop();
  m.setBone(R.FLASK).push().translate(0.130, 1.108, z + 0.004); flask(m); m.pop(); m.setBone(R.PACK);
  // fork sheath on the right
  m.paint(INK.hull0, { gloss: 0.15 }).push().translate(-0.122, 1.082, z + 0.006).rotateZ(0.09).box(0.032, 0.115, 0.034, { bevel: 0.008 }).pop();
  // a small lantern on a cord
  m.setBone(R.CHARM).push().translate(0.142, 1.072, -0.262).paint(INK.hull0, { gloss: 0.4 }).tube([[0, 0.052, 0], [0, 0.018, 0]], 0.003, { sides: 3 });
  m.lathe([[0.013, 0.007], [0.018, 0.008], [0.0175, 0.012], [0.006, 0.022]], { sides: 6 }).lathe([[0, -0.036], [0.015, -0.034], [0.017, -0.028], [0.012, -0.027]], { sides: 6 });
  m.paint(INK.warm, { glow: 1.6 }).lathe([[0.011, -0.027], [0.0135, -0.01], [0.011, 0.007]], { sides: 6 }).pop();
}
function straps(m) {
  m.paint(DARK, {});
  // two bands over the mantle, from the lid of the pack down the front and under
  for (const s of [-1, 1]) {
    const path = [[Math.PI - 0.60, 0.52], [Math.PI - 0.66, 0.30], [Math.PI - 0.95, 0.165], [1.62, 0.165], [0.92, 0.22], [0.68, 0.42], [0.60, 0.70], [0.60, 0.99]].map(([t, v]) => mantle(s * t, v, 0.010)), P = []; path[0] = [s * 0.078, 1.262, -0.172]; path[1] = [s * 0.090, 1.322, -0.168];      // out from under the lid
    for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < (i === path.length - 2 ? 2 : i > 3 ? 1 : 2); k++) P.push(poly(path, (i + (i > 3 ? k : k / 2)) / (path.length - 1)));
    const c = [0, 1.18, -0.01], rows = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], o = [p[0] - c[0] * 1, p[1] - c[1], p[2] - c[2]]; let w = [t[1] * o[2] - t[2] * o[1], t[2] * o[0] - t[0] * o[2], t[0] * o[1] - t[1] * o[0]]; const l = Math.hypot(...w) || 1; w = w.map((v) => v / l * 0.019 * s); const h = Math.hypot(...o), u = o.map((v) => v / h * 0.007); return [[p[0] - w[0] - u[0], p[1] - w[1] - u[1], p[2] - w[2] - u[2]], [p[0] - w[0] * 0.8 + u[0], p[1] - w[1] * 0.8 + u[1], p[2] - w[2] * 0.8 + u[2]], [p[0] + w[0] * 0.8 + u[0], p[1] + w[1] * 0.8 + u[1], p[2] + w[2] * 0.8 + u[2]], [p[0] + w[0] - u[0], p[1] + w[1] - u[1], p[2] + w[2] - u[2]]]; });
    m.setBone(R.STRAP).grid(rows, { flip: s > 0, color: (u, v) => (Math.abs(v - 0.74) < 0.04 ? INK.hull3 : INK.hull0), mat: { gloss: 0.05 } });
  }
}

// ---- weights
const _w = []; const put = (b, w) => { if (w > 0.002) _w.push([b, w]); };
const joint = (d, r) => smooth(-r, r, d);
const spineW = (y, k) => { const a = joint(y - 0.98, 0.08), b = joint(y - 1.13, 0.08), c = joint(y - 1.355, 0.04); put(B.hips, k * (1 - a)); put(B.spine, k * a * (1 - b)); put(B.chest, k * b * (1 - c)); put(B.neck, k * b * c); };
export function mantleW(p, put) {                               // shared with the top of the cloak: they move as one
  const s = p[0] > 0 ? 'L' : 'R', x = Math.abs(p[0]), arm = 0.94 * smooth(0.10, 0.27, x) * smooth(1.40, 1.30, p[1]), clav = smooth(0.03, 0.15, x) * (1 - arm) * 0.75;
  put(B[`arm${s}`], arm); put(B[`clav${s}`], clav); put(B.chest, 1 - arm - clav);
}
function weights(region, p) {
  _w.length = 0; const [x, y, z] = p, S = x > 0 ? 'L' : 'R';
  if (region === R.TORSO) spineW(y, 1);
  else if (region === R.HOOD || region === R.RIM || region === R.INNER || region === R.VISOR) { const h = region === R.VISOR ? 1 : 0.35 + 0.65 * smooth(1.35, 1.47, y), t = region === R.HOOD ? 0.95 * smooth(-0.08, -0.19, z) : 0; put(B.head, h * (1 - t)); put(B.tip, h * t); put(B.neck, 1 - h); }
  else if (region === R.COWL) { const n = 0.6 * smooth(1.34, 1.44, y); put(B.neck, n); put(B.chest, 1 - n); }
  else if (region === R.MANTLE || region === R.EDGE || region === R.STRAP) mantleW(p, put);
  else if (region === R.PANEL) { const t = 0.62 * smooth(0.90, 0.60, y), l = smooth(-0.10, 0.10, x); put(B.hips, 1 - t); put(B.thighL, t * l); put(B.thighR, t * (1 - l)); }
  else if (region === R.SKIRT) { const t = 0.86 * smooth(0.92, 0.64, y), l = smooth(-0.09, 0.09, x); put(B.hips, 1 - t); put(B.thighL, t * l); put(B.thighR, t * (1 - l)); }
  else if (region === R.ARML || region === R.ARMR) {
    const k = region === R.ARML ? 0 : 1, H = HANG[k], K = 'LR'[k], b = B[`arm${K}`] * 3, d = (x - BIND[b]) * H[0] + (y - BIND[b + 1]) * H[1];
    const e = joint(d - UP, 0.05), h = joint(d - UP - FORE, 0.022), f = joint(d - UP - FORE - 0.074, 0.012), g = joint(d - UP - FORE - 0.112, 0.010), c = joint(0.01 - d, 0.05), th = d > UP + FORE + 0.015 && z > 0.035 ? 1 : 0;
    put(B[`clav${K}`], c); put(B[`arm${K}`], (1 - c) * (1 - e)); put(B[`fore${K}`], e * (1 - h)); put(B[`hand${K}`], h * (th ? 1 : 1 - f)); if (!th) { put(B[`finA${K}`], h * f * (1 - g)); put(B[`finB${K}`], h * f * g); }
  } else if (region === R.LEGL || region === R.LEGR) {
    const K = region === R.LEGL ? 'L' : 'R', h = 0.6 * joint(y - 0.845, 0.05), k = joint(0.46 - y, 0.055), a = joint(0.088 - y, 0.03), t = a * joint(z - 0.098, 0.022); put(B.hips, h); put(B[`thigh${K}`], (1 - h) * (1 - k)); put(B[`shin${K}`], k * (1 - Math.max(a, t))); put(B[`foot${K}`], Math.max(a, t) - t); put(B[`toe${K}`], t);
  } else if (region === R.CLASP) put(B.chest, 1); else if (region === R.PACK) put(B.pack, 1); else if (region === R.CHARM) put(B.charm, 1); else if (region === R.FLASK) put(B.flask, 1);
  _w.sort((a, b) => b[1] - a[1]); _w.length = Math.min(4, _w.length); return _w;
}
// skinIndex/skinWeight/aux from a weight function: (region, p) -> [[bone, weight], ...]
export function skinIt(g, fn, aux) {
  const P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, X = new Float32Array(P.count * 2), p = [0, 0, 0];
  for (let i = 0; i < P.count; i++) {
    const r = I.array[i * 4]; p[0] = P.array[i * 3]; p[1] = P.array[i * 3 + 1]; p[2] = P.array[i * 3 + 2]; const a = aux(r, p); X[i * 2] = a[0]; X[i * 2 + 1] = a[1];
    const w = fn(r, p); let s = 0; for (const e of w) s += e[1]; for (let k = 0; k < 4; k++) { I.array[i * 4 + k] = w[k] ? w[k][0] : 0; W.array[i * 4 + k] = w[k] ? w[k][1] / s : 0; }
  }
  g.setAttribute('aux', new THREE.BufferAttribute(X, 2)); return g;
}
export function bodyGeometry() {
  const m = new Mesher(); m.setBone(R.TORSO); torso(m); cowl(m); shoulders(m); hood(m); for (const s of [1, -1]) { arm(m, s); leg(m, s); } pack(m); straps(m);
  const g = m.build({ crease: 62 }); g.userData.triangles = m.triangles; { const I = g.index.array, S = g.attributes.skinIndex.array, L = []; for (let i = 0; i < I.length; i += 3) { const r = S[I[i] * 4]; if (r === R.ARML || r === R.ARMR) L.push(I[i], I[i + 1], I[i + 2]); } g.userData.arms = L; }      // the arms alone: what one sees of oneself from inside the hood
  // aux: 1 = gold cloth, with y = 1 on its edges; 0 = anything else, with y = how far under the cloth it is drawn (look.js)
  const deep = (r, p) => (r === R.TORSO || r === R.SKIRT ? 0.034 : r === R.ARML || r === R.ARMR ? (Math.hypot(Math.abs(p[0]) - 0.152, p[1] - 1.312) < 0.38 ? 0.055 : r === R.ARML ? 3 : 4) : r === R.LEGL || r === R.LEGR ? 0.012 + 0.043 * smooth(0.34, 0.5, p[1]) : r === R.STRAP ? -1 : 0);      // -1: goes with the pack; 3, 4: the hands, deep only while they are under the cloak
  return skinIt(g, weights, (r, p) => (CLOTHY.has(r) ? [1, r === R.RIM || r === R.EDGE ? 1 : 0] : [0, deep(r, p)]));
}
