import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, step, warpToStage, enemyAt } from '../src/sim.js';
import { BIOMES, GROWTHS, LIGHT, biomeOf, skyOf, hexMix } from '../src/stages.js';
import { extend, stringY } from '../src/gen.js';
import { makeFb, col } from '../src/render/fb.js';
import { makeCamera, updateCamera, drawWorld, veilTones, veilEdge, veilBank, powerTones } from '../src/render/world.js';
import { poseAt } from '../src/sim.js';
import { drawHud, text, textW, HUD_H, UI } from '../src/render/hud.js';
import { loadArt } from '../tools/art.mjs';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
const art = loadArt();

test('camera: the seeker sits at 60 % of the view height', () => {
  const st = createRun(1), cam = makeCamera();
  updateCamera(cam, st, 320);
  near(cam.y, st.seeker.y - 192);
});

test('camera: follows smoothly, up and down', () => {
  const st = createRun(1), cam = makeCamera();
  updateCamera(cam, st, 320);
  const y0 = cam.y;
  st.seeker.y -= 100;
  updateCamera(cam, st, 320);
  near(cam.y, y0 - 100 * T.CAM_EASE);
  const y1 = cam.y;
  st.seeker.y += 300;
  updateCamera(cam, st, 320);
  assert.ok(cam.y > y1);
});

test('camera: the lower edge is never more than 40 px below the flood', () => {
  const st = createRun(1), cam = makeCamera();
  st.flood.y = st.seeker.y + 50;
  updateCamera(cam, st, 320);
  near(cam.y + 320, st.flood.y + T.CAM_FLOOD);
});

test('text: measured and drawn width agree', () => {
  const fb = makeFb(180, 20);
  assert.equal(textW(art.font, 'SEEKER - kinetic bounce'), 82);
  assert.equal(textW(art.font, 'kinetic bounce'), 50);
  assert.equal(text(fb, art.font, 'skB', 10, 2, col('#F0F2E8')), 10 + textW(art.font, 'skB'));
  assert.ok(fb.px.includes(col('#F0F2E8')));
});

test('one frame shows walls, rock, seeker, flood and the display', () => {
  const st = createRun(1), cam = makeCamera(), fb = makeFb(180, 320), pal = BIOMES[0];
  st.flood.y = st.seeker.y + 100;
  updateCamera(cam, st, fb.h);
  drawWorld(fb, st, cam, art, pal);
  drawHud(fb, st, art.font);
  const has = (hex) => fb.px.includes(col(hex));
  assert.ok(has(pal.rock[1]), 'rock');
  assert.ok(has(pal.wall), 'wall');
  assert.ok(has('#010202'), 'flood');
  assert.ok(has(UI.heart), 'hearts');
  const gold = col('#B9A87B'), sx = st.seeker.x, sy = st.seeker.y - Math.round(cam.y);
  let n = 0;
  for (let y = 0; y < fb.h; y++) for (let x = 0; x < fb.w; x++) {
    if (fb.px[y * fb.w + x] !== gold) continue;
    n++;
    assert.ok(Math.abs(x - sx) <= 10 && Math.abs(y - sy) <= 14, `gold at ${x}/${y}, away from the seeker`);
  }
  assert.ok(n > 10, 'the seeker is drawn');
  assert.ok(HUD_H >= 11);
});

test('drawing works in every mode and never throws at the picture edges', () => {
  const st = createRun(2), cam = makeCamera(), fb = makeFb(180, 400);
  for (let i = 1; i <= 600; i++) {
    step(st, { press: i % 60 === 0 });
    updateCamera(cam, st, fb.h);
    if (i % 20 === 0) {
      fb.px.fill(0);
      drawWorld(fb, st, cam, art, BIOMES[0]);
      drawHud(fb, st, art.font);
      assert.ok(fb.px.every((v) => v !== 0), `tick ${i}: every pixel of the picture is painted`);
    }
  }
  st.mode = 'dead';
  drawWorld(fb, st, cam, art, BIOMES[0]);
  assert.ok(fb.px.includes(col('#B9A87B')), 'the fallen seeker is drawn');
});

test('every biome is drawn in its own colours and the seeker stays the only gold', () => {
  for (let stage = 1; stage <= 4; stage++) {
    const st = createRun(3), cam = makeCamera(), fb = makeFb(180, 400), pal = BIOMES[biomeOf(stage)];
    warpToStage(st, stage);
    updateCamera(cam, st, fb.h);
    drawWorld(fb, st, cam, art, pal);
    const has = (hex) => fb.px.includes(col(hex));
    assert.ok(has(pal.bg) && has(pal.far) && has(pal.wall) && has(pal.rock[1]), `stage ${stage}`);
    const gold = col('#B9A87B'), sy = st.seeker.y - Math.round(cam.y);
    for (let y = 0; y < fb.h; y++) for (let x = 0; x < fb.w; x++) {
      if (fb.px[y * fb.w + x] === gold) assert.ok(Math.abs(x - st.seeker.x) <= 10 && Math.abs(y - sy) <= 14, `stage ${stage}: gold at ${x}/${y}`);
    }
  }
});

// The first string of a run, 200 px down in a picture of 320 px.
function atString() {
  const st = createRun(3);
  st.seeker.y = stringY(1) + 100;
  extend(st);
  return { st, cam: { y: stringY(1) - 200, set: true }, row: 200, edge: 200 - T.CEIL_GAP };
}
const PALE = col('#F5FAFD'), tintOf = (stage) => col(hexMix(skyOf(stage), '#F0F2E8', 0.3));
// How many pixels of the rows y0 to y1 have one of these colours.
const countOf = (fb, colours, y0, y1) => { let n = 0; for (let y = Math.max(0, y0); y < y1; y++) for (let x = 0; x < fb.w; x++) if (colours.includes(fb.px[y * fb.w + x])) n++; return n; };

test('the end of a stage: a band of light between two nodes, under a veil of cloud that hides the stage behind it', () => {
  const { st, cam, row, edge } = atString(), fb = makeFb(180, 320), pal = BIOMES[0], tint = tintOf(2), veil = veilTones(pal, 1).map(col);
  drawWorld(fb, st, cam, art, pal);
  const at = (x, y) => fb.px[y * fb.w + x];
  // the band: a pale line between two in the light of the next stage, swinging by a pixel at most
  for (let x = T.NODE_X + 3; x <= 180 - T.NODE_X - 3; x++) assert.ok([-1, 0, 1].some((d) => at(x, row + d) === PALE && at(x, row + d - 1) === tint && at(x, row + d + 1) === tint), `the band at ${x}`);
  assert.equal(at(T.NODE_X, row), col('#D6EDF5'), 'core of the left node');
  assert.ok(!fb.px.includes(col('#C2C9C9')), 'the grey string is gone');
  // the veil: nothing but its three tones, from wall to wall, however much lies behind it
  assert.equal(new Set(veil).size, 3);
  for (let y = 0; y < edge - 12; y++) for (let x = 0; x < 180; x++) assert.ok(veil.includes(at(x, y)), `something shows through at ${x}/${y}`);
  assert.ok(countOf(fb, [veil[0]], 0, edge - 12) > 3000 && countOf(fb, [veil[1]], 0, edge - 12) > 3000, 'banks of cloud in its two dark tones');
  assert.ok(countOf(fb, [veil[2]], edge - 12, edge + 12) > 150, 'and the light of the next stage on the undersides of its clouds');
  assert.ok(countOf(fb, [veil[2]], edge - 40, edge + 12) > 2 * countOf(fb, [veil[2]], edge - 160, edge - 108), 'lightest where its clouds hang into the cave');
  // below its clouds a haze thins out, and nothing of it reaches the string
  const haze = (y) => countOf(fb, veil, y, y + 1);
  assert.ok(haze(edge + 11) > 20 && haze(edge + 11) < 180 && haze(edge + 26) === 0, `${haze(edge + 11)} ${haze(edge + 26)}`);
  // its clouds drift, on the 12 fps grid
  const body = (run) => { const pic = makeFb(180, 320); drawWorld(pic, run, cam, art, pal); return pic.px.slice(0, (edge - 30) * 180); };
  const now = body(st);
  assert.deepEqual(body({ ...st, tick: st.tick + T.ANIM - 1 }), now);
  assert.notDeepEqual(body({ ...st, tick: st.tick + T.ANIM * 24 }), now, 'two seconds later the banks have moved');
  // an open gate has neither band nor veil
  st.gates[0].open = true;
  drawWorld(fb, st, cam, art, pal);
  assert.equal(countOf(fb, [PALE, tint, ...veil], 0, row + 12), 0);
  assert.equal(at(T.NODE_X, row), col('#D6EDF5'), 'its nodes stay');
});

test('the banks of cloud in the veil: wide ones drift one way and small ones the other, slowly', () => {
  const g = { stage: 1 }, row = (f) => Array.from({ length: 60 }, (_, c) => veilBank(g, c, 20, f));
  const now = row(0);
  assert.ok(now.every((v) => v >= 0 && v <= 1) && Math.max(...now) - Math.min(...now) > 0.3, 'light and dark side by side');
  assert.deepEqual(row(0), now);
  const step = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
  assert.ok(step(row(1), now) > 0 && step(row(1), now) < 0.02, `a little from one animation frame to the next: ${step(row(1), now)}`);
  assert.ok(step(row(120), now) > 0.08, 'another sky ten seconds later');
  assert.notDeepEqual(Array.from({ length: 60 }, (_, c) => veilBank({ stage: 2 }, c, 20, 0)), now, 'every string has its own');
  assert.ok(step(Array.from({ length: 60 }, (_, c) => veilBank(g, c, 40, 0)), now) > 0.08, 'and other clouds higher up');
});

test('the lower edge of the veil: round clouds side by side that drift slowly', () => {
  const g = { stage: 1 }, at = (f) => Array.from({ length: 180 }, (_, x) => veilEdge(g, x, f));
  const now = at(100);
  assert.ok(now.every((v) => Number.isInteger(v) && v >= -3 && v <= 10), `${Math.min(...now)} to ${Math.max(...now)}`);
  assert.ok(new Set(now).size >= 8 && Math.max(...now) >= 6, 'they hang down by different amounts');
  assert.deepEqual(at(100), now);
  assert.notDeepEqual(at(101), now, 'drifting');
  assert.deepEqual(at(150).slice(6, 170), now.slice(0, 164), '6 px to the right in 50 animation frames');
  assert.notDeepEqual(Array.from({ length: 180 }, (_, x) => veilEdge({ stage: 2 }, x, 100)), now, 'every string has its own');
});

test('the band lives: beads run from the nodes to its middle on every beat, drops fall from it, and it rests when the clock rests', () => {
  const { st, cam, row } = atString(), pal = BIOMES[0], pics = [];
  // a bead is a knot of light five pixels high: the columns in which the pale stands that high
  const beads = (fb) => { const xs = []; for (let x = T.NODE_X + 3; x < 180 - T.NODE_X - 3; x++) { let n = 0; for (let y = row - 3; y <= row + 3; y++) if (fb.px[y * 180 + x] === PALE) n++; if (n >= 5) xs.push(x); } return xs; };
  for (const t of [T.BEAT * 4 + 8, T.BEAT * 4 + 8, T.BEAT * 4 + 24, T.BEAT * 4 + 40]) {
    const fb = makeFb(180, 320);
    st.tick = t;
    drawWorld(fb, st, cam, art, pal);
    pics.push(fb);
  }
  assert.deepEqual(pics[0].px, pics[1].px, 'the same tick, the same picture');
  const [a, , b, c] = pics.map(beads);
  assert.equal(a.length, 6, `two beads, three pixels wide: ${a}`);
  assert.ok(a[1] < b[1] && b[1] < c[1] && a[4] > b[4] && b[4] > c[4], `towards the middle: ${a} ${b} ${c}`);
  assert.equal(a[1] - T.NODE_X, 180 - T.NODE_X - a[4], 'as far from each node');
  const drops = countOf(pics[0], [PALE, tintOf(2)], row + 4, row + 19);
  assert.ok(drops >= 1 && drops <= 5, `drops below the band: ${drops}`);
});

test('while the string holds him it is a V of three lines that grows to five, specks fall in towards him, and the veil grows brighter', () => {
  const { st, cam, row, edge } = atString(), pal = BIOMES[0], tint = tintOf(2), veil = veilTones(pal, 1).map(col), free = makeFb(180, 320), held = makeFb(180, 320), early = makeFb(180, 320);
  drawWorld(free, st, cam, art, pal);
  st.seeker.x = 70; st.seeker.y = stringY(1) + 14; st.mode = 'tether'; st.tether = { stage: 1, t: 8, x: 70, y: stringY(1) };
  drawWorld(early, st, cam, art, pal);
  st.tether.t = 40;
  drawWorld(held, st, cam, art, pal);
  // the colours of the column 12 px right of the left node, from the first pixel of the band to its last
  const x = T.NODE_X + 12;
  const band = (fb) => { const ys = []; for (let y = row - 3; y < row + 18; y++) if (fb.px[y * 180 + x] === PALE || fb.px[y * 180 + x] === tint) ys.push(y); return ys.map((y) => (fb.px[y * 180 + x] === PALE ? 'p' : 't')).join(''); };
  assert.equal(band(early), 'tpt', 'three lines at first');
  assert.equal(band(held), 'tpppt', 'five once it is drawn back');
  let low = -1;
  for (let y = row; y < row + 18; y++) if (held.px[y * 180 + x] === PALE) low = y;
  assert.ok(low > row + 1, 'and it leads down to him');
  assert.ok(countOf(held, [PALE, tint], row + 26, row + 70) >= 3, 'specks of light around him');
  assert.ok(countOf(held, [veil[2]], edge - 180, edge) > countOf(free, [veil[2]], edge - 180, edge) + 400, 'the veil grows brighter');
  assert.equal(countOf(held, veil, 0, edge - 12), (edge - 12) * 180, 'and stays closed');
});

test('when the string has let go the veil comes apart around him, and it is gone when the catapult ends', () => {
  const { st, cam, edge } = atString(), pal = BIOMES[0], veil = veilTones(pal, 1).map(col);
  const closed = makeFb(180, 320), fb = makeFb(180, 320);
  drawWorld(closed, st, cam, art, pal);
  const whole = countOf(closed, veil, 0, edge + 16);
  st.gates[0].open = true; st.stage = 2; st.mode = 'cata'; st.seeker.x = 60; st.seeker.y = stringY(1) - 40;
  const left = [];
  for (const cata of [T.CATA_TICKS - 4, 44, 24, 6]) {
    st.cata = cata;
    drawWorld(fb, st, cam, art, pal);
    left.push(countOf(fb, veil, 0, edge + 16));
    // four columns side by side: the pattern that thins the veil repeats every four pixels
    const columns = (x) => { let n = 0; for (let y = 0; y < edge + 16; y++) for (let i = 0; i < 4; i++) if (veil.includes(fb.px[y * 180 + x + i])) n++; return n; };
    if (cata === 44) assert.ok(columns(58) === 0 && columns(168) > columns(70) + 100 && columns(70) > 0, `open where he flies, thin around it, thicker far from him: ${columns(70)} ${columns(168)}`);
  }
  assert.ok(left[0] > 0.7 * whole && left[0] < whole, `at first nearly whole: ${left[0]} of ${whole}`);
  assert.ok(left[1] < left[0] && left[2] < left[1] && left[3] < left[2] && left[3] < 0.02 * whole, `thinning: ${left}`);
  st.mode = 'fly'; st.cata = 0;
  drawWorld(fb, st, cam, art, pal);
  assert.equal(countOf(fb, veil, 0, edge + 16), 0, 'gone');
  // an older gate that is open has no veil while a later catapult flies
  st.mode = 'cata'; st.cata = 40; st.stage = 3;
  drawWorld(fb, st, cam, art, pal);
  assert.equal(countOf(fb, veil, 0, edge + 16), 0);
});

test('before a shaft of light the veil and the band have its gold', () => {
  const { st, cam } = atString(), fb = makeFb(180, 320), pal = BIOMES[3];
  st.gates[0].stage = 4;
  drawWorld(fb, st, cam, art, pal);
  assert.equal(skyOf(5), LIGHT.sky);
  assert.ok(fb.px.includes(tintOf(5)) && !fb.px.includes(tintOf(2)));
  const gold = veilTones(pal, 4).map(col), ice = veilTones(pal, 2).map(col);
  assert.ok(fb.px.includes(gold[2]) && !fb.px.includes(ice[2]));
});

test('all elements can be drawn while a bot-less run passes several stages', () => {
  const st = createRun(5, { flood: false }), cam = makeCamera(), fb = makeFb(180, 400);
  let frames = 0;
  for (let stage = 2; stage <= 5; stage++) {
    warpToStage(st, stage);
    cam.set = false;
    for (let i = 0; i < 200; i++) {
      step(st, { press: i % 50 === 49 });
      updateCamera(cam, st, fb.h);
      if (i % 25 !== 0) continue;
      fb.px.fill(0);
      drawWorld(fb, st, cam, art, BIOMES[biomeOf(st.stage)]);
      assert.ok(fb.px.every((v) => v !== 0), `stage ${stage}, tick ${i}: every pixel of the picture is painted`);
      frames++;
    }
  }
  assert.equal(frames, 4 * 8);
});

test('power-ups and the Shell are drawn', () => {
  const st = createRun(1), cam = makeCamera(), plain = makeFb(180, 320), full = makeFb(180, 320);
  updateCamera(cam, st, 320);
  drawWorld(plain, st, cam, art, BIOMES[0]);
  for (const [i, kind] of T.POWERS.entries()) st.powerups.push({ id: 900 + i, x: 30 + i * 24, y: st.seeker.y - 60, kind });
  st.fx.shell = true;
  drawWorld(full, st, cam, art, BIOMES[0]);
  let changed = 0;
  for (let i = 0; i < full.px.length; i++) if (full.px[i] !== plain.px[i]) changed++;
  assert.ok(changed > 6 * 40, `${changed} pixels differ`);
  assert.ok(full.px.includes(col('#91CBDE')), 'shell ring');
});

// A frame in the colours of the Tundra Caves (there the fog shares no colour with the cave),
// with the flood line in screen row 280 and nothing but backdrop around it.
function fogFrame(tick = 0, shift = 0) {
  const st = createRun(1), fb = makeFb(180, 320);
  st.tick = tick;
  st.flood.y = st.seeker.y + 120;
  drawWorld(fb, st, { y: st.flood.y - 280 + shift, set: true }, art, BIOMES[1]);
  return fb;
}
const FOG = [col('#2D2E33'), col('#1C1D22')];
const fogMask = (fb, y) => Array.from({ length: fb.w }, (_, x) => FOG.includes(fb.px[y * fb.w + x]));
const fogCount = (fb, y) => fogMask(fb, y).filter(Boolean).length;

test('the Fog of Nothing: black below the flood line, fog above it that frays towards its top', () => {
  const fb = fogFrame();
  const deep = [col('#010202'), col('#654170'), col('#8A919E')];
  for (const y of [290, 300, 319]) {
    for (let x = 0; x < 180; x++) assert.ok(deep.includes(fb.px[y * 180 + x]), `row ${y}: the body is black, with a few sinking points`);
  }
  assert.ok(fb.px.subarray(281 * 180, 284 * 180).includes(col('#151515')), 'the top of the body is dithered');
  assert.ok(fogCount(fb, 275) > 100, `dense just above the line: ${fogCount(fb, 275)} of 180`);
  assert.ok(fogCount(fb, 266) > 15 && fogCount(fb, 266) < fogCount(fb, 275), `thinner higher up: ${fogCount(fb, 266)}`);
  for (let y = 180; y < 232; y++) assert.equal(fogCount(fb, y), 0, `row ${y}: no fog this far above the line`);
});

test('the fog hangs on the world: when the camera moves, it moves as a whole', () => {
  const a = fogFrame(0, 0), b = fogFrame(0, -1);         // b: the camera one pixel higher
  for (let y = 236; y < 280; y++) assert.deepEqual(fogMask(b, y + 1), fogMask(a, y), `row ${y}`);
});

test('the fog moves on the 12 fps grid', () => {
  assert.deepEqual(fogFrame(T.ANIM * 5 + 7).px, fogFrame(T.ANIM * 5).px, 'the same picture inside one animation frame');
  let changed = 0;
  const a = fogFrame(0), b = fogFrame(T.ANIM * 4);
  for (let y = 236; y < 320; y++) for (let x = 0; x < 180; x++) if (a.px[y * 180 + x] !== b.px[y * 180 + x]) changed++;
  assert.ok(changed > 100, `${changed} pixels changed in four frames`);
});

// The start of a run with nothing in it but the start block (standing still) and the seeker.
function emptyScene() {
  const st = createRun(1);
  st.blocks.length = 1; st.blocks[0].beats = 0;
  st.motes = []; st.powerups = []; st.enemies = []; st.hazards = [];
  st.gen.y = -Infinity;
  return st;
}

test('an enemy is drawn where it flies and looks the way it flies', () => {
  const st = emptyScene(), cam = { y: st.seeker.y - 192, set: true }, plain = makeFb(180, 320);
  drawWorld(plain, st, cam, art, BIOMES[0]);
  const changed = (fb, x, y) => fb.px[y * 180 + x] !== plain.px[y * 180 + x];
  for (const [kind, w, h, least] of [['bat', 22, 11, 30]]) {
    st.enemies = [{ id: 800, kind, y: st.seeker.y - 80, phase: 0.5 }];            // in the middle, flying right
    const p = enemyAt(st.enemies[0], st.clock), x0 = Math.round(p.x) - (w >> 1), y0 = Math.round(p.y - cam.y) - (h >> 1);
    const right = makeFb(180, 320), left = makeFb(180, 320);
    drawWorld(right, st, cam, art, BIOMES[0]);
    let n = 0;
    for (let y = 0; y < 320; y++) for (let x = 0; x < 180; x++) {
      if (!changed(right, x, y)) continue;
      n++;
      assert.ok(x >= x0 && x < x0 + w && y >= y0 && y < y0 + h, `${kind}: a pixel at ${x}/${y}, outside its place`);
    }
    assert.ok(n >= least, `${kind}: ${n} pixels`);
    st.enemies[0].phase = 1.5;                                                    // the same place, flying left
    drawWorld(left, st, cam, art, BIOMES[0]);
    for (let y = y0; y < y0 + h; y++) for (let i = 0; i < w; i++) {
      assert.equal(changed(left, x0 + i, y), changed(right, x0 + w - 1 - i, y), `${kind}: mirrored`);
      if (changed(left, x0 + i, y)) assert.equal(left.px[y * 180 + x0 + i], right.px[y * 180 + x0 + w - 1 - i], `${kind}: mirrored`);
    }
  }
});

test('enemies fly in front of the blocks, and their wings beat on the world clock', () => {
  const st = emptyScene(), cam = { y: st.seeker.y - 192, set: true };
  st.enemies = [{ id: 800, kind: 'bat', y: 0, phase: 0.5 }];                      // right in front of the start block
  const x0 = 90 - 11, y0 = Math.round(-cam.y) - 5;
  const box = () => { const fb = makeFb(180, 320); drawWorld(fb, st, cam, art, BIOMES[0]); return Array.from({ length: 11 }, (_, j) => [...fb.px.subarray((y0 + j) * 180 + x0, (y0 + j) * 180 + x0 + 22)]).flat(); };
  const now = box();
  assert.ok(now.filter((c) => c === col('#4F5D73') || c === col('#3F4D5B')).length > 12 && now.includes(col('#FF4632')), 'the bat shows in front of the rock, with its red eyes');
  st.tick += 800;                                                                 // time of the picture alone changes nothing
  assert.deepEqual(box(), now);
  st.clock += T.ANIM;                                                             // the world clock does
  assert.notDeepEqual(box(), now);
});

test('a winged rock has a feathered wing at each side, and they beat; a rock that stands has none', () => {
  const st = emptyScene(), cam = { y: st.seeker.y - 192, set: true }, rock = st.blocks[0];
  const WING = ['#FFFBF0', '#E3DAC6', '#A79C86'].map(col);       // its upper edge, its body, its feathers
  const feathers = () => {
    const fb = makeFb(180, 320), p = poseAt(rock, st.clock);
    drawWorld(fb, st, cam, art, BIOMES[0]);
    let left = 0, right = 0;
    fb.px.forEach((c, i) => { if (WING.includes(c)) { if (i % 180 < p.x) left++; else right++; } });
    return { left, right, px: fb.px };
  };
  assert.deepEqual([feathers().left, feathers().right], [0, 0], 'the rock he starts on has no wings');
  rock.fly = { bx: [7.3, 3.1], by: [11.7, 4.3], px: [0, 0.5], py: [0, 0.5] };      // at the very start of the clock it is at its place
  const now = feathers();
  assert.ok(now.left > 15 && now.right > 15, `winged, it has a wing of feathers on each side (${now.left} and ${now.right} pixels)`);
  st.tick += T.ANIM;
  const beat = feathers();
  assert.notDeepEqual(beat.px, now.px, 'and they beat');
  assert.ok(beat.left > 15 && beat.right > 15);
});

test('with enemies in the picture the seeker is still the only gold', () => {
  const st = emptyScene(), cam = { y: st.seeker.y - 192, set: true }, fb = makeFb(180, 320);
  st.enemies = [{ id: 800, kind: 'raven', y: st.seeker.y - 60, phase: 0.3 }, { id: 801, kind: 'bat', y: st.seeker.y - 110, phase: 1.2 }, { id: 802, kind: 'swarm', y: st.seeker.y - 150, phase: 0.8 }, { id: 803, kind: 'jelly', x: 40, y: st.seeker.y - 90, phase: 0 }, { id: 804, kind: 'moth', x: 140, y: st.seeker.y - 40 }, { id: 805, kind: 'wisp', x: 150, y: st.seeker.y - 130 }];
  drawWorld(fb, st, cam, art, BIOMES[0]);
  for (const hex of ['#D5C066', '#9D8A4D']) assert.ok(!fb.px.includes(col(hex)), hex);
  const gold = col('#B9A87B'), sy = st.seeker.y - cam.y;
  for (let y = 0; y < 320; y++) for (let x = 0; x < 180; x++) {
    if (fb.px[y * 180 + x] === gold) assert.ok(Math.abs(x - st.seeker.x) <= 10 && Math.abs(y - sy) <= 14, `gold at ${x}/${y}`);
  }
});

// The pixels a growth adds to the empty start scene: their number, bounds and colours.
function growthPixels(z, tick = 0) {
  const st = emptyScene(), cam = { y: st.seeker.y - 192, set: true }, plain = makeFb(180, 320), fb = makeFb(180, 320);
  st.tick = tick;
  drawWorld(plain, st, cam, art, BIOMES[biomeOf(z.stage)]);
  st.hazards = [{ id: 700, side: 0, d: 12, h: 16, stage: 1, ...z, y: st.seeker.y + z.dy }];
  drawWorld(fb, st, cam, art, BIOMES[biomeOf(z.stage)]);
  const out = { n: 0, x0: 999, x1: -1, y0: 999, y1: -1, colors: new Set(), shape: [], look: [], row: Math.round(st.hazards[0].y - cam.y) };
  for (let i = 0; i < fb.px.length; i++) {
    if (fb.px[i] === plain.px[i]) continue;
    const x = i % 180, y = (i / 180) | 0;
    out.n++; out.colors.add(fb.px[i]); out.shape.push(`${x},${y - out.row}`); out.look.push(`${x},${y},${fb.px[i]}`);
    out.x0 = Math.min(out.x0, x); out.x1 = Math.max(out.x1, x); out.y0 = Math.min(out.y0, y); out.y1 = Math.max(out.y1, y);
  }
  return out;
}

test('a growth is drawn in the tones of its biome, rooted in its wall, and as deep as it hurts', () => {
  for (let stage = 1; stage <= 4; stage++) {
    const tones = GROWTHS[biomeOf(stage)].tones.map(col);
    for (const side of [0, 1]) {
      for (const [d, h] of [[10, 12], [14, 18]]) {
        const p = growthPixels({ side, d, h, stage, dy: -70 }), where = `stage ${stage} side ${side} ${d}x${h}`;
        assert.ok(p.n >= 25, `${where}: ${p.n} pixels`);
        for (const c of p.colors) assert.ok(tones.includes(c), `${where}: a colour that is not its own`);
        assert.ok(p.colors.has(tones[0]) && p.colors.has(tones[2]), `${where}: dark body and lit tips`);
        // from inside the wall to the end of the area that hurts, and no further
        if (side === 0) assert.ok(p.x0 <= T.WALL - 1 && p.x1 === T.WALL + d - 1, `${where}: reaches from ${p.x0} to ${p.x1}`);
        else assert.ok(p.x1 >= T.VIEW_W - T.WALL && p.x0 === T.VIEW_W - T.WALL - d, `${where}: reaches from ${p.x0} to ${p.x1}`);
        assert.ok(p.y0 >= p.row - h / 2 - 4 && p.y1 <= p.row + h / 2 + 3, `${where}: rows ${p.y0 - p.row} to ${p.y1 - p.row}`);
      }
    }
  }
});

test('no two growths look alike, and now and then a spark runs along them, on the 12 fps grid', () => {
  for (let stage = 1; stage <= 4; stage++) {
    const shapes = new Set([700, 701, 702, 703, 704, 705].map((id) => growthPixels({ id, stage, dy: -70 }).shape.join(' ')));
    assert.ok(shapes.size >= 5, `stage ${stage}: only ${shapes.size} shapes for six growths`);
  }
  const look = (tick) => growthPixels({ stage: 3, dy: -70 }, tick).look.join(' '), frames = new Set();
  for (let f = 0; f < 36; f++) {                                 // three seconds
    frames.add(look(f * T.ANIM));
    assert.equal(look(f * T.ANIM + T.ANIM - 1), look(f * T.ANIM), 'the same picture inside one animation frame');
  }
  assert.ok(frames.size >= 6 && frames.size <= 20, `${frames.size} different pictures in three seconds`);
});

test('with growths in the picture the seeker is still the only gold, and old growths keep the look of their stage', () => {
  const st = emptyScene(), cam = { y: st.seeker.y - 192, set: true }, fb = makeFb(180, 320);
  st.hazards = [1, 2, 3, 4].map((stage, i) => ({ id: 700 + i, side: i % 2, y: st.seeker.y - 30 - i * 30, d: 12, h: 16, stage }));
  drawWorld(fb, st, cam, art, BIOMES[0]);
  for (const g of GROWTHS) assert.ok(fb.px.includes(col(g.tones[2])), `${g.name} is drawn in its own tones`);
  const gold = col('#B9A87B'), sy = st.seeker.y - cam.y;
  for (let y = 0; y < 320; y++) for (let x = 0; x < 180; x++) {
    if (fb.px[y * 180 + x] === gold) assert.ok(Math.abs(x - st.seeker.x) <= 10 && Math.abs(y - sy) <= 14, `gold at ${x}/${y}`);
  }
});

test('the world has no aim of its own: the pearls of the aim are drawn after the light (render/aim.js)', () => {
  const st = createRun(1, { flood: false }), cam = makeCamera(), fb = makeFb(T.VIEW_W, 320), bare = makeFb(T.VIEW_W, 320);
  st.blocks.length = 1; st.motes = []; st.hazards = []; st.gen.y = -Infinity;      // the seeker on one rock, pointing up
  updateCamera(cam, st, 320);
  st.fx.visor = 100;
  drawWorld(fb, st, cam, art, BIOMES[0]);
  for (const c of ['#ABE3D9', '#F0F2E8', '#91CBDE']) assert.ok(!fb.px.includes(col(c)), `nothing in ${c}`);
  st.mode = 'fly';
  drawWorld(bare, st, cam, art, BIOMES[0]);
  let differ = 0;
  for (let i = 0; i < fb.px.length; i++) if (fb.px[i] !== bare.px[i]) differ++;
  assert.ok(differ < 400, `standing or flying, only the seeker differs (${differ} px)`);
});

// A power-up alone in an empty picture of 60 x 60, its place in the middle; no light, only the world.
function flame(kind, tick = 0, id = 0) {
  const st = createRun(1, { flood: false }), fb = makeFb(T.VIEW_W, 60);
  st.blocks = []; st.motes = []; st.hazards = []; st.gates = []; st.mode = 'dead'; st.seeker.y += 900; st.flood.y += 5000; st.tick = tick;
  st.powerups = [{ id, kind, x: 90, y: st.seeker.y - 900 }];
  const top = st.seeker.y - 900 - 30, bare = makeFb(T.VIEW_W, 60);
  drawWorld(fb, st, { y: top }, art, BIOMES[0]);
  st.powerups = [];
  drawWorld(bare, st, { y: top }, art, BIOMES[0]);
  const own = [];                                         // what the power-up painted: [dx, dy, colour], from its place
  for (let y = 0; y < 60; y++) for (let x = 0; x < T.VIEW_W; x++) if (fb.px[y * T.VIEW_W + x] !== bare.px[y * T.VIEW_W + x]) own.push([x - 90, y - 30, fb.px[y * T.VIEW_W + x]]);
  return own;
}
const POWER_SIGNS = { shell: 12, attune: 9, still: 20, visor: 12, surge: 9, heart: 16 };      // the pixels of each sign

test('a power-up is a flame of its own light: round below, a tip above, a round dark heart with its sign in pale light', () => {
  const seen = new Set();
  for (const kind of T.POWERS) {
    const [deep, mid, light] = powerTones(kind).map(col), own = flame(kind), pale = col('#F5FAFD');
    for (const hex of powerTones(kind)) { assert.match(hex, /^#[0-9A-F]{6}$/); assert.notEqual(hex, '#B9A87B', 'never the gold of the seeker'); }
    seen.add(powerTones(kind)[2]);
    assert.ok(own.every(([, , c]) => [deep, mid, light, pale].includes(c)), `${kind}: nothing but its three tones and pale light`);
    const count = (c, f = () => true) => own.filter(([dx, dy, k]) => k === c && f(dx, dy)).length;
    // the sign, whole and nowhere else in the body
    assert.equal(count(pale, (dx, dy) => dy > -10), POWER_SIGNS[kind], `${kind}: its sign`);
    assert.ok(own.filter(([dx, dy, c]) => c === pale && dy > -10).every(([dx, dy]) => Math.abs(dx) <= 2 && Math.abs(dy) <= 2));
    // the heart: dark and round, no box
    const heart = own.filter(([, , c]) => c === deep);
    assert.ok(heart.length >= 37 - POWER_SIGNS[kind] - 2 && heart.every(([dx, dy]) => dx * dx + dy * dy <= 13), `${kind}: a round heart`);
    for (const [dx, dy] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) assert.ok(!heart.some(([hx, hy]) => hx === dx && hy === dy), 'its corners are not dark');
    // the body: bright at its edge, as wide as high below, and a tip above that is narrower the higher it is
    const row = (dy) => own.filter(([, y]) => y === dy).map(([dx]) => dx);
    const width = (dy) => row(dy).length ? Math.max(...row(dy)) - Math.min(...row(dy)) + 1 : 0;
    assert.ok(width(0) >= 11 && width(0) <= 13 && width(5) >= 5 && width(5) < width(0), `${kind}: round below (${width(0)}, ${width(5)})`);
    assert.ok(width(-4) < width(-2) && width(-7) < width(-4) && width(-10) <= 2 && width(-10) >= 1, `${kind}: a tip (${width(-4)}, ${width(-7)}, ${width(-10)})`);
    assert.equal(own.find(([dx, dy]) => dy === 0 && dx === Math.min(...row(0)))[2], light, 'the edge is its light');
    assert.ok(count(mid) > 10 && count(light) > 30);
  }
  assert.equal(seen.size, T.POWERS.length, 'every kind has a light of its own');
});

test('the flame lives: its tip sways, sparks rise from it, it hovers, and it rests between two animation frames', () => {
  const at = (tick) => flame('surge', tick).map((p) => p.join()).sort().join(' ');
  assert.equal(at(0), at(T.ANIM - 1));
  const tips = new Set(), sparks = new Set();
  for (let f = 0; f < 36; f++) {
    const own = flame('surge', f * T.ANIM);
    tips.add(own.filter(([, dy]) => dy >= -10 && dy <= -6).map(([dx, dy]) => `${dx}/${dy}`).join(' '));
    for (const [dx, dy] of own) if (dy < -11) sparks.add(dy);
  }
  assert.ok(tips.size >= 3, `the tip takes ${tips.size} shapes`);
  assert.ok(sparks.size >= 8 && Math.min(...sparks) >= -24, `sparks at ${sparks.size} heights above it, none higher than 12 px above its tip`);
  const low = (tick) => Math.max(...flame('surge', tick).map(([, dy]) => dy));
  assert.deepEqual(new Set([0, 3, 6, 9].map((f) => low(f * T.ANIM))), new Set([6, 7]), 'it hovers by a pixel');
  assert.notEqual(flame('surge', 0, 1).map((p) => p.join()).sort().join(' '), at(0), 'no two flames move alike');
});

test('a power-up that sits on a block is drawn on it, and gone once it is taken', () => {
  const [deep, , light] = powerTones('heart').map(col), sign = col('#F5FAFD');
  const picture = (gift) => {
    const st = createRun(1, { flood: false });
    st.blocks.length = 1; st.motes = []; st.hazards = []; st.gen.y = -Infinity;
    st.blocks.push({ ...st.blocks[0], id: 50, x: 60, y: st.seeker.y - 80, w: 24, h: 24, beats: 0, phase: 0.3, gift });
    const cam = makeCamera(), fb = makeFb(T.VIEW_W, 320);
    updateCamera(cam, st, 320);
    drawWorld(fb, st, cam, art, BIOMES[0]);
    const near = [];
    for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) near.push(fb.px[(Math.round(st.seeker.y - 80 - cam.y) + y) * fb.w + 60 + x]);
    return near;
  };
  const without = picture(null), with1 = picture('heart');
  assert.ok(!without.includes(deep) && !without.includes(light) && !without.includes(sign), 'a plain rock has no flame');
  assert.ok(with1.filter((c) => c === light).length > 30 && with1.filter((c) => c === deep).length > 15 && with1.filter((c) => c === sign).length === POWER_SIGNS.heart, 'the flame and its sign lie on the rock');
});

test('the best height is a line of strokes from wall to wall with its name above it, behind the rocks: muted in the dark, bright where the cave is pale', () => {
  const picture = (best, biome = 0) => {
    const st = createRun(1, { flood: false });
    st.blocks.length = 1; st.motes = []; st.hazards = []; st.gen.y = -Infinity;      // the first rock alone
    const cam = makeCamera(), fb = makeFb(T.VIEW_W, 320);
    updateCamera(cam, st, 320);
    drawWorld(fb, st, cam, art, BIOMES[biome], best);
    return [fb, Math.round(st.baseY - best * T.M - cam.y)];
  };
  const muted = col('#8A919E'), bright = col('#F0F2E8'), count = (fb, c) => fb.px.reduce((n, v) => n + (v === c), 0);
  const [none] = picture(0), [fb, y] = picture(8);
  assert.equal(count(none, muted), 0, 'without a best height there is no line');
  let strokes = 0;
  for (let x = T.WALL; x < T.VIEW_W - T.WALL; x++) if (fb.px[y * fb.w + x] === muted) strokes++;
  assert.equal(strokes, 3 * Math.ceil((T.VIEW_W - 2 * T.WALL - 4) / 6), 'strokes of 3 px every 6 px across the shaft');
  for (let x = 0; x < T.WALL; x++) assert.notEqual(fb.px[y * fb.w + x], muted, 'none in the wall');
  const label = makeFb(T.VIEW_W, 320);
  text(label, art.font, 'BEST 8 m', T.WALL + 4, y - 11, muted);
  let shown = 0, all = 0;
  for (let i = 0; i < label.px.length; i++) if (label.px[i] === muted) { all++; if (fb.px[i] === muted) shown++; }
  assert.ok(all > 30 && shown === all, `its name stands above it (${shown} of ${all} pixels)`);
  const [far] = picture(40);
  assert.equal(count(far, muted), 0, 'a best height above the picture is not drawn yet');
  const [, y0] = picture(0.0001), rock = picture(0.0001)[0];
  assert.notEqual(rock.px[y0 * rock.w + 90], muted, 'the rocks lie in front of it');
  const [pale, yp] = picture(8, 3);
  assert.ok(count(pale, muted) === 0 && pale.px[yp * pale.w + T.WALL + 2] === bright, 'on the pale Surface the line is bright');
});

test('a block that gives way is drawn off its place, and the seeker who stands on it with it; no other block moves', () => {
  const picture = (nudge) => {
    const st = createRun(1, { flood: false });
    st.motes = []; st.hazards = [];
    const cam = makeCamera(), fb = makeFb(T.VIEW_W, 320);
    updateCamera(cam, st, 320);
    drawWorld(fb, st, cam, art, BIOMES[0], 0, nudge);
    return [fb, st, cam];
  };
  const [plain, st, cam] = picture(null), id = st.blocks[0].id;
  const [moved] = picture({ id, x: 0, y: 2 }), [other] = picture({ id: 987654, x: 0, y: 2 });
  assert.deepEqual([...other.px], [...plain.px], 'a nudge for a block that is not there changes nothing');
  const top = Math.round(cam.y), p = poseAt(st.blocks[0], st.clock), gold = col('#B9A87B');
  const rows = (fb, colour, x0, x1) => { const ys = []; for (let y = 0; y < fb.h; y++) for (let x = x0; x < x1; x++) if (fb.px[y * fb.w + x] === colour) { ys.push(y); break; } return ys; };
  const rockAt = plain.px[(Math.round(p.y) - top) * plain.w + Math.round(p.x)];
  let low = 0, lowMoved = 0;
  for (let y = 0; y < plain.h; y++) { if (plain.px[y * plain.w + Math.round(p.x)] === rockAt && y < Math.round(p.y) - top + 30) low = y; if (moved.px[y * moved.w + Math.round(p.x)] === rockAt && y < Math.round(p.y) - top + 32) lowMoved = y; }
  assert.equal(lowMoved, low + 2, 'the rock lies 2 px lower');
  const g0 = rows(plain, gold, 0, plain.w), g1 = rows(moved, gold, 0, moved.w);
  assert.ok(g0.length > 3 && g1[0] === g0[0] + 2 && g1.at(-1) === g0.at(-1) + 2, 'and so does the seeker');
  let far = 0;
  for (let y = 0; y < Math.round(p.y) - top - 60; y++) for (let x = 0; x < plain.w; x++) if (plain.px[y * plain.w + x] !== moved.px[y * plain.w + x]) far++;
  assert.equal(far, 0, 'nothing else has moved');
});

test('the flood close below gleams along its surface: dotted and muted under 100 px, pale and twice as often under 50, never farther off', () => {
  const dots = (gap, frame, change = () => {}) => {
    const st = createRun(1);
    st.blocks.length = 1; st.motes = []; st.hazards = []; st.gen.y = -Infinity;
    st.flood.on = true; st.flood.y = st.seeker.y + gap; st.tick = frame * T.ANIM;
    change(st);
    const cam = makeCamera(), fb = makeFb(T.VIEW_W, 320);
    updateCamera(cam, st, 320);
    drawWorld(fb, st, cam, art, BIOMES[0]);
    const y0 = Math.floor(st.flood.y) - Math.round(cam.y), n = { muted: 0, pale: 0 };
    for (let y = y0 - 4; y <= y0 + 4; y++) for (let x = 0; x < fb.w; x++) {
      if (fb.px[y * fb.w + x] === col('#8A919E')) n.muted++;
      if (fb.px[y * fb.w + x] === col('#D6EDF5')) n.pale++;
    }
    return n;
  };
  const half = T.VIEW_W / 2;
  assert.deepEqual(dots(80, 800), { muted: half, pale: 0 }, 'every second pixel of the line');
  assert.deepEqual(dots(80, 801), { muted: half, pale: 0 });
  for (const frame of [802, 805, 807]) assert.equal(dots(80, frame).muted, 0, `frame ${frame}: dark between the pulses`);
  assert.deepEqual(dots(40, 800), { muted: 0, pale: half });
  assert.deepEqual([dots(40, 802).pale, dots(40, 804).pale, dots(40, 806).pale], [0, half, 0], 'twice as often');
  assert.deepEqual(dots(120, 800), { muted: 0, pale: 0 });
  assert.deepEqual(dots(80, 800, (st) => { st.flood.on = false; }), { muted: 0, pale: 0 }, 'a flood that rests does not gleam');
  assert.deepEqual(dots(80, 800, (st) => { st.opts.flood = false; }), { muted: 0, pale: 0 }, 'nor one that is held where it is, as in the practice shaft');
  assert.deepEqual(dots(80, 800, (st) => { st.mode = 'dead'; }), { muted: 0, pale: 0 });
});

test('in the shaft of light a column of warm light stands down the middle of the backdrop', () => {
  const st = createRun(1), empty = { ...st, blocks: [], motes: [], hazards: [], enemies: [], powerups: [], mode: 'none' };
  const fb = makeFb(T.VIEW_W, 300), plain = makeFb(T.VIEW_W, 300), art = loadArt();
  drawWorld(fb, empty, { y: -5000 }, art, LIGHT);
  drawWorld(plain, empty, { y: -5000 }, art, { ...LIGHT, column: null });
  const row = 150, at = (f, x) => f.px[row * f.w + x], bright = (c) => (c & 0xff) + ((c >> 8) & 0xff) + ((c >> 16) & 0xff);
  assert.ok(bright(at(fb, 90)) > bright(at(plain, 90)) + 12, 'the middle is lighter');
  assert.ok(bright(at(fb, 90)) > bright(at(fb, 50)), 'and lighter than further out');
  assert.equal(at(fb, 20), at(plain, 20), 'the far walls are untouched');
});

test('the flood breathes in the picture: calm as before, the fog grows before a swell and stands highest in it, the surface glows violet', async () => {
  const { swellOf } = await import('../src/render/world.js');
  const at = (beat) => swellOf({ t: beat * T.BEAT });
  assert.deepEqual([0, 5, 9.9].map(at), [0, 0, 0], 'calm');
  assert.ok(at(10.5) > 0 && at(10.5) < at(11.5) && at(11.5) <= 0.6, 'the warning grows');
  assert.equal(at(13), 1);
  assert.ok(at(15.5) < 1 && at(15.5) > 0 && at(16) === 0, 'and settles over the last beat');
  const art = loadArt(), draw = (beat, y) => {
    const st = createRun(1), fb = makeFb(T.VIEW_W, 300);
    st.flood.y = y; st.flood.t = beat * T.BEAT;
    drawWorld(fb, { ...st, blocks: [], motes: [], hazards: [], enemies: [], mode: 'none' }, { y: 0 }, art, BIOMES[0]);
    return fb;
  };
  const ground = draw(0, 5000);                                    // the backdrop without the flood
  const fog = (beat) => {
    const fb = draw(beat, 250);
    let high = 0, violet = 0;
    const fogInk = new Set(['#1C1D22', '#2D2E33'].map(col));
    for (let y = 0; y < 250 - 32; y++) for (let x = 0; x < T.VIEW_W; x++) {
      const i = y * T.VIEW_W + x;
      if (fb.px[i] !== ground.px[i] && fogInk.has(fb.px[i])) high++;      // fog more than 32 px above the line
    }
    for (let y = 248; y < 258; y++) for (let x = 0; x < T.VIEW_W; x++) if (fb.px[y * T.VIEW_W + x] === col('#654170')) violet++;      // on the surface itself, below the rising points
    return { high, violet };
  };
  const calm = fog(4), warn = fog(11.5), swell = fog(13);
  assert.ok(swell.high > 50 && swell.high > warn.high && warn.high >= calm.high && calm.high <= 5, `fog more than 32 px up: ${calm.high}, ${warn.high}, ${swell.high}`);
  assert.ok(warn.violet > 10 && swell.violet > 10 && calm.violet === 0, `the surface glows violet: ${calm.violet}, ${warn.violet}, ${swell.violet}`);
});

test('a bumper stone is drawn as dark smooth stone with a pale rim, rounded, in every biome, unlike a rock', () => {
  for (const [i, pal] of BIOMES.entries()) {
    const st = createRun(1, { flood: false }), fb = makeFb(T.VIEW_W, 120), rock = makeFb(T.VIEW_W, 120), bare = { ...pal, depth: null };      // the cave alone: nothing of its depth behind the stone
    st.blocks = []; st.motes = []; st.hazards = []; st.gates = []; st.mode = 'dead'; st.seeker.y += 900; st.flood.y += 5000;
    const y = st.seeker.y - 900, top = y - 60;
    st.blocks = [{ id: 1, kind: 'bumper', x: 90, y, w: 20, h: 20, beats: 0, dir: 1, phase: 0, rail: null, spikes: null }];
    drawWorld(fb, st, { y: top }, art, bare);
    st.blocks = [{ ...st.blocks[0], kind: 'rock' }];
    drawWorld(rock, st, { y: top }, art, bare);
    const at = (f, x, yy) => f.px[yy * f.w + x];
    const rim = col('#A7B0DA');
    let rims = 0, own = 0;
    for (let yy = 48; yy < 72; yy++) for (let x = 78; x < 102; x++) {
      if (at(fb, x, yy) === rim) rims++;
      if (at(fb, x, yy) !== at(rock, x, yy)) own++;
    }
    assert.ok(rims >= 10, `biome ${i}: ${rims} pixels of its pale rim`);
    assert.ok(own > 200, `biome ${i}: it does not look like a rock (${own} pixels differ)`);
    assert.notEqual(at(fb, 80, 50), rim, `biome ${i}: the corner is rounded`);
    assert.equal(at(fb, 80, 50), at(fb, 70, 50), `biome ${i}: behind the rounded corner the cave shows`);
  }
});

test('an ember bomb is drawn as a dark rock with cracks of ember, in every biome; lit, its cracks glow brighter, and brightest on a tick', () => {
  const warm = (c) => { const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255; return r > 100 && r > b + 50 && r > g; };
  const heat = (f) => { let s = 0; for (let yy = 44; yy < 76; yy++) for (let x = 74; x < 106; x++) { const c = f.px[yy * f.w + x]; s += warm(c) ? (c & 255) + ((c >> 8) & 255) : 0; } return s; };
  for (const [i, pal] of BIOMES.entries()) {
    const st = createRun(1, { flood: false });
    st.blocks = []; st.motes = []; st.hazards = []; st.gates = []; st.mode = 'dead'; st.seeker.y += 900; st.flood.y += 5000;
    const y = st.seeker.y - 900, top = y - 60, bomb = { id: 1, kind: 'bomb', x: 90, y, w: T.BOMB_SIZE, h: T.BOMB_SIZE, beats: 0, dir: 1, phase: 0, rail: null, spikes: null, fuse: -1 };
    const draw = (o) => { const fb = makeFb(T.VIEW_W, 120); st.blocks = [{ ...bomb, ...o }]; drawWorld(fb, st, { y: top }, art, pal); return fb; };
    const idle = draw({}), rock = draw({ kind: 'rock' }), lit = draw({ fuse: 100 }), tick = draw({ fuse: 91 }), late = draw({ fuse: 190 });
    let own = 0;
    for (let k = 0; k < idle.px.length; k++) if (idle.px[k] !== rock.px[k]) own++;
    assert.ok(own > 200, `biome ${i}: it does not look like a rock (${own} pixels differ)`);
    assert.ok(heat(idle) > 0, `biome ${i}: at rest its cracks glow faintly`);
    assert.ok(heat(lit) > 1.5 * heat(idle), `biome ${i}: lit, they glow brighter (${heat(lit)} against ${heat(idle)})`);
    assert.ok(heat(tick) > heat(lit) && heat(late) > heat(lit), `biome ${i}: brighter on a tick and as it burns down`);
  }
});
