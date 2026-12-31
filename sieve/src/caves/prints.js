// The footprints one leaves in a cave where nobody has been: the last 400 steps, one mesh, one draw call, darker than the ground they are in. They stay for as long as one is in there.
// Where a print is deep (shade 0.3 to 0.58: dust; oil is darker, soil paler), it is larger and the ground stands up round it in a pale rim, and that is what the lamp finds from afar.
//   const P = new Prints(stage, at)      at: the middle of the cave        P.add(pos, up, facing, left, shade)     P.dispose()
import * as THREE from '../three.js';
import { LAYER } from '../gfx/materials.js';
const MANY = 400, x = [0, 0, 0];
export class Prints {
  constructor(stage, at) {
    this.stage = stage; this.at = at.slice(); this.n = 0; this.a = new Float32Array(MANY * 4); this.b = new Float32Array(MANY * 4); const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new THREE.InstancedBufferAttribute(this.a, 4); this.B = new THREE.InstancedBufferAttribute(this.b, 4); g.setAttribute('iA', this.A); g.setAttribute('iB', this.B); g.instanceCount = 0;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'cave-prints', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uUp: { value: new THREE.Vector3(...at).normalize() } },
      vertexShader: 'attribute vec4 iA, iB; uniform vec3 uUp; varying vec2 q; varying float s, deep; void main(){ deep = step(0.3, iA.w) * (1.0 - step(0.58, iA.w)); vec3 p = (modelMatrix * vec4(iA.xyz, 1.0)).xyz, f = normalize(iB.xyz), r = normalize(cross(f, uUp)); q = position.xy * (1.0 + 0.45 * deep); float d = length(p); p += f * (q.y * mix(0.17, 0.2, deep)) + r * (q.x * mix(0.075, 0.1, deep) + iB.w * mix(0.11, 0.13, deep)); s = mix(1.0, iA.w, 1.0 - smoothstep(14.0, 34.0, d)); p -= p / max(d, 0.1) * min(0.06, d * 0.02); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'precision highp float; varying vec2 q; varying float s, deep; void main(){ float toe = length((q - vec2(0.0, 0.30)) / vec2(0.92, 0.68)), heel = length((q - vec2(0.0, -0.66)) / vec2(0.72, 0.33)), e = min(toe, heel), k = 1.0 - smoothstep(0.72, 1.0, e), rim = deep * smoothstep(0.85, 1.05, e) * (1.0 - smoothstep(1.08, 1.42, e)); if (k + rim <= 0.0) discard; gl_FragColor = vec4(vec3(mix(1.0, s, k * (0.8 + 0.2 * step(0.35, fract(q.y * 4.5)))) * (1.0 + rim * (1.0 - s) * 0.9)), 1.0); }' }));
    this.m.frustumCulled = false; this.m.layers.set(LAYER.FX); this.m.renderOrder = 0; stage.add(this.m, this.at);
  }
  add(p, up, f, left, shade) { const i = this.n++ % MANY, o = i * 4; for (let k = 0; k < 3; k++) { x[k] = p[k] - this.at[k]; this.a[o + k] = x[k] + up[k] * 0.02; this.b[o + k] = f[k]; } this.a[o + 3] = shade; this.b[o + 3] = left ? -1 : 1; this.A.needsUpdate = this.B.needsUpdate = true; this.g.instanceCount = Math.min(MANY, this.n); }
  dispose() { this.stage.remove(this.m); this.g.dispose(); this.m.material.dispose(); }
}
