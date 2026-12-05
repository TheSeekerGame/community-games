// Makes the icon from the pattern of the short form (LOGO in src/render/logo.js): skB, pale
// on a dark square. The icon is the only place where the game shows the short form.
//   node tools/make-icon.mjs   → assets/icon.svg and assets/icon-180.png
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOGO } from '../src/render/logo.js';
import { writePng } from './png.mjs';

const GRID = 15, LEFT = 2, TOP = 4;                  // the square in modules, and where the logo sits
const DARK = '#0F0E16', PALE = '#F0F2E8';

// One square per module: sharp at every size.
export function iconSvg() {
  const rects = [];
  LOGO.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '#') rects.push(`<rect x="${LEFT + i}" y="${TOP + j}" width="1" height="1" fill="${PALE}"/>`);
  }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}" shape-rendering="crispEdges">\n<rect width="${GRID}" height="${GRID}" fill="${DARK}"/>\n${rects.join('\n')}\n</svg>\n`;
}

export function iconPixels(size) {
  const m = size / GRID, px = new Uint8ClampedArray(size * size * 4);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const dark = rgb(DARK), pale = rgb(PALE);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const row = LOGO[Math.floor(y / m) - TOP], on = row !== undefined && row[Math.floor(x / m) - LEFT] === '#';
    px.set([...(on ? pale : dark), 255], (y * size + x) * 4);
  }
  return px;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const assets = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
  fs.writeFileSync(path.join(assets, 'icon.svg'), iconSvg());
  writePng(path.join(assets, 'icon-180.png'), 180, 180, iconPixels(180));
  console.log('wrote assets/icon.svg and assets/icon-180.png');
}
