// The song: its four sections and every note of them. All four colours of the song (one for each
// biome) play exactly these notes, so a colour can take over from another at the same place in
// the song (spec §5). What differs between the colours is their sound: tracks/01 to 04.
//
// 90 BPM, rocking (the swung eighths fall near the triplet). A: the quiet entry, the marimba
// plays the theme leaping in the middle octave. A2: from 0:21 the full drive, the theme an octave
// higher, the glow of a choir in its last two bars. B: the breakdown, bass and melody alone, then
// a build-up. C: the drive again with the turn of the theme and a longer glow. After C comes A.
import { drums, line } from '../notation.js';
import { THEME, TURN, HARMONY, BRIDGE, lift, leaping } from './theme.js';

// --- writing helpers ------------------------------------------------------------------------------
const bars8 = (...b) => line(2, b.join(' | '));
const REST8 = '. . . . . . . .';
const beat6 = (rows) => drums(6, Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.join('')])));
// chords of the harmony, one figure per bar (rows of the palette, set by hand to stay low)
const voiced = (rate, figs, bars) => line(rate, bars.map((b) => figs[b]).join(' | '));
const AT_HOME = ['i', 'i', 'VII', 'VII', 'III', 'III', 'V', 'VII'];
const AT_BRIDGE = ['V', 'V', 'III', 'III', 'VII', 'VII', 'i', 'V'];
const PAD_FIG = { i: '-2+0+2 _ _ _', VII: '-3+-1+1 _ _ _', III: '-2+0+2 _ _ _', V: '-2+0+2 _ _ _' };
const HUM_FIG = { i: '0+2+4 _ _ _', VII: '-1+1+3 _ _ _', III: '0+2+4 _ _ _', V: '-2+0+2 _ _ _' };
const STAB_FIG = { i: '-2+0+2', VII: '-3+-1+1', III: '-2+0+2', V: '-2+0+2' };
const stab = (b) => `. ${STAB_FIG[b]} . ${STAB_FIG[b]} . ${STAB_FIG[b]} . ${STAB_FIG[b]}`;
// the choir struck on the swung "and" of every beat; someStabs only in the bars named
const stabs = (bars) => line(2, bars.map(stab).join(' | '));
const someStabs = (bars, on) => line(2, bars.map((b, i) => (on.includes(i) ? stab(b) : REST8)).join(' | '));
// a voice only in the bars named (the others rest)
const someBars = (rate, figs, bars, on) => line(rate, bars.map((b, i) => (on.includes(i) ? figs[b] : '. . . .')).join(' | '));
// every note at one loudness
const softer = (p, vel) => ({ ...p, notes: p.notes.map((n) => [n[0], n[1], n[2], vel, n[4]]) });
const plain = (p) => softer(p, 0.8);
// every note softer by a factor (on a grid of 0.05, never below 0.05)
const scaled = (v, f) => Math.max(0.05, Math.round(v * f * 20) / 20);
const softer2 = (p, f) => ({ ...p, notes: p.notes.map((n) => [n[0], n[1], n[2], scaled(n[3], f), n[4]]) });
// the drums for small speakers too: snare and clap much softer, the hats lighter
const LIGHTER = { 1: 0.2, 2: 0.25, 3: 0.6, 4: 0.45 };          // snare, clap, hat, open hat
const light = (p) => ({ ...p, notes: p.notes.map((n) => [n[0], n[1], n[2], scaled(n[3], LIGHTER[n[1]] ?? 1), n[4]]) });
// the snare roll of a build-up played on the toms
const rollOnToms = (p) => ({ ...p, notes: p.notes.map((n) => (n[1] === 1 ? [n[0], 5, n[2], n[3], n[4]] : n)) });
// the octave on the swung "and" of the galloping bass, struck softly
const pickups = (p, vel) => ({ ...p, notes: p.notes.map((n) => (n[1] === 6 ? [n[0], n[1], n[2], vel, n[4]] : n)) });
// the first `from` bars of one pattern, the rest of another
const joinBars = (a, b, from) => ({ ...a, notes: [...a.notes.filter((n) => n[0] < from * 8).map((n) => [n[0], n[1], Math.min(n[2], from * 8 - n[0]), n[3], n[4]]), ...b.notes.filter((n) => n[0] >= from * 8)] });

// --- drums, in triplets (6 steps a beat); the breakdown's in swung eighths -------------------------
const ENTRY6 = beat6({
  kick:  ['X-----', '------', 'x-----', '------', 'X-----', '------', 'x-----', '------'],
  tom:   ['------', '------', '------', '------', '------', '------', '------', '--o-o-'],
  hat:   ['o-o-o-', 'o-o-o-', 'o-o-o-', 'o-o-o-', 'o-o-o-', 'o-o-o-', 'o-o-o-', 'o-o-o-'],
});
const FULL6 = beat6({
  kick:  ['X-----', 'x-----', 'x-----', 'x-----', 'X-----', 'x-----', 'x-----', 'x---x-'],
  clap:  ['------', 'X-----', '------', 'X-----', '------', 'X-----', '------', 'X-----'],
  snare: ['------', 'o-----', '------', 'o-----', '------', 'o-----', '------', 'o---o-'],
  hat:   ['o-o-x-', 'o-o-x-', 'o-o-x-', 'o-o-x-', 'o-o-x-', 'o-o-x-', 'o-o-x-', 'o-o-x-'],
  open:  ['------', '------', '------', '----x-', '------', '------', '------', '------'],
  block: ['------', '----o-', '------', '------', '------', '----o-', '------', '-o--o-'],
});
const BREAK = drums(2, {
  kick:  '--------|--------|--------|--------|X-------|X-------|X---x---|X---x-x-',
  hat:   '--------|--------|--------|--------|o-o-o-o-|o-o-o-o-|o-o-o-o-|oooooooo',
  tom:   '--------|--------|--------|--------|--------|--------|--o-o-x-|--------',
  snare: '--------|--------|--------|--------|--------|--------|--------|oooxxxXX',
});

// --- bass and arpeggio (both follow the harmony) -----------------------------------------------------
const HAND_BASS = line(4, '0! _ _ _ . . . . 0 _ _ _ . . . .');
// the bass gallops: root on the beat, its octave on the swung "and"; the fifth on four
const GALLOP = line(3, '0! . 6 0 . 6 0! . 6 4 . 6');
const BREAK_BASS = line(3, '0! _ _ . . 6 0 _ _ . . 6');
const ENTRY_ARP = line(2, '0 2 4 6 4 2 0 2');
// a rolling arpeggio in triplets, low
const ROLL = line(3, '0 2 4 6 4 2 0 2 4 6 4 2');
const BREAK_ARP = line(2, `. . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . .
  0 2 4 6 4 2 0 2 | 0 2 4 6 4 2 0 2 | 0 2 4 6 4 2 0 2 | 0 2 4 6 4 2 0 2`);

// --- the breakdown's melody: broken chords and long notes, from bar 7 octaves bouncing up ---------
const sparkleArp = bars8('0 . 4 . 6 . 8 .', '10 . 8 . 6 . 4 .', '2 . 4 . 6 . 8 .', '10 . 8 . 6 . 4 .', '-1 1 3 5 7 5 3 1', '3 5 7 9 11 9 7 5', '0 2 4 6 8 6 4 2', '4 6 8 10 12 10 8 6');
const sparkleSong = bars8(REST8, REST8, REST8, REST8, '5! _ _ _ 3 _ _ _', '7 _ _ _ 5 _ _ _', '6! _ _ _ 4 _ _ _', '8! _ _ _ 10 _ _ _');
const pulseLine = bars8('4 4 . 4 6 . 4 .', '4 4 . 4 8! _ . .', '2 2 . 2 4 . 2 .', '2 2 . 2 6! _ . .', '3 3 . 3 5 . 3 .', '3 3 . 3 7! _ . .', '0 6 0 6 2 8 2 8', '4 10 4 10 6 12 8 14');
const pulseAnswer = bars8(REST8, '. . . . . . 14 12', REST8, '. . . . . . 12 10', REST8, '. . . . . . 11 9', '0 6 0 6 2 8 2 8', '4 10 4 10 6 12 8 14');

// --- the answers of the horn at the ends of the phrases, in the background --------------------------
const ANSWER_THEME = bars8(REST8, '. . . . 4 6! 5 4', REST8, '. . . . 3 5! 3 .', REST8, '. . . . . 8! _ .', REST8, '. . . . . 5! 3 1');
// where the melody has risen, the third answer lower (it sits under the melody and the glow)
const ANSWER_THEME_HIGH = bars8(REST8, '. . . . 4 6! 5 4', REST8, '. . . . 3 5! 3 .', REST8, '. . . . . 4! _ .', REST8, '. . . . . 5! 3 1');
// the last section answers in the same way; only the very last answer ends a step lower
const ANSWER_LAST = bars8(REST8, '. . . . 4 6 5 4', REST8, '. . . . 3 5 3 .', REST8, '. . . . . 4 _ .', REST8, '. . . . . 5 3 -1');

// The layer that carries the melody.
export const LEAD = 'marimba';

export const SECTIONS = [
  { name: 'A', harmony: HARMONY, parts: {
    drums: light(ENTRY6), bass: HAND_BASS, arp: ENTRY_ARP, hum: softer(voiced(1, PAD_FIG, AT_HOME), 0.45),
    celesta: leaping(THEME, 1), marimba: leaping(THEME, 1), horn: plain(ANSWER_THEME) } },
  { name: 'A2', harmony: HARMONY, parts: {
    drums: light(FULL6), bass: pickups(GALLOP, 0.3), arp: ROLL, hum: stabs(AT_HOME), glow: someBars(1, HUM_FIG, AT_HOME, [6, 7]),
    celesta: leaping(lift(THEME, 6), -1), marimba: leaping(lift(THEME, 6), -1), horn: plain(ANSWER_THEME_HIGH) } },
  { name: 'B', harmony: BRIDGE, parts: {
    drums: light(rollOnToms(BREAK)), bass: softer2(BREAK_BASS, 0.6), arp: BREAK_ARP, hum: someStabs(AT_BRIDGE, [6, 7]),
    celesta: joinBars(sparkleSong, pulseAnswer, 6), marimba: joinBars(sparkleArp, pulseLine, 6) } },
  { name: 'C', harmony: HARMONY, parts: {
    drums: light(FULL6), bass: pickups(GALLOP, 0.3), arp: ROLL, hum: stabs(AT_HOME), glow: someBars(1, HUM_FIG, AT_HOME, [4, 5, 6, 7]),
    celesta: leaping(lift(TURN, 6), -1), marimba: leaping(lift(TURN, 6), -1), horn: ANSWER_LAST } },
];
