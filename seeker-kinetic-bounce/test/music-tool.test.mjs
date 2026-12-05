// What the workbench (tools/music.mjs) writes and plans, as far as Node can tell without a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { trimsFile, heardFile, samples, change, changeAt, journey, stagesOfRun } from '../tools/music.mjs';
import { TRACKS, compile, trackFor } from '../src/music/index.js';
import { XFADE } from '../src/music/conductor.js';
import { Conductor, PORTS, LAYERS } from '../src/music/conductor.js';
import { TRIMS } from '../src/music/trims.js';
import { HEARD } from '../src/music/heard.js';

const SR = 48000;
const near = (a, b) => Math.abs(a - b) < 1e-9;

test('src/music/trims.js and src/music/heard.js are exactly the files the workbench writes', () => {
  assert.equal(fs.readFileSync(new URL('../src/music/trims.js', import.meta.url), 'utf8'), trimsFile(TRIMS));
  assert.match(trimsFile({ A: [1, 0.5], 'B C': [2] }), /^  "A": \[1, 0\.5\],\n  "B C": \[2\],$/m);
  assert.equal(fs.readFileSync(new URL('../src/music/heard.js', import.meta.url), 'utf8'), heardFile(HEARD));
  assert.match(heardFile({ A: -8, 'B C': -9.5 }), /^  "A": -8,\n  "B C": -9\.5,$/m);
});

test('the sample of a colour: twice through, at its level, which lies on its faders', () => {
  for (const t of TRACKS) {
    const c = compile(t), [loop, more] = samples(t);
    assert.equal(more, undefined, 'one sample: the music does not change with the multiplier');
    assert.deepEqual([loop.kind, loop.piece, loop.level, loop.curves], ['loop', t.name, c.level, []]);
    assert.match(loop.file, /^\d\d-kinetic-[a-z]+\.wav$/);
    assert.deepEqual(loop.script, [{ at: 0, msg: { type: 'switch', to: 0 } }]);
    assert.ok(near(loop.seconds, (2 * c.sections.length * 8 * 240) / c.bpm + 2));
  }
});

test('the sample of a change: the catch closes the filter for a beat of the game, the change falls on a beat, the blend and eight bars follow', () => {
  const a = TRACKS[0], b = TRACKS[1], job = change(a, b), beat = (60 / compile(a).bpm) * SR;
  const [begin, ask] = job.script, [down, close, open, up] = job.curves;
  assert.deepEqual(job.decks, [a.number, b.number]);
  assert.deepEqual([begin.at, begin.msg, ask.msg, job.from], [0, { type: 'switch', to: 0 }, { type: 'switch', to: 1 }, 0]);
  // the catch lies in the ninth bar, off the beat; two thirds of a second later the game asks
  assert.ok(close.at * SR > 32 * beat && close.at * SR < 36 * beat);
  assert.ok(Math.abs((ask.at - close.at * SR) - (2 / 3) * SR) <= 1);
  assert.deepEqual([close.param, close.to, close.over, close.exp], ['tone', 400, 2 / 3, true]);
  // the music holds its breath in the catch: 70 %, then whole again
  assert.deepEqual([down.param, down.from, down.to, up.param, up.from, up.to], ['gain', 1, 0.7, 'gain', 0.7, 1]);
  const at = open.at * SR, beats = at / beat;
  assert.ok(Math.abs(beats - Math.round(beats)) < 1e-6, 'on a beat');
  assert.ok(at - ask.at >= 480 && at - ask.at < beat + 0.011 * SR + 1, `${at - ask.at} samples after the game asked`);
  assert.deepEqual([open.param, open.to], ['tone', SR / 2]);
  assert.ok(down.at < close.at && up.at > open.at, 'the level falls before the filter moves and rises after it is open');
  assert.ok(near(job.seconds, open.at + ((XFADE + 32) * 60) / compile(b).bpm + 2));
  assert.equal(job.file, '01-to-02.wav');
});

test('the changes of a run: where the stages of a run of the bot begin, from one colour to that of the next stage, each sample from eight seconds before', () => {
  const marks = stagesOfRun(1), jobs = journey(1);
  assert.equal(jobs.length, 4);
  assert.deepEqual(marks.map((m) => m.to), [2, 3, 4, 5]);
  jobs.forEach((job, k) => {
    const m = marks[k];
    assert.deepEqual(job.decks, [trackFor(m.to - 1), trackFor(m.to)]);
    assert.equal(job.script[1].at, Math.round(m.stage * SR));
    assert.ok(Math.abs(job.curves[1].at - m.caught) < 1 / SR, 'the filter closes where the string caught the seeker');
    assert.ok(m.stage - m.caught > 0.6 && m.stage - m.caught < 0.7, 'a beat of the game before the stage');
    assert.ok(near(job.from, m.stage - 8));
  });
  assert.deepEqual(jobs.map((j) => j.file), ['run-1-deep-to-tundra.wav', 'run-2-tundra-to-ice.wav', 'run-3-ice-to-surface.wav', 'run-4-surface-to-deep.wav']);
});

test('the workbench expects a change on the beat the conductor takes, also when the game asks just before a beat', () => {
  const a = compile(TRACKS[0]), b = compile(TRACKS[1]), beat = (60 / a.bpm) * SR;
  // where the conductor begins the second piece when the change is asked for at `ask`
  const taken = (ask) => {
    const posts = [], c = new Conductor(SR, (m) => posts.push(m));
    c.handle({ type: 'load', deck: 0, track: a }); c.handle({ type: 'load', deck: 1, track: b });
    c.handle({ type: 'script', items: [{ at: 0, msg: { type: 'switch', to: 0 } }, { at: ask, msg: { type: 'switch', to: 1 } }] });
    const outputs = Array.from({ length: 2 * PORTS }, (_, k) => (k % PORTS === LAYERS ? [new Float32Array(128)] : [new Float32Array(128), new Float32Array(128)]));
    for (let done = 0; done < ask + 2.2 * beat; done += 128) c.render(outputs, 128);
    return posts.find((p) => p.type === 'switched' && p.deck === 1).frame;
  };
  const beats = new Set();
  for (let before = 380; before <= 720; before += 20) {       // around the 482 samples the drums need, and the block of 128 before them
    const ask = Math.round(2 * beat) - before, at = changeAt(ask, a.bpm);
    assert.ok(Math.abs(taken(ask) - at) <= 1, `asked ${before} samples before a beat: the conductor changes at ${taken(ask)}, the workbench expects ${Math.round(at)}`);
    beats.add(Math.round(at / beat));
  }
  assert.deepEqual([...beats].sort(), [2, 3], 'early enough: that beat; too late for the drums: the one after');
  assert.ok(Math.abs(changeAt(Math.round(0.3 * beat), a.bpm) - beat) < 1e-6);
});
