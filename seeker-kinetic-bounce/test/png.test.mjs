import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { pngHead, pngPixels } from '../src/png.js';
import { SHEETS, FONT_FILE, buildArt, loadImages } from '../src/render/sprites.js';
import { loadArt } from '../tools/art.mjs';
import { readPng } from '../tools/png.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const be = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
// The decoder does not check the checksums of the chunks, so these files carry zeros there.
const chunk = (tag, data) => [...be(data.length), ...Buffer.from(tag, 'latin1'), ...data, 0, 0, 0, 0];
const file = (w, h, type, raw, extra = [], depth = 8, interlace = 0) => Uint8Array.from([
  137, 80, 78, 71, 13, 10, 26, 10, ...chunk('IHDR', [...be(w), ...be(h), depth, type, 0, 0, interlace]), ...extra,
  ...chunk('IDAT', zlib.deflateSync(Buffer.from(raw))), ...chunk('IEND', []),
]);
const decode = (bytes) => { const head = pngHead(bytes); return pngPixels(head, zlib.inflateSync(head.idat)); };
// FNV-1a over the decoded pixels
const sum = (bytes) => { let h = 0x811C9DC5; for (const v of bytes) { h ^= v; h = Math.imul(h, 0x01000193) >>> 0; } return h; };

test('png: every colour type the decoder knows', () => {
  assert.deepEqual([...decode(file(2, 1, 0, [0, 10, 200])).rgba], [10, 10, 10, 255, 200, 200, 200, 255]);          // grey
  assert.deepEqual([...decode(file(1, 1, 2, [0, 1, 2, 3])).rgba], [1, 2, 3, 255]);                                  // RGB
  assert.deepEqual([...decode(file(1, 1, 4, [0, 9, 128])).rgba], [9, 9, 9, 128]);                                   // grey and alpha
  assert.deepEqual([...decode(file(1, 1, 6, [0, 185, 168, 123, 255])).rgba], [185, 168, 123, 255]);                 // RGBA
  const palette = [...chunk('PLTE', [255, 0, 255, 185, 168, 123]), ...chunk('tRNS', [0])];
  assert.deepEqual([...decode(file(2, 1, 3, [0, 1, 0], palette)).rgba], [185, 168, 123, 255, 255, 0, 255, 0]);      // palette
});

test('png: all five row filters are undone', () => {
  // 2 × 5 pixels of grey; the rows are filtered with None, Sub, Up, Average and Paeth
  const raw = [0, 10, 20, 1, 10, 10, 2, 5, 5, 3, 3, 4, 4, 1, 1];
  const { w, h, rgba } = decode(file(2, 5, 0, raw));
  assert.deepEqual([w, h], [2, 5]);
  assert.deepEqual(Array.from({ length: 10 }, (_, i) => rgba[i * 4]), [10, 20, 10, 20, 15, 25, 10, 21, 11, 22]);
});

test('png: what is not a plain 8-bit PNG is refused with a clear message', () => {
  assert.throws(() => pngHead(Uint8Array.from([1, 2, 3])), /not a PNG file/);
  assert.throws(() => pngHead(file(1, 1, 6, [0, 0, 0, 0, 0], [], 16)), /only 8-bit PNG/);
  assert.throws(() => pngHead(file(1, 1, 6, [0, 0, 0, 0, 0], [], 8, 1)), /only 8-bit PNG/);
  const head = pngHead(file(2, 2, 6, [0, 0, 0, 0, 0]));
  assert.throws(() => pngPixels(head, zlib.inflateSync(head.idat)), /cut short/);
});

test('png: the images of the game decode to exactly the known pixels', () => {
  const known = {
    'assets/font/PixelFont2.png': [159, 37, 0xABD6F948],
    'assets/seeker/IdleSheet__r2c12__96x96.png': [1152, 192, 0xA2984192],
    'assets/seeker/Roll__r1c4__48x48.png': [192, 48, 0x5EBA4E01],
    'assets/seeker/FallSheet__r2c6__48x48.png': [288, 96, 0x35C3B6CD],
    'assets/seeker/DeathSheet__r1c7__48x48.png': [336, 48, 0x98E726D1],
    'assets/icon-180.png': [180, 180, 0x948194C5],
    'assets/creatures/Fly__r1c5__36x36.png': [180, 36, 0xF5EFEC3E],
    'assets/creatures/FlySmall__r1c5__36x36.png': [180, 36, 0x62EAE8E8],
    'assets/creatures/SpiderIdle__r1c6__48x48.png': [288, 48, 0xC96E3F00],
    'assets/creatures/VoidBody__r1c1__48x48.png': [48, 48, 0x12149E6D],
    'assets/creatures/VoidFace__r1c1__48x48.png': [48, 48, 0x60646F35],
    'assets/creatures/ObserverFly__r1c4__64x64.png': [256, 64, 0x309BD0F5],
    'assets/creatures/OpiPrepare__r1c5__84x84.png': [420, 84, 0xE52A70A7],
    'assets/creatures/OpiInhale__r1c29__84x84.png': [2436, 84, 0x6882EA15],
  };
  for (const [name, [w, h, pixels]] of Object.entries(known)) {
    const im = readPng(path.join(root, name));
    assert.deepEqual([im.w, im.h, sum(im.rgba)], [w, h, pixels], name);
  }
  assert.throws(() => readPng(path.join(root, 'package.json')), /package\.json: not a PNG file/);
});

test('the loader of the browser decodes without a canvas and builds the same art as the Node reader', async () => {
  const asked = [];
  const get = async (url) => { asked.push(url); return new Response(fs.readFileSync(path.join(root, url))); };
  const images = await loadImages('', get);
  assert.deepEqual(asked, [FONT_FILE, ...Object.values(SHEETS).map((s) => s.file)]);
  assert.deepEqual(buildArt(images), loadArt());
});

test('a missing image rejects with a short message', async () => {
  await assert.rejects(loadImages('', async () => new Response('', { status: 404 })), /^Error: Could not load assets\/font\/PixelFont2\.png$/);
  await assert.rejects(loadImages('', async () => { throw new TypeError('Failed to fetch'); }), /^Error: Could not load /);
});

test('no part of the game reads pixels back from a canvas', () => {
  for (const dir of ['src', 'src/render']) {
    for (const name of fs.readdirSync(path.join(root, dir))) {
      if (!name.endsWith('.js')) continue;
      assert.ok(!/getImageData|toDataURL/.test(fs.readFileSync(path.join(root, dir, name), 'utf8')), `${dir}/${name}`);
    }
  }
});

test('a browser that cannot unpack the images is told so', async () => {
  const get = async (url) => new Response(fs.readFileSync(path.join(root, url)));
  const saved = globalThis.DecompressionStream;
  globalThis.DecompressionStream = undefined;
  try {
    await assert.rejects(loadImages('', get), /^Error: This browser is too old for the game/);
  } finally {
    globalThis.DecompressionStream = saved;
  }
});
