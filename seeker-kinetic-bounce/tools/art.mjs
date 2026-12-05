// Loads the sprite sheets and the font in Node (tests, screenshots). The browser uses loadImages().
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './png.mjs';
import { SHEETS, FONT_FILE, buildArt } from '../src/render/sprites.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadArt() {
  const images = { font: readPng(path.join(root, FONT_FILE)) };
  for (const k in SHEETS) images[k] = readPng(path.join(root, SHEETS[k].file));
  return buildArt(images);
}
