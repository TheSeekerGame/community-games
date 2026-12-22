// Every sun, drawn from anywhere. One uint a sun of the list on the GPU (4 MB); the shaders wind
// the spiral themselves, so there are no positions to store and nothing shakes however close you
// are. Suns past the list come from far.js as they are found.
//
//   const stars = new Stars(renderer)             after Num.build(): ~60 ms, and a pass on the GPU
//   const f = stars.field({ steps })              all of space from one point, for a scene:
//     f.root                                      add it to the scene (FX layer, behind everything)
//     f.pos = [x, y, z]                           where the eye is, lattice units, doubles
//     f.frame  (Matrix3)                          system axes -> scene axes
//     f.power, f.streak = [x, y, z]               brightness; how far the eye moved while the shutter was open
//     f.near                                      the suns close by (sprites); f.points; f.glow
//   stars.gather(pos, radius, list, sure)         the suns around a place, into a SunList: list.n numbers, list.t depths,
//                                                 list.at places, list.c how many; list.wants if some are not found yet (sure: find them now)
//   stars.stale(list) -> true                     what was not found then has been now
//
// Three ways of drawing, one light: sprites near by, points further out, and where many suns share
// a pixel the light of the wall itself, worked out from how thickly suns are known to stand there.
// That last one needs no suns and has no end: it is the bright line where sight ends. Seen face on
// a wall is almost nothing; seen along itself it is blinding.
import * as THREE from '../three.js';
import { PR, D, COUNT, LIM, TOP, TILE, numberAt, tile, tileHere, lapOf } from '../core/numbers.js';
import { seedOf } from '../core/hash.js';
import { clamp } from '../core/math.js';
import { U, LAYER } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { mix } from '../core/color.js';
import { L2S, STAR_TONE, STAR_WHITE, LATTICE_GLSL, LATTICE_UNIFORMS, setCam, sunAt } from './lattice.js';
import { Far, past, FAR_SLOTS } from './far.js';

const W_REF = 9e-6, SPOT = 0.442, f1 = (v) => v.toFixed(4);      // the solid angle LIGHT is reckoned for (one pixel); what one drawn sun holds of it
export const SIGHT = 60000;                                     // how far one sees along a wall, lattice units: the light of suns further off is lost
export const FAR = { light: 0.017, fall: 0.4, keep: 14000, from: 120, to: 620 };
const LANES = 11;                                               // the diagonals, and the same ever wider smeared

// Some diagonals of a wall are rich in suns and some are poor, all the way down. Those on a
// rich one also shine more, which is what draws the fine grain on the far walls.
const LANE_GLSL = /* glsl */`
uniform highp sampler2D tLane;
float lane(int side, ivec2 c){
  ivec2 q = side == 0 ? c : side == 1 ? ivec2(c.y, -c.x) : side == 2 ? -c : ivec2(-c.y, c.x);
  return texelFetch(tLane, ivec2(q.x + q.y, side * 2), 0).r + texelFetch(tLane, ivec2(q.x - q.y, side * 2 + 1), 0).r;
}`;
// Suns some way off keep more of their light than they should: the eye strains. (But a wall far away
// and seen face on would then be a bright sheet, so there they do not.) So where a wall runs away from
// you they crowd into white, and where it faces you there are only single ones on black.
const FAR_GLSL = /* glsl */`
// d: how far; face: 1 looking straight at its wall, 0 along it
float farShine(float d, float face){ return mix(1.0, 1.0 / (1.0 + pow(face * 7.0, 1.4)), smoothstep(500.0, 2600.0, d)) * ${f1(FAR.light)} * pow(300.0 / d, ${f1(FAR.fall)}) * pow(1.0 + d * d * ${(1 / FAR.keep / FAR.keep).toExponential(3)}, -0.6) * exp(-d * ${(1 / SIGHT).toExponential(3)}); }`;

// going fast: everything ahead draws together and turns blue, what is behind spreads and reddens;
// and a quiet wave of light that runs out through the suns
const SPEED_GLSL = /* glsl */`
uniform vec4 uBeta; uniform vec2 uPulse;                        // direction and speed (of light = 1); radius and strength
vec3 lean(vec3 rel, float d){ if (uBeta.w <= 0.0) return rel; float x = dot(rel, uBeta.xyz), g = 1.0 / sqrt(1.0 - uBeta.w * uBeta.w); return rel + uBeta.xyz * (g * (x + uBeta.w * d) - x); }
vec3 shiftC(vec3 rel, float d){ if (uBeta.w <= 0.0) return vec3(1.0); float D = (1.0 + uBeta.w * dot(rel, uBeta.xyz) / d) / sqrt(1.0 - uBeta.w * uBeta.w), l = log2(D); return exp2(vec3(-0.75, 0.05, 1.05) * l) * mix(1.0, D, 0.7); }
float pulse(float d){ float q = (d - uPulse.x) / (2.0 + uPulse.x * 0.16); return 1.0 + uPulse.y * exp(-q * q); }`;
// ---- far suns: one pixel's worth of light each, laid softly over nine
const POINT_VERT = /* glsl */`
#ifdef FAR
attribute vec4 aPos; attribute uvec2 aKey; uniform highp sampler2D tTile;
#else
attribute uint aSun;
#endif
varying vec3 vC;
uniform vec3 uFarC, uDeepC; uniform mat3 uView; uniform vec2 uTan, uRes; uniform float uFarZ, uPower, uFarPow, uNear, uThin, uSpot, uPeak, uWide, uSharp, uDim; uniform vec2 uHand; varying float vS; varying vec3 vD;
${SPEED_GLSL} ${LATTICE_GLSL} ${LANE_GLSL} ${FAR_GLSL}
const vec3 WN[4] = vec3[4](vec3(0.894427, 0.0, -0.447214), vec3(0.0, 0.894427, -0.447214), vec3(-0.894427, 0.0, -0.447214), vec3(0.0, -0.894427, -0.447214));
void main(){
#ifdef FAR
  uint n = aKey.x; int tier = int(aKey.y >> 28), at = int(aKey.y & 0xfffu); int side = int(aKey.y >> 12) & 3; vec3 rel = aPos.xyz + texelFetch(tTile, ivec2(at & 63, at >> 6), 0).xyz; float rich = aPos.w;
#else
  uint n = aSun & 0xffffffu; int tier = int(aSun >> 28), side; ivec2 cell; vec3 rel = sunRel(int(n), side, cell); float rich = lane(side, cell);
#endif
  float d = length(rel); vec3 v = uView * lean(rel, d);
  gl_Position = vec4(v.xy / uTan, uFarZ * -v.z, -v.z); vS = uSpot; if (uWide > 0.5) { vec2 q = v.xy / v.z; vS *= 1.0 + dot(q, q); vD = normalize(v); } else { vec2 q = (v.xy / (uTan * -v.z) * 0.5 + 0.5) * uRes; vD = vec3(mix(q, floor(q) + 0.5, uSharp), 0.0); } gl_PointSize = vS; vC = vec3(0.0);
  float w = smoothstep(uNear * 0.8, uNear, d) * (1.0 - smoothstep(uHand.x, uHand.y, d));   // the sprites have the near ones, the wall's own light the far
#ifndef FAR
  float f = min(1.0, uThin * uThin / (d * d)), rk = exp2(-0.5 * float((aSun >> 24) & 15u)), keep = clamp((f - rk * 0.7071) / (rk * 0.2929), 0.0, 1.0);
  if (tier < 3) w *= keep / f;
#endif
  float lum = sunLum(n, tier), far = min(lum, 12.0); far *= far / (far + 0.7) * 1.36;      // the great ones carry; the small ones sink
  float b = mix(shine(lum, d), farShine(d, abs(dot(rel, WN[side])) / d) * uDim * far, smoothstep(${f1(FAR.from)}, ${f1(FAR.to)}, d)) * mix(1.0, rich, smoothstep(uNear * 0.8, uNear * 2.5, d)) * w * uPower * uFarPow * pulse(d);
  if (b * uPeak < 0.0004 || v.z > -0.001) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
  float g = float((mix32(n + 313u) >> 7) & 255u) / 255.0; g *= g; vec3 sc = sunCol(n, tier); vC = mix(sc, mix(mix(mix(uFarC, uDeepC, smoothstep(110.0, 480.0, d)), uWhite, g * g * 0.7), sc, 0.18 + 0.5 * g * g), smoothstep(6.0, 90.0, d)) * b * uPeak * mix(vec3(1.0), shiftC(rel, d), 0.4);
}`;
const POINT_FRAG = /* glsl */`precision highp float; varying vec3 vC; varying float vS; varying vec3 vD; uniform float uWide; uniform vec2 uTan, uRes;
void main(){ float k; if (uWide > 0.5) { float q = length(normalize(vec3((gl_FragCoord.xy / uRes * 2.0 - 1.0) * uTan, -1.0)) - vD) / 0.0020; k = exp(-q * q * 1.3889); } else { vec2 q = max(vec2(0.0), 1.0 - abs(gl_FragCoord.xy - vD.xy)); k = q.x * q.y; }      // a point: shared by the pixels it lies between, no wider
  gl_FragColor = vec4(vC * (k * ${f1(SPOT)}), 0.0); }`;

// ---- near suns: a core, a soft light about it, drawn long when the eye is moving
export const SPRITE_VERT = /* glsl */`
attribute uint aSun; attribute vec3 aPos; attribute float aFlag, aTier; varying vec3 vC; varying vec4 vL; varying vec3 vK;
uniform mat3 uView; uniform vec2 uTan, uRes; uniform float uFarZ, uPower, uNear, uSize, uPix; uniform vec3 uStreak, uFarC, uOff; uniform int uSkip;
${SPEED_GLSL} ${LATTICE_GLSL}
#ifdef PARS_V
PARS_V
#endif
void main(){
  uint n = aSun; int tier = int(aTier + 0.5); vec3 rel = aPos + uOff; float d = length(rel);
  float lum = sunLum(n, tier), b = shine(lum, d) * (1.0 - smoothstep(uNear * 0.8, uNear, d)) * uPower * pulse(d);
  vec3 col = mix(sunCol(n, tier), uFarC, 0.9 * smoothstep(5.0, 60.0, d)) * mix(vec3(1.0), shiftC(rel, d), 0.4); float ring = 0.0;
#ifdef BODY_V
  BODY_V
#endif
  vec3 was = rel + uStreak, a = uView * lean(rel, d), e = uView * lean(was, length(was)); gl_Position = vec4(2.0, 2.0, 0.0, 1.0); vC = vec3(0.0); vL = vec4(0.0); vK = vec3(0.0);
  if (b < 0.0006 || d < 0.004 || (uSkip != 0 && int(n) == uSkip)) return;
  const float NZ = -0.02; if (a.z > NZ && e.z > NZ) return;
  if (a.z > NZ) a = mix(e, a, (NZ - e.z) / (a.z - e.z)); else if (e.z > NZ) e = mix(a, e, (NZ - a.z) / (e.z - a.z));
  vec2 pr = uRes * 0.5 / uPix, pa = a.xy / -a.z / uTan * pr, pe = e.xy / -e.z / uTan * pr,      /* in the pixels of the coarse picture, however fine this one is */ dir = pe - pa; float len = length(dir); if (len > 900.0) { dir *= 900.0 / len; pe = pa + dir; len = 900.0; }
  dir = len > 0.01 ? dir / len : vec2(1.0, 0.0); vec2 nrm = vec2(-dir.y, dir.x);
  float R = (2.0 + 8.0 * pow(b, 0.6)) * uSize; if (ring > 0.0) R = max(R, ring + 2.0); vec2 c = position.xy; vec2 at = (c.x < 0.0 ? pa : pe) + dir * c.x * R + nrm * c.y * R;
  gl_Position = vec4(at / pr, uFarZ, 1.0); vL = vec4(c.x < 0.0 ? -R : len + R, c.y * R, len, R);
  vC = col * b; vK = vec3(b, lum, ring);
}`;
export const SPRITE_FRAG = /* glsl */`precision highp float; varying vec3 vC; varying vec4 vL; varying vec3 vK; uniform float uTime;
#ifdef PARS_F
PARS_F
#endif
void main(){
  float x = clamp(vL.x, 0.0, vL.z), q = vL.x - x, r2 = q * q + vL.y * vL.y, R = vL.w, t = vL.z > 1.0 ? x / vL.z : 0.0, h2 = vL.x * vL.x + vL.y * vL.y, r = sqrt(h2);
  float edge = max(0.0, 1.0 - r / R), halo = edge * edge * (0.050 / (1.0 + h2 * 0.40) + 0.010 / (1.0 + h2 * 0.07)), core = exp(-r2 * 1.25) * 0.42;
  vec3 line = mix(vC, vec3(vK.x), 0.30 * exp(-r2 * 1.5) * smoothstep(1.0, 6.0, vK.x)) * core;                     // the brightest are white at the heart
  if (vL.z > 1.0) line *= mix(vec3(0.92, 1.0, 1.16), vec3(1.25, 0.82, 0.62), t) * ((1.0 - t) * (1.0 - t) * 1.6 / (1.0 + vL.z * 0.16));      // light pulled long: blue at the head, red behind
  vec3 c = line + (vC * 0.75 + vK.x * 0.08) * halo;
#ifdef BODY_F
  BODY_F
#endif
  gl_FragColor = vec4(c, 0.0);
}`;

// ---- the walls as a whole: the light of all the suns too far to be drawn one by one, however many
export const GLOW_FRAG = /* glsl */`precision highp float; varying vec2 vUv;
uniform highp sampler2D tLaneW; uniform mat3 uView; uniform vec2 uTan; uniform vec3 uEye; uniform float uPower, uFarPow, uPxA, uWallPow, uDim; uniform vec2 uHand; uniform vec4 uBeta, uWall[4]; uniform vec3 uStarC;      // of each wall: how far off its plane the eye is, how far from its two edges, and where along it
const float A = 0.894427, B = 0.447214;
${FAR_GLSL}
vec2 turn(vec2 q, int s){ return s == 0 ? q : s == 1 ? vec2(q.y, -q.x) : s == 2 ? -q : vec2(-q.y, q.x); }
float cum(float x){ float a = 1.0 - exp(-0.63662 * x * x); return 0.5 + 0.5 * sign(x) * sqrt(a); }      // of a bell, up to x
vec2 clipHalf(vec2 t, float a, float b){ if (abs(b) < 1e-7) return a >= 0.0 ? t : vec2(1.0, 0.0); float k = -a / b; return b > 0.0 ? vec2(max(t.x, k), t.y) : vec2(t.x, min(t.y, k)); }   // where a + b t >= 0
float lanes(int row, float at, float wide){ if (at > 4090.0) return 0.5; float l = clamp(log2(max(1.0, wide)), 0.0, ${f1(LANES - 1)}), f = floor(l), x = (max(at, 0.0) + 0.5) / 4096.0, y = float(row) + 0.5; const float H = ${f1(8 * LANES)};
  return mix(mix(texture2D(tLaneW, vec2(x, (f * 8.0 + y) / H)).r, texture2D(tLaneW, vec2(x, (min(f + 1.0, ${f1(LANES - 1)}) * 8.0 + y) / H)).r, l - f), 0.5, smoothstep(3300.0, 4090.0, at)); }
uint mixu(uint h){ h = (h ^ (h >> 16)) * 0x85ebca6bu; h = (h ^ (h >> 13)) * 0xc2b2ae35u; return h ^ (h >> 16); }
float speck(vec2 p, vec2 e, float K){ vec2 q = floor(p * exp2(-e)); uint h = mixu(uint(int(q.x)) * 0x9e3779b1u ^ mixu(uint(int(q.y)) + uint(int(e.x * 64.0 + e.y) + 4096) * 1931u)); return pow(float(h & 65535u) / 65535.0, K) * (K + 1.0); }
// wall s along the ray
float wall(int s, float oz, vec3 rd){
  vec3 d = vec3(turn(rd.xy, s), rd.z); vec4 o = uWall[s]; float h0 = o.x, c = d.x * A - d.z * B, STEP = pow(230000.0 / uHand.x, 0.11111);
  vec2 tt = clipHalf(vec2(uHand.x, 230000.0), oz, d.z); tt = clipHalf(tt, o.y, d.z * 0.5 - d.y); tt = clipHalf(tt, o.z, d.z * 0.5 + d.y); if (tt.y <= tt.x) return 0.0;
  float t0 = uHand.x, S = 0.0, T = 0.0;
  for (int i = 0; i < 9; i++) {                                // further and further off, in longer and longer steps
    float t1 = t0 * STEP, a = max(t0, tt.x), b = min(t1, tt.y); t0 = t1; if (b <= a) continue;
    float w = 1.5 + 0.5 * a * uPxA, x0 = (h0 + c * a) / w, x1 = (h0 + c * b) / w; if (min(abs(x0), abs(x1)) > 4.0 && x0 * x1 > 0.0) continue;
    float I = abs(x1 - x0) < 0.4 ? (b - a) * exp(-0.125 * (x0 + x1) * (x0 + x1)) * 0.39894 / w : abs((cum(x1) - cum(x0)) / c), t = abs(c) < 1e-6 ? b : clamp(-h0 / c, a, b), z = max(6.0, oz + d.z * t);
    I *= farShine(t, abs(c)) * t * t * smoothstep(uHand.x, uHand.y, t) / (4.47214 * log(z)); S += I; T += I * t;
  }
  if (S <= 0.0) return 0.0; float t = T / S, z = oz + d.z * t, fp = t * uPxA, far = fp / max(abs(c), fp / t + 1e-4);
  float la = lanes(s * 2, o.z + (d.z * 0.5 + d.y) * t, fp + far * abs(d.z * 0.5 + d.y)) + lanes(s * 2 + 1, o.y + (d.z * 0.5 - d.y) * t, fp + far * abs(d.z * 0.5 - d.y));      // the rich diagonals and the poor ones go on for ever: rays from the corners
  // few suns to a pixel: some hold more, some less. The grain lies on the wall and grows with distance
  float N = fp * far / (4.47214 * log(max(z, 6.0))), K = 2.6 / sqrt(N + 0.2); vec2 l = log2(max(vec2(0.5), vec2(fp + far * abs(d.z), fp + far * abs(d.y)))), e = floor(l), k = l - e, at = vec2(uEye.x + d.z * t, o.w + d.y * t + 3.1e4 * float(s));
  S *= 0.92 * max(0.12, la) * uWallPow * uPower * uFarPow * uDim;
  return S * (0.35 + 0.65 * mix(mix(speck(at, e, K), speck(at, e + vec2(1.0, 0.0), K), k.x), mix(speck(at, e + vec2(0.0, 1.0), K), speck(at, e + 1.0, K), k.x), k.y));
}
void main(){
  vec3 rd = normalize(transpose(uView) * vec3((vUv * 2.0 - 1.0) * uTan, -1.0)), tint = vec3(1.0);
  if (uBeta.w > 0.0) { float x = dot(rd, uBeta.xyz), g = 1.0 / sqrt(1.0 - uBeta.w * uBeta.w); rd = normalize(rd + uBeta.xyz * (g * (x - uBeta.w) - x)); float D = (1.0 + uBeta.w * dot(rd, uBeta.xyz)) * g, l = log2(D); tint = exp2(vec3(-0.75, 0.05, 1.05) * l) * mix(1.0, D, 0.7); }
  float W = 0.0; for (int s = 0; s < 4; s++) W += wall(s, uEye.z, rd); W = 2.6 * (1.0 - exp(-W / 2.6));      // there is an end to how bright bright is
  gl_FragColor = vec4((uStarC * W + vec3(0.62, 0.66, 0.60) * W * W / (2.5 + W)) * tint, 0.0);
}`;
const FULL_VERT = 'varying vec2 vUv; uniform float uFarZ; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, uFarZ, 1.0); }';
const inject = (src, ex) => src.replace(/^(PARS_V|BODY_V|PARS_F|BODY_F)$/gm, (_, k) => ex[k] || '').replace(/^ {2}(BODY_V|BODY_F)$/gm, (_, k) => ex[k] || '');

export class Stars {
  constructor(renderer) {
    this.renderer = renderer; const t0 = performance.now();
    this._build(); this.far = new Far(this.lanes.image.data); this.buildMs = performance.now() - t0;
    const gl = renderer.getContext(), x = gl.getExtension('EXT_clip_control'); this.farZ = { value: x && gl.getParameter(x.CLIP_DEPTH_MODE_EXT) === x.ZERO_TO_ONE_EXT ? 0 : 1 };
    this.quad = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.gpuMs = performance.now() - t0 - this.buildMs;
  }

  // Suns are kept in squares of 256 laps by 256 places, the rare deep ones first and the rest
  // in an evenly scattered order, so the first part of a square is a fair sample of it.
  _build() {
    const N = COUNT, code = new Uint32Array(N), cid = new Uint16Array(N), K = 4 * 16 * 16, cnt = new Uint32Array(K * 2 + 1);
    for (let i = 0, k = 1; i < N; i++) {
      const p = PR[i]; while (p > (2 * k + 1) * (2 * k + 1)) k++;
      const m = p - (2 * k - 1) * (2 * k - 1) - 1, s = (m / (2 * k)) | 0, c = ((s * 16 + (k >> 8 & 15)) * 16 + ((m - s * 2 * k) >> 8 & 15)) * 2 + (D[p] >= 3 ? 0 : 1); cid[i] = c; cnt[c]++;
    }
    this._lanes(cid);
    const at = new Uint32Array(K * 2); for (let c = 0, o = 0; c < K * 2; c++) { at[c] = o; o += cnt[c]; }
    const start = at.slice(), cut = new Uint8Array(65536); for (let i = 0; i < 65536; i++) cut[i] = Math.min(15, Math.floor(-2 * Math.log2((i + 0.5) / 65536)));
    let step = Math.floor(N * 0.6180339887) | 1; const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; }; while (gcd(step, N) !== 1) step += 2;
    for (let i = 0, j = 0; i < N; i++, j = j + step >= N ? j + step - N : j + step) {
      const c = cid[j], p = PR[j], o = at[c]++, r = c & 1 ? cut[((o - start[c] + 0.5) / cnt[c] * 65535) | 0] : 0; code[o] = p | r << 24 | Math.min(15, D[p]) << 28;
    }
    this.code = code; this.chunks = [];
    for (let c = 0; c < K; c++) {
      const keep = cnt[c * 2], n = keep + cnt[c * 2 + 1]; if (!n) continue;
      const s = c >> 8, ka = Math.max(1, (c >> 4 & 15) * 256), kb = (c >> 4 & 15) * 256 + 256, ua = (c & 15) * 256, ub = ua + 256, P = [];
      for (const k of [ka, kb]) for (const u of [ua, ub]) { const m = Math.min(u, 2 * k) - k; P.push(s === 0 ? [k, m] : s === 1 ? [-m, k] : s === 2 ? [-k, -m] : [m, -k]); P[P.length - 1].push(2 * k); }
      const lo = [0, 1, 2].map((i) => Math.min(...P.map((q) => q[i]))), hi = [0, 1, 2].map((i) => Math.max(...P.map((q) => q[i]))), m = lo.map((v, i) => (v + hi[i]) / 2);
      this.chunks.push({ start: start[c * 2], keep, n, x: m[0], y: m[1], z: m[2], r: Math.hypot(...lo.map((v, i) => hi[i] - v)) / 2 + (ka < 300 ? 60 : 9) });
    }
    this.geo = new THREE.BufferGeometry().setAttribute('aSun', new THREE.BufferAttribute(code, 1)); this.geo.setDrawRange(0, N);
  }

  _lanes() {
    const W = 4096, c = new Float32Array(W * 8), e = new Float32Array(W * 8), rich = new Float32Array(W * 8); let w = 0, n = 0;
    for (let i = 1, k = 1; i < COUNT; i++) { const p = PR[i]; while (p > (2 * k + 1) * (2 * k + 1)) k++; const m0 = p - (2 * k - 1) * (2 * k - 1) - 1, s = (m0 / (2 * k)) | 0, m = m0 + 1 - s * 2 * k; c[s * 2 * W + m]++; c[(s * 2 + 1) * W + 2 * k - m]++; }
    for (let k = 1; k < 2048; k++) { const r = 1 / Math.log(4 * k * k + 2); for (let s = 0; s < 8; s++) { const o = s * W; e[o] += r; e[o + 2 * k] -= r; } }     // what an average diagonal would hold
    for (let s = 0; s < 8; s++) { let a = 0; for (let m = 0; m < W; m++) { a += e[s * W + m]; const o = s * W + m, q = (c[o] + 3) / (a + 3) * 0.5; rich[o] = q; const g = 0.05 + Math.min(5, Math.pow(q, 2.6)); w += c[o] * g; n += c[o]; c[o] = g; } }
    for (let i = 0; i < c.length; i++) c[i] *= 0.5 * n / w;                  // a sun has two diagonals; the mean stays 1
    const t = this.lanes = new THREE.DataTexture(c, W, 8, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true;
    // how much light a place on each diagonal gives, against the mean, smeared over 1, 2, 4 ... diagonals
    const q = new Float32Array(W * 8 * LANES), sum = new Float64Array(W + 1); for (let s = 0; s < 8; s++) {
      for (let m = 0; m < W; m++) { const i = s * W + m; sum[m + 1] = sum[m] + (m < 3400 ? Math.min(8, rich[i] * c[i] * 4) * 0.5 : 0.5); } let a = 0; for (let m = 0; m < 3400; m++) a += (sum[m + 1] - sum[m]) / 1700; for (let m = 0; m < 3400; m++) sum[m + 1] /= a;
      for (let m = 3400, k = sum[3400]; m < W; m++) sum[m + 1] = k += 0.5; for (let l = 0; l < LANES; l++) for (let m = 0, r = (1 << l) / 2; m < W; m++) { const at = (x) => { x = Math.min(W, Math.max(0, x)); const f = Math.floor(x), g = x - f; return sum[f] + (f < W ? (sum[f + 1] - sum[f]) * g : 0); }, a0 = Math.max(0, m + 0.5 - r), a1 = Math.min(W, m + 0.5 + r); q[(l * 8 + s) * W + m] = (at(a1) - at(a0)) / (a1 - a0); }
    }
    const h = new Uint16Array(q.length); for (let i = 0; i < q.length; i++) h[i] = THREE.DataUtils.toHalfFloat(q[i]); const u = this.lanesW = new THREE.DataTexture(h, W, 8 * LANES, THREE.RedFormat, THREE.HalfFloatType); u.minFilter = u.magFilter = THREE.LinearFilter; u.needsUpdate = true;
  }

  // suns within a radius of a place, whatever the wall. No garbage
  gather(pos, radius, L, sure = false) {
    const [px, py, pz] = pos, x1 = Math.min(2047, Math.ceil(px + radius)), y0 = Math.max(-2047, Math.floor(py - radius)), y1 = Math.min(2047, Math.ceil(py + radius)), R2 = radius * radius, ka = Math.max(1, Math.floor((pz - radius) / 2)), kb = Math.min(2047, Math.ceil((pz + radius) / 2)), max = L.max; let c = 0; L.wants = false;
    for (let x = Math.max(-2047, Math.floor(px - radius)); x <= x1; x++) {
      const ax = x < 0 ? -x : x, dx = x - px; if (ax > kb) continue;
      for (let y = Math.max(y0, -kb), e = Math.min(y1, kb); y <= e; y++) {
        if (ax < ka && y > -ka && y < ka) { y = ka - 1; continue; }        // between the walls there is nothing
        const k = Math.max(ax, y < 0 ? -y : y), dy = y - py, dz = 2 * k - pz; if (dx * dx + dy * dy + dz * dz > R2) continue;
        const n = numberAt(x, y), t = n < LIM ? D[n] : 0; if (t && c < max) { L.n[c] = n; L.t[c++] = t; }
      }
    }
    if (pz + radius > TOP - 4) for (let bx = Math.floor((px - radius) / TILE), bb = Math.floor((px + radius) / TILE); bx <= bb; bx++) for (let by = Math.floor((py - radius) / TILE), be = Math.floor((py + radius) / TILE); by <= be; by++) {
      if (!past(bx, by)) continue; const hx = bx * TILE + 32, hy = by * TILE + 32; if (Math.abs(2 * Math.max(Math.abs(hx), Math.abs(hy)) - pz) > radius + 66) continue; const T = sure ? tile(bx, by) : tileHere?.(bx, by); if (!T) { L.wants = true; continue; }
      for (let i = 0; i < T.n.length && c < max; i++) { const n = T.n[i], k = lapOf(n), dz = 2 * k - pz; if (dz * dz > R2) continue; sunAt(n, L.at, c * 3); const dx = L.at[c * 3] - px, dy = L.at[c * 3 + 1] - py; if (dx * dx + dy * dy + dz * dz > R2) continue; L.n[c] = n; L.t[c++] = T.t[i]; }
    }
    for (let i = 0; i < c && L.n[i] < LIM; i++) sunAt(L.n[i], L.at, i * 3); L.c = c; L.v = this.far?.version; return c;
  }
  stale(L) { return L.wants && L.v !== this.far.version; }
  field(o) { return new Field(this, o); }
}

export class SunList { constructor(max) { this.max = max; this.n = new Float64Array(max); this.t = new Uint8Array(max); this.at = new Float64Array(max * 3); this.c = 0; this.wants = false; this.v = 0; } }
export const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation };
export function sprites(stars, max, { shared = {}, extra = {}, defines = {} } = {}) {         // a set of near suns
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = (k, A, n) => { const a = new THREE.InstancedBufferAttribute(new A(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, sun = at('aSun', Uint32Array, 1), place = at('aPos', Float32Array, 3), flag = at('aFlag', Float32Array, 1), deep = at('aTier', Float32Array, 1), all = [sun, place, flag, deep]; g.instanceCount = 0;
  const own = { ...shared, uOff: { value: new THREE.Vector3() } }, list = new SunList(max), from = [0, 0, 0];      // places are kept from a point near by, so that they stay exact
  const def = { ...defines }; if (extra.PARS_V) def.PARS_V = 1; if (extra.BODY_V) def.BODY_V = 1; if (extra.PARS_F) def.PARS_F = 1; if (extra.BODY_F) def.BODY_F = 1;
  const m = new THREE.ShaderMaterial({ name: 'suns', ...ADD, defines: def, side: THREE.DoubleSide, vertexShader: inject(SPRITE_VERT, extra), fragmentShader: inject(SPRITE_FRAG, extra), uniforms: own });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.layers.set(LAYER.FX); mesh.renderOrder = -30;
  const S = { mesh, flag, geo: g, list, count: 0, at: [1e9, 0, 0],
    aim() { const e = shared.eye; own.uOff.value.set(from[0] - e[0], from[1] - e[1], from[2] - e[2]); },
    // the list as it is now, to the GPU: places from `near`
    send(near, c = list.c) { from[0] = Math.round(near[0]); from[1] = Math.round(near[1]); from[2] = Math.round(near[2]); const s = sun.array, p = place.array, d = deep.array, a = list.at; for (let i = 0; i < c; i++) { s[i] = seedOf(list.n[i]); d[i] = list.t[i]; p[i * 3] = a[i * 3] - from[0]; p[i * 3 + 1] = a[i * 3 + 1] - from[1]; p[i * 3 + 2] = a[i * 3 + 2] - from[2]; } S.count = g.instanceCount = c; for (const b of all) { b.clearUpdateRanges(); b.addUpdateRange(0, c * b.itemSize); b.needsUpdate = true; } },
    // keep the list true to where the eye is; only looks again after some movement, or when more has been found
    follow(pos, radius, slack = 3) { const a = S.at; if ((a[0] - pos[0]) ** 2 + (a[1] - pos[1]) ** 2 + (a[2] - pos[2]) ** 2 < slack * slack && S.r === radius && !stars.stale(list)) return false; a[0] = pos[0]; a[1] = pos[1]; a[2] = pos[2]; S.r = radius; stars.gather(pos, radius + slack, list); S.send(pos); return true; } };
  mesh.onBeforeRender = S.aim; return S;
}
const _m3 = new THREE.Matrix3(), _r3 = new THREE.Matrix3();

export class Field {
  constructor(stars, { near = 90, hand = [1500, 2400], maxNear = 3072, sprite = {} } = {}) {
    this.stars = stars; this.pos = [0, 0, 100]; this.frame = new THREE.Matrix3(); this.power = 1; this.streak = [0, 0, 0]; this.nearR = near; this.hand = hand; this.thin = 1300; this.reach = 110; this.drawn = 0; this.quality = 1;
    const V3 = (x, y, z) => ({ value: new THREE.Vector3(x, y, z) });
    const u = this.u = { ...LATTICE_UNIFORMS(), uTime: U.uTime, uFarZ: stars.farZ, uView: { value: new THREE.Matrix3() }, uTan: { value: new THREE.Vector2(1, 1) }, uRes: { value: new THREE.Vector2(640, 400) }, uPower: { value: 1 }, uNear: { value: near }, uThin: { value: 420 }, uPxA: { value: 0.003 }, uSpot: { value: 2 }, uSharp: { value: 0 }, uPix: { value: 1 }, uPeak: { value: 1 }, uWide: { value: 0 }, uBeta: { value: new THREE.Vector4(0, 0, 1, 0) }, uPulse: { value: new THREE.Vector2(0, 0) }, uHand: { value: new THREE.Vector2(...hand) }, uSize: { value: 0.5 }, uStreak: V3(0, 0, 0),
      uEye: V3(0, 0, 0), uFarPow: { value: 1 }, uDim: { value: 1 }, uSkip: { value: 0 }, uWall: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uFarC: V3(0.50, 0.50, 0.58), uDeepC: V3(0.42, 0.40, 1.02), uWallPow: { value: W_REF * SPOT }, tLane: { value: stars.lanes }, tLaneW: { value: stars.lanesW }, uStarC: V3(0.37, 0.33, 0.90) };
    this.glow = new THREE.Mesh(stars.quad, new THREE.ShaderMaterial({ name: 'walls', ...ADD, uniforms: u, vertexShader: FULL_VERT, fragmentShader: GLOW_FRAG }));
    this.points = new THREE.Points(stars.geo, new THREE.ShaderMaterial({ name: 'stars', ...ADD, uniforms: u, vertexShader: POINT_VERT, fragmentShader: POINT_FRAG }));
    const n = stars.chunks.length; Object.assign(this.points, { isBatchedMesh: true, _multiDrawStarts: new Int32Array(n), _multiDrawCounts: new Int32Array(n), _multiDrawCount: 0, _multiDrawInstances: null, _matricesTexture: null, _indirectTexture: null, _colorsTexture: null });   // many squares, one call
    this.near = sprites(stars, maxNear, { shared: u, ...sprite });
    this.past = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ name: 'far stars', ...ADD, defines: { FAR: 1 }, uniforms: { ...u, tTile: { value: null } }, vertexShader: POINT_VERT, fragmentShader: POINT_FRAG })); this.past.visible = false; Object.assign(this.past, { isBatchedMesh: true, _multiDrawStarts: new Int32Array(FAR_SLOTS), _multiDrawCounts: new Int32Array(FAR_SLOTS), _multiDrawCount: 0, _multiDrawInstances: null, _matricesTexture: null, _indirectTexture: null, _colorsTexture: null });
    this.root = new THREE.Group(); [this.glow, this.points, this.near.mesh, this.past].forEach((o, i) => { o.frustumCulled = false; o.layers.set(LAYER.FX); o.renderOrder = -40 + i; o.matrixAutoUpdate = false; this.root.add(o); });
    this.glow.onBeforeRender = (r, s, cam) => this.aim(cam);
  }
  // the view from a scene's camera; done just before drawing
  aim(cam) {
    const e = cam.matrixWorld.elements, th = Math.tan(cam.fov * Math.PI / 360) / cam.zoom; _r3.set(e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]);
    this.look(_m3.copy(_r3).multiply(this.frame).multiply(L2S), th * cam.aspect, th, A.uRes.value.x, A.uRes.value.y);
  }
  // m: lattice axes -> eye axes (x right, y up, -z ahead)
  look(m, tx, ty, w, h) {
    const u = this.u, p = this.pos; u.uView.value.copy(m); u.uTan.value.set(tx, ty); u.uRes.value.set(w, h); const px = u.uPxA.value = 2 * ty / h; u.uSharp.value = clamp((h - 480) / 160, 0, 1); if (!u.uWide.value) u.uPeak.value = Math.min(4, W_REF / (px * px)); u.uPower.value = this.power; u.uNear.value = this.nearR;
    // Where single suns give way to the light of the wall. From further off they stand closer together in the picture, so
    // they are shown further; past the list, only as far as they have been found
    const off = Math.abs(Math.max(Math.abs(p[0]), Math.abs(p[1])) - Math.max(0, p[2]) / 2) * 0.894, k = u.uWide.value ? 1 : clamp(Math.cbrt(off / 100), 1, 1.5), far = this.stars.far, want = this.hand[1] * k, most = Math.min(want, Math.max(TOP - p[2], 2400 * clamp(Math.cbrt(off / 100), 0.6, 1))), got = Math.max(110, Math.min(most, far.follow(p, most)));
    const now = performance.now(), dt = Math.min(0.1, (now - (this.when || now)) / 1000); this.when = now; this.reach = u.uWide.value || got < this.reach ? got : this.reach + (got - this.reach) * (1 - Math.exp(-dt * 3)); this.sift = this.thin * this.quality * k; u.uHand.value.set(Math.min(this.hand[0] * k, this.reach * 0.62), this.reach); u.uThin.value = this.sift; u.uDim.value = Math.pow(Math.max(1, off / 70), -0.25);      // and the further off, the less of each
    u.uStreak.value.set(this.streak[0], this.streak[1], this.streak[2]); u.uEye.value.set(p[0], p[1], p[2]); setCam(u, p);
    const z = p[2], W = 1048576, wrap = (v) => v - Math.floor(v / W) * W; for (let s = 0; s < 4; s++) { const x = s === 0 ? p[0] : s === 1 ? p[1] : s === 2 ? -p[0] : -p[1], y = s === 0 ? p[1] : s === 1 ? -p[0] : s === 2 ? -p[1] : p[0]; u.uWall.value[s].set((x - z / 2 - (0.375 - 0.25 * s)) * 0.894427, z / 2 - y, z / 2 + y, wrap(y)); } u.uEye.value.x = wrap(z);
    const P = this.past; P.visible = far.live.size > 0; if (P.visible) { if (P.geometry !== far.geo) { P.geometry = far.geo; P.material.uniforms.tTile.value = far.tex; } P._multiDrawCount = far.aim(p, m.elements, tx, ty, this.reach, P._multiDrawStarts, P._multiDrawCounts); }
    this._cull(m.elements, tx, ty);
  }
  _cull(e, tx, ty) {
    const p = this.pos, P = this.points, S = P._multiDrawStarts, C = P._multiDrawCounts, sx = Math.sqrt(1 + tx * tx), sy = Math.sqrt(1 + ty * ty), far = this.reach, thin = this.sift; let n = 0, total = 0;
    for (const c of this.stars.chunks) {
      const x = c.x - p[0], y = c.y - p[1], z = c.z - p[2], d = Math.max(0, Math.sqrt(x * x + y * y + z * z) - c.r); if (d > far) continue;
      const vz = -(e[2] * x + e[5] * y + e[8] * z); if (vz < -c.r) continue; const vx = Math.abs(e[0] * x + e[3] * y + e[6] * z), vy = Math.abs(e[1] * x + e[4] * y + e[7] * z); if (vx - vz * tx > c.r * sx || vy - vz * ty > c.r * sy) continue;
      const f = d < thin ? 1 : Math.min(1, 1.45 * thin * thin / (d * d)), k = Math.min(c.n, c.keep + Math.ceil((c.n - c.keep) * f)); S[n] = c.start; C[n++] = k; total += k;
    }
    P._multiDrawCount = n; this.drawn = total;
  }
  update() { this.near.follow(this.pos, this.nearR); }
  dispose() { this.glow.material.dispose(); this.points.material.dispose(); this.near.mesh.material.dispose(); this.near.geo.dispose(); this.past.material.dispose(); }
}
