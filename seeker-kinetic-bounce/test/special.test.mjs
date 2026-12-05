import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, step, predictPath } from '../src/sim.js';
import { creatureAt, touching, tend } from '../src/creatures.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
const C = T.CREATURES, LEFT = T.WALL, RIGHT = T.VIEW_W - T.WALL;
// A run with nothing in it but the start block, which does not turn; nothing more is generated.
function bare() {
  const st = createRun(1, { mercy: false, flood: false });
  st.blocks.length = 1; st.motes = []; st.gates = []; st.powerups = []; st.enemies = []; st.hazards = [];
  st.nextId = 2; st.gen.y = -Infinity; st.blocks[0].beats = 0;
  return st;
}
const run = (st, n, press = -1) => { const all = []; for (let i = 0; i < n; i++) all.push(...step(st, i === press ? { press: true } : null)); return all; };
function aloft(st, x, y, vx = 0, vy = 0) { st.mode = 'fly'; Object.assign(st.seeker, { x, y, vx, vy, straight: 0, block: 0, from: 0, clear: true, stung: false, drawn: 0 }); return st; }
const put = (st, e) => { st.enemies.push({ id: 800, ...e }); return st.enemies.at(-1); };
const hurtIn = (st, n) => { for (let i = 0; i < n; i++) { const h = step(st, null).find((e) => e.type === 'hurt'); if (h) return h; } return null; };

test('wyrm, observer and opi: their biomes and first stages; the opi costs no heart', () => {
  assert.deepEqual(['wyrm', 'observer', 'opi'].map((k) => [C[k].biome, C[k].from, C[k].hurts]), [[2, 7, true], [3, 8, true], [1, 6, false]]);
});

test('a frost wyrm comes out of one wall, winds through the shaft into the other and comes back; every link of it hits, where it is in the shaft', () => {
  const s = C.wyrm, e = { id: 1, kind: 'wyrm', y: -300, phase: 0 }, span = T.VIEW_W + 2 * s.reach, oneWay = span / s.speed;
  const start = creatureAt(e, 0), mid = creatureAt(e, oneWay / 2), end = creatureAt(e, oneWay - 1), back = creatureAt(e, 1.5 * oneWay);
  near(start.x, -s.reach); assert.equal(start.right, true);
  near(mid.x, T.VIEW_W / 2, 1e-6); near(end.x, T.VIEW_W + s.reach, 0.5);
  assert.equal(back.right, false); near(back.x, T.VIEW_W / 2, 1e-6);
  near((creatureAt(e, T.TPS).x - start.x), 34, 0.05);                 // 34 px/s
  assert.equal(mid.parts.length, 1 + s.links);
  for (let i = 2; i < mid.parts.length; i++) {            // its links trail behind its head, each smaller than the one before
    assert.ok(mid.parts[i][0] < mid.parts[i - 1][0] && back.parts[i][0] > back.parts[i - 1][0], `link ${i} trails`);
    assert.ok(mid.parts[i][2] < mid.parts[i - 1][2]);
    assert.ok(Math.abs(mid.parts[i][1] + 300) <= s.wave + 1e-9);
  }
  const tail = mid.parts.at(-1);
  assert.equal(touching(e, mid, tail[0], tail[1]), 'body', 'its tail hits');
  assert.equal(touching(e, mid, mid.parts[0][0], mid.parts[0][1]), 'body', 'its head hits');
  assert.equal(touching(e, mid, mid.parts[0][0] + 20, mid.parts[0][1]), null, 'ahead of it nothing');
  assert.equal(touching(e, start, LEFT + 2, -300), null, 'what is still in the wall hits nothing');
  const st = aloft(bare(), T.VIEW_W / 2 - 20, -300, 0, 0); st.clock = oneWay / 2; put(st, e);
  const h = hurtIn(st, 1);
  assert.deepEqual([h?.cause, h?.by], ['enemy', 'wyrm']);
});

test('a link of a wyrm that is inside a wall hits nobody, not even a seeker at that wall', () => {
  const e = { kind: 'wyrm' }, r = C.wyrm.r;
  assert.equal(touching(e, { parts: [[LEFT - 2, 50, r]] }, LEFT + T.R, 50), null);
  assert.equal(touching(e, { parts: [[RIGHT + 2, 50, r]] }, RIGHT - T.R, 50), null);
  assert.equal(touching(e, { parts: [[LEFT + 1, 50, r]] }, LEFT + T.R + 3, 50), 'body');
});

test('its breath ices the rock before its head for four beats; on an iced rock he holds a beat, then slips off, unhurt, and the rock stays', () => {
  const s = C.wyrm, st = bare(), b = st.blocks[0], k = st.seeker, period = s.puff * T.BEAT;
  // it passes the start rock at its height while its breath is due: phase chosen so that the turn of its breath falls on the middle of its way
  const e = put(st, { kind: 'wyrm', y: b.y, phase: 0 });
  const oneWay = (T.VIEW_W + 2 * s.reach) / s.speed;
  k.invuln = 1e9;                                         // he is not what this is about
  let frost = null;
  for (let i = 0; i < 3 * oneWay && !frost; i++) frost = step(st, null).find((x) => x.type === 'frost') || null;
  assert.ok(frost, 'it has breathed on the rock');
  assert.equal(frost.block, b.id);
  near(b.iced, st.clock + s.frost * T.BEAT, 1e-6);
  assert.equal(Math.floor(st.clock / period), Math.floor((st.clock - 1) / period) + 1, 'on the turn of its breath');
  const head = creatureAt(e, st.clock);
  assert.ok(Math.hypot(b.x - (head.x + (head.right ? s.ahead : -s.ahead)), b.y - head.y) < s.breath);
  // he stands on it: a beat, then he slips
  st.enemies = [];
  assert.equal(st.mode, 'ride');
  const ev = run(st, T.SLIP_TICKS - 1);
  assert.deepEqual([ev.length, st.mode], [0, 'ride'], 'for a beat he holds');
  const slip = step(st, null);
  assert.deepEqual(slip.map((x) => x.type), ['slip']);
  assert.deepEqual([st.mode, st.hearts, st.blocks.length, k.block], ['fly', 3, 1, 0]);
  near(k.vy, -T.SLIP_PUSH * T.SPEED);                    // off the top of the rock, gently
  // who launches within the beat is not thrown
  const quick = bare(); quick.blocks[0].iced = 1e9;
  const out = run(quick, 30, 20);
  assert.ok(out.some((x) => x.type === 'launch') && !out.some((x) => x.type === 'slip'));
  assert.equal(quick.seeker.slip, 0);
  // when the rime is gone he holds again; the count begins anew with every landing
  const melt = bare(); melt.blocks[0].iced = melt.clock + 30;
  assert.deepEqual(run(melt, 200).filter((x) => x.type === 'slip'), []);
  assert.equal(melt.seeker.slip, 0);
  // its head still in a wall, it breathes on nothing; a step out of it, the same breath lands; a rock beyond its reach stays as it is
  const wall = bare(), wb = wall.blocks[0], w = put(wall, { kind: 'wyrm', y: wb.y, phase: 0 });
  wall.mode = 'cata'; wall.cata = 1e9;
  const due = (clock) => { wall.clock = clock; w.puff = -1; tend(wall, w, []); };      // as if the turn of its breath fell on this tick
  let inside = 0; while (!(creatureAt(w, inside).x > LEFT && creatureAt(w, inside).x < LEFT + 9)) inside++;
  wb.x = creatureAt(w, inside).x + s.ahead; due(inside);
  assert.equal(wb.iced, undefined, 'its head is still in the wall');
  let out0 = inside; while (creatureAt(w, out0).x < LEFT + 12) out0++;
  wb.x = creatureAt(w, out0).x + s.ahead; wb.y += s.breath + s.wave + 6; due(out0);
  assert.equal(wb.iced, undefined, 'the rock is beyond its breath');
  wb.y -= s.breath + s.wave + 6; due(out0);
  near(wb.iced, out0 + s.frost * T.BEAT);
  // it ices rocks and plates, nothing else
  const cap = bare(); cap.blocks[0].kind = 'cap'; put(cap, { kind: 'wyrm', y: cap.blocks[0].y, phase: 0 }); cap.seeker.invuln = 1e9;
  cap.mode = 'cata'; cap.cata = 1e9;
  for (let t = 0; t < 3 * oneWay; t++) { cap.clock = t; tend(cap, cap.enemies[0], []); }
  assert.equal(cap.blocks[0].iced, undefined);
});

test('an observer: its beam goes with the beat, dark, a warning, then on; beam and body cost a heart, the beam from its eye to the other wall', () => {
  const s = C.observer, e = { id: 1, kind: 'observer', side: 1, x: RIGHT - s.off, y: -300, phase: 0 }, B = T.BEAT;
  assert.deepEqual([0, s.dark * B - 1, s.dark * B + 1, (s.dark + s.warn) * B - 1, (s.dark + s.warn) * B + 1, s.beats * B - 1, s.beats * B + 1].map((c) => creatureAt(e, c).beam), ['off', 'off', 'warn', 'warn', 'on', 'on', 'off']);
  const on = creatureAt(e, s.beats * B - 1), warn = creatureAt(e, s.dark * B + 1);
  assert.equal(touching(e, on, 40, -300), 'beam'); assert.equal(touching(e, on, 40, -300 + T.R), 'beam');
  assert.equal(touching(e, on, 40, -300 + T.R + 2), null, 'beside the beam');
  assert.equal(touching(e, on, e.x + s.r + T.R + 2, -300), null, 'behind it, towards its own wall');
  assert.equal(touching(e, warn, 40, -300), null, 'the warning does not hurt');
  assert.equal(touching(e, warn, e.x - 4, -300 + 5), 'body');
  const left = { ...e, side: 0, x: LEFT + s.off };
  assert.equal(touching(left, creatureAt(left, s.beats * B - 1), 150, -300), 'beam'); assert.equal(touching(left, creatureAt(left, s.beats * B - 1), LEFT + 2, -300 + 6 + s.r), null);
  // a seeker who stands in its beam: a heart, he stays where he is, and one beam takes one heart
  const st = bare(), k = st.seeker; put(st, { ...e, y: k.y });
  const ev = []; for (let i = 0; i < s.beats * B; i++) ev.push(...step(st, null));
  assert.deepEqual(ev.filter((x) => x.type === 'beam').map((x) => x.state), ['warn', 'on'], 'it says when its beam comes');
  const hurts = ev.filter((x) => x.type === 'hurt');
  assert.deepEqual(hurts.map((x) => [x.cause, x.by]), [['enemy', 'observer']]);
  assert.deepEqual([st.mode, st.hearts, ev.some((x) => x.type === 'kick')], ['ride', 2, false]);
  // far away it says nothing
  const far = bare(); put(far, { ...e, y: far.seeker.y - T.NEAR_SOUND - 10 });
  assert.deepEqual(run(far, s.beats * B).filter((x) => x.type === 'beam'), []);
});

test('an opi breathes in half of the time and draws a seeker in flight to its wall, a quarter of the flight speed at most; it cannot be touched', () => {
  const s = C.opi, e = { id: 1, kind: 'opi', side: 0, x: LEFT, y: -300, phase: 0 }, turn = s.beats * T.BEAT;
  assert.deepEqual([0, turn / 2 - 1, turn / 2 + 1, turn - 1, turn + 1].map((c) => creatureAt(e, c).inhale), [false, false, true, true, false]);
  assert.equal(touching(e, creatureAt(e, turn / 2 + 1), LEFT + 4, -300 + 10), null);
  const st = aloft(bare(), 60, -300 + s.mouth[1], 0, -1); st.clock = turn / 2 + 1; put(st, e); st.seeker.straight = 1e6;      // straight up past it
  const ev = step(st, null);
  assert.deepEqual(ev.map((x) => x.type), ['inhale']);
  near(st.seeker.vx, -s.pull);
  run(st, 5); near(st.seeker.vx, -6 * s.pull);
  run(st, 60);
  near(st.seeker.vx, -s.most * T.SPEED, 1e-9); near(st.seeker.drawn, s.most * T.SPEED, 1e-9);      // and no more
  assert.equal(st.hearts, 3);
  const right = aloft(bare(), 120, -300 + s.mouth[1], 0, -1); right.clock = turn / 2 + 1; put(right, { ...e, side: 1, x: RIGHT }); right.seeker.straight = 1e6;
  step(right, null); near(right.seeker.vx, s.pull);
  // not while it rests, not out of its reach, not a seeker who stands
  const rest = aloft(bare(), 60, -300 + s.mouth[1], 0, -1); rest.clock = 1; put(rest, e); rest.seeker.straight = 1e6;
  step(rest, null); assert.equal(rest.seeker.vx, 0);
  const far = aloft(bare(), LEFT + s.mouth[0] + s.reach + 6, -300 + s.mouth[1], 0, -1); far.clock = turn / 2 + 1; put(far, e); far.seeker.straight = 1e6;
  step(far, null); assert.equal(far.seeker.vx, 0);
  const stands = bare(); stands.clock = turn / 2 + 1; put(stands, { ...e, y: stands.seeker.y - 10 });
  run(stands, 10); assert.deepEqual([stands.mode, stands.seeker.vx], ['ride', 0]);
  // a new flight may be drawn anew
  const again = bare(); put(again, { ...e, y: again.seeker.y - 60 }); again.seeker.drawn = 0.4;
  run(again, 3, 0); assert.ok(again.seeker.drawn < 0.4, 'the launch forgets what the last flight was drawn');
});

test('the path of the visor knows the pull of an opi: it bends as the flight will', () => {
  const s = C.opi, plain = bare(), drawn = bare();
  put(drawn, { kind: 'opi', side: 0, x: LEFT, y: drawn.seeker.y - 60, phase: 0.5 });      // it breathes in from the first tick
  const a = predictPath(plain).points, b = predictPath(drawn).points;
  assert.ok(a.length > 5 && b.length > 5);
  const last = Math.min(a.length, b.length) - 1;
  assert.ok(b[last][0] < a[last][0] - 3, `the path ends ${a[last][0] - b[last][0]} px nearer to its wall`);
  assert.ok(s.pull > 0);
});
