// Where the suns really are, for the eye. The number line gives a sun its cell; here the
// walls get a little depth (every sun stands off its wall by an amount of its own) and the
// far tip leans and turns, only slightly. All drawing in src/space goes through this, on
// the CPU (sunAt) and in shaders (LATTICE_GLSL), and the two agree.
//
// Lattice axes: x, y across, z down from the tip. Scene axes of a system: +y points up out
// of the plane of the orbits, toward the tip; so the tip hangs over the north of every
// world, the walls close toward it overhead, and the open base lies under the south.
import * as THREE from '../three.js';
import { mix32, seedOf } from '../core/hash.js';
import { lapOf } from '../core/numbers.js';
import { TINT, toneOf } from '../essence/tones.js';
import { hex, mix, shift, luma } from '../core/color.js';

export const latticeToScene = (v) => [v[0], -v[2], v[1]];      // directions or offsets: system frame <- lattice
export const sceneToLattice = (v) => [v[0], v[2], -v[1]];
export const L2S = new THREE.Matrix3().set(1, 0, 0, 0, 0, -1, 0, 1, 0);

export const TWIST = 0.5, TWIST_H = 150, LEAN = [9, -5], LEAN_H = 110;
const SQ5 = Math.sqrt(5);

// which wall a cell belongs to, 0..3, in the order the spiral runs
export function wallOf(x, y) { const k = Math.max(Math.abs(x), Math.abs(y)); return x === k && y > -k ? 0 : y === k ? 1 : x === -k ? 2 : 3; }
export const OUT = [[2 / SQ5, 0, -1 / SQ5], [0, 2 / SQ5, -1 / SQ5], [-2 / SQ5, 0, -1 / SQ5], [0, -2 / SQ5, -1 / SQ5]];   // outward normals
export function depthOf(h) {                                   // how far a sun stands off its wall, from its hash
  const j = ((h & 1023) + ((h >>> 10) & 1023)) / 1023 - 1; return j * (1.4 + 5.5 * j * j);
}
export function warp(q) {                                      // the tip, slightly wrong
  const a = TWIST * Math.exp(-q[2] / TWIST_H), l = Math.exp(-q[2] / LEAN_H), c = Math.cos(a), s = Math.sin(a), x = q[0], y = q[1];
  q[0] = x * c - y * s + LEAN[0] * l; q[1] = x * s + y * c + LEAN[1] * l; return q;
}
const _q = [0, 0, 0];
export function sunAt(p, out = [0, 0, 0], at = 0) {            // where sun p is drawn, lattice units. No garbage if given somewhere to write
  const r = Math.sqrt(p), k = lapOf(p), m = p - (2 * k - 1) * (2 * k - 1), d = depthOf(mix32(seedOf(p))); let s;
  if (m <= 2 * k) { s = 0; _q[0] = k; _q[1] = m - k; } else if (m <= 4 * k) { s = 1; _q[0] = 3 * k - m; _q[1] = k; } else if (m <= 6 * k) { s = 2; _q[0] = -k; _q[1] = 5 * k - m; } else { s = 3; _q[0] = m - 7 * k; _q[1] = -k; }
  const n = OUT[s]; _q[0] += n[0] * d; _q[1] += n[1] * d; _q[2] = r + n[2] * d; warp(_q); out[at] = _q[0]; out[at + 1] = _q[1]; out[at + 2] = _q[2]; return out;
}

// ---- light. How much a sun gives (mean about 1) and in what colour.
export const TIER_GAIN = [0, 0.78, 2.1, 6, 14, 26, 40, 60, 80, 100, 120, 140];
export const TIER_WHITE = [0, .62, .58, .5, .42, .34, .26, .2, .15, .1, .05, 0];
const WHITE = hex('#FFF6EE');
// at a pixel or two a colour needs more of itself to be seen at all; equal light for each nature
export const STAR_TONE = TINT.map((c) => { const s = shift(c, { c: 1.45 }), k = 0.52 / luma(s); return s.map((v) => v * k); });
export const STAR_WHITE = WHITE.map((v) => v * 0.52 / luma(WHITE));
export const starColor = (p, tier) => mix(STAR_TONE[p > 2 ? toneOf(p) : 0], STAR_WHITE, TIER_WHITE[Math.min(11, tier)] * 0.62);
// what a pixel 0.003 rad wide would hold of a sun at distance d: true far away, eased near by
export const LIGHT = 60000, KNEE = 0.4, EASE = 0.68;
export function sunLum(p, tier) { const g = mix32(seedOf(p) ^ 0x5bd1e995), u = ((g & 1023) + ((g >>> 10) & 1023) + ((g >>> 20) & 1023)) / 1023 - 1.5; return TIER_GAIN[Math.min(11, tier)] * Math.exp(2.3 * u - 0.66); }
export function brightness(lum, d) { const v = LIGHT * lum / (d * d + 0.35); return v / (1 + Math.pow(v / KNEE, EASE)) * Math.pow(lum, 0.55); }

export const LATTICE_UNIFORMS = () => ({ eye: [0, 0, 100], uCamI: { value: new THREE.Vector3() }, uCamF: { value: new THREE.Vector3() }, uTone: { value: STAR_TONE.map((c) => new THREE.Vector3(...c)) }, uWhite: { value: new THREE.Vector3(...STAR_WHITE) } });
export function setCam(u, pos) { u.eye[0] = pos[0]; u.eye[1] = pos[1]; u.eye[2] = pos[2]; for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]]) { const f = Math.floor(pos[i]); u.uCamI.value[k] = f; u.uCamF.value[k] = pos[i] - f; } }

// a sun of the list is one uint: number (24 bits) | how soon it may be left out (4) | tier (4). Elsewhere it is known by
// its seed (core/hash.js seedOf: the number itself while that is small), which gives its light and its colour
export const LATTICE_GLSL = /* glsl */`
uniform vec3 uCamI, uCamF, uTone[8], uWhite;
uint mix32(uint h){ h = (h ^ (h >> 16)) * 0x85ebca6bu; h = (h ^ (h >> 13)) * 0xc2b2ae35u; return h ^ (h >> 16); }
const float TIERG[12] = float[12](${TIER_GAIN.map((v) => v.toFixed(2)).join(', ')});
const float TIERW[12] = float[12](${TIER_WHITE.map((v) => (v * 0.62).toFixed(3)).join(', ')});
// from the eye to the sun, lattice axes; exact close by
vec3 sunRel(int n, out int side, out ivec2 cell){
  float r = sqrt(float(n)); int k = int(ceil((r - 1.0) * 0.5)); int s = (2 * k - 1) * (2 * k - 1);
  if (n <= s) { k--; s = (2 * k - 1) * (2 * k - 1); } else if (n > (2 * k + 1) * (2 * k + 1)) { k++; s = (2 * k - 1) * (2 * k - 1); }
  int m = n - s; ivec2 q; vec3 o; const float A = 0.894427, B = -0.447214;
  if (m <= 2 * k) { q = ivec2(k, m - k); o = vec3(A, 0.0, B); side = 0; }
  else if (m <= 4 * k) { q = ivec2(3 * k - m, k); o = vec3(0.0, A, B); side = 1; }
  else if (m <= 6 * k) { q = ivec2(-k, 5 * k - m); o = vec3(-A, 0.0, B); side = 2; }
  else { q = ivec2(m - 7 * k, -k); o = vec3(0.0, -A, B); side = 3; }
  cell = q; int ci = int(uCamI.z); float z = ci > 0 ? float(n - ci * ci) / (r + uCamI.z) : r - uCamI.z;
  uint h = mix32(uint(n)); float j = float((h & 1023u) + ((h >> 10) & 1023u)) / 1023.0 - 1.0; o *= j * (1.4 + 5.5 * j * j);
  vec2 xy = vec2(q) + o.xy; float zz = r + o.z, a = ${TWIST.toFixed(3)} * exp(-zz / ${TWIST_H.toFixed(1)}), l = exp(-zz / ${LEAN_H.toFixed(1)}), sa = sin(a), ca = -2.0 * sin(a * 0.5) * sin(a * 0.5);
  return vec3(vec2(q) - uCamI.xy, z) - uCamF + o + vec3(xy.x * ca - xy.y * sa + ${LEAN[0].toFixed(1)} * l, xy.x * sa + xy.y * ca + ${LEAN[1].toFixed(1)} * l, 0.0);
}
float sunLum(uint n, int tier){ uint g = mix32(n ^ 0x5bd1e995u); float u = float((g & 1023u) + ((g >> 10) & 1023u) + ((g >> 20) & 1023u)) / 1023.0 - 1.5; return TIERG[tier] * exp(2.3 * u - 0.66); }
vec3 sunCol(uint n, int tier){ float s = float((mix32(n + 77u) >> 9) & 255u) / 255.0; return mix(uTone[n == 2u ? 0 : int(n & 15u) >> 1], uWhite, clamp(TIERW[tier] + 0.55 * s * s, 0.0, 0.85)); }
float shine(float lum, float d){ float v = ${LIGHT.toFixed(1)} * lum / (d * d + 0.35); return v / (1.0 + pow(v * ${(1 / KNEE).toFixed(4)}, ${EASE})) * pow(lum, 0.55); }`;
