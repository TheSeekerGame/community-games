import test from 'node:test';
import assert from 'node:assert/strict';
import { toLocal, toWorld, sideNormal, hitRect, ridePos } from '../src/geom.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

test('toLocal and toWorld undo each other', () => {
  const b = { x: 40, y: -30, hw: 15, hh: 9, a: 0.8 };
  const [lx, ly] = toLocal(b, 55, -20);
  const [x, y] = toWorld(b, lx, ly);
  near(x, 55); near(y, -20);
});

test('a circle hits when it reaches the side, not before', () => {
  const b = { x: 100, y: 50, hw: 15, hh: 15, a: 0 };
  assert.equal(hitRect(b, 121, 50, 5), null);
  const h = hitRect(b, 119, 52, 5);
  assert.equal(h.side, 0);
  near(h.along, 2);
});

test('sides are numbered right, bottom, left, top', () => {
  const b = { x: 0, y: 0, hw: 15, hh: 15, a: 0 };
  assert.equal(hitRect(b, 19, 0, 5).side, 0);
  assert.equal(hitRect(b, 0, 19, 5).side, 1);
  assert.equal(hitRect(b, -19, 0, 5).side, 2);
  assert.equal(hitRect(b, 0, -19, 5).side, 3);
});

test('at a corner the side the centre is farther out from wins', () => {
  const b = { x: 0, y: 0, hw: 15, hh: 15, a: 0 };
  assert.equal(hitRect(b, 18, -17, 5).side, 0);
  assert.equal(hitRect(b, 17, -18, 5).side, 3);
});

test('side and normal follow the rotation', () => {
  const b = { x: 0, y: 0, hw: 15, hh: 15, a: Math.PI / 2 };   // a quarter turn clockwise on screen
  const h = hitRect(b, 18, 0, 5);                              // touching from the right
  assert.equal(h.side, 3);                                     // which is now the block's top side
  const [nx, ny] = sideNormal(b, 3);
  near(nx, 1); near(ny, 0);
});

test('ridePos puts the circle on the side, one radius out', () => {
  const b = { x: 10, y: 20, hw: 15, hh: 6, a: 0 };
  assert.deepEqual(ridePos(b, 3, 4, 5), [14, 9]);
  assert.deepEqual(ridePos(b, 0, -2, 5), [30, 18]);
  assert.notEqual(hitRect(b, 14, 9, 5), null);                 // exactly touching
});
