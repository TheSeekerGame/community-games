// The files of SEEKER Audio in vendor/ are exactly those of the commit VENDORED.md names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'vendor', 'seeker-audio');
const note = fs.readFileSync(path.join(dir, 'VENDORED.md'), 'utf8');
const listed = [...note.matchAll(/^\| `([^`]+)` \| `([0-9a-f]{40})` \|$/gm)].map((m) => [m[1], m[2]]);

// The id git gives a file: SHA-1 over "blob <bytes>\0" and the bytes.
function blob(file) {
  const data = fs.readFileSync(file);
  return crypto.createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');
}

function files(d, base = '') {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name), `${base}${e.name}/`) : [`${base}${e.name}`]));
}

test('VENDORED.md names the commit and lists every file that was taken', () => {
  assert.match(note, /commit `[0-9a-f]{40}`/);
  assert.equal(listed.length, 26);
  assert.deepEqual(files(dir).filter((f) => f !== 'VENDORED.md').sort(), listed.map(([f]) => f).sort(), 'the folder holds exactly the listed files');
  for (const f of ['LICENSE.md', 'LICENSE-MIT', 'LICENSE-APACHE', 'worklet/dsp/song.js', 'js/tuning.js']) assert.ok(listed.some(([name]) => name === f), `${f} is listed`);
});

test('no file of SEEKER Audio is edited: each has the id git gives it in that commit', () => {
  for (const [file, id] of listed) assert.equal(blob(path.join(dir, file)), id, `${file} differs from SEEKER Audio`);
});

test('the game does not load SEEKER\'s own worklet entry, its studio or its generator', () => {
  for (const f of ['worklet/processor.js', 'js/generate.js', 'js/app.js', 'js/share.js', 'js/audio/engine.js', 'index.html']) assert.ok(!fs.existsSync(path.join(dir, f)), `${f} is not taken`);
});
