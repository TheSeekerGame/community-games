import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, step, poseAt, predictPath } from '../src/sim.js';
import { addBlock } from '../src/gen.js';
import { sideNormal } from '../src/geom.js';
import { makeFb, col } from '../src/render/fb.js';
import { aimPearls, drawAim } from '../src/render/aim.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
const MINT = '#ABE3D9', PALE = '#F0F2E8', VISOR = '#91CBDE';

// The seeker alone on his first rock, pointing straight up; nothing else in the shaft.
function alone() {
  const st = createRun(1, { flood: false });
  st.blocks.length = 1; st.motes = []; st.hazards = []; st.enemies = []; st.powerups = []; st.gates = []; st.gen.y = -Infinity;
  return st;
}
const dist = (st, p) => Math.hypot(p.x - st.seeker.x, p.y - st.seeker.y);
const dirOf = (st) => sideNormal(poseAt(st.blocks.find((b) => b.id === st.seeker.block), st.clock), st.seeker.side);

test('the aim: eight pearls on the line of a launch, 8 px apart from 12 px on, smaller and paler outwards', () => {
  const st = alone(), { pearls, end } = aimPearls(st), [nx, ny] = dirOf(st);
  assert.equal(end, null);
  assert.equal(pearls.length, T.AIM_MARKS);
  pearls.forEach((p, i) => {
    near(dist(st, p), T.R + T.AIM_FIRST + T.AIM_STEP * i);
    near((p.x - st.seeker.x) * ny - (p.y - st.seeker.y) * nx, 0);      // on the line
    assert.ok((p.x - st.seeker.x) * nx + (p.y - st.seeker.y) * ny > 0, 'ahead of him');
    assert.equal(p.hex, MINT);
  });
  near(T.R + T.AIM_FIRST, 12);
  near(pearls[0].r, 1.5); near(pearls[0].a, 1);
  near(pearls.at(-1).r, 0.9); near(pearls.at(-1).a, 0.55);
  for (let i = 1; i < pearls.length; i++) assert.ok(pearls[i].r < pearls[i - 1].r && pearls[i].a < pearls[i - 1].a, `pearl ${i} is smaller and paler`);
});

test('st.aim: the title shows the four near pearls', () => {
  const st = alone();
  st.aim = T.AIM_TITLE;
  assert.equal(T.AIM_TITLE, 4);
  const short = aimPearls(st).pearls, full = (delete st.aim, aimPearls(st).pearls);
  assert.deepEqual(short, full.slice(0, 4));
});

test('the aim ends at the first rock across it, at the cave walls and at the ceiling over a string', () => {
  const st = alone(), k = st.seeker;
  addBlock(st, { x: k.x, y: k.y - 44, w: 24, beats: 0, dir: 1 });      // its lower edge 32 px above him
  const behind = aimPearls(st).pearls;
  assert.deepEqual(behind.map((p) => Math.round(dist(st, p))), [12, 20, 28], 'pearls up to 2 px before the rock');
  st.blocks.length = 1;
  st.gates = [{ stage: 1, y: k.y - 10, open: false }];                    // the ceiling 46 px above him
  assert.deepEqual(aimPearls(st).pearls.map((p) => Math.round(dist(st, p))), [12, 20, 28, 36, 44], 'and up to 2 px before the ceiling');
  st.gates[0].open = true;
  assert.equal(aimPearls(st).pearls.length, T.AIM_MARKS, 'an open string has no ceiling any more');
  st.gates = [];
  let cut = 0;
  for (let i = 0; i < 8 * T.BEAT; i += 4) {
    for (let j = 0; j < 4; j++) step(st, { press: false });
    const ps = aimPearls(st).pearls;
    for (const p of ps) assert.ok(p.x >= T.WALL && p.x < T.VIEW_W - T.WALL, `tick ${st.tick}: a pearl on a cave wall`);
    if (ps.length < T.AIM_MARKS) cut++;
  }
  assert.ok(cut > 0, 'turned towards a wall, the line is shorter');
});

test('wound, every pearl is pale and large; braced by a tap, the aim is plain', () => {
  const st = alone();
  step(st, { press: true, hold: true });
  for (let i = 0; i < T.WIND_TAP; i++) step(st, { press: false, hold: true });
  assert.ok(aimPearls(st).pearls.every((p) => p.hex === MINT), 'braced: the plain aim');
  step(st, { press: false, hold: true });
  const ps = aimPearls(st).pearls;
  assert.equal(ps.length, T.AIM_MARKS);
  assert.ok(ps.every((p) => p.hex === PALE && p.r === 1.5), 'wound: pale and large');
});

test('in flight there is no aim', () => {
  const st = alone();
  step(st, { press: true }); step(st, { press: false });
  assert.equal(st.mode, 'fly');
  assert.deepEqual(aimPearls(st), { pearls: [], end: null });
  const fb = makeFb(T.VIEW_W, 320), before = fb.px.slice();
  drawAim(fb, st, { y: st.seeker.y - 192 });
  assert.deepEqual(fb.px, before);
});

test('with the Visor the same pearls go on along the whole flight: one line, then a small ring where it ends', () => {
  const st = alone(), k = st.seeker;
  addBlock(st, { x: k.x, y: k.y - 100, w: 30, beats: 0, dir: 1 });
  const path = predictPath(st), plain = aimPearls(st).pearls;
  assert.equal(path.ends, true);
  const { pearls, end } = aimPearls(st, path);
  assert.equal(plain.length, T.AIM_MARKS);
  plain.forEach((p, i) => {                                // the aim itself, as without the Visor (the flight leaves a tick later, turned by a tick: within 1.5 px)
    const q = pearls[i];
    near(q.x, p.x, 1.5); near(q.y, p.y, 1.5); near(q.r, p.r); near(q.a, p.a);
    assert.equal(q.hex, p.hex);
  });
  assert.ok(pearls.length > T.AIM_MARKS, 'it goes on beyond the aim');
  for (const p of pearls.slice(T.AIM_MARKS)) assert.deepEqual([p.hex, p.r, p.a], [VISOR, 0.8, 0.6]);
  for (let i = 1; i < pearls.length; i++) near(Math.hypot(pearls[i].x - pearls[i - 1].x, pearls[i].y - pearls[i - 1].y), T.AIM_STEP, 0.01);      // nearly straight up: 8 px apart all the way
  assert.deepEqual(end, path.points.at(-1));
  for (const p of pearls) assert.ok(Math.hypot(p.x - end[0], p.y - end[1]) >= 4 - 1e-6, 'no pearl in the ring');
  // a flight that has not ended when the look ahead runs out has no ring
  assert.equal(aimPearls(st, { points: path.points, ends: false }).end, null);
  // a pearl that would lie 2 px before the ring is left out; without a ring it stays
  const short = [[k.x, k.y - 78]];
  assert.deepEqual([aimPearls(st, { points: short, ends: true }).pearls.length, aimPearls(st, { points: short, ends: false }).pearls.length], [8, 9]);
  // a bend: the pearls follow the path, 8 px apart along it
  const bent = { points: [[k.x, k.y - 40], [k.x + 40, k.y - 40]], ends: true };
  const along = aimPearls(st, bent).pearls;
  assert.deepEqual(along.map((p) => [Math.round(p.x - k.x), Math.round(p.y - k.y)]), [[0, -12], [0, -20], [0, -28], [0, -36], [4, -40], [12, -40], [20, -40], [28, -40], [36, -40]]);
});

test('drawn, a pearl is soft and lies between pixels: its core in full light, its rim mixed into the ground', () => {
  const st = alone(), cam = { y: st.seeker.y - 192 }, top = Math.round(cam.y);
  const ground = col('#10131A'), fb = makeFb(T.VIEW_W, 320);
  fb.px.fill(ground);
  drawAim(fb, st, cam);
  const p = aimPearls(st).pearls[0], cx = Math.floor(p.x), cy = Math.floor(p.y) - top;
  const core = [[0, 0], [-1, 0], [0, -1], [-1, -1], [1, 0], [0, 1]].some(([dx, dy]) => fb.px[(cy + dy) * fb.w + cx + dx] === col(MINT));
  assert.ok(core, 'the core of the first pearl in the light of the display');
  const mixed = fb.px.filter((c) => c !== ground && c !== col(MINT)).length;
  assert.ok(mixed > 4 * T.AIM_MARKS, `${mixed} pixels of soft rims`);
  // moved by a third of a pixel, the picture changes: the pearls are not rounded to whole pixels
  st.seeker.x = Math.floor(st.seeker.x) + 0.1;
  const a = makeFb(T.VIEW_W, 320), b = makeFb(T.VIEW_W, 320);
  a.px.fill(ground); b.px.fill(ground);
  drawAim(a, st, cam);
  st.seeker.x += 0.3;
  drawAim(b, st, cam);
  assert.notDeepEqual(a.px, b.px);
  // a soft pearl gives the same light wherever it lies between pixels; a hard one would give 4 to 9 whole pixels
  st.aim = 1;
  const x0 = Math.floor(st.seeker.x), y0 = Math.floor(st.seeker.y), light = [];
  for (const s of [0, 0.25, 0.5, 0.75]) {
    st.seeker.x = x0 + s; st.seeker.y = y0 + s;
    const f = makeFb(T.VIEW_W, 320);
    f.px.fill(ground);
    drawAim(f, st, { y: y0 - 192 });
    light.push(f.px.reduce((sum, c) => sum + ((c >> 8) & 255) - ((ground >> 8) & 255), 0));
  }
  const most = Math.max(...light), least = Math.min(...light);
  assert.ok((most - least) / most < 0.08, `the light of a pearl at four places between pixels: ${light.join(', ')}`);
});

test('drawn with the Visor, the ring where the flight ends is 5 × 5 pixels in the light of the visor', () => {
  const st = alone(), k = st.seeker, cam = { y: k.y - 192 }, top = Math.round(cam.y);
  const ground = col('#10131A'), fb = makeFb(T.VIEW_W, 320), bare = makeFb(T.VIEW_W, 320);
  const end = [k.x + 0.5, k.y - 154.5], path = { points: [[k.x, k.y - 100], end], ends: true };      // the last pearl 6 px before it
  fb.px.fill(ground); bare.px.fill(ground);
  drawAim(fb, st, cam, path);
  drawAim(bare, st, cam, { ...path, ends: false });
  const xs = [], ys = [];
  for (let y = 0; y < 320; y++) for (let x = 0; x < T.VIEW_W; x++) if (fb.px[y * T.VIEW_W + x] !== bare.px[y * T.VIEW_W + x]) { xs.push(x); ys.push(y); }
  assert.ok(xs.length > 0, 'a ring');
  const lit = [];
  for (let i = 0; i < xs.length; i++) {
    const c = fb.px[ys[i] * T.VIEW_W + xs[i]], g = (c >> 8) & 255;
    if (g > 60) lit.push([xs[i], ys[i]]);
  }
  const w = Math.max(...lit.map(([x]) => x)) - Math.min(...lit.map(([x]) => x)) + 1, h = Math.max(...lit.map(([, y]) => y)) - Math.min(...lit.map(([, y]) => y)) + 1;
  assert.deepEqual([w, h], [5, 5], 'its light is 5 × 5 pixels');
  const [ex, ey] = [Math.floor(end[0]), Math.floor(end[1]) - top], mid = ey * T.VIEW_W + ex;
  assert.equal(fb.px[mid], bare.px[mid], 'a ring: its middle stays open');
});
