import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, step, poseAt } from '../src/sim.js';
import { extend, radius, stringY, wreathFits, FORMS, DRY, PIECES } from '../src/gen.js';
import { ridePos } from '../src/geom.js';
import { difficulty, pool, stageLen, stageBase, stageAt, stageRoute, isLight, lightTop, biomeOf } from '../src/stages.js';

// centre to centre: surely inside the straight part of a flight, from any block
const REACH = 118;

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
// The free room between two blocks: the circles they sweep while they turn, carried along their
// rails (a rail is a track across or along the shaft, not a circle).
function track(b) {
  const half = b.rail ? b.rail.len / 2 : 0, [dx, dy] = b.rail && b.rail.ax === 'x' ? [half, 0] : [0, half];
  return [{ x: b.x - dx, y: b.y - dy }, { x: b.x + dx, y: b.y + dy }];
}
function trackDist([a0, a1], [b0, b1]) {
  const pt = (q, s0, s1) => { const vx = s1.x - s0.x, vy = s1.y - s0.y, l = vx * vx + vy * vy, t = l ? Math.max(0, Math.min(1, ((q.x - s0.x) * vx + (q.y - s0.y) * vy) / l)) : 0; return Math.hypot(q.x - s0.x - t * vx, q.y - s0.y - t * vy); };
  return Math.min(pt(a0, b0, b1), pt(a1, b0, b1), pt(b0, a0, a1), pt(b1, a0, a1));
}
const BRITTLE = ['ice', 'bomb'];      // what may be gone when the seeker comes back down
const room = (a, b) => trackDist(track(a), track(b)) - Math.hypot(a.w, a.h) / 2 - Math.hypot(b.w, b.h) / 2;

// The winged rocks wander through everything: they are kept apart (st.flyers), and what these
// tests say holds for the rocks that stand where they were put.
function grounded(st) {
  st.flyers = [...(st.flyers || []), ...st.blocks.filter((b) => b.fly)];
  st.blocks = st.blocks.filter((b) => !b.fly);
  return st;
}

test('winged rocks: none before stage 3, then about one in a stage, in the middle of the shaft, each with a flight of its own', () => {
  let n = 0, stages = 0;
  const seen = new Set();
  for (const seed of SEEDS) {
    const st = createRun(seed, { flood: false });
    st.seeker.y = -stageBase(11);
    extend(st);
    const flyers = st.blocks.filter((b) => b.fly);
    for (const b of flyers) {
      assert.ok(b.stage >= T.FLYER_STAGE && -b.y >= stageBase(T.FLYER_STAGE), `seed ${seed}: none before stage ${T.FLYER_STAGE}`);
      for (let stage = 2; stage <= 11; stage++) if (isLight(stage)) assert.ok(b.y > -stageBase(stage) || b.y < lightTop(stage), `seed ${seed}: none in the shaft of light of stage ${stage}, which is calm`);
      assert.deepEqual([b.kind, b.x, b.w, b.beats, b.route, b.gift], ['rock', T.VIEW_W / 2, T.FLYER_SIZE, T.FLYER_TURN, false, null]);
      for (const [beats, base] of [[b.fly.bx, T.FLYER_BEATS[0]], [b.fly.by, T.FLYER_BEATS[1]]]) beats.forEach((v, i) => assert.ok(v > 0.87 * base[i] && v < 1.15 * base[i]));
      seen.add(JSON.stringify(b.fly));
    }
    for (let i = 1; i < flyers.length; i++) assert.ok(Math.abs(flyers[i].y - flyers[i - 1].y) > 0.6 * stageRoute(T.FLYER_STAGE), `seed ${seed}: two close together`);
    n += flyers.filter((b) => b.stage <= 10).length; stages += 8;      // stages 3 to 10
  }
  assert.equal(seen.size, [...seen].length);
  assert.ok(seen.size >= n, 'no two fly alike');
  assert.ok(n / stages > 0.7 && n / stages < 1.4, `${(n / stages).toFixed(2)} in a stage`);
});

// The world of a seed up to the end of stage 5, without its winged rocks.
const worlds = new Map();
function world(seed) {
  if (!worlds.has(seed)) {
    const st = createRun(seed, { flood: false });
    st.seeker.y = -stageBase(6);
    extend(st); grounded(st);
    worlds.set(seed, st);
  }
  return worlds.get(seed);
}

test('the world is ready well above the seeker', () => {
  const st = createRun(1);
  assert.ok(Math.min(...st.blocks.map((b) => b.y)) <= st.seeker.y - T.GEN_AHEAD);
});

test('same seed, same world', () => {
  const make = (seed) => { const st = createRun(seed); st.seeker.y = -4000; extend(st); grounded(st); return JSON.stringify(st); };
  assert.equal(make(4), make(4));
  assert.notEqual(make(4), make(5));
});

test('route: higher, in reach and clear, stage by stage', () => {
  for (const seed of SEEDS) {
    const route = world(seed).blocks.filter((b) => b.route);
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i];
      if (a.stage !== b.stage) continue;                 // the catapult bridges this gap
      const d = dist(a, b), where = `seed ${seed} block ${b.id} stage ${b.stage}`;
      assert.ok(b.y < a.y, `${where}: not higher`);
      assert.ok(d <= (DRY[b.form] ? 130 : PIECES[b.form] ? 142 : difficulty(b.stage).gapMax) + 1e-9, `${where}: too far, ${d}`);      // a dry stretch and a piece have longer hops
      const built = (a.form && b.form) || BRITTLE.includes(a.kind) || BRITTLE.includes(b.kind);      // formations are built by hand, and around ice and bombs the hops are as short as can be
      assert.ok(room(a, b) >= (built ? T.FORM_CLEAR : T.GAP_CLEAR) - 1e-9, `${where}: too close, ${d}`);
    }
  }
});

test('all blocks keep clear of each other and of the walls', () => {
  for (const seed of [...SEEDS, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]) {      // up to stage 9
    const blocks = formations(seed).st.blocks;
    for (let i = 0; i < blocks.length; i++) {
      const a = blocks[i];
      const reach = a.beats ? radius(a) : a.w / 2 + (a.rail ? a.rail.len / 2 : 0);      // what does not turn reaches only as far as it is wide
      if (a.kind !== 'cap') assert.ok(a.x - reach >= T.WALL - 1e-6 && a.x + reach <= T.VIEW_W - T.WALL + 1e-6, `seed ${seed} block ${a.id} in the wall`);
      for (let j = i + 1; j < blocks.length; j++) {
        const b = blocks[j];
        if (Math.abs(a.y - b.y) > 140) continue;
        if (a.kind === 'bumper' && b.kind === 'bumper' && a.form === b.form) continue;      // the bars of a piece: their own test
        const built = (a.form && b.form) || ((BRITTLE.includes(a.kind) || BRITTLE.includes(b.kind)) && a.route && b.route);      // a formation is built by hand, and around ice and bombs the hops are as short as can be
        assert.ok(room(a, b) >= (built ? T.FORM_CLEAR : T.GAP_CLEAR) - 1e-6, `seed ${seed}: blocks ${a.id} and ${b.id} too close`);
      }
    }
  }
});

test('no element before its level, and every element turns up', () => {
  const seen = new Set();
  for (const seed of SEEDS) {
    for (const b of world(seed).blocks) {
      // the level of the block: its stage and the share of the stage's way below it; a block's rail may carry it a little lower
      const level = b.stage + Math.max(0, Math.min(0.999, (-stageBase(b.stage) - b.y) / stageRoute(b.stage)));
      const allowed = pool(level), where = `seed ${seed} block ${b.id} stage ${b.stage} level ${level.toFixed(2)}`;
      if (b.rail) { seen.add('rail'); assert.ok(allowed.includes('rail'), `${where}: rail`); }
      if (b.spikes) { seen.add('spike'); assert.ok(allowed.includes('spike'), `${where}: spikes`); }
      if (b.kind !== 'rock') { seen.add(b.kind); assert.ok(allowed.includes(b.kind), `${where}: ${b.kind}`); }
    }
  }
  assert.deepEqual([...seen].sort(), ['bomb', 'bumper', 'cap', 'ice', 'plate', 'rail', 'spike']);
});

test('spiked blocks have one or two spiked sides, never more', () => {
  for (const seed of SEEDS) {
    for (const b of world(seed).blocks) {
      if (!b.spikes) continue;
      const n = b.spikes.filter(Boolean).length;
      assert.ok(n === 1 || n === 2, `seed ${seed} block ${b.id}: ${n} spiked sides`);
    }
  }
});

test('ice: never twice in a row, one turn per 2 beats, and the route survives without it (outside the ice stair)', () => {
  for (const seed of SEEDS) {
    const route = world(seed).blocks.filter((b) => b.route);
    for (let i = 1; i + 1 < route.length; i++) {
      const before = route[i - 1], ice = route[i], after = route[i + 1];
      if (ice.kind !== 'ice' || ice.form === 'stair') continue;
      const where = `seed ${seed} ice block ${ice.id}`;
      assert.equal(ice.beats, T.ICE_TURN, where);
      assert.equal(after.kind, 'rock', `${where}: followed by ${after.kind}`);
      assert.ok(!after.rail && !after.spikes, `${where}: followed by a special block`);
      assert.ok(dist(before, after) <= REACH, `${where}: no way around, ${dist(before, after)}`);
    }
  }
});

test('bombs: from stage 5 on, two or three in a stage, on the free route only; never two in a row, a plain rock after one, and the route survives without it', () => {
  const per = [];
  for (const seed of [...SEEDS, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]) {      // up to stage 9
    const st = formations(seed).st, route = st.blocks.filter((b) => b.route);
    for (let n = 5; n <= 9; n++) per.push(route.filter((b) => b.stage === n && b.kind === 'bomb').length);
    for (let i = 1; i + 1 < route.length; i++) {
      const before = route[i - 1], bomb = route[i], after = route[i + 1];
      if (bomb.kind !== 'bomb') continue;
      const where = `seed ${seed} bomb ${bomb.id} in stage ${bomb.stage}`;
      assert.ok(bomb.stage >= 5, where);
      assert.deepEqual([bomb.w, bomb.beats, bomb.fuse, !!bomb.rail, !!bomb.spikes, !!bomb.form, !!bomb.light, bomb.gift], [T.BOMB_SIZE, T.BOMB_TURN, -1, false, false, false, false, null], where);
      assert.ok(!BRITTLE.includes(before.kind), `${where}: after ${before.kind}`);
      assert.ok(after.kind === 'rock' && !after.rail && !after.spikes, `${where}: followed by ${after.kind}`);
      assert.ok(dist(before, after) <= REACH, `${where}: no way around, ${dist(before, after)}`);
      assert.ok(before.y - stringY(bomb.stage) - T.GATE_NEAR[0] > T.ICE_ROOM, `${where}: too close below the string`);      // as for ice: the room above the rock before it
    }
    assert.equal(st.blocks.some((b) => b.kind === 'bomb' && !b.route), false, `seed ${seed}: a bomb beside the route`);
  }
  const mean = per.reduce((s, n) => s + n, 0) / per.length;
  assert.ok(mean >= 2 && mean <= 3, `bombs in a stage: ${mean.toFixed(2)} on average (${per.join(' ')})`);
  assert.ok(per.filter((n) => n === 0).length <= per.length / 10, `stages without a bomb: ${per.filter((n) => n === 0).length} of ${per.length}`);
});

test('stage end: last block below the string, free approach, first block of the next stage in the middle', () => {
  for (const seed of SEEDS) {
    const st = world(seed);
    for (let n = 1; n <= 4; n++) {
      const g = st.gates.find((q) => q.stage === n), where = `seed ${seed} stage ${n}`;
      assert.equal(g.y, stringY(n), where);
      assert.equal(g.y, -stageBase(n + 1) + T.FIRST_ABOVE, where);
      const mine = st.blocks.filter((b) => b.stage === n), last = mine.filter((b) => b.route).at(-1);
      assert.ok(last.y >= g.y + T.GATE_NEAR[0] - 1e-9 && last.y <= g.y + T.GATE_NEAR[1] + 1e-9, `${where}: last block at ${last.y - g.y}`);
      assert.ok(!last.rail && !last.spikes && last.kind === 'rock', `${where}: last block is special`);
      for (const b of mine) assert.ok(b.y - radius(b) > g.y + T.R, `${where}: block ${b.id} reaches the string`);
      const first = st.blocks.find((b) => b.id === g.first);
      assert.deepEqual([first.x, first.y, first.stage, first.w], [T.VIEW_W / 2, -stageBase(n + 1), n + 1, T.START_SIZE], where);
      const between = st.blocks.filter((b) => b !== first && b.y < g.y && b.y + radius(b) > first.y + 20 && Math.abs(b.x - first.x) < radius(b) + T.R);
      assert.deepEqual(between.map((b) => b.id), [], `${where}: something in the catapult's way`);
    }
  }
});

test('points of light lie between the blocks, not inside them', () => {
  for (const seed of SEEDS) {
    const st = world(seed);
    assert.ok(st.motes.length > 200, `seed ${seed}: only ${st.motes.length} points`);
    for (const m of st.motes) {
      assert.ok(m.x > T.WALL && m.x < T.VIEW_W - T.WALL);
      for (const b of st.blocks) if (Math.abs(b.y - m.y) < 60) assert.ok(dist(b, m) > radius(b), `seed ${seed}: point ${m.id} inside block ${b.id}`);
    }
  }
});

// Every power-up of a world, lowest first: those that sit on a block of their own and the few that float.
const gifts = (st) => [...st.blocks.filter((b) => b.gift).map((b) => ({ id: b.id, x: b.x, y: b.y, kind: b.gift, block: b })), ...st.powerups]
  .sort((p, q) => q.y - p.y);

test('a power-up comes about every 60 to 90 m, and all six kinds turn up', () => {
  const kinds = new Set();
  for (const seed of SEEDS) {
    const st = world(seed), ps = gifts(st);
    assert.ok(ps.length >= 8, `seed ${seed}: only ${ps.length} power-ups in five stages`);      // 900 m, less five catapults
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      kinds.add(p.kind);
      assert.ok(T.POWERS.includes(p.kind));
      if (!p.block) for (const b of st.blocks) if (Math.abs(b.y - p.y) < 60) assert.ok(dist(b, p) > Math.hypot(b.w, b.h) / 2, `seed ${seed}: power-up ${p.id} inside block ${b.id}`);
      if (i === 0) continue;
      const gap = ps[i - 1].y - p.y;
      // a stage end adds the empty stretch of the catapult; a block beside the route may lie a little higher or lower than the place on it
      // … and one that waits for a place at a wall comes a few stretches later
      assert.ok(gap > T.POWER_GAP[0] - 120 - 2 * T.GIFT_FAR[1] && gap < T.POWER_GAP[1] + 700 + 2 * T.GIFT_FAR[1] + 3 * T.BANK_TRIES * 130, `seed ${seed}: gap of ${gap} px before power-up ${p.id}`);
    }
  }
  assert.equal(kinds.size, T.POWERS.length);
});

test('a power-up beside the route sits on a rock of its own: a plain slow rock, near the route or far from it, clear of everything', () => {
  let onBlocks = 0, floating = 0;
  for (const seed of SEEDS) {
    const st = world(seed), route = st.blocks.filter((b) => b.route);
    floating += st.powerups.filter((p) => !p.wall).length;
    for (const b of st.blocks.filter((q) => q.gift)) {
      const where = `seed ${seed} block ${b.id}`;
      onBlocks++;
      assert.deepEqual([b.kind, b.w, b.h, b.route, b.rail, b.spikes], ['rock', T.GIFT_SIZE, T.GIFT_SIZE, false, null, null], where);
      assert.ok(b.beats === 8 || b.beats === 4, `${where}: turns in ${b.beats} beats`);
      const ds = route.filter((q) => q.stage === b.stage).map((q) => dist(q, b)), near = Math.min(...ds);
      if (b.far) {
        assert.ok(ds.some((d) => d >= T.GIFT_FAR[0] - 1e-9 && d <= T.GIFT_FAR[1] + 1e-9), `${where}: no route block ${T.GIFT_FAR} px away`);
        assert.ok(near >= 50, `${where}: only ${near.toFixed(0)} px from the route`);
      } else assert.ok(near <= T.GIFT_REACH + 1e-9, `${where}: ${near} px from the nearest route block`);
      assert.ok(Math.min(...ds.filter((d) => d >= (b.far ? T.GIFT_FAR[0] - 1e-9 : 0))) <= REACH, `${where}: inside the straight part of a flight`);
      for (const q of st.blocks) if (q !== b) assert.ok(dist(q, b) >= radius(q) + radius(b) + T.GAP_CLEAR - 1e-9, `${where}: too close to block ${q.id}`);
      assert.ok(b.x - radius(b) >= T.WALL + 2 - 1e-9 && b.x + radius(b) <= T.VIEW_W - T.WALL - 2 + 1e-9, `${where}: it reaches into a wall`);
    }
  }
  assert.ok(onBlocks > 60, `${onBlocks} power-ups on blocks in twelve worlds`);
  assert.ok(floating <= onBlocks / 4, `${floating} float on the route for want of room, ${onBlocks} sit on blocks`);      // (plan 37: with the pieces a few more)      // one that waited for the end of a formation or a shaft of light finds room less often
});

// The power-ups of the twelve worlds up to the end of stage 9, by where they were put.
const MANY = Array.from({ length: 36 }, (_, i) => i + 1);
function places(seeds = SEEDS) {
  const out = { near: [], far: [], wall: [], float: [] };
  for (const seed of seeds) {
    const { st } = formations(seed);
    for (const b of st.blocks) if (b.gift) out[b.far ? 'far' : 'near'].push({ st, seed, kind: b.gift, block: b, x: b.x, y: b.y });
    for (const q of st.powerups) out[q.wall ? 'wall' : 'float'].push({ st, seed, kind: q.kind, x: q.x, y: q.y, id: q.id });
  }
  return out;
}

test('a power-up is put near the route, far from it or at a wall: about 40, 30 and 25 in a hundred; a heart is hardly ever near', () => {
  assert.deepEqual([T.P_GIFT, T.GIFT_FAR, T.BANK_MIN, T.BANK_MAX, T.BANK_OFF, T.BANK_TRIES], [[0.17, 0.3], [96, 118], 84, 132, 12, 6]);      // plan 37: with the pieces there is less plain route, more are sent to a wall
  const pl = places(), all = pl.near.length + pl.far.length + pl.wall.length + pl.float.length, share = (k) => pl[k].length / all;
  assert.ok(all > 180, `${all} power-ups`);
  assert.ok(share('near') > 0.25 && share('near') < 0.5, `near: ${share('near').toFixed(2)}`);      // plan 39: around a bomb the hops are short and a near place finds room less often (over 100 shafts 33 in a hundred)
  assert.ok(share('far') > 0.22 && share('far') < 0.4, `far: ${share('far').toFixed(2)}`);
  assert.ok(share('wall') > 0.17 && share('wall') < 0.35, `at a wall: ${share('wall').toFixed(2)}`);
  assert.ok(share('float') < 0.14, `floating on the route for want of room: ${share('float').toFixed(2)}`);      // plan 37: more of the route is built, a few more wait too long
  const hearts = Object.fromEntries(Object.entries(pl).map(([k, v]) => [k, v.filter((q) => q.kind === 'heart').length]));
  assert.ok(hearts.near + hearts.float <= 1 && hearts.far > 5 && hearts.wall >= 1, `hearts: ${JSON.stringify(hearts)}`);
});

test('far from the route: a trail of light leads to the rock, and from stage 3 on a bat guards some of them just above it', () => {
  const pl = places();
  let guarded = 0, could = 0;
  for (const g of pl.far) {
    const { st, block: b } = g, where = `seed ${g.seed} block ${b.id}`;
    // the route block it is reached from: the one its trail begins at
    const from = st.blocks.filter((q) => q.route && q.stage === b.stage && dist(q, b) >= T.GIFT_FAR[0] - 1e-9 && dist(q, b) <= T.GIFT_FAR[1] + 1e-9);
    const on = (q) => st.motes.filter((m) => { const t = ((m.x - q.x) * (b.x - q.x) + (m.y - q.y) * (b.y - q.y)) / dist(q, b) ** 2; return t > 0 && t < 1 && Math.hypot(m.x - q.x - t * (b.x - q.x), m.y - q.y - t * (b.y - q.y)) < 0.01; }).length;
    assert.ok(Math.max(...from.map(on)) >= 3, `${where}: ${from.map(on)} points of light on the way to it`);
    const guards = st.enemies.filter((e) => e.guard && Math.abs(e.y - (b.y - T.GUARD_ABOVE)) < 1e-9);
    if (b.stage >= T.ENEMY_STAGE) { could++; guarded += guards.length ? 1 : 0; } else assert.equal(guards.length, 0, `${where}: a guard before the enemies are known`);
    assert.ok(guards.length <= 1 && guards.every((e) => e.kind === 'bat'), where);
  }
  assert.deepEqual([T.P_GUARD, T.GUARD_ABOVE], [0.4, 26]);
  assert.ok(guarded / could > 0.25 && guarded / could < 0.55, `${guarded} of ${could} far rocks are guarded`);
  const seeds = [...SEEDS, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24], far = places(seeds).far;      // up to stage 9; in seed 20 a guard would have to leave its rock for a piece
  for (const seed of seeds) for (const e of formations(seed).st.enemies) if (e.guard) assert.ok(far.some((g) => g.seed === seed && Math.abs(e.y - (g.y - T.GUARD_ABOVE)) < 1e-9), `seed ${seed}: a guard without a rock`);
});

// The way by the wall that leads through a power-up at a wall: from the route block below it
// to the wall and on to the next route block.
function bankOf(g) {
  const route = g.st.blocks.filter((q) => q.route).sort((p, q) => q.y - p.y), lo = T.WALL + T.R, hi = T.VIEW_W - T.WALL - T.R;
  for (let i = 0; i + 1 < route.length; i++) {
    const b = route[i], c = route[i + 1];
    if (b.stage !== c.stage) continue;
    for (const side of [0, 1]) {
      const wx = side ? hi : lo, db = Math.abs(b.x - wx), dc = Math.abs(c.x - wx), m = { x: wx, y: b.y + (c.y - b.y) * db / (db + dc) }, out = Math.hypot(c.x - m.x, c.y - m.y);
      const px = m.x + (c.x - m.x) / out * T.BANK_OFF, py = m.y + (c.y - m.y) / out * T.BANK_OFF;
      if (Math.hypot(px - g.x, py - g.y) < 0.01) return { b, c, m, side, len: Math.hypot(db + dc, b.y - c.y) };
    }
  }
  return null;
}
const segD = (q, a, b) => { const vx = b.x - a.x, vy = b.y - a.y, t = Math.max(0, Math.min(1, ((q.x - a.x) * vx + (q.y - a.y) * vy) / (vx * vx + vy * vy))); return Math.hypot(q.x - a.x - t * vx, q.y - a.y - t * vy); };

test('at a wall: the power-up floats where a flight from one route block to the next by way of the wall leaves the wall, and that way is free', () => {
  const pl = places(MANY);
  assert.ok(pl.wall.length > 120);
  for (const g of pl.wall) {
    const way = bankOf(g), where = `seed ${g.seed} power-up ${g.id} at ${Math.round(g.x)}/${Math.round(g.y)}`;
    assert.ok(way, `${where}: on no way by a wall`);
    const { b, c, m, side } = way;
    assert.ok(way.len >= T.BANK_MIN - 1e-9 && way.len <= T.BANK_MAX + 1e-9, `${where}: a way of ${way.len.toFixed(0)} px`);
    assert.ok(way.len - 14 <= T.STRAIGHT * T.SPEED, `${where}: straight all along`);
    assert.ok(Math.abs(g.x - m.x) <= T.BANK_OFF && Math.abs(g.x - m.x) > 2, `${where}: ${Math.abs(g.x - m.x).toFixed(1)} px from the wall`);
    for (const q of g.st.blocks) if (q !== b && q !== c && Math.abs(q.y - m.y) < 220) assert.ok(Math.min(segD(q, b, m), segD(q, m, c)) >= radius(q) + T.R + 4 - 1e-9, `${where}: block ${q.id} stands in the way`);
    for (const z of g.st.hazards) if (z.side === side) assert.ok(Math.abs(z.y - m.y) >= T.BANK_CLEAR + z.h / 2 - 1e-9, `${where}: a growth ${Math.abs(z.y - m.y).toFixed(1)} px from where the flight meets the wall`);
    // a trail of light along both legs, and none along the straight line between the two rocks
    const on = (a, e) => g.st.motes.filter((q) => segD(q, a, e) < 0.01).length;
    assert.ok(on(b, m) + on(m, c) >= 3, `${where}: ${on(b, m)} and ${on(m, c)} points of light on the way`);
    assert.equal(g.st.motes.filter((q) => segD(q, b, c) < 12 && segD(q, b, m) > 12 && segD(q, m, c) > 12).length, 0, `${where}: points of light on the straight line too`);
  }
});

test('a flight along that way takes the power-up and lands on the next route block', () => {
  const pl = places();
  let took = 0, landed = 0, lands = 0;
  for (const g of pl.wall) {
    const { b, c, m } = bankOf(g), st = structuredClone(g.st), k = st.seeker, d = Math.hypot(m.x - b.x, m.y - b.y), ux = (m.x - b.x) / d, uy = (m.y - b.y) / d, off = radius(b) + T.R + 1;
    st.opts = { flood: false, mercy: false, safe: false }; st.hearts = 99; st.hazards = []; st.enemies = [];      // only the way itself is tried
    for (const q of st.gates) if (q.y > b.y) q.open = true;      // he has passed the strings below
    st.stage = b.stage;
    k.x = b.x + ux * off; k.y = b.y + uy * off; k.vx = ux * T.SPEED; k.vy = uy * T.SPEED;
    k.straight = T.STRAIGHT - Math.ceil((off - b.w / 2 - T.R) / T.SPEED); k.block = 0; k.from = b.id; k.clear = true; k.invuln = 0;
    st.mode = 'fly';
    let got = false;
    for (let i = 0; i < 200 && st.mode === 'fly'; i++) for (const e of step(st, { press: false })) if (e.type === 'powerup' && e.kind === g.kind) got = true;
    took += got ? 1 : 0;
    if (g.kind === 'surge') continue;                   // that one hurls him up the shaft at once
    lands++;
    landed += st.mode === 'ride' && k.block === c.id ? 1 : 0;
  }
  assert.ok(took >= 0.95 * pl.wall.length, `${took} of ${pl.wall.length} flights take the power-up`);
  assert.ok(lands > 20 && landed >= 0.95 * lands, `${landed} of ${lands} land on the next route block`);
});

test('a wreath of light lies around some plain side rocks with room for it, just outside the circle the rock sweeps', () => {
  let wreaths = 0, plain = 0;
  for (const seed of SEEDS) {
    const st = world(seed);
    for (const b of st.blocks) {
      if (b.route || b.kind !== 'rock' || b.gift) continue;
      const ring = st.motes.filter((m) => Math.abs(dist(m, b) - (radius(b) + T.MOTE_R + 1)) < 1e-6);
      if (!b.spikes && wreathFits(b)) plain++;
      if (!ring.length) continue;
      wreaths++;
      assert.ok(wreathFits(b), `seed ${seed} block ${b.id}: its wreath would reach into a wall`);
      assert.equal(ring.length, T.WREATH, `seed ${seed} block ${b.id}: ${ring.length} points`);
      assert.equal(b.spikes, null, `seed ${seed} block ${b.id}: a wreath around spikes`);
    }
  }
  const share = wreaths / plain;
  assert.ok(share > T.P_WREATH - 0.12 && share < T.P_WREATH + 0.12, `${wreaths} of ${plain} plain side rocks with room have a wreath`);
});

test('hearts are rare: the first after about 500 m, then one in 620 to 820 m', () => {
  for (const seed of SEEDS) {
    const st = createRun(seed, { flood: false });
    st.seeker.y = -stageBase(10);
    extend(st); grounded(st);
    // where the hearts lie, in px above the start
    const hearts = gifts(st).filter((p) => p.kind === 'heart').map((p) => -p.y);
    assert.ok(hearts.length >= 2 && hearts.length <= 4, `seed ${seed}: ${hearts.length} hearts in nine stages`);
    assert.ok(hearts[0] > T.HEART_FIRST[0] - T.GIFT_FAR[1] && hearts[0] < T.HEART_FIRST[1] + 2200, `seed ${seed}: first heart at ${hearts[0]}`);      // it may wait for a hard place
    for (let i = 1; i < hearts.length; i++) {
      const gap = hearts[i] - hearts[i - 1];
      assert.ok(gap > T.HEART_GAP[0] - 2 * T.GIFT_FAR[1] - 2200 && gap < T.HEART_GAP[1] + 2400, `seed ${seed}: ${gap} px between two hearts`);
    }
    assert.ok(gifts(st).length >= 6 * hearts.length, `seed ${seed}: ${hearts.length} of ${gifts(st).length} power-ups are hearts`);      // formations and shafts of light let a power-up wait (plan 39: one seed has 3 in 20)
  }
});

test('the second random stream leaves the blocks of a seed as they are', () => {
  const st = createRun(7, { flood: false });
  st.seeker.y = -stageBase(3);
  extend(st); grounded(st);
  const route = st.blocks.filter((b) => b.route).slice(0, 6).map((b) => [Math.round(b.x * 1000), Math.round(b.y * 1000), b.w]);
  assert.deepEqual(route, [[90000, 0, 30], [92640, -70727, 18], [58723, -120448, 18], [24728, -187376, 18], [24728, -249459, 18], [28971, -310809, 24]]);      // since plan 36
});

// Nine stages of a seed, with everything that lives in them.
function living(seed) {
  const st = createRun(seed, { flood: false });
  st.seeker.y = -stageBase(10);
  extend(st); grounded(st);
  return st;
}
const stageOfIt = (e) => stageAt(-e.y);

// Those that cost a heart and come in a place of their own turn: the ones that cross the
// shaft, and the ones that lurk where one of those would have crossed.
const slotted = (st) => st.enemies.filter((e) => !e.guard && T.CREATURES[e.kind].hurts && !T.CREATURES[e.kind].own);

test('creatures that cost a heart come from stage 3 on, denser later; those that cross keep their distance and stay clear of stage ends and first blocks', () => {
  for (const seed of SEEDS) {
    const st = living(seed), all = slotted(st);            // the guards of far power-ups come on top (their own test)
    const es = all.filter((e) => T.CREATURES[e.kind].cross).sort((a, b) => b.y - a.y);
    assert.ok(all.length >= 32 && all.length <= 75, `seed ${seed}: ${all.length} of them in nine stages`);
    for (let i = 0; i < es.length; i++) {
      const e = es[i], n = stageOfIt(e), where = `seed ${seed} ${e.kind} ${e.id} at ${e.y}`;
      assert.ok(-e.y >= stageBase(T.ENEMY_STAGE) + T.ENEMY_INTO * stageRoute(T.ENEMY_STAGE), `${where}: before stage ${T.ENEMY_STAGE}`);
      assert.ok(e.phase >= 0 && e.phase < 2 && e.x === undefined, where);
      if (i) assert.ok(es[i - 1].y - e.y >= 200, `${where}: only ${es[i - 1].y - e.y} px above the one before`);
      assert.ok(e.y >= stringY(n) + T.ENEMY_CLEAR - 1e-9, `${where}: too near the end of stage ${n}`);
      assert.ok(e.y <= -stageBase(n) - T.ENEMY_CLEAR + 1e-9, `${where}: too near the first block of stage ${n}`);
      if (e.kind === 'hawk') assert.deepEqual([e.t0, e.off], [-1, 0], where);
    }
    const count = (n) => all.filter((e) => stageOfIt(e) === n).length;
    assert.ok(count(3) >= 2 && count(3) <= 6, `seed ${seed}: ${count(3)} in stage 3`);            // about one in 480 px
    assert.ok(count(8) >= 6 && count(8) <= 12, `seed ${seed}: ${count(8)} in stage 8`);           // about one in 290 px
  }
});

test('every creature lives in its biome and not before its stage; stage 1 is empty; every kind turns up', () => {
  const kinds = new Set();
  for (const seed of SEEDS) {
    const st = living(seed);
    for (const e of st.enemies) {
      const s = T.CREATURES[e.kind], n = stageOfIt(e), where = `seed ${seed} ${e.kind} ${e.id} in stage ${n}`;
      kinds.add(e.kind);
      assert.ok(n >= 2, `${where}: stage 1 stays empty`);
      if (e.guard) { assert.equal(e.kind, 'bat', where); continue; }      // the guard of a far power-up is a bat wherever it is
      assert.ok(s.biome < 0 || s.biome === biomeOf(n), `${where}: not its biome`);
      assert.ok(n >= s.from, `${where}: before its stage`);
    }
  }
  assert.deepEqual([...kinds].sort(), Object.keys(T.CREATURES).filter((k) => !T.CREATURES[k].fog).sort());      // those of the fog are not put anywhere: they come with the flood
});

test('a stage shows at most two kinds of its biome that cost a heart, and the bat on top; over many shafts every kind turns up in the stages it may', () => {
  let bats = 0, all = 0;
  for (const seed of SEEDS) {
    const st = living(seed), es = slotted(st);
    for (let n = 3; n <= 9; n++) {
      const here = es.filter((e) => stageOfIt(e) === n), others = new Set(here.filter((e) => e.kind !== 'bat').map((e) => e.kind));
      assert.ok(others.size <= T.CAST, `seed ${seed} stage ${n}: ${[...others]}`);
      if (others.size) { all += here.length; bats += here.filter((e) => e.kind === 'bat').length; }
    }
  }
  // a third of the places are its own, and it takes those where one that lurks finds no rock or wall
  assert.ok(bats / all > 0.3 && bats / all < 0.65, `the bat has ${(100 * bats / all).toFixed(0)} % of the places where it shares them`);
});

test('those that keep to a place: once or twice a stage, the jelly clear of every rock, the wisp in a row of lights, none where a way is shown', () => {
  let jellies = 0, moths = 0, wisps = 0, stages = 0;
  for (const seed of SEEDS) {
    const st = living(seed), own = st.enemies.filter((e) => ['jelly', 'moth', 'wisp'].includes(e.kind));
    for (let n = 2; n <= 9; n++) for (const kind of ['jelly', 'moth', 'wisp']) {
      const c = own.filter((e) => e.kind === kind && stageOfIt(e) === n).length;
      assert.ok(c <= 2, `seed ${seed} stage ${n}: ${c} of ${kind}`);
    }
    stages += 2;                                             // two stages of each biome among the nine
    for (const e of own) {
      const n = stageOfIt(e), where = `seed ${seed} ${e.kind} ${e.id} at ${Math.round(e.x)}/${Math.round(e.y)}`;
      assert.ok(e.x >= T.WALL + 8 && e.x <= T.VIEW_W - T.WALL - 8, where);
      assert.ok(e.y >= stringY(n) + T.ENEMY_CLEAR - 7 && e.y <= -stageBase(n) - T.ENEMY_CLEAR + 7, `${where}: too near an end of stage ${n}`);
      if (e.kind === 'jelly') {
        jellies++;
        const s = T.CREATURES.jelly;
        for (const b of st.blocks) for (const dy of [-s.rise, 0, s.rise]) if (!b.fly) assert.ok(Math.hypot(b.x - e.x, b.y - (e.y + dy)) >= Math.hypot(b.w, b.h) / 2 + (b.rail ? b.rail.len / 2 : 0) + s.r + T.JELLY_ROOM - 1e-6, `${where}: too near block ${b.id}`);
      } else if (e.kind === 'moth') moths++;
      else {
        wisps++;
        assert.ok(!st.motes.some((m) => Math.hypot(m.x - e.x, m.y - e.y) < 3), `${where}: a light still lies where it stands`);
        assert.ok(st.motes.filter((m) => !m.way && Math.hypot(m.x - e.x, m.y - e.y) <= T.MOTE_STEP + 4).length >= 2, `${where}: it does not stand in the middle of a row of lights`);
        for (const b of st.blocks) assert.ok(Math.hypot(b.x - e.x, b.y - e.y) >= Math.hypot(b.w, b.h) / 2 + (b.rail ? b.rail.len / 2 : 0) + T.WISP_ROOM - 1e-6, `${where}: a launch from block ${b.id} must take it`);
      }
    }
  }
  const per = (n) => n / stages;
  assert.ok(per(jellies) > 0.5 && per(jellies) <= 2 && per(moths) > 1 && per(moths) <= 2 && per(wisps) > 0.5 && per(wisps) <= 2, `per stage of their biome: ${per(jellies).toFixed(2)} jellies, ${per(moths).toFixed(2)} moths, ${per(wisps).toFixed(2)} wisps`);
});

test('those that lurk: a spider under a plain rock with room to swing, a newt on a rock large enough, crab and owl on a free stretch of wall, a void eye in free space', () => {
  const C = T.CREATURES, got = { spider: 0, newt: 0, crab: 0, owl: 0, void: 0 };
  const rad = (b) => Math.hypot(b.w, b.h) / 2 + (b.rail ? b.rail.len / 2 : 0);
  for (const seed of SEEDS) {
    const st = living(seed), lurk = st.enemies.filter((e) => C[e.kind].lurk), byId = new Map(st.blocks.map((b) => [b.id, b]));
    assert.equal(new Set(lurk.filter((e) => e.block).map((e) => e.block)).size, lurk.filter((e) => e.block).length, `seed ${seed}: one to a rock`);
    for (const e of lurk) {
      const n = stageOfIt(e), where = `seed ${seed} ${e.kind} ${e.id} at ${Math.round(e.x)}/${Math.round(e.y)}`;
      if (!(e.kind in got)) continue;                        // the observer has a test of its own
      got[e.kind]++;
      if (e.block) {
        const b = byId.get(e.block);
        assert.ok(b && b.kind === 'rock' && !b.rail && !b.gift && !b.spikes && !b.form && !b.light, `${where}: its rock is a plain one`);
        assert.ok(b.y >= stringY(n) + T.ENEMY_CLEAR && b.y <= -stageBase(n) - T.ENEMY_CLEAR, `${where}: its rock is too near an end of stage ${n}`);
      }
      if (e.kind === 'spider') {
        const b = byId.get(e.block);
        assert.deepEqual([e.ax, e.ay, e.x, e.y], [b.x, b.y, b.x, b.y + e.len], where);
        assert.ok(e.len >= rad(b) + C.spider.thread[0] - 1e-9 && e.len <= rad(b) + C.spider.thread[1] + 1e-9, `${where}: a thread of ${e.len - rad(b)} px`);
        for (const a of [-C.spider.swing, 0, C.spider.swing]) {
          const sx = b.x + Math.sin(a) * e.len, sy = b.y + Math.cos(a) * e.len;
          assert.ok(sx >= T.WALL + C.spider.r && sx <= T.VIEW_W - T.WALL - C.spider.r, `${where}: it swings into the wall`);
          for (const o of st.blocks) if (o !== b) assert.ok(Math.hypot(o.x - sx, o.y - sy) >= rad(o) + C.spider.r + T.LURK_ROOM - 1e-6, `${where}: it swings into block ${o.id}`);
        }
      } else if (e.kind === 'newt') {
        const b = byId.get(e.block);
        assert.ok(b.w >= C.newt.size && b.h >= C.newt.size && b.beats >= 4, `${where}: a rock of ${b.w} px that turns in ${b.beats} beats`);
        assert.deepEqual([e.x, e.y], [b.x, b.y], where);
      } else if (e.kind === 'crab' || e.kind === 'owl') {
        const d = e.kind === 'crab' ? C.crab.d + C.crab.snap : C.owl.perch + C.owl.r, h = e.kind === 'crab' ? C.crab.h : 2 * C.owl.r + 6;
        assert.equal(e.x, e.kind === 'crab' ? (e.side ? T.VIEW_W - T.WALL : T.WALL) : (e.side ? T.VIEW_W - T.WALL - C.owl.perch : T.WALL + C.owl.perch), where);
        const x0 = e.side ? T.VIEW_W - T.WALL - d : T.WALL, x1 = x0 + d;
        for (const b of st.blocks) { const cx = Math.max(x0, Math.min(x1, b.x)), cy = Math.max(e.y - h / 2, Math.min(e.y + h / 2, b.y)); assert.ok(Math.hypot(b.x - cx, b.y - cy) >= rad(b) + T.HAZARD_ROOM - 1e-6, `${where}: too near block ${b.id}`); }
        for (const z of st.hazards) if (z.side === e.side) assert.ok(Math.abs(z.y - e.y) >= (z.h + h) / 2 + T.WALL_APART - 1e-6, `${where}: a growth at ${Math.round(z.y)} on its wall`);
        if (e.kind === 'owl') assert.deepEqual([e.t0, e.seen], [-1, 0], where);
      } else if (e.kind === 'void') {
        assert.deepEqual([e.cx, e.cy], [e.x, e.y], where);
        for (const b of st.blocks) assert.ok(Math.hypot(b.x - e.x, b.y - e.y) >= rad(b) + C.void.r + T.LURK_ROOM - 1e-6, `${where}: too near block ${b.id}`);
      }
    }
  }
  for (const [kind, n] of Object.entries(got)) assert.ok(n >= 3, `${kind}: only ${n} in ${SEEDS.length} shafts of nine stages`);
});

test('a frost wyrm crosses like the others; an observer hovers in free space beside a wall; an opi grows out of a free stretch of wall', () => {
  const C = T.CREATURES, got = { wyrm: 0, observer: 0, opi: 0 }, rad = (b) => Math.hypot(b.w, b.h) / 2 + (b.rail ? b.rail.len / 2 : 0);
  for (const seed of [...SEEDS, 60, 92, 52, 71]) {        // 60 and 92: shafts in which an observer would hover in front of a growth, were the growths not put first; 52 and 71: a crab would sit where a flight to a power-up meets the wall
    const st = living(seed);
    for (const e of st.enemies) {
      if (!(e.kind in got)) continue;
      got[e.kind]++;
      const where = `seed ${seed} ${e.kind} ${e.id} at ${Math.round(e.x ?? -1)}/${Math.round(e.y)}`;
      if (e.kind === 'wyrm') assert.ok(e.x === undefined && e.phase >= 0 && e.phase < 2, where);
      else if (e.kind === 'observer') {
        assert.equal(e.x, e.side ? T.VIEW_W - T.WALL - C.observer.off : T.WALL + C.observer.off, where);
        for (const b of st.blocks) assert.ok(Math.hypot(b.x - e.x, b.y - e.y) >= rad(b) + C.observer.r + T.LURK_ROOM - 1e-6, `${where}: too near block ${b.id}`);
        for (const z of st.hazards) if (z.side === e.side) assert.ok(Math.abs(z.y - e.y) >= C.observer.r + z.h / 2 + T.WALL_APART - 1e-6, `${where}: it hovers in front of a growth at ${Math.round(z.y)}`);
      } else {
        const s = C.opi, x0 = e.side ? T.VIEW_W - T.WALL - s.d : T.WALL, x1 = x0 + s.d, mid = e.y + s.drop;
        assert.equal(e.x, e.side ? T.VIEW_W - T.WALL : T.WALL, where);
        for (const b of st.blocks) { const cx = Math.max(x0, Math.min(x1, b.x)), cy = Math.max(mid - s.h / 2, Math.min(mid + s.h / 2, b.y)); assert.ok(Math.hypot(b.x - cx, b.y - cy) >= rad(b) + T.HAZARD_ROOM - 1e-6, `${where}: too near block ${b.id}`); }
        for (const z of st.hazards) if (z.side === e.side) assert.ok(Math.abs(z.y - mid) >= (z.h + s.h) / 2 + T.WALL_APART - 1e-6, `${where}: a growth at ${Math.round(z.y)} on its wall`);
      }
    }
    const walled = st.enemies.filter((e) => ['crab', 'owl', 'opi'].includes(e.kind));
    for (const a of walled) for (const b of walled) if (a !== b && a.side === b.side) assert.ok(Math.abs(a.y - b.y) >= 3 * T.WALL_APART - 1e-6, `seed ${seed}: ${a.kind} and ${b.kind} at one place on a wall`);
    // nor where a flight to a power-up at a wall meets the wall: that stretch of wall is the way
    const banks = st.powerups.filter((q) => q.wall).map((q) => bankOf({ st, x: q.x, y: q.y })).filter(Boolean);
    for (const e of walled) {
      const mid = e.kind === 'opi' ? e.y + C.opi.drop : e.y, h = e.kind === 'crab' ? C.crab.h : e.kind === 'owl' ? 2 * C.owl.r + 6 : C.opi.h;
      for (const k of banks) if (k.side === e.side) assert.ok(Math.abs(mid - k.m.y) >= T.BANK_CLEAR + h / 2 - 1e-6, `seed ${seed}: ${e.kind} ${e.id} ${Math.abs(mid - k.m.y).toFixed(1)} px from where a flight meets the wall`);
    }
  }
  for (const [kind, n] of Object.entries(got)) assert.ok(n >= 3, `${kind}: only ${n} in ${SEEDS.length} shafts of nine stages`);
});

test('the creatures have a random stream of their own: what kinds there are moves no rock, no power-up, no growth', () => {
  const shape = (st) => JSON.stringify([st.blocks.map((b) => [Math.round(b.x * 100), Math.round(b.y * 100), b.kind, b.gift]), st.powerups.map((p) => [Math.round(p.x * 100), Math.round(p.y * 100), p.kind]), st.hazards.map((z) => [z.side, Math.round(z.y * 100), z.d, z.h])]);
  const build = (seed) => { const st = createRun(seed, { flood: false }); st.seeker.y = -stageBase(7); extend(st); return st; };
  const few = ['raven', 'swarm', 'jelly', 'moth'], keep = Object.fromEntries(few.map((k) => [k, T.CREATURES[k].from])), gap = T.ENEMY_GAP;
  for (const seed of [2, 7, 13]) {
    const full = build(seed);
    try {
      for (const k of few) T.CREATURES[k].from = 99;         // a game with fewer kinds, and fewer of each
      T.ENEMY_GAP = [900, 700];
      const thin = build(seed);
      assert.ok(thin.enemies.length < full.enemies.length);
      assert.equal(shape(thin), shape(full), `seed ${seed}`);
    } finally { for (const k of few) T.CREATURES[k].from = keep[k]; T.ENEMY_GAP = gap; }
  }
});

test('growths on the walls: from stage 1 on, denser later, on both walls, clear of stage ends, in nobody\'s way', () => {
  for (const seed of SEEDS) {
    const st = createRun(seed, { flood: false });
    st.seeker.y = -stageBase(10);
    extend(st); grounded(st);
    const hs = st.hazards, stage = (z) => stageAt(-z.y), sides = new Set();
    const route = st.blocks.filter((b) => b.route);
    for (let i = 0; i < hs.length; i++) {
      const z = hs[i], n = stage(z), where = `seed ${seed} growth ${z.id} at ${z.y}`;
      sides.add(z.side);
      assert.ok(z.side === 0 || z.side === 1, where);
      assert.ok(Number.isInteger(z.d) && z.d >= T.HAZARD_D[0] && z.d <= T.HAZARD_D[1], `${where}: ${z.d} px deep`);
      assert.ok(z.h % 2 === 0 && z.h >= T.HAZARD_H[0] && z.h <= T.HAZARD_H[1], `${where}: ${z.h} px high`);
      assert.equal(z.stage, n, where);
      if (i) assert.ok(hs[i - 1].y - z.y >= T.HAZARD_GAP[1] * (1 - T.HAZARD_SPREAD) - 1e-9, `${where}: only ${hs[i - 1].y - z.y} px above the one before`);
      assert.ok(z.y >= stringY(n) + T.HAZARD_BELOW - 1e-9, `${where}: too near the end of stage ${n}`);
      assert.ok(z.y <= -stageBase(n) - T.HAZARD_ABOVE + 1e-9, `${where}: beside the first block of stage ${n}`);
      const x0 = z.side ? T.VIEW_W - T.WALL - z.d : T.WALL, x1 = x0 + z.d, y0 = z.y - z.h / 2, y1 = z.y + z.h / 2;
      for (const b of st.blocks) {
        if (Math.abs(b.y - z.y) > 100) continue;
        const dx = b.x - Math.max(x0, Math.min(x1, b.x)), dy = b.y - Math.max(y0, Math.min(y1, b.y));
        assert.ok(Math.hypot(dx, dy) >= radius(b) + 2 * T.R + 6 - 1e-9, `${where}: no room beside block ${b.id}`);
      }
      // the straight flight from one route block to the next: the growth stays out of the tube around it
      for (let j = 1; j < route.length; j++) {
        const a = route[j - 1], b = route[j];
        if (a.stage !== b.stage || Math.min(a.y, b.y) > z.y + 80 || Math.max(a.y, b.y) < z.y - 80) continue;
        const vx = b.x - a.x, vy = b.y - a.y, tube = Math.max(radius(a), radius(b)) + 2 * T.R + 6;
        for (const [px, py] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
          const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy)));
          assert.ok(Math.hypot(px - a.x - t * vx, py - a.y - t * vy) >= tube - 1e-9, `${where}: in the way from block ${a.id} to block ${b.id}`);
        }
      }
    }
    assert.equal(sides.size, 2, `seed ${seed}: growths on one wall only`);
    const count = (n) => hs.filter((z) => stage(z) === n).length;
    assert.ok(count(1) >= 1 && count(1) <= 8, `seed ${seed}: ${count(1)} growths in stage 1`);             // about one in 240 px of its 113 m, none in its first 30 m
    assert.ok(count(8) >= 6 && count(8) <= 23, `seed ${seed}: ${count(8)} growths in stage 8`);           // about one in 140 px
    assert.ok(count(7) + count(8) + count(9) > count(1) + count(2) + count(3) + 6, `seed ${seed}: not denser later`);
  }
});

test('the first dangers of a stage are not pinned to one spot above its first block', () => {
  const lowest = { enemy: [], growth: [] };
  for (const seed of SEEDS) {
    const st = createRun(seed, { flood: false });
    st.seeker.y = -stageBase(11);
    extend(st); grounded(st);
    for (let n = 4; n <= 10; n++) {
      const first = -stageBase(n), inStage = (z) => z.y <= first && z.y > first - stageLen(n);
      lowest.enemy.push(Math.min(...st.enemies.filter(inStage).map((z) => first - z.y)));
      lowest.growth.push(Math.min(...st.hazards.filter(inStage).map((z) => first - z.y)));
    }
  }
  for (const [name, list, least] of [['enemy', lowest.enemy, T.ENEMY_CLEAR], ['growth', lowest.growth, T.HAZARD_ABOVE]]) {
    assert.ok(list.every((d) => d >= least - 1e-9), `${name}: one is closer than ${least} px above a first block`);
    const places = new Set(list.map((d) => Math.round(d / 10))).size;
    assert.ok(places >= 12, `${name}: only ${places} different places above the first block in ${list.length} stages`);
    const tight = list.filter((d) => d < least + 30).length;
    assert.ok(tight <= list.length / 3, `${name}: in ${tight} of ${list.length} stages it sits right above the first block`);
  }
});

test('the first 30 m of a run are free of growths; later stages begin as before', () => {
  let nearest = Infinity;
  for (const seed of SEEDS) {
    const st = createRun(seed, { flood: false });
    st.seeker.y = -stageBase(4);
    extend(st); grounded(st);
    const first = Math.max(...st.hazards.map((z) => z.y));
    assert.ok(first <= -T.HAZARD_START[0] + 1e-9, `seed ${seed}: a growth ${-first} px above the start`);
    assert.ok(first >= -T.HAZARD_START[1] - 4 * T.HAZARD_STEP - 2 * T.HAZARD_GAP[0], `seed ${seed}: the first growth comes soon after (${-first} px)`);
    nearest = Math.min(nearest, ...st.hazards.filter((z) => z.stage === 2).map((z) => -stageBase(2) - z.y));
  }
  assert.ok(nearest < T.HAZARD_START[0], `in stage 2 a growth may stand lower: the nearest is ${nearest} px above a first block`);
});

test('from stage 2 on every half stage brings one new element: rails, then caps, the bumper stone with stage 3, later ice, spikes and plates', () => {
  const first = {};
  for (const seed of SEEDS) {
    for (const b of world(seed).blocks) {
      const level = b.stage + Math.max(0, Math.min(0.999, (-stageBase(b.stage) - b.y) / stageRoute(b.stage)));
      for (const kind of [b.rail && 'rail', b.spikes && 'spike', b.kind !== 'rock' && b.kind].filter(Boolean)) first[kind] = Math.min(first[kind] ?? 99, level);
    }
  }
  for (const [kind, from] of Object.entries(T.INTRO)) {
    assert.ok(first[kind] >= from, `${kind}: found at level ${first[kind]}, before ${from}`);
    assert.ok(first[kind] < from + 0.5, `${kind}: in twelve worlds the first comes within half a stage (${first[kind].toFixed(2)})`);
  }
});

// ---- formations ----

// The formations of a seed up to the end of stage 9: each its blocks in order, the route ones and the rest.
const tall = new Map();
function formations(seed) {
  if (!tall.has(seed)) {
    const st = createRun(seed, { flood: false });
    st.seeker.y = -stageBase(10);
    extend(st); grounded(st);
    const forms = [];
    for (const b of st.blocks) {
      if (!b.form) continue;
      if (b.formStart) forms.push({ name: b.form, stage: b.stage, route: [], other: [] });
      const f = forms.at(-1);
      (b.route ? f.route : f.other).push(b);
    }
    tall.set(seed, { st, forms: forms.filter((f) => FORMS[f.name]), dry: forms.filter((f) => DRY[f.name]), pieces: forms.filter((f) => PIECES[f.name]), all: forms });
  }
  return tall.get(seed);
}

test('five formations, each with a calm rock at either end', () => {
  assert.deepEqual(Object.keys(FORMS), ['ladder', 'step', 'lane', 'stair', 'rails']);
  const names = new Set();
  for (const seed of SEEDS) for (const f of formations(seed).forms) {
    names.add(f.name);
    const where = `seed ${seed} ${f.name} in stage ${f.stage}`;
    for (const end of [f.route[0], f.route.at(-1)]) assert.deepEqual([end.kind, end.w, end.beats, !!end.rail, !!end.spikes], ['rock', 30, 4, false, false], `${where}: a calm rock at its ends`);
    assert.ok(f.route.every((b) => b.stage === f.stage), `${where}: within one stage`);
  }
  assert.deepEqual([...names].sort(), ['ladder', 'lane', 'rails', 'stair', 'step'], 'all five turn up');
});

test('from stage 2 on one formation in every stage (in the short stages 3 and 4 the piece comes in its place), not the same twice in a row, none before its element', () => {
  for (const seed of SEEDS) {
    const { forms } = formations(seed), where = `seed ${seed}`;
    assert.ok(forms.every((f) => f.stage >= 2), `${where}: none in stage 1`);
    const per = new Map();
    for (const f of forms) per.set(f.stage, (per.get(f.stage) || 0) + 1);
    assert.ok([...per.values()].every((n) => n === 1), `${where}: one at most in a stage`);
    assert.deepEqual([...per.keys()].filter((n) => stageRoute(n) < T.PIECE_ROOM && n >= T.PIECE_STAGE), [], `${where}: a formation in a short stage that has a piece instead`);
    assert.ok(per.size >= 5, `${where}: in most of the stages 2 and 5 to 9 (${per.size})`);
    for (let i = 1; i < forms.length; i++) assert.notEqual(forms[i].name, forms[i - 1].name, `${where}: ${forms[i].name} twice in a row`);
    for (const f of forms) {
      const start = f.route[0], level = f.stage + (-stageBase(f.stage) - start.y) / stageRoute(f.stage);
      const need = { lane: 'cap', stair: 'ice', rails: 'rail' }[f.name];
      if (need) assert.ok(pool(level).includes(need), `${where}: ${f.name} at level ${level.toFixed(2)}`);
      const into = (-stageBase(f.stage) - start.y) / stageRoute(f.stage);
      assert.ok(into >= 0.04 && into <= 0.3, `${where}: ${f.name} begins ${into.toFixed(2)} of the way into its stage`);
    }
  }
});

test('inside a formation: its own blocks, short gaps, nothing else beside the route', () => {
  for (const seed of SEEDS) {
    const { st, forms } = formations(seed);
    for (const f of forms) {
      const where = `seed ${seed} ${f.name} in stage ${f.stage}`, inner = f.route.slice(1, -1);
      for (let i = 1; i < f.route.length; i++) assert.ok(dist(f.route[i - 1], f.route[i]) <= 76 + 1e-9, `${where}: a gap of ${dist(f.route[i - 1], f.route[i])}`);
      const top = f.route.at(-1).y, bottom = f.route[0].y;
      const strays = st.blocks.filter((b) => !b.form && !b.gift && b.y < bottom && b.y > top);
      assert.deepEqual(strays.map((b) => b.id), [], `${where}: side rocks inside`);
      if (f.name === 'ladder') {
        assert.equal(inner.length, 6);
        assert.ok(inner.every((b) => b.kind === 'rock' && b.w === 18 && b.beats === 3), `${where}: small quick rocks`);
        for (let i = 1; i < inner.length; i++) assert.ok(Math.sign(inner[i].x - 90) === -Math.sign(inner[i - 1].x - 90), `${where}: left and right by turns`);
      }
      if (f.name === 'step') {
        assert.equal(inner.length, 5);
        assert.equal(new Set(inner.map((b) => `${b.w} ${b.beats} ${b.dir} ${b.phase}`)).size, 1, `${where}: they turn as one`);
      }
      if (f.name === 'lane') {
        assert.equal(inner.length, 5);
        const caps = f.other.filter((b) => b.kind === 'cap');
        assert.equal(caps.length, 10, `${where}: a cap on each wall beside every rock`);
        assert.equal(caps.filter((c) => c.x < 90).length, 5);
      }
      if (f.name === 'stair') {
        assert.equal(inner.length, 4);
        assert.ok(inner.every((b) => b.kind === 'ice'), `${where}: four steps of ice`);
        assert.ok(f.route[0].y - f.route.at(-1).y < T.GEYSER_REACH - T.GEYSER_MIN, `${where}: the geyser reaches the rock at its end from the one at its start`);
      }
      if (f.name === 'rails') {
        assert.equal(inner.length, 3);
        assert.equal(f.other.length, 3);
        for (let i = 0; i < 3; i++) {
          const a = inner[i], b = f.other[i];
          assert.ok(a.rail && b.rail && a.y === b.y && Math.sign(a.x - 90) === -Math.sign(b.x - 90), `${where}: a pair side by side`);
          assert.equal(Math.abs(a.rail.phase - b.rail.phase), 0.5, `${where}: sliding against each other`);
          assert.deepEqual([a.phase, a.dir, a.beats], [b.phase, b.dir, b.beats], `${where}: turning alike`);
        }
        for (let i = 1; i < 3; i++) assert.ok(dist(f.other[i - 1], f.other[i]) <= 76, `${where}: the other side leads up too`);
        assert.ok(dist(f.other[2], f.route.at(-1)) <= 76, `${where}: and to the rock at the end`);
      }
    }
  }
});

test('formations come mirrored too', () => {
  const sides = new Set();
  for (const seed of SEEDS) for (const f of formations(seed).forms) if (f.name === 'ladder' || f.name === 'stair') sides.add(`${f.name} ${Math.sign(f.route[1].x - 90)}`);
  assert.deepEqual([...sides].sort(), ['ladder -1', 'ladder 1', 'stair -1', 'stair 1']);
});

test('a formation due too close below the string does not come: the end of the stage stays as it is', () => {
  const was = T.FORM_AT;
  T.FORM_AT = [0.85, 0.95];
  try {
    for (const seed of SEEDS.slice(0, 6)) {
      const st = createRun(seed, { flood: false });
      st.seeker.y = -stageBase(8);
      extend(st); grounded(st);
      for (let n = 2; n <= 6; n++) {
        const g = st.gates.find((q) => q.stage === n), last = st.blocks.filter((b) => b.stage === n && b.route).at(-1), where = `seed ${seed} stage ${n}`;
        assert.ok(last.y >= g.y + T.GATE_NEAR[0] - 1e-9 && last.y <= g.y + T.GATE_NEAR[1] + 1e-9, `${where}: last block at ${last.y - g.y}`);
        assert.ok(!last.form || last.y - g.y > 0, where);
        for (const b of st.blocks.filter((q) => q.stage === n && q.form)) assert.ok(b.y - g.y >= T.GATE_NEAR[0] + 40, `${where}: ${b.form} reaches up to ${b.y - g.y} px below the string`);
      }
    }
  } finally { T.FORM_AT = was; }
});

// ---- the shaft of light ----

test('after every Surface a shaft of light: five calm rocks in a zigzag, arcs and wreaths of light, nothing else', () => {
  for (const seed of [...SEEDS, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]) {
    const { st } = formations(seed);
    for (const n of [5, 9]) {
      const where = `seed ${seed} stage ${n}`, first = st.blocks.find((b) => b.id === st.gates.find((g) => g.stage === n - 1).first);
      const route = st.blocks.filter((b) => b.route && b.stage === n), light = route.filter((b) => b.light);
      assert.deepEqual(light.map((b) => b.x), T.LIGHT_XS, `${where}: five rocks in a zigzag`);
      light.forEach((b, i) => assert.equal(b.y, first.y - (i + 1) * T.LIGHT_DY, `${where}: rock ${i}`));
      assert.deepEqual(route.slice(1, 6).map((b) => b.id), light.map((b) => b.id), `${where}: they are the first of the route`);
      for (const b of light) assert.deepEqual([b.kind, b.w, b.beats, !!b.rail, !!b.spikes, !!b.form], ['rock', 30, 4, false, false, false], where);      // calm by its emptiness: they turn as most rocks do
      const top = lightTop(n), low = first.y;
      assert.equal(light.at(-1).y, top);
      const strays = st.blocks.filter((b) => b.y < low && b.y > top && !b.light);
      assert.deepEqual(strays.map((b) => b.id), [], `${where}: nothing beside them`);
      assert.deepEqual(st.hazards.filter((z) => z.y < low && z.y > top - 40).map((z) => z.y), [], `${where}: no growth`);
      assert.deepEqual(st.enemies.filter((e) => e.y < low && e.y > top - 40).map((e) => e.y), [], `${where}: no enemy`);
      assert.deepEqual(st.powerups.filter((p) => p.y < low && p.y > top).map((p) => p.y), [], `${where}: no power-up`);
      const lit = st.motes.filter((m) => m.y < low && m.y > top - 30);
      assert.ok(lit.length >= 24, `${where}: full of light (${lit.length})`);
      for (const m of lit) for (const b of light) assert.ok(Math.hypot(m.x - b.x, m.y - b.y) > radius(b) + T.MOTE_R, `${where}: a point of light inside a rock`);
    }
    for (const n of [2, 3, 4, 6, 7, 8]) assert.ok(!st.blocks.some((b) => b.light && b.stage === n), `seed ${seed} stage ${n}: no light`);
  }
});

test('there is air between the rocks: at least 18 px free, few rocks beside the route, about five to six on a screen', () => {
  assert.equal(T.GAP_CLEAR, 18);
  assert.deepEqual(T.SIDE_BLOCKS, [0, 0, 0, 1, 1]);
  let route = 0, side = 0, screens = 0, blocks = 0, most = 0, free = [];
  for (const seed of SEEDS) {
    const st = world(seed);
    for (const stage of [1, 3, 5]) {
      const y1 = -stageBase(stage) - 60, y0 = -stageBase(stage) - stageRoute(stage) + 60;
      const mine = st.blocks.filter((b) => b.y < y1 && b.y > y0 && !b.form && !b.light);
      route += mine.filter((b) => b.route).length; side += mine.filter((b) => !b.route).length;
      for (let y = y0; y + 300 < y1; y += 150) {         // outside the formations, which are built by hand
        const on = st.blocks.filter((b) => b.y >= y && b.y < y + 300);
        if (on.some((b) => b.form || b.light)) continue;
        screens++; blocks += on.length; most = Math.max(most, on.length);
      }
      for (const a of mine) free.push(Math.min(...st.blocks.filter((b) => b !== a && Math.abs(b.y - a.y) < 200).map((b) => dist(a, b) - radius(a) - radius(b))));
    }
  }
  const mean = free.reduce((s, v) => s + v, 0) / free.length;
  // (over 240 more seeds 6.0 on the mean; these twelve vary with every change of the random draws, plan 35: 6.3)
  assert.ok(blocks / screens > 4 && blocks / screens < 6.5, `${(blocks / screens).toFixed(1)} rocks on 300 px of height (it was 8)`);
  assert.ok(most <= 11, `at most ${most} (it was 16)`);
  assert.ok(side / route > 0.2 && side / route < 0.5, `${(side / route).toFixed(2)} rocks beside the route for each one on it (it was 0.6)`);
  assert.ok(mean > 30, `${mean.toFixed(0)} px free to the nearest rock on the mean (it was 25)`);
  assert.ok(Math.min(...free) >= T.FORM_CLEAR - 1e-6, 'and never less than beside ice');
});

// ---- dry stretches ----

test('three dry stretches: long hops between slow rocks, small rocks far apart, rocks that wander on long rails; each with a calm rock at either end', () => {
  assert.deepEqual(Object.keys(DRY), ['far', 'thin', 'drift']);
  assert.deepEqual([T.DRY_STAGE, T.DRY_BELOW, T.DRY_AFTER], [3, [740, 840], 140]);
  const names = new Set(), sides = new Set();
  for (const seed of SEEDS) for (const f of formations(seed).dry) {
    names.add(f.name); sides.add(`${f.name} ${Math.sign(f.route[1].x - 90)}`);
    const where = `seed ${seed} ${f.name} in stage ${f.stage}`, inner = f.route.slice(1, -1), gaps = f.route.slice(1).map((b, i) => dist(f.route[i], b));
    for (const end of [f.route[0], f.route.at(-1)]) assert.deepEqual([end.kind, end.w, end.beats, !!end.rail, !!end.spikes, end.x], ['rock', 30, 4, false, false, 90], `${where}: a calm rock in the middle at its ends`);
    assert.equal(f.other.length, 0, `${where}: nothing beside it`);
    assert.ok(inner.every((b) => b.kind === 'rock' && (!b.rail || f.name === 'drift') && !b.spikes && !b.gift), `${where}: plain rocks`);
    if (f.name === 'drift') {
      assert.equal(inner.length, 2);
      assert.ok(inner.every((b) => b.w === 24 && b.beats === 4 && b.x === 90 && b.rail.ax === 'x' && b.rail.len === 80 && b.rail.beats === 4), `${where}: two rocks on long rails across the shaft`);
      near(Math.abs(inner[1].rail.phase - inner[0].rail.phase), 0.5);
      assert.ok(f.route.slice(1).every((b, i) => Math.abs(f.route[i].y - b.y - 84) < 1e-6), `${where}: 84 px apart`);
    } else if (f.name === 'far') {
      assert.equal(inner.length, 2);
      assert.ok(inner.every((b) => b.w === 24 && b.beats === 8), `${where}: slow rocks`);
      assert.ok(gaps[0] > 123 && gaps[0] < 130 && gaps[1] > 123 && gaps[1] < 130, `${where}: two hops of ${gaps[0].toFixed(0)} and ${gaps[1].toFixed(0)} px`);
      assert.ok(Math.abs(inner[0].x - inner[1].x) > 80, `${where}: across the shaft`);
    } else {
      assert.equal(inner.length, 3);
      assert.ok(inner.every((b) => b.w === 18 && b.beats === 4), `${where}: small rocks`);
      assert.ok(gaps.every((d) => d > 91 && d < 96), `${where}: hops of ${gaps.map((d) => d.toFixed(0))} px`);
      for (let i = 1; i < inner.length; i++) assert.ok(Math.sign(inner[i].x - 90) === -Math.sign(inner[i - 1].x - 90), `${where}: left and right by turns`);
    }
    // every hop stays inside the straight part of a flight: it begins at the edge of the rock, 14 px from its middle or more
    assert.ok(Math.max(...gaps) - 14 <= T.STRAIGHT * T.SPEED, `${where}: its longest hop of ${Math.max(...gaps).toFixed(0)} px`);
  }
  assert.deepEqual([...names].sort(), ['drift', 'far', 'thin'], 'all three turn up');
  assert.deepEqual([...sides].sort(), ['drift 0', 'far -1', 'far 1', 'thin -1', 'thin 1'], 'and mirrored too (the drift lies in the middle)');
});

test('from stage 3 on every stage has one dry stretch, due 740 to 840 px below its string, above its formation, never the same twice in a row', () => {
  for (const seed of SEEDS) {
    const { st, forms, dry } = formations(seed), where = `seed ${seed}`;
    assert.deepEqual(dry.map((f) => f.stage), [3, 4, 5, 6, 7, 8, 9], `${where}: one in each of the stages 3 to 9`);
    for (let i = 1; i < dry.length; i++) assert.notEqual(dry[i].name, dry[i - 1].name, `${where}: ${dry[i].name} twice in a row`);
    for (const f of dry) {
      const start = f.route[0], end = f.route.at(-1), into = (-stageBase(f.stage) - start.y) / stageRoute(f.stage);
      const g = st.gates.find((q) => q.stage === f.stage);
      assert.ok(into > 0.45 && start.y - g.y <= 840 && start.y - g.y > 480, `${where}: ${f.name} begins ${Math.round(start.y - g.y)} px below the string, ${into.toFixed(2)} of the way into stage ${f.stage}`);
      assert.ok(end.y - g.y > 140, `${where}: it ends ${Math.round(end.y - g.y)} px below the string`);
      const own = forms.find((q) => q.stage === f.stage);
      if (own) assert.ok(own.route.at(-1).y - start.y > T.DRY_AFTER, `${where}: ${Math.round(own.route.at(-1).y - start.y)} px of plain route between ${own.name} and ${f.name}`);
      // nothing stands beside it, and no power-up lies in it
      const strays = st.blocks.filter((b) => !b.form && !b.gift && b.y < start.y && b.y > end.y);      // (the rock of a power-up may stand beside its first rock)
      assert.deepEqual(strays.map((b) => b.id), [], `${where}: side rocks inside ${f.name}`);
      assert.ok(!st.powerups.some((p) => p.y < start.y && p.y > end.y), `${where}: a power-up inside`);
      // points of light trace the long hops
      if (f.name === 'far') for (let i = 0; i < 2; i++) {
        const a = f.route[i], b = f.route[i + 1];
        const on = st.motes.filter((m) => { const t = ((m.x - a.x) * (b.x - a.x) + (m.y - a.y) * (b.y - a.y)) / dist(a, b) ** 2; return t > 0 && t < 1 && Math.hypot(m.x - a.x - t * (b.x - a.x), m.y - a.y - t * (b.y - a.y)) < 12; });
        assert.ok(on.length >= 6, `${where}: ${on.length} points of light along hop ${i + 1}`);
      }
    }
  }
});

test('a dry stretch never follows a formation at once: the route climbs 140 px first, or the stage has none', () => {
  const was = [T.FORM_AT, T.PIECE_STAGE];
  T.FORM_AT = [0.36, 0.42];                               // formations so late that they end where the dry stretch is due
  T.PIECE_STAGE = 99;                                     // (and no piece between them)
  try {
    let both = 0;
    for (const seed of SEEDS) {
      const st = createRun(seed, { flood: false });
      st.seeker.y = -stageBase(9);
      extend(st); grounded(st);
      for (let n = 3; n <= 7; n++) {
        const mine = st.blocks.filter((b) => b.stage === n && b.route), form = mine.filter((b) => FORMS[b.form]), dry = mine.filter((b) => DRY[b.form]);
        if (!form.length || !dry.length) continue;
        both++;
        assert.ok(form.at(-1).y - dry[0].y > T.DRY_AFTER, `seed ${seed} stage ${n}: ${Math.round(form.at(-1).y - dry[0].y)} px between ${form[0].form} and ${dry[0].form}`);
      }
    }
    assert.ok(both > 10, `${both} stages with both`);
  } finally { [T.FORM_AT, T.PIECE_STAGE] = was; }
});

test('the first 35 m of a run are gentler: hops as short as they used to be, and more rocks beside the route to fall on', () => {
  assert.deepEqual([T.EASY_START, T.EASY_GAP, T.EASY_SIDE], [420, [54, 78], [0, 1, 1, 2]]);
  let low = 0, lowRoute = 0, high = 0, highRoute = 0;
  for (let seed = 1; seed <= 80; seed++) {                 // counted over many seeds: in blocks of 40 the share varies from 1.5 to 2
    const st = createRun(seed, { flood: false });
    st.seeker.y = -stageBase(2);
    extend(st); grounded(st);
    const route = st.blocks.filter((b) => b.route && b.stage === 1);
    for (let i = 1; i < route.length; i++) if (route[i - 1].y > -T.EASY_START) assert.ok(dist(route[i - 1], route[i]) <= 78 + 1e-9, `seed ${seed}: a hop of ${dist(route[i - 1], route[i]).toFixed(0)} px ${Math.round(-route[i - 1].y)} px up`);
    assert.ok(route.some((b, i) => i && b.y < -T.EASY_START - 100 && dist(route[i - 1], b) > 80), `seed ${seed}: longer hops higher up`);
    const side = st.blocks.filter((b) => !b.route && !b.gift && b.stage === 1);
    low += side.filter((b) => b.y > -T.EASY_START).length; lowRoute += route.filter((b) => b.y > -T.EASY_START).length;
    high += side.filter((b) => b.y < -T.EASY_START - 100).length; highRoute += route.filter((b) => b.y < -T.EASY_START - 100).length;
  }
  assert.ok(low / lowRoute > 1.4 * high / highRoute, `${(low / lowRoute).toFixed(2)} rocks beside the route for each one on it at the start, ${(high / highRoute).toFixed(2)} higher up`);
});

// ---- slow rocks ----

test('slow rocks only now and then: 15 % of the rocks in stage 1, 8 % at full difficulty; the first rock of a stage and the far dry stretch stay slow', () => {
  assert.equal(T.START_BEATS, 8, 'the first rock of a stage: a breath after the string');
  const firsts = new Set(), tally = { 1: [0, 0], late: [0, 0], all: [0, 0], beside: [0, 0] };
  const seeds = [...SEEDS, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];
  for (const seed of seeds) {
    const { st } = formations(seed);
    for (const g of st.gates) firsts.add(`${seed} ${g.first}`);
    firsts.add(`${seed} ${st.blocks[0].id}`);
    for (const b of st.blocks) {
      if (b.stage > 9 || b.kind === 'cap') continue;
      const first = firsts.has(`${seed} ${b.id}`), slow = b.beats === 8;
      if (first) assert.equal(b.beats, T.START_BEATS, `seed ${seed}: the first rock of stage ${b.stage} is slow`);
      if (b.form === 'far' && b.w === 24) assert.equal(b.beats, 8, `seed ${seed}: the rocks of the far dry stretch are slow`);
      if (b.route) { tally.all[0] += slow; tally.all[1]++; }
      if (first || b.form || b.light || b.kind === 'ice') continue;       // rocks set by hand
      const t = b.route ? (b.stage === 1 ? tally[1] : b.stage >= 7 ? tally.late : null) : tally.beside;
      if (t) { t[0] += slow; t[1]++; }
    }
  }
  const share = ([s, n]) => s / n;
  assert.ok(share(tally[1]) > 0.09 && share(tally[1]) < 0.21, `stage 1: ${tally[1][0]} slow of ${tally[1][1]}`);
  assert.ok(share(tally.late) > 0.04 && share(tally.late) < 0.12, `from stage 7: ${tally.late[0]} slow of ${tally.late[1]}`);
  assert.ok(share(tally.beside) < 0.16, `beside the route: ${tally.beside[0]} slow of ${tally.beside[1]}`);
  assert.ok(share(tally.all) < 0.16, `of all rocks of the route, the first ones and the far dry stretch too: ${tally.all[0]} slow of ${tally.all[1]} (it was a third and more)`);
});

test('never two slow rocks in a row on the route, but in the far dry stretch', () => {
  let pairs = 0;
  for (const seed of [...SEEDS, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]) {
    const route = formations(seed).st.blocks.filter((b) => b.route);
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i];
      if (a.beats !== 8 || b.beats !== 8) continue;
      assert.ok(a.form === 'far' && b.form === 'far' && a.w === 24 && b.w === 24, `seed ${seed}: two slow rocks in a row in stage ${b.stage} (${a.id}, ${b.id})`);
      pairs++;
    }
  }
  assert.ok(pairs > 0, 'the far dry stretch has its two');
});

test('rails, plates and the rocks of power-ups turn slowly only now and then as well', () => {
  const n = { rail: [0, 0], plate: [0, 0], gift: [0, 0] };
  for (const seed of [...SEEDS, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]) {
    for (const b of formations(seed).st.blocks) {
      if (b.form) continue;
      const k = b.rail ? 'rail' : b.kind === 'plate' ? 'plate' : b.gift || b.far ? 'gift' : null;
      if (!k) continue;
      assert.ok(b.beats === 4 || b.beats === 8, `${k} turns in ${b.beats} beats`);
      n[k][0] += b.beats === 8; n[k][1]++;
    }
  }
  for (const [k, [s, all]] of Object.entries(n)) assert.ok(all > 10 && s / all < 0.25, `${k}: ${s} slow of ${all} (it was half)`);
});

// ---- points of light ----

test('the rows of points of light between two rocks bend gently: most at most 3 px off the straight line, one in five 5 to 8 px, never more', () => {
  const most = [];
  for (const seed of [...SEEDS, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]) {
    const { st } = formations(seed), route = st.blocks.filter((b) => b.route);
    const rows = st.motes.filter((m) => !st.blocks.some((q) => Math.abs(q.y - m.y) < 60 && Math.abs(dist(q, m) - (radius(q) + T.MOTE_R + 1)) < 1e-6));      // not a wreath around a rock
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i];
      if (a.stage !== b.stage || PIECES[a.form]) continue;      // (in a piece the way may go by the wall)
      const d = dist(a, b), row = rows.filter((m) => {
        const t = ((m.x - a.x) * (b.x - a.x) + (m.y - a.y) * (b.y - a.y)) / d ** 2;
        return t > 0.2 && t < 0.8 && Math.abs((m.x - a.x) * (b.y - a.y) - (m.y - a.y) * (b.x - a.x)) / d < 12;
      });
      // how far the row bends: the middle of its offsets (a trail to a power-up may cross it with a few points of its own)
      const offs = row.map((m) => Math.abs((m.x - a.x) * (b.y - a.y) - (m.y - a.y) * (b.x - a.x)) / d).sort((u, v) => u - v);
      // a trail to a power-up is no row: its points lie 7 px apart, those of a row 9
      const along = row.map((m) => ((m.x - a.x) * (b.x - a.x) + (m.y - a.y) * (b.y - a.y)) / d).sort((u, v) => u - v), steps = along.slice(1).map((s, j) => s - along[j]).sort((u, v) => u - v);
      if (row.length >= 4 && steps[steps.length >> 1] > 8) most.push(offs[Math.floor(offs.length / 2)]);
    }
  }
  const gentle = most.filter((o) => o <= 3 + 1e-6).length / most.length, curved = most.filter((o) => o > 4.5).length / most.length;
  assert.ok(most.length > 300, `${most.length} rows`);
  assert.ok(gentle > 0.7, `${(100 * gentle).toFixed(0)} % of the rows at most 3 px off (it was a third)`);
  assert.ok(curved > 0.1 && curved < 0.3, `${(100 * curved).toFixed(0)} % of the rows bend more`);
  assert.ok(Math.max(...most) <= 8 + 1e-6, `at most ${Math.max(...most).toFixed(1)} px off`);
});

// ---- pieces: narrows, a sliding gap, a way by the wall ----

const UP_TO_9 = [...SEEDS, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];      // the seeds whose shafts formations() builds up to stage 9
const CALM_END = (b) => [b.kind, b.w, b.beats, !!b.rail, !!b.spikes, b.x];
function segDist(q, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(q.x - a.x - t * dx, q.y - a.y - t * dy);
}

test('from stage 3 on every stage has one piece, between its formation and its dry stretch; never the same twice in a row; bumper stones only there', () => {
  assert.deepEqual(Object.keys(PIECES), ['gate', 'turnstile', 'chimney', 'slide', 'bank']);
  assert.deepEqual([T.INTRO.bumper, T.PIECE_STAGE], [3, 3]);
  const names = new Set();
  let stages = 0, had = 0;
  for (const seed of UP_TO_9) {
    const { st, pieces, forms, dry } = formations(seed), where = `seed ${seed}`;
    for (let n = 1; n <= 9; n++) {
      const here = pieces.filter((f) => f.stage === n);
      assert.ok(here.length <= (n >= T.PIECE_STAGE ? 1 : 0), `${where}: ${here.length} pieces in stage ${n}`);
      if (n >= T.PIECE_STAGE) { stages++; had += here.length; }
    }
    pieces.forEach((f, i) => { names.add(f.name); if (i) assert.notEqual(f.name, pieces[i - 1].name, `${where}: ${f.name} twice in a row`); });
    for (const f of pieces) {
      const w = `${where} ${f.name} in stage ${f.stage}`, start = f.route[0], end = f.route.at(-1);
      for (const e of [start, end]) assert.deepEqual(CALM_END(e), ['rock', 30, 4, false, false, 90], `${w}: a calm rock in the middle at its ends`);
      assert.ok(f.other.every((b) => b.kind === 'bumper' && !b.route), `${w}: beside its rocks only bumper stone`);
      const form = forms.find((q) => q.stage === f.stage), dried = dry.find((q) => q.stage === f.stage);
      if (form) assert.ok(form.route.at(-1).y - start.y > T.DRY_AFTER, `${w}: ${Math.round(form.route.at(-1).y - start.y)} px after the formation`);
      if (dried) assert.ok(end.y - dried.route[0].y > T.DRY_AFTER, `${w}: ${Math.round(end.y - dried.route[0].y)} px before the dry stretch`);
      const strays = st.blocks.filter((b) => b.form !== f.name && !b.gift && b.y < start.y && b.y > end.y);
      assert.deepEqual(strays.map((b) => b.id), [], `${w}: nothing beside it`);
      assert.ok(!st.powerups.some((p) => p.y < start.y && p.y > end.y), `${w}: no power-up inside`);
      const crossing = st.enemies.filter((e) => e.y < start.y + T.ENEMY_CLEAR && e.y > end.y - T.ENEMY_CLEAR);
      assert.deepEqual(crossing.map((e) => Math.round(e.y)), [], `${w}: an enemy flies through it (${Math.round(start.y)} to ${Math.round(end.y)})`);
    }
    assert.ok(st.blocks.filter((b) => b.kind === 'bumper').every((b) => PIECES[b.form]), `${where}: a bumper stone outside a piece`);
  }
  assert.ok(had / stages > 0.9, `${had} pieces in ${stages} stages`);
  assert.deepEqual([...names].sort(), Object.keys(PIECES).sort(), 'all five turn up');
});

test('the narrows: a gate of two bars with a gap of 40 px on the way, a turnstile of two bars that turn against each other, a chimney 30 px wide, two bars that slide as one', () => {
  const seen = new Set();
  for (const seed of UP_TO_9) for (const f of formations(seed).pieces) {
    if (f.name === 'bank') continue;
    const w = `seed ${seed} ${f.name}`, [a, b] = [...f.other].sort((p, q) => p.x - q.x), [start, rock] = f.route;
    seen.add(f.name);
    assert.equal(f.route.length, 3, w);
    assert.equal(f.other.length, 2, w);
    assert.equal(a.y, b.y, `${w}: the two bars at one height`);
    assert.ok(a.y < start.y && a.y > rock.y, `${w}: between the rocks`);
    if (f.name === 'gate') {
      assert.deepEqual([a.h, b.h, a.beats, b.beats, !!a.rail], [10, 10, 0, 0, false], w);
      assert.ok(a.x - a.w / 2 <= T.WALL + 2 && b.x + b.w / 2 >= T.VIEW_W - T.WALL - 2, `${w}: from the walls`);
      near(b.x - b.w / 2 - (a.x + a.w / 2), 40);
      const t = (start.y - a.y) / (start.y - rock.y), on = start.x + (rock.x - start.x) * t;
      near((a.x + a.w / 2 + b.x - b.w / 2) / 2, on, 1);
      near(start.y - rock.y, 116);
      assert.ok(Math.abs(rock.x - 90) <= 15 + 1e-6, `${w}: the rock above at ${rock.x.toFixed(0)}`);
    } else if (f.name === 'turnstile') {
      assert.deepEqual([a.w, a.h, b.w, b.h, a.beats, b.beats], [48, 10, 48, 10, 4, 4], w);
      assert.equal(a.dir, -b.dir, `${w}: against each other`);
      near(a.phase, -b.phase);
      near(b.x - a.x, 62); near((a.x + b.x) / 2, 90);
      near(start.y - rock.y, 136);
    } else if (f.name === 'chimney') {
      assert.deepEqual([a.w, a.h, b.w, b.h, a.beats, b.beats], [10, 56, 10, 56, 0, 0], w);
      near(b.x - a.x, 40); near((a.x + b.x) / 2, 90);
      near(start.y - rock.y, 136);
    } else if (f.name === 'slide') {
      assert.deepEqual([a.w, a.h, b.w, b.h, a.beats, b.beats], [40, 10, 40, 10, 0, 0], w);
      assert.deepEqual(a.rail, b.rail, `${w}: one rail for both`);
      assert.deepEqual([a.rail.ax, a.rail.len, a.rail.beats], ['x', 48, 4], w);
      near(b.x - a.x, 72);
      near(start.y - rock.y, 140);
    }
  }
  for (const name of ['gate', 'turnstile', 'chimney', 'slide']) assert.ok(seen.has(name), name);
});

test('the way by the wall: a bumper stone in the straight line between two rocks, the way by the near wall free and inside a straight flight, points of light on it and none on the straight line', () => {
  let n = 0;
  for (const seed of UP_TO_9) {
    const { st, pieces } = formations(seed);
    for (const f of pieces.filter((q) => q.name === 'bank')) {
      n++;
      const w = `seed ${seed} bank in stage ${f.stage}`, [, r1, r2] = f.route, [stone] = f.other;
      assert.equal(f.route.length, 4, w);
      assert.deepEqual([stone.kind, stone.w, stone.h, stone.beats], ['bumper', 20, 20, 0], w);
      near(Math.abs(r1.x - 90), 40); near(r1.x, r2.x); near(r1.y - r2.y, 92);
      near(stone.x, r1.x); near(stone.y, (r1.y + r2.y) / 2);
      const m = { x: r1.x > 90 ? T.VIEW_W - T.WALL - T.R : T.WALL + T.R, y: stone.y }, legs = [[r1, m], [m, r2]];
      for (const q of st.blocks) {
        if (q === r1 || q === r2 || Math.abs(q.y - stone.y) > 150) continue;
        for (const [p, e] of legs) assert.ok(segDist(q, p, e) > radius(q) + T.R, `${w}: block ${q.id} on the way by the wall`);
      }
      assert.ok(dist(r1, m) + dist(m, r2) - radius(r1) <= T.STRAIGHT * T.SPEED, `${w}: the way is ${(dist(r1, m) + dist(m, r2)).toFixed(0)} px`);
      const onWay = st.motes.filter((q) => legs.some(([p, e]) => segDist(q, p, e) < 1));
      assert.ok(onWay.length >= 8, `${w}: ${onWay.length} points of light on the way by the wall`);
      assert.equal(st.motes.filter((q) => segDist(q, r1, r2) < 12 && legs.every(([p, e]) => segDist(q, p, e) > 1)).length, 0, `${w}: points of light on the straight line`);
      assert.ok(!st.hazards.some((z) => z.side === (r1.x > 90 ? 1 : 0) && Math.abs(z.y - m.y) < T.BANK_CLEAR + z.h / 2), `${w}: a growth where he meets the wall`);
    }
  }
  assert.ok(n > 5, `${n} ways by the wall`);
});

test('from the rock below the bumper stone some launch reaches the rock above it, by the wall, and none goes straight', () => {
  let tried = 0;
  for (const seed of UP_TO_9.slice(0, 12)) {
    for (const f of formations(seed).pieces.filter((q) => q.name === 'bank')) {
      const [, r1, r2] = f.route;
      let reached = 0, straight = 0;
      for (let t = 0; t < r1.beats * T.BEAT; t += 2) {
        const c = createRun(seed, { flood: false, hearts: 99 });
        c.seeker.y = r2.y - 100; extend(c);
        c.blocks = c.blocks.filter((q) => Math.abs(q.y - r1.y) < 260);
        for (const g of c.gates) if (g.y > r1.y) g.open = true;      // the strings below him have let go
        c.stage = f.stage;
        const me = c.blocks.find((q) => q.x === r1.x && q.y === r1.y), k = c.seeker;
        assert.ok(me, `seed ${seed} stage ${f.stage}: the rock below the stone, ${r1.id}, is not there`);
        c.clock = t; k.block = me.id; k.side = 3; k.along = 0; k.vx = 0; k.vy = 0; k.from = 0; k.clear = true;
        [k.x, k.y] = ridePos(poseAt(me, c.clock), k.side, 0, T.R);
        c.mode = 'ride';
        const ev = [];
        ev.push(...step(c, { press: true }));
        for (let i = 0; i < 160 && c.mode === 'fly'; i++) ev.push(...step(c, null));
        const landed = c.blocks.find((q) => q.id === k.block), there = c.mode === 'ride' && !!landed && landed.y === r2.y;
        if (there) { reached++; if (Math.abs(ev.find((e) => e.type === 'launch').nx) < 0.2) straight++; }
      }
      assert.ok(reached > 0, `seed ${seed} stage ${f.stage}: no launch from the rock below reaches the rock above`);
      assert.equal(straight, 0, `seed ${seed} stage ${f.stage}: ${straight} launches straight up reach it past the stone`);
      tried++;
    }
  }
  assert.ok(tried > 0);
});

// A way by the wall with nothing but its own rocks and its stone, for flights that try the
// stone alone: no flood, no growth, no creature, no point of light, and the strings below let go.
function bankAlone(st, f) {
  const c = structuredClone({ ...st, blocks: [...f.route, ...f.other], flyers: [], motes: [], powerups: [], enemies: [], hazards: [], lurk: null });
  for (const g of c.gates) if (g.y > f.route[0].y) g.open = true;
  c.stage = f.stage;
  return c;
}
// Puts the seeker into the air at (x, y), flying along (ux, uy) at full speed, the straight part of his flight before him.
function flying(c, x, y, ux, uy) {
  const k = c.seeker, d = Math.hypot(ux, uy);
  Object.assign(k, { x, y, vx: ux / d * T.SPEED, vy: uy / d * T.SPEED, straight: T.STRAIGHT, block: 0, from: 0, clear: true, invuln: 0 });
  c.mode = 'fly';
  return k;
}

test('the bumper stone of a way by the wall throws back whoever flies at it, from every side, as a wall does: mirrored, never held, no heart lost, the flight no straighter than before', () => {
  let stones = 0, thrown = 0;
  const faces = new Set();
  for (const seed of MANY) {
    const { st, pieces } = formations(seed);
    for (const f of pieces.filter((q) => q.name === 'bank')) {
      const [stone] = f.other, w = `seed ${seed} stage ${f.stage}`, base = bankAlone(st, f);
      base.blocks = base.blocks.filter((q) => q.id === stone.id);      // the stone alone: nothing else is met on the way to it
      stones++;
      for (let n = 0; n < 48; n++) {
        const a = n * Math.PI / 24 + 0.01, c = structuredClone(base), hearts = c.hearts;
        const k = flying(c, stone.x + 30 * Math.cos(a), stone.y + 30 * Math.sin(a), -Math.cos(a), -Math.sin(a));      // from 30 px away at its middle
        let met = null;
        for (let i = 0; i < 40 && !met; i++) {
          const was = { vx: k.vx, vy: k.vy, straight: k.straight }, ev = step(c, null);
          assert.ok(!ev.some((e) => e.type === 'land' || e.type === 'hurt' || e.type === 'kick'), `${w}, from ${n * 7.5} degrees: ${ev.map((e) => e.type)}`);
          if (ev.some((e) => e.type === 'bounce')) { met = was; assert.deepEqual(ev.filter((e) => e.type === 'bounce').map((e) => e.kind), ['bumper'], w); }
        }
        assert.ok(met, `${w}: a flight from ${n * 7.5} degrees does not meet the stone`);
        assert.equal(c.mode, 'fly', `${w}: it holds him`);
        assert.equal(c.hearts, hearts, `${w}: it costs a heart`);
        // mirrored at a face of the stone, which stands upright: one part of his speed is turned round, the other kept
        const acrossX = Math.abs(k.vx + met.vx) < 1e-6 && Math.abs(k.vy - met.vy) < 1e-6, acrossY = Math.abs(k.vx - met.vx) < 1e-6 && Math.abs(k.vy + met.vy) < 1e-6;
        assert.ok(acrossX !== acrossY, `${w}, from ${n * 7.5} degrees: ${met.vx.toFixed(2)}/${met.vy.toFixed(2)} became ${k.vx.toFixed(2)}/${k.vy.toFixed(2)}`);
        faces.add(acrossX ? (met.vx > 0 ? 'left' : 'right') : (met.vy > 0 ? 'top' : 'bottom'));
        near(Math.hypot(k.vx, k.vy), T.SPEED);
        assert.ok(k.straight <= met.straight, `${w}: the stone made the flight straight again (${met.straight} to ${k.straight})`);
        const d0 = Math.hypot(k.x - stone.x, k.y - stone.y);
        for (let i = 0; i < 8; i++) assert.ok(!step(c, null).some((e) => e.type === 'land' || e.type === 'bounce' || e.type === 'hurt'), `${w}: and it lets him go`);
        assert.ok(Math.hypot(k.x - stone.x, k.y - stone.y) > d0 + 8, `${w}: he flies away from it`);
        thrown++;
      }
    }
  }
  assert.ok(stones >= 20, `${stones} stones`);
  assert.equal(thrown, stones * 48);
  assert.deepEqual([...faces].sort(), ['bottom', 'left', 'right', 'top'], 'every face of it throws back');
});

test('between its two rocks the bumper stone is never landed on and takes no heart, whenever he launches from the rock below or the rock above; straight at the rock above he comes back down', () => {
  let stones = 0, met = 0, fromAbove = 0;
  for (const seed of MANY) {
    const { st, pieces } = formations(seed);
    for (const f of pieces.filter((q) => q.name === 'bank')) {
      const [, r1, r2] = f.route, [stone] = f.other, w = `seed ${seed} stage ${f.stage}`, base = bankAlone(st, f);
      stones++;
      // straight from the rock below at the rock above: the stone sends him back the way he came, and he never gets past it
      const s = structuredClone(base), k0 = flying(s, r1.x, r1.y - radius(r1) - T.R - 1, 0, -1);
      k0.from = r1.id; k0.clear = false;
      let back = false, top = k0.y;
      for (let i = 0; i < 120 && s.mode === 'fly'; i++) {
        const ev = step(s, null);
        if (!back && ev.some((e) => e.type === 'bounce' && e.kind === 'bumper')) { back = true; near(k0.vx, 0); near(k0.vy, T.SPEED); }
        top = Math.min(top, k0.y);
      }
      assert.ok(back, `${w}: the straight flight does not meet the stone`);
      assert.ok(top > stone.y + stone.h / 2, `${w}: he got past the stone (up to ${top.toFixed(0)}, the stone at ${stone.y})`);
      assert.ok(s.mode !== 'ride' || s.seeker.block !== r2.id, `${w}: and landed on the rock above`);
      assert.equal(s.hearts, base.hearts, w);
      // every moment of a turn, from the rock below and from the rock above
      for (const rock of [r1, r2]) for (let t = 0; t < rock.beats * T.BEAT; t += 2) {
        const c = structuredClone(base), k = c.seeker, me = c.blocks.find((q) => q.id === rock.id);
        c.clock = t; k.block = me.id; k.side = 3; k.along = 0; k.vx = 0; k.vy = 0; k.from = 0; k.clear = true;
        [k.x, k.y] = ridePos(poseAt(me, c.clock), k.side, 0, T.R);
        c.mode = 'ride';
        const ev = [...step(c, { press: true })];
        for (let i = 0; i < 200 && c.mode === 'fly'; i++) {
          ev.push(...step(c, null));
          assert.ok(c.seeker.block !== stone.id, `${w}, launched from ${rock.id} at ${t}: he stands on the stone`);
        }
        const n = ev.filter((e) => e.type === 'bounce').length;
        assert.ok(ev.filter((e) => e.type === 'bounce').every((e) => e.kind === 'bumper'), w);
        assert.ok(!ev.some((e) => e.type === 'hurt'), `${w}, launched from ${rock.id} at ${t}: a heart lost`);
        assert.equal(c.hearts, base.hearts, w);
        if (n) { met++; if (rock === r2) fromAbove++; }
      }
    }
  }
  assert.ok(stones >= 20, `${stones} stones`);
  assert.ok(met > stones * 5 && fromAbove > stones, `${met} launches met a stone, ${fromAbove} of them from above`);
});

test('the way by the wall is open in the shaft as it stands: a flight along its trail of light passes the stone, takes the lights and lands on the rock above, with every growth and creature in its place', () => {
  let ways = 0, lights = 0;
  for (const seed of MANY) {
    const { st, pieces } = formations(seed);
    for (const f of pieces.filter((q) => q.name === 'bank')) {
      const [, r1, r2] = f.route, [stone] = f.other, w = `seed ${seed} stage ${f.stage}`;
      const side = r1.x > T.VIEW_W / 2 ? 1 : 0, m = { x: side ? T.VIEW_W - T.WALL - T.R : T.WALL + T.R, y: stone.y };
      const trail = st.motes.filter((q) => q.way && (segDist(q, r1, m) < 1 || segDist(q, m, r2) < 1));
      assert.ok(trail.length >= 8, `${w}: ${trail.length} points of light lead by the wall`);
      for (const turn of [0, 0.25, 0.5, 0.75]) {                // the rock above turns: whenever he comes, it takes him
        const c = structuredClone(st), d = Math.hypot(m.x - r1.x, m.y - r1.y), ux = (m.x - r1.x) / d, uy = (m.y - r1.y) / d, off = radius(r1) + T.R + 1;
        c.opts = { ...c.opts, flood: false };
        c.blocks.push(...c.flyers); c.flyers = [];              // the winged rocks fly where they fly
        for (const g of c.gates) if (g.y > r1.y) g.open = true;
        c.stage = f.stage; c.clock = Math.round(turn * r2.beats * T.BEAT);
        const k = flying(c, r1.x + ux * off, r1.y + uy * off, ux, uy), hearts = c.hearts;
        k.straight = T.STRAIGHT - Math.ceil((off - r1.w / 2 - T.R) / T.SPEED); k.from = r1.id;
        const ev = [];
        let wall = false;
        for (let i = 0; i < 200 && c.mode === 'fly'; i++) { const vx = k.vx; ev.push(...step(c, null)); if (vx !== 0 && Math.sign(k.vx) === -Math.sign(vx)) wall = true; }
        const at = `${w}, the rock above ${turn * 4} quarters round`;
        assert.ok(!ev.some((e) => e.type === 'bounce' || e.type === 'hurt' || e.type === 'kick' || e.type === 'chill'), `${at}: ${[...new Set(ev.map((e) => e.type))]}`);
        assert.equal(c.hearts, hearts, `${at}: a heart lost`);
        assert.ok(wall, `${at}: the wall did not turn him`);
        assert.ok(c.mode === 'ride' && c.seeker.block === r2.id, `${at}: he does not land on the rock above (${c.mode}, block ${c.seeker.block}, the rock ${r2.id})`);
        const took = ev.filter((e) => e.type === 'mote').length;
        assert.ok(took >= trail.length - 2, `${at}: ${took} of ${trail.length} points of light taken`);
        lights += took; ways++;
      }
    }
  }
  assert.ok(ways >= 80, `${ways} flights by the wall`);
  assert.ok(lights >= ways * 8);
});
