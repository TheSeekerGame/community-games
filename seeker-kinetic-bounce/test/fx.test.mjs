import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, step } from '../src/sim.js';
import { BIOMES, hexMix } from '../src/stages.js';
import { extend, stringY } from '../src/gen.js';
import { makeFb, col, veil, rgb } from '../src/render/fb.js';
import { createFx, fxEvents, fxTick, shakeY, drawFx, drawFlash, showCard, clock, nudgeOf } from '../src/render/fx.js';
import { SIGNS } from '../src/render/hud.js';
import { veilTones, powerTones, BOMB } from '../src/render/world.js';

const ON = { shake: true, softFlash: false }, pal = BIOMES[0];
const still = () => { const st = createRun(1); return st; };

test('veil mixes an area towards a colour', () => {
  const fb = makeFb(4, 4);
  fb.px.fill(rgb('#000000'));
  veil(fb, -1, -1, 3, 3, rgb('#FFFFFF'), 0.5);
  assert.equal(fb.px[0], rgb('#808080'));
  assert.equal(fb.px[3], rgb('#000000'));
});

test('a shattered block leaves shards of 2 to 3 px in its own colours, and they fall', () => {
  const fx = createFx();
  fxEvents(fx, [{ type: 'shatter', kind: 'rock', x: 90, y: -50, w: 30, h: 30, a: 0 }], still(), pal, ON);
  assert.ok(fx.parts.length >= 8);
  for (const p of fx.parts) { assert.ok(p.size === 2 || p.size === 3); assert.ok(pal.rock.includes(p.c)); }
  const y0 = fx.parts.map((p) => p.y);
  for (let i = 0; i < 80; i++) fxTick(fx, still());
  assert.equal(fx.parts.length, 0, 'particles end');
  const ice = createFx();
  fxEvents(ice, [{ type: 'shatter', kind: 'ice', x: 90, y: -50, w: 24, h: 24, a: 0 }], still(), pal, ON);
  assert.ok(ice.parts.every((p) => !pal.rock.includes(p.c)));
  assert.ok(y0.length > 0);
});

test('a hit shakes the picture by at most 3 px and flashes for exactly one animation frame', () => {
  const fx = createFx(), st = still();
  fxEvents(fx, [{ type: 'hurt', cause: 'flood', hearts: 2 }], st, pal, ON);
  assert.equal(fx.flash, T.ANIM);
  let moved = false;
  for (let tick = 0; tick < 200; tick++) {
    const s = shakeY(fx, tick);
    assert.ok(Math.abs(s) <= T.SHAKE_MAX && Number.isInteger(s));
    if (s) moved = true;
    assert.equal(shakeY(fx, tick - tick % T.ANIM), s, 'steps on the 12 fps grid');
    fxTick(fx, st);
    if (tick === T.ANIM - 1) assert.equal(fx.flash, 0);
  }
  assert.ok(moved);
  assert.equal(shakeY(fx, 5), 0, 'the shake has ended');
});

test('with shaking switched off the picture stays still', () => {
  const fx = createFx();
  fxEvents(fx, [{ type: 'hurt', cause: 'flood', hearts: 2 }], still(), pal, { shake: false, softFlash: false });
  for (let tick = 0; tick < 40; tick++) assert.equal(shakeY(fx, tick), 0);
});

test('the flash brightens the whole picture; the soft setting much less', () => {
  const full = makeFb(4, 4), soft = makeFb(4, 4), fx = createFx();
  full.px.fill(col('#0F0E16')); soft.px.fill(col('#0F0E16'));
  drawFlash(full, fx, false);
  assert.equal(full.px[0], col('#0F0E16'), 'no flash, no change');
  fx.flash = T.ANIM;
  drawFlash(full, fx, false); drawFlash(soft, fx, true);
  const red = (v) => v & 255;
  assert.ok(red(full.px[5]) > 180);
  assert.ok(red(soft.px[5]) > red(col('#0F0E16')) && red(soft.px[5]) < 100);
});

test('a white flash marks the start of a new cycle, not every stage', () => {
  const a = createFx(), b = createFx();
  fxEvents(a, [{ type: 'stage', stage: 2, bonus: 3500, seconds: 41.9, unhurt: 500 }], still(), pal, ON);
  fxEvents(b, [{ type: 'stage', stage: 5, bonus: 2000, seconds: 83, unhurt: 0 }], still(), pal, ON);
  assert.equal(a.flash, 0);
  assert.equal(b.flash, T.ANIM);
});

test('the end of a stage shows its tally in a panel: the time, what it paid, and whether he came through unhurt', () => {
  const a = createFx(), b = createFx();
  fxEvents(a, [{ type: 'stage', stage: 2, bonus: 3500, seconds: 41.9, unhurt: 500 }], still(), pal, ON);
  fxEvents(b, [{ type: 'stage', stage: 5, bonus: 2000, seconds: 83, unhurt: 0 }], still(), pal, ON);
  assert.deepEqual([a.card, a.cardT], [{ sign: null, title: 'STAGE 2', text: '0:41  +3500  UNHURT +500' }, T.CARD_TICKS]);
  assert.deepEqual(b.card, { sign: null, title: 'STAGE 5', text: '1:23  +2000' });
  assert.deepEqual([0, 9.99, 60, 754.2].map(clock), ['0:00', '0:09', '1:00', '12:34']);
});

test('a clean landing throws more sparks than a plain one', () => {
  const plain = createFx(), clean = createFx();
  fxEvents(plain, [{ type: 'land', x: 90, y: 0, block: 2, fresh: true, chain: 1, clean: false }], still(), pal, ON);
  fxEvents(clean, [{ type: 'land', x: 90, y: 0, block: 2, fresh: true, chain: 1, clean: true }], still(), pal, ON);
  assert.equal(clean.parts.length, plain.parts.length + 6);
});

test('a flight leaves a trail, and everything can be drawn', () => {
  const st = createRun(1), fx = createFx(), fb = makeFb(180, 320);
  step(st, { press: true });
  for (let i = 0; i < 40; i++) { fxEvents(fx, step(st, null), st, pal, ON); fxTick(fx, st); }
  assert.ok(fx.parts.length >= 3);
  drawFx(fb, fx, Math.round(st.seeker.y) - 160);
  assert.ok(fb.px.some((v) => v !== 0));
});

test('every event of the simulation is accepted', () => {
  const fx = createFx(), st = still();
  const types = ['launch', 'land', 'mote', 'bounce', 'kick', 'crack', 'geyser', 'hurt', 'shell', 'catch', 'gameover', 'mult', 'flood', 'wind', 'grip'];
  fxEvents(fx, types.map((type) => ({ type, x: 90, y: 0, hearts: 1 })), st, pal, ON);
  fxEvents(fx, [{ type: 'powerup', kind: 'surge', x: 90, y: 0 }, { type: 'shatter', kind: 'ceiling', x: 90, y: 0, w: 180, h: 216, a: 0 }], st, pal, ON);
  assert.equal(fx.card.title, 'SURGE');
  assert.ok(fx.parts.length > 40);
});

test('a power-up shows a panel with its sign, its name and what it does, for 3 beats', () => {
  const st = still();
  const texts = {
    shell: ['SHELL', 'Blocks the next hit'], attune: ['ATTUNEMENT', 'Light counts double'], still: ['STILLNESS', 'Slows time and flood'],
    visor: ['VISOR', 'Shows your path'], surge: ['SURGE', 'Hurls you upward'], heart: ['HEART', 'One more heart'],
  };
  assert.deepEqual(Object.keys(texts).sort(), [...T.POWERS].sort());
  for (const kind of T.POWERS) {
    const fx = createFx();
    assert.deepEqual([fx.card, fx.cardT], [null, 0]);
    fxEvents(fx, [{ type: 'powerup', kind, x: 90, y: 0, points: 0 }], st, pal, ON);
    assert.deepEqual([fx.card.title, fx.card.text], texts[kind]);
    assert.equal(fx.card.sign, SIGNS[kind]);
    assert.equal(fx.cardT, 3 * T.BEAT);
    for (let i = 0; i < 3 * T.BEAT; i++) fxTick(fx, st);
    assert.equal(fx.cardT, 0);
  }
  const spare = createFx();
  fxEvents(spare, [{ type: 'powerup', kind: 'heart', x: 90, y: 0, points: 500 }], st, pal, ON);
  assert.deepEqual([spare.card.title, spare.card.text], ['HEART', '+500']);
});

test('there is one panel at a time: the later one takes its place', () => {
  const fx = createFx(), st = still();
  fxEvents(fx, [{ type: 'stage', stage: 2, bonus: 1000, seconds: 50, unhurt: 0 }], st, pal, ON);
  assert.equal(fx.card.title, 'STAGE 2');
  fxEvents(fx, [{ type: 'powerup', kind: 'visor', x: 90, y: 0, points: 0 }], st, pal, ON);
  assert.equal(fx.card.title, 'VISOR');
  fxEvents(fx, [{ type: 'stage', stage: 3, bonus: 2000, seconds: 50, unhurt: 0 }], st, pal, ON);
  assert.equal(fx.card.title, 'STAGE 3');
  showCard(fx, null, 'HEART', '+500');
  assert.deepEqual([fx.card, fx.cardT], [{ sign: null, title: 'HEART', text: '+500' }, T.CARD_TICKS]);
  assert.ok(!('banner' in fx), 'and there is no banner beside it any more');
});

test('a landing on a new block rings and throws more sparks the higher the multiplier; the ring widens, thins out and is gone', () => {
  const land = (o, mult = 1) => {
    const fx = createFx(), st = still();
    st.mult = mult;
    fxEvents(fx, [{ type: 'land', x: 90, y: 0, block: 99, fresh: true, chain: 1, clean: false, ...o }], st, pal, ON);
    return fx;
  };
  const plain = land({}), clean = land({ clean: true }), old = land({ fresh: false });
  assert.deepEqual(plain.rings.map((r) => [r.r0, r.r1, r.c]), [[2, 7, pal.rock[2]]]);
  assert.deepEqual(clean.rings.map((r) => [r.r0, r.r1, r.c]), [[2, 10, '#ABE3D9']], 'a clean landing rings wider, in the light of the display');
  assert.equal(old.rings.length, 0, 'a block he stood on before does not ring');
  assert.deepEqual([1, 2, 3, 5].map((m) => land({}, m).parts.length), [4, 6, 8, 12]);
  assert.equal(land({ fresh: false }, 5).parts.length, 4, 'an old block gives the plain sparks at every multiplier');
  const count = (fx) => { const fb = makeFb(180, 320); const before = fx.parts; fx.parts = []; drawFx(fb, fx, -160); fx.parts = before; return fb.px.filter((v) => v === col(pal.rock[2])).length; };
  const st = still(), seen = [];
  for (let t = 0; t < T.RING_TICKS; t++) { seen.push(count(plain)); fxTick(plain, st); }
  assert.ok(seen[0] >= 8 && seen[5] > seen[0], `it widens: ${seen[0]} pixels, then ${seen[5]}`);
  assert.ok(seen[T.RING_TICKS - 1] < seen[5], 'and thins out towards its end');
  assert.equal(plain.rings.length, 0, `gone after ${T.RING_TICKS} ticks`);
});

test('a block gives way under a landing and kicks back at a launch, by a pixel or two, and springs back', () => {
  const st = still(), b = st.blocks[0];
  const fx = createFx();
  assert.equal(nudgeOf(fx), null);
  fxEvents(fx, [{ type: 'land', x: b.x, y: b.y - 40, block: b.id, fresh: true, chain: 1, clean: false }], st, pal, ON);
  assert.deepEqual(nudgeOf(fx), { id: b.id, x: 0, y: 2 }, 'away from where he landed: he came from above, the block gives way downward');
  const path = [];
  for (let t = 0; t < T.NUDGE_TICKS; t++) { fxTick(fx, st); path.push(nudgeOf(fx) ? nudgeOf(fx).y : 0); }
  assert.deepEqual([path[0], path[3], path.at(-1)], [2, 1, 0]);
  assert.ok(path.every((y, i) => i === 0 || y <= path[i - 1]), 'it only comes back');
  assert.equal(fx.nudge, null);
  fxEvents(fx, [{ type: 'launch', x: 90, y: 0, nx: 1, ny: 0, wound: false, block: b.id }], st, pal, ON);
  assert.deepEqual(nudgeOf(fx), { id: b.id, x: -1, y: 0 }, 'against the launch');
  fxEvents(fx, [{ type: 'launch', x: 90, y: 0, nx: 0, ny: -1, wound: true, block: b.id }], st, pal, ON);
  assert.deepEqual(nudgeOf(fx), { id: b.id, x: 0, y: 2 }, 'a wound launch kicks harder');
  fxEvents(fx, [{ type: 'land', x: 90, y: 0, block: 12345, fresh: true, chain: 1, clean: false }], st, pal, ON);
  assert.equal(nudgeOf(fx).id, b.id, 'a block that is gone nudges nothing');
});

test('a wound launch throws more dust and jolts the picture for one frame, unless shaking is off', () => {
  const launch = (wound, settings = ON) => {
    const fx = createFx();
    fxEvents(fx, [{ type: 'launch', x: 90, y: 0, nx: 0, ny: -1, wound, block: 1 }], still(), pal, settings);
    return fx;
  };
  assert.deepEqual([launch(false).parts.length, launch(true).parts.length], [3, 7]);
  assert.deepEqual([launch(false).shake, launch(true).shake, launch(true, { shake: false, softFlash: false }).shake], [0, T.ANIM, 0]);
  const hit = createFx();
  fxEvents(hit, [{ type: 'hurt', cause: 'wall', hearts: 2 }, { type: 'launch', x: 90, y: 0, nx: 0, ny: -1, wound: true, block: 1 }], still(), pal, ON);
  assert.equal(hit.shake, 3 * T.ANIM, 'it never shortens a shake that is under way');
});

test('a level of the multiplier: a wide ring, sparks that grow with the level, and the display stays lit for a beat', () => {
  const fx = createFx(), st = still();
  fxEvents(fx, [{ type: 'mult', mult: 3, x: 90, y: 0 }], st, pal, ON);
  assert.deepEqual(fx.rings.map((r) => [r.r0, r.r1, r.c]), [[4, 18, '#ABE3D9']]);
  assert.equal(fx.parts.length, 12);
  assert.equal(fx.multT, T.BEAT);
  for (let t = 0; t < T.BEAT - 1; t++) fxTick(fx, st);
  assert.equal(fx.multT, 1);
  fxTick(fx, st); fxTick(fx, st);
  assert.equal(fx.multT, 0);
  const five = createFx();
  fxEvents(five, [{ type: 'mult', mult: 5, x: 90, y: 0 }], st, pal, ON);
  assert.equal(five.parts.length, 16);
});

test('a string that lets go: a flat double ring widens across the shaft for 1.2 beats, and sparks in the light of the new stage sink through the broken ceiling', () => {
  const fx = createFx(), st = createRun(3), tundra = BIOMES[1], long = Math.round(1.2 * T.BEAT);
  st.seeker.y = stringY(1) + 100;
  extend(st);
  st.seeker.x = 70; st.stage = 2;
  fxEvents(fx, [{ type: 'stage', stage: 2, bonus: 1000, seconds: 50, unhurt: 0 }], st, tundra, ON);
  assert.deepEqual(fx.rings.map((r) => [r.x, r.y, r.r0, r.r1, r.c, r.ticks, r.flat]), [
    [70, stringY(1), 8, 152, '#F5FAFD', long, 0.45],
    [70, stringY(1), 6.4, 121.6, hexMix(tundra.sky, '#F0F2E8', 0.3), long, 0.45],
  ]);
  const sparks = fx.parts.filter((p) => p.size === 1);
  assert.equal(sparks.length, 46);
  for (const p of sparks) {
    assert.ok(p.c === tundra.sky || p.c === '#F0F2E8');
    assert.ok(p.y <= stringY(1) - T.CEIL_GAP && p.y >= stringY(1) - T.CEIL_GAP - 60 && p.x >= T.WALL && p.x <= T.VIEW_W - T.WALL, `${p.x}/${p.y}`);
    assert.ok(p.vy > 0 && !p.grav && p.glow === true, 'they sink slowly, and glow');
  }
  assert.ok(sparks.some((p) => p.c === tundra.sky) && sparks.some((p) => p.c === '#F0F2E8'));
  // the ring is flat, widens, and outlasts the ring of a landing
  for (let i = 0; i < 10; i++) fxTick(fx, st);
  const fb = makeFb(180, 320), top = stringY(1) - 160;
  fb.px.fill(rgb('#000000'));
  fx.parts = [];
  drawFx(fb, fx, top);
  let x0 = 999, x1 = -1, y0 = 999, y1 = -1;
  for (let y = 0; y < 320; y++) for (let x = 0; x < 180; x++) if (fb.px[y * 180 + x] === col('#F5FAFD')) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const rad = 8 + 144 * 10 / long;
  assert.ok(Math.abs((x1 - x0) / 2 - rad) <= 1.5, `${rad} wide: ${x0} to ${x1}`);
  assert.ok(Math.abs((y1 - y0) / 2 - rad * 0.45) <= 1.5, `and flat: ${y0} to ${y1}`);
  assert.ok(Math.abs((y0 + y1) / 2 - 160) <= 1, 'around the string');
  for (let i = 10; i < T.RING_TICKS + 4; i++) fxTick(fx, st);
  assert.equal(fx.rings.length, 2, 'still there when the ring of a landing would be gone');
  for (let i = 0; i < long; i++) fxTick(fx, st);
  assert.equal(fx.rings.length, 0);
});

test('the veil above a string comes apart in wisps of its own tones that drift off to the sides', () => {
  const fx = createFx(), st = createRun(3), tundra = BIOMES[1];
  st.stage = 2;                                           // the string of stage 1 has just let go
  fxEvents(fx, [{ type: 'shatter', kind: 'ceiling', x: 90, y: -1000, w: 180, h: 216, a: 0 }], st, tundra, ON);
  const tones = veilTones(tundra, 1);
  assert.equal(fx.parts.length, 40);
  for (const p of fx.parts) {
    assert.ok(tones.includes(p.c) && !tundra.rock.includes(p.c), 'cloud, not rock');
    assert.ok((p.size === 2 || p.size === 3) && !p.grav && !p.glow);
    assert.ok(p.y <= -994 && p.y >= -1046 && p.x >= T.WALL && p.x <= T.VIEW_W - T.WALL);
  }
  for (const tone of tones) assert.ok(fx.parts.some((p) => p.c === tone));
  assert.ok(fx.parts.some((p) => p.vx < -0.5) && fx.parts.some((p) => p.vx > 0.5), 'to both sides');
  // a rock that shatters still leaves shards of rock that fall
  const rock = createFx();
  fxEvents(rock, [{ type: 'shatter', kind: 'rock', x: 90, y: -50, w: 30, h: 30, a: 0 }], st, tundra, ON);
  assert.ok(rock.parts.length === 12 && rock.parts.every((p) => p.grav && tundra.rock.includes(p.c)));
});

test('a power-up that is taken flies apart in sparks of pale light and of its own', () => {
  for (const kind of T.POWERS) {
    const fx = createFx();
    fxEvents(fx, [{ type: 'powerup', kind, x: 90, y: 0, points: 0 }], still(), pal, ON);
    const own = powerTones(kind)[2];
    assert.equal(fx.parts.length, 10);
    assert.ok(fx.parts.every((p) => p.c === own || p.c === '#F5FAFD') && fx.parts.some((p) => p.c === own), kind);
  }
});

test('an ember bomb: lit, sparks fly from it; on every tick one rises; the blast throws a ring of fire, embers that glow and dark chunks, and shakes the picture unless shaking is off', () => {
  const fx = createFx();
  fxEvents(fx, [{ type: 'fuse', x: 90, y: 0, block: 2 }], still(), pal, ON);
  assert.ok(fx.parts.length >= 5 && fx.parts.every((p) => p.glow), 'sparks that glow');
  fx.parts = [];
  fxEvents(fx, [{ type: 'tick', x: 90, y: 0, n: 3, left: 10 }], still(), pal, ON);
  assert.ok(fx.parts.length === 1 && fx.parts[0].vy < 0, 'one spark that rises');
  const blast = createFx();
  fxEvents(blast, [{ type: 'blast', x: 90, y: 0, w: 24, h: 24, a: 0, hit: true }], still(), pal, ON);
  assert.deepEqual(blast.rings.map((r) => r.c), [BOMB.spark, '#FFE6B8']);
  assert.ok(blast.parts.filter((p) => p.glow).length >= 20, 'embers that glow');
  assert.ok(blast.parts.some((p) => [BOMB.deep, BOMB.body, BOMB.rim].includes(p.c) && p.size >= 2), 'chunks of the rock');
  assert.ok(blast.shake > 0);
  const calm = createFx();
  fxEvents(calm, [{ type: 'blast', x: 90, y: 0, w: 24, h: 24, a: 0, hit: true }], still(), pal, { ...ON, shake: false });
  assert.equal(calm.shake, 0);
});
