import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, step } from '../src/sim.js';
import { makeFb, col } from '../src/render/fb.js';
import { TINTS, stateOf, makeField, hear, forget, ghostAt, others, pullOf, standings } from '../src/together.js';
import { drawGhosts } from '../src/render/ghosts.js';
import { loadArt } from '../tools/art.mjs';

const art = loadArt();
const say = (x, y, more = {}) => ({ t: 's', x, y, m: 10, h: 3, a: true, p: 'u', l: false, ...more });

test('what a player says of himself: where he is, how high he came, his hearts, and how he is drawn', () => {
  const st = createRun(5), s = stateOf(st);
  assert.equal(s.t, 's');
  assert.deepEqual([s.x, s.y], [Math.round(st.seeker.x * 10) / 10, Math.round(st.seeker.y * 10) / 10]);
  assert.deepEqual([s.m, s.h, s.a, s.p], [0, T.HEARTS, true, 'r']);
  assert.equal(s.c, st.seed, 'and which climb he is in: its shaft');
  assert.ok(Number.isFinite(s.n) && typeof s.d === 'boolean', 'riding: the angle of his body and whether he is mirrored');
  step(st, { press: true });
  for (let i = 0; i < 12; i++) step(st, null);
  const air = stateOf(st);
  assert.ok(air.p === 'u' || air.p === 'd');
  assert.equal(typeof air.l, 'boolean');
  assert.ok(JSON.stringify(air).length < 90, 'a short word');
});

test('the field keeps the last two words of everyone, and a ghost glides between them', () => {
  const f = makeField();
  hear(f, 'a', say(10, 100), 1000);
  assert.deepEqual([ghostAt(f.peers.get('a'), 1050).x, ghostAt(f.peers.get('a'), 1050).y], [10, 100], 'one word: he stands there');
  hear(f, 'a', say(20, 80), 1100);
  const half = ghostAt(f.peers.get('a'), 1050), on = ghostAt(f.peers.get('a'), 1150), far = ghostAt(f.peers.get('a'), 5000);
  assert.deepEqual([half.x, half.y], [15, 90]);
  assert.deepEqual([on.x, on.y], [25, 70], 'a little beyond the last word');
  assert.deepEqual([far.x, far.y], [25, 70], 'but never far beyond it');
  assert.equal(others(f), 1);
});

test('who began the climb is waited for before his first word, and given up after six seconds of silence', () => {
  const f = makeField(['a', 'b'], 1000);
  assert.equal(others(f), 2, 'nobody has spoken yet: both still climb');
  assert.equal(pullOf(f, -500), -500 + T.TOGETHER_LEAD, 'and who has not spoken leads nobody');
  hear(f, 'a', say(0, -100), 1500);
  forget(f, 6900);
  assert.equal(others(f), 2);
  forget(f, 7100);
  assert.equal(others(f), 1, 'b never said a word');
  assert.deepEqual(f.fell, ['b']);
});

test('nonsense is not taken in', () => {
  const f = makeField();
  for (const bad of [{ t: 's' }, say(NaN, 1), say(1, Infinity), say(1e9, 0), { t: 'x', x: 1, y: 1, m: 1, h: 1 }, say(1, 1, { m: 'high' })]) hear(f, 'a', bad, 1);
  assert.equal(f.peers.size, 0);
});

test('a field of one climb hears no word of another: who is still in the last climb, or already in the next, pulls no fog and does not climb again in it', () => {
  const f = makeField(['a', 'b'], 0, 5);
  hear(f, 'a', say(0, -300, { c: 5 }), 1);
  hear(f, 'b', say(0, -400, { c: 5, a: false }), 1);
  hear(f, 'a', say(0, -40000, { c: 4 }), 2);                                  // a word of the climb before
  hear(f, 'b', say(0, -50000, { c: 6 }), 2);                                  // and one of a climb after
  hear(f, 'a', say(0, -45000), 2);                                            // and one that does not say
  assert.equal(pullOf(f, -100), -300 + T.TOGETHER_LEAD, 'the fog follows only what was said in this climb');
  assert.equal(others(f), 1, 'who is out of this climb does not come back in it');
  assert.deepEqual(f.fell, ['b']);
  const any = makeField();                                                    // a field that knows no climb hears every word
  hear(any, 'a', say(0, -300, { c: 9 }), 1);
  assert.equal(pullOf(any, 0), -300 + T.TOGETHER_LEAD);
});

test('the fog is drawn up to so far below whoever leads, this player or another', () => {
  const f = makeField();
  assert.equal(pullOf(f, -500), -500 + T.TOGETHER_LEAD, 'alone he leads himself');
  hear(f, 'a', say(0, -900), 1);
  hear(f, 'b', say(0, -300), 1);
  assert.equal(pullOf(f, -500), -900 + T.TOGETHER_LEAD, 'the highest one leads (up is less)');
  hear(f, 'a', say(0, -950, { a: false }), 2);
  assert.equal(pullOf(f, -500), -500 + T.TOGETHER_LEAD, 'who is out leads nobody');
  assert.equal(others(f), 1);
});

test('who falls, leaves or goes silent is out, in that order; the order of the climb puts climbers first, then the last one out', () => {
  const f = makeField(), players = [{ id: 'me', name: 'ME' }, { id: 'a', name: 'ANNA' }, { id: 'b', name: 'BEN' }, { id: 'c', name: '' }];
  hear(f, 'a', say(0, -100, { m: 40 }), 1000);
  hear(f, 'b', say(0, -200, { m: 80 }), 1000);
  hear(f, 'c', say(0, -50, { m: 20 }), 1000);
  const order = (me) => standings(f, me, players).map((r) => `${r.name || '?'} ${r.m}${r.a ? '' : ' out'}${r.me ? ' me' : ''}`);
  assert.deepEqual(order({ id: 'me', m: 60, a: true }), ['BEN 80', 'ME 60 me', 'ANNA 40', '? 20']);
  hear(f, 'c', say(0, -50, { m: 20, a: false }), 1100);          // falls
  hear(f, 'b', { t: 'left' }, 1200);                             // leaves, the highest of all
  assert.deepEqual(f.fell, ['c', 'b']);
  assert.deepEqual(order({ id: 'me', m: 60, a: true }), ['ME 60 me', 'ANNA 40', 'BEN 80 out', '? 20 out']);
  hear(f, 'b', say(0, -900, { m: 300 }), 1300);
  assert.equal(f.peers.get('b').cur.m, 80, 'who has left stays gone');
  forget(f, 1000 + 5000);
  assert.equal(others(f), 1, 'five seconds of silence is no leaving yet');
  forget(f, 1000 + 6100);
  assert.equal(others(f), 0, 'six are');
  assert.deepEqual(f.fell, ['c', 'b', 'a']);
  f.fell.push('me');
  assert.deepEqual(order({ id: 'me', m: 60, a: false }), ['ME 60 out me', 'ANNA 40 out', 'BEN 80 out', '? 20 out'], 'the last one out is first');
});

test('a ghost is drawn pale in the light of its player with his name; outside the picture it is an arrow at the edge with name and height', () => {
  const tint = TINTS[1], ink = col(tint), top = 1000;
  const base = makeFb(180, 320), fb = makeFb(180, 320);
  base.px.fill(col('#101018')); fb.px.fill(col('#101018'));
  drawGhosts(fb, art, art.font, [{ x: 90, y: top + 160, m: 12, p: 'u', l: false, tint, name: 'ANNA' }], top, 0);
  const changed = [];
  for (let i = 0; i < fb.px.length; i++) if (fb.px[i] !== base.px[i]) changed.push([i % 180, Math.floor(i / 180)]);
  assert.ok(changed.length > 60, `a seeker and a name (${changed.length} px)`);
  assert.ok(changed.every(([x, y]) => Math.abs(x - 90) <= 20 && y > 130 && y < 180), 'around where he is');
  assert.ok(!changed.some(([x, y]) => fb.px[y * 180 + x] === ink), 'pale: nothing in the full light of the player');
  // above the picture
  const up = makeFb(180, 320);
  up.px.fill(col('#101018'));
  drawGhosts(up, art, art.font, [{ x: 400, y: top - 500, m: 77, p: 'r', n: 0, d: false, tint, name: '' }], top, 0);
  const rows = new Set(), cols = [];
  for (let i = 0; i < up.px.length; i++) if (up.px[i] !== base.px[i]) { rows.add(Math.floor(i / 180)); cols.push(i % 180); }
  assert.ok(Math.min(...rows) >= 20 && Math.max(...rows) < 40, 'at the upper edge, below the display');
  assert.ok(Math.max(...cols) < 180 && Math.min(...cols) > 100, 'held inside the picture, on his side');
  // below
  const down = makeFb(180, 320);
  down.px.fill(col('#101018'));
  drawGhosts(down, art, art.font, [{ x: 20, y: top + 900, m: 3, p: 'd', l: true, tint, name: 'BEN' }], top, 0);
  const low = [];
  for (let i = 0; i < down.px.length; i++) if (down.px[i] !== base.px[i]) low.push(Math.floor(i / 180));
  assert.ok(Math.min(...low) > 295, 'at the lower edge');
  assert.equal(new Set(TINTS).size, 4, 'four players, four lights');
});
