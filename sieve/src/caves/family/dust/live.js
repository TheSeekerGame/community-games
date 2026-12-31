// What moves there, on the page: the marks that lead out (they catch the lamp, and a glint runs along them toward the day), and thin streams of dust that run down out of the ceiling and lie down in the light.
//   live({ cave, hollow, row, hues, world, IN, add }) -> { update, dispose }      two draw calls. Everything goes by uniforms, nothing is sent from frame to frame
import * as THREE from '../../../three.js';
import { U, NOISE_GLSL, SUN_GLSL, LIGHT_GLSL } from '../../../gfx/materials.js';
import { A } from '../../../gfx/composite.js';
import { Rng } from '../../../core/hash.js';
import { BEAM, BEAM_GLSL } from '../../beam.js';
import { LAMP } from '../../look.js';

const QUAD = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), quads = (n, sets) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(QUAD, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const k in sets) g.setAttribute(k, new THREE.InstancedBufferAttribute(sets[k], 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 300); return g; };
export function live({ cave, hollow, hues, IN, add }) {
  const M = cave.spots.marks || [], P = cave.plan, F = hollow.F, out = []; void IN;
  if (M.length) {
    const n = M.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 4), o = M[0], at = [o.x, o.y, o.z]; M.forEach((m, i) => { a.set([m.x - at[0], m.y - at[1], m.z - at[2], m.len / 2], i * 4); const C = Math.cos(m.a), S = Math.sin(m.a); b.set([m.t[0] * C, S, m.t[2] * C, m.w], i * 4); c.set([m.n[0], m.n[1], m.n[2], m.d], i * 4); });
    const mat = new THREE.ShaderMaterial({ name: 'cave-marks', side: THREE.DoubleSide, uniforms: { ...U, ...BEAM, uLamp: LAMP, uAmb: IN.uSkyCol, uTan: A.uTan, uRes: A.uRes },
      vertexShader: 'attribute vec4 iA, iB, iC; uniform vec2 uTan, uRes; varying vec2 q; varying vec3 vP, vN; varying vec2 k; void main(){ q = position.xy; vec3 p = (modelMatrix * vec4(iA.xyz, 1.0)).xyz, d = mat3(modelMatrix) * iB.xyz, n = mat3(modelMatrix) * iC.xyz, s = cross(n, d); float far = length(p), w = max(iB.w, far * uTan.y / uRes.y * 1.1); p += d * (q.x * iA.w) + s * (q.y * w) - p / max(far, 0.1) * min(0.05, far * 0.01); vP = p; vN = n; k = vec2(iC.w - q.x * iA.w, iB.w / w); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      // fresh stone under the skin of the wall. It gives a lamp back to whoever carries it
      fragmentShader: `precision highp float; precision highp sampler3D; ${NOISE_GLSL} ${SUN_GLSL} ${LIGHT_GLSL} ${BEAM_GLSL} uniform vec4 uLamp; uniform vec3 uAmb; varying vec2 q; varying vec3 vP, vN; varying vec2 k; void main(){ float r = 1.0 - abs(q.x); if (abs(q.y) > smoothstep(0.0, 0.10, r)) discard; vec3 N = normalize(vN), L = uLamp.xyz - vP; float d2 = dot(L, L), g = uLamp.w * exp(-d2 / 130.0), run = pow(0.5 + 0.5 * sin(k.x * 0.55 + uTime * 2.2), 10.0); vec3 lit = uAmb + lampLight(vP, N, 0.4) + beamLight(vP, N); gl_FragColor = vec4((vec3(0.62, 0.60, 0.56) * lit * 1.5 + vec3(1.0, 0.86, 0.62) * (g * (0.035 + 0.11 * run))) * mix(0.5, 1.0, k.y), length(vP) * 0.01); }` });
    out.push(add(new THREE.Mesh(quads(n, { iA: a, iB: b, iC: c }), mat), at));
  }
  // out of the cracks, and here and there out of a seam
  { const r = new Rng(cave.site.seed, 'runs'), L = [], B = P.beam ? [P.beam, ...(P.beam.more || [])] : [], from = (x, y, z, w) => { if (hollow.d(x, y - 0.5, z) < 0.1) return; const y1 = hollow.under(x, y - 1.2, z); if (y - y1 > 2.5) L.push([x, y, z, w, y1, r.next()]); };
    for (const o of B) for (let i = 0, n = r.int(1, 2); i < n; i++) { const s = r.range(-0.8, 0.8) * o.long; from(o.x + Math.sin(o.yaw) * s, o.y + 0.05, o.z + Math.cos(o.yaw) * s, r.range(0.05, 0.10)); } const hall = P.hall; for (let i = 0; i < 2; i++) from(hall.x + r.range(-0.4, 0.4) * hall.r, hall.y + hall.h, hall.z + r.range(-0.4, 0.4) * hall.r, r.range(0.03, 0.06));
    if (L.length) { const n = L.length, at = [L[0][0], L[0][1], L[0][2]], a = new Float32Array(n * 4), b = new Float32Array(n * 4); L.forEach((q, i) => { a.set([q[0] - at[0], q[4] - at[1], q[2] - at[2], q[3]], i * 4); b.set([q[1] - q[4], q[5], 0, 0], i * 4); }); const c = hues.floor;
      const mat = new THREE.ShaderMaterial({ name: 'cave-runs', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...U, ...BEAM, uAmb: IN.uSkyCol, uUp: { value: new THREE.Vector3(...F.U) }, uC: { value: new THREE.Vector3(...c) }, uTan: A.uTan, uRes: A.uRes },
        vertexShader: 'attribute vec4 iA, iB; uniform vec3 uUp; uniform vec2 uTan, uRes; varying vec2 q; varying vec3 vP; varying vec3 k; void main(){ float y = position.y * 0.5 + 0.5; vec3 p = (modelMatrix * vec4(iA.xyz, 1.0)).xyz + uUp * (y * iB.x); float d = length(p), w0 = iA.w * (1.0 + 2.6 * (1.0 - y)), w = max(w0, d * uTan.y / uRes.y * 1.3); p += normalize(cross(uUp, p)) * (position.x * w); q = vec2(position.x, (1.0 - y) * iB.x); vP = p; k = vec3(iB.y, w0 / w, y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
        // it falls faster the farther it has fallen, comes in gusts, and now and then stops
        fragmentShader: `precision highp float; precision highp sampler3D; ${NOISE_GLSL} ${SUN_GLSL} ${LIGHT_GLSL} ${BEAM_GLSL} uniform vec3 uAmb, uC; varying vec2 q; varying vec3 vP; varying vec3 k; void main(){ float t = sqrt(q.y + 0.02) * 0.9 - uTime * 0.9, g = smoothstep(0.30, 0.62, texture(tNoise, vec3(k.x, t * 0.045, 0.3)).r + 0.12 * sin(uTime * 0.13 + k.x * 40.0)), f = texture(tNoise, vec3(q.x * 0.12 + k.x, t * 0.6, k.x * 3.0)).g, e = max(0.0, 1.0 - q.x * q.x); vec3 lit = uAmb + lampLight(vP, normalize(-vP), 1.0) + beamLight(vP, -uBeamD) * 0.7; gl_FragColor = vec4(uC * lit * (e * e * g * (0.35 + 1.1 * smoothstep(0.35, 0.7, f)) * k.y * smoothstep(0.0, 0.05, k.z) * 0.8), 0.0); }` });
      out.push(add(new THREE.Mesh(quads(n, { iA: a, iB: b }), mat), at, true)); } }
  for (const m of out) m.frustumCulled = false; return { update() {}, dispose() {} };
}
