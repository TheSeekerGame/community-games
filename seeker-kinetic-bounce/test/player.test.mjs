// The player (src/music/player.js) on a context made of fakes, with the real worklet entry and
// the real conductor behind it (tools/fake-audio.mjs): what it wires, how it dresses a deck, and
// what it tells the game of the music.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeContext } from '../tools/fake-audio.mjs';
import { createMusic, DELAY } from '../src/music/player.js';
import { XFADE } from '../src/music/conductor.js';
import { TRACKS, compile } from '../src/music/index.js';
import { effectDefaults } from '../vendor/seeker-audio/js/instruments.js';
import { ECHO_TIMES } from '../vendor/seeker-audio/js/tuning.js';

const deep = compile(TRACKS[0]), tundra = compile(TRACKS[1]);
// a piece with two of SEEKER's effects that run in the worklet: no piece of the game has one yet
const pumped = structuredClone(deep);
pumped.name = 'PUMPED';
pumped.layers[1].fx = [{ type: 'pump', on: true, params: effectDefaults('pump') }];
pumped.layers[2].fx = [{ type: 'squash', on: true, params: effectDefaults('squash') }, ...pumped.layers[2].fx];
// and one with an effect made of Web Audio nodes
const driven = structuredClone(deep);
driven.name = 'DRIVEN';
driven.layers[2].fx = [{ type: 'drive', on: true, params: { ...effectDefaults('drive'), tone: 0.25, mix: 0.5, amount: 0.5 } }];

async function running(time = 0.35) {
  const ctx = fakeContext({ time });
  await ctx.resume();
  return { ctx, music: await createMusic(ctx) };
}
// the nodes a signal passes from an output of the conductor's node up to the sum
function path(ctx, output) {
  const seen = [], walk = (n) => { for (const c of n.out) { if (c.dest.isParam || seen.includes(c.dest)) continue; seen.push(c.dest); if (c.dest.kind !== 'compressor') walk(c.dest); } };
  for (const c of ctx.music.out) if (c.output === output && !c.dest.isParam) { seen.push(c.dest); walk(c.dest); }
  return seen;
}
// the fader of a layer of a deck: the gain right before its panner
const fader = (ctx, deck, k) => path(ctx, deck * 9 + k).find((n) => n.kind === 'gain' && n.out.some((c) => c.dest.kind === 'panner'));
const panner = (ctx, deck, k) => path(ctx, deck * 9 + k).find((n) => n.kind === 'panner');
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a}, expected ${b}`);

test('the wiring: every layer of every deck has an output of its own, each sidechain feeds the ducks of its deck, and all ends in the master', async () => {
  const { ctx, music } = await running();
  assert.equal(ctx.music.options.numberOfOutputs, 18);
  assert.deepEqual(ctx.music.options.outputChannelCount, [2, 2, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 2, 2, 1]);
  for (const deck of [0, 1]) {
    for (let k = 0; k < 8; k++) {
      assert.equal(ctx.music.out.filter((c) => c.output === deck * 9 + k).length, 1, `deck ${deck}, layer ${k}`);
      assert.ok(path(ctx, deck * 9 + k).some((n) => n.kind === 'compressor'), `deck ${deck}, layer ${k} reaches the sum`);
    }
    const side = ctx.music.out.filter((c) => c.output === deck * 9 + 8).map((c) => c.dest);
    assert.equal(side.length, 8);
    const ducks = side.map((g) => g.out[0].dest);
    assert.ok(ducks.every((p) => p.isParam && p.name === 'gain') && new Set(ducks).size === 8, 'eight ducks');
    for (let k = 0; k < 8; k++) assert.ok(path(ctx, deck * 9 + k).includes(ducks[k].owner), `the duck of deck ${deck}, layer ${k} lies in its own path`);
  }
  assert.equal(music.output.kind, 'worklet:skb-master');
  const glue = ctx.nodes.find((n) => n.kind === 'compressor');
  assert.equal(glue.out[0].dest, music.output);
  assert.deepEqual([glue.threshold.value, glue.knee.value, glue.ratio.value, glue.attack.value, glue.release.value], [-16, 12, 2.2, 0.02, 0.25], 'the values of the studio');
  assert.ok(!('loudness' in (music.output.options.processorOptions || {})), 'a master without a leveler: every colour has its own fixed level');
  const rooms = ctx.nodes.filter((n) => n.kind === 'convolver');
  assert.equal(rooms.length, 4, 'a room for each deck, each of SEEKER\'s with two convolvers');
  assert.equal(rooms.filter((n) => n.buffer).length, 0, 'no room is built before its deck is dressed');
});

// the room of each deck: the convolver of its space that has a response
const roomOf = (ctx, deck) => path(ctx, deck * 9 + 6).find((n) => n.kind === 'convolver' && n.buffer);

test('every deck has its room, the room of the colour it wears; a room that is right already is not built again', async () => {
  const { ctx, music } = await running(0);
  music.play(deep);
  ctx.run(0.3);
  music.prepare(tundra);
  ctx.run(0.3);
  const a = roomOf(ctx, 0), b = roomOf(ctx, 1);
  assert.ok(a && b && a !== b, 'each deck its own room');
  assert.deepEqual([deep.room.size, tundra.room.size], [0.72, 0.6]);
  assert.ok(a.buffer.length > b.buffer.length, 'the larger room of KINETIC DEEP rings longer than that of KINETIC TUNDRA');
  // a deck's layers and its echo ring in its own room only
  assert.ok(!path(ctx, 9 + 6).includes(a) && !path(ctx, 6).includes(b), 'no deck rings in the room of the other');
  // KINETIC DEEP again in deck 0 after a change and back: its room is the same, not built anew
  const before = a.buffer;
  music.play(tundra); ctx.run(3.5);
  music.play(deep); ctx.run(3.5);
  assert.equal(music.piece(), 'KINETIC DEEP');
  assert.equal(roomOf(ctx, 0).buffer, before, 'the same response');
  // another colour into that deck: its own room, the widest of the four
  const ice = compile(TRACKS[2]);
  music.play(tundra); ctx.run(3.5);
  music.play(ice); ctx.run(3.5);
  assert.equal(music.piece(), 'KINETIC ICE');
  assert.ok(roomOf(ctx, 0).buffer !== before && roomOf(ctx, 0).buffer.length > before.length, 'KINETIC ICE rings longer than KINETIC DEEP');
});

test('a deck is dressed at once, also on a context that already runs: nothing glides in', async () => {
  const { ctx, music } = await running(0.35);
  ctx.calls.length = 0;
  music.play(driven);
  ctx.run(0);                                              // the messages travel, no time passes
  assert.deepEqual(ctx.music.sent.map((m) => m.type), ['play', 'ready'], 'the mixer answered the conductor');
  assert.deepEqual(ctx.calls.filter((c) => c.how !== 'set'), [], 'no value is on its way: every one is set');
  deep.layers.forEach((l, k) => {
    near(fader(ctx, 0, k).gain.value, l.volume * l.volume * 1.2 * l.trim * 10 ** (deep.level / 20), `fader of layer ${k}: its level, its trim and the level of the colour`);
    near(panner(ctx, 0, k).pan.value, l.pan, `pan of layer ${k}`);
    const sends = panner(ctx, 0, k).out.map((c) => c.dest).filter((n) => n.kind === 'gain' && n.out[0].dest.kind !== 'compressor').map((n) => n.gain.value).sort();
    assert.deepEqual(sends.map((v) => Math.round(v * 1e9)), [l.space * l.space, l.echo * l.echo * 0.9].sort().map((v) => Math.round(v * 1e9)), `sends of layer ${k}`);
    const side = ctx.music.out.filter((c) => c.output === 8)[k].dest;
    near(side.gain.value, -l.sidechain, `sidechain of layer ${k}`);
  });
  for (let k = 0; k < 8; k++) assert.equal(fader(ctx, 1, k).gain.value, 0, 'the other deck is not dressed');
  // the echo of the deck: its time follows the tempo of the piece
  const delays = ctx.nodes.filter((n) => n.kind === 'delay' && n.out.some((c) => c.dest.kind === 'merger'));
  assert.equal(delays.length, 4);
  for (const d of delays.slice(0, 2)) near(d.delayTime.value, (ECHO_TIMES[deep.echo.time].beats * 60) / deep.bpm, 'echo time of deck 0');
  // an insert effect has its settings, not those the nodes are born with
  const shaper = path(ctx, 2).find((n) => n.kind === 'shaper');
  assert.ok(shaper && shaper.curve, 'the drive of the lead lies in its path with its curve');
  const tone = shaper.out[0].dest.out[0].dest;            // shaper, then a high-pass, then the tone
  near(tone.frequency.value, 1800 * 2 ** (0.25 * 3.2), 'the tone of the drive');
  assert.equal(path(ctx, 1).some((n) => n.kind === 'shaper'), false, 'and in no other path');
  // and the piece begins with the very next block
  ctx.run(0.01);
  assert.ok(ctx.peak(0, 0.35, 0.37) > 0.001, 'it sounds within the first hundredth of a second');
});

test('the piece that plays, its clock, and a change: the game is told', async () => {
  const { ctx, music } = await running(0);
  const told = [];
  music.onchange = (name) => told.push([name, music.clock() && music.clock().beat, music.clock() && music.clock().bpm, music.clock() && music.clock().time]);
  assert.equal(music.piece(), null);
  assert.equal(music.clock(), null);
  music.play(deep);
  ctx.run(1);
  assert.equal(music.piece(), 'KINETIC DEEP');
  assert.deepEqual(told, [['KINETIC DEEP', 0, 90, DELAY]], 'told once, with the clock at beat 0 of the piece: it began at time 0');
  const c = music.clock(), began = c.time - (c.beat * 60) / c.bpm;
  near(began, DELAY, 'the clock: beat 0 was heard when the piece began, later by the look-ahead of the master');
  assert.ok(c.beat > 1.4 && c.beat < 1.6, `after a second at 90 BPM: beat ${c.beat}`);
  music.play(tundra);
  ctx.run(1);
  assert.equal(music.piece(), 'KINETIC TUNDRA');
  // the new colour goes on with the song: the game is told on which beat of it the change fell
  assert.deepEqual(told[1].slice(0, 3), ['KINETIC TUNDRA', 2, 90]);
  const changed = told[1][3] - DELAY, beats = (changed * 90) / 60;
  assert.ok(Math.abs(beats - 2) < 1e-4, `the change fell on beat ${beats} of the song`);
  const d = music.clock();
  near(d.time - (d.beat * 60) / d.bpm, DELAY, 'the clock of the song runs on through the change: its beat 0 is still the first sample');
  ctx.run(2.5);
  assert.ok(ctx.peak(0, changed + 0.5, changed + 1.5) > 0.001, 'in the blend the old colour still sounds');
  assert.ok(ctx.peak(0, changed + (XFADE * 60) / 90 + 0.05, 4.5) === 0 && ctx.peak(1, changed, 4.5) > 0.001, 'after the blend one deck is left');
  assert.equal(music.mult, undefined, 'the music does not change with the multiplier');
  music.stop();
  ctx.run(0.5);
  assert.deepEqual(told.slice(2), [[null, null, null, null]]);
  assert.equal(music.clock(), null);
  assert.equal(ctx.peak(0, 4.7, 5) + ctx.peak(1, 4.7, 5), 0, 'both decks are at rest');
  assert.deepEqual(ctx.music.sent.map((m) => m.type), ['play', 'ready', 'play', 'ready', 'stop']);
});

test('prepare dresses the free deck ahead of time; nothing is heard of it until play', async () => {
  const { ctx, music } = await running(0);
  music.play(deep);
  ctx.run(0.3);
  music.prepare(tundra);
  ctx.run(0.3);
  assert.ok(fader(ctx, 1, 0).gain.value > 0, 'the other deck wears the piece');
  assert.equal(music.piece(), 'KINETIC DEEP');
  assert.equal(ctx.peak(1, 0, 0.6), 0);
  assert.deepEqual(ctx.music.sent.map((m) => m.type), ['play', 'ready', 'prepare', 'ready']);
  assert.equal(ctx.music.sent[3].deck, 1);
});

test('an effect that runs in the worklet is ended when its deck is dressed anew', async () => {
  const { ctx, music } = await running(0);
  const fx = () => ctx.nodes.filter((n) => n.kind === 'worklet:skb-fx');
  music.play(deep);
  ctx.run(0.6);
  assert.equal(fx().length, 0, 'KINETIC DEEP has none');
  // each change waits for the blend before it (four beats at 90 BPM, 2.7 s)
  for (let i = 0; i < 3; i++) {
    music.play(pumped); ctx.run(3.5);
    assert.equal(music.piece(), 'PUMPED');
    music.play(deep); ctx.run(3.5);
    assert.equal(music.piece(), 'KINETIC DEEP');
  }
  music.play(pumped); ctx.run(3.5);
  const all = fx(), inPath = new Set([...path(ctx, 1), ...path(ctx, 2), ...path(ctx, 9 + 1), ...path(ctx, 9 + 2)]);
  const wired = all.filter((n) => inPath.has(n)), loose = all.filter((n) => !inPath.has(n));
  assert.equal(all.length, 8, 'two effects for each of four times the piece was put into a deck');
  assert.deepEqual(wired.map((n) => n.options.processorOptions.type).sort(), ['pump', 'squash'], 'the effects of the piece that plays lie in its path');
  assert.equal(loose.length, 6);
  for (const n of loose) {
    assert.deepEqual(n.sent, [{ type: 'end' }], `${n.label} was told to end`);
    assert.equal(n.ended, true, `${n.label}: its process() gave false, the browser may drop it`);
    assert.equal(n.out.length, 0);
  }
  for (const n of wired) assert.ok(n.sent.length === 0 && !n.ended, `${n.label} runs on`);
  // effects of Web Audio nodes: the oscillators of those that were cut loose are stopped
  const osc = ctx.log.osc.filter((o) => o.started && !o.stopped);
  assert.equal(osc.length, 2, 'only the wobble of the two echoes still runs');
});

test('a render that is written in advance: pieces and script are in place before the first sample, the decks are dressed, no report of the position', async () => {
  const ctx = fakeContext();
  const script = [{ at: 0, msg: { type: 'switch', to: 0 } }];
  const music = await createMusic(ctx, { offline: true, decks: [deep, tundra], script });
  const o = ctx.music.options.processorOptions;
  assert.equal(o.offline, true);
  assert.deepEqual(o.messages.map((m) => [m.type, m.deck ?? -1]), [['load', 0], ['load', 1], ['script', -1]]);
  assert.ok(fader(ctx, 0, 0).gain.value > 0 && fader(ctx, 1, 0).gain.value > 0);
  near(fader(ctx, 1, 2).gain.value, tundra.layers[2].volume ** 2 * 1.2 * tundra.layers[2].trim * 10 ** (tundra.level / 20), 'deck 1 wears the second piece');
  await ctx.resume();
  ctx.run(0.5);
  assert.ok(ctx.peak(0, 0, 0.5) > 0.001, 'the script began the piece');
  assert.equal(music.clock(), null, 'the worklet reports no position');
  assert.deepEqual(ctx.music.sent, []);
});

test('without a worklet there is no music: createMusic fails, and whoever asked can go on without it', async () => {
  await assert.rejects(createMusic(fakeContext({ worklet: 'broken' })), /did not load/);
  await assert.rejects(createMusic(fakeContext({ worklet: 'none' })));
});
