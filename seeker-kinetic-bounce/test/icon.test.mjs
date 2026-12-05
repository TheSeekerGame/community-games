import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOGO } from '../src/render/logo.js';
import { iconSvg, iconPixels } from '../tools/make-icon.mjs';
import { readPng } from '../tools/png.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cells = LOGO.join('').split('#').length - 1;

test('the SVG icon is skB in pixel squares: pale on dark, nothing else', () => {
  const svg = iconSvg();
  assert.equal(svg.split('<rect').length - 1, 1 + cells);
  assert.deepEqual([...new Set(svg.match(/#[0-9A-F]{6}/g))].sort(), ['#0F0E16', '#F0F2E8']);
  assert.match(svg, /viewBox="0 0 15 15"/);
  assert.match(svg, /shape-rendering="crispEdges"/);
});

test('the PNG icon is 180 px with 12 px modules', () => {
  const px = iconPixels(180);
  assert.equal(px.length, 180 * 180 * 4);
  assert.deepEqual([...px.subarray(0, 4)], [0x0F, 0x0E, 0x16, 0xFF]);
  let pale = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i] === 0xF0 && px[i + 1] === 0xF2 && px[i + 2] === 0xE8) pale++;
  assert.equal(pale, cells * 144);
});

test('the icon files in assets are what the tool makes', () => {
  assert.equal(fs.readFileSync(path.join(root, 'assets/icon.svg'), 'utf8'), iconSvg());
  const png = readPng(path.join(root, 'assets/icon-180.png'));
  assert.deepEqual([png.w, png.h], [180, 180]);
  assert.deepEqual(png.rgba, iconPixels(180));
});

test('the page uses the icon and carries the full name as its title', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /<title>SEEKER - kinetic bounce<\/title>/);
  assert.match(html, /<link rel="icon" href="assets\/icon\.svg"/);
  assert.match(html, /<link rel="apple-touch-icon" href="assets\/icon-180\.png"/);
});
