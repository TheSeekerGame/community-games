import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun } from '../src/sim.js';
import { playRun } from '../tools/bot.mjs';

// With the flood switched off the bot plays many seeds to the end of stage 10, where the shaft
// is as hard as it gets, past the flying
// enemies and the growths on the walls. 99 hearts, so the test measures whether the world can
// be climbed, not how well the bot plays. In the trial run it was hurt at most 3 times a seed.
for (let seed = 1; seed <= 12; seed++) {
  test(`the bot climbs through stage 10, seed ${seed}`, () => {
    const st = createRun(seed, { flood: false, hearts: 99 });
    const done = playRun(st, 11, 500000);
    assert.ok(done, `seed ${seed}: stuck in stage ${st.stage} at ${st.maxM} m (tick ${st.tick}, mode ${st.mode}, seeker ${Math.round(st.seeker.x)}/${Math.round(st.seeker.y)})`);
    assert.ok(st.hearts > 90, `seed ${seed}: the bot was hurt ${99 - st.hearts} times`);
  });
}
