// Every piece, note by note: what the conductor plays is what the piece writes. The song tells
// where each note begins and at which pitch (pushNote); the test works both out from the written
// sections: their patterns, their harmony, the palette and the root of the piece.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Conductor, PORTS, LAYERS, XFADE } from '../src/music/conductor.js';
import { TRACKS, compile, sectionSong, BARS } from '../src/music/index.js';
import { indexValue, rootHz, foldFrequency } from '../vendor/seeker-audio/js/tuning.js';

const SR = 48000;

// The notes a piece plays over `bars` bars with every layer: [{ layer, row, freq, frame }].
function played(track, bars) {
  const t = compile(track), frames = Math.round(((bars * 240) / t.bpm) * SR), notes = [];
  const c = new Conductor(SR);
  c.handle({ type: 'load', deck: 0, track: t });
  const song = c.decks[0].song, render = song.render.bind(song), preroll = song.prerollDrums.bind(song);
  let at = 0, pre = false;
  song.prerollDrums = (spb) => { pre = true; preroll(spb); pre = false; };
  song.render = (outs, m) => { song.at = at; render(outs, m); at += m; };
  // drums are rendered ahead and delayed back by the song's lookahead, except in the preroll
  song.pushNote = (index, l, row, freq, vel, offset) => notes.push({ layer: index, row, freq, frame: song.at + offset + (l.drums && !pre ? song.lookahead : 0) });
  c.handle({ type: 'switch', to: 0 });
  const outputs = Array.from({ length: 2 * PORTS }, (_, k) => (k % PORTS === LAYERS ? [new Float32Array(128)] : [new Float32Array(128), new Float32Array(128)]));
  for (let done = 0; done < frames; done += 128) c.render(outputs, 128);
  return notes.filter((n) => n.frame < frames - 600);
}

// The notes the piece writes for the same bars: [{ layer, row, freq, frame, sure }]; a note with a
// chance below 1 may fall or not.
function written(track, bars) {
  const t = compile(track), spb = (60 / t.bpm) * SR, frames = Math.round(bars * 4 * spb), notes = [];
  for (let bar = 0; bar < bars; bar++) {
    const inSection = bar % BARS, song = sectionSong(track, Math.floor(bar / BARS) % track.sections.length), n = song.palette.length;
    song.layers.forEach((l, layer) => {
      const p = l.pattern, perBar = 4 * p.rate, shift = l.follow ? song.harmony[inSection % song.harmony.length] : 0;
      // SEEKER's swing: every second step of a pattern in eighths, sixteenths or thirty-seconds
      // comes late, by the swing times half a step
      const late = [2, 4, 8].includes(p.rate) ? (song.swing * 0.5) / p.rate : 0;
      for (let s = 0; s < perBar; s++) for (const [step, row, , , chance] of p.notes) {
        if (step !== (inSection * perBar + s) % p.length) continue;
        const frame = Math.floor((bar * 4 + s / p.rate + (s % 2 ? late : 0)) * spb);
        const freq = l.engine === 'drums' ? 0 : foldFrequency(rootHz(song.root) * indexValue(song.palette, row + shift + l.octave * n));
        if (frame < frames - 600) notes.push({ layer, row, freq, frame, sure: chance === 1 });
      }
    });
  }
  return notes;
}

test('every piece plays what is written: each note of each section on its sample and at its pitch, through every change of section and the loop', () => {
  for (const track of TRACKS) {
    const bars = (track.sections.length + 1) * BARS, got = played(track, bars), want = written(track, bars);
    assert.ok(want.filter((n) => n.sure).length > 100 * track.sections.length, `${track.name}: ${want.length} notes are written`);
    const key = (n, d = 0) => `${n.layer}:${n.row}:${n.frame + d}`, pitch = new Map();
    for (const n of want) for (const d of [-1, 0, 1]) pitch.set(key(n, d), n.freq);
    const heard = new Set(got.map((n) => key(n)));
    for (const n of got) {
      assert.ok(pitch.has(key(n)), `${track.name}: layer ${n.layer} plays row ${n.row} at sample ${n.frame}, where nothing is written`);
      assert.ok(Math.abs(n.freq - pitch.get(key(n))) <= 1e-6 * (pitch.get(key(n)) + 1), `${track.name}: layer ${n.layer}, row ${n.row} at sample ${n.frame} sounds at ${n.freq} Hz, written is ${pitch.get(key(n))} Hz`);
    }
    for (const n of want) if (n.sure) assert.ok([-1, 0, 1].some((d) => heard.has(key(n, d))), `${track.name}: layer ${n.layer} does not play row ${n.row} at sample ${n.frame}`);
  }
});

test('the sections of a piece differ in what they play, and its harmony moves', () => {
  for (const track of TRACKS) {
    const songs = track.sections.map((_, k) => sectionSong(track, k));
    assert.ok(new Set(songs.map((s) => JSON.stringify(s.layers.map((l) => l.pattern)))).size >= 3, `${track.name}: fewer than three sections with patterns of their own`);
    assert.ok(songs.every((s) => new Set(s.harmony).size > 1), `${track.name}: a section whose harmony never moves`);
  }
});

// A change of colour wherever it falls: the melody runs on. Every note of the marimba the song
// writes sounds once, from the old colour before the change and from the new one from it on (in
// the blend both play it), on its sample and at its pitch: with the swing of the old colour up to
// the first bar line after the blend, with its own from there.
function change(from, to, beat) {
  const a = compile(from), b = compile(to), spb = (60 / a.bpm) * SR, notes = [];
  const c = new Conductor(SR);
  c.handle({ type: 'load', deck: 0, track: a });
  c.handle({ type: 'load', deck: 1, track: b });
  for (const k of [0, 1]) {
    const song = c.decks[k].song;
    let at = -1;
    const render = song.render.bind(song);
    song.render = (outs, m) => { if (at < 0) at = c.frame + c.pos; song.at = at; render(outs, m); at += m; };
    song.pushNote = (index, l, row, freq) => { if (index === 6) notes.push({ deck: k, row, freq, frame: song.at + notes.offset }); };
  }
  // the offset of a note inside a stretch: pushNote gets it last
  const push = (k) => { const song = c.decks[k].song, orig = song.pushNote; song.pushNote = (index, l, row, freq, vel, offset) => { notes.offset = offset; orig(index, l, row, freq); }; };
  push(0); push(1);
  c.handle({ type: 'script', items: [{ at: 0, msg: { type: 'switch', to: 0 } }, { at: Math.round((beat - 0.5) * spb), msg: { type: 'switch', to: 1 } }] });
  const total = Math.round((beat + XFADE + 12) * spb);
  const outputs = Array.from({ length: 2 * PORTS }, (_, k) => (k % PORTS === LAYERS ? [new Float32Array(128)] : [new Float32Array(128), new Float32Array(128)]));
  for (let done = 0; done < total; done += 128) c.render(outputs, 128);
  return { notes: notes.filter((n) => n.frame < total - 600), spb, total };
}

test('a change of colour at any place keeps the melody: in a phrase, in the breakdown, on the line of a section, where the song begins again', () => {
  const places = [[TRACKS[0], TRACKS[1], 37], [TRACKS[1], TRACKS[2], 75], [TRACKS[2], TRACKS[3], 96], [TRACKS[3], TRACKS[0], 128]];
  for (const [from, to, beat] of places) {
    const { notes, spb, total } = change(from, to, beat), at = beat * spb, own = Math.ceil((beat + XFADE) / 4) * 4 * spb;
    const bars = Math.ceil(total / (4 * spb)), mine = (track) => written(track, bars).filter((n) => n.layer === 6);
    // what is to sound: the old colour's timing up to its own bar line, the new colour's after it
    const want = [...mine(from).filter((n) => n.frame < own - 1), ...mine(to).filter((n) => n.frame >= own - 1)].filter((n) => n.frame < total - 600);
    const heard = notes.filter((n) => (n.deck === 0 ? n.frame < at - 1 : n.frame >= at - 1));
    const key = (n) => `${n.row}:${n.freq.toFixed(4)}`, what = `${from.name} to ${to.name} on beat ${beat}`;
    assert.equal(heard.length, want.filter((n) => n.sure).length, `${what}: ${heard.length} notes, ${want.length} written`);
    want.forEach((n, i) => {
      const h = heard.find((x) => Math.abs(x.frame - n.frame) <= 1 && key(x) === key(n));
      assert.ok(h, `${what}: the note on sample ${n.frame} (row ${n.row}) is missing`);
    });
    assert.ok(notes.some((n) => n.deck === 0 && n.frame >= at && n.frame < at + XFADE * spb), `${what}: in the blend the old colour still plays the melody`);
    assert.ok(!notes.some((n) => n.deck === 0 && n.frame >= at + XFADE * spb + 482), `${what}: after the blend it does not`);
  }
});
