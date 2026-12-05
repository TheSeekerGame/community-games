import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, warpToStage, stageProgress } from '../src/sim.js';
import { BIOMES, LIGHT, paletteAt, stageBase, stageRoute } from '../src/stages.js';
import { addBlock, extend, stringY } from '../src/gen.js';
import { makeFb, col } from '../src/render/fb.js';
import { makeLight, lightEvents, lightTick, litPalette, drawLight, airAt, SELF } from '../src/render/light.js';
import { powerTones } from '../src/render/world.js';

const W = T.VIEW_W, H = 320, GREY = col('#808080'), pal = BIOMES[2];
const lum = (p) => (p & 255) + ((p >>> 8) & 255) + ((p >>> 16) & 255);

// An empty shaft: no rock, nothing that glows, the seeker fallen (he gives no light), the flood far below.
function bare(seed = 1) {
  const st = createRun(seed);
  st.blocks = []; st.motes = []; st.powerups = []; st.hazards = []; st.enemies = []; st.gates = [];
  st.mode = 'dead'; st.flood.y = st.seeker.y + 5000;
  return st;
}
const topOf = (st) => Math.round(st.seeker.y - H * 0.6);

// A grey picture in the light of this run.
function lit(st, lt = null, soft = false, palette = pal) {
  const fb = makeFb(W, H);
  fb.px.fill(GREY);
  drawLight(fb, st, topOf(st), palette, lt, soft);
  return fb;
}
const rowMean = (fb, y, x0 = T.WALL, x1 = W - T.WALL) => { let s = 0; for (let x = x0; x < x1; x++) s += lum(fb.px[y * W + x]); return s / (x1 - x0); };

test('the shaft is bright above, dark below, and darker towards its walls', () => {
  const fb = lit(bare());
  assert.ok(rowMean(fb, 8) > lum(GREY), 'the upper edge is brighter than the picture was');
  assert.ok(rowMean(fb, H - 8) < 0.7 * lum(GREY), `the lower edge has lost its light: ${rowMean(fb, H - 8)}`);
  for (let y = 40; y < H; y += 40) assert.ok(rowMean(fb, y) < rowMean(fb, y - 32), `row ${y} is darker than the one 32 px above it`);
  assert.ok(lum(fb.px[(H - 8) * W + 2]) < lum(fb.px[(H - 8) * W + 90]), 'at the wall it is darker than in the middle');
});

test('the glow at the upper edge grows with the way through the stage', () => {
  const a = bare(), b = bare();
  b.maxM = Math.floor((stageBase(1) + 0.95 * stageRoute(1)) / T.M);
  assert.ok(stageProgress(b) > 0.9 && stageProgress(a) < 0.1);
  assert.ok(rowMean(lit(b), 2) > rowMean(lit(a), 2) + 4);
});

test('a rock stands in the beams and throws its shadow down them; the shadow fades', () => {
  const a = bare(), b = bare();
  const y = a.seeker.y - 120;
  addBlock(b, { x: 90, y, w: 30, beats: 8, dir: 1, phase: 0, route: true });
  const fa = lit(a), fb = lit(b), row = y - topOf(a);
  let darker = 0, brighter = 0;
  for (let dy = 24; dy < 60; dy++) for (let x = T.WALL; x < W - T.WALL; x++) {
    const i = (row + dy) * W + x;
    if (lum(fb.px[i]) < lum(fa.px[i])) darker++; else if (lum(fb.px[i]) > lum(fa.px[i])) brighter++;
  }
  assert.ok(darker > 300, `pixels in its shadow: ${darker}`);
  assert.equal(brighter, 0, 'a rock makes nothing brighter');
  // the shadow leans to the left on its way down (the beams fall from the upper right)
  const mid = (dy) => { let s = 0, n = 0; for (let x = 0; x < W; x++) if (lum(fb.px[(row + dy) * W + x]) < lum(fa.px[(row + dy) * W + x])) { s += x; n++; } return s / n; };
  assert.ok(mid(60) < mid(24) - 6, `${mid(24)} → ${mid(60)}`);
  const loss = (dy) => { let s = 0; for (let x = 0; x < W; x++) s += lum(fa.px[(row + dy) * W + x]) - lum(fb.px[(row + dy) * W + x]); return s; };
  assert.ok(loss(150) < loss(30) / 4, 'far below it has all but gone');
  assert.deepEqual(fb.px.subarray(0, (row - 30) * W), fa.px.subarray(0, (row - 30) * W), 'nothing changes above the rock');
});

test('the seeker carries a light: around him the dark gives way', () => {
  const dark = bare(), st = bare();
  st.mode = 'fly';
  const a = lit(dark), b = lit(st), x = Math.round(st.seeker.x), y = Math.round(st.seeker.y) - topOf(st);
  for (const [dx, dy] of [[0, 0], [14, 0], [-14, 6], [0, -20]]) assert.ok(lum(b.px[(y + dy) * W + x + dx]) > lum(a.px[(y + dy) * W + x + dx]) + 10, `${dx}/${dy}`);
  assert.equal(b.px[(y + 70) * W + x], a.px[(y + 70) * W + x], '70 px away his light has ended');
});

test('the flood throws its dark upward', () => {
  const far = bare(), near = bare();
  near.flood.y = topOf(near) + H - 30;
  const a = lit(far), b = lit(near), fy = H - 30;
  assert.ok(rowMean(b, fy - 10) < rowMean(a, fy - 10) - 10);
  assert.ok(rowMean(b, fy - 60) < rowMean(a, fy - 60));
  assert.equal(rowMean(b, fy - 90), rowMean(a, fy - 90), '90 px above it nothing is left of that');
});

test('what is light itself in the shaft is never dimmed', () => {
  assert.deepEqual(SELF, ['#ABE3D9', '#F0F2E8', '#91CBDE', '#D6EDF5', '#F5FAFD', '#8A919E']);
  const st = bare(), fb = makeFb(W, H);
  fb.px.fill(GREY);
  SELF.forEach((hex, i) => { for (const y of [5, 150, H - 3]) for (const x of [3, 60 + i, 176]) fb.px[y * W + x + i] = col(hex); });
  drawLight(fb, st, topOf(st), pal);
  SELF.forEach((hex, i) => { for (const y of [5, 150, H - 3]) for (const x of [3, 60 + i, 176]) assert.equal(fb.px[y * W + x + i], col(hex), `${hex} at ${x + i}/${y}`); });
  assert.ok(lum(fb.px[(H - 3) * W + 100]) < lum(GREY), 'while the grey around it is');
});

test('an enemy keeps its own colours in the dark, without glowing', () => {
  const a = bare(), b = bare();
  b.enemies.push({ id: 9001, kind: 'bat', y: b.seeker.y + 100, phase: 0.3 });
  const fa = lit(a), fb = lit(b), row = 100 + Math.round(H * 0.6);
  let best = 0;
  for (let x = T.WALL; x < W - T.WALL; x++) best = Math.max(best, lum(fb.px[row * W + x]) - lum(fa.px[row * W + x]));
  assert.ok(best > 30, `the dark gives way around it: ${best}`);
  for (let x = 0; x < W; x++) assert.ok(lum(fb.px[row * W + x]) <= lum(GREY), 'but nothing gets brighter than it was drawn');
});

test('the light reads the run and never changes it; the same run gives the same picture', () => {
  const st = createRun(4), lt = makeLight();
  warpToStage(st, 3);
  lightEvents(lt, [{ type: 'land', fresh: true, x: 80, y: st.seeker.y }], st);
  const before = JSON.stringify(st), light = JSON.stringify(lt);
  const a = lit(st, lt), b = lit(st, lt);
  assert.equal(JSON.stringify(st), before);
  assert.equal(JSON.stringify(lt), light, 'nor its own memory');
  assert.deepEqual(a.px, b.px);
  // the beams wander with the clock of the run, on the 12 fps grid: seen in an empty shaft with nothing else that moves
  const empty = bare(), still = { ...pal, drift: undefined };
  empty.tick = T.BEAT * 8;
  const first = lit(empty, null, false, still);
  empty.tick += T.ANIM - 1;
  assert.deepEqual(lit(empty, null, false, still).px, first.px, 'they rest between two animation frames');
  empty.tick = T.BEAT * 40;
  assert.notDeepEqual(lit(empty, null, false, still).px, first.px, 'and have moved 32 beats later');
});

test('events flash and fade: a landing on new rock, a level of the multiplier, a power-up, a hit', () => {
  const st = bare(), lt = makeLight(), at = { x: 90, y: st.seeker.y - 60 };
  lightEvents(lt, [{ type: 'land', fresh: false, ...at }], st);
  assert.equal(lt.lights.length, 0, 'rock he stood on before does not flash');
  lightEvents(lt, [{ type: 'land', fresh: true, ...at }], st);
  assert.equal(lt.lights.length, 1);
  const dark = lit(st), flash = lit(st, lt), i = (Math.round(at.y) - topOf(st)) * W + 90;
  assert.ok(lum(flash.px[i]) > lum(dark.px[i]) + 20);
  let last = lum(flash.px[i]);
  for (let n = 0; n < 6; n++) lightTick(lt);
  assert.ok(lum(lit(st, lt).px[i]) < last, 'it fades');
  for (let n = 0; n < 40; n++) lightTick(lt);
  assert.equal(lt.lights.length, 0, 'and is gone');
  assert.deepEqual(lit(st, lt).px, dark.px);
  for (const e of [{ type: 'mult', mult: 2 }, { type: 'powerup', kind: 'shell' }, { type: 'mote' }, { type: 'shell' }, { type: 'launch', wound: true }, { type: 'hurt', cause: 'bat' }]) {
    const one = makeLight();
    lightEvents(one, [{ ...e, ...at }], st);
    assert.equal(one.lights.length, 1, e.type);
  }
  const plain = makeLight();
  lightEvents(plain, [{ type: 'launch', wound: false, ...at }, { type: 'bounce', ...at }], st);
  assert.equal(plain.lights.length, 0);
  const hurt = makeLight();
  lightEvents(hurt, [{ type: 'hurt', cause: 'bat' }], st);
  const red = hurt.lights[0].c;
  assert.ok(red[0] > 2 * red[1] && red[0] > 2 * red[2], 'a hit flashes red');
  assert.deepEqual([hurt.lights[0].x, hurt.lights[0].y], [st.seeker.x, st.seeker.y], 'around him');
  const bomb = makeLight();
  lightEvents(bomb, [{ type: 'blast', x: 60, y: at.y }], st);
  const fire = bomb.lights[0];
  assert.ok(fire && fire.r > 50 && fire.c[0] > fire.c[2] + 100 && fire.x === 60, 'a blast lights up the shaft around it, warm');
});

// A run whose first string has just let go.
function released() {
  const st = createRun(3), lt = makeLight();
  st.seeker.y = stringY(1) + 100;
  extend(st);
  st.stage = 2; st.gates[0].open = true; st.seeker.y = stringY(1) - 40; st.seeker.x = 90; st.mode = 'cata'; st.flood.y = st.seeker.y + 5000;
  lightEvents(lt, [{ type: 'stage', stage: 2, bonus: 0, seconds: 30, unhurt: 0 }], st);
  return { st, lt };
}

test('after a string has let go the colours of the old stage turn into those of the new one, in steps', () => {
  const { st, lt } = released(), y = st.seeker.y, old = paletteAt(1, y), now = paletteAt(2, y);
  assert.deepEqual(lt.release, { tick: st.tick, stage: 1, x: 90, y: stringY(1) });
  const at0 = litPalette(lt, st, y);
  for (const k of ['bg', 'far', 'wall', 'wallRim', 'accent', 'glow']) assert.equal(at0[k], old[k], k);
  assert.equal(at0.sky, now.sky, 'but the light of the new stage falls in at once');
  assert.deepEqual(at0.rock, old.rock);
  const seen = new Set();
  for (let t = 0; t < 1.5 * T.BEAT; t++) { seen.add(litPalette(lt, st, y).bg); st.tick++; }
  assert.ok(seen.size > 8 && seen.size <= 17, `${seen.size} steps`);
  assert.ok(seen.has(old.bg) && !seen.has(now.bg));
  assert.equal(litPalette(lt, st, y), now, 'after a beat and a half: the new stage');
  st.tick -= T.BEAT;
  const half = litPalette(lt, st, y);
  assert.ok(half.bg !== old.bg && half.bg !== now.bg && /^#[0-9A-F]{6}$/.test(half.bg));
  assert.equal(half.drift, now.drift);
  st.stage = 3;
  assert.equal(litPalette(lt, st, y), paletteAt(3, y), 'a stage further on it is over');
  assert.equal(litPalette(makeLight(), st, y), paletteAt(3, y), 'and a run that began higher up has its colours at once');
  assert.equal(litPalette(null, st, y), paletteAt(3, y));
});

test('the moment a string lets go is bright, a column of light stands where he went, and both pass', () => {
  const { st, lt } = released(), quiet = lit(st);
  const full = lit(st, lt), soft = lit(st, lt, true), all = (fb) => { let s = 0; for (let y = 0; y < H; y++) s += rowMean(fb, y, 0, W); return s / H; };
  assert.ok(all(full) > all(quiet) + 100, 'one bright moment');
  assert.ok(all(soft) < all(full) - 40 && all(soft) > all(quiet), 'FLASHES SOFT tones it down');
  st.tick += Math.round(0.5 * T.BEAT);
  for (let n = 0; n < 0.5 * T.BEAT; n++) lightTick(lt);
  const later = lit(st, lt), row = Math.round(st.seeker.y) - topOf(st) + 20;
  assert.ok(lum(later.px[row * W + 90]) > lum(later.px[row * W + 40]) + 30, 'the column on his way');
  assert.ok(all(later) < all(full), 'the bright moment is over');
  assert.ok(rowMean(later, 100) > rowMean(lit(st), 100) + 5, 'the beams are stronger for a while than they would be without it');
  st.tick += 2 * T.BEAT;
  assert.deepEqual(lit(st, lt).px, lit(st).px, 'two beats on nothing is left of it');
});

// A run below its first string, the string 200 px down in the picture.
function below() {
  const st = createRun(3);
  st.seeker.y = stringY(1) + 100;
  extend(st);
  st.blocks = []; st.motes = []; st.hazards = []; st.enemies = []; st.powerups = [];
  st.mode = 'dead'; st.flood.y = st.seeker.y + 5000;
  return { st, top: stringY(1) - 200, row: 200 };
}
function litAt(st, top) { const fb = makeFb(W, H); fb.px.fill(GREY); drawLight(fb, st, top, BIOMES[0]); return fb; }

test('the veil above a string keeps its own colours: no beam in it, its shadow below it, and its glow falls a little way into the dark', () => {
  const { st, top, row } = below(), fb = litAt(st, top), edge = row - T.CEIL_GAP;
  for (const y of [edge - 150, edge - 100, edge - 30]) for (let x = 0; x < W; x++) assert.equal(fb.px[y * W + x], GREY, `the veil at ${x}/${y} is as it was drawn`);
  const open = structuredClone(st); open.gates[0].open = true;
  const free = litAt(open, top);
  assert.ok(rowMean(free, edge - 100) !== lum(GREY), 'without a veil the light of the shaft is here');
  assert.ok(rowMean(free, row + 30) > rowMean(fb, row + 30) + 10, 'below the veil lies its shadow');
  assert.ok(rowMean(fb, edge + 6) > rowMean(fb, edge + 20) + 8 && rowMean(fb, edge + 20) > rowMean(fb, row + 30), 'its glow fades on the way down');
  assert.ok(rowMean(fb, edge - 4) > lum(GREY) + 5 && rowMean(fb, edge - 4) < rowMean(fb, edge - 1), 'and swells in over its lowest clouds');
  assert.ok(rowMean(fb, row) > rowMean(fb, row + 40) + 20, 'the string is the brightest thing below it');
  assert.ok(lum(fb.px[row * W + T.NODE_X]) > lum(fb.px[row * W + 90]), 'its nodes glow most');
});

test('while the string holds him the light gathers: he and the string grow brighter, everything else darker', () => {
  const { st, top, row } = below(), free = structuredClone(st), held = structuredClone(st);
  for (const s of [free, held]) { s.seeker.x = 90; s.seeker.y = stringY(1) + 12; }
  free.mode = 'fly';
  held.mode = 'tether'; held.tether = { stage: 1, t: 56, x: 90, y: stringY(1) };
  const a = litAt(free, top), b = litAt(held, top);
  assert.ok(rowMean(b, H - 20) < rowMean(a, H - 20) - 10, 'the shaft below darkens');
  assert.ok(lum(b.px[(row + 12 + 30) * W + 90]) > lum(a.px[(row + 12 + 30) * W + 90]) + 20, 'his light reaches farther');
  assert.ok(lum(b.px[(row + 12 + 8) * W + 98]) > lum(a.px[(row + 12 + 8) * W + 98]) + 60, 'and is stronger');
  assert.ok(lum(b.px[(row - T.CEIL_GAP - 100) * W + 90]) > lum(a.px[(row - T.CEIL_GAP - 100) * W + 90]) + 20, 'but the veil above grows brighter');
});

test('lights of points, power-ups and growths swell on the beat', () => {
  const st = bare();
  st.mode = 'dead';
  st.powerups.push({ id: 5, kind: 'shell', x: 90, y: st.seeker.y + 110 });      // low in the picture, where no beam reaches
  st.tick = T.BEAT * 10;
  const on = lit(st), i = (Math.round(st.seeker.y + 110) - topOf(st)) * W + 96;
  st.tick += T.BEAT - T.ANIM;
  const off = lit(st);
  const dark = bare(); dark.tick = st.tick;
  assert.ok(lum(on.px[i]) > lum(off.px[i]), 'brightest on the beat');
  assert.ok(lum(off.px[i]) > lum(lit(dark).px[i]), 'and never out');
});

test('something drifts in the air of every biome: embers rise, snow falls, glitter only blinks; in three depths, on the 12 fps grid', () => {
  const st = bare(), top = topOf(st), span = H + 24;
  for (const p of [...BIOMES, LIGHT]) {
    const specks = airAt(st, top, H, p);
    assert.ok(specks.length <= 30 && specks.length >= (p.drift.blink ? 3 : 30), `${p.name}: ${specks.length}`);
    for (const a of specks) {
      assert.ok(a.x >= T.WALL && a.x < W - T.WALL && Number.isInteger(a.x) && Number.isInteger(a.y), `${a.x}/${a.y}`);
      assert.ok(p.drift.tones.includes(a.c));
    }
    assert.deepEqual(airAt(st, top, H, p), specks, 'the same tick, the same air');
  }
  assert.ok(airAt(st, top, H, BIOMES[2]).length < 20, 'most of the glitter rests at any moment');
  assert.deepEqual(airAt(st, top, H, { ...BIOMES[0], drift: undefined }), []);
  // a second later: every ember has risen, every flake has fallen, the near ones farthest
  const move = (p) => {
    const a = airAt(st, top, H, p); st.tick += T.TPS; const b = airAt(st, top, H, p); st.tick -= T.TPS;
    return a.map((q, i) => ((b[i].y - q.y) % span + span + span / 2) % span - span / 2);
  };
  const up = move(BIOMES[0]), down = move(BIOMES[3]);
  assert.ok(up.every((d) => d < 0 && d >= -8), `embers: ${up}`);
  assert.ok(down.every((d) => d > 0 && d <= 17), `snow: ${down}`);
  assert.equal(new Set(down).size >= 3, true, 'three depths, three speeds');
  st.tick += T.ANIM - 1;
  assert.deepEqual(airAt(st, top, H, BIOMES[0]), airAt({ ...st, tick: st.tick - T.ANIM + 1 }, top, H, BIOMES[0]), 'it rests between two animation frames');
  // the camera climbs 100 px: the air stays behind, the far specks least
  const a = airAt(st, top, H, BIOMES[0]), b = airAt(st, top - 100, H, BIOMES[0]);
  const shifts = new Set(a.map((q, i) => ((b[i].y - q.y) % span + span) % span));
  assert.deepEqual([...shifts].sort((x, y) => x - y), [45, 70, 95]);
  // nothing drifts in the fog of the flood
  st.flood.y = top + 200;
  const dry = airAt(st, top, H, BIOMES[0]);
  assert.ok(dry.length < 30 && dry.every((q) => q.y <= 194));
});

test('the air is drawn before the light: not on rock, not on the seeker, and never when the picture has no drift', () => {
  const st = bare(), top = topOf(st), surface = BIOMES[3], snow = col('#F5FAFD');
  const flakes = airAt(st, top, H, surface).filter((a) => a.c === '#F5FAFD' && a.y >= 0 && a.y < H);
  assert.ok(flakes.length >= 5);
  const fb = lit(st, null, false, surface);
  for (const a of flakes) assert.equal(fb.px[a.y * W + a.x], snow, `a flake at ${a.x}/${a.y}`);
  assert.ok(!lit(st, null, false, { ...surface, drift: undefined }).px.includes(snow));
  const one = flakes[0];
  addBlock(st, { x: one.x, y: one.y + top, w: 20, beats: 8, dir: 1, phase: 0, route: true });
  assert.notEqual(lit(st, null, false, surface).px[one.y * W + one.x], snow, 'a rock hides it');
  // the seeker flies to where the flake is, seen from the same height
  const from = (run) => { const fb2 = makeFb(W, H); fb2.px.fill(GREY); drawLight(fb2, run, top, surface); return fb2.px[one.y * W + one.x]; };
  st.blocks = [];
  assert.equal(from(st), snow);
  st.mode = 'fly'; st.seeker.x = one.x + 3; st.seeker.y = one.y + top + 4;
  assert.notEqual(from(st), snow, 'and none is drawn over him');
});

test('before and in a swell the flood glows violet along its surface, in spite of its own dark', () => {
  const calm = bare(), warn = bare(), swell = bare();
  for (const st of [calm, warn, swell]) st.flood.y = topOf(st) + H - 40;
  warn.flood.t = (T.BREATH - T.BREATH_SWELL_BEATS - 1) * T.BEAT;      // a beat before the swell
  swell.flood.t = (T.BREATH - T.BREATH_SWELL_BEATS + 1.5) * T.BEAT;   // in it
  const row = H - 40 - 3, at = (st) => lit(st).px[row * W + 90], rgb = (p) => [p & 255, (p >>> 8) & 255, (p >>> 16) & 255];
  const [c, w, s] = [calm, warn, swell].map(at).map(rgb);
  assert.ok(w[2] > c[2] + 10 && s[2] > w[2] + 10, `blue: ${c[2]} ${w[2]} ${s[2]}`);
  assert.ok(s[2] - c[2] > s[1] - c[1] && s[0] - c[0] > s[1] - c[1], 'violet: red and blue gain more than green');
  assert.deepEqual(rgb(lit(swell).px[(row - 40) * W + 90]), rgb(lit(calm).px[(row - 40) * W + 90]), 'only close to the surface');
});

test('sparks that glow light what is around them; other particles do not', () => {
  const st = bare(), y = st.seeker.y + 90, i = (Math.round(y) - topOf(st) + 2) * W + 90;
  const plain = lit(st), spark = makeFb(W, H), dull = makeFb(W, H);
  spark.px.fill(GREY); dull.px.fill(GREY);
  drawLight(spark, st, topOf(st), pal, null, false, [{ x: 90, y, c: '#8CA893', glow: true }]);
  drawLight(dull, st, topOf(st), pal, null, false, [{ x: 90, y, c: '#8CA893' }]);
  assert.ok(lum(spark.px[i]) > lum(plain.px[i]) + 20);
  assert.deepEqual(dull.px, plain.px);
});

test('every power-up glows in its own light, floating or on a rock, and flashes in it when it is taken', () => {
  const rgb = (p) => [p & 255, (p >>> 8) & 255, (p >>> 16) & 255], plain = bare(), y = plain.seeker.y + 100, i = (Math.round(y) - topOf(plain)) * W + 97;
  const dark = rgb(lit(plain).px[i]), gains = {};
  for (const kind of T.POWERS) {
    const st = bare();
    st.powerups.push({ id: 5, kind, x: 90, y });
    const gain = rgb(lit(st).px[i]).map((v, k) => v - dark[k]), light = [1, 3, 5].map((k) => parseInt(powerTones(kind)[2].slice(k, k + 2), 16));
    assert.ok(Math.max(...gain) > 25, `${kind} glows: ${gain}`);
    const top = light.indexOf(Math.max(...light)), low = light.indexOf(Math.min(...light));
    assert.ok(gain[top] > gain[low], `${kind} in its own colour: ${gain} for ${light}`);
    gains[kind] = gain.join();
    // the same on a rock of its own
    const rock = bare();
    addBlock(rock, { x: 90, y, w: 24, beats: 8, dir: 1, phase: 0, route: false }).gift = kind;
    const none = bare();
    addBlock(none, { x: 90, y, w: 24, beats: 8, dir: 1, phase: 0, route: false });
    const on = rgb(lit(rock).px[i]).map((v, k) => v - rgb(lit(none).px[i])[k]);
    assert.ok(on[top] > 25 && on[top] > on[low], `${kind} on a rock: ${on}`);
    // and the flash of taking it
    const lt = makeLight();
    lightEvents(lt, [{ type: 'powerup', kind, x: 90, y }], plain);
    assert.deepEqual(lt.lights[0].c, light, `${kind}: the flash has its colour`);
  }
  assert.equal(new Set(Object.values(gains)).size, T.POWERS.length, 'no two glow alike');
});
