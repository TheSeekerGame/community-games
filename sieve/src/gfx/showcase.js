// Pieces of things shown on the glass itself, over the finished picture and as sharp as the screen is: beside the list of what was gathered, and in the summary of a trip.
// All of them are drawn into one sheet, each in its own cell with its own depth and smooth edges, and from there onto the screen. When nothing is shown it costs nothing, and after a while it lets its sheet go.
//
//   const S = new Showcase(pipe)      every frame, before the picture is drawn:  S.begin()   S.put(geometry, { x, y, size (CSS pixels, middle and width), spin, tilt, a 0..1, gone 0..1, hot 0..1, dull 0..1 })   S.dim 0..1 how dark all behind it is
//   gone: it burns away from one side, this much of it; hot: just struck by light; dull: its colour taken
import * as THREE from '../three.js';

const CELLS = 6, SIZE = 1152, MOST = CELLS * CELLS, REST = 20;
const VERT = 'attribute vec4 mat; attribute vec3 color; varying vec3 vN, vC, vP, vO; varying vec4 vM; void main(){ vC = color; vM = mat; vO = position; vN = mat3(modelViewMatrix) * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }';
const FRAG = `precision highp float; varying vec3 vN, vC, vP, vO; varying vec4 vM; uniform vec4 uK; uniform float uTime;
float h(vec3 p){ return fract(sin(dot(p, vec3(17.1, 113.5, 71.7))) * 43758.5); }
float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  float edge = 0.0; if (uK.y > 0.001) { float q = vO.x * 0.42 + 0.5 + (n(vO * 5.0) - 0.5) * 0.34, k = q - uK.y * 1.14 + 0.07; if (k < 0.0) discard; edge = smoothstep(0.075, 0.0, k) * smoothstep(0.0, 0.03, uK.w); }
  vec3 N = normalize(vN), V = normalize(-vP); if (dot(N, V) < 0.0) N = -N; float key = dot(N, normalize(vec3(-0.45, 0.75, 0.6))), fill = dot(N, normalize(vec3(0.8, -0.1, 0.35))), rim = pow(1.0 - max(0.0, dot(N, V)), 3.0), sp = pow(max(0.0, dot(reflect(-V, N), normalize(vec3(-0.45, 0.75, 0.6)))), mix(8.0, 60.0, vM.z)) * vM.z;
  vec3 c = vC; float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(g * 0.6 + 0.02), uK.z);
  vec3 o = c * (0.16 + 1.25 * smoothstep(-0.25, 1.0, key) * vec3(1.0, 0.95, 0.86) + 0.32 * max(0.0, fill) * vec3(0.45, 0.7, 0.95)) + vec3(0.6, 0.85, 0.95) * rim * 0.34 + sp * 0.7; o += vC * vM.x * 1.1 * (1.0 - uK.z);
  o = mix(o, vec3(0.75, 1.0, 1.05) * (0.7 + rim), uK.x * 0.85); o = mix(o, vec3(1.6, 0.42, 0.12), edge);
  o = pow(1.0 - exp(-o * 1.5), vec3(1.0 / 2.2)); gl_FragColor = vec4(o, 1.0);
}`;
const QUAD_V = 'uniform vec4 uAt, uCell; varying vec2 vUv; void main(){ vUv = uCell.xy + (position.xy * 0.5 + 0.5) * uCell.z; gl_Position = vec4(uAt.xy + position.xy * uAt.zw, 0.0, 1.0); }';
const QUAD_F = 'precision highp float; varying vec2 vUv; uniform sampler2D tIn; uniform float uA; void main(){ vec4 c = texture2D(tIn, vUv); if (c.a < 0.004) discard; gl_FragColor = c * uA; }';
const DARK_F = 'precision highp float; uniform float uA; void main(){ gl_FragColor = vec4(vec3(0.006, 0.008, 0.012) * uA * step(uA, 0.99), uA); }';
const OVER = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export class Showcase {
  constructor(pipe) { this.pipe = pipe; this.n = 0; this.dim = 0; this.L = []; this.P = []; this.t = 0; this.idle = 0; this.rt = null; pipe.over = (r) => this._draw(r); }
  begin() { this.n = 0; this.dim = 0; this.P.length = 0; }
  // a dark plate under a row of the list: x, y its corner, CSS pixels
  plate(x, y, w, h, a) { this.P.push([x, y, w, h, a]); }
  put(geo, o) { if (this.n >= MOST) return; const q = this.L[this.n] || (this.L[this.n] = {}); this.n++; q.geo = geo; q.x = o.x; q.y = o.y; q.size = o.size; q.spin = o.spin || 0; q.tilt = o.tilt ?? 0.32; q.a = o.a ?? 1; q.gone = o.gone || 0; q.hot = o.hot || 0; q.dull = o.dull || 0; }
  _make() {
    this.cam = new THREE.PerspectiveCamera(24, 1, 1, 12); this.cam.position.z = 5.6; if (this.pipe.reversed) this.cam.updateProjectionMatrix = Object.getOwnPropertyDescriptor(this.pipe.camera, 'updateProjectionMatrix')?.value || this.cam.updateProjectionMatrix; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    this.mat = new THREE.ShaderMaterial({ name: 'piece', vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { uK: { value: new THREE.Vector4() }, uTime: { value: 0 } } }); this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.rotation.order = 'XYZ'; this.one = new THREE.Scene(); this.one.add(this.mesh);
    this.qm = new THREE.ShaderMaterial({ name: 'piece-on', vertexShader: QUAD_V, fragmentShader: QUAD_F, ...OVER, uniforms: { tIn: { value: null }, uAt: { value: new THREE.Vector4() }, uCell: { value: new THREE.Vector4() }, uA: { value: 1 } } }); this.dm = new THREE.ShaderMaterial({ name: 'piece-dim', vertexShader: QUAD_V, fragmentShader: DARK_F, ...OVER, uniforms: { uA: { value: 0 }, uAt: { value: new THREE.Vector4(0, 0, 1, 1) }, uCell: { value: new THREE.Vector4() } } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.qm); this.quad.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.add(this.quad); this.fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  _dark(r, x, y, w, h, a) { const u = this.dm.uniforms; this.quad.material = this.dm; u.uA.value = a; u.uAt.value.set(x, y, w, h); this.dm.uniformsNeedUpdate = true; r.render(this.flat, this.fc); }
  _draw(r) {
    const n = this.n; if (!n && this.dim < 0.004 && !this.P.length) { if (this.rt && ++this.idle > REST * 60) { this.rt.dispose(); this.rt = null; } return; } this.idle = 0; if (!this.mat) this._make(); const c = this.pipe.canvas, cw = c.clientWidth || 1, ch = c.clientHeight || 1, was = r.getClearAlpha();
    if (n) {
      if (!this.rt) this.rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4, depthBuffer: true, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); const st = r.state.buffers, z = SIZE / CELLS; st.depth.setMask(true); st.color.setMask(true); this.rt.viewport.set(0, 0, SIZE, SIZE); this.rt.scissorTest = false; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(true, true, false);
      for (let i = 0; i < n; i++) { const q = this.L[i], m = this.mesh; m.geometry = q.geo; m.rotation.set(q.tilt, q.spin, 0); m.updateMatrixWorld(true); this.mat.uniforms.uK.value.set(q.hot, q.gone, q.dull, q.gone < 1 ? 1 : 0); this.mat.uniformsNeedUpdate = true; this.rt.viewport.set((i % CELLS) * z, Math.floor(i / CELLS) * z, z, z); r.setRenderTarget(this.rt); r.render(this.one, this.cam); }
    }
    r.setRenderTarget(null); if (this.dim >= 0.004) this._dark(r, 0, 0, 1, 1, this.dim); for (const [x, y, w, h, a] of this.P) this._dark(r, (x + w / 2) / cw * 2 - 1, 1 - (y + h / 2) / ch * 2, w / cw, h / ch, a);
    if (n) { this.quad.material = this.qm; this.qm.uniforms.tIn.value = this.rt.texture; for (let i = 0; i < n; i++) { const q = this.L[i], u = this.qm.uniforms, s = q.size * 0.5; u.uAt.value.set(q.x / cw * 2 - 1, 1 - q.y / ch * 2, s / cw * 2, s / ch * 2); u.uCell.value.set((i % CELLS) / CELLS, Math.floor(i / CELLS) / CELLS, 1 / CELLS, 0); u.uA.value = q.a; this.qm.uniformsNeedUpdate = true; r.render(this.flat, this.fc); } }
    r.setClearAlpha(was);
  }
}
