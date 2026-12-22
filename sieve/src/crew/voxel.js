// From a seeker's own pixels to a solid casing: the front of its monitor as a relief of single
// bevel-edged pixels, and behind it a real shell in the outline's shape. Units here are art
// pixels ("voxels"); bot.js scales them. Everything goes into a kit.js Mesher.
// Follows the depth rules worked out in Soundings and Low Pass (TheSeekerGame/community-games, MIT OR Apache-2.0).
import * as THREE from '../three.js';
import { mix, scale } from '../core/color.js';

// The outline of a set of cells, counter-clockwise, y up. Small stairs become slanted corners;
// `fill` gets the little triangles that leaves between the cells and the slant.
export function outline(has, w, h) {
  const next = new Map(), put = (a, b, c, d) => next.set(`${a},${b}`, [c, d]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (has(i, j)) {
    if (!has(i, j - 1)) put(i, j, i + 1, j); if (!has(i + 1, j)) put(i + 1, j, i + 1, j + 1);
    if (!has(i, j + 1)) put(i + 1, j + 1, i, j + 1); if (!has(i - 1, j)) put(i, j + 1, i, j);
  }
  let best = [], fill = [];
  while (next.size) {                                          // the longest loop is the outside
    const [k0] = next.keys(), loop = []; let k = k0;
    while (next.has(k)) { const p = k.split(',').map(Number), q = next.get(k); next.delete(k); loop.push(p); k = `${q[0]},${q[1]}`; }
    if (loop.length > best.length) best = loop;
  }
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let P = best.filter((p, i) => Math.abs(turn(best[(i + best.length - 1) % best.length], p, best[(i + 1) % best.length])) > 1e-6);
  const keep = []; P.forEach((p, i) => { const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length]; if (turn(a, p, c) < 0 && len(a, p) <= 3 && len(p, c) <= 3) fill.push([a, c, p]); else keep.push(p); });
  return { pts: keep, fill };
}

// Rings round an outline, pushed out (o > 0, corners cut) or in (o < 0).
export function ringer(pts) {
  const n = pts.length, N = pts.map((p, i) => { const q = pts[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; }), V = [];
  pts.forEach((p, i) => {
    const a = N[(i + n - 1) % n], b = N[i], d = a[0] * b[0] + a[1] * b[1], k = 1 / Math.max(0.35, 1 + d), m = [(a[0] + b[0]) * k, (a[1] + b[1]) * k], convex = a[0] * b[1] - a[1] * b[0] > 0;
    if (convex && d < 0.6) { V.push({ p, n: a, m, f: null }); V.push({ p, n: b, m, f: b }); } else V.push({ p, n: m, m, f: b });
  });
  return { V, at: (o, z) => V.map((v) => { const q = o >= 0 ? v.n : v.m; return [v.p[0] + q[0] * o, v.p[1] + q[1] * o, z]; }), face: (i) => V[i].f || [(V[i].n[0] + V[(i + 1) % V.length].n[0]) / 2, (V[i].n[1] + V[(i + 1) % V.length].n[1]) / 2] };
}

// The shell behind the front: bezel, seam, body, shoulder. c: { side, lid, under, dark }
export function shell(b, pts, zf, D, c) {
  const R = ringer(pts), rows = [[0, 0, 1], [0.55, -0.6, 1], [0.55, -2.9, 1], [0.05, -3.1, 0.35], [0.05, -3.6, 0.35], [0.42, -3.85, 0.9], [0.34, -(D - 1.4), 0.94], [-0.5, -D, 0.8]];
  const rings = rows.map(([o, z]) => R.at(o, zf + z)), n = R.V.length, hs = pts.map((p) => p[1]), y0 = Math.min(...hs), y1 = Math.max(...hs);
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, f = R.face(i), seam = k === 3, back = k > 3; let col = f[1] > 0.55 ? c.lid : f[1] < -0.55 ? c.under : c.side;
    if (back && Math.abs(f[1]) <= 0.55) col = mix(col, c.dark, 0.28); if (seam) col = c.dark;
    const ao = (p, q) => { const low = (p[1] - y0) / (y1 - y0 || 1); return rows[q][2] * (0.62 + 0.38 * Math.min(1, low * 1.8)); };
    const A = rings[k][i], B = rings[k][j], C2 = rings[k + 1][j], E = rings[k + 1][i]; if (Math.hypot(A[0] - B[0], A[1] - B[1]) + Math.hypot(C2[0] - E[0], C2[1] - E[1]) < 1e-6) continue;
    const V = (p, q) => b._vert(p, col, { ...b.b, gloss: seam ? 0 : 0.34, ao: ao(p, q) });
    for (const [p, q] of [[A, k], [E, k + 1], [C2, k + 1], [A, k], [C2, k + 1], [B, k]]) V(p, q);
  }
  const last = rings[rings.length - 1], pt = last.map((p) => new THREE.Vector2(p[0], p[1]));
  for (const t of THREE.ShapeUtils.triangulateShape(pt, [])) { const T = t.map((i) => last[i]), up = (T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[1][1] - T[0][1]) * (T[2][0] - T[0][0]); b.tri(...(up > 0 ? [T[0], T[2], T[1]] : T), { color: mix(c.side, c.dark, 0.5), mat: { ao: 0.6, gloss: 0.2 } }); }
}

// A flat picture of cells with heights: cell(i, j) -> null | { c, h, key, mat }. Neighbours of the same
// kind join into one face; steps get walls, shaded where they meet the floor.
export function relief(b, cell, w, h, zf) {
  const G = [], at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? null : G[j * w + i]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) G.push(cell(i, j));
  const ao = (i, j) => { const q = at(i, j); let k = 1; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const r = at(i + x, j + y); if (r && r.h > q.h + 0.1) k = Math.min(k, r.h - q.h > 0.8 ? 0.5 : 0.72); } return k; };
  const K = G.map((q, k) => (q && !q.skip ? `${q.key}|${q.h}|${ao(k % w, (k / w) | 0)}` : null)), used = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = K[j * w + i]; if (!k || used[j * w + i]) continue; let W = 1, H = 1;
    while (i + W < w && K[j * w + i + W] === k && !used[j * w + i + W]) W++;
    for (; j + H < h; H++) { let ok = true; for (let x = 0; x < W && ok; x++) ok = K[(j + H) * w + i + x] === k && !used[(j + H) * w + i + x]; if (!ok) break; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) used[(j + y) * w + i + x] = 1;
    const q = G[j * w + i], z = zf + q.h; b.quad([i, j, z], [i + W, j, z], [i + W, j + H, z], [i, j + H, z], { color: q.c, mat: { ...q.mat, ao: ao(i, j) } });
  }
  // walls, joined along their length
  const wall = (dx, dy) => {
    const N = dx ? h : w, M = dx ? w : h;
    for (let m = 0; m < M; m++) for (let s = 0; s < N;) {
      const get = (t) => { const i = dx ? m : t, j = dx ? t : m, a = at(i, j), n = at(i + dx, j + dy), z = n ? n.h : 0; return a && a.h > z + 0.01 ? [a, z] : null; }, g = get(s); if (!g) { s++; continue; }
      let e = s + 1; for (let r; e < N && (r = get(e)) && r[0].key === g[0].key && r[0].h === g[0].h && r[1] === g[1];) e++;
      const z1 = zf + g[0].h, z0 = zf + g[1], p = m + (dx + dy > 0 ? 1 : 0), P = (t, z) => (dx ? [p, t, z] : [t, p, z]), flip = (dx > 0) || (dy < 0), col = scale(g[0].c, 0.86), top = { color: col, mat: (u, v) => ({ ...g[0].mat, glow: (g[0].mat?.glow || 0) * 0.5, ao: v > 0.5 ? 0.95 : 0.5 }) };
      flip ? b.quad(P(s, z0), P(e, z0), P(e, z1), P(s, z1), top) : b.quad(P(e, z0), P(s, z0), P(s, z1), P(e, z1), top);
      s = e;
    }
  };
  wall(1, 0); wall(-1, 0); wall(0, 1); wall(0, -1);
}

// What Mesher.build does (same attributes, same smoothing by crease), but on numbers instead of strings:
// a seeker is made while you watch, so it should take milliseconds.
export function pack(b, { crease = 38 } = {}) {
  const n = b.count, p = b.pos, col = b.col, mat = b.mat, bone = b.bone, F = new Float32Array(n), L = new Float32Array(n), cos = Math.cos(crease * Math.PI / 180) - 1e-6, Q = new Int32Array(n * 3), at = new Int32Array(n), next = new Int32Array(n).fill(-1), first = new Int32Array(n).fill(-1), T = new Int32Array(1 << 15).fill(-1); let G = 0;
  for (let i = 0; i < n * 3; i++) Q[i] = Math.round(p[i] * 4096);
  for (let f = 0; f < n; f += 3) {
    const i = f * 3, ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; F[f] = x; F[f + 1] = y; F[f + 2] = z; L[f] = Math.sqrt(x * x + y * y + z * z) || 1;
    for (let k = f; k < f + 3; k++) {                          // corners in the same place: a chain each, found through a small hash table
      const qx = Q[k * 3], qy = Q[k * 3 + 1], qz = Q[k * 3 + 2]; let h = (Math.imul(qx, 73856093) ^ Math.imul(qy, 19349663) ^ Math.imul(qz, 83492791)) >>> 17; for (; ; h = (h + 1) & 32767) { const o = T[h]; if (o < 0) { T[h] = k; at[k] = G++; break; } if (Q[o * 3] === qx && Q[o * 3 + 1] === qy && Q[o * 3 + 2] === qz) { at[k] = at[o]; break; } }
      next[k] = first[at[k]]; first[at[k]] = k;
    }
  }
  const P = new Float32Array(n * 3), N = new Int8Array(n * 3), C = new Float32Array(n * 3), M = new Uint8Array(n * 4), B = new Uint16Array(n), idx = new Uint32Array(n), made = new Int32Array(G).fill(-1), more = new Int32Array(n).fill(-1), q = [0, 0, 0, 0]; let out = 0;
  for (let i = 0; i < n; i++) {
    const f = i - i % 3, fx = F[f], fy = F[f + 1], fz = F[f + 2], fl = L[f] * cos; let x = 0, y = 0, z = 0; for (let k = first[at[i]]; k >= 0; k = next[k]) { const g = k - k % 3, gx = F[g], gy = F[g + 1], gz = F[g + 2]; if (gx * fx + gy * fy + gz * fz >= fl * L[g]) { x += gx; y += gy; z += gz; } }
    const l = 127 / (Math.sqrt(x * x + y * y + z * z) || 1); x = Math.round(x * l); y = Math.round(y * l); z = Math.round(z * l); for (let k = 0; k < 4; k++) q[k] = Math.max(0, Math.min(255, Math.round(mat[i * 4 + k] * (k ? 255 : 64)))); const c0 = col[i * 3], c1 = col[i * 3 + 1], c2 = col[i * 3 + 2], bn = bone ? bone[i] : 0; let v = made[at[i]];
    for (; v >= 0; v = more[v]) if (Math.abs(N[v * 3] - x) < 2 && Math.abs(N[v * 3 + 1] - y) < 2 && Math.abs(N[v * 3 + 2] - z) < 2 && Math.abs(C[v * 3] - c0) < 5e-4 && Math.abs(C[v * 3 + 1] - c1) < 5e-4 && Math.abs(C[v * 3 + 2] - c2) < 5e-4 && M[v * 4] === q[0] && M[v * 4 + 1] === q[1] && Math.abs(M[v * 4 + 2] - q[2]) < 2 && Math.abs(M[v * 4 + 3] - q[3]) < 2 && B[v] === bn) break;
    if (v < 0) { v = out++; more[v] = made[at[i]]; made[at[i]] = v; for (let k = 0; k < 3; k++) P[v * 3 + k] = p[i * 3 + k]; N[v * 3] = x; N[v * 3 + 1] = y; N[v * 3 + 2] = z; C[v * 3] = c0; C[v * 3 + 1] = c1; C[v * 3 + 2] = c2; for (let k = 0; k < 4; k++) M[v * 4 + k] = q[k]; B[v] = bn; } idx[i] = v;
  }
  const g = new THREE.BufferGeometry(), S = new Uint16Array(out * 4), W = new Float32Array(out * 4); for (let i = 0; i < out; i++) { S[i * 4] = B[i]; W[i * 4] = 1; }
  g.setAttribute('position', new THREE.BufferAttribute(P.slice(0, out * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N.slice(0, out * 3), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C.slice(0, out * 3), 3)); g.setAttribute('mat', new THREE.BufferAttribute(M.slice(0, out * 4), 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(S, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  g.setIndex(new THREE.BufferAttribute(out < 65536 ? new Uint16Array(idx) : idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
