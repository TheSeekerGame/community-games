// The creatures of the shaft, drawn. Picture only: it reads the run and changes nothing in it.
//
// The sign of danger: whatever takes a heart carries red embers (eyes, a mark, the tips of its
// threads). Whatever only gets in the way has none: it glows pale or gold.
//
// Each kind is drawn in two parts. 'body': what light and shadow fall on, drawn with the world
// before the light. 'glow': what shines by itself, drawn after it. Everything hangs on the
// world clock, so Stillness slows what they do as it slows where they are.
import { T } from '../tuning.js';
import { creatureAt, lurkAt } from '../creatures.js';
import { blockById, poseAt } from '../sim.js';
import { blitRot } from './fb.js';
import { SHEETS } from './sprites.js';
import { ink, dot, ball, rnd, frac, mod, TAU, twinkle, drift, mist } from './sparks.js';

export const HURT = '#FF4632', HURT_HOT = '#FFC2A8', HURT_GLOW = '#FF5A3C';
const ICE = '#F5FAFD', FROST = '#D6EDF5', EMBER = '#FF6A3A', GOLD = '#FFF1C8', STEEL = '#E8F0F6';

// Rows of letters, a letter a colour. The anchor (ax, ay) lands on (X, Y). flip: mirrored;
// move(ch, i, j): [dx, dy] for a pixel; alpha: letter -> share; only / skip: letters drawn or left out.
function grid(fb, rows, inks, X, Y, { ax = 0, ay = 0, flip = false, rot = 0, move = null, alpha = null, a = 1, only = null, skip = null } = {}) {
  for (let j = 0; j < rows.length; j++) { const row = rows[j]; for (let i = 0; i < row.length; i++) {
    const ch = row[i]; if (ch === '.' || (only && !only.includes(ch)) || (skip && skip.includes(ch))) continue;
    let dx = i - ax, dy = j - ay;
    if (move) { const m = move(ch, i, j); dx += m[0]; dy += m[1]; }
    if (flip) dx = -dx;
    for (let k = 0; k < rot; k++) { const q = dx; dx = -dy; dy = q; }      // rot: quarter turns clockwise
    dot(fb, X + dx, Y + dy, inks[ch], a * ((alpha && alpha[ch]) ?? 1));
  } }
}
// Rows of letters as a sprite, for what turns by any angle.
function asSprite(rows, inks) { const w = rows[0].length, px = new Uint32Array(w * rows.length); rows.forEach((row, j) => { for (let i = 0; i < w; i++) if (row[i] !== '.') px[j * w + i] = ink(inks[row[i]]); }); return { w, h: rows.length, px }; }
// A point beside a place, turned by an angle.
const turned = (x, y, dx, dy, a) => [x + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a)];
// A sprite of a sheet with its middle on (X, Y). glow: instead of the sprite, a soft light on each of its red pixels.
function sprite(fb, sp, X, Y, flip, glow = false, rot = 0) {
  const cx = sp.w >> 1, cy = sp.h >> 1, red = ink(HURT);
  for (let j = 0; j < sp.h; j++) for (let i = 0; i < sp.w; i++) {
    const c = sp.px[j * sp.w + (flip ? sp.w - 1 - i : i)]; if (!c) continue;
    let dx = i - cx, dy = j - cy;
    for (let k = 0; k < rot; k++) { const q = dx; dx = -dy; dy = q; }      // rot: quarter turns clockwise
    const x = Math.round(X) + dx, y = Math.round(Y) + dy;
    if (!glow) { if (x >= 0 && x < fb.w && y >= 0 && y < fb.h) fb.px[y * fb.w + x] = c; }
    else if (c === red) { ball(fb, x + 0.5, y + 0.5, 1.9, HURT_GLOW, 0.2); dot(fb, x, y, HURT_HOT, 0.5); }
  }
}
// The spider's body bobs by a pixel between its pictures (its legs stand): by the row of its dark
// underside. Its eyes and the mark on its back, as pixels of the picture, go with the body.
const SPIDER_EYES = [[7, 5], [9, 5]], SPIDER_MARK = [[8, 1], [8, 2], [8, 3]], bobs = new WeakMap();
function spiderBob(sp) {
  if (!bobs.has(sp)) { let row = 6; const dark = ink('#353B44'); for (let j = 0; j < sp.h; j++) if (sp.px[j * sp.w + 8] === dark) row = j; bobs.set(sp, row - 6); }
  return bobs.get(sp);
}
const mirror = (halves) => halves.map(([l, m]) => l + m + [...l].reverse().join(''));

const RAVEN = { ink: { k: '#0B0A10', d: '#23242A', D: '#3A3D47', e: HURT, S: '#C4CED4', L: '#9AA6B4' }, art: [
  'LL...............LL',
  'kdLL...........LLdk',
  '.kddLL..LLL..LLddk.',
  '..kdddLLdDdLLdddk..',
  '...kkddDeDeDddkk...',
  '.....kkdDDDdkk.....',
  '.......kdDdk.......',
  '........kSk........',
  '.........k.........',
] };
const JELLY = { ink: { J: '#D4E0E3', j: '#7C939E', g: '#E3C675', G: GOLD, t: '#9FB4BC', k: '#27303A', R: HURT }, alpha: { J: 0.88, j: 0.62, t: 0.6, k: 0.8, R: 0.9 }, art: [
  '...kkkkk...',
  '.kkJJJJJkk.',
  'kJJjjjjjJJk',
  'kJjjgGgjjJk',
  'kJjjGGGjjJk',
  'kJjjjgjjjJk',
  '.kJJJJJJJk.',
  '..t.t.t.t..',
  '..t.t.t.t..',
  '.t..t.t..t.',
  '.t.t...t.t.',
  '..t.t.t.t..',
  '..R..t..R..',
  '.R...R...R.',
  '.....R.....',
] };
const MOTH = { ink: { W: '#C6C1AA', w: '#8A8873', g: '#E3C675', B: '#3A3A30', G: '#FFE9A0', a: '#9A977F', k: '#1A1C16' }, art: [
  '.kk....a.a....kk.',
  'kWWkk...k...kkWWk',
  'kWwWWk..k..kWWwWk',
  'kWwgwWk.k.kWwgwWk',
  '.kWwwWWkBkWWwwWk.',
  '..kkWWWkBkWWWkk..',
  '...kwwWkBkWwwk...',
  '..kwwwk.G.kwwwk..',
  '..kwwk..G..kwwk..',
  '...kk...g...kk...',
] };

const WYRM = { ink: { L: '#D6EDF5', l: '#7BACBC', d: '#465B7D', k: '#141A28', w: HURT, T: '#F5FAFD' }, art: [
  '..........L..L',
  '.........lL.lL',
  '....kkkkklkklk',
  '..kkLLLLllllk.',
  '.kLLLwLlllddk.',
  'kLLLLlllldddk.',
  'kTlTllllddkk..',
  '.kkkklldddk...',
  '..kTkTkkkk....',
  '...k.k........',
] };
const EEL = { ink: { v: '#4B3358', V: '#7A5A8C', w: HURT, T: '#D9CFE0', k: '#120D18' }, art: [
  '..kkkk...',
  '.kVVVvkk.',
  'kVvvwvvvk',
  'kvvvvvTTk',
  '.kkvvkk..',
  '...kk....',
] };
const OWL = { ink: { k: '#0C090C', d: '#2B2228', D: '#46383F', E: '#FF7A4A', e: HURT, o: '#FFE0C0', m: '#8C7438', r: '#AD2E41', L: '#6A5560' }, art: [
  'k...........k',
  'kL.........Lk',
  'kdL.......Ldk',
  'kddLLLLLLLddk',
  'kddDDDDDDDddk',
  'kdEeDDDDDeEdk',
  'kdeoDDmDDoedk',
  'kdDDDDmDDDDdk',
  'kddDrDDDrDddk',
  '.kdDDrDrDDdk.',
  '.kdDrDDDrDdk.',
  '..kdDDrDDdk..',
  '...kdDDDdk...',
  '....km.mk....',
], fly: mirror([
  ['LL...........', '.'],
  ['kdLL.........', '.'],
  ['.kddLLL...L..', '.'],
  ['..kdddDLLLdLL', 'L'],
  ['...kkdDDDkdEo', 'D'],
  ['.....kkdDDkdD', 'm'],
  ['.......kkdDkr', 'D'],
  ['.........kkkD', 'r'],
  ['...........kd', 'D'],
  ['............k', 'm'],
]) };
const NEWT = { ink: { k: '#140E10', d: '#3A2C30', D: '#5E484A', e: '#FF8A3A', o: HURT, L: '#7A6064' }, art: [
  '..............kkkk..',
  '....kkkkkkkkkkLLoDk.',
  '.kkkLeLLeLLeLLDDDDDk',
  'kdddDDDDDDDDDDDkkkk.',
  '.kkkkdkkkkkkdkk.....',
  '....kdk....kdk......',
  '....kk.....kk.......',
], step: [
  '..............kkkk..',
  '....kkkkkkkkkkLLoDk.',
  '.kkkLeLLeLLeLLDDDDDk',
  'kdddDDDDDDDDDDDkkkk.',
  '.kkkkkdkkkkkkdk.....',
  '.....kdk....kdk.....',
  '.....kk.....kk......',
] };
const NEWT_SP = [asSprite(NEWT.art, NEWT.ink), asSprite(NEWT.step, NEWT.ink)];
const HAWK = { ink: { k: '#0B0A10', d: '#2A303B', D: '#4A5362', e: HURT, S: '#D4C69C', L: '#EDF0F1' }, dive: [
  '.....k.....',
  'L...kdk...L',
  'kL..kdk..Lk',
  'kdL.kDk.Ldk',
  'kddLkDkLddk',
  'kdddDDDdddk',
  '.kddDDDddk.',
  '.kdDeDeDdk.',
  '..kdDDDdk..',
  '..kdDDDdk..',
  '...kDDDk...',
  '...kDSDk...',
  '....kSk....',
  '....kSk....',
  '.....k.....',
], hover: mirror([
  ['LL.........', '.'],
  ['kdLL.......', '.'],
  ['.kddLLL..LL', 'L'],
  ['..kdddDLkDe', 'D'],
  ['...kkdDDDDD', 'S'],
  ['.....kkdDDD', 'S'],
  ['.......kkdD', 'D'],
  ['.........kk', 'k'],
]) };
const CRAB = { ink: { C: '#B5E0EC', c: '#5F7FA6', S: '#8A8076', s: '#5A5048', K: '#C2CBD6', k: '#14121A', e: HURT, L: '#B8AEA2' }, art: [
  '.....C.....C.....',
  '....CcC...CcC.C..',
  '...CccC.C.CcCCcC.',
  '..kCccCkCkCcCkcCk',
  '.kLLLLLLLLLLLLLk.',
  '.kSSSSSSSSSSSSSk.',
  'KKkSseSSSSSeSSkKK',
  'K.KkSssssssSskK.K',
  'KKkkssssssssskkKK',
  '.K..kkkkkkkkk..K.',
  '...k..k...k..k...',
  '...k..k...k..k...',
] };

// Where a moth is in its circle: two swings each way and a jerk now and then.
export function mothAt(e, t) {
  const R = T.CREATURES.moth.roam, q = t + e.id * 0.37, j = Math.floor(q * 7);
  return [e.x + R * (0.5 * Math.sin(q * 2.9) + 0.36 * Math.sin(q * 7.1 + 1.3)) + (rnd(j, 60) - 0.5) * 3.4, e.y + R * 0.85 * (0.5 * Math.cos(q * 2.3 + 0.4) + 0.36 * Math.sin(q * 6.3)) + (rnd(j, 61) - 0.5) * 3.4];
}

// Each kind: (fb, e, p, t, pass, frame, art), with p where it is on the screen.
const KINDS = {
  bat(fb, e, p, t, pass, frame, art) {                  // steel on its wings, and its eyes leave a trace
    const sp = art.bat[mod(frame + e.id, art.bat.length)], flip = p.right === !!SHEETS.bat.left;
    if (pass === 'body') { sprite(fb, sp, p.x, p.y, flip); return; }
    sprite(fb, sp, p.x, p.y, flip, true);
    const d = p.right ? -1 : 1; for (let k = 1; k <= 3; k++) dot(fb, p.x + d * (1 + k * 2), p.y + 1, HURT, 0.34 - k * 0.1);
    twinkle(fb, p.x, p.y - 1, t, { n: 1, rx: 9, ry: 2, hex: STEEL, life: 0.45, seed: 70 + e.id, a: 0.8 });
  },
  swarm(fb, e, p, t, pass, frame, art) {                // six small ones, a violet haze, embers of the deep among them
    if (pass === 'glow') { ball(fb, p.x, p.y, 24, '#654170', 0.07); drift(fb, p.x, p.y + 8, t, { n: 6, vy: -8, spread: 22, life: 1.6, hex: EMBER, a: 0.55, seed: 71 + e.id }); }
    T.CREATURES.swarm.flock.forEach(([ox, oy], i) => {
      const x = p.x + (p.right ? ox : -ox) + Math.round(1.5 * Math.sin(t * 2.3 + i * 1.9)), y = p.y + oy + Math.round(1.5 * Math.sin(t * 4.1 + i * 2.4));
      sprite(fb, art.batlet[mod(frame + i * 2 + e.id, art.batlet.length)], x, y, p.right === (i % 2 === 0), pass === 'glow');
    });
  },
  raven(fb, e, p, t, pass) {                            // steel on the edge of its wings, snow shaken from them
    const sh = 0.3 * Math.sin(t * 5), move = (ch, i) => [0, Math.round(sh * Math.max(0, Math.abs(i - 9) - 2))];
    if (pass === 'body') { drift(fb, p.x, p.y + 3, t, { n: 4, vy: 11, spread: 9, life: 0.9, hex: ICE, a: 0.55, sway: 1.2, seed: 80 + e.id }); grid(fb, RAVEN.art, RAVEN.ink, p.x, p.y, { ax: 9, ay: 4, move }); return; }
    for (const ex of [-1, 1]) { ball(fb, p.x + ex + 0.5, p.y + 0.5, 1.8, HURT_GLOW, 0.2); dot(fb, p.x + ex, p.y, HURT_HOT, 0.55); }
    twinkle(fb, p.x, p.y - 2, t, { n: 2, rx: 9, ry: 2, hex: '#FFFFFF', life: 0.4, seed: 81 + e.id });
  },
  jelly(fb, e, p, t, pass) {                            // light rises in its bell, sparks fall from its threads
    const beat = frac(t / 1.8), squeeze = beat < 0.25;
    const move = (ch, i, j) => (j < 7 ? [squeeze && Math.abs(i - 5) > 3 ? (i < 5 ? 1 : -1) : 0, 0] : [Math.round(1.3 * Math.sin(t * 2.4 + j * 0.8) * (j - 6) / 8), squeeze ? -1 : 0]);
    if (pass === 'body') { grid(fb, JELLY.art, JELLY.ink, p.x, p.y, { ax: 5, ay: 3, move, alpha: JELLY.alpha }); return; }
    const q = 0.7 + 0.3 * Math.sin(t * 2);
    ball(fb, p.x + 0.5, p.y + 0.5, 11, '#C9D6DA', 0.07); ball(fb, p.x + 0.5, p.y + 0.5, 7, GOLD, 0.13 * q);
    grid(fb, JELLY.art, JELLY.ink, p.x, p.y, { ax: 5, ay: 3, move, only: 'gG' });
    grid(fb, JELLY.art, { R: HURT_GLOW }, p.x, p.y, { ax: 5, ay: 3, move, only: 'R', a: 0.6 }); ball(fb, p.x + 0.5, p.y + 10, 5, HURT_GLOW, 0.1);
    twinkle(fb, p.x + 0.5, p.y, t, { n: 2, rx: 8, ry: 6, hex: GOLD, life: 0.8, seed: 82 + e.id, a: 0.9 });
    drift(fb, p.x + 0.5, p.y - 3, t, { n: 3, vy: -6, spread: 4, life: 1.3, hex: GOLD, a: 0.6, seed: 83 + e.id });
    drift(fb, p.x + 0.5, p.y + 12, t, { n: 3, vy: 8, spread: 4, life: 0.8, hex: HURT_GLOW, a: 0.7, sway: 0.5, seed: 84 + e.id });
  },
  moth(fb, e, p, t, pass, frame, art, top) {            // it flutters wildly in its circle and leaves gold dust
    const [mx, my] = mothAt(e, t), x = Math.round(mx), y = Math.round(my) - top, s = [1, 0.75, 0.45, 0.75][mod(Math.floor(t * 16), 4)];
    if (pass === 'body') { grid(fb, MOTH.art, MOTH.ink, x, y, { ax: 8, ay: 4, move: (ch, i) => [Math.round((i - 8) * s) - (i - 8), 0] }); return; }
    for (let k = 1; k <= 12; k++) { const [qx, qy] = mothAt(e, t - k * 0.045); dot(fb, qx + (rnd(k, 62) - 0.5) * 2, qy - top + 4 + k * 0.35, k % 3 ? '#E3C675' : GOLD, 0.6 * (1 - k / 13)); }
    const q = 0.7 + 0.3 * Math.sin(t * 3.1);
    ball(fb, x + 0.5, y + 4, 9, '#FFE9A0', 0.12 * q); ball(fb, x + 0.5, y + 4, 3.5, '#FFE9A0', 0.32 * q);
    grid(fb, MOTH.art, MOTH.ink, x, y, { ax: 8, ay: 4, only: 'Gg' });
    twinkle(fb, x, y + 2, t, { n: 2, rx: 9, ry: 7, hex: GOLD, life: 0.5, seed: 63 + e.id, a: 0.9 });
  },
  wisp(fb, e, p, t, pass) {                             // a cold light with three shards around it: it only looks like a point of light
    const y = p.y + Math.round(1.5 * Math.sin(t * 1.7 + e.id)), arm = 2 + (Math.sin(t * 6 + e.id) > 0.3 ? 1 : 0), q = 0.75 + 0.25 * Math.sin(t * 3.3);
    if (pass === 'body') { for (let i = 0; i < 3; i++) { const a = t * 1.3 + i * TAU / 3, sx = Math.round(p.x + Math.cos(a) * 9), sy = Math.round(y + Math.sin(a) * 6); dot(fb, sx, sy - 1, FROST); dot(fb, sx, sy, '#91CBDE'); dot(fb, sx - 1, sy, '#91CBDE', 0.7); dot(fb, sx + 1, sy, '#91CBDE', 0.7); dot(fb, sx, sy + 1, '#465B7D'); } return; }
    ball(fb, p.x + 0.5, y + 0.5, 9, '#91CBDE', 0.12 * q); ball(fb, p.x + 0.5, y + 0.5, 4.5, FROST, 0.3 * q);
    for (let k = 1; k <= arm; k++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(fb, p.x + dx * k, y + dy * k, FROST, 1 - k * 0.18);
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) dot(fb, p.x + dx, y + dy, '#91CBDE', 0.8);
    dot(fb, p.x, y, '#FFFFFF');
    twinkle(fb, p.x, y, t, { n: 3, rx: 13, ry: 10, hex: ICE, life: 0.55, seed: 87 + e.id });
    drift(fb, p.x, y + 4, t, { n: 3, vy: 8, spread: 5, life: 1.1, hex: FROST, a: 0.6, sway: 1, seed: 88 + e.id });
  },
  wyrm(fb, e, p, t, pass, frame, art, top, st) {        // a chain of ice behind a horned head; frost around it, a glint down its scales, its breath before it
    const s = T.CREATURES.wyrm, d = p.right ? -1 : 1, pts = p.parts.map(([x, y, r]) => [x, y - top, r]), [hx, hy] = pts[0];
    // it comes out of a wall and goes into one: what it would draw over the walls is put back
    const y0 = Math.max(0, Math.round(hy) - 30), y1 = Math.min(fb.h, Math.round(hy) + 30), keep = [];
    for (let y = y0; y < y1; y++) for (let x = 0; x < fb.w; x++) if (x < T.WALL || x >= fb.w - T.WALL) keep.push(fb.px[y * fb.w + x]);
    if (pass === 'body') {
      for (let i = pts.length - 1; i >= 1; i--) ball(fb, pts[i][0], pts[i][1], pts[i][2] + 1, '#141A28');
      for (let i = pts.length - 1; i >= 1; i--) {
        const [x, y, r] = pts[i];
        ball(fb, x, y, r, '#465B7D'); ball(fb, x - r * 0.25, y - r * 0.4, r * 0.55, '#7BACBC');
        if (r > 2.4) dot(fb, x - 1, y - r + 1, FROST, 0.9);
        if (i % 2 === 1 && i < pts.length - 1) { dot(fb, x, y - r - 1, FROST); dot(fb, x, y - r - 2, FROST); dot(fb, x + d, y - r - 1, '#7BACBC'); dot(fb, x, y - r - 3, ICE, 0.7); }
      }
      const tail = pts.at(-1); dot(fb, tail[0] + d * 3, tail[1], FROST); dot(fb, tail[0] + d * 4, tail[1] - 1, FROST); dot(fb, tail[0] + d * 4, tail[1] + 1, '#7BACBC');
      grid(fb, WYRM.art, WYRM.ink, Math.round(hx), Math.round(hy), { ax: 7, ay: 5, flip: p.right });
      for (const i of [2, 5, 8]) drift(fb, pts[i][0], pts[i][1] + pts[i][2], t, { n: 2, vy: 10, spread: 2, life: 0.9, hex: FROST, a: 0.7, sway: 0.8, seed: i + e.id });
    } else {
      const ex = Math.round(hx) + (p.right ? 2 : -2), ey = Math.round(hy) - 1;
      ball(fb, hx, hy, 10, '#91CBDE', 0.1); ball(fb, ex + 0.5, ey + 0.5, 3, HURT_GLOW, 0.6); dot(fb, ex, ey, HURT_HOT, 0.7);      // its eye burns: the one red thing on all that ice
      const g = mod(Math.floor(t * 11), 17); if (g >= 1 && g < pts.length) { const [x, y, r] = pts[g]; dot(fb, x, y - r + 1, '#FFFFFF'); dot(fb, x - 1, y - r + 1, '#FFFFFF', 0.6); dot(fb, x + 1, y - r + 1, '#FFFFFF', 0.6); dot(fb, x, y - r, '#FFFFFF', 0.6); }
      twinkle(fb, hx + d * 28, hy, t, { n: 4, rx: 30, ry: 10, hex: ICE, life: 0.6, seed: 12 + e.id });
      const since = frac(st.clock / (s.puff * T.BEAT) + e.phase) * s.puff * T.BEAT;      // its breath: frost that drifts ahead of it for half a beat
      if (since < T.BEAT / 2) for (let k = 0; k < 12; k++) { const v = frac(since / (T.BEAT / 2) + k / 12); dot(fb, hx - d * (9 + v * 26), hy + 2 + (k % 3 - 1) * v * 7, k % 2 ? FROST : '#91CBDE', 0.9 * (1 - v)); }
    }
    let n = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < fb.w; x++) if (x < T.WALL || x >= fb.w - T.WALL) fb.px[y * fb.w + x] = keep[n++];
  },
  observer(fb, e, p, t, pass, frame, art) {             // cold steel: a halo, two glints that circle its ring; its beam from its eye to the other wall
    const d = e.side ? -1 : 1, ex = p.x + d * 9, wall = e.side ? T.WALL : fb.w - T.WALL - 1, far = Math.abs(wall - ex);
    if (pass === 'body') { sprite(fb, art.observer[mod(Math.floor(t * 4), art.observer.length)], p.x, p.y, !e.side); return; }
    ball(fb, p.x, p.y, 24, '#DCEFF5', 0.06);
    for (const off of [0, Math.PI]) { const ang = t * 1.4 + off, gx = Math.round(p.x + Math.cos(ang) * 17), gy = Math.round(p.y + Math.sin(ang) * 17.5); dot(fb, gx, gy, '#FFFFFF', 0.95); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(fb, gx + dx, gy + dy, '#FFFFFF', 0.45); }
    if (p.beam === 'off') return;
    const on = p.beam === 'on';
    if (!on) {                                          // the warning: a thin line, and light that gathers at its eye
      for (let k = 4; k < far; k += 3) dot(fb, ex + d * k, p.y, HURT, 0.45 + 0.2 * Math.sin(t * 20));
      for (let k = 0; k < 7; k++) { const v = frac(t * 2.2 + k / 7), ang = k * 0.9 + t; dot(fb, ex + Math.cos(ang) * 13 * (1 - v), p.y + Math.sin(ang) * 13 * (1 - v), HURT_HOT, v); }
    } else {
      const w = 0.8 + 0.2 * Math.sin(t * 40);
      for (let k = 3; k <= far; k++) { dot(fb, ex + d * k, p.y - 2, HURT_GLOW, 0.22); dot(fb, ex + d * k, p.y + 2, HURT_GLOW, 0.22); dot(fb, ex + d * k, p.y - 1, HURT, 0.75 * w); dot(fb, ex + d * k, p.y + 1, HURT, 0.75 * w); dot(fb, ex + d * k, p.y, '#FFE9E0', w); }
      ball(fb, wall + 0.5, p.y + 0.5, 4, HURT_GLOW, 0.4);
      twinkle(fb, wall, p.y, t, { n: 4, rx: 4, ry: 5, hex: '#FFE9E0', life: 0.22, seed: 74 + e.id });
    }
    ball(fb, ex + 0.5, p.y + 0.5, 5, HURT_GLOW, on ? 0.5 : 0.25); for (let i = -2; i <= 2; i++) dot(fb, ex + i, p.y, on ? '#FFE9E0' : HURT, 0.9);
  },
  opi(fb, e, p, t, pass, frame, art, top, st) {         // it grows out of its wall; breathing in, it bows down and the air runs to its mouth
    const s = T.CREATURES.opi, d = e.side ? -1 : 1, u = frac(st.clock / (s.beats * T.BEAT) + e.phase);
    if (pass === 'body') {
      let sp, ax;
      if (p.inhale) { sp = art.opiInhale[Math.min(art.opiInhale.length - 1, Math.floor((u - 0.5) * 2 * art.opiInhale.length))]; ax = 31; }
      else { const k = mod(Math.floor(t * 5), 8); sp = art.opiPrepare[k < 5 ? k : 8 - k]; ax = 14; }
      if (e.side) blitRot(fb, sp, p.x, p.y + 0.5, -Math.PI / 2, ax + 0.5, 32.5, false); else blitRot(fb, sp, p.x, p.y + 0.5, Math.PI / 2, sp.w - 1 - ax + 0.5, 32.5, true);
      return;
    }
    const hx = p.inhale ? p.x + d * 9 : p.x + d * 26, hy = p.inhale ? p.y + 24 : p.y;
    ball(fb, hx, hy, 10, '#8CA893', 0.08);
    twinkle(fb, hx, hy, t, { n: 3, rx: 10, ry: 9, hex: '#D4E6B4', life: 1.1, seed: 75 + e.id, a: 0.75, plus: false });
    drift(fb, hx, hy, t, { n: 3, vy: -4, spread: 8, life: 2, hex: '#B9CF94', a: 0.55, sway: 2.5, seed: 76 + e.id });
    if (!p.inhale) return;
    const mx = p.x + d * s.mouth[0], my = p.y + s.mouth[1];
    for (let k = 0; k < 9; k++) {                       // the air it draws in: pale strokes that run to its mouth from all around
      const v = frac(t * 1.6 + k / 9), ang = -1.2 + k * 0.3, r = 14 + (1 - v) * (s.reach * 0.6), sx = mx + d * Math.cos(ang) * r, sy = my + Math.sin(ang) * r;
      for (let q = 0; q < 3; q++) dot(fb, sx - d * Math.cos(ang) * q, sy - Math.sin(ang) * q, '#C4CED4', 0.55 * v);
    }
  },
  spider(fb, e, p, t, pass, frame, art, top, st) {      // a glint runs down its thread, frost falls from it; its eyes and the mark down its back burn red
    const sp = art.spider[mod(Math.floor(t * 6), art.spider.length)], bob = spiderBob(sp), at = (i, j) => [p.x + i - 7, p.y + 2 + j - 4 + bob];
    const b = blockById(st, e.block), from = b ? Math.hypot(b.w, b.h) / 2 * 0.85 : 0, ax = e.ax, ay = e.ay - top, dx = Math.sin(p.a), dy = Math.cos(p.a);
    if (pass === 'body') {
      for (let k = from; k <= e.len - 4; k++) dot(fb, ax + dx * k, ay + dy * k, '#C4CED4', 0.5);
      drift(fb, p.x, p.y + 7, t, { n: 3, vy: 10, spread: 5, life: 1, hex: FROST, a: 0.6, sway: 0.8, seed: 72 + e.id });
      sprite(fb, sp, p.x, p.y + 2, false);
      for (const [i, j] of SPIDER_EYES) dot(fb, ...at(i, j), HURT);
      for (const [i, j] of SPIDER_MARK) dot(fb, ...at(i, j), HURT);
      return;
    }
    const beat = 0.5 + 0.5 * Math.sin(t * 5 + e.id);        // the mark smoulders
    ball(fb, p.x + 1.5, p.y + 2.5 + bob, 6.5, HURT_GLOW, 0.06 + 0.05 * beat);
    for (const [i, j] of SPIDER_EYES) { const [x, y] = at(i, j); ball(fb, x + 0.5, y + 0.5, 1.6, HURT_GLOW, 0.2); dot(fb, x, y, HURT_HOT, 0.55); }
    { const [x, y] = at(8, 2); ball(fb, x + 0.5, y + 0.5, 2.2, HURT_GLOW, 0.1 + 0.2 * beat); dot(fb, x, y, HURT_HOT, 0.2 + 0.5 * beat); }
    drift(fb, p.x + 1, p.y + 6 + bob, t, { n: 2, vy: 9, spread: 2, life: 0.9, hex: HURT_GLOW, a: 0.75, sway: 0.4, seed: 74 + e.id });      // embers drip from it
    const k = from + frac(t * 0.55) * 1.6 * (e.len - from); if (k < e.len - 4) { dot(fb, ax + dx * k, ay + dy * k, '#FFFFFF'); dot(fb, ax + dx * (k - 1), ay + dy * (k - 1), '#FFFFFF', 0.5); }
    twinkle(fb, p.x, p.y + 1, t, { n: 2, rx: 6, ry: 3, hex: ICE, life: 0.55, seed: 73 + e.id });
  },
  newt(fb, e, p, t, pass) {                             // around its rock, turning with it; small flames on its back
    const pulse = 0.6 + 0.4 * Math.sin(t * 4), sp = NEWT_SP[mod(Math.floor(t * 5), 2)];
    if (pass === 'body') { blitRot(fb, sp, p.x + 0.5, p.y + 0.5, p.a, 10, 3.5); return; }
    for (const [gx, gy] of [[-5, -1.5], [-2, -1.5], [1, -1.5]]) { const [x, y] = turned(p.x, p.y, gx, gy, p.a); dot(fb, x, y, '#FFB45A', pulse); ball(fb, x + 0.5, y + 0.5, 3, '#FF8A3A', 0.14 * pulse); }
    { const [x, y] = turned(p.x, p.y, 6, -2.5, p.a); ball(fb, x + 0.5, y + 0.5, 1.9, HURT_GLOW, 0.22); dot(fb, x, y, HURT_HOT, 0.55); }      // its eye
    for (let k = 1; k <= 5; k++) { const [x, y] = turned(p.x, p.y, -10 - k * 4, 2, p.a); dot(fb, x, y, '#FF8A3A', 0.6 - k * 0.1); }      // the embers it leaves
    const [bx, by] = turned(p.x, p.y, 0, -2, p.a);
    drift(fb, bx, by - 1, t, { n: 5, vy: -9, spread: 5, life: 0.6, hex: '#FFB45A', a: 0.8, sway: 0.8, seed: 85 + e.id });
    drift(fb, bx, by - 2, t, { n: 2, vy: -13, spread: 4, life: 1.1, hex: '#FF8A3A', a: 0.6, seed: 86 + e.id });
  },
  crab(fb, e, p, t, pass) {                             // on its wall: its crystals sparkle, its claws flash when it snaps
    const side = e.side ? 1 : -1, rot = e.side ? 3 : 1, glint = mod(Math.floor(t * 4), 9), move = (ch, i) => (ch === 'K' ? [i < 8 ? (p.snap ? 1 : 0) : (p.snap ? -1 : 0), p.snap ? -2 : 0] : [0, 0]);
    if (pass === 'body') { grid(fb, CRAB.art, CRAB.ink, p.x, p.y, { ax: 8, ay: 12, rot, move }); if (glint < 2) grid(fb, ['C'], { C: '#FFFFFF' }, p.x, p.y, { ax: 8 - [5, 11][glint], ay: 12, rot }); return; }
    for (const i of [5, 11]) { let dx = i - 8, dy = 6 - 12; for (let k = 0; k < rot; k++) { const q = dx; dx = -dy; dy = q; } ball(fb, p.x + dx + 0.5, p.y + dy + 0.5, 1.8, HURT_GLOW, 0.2); dot(fb, p.x + dx, p.y + dy, HURT_HOT, 0.55); }
    const cx = p.x - side * 11;
    ball(fb, cx, p.y, 6, '#91CBDE', 0.12);
    twinkle(fb, cx, p.y, t, { n: 3, rx: 3, ry: 8, hex: '#FFFFFF', life: 0.5, seed: 92 + e.id });
    drift(fb, cx, p.y + 4, t, { n: 2, vy: 8, spread: 3, life: 1, hex: FROST, a: 0.55, sway: 0.6, seed: 93 + e.id });
    if (p.snap) for (const dy of [-9, 9]) { dot(fb, p.x - side * 8, p.y + dy, '#FFFFFF'); dot(fb, p.x - side * 9, p.y + dy, '#FFFFFF', 0.6); dot(fb, p.x - side * 8, p.y + dy - 1, '#FFFFFF', 0.5); dot(fb, p.x - side * 8, p.y + dy + 1, '#FFFFFF', 0.5); }
  },
  owl(fb, e, p, t, pass) {                              // embers rise from its feathers; woken, its eyes flare
    const pulse = 0.65 + 0.35 * Math.sin(t * 2.6), blink = !p.warn && mod(t, 3.4) > 3.25;
    if (p.fly) {
      const sh = 0.22 * Math.sin(t * 7), move = (ch, i) => [0, Math.round(sh * Math.max(0, Math.abs(i - 13) - 4))];
      if (pass === 'body') { grid(fb, OWL.fly, OWL.ink, p.x, p.y, { ax: 13, ay: 4, move, skip: 'r' }); grid(fb, OWL.fly, OWL.ink, p.x, p.y, { ax: 13, ay: 4, move, only: 'r', a: pulse }); return; }
      for (const ex of [-2, 2]) { ball(fb, p.x + ex + 0.5, p.y + 0.5, 2, HURT_GLOW, 0.2); dot(fb, p.x + ex, p.y, HURT_HOT, 0.55); }
      drift(fb, p.x, p.y + 2, t, { n: 7, vy: -7, spread: 13, life: 0.9, hex: EMBER, a: 0.7, seed: 77 + e.id });
      return;
    }
    if (pass === 'body') {
      const wall = e.side ? fb.w - T.WALL : T.WALL, d = e.side ? -1 : 1;      // its perch: a ledge of the wall
      for (let i = 0; i < T.CREATURES.owl.perch + 6; i++) { dot(fb, wall + d * i - (e.side ? 1 : 0), p.y + 8, '#AF634B'); dot(fb, wall + d * i - (e.side ? 1 : 0), p.y + 9, '#353B44'); if (i < T.CREATURES.owl.perch + 3) dot(fb, wall + d * i - (e.side ? 1 : 0), p.y + 10, '#2D2E33'); }
      grid(fb, OWL.art, OWL.ink, p.x, p.y, { ax: 6, ay: 7, skip: 'r' });
      if (blink) grid(fb, OWL.art, { E: '#46383F', e: '#2B2228', o: '#2B2228' }, p.x, p.y, { ax: 6, ay: 7, only: 'Eeo' });
      grid(fb, OWL.art, OWL.ink, p.x, p.y, { ax: 6, ay: 7, only: 'r', a: pulse });
      return;
    }
    ball(fb, p.x + 0.5, p.y + 2, 11, '#E8642A', 0.06);
    drift(fb, p.x + 0.5, p.y - 3, t, { n: 5, vy: -11, spread: 6, life: 1.3, hex: EMBER, a: 0.75, seed: 78 + e.id });
    if (blink) return;
    const r = p.warn ? 4.5 + Math.sin(t * 22) : 2.6, a = p.warn ? 0.6 : 0.16;      // woken, its eyes flare
    ball(fb, p.x - 3, p.y - 0.5, r, HURT_GLOW, a); ball(fb, p.x + 4, p.y - 0.5, r, HURT_GLOW, a);
    grid(fb, OWL.art, OWL.ink, p.x, p.y, { ax: 6, ay: 7, only: 'Eeo' });
  },
  hawk(fb, e, p, t, pass) {                             // steel on its wings; a line of red hangs below it; sparks tear from it when it dives
    const s = T.CREATURES.hawk;
    if (p.dive) {
      if (pass === 'body') { for (let k = 0; k < 14; k++) { dot(fb, p.x - 4, p.y - 9 - k, ICE, 0.4 * (1 - k / 14)); dot(fb, p.x + 4, p.y - 9 - k, ICE, 0.4 * (1 - k / 14)); dot(fb, p.x, p.y - 10 - k * 1.4, ICE, 0.3 * (1 - k / 14)); } grid(fb, HAWK.dive, HAWK.ink, p.x, p.y, { ax: 5, ay: 7 }); return; }
      for (const ex of [-1, 1]) { ball(fb, p.x + ex + 0.5, p.y + 0.5, 1.8, HURT_GLOW, 0.2); dot(fb, p.x + ex, p.y, HURT_HOT, 0.55); }
      drift(fb, p.x, p.y - 9, t, { n: 6, vy: -26, spread: 4, life: 0.45, hex: ICE, a: 0.85, sway: 0.4, seed: 89 + e.id });
      return;
    }
    const sh = 0.25 * Math.sin(t * (p.warn ? 18 : 9)), move = (ch, i) => [0, Math.round(sh * Math.max(0, Math.abs(i - 11) - 3))];
    if (pass === 'body') { grid(fb, HAWK.hover, HAWK.ink, p.x, p.y, { ax: 11, ay: 3, move }); return; }
    for (const ex of [-1, 1]) { ball(fb, p.x + ex + 0.5, p.y + 0.5, 1.8, HURT_GLOW, 0.2); dot(fb, p.x + ex, p.y, HURT_HOT, 0.55); }
    twinkle(fb, p.x, p.y - 1, t, { n: 2, rx: 11, ry: 2, hex: '#FFFFFF', life: 0.4, seed: 91 + e.id });
    if (e.t0 >= 0 && !p.warn) return;                   // on its way back up it has no line
    const w = frac(t / 1.2), reach = p.warn ? s.drop : s.below * 0.75;      // where it will come down
    for (let k = 8; k < reach; k += p.warn ? 1 : 2) dot(fb, p.x, p.y + k, HURT, p.warn ? 0.55 + 0.3 * Math.sin(t * 30) : 0.15 + 0.45 * Math.max(0, 1 - Math.abs(k / reach - w) * 3));
  },
  void(fb, e, p, t, pass, frame, art, top, st) {        // a black disc with an eye, in violet light: it looks at him
    const flip = st.seeker.x < p.x, pupil = () => { for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) dot(fb, p.x + (flip ? -3 - i : 2 + i), p.y - 1 + k, HURT); };
    const face = () => sprite(fb, art.voidFace[0], p.x, p.y, flip);
    if (pass === 'body') { sprite(fb, art.voidBody[0], p.x, p.y, false, false, mod(Math.floor(t * 5), 4)); face(); pupil(); return; }
    const q = 0.8 + 0.2 * Math.sin(t * 1.9);
    ball(fb, p.x, p.y, 21, '#654170', 0.1 * q); ball(fb, p.x, p.y, 14, '#8A5CA8', 0.12 * q);
    mist(fb, p.x, p.y, t, { r: 12.5, n: 8, hex: '#8A5CA8', a: 0.2, size: 3.2 });
    mist(fb, p.x, p.y, -t * 0.7, { r: 15, n: 5, hex: '#C9A6E8', a: 0.1, size: 2.2, wob: 3 });
    for (let k = 0; k < 8; k++) { const u = frac(t * 0.45 + k / 8), r = 25 - 15 * u, ang = k * 2.4 + u * 4.5 + t * 0.2; dot(fb, p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r * 0.92, '#D9BFF2', 0.85 * u); }      // light that falls into it
    face();
    for (let k = 0; k < 36; k++) { const ang = k * TAU / 36; dot(fb, p.x - 0.5 + Math.cos(ang) * 8.6, p.y - 0.5 + Math.sin(ang) * 8.6, '#C9A6E8', 0.3 + 0.3 * Math.sin(ang * 3 + t * 4)); }      // its rim
    ball(fb, p.x + (flip ? -3 : 3), p.y, 5.5, HURT_GLOW, 0.2); pupil();
  },
};

// Draws one creature. pass: 'body' or 'glow'. top: the camera.
export function drawCreature(fb, e, st, top, art, pass) {
  const draw = KINDS[e.kind]; if (!draw) return;
  const p = creatureAt(e, st.clock, st);
  draw(fb, e, { ...p, x: Math.round(p.x), y: Math.round(p.y) - top }, st.clock / T.TPS, pass, Math.floor(st.clock / T.ANIM), art, top, st);
}
// A chain of round links, drawn from the last to the first: a body. pts: [x, y, r].
function chain(fb, pts, [dark, mid, lit]) {
  for (let i = pts.length - 1; i >= 0; i--) ball(fb, pts[i][0], pts[i][1], pts[i][2] + 1, dark);
  for (let i = pts.length - 1; i >= 0; i--) { const [x, y, r] = pts[i]; ball(fb, x, y, r, mid); ball(fb, x - r * 0.25, y - r * 0.4, r * 0.55, lit); }
}
// What is thrown up where something breaks the fog: v from 0 to 1.
function splash(fb, x, y, v) { if (v <= 0 || v >= 1) return; for (let k = 0; k < 9; k++) { const w = (k - 4) / 4; dot(fb, x + w * 11 * v, y - (9 + 5 * rnd(k, 31)) * Math.sin(v * Math.PI) * (1 - Math.abs(w) * 0.5), k % 2 ? '#9A7AAC' : '#654170', 0.9 * (1 - v)); } }

// The dark that lives below: smoke that rises from the fog (body), and eyes that open in it and
// close again (glow). Picture only; it is there in every stage.
function drawGloom(fb, st, top, pass) {
  const y = Math.round(st.flood.y) - top, t = st.clock / T.TPS, x0 = T.WALL, w = fb.w - 2 * T.WALL;
  if (y < 20 || y > fb.h + 24) return;
  if (pass === 'body') { for (let i = 0; i < 6; i++) { const tt = t / 3.2 + rnd(i, 40), cyc = Math.floor(tt), u = frac(tt); ball(fb, x0 + rnd(cyc * 3 + i, 41) * w + 3 * Math.sin(u * 5 + i), y - 2 - u * 16, 2.2 + 2.6 * u, '#1B1424', 0.42 * (1 - u)); } return; }
  for (let i = 0; i < 3; i++) {
    const tt = t / (3.6 + i * 0.9) + rnd(i, 50), cyc = Math.floor(tt), u = frac(tt), open = Math.max(0, Math.sin(u * Math.PI)) * (u > 0.46 && u < 0.52 ? 0 : 1);
    const ex = Math.round(x0 + 4 + rnd(cyc * 3 + i, 51) * (w - 12)), ey = Math.round(y + 5 + rnd(cyc * 3 + i, 52) * 5);
    dot(fb, ex, ey, HURT, 0.85 * open); dot(fb, ex + 3, ey, HURT, 0.85 * open); ball(fb, ex + 2, ey + 0.5, 3, HURT_GLOW, 0.12 * open);
  }
}

// What has come out of the fog. Its body is drawn before the fog, which lies over its foot;
// what shines on it, and a rim of light that keeps it seen in the dark down there, after the light.
function drawLurk(fb, st, top, art, pass) {
  const l = st.lurk; if (!l) return;
  const fy = st.flood.y - top, p = lurkAt(l, st.clock, st.flood.y), t = st.clock / T.TPS, pts = p.parts.map(([x, y, r, k]) => [x, y - top, r, k]);
  if (l.kind === 'squid') {
    const key = { idle: 'squidIdle', jump: 'squidJump', air: 'squidAir', fall: 'squidFall' }[p.pose], frames = art[key];
    const f = p.pose === 'idle' ? mod(Math.floor(t * 8), frames.length) : p.pose === 'fall' ? 2 + mod(Math.floor(t * 6), 3) : Math.min(frames.length - 1, Math.floor((p.pose === 'jump' ? (p.u - 0.1) * 10 : (p.u - 0.2) * 5) * frames.length));
    const sp = frames[f], x = Math.round(l.x), y = Math.round(fy - p.h) - (sp.h >> 1);
    if (pass === 'body') {
      if (p.pose === 'fall') for (let k = 0; k < 3; k++) ball(fb, x + 2 * Math.sin(t * 3 + k), y - (sp.h >> 1) - 3 - k * 4, 3 - k * 0.7, '#2A1F36', 0.34 - k * 0.1);      // smoke above its canopy
      sprite(fb, sp, x, y, false);
      return;
    }
    for (let i = 0; i < sp.w; i++) for (let j = 0; j < sp.h; j++) if (sp.px[j * sp.w + i]) { dot(fb, x - (sp.w >> 1) + i, y - (sp.h >> 1) + j, '#A794BE', 0.7); break; }      // its lit edge
    ball(fb, x, y, 8, '#A794BE', 0.1);                  // a faint halo: it is small and dark, and must be seen
    sprite(fb, sp, x, y, false, true);
    if (p.h > 6) drift(fb, x, y + (sp.h >> 1), t, { n: 4, vy: 15, spread: 6, life: 0.7, hex: '#9A7AAC', a: 0.75, sway: 0.5, seed: 3 });
    splash(fb, x, fy, (p.u - 0.1) / 0.16);
  } else if (l.kind === 'tentacle') {
    if (!pts.length || p.len < 2) return;
    if (pass === 'body') {
      for (let i = 0; i < 5; i++) { const ang = t * 0.4 + i * TAU / 5; ball(fb, l.x + Math.cos(ang) * 6, fy - 3 + Math.sin(ang) * 5, 3.6, '#1B1424', 0.45); }
      chain(fb, pts.slice().reverse().reverse(), ['#0B0810', '#2A1F36', '#4B3358']);
      pts.forEach(([x, y, r], i) => { if (i % 2 === 1 && r > 1.6) dot(fb, x + p.side * (r - 1), y, HURT, 0.9); });
      return;
    }
    pts.forEach(([x, y, r], i) => {
      ball(fb, x - p.side * r * 0.3, y - r * 0.3, r * 0.5, '#7A5A8C', 0.35);
      if (i % 2 === 1 && r > 1.6) ball(fb, x + p.side * (r - 0.5), y + 0.5, 1.8, HURT_GLOW, 0.12 + 0.38 * Math.max(0, Math.sin(t * 4 - i * 0.45)));      // a wave of red runs up it
      if (i === 9 || i === 15 || i === 21) drift(fb, x, y + r, t, { n: 1, vy: 13, spread: 1, life: 0.9, hex: '#9A7AAC', a: 0.75, sway: 0.3, seed: i });
    });
  } else {
    if (pass === 'glow') { splash(fb, p.from, fy, p.head / 0.3); splash(fb, p.to, fy, (p.head - 1) / 0.3); }
    if (!pts.length) return;
    const head = pts[0][3] === 0 ? pts[0] : null;
    if (pass === 'body') {
      chain(fb, pts, ['#120D18', '#4B3358', '#7A5A8C']);
      for (const [x, y, r, k] of pts) if (k % 3 === 1) { dot(fb, x, y - r - 1, '#D9CFE0', 0.9); dot(fb, x - l.dir, y - r - 2, '#D9CFE0', 0.6); }
      if (head) grid(fb, EEL.art, EEL.ink, Math.round(head[0] + l.dir * 2), Math.round(head[1]), { ax: 4, ay: 3, flip: l.dir < 0 });
      return;
    }
    for (const [x, y, r, k] of pts) { ball(fb, x - r * 0.2, y - r * 0.4, r * 0.5, '#9A7AAC', 0.35); if (k % 4 === 2) drift(fb, x, y + r, t, { n: 1, vy: 15, spread: 1, life: 0.6, hex: '#9A7AAC', a: 0.75, sway: 0.3, seed: k }); }
    if (head) { const ex = Math.round(head[0] + l.dir * 2), ey = Math.round(head[1]) - 1; ball(fb, ex + 0.5, ey + 0.5, 2.4, HURT_GLOW, 0.5); dot(fb, ex, ey, HURT_HOT, 0.6); }
  }
}

// The breath of a frost wyrm on a rock: a veil of rime, a rim that shrinks as it thaws, glitter.
function drawRime(fb, st, top, pass) {
  const whole = T.CREATURES.wyrm.frost * T.BEAT, t = st.clock / T.TPS;
  for (const b of st.blocks) {
    if (!(b.iced > st.clock) || b.y < top - 40 || b.y > top + fb.h + 40) continue;
    const p = poseAt(b, st.clock), left = Math.min(1, (b.iced - st.clock) / whole), c = Math.cos(p.a), n = Math.sin(p.a), at = (lx, ly) => [p.x + lx * c - ly * n, p.y - top + lx * n + ly * c];
    if (pass === 'body') {
      for (let ly = -p.hh; ly < p.hh; ly++) for (let lx = -p.hw; lx < p.hw; lx++) { const [x, y] = at(lx + 0.5, ly + 0.5); dot(fb, x - 0.5, y - 0.5, FROST, (lx + ly) % 3 === 0 ? 0.3 : 0.16); }
      continue;
    }
    const edge = 2 * (2 * p.hw + 2 * p.hh), upTo = edge * left;      // its rim, from the upper left corner around; what is left of it is the time left
    for (let k = 0; k < upTo; k++) {
      const w = 2 * p.hw, h = 2 * p.hh, [lx, ly] = k < w ? [-p.hw + k, -p.hh] : k < w + h ? [p.hw, -p.hh + (k - w)] : k < 2 * w + h ? [p.hw - (k - w - h), p.hh] : [-p.hw, p.hh - (k - 2 * w - h)];
      const [x, y] = at(lx, ly); dot(fb, x - 0.5, y - 0.5, k % 4 ? FROST : '#FFFFFF');
    }
    twinkle(fb, p.x, p.y - top, t, { n: 3, rx: p.hw, ry: p.hh, hex: '#FFFFFF', life: 0.5, seed: 30 + b.id });
  }
}

// Every creature in the picture, and what they have done to it.
export function drawCreatures(fb, st, top, art, pass) {
  drawRime(fb, st, top, pass);
  drawGloom(fb, st, top, pass);
  drawLurk(fb, st, top, art, pass);
  for (const e of st.enemies) if (e.y > top - 70 && e.y < top + fb.h + 70) drawCreature(fb, e, st, top, art, pass);
}
