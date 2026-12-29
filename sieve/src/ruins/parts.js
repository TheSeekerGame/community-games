// What ruins, landmarks and the Answer share: weathered stone (one material), broken shapes,
// baked shade, standing on uneven ground, points of light, and a worker that builds models.
//
//   const k = new Kit(site, world, quality);   k.b Mesher, k.r Rng, k.G(x, z) ground there, k.pal colours,
//     k.solids, k.glow, k.seats, k.reads: what the place offers, in its own frame
//   k.done({ crease }) -> geometry with its shade baked in
//
// Solids, in the place's own frame (+y up, meters):
//   { x, z, r, y0, y1 }                     an upright cylinder
//   { x, z, w, d, yaw, y0, y1, y2? }        a box w by d turned by yaw; with y2 its top slopes from y1 (at -d/2) to y2 (at +d/2)
import * as THREE from '../three.js';
import { Mesher } from '../gfx/kit.js';
import { lit, U, LAYER, fx, NOISE_GLSL } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { Noise } from '../core/noise.js';
import { Rng, hash3 } from '../core/hash.js';
import { mix, shift, scale, INK, luma } from '../core/color.js';
import { TINT, LOAM, GLASS, STILL } from '../essence/tones.js';
import { clamp, lerp, smooth, norm, cross, dot, tangent, TAU } from '../core/math.js';
import { heightAt } from '../craft/dome.js';

// ---------------------------------------------------------------- weathered stone
// Grain, stains, moss where it is damp and flat, snow where it is cold; wet when it rains (WET).
// The mesh's `sway` above 0.9 means "this hangs in the air": it bobs, its phase in the last digits;
// 0.85 means "a wire": never thinner than a pixel.
export const WET = { value: 0 }, SNOW = { value: 0 };             // 0 dry .. 1 soaked, 0 .. 1 snowed on: weather.js turns them
export const v3 = (v, o) => { if (v && v.x !== undefined) { o[0] = v.x; o[1] = v.y; o[2] = v.z; } else if (v) { o[0] = v[0]; o[1] = v[1]; o[2] = v[2]; } return o; };      // a THREE vector or an array -> array
// Parts that move (works.js: Joints): each vertex names its part, whose matrix lies in a small picture. In this one shader, so that a moving thing needs no program of its own, nor its shadow
const STILL_TEX = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType); STILL_TEX.needsUpdate = true;
const AGE_V = 'if (uMoves > 0.0) { int j = int(skinIndex.x) * 4, r = j >> 4; j &= 15; mat4 B = mat4(texelFetch(uBones, ivec2(j, r), 0), texelFetch(uBones, ivec2(j + 1, r), 0), texelFetch(uBones, ivec2(j + 2, r), 0), texelFetch(uBones, ivec2(j + 3, r), 0)); transformed = (B * vec4(transformed, 1.0)).xyz; objectNormal = mat3(B) * objectNormal; } vO = position; vX = normalize(modelMatrix[0].xyz); vY = normalize(modelMatrix[1].xyz); if (vMat.y > 0.9) { float ph = (vMat.y - 0.9) * 62.8; transformed.y += sin(uTime * 0.19 + ph) * 0.9 + sin(uTime * 0.43 + ph * 2.0) * 0.22; vMat.y = 0.0; } else if (vMat.y > 0.8) { float px = length((modelMatrix * vec4(position, 1.0)).xyz) * uTan.y / uRes.y; transformed += objectNormal * max(0.0, px * 1.25 - 0.03); vMat.y = 0.0; }';
export const WIRE = 0.85;
const AGE_F = /* glsl */`
  vec3 upw = normalize(vP - uPlanet); float far = length(vP), near = 1.0 - smoothstep(12.0, 48.0, far * uAge.w);
  vec3 q0 = mat3(0.80, 0.36, -0.48, 0.0, 0.8, 0.6, 0.6, -0.48, 0.64) * vO * uAge.w; float n1 = texture(tNoise, q0 * 0.021).r, n2 = texture(tNoise, q0 * 0.093 + 0.37).r, n3 = near > 0.0 ? texture(tNoise, q0 * 0.61).g : 0.5;
  float drip = texture(tNoise, vec3(vO.x * 0.16, vO.y * 0.011, vO.z * 0.16) * uAge.w).g, flatUp = dot(N, upw), rough = 1.0 - gloss, gr = uGrain * (1.0 - 0.75 * smoothstep(0.1, 0.45, gloss));
  if (near > 0.0) { float e = 0.05; vec3 g = vec3(texture(tNoise, (q0 + vec3(e, 0.0, 0.0)) * 0.61).g, texture(tNoise, (q0 + vec3(0.0, e, 0.0)) * 0.61).g, texture(tNoise, (q0 + vec3(0.0, 0.0, e)) * 0.61).g) - n3; g = vX * g.x + vY * g.y + cross(vX, vY) * g.z; N = normalize(N - (g - N * dot(g, N)) * 1.35 * near * gr); }
  alb *= 1.0 + gr * ((n1 - 0.5) * 0.7 + (n2 - 0.5) * 0.55 + (n3 - 0.5) * 0.5 * near);
  alb *= 1.0 - gr * 0.42 * smoothstep(0.52, 0.8, drip) * (1.0 - smoothstep(0.2, 0.75, abs(flatUp)));
  // what was built was cast in large plates: a few thin seams, straight up and level, here and there two plates in one. By the flat side of the face, so that a seam never bends. Loose rock (its glow is a hair above none) has none
  if (uJoint > 0.0 && gloss < 0.2 && glow < 0.006) { vec3 fn = abs(normalize(cross(dFdx(vO), dFdy(vO)))); float px = far * uTan.y / uRes.y * 2.0, h = 4.4 * uJoint, wd = h * 1.45, u = fn.x > fn.z ? vO.z : vO.x, row = floor(vO.y / h), cl = floor(u / wd + 0.5), side = (1.0 - smoothstep(0.7, 0.85, abs(flatUp))) * step(fn.y, 0.8);
    vec2 e = vec2(fract(vO.y / h), fract(u / wd + 0.5)); e = min(e, 1.0 - e) * vec2(h, wd); if (fract(sin(row * 91.7 + floor(u / wd + 1.0) * 37.1) * 437.5) > 0.62) e.y = 9.0;
    float d = min(e.x, e.y), line = (1.0 - smoothstep(0.02, 0.02 + max(0.025, px), d)) * min(1.0, 0.05 / max(px, 0.001)), tone = fract(sin(row * 12.9 + cl * 78.2) * 437.5) - 0.5;
    alb *= (1.0 + tone * 0.09 * side) * (1.0 - 0.45 * line * side); ao *= 1.0 - 0.35 * line * side; }
  float damp = smoothstep(0.74 - uAge.x * 0.2, 0.88 - uAge.x * 0.16, n2 * 0.42 + n1 * 0.42 + flatUp * 0.24 + (1.0 - ao) * 0.14) * uAge.x * (1.0 - step(0.05, glow)) * smoothstep(1.0, 0.55, gloss);
  alb = mix(alb, uMoss * (0.6 + 0.8 * n3), damp * 0.92);
  float sn = max(uAge.y, uSnow) * smoothstep(0.42, 0.62, flatUp + (n2 - 0.5) * 0.5) * smoothstep(0.35, 0.8, ao + 0.2) * (1.0 - step(0.05, glow));
  alb = mix(alb, uSnowC, sn); gloss *= 1.0 - max(damp, sn) * 0.8;
  float wetness = uWet * (0.35 + 0.65 * smoothstep(-0.2, 0.7, flatUp)) * (1.0 - sn); alb *= 1.0 - 0.42 * wetness * rough; gloss = max(gloss, wetness * (0.32 + 0.5 * smoothstep(0.45, 0.75, n2) * smoothstep(0.6, 0.95, flatUp)));`;
const snowOf = (w) => (w.kind === 'moon' || w.kind === 'silent' ? 0 : smooth(-0.32, -0.62, w.heat));
const mossOf = (w) => (w.kind !== 'land' ? 0 : clamp((w.wet * 0.75 + w.life * 0.55 - 0.35) * 1.15 + w.chord[LOAM] * 0.7, 0, 1) * (1 - snowOf(w)));
// bones: the picture with the matrices of its parts. grain: how rough things are (1 cliffs, 0.4 furniture). fine: how small the grain is. joint: cast in plates, and how large they are (0: of one piece)
export function stoneMat(world, { grain = 1, fine = 1, moss = 1, joint = 0, bones = null, ...o } = {}) {
  const m = lit({ name: 'ruin', wrap: 0.1, ...o,
    uniforms: { uTan: A.uTan, uRes: A.uRes, uWet: WET, uSnow: SNOW, uGrain: { value: grain }, uJoint: { value: joint }, uMoves: { value: bones ? 1 : 0 }, uBones: { value: bones || STILL_TEX }, uAge: { value: new THREE.Vector4(mossOf(world) * moss, snowOf(world), 0, fine) }, uMoss: { value: new THREE.Vector3(...shift(mix(world.pal.f0, world.pal.g1, 0.3), { l: 0.03, c: 1.05 })) }, uSnowC: { value: new THREE.Vector3(...world.pal.snow) }, ...(o.uniforms || {}) },
    extra: { parsV: `uniform vec2 uTan, uRes; uniform float uMoves; uniform highp sampler2D uBones; attribute vec4 skinIndex; varying vec3 vO; flat varying vec3 vX, vY; ${o.extra?.parsV || ''}`, vert: `${AGE_V} ${o.extra?.vert || ''}`, vertEnd: o.extra?.vertEnd, parsF: `varying vec3 vO; flat varying vec3 vX, vY; uniform vec3 uMoss, uSnowC; uniform vec4 uAge; uniform float uGrain, uWet, uSnow, uJoint; uniform vec2 uTan, uRes; ${o.extra?.parsF || ''}`, frag: `${AGE_F} ${o.extra?.frag || ''}`, out: o.extra?.out } });
  return m;
}

// ---------------------------------------------------------------- frames on a round world
export function frame(dir, yaw = 0) {                             // axes of a place: y up, z the way it faces
  const y = norm(dir), e = tangent(y), f = cross(y, e), c = Math.cos(yaw), s = Math.sin(yaw);
  const z = [e[0] * s + f[0] * c, e[1] * s + f[1] * c, e[2] * s + f[2] * c]; return { x: cross(y, z), y, z };
}
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
export function setFrame(obj, F) { _m.makeBasis(_x.set(...F.x), _y.set(...F.y), _z.set(...F.z)); obj.quaternion.setFromRotationMatrix(_m); return obj; }
export const toWorld = (F, pos, p, out = [0, 0, 0]) => { for (let i = 0; i < 3; i++) out[i] = pos[i] + F.x[i] * p[0] + F.y[i] * p[1] + F.z[i] * p[2]; return out; };
export const turn = (F, v, out = [0, 0, 0]) => { for (let i = 0; i < 3; i++) out[i] = F.x[i] * v[0] + F.y[i] * v[1] + F.z[i] * v[2]; return out; };
export const toLocal = (F, pos, p, out = [0, 0, 0]) => { const a = p[0] - pos[0], b = p[1] - pos[1], c = p[2] - pos[2]; out[0] = a * F.x[0] + b * F.x[1] + c * F.x[2]; out[1] = a * F.y[0] + b * F.y[1] + c * F.y[2]; out[2] = a * F.z[0] + b * F.z[1] + c * F.z[2]; return out; };

// a square-cut limb: centres P, half widths [x, z] at each, turned to face `out`
export const beam = (b, P, W, out, o = {}) => { const s = [out[2], 0, -out[0]], rows = P.map((p, i) => { const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], t = norm([c[0] - a[0], c[1] - a[1], c[2] - a[2]]), n = norm([s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]), [w, d] = W[i]; return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => [0, 1, 2].map((e) => p[e] + s[e] * u * w + n[e] * v * d)); }); b.grid(rows, { wrap: true, ...o }); b._fan(rows[0], P[0], false, 0, o); b._fan(rows[rows.length - 1], P[P.length - 1], true, 1, o); return rows; };

// the ground under a place, sampled once so that models can stand on it: { n, half, y: Float32Array }
export function patchOf(terra, pos, F, half, n = 13) {
  const y = new Float32Array(n * n), p = [0, 0, 0], l0 = Math.hypot(...pos);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { toWorld(F, pos, [(i / (n - 1) * 2 - 1) * half, 0, (j / (n - 1) * 2 - 1) * half], p); const l = Math.hypot(...p), d = [p[0] / l, p[1] / l, p[2] / l]; y[j * n + i] = (terra.R + terra.alt(d)) * dot(d, F.y) - l0; }
  return { n, half, y };
}
export function patchAt(h, x, z) {
  if (!h) return 0; const n = h.n, u = clamp((x / h.half * 0.5 + 0.5) * (n - 1), 0, n - 1.001), v = clamp((z / h.half * 0.5 + 0.5) * (n - 1), 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, y = h.y, k = j * n + i;
  return (y[k] * (1 - a) + y[k + 1] * a) * (1 - b) + (y[k + n] * (1 - a) + y[k + n + 1] * a) * b;
}
// the way to look from a place: open, a little downhill, water or a landmark in it. -> { yaw, score }
export function bestView(terra, pos, marks = [], eye = 1.6) {
  const up = norm(pos), F = frame(up, 0), base = Math.hypot(...pos) - terra.R + eye, best = { yaw: 0, score: -1e9 }, D = [14, 40, 110, 280, 700], N = 16, s = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, dx = Math.sin(a), dz = Math.cos(a); let v = 0, sky = -0.2;
    for (const d of D) {
      const p = toWorld(F, pos, [dx * d, 0, dz * d]), alt = terra.alt(norm(p)), sea = terra.sea ?? null, drop = d * d / (2 * terra.R), wet = sea !== null && alt < sea, h = (wet ? sea : alt) - base - drop, t = h / d;
      if (d < 20 && t > 0.05) v -= 3 * t * 8; if (t > sky) { v += (d > 100 ? 0.5 : 0.1); sky = t; } if (wet) v += d < 60 ? 0.35 : 0.8; v -= Math.max(0, t - 0.12) * 6; v += clamp(-t, 0, 0.3) * 1.6;
    }
    s[i] = v;
  }
  for (const m of marks) { const l = toLocal(F, pos, m.pos), d = Math.hypot(l[0], l[2]); if (d < 30 || d > 2600) continue; const i = Math.round(Math.atan2(l[0], l[2]) / TAU * N + N) % N; s[i] += 1.6 * smooth(2600, 300, d); }
  for (let i = 0; i < N; i++) { const v = s[i] + 0.5 * (s[(i + 1) % N] + s[(i + N - 1) % N]); if (v > best.score) { best.score = v; best.yaw = i / N * TAU; } }
  return best;
}

// ---------------------------------------------------------------- building
const AXES = Array.from({ length: 12 }, (_, i) => { const y = 1 - (i + 0.5) / 12 * 2, a = i * 2.399963, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q]; });
export class Kit {
  constructor(site, world, q = 1) {
    this.site = site; this.world = world; this.q = q; this.b = new Mesher(); const pb = this.b.paint; this.b.paint = function (c, m) { return pb.call(this, c, m || {}); };
    if (!q) { const b = this.b, S = site.size || 6, B = b.ball, L = b.lathe; b.ball = function (r, o = {}) { return r < S * 0.02 ? this : B.call(this, r, { ...o, detail: Math.min(o.detail ?? 1, r > S * 0.13 ? 1 : 0) }); }; b.lathe = function (p, o = {}) { return L.call(this, p, { ...o, sides: Math.min(o.sides ?? 10, 9) }); }; }      // far away, less of everything
    this.r = new Rng(site.seed, 'build'); this.N = new Noise(site.seed); this.solids = []; this.glow = []; this.seats = []; this.reads = []; this.at = [];
    const p = world.pal, pale = world.kind === 'silent', v = this.r.fork('tint'); this.tone = site.tone ?? STILL; this.tone2 = site.tone2 ?? this.tone;
    const stone = mix(p.rock, mix(p.g1, INK.bone, 0.35), pale ? 0.8 : v.range(0.05, 0.5));
    this.pal = { stone: shift(stone, { l: v.range(-0.03, 0.04) }), dark: shift(mix(p.rock, INK.shadow, 0.35), { l: -0.02 }), pale: mix(p.rock, INK.bone, 0.62), rock: p.rock, sand: p.sand, bone: shift(mix(INK.bone, p.sand, 0.4), { l: -0.04 }),
      wood: shift(mix(p.bark, INK.bone, v.range(0.18, 0.42)), { c: 0.8 }), bark: p.bark, leaf: p.f0, leaf2: p.f1, metal: mix(INK.hull2, p.rock, 0.25), rust: shift(mix(INK.hull3, p.sand, 0.4), { l: -0.06 }), accent: p.accent, accent2: p.accent2, cloth: shift(mix(p.accent2, p.rock, 0.45), { c: 0.8 }), clay: mix(INK.bone, p.sand, 0.45), warm: mix(INK.warm, p.accent, 0.25), tint: mix(TINT[this.tone], p.rock, 0.4), hole: scale(INK.shadow, 0.6) };
  }
  G(x, z) { return patchAt(this.site.h, x, z); }                   // how high the ground is there, in the place's frame
  low(x, z, r) { let m = 1e9; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m = Math.min(m, this.G(x + Math.sin(a) * r, z + Math.cos(a) * r)); } return m; }
  on(tag, i = 0) { this.r = new Rng(hash3(this.site.seed, i, 0x51), tag); return this.r; }      // a fresh stream for a part, so near and far models agree
  tint(c, k = 0.05) { return shift(c, { l: this.r.gauss() * k, h: this.r.gauss() * 0.05 }); }
  n(x, y, z) { return this.N.n(x, y, z); }
  light(p, color, size = 1.6, power = 1, o = {}) { this.glow.push({ p, color, size, power, ...o }); return this; }

  // a boulder: a ball cut by a few planes, so it has faces and corners
  rock(x, y, z, r, { sx = 1, sy = 0.8, sz = 1, cuts = 7, color = this.pal.stone, detail = this.q ? (r > (this.site.size || 6) * 0.06 ? 2 : r > (this.site.size || 0) * 0.02 ? 1 : 0) : r > (this.site.size || 6) * 0.12 ? 1 : 0, rough = 0.07, float = 0, ...o } = {}) {
    const R = this.r, P = Array.from({ length: cuts }, () => { const v = norm([R.gauss(), R.gauss() * 0.8, R.gauss()]); return [v, R.range(0.55, 0.95)]; }), s = R.next() * 90, c = this.tint(color);
    this.b.push().translate(x, y, z).rotateY(R.next() * TAU).scale(sx, sy, sz).paint(c, { sway: float ? 0.9 + float * 0.1 : 0, glow: 0.012, ...o.mat });
    this.b.ball(r, { detail, warp: (p) => { let k = 1; for (const [v, d] of P) { const t = p[0] * v[0] + p[1] * v[1] + p[2] * v[2]; if (t > 0.01) k = Math.min(k, d / t); } return k * (1 + rough * this.n(p[0] * 2.3 + s, p[1] * 2.3, p[2] * 2.3)); } }); this.b.pop(); return this;
  }
  // a standing slab: w by d at the foot, h tall, worn corners, a broken or slanted top. Stands from y down to y - sink.
  slab(x, z, w, h, d, { yaw = 0, lean = 0, leanAt = 0, taper = 0.9, y = null, sink = h * 0.12 + 1, slant = 0.06, wear = 0.05, rows = this.q ? 7 : 2, color = this.pal.stone, mat = null, bow = 0, solid = true, notch = null } = {}) {
    if (!this.q) rows = 1; const R = this.r, g = y ?? this.low(x, z, w * 0.4), s = R.next() * 90, c = this.tint(color), ch = Math.min(w, d) * 0.14, L = h + sink, sa = R.range(-slant, slant) * h, sb = R.range(-slant, slant) * h;
    const ring = (k) => [[w / 2 - k, d / 2], [w / 2, d / 2 - k], [w / 2, -d / 2 + k], [w / 2 - k, -d / 2], [-w / 2 + k, -d / 2], [-w / 2, -d / 2 + k], [-w / 2, d / 2 - k], [-w / 2 + k, d / 2]], out = [];
    for (let i = 0; i <= rows; i++) { const v = i / rows, t = lerp(1, taper, v * v); out.push(ring(ch).map(([a, e], j) => { const top = i === rows ? sa * (a / w) * 2 + sb * (e / d) : 0, q = 1 + wear * 2.4 * this.n(a / w * 1.7 + s, v * L / w * 1.3, e / d + j) - (i === rows ? 0.05 : 0); return [a * t * q + bow * w * (v * v - v), v * L - sink + top * 1, e * t * q]; })); }
    this.b.push().translate(x, g, z).rotateY(yaw).apply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(leanAt), 0, Math.sin(leanAt)), lean)).paint(c, mat || undefined);
    this.b.grid(out, { wrap: true, color: (u, v) => mix(c, this.pal.dark, 0.35 * (1 - smooth(0.05, 0.35, v))) }); this.b._fan(out[rows], [0, L - sink, 0], true, 1, { color: c });
    if (notch) this.b.paint(this.pal.hole, { ao: 0.1 }).box(notch.w, notch.h, d * taper * 1.02, { y: notch.y });
    this.b.pop(); if (solid) this.solids.push(w > d * 1.5 || d > w * 1.5 ? { x, z, w: w * 0.96, d: d * 0.96, yaw, y0: g - sink, y1: g + h * 0.96 } : { x, z, r: (w + d) * 0.25, y0: g - sink, y1: g + h * 0.96 }); return g;
  }
  block(x, y, z, w, h, d, { yaw = 0, tilt = 0, color = this.pal.stone, mat, bevel = 0, vary = 0.04 } = {}) { this.b.push().translate(x, y, z).rotateY(yaw).rotateZ(tilt).paint(vary ? this.tint(color, vary) : color, mat); this.b.box(w, h, d, { bevel: this.q ? bevel : 0 }); this.b.pop(); return this; }
  // a rough limb of stone, root or bone along points: radii per point, an uneven skin, ledges
  limb(points, radii, { sides = this.q ? 9 : 5, rough = 0.16, freq = 1.1, squash = 1, ledge = 0, color = this.pal.stone, mat, cap = !!this.q, shade = null } = {}) {
    const P = points, n = P.length, R = (i) => (typeof radii === 'number' ? radii : radii[Math.min(i, radii.length - 1)]), s = this.r.next() * 90, T = P.map((_, i) => norm([0, 1, 2].map((k) => P[Math.min(n - 1, i + 1)][k] - P[Math.max(0, i - 1)][k])));
    let Uu = norm(cross(Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], T[0])); const rows = [];
    for (let i = 0; i < n; i++) {
      const t = T[i], d = dot(Uu, t); Uu = norm([Uu[0] - t[0] * d, Uu[1] - t[1] * d, Uu[2] - t[2] * d]); const V = cross(t, Uu), r = R(i), row = [];
      for (let j = 0; j < sides; j++) { const a = j / sides * TAU, ca = Math.cos(a), sa = Math.sin(a) * squash, f = freq / Math.max(r, 0.05), px = P[i][0] + (Uu[0] * ca + V[0] * sa) * r, py = P[i][1] + (Uu[1] * ca + V[1] * sa) * r, pz = P[i][2] + (Uu[2] * ca + V[2] * sa) * r; let k = 1 + rough * 1.7 * this.n(px * f + s, py * f, pz * f); if (ledge) { const l = py / ledge + this.n(px * 0.05, s, pz * 0.05) * 0.8; k *= 1 + 0.13 * (l - Math.floor(l)) - 0.06; } row.push([P[i][0] + (px - P[i][0]) * k, P[i][1] + (py - P[i][1]) * k, P[i][2] + (pz - P[i][2]) * k]); }
      rows.push(row);
    }
    const c = this.tint(color, 0.03); this.b.paint(c, mat); const o = { color: shade ? (u, v, p) => shade(c, u, v, p) : c };
    this.b.grid(rows, { wrap: true, flip: false, ...o }); if (cap) { this.b._fan(rows[0], P[0], false, 0, { ...o, color: c }); this.b._fan(rows[n - 1], P[n - 1], true, 1, { ...o, color: c }); }
    return this;
  }
  // stones fallen about: n of them within r0..r1 of (x, z)
  rubble(x, z, r0, r1, n, size = 1.4, o = {}) { const R = this.r; if (!this.q) n = 0; for (let i = 0; i < n; i++) { const a = R.next() * TAU, d = lerp(r0, r1, Math.sqrt(R.next())), s = size * (0.35 + R.next() ** 2 * 1.2), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; this.rock(px, this.G(px, pz) + s * R.range(-0.15, 0.3), pz, s, { cuts: 6, ...o }); if (s > 0.9) this.solids.push({ x: px, z: pz, r: s * 0.8, y0: -50, y1: this.G(px, pz) + s * 0.7 }); } return this; }
  // the surface straight above or below (x, z) nearest to height y, or null: so that what is added touches
  hit(x, z, y = 1e9) {
    const P = this.b.pos, n = this.b.count * 3; let best = null, bd = 1e18;
    for (let i = 0; i < n; i += 9) {
      const ax = P[i] - x, az = P[i + 2] - z, bx = P[i + 3] - x, bz = P[i + 5] - z, cx = P[i + 6] - x, cz = P[i + 8] - z; if ((ax > 0 && bx > 0 && cx > 0) || (ax < 0 && bx < 0 && cx < 0)) continue;
      const u = bx * cz - cx * bz, v = cx * az - ax * cz, w = ax * bz - bx * az; if (!((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0))) continue; const s = u + v + w; if (Math.abs(s) < 1e-9) continue; const h = (P[i + 1] * u + P[i + 4] * v + P[i + 7] * w) / s, d = Math.abs(h - y); if (d < bd) { bd = d; best = h; }
    }
    return best;
  }
  // straight steps from (0, y0) up along +z. Stepped flanks. Walkable.
  stairs(x, z, yaw, w, len, y0, y1, n, { color = this.pal.stone, under = 1.2, broken = 0, mat } = {}) {
    n = this.q ? Math.min(n, 72) : Math.max(4, Math.round(n / 8)); const run = len / n, rise = (y1 - y0) / n, b = this.b; b.push().translate(x, 0, z).rotateY(yaw);
    for (let i = 0; i < n; i++) { const t = y0 + rise * (i + 1), z0 = -len / 2 + run * i, ww = w * (broken && this.r.chance(broken) ? this.r.range(0.5, 0.92) : 1), lo = under > 0 ? t - rise - under : -40, off = ww === w ? 0 : (w - ww) / 2 * this.r.sign(); b.push().translate(off, 0, z0 + run / 2).paint(this.tint(color, 0.035), mat); const X = ww / 2, Z = run / 2, zb = lo < t - rise * 2 ? Z : Z * 1.0; b.quad([-X, t, Z], [X, t, Z], [X, t, -Z], [-X, t, -Z]).quad([X, t - rise, -Z], [-X, t - rise, -Z], [-X, t, -Z], [X, t, -Z]).quad([X, lo, zb], [X, lo - rise * (under > 0 ? 1 : 0), -Z], [X, t, -Z], [X, t, Z]).quad([-X, lo - rise * (under > 0 ? 1 : 0), -Z], [-X, lo, zb], [-X, t, Z], [-X, t, -Z]); if (under > 0) b.quad([-X, lo - rise, -Z], [X, lo - rise, -Z], [X, lo, Z], [-X, lo, Z]); if (i === n - 1) b.quad([-X, lo, Z], [X, lo, Z], [X, t, Z], [-X, t, Z]); b.pop(); }
    b.pop(); this.solids.push({ x, z, w, d: len, yaw, y0: under > 0 ? y0 - under : -40, y1: y0 + rise * 0.5, y2: y1 }); return this;
  }
  // bake: how open each corner is to the sky, against the model itself and the ground
  done({ crease = 38, bake = true, ground = true } = {}) {
    const b = this.b; if (bake && b.count) shadeIn(b, ground ? (x, z) => this.G(x, z) : null, this.q ? 1 : 0); return b.build({ crease });
  }
}
export function shadeIn(b, G, fine = 1) {
  const n = b.count, P = b.pos, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = P[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const M = fine ? 56 : 28, ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 0.5), c = ext / M, D = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / c) + 3), g = new Uint8Array(D[0] * D[1] * D[2]), id = (x, y, z) => { const i = ((x - lo[0]) / c + 1) | 0, j = ((y - lo[1]) / c + 1) | 0, k = ((z - lo[2]) / c + 1) | 0; return i < 0 || j < 0 || k < 0 || i >= D[0] || j >= D[1] || k >= D[2] ? -1 : (k * D[1] + j) * D[0] + i; };
  for (let f = 0; f < n; f += 3) { const a = f * 3, e = Math.max(Math.hypot(P[a + 3] - P[a], P[a + 4] - P[a + 1], P[a + 5] - P[a + 2]), Math.hypot(P[a + 6] - P[a], P[a + 7] - P[a + 1], P[a + 8] - P[a + 2])), s = Math.min(24, Math.ceil(e / c * 1.2)) || 1; for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) { const u = i / s, v = j / s, w = 1 - u - v, q = id(P[a] * w + P[a + 3] * u + P[a + 6] * v, P[a + 1] * w + P[a + 4] * u + P[a + 7] * v, P[a + 2] * w + P[a + 5] * u + P[a + 8] * v); if (q >= 0) g[q] = 1; } }
  const seen = new Map(), S = [1.7, 2.8, 4.4, 7, 11], W = [1, 0.85, 0.65, 0.45, 0.28];
  for (let f = 0; f < n; f += 3) {
    const a = f * 3, x1 = P[a + 3] - P[a], y1 = P[a + 4] - P[a + 1], z1 = P[a + 5] - P[a + 2], x2 = P[a + 6] - P[a], y2 = P[a + 7] - P[a + 1], z2 = P[a + 8] - P[a + 2]; let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let i = f; i < f + 3; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], key = `${Math.round(x * 50)},${Math.round(y * 50)},${Math.round(z * 50)},${Math.round(nx * 1.4)}${Math.round(ny * 1.4)}${Math.round(nz * 1.4)}`; let o = seen.get(key);
      if (o === undefined) {
        let occ = 0, tot = 0;
        for (const d of AXES) { let vx = d[0] + nx * 1.02, vy = d[1] + ny * 1.02, vz = d[2] + nz * 1.02; const q = Math.hypot(vx, vy, vz); if (q < 0.2) continue; vx /= q; vy /= q; vz /= q; tot++; for (let s = 0; s < 5; s++) { const t = S[s] * c, px = x + nx * c * 0.5 + vx * t, py = y + ny * c * 0.5 + vy * t, pz = z + nz * c * 0.5 + vz * t, h = id(px, py, pz); if ((h >= 0 && g[h]) || (G && py < G(px, pz) - c * 0.3)) { occ += W[s]; break; } } }
        o = Math.round(clamp(1 - occ / Math.max(1, tot) * 1.15, 0.08, 1) * 25) / 25; seen.set(key, o);
      }
      b.mat[i * 4 + 3] *= o;
    }
  }
  return b;
}

// what the player can bump into and stand on. pos in the place's frame.
const _l = [0, 0, 0];
export function solidTop(solids, p, step = 0.7) {                  // highest top not above p.y + step, or -Infinity
  let best = -Infinity; for (const s of solids) { const t = topAt(s, p[0], p[2], 0); if (t !== null && t <= p[1] + (s.dome ? Math.min(step, 0.4) : step) && t > best) best = t; } return best;
}
function topAt(s, x, z, pad) {
  const dx = x - s.x, dz = z - s.z; if (s.dome) { const h = heightAt(s.dome, Math.hypot(dx, dz)); return h > 0 ? s.y + h : null; } if (s.r) return dx * dx + dz * dz < (s.r + pad) ** 2 ? s.y1 : null;
  const c = Math.cos(s.yaw || 0), n = Math.sin(s.yaw || 0), a = dx * c - dz * n, b = dx * n + dz * c; if (Math.abs(a) > s.w / 2 + pad || Math.abs(b) > s.d / 2 + pad) return null;
  return s.y2 === undefined ? s.y1 : lerp(s.y1, s.y2, clamp(b / s.d + 0.5, 0, 1));
}
export function solidPush(solids, p, r = 0.35, step = 0.7, tall = 1.7) {     // moves p sideways out of walls; true if touched
  let hit = false; for (const s of solids) {
    if (s.dome) continue;                                         // a shell: its walls are solids of their own
    const t = topAt(s, p[0], p[2], r); if (t === null || t <= p[1] + step || s.y0 > p[1] + tall) continue; hit = true; const dx = p[0] - s.x, dz = p[2] - s.z;
    if (s.r) { const d = Math.hypot(dx, dz) || 1e-3, k = (s.r + r) / d; p[0] = s.x + dx * k; p[2] = s.z + dz * k; continue; }
    const c = Math.cos(s.yaw || 0), n = Math.sin(s.yaw || 0); let a = dx * c - dz * n, b = dx * n + dz * c; const ea = s.w / 2 + r - Math.abs(a), eb = s.d / 2 + r - Math.abs(b); if (ea < eb) a += ea * (a < 0 ? -1 : 1); else b += eb * (b < 0 ? -1 : 1); p[0] = s.x + a * c + b * n; p[2] = s.z - a * n + b * c;
  }
  return hit;
}

// ---------------------------------------------------------------- points of light: many halos, one draw
export class Glows {
  constructor(stage, max = 64, { night = true, mist = 1 } = {}) {
    const q = new THREE.PlaneGeometry(2, 2), g = this.g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.max = max; this.n = 0; this.org = [0, 0, 0];
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('iA', this.a); g.setAttribute('iC', this.c); g.instanceCount = 0;
    this.u = { uTime: U.uTime, uFar: { value: mist }, uNight: { value: 1 }, uSig: A.uSigma, uMist: A.uMist, uTanY: A.uTan, uRes: A.uRes, tScene: A.tScene };
    this.mesh = fx(new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'glows', transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: this.u,
      vertexShader: `attribute vec4 iA, iC; uniform float uTime, uNight, uSig, uFar; uniform vec4 uMist; uniform vec2 uTanY, uRes; varying vec2 q; varying vec3 c; varying vec2 k; void main(){ q = position.xy; vec3 p = (modelMatrix * vec4(iA.xyz, 1.0)).xyz; float d = length(p), h = fract(iA.x * 1.37 + iA.z * 2.11); vec3 F = p / d, R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)), W = cross(F, R);
        float px = d * uTanY.y / uRes.y * 2.0, s = max(iA.w, px * 1.6), fl = 0.86 + 0.1 * sin(uTime * (1.7 + h) + h * 40.0) + 0.05 * sin(uTime * 7.3 + h * 90.0); c = iC.rgb * (iC.w * fl * ${night ? 'uNight' : '1.0'} * min(1.0, iA.w / s * 1.4) * (0.35 + 0.65 * smoothstep(0.8, 6.0, d)) * exp(-d * uFar * (uSig + uMist.x * 0.25))); k = vec2(d, max(0.25, iA.w * 0.6)); gl_Position = projectionMatrix * viewMatrix * vec4(p + (R * q.x + W * q.y) * s - F * min(0.35, s * 0.4), 1.0); }`,
      fragmentShader: `precision highp float; uniform highp sampler2D tScene; varying vec2 q; varying vec3 c; varying vec2 k; void main(){ float r = dot(q, q); if (r > 1.0) discard; float D = texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).a * 100.0, soft = clamp((D - k.x) / k.y + 0.75, 0.0, 1.0); if (soft <= 0.0) discard; gl_FragColor = vec4(c * ((exp(-r * 5.0) * 0.22 + exp(-r * 60.0) * 0.8) * (1.0 - r) * soft), 0.0); }` })), 6);
    this.mesh.frustumCulled = false; this.stage = stage; stage.add(this.mesh, this.org);
  }
  begin(org) { this.n = 0; this.org[0] = org[0]; this.org[1] = org[1]; this.org[2] = org[2]; return this; }
  add(pos, color, size, power) { if (this.n >= this.max) return; const i = this.n++ * 4, a = this.a.array, c = this.c.array; a[i] = pos[0] - this.org[0]; a[i + 1] = pos[1] - this.org[1]; a[i + 2] = pos[2] - this.org[2]; a[i + 3] = size; c[i] = color[0]; c[i + 1] = color[1]; c[i + 2] = color[2]; c[i + 3] = power; }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; this.a.needsUpdate = this.c.needsUpdate = true; }
  dispose() { this.stage.remove(this.mesh); this.g.dispose(); this.mesh.material.dispose(); }
}

// ---------------------------------------------------------------- models are built off the main thread
// build(module, fn, args) -> Promise of what fn(...args) returns, geometries and all.
const pack = (v, t) => { if (!v || typeof v !== 'object') return v; if (v.isBufferGeometry) { const o = { __geo: 1, attrs: {}, index: v.index.array, sphere: [...v.boundingSphere.center.toArray(), v.boundingSphere.radius] }; t.add(v.index.array.buffer); for (const k in v.attributes) { const a = v.attributes[k]; o.attrs[k] = [a.array, a.itemSize, a.normalized]; t.add(a.array.buffer); } return o; } if (Array.isArray(v)) return v.map((x) => pack(x, t)); if (ArrayBuffer.isView(v)) return v; const o = {}; for (const k in v) o[k] = pack(v[k], t); return o; };
const unpack = (v) => { if (!v || typeof v !== 'object' || ArrayBuffer.isView(v)) return v; if (v.__geo) { const g = new THREE.BufferGeometry(); for (const k in v.attrs) g.setAttribute(k, new THREE.BufferAttribute(...v.attrs[k])); g.setIndex(new THREE.BufferAttribute(v.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(v.sphere[0], v.sphere[1], v.sphere[2]), v.sphere[3]); return g; } if (Array.isArray(v)) return v.map(unpack); for (const k in v) v[k] = unpack(v[k]); return v; };
const inWorker = typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope && globalThis.name === 'sieve-ruins';
if (inWorker) globalThis.onmessage = async (e) => { const { id, mod, fn, args } = e.data; try { const m = await import(mod), t = new Set(), r = pack(m[fn](...args), t); postMessage({ id, r }, [...t]); } catch (err) { postMessage({ id, err: String(err?.stack || err) }); } };
let W = null, jobs = new Map(), jobId = 0;
export function build(mod, fn, args) {
  if (W === null) try { W = new Worker(new URL('./parts.js', import.meta.url), { type: 'module', name: 'sieve-ruins' }); W.onmessage = (e) => { const j = jobs.get(e.data.id); jobs.delete(e.data.id); if (!j) return; e.data.err ? j[1](new Error(e.data.err)) : j[0](unpack(e.data.r)); }; W.onerror = () => { const all = [...jobs.values()]; jobs.clear(); W = false; for (const j of all) j[2](); }; } catch { W = false; }
  const here = () => import(mod).then((m) => m[fn](...args));
  if (!W) return here();
  return new Promise((ok, no) => { const id = ++jobId; jobs.set(id, [ok, no, () => here().then(ok, no)]); W.postMessage({ id, mod, fn, args }); });
}
