import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { makeFb, col, mix, fitView, fitWindow } from '../src/render/fb.js';
import { makeSpace, drawSpace, inDisc, DEPTH, FLANK } from '../src/render/space.js';

const RIM = col('#2D2E33'), ROCK = col('#1C1D22');
// the tones of worlds and moons that nothing else in the backdrop uses
const BODY = ['#181C20', '#262B32', '#21252C', '#3E545B', '#8CA893', '#353B44', '#465B7D', '#7B92A9', '#C4CED4'].map(col);
function picture(w, h, left, sunk = 0, camTop = 0, frame = 0, sp = makeSpace()) {
  const fb = makeFb(w, h);
  drawSpace(fb, sp, left, sunk, camTop, frame);
  return fb;
}
const spots = (fb, c) => { const at = []; fb.px.forEach((v, p) => { if (v === c) at.push(p); }); return at; };
const light = (v) => ((v & 255) * 299 + ((v >>> 8) & 255) * 587 + ((v >>> 16) & 255) * 114) / 1000;      // 0 to 255

test('the backdrop is the same picture for the same moment, and it moves on', () => {
  const sp = makeSpace(), a = picture(640, 310, 230, 300, 0, 7, sp), b = picture(640, 310, 230, 300, 0, 7, sp);
  assert.deepEqual(a.px, b.px, 'the kept ground changes nothing');
  assert.deepEqual(picture(640, 310, 230, 300, 0, 7).px, a.px, 'nor does a fresh one');
  assert.notDeepEqual(picture(640, 310, 230, 340, 0, 7).px, a.px, 'later it has sunk');
  assert.deepEqual([DEPTH.dust, DEPTH.worlds, DEPTH.far, DEPTH.moons, DEPTH.near], [0.1, 0.15, 0.25, 0.35, 0.5], 'what is far moves least');
});

test('the backdrop keeps to its quiet tones and stays darker than the game', () => {
  const allowed = new Set([
    '#010202', '#0B0D13', '#0F0E16', '#1C1D22', '#2D2E33',                    // the dark, the haze and the rock
    '#353E50', '#667389', '#C2C9C9', '#4F5D73', '#94A6B1', '#D6EDF5',          // stars
    '#181C20', '#262B32', '#21252C', '#3E545B', '#8CA893', '#353B44', '#465B7D', '#7B92A9', '#C4CED4',      // worlds and moons
  ].map(col));
  allowed.add(mix(col('#0F0E16'), col('#654170'), 0.25));                      // the violet of the dust
  for (let sunk = 0; sunk <= 24000; sunk += 800) {
    const fb = picture(640, 310, 230, sunk, sunk / 3, sunk / 100);
    let bright = 0, sum = 0;
    for (const v of fb.px) {
      assert.ok(allowed.has(v), `a tone outside the palette at sunk ${sunk}: #${(v & 0xFFFFFF).toString(16)}`);
      const l = light(v);
      sum += l;
      if (l > 110) bright++;
    }
    assert.ok(bright < fb.px.length * 0.012, `sunk ${sunk}: ${bright} bright pixels`);
    assert.ok(sum / fb.px.length < 34, `sunk ${sunk}: mean light ${(sum / fb.px.length).toFixed(1)}`);
  }
});

test('the spire: rock behind the game from edge to edge, flanks in steps of the module on both sides', () => {
  assert.equal(FLANK, 5 * T.MODULE);
  const left = 230, fb = picture(640, 310, left, 500, 0, 3), widths = new Set();
  for (let y = 0; y < fb.h; y++) {
    const rims = [];
    for (let x = 0; x < fb.w; x++) if (fb.px[y * fb.w + x] === RIM) rims.push(x);
    assert.equal(rims.length, 2, `row ${y}: one rim on each side`);
    const l = left - rims[0], r = rims[1] + 1 - (left + T.VIEW_W);
    for (const wide of [l, r]) assert.ok(wide >= T.MODULE && wide <= FLANK && wide % T.MODULE === 0, `row ${y}: a flank of ${wide} px`);
    widths.add(l); widths.add(r);
    for (let x = rims[0] + 1; x < rims[1]; x++) assert.equal(fb.px[y * fb.w + x], ROCK, `row ${y}: rock from flank to flank`);
  }
  assert.ok(widths.size >= 4, 'the flanks step in and out');
  // it moves with the far layer of the cave: a quarter of the camera's way
  const moved = picture(640, 310, left, 500, -4 * 3 * T.MODULE, 3), rimsOf = (f, y) => spots(f, RIM).filter((p) => Math.floor(p / f.w) === y).map((p) => p % f.w);
  for (let y = 0; y + 3 * T.MODULE < fb.h; y++) assert.deepEqual(rimsOf(moved, y + 3 * T.MODULE), rimsOf(fb, y), `row ${y} of the flanks has sunk by three modules`);
});

test('the stars sink in two depths, the far ones half as fast as the near ones', () => {
  const far = col('#C2C9C9'), near = col('#D6EDF5'), w = 400, h = 2000, left = 20;      // no room for worlds: only dark, stars and rock
  const a = picture(w, h, left, 0, 0, 1), b = picture(w, h, left, 40, 0, 1);
  for (const [tone, depth, name] of [[far, DEPTH.far, 'far'], [near, DEPTH.near, 'near']]) {
    const by = Math.floor(40 * depth), was = spots(a, tone), now = new Set(spots(b, tone));
    assert.ok(was.length >= 4, `${name}: ${was.length} bright stars to follow`);
    for (const p of was) if (Math.floor(p / w) + by < h) assert.ok(now.has(p + by * w), `${name}: a star did not sink by ${by} px`);
  }
  for (const tone of BODY) assert.equal(spots(a, tone).length + spots(b, tone).length, 0, 'no world where there is no room beside the spire');
});

test('worlds and moons pass by on both sides of the spire, now and then', () => {
  const left = 230, w = 640, sides = [0, 0];
  let withOne = 0, pictures = 0;
  for (let sunk = 0; sunk <= 40000; sunk += 500) {
    const fb = picture(w, 310, left, sunk);
    let n = 0;
    for (let p = 0; p < fb.px.length; p++) if (BODY.includes(fb.px[p])) { n++; sides[p % w < left ? 0 : 1]++; }
    pictures++;
    if (n > 20) withOne++;
    for (let y = 0; y < fb.h; y++) for (let x = left; x < left + T.VIEW_W; x++) assert.equal(fb.px[y * w + x], ROCK, 'never in front of the spire');
  }
  assert.ok(withOne > pictures * 0.3 && withOne < pictures, `${withOne} of ${pictures} pictures show a world or a moon`);
  assert.ok(sides[0] > 2000 && sides[1] > 2000, `on both sides: ${sides}`);
});

test('fitWindow puts the picture in the middle and the backdrop over the whole window, on one pixel grid', () => {
  for (const [devW, devH] of [[1920, 930], [1600, 900], [430, 932], [1280, 1100], [360, 640], [3440, 1440], [1170, 2532], [181, 301], [100, 100], [1921, 931]]) {
    const view = fitView(devW, devH), s = view.scale, win = fitWindow(devW, devH, view), at = `${devW} x ${devH}`;
    assert.ok(win.x <= 0 && win.x > -s && win.y <= 0 && win.y > -s, `${at}: the backdrop begins at the window's edge or just outside`);
    assert.ok(win.x + win.w * s >= devW && win.y + win.h * s >= devH, `${at}: it covers the window`);
    assert.ok(win.x + win.w * s < Math.max(devW, view.w * s) + s && win.y + win.h * s < Math.max(devH, view.h * s) + s, `${at}: and no more`);
    assert.deepEqual([win.gx - win.x, win.gy - win.y], [win.left * s, win.top * s], `${at}: the picture lies on the backdrop's grid`);
    if (devW >= view.w * s) assert.ok(Math.abs(2 * win.gx + view.w * s - devW) <= 1, `${at}: in the middle, left to right`);
    if (devH >= view.h * s) assert.ok(Math.abs(2 * win.gy + view.h * s - devH) <= 1, `${at}: in the middle, top to bottom`);
    assert.ok(win.gx >= 0 && win.gy >= 0);
  }
  assert.deepEqual(fitWindow(1920, 930, fitView(1920, 930)), { gx: 690, gy: 0, left: 230, top: 0, w: 640, h: 310, x: 0, y: 0 });
});

test('a disc is round at every size: no single pixel sticks out at its four ends', () => {
  for (let r = 3; r <= 110; r++) {
    for (const [x, y] of [[0, -r], [0, r], [-r, 0], [r, 0]]) {
      assert.ok(inDisc(x, y, r), `radius ${r}: the end (${x}, ${y}) belongs to the disc`);
      const beside = x === 0 ? [[-1, y], [1, y]] : [[x, -1], [x, 1]];
      for (const [bx, by] of beside) assert.ok(inDisc(bx, by, r), `radius ${r}: the end (${x}, ${y}) has a neighbour`);
    }
    assert.ok(!inDisc(0, r + 1, r) && !inDisc(r + 1, 0, r), `radius ${r}: nothing beyond the ends`);
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) assert.equal(inDisc(x, y, r), inDisc(-x, y, r) && inDisc(x, -y, r) && inDisc(y, x, r), 'the same in every direction');
  }
});

test('only a few near stars rest for a moment; nothing else changes from one frame of the clock to the next', () => {
  const near = ['#4F5D73', '#94A6B1', '#D6EDF5'].map(col);
  let changes = 0;
  for (let frame = 0; frame < 30; frame++) {
    const a = picture(640, 310, 230, 900, 0, frame), b = picture(640, 310, 230, 900, 0, frame + 1);
    for (let p = 0; p < a.px.length; p++) {
      if (a.px[p] === b.px[p]) continue;
      changes++;
      assert.ok(near.includes(a.px[p]) || near.includes(b.px[p]), `frame ${frame}: something that is no near star has changed`);
    }
  }
  assert.ok(changes > 0 && changes < 30 * 40, `${changes} pixels changed in 30 frames`);
});

test('the dust sinks as one piece, and worlds need 30 px of room beside the spire', () => {
  const violet = mix(col('#0F0E16'), col('#654170'), 0.25), w = 400, h = 900, left = 20, by = 10;
  const a = picture(w, h, left, 300, 0, 1), b = picture(w, h, left, 300 + by / DEPTH.dust, 0, 1);
  const was = spots(a, violet).filter((p) => Math.floor(p / w) + by < h), now = new Set(spots(b, violet));
  assert.ok(was.length > 300, `${was.length} pixels of the dust to follow`);
  const lost = was.filter((p) => !now.has(p + by * w)).length;
  assert.ok(lost < was.length * 0.02, `${lost} of ${was.length} did not sink by ${by} px (a star may pass in front of a few)`);
  const bodies = (side) => {
    const l = FLANK + 6 + side, wide = 2 * l + T.VIEW_W;
    let n = 0;
    for (let sunk = 0; sunk <= 40000; sunk += 1000) { const fb = picture(wide, 310, l, sunk); for (const v of fb.px) if (BODY.includes(v)) n++; }
    return n;
  };
  assert.equal(bodies(29), 0, 'with 29 px of room: none');
  assert.ok(bodies(30) > 0, 'with 30 px: there are some');
});
