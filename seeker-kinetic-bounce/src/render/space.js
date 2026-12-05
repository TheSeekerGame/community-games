// What lies around the shaft: the Nothing. Stars in two depths, veils of dust and now and
// then a world, all sinking slowly, so that the shaft seems to rise. The shaft itself is a
// spire of rock whose flanks reach a little beyond the game's picture. Everything is quieter
// than the game, in whole pixels of the game's own size, and nothing here reads the run.
import { T } from '../tuning.js';
import { makeFb, col, mix, rect, pset, hash2 } from './fb.js';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];      // 4 × 4 ordered dither, 0 to 15
const dith = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const unit = (a, b) => hash2(a, b) / 4294967296;                            // 0 to 1, the same for the same input

// How fast each depth sinks, as a share of the drift: what is far moves least.
export const DEPTH = { dust: 0.1, worlds: 0.15, far: 0.25, moons: 0.35, near: 0.5 };

const SKY = ['#010202', '#0B0D13', '#0F0E16'];                              // from the upper edge to the lower
const STARS = [
  { depth: DEPTH.far, cell: 18, seed: 31, tones: ['#353E50', '#667389', '#C2C9C9'] },
  { depth: DEPTH.near, cell: 26, seed: 37, tones: ['#4F5D73', '#94A6B1', '#D6EDF5'] },
];
const SHARE = 0.25;                                                         // of the cells hold a star
const WORLD = ['#181C20', '#262B32', '#353E50'];                            // a great pale world, far off
const MOONS = [['#21252C', '#3E545B', '#8CA893'], ['#353B44', '#465B7D', '#7B92A9'], ['#353E50', '#667389', '#C4CED4']];
const LIGHT = [0.55, -0.83];                                                // every body is lit from the upper right
export const FLANK = 5 * T.MODULE;                                          // the widest a flank of the spire gets

export function makeSpace() { return { base: null, key: '' }; }

// Whether (x, y) belongs to a disc of radius r around (0, 0). The + r rounds it: without it a
// single pixel sticks out at each of the four ends, and a small moon looks like a square.
export const inDisc = (x, y, r) => x * x + y * y <= r * r + r;

// The dark behind everything, and the dust in it. It changes only when the dust has sunk
// another whole pixel, so it is kept between pictures.
function ground(sp, w, h, off) {
  const key = `${w}x${h}@${off}`;
  if (sp.key === key) return sp.base;
  const fb = sp.base && sp.base.w === w && sp.base.h === h ? sp.base : makeFb(w, h);
  const sky = SKY.map(col), haze = col('#1C1D22'), violet = mix(col('#0F0E16'), col('#654170'), 0.25);
  for (let y = 0; y < h; y++) {
    const s = y / Math.max(1, h - 1) * (sky.length - 1), i = Math.min(sky.length - 2, Math.floor(s)), k = (s - i) * 16;
    for (let x = 0; x < w; x++) fb.px[y * w + x] = dith(x, y) < k ? sky[i + 1] : sky[i];
  }
  // two slow waves laid over each other, sampled in blocks of four; blocks and dither travel with the dust
  for (let by = ((off % 4) + 4) % 4 - 4; by < h; by += 4) for (let bx = 0; bx < w; bx += 4) {
    const v = by - off, d = Math.sin((bx * 0.6 + v * 1.3) * 0.012 + 1.3) + Math.sin((bx - v) * 0.02) * 0.4;
    if (d <= 0.9) continue;
    for (let y = Math.max(0, by); y < Math.min(h, by + 4); y++) for (let x = bx; x < Math.min(w, bx + 4); x++) {
      if (d > 1.15 && dith(x + 2, y - off + 1) < (d - 1.15) * 30) fb.px[y * w + x] = violet;
      else if (dith(x, y - off) < (d - 0.9) * 26) fb.px[y * w + x] = haze;
    }
  }
  sp.base = fb; sp.key = key;
  return fb;
}

// An endless field of stars: every cell holds one or none, and the brightest have rays. A
// few of the near ones rest for a moment now and then.
function stars(fb, layer, off, frame) {
  const { cell, seed } = layer, tones = layer.tones.map(col);
  for (let cy = Math.floor(-off / cell); cy * cell + off < fb.h; cy++) for (let cx = 0; cx * cell < fb.w; cx++) {
    const h = hash2(cx * 7 + seed, cy), g = hash2(cy * 13 + seed, cx);
    if (h % 1000 >= SHARE * 1000) continue;
    const x = cx * cell + (h >>> 10) % cell, y = cy * cell + (h >>> 20) % cell + off, r = g % 1000;
    if (layer.depth === DEPTH.near && (g >>> 10) % 8 === 0 && Math.floor(frame / 6 + (g >>> 14)) % 5 === 0) continue;
    pset(fb, x, y, tones[r < 700 ? 0 : r < 950 ? 1 : 2]);
    if (r >= 985) { pset(fb, x - 1, y, tones[1]); pset(fb, x + 1, y, tones[1]); pset(fb, x, y - 1, tones[1]); pset(fb, x, y + 1, tones[1]); }
  }
}

// A lit ball: dark side, body and lit side, with soft bands across it. The dither hangs on
// the ball, so nothing shimmers while it sinks.
function ball(fb, cx, cy, r, tones, seed) {
  const [dark, body, lit] = tones.map(col);
  // only what lies inside the picture: a world is large and mostly out of sight
  for (let y = Math.max(-r, -cy); y <= Math.min(r, fb.h - 1 - cy); y++) for (let x = Math.max(-r, -cx); x <= Math.min(r, fb.w - 1 - cx); x++) {
    if (!inDisc(x, y, r)) continue;
    const v = (x * LIGHT[0] + y * LIGHT[1]) / r + Math.sin((y + Math.sin(x * 0.08 + seed) * 2) * 0.35 + seed) * 0.12;
    const d = dith(x + r, y + r);
    pset(fb, cx + x, cy + y, v > 0.55 || (v > 0.3 && d < (v - 0.3) * 64) ? lit : v > -0.1 || (v > -0.4 && d < (v + 0.4) * 53) ? body : dark);
  }
}

// Half of a thin ring: the half behind the ball is drawn before it, the half in front after.
function ring(fb, cx, cy, r, tone, front) {
  const rx = Math.round(r * 2.3), ry = Math.max(2, Math.round(r * 0.55));
  for (let a = 0; a < 720; a++) {
    const s = Math.sin(a * Math.PI / 360), x = Math.round(cx + Math.cos(a * Math.PI / 360) * rx), y = Math.round(cy + s * ry);
    if ((s >= 0) !== front || (a >> 2) % 5 === 0) continue;
    if (!front && inDisc(x - cx, y - cy, r)) continue;
    pset(fb, x, y, tone);
  }
}

// Worlds and moons stand beside the spire; its rock may hide a part of them. side is the
// width that is free on each side: with too little room there are none.
function bodies(fb, left, sunk) {
  const side = left - FLANK - 6, right = left + T.VIEW_W + FLANK + 6;
  if (side < 30) return;
  const place = (u, k, seed) => (hash2(k, seed) & 1 ? right + u * side : side - u * side);
  let off = Math.floor(sunk * DEPTH.worlds), cell = 900;
  for (let k = Math.floor((-120 - off) / cell); k * cell + off < fb.h + 120; k++) {
    if (unit(k, 51) > 0.8) continue;
    const r = 60 + Math.floor(unit(k, 52) * 50), cx = Math.round(place(unit(k, 53) * 1.1 - 0.2, k, 54)), cy = k * cell + Math.floor((0.2 + unit(k, 55) * 0.6) * cell) + off;
    ball(fb, cx, cy, r, WORLD, k);
    const rim = col('#4F5D73');                             // a thin light along the lit limb
    for (let a = -280; a <= 80; a++) pset(fb, Math.round(cx + Math.cos(a * Math.PI / 720) * r), Math.round(cy + Math.sin(a * Math.PI / 720) * r), rim);      // in quarter degrees: no gaps on the largest
  }
  off = Math.floor(sunk * DEPTH.moons); cell = 300;
  for (let k = Math.floor((-60 - off) / cell); k * cell + off < fb.h + 60; k++) {
    if (unit(k, 61) > 0.7) continue;
    const u = unit(k, 62), r = 3 + Math.floor(u * u * 14), tones = MOONS[hash2(k, 63) % MOONS.length];
    const cx = Math.round(place(0.1 + unit(k, 64) * 0.8, k, 65)), cy = k * cell + Math.floor((0.2 + unit(k, 66) * 0.6) * cell) + off;
    const ringed = r >= 9 && hash2(k, 67) % 3 === 0;
    if (ringed) ring(fb, cx, cy, r, col(tones[1]), false);
    ball(fb, cx, cy, r, tones, k + 7);
    if (ringed) ring(fb, cx, cy, r, col(tones[2]), true);
  }
}

// The spire: rock from the upper edge to the lower, with flanks in steps of the module that
// move with the far layer of the cave (a quarter of the camera's way).
function spire(fb, left, camTop) {
  const rock = col('#1C1D22'), rim = col('#2D2E33'), top = Math.floor(camTop / 4), M = T.MODULE;
  for (let y = 0; y < fb.h; y++) {
    const row = Math.floor((y + top) / M);
    const l = M * (1 + hash2(row >> 1, 41) % 3 + hash2(row >> 4, 42) % 3), r = M * (1 + hash2(row >> 1, 43) % 3 + hash2(row >> 4, 44) % 3);
    rect(fb, left - l, y, l + T.VIEW_W + r, 1, rock);
    pset(fb, left - l, y, rim); pset(fb, left + T.VIEW_W + r - 1, y, rim);
  }
}

// Draws the whole backdrop. left: where the game's picture begins in fb. sunk: how far the
// backdrop has sunk; every depth takes its share of it (DEPTH), the nearest stars half.
// camTop: the camera of the game. frame: the 12 per second clock of the animations.
export function drawSpace(fb, sp, left, sunk, camTop, frame) {
  fb.px.set(ground(sp, fb.w, fb.h, Math.floor(sunk * DEPTH.dust)).px);
  for (const layer of STARS) stars(fb, layer, Math.floor(sunk * layer.depth), frame);
  bodies(fb, left, sunk);
  spire(fb, left, camTop);
}
