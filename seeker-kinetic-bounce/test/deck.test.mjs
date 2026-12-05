// A deck: SEEKER's song that can begin anywhere in a piece (src/music/deck.js). Begun at a beat,
// it plays from there exactly what a song begun at the first beat plays there: every note on the
// same sample (counted from beat 0) and at the same pitch, the drums too, whose first stretch is
// rendered ahead into their delay (spec of the soundtrack 2, §5.6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Deck } from '../src/music/deck.js';
import { instrumentDefaults } from '../vendor/seeker-audio/js/instruments.js';

const SR = 48000, BEAT = 16000;      // 180 BPM
const layer = (engine, over = {}, pattern) => ({ engine, params: { ...instrumentDefaults(engine), ...over }, pattern, follow: true, octave: 0, gate: 0.4, active: true });
const PATTERNS = [
  { rate: 4, length: 16, notes: [[0, 0, 1, 1, 1], [4, 0, 1, 1, 1], [8, 0, 1, 1, 1], [11, 3, 1, 1, 1], [12, 0, 1, 1, 1]] },      // kick, a hat on a swung sixteenth
  { rate: 2, length: 16, notes: [[0, 0, 1, 1, 1], [3, 2, 1, 1, 1], [5, 4, 2, 1, 1], [9, 1, 1, 1, 1], [14, 5, 1, 1, 1]] },      // keys, swung eighths, over two bars
  { rate: 3, length: 12, notes: [[0, 0, 1, 1, 1], [2, 6, 1, 1, 1], [7, 4, 1, 1, 1]] },                                           // a bass in triplets
];

// The notes a song plays from `from` (a beat) for `beats` beats: [{ layer, row, freq, frame }],
// the frame counted from beat 0 of the piece.
function notes(from, beats) {
  const song = new Deck(SR, {}), out = [];
  song.handle({ type: 'tuning', palette: [1, 9, 19, 21, 3, 7], root: 2 });
  song.handle({ type: 'tempo', tempo: [1, 4], swing: 0.6 });
  song.handle({ type: 'harmony', shifts: [0, -1, 2, 4] });
  ['drums', 'keys', 'bass'].forEach((engine, k) => song.handle({ type: 'layer', index: k, layer: layer(engine, engine === 'drums' ? { style: 'club' } : {}, PATTERNS[k]) }));
  let at = 0, pre = false;
  const render = song.render.bind(song), preroll = song.prerollDrums.bind(song);
  song.prerollDrums = (spb) => { pre = true; preroll(spb); pre = false; };
  song.render = (outs, m) => { song.at = at; render(outs, m); at += m; };
  song.pushNote = (index, l, row, freq, vel, offset) => out.push({ layer: index, row, freq, frame: from * BEAT + song.at + offset + (l.drums && !pre ? song.lookahead : 0) });
  if (from === 0) song.handle({ type: 'play' }); else song.playFrom(from);
  const outputs = Array.from({ length: 9 }, (_, k) => (k === 8 ? [new Float32Array(128)] : [new Float32Array(128), new Float32Array(128)]));
  for (let done = 0; done < beats * BEAT; done += 128) song.render(outputs, 128);
  return out.filter((n) => n.frame < (from + beats) * BEAT - 600);
}

test('a deck begun at a beat plays from there what a song begun at the first beat plays: every note on its sample, at its pitch', () => {
  const whole = notes(0, 30);
  // to the sample: a note on a beat may lie a sample before it in one and on it in the other
  const what = (n) => `${n.layer}:${n.row}:${n.freq.toFixed(6)}`;
  for (const from of [3, 8, 13, 22]) {
    const want = whole.filter((n) => n.frame >= from * BEAT - 1), got = notes(from, 30 - from);
    assert.ok(want.length > 20, `${want.length} notes after beat ${from}`);
    assert.deepEqual(got.map(what), want.map(what), `begun at beat ${from}: the same notes in the same order`);
    got.forEach((n, i) => assert.ok(Math.abs(n.frame - want[i].frame) <= 1, `begun at beat ${from}: note ${i} at ${n.frame}, from the first beat at ${want[i].frame}`));
    assert.ok(got.some((n) => n.layer === 0 && Math.abs(n.frame - from * BEAT) <= 1), `the drum on beat ${from} itself sounds, on its sample`);
  }
});

test('a deck begun at the first beat is SEEKER\'s song begun with play', () => {
  const song = new Deck(SR, {});
  song.playFrom(0);
  assert.deepEqual([song.ctx.beat, song.ctx.playing, song.preroll], [0, true, true]);
  song.playFrom(12);
  assert.deepEqual([song.ctx.beat, song.ctx.playing, song.preroll], [12, true, true]);
});
