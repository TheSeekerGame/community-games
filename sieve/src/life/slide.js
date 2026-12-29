// How a plant seen from near becomes the plant seen from afar without anyone noticing. slides([g0, g1, g2], [k0, k1, k2]) gives g0 and
// g1 a second place for every corner (posB norB colB matB): slid all the way there, each looks exactly like the next, so the two can be
// exchanged between one frame and the next (lit({ morph }) in gfx/materials.js does the sliding, by distance). No crossfade, nothing drawn twice.
//
// Every triangle of the farther plant is given one of the nearer plant's, which goes to the very same three corners. Those left over
// lay themselves flat on the triangle closest to them, and are gone. Corners are split where their triangles part ways.
// k: per corner, what it is part of (1 wood, 0 the rest): bark becomes bark. Pure, runs in workers.
import * as THREE from '../three.js';

const NAMES = ['position', 'normal', 'color', 'mat'], TO = ['posB', 'norB', 'colB', 'matB', 'lineB'];
export function slides(lods, kinds = [], broad = false) { return lods.map((g, i) => (i < lods.length - 1 ? slide(g, lods[i + 1], kinds[i], kinds[i + 1], broad && i < 2) : g)); }      // broad: large sheets, which must not tear on the way
// where on the triangle abc (in P, at a b c) is closest to x y z: weights of its corners into w; -> distance squared
function nearest(P, a, b, c, x, y, z, w) {
  const ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az, px = x - ax, py = y - ay, pz = z - az;
  const d1 = ux * px + uy * py + uz * pz, d2 = vx * px + vy * py + vz * pz, uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, D = uu * vv - uv * uv; let s = 0, t = 0;
  if (D > 1e-18) { s = (vv * d1 - uv * d2) / D; t = (uu * d2 - uv * d1) / D; }
  if (D <= 1e-18 || s < 0 || t < 0 || s + t > 1) {             // off it: the best place on its three sides
    let best = 1e30, S = 0, T = 0; const ww = uu - 2 * uv + vv;      // (a, b, c in turn, without a function each: this runs a hundred thousand times)
    for (let k = 0; k < 3; k++) {
      let q = k === 0 ? (uu > 0 ? d1 / uu : 0) : k === 1 ? (vv > 0 ? d2 / vv : 0) : ww > 0 ? (d2 - d1 + uu - uv) / ww : 0; if (q < 0) q = 0; else if (q > 1) q = 1; const p = k === 0 ? q : k === 1 ? 0 : 1 - q; if (k === 0) q = 0;
      const ex = px - ux * p - vx * q, ey = py - uy * p - vy * q, ez = pz - uz * p - vz * q, e = ex * ex + ey * ey + ez * ez; if (e < best) { best = e; S = p; T = q; }
    }
    s = S; t = T;
  }
  w[0] = 1 - s - t; w[1] = s; w[2] = t; const ex = px - ux * s - vx * t, ey = py - uy * s - vy * t, ez = pz - uz * s - vz * t; return ex * ex + ey * ey + ez * ez;
}
function slide(g, h, kg, kh, broad) {
  const I = g.index.array, J = h.index.array, P = g.attributes.position.array, Q = h.attributes.position.array, m = I.length / 3, l = J.length / 3, odd = Math.max(1e-6, g.boundingSphere?.radius || 1) ** 2 * 0.4;
  const mid = (P, I, t, o) => { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3; o[t * 3] = (P[a] + P[b] + P[c]) / 3; o[t * 3 + 1] = (P[a + 1] + P[b + 1] + P[c + 1]) / 3; o[t * 3 + 2] = (P[a + 2] + P[b + 2] + P[c + 2]) / 3; }, cg = new Float32Array(m * 3), ch = new Float32Array(l * 3), ah = new Float32Array(l), rh = new Float32Array(l);
  for (let t = 0; t < m; t++) mid(P, I, t, cg);
  for (let t = 0; t < l; t++) { mid(Q, J, t, ch); const a = J[t * 3] * 3, b = J[t * 3 + 1] * 3, c = J[t * 3 + 2] * 3, ux = Q[b] - Q[a], uy = Q[b + 1] - Q[a + 1], uz = Q[b + 2] - Q[a + 2], vx = Q[c] - Q[a], vy = Q[c + 1] - Q[a + 1], vz = Q[c + 2] - Q[a + 2]; ah[t] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); for (const i of [a, b, c]) rh[t] = Math.max(rh[t], Math.hypot(Q[i] - ch[t * 3], Q[i + 1] - ch[t * 3 + 1], Q[i + 2] - ch[t * 3 + 2])); }
  // by height, so that a search can start level with its place and stop when what is left is too high or too low
  const byY = (c, n) => { const o = Array.from({ length: n }, (_, i) => i).sort((a, b) => c[a * 3 + 1] - c[b * 3 + 1]); return { o, y: Float32Array.from(o, (i) => c[i * 3 + 1]) }; }, SG = byY(cg, m);
  const level = (y, v) => { let a = 0, b = y.length; while (a < b) { const c = (a + b) >> 1; if (y[c] < v) a = c + 1; else b = c; } return a; };
  // the largest choose first
  const goes = new Int32Array(m).fill(-1), turn = new Uint8Array(m), extra = [], order = Array.from({ length: l }, (_, i) => i).sort((a, b) => ah[b] - ah[a]), sq = (a, b) => (P[a] - Q[b]) ** 2 + (P[a + 1] - Q[b + 1]) ** 2 + (P[a + 2] - Q[b + 2]) ** 2;
  for (const T of order) {
    const a = J[T * 3] * 3, b = J[T * 3 + 1] * 3, c = J[T * 3 + 2] * 3, x = ch[T * 3], y = ch[T * 3 + 1], z = ch[T * 3 + 2], k = kh ? kh[J[T * 3]] : 0; let best = 1e30, bt = -1, br = 0;
    for (let hi = level(SG.y, y), lo = hi - 1; lo >= 0 || hi < m;) {      // (by height alone first: most are out of the question)
      const dl = lo >= 0 ? y - SG.y[lo] : 1e15, dh = hi < m ? SG.y[hi] - y : 1e15, dy = dl < dh ? dl : dh; if (dy * dy * 3 >= best) break; const t = dl < dh ? SG.o[lo--] : SG.o[hi++];
      if (goes[t] >= 0) continue; const far = kg && kg[I[t * 3]] !== k ? odd : 0, dx = cg[t * 3] - x, dv = cg[t * 3 + 1] - y, dz = cg[t * 3 + 2] - z; if ((dx * dx + dv * dv + dz * dz) * 3 + far >= best) continue;
      const i = I[t * 3] * 3, j = I[t * 3 + 1] * 3, n = I[t * 3 + 2] * 3, r0 = sq(i, a) + sq(j, b) + sq(n, c), r1 = sq(i, b) + sq(j, c) + sq(n, a), r2 = sq(i, c) + sq(j, a) + sq(n, b), r = r0 <= r1 && r0 <= r2 ? 0 : r1 <= r2 ? 1 : 2, d = (r === 0 ? r0 : r === 1 ? r1 : r2) + far; if (d < best) { best = d; bt = t; br = r; }
    }
    if (bt < 0) extra.push(T); else { goes[bt] = T; turn[bt] = br; }
  }
  // corners: [from, weights over the three corners of T]
  const whole = new Map(), part = new Map(), nh = Q.length / 3, src = [], dst = [], idx = [], w = [0, 0, 0];
  const corner = (i, T, wa, wb, wc) => { const v = wa === 1 ? 0 : wb === 1 ? 1 : wc === 1 ? 2 : -1, at = v < 0 ? part : whole, k = v < 0 ? ((i * l + T) * 10001 + Math.round(wa * 1e4)) * 10001 + Math.round(wb * 1e4) : i * nh + J[T * 3 + v]; let n = at.get(k); if (n === undefined) { n = src.length; at.set(k, n); src.push(i); dst.push(T, wa, wb, wc); } return n; };
  // what each of the rest lies down on. Neighbours mostly lie on the same one, so the last answer is tried first, and nearly all the others are then too far off to be looked at
  const near = new Float64Array(l * 4), bark = new Uint8Array(l); for (let s = 0; s < l; s++) { near[s * 4] = ch[s * 3]; near[s * 4 + 1] = ch[s * 3 + 1]; near[s * 4 + 2] = ch[s * 3 + 2]; near[s * 4 + 3] = rh[s]; bark[s] = kh ? kh[J[s * 3]] : 0; } let last = 0;
  const lies = new Int32Array(m).fill(-1), find = (t) => {
    const x = cg[t * 3], y = cg[t * 3 + 1], z = cg[t * 3 + 2], k = kg ? kg[I[t * 3]] : 0, far = (s) => (kh && bark[s] !== k ? odd * 0.02 : 0), to = (s) => nearest(Q, J[s * 3] * 3, J[s * 3 + 1] * 3, J[s * 3 + 2] * 3, x, y, z, w) + far(s); let T = last, best = to(last), r = Math.sqrt(best);
    for (let s = 0, o = 0; s < l; s++, o += 4) { const dx = near[o] - x, dy = near[o + 1] - y, dz = near[o + 2] - z, e = near[o + 3] + r; if (dx * dx + dy * dy + dz * dz >= e * e || s === last) continue; const d = to(s); if (d < best) { best = d; T = s; r = Math.sqrt(d); } }
    return (last = T);
  };
  for (let t = 0; t < m; t++) if (goes[t] < 0) lies[t] = find(t);
  // Large sheets: a corner that several share goes to one place, the nearest on what any of them lies on, else the sheet tears along its seams on the way
  const S = [null, null, null], M = [0, 0, 0], on = new Map(), node = [], flat = (Math.max(1e-6, g.boundingSphere?.radius || 1) * 0.005) ** 2, leafy = (t) => broad && !(kg && kg[I[t * 3]]), off = (T, p) => nearest(Q, J[T * 3] * 3, J[T * 3 + 1] * 3, J[T * 3 + 2] * 3, p[0], p[1], p[2], w); let slim = null;
  if (broad) {
    slim = ah.map((a, t) => { let e = 0; for (let k = 0; k < 3; k++) { const i = J[t * 3 + k] * 3, j = J[t * 3 + (k + 1) % 3] * 3; e = Math.max(e, (Q[i] - Q[j]) ** 2 + (Q[i + 1] - Q[j + 1]) ** 2 + (Q[i + 2] - Q[j + 2]) ** 2); } return (0.05 * a) ** 2 / (e || 1); });
    for (let t = 0; t < m; t++) if (leafy(t)) for (let q = 0; q < 3; q++) { const i = I[t * 3 + q], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], key = x * 7919 + y * 104729 + z * 1299709, T = goes[t] < 0 ? lies[t] : goes[t]; let c = node[i]; if (!c) { for (c = on.get(key); c && (c.x !== x || c.y !== y || c.z !== z);) c = c.next; if (!c) on.set(key, (c = { L: [], T: -1, w: null, p: null, x, y, z, next: on.get(key) })); node[i] = c; } if (!c.L.includes(T)) c.L.push(T); }
  }
  const shared = (i) => { const c = node[i]; if (c.T >= 0) return c; const x = P.subarray(i * 3, i * 3 + 3); let best = 1e30; for (const T of c.L) { const d = off(T, x); if (d < best) { best = d; c.T = T; c.w = [w[0], w[1], w[2]]; } } c.p = [0, 1, 2].map((j) => Q[J[c.T * 3] * 3 + j] * c.w[0] + Q[J[c.T * 3 + 1] * 3 + j] * c.w[1] + Q[J[c.T * 3 + 2] * 3 + j] * c.w[2]); return c; };
  for (let t = 0; t < m; t++) {
    let T = goes[t], stays = false; const leaf = leafy(t); if (T >= 0) {
      for (let k = 0; k < 3; k++) { const c = (k + turn[t]) % 3, i = I[t * 3 + k]; idx.push(corner(i, T, c === 0 ? 1 : 0, c === 1 ? 1 : 0, c === 2 ? 1 : 0)); if (leaf && !stays) stays = off(T, shared(i).p) > flat * 0.15; }
      if (!stays) continue;      // it reaches past what it becomes, and would tear off its neighbours: then one stays with them, and another, the same at first, goes
    } else T = lies[t];
    let ok = leaf; if (ok) { for (let q = 0; q < 3; q++) S[q] = shared(I[t * 3 + q]); ok = S[0].T !== T || S[1].T !== T || S[2].T !== T; }      // (only where it then still lies on the far plant)
    for (let e = 0; e < 4 && ok; e++) { let d = 1e30, lim = flat; for (let j = 0; j < 3; j++) M[j] = e === 3 ? (S[0].p[j] + S[1].p[j] + S[2].p[j]) / 3 : (S[e].p[j] + S[(e + 1) % 3].p[j]) / 2; for (const c of S) { d = Math.min(d, off(c.T, M)); lim = Math.min(lim, slim[c.T]); } ok = d < lim; }
    for (let q = 0; q < 3; q++) { const i = I[t * 3 + q]; if (ok) { const c = S[q]; idx.push(corner(i, c.T, c.w[0], c.w[1], c.w[2])); continue; } nearest(Q, J[T * 3] * 3, J[T * 3 + 1] * 3, J[T * 3 + 2] * 3, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], w); idx.push(corner(i, T, w[0], w[1], w[2])); }
  }
  // (fewer triangles near than far: it happens to small things. The missing ones open out of a point)
  for (const T of extra) { let b = 0, bd = 1e30; for (let i = 0; i < P.length / 3; i++) { const d = (P[i * 3] - ch[T * 3]) ** 2 + (P[i * 3 + 1] - ch[T * 3 + 1]) ** 2 + (P[i * 3 + 2] - ch[T * 3 + 2]) ** 2; if (d < bd) { bd = d; b = i; } } idx.push(corner(b, T, 1, 0, 0), corner(b, T, 0, 1, 0), corner(b, T, 0, 0, 1)); }
  const G = new THREE.BufferGeometry(), n = src.length;
  [...NAMES, ...(g.attributes.line ? ['line'] : [])].forEach((name, j) => {
    const a = g.attributes[name], b = h.attributes[name], s = a.itemSize, K = a.array.constructor, A = new K(n * s), B = new K(n * s), whole = K !== Float32Array;
    for (let i = 0; i < n; i++) { const T = dst[i * 4], x = J[T * 3] * s, y = J[T * 3 + 1] * s, z = J[T * 3 + 2] * s; for (let c = 0; c < s; c++) { A[i * s + c] = a.array[src[i] * s + c]; const v = b.array[x + c] * dst[i * 4 + 1] + b.array[y + c] * dst[i * 4 + 2] + b.array[z + c] * dst[i * 4 + 3]; B[i * s + c] = whole ? Math.round(v) : v; } }
    G.setAttribute(name, new THREE.BufferAttribute(A, s, a.normalized)); G.setAttribute(TO[j], new THREE.BufferAttribute(B, s, a.normalized));
  });
  G.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), 1)); G.boundingSphere = g.boundingSphere; G.boundingBox = g.boundingBox; return G;
}
