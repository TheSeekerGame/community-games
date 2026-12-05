import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { MODELS, play, summary, table, windowsOf, elementsOf } from '../tools/audit.mjs';

// The measuring tool plays the real simulation. These tests keep its counting honest; what the
// numbers mean is not their business.
const SECONDS = 25 * T.TPS;

test('a measured run adds up: every tick is counted once and every point has a source', () => {
  for (const model of ['hastyAvg', 'average', 'up45', 'every96']) {
    const m = play(3, model, SECONDS);
    assert.equal(m.ride + m.fly + m.other, m.ticks, `${model}: the ticks`);
    assert.equal(Object.values(m.pts).reduce((a, b) => a + b, 0), m.score, `${model}: the points`);
    assert.equal(m.multTicks.reduce((a, b) => a + b, 0), m.ticks, `${model}: the ticks at each multiplier`);
    assert.equal(m.waits.length, m.hops, `${model}: one wait for every launch`);
    assert.ok(m.hops > 3 && m.height > 0, `${model}: it has played (${m.hops} launches, ${m.height} m)`);
    assert.ok(m.outcome.up + m.outcome.same + m.outcome.hurt <= m.hops);
    assert.equal(Object.values(m.hurt).reduce((a, b) => a + b, 0), T.HEARTS - m.hearts, `${model}: a heart for every hit`);
  }
});

test('the same seed and model give the same run; another seed gives another', () => {
  assert.deepEqual(play(5, 'hastyAvg', SECONDS), play(5, 'hastyAvg', SECONDS));
  assert.notDeepEqual(play(5, 'hastyAvg', SECONDS).waits, play(6, 'hastyAvg', SECONDS).waits);
});

test('patience is what tells the models apart: the patient one waits longer and misses less', () => {
  const runs = (model) => [1, 2, 3, 4].map((seed) => play(seed, model, SECONDS));
  const hasty = summary(runs('hastyAvg')), patient = summary(runs('average'));
  assert.ok(patient.wait > hasty.wait, `patient waits ${patient.wait.toFixed(2)} s, hasty ${hasty.wait.toFixed(2)} s`);
  const missed = (rs) => rs.reduce((n, r) => n + r.outcome.same + r.outcome.hurt, 0) / rs.reduce((n, r) => n + r.hops, 0);
  assert.ok(missed(runs('average')) < missed(runs('hastyAvg')), 'and fewer of its launches end without a gain');
  assert.ok(MODELS.average.min > MODELS.hastyAvg.min && MODELS.average.sigma === MODELS.hastyAvg.sigma, 'with the same hands');
});

test('a run can be cut off, stopped at a stage, and played with other options of the run', () => {
  const short = play(2, 'perfect', 5 * T.TPS);
  assert.equal(short.ticks, 5 * T.TPS);
  assert.equal(short.dead, false);
  const free = play(2, 'perfect', 200 * T.TPS, { run: { flood: false, hearts: 99 }, toStage: 2 });
  assert.equal(free.stage, 2);
  assert.deepEqual(Object.keys(free.stageAt), ['2']);
  assert.ok(free.pts.stage === T.PT_STAGE && free.pts.time > 0 && free.shares.length === 1, 'what the stage paid is counted by its sources');
  assert.equal(free.pts.unhurt, free.hearts === 99 ? T.PT_UNHURT : 0);
  assert.throws(() => play(1, 'nobody', 10), /No model "nobody"/);
});

test('the summary and its table hold a line for every set of runs', () => {
  const s = summary([1, 2].map((seed) => play(seed, 'hastyAvg', SECONDS)));
  for (const [key, value] of Object.entries(s)) assert.ok(Number.isFinite(value), `${key} is a number (${value})`);
  assert.equal(s.runs, 2);
  assert.ok(s.rideShare > 0 && s.rideShare < 100 && s.reach2 >= 0 && s.reach2 <= 100);
  const lines = table([['now hastyAvg', s], ['then hastyAvg', s]]).split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].includes('heartsPerMinute') && lines[1].startsWith('now hastyAvg'));
  assert.equal(new Set(lines.map((l) => l.length)).size, 1, 'the columns stand below each other');
});

test('the windows of a hop and the elements of a stage are counted from the real world', () => {
  const rows = windowsOf(1, 2);
  assert.ok(rows.length >= 8, `${rows.length} hops in stage 1`);
  for (const r of rows) {
    assert.ok(r.stage === 1 && r.share >= 0 && r.share <= 1);
    assert.ok(r.first < 0 ? r.widest === 0 : r.widest >= 1);
  }
  assert.ok(rows.filter((r) => r.first >= 0).length > rows.length * 0.9, 'nearly every standing place has a good launch within a turn');
  const { keys, rows: stages } = elementsOf(3, 4);
  assert.equal(stages.length, 4);
  const at = (stage, key) => stages[stage - 1][1 + keys.indexOf(key)];
  assert.ok(at(1, 'route') > 15 && at(1, 'caps') === 0 && at(2, 'caps') > 0 && at(2, 'ice') === 0 && at(4, 'ice') > 0 && at(1, 'enemies') === 0 && at(2, 'bat') === 0 && at(3, 'bat') > 0);      // in stage 3 the dry stretch often takes the room where ice may begin
});

test('a model that winds takes the quicker of two ways, and with winding switched off it is the patient model again', () => {
  const runs = (model) => [1, 2, 3, 4].map((seed) => play(seed, model, SECONDS));
  const wound = summary(runs('windAvg')), patient = summary(runs('average'));
  assert.ok(wound.wound > 5 && wound.wound < 95, `it winds some of its launches up (${wound.wound.toFixed(0)} %)`);
  assert.equal(patient.wound, 0);
  assert.ok(wound.wait < patient.wait, `and waits less: ${wound.wait.toFixed(2)} s against ${patient.wait.toFixed(2)} s`);
  const was = T.WIND;
  try {
    T.WIND = 0;
    const off = play(2, 'windAvg', SECONDS), plain = play(2, 'average', SECONDS);
    assert.deepEqual({ ...off, model: '' }, { ...plain, model: '' });
  } finally { T.WIND = was; }
});

test('a model that collects goes for the power-ups on their blocks and gets more of them', () => {
  const runs = (model) => [1, 2, 3, 4, 5, 6].map((seed) => play(seed, model, 3 * SECONDS, { run: { hearts: 99 } }));
  const share = (rs) => rs.reduce((n, r) => n + Object.values(r.powers).reduce((a, b) => a + b, 0), 0) / Math.max(1, rs.reduce((n, r) => n + Object.values(r.powersPassed).reduce((a, b) => a + b, 0), 0));
  const plain = runs('average'), keen = runs('collectAvg');
  assert.ok(keen.reduce((n, r) => n + r.detours, 0) > 0, 'it makes detours');
  assert.equal(plain.reduce((n, r) => n + r.detours, 0), 0);
  assert.ok(share(keen) > share(plain) + 0.1, `it takes ${(100 * share(keen)).toFixed(0)} % of what it passes, the plain model ${(100 * share(plain)).toFixed(0)} %`);
  for (const r of keen) assert.equal(Object.values(r.pts).reduce((a, b) => a + b, 0), r.score);
});
