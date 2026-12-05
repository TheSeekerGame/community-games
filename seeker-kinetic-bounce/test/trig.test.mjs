import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sin, cos, hypot } from '../src/trig.js';

// A fixed row of numbers, the same in every engine.
function numbers(n, seed = 12345) {
  let s = seed;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  return Array.from({ length: n }, rnd);
}
// A fingerprint of doubles, bit for bit.
function print(values) {
  const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  let h = 2166136261;
  for (const v of values) { f[0] = v; h = Math.imul(Math.imul(h ^ u[0], 16777619) ^ u[1], 16777619) >>> 0; }
  return h;
}

test('sine and cosine are those of Math to twelve digits, near and far', () => {
  const r = numbers(40000);
  for (let i = 0; i < r.length; i++) {
    const x = (r[i] - 0.5) * (i % 2 ? 20 : 40000);
    assert.ok(Math.abs(sin(x) - Math.sin(x)) < 4e-12, `sin(${x})`);
    assert.ok(Math.abs(cos(x) - Math.cos(x)) < 4e-12, `cos(${x})`);
  }
});

test('the plain angles come out plain: no turn at all has a cosine of exactly 1 and a sine of 0', () => {
  assert.equal(cos(0), 1);
  assert.equal(sin(0), 0);
  assert.equal(cos(Math.PI), -1);
  assert.equal(sin(Math.PI / 2), 1);
  assert.ok(Math.abs(cos(Math.PI / 2)) < 1e-15 && Math.abs(sin(Math.PI)) < 1e-15);
  assert.equal(sin(-0.3), -sin(0.3));
  assert.equal(cos(-0.3), cos(0.3));
});

test('the length of a step is the root of its squares', () => {
  assert.equal(hypot(3, 4), 5);
  assert.equal(hypot(-6, 8), 10);
  assert.equal(hypot(0, 0), 0);
  assert.equal(hypot(1.5, 2.5), Math.sqrt(1.5 * 1.5 + 2.5 * 2.5));
});

// The point of the module: every engine comes to these very bits. The numbers were read in
// Node; Chromium and Firefox come to the same (measured for the lists of the best).
test('the values are the same bits everywhere: their fingerprints are fixed', () => {
  const r = numbers(60000), near = r.map((v) => (v - 0.5) * 4 * Math.PI), far = r.map((v) => (v - 0.5) * 2e5);
  assert.deepEqual(
    [print(near.map(sin)), print(near.map(cos)), print(far.map(sin)), print(far.map(cos)), print(far.map((v, i) => hypot(v / 250, near[i] * 60)))],
    PRINTS,
  );
});

// What decides a run takes nothing from Math whose last digit engines are free to choose.
test('the simulation asks Math for nothing an engine may round its own way', () => {
  for (const file of ['sim.js', 'gen.js', 'creatures.js', 'geom.js', 'stages.js', 'rng.js', 'trig.js', 'replay.js', 'practice.js', 'title.js', 'tuning.js']) {
    const code = fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
    const found = code.match(/Math\.(?!PI\b|SQRT1_2\b|abs\b|ceil\b|floor\b|round\b|max\b|min\b|sqrt\b|imul\b|sign\b|trunc\b)\w+|\*\*/g);
    assert.equal(found, null, `${file} uses ${found}`);
  }
});

const PRINTS = [1887159324, 1708423580, 4034662075, 463928495, 3454304931];
