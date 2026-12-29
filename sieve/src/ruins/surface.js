// What a built thing is made of, seen from near: the fibres of what grew, the flecks and veins of stone, brushed metal, planes in crystal, bundles of reed, patches of scrap.
// Worked out in the shader in the plot's own frame, over the plain weathering of parts.js, and gone some thirty meters off.
//   builtMat(world, o)       stoneMat() that knows what a corner is made of: it stands in its `sway`, 0.2 to 0.6 (matter() in craft/marks.js puts it there)
import { stoneMat } from './parts.js';

const VERT = 'vK = 0.0; if (vMat.y > 0.18 && vMat.y < 0.7) { vK = floor((vMat.y - 0.2) / 0.06 + 0.5) + 1.0; vMat.y = 0.0; }';
const FRAG = /* glsl */`
  float seen = (1.0 - smoothstep(14.0, 34.0, far)) * step(0.5, vK) * (1.0 - step(0.3, glow));
  if (seen > 0.0) {
    vec3 on = vec3(dot(N, vX), dot(N, vY), dot(N, cross(vX, vY))); float lies = step(0.9, abs(on.y)), k = floor(vK + 0.5); vec3 L = lies > 0.5 ? vO.yxz : vO;      // along y on what stands, along x on what lies
    if (k < 2.5) {                                               // what grew: fine fibres that lean and part as they rise, slow bands, and here and there the walls of long cells
      vec3 q = L + (texture(tNoise, L * vec3(0.05, 0.034, 0.05) + 0.21).rgr - 0.5) * vec3(1.9, 0.0, 1.9); float f = texture(tNoise, q * vec3(2.3, 0.085, 2.3) + 0.3).g, w = texture(tNoise, q * vec3(0.42, 0.03, 0.42) + 0.6).r, c = abs(texture(tNoise, q * vec3(0.6, 0.085, 0.6) + 0.7).r - 0.5), e = fwidth(c), wall = (1.0 - smoothstep(0.006, 0.01 + e * 1.5, c)) * (1.0 - smoothstep(0.02, 0.07, e)) * smoothstep(0.46, 0.62, w);
      alb *= 1.0 + seen * ((f - 0.5) * 0.34 + (w - 0.5) * 0.24); alb *= 1.0 - seen * 0.13 * wall; gloss *= 1.0 + seen * (f - 0.5) * 0.7; if (k > 1.5) glow += seen * 0.1 * wall;
    } else if (k < 3.5) {                                        // stone: flecks, and now and then a vein
      float c = texture(tNoise, vO * 1.25).g, v = abs(texture(tNoise, vO * 0.19 + 0.17).g - 0.5), e = fwidth(v); alb *= 1.0 + seen * (0.11 * smoothstep(0.60, 0.72, c) - 0.12 * smoothstep(0.39, 0.28, c)); alb *= 1.0 - seen * 0.09 * (1.0 - smoothstep(0.004, 0.006 + e, v)) * smoothstep(0.42, 0.6, n1);
    } else if (k < 4.5) {                                        // metal: brushed one way, rubbed bright in places
      float f = texture(tNoise, L * vec3(0.5, 9.0, 0.5)).g, r = texture(tNoise, vO * 0.42).g; alb *= 1.0 + seen * ((f - 0.5) * 0.22 + 0.16 * smoothstep(0.56, 0.7, r)); gloss *= 1.0 - seen * 0.45 * smoothstep(0.5, 0.35, r);
    } else if (k < 5.5) {                                        // crystal: planes within, each with a light of its own
      vec3 q = vO * 0.36 + (texture(tNoise, vO * 0.11).rgr - 0.5) * 0.35; float a = floor(texture(tNoise, q).r * 9.0) / 9.0, b = floor(dot(vO, vec3(0.62, 1.0, 0.41)) * 1.9 + a * 5.0); b = fract(sin(b * 12.98) * 43758.5); alb *= 1.0 + seen * ((a - 0.5) * 0.5 + (b - 0.5) * 0.3); glow += seen * 0.07 * step(0.75, b);
    } else if (k < 6.5) {                                        // reed: bundles laid one over another, tied
      float y = (lies > 0.5 ? vO.z : vO.y) * 9.0 + (texture(tNoise, vO * 0.3).g - 0.5) * 0.7, e = fwidth(y), r = abs(fract(y) - 0.5) * 2.0, id = fract(sin(floor(y) * 91.7) * 43758.5), s = texture(tNoise, vO.xzy * vec3(1.4, 1.4, 9.0)).g; float o = 1.0 - smoothstep(0.3, 0.8, e); alb *= 1.0 + seen * o * (0.16 - 0.44 * r * r * r + 0.2 * (id - 0.5)) + seen * (s - 0.5) * 0.35;
    } else {                                                     // scrap: sheets of many kinds, stained along their edges
      vec3 q = vO * vec3(1.5, 1.9, 1.5) + 0.37; vec3 c = floor(q); float h = fract(sin(dot(c, vec3(12.98, 78.23, 37.71))) * 43758.5), s = texture(tNoise, vO * 0.5).g; alb *= 1.0 + seen * (h - 0.5) * 0.34; alb = mix(alb, alb * vec3(1.05, 0.66, 0.46), seen * 0.6 * smoothstep(0.54, 0.74, s * 0.8 + h * 0.2)); gloss *= 1.0 - seen * 0.5 * h;
    }
  }`;
export const builtMat = (world, o = {}) => stoneMat(world, { ...o, extra: { parsV: 'flat varying float vK;', vert: VERT, parsF: 'flat varying float vK;', frag: FRAG } });
