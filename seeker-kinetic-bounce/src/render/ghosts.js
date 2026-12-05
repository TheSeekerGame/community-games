// The other seekers of a climb together, as ghosts: the Seeker's own sprites, pale and in the
// light of their player, with his name above. A ghost outside the picture is a small arrow
// at the upper or lower edge, with the name and the height it has reached. Ghosts are drawn
// after the light, like the aim: they are light themselves. Reads only.
import { makeFb, clear, blit, blitRot, col, mix } from './fb.js';
import { blend } from './ornament.js';
import { text, textW } from './text.js';

const SIZE = 40, HALF = SIZE >> 1, tmp = makeFb(SIZE, SIZE);
const TOP = 20, DARK = col('#04060A');                   // the upper edge lies below the display

// ghosts: [{ x, y, m, p, n, d, l, tint (hex), name }] in the world's coordinates; top: the
// world's y at the upper edge of the picture; frame: the 12 per second clock.
export function drawGhosts(fb, art, font, ghosts, top, frame) {
  for (const g of ghosts) {
    const ink = col(g.tint), sy = Math.round(g.y) - top, sx = Math.round(g.x), label = g.name || 'SEEKER';
    if (sy < TOP || sy > fb.h - 6) {                      // above or below the picture: an arrow at the edge
      const up = sy < TOP, y = up ? TOP : fb.h - 9, x = Math.max(8, Math.min(fb.w - 8, sx));
      for (let j = 0; j < 4; j++) for (let i = -j; i <= j; i++) blend(fb, x + i, up ? y + j : y + 3 - j, ink, 0.9);
      const words = `${label} ${g.m} m`, w = textW(font, words), tx = Math.max(2, Math.min(fb.w - w - 2, x - (w >> 1)));
      text(fb, font, words, tx, up ? y + 4 : y - 10, mix(ink, DARK, 0.25), DARK);
      continue;
    }
    clear(tmp, 0);
    if (g.p === 'r') blitRot(tmp, art.idle[frame % art.idle.length], HALF, HALF, g.n, 9, 15, g.d);
    else { const set = g.p === 'u' ? art.roll : art.fall; blit(tmp, set[frame % set.length], HALF - 9, HALF - 9, g.l); }
    // riding, the sprite is anchored at the feet: the seeker's middle lies a radius along his body
    const ox = g.p === 'r' ? Math.round(Math.sin(g.n) * 5) : 0, oy = g.p === 'r' ? Math.round(-Math.cos(g.n) * 5) : 0;
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const c = tmp.px[j * SIZE + i];
      if (c) blend(fb, sx - HALF + i - ox, sy - HALF + j - oy, mix(c, ink, 0.55), 0.62);
    }
    const w = textW(font, label);
    text(fb, font, label, Math.max(2, Math.min(fb.w - w - 2, sx - (w >> 1))), sy - 22, mix(ink, DARK, 0.25), DARK);
  }
}
