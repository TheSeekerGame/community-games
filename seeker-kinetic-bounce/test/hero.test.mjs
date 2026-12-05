import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, step, poseAt, blockById } from '../src/sim.js';
import { hitRect, sideNormal } from '../src/geom.js';
import { BIOMES } from '../src/stages.js';
import { makeFb, col } from '../src/render/fb.js';
import { drawWorld } from '../src/render/world.js';
import { HERO, CAPE, makeHero, heroEvents, gearOf, worn, drawHero } from '../src/render/hero.js';
import { loadArt } from '../tools/art.mjs';

const art = loadArt(), W = 180, H = 320;
// He stands on his first rock, or flies from it; the camera holds him at 192.
const standing = () => createRun(1);
function flying() { const st = createRun(1); step(st, { press: true }); for (let i = 0; i < 30 && st.mode !== 'fly'; i++) step(st, null); for (let i = 0; i < 6; i++) step(st, null); assert.equal(st.mode, 'fly'); return st; }
const camOf = (st) => ({ y: Math.round(st.seeker.y) - 192, set: true });
function world(st) { const fb = makeFb(W, H); drawWorld(fb, st, camOf(st), art, BIOMES[0]); return fb; }
function picture(st, hero = null) { const fb = makeFb(W, H), cam = camOf(st); drawWorld(fb, st, cam, art, BIOMES[0]); drawHero(fb, st, cam.y, hero); return fb; }
// Where a colour is in a picture, as [x, y] on the screen.
function places(fb, hex) { const c = col(hex), out = []; for (let i = 0; i < fb.px.length; i++) if (fb.px[i] === c) out.push([i % W, Math.floor(i / W)]); return out; }
const nearHim = (st, pts, r) => pts.every(([x, y]) => Math.hypot(x - st.seeker.x, y - 192) <= r);

test('without a power-up he only glows: gold light close around him, and nothing else', () => {
  for (const st of [standing(), flying()]) {
    const cam = camOf(st), plain = makeFb(W, H), lit = makeFb(W, H);
    drawWorld(plain, st, cam, art, BIOMES[0]); drawWorld(lit, st, cam, art, BIOMES[0]); drawHero(lit, st, cam.y);
    let changed = 0, before = 0, after = 0;
    const lum = (v) => (v & 255) + ((v >> 8) & 255) + ((v >> 16) & 255);
    for (let i = 0; i < lit.px.length; i++) if (lit.px[i] !== plain.px[i]) {
      changed++; before += lum(plain.px[i]); after += lum(lit.px[i]);
      assert.ok(Math.hypot(i % W - st.seeker.x, Math.floor(i / W) - 192) <= 21, `changed at ${i % W}/${Math.floor(i / W)}`);
    }
    assert.ok(changed > 100, `${changed} pixels glow`);
    assert.ok(after > before, 'his glow adds light');
    assert.deepEqual(gearOf(st), []);
  }
});

test('each power-up shows on him in its colour, standing and flying, and not without it', () => {
  // colours that only its gear draws at full strength
  const marks = { shell: '#FFFFFF', attune: '#FFF1C8', still: CAPE[1], visor: '#5FA79B' };
  for (const [kind, hex] of Object.entries(marks)) {
    const draw = kind === 'still' ? world : picture;        // his cloak is part of his body: the light of stillness lies over it afterwards
    const st = standing(), before = places(draw(st), hex).length;
    st.fx[kind] = kind === 'shell' ? true : 600;
    assert.deepEqual(gearOf(st), [kind]);
    const got = places(draw(st), hex);
    assert.ok(got.length > before, `${kind} standing: ${got.length} against ${before}`);
  }
  for (const [kind, hex] of Object.entries({ shell: '#FFFFFF', attune: '#FFF1C8', visor: HERO.visor })) {      // the bright point on the bubble, the lights that circle him, the band
    const st = flying(), before = places(picture(st), hex).length;
    st.fx[kind] = kind === 'shell' ? true : 600;
    assert.ok(places(picture(st), hex).length > before, `${kind} flying`);
  }
  const st = flying(), cam = camOf(st), plain = makeFb(W, H), still = makeFb(W, H);      // stillness in flight: images of him behind him
  drawWorld(plain, st, cam, art, BIOMES[0]); st.fx.still = 600; drawWorld(still, st, cam, art, BIOMES[0]);
  let more = 0; for (let i = 0; i < plain.px.length; i++) if (plain.px[i] !== still.px[i]) more++;
  assert.ok(more > 30, `${more} pixels of afterimages`);
});

test('what he wears is set into his sprite, and leaves it alone when he wears nothing', () => {
  const st = standing(), sp = art.idle[16];
  assert.equal(worn(sp, st), sp);
  st.fx.still = 600; st.fx.shell = true;
  const out = worn(sp, st);
  assert.notEqual(out, sp);
  assert.deepEqual([out.w, out.h], [sp.w, sp.h]);
  assert.ok(out.px.includes(col(CAPE[1])) && out.px.includes(col(HERO.shell)));
  assert.ok(!sp.px.includes(col(CAPE[1])), 'the sheet itself is untouched');
});

test('his cloak turns with him: on every side of a rock it lies outside the rock', () => {
  for (let side = 0; side < 4; side++) {
    const st = standing();
    st.seeker.side = side; step(st, null);                // he rides that side now
    st.fx.still = 600;
    const fb = makeFb(W, H), cam = camOf(st), p = poseAt(blockById(st, st.seeker.block), st.clock);
    drawWorld(fb, st, cam, art, BIOMES[0]);
    const cape = places(fb, CAPE[1]);
    assert.ok(cape.length >= 6, `side ${side}: ${cape.length} pixels of cloak`);
    assert.ok(nearHim(st, cape, 14), `side ${side}: at him`);
    for (const [x, y] of cape) assert.equal(hitRect(p, x + 0.5, y + 0.5 + cam.y, 0), null, `side ${side}: cloak inside the rock at ${x}/${y}`);
  }
});

test('in a surge he rides his pack upright, a flame below him', () => {
  const st = flying(); st.mode = 'surge';
  assert.deepEqual(gearOf(st), ['surge']);
  const fb = makeFb(W, H), cam = camOf(st), sp = art.idle[16], x0 = Math.round(st.seeker.x) - 9, y0 = 192 - 9;
  drawWorld(fb, st, cam, art, BIOMES[0]);
  let same = 0, all = 0;
  for (let j = 0; j < sp.h; j++) for (let i = 0; i < sp.w; i++) if (sp.px[j * sp.w + i]) { all++; if (fb.px[(y0 + j) * W + x0 + i] === sp.px[j * sp.w + i]) same++; }
  assert.ok(same > all * 0.8, `${same} of ${all} pixels are the standing figure`);
  assert.ok(places(fb, '#8E99A8').length >= 3, 'the pack on his back');
  drawHero(fb, st, cam.y);
  const flame = places(fb, '#FFF1C8');
  assert.ok(flame.length >= 2 && flame.every(([, y]) => y > 192), 'the flame burns below his middle');
});

test('what ends within two beats blinks, and is gone when it has ended', () => {
  const st = standing();
  st.fx.visor = 2 * T.BEAT + 1; st.tick = T.ANIM; assert.deepEqual(gearOf(st), ['visor'], 'not yet');
  st.fx.visor = 2 * T.BEAT; st.tick = 0; assert.deepEqual(gearOf(st), ['visor']);
  st.tick = T.ANIM; assert.deepEqual(gearOf(st), [], 'every other frame it is off');
  st.tick = 2 * T.ANIM; assert.deepEqual(gearOf(st), ['visor']);
  st.fx.visor = 0; assert.deepEqual(gearOf(st), []);
  st.fx.shell = true; st.tick = T.ANIM; assert.deepEqual(gearOf(st), ['shell'], 'the shell has no end to blink for');
  st.mode = 'dead'; assert.deepEqual(gearOf(st), []);
});

test('a heart taken pulses for 1.6 s and then no more', () => {
  const st = standing(), hero = makeHero();
  const sum = (fb) => fb.px.reduce((a, v) => (a + v) >>> 0, 0);
  const pulses = () => sum(picture(st, hero)) !== sum(picture(st, makeHero()));      // against the same moment without a heart
  assert.ok(!pulses());
  st.tick = 500; heroEvents(hero, [{ type: 'powerup', kind: 'shell' }], st);
  assert.ok(!pulses(), 'another power-up is no heart');
  heroEvents(hero, [{ type: 'powerup', kind: 'heart' }], st);
  st.tick = 520; assert.ok(pulses());
  st.tick = 500 + Math.round(1.6 * T.TPS) - 1; assert.ok(pulses());
  st.tick = 500 + Math.round(1.6 * T.TPS); assert.ok(!pulses());
});

test('with everything on him he can be drawn through a whole flight and a death', () => {
  const st = createRun(3), hero = makeHero(), fb = makeFb(W, H);
  Object.assign(st.fx, { shell: true, attune: 400, still: 400, visor: 400 });
  for (let i = 0; i < 700; i++) {
    const ev = step(st, { press: i % 90 === 10 });
    heroEvents(hero, ev, st);
    if (i === 300) st.mode = 'surge';
    if (i === 340) st.mode = 'fly';
    if (i % 3 === 0) { const cam = camOf(st); drawWorld(fb, st, cam, art, BIOMES[0]); drawHero(fb, st, cam.y, hero); }
  }
  st.mode = 'dead'; drawHero(fb, st, camOf(st).y, hero);
});

test('what shines on him turns with him too: the band lies on his head on every side of a rock', () => {
  for (let side = 0; side < 4; side++) {
    const st = standing();
    st.seeker.side = side; step(st, null);
    st.fx.visor = 600;
    const cam = camOf(st), [nx, ny] = sideNormal(poseAt(blockById(st, st.seeker.block), st.clock), side);
    const fx = st.seeker.x - nx * T.R, fy = st.seeker.y - ny * T.R - cam.y;      // where his feet stand
    const band = places(picture(st), '#5FA79B');                                  // the two ends of the band
    assert.equal(band.length, 2, `side ${side}`);
    for (const [x, y] of band) { const up = (x + 0.5 - fx) * nx + (y + 0.5 - fy) * ny; assert.ok(up > 7 && up < 13, `side ${side}: ${up.toFixed(1)} above his feet`); }
  }
});
