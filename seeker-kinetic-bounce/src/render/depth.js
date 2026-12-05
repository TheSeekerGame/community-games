// Depth in the shaft: a layer far behind the rocks that tells what kind of place a biome is.
// It lies between the far silhouettes and the cave walls, moves with a third of the camera,
// and stays quieter than anything one can land on: its tones are the ground of the cave with a
// little of a light mixed in, and nothing in it is a filled shape that could be taken for a
// rock or a bumper stone: only thin lines and single points. Picture only; everything hangs on
// the frame count of the run.
import { T } from '../tuning.js';
import { col, mix, hash2 } from './fb.js';

export const DEPTH_SPEED = 1 / 3;                       // of the camera's way
const CELL = 74;                                        // one thing at most in every cell this high, on each half of the shaft
const tones = new Map();
// A tone of the layer: the ground with the share t of a light.
function tone(bg, hex, t) {
  const key = bg + hex + t;
  let c = tones.get(key);
  if (c === undefined) { if (tones.size > 400) tones.clear(); c = mix(col(bg), col(hex), t); tones.set(key, c); }
  return c;
}
const put = (fb, x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= T.WALL && x < fb.w - T.WALL && y >= 0 && y < fb.h) fb.px[y * fb.w + x] = c; };

// The Deep: veins of ember in the rock with a slow pulse running along them; rarely signs
// carved into the rock, a column of small marks with one that glimmers.
function veins(fb, x, y, h, bg, frame) {
  if (h % 7 === 0) {
    const mark = tone(bg, '#6E5A78', 0.3), lit = tone(bg, '#B9A2D6', 0.25 + 0.2 * Math.sin(frame * 0.12 + h)), glow = (h >>> 6) % 5;
    for (let k = 0; k < 5; k++) {
      const s = hash2(h, k) % 5, cy = y + 4 + k * 9, c = k === glow ? lit : mark;
      // five kinds of sign, each a few points: a bar, an angle, two dots, a cross, a fork
      const pts = [[[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], [[0, 0], [3, 2]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], [[0, 0], [2, 0], [1, 1], [1, 2], [1, 3]]][s];
      for (const [i, j] of pts) put(fb, x - 1 + i, cy + j, c);
    }
    return;
  }
  const dim = tone(bg, '#AF634B', 0.22), lit = tone(bg, '#FF9F4A', 0.42), n = 28 + h % 26, lean = (h >>> 5) % 2 ? 1 : -1, run = (frame + (h >>> 8) % 40) % 60;
  let vx = x;
  for (let j = 0; j < n; j++) {
    if (hash2(h, j) % 3 === 0) vx += lean;
    put(fb, vx, y + j, j === run || j === run - 1 ? lit : dim);
    if (j === (n >> 1) && (h >>> 9) % 2) for (let k = 1; k < 9; k++) put(fb, vx - lean * k, y + j + (k >> 1), dim);      // a branch
  }
}

// Tundra Caves: roots that hang and sway, and small mushrooms that glow now and then.
function spores(fb, x, y, h, bg, frame) {
  const root = tone(bg, '#4F7368', 0.3), cap = tone(bg, '#8CA893', 0.36), glow = tone(bg, '#C8E6B4', 0.5);
  if (h % 2) {
    for (let r = 0; r < 3; r++) {
      const n = 16 + hash2(h, r) % 30, rx = x + r * 5 - 5;
      for (let j = 0; j < n; j++) put(fb, rx + Math.sin(j * 0.22 + r * 2 + frame * 0.03) * (j / n) * 2, y + j, root);
    }
    return;
  }
  for (let m = 0; m < 4; m++) {
    const mx = x + (hash2(h, m) % 22) - 11, my = y + 20 + (hash2(h, m + 9) % 12), pulse = (frame + m * 7 + h) % 48 < 6;
    for (let i = -1; i <= 1; i++) put(fb, mx + i, my, cap);
    put(fb, mx, my + 1, root); put(fb, mx, my + 2, root);
    put(fb, mx, my - 1, pulse ? glow : cap);
  }
}

// Ice Caves: thin streaks of pale light that fall through the ice, a glint wandering down
// them, and single long icicles.
function panes(fb, x, y, h, bg, frame) {
  if (h % 3 === 0) {
    const ice = tone(bg, '#94A6B1', 0.24), tip = tone(bg, '#D6EDF5', 0.34);
    for (let c = 0; c < 3; c++) {
      const n = 14 + hash2(h, c) % 26, cx = x + c * 7 - 7;
      for (let j = 0; j < n; j++) put(fb, cx, y + j, j === n - 1 ? tip : ice);
    }
    return;
  }
  const beam = tone(bg, '#91CBDE', 0.2), bright = tone(bg, '#D6EDF5', 0.36), n = 30 + h % 22, glint = (frame + h % 50) % 70;
  for (let s = 0; s < 3; s++) for (let j = s * 4; j < n - s * 6; j++) {
    if ((j + s) % 7 === 6) continue;                    // broken, like light through cracks
    put(fb, x + s * 5 - Math.floor(j * 0.4), y + j, j === glint || j === glint + 1 ? bright : beam);
  }
}

// The Surface: the outline of an arched opening, a star or two behind it, snow on its sill.
function openings(fb, x, y, h, bg, frame, a) {
  if (a <= 0) return;
  const rim = tone(bg, '#3E4C60', 0.34 * a), snow = tone(bg, '#EDF0F1', 0.26 * a), star = tone(bg, '#F5FAFD', 0.5 * a), rx = 8 + h % 7, ry = 16 + (h >>> 4) % 10;
  for (let j = -ry; j < 0; j++) {
    const half = j < -ry + rx ? Math.round(Math.sqrt(Math.max(0, rx * rx - (j + ry - rx) * (j + ry - rx)))) : rx;
    if (j === -ry) { for (let i = -half; i <= half; i++) put(fb, x + i, y + 44 + j, rim); continue; }
    put(fb, x - half, y + 44 + j, rim); put(fb, x + half, y + 44 + j, rim);
  }
  for (let i = -rx - 2; i <= rx + 2; i++) if ((i + h) % 4) put(fb, x + i, y + 44, snow);
  if ((frame + h) % 30 < 24) put(fb, x - 2 + (h >>> 7) % 5, y + 44 - ry + 7, star);
  if ((frame + h) % 41 < 30) put(fb, x + 3 - (h >>> 9) % 5, y + 44 - (ry >> 1), star);
}

const KINDS = { veins, spores, panes, openings };

// Draws the layer of a biome into the shaft. top: the camera's upper edge in the world;
// pal: the colours of the stage (pal.depth names the layer, nothing without it; pal.open: how
// far the sky has opened, which takes the openings of the Surface with it).
export function drawDepth(fb, top, pal, frame) {
  const draw = KINDS[pal.depth];
  if (!draw) return;
  const far = Math.floor(top * DEPTH_SPEED), room = fb.w - 2 * T.WALL - 28;
  for (let cy = Math.floor(far / CELL) - 1; cy <= Math.floor((far + fb.h) / CELL); cy++) for (let half = 0; half < 2; half++) {
    const h = hash2(cy * 2 + half, 4711);
    if (h % 5 < 2) continue;                             // two cells in five stay empty
    const x = T.WALL + 14 + half * (room >> 1) + (h >>> 3) % (room >> 1), y = cy * CELL - far + (h >>> 12) % 14;
    draw(fb, x, y, h >>> 16, pal.bg, frame, 1 - (pal.open || 0));
  }
}
