// A creature on a round world: where it stands, which way it faces, how it turns and walks
// there. Used by herds, the Singular and what counts. Positions are doubles in the body frame.
// What is in a hurry goes in leaps: faster than its legs could walk, and lighter.
//   Pools   soft light lying on the ground: under what is coming down, where a great foot will land, at a place shown to you
//   needOf  what a grand creature asks of whoever would ring it: { tone, amount }
import * as THREE from '../three.js';
import { clamp } from '../core/math.js';
import { glowMat, LAYER } from '../gfx/materials.js';
import { hash2, unit } from '../core/hash.js';

const m4 = new THREE.Matrix4(), D = [0, 0, 0];
export const flat = (v, up) => { const d = v[0] * up[0] + v[1] * up[1] + v[2] * up[2]; v[0] -= up[0] * d; v[1] -= up[1] * d; v[2] -= up[2] * d; const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
// the way someone faces, whether they keep it as an array or a Vector3
export const ahead = (p, out = [0, 0, 0]) => { const f = p.facing; if (!f) return null; if (f.isVector3) { out[0] = f.x; out[1] = f.y; out[2] = f.z; } else { out[0] = f[0]; out[1] = f[1]; out[2] = f[2]; } return out; };
export const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// a direction somebody gives as an array or a Vector3, into an array
export const into = (f, out) => { if (f.isVector3) { out[0] = f.x; out[1] = f.y; out[2] = f.z; } else { out[0] = f[0]; out[1] = f[1]; out[2] = f[2]; } return out; };
// its strongest nature, and more of it the grander it is. Null for what asks nothing
export function needOf(s) {
  const grand = s.singular ? .30 + .15 * unit(hash2(s.seed, 41)) : s.role === 'giant' ? .24 + .18 * clamp((s.size - 22) / 38, 0, 1) : s.role === 'stalker' ? .18 + .10 * clamp((s.size - 1.2) / 1.6, 0, 1) : 0; if (!grand) return null;
  let tone = 0; for (let i = 1; i < 8; i++) if (s.chord[i] > s.chord[tone]) tone = i; return { tone, amount: Math.round(grand * 100) / 100 };
}
// some direction along the ground at `up`, by an angle that means the same thing every time
export function bearing(up, a, out = [0, 0, 0]) {
  const y = Math.abs(up[1]) < 0.95, k0 = y ? 0 : 1, k1 = y ? 1 : 0; let ex = k1 * up[2], ey = -k0 * up[2], ez = k0 * up[1] - k1 * up[0]; const l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l;
  const fx = up[1] * ez - up[2] * ey, fy = up[2] * ex - up[0] * ez, fz = up[0] * ey - up[1] * ex, c = Math.cos(a), s = Math.sin(a); out[0] = ex * s + fx * c; out[1] = ey * s + fy * c; out[2] = ez * s + fz * c; return out;
}
// a point `dist` meters along `dir` from p, brought down to the ground (or water) plus `over`
export function onGround(terra, p, dir, dist, over = 0, out = [0, 0, 0], wade = true) {
  for (let i = 0; i < 3; i++) out[i] = p[i] + dir[i] * dist; const l = Math.hypot(out[0], out[1], out[2]); D[0] = out[0] / l; D[1] = out[1] / l; D[2] = out[2] / l;
  let a = terra.alt(D); if (!wade && terra.sea !== null) a = Math.max(a, terra.sea); const r = terra.R + a + over; out[0] = D[0] * r; out[1] = D[1] * r; out[2] = D[2] * r; return out;
}

export class Mover {
  // hover: null for what walks; else meters above ground or water
  constructor(stage, terra, creature, pos, facing, { hover = null, quick = 1 } = {}) {
    this.stage = stage; this.terra = terra; this.c = creature; this.pos = pos.slice(); this.up = [0, 1, 0]; this.f = facing.slice(); this.x = [1, 0, 0]; this.n = [0, 1, 0]; this.v = 0; this.w = 0; this.hover = hover; this.quick = quick; this.look = [0, 0, 0]; this.lift = hover || 0; this.wait = 0; this.trot = creature.runSpeed * 1.15; this.hops = hover === null && !creature.hugs && !creature.plan.giant; this.hop = 0; this.high = 0; this.tip = 0;
    const l = Math.hypot(...pos); for (let i = 0; i < 3; i++) this.up[i] = this.n[i] = pos[i] / l; this.alt = this._alt(this.up); flat(this.f, this.up); this._q = [0, 0, 0];
    creature.ground = (x, z) => { const q = this._q, X = this.x, F = this.f, p = this.pos; for (let i = 0; i < 3; i++) q[i] = p[i] + X[i] * x + F[i] * z; const k = Math.hypot(q[0], q[1], q[2]); q[0] /= k; q[1] /= k; q[2] /= k; return terra.alt(q); };
    this._seat(); stage.add(creature.root, this.pos, true); creature.alt = this.alt; creature.settle(0.05);
  }
  _alt(d) { const a = this.terra.alt(d); return this.hover === null || this.terra.sea === null ? a : Math.max(a, this.terra.sea); }
  _seat() {
    const u = this.up, f = this.f, x = this.x, r = this.terra.R + this.alt + this.lift, p = this.pos; flat(f, u);
    x[0] = u[1] * f[2] - u[2] * f[1]; x[1] = u[2] * f[0] - u[0] * f[2]; x[2] = u[0] * f[1] - u[1] * f[0]; p[0] = u[0] * r; p[1] = u[1] * r; p[2] = u[2] * r;
    if (this.c.hugs) { const n = this.n; let fx = f[0], fy = f[1], fz = f[2]; const d = fx * n[0] + fy * n[1] + fz * n[2]; fx -= n[0] * d; fy -= n[1] * d; fz -= n[2] * d; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; m4.set(n[1] * fz - n[2] * fy, n[0], fx, 0, n[2] * fx - n[0] * fz, n[1], fy, 0, n[0] * fy - n[1] * fx, n[2], fz, 0, 0, 0, 0, 1); }
    else if (this.tip) { const s = Math.sin(this.tip), k = Math.cos(this.tip); m4.set(x[0], u[0] * k - f[0] * s, f[0] * k + u[0] * s, 0, x[1], u[1] * k - f[1] * s, f[1] * k + u[1] * s, 0, x[2], u[2] * k - f[2] * s, f[2] * k + u[2] * s, 0, 0, 0, 0, 1); }
    else m4.set(x[0], u[0], f[0], 0, x[1], u[1], f[1], 0, x[2], u[2], f[2], 0, 0, 0, 0, 1);
    this.c.root.quaternion.setFromRotationMatrix(m4);
  }
  // ease toward going `speed` along d (a direction along the ground, or null to stand)
  drive(dt, speed, d, turnRate = 1.6) {
    const g = this.c.plan.giant ? 0.35 : 2.6 * this.quick; let e = 0, ahead = 1; if (d) { const a = d[0] * this.x[0] + d[1] * this.x[1] + d[2] * this.x[2], b = d[0] * this.f[0] + d[1] * this.f[1] + d[2] * this.f[2]; e = Math.atan2(a, b); ahead = clamp(0.25 + b, 0.08, 1); }
    const k = 1 - Math.exp(-g * dt); this.v += ((d ? speed * ahead : 0) - this.v) * k; this.w += (clamp(e * 1.8, -turnRate, turnRate) - this.w) * Math.min(1, k * 1.6); if (!d && Math.abs(this.w) < 1e-4) this.w = 0;
  }
  move(dt, t) {
    const { v, w, f, x, up, pos } = this, c = this.c; if (w) { const s = Math.sin(w * dt), k = Math.cos(w * dt); for (let i = 0; i < 3; i++) f[i] = f[i] * k + x[i] * s; }
    if (v || this.hover !== null) { let l = 0; for (let i = 0; i < 3; i++) { up[i] = pos[i] + f[i] * v * dt; l += up[i] * up[i]; } l = Math.sqrt(l); up[0] /= l; up[1] /= l; up[2] /= l; const a = this._alt(up); this.alt += (a - this.alt) * (1 - Math.exp(-dt * (this.hover === null ? 5 + Math.abs(v) * 3 : 1.2))); if (this.hover !== null) this.lift += (this.hover - this.lift) * (1 - Math.exp(-dt * 0.9)); }
    if (c.hugs) { this.wait -= dt; if (this.wait <= 0) { this.wait = v > 0.02 ? 0.15 : 2; const g = this.terra.ground(pos).normal, q = this._g || (this._g = [0, 0, 0]); q[0] = g[0]; q[1] = g[1]; q[2] = g[2]; } if (this._g) { const k = 1 - Math.exp(-dt * 4), n = this.n; for (let i = 0; i < 3; i++) n[i] += (this._g[i] - n[i]) * k; const l = Math.hypot(n[0], n[1], n[2]); n[0] /= l; n[1] /= l; n[2] /= l; } }
    if (this.hops) this._leap(dt);
    c.alt = this.alt; this._seat(); c.want.speed = Math.min(v, this.trot); c.want.turn = w; c.update(dt, t);
  }
  // a leap once begun is finished, and it comes down on its feet
  _leap(dt) {
    const over = clamp((this.v / this.trot - 1) * 1.6, 0, 1); if (over <= 0 && !this.hop) { this.lift = this.tip = 0; return; } if (!this.hop) this.high = .45 + .55 * over; const T = clamp(.24 + .13 * Math.sqrt(this.c.height), .28, .5); this.hop += dt / T;
    if (this.hop >= 1) { this.hop = over > 0 ? this.hop % 1 || 1e-3 : 0; this.high = .45 + .55 * over; } const h = this.hop; this.lift = h ? 1.75 * T * T * this.high * 4 * h * (1 - h) : 0; this.tip = h ? .26 * this.high * Math.cos(Math.PI * h) : 0;
  }
  halt() { this.v = this.w = 0; }                              // dead still, now
  // it is somewhere else (nobody was looking)
  put(p, f) { const l = Math.hypot(p[0], p[1], p[2]); for (let i = 0; i < 3; i++) { this.up[i] = this.n[i] = p[i] / l; if (f) this.f[i] = f[i]; } this.alt = this._alt(this.up); this.v = this.w = this.hop = this.tip = 0; this.lift = this.hover || 0; this._seat(); this.c.alt = this.alt; this.c.settle(.05); }
  // have it look at a place in the world (or null)
  gaze(p) { const c = this.c, L = this.look; if (!p) { c.want.look = null; return; } const dx = p[0] - this.pos[0], dy = p[1] - this.pos[1], dz = p[2] - this.pos[2], x = this.x, u = this.up, f = this.f; L[0] = dx * x[0] + dy * x[1] + dz * x[2]; L[1] = dx * u[0] + dy * u[1] + dz * u[2]; L[2] = dx * f[0] + dy * f[1] + dz * f[2]; c.want.look = L; }
  dispose() { this.stage.remove(this.c.root); this.c.dispose(); }
}

// Light on the ground, laid over its bumps. A handful for a whole herd, one draw call, nothing when all are out.
const SIDE = 7;
export class Pools {
  constructor(stage, terra, n = 8) {
    this.stage = stage; this.terra = terra; this.n = n; this.at = [0, 0, 0]; this.k = []; this.spot = []; this.shown = false; const m = SIDE * SIDE, g = this.geo = new THREE.BufferGeometry(), P = this.P = new Float32Array(n * m * 3), U = new Float32Array(n * m * 2), I = new Float32Array(n * m), X = [];
    for (let q = 0; q < n; q++) { this.k.push(new THREE.Vector4(0, 0, 0, 0)); this.spot.push({ pos: [0, 0, 0], r: 0, over: .1 }); for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { const o = q * m + j * SIDE + i; U[o * 2] = i / (SIDE - 1); U[o * 2 + 1] = j / (SIDE - 1); I[o] = q; if (i && j) { const a = o - SIDE - 1, b = o - SIDE, c = o - 1; X.push(a, c, b, b, c, o); } } }
    this.attr = new THREE.BufferAttribute(P, 3); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.attr); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * m * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aI', new THREE.BufferAttribute(I, 1)); g.setIndex(X);
    // w: how near the ring round it has closed, 1..0; below 0 there is none
    this.mat = glowMat({ kind: 'flat', fogged: .75, uniforms: { uK: { value: this.k } }, pars: `attribute float aI; uniform vec4 uK[${n}]; varying vec4 vK;`, vert: 'vK = uK[int(aI + 0.5)];', frag: 'c = vK.rgb; float rr = sqrt(r2), on = max(0.0, 1.0 - r2); a = 0.55 * on * on * (0.8 + 0.2 * sin(uTime * 1.7 + rr * 5.0)); if (vK.w >= 0.0) { float e = (rr - 0.16 - 0.76 * vK.w) * 13.0; a = a * 0.6 + 0.9 * exp(-e * e) * smoothstep(1.0, 0.9, rr); }' });
    this.mat.polygonOffset = true; this.mat.polygonOffsetFactor = -2; this.mat.polygonOffsetUnits = -8; const M = this.root = new THREE.Mesh(g, this.mat); M.frustumCulled = false; M.layers.set(LAYER.FX); M.renderOrder = 3; M.raycast = () => {}; M.visible = false; stage.add(M, this.at, true);
  }
  // light number i lies at p, r meters wide, `over` the ground: above short grass
  lay(i, p, r, over = .1) {
    const S = this.spot[i]; S.over = over; if (S.r === r && far(S.pos, p) < .3) return; if (far(this.at, p) > 400) { for (let k = 0; k < 3; k++) this.at[k] = p[k]; for (let q = 0; q < this.n; q++) if (q !== i && this.spot[q].r) this._fill(q); } for (let k = 0; k < 3; k++) S.pos[k] = p[k]; S.r = r; this._fill(i);
  }
  _fill(i) {
    const S = this.spot[i], P = this.P, l = Math.hypot(S.pos[0], S.pos[1], S.pos[2]) || 1, T = this.terra; for (let k = 0; k < 3; k++) A[k] = S.pos[k] / l; bearing(A, 0, B); bearing(A, Math.PI / 2, C);
    for (let j = 0, o = i * SIDE * SIDE * 3; j < SIDE; j++) for (let q = 0; q < SIDE; q++, o += 3) { const x = (q / (SIDE - 1) * 2 - 1) * S.r, z = (j / (SIDE - 1) * 2 - 1) * S.r; for (let k = 0; k < 3; k++) D[k] = S.pos[k] + C[k] * x + B[k] * z; const h = Math.hypot(D[0], D[1], D[2]); D[0] /= h; D[1] /= h; D[2] /= h; const a = T.alt(D), R = T.R + (T.sea !== null ? Math.max(a, T.sea) : a) + S.over + S.r * .012; for (let k = 0; k < 3; k++) P[o + k] = D[k] * R - this.at[k]; }
    this.attr.needsUpdate = true;
  }
  light(i, color, power, ring = -1) { const k = this.k[i]; k.x = color[0] * power; k.y = color[1] * power; k.z = color[2] * power; k.w = ring; }
  // every light fades unless it is lit again
  update(dt) { let any = false; for (const k of this.k) { if (k.x + k.y + k.z > .004) any = true; else { k.x = k.y = k.z = 0; } const f = Math.exp(-dt * 2.2); k.x *= f; k.y *= f; k.z *= f; } this.root.visible = any; }
  dispose() { this.stage.remove(this.root); this.geo.dispose(); this.mat.dispose(); }
}
const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0];
