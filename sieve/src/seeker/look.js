// How the Seeker's cloth is lit (what is worn under it is drawn a few cm deeper than it is, so cloth
// always lies on top), and how the eight natures show in it. Body, growth and
// cloak share these uniforms: `nat` holds how much of each nature shows, 0..1.
import * as THREE from '../three.js';
import { lit } from '../gfx/materials.js';
import { TINT } from '../essence/tones.js';
import { INK } from '../core/color.js';
import { TRIM } from './model.js';

export const makeUniforms = () => ({ uNatA: { value: new THREE.Vector4(0, 0, 0, 0) }, uNatB: { value: new THREE.Vector4(0, 0, 0, 0) }, uPulse: { value: 0 }, uLamp: { value: 1 }, uHem: { value: 0.0 }, uPack: { value: 1 }, uLa: { value: new THREE.Vector4(0, 1, 0, 0) }, uLb: { value: new THREE.Vector4(0, 1, 0, 0) }, uHand: { value: new THREE.Vector2(0.05, 0.05) }, uDissolve: { value: 1 }, uTone: { value: new THREE.Vector3(...INK.core) } });
const v3 = (c, k = 1) => `vec3(${c.map((v) => (v * k).toFixed(4)).join(',')})`;

const PARS_V = 'uniform float uPack; uniform vec2 uHand; attribute vec2 aux; varying vec2 vAux; varying vec3 vRest, vLa, vLb; uniform vec4 uLa, uLb;';
const PARS_F = /* glsl */`varying vec2 vAux; varying vec3 vRest, vLa, vLb; uniform vec4 uLa, uLb; uniform vec4 uNatA, uNatB; uniform float uPulse, uLamp, uHem; uniform vec3 uTone;
float line(float x, float w){ float f = fwidth(x), d = abs(fract(x) - 0.5); w = max(w, f * 0.6); return (1.0 - smoothstep(w * 0.5, w, d)) * min(1.0, 0.02 / max(f * 0.6, 0.02) + 0.35); }`;
// what cloth does that stone does not: stains, a pale nap at grazing light, sun through it
const frag = (cloak) => /* glsl */`
  float cl = ${cloak ? '1.0' : 'vAux.x'}, back = gl_FrontFacing${cloak ? ' || vAux.x > 2.0' : ''} ? 0.0 : 1.0; vec3 rest = ${cloak ? 'vec3(vAux.x * 2.3, vAux.y, 0.31)' : 'vRest'}, seam = vec3(0.0); float edge = ${cloak ? 'max(smoothstep(0.955, 0.985, vAux.y), max(smoothstep(0.022, 0.008, vAux.x), smoothstep(0.978, 0.992, vAux.x) * step(vAux.x, 2.0)))' : 'vAux.y'};
  float n1 = texture(tNoise, rest * 0.83).r, n2 = texture(tNoise, rest * 3.7 + 0.37).g, up = dot(N, normalize(vP - uPlanet));
  if (cl > 0.5) {
    alb *= (0.88 + 0.24 * n1) * (0.91 + 0.18 * n2);
    ${cloak ? 'if (vAux.x < 2.0) { float worn = texture(tNoise, vec3(vAux.x * 5.1, vAux.y * 0.25, 0.6)).g * 0.65 + texture(tNoise, vec3(vAux.x * 13.0, 0.2, 0.1)).r * 0.35; if (vAux.y > 1.0 - uHem * smoothstep(0.50, 0.80, worn) + 0.0005) discard; }' : ''}
    float wy = rest.y * 118.0, wx = ${cloak ? 'rest.x' : '(rest.x + rest.z)'} * 118.0, wf = smoothstep(0.55, 0.15, max(fwidth(wy), fwidth(wx))); alb *= 1.0 + wf * 0.13 * sin(wy * 6.2832) * sin(wx * 6.2832 + 3.14159 * floor(wy));   // the weave, seen only from near
    ${cloak ? 'if (vAux.x < 2.0) { float tx = vAux.x * 96.0, tk = floor(tx), th0 = fract(sin(tk * 12.9898) * 43758.5453), td = step(0.30, th0) * smoothstep(0.30, 0.18, abs(fract(tx) - 0.5)) * smoothstep(0.012, 0.007, abs(vAux.y - 0.935)); alb *= 1.0 - 0.50 * td * smoothstep(0.9, 0.3, fwidth(tx)); alb *= 1.0 - 0.22 * smoothstep(0.004, 0.001, abs(vAux.y - 0.958)); }' : ''}
    ${cloak ? 'if (vAux.x < 2.0) { float e = min(vAux.x, 1.0 - vAux.x) * 1.9, d = min(1.0 - vAux.y, max(e, 0.0) + 0.045), w = fwidth(d) + 0.002, band = smoothstep(0.070 - w, 0.070 + w, d) * (1.0 - smoothstep(0.136 - w, 0.136 + w, d)), thin = smoothstep(w + 0.005, 0.004, abs(d - 0.156)); float zig = abs(fract(vAux.x * 41.0 + 0.5 * step(vAux.y, 0.9)) - 0.5) * 2.0; band *= 0.86 + 0.14 * smoothstep(0.4, 0.6, zig) * (1.0 - smoothstep(0.2, 0.7, fwidth(vAux.x * 41.0))); alb = mix(alb, ' + v3(TRIM) + ' * (0.8 + 0.4 * n2), max(band, thin * 0.7)); }' : ''}      // the border woven into it
    if (back > 0.5) { alb *= ${v3([0.40, 0.37, 0.36])}; ao *= 0.75; }
    float still = uNatA.x, tide = uNatA.y, ember = uNatA.z, haze = uNatA.w, glass = uNatB.y, loam = uNatB.z, spark = uNatB.w;
    alb = mix(alb, ${v3(INK.bone, 0.62)}, still * 0.62 * smoothstep(0.05, 0.75, up * 0.7 + n2 * 0.9 - 0.35) * (1.0 - back));
    float wet = tide * smoothstep(0.30, 0.62, n1 + ${cloak ? 'vAux.y * 0.45' : '0.0'}); alb *= 1.0 - 0.42 * wet; gloss = max(gloss, wet * 0.55);
    float moss = loam * smoothstep(0.60, 0.78, n1 * 0.62 + n2 * 0.46 + ${cloak ? 'max(0.0, vAux.y - 0.70) * 0.75' : 'max(0.0, up) * 0.17'}); alb = mix(alb, mix(${v3([0.185, 0.200, 0.085])}, ${v3([0.050, 0.066, 0.034])}, n2), moss * 0.80);
    seam += ${v3([0.95, 0.27, 0.10])} * ember * edge * (0.42 + 0.38 * sin(uTime * 0.7 + rest.x * 6.0 + rest.y * 3.0)) * smoothstep(0.25, 0.75, n2 + 0.12);
    ${cloak ? `if (spark > 0.01 && vAux.x < 2.0) { float th = line(vAux.x * 17.0 + 0.10 * sin(vAux.y * 21.0) + 0.06 * sin(vAux.y * 47.0 + vAux.x * 90.0), 0.030), r = fract(vAux.y * 0.9 - uTime * 0.33 + floor(vAux.x * 17.0) * 0.377); seam += ${v3(TINT[7], 1.5)} * spark * th * (0.16 + 1.5 * smoothstep(0.75, 1.0, r)) * smoothstep(0.18, 0.4, vAux.y) * (1.0 - back * 0.6); }
    if (haze > 0.01 && vAux.x < 2.0) { float wisp = texture(tNoise, vec3(vAux.x * 3.9, vAux.y * 0.42 - uTime * 0.025, 0.2)).g * 0.6 + texture(tNoise, vec3(vAux.x * 9.7, vAux.y * 0.6 - uTime * 0.05, 0.8)).r * 0.4, d = smoothstep(1.0 - 0.34 * haze, 1.0 + 0.02 * (1.0 - haze), vAux.y + (wisp - 0.5) * 0.46 * smoothstep(0.35, 0.9, vAux.y)); if (d > bayer8(gl_FragCoord.xy) * 0.96 + 0.03) discard; alb = mix(alb, ${v3([0.34, 0.27, 0.40])}, haze * 0.6 * smoothstep(0.55, 1.0, vAux.y)); }` : ''}
    ${cloak ? 'seam += uTone * uPulse * exp(-pow((vAux.y - (1.0 - uPulse) * 1.5) * 7.0, 2.0)) * 0.9;' : 'seam += uTone * uPulse * uPulse * 0.25;'}
  }`;
const out = (cloak) => /* glsl */`
  { float a = dot(vLa, vLa), b = dot(vLb, vLb); col += alb * (vec3(1.0, 0.50, 0.20) * (uLa.w * max(0.0, dot(N, vLa) / sqrt(a + 1e-4) + 0.35) / (0.10 + a)) + uTone * (uLb.w * max(0.0, dot(N, vLb) / sqrt(b + 1e-4) + 0.35) / (0.10 + b))) * ao; }     // what they carry lights them
  if (cl > 0.5) { vec3 V = -normalize(vP); float g = 1.0 - abs(dot(N, V)); g *= g;
  #ifdef INTERIOR
    seam *= 0.5;
    col += alb * uCabAmb * (g * 0.9 * ao);
  #else
    seam *= mix(0.40, 1.0, smoothstep(0.02, 0.22, uHorCol.g));       // the eye opens at night
    col += alb * mix(uHorCol, uSkyCol, 0.5 + 0.5 * up) * (g * 0.75 * ao);
    ${cloak ? 'float thru = max(0.0, -dot(N, uSunDir)) * pow(max(0.0, dot(-V, uSunDir)), 1.5); col += alb * alb * uSunCol * (thru * 0.55 * shadowCloud(vP));' : ''}
  #endif
    // the cloak stays its own gold under any sun: half of what tints it is taken back
    col = mix(col, alb * (dot(col, vec3(0.2126, 0.7152, 0.0722)) / max(dot(alb, vec3(0.2126, 0.7152, 0.0722)), 1e-3)), 0.58) + seam; }`;
export function clothMat(uniforms, { cloak = false, interior = false } = {}) {
  return lit({ name: cloak ? 'cloak' : 'seeker', interior, doubleSide: true, wrap: 0.22, uniforms, extra: { parsV: PARS_V, vert: `vAux = aux; vRest = position; ${cloak ? '' : 'if (aux.y < -0.5) transformed *= uPack;'}`, vertEnd: 'vLa = mat3(modelMatrix) * (uLa.xyz - transformed); vLb = mat3(modelMatrix) * (uLb.xyz - transformed); ' + (cloak ? 'if (aux.x < 2.0) wp += normalize(wp) * 0.034 * (1.0 - smoothstep(0.24, 0.37, aux.y));' : 'if (aux.x < 0.5) wp += normalize(wp) * (aux.y > 3.5 ? uHand.y : aux.y > 2.5 ? uHand.x : max(0.0, aux.y));'), parsF: PARS_F, frag: frag(cloak), out: out(cloak) } });
}
