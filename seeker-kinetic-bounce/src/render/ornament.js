// The look of the interface: warm gold like a lantern (the style the user chose, "B Gold glow").
// Windows have a double line of gold, a warm glow inside and ornaments on their frame: a small
// blossom on each corner with a leaf along each line, a vine along the top that rises to an arch with a blossom,
// and glints that run along all of it. The chosen item stands in a lantern's light with embers
// rising from it; names and titles glow in their own light. Everything that moves hangs on a
// frame count (12 a second) handed in, so the same frame draws the same picture.
import { col, mix, rect, pset, veil, hash2, makeFb } from './fb.js';
import { text, textW, icon } from './text.js';
import { drawName, nameSize } from './logo.js';

// The colours of the interface.
export const UI = {
  panel: '#0D0A07',      // the dark of a window, laid over the world at 90 %; and the strip of the display
  edge: '#D9C489',       // the gold of the frames, of the diamonds and of the rims of caps
  edge2: '#7E6A3E',      // the deeper gold of the inner line
  line: '#A68E59',       // the line under the display
  bright: '#F7EDD4',     // text that is read first: titles, the chosen item, the score
  muted: '#A89A84',      // all other text
  good: '#F2D98A',       // good news, a multiplier that has reached a level, lit steps
  glow: '#E8B25C',       // the warm light inside a frame and around a name
  chosen: '#FFB867',     // the lantern behind the chosen item
  ember: '#FF9F4A', spark: '#FFF1C8', blossom: '#F2D98A',
  heart: '#D9455A', heartRim: '#F2D98A',
  face: '#1A140D',       // the face of a cap
  sign: '#F7EDD4',       // the letters and signs on caps
  dim: '#3A2F22',        // what is not lit: a lost heart, an unlit step, the track of a bar
  shadow: '#04060A',     // the drop shadow of the font
};
const P = Object.fromEntries(Object.entries(UI).map(([k, v]) => [k, col(v)]));
export { P as UI_PX };

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Lays the colour c over a pixel by the share a.
export function blend(fb, x, y, c, a) {
  x = Math.round(x); y = Math.round(y);
  if (a <= 0.004 || x < 0 || y < 0 || x >= fb.w || y >= fb.h) return;
  fb.px[y * fb.w + x] = a >= 1 ? c : mix(fb.px[y * fb.w + x], c, a);
}

// A soft round light of radius r, its centre at (cx, cy).
export function disc(fb, cx, cy, r, c, a) {
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
    blend(fb, x, y, c, clamp01(r + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy)) * a);
  }
}

// Where the letters of a text stand, as a list of [x, y] from its cell's top left; kept per font and text.
const shapes = new Map();
function shapeOf(font, str) {
  const key = str;
  let s = shapes.get(key);
  if (s && s.font === font) return s.pts;
  const m = makeFb(textW(font, str) + 2, 16), pts = [], on = 0xFFFFFFFF;
  text(m, font, str, 0, 0, on);
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) if (m.px[j * m.w + i] === on) pts.push([i, j]);
  if (shapes.size > 200) shapes.clear();
  shapes.set(key, { font, pts });
  return pts;
}

const HALO = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 0.5], [-1, 1, 0.5], [1, -1, 0.5], [-1, -1, 0.5], [2, 0, 0.35], [-2, 0, 0.35], [0, 2, 0.35], [0, -2, 0.35]];
// A text with a soft halo of its own light around every letter. The letters themselves are in
// the colour c, exactly; the halo only tints what lies around them. shadow: as text().
export function glowText(fb, font, str, x, y, c, halo, a = 0.28, shadow = 0) {
  if (a > 0) {
    const h = col(halo);
    for (const [i, j] of shapeOf(font, str)) for (const [dx, dy, s] of HALO) blend(fb, x + i + dx, y + j + dy, h, a * s * 0.5);
  }
  return text(fb, font, str, x, y, typeof c === 'number' ? c : col(c), shadow);
}

// ---- ornaments ----

// The points of a scroll: a spiral that winds inward from (cx, cy), r0 its widest radius; sx and
// sy (±1) turn it into its corner.
function scrollPoints(cx, cy, r0, sx, sy, turns = 1.35) {
  const pts = [];
  for (let t = 0; t <= turns * 2 * Math.PI; t += 0.12) {
    const r = r0 * Math.exp(-0.32 * t), a = Math.PI + t;
    pts.push([cx + sx * Math.cos(a) * r, cy + sy * Math.sin(a) * r]);
  }
  return pts;
}

// A line of ornament through points: gold, with a deeper gold beside it for depth.
function stroke(fb, pts, a = 1) {
  for (const [px, py] of pts) { blend(fb, px, py, P.edge, a); blend(fb, px + 1, py + 1, P.edge2, 0.6 * a); }
}

// A blossom of five petals around a hot heart, in a breathing glow.
export function blossom(fb, cx, cy, frame, size = 1) {
  for (let k = 0; k < 5; k++) {
    const t = k / 5 * 2 * Math.PI - Math.PI / 2 + frame * 0.01;
    disc(fb, cx + Math.cos(t) * 2.2 * size, cy + Math.sin(t) * 2.2 * size, 1.0 * size, P.blossom, 0.9);
  }
  disc(fb, cx, cy, 0.9 * size, P.ember, 1);
  disc(fb, cx, cy, 4 * size, P.glow, 0.12 + 0.06 * Math.sin(frame * 0.4));
}

// A glint: a point of light with a small cross around it.
function glint(fb, x, y, a = 1) {
  blend(fb, x, y, P.spark, a);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blend(fb, x + dx, y + dy, P.spark, 0.45 * a);
}

// The ornaments of a frame from (x, y), w by h. A tall window has a blossom on each
// corner and a vine with an arch and a blossom on top, glints running along them; a small one
// (a panel in a run) sparks that twinkle in its corners and a small blossom on top, nothing
// that could reach its text.
export function ornaments(fb, x, y, w, h, frame, big = true) {
  if (!big) {
    [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]].forEach(([cx, cy], i) => {
      const tw = 0.55 + 0.45 * Math.sin(frame * 0.5 + i * 1.7);
      disc(fb, cx + 0.5, cy + 0.5, 2.8, P.glow, 0.18 * tw);
      glint(fb, cx, cy, tw);
    });
    blossom(fb, x + w / 2, y - 1, frame, 0.7);
    return;
  }
  const all = [];
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const ex = sx > 0 ? x : x + w - 1, ey = sy > 0 ? y : y + h - 1;      // the very corner of the frame
    // a small blossom on the corner itself, and a leaf that lies along each line of the frame
    for (let i = 3; i < 9; i++) {
      blend(fb, ex + sx * i, ey - sy * Math.round(Math.sin((i - 3) / 5 * Math.PI) * 1.6), P.edge, 0.95);
      blend(fb, ex - sx * Math.round(Math.sin((i - 3) / 5 * Math.PI) * 1.6), ey + sy * i, P.edge, 0.95);
    }
    blossom(fb, ex + 0.5, ey + 0.5, frame, 0.75);
    all.push([ex, ey]);
  }
  // a vine along the top edge from both corners to an arch over the middle, buds on it, a blossom on the arch
  const mid = x + w / 2, top = [];
  for (let i = 0; i <= w / 2 - 26; i++) for (const s of [-1, 1]) top.push([mid + s * (w / 2 - 14 - i), y - 0.5 + Math.sin(i * 0.55) * 1.2]);
  for (let t = 0; t <= Math.PI; t += 0.05) top.push([mid - 12 * Math.cos(t), y - 1 - 5 * Math.sin(t)]);
  stroke(fb, top, 0.95); all.push(...top);
  for (let i = 6; i < w / 2 - 26; i += 9) for (const s of [-1, 1]) disc(fb, mid + s * (w / 2 - 14 - i), y - 2.2 + Math.sin(i * 0.55) * 1.2, 0.8, P.edge, 0.9);
  blossom(fb, mid, y - 6, frame, 1);
  for (let g = 0; g < 3; g++) {                                         // glints that run along the ornament
    const [px, py] = all[Math.floor((frame * 1.5 + g * all.length / 3) % all.length)];
    glint(fb, px, py);
  }
}

// A divider: a wavy line from the middle to both sides, ending in small scrolls, a blossom in
// the middle and a glint that runs along it. y: its middle; half: how far it reaches each way;
// mid: where its middle stands across.
export function divider(fb, y, frame, half = 44, mid = fb.w / 2) {
  const pts = [];
  for (let i = 6; i < half; i++) for (const s of [-1, 1]) pts.push([mid + s * i, y + Math.sin(i * 0.35) * 1.3]);
  for (const s of [-1, 1]) pts.push(...scrollPoints(mid + s * (half + 3), y - 0.5, 3.2, -s, 1, 1.1));
  stroke(fb, pts, 0.85);
  blossom(fb, mid, y, frame, 0.8);
  const [px, py] = pts[Math.floor((frame * 1.2) % pts.length)];
  disc(fb, px, py, 1.2, col('#FFFFFF'), 0.8);
}

// ---- the crown of the lists: a cup in its laurel, and quiet fireworks in gold and silver ----

// A large cup, 19 x 16: 1 body, 2 shine, 3 shade.
const BIG_CUP = [
  '...1111111111111...', '.11.22111111133.11.', '1..1.221111113.1..1', '1..1.221111113.1..1', '1..1.221111113.1..1', '.1.1.221111113.1.1.', '..11.221111113.11..',
  '.....2211111133....', '......22111113.....', '.......211113......', '........2113.......', '........2113.......', '........2113.......', '.......211113......', '.....22111111333...', '.....22111111333...',
];
const CUP_GOLD = ['#F2C14E', '#FFF1C8', '#B8862B'].map(col);
export const CROWN_H = 38;
// A branch of laurel around (cx, cy): leaves in pairs along an arc from the bottom up one
// side, each a small almond that points along the branch.
function laurel(fb, cx, cy, r, side) {
  const N = 6;
  for (let k = 0; k <= N; k++) {
    const a = Math.PI / 2 + side * (0.22 + 2.05 * k / N), px = cx + r * Math.cos(a), py = cy + r * Math.sin(a);
    const tx = -Math.sin(a) * side, ty = Math.cos(a) * side;            // along the branch, upward
    blend(fb, Math.round(px), Math.round(py), P.edge2, 1);
    for (const out of [1, -1]) {                                        // a leaf outside and one inside
      const lx = px + Math.cos(a) * 2.2 * out + tx * 1.2, ly = py + Math.sin(a) * 2.2 * out + ty * 1.2;
      for (const d of [-1, 0, 1]) blend(fb, Math.round(lx + tx * d), Math.round(ly + ty * d), d === 1 ? P.good : P.edge, 1);
      blend(fb, Math.round(lx + Math.cos(a) * out), Math.round(ly + Math.sin(a) * out), P.edge, 0.9);
    }
  }
}
// A firework far off: rays that open and fade, a spark at each tip. life: 0 to 1.
function firework(fb, cx, cy, size, life, ink) {
  const r = size * (0.35 + 0.65 * Math.sqrt(life)), a = life < 0.15 ? life / 0.15 : 1 - (life - 0.15) / 0.85;
  for (let k = 0; k < 8; k++) {
    const t = k * Math.PI / 4 + 0.2, droop = life * life * 1.5;
    for (let d = Math.max(1, r - 2.5); d <= r; d += 0.8) blend(fb, Math.round(cx + d * Math.cos(t)), Math.round(cy + d * Math.sin(t) + droop), ink, 0.55 * a);
    blend(fb, Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t) + droop), P.spark, 0.9 * a);
  }
}
const SILVER = col('#C9D3DC');
// The crown, its middle at cx, from y down CROWN_H pixels.
export function crown(fb, cx, y, frame) {
  // four fireworks, two each side, in gold and in silver, each in its own time
  [[-58, 9, 7, 0, P.good], [52, 7, 8, 9, SILVER], [-36, 24, 5, 17, SILVER], [62, 25, 5, 25, P.good]].forEach(([dx, dy, size, off, ink]) => {
    const t = (frame + off) % 34;
    if (t < 22) firework(fb, cx + dx, y + dy, size, t / 22, ink);
  });
  disc(fb, cx, y + 13, 19, P.glow, 0.10 + 0.03 * Math.sin(frame * 0.3));
  laurel(fb, cx, y + 13, 16, -1); laurel(fb, cx, y + 13, 16, 1);
  BIG_CUP.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') pset(fb, cx - 9 + i, y + 5 + j, CUP_GOLD[Number(row[i]) - 1]); });
  if (frame % 24 < 3) blend(fb, cx - 4 + (frame % 24), y + 7 + (frame % 24), col('#FFFFFF'), 0.9);      // a glint runs down the cup now and then
}

// ---- frames ----

// The frame of a window or a panel: the dark laid over what is behind, a line of gold, a deeper
// one inside it, a warm glow inside that, and the ornaments (deco: big ones, small ones, or none).
export function panel(fb, x, y, w, h, frame, deco = 'big') {
  veil(fb, x, y, w, h, P.panel, 0.9);
  rect(fb, x, y, w, 1, P.edge); rect(fb, x, y + h - 1, w, 1, P.edge); rect(fb, x, y, 1, h, P.edge); rect(fb, x + w - 1, y, 1, h, P.edge);
  for (let i = 2; i < w - 2; i++) { blend(fb, x + i, y + 2, P.edge2, 0.8); blend(fb, x + i, y + h - 3, P.edge2, 0.8); }
  for (let j = 2; j < h - 2; j++) { blend(fb, x + 2, y + j, P.edge2, 0.8); blend(fb, x + w - 3, y + j, P.edge2, 0.8); }
  for (let d = 3; d < 9; d++) {
    const a = 0.07 * (1 - (d - 3) / 6);
    for (let i = d; i < w - d; i++) { blend(fb, x + i, y + d, P.glow, a); blend(fb, x + i, y + h - 1 - d, P.glow, a); }
    for (let j = d; j < h - d; j++) { blend(fb, x + d, y + j, P.glow, a); blend(fb, x + w - 1 - d, y + j, P.glow, a); }
  }
  if (deco) ornaments(fb, x, y, w, h, frame, deco === 'big');
}

const DIAMOND = ['.#.', '###', '.#.'];
// The chosen item r ({ x, y, w, h }) with a word wordW wide: a lantern's light behind it that
// breathes, a diamond of gold either side, embers that rise from it.
export function chosenMark(fb, r, wordW, frame) {
  const cx = r.x + r.w / 2, half = r.w / 2, breath = 0.27 + 0.05 * Math.sin(frame * 0.45);
  for (let i = 0; i < r.w; i++) for (let j = -1; j < r.h + 1; j++) {
    const u = Math.hypot((r.x + i - cx) / (half * 0.9), (j - r.h / 2) / (r.h * 0.75));
    blend(fb, r.x + i, r.y + j, P.chosen, breath * Math.pow(clamp01(1 - u), 1.4));
  }
  for (const sx of [-1, 1]) icon(fb, DIAMOND, Math.round(cx + sx * (wordW / 2 + 7)) - 1, r.y + 3, P.edge);
  for (let k = 0; k < 4; k++) {
    const life = (frame + k * 7) % 28, ex = cx + ((hash2(k, Math.floor((frame + k * 7) / 28)) % 60) - 30), ey = r.y + r.h - life * 0.6;
    blend(fb, ex, ey, life < 14 ? col('#FFE2A8') : P.ember, 0.85 * (1 - life / 28));
  }
}

// A cap of a key or a button, w by h: a rounded face with a rim of gold, lighter on top, and
// on it a key in letters or a sign (rows of '#' and '.') in the middle.
export function capStyled(fb, font, x, y, w, h, key = '', sign = null) {
  rect(fb, x + 1, y, w - 2, h, P.face); rect(fb, x, y + 1, w, h - 2, P.face);
  for (let i = 1; i < w - 1; i++) { blend(fb, x + i, y, P.edge, 0.75); blend(fb, x + i, y + h - 1, P.edge, 0.35); }
  for (let j = 1; j < h - 1; j++) { blend(fb, x, y + j, P.edge, 0.55); blend(fb, x + w - 1, y + j, P.edge, 0.55); }
  for (let i = 2; i < w - 2; i++) blend(fb, x + i, y + 1, P.edge, 0.16);           // light on its upper face
  if (sign) icon(fb, sign, x + ((w - sign[0].length) >> 1), y + ((h - sign.length) >> 1), P.sign);
  else if (key) text(fb, font, key, x + 3, y + 1, P.sign);
}

// The name of the game on the title: its letters in warm light, lighter towards the foot, a
// slow shimmer that sweeps across them, a soft halo, and sparkles that come and go around it.
export function nameStyled(fb, x, y, m, frame) {
  const [w, h] = nameSize(m), tmp = makeFb(w, h), on = 0xFFFFFFFF, sweep = ((frame * 2) % (w + h + 60)) - 30;
  drawName(tmp, 0, 0, m, on);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (tmp.px[j * w + i] !== on) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blend(fb, x + i + dx, y + j + dy, P.glow, 0.06);
  }
  const foot = col('#E9D7A8'), crown = col('#FFF6DF');
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (tmp.px[j * w + i] !== on) continue;
    const s = clamp01(1 - Math.abs(i + j * 0.5 - sweep) / 10);
    blend(fb, x + i, y + j, mix(foot, crown, j / h * 0.3 + 0.7 * s), 1);
  }
  for (let s = 0; s < 14; s++) {
    const ph = (frame + hash2(s, 5) % 36) % 36;
    if (ph > 16) continue;
    const sx = x - 10 + (hash2(s, 7) % (w + 20)), sy = y - 6 + (hash2(s, Math.floor((frame + hash2(s, 5) % 36) / 36)) % (h + 12));
    const a = Math.sin(ph / 16 * Math.PI), c = col('#FFE2A8');
    blend(fb, sx, sy, c, a);
    if (a > 0.6) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blend(fb, sx + dx, sy + dy, c, a * 0.45);
  }
}
