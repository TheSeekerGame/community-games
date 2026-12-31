// The helm as lines of light: what is left of the desk, its dials and the frames of the great window when the pilot
// wants to see through them (view 'glass'). Drawn from the numbers the real ones are made of (interior.js DESK, DIALS; hull.js),
// so that nothing moves when one is changed for the other. One mesh, one draw call, made when it is first asked for.
//   const o = new Outline(); ship.root.add(o.mesh); o.set(on 0..1, w, h, exposure, day 0..1)     w h: the picture in its own pixels
// A line is a pale core in a dark rim: the core is seen against the night, the rim against a white world.
import * as THREE from '../three.js';
import { fx } from '../gfx/materials.js';
import { FLOOR, WALL, open, outline } from './hull.js';
import { DESK, DIALS, TILT, desk, deskEdge, slope } from './interior.js';
import { clamp, lerp } from '../core/math.js';

const ICE = [0.50, 0.86, 1.0], AMBER = [1.0, 0.62, 0.26], EDGE = FLOOR + DESK.top + 0.03;
// -> [{ p: [points], w: how wide (1: the main lines), a: how strong, c: its colour }]
export function lines() {
  const L = [], A = DESK.wide, add = (p, w, a, c = ICE) => { if (p.length > 1) L.push({ p, w, a, c }); }, arc = (r, h, n = 40, k = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(-A * k, A * k, i / n); return desk(a, typeof r === 'function' ? r(a) : r, h); });
  add(arc(deskEdge, DESK.top), 1.25, 1); add(arc(1.60, 0.85), 0.8, 0.5); add(arc(1.165, 0.655), 1.25, 0.95);                      // where it ends at the glass, where it begins to slope, the lip under the hands
  for (const a of [0.47, 0.71, 1.12, A]) for (const s of [1, -1]) add([slope(a * s, 0), slope(a * s, 1), desk(a * s, 1.6, 0.85)], 0.8, 0.42);      // seams between the panels
  for (const [a, t, w, h] of DIALS) {
    const at = slope(a, t), yaw = a + Math.PI, c = Math.cos(yaw), s = Math.sin(yaw), ct = Math.cos(TILT), st = Math.sin(TILT), put = (x, z) => { const y = -z * st + 0.01 * ct, q = z * ct + 0.01 * st; return [at[0] + x * c + q * s, at[1] + y, at[2] - x * s + q * c]; };
    if (h) { const x = w / 2, z = h / 2; add([put(-x, -z), put(x, -z), put(x, z), put(-x, z), put(-x, -z)], 0.8, 0.6, AMBER); continue; }
    const n = w > 0.05 ? 32 : 20; add(Array.from({ length: n + 1 }, (_, i) => put(Math.sin(i / n * 6.2832) * w * 1.1, Math.cos(i / n * 6.2832) * w * 1.1)), w > 0.08 ? 1 : 0.8, w > 0.05 ? 0.85 : 0.5, AMBER);
    if (w > 0.05) for (let i = -2; i <= 2; i++) { const q = i * 1.0; add([put(-Math.sin(q) * w * 0.66, -Math.cos(q) * w * 0.66), put(-Math.sin(q) * w * 0.88, -Math.cos(q) * w * 0.88)], 0.7, 0.6, AMBER); }
  }
  for (const id of ['w0', 'w1', 'w2', 'w3', 'w4']) {             // the panes, down to where the desk hides them in the real one
    const P = outline(open(id), WALL), n = P.length, cut = []; let k = P.findIndex((p, i) => p[1] < EDGE && P[(i + 1) % n][1] >= EDGE); const whole = k < 0; if (whole) k = 0; let run = [];
    for (let i = 0; i <= n; i++) { const p = P[(k + i) % n], q = P[(k + i + 1) % n], up = p[1] >= EDGE, on = q[1] >= EDGE; if (up) run.push(p); if (up !== on) { const t = (EDGE - p[1]) / (q[1] - p[1]), m = [0, 1, 2].map((j) => lerp(p[j], q[j], t)); if (on) run = [m]; else { run.push(m); cut.push(run); run = []; } } } if (run.length > 1 && (whole || !cut.length)) cut.push(run);
    for (const r of cut) add(r, 1, 0.8);
  }
  return L;
}
// a breath of smoke where the desk is, so that it is still a thing and not only lines
function sheet() { const T = [], rows = [], n = 24; for (let i = 0; i <= n; i++) { const a = lerp(-DESK.wide, DESK.wide, i / n); rows.push([desk(a, 1.165, 0.655), desk(a, 1.60, 0.85), desk(a, deskEdge(a), 0.85)]); } for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1]; T.push(a, b, c, a, c, d); } return T; }

export class Outline {
  constructor() {
    const P = [], Q = [], K = [], C = [], I = []; let n = 0;
    const put = (p, q, side, w, c, a) => { P.push(...p); Q.push(...q); K.push(side, w); C.push(...c, a); return n++; };
    for (const p of sheet()) I.push(put(p, p, 0, 0, ICE, 1));
    for (const { p, w, a, c } of lines()) for (let i = 0; i < p.length - 1; i++) { const A = put(p[i], p[i + 1], 1, w, c, a), B = put(p[i], p[i + 1], -1, w, c, a), D = put(p[i + 1], p[i], -2, w, c, a), E = put(p[i + 1], p[i], 2, w, c, a); I.push(A, B, D, B, E, D); }      // 2: its other end, from where left is right
    const g = new THREE.BufferGeometry(), at = (k, v, s) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), s)); at('position', P, 3); at('other', Q, 3); at('kind', K, 2); at('ink', C, 4); g.setIndex(I);
    this.mat = new THREE.ShaderMaterial({
      name: 'outline', transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uRes: { value: new THREE.Vector2(1280, 720) }, uOn: { value: 0 }, uInv: { value: 1 }, uDay: { value: 0 } },
      vertexShader: /* glsl */`attribute vec3 other; attribute vec2 kind; attribute vec4 ink; uniform vec2 uRes; uniform float uDay; varying vec4 vC; varying float vD, vR, vK;
        void main(){
          vec3 a = (modelViewMatrix * vec4(position, 1.0)).xyz; vC = ink; vK = kind.y; vD = 0.0; vR = 0.0; if (kind.y < 0.01) { gl_Position = projectionMatrix * vec4(a, 1.0); return; }
          vec3 b = (modelViewMatrix * vec4(other, 1.0)).xyz; if (a.z > -0.12 && b.z < -0.12) a = mix(b, a, (b.z + 0.12) / (b.z - a.z));      // a line that goes on behind the eye ends before it
          vec4 A = projectionMatrix * vec4(a, 1.0), B = projectionMatrix * vec4(b, 1.0); if (b.z > -0.12) B = projectionMatrix * vec4(mix(a, b, (a.z + 0.12) / min(-1e-5, a.z - b.z)), 1.0);
          vec2 d = (B.xy / B.w - A.xy / A.w) * uRes; d /= max(length(d), 1e-4); float core = max(0.55, uRes.y / 1000.0 * 1.15) * kind.y; vR = core; float w = core * mix(3.0, 3.6, uDay) + 1.0; float side = sign(kind.x); vD = abs(kind.x) > 1.5 ? -side * w : side * w;
          A.xy += (vec2(-d.y, d.x) * side * w - d * core * 0.5) * 2.0 / uRes * A.w; gl_Position = A; }`,
      fragmentShader: /* glsl */`precision highp float; uniform float uOn, uInv, uDay; varying vec4 vC; varying float vD, vR, vK;
        void main(){
          if (vK < 0.01) { gl_FragColor = vec4(vC.rgb * 0.004 * uInv, mix(0.10, 0.07, uDay)) * uOn; return; }
          float d = abs(vD), core = 1.0 - smoothstep(vR - 0.35, vR + 0.55, d), rim = 1.0 - smoothstep(mix(vR, vR * 1.7 + 0.4, uDay), vR * mix(3.0, 3.6, uDay) + 1.0, d); rim = mix(rim * rim, rim, uDay); float a = max(core * 0.92, rim * mix(0.4, 0.95, uDay)) * mix(vC.a, sqrt(vC.a), uDay);
          vec3 c = mix(vC.rgb * 0.95, mix(vC.rgb, vec3(1.0), 0.4) * 1.5, uDay) * uInv; gl_FragColor = vec4(c * core * vC.a + vec3(0.008, 0.016, 0.03) * uInv * rim * a, a) * uOn; }`,
    });
    this.mesh = fx(new THREE.Mesh(g, this.mat), 12); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'outline';
  }
  set(on, w, h, exposure, day) { const u = this.mat.uniforms; this.mesh.visible = on > 0.003; if (!this.mesh.visible) return; u.uOn.value = clamp(on, 0, 1); u.uRes.value.set(w || 1280, h || 720); u.uInv.value = 1 / Math.max(0.05, exposure || 1); u.uDay.value = day; }
}
