// The ground's own material: the shared light (materials.js) on the streamed mesh. What lies on it is decided per pixel, so
// nothing needs a texture file and every border is a clean one: bare rock where it is steep, in beds; snow; grain; loose stones; wet; veins.
import * as THREE from '../three.js';
import { U, NOISE_GLSL, SUN_GLSL, LIGHT_GLSL } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { DRAWN } from '../gfx/drawn.js';
import { cellTexture } from '../gfx/noise3d.js';
import { SHOWS } from './terrain.js';
import { skinOf, dressed } from './skins.js';
import { OWN } from '../types/kit.js';
import { BUILT } from '../universe/idea.js';

export function groundMaterial(world) {
  const p = world.pal, v = (c) => ({ value: new THREE.Vector3(...c) }), land = world.kind === 'land', K = world.land.rock;
  // ripples run across the wind. Whole numbers of them in 512 m, for there uTile begins again
  const a = world.air.windDir, W = [Math.cos(a) * 0.8, Math.sin(a * 1.7) * 0.5, Math.sin(a) * 0.8], l = Math.hypot(...W), rip = new THREE.Vector3(...W.map((x) => Math.round(x / l * 300)));
  // strokes of a brush: a noise drawn out along one direction. Whole numbers again, for the same reason
  const t = Math.abs(W[1]) < 0.6 * l ? [0, 1, 0] : [1, 0, 0], u = W.map((x) => x / l), s = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]], m = Math.hypot(...s), f = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]], I = (v, k) => v.map((x) => Math.round(x * k)), brush = new THREE.Matrix3().set(...I(s, 6), ...I(u, 34), ...I(f, 34 / m));
  const skin = skinOf(world), kind = world.land.skin?.kind || 0, none = { d: [0, 1, 0], wide: 1, reach: 0, seed: 0 }, young = Array.from({ length: 5 }, (_, i) => world.land.scar?.young[i] || none);      // craters with rays, five at most
  const M = new THREE.ShaderMaterial({
    name: 'ground', uniforms: { ...U, uTan: A.uTan, uRes: A.uRes, tCells: { value: cellTexture() }, uFine: { value: 0 }, uMorph: { value: new THREE.Vector2(1e9, 2e9) }, uAccent: v(p.accent), uRock: v(p.rock), uHigh: v(p.g1), uOther: v(p.g2 || p.g1), uSkin: { value: kind === OWN ? 0 : kind }, uShows: { value: SHOWS[kind] ?? 0 }, uYoung: { value: young.map((c) => new THREE.Vector4(...c.d, c.wide)) }, uThrow: { value: young.map((c) => new THREE.Vector3(c.reach / c.wide, c.seed, world.radius / c.wide)) }, uRip: { value: rip }, uBrush: { value: brush }, uSnow: v(p.snow), uSnowAt: { value: land ? world.land.snow + (world.land.sea ?? 0) : 1e6 }, uWetness: { value: 0 }, uSnowFall: { value: 0 }, uStrata: { value: K ? { beds: 1, folds: 1, courses: 0.8 }[K.kind] ?? 0 : land ? 1 : 0.3 }, uSeaH: { value: world.land.sea ?? world.land.sheet ?? -1e5 }, uSteps: { value: world.land.sheet === undefined ? new THREE.Vector2(5, 16) : new THREE.Vector2(-2, -1) }, uPulse: { value: 1 }, ...(skin?.uniforms?.(world) || {}), uBuilt: { value: new THREE.Vector4(K ? BUILT.indexOf(K.kind) : 0, K ? K.thick : 1, K ? K.much : 1, K ? K.second : 0.34) }, uRock2: v(K ? K.color : p.g1) },
    vertexShader: `attribute vec4 aPos, aNor, aCol, aMore; uniform vec3 uPlanet; uniform vec2 uMorph; varying vec3 vP, vN, vC; varying vec2 vG; varying vec3 vM;
      void main(){ vec3 w = (modelMatrix * vec4(aPos.xyz, 1.0)).xyz; float m = smoothstep(uMorph.x, uMorph.y, length(w)); w += normalize(w - uPlanet) * (aPos.w * m); vP = w; vN = aNor.xyz; vC = aCol.rgb * aCol.rgb; vG = vec2(aNor.w, aCol.a); vM = aMore.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: `precision highp float; precision highp sampler3D; ${NOISE_GLSL} ${SUN_GLSL} ${LIGHT_GLSL}
      uniform sampler3D tCells; uniform mat3 uBrush; uniform vec2 uTan, uRes; uniform vec3 uOther, uRip, uAccent, uRock, uHigh, uSnow, uTile; uniform float uWetness, uSnowFall, uStrata, uSeaH, uPulse, uFine, uSnowAt, uSkin, uShows; uniform vec2 uSteps; uniform vec4 uBuilt; uniform vec3 uRock2; uniform vec4 uYoung[5]; uniform vec3 uThrow[5]; varying vec3 vP, vN, vC; varying vec2 vG; varying vec3 vM;
      #ifdef HOLE
      uniform vec4 uMouths[4];                                 // the way into a cave (src/caves): its own skin begins there
      #endif
      void main(){
        #ifdef HOLE
        for (int i = 0; i < 4; i++) if (uMouths[i].w > 0.0 && length(vP - uMouths[i].xyz) < uMouths[i].w - 0.7 * bayer4(gl_FragCoord.xy)) discard;
        #endif
        vec3 up = normalize(vP - uPlanet), N = normalize(vN); float d = length(vP), slope = vM.x, hill = vM.y * 2.0 - 1.0, alt = altitudeOf(vP); vec3 q = vP + uTile;
        vec3 fn = cross(dFdx(vP), dFdy(vP)); fn /= max(length(fn), 1e-9); slope = max(slope, smoothstep(0.34, 0.5, 1.0 - abs(dot(fn, up))) * 0.5);      // one long square on a cliff is a cliff all over
        float px = d * 2.0 * uTan.y / uRes.y, foot = px / max(0.12, abs(dot(N, vP)) / d);      // how much ground one point of the picture covers, across and along
        float n0 = texture(tNoise, q / 512.0).r, n1 = texture(tNoise, q * 3.0 / 512.0).r, near = 1.0 - smoothstep(18.0, 70.0, d), mid = 1.0 - smoothstep(160.0, 900.0, d), by = bayer4(gl_FragCoord.xy);
        // grain in texels fixed to the ground, twice as large each time the distance doubles. Drawn, it is a wash without squares
        float lv = max(0.0, floor(log2(max(d, 3.0) / 3.0) + (by - 0.5) * 0.5)), tx = 0.045 * exp2(lv); vec3 s = mix((floor(q / tx) + 0.5) * tx, q, uFine);
        float n2 = texture(tNoise, s * 13.0 / 512.0).g, n3 = texture(tNoise, s * 61.0 / 512.0).g, n4 = fract(sin(dot(floor(q / tx), vec3(12.9898, 78.233, 37.719))) * 43758.5453), n5 = texture(tNoise, s * 9.0 / 512.0).r;
        float soft = mix(0.10, clamp(0.008 + foot * 0.05, 0.008, 0.10), uFine), clump = smoothstep(0.52 - soft, 0.52 + soft, n5 * 0.6 + n2 * 0.4), cw = mix(0.12, clamp(0.03 + foot * 1.6, 0.03, 0.12), uFine), c3 = smoothstep(0.5 - cw, 0.5 + cw, n3), gloss = vG.x, ao = 1.0;
        vec3 alb = vC * (1.0 + (n1 - 0.5) * 0.45 * mid + (clump - 0.5) * (uStrata < 0.5 ? 0.09 : 0.22) * mid + (c3 - 0.5) * 0.2 * (0.35 + 0.65 * near) * (1.0 - 0.4 * uFine) + (n4 - 0.5) * 0.2 * mid * (1.0 - 0.85 * uFine));
        alb = mix(alb, alb * vec3(1.07, 1.0, 0.92), (n1 - 0.5) * 1.4);
        // the other ground (universe/world.js SKIN): where it lies comes with the mesh, its border and what it is made of are drawn here
        float pale = 0.0;
        if (uSkin > 7.5) {                                       // what young craters threw out (terrain.js _rays): thin broken rays, none finer than the picture
          for (int i = 0; i < 5; i++) {
            vec3 c = uYoung[i].xyz, o = up - c; float e = length(o) * uThrow[i].z, far = uThrow[i].x; if (e > far) continue; float l = max(length(c.xz), 1e-4), A = atan(o.y / l, (up.x * c.z - up.z * c.x) / l) / 6.28318 + 0.5, aa = foot / uYoung[i].w, sd = uThrow[i].y, v = smoothstep(0.72, 1.0, e) * exp(-2.6 * max(0.0, e - 1.0)) * (0.35 + 0.9 * n1) + 0.30 * smoothstep(0.9, 1.3, e) * exp(-0.55 * max(0.0, e - 1.0)) * smoothstep(0.55, 0.62 + aa * 0.6, n0 * 0.6 + n1 * 0.4);
            for (int j = 0; j < 2; j++) {
              float n = j == 0 ? 19.0 : 53.0, k = min(n - 1.0, floor(A * n)), h = fract(k * k * 0.1731 + k * 0.7549 + sd), g = fract(k * k * 0.3183 + k * 0.5698 + sd * 1.7), len = 1.5 + (far - 1.5) * (j == 0 ? 0.2 + 0.8 * h * h : 0.15 + 0.3 * h), f = max(0.0, 1.0 - e / len); if (f <= 0.0) continue;
              vec2 t = texture(tNoise, vec3(e * 0.17, k * 0.171, sd)).rg; float w = (j == 0 ? 0.035 : 0.02) * (0.6 + g) * (0.7 + 0.22 * e) * clamp(0.3 + 2.4 * (t.g - 0.2), 0.3, 1.7), y = (fract(A * n) - 0.3 - 0.4 * g) / n * 6.28318 * e + (n0 - 0.5) * 0.12 + (n1 - 0.5) * 0.05, br = t.r * 0.5 + n0 * 0.3 + n1 * 0.2;
              v += smoothstep(0.8, 1.1, e) * f * f * (1.0 - smoothstep(w * 0.3, w + aa, abs(y))) * min(1.0, 1.6 * w / (w + aa)) * smoothstep(0.44, 0.56, br + 0.14 * f); }
            pale = max(pale, v); }
          pale = min(pale, 1.0); alb = mix(alb, uOther * (1.0 + (n1 - 0.5) * 0.2), pale * uShows);
        } else if (uSkin > 0.5) {
          vec3 bare = alb; float fd = clamp(foot * 0.12, 0.0, 0.2), at = vG.y + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.22 * mid, on = smoothstep(0.5 - 0.012 - fd, 0.5 + 0.012 + fd, at), rim = on * (1.0 - smoothstep(0.5, 0.56 + fd, at)); vec3 o = uOther * (1.0 + (n1 - 0.5) * 0.3 + (clump - 0.5) * 0.10 * mid);
          if (on > 0.0) {
            if (uSkin < 1.5) {                                   // a dried pan: pale crust in plates, their edges standing up a little
              vec4 ce = texture(tCells, q * 20.0 / 512.0 + (n2 - 0.5) * 0.02), c2 = texture(tCells, q * 64.0 / 512.0); float w = 0.035 + foot * 0.35, see = 1.0 - smoothstep(0.25, 1.1, foot), s2 = 1.0 - smoothstep(0.08, 0.35, foot);
              o *= 1.0 + (ce.g - 0.5) * 0.14 * see; o *= 1.0 + 0.10 * see * (1.0 - smoothstep(w, 0.26, ce.r)); o = mix(o, vC * 0.62, (1.0 - smoothstep(w * 0.6, w, ce.r)) * 0.75 * see); o *= 1.0 - 0.22 * (1.0 - smoothstep(0.03, 0.05 + foot, c2.r)) * s2; alb = mix(alb, o, on); gloss = max(gloss, 0.10 * on);
            } else if (uSkin < 2.5) {                            // sand in ripples, small ones on large ones
              float ph = dot(q, uRip) / 512.0, ss = sin(6.28318 * ph + n5 * 26.0 + n2 * 2.5), wide = 6.28318 * ph / 1.0; float s2 = 1.0 - smoothstep(0.12, 0.6, foot);
              alb = mix(alb, o, on * clamp(0.62 + (n0 - 0.5) * 1.1 + hill * 0.5, 0.25, 0.92)); alb *= 1.0 + on * 0.30 * clamp(hill * 1.6, -0.7, 1.0); alb *= 1.0 + on * s2 * (0.13 * smoothstep(0.1, 0.5, ss) - 0.20 * smoothstep(-0.55, -0.85, ss));
            } else if (uSkin < 3.5) {                            // painted hills: the beds show on every slope
              float h = alt + (n0 - 0.5) * 40.0 + (n1 - 0.5) * 8.0 + (n2 - 0.5) * 0.6, b = h * 0.15 + 0.9 * sin(h * 0.094) + 0.5 * sin(h * 0.037 + 1.0), k = floor(b), e = fract(b), t = fract(k * 0.618034 + 0.4), w = clamp(px * 0.3, 0.04, 0.5); e = min(e, 1.0 - e);
              vec3 c = t < 0.34 ? o : t < 0.6 ? mix(o, vC, 0.55) : t < 0.8 ? vC * 1.12 : mix(vC, uRock, 0.45); c *= 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.07, e)) * (1.0 - smoothstep(0.1, 0.9, px)); alb = mix(alb, mix(mix(o, vC, 0.45), c, (1.0 - smoothstep(6.0, 40.0, px)) * smoothstep(0.004, 0.045, slope + (n1 - 0.5) * 0.02) * mix(1.0, 0.25 + 0.5 * smoothstep(0.38, 0.6, n0 * 0.5 + n1 * 0.5), smoothstep(0.06, 0.35, px))), on);      // on level ground they would run about like the lines of a map; far off they come and go along a slope, for the same reason
            } else if (uSkin < 4.5) {                            // slabs: old paving of the rock itself, large and small, that comes up through the soil in places and goes under again
              float size = smoothstep(0.47, 0.50, n1), see = 1.0 - smoothstep(0.35, 1.6, foot), w = 0.03 + foot * mix(0.45, 0.2, size), k = mix(58.0, 23.0, size) / 512.0;
              float lie = 0.62 - 0.56 * smoothstep(0.43, 0.505, n0 * 0.3 + n1 * 0.4 + n2 * 0.3 + 0.03 * size), warp = (n2 - 0.5) * 0.006; vec3 to = (uSunDir - N * dot(uSunDir, N)) * 0.09;
              #define SLAB(p) mix(texture(tCells, (p) * 58.0 / 512.0 + warp), texture(tCells, (p) * 23.0 / 512.0 + warp), step(0.5, size))
              vec4 ce = SLAB(q); float in_ = smoothstep(lie, lie + w, ce.r), sh = smoothstep(lie, lie + w, SLAB(q + to).r) * (1.0 - in_), top = ce.r - lie;
              vec3 tilt = 0.5 * sin(ce.g * vec3(9.0, 13.0, 17.0)); tilt -= N * dot(tilt, N); N = normalize(N + tilt * in_ * on * see * 0.22);
              vec3 st = mix(o, uRock, 0.25) * (0.90 + 0.20 * ce.g) * (1.0 + 0.16 * (1.0 - smoothstep(0.05, 0.09 + foot * 0.4, top)) * see), so = alb * (1.0 - 0.38 * sh * see);
              alb = mix(alb, mix(mix(alb, o, 0.30), mix(so, st, in_ * 0.85), see), on); gloss = max(gloss, 0.05 * on * in_);
            } else if (uSkin < 5.5) {                            // crusts that grew outward, ring after ring
              vec4 ce = texture(tCells, q * 14.0 / 512.0 + (n2 - 0.5) * 0.05), c2 = texture(tCells, q * 37.0 / 512.0 + (n2 - 0.5) * 0.06 + 0.2); float see = 1.0 - smoothstep(0.8, 4.0, foot), w = 0.02 + foot * 0.12, f = (ce.r - ce.a) * (0.9 + n5 * 0.4), f2 = c2.b * (0.9 + n5 * 0.4);
              float in_ = smoothstep(0.20, 0.20 + w, f), i2 = smoothstep(0.22, 0.22 + w * 2.0, f2) * (1.0 - smoothstep(0.3, 1.2, foot)), g = mix(f2 * 7.0, f * 9.0, in_), e = min(fract(g), 1.0 - fract(g)), k = max(in_, i2);
              vec3 c = o * (0.90 + 0.2 * fract(floor(g) * 0.618)) * (1.0 + 0.16 * (1.0 - smoothstep(0.05, 0.12 + foot * 1.5, e))); alb = mix(alb, mix(mix(alb, o, 0.4), mix(alb, c, 0.12 + 0.68 * k), see), on);
            } else if (uSkin < 6.5) {                            // a net of thin seams
              float r1 = abs(n5 - 0.5 + (n2 - 0.5) * 0.10), r2 = abs(texture(tNoise, q * 4.0 / 512.0 + 0.43).g - 0.5 + (n2 - 0.5) * 0.05), see = 1.0 - smoothstep(1.0, 7.0, foot), l1 = 1.0 - smoothstep(0.007 + foot * 0.008, 0.012 + foot * 0.03, r1), l2 = 1.0 - smoothstep(0.012 + foot * 0.004, 0.020 + foot * 0.012, r2), k = max(l1 * 0.8, l2); alb = mix(alb, o, on * mix(0.3, k, see)); gloss = max(gloss, 0.3 * on * k * see);
            } else alb = mix(alb, o, on * 0.9);
            alb = mix(alb, mix(bare, o, on * uShows), smoothstep(12.0, 70.0, px));      // from so high it is a colour, the same as on the globe (space/bodymap.js)
            if (uSkin < 1.5 || uSkin > 6.5) alb *= 1.0 - 0.14 * rim * mid;
          }
        }
        alb *= 1.0 + clamp(hill * 3.0, -0.45, 0.35) * smoothstep(8.0, 60.0, px);      // from high up, hollows are dark and ridges pale: the land is drawn by its own shape
        // bare rock in the steep places: beds of it, some paler, a dark joint between two where one can see it
        float rough = (n1 - 0.5) * 0.10 + (n2 - 0.5) * 0.07 * mid, rock = smoothstep(0.185, 0.225 + 0.05 * (1.0 - mid), slope + rough);
        if (rock > 0.0) {
          vec3 c; float built = uBuilt.x;      // how the rock of a world is built (universe/idea.js rockOf): 0 beds, 1 folds, 2 courses (beds, every other one of columns), 3 columns, 4 blocks, 5 veins, 6 smooth
          if (built < 2.5) {
          float h = (alt + (n0 - 0.5) * (built > 0.5 && built < 1.5 ? 130.0 : 16.0) + (n1 - 0.5) * (built > 0.5 && built < 1.5 ? 22.0 : 5.0) + (n2 - 0.5) * 0.5) * uBuilt.y, b = h * 0.33 + 0.9 * sin(h * 0.21) + 0.5 * sin(h * 0.083 + 1.0), k = floor(b), e = fract(b), w = clamp(px * 0.5 * uBuilt.y, 0.05, 0.5), t = fract(k * 0.618034 + 0.13); c = uRock * (0.98 + (0.36 * mix(t, 0.5, w) - 0.18) * uBuilt.z); c = mix(c, uRock2, step(0.72, t) * uBuilt.w * (1.0 - w) * mix(1.0, 0.8 * smoothstep(0.38, 0.6, n0 * 0.5 + n1 * 0.5), smoothstep(0.06, 0.35, px)));
          c *= 1.0 - 0.34 * (1.0 - smoothstep(0.0, 0.09, min(e, 1.0 - e))) * (1.0 - smoothstep(0.05, 0.6, px * uBuilt.y));
          if (built > 1.5 && fract(k * 0.5) > 0.25) { vec4 ce = texture(tCells, up * uR * 90.0 * uBuilt.y / 512.0 + (n2 - 0.5) * 0.002); c *= 1.0 + ((ce.g - 0.5) * 0.3 - 0.45 * (1.0 - smoothstep(0.05, 0.14 + foot, ce.r))) * (1.0 - smoothstep(0.3, 1.6, px * uBuilt.y)); }
          c *= 1.0 + (n1 - 0.5) * 0.3 + (n3 - 0.5) * 0.14 * near;
          } else if (built < 4.5) {      // joints that stand upright (asked at the foot of each point, so they run straight up a wall), or on all sides
            float k = (built < 3.5 ? 62.0 : 34.0) * uBuilt.y, see = 1.0 - smoothstep(0.5, 2.6, foot * uBuilt.y); vec4 ce = texture(tCells, (built < 3.5 ? up * uR : q) * floor(k) / 512.0 + (n2 - 0.5) * 0.004); float w = 0.05 + foot * 0.12 * uBuilt.y, t = ce.g;
            c = uRock * (1.0 + (t - 0.5) * 0.5 * uBuilt.z * see + (n0 - 0.5) * 0.3); c = mix(c, uRock2, smoothstep(0.62, 0.7, t) * uBuilt.w * (built < 3.5 ? 0.8 : 0.35) * see); c *= 1.0 - 0.5 * (1.0 - smoothstep(w * 0.5, w, ce.r)) * see; c *= 1.0 + 0.14 * smoothstep(0.1, 0.4, ce.r) * see; if (built < 3.5) c *= 1.0 - 0.2 * (1.0 - smoothstep(0.0, 0.05, abs(fract((alt + ce.g * 40.0) * 0.12 * uBuilt.y) - 0.5))) * see;
          } else {
            c = uRock * (1.0 + (n0 - 0.5) * 0.55 * uBuilt.z + (n1 - 0.5) * 0.25);
            if (built < 5.5) { float r1 = abs(n0 - 0.5 + (n1 - 0.5) * 0.3 + (n2 - 0.5) * 0.03), r2 = abs(n1 - 0.5 + (n5 - 0.5) * 0.25), a = clamp(px * 0.006, 0.0, 0.05); c = mix(c, uRock2, max(1.0 - smoothstep(0.010 + a * 0.5, 0.016 + a * 2.0, r1), (1.0 - smoothstep(0.006 + a * 0.5, 0.012 + a * 2.0, r2)) * 0.7) * clamp(uBuilt.w * 1.6, 0.0, 1.0) * (1.0 - smoothstep(4.0, 24.0, px))); }
          }
          alb = mix(alb, mix(uRock * (1.0 + (n1 - 0.5) * 0.3), c, built > 2.5 ? 1.0 : uStrata), rock); gloss = mix(gloss, 0.05, rock);
        }
        float over = alt - uSnowAt + (n0 - 0.5) * 210.0 + (n1 - 0.5) * 50.0 + (n2 - 0.5) * 8.0, cw3 = 0.02 + clamp(px * 0.002, 0.0, 0.25), sn = max(smoothstep(-4.0, 4.0 + 30.0 * (1.0 - mid), over), vM.z > 0.01 ? smoothstep(0.5 - cw3, 0.5 + cw3, vM.z + (n0 - 0.5) * 0.3 + (n1 - 0.5) * 0.12 + (n2 - 0.5) * 0.02) : 0.0) * smoothstep(0.34, 0.29, slope + rough * 0.7) * smoothstep(-0.25, 0.1, alt - uSeaH); alb = mix(alb, uSnow * (0.88 + 0.14 * (n1 - 0.5) + 0.06 * c3) * (1.0 - 0.3 * smoothstep(12.0, 70.0, px)), sn); gloss += sn * 0.12;
        // what the eye holds on to close by: strokes of a brush on what is soft, cracks and thin beds in what is hard. Each as sharp as the picture, and gone before it is finer than that
        float hand = 1.0 - smoothstep(0.07, 0.30, foot);
        if (hand > 0.0) {
          vec3 bq = uBrush * q / 512.0; float s1 = texture(tNoise, bq).g, s2 = texture(tNoise, bq * 4.0 + 0.37).g - 0.5, w = 0.012 + foot * 0.9, much = (s1 - 0.5) * 0.7, soft_ = 1.0 - 0.35 * rock;
          alb *= 1.0 + hand * soft_ * (0.10 * smoothstep(-w, w, s2 - 0.13 + much) - 0.13 * smoothstep(-w, w, -s2 - 0.12 + much));
          float grit = 1.0 - smoothstep(0.005, 0.013, foot); if (grit > 0.0) { vec3 gq = q * 904.0 / 512.0 + 0.6; float ga = texture(tCells, gq).b, gb = texture(tCells, gq + (uSunDir - N * dot(uSunDir, N)) * 0.016).b, w3 = 0.04 + foot * 10.0, lo = 0.72 - 0.45 * smoothstep(0.35, 0.65, n5 * 0.5 + s1 * 0.5), in_ = smoothstep(lo, lo + w3, ga); alb *= 1.0 + grit * (0.10 * in_ + 0.9 * clamp(ga - gb, -0.2, 0.2) * in_ - 0.34 * smoothstep(lo, lo + w3, gb) * (1.0 - in_)); }
          float hard = max(rock, 0.45 * smoothstep(0.44, 0.40, n1)) * (1.0 - sn), room = smoothstep(0.43, 0.47, n5 * 0.5 + n2 * 0.5);
          if (hard > 0.0) { vec4 ce = texture(tCells, q * 73.0 / 512.0 + (n3 - 0.5) * 0.004); float cw2 = 0.045 + foot * 0.6; alb *= 1.0 + hard * hand * ((ce.g - 0.5) * 0.10 - 0.34 * room * (1.0 - smoothstep(cw2 * 0.5, cw2, ce.r)) * (1.0 - smoothstep(0.05, 0.2, foot)));
            if (rock > 0.0) { float h = (alt + (n0 - 0.5) * 16.0 + (n1 - 0.5) * 5.0 + (n2 - 0.5) * 0.7) * 2.6, e = fract(h + 0.35 * sin(h * 0.7)), wl = clamp(px * 4.0, 0.05, 0.5); alb *= 1.0 - rock * (1.0 - sn) * hand * uStrata * 0.20 * (1.0 - smoothstep(wl * 0.7, wl * 0.7 + px * 4.0, min(e, 1.0 - e))) * smoothstep(0.42, 0.50, s1 * 0.5 + n5 * 0.5) * (1.0 - smoothstep(0.03, 0.10, px)); } }
        }
        if (near > 0.0) {                                       // small relief, and loose stones in drifts: flat, broken, each with its own light
          if (uFine < 0.5) { float e = 0.35; vec3 g = vec3(texture(tNoise, (s + vec3(e, 0., 0.)) * 61.0 / 512.0).g, texture(tNoise, (s + vec3(0., e, 0.)) * 61.0 / 512.0).g, texture(tNoise, (s + vec3(0., 0., e)) * 61.0 / 512.0).g) - n3; g -= N * dot(g, N); N = normalize(N - g * (0.8 + rock * 1.5) * near); }      /* drawn: a clean wash instead */
          ao -= (0.5 - n3) * 0.35 * near;
          float drift = max(smoothstep(0.50, 0.62, n5 * 0.6 + n2 * 0.4 + rock * 0.10), 0.12) * (1.0 - sn) * (1.0 - smoothstep(0.26, 0.42, slope)) * (1.0 - smoothstep(0.016, 0.045, foot)) * (1.0 - 0.7 * pale);
          if (drift > 0.0) { vec3 to = (uSunDir - N * dot(uSunDir, N)) * 0.035; float free = 1.0; for (int i = 0; i < 2; i++) {
            if (i == 1 && foot > 0.02) break;      /* the small ones go first: what is finer than the picture flickers as one walks */ float k = (i == 0 ? 112.0 : 304.0) / 512.0, keep = i == 0 ? 1.0 : 1.0 - smoothstep(0.007, 0.02, foot), low = mix(0.62, i == 0 ? 0.20 : 0.14, drift); vec4 ce = texture(tCells, q * k + 0.31 * float(i)); 
            float in_ = keep * smoothstep(low, low + 0.05 + foot * (i == 0 ? 3.5 : 8.0), ce.b), t = ce.g * 3.0, sb = texture(tCells, (q + to * (i == 0 ? 1.0 : 0.4)) * k + 0.31 * float(i)).b, lit = ce.b - sb; alb = mix(alb * (1.0 - 0.42 * free * keep * smoothstep(low, low + 0.05 + foot * (i == 0 ? 3.5 : 8.0), sb)), mix(uRock, uHigh, 0.12 + 0.5 * t) * (0.88 + 0.32 * t) * clamp(1.0 + lit * 2.6, 0.6, 1.5), in_ * free); free = 1.0 - in_;
          } }
        }
        float wetLine = alt - uSeaH; if (wetLine > 0.0) { float w = max(uWetness * smoothstep(0.35, 0.65, n2 + 0.12 - slope), 1.0 - smoothstep(-0.03 - px, 0.03 + px, wetLine - 0.40 - (n2 - 0.5) * 0.5 - (n1 - 0.5) * 0.5)); alb *= 1.0 - 0.42 * w; gloss = max(gloss, w * (0.24 + 0.5 * smoothstep(0.55, 0.75, n1) * uWetness)); alb *= 1.0 - 0.30 * smoothstep(0.05 + px, 0.02, abs(wetLine - 1.0 - (n2 - 0.5) * 0.8 - (n1 - 0.5) * 0.7)) * smoothstep(0.44, 0.54, n3) * near; }      // the last tide left a line
        alb = mix(alb, vec3(0.72, 0.78, 0.82), uSnowFall * smoothstep(0.5, 0.1, slope) * smoothstep(0.25, 0.6, n2 + uSnowFall * 0.4));
        float sun = 0.0; if (dot(N, uSunDir) > -0.1 && uSunCol.g > 0.002) { sun = shadowNear(vP, N); if (sun > 0.0) sun *= shadowFar6(vP + N * 0.4, 7.0); if (sun > 0.0) sun *= shadowCloud(vP); }
        if (wetLine < -0.05 && wetLine > -11.0 && d < 110.0 && sun > 0.0) { vec3 cq = q * 53.0 / 512.0 + (n5 - 0.5) * 0.07 + (n2 - 0.5) * 0.02; float T = uTime * 0.013, c1 = texture(tCells, cq + vec3(T, 0.3, -T * 0.7)).r, c2 = texture(tCells, cq * 2.0 + vec3(-T * 1.3, T, 0.1)).r; sun *= 1.0 + (1.5 * (1.0 - smoothstep(0.0, 0.30, c1)) * (1.0 - smoothstep(0.05, 0.55, c2)) * smoothstep(0.36, 0.60, n1) - 0.10) * smoothstep(-0.05, -0.6, wetLine) * exp(wetLine * 0.16) * (1.0 - smoothstep(0.12, 0.5, foot)); }      // light through moving water
        vec3 c = shade(max(alb, vec3(0.0)), N, vP, clamp(gloss, 0.0, 1.0), clamp(ao, 0.3, 1.0), sun, 0.06);
        float v = uSkin > 0.5 ? 0.0 : vG.y; if (v > 0.01) { float beat = 0.72 + 0.28 * sin(uTime * 0.35 + n1 * 9.0); float j = v + (n2 - 0.5) * 0.22 + (n3 - 0.5) * 0.16 * near; c += uAccent * ((smoothstep(0.86, 1.02, j) * 1.9 + v * v * v * 0.16) * beat * uPulse); }
        // distances are kept in half precision, from orbit in steps of 20 m and more: near the level of the sea that drew rings along every coast. So the bed is put a step further off, the land a step nearer
        gl_FragColor = vec4(c, d * 0.01 * (1.0 + (alt < uSeaH ? 0.0016 : -0.0016) * smoothstep(uSteps.x, uSteps.y, px)));
      }`,
  });
  if (skin) { M.defines = { [skin.define]: '' }; M.fragmentShader = dressed(M.fragmentShader, skin); }      // the ground of its type (skins.js). For all others the text is what it always was
  return M;
}
// before each picture: which of the two looks it is for
export const groundLook = (m) => { m.uniforms.uFine.value = DRAWN.on ? 1 : 0; };
