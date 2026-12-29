// How light the picture is behind the words, so they can be pale on the dark and ink on the
// pale. Six thin rows of the finished picture, in twelve pieces each, about twice a second.
// Nothing is ever read back: whatever one reads, with a fence before it or not, the browser waits
// until all it still has to draw is drawn, 40 to 130 ms on a busy card. Instead the card is asked
// yes or no, "is this piece lighter than so much?", in four rounds, each half as coarse as the last.
// Such answers (occlusion queries) come by themselves some frames later, and nobody waits for them.
//   new Light(canvas)     canvas.three: the renderer that draws on it (gfx/pipeline.js), or a flat 2d canvas
//   light.at(x0, x1, y) -> 0..1, fractions of the window    light.hold: no picture is made in this frame, so there is none to look at
import * as THREE from '../three.js';
const ROWS = [0.06, 0.15, 0.29, 0.5, 0.7, 0.9], COLS = 12, TAPS = 10, ROUNDS = 4, N = ROWS.length * COLS;
export class Light {
  constructor(canvas) { this.cv = canvas; this.t = -1; this.sums = null; this.n = 0; this.fresh = 0; this.round = 0; this.got = N; }
  tick(dt) {                                                   // from the game's own frame, before it draws: the picture is taken just after
    this.t += dt; if (!this.cv || this.off) return; if (this.got < N) { this._hear(); return; } if (this.round) { this._round(); return; }
    if (this.t < 0.45 || this.hold) return; this.t = 0; queueMicrotask(() => { try { this._ask(); } catch (e) { console.warn('light:', e); this.off = true; } });
  }
  _ask() {
    const w = this.cv.width, h = this.cv.height; if (w < 8 || h < 8) return;
    if (!this.cv.three) {
      const c = this.c2 || (this.c2 = this.cv.getContext('2d')); if (!c) { this.off = true; return; } const l = new Float32Array(w * ROWS.length);
      ROWS.forEach((r, j) => { const d = c.getImageData(0, Math.floor(r * h), w, 1).data; for (let i = 0; i < w; i++) l[j * w + i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255; }); this._read(l, w); return;
    }
    if (!this.scene) this._make(); if (!this.able) return; const r = this.cv.three, gl = r.getContext(); if (gl.isContextLost()) return;
    r.setRenderTarget(null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb); ROWS.forEach((q, i) => { const y = Math.min(h - 1, Math.floor((1 - q) * h)); gl.blitFramebuffer(0, y, w, y + 1, 0, i, COLS * TAPS, i + 1, gl.COLOR_BUFFER_BIT, gl.LINEAR); }); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.v.fill(0); this.round = 1;
  }
  _make() {
    const r = this.cv.three, gl = r.getContext(), o = { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }, at = { value: new THREE.Vector3() };
    this.small = new THREE.WebGLRenderTarget(COLS * TAPS, ROWS.length, o); this.dot = new THREE.WebGLRenderTarget(1, 1, o); r.initRenderTarget(this.small); this.fb = r.properties.get(this.small).__webglFramebuffer; this.v = new Float32Array(N);
    const m = new THREE.ShaderMaterial({ name: 'light', depthTest: false, depthWrite: false, uniforms: { tIn: { value: this.small.texture }, uAt: at }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `precision highp float; uniform sampler2D tIn; uniform vec3 uAt; void main(){ float l = 0.0; for (int i = 0; i < ${TAPS}; i++) l += dot(texelFetch(tIn, ivec2(int(uAt.x) * ${TAPS} + i, int(uAt.y)), 0).rgb, vec3(0.299, 0.587, 0.114)); if (l < uAt.z * ${TAPS}.0) discard; gl_FragColor = vec4(1.0); }` });
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.cam = new THREE.Camera(); this.q = [];
    for (let i = 0; i < N; i++) { const q = gl.createQuery(), x = new THREE.Mesh(g, m); this.q.push(q); x.frustumCulled = false; x.onBeforeRender = () => { at.value.set(i % COLS, Math.floor(i / COLS), this.v[i] + 0.5 ** this.round); m.uniformsNeedUpdate = true; gl.beginQuery(gl.ANY_SAMPLES_PASSED, q); }; x.onAfterRender = () => gl.endQuery(gl.ANY_SAMPLES_PASSED); this.scene.add(x); }
    r.compileAsync(this.scene, this.cam).then(() => { this.able = true; }, () => { this.off = true; });
  }
  _round() { const r = this.cv.three, was = r.getRenderTarget(); r.setRenderTarget(this.dot); r.render(this.scene, this.cam); r.setRenderTarget(was); this.got = 0; }
  _hear() {
    const gl = this.cv.three.getContext(); while (this.got < N) { const q = this.q[this.got]; if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return; if (gl.getQueryParameter(q, gl.QUERY_RESULT)) this.v[this.got] += 0.5 ** this.round; this.got++; }
    if (++this.round > ROUNDS) { for (let i = 0; i < N; i++) this.v[i] += 0.5 ** (ROUNDS + 1); this.round = 0; this._read(this.v, COLS); }
  }
  _read(l, w) { if (!this.sums || this.n !== w) { this.n = w; this.sums = ROWS.map(() => new Float32Array(w + 1)); } for (let r = 0, i = 0; r < ROWS.length; r++) { const s = this.sums[r]; for (let x = 0; x < w; x++, i++) s[x + 1] = s[x] + l[i]; } this.fresh++; }
  // the pieces at either end count by as much of them as lies between x0 and x1
  at(x0, x1, y) { if (!this.sums) return 0; const n = this.n, a = Math.max(0, Math.min(n - 0.01, x0 * n)), b = Math.max(a + 0.01, Math.min(n, x1 * n)); let r = 0; for (let i = 1; i < ROWS.length; i++) if (Math.abs(ROWS[i] - y) < Math.abs(ROWS[r] - y)) r = i; const s = this.sums[r], S = (x) => { const k = Math.min(n - 1, Math.floor(x)); return s[k] + (s[k + 1] - s[k]) * (x - k); }; return (S(b) - S(a)) / (b - a); }
}
