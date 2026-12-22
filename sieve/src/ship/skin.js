// What the ship is made of: one shader for the inside, one for the outside. Wood, padded
// panels, cloth, root, brass, dials: a number per vertex (its KIND) picks the grain, worked
// out in the shader, so the whole cabin is one mesh and one draw call.
//
// The cabin is lit by what bake.js found out for every vertex: how much sky, horizon and
// ground it sees through the windows, and which lamps reach it. Glossy things reflect the
// windows by tracing the ray to the hull. All of it is worked out in the ship's own frame.
import * as THREE from '../three.js';
import { lit, U } from '../gfx/materials.js';

export const KIND = { PLAIN: 0, PAINT: 1, WOOD: 2, WOODY: 3, DECK: 4, PAD: 5, CLOTH: 6, ROOT: 7, METAL: 8, GAUGE: 9, RUG: 10, HULL: 11, LEATHER: 12, SOIL: 13, READOUT: 14, GRATE: 15 };
export const LAMPS = 9;                                         // galley, table, bunk, heart, garden, helm, water, terminal, shelf
const V = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });

// one set per ship
export function shipUniforms() {
  return {
    uEyeL: V(), uL2W: { value: new THREE.Matrix3() }, uAmb: V(0.02, 0.022, 0.026),
    uLampP: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, uLampC: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) },
    uOtherP: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uOtherC: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
    uPower: { value: 1 }, uSpill: V(0, 0, 0), uSkyK: { value: 1.25 }, uWet: { value: new THREE.Vector3(0, 0, 0) },     // rain, frost, breath on the glass
  };
}
// brush for a kind: b.paint(color, m(KIND.WOOD, 0.3))
export const m = (kind, gloss = 0.15, glow = 0, ao = 1) => ({ glow, sway: kind / 25, gloss, ao });

const KIND_V = { parsV: 'varying vec3 vL, vLN; varying float vKind;', vert: 'vKind = floor(vMat.y * 25.0 + 0.5); vMat.y = 0.0; vL = position; vLN = normal;' };
const KIND_F = /* glsl */`
varying vec3 vL, vLN; varying float vKind;
vec3 nz(vec3 p){ return texture(tNoise, p).rgb; }
float h11(float p){ return fract(sin(p * 127.1 + 3.7) * 43758.5453); }
float line(float f, float w, float px){ float d = min(f, 1.0 - f); return 1.0 - smoothstep(w, w + px, d); }     // f 0..1 across a cell: 1 on its border
void grain(inout vec3 alb, inout float glow, inout float gloss, inout float wrap, inout vec3 bump, float dist){
  float k = floor(vKind + 0.5); if (k < 0.5) return; vec3 L = vL, n = normalize(vLN); float px = dist * 0.0035, fine = smoothstep(4.0, 1.0, dist);
  if (k < 1.5) {                                                // worn paint
    float a = nz(L * 1.3).r, c = nz(L * 11.0).g, s = nz(vec3(L.x * 5.0, L.y * 0.35, L.z * 5.0)).g; alb *= 0.72 + 0.56 * s;
    float w = smoothstep(0.69, 0.76, a * 0.5 + c * 0.5); alb = mix(alb, alb * 0.3 + 0.004, w * 0.7 * (0.3 + 0.7 * fine)); gloss *= 0.6 + 0.8 * a;
  } else if (k < 3.5) {                                         // wood, along z or up
    vec3 q = k < 2.5 ? L : L.xzy; float g = nz(vec3(q.xy * 3.1, q.z * 0.33)).g, h = nz(vec3(q.xy * 13.0, q.z * 0.9 + 0.3)).g;
    alb *= 0.55 + 0.6 * g + 0.45 * (h - 0.4) * (0.4 + 0.6 * fine); gloss *= 0.6 + 0.7 * g;
    if (k > 2.5) { float u = L.z / 0.19, f = fract(u); alb *= (0.82 + 0.36 * h11(floor(u))) * (1.0 - 0.7 * line(f, 0.03, px / 0.19 + 0.02)); bump.z += (smoothstep(0.86, 1.0, f) - smoothstep(0.14, 0.0, f)) * 0.5; }
  } else if (k < 4.5) {                                         // deck boards
    float w = 0.17, u = L.x / w, id = floor(u), f = fract(u), z = L.z / 2.1 + h11(id) , jz = fract(z), t = h11(id * 7.0 + floor(z));
    float g = nz(vec3(L.x * 5.0 + id * 0.37, id * 0.13, L.z * 0.35 + t)).g, h = nz(vec3(L.x * 17.0, t, L.z * 1.1)).g;
    alb *= (0.62 + 0.5 * t) * (0.55 + 0.7 * g + 0.4 * (h - 0.4) * fine); float walk = smoothstep(1.3, 0.2, abs(L.x + 0.35)) * (0.5 + nz(L * 0.6).r);
    alb = mix(alb, alb * 1.35 + 0.004, walk * 0.5); gloss *= mix(1.0, 0.62, walk) * (0.55 + 0.7 * g);
    float gap = max(line(f, 0.02, px / w + 0.012), line(jz, 0.002, px / 2.1 + 0.001)) * (1.0 - smoothstep(0.10, 0.34, px / w)); alb *= 1.0 - 0.62 * gap; gloss *= 1.0 - gap; bump.x += (smoothstep(0.9, 1.0, f) - smoothstep(0.1, 0.0, f)) * 0.35;
  } else if (k < 5.5) {                                         // padded panels, quilted
    vec2 q = vec2(L.z / 0.47, atan((L.y - 2.9) * 1.68, abs(L.x)) * 2.75 / 0.40 + 0.27), f = fract(q) - 0.5, e = 0.5 - abs(f); float d = min(e.x * 1.15, e.y);
    float s = smoothstep(0.0, 0.11, d), a = nz(L * 0.9).r, c = nz(L * 6.0).g, t = h11(floor(q.x) * 3.1 + floor(q.y) * 17.3);
    alb *= mix(0.34, 1.0, s) * (0.84 + 0.22 * t) * (0.72 + 0.5 * a) * (0.9 + 0.2 * c); alb = mix(alb, alb * vec3(1.05, 0.86, 0.62), smoothstep(0.5, 0.8, a) * 0.55);     // yellowed by the years
    vec3 up = normalize(cross(vec3(0.0, 0.0, 1.0), n)); bump += vec3(0.0, 0.0, 1.0) * f.x * f.x * f.x * 6.0 - up * sign(L.x) * f.y * f.y * f.y * 6.0; gloss *= 0.5 + a;
  } else if (k < 6.5) {                                         // cloth
    alb *= 0.74 + 0.5 * nz(L * 17.0).g * (0.4 + 0.6 * fine) + 0.1 * nz(L * 2.0).r; wrap = 0.45; bump += (nz(L * 4.0).rgr - 0.5) * vec3(0.7, 0.5, -0.7);
  } else if (k < 7.5) {                                         // root
    float a = nz(L * 1.9).g, c = nz(L * vec3(9.0, 5.0, 5.0)).g; alb *= 0.62 + 0.5 * a + 0.25 * (c - 0.4) * fine; bump += (vec3(c, a, nz(L.zxy * 6.0).g) - 0.45) * 0.4 * fine; gloss *= (0.2 + 0.8 * fine) * (0.5 + 0.7 * a);
  } else if (k < 8.5) {                                         // bare metal
    float a = nz(L * 2.3).r, c = nz(L * vec3(21.0, 3.0, 21.0)).g; alb *= 0.6 + 0.5 * a + 0.4 * (c - 0.4); gloss *= 0.7 + 0.5 * c;
  } else if (k < 9.5) {                                         // a dial: colour carries (u, v, which)
    vec2 q = vCol.xy * 2.0 - 1.0; float r = length(q), id = floor(vCol.z * 64.0 + 0.5), h = h11(id), a = atan(q.x, q.y), w = px * 10.0 + 0.04;
    vec3 ink = h < 0.55 ? vec3(1.0, 0.52, 0.20) : h < 0.8 ? vec3(0.55, 0.85, 0.95) : vec3(0.95, 0.25, 0.14);
    float tick = smoothstep(0.62, 0.68, r) * smoothstep(0.90, 0.84, r) * smoothstep(0.45, 0.75, cos(a * (h < 0.4 ? 12.0 : 20.0))) * step(abs(a), 2.5);
    float na = (h11(id + 9.0) * 1.7 - 0.85) * 2.0 + sin(uTime * (0.4 + h) + id) * 0.09 + sin(uTime * 2.3 * h + id * 3.0) * 0.03; vec2 nd = vec2(sin(na), cos(na)); float al = dot(q, nd), ac = abs(dot(q, vec2(nd.y, -nd.x)));
    float ndl = smoothstep(w, w * 0.3, ac) * step(-0.12, al) * step(al, 0.74); float in_ = smoothstep(1.0, 0.9, r);
    alb = ink * (0.05 + 0.75 * tick + 1.1 * ndl + 0.10 * (1.0 - r)) * in_ + 0.004; glow *= uPower * (0.75 + 0.25 * h11(id + 3.0)); gloss = 0.7;
  } else if (k < 10.5) {                                        // the rug: colour carries (u, v)
    vec2 q = vCol.xy * 2.0 - 1.0; float r = length(q), a = atan(q.y, q.x), z = abs(fract(a * 26.0 / 6.2832) - 0.5) * 0.07;
    vec3 rust = vec3(0.115, 0.030, 0.020), ochre = vec3(0.23, 0.13, 0.055), ink = vec3(0.022, 0.030, 0.042), bone = vec3(0.30, 0.27, 0.21);
    float R = r + z; vec3 c = rust; c = mix(c, ink, step(0.86, R)); c = mix(c, bone, step(0.78, R) * step(R, 0.81)); c = mix(c, ink, step(0.60, R) * step(R, 0.70)); c = mix(c, ochre, step(0.50, R) * step(R, 0.535)); c = mix(c, ink, step(R, 0.30)); c = mix(c, ochre, step(R, 0.16));
    float d = abs(q.x) + abs(q.y) * 1.0; c = mix(c, bone, step(abs(fract(a * 8.0 / 6.2832) - 0.5), 0.07) * step(0.36, r) * step(r, 0.46));
    alb = c * (0.55 + 0.7 * nz(L * 1.6).r) * (0.75 + 0.5 * nz(L * 19.0).g); wrap = 0.4; gloss = 0.0;
  } else if (k < 11.5) {                                        // hull plates
    float arc = atan((L.y - 2.9) * 1.68, L.x) * 2.75, z = L.z / 0.93, row = floor(z), u = arc / 1.15 + h11(row) * 3.0, fz = fract(z), fu = fract(u), id = row * 13.0 + floor(u), t = h11(id);
    float sub = step(0.55, t), fu2 = fract(fu * (1.0 + sub)), w = px * 1.2; float ln = max(line(fz, 0.006, w / 0.93 + 0.006), line(fu2, 0.005 * (1.0 + sub), w * (1.0 + sub) / 1.15 + 0.006));
    float a = nz(L * 0.7).r, c = nz(L * 5.0).g, s = nz(vec3(arc * 1.1, L.y * 0.1, L.z * 0.10)).g;
    alb *= (0.74 + 0.5 * t) * (0.6 + 0.7 * a) * (0.82 + 0.36 * c); alb = mix(alb, alb * 0.45, smoothstep(0.5, 0.75, s) * 0.6); alb = mix(alb, vec3(0.085, 0.075, 0.062), smoothstep(0.66, 0.74, c * 0.6 + a * 0.42) * 0.35);
    alb *= 1.0 - 0.7 * ln; gloss *= (0.55 + 0.7 * a) * (1.0 - 0.8 * ln); bump.z += (smoothstep(0.95, 1.0, fz) - smoothstep(0.05, 0.0, fz)) * 0.35;
    vec2 bolt = vec2(fract(L.z / 0.155) - 0.5, (min(fu2, 1.0 - fu2) - 0.05) * 7.0); alb *= 1.0 + 0.5 * (1.0 - smoothstep(0.10, 0.22, length(bolt))) * smoothstep(9.0, 3.0, dist);
  } else if (k < 12.5) {                                        // leather
    float a = nz(L * 2.0).r, c = nz(L * 13.0).g; alb *= 0.62 + 0.45 * a + 0.22 * c * fine; alb = mix(alb, alb * 1.4, smoothstep(0.62, 0.8, a) * 0.5); gloss *= 0.5 + c; bump += (nz(L * 5.0).rgg - 0.5) * 0.5;
  } else if (k < 13.5) {                                        // soil
    float c = nz(L * 3.3).g; alb *= 0.45 + 1.1 * c; bump += (nz(L * 2.9).ggr - 0.5) * vec3(2.2, 0.6, 2.2);
  } else if (k < 14.5) {                                        // a small readout: colour carries (u, v, which)
    float id = floor(vCol.z * 64.0 + 0.5), h = h11(id), row = floor(vCol.y * 5.0), fy = fract(vCol.y * 5.0), len = 0.25 + 0.7 * h11(row + id * 5.0 + floor(uTime * 0.35 + h * 9.0) * 0.37);
    vec3 ink = h < 0.6 ? vec3(1.0, 0.5, 0.18) : vec3(0.45, 0.85, 0.8); float on = step(0.3, fy) * step(fy, 0.7) * step(0.08, vCol.x) * step(vCol.x, len) * step(0.25, fract(vCol.x * 13.0 + h * 3.0));
    alb = ink * (0.05 + 0.65 * on); glow *= uPower; gloss = 0.6;
  } else {                                                      // open grating
    vec2 f = fract(L.xz / 0.06); float o = max(line(f.x, 0.14, px / 0.06), line(f.y, 0.14, px / 0.06)); alb *= mix(0.12, 1.0, mix(o, 0.5, smoothstep(2.0, 6.0, dist))) * (0.7 + 0.5 * nz(L * 2.0).r); gloss *= o;
  }
}`;

const INSIDE_F = /* glsl */`
varying vec4 vB0, vB1, vB2; uniform vec3 uEyeL, uLampC[${LAMPS}]; uniform vec4 uLampP[${LAMPS}]; uniform float uSkyK;
float box2(vec2 p, vec4 r, float s){ return smoothstep(r.x - s, r.x + s, p.x) * smoothstep(r.y + s, r.y - s, p.x) * smoothstep(r.z - s, r.z + s, p.y) * smoothstep(r.w + s, r.w - s, p.y); }
// what a ray from p meets: how much of it leaves by a window
float windows(vec3 p, vec3 d, float s){
  vec2 q = vec2(p.x / 3.25, (p.y - 2.9) / 1.88), e = vec2(d.x / 3.25, d.y / 1.88); float a = dot(e, e), b = dot(q, e), c = dot(q, q) - 1.0, h = b * b - a * c; if (h < 0.0 || a < 1e-5) return 0.0;
  vec3 w = p + d * ((-b + sqrt(h)) / a); float front = 0.0, side = 0.0;
  if (d.z > 0.0) { float yf = p.y + d.y * (7.0 - p.z) / d.z; front = smoothstep(4.4, 5.6, w.z) * smoothstep(2.4 - s, 2.4 + s, w.z > 7.0 ? yf : w.y) * 0.85; }
  if (w.y > 4.45) return max(front, box2(w.zx, vec4(-2.7, -1.5, -0.75, 0.75), s));
  side = w.x > 0.0 ? max(box2(w.zy, vec4(-0.1, 2.9, 1.95, 4.3), s), box2(w.zy, vec4(-3.0, -1.2, 2.5, 4.0), s)) : box2(w.zy, vec4(0.4, 2.4, 2.58, 3.6), s); return max(front, side);
}
vec3 outsideAt(float y){ return y > 0.0 ? mix(uHorCol, uSkyCol, y) : mix(uHorCol, uGndCol, min(1.0, -y * 1.5)); }`;

export function insideMaterial(S) {
  return lit({
    name: 'cabin', interior: true, uniforms: { ...S, uCabAmb: S.uAmb, uLightPos: S.uOtherP, uLightCol: S.uOtherC, uCabUp: S.uUpW || (S.uUpW = V(0, 1, 0)) },
    extra: {
      parsV: `${KIND_V.parsV} attribute vec4 bk0, bk1, bk2; varying vec4 vB0, vB1, vB2;`, vert: `${KIND_V.vert} vB0 = bk0; vB1 = bk1; vB2 = bk2;`,
      parsF: `uniform mat3 uL2W; uniform float uPower; ${KIND_F} ${INSIDE_F}`,
      frag: 'float dist = length(vP); vec3 bump = vec3(0.0); grain(alb, glow, gloss, wrap, bump, dist); N = normalize(N + uL2W * bump * 0.55);',
      out: /* glsl */`
        vec3 Nl = N * uL2W, Vl = normalize(uEyeL - vL), Rl = reflect(-Vl, Nl); float fr2 = 0.05 + 0.95 * pow(1.0 - clamp(dot(Nl, Vl), 0.0, 1.0), 5.0);
        vec3 in_ = (uSkyCol * vB0.x + uHorCol * vB0.y + uGndCol * vB0.z) * uSkyK;
        float vis[${LAMPS}] = float[${LAMPS}](vB0.w, vB1.x, vB1.y, vB1.z, vB1.w, vB2.x, vB2.y, vB2.z, vB2.w);
        for (int i = 0; i < ${LAMPS}; i++) { vec4 l = uLampP[i]; vec3 d = l.xyz - vL; float r2 = dot(d, d), k = 1.0 - r2 / (l.w * l.w); if (k <= 0.0 || vis[i] < 0.004) continue; float il = inversesqrt(r2 + 1e-4);
          in_ += uLampC[i] * (max(0.0, (dot(Nl, d) * il + wrap + 0.1) / (1.1 + wrap)) * k * k / (0.35 + r2) * vis[i]);
          if (gloss > 0.05) col += uLampC[i] * (pow(max(0.0, dot(Rl, d) * il), 8.0 + 90.0 * gloss * gloss) * gloss * (0.25 + fr2) * k * vis[i] * 1.6); }
        col += alb * in_ * (1.0 - min(glow, 1.0) * 0.5);
        if (gloss > 0.05) col += outsideAt(Rl.y) * (windows(vL, Rl, 0.05 + 0.75 * (1.0 - gloss)) * fr2 * min(1.0, gloss * 1.35) * uSkyK * mix(ao, 1.0, 0.3));`,
    },
  });
}

export function outsideMaterial(S, o = {}) {
  return lit({
    name: 'hull', doubleSide: o.doubleSide, uniforms: { ...S },
    extra: { parsV: KIND_V.parsV, vert: KIND_V.vert, parsF: `uniform mat3 uL2W; uniform float uPower; ${KIND_F}`, frag: 'float dist = length(vP); vec3 bump = vec3(0.0); grain(alb, glow, gloss, wrap, bump, dist); N = normalize(N + uL2W * bump * 0.5);' },
  });
}

// ---- the panes. attributes: position, normal, uv (meters along and up), edge (0 middle, 1 frame)
export function paneMaterial(S) {
  return new THREE.ShaderMaterial({
    name: 'pane', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...U, ...S },
    vertexShader: 'attribute float edge; varying float vE; varying vec2 vUv; varying vec3 vP, vN, vL, vLN; void main(){ vUv = uv; vE = edge; vL = position; vLN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`precision highp float; precision highp sampler3D; uniform sampler3D tNoise; uniform vec3 uSunDir, uSunCol, uSkyCol, uHorCol, uGndCol, uAmb, uEyeL, uPlanet, uWet, uSpill, uLampC[${LAMPS}]; uniform vec4 uLampP[${LAMPS}]; uniform float uTime; varying float vE; varying vec2 vUv; varying vec3 vP, vN, vL, vLN;
      float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main(){
        vec3 V = -normalize(vP), N = normalize(vN), Nl = normalize(vLN), Vl = normalize(uEyeL - vL); bool within = dot(Nl, Vl) < 0.0; if (within) { N = -N; Nl = -Nl; }
        float c1 = clamp(dot(N, V), 0.0, 1.0), fr = 0.04 + 0.96 * pow(1.0 - c1, 5.0), a = 0.015 + fr * 0.35, dist = length(vP); vec3 c = vec3(0.0), up = -normalize(uPlanet);
        vec3 R = reflect(-V, N), Rl = reflect(-Vl, Nl); float ru = dot(R, up); vec3 day = ru > 0.0 ? mix(uHorCol, uSkyCol, ru) : mix(uHorCol, uGndCol, min(1.0, -ru * 1.5)), H = normalize(V + uSunDir);
        if (within) { c += uAmb * fr * 0.8; for (int i = 0; i < 4; i++) { if (i == 2) continue; vec3 d = normalize(uLampP[i].xyz - vL); float q = max(0.0, dot(Rl, d)); c += uLampC[i] * (pow(q, 5000.0) * 2.4 + pow(q, 420.0) * 0.10) * (0.25 + fr); } }
        else { a += 0.10; c += day * (0.10 + fr * 0.85) + uSpill * ((0.55 + 0.45 * c1) * (1.15 - 0.45 * vE) * smoothstep(2.5, 16.0, dist)); } if (!within) c += min(uSunCol, vec3(5.0)) * pow(max(0.0, dot(N, H)), 600.0) * 0.35;
        vec3 veil = uHorCol * 0.6 + uSkyCol * 0.25 + min(uSunCol, vec3(3.0)) * 0.03;
        // dust and old wiping at the rim
        float sm = texture(tNoise, vec3(vUv * 0.7, 0.4)).r, sc = texture(tNoise, vec3(vUv.x * 2.3 + vUv.y, vUv.y * 0.3, 0.7)).g; float dirt = smoothstep(0.80, 1.0, vE) * 0.09 + smoothstep(0.55, 0.8, sm * 0.6 + sc * 0.4) * 0.025; c += veil * dirt; a += dirt * 0.6;
        // breath: low on the pane, thinner in the middle
        if (uWet.z > 0.01) { float b = uWet.z * smoothstep(0.25, 1.05, vE + (sm - 0.5) * 0.9 - 0.15 * vUv.y); c += veil * b * 0.5; a += b * 0.5; }
        // rain: drops that hang, and drops that run
        if (uWet.x > 0.01) {
          float hang = 0.0, lite = 0.0;
          for (int o = 0; o < 2; o++) { float sz = o == 0 ? 0.085 : 0.042; vec2 g = vUv / sz, id = floor(g), f = fract(g) - 0.5; float r = h21(id + float(o) * 31.0), life = fract(uTime * (0.03 + r * 0.04) + r * 7.0); vec2 of = (vec2(h21(id + 3.0), h21(id + 7.0)) - 0.5) * 0.5; float d = length((f - of) * vec2(1.0, 0.85)), rr = (0.10 + 0.13 * h21(id + 11.0)) * smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.8, 1.0, life)) * step(r, uWet.x * (o == 0 ? 0.35 : 0.5)); float m = smoothstep(rr, rr * 0.7, d); hang = max(hang, m); lite += m * smoothstep(0.02, 0.3, -(f.y - of.y) / max(rr, 0.02) * 0.5 + 0.1); }
          float cw = 0.11; float cx = floor(vUv.x / cw); float r = h21(vec2(cx, 5.0)), sp = 0.18 + 0.5 * r, y = vUv.y + uTime * sp + r * 9.0, seg = floor(y / 1.3), on = step(h21(vec2(cx, seg)), uWet.x * 0.6), fy = fract(y / 1.3); float wob = (texture(tNoise, vec3(cx * 0.17, vUv.y * 0.9, 0.2)).g - 0.5) * 0.7; float dx = abs(fract(vUv.x / cw) - 0.5 - wob * 0.8) * cw; float tr = on * smoothstep(0.013, 0.006, dx) * smoothstep(0.02, 0.06, fy) * (1.0 - smoothstep(0.15, 0.75, fy)); float hd = on * smoothstep(0.019, 0.010, length(vec2(dx, (fy - 0.03) * 1.3)));
          float w = max(hang, max(tr * 0.7, hd)); c = mix(c, veil * (0.30 + 0.9 * lite + 0.7 * hd + 0.25 * tr), w * 0.6); a = max(a, w * 0.55);
        }
        // frost: ferns from the frame inward
        if (uWet.y > 0.01) { float f1 = texture(tNoise, vec3(vUv * 1.9, 0.13)).g, f2 = abs(texture(tNoise, vec3(vUv * 5.5, 0.61)).g - 0.5) * 2.0, f3 = abs(texture(tNoise, vec3(vUv * 13.0, 0.37)).g - 0.5) * 2.0; float g = vE + (f1 - 0.5) * 0.8 - (f2 * 0.34 + f3 * 0.05); float k = smoothstep(1.12 - uWet.y * 0.95, 1.36 - uWet.y * 0.95, g); k *= 0.78 + 0.22 * smoothstep(0.5, 0.1, f3); c = mix(c, veil * 1.15, k * 0.85); a = max(a, k * 0.8); }
        gl_FragColor = vec4(max(c, vec3(0.0)), clamp(a, 0.0, 1.0));
      }`,
  });
}
