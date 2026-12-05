import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { T } from '../src/tuning.js';
import { createRun, step } from '../src/sim.js';
import { BIOMES, biomeOf } from '../src/stages.js';
import { makeFb, col } from '../src/render/fb.js';
import { makeCamera, updateCamera, drawWorld } from '../src/render/world.js';
import { drawLight } from '../src/render/light.js';
import { drawHero } from '../src/render/hero.js';
import { textW, UI } from '../src/render/hud.js';
import { pngHead, pngPixels, pngFile } from '../src/png.js';
import { GAME, HOME, resultWords, resultLines, resultText, postUrl, deflate, picturePng } from '../src/share.js';
import { drawResult, RESULT } from '../src/render/result.js';
import { loadArt } from '../tools/art.mjs';

const art = loadArt();
const be = (bytes, p) => ((bytes[p] << 24) | (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3]) >>> 0;
const packed = async (bytes) => new Uint8Array(zlib.deflateSync(bytes));

// The chunks of a PNG file: [tag, data, whether its checksum is right].
function chunks(bytes) {
  const out = [];
  for (let p = 8; p + 12 <= bytes.length;) {
    const len = be(bytes, p), tag = String.fromCharCode(...bytes.subarray(p + 4, p + 8));
    out.push([tag, bytes.subarray(p + 8, p + 8 + len), zlib.crc32(bytes.subarray(p + 4, p + 8 + len)) === be(bytes, p + 8 + len)]);
    p += 12 + len;
  }
  return out;
}

test('a PNG file of the game\'s own: the reader gives back every pixel, and signature, head and checksums are right', async () => {
  for (const [w, h, fill] of [[7, 5, (i) => (i * 7919) & 255], [12, 9, (i) => ((i >> 2) % 12 < 6 ? 200 : 13)], [1, 1, () => 77]]) {
    const rgba = new Uint8ClampedArray(w * h * 4).map((_, i) => (i % 4 === 3 ? 255 : fill(i)));
    const bytes = await pngFile(w, h, rgba, packed);
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    const parts = chunks(bytes);
    assert.deepEqual(parts.map(([tag]) => tag), ['IHDR', 'IDAT', 'IEND']);
    assert.ok(parts.every(([, , sound]) => sound), 'every checksum');
    assert.deepEqual([...parts[0][1]], [0, 0, 0, w, 0, 0, 0, h, 8, 2, 0, 0, 0], 'RGB, 8 bits, not interlaced');
    const head = pngHead(bytes), back = pngPixels(head, zlib.inflateSync(head.idat));
    assert.deepEqual([back.w, back.h], [w, h]);
    assert.deepEqual(back.rgba, rgba);
  }
});

test('the browser\'s own packer packs what zlib unpacks', async () => {
  const bytes = Uint8Array.from({ length: 5000 }, (_, i) => (i * i) & 255);
  assert.deepEqual(new Uint8Array(zlib.inflateSync(await deflate(bytes))), bytes);
});

test('the words of a result: on its picture and in a post, with medal and day only where there are any', () => {
  const plain = { score: 395, height: 33, stage: 1, medal: '', cause: 'flood', daily: '' };
  const full = { score: 79365, height: 1210, stage: 7, medal: 'silver', cause: 'wall', daily: '2026-11-22' };
  assert.equal(GAME, 'SEEKER - kinetic bounce');
  assert.deepEqual(resultWords(plain), { big: '395', word: 'SCORE', lines: ['HEIGHT 33 m   STAGE 1', 'LOST TO THE FOG'] });
  assert.deepEqual(resultWords(full), { big: '79365', word: 'SCORE', lines: ['HEIGHT 1210 m   STAGE 7', '*SILVER MEDAL', 'LOST TO A GROWTH', 'TODAY  2026-11-22'] });
  assert.deepEqual(resultWords({ ...plain, cause: '' }).lines, ['HEIGHT 33 m   STAGE 1']);
  // what the window of the game says of it, in the game's own letters
  assert.deepEqual(resultLines(plain), ['SEEKER - kinetic bounce', '395 points, 33 m, stage 1']);
  assert.deepEqual(resultLines(full), ['SEEKER - kinetic bounce', '79365 points, 1210 m, stage 7']);
  // the post: a greeting, the day and the medal where there are any, the numbers, and where to play
  assert.equal(HOME, 'https://theseekergame.github.io/community-games/seeker-kinetic-bounce/');
  assert.deepEqual(resultText(plain), [
    'GM ☀️', 'I just played SEEKER - kinetic bounce', '',
    '\u{1F4AA} 395 points, 33 m, stage 1', '',
    'try to beat my score: https://theseekergame.github.io/community-games/seeker-kinetic-bounce/',
  ]);
  assert.deepEqual(resultText(full), [
    'GM ☀️', 'I just played SEEKER - kinetic bounce', '',
    '\u{1F4C5} TODAY \u00B7 shaft of 2026-11-22', '\u{1F948} Silver medal', '\u{1F4AA} 79365 points, 1210 m, stage 7', '',
    'try to beat my score: https://theseekergame.github.io/community-games/seeker-kinetic-bounce/',
  ]);
  assert.equal(resultText({ ...full, medal: 'gold' })[4], '\u{1F947} Gold medal');
  assert.equal(resultText({ ...full, medal: 'bronze', daily: '' })[3], '\u{1F949} Bronze medal');
  assert.ok(resultText(full).every((line) => line === line.trim()), 'no line ends in a blank');
  // every line fits: into the window of the picture, and what the game's window says into that window
  const most = { score: 9999999, height: 99999, stage: 99, medal: 'bronze', cause: 'enemy', daily: '2026-11-22' };
  for (const line of resultWords(most).lines) assert.ok(textW(art.font, line.replace(/^\*/, '')) <= RESULT.wide - 16, line);
  assert.ok(2 * textW(art.font, resultWords(most).big) <= RESULT.wide - 16);
  for (const line of resultLines(most)) assert.ok(textW(art.font, line) <= T.VIEW_W - 36, line);
  // a post is short enough for X, which counts an address as 23 characters whatever its length
  const counted = [...resultText(most).join('\n').replace(HOME, 'x'.repeat(23))].length;
  assert.ok(counted <= 280, `${counted} characters`);
});

test('the address of a post: X, with the words line by line and nothing else', () => {
  const url = new URL(postUrl(['GM ☀️', '', '\u{1F4AA} 395 points, 33 m, stage 1', 'A & B = 100 % #1?', 'play: https://example.org/a/?b=1&c=2']));
  assert.equal(url.origin + url.pathname, 'https://x.com/intent/post');
  assert.deepEqual([...url.searchParams.keys()], ['text'], 'signs, empty lines and an address inside the words stay inside them');
  assert.equal(url.searchParams.get('text'), 'GM ☀️\n\n\u{1F4AA} 395 points, 33 m, stage 1\nA & B = 100 % #1?\nplay: https://example.org/a/?b=1&c=2');
});

test('the picture of a result: 16:9, the shaft as the run left it on the left, the name and the numbers in a window on the right', () => {
  assert.deepEqual([RESULT.w, RESULT.h, RESULT.scale], [400, 225, 3]);
  assert.equal(RESULT.w * 9, RESULT.h * 16);
  const st = createRun(3);
  for (let i = 0; i < 300; i++) step(st, { press: i === 5 });
  const words = { big: '79365', word: 'SCORE', lines: ['HEIGHT 1210 m   STAGE 7', '*SILVER MEDAL'] };
  const pic = drawResult(art, st, words, 250);
  assert.deepEqual([pic.w, pic.h], [400, 225]);
  // the shaft is the picture of the world in its light, without the display
  const shaft = makeFb(T.VIEW_W, RESULT.h), cam = makeCamera();
  updateCamera(cam, st, shaft.h);
  drawWorld(shaft, st, { y: cam.y }, art, BIOMES[biomeOf(st.stage)]);
  const unlit = shaft.px.slice();
  drawLight(shaft, st, cam.y, BIOMES[biomeOf(st.stage)]);
  drawHero(shaft, st, Math.round(cam.y));               // and the seeker's own glow over it
  assert.notDeepEqual(shaft.px, unlit);
  for (let y = 0; y < shaft.h; y += 7) assert.deepEqual(pic.px.subarray(y * pic.w + RESULT.left, y * pic.w + RESULT.left + shaft.w), shaft.px.subarray(y * shaft.w, (y + 1) * shaft.w), `row ${y}`);
  // the window: a line of gold all around, the name in warm light, the score in the colour of good news
  const x0 = RESULT.mid - (RESULT.wide >> 1), x1 = x0 + RESULT.wide - 1, edge = col(UI.edge);
  const column = (x) => { let n = 0; for (let y = 0; y < pic.h; y++) if (pic.px[y * pic.w + x] === edge) n++; return n; };
  assert.ok(column(x0) > 150 && column(x0) === column(x1), 'both edges of the window, equally high');
  assert.ok(x0 > RESULT.left + T.VIEW_W && x1 < pic.w, 'beside the shaft, inside the picture');
  const count = (c) => { let n = 0; for (let y = 0; y < pic.h; y++) for (let x = x0; x <= x1; x++) if (pic.px[y * pic.w + x] === c) n++; return n; };
  let light = 0;
  for (let y = 0; y < pic.h; y++) for (let x = x0; x <= x1; x++) { const c = pic.px[y * pic.w + x]; if ((c & 255) > 225 && ((c >>> 8) & 255) > 205) light++; }
  assert.ok(light > 1500, `kinetic bounce, large, in warm light (${light} px)`);
  assert.ok(count(col(UI.good)) > 250, 'the score at twice the size, and the medal');
  assert.ok(count(col(UI.muted)) > 200, 'SEEKER and the other lines step back');
  // other words give another window, the same run the same shaft; nothing of it is left to chance
  assert.deepEqual(drawResult(art, st, words, 250).px, pic.px);
  assert.notDeepEqual(drawResult(art, st, { big: '1', word: 'SCORE', lines: [] }, 250).px, pic.px);
  assert.notDeepEqual(drawResult(art, st, { ...words, word: 'TIME' }, 250).px, pic.px, 'the word above the large number is its own');
});

test('the file of a picture: every pixel three times as large, a PNG the reader gives back', async () => {
  const fb = makeFb(5, 4);
  fb.px.forEach((_, i) => { fb.px[i] = col(['#04060A', '#ABE3D9', '#F0F2E8', '#AD2E41'][(i * 3) % 4]); });
  const bytes = await picturePng(fb, 3, packed);
  const head = pngHead(bytes), back = pngPixels(head, zlib.inflateSync(head.idat)), px = new Uint32Array(back.rgba.buffer);
  assert.deepEqual([back.w, back.h], [15, 12]);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 15; x++) assert.equal(px[y * 15 + x], fb.px[Math.floor(y / 3) * 5 + Math.floor(x / 3)], `${x}/${y}`);
  const st = createRun(3), pic = drawResult(art, st, { big: '5', word: 'SCORE', lines: [] });
  const big = pngHead(await picturePng(pic, RESULT.scale, deflate));
  assert.deepEqual([big.w, big.h], [1200, 675]);
  assert.ok(big.idat.length < 400000, `packed small enough to be shared: ${big.idat.length} bytes`);
});

test('the words of a sprint: the time large on its picture with TIME above it, SPRINT and the day, the hits and the medal; the post says SPRINT and asks to beat the time', () => {
  const fast = { sprint: true, time: 9055, hits: 0, medal: 'gold', daily: '2026-11-29' };
  const slow = { sprint: true, time: 12000, hits: 2, medal: '', daily: '2026-11-29' };
  assert.deepEqual(resultWords(fast), { big: '1:34.3', word: 'TIME', lines: ['SPRINT  2026-11-29', '*GOLD MEDAL'] });
  assert.deepEqual(resultWords(slow), { big: '2:05.0', word: 'TIME', lines: ['SPRINT  2026-11-29', '2 HITS  +6 s'] });
  assert.deepEqual(resultWords({ ...slow, hits: 1 }).lines, ['SPRINT  2026-11-29', '1 HIT  +3 s']);
  assert.deepEqual(resultLines(fast), ['SEEKER - kinetic bounce', 'Sprint 1:34.3, shaft of 2026-11-29']);
  assert.deepEqual(resultText(fast), [
    'GM \u2600\uFE0F', 'I just played SEEKER - kinetic bounce', '',
    '\u23F1\uFE0F SPRINT \u00B7 shaft of 2026-11-29', '\u{1F947} Gold medal', '\u{1F3C1} 1:34.3', '',
    'try to beat my time: https://theseekergame.github.io/community-games/seeker-kinetic-bounce/',
  ]);
  assert.equal(resultText(slow)[4], '\u{1F3C1} 2:05.0, 2 hits +6 s');
  for (const line of [...resultWords(slow).lines, ...resultLines(slow)]) assert.ok(textW(art.font, line) <= T.VIEW_W - 36, line);
});
