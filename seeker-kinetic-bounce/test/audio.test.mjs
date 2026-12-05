// The sound of the game on a context made of fakes (tools/fake-audio.mjs): the effects, and
// what the game makes the music do. Behind the fakes run the real player, the real entry of
// the worklet and the real conductor with SEEKER's sequencer; only the loudspeaker is missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { RATIOS, CHORDS, MUSIC_LEVEL, GRID_STEPS, pitch, quantize, createAudio, volume, louder } from '../src/audio.js';
import { TRACKS, trackFor } from '../src/music/index.js';
import { DELAY, createMusic } from '../src/music/player.js';
import { XFADE } from '../src/music/conductor.js';
import { fakeContext } from '../tools/fake-audio.mjs';

// The Seeker tuning: a frequency is 48 Hz × X / 2^N for whole numbers X and N.
function inTuning(f) {
  for (let n = 0; n <= 12; n++) { const x = f / 48 * 2 ** n; if (Math.abs(x - Math.round(x)) < 1e-9) return true; }
  return false;
}

const EVENTS = [
  { type: 'launch' }, { type: 'land', chain: 4, fresh: true }, { type: 'land', chain: 4, fresh: false }, { type: 'mote' }, { type: 'bounce' },
  { type: 'kick' }, { type: 'crack' }, { type: 'shatter', kind: 'rock' }, { type: 'hurt' }, { type: 'geyser' }, { type: 'shell' },
  { type: 'powerup', kind: 'visor' }, { type: 'catch' }, { type: 'stage', stage: 2 }, { type: 'gameover' },
  { type: 'mult', mult: 2 }, { type: 'mult', mult: 5 }, { type: 'flood', gap: 80 }, { type: 'flood', gap: 30 },
  { type: 'swell' }, { type: 'wind', n: 3 }, { type: 'fuse' }, { type: 'blast', hit: true },
];
const ALL = { music: 4, sound: 4 };
const SCENE = { stage: 1, mult: 1, still: false, duck: false, caught: false };
const LEVEL = TRACKS.map(() => MUSIC_LEVEL);      // the level of the music while each colour plays: its own level lies on the faders of its deck
const NAMES = TRACKS.map((t) => t.name);
const BEAT = T.BEAT / T.TPS;                                // a beat of the game: 2/3 s
const tick = () => new Promise((done) => setTimeout(done, 1));

// A game's sound after the first input, with the music loaded. options: those of fakeContext,
// and `settings`. Returns { ctx, audio, frames(seconds, scene), level, tone, sent() }.
async function begun({ settings = ALL, ...options } = {}) {
  const ctx = fakeContext(options), audio = createAudio(() => ctx);
  audio.set(settings);
  audio.resume();
  for (let i = 0; i < 200 && !ctx.music && settings.music && options.worklet === undefined; i++) await tick();
  await tick();
  const tone = ctx.nodes.find((n) => n.kind === 'biquad'), level = ctx.nodes.find((n) => n.kind === 'gain' && n.out.some((c) => c.dest === tone));
  let scene = SCENE;
  return {
    ctx, audio, level, tone,
    // lets time pass as the game does: sixty times a second it says what it shows (without a
    // scene: the one before)
    frames(seconds, next = scene) { scene = next; for (let f = Math.round(seconds * 60); f > 0; f--) { audio.scene(scene); ctx.run(1 / 60); } },
    sent: () => (ctx.music ? ctx.music.sent.filter((m) => m.type !== 'ready').map((m) => (m.track ? `${m.type} ${m.track.name}` : m.type)) : []),
    // what was last asked of a parameter
    last: (node, param) => ctx.calls.filter((c) => c.node === node.label && c.param === param).at(-1),
  };
}
// the notes of the effects: every oscillator but the slow ones inside the music's echoes
const notes = (ctx) => ctx.log.osc.filter((o) => o.frequency.value >= 20);
// the bells among them: oscillators whose frequency another one moves (FM); `ratio` that of their modulator
const bells = (ctx) => notes(ctx).filter((o) => o.frequency.inputs.length > 0).map((o) => {
  const mod = ctx.log.osc.find((m) => m.out.some((c) => c.dest === o.frequency.inputs[0]));
  return { at: o.at, f: o.frequency.value, ratio: mod ? mod.frequency.value / o.frequency.value : 0 };
});
// the music's own path behind its level: the low-pass, then the gain that ducks it under big effects
const duckOf = (tone) => tone.out[0].dest;
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a}, expected ${b}`);

// ---- the effects ----

test('the palette: 48, 54, 57, 63, 72, 84 Hz, repeating at every octave', () => {
  assert.deepEqual(RATIOS, [1, 9 / 8, 19 / 16, 21 / 16, 3 / 2, 7 / 4]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((s) => pitch(s)), [48, 54, 57, 63, 72, 84]);
  assert.equal(pitch(6), 96);
  assert.equal(pitch(-1), 42);
  assert.equal(pitch(4, 3), 576);
  for (let s = -12; s <= 24; s++) for (let o = 0; o <= 5; o++) assert.ok(inTuning(pitch(s, o)), `step ${s} octave ${o}`);
});

test('every biome is greeted by a chord of its own out of the palette', () => {
  assert.equal(CHORDS.length, 4);
  assert.equal(new Set(CHORDS.map((c) => c.join())).size, 4);
  for (const c of CHORDS) { assert.equal(c.length, 3); for (const s of c) assert.ok(s >= 0 && s < RATIOS.length); }
});

test('quantize moves a time onto the next grid point', () => {
  assert.equal(quantize(1.0, 1.0, 0.25), 1.0);
  assert.equal(quantize(1.01, 1.0, 0.25), 1.25);
  assert.equal(quantize(1.49, 1.0, 0.25), 1.5);
});

test('no sound before the first input: neither the context nor the music is made', async () => {
  let made = 0, music = 0;
  const audio = createAudio(() => { made++; return fakeContext(); }, async () => { music++; throw new Error('not in this test'); });
  audio.set(ALL);
  audio.scene({ ...SCENE, stage: 2, mult: 3, caught: true });
  audio.events(EVENTS);
  audio.sleep(); audio.wake();
  await tick();
  assert.deepEqual([made, music], [0, 0]);
  audio.resume();
  audio.resume();
  await tick();
  assert.deepEqual([made, music], [1, 1], 'one context, and the music is asked for once');
});

test('every effect: all pitches in the tuning; without music all starts on the grid of the game', async () => {
  const { ctx, audio, frames } = await begun({ worklet: 'none' });
  for (let i = 0; i < 20; i++) { frames(0.21); audio.events(EVENTS); }
  const osc = ctx.log.osc;
  assert.ok(osc.length >= 20 * 20, `${osc.length} notes`);
  assert.ok(ctx.log.noise >= 20 * 4, 'noise for launches, cracks, shards and geysers');
  for (const o of osc) assert.ok(inTuning(o.frequency.value), `${o.frequency.value} Hz is outside the tuning`);
  const grid = T.SFX_GRID / T.TPS, t0 = osc[0].at;
  for (const o of osc) { const n = (o.at - t0) / grid; assert.ok(Math.abs(n - Math.round(n)) < 1e-6, `start at ${o.at} is off the grid`); }
  assert.ok(new Set(osc.map((o) => o.at)).size > 40, 'they begin at many different times');
});

test('with music the effects begin on a twelfth of a beat of the piece that plays, and the parts of an effect lie whole steps apart', async () => {
  const { ctx, audio, frames } = await begun();
  frames(1.3);
  const step = 60 / 90 / GRID_STEPS, origin = ctx.heard.find((h) => h.peak[0] > 0).time + DELAY;      // when beat 0 of the piece is heard
  assert.equal(GRID_STEPS, 12);
  for (let i = 0; i < 12; i++) { frames(0.13); audio.events([{ type: 'land', chain: i, fresh: true }, { type: 'shell' }, { type: 'gameover' }]); }
  const all = notes(ctx), starts = all.map((o) => o.at), each = all.length / 12;
  assert.ok(Number.isInteger(each) && each >= 12, `${all.length} notes in twelve rounds`);
  for (const at of starts) { const n = (at - origin) / step; assert.ok(Math.abs(n - Math.round(n)) < 1e-4, `a start at ${at} is ${n} steps after beat 0 of the piece`); }
  // in every round: the landing, the shell (a bell two steps after its first two) and the end of
  // a run (horns eight steps apart, then a chord of voices) begin together and lie whole steps apart
  for (let i = 0; i < 12; i++) {
    const round = starts.slice(i * each, (i + 1) * each), offsets = [...new Set(round.map((at) => Math.round((at - round[0]) / step)))].sort((x, y) => x - y);
    assert.deepEqual(offsets, [0, 2, 8, 16], `round ${i}`);
  }
  // another piece, another grid
  frames(1.5, { ...SCENE, stage: 2 });
  // it began on a beat of the first piece (to the sample: a two-thousandth of a step),
  // somewhere in the block in which it is first heard
  const beat = 60 / 90, d = origin + Math.ceil((ctx.heard.find((h) => h.peak[1] > 0).time + DELAY - origin) / beat) * beat, wide = 60 / 90 / GRID_STEPS, before = notes(ctx).length;
  for (let i = 0; i < 8; i++) { frames(0.11); audio.events([{ type: 'bounce' }]); }
  for (const o of notes(ctx).slice(before)) { const n = (o.at - d) / wide; assert.ok(Math.abs(n - Math.round(n)) < 2e-3, `in the second piece a start at ${o.at} is ${n} of its steps after its beat 0`); }
  // and when the music is switched off, the grid of the game again
  audio.set({ music: 0, sound: 4 });
  frames(0.5);
  const off = notes(ctx).length;
  for (let i = 0; i < 8; i++) { frames(0.11); audio.events([{ type: 'bounce' }]); }
  const quietStarts = notes(ctx).slice(off).map((o) => o.at), gaps = quietStarts.slice(1).map((t, i) => (t - quietStarts[i]) / (T.SFX_GRID / T.TPS));
  for (const g of gaps) assert.ok(Math.abs(g - Math.round(g)) < 1e-6, `without music two starts lie ${g} steps of the game's grid apart`);
});

test('music and sound can be switched off separately', async () => {
  const { ctx, audio, frames, level } = await begun({ settings: { music: 0, sound: 0 } });
  frames(0.3);
  audio.events(EVENTS);
  assert.equal(ctx.log.osc.length + ctx.log.noise, 0);
  assert.equal(level.gain.value, 0);
  audio.set({ music: 0, sound: 4 });
  audio.events(EVENTS);
  assert.ok(ctx.log.osc.length > 10);
});

test('the levels of music and sound follow the ear: half as loud is about 10 dB less', () => {
  const db = (g) => 20 * Math.log10(g);
  assert.equal(volume(0), 0);
  assert.equal(volume(4), 1);
  assert.ok(Math.abs(db(volume(2)) + 10) < 0.1, `50 %: ${db(volume(2))} dB`);
  assert.ok(Math.abs(db(volume(1)) + 20) < 0.1, `25 %: ${db(volume(1))} dB`);
  assert.ok(Math.abs(db(volume(3)) + 4.15) < 0.1, `75 %: ${db(volume(3))} dB`);
});

test('the level of the music and the bus of the effects follow their steps', async () => {
  const { ctx, audio, frames, level } = await begun({ settings: { music: 2, sound: 1 } });
  frames(0.5);
  near(level.gain.value, LEVEL[0] * volume(2), 'the music at its step');
  const out = ctx.nodes.find((n) => n.kind === 'compressor'), master = ctx.nodes.find((n) => n.kind === 'gain' && n.out.some((c) => c.dest === out));
  const duck = duckOf(level.out[0].dest), bus = ctx.nodes.find((n) => n.kind === 'gain' && n !== level && n !== duck && n.out.some((c) => c.dest === master));
  near(bus.gain.value, volume(1), 'the effects at theirs');
  audio.set({ music: 4, sound: 3 });
  frames(0.5);
  near(level.gain.value, LEVEL[0], 'louder again');
  near(bus.gain.value, volume(3), 'the effects too');
  audio.events(EVENTS);
  assert.ok(ctx.log.osc.length > 10, 'at any step above 0 the effects sound');
});

test('if the browser refuses sound, the game stays silent and nothing throws', async () => {
  const use = (audio) => () => {
    audio.resume();
    audio.set(ALL);
    audio.scene({ stage: 3, mult: 2, still: true, duck: true, caught: true });
    audio.events(EVENTS);
  };
  assert.doesNotThrow(use(createAudio(() => { throw new Error('no audio'); })));
  const broken = fakeContext();                       // a context that fails later, while building
  broken.createOscillator = () => { throw new Error('gone'); };
  assert.doesNotThrow(use(createAudio(() => broken)));
  await tick();
  assert.equal(broken.log.osc.length, 0);
});

test('a hidden tab sends the sound to sleep and back; nothing happens before the first input', async () => {
  let made = 0;
  const ctx = fakeContext(), audio = createAudio(() => { made++; return ctx; });
  audio.sleep(); audio.wake();
  assert.equal(made, 0);
  audio.resume();
  assert.equal(ctx.state, 'running');
  audio.sleep();
  assert.equal(ctx.state, 'suspended');
  audio.wake();
  assert.equal(ctx.state, 'running');
  ctx.state = 'interrupted';                  // Safari after a call
  audio.resume();
  assert.equal(ctx.state, 'running');
});

test('effects wait while the context is not running, so nothing piles up', async () => {
  const { ctx, audio } = await begun({ worklet: 'none' });
  ctx.state = 'suspended';
  for (let i = 0; i < 50; i++) audio.events(EVENTS);
  assert.equal(ctx.log.osc.length + ctx.log.noise, 0);
});

// ---- the music ----

test('after the first input the worklet loads, and the piece of the stage begins at once: the title plays piece 1', async () => {
  const { ctx, frames, sent, level, tone } = await begun();
  assert.equal(ctx.sampleRate, 48000);
  frames(0.5);
  assert.deepEqual(sent(), ['play KINETIC DEEP']);
  const first = ctx.heard.find((h) => h.peak[0] > 0);
  assert.ok(first && first.time < 0.02, `it sounds from ${first && first.time} s on: no waiting for a beat`);
  near(level.gain.value, LEVEL[0], 'the music lies at half its level');
  assert.deepEqual([tone.type, tone.frequency.value, tone.Q.value], ['lowpass', 24000, 0.5], 'the low-pass stands open, at half the sample rate');
  assert.equal(ctx.nodes.find((n) => n.kind === 'worklet:skb-master').out[0].dest, level, 'behind the master: the level of the music, then the low-pass');
});

test('a run in a later stage plays the piece of its biome; a new run in the same stage and the windows of a run change nothing', async () => {
  const { frames, sent, ctx } = await begun();
  frames(0.5);                                             // the title
  frames(0.3, { ...SCENE, stage: 3 });
  frames(1.2, { ...SCENE, stage: 3, duck: true });
  frames(0.6, { ...SCENE, stage: 3, still: true });
  frames(0.6, { ...SCENE, stage: 7 });                     // the same biome further up: the same piece
  frames(1.5, { ...SCENE, stage: 7 });
  assert.deepEqual(sent(), ['play KINETIC DEEP', 'play KINETIC ICE']);
  assert.deepEqual([1, 2, 3, 4, 5, 7].map((s) => NAMES[trackFor(s) - 1]), ['KINETIC DEEP', 'KINETIC TUNDRA', 'KINETIC ICE', 'KINETIC SURFACE', 'KINETIC DEEP', 'KINETIC ICE']);
  assert.ok(ctx.peak(1, 4, 4.7) > 0.001 && ctx.peak(0, 4, 4.7) === 0, 'after the blend one deck plays');
});

test('the end of a stage: the catch closes the filter and prepares the next piece, the new stage begins it on the next beat of the old one, and the filter opens with it', async () => {
  const { ctx, frames, sent, level, tone, last } = await begun();
  frames(2);
  ctx.calls.length = 0;
  const caughtAt = ctx.currentTime;
  frames(BEAT, { ...SCENE, caught: true });                // the string draws for a beat of the game
  assert.deepEqual(sent(), ['play KINETIC DEEP', 'prepare KINETIC TUNDRA']);
  const close = last(tone, 'frequency');
  assert.deepEqual([close.how, close.to], ['curve', 400]);
  near(close.at, caughtAt + BEAT, 'the filter closes over that beat');
  near(level.gain.value, LEVEL[0] * 0.7, 'the music holds its breath');
  assert.equal(ctx.peak(1, 0, ctx.currentTime), 0, 'nothing is heard of the piece to come');
  const asked = ctx.currentTime;
  frames(0.05, { ...SCENE, stage: 2 });                    // the ceiling breaks: the new stage
  assert.deepEqual(sent().slice(2), ['play KINETIC TUNDRA']);
  assert.equal(last(tone, 'frequency').to, 400, 'the old piece plays on to its next beat, still dulled');
  frames(1.2);
  const began = ctx.heard.find((h) => h.peak[1] > 0).time, beats = (began * 90) / 60;
  assert.ok(began > asked && began - asked < 60 / 90 + 0.02, `the new piece began ${began - asked} s after the new stage`);
  assert.ok(Math.abs(beats - Math.round(beats)) < 0.01, `on a beat of the old piece (${beats})`);
  const open = last(tone, 'frequency');
  assert.deepEqual([open.how, open.to, Math.round(open.over * 1000)], ['curve', 24000, 30], 'the filter opens in the moment the new piece begins');
  assert.ok(open.at - 0.03 >= began && open.at - 0.03 < began + 0.03, 'then, not before');
  near(level.gain.value, LEVEL[1], 'and the level is that of the new piece');
  assert.equal(ctx.calls.filter((c) => c.node === level.label).at(-1).over, 0.03, 'it glides there in the first moment of the blend');
  frames(2.5);
  const blendEnd = began + (XFADE * 60) / 90;
  assert.ok(ctx.peak(0, began + 0.5, began + 1.5) > 0.001 && ctx.peak(1, began + 0.5, began + 1.5) > 0.001, 'in the blend both colours sound');
  assert.equal(ctx.peak(0, blendEnd + 0.05, ctx.currentTime), 0, 'after the blend, four beats, one deck is left');
  assert.ok(ctx.peak(1, blendEnd, ctx.currentTime) > 0.001);
  assert.deepEqual(sent().slice(2), ['play KINETIC TUNDRA'], 'one change for the change of stage, not two');
  for (const h of ctx.heard) assert.ok(h.peak[0] + h.peak[1] > 0 || h.time < 0.01, `silence at ${h.time}`);
});

test('a catch that ends without a new stage: the filter opens again', async () => {
  const { ctx, frames, sent, level, tone, last } = await begun();
  frames(1);
  frames(0.3, { ...SCENE, caught: true });
  assert.equal(last(tone, 'frequency').to, 400);
  const free = ctx.currentTime;
  frames(0.2, SCENE);                                      // the run was given up: a new run in stage 1
  const open = last(tone, 'frequency');
  assert.deepEqual([open.to, Math.round((open.at - free) * 1000)], [24000, 30]);
  near(level.gain.value, LEVEL[0], 'full level again');
  assert.deepEqual(sent(), ['play KINETIC DEEP', 'prepare KINETIC TUNDRA'], 'the piece plays on');
  frames(0.3, { ...SCENE, caught: true });
  assert.deepEqual(sent().length, 2, 'caught again: the piece to come is still prepared');
});

test('the music never stays dulled: a second after the string let go the filter opens, whatever the music does', async () => {
  // a music that never changes its piece
  const calls = [], stub = { output: { connect() {} }, onchange: null, play: (t) => calls.push(`play ${t.name}`), prepare() {}, stop() {}, piece: () => 'KINETIC DEEP', clock: () => null };
  const ctx = fakeContext(), audio = createAudio(() => ctx, async () => stub);
  audio.set(ALL); audio.resume();
  await tick();
  const tone = ctx.nodes.find((n) => n.kind === 'biquad');
  const frames = (seconds, scene) => { for (let f = Math.round(seconds * 60); f > 0; f--) { audio.scene(scene); ctx.run(1 / 60); } };
  frames(0.5, SCENE);
  frames(0.7, { ...SCENE, caught: true });
  frames(0.9, { ...SCENE, stage: 2 });
  assert.equal(tone.frequency.value, 400, 'it waits for the new piece');
  frames(0.2, { ...SCENE, stage: 2 });
  assert.equal(tone.frequency.value, 24000, 'but not for ever');
  assert.deepEqual(calls, ['play KINETIC DEEP', 'play KINETIC TUNDRA']);
});

test('pause and Stillness set level and filter of the music', async () => {
  const { frames, level, tone, last } = await begun();
  frames(0.5);
  frames(0.1, { ...SCENE, duck: true });
  near(level.gain.value, LEVEL[0] * 0.4, 'under a window of a run: 40 %');
  assert.equal(tone.frequency.value, 24000);
  frames(0.1, { ...SCENE, still: true });
  near(level.gain.value, LEVEL[0] * 0.6, 'Stillness: 60 %');
  assert.deepEqual([last(tone, 'frequency').how, tone.frequency.value], ['curve', 300]);
  frames(0.1, { ...SCENE, still: true, duck: true, caught: true });
  near(level.gain.value, LEVEL[0] * 0.6 * 0.4 * 0.7, 'all at once');
  assert.equal(tone.frequency.value, 300, 'the deeper of the two');
  frames(0.1, SCENE);
  near(level.gain.value, LEVEL[0], 'and back');
  assert.equal(tone.frequency.value, 24000);
});

test('MUSIC OFF brings both decks to rest; MUSIC ON begins the piece of the stage with bar 1', async () => {
  const { ctx, audio, frames, sent, level } = await begun();
  frames(1.3, { ...SCENE, caught: true });
  audio.set({ music: 0, sound: 4 });
  const off = ctx.currentTime;
  frames(0.6);
  assert.deepEqual(sent().slice(-1), ['stop']);
  assert.equal(level.gain.value, 0);
  assert.equal(ctx.peak(0, off + 0.12, ctx.currentTime) + ctx.peak(1, off + 0.12, ctx.currentTime), 0, 'no deck renders anything');
  frames(0.5, { ...SCENE, stage: 2, mult: 3 });            // what happens meanwhile is not told
  assert.deepEqual(sent().slice(-1), ['stop']);
  audio.set(ALL);
  const again = ctx.currentTime;
  frames(0.5);
  assert.deepEqual(sent().slice(-1), ['play KINETIC TUNDRA']);
  const first = ctx.heard.find((h) => h.time >= again && h.peak[0] + h.peak[1] > 0);
  assert.ok(first && first.time - again < 0.03, 'it begins at once');
  near(level.gain.value, LEVEL[1], 'at its level');
});

test('with MUSIC OFF from the start no worklet is loaded until the music is wanted', async () => {
  const { ctx, audio, frames, sent } = await begun({ settings: { music: 0, sound: 4 } });
  frames(0.3);
  assert.equal(ctx.music, null);
  audio.set(ALL);
  for (let i = 0; i < 200 && !ctx.music; i++) await tick();
  await tick();
  frames(0.3);
  assert.deepEqual(sent(), ['play KINETIC DEEP']);
  assert.ok(ctx.peak(0, 0.3, 0.7) > 0.001);
});

test('the music does not change with the multiplier: it is not told', async () => {
  const { frames, sent } = await begun();
  frames(0.2);
  frames(0.2, { ...SCENE, mult: 3 });
  frames(0.2, { ...SCENE, mult: 5 });
  frames(0.2, SCENE);
  assert.deepEqual(sent(), ['play KINETIC DEEP']);
});

test('without a worklet the music stays silent and the effects go on; a music that fails takes only itself down', async () => {
  for (const worklet of ['none', 'broken']) {
    const { ctx, audio, frames } = await begun({ worklet });
    frames(0.5, { ...SCENE, stage: 2, caught: true, mult: 5 });
    frames(1.5, { ...SCENE, stage: 3 });
    audio.events(EVENTS);
    assert.equal(ctx.music, null, worklet);
    assert.ok(ctx.log.osc.length > 10, `${worklet}: the effects play`);
    assert.equal(ctx.nodes.find((n) => n.kind === 'biquad').frequency.value, 24000, `${worklet}: and nothing stays dulled`);
  }
  const fail = () => { throw new Error('the music broke'); };
  const stub = { output: { connect() {} }, onchange: null, play: fail, prepare: fail, stop: fail, mult: fail, piece: fail, clock: fail };
  for (const makeMusic of [async () => stub, () => { throw new Error('no music at all'); }, async () => ({ ...stub, output: null })]) {
    const ctx = fakeContext(), audio = createAudio(() => ctx, makeMusic);
    audio.set(ALL); audio.resume();
    await tick();
    for (let f = 0; f < 30; f++) { audio.scene({ ...SCENE, stage: 1 + (f >> 3), caught: f % 7 === 0 }); ctx.run(1 / 60); audio.events(EVENTS); }
    audio.set({ music: 0, sound: 4 }); audio.set(ALL);
    assert.ok(ctx.log.osc.length > 300, 'the effects play on');
  }
});

test('a music that fails to load or breaks while it plays is tried again a few seconds later, three times in all, and says so in the console', async () => {
  const warned = [], warn = console.warn;
  console.warn = (...a) => warned.push(a.join(' '));
  try {
    // it loads only on the second try
    let asked = 0;
    const ctx = fakeContext(), audio = createAudio(() => ctx, (c) => (++asked < 2 ? Promise.reject(new Error('not now')) : createMusic(c)));
    audio.set(ALL); audio.resume();
    const run = async (seconds) => { for (let f = Math.round(seconds * 60); f > 0; f--) { audio.scene(SCENE); ctx.run(1 / 60); if (f % 30 === 0) await tick(); } for (let i = 0; i < 20; i++) await tick(); };
    await run(0.5);
    assert.equal(asked, 1, 'the first try');
    assert.ok(!ctx.music, 'it failed: no music yet');
    await run(10);
    assert.equal(asked, 2, 'tried again some seconds later, once: it worked');
    assert.ok(ctx.music, 'the second try made the music');
    await run(0.5);
    assert.ok(ctx.music.sent.some((m) => m.type === 'play'), 'and it plays the piece of the stage');
    assert.equal(warned.length, 1, 'the failure is told in the console');
    // the worklet breaks while it plays: the music is made anew
    const broken = ctx.music;
    broken.onprocessorerror();
    await run(6);
    assert.notEqual(ctx.music, broken, 'a new music after the worklet broke');
    assert.ok(ctx.music.sent.some((m) => m.type === 'play'), 'and it plays again');
    assert.equal(asked, 3, 'that was the third try: a music that breaks once more stays silent');
    const last = ctx.music;
    last.onprocessorerror();
    await run(6);
    assert.equal(ctx.music, last, 'no fourth try');
    // one that never loads is tried three times, and then left alone; the effects go on
    let tried = 0;
    const ctx2 = fakeContext(), audio2 = createAudio(() => ctx2, () => { tried++; return Promise.reject(new Error('never')); });
    audio2.set(ALL); audio2.resume();
    for (let f = 0; f < 60 * 30; f++) { audio2.scene(SCENE); ctx2.run(1 / 60); if (f % 30 === 0) await tick(); }
    assert.equal(tried, 3, 'three tries, no more');
    audio2.events(EVENTS);
    assert.ok(ctx2.log.osc.length > 10, 'the effects play');
  } finally { console.warn = warn; }
});

test('a level of the multiplier sounds a horn call, a fifth up and higher with every level; the flood close below a low pulse; a swell a growl', async () => {
  const heard = async (events) => {
    const { ctx, audio, frames } = await begun({ worklet: 'none' });
    frames(0.2);
    audio.events(events);
    frames(0.5);
    return ctx;
  };
  const step = T.SFX_GRID / T.TPS, levels = [];
  for (const mult of [2, 3, 4, 5]) {
    const b = bells(await heard([{ type: 'mult', mult }]));
    assert.equal(b.length, 2, `x${mult}: two notes`);
    assert.deepEqual([b[0].f, b[1].f], [pitch(mult, 2), pitch(mult + 4, 2)], 'the second a fifth of the palette higher');
    assert.ok(Math.abs(b[1].at - b[0].at - 3 * step) < 1e-9, 'three steps later');
    assert.deepEqual([b[0].ratio, b[1].ratio], [1, 1], 'a horn: the modulator on the note itself');
    assert.ok(b[1].f < 1000, 'nothing shrill');
    levels.push(b[0].f);
  }
  assert.ok(levels.every((f, i) => i === 0 || f > levels[i - 1]), `higher with every level: ${levels.join(', ')} Hz`);
  const far = notes(await heard([{ type: 'flood', gap: 80 }])), close = notes(await heard([{ type: 'flood', gap: 30 }]));
  assert.deepEqual([far.length, far[0].frequency.value, close[0].frequency.value, far[0].type], [1, pitch(0, 1), pitch(0, 1), 'triangle']);
  assert.ok(pitch(0, 1) < 120, 'a low note');
  const swell = notes(await heard([{ type: 'swell' }]));
  assert.deepEqual(swell.map((o) => [o.frequency.value, o.type]), [[48, 'sine'], [72, 'sine']], 'a swell comes: a growl at 48 Hz and its fifth');
});

test('a power-up of any kind sounds the same run: five bells up the palette, two steps apart, from left to right, the last one long, through the echo; the music steps back for a moment', async () => {
  const step = T.SFX_GRID / T.TPS, runs = [];
  for (const kind of ['shell', 'attune', 'still', 'visor', 'surge', 'heart']) {
    const { ctx, audio, frames, level, tone } = await begun({ worklet: 'none' });
    frames(0.2);
    const before = ctx.calls.filter((c) => c.node === level.label).length;
    audio.events([{ type: 'powerup', kind }]);
    frames(1.5);
    const b = bells(ctx);
    runs.push(JSON.stringify(b.map((x) => [Math.round((x.at - b[0].at) / step), x.f, x.ratio])));
    assert.deepEqual(b.map((x) => x.f), [0, 2, 4, 6, 8].map((r) => pitch(r, 3)), kind);
    assert.deepEqual(b.map((x) => Math.round((x.at - b[0].at) / step)), [0, 2, 4, 6, 8]);
    const pans = ctx.nodes.filter((n) => n.kind === 'panner' && n.out.some((c) => c.dest.kind === 'gain' && c.dest.out.some((d) => d.dest.kind === 'delay'))).map((n) => n.pan.value);
    assert.deepEqual(pans.map((p) => Math.round(p * 100) / 100), [-0.3, -0.15, 0, 0.15, 0.3], 'from left to right, into the echo');
    const duck = ctx.calls.filter((c) => c.node === duckOf(tone).label);
    assert.deepEqual(duck.map((c) => [c.how, c.to, Math.round((c.at - b[0].at) * 1000)]), [['target', 0.6, 0], ['target', 1, 450]], 'the music to 60 % for 0.45 s');
    assert.equal(ctx.calls.filter((c) => c.node === level.label).length, before, 'the level of the music is not touched');
  }
  assert.equal(new Set(runs).size, 1, 'one sound for every power-up');
});

test('a landing: a wooden bell on the step of the chain; a clean one rings a bell an octave up, one step later', async () => {
  const step = T.SFX_GRID / T.TPS;
  const land = async (e) => { const { ctx, audio, frames } = await begun({ worklet: 'none' }); frames(0.2); audio.events([e]); frames(0.6); return bells(ctx); };
  const plain = await land({ type: 'land', chain: 3, fresh: true }), clean = await land({ type: 'land', chain: 3, fresh: true, clean: true });
  assert.deepEqual(plain.map((b) => [b.f, b.ratio]), [[pitch(3, 2), 4]], 'wood: the modulator two octaves up');
  assert.deepEqual(clean.map((b) => b.f), [pitch(3, 2), pitch(3, 3)]);
  assert.ok(Math.abs(clean[1].at - clean[0].at - step) < 1e-9);
  const again = await land({ type: 'land', chain: 3, fresh: false });
  assert.deepEqual(again.map((b) => b.f), [pitch(0, 2)], 'on a block already landed on: the root');
});

test('a new stage is greeted by the chord of its biome in bells and voices, and the music steps back', async () => {
  for (const stage of [1, 2, 3, 4]) {
    const { ctx, audio, frames, tone } = await begun({ worklet: 'none' });
    frames(0.2);
    audio.events([{ type: 'stage', stage }]);
    frames(1.5);
    const b = bells(ctx), at = b[0].at;
    assert.deepEqual(b.filter((x) => x.at === at).map((x) => x.f).sort((p, q) => p - q), CHORDS[stage - 1].map((c) => pitch(c, 2)).sort((p, q) => p - q), `stage ${stage}`);
    assert.ok(notes(ctx).some((o) => o.type === 'sawtooth'), 'voices sing over it');
    const duck = ctx.calls.filter((c) => c.node === duckOf(tone).label);
    assert.deepEqual(duck.map((c) => c.to), [0.6, 1]);
  }
});

test('two big effects close together: the second ducks from where the first left the music, the level stays untouched', async () => {
  const { ctx, audio, frames, level, tone } = await begun({ worklet: 'none' });
  frames(0.2);
  const before = ctx.calls.filter((c) => c.node === level.label).length;
  audio.events([{ type: 'powerup', kind: 'visor' }]);
  frames(0.1);
  audio.events([{ type: 'hurt' }]);
  frames(1);
  const duck = ctx.calls.filter((c) => c.node === duckOf(tone).label);
  assert.deepEqual(duck.map((c) => [c.how, c.to]), [['target', 0.6], ['target', 1], ['target', 0.5], ['target', 1]]);
  assert.ok(duck[2].at < duck[1].at && Math.abs(duck[3].at - duck[2].at - 0.35) < 1e-9, 'the hurt comes before the music was back, and holds it 0.35 s');
  assert.equal(ctx.calls.filter((c) => c.node === level.label).length, before);
});

test('the echo of the effects: a third of a beat, fed back, darkened, into the bus of the effects', async () => {
  const { ctx } = await begun({ worklet: 'none' });
  const delay = ctx.nodes.find((n) => n.kind === 'delay');
  near(delay.delayTime.value, T.BEAT / T.TPS / 3, 'a third of a beat of the game');
  const lp = delay.out[0].dest, back = lp.out.map((c) => c.dest).find((n) => n.kind === 'gain' && n.out.some((c) => c.dest === delay)), wet = lp.out.map((c) => c.dest).find((n) => n !== back);
  assert.deepEqual([lp.kind, lp.type, lp.frequency.value], ['biquad', 'lowpass', 3000]);
  assert.deepEqual([back.gain.value, wet.gain.value], [0.3, 0.35]);
});

test('the effects stand out of the song as the user chose (round 27, C): what comes with every jump 8 dB louder, the rare ones 4 dB, the power-up as it was', async () => {
  const touch = 10 ** (8 / 20), rare = 10 ** (4 / 20);
  assert.deepEqual(['launch', 'land', 'mote', 'wind', 'bounce', 'kick'].map(louder), Array(6).fill(touch));
  assert.deepEqual(['mult', 'swell', 'flood', 'crack', 'shatter', 'geyser', 'hurt', 'shell', 'catch', 'stage', 'gameover', 'fuse', 'tick', 'blast'].map(louder), Array(14).fill(rare));
  assert.equal(louder('powerup'), 1);
  // the loudest stroke of an effect: where the gains of its parts rise to
  const peak = async (e) => {
    const { ctx, audio, frames } = await begun({ worklet: 'none' });
    frames(0.2);
    const before = ctx.calls.length;
    audio.events([e]);
    frames(0.1);
    return Math.max(...ctx.calls.slice(before).filter((c) => c.param === 'gain' && c.how === 'line').map((c) => c.to));
  };
  near(await peak({ type: 'land', chain: 2, fresh: true }), 0.11 * touch, 'a landing');
  near(await peak({ type: 'powerup', kind: 'shell' }), 0.16, 'a power-up');
  near(await peak({ type: 'gameover' }), 0.13 * rare, 'the end of a run');
});

test('an ember bomb: the landing lights it with a hiss; every tick sounds at once, on its own quickening rhythm and not on the grid, a wooden tick that climbs towards the end; the blast booms low and steps the music back', async () => {
  const { ctx, audio, frames, tone } = await begun({ worklet: 'none' });
  frames(0.2);
  const noise = ctx.log.noise;
  audio.events([{ type: 'fuse' }]);
  assert.ok(ctx.log.noise > noise, 'the fuse hisses');
  const at = [], heard = [];
  for (let n = 0; n < 16; n++) {
    frames(0.0717);                                       // a little off the grid of the game every time
    at.push(ctx.currentTime);
    const before = bells(ctx).length;
    audio.events([{ type: 'tick', n, left: 15 - n }]);
    heard.push(...bells(ctx).slice(before));
  }
  assert.equal(heard.length, 16, 'a bell for every tick');
  heard.forEach((b, i) => assert.ok(Math.abs(b.at - at[i]) < 1e-9, `tick ${i} sounds at once (${b.at} against ${at[i]})`));
  assert.ok(heard.every((b) => b.ratio === 4), 'wood');
  for (let i = 1; i < 16; i++) assert.ok(heard[i].f >= heard[i - 1].f, 'never lower');
  assert.ok(heard[15].f > heard[0].f, 'higher towards the end');
  for (const b of heard) assert.ok(inTuning(b.f), `${b.f} Hz in the tuning`);
  const low = notes(ctx).length;
  audio.events([{ type: 'blast', hit: false }]);
  frames(1);
  const boom = notes(ctx).slice(low);
  assert.ok(boom.some((o) => o.frequency.value === 48 && !ctx.calls.some((c) => c.node === o.label && c.param === 'frequency')), 'a steady boom on the lowest tone of the palette');
  assert.ok(ctx.calls.some((c) => c.node === duckOf(tone).label && c.to === 0.5), 'the music steps back');
});
