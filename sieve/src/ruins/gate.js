// The door. Every world has one: a tall doorway on its own on a hillside, three lamps over it,
// ajar by a finger's width on something cold and bright. Lamps are signs one can read from afar:
// dark, each has the shape and a hint of the colour of what it wants; lit, it burns in the colour
// of what lit it. When all three burn the leaf swings out and the opening shows the same hill the
// other way round.
//
//   const G = new GateLook({ stage, terra, world })
//   G.stand({ base, F, lamps: [{ kind, tone } x3], lit: [bool x3], open, size })    base on the ground, F from parts.js frame(): +z is out of the front. A lit lamp's tone is what it burns in; `want` keeps the sign of a life lamp as it was. size 1: 6.3 m to the top of the lamps
//   G.update(dt, t, player, { shown, open, other, day })      shown 0: not there at all. other 1: we are on its far side
//   G.fly(i, from, tone)  a light rises, crosses the sky and lights lamp i, 2.4 s      G.set(i, tone)  it is lit, there and then
//   G.threads(from, [{ pos, color }] up to 6, secs)  lights run through the grass from the feet to each
//   G.mix([r,g,b] | null)  the colour of what is behind it, eased. Until told, it is that of the lamps that burn; with none, cold
//   G.beam(k)  thin upright light, for the air and for orbit      G.point(dir | null)  it bends off toward a star      G.dispose()
//   G.toward(pos | null)  where the one warm light stands that is seen a long way in, through the opening
//   G.light -> { pos, radius, color } | null    G.lampAt(i) -> where lamp i is    G.solids  its posts and its leaf (which moves), in its own frame     G.half  half as wide as the opening     G.ready  a promise: its stones are made
import * as THREE from '../three.js';
import { cast, fx, U, NOISE_GLSL } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { mix, shift, INK } from '../core/color.js';
import { clamp, damp, lerp, smooth, TAU } from '../core/math.js';
import { hash3, unit } from '../core/hash.js';
import { colorOf, toneColor } from '../game/gate-kinds.js';
import { Kit, Glows, stoneMat, setFrame, toWorld, toLocal, patchOf, build } from './parts.js';

const COLD = [0.60, 0.83, 1.0], W = 0.9, SILL = 0.16, TOP = 4.26;   // half the opening, its sill, its head
const LX = 1.12, LY = 5.74, FLY = 2.4;                             // the lamps: how far apart, how high; how long a light is on its way
const HINGE = [-W, 0, 0.1], LEAF = W * 2 - 0.03, AJAR = 0.075, WIDE = 1.92;      // the leaf's hinge, its width; its angle ajar, and open
const THREADS = 6, PTS = 104, SEG = 46, FLIGHTS = 3;

// ---------------------------------------------------------------- signs: flat pieces, each a loop turning left, within a circle of radius 1
const arc = (x, y, r, a, b, n, ry = r) => Array.from({ length: n + 1 }, (_, i) => { const t = lerp(a, b, i / n); return [x + Math.cos(t) * r, y + Math.sin(t) * ry]; });
const dot = (x, y, r, n = 8) => arc(x, y, r, 0, TAU * (1 - 1 / n), n - 1);
const bar = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const kite = (x, y, w, h) => [[x, y - h], [x + w, y], [x, y + h], [x - w, y]];
const strip = (pts, w) => pts.slice(1).map((p, i) => { const q = pts[i], dx = p[0] - q[0], dy = p[1] - q[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w; return [[q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny], [p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny]]; });
const LIFE = [                                                     // the eight natures, as ui/glyph.js draws them: stone, wave, flame, mist, feather, shard, leaf, spark
  () => [[[-0.34, -0.72], [0.34, -0.72], [0.36, 0.35], ...arc(0, 0.35, 0.36, 0, Math.PI, 6, 0.42)]],
  () => [-0.42, 0.02, 0.46].flatMap((y) => strip(Array.from({ length: 7 }, (_, i) => [-0.72 + i * 0.24, y + 0.15 * Math.sin(i * 1.05)]), 0.1)),
  () => [[[-0.1, -0.76], [0.2, -0.74], [0.46, -0.42], [0.5, -0.02], [0.34, 0.34], [0.24, 0.02], [0.14, 0.4], [-0.12, 0.84], [-0.1, 0.42], [-0.34, 0.12], [-0.5, -0.26], [-0.38, -0.58]]],
  () => [dot(-0.36, -0.2, 0.34, 10), dot(0.34, -0.26, 0.3, 10), dot(0.04, 0.3, 0.38, 10)],
  () => [...strip([[-0.3, -0.76], [-0.1, -0.2], [0.02, 0.3], [0.3, 0.8]], 0.05), ...[-0.35, -0.02, 0.3].flatMap((y, i) => [[[-0.12 + i * 0.07, y], [0.42 + i * 0.03, y + 0.2], [0.44 + i * 0.03, y + 0.38], [-0.08 + i * 0.09, y + 0.2]], [[-0.18 + i * 0.07, y], [-0.13 + i * 0.09, y + 0.2], [-0.56 + i * 0.08, y + 0.38], [-0.58 + i * 0.08, y + 0.2]]])],
  () => [[[0.05, -0.8], [0.4, 0.1], [0.12, 0.82], [0.05, 0.05]], [[-0.03, -0.72], [-0.03, 0.05], [0.04, 0.8], [-0.42, 0.22]]],
  () => [[[0.05, -0.74], [0.44, -0.3], [0.5, 0.1], [0.32, 0.5], [0.05, 0.8]], [[-0.05, -0.74], [-0.05, 0.8], [-0.32, 0.5], [-0.5, 0.1], [-0.44, -0.3]]],
  () => [[[-0.42, -0.04], [0.02, -0.08], [0.36, 0.8], [0.1, 0.78]], [[-0.3, -0.8], [0.44, 0.12], [0.02, 0.12], [-0.02, -0.04]]],
];
const SIGN = {
  echo: () => { const o = kite(0, 0, 0.62, 0.82), i = kite(0, 0, 0.42, 0.56); return [...o.map((p, k) => [p, o[(k + 1) % 4], i[(k + 1) % 4], i[k]]), kite(0, 0, 0.2, 0.28)]; },      // a thing within a thing
  case: () => [bar(-0.62, -0.56, 0.62, 0.08), [[-0.62, 0.2], [0.62, 0.2], ...arc(0, 0.2, 0.62, 0.35, Math.PI - 0.35, 6, 0.46)]],                        // a chest, its lid up a little
  life: (l) => LIFE[(l.want ?? l.tone ?? 6) % 8](),
  made: () => [[[-0.36, -0.7], [0.36, -0.7], [0.56, -0.02], [-0.56, -0.02]], dot(-0.27, 0.36, 0.23), dot(0.27, 0.56, 0.23)],               // two things falling into one cup
  note: () => [[[-0.56, -0.42], [0.56, -0.42], [0.42, -0.12], [0.36, 0.34], ...arc(0, 0.34, 0.36, 0.3, Math.PI - 0.3, 5, 0.42), [-0.36, 0.34], [-0.42, -0.12]], dot(0, -0.62, 0.17, 7)],     // a bell
  fish: () => [[...Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [-0.68 + t * 0.96, -0.36 * Math.sin(Math.PI * t ** 0.8)]; }), ...Array.from({ length: 7 }, (_, i) => { const t = (7 - i) / 8; return [-0.68 + t * 0.96, 0.36 * Math.sin(Math.PI * t ** 0.8)]; })], [[0.24, 0], [0.74, -0.38], [0.6, 0], [0.74, 0.38]]],
  grow: () => [bar(-0.6, -0.76, 0.6, -0.56), bar(-0.06, -0.5, 0.06, 0.06), [[0.04, 0.02], [0.4, 0.1], [0.68, 0.52], [0.28, 0.5]], [[-0.04, 0.12], [-0.26, 0.66], [-0.66, 0.74], [-0.44, 0.28]]],      // two leaves out of the ground
  words: () => [bar(-0.62, 0.36, 0.6, 0.56), bar(-0.62, -0.1, 0.36, 0.1), bar(-0.62, -0.56, 0.54, -0.36)],      // three lines of writing
  sit: () => [bar(-0.5, -0.72, -0.3, 0.76), bar(-0.3, -0.16, 0.5, 0.06), bar(0.3, -0.72, 0.5, -0.16)],                                      // a chair, from the side
};
export const signOf = (l) => (SIGN[l.kind] ? SIGN[l.kind](l) : [kite(0, 0, 0.6, 0.6)]);
function plate(b, P, d) {                                          // one flat piece, thick, its edges cut
  const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]), at = (k, z) => P.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k, z]), rows = [at(0.86, -d), at(1, -d * 0.6), at(1, d * 0.6), at(0.86, d)];
  b.grid(rows, { wrap: true }); b._fan(rows[0], [c[0], c[1], -d], false, 0); b._fan(rows[3], [c[0], c[1], d], true, 1);
}

// ---------------------------------------------------------------- what it is made of -> { frame, leaf }
// `sway` 0.6 and 0.7 are not wind here: they mark the lamps' signs and glass, which the shader lights
const SIGNED = 0.6, GLASS = 0.7;
export function buildGate({ seed, h = null, lamps }, world) {
  const k = new Kit({ seed, size: 5.6, h }, world), b = k.b, R = k.r, stone = shift(mix(k.pal.stone, INK.hull1, 0.42), { c: 0.8 }), pale = mix(stone, k.pal.pale, 0.3), iron = mix(INK.hull1, world.pal.rock, 0.16), old = shift(mix(INK.hull3, world.pal.rock, 0.3), { l: -0.05, c: 0.8 });
  const low = Math.min(k.low(0, 0.3, 1.9), 0), S = (x, z, w, y, h2, d, o = {}) => k.slab(x, z, w, h2, d, { y, sink: 0.01, taper: 1, slant: 0, wear: 0.022, rows: 5, color: stone, solid: false, ...o });
  // where it stands: one worn step, and a bed that goes down into the hill
  S(0, 0.1, 3.7, 0.02, 0.06, 1.7, { sink: 1.3 - low, wear: 0.03, rows: 3, color: k.pal.dark }); S(0, 0.02, 3.3, 0.06, SILL - 0.06, 1.25, { sink: 0.3, wear: 0.02, rows: 2, color: pale });
  // two posts of three stones, and the head over them
  for (const s of [-1, 1]) { let y = SILL - 0.02; [[1.62, 0.74], [1.36, 0.7], [1.14, 0.66]].forEach(([q, w], i) => { S(s * (W + 0.05 + w / 2), 0, w, y, q - 0.012, 0.86 - i * 0.03, { yaw: s * 0.012 * (i - 1), wear: 0.03, color: k.tint(i === 1 ? mix(stone, pale, 0.3) : stone, 0.02) }); y += q; }); }
  S(0, 0, 3.62, TOP, 0.62, 0.96, { wear: 0.02, rows: 4 }); S(0, 0, 3.86, TOP + 0.615, 0.17, 1.12, { wear: 0.014, rows: 1, color: pale });
  // an iron lining, set back: the edge the leaf shuts against
  b.paint(iron, { gloss: 0.4 }); for (const s of [-1, 1]) b.push().translate(s * (W + 0.045), SILL, -0.04).box(0.1, TOP - SILL, 0.4, { bevel: 0.015 }).pop(); b.push().translate(0, TOP - 0.05, -0.04).box(W * 2 + 0.18, 0.1, 0.4, { bevel: 0.015 }).pop(); b.push().translate(0, SILL - 0.005, -0.02).box(W * 2, 0.025, 0.36).pop();
  // stones that were once a way to it
  if (h) for (let i = 0; i < 5; i++) { const z = 1.75 + i * 1.02 + R.range(-0.12, 0.12), x = R.range(-0.32, 0.32) + 0.1 * i * R.sign(), w = R.range(0.75, 1.15), g = k.G(x, z); S(x, z, w, g - 0.02, 0.06, w * R.range(0.55, 0.8), { sink: 0.35, yaw: R.range(-0.5, 0.5), wear: 0.09, rows: 1, color: k.tint(k.pal.dark, 0.03) }); }
  // the lamps: three round lanterns on short stems
  lamps.forEach((l, i) => {
    const c = colorOf(l), y0 = TOP + 0.78; b.push().translate((i - 1) * LX, 0, 0); b.paint(iron, { gloss: 0.45 }).push().translate(0, y0, 0).lathe([[0.2, -0.02], [0.19, 0.05], [0.07, 0.09], [0.055, LY - y0 - 0.44]], { sides: 9 }).pop();
    b.push().translate(0, LY, 0); const ring = (r, z, q, n = 22) => b.tube(Array.from({ length: n + 1 }, (_, j) => [Math.sin(j / n * TAU) * r, Math.cos(j / n * TAU) * r, z]), q, { sides: 5, cap: false });
    b.push().rotateX(Math.PI / 2).lathe([[0.435, -0.13], [0.475, -0.12], [0.475, 0.12], [0.435, 0.13], [0.425, 0.0], [0.435, -0.13]], { sides: 24 }).pop(); ring(0.45, 0.13, 0.026); ring(0.45, -0.13, 0.026); b.lathe([[0.05, 0.46], [0.07, 0.5], [0.03, 0.55], [0, 0.62]], { sides: 7 });
    b.paint(c, { sway: GLASS, gloss: 0.75 }).push().rotateX(Math.PI / 2).lathe([[0, -0.075], [0.25, -0.06], [0.43, -0.015], [0.43, 0.015], [0.25, 0.06], [0, 0.075]], { sides: 22 }).pop();
    b.paint(mix(c, [1, 1, 1], 0.22), { sway: SIGNED, gloss: 0.5 }).push().scale(0.385, 0.385, 1); for (const P of signOf(l)) plate(b, P, 0.125); b.pop(); b.pop(); b.pop();
  });
  const frame = k.done({ crease: 34, ground: !!h });

  // the leaf, from its hinge along +x: old iron over boards, two tall panels, a ring to pull it by
  const q = new Kit({ seed: hash3(seed, 2, 7), size: 5.6 }, world), l = q.b, H = TOP - SILL - 0.13, T = 0.055; l.push().translate(0, SILL + 0.03, 0);
  l.paint(old, { gloss: 0.28 }).push().translate(LEAF / 2, 0, 0).box(LEAF, H, T * 2 - 0.03).pop(); const rail = (x, y, w, h2, d = T) => l.push().translate(x + w / 2, y, 0).box(w, h2, d * 2, { bevel: 0.014 }).pop(), edge = shift(old, { l: -0.035 });
  l.paint(edge, { gloss: 0.38 }); rail(0, 0, 0.17, H); rail(LEAF - 0.17, 0, 0.17, H); rail(LEAF / 2 - 0.06, 0.2, 0.12, H - 0.3); for (const [y, a] of [[0, 0.24], [1.32, 0.15], [2.72, 0.13], [H - 0.18, 0.18]]) rail(0.1, y, LEAF - 0.2, a, T + 0.006);
  l.paint(iron, { gloss: 0.5 }); for (const y of [0.46, 2.1, H - 0.5]) { rail(-0.03, y, 1.12, 0.1, T + 0.022); l.push().translate(-0.01, y - 0.05, 0).lathe([[0.05, 0], [0.055, 0.02], [0.055, 0.18], [0.05, 0.2]], { sides: 8 }).pop(); for (let j = 0; j < 5; j++) for (const s of [-1, 1]) l.push().translate(0.12 + j * 0.21, y + 0.05, s * (T + 0.02)).rotateX(s * Math.PI / 2).lathe([[0.026, 0], [0.02, 0.014], [0, 0.02]], { sides: 6 }).pop(); }
  for (const s of [-1, 1]) { l.push().translate(LEAF - 0.36, 1.86, s * (T + 0.03)); l.paint(iron, { gloss: 0.55 }).push().rotateX(s * Math.PI / 2).lathe([[0.075, -0.02], [0.07, 0.03], [0.03, 0.05], [0, 0.05]], { sides: 9 }).pop(); l.paint(mix(INK.gold, iron, 0.35), { gloss: 0.7 }).tube(Array.from({ length: 19 }, (_, j) => [Math.sin(j / 18 * TAU) * 0.155, -0.155 + Math.cos(j / 18 * TAU) * 0.155, s * (0.035 + 0.02 * (1 - Math.cos(j / 18 * TAU)))]), 0.021, { sides: 6, cap: false }); l.pop(); }
  l.pop(); const leaf = q.done({ crease: 34, ground: false });
  return { frame, leaf };
}

// ---------------------------------------------------------------- shaders
// it comes from the ground up, in grains, slipping sideways, its front edge alight
const STONE = {
  parsV: 'uniform float uOn; varying float vGl;',
  vert: 'vGl = vMat.y > 0.55 && vMat.y < 0.75 ? (vMat.y > 0.65 ? 2.0 : 1.0) : 0.0; if (vGl > 0.5) vMat.y = 0.0; { float sl = 1.0 - uOn; transformed.x += sin(floor(position.y * 6.0) * 12.9 + floor(uTime * 11.0) * 4.1) * sl * sl * 0.55; }',
  parsF: 'uniform float uOn, uGainK, uDoor; uniform vec3 uLP[3], uLC[3], uLamp, uDP, uMix; varying float vGl; float gEdge;',
  frag: `gEdge = 0.0; if (uOn < 0.999) { float q = clamp(vO.y / 6.4, 0.0, 1.0) * 0.5 + n2 * 0.34 + hash12(floor(gl_FragCoord.xy * 0.5) + floor(uTime * 9.0) * 0.37) * 0.16, k = uOn * 1.02; if (q > k) discard; gEdge = smoothstep(k - 0.09, k, q); }
    if (vGl > 0.5) { float cx = floor(vO.x / ${LX.toFixed(2)} + 0.5); int li = int(clamp(cx + 1.0, 0.0, 2.0)); float L = uLamp[li], on = min(L, 1.0), br = 0.75 + 0.25 * sin(uTime * 1.3 + cx * 2.1), rr = length(vec2(vO.x - cx * ${LX.toFixed(2)}, vO.y - ${LY.toFixed(2)})) / 0.43; bool sign_ = vGl < 1.5;
      vec3 burn = uLC[li]; alb = sign_ ? mix(vCol * 0.5, mix(burn, vec3(1.0), 0.45), on) : mix(vCol * 0.10, burn, on); glow = (sign_ ? mix(0.24 * br, 3.0, on) : mix(0.02 * br, 0.85 - 0.35 * rr, on)) * uGainK * (1.0 + max(0.0, L - 1.0) * 1.5); gloss = 0.7; }`,
  out: `{ vec3 Nl = vec3(dot(N, vX), dot(N, vY), dot(N, cross(vX, vY))); if (vGl < 0.5) { for (int i = 0; i < 3; i++) { vec3 d = uLP[i] - vO; float r2 = dot(d, d), r = sqrt(r2); col += alb * uLC[i] * (uLamp[i] * uGainK * max(0.0, (dot(Nl, d) / r + 0.35) / 1.35) * mix(ao, 1.0, 0.4) * 2.6 / (0.3 + r2 * 1.1)); }
    vec3 d = uDP - vO; d.y = clamp(d.y, -1.9, 1.9) * 0.4; float r2 = dot(d, d); col += alb * uMix * (uDoor * uGainK * max(0.0, dot(Nl, d) / sqrt(r2) + 0.1) * mix(ao, 1.0, 0.5) * 2.4 / (0.35 + r2)); } col += uMix * gEdge * 1.6 * uGainK; }`,
};
const BASIS = 'flat varying vec3 vC, vX, vY, vZ;', SETB = 'vC = modelMatrix[3].xyz; vX = modelMatrix[0].xyz; vY = modelMatrix[1].xyz; vZ = modelMatrix[2].xyz;', LOCAL = 'vec3 loc(vec3 v){ return vec3(dot(v, vX), dot(v, vY), dot(v, vZ)) / dot(vX, vX); }';
const HEAD = `precision highp float; precision highp sampler3D; ${NOISE_GLSL} uniform highp sampler2D tScene; uniform float uTime, uGain, uOn, uSide, uRef; uniform vec3 uMix;`;
// the opening: the picture behind it turned to its negative, far things dark, the ground giving light, and one warm light a long way in.
// aK 1: the thread of light in the gap of the leaf
const DOOR_V = `attribute float aK; ${BASIS} uniform vec2 uTan, uRes; uniform vec2 uGap; varying vec3 vP; varying vec2 vL; flat varying float vK; void main(){ ${SETB} vK = aK; vec3 p = position; vL = position.xy; if (aK > 0.5) { vec3 c = (modelMatrix * vec4(uGap.x, position.y, uGap.y, 1.0)).xyz; float px = length(c) * uTan.y / uRes.y * 2.0 / length(vX); p = vec3(uGap.x + position.x * max(0.24, px * 2.5), position.y, uGap.y); } vP = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
const DOOR_F = `${HEAD} uniform sampler3D tNoise; uniform vec3 uHeart, uWarm; uniform float uOpen; uniform vec2 uRes; ${BASIS} varying vec3 vP; varying vec2 vL; flat varying float vK; ${LOCAL}
void main(){ vec3 eye = loc(-vC); if (eye.z * uSide < 0.0) discard; float here = length(vP); vec3 dir = vP / here;
  if (vK > 0.5) { float x = abs(vL.x), e = smoothstep(${SILL.toFixed(2)}, 0.5, vL.y) * (1.0 - smoothstep(3.9, ${TOP.toFixed(2)}, vL.y)); float a = (exp(-x * x * 160.0) * 2.4 + exp(-x * 6.5) * 0.22) * (1.0 - x) * (0.8 + 0.2 * sin(vL.y * 3.1 - uTime * 0.9)) * (0.25 + 0.75 * e) * uOn * uOn * (1.0 - smoothstep(0.05, 0.5, uOpen)); gl_FragColor = vec4(mix(uMix, vec3(1.0), 0.3 * exp(-x * x * 160.0)) * a * uGain, 0.0); return; }
  float n1 = texture(tNoise, vec3(vL * 0.07, uTime * 0.013)).r, n2 = texture(tNoise, vec3(vL.yx * 0.11 + 0.4, uTime * 0.017)).g; vec2 w = (vec2(n1, n2) - 0.5) * uRes.y * 0.22 / max(1.0, here * 0.35); ivec2 px = ivec2(gl_FragCoord.xy), sz = ivec2(uRes) - 1;
  vec4 s = texelFetch(tScene, clamp(px + ivec2(w), ivec2(0), sz), 0); if (abs(s.a) * 100.0 < here + 0.4) s = texelFetch(tScene, px, 0); float D = abs(s.a) * 100.0, deep = max(0.0, D - here); vec3 c;
  if (D > 9e5) { vec3 q = dir * 34.0, f = floor(q); float h = hash12(f.xy + f.z * 17.3), st = step(0.93, h) * (1.0 - smoothstep(0.05, 0.32, length(fract(q) - 0.5))); c = uMix * vec3(0.016, 0.020, 0.032) + mix(uMix, vec3(1.0), 0.6) * st * (0.5 + 0.5 * sin(uTime * 0.7 + h * 90.0)) * 0.8; }
  else { float l = dot(s.rgb, vec3(0.3, 0.5, 0.2)); l = l / (l + uRef); float v = pow(1.0 - l, 1.7), band = pow(0.5 + 0.5 * cos(deep * 0.62 - uTime * 1.25), 7.0) * exp(-deep / 46.0); c = mix(uMix * uMix * vec3(0.07, 0.08, 0.12), mix(uMix, vec3(1.0), 0.12), v) * (0.30 + 0.95 * exp(-deep / 70.0)) + uMix * band * 0.5; }
  vec3 H = normalize(vC + (vX * uHeart.x + vY * uHeart.y + vZ * uHeart.z)); float a2 = dot(H, dir) > 0.0 ? dot(cross(H, dir), cross(H, dir)) : 1.0; c += uWarm * (exp(-a2 * 5000.0) * 1.7 + exp(-a2 * 500.0) * 0.45 + exp(-a2 * 60.0) * 0.06);
  float ex = min(${W.toFixed(2)} - abs(vL.x), min(${TOP.toFixed(2)} - vL.y, vL.y - ${SILL.toFixed(2)})); c += uMix * (0.34 * exp(-max(ex, 0.0) * 10.0) + 0.10 * smoothstep(0.35, 0.75, n1 * 0.6 + n2 * 0.5));
  float k = smoothstep(hash12(floor(gl_FragCoord.xy * 0.5) + floor(uTime * 9.0)) * 0.85, 1.0, uOn * 1.02); gl_FragColor = vec4(c * uGain * k, k); }`;
// light that falls out of it, on whatever is there and in the air
const SPILL_V = `${BASIS} varying vec3 vP; void main(){ ${SETB} vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
const SPILL_F = `${HEAD} uniform vec2 uLeaf; uniform float uOpen; ${BASIS} varying vec3 vP; ${LOCAL}
float cr(vec2 a, vec2 b){ return a.x * b.y - a.y * b.x; }
float fall(vec3 p){ p.z *= uSide; float z = p.z - 0.1; if (z < 0.03) return 0.0; float s = 0.0, y = 1.0 - smoothstep(3.0 + z * 0.25, 4.3 + z * 0.25, p.y);
  if (uOpen > 0.01) for (int j = 0; j < 6; j++) { vec2 S = vec2((float(j) - 2.5) * 0.24, 0.0), P = vec2(p.x, z), d = P - S; float xc = S.x + d.x * min(1.0, 0.36 / z), m = 1.0 - smoothstep(0.86, 0.96, abs(xc)); if (uSide > 0.0) { vec2 r = vec2(${(-W).toFixed(2)}, 0.02) - S; float den = cr(d, uLeaf); if (abs(den) > 1e-4) { float u = cr(r, uLeaf) / den, w = cr(r, d) / den; if (u > 0.0 && u < 1.0 && w > 0.0 && w < ${LEAF.toFixed(2)}) m = 0.0; } } float r2 = dot(d, d) + p.y * p.y * 0.25; s += m * z / (pow(r2, 0.86) + 0.7); }
  s = s / 6.0 * smoothstep(0.0, 0.35, uOpen); if (uOpen < 0.3 && uSide > 0.0) { float x = p.x - ${W.toFixed(2)} - z * 0.10, w = 0.05 + z * 0.075; s += exp(-x * x / (w * w)) * exp(-z * 0.42) * 0.55 * (1.0 - uOpen / 0.3) * (1.0 - smoothstep(0.3, 2.6, p.y)); } return s * y * (1.0 - smoothstep(7.0, 12.8, z)) * (1.0 - smoothstep(3.5, 7.8, abs(p.x))); }
void main(){ vec3 dir = normalize(vP), ro = loc(-vC), rd = loc(dir); vec3 lo = vec3(-8.0, -4.0, uSide > 0.0 ? 0.0 : -13.0), hi = vec3(8.0, 7.0, uSide > 0.0 ? 13.0 : 0.0), a = (lo - ro) / rd, b = (hi - ro) / rd, mn = min(a, b), mx = max(a, b); float t0 = max(0.0, max(mn.x, max(mn.y, mn.z))), t1 = min(mx.x, min(mx.y, mx.z)); vec4 s = texelFetch(tScene, ivec2(gl_FragCoord.xy), 0); float D = s.a * 100.0; if (D < 0.0 || t1 <= t0) discard;
  vec3 c = vec3(0.0); if (D < t1 && D > t0) { float l = dot(s.rgb, vec3(0.3, 0.5, 0.2)) / uRef; vec3 al = s.rgb / max(max(s.r, max(s.g, s.b)), 1e-4); c += mix(vec3(1.0), al, 0.45) * fall(ro + rd * D) * clamp(0.25 + l * 0.8, 0.3, 1.5) * 0.85; }
  float e = min(D, t1), st = (e - t0) / 7.0, j = bayer4(gl_FragCoord.xy), v = 0.0; if (st > 0.0) { for (int i = 0; i < 7; i++) v += fall(ro + rd * (t0 + st * (float(i) + j))); c += v * st * 0.030; }
  c *= uMix * uGain * uOn; if (max(c.r, max(c.g, c.b)) < 0.0005) discard; gl_FragColor = vec4(c, 0.0); }`;
// the way of a flying light: lifts, gathers itself, goes over in an arc, drops. The same in js (_way) and here.
const WAY = `uniform vec3 uFa[${FLIGHTS}], uFb[${FLIGHTS}], uUp, uE, uN; uniform vec4 uFt[${FLIGHTS}]; vec3 way(int i, float t){ t = clamp(t, 0.0, 1.0); float a = smoothstep(0.0, 0.26, t), x = clamp((t - 0.17) / 0.83, 0.0, 1.0), e = x * x * (3.0 - 2.0 * x), u = 1.0 - e, h = uFt[i].y, g = sin(3.14159 * min(1.0, t / 0.3)) * 0.22; vec3 A = uFa[i], B = uFb[i], P0 = A + uUp * (1.7 * a), P1 = mix(P0, B, 0.22) + uUp * h * 1.2, P2 = mix(P0, B, 0.86) + uUp * h * 1.25; return P0 * (u * u * u) + P1 * (3.0 * u * u * e) + P2 * (3.0 * u * e * e) + B * (e * e * e) + (uE * cos(t * 34.0) + uN * sin(t * 34.0)) * g; }`;
const TAIL_V = `attribute vec2 aS; attribute float iI; ${WAY} uniform vec2 uTan, uRes; uniform vec3 uFc[${FLIGHTS}]; varying float vA, vS; varying vec3 vC; void main(){ int i = int(iI); vec4 T = uFt[i]; float back = 0.035 + 0.27 * smoothstep(0.2, 0.55, T.x), t = T.x - aS.x * back; if (T.z < 0.5) { gl_Position = vec4(0.0, 0.0, 3.0, 1.0); return; } vec3 p = (modelMatrix * vec4(way(i, t), 1.0)).xyz, d = way(i, t) - way(i, t - 0.004); float D = length(p), px = D * uTan.y / uRes.y * 2.0; vec3 S = cross(d + 1e-5, p); S /= max(length(S), 1e-5); float w = max(0.17 * (1.0 - aS.x * 0.85), px * (2.0 - aS.x * 1.0)); vA = pow(1.0 - aS.x, 1.25) * smoothstep(0.02, 0.15, T.x) * (1.0 - smoothstep(1.0, 1.0 + back, T.x)) * step(0.0, t); vS = aS.y; vC = uFc[i]; gl_Position = projectionMatrix * viewMatrix * vec4(p + S * aS.y * w * 1.8, 1.0); }`;
const TAIL_F = 'precision highp float; uniform float uGain; varying float vA, vS; varying vec3 vC; void main(){ float m = exp(-vS * vS * 7.0); gl_FragColor = vec4(mix(vC, vec3(1.0), 0.4 * m * vA) * m * vA * (2.2 * uGain + 0.7), min(0.6, vA * m * 0.4)); }';
// what it gathers before it goes, and what falls out of it on the way
const BITS_V = `attribute vec4 iB; ${WAY} uniform vec2 uTan, uRes; uniform vec3 uFc[${FLIGHTS}]; varying vec2 q; varying vec4 c; void main(){ q = position.xy; int i = int(iB.x); vec4 T = uFt[i]; float h = iB.z, h2 = fract(h * 7.31), h3 = fract(h * 13.7), a = 0.0, sz = 0.05; vec3 p = vec3(0.0); if (T.z > 0.5) { vec3 r = uE * (h * 2.0 - 1.0) + uN * (h2 * 2.0 - 1.0);
  if (iB.y < 0.5) { float f = clamp((T.x - h3 * 0.10) / 0.2, 0.0, 1.0), k = 1.0 - f * f; p = way(i, T.x) + r * (1.9 * k) + uUp * ((h3 - 0.6) * 1.6 * k) + cross(uUp, r) * (k * sin(f * 3.0)); a = smoothstep(0.0, 0.25, f) * (1.0 - smoothstep(0.92, 1.0, f)); }
  else { float b = 0.14 + 0.82 * h, f = (T.x - b) / (0.22 + 0.2 * h3); if (f > 0.0 && f < 1.0) { p = way(i, b) + r * (0.25 + 0.03 * T.y) * f - uUp * f * f * (1.2 + T.y * 0.05); a = (1.0 - f) * (1.0 - f) * (0.6 + 0.4 * sin(f * 30.0 + h * 50.0)); sz = 0.04 + 0.05 * h2; } } }
  if (a <= 0.0) { gl_Position = vec4(0.0, 0.0, 3.0, 1.0); return; } vec3 w = (modelMatrix * vec4(p, 1.0)).xyz; float D = length(w), px = D * uTan.y / uRes.y * 2.0; sz = max(sz, px * 0.9); c = vec4(uFc[i], a); vec3 F = w / D, R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)); gl_Position = projectionMatrix * viewMatrix * vec4(w + (R * q.x + cross(F, R) * q.y) * sz * 2.0, 1.0); }`;
const BITS_F = 'precision highp float; uniform float uGain; varying vec2 q; varying vec4 c; void main(){ float r = dot(q, q); if (r > 1.0) discard; gl_FragColor = vec4(c.rgb * c.a * (exp(-r * 9.0) * 1.7) * uGain, 0.0); }';
// lights in the grass. Runners go in packs that bunch and string out; where one has passed the grass keeps a little light.
// iB: thread, 0 runner | 1 ember, which one, a number of its own. uT: how much, length, where the walker is, age. uV: speed, seconds between packs
const RUN_V = `attribute vec4 iB; uniform sampler2D tWay; uniform vec4 uT[${THREADS}]; uniform vec2 uV[${THREADS}]; uniform vec3 uTc[${THREADS}], uUp; uniform float uTime, uSigma; uniform vec4 uMist; uniform vec2 uTan, uRes; varying vec2 q; varying vec4 c; varying vec2 k;
vec4 at(int i, float f){ f = clamp(f, 0.0, 1.0) * ${(PTS - 1).toFixed(1)}; int a = min(int(f), ${PTS - 2}); return mix(texelFetch(tWay, ivec2(a, i), 0), texelFetch(tWay, ivec2(a + 1, i), 0), f - float(a)); }
void main(){ q = position.xy; int i = int(iB.x); vec4 T = uT[i]; vec2 V = uV[i]; float h = iB.w, len = T.y, age = T.w, s = -1.0, a = 0.0, sz = 0.1, up = 0.0, side = 0.0;
  if (T.x > 0.003) { if (iB.y < 0.5) { float g = floor(iB.z / 14.0), j = iB.z - g * 14.0, e = floor(age / V.y) - g; if (e >= 0.0) { float hd = (age - e * V.y) * V.x, st = 0.5 + 0.5 * sin(hd * 0.21 + e * 1.7); s = hd - (0.10 * j + 0.055 * j * j) * (0.45 + 1.15 * st) * clamp(V.x / 16.0, 0.5, 1.6); a = (j < 0.5 ? 1.5 : 1.0) * exp(-j * 0.17); sz = j < 0.5 ? 0.21 : 0.155 - j * 0.005; up = 0.10 + 0.13 * sin(s * 0.9 + e + j * 0.3); side = sin(s * 0.33 + e * 2.0) * 0.28 + (h - 0.5) * 0.05 * j; } }
    else { s = (iB.z + h) * 1.9; float ago = age - s / V.x; if (ago > 0.0) { ago = mod(ago, V.y); a = 0.85 * exp(-ago * 1.7) * (0.75 + 0.25 * sin(uTime * 8.0 + h * 60.0)); } sz = 0.08 + 0.05 * fract(h * 9.7); side = (fract(h * 5.3) - 0.5) * 1.3; up = -0.12 + 0.25 * fract(h * 3.1); }
    a *= T.x * smoothstep(T.z - 0.6, T.z + 1.2, s) * (1.0 - smoothstep(len - 1.2, len, s)); }
  if (a < 0.004 || s < 0.0 || s > len) { gl_Position = vec4(0.0, 0.0, 3.0, 1.0); return; } vec4 P = at(i, s / len), Q = at(i, s / len + 0.01); a *= step(0.99, P.w); vec3 d = normalize(Q.xyz - P.xyz + 1e-5), w = (modelMatrix * vec4(P.xyz + uUp * up + normalize(cross(uUp, d)) * side, 1.0)).xyz; float D = length(w), px = D * uTan.y / uRes.y * 2.0, z = max(sz, px * 1.15); a *= exp(-D * (uSigma + uMist.x * 0.2) * 0.5) * (0.4 + 0.6 * smoothstep(0.3, 2.0, D)); c = vec4(uTc[i], a); k = vec2(D, z); vec3 F = w / D, R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)); gl_Position = projectionMatrix * viewMatrix * vec4(w + (R * q.x + cross(F, R) * q.y) * z * 6.0, 1.0); }`;
const RUN_F = 'precision highp float; uniform highp sampler2D tScene; uniform float uGain, uDay; varying vec2 q; varying vec4 c; varying vec2 k; void main(){ float r = dot(q, q); if (r > 1.0) discard; float D = abs(texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).a) * 100.0, e = D - k.x, v = 0.72 * smoothstep(-4.5, -0.8, e) + 0.28 * smoothstep(-0.8, -0.1, e), n = exp(-abs(e) * 1.1), core = exp(-r * 75.0) * v, soft = exp(-r * 6.0) * (1.0 - r) * (0.10 + 0.24 * n) * v; gl_FragColor = vec4((mix(c.rgb, vec3(1.0), 0.4 * core) * core * 2.4 + c.rgb * soft) * c.a * uGain * (1.0 + 0.9 * uDay), min(0.75, (core * 0.9 + soft * 1.5) * c.a) * uDay); }';
// upright light, thin whatever the distance; bent, it goes off toward a star. aS.x < 0: the place it stands on, seen from far
const BEAM_V = `attribute vec2 aS; uniform vec3 uUp, uDir; uniform float uBend, uLen, uSigma; uniform vec2 uTan, uRes; varying float vT, vS, vA; vec3 go(float t){ vec3 a = uUp * (uLen * t * t); float L = min(uLen, 5000.0); vec3 P1 = uUp * 55.0, P2 = P1 + uDir * 90.0, b; if (t < 0.45) { float u = t / 0.45; b = P1 * (2.0 * u * (1.0 - u)) + P2 * (u * u); } else { float u = (t - 0.45) / 0.55; b = P2 + uDir * (L * u * u + 160.0 * u); } return mix(a, b, uBend); }
void main(){ vT = aS.x; vS = aS.y; if (aS.x < -0.5) { vec3 p = modelMatrix[3].xyz; float D = length(p), px = D * uTan.y / uRes.y * 2.0; vec3 F = p / D, R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)); vA = smoothstep(500.0, 3000.0, D) * (1.0 + 1.5 * smoothstep(4000.0, 30000.0, D)); vec2 e = vec2(aS.y, aS.x < -1.5 ? 1.0 : -1.0); vT = -e.y - 2.0; gl_Position = projectionMatrix * viewMatrix * vec4(p + (R * e.x + cross(F, R) * e.y) * px * 3.8 - F * min(60.0, D * 0.01), 1.0); return; }
  vec3 p = modelMatrix[3].xyz + go(aS.x), d = go(aS.x + 0.01) - go(max(0.0, aS.x - 0.01)); float D = length(p), px = D * uTan.y / uRes.y * 2.0, w = max(0.16 + 0.9 * aS.x * aS.x, px * 0.9); vec3 S = cross(d, p); S /= max(length(S), 1e-4); vA = max(0.4, exp(-min(D, 2500.0) * uSigma * 0.5)) * (1.0 + 1.8 * smoothstep(150.0, 1500.0, D) + 2.2 * smoothstep(4000.0, 30000.0, D)); gl_Position = projectionMatrix * viewMatrix * vec4(p + S * aS.y * w * 2.0, 1.0); }`;
const BEAM_F = 'precision highp float; uniform vec3 uMix; uniform float uK, uTime, uGain, uBend; varying float vT, vS, vA; void main(){ float a; if (vT < -0.5) { float y = -vT - 2.0, r = vS * vS + y * y; a = exp(-r * 5.0) * 0.8 * (0.8 + 0.2 * sin(uTime * 1.1)); } else { float run = pow(0.5 + 0.5 * sin(vT * 26.0 - uTime * (1.1 + uBend * 1.4)), 6.0); a = (exp(-vS * vS * 9.0) * 0.62 + exp(-vS * vS * 2.2) * (1.0 - vS * vS) * 0.13) * pow(1.0 - vT, 1.35) * (0.55 + 0.55 * run) * smoothstep(0.0, 0.03, vT); } a *= vA * uK; if (a < 0.002) discard; gl_FragColor = vec4(uMix * a * uGain, a * 0.18); }';

const OVER = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, V3 = (a = [0, 0, 0]) => ({ value: new THREE.Vector3(...a) }), F1 = (value = 0) => ({ value }), many = (n, f) => ({ value: Array.from({ length: n }, f) }), vec = () => new THREE.Vector3(), vec4 = () => new THREE.Vector4();
const attr = (g, n, a, s, inst) => g.setAttribute(n, new (inst ? THREE.InstancedBufferAttribute : THREE.BufferAttribute)(new Float32Array(a), s));
const ribbon = (g, n) => { const S = [], I = []; for (let i = 0; i <= n; i++) { S.push(i / n, -1, i / n, 1); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } attr(g, 'aS', S, 2); attr(g, 'position', new Array((n + 1) * 6).fill(0), 3); g.setIndex(I); return S.length / 2; };
const quads = () => { const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); return g; };

export class GateLook {
  constructor({ stage, terra, world }) {
    this.stage = stage; this.terra = terra; this.world = world; this.base = null; this.F = null; this.s = 1; this.half = 1; this.solids = []; this.light = null; this._l = { pos: [0, 0, 0], radius: 14, color: [0, 0, 0] }; this.lit = [0, 0, 0]; this.lampNow = [0, 0, 0]; this.pulse = [0, 0, 0]; this.color = [COLD, COLD, COLD]; this.casting = false; this.told = false; this.mixTo = COLD.slice(); this.mixNow = COLD.slice();
    this.k = { beam: 0, beamTo: 0, bend: 0, bendTo: 0 }; this._p = [0, 0, 0]; this._q = [0, 0, 0]; this._d = [0, 0, 0]; this._v = [0, 0, 0]; this.fw = { up: [0, 1, 0], e: [1, 0, 0], n: [0, 0, 1] };
    const S = this.S = { uTime: U.uTime, uGain: F1(1), uOn: F1(0), uSide: F1(1), uRef: F1(0.2), uOpen: F1(0), uGap: { value: new THREE.Vector2() }, uLeaf: { value: new THREE.Vector2(1, 0) }, uHeart: V3([0, 1.5, -52]), uWarm: V3(mix(INK.warm, world.pal.accent, 0.3)), uMix: V3(COLD), tScene: A.tScene, tNoise: U.tNoise, uTan: A.uTan, uRes: A.uRes, uSigma: A.uSigma, uMist: A.uMist };
    const mat = (vertexShader, fragmentShader, uniforms = {}, o = {}) => new THREE.ShaderMaterial({ name: 'gate', ...OVER, uniforms: { ...S, ...uniforms }, vertexShader, fragmentShader, ...o }), mesh = (g, m, order) => { const x = fx(new THREE.Mesh(g, m), order); x.frustumCulled = false; x.visible = false; return x; };
    // the opening and the gap; the light that falls out
    { const g = new THREE.BufferGeometry(), y0 = SILL, y1 = TOP - 0.04, P = [-W, y0, -0.1, W, y0, -0.1, W, y1, -0.1, -W, y1, -0.1], I = [0, 1, 2, 0, 2, 3], K = [0, 0, 0, 0]; for (let i = 0; i <= 8; i++) { const y = lerp(y0, y1, i / 8), n = 4 + i * 2; P.push(-1, y, 0, 1, y, 0); K.push(1, 1); if (i < 8) I.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); } attr(g, 'position', P, 3); attr(g, 'aK', K, 1); g.setIndex(I); this.way = mesh(g, mat(DOOR_V, DOOR_F), 2); }
    this.spill = mesh(new THREE.BoxGeometry(16, 11, 26).translate(0, 1.5, 0), mat(SPILL_V, SPILL_F, {}, { side: THREE.BackSide, depthTest: false, blendDst: THREE.OneFactor }), 1); this.root = new THREE.Group(); this.root.visible = false; this.hinge = new THREE.Group(); this.hinge.position.set(...HINGE); this.root.add(this.hinge, this.way, this.spill);
    // stone and leaf: one material each, the same but for where the lamps are as each sees them
    const stone = (grain) => stoneMat(world, { grain, fine: 2.2, moss: 0.7, doubleSide: true, extra: STONE, uniforms: { uOn: S.uOn, uGainK: S.uGain, uMix: S.uMix, uDoor: F1(0), uDP: V3([0, 2.2, 0]), uLP: { value: [0, 1, 2].map((i) => new THREE.Vector3((i - 1) * LX, LY, 0)) }, uLC: many(3, vec), uLamp: V3() } }); this.ms = stone(0.85); this.ml = stone(0.5); for (const k of ['uLC', 'uLamp', 'uDoor']) this.ml.uniforms[k] = this.ms.uniforms[k];
    // lights that fly
    const Fu = this.Fu = { uFa: many(3, vec), uFb: many(3, vec), uFc: many(3, vec), uFt: many(3, vec4), uUp: V3([0, 1, 0]), uE: V3([1, 0, 0]), uN: V3([0, 0, 1]) }; this.flights = [0, 1, 2].map(() => ({ on: false, t: 0, h: 1, i: 0, color: COLD, landed: false }));
    { const g = new THREE.InstancedBufferGeometry(); ribbon(g, SEG); attr(g, 'iI', [0, 1, 2], 1, true); g.instanceCount = 3; this.tail = mesh(g, mat(TAIL_V, TAIL_F, Fu), 6); const b = quads(), B = []; for (let i = 0; i < FLIGHTS; i++) for (let j = 0; j < 74; j++) B.push(i, j < 22 ? 0 : 1, unit(hash3(i, j, 0x7a1)), 0); attr(b, 'iB', B, 4, true); b.instanceCount = B.length / 4; this.bits = mesh(b, mat(BITS_V, BITS_F, Fu, { blendDst: THREE.OneFactor }), 7); }
    // lights in the grass
    this.ways = new Float32Array(PTS * THREADS * 4); this.tWay = new THREE.DataTexture(this.ways, PTS, THREADS, THREE.RGBAFormat, THREE.FloatType); this.tWay.minFilter = this.tWay.magFilter = THREE.NearestFilter; this.org = [0, 0, 0]; this.lines = Array.from({ length: THREADS }, (_, i) => ({ i, on: false, k: 0, laid: 0, len: 1, age: 0, s0: 0, again: false, from: [0, 0, 0], to: [0, 0, 0], dir: [1, 0, 0], side: [0, 0, 1], h: 0, bow: 0 })); this.left = 0;
    const Tu = this.Tu = { tWay: { value: this.tWay }, uT: many(THREADS, vec4), uV: many(THREADS, () => new THREE.Vector2(10, 1.5)), uTc: many(THREADS, vec), uUp: V3([0, 1, 0]), uDay: F1(1) };
    { const g = quads(), B = []; for (let i = 0; i < THREADS; i++) { for (let j = 0; j < 14 * 9; j++) B.push(i, 0, j, unit(hash3(i, j, 0x3e))); for (let j = 0; j < 212; j++) B.push(i, 1, j, unit(hash3(i, j, 0x9d))); } attr(g, 'iB', B, 4, true); g.instanceCount = B.length / 4; this.run = mesh(g, mat(RUN_V, RUN_F, Tu, { depthTest: false }), 5); }
    // the upright light
    { const g = new THREE.BufferGeometry(), n = ribbon(g, 64), S2 = [...g.attributes.aS.array, -1, -1, -1, 1, -2, -1, -2, 1]; attr(g, 'aS', S2, 2); attr(g, 'position', new Array(S2.length / 2 * 3).fill(0), 3); g.setIndex([...g.index.array, n, n + 1, n + 2, n + 1, n + 3, n + 2]); this.Bu = { uUp: V3([0, 1, 0]), uDir: V3([0, 1, 0]), uBend: F1(0), uLen: F1(1000), uK: F1(0) }; this.ray = mesh(g, mat(BEAM_V, BEAM_F, this.Bu), 3); this.top = [0, 0, 0]; }
    this.glows = null;
  }
  // put it up. Everything it is made of is made here, once for a place and its lamps
  stand({ base, F, lamps, lit = [false, false, false], open = false, size = 1 }) {
    this._down(); const s = this.s = size; this.half = (W + 0.08) * s; this.base = [base[0], base[1], base[2]]; this.F = { x: [...F.x], y: [...F.y], z: [...F.z] }; this.lamps = lamps; this.openAt = open ? 1 : 0; this.told = false;
    for (let i = 0; i < 3; i++) { this.lit[i] = lit[i] || open ? 1 : 0; this.lampNow[i] = this.lit[i]; this.pulse[i] = 0; this._paint(i, colorOf(lamps[i])); } this._blend(); for (let i = 0; i < 3; i++) this.mixNow[i] = this.mixTo[i];
    const h = this.terra ? patchOf(this.terra, this.base, this.F, 7 * s, 11) : null; if (h && s !== 1) { h.half /= s; for (let i = 0; i < h.y.length; i++) h.y[i] /= s; }
    const turn = this.turn = (this.turn || 0) + 1; this.warm = 0; this.ready = build('./gate.js', 'buildGate', [{ seed: hash3(this.world.seed ?? 1, 0x6a, 0x7e), h, lamps: lamps.map((l) => ({ kind: l.kind, tone: l.tone, want: l.want })) }, this.world]).then((M) => {      // off the main thread: a tenth of a second nobody should feel
      if (this.turn !== turn || !this.base) { M.frame.dispose(); M.leaf.dispose(); return false; } this.triangles = (M.frame.index.count + M.leaf.index.count) / 3; this.frame = new THREE.Mesh(M.frame, this.ms); this.leaf = new THREE.Mesh(M.leaf, this.ml); this.root.add(this.frame); this.hinge.add(this.leaf); this.warm = 2; return true;
    });
    setFrame(this.root, this.F); this.root.scale.setScalar(s); this.root.visible = false; this.stage.add(this.root, this.base);
    this.solids = [{ x: -(W + 0.42), z: 0, w: 0.84, d: 0.9, yaw: 0, y0: -2, y1: TOP }, { x: W + 0.42, z: 0, w: 0.84, d: 0.9, yaw: 0, y0: -2, y1: TOP }, { x: 0, z: 0, w: LEAF, d: 0.14, yaw: 0, y0: 0, y1: TOP, leaf: true }].map((o) => { for (const k of ['x', 'z', 'w', 'd', 'y0', 'y1']) o[k] *= s; return o; });
    const y = this.F.y, L = this.fw; for (let i = 0; i < 3; i++) { L.up[i] = y[i]; L.e[i] = this.F.x[i]; L.n[i] = this.F.z[i]; } for (const u of [this.Fu, this.Tu, this.Bu]) u.uUp.value.set(...y); this.Fu.uE.value.set(...this.F.x); this.Fu.uN.value.set(...this.F.z);
    toWorld(this.F, this.base, [0, LY * s, 0], this.top); this.stage.add(this.tail, this.base); this.stage.add(this.bits, this.base); this.stage.add(this.run, this.org); this.stage.add(this.ray, this.top); this.glows = new Glows(this.stage, 14, { night: false }); this.glows.end(); this._swing(this.openAt); return this;
  }
  _down() { if (!this.base) return; this._cast(false); this.casting = false; for (const m of [this.frame, this.leaf]) if (m) { m.parent.remove(m); m.geometry.dispose(); } this.frame = this.leaf = null; this.turn++; for (const m of [this.root, this.tail, this.bits, this.run, this.ray]) this.stage.remove(m); this.glows.dispose(); this.glows = null; for (const f of this.flights) f.on = false; for (const l of this.lines) { l.on = false; l.k = 0; } this.tail.visible = this.bits.visible = this.run.visible = this.ray.visible = this.root.visible = false; this.left = 0; this.k.beam = this.k.bend = 0; this.base = null; this.light = null; }
  _cast(on) { if (!this.frame) return; if (on === this.casting) return; this.casting = on; cast(this.frame, on); cast(this.leaf, on); }
  lampAt(i, out = [0, 0, 0]) { const s = this.s, v = this._v; v[0] = (i - 1) * LX * s; v[1] = LY * s; v[2] = 0; return toWorld(this.F, this.base, v, out); }

  // ---------------------------------------------------------------- colours
  _paint(i, c) { this.color[i] = c; this.ms.uniforms.uLC.value[i].set(c[0], c[1], c[2]); }
  set(i, tone) { if (!this.base) return; if (tone !== undefined && tone !== null) this._paint(i, toneColor(tone)); this.lit[i] = 1; this.lampNow[i] = Math.max(this.lampNow[i], 0.6); this.pulse[i] = Math.max(this.pulse[i], 0.35); this._blend(); }
  mix(c) { this.told = !!c; if (c) this._aimMix(c[0], c[1], c[2]); else this._blend(); }
  _aimMix(r, g, b) { [r, g, b] = shift([r, g, b], { c: 1.45 }); const k = 1 / Math.max(r, g, b, 1e-3), M = this.mixTo; M[0] = lerp(r * k, COLD[0], 0.18); M[1] = lerp(g * k, COLD[1], 0.18); M[2] = lerp(b * k, COLD[2], 0.18); }      // as light: its hue at full, a little of the cold left in it
  _blend() { if (this.told) return; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < 3; i++) if (this.lit[i]) { const c = this.color[i]; r += c[0]; g += c[1]; b += c[2]; n++; } if (n) this._aimMix(r / n, g / n, b / n); else for (let i = 0; i < 3; i++) this.mixTo[i] = COLD[i]; }

  _swing(open) {                                                   // the leaf at `open`: its angle, its gap, where it stands in the way, how it sees the lamps
    const e = open * open * (3 - 2 * open), a = AJAR + (WIDE - AJAR) * e, c = Math.cos(a), n = Math.sin(a), S = this.S, u = this.ml.uniforms, s = this.s; this.angle = a; this.hinge.rotation.y = -a; S.uLeaf.value.set(c, n); S.uGap.value.set(W - 0.03, HINGE[2] + 0.05 + 0.5 * n * LEAF * (1 - e)); S.uOpen.value = open;
    const at = (v, x, y, z) => { const dx = x - HINGE[0], dz = z - HINGE[2]; v.set(dx * c + dz * n, y, -dx * n + dz * c); }; for (let i = 0; i < 3; i++) at(u.uLP.value[i], (i - 1) * LX, LY, 0); at(u.uDP.value, 0, 2.2, 0);
    const L = this.solids[2]; L.x = (HINGE[0] + c * LEAF / 2) * s; L.z = (HINGE[2] + n * LEAF / 2) * s; L.yaw = -a;
  }

  // ---------------------------------------------------------------- lights that fly
  fly(i, from, tone) {
    if (!this.base) return; let f = null; for (const q of this.flights) if (q.on && q.i === i) f = q; if (!f) f = this.flights.find((q) => !q.on); if (!f) f = this.flights[0]; const n = this.flights.indexOf(f), a = this.Fu.uFa.value[n], b = this.Fu.uFb.value[n], c = tone === undefined || tone === null ? this.color[i] : toneColor(tone), B = this.base, p = this.lampAt(i, this._p);
    a.set(from[0] - B[0], from[1] - B[1], from[2] - B[2]); b.set(p[0] - B[0], p[1] - B[1], p[2] - B[2]); const d = a.distanceTo(b); f.on = true; f.landed = false; f.i = i; f.t = 0; f.color = c; f.h = clamp(d * 0.3, 3.2, 80); this.Fu.uFc.value[n].set(c[0], c[1], c[2]);
  }
  _way(n, t, o) {                                                  // as WAY does it, for the head of the light
    t = clamp(t, 0, 1); const A0 = this.Fu.uFa.value[n], B = this.Fu.uFb.value[n], L = this.fw, h = this.flights[n].h, a = smooth(0, 0.26, t), x = clamp((t - 0.17) / 0.83, 0, 1), e = x * x * (3 - 2 * x), u = 1 - e, g = Math.sin(Math.PI * Math.min(1, t / 0.3)) * 0.22, c = Math.cos(t * 34) * g, s = Math.sin(t * 34) * g, k0 = u * u * u, k1 = 3 * u * u * e, k2 = 3 * u * e * e, k3 = e * e * e;
    for (let i = 0; i < 3; i++) { const b = B.getComponent(i), p0 = A0.getComponent(i) + L.up[i] * 1.7 * a; o[i] = this.base[i] + p0 * k0 + (lerp(p0, b, 0.22) + L.up[i] * h * 1.2) * k1 + (lerp(p0, b, 0.86) + L.up[i] * h * 1.25) * k2 + b * k3 + L.e[i] * c + L.n[i] * s; } return o;
  }
  _flying(dt, G, gain, E) {
    const V = this.Fu.uFt.value; for (let n = 0; n < FLIGHTS; n++) {
      const f = this.flights[n]; if (!f.on) { V[n].z = 0; continue; } f.t += dt / FLY; if (f.t >= 1 && !f.landed) { f.landed = true; this._paint(f.i, f.color); this.lit[f.i] = 1; this.pulse[f.i] = 1; this._blend(); } if (f.t > 1.4) f.on = false; V[n].set(f.t, f.h, f.on ? 1 : 0, 0);
      if (f.t < 1) { const q = this._way(n, f.t, this._q), d = Math.hypot(q[0] - E[0], q[1] - E[1], q[2] - E[2]), g = smooth(0, 0.24, f.t), z = Math.max(0.55 + 0.75 * g, d * 0.028); G.add(q, f.color, z, 3.2 * g * gain); G.add(q, f.color, z * 3.2, 0.8 * g * gain); }
    }
  }

  // ---------------------------------------------------------------- lights in the grass
  threads(from, targets, secs = 12) {
    if (!this.base) return; this.left = secs; for (let i = 0; i < 3; i++) this.org[i] = from[i]; this.ways.fill(0); this.tWay.needsUpdate = true;
    for (let i = 0; i < THREADS; i++) { const l = this.lines[i], T = targets[i]; l.on = !!T; l.k = 0; l.again = false; if (!T) continue; for (let c = 0; c < 3; c++) l.to[c] = T.pos[c]; const c = T.color || COLD; this.Tu.uTc.value[i].set(c[0], c[1], c[2]); l.h = i * 2.1 + 0.4; this._aim(l, from); } for (const l of this.lines) if (l.on) { this._part(l); l.age = -0.13 * l.i; }
  }
  _aim(l, p) {                                                     // begin a way at p
    const d = this._d, u = this._q, r = Math.hypot(p[0], p[1], p[2]) || 1; let k = 0; for (let i = 0; i < 3; i++) { l.from[i] = p[i]; u[i] = p[i] / r; d[i] = l.to[i] - p[i]; } for (let i = 0; i < 3; i++) k += d[i] * u[i]; for (let i = 0; i < 3; i++) d[i] -= u[i] * k; const n = Math.hypot(d[0], d[1], d[2]) || 1e-3; l.len = Math.max(1, n); for (let i = 0; i < 3; i++) l.dir[i] = d[i] / n; const e = l.dir, s = l.side; s[0] = u[1] * e[2] - u[2] * e[1]; s[1] = u[2] * e[0] - u[0] * e[2]; s[2] = u[0] * e[1] - u[1] * e[0]; l.laid = 0; l.s0 = 0; l.age = 0; l.again = false; const V = this.Tu.uV.value[l.i]; V.set(clamp(l.len / 3.2, 7, 36), clamp(1.15 + l.len / 260, 1.2, 2.1)); for (let i = 0; i < PTS; i++) this.ways[(l.i * PTS + i) * 4 + 3] = 0;
  }
  _part(l) {                                                       // ways that go nearly the same way bow apart, so that one can choose
    let b = 0; for (const o of this.lines) { if (o === l || !o.on) continue; const x = l.dir[0] * o.dir[0] + l.dir[1] * o.dir[1] + l.dir[2] * o.dir[2], y = l.dir[0] * o.side[0] + l.dir[1] * o.side[1] + l.dir[2] * o.side[2], a = Math.atan2(y, x), g = Math.abs(a); if (g < 0.5) b += (g < 0.01 ? (l.i > o.i ? 1 : -1) : Math.sign(a)) * (0.5 - g); } l.bow = clamp(b * 0.42, -0.34, 0.34) * Math.min(l.len, 60);
  }
  _lay(l, n) {                                                     // the next n points of it, on the ground
    const p = this._d, T = this.terra, Q = this.ways; for (; n > 0 && l.laid < PTS; n--) { const j = l.laid++, f = j / (PTS - 1), x = f * l.len, w = Math.sin(f * Math.PI) * Math.min(3.2, l.len * 0.035) * (Math.sin(x / 17 + l.h) + 0.6 * Math.sin(x / 7.3 + l.h * 2)) + l.bow * Math.sin(Math.PI * Math.pow(f, 0.6)); for (let i = 0; i < 3; i++) p[i] = l.from[i] + (l.to[i] - l.from[i]) * f + l.side[i] * w; const r = Math.hypot(p[0], p[1], p[2]) || 1; p[0] /= r; p[1] /= r; p[2] /= r; const k = T.R + Math.max(T.alt(p), T.sea ?? -1e9) + 0.3, o = (l.i * PTS + j) * 4; for (let i = 0; i < 3; i++) Q[o + i] = p[i] * k - this.org[i]; Q[o + 3] = 1; } this.tWay.needsUpdate = true; return n;
  }
  _threads(dt, p) {
    if (this.left > 0) this.left -= dt; const T = this.Tu; let any = false, room = 44;
    for (const l of this.lines) {
      const V = T.uT.value[l.i]; if (!l.on) { V.x = 0; continue; } let a = 0, b = 0, q = 0; for (let i = 0; i < 3; i++) { const e = p[i] - l.from[i], g = p[i] - l.to[i]; a += e * l.dir[i]; b += e * l.side[i]; q += g * g; } q = Math.sqrt(q); l.s0 = clamp(a, 0, l.len);
      if (!l.again && q > 14 && (Math.abs(b) > 7 + Math.abs(l.bow) + l.len * 0.03 || a < -6)) l.again = true;                  // gone another way: it starts again at the feet
      if (l.again && l.k < 0.03) { this._aim(l, p); this._part(l); } if (l.laid < PTS && room > 0) { const n = Math.min(room, 15); room -= n - this._lay(l, n); }
      const want = l.again ? 0 : smooth(0, 1.6, this.left) * smooth(4, 13, q); l.k = damp(l.k, want, l.again ? 7 : 3.5, dt); l.age += dt; if (this.left <= 0 && l.k < 0.01) l.on = false; V.set(l.k, l.len, l.s0, l.age); any = true;
    }
    this.run.visible = any;
  }

  toward(pos) { const h = this.S.uHeart.value; if (!pos || !this.base) { h.set(0, 1.5, -52); return; } toLocal(this.F, this.base, pos, this._p); h.set(this._p[0], this._p[1], this._p[2]).divideScalar(this.s); }
  beam(k) { this.k.beamTo = clamp(k, 0, 1); }
  point(dir) { this.k.bendTo = dir ? 1 : 0; if (dir) { const u = this.fw.up, X = dir.x !== undefined, a = X ? dir.x : dir[0], b = X ? dir.y : dir[1], c = X ? dir.z : dir[2], lift = Math.max(0, 0.14 - (a * u[0] + b * u[1] + c * u[2])), x = a + u[0] * lift, y = b + u[1] * lift, z = c + u[2] * lift, l = Math.hypot(x, y, z) || 1; this.Bu.uDir.value.set(x / l, y / l, z / l); } }      // never into the ground

  update(dt, t, player, { shown = 1, open = 0, other = 0 } = {}) {
    if (!this.base) return; const K = this.k, S = this.S, p = player.pos, on = clamp(shown, 0, 1), E = this.stage.eye, B = this.base; K.beam = damp(K.beam, K.beamTo, 1.6, dt); if (Math.abs(K.beam - K.beamTo) < 1e-3) K.beam = K.beamTo; K.bend = damp(K.bend, K.bendTo, 0.9, dt); if (Math.abs(K.bend - K.bendTo) < 1e-3) K.bend = K.bendTo;
    let flying = false, threaded = false; for (const f of this.flights) if (f.on) flying = true; for (const l of this.lines) if (l.on) threaded = true; const rayed = K.beam > 0.004 || K.bend > 0.004;
    if (this.root.visible !== on > 0.004) this.root.visible = on > 0.004; this._cast(on > 0.62); if (!threaded) this.run.visible = false; this.ray.visible = rayed; this.tail.visible = this.bits.visible = flying;
    if (this.warm > 0) { this._warm(on); if (on <= 0.004) return; } else if (on <= 0.004 && !flying && !threaded && !rayed) { this.light = null; if (this.glows.n) this.glows.begin(B).end(); return; }
    const hor = U.uHorCol.value.y + U.uSkyCol.value.y, sun = U.uSunCol.value.y, gain = clamp(0.3 + hor * 0.8 + sun * 0.09, 0.3, 2.6), dist = Math.hypot(E[0] - B[0], E[1] - B[1], E[2] - B[2]), M = this.mixNow; for (let i = 0; i < 3; i++) M[i] = damp(M[i], this.mixTo[i], 1.4, dt); S.uMix.value.set(M[0], M[1], M[2]);      // as bright as the day it is seen in
    S.uGain.value = gain; S.uRef.value = 0.012 + hor * 0.07 + sun * 0.02; S.uOn.value = on; S.uSide.value = other > 0.5 ? -1 : 1; if (this.openAt !== open) { this.openAt = open; this._swing(clamp(open, 0, 1)); }
    const doorish = smooth(0.02, 0.5, open); this.ms.uniforms.uDoor.value = on * (0.10 + 0.9 * doorish); this.way.visible = on > 0.02; this.spill.visible = on > 0.02 && dist < 260;
    const G = this.glows.begin(p); if (flying) this._flying(dt, G, gain, E); if (threaded) { this.Tu.uDay.value = clamp(gain * 0.55, 0, 1); this._threads(dt, p); }
    // the lamps
    const L = this.ms.uniforms.uLamp.value; let sum = 0, r = 0, g = 0, b = 0; for (let i = 0; i < 3; i++) { this.lampNow[i] = this.pulse[i] > 0.9 ? 1 : damp(this.lampNow[i], this.lit[i], 5, dt); this.pulse[i] = damp(this.pulse[i], 0, 1.7, dt); const w = this.lampNow[i] * (1 + 1.7 * this.pulse[i]) * on; L.setComponent(i, w); if (w > 0.01) { const q = this.lampAt(i, this._p), c = this.color[i]; G.add(q, c, (1.15 + 2.6 * this.pulse[i]) * this.s, 1.5 * w * gain); sum += w; r += c[0] * w; g += c[1] * w; b += c[2] * w; } }
    G.end();
    // what it gives to things near it: the lamps, and more than they, the open door
    const O = this._l, dk = doorish * 0.55 * on, lk = on * 0.34, all = dk + sum * lk; if (all > 0.01) { const v = this._v; v[0] = 0; v[1] = (2.0 * dk + 4.6 * sum * lk) / all * this.s; v[2] = (1.7 * dk + 1.5 * sum * lk) / all * S.uSide.value * this.s; toWorld(this.F, B, v, O.pos); O.color[0] = (M[0] * dk + r * lk) * gain; O.color[1] = (M[1] * dk + g * lk) * gain; O.color[2] = (M[2] * dk + b * lk) * gain; O.radius = (10 + 8 * doorish) * this.s; this.light = O; } else this.light = null;
    if (rayed) { const Bu = this.Bu; Bu.uK.value = Math.max(K.beam, K.bend * 0.95); Bu.uBend.value = smooth(0, 1, K.bend); Bu.uLen.value = clamp(dist * 0.17, 700, 11000); }
  }
  // the first frames after it is made it is drawn once, too small to see, so that its shaders are ready before it is wanted
  _warm(on) { const last = --this.warm === 0, x = !last; if (on > 0.004) { this.warm = 0; this.root.scale.setScalar(this.s); return; } this.root.scale.setScalar(last ? this.s : 1e-4); this.S.uOn.value = 0; this.frame.frustumCulled = this.leaf.frustumCulled = last; this.root.visible = this.way.visible = this.spill.visible = x; for (const m of [this.tail, this.bits, this.run, this.ray]) m.visible = x; if (x) { this.Bu.uK.value = 0; for (const v of this.Fu.uFt.value) v.z = 0; for (const v of this.Tu.uT.value) v.x = 0; } this._cast(x); }
  dispose() { this._down(); for (const m of [this.way, this.spill, this.tail, this.bits, this.run, this.ray]) { m.geometry.dispose(); m.material.dispose(); } for (const m of [this.ms, this.ml]) { m.userData.sm?.dispose(); m.dispose(); } this.tWay.dispose(); }
}
