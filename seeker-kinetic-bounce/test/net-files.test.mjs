import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { makeFb, col } from '../src/render/fb.js';
import { UI, MEDAL_INK, textW, text, layoutWindow, drawWindow, drawCup } from '../src/render/hud.js';
import { CROWN_H } from '../src/render/ornament.js';
import { RELAYS } from '../src/net/nostr.js';
import { RPCS } from '../src/net/chain.js';
import { loadArt } from '../tools/art.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const { font } = loadArt();

// What the page may reach is written in two places: where the game dials, and in the policy
// of the page that lets it. They must say the same.
test('the page lets the game connect to its relays, to the two RPCs and to a relay on this machine, and to nothing else', () => {
  const policy = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(read('index.html'))[1];
  const rules = Object.fromEntries(policy.split(';').map((r) => r.trim().split(/\s+/)).map(([name, ...v]) => [name, v]));
  assert.deepEqual(rules['connect-src'].sort(), ["'self'", ...RPCS, ...RELAYS, 'ws://localhost:*', 'ws://127.0.0.1:*'].sort());
  assert.deepEqual(rules['default-src'], ["'none'"]);
  assert.deepEqual(rules['script-src'], ["'self'"], 'only the game\'s own files run');
  assert.deepEqual(rules['form-action'], ["'none'"]);
});

test('the library of the curve is the file as it came', () => {
  const sum = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'vendor/noble-secp256k1.js'))).digest('hex');
  assert.equal(sum, 'fb2f5bc4f05fca63bbeec3c28d1ed1e928e5d6790efb86aabe3edc21cc685a2d');
  assert.ok(fs.existsSync(path.join(root, 'licenses/noble-secp256k1-MIT.txt')));
});

// The promise of wallet.js and of the README, held to the letter: in what the game runs there
// is no way to send, approve or sign anything but the one plain message.
test('the game can ask a wallet for its address and one signature, and has no word for anything else', () => {
  const files = fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter((f) => f.endsWith('.js'));
  const asked = new Set();
  for (const f of files) {
    const code = read(path.join('src', f)).replace(/\/\/.*$/gm, '');
    for (const m of code.matchAll(/method:\s*'([^']+)'/g)) asked.add(m[1]);
    assert.doesNotMatch(code, /eth_send|eth_sign|signTypedData|wallet_|setApprovalForAll|approve\(/, f);
  }
  assert.deepEqual([...asked].sort(), ['POST', 'eth_call', 'eth_requestAccounts', 'personal_sign']);
});

// A table in a window: the lists of the best.
test('a window draws a table: the rank ends at one edge, the name begins right of it, the value ends at the right, a medal is a light', () => {
  const rows = [
    { rank: '1', name: 'ESKABE', value: '184325', medal: 'gold' },
    { rank: '10', name: 'ANNA', value: '0:41.6', medal: 'silver', own: true },
    null,
    { head: 'SPRINT' },
    { rank: '', name: 'YOUR ENTRY', value: '77', own: true },
  ];
  const win = { title: 'TOP 10', crown: true, lines: ['CLIMB  ALL TIME', ''], rows, items: ['NEXT: CLIMB TODAY', 'BACK', 'HOME'], foot: 2 };
  const fb = makeFb(180, 320), L = drawWindow(fb, font, win, 0, 0);
  const without = makeFb(180, 320);
  drawWindow(without, font, { ...win, rows: rows.map(() => null) }, 0, 0);
  const bare = layoutWindow(fb, font, { ...win, rows: undefined });
  assert.equal(L.h - bare.h, rows.length * 10 + 4, 'ten pixels a row');
  assert.equal(L.rowY, L.lineY + 2 * 11 + 4, 'below the lines');
  // every pixel of a text stands in its ink at its place
  const stands = (str, x, y, hex) => {
    const probe = makeFb(180, 320), ink = col(hex);
    text(probe, font, str, x, y, ink);
    let n = 0;
    for (let i = 0; i < probe.px.length; i++) if (probe.px[i] === ink) { if (fb.px[i] !== ink) return false; n++; }
    return n > 0;
  };
  const y = (i) => L.rowY + i * 10, right = L.x + L.w - 18;
  assert.ok(stands('1', L.x + 24 - textW(font, '1'), y(0), UI.muted) && stands('10', L.x + 24 - textW(font, '10'), y(1), UI.good), 'ranks end at one edge');
  assert.ok(stands('ESKABE', L.x + 29, y(0), UI.bright) && stands('ANNA', L.x + 29, y(1), UI.good), 'the own row in the ink of good news');
  assert.ok(stands('184325', right - textW(font, '184325'), y(0), UI.bright) && stands('0:41.6', right - textW(font, '0:41.6'), y(1), UI.good));
  assert.equal(fb.px[(y(0) + 4) * 180 + right + 4], col(MEDAL_INK.gold));
  assert.equal(fb.px[(y(1) + 4) * 180 + right + 4], col(MEDAL_INK.silver));
  assert.notEqual(fb.px[(y(4) + 4) * 180 + right + 4], col(MEDAL_INK.gold), 'no medal, no light');
  assert.ok(stands('SPRINT', (180 - textW(font, 'SPRINT')) >> 1, y(3), UI.muted), 'a head stands in the middle');
  assert.ok(stands('YOUR ENTRY', L.x + 29, y(4), UI.good));
  for (let j = y(2); j < y(2) + 10; j++) for (let i = L.x + 8; i < L.x + L.w - 8; i++) assert.equal(fb.px[j * 180 + i], without.px[j * 180 + i], 'an empty row draws nothing');
  // the first three of a list have a small cup where their rank would stand
  const top = [{ rank: '1', name: 'A', value: '9', cup: 'gold' }, { rank: '2', name: 'B', value: '8', cup: 'silver' }, { rank: '3', name: 'C', value: '7', cup: 'bronze' }, { rank: '4', name: 'D', value: '6' }];
  const cups = makeFb(180, 320), C = drawWindow(cups, font, { ...win, rows: top }, 0, 0);
  for (const [i, kind] of ['gold', 'silver', 'bronze'].entries()) {
    const probe = makeFb(180, 320);
    drawCup(probe, C.x + 17, C.rowY + i * 10 + 1, kind);
    let n = 0;
    for (let k = 0; k < probe.px.length; k++) if (probe.px[k]) { assert.equal(cups.px[k], probe.px[k], `row ${i + 1}: its cup of ${kind}, pixel for pixel`); n++; }
    assert.ok(n > 20, 'a cup of seven by seven');
  }
  const fourth = makeFb(180, 320);
  text(fourth, font, '4', C.x + 24 - textW(font, '4'), C.rowY + 30, col(UI.muted));
  assert.ok(fourth.px.some((p) => p) && fourth.px.every((p, k) => !p || cups.px[k] === p), 'the fourth has its number');
  // the list wears a crown above its title: room for it, and in it a large cup of gold
  assert.equal(C.h - layoutWindow(cups, font, { ...win, rows: top, crown: false }).h, CROWN_H - 3, 'the crown has its room');
  let crowned = 0;
  for (let j = C.crownY; j < C.titleY; j++) for (let i = 60; i < 120; i++) if (cups.px[j * 180 + i] === col('#F2C14E')) crowned++;
  assert.ok(crowned > 60, `and stands in it (${crowned} pixels of its gold)`);
  // a light for each relay an entry goes to
  const lit = (frame) => {
    const pic = makeFb(180, 320), W = drawWindow(pic, font, { ...win, rows: top, lights: ['RELAYS', ['ok', 'bad', 'waiting', '']] }, 0, frame);
    const x0 = ((180 - (textW(font, 'RELAYS') + 6 + 4 * 7 - 3)) >> 1) + textW(font, 'RELAYS') + 6;
    return [0, 1, 2, 3].map((k) => pic.px[(W.lightY + 3) * 180 + x0 + k * 7 + 1]);
  };
  assert.deepEqual(lit(0), [UI.good, UI.heart, UI.bright, UI.dim].map(col), 'gold where a relay took the entry, red where it failed, bright while it is waited for, dark where it was not reached');
  assert.deepEqual(lit(3), [UI.good, UI.heart, UI.dim, UI.dim].map(col), 'the light of a relay that is waited for blinks');
});
