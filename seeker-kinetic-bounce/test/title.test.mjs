import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { step } from '../src/sim.js';
import { BIOMES, biomeOf } from '../src/stages.js';
import { makeFb } from '../src/render/fb.js';
import { makeCamera, updateCamera, drawWorld } from '../src/render/world.js';
import { drawWindow } from '../src/render/hud.js';
import { quietRun, TITLE_DROP } from '../src/title.js';
import { loadArt } from '../tools/art.mjs';

const art = loadArt();
// the tallest title: best values and a medal, and the hint at the lower edge
const TITLE = { plain: true, word: 2, name: 4, lines: ['BEST 123456  1234 m  STAGE 12', '*GOLD MEDAL'], items: ['SINGLE PLAYER (PvE)', 'BATTLE ROYALE (PvP)', 'kinetic bounce CODEX', 'OPTIONS / EXTRAS', 'CREDITS', 'PRIVACY'], hint: ['H', 'HELP'] };

test('the quiet scene of the title is the seeker on one rock and nothing else', () => {
  const st = quietRun();
  const things = () => [st.blocks.length, st.motes.length, st.powerups.length, st.hazards.length, st.enemies.length, st.gates.length];
  assert.deepEqual(things(), [1, 0, 0, 0, 0, 0]);
  for (let i = 0; i < 4 * st.blocks[0].beats * T.BEAT; i++) step(st, { press: false });      // four turns of the rock
  assert.deepEqual(things(), [1, 0, 0, 0, 0, 0], 'nothing is generated while the title is shown');
  assert.equal(st.mode, 'ride');
  assert.equal(st.hearts, T.HEARTS);
  assert.deepEqual(quietRun(), quietRun(), 'and it is the same scene every time');
});

test('the title never paints over the rock, the seeker or his aim, whichever item is chosen', () => {
  for (const viewH of [T.VIEW_MIN_H, 320, 350, T.VIEW_MAX_H]) {
    const st = quietRun(), cam = makeCamera(), pal = BIOMES[biomeOf(st.stage)];
    updateCamera(cam, st, viewH);
    let most = 0, lowest = 0;
    for (let i = 1; i <= st.blocks[0].beats * T.BEAT; i++) {       // one turn of the rock, as the game shows it
      step(st, { press: false });
      updateCamera(cam, st, viewH);
      if (i % 4) continue;
      const view = { y: cam.y - TITLE_DROP }, scene = makeFb(T.VIEW_W, viewH), empty = makeFb(T.VIEW_W, viewH);
      drawWorld(scene, st, view, art, pal);
      const bare = structuredClone(st);                             // the same view without rock and seeker
      bare.blocks = []; bare.mode = 'fly'; bare.seeker.y += 10 * viewH;
      drawWorld(empty, bare, view, art, pal);
      const own = [];
      for (let p = 0; p < scene.px.length; p++) if (scene.px[p] !== empty.px[p]) own.push(p);
      most = Math.max(most, own.length);
      lowest = Math.max(lowest, Math.floor(own.at(-1) / T.VIEW_W));
      for (let sel = 0; sel < TITLE.items.length; sel++) {
        const over = makeFb(T.VIEW_W, viewH);
        over.px.set(scene.px);
        drawWindow(over, art.font, TITLE, sel, 0);
        const lost = own.filter((p) => over.px[p] !== scene.px[p]).length;
        assert.equal(lost, 0, `view ${viewH}, tick ${i}, item ${sel}: the title paints over ${lost} px of the scene`);
      }
    }
    assert.ok(most > 600, `view ${viewH}: rock and seeker are in the picture (${most} px)`);
    assert.ok(lowest < viewH - 20, `view ${viewH}: and they stay well inside it (lowest row ${lowest})`);
  }
});
