// Things as pictures for the interface, as fine as the screen is: what one carries, weapons, tools. Drawn with a small painter of its own, so that it works in any window and
// whether the world is being drawn or not. The same bodies and the same light as in the list of what one gathers (showcase.js).
//
//   const A = new Portrait()      A.piece(ctx, geometry, x, y, size, { spin, tilt, up, dull })      onto a 2d context, x y its corner
//   A.tool(ctx, form, x, y, size, { yaw, lean, room, has: [bool], lit: [bool], whole, solid 0..1, hot 0..1, t, a, calm }) -> [[x, y] of the middle of each place]      form: ui/bench.js formOf()
//     a part that is there is matter; one still missing is only its outline in light; solid: how far it has been made
import * as THREE from '../three.js';
import { VERT, FRAG, upTo } from './showcase.js';

const TOOL_V = 'attribute vec3 color; attribute vec2 aux; varying vec3 vN, vC, vP; varying vec2 vA; void main(){ vC = color; vA = aux; vN = mat3(modelViewMatrix) * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }';
const TOOL_F = `precision highp float; varying vec3 vN, vC, vP; varying vec2 vA; uniform vec4 uHas, uLit, uK; uniform float uPass, uT;      // uK: whole, solid, hot, alpha
float at(vec4 v, float i){ return i < 0.5 ? v.x : i < 1.5 ? v.y : i < 2.5 ? v.z : v.w; }
void main(){
  bool own = vA.y < -0.5; float has = own ? 1.0 : at(uHas, vA.y), lit = own ? 0.0 : at(uLit, vA.y); if ((has > 0.5) != (uPass < 0.5)) discard;
  vec3 N = normalize(vN), V = vec3(0.0, 0.0, 1.0); if (N.z < 0.0) N = -N; float key = dot(N, normalize(vec3(-0.45, 0.75, 0.6))), fill = dot(N, normalize(vec3(0.8, -0.1, 0.35))), f = pow(1.0 - N.z, 2.2), sp = pow(max(0.0, dot(reflect(-V, N), normalize(vec3(-0.45, 0.75, 0.6)))), 26.0), pulse = 0.5 + 0.5 * sin(uT * 5.0), far_ = abs(vP.y), shut = 1.0 - uK.y;
  if (has > 0.5) {
    vec3 c = own && uK.x < 0.5 ? vec3(dot(vC, vec3(0.3, 0.59, 0.11))) * vec3(0.8, 0.9, 1.05) : vC; vec3 o = c * (0.2 + 1.4 * smoothstep(-0.25, 1.0, key) * vec3(1.0, 0.95, 0.86) + 0.36 * max(0.0, fill) * vec3(0.45, 0.7, 0.95)) + vec3(0.6, 0.85, 0.95) * f * 0.3 + sp * 0.3 + c * vA.x * 1.3;
    o += vec3(0.5, 0.75, 0.8) * lit * pulse * 0.4; if (uK.y > 0.0 && uK.y < 1.0) o = mix(o, o * 1.35 + 0.04, step(shut, far_)); o += vec3(1.0, 0.97, 0.88) * (uK.z * 0.9 + (uK.y > 0.0 && uK.y < 1.0 ? smoothstep(0.05, 0.0, abs(far_ - shut)) * 1.4 : 0.0));
    o = pow(1.0 - exp(-o * 1.6), vec3(1.0 / 2.2)); gl_FragColor = vec4(o, 1.0) * uK.w; return;
  }
  float sweep = smoothstep(0.09, 0.0, abs(vP.y - 1.2 + mod(uT * 0.45, 3.2))), a = clamp(0.1 + 0.8 * f + 0.22 * sweep + lit * pulse * 0.4, 0.0, 1.0); vec3 o = mix(vec3(0.5, 0.58, 0.68), vec3(0.94, 0.95, 0.91), clamp(lit * pulse + sweep * 0.4, 0.0, 1.0)); gl_FragColor = vec4(o, 1.0) * a * uK.w;
}`;
export class Portrait {
  constructor() {
    const cv = this.cv = document.createElement('canvas'); cv.width = cv.height = this.n = 256; const r = this.r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' }); r.setPixelRatio(1); r.setClearColor(0, 0); r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; cv.addEventListener('webglcontextlost', () => { this.lost = true; });
    this.cam = new THREE.PerspectiveCamera(24, 1, 1, 12); this.cam.position.z = 5.6; this.cam.updateMatrixWorld(); this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10); this.flat.position.z = 5; this.flat.updateMatrixWorld(); const V = () => ({ value: new THREE.Vector4() });
    this.pm = new THREE.ShaderMaterial({ name: 'portrait', vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uK: V(), uUp: V(), uClear: { value: 0 }, uTime: { value: 0 } } });
    this.tm = new THREE.ShaderMaterial({ name: 'portrait-tool', vertexShader: TOOL_V, fragmentShader: TOOL_F, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uHas: V(), uLit: V(), uK: V(), uPass: { value: 0 }, uT: { value: 0 } } });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.pm); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh);
  }
  _room(px) { if (px > this.n) { this.n = Math.min(2048, Math.ceil(px / 128) * 128); this.r.setSize(this.n, this.n, false); } px = Math.min(px, this.n); this.r.setViewport(0, 0, px, px); this.r.setScissor(0, 0, px, px); this.r.setScissorTest(true); this.r.clear(true, true, false); return px; }
  _onto(c, px, x, y, size) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(this.cv, 0, this.n - px, px, px, x, y, size, size); }
  // how many screen pixels one step of that context is
  _px(c, size) { const m = c.getTransform(); return Math.max(8, Math.round(size * Math.hypot(m.a, m.b))); }
  piece(c, geo, x, y, size, o = {}) {
    const px = this._room(this._px(c, size)), m = this.mesh; m.geometry = geo; m.material = this.pm; m.scale.setScalar(1); m.rotation.set(o.tilt ?? 0.32, o.spin ?? 0.55, 0, 'XYZ'); this.pm.uniforms.uK.value.set(0, 0, o.dull || 0, 1); upTo(this.pm.uniforms, o.up); this.pm.uniformsNeedUpdate = true; this.r.render(this.scene, this.cam); this._onto(c, px, x, y, size);
  }
  tool(c, f, x, y, size, o = {}) {
    const px = this._room(this._px(c, size)), m = this.mesh, u = this.tm.uniforms, lean = o.lean || 0, tip = 0.16, cl = Math.cos(lean), sl = Math.sin(lean), H = f.h * Math.cos(tip) + f.r * Math.sin(tip), k = (o.room || 0.94) / Math.max(f.r * cl + H * Math.abs(sl), H * cl + f.r * Math.abs(sl)), four = (v, L, d) => v.set(...[0, 1, 2, 3].map((i) => ((L ? L[i] : d) ? 1 : 0)));
    if (!f.geo) { const g = f.geo = new THREE.BufferGeometry(), aux = new Float32Array(f.n * 6); for (let i = 0; i < f.n * 3; i++) { aux[i * 2] = f.glow[i]; aux[i * 2 + 1] = f.slot[(i / 3) | 0]; } for (const [n, a, w] of [['position', f.pos, 3], ['normal', f.nor, 3], ['color', f.col, 3], ['aux', aux, 2]]) g.setAttribute(n, new THREE.BufferAttribute(a, w)); f.mid = [0, 1, 2, 3].map(() => [0, 0, 0, 0]); for (let i = 0; i < f.n; i++) { const q = f.mid[f.slot[i]]; if (q) { for (let v = 0; v < 9; v++) q[v % 3] += f.pos[i * 9 + v] / 3; q[3]++; } } for (const q of f.mid) if (q[3]) for (let v = 0; v < 3; v++) q[v] /= q[3];
      const best = f.mid.map(() => [1e9, 0]); for (let i = 0; i < f.n; i++) { const s = f.slot[i], q = f.mid[s]; if (!q) continue; let d = 0; for (let v = 0; v < 3; v++) d += ((f.pos[i * 9 + v] + f.pos[i * 9 + 3 + v] + f.pos[i * 9 + 6 + v]) / 3 - q[v]) ** 2; if (d < best[s][0]) best[s] = [d, i]; } f.mid.forEach((q, s) => { if (q[3]) for (let v = 0; v < 3; v++) q[v] = (f.pos[best[s][1] * 9 + v] + f.pos[best[s][1] * 9 + 3 + v] + f.pos[best[s][1] * 9 + 6 + v]) / 3; });          // on the part itself, not in the hole of a ring
    }
    m.geometry = f.geo; m.material = this.tm; m.scale.setScalar(k); m.rotation.set(tip, o.yaw || 0, -lean, 'ZXY'); m.updateMatrixWorld(true); four(u.uHas.value, o.has, true); four(u.uLit.value, o.lit, false); u.uK.value.set(o.whole ? 1 : 0, o.solid || 0, o.hot || 0, o.a ?? 1); u.uT.value = o.t || 0;
    for (let p = 0; p < 2; p++) { if (p && (!o.has || f.mid.every((q, i) => !q[3] || o.has[i]))) break; u.uPass.value = p; this.tm.uniformsNeedUpdate = true; this.r.render(this.scene, this.flat); } this._onto(c, px, x, y, size);
    const v = this._v || (this._v = new THREE.Vector3()); return f.mid.map((q) => { if (!q[3]) return null; v.set(q[0], q[1], q[2]).applyMatrix4(m.matrixWorld); return [x + (v.x + 1) * size / 2, y + (1 - v.y) * size / 2]; });
  }
}
