import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun } from '../src/sim.js';
import { GROWTHS } from '../src/stages.js';
import { makeFb, col } from '../src/render/fb.js';
import { textW, layoutWindow, drawWindow } from '../src/render/hud.js';
import { climbedWords } from '../src/render/hall.js';
import { SIGHTS, ENTRIES, GROUPS, POWER_NAMES, GOALS, GOAL_PAGES, STEPS_IN_ALL, RANKS, rankOf, reached, stepsOf, stepsPassed, short, goalRows, sprinted, CAUSES, lostTo, FOUND_PAGES, emptyCodex, hallOf, codexItems, tidy, sights, meet, deeds, runNotes, note, close, dayOf, daySeed, summary, foundPairs } from '../src/codex.js';
import { loadArt } from '../tools/art.mjs';

const { font } = loadArt();
const LIVING = Object.keys(T.CREATURES);

// A run with nothing in it but what a test puts there.
function empty() {
  const st = createRun(1);
  st.blocks.length = 1; st.motes = []; st.enemies = []; st.hazards = []; st.gen.y = -Infinity;
  return st;
}

test('the sights: what can come into the picture, each with a name and one line that fits a panel', () => {
  assert.deepEqual(SIGHTS.map((s) => s.id), ['gift', 'rail', 'cap', 'bumper', 'ice', 'spike', 'plate', 'bomb', 'flyer', ...Object.keys(T.CREATURES), 'growth0', 'growth1', 'growth2', 'growth3']);
  assert.deepEqual(SIGHTS.find((s) => s.id === 'bumper'), { id: 'bumper', name: 'BUMPER STONE', line: 'It throws you back, unhurt' });
  assert.deepEqual(SIGHTS.find((s) => s.id === 'bomb'), { id: 'bomb', name: 'EMBER BOMB', line: 'Leave it within three beats' });
  for (const s of SIGHTS) {
    assert.match(s.name, /^[A-Z][A-Z -]+$/, s.id);
    assert.ok(s.line.length > 8 && textW(font, s.line) <= 148 && textW(font, s.name) <= 148, `${s.id}: "${s.line}" fits`);
  }
  assert.equal(new Set(SIGHTS.map((s) => s.name)).size, SIGHTS.length);
});

test('the entries: in four groups; every special rock, every power-up by its name, every kind of creature, the growth of every biome', () => {
  assert.deepEqual(ENTRIES.map((e) => e.id), ['rail', 'cap', 'bumper', 'ice', 'spike', 'plate', 'bomb', 'flyer', ...T.POWERS, ...Object.keys(T.CREATURES), 'growth0', 'growth1', 'growth2', 'growth3']);
  assert.equal(ENTRIES.length, 18 + Object.keys(T.CREATURES).length);
  assert.deepEqual(GROUPS, [['rocks', 'ROCKS'], ['powers', 'POWER-UPS'], ['creatures', 'CREATURES'], ['growths', 'ON THE WALLS']]);
  assert.deepEqual([...new Set(ENTRIES.map((e) => e.group))], GROUPS.map(([group]) => group));
  assert.deepEqual(ENTRIES.filter((e) => e.group === 'growths').map((e) => e.name), GROWTHS.map((g) => g.name.toUpperCase()));
  assert.deepEqual(ENTRIES.filter((e) => e.group === 'powers').map((e) => e.name), ['SHELL', 'ATTUNEMENT', 'STILLNESS', 'VISOR', 'SURGE', 'HEART']);
  assert.deepEqual(Object.keys(POWER_NAMES), T.POWERS, 'every power-up has a name');
  for (const e of ENTRIES) assert.ok(/^[A-Z][A-Z -]+$/.test(e.name) && textW(font, e.name) <= 148, e.id);
  assert.equal(new Set(ENTRIES.map((e) => e.name)).size, ENTRIES.length);
  assert.ok(!ENTRIES.some((e) => e.id === 'gift'), 'a power-up on its rock is a sight, the six power-ups are the entries');
});

test('the milestones: twenty-four goals in steps on two pages, each a line that fits its window; every cause of a lost heart has its words', () => {
  assert.equal(GOALS.length, 24);
  assert.equal(new Set(GOALS.map((g) => g.id)).size, 24);
  assert.deepEqual(GOAL_PAGES, ['THE CLIMB', 'DAILY AND SPECIAL']);
  assert.deepEqual([0, 1].map((p) => GOALS.filter((g) => g.page === p).map((g) => g.id)), [
    ['stage', 'chain', 'height', 'score', 'clean', 'wound', 'row', 'swift', 'runs', 'climbed', 'cleans', 'points'],
    ['days', 'sprints', 'sprintMedal', 'bombs', 'rides', 'fars', 'lights', 'kinds', 'passes', 'escapes', 'jellies', 'ranks'],
  ]);
  assert.equal(STEPS_IN_ALL, 89);
  assert.ok(GOALS.filter((g) => g.page === 1).length <= 12, 'a page has twelve rows');
  assert.equal(GOALS.find((g) => g.id === 'kinds').steps.at(-1), LIVING.length, 'the last step: every kind there is');
  assert.deepEqual(GOALS.find((g) => g.id === 'ranks').steps, RANKS.map((_, i) => i + 1));
  for (const g of GOALS) {
    assert.ok(g.steps.length >= 3 && g.steps.length <= 4 && g.steps.every((x, i) => i === 0 || x > g.steps[i - 1]), `${g.id}: three or four rising steps`);
    assert.match(g.name, /^[A-Z][A-Z -]+$/);
    // the longest line a goal can have: just below its last step, and all of it reached
    const v = g.steps.at(-1) - 1, all = { ...emptyCodex(), runs: v, climbed: v, tally: { [g.id]: v } };
    // the goals of the creatures follow from what is found and counted
    if (g.id === 'kinds') all.found = LIVING.slice(0, v);
    if (g.id === 'passes') all.counts = { bat: v };
    if (g.id === 'escapes') all.counts = { squid: v };
    if (g.id === 'jellies') all.counts = { jelly: v };
    if (g.id === 'ranks') all.counts = Object.fromEntries(LIVING.map((id) => [id, RANKS[v - 1]]));
    assert.equal(reached(all, g), v, g.id);
    for (const c of [emptyCodex(), all]) {
      const row = goalRows(c, g.page).find((r) => r.name.startsWith(`${g.name}  `));
      assert.ok(row && textW(font, row.name) <= T.VIEW_W - 16 - 20 - 4 * 6 - 4, `${row.name} fits beside its lights`);
      assert.equal(row.lights.length, g.steps.length);
    }
  }
  assert.deepEqual(GOALS.find((g) => g.id === 'score').steps.slice(0, 3), T.MEDALS.map(([, at]) => at).reverse(), 'the first three steps of the points are the medals');
  assert.deepEqual([999, 10000, 25999, 999999, 1000000, 1830000].map(short), ['999', '10K', '25K', '999K', '1M', '1.8M']);
  assert.deepEqual(Object.keys(CAUSES).sort(), ['bomb', 'enemy', 'flood', 'spike', 'wall']);
  assert.equal(CAUSES.bomb, 'AN EMBER BOMB');
  for (const words of Object.values(CAUSES)) assert.ok(textW(font, `LOST TO ${words}`) <= 140);
  // a creature that took the last heart is named
  assert.deepEqual([lostTo('enemy', 'raven'), lostTo('enemy', 'bat'), lostTo('enemy', ''), lostTo('enemy', 'nothing'), lostTo('wall', 'bat'), lostTo('', '')], ['A RAVEN', 'A BAT', 'A CREATURE', 'A CREATURE', 'A GROWTH', 'THE FOG']);
  for (const kind of Object.keys(T.CREATURES)) assert.ok(textW(font, `LOST TO ${lostTo('enemy', kind)}`) <= 140, kind);
});

test('what is in the picture: kinds of rock, creatures and growths whose middle lies inside it, below the display', () => {
  const st = empty(), base = st.blocks[0];
  assert.deepEqual([...sights(st, base.y - 150, 300)], [], 'plain rock is nothing to record');
  const put = (o) => st.blocks.push({ ...base, id: st.blocks.length + 10, ...o });
  put({ y: -100, gift: 'heart' });
  put({ y: -120, rail: { dx: 1, dy: 0, len: 20 } });
  put({ y: -140, kind: 'cap' });
  put({ y: -160, kind: 'ice' });
  put({ y: -180, kind: 'plate' });
  put({ y: -200, spikes: [0] });
  put({ y: -190, kind: 'bumper' });
  st.enemies.push({ kind: 'bat', y: -110 }, { kind: 'raven', y: -130 });
  st.hazards.push({ y: -150, stage: 1 }, { y: -170, stage: 6 });
  const all = sights(st, -300, 300);
  assert.deepEqual([...all].sort(), ['bat', 'bumper', 'cap', 'gift', 'growth0', 'growth1', 'ice', 'plate', 'rail', 'raven', 'spike']);
  assert.deepEqual([...sights(st, -412, 300)].sort(), ['bumper', 'cap', 'growth0', 'growth1', 'ice', 'plate', 'raven', 'spike'], 'not what is less than 12 px above the lower edge');
  assert.deepEqual([...sights(st, -223, 300)].sort(), ['bat', 'bumper', 'cap', 'gift', 'growth0', 'growth1', 'ice', 'plate', 'rail', 'raven'], 'the icicles lie under the display');
  put({ y: -130, fly: { bx: [7.3, 3.1], by: [11.7, 4.3], px: [0, 0], py: [0, 0] } });
  assert.ok(sights(st, -300, 300).has('flyer') && !all.has('flyer'), 'a winged rock in the picture is a sight of its own');
});

test('meeting records what is new and returns it once, in its order; a creature or a growth that is seen is found, a rock or a power-up is not', () => {
  const codex = emptyCodex();
  assert.deepEqual(meet(codex, new Set(['bat', 'rail', 'nothing'])).map((s) => s.id), ['rail', 'bat']);
  assert.deepEqual(codex.seen, ['rail', 'bat']);
  assert.deepEqual(codex.found, ['bat'], 'the rail block has only been seen');
  assert.deepEqual(meet(codex, new Set(['bat', 'rail', 'gift'])).map((s) => s.name), ['POWER-UP']);
  assert.deepEqual(meet(codex, new Set(['bat', 'rail', 'gift'])), []);
  assert.deepEqual(meet(codex, new Set(SIGHTS.map((s) => s.id))).length, SIGHTS.length - 3);
  assert.deepEqual(codex.found, [...Object.keys(T.CREATURES), 'growth0', 'growth1', 'growth2', 'growth3'], 'seeing finds no rock and no power-up');
  // a creature seen before this version found things: found the next time it is in the picture
  const old = { ...emptyCodex(), seen: ['bat'] };
  assert.deepEqual(meet(old, new Set(['bat'])), []);
  assert.deepEqual(old.found, ['bat']);
});

test('found by doing: the rock he lands on, the cap that throws him off, the power-up he takes', () => {
  const st = empty(), base = st.blocks[0], codex = emptyCodex();
  const put = (id, o) => st.blocks.push({ ...base, id, ...o });
  put(11, { rail: { dx: 1, dy: 0, len: 20 } });
  put(12, { kind: 'ice' });
  put(13, { kind: 'plate' });
  put(14, { spikes: [false, true, false, false] });
  put(15, { spikes: [false, false, false, false] });
  put(16, { kind: 'ice', rail: { dx: 0, dy: 1, len: 20 }, spikes: [true, false, false, false] });
  put(17, { kind: 'bomb' });
  const did = (...ev) => deeds(codex, ev, st);
  assert.equal(did({ type: 'land', block: base.id }, { type: 'launch', block: base.id }, { type: 'land', block: 15 }, { type: 'land', block: 99 }), false, 'plain rock, a block without icicles and one that is gone are nothing to find');
  assert.deepEqual(codex.found, []);
  assert.equal(did({ type: 'land', block: 11 }), true);
  assert.equal(did({ type: 'land', block: 11 }), false, 'only once');
  assert.equal(did({ type: 'land', block: 12 }, { type: 'land', block: 13 }), true);
  assert.equal(did({ type: 'land', block: 14 }), true);
  assert.deepEqual(codex.found, ['rail', 'ice', 'plate', 'spike']);
  const all = emptyCodex();
  assert.equal(deeds(all, [{ type: 'land', block: 16 }], st), true);
  assert.deepEqual(all.found, ['rail', 'spike', 'ice'], 'a block can be several things');
  assert.equal(did({ type: 'bounce', kind: 'cap' }), true);
  assert.equal(did({ type: 'bounce', kind: 'cap' }), false, 'a cap is found once');
  assert.equal(did({ type: 'bounce', kind: 'bumper' }), true, 'a bumper stone is found by its own first bounce');
  for (const kind of T.POWERS) assert.equal(did({ type: 'powerup', kind }, { type: 'powerup', kind }), true, kind);
  assert.equal(did({ type: 'powerup', kind: 'luck' }, { type: 'hurt', cause: 'enemy' }, { type: 'kick' }), false, 'no entry for what is unknown, and being hit finds nothing');
  assert.equal(did({ type: 'land', block: 17 }), true, 'an ember bomb by landing on it');
  assert.deepEqual(codex.found, ['rail', 'ice', 'plate', 'spike', 'cap', 'bumper', ...T.POWERS, 'bomb']);
  // and every time is counted
  assert.deepEqual([codex.counts.rail, codex.counts.cap, codex.counts.bumper, codex.counts.shell, codex.counts.bomb, codex.counts.luck], [2, 2, 1, 2, 1, undefined]);
  assert.deepEqual(RANKS, [10, 25, 50, 100]);
  assert.deepEqual([0, 9, 10, 24, 25, 50, 99, 100, 5000].map(rankOf), [0, 0, 1, 1, 2, 3, 3, 4, 4]);
  put(18, { fly: { bx: [7.3, 3.1], by: [11.7, 4.3], px: [0, 0], py: [0, 0] } });
  assert.equal(did({ type: 'land', block: 18 }), true, 'a winged rock by landing on it');
  assert.deepEqual([codex.found.at(-1), codex.counts.flyer], ['flyer', 1], 'and every ride is counted');
});

test('a creature or a growth left well below him is counted, unless it was the one that hit him', () => {
  const st = empty(), base = st.blocks[0], codex = emptyCodex();
  st.blocks.push({ ...base, id: 21, y: -400 });
  st.enemies.push({ id: 31, kind: 'bat', y: -100 }, { id: 32, kind: 'raven', y: -260 }, { id: 33, kind: 'bat', y: -380 });
  st.hazards.push({ id: 41, y: -150, stage: 1 }, { id: 42, y: -250, stage: 2 });
  st.seeker.y = -255;
  deeds(codex, [{ type: 'hurt', cause: 'enemy' }], st);                // the raven beside him: it was its hit
  assert.deepEqual(codex.counts, {}, 'a hit counts nothing');
  const land = () => deeds(codex, [{ type: 'land', block: 21, y: -400 }], st);
  land();
  assert.deepEqual(codex.counts, { bat: 1, growth0: 1, growth1: 1 }, 'the bat and both growths lie 110 px or more below and did not hit; the raven hit; the bat beside him is not passed yet');
  assert.deepEqual(codex.found.slice().sort(), ['bat', 'growth0', 'growth1']);
  land();
  assert.deepEqual(codex.counts, { bat: 1, growth0: 1, growth1: 1 }, 'each is counted once in a run');
  const next = empty();                                               // another run: another bat
  next.blocks.push({ ...base, id: 21, y: -400 });
  next.enemies.push({ id: 31, kind: 'bat', y: -100 });
  deeds(codex, [{ type: 'land', block: 21, y: -400 }], next);
  assert.equal(codex.counts.bat, 2);
});

test('the stage a run is in is a stage reached: a run that ends in stage 1 stands at 1 of 3, not at 0', () => {
  const codex = emptyCodex(), run = runNotes(), st = { stage: 1, chain: 0, maxM: 0, score: 0, blocks: [] };
  assert.equal(goalRows(codex, 0)[0].name, 'STAGE REACHED  0 OF 3', 'before the first run');
  assert.deepEqual(note(codex, run, [], st), [], 'no step is passed by it');
  assert.equal(codex.tally.stage, 1);
  assert.equal(goalRows(codex, 0)[0].name, 'STAGE REACHED  1 OF 3');
  st.stage = 2;
  note(codex, run, [], st);
  note(codex, runNotes(), [], { ...st, stage: 1 });
  assert.equal(codex.tally.stage, 2, 'the best stays');
});

test('milestones: a goal keeps the best of a run or the sum of all, and each step it passes is said once', () => {
  const codex = emptyCodex(), run = runNotes(), st = { chain: 0, maxM: 0, score: 0, blocks: [{ id: 5, fly: {} }, { id: 6, far: true }, { id: 7 }] };
  const names = (ev) => note(codex, run, ev, st).map((m) => m.name);
  for (let i = 0; i < 9; i++) assert.deepEqual(names([{ type: 'land', clean: true, block: 7 }, { type: 'land', clean: false, block: 7 }]), []);
  assert.deepEqual(names([{ type: 'land', clean: true, block: 7 }]), ['DEAD CENTRE IN A RUN 10']);
  assert.deepEqual(names([{ type: 'land', clean: true, block: 7 }]), [], 'only once');
  for (let i = 0; i < 19; i++) assert.deepEqual(names([{ type: 'launch', wound: true }, { type: 'launch', wound: false }]), []);
  assert.deepEqual(names([{ type: 'launch', wound: true }]), ['WIND-UPS IN A RUN 20']);
  // stages: what they reach, unhurt ones in a row, time bonuses half kept, a shaft of light behind him
  assert.deepEqual(names([{ type: 'stage', stage: 2, unhurt: 500, share: 0.49 }]), []);
  assert.deepEqual(names([{ type: 'stage', stage: 3, unhurt: 1000, share: 0.5 }]), ['STAGE REACHED 3', 'STAGES UNHURT 2', 'TIME BONUS HALF KEPT 1']);
  assert.deepEqual(names([{ type: 'stage', stage: 4, unhurt: 0, share: 0.2 }]), [], 'a lost heart: the row begins anew');
  assert.deepEqual([run.row, codex.tally.row], [0, 2], 'but the best row stays');
  assert.deepEqual(names([{ type: 'stage', stage: 5, unhurt: 1, share: 0 }]), ['STAGE REACHED 5']);
  assert.deepEqual(names([{ type: 'stage', stage: 6, unhurt: 1, share: 0 }]), ['SHAFTS OF LIGHT 1'], 'stage 5 began with a shaft of light');
  // what the run itself has reached
  st.chain = 49; st.maxM = 499; st.score = T.MEDALS[2][1] - 1;
  assert.deepEqual(names([]), []);
  st.chain = 50; st.maxM = 500; st.score = T.MEDALS[2][1];
  assert.deepEqual(names([]), ['CHAIN 50', 'METRES IN A RUN 500', 'POINTS IN A RUN 15K']);
  st.chain = 150; st.score = 300000;
  assert.deepEqual(names([]), ['CHAIN 100', 'CHAIN 150', 'POINTS IN A RUN 40K', 'POINTS IN A RUN 120K', 'POINTS IN A RUN 300K']);
  st.chain = 3;
  assert.deepEqual(names([]), []);
  assert.deepEqual([run.chain, codex.tally.chain], [150, 150], 'the longest chain of the run');
  // what is new in the shaft: a ride on a winged rock, a far power-up, an ember bomb left in time
  assert.deepEqual(names([{ type: 'land', block: 5, fresh: true }, { type: 'land', block: 5, fresh: false }, { type: 'land', block: 6, fresh: true }, { type: 'blast', hit: null }, { type: 'blast', hit: {} }]), []);
  assert.deepEqual([codex.tally.rides, codex.tally.fars, codex.tally.bombs], [1, 1, 1], 'a second landing on the same rock is no second ride; a bomb that blew up under him is not left in time');
  assert.deepEqual(names([{ type: 'land', block: 5, fresh: true }, { type: 'land', block: 5, fresh: true }]), ['WINGED ROCKS RIDDEN 3']);
  // all he has climbed: the runs before, and this one as far as it has come
  codex.climbed = 2000; st.maxM = 499;
  assert.deepEqual(names([]), []);
  st.maxM = 500;
  assert.deepEqual(names([]), ['METRES IN ALL 2500']);
  assert.deepEqual(names([]), [], 'said once, though the sum is taken in only at the end of the run');
  assert.equal(stepsOf(codex, GOALS.find((g) => g.id === 'climbed')), 0);
});

test('the end of a run that counts: one more run, its height, points and clean landings, the longest chain if it is longer, a day of the daily shaft once', () => {
  const codex = { ...emptyCodex(), runs: 3, climbed: 400, chain: 12 };
  close(codex, { ...runNotes(), chain: 9, clean: 4 }, { maxM: 88, score: 1200 });
  assert.deepEqual([codex.runs, codex.climbed, codex.chain, codex.tally.cleans, codex.tally.points, codex.tally.days], [4, 488, 12, 4, 1200, undefined]);
  close(codex, { ...runNotes(), chain: 14, clean: 6 }, { maxM: 12, score: 300 }, '2026-11-29');
  assert.deepEqual([codex.runs, codex.climbed, codex.chain, codex.tally.cleans, codex.tally.points, codex.tally.days, codex.lastDay], [5, 500, 14, 10, 1500, 1, '2026-11-29']);
  close(codex, runNotes(), { maxM: 0, score: 0 }, '2026-11-29');
  assert.equal(codex.tally.days, 1, 'the same day again is the same day');
  close(codex, runNotes(), { maxM: 0, score: 0 }, '2026-11-30');
  assert.equal(codex.tally.days, 2);
  const g = (id) => GOALS.find((q) => q.id === id);
  assert.deepEqual([reached(codex, g('runs')), reached(codex, g('climbed')), reached(codex, g('days'))], [7, 500, 2]);
  // sprints: how many were finished, and the best medal
  sprinted(codex, ''); sprinted(codex, 'silver'); sprinted(codex, 'bronze');
  assert.deepEqual([codex.tally.sprints, codex.tally.sprintMedal], [3, 2]);
  assert.deepEqual(goalRows(codex, 1).find((r) => r.name.startsWith('SPRINT MEDAL')), { wide: true, name: 'SPRINT MEDAL  SILVER', lights: [true, true, false], own: false });
});

test('a codex from storage: wrong fields fall back one by one, unknown names are dropped, the order is the codex\'s own, and what the first milestones had reached is kept', () => {
  assert.deepEqual(tidy(undefined), emptyCodex());
  assert.deepEqual(tidy('x'), emptyCodex());
  assert.deepEqual(emptyCodex(), { runs: 0, climbed: 0, chain: 0, seen: [], found: [], counts: {}, tally: {}, lastDay: '' });
  assert.deepEqual(tidy({ runs: 4.7, climbed: -3, chain: '9', seen: ['bat', 'dragon', 'gift'], found: ['surge', 'gift', 'bat', 'rail', 'luck'], marks: 'all', powers: ['surge', 'shell'], counts: { rail: 12.9, luck: 3, bat: -1, surge: 'x' }, tally: { stage: 5, nonsense: 9, chain: -2 }, lastDay: 20261129 }),
    { runs: 4, climbed: 0, chain: 0, seen: ['gift', 'bat'], found: ['rail', 'surge', 'bat'], counts: { rail: 12 }, tally: { stage: 5 }, lastDay: '' });
  const old = tidy({ chain: 120, marks: ['far', 'tundra', 'icecaves', 'circle', 'chain', 'gold', 'unhurt', 'higher'] });
  assert.deepEqual(old.tally, { stage: 5, chain: 120, score: 120000, row: 5, height: 3000 }, 'the milestones of the first days as the numbers they stood for; the longest chain is one of them');
  assert.equal(old.marks, undefined);
  assert.equal(tidy({ lastDay: '2026-11-29' }).lastDay, '2026-11-29');
});

test('the day: the date of the player\'s calendar, and a seed that is the same for that day and another for the next', () => {
  assert.equal(dayOf(new Date(2026, 10, 21, 23, 59)), '2026-11-21');
  assert.equal(dayOf(new Date(2027, 0, 5, 0, 0)), '2027-01-05');
  const seeds = ['2026-11-21', '2026-11-22', '2026-11-23', '2027-11-21'].map(daySeed);
  assert.equal(daySeed('2026-11-21'), seeds[0]);
  assert.equal(new Set(seeds).size, 4);
  for (const s of seeds) assert.ok(Number.isInteger(s) && s >= 0 && s < 2 ** 32);
});

test('the windows of the codex: the numbers, what was found group by group with its counts and ranks, the milestones page by page; every line fits, and so does the tallest window', () => {
  const codex = { ...emptyCodex(), runs: 37, climbed: 12480, chain: 23, seen: ['rail', 'bat', 'growth1', 'plate'], found: ['rail', 'surge', 'bat', 'growth1'], counts: { rail: 137, surge: 9, bat: 26 }, tally: { stage: 3, chain: 50 } };
  const daily = { day: '2026-11-21', score: 23450, height: 388, stage: 3 };
  assert.equal(stepsPassed(codex), 6, 'stage 3, a chain of 50, 25 runs, 10000 m');
  // the numbers of all runs stand under the niches of the vault, how much is his in the two ways on, and the lines are today's alone
  assert.deepEqual(hallOf(codex), { runs: 37, climbed: 12480, chain: 23 });
  assert.deepEqual(codexItems(codex), [`FOUND  (4/${ENTRIES.length})`, 'MILESTONES  (6/89)']);
  assert.deepEqual([climbedWords(0), climbedWords(99999), climbedWords(100000), climbedWords(1234567)], ['0 m', '99999 m', '100 km', '1234 km'], 'what he has climbed fits under its niche however far it is');
  for (const m of [99999, 999999, 9999999]) assert.ok(textW(font, climbedWords(m)) <= 50, climbedWords(m));
  assert.deepEqual(summary(codex, daily, '2026-11-21'), ['TODAY 23450  388 m']);
  assert.deepEqual(summary(codex, daily, '2026-11-22'), [], 'yesterday\'s shaft is not today\'s');
  assert.deepEqual(summary(codex, daily, '2026-11-21', { day: '2026-11-21', time: 9055, hits: 1 }), ['TODAY 23450  388 m', 'SPRINT 1:34.3'], 'and today\'s sprint below it');
  assert.deepEqual(summary(codex, daily, '2026-11-21', { day: '2026-11-20', time: 9055, hits: 1 }), summary(codex, daily, '2026-11-21'), 'not yesterday\'s');
  // the creatures two in a line: the bat that was found, then every other kind with its name kept back
  const KINDS = Object.keys(T.CREATURES).length, names = ['*BAT 26#2', ...Array(KINDS - 1).fill('- - -')], living = [];
  for (let i = 0; i < names.length; i += 2) living.push(i + 1 < names.length ? `${names[i]}\t${names[i + 1]}` : names[i]);
  assert.deepEqual(foundPairs(codex), [
    'ROCKS', '*RAIL BLOCK 137#4\t- - -', '- - -\t- - -', '- - -\t- - -', '- - -\t- - -',
    'POWER-UPS', '- - -\t- - -', '- - -\t- - -', '*SURGE 9#0\t- - -',
    'CREATURES', ...living,
    'ON THE WALLS', '- - -\t*THORN ROOTS#0', '- - -\t- - -',
  ], 'the window has them two in a line, each with how often it was met and its rank');
  // its two pages: what stands in the shaft, and what lives in it
  assert.deepEqual(FOUND_PAGES.map((p) => p.name), ['ROCKS AND POWERS', 'CREATURES']);
  assert.deepEqual(foundPairs(codex, 0).filter((l) => !l.includes('\t')), ['ROCKS', 'POWER-UPS', 'ON THE WALLS']);
  assert.deepEqual(foundPairs(codex, 1), ['CREATURES', ...living]);
  assert.deepEqual([...foundPairs(codex, 0), ...foundPairs(codex, 1)].sort(), foundPairs(codex).sort(), 'together they hold every entry once');
  assert.equal(foundPairs({ ...codex, counts: { rail: 123456 } })[1], '*RAIL BLOCK 999#4\t- - -', 'a count stays three digits wide');
  for (const e of ENTRIES) assert.ok(textW(font, `${e.name} 999`) + 7 <= 82, `${e.name} with its count and sign fits half a window`);
  assert.deepEqual(goalRows(codex, 0).slice(0, 2), [
    { wide: true, name: 'STAGE REACHED  3 OF 5', lights: [true, false, false, false], own: false },
    { wide: true, name: 'CHAIN  50 OF 100', lights: [true, false, false], own: false },
  ]);
  assert.deepEqual(goalRows({ ...codex, tally: { chain: 150 } }, 0)[1], { wide: true, name: 'CHAIN  150', lights: [true, true, true], own: true }, 'all steps passed: good news');
  assert.deepEqual(goalRows(codex, 1)[2], { wide: true, name: 'SPRINT MEDAL  NONE YET', lights: [false, false, false], own: false });
  const full = { ...emptyCodex(), runs: 99999, climbed: 9999999, chain: 999, found: ENTRIES.map((e) => e.id) };
  for (const line of [...summary(full, { day: 'x', score: 9999999, height: 99999, stage: 99 }, 'x'), ...foundPairs(full).flatMap((l) => l.split('\t'))]) assert.ok(textW(font, line.replace(/^\*/, '').replace(/ \d+#\d$/, '')) <= 160, line);
  const fb = { w: T.VIEW_W, h: T.VIEW_MIN_H };
  for (const [title, win] of [['FOUND', { lines: foundPairs(full, 0), items: ['NEXT: CREATURES', 'BACK', 'HOME'] }], ['FOUND', { lines: [...foundPairs(full, 1), ...Array(Math.max(0, 9 - Math.ceil(KINDS / 2))).fill('- - -\t- - -')], items: ['NEXT: ROCKS AND POWERS', 'BACK', 'HOME'] }], ['MILESTONES', { lines: [GOAL_PAGES[0]], rows: Array(12).fill(null), items: ['NEXT: DAILY AND SPECIAL', 'BACK', 'HOME'] }]]) {
    const L = layoutWindow(fb, font, { title, items: ['BACK', 'HOME'], foot: 2, ...win });
    assert.ok(L.y >= 0 && L.y + L.h <= fb.h, `${title}: ${L.h} px of ${fb.h}`);
  }
  // In the window an entry that has a rank wears its sign after its count: a small diamond in the ink of the rank. Its
  // middle and its four tips, where drawWindow puts it: 4 px right of the words, which stand with it in the middle of their half.
  const SIGN = [null, '#C0834A', '#B9C2CC', '#F2C14E', '#FFF1C8'].map((hex) => hex && col(hex));
  const signOf = (page, line, words, ranked) => {
    const pic = makeFb(T.VIEW_W, T.VIEW_MIN_H), W = drawWindow(pic, font, { title: 'FOUND', lines: foundPairs(codex, page), items: ['NEXT', 'BACK', 'HOME'], foot: 2 }, 0, 0);
    const x = W.x + Math.round(W.w * 0.25) - ((textW(font, words) + (ranked ? 7 : 0)) >> 1) + textW(font, words) + 4, y = W.lineY + line * 11 + 4;
    return [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2]].map(([dx, dy]) => SIGN.indexOf(pic.px[(y + dy) * pic.w + x + dx]));
  };
  assert.deepEqual(signOf(0, 1, 'RAIL BLOCK 137', true), [4, 4, 4, 4, 4], 'met 137 times: the sign of the fourth rank, the one that shines');
  assert.deepEqual(signOf(1, 1, 'BAT 26', true), [2, 2, 2, 2, 2], 'met 26 times: the silver of the second');
  assert.deepEqual(signOf(0, 8, 'SURGE 9', false), [-1, -1, -1, -1, -1], 'met 9 times: no sign yet');
});

test('a jelly is counted by bouncing off its bell, not by passing it; a moth by passing', () => {
  const codex = emptyCodex(), st = { blocks: [], hazards: [], seeker: { y: -300 }, enemies: [{ id: 1, kind: 'jelly', y: -100 }, { id: 2, kind: 'moth', y: -100 }] };
  deeds(codex, [{ type: 'land', y: -300, block: 0 }], st);
  assert.deepEqual(codex.counts, { moth: 1 });
  deeds(codex, [{ type: 'bounce', kind: 'jelly' }], st);
  assert.deepEqual(codex.counts, { moth: 1, jelly: 1 });
  assert.deepEqual(codex.found, ['moth', 'jelly']);
});

test('out of the fog and through a wisp: what escapes him is counted and found, a wisp he flew through is not passed', () => {
  const st = empty(), base = st.blocks[0], codex = emptyCodex();
  assert.deepEqual(['squid', 'tentacle', 'eel'].map((id) => [SIGHTS.find((s) => s.id === id).name, ENTRIES.find((e) => e.id === id).group]), [['FOG SQUID', 'creatures'], ['TENTACLE', 'creatures'], ['FOG EEL', 'creatures']]);
  assert.deepEqual([lostTo('enemy', 'squid'), lostTo('enemy', 'tentacle'), lostTo('enemy', 'eel')], ['A FOG SQUID', 'A TENTACLE', 'A FOG EEL']);
  // seen where the fog is in the picture
  st.lurk = { kind: 'eel', x: 80, t0: 0, dir: 1, hit: false }; st.flood.y = -100;
  assert.deepEqual([...sights(st, -300, 300)], ['eel']);
  assert.deepEqual([...sights(st, -300, 190)], [], 'not with the line of the fog below the picture');
  st.lurk = null;
  assert.deepEqual([...sights(st, -300, 300)], []);
  // its turn ended without a hit
  assert.equal(deeds(codex, [{ type: 'passed', kind: 'squid' }], st), true);
  assert.equal(deeds(codex, [{ type: 'passed', kind: 'squid' }, { type: 'passed', kind: 'eel' }, { type: 'lurk', kind: 'tentacle' }], st), true);
  assert.deepEqual([codex.found, codex.counts], [['squid', 'eel'], { squid: 2, eel: 1 }], 'coming out of the fog is nothing yet');
  // two wisps below him: he flew through the first
  st.blocks.push({ ...base, id: 21, y: -400 });
  st.enemies.push({ id: 51, kind: 'wisp', y: -100 }, { id: 52, kind: 'wisp', y: -200 }, { id: 53, kind: 'bat', y: -104 });
  deeds(codex, [{ type: 'chill', x: 60, y: -97 }], st);
  deeds(codex, [{ type: 'land', block: 21, y: -400 }], st);
  assert.deepEqual([codex.counts.wisp, codex.counts.bat], [1, 1], 'the wisp he touched does not count, the bat beside it does');
});

test('the goals of the creatures follow from what the codex has found and counted; a step a deed has passed is said with the next tick', () => {
  const codex = emptyCodex(), run = runNotes(), st = { chain: 0, maxM: 0, score: 0, blocks: [], enemies: [], hazards: [], seeker: { y: 0 } };
  const g = (id) => GOALS.find((q) => q.id === id), names = () => note(codex, run, [], st).map((m) => m.name);
  const now = () => ['kinds', 'passes', 'escapes', 'jellies', 'ranks'].map((id) => reached(codex, g(id)));
  assert.deepEqual(now(), [0, 0, 0, 0, 0]);
  codex.found.push('rail', 'shell');
  assert.equal(reached(codex, g('kinds')), 0, 'a rock and a power-up are no kinds of creatures');
  assert.deepEqual(names(), []);
  for (let i = 0; i < 4; i++) deeds(codex, [{ type: 'passed', kind: 'squid' }], st);
  assert.deepEqual(names(), []);
  deeds(codex, [{ type: 'passed', kind: 'tentacle' }], st);
  assert.deepEqual(now(), [2, 0, 5, 0, 0], 'what escapes him is no creature passed');
  assert.deepEqual(names(), ['FOG ESCAPED 5']);
  assert.deepEqual(names(), [], 'once');
  for (let i = 0; i < 5; i++) deeds(codex, [{ type: 'bounce', kind: 'jelly' }], st);
  assert.deepEqual(now(), [3, 0, 5, 5, 0], 'nor is a bounce off a jelly');
  assert.deepEqual(names(), ['JELLY BOUNCES 5']);
  meet(codex, new Set(['bat', 'moth']));
  assert.deepEqual(names(), ['CREATURES MET 5']);
  codex.counts.bat = 30; codex.counts.moth = 19;
  assert.deepEqual(names(), []);
  codex.counts.moth = 20;
  assert.deepEqual(now(), [5, 50, 5, 5, 0]);
  assert.deepEqual(names(), ['CREATURES PASSED 50']);
  // the rank of all kinds is the rank of the weakest
  for (const id of LIVING) codex.counts[id] = RANKS[1];
  codex.counts.opi = RANKS[0] - 1;
  assert.equal(reached(codex, g('ranks')), 0);
  codex.counts.opi = RANKS[0];
  assert.equal(reached(codex, g('ranks')), 1);
  assert.ok(names().includes('RANK OF ALL CREATURES BRONZE'));
  codex.counts.opi = RANKS[3];
  assert.equal(reached(codex, g('ranks')), 2);
  assert.deepEqual(goalRows(codex, 1).find((r) => r.name.startsWith('RANK OF ALL CREATURES')), { wide: true, name: 'RANK OF ALL CREATURES  SILVER', lights: [true, true, false, false], own: false });
  // a new run begins where the codex stands: nothing is said again
  assert.deepEqual(note(codex, runNotes(), [], st), []);
});
