// The coffee machine, and the cup. Black iron, a glass of water that warms to amber, a
// copper neck over a cone, a carafe with a wooden collar on a warm plate.
//   machine.update(dt, t, brewing 0..1)   the whole of making it is a function of that number
//   machine.pour(p 0..1, cup)             the carafe leaves its plate, tilts over the cup, returns
//   new Cup()  .root .fill .setDrink({ color, glow, tint })   its handle toward +x, 9.5 cm tall
// Machine frame: y = 0 on the counter, +z toward whoever stands at it, +x to their right.
import * as THREE from '../three.js';
import { Mesher, spline } from '../gfx/kit.js';
import { lit, glowMat, halo, fx, cast, U } from '../gfx/materials.js';
import { hex, mix, INK } from '../core/color.js';
import { clamp, lerp, smooth } from '../core/math.js';

export const COFFEE = hex('#1a0d07');
const IRON = hex('#17191c'), EDGE = hex('#2c3035'), COPPER = hex('#a0623c'), BRASS = hex('#a3814a'), WOOD = hex('#6b4527'), ENAMEL = hex('#c9c8bc'), RIM = hex('#1d2430');

// ---- see-through things: thin glass that catches light at its edges
export function glassware({ color = [0.6, 0.72, 0.78], rim = 0.5, fill = 0.02, side = THREE.DoubleSide } = {}) {
  return new THREE.ShaderMaterial({
    name: 'glassware', transparent: true, depthWrite: false, side, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...U, uColor: { value: new THREE.Vector3(...color) }, uRim: { value: rim }, uFill: { value: fill } },
    vertexShader: 'varying vec3 vP, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; uniform vec3 uColor, uCabAmb, uCabUp, uSkyCol, uHorCol, uLightCol[8]; uniform vec4 uLightPos[8]; uniform float uRim, uFill; varying vec3 vP, vN;
      void main(){ vec3 V = -normalize(vP), N = normalize(vN); if (dot(N, V) < 0.0) N = -N; float c = clamp(dot(N, V), 0.0, 1.0), fr = pow(1.0 - c, 3.0); vec3 R = reflect(-V, N), s = vec3(0.0);
        for (int i = 0; i < 8; i++) { vec4 l = uLightPos[i]; if (l.w <= 0.0) continue; vec3 d = l.xyz - vP; float r2 = dot(d, d); if (r2 > l.w * l.w) continue; float q = max(0.0, dot(R, d) / sqrt(r2)); s += uLightCol[i] * (pow(q, 60.0) * 0.9 + 0.05 * fr) / (1.0 + r2 * 0.35); }
        vec3 e = uCabAmb * 2.0 + (uHorCol + uSkyCol) * 0.10; vec3 col = uColor * e * (uFill + fr * uRim) + s; gl_FragColor = vec4(col, clamp(uFill + fr * uRim * 0.55, 0.0, 1.0)); }`,
  });
}

// ---- steam: one soft ribbon that turns to the eye and never repeats
export function steam(w = 0.12, h = 0.34, seed = 0) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
  const mat = glowMat({ kind: 'flat', fogged: 0, color: [1, 1, 1], power: 0, uniforms: { tNoise: U.tNoise, uSize: { value: new THREE.Vector2(w, h) }, uSeed: { value: seed } }, pars: 'uniform highp sampler3D tNoise; uniform vec2 uSize; uniform float uSeed;',
    vert: 'vec3 c0 = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, up = normalize(modelMatrix[1].xyz), R = normalize(cross(up, -c0)); vUv = uv; float k = uv.y; vP = c0 + R * position.x * uSize.x * (0.55 + 1.1 * k) + up * position.y * uSize.y; vN = -normalize(c0); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); if (true) return;',
    frag: 'float y = vUv.y, T = uTime; float sx = q.x + (texture(tNoise, vec3(uSeed, y * 0.55 - T * 0.11, T * 0.03)).r - 0.5) * 1.5 * y; float n = texture(tNoise, vec3(sx * 0.16 + uSeed, y * 0.42 - T * 0.13, T * 0.045)).r, n2 = texture(tNoise, vec3(sx * 0.4, y * 0.9 - T * 0.22, T * 0.07 + uSeed)).g; float f = smoothstep(0.46, 0.80, n * 0.65 + n2 * 0.42); a = f * smoothstep(1.0, 0.25, abs(sx)) * smoothstep(0.0, 0.12, y) * pow(1.0 - y, 1.3);' });
  const o = new THREE.Mesh(g, mat); fx(o, 7); o.frustumCulled = false; return o;
}

// a body of liquid inside a lathe profile, whose level moves
class Liquid {
  constructor(profile, sides, mat) {
    this.pro = profile; this.n = sides; this.rows = 7; const g = new THREE.BufferGeometry(), v = (this.rows + 1) * sides + 1; this.pos = new Float32Array(v * 3); const nor = new Float32Array(v * 3), col = new Float32Array(v * 3).fill(1), mt = new Float32Array(v * 4), I = [];
    for (let i = 0; i < v; i++) { mt[i * 4 + 2] = 0.8; mt[i * 4 + 3] = 1; }
    for (let r = 0; r < this.rows; r++) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, a = r * sides + i, b = r * sides + j; if (r < this.rows - 1) I.push(a, b, b + sides, a, b + sides, a + sides); const s = Math.sin(i / sides * 6.2832), c = Math.cos(i / sides * 6.2832); nor.set([s, 0, c], a * 3); }
    for (let i = 0; i < sides; i++) { nor.set([0, 1, 0], (this.rows * sides + i) * 3); I.push(this.rows * sides + i, this.rows * sides + (i + 1) % sides, v - 1); } nor.set([0, 1, 0], (v - 1) * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mat', new THREE.BufferAttribute(mt, 4)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.level = -1; this.set(0);
  }
  r(y) { const P = this.pro; for (let i = 0; i < P.length - 1; i++) if (y <= P[i + 1][1]) return lerp(P[i][0], P[i + 1][0], clamp((y - P[i][1]) / (P[i + 1][1] - P[i][1] || 1), 0, 1)); return P[P.length - 1][0]; }
  set(level) {                                                  // 0..1
    if (Math.abs(level - this.level) < 0.002) return; this.level = level; const y0 = this.pro[0][1], y1 = lerp(y0, this.pro[this.pro.length - 1][1], level), { pos, n, rows } = this;
    for (let r = 0; r <= rows; r++) { const y = r >= rows - 1 ? y1 : lerp(y0, y1, r / (rows - 1)), R = this.r(y); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, o = (r * n + i) * 3; pos[o] = Math.sin(a) * R; pos[o + 1] = y; pos[o + 2] = Math.cos(a) * R; } }
    const o = pos.length - 3; pos[o] = 0; pos[o + 1] = y1; pos[o + 2] = 0; this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.visible = level > 0.01;
  }
}
export { Liquid };
const liquidMat = (color) => lit({ interior: true, tint: color, glow: 1 });

const mug = (b, r = 0.041, h = 0.092, body = ENAMEL, rim = RIM, low = false) => {
  if (low) b.lathe([[0, 0.002], [r * 0.9, 0], [r, h * 0.3], [r, h], [r * 0.9, h], [0, 0.02]], { sides: 9, color: (u, v, p) => (p[1] > h - 0.006 ? rim : body), mat: { gloss: 0.6 } });
  else b.lathe([[0, 0.004], [r * 0.8, 0], [r * 0.95, 0.008], [r, h * 0.35], [r, h - 0.004], [r * 1.02, h], [r * 0.93, h], [r * 0.9, h * 0.4], [r * 0.8, 0.012], [0, 0.01]], { sides: 14, color: (u, v, p) => (p[1] > h - 0.006 ? rim : body), mat: (u, v, p) => ({ gloss: 0.6, ao: v > 0.65 ? 0.45 : 1 }) });
  const P = []; const q = low ? 4 : 7; for (let i = 0; i <= q; i++) { const a = -1.25 + i / q * 2.5; P.push([r * 0.93 + Math.cos(a) * 0.027, h * 0.5 + Math.sin(a) * 0.029, 0]); } b.tube(P, 0.0055, { sides: low ? 3 : 5, color: body, mat: { gloss: 0.6 } });
  return b;
};
export { mug };

export class Cup {
  constructor({ body = ENAMEL, rim = RIM } = {}) {
    this.root = new THREE.Group(); this.mesh = cast(new THREE.Mesh(mug(new Mesher(), 0.041, 0.092, body, rim).build({ crease: 50 }), lit({ interior: true }))); this.root.add(this.mesh);
    this.liquid = new Liquid([[0.032, 0.012], [0.0368, 0.04], [0.0375, 0.08]], 12, liquidMat(COFFEE)); this.root.add(this.liquid.mesh);
    this.steam = steam(0.10, 0.34, 0.31); this.steam.position.y = 0.08; this.root.add(this.steam); this.heat = 0; this.fill = 0; this.tint = [1, 1, 1];
    this.grip = { right: [0.066, 0.046, 0], left: [-0.041, 0.045, 0.012], lip: [0, 0.092, 0.041] };
  }
  set fill(v) { this._f = v; this.liquid.set(v); } get fill() { return this._f; }
  setDrink({ color = COFFEE, glow = 0, tint = null } = {}) { const u = this.liquid.mesh.material.uniforms; u.uTint.value.set(...color); const M = this.liquid.mesh.geometry.attributes.mat; for (let i = 0; i < M.count; i++) M.setX(i, glow / 3.984); M.needsUpdate = true; if (tint) this.tint = tint; }
  // light: colour the steam is lit with
  update(dt, t, light = [0.3, 0.3, 0.32]) { this.steam.material.uniforms.uPower.value = this._f > 0.02 ? 1.5 : 0; const c = this.steam.material.uniforms.uColor.value; c.set(light[0] * this.tint[0], light[1] * this.tint[1], light[2] * this.tint[2]); this.steam.visible = this._f > 0.02; }
}

const CARAFE = [[0.0, 0.004], [0.060, 0.0], [0.074, 0.016], [0.078, 0.045], [0.066, 0.085], [0.040, 0.118], [0.032, 0.132], [0.040, 0.155], [0.058, 0.185]];
export const PLATE = [0, 0.062, 0.055], CUP_REST = [0.235, 0, 0.10], TANK = [0, 0.50, -0.095];

export class CoffeeMachine {
  constructor() {
    this.root = new THREE.Group(); const b = new Mesher(), M = lit({ interior: true });
    const iron = { gloss: 0.35 }, met = { gloss: 0.75 };
    b.paint(IRON, iron).box(0.30, 0.05, 0.36, { bevel: 0.012 }); b.push().translate(0, 0.05, 0); b.paint(EDGE, met).box(0.285, 0.006, 0.345); b.pop();
    for (const x of [-0.12, 0.12]) for (const z of [-0.145, 0.145]) { b.push().translate(x, -0.006, z); b.paint([0.01, 0.01, 0.01]).lathe([[0.016, 0], [0.018, 0.012]], { sides: 6 }); b.pop(); }
    // the column, tapering, ribbed for cooling at its foot
    b.push().translate(0, 0.05, -0.095); b.grid([[0.085, 0.062, 0], [0.074, 0.054, 0.03], [0.064, 0.048, 0.2], [0.066, 0.05, 0.38], [0.078, 0.066, 0.42], [0.078, 0.066, 0.432]].map(([w, d, y]) => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.2832 + 0.2618, c = Math.sin(a), s = Math.cos(a), p = 0.55; return [Math.sign(c) * Math.pow(Math.abs(c), p) * w, y, Math.sign(s) * Math.pow(Math.abs(s), p) * d]; })), { wrap: true, color: IRON, mat: iron });
    for (let i = 0; i < 5; i++) { b.push().translate(0, 0.045 + i * 0.022, 0); b.paint(EDGE, iron).box(0.146, 0.007, 0.112, { bevel: 0.003 }); b.pop(); }
    b.pop();
    // the glass of water: caps and rods (the glass itself is drawn after the fog)
    b.push().translate(...TANK); b.paint(BRASS, met).lathe([[0, -0.022], [0.066, -0.022], [0.078, -0.012], [0.078, 0.004], [0.066, 0.01], [0, 0.01]], { sides: 16 }); b.push().translate(0, 0.19, 0); b.lathe([[0, -0.004], [0.07, -0.004], [0.079, 0.004], [0.079, 0.014], [0.06, 0.026], [0.018, 0.032], [0.014, 0.046], [0.02, 0.054], [0.014, 0.064], [0, 0.066]], { sides: 16 }); b.pop();
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832 + 0.785; b.tube([[Math.sin(a) * 0.074, 0, Math.cos(a) * 0.074], [Math.sin(a) * 0.074, 0.19, Math.cos(a) * 0.074]], 0.0035, { sides: 4, color: BRASS, mat: met }); } b.pop();
    // the copper neck, up from the column's side, over, and down to the cone
    b.tube(spline([[0.074, 0.40, -0.095], [0.108, 0.42, -0.085], [0.116, 0.50, -0.06], [0.104, 0.575, -0.015], [0.062, 0.60, 0.035], [0.016, 0.575, 0.055], [0, 0.53, 0.055]], 4), 0.0085, { sides: 7, color: COPPER, mat: met });
    b.push().translate(0, 0.50, 0.055); b.paint(COPPER, met).lathe([[0, 0], [0.026, 0], [0.028, 0.008], [0.012, 0.026], [0.009, 0.036]], { sides: 10 }); b.pop();
    // the bracket and the cone
    b.tube([[0, 0.385, -0.07], [0, 0.39, -0.03]], 0.014, { sides: 6, color: IRON, mat: iron });
    { const R = []; for (let i = 0; i <= 17; i++) { const a = i / 16 * 6.2832; R.push([Math.sin(a) * 0.068, 0.39, 0.055 + Math.cos(a) * 0.068]); } b.tube(R, 0.0075, { sides: 5, cap: false, color: BRASS, mat: met }); }
    b.push().translate(0, 0.262, 0.055); b.paint(hex('#22262a'), { gloss: 0.55 }).lathe([[0.016, 0], [0.024, 0.012], [0.03, 0.03], [0.066, 0.118], [0.082, 0.165], [0.086, 0.166], [0.08, 0.158], [0.062, 0.114], [0.02, 0.03]], { sides: 18, mat: (u, v) => ({ gloss: 0.55, ao: v > 0.62 ? 0.5 : 1 }) });
    b.paint(hex('#8a7a62')).lathe([[0.074, 0.17], [0.071, 0.162], [0.055, 0.115], [0.0, 0.104]], { sides: 18, color: (u, v) => (v > 0.55 ? hex('#1d110a') : hex('#9a8b72')), mat: { gloss: 0.1, ao: 0.8 } }); b.pop();
    // switch, dial, a maker's plate worn smooth
    b.push().translate(0.085, 0.03, 0.182); b.paint(BRASS, met).push().rotateX(Math.PI / 2).lathe([[0, -0.004], [0.013, -0.004], [0.013, 0.004], [0.006, 0.006], [0, 0.006]], { sides: 10 }).pop(); b.push().rotateX(0.6); b.paint(ENAMEL, met).box(0.006, 0.024, 0.006, { bevel: 0.002 }); b.pop(); b.pop();
    b.push().translate(0, 0.33, -0.044).rotateX(Math.PI / 2); b.paint(BRASS, met).lathe([[0, -0.01], [0.031, -0.006], [0.031, 0.006], [0.026, 0.008]], { sides: 14 }); b.paint(hex('#c9c3ae'), { gloss: 0.4, glow: 0.15 }).disc(0.026, { sides: 14, y: 0.005 }); b.paint([0.02, 0.02, 0.02]).box(0.003, 0.002, 0.03, { y: 0.006 }); b.pop();
    b.push().translate(-0.05, 0.026, 0.181); b.paint(BRASS, met).box(0.09, 0.022, 0.004, { center: true }); b.pop();
    // the plate the carafe stands on
    b.push().translate(0, 0.056, 0.055); b.paint(hex('#26292c'), { gloss: 0.5 }).lathe([[0.086, 0], [0.086, 0.004], [0.078, 0.006], [0, 0.006]], { sides: 20 }); b.pop();
    this.body = cast(new THREE.Mesh(b.build({ crease: 38 }), M)); this.root.add(this.body); this.triangles = b.triangles;

    // lights of its own: the ring of the plate, the button
    const g = new Mesher(); g.push().translate(0, 0.0605, 0.055); g.paint(hex('#e0602a'), { glow: 1 }).disc(0.085, { sides: 24, inner: 0.079, y: 0.0012 }); g.pop(); this.ring = new THREE.Mesh(g.build(), lit({ interior: true })); this.root.add(this.ring);
    const bt = new Mesher(); bt.push().translate(0.112, 0.03, 0.182).rotateX(Math.PI / 2); bt.paint(INK.warm, { glow: 1 }).lathe([[0.007, 0], [0.006, 0.004], [0, 0.005]], { sides: 8 }); bt.pop(); this.button = new THREE.Mesh(bt.build(), lit({ interior: true })); this.root.add(this.button);
    // water, and its glass
    this.water = new Liquid([[0.062, 0], [0.064, 0.01], [0.064, 0.17]], 14, lit({ interior: true, tint: [0.10, 0.13, 0.14] })); this.water.mesh.position.set(TANK[0], TANK[1] + 0.011, TANK[2]); this.root.add(this.water.mesh); const wm = this.water.mesh.geometry.attributes.mat; for (let i = 0; i < wm.count; i++) wm.setX(i, 1 / 3.984);
    const gl = new Mesher().lathe([[0.071, 0.008], [0.071, 0.186]], { sides: 18 }); this.glass = new THREE.Mesh(gl.build(), glassware({ rim: 0.7 })); this.glass.position.set(...TANK); fx(this.glass, 3); this.root.add(this.glass);
    this.glow = halo(INK.warm, 0, 0.30, { fogged: 0 }); this.glow.position.set(TANK[0], TANK[1] + 0.09, TANK[2]); this.root.add(this.glow);
    // carafe: glass, a wooden collar with a leather tie, coffee
    this.carafe = new THREE.Group(); const cg = new Mesher().lathe(CARAFE, { sides: 20, warp: (a, r, y) => [r * (y > 0.16 && Math.cos(a) > 0.86 ? 1.22 : 1), y] }); this.cglass = new THREE.Mesh(cg.build({ crease: 60 }), glassware({ rim: 0.8, fill: 0.03 })); fx(this.cglass, 3); this.carafe.add(this.cglass);
    const co = new Mesher(); co.push().translate(0, 0.104, 0); co.paint(WOOD, { gloss: 0.4 }).lathe([[0.053, 0], [0.046, 0.016], [0.041, 0.028], [0.046, 0.044], [0.052, 0.054], [0.046, 0.054], [0.034, 0.028], [0.047, 0]], { sides: 16 }); co.pop(); co.push().translate(0, 0.132, 0); co.paint(hex('#3a2115'), { gloss: 0.3 }).lathe([[0.043, -0.005], [0.046, 0], [0.043, 0.005]], { sides: 14 }); co.push().translate(0.02, -0.004, 0.045); co.ball(0.008, { detail: 1 }); co.pop(); co.pop(); this.collar = cast(new THREE.Mesh(co.build({ crease: 40 }), M)); this.carafe.add(this.collar);
    this.coffee = new Liquid([[0.056, 0.006], [0.071, 0.018], [0.0745, 0.045], [0.063, 0.085], [0.048, 0.104]], 16, liquidMat(COFFEE)); this.carafe.add(this.coffee.mesh); this.carafe.position.set(...PLATE); this.root.add(this.carafe);
    // the thread of coffee
    const st = new Mesher().paint([1, 1, 1], { gloss: 0.9 }).tube([[0, 0, 0], [0, -0.25, 0], [0, -0.5, 0], [0, -0.75, 0], [0, -1, 0]], [0.0036, 0.0028, 0.0024, 0.0022, 0.002], { sides: 5, cap: false }); this.stream = new THREE.Mesh(st.build(), liquidMat([0.05, 0.022, 0.01])); this.stream.position.set(0, 0.262, 0.055); this.root.add(this.stream);
    this.spill = new THREE.Mesh(this.stream.geometry, this.stream.material); this.spill.visible = false; this.root.add(this.spill);
    this.steamA = steam(0.11, 0.30, 0.1); this.steamA.position.set(0, 0.43, 0.055); this.steamB = steam(0.07, 0.22, 0.6); this.steamB.position.set(0, 0.235, 0.075); this.root.add(this.steamA, this.steamB);
    this.level = 0; this.warm = 0; this.pourP = 0; this._brew = 0; this.drink = { color: COFFEE, glow: 0 };
  }
  // what is in the carafe: coffee by itself, or something steeped in it, faintly alight
  setDrink({ color = COFFEE, glow = 0 } = {}) { this.drink = { color, glow }; for (const o of [this.coffee.mesh]) { o.material.uniforms.uTint.value.set(...color); const M = o.geometry.attributes.mat; for (let i = 0; i < M.count; i++) M.setX(i, glow / 3.984); M.needsUpdate = true; } this.stream.material.uniforms.uTint.value.set(...mix(color, [0.05, 0.022, 0.01], 0.4)); }
  // the carafe over a cup standing at `at` (machine frame)
  pour(p, at = CUP_REST, cup = null) {
    this.pourP = p; const c = this.carafe; if (p <= 0 || p >= 1) { c.position.set(...PLATE); c.rotation.set(0, 0, 0); this.spill.visible = false; return; }
    const up = smooth(0, 0.16, p) * (1 - smooth(0.84, 1, p)), go = smooth(0.08, 0.32, p) * (1 - smooth(0.70, 0.92, p)), tilt = smooth(0.28, 0.42, p) * (1 - smooth(0.60, 0.72, p));
    const yaw = Math.PI / 2 * go, a = tilt * 1.02, sy = 0.185, sz = 0.07, y = at[1] + 0.155;    // lip in the carafe's frame
    const lip = [Math.sin(yaw) * (sz * Math.cos(a) + sy * Math.sin(a)), sy * Math.cos(a) - sz * Math.sin(a), Math.cos(yaw) * (sz * Math.cos(a) + sy * Math.sin(a))];
    const T = [at[0] - lip[0], y - lip[1] + 0.02 * (1 - tilt), at[2] - lip[2]]; c.position.set(lerp(PLATE[0], T[0], go), lerp(PLATE[1] + 0.1 * up, T[1], go), lerp(PLATE[2] + 0.05 * up, T[2], go)); c.rotation.set(a, yaw, 0, 'YXZ');
    const run = smooth(0.38, 0.43, p) * (1 - smooth(0.60, 0.64, p)); this.spill.visible = run > 0.05; if (this.spill.visible) { this.spill.position.set(at[0], y, at[2]); this.spill.scale.set(1.3 * run, 0.15 - 0.055 * smooth(0.4, 0.62, p), 1.3 * run); }
    const f = smooth(0.42, 0.63, p); if (cup) cup.fill = Math.max(cup.fill, f * 0.92); if (p < 0.3 || this._lv0 === undefined) this._lv0 = this.level; this.level = Math.min(this.level, Math.max(0, this._lv0 - f * 0.4));
  }
  update(dt, t, brew, light = [0.3, 0.3, 0.3], power = 1) {
    const on = smooth(0, 0.03, brew) * (1 - smooth(0.97, 1, brew)), hot = smooth(0.02, 0.24, brew) * (1 - smooth(0.9, 1, brew)), drip = smooth(0.2, 0.26, brew) * (1 - smooth(0.88, 0.94, brew));
    if (brew > 0) this.level = smooth(0.2, 0.95, brew) * 0.95; this.warm = lerp(this.warm, Math.max(on, this.level > 0.05 ? 0.55 : 0), 1 - Math.exp(-dt * 1.2)); if (brew > 0) this.warm = Math.max(this.warm, on);
    this.coffee.set(clamp(this.level, 0, 1)); this.water.set(brew > 0 ? lerp(0.95, 0.12, smooth(0.2, 0.92, brew)) : 0.95);
    const w = this.water.mesh.material.uniforms; w.uTint.value.set(lerp(0.10, 1.0, hot), lerp(0.13, 0.48, hot), lerp(0.14, 0.17, hot)); w.uGlow.value = (0.12 + hot * (1.25 + 0.12 * Math.sin(t * 9) * Math.sin(t * 3.7))) * power; this.glow.material.uniforms.uPower.value = hot * 0.34 * power;
    this.ring.material.uniforms.uGlow.value = this.warm * 1.5 * power; this.button.material.uniforms.uGlow.value = (0.25 + 1.9 * on) * power;
    const dr = drip * (0.45 + 0.55 * smooth(-0.2, 0.5, Math.sin(t * 5.3) + 0.8 * Math.sin(t * 2.1))); this.stream.visible = drip > 0.02; this.stream.scale.set(dr, 0.262 - PLATE[1] - lerp(0.006, 0.1, this.level), dr);
    this.steamA.visible = hot > 0.02 || drip > 0.02; this.steamA.material.uniforms.uPower.value = 1.1 * Math.max(hot * smooth(0.12, 0.25, brew), drip); this.steamA.material.uniforms.uColor.value.set(...light);
    this.steamB.visible = this.level > 0.06 && this.pourP <= 0; this.steamB.material.uniforms.uPower.value = 0.7 * smooth(0.06, 0.3, this.level); this.steamB.material.uniforms.uColor.value.set(...light);
  }
}
