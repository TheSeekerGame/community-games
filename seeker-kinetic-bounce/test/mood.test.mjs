// The pieces of the intro and of the mood around the game: the times of the intro, the colours
// of the fall, the layer far behind the rocks, the open sky, the scarab as a guide, and the
// sound of the world and of the menus.
import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { makeFb, col } from '../src/render/fb.js';
import { BIOMES, LIGHT, OPEN, OPEN_FROM, OPEN_OVER, openAt, paletteAt, stageBase, stageLen } from '../src/stages.js';
import { INTRO, LINES, FALL, RIFT, makeIntro, introAt, lineAt, fallPalette } from '../src/intro.js';
import { drawDepth, DEPTH_SPEED } from '../src/render/depth.js';
import { drawSky, curtain, DUSK, NIGHT } from '../src/render/sky.js';
import { drawSurface, surfaceLayout, drawLine, drawGlare, drawCarried, inkText } from '../src/render/intro.js';
import { makeCompanion, drawPerched, drawHover, lead, circle, drawAct, sighted, drawFlyBy, LEAD, CIRCLE } from '../src/render/companion.js';
import { drawWorld } from '../src/render/world.js';
import { createRun } from '../src/sim.js';
import { idleFrame } from '../src/render/sprites.js';
import { AIRS, WIND, WIND_FADE, MUSIC_LEVEL, createAudio, pitch } from '../src/audio.js';
import { UI } from '../src/render/hud.js';
import { fakeContext } from '../tools/fake-audio.mjs';
import { loadArt } from '../tools/art.mjs';

const art = loadArt();
const lum = (p) => (p & 255) + ((p >>> 8) & 255) + ((p >>> 16) & 255);
const differing = (a, b) => a.px.reduce((n, v, i) => n + (v !== b.px[i] ? 1 : 0), 0);

// ---- the intro ----

test('the intro: the quiet surface, the rift, the call, the leap, the fall and the arrival follow each other, and it ends after about 15 s', () => {
  const at = (s) => introAt(Math.round(s * T.TPS));
  assert.deepEqual([0, 2, 4, 6, INTRO.leap + 0.2, INTRO.fall + 0.5, INTRO.land - 0.1, INTRO.land + 0.5, INTRO.end + 0.1].map((s) => at(s).part), ['surface', 'surface', 'surface', 'surface', 'surface', 'fall', 'fall', 'arrive', 'done']);
  assert.ok(INTRO.crack >= 2, 'first the seeker stands in the quiet landscape for a while');
  assert.ok(at(INTRO.crack - 0.1).rift === 0 && at(1).call < 0 && at(1).leap < 0, 'nothing but the surface');
  // the rift breaks in in jolts: it only ever grows, rests in between, and the ground shakes with every jolt
  let last = 0, rests = 0, shakes = 0;
  for (let s = INTRO.crack; s <= INTRO.crack + RIFT + 0.05; s += 1 / 48) { const r = at(s).rift; assert.ok(r >= last, 'it only ever grows'); if (r === last && r > 0 && r < 1) rests++; if (at(s).shake > 0) shakes++; last = r; }
  assert.equal(last, 1, 'after RIFT seconds it is whole');
  assert.ok(rests > 10 && shakes > 5, `it breaks in jolts (${rests} moments of rest, ${shakes} of shaking)`);
  assert.equal(at(INTRO.crack + RIFT + 0.5).shake, 0, 'then the ground is still');
  assert.ok(INTRO.call >= INTRO.crack + RIFT, 'the scarab comes when the rift is whole');
  assert.ok(at(INTRO.call + 1).call > 0 && at(INTRO.call + 1).call < 1 && at(INTRO.call + 1).leap < 0, 'then the scarab calls');
  assert.ok(at(INTRO.leap + 0.2).call === 1 && at(INTRO.leap + 0.2).leap > 0 && at(INTRO.leap + 0.2).leap < 1, 'then he leaps');
  assert.ok(at(INTRO.fall).depth > FALL * 0.99 && at(INTRO.fall).depth <= FALL, 'the fall begins at its full height');
  assert.ok(at(INTRO.land - 0.01).depth < 1, 'and ends just above the rock');
  let high = Infinity, slowest = 0;
  for (let s = INTRO.fall; s < INTRO.land; s += 0.1) { const d = at(s).depth; assert.ok(d < high, 'he only ever falls'); slowest = high - d; high = d; }
  assert.ok(slowest < 3, 'gently at the end: the light sets him down');
  assert.ok(at(INTRO.fall).glare > 0.9 && at(INTRO.fall - 1).glare === 0 && at(INTRO.fall + 1).glare === 0, 'a bright moment between the rift and the shaft');
  assert.ok(INTRO.end >= 13 && INTRO.end <= 16, 'it does not drag');
  assert.deepEqual(makeIntro(), { t: 0, landed: -1 });
});

test('three lines are said, one at a time, none during the fall; each is short enough for the picture', () => {
  assert.deepEqual(LINES.map((l) => l.text), ['A SEEKER OF THEOREM. A FROZEN WORLD.', 'SOMETHING BELOW IS CALLING.', 'THE WAY BACK IS UP.']);
  for (const [i, l] of LINES.entries()) {
    assert.equal(lineAt((l.from + l.to) / 2)[0], l.text);
    assert.ok(Math.abs(lineAt((l.from + l.to) / 2)[1] - 0.5) < 1e-9);
    if (i) assert.ok(l.from >= LINES[i - 1].to, 'one at a time');
    const fb = makeFb(180, 300), ink = col(UI.bright);
    drawLine(fb, art.font, l.text, 0.5);
    const xs = [];
    fb.px.forEach((p, k) => { if (p === ink) xs.push(k % 180); });
    assert.ok(xs.length > 40 && Math.min(...xs) >= 4 && Math.max(...xs) <= 175, `"${l.text}" stands inside the picture`);
    const faint = makeFb(180, 300);
    drawLine(faint, art.font, l.text, 0.02);
    assert.equal(faint.px.filter((p) => p === ink).length, 0, 'it comes softly');
  }
  for (let s = INTRO.fall; s < INTRO.land; s += 0.25) assert.equal(lineAt(s), null);
});

test('the fall leads through the four biomes from the open sky down to the Deep', () => {
  assert.equal(fallPalette(0), BIOMES[0], 'at the rock: the Deep itself');
  assert.equal(fallPalette(FALL * 0.3), BIOMES[1]);
  assert.equal(fallPalette(FALL * 0.55), BIOMES[2]);
  const top = fallPalette(FALL);
  assert.equal(top.open, 1, 'at its top the sky is open');
  assert.equal(top.bg, OPEN.bg);
  assert.deepEqual(top.rock, BIOMES[3].rock);
  const turning = fallPalette(FALL / 4 - 40);            // just below the Tundra: its colours come in
  assert.notEqual(turning.bg, BIOMES[0].bg);
  assert.notEqual(turning.bg, BIOMES[1].bg);
  for (let d = 0; d <= FALL; d += 25) { const p = fallPalette(d); for (const k of ['bg', 'far', 'wall', 'wallRim', 'accent', 'glow', 'sky']) assert.match(p[k], /^#[0-9A-F]{6}$/); assert.equal(p.rock.length, 3); }
});

test('the surface of the intro: night sky above, snow below, the rift glows, the scarab comes and the seeker leaps', () => {
  const pic = (frame, o) => { const fb = makeFb(180, 340); drawSurface(fb, art, frame, o); return fb; };
  const calm = pic(10), L = surfaceLayout(calm);
  assert.equal(calm.px[0], col(NIGHT[0]));
  assert.ok(lum(calm.px[(calm.h - 1) * 180 + 4]) > lum(calm.px[(L.hy + 2) * 180 + 4]), 'the snow is paler near than far');
  let warm = 0;                                              // pixels of warm light between the dark walls of the rift
  for (let y = L.rift.y + 20; y < L.rift.y + 70; y++) for (let x = L.rift.x - 20; x < L.rift.x + 40; x++) { const p = calm.px[y * 180 + x]; if ((p & 255) > 200 && (p & 255) > ((p >>> 16) & 255) + 60) warm++; }
  assert.ok(warm > 40, `warm light deep in the rift (${warm} pixels)`);
  assert.equal(differing(pic(10), calm), 0, 'the same frame, the same picture');
  assert.ok(differing(pic(11), calm) > 50, 'it lives: snow on the wind, the northern light');
  // the rift breaks into the picture from below: none at first, then only its near part, and its light comes last
  const warmIn = (fb, y0, y1) => { let k = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < 180; x++) { const p = fb.px[y * 180 + x]; if ((p & 255) > 200 && (p & 255) > ((p >>> 16) & 255) + 60) k++; } return k; };
  const whole = pic(10, { rift: 0 }), part = pic(10, { rift: 0.4 }), mid = Math.round(L.rift.y + (340 - L.rift.y) * 0.5);
  assert.equal(warmIn(whole, L.hy, 340), 0, 'unbroken snow');
  assert.ok(warmIn(part, mid + 20, 340) > 30 && warmIn(part, L.hy, mid - 10) === 0, 'broken in from the lower edge, not yet at its far end');
  assert.ok(warmIn(calm, L.hy, mid - 10) > 20, 'whole, it reaches its far end');
  const beamAt = (fb) => fb.px[(L.rift.y - 20) * 180 + L.rift.x + 6];
  assert.equal(beamAt(part), beamAt(whole), 'no beam of light stands above a rift that is still breaking');
  assert.notEqual(beamAt(calm), beamAt(whole), 'above the whole rift it does');
  // before it breaks he looks out over the snow, away from where it will; when it breaks he has turned to it
  const sp = art.idle[idleFrame(2 + 10 % 10)];
  const facing = (fb, away) => { let same = 0, all = 0; for (let j = 0; j < sp.h; j++) for (let i = 0; i < sp.w; i++) { const c = sp.px[j * sp.w + (away ? sp.w - 1 - i : i)]; if (c) { all++; if (fb.px[(L.seeker.y - 17 + j) * 180 + L.seeker.x - 9 + i] === c) same++; } } return same / all; };
  assert.ok(facing(whole, true) > 0.9 && facing(whole, false) < 0.8, `on the unbroken snow he looks away from the place (${facing(whole, true).toFixed(2)} of him as seen from the other side, ${facing(whole, false).toFixed(2)} as later)`);
  assert.ok(facing(part, false) > 0.9 && facing(calm, false) > 0.9 && facing(part, true) < 0.8, 'the first crack turns him to it, and he stays so');
  const shaken = pic(10, { shake: 2 });
  assert.equal(shaken.px[2 * 180 + 50], calm.px[50], 'the ground shakes: the picture two pixels lower');
  const gold = col('#E3C675');
  const scarab = (fb) => fb.px.reduce((n, p) => n + (p === gold ? 1 : 0), 0);
  assert.equal(scarab(calm), 0, 'no scarab yet');
  assert.ok(scarab(pic(10, { call: 0.5 })) > 20, 'it circles him');
  assert.equal(scarab(pic(10, { call: 1 })), 0, 'and is gone into the rift');
  const leaping = pic(10, { call: 1, leap: 0.5 }), gone = pic(10, { call: 1, leap: 1 });
  assert.ok(differing(leaping, pic(10, { call: 1 })) > 100, 'he leaps');
  const box = (fb) => { let n = 0; for (let y = L.seeker.y - 18; y < L.seeker.y; y++) for (let x = L.seeker.x - 9; x < L.seeker.x + 9; x++) if (fb.px[y * 180 + x] !== gone.px[y * 180 + x]) n++; return n; };
  assert.ok(box(calm) > 60, 'where he stood there is only snow at the end');
  const glare = makeFb(180, 340); drawSurface(glare, art, 10); drawGlare(glare, 1);
  assert.ok(glare.px.every((p) => p === glare.px[0]), 'the bright moment takes the whole picture');
  const carried = makeFb(180, 340); carried.px.fill(col('#0F0E16'));
  const at = drawCarried(carried, 90, 170, 5);
  assert.ok(scarab(carried) > 20 && at.y < 170 - 10 && Math.abs(at.x - 90) < 6, 'in the fall the scarab is above him');
  const faded = makeFb(60, 20); inkText(faded, art.font, 'UP', 2, 2, UI.bright, 0);
  assert.ok(faded.px.every((p) => p === 0), 'a text with nothing of it there draws nothing');
});

// ---- depth in the shaft ----

test('every biome has its own layer far behind its rocks; it is quieter than a rock, and the shaft of light has none', () => {
  const pics = BIOMES.map((pal) => { const fb = makeFb(180, 2400); fb.px.fill(col(pal.bg)); drawDepth(fb, 0, pal, 3); return fb; });
  const names = BIOMES.map((b) => b.depth);
  assert.deepEqual(names, ['veins', 'spores', 'panes', 'openings']);
  for (const [i, fb] of pics.entries()) {
    const pal = BIOMES[i], bg = col(pal.bg), mid = col(pal.rock[1]);
    let n = 0, loud = 0;
    for (let y = 0; y < fb.h; y++) for (let x = 0; x < fb.w; x++) {
      const p = fb.px[y * fb.w + x];
      if (p === bg) continue;
      n++;
      assert.ok(x >= T.WALL && x < fb.w - T.WALL, 'it stays between the walls');
      if (Math.abs(lum(p) - lum(bg)) > Math.abs(lum(mid) - lum(bg)) * 1.5 + 40) loud++;
    }
    assert.ok(n > 300 && n < fb.w * fb.h * 0.03, `${pal.name}: ${n} pixels of it, and nearly all of the cave stays empty`);
    assert.ok(loud < n * 0.06, `${pal.name}: it stays near the ground of the cave (${loud} of ${n} pixels stand out)`);      // what shows: the pulse on a vein of ember, a glowing cap, the tip of an icicle, a star
    // nothing in it is a filled shape that could be taken for a rock or a bumper stone: only lines and points, never three pixels by three
    let solid = 0;
    for (let y = 0; y < fb.h - 2; y++) for (let x = 0; x < fb.w - 2; x++) {
      let all = true;
      for (let j = 0; j < 3 && all; j++) for (let k = 0; k < 3 && all; k++) all = fb.px[(y + j) * fb.w + x + k] !== bg;
      if (all) solid++;
    }
    assert.equal(solid, 0, `${pal.name}: thin lines and points only`);
  }
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    const a = makeFb(180, 600), b = makeFb(180, 600);
    drawDepth(a, 0, { ...BIOMES[i], bg: '#101010' }, 3); drawDepth(b, 0, { ...BIOMES[j], bg: '#101010' }, 3);
    assert.ok(differing(a, b) > 100, `${names[i]} and ${names[j]} are not the same`);
  }
  const none = makeFb(180, 600); none.px.fill(1);
  drawDepth(none, 0, LIGHT, 3); drawDepth(none, 0, { ...BIOMES[0], depth: null }, 3);
  assert.ok(none.px.every((p) => p === 1), 'no layer in the shaft of light');
  const dusk = makeFb(180, 600), day = makeFb(180, 600); dusk.px.fill(1); day.px.fill(1);
  drawDepth(dusk, 0, { ...BIOMES[3], open: 1 }, 3); drawDepth(day, 0, BIOMES[3], 3);
  assert.ok(dusk.px.every((p) => p === 1) && !day.px.every((p) => p === 1), 'where the sky is open the openings in the rock are gone: the sky itself stands there');
  // it moves with a third of the camera
  const here = makeFb(180, 300), up = makeFb(180, 300), bg = col(BIOMES[0].bg);
  here.px.fill(bg); up.px.fill(bg);
  drawDepth(here, 0, BIOMES[0], 0); drawDepth(up, -90, BIOMES[0], 0);
  const shift = Math.round(90 * DEPTH_SPEED);
  let same = 0, all = 0;
  for (let y = 0; y < 300 - shift; y++) for (let x = 0; x < 180; x++) { if (here.px[y * 180 + x] !== bg) { all++; if (up.px[(y + shift) * 180 + x] === here.px[y * 180 + x]) same++; } }
  assert.ok(all > 30 && same === all, 'the camera climbs 90 px, the layer sinks 30');
  // and the world draws it behind its rocks
  const st = createRun(1, { flood: false }), a = makeFb(180, 300), b = makeFb(180, 300);
  drawWorld(a, st, { y: -200 }, art, BIOMES[1]); drawWorld(b, st, { y: -200 }, art, { ...BIOMES[1], depth: null });
  assert.ok(differing(a, b) > 20, 'drawWorld draws the layer');
});

// ---- the open sky ----

test('above a Surface stage the sky opens: only there, in its upper half, and the rocks keep their colours', () => {
  const y = (stage, share) => -(stageBase(stage) + share * stageLen(stage));
  assert.equal(paletteAt(4, y(4, 0.2)), BIOMES[3], 'below: the Surface as it was');
  assert.equal(openAt(4, y(4, OPEN_FROM)), 0);
  assert.equal(openAt(4, y(4, OPEN_FROM + OPEN_OVER)), 1);
  assert.equal(openAt(8, y(8, 0.95)), 1, 'every Surface stage');
  for (const stage of [1, 2, 3, 5, 6, 7]) assert.equal(openAt(stage, y(stage, 0.95)), 0, `stage ${stage} has no sky`);
  const half = paletteAt(4, y(4, OPEN_FROM + OPEN_OVER / 2)), full = paletteAt(4, y(4, 0.95));
  assert.ok(half.open > 0.4 && half.open < 0.6);
  assert.equal(full.bg, OPEN.bg);
  assert.deepEqual(full.rock, BIOMES[3].rock);
  assert.equal(full.wall, BIOMES[3].wall);
  assert.ok(lum(col(full.bg)) < lum(col(BIOMES[3].bg)) - 100, 'the ground turns to the dark of the evening');
  assert.ok(lum(col(full.rock[1])) > lum(col(full.bg)) + 100, 'the rocks stand out against it');
  const st = createRun(1, { flood: false }), plain = makeFb(180, 300), open = makeFb(180, 300);
  st.blocks = []; st.motes = []; st.mode = 'dead';
  drawWorld(plain, st, { y: -5000 }, art, { ...BIOMES[3], depth: null }); drawWorld(open, st, { y: -5000 }, art, { ...full, depth: null });
  const mint = (fb) => { let n = 0; for (const p of fb.px) if (((p >>> 8) & 255) > (p & 255) + 14 && ((p >>> 8) & 255) > 110) n++; return n; };
  assert.ok(mint(open) > mint(plain) + 150, 'the northern light stands in it');
  const inked = (fb, hex) => fb.px.reduce((n, p) => n + (p === col(hex) ? 1 : 0), 0);
  assert.ok(inked(plain, BIOMES[3].far) > 500 && inked(open, full.far) < inked(plain, BIOMES[3].far) * 0.6, `the far rock draws back and leaves the sky its room (${inked(plain, BIOMES[3].far)} pixels of it below, ${inked(open, full.far)} under the open sky)`);
});

test('the sky: the same frame draws the same sky, it moves, and nothing of it is there at strength 0', () => {
  const sky = (frame, o) => { const fb = makeFb(180, 200); fb.px.fill(7); drawSky(fb, 0, 180, 0, 200, frame, o); return fb; };
  assert.equal(differing(sky(5), sky(5)), 0);
  assert.ok(differing(sky(5), sky(17)) > 200, 'the curtains wander');
  assert.ok(sky(5, { a: 0 }).px.every((p) => p === 7));
  assert.equal(sky(5).px[0], col(DUSK[0]));
  assert.equal(sky(5, { tones: NIGHT, light: 0 }).px[0], col(NIGHT[0]));
  assert.ok(differing(sky(5), sky(5, { light: 0 })) > 500, 'without its light: only dusk and stars');
  for (let x = 0; x < 180; x += 7) for (let k = 0; k < 3; k++) { const c = curtain(x, 1.5, k); assert.ok(c >= 0 && c <= 1); }
  const part = makeFb(180, 200); part.px.fill(7);
  drawSky(part, 40, 100, 20, 120, 5);
  assert.ok(part.px.every((p, i) => p === 7 || (i % 180 >= 40 && i % 180 < 100 && Math.floor(i / 180) >= 20 && Math.floor(i / 180) < 120)), 'it stays in its columns and rows');
});

// ---- the scarab as a guide ----

test('the scarab leads out of a string, circles at a new best and comes to where the seeker fell: one scarab, in one place', () => {
  const DARK = col('#0D0A07'), gold = col('#E3C675');
  const blank = () => { const fb = makeFb(180, 300); fb.px.fill(DARK); return fb; };
  const where = (fb) => { let sx = 0, sy = 0, n = 0; fb.px.forEach((p, i) => { if (p === gold) { sx += i % 180; sy += Math.floor(i / 180); n++; } }); return n ? { x: sx / n, y: sy / n, n } : null; };
  const c = makeCompanion();
  assert.equal(c.act, null);
  // it leads: from the seeker up and out of the picture, and then it is done
  lead(c, 100, 90, 200);
  let last = Infinity;
  for (let f = 100; f < 100 + LEAD - 3; f++) {
    const fb = blank();
    assert.ok(drawAct(fb, c, f, 90, 200));
    const at = where(fb);
    if (at) { assert.ok(at.y < last, 'ever higher'); last = at.y; }
  }
  assert.ok(last < 120, `it has flown far ahead of him (${last})`);
  assert.equal(drawAct(blank(), c, 100 + LEAD, 90, 200), false);
  assert.equal(c.act, null, 'when it is done it is free again');
  // it circles: around him, on every side
  circle(c, 300);
  const sides = new Set();
  for (let f = 300; f < 300 + CIRCLE; f++) { const fb = blank(); assert.ok(drawAct(fb, c, f, 90, 150)); const at = where(fb); if (at && at.n > 20) { assert.ok(Math.hypot(at.x - 90, at.y - 146) < 26, 'near him'); sides.add(at.x < 90 ? 'l' : 'r'); sides.add(at.y < 146 ? 'u' : 'd'); } }
  assert.equal(sides.size, 4);
  assert.equal(drawAct(blank(), c, 300 + CIRCLE, 90, 150), false);
  // while it does either, it sits nowhere and does not fly through the shaft
  const p = makeCompanion();
  drawPerched(blank(), p, 'card X', { x: 20, y: 60, w: 140 }, 10);
  assert.equal(p.key, 'card X');
  lead(p, 11, 90, 200);
  assert.equal(p.key, '', 'it leaves its place to lead');
  // it comes to where he fell and hovers there
  const h = makeCompanion();
  sighted(h, 30, 40, 499);
  let at = null;
  for (let f = 500; f < 540; f++) { const fb = blank(); at = drawHover(fb, h, 'fallen', 120, 220, f); assert.ok(where(fb), 'it is there in every frame'); }
  assert.ok(Math.abs(at.x - 120) < 1 && Math.abs(at.y - 220) < 3, 'it has come and hovers');
  assert.equal(h.key, 'fallen');
  assert.equal(drawFlyBy(blank(), h, 2000, 541), false, 'while it hovers there it does not fly through the shaft');
  const from = makeCompanion(), first = blank();
  drawHover(first, from, 'fallen', 120, 220, 10);
  assert.ok(!where(first) || where(first).x > 120, 'unseen before, it comes in from the nearer side');
  let coming = null;
  for (let f = 11; f <= 16; f++) { coming = blank(); drawHover(coming, from, 'fallen', 120, 220, f); }
  assert.ok(where(coming) && where(coming).x > 120 && where(coming).x < 180, `half a second later it is in the picture on that side, on its way to him (${where(coming) && where(coming).x.toFixed(0)})`);
});

// ---- the sound of the world and of the menus ----

async function sound(settings = { music: 0, sound: 4 }) {
  const ctx = fakeContext({ worklet: 'none' }), audio = createAudio(() => ctx);
  audio.set(settings);
  audio.resume();
  await new Promise((done) => setTimeout(done, 1));
  const scene = (o = {}) => audio.scene({ stage: 1, mult: 1, still: false, duck: false, caught: false, ...o });
  const pass = (seconds, o) => { for (let f = Math.round(seconds * 60); f > 0; f--) { scene(o); ctx.run(1 / 60); } };
  // the wind: the endless noise, the two filters it feeds, and the gain behind them that lets it be heard
  const wind = () => ctx.nodes.find((n) => n.kind === 'noise' && n.loop), bands = () => wind().out.map((c) => c.dest), air = () => bands()[0].out[0].dest.out[0].dest;
  const last = (node, param) => ctx.calls.filter((c) => c.node === node.label && c.param === param).at(-1);
  return { ctx, audio, scene, pass, wind, bands, air, last };
}

test('no noise lies under a run: the wind of the surface blows only where a scene names it, in gusts, and dies away afterwards', async () => {
  assert.equal(WIND.bands.length, 2);
  for (const [f, q, g] of WIND.bands) assert.ok(f >= 200 && f <= 4000 && q > 0 && g > 0 && g <= 0.06, 'quiet, and nothing shrill');
  // a run in every biome, a minute each, and windows over it: never a noise
  const run = await sound();
  for (const stage of [1, 2, 3, 4, 5]) { run.pass(12, { stage }); run.pass(2, { stage, duck: true }); }
  assert.equal(run.ctx.log.noise, 0, 'the endless noise is never started');
  assert.equal(run.air().gain.value, 0, 'and what would let it be heard stays shut');
  // the intro names the wind: it blows, its level moves, and nothing drips under it
  const s = await sound();
  s.pass(0.1);
  assert.equal(s.ctx.log.noise, 0);
  s.pass(0.1, { wind: 1 });
  assert.equal(s.ctx.log.noise, 1, 'named, the wind begins');
  s.bands().forEach((f, i) => assert.deepEqual([f.type, f.frequency.value, f.Q.value, f.out[0].dest.gain.value], ['bandpass', ...WIND.bands[i]]));
  const levels = new Set();
  for (let i = 0; i < 40; i++) { s.pass(0.5, { wind: 1 }); levels.add(Math.round(s.last(s.air(), 'gain').to * 100)); }
  assert.ok(levels.size > 6 && Math.min(...levels) >= 100 * (1 - WIND.gust) - 1 && Math.max(...levels) <= 100 * (1 + WIND.gust) + 1, `it blows in gusts (${levels.size} levels)`);
  assert.equal(s.ctx.log.osc.length, 0, 'in twenty seconds of wind nothing drips');
  // falling, it grows fainter; landed, it is told to be silent, and softly
  s.pass(0.5, { wind: 0.5 });
  const half = s.last(s.air(), 'gain').to;
  assert.ok(half > 0 && half <= 0.5 * (1 + WIND.gust) + 0.01, 'half the wind, half the level');
  s.pass(0.1);
  const gone = s.last(s.air(), 'gain');
  assert.deepEqual([gone.to, gone.how, gone.over], [0, 'target', WIND_FADE], 'the scene names it no more: it dies away');
  const calls = s.ctx.calls.length;
  s.pass(10);
  assert.equal(s.ctx.calls.filter((c, i) => i >= calls && c.node === s.air().label).length, 0, 'and nothing brings it back');
  assert.equal(s.ctx.log.noise, 1, 'one wind, started once');
  // never with the sound off
  const off = await sound({ music: 0, sound: 0 });
  off.pass(1, { wind: 1 });
  assert.equal(off.ctx.log.noise, 0);
});

test('in the air something small is heard now and then, in the tuning and never higher than the bells of the effects; never with the sound off', async () => {
  const inTuning = (f) => { for (let n = 0; n <= 12; n++) { const x = f / 48 * 2 ** n; if (Math.abs(x - Math.round(x)) < 1e-9) return true; } return false; };
  for (const [stage, biome] of [[1, 0], [2, 1], [3, 2]]) {
    const s = await sound();
    s.pass(60, { stage });
    const drops = s.ctx.log.osc.filter((o) => o.frequency.inputs.length > 0);
    assert.ok(drops.length >= 3 && drops.length <= 14, `${BIOMES[biome].name}: ${drops.length} in a minute`);
    for (const o of drops) { assert.ok(inTuning(o.frequency.value), `${o.frequency.value} Hz`); assert.ok(o.frequency.value <= pitch(11, 3), 'not higher than the run of the power-ups'); }
  }
  assert.deepEqual(AIRS.map((a) => (a ? a[4] : null)), ['drip', 'wood', 'glass', null]);
  const still = await sound();
  still.pass(60, { stage: 4 });
  assert.equal(still.ctx.log.osc.length + still.ctx.log.noise, 0, 'the Surface is still');
  const off = await sound({ music: 0, sound: 0 });
  off.pass(30, { stage: 1 });
  assert.equal(off.ctx.log.osc.length + off.ctx.log.noise, 0, 'sound off: no air and no drops');
  const asleep = await sound();
  asleep.ctx.state = 'suspended';
  for (let i = 0; i < 600; i++) asleep.scene();
  assert.equal(asleep.ctx.log.osc.length + asleep.ctx.log.noise, 0, 'a context that does not run: nothing piles up');
});

test('the menus sound: a tap of wood when the choice moves, two bells up for a choice, two down for the way back', async () => {
  const s = await sound();
  s.pass(0.1, { stage: 4 });
  const bells = () => s.ctx.log.osc.filter((o) => o.frequency.inputs.length > 0).map((o) => o.frequency.value);
  s.audio.ui('move');
  assert.deepEqual(bells(), [pitch(4, 2)]);
  s.audio.ui('pick');
  assert.deepEqual(bells().slice(1), [pitch(0, 3), pitch(4, 3)], 'upward');
  s.audio.ui('back');
  assert.deepEqual(bells().slice(3), [pitch(4, 2), pitch(0, 2)], 'downward');
  s.audio.ui('nothing');
  assert.equal(bells().length, 5);
  const off = await sound({ music: 4, sound: 0 });
  off.pass(0.1);
  for (const kind of ['move', 'pick', 'back']) off.audio.ui(kind);
  assert.equal(off.ctx.log.osc.length, 0, 'sound off: silent');
  const early = createAudio(() => fakeContext({ worklet: 'none' }));
  early.ui('pick');                                        // before the first input there is no context: nothing happens
});

test('the intro has its own sounds, and the music steps back under it until the seeker lands', async () => {
  const s = await sound({ music: 4, sound: 4 });
  s.pass(0.1);
  const tone = s.ctx.nodes.find((n) => n.kind === 'biquad'), level = s.ctx.nodes.find((n) => n.kind === 'gain' && n.out.some((c) => c.dest === tone));
  assert.ok(Math.abs(level.gain.value - MUSIC_LEVEL) < 1e-9);
  s.pass(0.1, { hush: 0.35 });
  assert.ok(Math.abs(level.gain.value - MUSIC_LEVEL * 0.35) < 1e-9, 'hushed');
  s.pass(0.1);
  const rise = s.last(level, 'gain');
  assert.ok(Math.abs(rise.to - MUSIC_LEVEL) < 1e-9 && rise.over >= 0.3, 'and it rises again, it does not jump');
  for (const type of ['rift', 'call', 'leap', 'arrive']) {
    const before = s.ctx.log.osc.length + s.ctx.log.noise;
    s.audio.events([{ type }]);
    assert.ok(s.ctx.log.osc.length + s.ctx.log.noise > before, `${type} is heard`);
  }
});
