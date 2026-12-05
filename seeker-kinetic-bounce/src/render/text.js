// Text with the bitmap font, and small signs from rows of '#' and '.'.
import { col, mix, pset } from './fb.js';

function glyph(font, ch) { return font.glyphs.get(ch.charCodeAt(0)) || font.glyphs.get(63); }

export function textW(font, str) {
  let w = 0;
  for (const ch of str) w += glyph(font, ch).w;
  return w;
}

// Draws str with its cell's top left at (x, y); capitals occupy rows y + 2 to y + 7.
// Returns the x after the last glyph. shadow = 0 leaves the font's drop shadow out.
// The font's grey pixels (rounded corners) are drawn half-way towards the dark.
export function text(fb, font, str, x, y, color, shadow = 0) {
  const soft = mix(color, col('#12151D'), 0.5);
  for (const ch of str) {
    const g = glyph(font, ch);
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
      const v = g.px[j * g.w + i];
      if (v === 1) pset(fb, x + i, y + j, color);
      else if (v === 3) pset(fb, x + i, y + j, soft);
      else if (v === 2 && shadow) pset(fb, x + i, y + j, shadow);
    }
    x += g.w;
  }
  return x;
}

// A small sign from rows of '#' and '.'.
export function icon(fb, rows, x, y, color) {
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) if (rows[j][i] === '#') pset(fb, x + i, y + j, color);
}
