// What is see-through or made of light in the cabin: the panes, the water, the heart's glass,
// the screen, and the cabin's own air (dust, and the sun's shafts through the windows).
import * as THREE from '../three.js';
import { Mesher } from '../gfx/kit.js';
import { U, SUN_GLSL, NOISE_GLSL, glowMat, halo, fx, lit } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { INK, mix } from '../core/color.js';
import { OPEN, rim, holeAt, point, normal } from './hull.js';
import { LAMPS, paneMaterial } from './skin.js';
import { SCREEN, WATER, HEART } from './interior.js';

export function panes(S) {
  const P = [], N = [], UV = [], E = [], I = [];
  for (const o of OPEN) {
    if (o.id === 'door') continue; const B = rim(o), n = B.length, base = P.length / 3, rings = [0, 0.4, 0.75, 1.012], put = (s, k, e) => { P.push(...point(s, k, 0.11)); N.push(...normal(s, k)); UV.push(s, k * 0.385); E.push(e); };
    put(...holeAt(o, [0, 0]), 0); for (let r = 1; r < 4; r++) for (const q of B) { const [s, k] = holeAt(o, [q[0] * rings[r], q[1] * rings[r]]); put(s, k, rings[r]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(base, base + 1 + i, base + 1 + j); for (let r = 0; r < 2; r++) { const a = base + 1 + r * n; I.push(a + i, a + n + i, a + n + j, a + i, a + n + j, a + j); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(UV), 2)); g.setAttribute('edge', new THREE.BufferAttribute(new Float32Array(E), 1)); g.setIndex(I);
  const o = new THREE.Mesh(g, paneMaterial(S)); fx(o, 8); return o;
}

// the water in its column, lit from under; and the glass around it
export function waterColumn(S) {
  const r = 0.395, h = WATER.height, g = new THREE.CylinderGeometry(r, r, h, 24, 1, true).translate(0, h / 2, 0);
  const mat = new THREE.ShaderMaterial({ name: 'water', transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, uPower: S.uPower, uColor: { value: new THREE.Vector3(0.20, 0.55, 0.55) }, uH: { value: h } },
    vertexShader: 'varying vec3 vP, vN, vL; void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; precision highp sampler3D; uniform sampler3D tNoise; uniform vec3 uColor, uCabAmb, uHorCol, uSkyCol; uniform float uPower, uTime, uH; varying vec3 vP, vN, vL;
      void main(){ vec3 V = -normalize(vP); float c = clamp(dot(normalize(vN), V), 0.0, 1.0), y = vL.y / uH, T = uTime; float n = texture(tNoise, vec3(vL.x * 0.5, vL.y * 0.25 - T * 0.012, vL.z * 0.5 + T * 0.01)).r, ca = pow(abs(texture(tNoise, vec3(vL.xz * 0.9, T * 0.03)).g - 0.5) * 2.0, 0.6);
        vec3 glow = uColor * uPower * (0.55 * exp(-y * 6.0) + 0.008 + 0.05 * pow(y, 6.0)) * (0.7 + 0.6 * n) * (0.6 + 0.4 * c); vec3 day = (uHorCol + uSkyCol) * 0.009 * uColor * (0.3 + 1.4 * (1.0 - y)) * (0.5 + c); float fr = pow(1.0 - c, 3.0);
        vec3 s = glow + day + uCabAmb * uColor * 0.15 + (uCabAmb * 1.5 + uHorCol * 0.05) * fr * 0.6; float line = smoothstep(0.985, 0.992, y) * smoothstep(1.0, 0.996, y); s += line * uColor * 0.4; gl_FragColor = vec4(s, 0.05 + 0.13 * c + 0.10 * fr); }` });
  const o = new THREE.Mesh(g, mat); o.position.set(...WATER.pos); fx(o, 2); return o;
}
export function bubbles(S, n = 26) {
  const p = new Float32Array(n * 3), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.06 + 0.27 * ((i * 0.618) % 1); p.set([Math.sin(a) * r, 0, Math.cos(a) * r], i * 3); k.set([(i * 0.377) % 1, (i * 0.713) % 1], i * 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 2));
  const m = new THREE.ShaderMaterial({ name: 'bubbles', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uTime: U.uTime, uPower: S.uPower, uH: { value: WATER.height } }, vertexShader: 'attribute vec2 k; uniform float uTime, uH; varying float vA; void main(){ float up = step(0.55, k.x), y = up > 0.5 ? fract(k.y + uTime * (0.10 + 0.1 * k.x)) : fract(k.y + uTime * 0.004 * (k.x - 0.2)); vec3 p = position + vec3(sin(uTime * 0.7 + k.y * 20.0), 0.0, cos(uTime * 0.6 + k.y * 30.0)) * (up > 0.5 ? 0.012 : 0.04); p.y = y * uH; vA = (up > 0.5 ? 0.5 : 0.22) * smoothstep(0.0, 0.05, y) * smoothstep(1.0, 0.95, y) * (1.2 - y); vec4 w = modelMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * viewMatrix * w; gl_PointSize = 1.0; }', fragmentShader: 'precision highp float; uniform float uPower; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.45, 0.85, 0.85) * vA * uPower, 0.0); }' });
  const o = new THREE.Points(g, m); o.position.set(...WATER.pos); fx(o, 3); o.frustumCulled = false; return o;
}

// the heart: a pale seed of light behind fluted glass, breathing
export function heart(S) {
  const root = new THREE.Group(); root.position.set(...HEART);
  const sg = new Mesher(), prof = []; for (let i = 0; i <= 14; i++) { const t = i / 14, y = (t - 0.46) * 0.94; prof.push([0.135 * Math.pow(Math.sin(t * Math.PI), 1.5) + 0.0005, y]); } sg.lathe(prof, { sides: 16, warp: (a, r, y) => [r * (1 + 0.10 * Math.cos(a * 3 + y * 8)), y] });
  const sm = glowMat({ kind: 'flat', fogged: 0, color: INK.pale, power: 1, side: THREE.FrontSide, frag: 'float cc = min(1.0, abs(dot(normalize(vN), normalize(vP)))); a = pow(cc, 1.6) * 0.9 + 0.12; c = mix(vec3(0.30, 0.62, 0.85), vec3(1.0, 0.98, 0.92), pow(cc, 2.2)) * uPower;' }), seed = new THREE.Mesh(sg.build({ crease: 80 }), sm); fx(seed, 4); root.add(seed);
  const h = halo(INK.core, 0.6, 1.25, { fogged: 0 }); root.add(h);
  const gm = glowMat({ kind: 'flat', fogged: 0, color: INK.core, power: 1, side: THREE.FrontSide, pars: 'uniform highp sampler3D tNoise; varying vec3 vL;', uniforms: { tNoise: U.tNoise }, vert: 'vL = position;', frag: 'float an = atan(vL.x, vL.z), fl = abs(fract(an * 28.0 / 6.2832) - 0.5) * 2.0, cc = min(1.0, abs(dot(normalize(vN), normalize(vP)))); float up = exp(-vL.y * vL.y * 2.6), smoke = texture(tNoise, vec3(an * 0.4, vL.y * 0.35 - uTime * 0.03, uTime * 0.02)).r; a = up * (0.10 + 0.55 * pow(1.0 - fl, 6.0) + 0.25 * pow(fl, 10.0)) * (0.5 + 0.9 * smoke) * (0.35 + 0.65 * cc) + 0.05 * pow(1.0 - cc, 2.0);' });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 1.88, 36, 1, true).translate(0, 0, 0), gm); fx(glass, 4); root.add(glass);
  root.userData = { seed, h, gm }; return root;
}

// the terminal's tube. uniforms: tMap + uMapOn (1 shows a texture instead of its idle face), uOn
export function screen(S) {
  const W = SCREEN.w, H = SCREEN.h, n = 8, P = [], UV = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n, v = j / n, x = u * 2 - 1, y = v * 2 - 1; P.push(0.018 * (1 - (x * x + y * y) * 0.5) - 0.012, y * H / 2, -x * W / 2); UV.push(u, v); if (i < n && j < n) { const a = j * (n + 1) + i; I.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(UV), 2)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ name: 'tube', uniforms: { uTime: U.uTime, uPower: S.uPower, tMap: { value: null }, uMapOn: { value: 0 }, uOn: { value: 1 }, uInk: { value: new THREE.Vector3(1.0, 0.56, 0.22) }, uHorCol: U.uHorCol }, vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; uniform float uTime, uPower, uMapOn, uOn; uniform vec3 uInk, uHorCol; uniform sampler2D tMap; varying vec2 vUv; varying vec3 vP; float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
      void main(){ vec2 u = vUv, c = u * 2.0 - 1.0; vec3 col; float edge = smoothstep(1.02, 0.86, max(abs(c.x), abs(c.y)));
        if (uMapOn > 0.5) col = texture2D(tMap, u).rgb; else { float i = 0.0; vec2 g = u * vec2(34.0, 22.0), id = floor(g), f = fract(g); float scr = floor(uTime * 0.8), row = 21.0 - id.y;
          if (u.x < 0.58) { float len = 6.0 + 12.0 * h(vec2(row + scr, 3.0)); i = step(id.x, len) * step(1.0, id.x) * step(0.3, h(vec2(id.x, row + scr))) * step(0.2, f.y) * step(f.y, 0.75) * step(f.x, 0.8) * step(2.0, row) * step(row, 19.0); if (row == 20.0 && id.x == 1.0) i = step(0.5, fract(uTime * 0.9)); }
          else { vec2 q = (u - vec2(0.79, 0.56)) * vec2(1.33, 1.0); float r = length(q) / 0.21, a = atan(q.y, q.x); i = 0.4 * smoothstep(0.05, 0.0, abs(r - 1.0)) + 0.2 * smoothstep(0.04, 0.0, abs(r - 0.55)); float sw = fract((a / 6.2832) - uTime * 0.05); i += (r < 1.0 ? 0.35 * pow(sw, 9.0) : 0.0); for (int k = 0; k < 7; k++) { float fk = float(k); vec2 s = vec2(h(vec2(fk, 1.0)), h(vec2(fk, 2.0))) * 0.3 - 0.15; i += smoothstep(0.012, 0.004, length(q - s)) * (0.4 + 0.6 * h(vec2(fk, floor(uTime + fk * 0.3)))); } }
          if (row == 1.0) i = 0.35 * step(1.0, id.x) * step(id.x, 32.0) * step(0.35, f.y) * step(f.y, 0.5); col = uInk * (0.012 + 1.0 * i); }
        col *= (0.82 + 0.18 * sin(u.y * 440.0)) * (0.95 + 0.05 * sin(uTime * 51.0)) * edge * uPower * uOn * 1.25; col += uHorCol * 0.005 * smoothstep(0.35, 1.0, u.y + u.x * 0.3); gl_FragColor = vec4(col + 0.002, -length(vP) * 0.01); }` });
  const o = new THREE.Mesh(g, m); o.position.set(...SCREEN.pos); o.rotation.z = SCREEN.lean; o.frustumCulled = false; return o;
}

// the cabin's air: what the sun and the lamps light up between things
export function cabinAir(S) {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new THREE.ShaderMaterial({ name: 'cabin air', transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { ...U, ...S, tScene: A.tScene, uRight: A.uRight, uUpv: A.uUpv, uFwd: A.uFwd, uTan: A.uTan, uThick: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.5, 1.0); }',
    fragmentShader: `precision highp float; precision highp sampler3D; ${NOISE_GLSL} ${SUN_GLSL} uniform sampler2D tScene; uniform vec3 uRight, uUpv, uFwd, uEyeL, uSunCol, uHorCol, uSkyCol, uLampC[${LAMPS}]; uniform vec4 uLampP[${LAMPS}]; uniform vec2 uTan; uniform mat3 uL2W; uniform float uThick, uTime; varying vec2 vUv;
      void main(){ vec2 q = (vUv * 2.0 - 1.0) * uTan; vec3 d = normalize(uFwd + uRight * q.x + uUpv * q.y), l = d * uL2W, o = uEyeL; float t = abs(texture2D(tScene, vUv).a) * 100.0;
        vec2 e = vec2(l.x / 3.3, l.y / 1.9), p = vec2(o.x / 3.3, (o.y - 2.9) / 1.9); float a = max(dot(e, e), 1e-5), b = dot(p, e), c = dot(p, p) - 1.0, h = max(0.0, b * b - a * c); t = min(t, (-b + sqrt(h)) / a); t = min(t, l.z > 0.0 ? (8.4 - o.z) / max(l.z, 1e-4) : (-6.6 - o.z) / min(l.z, -1e-4)); t = max(t, 0.0);
        vec3 s = vec3(0.0); float j = bayer8(gl_FragCoord.xy);
        if (uSunCol.g > 0.004 && uShadowOn > 0.5) { float k = 0.0; for (int i = 0; i < 14; i++) { float x = t * (float(i) + j) / 14.0; float n = texture(tNoise, (o + l * x) * 0.16 + vec3(uTime * 0.004, -uTime * 0.002, 0.0)).r; k += shadowNear(d * x, vec3(0.0)) * (0.35 + 1.3 * n); } float ph = 0.45 + 1.2 * pow(max(0.0, dot(d, uSunDir)), 6.0); s += min(uSunCol, vec3(2.4)) * (k / 14.0 * min(t, 6.0) * 0.0045 * ph); }
        for (int i = 0; i < ${LAMPS}; i++) { if (i == 5) continue; vec4 L = uLampP[i]; vec3 v = L.xyz - o; float bb = dot(v, l), q1 = sqrt(max(0.012, dot(v, v) - bb * bb)); if (q1 > L.w) continue; s += uLampC[i] * ((atan((min(t, bb + L.w) - bb) / q1) + atan(bb / q1)) / q1 * 0.0055 * (1.0 - q1 / L.w)); }
        s += (uHorCol * 0.7 + uSkyCol * 0.3) * t * 0.0006;
        gl_FragColor = vec4(s * uThick * (texture2D(tScene, vUv).a > 0.0 ? 0.6 : 1.0), 0.0); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; fx(o, 1); return o;
}
export function motes(S, n = 170) {
  const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([((i * 0.7548) % 1 - 0.5) * 5.4, 1.75 + ((i * 0.5698) % 1) * 2.3, -5.2 + ((i * 0.3819) % 1) * 12.4], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({ name: 'motes', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...U, ...S },
    vertexShader: `precision highp float; precision highp sampler3D; ${SUN_GLSL} uniform float uTime; uniform vec3 uSunCol, uHorCol, uLampC[${LAMPS}]; uniform vec4 uLampP[${LAMPS}]; varying vec3 vC; void main(){ float h = fract(position.x * 7.31 + position.z * 3.7); vec3 p = position + vec3(sin(uTime * 0.09 + h * 40.0), sin(uTime * 0.07 + h * 70.0) * 0.6, cos(uTime * 0.08 + h * 90.0)) * 0.3; vec4 w = modelMatrix * vec4(p, 1.0); vC = uSunCol * shadowNear(w.xyz, vec3(0.0)) * 0.30 + uHorCol * 0.03; for (int i = 0; i < 4; i++) { vec3 d = uLampP[i].xyz - p; float r2 = dot(d, d); vC += uLampC[i] * 0.06 * max(0.0, 1.0 - r2 / (uLampP[i].w * uLampP[i].w)) / (0.2 + r2); } float tw = 0.55 + 0.45 * sin(uTime * (0.6 + h) + h * 50.0); vC *= tw * (0.4 + h) / (1.0 + 0.5 * length(w.xyz)) * smoothstep(0.25, 0.7, length(w.xyz)); gl_Position = projectionMatrix * viewMatrix * w; gl_PointSize = 1.0; }`,
    fragmentShader: 'precision highp float; varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 0.0); }' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; fx(o, 9); return o;
}
