// The aim: where a launch would go, as pearls of light along the line, smaller and paler
// outwards, in the colour of the display's lights. A pearl lies where the line has it, also
// between two pixels: every pixel takes as much light as the disc covers, so the pearls glide
// while the block turns. With the Visor the same pearls go on along the whole flight, in the
// light of the visor, and a small ring shows where it ends: one line, never two.
// Drawn after the light, which never dims it; the line therefore finds its own end at the
// first rock, at the ceiling over a string and at the cave walls. Reads the run and never
// changes it.
import { T } from '../tuning.js';
import { col, mix } from './fb.js';
import { poseAt, blockById } from '../sim.js';
import { sideNormal, hitRect } from '../geom.js';

const MINT = '#ABE3D9', PALE = '#F0F2E8', VISOR = '#91CBDE', DARK = '#04060A';
const BEFORE = 2;            // a pearl's middle stays this far before a rock, a ceiling or a wall
const RING = 2, RING_FREE = 4;      // the ring where the flight ends: its radius, and how far the pearls keep from it
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// How far the line of a launch from (x, y) along (nx, ny) is free, at most max px: up to the
// first rock other than his own, the ceiling over a string that is still closed, or a wall.
function reach(st, x, y, nx, ny, max) {
  const poses = st.blocks.filter((b) => b.id !== st.seeker.block && Math.abs(b.y - y) < max + b.w + b.h + 40).map((b) => poseAt(b, st.clock));
  const ceils = st.gates.filter((g) => !g.open).map((g) => g.y - T.CEIL_GAP);
  for (let d = 0; d < max; d += 0.5) {
    const px = x + nx * d, py = y + ny * d;
    if (px < T.WALL || px >= T.VIEW_W - T.WALL) return d;
    if (ceils.some((c) => py < c && py > c - T.CEIL_H)) return d;
    if (poses.some((p) => hitRect(p, px, py, 0))) return d;
  }
  return max;
}

// The pearls of the aim, in the world: [{ x, y, r, a, hex }] (radius, strength, colour), and
// the place of the ring where the flight ends, or null. path: what predictPath says, or null.
export function aimPearls(st, path = null) {
  const none = { pearls: [], end: null };
  if (st.mode !== 'ride') return none;
  const k = st.seeker, b = blockById(st, k.block);
  if (!b) return none;
  const [nx, ny] = sideNormal(poseAt(b, st.clock), k.side);
  const wound = k.grip >= 0 && st.tick - k.grip > T.WIND_TAP, marks = st.aim ?? T.AIM_MARKS;
  const first = T.R + T.AIM_FIRST, aimEnd = first + T.AIM_STEP * (marks - 1);
  const pearl = (x, y, i) => {
    const u = i / (T.AIM_MARKS - 1);
    return { x, y, r: wound ? 1.5 : 1.5 - 0.6 * u, a: 1 - 0.45 * u, hex: wound ? PALE : MINT };
  };
  if (!path || !path.points.length) {
    const free = reach(st, k.x, k.y, nx, ny, aimEnd + BEFORE + 1), pearls = [];
    for (let i = 0; i < marks; i++) {
      const d = first + T.AIM_STEP * i;
      if (d > free - BEFORE) break;
      pearls.push(pearl(k.x + nx * d, k.y + ny * d, i));
    }
    return { pearls, end: null };
  }
  // with the Visor: along the flight, from where he stands, one pearl every AIM_STEP px
  const pts = [[k.x, k.y], ...path.points], pearls = [];
  let walked = 0, d = first, i = 0, total = 0;
  for (let j = 1; j < pts.length; j++) total += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
  const last = path.ends ? total - RING_FREE : total;
  for (let j = 1; j < pts.length && d <= last; j++) {
    const [ax, ay] = pts[j - 1], [bx, by] = pts[j], l = Math.hypot(bx - ax, by - ay);
    while (d <= walked + l && d <= last) {
      const t = (d - walked) / l, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      pearls.push(i < marks && d <= aimEnd ? pearl(x, y, i) : { x, y, r: 0.8, a: 0.6, hex: VISOR });
      d += T.AIM_STEP; i++;
    }
    walked += l;
  }
  return { pearls, end: path.ends ? path.points.at(-1) : null };
}

function blend(fb, x, y, c, a) {
  if (a <= 0.004 || x < 0 || y < 0 || x >= fb.w || y >= fb.h) return;
  const i = y * fb.w + x;
  fb.px[i] = mix(fb.px[i], c, Math.min(1, a));
}

// A round point of radius r: every pixel takes as much as the disc covers.
function disc(fb, cx, cy, r, c, a) {
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) {
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
      blend(fb, x, y, c, clamp01(r + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy)) * a);
    }
  }
}

// A soft ring of radius RING, on a soft dark rim.
function ring(fb, cx, cy, c, dark) {
  for (const [tone, a, w] of [[dark, 0.4, 1.5], [c, 0.9, 1]]) {
    for (let y = Math.floor(cy - RING - 2); y <= Math.ceil(cy + RING + 2); y++) {
      for (let x = Math.floor(cx - RING - 2); x <= Math.ceil(cx + RING + 2); x++) {
        blend(fb, x, y, tone, a * clamp01(w - Math.abs(Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - RING)));
      }
    }
  }
}

// cam.y: the world y of the picture's top edge, as for drawWorld.
export function drawAim(fb, st, cam, path = null) {
  const { pearls, end } = aimPearls(st, path);
  if (!pearls.length && !end) return;
  const top = Math.round(cam.y), dark = col(DARK);
  for (const p of pearls) {
    const c = col(p.hex), y = p.y - top;
    disc(fb, p.x, y, p.r + 1, dark, 0.4 * p.a);           // a soft dark rim carries it on pale ground
    disc(fb, p.x, y, p.r + 2, c, 0.12 * p.a);              // and a faint glow around it
    disc(fb, p.x, y, p.r, c, p.a);
  }
  if (end) ring(fb, end[0], end[1] - top, col(VISOR), dark);
}
