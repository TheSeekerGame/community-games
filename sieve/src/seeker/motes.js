// Small lights and drifting specks round the Seeker, all in one draw: halos on the slit, the
// pack, the lantern and the fork's core; drops, sparks, spores, mist from what has grown.
import * as THREE from '../three.js';
import { glowMat, fx, U } from '../gfx/materials.js';

const MAX = 72;
export class Motes {
  constructor() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.P = new Float32Array(MAX * 4); this.C = new Float32Array(MAX * 4); this.aP = new THREE.InstancedBufferAttribute(this.P, 4); this.aC = new THREE.InstancedBufferAttribute(this.C, 4); this.aP.setUsage(THREE.DynamicDrawUsage); this.aC.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', this.aP); g.setAttribute('iCol', this.aC); g.instanceCount = 0;
    // iCol.w: 0 a soft halo, 1 a hard speck, 2 a falling drop, 3 a wisp of mist
    const m = glowMat({ uniforms: { tNoise: U.tNoise, uAmb: U.uHorCol }, pars: 'attribute vec4 iPos; attribute vec4 iCol; varying vec4 vK; varying vec3 vO;', vert: `vK = iCol; vO = iPos.xyz; vec3 c0 = (modelMatrix * vec4(iPos.xyz, 1.0)).xyz, F = normalize(c0), R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)), UU = cross(F, R); vec2 q = position.xy; float k = iCol.w; if (k > 1.5 && k < 2.5) q.x *= 0.22; vUv = uv; vP = c0 + (R * q.x + UU * q.y) * iPos.w - F * min(iPos.w, 0.09) * (k > 2.5 ? 0.0 : 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); if (true) return;`,
      frag: `c *= vK.rgb; if (vK.w > 2.5) { a = exp(-r2 * 3.2) * max(0.0, 1.0 - r2); } else if (vK.w > 0.5) a = smoothstep(1.0, 0.25, r2);` });
    this.mesh = fx(new THREE.Mesh(g, m), 6); this.mesh.frustumCulled = false; this.n = 0; this.k = 1; this.g = g;
  }
  begin() { this.n = 0; }
  add(x, y, z, size, r, g, b, kind = 0) { if (this.n >= MAX) return; const i = this.n++ * 4, P = this.P, C = this.C; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = size; const q = this.k; C[i] = r * q; C[i + 1] = g * q; C[i + 2] = b * q; C[i + 3] = kind; }
  end() { this.g.instanceCount = this.n; this.aP.needsUpdate = this.aC.needsUpdate = true; this.mesh.visible = this.n > 0; }
}
