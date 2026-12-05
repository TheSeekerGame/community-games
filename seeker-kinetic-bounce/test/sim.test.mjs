import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, step, multFor, poseAt, cloneRun, warpToStage, predictPath, medalFor, nextMedal, enemyAt, stageProgress, stageRoute, stageBonus, floodStep, sprintTime, clock, sprintMedal, nextSprintMedal } from '../src/sim.js';
import { plan } from '../tools/bot.mjs';
import { addBlock, extend } from '../src/gen.js';
import { stageLen, stageBase, lightTop } from '../src/stages.js';
import { sideNormal } from '../src/geom.js';

const PRESS = { press: true }, NONE = { press: false };
T.CREATURES.slow = { biome: -1, from: 99, hurts: true, cross: true, speed: 0.3125, wave: 2, beats: 2, r: 7 };      // a slow, large creature for these tests: 30 px/s (what the buzzer was)
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

// A run with nothing but the start block (30 px, centre 90/0, id 1). It stands still unless spin is true.
function bare(opts, spin = false) {
  const st = createRun(1, { mercy: false, ...opts });      // without the free first fall, unless a test asks for it
  st.blocks.length = 1;
  st.motes = [];
  st.gates = [];
  st.powerups = [];
  st.enemies = [];
  st.hazards = [];
  st.nextId = 2;
  st.gen.y = -Infinity;                       // nothing more is generated
  if (!spin) st.blocks[0].beats = 0;
  return st;
}

// n ticks; pressAt lists the ticks (state.tick after the step) on which the button goes down.
function run(st, n, pressAt = []) {
  const all = [];
  for (let i = 0; i < n; i++) all.push(...step(st, pressAt.includes(st.tick + 1) ? PRESS : NONE));
  return all;
}

test('the seeker starts on top of the start block', () => {
  const st = bare();
  assert.equal(st.mode, 'ride');
  near(st.seeker.x, 90);
  near(st.seeker.y, -(T.START_SIZE / 2 + T.R));
});

test('riding: the seeker turns rigidly with the block', () => {
  const st = bare({}, true);                  // 8 beats per turn, clockwise on screen
  run(st, 2 * T.BEAT);                        // a quarter turn
  near(st.seeker.x, 90 + T.START_SIZE / 2 + T.R);
  near(st.seeker.y, 0);
});

test('a press launches along the surface normal at 240 px/s', () => {
  const st = bare();
  const ev = run(st, 1, [1]);
  assert.equal(st.mode, 'fly');
  assert.equal(ev[0].type, 'launch');
  near(st.seeker.vx, 0);
  near(st.seeker.vy, -T.SPEED);
});

test('flight: 48 straight ticks, then gravity, about 200 px straight up', () => {
  const st = bare();
  const y0 = st.seeker.y;
  run(st, 1, [1]);
  run(st, T.STRAIGHT);
  near(st.seeker.y, y0 - 120);
  near(st.seeker.vy, -T.SPEED);
  while (st.seeker.vy < 0) run(st, 1);
  const rise = y0 - st.seeker.y;
  assert.ok(rise > 197 && rise < 201, `rise ${rise}`);
});

test('without ground the seeker falls, at most at 300 px/s', () => {
  const st = bare();
  st.blocks.length = 0;
  run(st, 100);
  assert.equal(st.mode, 'fly');
  assert.equal(st.seeker.vx, 0);
  assert.equal(st.seeker.vy, T.VFALL);
});

test('the cave walls turn the horizontal speed around', () => {
  const st = bare();
  st.blocks.length = 0;
  st.mode = 'fly';
  Object.assign(st.seeker, { x: 160, y: -100, vx: T.SPEED, vy: 0, straight: T.STRAIGHT });
  run(st, 3);
  assert.equal(st.seeker.vx, -T.SPEED);
  assert.ok(st.seeker.x <= T.VIEW_W - T.WALL - T.R);
});

test('hitting a block side: the seeker sticks where it hits', () => {
  const st = bare();
  addBlock(st, { x: 90, y: -101, w: 30, beats: 0, dir: 1 });
  const ev = run(st, 40, [1]);
  assert.equal(st.mode, 'ride');
  assert.equal(st.seeker.block, 2);
  assert.equal(st.seeker.side, 1);            // the underside
  near(st.seeker.y, -101 + 15 + T.R);
  assert.ok(ev.some((e) => e.type === 'land' && e.block === 2));
});

test('the launch block can be landed on again once the seeker has left it', () => {
  const st = bare();
  run(st, 1, [1]);
  run(st, 1);
  assert.equal(st.mode, 'fly');
  while (st.mode === 'fly') run(st, 1);       // up, and back down onto the same block
  assert.equal(st.seeker.block, 1);
  assert.equal(st.seeker.side, 3);
});

test('a press up to 4 ticks before a landing fires right after it', () => {
  const setup = () => { const st = bare(); addBlock(st, { x: 90, y: -101, w: 30, beats: 0, dir: 1 }); return st; };
  let st = setup();
  run(st, 1, [1]);
  while (st.mode === 'fly') run(st, 1);
  const L = st.tick;                          // the tick of the landing
  st = setup();
  run(st, L + 1, [1, L - T.BUFFER]);
  assert.equal(st.mode, 'fly', 'the remembered press launches on the first tick after landing');
  st = setup();
  run(st, L + 1, [1, L - T.BUFFER - 1]);
  assert.equal(st.mode, 'ride', 'an earlier press is forgotten');
});

test('the flood waits for the first launch, then rises at 20 px/s in stage 1 (15 in the calm of its breath)', () => {
  const st = bare();
  const y0 = st.flood.y;
  assert.equal(y0, T.FLOOD_START);
  run(st, 200);
  assert.equal(st.flood.y, y0);
  assert.equal(st.flood.on, false);
  run(st, 1, [st.tick + 1]);
  assert.equal(st.flood.on, true);
  const calm = bare();                        // riding, with the flood less than 150 px below
  calm.flood.on = true;
  calm.flood.y = calm.seeker.y + 100;
  run(calm, T.TPS);
  near(calm.seeker.y + 100 - calm.flood.y, 20 * T.BREATH_CALM);      // its breath begins calm
});

test('a flood more than 150 px below rises three times as fast', () => {
  const st = bare();
  st.flood.on = true;
  st.flood.y = st.seeker.y + 500;
  run(st, T.TPS);
  near(st.seeker.y + 500 - st.flood.y, 60);
  const edge = bare();                        // exactly 150 px below: the plain speed
  edge.flood.on = true;
  edge.flood.y = edge.seeker.y + T.FLOOD_FAR;
  run(edge, T.TPS);
  near(edge.seeker.y + T.FLOOD_FAR - edge.flood.y, 20 * T.BREATH_CALM);
  assert.equal(T.FLOOD_FAR, 150, 'so near that its fog stays at the lower edge of the picture');
});

test('opts.flood = false keeps the flood where it is', () => {
  const st = bare({ flood: false });
  st.flood.on = true;
  run(st, 500);
  assert.equal(st.flood.y, T.FLOOD_START);
});

test('touching the flood costs a heart, a geyser throws the seeker about 220 px up, the flood recedes', () => {
  const st = bare({ flood: false });
  st.blocks.length = 0;
  st.chain = 5; st.mult = 2;
  st.flood.y = st.seeker.y + T.R;             // touching
  const y0 = st.seeker.y;
  const ev = run(st, 1);
  assert.equal(st.hearts, 2);
  assert.deepEqual(ev.map((e) => e.type), ['hurt', 'geyser']);
  assert.equal(st.chain, 0);
  assert.equal(st.mult, 1);
  assert.equal(st.mode, 'fly');
  near(st.flood.y, y0 + T.R + T.FLOOD_RECEDE);
  while (st.seeker.vy < 0) run(st, 1);
  const rise = y0 - st.seeker.y;
  assert.ok(rise > 215 && rise < 222, `rise ${rise}`);
});

test('after a hit the seeker is invulnerable for 2 beats', () => {
  const st = bare({ flood: false });
  st.blocks.length = 0;
  st.flood.y = st.seeker.y + T.R;
  run(st, 1);
  assert.equal(st.seeker.invuln, T.INVULN);
  st.flood.y = st.seeker.y;                   // under water again at once
  const ev = run(st, 1);
  assert.equal(st.hearts, 2);
  assert.deepEqual(ev.map((e) => e.type), ['geyser']);
  run(st, T.INVULN);
  st.flood.y = st.seeker.y;
  run(st, 1);
  assert.equal(st.hearts, 1);
});

test('at 0 hearts the run ends and only the tick counts on', () => {
  const st = bare({ flood: false });
  st.hearts = 1;
  st.flood.y = st.seeker.y + T.R;
  const ev = run(st, 1);
  assert.equal(st.mode, 'dead');
  assert.equal(ev.at(-1).type, 'gameover');
  const copy = JSON.stringify({ ...st, tick: 0 });
  assert.deepEqual(run(st, 10, [st.tick + 1]), []);
  assert.equal(JSON.stringify({ ...st, tick: 0 }), copy);
});

test('every new metre of height scores 10 times the multiplier, once', () => {
  const st = bare({ flood: false });
  run(st, 1, [1]);
  while (st.seeker.vy < 0) run(st, 1);
  assert.equal(st.maxM, 16);                  // about 200 px at 12 px per metre
  assert.equal(st.score, 160);
  while (st.mode === 'fly') run(st, 1);       // back down
  run(st, 1, [st.tick + 1]);
  while (st.seeker.vy < 0) run(st, 1);        // the same height again
  assert.equal(st.score, 160);
  st.mult = 3;
  st.mode = 'fly';
  Object.assign(st.seeker, { y: st.baseY - 17 * T.M - 1, vx: 0, vy: 0, straight: 0 });
  run(st, 1);
  assert.equal(st.score, 190);
});

test('the multiplier follows the Fibonacci thresholds 3, 8, 13, 21', () => {
  assert.deepEqual([0, 2, 3, 7, 8, 12, 13, 20, 21, 99].map(multFor), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
});

test('only landings on blocks not stood on before extend the chain', () => {
  const st = bare({ flood: false });
  addBlock(st, { x: 90, y: -101, w: 30, beats: 0, dir: 1 });
  let ev = run(st, 40, [1]);
  assert.equal(st.chain, 1);
  assert.equal(ev.find((e) => e.type === 'land').fresh, true);
  ev = run(st, 60, [st.tick + 1]);            // launches downward, back onto the start block
  assert.equal(st.seeker.block, 1);
  assert.equal(st.chain, 1);
  assert.equal(ev.find((e) => e.type === 'land').fresh, false);
});

test('what lies far below the flood is removed', () => {
  const st = bare({ flood: false });
  addBlock(st, { x: 90, y: st.flood.y + T.PRUNE + 1, w: 18, beats: 0, dir: 1 });
  addBlock(st, { x: 90, y: st.flood.y + T.PRUNE - 1, w: 18, beats: 0, dir: 1 });
  run(st, 32);
  assert.deepEqual(st.blocks.map((b) => b.id), [1, 3]);
});

test('same seed and same presses give exactly the same run', () => {
  const play = (seed) => {
    const st = createRun(seed);
    for (let i = 0; i < 3000; i++) step(st, { press: i % 97 === 0 });
    return JSON.stringify(st);
  };
  assert.equal(play(7), play(7));
  assert.notEqual(play(7), play(8));
});

test('a geyser lifts the seeker off the block he stands on, even from its underside', () => {
  const st = bare({ flood: false });
  addBlock(st, { x: 90, y: -101, w: 30, beats: 0, dir: 1 });
  run(st, 40, [1]);                           // up onto the underside of block 2
  assert.equal(st.seeker.block, 2);
  assert.equal(st.seeker.side, 1);
  const y0 = st.seeker.y;
  st.flood.y = y0 + T.R;                      // the flood reaches him
  const ev = run(st, 1);
  assert.deepEqual(ev.map((e) => e.type), ['hurt', 'geyser']);
  let top = st.seeker.y;
  for (let i = 0; i < 200 && st.mode === 'fly'; i++) { run(st, 1); top = Math.min(top, st.seeker.y); }
  assert.ok(y0 - top > 215, `rise ${y0 - top}`);
});

test('a copy of a run is equal and independent', () => {
  const st = createRun(5);
  run(st, 50, [10]);
  const copy = cloneRun(st);
  assert.deepEqual(copy, st);
  run(copy, 10);
  assert.notEqual(copy.tick, st.tick);
  assert.notEqual(copy.blocks[0], st.blocks[0]);
});

test('points of light: 5 points times the multiplier, taken in passing', () => {
  const st = bare({ flood: false }), plain = bare({ flood: false });
  st.motes.push({ id: 50, x: 90, y: -60 }, { id: 51, x: 130, y: -60 });
  st.mult = 2; plain.mult = 2;
  const ev = run(st, 30, [1]);
  run(plain, 30, [1]);
  assert.equal(ev.filter((e) => e.type === 'mote').length, 1);
  assert.deepEqual(st.motes.map((m) => m.id), [51]);
  assert.equal(st.score - plain.score, T.PT_MOTE * 2);
});

test('a rail block slides back and forth on the world clock and carries the seeker', () => {
  const st = bare({ flood: false }), b = st.blocks[0];
  b.rail = { ax: 'x', len: 30, beats: 4, phase: 0 };
  near(poseAt(b, 0).x, 75);
  near(poseAt(b, 2 * T.BEAT).x, 105);         // half a period later: the other end
  near(poseAt(b, 4 * T.BEAT).x, 75);
  run(st, T.BEAT);                            // a quarter: in the middle
  near(st.seeker.x, 90);
  b.rail.ax = 'y';
  near(poseAt(b, 2 * T.BEAT).y, 15);
});

test('a winged rock wanders around its place on the world clock, never the same way twice in a row, and carries the seeker', () => {
  const st = bare({ flood: false }), b = st.blocks[0];
  b.fly = { bx: [7.3, 3.1], by: [11.7, 4.3], px: [0.1, 0.6], py: [0.3, 0.8] };
  const at = (t) => poseAt(b, t), xs = [], ys = [];
  let far = 0, fast = 0, slow = Infinity;
  for (let t = 0; t < 400 * T.BEAT; t += 8) {
    const p = at(t), q = at(t + 8), v = Math.hypot(q.x - p.x, q.y - p.y) / 8;
    assert.ok(Math.abs(p.x - b.x) <= T.FLYER_X + 1e-9 && Math.abs(p.y - b.y) <= T.FLYER_Y + 1e-9, 'it stays within its reach');
    assert.ok(p.x - Math.hypot(p.hw, p.hh) - 2 * T.R > T.WALL && p.x + Math.hypot(p.hw, p.hh) + 2 * T.R < T.VIEW_W - T.WALL, 'and whoever rides it stays clear of the walls');
    far = Math.max(far, Math.abs(p.y - b.y)); fast = Math.max(fast, v); slow = Math.min(slow, v);
    xs.push(p.x); ys.push(p.y);
  }
  assert.ok(far > 0.8 * T.FLYER_Y, `it reaches far up and down (${far.toFixed(0)} px)`);
  assert.ok(fast > 6 * slow, 'now quick, now slow');
  // no way it took comes again soon: the path of one minute is not that of the next
  const n = Math.round(60 * T.TPS / 8);
  let same = 0;
  for (let i = 0; i + n < xs.length; i++) if (Math.hypot(xs[i] - xs[i + n], ys[i] - ys[i + n]) < 4) same++;
  assert.ok(same < 0.1 * (xs.length - n), 'it does not fly in a loop');
  // who stands on it travels with it
  const y0 = st.seeker.y;
  let up = 0, down = 0;
  for (let i = 0; i < 12 * T.BEAT; i++) { step(st, {}); up = Math.max(up, y0 - st.seeker.y); down = Math.max(down, st.seeker.y - y0); }
  assert.equal(st.mode, 'ride');
  assert.ok(up > 40 && down > 40, `it carries him up (${up.toFixed(0)} px) and down (${down.toFixed(0)} px)`);
});

test('a winged rock far from its place is still landed on', () => {
  const st = bare({ flood: false });
  const b = addBlock(st, { x: 90, y: -200, w: T.FLYER_SIZE, beats: 0, dir: 1, fly: { bx: [1e9, 1e9], by: [1e9, 1e9], px: [0, 0], py: [0.25, 0.25] } });      // it hangs at its lowest: 88 px below its place
  near(poseAt(b, 0).y, -200 + T.FLYER_Y);
  assert.ok(T.FLYER_Y > T.NEAR, 'farther from its place than blocks are looked for');
  run(st, 200, [1]);
  assert.equal(st.mode, 'ride');
  assert.equal(st.seeker.block, b.id, 'he landed on it where it is, not where it was put');
});

test('a mushroom cap never holds: it mirrors the flight and gives full speed again', () => {
  const st = bare({ flood: false });
  addBlock(st, { kind: 'cap', x: 90, y: -100, w: T.CAP_W, h: T.CAP_H, beats: 0, dir: 1 });
  const ev = run(st, 40, [1]);
  assert.equal(st.mode, 'fly');
  assert.ok(ev.some((e) => e.type === 'bounce'));
  near(st.seeker.vx, 0);
  near(st.seeker.vy, T.SPEED);                // straight back down
});

test('a bumper stone never holds and costs nothing: it mirrors the flight like a cap, and says what threw him back', () => {
  const st = bare({ flood: false });
  addBlock(st, { kind: 'bumper', x: 90, y: -100, w: 20, h: 20, beats: 0, dir: 1 });
  const hearts = st.hearts, ev = run(st, 40, [1]);
  assert.equal(st.mode, 'fly');
  assert.deepEqual(ev.filter((e) => e.type === 'bounce').map((e) => e.kind), ['bumper']);
  assert.ok(!ev.some((e) => e.type === 'land' || e.type === 'hurt'));
  assert.equal(st.hearts, hearts);
  near(st.seeker.vx, 0);
  near(st.seeker.vy, T.SPEED);                // straight back down
  const cap = bare({ flood: false });
  addBlock(cap, { kind: 'cap', x: 90, y: -100, w: T.CAP_W, h: T.CAP_H, beats: 0, dir: 1 });
  assert.deepEqual(run(cap, 40, [1]).filter((e) => e.type === 'bounce').map((e) => e.kind), ['cap']);
});

test('a bumper stone does not renew the straight part of a flight: between it and a wall he cannot fly to and fro for ever', () => {
  const st = bare({ flood: false });
  addBlock(st, { kind: 'bumper', x: 135, y: -200, w: 20, h: 20, beats: 0, dir: 1 });
  const k = st.seeker;
  k.block = 0; k.x = 155; k.y = -200; k.vx = T.SPEED; k.vy = 0; k.straight = T.STRAIGHT; k.from = 0; k.clear = true;
  st.mode = 'fly';
  const ev = run(st, 300);
  assert.ok(ev.filter((e) => e.type === 'bounce').length >= 2, 'it threw him back more than once');
  assert.ok(k.y > -150, `he falls at last (y ${k.y.toFixed(0)})`);
});

test('a tilted cap sends a falling seeker up and away from the wall', () => {
  const st = bare({ flood: false });
  st.blocks.length = 0;
  addBlock(st, { kind: 'cap', x: 22, y: 0, w: T.CAP_W, h: T.CAP_H, beats: 0, dir: 1, phase: T.CAP_TILT });
  st.mode = 'fly';
  Object.assign(st.seeker, { x: 24, y: -30, vx: 0, vy: T.VFALL, straight: 0 });
  while (st.seeker.vy > 0) run(st, 1);
  near(st.seeker.vx, T.SPEED * Math.sin(2 * T.CAP_TILT));
  near(st.seeker.vy, -T.SPEED * Math.cos(2 * T.CAP_TILT));
  assert.equal(st.seeker.straight, T.STRAIGHT);
});

test('ice cracks on landing and shatters after 2 beats of standing; the seeker falls from rest', () => {
  const st = bare({ flood: false });
  const ice = addBlock(st, { kind: 'ice', x: 90, y: -101, w: T.ICE_SIZE, beats: 0, dir: 1 });
  let ev = run(st, 1, [1]);
  while (st.mode === 'fly') ev = run(st, 1);
  assert.ok(ev.some((e) => e.type === 'crack'));
  run(st, T.ICE_TICKS - 1);
  assert.equal(st.mode, 'ride');
  ev = run(st, 1);
  assert.ok(ev.some((e) => e.type === 'shatter' && e.kind === 'ice'));
  assert.equal(st.blocks.includes(ice), false);
  assert.equal(st.mode, 'fly');
  assert.equal(st.seeker.vx, 0);
  assert.equal(st.seeker.vy, 0);
});

test('standing time on ice adds up over visits', () => {
  const st = bare({ flood: false });
  const ice = addBlock(st, { kind: 'ice', x: 90, y: -101, w: T.ICE_SIZE, beats: 0, dir: 1 });
  ice.stood = 100;
  run(st, 1, [1]);
  while (st.mode === 'fly') run(st, 1);
  run(st, 27);
  assert.equal(st.mode, 'ride');
  run(st, 1);
  assert.equal(st.mode, 'fly');
});

test('a spiked side costs a heart and throws the seeker off along its normal', () => {
  const st = bare({ flood: false });
  addBlock(st, { x: 90, y: -101, w: 30, beats: 0, dir: 1, spikes: [false, true, false, false] });   // spikes underneath
  const ev = run(st, 31, [1]);
  assert.equal(st.hearts, 2);
  assert.equal(st.mode, 'fly');
  assert.ok(ev.some((e) => e.type === 'hurt' && e.cause === 'spike'));
  assert.ok(ev.some((e) => e.type === 'kick'));
  near(st.seeker.vx, 0);
  near(st.seeker.vy, T.SPEED);
});

test('the other sides of a spiked block hold as usual', () => {
  const st = bare({ flood: false });
  addBlock(st, { x: 90, y: -101, w: 30, beats: 0, dir: 1, spikes: [false, false, false, true] });   // spikes on top
  run(st, 40, [1]);
  assert.equal(st.hearts, 3);
  assert.equal(st.mode, 'ride');
  assert.equal(st.seeker.side, 1);
});

test('a plate holds anywhere along its sides', () => {
  const st = bare({ flood: false });
  addBlock(st, { kind: 'plate', x: 70, y: -101, w: T.PLATE_W, h: T.PLATE_H, beats: 0, dir: 1 });
  run(st, 60, [1]);
  assert.equal(st.mode, 'ride');
  assert.equal(st.seeker.side, 1);
  near(st.seeker.along, 20);
  near(st.seeker.y, -101 + T.PLATE_H / 2 + T.R);
});

test('the flood is faster in later stages, at most 40 px/s, on the mean of a breath', () => {
  // 3 px/s more with every 240 m of height below the stage: stage 2 begins 150 m up, stage 7 at 1125 m
  const breath = T.BREATH * T.BEAT;
  for (const [stage, speed] of [[1, 20], [2, 21.875], [7, 34.0625], [9, 40], [40, 40]]) {
    const st = bare({ mercy: false });
    st.stage = stage; st.flood.on = true;
    st.seeker.y = -100000; st.flood.y = st.seeker.y + 140;      // close enough not to be catching up, all the breath long
    st.blocks = []; st.mode = 'ride';
    const k = st.seeker; k.block = 0;
    const from = st.flood.y;
    for (let i = 0; i < breath; i++) { st.seeker.y = st.flood.y - 140; flood1(st); }
    near((from - st.flood.y) / (breath / T.TPS), speed, 1e-6);
  }
});

// One tick of the flood alone, on a run that stands still: the step of the simulation without the rest.
function flood1(st) { floodStep(st, [], 1); }

test('the flood breathes: twelve beats calm at 75 %, four beats of swell at 175 %, announced two beats ahead', () => {
  const st = bare({ mercy: false });
  st.stage = 1; st.flood.on = true;
  const speeds = [], warned = [];
  for (let beat = 0; beat < 2 * T.BREATH; beat++) {
    const from = st.flood.y;
    for (let i = 0; i < T.BEAT; i++) {
      st.seeker.y = st.flood.y - 120;
      const ev = [];
      floodStep(st, ev, 1);
      if (ev.some((e) => e.type === 'swell')) warned.push(beat);
    }
    speeds.push(Math.round((from - st.flood.y) / (T.BEAT / T.TPS) * 1000) / 1000);
  }
  const calm = 20 * T.BREATH_CALM, swell = 20 * T.BREATH_SWELL;
  assert.deepEqual(speeds.slice(0, 16), [...Array(12).fill(calm), ...Array(4).fill(swell)]);
  assert.deepEqual(speeds.slice(16), speeds.slice(0, 16), 'and again');
  assert.deepEqual(warned, [10, 26], 'said two beats before every swell, once');
  assert.equal(T.BREATH_CALM * (T.BREATH - T.BREATH_SWELL_BEATS) + T.BREATH_SWELL * T.BREATH_SWELL_BEATS, T.BREATH, 'on the mean as fast as before');
});

test('far below the flood catches up as before, without breathing; far off a swell is not announced', () => {
  const st = bare({ mercy: false });
  st.stage = 1; st.flood.on = true;
  const ev = [];
  for (let i = 0; i < T.BREATH * T.BEAT; i++) { st.seeker.y = st.flood.y - 400; floodStep(st, ev, 1); }
  assert.ok(!ev.some((e) => e.type === 'swell'), 'nobody to warn');
  const from = st.flood.y;
  st.seeker.y = st.flood.y - 400;
  floodStep(st, [], 1);
  near((from - st.flood.y) * T.TPS, 20 * T.FLOOD_CATCHUP, 1e-6);
});

// A bare run with a string at y = −200 and the first block of stage 2 above it.
function gated() {
  const st = bare({ flood: false });
  const first = addBlock(st, { x: 90, y: -200 - T.FIRST_ABOVE, w: 30, beats: 0, dir: 1 });
  st.gates.push({ stage: 1, y: -200, first: first.id, open: false });
  return st;
}

test('tether catapult: caught, drawn back for a beat, shot 320 px up into the next stage', () => {
  const st = gated();
  st.mode = 'fly';
  Object.assign(st.seeker, { x: 40, y: -180, vx: 0, vy: -T.SPEED, straight: T.STRAIGHT });
  let ev = [];
  while (st.mode === 'fly') ev.push(...run(st, 1));
  assert.equal(st.mode, 'tether');
  assert.ok(ev.some((e) => e.type === 'catch'));
  const score = st.score;
  ev = run(st, T.BEAT);
  assert.equal(st.mode, 'cata');
  near(st.seeker.x, 90);
  near(st.seeker.y, -200 + T.TETHER_PULL);
  assert.equal(st.stage, 2);
  assert.equal(st.gates[0].open, true);
  // no time has passed in this stage and no heart was lost: all of it is paid
  assert.equal(st.score - score, T.PT_STAGE + T.PT_TIME[0] + T.PT_TIME[1] + T.PT_UNHURT);
  assert.deepEqual(ev.find((e) => e.type === 'stage'), { type: 'stage', stage: 2, bonus: T.PT_STAGE + 6000, time: 6000, share: 1, seconds: 0, unhurt: T.PT_UNHURT });
  assert.ok(ev.some((e) => e.type === 'shatter' && e.kind === 'ceiling'));
  run(st, T.CATA_TICKS);
  assert.equal(st.mode, 'fly');
  near(st.seeker.y, -200 + T.TETHER_PULL - 320);
  near(st.seeker.vy, -T.SPEED);
  assert.equal(st.seeker.straight, T.STRAIGHT);
  near(st.flood.y, -200 - T.FIRST_ABOVE + T.FLOOD_START);
  while (st.mode === 'fly') run(st, 1);
  assert.equal(st.seeker.block, st.gates[0].first, 'the flight ends on the first block of the new stage');
});

test('what a stage pays grows with its number: for the string, for the time left, for coming through unhurt', () => {
  const st = gated();
  st.stage = 3; st.gates[0].stage = 3;
  st.mode = 'fly';
  Object.assign(st.seeker, { x: 90, y: -190, vx: 0, vy: -T.SPEED, straight: T.STRAIGHT });
  st.stageT = 0.5 * stageRoute(3) / T.BONUS_PACE * T.TPS;      // half of the time in which the bonus runs out
  st.stageHurt = 1;
  let e = null, score = 0;
  for (let i = 0; i < T.BEAT + 10 && !e; i++) { score = st.score; e = step(st, NONE).find((q) => q.type === 'stage') || null; }
  near(e.share, 0.5, 1e-9);
  assert.equal(e.time, 5000);                                  // half of 4000 + 3 × 2000
  assert.equal(e.bonus, 3 * T.PT_STAGE + 5000);
  assert.equal(e.unhurt, 0, 'a heart was lost in it');
  near(e.seconds, 0.5 * stageRoute(3) / T.BONUS_PACE, 1e-9);
  assert.equal(st.score - score, e.bonus);
  assert.equal(st.stage, 4);
  assert.deepEqual([st.stageT, st.stageHurt], [0, 0], 'the next stage begins with a whole bonus');
});

test('the time of a stage runs from the first launch on, not under the catapult, and at half speed in Stillness', () => {
  const st = bare({ flood: false });
  run(st, 50);
  assert.equal(st.stageT, 0, 'before the first launch nothing runs');
  run(st, 1, [st.tick + 1]);
  run(st, 20);
  assert.equal(st.stageT, 21, 'in flight it runs');
  st.fx.still = 10;
  run(st, 10);
  near(st.stageT, 26, 1e-9);
  const held = gated();
  held.flood.on = true; held.mode = 'fly';
  Object.assign(held.seeker, { x: 90, y: -190, vx: 0, vy: -T.SPEED, straight: T.STRAIGHT });
  while (held.mode === 'fly') run(held, 1);
  const t = held.stageT;
  run(held, T.BEAT - 1);
  assert.equal(held.mode, 'tether');
  assert.equal(held.stageT, t, 'the string holds him: the time stands');
  run(held, 1 + T.CATA_TICKS - 1);
  assert.equal(held.mode, 'cata');
  assert.equal(held.stageT, 0, 'and under the catapult the new stage has not begun to count');
});

test('the time bonus is whole on the first block and runs out evenly; at 30 px a second it is gone at the string', () => {
  const st = bare({ flood: false });
  assert.deepEqual(stageBonus(st), { share: 1, points: T.PT_TIME[0] + T.PT_TIME[1] });
  const gone = stageRoute(1) / T.BONUS_PACE * T.TPS;
  st.stageT = gone / 4;
  near(stageBonus(st).share, 0.75, 1e-9);
  assert.equal(stageBonus(st).points, 4500);
  st.stageT = gone;
  assert.deepEqual(stageBonus(st), { share: 0, points: 0 });
  st.stageT = 2 * gone;
  assert.deepEqual(stageBonus(st), { share: 0, points: 0 }, 'it never turns into a debt');
  st.stage = 5; st.stageT = stageRoute(5) / T.BONUS_PACE * T.TPS / 3;
  assert.equal(stageBonus(st).points, Math.round(14000 * 2 / 3 / 10) * 10, 'whole tens');
  assert.equal(stageRoute(1), stageLen(1) - T.FIRST_ABOVE);
});

test('a landing near the middle of a side is clean: it pays 50 times the multiplier, once, on a new block only', () => {
  const flight = (x) => {
    const st = bare({ flood: false });
    addBlock(st, { x, y: -90, w: 30, beats: 0, dir: 1 });
    let ev = step(st, PRESS);
    while (st.mode === 'fly') ev = step(st, NONE);
    return { st, land: ev.find((e) => e.type === 'land') };
  };
  const middle = flight(90), edge = flight(90 + T.CLEAN_R + 2);
  assert.equal(middle.land.clean, true);
  assert.equal(edge.land.clean, false);
  assert.equal(middle.st.score - edge.st.score, T.PT_CLEAN, 'the same climb, and 50 points for the clean landing');
  const at = flight(90 + T.CLEAN_R);
  assert.equal(at.land.clean, true, 'exactly 3 px off still counts');
  // back down onto the start block, which he has stood on, right in its middle: not clean
  const { st } = middle, score = st.score;
  let ev = step(st, PRESS);
  while (st.mode === 'fly') ev = step(st, NONE);
  const back = ev.find((e) => e.type === 'land');
  assert.deepEqual([back.block, back.fresh, back.clean], [1, false, false]);
  assert.equal(st.score, score);
});

test('a lost heart counts against the stage, a hit the Shell takes does not', () => {
  const st = bare({ flood: false });
  st.fx.shell = true;
  st.enemies.push({ id: 900, kind: 'bat', y: st.seeker.y, phase: 0 });
  let n = 0;
  for (let i = 0; i < 2000 && n < 2; i++) for (const e of step(st, NONE)) {
    if (e.type === 'shell') { n++; assert.equal(st.stageHurt, 0); }
    if (e.type === 'hurt') { n++; assert.equal(st.stageHurt, 1); }
    if (st.mode === 'fly') { st.mode = 'ride'; st.seeker.block = 1; }      // back onto the block, into the bat's way
  }
  assert.equal(n, 2);
});


test('nothing hurts while the catapult holds or throws the seeker', () => {
  const st = gated();
  st.mode = 'fly';
  Object.assign(st.seeker, { x: 90, y: -190, vx: 0, vy: -T.SPEED, straight: T.STRAIGHT });
  while (st.mode === 'fly') run(st, 1);
  st.flood.y = st.seeker.y - 300;             // far above the seeker
  run(st, T.BEAT + T.CATA_TICKS - 1);
  assert.equal(st.hearts, 3);
  assert.equal(st.mode, 'cata');
});

test('the closed ceiling throws the seeker back', () => {
  const st = gated();
  st.mode = 'fly';
  Object.assign(st.seeker, { x: 90, y: -220, vx: 0, vy: -T.SPEED, straight: T.STRAIGHT });   // already past the string
  run(st, 8);
  assert.ok(st.seeker.vy > 0);
  assert.ok(st.seeker.y - T.R >= -200 - T.CEIL_GAP);
});

test('warpToStage puts the seeker on the first block of a stage and ignores bad values', () => {
  const st = createRun(3);
  warpToStage(st, 3);
  assert.equal(st.stage, 3);
  assert.equal(st.mode, 'ride');
  assert.equal(st.seeker.block, st.gates.find((g) => g.stage === 2).first);
  for (const bad of [NaN, 0, 1, -4, 1000]) {
    const other = createRun(3), before = JSON.stringify(other);
    warpToStage(other, bad);
    assert.equal(JSON.stringify(other), before, `stage ${bad}`);
  }
  const half = createRun(3);
  warpToStage(half, 2.7);
  assert.equal(half.stage, 2);
});

// Puts a power-up where the seeker stands, so the next tick picks it up.
function give(st, kind) {
  st.powerups.push({ id: 900, x: st.seeker.x, y: st.seeker.y, kind });
}

test('a power-up works at once when touched', () => {
  const st = bare({ flood: false });
  st.powerups.push({ id: 900, x: 90, y: -60, kind: 'shell' });
  const ev = run(st, 30, [1]);
  assert.ok(ev.some((e) => e.type === 'powerup' && e.kind === 'shell'));
  assert.equal(st.fx.shell, true);
  assert.equal(st.powerups.length, 0);
});

test('Shell absorbs the next hit and nothing else changes', () => {
  const st = bare({ flood: false });
  st.blocks.length = 0;
  st.fx.shell = true; st.chain = 5; st.mult = 2;
  st.flood.y = st.seeker.y + T.R;
  const ev = run(st, 1);
  assert.equal(st.hearts, 3);
  assert.equal(st.chain, 5);
  assert.equal(st.fx.shell, false);
  assert.deepEqual(ev.map((e) => e.type), ['shell', 'geyser']);
  run(st, T.INVULN);
  st.flood.y = st.seeker.y;
  run(st, 1);
  assert.equal(st.hearts, 2);
});

test('Heart gives a heart back, or 500 points when all hearts are there', () => {
  const st = bare({ flood: false });
  st.hearts = 2;
  give(st, 'heart');
  run(st, 1);
  assert.equal(st.hearts, 3);
  assert.equal(st.score, 0);
  give(st, 'heart');
  run(st, 1);
  assert.equal(st.hearts, 3);
  assert.equal(st.score, T.PT_HEART);
});

test('Attunement draws points of light within 48 px to the seeker for 16 beats', () => {
  const st = bare({ flood: false }), plain = bare({ flood: false });
  for (const s of [st, plain]) s.motes.push({ id: 60, x: 130, y: s.seeker.y }, { id: 61, x: 150, y: s.seeker.y });
  give(st, 'attune');
  run(st, 1);
  assert.equal(st.fx.attune, T.ATTUNE_TICKS);
  run(st, 40); run(plain, 41);
  assert.deepEqual(st.motes.map((m) => m.id), [61]);
  assert.equal(plain.motes.length, 2);
  run(st, T.ATTUNE_TICKS);
  assert.equal(st.fx.attune, 0);
});

test('Stillness: world clock and flood run at half speed for 12 beats', () => {
  const st = bare();
  st.flood.on = true;
  st.fx.still = T.STILL_TICKS;
  st.flood.y = st.seeker.y + 100;             // close enough not to be catching up
  const y0 = st.flood.y;
  run(st, T.TPS);
  near(st.clock, T.TPS / 2);
  near(y0 - st.flood.y, 10 * T.BREATH_CALM);
  near(st.flood.t, T.TPS / 2, 1e-9);                 // its breath slows too
  run(st, T.STILL_TICKS);
  assert.equal(st.fx.still, 0);
  const clock = st.clock;
  run(st, 10);
  near(st.clock - clock, 10);
});

test('Visor: the predicted flight ends where the real one does and changes nothing', () => {
  const st = bare({ flood: false });
  addBlock(st, { x: 90, y: -101, w: 30, beats: 0, dir: 1 });
  const before = JSON.stringify(st);
  const path = predictPath(st);
  assert.equal(JSON.stringify(st), before);
  assert.ok(path.points.length > 3);
  assert.equal(path.ends, true, 'the flight ends on the rock');
  const [x, y] = path.points.at(-1);
  near(x, 90);
  near(y, -101 + 15 + T.R);
  const look = T.VISOR_LOOK;
  T.VISOR_LOOK = 12;                                                // looking ahead only 12 ticks, the flight has not ended
  const open = predictPath(st);
  T.VISOR_LOOK = look;
  assert.equal(open.ends, false, 'a flight that goes on past the look ahead has not ended');
  assert.equal(open.points.length, 3);
  run(st, 1, [1]);
  assert.deepEqual(predictPath(st), { points: [], ends: false }, 'nothing to predict in flight');
  give(st, 'visor');
  run(st, 1);
  assert.equal(st.fx.visor, T.VISOR_TICKS);
});

test('Surge: 60 m straight up at triple speed, breaking blocks in the way, untouchable', () => {
  const st = bare({ flood: false });
  addBlock(st, { x: 90, y: -200, w: 30, beats: 0, dir: 1 });        // in the way
  addBlock(st, { x: 150, y: -300, w: 18, beats: 0, dir: 1 });       // beside the way
  const y0 = st.seeker.y;
  give(st, 'surge');
  let ev = run(st, 1);
  assert.equal(st.mode, 'surge');
  st.flood.y = st.seeker.y - 100;                                   // he starts under water: it cannot touch him now
  ev = ev.concat(run(st, T.SURGE_DIST / T.SURGE_SPEED));
  assert.equal(st.mode, 'fly');
  near(y0 - st.seeker.y, T.SURGE_DIST);
  near(st.seeker.vy, -T.SPEED);
  assert.equal(st.seeker.straight, T.STRAIGHT);
  assert.equal(st.hearts, 3);
  assert.equal(ev.filter((e) => e.type === 'shatter').length, 1);
  assert.deepEqual(st.blocks.map((b) => b.id), [1, 3]);
  assert.equal(st.score, 60 * T.PT_METER + T.PT_SURGE);
});

test('a Surge sets the seeker down on the lowest safe block above him, untouchable on the way, and the flood follows', () => {
  const st = bare({ flood: false });
  const y0 = st.seeker.y, top = y0 - T.SURGE_DIST;
  addBlock(st, { x: 90, y: y0 - 300, w: 30, beats: 0, dir: 1 });                 // 2: in the way, it breaks
  addBlock(st, { x: 40, y: top - 30, w: 24, beats: 0, dir: 1 });                 // 3: too close above the end
  addBlock(st, { x: 130, y: top - 150, w: 24, beats: 0, dir: 1 });               // 4: the lowest safe block in reach
  addBlock(st, { x: 60, y: top - 250, w: 24, beats: 0, dir: 1 });                // 5: higher
  st.flood.y = y0 + 400;
  give(st, 'surge');
  run(st, 1 + T.SURGE_DIST / T.SURGE_SPEED);
  assert.equal(st.mode, 'fly');
  near(st.seeker.y, top);
  assert.equal(st.seeker.straight, 0, 'an arc, not a launch');
  assert.ok(st.seeker.invuln > 0, 'untouchable until he is there');
  near(st.flood.y, top + T.FLOOD_START);
  st.enemies.push({ id: 900, kind: 'bat', y: top - 80, phase: 0 });               // crosses his arc and cannot touch him
  let landed = 0;
  for (let i = 0; i < 400 && !landed; i++) for (const e of step(st, { press: false })) if (e.type === 'land') landed = e.block;
  assert.equal(landed, 4);
  assert.equal(st.hearts, 3);
  assert.deepEqual(st.blocks.map((b) => b.id).sort(), [3, 4, 5], 'the block in the way is broken, the one he started from lies under the flood');
});

test('Surge ends at the string of the tether catapult', () => {
  const st = gated();
  give(st, 'surge');
  run(st, 60);
  assert.equal(st.mode, 'tether');
});

test('medals: bronze from 15 000, silver from 40 000, gold from 120 000 points (measured again with plan 36)', () => {
  assert.deepEqual([0, 14999, 15000, 39999, 40000, 119999, 120000, 999999].map(medalFor), ['', '', 'bronze', 'bronze', 'silver', 'silver', 'gold', 'gold']);
  assert.deepEqual([0, 14999, 15000, 39999, 40000, 119999].map(nextMedal), [['bronze', 15000], ['bronze', 15000], ['silver', 40000], ['silver', 40000], ['gold', 120000], ['gold', 120000]], 'the next medal and what it costs');
  assert.deepEqual([120000, 999999].map(nextMedal), [null, null], 'after gold none');
});

// The seeker in free fall at (x, y), about to touch the flood. The blocks get the ids 2, 3, …
function drowning(blocks, x = 90, y = 0) {
  const st = bare({ flood: false });
  st.blocks.length = 0;
  for (const b of blocks) addBlock(st, { beats: 0, dir: 1, ...b });
  st.mode = 'fly';
  Object.assign(st.seeker, { x, y, vx: 0, vy: T.VFALL, straight: 0 });
  st.flood.y = y + T.R;
  return st;
}

test('the geyser aims at the lowest safe block 60 to 360 px above the seeker', () => {
  const st = drowning([
    { x: 60, y: -40, w: 30 },                   // 2: too close above him
    { x: 130, y: -200, w: 24 },                 // 3: in reach, but not the lowest
    { x: 40, y: -120, w: 30 },                  // 4: the lowest in reach
    { x: 90, y: -400, w: 30 },                  // 5: out of reach
  ]);
  const ev = run(st, 1);
  assert.deepEqual(ev.map((e) => e.type), ['hurt', 'geyser']);
  assert.equal(ev[1].target, 4);
  near(st.flood.y, T.R + T.FLOOD_RECEDE);
});

test('caps, ice and spiked blocks are never the target of the geyser', () => {
  const st = drowning([
    { kind: 'cap', x: 30, y: -80, w: T.CAP_W, h: T.CAP_H },                       // 2
    { kind: 'ice', x: 60, y: -100, w: T.ICE_SIZE },                               // 3
    { x: 130, y: -120, w: 30, spikes: [false, false, false, true] },              // 4
    { kind: 'plate', x: 100, y: -160, w: T.PLATE_W, h: T.PLATE_H },               // 5
    { x: 90, y: -220, w: 30 },                                                    // 6
  ]);
  assert.equal(run(st, 1).find((e) => e.type === 'geyser').target, 5);
});

test('the geyser carries the seeker in an arc onto its target, invulnerable all the way', () => {
  // A target far to the side is reached from above, in the middle of its top (side 3). One
  // that is nearly overhead is met on a flank on the way up, and holds him just the same.
  for (const [x, y, side] of [[30, -90, 3], [150, -64, 3], [130, -200, 2], [50, -330, 0]]) {
    const st = drowning([{ x, y, w: 30 }]);
    run(st, 1);
    assert.equal(st.hearts, 2);
    assert.equal(st.seeker.straight, 0, 'an arc from the start, no straight part');
    let top = st.seeker.y;
    for (let i = 0; i < 400 && st.mode === 'fly'; i++) {
      run(st, 1);
      top = Math.min(top, st.seeker.y);
      assert.ok(st.seeker.invuln > 0, `target at ${x}/${y}: vulnerable in the air`);
    }
    assert.equal(st.mode, 'ride', `target at ${x}/${y}`);
    assert.equal(st.seeker.block, 2);
    assert.equal(st.seeker.side, side, `target at ${x}/${y}`);
    if (side !== 3) continue;
    assert.ok(Math.abs(st.seeker.along) <= 4, `target at ${x}/${y}: landed ${st.seeker.along} px from the middle`);
    near(top, y - 15 - T.GEYSER_OVER, 1.5);     // the arc tops out 24 px above the upper edge
  }
});

test('a target straight above catches the seeker on its underside', () => {
  const st = drowning([{ x: 90, y: -200, w: 30 }]);
  run(st, 1);
  while (st.mode === 'fly') run(st, 1);
  assert.equal(st.seeker.block, 2);
  assert.equal(st.seeker.side, 1);
});

test('a rail block is aimed at where it will be when the seeker arrives', () => {
  for (const phase of [0, 0.25, 0.5, 0.75]) {
    const st = drowning([{ x: 110, y: -160, w: 24, rail: { ax: 'x', len: 36, beats: 4, phase } }], 30);
    run(st, 1);
    while (st.mode === 'fly') run(st, 1);
    assert.equal(st.mode, 'ride', `phase ${phase}`);
    assert.equal(st.seeker.block, 2, `phase ${phase}`);
    assert.equal(st.seeker.side, 3, `phase ${phase}`);
    assert.ok(Math.abs(st.seeker.along) <= 4, `phase ${phase}: landed ${st.seeker.along} px from the middle`);
  }
});

test('without a safe block in reach the geyser goes straight up as before', () => {
  const st = drowning([{ x: 60, y: -40, w: 30 }, { kind: 'ice', x: 120, y: -150, w: T.ICE_SIZE }, { x: 90, y: -400, w: 30 }]);
  const ev = run(st, 1);
  assert.equal(ev.find((e) => e.type === 'geyser').target, 0);
  assert.equal(st.seeker.vx, 0);
  assert.equal(st.seeker.vy, -T.SPEED);
  assert.equal(st.seeker.straight, T.GEYSER_STRAIGHT);
  assert.equal(st.seeker.invuln, T.INVULN);
});

test('no trap at the start of a stage: the geyser reaches the first block', () => {
  for (const seed of [1, 2, 3]) {
    const st = createRun(seed);
    warpToStage(st, 2);
    const first = st.seeker.block, firstY = st.blocks.find((b) => b.id === first).y;
    st.blocks = st.blocks.filter((b) => b.id === first || b.y < firstY - 40);      // nothing stands beside the first block (a rock with a power-up may)
    st.flood.on = true;
    st.mode = 'fly';                            // he slips off the first block and falls
    Object.assign(st.seeker, { x: 40, vx: 0, vy: 0, straight: 0, block: 0 });
    const ev = [];
    for (let i = 0; i < 600 && !ev.some((e) => e.type === 'geyser'); i++) ev.push(...run(st, 1));
    assert.equal(ev.find((e) => e.type === 'geyser').target, first, `seed ${seed}`);
    while (st.mode === 'fly') run(st, 1);
    assert.equal(st.seeker.block, first, `seed ${seed}`);
    assert.equal(st.hearts, 2);
  }
});

test('the power-up event tells how many points a spare heart gave', () => {
  const st = bare({ flood: false });
  st.hearts = 2;
  give(st, 'heart');
  assert.equal(run(st, 1).find((e) => e.type === 'powerup').points, 0);
  give(st, 'heart');
  assert.equal(run(st, 1).find((e) => e.type === 'powerup').points, T.PT_HEART);
  give(st, 'visor');
  assert.equal(run(st, 1).find((e) => e.type === 'powerup').points, 0);
});

// A bare run with one enemy at height y (id 800). phase 0: at the left turning point; 0.5: in the middle.
function haunted(kind, y, phase = 0) {
  const st = bare({ flood: false });
  st.enemies.push({ id: 800, kind, y, phase });
  return st;
}

// Steps until an event of the given type happens; returns the events of that tick.
function until(st, type, limit = 600) {
  for (let i = 0; i < limit; i++) {
    const ev = run(st, 1);
    if (ev.some((e) => e.type === type)) return ev;
  }
  assert.fail(`no ${type} within ${limit} ticks`);
}

test('an enemy flies back and forth between the walls on the world clock, in a slight wave', () => {
  const lo = T.WALL + T.ENEMY_MARGIN, hi = T.VIEW_W - lo, e = { id: 1, kind: 'bat', y: -100, phase: 0 };
  const oneWay = (hi - lo) / T.CREATURES.bat.speed;                // ticks from wall to wall
  near(enemyAt(e, 0).x, lo);
  near(enemyAt(e, oneWay / 2).x, 90);
  near(enemyAt(e, oneWay).x, hi);
  near(enemyAt(e, 1.5 * oneWay).x, 90);
  near(enemyAt(e, 2 * oneWay).x, lo);
  assert.equal(enemyAt(e, 10).right, true);
  assert.equal(enemyAt(e, oneWay + 10).right, false);
  near(enemyAt(e, T.TPS).x - lo, 48);                            // the bat: 48 px/s
  near(enemyAt({ ...e, kind: 'slow' }, T.TPS).x - lo, 30);     // the slow creature: 30 px/s
  near(enemyAt({ ...e, phase: 1 }, 0).x, hi);                    // phase 1: it starts at the right
  let low = 0, high = 0;
  for (let c = 0; c < 256; c++) { const dy = enemyAt(e, c).y + 100; low = Math.min(low, dy); high = Math.max(high, dy); }
  near(low, -T.CREATURES.bat.wave, 0.05);
  near(high, T.CREATURES.bat.wave, 0.05);
});

test('Stillness slows the enemies along with the world clock', () => {
  const st = haunted('bat', -300);
  st.fx.still = T.STILL_TICKS;
  run(st, T.TPS);
  near(enemyAt(st.enemies[0], st.clock).x - (T.WALL + T.ENEMY_MARGIN), 24);
});

test('touching an enemy in flight costs a heart and knocks the seeker away from it', () => {
  const st = haunted('slow', -100, 0.5);                       // in the middle, flying right
  run(st, 1, [1]);                                               // straight up into it
  const ev = until(st, 'hurt');
  assert.deepEqual(ev.map((e) => e.type), ['hurt', 'kick']);
  assert.equal(ev[0].cause, 'enemy');
  assert.equal(st.hearts, 2);
  assert.equal(st.mode, 'fly');
  near(st.seeker.vx, -T.ENEMY_KNOCK * T.SPEED);                  // the creature is to his right: he is pushed left
  assert.equal(st.seeker.vy, 0);
  assert.equal(st.seeker.straight, 0);
  assert.equal(st.seeker.invuln, T.INVULN);
  const p = enemyAt(st.enemies[0], st.clock);                    // right inside it, but invulnerable
  Object.assign(st.seeker, { x: p.x, y: p.y, vx: 0 });
  assert.deepEqual(run(st, 1), []);
  assert.equal(st.hearts, 2);
});

test('an enemy knocks the seeker off the block he stands on', () => {
  const st = haunted('bat', -24);                                // it comes from the left, at the height of the seeker on the start block
  const ev = until(st, 'hurt');
  assert.deepEqual(ev.map((e) => e.type), ['hurt', 'kick']);
  assert.equal(st.hearts, 2);
  assert.equal(st.mode, 'fly');
  assert.equal(st.seeker.block, 0);
  assert.deepEqual([st.seeker.from, st.seeker.clear], [1, false], 'the block counts as just left');
  near(st.seeker.vx, T.ENEMY_KNOCK * T.SPEED);                   // on in the bat's direction, away from it
  near(st.seeker.vy, -T.ENEMY_LIFT * T.SPEED);                   // and off the top of the block
  run(st, 30);
  assert.equal(st.mode, 'fly', 'he does not cling to the same block again');
});

test('the Shell takes the hit of an enemy and the seeker stays where he is', () => {
  const st = haunted('bat', -24);
  st.fx.shell = true;
  const ev = until(st, 'shell');
  assert.deepEqual(ev.map((e) => e.type), ['shell']);
  assert.equal(st.hearts, 3);
  assert.equal(st.mode, 'ride');
  assert.equal(st.seeker.block, 1);
});

test('enemies do not touch the seeker in the catapult or in a Surge', () => {
  const st = haunted('slow', -300, 0.5);
  const inside = () => { const p = enemyAt(st.enemies[0], st.clock + 1); Object.assign(st.seeker, { x: p.x, y: p.y }); };
  give(st, 'surge');
  run(st, 1);
  assert.equal(st.mode, 'surge');
  inside();
  run(st, 1);
  assert.equal(st.hearts, 3);
  st.mode = 'cata'; st.cata = 10; st.surge = 0;
  inside();
  run(st, 1);
  assert.equal(st.hearts, 3);
  st.mode = 'fly';                                               // the same place in plain flight: a hit
  inside();
  st.seeker.vy = 0;
  assert.ok(run(st, 1).some((e) => e.type === 'hurt'));
});

test('an enemy can end the run, and enemies far below the flood are removed', () => {
  const st = haunted('bat', -24);
  st.hearts = 1;
  assert.equal(until(st, 'hurt').at(-1).type, 'gameover');
  assert.equal(st.mode, 'dead');
  const far = haunted('bat', 0);
  far.enemies[0].y = far.flood.y + T.PRUNE + 1;
  far.enemies.push({ id: 801, kind: 'slow', y: far.flood.y + T.PRUNE - 1, phase: 0 });
  run(far, 32);
  assert.deepEqual(far.enemies.map((e) => e.id), [801]);
});

// A bare run with one growth on a wall (id 700): side 0 is the left wall, 1 the right one.
// It reaches 12 px into the shaft and is 16 px high, around height y.
function thorny(side, y) {
  const st = bare({ flood: false });
  st.hazards.push({ id: 700, side, y, d: 12, h: 16, stage: 1 });
  return st;
}

// Puts the seeker into free flight.
function flying(st, x, y, vx, vy, straight = T.STRAIGHT) {
  st.mode = 'fly';
  Object.assign(st.seeker, { x, y, vx, vy, straight, block: 0 });
}

test('a growth on the wall costs a heart and throws the seeker back as the wall does', () => {
  for (const side of [0, 1]) {
    const st = thorny(side, -100), out = side ? -1 : 1, tip = side ? T.VIEW_W - T.WALL - 12 : T.WALL + 12;
    flying(st, tip + out * 20, -100, -out * T.SPEED, 0);          // straight at its tip
    const ev = until(st, 'hurt');
    assert.deepEqual(ev.map((e) => e.type), ['hurt', 'kick']);
    assert.equal(ev[0].cause, 'wall');
    assert.equal(st.hearts, 2);
    assert.equal(st.mode, 'fly');
    near(st.seeker.vx, out * T.SPEED);
    assert.equal(st.seeker.vy, 0);
    assert.ok(Math.abs(st.seeker.x - tip) <= T.R, 'he never gets into it');
    assert.deepEqual(run(st, 20), [], 'and flies on, away from the wall');
  }
});

test('while invulnerable a growth only throws him back', () => {
  const st = thorny(0, -100);
  st.seeker.invuln = 60;
  flying(st, T.WALL + 32, -100, -T.SPEED, 0);
  assert.deepEqual(run(st, 14), []);
  assert.equal(st.hearts, 3);
  near(st.seeker.vx, T.SPEED);
  assert.ok(st.seeker.x > T.WALL + 12 + T.R);
});

test('met from above or below a growth flings him off sideways, and he flies on', () => {
  const down = thorny(0, -100);                                    // it spans x 10 to 22, y −108 to −92
  flying(down, 18, -140, 0, T.VFALL, 0);                           // falling onto it at full speed
  until(down, 'hurt');
  near(down.seeker.vx, T.SPEED);                                   // away from the wall at flight speed
  near(down.seeker.vy, T.VFALL);                                   // and he keeps falling
  run(down, 12);
  assert.ok(down.seeker.x > T.WALL + 12 + T.R, 'clear of it a moment later');
  assert.equal(down.hearts, 2);
  const up = thorny(0, -100);
  flying(up, 18, -70, 0, -T.SPEED);                                // flying up into it
  until(up, 'hurt');
  near(up.seeker.vx, T.SPEED);
  near(up.seeker.vy, -T.SPEED);                                    // he flies on upward
});

test('a cap above a growth cannot play the seeker back and forth', () => {
  // the numbers of seed 277, stage 2: before, three hearts were gone 3.3 s after the launch
  const st = bare({ flood: false });
  st.blocks.length = 0;
  addBlock(st, { kind: 'cap', w: T.CAP_W, h: T.CAP_H, beats: 0, dir: 1, phase: -T.CAP_TILT, x: T.VIEW_W - T.WALL - T.CAP_W / 2, y: -2977.8 });
  st.hazards.push({ id: 700, side: 1, y: -2940, d: 13, h: 12, stage: 2 });
  flying(st, 113.4, -2888.8, 1.34, -2.11);
  const ev = run(st, 600);
  assert.ok(ev.filter((e) => e.type === 'bounce').length <= 2, `${ev.filter((e) => e.type === 'bounce').length} bounces under the cap`);
  assert.ok(st.hearts >= 2, `${T.HEARTS - st.hearts} hearts lost`);
  assert.ok(st.seeker.y > -2900, 'he has fallen clear of the two');
});

test('the walls cost at most one heart per flight', () => {
  const st = thorny(0, -100);
  st.hazards.push({ id: 701, side: 1, y: -100, d: 12, h: 16, stage: 1 });      // a second one opposite, on the right wall
  flying(st, T.WALL + 32, -100, -T.SPEED, 0, 400);                 // straight at the left one, then across to the right one
  until(st, 'hurt');
  assert.equal(st.hearts, 2);
  st.seeker.invuln = 0;                                            // even without the grace of the hit
  const ev = run(st, 80);
  assert.ok(st.seeker.vx < 0, 'the right growth has thrown him back as well');
  assert.deepEqual(ev.filter((e) => e.type === 'hurt'), [], 'but it took no second heart');
  assert.equal(st.hearts, 2);
  addBlock(st, { x: 45, y: -100, w: 30, beats: 0, dir: 1 });       // he lands on its right side
  while (st.mode === 'fly') run(st, 1);
  st.seeker.invuln = 0;
  run(st, 1, [st.tick + 1]);                                       // and launches again, to the right
  until(st, 'hurt');
  assert.equal(st.hearts, 1, 'after a landing the next flight counts anew');
});

test('an enemy coming at the side he stands on pushes him off that side, never into the block', () => {
  const st = haunted('bat', 0, 1);                                 // it comes from the right wall, at the height of the start block
  Object.assign(st.seeker, { side: 0, along: 0 });                 // he stands on the right side of the block
  until(st, 'hurt');
  near(st.seeker.vx, T.ENEMY_LIFT * T.SPEED);                      // off the face, although the bat came from there
  near(st.seeker.vy, 0);
  const x0 = st.seeker.x;
  run(st, 20);
  assert.ok(st.seeker.x > x0, 'he moves away from the block');
});

test('the plain wall beside a growth still only throws back', () => {
  const st = thorny(0, -100);
  flying(st, 40, -140, -T.SPEED, 0);
  assert.deepEqual(run(st, 30), []);
  assert.equal(st.hearts, 3);
  near(st.seeker.vx, T.SPEED);
});

test('the Shell takes the hit of a growth; a Surge passes it untouched', () => {
  const st = thorny(0, -100);
  st.fx.shell = true;
  flying(st, T.WALL + 32, -100, -T.SPEED, 0);
  assert.deepEqual(until(st, 'shell').map((e) => e.type), ['shell']);
  assert.equal(st.hearts, 3);
  near(st.seeker.vx, T.SPEED);
  const surge = thorny(0, -100);
  surge.blocks.length = 0;
  flying(surge, 18, -20, 0, 0, 0);
  give(surge, 'surge');
  run(surge, 1);
  assert.equal(surge.mode, 'surge');
  run(surge, 40);                                                  // 300 px straight up through it
  assert.equal(surge.hearts, 3);
});

test('a growth can end the run, and growths far below the flood are removed', () => {
  const st = thorny(0, -100);
  st.hearts = 1;
  flying(st, T.WALL + 32, -100, -T.SPEED, 0);
  assert.equal(until(st, 'hurt').at(-1).type, 'gameover');
  assert.equal(st.mode, 'dead');
  const far = thorny(1, 0);
  far.hazards[0].y = far.flood.y + T.PRUNE + 1;
  far.hazards.push({ id: 701, side: 0, y: far.flood.y + T.PRUNE - 1, d: 12, h: 16, stage: 1 });
  run(far, 32);
  assert.deepEqual(far.hazards.map((z) => z.id), [701]);
});

test('the progress in a stage: nothing on its first block, everything at its string, never falling back', () => {
  const len = stageRoute(1), st = createRun(5);
  assert.equal(len, 1360);
  assert.equal(stageProgress(st), 0);
  st.maxM = 61;
  near(stageProgress(st), 61 * T.M / len);
  st.maxM = 400;
  assert.equal(stageProgress(st), 1, 'never more than the whole stage');
  st.stage = 3; st.maxM = stageBase(3) / T.M + 100;
  near(stageProgress(st), 100 * T.M / stageRoute(3));
  st.maxM = stageBase(3) / T.M - 30;                    // still below the first block of stage 3
  assert.equal(stageProgress(st), 0, 'never less than nothing');
  for (const stage of [2, 5, 9]) {
    const far = createRun(5);
    warpToStage(far, stage);
    assert.equal(stageProgress(far), 0, `on the first block of stage ${stage}`);
  }
  // played: the seeker falls again and again, the progress only ever grows
  const played = createRun(2, { hearts: 99 });
  let last = 0, top = played.seeker.y, fell = false;
  for (let i = 1; i <= 3000; i++) {
    step(played, { press: i % 60 === 0 });
    top = Math.min(top, played.seeker.y);
    if (played.seeker.y > top + 24) fell = true;
    assert.ok(stageProgress(played) >= last, `tick ${i}: it fell back`);
    last = stageProgress(played);
  }
  assert.ok(fell && last > 0.02 && played.stage === 1, `fell: ${fell}, progress ${last}, stage ${played.stage}`);
});

test('the progress is full while the string holds the seeker, and empty in the stage that follows', () => {
  const st = gated();
  st.mode = 'fly';
  Object.assign(st.seeker, { x: 90, y: -190, vx: 0, vy: -T.SPEED, straight: T.STRAIGHT });
  assert.ok(stageProgress(st) < 0.1);
  while (st.mode === 'fly') run(st, 1);
  assert.equal(st.mode, 'tether');
  assert.equal(stageProgress(st), 1);
  run(st, T.BEAT);
  assert.equal(st.stage, 2);
  assert.equal(stageProgress(st), 0);
  run(st, T.CATA_TICKS);
  assert.equal(stageProgress(st), 0, 'the catapult itself fills nothing');
});

// The button: down on tick `from`, up again `ticks` later. Returns every event of that time.
function holdFor(st, ticks) {
  let ev = step(st, { press: true, hold: true });
  for (let i = 1; i < ticks; i++) ev = ev.concat(step(st, { press: false, hold: true }));
  return ev.concat(step(st, { press: false, hold: false }));
}

test('a tap launches where the aim pointed when the button went down: the block stands still meanwhile', () => {
  for (const ticks of [1, 4, T.WIND_TAP]) {
    const st = bare({ flood: false }, true), b = st.blocks[0];
    for (let i = 0; i < 37; i++) step(st, { press: false });
    const before = poseAt(b, st.clock).a;
    const ev = holdFor(st, ticks);
    const launch = ev.find((e) => e.type === 'launch');
    assert.ok(launch, `held ${ticks} ticks: let go, he launches`);
    assert.equal(st.mode, 'fly');
    near(Math.atan2(launch.ny, launch.nx), before - Math.PI / 2, 1e-9);      // he stood on the top side
    assert.equal(ev.filter((e) => e.type === 'grip').length, 1);
    assert.equal(ev.filter((e) => e.type === 'wind').length, 0, 'a tap winds nothing');
    assert.equal(st.seeker.grip, -1);
  }
});

test('the shortest tap, down and up within one tick, launches at once, as it always did', () => {
  const st = bare({ flood: false }, true);
  const ev = step(st, { press: true });
  assert.deepEqual(ev.map((e) => e.type), ['launch']);
  const again = bare({ flood: false }, true);
  assert.deepEqual(step(again, { press: true, hold: false }).map((e) => e.type), ['launch']);
});

test('held longer the block winds up: it eases to one turn in 1.5 beats, in its own direction, and letting go launches', () => {
  for (const dir of [1, -1]) {
    const st = bare({ flood: false }, true), b = st.blocks[0];
    b.dir = dir;
    const turn = () => poseAt(b, st.clock).a;
    step(st, { press: true, hold: true });
    const a0 = turn();
    for (let i = 0; i < T.WIND_TAP; i++) step(st, { press: false, hold: true });
    near(turn(), a0, 1e-9);                                                    // braced: it has not moved
    const speeds = [];
    for (let i = 0; i < T.WIND_RAMP + 20; i++) { const a = turn(); step(st, { press: false, hold: true }); speeds.push((turn() - a) * dir); }
    const own = 2 * Math.PI / (b.beats * T.BEAT), full = 2 * Math.PI / (T.WIND_BEATS * T.BEAT);
    assert.ok(speeds[0] > own && speeds[0] < full, 'it starts from its own speed');
    for (let i = 1; i < speeds.length; i++) assert.ok(speeds[i] >= speeds[i - 1] - 1e-12, 'and never slows while held');
    near(speeds.at(-1), full, 1e-9);
    assert.equal(st.mode, 'ride', 'while the button is down he stays');
    const ev = step(st, { press: false, hold: false });
    assert.deepEqual(ev.map((e) => e.type), ['launch']);
    near(speeds.at(-1) * T.TPS / (2 * Math.PI), 1, 1e-9);                      // one turn a second
  }
});

test('a wound block says so in events: the grip once, then a pulse every 16 ticks', () => {
  const st = bare({ flood: false }, true);
  const ev = holdFor(st, T.WIND_TAP + 3 * T.WIND_PULSE + 2);
  assert.deepEqual(ev.filter((e) => e.type === 'grip' || e.type === 'wind').map((e) => (e.type === 'wind' ? e.n : 'grip')), ['grip', 0, 1, 2, 3]);
});

test('the button held through a landing takes hold at once; pressed and let go just before, it launches on landing', () => {
  const flight = () => {
    const st = bare({ flood: false });
    addBlock(st, { x: 90, y: -90, w: 30, beats: 0, dir: 1 });
    step(st, { press: true });
    assert.equal(st.mode, 'fly');
    return st;
  };
  const st = flight();
  let ev = [];
  for (let i = 0; i < 60 && st.mode === 'fly'; i++) ev = step(st, { press: false, hold: true });
  assert.equal(st.mode, 'ride');
  ev = step(st, { press: false, hold: true });
  assert.deepEqual(ev.map((e) => e.type), ['grip'], 'he holds on');
  assert.deepEqual(step(st, { press: false, hold: false }).map((e) => e.type), ['launch']);
  const quick = flight();
  for (let i = 0; i < 60 && quick.mode === 'fly'; i++) {
    const c = cloneRun(quick);
    step(c, { press: false });
    step(quick, { press: c.mode === 'ride' });                                 // a tap on the last tick of the flight
  }
  assert.equal(quick.mode, 'ride');
  assert.deepEqual(step(quick, { press: false }).map((e) => e.type), ['launch'], 'the buffered tap');
});

test('the game can take the button away: the grip ends without a launch', () => {
  const st = bare({ flood: false }, true);
  for (let i = 0; i < T.WIND_TAP + 8; i++) step(st, { press: i === 0, hold: true });
  assert.ok(st.seeker.grip >= 0);
  assert.deepEqual(step(st, { press: false, hold: false, drop: true }), []);
  assert.equal(st.mode, 'ride');
  assert.equal(st.seeker.grip, -1);
  assert.deepEqual(step(st, { press: false, hold: false }), [], 'and nothing launches afterwards');
});

test('a hit ends the grip, Stillness slows the winding, and with WIND 0 holding does nothing', () => {
  const st = bare({ flood: false }, true);
  for (let i = 0; i < T.WIND_TAP + 8; i++) step(st, { press: i === 0, hold: true });
  assert.ok(st.seeker.grip >= 0);
  st.enemies.push({ id: 900, kind: 'bat', y: st.seeker.y, phase: 0 });
  let hit = false;
  for (let i = 0; i < 400 && !hit; i++) hit = step(st, { press: false, hold: true }).some((e) => e.type === 'hurt');
  assert.ok(hit && st.mode === 'fly' && st.seeker.grip === -1, 'knocked off, the grip is gone');
  const slow = bare({ flood: false }, true), fast = bare({ flood: false }, true);
  slow.fx.still = 9999;
  for (const s of [slow, fast]) for (let i = 0; i < T.WIND_TAP + T.WIND_RAMP + 10; i++) step(s, { press: i === 0, hold: true });
  const speed = (s) => { const a = poseAt(s.blocks[0], s.clock).a; step(s, { press: false, hold: true }); return poseAt(s.blocks[0], s.clock).a - a; };
  near(speed(slow), speed(fast) * T.STILL_RATE, 1e-9);
  const was = T.WIND;
  try {
    T.WIND = 0;
    const off = bare({ flood: false }, true);
    assert.deepEqual(step(off, { press: true, hold: true }).map((e) => e.type), ['launch'], 'a press launches at once');
    const idle = bare({ flood: false }, true), a0 = poseAt(idle.blocks[0], 0).a;
    for (let i = 0; i < 64; i++) step(idle, { press: false, hold: true });
    assert.equal(idle.mode, 'ride');
    near(poseAt(idle.blocks[0], idle.clock).a - a0, 2 * Math.PI * 64 / (idle.blocks[0].beats * T.BEAT), 1e-9);
  } finally { T.WIND = was; }
});

test('taking the button away forgets the press too: right after it, and for a tap buffered in flight', () => {
  for (const ticks of [1, 2, 3, 5, 8]) {
    const st = bare({ flood: false }, true);
    for (let i = 0; i < ticks; i++) step(st, { press: i === 0, hold: true });
    assert.deepEqual(step(st, { press: false, hold: false, drop: true }), [], `dropped ${ticks} ticks after the press`);
    for (let i = 0; i < 20; i++) assert.deepEqual(step(st, { press: false, hold: false }), []);
    assert.equal(st.mode, 'ride');
  }
  const st = bare({ flood: false });
  addBlock(st, { x: 90, y: -90, w: 30, beats: 0, dir: 1 });
  step(st, PRESS);
  for (let i = 0; i < 60; i++) {
    const c = cloneRun(st);
    step(c, NONE); step(c, NONE);
    if (c.mode === 'ride') break;
    step(st, NONE);
  }
  step(st, { press: true, hold: true });                       // pressed two ticks before the landing: it would launch on landing
  step(st, { press: false, hold: false, drop: true });        // a pause takes it away, and the button is up when the run goes on
  for (let i = 0; i < 20; i++) step(st, NONE);
  assert.equal(st.mode, 'ride', 'he lands and stays');
});

test('knocked off a block he had just taken hold of, he does not launch from the next one by himself', () => {
  const st = bare({ flood: false }, true);
  step(st, { press: true, hold: true });
  st.enemies.push({ id: 900, kind: 'bat', y: st.seeker.y, phase: 0 });
  let hit = false;
  for (let i = 0; i < 400 && !hit; i++) hit = step(st, { press: false, hold: true }).some((e) => e.type === 'hurt');
  assert.ok(hit && st.mode === 'fly');
  assert.equal(st.seeker.press, -99);
});

test('the first fall of a run is free: below 12 m the flood throws the seeker back and takes no heart, once', () => {
  const fall = (opts, maxM = 0) => {
    const st = createRun(1, opts);
    st.maxM = maxM; st.flood.on = true;
    st.flood.y = st.seeker.y + T.R + 1;
    let ev = [];
    for (let i = 0; i < 40 && !ev.some((e) => e.type === 'geyser'); i++) ev = step(st, NONE);
    return { st, ev };
  };
  const first = fall({});
  assert.deepEqual(first.ev.map((e) => e.type), ['geyser']);
  assert.equal(first.ev[0].free, true);
  assert.equal(first.st.hearts, T.HEARTS);
  assert.ok(first.st.seeker.invuln > 0 && first.st.spared);
  // the second time it costs
  first.st.seeker.invuln = 0; first.st.mode = 'fly'; first.st.seeker.vx = 0; first.st.seeker.vy = 1;
  first.st.flood.y = first.st.seeker.y + T.R + 1;
  let ev = [];
  for (let i = 0; i < 40 && !ev.some((e) => e.type === 'geyser'); i++) ev = step(first.st, NONE);
  assert.deepEqual(ev.map((e) => e.type), ['hurt', 'geyser']);
  assert.equal(ev[1].free, false);
  assert.equal(first.st.hearts, T.HEARTS - 1);
  // above 12 m the first one costs too, and a run can do without the mercy
  assert.equal(fall({}, T.FIRST_FALL_M).st.hearts, T.HEARTS - 1);
  assert.equal(fall({ mercy: false }).st.hearts, T.HEARTS - 1);
});

test('a power-up that sits on a block is taken by landing there, once', () => {
  const st = bare({ flood: false });
  const b = addBlock(st, { x: 90, y: -90, w: 24, beats: 0, dir: 1, gift: 'shell' });
  let ev = step(st, PRESS), all = [];
  while (st.mode === 'fly') { ev = step(st, NONE); all.push(...ev); }
  assert.deepEqual(all.map((e) => e.type), ['land', 'powerup']);
  assert.deepEqual(all[1], { type: 'powerup', kind: 'shell', x: 90, y: -90, points: 0, gift: true });
  assert.equal(st.fx.shell, true);
  assert.equal(b.gift, null);
  // leaving and coming back gives nothing more
  step(st, PRESS);
  all = [];
  for (let i = 0; i < 300 && !all.some((e) => e.type === 'land'); i++) all.push(...step(st, NONE));
  assert.ok(!all.some((e) => e.type === 'powerup'));
});

test('a Surge that sits on a block carries the seeker off the moment he lands, and a block broken by a Surge takes its gift with it', () => {
  const st = bare({ flood: false });
  addBlock(st, { x: 90, y: -90, w: 24, beats: 0, dir: 1, gift: 'surge' });
  const far = addBlock(st, { x: 90, y: -300, w: 24, beats: 0, dir: 1, gift: 'heart' });      // in the Surge's way
  step(st, PRESS);
  let all = [];
  while (st.mode === 'fly') all.push(...step(st, NONE));
  assert.equal(st.mode, 'surge');
  assert.deepEqual(all.filter((e) => e.type === 'powerup').map((e) => e.kind), ['surge']);
  for (let i = 0; i < 200 && st.mode === 'surge'; i++) all.push(...step(st, NONE));
  assert.ok(!st.blocks.includes(far), 'the block in the way is broken');
  assert.deepEqual(all.filter((e) => e.type === 'powerup').map((e) => e.kind), ['surge'], 'and its heart is lost with it');
});

test('Attunement makes every point of light count double; a floating power-up is taken from 13 px', () => {
  const take = (attune) => {
    const st = bare({ flood: false });
    st.fx.attune = attune ? 100 : 0;
    st.motes.push({ id: 800, x: st.seeker.x, y: st.seeker.y });
    const ev = step(st, NONE);
    return [st.score, ev.find((e) => e.type === 'mote').double];
  };
  assert.deepEqual(take(false), [T.PT_MOTE, false]);
  assert.deepEqual(take(true), [2 * T.PT_MOTE, true]);
  const st = bare({ flood: false });
  st.powerups.push({ id: 900, x: st.seeker.x + T.R + T.POWER_R, y: st.seeker.y, kind: 'visor' }, { id: 901, x: st.seeker.x - T.R - T.POWER_R - 1, y: st.seeker.y, kind: 'shell' });
  const ev = step(st, NONE);
  assert.deepEqual(ev.map((e) => [e.type, e.kind, e.gift]), [['powerup', 'visor', false]]);
  assert.equal(T.R + T.POWER_R, 13);
});

test('a launch says whether the block was wound up: held longer than a tap, yes', () => {
  const launch = (ticks) => holdFor(bare({ flood: false }, true), ticks).find((e) => e.type === 'launch');
  assert.equal(launch(2).wound, false);
  assert.equal(launch(T.WIND_TAP).wound, false);
  assert.equal(launch(T.WIND_TAP + 1).wound, true);
  assert.equal(launch(T.WIND_TAP + 40).wound, true);
  const st = bare({ flood: false });
  assert.equal(step(st, PRESS).find((e) => e.type === 'launch').wound, false, 'a press without a hold');
});

test('the multiplier reaching a level is an event of its own, where he landed; a launch names its block', () => {
  const landing = (chain) => {
    const st = bare({ flood: false });
    addBlock(st, { x: 90, y: -90, w: 30, beats: 0, dir: 1 });
    st.chain = chain; st.mult = multFor(chain);
    const ev = step(st, PRESS);
    for (let i = 0; i < 60 && st.mode === 'fly'; i++) ev.push(...step(st, NONE));
    assert.equal(st.mode, 'ride');
    return [st, ev];
  };
  for (const [chain, mult] of [[2, 2], [7, 3], [12, 4], [20, 5]]) {
    const [st, ev] = landing(chain), i = ev.findIndex((e) => e.type === 'land');
    assert.deepEqual(ev[i + 1], { type: 'mult', mult, x: st.seeker.x, y: st.seeker.y }, `chain ${chain + 1}: x${mult}, right after the landing`);
  }
  for (const chain of [0, 1, 3, 8, 21, 40]) assert.ok(!landing(chain)[1].some((e) => e.type === 'mult'), `chain ${chain + 1} reaches no level`);
  assert.equal(landing(0)[1].find((e) => e.type === 'launch').block, 1);
});

test('the flood close below is heard: a pulse on every beat under 100 px, on every half beat under 50, none farther off or before it rises', () => {
  const pulses = (gap, change = () => {}) => {
    const st = bare(), at = [];
    st.flood.on = true;
    change(st);
    for (let i = 0; i < 4 * T.BEAT; i++) {
      st.flood.y = st.seeker.y + gap;
      for (const e of step(st, NONE)) if (e.type === 'flood') { at.push(st.tick); assert.ok(Math.abs(e.gap - gap) < 1, 'it says how far'); }
    }
    return at;
  };
  assert.equal(T.FLOOD_WARN, 100);
  assert.deepEqual(pulses(80), [1, 2, 3, 4].map((n) => n * T.BEAT));
  assert.deepEqual(pulses(40), [1, 2, 3, 4, 5, 6, 7, 8].map((n) => n * T.BEAT / 2));
  assert.deepEqual(pulses(99), [1, 2, 3, 4].map((n) => n * T.BEAT));
  assert.deepEqual(pulses(101), []);
  assert.deepEqual(pulses(80, (st) => { st.flood.on = false; }), [], 'before the first launch the flood rests');
  const off = bare({ flood: false });
  off.flood.on = true; off.flood.y = off.seeker.y + 80;
  assert.ok(!run(off, 4 * T.BEAT).some((e) => e.type === 'flood'), 'a run without a flood has no pulse');
});

// Nothing left to land on, and the flood so far below that his invulnerability has run out
// before he reaches it. Returns the events up to the geyser.
function fallsIntoFlood(st) {
  st.blocks.length = 0; st.enemies = [];
  st.flood.y = st.seeker.y + 700;
  const all = [];
  for (let i = 0; i < 2000 && !all.some((e) => e.type === 'geyser'); i++) all.push(...run(st, 1));
  return all;
}

test('after a hit the flood takes no heart until he has landed: growth, creature and icicles', () => {
  const growth = thorny(0, -100);
  flying(growth, T.WALL + 32, -100, -T.SPEED, 0);
  until(growth, 'hurt');
  const creature = haunted('slow', -100, 0.5);
  run(creature, 1, [1]);
  until(creature, 'hurt');
  const icicles = bare({ flood: false });
  addBlock(icicles, { x: 90, y: -101, w: 30, beats: 0, dir: 1, spikes: [false, true, false, false] });
  run(icicles, 1, [1]);                                  // straight up into them
  until(icicles, 'hurt');
  for (const [name, st] of [['growth', growth], ['creature', creature], ['icicles', icicles]]) assert.equal(st.seeker.hit, true, name);
  for (const [name, st] of [['growth', growth], ['creature', creature], ['icicles', icicles]]) {
    const ev = fallsIntoFlood(st).filter((e) => e.type === 'hurt' || e.type === 'geyser');
    assert.deepEqual(ev.map((e) => e.type), ['geyser'], `${name}: no second heart`);
    assert.equal(ev[0].free, true, name);
    assert.equal(st.hearts, T.HEARTS - 1, name);
    assert.equal(st.seeker.hit, false, `${name}: the flood spares him once`);
  }
});

test('a fall after a hit is spared once: falling in again without a landing costs a heart', () => {
  const st = thorny(0, -100);
  flying(st, T.WALL + 32, -100, -T.SPEED, 0);
  until(st, 'hurt');
  fallsIntoFlood(st);
  assert.equal(st.hearts, T.HEARTS - 1);
  const ev = until(st, 'geyser', 2000);                  // thrown straight up, with nothing to land on he falls back
  assert.deepEqual(ev.map((e) => e.type), ['hurt', 'geyser']);
  assert.equal(ev[1].free, false);
  assert.equal(st.hearts, T.HEARTS - 2);
});

test('a hit the Shell takes spares him from the flood as well; a landing or a launch of his own ends it', () => {
  const st = thorny(0, -100);
  st.fx.shell = true;
  flying(st, T.WALL + 32, -100, -T.SPEED, 0);
  until(st, 'shell');
  assert.equal(st.seeker.hit, true);
  assert.deepEqual(fallsIntoFlood(st).filter((e) => e.type === 'hurt'), []);
  assert.equal(st.hearts, T.HEARTS);
  // a landing ends it
  const landed = thorny(0, -100);
  flying(landed, T.WALL + 32, -100, -T.SPEED, 0);
  until(landed, 'hurt');
  flying(landed, 90, -40, 0, 1, 0);                      // down onto the start block
  until(landed, 'land');
  assert.equal(landed.seeker.hit, false);
  landed.seeker.invuln = 0;
  landed.flood.y = landed.seeker.y + T.R;
  assert.deepEqual(run(landed, 1).map((e) => e.type), ['hurt', 'geyser']);
  assert.equal(landed.hearts, T.HEARTS - 2);
  // a creature whose hit the Shell took leaves him on his block: his next launch is his own
  const stood = haunted('bat', -24);
  stood.fx.shell = true;
  until(stood, 'shell');
  assert.equal(stood.mode, 'ride');
  assert.equal(stood.seeker.hit, true);
  assert.deepEqual(run(stood, 1, [stood.tick + 1]).map((e) => e.type), ['launch']);
  assert.equal(stood.seeker.hit, false);
  assert.ok(fallsIntoFlood(stood).some((e) => e.type === 'hurt' && e.cause === 'flood'));
  assert.equal(stood.hearts, T.HEARTS - 1);
});

test('a fall after a hit does not use up the free first fall of a run', () => {
  const st = createRun(1, {});
  st.flood.on = true; st.blocks.length = 0; st.gen.y = -Infinity;      // nothing to land on
  flying(st, 90, st.seeker.y, 0, 1, 0);
  st.seeker.hit = true;
  st.flood.y = st.seeker.y + T.R + 1;
  let ev = until(st, 'geyser', 40);
  assert.equal(ev.find((e) => e.type === 'geyser').free, true);
  assert.ok(!st.spared, 'the mercy is still there');
  assert.equal(st.seeker.hit, false);
  st.seeker.invuln = 0; st.mode = 'fly'; st.seeker.vx = 0; st.seeker.vy = 1;
  st.flood.y = st.seeker.y + T.R + 1;
  ev = until(st, 'geyser', 40);
  assert.deepEqual(ev.map((e) => e.type), ['geyser']);
  assert.ok(st.spared && st.hearts === T.HEARTS);
});

test('in the shaft of light the flood rests and the time of the stage stands; above its highest rock both go on', () => {
  const st = createRun(3);
  warpToStage(st, 5);
  st.flood.on = true;
  const flood = st.flood.y;
  run(st, 2 * T.TPS);
  assert.equal(st.mode, 'ride');
  assert.equal(st.flood.y, flood, 'the flood does not rise');
  assert.equal(st.stageT, 0, 'the time stands');
  // standing on its highest rock he is out
  const top = st.blocks.find((b) => b.light && b.y === lightTop(5));
  Object.assign(st.seeker, { block: top.id, side: 3, along: 0 });
  run(st, T.TPS);
  assert.ok(st.flood.y < flood, 'the flood rises again');
  assert.ok(st.stageT > 0, 'the time runs');
  const plain = createRun(3);
  warpToStage(plain, 4);
  plain.flood.on = true;
  const was = plain.flood.y;
  run(plain, T.TPS);
  assert.ok(plain.flood.y < was && plain.stageT > 0, 'in a stage without one nothing rests');
});

test('the flight into a stage after the Surface says so: light', () => {
  const st = createRun(3);
  warpToStage(st, 4);
  const k = st.seeker, at = k.y;
  k.y = -stageBase(6); extend(st); k.y = at;                    // the world up to the next stage
  const g = st.gates.find((q) => q.stage === 4);
  st.mode = 'fly';
  Object.assign(st.seeker, { x: 90, y: g.y + 20, vx: 0, vy: -T.SPEED, straight: T.STRAIGHT, block: 0 });
  const ev = until(st, 'light', 2000);
  assert.ok(ev, 'the event comes');
  assert.equal(st.stage, 5);
  const other = createRun(3);
  warpToStage(other, 3);
  const o = other.seeker, was = o.y;
  o.y = -stageBase(5); extend(other); o.y = was;
  const h = other.gates.find((q) => q.stage === 3);
  other.mode = 'fly';
  Object.assign(other.seeker, { x: 90, y: h.y + 20, vx: 0, vy: -T.SPEED, straight: T.STRAIGHT, block: 0 });
  let lit = false;
  for (let i = 0; i < 400; i++) if (run(other, 1).some((e) => e.type === 'light')) lit = true;
  assert.equal(other.stage, 4);
  assert.ok(!lit, 'not into stage 4');
});

// ---- the sprint ----

test('a sprint: no hearts; a hit costs 3 seconds and the sprint goes on, the Shell still takes one', () => {
  assert.deepEqual([T.SPRINT_PENALTY, T.SPRINT_STAGES], [3 * T.TPS, 2]);
  const st = bare({ flood: false, sprint: true });
  assert.deepEqual(st.sprint, { ticks: 0, hits: 0, done: false });
  run(st, 1, [1]);                                        // off he goes
  const hits = [];
  for (let i = 0; i < 5; i++) {
    st.seeker.invuln = 0;
    st.flood.y = st.seeker.y - 50;                         // the flood above him
    hits.push(...run(st, 1).filter((e) => e.type === 'hurt'));
    st.flood.y = st.seeker.y + 5000;
  }
  assert.equal(hits.length, 5);
  assert.equal(st.sprint.hits, 5);
  assert.equal(st.hearts, T.HEARTS, 'no heart lost');
  assert.notEqual(st.mode, 'dead');
  assert.equal(sprintTime(st), st.sprint.ticks + 5 * T.SPRINT_PENALTY);
  st.fx.shell = true; st.seeker.invuln = 0; st.flood.y = st.seeker.y - 50;
  run(st, 1);
  assert.equal(st.sprint.hits, 5, 'the Shell took that one');
});

test('the clock of a sprint runs from the first launch; a tick that is not stepped (a pause) does not count', () => {
  const st = bare({ flood: false, sprint: true });
  run(st, 200);
  assert.equal(st.sprint.ticks, 0, 'standing on the first rock before the first launch is free');
  run(st, 1, [st.tick + 1]);
  run(st, 99);
  assert.equal(st.sprint.ticks, 100);
  assert.equal(bare({ flood: false }).sprint, null, 'a run has no sprint');
});

test('in a sprint a heart takes one penalty back', () => {
  const st = bare({ flood: false, sprint: true });
  st.sprint.hits = 2;
  give(st, 'heart');
  run(st, 1);
  assert.equal(st.sprint.hits, 1);
  give(st, 'heart'); run(st, 1);
  give(st, 'heart'); run(st, 1);
  assert.equal(st.sprint.hits, 0, 'never below none');
});

test('a sprint ends when the second string catches him: the event finish, and the string holds him there', () => {
  const st = createRun(4, { sprint: true });
  let finish = null, wait = -1, stages = [];
  for (let i = 0; i < 40000 && !finish; i++) {
    let p = false;
    if (st.mode === 'ride') { if (wait < 0) wait = plan(st); p = wait === 0; wait--; } else wait = -1;
    const ev = step(st, p ? PRESS : NONE);
    for (const e of ev) { if (e.type === 'finish') finish = e; if (e.type === 'stage') stages.push(e.stage); }
  }
  assert.ok(finish, 'it ends');
  assert.deepEqual(stages, [2], 'the first string lets go, the second does not');
  assert.equal(st.stage, 2);
  assert.deepEqual([finish.ticks, finish.hits, finish.time], [st.sprint.ticks, st.sprint.hits, sprintTime(st)]);
  assert.equal(st.sprint.done, true);
  const ticks = st.sprint.ticks;
  const after = run(st, 400);
  assert.equal(st.mode, 'tether', 'held by the string');
  assert.equal(st.sprint.ticks, ticks, 'the clock has stopped');
  assert.ok(!after.some((e) => e.type === 'stage' || e.type === 'finish'));
});

test('the time of a sprint reads m:ss.t, cut to tenths; its medals go by time, the next one says what it asks for', () => {
  assert.deepEqual([0, 95, 96, 960, 9055, 96 * 60, 96 * 61.95, 96 * 600].map(clock), ['0:00.0', '0:00.9', '0:01.0', '0:10.0', '1:34.3', '1:00.0', '1:01.9', '10:00.0']);
  const [[g, gold], [s, silver], [b, bronze]] = T.SPRINT_MEDALS;
  assert.deepEqual([g, s, b], ['gold', 'silver', 'bronze']);
  assert.ok(gold < silver && silver < bronze, 'the faster, the better');
  assert.deepEqual([gold, gold + 1, silver, silver + 1, bronze, bronze + 1].map(sprintMedal), ['gold', 'silver', 'silver', 'bronze', 'bronze', '']);
  assert.deepEqual([bronze + 1, bronze, silver, gold].map(nextSprintMedal), [['bronze', bronze], ['silver', silver], ['gold', gold], null]);
});

// ---- the ember bomb ----

// A run with a bomb rock right above the start block (id 2); the seeker launches into its underside and stands there.
function onBomb(opts = {}) {
  const st = bare({ flood: false, ...opts });
  const bomb = addBlock(st, { kind: 'bomb', x: 90, y: -101, w: T.BOMB_SIZE, beats: 0, dir: 1 });
  const ev = run(st, 1, [1]);
  while (st.mode === 'fly') ev.push(...run(st, 1));
  return { st, bomb, ev };
}

test('a bomb rock rests until the seeker lands on it; then its fuse burns', () => {
  const st = bare({ flood: false });
  const bomb = addBlock(st, { kind: 'bomb', x: 150, y: -101, w: T.BOMB_SIZE, beats: 0, dir: 1 });
  assert.equal(bomb.fuse, -1);
  assert.deepEqual(run(st, 3 * T.BOMB_TICKS).filter((e) => e.type === 'tick' || e.type === 'blast'), [], 'never landed on: it never burns');
  assert.equal(st.blocks.includes(bomb), true);
  const lit = onBomb();
  assert.equal(lit.st.mode, 'ride');
  assert.equal(lit.st.seeker.block, lit.bomb.id);
  assert.ok(lit.ev.some((e) => e.type === 'fuse' && e.block === lit.bomb.id), 'the landing lights it');
  assert.equal(lit.bomb.fuse, 0);
});

test('its fuse ticks faster and faster and it blows up three beats after the landing', () => {
  const { st, bomb } = onBomb();
  assert.equal(T.BOMB_TICKS, 3 * T.BEAT);
  const at = [];
  for (let i = 1; i < T.BOMB_TICKS; i++) for (const e of step(st, NONE)) {
    if (e.type === 'tick') { at.push(i); assert.equal(e.block, bomb.id); }
    assert.notEqual(e.type, 'blast', `not yet, tick ${i}`);
  }
  assert.equal(st.mode, 'ride', 'he still stands on it');
  const gaps = at.slice(1).map((t, i) => t - at[i]);
  assert.ok(at.length >= 10, `${at.length} ticks`);
  assert.equal(at[0], T.BOMB_TICK[0], 'the first tick');
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] <= gaps[i - 1], `they come faster: ${gaps}`);
  assert.ok(gaps[0] >= 2 * gaps.at(-1), `the last come at least twice as fast as the first: ${gaps}`);
  assert.ok(Math.min(...gaps) >= T.BOMB_TICK[1] - 1, 'never closer than the shortest gap');
  const ev = step(st, NONE);
  const b = ev.find((e) => e.type === 'blast');
  assert.ok(b, 'the blast');
  assert.equal(st.blocks.includes(bomb), false, 'the rock is gone for good');
});

test('standing on it at the blast costs a heart: thrown off along the normal of his side, and the flood spares him once', () => {
  const { st, bomb } = onBomb();
  const k = st.seeker, [nx, ny] = sideNormal(poseAt(bomb, st.clock), k.side);
  const ev = run(st, T.BOMB_TICKS);
  assert.deepEqual(ev.filter((e) => e.type === 'blast').map((e) => e.hit), [true]);
  const hurt = ev.find((e) => e.type === 'hurt');
  assert.equal(hurt.cause, 'bomb');
  assert.equal(st.hearts, T.HEARTS - 1);
  assert.equal(st.mode, 'fly');
  assert.equal(k.block, 0);
  near(k.vx, nx * T.SPEED); near(k.vy, ny * T.SPEED);
  assert.equal(k.straight, T.BOMB_KICK - 1, 'the blast flight is straight for a while (one tick of it flown already)');
  assert.equal(k.hit, true, 'the flood spares him once');
});

test('who leaves in time is safe: the bomb blows up behind him all the same', () => {
  const { st, bomb } = onBomb();
  const ev = run(st, T.BOMB_TICKS, [Math.round(st.tick + T.BEAT)]);
  assert.deepEqual(ev.filter((e) => e.type === 'blast').map((e) => e.hit), [false]);
  assert.equal(ev.some((e) => e.type === 'hurt'), false);
  assert.equal(st.hearts, T.HEARTS);
  assert.equal(st.blocks.includes(bomb), false);
});

test('the Shell takes the blast, he is thrown off all the same; Stillness slows the fuse', () => {
  const shelled = onBomb();
  shelled.st.fx.shell = true;
  const ev = run(shelled.st, T.BOMB_TICKS);
  assert.ok(ev.some((e) => e.type === 'shell'));
  assert.equal(shelled.st.hearts, T.HEARTS);
  assert.equal(shelled.st.mode, 'fly');
  const still = onBomb();
  still.st.fx.still = 10 * T.BOMB_TICKS;
  assert.equal(run(still.st, T.BOMB_TICKS).some((e) => e.type === 'blast'), false, 'half as fast');
  assert.ok(run(still.st, T.BOMB_TICKS).some((e) => e.type === 'blast'));
});

test('a blast ends a run with its last heart; in a sprint it costs time', () => {
  const last = onBomb({ hearts: 1 });
  const ev = run(last.st, T.BOMB_TICKS);
  assert.equal(last.st.mode, 'dead');
  assert.ok(ev.some((e) => e.type === 'gameover'));
  const sprint = onBomb({ sprint: true });
  run(sprint.st, T.BOMB_TICKS);
  assert.equal(sprint.st.sprint.hits, 1);
  assert.equal(sprint.st.mode, 'fly');
});

// Climbing together: the fog follows whoever leads.
test('a fog that is drawn up rushes there and no further; without a pull a run is what it was', () => {
  const alone = createRun(5), drawn = createRun(5);
  step(alone, PRESS); step(drawn, PRESS);                 // the first launch wakes the flood
  const start = drawn.flood.y;
  drawn.pull = start - 400;                               // someone leads far above
  for (let i = 0; i < T.TPS; i++) { step(alone, NONE); step(drawn, NONE); if (drawn.mode === 'dead') break; }
  const rose = start - drawn.flood.y, calm = start - alone.flood.y;
  near(rose, T.TOGETHER_RUSH, 12);                        // in a second, less what a geyser pushed it back
  assert.ok(calm < T.FLOOD_MAX * T.FLOOD_CATCHUP + 1 && rose > 2 * calm, `alone it rose ${calm}, drawn ${rose}`);
  const held = createRun(5);
  step(held, PRESS);
  held.pull = held.flood.y + 50;                          // the leader is this very player: the pull lies below his fog
  const free = createRun(5);
  step(free, PRESS);
  for (let i = 0; i < 3 * T.TPS; i++) { step(held, NONE); step(free, NONE); }
  assert.equal(held.flood.y, free.flood.y, 'a pull below the fog changes nothing');
  assert.deepEqual(held.seeker, free.seeker);
});
