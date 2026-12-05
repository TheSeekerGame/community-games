// The seeker seen better, and what he carries while a power-up works. Picture only: it reads
// the run and changes nothing in it.
//
// Two parts, as with everything that shines. What light and shadow fall on (a shield, a pole,
// a cloak, a pack) is set into his sprite before it is drawn and turned: worn(). What shines
// by itself (his own glow, a lantern's light, a band on his eyes, a flame, the bubble of the
// shell, the pulse of a heart) is drawn after the light: drawHero().
//
// Places on him are given in the cell of his sheets, 16 x 16, in which he looks to the right
// and his back is on the left; his sprites carry an outline and are one pixel larger on every side.
import { T } from '../tuning.js';
import { blend } from './ornament.js';
import { blockById, poseAt } from '../sim.js';
import { sideNormal } from '../geom.js';
import { ink, dot, ball, frac, mod, TAU, twinkle, drift } from './sparks.js';

export const HERO = { glow: '#F2D98A', shell: '#91CBDE', attune: '#F2D98A', still: '#B9A2D6', visor: '#ABE3D9', surge: '#FF9F4A', heart: '#E0566A' };
export const CAPE = ['#9A82BE', '#6A4F8E', '#3A2852'];           // the cloak of stillness: lit, body, shade
const BLINK = 2 * T.BEAT;                                        // what ends soon blinks for this long
const PULSE = Math.round(1.6 * T.TPS);                           // a heart taken pulses for this long

// What the picture remembers of him: when he last took a heart.
export function makeHero() { return { heart: -PULSE }; }
export function heroEvents(h, events, st) { for (const e of events) if (e.type === 'powerup' && e.kind === 'heart') h.heart = st.tick; }

// What he carries at this moment. A power-up that ends within two beats blinks on the frames
// of the animation.
export function gearOf(st) {
  const odd = Math.floor(st.tick / T.ANIM) % 2 === 1, on = (left) => left > BLINK || (left > 0 && !odd), out = [];
  if (st.mode === 'dead') return out;
  if (st.fx.shell) out.push('shell');
  if (on(st.fx.attune)) out.push('attune');
  if (on(st.fx.still)) out.push('still');
  if (on(st.fx.visor)) out.push('visor');
  if (st.mode === 'surge') out.push('surge');
  return out;
}

const SHIELD = [[13, 5, '#5F8FA6'], [14, 6, 0], [15, 7, 0], [15, 8, '#FFFFFF'], [15, 9, 0], [15, 10, 0], [14, 11, 0], [13, 12, '#5F8FA6'], [14, 7, '#5F8FA6'], [14, 8, '#D6EDF5'], [14, 9, '#5F8FA6'], [14, 10, '#5F8FA6']];
const PACK = [[3, 6, '#2E333D'], [4, 6, '#2E333D'], [2, 7, '#2E333D'], [3, 7, '#A9B4C2'], [4, 7, '#8E99A8'], [2, 8, '#2E333D'], [3, 8, '#8E99A8'], [4, 8, '#5C6676'], [2, 9, '#2E333D'], [3, 9, 0], [4, 9, '#5C6676'], [2, 10, '#2E333D'], [3, 10, '#8E99A8'], [4, 10, '#5C6676'], [3, 11, '#2E333D'], [4, 11, '#2E333D']];
const swayOf = (t) => Math.round(Math.sin(t * 2.2));             // the lantern swings by a pixel

// His sprite with what he wears set into it; the sprite itself when he wears nothing.
export function worn(sp, st, gear = gearOf(st)) {
  if (!gear.length) return sp;
  const out = { w: sp.w, h: sp.h, px: sp.px.slice() }, t = st.tick / T.TPS;
  const set = (i, j, hex) => { if (i >= -1 && j >= -1 && i < sp.w - 1 && j < sp.h - 1) out.px[(j + 1) * sp.w + i + 1] = ink(hex); };
  for (const kind of gear) {
    if (kind === 'shell') for (const [i, j, hex] of SHIELD) set(i, j, hex || HERO.shell);
    else if (kind === 'attune') {
      const s = swayOf(t);
      for (let j = 2; j <= 8; j++) set(4, j, '#6B6258');
      set(3, 2, '#6B6258'); set(2, 2, '#6B6258'); set(2 + s, 3, '#3B352F');
      for (const [i, j] of [[1, 4], [3, 4], [1, 5], [3, 5], [2, 6]]) set(i + s, j, '#8C7438');
      set(2 + s, 4, '#FFF1C8'); set(2 + s, 5, HERO.attune);
    } else if (kind === 'still') {
      for (let j = 6; j <= 13; j++) { const w = Math.round(Math.sin(t * 1.6 + j * 0.6) * (j - 5) / 5), n = 1 + Math.floor((j - 5) / 3); for (let k = 0; k <= n; k++) set(5 - k + w, j, CAPE[k === 0 ? 0 : k === n ? 2 : 1]); }
      set(5, 5, '#C9B4E6'); set(6, 5, '#C9B4E6');
    } else if (kind === 'surge') for (const [i, j, hex] of PACK) set(i, j, hex || HERO.surge);
  }
  return out;
}

// Stillness in flight: pale images of him where he just was. (x, y): the top left of his sprite.
export function afterimages(fb, sp, x, y, vx, vy, flip) {
  const v = Math.hypot(vx, vy) || 1;
  for (let k = 3; k >= 1; k--) {
    const ox = Math.round(x - vx / v * k * 5), oy = Math.round(y - vy / v * k * 5), a = 0.36 - k * 0.09;
    for (let j = 0; j < sp.h; j++) for (let i = 0; i < sp.w; i++) { const c = sp.px[j * sp.w + (flip ? sp.w - 1 - i : i)]; if (c) blend(fb, ox + i, oy + j, c, a); }
  }
}

// After the light: his glow, and whatever of his gear shines. top: the camera; h: makeHero().
export function drawHero(fb, st, top, h = null) {
  if (st.mode === 'dead') return;
  const k = st.seeker, t = st.tick / T.TPS, gear = gearOf(st), b = st.mode === 'ride' ? blockById(st, k.block) : null;
  let at, cx, cy;                                       // at(i, j): where a place on him is in the picture
  if (b) {
    const [nx, ny] = sideNormal(poseAt(b, st.clock), k.side), a = Math.atan2(nx, -ny), c = Math.cos(a), s = Math.sin(a), ox = k.x - nx * T.R, oy = k.y - ny * T.R - top, flip = b.dir < 0;
    at = (i, j) => { const du = (flip ? 15 - i : i) + 0.5 - 8, dv = j + 0.5 - 14; return [ox + du * c - dv * s - 0.5, oy + du * s + dv * c - 0.5]; };
    [cx, cy] = at(7.5, 7.5); cx += 0.5; cy += 0.5;
  } else { cx = k.x; cy = k.y - top; at = (i, j) => [Math.round(k.x) - 8 + i, Math.round(k.y) - top - 8 + j]; }
  const pt = (i, j, hex, a = 1) => { const [x, y] = at(i, j); dot(fb, x, y, hex, a); };
  const orb = (i, j, r, hex, a) => { const [x, y] = at(i, j); ball(fb, x + 0.5, y + 0.5, r, hex, a); };

  for (const [r, a] of [[13, 0.04], [10, 0.045], [7, 0.05], [4.5, 0.06]]) ball(fb, cx, cy, r, HERO.glow, a);      // his own glow

  for (const kind of gear) {
    const L = HERO[kind];
    if (kind === 'shell') {                             // the bubble, and a bright point that runs around it
      ball(fb, cx, cy, 11, L, 0.08);
      for (let q = 0; q < 26; q++) { const a = q * TAU / 26; dot(fb, cx - 0.5 + Math.cos(a) * 11, cy - 0.5 + Math.sin(a) * 11, L, 0.25 + 0.5 * Math.max(0, Math.sin(a * 2 - t * 4))); }
      dot(fb, cx - 0.5 + Math.cos(t * 3) * 11, cy - 0.5 + Math.sin(t * 3) * 11, '#FFFFFF');
      if (b) { const g = mod(Math.floor(t * 9), 14); if (g < 6) pt(15, 6 + g, '#FFFFFF', 0.9); }
    } else if (kind === 'attune') {
      if (b) {                                          // the light of his lantern
        const s = swayOf(t), p = 0.75 + 0.25 * Math.sin(t * 3.4), [lx, ly] = at(2 + s, 4.5);
        orb(2 + s, 4.5, 6, L, 0.09 * p); orb(2 + s, 4.5, 2.4, '#FFF1C8', 0.2 * p); pt(2 + s, 4, '#FFFFFF'); pt(2 + s, 5, '#FFF1C8');
        drift(fb, lx + 0.5, ly - 1, t, { n: 3, vy: -6, spread: 2, life: 1.1, hex: '#FFF1C8', a: 0.7, seed: 20 });
      } else {                                          // three lights circle him, and lights come to him
        ball(fb, cx, cy, 12, L, 0.1);
        for (let q = 0; q < 3; q++) { const a = t * 2.6 + q * TAU / 3, x = cx + Math.cos(a) * 11, y = cy + Math.sin(a) * 6; ball(fb, x + 0.5, y + 0.5, 2, L, 0.3); dot(fb, x, y, '#FFF1C8'); }
        for (let q = 0; q < 4; q++) { const u = frac(t * 1.3 + q / 4), a = q * 1.7 + 0.5; dot(fb, cx + Math.cos(a) * 22 * (1 - u), cy + Math.sin(a) * 22 * (1 - u), L, u); }
      }
    } else if (kind === 'still') {
      ball(fb, cx, cy, 12, '#654170', 0.1);
      twinkle(fb, cx - 4, cy + 3, t, { n: 2, rx: 6, ry: 6, hex: '#D9BFF2', life: 1.1, seed: 21 });
    } else if (kind === 'visor') {                      // a band of light on his eyes
      if (b || st.mode === 'surge') {
        orb(9, 4, 4, L, 0.2);
        for (const i of [7, 8, 9, 10]) pt(i, 4, L); pt(9, 4, '#FFFFFF'); pt(11, 4, '#5FA79B'); pt(6, 4, '#5FA79B');
        const g = frac(t * 0.7); if (g < 0.3) pt(7 + Math.floor(g / 0.3 * 4), 4, '#FFFFFF');
      } else { ball(fb, cx + 0.5, cy - 0.5, 4.5, L, 0.18); for (const i of [-3, -2, -1, 0, 1, 2]) dot(fb, cx + i, cy - 1, i === 0 ? '#FFFFFF' : L); }
    } else if (kind === 'surge') {                      // the flame of his pack, its sparks, the air he tears through
      const f = Math.floor(t * 16);
      const [fx, fy] = at(3.5, 15); ball(fb, fx + 0.5, fy + 0.5, 5.5, L, 0.13);
      pt(3, 9, '#FFE0A8');
      for (let j = 0; j < 9 + mod(f, 3); j++) { const w = j > 0 && j < 3 ? 1 : 0; for (let i = -w; i <= 1 + w; i++) pt(3 + i, 12 + j, j < 2 ? '#FFF1C8' : j < 5 ? '#FFD08A' : L, 1 - j / 13); }
      drift(fb, fx + 0.5, fy + 5, t, { n: 7, vy: 22, spread: 3, life: 0.5, hex: '#FFB45A', a: 0.85, sway: 1, seed: 23 });
      for (let q = 0; q < 4; q++) dot(fb, cx - 9 + q * 6, cy - 12 - frac(t * 3 + q * 0.3) * 8, '#FFFFFF', 0.35);
    }
  }
  if (h && st.tick - h.heart < PULSE && st.tick >= h.heart) {      // a heart taken: a pulse of warmth and a ring that widens
    const u = (st.tick - h.heart) / PULSE, w = frac(u * 2), L = HERO.heart;
    ball(fb, cx, cy, 5 + 8 * w, L, 0.3 * (1 - w) * (1 - u * 0.5));
    for (let q = 0; q < 22; q++) { const a = q * TAU / 22; dot(fb, cx - 0.5 + Math.cos(a) * (5 + 10 * w), cy - 0.5 + Math.sin(a) * (5 + 10 * w), '#FFC2CC', 0.8 * (1 - w)); }
  }
}
