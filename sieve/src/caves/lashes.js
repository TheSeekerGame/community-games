// Small life on the walls, in families: tubes in the stone out of which soft lashes come and shine. Light shuts them, a few meters round whoever carries a lamp, and so does somebody close by; behind one's back they open again. In the dark they are all open.
//   lashesOf(world) -> { n, long, wide, curl, .. }     every world has its own       lashesMesh(F32 of 8: x y z size | nx ny nz own number, from the middle at, in the world's axes, world, hues, IN) -> one mesh, one draw call; the card moves them
import * as THREE from '../three.js';
import { lit } from '../gfx/materials.js';
import { Mesher } from '../gfx/kit.js';
import { Rng, hash2 } from '../core/hash.js';
import { mix, shift } from '../core/color.js';
import { TAU } from '../core/math.js';
import { IN, LAMP, WAKE } from './look.js';

export function lashesOf(world) { const r = new Rng(hash2(world.seed, 0x1a5e), 'lashes'), k = r.pick([[5, 0.55, 0.3, 1.5], [7, 1, 0.13, 2.1], [9, 1.25, 0.06, 1.2], [6, 0.8, 0.2, 2.7]]); return { n: k[0] + r.int(0, 2), long: k[1] * r.range(0.85, 1.2), wide: k[2] * r.range(0.8, 1.25), curl: k[3] * r.range(0.85, 1.15), second: r.chance(0.5), stalk: r.range(0.25, 0.6) }; }
function body(G, hues) {
  const b = new Mesher(), c = G.second ? hues.glow2 : hues.glow, hot = mix(c, [1, 1, 1], 0.3), bark = shift(hues.wall2, { l: 0.06 }), h = G.stalk; b.paint(bark, { ao: 0.8, gloss: 0.3 }).lathe([[0.26, -0.15], [0.17, h * 0.6], [0.2, h], [0.1, h * 0.92]], { sides: 6, color: (u, v) => mix(bark, c, v > 0.6 ? 0.35 : 0) });
  for (let i = 0; i < G.n; i++) { const a = i / G.n * TAU, X = Math.sin(a), Z = Math.cos(a), rows = []; for (let k = 0; k <= 3; k++) { const v = k / 3, w = G.wide * (v < 1 ? Math.sin(0.5 + v * 2.2) : 0.12), d = 0.07; rows.push([[X * d + Z * w, h * 0.9 + v * G.long, Z * d - X * w], [X * d - Z * w, h * 0.9 + v * G.long, Z * d + X * w]]); } b.grid(rows, { color: (u, v) => mix(shift(c, { l: -0.12 }), hot, v), mat: (u, v) => ({ sway: 0.2 + 0.8 * v, glow: 0.12 + 0.75 * v * v, gloss: 0.3, ao: 1 }) }); }
  return b.build({ crease: 60 });
}
const VERT = (G) => `{ vec3 up_ = iN.xyz, e_ = normalize(cross(abs(up_.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), up_)), f_ = cross(up_, e_), at_ = (modelMatrix * vec4(iO.xyz, 1.0)).xyz; float far = length(at_ - uLamp.xyz) + (iN.w - 0.5) * 2.4, op = mix(1.0, smoothstep(4.2, 8.5, far), uLamp.w) * smoothstep(1.1, 2.6, far), h = ${G.stalk.toFixed(3)} * 0.9;
  if (mat.y > 0.1) { float s = (mat.y - 0.2) / 0.8, L = ${G.long.toFixed(3)} * mix(0.3, 1.0, op), k = 0.06 + op * (${G.curl.toFixed(3)} + 0.14 * sin(uTime * 0.8 + iN.w * 40.0 + s * 2.0)), a = k * s; vec2 o = normalize(position.xz + 1e-5); vec2 side_ = position.xz - o * dot(position.xz, o); transformed = vec3(side_ * mix(0.25, 1.0, op) + o * (0.05 + (1.0 - cos(a)) / k * L), h - 0.1 * (1.0 - op) + sin(a) / k * L).xzy; objectNormal = normalize(vec3(-o * sin(a), cos(a)).xzy); vMat.x *= 0.12 + 0.88 * op; vMat.y = 0.0; }
  float cy = cos(iN.w * 60.0), sy = sin(iN.w * 60.0); mat3 M_ = mat3(e_ * cy + f_ * sy, up_, f_ * cy - e_ * sy); transformed = iO.xyz + M_ * transformed * iO.w; objectNormal = M_ * objectNormal; }`;
export function lashesMesh(L, world, hues) {
  const n = L.length / 8, G = lashesOf(world), s = body(G, hues), g = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(L, 8, 1); for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.setIndex(s.index); g.setAttribute('iO', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iN', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, lit({ name: 'cave-lashes', doubleSide: true, wrap: 0.4, uniforms: { ...IN, uLamp: LAMP, uGlow: WAKE }, extra: { parsV: 'attribute vec4 iO, iN; uniform vec4 uLamp;', vert: VERT(G) } })); m.frustumCulled = false; return m;
}
