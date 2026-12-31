// How a closed skin (a trunk) turns into the same one drawn coarser, without a gap on the way. close([g0, g1, ..]) gives every level but the last the second
// places lit({ morph }) slides to (posB norB colB matB, as life/slide.js does). There each triangle goes its own way, which suits leaves; here every place
// on the skin has one place to go, whatever meets there, so nothing can tear. No corner is added. Colours go to the like: bark to bark, cut wood to cut wood
import * as THREE from '../../three.js';

const NAMES = ['position', 'normal', 'color', 'mat'], TO = ['posB', 'norB', 'colB', 'matB'];
// the place on triangle a b c (corners in Q) closest to p: its weights into w -> distance squared
function nearest(Q, a, b, c, p, w) {
  const ax = Q[a], ay = Q[a + 1], az = Q[a + 2], ux = Q[b] - ax, uy = Q[b + 1] - ay, uz = Q[b + 2] - az, vx = Q[c] - ax, vy = Q[c + 1] - ay, vz = Q[c + 2] - az, x = p[0] - ax, y = p[1] - ay, z = p[2] - az;
  const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, d1 = ux * x + uy * y + uz * z, d2 = vx * x + vy * y + vz * z, D = uu * vv - uv * uv, ww = uu - 2 * uv + vv; let best = 1e30, S = 0, T = 0;
  if (D > 1e-18) { S = (vv * d1 - uv * d2) / D; T = (uu * d2 - uv * d1) / D; }
  if (D > 1e-18 && S >= 0 && T >= 0 && S + T <= 1) best = (x - ux * S - vx * T) ** 2 + (y - uy * S - vy * T) ** 2 + (z - uz * S - vz * T) ** 2;
  else for (let k = 0; k < 3; k++) {      // off it: the best place on its three sides
    let e = k === 0 ? (uu ? d1 / uu : 0) : k === 1 ? (vv ? d2 / vv : 0) : ww ? (d2 - d1 + uu - uv) / ww : 0; e = e < 0 ? 0 : e > 1 ? 1 : e; const s = k === 0 ? e : k === 1 ? 0 : 1 - e, t = k === 0 ? 0 : e, d = (x - ux * s - vx * t) ** 2 + (y - uy * s - vy * t) ** 2 + (z - uz * s - vz * t) ** 2; if (d < best) { best = d; S = s; T = t; }
  }
  w[0] = 1 - S - T; w[1] = S; w[2] = T; return best;
}
function turn(g, h) {
  const P = g.attributes.position.array, Q = h.attributes.position.array, J = h.index.array, n = P.length / 3, at = new Map(), node = new Int32Array(n), N = [], w = [0, 0, 0], like = (G) => (i) => G.attributes.mat.getZ(i) > 0.03, kg = like(g), kh = like(h);
  for (let i = 0; i < n; i++) { const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], k = p.map((v) => Math.round(v * 2000)).join(); let c = at.get(k); if (c === undefined) { at.set(k, (c = N.length)); N.push({ p, to: null }); } node[i] = c; }
  // the closest place on the far one, among all its triangles or those of one kind; -> its first corner in J
  const find = (p, kind) => { let best = 1e30, T = -1; const W = [0, 0, 0]; for (let t = 0; t < J.length; t += 3) { if (kind !== undefined && kh(J[t]) !== kind) continue; const d = nearest(Q, J[t] * 3, J[t + 1] * 3, J[t + 2] * 3, p, w); if (d < best) { best = d; T = t; W[0] = w[0]; W[1] = w[1]; W[2] = w[2]; } } w[0] = W[0]; w[1] = W[1]; w[2] = W[2]; return T; };
  // every corner of the far one is reached by the place closest to it, so that its outline is the same; all the others lie down on it
  const seen = new Set(), claims = []; for (let i = 0; i < Q.length / 3; i++) { const q = [Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]], k = q.map((v) => Math.round(v * 2000)).join(); if (!seen.has(k)) { seen.add(k); claims.push({ q, kind: kh(i), d: 0, c: -1 }); } }
  // (a place goes to one corner only: who comes second takes the next closest that is free, of its own kind)
  const own = new Uint8Array(N.length); for (let i = 0; i < n; i++) own[node[i]] |= kg(i) ? 2 : 1;
  const free = (o) => { o.d = 1e30; o.c = -1; const m = o.kind ? 2 : 1; for (let j = 0; j < N.length; j++) { if (N[j].to || !(own[j] & m)) continue; const p = N[j].p, d = (p[0] - o.q[0]) ** 2 + (p[1] - o.q[1]) ** 2 + (p[2] - o.q[2]) ** 2; if (d < o.d) { o.d = d; o.c = j; } } };
  claims.forEach(free); claims.sort((a, b) => a.d - b.d); for (const o of claims) { if (o.c >= 0 && N[o.c].to) free(o); if (o.c >= 0) N[o.c].to = o.q; }
  // the same for its sharp edges: what is closest to them, step by step along each, lies down on the edge and not beside it
  const key = (i) => Math.round(Q[i * 3] * 2000) + ',' + Math.round(Q[i * 3 + 1] * 2000) + ',' + Math.round(Q[i * 3 + 2] * 2000), edges = new Map();
  for (let t = 0; t < J.length; t += 3) {
    const [a, b, c] = [J[t] * 3, J[t + 1] * 3, J[t + 2] * 3], u = [0, 1, 2].map((k) => Q[b + k] - Q[a + k]), v = [0, 1, 2].map((k) => Q[c + k] - Q[a + k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1;
    for (let k = 0; k < 3; k++) { const i = J[t + k], j = J[t + (k + 1) % 3], x = key(i), y = key(j), z = x < y ? x + ' ' + y : y + ' ' + x, e = edges.get(z); if (x === y) continue; if (!e) edges.set(z, { i, j, m, l, flat: false }); else if ((e.m[0] * m[0] + e.m[1] * m[1] + e.m[2] * m[2]) / (e.l * l) > 0.97) e.flat = true; }
  }
  for (const e of edges.values()) if (!e.flat) {
    const a = [0, 1, 2].map((k) => Q[e.i * 3 + k]), d = [0, 1, 2].map((k) => Q[e.j * 3 + k] - a[k]), dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    for (let s = 1; s < 12; s++) { const x = a[0] + d[0] * s / 12, y = a[1] + d[1] * s / 12, z = a[2] + d[2] * s / 12; let best = 1e30, c = null; for (const o of N) { const p = o.p, q = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2; if (q < best) { best = q; c = o; } } if (c.to) continue; const p = c.p, r = Math.min(1, Math.max(0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / dd)); c.to = a.map((v, k) => v + d[k] * r); }
  }
  for (const o of N) if (!o.to) { const t = find(o.p); o.to = [0, 1, 2].map((k) => Q[J[t] * 3 + k] * w[0] + Q[J[t + 1] * 3 + k] * w[1] + Q[J[t + 2] * 3 + k] * w[2]); }
  const B = NAMES.map((k) => new g.attributes[k].array.constructor(n * g.attributes[k].itemSize)), done = new Map();
  for (let i = 0; i < n; i++) {
    const o = N[node[i]], kind = kg(i), key = node[i] * 2 + (kind ? 1 : 0); let r = done.get(key); if (!r) { let t = find(o.to, kind); if (t < 0) t = find(o.to); done.set(key, (r = [t, ...w])); } B[0].set(o.to, i * 3);
    for (let j = 1; j < 4; j++) { const a = h.attributes[NAMES[j]], s = a.itemSize, whole = !(B[j] instanceof Float32Array); for (let c = 0; c < s; c++) { const v = a.array[J[r[0]] * s + c] * r[1] + a.array[J[r[0] + 1] * s + c] * r[2] + a.array[J[r[0] + 2] * s + c] * r[3]; B[j][i * s + c] = whole ? Math.round(v) : v; } }
  }
  const G = g.clone(); G.boundingSphere = g.boundingSphere; G.boundingBox = g.boundingBox; B.forEach((b, j) => G.setAttribute(TO[j], new THREE.BufferAttribute(b, g.attributes[NAMES[j]].itemSize, g.attributes[NAMES[j]].normalized))); return G;
}
export const close = (lods) => lods.map((g, i) => (i < lods.length - 1 ? turn(g, lods[i + 1]) : g));
