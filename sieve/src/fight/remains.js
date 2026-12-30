// What is left of a beast: it comes apart where it stood, the pieces fall, roll flat and stay. From then on each heap is one still body on the ground: nothing in it moves or thinks,
// it is only drawn. What lies where is kept with the world (memory.remains), and is laid out again, the same, when one comes back.
//   new Remains(F, place)      from(beast) breaks one apart      update(dt)      dispose()
// The pieces are cut once for each kind, bone by bone; how they come to lie follows from the record alone { s: kind, p: where, f: facing, k: size, r: seed, o: only these bones }.
import * as THREE from '../three.js';
import { huskMat } from '../life/creature-mat.js';
import { speciesOf, release, grown } from '../life/fauna.js';
import { cast, casters } from '../gfx/materials.js';
import { Rng, hash3 } from '../core/hash.js';

const MOST = 90, LIVE = 56, NEAR = 190, FAR = 225, PARTS = { small: 5, medium: 7, large: 10, mighty: 14 }, V = THREE.Vector3, { hypot, sqrt, min, max, abs, PI } = Math;
const M = new THREE.Matrix4(), N = new THREE.Matrix4(), A = new V(), B = new V(), S = new V(), Q = new THREE.Quaternion(), norm = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const turned = (r, q) => { const u = r.next(), a = r.next() * 2 * PI, b = r.next() * 2 * PI, s = sqrt(1 - u), t = sqrt(u); return q.set(s * Math.sin(a), s * Math.cos(a), t * Math.sin(b), t * Math.cos(b)); };

// a skin cut into pieces: [{ bone, at (its middle, in the body at rest), r, geo }]
function cut(spec, X, geo) {
  const P = geo.attributes.position, W = geo.attributes.skinWeight, I = geo.attributes.skinIndex, ix = geo.index, n = ix.count / 3, r = new Rng(spec.seed >>> 0, 'husk'), par = X.rig.parent, own = new Int32Array(n), area = new Map(), mid = new Float32Array(n * 3), size = new Float32Array(n); let all = 0;
  for (let t = 0; t < n; t++) { const v = [0, 1, 2].map((k) => ix.getX(t * 3 + k)); A.fromBufferAttribute(P, v[1]); B.fromBufferAttribute(P, v[2]); S.fromBufferAttribute(P, v[0]); mid[t * 3] = (A.x + B.x + S.x) / 3; mid[t * 3 + 1] = (A.y + B.y + S.y) / 3; mid[t * 3 + 2] = (A.z + B.z + S.z) / 3; A.sub(S); B.sub(S); size[t] = A.cross(B).length() / 2 + 1e-9; const b = v.map((i) => (W.getX(i) >= W.getY(i) ? I.getX(i) : I.getY(i))); own[t] = b[1] === b[2] ? b[1] : b[0]; if (X.ring && own[t] >= X.ring.b && own[t] < X.ring.b + X.ring.n) { own[t] = -1; continue; } area.set(own[t], (area.get(own[t]) || 0) + size[t]); all += size[t]; }
  // the least go with what they hang on, until there are few enough
  const most = PARTS[spec.cls] || 7, to = new Map(), root = (b) => { while (to.has(b)) b = to.get(b); return b; }; for (let g = 0; g < 80 && area.size > 1; g++) { const [b, a] = [...area].reduce((x, y) => (y[1] < x[1] ? y : x)); if (area.size <= most && a > all * .035) break; let q = par[b]; while (q >= 0 && (root(q) === b || !area.has(root(q)))) q = par[q]; q = q >= 0 ? root(q) : [...area].filter((x) => x[0] !== b).reduce((x, y) => (y[1] > x[1] ? y : x))[0]; to.set(b, q); area.set(q, area.get(q) + a); area.delete(b); }
  let G = [...area.keys()].map((b) => ({ bone: b, t: [], a: 0 })); const by = new Map(G.map((g) => [g.bone, g])); for (let t = 0; t < n; t++) { if (own[t] < 0) continue; const g = by.get(root(own[t])); g.t.push(t); g.a += size[t]; }
  // what is still too big breaks across, along a jagged line
  for (let k = 0; k < 6 && G.length < most + 4; k++) { const g = G.reduce((x, y) => (y.a > x.a ? y : x)); if (g.a < all * (G.length < 4 ? .2 : .36) || g.t.length < 24) break; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const t of g.t) for (let j = 0; j < 3; j++) { lo[j] = min(lo[j], mid[t * 3 + j]); hi[j] = max(hi[j], mid[t * 3 + j]); } const L = hi.map((v, j) => v - lo[j]), j = L.indexOf(max(...L)), o = (j + 1) % 3, w = (j + 2) % 3, at = lo[j] + L[j] * r.range(.42, .58), f = r.range(5, 9) / L[j], ph = r.range(0, 6), one = { bone: g.bone, t: [], a: 0 }, two = { bone: g.bone, t: [], a: 0 }; for (const t of g.t) { const x = mid[t * 3 + j] - at + L[j] * .11 * (Math.sin(mid[t * 3 + o] * f + ph) + Math.sin(mid[t * 3 + w] * f * 1.7 + ph * 2)), q = x < 0 ? one : two; q.t.push(t); q.a += size[t]; } if (!one.t.length || !two.t.length) break; G.splice(G.indexOf(g), 1, one, two); }
  const names = ['normal', 'color', 'mat', 'aSkin']; return G.filter((g) => g.t.length > 1).map((g) => {
    const seen = new Map(), idx = [], src = []; for (const t of g.t) for (let k = 0; k < 3; k++) { const v = ix.getX(t * 3 + k); let i = seen.get(v); if (i === undefined) { i = src.length; seen.set(v, i); src.push(v); } idx.push(i); }
    const c = [0, 0, 0]; for (const v of src) { c[0] += P.getX(v); c[1] += P.getY(v); c[2] += P.getZ(v); } for (let j = 0; j < 3; j++) c[j] /= src.length; const p = new Float32Array(src.length * 3), o = new Float32Array(src.length * 3); let rad = 0; src.forEach((v, i) => { const x = P.getX(v), y = P.getY(v), z = P.getZ(v); o[i * 3] = x; o[i * 3 + 1] = y; o[i * 3 + 2] = z; p[i * 3] = x - c[0]; p[i * 3 + 1] = y - c[1]; p[i * 3 + 2] = z - c[2]; rad = max(rad, hypot(x - c[0], y - c[1], z - c[2])); });
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('aB', new THREE.BufferAttribute(o, 3)); for (const nm of names) { const a = geo.attributes[nm]; if (!a) continue; const s = nm === 'normal' ? 3 : a.itemSize, d = new Float32Array(src.length * s); src.forEach((v, i) => { for (let k = 0; k < s; k++) d[i * s + k] = a.getComponent(v, k); }); q.setAttribute(nm, new THREE.BufferAttribute(d, s)); } q.setIndex(idx); q.boundingSphere = new THREE.Sphere(new V(), rad); return { bone: g.bone, at: c, r: rad, geo: q };
  });
}

export class Remains {
  constructor(F, place) { this.F = F; this.place = place; this.L = place.memory.remains || (place.memory.remains = []); this.kinds = new Map(); this.live = new Map(); this.air = []; this.t = 0; }
  _kind(spec) {
    let K = this.kinds.get(spec.id); if (K) return K; const s = speciesOf(spec, this.place.world); try { const X = s.plan, m = X.mark; K = { spec, parts: cut(spec, X, s.geo[0]), mat: huskMat({ size: ['fish', 'leviathan', 'fly'].includes(X.kind) ? X.length : X.height, mark: [...X.C.mark, m.kind], pat: [m.scale * 3, m.k, 0, m.off], inner: spec.colors.glow }) }; } finally { release(s); } this.kinds.set(spec.id, K); return K;
  }
  // how the pieces of one come to lie: [{ p, q }], places counted from where it stood
  _rest(d, K) {
    const r = new Rng(d.r, 'lie'), F = this.F, u = norm(d.p), dot = d.f[0] * u[0] + d.f[1] * u[1] + d.f[2] * u[2], f = norm(d.f.map((v, i) => v - u[i] * dot)), x = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]], R = hypot(...d.p), wide = K.parts.reduce((a, c) => max(a, c.r), 0) * d.k, best = new THREE.Quaternion(), o = [];
    for (const c of K.parts) {
      const a = r.range(0, 2 * PI), away = r.range(.2, .75) * wide + .12, sx = c.at[0] * d.k * .95 + Math.sin(a) * away, sz = c.at[2] * d.k * .95 + Math.cos(a) * away, p = [0, 1, 2].map((i) => d.p[i] + x[i] * sx + f[i] * sz), l = hypot(...p); let g = F.alt(p) + F.terra.R; if (abs(g - R) > 1.5 + wide) g = R; for (let i = 0; i < 3; i++) p[i] *= g / l;
      // of a dozen ways to lie, the flattest
      const G = c.geo.attributes.position, n = G.count, step = max(1, n >> (K.spec.clan ? 8 : 6)); let low = 1e9, lift = 0; for (let k = 0; k < 14; k++) { turned(r, Q); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i += step) { A.fromBufferAttribute(G, i).applyQuaternion(Q); const h = A.x * u[0] + A.y * u[1] + A.z * u[2]; lo = min(lo, h); hi = max(hi, h); } if (hi - lo < low) { low = hi - lo; lift = -lo; best.copy(Q); } }
      const h = (lift - low * .1) * d.k; o.push({ p: p.map((v, i) => v + u[i] * h - d.p[i]), q: best.clone(), h: low * d.k });
    }
    return o;
  }
  // all of it as one body
  _still(d, K, L) {
    let nv = 0, ni = 0; for (const c of K.parts) { nv += c.geo.attributes.position.count; ni += c.geo.index.count; } const g = new THREE.BufferGeometry(), at = {}; for (const k in K.parts[0].geo.attributes) { const s = K.parts[0].geo.attributes[k].itemSize; at[k] = new Float32Array(nv * s); g.setAttribute(k, new THREE.BufferAttribute(at[k], s)); } const ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v0 = 0, i0 = 0;
    K.parts.forEach((c, k) => { const s = c.geo.attributes, n = s.position.count, o = L[k]; for (let i = 0; i < n; i++) { A.fromBufferAttribute(s.position, i).multiplyScalar(d.k).applyQuaternion(o.q); at.position.set([A.x + o.p[0], A.y + o.p[1], A.z + o.p[2]], (v0 + i) * 3); A.fromBufferAttribute(s.normal, i).applyQuaternion(o.q); at.normal.set([A.x, A.y, A.z], (v0 + i) * 3); } for (const q in at) if (q !== 'position' && q !== 'normal') at[q].set(s[q].array, v0 * s[q].itemSize); const J = c.geo.index; for (let i = 0; i < J.count; i++) ix[i0 + i] = J.getX(i) + v0; v0 += n; i0 += J.count; });
    g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, K.mat); m.raycast = () => {}; this.F.stage.add(m, d.p); this.live.set(d, m);
  }
  _rid(m) { casters.delete(m); this.F.stage.remove(m); }
  // only some of its bones: { o: these }
  _some(K, o) { return o ? { ...K, parts: K.parts.filter((c) => o.includes(c.bone)) } : K; }
  // the beast as it stands now, in pieces. bones: only what broke off (beasts/wonders.js); what broke off before is not there any more
  from(b, bones = null) {
    let K; try { K = this._kind(b.spec); } catch (e) { console.error('remains:', e); return; } const off = b.c.pose.lost?.flatMap((q) => q.set), only = bones || (off ? K.parts.map((c) => c.bone).filter((x) => !off.includes(x)) : null); K = this._some(K, only); if (!K.parts.length) return; const u = norm(b.pos), R = this.F.alt(b.pos) + this.F.terra.R, d = { s: b.spec.id, p: u.map((v) => Math.round(v * R * 100) / 100), f: norm(b.f).map((v) => Math.round(v * 1000) / 1000), k: Math.round(b.k * 1000) / 1000, r: hash3(b.spec.seed, this.L.length, Math.round(this.F.g.t * 60)) >>> 0, ...(only && { o: K.parts.map((c) => c.bone) }) };
    this.L.push(d); while (this.L.length > MOST) { const x = this.L.shift(), m = this.live.get(x); if (m) { this._rid(m); m.geometry.dispose(); this.live.delete(x); } }
    const rest = this._rest(d, K), D = b.c.pose.data, r = new Rng(d.r, 'air'), o = { d, K, rest, t: 0, end: 0, bits: [] }; M.compose(A.set(0, 0, 0), b.c.root.quaternion, S.setScalar(b.k)); K.parts.forEach((c, i) => { N.fromArray(D, c.bone * 16).premultiply(M); const p = new V(...c.at).applyMatrix4(N), q = new THREE.Quaternion(); N.decompose(A, q, S); const from = [p.x + b.pos[0] - d.p[0], p.y + b.pos[1] - d.p[1], p.z + b.pos[2] - d.p[2]], fall = max(0, (from[0] - rest[i].p[0]) * u[0] + (from[1] - rest[i].p[1]) * u[1] + (from[2] - rest[i].p[2]) * u[2]), up = r.range(.25, .7) * (.5 + .5 * sqrt(b.k * c.r)), T = min(2.6, sqrt(2 * up / 14) + sqrt(2 * (fall + up) / 14)), m = new THREE.Mesh(c.geo, K.mat); m.scale.setScalar(d.k); m.raycast = () => {}; const at = [0, 0, 0]; this.F.stage.add(m, at); cast(m); o.bits.push({ m, at, from, q, up, fall, T, spin: new V(...norm([r.gauss(), r.gauss(), r.gauss() + .01])), n: r.range(2, 6), down: false }); o.end = max(o.end, T + .3); }); o.u = u; this.air.push(o); this._fly(o, 0);
  }
  _fly(o, dt) {
    o.t += dt; for (let i = 0; i < o.bits.length; i++) {
      const b = o.bits[i], R = o.rest[i], k = min(1, o.t / b.T), left = max(0, o.t - b.T), v0 = sqrt(28 * b.up), h = k < 1 ? b.fall + v0 * o.t - 7 * o.t * o.t : max(0, Math.sin(min(1, left / .22) * PI)) * min(.16, R.h * .4) * (left < .22 ? 1 : 0); for (let j = 0; j < 3; j++) { const flat0 = b.from[j] - o.u[j] * b.fall; b.at[j] = o.d.p[j] + flat0 + (R.p[j] - flat0) * k + o.u[j] * max(0, h); }
      b.m.quaternion.copy(b.q).slerp(R.q, k * k * (3 - 2 * k)); if (k < 1) b.m.quaternion.premultiply(Q.setFromAxisAngle(b.spin, b.n * Math.sin(k * PI))); if (k >= 1 && !b.down) { b.down = true; const s = o.K.parts[i].r * o.d.k; if (s > .22) this.F.burst('dust', b.at, null, min(2.2, s)); }
    }
  }
  update(dt) {
    for (let i = this.air.length - 1; i >= 0; i--) { const o = this.air[i]; this._fly(o, dt); if (o.t < o.end) continue; for (const b of o.bits) this._rid(b.m); this.air.splice(i, 1); if (this.L.includes(o.d)) { this._still(o.d, o.K, o.rest); this._shade(o.d, this.live.get(o.d)); } }
    if ((this.t -= dt) > 0) return; this.t = .35; const P = this.F.g.stage.eye; for (const [d, m] of this.live) { if (dist(d.p, P) > FAR) { this._rid(m); m.geometry.dispose(); this.live.delete(d); } else this._shade(d, m); }
    if (this.live.size >= LIVE || !this.F.wild) return; let to = null, m = NEAR; for (const d of this.L) { if (this.live.has(d) || this.air.some((o) => o.d === d)) continue; const l = dist(d.p, P); if (l < m && abs(this.F.alt(d.p) + this.F.terra.R - hypot(...d.p)) < 2.5) { m = l; to = d; } } if (!to) return;      // one in a cave waits until one is in there
    const spec = this.F.wild.all.find((s) => s.id === to.s); if (!spec) { this.L.splice(this.L.indexOf(to), 1); return; } if (!this.kinds.has(spec.id) && !grown(spec)) return; try { const K = this._some(this._kind(spec), to.o); this._still(to, K, this._rest(to, K)); } catch (e) { console.error('remains:', e); this.L.splice(this.L.indexOf(to), 1); }
  }
  _shade(d, m) { const on = dist(d.p, this.F.g.stage.eye) < 38; if (on !== casters.has(m)) cast(m, on); }
  dispose() { for (const o of this.air) for (const b of o.bits) this._rid(b.m); for (const m of this.live.values()) { this._rid(m); m.geometry.dispose(); } for (const K of this.kinds.values()) { K.parts.forEach((c) => c.geo.dispose()); K.mat.dispose(); } this.air = []; this.live.clear(); this.kinds.clear(); }
}
