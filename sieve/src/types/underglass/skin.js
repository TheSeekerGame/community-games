// What the ground of Underglass is made of. mark (own.js): 1 clear ice, about 0.5 old blue ice, 0.1 to 0.3 snow and broken blocks, 0 the bare rock of old land.
// Clear ice is looked into, not at: the eye's ray is bent as it enters and follows the cracks down. The picture of them (cracks.js) knows the true distance to the nearest
// crack, so a step of that length along the ray never passes one: three steps find the white wall of a crack, however deep, and it hangs under its line as it should.
// Bubbles lie in two planes. The one dark shape is asked for only within 60 m, and only where there is one at all (eyes.js). Beyond 60 m the ice is a colour.
import * as THREE from '../../three.js';
import { U } from '../../gfx/materials.js';
import { Terrain } from '../../planet/terrain.js';
import { crackMap, FAR, FINE } from './cracks.js';
import { eyeNear } from './eyes.js';

let TEX = null;
function picture() { if (TEX) return TEX; const n = 1024, t = TEX = new THREE.DataTexture(crackMap(n), n, n, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }

// where the nearest of the large ones lies, from the camera: worked out when the graphics card is told, only when the eye has moved, and looked for again every 30 m
function under(world) {
  const at = new THREE.Vector4(), way = new THREE.Vector4(); let T = null, e = null, lx = 0, ly = 0, lz = 0, le = -1, x = 1e9, y = 0, z = 0;
  const now = () => {
    const p = U.uPlanet.value, on = world.land.own.eyes; if (p.x === lx && p.y === ly && p.z === lz && on === le) return; lx = p.x; ly = p.y; lz = p.z; le = on; const l = p.length(), R = world.radius; if (!on || l > R + 900 || l < R - 400) { at.w = 0; return; }
    if (Math.hypot(p.x - x, p.y - y, p.z - z) > 30) { x = p.x; y = p.y; z = p.z; T = T || new Terrain(world); e = eyeNear(T, [-x / l, -y / l, -z / l], 260); if (e) { const a = e[4] * 6.283, A = Math.abs(e[1]) < 0.9 ? 1 : 0; let u = A ? e[2] : 0, v = A ? 0 : -e[2], w = A ? -e[0] : e[1]; const m = Math.hypot(u, v, w); u /= m; v /= m; w /= m; const c = Math.cos(a), s = Math.sin(a); way.set(u * c + (e[1] * w - e[2] * v) * s, v * c + (e[2] * u - e[0] * w) * s, w * c + (e[0] * v - e[1] * u) * s, e[4]); } }
    if (!e) { at.w = 0; return; } const h = R + (world.land.sea || 0) + 1.6; at.set(p.x + e[0] * h, p.y + e[1] * h, p.z + e[2] * h, e[3]);
  };
  return [{ get value() { now(); return at; } }, { get value() { now(); return way; } }];
}

export const skin = {
  define: 'UNDERGLASS',
  uniforms(world) { const [uBeast, uBeastWay] = under(world), p = world.pal; return { tIce: { value: picture() }, uBeast, uBeastWay, uDeepIce: { value: new THREE.Vector3(...p.g2) }, uIris: { value: new THREE.Vector3(1.0, 0.62, 0.2) } }; },
  pars: `
float iceClear = 0.0; vec3 iceN; uniform sampler2D tIce; uniform vec4 uBeast, uBeastWay; uniform vec3 uDeepIce, uIris;
const mat2 ICE_A = mat2(11.0, -5.0, 5.0, 11.0) / 512.0, ICE_B = mat2(34.0, 27.0, -27.0, 34.0) / 512.0, ICE_C = mat2(1.0, -1.0, 1.0, 1.0) / 512.0;      // whole numbers, for places repeat after 512 m
vec2 lay(vec3 p, vec3 a){ return a.y >= a.x && a.y >= a.z ? p.xz : a.x >= a.z ? p.yz : p.xy; }      // the ground from the side one sees it best from
float crackOf(float v, float far){ return v * v * far; }
// the large one: how dark at the place b (x along it, y across, in halves of its length)
float beast(vec2 b){
  b.y += 0.085 * sin(b.x * 3.1 + 0.6); float x = b.x, w = 0.205 * sqrt(max(0.0, 1.0 - x * x)) * smoothstep(-1.15, 0.35, x) + 0.012, d = (abs(b.y) - w) * step(abs(x), 1.0) + step(1.0, abs(x));
  vec2 t = vec2(b.x + 0.93, abs(b.y)); d = min(d, max(abs(t.x + t.y * 0.55 - 0.02) - 0.055 * (1.0 - t.y * 2.6), t.y - 0.30));      // the tail
  vec2 q = vec2(b.x - 0.28 + abs(b.y) * 0.75, abs(b.y) - 0.24); return min(d, max(abs(q.x) - 0.075 * (1.0 - 2.8 * max(0.0, q.y)), abs(q.y) - 0.20)); }      // and its two arms
`,
  frag: `
float icy = smoothstep(0.02, 0.07, mark), rag = (n1 - 0.5) * 0.20 + (n5 - 0.5) * 0.12 * mid, fw = 0.015 + clamp(px * 0.04, 0.0, 0.27);
float glass = smoothstep(0.72 - fw, 0.72 + fw, mark + rag) * max(smoothstep(0.10, 0.05, slope), smoothstep(4.0, 16.0, px)), blue = smoothstep(0.37 - fw, 0.40 + fw, mark + rag);
vec3 V = -vP / d, sunUp = uSunCol * max(0.0, dot(up, uSunDir)), inIce = uSkyCol * 0.75 + uHorCol * 0.45 + sunUp * 0.42;
vec3 ga = abs(up) + (n1 - 0.5) * 0.0006; vec2 g2 = lay(q, ga); float across = sqrt(px * foot);
if (icy > 0.0) {
  // snow in long drifts, packed hard by the wind
  float drift = sin(n1 * 21.0 + n5 * 6.0); vec3 white = uSnow * (0.93 + 0.10 * (n1 - 0.5) + 0.05 * drift * mid);
  // broken and old blue ice: each block a little other, bluer in its hollows, and light comes through it from behind
  float seam = 1.0, cell = 0.5; if (across < 1.2 && glass < 1.0) { vec4 ce = texture(tCells, q * 27.0 / 512.0 + (n2 - 0.5) * 0.01); cell = ce.g; seam = mix(1.0, smoothstep(0.02, 0.07 + foot * 0.1, ce.r), 1.0 - smoothstep(0.3, 1.2, across)); }
  float steep = smoothstep(0.02, 0.16, slope) * (1.0 - smoothstep(4.0, 16.0, px)); vec3 old = mix(vec3(0.20, 0.47, 0.56), vec3(0.36, 0.63, 0.69), clamp(cell * 0.7 + n5 * 0.3, 0.0, 1.0)); old *= 0.72 + 0.28 * seam; old = mix(old, white, 0.35 * smoothstep(0.45, 0.62, n5));
  vec3 fn2 = dot(fn, up) < 0.0 ? -fn : fn; float crisp = steep * (1.0 - smoothstep(60.0, 260.0, d)); N = normalize(mix(N, fn2, 0.65 * crisp * icy));
  vec3 a2 = mix(white, old, max(blue, steep * 0.85)); a2 = mix(a2, vC * 0.6 + a2 * 0.4, 0.25);
  float back = pow(max(0.0, dot(-V, uSunDir)), 3.0), thin = 0.35 + 0.65 * smoothstep(-0.05, 0.22, hill); lum += uSunCol * vec3(0.05, 0.26, 0.29) * (back * 0.55 + 0.10 * max(0.0, 0.25 - dot(N, uSunDir))) * thin * steep * icy * (1.0 - glass) * smoothstep(-0.05, 0.1, uSunDir.x * up.x + uSunDir.y * up.y + uSunDir.z * up.z);
  if (glass > 0.0) {
    float cosI = max(0.02, dot(up, V)), sinR = sqrt(max(0.0, 1.0 - cosI * cosI)) / 1.31, cosR = sqrt(1.0 - sinR * sinR), run = sinR / cosR;      // run: meters along for one meter down
    vec3 along = vP - up * dot(vP, up); along /= max(length(along), 1e-4); vec2 dir = lay(along, ga); float sh = max(length(dir), 1e-3), lod = max(0.0, log2(max(across, 1e-4) * 24.2)), close = 1.0 - smoothstep(26.0, 60.0, d);
    float milk = smoothstep(0.42, 0.72, n0 * 0.5 + n1 * 0.5); vec3 body = uDeepIce * (0.10 + 0.30 * milk) + vec3(0.003, 0.016, 0.022);
    // far off: a colour, and the oldest cracks as pale lines
    if (close < 1.0) { float w3 = 0.32 + across * 0.8, far3 = crackOf(textureLod(tIce, ICE_C * g2, max(0.0, log2(max(across, 1e-4) * 2.83))).r, ${FAR.toFixed(1)}) * 8.5, line3 = (1.0 - smoothstep(w3 * 0.45, w3 * 1.5, far3)) * min(1.0, 0.32 / w3 * 1.6); body += vec3(0.20, 0.31, 0.33) * line3 * (0.25 + 0.75 * n5) * 0.75 * (1.0 - close); }
    vec3 seen = body + uDeepIce * 0.22 * (1.0 - close);
    if (close > 0.0) {
      vec3 dim = vec3(0.34, 0.15, 0.12); vec2 uv = ICE_A * g2, du = ICE_A * dir / sh; vec4 t0 = textureLod(tIce, uv, lod); float D0 = crackOf(t0.r, ${FAR.toFixed(1)}), a = 0.0, D = D0; vec4 t = t0;
      vec3 deep = body;
      // the dark one first: it lies under everything
      if (uBeast.w > 0.0 && d < 60.0) {
        vec3 r = vP - uBeast.xyz, side = cross(up, uBeastWay.xyz); vec3 lo = r + along * run * 10.5; vec2 b = vec2(dot(lo, uBeastWay.xyz), dot(lo, side)) / (uBeast.w * 0.5);
        if (dot(b, b) < 2.6) { float k = beast(b + (n5 - 0.5) * 0.02), dark = 1.0 - smoothstep(-0.035, 0.03, k), ribs = smoothstep(0.25, 0.0, abs(fract(b.y * 22.0 + 0.1 * sin(b.x * 9.0)) - 0.5)) * smoothstep(0.0, 0.4, b.x) * step(b.y, 0.0); deep *= 1.0 - 0.88 * dark; deep += uDeepIce * 0.10 * dark * (ribs * 0.6 + smoothstep(0.02, -0.12, k) * 0.12);
          vec3 hi = r + along * run * 7.5; vec2 e = vec2(dot(hi, uBeastWay.xyz), dot(hi, side)) - vec2(0.62, 0.045) * uBeast.w * 0.5; float el = length(e * vec2(1.0, 1.28)), R = uBeast.w * 0.036, ew = 0.03 + across * 1.5;
          if (el < R * 2.2) { float ball = 1.0 - smoothstep(R - ew, R + ew, el), ring = smoothstep(R * 0.98, R * 0.72, el), slit = smoothstep(R * 0.10 * (1.0 - e.x * e.x / (R * R)) + 0.02 + ew, R * 0.07 * (1.0 - e.x * e.x / (R * R)), abs(e.y)) * step(abs(e.x), R * 0.8), ray = 0.62 + 0.5 * texture(tNoise, vec3(e.x, e.y, 0.3) / max(el, 0.01) * 0.45 + el * 0.02).g;
            deep = mix(deep, uDeepIce * 0.30, (1.0 - smoothstep(R * 1.0, R * 1.75, el)) * (1.0 - ball) * 0.6); deep = mix(deep, mix(vec3(0.30, 0.42, 0.42), uIris * 0.62 * ray * (0.55 + 0.6 * el / R), ring) * (1.0 - 0.93 * slit), ball); lum += uIris * 0.012 * ball * ring * (1.0 - slit) * glass; } }
      }
      seen = deep;
      // down along the ray: a step as long as the way to the nearest crack never passes one
      for (int i = 0; i < 3; i++) { a += max(D, 0.015) / sh; if (a > run * 7.0) break; t = textureLod(tIce, uv + du * a * sh, lod); D = crackOf(t.r, ${FAR.toFixed(1)}); }
      float z = a / max(run, 0.02), hit = (1.0 - smoothstep(0.02, 0.16 + 0.03 * z, D)) * step(a, run * 7.0), reach = 1.2 + 6.0 * t.a * t.a, fray = 0.62 + 0.38 * sin(t.a * 40.0 + z * 1.3 + n5 * 9.0) * sin(a * 2.3 + n1 * 30.0);
      float wall = hit * exp(-z / reach) * fray * (0.30 + 0.70 * fract(t.a * 7.3));
      seen = mix(seen, vec3(0.60, 0.84, 0.88) * exp(-dim * z * 2.0), clamp(wall, 0.0, 1.0) * 0.85);
      // bubbles, in two planes; hairlines near the top; and the line where a crack comes up
      vec2 fb = ICE_B * g2, fd = ICE_B * dir; float lodB = lod + 1.85; vec4 t1 = textureLod(tIce, fb + fd * run * 0.35, lodB); float b1 = t1.b, b2 = textureLod(tIce, fb + fd * run * 1.1, lodB).b, some = smoothstep(0.50, 0.60, n0 * 0.35 + n1 * 0.65);
      seen = mix(seen, vec3(0.42, 0.66, 0.70), smoothstep(0.05, 0.35, b2) * 0.34 * some); seen = mix(seen, vec3(0.62, 0.80, 0.83), smoothstep(0.05, 0.30, b1) * 0.55 * some);
      float w2 = 0.015 + across * 0.7, hair = t1.g * ${(FINE * 0.277).toFixed(4)}; hair = (1.0 - smoothstep(0.0, w2 * 1.6, hair)) * min(1.0, 0.018 / w2 * 1.2) * smoothstep(0.50, 0.40, n1) * smoothstep(0.05, 0.02, across) * 0.6;
      float w1 = 0.052 + 0.03 * t0.a * t0.a + across * 0.7, top = (1.0 - smoothstep(w1 * 0.35, w1, D0)) * min(1.0, 0.05 / w1 * 1.7) * (0.35 + 0.65 * smoothstep(0.35, 0.6, n5 * 0.6 + t0.a * 0.4));
      seen = mix(seen, vec3(0.72, 0.86, 0.88), clamp(max(top, hair * 0.42), 0.0, 1.0)); seen = mix(body + uDeepIce * 0.22, seen, close);
    }
    // a breath of snow lies on it, in streaks
    float dust = smoothstep(0.56, 0.72, n5 * 0.55 + n1 * 0.45) * 0.5; a2 = mix(a2, white * 0.12 * dust, glass); lum += inIce * seen * glass * (1.0 - dust * 0.6);
    N = normalize(mix(N, up, 0.9 * glass)); iceClear = glass * (1.0 - dust * 0.8); iceN = N; gloss *= 1.0 - glass; near *= 1.0 - glass;
  }
  gloss = max(gloss, 0.30 * blue * (1.0 - glass) * icy); alb = mix(alb, a2, icy); slope *= 1.0 - icy; foot = mix(foot, max(foot, 0.3), icy);      // no beds of rock, no pebbles and no grit in ice
}`,
  // what lies on the smooth top of it: the sky, more of it the flatter one looks, and the sun as a small hard light that frays where the ice is uneven
  after: `
if (iceClear > 0.0) {
  vec3 V = -vP / d, e = vec3(n1 - 0.5, n5 - 0.5, n2 - 0.5) * vec3(0.035, 0.03, 0.02), n = normalize(iceN + e - up * dot(e, up)), R = reflect(-V, n); float ru = max(0.0, dot(R, up)), fr = 0.02 + 0.98 * pow(1.0 - max(0.0, dot(n, V)), 5.0);
  vec3 sky = mix(uHorCol, uSkyCol, smoothstep(0.0, 0.55, ru)) * 0.95; c = mix(c, sky, min(0.86, fr) * iceClear);
  float s = max(0.0, dot(R, uSunDir)); c += uSunCol * sun * iceClear * (pow(s, 5000.0) * 6.0 + pow(s, 420.0) * 0.22 + pow(s, 40.0) * 0.02);
}`,
};
