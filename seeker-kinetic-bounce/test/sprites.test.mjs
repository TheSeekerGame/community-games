import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sliceSheet, parseFont, idleFrame, rollFrame, fallFrame, deathFrame, recolor, lightEdge, edge, SHEETS } from '../src/render/sprites.js';
import { rgb, col } from '../src/render/fb.js';
import { loadArt } from '../tools/art.mjs';
import { readPng, writePng } from '../tools/png.mjs';

const GOLD = 0xFF7BA8B9;                       // #B9A87B as a pixel value
const COLORS = { '.': [0, 0, 0, 0], M: [255, 0, 255, 255], '#': [255, 255, 255, 255], x: [41, 48, 62, 255], g: [185, 168, 123, 255] };

// Builds { w, h, rgba } from rows of characters.
function image(rows) {
  const w = rows[0].length, h = rows.length, rgba = new Uint8ClampedArray(w * h * 4);
  rows.forEach((row, y) => [...row].forEach((ch, x) => rgba.set(COLORS[ch], (y * w + x) * 4)));
  return { w, h, rgba };
}

test('sliceSheet cuts cells row by row and drops transparent and magenta pixels', () => {
  const cells = sliceSheet(image(['g.M.', '..gg']), 2, 1);
  assert.equal(cells.length, 4);
  assert.deepEqual([...cells[0].px], [GOLD, 0]);
  assert.deepEqual([...cells[1].px], [0, 0]);
  assert.deepEqual([...cells[3].px], [GOLD, GOLD]);
});

test('sliceSheet can crop every cell', () => {
  const [cell] = sliceSheet(image(['....', '.g..', '....', '....']), 4, 4, [1, 1, 2, 2]);
  assert.equal(cell.w, 2);
  assert.deepEqual([...cell.px], [GOLD, 0, 0, 0]);
});

test('parseFont reads bands and cells of varying width from the magenta lines', () => {
  const font = parseFont(image([
    'MMMMMMMM',
    'M#.M#x.M',
    'M.xM.#xM',
    'MMMMMMMM',
    'M##xMMMM',
    'M.xxMMMM',
    'MMMMMMMM',
  ]), [65, 97]);
  assert.equal(font.h, 2);
  assert.deepEqual([...font.glyphs.keys()], [65, 66, 97]);
  assert.equal(font.glyphs.get(65).w, 2);
  assert.deepEqual([...font.glyphs.get(66).px], [1, 2, 0, 0, 1, 2]);
  assert.equal(font.glyphs.get(97).w, 3);
});

test('frame order follows the .anim.toml files', () => {
  assert.deepEqual([0, 1, 2, 3, 11, 12, 13].map(idleFrame), [12, 13, 14, 15, 23, 14, 15]);
  assert.deepEqual([0, 3, 4].map(rollFrame), [0, 3, 0]);
  assert.deepEqual([0, 1, 2, 5, 6].map(fallFrame), [0, 1, 2, 5, 2]);
  assert.deepEqual([0, 6, 7, 99].map(deathFrame), [0, 6, 6, 6]);
});

test('png: what is written can be read back', () => {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'shots');      // git-ignored
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `png-test-${process.pid}.png`);
  const rgba = Uint8ClampedArray.of(185, 168, 123, 255, 0, 0, 0, 0, 1, 2, 3, 4, 255, 0, 255, 255);
  writePng(file, 2, 2, rgba);
  const back = readPng(file);
  fs.unlinkSync(file);
  assert.deepEqual([back.w, back.h, ...back.rgba], [2, 2, ...rgba]);
});

test('the real font: 95 glyphs, 11 px high, letters mostly 4 px wide', () => {
  const { font } = loadArt();
  assert.equal(font.glyphs.size, 95);
  assert.equal(font.h, 11);
  assert.equal(font.glyphs.get(32).w, 2);         // space
  assert.equal(font.glyphs.get(65).w, 4);         // A
  assert.equal(font.glyphs.get(77).w, 6);         // M
  assert.ok(font.glyphs.has(126));                // ~
  const zero = font.glyphs.get(48);               // 0: soft corners and a soft dot in the middle
  assert.deepEqual([...zero.px.subarray(2 * 4, 5 * 4)], [3, 1, 3, 0, 1, 2, 1, 0, 1, 3, 1, 2]);
});

test('the real sheets: frame counts, measured crops, seeker gold', () => {
  const art = loadArt();
  assert.deepEqual([art.idle.length, art.roll.length, art.fall.length, art.death.length], [24, 4, 12, 7]);
  for (const list of [art.idle, art.roll, art.fall, art.death]) for (const sp of list) assert.ok(sp.px.includes(GOLD));
  const stand = art.idle[14];                     // frame 15: standing, facing right
  const row = (y) => [...stand.px.subarray(y * 18, y * 18 + 18)];      // with its outline: one pixel more on every side
  const column = (x) => Array.from({ length: 18 }, (_, y) => stand.px[y * 18 + x]);
  assert.ok(row(14).some(Boolean), 'the feet stand on row 14');
  assert.ok(row(16).every((v) => v === 0) && row(17).every((v) => v === 0), 'nothing below the feet but their outline');
  assert.ok(row(0).every((v) => v === 0) && column(0).every((v) => v === 0) && column(17).every((v) => v === 0), 'nothing is cut off');
});

test('recolor swaps exact colours and leaves everything else', () => {
  const sp = { w: 4, h: 1, px: Uint32Array.of(rgb('#D5C066'), rgb('#D5C067'), 0, GOLD) };
  recolor([sp], { '#D5C066': '#C2C9C9' });
  assert.deepEqual([...sp.px], [rgb('#C2C9C9'), rgb('#D5C067'), 0, GOLD]);
});

test('lightEdge lights every pixel with nothing above it, unless it is lighter already', () => {
  const D = rgb('#181C20'), L = rgb('#C2C9C9'), E = rgb('#4F5D73');
  const sp = { w: 3, h: 3, px: Uint32Array.of(D, 0, L, D, D, D, 0, D, 0) };
  lightEdge([sp], '#4F5D73');
  assert.deepEqual([...sp.px], [E, 0, L, D, E, D, 0, D, 0]);
});

test('the creatures of the sheets: frame counts, measured crops, a lit bat with eyes of red embers, and its small one', () => {
  const art = loadArt(), RED = rgb('#FF4632');
  assert.deepEqual(Object.keys(SHEETS).filter((k) => !['idle', 'roll', 'fall', 'death'].includes(k)), ['bat', 'batlet', 'spider', 'voidBody', 'voidFace', 'observer', 'opiPrepare', 'opiInhale', 'squidIdle', 'squidJump', 'squidAir', 'squidFall']);
  // the squid of the fog: four moves, its mark turned to red embers, a lit edge on its dark body
  const squid = ['squidIdle', 'squidJump', 'squidAir', 'squidFall'];
  assert.deepEqual(squid.map((k) => [art[k].length, art[k][0].w, art[k][0].h]), [[18, 14, 8], [5, 12, 12], [5, 16, 12], [5, 18, 7]]);
  for (const k of squid) for (const sp of art[k]) {
    assert.ok(sp.px.includes(col('#FF4632')) && sp.px.includes(col('#A794BE')), k);
    assert.ok(!sp.px.includes(col('#644263')) && !sp.px.includes(col('#000000')) && !sp.px.includes(col('#171B1F')), `${k}: none of its old colours is left`);
  }
  assert.deepEqual([art.observer.length, art.opiPrepare.length, art.opiInhale.length], [4, 5, 29]);
  assert.deepEqual([[art.observer[0].w, art.observer[0].h], [art.opiPrepare[0].w, art.opiPrepare[0].h], [art.opiInhale[0].w, art.opiInhale[0].h]], [[37, 38], [30, 33], [47, 33]]);
  assert.deepEqual([art.spider.length, art.voidBody.length, art.voidFace.length], [6, 1, 1]);
  assert.deepEqual([[art.spider[0].w, art.spider[0].h], [art.voidBody[0].w, art.voidBody[0].h], [art.voidFace[0].w, art.voidFace[0].h]], [[15, 9], [14, 13], [16, 16]]);
  assert.ok(!art.voidBody[0].px.includes(rgb('#151515')) && art.voidBody[0].px.includes(rgb('#3A2E52')), 'the swirl of the void is lighter than in its sheet');
  assert.deepEqual([art.bat.length, art.batlet.length], [5, 5]);
  assert.deepEqual([!!SHEETS.bat.left, !!SHEETS.batlet.left, !!SHEETS.observer.left], [false, false, true]);
  for (const [name, w, h] of [['bat', 22, 11], ['batlet', 9, 5]]) {
    for (const sp of art[name]) {
      assert.deepEqual([sp.w, sp.h], [w, h], name);
      assert.ok(sp.px.some(Boolean), `${name}: a frame is empty`);
      assert.ok(!sp.px.includes(GOLD), `${name}: seeker gold`);
      for (const hex of ['#97ACB0', '#C2C9C9']) if (name === 'bat' || hex === '#97ACB0') assert.ok(!sp.px.includes(rgb(hex)), `${name}: the pale eye ${hex} is still there`);
    }
    assert.ok(art[name].filter((sp) => sp.px.includes(RED)).length >= art[name].length - 1, `${name}: its eyes are red embers`);
  }
  for (const sp of art.bat) {
    const empty = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (sp.px[y * 22 + x]) return false; return true; };
    assert.ok(empty(0, 0, 21, 0) && empty(0, 10, 21, 10) && empty(0, 0, 0, 10) && empty(21, 0, 21, 10), 'the bat touches the edge of its crop');
    const edge = [...sp.px].filter((c, i) => c && (i < sp.w || !sp.px[i - sp.w]));
    assert.ok(edge.length >= 8 && edge.every((c) => c === rgb('#4F5D73') || c === RED), 'the upper edge of the bat is lit');
  }
});

test('edge: a dark line around a figure and light on its upper edge, one pixel more on every side', () => {
  const A = rgb('#B9A87B'), B = rgb('#6B6258'), DARK = rgb('#08080E');
  const sp = { w: 3, h: 3, px: Uint32Array.of(0, A, 0, B, A, 0, 0, B, 0) };
  const [out] = edge([sp]);
  assert.deepEqual([out.w, out.h], [5, 5]);
  const at = (x, y) => out.px[y * 5 + x];
  assert.equal(at(2, 3), B, 'a pixel with something above it keeps its colour');
  assert.equal(at(2, 2), A);
  assert.notEqual(at(2, 1), A, 'the top pixel is lit');
  const lum = (v) => (v & 255) + ((v >> 8) & 255) + ((v >> 16) & 255);
  assert.ok(lum(at(2, 1)) > lum(A));
  assert.ok(lum(at(1, 2)) > lum(B), 'and so is every pixel with nothing above it');
  for (const [x, y] of [[2, 0], [1, 1], [3, 1], [0, 2], [3, 2], [1, 3], [3, 3], [2, 4]]) assert.equal(at(x, y), DARK, `outline at ${x}/${y}`);
  for (const [x, y] of [[0, 0], [4, 0], [0, 4], [4, 4], [4, 2]]) assert.equal(at(x, y), 0, `nothing at ${x}/${y}`);
  assert.equal(sp.px[1], A, 'the sprite given is left as it was');
});

test('the figure comes with its outline: 18 x 18, its feet where they stood', () => {
  const art = loadArt();
  for (const k of ['idle', 'roll', 'fall']) for (const sp of art[k]) assert.deepEqual([sp.w, sp.h], [18, 18], k);
  for (const sp of art.death) assert.deepEqual([sp.w, sp.h], [22, 18]);
  const stand = art.idle[14], row = (y) => [...stand.px.subarray(y * 18, y * 18 + 18)];
  assert.ok(row(14).includes(rgb('#0F0E16')), 'the feet stand on row 14');
  assert.ok(row(15).some((v) => v === rgb('#08080E')) && row(15).every((v) => v === 0 || v === rgb('#08080E')), 'below them only the outline');
  assert.ok(row(16).every((v) => v === 0) && row(17).every((v) => v === 0));
});
