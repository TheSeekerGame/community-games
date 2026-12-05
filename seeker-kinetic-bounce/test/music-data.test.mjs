// The pieces as data: how they are written, which stage plays which, and the rules of the
// soundtrack (spec §4 to §7, §9). problems() is the judge; the tests also show that it notices.
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { drums, line } from '../src/music/notation.js';
import { TRACKS, CATALOGUE, trackFor, byNumber, problems, identity, course, sectionSong, compile, levelOf, BARS, LOUDNESS, LOUD } from '../src/music/index.js';
import { THEME, HARMONY, leaping, lift } from '../src/music/tracks/theme.js';
import { SECTIONS } from '../src/music/tracks/song.js';
import { T } from '../src/tuning.js';
import { TRIMS } from '../src/music/trims.js';
import { HEARD } from '../src/music/heard.js';
import { trims } from '../tools/music-lab.mjs';
import { isHarmonicRate, tempoBpm, rootHz, indexValue } from '../vendor/seeker-audio/js/tuning.js';
import { effectDefaults } from '../vendor/seeker-audio/js/instruments.js';
import { biomeOf } from '../src/stages.js';

test('drums are written a sign per step: hits, accents, soft hits, chance', () => {
  const p = drums(4, { kick: 'X---|x-o-', hat: '--x?-|----' });
  assert.deepEqual(p, { rate: 4, length: 8, notes: [[0, 0, 1, 1, 1], [4, 0, 1, 0.8, 1], [6, 0, 1, 0.5, 1], [2, 3, 1, 0.8, 0.5]] });
  assert.throws(() => drums(4, { gong: 'x---' }), /no drum row "gong"/);
  assert.throws(() => drums(4, { kick: 'x---', hat: 'x--' }), /3 steps, the rows before it 4/);
  assert.throws(() => drums(4, { kick: 'x-y-' }), /"y" is no drum sign/);
  assert.throws(() => drums(4, { kick: '?x--' }), /needs a hit before it/);
});

test('a voice is written a token per step: rows, chords, holds, accents, soft notes, chance', () => {
  const p = line(2, '0 4! _ . | -2~ 0+2+4 _ 7?');
  assert.deepEqual(p, { rate: 2, length: 8, notes: [[0, 0, 1, 0.8, 1], [1, 4, 2, 1, 1], [4, -2, 1, 0.5, 1], [5, 0, 2, 0.8, 1], [5, 2, 2, 0.8, 1], [5, 4, 2, 0.8, 1], [7, 7, 1, 0.8, 0.5]] });
  assert.throws(() => line(4, '. _'), /nothing sounds/);
  assert.throws(() => line(4, '0 . _'), /step 2: nothing sounds/, 'a rest ends the note');
  assert.throws(() => line(4, '0 x'), /"x" is no note/);
});

test('every biome has its piece: stages 1 to 4 play pieces 1 to 4, and with the biome its piece comes round again', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 13].map(trackFor), [1, 2, 3, 4, 1, 2, 3, 4, 1, 1]);
  for (let stage = 1; stage <= 99; stage++) assert.equal(trackFor(stage), biomeOf(stage) + 1, `stage ${stage}`);
  assert.deepEqual(CATALOGUE.map((c) => c[0]), ['KINETIC DEEP', 'KINETIC TUNDRA', 'KINETIC ICE', 'KINETIC SURFACE']);
  assert.deepEqual(CATALOGUE.map((c) => c[1].join()), ['1,5', '1,5', '1,5', '1,5'], 'one tempo for every colour of the song');
  assert.equal(tempoBpm([1, 5]), 90);
  assert.equal((60 / 90) * T.TPS, T.BEAT, 'the song beats with the world');
});

test('every piece has its own number and title, and byNumber finds it', () => {
  assert.ok(TRACKS.length >= 1 && TRACKS.length <= 4);
  assert.equal(new Set(TRACKS.map((t) => t.number)).size, TRACKS.length);
  assert.equal(new Set(TRACKS.map((t) => t.name)).size, TRACKS.length);
  for (const t of TRACKS) assert.equal(byNumber(t.number), t);
  assert.equal(byNumber(0), null);
});

test('every piece keeps the rules of the soundtrack', () => {
  for (const t of TRACKS) assert.deepEqual(problems(t), []);
});

test('every section is a song of its piece, in the tuning and in its tempo', () => {
  for (const t of TRACKS) {
    assert.ok(isHarmonicRate(tempoBpm(t.tempo) / 60), `${t.name}: the beat is no rate of the tuning`);
    t.sections.forEach((sec, k) => {
      const song = sectionSong(t, k);
      assert.equal(song.name, `${t.name} ${sec.name}`);
      assert.deepEqual([song.space, song.master.volume], [t.room, LOUDNESS], 'the room of the colour, one loudness for every piece');
      for (const l of song.layers) for (const n of l.pattern.notes) {
        if (l.engine === 'drums') continue;
        for (const shift of song.harmony) assert.ok(isHarmonicRate(rootHz(song.root) * indexValue(song.palette, n[1] + (l.follow ? shift : 0) + l.octave * song.palette.length)), `${t.name} ${sec.name}, ${l.id}: a pitch outside the tuning`);
      }
    });
  }
});

test('what the conductor gets: plain data, sections of eight bars, no layer that waits for the multiplier', () => {
  for (const t of TRACKS) {
    const c = compile(t);
    assert.deepEqual(JSON.parse(JSON.stringify(c)), c, 'plain data');
    assert.equal(c.sections.length, t.sections.length);
    for (const s of c.sections) { assert.equal(s.bars, BARS); assert.equal(s.patterns.length, t.layers.length); }
    assert.ok(c.layers.every((l) => !('from' in l)));
    assert.deepEqual(c.layers.map((l) => l.drums), t.layers.map((l) => l.engine === 'drums'));
    assert.deepEqual(c.layers.map((l) => l.trim), TRIMS[t.name]);
    assert.equal(c.level, levelOf(t));
    assert.deepEqual(c.room, t.room);
  }
});

test('what the mixer gets: tempo, echo, and of every layer its level, place, sends, sidechain and effects, as they are written', () => {
  const t = structuredClone(TRACKS[0]);
  t.layers[1].fx = [{ type: 'pump', on: true, params: effectDefaults('pump') }];
  t.layers[2].fx = [{ type: 'drive', on: true, params: effectDefaults('drive') }, { type: 'chorus', on: false, params: effectDefaults('chorus') }];
  assert.deepEqual(problems(t), [], 'a piece may carry effects, also those that run in the worklet: the player ends them');
  const c = compile(t);
  assert.deepEqual(TRACKS.map((x) => compile(x).bpm), [90, 90, 90, 90]);
  assert.deepEqual(c.echo, t.echo);
  t.layers.forEach((l, i) => {
    const got = c.layers[i];
    assert.deepEqual([got.volume, got.pan, got.space, got.echo, got.sidechain], [l.volume ?? 0.75, l.pan || 0, l.space || 0, l.echo || 0, l.sidechain || 0], `layer ${l.id}`);
    assert.deepEqual(got.fx.map((f) => [f.type, f.on]), (l.fx || []).map((f) => [f.type, f.on]), `effects of layer ${l.id}`);
  });
  assert.deepEqual(c.layers[2].fx[0].params, effectDefaults('drive'));
});

test('every colour has a fixed level that brings it to the loudness the approved samples had', () => {
  assert.equal(LOUD, -11.2, 'KINETIC DEEP behind SEEKER\'s leveler, the loop measured in Chromium');
  for (const t of TRACKS) {
    assert.equal(typeof HEARD[t.name], 'number', `${t.name} was never measured: node tools/music.mjs render ${t.number}`);
    assert.ok(Math.abs(levelOf(t) - (LOUD - HEARD[t.name])) < 0.051, `${t.name}: level ${levelOf(t)} dB`);
    assert.ok(Math.abs(levelOf(t)) <= 12, `${t.name}: a level of ${levelOf(t)} dB`);
  }
  const levels = TRACKS.map(levelOf);
  assert.ok(Math.max(...levels) - Math.min(...levels) <= 3, `levels ${levels}: colours more than 3 dB apart are a matter for the colours, not for a level`);
  assert.equal(levelOf({ name: 'UNHEARD' }), 0, 'a piece that was never measured keeps its level');
  assert.deepEqual(Object.keys(HEARD).filter((name) => !TRACKS.some((t) => t.name === name)), [], 'no measurement of a piece that is gone');
});

test('the levels of the layers are those the balance of SEEKER measures now', () => {
  for (const t of TRACKS) {
    const now = trims(t), kept = TRIMS[t.name];
    assert.ok(kept && kept.length === now.length, `${t.name}: run node tools/music.mjs trims`);
    now.forEach((v, i) => assert.ok(Math.abs(v - kept[i]) <= 0.002, `${t.name}, layer ${t.layers[i].id}: ${kept[i]} is kept, ${v} is measured; run node tools/music.mjs trims`));
  }
});

test('every colour plays the song: the theme leaping in its first section, its own kit, the same notes as every other colour', () => {
  assert.deepEqual(TRACKS.map((t) => identity(t).kit), ['club', 'lofi', 'soft', 'tight']);
  assert.equal(THEME.notes.length, 43, 'the theme as the user accepted it');
  assert.deepEqual(HARMONY, [0, 0, -1, -1, 2, 2, 4, -1]);
  const theme = leaping(THEME, 1), sorted = (p) => ({ ...p, notes: p.notes.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]) });
  assert.equal(theme.notes.length, THEME.notes.length + THEME.notes.filter((n) => n[2] >= 2).length, 'every held note leaps');
  for (const t of TRACKS) {
    const song = sectionSong(t, 0), lead = song.layers.find((l) => l.id === t.lead);
    assert.deepEqual(lead.pattern, sorted(theme), `${t.name} plays another lead in its first section`);
    assert.deepEqual([song.harmony, lead.follow, lead.octave, t.lead], [HARMONY, false, 0, 'marimba']);
  }
  assert.deepEqual(course(TRACKS), []);
  assert.deepEqual(TRACKS.map((t) => t.swing), [0.6, 0.55, 0.6, 0.6]);
  assert.equal(TRACKS[0].name, 'KINETIC DEEP');
});

test('leaping and lift: a held note springs an octave on its second step, a little softer', () => {
  assert.deepEqual(leaping(line(2, '0 4! _ _ 2'), 1).notes, [[0, 0, 1, 0.8, 1], [1, 4, 1, 1, 1], [2, 10, 2, 0.7, 1], [4, 2, 1, 0.8, 1]]);
  assert.deepEqual(leaping(line(2, '6 _'), -1).notes, [[0, 6, 1, 0.8, 1], [1, 0, 1, 0.55, 1]]);
  assert.deepEqual(lift(line(2, '0 . 2'), 6).notes, [[0, 6, 1, 0.8, 1], [2, 8, 1, 0.8, 1]]);
});

// One drift at a time in a copy of a colour: course() must name each.
const DRIFTS = [
  ['another note', (t) => { const p = t.sections[2].parts.marimba; t.sections[2].parts.marimba = { ...p, notes: p.notes.map((n, i) => (i === 3 ? [n[0], n[1] + 1, n[2], n[3], n[4]] : n)) }; }, /section B: layer marimba plays other notes/],
  ['a part one colour has and another not', (t) => { t.sections[0].parts.glow = t.sections[1].parts.glow; }, /section A: layer glow plays other notes/],
  ['another harmony', (t) => { t.sections[1].harmony = [4, 4, 2, 2, -1, -1, 0, 4]; }, /section A2: another name or harmony/],
  ['another order of the layers', (t) => { t.layers.reverse(); }, /other layers or another order/],
  ['another tempo', (t) => { t.tempo = [3, 6]; }, /another tempo, root or palette/],
  ['another root', (t) => { t.root = 1; }, /another tempo, root or palette/],
  ['a section less', (t) => { t.sections.length = 3; }, /another number of sections/],
];

test('course() names whatever keeps two colours from running in step', () => {
  for (const [what, spoil, expected] of DRIFTS) {
    const t = structuredClone(TRACKS[1]);
    spoil(t);
    const found = course([TRACKS[0], t]);
    assert.ok(found.some((p) => expected.test(p)), `${what}: not named (${found.join('; ') || 'nothing found'})`);
  }
  assert.deepEqual(course([TRACKS[0], structuredClone(TRACKS[3])]), [], 'sound, mix, swing and room may differ');
});

// One fault at a time in a copy of the first piece: problems() must name each.
const lead = (t) => t.layers.find((l) => l.id === t.lead);
const leadPart = (t, k = 0) => t.sections[k].parts[t.lead];
const setLead = (t, f, k = 0) => { const p = leadPart(t, k); t.sections[k].parts[t.lead] = { ...p, notes: p.notes.map(f) }; };
const FAULTS = [
  ['a tempo outside the family', (t) => { t.tempo = [3, 6]; }, /tempo 3,6 is not of the family/],
  ['a palette without the Seeker pitches', (t) => { t.mood = 'golden'; }, /does not hold the six Seeker pitches/],
  ['a root that is no octave of 48 Hz', (t) => { t.root = 4; }, /root 4/],
  ['a title in small letters', (t) => { t.name = 'Kinetic'; }, /not in capitals/],
  ['a number above four', (t) => { t.number = 5; }, /number 5 is not 1 to 4/],
  ['the cloud', (t) => { t.layers[3].engine = 'cloud'; }, /the cloud is not used/],
  ['an unknown instrument', (t) => { t.layers[3].engine = 'harp'; }, /no instrument "harp"/],
  ['nine layers', (t) => { t.layers.push({ ...t.layers[3], id: 'a' }); }, /9 layers/],
  ['two layers of one name', (t) => { t.layers[3].id = 'bass'; }, /share a name/],
  ['a layer that waits for the multiplier', (t) => { t.layers[7].from = 3; }, /horn: the music does not change with the multiplier/],
  ['a layer from x1', (t) => { t.layers[0].from = 1; }, /drums: the music does not change with the multiplier/],
  ['a swing beyond its range', (t) => { t.swing = 0.75; }, /swing 0\.75 is not between 0\.5 and 0\.65/],
  ['a straight beat', (t) => { t.swing = 0; }, /swing 0 is not between/],
  ['no swing written', (t) => { delete t.swing; }, /swing undefined is not between/],
  ['a part for no layer', (t) => { t.sections[1].parts.solo = t.sections[1].parts.bass; }, /part "solo" is no layer/],
  ['a harmony of three bars', (t) => { t.sections[0].harmony = [0, 1, 2]; }, /harmony of 3 bars/],
  ['a pattern of three bars', (t) => { t.sections[0].parts.bass = { rate: 4, length: 48, notes: [[0, 0, 1, 0.8, 1]] }; }, /48 steps at 4 per beat do not fit/],
  ['a rate SEEKER does not have', (t) => { t.sections[0].parts.bass = { rate: 5, length: 20, notes: [[0, 0, 1, 0.8, 1]] }; }, /5 steps per beat/],
  ['a note twice', (t) => { const p = t.sections[0].parts.bass; t.sections[0].parts.bass = { ...p, notes: [...p.notes, p.notes[0]] }; }, /dropped notes/],
  ['a pattern longer than SEEKER plays', (t) => { t.sections[0].parts.bass = { rate: 4, length: 128, notes: [[100, 0, 1, 0.8, 1]] }; }, /dropped notes or steps/],
  ['a bass model that does not exist', (t) => { t.layers[1].params.model = 'tuba'; }, /"tuba" is no choice of model/],
  ['a setting the instrument does not have', (t) => { t.layers[1].params.wah = 0.5; }, /no setting "wah"/],
  ['an effect that does not exist', (t) => { t.layers[2].fx = [{ type: 'flanger', params: {} }]; }, /changed instrument, role or effects/],
  ['a lead that is no layer', (t) => { t.lead = 'solo'; }, /lead "solo" is no layer/],
  ['one section only', (t) => { t.sections.length = 1; }, /fewer than two sections/],
  ['a high voice on one pitch for a section', (t) => { t.sections[2].parts.glow = { rate: 2, length: 16, notes: Array.from({ length: 16 }, (_, s) => [s, 18, 1, 0.8, 1]) }; }, /a high voice on 1 pitch for the whole section/],
  ['a high voice on one pitch, written as a short loop', (t) => { t.sections[2].parts.glow = { rate: 2, length: 4, notes: [[0, 18, 1, 0.8, 1]] }; }, /a high voice on 1 pitch for the whole section/],
  ['three sections', (t) => { t.sections.length = 3; }, /3 sections; a piece has 4/],
  ['nine sections', (t) => { while (t.sections.length < 9) t.sections.push(t.sections[0]); }, /9 sections; a piece has 4/],
  ['the tempo of another piece', (t) => { t.tempo = [7, 7]; }, /piece 1 of the soundtrack is KINETIC DEEP at tempo 1,5/],
  ['the number of another piece', (t) => { t.number = 2; }, /piece 2 of the soundtrack is KINETIC TUNDRA at tempo 1,5/],
  ['a tempo that left the family', (t) => { t.tempo = [1, 4]; }, /tempo 1,4 is not of the family/],
  ['the theme without its leaps', (t) => { t.sections[0].parts[t.lead] = THEME; }, /first section does not carry the theme/],
  ['a changed theme', (t) => setLead(t, (n, i) => (i === 20 ? [n[0], n[1] + 2, n[2], n[3], n[4]] : n)), /first section does not carry the theme/],
  ['another lead in the first section', (t) => { t.sections[0].parts[t.lead] = leadPart(t, 2); }, /first section does not carry the theme/],
  ['another harmony under the theme', (t) => { t.sections[0].harmony = [0, 0, 4, 4, -1, -1, 2, 2]; }, /first section does not have the harmony of the theme/],
  ['the lead an octave higher', (t) => { lead(t).octave = 1; }, /lead must lie in the middle/],
  ['a lead that follows the harmony', (t) => { delete lead(t).follow; }, /lead must lie in the middle/],
  ['an octave SEEKER does not play', (t) => { t.layers[2].octave = 5; }, /octave 5 is written, SEEKER plays 3/],
  ['a level above the fader', (t) => { t.layers[1].volume = 1.6; }, /volume 1\.6 is written, SEEKER plays 1/],
  ['a level between the steps of the fader', (t) => { t.layers[2].volume = 0.338; }, /volume 0\.338 is written, SEEKER plays 0\.34/],
  ['a setting beyond its knob', (t) => { t.layers[1].params.cutoff = 1.8; }, /cutoff 1\.8 is written, SEEKER plays 1/],
  ['a row beyond the range', (t) => setLead(t, (n, i) => (i === 9 ? [n[0], 55, n[2], n[3], n[4]] : n), 1), /a note is written otherwise than SEEKER plays it/],
  ['a note beyond the end of its pattern', (t) => { const p = t.sections[0].parts.bass; t.sections[0].parts.bass = { ...p, notes: [...p.notes.slice(0, -1), [40, 9, 1, 0.8, 1]] }; }, /a note is written otherwise than SEEKER plays it/],
];

test('problems() names every fault that is built into a piece', () => {
  for (const [what, spoil, expected] of FAULTS) {
    const t = structuredClone(TRACKS[0]);
    spoil(t);
    const found = problems(t);
    assert.ok(found.some((p) => expected.test(p)), `${what}: not named (${found.join('; ') || 'no problem found'})`);
  }
});

test('the song as the user chose it: every part of every section, by its notes, rows and strokes', () => {
  // a change to song.js reaches every colour alike, so no rule that compares colours notices it:
  // this holds the song (the notes, the sum of their rows, the sum of loudness times length)
  const digest = SECTIONS.map((s) => `${s.name} ${Object.entries(s.parts).map(([k, p]) => `${k}:${p.notes.length}/${p.notes.reduce((a, n) => a + n[1], 0)}/${Math.round(p.notes.reduce((a, n) => a + n[3] * n[2], 0) * 100)}`).join(' ')}`);
  assert.deepEqual(digest, [
    'A drums:30/82/1180 bass:2/0/720 arp:8/20/640 hum:24/-9/4320 celesta:53/292/4165 marimba:53/292/4165 horn:11/47/960',
    'A2 drums:47/113/2025 bass:8/28/480 arp:12/36/960 hum:96/-36/7680 glow:6/3/1920 celesta:53/490/4165 marimba:53/490/4165 horn:11/43/960',
    'B drums:38/115/2010 bass:4/12/430 arp:32/80/2560 hum:24/0/1920 celesta:20/120/2640 marimba:48/274/3840',
    'C drums:47/113/2025 bass:8/28/480 arp:12/36/960 hum:96/-36/7680 glow:12/15/3840 celesta:55/537/4360 marimba:55/537/4360 horn:11/41/960',
  ]);
  assert.ok(TRACKS.every((t) => t.sections === SECTIONS), 'every colour plays these sections');
});

test('the sound of every colour as the user chose it: swing, room, echo and every layer', () => {
  // the colours were chosen by ear (round 25 of the listening samples); a change to their sound
  // is for the user to hear first, then this fingerprint is written anew
  const print = (t) => createHash('sha256').update(JSON.stringify({ swing: t.swing, room: t.room, echo: t.echo, layers: t.layers })).digest('hex').slice(0, 16);
  assert.deepEqual(TRACKS.map(print), ['773e68a36223e6c7', '0038ca3a027f7fd4', 'e999b8592d26a435', '4fe706f939e28e19']);
});
