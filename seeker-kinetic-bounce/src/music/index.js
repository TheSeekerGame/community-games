// The pieces of the soundtrack, and what the game, the tools and the tests need to know of them.
// A piece is written as sections of eight bars; every section is a song as SEEKER knows it.
import { cleanComposition } from '../../vendor/seeker-audio/js/state.js';
import { moodById } from '../../vendor/seeker-audio/js/moods.js';
import { INSTRUMENTS, instrumentDefaults } from '../../vendor/seeker-audio/js/instruments.js';
import { tempoBpm, indexValue, rootHz, STEP_RATES } from '../../vendor/seeker-audio/js/tuning.js';
import { biomeOf } from '../stages.js';
import { TRIMS } from './trims.js';
import { HEARD } from './heard.js';
import { THEME, HARMONY, leaping } from './tracks/theme.js';
import kinetic from './tracks/01-kinetic-deep.js';
import tundra from './tracks/02-kinetic-tundra.js';
import ice from './tracks/03-kinetic-ice.js';
import surface from './tracks/04-kinetic-surface.js';

export const TRACKS = [kinetic, tundra, ice, surface];

export const BARS = 8;                                    // bars of a section
export const ROOM = { size: 0.45, tone: 0.5 };            // the room of a piece that names none
export const LOUDNESS = 0.85;                             // SEEKER's master setting in the links into its studio
// How loud every colour is behind the master, in dB (gated, K-weighted): as KINETIC DEEP was in
// the samples the user chose, behind SEEKER's leveler at loudness 0.85, settled (the second time
// through, measured in Chromium; plan 34, task 3). The game's master has no leveler; the level of
// every colour brings it here.
export const LOUD = -11.2;
export const TEMPI = [[1, 5]];                            // 90 BPM: the beat of the game's world (T.BEAT)
export const MOODS = ['seeker', 'dusk'];                  // palettes that hold the six Seeker pitches
export const SEEKER_SIX = [1, 9, 19, 21, 3, 7];
// The four pieces of the soundtrack by number, one for each biome in the order of the biomes:
// title and tempo. Each is a colour of one song (spec of the soundtrack 2, §4).
export const CATALOGUE = [['KINETIC DEEP', [1, 5]], ['KINETIC TUNDRA', [1, 5]], ['KINETIC ICE', [1, 5]], ['KINETIC SURFACE', [1, 5]]];
export const SWING = [0.5, 0.65];                         // the range of the swing of a colour
const SILENCE = { rate: 4, length: 16, notes: [] };
const HIGH = 768;                                         // Hz: from here on a voice counts as high

// The number of the piece a stage plays, 1 to 4: every biome has its version of the theme, and
// with the biome its version comes round again.
export function trackFor(stage) { return biomeOf(stage) + 1; }

export function byNumber(n) { return TRACKS.find((t) => t.number === n) || null; }

// The fixed level of a piece, in dB: what brings it from its loudness at level 0 (HEARD) to LOUD.
// A piece that was never measured keeps its level.
export function levelOf(track) {
  return track.name in HEARD ? Math.round((LOUD - HEARD[track.name]) * 10) / 10 : 0;
}

// What the piece says of a section, before SEEKER has looked at it.
function rawSong(track, k) {
  const sec = track.sections[k], mood = moodById(track.mood);
  return {
    name: `${track.name} ${sec.name}`, style: track.style,
    palette: mood ? mood.harmonics : [], root: track.root, tempo: track.tempo, swing: track.swing || 0,
    harmony: sec.harmony,
    layers: track.layers.map((l, i) => ({
      id: l.id, role: l.role, color: i, engine: l.engine,
      params: { ...instrumentDefaults(l.engine), ...l.params },
      pattern: sec.parts[l.id] || SILENCE,
      follow: l.follow !== false, octave: l.octave || 0, gate: l.gate ?? 0.85,
      volume: l.volume ?? 0.75, pan: l.pan || 0, space: l.space || 0, echo: l.echo || 0, sidechain: l.sidechain || 0,
      fx: l.fx || [],
    })),
    space: track.room || ROOM, echo: track.echo, master: { volume: LOUDNESS },
  };
}

// A section as the song SEEKER plays: checked and put on its grids by SEEKER's own
// cleanComposition, so it is exactly what the link of the section opens in the studio.
export function sectionSong(track, k) { return cleanComposition(rawSong(track, k)); }

// What the conductor and the mixer need of a piece: plain data.
export function compile(track) {
  const songs = track.sections.map((_, k) => sectionSong(track, k)), first = songs[0], trims = TRIMS[track.name] || [];
  return {
    number: track.number, name: track.name, bpm: tempoBpm(first.tempo), level: levelOf(track), room: first.space,
    tempo: first.tempo, swing: first.swing, palette: first.palette, root: first.root, echo: first.echo,
    layers: first.layers.map((l, i) => ({
      engine: l.engine, params: l.params, follow: l.follow, octave: l.octave, gate: l.gate,
      drums: !!INSTRUMENTS[l.engine].drums,
      volume: l.volume, pan: l.pan, space: l.space, echo: l.echo, sidechain: l.sidechain, fx: l.fx, trim: trims[i] ?? 1,
    })),
    sections: songs.map((s) => ({ bars: BARS, harmony: s.harmony, patterns: s.layers.map((l) => l.pattern) })),
  };
}

// The frequency of a row of a layer, without the harmony.
function hz(song, l, row) { return rootHz(song.root) * indexValue(song.palette, row + l.octave * song.palette.length); }

// Everything that is wrong with a piece, as sentences. An empty list: the piece keeps the rules.
export function problems(track) {
  const out = [], say = (s) => out.push(`${track.name}: ${s}`);
  if (!/^[A-Z][A-Z ]*[A-Z]$/.test(track.name || '')) say('the title is not in capitals');
  if (!(Number.isInteger(track.number) && track.number >= 1 && track.number <= 4)) say(`number ${track.number} is not 1 to 4`);
  if (!TEMPI.some((t) => t[0] === track.tempo[0] && t[1] === track.tempo[1])) say(`tempo ${track.tempo} is not of the family`);
  if (!MOODS.includes(track.mood)) say(`mood "${track.mood}" does not hold the six Seeker pitches`);
  if (![0, 1, 2, 3].includes(track.root)) say(`root ${track.root} is no octave of 48 Hz`);
  const entry = CATALOGUE[track.number - 1];
  if (entry && (entry[0] !== track.name || entry[1].join() !== track.tempo.join())) say(`piece ${track.number} of the soundtrack is ${entry[0]} at tempo ${entry[1]}`);
  const ids = track.layers.map((l) => l.id);
  if (new Set(ids).size !== ids.length) say('two layers share a name');
  if (track.layers.length > 8) say(`${track.layers.length} layers, SEEKER plays eight`);
  for (const l of track.layers) {
    if (!INSTRUMENTS[l.engine]) say(`layer ${l.id}: no instrument "${l.engine}"`);
    if (l.engine === 'cloud') say(`layer ${l.id}: the cloud is not used`);
    if (l.from !== undefined) say(`layer ${l.id}: the music does not change with the multiplier (from ${l.from})`);
  }
  if (!(track.swing >= SWING[0] && track.swing <= SWING[1])) say(`swing ${track.swing} is not between ${SWING[0]} and ${SWING[1]}`);
  if (out.length) return out;
  if (!ids.includes(track.lead)) say(`the lead "${track.lead}" is no layer`);
  if (track.sections.length < 2) say('fewer than two sections');
  if (track.sections.length !== 4) say(`${track.sections.length} sections; a piece has 4`);
  // the first section carries the theme of the game, leaping, over the harmony it is written to,
  // in a lead that lies in the middle
  const lead = track.layers.find((l) => l.id === track.lead), opening = track.sections[0], theme = leaping(THEME, 1);
  if (lead && opening) {
    const part = opening.parts[track.lead], all = (list) => list.map((n) => n.join()).sort().join(' ');
    if (!part || part.rate !== theme.rate || part.length !== theme.length || all(part.notes) !== all(theme.notes)) say('the first section does not carry the theme in its lead');
    if (opening.harmony.join() !== HARMONY.join()) say('the first section does not have the harmony of the theme');
    if (lead.follow !== false || (lead.octave || 0) !== 0) say('the lead must lie in the middle (octave 0) and must not follow the harmony');
  }
  track.sections.forEach((sec, k) => {
    const where = `section ${sec.name}`;
    for (const id of Object.keys(sec.parts)) if (!ids.includes(id)) say(`${where}: part "${id}" is no layer`);
    if (!(sec.harmony.length >= 1 && BARS % sec.harmony.length === 0)) say(`${where}: a harmony of ${sec.harmony.length} bars does not fit ${BARS} bars`);
    const raw = rawSong(track, k), song = sectionSong(track, k);
    if (!SEEKER_SIX.every((h) => song.palette.includes(h))) say(`${where}: the palette lost a pitch`);
    if (song.tempo.join() !== raw.tempo.join() || song.root !== raw.root || song.harmony.join() !== raw.harmony.join()) say(`${where}: SEEKER changed tempo, root or harmony`);
    if (song.swing !== raw.swing || JSON.stringify(song.echo) !== JSON.stringify(raw.echo)) say(`${where}: swing or echo are written otherwise than SEEKER plays them`);
    raw.layers.forEach((l, i) => {
      const got = song.layers[i], p = l.pattern, what = `${where}, layer ${l.id}`;
      if (!STEP_RATES.includes(p.rate)) say(`${what}: ${p.rate} steps per beat is no rate of SEEKER`);
      else if ((BARS * 4 * p.rate) % p.length !== 0) say(`${what}: ${p.length} steps at ${p.rate} per beat do not fit ${BARS} bars`);
      if (!got || got.pattern.notes.length !== p.notes.length || got.pattern.length !== p.length) say(`${what}: SEEKER dropped notes or steps`);
      if (!got || got.fx.length !== l.fx.length || got.engine !== l.engine || got.role !== l.role) say(`${what}: SEEKER changed instrument, role or effects`);
      for (const [key, v] of Object.entries(track.layers[i].params || {})) {
        if (got && typeof v === 'string' && got.params[key] !== v) say(`${what}: "${v}" is no choice of ${key}`);
        if (got && !(key in got.params)) say(`${what}: the instrument has no setting "${key}"`);
      }
      // what is written must be what plays: SEEKER moves every number into its range and onto
      // its grid without a word (a setting of a knob by up to 2 %)
      if (got) {
        const w = track.layers[i], notes = (list) => list.map((n) => n.join()).sort().join(' ');
        for (const key of ['octave', 'gate', 'volume', 'pan', 'space', 'echo', 'sidechain']) if (w[key] !== undefined && got[key] !== w[key]) say(`${what}: ${key} ${w[key]} is written, SEEKER plays ${got[key]}`);
        for (const [key, v] of Object.entries(w.params || {})) if (typeof v === 'number' && key in got.params && Math.abs(got.params[key] - v) > 0.02 * Math.max(Math.abs(v), 0.05)) say(`${what}: ${key} ${v} is written, SEEKER plays ${got.params[key]}`);
        if (got.pattern.notes.length === p.notes.length && notes(got.pattern.notes) !== notes(p.notes)) say(`${what}: a note is written otherwise than SEEKER plays it`);
      }
      // a high voice never stays on one pitch for a whole section: that sounds like a signal.
      // What counts is what sounds in the eight bars, however short the loop is written. (For a
      // voice that follows the harmony the rows are counted as written.)
      if (got && !INSTRUMENTS[l.engine].drums && p.notes.length * ((BARS * 4 * p.rate) / p.length) >= 8) {
        const rows = new Set(p.notes.map((n) => n[1]));
        if (rows.size < 3 && [...rows].every((r) => hz(song, got, r) >= HIGH)) say(`${what}: a high voice on ${rows.size} pitch${rows.size > 1 ? 'es' : ''} for the whole section`);
      }
    });
  });
  return out;
}

// What makes the colours differ: no two may share a kit (as SEEKER plays it: a setting that is
// not written has its default).
export function identity(track) {
  const kit = sectionSong(track, 0).layers.find((l) => l.engine === 'drums');
  return { kit: kit ? kit.params.style : '' };
}

// Pattern as a key: what it plays, whatever order its notes are written in.
const key = (p) => (p ? `${p.rate}/${p.length}: ${p.notes.map((n) => n.join()).sort().join(' ')}` : 'silent');

// What keeps the colours of the song from running in step, as sentences; an empty list: they
// can take over from one another at any place (spec §5). Every colour is held against the first:
// the same layers in the same order, the same sections with the same harmonies and the same notes
// in every layer, the same tempo, root and palette. Only sound, mix, swing and room may differ.
export function course(tracks) {
  const out = [], a = tracks[0];
  for (const b of tracks.slice(1)) {
    const say = (s) => out.push(`${b.name}: ${s}`);
    if (b.layers.map((l) => l.id).join() !== a.layers.map((l) => l.id).join()) say('other layers or another order of them');
    if (b.tempo.join() !== a.tempo.join() || b.root !== a.root || b.mood !== a.mood) say('another tempo, root or palette');
    if (b.sections.length !== a.sections.length) { say('another number of sections'); continue; }
    b.sections.forEach((s, k) => {
      const o = a.sections[k];
      if (s.name !== o.name || s.harmony.join() !== o.harmony.join()) say(`section ${s.name}: another name or harmony than ${o.name}`);
      for (const id of new Set([...Object.keys(s.parts), ...Object.keys(o.parts)])) if (key(s.parts[id]) !== key(o.parts[id])) say(`section ${s.name}: layer ${id} plays other notes`);
    });
  }
  return out;
}
