// The other look of the game: drawn instead of pixels. Twice as fine, smooth colours, lighter shade, thin dark
// lines where one thing stands before another and where a surface turns, soft edges.
//   DRAWN.on     whether it is what is shown now (pipeline.js sets it). Panes ask, see sheet()
//   DRAWN.dusk   0..1: how dark it is meant to be, by night, in space, in a cave. The game sets it; there nothing is lightened
// In place of the last pass: the picture with its lines, the stairs taken off its edges, then up to the points of the screen, and crisp. The lines come from
// depth alone, and always from whole pixels: half a pixel aside gives slopes that are not there.
import * as THREE from '../three.js';
import { U, NOISE_GLSL } from './materials.js';
import { A } from './composite.js';
import { CHEAPER } from './cheaper.js';

export const DRAWN = { on: false, dusk: 0 }, FINE = 2;
const SUN = 1.2, SKY = 1.35, OVER = [U.uSkyCol, U.uHorCol, U.uGndCol];

const FS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DRAW = `precision highp float; precision highp sampler3D; varying vec2 vUv; ${NOISE_GLSL}
uniform sampler2D tIn, tB1, tB2, tB3; uniform highp sampler2D tDepth; uniform sampler3D tNoise; uniform vec2 uRes, uTan, uZ; uniform vec3 uRight, uUpv, uFwd, uFadeCol; uniform float uExp, uBloom, uFade, uVig, uWarp, uDusk, uAlt, uSigma; uniform vec2 uWallN; uniform vec4 uSea, uWall, uFront, uGust; uniform vec3 uPlanet;
const vec3 LU = vec3(0.299, 0.587, 0.114);
vec3 tone(vec3 x){ vec3 a = 1.0 - exp(-x * 1.05); float l = dot(x, vec3(0.2126, 0.7152, 0.0722)), m = 1.0 - exp(-l * 1.05); vec3 b = min(x * (m / max(l, 1e-4)), vec3(1.4)); vec3 c = mix(b, a, 0.55 + 0.45 * smoothstep(0.5, 3.0, l)); return clamp(c, 0.0, 1.0); }
float near(vec2 uv){ return max(1e-8, uZ.x + uZ.y * texture2D(tDepth, uv).r); }            // 1 / how far ahead: even along any flat thing
vec3 at(vec2 uv, float z){ vec2 q = (uv * 2.0 - 1.0) * uTan; return (uFwd + uRight * q.x + uUpv * q.y) / z; }
vec3 slope(vec3 c, vec3 r, vec3 l, vec3 u, vec3 d){ r -= c; l = c - l; u -= c; d = c - d; return normalize(cross(dot(r, r) < dot(l, l) ? r : l, dot(u, u) < dot(d, d) ? u : d)); }      // which way a surface turns, from a point and the four about it
void main(){
  vec2 px = 1.0 / uRes, uv = vUv, q = uv - 0.5; if (uWarp != 0.0) uv = 0.5 + q * (1.0 - uWarp * (0.25 - dot(q, q)));
  vec3 c = texture2D(tIn, uv).rgb; if (uWarp != 0.0) { vec3 s = c; for (int i = 1; i < 6; i++) s += texture2D(tIn, 0.5 + (uv - 0.5) * (1.0 - uWarp * 0.03 * float(i))).rgb; c = s / 6.0; }
  // what comes and goes far off is sifted in by single pixels. One odd pixel among those of one thing is no edge, and takes their colour
  vec2 g = (floor(uv * uRes) + 0.5) * px; float z0 = near(g), t = 1.0 / z0; vec2 w = px * max(1.0, floor(uRes.y / 1000.0 * mix(1.0, 0.6, smoothstep(10.0, 120.0, t)) + 0.5)), wx = vec2(w.x, 0.0), wy = vec2(0.0, w.y);
  float x0 = near(g - wx), x1 = near(g + wx), y0 = near(g - wy), y1 = near(g + wy), s = 0.015 * z0, za = z0, zb = z0, zc = z0; bool odd = false;
  if (min(min(x0, x1), min(y0, y1)) > z0 + s || max(max(x0, x1), max(y0, y1)) < z0 - s) { odd = true; c = (texture2D(tIn, g - wx).rgb + texture2D(tIn, g + wx).rgb + texture2D(tIn, g - wy).rgb + texture2D(tIn, g + wy).rgb) * 0.25; x0 = x1 = y0 = y1 = z0; }
  else {
    bool cut = max(max(abs(x0 - z0), abs(x1 - z0)), max(abs(y0 - z0), abs(y1 - z0))) > s; if (cut || t < 90.0) { za = near(g + wx - wy); zb = near(g - wx + wy); zc = near(g + w); }      // on one even thing far off nobody asks for the corners
    if (cut) { bool a = abs(near(g - w) - z0) < s, e = abs(za - z0) < s, f = abs(zb - z0) < s, h = abs(zc - z0) < s;
    if (a && f && abs(x0 - z0) > s) { x0 = z0; odd = true; } if (e && h && abs(x1 - z0) > s) { x1 = z0; odd = true; } if (a && e && abs(y0 - z0) > s) { y0 = z0; odd = true; } if (f && h && abs(y1 - z0) > s) { y1 = z0; odd = true; } }
  }
  vec3 b = texture2D(tB1, uv).rgb * 0.5 + texture2D(tB2, uv).rgb * 0.7 + texture2D(tB3, uv).rgb * 0.9;
  c = pow(tone(c * uExp), vec3(1.0 / 2.2)); if (max(b.r, max(b.g, b.b)) > 0.0) c = 1.0 - (1.0 - c) * (1.0 - pow(tone(b * uBloom * 0.45 * uExp), vec3(1.0 / 1.6)) * 0.6);
  float lift = 0.05 * (1.0 - uDusk); c = lift * vec3(0.95, 0.95, 1.1) + (1.0 - lift) * pow(c, vec3(mix(0.82, 0.97, uDusk))); float l = dot(c, LU);
  c = mix(vec3(l), c, 1.08); c = clamp((c - 0.5) * 1.04 + 0.5, 0.0, 1.0);
  c = mix(c, mix(vec3(0.36, 0.36, 0.45) * (0.35 + l * 1.5), vec3(1.0, 0.97, 0.92) * (0.25 + l * 0.85), smoothstep(0.2, 0.75, l)), 0.12 * (1.0 - uDusk * 0.6));
  // the lines
  float top = max(z0, max(max(x0, x1), max(y0, y1))), low = min(z0, min(min(x0, x1), min(y0, y1)));
  float edge = smoothstep(0.05, 0.16, max(abs(x0 + x1 - 2.0 * z0), abs(y0 + y1 - 2.0 * z0)) / top) * mix(0.3, 1.0, smoothstep(0.15, 1.6, 1.0 / low - 1.0 / top)), turn = 0.0;      // a leaf before the ground: a faint one. A thing before the distance: a full one. A moon by day: none, it would be a ring round nothing
  if (!odd && edge < 0.5 && t < 90.0) { vec3 c0 = at(g, z0), r = at(g + wx, x1), l = at(g - wx, x0), u = at(g + wy, y1), v = at(g - wy, y0), ru = at(g + w, zc), n = slope(c0, r, l, u, v); float m = min(dot(n, slope(r, at(g + 2.0 * wx, near(g + 2.0 * wx)), c0, ru, at(g + wx - wy, za))), dot(n, slope(u, ru, at(g - wx + wy, zb), at(g + 2.0 * wy, near(g + 2.0 * wy)), c0))); turn = (1.0 - smoothstep(0.7, 0.9, m)) * 0.6 * (1.0 - smoothstep(30.0, 90.0, t)); }
  float k = max(edge, turn); if (k > 0.0) k = k * 0.5 * clamp(uRes.y / 700.0, 0.5, 1.0) * mix(1.0, 0.12, smoothstep(8.0, 220.0, 1.0 / top)) * (1.0 - (1.0 - uDusk) * smoothstep(2e4, 4e4, 1.0 / top)) * (0.8 + 0.5 * (texture(tNoise, vec3(uv * uRes / (uRes.y * 0.06), 0.37)).g - 0.5));
  if (uSea.x > 0.5 && uAlt > uSea.y && k > 0.0) { vec3 p = at(g, z0); float r0 = length(uPlanet), h = uAlt + (dot(p, p) - 2.0 * dot(uPlanet, p)) / (2.0 * r0); k *= 1.0 - smoothstep(0.0, 0.6, uSea.y - h); }      // what lies under water has no line
  if (uGust.w > 0.0) k *= mix(1.0, exp(-uSigma / top), min(1.0, uGust.w)); if (uWallN.x > 0.0) k *= 1.0 - uWall.z * smoothstep(0.0, uWallN.x, dot(at(g, top), uFront.xyz) - uWall.x);      // nor what a storm has taken
  c = mix(c, mix(c * 0.28, vec3(0.09, 0.085, 0.13), 0.55), clamp(k, 0.0, 1.0));
  q.x *= uRes.x / uRes.y * 0.72; c *= 1.0 - uVig * 0.6 * smoothstep(0.2, 1.15, dot(q, q) * 2.0); c = mix(c, uFadeCol, uFade);
  c += (bayer8(gl_FragCoord.xy) - 0.5) / 255.0; gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
const SOFT = `precision highp float; varying vec2 vUv; uniform float uLast; uniform sampler2D tIn; uniform vec2 uRes; float L(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
void main(){
  vec2 p = 1.0 / uRes; vec3 m = texture2D(tIn, vUv).rgb, A = texture2D(tIn, vUv - p).rgb, B = texture2D(tIn, vUv + vec2(p.x, -p.y)).rgb, C = texture2D(tIn, vUv + vec2(-p.x, p.y)).rgb, D = texture2D(tIn, vUv + p).rgb; float a = L(A), b = L(B), c = L(C), d = L(D), e = L(m), lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d)));
  #ifdef EVEN
  vec3 r3 = max(m, max(max(A, B), max(C, D))) - min(m, min(min(A, B), min(C, D))); float most = max(r3.r, max(r3.g, r3.b)), busy = most > 0.0255 ? 1.0 : most > 0.0098 ? 0.2 : 0.0;      // under three steps of colour: nothing to do here for those that come after. Under seven: GROW need not look for edges
  #else
  float busy = 1.0;
  #endif
  if (hi - lo < max(0.03, hi * 0.09)) { gl_FragColor = vec4(m, max(busy, uLast)); return; }
  vec2 r = vec2((c + d) - (a + b), (a + c) - (b + d)); r = clamp(r / (min(abs(r.x), abs(r.y)) + max((a + b + c + d) * 0.03125, 0.0078)), -8.0, 8.0) * p;
  vec3 x = 0.5 * (texture2D(tIn, vUv - r / 6.0).rgb + texture2D(tIn, vUv + r / 6.0).rgb), y = x * 0.5 + 0.25 * (texture2D(tIn, vUv - r * 0.5).rgb + texture2D(tIn, vUv + r * 0.5).rgb); float ly = L(y); gl_FragColor = vec4(ly < lo || ly > hi ? x : y, 1.0);
}`;

// The picture brought up to the points of the screen. Plain stretching lays a haze over everything; this looks which way an edge runs,
// draws along it and not across, and then brings back a little of the contrast (after AMD's FSR 1, MIT licence)
const GROW = `precision highp float; varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uRes; float L(vec3 c){ return c.r * 0.5 + c.g + c.b * 0.5; }
void side(inout vec2 dir, inout float len, float w, float a, float b, float c, float d, float e){
  float dc = d - c, cb = c - b, x = max(abs(dc), abs(cb)), dx = d - b; dir.x += dx * w; x = clamp(abs(dx) / max(x, 1e-5), 0.0, 1.0); len += x * x * w;
  float ec = e - c, ca = c - a, y = max(abs(ec), abs(ca)), dy = e - a; dir.y += dy * w; y = clamp(abs(dy) / max(y, 1e-5), 0.0, 1.0); len += y * y * w;
}
void tap(inout vec3 s, inout float sw, vec2 o, vec2 dir, vec2 l, float lob, float clp, vec3 c){
  vec2 v = vec2(o.x * dir.x + o.y * dir.y, o.y * dir.x - o.x * dir.y) * l; float d2 = min(dot(v, v), clp), b = 0.4 * d2 - 1.0, a = lob * d2 - 1.0; b *= b; a *= a; b = 1.5625 * b - 0.5625; float w = b * a; s += c * w; sw += w;
}
void main(){
  #ifdef EVEN
  vec4 m = texture2D(tIn, vUv); if (m.a < 0.203) { gl_FragColor = vec4(m.rgb, min(1.0, m.a * 255.0)); return; }      // nearly one colour all about: no edge to look for
  #endif
  vec2 pp = vUv * uRes - 0.5, fp = floor(pp), q = 1.0 / uRes; pp -= fp; vec2 o = (fp + 0.5) * q;
  #define T(x, y) texture2D(tIn, o + vec2(x, y) * q).rgb
  vec3 b = T(0.0, -1.0), c = T(1.0, -1.0), e = T(-1.0, 0.0), f = T(0.0, 0.0), g = T(1.0, 0.0), h = T(2.0, 0.0), i = T(-1.0, 1.0), j = T(0.0, 1.0), k = T(1.0, 1.0), l = T(2.0, 1.0), n = T(0.0, 2.0), r = T(1.0, 2.0);
  float bL = L(b), cL = L(c), eL = L(e), fL = L(f), gL = L(g), hL = L(h), iL = L(i), jL = L(j), kL = L(k), lL = L(l), nL = L(n), rL = L(r); vec2 dir = vec2(0.0); float len = 0.0;
  side(dir, len, (1.0 - pp.x) * (1.0 - pp.y), bL, eL, fL, gL, jL); side(dir, len, pp.x * (1.0 - pp.y), cL, fL, gL, hL, kL); side(dir, len, (1.0 - pp.x) * pp.y, fL, iL, jL, kL, nL); side(dir, len, pp.x * pp.y, gL, jL, kL, lL, rL);
  float dr = dot(dir, dir); dir = dr < 1.0 / 32768.0 ? vec2(1.0, 0.0) : dir * inversesqrt(dr); len = len * 0.5; len *= len;
  float st = 1.0 / max(abs(dir.x), abs(dir.y)); vec2 l2 = vec2(1.0 + (st - 1.0) * len, 1.0 - 0.5 * len); float lob = 0.5 + (0.21 - 0.5) * len, clp = 1.0 / lob; vec3 s = vec3(0.0); float w = 0.0;
  tap(s, w, vec2(0.0, -1.0) - pp, dir, l2, lob, clp, b); tap(s, w, vec2(1.0, -1.0) - pp, dir, l2, lob, clp, c); tap(s, w, vec2(-1.0, 1.0) - pp, dir, l2, lob, clp, i); tap(s, w, vec2(0.0, 1.0) - pp, dir, l2, lob, clp, j); tap(s, w, -pp, dir, l2, lob, clp, f); tap(s, w, vec2(-1.0, 0.0) - pp, dir, l2, lob, clp, e);
  tap(s, w, vec2(1.0, 1.0) - pp, dir, l2, lob, clp, k); tap(s, w, vec2(2.0, 1.0) - pp, dir, l2, lob, clp, l); tap(s, w, vec2(2.0, 0.0) - pp, dir, l2, lob, clp, h); tap(s, w, vec2(1.0, 0.0) - pp, dir, l2, lob, clp, g); tap(s, w, vec2(1.0, 2.0) - pp, dir, l2, lob, clp, r); tap(s, w, vec2(0.0, 2.0) - pp, dir, l2, lob, clp, n);
  gl_FragColor = vec4(clamp(s / w, min(min(f, g), min(j, k)), max(max(f, g), max(j, k))), 1.0);
}`;
const CRISP = `precision highp float; varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uOut;
void main(){
  vec4 u = texture2D(tIn, vUv);
  #ifdef EVEN
  if (u.a <= 0.0) { gl_FragColor = vec4(u.rgb, LEFT); return; }
  #endif
  vec2 p = 1.0 / uOut; vec3 b = texture2D(tIn, vUv - vec2(0.0, p.y)).rgb, d = texture2D(tIn, vUv - vec2(p.x, 0.0)).rgb, e = u.rgb, f = texture2D(tIn, vUv + vec2(p.x, 0.0)).rgb, h = texture2D(tIn, vUv + vec2(0.0, p.y)).rgb;
  vec3 lo = min(min(b, d), min(f, h)), hi = max(max(b, d), max(f, h)), a = lo / max(4.0 * hi, 1e-3), z = (1.0 - hi) / min(4.0 * lo - 4.0, -1e-3), m = max(-a, z); float k = clamp(max(m.r, max(m.g, m.b)), -0.1875, 0.0) * 0.4;      /* more than this, and thin things glitter when one walks */
  gl_FragColor = vec4(clamp(((b + d + f + h) * k + e) / (4.0 * k + 1.0), 0.0, 1.0), LEFT);
}`;

export class Drawn {
  constructor(pipe) {
    const L = pipe.look, sm = (name, frag, uniforms) => new THREE.ShaderMaterial({ name, defines: { LEFT: CHEAPER.crisp ? 'u.a' : '1.0', ...(CHEAPER.even ? { EVEN: 1 } : {}) }, vertexShader: FS, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false }), n = pipe.camera.near, f = pipe.camera.far;
    this.pipe = pipe; this.rt = null; this.was = [U.uSunCol, ...OVER].map((u) => u.value.clone()); this.tDepth = { value: null }; this.dusk = { value: 0 };
    this.draw = sm('drawn', DRAW, { tIn: L.tIn, tB1: L.tB1, tB2: L.tB2, tB3: L.tB3, tDepth: this.tDepth, tNoise: U.tNoise, uRes: L.uRes, uTan: A.uTan, uZ: { value: pipe.reversed ? new THREE.Vector2(0, 1 / n) : new THREE.Vector2(1 / n, 1 / f - 1 / n) }, uRight: A.uRight, uUpv: A.uUpv, uFwd: A.uFwd, uExp: L.uExp, uBloom: L.uBloom, uFade: L.uFade, uFadeCol: L.uFadeCol, uVig: L.uVig, uWarp: L.uWarp, uDusk: this.dusk, uAlt: A.uAlt, uSea: A.uSea, uPlanet: U.uPlanet, uSigma: A.uSigma, uWallN: A.uWallN, uWall: A.uWall, uFront: U.uFront, uGust: A.uGust });
    // uLast: this is what the screen shows, so nothing may be seen through it
    this.soft = sm('soft', SOFT, { tIn: { value: null }, uRes: L.uRes, uLast: { value: 0 } }); this.grow = sm('grow', GROW, { tIn: { value: null }, uRes: L.uRes }); this.crisp = sm('crisp', CRISP, { tIn: { value: null }, uOut: { value: new THREE.Vector2() } });
  }
  // by day the light is stronger than the pixels have it, and more of it comes from the sky. Put back after the picture: others read these
  before() { const k = 1 - DRAWN.dusk, W = this.was; W[0].copy(U.uSunCol.value); U.uSunCol.value.multiplyScalar(1 + (SUN - 1) * k); for (let i = 0; i < 3; i++) { W[i + 1].copy(OVER[i].value); OVER[i].value.multiplyScalar(1 + (SKY - 1) * k); } }
  after() { U.uSunCol.value.copy(this.was[0]); for (let i = 0; i < 3; i++) OVER[i].value.copy(this.was[i + 1]); }
  show() {
    const P = this.pipe, big = P.W > P.w; this.soft.uniforms.uLast.value = big ? 0 : 1; if (!this.rt) { const t = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }); this.rt = t(P.w, P.h); this.soft.uniforms.tIn.value = this.rt.texture; if (big) { this.rt2 = t(P.w, P.h); this.rt3 = t(P.W, P.H); this.grow.uniforms.tIn.value = this.rt2.texture; this.crisp.uniforms.tIn.value = this.rt3.texture; this.crisp.uniforms.uOut.value.set(P.W, P.H); if (CHEAPER.crisp) { this.rt3.setSize(P.w, P.h); this.crisp.uniforms.tIn.value = this.rt2.texture; this.crisp.uniforms.uOut.value.set(P.w, P.h); this.grow.uniforms.tIn.value = this.rt3.texture; } } }
    this.dusk.value = Math.max(DRAWN.dusk, Math.min(1, P.look.uOther.value)); this.tDepth.value = P.rtA.depthTexture; P._full(this.draw, this.rt); P._full(this.soft, big ? this.rt2 : null); if (big) { const first = CHEAPER.crisp ? this.crisp : this.grow; P._full(first, this.rt3); P._full(first === this.grow ? this.crisp : this.grow, null); }
  }
  resize() { this.rt?.dispose(); this.rt2?.dispose(); this.rt3?.dispose(); this.rt = this.rt2 = this.rt3 = null; }
}

// a pane laid over what is behind it, thinner with the fog. In pixels a pane is every sixth dot of a solid one instead
let _sheet = null;
export const sheet = () => _sheet || (_sheet = new THREE.ShaderMaterial({ name: 'sheet', transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uSkyCol: U.uSkyCol, uHorCol: U.uHorCol, uSunCol: U.uSunCol, uSunDir: U.uSunDir, uSigma: A.uSigma, uMist: A.uMist },
  vertexShader: 'varying vec3 vP, vN; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `precision highp float; varying vec3 vP, vN; uniform vec3 uSkyCol, uHorCol, uSunCol, uSunDir; uniform float uSigma; uniform vec4 uMist;
    void main(){ float t = length(vP); vec3 v = vP / t, n = normalize(vN); if (dot(n, v) > 0.0) n = -n; float f = pow(1.0 - abs(dot(n, v)), 3.0), s = pow(max(0.0, dot(reflect(v, n), uSunDir)), 60.0); gl_FragColor = vec4(mix(vec3(0.10, 0.17, 0.20) * (uHorCol + uSkyCol), uSkyCol * 0.7 + uHorCol * 0.5, 0.25 + 0.6 * f) + uSunCol * s * 0.5, (0.16 + 0.45 * f + 0.4 * s) * exp(-t * (uSigma + uMist.x))); }` }));
