// The ground of Tally for each point of the picture: dust in the grooves, a dark bank on both sides, and the lines drawn on where the mesh is too coarse to have them.
// Lines and fields are those of lines.js, line for line, and must stay the same. Nothing may flicker: a line is always averaged over what one point of the picture
// covers, and where one line is finer than that they give way to one broad band for each 32
import * as THREE from '../../three.js';
import { Terrain } from '../../planet/terrain.js';
import { FIELD, STRETCH, SWERVE } from './lines.js';
const pars = `
uniform vec3 uLineG, uLineE, uLineF; uniform vec4 uLines; uniform uint uLineSeed; uniform float uField[96];      /* uLines: how many, meters between two, how far aside the odd one goes, radius */
uint tallyHash(int f, int j){ uint h = (uint(f) * 0x9E3779B1u) ^ (uint(j) * 0x85EBCA6Bu) ^ uLineSeed; h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; return h ^ (h >> 15); }
float tallyRun(float x, float w){ float f = floor(x); return f * w + clamp(x - f - 0.5 + 0.5 * w, 0.0, w); }      /* how much line there is up to x, lines w wide about every half */
float tallyShare(float x, float dx, float w){ dx = max(dx, 1e-4); return (tallyRun(x + 0.5 * dx + 0.5, w) - tallyRun(x - 0.5 * dx + 0.5, w)) / dx; }
`;
const frag = `
  float tame = clamp(mark / 0.3, 0.0, 1.0), hold = clamp((mark - 0.3) / 0.62, 0.0, 1.0); hold = smoothstep(0.03, 0.5, hold + (n1 - 0.5) * 0.18 * (1.0 - hold));
  float tc = dot(up, uLineG), tu = dot(up, uLineE), tv = dot(up, uLineF), ts = length(vec2(tu, tv)), ta = atan(ts, tc) / 3.14159265 * uLines.x, every = uLines.y;
  vec3 across = (uLineE * tu + uLineF * tv) / max(ts, 1e-5) * tc - uLineG * ts;                                    /* the way from one line to the next */
  vec3 ray = normalize(vP); float lean = max(0.02, abs(dot(ray, N))); vec3 flat_ = ray - up * dot(ray, up); float da = px * (1.0 + abs(dot(flat_, across)) * (1.0 / lean - 1.0)) / every;      /* lines covered by one point of the picture */
  float d1 = abs(ta - floor(ta + 0.5)), side = sign(ta - floor(ta + 0.5)), fine = 1.0 - smoothstep(0.15, 0.32, da);
  if (fine > 0.0) {                                             /* the one that is out of step */
    int f = int(floor(ta / ${FIELD}.0)); float M = f > 0 && f < 96 ? uField[f] : 0.0;
    if (M > 0.5) { float az = atan(tv, tu) / 6.28318531; az = (az < 0.0 ? az + 1.0 : az) * M; float j = min(M - 1.0, floor(az)); uint h = tallyHash(f, int(j)); float o = float(f * ${FIELD} + 7 + int(h & 15u)), off = ta - o;
      if (abs(off) < 1.5) { float along = abs(az - j - 0.35 - 0.3 * float((h >> 8) & 255u) / 255.0) * 6.28318531 * ts * uLines.w / M, D = ((h >> 16 & 1u) == 1u ? 1.0 : -1.0) * uLines.z * smoothstep(${STRETCH + SWERVE}.0, ${STRETCH}.0, along), e = off - D;
        if (abs(off) < 0.5) { d1 = abs(e); side = sign(e); } else if (abs(e) < d1) { d1 = abs(e); side = sign(e); } } } }
  float m1 = d1 * every, soft1 = max(0.35, da * every * 0.6), wob = (n2 - 0.5) * 1.1 * near;                       /* meters from the middle of a line */
  float in1 = smoothstep(4.8 + soft1, 3.2 - soft1 * 0.4, m1 + wob), wide1 = 15.0 / every;
  float line = mix(tallyShare(ta, da, wide1), in1 * min(1.0, 7.0 / (da * every)), fine) * (1.0 - smoothstep(0.35, 1.1, da));
  float bank = smoothstep(12.0 + soft1, 9.8 - soft1 * 0.4, m1 + wob * 2.0) * min(1.0, 19.0 / (da * every)) * fine;
  float broad = tallyShare(ta / ${FIELD}.0, da / ${FIELD}.0, 0.2) * smoothstep(0.18, 0.7, da), far = smoothstep(95.0, 190.0, d) * (1.0 - smoothstep(0.05, 0.16, da));
  vec3 ground = alb;
  alb = mix(alb, mix(uRock, uHigh, 0.10 + 0.5 * n1) * (0.86 + 0.2 * clump), (1.0 - tame) * 0.8);                  /* hills nobody counted */
  alb = mix(alb, uHigh * (0.94 + 0.22 * n1), tame * (1.0 - hold) * 0.62);                                         /* and dust where lines were */
  alb = mix(alb, uOther * 1.3 + alb * 0.08, hold * bank * 0.86);                                                   /* what was dug out is dark and lies on both sides: that is what one sees of a line from eye height */
  alb = mix(alb, uOther * (0.8 + 0.5 * n2 * mid + 0.2 * n1), hold * clamp(line * 0.88 + broad * 0.66 + smoothstep(0.35, 1.1, da) * 0.08, 0.0, 0.95));
  N = normalize(N - across * side * far * hold * smoothstep(1.2, 2.6, m1) * smoothstep(5.2, 3.8, m1) * 0.75);      /* walls of a groove the mesh has lost */
  ao *= 1.0 - 0.3 * in1 * hold * fine; slope *= 1.0 - 0.9 * hold * fine * smoothstep(7.0, 5.0, m1);             /* the walls are cut, not broken: no beds of rock in them */
`;
export const skin = { define: 'TALLY', pars, frag, uniforms(w) {
  const L = new Terrain(w).mine.L, v = (a) => ({ value: new THREE.Vector3(...a) });
  return { uLineG: v(L.g), uLineE: v(L.e), uLineF: v(L.f), uLines: { value: new THREE.Vector4(L.count, L.every, L.aside, L.R) }, uLineSeed: { value: L.seed >>> 0 }, uField: { value: L.round } };
} };
