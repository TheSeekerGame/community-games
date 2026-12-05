// Draws the world into the picture buffer: backdrop in three layers, rails, points of light,
// growths on the walls, blocks of every kind, the end of a stage, enemies, seeker, flood. The aim
// and the path of the visor are drawn after the light (aim.js).
// Reads the state and never changes it.
import { T } from '../tuning.js';
import { col, mix, hash2, clear, pset, rect, line, blit, blitRot, rotRect } from './fb.js';
import { poseAt, blockById, breathOf, fuseOf } from '../sim.js';
import { sideNormal, toWorld, SIDE_N } from '../geom.js';
import { idleFrame, rollFrame, fallFrame, deathFrame } from './sprites.js';
import { SIGNS, icon, text } from './hud.js';
import { ICE, CAP, GROWTHS, biomeOf, skyOf, hexMix } from '../stages.js';
import { gearOf, worn, afterimages } from './hero.js';
import { drawCreatures } from './creatures.js';
import { drawDepth } from './depth.js';
import { drawSky } from './sky.js';

const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];      // 4 × 4 ordered dither, values 0 to 15

export function makeCamera() { return { y: 0, set: false }; }

// cam.y is the world y of the top edge of the view. Call once per tick.
export function updateCamera(cam, st, viewH) {
  const limit = st.flood.y + T.CAM_FLOOD - viewH;
  const want = Math.min(st.seeker.y - viewH * T.CAM_ANCHOR, limit);
  cam.y = cam.set ? cam.y + (want - cam.y) * T.CAM_EASE : want;
  if (cam.y > limit) cam.y = limit;
  cam.set = true;
}

// best: the best height of earlier runs in metres; its line is drawn across the shaft (0: none).
// nudge: { id, x, y }, the block that is drawn a little off its place just now (or null).
export function drawWorld(fb, st, cam, art, pal, best = 0, nudge = null) {
  const top = Math.round(cam.y), frame = Math.floor(st.tick / T.ANIM);
  const seen = (y, margin) => y - top > -margin && y - top < fb.h + margin;
  drawBackdrop(fb, top, pal, frame);
  if (best > 0) drawBest(fb, st, top, art.font, pal, best);
  for (const z of st.hazards) if (seen(z.y, 20)) drawGrowth(fb, z, top, frame);
  for (const b of st.blocks) if (b.rail && seen(b.y, 40)) drawRail(fb, b, top);
  for (const m of st.motes) if (seen(m.y, 4)) drawMote(fb, m, top, pal, frame);
  for (const b of st.blocks) {
    const p = poseAt(b, st.clock);
    if (!seen(p.y, 40)) continue;
    if (nudge && nudge.id === b.id) { p.x += nudge.x; p.y += nudge.y; }
    if (b.fly) drawWings(fb, b, p, top, frame);           // behind the rock, and behind whoever rides it
    drawBlock(fb, b, p, top, pal, frame);
    if (b.gift) drawPowerup(fb, { x: p.x, y: p.y, id: b.id, kind: b.gift }, top, frame);      // its power-up sits on it
  }
  for (const g of st.gates) if (seen(g.y, T.CEIL_GAP + T.CEIL_H + 10)) drawGate(fb, st, g, top, pal);
  for (const p of st.powerups) if (seen(p.y, 10)) drawPowerup(fb, p, top, frame);
  drawCreatures(fb, st, top, art, 'body');               // in front of the blocks; what shines on them comes after the light
  drawSeeker(fb, st, top, art, frame, nudge);
  drawFlood(fb, st, top, frame);
}

// Three layers with parallax: far silhouettes (a quarter of the camera's speed), sparse
// points of glow (half), and the near cave walls. Everything steps on the 6 px module and
// stays quieter than the blocks.
function drawBackdrop(fb, top, pal, frame) {
  clear(fb, col(pal.bg));
  if (pal.open) drawSky(fb, 0, fb.w, 0, fb.h, frame, { a: pal.open, shift: top, light: 1.5 });      // above a Surface stage the sky opens
  const far = col(pal.far), wall = col(pal.wall), rim = col(pal.wallRim), glow = col(pal.glow);
  const farTop = Math.floor(top / 4), wide = 1 - 0.7 * (pal.open || 0);      // under an open sky the far rock draws back
  for (let y = 0; y < fb.h; y++) {
    const row = Math.floor((y + farTop) / T.MODULE);
    const l = Math.round((hash2(row >> 2, 5) % 4 + hash2(row >> 4, 6) % 5) * wide) * T.MODULE;
    const r = Math.round((hash2(row >> 2, 7) % 4 + hash2(row >> 4, 8) % 5) * wide) * T.MODULE;
    rect(fb, 0, y, T.WALL + l, 1, far);
    rect(fb, fb.w - T.WALL - r, y, T.WALL + r, 1, far);
  }
  drawDepth(fb, top, pal, frame);                          // what lies far behind the rocks of this biome
  // the shaft of light: a soft column of warm light down the middle, behind everything else
  if (pal.column) {
    const c = col(pal.column.color), mid = fb.w / 2, half = 60;
    for (let x = Math.ceil(mid - half); x < mid + half; x++) {
      const d = (x + 0.5 - mid) / half, t = pal.column.strength * (1 - d * d);
      for (let y = 0; y < fb.h; y++) { const i = y * fb.w + x; fb.px[i] = mix(fb.px[i], c, t); }
    }
  }
  const glowTop = Math.floor(top / 2), cell = 36;
  for (let cy = Math.floor(glowTop / cell); cy <= Math.floor((glowTop + fb.h) / cell); cy++) for (let cx = 0; cx < 5; cx++) {
    const h = hash2(cx, cy * 31 + 7);
    if (h % 3) continue;                                        // sparse
    if ((h >>> 8) % 6 === Math.floor(frame / 3) % 6) continue;  // every point rests now and then
    pset(fb, cx * cell + (h >>> 4) % cell, cy * cell + (h >>> 12) % cell - glowTop, glow);
  }
  for (let y = 0; y < fb.h; y++) {
    const row = Math.floor((y + top) / T.MODULE);
    const l = T.WALL - 3 + hash2(row, 1) % 4, r = T.WALL - 3 + hash2(row, 2) % 4;
    rect(fb, 0, y, l, 1, wall); pset(fb, l, y, rim);
    rect(fb, fb.w - r, y, r, 1, wall); pset(fb, fb.w - r - 1, y, rim);
  }
}

// The line of the best height: thin strokes from wall to wall behind everything, and its
// name above it. Passing it is the moment a run becomes the best. Muted in the dark caves,
// bright where the cave itself is pale.
function drawBest(fb, st, top, font, pal, best) {
  const y = Math.round(st.baseY - best * T.M) - top;
  if (y < -12 || y >= fb.h) return;
  const c = col(parseInt(pal.bg.slice(3, 5), 16) > 96 ? '#F0F2E8' : '#8A919E');
  for (let x = T.WALL + 2; x < fb.w - T.WALL - 2; x += 6) rect(fb, x, y, 3, 1, c);
  text(fb, font, `BEST ${best} m`, T.WALL + 4, y - 11, c);
}

// A growth on a cave wall: a fan of shards from one root in the rock, in the tones of its
// biome. Its shape comes from its id, so no two neighbours look alike. The light falls from
// above: the upper edge of a shard is lit, its body is in the middle tone, its underside dark.
// Now and then a glint runs out along the fan, on the 12 fps grid. The longest shard ends
// where the growth stops hurting.
function drawGrowth(fb, z, top, frame) {
  const kind = GROWTHS[biomeOf(z.stage)], dark = col(kind.tones[0]), mid = col(kind.tones[1]), lit = col(kind.tones[2]);
  const edge = kind.shine ? lit : mid, thin = kind.shine ? mid : dark;
  const dir = z.side ? -1 : 1, root = z.side ? T.VIEW_W - T.WALL + 2 : T.WALL - 3;       // three pixels inside the wall
  const glint = (frame + z.id * 5) % 36 - 3;                                             // runs out once in three seconds
  const n = kind.n, longest = 1 + hash2(z.id, 1) % (n - 2), y = z.y - top, spread = z.h - 3;
  // the outer shards first, the longest last, so it lies on top
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => (a === longest) - (b === longest));
  for (const i of order) {
    const u = i / (n - 1) - 0.5;                                                         // −0.5: the uppermost shard, 0.5: the lowest
    const len = 2 + (i === longest ? z.d : Math.round(z.d * (50 + hash2(z.id, 10 + i) % 35) / 100));
    const from = y + u * spread * 0.5, tip = Math.max(y - z.h / 2, Math.min(y + z.h / 2 - 1, y + u * spread + kind.lean));
    const a = from - kind.base / 2, b = from + kind.base / 2 - 1;                        // the shard's base at the wall
    for (let k = 0; k <= len; k++) {
      const t = k / len, wind = kind.gnarl * Math.round(Math.sin(k * 0.9 + z.id + i * 2) * Math.min(1, k / 3));
      const y0 = Math.round(a + (tip - a) * t) + wind, y1 = Math.max(y0, Math.round(b + (tip - b) * t) + wind);
      for (let yy = y0; yy <= y1; yy++) {
        let c = y0 === y1 ? (k >= len - 1 ? lit : thin) : yy === y0 ? edge : yy === y1 ? dark : mid;
        if (k === glint && yy === Math.min(y1, y0 + 1)) c = lit;                         // a spark just below the upper edge
        pset(fb, root + dir * k, yy, c);
      }
      if (kind.thorns && k > 3 && k < len - 2 && (k + i) % 3 === 0) pset(fb, root + dir * k, (k + i) % 2 ? y1 + 1 : y0 - 1, lit);
    }
  }
}

// The root a rail block slides along, with a knot at each end.
function drawRail(fb, b, top) {
  const c = col('#61554C'), half = Math.round(b.rail.len / 2), x = Math.floor(b.x), y = Math.floor(b.y) - top;
  if (b.rail.ax === 'x') {
    rect(fb, x - half, y, 2 * half, 1, c);
    rect(fb, x - half - 1, y - 1, 3, 3, c); rect(fb, x + half - 1, y - 1, 3, 3, c);
  } else {
    rect(fb, x, y - half, 1, 2 * half, c);
    rect(fb, x - 1, y - half - 1, 3, 3, c); rect(fb, x - 1, y + half - 1, 3, 3, c);
  }
}

// A point of light: a pale core, and a small cross of glow that comes and goes at 12 fps.
function drawMote(fb, m, top, pal, frame) {
  const x = Math.floor(m.x), y = Math.floor(m.y) - top;
  if ((frame + m.id) % 4 < 2) {
    const g = col(pal.glow);
    pset(fb, x - 1, y, g); pset(fb, x + 1, y, g); pset(fb, x, y - 1, g); pset(fb, x, y + 1, g);
  }
  pset(fb, x, y, col('#D6EDF5'));
}

// Bumper stone: dark and smooth, polished, rounded at the corners; a pale rim above, a violet
// sheen and one streak of gloss. It looks like nothing that holds: it throws the seeker back.
const BUMPER = ['#0E0F19', '#1F2136', '#3A3C5E', '#A7B0DA', '#C4B2F0'];
function drawBumper(fb, b, p, top) {
  const [deep, body, sheen, rim, gloss] = BUMPER.map(col), round = Math.min(p.hw, p.hh) * 0.55;
  rotRect(fb, p.x, p.y - top, p.hw, p.hh, p.a, (lx, ly, edge) => {
    const cx = Math.max(0, Math.abs(lx) - (p.hw - round)), cy = Math.max(0, Math.abs(ly) - (p.hh - round));
    if (cx * cx + cy * cy > round * round) return 0;                    // a rounded corner
    if (edge === 1 || cx * cx + cy * cy > (round - 1) * (round - 1) && ly < 0) return rim;
    if (edge === 2) return deep;
    const u = (ly + p.hh) / (2 * p.hh), streak = Math.abs(lx * 0.5 + ly + p.hh * 0.35) < 0.6 && ly < 0 && Math.abs(lx) < p.hw - 2;
    if (streak) return gloss;
    return u < 0.35 ? sheen : u < 0.8 ? body : deep;
  });
}

// The ember bomb: a dark rock with cracks of ember. At rest they glimmer; lit, they glow
// brighter as the fuse burns down, flare on every tick, and sparks rise from it. A warm halo
// lies around its rim only, so that it stays a rock and does not turn into a ball of fire.
export const BOMB = { deep: '#120C0A', body: '#241814', grain: '#2E1F19', rim: '#4E3428', cool: '#5A2414', hot: '#FFD08A', halo: '#FF8A3A', spark: '#FFB25C' };
const BOMB_PX = Object.fromEntries(Object.entries(BOMB).map(([k, v]) => [k, col(v)]));
export function bombHeat(b) {
  const f = fuseOf(b);
  if (!(b.fuse >= 0)) return { heat: 0.22, flare: false, burnt: 0 };
  const flare = f.since < 4;
  return { heat: Math.min(1, 0.4 + 0.6 * f.burnt + (flare ? 0.3 : 0)), flare, burnt: f.burnt };
}
function drawBomb(fb, b, p, top, frame) {
  const B = BOMB_PX, { heat, flare, burnt } = bombHeat(b), crack = mix(B.cool, B.hot, heat), cy = p.y - top, id = b.id;
  const s = p.hw / 12;                                          // the cracks are drawn for a rock 24 px wide
  rotRect(fb, p.x, cy, p.hw, p.hh, p.a, (lx, ly, edge) => {
    const u = lx / s, v = ly / s;
    if (Math.abs(u * 0.7 - v + 2) < 0.8 || Math.abs(u + v * 0.4 - 4) < 0.7 || (Math.abs(v + 5) < 0.6 && u < 0) || (Math.abs(u - 5) < 0.6 && v > 1)) return crack;
    if (edge === 1) return B.rim;
    if (edge === 2) return B.deep;
    return hash2(Math.floor(lx / 3) + id * 7, Math.floor(ly / 3)) % 4 === 0 ? B.grain : B.body;
  });
  // the halo, outside the rim only
  const a = (b.fuse >= 0 ? 0.16 + 0.34 * burnt : 0.07) * (flare ? 1.6 : 1), reach = 4, c = Math.cos(p.a), sn = Math.sin(p.a), ext = Math.hypot(p.hw, p.hh) + reach;
  for (let y = Math.max(0, Math.floor(cy - ext)); y <= Math.min(fb.h - 1, Math.ceil(cy + ext)); y++) for (let x = Math.max(0, Math.floor(p.x - ext)); x <= Math.min(fb.w - 1, Math.ceil(p.x + ext)); x++) {
    const dx = x + 0.5 - p.x, dy = y + 0.5 - cy, lx = dx * c + dy * sn, ly = -dx * sn + dy * c;
    const out = Math.hypot(Math.max(0, Math.abs(lx) - p.hw), Math.max(0, Math.abs(ly) - p.hh));
    if (out > 0 && out < reach) fb.px[y * fb.w + x] = mix(fb.px[y * fb.w + x], B.halo, Math.min(1, a * (1 - out / reach)));
  }
  if (b.fuse >= 0) for (let k = 0; k < 3; k++) {                // sparks rise from it while it burns
    const life = (frame * 2 + k * 5) % 15, x = Math.round(p.x - 4 + hash2(k + id, Math.floor((frame * 2 + k * 5) / 15)) % 9), y = Math.round(cy - p.hh - 1 - life);
    pset(fb, x, y, mix(B.cool, B.spark, 1 - life / 15));
  }
}

// The wings of a winged rock: two small feathered wings at its sides that beat. A wing is a
// fan eleven pixels long: thick in the middle, its upper edge light, its lower edge cut into
// feathers. They do not turn with the rock, and they are drawn behind it.
const WING = [col('#FFFBF0'), col('#E3DAC6'), col('#A79C86')], WING_LEN = 11, WING_LIFT = [7, 3, -4, 3];
function drawWings(fb, b, p, top, frame) {
  const lift = WING_LIFT[(frame + b.id) % 4], cy = Math.floor(p.y) - top, reach = Math.round(Math.min(p.hw, p.hh)) - 1;
  for (const side of [-1, 1]) {
    const x0 = Math.floor(p.x) + side * reach;
    for (let i = 0; i < WING_LEN + 4; i++) {            // the first four pixels lie behind the rock: the wing grows out of it
      const u = Math.max(0, i - 3) / WING_LEN, thick = i < 4 ? 4 : Math.max(1, Math.round(5.5 * Math.sin(Math.PI * (0.25 + 0.75 * u))) - (i % 3 === 0 ? 1 : 0));
      const y0 = cy - 2 - Math.round(lift * u * (0.4 + 0.6 * u));
      for (let t = 0; t < thick; t++) pset(fb, x0 + side * i, y0 + t, WING[t === 0 ? 0 : t === thick - 1 && thick > 1 ? 2 : 1]);
    }
  }
}

function drawBlock(fb, b, p, top, pal, frame = 0) {
  if (b.kind === 'bumper') { drawBumper(fb, b, p, top); return; }
  if (b.kind === 'bomb') { drawBomb(fb, b, p, top, frame); return; }
  const tones = b.kind === 'ice' ? ICE : b.kind === 'cap' ? CAP : pal.rock;
  const dark = col(tones[0]), mid = col(tones[1]), lit = col(tones[2]), accent = col(pal.accent), id = b.id;
  const plain = b.kind === 'ice' || b.kind === 'cap';
  const cracks = b.kind === 'ice' && b.visited ? (b.stood > T.ICE_TICKS / 2 ? 2 : 1) : 0;
  if (b.kind === 'cap') {                                       // the stem, from the wall to the cap
    const x0 = p.x < T.VIEW_W / 2 ? T.WALL - 3 : Math.floor(p.x);
    rect(fb, x0, Math.floor(p.y) - top + 1, p.x < T.VIEW_W / 2 ? Math.floor(p.x) - x0 : fb.w - T.WALL + 3 - x0, 2, dark);
  }
  rotRect(fb, p.x, p.y - top, p.hw, p.hh, p.a, (lx, ly, edge) => {
    if (cracks && (Math.abs(lx - ly * 0.6) < 0.8 || (cracks > 1 && Math.abs(lx * 0.5 + ly + 3) < 0.8))) return dark;
    if (edge === 1) return lit;
    if (edge === 2) return dark;
    const h = hash2(Math.floor(lx / 3) + id * 7, Math.floor(ly / 3));
    if (h % 5 === 0) return dark;
    return !plain && h % 61 === 1 ? accent : mid;       // a rare living accent
  });
  if (b.spikes) drawSpikes(fb, b, p, top);
}

// Icicles on the spiked sides: small teeth that point outward.
function drawSpikes(fb, b, p, top) {
  const base = col('#7BACBC'), tip = col('#D6EDF5');
  const plot = (lx, ly, c) => { const [x, y] = toWorld(p, lx, ly); pset(fb, Math.floor(x), Math.floor(y) - top, c); };
  for (let side = 0; side < 4; side++) {
    if (!b.spikes[side]) continue;
    const [nx, ny] = SIDE_N[side], half = side % 2 ? p.hw : p.hh;
    for (let s = -half + 2; s <= half - 2; s += 4) {
      for (let d = 0; d < 4; d++) {
        const out = (nx ? p.hw : p.hh) + d + 0.5;
        plot(nx ? nx * out : s, ny ? ny * out : s, d < 2 ? base : tip);
        if (d === 0) { plot(nx ? nx * out : s - 1, ny ? ny * out : s - 1, base); plot(nx ? nx * out : s + 1, ny ? ny * out : s + 1, base); }
      }
    }
  }
}

// How far the string has drawn him back, 0 to 1 (0: it does not hold him).
export function heldOf(st) { return st.mode === 'tether' && st.tether ? Math.min(1, st.tether.t / T.BEAT) : 0; }

// The veil above a string: a bank of dark, heavy cloud that hides the stage behind it. Its
// tones [deep, mid, lit] are the dark of the cave, deepened, with so much of the light of
// that stage in them: only the undersides of its clouds catch that light.
const VEIL_SHARES = [0.03, 0.13, 0.36];
export function veilTones(pal, stage) {
  const light = hexMix(skyOf(stage + 1), '#F0F2E8', 0.3), base = hexMix(pal.bg, '#04060A', 0.5);
  return VEIL_SHARES.map((t) => hexMix(base, light, t));
}

const CELL = 3;                    // the mist is made of cells this large, like the grain of the rocks
const VEIL_COLS = Math.ceil(T.VIEW_W / CELL), VEIL_ROWS = Math.ceil((T.CEIL_H + 24) / CELL), veilCells = new Float32Array(VEIL_COLS * VEIL_ROWS);
const PUFFS = 11, PUFF_STEP = 21;  // the clouds that hang from its lower edge, and how far apart they are
const lattice = (i, j, s) => (hash2(i * 7 + s, j) & 1023) / 1023;
function noise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const top = lattice(i, j, s) + (lattice(i + 1, j, s) - lattice(i, j, s)) * a, low = lattice(i, j + 1, s) + (lattice(i + 1, j + 1, s) - lattice(i, j + 1, s)) * a;
  return top + (low - top) * b;
}

// Where the lower edge of the veil hangs in column x, in rows below the row of the ceiling:
// round clouds of different sizes side by side, drifting slowly to the right.
export function veilEdge(g, x, frame) {
  const way = PUFFS * PUFF_STEP, drift = frame * 0.12;
  let low = -3;
  for (let i = 0; i < PUFFS; i++) {
    const h = hash2(i, g.stage + 77), r = 9 + h % 10, c = ((i * PUFF_STEP + (h >>> 5) % 9 + drift) % way + way) % way - 24, dx = x - c;
    if (dx > -r && dx < r) low = Math.max(low, Math.sqrt(r * r - dx * dx) * 0.8 - 5);      // at most 10 px below the row, never more than 3 above
  }
  return Math.round(low);
}

// How light the veil is in the cell of column c, r cells above its lower edge, 0 to 1: wide
// banks of cloud that drift slowly to the left, and smaller ones that drift to the right.
export function veilBank(g, c, r, frame) {
  return noise((c + frame * 0.1) / 11, r / 5, g.stage) * 0.65 + noise((c - frame * 0.16) / 4.5, r / 2.5, g.stage + 9) * 0.35;
}

// The veil of a string, its lower edge around row cy of the picture. Wide, slow banks of
// cloud drift through it and smaller ones against them; it is lightest where its clouds hang
// into the cave, their undersides have a lit rim, below them a haze thins out, and its top
// frays. held brightens it. dens < 1: it comes apart (the string has let go), thinning
// everywhere and opening around column hole.
function drawVeil(fb, st, g, cy, pal, held, dens, hole) {
  const frame = Math.floor(st.tick / T.ANIM), tones = veilTones(pal, g.stage).map(col), y0 = cy - T.CEIL_H;
  if (cy + 30 < 0 || y0 > fb.h) return;
  for (let r = 0; r < VEIL_ROWS; r++) for (let c = 0; c < VEIL_COLS; c++) veilCells[r * VEIL_COLS + c] = veilBank(g, c, r, frame);
  const gap = (1 - dens) * 90;
  for (let x = 0; x < fb.w; x++) {
    const edge = cy + veilEdge(g, x, frame), c = Math.floor(x / CELL);
    const here = dens < 1 ? dens * Math.min(1, Math.abs(x + 0.5 - hole) / (gap + 1)) : 1;      // open where he flies through, thin around it
    if (here <= 0) continue;
    for (let y = Math.max(0, y0); y < Math.min(fb.h, edge + 16); y++) {
      const d = DITHER[((y - cy) & 3) * 4 + (x & 3)];
      if (here < 1 && d + 0.5 >= 16 * here) continue;      // thinned out point by point, down to nothing
      if (y >= edge) { if (d < 9 - (y - edge) * 0.6) pset(fb, x, y, tones[0]); continue; }      // the haze below the clouds
      if (y - y0 < 24 && d >= (y - y0) * 16 / 24) continue;                                    // the top frays
      const up = edge - y;
      const v = 0.22 + 0.5 * veilCells[Math.min(VEIL_ROWS - 1, Math.floor(up / CELL)) * VEIL_COLS + c] + 0.3 * Math.max(0, 1 - up / 46) + (up < 3 ? 0.3 : 0) + (d / 16 - 0.5) * 0.24 + 0.14 * held;
      pset(fb, x, y, tones[v < 0.52 ? 0 : v < 0.78 ? 1 : 2]);
    }
  }
}

// The end of a stage: a veil of mist that hides the stage behind it, and below it a string of
// light between two tether nodes (dark Seeker technology with a pale core). The string is a
// band of three lines that swings slowly; beads run from the nodes to its middle on every
// beat and drops fall from it. While it holds the seeker it is a V that grows to five lines,
// light runs along it to his hands and specks fall in towards him. When it has let go the
// veil comes apart around him while he flies through. light.js adds the glow.
function drawGate(fb, st, g, top, pal) {
  const y = Math.floor(g.y) - top, left = T.NODE_X, right = T.VIEW_W - T.NODE_X, tick = st.tick, frame = Math.floor(tick / T.ANIM);
  const pale = col('#F5FAFD'), tint = col(hexMix(skyOf(g.stage + 1), '#F0F2E8', 0.3));
  const caught = !g.open && st.mode === 'tether' && st.tether.stage === g.stage, held = caught ? heldOf(st) : 0;
  if (g.open && st.mode === 'cata' && st.stage === g.stage + 1) {
    const left = st.cata / T.CATA_TICKS;
    drawVeil(fb, st, g, y - T.CEIL_GAP, pal, 0, left * Math.sqrt(left), st.seeker.x);
  }
  if (!g.open) {
    drawVeil(fb, st, g, y - T.CEIL_GAP, pal, held, 1, 0);
    if (caught) {
      const kx = Math.floor(st.seeker.x), ky = Math.floor(st.seeker.y) - top, run = (tick % 16) / 16;
      for (const x0 of [left, right]) {
        const dx = kx - x0, dy = ky - y, n = Math.hypot(dx, dy) || 1, ex = kx - dx / n * 5, ey = ky - dy / n * 5;      // it ends at his hands
        if (held > 0.35) { line(fb, x0, y + 2, ex, ey + 2, tint); line(fb, x0, y - 2, ex, ey - 2, tint); }
        for (const d of [1, -1]) line(fb, x0, y + d, ex, ey + d, held > 0.35 ? pale : tint);
        line(fb, x0, y, ex, ey, pale);
        for (let q = 0; q < 3; q++) {                       // light runs along it into him
          const f = (run + q / 3) % 1, bx = Math.round(x0 + (ex - x0) * f), by = Math.round(y + (ey - y) * f);
          rect(fb, bx - 1, by - 2, 3, 5, pale);
        }
      }
      for (let i = 0; i < 16; i++) {                        // specks of light fall in towards him
        const a = i * 2.4 + hash2(i, 3) % 7, r = 6 + 44 * Math.pow(1 - held, 0.7) * (0.5 + (hash2(i, 9) % 50) / 100);
        pset(fb, Math.round(kx + Math.cos(a) * r), Math.round(ky + Math.sin(a) * r), i % 2 ? tint : pale);
      }
    } else {
      const span = right - left, bead = Math.round((tick % T.BEAT) / T.BEAT * span / 2);
      const swing = (x) => Math.round(Math.sin(x * 0.08 + frame * 0.22) * Math.sin(Math.PI * (x - left) / span));      // a slow wave, a pixel high
      for (let x = left + 3; x <= right - 3; x++) {
        const yy = y + swing(x);
        pset(fb, x, yy - 1, tint); pset(fb, x, yy, pale); pset(fb, x, yy + 1, tint);
      }
      for (const x of [left + bead, right - bead]) rect(fb, x - 1, y + swing(x) - 2, 3, 5, pale);      // a bead of light
      for (let i = 0; i < 5; i++) {                         // drops of light fall from it
        const turn = Math.floor((frame + i * 5) / 16), age = (frame + i * 5) % 16, x = left + 6 + hash2(i, turn) % (span - 12);
        if (age < 11) pset(fb, x, y + 3 + Math.round(age * age * 0.12), age < 6 ? pale : tint);
      }
    }
  }
  const dark = col('#010202'), core = col('#D6EDF5'), swell = !g.open && (caught || tick % T.BEAT < 2 * T.ANIM);
  for (const x of [left, right]) {
    rect(fb, x - 2, y - 5, 5, 11, dark);
    rect(fb, x - 3, y + 3, 7, 2, dark);
    if (swell) { pset(fb, x - 1, y, tint); pset(fb, x + 1, y, tint); pset(fb, x, y - 1, tint); pset(fb, x, y + 1, tint); }      // the core swells on the beat
    pset(fb, x, y, core);
  }
}

function drawSeeker(fb, st, top, art, frame, nudge = null) {
  const k = st.seeker, f = Math.max(0, frame - Math.floor(k.t0 / T.ANIM));
  if (st.mode === 'dead') {
    blit(fb, art.death[deathFrame(f)], Math.round(k.x) - 10, Math.round(k.y) - top - 11);      // every sprite of his carries an outline: one pixel more on every side
    return;
  }
  if (k.invuln > 0 && frame % 2) return;             // blinks on the 12 fps grid while invulnerable
  const b = st.mode === 'ride' ? blockById(st, k.block) : null;
  if (b) {
    // Standing: feet on the side, body along the surface normal.
    const [nx, ny] = sideNormal(poseAt(b, st.clock), k.side);
    const off = nudge && nudge.id === b.id ? nudge : { x: 0, y: 0 };      // he gives way with his block
    blitRot(fb, worn(art.idle[idleFrame(f)], st), k.x - nx * T.R + off.x, k.y - ny * T.R - top + off.y, Math.atan2(nx, -ny), 9, 15, b.dir < 0);
  } else {
    const x = Math.round(k.x) - 9, y = Math.round(k.y) - top - 9, gear = gearOf(st);
    if (st.mode === 'surge') { blit(fb, worn(art.idle[16], st, gear), x, y); return; }      // he rides his pack upright
    const sp = k.vy < 0 || st.mode === 'tether' ? art.roll[rollFrame(f)] : art.fall[fallFrame(f)];
    if (gear.includes('still')) afterimages(fb, sp, x, y, k.vx, k.vy, k.vx < 0);          // stillness: where he just was
    blit(fb, sp, x, y, k.vx < 0);
  }
}

const BAYER = DITHER;
const FOG_MAX = 24;                                                         // the fog stands at most this high above the line
const SWELL_FOG = 16;                                                       // and in a swell this much higher

// How strongly the flood swells now, 0 to 1: rising through the two beats of warning to 0.6,
// to 1 in the first beat of the swell, staying, and back to 0 over its last beat.
export function swellOf(flood) {
  const b = breathOf(flood);
  if (b.phase === 'warn') return 0.6 * b.share;
  if (b.phase !== 'swell') return 0;
  const q = b.share * T.BREATH_SWELL_BEATS;                  // beats into the swell
  return q < 1 ? 0.6 + 0.4 * q : q < T.BREATH_SWELL_BEATS - 1 ? 1 : T.BREATH_SWELL_BEATS - q;
}

// How high the fog stands above the flood line in column x: swells that drift sideways,
// one pixel every two animation frames.
function fogHeight(x, frame) {
  const u = x + (frame >> 1), i = u >> 3, f = (u & 7) / 8;
  const a = hash2(i, 7) % 9, b = hash2(i + 1, 7) % 9;
  return FOG_MAX - 8 + Math.round(a + (b - a) * f);
}

// The Fog of Nothing. Below the flood line it is black. Above it stands a wall of dithered
// fog that frays upward and drifts sideways; wisps rise from it and pale points sink inside.
// Only the line itself hurts, the fog is picture. Every pattern hangs on the line and on the
// 12 fps grid, so nothing shimmers when the camera moves.
function drawFlood(fb, st, top, frame) {
  const y0 = Math.floor(st.flood.y) - top;
  if (y0 - FOG_MAX - SWELL_FOG - 40 > fb.h) return;
  // Its breath: before a swell the fog grows and the surface glows violet, in the swell the fog
  // stands highest and the surface heaves; in the last beat of the swell it settles again.
  const a = swellOf(st.flood), tall = 1 + SWELL_FOG / FOG_MAX * a, heave = 1 + 1.6 * a, violet = col('#654170');
  const body = col('#010202'), deep = col('#151515'), dense = col('#2D2E33'), thin = col('#1C1D22');
  const dither = (x, d) => BAYER[(d & 3) * 4 + (x & 3)];       // d: rows above (or below) the line
  // Close below the seeker its surface gleams, in the pulse in which it is heard: only while it rises.
  const gap = st.flood.y - st.seeker.y, close = gap < T.FLOOD_WARN / 2;
  const gleam = st.flood.on && st.opts.flood && st.mode !== 'dead' && gap < T.FLOOD_WARN && frame % (close ? 4 : 8) < 2 ? col(close ? '#D6EDF5' : '#8A919E') : 0;
  for (let x = 0; x < fb.w; x++) {
    // the surface heaves slowly; s is its row in this column
    const s = y0 + Math.round((Math.sin(x * 0.11 + frame * 0.06) * 1.5 + Math.sin(x * 0.29 - frame * 0.09)) * heave);
    const h = Math.round(fogHeight(x, frame) * tall);
    for (let k = 1; k <= h; k++) {
      const share = k / h;                                      // 0 at the surface, 1 at the top of the fog
      if (dither(x + (frame >> 2), k) < 16 * (1 - share)) pset(fb, x, s - k, share < 0.45 ? dense : thin);
    }
    rect(fb, x, s, 1, fb.h - s, body);
    for (let k = 0; k < 3; k++) if (dither(x, k) < 8) pset(fb, x, s + k, deep);
    if (gleam && (x + frame) % 2 === 0) pset(fb, x, s, gleam);      // a dotted line that runs along the surface
    else if (a > 0 && (x + frame) % 2 === 0) pset(fb, x, s, violet);  // a swell: the surface glows
  }
  for (let i = 0; i < Math.round(24 * a); i++) {                // violet points rising out of it
    const x = 8 + hash2(i, 11) % 164, life = (frame * 2 + i * 7) % 40;
    pset(fb, x, y0 - 4 - life, i % 2 ? violet : col('#8A919E'));
    pset(fb, x, y0 - 3 - life, violet);
  }
  for (let i = 0; i < 6; i++) {                                 // wisps that come loose and rise
    const x = (hash2(i, 3) % 160 + 10 + (frame >> 2)) % fb.w, life = (frame + i * 9) % 24;
    for (let k = 0; k < 6; k++) {
      if ((life + k) % 3 === 0 || (life > 15 && (k + i) % 2)) continue;       // gaps, and thinning out at the end
      pset(fb, x + (k >> 2), y0 - 14 - life + k, k < 2 ? thin : dense);
    }
  }
  for (let i = 0; i < 14; i++) {                                // pale points sinking in the dark
    if ((frame + i) % 6 >= 4) continue;                         // each one rests now and then
    const x = 6 + hash2(i, 5) % 168, y = y0 + 5 + (hash2(i, 6) % 40 + (frame >> 1)) % 44;
    pset(fb, x, y, col(i % 3 ? '#654170' : '#8A919E'));
  }
}

// The light of each power-up. powerTones: a deep tone of it for the heart of its flame, a
// middle one for the body, and the light itself.
const POWER_LIGHT = { shell: '#91CBDE', attune: '#D4C69C', still: hexMix('#654170', '#F0F2E8', 0.4), visor: '#ABE3D9', surge: '#AF634B', heart: '#AD2E41' };
export function powerTones(kind) { const light = POWER_LIGHT[kind]; return [hexMix(light, '#010202', 0.72), hexMix(light, '#010202', 0.4), light]; }

// A power-up: a flame of its own light. It is round below, with a tip above that sways, and
// bright at its edge; in it lies a round, dark heart, where its sign stands in pale light.
// Sparks rise from the tip. It hovers on the 12 fps grid. light.js lets it glow in its light.
function drawPowerup(fb, p, top, frame) {
  const x = Math.floor(p.x), y = Math.floor(p.y) - top + (Math.floor((frame + p.id) / 3) % 2);
  const pale = col('#F5FAFD'), [deep, mid, light] = powerTones(p.kind).map(col), t = frame + p.id * 7;
  for (let dy = -11; dy <= 6; dy++) {
    const tip = dy < -2, hw = tip ? (dy + 11) * 5.6 / 9 : Math.sqrt(36.5 - dy * dy);
    const sway = tip ? Math.round(Math.sin(t * 0.45 + dy * 0.6) * (-2 - dy) / 9 * 1.6) : 0;
    if (hw < 0.5) continue;
    for (let dx = -6; dx <= 6; dx++) {
      const u = Math.abs(dx - sway) / hw;
      if (u > 1) continue;
      pset(fb, x + dx, y + dy, dx * dx + dy * dy <= 13 ? deep : u > 0.62 || dy > 4 ? light : mid);      // the heart is round
    }
  }
  for (let i = 0; i < 3; i++) {                           // sparks rise from its tip
    const age = (t + i * 6) % 18, dx = [-2, 1, 3][i] + (age > 9 ? (i % 2 ? 1 : -1) : 0);
    if (age < 12) pset(fb, x + dx, y - 12 - age, age < 5 ? pale : light);
  }
  icon(fb, SIGNS[p.kind], x - 2, y - 2, pale);
}

// The Shell: eight points of light circling the seeker.
