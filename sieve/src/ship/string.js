// A string of lamps along the ceiling of the ship: one small bulb for every door that was opened,
// in that door's colour, in the order one went through them. Bare wire and a few empty sockets
// come after the last, so there is always the question of what goes there.
//
//   const L = new LampString(ship.interior)      L.set([[r,g,b], ...])  up to 40; the first call says what was there already, a longer list later makes the newest twinkle
//   L.update(dt, t)      L.newest -> [x,y,z] of the last bulb in the ship's frame, or null      L.dispose()
import * as THREE from '../three.js';
import { lit, fx, U } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { Mesher } from '../gfx/kit.js';
import { mix, shift, INK, hex } from '../core/color.js';
import { lerp } from '../core/math.js';
import { ceiling } from './hull.js';

export const MAX = 40; const EMPTY = 7, DROP = 0.1;
// hooks in the ribs of the roof, from the nose back: z, x, how far the wire hangs on its way to the next
const HOOKS = [[4.45, -0.5, 0.17], [3.08, 0.62, 0.2], [1.2, -0.6, 0.19], [-0.66, 0.72, 0.22], [-3.44, 0.78, 0.18], [-5.05, -0.55, 0.12], [-5.9, 0.35, 0]];
const PATH = (() => {                                              // the wire, in even steps -> { p: points, at(s) }
  const p = []; HOOKS.forEach(([z, x, sag], i) => { const n = HOOKS[i + 1]; if (!n) { p.push([x, ceiling(z, x) - 0.05, z]); return; } const a = [x, ceiling(z, x) - 0.05, z], b = [n[1], ceiling(n[0], n[1]) - 0.05, n[0]]; for (let j = 0; j < 14; j++) { const t = j / 14; p.push([lerp(a[0], b[0], t), Math.min(lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), ceiling(lerp(a[2], b[2], t), lerp(a[0], b[0], t)) - 0.04), lerp(a[2], b[2], t)]); } });
  const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2])); const all = L[L.length - 1];
  return { p, all, at(s) { let i = 1; while (i < p.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1); return [0, 1, 2].map((k) => lerp(p[i - 1][k], p[i][k], t)); } };
})();
export const place = (i) => PATH.at(0.22 + (PATH.all - 0.4) * i / (MAX - 1));          // where the i-th hangs from

const HALO_V = 'attribute vec4 iA, iC; uniform vec2 uTan, uRes; uniform float uTime, uNew, uTw; varying vec2 q; varying vec3 c; void main(){ q = position.xy; vec3 p = (modelMatrix * vec4(iA.xyz, 1.0)).xyz; float d = length(p), px = d * uTan.y / uRes.y * 2.0, h = fract(iC.w * 0.618), tw = abs(iC.w - uNew) < 0.5 ? uTw : 0.0, s = max(iA.w * (1.0 + 0.8 * tw), px * 2.0); c = iC.rgb * (0.90 + 0.06 * sin(uTime * (0.7 + h) + h * 40.0) + tw * (1.3 + 0.9 * sin(uTime * 13.0) * sin(uTime * 7.3))) * smoothstep(0.15, 0.7, d); vec3 F = p / d, R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)); gl_Position = projectionMatrix * viewMatrix * vec4(p + (R * q.x + cross(F, R) * q.y) * s - F * min(0.05, d * 0.3), 1.0); }';
const HALO_F = 'precision highp float; varying vec2 q; varying vec3 c; void main(){ float r = dot(q, q); if (r > 1.0) discard; gl_FragColor = vec4(c * (exp(-r * 26.0) * 0.55 + exp(-r * 5.0) * 0.13) * (1.0 - r), 0.0); }';

export class LampString {
  constructor(group) {
    this.group = group; this.n = -1; this.key = null; this.tw = 0; this.newest = null; this.root = new THREE.Group(); group.add(this.root); this.uNew = { value: -1 }; this.uTw = { value: 0 }; this.uAt = { value: new THREE.Vector3(0, -99, 0) };
    this.mat = lit({ name: 'string', interior: true, extra: { parsV: 'varying vec3 vO;', vert: 'vO = position;', parsF: 'varying vec3 vO; uniform vec3 uAt; uniform float uTw;', frag: 'if (glow > 0.05 && distance(vO, uAt) < 0.08) glow *= 1.0 + uTw * (0.9 + 0.7 * sin(uTime * 13.0) * sin(uTime * 7.3));' }, uniforms: { uAt: this.uAt, uTw: this.uTw } }); this.wire = null;
    const q = new THREE.PlaneGeometry(2, 2), g = this.g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); g.setAttribute('iA', this.a); g.setAttribute('iC', this.c); g.instanceCount = 0;
    this.halo = fx(new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'string', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uTime: U.uTime, uTan: A.uTan, uRes: A.uRes, uNew: this.uNew, uTw: this.uTw }, vertexShader: HALO_V, fragmentShader: HALO_F })), 6); this.halo.frustumCulled = false; this.root.add(this.halo); this.set([]); this.n = -1;
  }
  set(list) {
    const L = list.slice(-MAX), key = L.map((c) => c.map((v) => v.toFixed(3)).join()).join('|'), more = this.n >= 0 && (list.length > this.n || (list.length >= MAX && key !== this.key)); this.n = list.length; if (key === this.key && !more) return; this.key = key;
    const b = new Mesher(), brass = hex('#c49a5c'), black = INK.hull0, cord = mix(hex('#7a5c3c'), INK.hull1, 0.3); b.paint(cord, { gloss: 0.1, glow: 0.05 }).tube(PATH.p, 0.008, { sides: 4 });
    for (const [z, x] of HOOKS) { const y = ceiling(z, x); b.push().translate(x, y - 0.055, z).paint(brass, { gloss: 0.6 }).lathe([[0.012, -0.012], [0.02, 0], [0.012, 0.012], [0.008, 0.08]], { sides: 6 }).pop(); }
    for (let i = 0; i < Math.min(MAX, L.length + EMPTY); i++) {
      const p = place(i), c = L[i]; b.push().translate(p[0], p[1], p[2]).rotateX(0.10 * Math.sin(i * 2.4)).rotateZ(0.12 * Math.sin(i * 3.7 + 1)).scale(1.3); b.paint(black, { gloss: 0.4 }).lathe([[0.004, 0.004], [0.009, -0.004], [0.010, -0.018]], { sides: 6 }); b.paint(brass, { gloss: 0.6, glow: 0.1 }).lathe([[0.016, -0.046], [0.018, -0.04], [0.016, -0.034], [0.018, -0.027], [0.012, -0.016], [0, -0.014]], { sides: 6 }).paint(INK.shadow, { ao: 0.2 }).push().translate(0, -0.043, 0).rotateX(Math.PI).disc(0.014, { sides: 6 }).pop();
      if (c) { const glass = this._warm(c); b.paint(mix(glass, [1, 0.92, 0.78], 0.35), { glow: 1.7, gloss: 0.8 }).lathe([[0, -0.118], [0.016, -0.114], [0.029, -0.098], [0.033, -0.08], [0.027, -0.060], [0.016, -0.045]], { sides: 7 }); this.a.array.set([p[0], p[1] - DROP, p[2], 0.26], i * 4); this.c.array.set([...glass, i], i * 4); }
      b.pop();
    }
    if (this.wire) { this.root.remove(this.wire); this.wire.geometry.dispose(); } this.wire = new THREE.Mesh(b.build({ crease: 50 }), this.mat); this.root.add(this.wire); this.a.needsUpdate = this.c.needsUpdate = true; this.g.instanceCount = L.length; this.halo.visible = L.length > 0; const e = L.length - 1; this.newest = e >= 0 ? (() => { const p = place(e); return [p[0], p[1] - DROP, p[2]]; })() : null;
    if (more && this.newest) { this.tw = 1; this.uNew.value = e; this.uAt.value.set(...this.newest); }
  }
  _warm(c) { const k = 1 / Math.max(c[0], c[1], c[2], 1e-3); return mix(shift([c[0] * k, c[1] * k, c[2] * k], { c: 1.05 }), INK.warm, 0.34); }
  update(dt) { if (this.tw > 0) { this.tw = Math.max(0, this.tw - dt / 9); this.uTw.value = this.tw * this.tw * (3 - 2 * this.tw); if (!this.tw) this.uNew.value = -1; } }
  dispose() { this.group.remove(this.root); this.wire?.geometry.dispose(); this.g.dispose(); this.mat.dispose(); this.halo.material.dispose(); }
}
