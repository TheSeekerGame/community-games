// The vault in the window of the codex, "the cave of achievements": three niches under arches
// of gold, a piece on a plinth in each, and under each one of the player's numbers. Left a
// ring with the sign of a run begun (RUNS), in the middle the seeker himself, twice his size
// (CLIMBED), right three rocks of the shaft on a thread of light, rock after rock (CHAIN).
// Only picture: nothing here is part of a run.
import { col, mix, rect } from './fb.js';
import { UI, blend, disc, glowText } from './ornament.js';
import { text, textW } from './text.js';
import { twinkle } from './sparks.js';

const C = Object.fromEntries(Object.entries(UI).map(([k, v]) => [k, col(v)]));
const DEEP = col('#05070B'), PLINTH = col('#3A2E20'), GOLD = col('#F2C14E'), THREAD = col('#ABE3D9'), WHITE = col('#FFFFFF');
const ROCK = [col('#6F8F86'), col('#A9C9BE'), col('#3E5750')].map((c) => mix(c, col('#000000'), 0.1));      // body, lit edge, dark edge
const NICHE = 44, STEP = 50, TALL = 46;                   // a niche, from one to the next, and its height
export const HALL_H = TALL + 30;                          // with the two lines under it

// A soft light: rings that fade outward.
function glow(fb, x, y, r, c, a) { for (let k = 6; k >= 1; k--) disc(fb, x, y, r * k / 6, c, a / 6 * 1.6); }
const put = (fb, x, y, c) => { if (x >= 0 && x < fb.w && y >= 0 && y < fb.h) fb.px[y * fb.w + x] = c; };

// A ring of gold around (cx, cy), a light running round it.
function ring(fb, cx, cy, r, frame) {
  for (let k = 0; k < 40; k++) {
    const a = k * Math.PI / 20;
    blend(fb, Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a)), GOLD, k % 8 === Math.floor(frame / 2) % 8 ? 1 : 0.55);
  }
}
// The sign of a run begun: a triangle that points right.
function play(fb, cx, cy) {
  for (let j = -4; j <= 4; j++) for (let i = 0; i <= 4 - Math.abs(j); i++) put(fb, cx - 2 + i, cy + j, i === 4 - Math.abs(j) || j === -4 + i ? C.bright : C.good);
}
// A small rock of the shaft, turned by a.
function rock(fb, cx, cy, r, a) {
  const c = Math.cos(a), s = Math.sin(a);
  for (let y = -r - 2; y <= r + 2; y++) for (let x = -r - 2; x <= r + 2; x++) {
    const u = x * c + y * s, v = -x * s + y * c;
    if (Math.abs(u) <= r && Math.abs(v) <= r) put(fb, cx + x, cy + y, Math.abs(u) > r - 1 || Math.abs(v) > r - 1 ? (v < 0 ? ROCK[1] : ROCK[2]) : ROCK[0]);
  }
}
// A picture of the game at twice its size.
function twice(fb, sp, x, y) {
  for (let j = 0; j < sp.h * 2; j++) for (let i = 0; i < sp.w * 2; i++) {
    const c = sp.px[(j >> 1) * sp.w + (i >> 1)];
    if (c) put(fb, x + i, y + j, c);
  }
}

// How far he has climbed in all, as it fits under a niche.
export function climbedWords(m) { return m >= 100000 ? `${Math.floor(m / 1000)} km` : `${m} m`; }

// The vault, its top at y. hall: { runs, climbed, chain, figure? } with figure a picture of
// the seeker (without one his niche stands empty).
export function drawHall(fb, font, y, hall, frame) {
  const cx = fb.w >> 1;
  const below = [['RUNS', String(hall.runs)], ['CLIMBED', climbedWords(hall.climbed)], ['CHAIN', String(hall.chain)]];
  [-1, 0, 1].forEach((n, i) => {
    const x0 = cx + n * STEP - NICHE / 2, px = x0 + NICHE / 2, py = y + TALL - 9;
    for (let j = 0; j < TALL; j++) for (let k = 0; k < NICHE; k++) {      // the niche: dark under an arch, its rim in the deeper gold
      const t = (k - NICHE / 2 + 0.5) / (NICHE / 2), roof = Math.round(14 * (1 - Math.sqrt(Math.max(0, 1 - t * t))));
      if (j < roof) continue;
      put(fb, x0 + k, y + j, j === roof || k === 0 || k === NICHE - 1 || (j === roof + 1 && Math.abs(t) > 0.9) ? C.edge2 : DEEP);
    }
    rect(fb, x0 - 2, y + TALL, NICHE + 4, 2, C.edge2);                    // the sill
    rect(fb, x0 + 12, y + TALL - 8, NICHE - 24, 8, PLINTH); rect(fb, x0 + 10, y + TALL - 9, NICHE - 20, 1, C.edge2);      // the plinth
    glow(fb, px, py - 10, 18, C.glow, 0.22 + 0.03 * Math.sin(frame * 0.3 + i));
    if (i === 0) { ring(fb, px, py - 13, 10, frame); play(fb, px, py - 13); }
    else if (i === 1) { if (hall.figure) twice(fb, hall.figure, px - hall.figure.w, py - 2 * hall.figure.h + 3); }
    else {
      const at = [[-5, -5, 0.3], [5, -15, -0.5], [-3, -25, 0.8]];
      for (let k = 0; k < at.length - 1; k++) {
        const [ax, ay] = at[k], [bx, by] = at[k + 1];
        for (let t = 0; t <= 1; t += 0.08) blend(fb, Math.round(px + ax + (bx - ax) * t), Math.round(py + ay + (by - ay) * t), THREAD, 0.75);
      }
      at.forEach(([dx, dy, a], k) => rock(fb, px + dx, py + dy, 4, a + frame * 0.02 * (k % 2 ? -1 : 1)));
      for (const [dx, dy] of at) blend(fb, px + dx, py + dy, WHITE, 0.9);
    }
    twinkle(fb, px, py - 12, frame / 12, { n: 2, rx: 14, ry: 12, hex: '#FFFFFF', seed: i + 5, a: 0.8 });
    const [label, value] = below[i];
    glowText(fb, font, value, px - (textW(font, value) >> 1), y + TALL + 6, C.good, UI.glow, 0.25, C.shadow);
    text(fb, font, label, px - (textW(font, label) >> 1), y + TALL + 17, C.muted, C.shadow);
  });
}
