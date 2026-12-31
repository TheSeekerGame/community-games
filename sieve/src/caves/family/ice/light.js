// The light under the ice. Day comes through the clear roof of the hall and down the seams of the cracks; everything else gets it from there. No lamp of the game is used for it.
//   DAY         what comes through just now, a colour: blue by day, grey in a whiteout, nearly nothing at night. dayOf() sets it once a frame (decor.js live)
//   sees(plan, F) -> (x, y, z, nx, ny, nz, D) => 0..1      how much of the roof a place of the rock sees: worked out with the skin, in the worker
//   walls(cave) -> { uniforms, pars, frag }      what the skin does with it (look.js wallMat own): the roof one looks through with cracks at three depths and somebody in it, the wall with the Eye
import * as THREE from '../../../three.js';
import { U } from '../../../gfx/materials.js';
import { clamp, lerp } from '../../../core/math.js';
import { CRACK_GLSL, crackUniforms } from './cracks.js';
import { bodyOf, WIDE } from './body.js';

export const AMB = { value: new THREE.Vector3() }, LOW = { value: new THREE.Vector3() };      // what little of it is everywhere in here: the walls ask these, not IN, which things and people get
export const DAY = { value: new THREE.Vector3() }, SUN = { value: new THREE.Vector3(0, 1, 0) }, GREY = { value: 0 }, OVER = { value: new THREE.Vector3() };      // SUN: where it stands, in the cave's own axes; GREY: 0..1, a whiteout; OVER: the same day as water mirrors it (water.js)
const lum = (v) => 0.2126 * v.x + 0.7152 * v.y + 0.0722 * v.z;
export function dayOf(F) {
  const s = U.uSkyCol.value, q = U.uSunCol.value, d = U.uSunDir.value, up = Math.max(0, d.x * F.U[0] + d.y * F.U[1] + d.z * F.U[2]), L = lum(s) + 0.22 * lum(q) * up, k = 1.15 * L * L / (L * L + 0.10) + 0.04 * L, w = clamp(U.uCloud.value.z * 1.3, 0, 1), g = lerp(1, 0.62, w) * k;
  GREY.value = w; DAY.value.set(lerp(0.40, 0.70, w) * g, lerp(0.80, 0.77, w) * g, lerp(1.0, 0.82, w) * g); OVER.value.set(lerp(0.04, 0.18, w) * g, lerp(0.19, 0.21, w) * g, lerp(0.27, 0.23, w) * g); SUN.value.set(d.x * F.X[0] + d.y * F.X[1] + d.z * F.X[2], up, d.x * F.Z[0] + d.y * F.Z[1] + d.z * F.Z[2]); return k;
}
// places under the roof from which day comes: [x, y, z, how much]
function lampsOf(plan) {
  const o = plan.own, L = []; if (!o) return L; const { lid, gaps } = o; if (lid.slot) { const X = Math.sin(lid.yaw), Z = Math.cos(lid.yaw); for (const k of [-0.75, -0.4, 0, 0.4, 0.75]) L.push([lid.x + X * lid.r * k, lid.y - 1, lid.z + Z * lid.r * k, 0.34]); } else for (let i = 0; i < 8; i++) { const a = i * 0.8976, d = i < 7 ? lid.r * 0.66 : 0; L.push([lid.x + Math.sin(a) * d, lid.y - 0.7, lid.z + Math.cos(a) * d, 0.17]); }
  for (const g of gaps) { const l = Math.hypot(g.b.x - g.a.x, g.b.z - g.a.z), n = Math.max(2, Math.round(l / 5)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; L.push([lerp(g.a.x, g.b.x, t), lerp(g.a.y, g.b.y, t) + g.h * 0.8, lerp(g.a.z, g.b.z, t), 0.3]); } } return L;
}
export function sees(plan) {
  const L = lampsOf(plan); return (x, y, z, nx, ny, nz, D) => {
    let s = 0; for (const [a, b, c, k] of L) { const dx = a - x, dy = b - y, dz = c - z, r2 = dx * dx + dy * dy + dz * dz; if (r2 > 900) continue; const r = Math.sqrt(r2) + 1e-3, nl = (dx * nx + dy * ny + dz * nz) / r; let v = k * Math.max(0, (nl + 0.35) / 1.35) * (1 - r2 / 900) ** 2 / (1 + r2 * 0.006); if (v < 0.006) continue; for (let i = 1; i < 6 && v > 0.004; i++) { const f = i / 6, d = D(x + nx * 0.5 + dx * f, y + ny * 0.5 + dy * f, z + nz * 0.5 + dz * f); if (d < -0.1) v *= 0.22; else if (d < 0.8) v *= 0.75 + 0.3 * d; } s += v; } return clamp(s, 0, 1);
  };
}

const V4 = (a = 0, b = 0, c = 0, d = 0) => ({ value: new THREE.Vector4(a, b, c, d) }), MANY = 6;
export function walls(cave) {
  const o = cave.plan.own; if (!o) return null; const { lid, gaps, eye, seed } = o, n = 160, t = new THREE.DataTexture(bodyOf(seed, n), n, n, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; const A = [], B = []; for (let i = 0; i < MANY; i++) { const g = gaps[i]; A.push(g ? new THREE.Vector4(g.a.x, g.a.y, g.a.z, g.h) : new THREE.Vector4(0, 1e6, 0, 1)); B.push(g ? new THREE.Vector4(g.b.x, g.b.y, g.b.z, g.r) : new THREE.Vector4(1, 1e6, 1, 1)); }
  return { uniforms: { ...crackUniforms(), uAmb: AMB, uAmbLow: LOW, uDay: DAY, uGrey: GREY, uSunIn: SUN, tBody: { value: t }, uLid: V4(lid.x, lid.y, lid.z, lid.r), uLay: V4(Math.sin(lid.yaw), Math.cos(lid.yaw), lid.slot || 0, lid.size * WIDE), uGapA: { value: A }, uGapB: { value: B }, uEye: V4(...(eye ? [eye.x, eye.y, eye.z, eye.r] : [0, 1e6, 0, 1])), uEyeN: { value: new THREE.Vector3(...(eye ? [eye.nx, 0, eye.nz] : [0, 0, 1])) }, uEyeK: V4(...(eye?.k || [0.5, 0.5, 0.5, 0.5])) }, pars: PARS, frag: FRAG };
}
const PARS = `uniform float uGrey; uniform vec3 uDay, uSunIn, uEyeN; uniform sampler2D tBody; uniform vec4 uLid, uLay, uEye, uEyeK, uGapA[${MANY}], uGapB[${MANY}]; ${CRACK_GLSL}
  // meters to the outline of whoever is in the ice, below 0 in it
  float body(vec2 p){ vec2 q = p - uLid.xz; q = vec2(q.x * uLay.y - q.y * uLay.x, q.x * uLay.x + q.y * uLay.y) / uLay.w; return max(abs(q.x), abs(q.y)) > 1.0 ? 9.0 : (texture(tBody, q * 0.5 + 0.5).r * 255.0 - 128.0) / ${(512 * WIDE).toFixed(1)} * uLay.w; }
  float line(float d, float w, float px){ return smoothstep(w + px, w * 0.25, d); }
  // up through the roof: p on its underside, I the way one looks. Light from ice goes in steeper than it came
  vec3 roof(vec3 p, vec3 I, float d){
    vec3 R = normalize(vec3(I.x * 0.76, max(0.05, I.y), I.z * 0.76)); R.y = sqrt(max(0.08, 1.0 - dot(R.xz, R.xz))); vec2 s = R.xz / R.y; float px = d * 0.0022, path = 5.0 / R.y;
    vec2 a = p.xz + s * 0.35, b = p.xz + s * 1.9 + 31.0, c = p.xz + s * 4.6 - 17.0; float n = texture(tNoise, vec3(p.xz + s * 5.5, uLid.x) * 2.2 / 512.0).r, m = texture(tNoise, vec3(p.xz + s * 2.5, 9.0) * 11.0 / 512.0).g;
    float open = smoothstep(0.34, 0.62, n + (m - 0.5) * 0.25), sun = pow(max(0.0, dot(normalize(vec3(uSunIn.x * 0.76, sqrt(max(0.05, 1.0 - 0.58 * (1.0 - uSunIn.y * uSunIn.y))), uSunIn.z * 0.76)), R)), 60.0) * smoothstep(0.02, 0.3, uSunIn.y);
    vec3 col = uDay * exp(-vec3(0.17, 0.045, 0.02) * path) * mix(0.42, 1.05, open) + uDay * vec3(1.6, 1.25, 1.0) * sun * open * 0.8;
    float q = body(p.xz + s * 3.2), in_ = smoothstep(0.35, -0.55, q), skin = texture(tNoise, vec3((p.xz + s * 3.2) * 0.02, 0.7)).g; col *= mix(1.0, 0.055 + 0.05 * skin, in_); col += uDay * vec3(0.5, 0.8, 0.9) * (0.30 * exp(-max(0.0, q) * 0.9) * (1.0 - in_));      // dark, and daylight round it
    float k1 = crack(a + (m - 0.5) * 0.8), k2 = crack(b * 1.25), k3 = crack(c * 1.6); col += uDay * vec3(0.85, 0.98, 1.0) * (0.8 * line(k1, 0.045, px) * mix(1.0, 0.6, in_) + 0.12 * exp(-k1 * 2.4) * smoothstep(0.35, 0.7, m) * mix(1.0, 0.25, in_) + 0.42 * line(k2, 0.06, px * 1.3) * mix(1.0, 0.25, in_) + 0.22 * line(k3, 0.10, px * 1.6) * (1.0 - in_)); return col; }`;
// P: the place in the cave's own numbers, J: the way one looks there
const FRAG = `if (day < 0.97) { vec3 P = vec3(dot(o, uCX) + uMidC.x, y, dot(o, uCZ) + uMidC.z), J = -vec3(dot(V, uCX), dot(V, up), dot(V, uCZ)), Nc = vec3(dot(N, uCX), nu, dot(N, uCZ)); float dk = 1.0 - smoothstep(0.55, 0.97, day), got = vG.y;
    vec2 e = P.xz - uLid.xz; float el = length(e), shade = 1.0 - 0.72 * smoothstep(1.2, -1.6, body(P.xz)) * smoothstep(uLid.w * 1.2, uLid.w, el) * smoothstep(uLid.y, uLid.y - 3.0, P.y); vec3 blue = mix(vec3(1.0), vec3(0.62, 0.92, 1.08), 0.7);
    c += alb * uDay * blue * (got * 1.35 * shade * dk * mix(ao, 1.0, 0.4));
    // light goes a little way into the ice and comes out blue; within it old cracks
    vec2 side = abs(Nc.x) > abs(Nc.z) ? vec2(P.z, P.y) : vec2(P.x, P.y), js = abs(Nc.x) > abs(Nc.z) ? vec2(J.z, J.y) / max(0.35, abs(J.x)) : vec2(J.x, J.y) / max(0.35, abs(J.z)); if (abs(nu) > 0.75) { side = P.xz; js = J.xz / max(0.35, abs(J.y)); }
    float fd = smoothstep(42.0, 16.0, d), w1 = fd > 0.0 ? crack(side * 1.7 + js * 0.6 + 50.0) : 9.0, thin = 1.0 - ao; c += dk * uDay * vec3(0.05, 0.22, 0.34) * (got * (0.55 + 0.6 * thin) + 0.05); vec3 lamp_ = lampLight(vP, N, 0.5); c += fd * dk * (uDay * got * vec3(0.55, 0.8, 0.9) * 0.55 + lamp_ * vec3(0.30, 0.44, 0.5) * 0.6) * (line(w1, 0.035, d * 0.003) * smoothstep(0.42, 0.6, n1 + n2 * 0.2) + 0.10 * exp(-w1 * 3.0));
    // the seam at the top of a crack
    float seam = 0.0; for (int i = 0; i < ${MANY}; i++) { vec4 a = uGapA[i], b = uGapB[i]; if (a.y > 1e5) break; vec2 g = b.xz - a.xz, f = P.xz - a.xz; float t = clamp(dot(f, g) / dot(g, g), 0.0, 1.0), l = length(f - g * t), h_ = (P.y - mix(a.y, b.y, t)) / a.w; seam = max(seam, smoothstep(b.w + 1.6, b.w * 0.4, l) * smoothstep(0.5, 1.02, h_)); } c += dk * uDay * vec3(0.30, 0.78, 1.0) * seam * seam * (0.55 + 0.5 * ao) * (0.7 + 0.6 * n1);
    // the roof itself
    float slit_ = uLay.z > 0.0 ? smoothstep(uLay.z + 1.7, uLay.z + 0.3, abs(e.x * uLay.y - e.y * uLay.x)) : 1.0, top = uLid.y - (uLay.z > 0.0 ? 1.8 : 0.0); float r_ = slit_ * smoothstep(top - 2.1, top - 1.0, P.y) * smoothstep(uLid.w * 1.45, uLid.w * 1.1, el) * smoothstep(0.25, 0.6, -Nc.y) * smoothstep(-0.02, 0.10, J.y) * dk; if (r_ > 0.0) c = mix(c, roof(P, J, d) + lampLight(vP, N, 0.3) * 0.05, r_);
    c = mix(c, dot(c, vec3(0.25, 0.6, 0.15)) * vec3(0.93, 1.0, 1.05), uGrey * 0.8 * dk);
    // the Eye: a ball behind the wall, and dark skin round it
    vec3 q_ = P - uEye.xyz; float s_ = dot(q_, uEyeN); if (dot(q_, q_) < 34.0 && s_ > 0.0) { float jn = -dot(J, uEyeN), k_ = smoothstep(5.2, 3.0, length(q_ - uEyeN * s_)) * smoothstep(0.05, 0.3, jn) * smoothstep(0.1, 0.55, dot(Nc, uEyeN)) * dk; if (k_ > 0.0) { vec3 T = normalize(J + uEyeN * (jn - max(0.7, jn))), H_ = q_; float bq = dot(H_, T), cq = dot(H_, H_) - uEye.w * uEye.w, h2 = bq * bq - cq; vec3 sideE = vec3(uEyeN.z, 0.0, -uEyeN.x), lk = lampLight(vP, N, 0.4), lt = uDay * (0.18 + 0.7 * got) + lk * 0.55 + vec3(0.002, 0.004, 0.005);
        vec3 pl = H_ + T * (s_ / max(0.3, -dot(T, uEyeN))); vec2 u_ = vec2(dot(pl, sideE), pl.y); float ph = atan(u_.y, u_.x), rr = length(u_ * vec2(1.0, 1.18)), rw = rr + 0.22 * sin(ph * 2.0 + uEyeK.x * 6.0) + 0.09 * sin(ph * 5.0 + uEyeK.y * 9.0) + (n2 - 0.5) * 0.25, fold = sin(9.0 * sqrt(max(0.05, rw - uEye.w * 0.6))); vec3 in_ = vec3(0.020, 0.028, 0.034) * (1.0 + 0.8 * fold * exp(-(rr - uEye.w) * 0.9)) * lt * 2.2;      // folds of its lid
        float slit = smoothstep(uEye.w * 1.02, uEye.w * 0.90, length(u_ * vec2(0.92, 1.02 + 0.16 * abs(u_.x)))); if (h2 > 0.0 && slit > 0.0) { vec3 E_ = (H_ + T * (-bq - sqrt(h2))) / uEye.w; vec3 ax = normalize(uEyeN + sideE * (uEyeK.y - 0.5) * 0.5 + vec3(0.0, 0.10, 0.0)); float ca = dot(E_, ax); vec3 pe = E_ - ax * ca; vec2 ie = vec2(dot(pe, sideE), pe.y); float ir = length(ie), an = atan(ie.y, ie.x), lampy = clamp(dot(lk, vec3(0.4)) * 1.6, 0.0, 1.0), pw = mix(0.26, 0.055, lampy), pup = smoothstep(0.03, -0.02, length(vec2(ie.x / (pw * (1.0 - 0.0 * ie.y)), ie.y / 0.52)) * 0.3 - 0.3), fib = 0.55 + 0.45 * sin(an * 46.0 + sin(an * 13.0 + uEyeK.x * 9.0) * 2.5 + ir * 6.0);
          vec3 hue = mix(vec3(0.95, 0.56, 0.12), vec3(0.62, 0.85, 0.30), uEyeK.z), iris = mix(hue, hue * vec3(0.35, 0.22, 0.2), smoothstep(0.30, 0.68, ir)) * (0.45 + 0.75 * fib) * (1.0 - 0.7 * smoothstep(0.60, 0.70, ir)), white = vec3(0.14, 0.16, 0.16) * (1.0 - 0.5 * smoothstep(0.7, 1.0, ir)) * (0.8 + 0.4 * n2); vec3 ec = mix(iris, white, smoothstep(0.68, 0.72, ir)) * (1.0 - 0.97 * pup) * lt * 1.9; ec += hue * lampy * (1.0 - pup) * smoothstep(0.7, 0.2, ir) * 0.10 + hue * lampy * pup * 0.012; vec3 hl = normalize(ax + vec3(0.0, 0.55, 0.0) + sideE * 0.35); ec += (uDay * 0.5 + lk * 0.35) * pow(max(0.0, dot(E_, hl)), 90.0) * 1.2; ec *= 0.35 + 0.65 * smoothstep(1.0, 0.72, abs(E_.y)); in_ = mix(in_, ec, slit); }
        float far_ = s_ / max(0.3, jn); in_ = in_ * exp(-vec3(0.20, 0.07, 0.04) * far_ * 0.6) + uDay * vec3(0.02, 0.05, 0.06) * got; in_ += (uDay * got + lk * 0.35) * vec3(0.75, 0.9, 1.0) * (0.35 * line(crack(u_ * 1.9 + js * 0.0 + 80.0), 0.03, d * 0.003) * smoothstep(1.0, 2.2, rr)); c = mix(c, in_, k_ * 0.94); } }
  } `;
