import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { makeTape, record, pack, unpack, replay, player, codeOf, MAX_TICKS, MAX_TEXT } from '../src/replay.js';
import { recordRun } from '../tools/bot.mjs';

// The bot plays, its inputs go on a tape (tools/bot.mjs). With print, a fingerprint of every tick.
function botRun(seed, { print = false, ...opts } = {}) {
  let h = 2166136261;
  const each = print ? (st) => {
    const text = JSON.stringify([st.seeker, st.flood, st.score, st.clock, st.mode, st.hearts]);
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  } : null;
  return { ...recordRun(seed, { ...opts, each }), print: h >>> 0 };
}

test('an input is three bits, and a tape counts its ticks in spans', () => {
  assert.equal(codeOf(null), 0);
  assert.equal(codeOf({ press: true }), 1);
  assert.equal(codeOf({ press: false, hold: true }), 2);
  assert.equal(codeOf({ press: true, hold: true, drop: true }), 7);
  const tape = makeTape();
  for (const input of [null, null, { press: true }, { hold: true }, { hold: true }, { hold: true }, { drop: true }, null]) record(tape, input);
  assert.deepEqual(tape.spans, [[0, 2], [1, 1], [2, 3], [4, 1], [0, 1]]);
  assert.equal(tape.ticks, 8);
});

test('a tape comes back from its text as it was, short spans and long ones', () => {
  for (const spans of [[[0, 1]], [[1, 1], [0, 15]], [[0, 16], [3, 1], [2, 40], [0, 2047], [4, 1], [0, 2048], [1, 1], [0, 300000]]]) {
    const tape = { spans, ticks: spans.reduce((n, s) => n + s[1], 0) };
    const text = pack(tape);
    assert.match(text, /^[A-Za-z0-9_-]+$/);
    assert.deepEqual(unpack(text), tape);
  }
});

test('what is no tape is refused: foreign letters, nothing, a span of no ticks, too long a run, too long a text', () => {
  assert.equal(unpack(''), null);
  assert.equal(unpack(42), null);
  assert.equal(unpack('AB=C'), null);
  const good = pack({ spans: [[0, 16], [3, 1], [2, 40], [0, 2047]] });
  assert.ok(unpack(good));
  for (const odd of ['+', '/', '=', ' ', '.']) assert.equal(unpack(odd + good.slice(1)), null, `a tape with the letter "${odd}" in it`);
  assert.equal(unpack('A'), null);
  assert.equal(unpack(pack({ spans: [[3, 0]] })), null);                    // a span without a tick
  assert.equal(unpack('____'), null);                                       // a number that does not end
  assert.equal(unpack('_____________w'), null);                              // nor one that grows without bound
  assert.ok(unpack(pack({ spans: [[0, MAX_TICKS]] })));
  assert.equal(unpack(pack({ spans: [[0, MAX_TICKS], [1, 1]] })), null);
  assert.equal(unpack('A'.repeat(MAX_TEXT + 4)), null);
});

test('a climb played again from its tape comes to the same score, height and stage', () => {
  const run = botRun(5, { toStage: 2 });
  assert.ok(run.end && run.end.score > 0 && run.end.stage === 2, 'the bot reached stage 2 and the flood took the run');
  assert.deepEqual(replay(5, false, unpack(pack(run.tape))), run.end);
  assert.ok(pack(run.tape).length < 1500, `the tape of ${run.ticks} ticks is short: ${pack(run.tape).length} letters`);
});

test('a sprint played again from its tape comes to the same time and hits', () => {
  const run = botRun(8, { sprint: true });
  assert.ok(run.end && run.end.time > 0, 'the sprint was finished');
  assert.deepEqual(replay(8, true, unpack(pack(run.tape))), run.end);
});

test('a tape counts only as that of a whole run: it ends on the tick the run ends', () => {
  const run = botRun(5, { toStage: 2 }), spans = run.tape.spans.map((s) => [...s]);
  const short = spans.map((s) => [...s]); short[short.length - 1][1]--;
  assert.equal(replay(5, false, { spans: short.filter((s) => s[1] > 0) }), null, 'a tape that stops a tick early');
  const long = [...spans.map((s) => [...s]), [0, 1]];
  assert.equal(replay(5, false, { spans: long }), null, 'a tape that goes on after the end');
  assert.equal(replay(6, false, { spans }), null, 'the tape of another shaft');      // there the run does not end on that tick
  assert.equal(replay(5, true, { spans }), null, 'a climb is no sprint');
  const sprint = botRun(8, { sprint: true });
  assert.equal(replay(8, false, sprint.tape), null, 'a sprint is no climb');
});

test('a tape can be played a few ticks at a time: it says nothing before its end, and then what it says played in one go', () => {
  const run = botRun(5, { toStage: 2 }), tape = unpack(pack(run.tape));
  for (const n of [1000, 7]) {
    const play = player(5, false, tape);
    let goes = 0, out;
    while ((out = play(n)) === undefined) goes++;
    assert.deepEqual(out, run.end, `in goes of ${n} ticks it comes to the run's end`);
    assert.equal(goes, Math.floor((run.ticks - 1) / n), `and only the go that holds the last of its ${run.ticks} ticks says so`);
    assert.deepEqual(play(n), run.end, 'asked again it says the same');
  }
  const short = { spans: run.tape.spans.map((s) => [...s]) };
  short.spans[short.spans.length - 1][1]--;
  const cut = player(5, false, short);
  let out;
  while ((out = cut(100)) === undefined);
  assert.equal(out, null, 'a tape that stops a tick early is none, in goes as in one');
  const sprint = botRun(8, { sprint: true }), dash = player(8, true, sprint.tape);
  while ((out = dash(64)) === undefined);
  assert.deepEqual(out, sprint.end, 'a sprint in goes');
});

test('one input changed is another run', () => {
  const run = botRun(5, { toStage: 2 }), spans = run.tape.spans.map((s) => [...s]);
  const i = spans.findIndex((s) => s[0] === 1);                              // the first launch comes a tick later
  spans.splice(i, 1, [0, 1], [1, 1]);
  spans[i + 2][1]--;
  const other = replay(5, false, { spans: spans.filter((s) => s[1] > 0) });
  assert.notDeepEqual(other, run.end);
});

// The rules of the game as one number. A run entered in the lists counts only among runs of
// the same rules, so the number must rise whenever the shaft, the simulation or its numbers
// change. This run notices such a change: the bot climbs seed 3 into stage 6, past everything
// the first five stages hold. When this test fails and the change is meant: raise T.RULES by
// one and write the new values here. (A change that only moves the bot's choices shows too.)
test('the rules have not changed unnoticed: the fingerprint of a run belongs to T.RULES', () => {
  const run = botRun(3, { toStage: 6, print: true });
  assert.deepEqual({ rules: T.RULES, ticks: run.ticks, print: run.print, ...run.end }, RUN);
});

const RUN = { rules: 7, ticks: 20248, print: 3423447632, score: 82375, height: 915, stage: 6 };
