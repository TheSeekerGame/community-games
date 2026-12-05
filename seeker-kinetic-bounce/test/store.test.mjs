import test from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../src/store.js';
import { KEY, defaults, load, save, record, recordDaily, recordSprint } from '../src/store.js';
import { emptyCodex } from '../src/codex.js';

// A stand-in for localStorage.
function memory(initial) {
  const map = new Map(initial ? [[KEY, initial]] : []);
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => { map.set(k, v); }, map };
}
const locked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };

test('the key carries the full name and a version', () => {
  assert.equal(KEY, 'seeker-kinetic-bounce:v3');
  assert.equal(store.OLD_KEY, undefined, 'no older entry is read any more');
});

test('nothing comes over from the entries of earlier versions: not the best values, not the codex, not the settings', () => {
  const old = JSON.stringify({
    best: { score: 52000, height: 900, stage: 4, medal: 'gold' }, settings: { music: false, sound: false, shake: false, softFlash: true, hints: false },
    codex: { runs: 9, seen: ['bat'] }, daily: { day: '2026-11-21', score: 5, height: 1, stage: 1 }, intro: true,
  });
  for (const key of ['seeker-kinetic-bounce:v1', 'seeker-kinetic-bounce:v2']) {
    const asked = [], s = { getItem: (k) => { asked.push(k); return k === key ? old : null; }, setItem() {} };
    assert.deepEqual(load(s), defaults(), key);
    assert.deepEqual(asked, [KEY], 'only the entry of this version is read');
  }
  assert.deepEqual([defaults().settings.music, defaults().settings.sound], [4, 4], 'music and sound are at full level until the player turns them down');
});

test('empty, missing or locked storage gives the defaults', () => {
  assert.deepEqual(load(memory()), defaults());
  assert.deepEqual(load(null), defaults());
  assert.deepEqual(load(locked), defaults());
  assert.deepEqual(defaults().settings, { music: 4, sound: 4, shake: true, softFlash: false, hints: true, post: true });
});

test('unreadable content gives the defaults', () => {
  for (const junk of ['', 'not json', '42', 'null', '[]', '{"best":"x","settings":7}']) assert.deepEqual(load(memory(junk)), defaults(), junk);
});

test('what is saved comes back; wrong fields fall back one by one', () => {
  const s = memory(), data = defaults();
  data.best = { score: 23456, height: 310, stage: 2, medal: 'bronze' };
  data.settings.music = 2;
  assert.equal(save(s, data), true);
  assert.deepEqual(load(s), data);
  const mixed = load(memory('{"best":{"score":-5,"height":"high","stage":3,"medal":"platinum"},"settings":{"shake":false,"sound":"loud"},"extra":1}'));
  assert.deepEqual(mixed.best, { score: 0, height: 0, stage: 3, medal: '' });
  const easier = load(memory('{"best":{"score":45000,"height":700,"stage":4,"medal":"gold"}}'));
  assert.deepEqual(easier.best, { score: 45000, height: 700, stage: 4, medal: 'silver' }, 'a medal from easier marks does not outlive them');
  assert.deepEqual(mixed.settings, { music: 4, sound: 4, shake: false, softFlash: false, hints: true, post: true });
  const steps = (music, sound) => load(memory(JSON.stringify({ settings: { music, sound } }))).settings;
  assert.deepEqual(steps(true, false), { music: 4, sound: 0, shake: true, softFlash: false, hints: true, post: true }, 'on and off from before the levels: full and off');
  for (const n of [0, 1, 2, 3, 4]) assert.deepEqual([steps(n, n).music, steps(n, n).sound], [n, n], `step ${n} stays`);
  for (const junk of [5, -1, 2.5, '3', null]) assert.equal(steps(junk, junk).music, 4, `${JSON.stringify(junk)}: the default`);
});

test('saving into locked storage reports failure and does not throw', () => {
  assert.equal(save(locked, defaults()), false);
  assert.equal(save(null, defaults()), false);
});

test('record keeps the best of each value and tells a new best score', () => {
  const data = defaults();
  assert.equal(record(data, { score: 26000, height: 200, stage: 1, medal: 'bronze' }), true);
  assert.equal(record(data, { score: 25000, height: 260, stage: 2, medal: 'bronze' }), false);
  assert.deepEqual(data.best, { score: 26000, height: 260, stage: 2, medal: 'bronze' });
  assert.equal(record(data, { score: 66000, height: 100, stage: 1, medal: 'silver' }), true);
  assert.equal(data.best.medal, 'silver');
  record(data, { score: 100, height: 1, stage: 1, medal: '' });
  assert.equal(data.best.medal, 'silver');
});

test('the codex and the shaft of the day are kept; wrong content falls back piece by piece', () => {
  assert.deepEqual(defaults().codex, emptyCodex());
  assert.deepEqual(defaults().daily, { day: '', score: 0, height: 0, stage: 0 });
  const s = memory(), data = defaults();
  data.codex = { runs: 3, climbed: 410, chain: 17, seen: ['gift', 'growth0'], found: ['shell', 'growth0'], counts: { shell: 4, growth0: 31 }, tally: { stage: 3, chain: 17, days: 2 }, lastDay: '2026-11-21' };
  data.daily = { day: '2026-11-21', score: 31000, height: 402, stage: 3 };
  data.settings.hints = false;
  save(s, data);
  assert.deepEqual(load(s), data);
  const mixed = load(memory('{"codex":{"runs":2,"seen":["bat","nothing"],"found":["cap","gift"],"marks":7},"daily":{"day":"yesterday","score":5}}'));
  assert.deepEqual(mixed.codex, { ...emptyCodex(), runs: 2, seen: ['bat'], found: ['cap'] });
  assert.deepEqual(mixed.daily, defaults().daily, 'a day that is no date is no day');
  const part = load(memory('{"daily":{"day":"2026-11-21","score":"many","height":12}}'));
  assert.deepEqual(part.daily, { day: '2026-11-21', score: 0, height: 12, stage: 0 });
});

test('the best of a day: a better score takes its place, a new day begins anew', () => {
  const data = defaults();
  assert.equal(recordDaily(data, '2026-11-21', { score: 900, height: 40, stage: 1 }), true);
  assert.equal(recordDaily(data, '2026-11-21', { score: 900, height: 60, stage: 2 }), false, 'the same score is no better one');
  assert.equal(recordDaily(data, '2026-11-21', { score: 500, height: 80, stage: 2 }), false);
  assert.deepEqual(data.daily, { day: '2026-11-21', score: 900, height: 40, stage: 1 });
  assert.equal(recordDaily(data, '2026-11-21', { score: 1200, height: 35, stage: 1 }), true);
  assert.deepEqual(data.daily, { day: '2026-11-21', score: 1200, height: 35, stage: 1 }, 'the values of the best run, not the best of each');
  assert.equal(recordDaily(data, '2026-11-22', { score: 10, height: 2, stage: 1 }), true);
  assert.deepEqual(data.daily, { day: '2026-11-22', score: 10, height: 2, stage: 1 });
  assert.equal(recordDaily(data, '2026-11-23', { score: 0, height: 0, stage: 1 }), false);
  assert.deepEqual(data.daily, { day: '2026-11-23', score: 0, height: 0, stage: 0 }, 'a day with nothing scored yet');
});

test('the practice shaft is offered until it was climbed or skipped: that is kept', () => {
  assert.equal(defaults().intro, false);
  const s = memory(), data = defaults();
  data.intro = true;
  save(s, data);
  assert.equal(load(s).intro, true);
  for (const junk of ['{"intro":"yes"}', '{"intro":1}', '{}']) assert.equal(load(memory(junk)).intro, false, junk);
});

test('the best sprint of a day: a faster time takes its place, a new day begins anew; it is kept, wrong content falls back', () => {
  const data = defaults();
  assert.deepEqual(data.sprint, { day: '', time: 0, hits: 0 });
  assert.equal(recordSprint(data, '2026-11-29', { time: 9000, hits: 2 }), true);
  assert.equal(recordSprint(data, '2026-11-29', { time: 9000, hits: 0 }), false, 'the same time is no better one');
  assert.equal(recordSprint(data, '2026-11-29', { time: 9500, hits: 0 }), false);
  assert.equal(recordSprint(data, '2026-11-29', { time: 8000, hits: 1 }), true);
  assert.deepEqual(data.sprint, { day: '2026-11-29', time: 8000, hits: 1 });
  assert.equal(recordSprint(data, '2026-11-30', { time: 12000, hits: 4 }), true, 'a new day');
  assert.deepEqual(data.sprint, { day: '2026-11-30', time: 12000, hits: 4 });
  const kept = load(memory(JSON.stringify(data)));
  assert.deepEqual(kept.sprint, { day: '2026-11-30', time: 12000, hits: 4 });
  for (const wrong of [{ day: 'today', time: 5, hits: 0 }, { day: '2026-11-30', time: -5, hits: 0 }, { day: '2026-11-30', time: 'fast', hits: 0 }, null]) {
    assert.deepEqual(load(memory(JSON.stringify({ ...data, sprint: wrong }))).sprint, { day: '', time: 0, hits: 0 }, JSON.stringify(wrong));
  }
});
