import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFb, rgb, mix, rect, pset, blit, blitRot, rotRect, fitView, line } from '../src/render/fb.js';

const count = (fb, c) => fb.px.reduce((n, v) => n + (v === c), 0);

test('rgb packs #RRGGBB the way ImageData stores it', () => {
  assert.equal(rgb('#B9A87B'), 0xFF7BA8B9);
  const fb = makeFb(1, 1);
  fb.px[0] = rgb('#B9A87B');
  assert.deepEqual([...fb.bytes], [0xB9, 0xA8, 0x7B, 0xFF]);
});

test('mix blends two colours', () => {
  assert.equal(mix(rgb('#000000'), rgb('#FFFFFF'), 0), rgb('#000000'));
  assert.equal(mix(rgb('#000000'), rgb('#FFFFFF'), 1), rgb('#FFFFFF'));
  assert.equal(mix(rgb('#102030'), rgb('#304050'), 0.5), rgb('#203040'));
});

test('rect and pset clip at the edges', () => {
  const fb = makeFb(8, 8);
  rect(fb, -2, -2, 5, 5, 1);
  assert.equal(count(fb, 1), 9);
  rect(fb, 6, 6, 9, 9, 2);
  assert.equal(count(fb, 2), 4);
  rect(fb, 20, 0, 3, 3, 3);
  pset(fb, -1, 0, 3); pset(fb, 8, 0, 3); pset(fb, 0, 8, 3);
  assert.equal(count(fb, 3), 0);
});

test('blit skips transparent pixels and can mirror', () => {
  const sp = { w: 2, h: 1, px: Uint32Array.of(5, 0) };
  const fb = makeFb(4, 1);
  fb.px.fill(9);
  blit(fb, sp, 0, 0);
  blit(fb, sp, 2, 0, true);
  assert.deepEqual([...fb.px], [5, 9, 9, 5]);
});

test('blitRot without rotation equals blit; half a turn mirrors through the anchor', () => {
  const sp = { w: 2, h: 2, px: Uint32Array.of(1, 2, 3, 4) };
  const a = makeFb(6, 6), b = makeFb(6, 6), c = makeFb(6, 6);
  blit(a, sp, 2, 2);
  blitRot(b, sp, 3, 3, 0, 1, 1);
  assert.deepEqual([...b.px], [...a.px]);
  blitRot(c, sp, 3, 3, Math.PI, 1, 1);
  assert.deepEqual([c.px[2 * 6 + 2], c.px[2 * 6 + 3], c.px[3 * 6 + 2], c.px[3 * 6 + 3]], [4, 3, 2, 1]);
});

test('rotRect: unrotated it covers exactly its pixels', () => {
  const fb = makeFb(20, 20);
  rotRect(fb, 10, 10, 3, 2, 0, () => 7);
  assert.equal(count(fb, 7), 24);
});

test('rotRect: turned by 45° it keeps its area within a few pixels', () => {
  const fb = makeFb(64, 64);
  rotRect(fb, 32, 32, 15, 15, Math.PI / 4, () => 7);
  const n = count(fb, 7);
  assert.ok(n > 860 && n < 940, `${n} pixels`);
});

test('rotRect: the lit rim is on top on screen, whatever the angle', () => {
  for (const a of [0, 0.7, Math.PI / 2, 2.2, Math.PI]) {
    const fb = makeFb(40, 40);
    rotRect(fb, 20, 20, 8, 8, a, (lx, ly, edge) => edge === 1 ? 1 : edge === 2 ? 2 : 3);
    for (let x = 0; x < 40; x++) {
      const column = [];
      for (let y = 0; y < 40; y++) if (fb.px[y * 40 + x]) column.push(fb.px[y * 40 + x]);
      if (column.length > 1) { assert.equal(column[0], 1); assert.equal(column.at(-1), 2); }
    }
  }
});

test('fitView scales by whole numbers and fills tall screens up to 400 px', () => {
  assert.deepEqual(fitView(1080, 2400), { scale: 6, w: 180, h: 400 });   // tall phone
  assert.deepEqual(fitView(1920, 1080), { scale: 3, w: 180, h: 360 });   // desktop
  assert.deepEqual(fitView(1920, 930), { scale: 3, w: 180, h: 310 });    // a browser window on that desktop: three times, not twice
  assert.deepEqual(fitView(360, 640), { scale: 2, w: 180, h: 320 });
  assert.deepEqual(fitView(100, 100), { scale: 1, w: 180, h: 300 });
});

test('line joins two points without gaps, in any direction, clipped at the edges', () => {
  const fb = makeFb(8, 8);
  line(fb, 1, 1, 6, 3, 4);
  assert.equal(count(fb, 4), 6);
  assert.equal(fb.px[1 * 8 + 1], 4);
  assert.equal(fb.px[3 * 8 + 6], 4);
  line(fb, 6, 6, 6, 2, 5);
  assert.equal(count(fb, 5), 5);
  line(fb, -5, 0, 20, 0, 6);
  assert.equal(count(fb, 6), 8);
});

test('line rounds its endpoints and ignores endpoints that are not numbers', () => {
  const fb = makeFb(8, 8);
  line(fb, 1.4, 1.6, 5.5, 1.6, 7);
  assert.equal(count(fb, 7), 6);
  assert.equal(fb.px[2 * 8 + 1], 7);
  assert.equal(fb.px[2 * 8 + 6], 7);
  line(fb, 0, 0, NaN, 3, 8);
  assert.equal(count(fb, 8), 0);
});
