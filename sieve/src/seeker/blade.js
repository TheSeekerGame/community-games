// The blade of light: the cutter's beam held short, or that of a better blade. It hangs in the socket of the right hand, stands on the tip of the tool and runs along +y.
// Its core is a solid thing, so that it has an edge and an outline by day; the light about it is laid over the picture.
//   const b = new Blade(); socket.add(b.mesh);      b.set(at [x,y,z], length, bright, tint, wide, gain)  every frame; length 0: not there; gain: 1 / exposure of the picture
//   b.point(k, body, out)  a place on it in the world, k 0..1
import * as THREE from '../three.js';
import { fx, lit, U } from '../gfx/materials.js';
import { Mesher } from '../gfx/kit.js';
import { A } from '../gfx/composite.js';

const V = `uniform float uLen, uWide, uSigma; uniform vec2 uTan, uRes; varying vec2 q; varying float px, air; void main(){ vec3 a = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, b = (modelMatrix * vec4(0.0, 1.0, 0.0, 1.0)).xyz, D = normalize(b - a); float u = mix(-0.07, 1.05, position.x), L = length(b - a) * uLen; vec3 p = a + D * u * L, S = cross(D, normalize(a + D * 0.5 * L)); float s = length(S); S = s > 1e-4 ? S / s : vec3(1.0, 0.0, 0.0);
  float d = length(p), w = max(uWide, d * uTan.y / uRes.y * 3.0); px = d * uTan.y / uRes.y / w; air = exp(-d * uSigma); q = vec2(u, position.y); gl_Position = projectionMatrix * viewMatrix * vec4(p + S * position.y * w, 1.0); }`;
// the light in the air about it
const F = `precision highp float; uniform vec3 uTint; uniform float uK, uTime, uLen, uGain; varying vec2 q; varying float px, air; void main(){ float y = abs(q.y), u = q.x, run = 0.86 + 0.14 * sin(u * uLen * 23.0 - uTime * 44.0) * sin(u * uLen * 9.0 - uTime * 19.0);
  float ends = smoothstep(-0.07, 0.04, u) * smoothstep(1.05, 0.90, u), halo = (exp(-y * y * 9.0) * 0.5 + exp(-y * y * 2.6) * 0.16) * (1.0 - y * y) * ends * run * (0.45 + 1.1 * uK); gl_FragColor = vec4(uTint * halo * uGain * air, halo * 0.35 * air); }`;
const v = new THREE.Vector3();
export class Blade {
  constructor() {
    const g = new THREE.BufferGeometry(), P = [], I = [], n = 6; for (let i = 0; i <= n; i++) { P.push(i / n, -1, 0, i / n, 1, 0); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    this.u = { uLen: { value: 0 }, uWide: { value: 0.09 }, uK: { value: 0 }, uGain: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uTime: U.uTime, uSigma: A.uSigma, uTan: A.uTan, uRes: A.uRes }; this.mesh = fx(new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'edge', uniforms: this.u, vertexShader: V, fragmentShader: F, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), 8); this.mesh.frustumCulled = false; this.mesh.visible = false;
    const m = new Mesher().paint([1, 1, 1]).lathe([[0, 0], [0.62, 0.004], [1, 0.05], [0.92, 0.45], [0.74, 0.8], [0.42, 0.94], [0, 1]], { sides: 8 }); this.core = new THREE.Mesh(m.build({ crease: 70 }), lit({ name: 'edge', uniforms: { uK: this.u.uK, uGain: this.u.uGain, uTone: this.u.uTint }, extra: { parsF: 'uniform vec3 uTone; uniform float uK, uGain;', out: 'float f = abs(dot(N, normalize(vP))); f *= f; col = mix(uTone * uTone * 0.75, vec3(1.0), clamp(f * (0.8 + 0.3 * uK), 0.0, 1.0)) * uGain * (1.15 + 1.6 * uK) * (0.92 + 0.08 * sin(uTime * 47.0));' } })); this.core.frustumCulled = false; this.mesh.add(this.core);
  }
  set(at, len, bright, tint, wide = 1, gain = 1) { const u = this.u, m = this.mesh; m.visible = len > 0.02; if (!m.visible) return; m.position.set(at[0], at[1], at[2]); u.uLen.value = len; u.uK.value = bright; u.uWide.value = 0.088 * wide * (1 + 0.35 * bright); u.uGain.value = gain; u.uTint.value.set(tint[0], tint[1], tint[2]); const r = 0.024 * wide * (1 + 0.45 * Math.min(1, bright)); this.core.scale.set(r, len, r * 0.5); }
  point(k, body, out) { const s = this.mesh.parent, o = body.root.userData.at; if (!s || !o) return null; v.copy(this.mesh.position); v.y += this.u.uLen.value * k; v.applyQuaternion(s.quaternion).add(s.position).multiplyScalar(body.root.scale.x).applyQuaternion(body.root.quaternion); out[0] = o[0] + v.x; out[1] = o[1] + v.y; out[2] = o[2] + v.z; return out; }
  dispose() { this.core.geometry.dispose(); this.core.material.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
