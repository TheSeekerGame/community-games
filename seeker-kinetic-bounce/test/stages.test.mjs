import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { BIOMES, GROWTHS, LIGHT, biomeOf, difficulty, pool, grade, stageLen, stageBase, stageAt, stageRoute, isLight, lightTop, paletteAt, skyOf, hexMix } from '../src/stages.js';

// centre to centre: surely inside the straight part of a flight, from any block
const REACH = 118;

test('four biomes, repeating from stage 5', () => {
  assert.deepEqual(BIOMES.map((b) => b.name), ['The Deep', 'Tundra Caves', 'Ice Caves', 'The Surface']);
  assert.deepEqual([1, 2, 3, 4, 5, 8, 9, 12].map(biomeOf), [0, 1, 2, 3, 0, 3, 0, 3]);
});

test('every palette entry is a colour and none of them is the seeker gold', () => {
  for (const b of [...BIOMES, LIGHT]) {
    const all = [b.bg, b.far, b.wall, b.wallRim, ...b.rock, b.accent, b.glow];
    assert.equal(all.length, 9);
    for (const c of all) { assert.match(c, /^#[0-9A-F]{6}$/); assert.notEqual(c, '#B9A87B'); }
  }
});

test('route gaps grow from 64–92 px to at most 84–120 px, all inside the straight part of a flight', () => {
  assert.deepEqual([difficulty(1).gapMin, difficulty(1).gapMax], [64, 92]);
  assert.deepEqual([difficulty(7).gapMin, difficulty(7).gapMax], [84, 120]);
  assert.deepEqual(difficulty(40), difficulty(7));
  assert.ok(difficulty(6).gapMax < 120, 'stage 6 is not yet as hard as it gets');
  // a flight is straight for 120 px; it begins at the edge of a block, at least 14 px from its middle
  assert.ok(T.GAP_MAX_END - 14 <= T.STRAIGHT * T.SPEED && T.GAP_MAX_END <= REACH + 2);
  for (let s = 1; s < 12; s++) {
    assert.ok(difficulty(s + 1).gapMax >= difficulty(s).gapMax);
    assert.ok(difficulty(s + 1).fast >= difficulty(s).fast);
    assert.ok(difficulty(s + 1).slow <= difficulty(s).slow);
    assert.ok(difficulty(s + 1).special >= difficulty(s).special);
  }
  assert.equal(difficulty(1).special, T.SPECIAL[0], 'special elements can turn up from stage 1 on, once one is in the pool');
  assert.deepEqual([difficulty(1).slow, difficulty(7).slow, T.SLOW], [0.15, 0.08, [0.15, 0.08]], 'slow rocks: 15 % at first, 8 % at full difficulty');
});

test('a stage is 150 m at first and 15 m longer with every stage, up to 240 m from the seventh on', () => {
  assert.deepEqual([1, 2, 3, 6, 7, 8, 30].map(stageLen), [1800, 1980, 2160, 2700, 2880, 2880, 2880]);
  assert.deepEqual([1, 2, 3, 8].map(stageBase), [0, 1800, 3780, 1800 + 1980 + 2160 + 2340 + 2520 + 2700 + 2880]);
  assert.equal(stageRoute(1), 1800 - T.FIRST_ABOVE);
  for (let n = 1; n <= 12; n++) {
    assert.equal(stageAt(stageBase(n)), n, `the first block of stage ${n} belongs to it`);
    assert.equal(stageAt(stageBase(n + 1) - 1), n, `and so does everything up to the next first block`);
    assert.equal(stageBase(n + 1) - stageBase(n), stageLen(n));
  }
  assert.equal(stageAt(0), 1);
});

test('the difficulty goes by the height: the grade of a stage grows by 1 with every 240 m below it', () => {
  assert.equal(grade(1), 1);
  assert.equal(grade(2), 1 + 1800 / 2880);
  assert.equal(grade(8) - grade(7), 1, 'from stage 7 on a stage is 240 m long');
  assert.ok(grade(6) < T.HARD_STAGE && grade(7) >= T.HARD_STAGE, 'the hardest grade is reached with stage 7');
  for (let n = 1; n < 14; n++) assert.ok(grade(n + 1) > grade(n));
});

test('the elements come one at a time, half a stage apart, and stay', () => {
  assert.deepEqual(pool(1), []);
  assert.deepEqual(pool(1.99), [], 'stage 1 is plain rock');
  assert.deepEqual(pool(2), ['rail']);
  assert.deepEqual(pool(2.5), ['rail', 'cap']);
  assert.deepEqual(pool(3), ['rail', 'cap', 'bumper'], 'the bumper stone, only in the pieces');
  assert.deepEqual(pool(3.5), ['rail', 'cap', 'bumper', 'ice']);
  assert.deepEqual(pool(4), ['rail', 'cap', 'bumper', 'ice', 'spike']);
  assert.deepEqual(pool(4.5), ['rail', 'cap', 'bumper', 'ice', 'spike', 'plate']);
  assert.deepEqual(pool(4.99), pool(4.5));
  assert.deepEqual(pool(5), ['rail', 'cap', 'bumper', 'ice', 'spike', 'plate', 'bomb'], 'the ember bomb with stage 5');
  assert.deepEqual(pool(9.3), pool(5));
  assert.deepEqual([T.ENEMY_STAGE, T.ENEMY_INTO], [3, 0], 'the flying enemies come with stage 3, between the caps and the ice');
});

test('every biome has its own growth on the walls, in three tones and never in the seeker gold', () => {
  assert.deepEqual(GROWTHS.map((g) => g.name), ['blood crystals', 'thorn roots', 'ice thorns', 'frost needles']);
  assert.equal(new Set(GROWTHS.map((g) => g.tones.join())).size, 4);
  for (const g of GROWTHS) {
    assert.equal(g.tones.length, 3);
    for (const c of g.tones) { assert.match(c, /^#[0-9A-F]{6}$/); assert.notEqual(c, '#B9A87B'); }
    assert.ok(g.n >= 3 && g.n <= 5 && g.base >= 2 && g.base <= 5, g.name);
  }
});

test('the shaft of light: at the start of every stage after the Surface, 310 px high', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 8, 9, 13, 17].map(isLight), [false, false, false, false, true, false, false, true, true, true]);
  assert.equal(T.LIGHT_XS.length * T.LIGHT_DY, 310);
  assert.equal(lightTop(5), -stageBase(5) - 310);
  assert.equal(lightTop(4), -stageBase(4), 'without one, the first block of the stage');
});

test('the colours: those of the light in the shaft, those of the Deep above it, mixed over its two highest rocks', () => {
  const top = lightTop(5), deep = BIOMES[0];
  assert.deepEqual(paletteAt(5, top + 2 * T.LIGHT_DY), LIGHT, 'below its two highest rocks: the light');
  assert.deepEqual(paletteAt(5, top - 1), deep, 'above it: the Deep');
  const half = paletteAt(5, top + T.LIGHT_DY);
  assert.ok(half.bg !== LIGHT.bg && half.bg !== deep.bg && /^#[0-9A-F]{6}$/.test(half.bg), `half way: ${half.bg}`);
  assert.equal(half.rock.length, 3);
  for (const s of [1, 2, 3, 4, 6]) assert.equal(paletteAt(s, -stageBase(s) - 100), BIOMES[biomeOf(s)], `stage ${s}: its biome`);
  assert.equal(paletteAt(5, lightTop(5) - 400), deep);
  assert.ok(LIGHT.column, 'a column of light in the backdrop');
});

test('every biome and the shaft of light have a light from above and something that drifts in the air', () => {
  for (const b of [...BIOMES, LIGHT]) {
    assert.match(b.sky, /^#[0-9A-F]{6}$/);
    assert.notEqual(b.sky, '#B9A87B', 'not the gold of the seeker');
    assert.equal(b.drift.tones.length, 3);
    for (const c of b.drift.tones) { assert.match(c, /^#[0-9A-F]{6}$/); assert.notEqual(c, '#B9A87B'); }
    assert.ok(Number.isFinite(b.drift.vy) && b.drift.sway >= 0);
  }
  assert.ok(BIOMES[0].drift.vy < 0 && BIOMES[3].drift.vy > 0, 'embers rise in the Deep, snow falls on the Surface');
  assert.equal(new Set(BIOMES.map((b) => b.sky)).size, 4, 'each biome its own light');
});

test('skyOf: the light of the biome a stage begins in, gold before a shaft of light', () => {
  assert.equal(skyOf(1), BIOMES[0].sky);
  assert.equal(skyOf(4), BIOMES[3].sky);
  assert.equal(skyOf(5), LIGHT.sky);
  assert.equal(skyOf(6), BIOMES[1].sky);
});

test('hexMix mixes two colours, and the colours of a shaft of light carry sky and drift along', () => {
  assert.equal(hexMix('#000000', '#FFFFFF', 0), '#000000');
  assert.equal(hexMix('#000000', '#FFFFFF', 1), '#FFFFFF');
  assert.equal(hexMix('#102030', '#304050', 0.5), '#203040');
  const top = lightTop(5), half = paletteAt(5, top + T.LIGHT_DY);
  assert.match(half.sky, /^#[0-9A-F]{6}$/);
  assert.ok(half.sky !== LIGHT.sky && half.sky !== BIOMES[0].sky);
  assert.equal(paletteAt(5, top + 1.5 * T.LIGHT_DY).drift, LIGHT.drift);
  assert.equal(paletteAt(5, top + 0.5 * T.LIGHT_DY).drift, BIOMES[0].drift);
});
