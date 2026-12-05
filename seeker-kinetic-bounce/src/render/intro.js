// The pictures of the intro that the game's own world does not draw: the surface of the frozen
// world, where a seeker stands before a rift in the ice and the scarab comes for him; the
// lines that are said; and the light that carries him down the shaft. Picture only; everything
// hangs on the time handed in, so the same moment draws the same picture.
import { col, mix, hash2, makeFb, blit } from './fb.js';
import { blend, UI } from './ornament.js';
import { text, textW } from './text.js';
import { drawSky, NIGHT } from './sky.js';
import { drawScarab } from './companion.js';
import { idleFrame, rollFrame } from './sprites.js';

const smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const GOLD = col('#F2D98A'), EMBER = col('#FF9F4A'), CORE = col('#FFF6DF'), SNOW = ['#2B3B4E', '#5B7187', '#93A8B8'].map(col);
const PEAKS = [['#1D2B40', '#6F8CA3', 74, 0.019, 3], ['#111A28', '#4C657C', 46, 0.031, 9]];      // tone, lit flank, height, how jagged, seed

// A soft round light: full in its middle, nothing at its rim.
export function halo(fb, cx, cy, r, c, a) {
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(fb.h - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(fb.w - 1, Math.ceil(cx + r)); x++) {
    const d = ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2) / (r * r);
    if (d < 1) fb.px[y * fb.w + x] = mix(fb.px[y * fb.w + x], c, a * (1 - d) * (1 - d));
  }
}

// The horizon of the surface in a picture of that height, and where things stand on its snow.
export function surfaceLayout(fb) {
  const hy = Math.round(fb.h * 0.56);
  return { hy, seeker: { x: 62, y: hy + 44 }, rift: { x: 112, y: hy + 40 } };
}

// A text laid over the picture by the share a, with a soft dark around its letters so that it
// reads on snow and sky alike.
const scratch = new Map();
export function inkText(fb, font, str, x, y, hex, a) {
  if (a <= 0) return;
  let m = scratch.get(str);
  if (!m || m.font !== font) {
    const s = makeFb(textW(font, str) + 2, 14);
    text(s, font, str, 1, 1, 0xFFFFFFFF);
    m = { font, w: s.w, h: s.h, on: [] };
    for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) if (s.px[j * s.w + i] === 0xFFFFFFFF) m.on.push([i - 1, j - 1]);
    if (scratch.size > 40) scratch.clear();
    scratch.set(str, m);
  }
  const dark = col(UI.shadow), c = col(hex);
  for (const [i, j] of m.on) for (const [dx, dy, s] of [[1, 1, 0.8], [1, 0, 0.45], [-1, 0, 0.45], [0, 1, 0.45], [0, -1, 0.45]]) blend(fb, x + i + dx, y + j + dy, dark, a * s);
  for (const [i, j] of m.on) blend(fb, x + i, y + j, c, a);
}

// A line of the intro, in the middle of the picture's upper part (below lie the rift and,
// later, the rock): it comes and goes softly.
// u: 0 to 1 through the time it stands.
export function drawLine(fb, font, str, u, y = 30) {
  const a = Math.min(smooth(u / 0.14), smooth((1 - u) / 0.14));
  inkText(fb, font, str, (fb.w - textW(font, str)) >> 1, y, UI.bright, a);
}

// The ridge of a range of peaks in column x: so many pixels above the horizon.
function ridge(x, tall, rough, seed) {
  const a = Math.abs(Math.sin(x * rough + seed)) * 0.6 + Math.abs(Math.sin(x * rough * 2.7 + seed * 1.9)) * 0.3 + (hash2(x >> 2, seed) % 8) / 80;
  return Math.round(tall * (0.25 + 0.75 * a));
}

// The rift in the ice runs from its far end towards the viewer and widens: in row j below its
// far end, where its middle is and how wide half of it is. It is jagged like broken ice.
const tri = (v) => Math.abs(((v % 1) + 1) % 1 - 0.5) * 2;
function riftAt(r, j) {
  const x = r.x + Math.round((tri(j / 17) - 0.5) * 9 + (tri(j / 7 + 0.3) - 0.5) * 3 + j * 0.2);
  return [x, 1.5 + 15 * Math.min(1, j / 90) ** 0.75 + (hash2(j >> 1, 77) % 3) * 0.5];
}

// The surface at second s of the intro. rift: 0 to 1, how far the rift has broken into the
// picture, from its lower edge towards its far end (0: the snow lies whole, and the seeker
// looks out over it; then he turns to what breaks open). call: 0 to 1, how far the scarab's
// visit has gone (below 0: it has not come yet); leap: 0 to 1, how far the seeker's leap into
// the rift has gone. shake: the picture is drawn so many pixels lower (the ground shakes).
export function drawSurface(fb, art, frame, { rift = 1, call = -1, leap = -1, glow = 1, shake = 0 } = {}) {
  const { hy, seeker: K, rift: R } = surfaceLayout(fb), w = fb.w, t = frame / 12;
  drawSky(fb, 0, w, 0, hy, frame, { tones: NIGHT });
  // two ranges of peaks, the nearer one darker; their left flanks catch the light of the sky
  for (const [tone, lit, tall, rough, seed] of PEAKS) {
    const c = col(tone), l = col(lit);
    for (let x = 0; x < w; x++) {
      const up = ridge(x, tall, rough, seed), top = hy - up, rise = ridge(x + 2, tall, rough, seed) - ridge(x - 1, tall, rough, seed);
      for (let y = top; y < hy; y++) {
        const d = y - top, snow = rise > 0 && (d < 2 || (d < up * 0.45 && (x + y * 2) % 5 === 0 && hash2(x >> 1, y >> 1) % 3 === 0));      // snow on the flanks that face the light
        fb.px[y * w + x] = snow ? mix(c, l, d < 2 ? 0.9 : 0.35) : mix(c, col(NIGHT[2]), 0.5 * d / up);
      }
    }
  }
  // the snow: darker far off, paler near, with long soft drifts across it
  for (let y = hy; y < fb.h; y++) {
    const v = (y - hy) / (fb.h - hy);
    for (let x = 0; x < w; x++) {
      const drift = Math.sin(x * 0.035 + v * 9 + Math.sin(v * 14) * 1.2) * 0.5 + 0.5, u = Math.min(1, v * 0.85 + drift * 0.16);
      fb.px[y * w + x] = u < 0.5 ? mix(SNOW[0], SNOW[1], u / 0.5) : mix(SNOW[1], SNOW[2], (u - 0.5) / 0.5);
    }
  }
  for (let x = 0; x < w; x++) blend(fb, x, hy, col('#7FD6C9'), 0.18 + 0.1 * Math.sin(x * 0.2 + t));      // the northern light on the far snow
  // the rift: dark, with warm light deep inside; its light lies on the snow around it and stands up into the air
  const n = fb.h - R.y, [mx] = riftAt(R, 26), my = R.y + 26;      // (mx, my): where the scarab comes out and the seeker goes in
  const open = Math.max(0, Math.min(1, rift)), tip = Math.round(n * (1 - open));      // the row of its far end as far as it has broken
  const lit = Math.max(0, Math.min(1, (open - 0.8) / 0.2));                           // its light comes when it is nearly whole
  const pulse = (0.8 + 0.2 * Math.sin(t * 2.4)) * glow, lift = (call >= 0 ? 1.25 : 1) * lit;
  halo(fb, mx, my + 6, 64, GOLD, 0.2 * pulse * lift);
  halo(fb, mx, my + 4, 30, EMBER, 0.16 * pulse * lift);
  if (open > 0 && open < 1) {                           // where it breaks: a glare at its tip, and ice thrown up from it
    const [tx] = riftAt(R, tip), ty = R.y + tip;
    halo(fb, tx, ty, 26, CORE, 0.4);
    for (let i = 0; i < 14; i++) {
      const h = hash2(i, frame), a = (h % 628) / 100, r = 3 + (h >>> 10) % 16;
      blend(fb, tx + Math.cos(a) * r, ty - Math.abs(Math.sin(a)) * r * 1.2, i % 3 ? SNOW[2] : CORE, 0.9);
    }
  }
  for (let j = tip; j < n; j++) {
    const [cx, wide] = riftAt(R, j), y = R.y + j, deep = Math.min(1, j / 40), half = Math.max(0.8, wide * Math.min(1, (j - tip + 2) / 14));      // narrow at its tip
    for (let i = -Math.ceil(half) - 1; i <= Math.ceil(half) + 1; i++) {
      const x = cx + i, d = Math.abs(i) / half;
      if (x < 0 || x >= w || d > 1 + 1 / half) continue;
      if (d > 1) { blend(fb, x, y, i < 0 ? CORE : EMBER, 0.5 * pulse); continue; }      // its rim, lit from within
      const off = (i + half * 0.25) / half, heat = Math.max(0, 1 - Math.abs(off) / 0.34) * pulse;      // dark walls of ice, the far one wider, and the light deep between them
      fb.px[y * w + x] = heat <= 0 ? mix(col('#070A12'), col('#4A2C18'), Math.max(0, deep * (1 - Math.abs(off)) * 0.75)) : mix(mix(col('#4A2C18'), GOLD, Math.min(1, heat * 1.5)), CORE, Math.max(0, heat - 0.45) * 1.8);
    }
  }
  if (lit > 0) for (let x = -16; x <= 16; x++) for (let d = 0; d < 110; d++) {     // a soft beam stands above it
    const a = 0.1 * pulse * lift * (1 - Math.abs(x) / 17) ** 1.5 * (1 - d / 110) ** 1.4;
    blend(fb, mx + x + Math.round(d * 0.05), my - d, GOLD, a);
  }
  for (let i = 0; i < 9; i++) {                                       // embers rise out of it
    const life = ((t * 0.5 + i * 0.37) % 1), x = mx + ((hash2(i, 5) % 15) - 7) + Math.sin(t * 2 + i) * 2, y = my + 4 - life * 70;
    blend(fb, x, y, i % 3 ? GOLD : CORE, (1 - life) * 0.9 * glow * lit);
  }
  // the scarab's way: out of the rift, one and a half times around the seeker, back above the rift and down into it
  let bug = null;
  if (call >= 0 && call < 1) {
    const over = { x: mx, y: my - 34 }, mid = { x: K.x, y: K.y - 22 };
    if (call < 0.16) { const u = smooth(call / 0.16); bug = { x: over.x, y: my + 4 + (over.y - my - 4) * u, a: Math.min(1, u * 3), front: true }; }
    else if (call < 0.3) { const u = smooth((call - 0.16) / 0.14); bug = { x: over.x + (mid.x + 27 - over.x) * u, y: over.y + (mid.y - over.y) * u, a: 1, front: true }; }
    else if (call < 0.74) { const an = (call - 0.3) / 0.44 * Math.PI * 3; bug = { x: mid.x + Math.cos(an) * 27, y: mid.y + Math.sin(an) * 9 - 3 * Math.sin(an * 0.5), a: 1, front: Math.sin(an) >= 0 }; }
    else if (call < 0.88) { const u = smooth((call - 0.74) / 0.14); bug = { x: mid.x - 27 + (over.x - mid.x + 27) * u, y: mid.y + (over.y - mid.y) * u - 14 * Math.sin(u * Math.PI), a: 1, front: true }; }
    else { const u = smooth((call - 0.88) / 0.12); bug = { x: over.x, y: over.y + (my + 6 - over.y) * u * u, a: 1 - u * u, front: true }; }
  }
  const drawBug = () => {
    for (let q = 1; q <= 5; q++) blend(fb, bug.x - Math.sin(t * 9 + q) * 2, bug.y + 5 + q * 2.4, q % 2 ? GOLD : CORE, bug.a * (0.7 - q * 0.12));      // a trail of sparks
    drawScarab(fb, bug.x, bug.y, { fly: true, frame, a: bug.a });
  };
  if (bug && !bug.front) drawBug();
  // the seeker: small before all of it, his shadow thrown away from the rift; he looks at the rift
  if (leap < 1) {
    let x = K.x, y = K.y, sp = art.idle[idleFrame(2 + frame % 10)], a = 1;
    if (leap > 0) {                                                   // the leap: an arc over the snow and down into the light
      const u = leap, e = smooth(Math.min(1, u / 0.8));
      x = K.x + (mx - K.x) * e; y = K.y - 26 * Math.sin(e * Math.PI) + (my + 12 - K.y) * e * e;
      sp = art.roll[rollFrame(frame)]; a = u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1;
    } else for (let i = -9; i <= 3; i++) for (let j = 0; j < 3; j++) blend(fb, x + i - j * 2, y + j, col('#101822'), 0.3 - j * 0.07);
    halo(fb, x, y - 8, 15, GOLD, 0.16);
    if (a >= 1) blit(fb, sp, Math.round(x) - 9, Math.round(y) - 17, open <= 0);      // before it breaks he looks out over the snow, away from where it will
    else for (let j = 0; j < sp.h; j++) for (let i = 0; i < sp.w; i++) { const c = sp.px[j * sp.w + i]; if (c) blend(fb, Math.round(x) - 9 + i, Math.round(y) - 17 + j, c, a); }
  }
  if (bug && bug.front) drawBug();
  // snow on the wind, over everything: thin streaks that cross the picture
  for (let i = 0; i < 46; i++) {
    const h = hash2(i, 91), speed = 34 + h % 40, x = ((h >>> 6) % (w + 40) + t * speed) % (w + 40) - 20, y = ((h >>> 14) % fb.h + t * (6 + (h >>> 3) % 9) + Math.sin(t + i) * 3) % fb.h;
    const near = i % 3 === 0;
    blend(fb, x, y, col('#F5FAFD'), near ? 0.75 : 0.4);
    if (near) blend(fb, x - 1, y, col('#F5FAFD'), 0.35);
  }
  const dy = Math.round(shake);
  if (dy > 0) fb.px.copyWithin(dy * w, 0, (fb.h - dy) * w);      // the ground shakes: the whole picture a pixel or two lower
}

// A bright warm moment over the whole picture: the leap into the rift, and the first of the
// shaft below. a: 0 to 1.
export function drawGlare(fb, a) {
  if (a <= 0) return;
  for (let i = 0; i < fb.px.length; i++) fb.px[i] = mix(fb.px[i], CORE, Math.min(1, a));
}

// The light that carries the seeker down the shaft: a ball of gold around him, the scarab
// above his head, and sparks that stream up behind them. (x, y): his middle in the picture.
// Returns where the scarab is.
export function drawCarried(fb, x, y, frame, a = 1) {
  const t = frame / 12, by = y - 17 + Math.sin(t * 5) * 1.5, bx = x + Math.sin(t * 2.3) * 2;
  halo(fb, x, y - 3, 30, GOLD, 0.26 * a);
  for (let i = 0; i < 18; i++) {
    const life = (t * 1.6 + i * 0.211) % 1, sx = x + ((hash2(i, 31) % 23) - 11) * (0.5 + life * 0.7), sy = y - 8 - life * 84;
    blend(fb, sx, sy, i % 4 ? GOLD : CORE, (1 - life) * 0.85 * a);
    if (i % 3 === 0) blend(fb, sx, sy - 1, GOLD, (1 - life) * 0.4 * a);
  }
  drawScarab(fb, bx, by, { fly: true, frame, a, glint: frame % 30 < 7 ? (frame % 30) / 6 : -1 });
  return { x: bx, y: by };
}
