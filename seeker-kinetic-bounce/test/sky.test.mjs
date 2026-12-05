import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { makeFb, col } from '../src/render/fb.js';
import { UI, HUD_H, HUD_X, HUD_Y, text, textW, drawCard } from '../src/render/hud.js';
import { makeCamera, updateCamera } from '../src/render/world.js';
import { createRun, step } from '../src/sim.js';
import { openAt, biomeOf, stageBase, stageLen } from '../src/stages.js';
import { SIGHTS, ENTRIES, GOALS } from '../src/codex.js';
import { KEY } from '../src/store.js';
import { plan } from '../tools/bot.mjs';
import { loadArt } from '../tools/art.mjs';
import { openGame } from '../tools/fake-browser.mjs';

// The panel OPEN SKY: from the middle of a Surface stage on the shaft opens to the night, and
// a run says so once. A run begun higher up says no panels at all, so this one climbs there:
// main.js in the browser made of fakes, from the first rock of stage 1 into the upper half of
// stage 4. It climbs as tools/bot.mjs does, in a run of its own beside the game: the same
// shaft, the same inputs, tick for tick. That run knows where the picture of the game stands
// (its camera is the game's), and so the tick in which the game finds the sky open.
const { font } = loadArt();
const SECOND = 12, TICK = 1000 / T.TPS;
const SKY = ['OPEN SKY', 'The shaft opens to the night'];

function stands(game, draw, inks) {
  const pic = game.picture, probe = makeFb(pic.w, pic.h);
  draw(probe);
  let n = 0;
  for (let i = 0; i < probe.px.length; i++) {
    if (!inks.has(probe.px[i])) continue;
    if (pic.px[i] !== probe.px[i]) return false;
    n++;
  }
  return n > 0;
}
const PANEL_INKS = new Set([UI.bright, UI.muted].map(col));
const panel = (game, title, words) => stands(game, (probe) => drawCard(probe, font, { sign: null, title, text: words }, T.CARD_TICKS >> 1), PANEL_INKS);
// Whether the display names exactly this height: in its strip the ink stands where the text has it and nowhere else.
function height(game, m) {
  const pic = game.picture, probe = makeFb(pic.w, pic.h), ink = col(UI.muted), str = `${m}m`;
  text(probe, font, str, HUD_X.height - (textW(font, str) >> 1), HUD_Y, ink);
  let n = 0;
  for (let y = 0; y < HUD_H; y++) for (let i = y * pic.w + 70; i < y * pic.w + 100; i++) {
    if ((pic.px[i] === ink) !== (probe.px[i] === ink)) return false;
    if (probe.px[i] === ink) n++;
  }
  return n > 0;
}

// The ticks of a frame: main.js runs as many as the time since the last frame holds and keeps
// the rest. A frame after a long gap drops that rest; half a tick later every frame of n ticks'
// length runs exactly n ticks (up to T.MAX_CATCHUP). To be done where no tick runs: on a window.
function inStep(game) { game.frames(1, 1000); game.frames(1, TICK / 2); }

// A climb of a shaft, frame by frame: for each frame whether he taps before it, how many ticks
// it holds, and what is true after it. viewH: the height of the game's picture, which its
// camera follows. It ends when he is out, or some seconds after the sky has opened.
//   open: the game has found the sky open (as chronicle() of main.js does, once a tick while he lives)
//   share: how far the middle of the open sky has come at the height the picture is anchored to
function climb(seed, viewH, after = 30 * T.TPS) {
  const st = createRun(seed), cam = makeCamera(), frames = [];
  updateCamera(cam, st, viewH);
  let wait = -1, on = 0, open = false, openAt0 = -1;
  while (st.mode !== 'dead' && st.tick < 96 * 900 && (openAt0 < 0 || st.tick < openAt0 + after)) {
    // on a rock he looks for the tick of a launch that ends well, waits for it, and taps
    if (st.mode !== 'ride' || st.seeker.block !== on) wait = -1;
    if (st.mode === 'ride' && wait < 0) { wait = plan(st); on = st.seeker.block; }
    const tap = st.mode === 'ride' && wait === 0, n = st.mode === 'ride' && wait > 0 ? Math.min(wait, T.MAX_CATCHUP) : T.MAX_CATCHUP;
    for (let i = 0; i < n; i++) {
      step(st, { press: tap && i === 0, hold: false, drop: false });
      updateCamera(cam, st, viewH);
      if (st.mode !== 'dead' && !open && openAt(st.stage, cam.y + viewH * T.CAM_ANCHOR) > 0.5) { open = true; openAt0 = st.tick; }
    }
    wait = tap ? -1 : wait - n;
    frames.push({ tap, n, open, stage: st.stage, m: st.maxM, alive: st.mode !== 'dead', share: (-(cam.y + viewH * T.CAM_ANCHOR) - stageBase(st.stage)) / stageLen(st.stage) });
  }
  return { seed, frames, opened: frames.findIndex((f) => f.open), stayed: openAt0 < 0 ? 0 : st.tick - openAt0 };
}

// He has seen and reached everything already: no other panel waits in this run.
const KNOWN = (settings = {}) => ({ [KEY]: JSON.stringify({
  intro: true, settings,
  codex: { runs: 1e4, climbed: 1e7, chain: 1e4, seen: SIGHTS.map((s) => s.id), found: ENTRIES.map((e) => e.id), counts: Object.fromEntries(ENTRIES.map((e) => [e.id, 1e4])), tally: Object.fromEntries(GOALS.map((g) => [g.id, 1e7])) },
}) });

// Plays a climb in the game. Returns for every frame whether the panel stood in the picture.
async function play(way, stored) {
  const game = await openGame({ search: `?seed=${way.seed}`, stored });
  game.frames(1);
  game.key('Enter'); game.frames(1);                           // SINGLE PLAYER
  inStep(game);
  game.key('Enter');                                           // FREE CLIMB
  const said = [];
  for (const f of way.frames) {
    if (f.tap) game.key('Space');
    game.frames(1, f.n * TICK);
    said.push(panel(game, ...SKY));
  }
  return { game, said };
}

test('in the upper half of a Surface stage a panel says OPEN SKY: once, not before the sky is open, and not with the hints off', async () => {
  const viewH = (await openGame()).picture.h;
  // the first shaft in which the climber of this test gets there and stays a while
  let way = null;
  const tried = [];
  for (let seed = 1; seed <= 12 && !way; seed++) {
    const c = climb(seed, viewH);
    tried.push(`seed ${seed}: ${c.opened < 0 ? `out in stage ${c.frames.at(-1).stage}` : `open, and ${c.stayed} ticks on`}`);
    if (c.opened >= 0 && c.stayed >= 10 * T.TPS) way = c;
  }
  assert.ok(way, `in none of these shafts the climber of this test reaches the open sky: ${tried.join('; ')}`);
  const at = way.opened, there = way.frames[at], w = `seed ${way.seed}`;
  assert.equal(biomeOf(there.stage), 3, `${w}: the sky opens in a Surface stage (stage ${there.stage})`);
  assert.equal(there.stage, 4, 'the first of them');
  assert.ok(there.share > 0.59 && there.share < 0.62, `${w}: where the sky is half open: ${there.share.toFixed(3)} of the stage's way`);

  const { game, said } = await play(way, KNOWN());
  assert.ok(height(game, way.frames.at(-1).m), `${w}: the game climbed as the run beside it did, up to ${way.frames.at(-1).m} m`);
  const first = said.indexOf(true);
  assert.ok(first >= 0, `${w}: the panel never came (the sky opened in frame ${at} of ${said.length})`);
  assert.ok(first >= at, `${w}: the panel came in frame ${first}, before the sky was open (frame ${at}, stage ${way.frames[first].stage}, ${way.frames[first].share.toFixed(3)} of its way)`);
  assert.ok(first <= at + SECOND, `${w}: the panel came in frame ${first}, long after the sky had opened (frame ${at})`);
  let times = 0, frames = 0;
  said.forEach((s, i) => { if (s) { frames++; if (!said[i - 1]) times++; } });
  assert.equal(times, 1, `${w}: the panel came ${times} times in the ${((said.length - at) / SECOND).toFixed(0)} s after the sky had opened`);
  assert.ok(frames >= SECOND && frames <= 3 * SECOND, `${w}: it stood for ${frames} frames`);
  for (let stage = 1; stage < 4; stage++) assert.ok(way.frames.some((f) => f.stage === stage), `${w}: he came through stage ${stage}`);

  // the same climb with the hints off: the sky opens, and no panel says so
  const quiet = await play(way, KNOWN({ hints: false }));
  assert.ok(height(quiet.game, way.frames.at(-1).m), `${w}: the same climb, up to ${way.frames.at(-1).m} m`);
  assert.equal(quiet.said.filter(Boolean).length, 0, 'with the hints off nothing is said');
});
