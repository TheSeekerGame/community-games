// The picture of a result, for sharing: the shaft as the run left it, the backdrop around it,
// and beside it a window with the name of the game and the numbers of the run, in the gold of
// the game's windows (one moment of their light: frame GLINT). Drawn into a
// buffer of its own, never onto the page.
import { T } from '../tuning.js';
import { paletteAt } from '../stages.js';
import { makeFb, col, rect } from './fb.js';
import { makeSpace, drawSpace } from './space.js';
import { makeCamera, updateCamera, drawWorld } from './world.js';
import { drawLight } from './light.js';
import { drawHero } from './hero.js';
import { drawCreatures } from './creatures.js';
import { text, textW } from './hud.js';
import { drawWord, wordSize, nameSize } from './logo.js';
import { UI, panel, nameStyled, divider, glowText } from './ornament.js';

// 16:9, and three times as large in the file: 1200 × 675. left: where the shaft stands;
// mid: the middle of the window beside it, which is wide pixels wide.
export const RESULT = { w: 400, h: 225, scale: 3, left: 22, mid: 304, wide: 164 };
const LINE = 12, GLYPH = 8, GLINT = 20;

// Words at twice their size, their middle at mid.
function large(fb, font, str, mid, y, color, shadow) {
  const w = textW(font, str), small = makeFb(w + 1, GLYPH + 2), x0 = mid - w;
  text(small, font, str, 0, 0, color, shadow);
  for (let j = 0; j < small.h; j++) for (let i = 0; i < small.w; i++) {
    const c = small.px[j * small.w + i];
    if (c) rect(fb, x0 + 2 * i, y + 2 * j, 2, 2, c);
  }
}

// words: { big, word, lines }: big stands large with word above it (SCORE or TIME), the lines
// below it; one that begins with * is good news. sunk: how far the backdrop has sunk, as on the page.
export function drawResult(art, st, words, sunk = 0) {
  const all = makeFb(RESULT.w, RESULT.h), shaft = makeFb(T.VIEW_W, RESULT.h), cam = makeCamera();
  updateCamera(cam, st, shaft.h);
  drawSpace(all, makeSpace(), RESULT.left, sunk, cam.y, 0);
  const pal = paletteAt(st.stage, cam.y + shaft.h * T.CAM_ANCHOR);
  drawWorld(shaft, st, { y: cam.y }, art, pal);
  drawLight(shaft, st, cam.y, pal);                     // in the light of the shaft, as in the game
  drawCreatures(shaft, st, Math.round(cam.y), art, 'glow');
  drawHero(shaft, st, Math.round(cam.y));
  for (let y = 0; y < shaft.h; y++) all.px.set(shaft.px.subarray(y * shaft.w, (y + 1) * shaft.w), y * all.w + RESULT.left);
  const muted = col(UI.muted), good = col(UI.good), dark = col(UI.shadow);
  const [ww, wh] = wordSize(2), [nw, nh] = nameSize(4), mid = RESULT.mid;
  const h = 12 + wh + 6 + nh + 14 + LINE + 2 * GLYPH + 8 + words.lines.length * LINE + 8;
  const x = mid - (RESULT.wide >> 1), top = (RESULT.h - h) >> 1;
  panel(all, x, top, RESULT.wide, h, GLINT, 'big');                       // a window like those of the game
  const centre = (str, y, color) => text(all, art.font, str, mid - (textW(art.font, str) >> 1), y, color, dark);
  let y = top + 12;
  drawWord(all, mid - (ww >> 1), y, 2, muted);
  y += wh + 6;
  nameStyled(all, mid - (nw >> 1), y, 4, GLINT);
  divider(all, y + nh + 6, GLINT, 36, mid);
  y += nh + 14;
  centre(words.word, y, muted);
  y += LINE;
  large(all, art.font, words.big, mid, y, good, dark);
  y += 2 * GLYPH + 8;
  for (const line of words.lines) {
    if (line.startsWith('*')) glowText(all, art.font, line.slice(1), mid - (textW(art.font, line.slice(1)) >> 1), y, good, UI.good, 0.22, dark);
    else centre(line, y, muted);
    y += LINE;
  }
  return all;
}
