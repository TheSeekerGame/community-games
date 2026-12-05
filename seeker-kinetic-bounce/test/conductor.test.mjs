// The conductor with SEEKER's real sequencer, without a browser. The tests read where every
// note begins, to the sample: the song tells it (pushNote), and the test adds where the
// rendered range lay. Drums are rendered ahead and delayed back by the song's lookahead; only
// the first stretch of a deck (its preroll) is not.
//
// The pieces here are colours of one song, as the game's are: the same tempo, the same sections,
// the same notes, other sounds (spec of the soundtrack 2, §5). A change of colour begins the new
// one at the place the old one has reached, and for four beats both sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Conductor, PORTS, LAYERS, FADE, XFADE, STATES, lineAfter, blend } from '../src/music/conductor.js';
import { instrumentDefaults } from '../vendor/seeker-audio/js/instruments.js';
import { makeRng, rand } from '../src/rng.js';

const SR = 48000;
const BEAT = 16000;                   // samples of a beat at 180 BPM
const BAR = 4 * BEAT;

const hits = (steps, row = 0) => ({ rate: 4, length: 16, notes: steps.map((s) => [s, row, 1, 1, 1]) });
const layer = (engine, over = {}, gate = 0.3) => ({ engine, params: { ...instrumentDefaults(engine), ...over }, follow: false, octave: 0, gate, drums: engine === 'drums' });
const held = { rate: 4, length: 16, notes: [[0, 0, 16, 1, 1]] };      // one tone, the whole bar long
const offbeats = { rate: 2, length: 8, notes: [[1, 2, 1, 1, 1], [3, 2, 1, 1, 1], [5, 2, 1, 1, 1], [7, 2, 1, 1, 1]] };      // every swung "and"

// Colour A, 180 BPM, two sections of one bar. Layer 0, drums: a kick on every beat in the first
// section, in the second none on its first beat. Layer 1, keys: the root in the first section,
// the fifth in the second. Layer 2, an organ that holds one tone through every bar: what is
// heard of it is the level of the deck. Layer 3, keys on every swung "and".
const SECTIONS = [
  { bars: 1, harmony: [0], patterns: [hits([0, 4, 8, 12]), hits([0], 0), held, offbeats] },
  { bars: 1, harmony: [0], patterns: [hits([4, 8, 12]), hits([0], 4), held, offbeats] },
];
const A = {
  name: 'A', tempo: [1, 4], swing: 0, palette: [1, 9, 19, 21, 3, 7], root: 2,
  layers: [layer('drums', { style: 'tight' }), layer('keys'), layer('organ', { attack: 0.005, release: 4 }, 1), layer('keys')],
  sections: SECTIONS,
};
// Colours B and C: the same song in other sounds; B swings.
const B = { ...A, name: 'B', swing: 0.4, layers: [layer('drums', { style: 'club' }), layer('bells'), layer('organ', { attack: 0.005, release: 4, tone: 0.6 }, 1), layer('bells')] };
const C = { ...A, name: 'C', layers: [layer('drums', { style: 'soft' }), layer('keys', { color: 0.8 }), layer('organ', { attack: 0.005, release: 4, tone: 0.3 }, 1), layer('keys', { color: 0.8 })] };

// Renders `frames` samples in blocks; the first block is short, so that nothing of the piece
// falls on the edge of a block. The main thread is played along: after every block
//   - the mixer answers a request to dress a deck, `answer` blocks after it was made (a number,
//     or a function of the request; null: never),
//   - `react(post)` may answer a report of the conductor with a message,
//   - `each(done, posts)` may send messages of its own ([msg, …]).
// Returns { c, notes: [{ deck, layer, row, freq, frame }], posts, readied: [{ deck, serial,
// frame }], peak(deck, from, to), side(deck, from, to) }: peak over the outputs of the layers of
// a deck, side over its sidechain.
function play(setup, frames, { first = 77, answer = 2, react = null, each = null } = {}) {
  const posts = [], notes = [], inbox = [], waiting = [], readied = [];
  const c = new Conductor(SR, (m) => { posts.push(m); inbox.push(m); });
  const watch = (i) => {                               // a deck's song says where its notes begin
    const d = c.decks[i], song = d.song;
    if (!song || song.watched) return;
    song.watched = true;
    let start = -1;
    const render = song.render.bind(song);
    song.render = (outs, m) => { if (start < 0) start = c.frame + c.pos0; song.at = start; render(outs, m); start += m; };
    const preroll = song.prerollDrums.bind(song);
    song.prerollDrums = (spb) => { song.pre = true; preroll(spb); song.pre = false; };
    song.pushNote = (index, l, row, freq, vel, offset) => notes.push({ deck: i, layer: index, row, freq, frame: song.at + offset + (l.drums && !song.pre ? song.lookahead : 0) });
  };
  const handle = c.handle.bind(c);
  c.handle = (msg) => { handle(msg); watch(0); watch(1); };
  // where in the block a range starts: renderDecks knows it
  const renderDecks = c.renderDecks.bind(c);
  c.pos0 = 0;
  c.renderDecks = (outputs, from, to, n) => { c.pos0 = from; renderDecks(outputs, from, to, n); };
  setup(c);
  const w = Math.ceil(frames / 64), sum = [new Float64Array(w), new Float64Array(w)], sc = [new Float64Array(w), new Float64Array(w)];
  for (let done = 0; done < frames;) {
    const n = Math.min(done === 0 ? first : 128, frames - done);
    // as a browser does: every block begins silent
    const outputs = Array.from({ length: 2 * PORTS }, (_, k) => (k % PORTS === LAYERS ? [new Float32Array(n)] : [new Float32Array(n), new Float32Array(n)]));
    c.render(outputs, n);
    for (let k = 0; k < 2 * PORTS; k++) for (const ch of outputs[k]) for (let s = 0; s < n; s++) {
      const a = Math.abs(ch[s]), at = (done + s) >> 6, deck = k < PORTS ? 0 : 1, to = k % PORTS === LAYERS ? sc : sum;
      if (a > to[deck][at]) to[deck][at] = a;
    }
    done += n;
    // the main thread between two blocks
    for (const m of inbox.splice(0)) {
      const blocks = m.type === 'dress' ? (typeof answer === 'function' ? answer(m) : answer) : null;
      if (blocks !== null) waiting.push({ m, blocks });
      const back = react && react(m);
      if (back) c.handle(back);
    }
    for (const x of waiting.splice(0)) {
      if (--x.blocks > 0) { waiting.push(x); continue; }
      readied.push({ deck: x.m.deck, serial: x.m.serial, frame: done });
      c.handle({ type: 'ready', deck: x.m.deck, serial: x.m.serial });
    }
    for (const msg of (each && each(done, posts)) || []) c.handle(msg);
  }
  const over = (arr) => (deck, from, to) => { let p = 0; for (let k = Math.ceil(from / 64); k < Math.floor(to / 64); k++) p = Math.max(p, arr[deck][k]); return p; };
  // drums are told ahead of time: what would only sound after the end does not count
  return { c, notes: notes.filter((n) => n.frame < frames - 2), posts, readied, peak: over(sum), side: over(sc) };
}

const frames = (notes, deck, l) => notes.filter((n) => n.deck === deck && n.layer === l).map((n) => n.frame);
const near = (got, want, what) => {
  assert.equal(got.length, want.length, `${what}: ${got.length} notes, expected ${want.length} (${got.slice(0, 12)} …)`);
  got.forEach((f, i) => assert.ok(Math.abs(f - want[i]) <= 1, `${what}: note ${i} at ${f}, expected ${want[i]}`));
};
const script = (items) => (c) => c.handle({ type: 'script', items });
const types = (posts) => posts.map((p) => `${p.type} ${p.deck}`);
const onBeat = (f, began) => { const b = (f - began) / BEAT; return Math.abs(b - Math.round(b)) * BEAT <= 1.5 ? Math.round(b) : -1; };
// both colours loaded, A begun at once; then the items of the script
const both = (items, total, options, second = B) => play((c) => {
  c.handle({ type: 'load', deck: 0, track: A });
  c.handle({ type: 'load', deck: 1, track: second });
  c.handle({ type: 'script', items: [{ at: 0, msg: { type: 'switch', to: 0 } }, ...items] });
}, total, options);
// the drums of colour A from `from` to `to` (frames), as the song writes them
const drumsOfA = (from, to) => { const out = []; for (let b = Math.ceil(from / BEAT); b * BEAT < to; b++) if (Math.floor(b / 4) % 2 === 0 || b % 4 !== 0) out.push(b * BEAT); return out; };

// ---- one colour ----

test('a piece begins on its first sample and moves from section to section on the bar line, the last leads into the first', () => {
  const { notes, posts } = play((c) => { c.handle({ type: 'load', deck: 0, track: A }); c.handle({ type: 'switch', to: 0 }); }, 6 * BAR);
  assert.deepEqual(posts[0], { type: 'switched', deck: 0, frame: 0, beat: 0 });
  // keys: one note per bar, on the bar line, root and fifth in turn
  const keys = notes.filter((n) => n.deck === 0 && n.layer === 1);
  near(keys.map((n) => n.frame), [0, 1, 2, 3, 4, 5].map((b) => b * BAR), 'keys');
  assert.deepEqual(keys.map((n) => n.row), [0, 4, 0, 4, 0, 4], `rows ${keys.map((n) => n.row)}`);
  assert.ok(Math.abs(keys[1].freq / keys[0].freq - 1.5) < 1e-6, 'the fifth is 3/2 of the root');
  near(frames(notes, 0, 0), drumsOfA(0, 6 * BAR), 'drums: every beat in the first section, in the second the first beat is missing');
});

test('every layer plays from the first sample: the music does not wait for the multiplier', () => {
  const { notes } = play((c) => { c.handle({ type: 'load', deck: 0, track: A }); c.handle({ type: 'switch', to: 0 }); c.handle({ type: 'mult', value: 5 }); }, BAR - 64);
  for (let k = 0; k < 4; k++) assert.ok(frames(notes, 0, k).length > 0, `layer ${k}`);
  near(frames(notes, 0, 3), [0, 1, 2, 3].map((b) => b * BEAT + BEAT / 2), 'the keys on the "and"');
});

test('stop: the piece fades in a tenth of a second and nothing plays until the next change', () => {
  const stop = 1.5 * BAR;
  const { notes, posts, peak, c } = play((c) => {
    c.handle({ type: 'load', deck: 0, track: A });
    c.handle({ type: 'script', items: [{ at: 0, msg: { type: 'switch', to: 0 } }, { at: stop, msg: { type: 'stop' } }] });
  }, 3 * BAR);
  assert.deepEqual(posts.map((p) => p.type), ['switched', 'idle']);
  assert.ok(notes.every((n) => n.frame < stop + 128));
  assert.ok(peak(0, stop + 128 + 2400, stop + 128 + 2880) > 0.01, 'half-way through the fade it still sounds');
  assert.equal(peak(0, stop + 128 + FADE * SR + 64, 3 * BAR), 0);
  assert.equal(c.position().deck, -1);
});

// ---- a change of colour ----

test('a change of colour falls on the next beat; there the new colour begins at the place the old one has reached', () => {
  const ask = BAR + 1.2 * BEAT, at = BAR + 2 * BEAT, total = 5 * BAR;      // the change: bar 2, beat 3, in the second section
  const { notes, posts } = both([{ at: ask, msg: { type: 'switch', to: 1 } }], total);
  assert.deepEqual(types(posts), ['switched 0', 'switched 1', 'idle 0']);
  assert.ok(Math.abs(posts[1].frame - at) <= 1, `the new colour began at ${posts[1].frame}, the beat is ${at}`);
  assert.equal(posts[1].beat, 6, 'at beat 6 of the song');
  // the new colour plays the song on from beat 6: its drums on the samples of the old one's,
  // its keys in the right section (the root in bar 3, the fifth in bar 4)
  near(frames(notes, 1, 0), drumsOfA(at, total), 'drums of the new colour');
  const keys = notes.filter((n) => n.deck === 1 && n.layer === 1);
  near(keys.map((n) => n.frame), [2 * BAR, 3 * BAR, 4 * BAR], 'keys of the new colour');
  assert.deepEqual(keys.map((n) => n.row), [0, 4, 0], 'the sections run on: root, fifth, root');
  // the old colour plays on through the blend, four beats, also into its next section
  const end = at + XFADE * BEAT;
  near(frames(notes, 0, 0), drumsOfA(0, end + BEAT / 2), 'drums of the old colour, up to the end of the blend (its last one, told ahead, falls where its level is 0)');
  const oldKeys = notes.filter((n) => n.deck === 0 && n.layer === 1);
  assert.deepEqual(oldKeys.map((n) => [Math.round(n.frame / BAR), n.row]), [[0, 0], [1, 4], [2, 0]], 'its section changed in the blend: the root on bar 3');
  assert.ok(posts[2].frame >= end && posts[2].frame <= end + 128, `the old deck is idle at the end of the blend (${posts[2].frame}, the end ${end})`);
});

// only an organ without motion, struck anew on every beat and silent at once when it is let go:
// between the beats it shows the level of its deck
const beats = { rate: 1, length: 4, notes: [0, 1, 2, 3].map((s) => [s, 0, 1, 1, 1]) };
const organOnly = (t) => ({ ...t, layers: t.layers.map((l, k) => (k === 2 ? { ...l, params: { ...l.params, motion: 0, attack: 0.005, release: 0.002 } } : l)), sections: SECTIONS.map((s) => ({ ...s, patterns: s.patterns.map((p, k) => (k === 2 ? beats : { rate: 4, length: 16, notes: [] })) })) });

test('the blend: four beats in which one colour fades out as the other fades in, the two levels always add up to the whole', () => {
  const at = BAR + 2 * BEAT, total = 5 * BAR;
  const { peak, c } = play((c) => {
    c.handle({ type: 'load', deck: 0, track: organOnly(A) });
    c.handle({ type: 'load', deck: 1, track: organOnly(B) });
    c.handle({ type: 'script', items: [{ at: 0, msg: { type: 'switch', to: 0 } }, { at: BAR + 1.2 * BEAT, msg: { type: 'switch', to: 1 } }] });
  }, total);
  // the organ beats a little from beat to beat, alike every second beat: so the level of a deck
  // at a place in the blend is held against the same place two or four beats before the change
  // (the old colour) and six beats later, after the blend (the new one)
  const win = (deck, beat) => peak(deck, beat * BEAT, beat * BEAT + 128);
  for (const x of [0.1, 0.3, 0.425, 0.6, 0.8, 0.9]) {
    const b = 6 + x * XFADE, out = win(0, b) / win(0, b - 4), inn = win(1, b) / win(1, b + 6);
    assert.ok(win(0, b - 4) > 0.01 && win(1, b + 6) > 0.01);
    assert.ok(Math.abs(out - (1 - blend(x))) < 0.06, `at ${x} of the blend the old colour is at ${out.toFixed(3)}, expected ${(1 - blend(x)).toFixed(3)}`);
    assert.ok(Math.abs(inn - blend(x)) < 0.06, `at ${x} of the blend the new colour is at ${inn.toFixed(3)}, expected ${blend(x).toFixed(3)}`);
    assert.ok(Math.abs(out + inn - 1) < 0.08, `at ${x} of the blend the levels add up to ${(out + inn).toFixed(3)}`);
  }
  assert.equal(peak(1, 0, at - 64), 0, 'nothing of the new colour before the change');
  assert.equal(peak(0, at + XFADE * BEAT + 128, total), 0, 'nothing of the old colour after the blend');
  assert.equal(c.position().deck, 1);
  // the curve: an S, from 0 to 1, halfway at a half
  assert.deepEqual([blend(0), Math.round(blend(0.5) * 1e12) / 1e12, blend(1)], [0, 0.5, 1]);
  assert.ok(blend(0.1) < 0.1 && blend(0.9) > 0.9, 'it begins and ends gently');
});

test('the sidechain of a deck is not blended: each colour pumps with its own drums', () => {
  const at = BAR + 2 * BEAT;
  const { side } = both([{ at: BAR + 1.2 * BEAT, msg: { type: 'switch', to: 1 } }], 5 * BAR);
  const before = side(0, at - BEAT, at - BEAT + 2000), late = side(0, at + 3 * BEAT, at + 3 * BEAT + 2000), first = side(1, at, at + 2000);
  assert.ok(before > 0.1, `the old colour's kick ducks: ${before}`);
  assert.ok(Math.abs(late / before - 1) < 0.05, `three quarters into the blend its kick ducks as much: ${late.toFixed(3)} against ${before.toFixed(3)}`);
  assert.ok(first > 0.1, `the new colour's first kick ducks at once: ${first}`);
});

test('in the blend the new colour swings as the old one, from the first bar line after it with its own swing', () => {
  const at = BAR + 2 * BEAT, total = 6 * BAR;
  const { notes } = both([{ at: BAR + 1.2 * BEAT, msg: { type: 'switch', to: 1 } }], total);
  const late = (f) => (f / BEAT) % 1 - 0.5;            // how far an "and" lies behind the middle of its beat, in beats
  const ands = notes.filter((n) => n.deck === 1 && n.layer === 3);
  const inBlend = ands.filter((n) => n.frame < at + XFADE * BEAT), own = ands.filter((n) => n.frame >= 3 * BAR);
  assert.ok(inBlend.length === 4 && inBlend.every((n) => Math.abs(late(n.frame)) < 1e-3), `in the blend straight as A (${inBlend.map((n) => late(n.frame).toFixed(3))})`);
  // the blend ends on beat 10, the first bar line after it is beat 12
  assert.ok(ands.filter((n) => n.frame > at + XFADE * BEAT && n.frame < 3 * BAR).every((n) => Math.abs(late(n.frame)) < 1e-3), 'up to the bar line still as A');
  assert.ok(own.length >= 8 && own.every((n) => Math.abs(late(n.frame) - 0.1) < 1e-3), `from bar 4 on with the swing of B, 0.4: a tenth of a beat late (${own.slice(0, 4).map((n) => late(n.frame).toFixed(3))})`);
  const old = notes.filter((n) => n.deck === 0 && n.layer === 3);
  near(old.map((n) => n.frame), old.map((n) => Math.round(n.frame / BEAT - 0.5) * BEAT + BEAT / 2), 'the old colour keeps its own swing');
});

test('the change does not wait for the bar; a beat that is too near is passed over', () => {
  const at = (ask, total) => both([{ at: ask, msg: { type: 'switch', to: 1 } }], total).posts[1].frame;
  assert.ok(Math.abs(at(0.3 * BEAT, 6 * BEAT) - BEAT) <= 1, 'the next beat');
  assert.ok(Math.abs(at(BEAT - 300, 7 * BEAT) - 2 * BEAT) <= 1, '300 samples before a beat are too few: the drums are told 480 samples ahead');
});

test('a further change before the beat names another goal; the colour that plays as the goal means no change', () => {
  const ask = 1.2 * BAR;
  const { notes, posts } = both([{ at: ask, msg: { type: 'switch', to: 1 } }, { at: ask + 2000, msg: { type: 'switch', to: 0 } }], 3 * BAR);
  assert.deepEqual(posts, [{ type: 'switched', deck: 0, frame: 0, beat: 0 }]);
  near(frames(notes, 0, 0), drumsOfA(0, 3 * BAR), 'no drum is missing');
  assert.equal(notes.filter((n) => n.deck === 1).length, 0);
});

test('a change taken back just before its beat costs nothing', () => {
  const ask = BAR + 1.2 * BEAT, back = BAR + 2 * BEAT - 200;
  const { notes, posts } = both([{ at: ask, msg: { type: 'switch', to: 1 } }, { at: back, msg: { type: 'switch', to: 0 } }], 3 * BAR);
  assert.deepEqual(posts, [{ type: 'switched', deck: 0, frame: 0, beat: 0 }]);
  near(frames(notes, 0, 0), drumsOfA(0, 3 * BAR), 'every drum is there');
});

test('stop in the blend: both colours fade in a tenth of a second, both decks report idle', () => {
  const at = BAR + 2 * BEAT, stop = at + 1.5 * BEAT;
  const { posts, peak, notes, c } = both([{ at: BAR + 1.2 * BEAT, msg: { type: 'switch', to: 1 } }, { at: stop, msg: { type: 'stop' } }], 4 * BAR);
  assert.deepEqual(types(posts), ['switched 0', 'switched 1', 'idle 0', 'idle 1']);
  assert.ok(peak(0, stop + 128 + 64, stop + 128 + 1200) > 0.001 && peak(1, stop + 128 + 64, stop + 128 + 1200) > 0.001, 'right after the stop both still sound');
  assert.equal(peak(0, stop + 128 + FADE * SR + 64, 4 * BAR) + peak(1, stop + 128 + FADE * SR + 64, 4 * BAR), 0, 'a tenth of a second later neither');
  assert.ok(notes.every((n) => n.frame < stop + 128 + 482));
  assert.equal(c.position().deck, -1);
});

test('a load into a deck that plays or fades is refused, and the conductor says so; the fade is not cut', () => {
  const at = BAR + 2 * BEAT;
  const { posts, peak } = both([{ at: BAR + 1.2 * BEAT, msg: { type: 'switch', to: 1 } }, { at: at + BEAT, msg: { type: 'load', deck: 0, track: C } }, { at: at + 1.5 * BEAT, msg: { type: 'load', deck: 1, track: C } }], 4 * BAR);
  assert.deepEqual(types(posts), ['switched 0', 'switched 1', 'refused 0', 'refused 1', 'idle 0']);
  assert.ok(peak(0, at + 2 * BEAT, at + 2 * BEAT + 640) > 0.003, 'half-way through the blend the old colour still sounds');
});

test('position says where the song is; in the blend it names the new colour', () => {
  const { c } = both([], BAR + BEAT);
  const p = c.position();
  assert.deepEqual([p.deck, p.section], [0, 1]);
  assert.ok(Math.abs(p.beat - 5) < 1e-6);
  assert.deepEqual([STATES[0].bpm, STATES[1].bpm], [180, 180]);
  const mid = both([{ at: BAR + 1.2 * BEAT, msg: { type: 'switch', to: 1 } }], BAR + 3 * BEAT).c.position();
  assert.deepEqual([mid.deck, mid.section], [1, 1]);
  assert.ok(Math.abs(mid.beat - 7) < 1e-6, `beat ${mid.beat}`);
});

test('lineAfter: the next line of a grid that is far enough ahead', () => {
  assert.equal(lineAfter(4.2, 1, 0.1), 5);
  assert.equal(lineAfter(4.95, 1, 0.1), 6, 'too near: the line after it');
  assert.equal(lineAfter(4, 1, 0.1), 5, 'a line that is just reached is too near as well');
  assert.equal(lineAfter(4.2, 4, 0.1), 8);
  assert.equal(lineAfter(7.95, 4, 0.1), 12);
});

// ---- the game's side: play, prepare, the mixer's answer ----

test('play: the conductor has the mixer dress a deck, and the song begins when the mixer has answered, not before', () => {
  const never = play((c) => c.handle({ type: 'play', track: A }), BAR, { answer: null });
  assert.deepEqual(never.posts, [{ type: 'dress', deck: 0, serial: 1, name: 'A' }]);
  assert.equal(never.notes.length, 0);
  assert.equal(never.peak(0, 0, BAR), 0);
  const { posts, notes, c } = play((c) => c.handle({ type: 'play', track: A }), BAR, { answer: 3 });
  const began = 77 + 2 * 128;                             // the answer came after the third block
  assert.deepEqual(posts, [{ type: 'dress', deck: 0, serial: 1, name: 'A' }, { type: 'switched', deck: 0, frame: began, beat: 0 }]);
  near(frames(notes, 0, 0), [0, 1, 2, 3].map((b) => began + b * BEAT), 'drums: the first beat on the first sample, no grid for the first start');
  // an answer for a piece that is gone, or given twice, changes nothing
  c.handle({ type: 'ready', deck: 0, serial: 1 }); c.handle({ type: 'ready', deck: 1, serial: 7 }); c.handle({ type: 'ready', deck: 5, serial: 1 });
  assert.equal(posts.length, 2);
});

test('play of another colour: it is put into the free deck, dressed, and blended in from the next beat', () => {
  const ask = BAR + 1.2 * BEAT;
  const run = (answer) => play(script([{ at: 0, msg: { type: 'play', track: A } }, { at: ask, msg: { type: 'play', track: B } }]), 4 * BAR, { answer });
  const { posts, readied } = run(2);
  assert.deepEqual(types(posts), ['dress 0', 'switched 0', 'dress 1', 'switched 1', 'idle 0']);
  const began = posts[1].frame, changed = posts[3].frame;
  assert.equal(posts[2].name, 'B');
  assert.ok(onBeat(changed, began) >= 0, `the change at ${changed} is no beat of the song begun at ${began}`);
  assert.equal(posts[3].beat, onBeat(changed, began));
  assert.ok(changed > readied[1].frame + 480 && changed <= readied[1].frame + 482 + BEAT + 1, 'the first beat that could be reached after the mixer answered');
  // a mixer that does not answer for the second colour: the first plays on, whole
  const stuck = run((m) => (m.name === 'A' ? 2 : null));
  assert.deepEqual(types(stuck.posts), ['dress 0', 'switched 0', 'dress 1']);
  assert.equal(frames(stuck.notes, 0, 1).length, 4, 'a note of the keys in each of four bars');
  assert.equal(stuck.notes.filter((n) => n.deck === 1).length, 0);
});

test('prepare puts the next colour into the free deck ahead of time; play then finds it dressed, and the change is on the next beat', () => {
  const early = BAR + 0.2 * BEAT, ask = 2 * BAR + 1.4 * BEAT;
  const { posts } = play(script([{ at: 0, msg: { type: 'play', track: A } }, { at: early, msg: { type: 'prepare', track: B } }, { at: early + 3000, msg: { type: 'prepare', track: B } }, { at: ask, msg: { type: 'play', track: B } }]), 5 * BAR);
  assert.deepEqual(types(posts), ['dress 0', 'switched 0', 'dress 1', 'switched 1', 'idle 0'], 'the colour is put in once');
  assert.equal(onBeat(posts[3].frame, posts[1].frame), 10, `the beat after the game asked: bar 3, beat 3 (the change was at ${posts[3].frame})`);
  // prepared and never asked for: nothing is heard of it, and the colour that plays is whole
  const only = play(script([{ at: 0, msg: { type: 'play', track: A } }, { at: early, msg: { type: 'prepare', track: B } }, { at: early + 5000, msg: { type: 'prepare', track: A } }]), 3 * BAR);
  assert.deepEqual(types(only.posts), ['dress 0', 'switched 0', 'dress 1'], 'the colour that plays is not prepared again');
  assert.equal(only.notes.filter((n) => n.deck === 1).length, 0);
  assert.equal(only.peak(1, 0, 3 * BAR), 0);
});

test('the last goal counts: the colour that plays as the goal takes a change back, a third colour replaces the second', () => {
  const ask = BAR + 1.2 * BEAT;
  const back = play(script([{ at: 0, msg: { type: 'play', track: A } }, { at: ask, msg: { type: 'play', track: B } }, { at: ask + 2000, msg: { type: 'play', track: A } }]), 3 * BAR);
  assert.deepEqual(types(back.posts), ['dress 0', 'switched 0', 'dress 1'], 'no change');
  assert.equal(back.notes.filter((n) => n.deck === 1).length, 0);
  // B is dressed and the change to it is on its way when the game asks for C: B never sounds. The
  // mixer takes its time over C, so the beat of that change passes while the deck is not dressed.
  const third = play(script([{ at: 0, msg: { type: 'play', track: A } }, { at: ask, msg: { type: 'play', track: B } }, { at: ask + 500, msg: { type: 'play', track: C } }]), 4 * BAR, { answer: (m) => (m.name === 'C' ? 110 : 2) });
  assert.deepEqual(third.posts.filter((p) => p.type === 'dress').map((p) => p.name), ['A', 'B', 'C']);
  assert.deepEqual(types(third.posts), ['dress 0', 'switched 0', 'dress 1', 'dress 1', 'switched 1', 'idle 0']);
  assert.ok(third.posts[4].frame >= third.readied[2].frame + 480, 'C began only after the mixer had dressed its deck');
  const began = third.posts[1].frame;
  near(frames(third.notes, 0, 0), drumsOfA(0, third.posts[4].frame + XFADE * BEAT - began + BEAT / 2).map((f) => f + began), 'the colour that plays loses no drum while the change waits');
});

test('a change asked for in the blend waits for its end: then the deck that faded takes the colour, and the change falls on a beat', () => {
  const ask = BAR + 1.2 * BEAT;
  // the game asks for C as soon as B has begun
  const { posts, peak, readied } = play(script([{ at: 0, msg: { type: 'play', track: A } }, { at: ask, msg: { type: 'play', track: B } }]), 6 * BAR, { react: (m) => (m.type === 'switched' && m.deck === 1 ? { type: 'play', track: C } : null) });
  assert.deepEqual(types(posts), ['dress 0', 'switched 0', 'dress 1', 'switched 1', 'idle 0', 'dress 0', 'switched 0', 'idle 1']);
  const first = posts[3].frame, idle = posts[4].frame, second = posts[6].frame;
  assert.ok(idle >= first + XFADE * BEAT, 'the blend is whole');
  assert.equal(posts[5].name, 'C');
  assert.ok(readied[2].frame > idle && second > readied[2].frame, 'C is put in after the blend, and begins after it is dressed');
  assert.ok(onBeat(second, posts[1].frame) >= 0, 'on a beat of the song');
  assert.ok(peak(0, second + XFADE * BEAT + 128, 6 * BAR) > 0.01 && peak(1, second + XFADE * BEAT + 128, 6 * BAR) === 0, 'C alone in the end');
});

test('stop: nothing is to sound. Every deck that held a piece reports idle, and play begins again with bar 1', () => {
  const stop = 2 * BAR + 0.5 * BEAT;
  const { posts, notes, c } = play(script([{ at: 0, msg: { type: 'play', track: A } }, { at: BAR, msg: { type: 'prepare', track: B } }, { at: stop, msg: { type: 'stop' } }, { at: stop + 1000, msg: { type: 'play', track: A } }]), 4 * BAR);
  assert.deepEqual(types(posts), ['dress 0', 'switched 0', 'dress 1', 'idle 1', 'dress 1', 'switched 1', 'idle 0']);
  const again = posts[5].frame;
  assert.ok(again < stop + 1000 + 128 + 2 * 128 + 1, 'it begins as soon as the mixer has answered, in the other deck, without waiting for a beat or for the fade');
  assert.equal(posts[5].beat, 0, 'from the first beat');
  assert.equal(frames(notes, 1, 1)[0], again, 'bar 1: the root of the first section');
  assert.equal(c.position().deck, 1);
});

// ---- many games at random ----

test('whatever the game asks and however late the mixer answers: changes fall on beats of the song, no colour sounds before its deck is dressed, and in the end the colour that was asked for plays alone', () => {
  const pieces = [A, B, C];
  for (let seed = 1; seed <= 40; seed++) {
    const r = makeRng(seed), int = (n) => Math.floor(rand(r) * n);
    const busy = 6 * BAR, total = busy + 4 * BAR;      // six bars of requests, then four to settle
    let goal = null, crowd = 0;
    const each = (done, posts) => {
      if (done > busy) return [];
      if (crowd > 0) crowd--; else if (rand(r) < 0.012) crowd = 1 + int(8); else return [];
      const k = int(9), p = pieces[int(3)];
      if (k < 5) { goal = p; return [{ type: 'play', track: p }]; }
      if (k < 8) return [{ type: 'prepare', track: p }];
      goal = null; posts.push({ type: 'stopped', deck: -1, frame: done }); return [{ type: 'stop' }];      // the test notes when it stopped the music
    };
    const { c, posts, notes, readied, peak } = play(() => {}, total, { answer: () => 1 + int(7), each });
    const what = (s) => `seed ${seed}: ${s} (${types(posts).join(', ')})`;
    const deck = [{ name: '', serial: 0 }, { name: '', serial: 0 }], spans = [[], []];
    let live = -1, song = -1;                            // the deck that plays; the frame of beat 0 of the song
    for (const p of posts) {
      if (p.type === 'stopped') { for (const s of spans) if (s.length && s[s.length - 1][1] === Infinity) s[s.length - 1][1] = p.frame + 128 + 482 + 2; live = -1; song = -1; continue; }
      const d = deck[p.deck];
      if (p.type === 'dress') { assert.ok(p.deck !== live, what('a deck that plays was dressed anew')); d.name = p.name; d.serial = p.serial; }
      if (p.type === 'idle') { d.name = ''; const s = spans[p.deck]; if (s.length && s[s.length - 1][1] === Infinity) s[s.length - 1][1] = p.frame + 2; }
      if (p.type !== 'switched') continue;
      assert.ok(readied.some((x) => x.deck === p.deck && x.serial === d.serial && x.frame <= p.frame), what(`deck ${p.deck} began at ${p.frame} before the mixer had dressed it for ${d.name}`));
      if (live >= 0) {
        assert.ok(onBeat(p.frame, song) === p.beat, what(`the change at ${p.frame} is not beat ${p.beat} of the song begun at ${song}`));
      } else { assert.equal(p.beat, 0, what('a first start begins the song')); song = p.frame; }
      live = p.deck;
      spans[live].push([p.frame, Infinity, d.name]);
    }
    for (const n of notes) {
      const span = spans[n.deck].find(([from, to]) => n.frame >= from - 1 && n.frame < to);
      assert.ok(span, what(`a note of deck ${n.deck} at ${n.frame} outside the times it played`));
    }
    const now = c.position();
    if (goal) {
      assert.ok(now.deck >= 0 && deck[now.deck].name === goal.name, what(`${goal.name} was asked for last, and deck ${now.deck} plays ${now.deck >= 0 ? deck[now.deck].name : 'nothing'}`));
      assert.equal(peak(1 - now.deck, total - BAR, total), 0, what('the other deck still sounds'));
      assert.ok(peak(now.deck, total - BAR, total) > 0.01, what('the colour is silent'));
    } else {
      assert.equal(now.deck, -1, what('nothing was to sound'));
      assert.equal(peak(0, total - BAR, total) + peak(1, total - BAR, total), 0, what('a deck still sounds'));
    }
  }
});
