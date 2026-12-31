// Daylight that falls through cracks in the ceilings of a cave: blades of light that follow the real sun, and what they throw back from the dust they fall on. The cracks of one cave at a time, the one that one is in.
//   BEAM: what the walls ask (look.js, only where a row wants it)      BEAM_LIT: the same for things: lit({ .., ...}) takes its uniforms and extra      dimBeams(): none of it, outside
//   const B = new Beam(hollow, plan.beam)      B.mesh, for LAYER.FX, at B.at      B.update(dt, E)      the light of the nearest one for who walks there, for the shared lamps, or null at night
//   plan.beam { x, y, z (in the crack), yaw (which way it runs), long, wide (half of each, m), fill (how far what it throws back reaches, m), more: [up to three others] }
import * as THREE from '../three.js';
import { U, LAYER } from '../gfx/materials.js';
import { clamp, damp, dot, norm, smooth } from '../core/math.js';
const MOST = 4, V3 = () => ({ value: new THREE.Vector3() }), L3 = () => ({ value: Array.from({ length: MOST }, () => new THREE.Vector3()) }), L4 = () => ({ value: Array.from({ length: MOST }, () => new THREE.Vector4(1, 1, 1, 0)) });
export const BEAM = { uBeamP: L3(), uBeamU: L3(), uBeamS: L4(), uBeamD: V3(), uBeamCol: V3() };      // S: half long, half wide, how far down, how far its glow reaches (0: no such beam)
// the crack is torn: its width changes along it, the same way for the light on the ground and for the crack itself
const TORN = 'float torn(float a){ return 0.62 + 0.25 * sin(a * 2.3 + 0.7) + 0.13 * sin(a * 6.1 + 2.0); }';
export const BEAM_GLSL = `uniform vec3 uBeamP[${MOST}], uBeamU[${MOST}], uBeamD, uBeamCol; uniform vec4 uBeamS[${MOST}]; ${TORN}
  vec3 beamLight(vec3 P, vec3 N){ float k = 0.0; 
    for (int i = 0; i < ${MOST}; i++) { vec4 S = uBeamS[i]; if (S.w <= 0.0) continue; vec3 o = P - uBeamP[i]; float s = dot(o, uBeamD);
      if (s > 0.0 && s < S.z + 1.2) { vec3 q = o - uBeamD * s; float a = dot(q, uBeamU[i]), b = abs(dot(q, cross(uBeamU[i], uBeamD))), e = 0.02 + s * 0.011, w = S.y * torn(a); k += smoothstep(S.x + e, S.x - e * 3.0, abs(a)) * smoothstep(w + e, w - e, b) * max(0.0, -dot(N, uBeamD)); }
      vec3 t = uBeamP[i] + uBeamD * (S.z - 0.35) - P; float r2 = dot(t, t), f = 1.0 - r2 / (S.w * S.w); if (f <= 0.0) continue; float g = 0.85 * sqrt(S.x * S.y) * f * f; k += g * (0.011 + 0.24 * max(0.0, (dot(N, t) / sqrt(r2 + 1e-3) + 0.25) / 1.25) / (1.0 + r2 * 0.075)); }
    return uBeamCol * k; }`;
export const BEAM_LIT = { uniforms: BEAM, extra: { parsF: BEAM_GLSL, out: 'col += alb * beamLight(vP, N) * mix(ao, 1.0, 0.35);' } };
export const dimBeams = () => { BEAM.uBeamCol.value.set(0, 0, 0); for (const s of BEAM.uBeamS.value) s.w = 0; };
const D = [0, 0, 0], X = [0, 0, 0], NIGHT = [0.030, 0.036, 0.050];      // what the stars leave of it: one finds the place of it, no more
const boxes = (n) => { const b = new THREE.BoxGeometry(2, 1, 2, 1, 6, 1).translate(0, 0.5, 0), P = b.attributes.position, I = b.index, m = P.count, p = new Float32Array(m * n * 4), x = new Uint16Array(I.count * n); for (let i = 0; i < n; i++) { for (let j = 0; j < m; j++) { p[(i * m + j) * 4] = P.getX(j); p[(i * m + j) * 4 + 1] = P.getY(j); p[(i * m + j) * 4 + 2] = P.getZ(j); p[(i * m + j) * 4 + 3] = i; } for (let j = 0; j < I.count; j++) x[i * I.count + j] = I.getX(j) + i * m; } const g = new THREE.BufferGeometry(); g.setAttribute('aP', new THREE.BufferAttribute(p, 4)); g.setIndex(new THREE.BufferAttribute(x, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3); return g; };
export class Beam {
  constructor(H, o) {
    this.H = H; this.L = [o, ...(o.more || [])].slice(0, MOST).map((o) => { const c = Math.cos(o.yaw || 0), s = Math.sin(o.yaw || 0); return { o, at: H.F.out(o.x, o.y, o.z), u: [0, 1, 2].map((i) => H.F.X[i] * s + H.F.Z[i] * c), far: 8, want: 8, k: 0 }; }); this.at = this.L[0].at; this.up = norm(this.at); this.t = 0; this.turn = 0; this.lamp = { pos: [0, 0, 0], radius: 13, color: [0, 0, 0], d: 0 };
    const m = this.mesh = new THREE.Mesh(boxes(this.L.length), new THREE.ShaderMaterial({ name: 'cave-beam', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...BEAM, tNoise: U.tNoise, uTime: U.uTime },
      vertexShader: `attribute vec4 aP; uniform vec3 uBeamP[${MOST}], uBeamU[${MOST}], uBeamD; uniform vec4 uBeamS[${MOST}]; varying vec3 q, w; varying float l, near; void main(){ q = aP.xyz; int i = int(aP.w + 0.5); vec4 S = uBeamS[i]; vec3 V = cross(uBeamU[i], uBeamD), p = uBeamP[i] + uBeamU[i] * (q.x * S.x) + V * (q.z * S.y * (0.8 + q.y * 0.5)) + uBeamD * (q.y * S.z); w = p - uBeamP[i] + float(i) * 9.0; l = q.x * S.x; near = length(p); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      // the blade itself, seen by the dust that hangs in it, and the crack it comes through
      fragmentShader: `precision highp float; precision highp sampler3D; uniform sampler3D tNoise; uniform vec3 uBeamCol; uniform float uTime; varying vec3 q, w; varying float l, near; ${TORN} void main(){ if (q.y < 0.0005) { gl_FragColor = vec4(uBeamCol * (0.55 * smoothstep(torn(l) + 0.12, torn(l) - 0.12, abs(q.z)) * smoothstep(1.0, 0.8, abs(q.x))), 0.0); return; } float n = texture(tNoise, w * 0.045 + vec3(0.0, uTime * 0.004, uTime * 0.002)).r, f = texture(tNoise, w * 0.31 + vec3(uTime * 0.003, uTime * 0.012, 0.0)).g, e = smoothstep(1.0, 0.72, abs(q.x)) * torn(l); gl_FragColor = vec4(uBeamCol * (0.020 * e * (0.45 + 1.1 * smoothstep(0.3, 0.7, n) + 0.5 * smoothstep(0.62, 0.8, f)) * (1.0 - 0.55 * q.y) * smoothstep(1.0, 11.0, near)), 0.0); }` }));
    m.frustumCulled = false; m.layers.set(LAYER.FX); m.renderOrder = 4;
  }
  _far(b) { let s = 0.6; for (; s < 60; s += 0.4) { for (let i = 0; i < 3; i++) X[i] = b.at[i] + D[i] * s; if (this.H.room(X) < 0.05) break; } b.want = s; }
  update(dt, E) {
    const S = U.uSunDir.value, u = this.up, h = S.x * u[0] + S.y * u[1] + S.z * u[2], flat = Math.sqrt(Math.max(1e-6, 1 - h * h)), t = Math.min(Math.tan(0.62), flat / Math.max(0.05, h)); D[0] = -u[0] - (S.x - u[0] * h) / flat * t; D[1] = -u[1] - (S.y - u[1] * h) / flat * t; D[2] = -u[2] - (S.z - u[2] * h) / flat * t; const l = Math.hypot(D[0], D[1], D[2]); for (let i = 0; i < 3; i++) D[i] /= l;      // a low sun still finds its way in, as down a chimney
    const C = U.uSunCol.value, on = smooth(-0.02, 0.22, h), Q = BEAM.uBeamCol.value; Q.set(C.x * on + NIGHT[0], C.y * on + NIGHT[1], C.z * on + NIGHT[2]); BEAM.uBeamD.value.set(D[0], D[1], D[2]); const due = (this.t -= dt) <= 0; if (due) { this.t = 0.08; this.turn = (this.turn + 1) % this.L.length; }
    let best = null, m = 1e9; for (let i = 0; i < MOST; i++) { const b = this.L[i], s = BEAM.uBeamS.value[i]; if (!b) { s.w = 0; continue; } if (!b.k || (due && i === this.turn)) this._far(b); b.far = b.k ? damp(b.far, b.want, 4, dt) : b.want; b.k = 1; const k = dot(b.u, D), o = b.o; BEAM.uBeamP.value[i].set(b.at[0] - E[0], b.at[1] - E[1], b.at[2] - E[2]); BEAM.uBeamU.value[i].set(b.u[0] - D[0] * k, b.u[1] - D[1] * k, b.u[2] - D[2] * k).normalize(); s.set(o.long || 2.6, o.wide || 0.28, b.far, o.fill || 20); let d = 0; for (let j = 0; j < 3; j++) d += (b.at[j] + D[j] * b.far - E[j]) ** 2; if (d < m) { m = d; best = b; } }
    const L = this.lamp, o = best.o, g = on * 0.045 * clamp((o.long || 2.6) * (o.wide || 0.28), 0.3, 1.6); for (let i = 0; i < 3; i++) L.pos[i] = best.at[i] + D[i] * (best.far - 0.9); L.color[0] = C.x * g; L.color[1] = C.y * g; L.color[2] = C.z * g; return on > 0.01 ? L : null;
  }
}
