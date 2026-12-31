// What one does not know yet, as one sees it from afar: a soft ball without an edge. It is not a blurred picture
// of the truth. It is given the family of a world (or none) and a number to vary by, and nothing else: no radius, no
// colours, no rings, no sea. So nothing can be read out of it, however bright one turns the screen.
//
//   veilOf(world, step) -> { family, hash }     step: 0 unknown, 1 hinted (game/atlas.js). Unknown worlds are all the same: { null, 0 }
//   makeVeil(shared) -> mesh; dressVeil(mesh, veil); mesh.material.uniforms: uC, uRd (where, how large it is drawn), uShow, uSunD
//   VEIL_R  how large they are drawn, meters: one size for planets, one for moons
//   veilTint(veil) -> linear colour, also for the small discs in the book
import * as THREE from '../three.js';
import { hash2, seedOf } from '../core/hash.js';
import { hex } from '../core/color.js';
import { U, LAYER } from '../gfx/materials.js';

export const VEIL_R = { planet: 24000, moon: 7000 };
const TINT = { none: hex('#7E858E'), counted: hex('#B5A78C'), hollow: hex('#8D82C6'), harsh: hex('#C78463'), living: hex('#7DAE82') };
export const veilTint = (v) => TINT[v?.family] || TINT.none;
export const veilOf = (world, step) => { const f = step === 1 && TINT[world.family] ? world.family : null; return { family: f, hash: f ? hash2(seedOf(world.n), 977) >>> 0 : 0 }; };

const VERT = /* glsl */`uniform vec3 uC; uniform float uRd, uFarZ; varying vec2 vQ; varying vec3 vR, vU, vF;
void main(){ float D = length(uC), z = max(0.05, 1.0 - 1.4 * uRd / D); vF = uC / D; vR = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), vF)); vU = cross(vF, vR); vQ = position.xy * 1.5;
  gl_Position = projectionMatrix * viewMatrix * vec4((uC + (vR * vQ.x + vU * vQ.y) * uRd * D / sqrt(max(D * D - uRd * uRd, D * D * 0.02))) * z, 1.0); if (uFarZ > 0.5) gl_Position.z = gl_Position.w - 0.1; }`;      // it stands before what it hides
const FRAG = /* glsl */`precision highp float; precision highp sampler3D; uniform sampler3D tNoise; uniform vec3 uTint, uSunD, uSeed; uniform float uShow, uTime, uPatch; varying vec2 vQ; varying vec3 vR, vU, vF;
void main(){
  float r = length(vQ), body = 1.0 - smoothstep(0.52, 1.12, r), glow = exp(-r * r * 1.6) * (1.0 - smoothstep(1.1, 1.5, r)); if (glow <= 0.0) discard;
  vec3 n = normalize(vR * vQ.x + vU * vQ.y - vF * sqrt(max(0.05, 1.15 - r * r))); float day = smoothstep(-0.75, 0.95, dot(n, uSunD)), T = uTime * 0.0035;
  vec3 q = n * 0.34 + uSeed + vec3(T, 0.0, -T * 0.6); float a = texture(tNoise, q).r, b = texture(tNoise, q * 1.9 + 0.4 + vec3(0.0, T, 0.0)).r, p = mix(0.5, smoothstep(0.30, 0.70, a * 0.7 + b * 0.3), uPatch);
  vec3 c = uTint * mix(0.42, 1.18, p) * (0.045 + 0.30 * day); gl_FragColor = vec4(c * body + uTint * glow * 0.035 * (0.4 + 0.6 * day), body * 0.985) * uShow;
}`;
const quad = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
export function makeVeil(farZ) {
  const V = () => ({ value: new THREE.Vector3() }), m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ name: 'veil', side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tNoise: U.tNoise, uTime: U.uTime, uFarZ: farZ, uC: V(), uRd: { value: 1 }, uTint: V(), uSunD: V(), uSeed: V(), uPatch: { value: 0 }, uShow: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG }));
  m.frustumCulled = false; m.matrixAutoUpdate = false; m.layers.set(LAYER.FX); m.renderOrder = -5; return m;
}
export function dressVeil(mesh, v) { const u = mesh.material.uniforms, h = v.hash; u.uTint.value.set(...veilTint(v)); u.uPatch.value = v.family ? 1 : 0; u.uSeed.value.set((h & 1023) / 1024, (h >>> 10 & 1023) / 1024, (h >>> 20 & 1023) / 1024); return mesh; }
