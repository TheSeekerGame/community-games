// What is seen of a weapon beside itself, on any ground and round any world: every piece knows its own.
//   Held: one weapon that moves, where its edge is and how fast      Lash: the plates of a whip, how they hang and run out      Wake: the air it stirred      Ghost: a grey one of oneself      Pieces: chips that fly, slabs and spikes that rise out of the ground, stones that fall      rnd(b, a): a number from a to b
import * as THREE from '../three.js';
import { lit, fx, cast, casters, LAYER } from '../gfx/materials.js';
import { Mesher } from '../gfx/kit.js';
import { Rng } from '../core/hash.js';
import { clamp, smooth, len } from '../core/math.js';

const V = new THREE.Vector3(), U = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), dice = new Rng(23, 'bits'), VEC = ['position', 'normal', 'color', 'mat'];
const wrap = (a) => a - Math.round(a / 6.2832) * 6.2832;
export const rnd = (b = 1, a = 0) => dice.range(a, b);
const attr = (g, names, n, size = 4, make = THREE.InstancedBufferAttribute) => names.map((k) => { const a = new make(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });

// where a weapon went a moment ago, as air that was stirred: grey, thin, gone at once. The strip is what the weapon really swept
const WAKE_V = 'attribute vec4 iS; uniform float uNow; varying vec3 q; void main(){ q = vec3((uNow - iS.x) / 0.2, iS.y, iS.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); q.z *= step(q.x, 1.0); }';
const WAKE_F = 'precision highp float; uniform float uGain; varying vec3 q; void main(){ float a = clamp(1.0 - q.x, 0.0, 1.0), y = q.y, s = 0.55 + 0.45 * sin(y * 41.0 + sin(y * 17.0) * 3.0), e = smoothstep(0.0, 0.75, y) * smoothstep(1.0, 0.93, y); a = a * a * q.z * e * (0.35 + 0.65 * s) * 0.3; if (a < 0.003) discard; gl_FragColor = vec4(vec3(0.42, 0.40, 0.38) * uGain * a, a); }';
class Wake {
  constructor(X) {
    const n = this.n = 44, g = this.g = new THREE.BufferGeometry(), I = []; [this.p] = attr(g, ['position'], n * 2, 3, THREE.BufferAttribute); [this.s] = attr(g, ['iS'], n * 2, 4, THREE.BufferAttribute); for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); this.now = { value: 0 }; this.i = 0; this.org = [0, 0, 0]; this.last = -9;
    this.m = fx(new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'wake', uniforms: { uNow: this.now, uGain: X.uGain }, vertexShader: WAKE_V, fragmentShader: WAKE_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), 7); this.m.frustumCulled = this.m.visible = false; X.stage.add(this.m, this.org); this.stage = X.stage;
  }
  // from a (near the hand) to b (the tip), k how fast it goes 0..1. Between two blows it begins anew, where one stands then
  add(a, b, k) {
    const n = this.n, P = this.p.array, S = this.s.array; if (k < 0.02 && this.now.value - this.last > 0.25) { this.clear(); return; } if (k >= 0.02) this.last = this.now.value; if (!this.i) for (let j = 0; j < 3; j++) this.org[j] = a[j]; if (this.i >= n) { P.copyWithin(0, 6 * 12); S.copyWithin(0, 8 * 12); this.i = n - 12; }
    const i = this.i++, O = this.org; for (let j = 0; j < 3; j++) { P[i * 6 + j] = a[j] - O[j]; P[i * 6 + 3 + j] = b[j] - O[j]; } for (const e of [0, 1]) { S[i * 8 + e * 4] = this.now.value; S[i * 8 + e * 4 + 1] = e; S[i * 8 + e * 4 + 2] = k; } this.g.setDrawRange(0, (this.i - 1) * 6); this.m.visible = this.i > 1; this.p.needsUpdate = this.s.needsUpdate = true;
  }
  clear() { this.i = 0; this.m.visible = false; }
  dispose() { this.stage.remove(this.m); this.g.dispose(); this.m.material.dispose(); }
}

// put() is for what is there for one picture only: links of a chain, plates of a shield, a spear in the ground
export class Pieces {
  constructor(W) {
    this.W = W; const b = new Mesher().paint([1, 1, 1], { gloss: 0.08 }).ball(0.5, { detail: 1, warp: (v) => { const k = 0.62 / Math.max(Math.abs(v[0]), Math.abs(v[1]) * 0.9, Math.abs(v[2])); return 0.55 * Math.min(k, 1.35) + 0.3 + 0.12 * Math.sin(v[0] * 9 + v[2] * 5 + v[1] * 7); } }), base = b.build({ crease: 8 }), n = this.n = 230, g = this.g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of VEC) g.setAttribute(k, base.attributes[k]); this.a = attr(g, ['iA', 'iQ', 'iT', 'iZ'], n); g.instanceCount = 0;
    const rot = (v) => `${v} + 2.0 * cross(iQ.xyz, cross(iQ.xyz, ${v}) + iQ.w * ${v})`; this.m = cast(new THREE.Mesh(g, lit({ name: 'pieces', wrap: 0.15, extra: { parsV: 'attribute vec4 iA, iQ, iT, iZ; varying vec4 vT;', parsF: 'varying vec4 vT;', vert: `transformed = transformed * iZ.xyz; objectNormal = normalize(objectNormal / iZ.xyz); transformed = ${rot('transformed')}; objectNormal = ${rot('objectNormal')}; transformed += iA.xyz; vT = iT;`, frag: 'alb = vT.rgb; glow = max(glow, vT.a);' } }))); this.m.frustumCulled = this.m.visible = false; this.m.raycast = () => {}; this.org = W.you.pos.slice(); W.X.stage.add(this.m, this.org); this.L = []; this.c = 0;
  }
  put(p, q, s, c, glow = 0) { if (this.c >= this.n) return; const O = this.org; if (!this.c) for (let j = 0; j < 3; j++) O[j] = this.W.you.pos[j]; const i = this.c++ * 4, [A, Q, T, Z] = this.a.map((x) => x.array); for (let j = 0; j < 3; j++) { A[i + j] = p[j] - O[j]; T[i + j] = c[j]; Z[i + j] = Math.max(1e-3, s[j]); } Q[i] = q.x; Q[i + 1] = q.y; Q[i + 2] = q.z; Q[i + 3] = q.w; T[i + 3] = glow; }
  _new(o) { if (this.L.length > 170) this.L.shift(); this.L.push({ t: 0, glow: 0, ...o }); }
  // how high the ground is where something thrown from p at v comes down: asked once, not in every picture
  _floor(p, v) { const u = this.W.you.up, up = v[0] * u[0] + v[1] * u[1] + v[2] * u[2], t = Math.max(0.1, up / 7), q = [0, 1, 2].map((i) => p[i] + (v[i] - u[i] * up) * t); return len(this.W.drop(q)); }
  fly(p, v, s, c, life = 1.4, glow = 0) { const u = this.W.you.up; this._new({ p: p.slice(), v: v.slice(), q: new THREE.Quaternion(rnd(1, -1), rnd(1, -1), rnd(1, -1), rnd(1, -1)).normalize(), w: rnd(18, 6), ax: new THREE.Vector3(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]).normalize(), s, c, life: life * rnd(1.3, 0.7), glow, low: this._floor(p, v) + s[1] * 0.3 }); }
  // a stone that comes down on p, and what happens then
  fall(p, s, c, then) { const { up: u, e, n } = this.W.you; this._new({ p: [0, 1, 2].map((i) => p[i] + u[i] * 8 - e[i] * 0.8 - n[i] * 0.5), v: [0, 1, 2].map((i) => e[i] * 3.2 - u[i] * 26 + n[i] * 2), q: new THREE.Quaternion(rnd(), rnd(), 0.3, 0.4).normalize(), w: 5, ax: new THREE.Vector3(...e), s: [s, s * 1.2, s], c, life: 1.5, then, low: len(p) + s * 0.36 }); }
  // out of the ground at p, leaning along d: a slab, or thin and tall as a spike
  rise(p, d, h, c, { wait = 0, life = 1.5, thin = false, tall = 1 } = {}) { const u = this.W.you.up, q = new THREE.Quaternion().setFromAxisAngle(V.set(u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]).normalize(), thin ? rnd(0.45, 0.2) : rnd(0.85, 0.45)).multiply(Q1.setFromUnitVectors(Y, U.set(u[0], u[1], u[2]))).multiply(Q1.setFromAxisAngle(Y, rnd(6))); this._new({ p: p.slice(), q, s: thin ? [0.17, h * 1.5, 0.15] : [h * rnd(0.8, 0.5), h * 1.5 * tall, h * rnd(0.52, 0.3)], c, t: -wait, life: life * rnd(1.15, 0.85), h: h * tall }); }
  update(dt) {
    const u = this.W.you.up, at = [0, 0, 0];
    for (let i = this.L.length - 1; i >= 0; i--) {
      const e = this.L[i], P = e.p; e.t += dt; if (e.t >= e.life) { this.L.splice(i, 1); continue; } if (e.t < 0) continue;
      if (e.h) { const f = Math.min(1, e.t / 0.09), up = (1 - (1 - f) ** 3) * (1 + 0.18 * Math.sin(Math.min(1, e.t / 0.2) * Math.PI)) * (1 - smooth(e.life - 0.55, e.life, e.t)), y = e.h * (-0.75 + 0.95 * up); for (let j = 0; j < 3; j++) at[j] = P[j] + u[j] * y; this.put(at, e.q, e.s, e.c); continue; }
      const v = e.v; let r = 0; for (let j = 0; j < 3; j++) { v[j] -= 14 * u[j] * dt; P[j] += v[j] * dt; r += P[j] * P[j]; } r = Math.sqrt(r);
      if (r < e.low) { let y = v[0] * u[0] + v[1] * u[1] + v[2] * u[2]; const k = e.low / r; if (e.then) { const f = e.then; e.then = null; f(); y = -5; } for (let j = 0; j < 3; j++) { P[j] *= k; v[j] = (v[j] - u[j] * y) * 0.6 + u[j] * (y < 0 ? y * -0.32 : y); } e.w *= 0.55; } if (e.w > 0.3) e.q.premultiply(Q1.setFromAxisAngle(e.ax, e.w * dt)); const k = 1 - smooth(e.life - 0.3, e.life, e.t); this.put(P, e.q, [e.s[0] * k, e.s[1] * k, e.s[2] * k], e.c, e.glow * k);
    }
    this.g.instanceCount = this.c; this.m.visible = this.c > 0; if (this.c) for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, this.c * 4); a.needsUpdate = true; } this.c = 0;
  }
  clear() { this.L.length = 0; }
  dispose() { this.W.X.stage.remove(this.m); casters.delete(this.m); this.g.dispose(); this.m.material.dispose(); }
}

// The plates of a whip, one after the other in the world. By themselves they hang, lie on the ground and are dragged behind; in a blow each goes where the hand pointed a moment before the one ahead of it, so that it runs out from the hand to the tip.
//   move(x: the Held, p, q, size, pull: how far they are drawn apart, want(i, o): which way plate i goes in a blow, much 0..1: how far that counts, dt)      near(x, z) as Held; then at: which part of its length was the nearest, 1 the tip
export class Lash {
  constructor(W, L) { this.W = W; this.L = L; const n = this.n = L.n; this.p = new Float64Array((n + 1) * 3); this.v = new Float64Array((n + 1) * 3); this.s = new Float64Array(n * 3 + 3); this.D = new Float32Array(n * 3); this.now = new Float64Array((n + 1) * 3); this.was = new Float64Array((n + 1) * 3); this.fresh = true; this.at = 1; this.o = [0, 0, 0]; }
  move(p, q, size, pull, want, much, dt) {
    const { n, p: P, v, s, D, o, W } = this, Y = W.you, u = Y.up, h = this.L.step * size * pull; V.set(0, 1, 0).applyQuaternion(q); const ax = V.x, ay = V.y, az = V.z, y0 = this.L.y * size, b = [p[0] + ax * y0, p[1] + ay * y0, p[2] + az * y0]; let far = 0; for (let j = 0; j < 3; j++) far += (P[j] - b[j]) ** 2;
    if (this.fresh || far > 36) { for (let i = 0; i <= n; i++) for (let j = 0; j < 3; j++) { P[i * 3 + j] = b[j] + (i < 5 ? [ax, ay, az][j] * (1 - i / 5) - u[j] * i / 5 : -u[j]) * h * i; v[i * 3 + j] = 0; } }
    const before = s.length ? P.slice() : null, live = dt > 0.003, low = (x, y, z) => (x - Y.pos[0]) * u[0] + (y - Y.pos[1]) * u[1] + (z - Y.pos[2]) * u[2] - 0.035;
    if (live) { const k = Math.exp(-dt * 3.2); for (let i = 1; i <= n; i++) for (let j = 0; j < 3; j++) { const e = i * 3 + j; v[e] = v[e] * k - u[j] * 15 * dt; P[e] += v[e] * dt; } }
    P[0] = b[0]; P[1] = b[1]; P[2] = b[2]; let sx = b[0], sy = b[1], sz = b[2];
    for (let i = 1; i <= n; i++) {
      const e = i * 3; let x = P[e] - P[e - 3], y = P[e + 1] - P[e - 2], z = P[e + 2] - P[e - 1]; const k = [0, 0.75, 0.4, 0.15][i] || 0, f = i > 1 ? 0.22 : 0, l0 = Math.hypot(x, y, z); x += ax * k * l0 + (i > 1 ? P[e - 3] - P[e - 6] : 0) * f; y += ay * k * l0 + (i > 1 ? P[e - 2] - P[e - 5] : 0) * f; z += az * k * l0 + (i > 1 ? P[e - 1] - P[e - 4] : 0) * f;      // the first ones are stiff, and none turns sharply from the one before
      if (much > 0) { want(i - 1, o); sx += o[0] * h; sy += o[1] * h; sz += o[2] * h; const l = Math.hypot(x, y, z) || 1; x = x / l * h * (1 - much) + (sx - P[e - 3]) * much; y = y / l * h * (1 - much) + (sy - P[e - 2]) * much; z = z / l * h * (1 - much) + (sz - P[e - 1]) * much; }
      let l = Math.hypot(x, y, z) || 1; x *= h / l; y *= h / l; z *= h / l; const c = low(P[e - 3] + x, P[e - 2] + y, P[e - 1] + z);
      if (c < 0) { const f = x * u[0] + y * u[1] + z * u[2], g = Math.max(-h * 0.98, Math.min(h * 0.98, f - c)); x -= u[0] * f; y -= u[1] * f; z -= u[2] * f; l = Math.hypot(x, y, z); if (l < h * 0.05) { x = -Y.n[0] - Y.e[0] * 0.4; y = -Y.n[1] - Y.e[1] * 0.4; z = -Y.n[2] - Y.e[2] * 0.4; l = Math.hypot(x, y, z); } const m = Math.sqrt(h * h - g * g) / l; x = x * m + u[0] * g; y = y * m + u[1] * g; z = z * m + u[2] * g; for (let j = 0; j < 3; j++) v[e + j] *= 0.8; }      // it lies on the ground
      P[e] = P[e - 3] + x; P[e + 1] = P[e - 2] + y; P[e + 2] = P[e - 1] + z; V.set(x, y, z).applyQuaternion(Q1.copy(q).invert()); D[e - 3] = V.x / h; D[e - 2] = V.y / h; D[e - 1] = V.z / h;
    }
    if (live && !this.fresh) for (let i = 3; i < v.length; i++) v[i] = clamp((P[i] - before[i]) / dt, -7, 7) * 0.5 + v[i] * 0.5; [this.now, this.was] = [this.was, this.now]; for (let i = 0; i <= n; i++) { const e = i * 3; let a = 0, f = 0, g = 0; for (let j = 0; j < 3; j++) { const d = P[e + j] - Y.pos[j]; a += d * Y.e[j]; f += d * Y.n[j]; g += d * u[j]; } this.now[e] = a; this.now[e + 1] = f; this.now[e + 2] = g; } if (this.fresh) this.was.set(this.now); this.fresh = false;
  }
  point(i, o) { for (let j = 0; j < 3; j++) o[j] = this.p[i * 3 + j]; return o; }
  near(x, z, steps) { const A = this.was, B = this.now, n = this.n; let m = 9; for (let k = 1; k <= steps; k++) { const f = k / steps, at = (i) => A[i] + (B[i] - A[i]) * f; for (let i = 1; i <= n; i++) { const e = i * 3; if (at(e + 2) > 2.4) continue; const ax = at(e - 3), az = at(e - 2), X = at(e) - ax, Z = at(e + 1) - az, l = X * X + Z * Z, t = l > 1e-6 ? clamp(((x - ax) * X + (z - az) * Z) / l, 0, 1) : 0, d = Math.hypot(ax + X * t - x, az + Z * t - z); if (d < m - 1e-3 || (d < m + 0.12 && i / n > this.at)) { this.at = i / n; m = Math.min(m, d); } } } return m; }
}

// one weapon that moves, in a hand (its place then hangs in the body's own frame) or by itself. a: a third of the way up, b: its tip, in the world
export class Held {
  constructor(W) { this.W = W; this.o = new THREE.Object3D(); this.wake = new Wake(W.X); this.a = [0, 0, 0]; this.b = [0, 0, 0]; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.q = new THREE.Quaternion(); this.fast = 0; this.met = new Map(); this.new = true; this.now = [0, 0, 0, 0, 0, 0]; this.was = [0, 0, 0, 0, 0, 0]; this.lash = null; }
  // the weapon t itself, or a copy of it
  arm(T, first) { this.free(); this.T = T; this.m = first ? T.object : T.object.clone(); this.o.add(this.m); this.m.traverse((x) => { if (x.isMesh && !x.layers.isEnabled(LAYER.FX)) { x.frustumCulled = false; cast(x); } }); }
  free() { if (this.m) { this.m.traverse((x) => casters.delete(x)); this.o.remove(this.m); this.m = null; } }
  // p, q: the grip's place in the world and how it is turned. k: how large he is who holds it. thick, long: how large, along: how far out on its chain. now: its edge as seen from above, round him who holds it: bearing from where he looks, how far off, how high, of a and then of b
  move(p, q, thick, long, along, dt, face, k = 1) {
    const S = this.lash, L = (this.T.lash ? 1.4 : this.T.tip[1]) * thick * long * k, Y = this.W.you, N = this.was, W = this.now; this.was = W; this.now = N; this.from = this.face ?? face; this.face = face; this.q.copy(q); for (let i = 0; i < 3; i++) { this.p[i] = p[i]; this.v[i] = -this.b[i]; } this.m.scale.set(thick, thick * long, thick); this.m.position.set(0, along, 0); if (this.T.turns) this.m.children[0].rotation.y = this.T.object.children[0].rotation.y;
    for (const [o, l, i] of [[this.a, along * k + L * 0.3, 0], [this.b, along * k + L, 3]]) { if (S) S.point(i ? S.n : Math.round(S.n * 0.62), o); else { V.set(0, l, 0).applyQuaternion(q); o[0] = p[0] + V.x; o[1] = p[1] + V.y; o[2] = p[2] + V.z; } let e = 0, n = 0, h = 0; for (let j = 0; j < 3; j++) { const d = o[j] - Y.pos[j]; e += d * Y.e[j]; n += d * Y.n[j]; h += d * Y.up[j]; } N[i] = wrap(Math.atan2(e, n) - face); N[i + 1] = Math.hypot(e, n); N[i + 2] = h; }
    if (this.new || dt < 1e-5) { this.new = false; this.fast = 0; this.v.fill(0); for (let i = 0; i < 6; i++) W[i] = N[i]; } else { for (let i = 0; i < 3; i++) this.v[i] = (this.v[i] + this.b[i]) / dt; this.fast = Math.hypot(this.v[0], this.v[1], this.v[2]); } const n = this.steps = 1 + Math.min(5, Math.ceil(this.fast * dt * 8)), w = smooth(7, 20, this.fast), out = (g) => [0, 1, 2].map((j) => Y.pos[j] + Y.e[j] * g[0] + Y.n[j] * g[1] + Y.up[j] * g[2]); this.wake.now.value += dt; if (n > 1 && w > 0) for (let i = 1; i < n; i++) this.wake.add(out(this._edge(0, i / n)), out(this._edge(3, i / n)), w); this.wake.add(this.a, this.b, w);
  }
  // where its edge was at the part f of the last picture: [to the left, ahead, up]. A blow turns by half a circle in one, so it goes round, not straight across, and past his face, not behind his back; if he turns himself, that comes on top
  _edge(k, f) { const N = this.now, W = this.was, a = this.from + wrap(this.face - this.from) * f + W[k] + (N[k] - W[k]) * f, r = W[k + 1] + (N[k + 1] - W[k + 1]) * f; return [Math.sin(a) * r, Math.cos(a) * r, W[k + 2] + (N[k + 2] - W[k + 2]) * f]; }
  // how near it came to a place [to the left, ahead] since the last picture
  near(x, z) { if (this.lash) { this.lash.at = 0; return this.lash.near(x, z, this.steps + 1); } let m = 9; for (let i = 1; i <= this.steps; i++) { const [ax, az] = this._edge(0, i / this.steps), [bx, bz] = this._edge(3, i / this.steps), X = bx - ax, Z = bz - az, l = X * X + Z * Z, t = l > 1e-6 ? clamp(((x - ax) * X + (z - az) * Z) / l, 0, 1) : 0; m = Math.min(m, Math.hypot(ax + X * t - x, az + Z * t - z)); } return m; }
  show(on) { this.o.visible = on; if (!on) this.wake.clear(); }
  dispose() { this.free(); this.o.removeFromParent(); this.wake.dispose(); }
}

// a grey one of oneself: as one is now, or as one was. film() keeps how one stands in one picture: { t, m: bones, p, n: the cloth, at, q, w: the weapon, a: what one did }
export const film = (body, x, f = {}) => { const g = body.cloth.geometry.attributes, R = body.root, at = R.userData.at || R.position; f.at ||= [0, 0, 0]; f.q ||= new THREE.Quaternion(); f.w ||= { p: [0, 0, 0], q: new THREE.Quaternion() }; for (const [k, v] of [['m', body.skeleton.boneMatrices], ['p', g.position.array], ['n', g.normal.array]]) if (f[k]?.length === v.length) f[k].set(v); else f[k] = v.slice(); for (let i = 0; i < 3; i++) { f.at[i] = at[i] ?? at.getComponent(i); f.w.p[i] = x.p[i]; } f.q.copy(R.quaternion); f.w.q.copy(x.q); f.k = R.scale.x; f.w.size = x.m?.scale.x || 1; f.w.long = (x.m?.scale.y || 1) / f.w.size; return f; };
export class Ghost {
  constructor(W, body) {
    this.W = W; const g = body.cloth.geometry, c = this.g = new THREE.BufferGeometry(), n = body.skeleton.bones.length; this.sk = new THREE.Skeleton(Array.from({ length: n }, () => new THREE.Bone()), Array.from({ length: n }, () => new THREE.Matrix4())); this.sk.update = () => {}; this.sk.computeBoneTexture(); this.m = lit({ name: 'ghost', extra: { frag: 'alb = vec3(0.10, 0.095, 0.098) * (0.7 + 0.6 * clamp(dot(alb, vec3(0.6)), 0.0, 1.0)); glow = 0.0;' } });
    const a = this.a = new THREE.SkinnedMesh(body.body.geometry, this.m); a.bindMode = THREE.DetachedBindMode; a.skeleton = this.sk; a.bindMatrix.identity(); a.bindMatrixInverse.identity(); for (const k in g.attributes) c.setAttribute(k, k === 'position' || k === 'normal' ? g.attributes[k].clone().setUsage(THREE.DynamicDrawUsage) : g.attributes[k]); c.setIndex(g.index); this.b = new THREE.Mesh(c, this.m); this.o = new THREE.Group(); this.o.add(cast(a), cast(this.b)); a.frustumCulled = this.b.frustumCulled = this.o.visible = false; this.at = [0, 0, 0]; W.X.stage.add(this.o, this.at); this.w = new Held(W); this.w.at = [0, 0, 0]; W.X.stage.add(this.w.o, this.w.at); this.w.show(false);
  }
  arm(T) { if (this.T === T) return; this.T = T; this.w.arm(T, false); this.w.new = true; }
  // off: moved by so much
  show(f, off, dt) { this.o.visible = true; this.w.show(true); this.sk.boneMatrices.set(f.m); this.sk.boneTexture.needsUpdate = true; for (const [k, v] of [['position', f.p], ['normal', f.n]]) { const a = this.g.attributes[k]; a.array.set(v); a.needsUpdate = true; } this.o.quaternion.copy(f.q); this.o.scale.setScalar(f.k); const p = [0, 0, 0]; for (let i = 0; i < 3; i++) { this.at[i] = f.at[i] + off[i]; p[i] = this.w.at[i] = f.w.p[i] + off[i]; } this.w.o.quaternion.copy(f.w.q); this.w.move(p, f.w.q, f.w.size, f.w.long, 0, dt, 0, f.k); }
  get on() { return this.o.visible; }
  hide() { this.o.visible = false; this.w.show(false); this.w.new = true; }
  dispose() { this.w.dispose(); casters.delete(this.a); casters.delete(this.b); this.W.X.stage.remove(this.o); this.g.dispose(); this.m.dispose(); this.sk.dispose(); }
}
