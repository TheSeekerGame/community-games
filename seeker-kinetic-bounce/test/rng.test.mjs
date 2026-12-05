import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, rand, range, pick, chance } from '../src/rng.js';

test('same seed, same sequence', () => {
  const a = makeRng(42), b = makeRng(42);
  for (let i = 0; i < 100; i++) assert.equal(rand(a), rand(b));
});

test('different seeds differ', () => {
  const a = makeRng(1), b = makeRng(2);
  assert.notEqual(rand(a), rand(b));
});

test('values lie in [0, 1) and are spread evenly', () => {
  const r = makeRng(7); let sum = 0;
  for (let i = 0; i < 10000; i++) { const v = rand(r); assert.ok(v >= 0 && v < 1); sum += v; }
  assert.ok(Math.abs(sum / 10000 - 0.5) < 0.02);
});

test('the state is plain data and can be copied', () => {
  const a = makeRng(9); rand(a);
  const b = JSON.parse(JSON.stringify(a));
  assert.equal(rand(a), rand(b));
});

test('range, pick and chance stay in bounds', () => {
  const r = makeRng(3);
  for (let i = 0; i < 1000; i++) {
    const v = range(r, 54, 78); assert.ok(v >= 54 && v < 78);
    assert.ok([18, 24, 30].includes(pick(r, [18, 24, 30])));
    assert.equal(typeof chance(r, 0.5), 'boolean');
  }
});
