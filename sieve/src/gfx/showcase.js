// Pieces of things shown on the glass itself, over the finished picture and as sharp as the screen is: beside the list of what was gathered, and in the summary of a trip.
// All of them are drawn into one sheet, each in its own cell with its own depth and smooth edges, and from there onto the screen. When nothing is shown it costs nothing, and after a while it lets its sheet go.
//
//   const S = new Showcase(pipe)      every frame, before the picture is drawn:  S.begin()   S.put(geometry, { x, y, size (CSS pixels, middle and width), spin, tilt, a 0..1, gone 0..1, hot 0..1, dull 0..1, up: what was done to it, craft/refine.js upOf })   S.dim 0..1 how dark all behind it is
//   gone: it burns away from one side, this much of it; hot: just struck by light; dull: its colour taken
import * as THREE from '../three.js';

const CELLS = 6, SIZE = 1152, MOST = CELLS * CELLS, REST = 20;
export const VERT = 'attribute vec4 mat; attribute vec3 color; varying vec3 vN, vC, vP, vO; varying vec4 vM; void main(){ vC = color; vM = mat; vO = position; vN = mat3(modelViewMatrix) * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }';
export const FRAG = `precision highp float; varying vec3 vN, vC, vP, vO; varying vec4 vM; uniform vec4 uK, uUp; uniform float uTime, uClear;          // uUp: how often it was made hard, light, springy, electric; uClear: clear

float h(vec3 p){ return fract(sin(dot(p, vec3(17.1, 113.5, 71.7))) * 43758.5); }
float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  float edge = 0.0; if (uK.y > 0.001) { float q = vO.x * 0.42 + 0.5 + (n(vO * 5.0) - 0.5) * 0.34, k = q - uK.y * 1.14 + 0.07; if (k < 0.0) discard; edge = smoothstep(0.075, 0.0, k) * smoothstep(0.0, 0.03, uK.w); }
  vec3 N = normalize(vN), V = normalize(-vP); if (dot(N, V) < 0.0) N = -N; float key = dot(N, normalize(vec3(-0.45, 0.75, 0.6))), fill = dot(N, normalize(vec3(0.8, -0.1, 0.35))), rim = pow(1.0 - max(0.0, dot(N, V)), 3.0), sp = pow(max(0.0, dot(reflect(-V, N), normalize(vec3(-0.45, 0.75, 0.6)))), mix(8.0, 60.0, vM.z)) * vM.z;
  vec3 c = vC; float g = dot(c, vec3(0.3, 0.59, 0.11)), hot = 0.0;
  if (uUp.x > 0.5) { float q = (vO.y * 0.5 + 0.5) * (uUp.x + 1.0), l = smoothstep(0.09, 0.06, abs(fract(q + 0.5) - 0.5)) * step(0.5, q) * step(q, uUp.x + 0.5); c = mix(mix(c, vec3(0.42, 0.47, 0.56) * (0.4 + g), 0.5), vec3(0.72, 0.8, 0.95), l); sp += 0.12 + 0.3 * l * max(0.0, key); }
  if (uUp.y > 0.5) { vec2 q = vO.xy * (2.6 + uUp.y * 0.7); q.x += 0.5 * mod(floor(q.y), 2.0); if (length(fract(q) - 0.5) < 0.2 + 0.05 * uUp.y) discard; c = mix(c, vec3(0.86, 0.83, 0.72), 0.45); }
  if (uUp.z > 0.5) { float q = abs(fract(atan(vO.z, vO.x) / 6.2832 + vO.y * (0.8 + uUp.z * 0.6)) - 0.5), l = smoothstep(0.13, 0.1, q); c = mix(c, vec3(0.22, 0.74, 0.42), l); c *= 1.0 - 0.6 * smoothstep(0.19, 0.14, q) * (1.0 - l); }
  if (uUp.w > 0.5) { float q = abs(n(vO * 3.2) - 0.5); hot = smoothstep(0.03 + 0.018 * uUp.w, 0.008, q); c *= 0.75; } c = mix(c, vec3(g * 0.6 + 0.02), uK.z);
  vec3 o = c * (0.16 + 1.25 * smoothstep(-0.25, 1.0, key) * vec3(1.0, 0.95, 0.86) + 0.32 * max(0.0, fill) * vec3(0.45, 0.7, 0.95)) + vec3(0.6, 0.85, 0.95) * rim * 0.34 + sp * 0.7; o += vC * vM.x * 1.1 * (1.0 - uK.z) + vec3(1.5, 0.85, 0.28) * hot * 1.3; float al = 1.0; if (uClear > 0.5) { o += vec3(0.35, 0.62, 0.7) * (0.1 + rim); al = clamp(0.74 - 0.14 * uClear + rim * 0.8 + sp, 0.0, 1.0); }
  o = mix(o, vec3(0.75, 1.0, 1.05) * (0.7 + rim), uK.x * 0.85); o = mix(o, vec3(1.6, 0.42, 0.12), edge);
  o = pow(1.0 - exp(-o * 1.5), vec3(1.0 / 2.2)); gl_FragColor = vec4(o * al, al);
}`;
const QUAD_V = 'uniform vec4 uAt, uCell; varying vec2 vUv; void main(){ vUv = uCell.xy + (position.xy * 0.5 + 0.5) * uCell.z; gl_Position = vec4(uAt.xy + position.xy * uAt.zw, 0.0, 1.0); }';
const QUAD_F = 'precision highp float; varying vec2 vUv; uniform sampler2D tIn; uniform float uA; void main(){ vec4 c = texture2D(tIn, vUv); if (c.a < 0.004) discard; gl_FragColor = c * uA; }';
const DARK_F = 'precision highp float; uniform float uA; void main(){ gl_FragColor = vec4(vec3(0.006, 0.008, 0.012) * uA * step(uA, 0.99), uA); }';
const PLATE_F = `precision highp float; varying vec2 vUv; uniform vec4 uBox; uniform vec3 uCol; uniform float uA, uPx;
void main(){
  vec2 s = uBox.xy + uBox.z * 2.0, p = vec2((1.0 - vUv.x) * s.x - uBox.z, (vUv.y - 0.5) * s.y); float r = uBox.y * 0.5, px = 1.0 / uPx, hit = uBox.w;      // p: from the right end, from the middle
  vec2 q = p - vec2(r, 0.0); float d = length(q) - r, in_ = smoothstep(px * 0.5, -px * 0.5, d), go = max(0.0, p.x - r), hb = r * (0.7 + 0.3 * exp(-go / (r * 0.55))), far_ = clamp(go / (uBox.x - r), 0.0, 1.0), soft = mix(px, r * 0.7, far_ * far_ * 0.9 + 0.1 * smoothstep(0.0, 0.2, far_)), run = smoothstep(uBox.x, uBox.x - uBox.y * 1.9, p.x) * step(r, p.x);
  float body = smoothstep(soft * 0.5, -soft * 0.5, abs(p.y) - hb) * run * (1.0 - in_), foot = smoothstep(1.5 * px, 0.4 * px, abs(abs(p.y) - hb)) * smoothstep(0.55, 0.0, far_) * step(r, p.x) * (1.0 - in_);
  float up = q.y / r, rim = smoothstep(px * 1.6, px * 0.5, abs(d + px * 1.2)), near = 1.0 - clamp(length(q) / r, 0.0, 1.0);
  vec3 c = vec3(0.022, 0.027, 0.038) * (body * 0.7 + in_ * 0.78); c += uCol * in_ * (0.05 + 0.2 * near * near + 0.3 * hit * near); float a = body * 0.7 + in_ * 0.78;
  float ring = rim * (0.3 + 0.45 * smoothstep(-0.2, 1.0, up) + 0.6 * hit); c = mix(c, uCol * 0.85 + 0.12, ring); a = max(a, ring); c += uCol * foot * 0.4; a = max(a, foot * 0.4); c += uCol * exp(-max(d, 0.0) * 0.55) * (1.0 - in_) * hit * 0.4 * smoothstep(uBox.z, 0.0, d);
  gl_FragColor = vec4(c, a) * uA;
}`;
const OVER = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export const upTo = (u, up) => { u.uUp.value.set(up?.hard || 0, up?.light || 0, up?.springy || 0, up?.live || 0); u.uClear.value = up?.clear || 0; };
export class Showcase {
  constructor(pipe) { this.pipe = pipe; this.n = 0; this.dim = 0; this.L = []; this.P = []; this.t = 0; this.idle = 0; this.rt = null; pipe.over = (r) => this._draw(r); }
  begin() { this.n = 0; this.dim = 0; this.P.length = 0; }
  // what a row of the list stands on: at its right end a round glass for the thing, and from it a shade that runs out to the left. x, y: the corner, CSS pixels; c: its colour; hit 0..1: it has just come
  plate(x, y, w, h, a, c, hit = 0) { this.P.push([x, y, w, h, a, c, hit]); }
  put(geo, o) { if (this.n >= MOST) return; const q = this.L[this.n] || (this.L[this.n] = {}); this.n++; q.geo = geo; q.x = o.x; q.y = o.y; q.size = o.size; q.spin = o.spin || 0; q.tilt = o.tilt ?? 0.32; q.a = o.a ?? 1; q.gone = o.gone || 0; q.hot = o.hot || 0; q.dull = o.dull || 0; q.up = o.up || null; }
  _make() {
    this.cam = new THREE.PerspectiveCamera(24, 1, 1, 12); this.cam.position.z = 5.6; if (this.pipe.reversed) this.cam.updateProjectionMatrix = Object.getOwnPropertyDescriptor(this.pipe.camera, 'updateProjectionMatrix')?.value || this.cam.updateProjectionMatrix; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    this.mat = new THREE.ShaderMaterial({ name: 'piece', vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { uK: { value: new THREE.Vector4() }, uUp: { value: new THREE.Vector4() }, uClear: { value: 0 }, uTime: { value: 0 } } }); this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.rotation.order = 'XYZ'; this.one = new THREE.Scene(); this.one.add(this.mesh);
    this.qm = new THREE.ShaderMaterial({ name: 'piece-on', vertexShader: QUAD_V, fragmentShader: QUAD_F, ...OVER, uniforms: { tIn: { value: null }, uAt: { value: new THREE.Vector4() }, uCell: { value: new THREE.Vector4() }, uA: { value: 1 } } }); this.dm = new THREE.ShaderMaterial({ name: 'piece-dim', vertexShader: QUAD_V, fragmentShader: DARK_F, ...OVER, uniforms: { uA: { value: 0 }, uAt: { value: new THREE.Vector4(0, 0, 1, 1) }, uCell: { value: new THREE.Vector4() } } });
    this.pm = new THREE.ShaderMaterial({ name: 'piece-plate', vertexShader: QUAD_V, fragmentShader: PLATE_F, ...OVER, uniforms: { uAt: { value: new THREE.Vector4() }, uCell: { value: new THREE.Vector4(0, 0, 1, 0) }, uBox: { value: new THREE.Vector4() }, uCol: { value: new THREE.Vector3() }, uA: { value: 1 }, uPx: { value: 1 } } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.qm); this.quad.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.add(this.quad); this.fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  _dark(r, x, y, w, h, a) { const u = this.dm.uniforms; this.quad.material = this.dm; u.uA.value = a; u.uAt.value.set(x, y, w, h); this.dm.uniformsNeedUpdate = true; r.render(this.flat, this.fc); }
  _draw(r) {
    const n = this.n; if (!n && this.dim < 0.004 && !this.P.length) { if (this.rt && ++this.idle > REST * 60) { this.rt.dispose(); this.rt = null; } return; } this.idle = 0; if (!this.mat) this._make(); const c = this.pipe.canvas, cw = c.clientWidth || 1, ch = c.clientHeight || 1, was = r.getClearAlpha();
    if (n) {
      if (!this.rt) this.rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4, depthBuffer: true, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); const st = r.state.buffers, z = SIZE / CELLS; st.depth.setMask(true); st.color.setMask(true); this.rt.viewport.set(0, 0, SIZE, SIZE); this.rt.scissorTest = false; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(true, true, false);
      for (let i = 0; i < n; i++) { const q = this.L[i], m = this.mesh; m.geometry = q.geo; m.rotation.set(q.tilt, q.spin, 0); m.updateMatrixWorld(true); this.mat.uniforms.uK.value.set(q.hot, q.gone, q.dull, q.gone < 1 ? 1 : 0); upTo(this.mat.uniforms, q.up); this.mat.uniformsNeedUpdate = true; this.rt.viewport.set((i % CELLS) * z, Math.floor(i / CELLS) * z, z, z); r.setRenderTarget(this.rt); r.render(this.one, this.cam); }
    }
    r.setRenderTarget(null); if (this.dim >= 0.004) this._dark(r, 0, 0, 1, 1, this.dim); if (this.P.length) { const u = this.pm.uniforms, m = 6; this.quad.material = this.pm; u.uPx.value = c.width / cw || 1; for (const [x, y, w, h, a, col, hit] of this.P) { u.uAt.value.set((x + w / 2) / cw * 2 - 1, 1 - (y + h / 2) / ch * 2, (w + 2 * m) / cw, (h + 2 * m) / ch); u.uBox.value.set(w, h, m, hit); u.uCol.value.set(...col); u.uA.value = a; this.pm.uniformsNeedUpdate = true; r.render(this.flat, this.fc); } }
    if (n) { this.quad.material = this.qm; this.qm.uniforms.tIn.value = this.rt.texture; for (let i = 0; i < n; i++) { const q = this.L[i], u = this.qm.uniforms, s = q.size * 0.5; u.uAt.value.set(q.x / cw * 2 - 1, 1 - q.y / ch * 2, s / cw * 2, s / ch * 2); u.uCell.value.set((i % CELLS) / CELLS, Math.floor(i / CELLS) / CELLS, 1 / CELLS, 0); u.uA.value = q.a; this.qm.uniformsNeedUpdate = true; r.render(this.flat, this.fc); } }
    r.setClearAlpha(was);
  }
}
