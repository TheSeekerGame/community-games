import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFb, col } from '../src/render/fb.js';
import { SCARAB, drawScarab, makeCompanion, drawPerched, leave, drawLeaving, settle, drawFlyBy } from '../src/render/companion.js';

// The companion: a scarab of gold with a shell of crystal. It is only ever seen.
const DARK = col('#0D0A07'), GOLD = col('#E3C675'), SHELL = col('#3F9C96');
const blank = (w = 180, h = 300) => { const fb = makeFb(w, h); fb.px.fill(DARK); return fb; };
function drawn(fb) {                                    // the box of everything that is not the ground
  let x0 = fb.w, x1 = -1, y0 = fb.h, y1 = -1, n = 0;
  for (let y = 0; y < fb.h; y++) for (let x = 0; x < fb.w; x++) if (fb.px[y * fb.w + x] !== DARK) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { n, x0, x1, y0, y1 };
}
const count = (fb, ink) => fb.px.reduce((n, c) => n + (c === ink ? 1 : 0), 0);

test('the scarab: gold body, crystal shell, a point of light; with wings it is wider, and it fades', () => {
  assert.deepEqual(SCARAB, { w: 15, h: 15 });
  const rest = blank(), fly = blank(), faint = blank();
  drawScarab(rest, 90, 150);
  assert.ok(count(rest, GOLD) > 30 && count(rest, SHELL) > 10, 'its gold and its shell');
  const symmetric = [...Array(15).keys()].every((j) => [...Array(7).keys()].every((i) => (rest.px[(143 + j) * 180 + 83 + i] === GOLD) === (rest.px[(143 + j) * 180 + 97 - i] === GOLD)));
  assert.ok(symmetric, 'its gold is the same on both sides');
  drawScarab(fly, 90, 150, { fly: true, frame: 2 });
  let wide = 0;
  for (let x = 0; x < 180; x++) for (let y = 140; y < 165; y++) if (fly.px[y * 180 + x] !== rest.px[y * 180 + x] && Math.abs(x - 90) > 7) wide++;
  assert.ok(wide > 20, `wings of light reach out to both sides (${wide} pixels)`);
  drawScarab(faint, 90, 150, { a: 0.2 });
  assert.equal(count(faint, GOLD), 0, 'half there, it is not in its full gold');
  const a = blank(), b = blank();
  drawScarab(a, 90, 150, { glint: 0.5, frame: 9 }); drawScarab(b, 90, 150, { glint: 0.5, frame: 9 });
  assert.deepEqual(a.px, b.px, 'the same frame draws the same picture');
  assert.notDeepEqual(a.px, rest.px, 'a glint shows on its shell');
});

test('it perches on the upper edge of a frame, clear of the arch in its middle; a new window is a new arrival, and after a while it moves along', () => {
  const c = makeCompanion(), box = { x: 8, y: 100, w: 164 }, seen = new Set();
  for (let visit = 0; visit < 24; visit++) {
    const fb = blank();
    const first = drawPerched(fb, c, `window ${visit}`, box, visit * 100);
    assert.ok(first && Math.abs(first.x - 90) >= 26 && first.x > box.x + 10 && first.x < box.x + box.w - 10, `visit ${visit}: on the frame, beside its middle`);
    assert.equal(first.y, box.y - 8, 'its feet on the upper edge');
    const settled = blank();
    drawPerched(settled, c, `window ${visit}`, box, visit * 100 + 20);
    const d = drawn(settled);
    assert.ok(d.n > 0 && d.x0 > 0 && d.x1 < 179 && d.y1 === box.y - 1, 'settled, it sits there whole, and nothing of it reaches into the frame');
    assert.notDeepEqual(fb.px, settled.px, 'at first it is still on its way');
    seen.add(first.x);
  }
  assert.ok(seen.size >= 3, `now here, now there (${seen.size} places)`);
  const was = c.visits;
  drawPerched(blank(), c, 'window 23', box, 2300 + 399);
  assert.equal(c.visits, was, 'it stays a while');
  drawPerched(blank(), c, 'window 23', box, 2300 + 400);
  assert.equal(c.visits, was + 1, 'then it moves');
  leave(c, 2700);
  assert.equal(c.key, '');
  assert.equal(drawPerched(blank(), c, 'narrow', { x: 70, y: 100, w: 40 }, 5000), null, 'a frame too narrow has no place for it');
});

test('now and then it flies through the shaft, from side to side, clear of the display and of the fog, and is gone again', () => {
  const c = makeCompanion();
  let flights = 0, inAir = false, frames = 0, first = -1;
  const xs = [];
  for (let f = 0; f < 12 * 60 * 5; f++) {                // five minutes of a run
    const fb = blank(180, 300), is = drawFlyBy(fb, c, f, f);
    if (is) {
      frames++;
      if (!inAir) { flights++; xs.length = 0; if (first < 0) first = f; }
      const d = drawn(fb);
      if (d.n) { assert.ok(d.y0 >= 34 - 12 && d.y1 <= 300 - 60 + 12, `frame ${f}: between the display and the fog`); xs.push((d.x0 + d.x1) / 2); }
    } else {
      assert.equal(drawn(fb).n, 0, 'when it is away nothing is drawn');
      if (inAir) assert.ok(Math.abs(xs.at(-1) - xs[0]) > 120, 'it crossed the shaft');
    }
    inAir = is;
  }
  assert.ok(first >= 180 && first < 420, `the first visit comes after 15 to 35 s (${first})`);
  assert.ok(flights >= 4 && flights <= 7, `${flights} visits in five minutes`);
  assert.equal(frames, flights * 96, 'each lasts eight seconds');
  const again = makeCompanion();
  for (let f = 0; f < 500; f++) drawFlyBy(blank(), again, f, f);
  const was = again.flights;
  drawFlyBy(blank(), again, 0, 500);                    // a new run begins
  assert.ok(again.flights === 0 && was >= 1, 'a new run: it starts over');
});

test('there is one companion: flying, it is not sitting; called to a panel it flies there from where it was; when the panel closes it flies off, and the shaft stays empty for a while', () => {
  const one = blank();
  drawScarab(one, 90, 150, { halo: false });
  const whole = count(one, SHELL);                      // the pixels of one shell in full
  const c = makeCompanion(), card = { x: 60, y: 32, w: 60 }, opts = { inset: 9, clear: 9, drop: 0, anywhere: true };
  // a run as the game draws it: a panel is open from frame `open` to frame `shut`
  let open = -1, shut = -1, flightAt = null, firstOnWay = null, after = 0, most = 0, leaving = 0;
  for (let f = 0; f < 12 * 120; f++) {
    const fb = blank(), carded = open >= 0 && f >= open && f < shut;
    if (carded) settle(c, f, f);
    else { leave(c, f); if (!drawLeaving(fb, c, f)) { if (drawFlyBy(fb, c, f, f)) { if (open < 0 && f - c.flight === 40) { open = f + 1; shut = open + 60; flightAt = { ...c.last }; } if (shut > 0 && f >= shut) after++; } } else leaving++; }
    if (carded) { drawPerched(fb, c, 'card NEW BEST', card, f, opts); if (f === open) firstOnWay = { ...c.last }; }
    most = Math.max(most, count(fb, SHELL));
    if (shut > 0 && f >= shut + 12 && f < shut + 170) assert.equal(drawn(fb).n, 0, `frame ${f}: it has just left, the shaft is empty`);
  }
  assert.ok(open > 0, 'a panel opened in the middle of a flight');
  assert.ok(most <= whole, `never more than one of it in the picture (${most} of ${whole} shell pixels)`);
  assert.ok(Math.hypot(firstOnWay.x - flightAt.x, firstOnWay.y - flightAt.y) < 12, 'it flies to the panel from where it was in the shaft');
  assert.equal(leaving, 12, 'when the panel closes it flies off from there');
  assert.ok(after > 0, 'and later it comes through the shaft again');
  // from one window to the next it flies along; to a window that covers where it sat it comes from outside
  const w = makeCompanion(), high = { x: 8, y: 60, w: 164 }, low = { x: 8, y: 120, w: 164 };
  for (let f = 0; f < 30; f++) drawPerched(blank(), w, 'high', high, f);
  const sat = { ...w.last };
  drawPerched(blank(), w, 'low', low, 30);
  assert.ok(w.from && Math.hypot(w.last.x - sat.x, w.last.y - sat.y) < 12, 'a window further down: it flies there from its old place');
  for (let f = 31; f < 70; f++) drawPerched(blank(), w, 'low', low, f);
  drawPerched(blank(), w, 'high again', high, 70);
  assert.equal(w.from, null, 'a window that reaches higher than where it sat would cover it: it comes from outside');
});
