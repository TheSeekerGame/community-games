// What the Seeker holds. The tuning fork is the one tool of the game; it rides on the pack
// when the hands are free. The rest come out when they are wanted: the thermos and its cup,
// a folding rod with a line, a lantern, a slate, or anything the game puts in the hand.
//
// Held things are children of hand sockets: +y runs along what is gripped, out past the thumb.
import * as THREE from '../three.js';
import { Mesher, bezier } from '../gfx/kit.js';
import { lit, cast, casters, glowMat, fx, U } from '../gfx/materials.js';
import { INK, mix, blend, scale } from '../core/color.js';
import { clamp, lerp, smooth, damp, TAU } from '../core/math.js';
import { TINT, TOUCHED, GIVEN } from '../essence/tones.js';
import { B } from './rig.js';
import { flask, PZ } from './model.js';
import { bits } from './growth.js';

const INKY = mix(INK.hull0, INK.void, 0.45);
// ---- shapes
export const FORK = { base: -0.085, crotch: 0.128, tip: 0.365 };   // 45 cm in all, held at 0
function forkMesh(m) {
  const { base, crotch, tip } = FORK;
  m.paint(INKY, { gloss: 0.55 }).lathe([[0, base - 0.012], [0.009, base - 0.010], [0.0125, base], [0.009, base + 0.010], [0.0065, base + 0.016], [0.0075, base + 0.022]], { sides: 7 });
  m.lathe([[0.0078, base + 0.02], [0.0088, 0.0], [0.0080, 0.055], [0.0072, 0.075], [0.0105, 0.084], [0.0105, 0.090], [0.0075, 0.096], [0.0088, 0.108]], { sides: 7, color: (u, v) => (v > 0.02 && v < 0.55 ? mix(INK.hull1, INK.goldDeep, 0.15) : INKY), mat: (u, v) => ({ gloss: v > 0.02 && v < 0.55 ? 0.08 : 0.55 }) });      // bound with cord where it is held
  const U1 = (s) => { const P = [[0, 0.104, 0], ...bezier([s * 0.004, 0.106, 0], [s * 0.030, 0.108, 0], [s * 0.034, 0.122, 0], [s * 0.030, 0.158, 0], 4), [s * 0.0285, 0.230, 0], [s * 0.0275, 0.300, 0], [s * 0.0270, tip - 0.012, 0], [s * 0.0262, tip, 0]]; const sec = [[1, 0.8], [0, 1.25], [-1, 0.8], [-1, -0.8], [0, -1.25], [1, -0.8]]; m.tube(P, [0.0085, 0.0088, 0.0090, 0.0088, 0.0082, 0.0078, 0.0070, 0.0066, 0.0064, 0.0035], { section: sec }); };
  U1(1); U1(-1);
  m.paint([1, 1, 1], { glow: 3.2 }).push().translate(0, crotch + 0.012, 0).scale(1, 1.35, 1).ball(0.0105, { detail: 1 }).pop();     // the core: its colour is the fork's tone
  m.paint(INKY, { gloss: 0.5 }).lathe([[0.004, 0.108], [0.008, 0.116], [0.0075, 0.124]], { sides: 6 });
}
// a bottle of what a potion is of: round below, a narrow neck, the drink shining through. A shape for each colour, made once
const GLASS = new Map(); let glassM = null;
export function bottleMesh(p) {
  let g = GLASS.get(p.id); if (!g) { const c = p.tint, m = new Mesher(), C = mix(INK.hull3, INK.bone, 0.4); m.paint(c.map((v) => v * 0.8 + 0.02), { glow: 0.22, gloss: 0.9 }).lathe([[0, -0.052], [0.022, -0.052], [0.034, -0.040], [0.037, -0.022], [0.032, -0.004], [0.017, 0.012], [0.0125, 0.020]], { sides: 9 }); m.paint(C, { gloss: 0.9 }).lathe([[0.0125, 0.020], [0.0115, 0.044], [0.0165, 0.046], [0.0165, 0.054], [0.010, 0.056]], { sides: 9 }); GLASS.set(p.id, (g = m.build({ crease: 50 }))); }
  const o = new THREE.Mesh(g, glassM || (glassM = lit({ name: 'tool' }))); o.frustumCulled = false; o.scale.setScalar(1.3); return o;
}
function cupMesh(m) {
  const C = mix(INK.hull3, INK.bone, 0.18); m.paint(C, { gloss: 0.35 }).lathe([[0, -0.034], [0.025, -0.034], [0.028, -0.031], [0.0325, 0.030], [0.0340, 0.034], [0.0322, 0.0345], [0.0300, 0.030], [0.0290, 0.018]], { sides: 12, color: (u, v) => (v > 0.55 && v < 0.8 ? mix(C, INK.bone, 0.6) : C) });
  m.paint([0.012, 0.007, 0.004], { gloss: 0.9 }).disc(0.0295, { y: 0.018, sides: 12 }).paint(C, { gloss: 0.35 }).tube([[0.031, 0.018, 0], [0.050, 0.016, 0], [0.050, -0.014, 0], [0.029, -0.016, 0]], 0.0045, { sides: 5 });
}
const ROD = 1.55;
function rodMesh(m) {
  m.paint(mix(INK.hull1, INK.goldDeep, 0.2), { gloss: 0.1 }).lathe([[0, -0.20], [0.011, -0.198], [0.012, -0.185], [0.0095, -0.17], [0.0105, -0.05], [0.0105, 0.07], [0.0085, 0.09]], { sides: 7 });
  m.paint(INK.hull4, { gloss: 0.5 }).push().translate(0, 0.105, 0.020).rotateZ(Math.PI / 2).lathe([[0, -0.016], [0.026, -0.016], [0.026, -0.011], [0.014, -0.009], [0.014, 0.009], [0.026, 0.011], [0.026, 0.016], [0, 0.016]], { sides: 9 }).pop();
  let y = 0.085; const n = 4, L = (ROD - y) / n; for (let k = 0; k < n; k++) { const r0 = 0.0076 - k * 0.0014, r1 = r0 - 0.0010; m.paint(k % 2 ? INK.hull2 : INK.hull1, { gloss: 0.4 }).tube([[0, y, 0], [0, y + L * 0.5, 0], [0, y + L, 0]], [r0, (r0 + r1) / 2, r1], { sides: 5 }); m.paint(INK.hull4, { gloss: 0.6 }).lathe([[r0 * 1.0, y - 0.006], [r0 * 1.7, y], [r0 * 1.7, y + 0.012], [r0, y + 0.018]], { sides: 6 }); y += L; }
}
export function lanternMesh(m) {                                // hangs from its ring at the origin
  m.paint(INKY, { gloss: 0.4 }).tube(Array.from({ length: 9 }, (_, i) => [Math.sin(i / 8 * TAU) * 0.024, -0.024 + Math.cos(i / 8 * TAU) * 0.024, 0]), 0.0035, { sides: 4, cap: false });
  m.lathe([[0.034, -0.088], [0.040, -0.084], [0.030, -0.070], [0.012, -0.060], [0.008, -0.048], [0, -0.046]], { sides: 8 }).lathe([[0, -0.190], [0.036, -0.190], [0.041, -0.184], [0.038, -0.174], [0.028, -0.170]], { sides: 8 });
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; m.tube([[Math.sin(a) * 0.036, -0.18, Math.cos(a) * 0.036], [Math.sin(a) * 0.036, -0.085, Math.cos(a) * 0.036]], 0.003, { sides: 3, cap: false }); }
  m.paint(INK.warm, { glow: 2.6 }).lathe([[0.010, -0.172], [0.022, -0.160], [0.024, -0.130], [0.018, -0.100], [0.006, -0.088]], { sides: 8 });
}
function slateMesh(m) {
  m.paint(INK.hull0, { gloss: 0.6 }).push().translate(-0.006, -0.010, 0.075).box(0.012, 0.150, 0.210, { bevel: 0.004, center: true });
  m.paint(INK.core, { glow: 0.55 }); for (let i = 0; i < 6; i++) { const w = [0.12, 0.15, 0.09, 0.14, 0.11, 0.05][i]; m.push().translate(-0.0068, 0.052 - i * 0.019, -0.075 + w / 2).box(0.001, 0.005, w, { center: true }).pop(); } m.pop();
}



export class Tools {
  constructor(rig, u) {
    this.rig = rig; this.u = u; this.inside = false; this.shown = null; this.pack = true; this.t = 0; this.ring = 0; this.ringing = false; this.beat = 0; this.tone = INK.core.slice(); this.toneKey = ''; this.root = new THREE.Group(); this.out = 0; this.swing = [0, 0, 0, 0];
    this.sockets = {}; for (const k of ['handL', 'handR', 'head', 'back', 'hip', 'core', 'rodTip', 'lineEnd', 'lamp', 'cup']) { const o = this.sockets[k] = new THREE.Object3D(); o.name = k; this.root.add(o); }
    this.forkU = { uRing: { value: 0 }, uTone: u.uTone, uDissolve: u.uDissolve }; const forkX = { parsV: 'uniform float uRing;', vert: `if (transformed.y > ${FORK.crotch.toFixed(3)}) { float k = (transformed.y - ${FORK.crotch.toFixed(3)}) / ${(FORK.tip - FORK.crotch).toFixed(3)}; transformed.x += sign(transformed.x) * step(0.012, abs(transformed.x)) * uRing * k * k * 0.0055 * sin(uTime * 171.0); }`, parsF: 'uniform vec3 uTone; uniform float uRing;', frag: 'if (glow > 3.0) { alb = uTone * (0.75 + 0.9 * uRing); }' };
    this.forkM = [lit({ name: 'fork', extra: forkX, uniforms: this.forkU }), lit({ name: 'fork', extra: forkX, uniforms: this.forkU, interior: true })];
    const m = new Mesher(); forkMesh(m); this.fork = cast(new THREE.Mesh(m.build({ crease: 40 }), this.forkM[0])); this.fork.frustumCulled = false; this.root.add(this.fork); this.grown = null;
    // the blur of the tines: two thin fans of light, as wide as they swing
    const g = new THREE.BufferGeometry(), p = [], uv = [], ix = []; for (const s of [-1, 1]) for (let i = 0; i <= 5; i++) { const y = lerp(FORK.crotch + 0.03, FORK.tip + 0.004, i / 5), k = ((y - FORK.crotch) / (FORK.tip - FORK.crotch)) ** 2; for (const e of [-1, 1]) { p.push(s * 0.028 + e * (0.005 + 0.017 * k), y, 0.001 * e); uv.push(e * 0.5 + 0.5, i / 5); } } for (const o of [0, 12]) for (let i = 0; i < 5; i++) { const a = o + i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setIndex(ix);
    this.blurM = glowMat({ kind: 'flat', uniforms: { uRing: this.forkU.uRing, uTone: u.uTone }, pars: 'uniform float uRing; uniform vec3 uTone;', frag: 'float e = abs(vUv.x * 2.0 - 1.0); c = uTone; a = uRing * (0.10 + 0.55 * smoothstep(0.55, 0.95, e)) * smoothstep(1.02, 0.9, e) * (0.25 + 0.75 * vUv.y) * 0.7;' }); this.blur = fx(new THREE.Mesh(g, this.blurM), 4); this.blur.frustumCulled = false; this.fork.add(this.blur); this.blur.visible = false;
    this.made = {}; this.specimen = null; this.line = null; this._v = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler();
  }
  _solid(inside) { const k = inside ? 'mi' : 'mo'; return this[k] || (this[k] = lit({ interior: inside, name: 'tool', uniforms: { uDissolve: this.u.uDissolve } })); }
  _make(name) {                                                // built the first time it is wanted
    if (this.made[name]) return this.made[name]; const m = new Mesher(), G = new THREE.Group(); let mat = this._solid(this.inside), mesh;
    if (name === 'rod') { this.bend = { value: 0 }; this.fold = { value: 0 }; const uD = this.u.uDissolve, X = { parsV: 'uniform float uBend, uFold;', vert: `float ry = max(0.0, transformed.y - 0.085); transformed.y = min(transformed.y, 0.085) + ry * uFold; transformed.z += uBend * ry * ry; transformed.y -= uBend * uBend * ry * ry * ry * 0.6;` }, uu = { uBend: this.bend, uFold: this.fold, uDissolve: uD }; rodMesh(m); this.rodM = [lit({ name: 'rod', extra: X, uniforms: uu }), lit({ name: 'rod', extra: X, uniforms: uu, interior: true })]; mat = this.rodM[this.inside ? 1 : 0];
      const n = 14, lg = new THREE.BufferGeometry(), at = (k, a, s) => lg.setAttribute(k, new THREE.BufferAttribute(a, s)); at('position', new Float32Array(n * 3), 3); const N = new Float32Array(n * 3), C = new Float32Array(n * 3), M = new Float32Array(n * 4); for (let i = 0; i < n; i++) { N[i * 3 + 1] = 1; C.set(scale(INK.bone, 0.7), i * 3); M[i * 4 + 3] = 1; } at('normal', N, 3); at('color', C, 3); at('mat', M, 4); this.lineMesh = new THREE.Line(lg, this._solid(this.inside)); this.lineMesh.frustumCulled = false; this.root.add(this.lineMesh); }
    else if (name === 'cup') cupMesh(m); else if (name === 'thermos') { m.push().translate(0, -0.095, 0); flask(m); m.pop(); } else if (name === 'lantern') lanternMesh(m); else if (name === 'slate') slateMesh(m);
    mesh = cast(new THREE.Mesh(m.build({ crease: 42 }), mat)); mesh.frustumCulled = false; G.add(mesh); G.userData.mesh = mesh; this.root.add(G);
    if (name === 'cup') {                                        // steam: a slow twist of pale air that takes the light of the place
      const s = fx(new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.34, 1, 8).translate(0, 0.17, 0), glowMat({ kind: 'flat', uniforms: { tNoise: U.tNoise, uClock: U.uTime, uAmbO: U.uHorCol, uAmbI: U.uCabAmb, uIn: (this.steamIn = { value: this.inside ? 1 : 0 }), uHot: (this.hot = { value: 1 }) }, pars: 'uniform highp sampler3D tNoise; uniform vec3 uAmbO, uAmbI; uniform float uIn, uHot, uClock;', vert: 'vUv = uv; vec3 c0 = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, UP = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0)), RR = normalize(cross(UP, c0)); float w0 = p.y / 0.34; vP = c0 + UP * p.y + RR * (p.x * (0.35 + 0.8 * w0) + 0.030 * w0 * sin(uClock * 0.9 - w0 * 5.0)); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); if (true) return;', frag: 'float y = vUv.y, x = vUv.x * 2.0 - 1.0; float n = texture(tNoise, vec3(vUv.x * 0.16, y * 0.30 - uTime * 0.085, uTime * 0.02)).r, n2 = texture(tNoise, vec3(vUv.x * 0.5 + 0.3, y * 0.7 - uTime * 0.16, 0.7)).g; float w = smoothstep(0.42, 0.78, n * 0.65 + n2 * 0.5 + 0.10 - abs(x + (n - 0.5) * 1.4) * 0.34); c = mix(uAmbO, uAmbI * 2.0, uIn) * 0.75; a = w * smoothstep(0.0, 0.10, y) * pow(1.0 - y, 1.3) * smoothstep(1.0, 0.6, abs(x)) * uHot;' })), 5); s.frustumCulled = false; s.position.y = 0.02; G.add(s); G.userData.steam = s;
    }
    if (name === 'thermos') { const b = new Mesher().paint([0.02, 0.011, 0.006], { gloss: 0.25 }).tube([[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], [0.0028, 0.0035, 0.0022], { sides: 4 }); this.stream = new THREE.Mesh(b.build(), this._solid(this.inside)); this.stream.frustumCulled = false; this.stream.visible = false; this.root.add(this.stream); }
    return (this.made[name] = G);
  }
  setInside(on) { this.inside = on; const s = this._solid(on); this.fork.material = this.forkM[on ? 1 : 0]; if (this.grown) this.grown.material = s; for (const [k, G] of Object.entries(this.made)) G.userData.mesh.material = k === 'rod' ? this.rodM[on ? 1 : 0] : s; if (this.lineMesh) this.lineMesh.material = s; if (this.stream) this.stream.material = s; if (this.steamIn) this.steamIn.value = on ? 1 : 0; }

  // the fork takes on what has been poured into it: the core its colour, the stem small growths
  setTone(chord) {
    const key = chord ? chord.map((v) => v.toFixed(2)).join() : ''; if (key === this.toneKey) return; this.toneKey = key; if (this.grown) { casters.delete(this.grown); this.fork.remove(this.grown); this.grown.geometry.dispose(); this.grown = null; }
    const live = chord ? chord.map((v, i) => [i, v]).filter(([i, v]) => i && v >= TOUCHED * 0.7) : []; if (!live.length) { this.tone = INK.core.slice(); return; }
    this.tone = mix(INK.pale, blend(live.map(([i]) => TINT[i]), live.map(([, v]) => v)), 0.85).map((v) => v * 1.1);
    const m = new Mesher(), k = 0.42; let a = 0.4; live.sort((x, y) => y[1] - x[1]).slice(0, 3).forEach(([t, v], j) => { const n = v >= GIVEN ? 3 : 2; for (let i = 0; i < n; i++) { a += 2.4; const y = j === 0 ? 0.100 + i * 0.010 : 0.070 - j * 0.018 - i * 0.012; m.push().rotateY(a).translate(0.008, y, 0).rotateZ(-0.9 + i * 0.25).scale(k * (1 - i * 0.18)); bits[t](m, (i * 37 + t * 11) % 97, i); m.pop(); } });
    this.grown = cast(new THREE.Mesh(m.build({ crease: 40 }), this._solid(this.inside))); this.grown.frustumCulled = false; this.fork.add(this.grown);
  }

  // held: what the caller asked for; act: the action, which may bring its own thing out
  update(dt, t, held, opts, act, actionT, O, motion) {
    this.t = t; const { rig, sockets: S } = this, want = act === 'ring' ? 'fork' : act === 'cut' ? 'none' : act === 'cast' || act === 'reel' ? 'rod' : act === 'drink' ? 'cup' : act === 'pour' ? 'thermos' : act === 'read' ? 'slate' : held, cup = want === 'cup' || act === 'pour'; rig.grip(0, S.handL.position, S.handL.quaternion); rig.grip(1, S.handR.position, S.handR.quaternion);
    if (want !== this.shown) { this.shown = want; this.out = 0; } this.out = Math.min(1, this.out + dt * 3.2); const e = smooth(0, 1, this.out);
    rig.socket(B.head, 0, 1.512, 0.10, S.head.position, S.head.quaternion); rig.socket(B.pack, -0.122, 1.165, PZ + 0.006, S.back.position, S.back.quaternion); this._q.setFromAxisAngle(this._v.set(0, 0, 1), 0.09); S.back.quaternion.multiply(this._q); rig.socket(B.hips, -0.13, 0.90, 0.05, S.hip.position, S.hip.quaternion);
    // the fork: in the hand or on the pack
    const inHand = want === 'fork', at = inHand ? S.handR : S.back; this.fork.position.copy(at.position); this.fork.quaternion.copy(at.quaternion); if (inHand) this.fork.scale.setScalar(lerp(0.85, 1, e)); else this.fork.scale.setScalar(1);
    this.ringing = act === 'ring'; this.ring = this.ringing ? damp(this.ring, 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(this.beat * t)), 7, dt) : damp(this.ring, 0, 1.6, dt); this.forkU.uRing.value = this.ring; this.blur.visible = this.ring > 0.02; const tn = this.u.uTone.value; tn.x = damp(tn.x, this.tone[0], 3, dt); tn.y = damp(tn.y, this.tone[1], 3, dt); tn.z = damp(tn.z, this.tone[2], 3, dt);
    this._v.set(0, FORK.crotch + 0.012, 0).applyQuaternion(this.fork.quaternion); S.core.position.copy(this.fork.position).add(this._v); S.core.quaternion.copy(this.fork.quaternion);
    // everything else
    const off = this.pack ? 0 : 1; rig.hide[B.pack] = off; rig.hide[B.flask] = off || want === 'thermos' ? 1 : 0; rig.hide[B.charm] = off || want === 'lantern' ? 1 : 0; this.fork.visible = inHand || !off;
    for (const k in this.made) this.made[k].visible = false; if (this.lineMesh) this.lineMesh.visible = false; if (this.stream) this.stream.visible = false;
    if (cup) { const G = this._make('cup'), h = want === 'cup' ? S.handR : S.handL; G.visible = true; G.position.copy(h.position); G.quaternion.copy(h.quaternion); G.scale.setScalar(e); S.cup.position.copy(h.position); S.cup.quaternion.copy(h.quaternion); G.userData.steam.quaternion.copy(G.quaternion).invert(); this.hot.value = damp(this.hot.value, act === 'pour' && actionT < 0.4 ? 0 : 1, 1.2, dt); }
    if (want === 'thermos') { const G = this._make('thermos'); G.visible = true; G.position.copy(S.handR.position); G.quaternion.copy(S.handR.quaternion); const T = actionT, flow = act === 'pour' ? smooth(0.36, 0.42, T) * (1 - smooth(0.70, 0.75, T)) : 0; if (flow > 0.02 && cup) { const m = this._v.set(0, 0.092, 0).applyQuaternion(G.quaternion).add(G.position), c = S.cup.position, h = m.y - c.y - 0.012; if (h > 0.01) { this.stream.visible = true; this.stream.position.set(lerp(m.x, c.x, 0.75), c.y + 0.012, lerp(m.z, c.z, 0.75)); this.stream.scale.set(flow, h, flow); } } }
    if (want === 'rod') {
      const G = this._make('rod'); G.visible = true; G.position.copy(S.handR.position); G.quaternion.copy(S.handR.quaternion); this.fold.value = lerp(0.12, 1, e); const load = act === 'reel' ? 0.20 + 0.07 * Math.sin(t * 5.3) : act === 'cast' ? -0.34 * smooth(0.40, 0.50, actionT) * (1 - smooth(0.50, 0.58, actionT)) + 0.22 * smooth(0.52, 0.60, actionT) * (1 - smooth(0.60, 0.85, actionT)) : 0.022 + 0.006 * Math.sin(t * 1.7); this.bend.value = damp(this.bend.value, load, 14, dt);
      const L = (ROD - 0.085) * this.fold.value, b = this.bend.value; this._v.set(0, 0.085 + L - b * b * L * L * L * 0.6, b * L * L).applyQuaternion(G.quaternion); S.rodTip.position.copy(G.position).add(this._v); S.rodTip.quaternion.copy(G.quaternion);
      // the line: to where the game says, or hanging
      const to = opts && opts.line !== undefined ? opts.line : this.line, end = S.lineEnd.position, tip = S.rodTip.position; if (to) end.set(to[0], to[1], to[2]); else end.set(tip.x + 0.02 * Math.sin(t * 1.9), tip.y - 0.42, tip.z + 0.02 * Math.sin(t * 1.3 + 1)); this.lineMesh.visible = this.out > 0.8; const P = this.lineMesh.geometry.attributes.position, n = P.count, sag = to ? (act === 'reel' ? 0.02 : 0.10) * tip.distanceTo(end) : 0; for (let i = 0; i < n; i++) { const f = i / (n - 1); P.array[i * 3] = lerp(tip.x, end.x, f); P.array[i * 3 + 1] = lerp(tip.y, end.y, f) - sag * 4 * f * (1 - f); P.array[i * 3 + 2] = lerp(tip.z, end.z, f); } P.needsUpdate = true;
    }
    if (motion.bottle) { if (!this.vial || this.vial.userData.of !== motion.bottle.id) { if (this.vial) this.root.remove(this.vial); this.vial = bottleMesh(motion.bottle); this.vial.userData.of = motion.bottle.id; this.root.add(this.vial); } const V = this.vial; V.visible = true; V.position.copy(S.handL.position); V.quaternion.copy(S.handL.quaternion); } else if (this.vial) this.vial.visible = false;
    const lamp = S.lamp; if (want === 'lantern') {
      const G = this._make('lantern'); G.visible = true; this._v.set(0, -0.012, 0.0).applyQuaternion(S.handR.quaternion); G.position.copy(S.handR.position).add(this._v); const w = this.swing, a = motion.wind || Z3; w[1] += ((-(motion.speed || 0) * 0.03 + clamp((a[2] || 0) * 0.02, -0.4, 0.4) + 0.10 * Math.sin(t * 3.1) * Math.min(1, motion.speed || 0) - w[0]) * 60 - w[1] * 3) * dt; w[0] += w[1] * dt; w[3] += ((clamp((a[0] || 0) * 0.02, -0.4, 0.4) - (motion.turn || 0) * 0.08 - w[2]) * 60 - w[3] * 3) * dt; w[2] += w[3] * dt; G.quaternion.setFromEuler(this._e.set(-w[0], 0, w[2])); G.scale.setScalar(e); lamp.position.set(0, -0.13, 0).applyQuaternion(G.quaternion).add(G.position);
    } else rig.socket(B.charm, 0.142, 1.062, -0.262, lamp.position, lamp.quaternion);
    if (want === 'slate') { const G = this._make('slate'); G.visible = true; G.position.copy(S.handL.position); G.quaternion.copy(S.handL.quaternion); G.scale.setScalar(e); }
    // something the game gives us to hold: kept upright on the open hand
    const sp = want === 'specimen' && opts ? opts.model : null; if (sp !== this.specimen) { if (this.specimen) this.root.remove(this.specimen); this.specimen = sp; if (sp) this.root.add(sp); } if (sp) { this._v.set(-0.012, 0.012, 0).applyQuaternion(S.handR.quaternion); sp.position.copy(S.handR.position); sp.position.y += 0.018; sp.quaternion.setFromAxisAngle(this._v.set(0, 1, 0), t * 0.12); if (sp.userData.k0 === undefined) sp.userData.k0 = sp.scale.x; sp.scale.setScalar(sp.userData.k0 * e); }
  }
  dispose() { for (const o of [this.fork, this.grown, ...Object.values(this.made).map((g) => g.userData.mesh)]) if (o) { casters.delete(o); o.geometry.dispose(); } }
}
const Z3 = [0, 0, 0];
