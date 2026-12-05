import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, step, enemyAt } from '../src/sim.js';
import { creatureAt, touching } from '../src/creatures.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
// A run with nothing in it but the start block, which does not turn; nothing more is generated.
function bare() {
  const st = createRun(1, { mercy: false, flood: false });
  st.blocks.length = 1; st.motes = []; st.gates = []; st.powerups = []; st.enemies = []; st.hazards = [];
  st.nextId = 2; st.gen.y = -Infinity; st.blocks[0].beats = 0;
  return st;
}
const run = (st, n) => { const all = []; for (let i = 0; i < n; i++) all.push(...step(st, null)); return all; };
// The seeker in free flight at a place, with a speed.
function aloft(st, x, y, vx = 0, vy = 0) { st.mode = 'fly'; Object.assign(st.seeker, { x, y, vx, vy, straight: 0, block: 0, from: 0, clear: true }); return st; }
const one = (st, kind, more = {}) => { const e = { id: 800, kind, y: -200, phase: 0, ...more }; st.enemies.push(e); return e; };

test('every kind has a biome, a first stage and says whether it costs a heart', () => {
  assert.deepEqual(Object.keys(T.CREATURES).slice(0, 6), ['bat', 'swarm', 'raven', 'jelly', 'moth', 'wisp']);
  for (const [kind, s] of Object.entries(T.CREATURES)) {
    assert.ok(Number.isInteger(s.biome) && s.biome >= -1 && s.biome <= 3, kind);
    assert.ok(s.from >= 2, `${kind}: stage 1 stays empty`);
    assert.equal(typeof s.hurts, 'boolean', kind);
  }
  assert.deepEqual(Object.entries(T.CREATURES).filter(([, s]) => !s.hurts).map(([k]) => k), ['moth', 'wisp', 'opi']);
  assert.equal(enemyAt, creatureAt);
});

test('where they are: those that cross go from wall to wall, a jelly rises and sinks at its place, moth and wisp keep theirs', () => {
  const lo = T.WALL + T.ENEMY_MARGIN, hi = T.VIEW_W - lo;
  for (const kind of ['bat', 'swarm', 'raven']) {
    const s = T.CREATURES[kind], e = { id: 1, kind, y: -100, phase: 0 }, oneWay = (hi - lo) / s.speed;
    near(creatureAt(e, 0).x, lo); near(creatureAt(e, oneWay).x, hi, 1e-6); near(creatureAt(e, 2 * oneWay).x, lo, 1e-6);
    let low = 0, high = 0;
    for (let c = 0; c < s.beats * T.BEAT; c++) { const dy = creatureAt(e, c).y + 100; low = Math.min(low, dy); high = Math.max(high, dy); }
    near(low, -s.wave, 0.05); near(high, s.wave, 0.05);
  }
  near(creatureAt({ id: 1, kind: 'raven', y: 0, phase: 0 }, T.TPS).x - lo, 40, 0.01);      // the raven: 40 px/s
  near(creatureAt({ id: 1, kind: 'swarm', y: 0, phase: 0 }, T.TPS).x - lo, 36, 0.01);      // the swarm: 36 px/s
  const j = { id: 2, kind: 'jelly', x: 60, y: -300, phase: 0 }, turn = T.CREATURES.jelly.beats * T.BEAT;
  assert.deepEqual([creatureAt(j, 0).x, creatureAt(j, 0).y], [60, -300]);
  near(creatureAt(j, turn / 4).y, -300 + T.CREATURES.jelly.rise, 1e-6);
  near(creatureAt(j, 3 * turn / 4).y, -300 - T.CREATURES.jelly.rise, 1e-6);
  near(creatureAt(j, turn).y, -300, 1e-6);
  for (const kind of ['moth', 'wisp']) for (const c of [0, 100, 999]) assert.deepEqual(creatureAt({ id: 3, kind, x: 70, y: -50 }, c), { x: 70, y: -50, right: true });
});

test('a swarm hits with every one of its bats, and between them there is room', () => {
  const e = { id: 1, kind: 'swarm', y: 0, phase: 0 }, p = { x: 90, y: 0, right: true };
  for (const [ox, oy] of T.CREATURES.swarm.flock) assert.equal(touching(e, p, 90 + ox, oy), 'body', `at the bat ${ox}/${oy}`);
  assert.equal(touching(e, p, 90, 0), null, 'in its middle');
  assert.equal(touching(e, p, 90 + 30, 0), null);
  const [ox, oy] = T.CREATURES.swarm.flock.at(-1);       // flying left it is mirrored: its last bat flies on the other side
  assert.equal(touching(e, { ...p, right: false }, 90 - ox, oy), 'body');
  assert.equal(touching(e, { ...p, right: false }, 90 + ox, oy), null);
  assert.equal(touching(e, p, 90 - ox, oy), null, 'and flying right no bat is there');
});

test('a hit by a creature names its kind', () => {
  const st = bare(); one(st, 'bat', { y: -24 });         // it comes at the height of the seeker on the start block
  let hurt = null;
  for (let i = 0; i < 600 && !hurt; i++) hurt = step(st, null).find((e) => e.type === 'hurt') || null;
  assert.deepEqual([hurt.cause, hurt.by, hurt.hearts], ['enemy', 'bat', 2]);
});

test('the bell of a jelly throws him back as a mushroom cap does: no heart, also while he is invulnerable', () => {
  for (const invuln of [0, 50]) {
    const st = aloft(bare(), 90, -216, 0, 2); one(st, 'jelly', { x: 90 });
    st.seeker.invuln = invuln;
    let ev = [];
    for (let i = 0; i < 20 && !ev.some((e) => e.type === 'bounce'); i++) ev = step(st, null);
    const b = ev.find((e) => e.type === 'bounce');
    assert.ok(b, 'he bounces off the bell');
    assert.equal(b.kind, 'jelly');
    assert.equal(st.hearts, 3);
    near(st.seeker.vy, -T.SPEED); near(st.seeker.vx, 0);         // straight down onto its middle: straight back up
    assert.equal(st.seeker.straight, T.STRAIGHT);
    assert.equal(run(st, 3).filter((e) => e.type === 'bounce').length, 0, 'once, not again while he leaves');
  }
  const leaving = aloft(bare(), 90, -205, 0, -1); one(leaving, 'jelly', { x: 90 });      // deep in the bell, on his way out of it
  assert.deepEqual(run(leaving, 2).filter((e) => e.type === 'bounce'), [], 'whoever is leaving it is let go');
  assert.ok(leaving.seeker.vy < 0);
  const side = aloft(bare(), 78, -201, 2.5, 0); one(side, 'jelly', { x: 90 });      // from the left, level with it: thrown back to the left
  let ev = [];
  for (let i = 0; i < 10 && !ev.some((e) => e.type === 'bounce'); i++) ev = step(side, null);
  assert.ok(side.seeker.vx < 0);
  const stands = bare(); one(stands, 'jelly', { x: 90, y: stands.seeker.y + 6 });      // its bell at a seeker who stands: nothing
  assert.deepEqual(run(stands, 2), []);
  assert.equal(stands.mode, 'ride');
});

test('the threads of a jelly cost a heart', () => {
  const st = aloft(bare(), 90, -191, 0, 0); one(st, 'jelly', { x: 90 });      // 9 px below the middle of its bell
  const ev = step(st, null), hurt = ev.find((e) => e.type === 'hurt');
  assert.deepEqual([hurt.cause, hurt.by], ['enemy', 'jelly']);
  assert.equal(st.hearts, 2);
  const beside = aloft(bare(), 90 + 12, -191, 0, 0); one(beside, 'jelly', { x: 90 });
  assert.deepEqual(step(beside, null).filter((e) => e.type === 'hurt'), []);
});

test('a moth eats the nearest light of its place every three beats, while the seeker is near; it cannot be touched', () => {
  const st = bare(), period = T.CREATURES.moth.beats * T.BEAT;
  const moth = one(st, 'moth', { x: 60, y: -100 });
  st.motes = [{ id: 10, x: 60, y: -130 }, { id: 11, x: 70, y: -104 }, { id: 12, x: 60, y: -100 - T.CREATURES.moth.reach - 2 }];
  assert.deepEqual(run(st, period - 1), []);
  const ev = run(st, 2);
  assert.deepEqual(ev, [{ type: 'eaten', x: 70, y: -104, by: 800 }], 'the nearest first');
  assert.deepEqual(run(st, period - 8), [], 'and then nothing for three beats');
  assert.equal(st.motes.length, 2);
  run(st, 8);
  assert.deepEqual(st.motes.map((m) => m.id), [12], 'then the next; what lies out of its reach stays');
  assert.deepEqual(run(st, 3 * period), []);
  aloft(st, 60, -100, 0, 0);                             // right in it
  assert.equal(touching(moth, creatureAt(moth, 0), 60, -100), null);
  assert.deepEqual(step(st, null).filter((e) => e.type === 'hurt' || e.type === 'bounce' || e.type === 'chill'), []);
  const far = bare(); one(far, 'moth', { x: 60, y: far.seeker.y - T.CREATURES.moth.wake - 5 });
  far.motes = [{ id: 10, x: 60, y: far.enemies[0].y }];
  run(far, 3 * period);
  assert.equal(far.motes.length, 1, 'out of sight it eats nothing');
});

test('a wisp takes chain and multiplier and nothing else, and is gone', () => {
  const st = aloft(bare(), 90, -200, 0, 0); one(st, 'wisp', { x: 92 });
  Object.assign(st, { chain: 9, mult: 3 }); st.fx.shell = true;
  const ev = step(st, null);
  assert.deepEqual(ev, [{ type: 'chill', x: 92, y: -200 }]);
  assert.deepEqual([st.chain, st.mult, st.hearts, st.seeker.invuln, st.fx.shell, st.enemies.length], [0, 1, 3, 0, true, 0]);
  assert.equal(st.mode, 'fly');
  const past = aloft(bare(), 90, -200, 0, 0); one(past, 'wisp', { x: 90 + T.R + T.CREATURES.wisp.r + 1 });
  Object.assign(past, { chain: 9, mult: 3 });
  step(past, null);
  assert.deepEqual([past.chain, past.mult, past.enemies.length], [9, 3, 1], 'a pixel past it nothing happens');
  const shot = aloft(bare(), 90, -200, 0, 0); one(shot, 'wisp', { x: 90 }); shot.mode = 'cata'; shot.cata = 10; shot.chain = 5;
  step(shot, null);
  assert.equal(shot.chain, 5, 'not in the catapult');
});

test('Stillness slows every creature with the world clock', () => {
  const st = bare(); const j = one(st, 'jelly', { x: 20, y: -400 });
  st.fx.still = T.STILL_TICKS;
  run(st, 64);
  near(st.clock, 64 * T.STILL_RATE);
  near(creatureAt(j, st.clock).y, creatureAt(j, 32).y);
});

test('a moth never eats a light that shows the way to a power-up', () => {
  const st = bare(), period = T.CREATURES.moth.beats * T.BEAT;
  one(st, 'moth', { x: 60, y: -100 });
  st.motes = [{ id: 10, x: 61, y: -101, way: true }, { id: 11, x: 80, y: -120 }];
  run(st, period + 1);
  assert.deepEqual(st.motes.map((m) => m.id), [10], 'the light of the way stays though it is nearer');
  run(st, 2 * period);
  assert.deepEqual(st.motes.map((m) => m.id), [10]);
});
