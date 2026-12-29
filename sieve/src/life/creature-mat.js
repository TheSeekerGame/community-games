// What living things are made of: one material for everything with bones, one for shoals and
// one for flocks, one for their lights. Whatever differs between two creatures (markings,
// how lit they are, how faded, how drained) travels in the last two bones of their texture,
// so all of them share the same uniforms and cost one program.
//   texel 8  (there 0..1, phase, size, ripple speed)     9  (glow, pulse, bristle, drained 0..1)
//   texel 10 (marking colour, kind)                     11  (marking scale, strength, tint -1..1, noise offset)
import * as THREE from '../three.js';
import { lit, glowMat, U, LAYER } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { DRAWN } from '../gfx/drawn.js';

export const MARK = { none: 0, bands: 1, spots: 2, clouds: 3, lines: 4, cracks: 5, rings: 6 };

const VARY = 'varying vec4 vSkin, vI1, vI2, vI3; varying vec3 vB;';
const RIPPLE = (ph, rate, size) => `{ float fl = aSkin.w; if (fl > 0.004) { float k = uTime * ${rate} + ${ph}; transformed += objectNormal * ((sin(k * 1.9 - aSkin.z * 13.0 + position.x / ${size} * 2.0) + 0.45 * sin(k * 3.1 + aSkin.z * 7.0 + position.y / ${size} * 5.0)) * fl * ${size} * 0.055); } }`;
// what is thinner than a point and a half of the picture is drawn a point and a half thin, turned to the eye; and a strip that would have to be
// drawn many times too thick is not drawn at all. Else threads, trailing ends and far legs come and go in dots with every step. (aLine: creature-mesh.js)
// Drawn, nothing is sifted to be seen through either (thin above .6): in thin lines the holes are a sieve and not a bell. Skins without aLine stay as they are
const FINE = 'attribute vec4 aLine; uniform vec2 uRes, uTan; uniform float uInk;', FINE_U = { uRes: A.uRes, uTan: A.uTan, uInk: { get value() { return DRAWN.on ? 1 : 0; } } }, WHOLE = 'if (uInk > 0.5 && (aLine.w < 0.999 || dot(aLine.xyz, aLine.xyz) > 0.1)) vSkin.x = min(vSkin.x, 0.6);';
const LINE = (side, scale) => `if (aLine.w != 0.0 && dot(aLine.xyz, aLine.xyz) > 0.2 && projectionMatrix[2][3] < -0.5) {
    float z = -(viewMatrix * vec4(wp, 1.0)).z, need = 1.5 * z * uTan.y / uRes.y, most = exp2(abs(aLine.w) * 16.0 - 14.0) * ${scale}, w = most * max(0.0, length(aLine.xyz) * 2.0 - 1.0);
    if (z > 0.0) { vec3 sd = normalize(${side});
      if (aLine.w < 0.0) wp += sd * max(0.0, need - w);
      else if (need > most * (4.0 + 3.0 * fract(dot(normalize(aLine.xyz), vec3(17.3, 29.1, 41.7))))) wp -= sd * w;
      else { vec3 p = cross(normalize(cross(sd, wn)), normalize(wp)); float l = length(p); if (l > 0.04) wp += p / l * max(0.0, need - w * abs(dot(p, sd)) / l); }
      vP = wp; } }`;
// skin: markings, light through thin parts, drained colour
const FRAG = `
  float thin = vSkin.x, pt = vSkin.y * vI3.y; vec3 q = vB * vI3.x; float nz = texture(tNoise, vB * 0.21 + vI3.w).r;
  vec4 hide = vec4(texture(tNoise, vB * 1.15 + vI3.w).rg, texture(tNoise, vB.zxy * 3.1 + 0.37 + vI3.w).rg);   // hide: lumps and wrinkles
  float dry = (1.0 - gloss * 0.8) * (1.0 - min(1.0, thin * 2.0)) * (1.0 - min(1.0, glow));
  N = normalize(N + ((hide.xyz - 0.5) * vec3(0.9, 0.9, 1.1) + (hide.wxz - 0.5) * 0.55) * dry); ao *= 1.0 - 0.35 * dry * smoothstep(0.52, 0.34, hide.z);
  alb *= (0.74 + 0.52 * nz) * (0.86 + 0.28 * hide.w) * (1.0 + 0.16 * vI3.z);
  if (pt > 0.01) {
    int kind = int(vI2.w + 0.1); float k = 0.0;
    if (kind == 1) k = smoothstep(0.35, 0.8, 0.5 + 0.5 * sin(vSkin.z * vI3.x * 7.5 + (nz - 0.5) * 8.0));
    else if (kind == 2) k = smoothstep(0.58, 0.70, texture(tNoise, q * 0.095 + vI3.w).r);
    else if (kind == 3) k = smoothstep(0.35, 0.72, texture(tNoise, q * 0.03 + vI3.w).r) * 0.8;
    else if (kind == 4) k = smoothstep(0.55, 0.75, 0.5 + 0.5 * sin((vB.y * 1.2 + abs(vB.x) * 0.7) * vI3.x * 4.4 + (nz - 0.5) * 5.0));
    else if (kind == 5) k = smoothstep(0.055, 0.02, abs(texture(tNoise, q * 0.05 + vI3.w).r - 0.5));
    else if (kind == 6) { float r = texture(tNoise, q * 0.055 + vI3.w).r; k = smoothstep(0.05, 0.02, abs(r - 0.62)); }
    k *= pt; alb = mix(alb, vI2.rgb, k); glow += k * vI1.y;
  }
  glow *= vI1.x; alb = mix(alb, vec3(1.0, 0.93, 0.82), vI1.z * 0.7); glow += vI1.z * 0.9;      // z: caught by the scanner
  if (thin > 0.02) { float nl = dot(N, uSunDir); if (nl < 0.0) N = normalize(N - uSunDir * (1.7 * nl * min(1.0, thin * 1.4))); wrap = mix(wrap, 0.75, thin); alb = mix(alb, alb * alb * 1.6 + alb * 0.25, thin * 0.4); }
  if (thin > 0.6) { float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vP))), 1.6); if (mix(1.0, 0.34 + 0.66 * fr, (thin - 0.6) * 2.5) <= by) discard; }
  { float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vP))), 3.0); alb += (alb * 0.9 + 0.10) * rim * (1.0 - min(1.0, thin * 1.5)); }      // a pale edge, so that a body stands out from the grass
  float gr = dot(alb, vec3(0.3, 0.59, 0.11)); alb = mix(alb, vec3(gr * 0.75 + 0.02), vI1.w); glow *= 1.0 - vI1.w;`;

let skin = null, shoal = null, flock = null, lights = null;
export const skinMat = () => skin || (skin = lit({
  name: 'creature', wrap: 0.2, uniforms: FINE_U,
  extra: { parsV: `attribute vec4 aSkin; ${FINE} ${VARY}`, parsF: VARY, frag: FRAG, vertEnd: `
#ifdef USE_SKINNING
  ${LINE('mat3(modelMatrix) * ((skinWeight.x * boneMatX + skinWeight.y * boneMatY) * vec4(aLine.xyz, 0.0)).xyz', 'length(modelMatrix[0].xyz)')}
#endif`, vert: `
#ifdef USE_SKINNING
  vec4 I0 = texelFetch(boneTexture, ivec2(8, 15), 0); vI1 = texelFetch(boneTexture, ivec2(9, 15), 0); vI2 = texelFetch(boneTexture, ivec2(10, 15), 0); vI3 = texelFetch(boneTexture, ivec2(11, 15), 0);
  vFade = I0.x; vSkin = aSkin; ${WHOLE} vB = position / I0.z;
  ${RIPPLE('I0.y', 'I0.w', 'I0.z')}
#endif` },
}));

// things that come in dozens. uSize: length or span of the grown body; uMark, uPat: markings; uGlowing: how lit
// aMove: (phase, beat, bank or bend, pitch). Fish wave along z; birds beat by |x|.
const many = (name, move) => ({ spec, plan, size }) => {
  const c = plan.mark || [0.5, 0.5, 0.5], p = plan.pat || [0, 1, 0, 0];
  return lit({ name, instanced: true, wrap: 0.3, uniforms: { ...FINE_U, uSize: { value: size }, uMark: { value: new THREE.Vector4(c[0], c[1], c[2], p[0]) }, uPat: { value: new THREE.Vector4(p[1], p[2], 0, p[3]) }, uGlowing: { value: new THREE.Vector4(1, 0, 0, 0) } },
    extra: { vertEnd: LINE('X * aLine.x + up * aLine.y + Z * aLine.z', 'iPos.w'), parsV: `${FINE} attribute vec4 aSkin, aMove; uniform float uSize; uniform vec4 uMark, uPat, uGlowing; ${VARY}`, parsF: VARY, frag: FRAG, vert: `vI1 = uGlowing; vI2 = uMark; vI3 = vec4(uPat.xy, iVar.y * 2.0 - 1.0, uPat.w); vSkin = aSkin; ${WHOLE} vB = position / uSize; ${move}` } });
};
export const fishMat = many('fish', `
  { float z = transformed.z / uSize, w = (0.5 - z) * (0.5 - z), a = uTime * aMove.y + aMove.x, b = sin(a + z * 5.0) * w * 0.17 + aMove.z * z * z; transformed.x += b * uSize; objectNormal.z += cos(a + z * 5.0) * w * 0.6; transformed.y += -aMove.w * transformed.z; }
  ${RIPPLE('aMove.x', '1.6', 'uSize')}`);
export const flockMat = many('flock', `
  { float s = abs(transformed.x) / uSize * 2.0, a = uTime * aMove.y + aMove.x, g = 0.5 + 0.5 * sin(uTime * 0.23 + aMove.x), th = (sin(a - s * 1.1) * mix(0.25, 1.0, g) * 0.62 + 0.10) * smoothstep(0.03, 0.35, s) * (0.55 + 0.6 * s);
    float r = abs(transformed.x), sg = sign(transformed.x); transformed.x = sg * r * cos(th); transformed.y += r * sin(th) - sin(a) * 0.035 * uSize * g;
    float cb = cos(aMove.z), sb = sin(aMove.z), cp = cos(aMove.w), sp = sin(aMove.w); vec3 t = transformed; t = vec3(t.x * cb - t.y * sb, t.x * sb + t.y * cb, t.z); transformed = vec3(t.x, t.y * cp + t.z * sp, t.z * cp - t.y * sp);
    vec3 n = objectNormal; n = vec3(n.x * cos(th) - n.y * sin(th) * sg, n.x * sin(th) * sg + n.y * cos(th), n.z); objectNormal = vec3(n.x * cb - n.y * sb, n.x * sb + n.y * cb, n.z); }
  ${RIPPLE('aMove.x', '2.0', 'uSize')}`);
const wrapMany = (f) => (spec, plan, size) => f({ spec, plan, size });
export const makeFishMat = wrapMany(fishMat), makeFlockMat = wrapMany(flockMat);

// soft light round lamps, sacs and lit tips: quads fixed to bones, always facing the eye
export const lightMat = () => lights || (lights = glowMat({
  vertexColors: true, power: 1, pars: 'attribute vec3 aAt; uniform highp sampler2D boneTexture; varying float vG;',
  vert: `int j = int(skinIndex.x) * 4, bx = j % 16, by = j / 16; mat4 B = mat4(texelFetch(boneTexture, ivec2(bx, by), 0), texelFetch(boneTexture, ivec2(bx + 1, by), 0), texelFetch(boneTexture, ivec2(bx + 2, by), 0), texelFetch(boneTexture, ivec2(bx + 3, by), 0));
    vec4 J0 = texelFetch(boneTexture, ivec2(8, 15), 0), J1 = texelFetch(boneTexture, ivec2(9, 15), 0); vG = J0.x * min(1.2, J1.x) * 0.42 * (1.0 - J1.w);
    vec4 c0 = modelMatrix * B * vec4(aAt, 1.0); float sz = length(modelMatrix[0].xyz); vec3 F = normalize(c0.xyz), R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)), UU = cross(F, R);
    vP = c0.xyz + (R * position.x + UU * position.y) * sz - F * position.z * sz; vN = F; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); if (true) return;`,
  frag: 'a *= vG;',
}));
// lights: [{ p, bone, size, power }] -> geometry for lightMat
export function lightGeometry(L, color) {
  const n = L.length, pos = new Float32Array(n * 12), at = new Float32Array(n * 12), uv = new Float32Array(n * 8), col = new Float32Array(n * 12), nor = new Float32Array(n * 12), si = new Uint8Array(n * 16), idx = [];
  L.forEach((l, i) => { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], j) => { const k = i * 4 + j; pos.set([x * l.size, y * l.size, l.size * 0.25], k * 3); at.set(l.p, k * 3); uv.set([x * 0.5 + 0.5, y * 0.5 + 0.5], k * 2); col.set((l.color || color).map((v) => v * l.power), k * 3); si[k * 4] = l.bone; }); const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aAt', new THREE.BufferAttribute(at, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setIndex(idx);
  return g;
}

// what is left of one: the same markings on pieces that lie still, hollow, a last trace of its light inside (fight/remains.js). aB: where a point was in the living body
export const huskMat = ({ size, mark, pat, inner }) => lit({ name: 'husk', wrap: 0.2, doubleSide: true, fade: [-2, -1, 185, 220], uniforms: { uSize: { value: size }, uMark: { value: new THREE.Vector4(...mark) }, uPat: { value: new THREE.Vector4(...pat) }, uInner: { value: new THREE.Vector3(...inner) } },
  extra: { parsV: `attribute vec4 aSkin; attribute vec3 aB; uniform float uSize; uniform vec4 uMark, uPat; ${VARY}`, parsF: `uniform vec3 uInner; ${VARY}`, vert: 'vI1 = vec4(0.3, 0.0, 0.0, 0.42); vI2 = uMark; vI3 = uPat; vSkin = vec4(min(aSkin.x, 0.6), aSkin.yzw); vB = aB / uSize;', frag: `${FRAG} if (!gl_FrontFacing) { alb = mix(alb * 0.3, uInner, 0.3); glow = 0.16; }` } });
