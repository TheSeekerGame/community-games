// The Answer: on every world, one thing that grew for exactly who you are now. Its place and
// its form come from your own signature: as many circles about it as you have rings, petals,
// shards or threads in the numbers of your natures, folded inside each other. Shut from afar;
// it opens as you come near, and all the way only if you stand still. Taken, it does not
// vanish: it closes, and stays, a dark seed.
//
//   const a = new Answer({ stage, terra, world, self, bus, from })     from: where you landed [x,y,z];  taken: true shows the dark seed of one already taken
//     at: [x,y,z] stands it exactly there instead of looking for a place (ruins/otherside.js); scale: how much larger than usual; essence: { seed, chord } to cross with you instead of the world's; shown 0..1 (a field): 0 is not drawn at all
//   a.update(dt, t, player)     call always; if self has a new ring, a new one grows somewhere else
//   a.pos  a.chord  a.dist  a.open 0..1  a.ready (open, and you are beside it)  a.taken  a.note 0..1 (how loud it calls)
//   a.take() closes it for good -> the spec to gather({ id, seed, chord, tone, role:'answer', answer:true, veil:-1, colors }), or null if there is nothing
//   planet: if given and it has keepClear(pos, r), plants are asked to leave it room
//   a.light  { pos, radius, color } for the shared light slots
//   bus: 'answer-grown' { pos }, 'answer-near' { pos, dist }, 'answer-open' { pos }, 'answer-shut' { pos }
import * as THREE from '../three.js';
import { Rng, hash2, hash3 } from '../core/hash.js';
import { mix, shift, blend, scale as dim, INK } from '../core/color.js';
import { cast, fx, U, NOISE_GLSL } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { TINT, STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { cross as essenceCross, ranked } from '../essence/essence.js';
import { clamp, lerp, smooth, norm, dist, TAU } from '../core/math.js';
import { Kit, stoneMat, frame, setFrame, toWorld, toLocal, patchOf, bestView, build, v3 } from '../ruins/parts.js';

const FOLD = [4, 3, 5, 7, 9, 11, 13, 15];                         // how many, by nature

// ---------------------------------------------------------------- where
export function spotFor(terra, from, seed, { min = 300, max = 1500, n = 44 } = {}) {
  const r = new Rng(seed, 'answer'), up = norm(from), F = frame(up, 0), R = terra.R, sea = terra.sea ?? -1e9, at = (x, z) => { const u = norm(toWorld(F, from, [x, 0, z])); return [u, terra.alt(u)]; }; let best = null;
  for (let i = 0; i < n; i++) {
    const a = r.next() * TAU, d = lerp(min, max, r.next() ** 1.3), x = Math.sin(a) * d, z = Math.cos(a) * d, [u, h] = at(x, z), veg = terra.o?.veg ?? 0.3; if (h < sea + 1.2) continue;
    let slope = 0, sum = 0; for (let j = 0; j < 6; j++) { const b = j / 6 * TAU, [, q] = at(x + Math.sin(b) * 5, z + Math.cos(b) * 5), [, w] = at(x + Math.sin(b) * 45, z + Math.cos(b) * 45); slope = Math.max(slope, Math.abs(q - h) / 5); sum += clamp((w - h) / 45, -0.4, 0.4); }
    // the way there: no deep water for long, no wall
    let wet = 0, wall = 0, was = null; for (let j = 0; j <= 26; j++) { const t = j / 26, [, q] = at(x * t, z * t); if (q < sea - 1.2) wet++; if (was !== null) wall = Math.max(wall, Math.abs(q - was) / (d / 26)); was = q; }
    const wetness = terra.wet ? terra.wet(u) : 0.5; let s = -slope * 5 - wet * 0.55 - smooth(0.7, 1.4, wall) * 3 + clamp(sum / 6, -0.15, 0.25) * 2.2 - Math.abs(wetness - 0.5) * 0.3 - d / max * 0.4 - veg * 0.6 + r.next() * 0.3;      // a hollow or a shelf, not a peak
    if (!best || s > best.s) best = { s, u, h, d };
  }
  if (!best) { const [u, h] = at(min, 0); best = { u, h: Math.max(h, sea), d: min, s: -9 }; } const k = R + best.h; return { pos: [best.u[0] * k, best.u[1] * k, best.u[2] * k], up: best.u, dist: best.d };
}

// ---------------------------------------------------------------- what it looks like
// one petal in the plane x (across) y (up) z (out), its foot at the hinge. Shut, it stands and leans in.
const PETAL = {
  [STILL]: { w: 0.62, len: 1, rows: 4, cols: 2, shape: (v) => (0.72 + 0.4 * v) * (v > 0.99 ? 0.55 : 1), bow: 0.5, cup: 0.1, thick: 0.13, gloss: 0.15, glow: (u, v) => (Math.abs(u - 0.5) < 0.1 ? 0.5 * smooth(0.1, 0.8, v) : 0), open: 0.75 },
  [TIDE]: { w: 0.95, len: 0.95, rows: 7, cols: 6, shape: (v) => Math.sin(Math.PI * (0.12 + 0.8 * v)) ** 0.7, bow: 0.95, cup: 0.55, thick: 0.02, gloss: 0.55, twist: 0.5, glow: (u, v) => 0.3 * smooth(0.65, 1, v), rib: 5, open: 1.15 },
  [EMBER]: { w: 0.5, len: 1.12, rows: 8, cols: 3, shape: (v) => Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.9)) ** 0.8 * (1 - 0.25 * v), bow: 0.7, cup: 0.35, thick: 0.012, gloss: 0.12, wave: 0.12, glow: (u, v) => 1.0 * v ** 2.2, open: 1.35 },
  [HAZE]: { thread: true, len: 1.25, bow: 0.55, open: 1.5 },
  [GALE]: { w: 0.24, len: 1.35, rows: 11, cols: 2, shape: (v) => Math.sin(Math.PI * (0.05 + 0.9 * v)) ** 0.5, bow: 0.62, cup: 0.25, thick: 0.008, gloss: 0.1, notch: 0.42, glow: (u, v) => 0.4 * smooth(0.8, 1, v), open: 1.7 },
  [GLASS]: { w: 0.24, len: 1.1, rows: 3, cols: 2, shape: (v) => (v < 0.5 ? 0.6 + 0.8 * v : 2 - 2 * v), bow: 0.3, cup: -0.7, thick: 0.05, gloss: 1, glow: (u, v) => 0.18 + 0.35 * v, open: 0.95, flat: true },
  [LOAM]: { w: 0.46, len: 1.0, rows: 8, cols: 4, shape: (v) => Math.sin(Math.PI * (0.04 + 0.94 * v)) ** 0.75 * (1 + 0.16 * Math.sin(v * 24)), bow: 0.85, cup: 0.42, thick: 0.01, gloss: 0.25, glow: (u, v) => (Math.abs(u - 0.5) < 0.13 ? 0.6 * (1 - v * 0.6) : 0), open: 1.3 },
  [SPARK]: { rod: true, len: 1.3, bow: 0.4, open: 1.1 },
};
export function buildAnswer(site, world) {
  const { chord, rings, seed, size } = site, k = new Kit({ ...site, size: 2.4 }, world, 1), b = k.b, E = [], tones = ranked(chord).slice(0, 4), wt = tones.map((t) => chord[t]), pal = world.pal; let id = 0;
  const el = (hinge, axis, angle, len, delay) => { E.push([hinge, axis, angle, len, delay]); b.setBone(id++); }, fixed = () => el([0, 0, 0], [1, 0, 0], 0, 1, 0);
  const hue = (t, l = 0, c = 1) => shift(mix(TINT[t], mix(pal.accent, pal.f1, 0.5), 0.28), { l, c }), lit = (t) => shift(mix(TINT[t], pal.accent, 0.35), { l: 0.1, c: 1.25 }), layers = clamp(2 + rings, 2, 8), R = k.on('form');
  // natures share the layers in proportion; the strongest holds the outermost
  const pick = []; { const have = wt.map(() => 0); for (let i = 0; i < layers; i++) { let best = 0, bv = -1; for (let j = 0; j < tones.length; j++) { const v = wt[j] / (have[j] + 0.6); if (v > bv) { bv = v; best = j; } } have[best]++; pick.push(tones[best]); } }
  const g0 = k.G(0, 0), H = size, foot = g0 + 0.16 * H; fixed();
  // the bulb it stands in, and roots
  b.push().translate(0, g0, 0).paint(mix(INK.shadow, pal.bark, 0.45), { gloss: 0.3 }).lathe([[0.02, -0.3], [0.2 * H, -0.1], [0.23 * H, 0.05 * H], [0.17 * H, 0.15 * H], [0.09 * H, 0.2 * H], [0, 0.2 * H]], { sides: 14, warp: (a, r, y) => [r * (1 + 0.08 * Math.cos(a * FOLD[tones[0]])), y] }).pop();
  const nr = FOLD[tones[tones.length - 1]]; for (let i = 0; i < nr; i++) { const a = i / nr * TAU + 0.2, q = k.on('root', i), l = H * q.range(0.5, 1.15), bend = q.gauss() * 0.7, P = []; for (let j = 0; j <= 6; j++) { const t = j / 6, d = 0.15 * H + l * t, aa = a + bend * t + 0.16 * Math.sin(t * 7 + i * 2), x = Math.sin(aa) * d, z = Math.cos(aa) * d; P.push([x, k.G(x, z) + 0.05 * H * (1 - t) ** 1.5 - 0.04 * t, z]); } k.limb(P, [0.05, 0.042, 0.034, 0.026, 0.018, 0.012, 0.004].map((v) => v * H), { sides: 5, color: mix(INK.shadow, pal.bark, 0.55), rough: 0.1 }); }
  // the layers, outermost first, each half a step round from the last
  for (let i = 0; i < layers; i++) {
    const t = pick[i], S = PETAL[t], u = i / layers, n = FOLD[t], s = H * lerp(0.62, 0.3, u) * (S.len || 1), base = 0.13 * H * lerp(1, 0.45, u), y = foot + 0.05 * H * i * 0.6, max = S.open * lerp(1.18, 0.74, u), delay = 0.08 + 0.46 * u, c = hue(t, -0.05 + 0.1 * u), c2 = lit(t), off = (i * 0.5) % 1 + (i > 3 ? 0.25 : 0);
    for (let j = 0; j < n; j++) {
      const a = (j + off) / n * TAU, sa = Math.sin(a), ca = Math.cos(a), hinge = [sa * base, y, ca * base], q = k.on('p', i * 40 + j), len = s * (1 + 0.05 * q.gauss()); el(hinge, [ca, 0, -sa], max, len, delay + 0.05 * (j % 3) / 3); b.push().translate(...hinge).rotateY(a);
      // shut: out a little, then in over the middle
      const bow = (v) => [(Math.sin(v * Math.PI * 0.95) * 0.32 - 0.22 * v * v) * S.bow * len * 0.9 - base * v ** 1.6 * 0.9, v * len];
      if (S.thread) { for (let e = 0; e < 2; e++) { const P = [], w = q.gauss() * 0.12; for (let m = 0; m <= 8; m++) { const v = m / 8, [z, yy] = bow(v); P.push([w * len * v * (1 - v) * 3 + e * 0.05 * len * Math.sin(v * 5), yy * (1 - 0.13 * e), z]); } b.paint(c, { gloss: 0.2 }).tube(P, P.map((_, m) => H * 0.0062 * (1 - 0.55 * m / 8)), { sides: 3, cap: false, color: (uu, v) => mix(c, c2, v), mat: (uu, v) => ({ glow: 0.5 * v * v }) }); const p = P[8]; b.push().translate(...p).paint(c2, { glow: 1.1 }).ball(H * 0.014 * (1 + 0.3 * q.next()), { detail: 1 }).pop(); } }
      else if (S.rod) { const P = [], n2 = 7; for (let m = 0; m <= n2; m++) { const v = m / n2, [z, yy] = bow(v); P.push([(m % 2 ? 1 : -1) * 0.022 * len * (m && m < n2 ? 1 : 0), yy, z]); } b.paint(mix(INK.hull3, c, 0.4), { gloss: 0.5 }).tube(P, P.map((_, m) => H * 0.011 * (1 - 0.6 * m / n2)), { sides: 4 }); for (const m of [3, 5, 7]) b.push().translate(...P[m]).paint(c2, { glow: m === 7 ? 1.4 : 0.6 }).ball(H * (m === 7 ? 0.02 : 0.013), { detail: 0 }).pop(); if (j % 2 === 0) { const p = P[4]; b.paint(mix(INK.hull3, c, 0.4), { gloss: 0.5 }).tube([p, [p[0] + 0.12 * len, p[1] + 0.16 * len, p[2] + 0.07 * len]], [H * 0.007, H * 0.002], { sides: 3, cap: false }); } }
      else {
        const rows = [], back = [], nR = i > 1 ? Math.max(3, Math.ceil(S.rows * (i > 3 ? 0.5 : 0.75))) : S.rows, nC = i > 2 ? Math.min(2, S.cols) : i > 0 ? Math.min(4, S.cols) : S.cols, w0 = Math.min(S.w * len * 0.5, base * 1.0 + len * 0.42 * Math.tan(Math.PI / n) + len * 0.05) * (n > 8 ? 0.95 : 1); for (let m = 0; m <= nR; m++) { const v = m / nR, [z, yy] = bow(v), row = [], rb = []; for (let e = 0; e <= nC; e++) { const uu = e / nC, x0 = uu * 2 - 1, notch = S.notch && (m % 2) && Math.abs(x0) > 0.9 ? 1 - S.notch : 1, w = w0 * Math.max(0.012, S.shape(v)) * notch, tw = (S.twist || 0) * v, x = x0 * w, cup = S.cup * (1 - x0 * x0) * w * 0.8, rip = S.rib ? 0.05 * w * Math.cos(uu * Math.PI * 2 * S.rib) : 0, wave = S.wave ? S.wave * w * Math.sin(v * 9 + x0 * 2) * Math.abs(x0) : 0, zz = z + cup - S.cup * w * 0.5 + rip + wave, X = x * Math.cos(tw) - 0.25 * w * Math.sin(tw * 2), Z = zz + x * Math.sin(tw) * 0.5; row.push([X, yy, Z]); rb.push([X * 0.96, yy * 0.995, Z - S.thick * len * (1 - 0.7 * v)]); } rows.push(row); back.push(rb); }
        const o = { color: (uu, v) => mix(mix(c, INK.shadow, 0.4 * (1 - v)), c2, 0.55 * v * v + (S.glow(uu, v) > 0.3 ? 0.35 : 0)), mat: (uu, v) => ({ gloss: S.gloss, glow: S.glow(uu, v), ao: 0.35 + 0.65 * v }) }; b.paint(c); b.grid(rows, { ...o, flip: false }); b.grid(back, { ...o, flip: true, color: (uu, v) => mix(c, INK.shadow, 0.55 - 0.3 * v), mat: (uu, v) => ({ gloss: S.gloss * 0.7, glow: S.glow(uu, v) * 0.35, ao: 0.5 + 0.5 * v }) });
        if (S.thick > 0.03) for (const e of [0, nC]) b.grid([rows.map((r) => r[e]), back.map((r) => r[e])], { flip: e !== 0, color: mix(c, INK.shadow, 0.25), mat: { gloss: S.gloss } });
      }
      b.pop();
    }
  }
  // the heart of it: what you take. Facets as many as your first two natures together
  fixed(); const core = foot + H * 0.33, n1 = Math.max(5, (FOLD[tones[0]] + FOLD[tones[1] ?? tones[0]]) >> 1), cc = blend(tones.map((t) => lit(t)), wt); b.push().translate(0, core, 0).paint(cc, { glow: 1.2, gloss: 0.9 }).lathe([[0, -0.085 * H], [0.045 * H, -0.03 * H], [0.052 * H, 0.012 * H], [0.03 * H, 0.055 * H], [0, 0.1 * H]], { sides: n1, mat: (u, v) => ({ glow: 0.8 + 0.7 * v, gloss: 0.9 }) }).pop(); b.paint(mix(INK.shadow, cc, 0.4)).tube([[0, foot - 0.02, 0], [0, foot + H * 0.12, 0], [0, core - 0.07 * H, 0]], [0.026 * H, 0.015 * H, 0.008 * H], { sides: 5 });
  // one circle on the ground for each ring you have drunk, set with its own nature
  for (let i = 0; i < Math.min(9, rings); i++) { const t = tones[i % tones.length], n = Math.max(6, FOLD[t] * (i > 2 ? 2 : 1)), rad = H * (0.95 + 0.3 * i); for (let j = 0; j < n; j++) { const q = k.on('ring', i * 60 + j), a = (j + (i % 2) * 0.5) / n * TAU, x = Math.sin(a) * rad, z = Math.cos(a) * rad, y = k.G(x, z), s = H * q.range(0.028, 0.05); if (q.chance(0.06)) continue; if (t === HAZE || t === SPARK || t === GALE) { el([x, y, z], [Math.cos(a), 0, -Math.sin(a)], -0.5, s * 6, 0.1 + 0.08 * i); b.paint(mix(INK.shadow, pal.f0, 0.6)).tube([[x, y - 0.03, z], [x, y + s * 4.6, z]], [s * 0.16, s * 0.07], { sides: 3, cap: false }); b.push().translate(x, y + s * 4.8, z).paint(lit(t), { glow: 0.7 }).ball(s * 0.34, { detail: 0 }).pop(); } else { fixed(); if (t === GLASS || t === EMBER) b.paint(mix(pal.rock, lit(t), 0.4), { gloss: t === GLASS ? 0.9 : 0.2, glow: 0.12 }).tube([[x, y - s, z], [x + q.gauss() * s * 0.5, y + s * 1.6, z], [x + q.gauss() * s, y + s * 2.7, z]], [s * 0.6, s * 0.5, 0], { sides: 5, cap: false }); else k.rock(x, y + s * 0.3, z, s, { sy: 0.7, detail: i < 2 ? 1 : 0, cuts: 5, color: t === LOAM ? mix(pal.f0, pal.rock, 0.4) : pal.rock }); } } }
  const g = k.done({ crease: 48 }), si = g.attributes.skinIndex.array, m = g.attributes.position.count, h4 = new Float32Array(m * 4), a4 = new Float32Array(m * 4), l1 = new Float32Array(m); for (let i = 0; i < m; i++) { const e = E[si[i * 4]]; h4.set([e[0][0], e[0][1], e[0][2], e[3]], i * 4); a4.set([e[1][0], e[1][1], e[1][2], e[2]], i * 4); l1[i] = e[4]; }
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.setAttribute('aHinge', new THREE.BufferAttribute(h4, 4)); g.setAttribute('aAxis', new THREE.BufferAttribute(a4, 4)); g.setAttribute('aLay', new THREE.BufferAttribute(l1, 1)); g.boundingSphere.radius = H * 4;
  return { geo: g, core, light: cc, tris: b.triangles, layers, tones };
}
const BLOOM = { parsV: 'attribute vec4 aHinge, aAxis; attribute float aLay; uniform float uOpen; uniform vec3 uLean;', vert: `if (aAxis.w != 0.0) { vec3 q = position - aHinge.xyz; float v = clamp(length(q) / aHinge.w, 0.0, 1.0), o = smoothstep(aLay, aLay + 0.46, uOpen), an = (o + 0.035 * o * sin(uTime * 0.8 + aHinge.x * 9.0 + aHinge.z * 7.0 + aLay * 20.0) + (1.0 - o) * 0.02 * sin(uTime * 0.5 + aLay * 9.0)) * aAxis.w * mix(0.5, 1.0, v), c = cos(an), s = sin(an); vec3 k = aAxis.xyz; transformed = aHinge.xyz + q * c + cross(k, q) * s + k * dot(k, q) * (1.0 - c); objectNormal = objectNormal * c + cross(k, objectNormal) * s + k * dot(k, objectNormal) * (1.0 - c); }
  float up = max(0.0, transformed.y); transformed.xz += uLean.xz * up * up * 0.09;`, parsF: 'uniform float uDark; uniform vec2 uHeart; uniform vec3 uHue;', out: 'vec3 hc = vO - vec3(0.0, uHeart.x, 0.0); float hd = dot(hc, hc); col += (alb * 1.6 + 0.03) * uHue * (uHeart.y * (1.0 - uDark) / (0.35 + hd * 7.0)) * (0.35 + 0.65 * max(0.0, dot(N, normalize((vX * -hc.x + vY * -hc.y + cross(vX, vY) * -hc.z) + 1e-4))));', frag: 'alb = mix(alb, vec3(0.010, 0.010, 0.016) + alb * 0.05, uDark); glow *= 1.0 - uDark; gloss = mix(gloss, 0.45, uDark);' };

// motes, and the light that climbs out of it
const RISE_V = 'uniform float uH; varying vec2 q; varying float d; void main(){ vec3 o = modelMatrix[3].xyz, up = normalize(modelMatrix[1].xyz), F = normalize(o), S = normalize(cross(up, F)); q = position.xy; vec3 p = o + up * (position.y * 0.5 + 0.42) * uH + S * position.x * uH * 0.55; d = length(p); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }';
const RISE_F = `precision highp float; precision highp sampler3D; uniform sampler3D tNoise; uniform vec3 uCol; uniform float uPow, uTime, uSig; varying vec2 q; varying float d; void main(){ float y = q.y * 0.5 + 0.5, sway = (texture(tNoise, vec3(0.1, y * 0.35 - uTime * 0.013, 0.7)).r - 0.5) * 0.9 * y, x = (q.x - sway) / mix(0.16, 0.9, smoothstep(0.0, 1.0, y));
  float n = texture(tNoise, vec3(q.x * 0.34 + sway, y * 0.42 - uTime * 0.02, 0.3 + uTime * 0.005)).r * 0.65 + texture(tNoise, vec3(q.x * 0.9, y * 1.1 - uTime * 0.045, 0.8)).r * 0.35; float a = exp(-x * x * 3.2) * smoothstep(0.02, 0.2, y) * pow(1.0 - y, 2.0) * smoothstep(0.38, 0.8, n) * (1.0 - q.x * q.x), glow = exp(-(q.x * q.x * 7.0 + (y - 0.08) * (y - 0.08) * 34.0)) * 0.3; gl_FragColor = vec4(uCol * ((a + glow) * uPow * exp(-d * uSig * 0.8)), 0.0); }`;
const MOTE_V = 'attribute vec4 iS; uniform float uTime, uOn, uPull; uniform vec3 uTo; uniform vec2 uTan, uRes; varying vec2 q; varying float a; void main(){ vec3 o = modelMatrix[3].xyz, X = normalize(modelMatrix[0].xyz), Y = normalize(modelMatrix[1].xyz), Z = normalize(modelMatrix[2].xyz); float life = 7.0 + iS.w * 7.0, t = fract(uTime / life + iS.x), g = iS.y * 6.2832 + uTime * (0.12 + 0.2 * iS.z), rad = 0.25 + 1.9 * iS.z * sqrt(t); vec3 p = (X * sin(g) + Z * cos(g)) * rad + Y * (0.2 + t * (1.0 + 2.6 * iS.w) + 0.14 * sin(uTime * 0.9 + iS.x * 30.0)); float pull = uPull * smoothstep(0.1, 0.9, t) * (0.35 + 0.65 * iS.w); p = mix(p, uTo * (0.72 + 0.2 * sin(g * 2.0)) + (X * sin(g * 1.7) + Y * cos(g * 1.3)) * 0.28, pull * 0.62); vec3 w = o + p; float d = length(w), px = d * uTan.y / uRes.y, s = max(0.011 + 0.012 * iS.z, px * 1.3); a = uOn * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.75, t) * (0.6 + 0.4 * sin(uTime * 2.0 + iS.y * 40.0)) * min(1.0, 14.0 / d); vec3 F = w / d, S = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)); q = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(w + (S * q.x + cross(F, S) * q.y) * s * 2.6, 1.0); }';
const MOTE_F = 'precision highp float; uniform vec3 uCol; varying vec2 q; varying float a; void main(){ float r = dot(q, q); if (r > 1.0) discard; gl_FragColor = vec4(uCol * (a * (exp(-r * 22.0) * 1.7 + exp(-r * 4.0) * 0.14 * (1.0 - r))), 0.0); }';
const add = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide };

export class Answer {
  constructor({ stage, terra, world, self, bus = null, from, range = [300, 1500], taken = false, planet = null, at = null, scale = 1, essence = null }) {
    this.spot = at ? { pos: at.slice(), up: norm(at) } : null; this.big = scale; this.shown = 1; this.ess = essence;
    this.planet = planet;
    this.was = taken; this.me = { pos: [0, 0, 0], up: [0, 1, 0] };
    this.range = range;
    this.stage = stage; this.terra = terra; this.world = world; this.self = self; this.bus = bus; this.from = from.slice(); this.old = []; this.pos = [0, 0, 0]; this.dist = 1e9; this.open = 0; this.still = 0; this.ready = false; this.taken = false; this.note = 0; this.light = { pos: [0, 0, 0], radius: 0, color: [0, 0, 0] }; this.root = new THREE.Group(); this._fx(); this._grow();
  }
  _fx() {
    const n = 64, q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(), r = new Rng(77, 'motes'), S = new Float32Array(n * 4).map(() => r.next()); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('iS', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = n; const col = { value: new THREE.Vector3(1, 1, 1) };
    this.mu = { uTime: U.uTime, uOn: { value: 0 }, uPull: { value: 0 }, uTo: { value: new THREE.Vector3() }, uCol: col, uTan: A.uTan, uRes: A.uRes }; this.ru = { uTime: U.uTime, uH: { value: 9 }, uPow: { value: 0 }, uCol: col, uSig: A.uSigma, tNoise: U.tNoise }; this.motes = fx(new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'motes', ...add, uniforms: this.mu, vertexShader: MOTE_V, fragmentShader: MOTE_F })), 6); this.rise = fx(new THREE.Mesh(q, new THREE.ShaderMaterial({ name: 'rise', ...add, uniforms: this.ru, vertexShader: RISE_V, fragmentShader: RISE_F })), 4); for (const m of [this.motes, this.rise]) { m.frustumCulled = false; m.visible = false; } if (this.spot) this.ru.uH.value = 17; this.at = [0, 0, 0]; this.stage.add(this.motes, this.at); this.stage.add(this.rise, this.at);
  }
  _sign() { const s = this.self.signature(this.world.seed); return this.ess ? hash2(s, this.ess.seed) : s; }      // who you are, here
  async _grow() {
    const s = this.self, w = this.world, sig = this.sig = this._sign(), rings = s.rings.length, e = essenceCross(this.ess || w.essence, { seed: s.seed, chord: s.chord }, 0.5, 0.45, 1.2); this.rings = rings; this.chord = e.chord; this.seed = sig; this.taken = this.was; this.was = false; this.ready = false; this.near_ = false; this.opened = false; this.still = 0; this.open = 0; this.form = null;
    const q = this.spot || spotFor(this.terra, this.from, sig, { min: this.range[0], max: this.range[1] }), F = frame(q.up, new Rng(sig, 'yaw').next() * TAU); this.F = F; this.up = q.up; for (let i = 0; i < 3; i++) this.pos[i] = q.pos[i]; this.view = bestView(this.terra, q.pos);
    // the form is you: your chord more than the world's
    const site = { seed: sig, chord: rings && !this.ess ? s.chord : e.chord, rings, size: (1.5 + 0.14 * Math.min(8, rings)) * this.big, tone: ranked(this.ess ? e.chord : s.chord)[0], h: patchOf(this.terra, q.pos, F, 6 * this.big, 13) }; if (this.spot) for (let i = 0; i < site.h.y.length; i++) site.h.y[i] = Math.max(site.h.y[i], -0.6);      // over deep water it floats
    const m = await build('../life/answer.js', 'buildAnswer', [site, w]).catch((err) => { console.error('answer', err); return null; });
    if (!m || this.sig !== sig) { m?.geo.dispose(); return; } const mat = stoneMat(w, { grain: 0.25, fine: 5, moss: 0, wrap: 0.35, uniforms: { uOpen: { value: 0 }, uLean: { value: new THREE.Vector3() }, uDark: { value: 0 }, uHeart: { value: new THREE.Vector2(m.core, 0) }, uHue: { value: new THREE.Vector3(...m.light) } }, extra: BLOOM }), mesh = setFrame(cast(new THREE.Mesh(m.geo, mat)), F); mat.uniforms.uDissolve.value = 0; if (this.taken) mat.uniforms.uDark.value = 1; const pos = q.pos.slice(); this.stage.add(mesh, pos);
    this.form = { mesh, mat, pos, core: m.core, seen: 0, dark: this.taken ? 1 : 0, tris: m.tris }; for (let i = 0; i < 3; i++) this.at[i] = pos[i] + q.up[i] * m.core; this.color = m.light; this.mu.uCol.value.set(...m.light); setFrame(this.motes, F); setFrame(this.rise, F); this.planet?.keepClear?.(pos, 4.5); this.bus?.emit('answer-grown', { pos });
  }
  update(dt, t, player) {
    if (!(this.spot && this.taken) && this._sign() !== this.sig) { const f = this.form; if (f) { f.leave = !this.taken; this.old.push(f); this.form = null; } this.was = false; this._grow(); }
    // what stood before: a dark seed stays; one never found sinks away
    for (let i = this.old.length - 1; i >= 0; i--) { const o = this.old[i], U_ = o.mat.uniforms; U_.uOpen.value = Math.max(0, U_.uOpen.value - dt * 0.3); if (o.leave) { o.seen -= dt * 0.25; U_.uDissolve.value = Math.max(0, o.seen); if (o.seen <= 0) this._end(i); } else o.dark = U_.uDark.value = Math.min(1, o.dark + dt * 0.4); if (this.old.length > 4 && i === 0) this._end(0); }
    const f = this.form, p = player.pos; this.motes.visible = this.rise.visible = !!f; this.light.radius = 0; if (!f) { this.dist = 1e9; this.note = 0; this.ready = false; return; } const d = this.dist = dist(p, this.pos), L = f.mat.uniforms; f.seen = Math.min(1, f.seen + dt * 0.4); L.uDissolve.value = f.seen * (1 - smooth(480, 560, d)) * this.shown; f.mesh.visible = this.shown > 0.002;
    const calm = d < 5.5 && (player.speed || 0) < 0.45; this.still = clamp(this.still + (calm ? dt / 2.8 : -dt / 1.2), 0, 1); const want = this.taken ? 0 : smooth(15, 3.4, d) * 0.52 + smooth(0, 1, this.still) * 0.48; this.open += clamp(want - this.open, -dt * 0.5, dt * 0.34); const o = this.open; L.uOpen.value = o;
    if (this.taken) f.dark = Math.min(1, f.dark + dt * 0.22); L.uDark.value = f.dark; const day = U.uSunCol.value.y > 0.4 ? 1 : 0.5, live = 1 - f.dark; L.uGlow.value = live * (0.28 + 0.85 * o + 0.06 * Math.sin(t * 1.3)) * (0.55 + 0.45 * day);
    L.uHeart.value.y = live * (0.12 + 0.95 * o) * (0.6 + 0.4 * day) * (1 + 0.08 * Math.sin(t * 1.1)); const v = this._v || (this._v = [0, 0, 0]); toLocal(this.F, this.pos, p, v); const h = Math.hypot(v[0], v[2]) || 1, near = smooth(9, 2.5, d) * live; L.uLean.value.set(v[0] / h * near, 0, v[2] / h * near);
    const pu = v3(player.up, this.me.up); this.mu.uTo.value.set(p[0] + pu[0] * 1.15 - this.at[0], p[1] + pu[1] * 1.15 - this.at[1], p[2] + pu[2] * 1.15 - this.at[2]); this.mu.uPull.value = smooth(12, 3, d) * live; this.mu.uOn.value = live * (0.35 + 0.65 * o) * smooth(140, 60, d); this.ru.uPow.value = live * (0.07 + 0.24 * o) * (0.5 + 0.5 * day) * smooth(620, 300, d); this.mu.uOn.value *= this.shown; this.ru.uPow.value *= this.shown * (this.spot ? 3.2 - 2 * o : 1); this.motes.visible = this.mu.uOn.value > 0.01; this.rise.visible = this.ru.uPow.value > 0.004;
    const l = this.light, k = live * (0.25 + 1.0 * o) * 0.9 * this.shown; for (let i = 0; i < 3; i++) { l.pos[i] = this.at[i] + this.up[i] * 0.25; l.color[i] = this.color[i] * k; } l.radius = 7 + 4 * o; this.note = live * smooth(170, 8, d) * (0.6 + 0.4 * o); this.ready = !this.taken && o > 0.8 && d < 3.6 * Math.max(1, this.big * 0.8);
    if (d < 70 && !this.near_ && !this.taken) { this.near_ = true; this.bus?.emit('answer-near', { pos: this.pos, dist: d }); } if (o > 0.92 && !this.opened) { this.opened = true; this.bus?.emit('answer-open', { pos: this.pos }); }
  }
  get spec() { const c = this.color || [1, 1, 1], t = ranked(this.chord)[0]; return { id: hash2(this.seed, 0xa5e), seed: this.seed, chord: this.chord.slice(), tone: t, role: 'answer', answer: true, veil: -1, glows: 1, colors: { a: mix(TINT[t], this.world.pal.f1, 0.3), b: c, bark: this.world.pal.bark, glow: c } }; }
  take() { if (!this.form || this.taken) return null; this.taken = true; this.ready = false; this.bus?.emit('answer-shut', { pos: this.pos }); return this.spec; }
  _end(i) { const o = this.old.splice(i, 1)[0]; this._free(o); }
  _free(o) { cast(o.mesh, false); this.stage.remove(o.mesh); o.mesh.geometry.dispose(); o.mat.userData.sm?.dispose(); o.mat.dispose(); }
  dispose() { this.sig = null; for (const o of [...this.old, this.form].filter(Boolean)) this._free(o); this.old = []; this.form = null; for (const m of [this.motes, this.rise]) { this.stage.remove(m); m.geometry.dispose(); m.material.dispose(); } }
}
