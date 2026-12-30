// The frame. A low-resolution picture (about 400 lines), shown at a whole number of screen
// pixels per picture pixel:
//   shadow  what stands near, from the sun
//   A       the solid world, HDR, distance in alpha
//   B       the air over it (composite.js), into a second target that shares A's depth
//   C       only on the other side of a door (look.uOther > 0): the same place turned the other way round, from A
//   B+      light and glass drawn over the fog (LAYER.FX), over B or over C
//   bloom   three small blurs
//   screen  tone, grade, grain, ordered dither. Or the drawn look (drawn.js): pipe.setDrawn(true), twice as many lines, not in whole steps
// A guest (pipe.guest = { scene, air, draw(pipe) }) has the picture for itself, with these same buffers: the world is not drawn, draw() is called instead, and calls render(its own scene). air: a pass instead of B (ui/preview.js)
// Depth is reversed and floating point where the browser can, so 5 cm to 10,000 km fits.
import * as THREE from '../three.js';
import { U, LAYER, NOISE_GLSL, casters } from './materials.js';
import { A, COMPOSITE_FRAG } from './composite.js';
import { noiseTexture } from './noise3d.js';
import { DRAWN, Drawn, FINE } from './drawn.js';
import { Mist, FOG_GLSL } from './mist.js';
import { CHEAPER } from './cheaper.js';

const FS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BLUR = `precision highp float; varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uPx; uniform float uThresh;
void main(){ vec3 s = vec3(0.0); float w = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float k = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); vec3 c = texture2D(tIn, vUv + vec2(float(x), float(y)) * uPx).rgb; c = min(c, vec3(24.0)); if (uThresh > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uThresh, uThresh * 2.4, l); } s += c * k; w += k; } gl_FragColor = vec4(s / w, 1.0); }`;
const POST = `precision highp float; varying vec2 vUv; ${NOISE_GLSL}
uniform sampler2D tIn, tB1, tB2, tB3; uniform vec2 uRes; uniform float uExp, uBloom, uLevels, uFade, uVig, uTime, uSat, uGrain, uWarp, uDither; uniform vec3 uLift, uGain, uFadeCol;
vec3 tone(vec3 x){ vec3 a = 1.0 - exp(-x * 1.05); float l = dot(x, vec3(0.2126, 0.7152, 0.0722)), m = 1.0 - exp(-l * 1.05); vec3 b = min(x * (m / max(l, 1e-4)), vec3(1.4)); vec3 c = mix(b, a, 0.55 + 0.45 * smoothstep(0.5, 3.0, l)); return clamp(c, 0.0, 1.0); }
void main(){
  vec2 uv = vUv, q = uv - 0.5; if (uWarp != 0.0) uv = 0.5 + q * (1.0 - uWarp * (0.25 - dot(q, q)) );
  vec3 c = texture2D(tIn, uv).rgb;
  if (uWarp != 0.0) { vec3 s = c; for (int i = 1; i < 6; i++) s += texture2D(tIn, 0.5 + (uv - 0.5) * (1.0 - uWarp * 0.03 * float(i))).rgb; c = s / 6.0; }
  vec3 b = texture2D(tB1, uv).rgb * 0.5 + texture2D(tB2, uv).rgb * 0.7 + texture2D(tB3, uv).rgb * 0.9;
  c = (c + b * uBloom) * uExp;
  c = tone(c); c = pow(c, vec3(1.0 / 2.2));
  float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, uSat);
  c = c * uGain + uLift * (1.0 - c) * (1.0 - l);
  q.x *= uRes.x / uRes.y * 0.72; c *= 1.0 - uVig * smoothstep(0.2, 1.15, dot(q, q) * 2.0);
  c = mix(c, uFadeCol, uFade);
  c += (hash12(gl_FragCoord.xy + fract(uTime * 7.0) * 61.0) - 0.5) * uGrain;
  float d = bayer4(gl_FragCoord.xy) - 0.5; c = floor(c * uLevels + 0.5 + d * uDither) / uLevels;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

// The other side of a door. Not B turned round (its fog and its night would come out white) but made again
// from what is solid: how much light each thing gives back, against how much there is, and that the wrong way
// about. So noon and midnight are the same there. What is far sinks into the dark; the sky is nearly black,
// the sun a hole with a rim. Near a `keep` (you; the thing that grew for you) things have their own colours.
// It works in the light the last step expects, so tone, grain and dither come after it as always.
//   OTHER.keep[i] = { at: an object on the stage or null, r }    OTHER.uPale, uDeep: the two inks of this world, linear
//   OTHER.uGround: against how pale the ground is here, so that snow glows there as soil does
//   OTHER.warm = true: make its target and its program at the next frame, before anybody walks through
//   OTHER.uInv: 1 / exposure, for what is drawn over it and should look the same by day and by night
export const KEEPS = 3;
export const OTHER = { keep: Array.from({ length: KEEPS }, () => ({ at: null, r: 0 })), uKeep: { value: Array.from({ length: KEEPS }, () => new THREE.Vector4()) }, uPale: { value: new THREE.Vector3(0.62, 0.74, 0.80) }, uDeep: { value: new THREE.Vector3(0.10, 0.17, 0.24) }, uInv: { value: 1 }, uGround: { value: 1 }, warm: false };
const TURN = `precision highp float; precision highp sampler3D; varying vec2 vUv; ${NOISE_GLSL}
uniform sampler2D tIn, tScene; uniform sampler3D tNoise; uniform float uOther, uExp, uTime, uAlt, uR, uSunCos, uGround; uniform vec2 uTan, uRes; uniform vec3 uRight, uUpv, uFwd, uPlanet, uSunDir, uSunCol, uSkyCol, uHorCol, uTile, uPale, uDeep; uniform vec4 uSea, uKeep[${KEEPS}];
const vec3 LU = vec3(0.2126, 0.7152, 0.0722);
vec3 show(vec3 c){ return -log(1.0 - min(pow(clamp(c, 0.0, 0.93), vec3(2.2)), 0.9)) / (1.05 * uExp); }      // the light that will come out as this
vec3 turned(vec2 uv, vec3 b){
  vec4 s = texture2D(tScene, uv); if (s.a < 0.0) return b; vec2 q = (uv * 2.0 - 1.0) * uTan; vec3 d = normalize(uFwd + uRight * q.x + uUpv * q.y); float r0 = length(uPlanet), t = s.a > 5e4 ? 1e9 : s.a * 100.0; vec3 up = -uPlanet / r0;
  float mu = dot(d, up), have = dot((uSkyCol + uHorCol) * 0.5 + uSunCol * 0.42 * clamp(dot(up, uSunDir), 0.12, 1.0), LU) + 1e-4; bool wet = false;
  if (uSea.x > 0.5) { float a = uAlt - uSea.y, c = a * (uAlt + uSea.y + 2.0 * uR), h = r0 * mu, k = h * h - c; if (a > 0.0 && k > 0.0 && h < 0.0) { float w = c / (-h + sqrt(k)); if (w < t) { t = w; wet = true; } } }
  if (t > 5e6) {                                                // the sky: next to nothing, a little of its clouds, a breath of light along the edge of the world
    float cl = dot(b, LU) / (dot(uHorCol, LU) + 1e-4), v = 0.035 + 0.05 * smoothstep(1.5, 0.3, cl) + 0.13 * exp(-max(mu, 0.0) * 9.0), rr = sqrt(max(0.0, 1.0 - dot(d, uSunDir)) / (1.0 - uSunCos)), e = rr - 1.0;
    float on = smoothstep(0.002, 0.2, uSunCol.g) * step(0.0, dot(d, uSunDir)); v *= 1.0 - on * smoothstep(1.02, 0.94, rr); return show(mix(uDeep, uPale, 0.25) * v * 1.4 + uPale * on * (0.55 * exp(-e * e * 140.0) + 0.12 * exp(-max(e, 0.0) * 1.6) * step(0.0, e)));
  }
  float dark = exp(-t / 135.0), g, keep = 0.0; vec3 c, p = d * t;
  if (wet) { float x = dot(b, LU) / (dot(uHorCol, LU) + 1e-4); g = 0.42 * pow(1.0 - clamp(pow(x, 0.4545) * 0.95, 0.0, 1.0), 1.2) + 0.05; c = uDeep * 1.5; }
  else {
    vec3 a = s.rgb / have; float l = dot(a, LU), n = 1.0 - pow(1.0 - exp(-l * uGround * 2.2), 0.4545); g = 0.22 + 0.67 * smoothstep(0.10, 0.94, n); vec3 hue = clamp(1.0 - 0.20 * (a / (l + 0.004) - 1.0), 0.65, 1.3); c = hue;
    for (int i = 0; i < ${KEEPS}; i++) if (uKeep[i].w > 0.0) { float k = length(p - uKeep[i].xyz) / uKeep[i].w; keep = max(keep, 1.0 - smoothstep(0.35, 1.0, k)); }
  }
  vec3 o = c * mix(uDeep * 1.25, uPale, smoothstep(0.12, 0.85, g)) * g * (0.06 + 0.94 * dark) + mix(uDeep, uPale, 0.2) * 0.05 * (1.0 - dark);
  if (keep > 0.0) { vec3 a = s.rgb / have; float m = max(a.r, max(a.g, a.b)); a *= 1.25 / (1.0 + m * 0.75); o = mix(o, pow(1.0 - exp(-a * 0.78), vec3(0.4545)), keep); }
  return show(o);
}
void main(){
  vec2 q = vUv - 0.5, uv = vUv; float as = uRes.x / uRes.y; q.x *= as; float r = length(q * vec2(1.0, 0.6)), all = length(vec2(0.5 * as, 0.3)) + 0.12, go = min(1.0, uOther), w = (texture(tNoise, vec3(q * 0.55, uTime * 0.03)).r - 0.5) * 0.5 + (texture(tNoise, vec3(q * 2.1, 0.4 - uTime * 0.05)).g - 0.5) * 0.12;
  float e = go * all * 1.08 - r - w * smoothstep(0.0, 0.25, go) * (1.0 - smoothstep(0.8, 1.0, go)), m = go >= 1.0 ? 1.0 : smoothstep(0.0, 0.055, e), rim = go >= 1.0 ? 0.0 : exp(-abs(e) * 16.0);
  if (rim > 0.01) uv -= q / max(r, 0.02) * vec2(1.0 / as, 1.0) * rim * rim * 0.055;      // the edge of it bends what is behind, like the lip of water
  vec3 b = texture2D(tIn, uv).rgb, c = m > 0.0 ? mix(b, turned(uv, b), m) : b; float line = exp(-e * e * 9000.0) + 0.16 * rim * rim; if (go < 1.0) c += show(uPale * 0.86) * line * (1.0 - go * go);
  gl_FragColor = vec4(c, 1.0);
}`;

// Reversed, floating-point depth, done here because this THREE release's own switch is broken:
// clip space 0..1, near = 1, far (at infinity) = 0. THREE keeps thinking in LESS; we turn it round.
function reverseDepth(gl) {
  const x = gl.getExtension('EXT_clip_control'); if (!x) return false;
  x.clipControlEXT(x.LOWER_LEFT_EXT, x.ZERO_TO_ONE_EXT);
  const f = gl.depthFunc.bind(gl), c = gl.clearDepth.bind(gl), M = { [gl.LESS]: gl.GREATER, [gl.LEQUAL]: gl.GEQUAL, [gl.GREATER]: gl.LESS, [gl.GEQUAL]: gl.LEQUAL };
  gl.depthFunc = (v) => f(M[v] ?? v); gl.clearDepth = (v) => c(1 - v); f(gl.GEQUAL); c(0);
  return true;
}
function projection(cam, reversed) {
  if (!reversed) return;
  const base = Object.getPrototypeOf(cam).updateProjectionMatrix;
  cam.updateProjectionMatrix = function () {
    base.call(this); const e = this.projectionMatrix.elements;
    if (this.isPerspectiveCamera) { e[10] = 0; e[14] = this.near; } else { e[10] = 1 / (this.far - this.near); e[14] = this.far / (this.far - this.near); }
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  };
  cam.updateProjectionMatrix();
}

export class Pipeline {
  constructor(canvas, { lines = 400 } = {}) {
    this.canvas = canvas; this.lines = lines;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false; r.setPixelRatio(1); r.sortObjects = true; r.debug.checkShaderErrors = !!navigator.webdriver;      // asking after errors makes the browser wait for each shader: only the tests ask
    canvas.three = r; canvas.pipe = this; this.guest = null;    // for who only knows the canvas (ui/light.js, ui/preview.js)
    this.reversed = !/norev/.test(location.search) && reverseDepth(r.getContext());
    U.tNoise.value = noiseTexture();
    this.camera = new THREE.PerspectiveCamera(62, 1.6, 0.05, this.reversed ? 2e7 : 60000);
    projection(this.camera, this.reversed); this.camera.layers.enable(LAYER.WORLD);
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), null); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.matrixWorldAutoUpdate = false; this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const sm = (frag, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...o });
    this.composite = sm(COMPOSITE_FRAG, { ...U, ...A }); this.composite.name = 'air'; this.mist = null; this.airFine = null;      // the same with its fog from a table (mist.js): only the drawn look has it, and only if asked for (cheaper.js)
    const black = new THREE.WebGLCubeRenderTarget(1); this.blackCube = black.texture; A.tStars.value = this.blackCube;
    this.blur = sm(BLUR, { tIn: { value: null }, uPx: { value: new THREE.Vector2() }, uThresh: { value: 0 } });
    this.post = sm(POST, { tIn: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, uRes: { value: new THREE.Vector2() }, uExp: { value: 1 }, uBloom: { value: 0.22 }, uLevels: { value: 50 }, uDither: { value: 0.85 }, uFade: { value: 0 }, uFadeCol: { value: new THREE.Vector3(0.027, 0.031, 0.047) }, uVig: { value: 0.3 }, uTime: U.uTime, uSat: { value: 0.96 }, uGrain: { value: 0.012 }, uWarp: { value: 0 }, uLift: { value: new THREE.Vector3(0.012, 0.016, 0.026) }, uGain: { value: new THREE.Vector3(1, 1, 1) } });
    this.look = this.post.uniforms;                             // exposure, fade, vignette, warp... for the game to drive
    this.look.uOther = { value: 0 }; this.turn = null; this.rtC = null;      // 0..1: how far we are on the other side of a door. Its pass is only made when somebody needs it
    // the sun's shadow of what is near
    this.shadowSize = 1024; this.shadowRadius = 70; this.shadows = true;
    this.sun = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sun.layers.set(LAYER.CAST); projection(this.sun, this.reversed);
    this._makeShadow();
    this.drawn = null; this.wants = false; this.flat = false;      // flat: somebody needs the plain picture for a while (the star chart)
    this.resize();
  }
  setDrawn(on) { this.wants = !!on; this.resize(); }
  _makeShadow() {
    const n = this.shadowSize, dt = new THREE.DepthTexture(n, n, THREE.FloatType); dt.format = THREE.DepthFormat; dt.compareFunction = this.reversed ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter;
    this.rtShadow?.dispose(); this.rtShadow = new THREE.WebGLRenderTarget(n, n, { depthTexture: dt, depthBuffer: true }); this.renderer.initRenderTarget(this.rtShadow); U.tShadow.value = dt; U.uShadowTexel.value = 1 / n;
  }
  // choose a whole number of device pixels per picture pixel, so the picture has about `lines` lines
  resize() {
    const dpr = window.devicePixelRatio || 1, w = Math.max(320, Math.round(this.canvas.parentElement ? this.canvas.parentElement.clientWidth : innerWidth) || innerWidth), h = Math.max(200, Math.round(this.canvas.parentElement ? this.canvas.parentElement.clientHeight : innerHeight) || innerHeight);
    const on = DRAWN.on = this.wants && !this.flat, whole = Math.max(1, Math.round(h * dpr / this.lines)), fine = Math.min(this.lines * FINE * (CHEAPER.lines ? 0.86 : 1), CHEAPER.phone && h < 480 ? h * 1.9 : 1e9), k = on ? Math.max(1, h * dpr / fine) : whole; this.scale = (on ? Math.max(1, Math.round(h * dpr / (this.base || this.lines))) : whole) / dpr;      // scale: a pixel of the interface. Drawn, it does not grow when the picture gets coarser
    if (on && !this.drawn) this.drawn = new Drawn(this);
    if (on && CHEAPER.fog && !this.mist) { this.mist = new Mist(this); this.airFine = new THREE.ShaderMaterial({ name: 'air', vertexShader: FS, fragmentShader: '#define FOGGED\n' + COMPOSITE_FRAG.replace('FOG_GLSL', FOG_GLSL), uniforms: { ...U, ...A, ...this.mist.uniforms }, depthTest: false, depthWrite: false }); }
    const W = Math.ceil(w * dpr / k), H = Math.ceil(h * dpr / k);
    const CW = on && k > 1.01 ? Math.round(W * k) : W, CH = on && k > 1.01 ? Math.round(H * k) : H, z = on ? CW / W : k; Object.assign(this.canvas.style, { width: `${W * z / dpr}px`, height: `${CH === H ? H * z / dpr : CH / dpr}px`, imageRendering: on ? 'auto' : 'pixelated' }); if (W === this.w && H === this.h && CW === this.W && CH === this.H) return; this.w = W; this.h = H; this.W = CW; this.H = CH;      // W, H: the canvas. Drawn, it has every point of the screen, and drawn.js brings the picture up to it
    this.renderer.setSize(CW, CH, false); this.drawn?.resize();
    for (const t of [this.rtA, this.rtB, this.rtC, this.b1, this.b2, this.b3]) t?.dispose(); this.rtC = null;
    const hf = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }, depth = new THREE.DepthTexture(W, H, THREE.FloatType); depth.format = THREE.DepthFormat;
    this.rtA = new THREE.WebGLRenderTarget(W, H, { ...hf, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: depth, depthBuffer: true });
    this.rtB = new THREE.WebGLRenderTarget(W, H, { ...hf, depthTexture: depth, depthBuffer: true });
    const s = (d) => new THREE.WebGLRenderTarget(Math.max(1, W >> d), Math.max(1, H >> d), { ...hf, depthBuffer: false });
    this.b1 = s(1); this.b2 = s(2); this.b3 = s(3);
    this.camera.aspect = W / H; this.camera.updateProjectionMatrix(); A.uRes.value.set(W, H); this.look.uRes.value.set(W, H);
  }
  // every point of the target is painted over. Cleared first, a card that works in tiles (Apple's, any phone's) need not fetch what was there before only to lose it
  _full(mat, target) { const r = this.renderer; this.quad.material = mat; r.setRenderTarget(target); r.state.buffers.color.setMask(true); r.clear(true, false, false); r.render(this.qs, this.qc); }

  // the picture so far, turned the other way round, into a target of its own
  _other() {
    if (!this.turn) { this.turn = new THREE.ShaderMaterial({ name: 'other', vertexShader: FS, fragmentShader: TURN, uniforms: { ...U, ...A, ...OTHER, tIn: { value: null }, uOther: this.look.uOther, uExp: this.look.uExp }, depthTest: false, depthWrite: false }); for (const k of ['keep', 'warm', 'uInv']) delete this.turn.uniforms[k]; }
    if (!this.rtC) this.rtC = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthTexture: this.rtB.depthTexture, depthBuffer: true });
    OTHER.warm = false; for (let i = 0; i < KEEPS; i++) { const k = OTHER.keep[i], v = OTHER.uKeep.value[i]; if (k.at) v.set(k.at.position.x, k.at.position.y, k.at.position.z, k.r); else v.w = 0; }
    this.turn.uniforms.tIn.value = this.rtB.texture; this._full(this.turn, this.rtC); return this.rtC;
  }

  // Shaders of something new, handed to the browser before it is first drawn: it works on them beside the game. The first of each kind
  // leaves a material behind that is never thrown away, so that its program outlives the world it came with
  // Its shadow's too, if it throws one: now, late, or later on (userData.casts)
  prepare(list) {
    const r = this.renderer, K = this.kinds || (this.kinds = new Map()), was = r.getRenderTarget(); r.setRenderTarget(this.rtA);
    const one = (o, m, cam) => {
      if (!m?.isShaderMaterial) return; const k = `${m.side}|${m.transparent}|${m.blending}|${o.isSkinnedMesh ? 1 : 0}|${JSON.stringify(m.defines)}`, a = K.get(m.vertexShader) || (K.set(m.vertexShader, new Map()), K.get(m.vertexShader)), b = k + m.fragmentShader; if (a.has(b)) return;
      const u = { ...m.uniforms }, n = new THREE.ShaderMaterial({ name: m.name, defines: m.defines, uniforms: u, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, side: m.side, transparent: m.transparent, blending: m.blending, glslVersion: m.glslVersion }); 
      const old = o.material, kids = o.children; o.material = n; o.children = []; try { r.compile(o, cam, this.qs); } catch (e) { console.error(e); } o.material = old; o.children = kids; for (const q in u) delete u[q]; a.set(b, n);
    };
    const W = this.waits || (this.waits = []), t = performance.now(), wait = (m, late) => { if (late && m.visible && this._made(m) === false) { m.visible = false; W.push({ m, t }); } };
    for (const x of list) x.traverse((o) => { if (!o.material || Array.isArray(o.material)) return; const late = x.userData.late; one(o, o.material, this.camera); wait(o.material, late); if ((late || casters.has(o) || o.userData.casts) && o.material.userData?.shadow) { const m = o.material.userData.shadow(); one(o, m, this.sun); wait(m, late); } });
    if (this.airFine && !this._airs) { this._airs = true; r.setRenderTarget(this.rtB); for (const m of [this.composite, this.airFine]) { this.quad.material = m; r.compile(this.qs, this.qc); } }      // both are used in one flight: neither may be made in the middle of it
    list.length = 0; r.setRenderTarget(was);
  }
  // What is marked userData.late is left out of the picture until its shaders are there, for to draw it sooner is to wait for them, up to a second.
  // Even then the first question about a program (what does it take?) is answered only after all that was drawn before: so one program at a time
  _made(m, ask) { for (const n of this.kinds.get(m.vertexShader)?.values() || []) if (n.fragmentShader === m.fragmentShader) { const p = this.renderer.properties.get(n).currentProgram; if (p?.isReady?.() === false) return false; if (ask && p && !p.asked) { p.asked = true; p.getUniforms(); p.getAttributes(); this._asked = true; } } return true; }
  _waits() { const W = this.waits, t = performance.now(); if (t < this._next) return; this._asked = false; for (let i = 0; i < W.length && !this._asked; i++) if (this._made(W[i].m, true) || t - W[i].t > 3000) { W[i].m.visible = true; W.splice(i--, 1); } if (this._asked) this._next = t + 60; }
  // camera: this.camera, rotation set, position always (0,0,0)
  render(scene) {
    const G = this.guest; if (G && scene !== G.scene) { G.draw(this); return; }
    if (this.waits?.length) this._waits(); const r = this.renderer, cam = this.camera; r.info.reset(); cam.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; scene.updateMatrixWorld();      // once for the three passes over it
    const e = cam.matrixWorld.elements, q = cam.projectionMatrix.elements, x = q[8] / q[0], y = q[9] / q[5]; A.uRight.value.set(e[0], e[1], e[2]); A.uUpv.value.set(e[4], e[5], e[6]); A.uTan.value.set(1 / q[0], 1 / q[5]);
    A.uFwd.value.set(e[0] * x + e[4] * y - e[8], e[1] * x + e[5] * y - e[9], e[2] * x + e[6] * y - e[10]);      // to the middle of the picture, one meter deep: not straight ahead if the view is set off to a side (camera.setViewOffset)
    const D = DRAWN.on ? this.drawn : null; D?.before(); this._shadow(scene); this.passing?.draw(r);
    const st = r.state.buffers; st.depth.setMask(true); st.color.setMask(true);      // clears obey the last material's masks
    r.setRenderTarget(this.rtA); r.setClearColor(0x000000, 1); r.setClearAlpha(60000); r.clear(true, true, false);
    cam.layers.set(LAYER.WORLD); r.render(scene, cam);
    A.tScene.value = this.rtA.texture; const soft = D && !G && this.mist?.able(); if (soft) this.mist.draw(); this._full(G ? G.air : soft ? this.airFine : this.composite, this.rtB);
    OTHER.uInv.value = 1 / Math.max(0.05, this.look.uExp.value); if (OTHER.warm) { this._other(); r.setRenderTarget(this.rtB); }
    const B = this.look.uOther.value > 0 ? this._other() : this.rtB;
    const fa = A.uFogAmb.value, fs = A.uFogSun.value, m0 = B === this.rtC ? Math.max(0, 1 - this.look.uOther.value) : 1; if (m0 < 1) { this._fa = (this._fa || new THREE.Vector3()).copy(fa); this._fs = (this._fs || new THREE.Vector3()).copy(fs); fa.multiplyScalar(m0); fs.multiplyScalar(m0); }      // drifting mist is daylight: there is none there
    cam.layers.set(LAYER.FX); r.render(scene, cam); cam.layers.set(LAYER.WORLD); if (m0 < 1) { fa.copy(this._fa); fs.copy(this._fs); }
    const bl = this.blur.uniforms, down = (src, dst, th) => { bl.tIn.value = src.texture; bl.uPx.value.set(1 / src.width, 1 / src.height); bl.uThresh.value = th; this._full(this.blur, dst); };
    down(B, this.b1, 1.1 / Math.max(0.05, this.look.uExp.value)); down(this.b1, this.b2, 0); down(this.b2, this.b3, 0);
    const p = this.look; p.tIn.value = B.texture; p.tB1.value = this.b1.texture; p.tB2.value = this.b2.texture; p.tB3.value = this.b3.texture;
    if (D) { D.show(); D.after(); } else this._full(this.post, null); this.over?.(r);      // over: what stands on the glass (gfx/showcase.js)
  }
  _shadow(scene) {
    const on = this.shadows && casters.size > 0 && U.uSunCol.value.y > 0.004; U.uShadowOn.value = on ? 1 : 0; if (!on) return;
    const R = this.shadowRadius, s = this.sun, d = U.uSunDir.value, r = this.renderer;
    const fwd = A.uFwd.value, c = this._sc || (this._sc = new THREE.Vector3()); c.copy(this.shadowCenter || fwd).multiplyScalar(this.shadowCenter ? 1 : R * 0.55);
    s.left = s.bottom = -R; s.right = s.top = R; s.near = 0.5; s.far = R * 6; s.up.set(Math.abs(d.y) > 0.95 ? 1 : 0, Math.abs(d.y) > 0.95 ? 0 : 1, 0); s.position.copy(c).addScaledVector(d, R * 3); s.lookAt(c); s.updateMatrixWorld(true);
    // hold it to whole texels of the world, so edges do not crawl. Counted from a place close by (anchor): the sun turns the grid a little every
    // frame, and from far away that little is many texels. When it is left behind, the next one is chosen a whole number of texels from it
    const t = this._st || (this._st = new THREE.Vector3()), k = 2 * R / this.shadowSize, E = this.eye, H = this._an || (this._an = [0, 0, 0]); U.uShadowGrid.value = k; this._sq = (this._sq || new THREE.Quaternion()).copy(s.quaternion).invert();
    if (E) { t.set(H[0] - E[0], H[1] - E[1], H[2] - E[2]); if (!(t.lengthSq() < 4e4)) { t.set(0, 0, 0); for (let i = 0; i < 3; i++) H[i] = E[i]; } const away = t.lengthSq() > 144; t.applyQuaternion(this._sq); if (away) { t.x -= Math.round(t.x / k) * k; t.y -= Math.round(t.y / k) * k; t.z = 0; const n = (this._sn || (this._sn = new THREE.Vector3())).copy(t).applyQuaternion(s.quaternion); H[0] = E[0] + n.x; H[1] = E[1] + n.y; H[2] = E[2] + n.z; } } else t.copy(A.uTile.value).negate().applyQuaternion(this._sq);
    const p = this._sp || (this._sp = new THREE.Vector3()); p.copy(s.position).applyQuaternion(this._sq);
    p.x = Math.round((p.x - t.x) / k) * k + t.x; p.y = Math.round((p.y - t.y) / k) * k + t.y; s.position.copy(p.applyQuaternion(s.quaternion)); s.updateMatrixWorld(true); s.updateProjectionMatrix(); s.matrixWorldInverse.copy(s.matrixWorld).invert();
    const m = U.uShadowMat.value.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse), b = this._bias || (this._bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, this.reversed ? 1 : 0.5, this.reversed ? 0 : 0.5, 0, 0, 0, 1)); m.premultiply(b);
    for (const o of casters) { if (!o.visible) continue; o.userData._m = o.material; o.material = o.material.userData.shadow ? o.material.userData.shadow() : o.material; }
    U.tShadow.value = null; const tl = U.uShadowOn.value; U.uShadowOn.value = 0;
    r.setRenderTarget(this.rtShadow); r.state.buffers.depth.setMask(true); r.state.buffers.color.setMask(true); r.clear(true, true, false); r.render(scene, s);      // its colour is nobody's: cleared, it is not fetched
    for (const o of casters) if (o.userData._m) { o.material = o.userData._m; o.userData._m = null; }
    U.tShadow.value = this.rtShadow.depthTexture; U.uShadowOn.value = tl;
  }
}
