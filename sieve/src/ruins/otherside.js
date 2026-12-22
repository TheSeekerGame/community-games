// The other side of a door: the same hill, the other way round (the picture itself is turned in
// gfx/pipeline.js), and one still scene of things from elsewhere, solid here. At its heart stands the one
// thing that grew out of what lit the door, and you (life/answer.js): the only one with its colours right.
//
//   const O = new OtherSide({ stage, terra, world, self, bus, planet, base, F, seed, chord, key })
//       base: the foot of the door on the ground, F: its frame (parts.js frame()); behind it is -z. The scene lies there
//       chord: what its three lamps come to (without one, the world's own). The strongest nature is the scene (SCENES), the
//       second one what is strange about it (TWISTS), and the two are its inks. taken: true, it was emptied before: no heart
//   O.update(dt, t, player, k)     k 0..1 how far in we are. At 0 nothing is drawn. It gives the picture its inks by itself
//   O.heart -> { pos, chord, taken, ready, open 0..1, dist, note 0..1 }     35..70 m from the door, in sight of it
//   O.take() -> the spec to gather, or null     O.light -> { pos, radius, color } | null     O.dispose()
//   O.scene, O.twist: their names     says on the bus: 'other-tick' { pos } all the clocks, once
//
// A scene is a few batches: one form (shapes.js, or one of the few made here) drawn many times, its faces
// solid and dark, its lines bright, the light of the heart on whatever is turned toward it. What moves is
// moved on the graphics card; here only a few numbers change.
import * as THREE from '../three.js';
import { Rng, hash2 } from '../core/hash.js';
import { mix, shift, scale, luma, INK } from '../core/color.js';
import { fx, U, NOISE_GLSL } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { OTHER } from '../gfx/pipeline.js';
import { TINT, STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { ranked, pure } from '../essence/essence.js';
import { clamp, damp, lerp, smooth, norm, cross, dot, len, TAU } from '../core/math.js';
import { Answer } from '../life/answer.js';
import { setFrame, toWorld, toLocal, patchAt, Glows } from './parts.js';
import { shapeOf } from './shapes.js';

// ---------------------------------------------------------------- where the heart stands
// Straight behind the door if it can be; else a little round; only over water or by a cliff, anywhere.
export function heartSpot(terra, base, F, seed) {
  const r = new Rng(seed, 'heart'), l0 = len(base), sea = terra.sea ?? -1e9, p = [0, 0, 0], top = (a, d) => { toWorld(F, base, [-Math.sin(a) * d, 0, -Math.cos(a) * d], p); const u = norm(p), h = terra.alt(u); return [u, h, (terra.R + Math.max(h, sea)) * dot(u, F.y) - l0]; }; let best = null;
  for (const wide of [0.6, 1.5, Math.PI]) {
    for (let i = 0; i < 34; i++) {
      const a = (i % 2 ? 1 : -1) * wide * ((i >> 1) / 17) ** 1.2, d = r.range(38, 67), [u, h, y] = top(a, d), wet = h < sea + 0.3 ? 1 + clamp((sea - h) / 20, 0, 1) : 0; let slope = 0; for (let j = 0; j < 6; j++) { const b = j / 6 * TAU; slope = Math.max(slope, Math.abs(top(a + Math.sin(b) * 4 / d, d + Math.cos(b) * 4)[2] - y) / 4); }
      let hid = 0, wade = 0, wall = 0, was = 0; for (let j = 1; j < 14; j++) { const e = d * j / 14, [, q, g] = top(a, e); hid = Math.max(hid, g - lerp(1.9, y + 0.9, j / 14)); if (q < sea - 1) wade++; wall = Math.max(wall, Math.abs(g - was) / (d / 14)); was = g; }
      const s = -slope * 4 - wet * 3 - wade * 0.12 - smooth(0, 1.2, hid) * 5 - smooth(0.6, 1.3, wall) * 3 - smooth(0.3, 0.8, Math.abs(y) / d) * 6 - Math.abs(a) * 0.9 - Math.abs(d - 50) * 0.012 - (Math.hypot(d, y) > 72 ? 20 : 0) + r.next() * 0.2; if (!best || s > best.s) best = { s, u, h, d, a, y, wet: h < sea, slope, hid };
    }
    if (best.s > -2.6) break;
  }
  const k = terra.R + Math.max(best.h, sea); return { pos: best.u.map((c) => c * k), up: best.u, d: best.d, yaw: best.a, wet: best.wet, slope: best.slope, hid: best.hid };
}

// ---------------------------------------------------------------- forms: [x, y, z, w], lines [i, j, bright], faces [i, j, k, l, its own light]
class Form {
  constructor() { this.V = []; this.E = []; this.F = []; }
  v(x, y, z, w = 0) { return this.V.push([x, y, z, w]) - 1; }
  line(P, close = false, b = 1) { const n = P.map((p) => (typeof p === 'number' ? p : this.v(...p))); for (let i = 1; i < n.length; i++) this.E.push([n[i - 1], n[i], b]); if (close) this.E.push([n[n.length - 1], n[0], b]); return n; }
  quad(a, b, c, d, glow = 0) { const n = [a, b, c, d].map((p) => (typeof p === 'number' ? p : this.v(...p))); this.F.push([...n, glow]); return this; }
  // rings one over the other: [across, y, z, deep]
  lathe(n, P, b = 1) { let was = null; for (const [r, y, z = 0, sq = 1] of P) { const q = this.line(Array.from({ length: n }, (_, i) => [Math.sin((i + 0.5) / n * TAU) * r, y, z + Math.cos((i + 0.5) / n * TAU) * r * sq, 0.05 * Math.cos(i * 2.6 + y * 9)]), true, b * 0.09); if (was) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.E.push([was[i], q[i], b * (i % 2 ? 0.12 : 0.34)]); this.F.push([was[i], was[j], q[j], q[i], 0]); } was = q; } return was; }
}
const OWN = {
  // somebody standing in a long coat, one high. The face is the only pale thing about them, and it is on one side
  stander(S) {
    S.lathe(8, [[0.15, 0, -0.01, 0.8], [0.125, 0.2, 0, 0.75], [0.098, 0.48, 0, 0.72], [0.118, 0.7, 0, 0.66], [0.112, 0.79, 0, 0.62], [0.04, 0.835, 0, 0.9]]); S.lathe(8, [[0.04, 0.842, 0, 1], [0.066, 0.885, 0, 1.05], [0.068, 0.93, -0.004, 1.05], [0.045, 0.975, -0.008, 1.05], [0.006, 0.992, -0.01, 1]], 0.8);
    for (const s of [-1, 1]) S.line([[s * 0.112, 0.785, 0], [s * 0.15, 0.62, -0.005], [s * 0.142, 0.42, 0.035], [s * 0.13, 0.385, 0.045]], false, 0.45); const e = [[0, 0.862], [0.03, 0.878], [0.041, 0.91], [0.032, 0.945], [0, 0.96], [-0.032, 0.945], [-0.041, 0.91], [-0.03, 0.878]].map(([x, y]) => S.v(x, y, 0.074 - Math.abs(x) * 0.35)); S.quad(e[0], e[1], e[2], e[3], 1).quad(e[0], e[3], e[4], e[5], 1).quad(e[0], e[5], e[6], e[7], 1);
  },
  gap(S) { S.quad([-0.22, 0, 0], [0.22, 0, 0], [0.22, 0.95, 0], [-0.22, 0.95, 0], 1); },            // what is in a doorway
  glass(S) { S.quad([-0.1, 0.43, 0], [0.1, 0.43, 0], [0.24, 0.57, 0], [-0.24, 0.57, 0], 1).quad([-0.24, 0.57, 0], [0.24, 0.57, 0], [0.24, 0.77, 0], [-0.24, 0.77, 0], 1).quad([-0.24, 0.77, 0], [0.24, 0.77, 0], [0.1, 0.91, 0], [-0.1, 0.91, 0], 1); },      // and in a window
  candle(S) { S.lathe(5, [[0.06, 0], [0.05, 0.62]], 0.7); S.quad([-0.05, 0.72, 0], [0, 0.66, 0], [0.05, 0.72, 0], [0, 1, 0], 1).quad([0, 0.72, -0.05], [0, 0.66, 0], [0, 0.72, 0.05], [0, 1, 0], 1); },
  // w here says which hand it is: 1 the long one, 2 the short one, 0 the dial
  hands(S) { const c = Array.from({ length: 12 }, (_, i) => S.v(Math.sin(i / 12 * TAU) * 0.097, Math.cos(i / 12 * TAU) * 0.097, 0)); for (let i = 1; i < 11; i += 2) S.quad(c[0], c[i], c[i + 1], c[Math.min(11, i + 2)], 0.62); S.line([[0, -0.015, 0.006, 1], [0, 0.086, 0.006, 1]], false, 1); S.line([[0, -0.01, 0.006, 2], [0, 0.054, 0.006, 2]], false, 1); },
  ripple(S) { for (const [r, b] of [[1, 1], [0.55, 0.6]]) S.line(Array.from({ length: 14 }, (_, i) => [Math.sin(i / 14 * TAU) * r, 0, Math.cos(i / 14 * TAU) * r]), true, b); },
};
const plain = new Map();
function formOf(name, seed = 1, full = false) {
  if (OWN[name]) { let S = plain.get(name); if (!S) { S = new Form(); OWN[name](S); plain.set(name, S); } return S; }
  const S = shapeOf(name, seed, 0); if (S.free || full) return S; const n = S.V.length / 2, keep = ([i, j, b]) => i < n && j < n && b >= 0.2 && !(name === 'clock' && b === 1.6);      // once is enough for a crowd; and these clocks have hands of their own
  return { V: S.V.slice(0, n).map(([x, y, z]) => [x, y, z, 0]), E: S.E.filter(keep), F: S.F.filter((f) => f[0] < n) };
}

// ---------------------------------------------------------------- how they are drawn
const POSE = /* glsl */`
attribute vec4 iA, iB; uniform float uK, uTime, uT, uLean, uAct, uTick, uSince, uBow, uLift, uWild; uniform vec2 uTilt; uniform vec3 uWho, uHeart; uniform vec4 uPath, uPath2; varying float vT, vOn, vGain, vMix; const float PI = 3.14159265;
vec3 bend(vec4 p, float h){ float a = uLean * sin(uTime * (0.25 + 0.2 * h) + h * 40.0), b = uLean * 0.8 * sin(uTime * 0.21 + h * 23.0); float ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), w = p.x * sa + p.w * ca; vec3 o = vec3(p.x * ca - p.w * sa, p.y, p.z * cb - w * sb); w = p.z * sb + w * cb; vT = clamp(w * 1.6 + 0.5, 0.0, 1.0); return o * (2.4 / (2.4 - w)); }
vec3 spin(vec3 q, float a){ float c = cos(a), s = sin(a); return vec3(q.x * c + q.z * s, q.y, q.z * c - q.x * s); }
float reach(vec2 from, float yaw){ vec2 d = uWho.xz - from; return mod(atan(d.x, d.y) - yaw + PI, 2.0 * PI) - PI; }
// uPath: far, near, times round, height.  uPath2: where it begins, how it climbs, its first height, steps (0: none)
vec3 along(float s){ float c = s * uPath2.w, u = s, y = pow(s, uPath2.y); if (uPath2.w > 0.0) { float f = fract(c); u = (floor(c) + smoothstep(0.5, 1.0, f)) / uPath2.w; y = (floor(c) + smoothstep(0.45, 0.8, f) + 0.3 * sin(PI * clamp((f - 0.45) / 0.55, 0.0, 1.0))) / uPath2.w; } float a = uPath2.x + u * uPath.z * 2.0 * PI, r = mix(uPath.x, uPath.y, u); return uHeart + vec3(sin(a) * r, uPath2.z + y * uPath.w, cos(a) * r); }
vec3 pose(vec4 p){
  float h = iB.y, size = iA.w, yaw = iB.x; vec3 at = iA.xyz, q; vMix = iB.z; vGain = iB.w; vOn = clamp(uK * 1.7 - fract(h * 7.3) * 0.7, 0.0, 1.0);
#ifndef FIXED
  { float f = fract(h * 17.1), out_ = smoothstep(4.0, 13.0, abs(at.x)); size *= mix(1.0, f < 0.5 ? mix(0.3, 0.8, f * 2.0) : mix(1.0, mix(1.35, 3.6, out_), f * 2.0 - 1.0), uWild); f = fract(h * 11.3); at.y += uLift * (0.25 + 6.5 * f * f + 0.18 * sin(uTime * 0.4 + h * 50.0)); }
#endif
#ifdef HANDS
  { float n = uTick - 1.0 + smoothstep(0.0, 0.1, uSince - length(at - uWho) / 45.0), a = floor(h * 60.0) / 60.0 * 2.0 * PI, m = n * PI / 6.0 + a, b = h * 51.0 + n * PI / 72.0; m = p.w > 1.5 ? b : p.w > 0.5 ? m : 0.0; q = vec3(p.x * cos(m) + p.y * sin(m), p.y * cos(m) - p.x * sin(m) + 0.81, p.z + 0.09); vT = 1.0; }
#else
  q = bend(p, h);
#endif
#ifdef TICK
  { float x = uSince - length(at - uWho) / 45.0; vGain *= 1.0 + 3.2 * step(0.0, x) * exp(-max(x, 0.0) * 2.2); }
#endif
#ifdef LOOK
  { float d = reach(at.xz, yaw), on = h * 0.62, e, b;
#ifdef BESIDE
    e = smoothstep(17.0, 9.0, length(at - uWho)); b = smoothstep(11.0, 5.0, length(at - uWho));
#else
    e = smoothstep(on, on + 0.13, uAct); b = smoothstep(on + 0.10, on + 0.34, uAct);
#endif
    if (q.y > LOOK) yaw += d * max(e, b); else yaw += d * b; q.z += uBow * 0.5 * max(0.0, q.y - 0.55); q.y -= uBow * 0.25 * max(0.0, q.y - 0.7); }
#endif
#ifdef FLAP
  q.y += pow(abs(q.x), 1.4) * 0.75 * sin(uT * 5.0 + h * 40.0) - 0.55;
#endif
#ifdef PATH
  { float s = fract(h + uT * PATH), e = 0.004; vec3 c = along(s), n = along(min(1.0, s + e)) - along(max(0.0, s - e)); at = c + iA.xyz * (0.35 + 1.2 * s); size *= smoothstep(0.0, 0.02, s) * smoothstep(1.0, 0.95, s); yaw += atan(n.x, n.z); }
#endif
#ifdef LIGHTS
  if (vMix < 0.5) { float d = length(at.xz - uWho.xz), k = smoothstep(27.0, 13.0, d + fract(h * 5.7) * 9.0) * step(0.22, fract(h * 3.1)); vMix = k * 0.85; vGain *= 0.05 + 0.5 * k; }
#endif
  q = spin(q * size, yaw);
#ifndef FIXED
  q.xz += uTilt * q.y * (0.6 + 0.8 * fract(h * 5.1)); 
#endif
  return at + q;
}`;
const LINE_V = `attribute vec4 aA, aB, aE; uniform vec2 uTan, uRes; uniform float uW; ${POSE} varying float vS, vG, vD; void main(){ vec3 a = (modelMatrix * vec4(pose(aA), 1.0)).xyz; float ta = vT; vec3 b = (modelMatrix * vec4(pose(aB), 1.0)).xyz; vT = mix(ta, vT, aE.x);
  vec3 p = mix(a, b, aE.x), d = b - a; float l = length(d), D = length(p); d = l > 1e-5 ? d / l : vec3(0.0, 1.0, 0.0); vec3 S = cross(d, p / max(D, 1e-3)); S /= max(length(S), 1e-3); float px = D * uTan.y / uRes.y, full = uW * aE.z * pow(max(iA.w, 0.01), 0.6), w = max(full, px * 0.95); p += S * aE.y * w * 1.9 + d * (aE.x * 2.0 - 1.0) * w * 0.5; p *= 1.0 - (0.006 + w) / max(D, 0.05); vS = aE.y; vG = aE.w * clamp(full / w * 1.5, 0.3, 1.0); vD = D; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const INKS = `${NOISE_GLSL} uniform vec3 uC1, uC2, uBody, uWarm, uFace, uHeartCol; uniform float uGain, uInv; varying float vT, vOn, vGain, vMix; bool gone(){ return vOn < 1.0 && vOn <= hash12(floor(gl_FragCoord.xy * 0.5)) + 0.001; }`;
const LINE_F = `precision highp float; ${INKS} varying float vS, vG, vD; void main(){ if (gone()) discard; float a = (exp(-vS * vS * 7.0) + 0.16 * (1.0 - vS * vS)) * vG * exp(-vD / 120.0); if (a < 0.004) discard; gl_FragColor = vec4(mix(mix(uC1, uC2, vT), uWarm, vMix) * (a * uGain * vGain * uInv), min(0.8, a * 0.5)); }`;
const FACE_V = `attribute vec4 aA; attribute float aG; ${POSE} varying vec3 vP, vH; varying float vL; void main(){ vP = (modelMatrix * vec4(pose(aA), 1.0)).xyz; vH = (modelMatrix * vec4(uHeart + vec3(0.0, 1.4, 0.0), 1.0)).xyz; vL = aG; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
const FACE_F = `precision highp float; ${INKS} varying vec3 vP, vH; varying float vL; void main(){ if (gone()) discard; vec3 V = normalize(vP), N = normalize(cross(dFdx(vP), dFdy(vP)) + 1e-9); if (dot(N, V) > 0.0) N = -N; float f = 1.0 + dot(N, V), D = length(vP); vec3 h = vH - vP; float r = length(h), nl = max(0.0, dot(N, h / r) + 0.15);
  vec3 c = uBody * (0.7 + 0.5 * N.y) + mix(uC1, uC2, vT) * (0.42 * f * f * f) + uHeartCol * (nl * 0.5 / (1.0 + r * r * 0.012)); c = mix(c, mix(uFace, uWarm, vMix) * (0.75 + 0.25 * nl) * vGain, vL); gl_FragColor = vec4(c * (exp(-D / 120.0) * uInv), 1.0); }`;
// what hangs in the air: rain that does not fall, or dust. iA: x, y, z, how long
const HANG_V = `attribute vec4 iA; uniform vec2 uTan, uRes; uniform vec3 uWho, uBox; uniform float uK, uW; varying float vS, vG; void main(){ vec3 c = iA.xyz;
#ifdef DUST
  c = mod(c - uWho, uBox) - uBox * 0.5 + uWho;
#endif
  vec3 a = (modelMatrix * vec4(c, 1.0)).xyz, up = normalize(modelMatrix[1].xyz), p = a + up * (iA.w * position.y); float D = length(p), px = D * uTan.y / uRes.y, w = max(uW, px * 0.8); vec3 S = cross(up, p / D); S /= max(0.05, length(S)); p += S * position.x * w; if (iA.w < 0.05) p += up * (position.y - 0.5) * 2.0 * w; vS = position.x; vG = clamp(uW / w * 1.6, 0.25, 1.0) * exp(-D / 60.0) * smoothstep(0.5, 1.6, D) * uK;
#ifdef DUST
  vG *= smoothstep(0.5, 0.3, length((c - uWho) / uBox));
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const HANG_F = 'precision highp float; uniform vec3 uC1; uniform float uGain, uInv; varying float vS, vG; void main(){ gl_FragColor = vec4(uC1 * (uGain * uInv * vG * (1.0 - vS * vS)), 0.0); }';
const OVER = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const attr = (g, n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s));
const PERSON = '0.838', SEATED = '0.545', FIX = { FIXED: 1 };     // above this is the head

// ---------------------------------------------------------------- the scenes, one for each nature. x across, z from the door to the heart (S.D), all in meters
export const SCENES = {
  // tall clocks, each at an hour of its own. They all tick, once, when you stop
  clocks: { of: STILL, lay(S) {
    S.clocks(100, 26, 5, S.D + 36, true); const r = S.r; S.clock([[2, 26, 44], [-23, 14, 27], [25, 20, 34], [-40, 44, 52]].map(([x, z, s]) => [x + r.gauss() * 2, S.D + z, s]), FIX);
  } },
  // umbrellas nobody holds, and rain that has stopped where it was
  rain: { of: TIDE, lay(S) {
    const r = S.r, L = [], put = (x, z, s, lift, g) => { L.push([x, z, s, r.next() * TAU, r.next(), 0, g, S.y(x, z) + lift]); S.dry(x, z, s * 0.4); }; S.dry(0, S.D, 5.2);
    for (const [x, z] of S.spread(84, 1.5, 17, 5, S.D + 24, { path: 1.5, clear: 7.5 })) { const kid = r.chance(0.2); put(x, z, kid ? 0.95 : r.range(1.25, 1.5), kid ? 0.55 : r.range(0.85, 1.05), 1); if (kid && r.chance(0.8)) put(x + 1.15, z + 0.2, 1.45, 0.95, 1); }
    S.batch('umbrella', L); S.batch('umbrella', [[0, S.D + 0.2, 13, 0.3, 0.5, 0, 1.1, S.hy - 0.4], ...[[-22, 24, 30], [25, 36, 44]].map(([x, z, s]) => [x + r.gauss() * 4, S.D + z, s, 0.4, r.next(), 0, 0.75])], { w: 0.014, def: FIX }); S.rain(9000, 170);
  } },
  // two rows of flight seats, facing, and lights down the middle. One is turned out. A very large pilot has been waiting at the far end
  table: { of: EMBER, lay(S) {
    const r = S.r, n = 19, z1 = S.D - 6.5, step = Math.min(1.6, (z1 - 5) / n), z0 = z1 - step * n, C = [], K = [], T = new Form(), w = 0.72, ys = []; for (let i = 0; i <= n; i++) ys.push(S.y(0, z0 + i * step)); for (let j = 0; j < 3; j++) for (let i = 1; i < n; i++) ys[i] = (ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4; let was = null;
    for (let i = 0; i <= n; i++) { const z = z0 + i * step, y = ys[i] + 0.78, f = 0.05 * Math.sin(i * 2.3), q = [T.v(-w - f - 0.04, y - 0.42, z), T.v(-w, y, z), T.v(w, y, z), T.v(w + f + 0.04, y - 0.42, z)]; if (was) for (let j = 0; j < 4; j++) { if (j < 3) T.quad(was[j], was[j + 1], q[j + 1], q[j], j === 1 ? 0.5 : 0.3); T.E.push([was[j], q[j], 0.8]); } if (i % 3 === 0 || i === n) for (let j = 0; j < 3; j++) T.E.push([q[j], q[j + 1], 0.45]); was = q; }
    const out = 2 * (n - 2) + 1; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const z = z0 + (i + 0.5) * step, id = i * 2 + (s > 0 ? 1 : 0), pulled = id === out, x = s * (pulled ? 2.35 : 1.12 + r.range(0, 0.06)); S.used.push([x, z, 0.6]); C.push([x, z - (pulled ? 0.3 : 0), 1.02, -s * Math.PI / 2 + (pulled ? -0.95 : r.gauss() * 0.05), pulled ? 0 : r.next(), 0, pulled ? 2.4 : 0.8]); K.push([s * 0.42, z, 0.17, r.next() * TAU, r.next(), 0, 1.3, ys[i] + (ys[i + 1] - ys[i]) * 0.5 + 0.785]); }
    S.batch('chair', C, { full: true }); for (let i = 1; i < n; i += 2) S.lamp(0, ys[i] + 0.32, z0 + (i + 0.5) * step, 0.3, 1.0); S.batch('candle', S.lamps.map((l, i) => [0, z0 + (i * 2 + 1.5) * step, 0.3, 0, 0.1 + i * 0.09, 1, 1.6, ys[i * 2 + 1]]), { w: 0.02, def: FIX });
    const b = 25, z = S.D + 27, x = r.range(-5, 5), y = S.y(x, z) - 1.5; S.batch('chair', [[x, z, b * 1.08, Math.PI, 0.9, 0, 0.7, y]], { w: 0.016, def: FIX }); S.batch('sitter', [[x, z - 0.02 * b, b, Math.PI, 0.35, 0, 0.8, y + b * 0.52]], { w: 0.016, def: { ...FIX, LOOK: SEATED } }); S.turn(22, 0.36);
  } },
  // a street of windows with no houses to them. They light as you come. Behind the last somebody is looking out
  windows: { of: HAZE, lay(S) {
    const r = S.r, L = [], put = (x, z, y, s, yaw, m, g = 0.8, to = L) => to.push([x, z, s, yaw, r.next(), m, g, y - 0.36 * s]), W = []; for (const side of [-1, 1]) for (let z = 7; z < S.D + 16;) { const cols = r.int(2, 4), fl = r.int(3, 11), s = r.range(2.6, 3.3), wd = s * 0.86, x = side * r.range(8.5, 14.5), yaw = -side * Math.PI / 2 + r.gauss() * 0.05, y = S.y(x, z + cols * wd / 2) + 0.9; for (let i = 0; i < cols; i++) for (let j = 0; j < fl; j++) if (!r.chance(0.1)) put(x, z + (i + 0.5) * wd, y + j * s * 0.95, s, yaw, 0); S.used.push([x, z + cols * wd / 2, cols * wd / 2]); z += cols * wd + r.range(1.2, 3.4); }
    const z = S.D + 21, y = S.y(0, z) + 1.2; for (let i = -3; i <= 3; i++) for (let j = 0; j < 13; j++) { const lit = i === 0 && j === 2; if (!r.chance(0.08) || lit) put(i * 3.4, z, y + j * 3.9, 4.1, Math.PI, lit ? 1 : 0, lit ? 1.5 : 0.7, W); }
    const o = { seed: hash2(S.seed, 7) }, g = { lines: false, def: { LIGHTS: 1 } }, back = (Q) => Q.map((q) => [q[0] - Math.sin(q[3]) * 0.03 * q[2], q[1] - Math.cos(q[3]) * 0.03 * q[2], ...q.slice(2)]); S.batch('window', L, o); S.batch('glass', back(L), g); S.batch('window', W, { ...o, def: FIX }); S.batch('glass', back(W), { ...g, def: { ...g.def, ...FIX } }); S.batch('stander', [[0.25, z - 0.45, 2.7, Math.PI, 0.1, 0, 0.5, y + 7.8 - 0.85]], { def: { ...FIX, LOOK: PERSON } }); S.turn(9); S.lamp(0, y + 7.8 + 1.2, z - 0.9, 4.5, 0.6);
  } },
  // birds, stopped in the middle of the air. They only go on while you do
  birds: { of: GALE, lay(S) {
    const r = S.r, N = []; S.flock(300); for (let i = 0; i < 46; i++) { const z = r.range(4, S.D + 8), x = r.sign() * r.range(1.3, 11), y = S.y(x, z) + r.range(1.0, 4.2); N.push([x, z, r.range(0.55, 0.9), r.gauss() * 0.5 + S.toHeart(x, z), r.next(), 0, 1.2, y]); }
    const B = [[-30, 25, 34, 30], [26, 40, 26, 46], [-6, -6, 17, 62]].map(([x, z, s, y]) => [x + r.gauss() * 4, S.D + z, s, S.toHeart(x, S.D + z) + r.gauss() * 0.4 + (z < 0 ? 1.2 : 0), r.next(), 0, 0.8, S.y(x, S.D + z) + y]); S.batch('bird', N, { def: { FLAP: 1 } }); S.batch('bird', B, { def: { ...FIX, FLAP: 1 }, w: 0.018 });
  } },
  // a wood of doors, all ajar, all dark. Behind it one with a light in it
  doors: { of: GLASS, lay(S) {
    const r = S.r, lay = (L, def) => { S.batch('door', L, { seed: hash2(S.seed, 3), def }); S.batch('gap', L.map((q) => [q[0] - Math.sin(q[3]) * 0.01 * q[2], q[1] - Math.cos(q[3]) * 0.01 * q[2], q[2], q[3], q[4], q[5], q[5] ? 1.15 : 0.012, q[7]]), { lines: false, def }); }, one = (x, z, s, yaw, m = 0, g = 0.9) => [x, z, s, yaw, r.next(), m, g, S.y(x, z)], face = (x) => Math.PI + clamp(x * 0.018, -0.7, 0.7) + r.gauss() * 0.5 * S.loose; S.used.push([0, S.D + 6, 4]);
    const big = S.spread(24, 6, 30, 12, S.D + 55, { path: 6, clear: 11 }).map(([x, z]) => one(x, z, r.range(5, 11), face(x), 0, 0.7)); lay([...S.spread(104, 2.1, 26, 5, S.D + 50, { path: 3, clear: 7 }).map(([x, z]) => one(x, z, r.range(2.1, 2.9), face(x))), ...big], {});
    lay([one(0, S.D + 5.5, 5.4, Math.PI, 0.9, 1.6), ...[[-24, 30, 27], [27, 38, 38], [4, 62, 52]].map(([x, z, s]) => one(x + r.gauss() * 3, S.D + z, s, Math.PI + x * 0.01, 0, 0.7))], FIX); S.lamp(0, S.y(0, S.D + 5) + 2.6, S.D + 4.4, 5.5, 0.9);
  } },
  // a crowd, all looking at it. Then, one by one, at you
  crowd: { of: LOAM, lay(S) {
    const r = S.r, G = []; S.batch('stander', S.spread(185, 1.05, 26, 5, S.D + 26, { path: 2.3, clear: 6.5 }).map(([x, z]) => [x, z, r.chance(0.12) ? r.range(1.0, 1.25) : r.range(1.6, 1.9), S.toHeart(x, z) + r.gauss() * 0.12 * S.loose, clamp(Math.hypot(x, z - 8) / 75 + r.gauss() * 0.1, 0, 1), 0, 0.9]), { def: { LOOK: PERSON } });
    for (let i = 0; i < 6; i++) { const x = (i % 2 ? 1 : -1) * (14 + i * 7 + r.range(0, 6)), z = S.D + 20 + r.range(0, 30) - i * 2; G.push([x, z, r.range(20, 44), S.toHeart(x, z), 0.8 + r.next() * 0.2, 0, 0.8]); } S.batch('stander', G, { def: { ...FIX, LOOK: PERSON }, w: 0.016 }); S.turn(13);
  } },
  // a staircase round it, up into the dark, and things quietly walking up
  stairs: { of: SPARK, lay(S) {
    const r = S.r, T = new Form(), R = 12.5, w = 1.7, turns = 2.35, H = 62, n = 132, a0 = Math.PI + 0.42; let was = null; S.path(R, R, turns, H, a0, 1, 0.1, n);
    for (let i = 0; i <= n; i++) { const a = a0 + i / n * turns * TAU, y = i / n * H, P = (q, h) => [Math.sin(a) * q, h, Math.cos(a) * q], lo = T.line([P(R - w, y), P(R + w, y)], false, 0.55), hi = i < n ? T.line([P(R - w, y + H / n), P(R + w, y + H / n)], false, 1) : lo; if (i < n) { T.quad(lo[0], lo[1], hi[1], hi[0]); T.E.push([lo[0], hi[0], 1], [lo[1], hi[1], 1]); } if (was) { T.quad(was[0], was[1], lo[1], lo[0]); T.E.push([was[0], lo[0], 0.9], [was[1], lo[1], 0.9]); } was = hi; }
    S.batch(T, [[0, S.D, 1, 0, 0.3, 0, 0.8, S.hy + 0.1]], { lean: 0, w: 0.022, def: FIX }); const kinds = ['chair', 'lamp', 'cup', 'stander', 'umbrella'], high = [1.5, 3.2, 1.1, 1.8, 1.7], M = kinds.map(() => []), Q = kinds.map(() => []), tall = (k) => high[k] * r.range(0.85, 1.15);
    for (let i = 0; i < 64; i++) { const k = r.int(0, 4); M[k].push([r.gauss() * 0.7, 0, tall(k), 0, (i + r.range(-0.3, 0.3)) / 64, 0, 1.1, 0]); } for (let i = 0; i < 24; i++) { const k = r.int(0, 4), t = i * 1.9 + 2.6, x = Math.sin(a0 - 0.12) * R - t * 0.93 + Math.sin(i * 0.4) * 1.2, z = S.D + Math.cos(a0 - 0.12) * R - t * 0.34 * (1 - i * 0.012); S.used.push([x, z, 1.2]); Q[k].push([x, z, tall(k), Math.atan2(0.93, 0.34), r.next(), 0, 1.1]); }
    kinds.forEach((f, i) => { const o = { seed: hash2(S.seed, i) }; S.batch(f, M[i], { ...o, def: { PATH: '0.0042' } }); S.batch(f, Q[i], o); }); S.runs = 1;
  } },
};
const NAMES = Object.keys(SCENES);

// ---------------------------------------------------------------- what the second nature does to any of them: first(S) before it is laid out, then(S) after
export const TWISTS = {
  ordered: { of: STILL, first(S) { S.loose = 0; S.grid = true; }, then(S) { S.clocks(16, 20, 8, S.D + 20); } },       // all in rows; and among them clocks that tick when you stop
  hanging: { of: TIDE, then(S) { S.rain(6500, 150); } },                                                            // rain that does not fall
  lit: { of: EMBER, then(S) { const r = S.r, L = S.spread(110, 0.7, 15, 2, S.D + 12, { path: 0.9, clear: 4.2 }).map(([x, z]) => [x, z, r.range(0.22, 0.5), 0, r.next(), 1, 1.7, S.y(x, z)]); S.batch('candle', L, { w: 0.02 }); L.forEach((q, i) => { if (i < 60) S.lamp(q[0], q[7] + q[2] * 0.85, q[1], q[2] * 1.5, 0.8); }); } },      // candles in the grass
  adrift: { of: HAZE, first(S) { S.u.uLift.value = 1; } },                                                          // nothing stands on the ground any more
  blown: { of: GALE, first(S) { const a = S.r.sign() * 0.42; S.u.uTilt.value.set(a, 0.1); }, then(S) { S.flock(130); } },      // it all leans one way, in a wind that has stopped, and birds are in it
  mirrored: { of: GLASS, then(S) { S.mirror(38); } },                                                               // and once more, overhead, upside down
  peopled: { of: LOAM, then(S) { const r = S.r; S.batch('stander', S.spread(34, 2.2, 13, 6, S.D + 16, { path: 2, clear: 5.5 }).map(([x, z]) => [x, z, r.range(1.55, 1.9), S.toHeart(x, z) + r.gauss() * 0.3, r.next(), 0, 1]), { def: { ...FIX, LOOK: PERSON, BESIDE: 1 } }); } },      // somebody among them, who turns when you come near
  uneven: { of: SPARK, first(S) { S.u.uWild.value = 1; } },                                                         // some as small as a hand, some as high as a house
};
export const sceneOf = (chord) => { const [a, b] = ranked(chord); return { scene: NAMES.find((k) => SCENES[k].of === a), twist: b === undefined ? null : Object.keys(TWISTS).find((k) => TWISTS[k].of === b) }; };

export class OtherSide {
  constructor({ stage, terra, world, self, bus = null, planet = null, base, F, seed, chord = null, key = null, taken = false }) {
    const C = this.chord = (chord || (world.nature.length ? world.chord : pure(STILL))).slice(), W = sceneOf(C), T = this.tones = ranked(C); this.scene = W.scene; this.twist = W.twist; this.stage = stage; this.terra = terra; this.world = world; this.bus = bus; this.planet = planet; this.key = key; this.seed = seed; this.base = base.slice(); this.l0 = len(base);
    const q = this.spot = heartSpot(terra, base, F, seed), y = F.y, to = q.pos.map((c, i) => c - base[i]), z = norm(to.map((c, i) => c - y[i] * dot(to, y))); this.G = { x: cross(y, z), y, z }; this.r = new Rng(seed, this.scene); this.root = setFrame(new THREE.Group(), this.G); this.batches = []; this.own = []; this.lamps = []; this.used = []; this.wetless = new Set(); this.acts = []; this.loose = 1; this.grid = false; this.wake = 0; this.cold = 3; this.light = null;
    const t = TINT[T[0]], t2 = TINT[T[1] ?? T[0]], c1 = shift(t, { l: 0.12, c: 1.2 }), c2 = mix(shift(t2, { l: 0.12, c: 1.15 }), INK.pale, 0.2), v = (c) => ({ value: new THREE.Vector3(...c) }), cold = [0.55, 0.72, 0.86], pale = mix(cold, t, 0.34), deep = mix([0.05, 0.11, 0.17], t2, 0.3); this.pale = scale(pale, 0.70 / luma(pale)); this.deep = scale(deep, 0.115 / luma(deep)); { const P = world.pal; this.bare = clamp(0.17 / lerp((luma(P.g0) + luma(P.g1)) / 2, luma(P.snow), world.kind === 'land' ? smooth(-0.32, -0.62, world.heat) : 0), 0.18, 1.6); }
    this.u = { uTime: U.uTime, uTan: A.uTan, uRes: A.uRes, uInv: OTHER.uInv, uK: { value: 0 }, uT: { value: 0 }, uAct: { value: 0 }, uTick: { value: 0 }, uSince: { value: 9 }, uBow: { value: 0 }, uLift: { value: 0 }, uWild: { value: 0 }, uTilt: { value: new THREE.Vector2() }, uWho: v([0, 0, -9]), uHeart: v([0, 0, 0]), uPath: { value: new THREE.Vector4(1, 1, 1, 1) }, uPath2: { value: new THREE.Vector4() }, uC1: v(c1), uC2: v(c2), uBody: v(mix(scale(INK.shadow, 0.8), t, 0.05)), uWarm: v(mix(INK.warm, [1, 0.62, 0.3], 0.4)), uFace: v(mix(INK.pale, t, 0.15)), uHeartCol: v([0, 0, 0]), uGain: { value: 1.5 } };
    const h = toLocal(this.G, base, q.pos); this.D = h[2]; this.hy = h[1]; this.u.uHeart.value.set(h[0], h[1], h[2]); this.run = { act: 0, age: 0, still: 0, since: 9, tick: 0, gone: 0 }; const X = TWISTS[this.twist]; X?.first?.(this); SCENES[this.scene].lay(this); X?.then?.(this); this._dust(); this.stage.add(this.root, this.base); this.root.visible = false; this.glows = new Glows(stage, this.lamps.length + 1, { night: false });
    // the heart: what the lamps come to, worked into you. An emptied door has only the bare place where it stood
    this.answer = taken ? null : new Answer({ stage, terra, world, self, bus, from: q.pos, at: q.pos, scale: 1.55, essence: { seed, chord: C } }); const a = this.answer; if (a) a.shown = 0; else this.run.act = 1; this.heart = { pos: a ? a.pos : q.pos, chord: a ? a.chord : C, taken: !a, ready: false, open: 0, dist: 1e9, note: 0 };
    this.me = new THREE.Object3D(); this.mine = new THREE.Object3D(); this.way = new THREE.Object3D(); this.at = this.base.slice(); this.on = false; stage.add(this.me, this.at); stage.add(this.mine, q.pos.map((c, i) => c + q.up[i] * 1.2)); stage.add(this.way, this.base); this._w = [0, 0, 0]; this._g = [0, 0, 0]; OTHER.warm = true;
  }
  // ---- what a scene asks for while it is laid out
  y(x, z) { const p = toWorld(this.G, this.base, [x, 0, z], this._p || (this._p = [0, 0, 0])), u = norm(p); return (this.terra.R + Math.max(this.terra.alt(u), this.terra.sea ?? -1e9)) * dot(u, this.G.y) - this.l0; }
  _patch() { const n = 25, half = 66, y = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) y[j * n + i] = this.y((i / (n - 1) * 2 - 1) * half, (j / (n - 1) * 2 - 1) * half + 40); this.ground = { n, half, y }; }
  h(x, z) { if (!this.ground) this._patch(); return patchAt(this.ground, x, z - 40); }              // the same, roughly, for things there are thousands of
  toHeart(x, z) { return Math.atan2(-x, this.D - z); }
  path(far, close, turns, high, from, pow, y0, steps) { this.u.uPath.value.set(far, close, turns, high); this.u.uPath2.value.set(from, pow, y0, steps); }
  lamp(x, y, z, size, power) { this.lamps.push({ p: toWorld(this.G, this.base, [x, y, z]), size, power }); }
  turn(secs, most = 1) { this.acts.push((R, dt, k) => { if (k > 0.8 && R.age > 3.5 && R.act < most) R.act = Math.min(most, R.act + dt / secs); }); }      // heads begin to turn
  // up to n places at least `gap` apart and from what is there already, the way to the heart left free. In rows if this.grid
  spread(n, gap, wide, z0, z1, { path = 2, clear = 6 } = {}) {
    const r = this.r, out = [], p = gap * 1.75; for (let i = 0; i < n * 7 && out.length < n; i++) { let z = r.range(z0, z1), x = r.gauss() * wide; if (this.grid) { x = (Math.floor(x / p) + 0.5) * p; z = (Math.floor(z / p) + 0.5) * p; } if (Math.abs(x) < path && z < this.D + 2 || Math.hypot(x, z - this.D) < clear) continue; let ok = true; for (const q of this.used) { const a = q[0] - x, b = q[1] - z, d = q[2] + gap; if (a * a + b * b < d * d) { ok = false; break; } } if (ok) { out.push([x, z]); this.used.push([x, z, this.grid ? 0.1 : 0]); } } return out;
  }
  clock(L, def = {}) { const r = this.r, Q = L.map(([x, z, s]) => [x, z, s, Math.PI + clamp(x * 0.02, -0.75, 0.75) + r.gauss() * 0.16 * this.loose, r.next(), 0, 0.8]); this.batch('clock', Q, { lean: 0, def: { ...def, TICK: 1 } }); this.batch('hands', Q, { lean: 0, w: 0.03, def: { ...def, HANDS: 1, TICK: 1 } }); }
  clocks(n, wide, z0, z1, all = false) {
    const r = this.r, big = all ? this.spread(n * 0.17 | 0, 4, wide, z0, z1, { path: 4.5, clear: 9 }).map(([x, z]) => [x, z, r.range(6, 12)]) : []; this.clock([...big, ...this.spread(n, all ? 1.6 : 2.2, wide, z0, z1, { path: 2.7, clear: 6.5 }).map(([x, z]) => [x, z, r.range(2.3, 3.6)])]);
    this.acts.push((R, dt, k, v) => { R.since += dt; if (v > 0.9) R.gone = 1; if (R.gone && R.still > 0.12 && k > 0.8) { R.gone = 0; R.since = 0; R.tick++; this.bus?.emit('other-tick', { pos: this.heart.pos }); } });
  }
  flock(n) { const r = this.r, L = []; for (let i = 0; i < n; i++) { const s = r.next() ** 0.8; L.push([r.gauss() * 3.4, 0, r.range(0.8, 1.5) * (1 + s), r.gauss() * 0.2, s, r.chance(0.02) ? 1 : 0, 1, r.gauss() * 2.4]); } if (!this.u.uPath.value.w || this.u.uPath.value.w === 1) this.path(30, 8, 2.3, 84, r.range(-0.5, 0.5) + Math.PI, 1.5, 3.4, 0); this.batch('bird', L, { def: { PATH: '0.0045', FLAP: 1 } }); this.walks = 1; }
  dry(x, z, R) { for (let a = Math.floor(x - R); a <= x + R; a++) for (let b = Math.floor(z - R); b <= z + R; b++) if (Math.hypot(a + 0.5 - x, b + 0.5 - z) < R + 0.2) this.wetless.add(a * 4096 + b); }
  rain(n, rings) {
    const r = this.r, W = [], D = [], wet = (x, z) => !this.wetless.has(Math.floor(x) * 4096 + Math.floor(z)); for (let i = 0; i < n; i++) { const z = r.range(-14, this.D + 38), x = r.range(-34, 34), y = r.next() ** 0.8 * 19, l = r.range(0.16, 0.42); if (wet(x, z)) W.push(x, this.h(x, z) + y, z, l); } this.hang(W, { gain: 0.5, w: 0.006 });
    for (let i = 0; i < rings; i++) { const z = r.range(1, this.D + 14), x = r.gauss() * 12; if (wet(x, z)) D.push([x, z, r.range(0.12, 0.4), 0, r.next(), 0, 0.8, this.y(x, z) + 0.05]); } this.batch('ripple', D, { faces: false, w: 0.01, def: FIX });
  }
  // the whole of it once more, hanging from the sky. The same meshes, seen twice
  mirror(h) { const g = new THREE.Group(); g.scale.y = -1; g.position.y = h + this.hy; for (const m of this.batches) { const c = new THREE.Mesh(m.geometry, m.material); c.frustumCulled = false; c.layers.mask = m.layers.mask; c.renderOrder = m.renderOrder; g.add(c); } this.root.add(g); }
  // form, [[x, z, size, yaw, hash, warm 0..1, bright, y?]]
  batch(form, L, { def = {}, w = 0.0115, lean = 0.13, full = false, seed = 1, lines = true, faces = true } = {}) {
    if (!L.length) return; const S = typeof form === 'string' ? formOf(form, seed, full) : form, a = new Float32Array(L.length * 4), b = new Float32Array(L.length * 4); L.forEach((q, i) => { a.set([q[0], q[7] ?? this.y(q[0], q[1]), q[1], q[2]], i * 4); b.set([q[3], q[4], q[5], q[6]], i * 4); }); const iA = new THREE.InstancedBufferAttribute(a, 4), iB = new THREE.InstancedBufferAttribute(b, 4), u = { ...this.u, uW: { value: w }, uLean: { value: lean } };
    const make = (vs, fs, o, g) => { g.setAttribute('iA', iA); g.setAttribute('iB', iB); g.instanceCount = L.length; return this._mesh(g, new THREE.ShaderMaterial({ name: 'otherside', defines: { ...def }, uniforms: u, vertexShader: vs, fragmentShader: fs, ...o })); };
    if (faces && S.F.length) { const P = [], Q = [], G = [], I = []; let n = 0; for (const f of S.F) { for (let i = 0; i < 4; i++) { P.push(...S.V[f[i]]); G.push(f[4] || 0); Q.push(0, 0, 0); } I.push(n, n + 1, n + 2); if (f[2] !== f[3]) I.push(n, n + 2, n + 3); n += 4; } const g = new THREE.InstancedBufferGeometry(); attr(g, 'position', Q, 3); attr(g, 'aA', P, 4); attr(g, 'aG', G, 1); g.setIndex(I); fx(make(FACE_V, FACE_F, { side: THREE.DoubleSide }, g), 0); }
    if (lines && S.E.length) { const P = [], Q = [], E = [], O = [], I = []; let n = 0; for (const [i, j, k] of S.E) { for (const [end, side] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { P.push(...S.V[i]); Q.push(...S.V[j]); E.push(end, side, Math.min(1.5, 0.6 + 0.4 * k), k); O.push(0, 0, 0); } I.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 4; } const g = new THREE.InstancedBufferGeometry(); attr(g, 'position', O, 3); attr(g, 'aA', P, 4); attr(g, 'aB', Q, 4); attr(g, 'aE', E, 4); g.setIndex(I); fx(make(LINE_V, LINE_F, OVER, g), 3); }
  }
  _mesh(g, mat) { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.root.add(m); this.batches.push(m); return m; }
  hang(W, { gain = 0.5, w = 0.006, dust = false } = {}) {
    const g = new THREE.InstancedBufferGeometry(); attr(g, 'position', [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(W), 4)); g.instanceCount = W.length / 4;
    fx(this._mesh(g, new THREE.ShaderMaterial({ name: 'hanging', ...OVER, defines: dust ? { DUST: 1 } : {}, uniforms: { ...this.u, uW: { value: w }, uGain: { value: gain }, uBox: { value: new THREE.Vector3(46, 22, 46) } }, vertexShader: HANG_V, fragmentShader: HANG_F })), 4);
  }
  _dust() { const r = new Rng(this.seed, 'dust'), W = []; for (let i = 0; i < 420; i++) W.push(r.next() * 46, r.next() * 22, r.next() * 46, 0.01); this.hang(W, { gain: 0.85, w: 0.011, dust: true }); }      // even the dust has stopped

  update(dt, t, player, k) {
    const u = this.u, a = this.answer, R = this.run, H = this.heart, p = player.pos, J = this.spot.pos;
    if (k <= 0) { if (this.on) this._out(); this.root.visible = this.cold > 0; u.uK.value = 0; if (this.cold > 0) this.cold--; if (a) { a.shown = 0; a.update(0, t, player); H.chord = a.chord; } this.light = null; H.ready = false; H.dist = Math.hypot(J[0] - p[0], J[1] - p[1], J[2] - p[2]); return; }      // its programs are made in the first frames, with nothing to see
    if (!this.on) { this.on = true; OTHER.keep[0].at = this.me; OTHER.keep[1].at = this.mine; OTHER.keep[2].at = this.way; OTHER.owner = this; OTHER.uPale.value.set(...this.pale); OTHER.uDeep.value.set(...this.deep); OTHER.uGround.value = this.bare; this.root.visible = true; R.age = 0; }
    if (k > 0.5 && !this.cleared) { this.cleared = true; if (this.planet?.keepClear) for (const [f, r] of [[1, 9], [0.62, 5], [0.3, 5]]) this.planet.keepClear(this.base.map((c, i) => lerp(c, J[i], f)), r); }
    const v = player.speed || 0, w = toLocal(this.G, this.base, p, this._w); u.uWho.value.set(w[0], w[1], w[2]); u.uK.value = k; R.age += dt; R.still = v < 0.35 ? R.still + dt : 0;
    this.wake = damp(this.wake, this.runs ? 1 : this.walks ? clamp(v / 1.6, 0, 2.2) : 0, 5, dt); u.uT.value += dt * this.wake; for (let i = 0; i < this.acts.length; i++) this.acts[i](R, dt, k, v); u.uAct.value = R.act; u.uTick.value = R.tick; u.uSince.value = R.since; u.uBow.value = damp(u.uBow.value, a?.taken ? 1 : 0, 1.4, dt);
    const up = this.G.y; for (let i = 0; i < 3; i++) this.at[i] = p[i] + up[i] * 0.8; OTHER.keep[0].r = 1.9 * k; OTHER.keep[1].r = (H.taken ? 4 : 10.5) * k; OTHER.keep[2].r = 3.2 * k; H.dist = Math.hypot(J[0] - p[0], J[1] - p[1], J[2] - p[2]);
    if (a) { a.shown = k; a.update(dt, t, player); H.chord = a.chord; H.taken = a.taken; H.ready = a.ready; H.open = a.open; H.note = a.note; const c = a.color, l = (a.taken ? 0.05 : 0.7 + 0.5 * a.open) * k; if (c) u.uHeartCol.value.set(c[0] * l, c[1] * l, c[2] * l); this.light = a.light.radius > 0 ? a.light : null; }
    { const G = this.glows.begin(p), W = u.uWarm.value, g = this._g, e = OTHER.uInv.value * k; g[0] = W.x; g[1] = W.y; g[2] = W.z; for (let i = 0; i < this.lamps.length; i++) { const L = this.lamps[i]; G.add(L.p, g, L.size, L.power * e); } if (a?.form && !a.taken) G.add(a.at, a.color, 3.4, (0.9 - 0.45 * a.open) * e); G.end(); }
  }
  take() { const s = this.answer?.take() || null; if (s) this.heart.taken = true; return s; }
  _out() { this.on = false; this.root.visible = false; if (OTHER.owner === this) { OTHER.owner = null; for (const q of OTHER.keep) q.at = null; } this.glows.begin(this.base).end(); }
  dispose() { this._out(); this.answer?.dispose(); this.glows.dispose(); for (const m of this.batches) { m.geometry.dispose(); m.material.dispose(); } this.batches.length = 0; for (const o of [this.root, this.me, this.mine, this.way]) this.stage.remove(o); this.light = null; }
}
