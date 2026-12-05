import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { step, poseAt, stageProgress, stageBonus } from '../src/sim.js';
import { radius } from '../src/gen.js';
import { textW } from '../src/render/hud.js';
import { practiceRun, createPractice, advance, stepOf, STEPS } from '../src/practice.js';
import { plan } from '../tools/bot.mjs';
import { loadArt } from '../tools/art.mjs';

const { font } = loadArt();
const NONE = { press: false };

test('the practice shaft: large slow rocks in rows, nothing that hurts, a string above them, the fog resting below', () => {
  const st = practiceRun(), rocks = st.blocks.filter((b) => b.stage === 1);
  assert.equal(rocks.length, 12, 'the first rock and eleven more');
  for (const b of rocks) {
    assert.ok(b.kind === 'rock' && !b.spikes && !b.rail && !b.gift && b.w >= 30 && b.beats === 8, 'plain, large and slow');
    assert.ok(b.x - radius(b) >= T.WALL && b.x + radius(b) <= T.VIEW_W - T.WALL, 'clear of the walls at every turn');
  }
  for (const a of rocks) for (const b of rocks) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > radius(a) + radius(b) + 2 * T.R, `rocks ${a.id} and ${b.id} leave room between them`);
  assert.deepEqual([st.motes.length, st.powerups.length, st.enemies.length, st.hazards.length], [0, 0, 0, 0]);
  assert.equal(st.gates.length, 1);
  const g = st.gates[0], top = Math.min(...rocks.map((b) => b.y));
  assert.ok(g.y < top - 40 && g.y > top - 100 && !g.open, 'the string hangs above the highest row');
  assert.ok(st.blocks.some((b) => b.id === g.first && b.y < g.y - 300), 'with the first rock of a stage beyond it');
  assert.equal(st.route, st.baseY - g.y);
  assert.ok(st.flood.y > st.seeker.y + 150 && !st.flood.on && !st.opts.flood, 'the fog rests below the picture');
  assert.deepEqual([st.opts.safe, st.hearts], [true, T.HEARTS]);
});

test('every step says one thing in two lines that fit a panel', () => {
  assert.deepEqual(STEPS.map((s) => s.id), ['launch', 'wind', 'chain', 'walls', 'fog', 'geyser', 'string']);
  for (const s of STEPS) {
    assert.ok(textW(font, s.title) <= 147 && textW(font, s.text) <= 147, `${s.id}: "${s.title}" / "${s.text}" (${textW(font, s.title)} and ${textW(font, s.text)} px)`);
    assert.match(s.title, /^[A-Z][A-Z :]+$/);
  }
  assert.equal(stepOf(createPractice()).id, 'launch');
});

test('the steps: each waits until the player has done it, and the fog rises only in its own', () => {
  const st = practiceRun(), p = createPractice(), id = () => stepOf(p).id;
  const fresh = [{ type: 'land', fresh: true }], old = [{ type: 'land', fresh: false }];
  for (let i = 0; i < 400; i++) assert.equal(advance(p, st, i % 7 ? [] : old), false);
  assert.equal(id(), 'launch', 'no time limit, and a landing on the old rock is none');
  advance(p, st, fresh);
  assert.equal(id(), 'wind');
  advance(p, st, [{ type: 'launch', wound: false }]);
  assert.equal(id(), 'wind', 'a tap is no winding up');
  advance(p, st, [{ type: 'launch', wound: true }]);
  assert.equal(id(), 'chain');
  st.mult = 2;
  for (let i = 0; i < 3 * T.BEAT - 1; i++) advance(p, st, []);
  assert.equal(id(), 'chain', 'it stays two seconds, to be read');
  advance(p, st, []);
  assert.equal(id(), 'walls');
  for (let i = 0; i < 5 * T.BEAT - 1; i++) advance(p, st, []);
  assert.deepEqual([id(), st.opts.flood, st.flood.on], ['walls', false, false]);
  advance(p, st, []);
  assert.deepEqual([id(), st.opts.flood, st.flood.on], ['fog', true, true], 'now the fog rises');
  assert.ok(st.flood.y <= st.seeker.y + 60, 'from close below');
  advance(p, st, [{ type: 'geyser', free: true }]);
  assert.deepEqual([id(), st.opts.flood], ['geyser', false], 'and rests again once it has thrown him');
  for (let i = 0; i < 3 * T.BEAT; i++) advance(p, st, []);
  assert.equal(id(), 'string');
  assert.equal(advance(p, st, []), false);
  assert.equal(advance(p, st, [{ type: 'stage', stage: 2 }]), true, 'the string has shot him out: the practice is over');
});

test('other ways through the steps: climbing on without winding up, climbing away from the fog, the string at any time', () => {
  const lands = (n) => Array.from({ length: n }, () => [{ type: 'land', fresh: true }]);
  const a = practiceRun(), p = createPractice();
  for (const ev of lands(1)) advance(p, a, ev);
  for (const ev of lands(2)) advance(p, a, ev);
  assert.equal(stepOf(p).id, 'wind');
  advance(p, a, lands(1)[0]);
  assert.equal(stepOf(p).id, 'chain', 'three more rocks without winding up: on to the next step');
  a.mult = 1;
  for (let i = 0; i < 20 * T.BEAT; i++) advance(p, a, []);
  assert.equal(stepOf(p).id, 'chain', 'the chain waits for x2');
  a.mult = 2; advance(p, a, []);
  for (let i = 0; i < 5 * T.BEAT; i++) advance(p, a, []);
  assert.equal(stepOf(p).id, 'fog');
  for (let i = 0; i < 30 * T.BEAT; i++) advance(p, a, []);
  for (const ev of lands(2)) advance(p, a, ev);
  assert.equal(stepOf(p).id, 'fog', 'the fog takes its time, and two rocks are not enough');
  advance(p, a, lands(1)[0]);
  assert.deepEqual([stepOf(p).id, a.opts.flood], ['string', false], 'three rocks higher he has left the fog behind');
  const b = practiceRun(), q = createPractice();
  b.mode = 'tether';
  advance(q, b, []);
  assert.equal(stepOf(q).id, 'string', 'caught by the string in the first step: that is what the panel speaks of');
  const c = practiceRun(), r = createPractice();
  assert.equal(advance(r, c, [{ type: 'stage', stage: 2 }]), true);
});

test('nothing in the practice shaft costs a heart: the fog throws him back as often as it reaches him', () => {
  const st = practiceRun();
  let geysers = 0;
  for (let n = 0; n < 4; n++) {
    st.flood.y = st.seeker.y;
    for (let i = 0; i < 400; i++) for (const e of step(st, NONE)) { assert.notEqual(e.type, 'hurt'); if (e.type === 'geyser') { geysers++; assert.equal(e.free, true); } }
  }
  assert.ok(geysers >= 4);
  assert.deepEqual([st.hearts, st.mode !== 'dead'], [T.HEARTS, true]);
});

test('while the fog rests it stays 160 px below the highest point he has reached, and the bar of the stage is full at the string', () => {
  const st = practiceRun(), p = createPractice();
  st.maxM = 20;
  advance(p, st, []);
  assert.equal(st.flood.y, st.baseY - 20 * T.M + 160);
  st.maxM = 10;
  advance(p, st, []);
  assert.equal(st.flood.y, st.baseY - 20 * T.M + 160, 'it never sinks');
  const top = practiceRun(), g = top.gates[0];
  top.maxM = (top.baseY - g.y) / T.M;
  assert.equal(stageProgress(top), 1);
  top.maxM /= 2;
  assert.ok(Math.abs(stageProgress(top) - 0.5) < 1e-9);
  top.stageT = top.route / T.BONUS_PACE * T.TPS / 2;
  assert.ok(Math.abs(stageBonus(top).share - 0.5) < 1e-9, 'the time bonus of the shaft runs by its own length');
  const held = practiceRun(), q = createPractice();
  for (const id of ['launch', 'wind', 'chain']) {
    q.step = STEPS.findIndex((s) => s.id === id);
    held.stageT = 500;
    advance(q, held, []);
    assert.deepEqual([held.stageT, stageBonus(held).share], [0, 1], `${id}: it stays whole until its step speaks of it`);
  }
  q.step = STEPS.findIndex((s) => s.id === 'walls');
  held.stageT = 500;
  advance(q, held, []);
  assert.ok(held.stageT === 500 && stageBonus(held).share < 1, 'from then on it sinks');
});

test('the bot climbs the practice shaft to the string in under a minute and meets every step on the way', () => {
  const st = practiceRun(), p = createPractice(), seen = new Set(['launch']);
  let wait = -1, done = false;
  for (let i = 0; i < 60 * T.TPS && !done; i++) {
    let press = false;
    if (st.mode === 'ride') { if (wait < 0) wait = plan(st); press = wait === 0; wait--; } else wait = -1;
    done = advance(p, st, step(st, { press }));
    seen.add(stepOf(p).id);
  }
  assert.ok(done, 'the string has shot him out');
  assert.deepEqual([st.stage, st.hearts], [2, T.HEARTS]);
  for (const id of ['launch', 'wind', 'chain', 'string']) assert.ok(seen.has(id), `the step ${id} was shown`);
  for (const b of st.blocks) { const q = poseAt(b, st.clock); assert.ok(Number.isFinite(q.x + q.y)); }
});
