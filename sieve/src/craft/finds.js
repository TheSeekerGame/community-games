// The rare things of a world, beside what grows and lies everywhere: rich veins, fallen stars, pearls, and keepsakes of those who lived
// here. Pure, and the same for everybody; ruins/finds.js draws them, game/hunt.js lets one take them.
//   keyOfFind(id) nameOfFind(id)      back from the id of a thing: its key, and what it is called
//   matterOf(key) -> spec      a matter as the cutter knows it (role, band, loot, props, name): VEINS, 'star', 'pearl', 'black'
//   findItem(key, n) -> n of it, as one carries it
//   KEEPSAKES                  [{ id, name, set, rows (a 9x9 picture), form }]      SETS [{ id, name, perk, says }]      four of each set
//   setOf(world)               which set is found on it      nextOf(world, have) -> keepsake | null      always one that is still missing
//   perks(have) -> { meal, cut, pace, scan, swim, far }      multipliers, 1 without the set
//   lengthOf(spec, r) -> cm    a fish: how long this one is; now and then a big one
import { hash2, hashStr } from '../core/hash.js';
import { colorWord } from '../core/color.js';

const chord = (t) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i === t ? 1 : 0)), P = (hard, light, springy, live, clear) => ({ hard, light, springy, live, clear });
// key: what its id comes from, and what the rest of the game calls it. It never changes; the name may
const make = (key, name, role, props, glow, o) => { const id = hashStr(`find ${key}`) >>> 0; return { id, seed: id, name, role, veil: -1, chord: chord(o.tone), tone: o.tone, size: o.size || 1.6, props, colors: { a: glow, b: glow, body: glow, bark: [0.03, 0.03, 0.04], glow }, ...(o.ore ? { ore: true } : {}), band: o.band, loot: o.loot, find: true }; };
export const VEINS = ['deep iron', 'storm ore', 'ice quartz'];
const M = {
  'deep iron': make('deep iron', 'Blue Iron', 'stone', P(5, 0, 1, 2, 0), [0.32, 0.42, 0.62], { tone: 0, ore: true, band: 4, loot: 4, size: 2.4 }),
  'storm ore': make('storm ore', 'Orange Iron', 'stone', P(4, 1, 1, 5, 0), [0.95, 0.5, 0.12], { tone: 7, ore: true, band: 4, loot: 4, size: 2.4 }),
  'ice quartz': make('ice quartz', 'Ice Crystal', 'crystal', P(4, 1, 0, 3, 5), [0.3, 0.75, 0.85], { tone: 5, band: 4, loot: 4, size: 2.4 }),
  star: make('sky iron', 'Star Iron', 'stone', P(5, 1, 2, 4, 0), [1, 0.62, 0.28], { tone: 2, ore: true, band: 2, loot: 6, size: 1.4 }),
  pearl: make('pearl', 'Pearl', 'crystal', P(2, 3, 1, 1, 5), [0.85, 0.82, 0.72], { tone: 1, band: 0, loot: 1, size: 0.3 }),
  black: make('black pearl', 'Black Pearl', 'crystal', P(3, 3, 1, 5, 5), [0.28, 0.24, 0.42], { tone: 7, band: 0, loot: 1, size: 0.3 }),
};
// the matters of the higher levels (craft/grades.js): each asks for a cutter of its own number
export const GRADES = { 5: 'blue garnet', 6: 'black opal', 7: 'brine crystal', 8: 'abyss iron', 9: 'red iridium', 10: 'star opal', 11: 'dark iridium', 12: 'violet diamond' };
[['blue garnet', 'Blue Diamond', 'crystal', P(5, 1, 0, 2, 3), [0.12, 0.3, 1], 0], ['black opal', 'Green Diamond', 'crystal', P(3, 3, 1, 5, 5), [0.42, 0.95, 0.72], 5], ['brine crystal', 'Sea Diamond', 'crystal', P(4, 4, 1, 4, 5), [0.6, 1, 0.92], 1], ['abyss iron', 'Sea Iron', 'stone', P(5, 1, 4, 3, 0), [0.1, 0.55, 0.62], 1, true], ['red iridium', 'Red Iron', 'stone', P(5, 2, 5, 3, 0), [1, 0.12, 0.1], 2, true], ['star opal', 'Yellow Diamond', 'crystal', P(4, 5, 2, 5, 5), [1, 0.86, 0.5], 7], ['dark iridium', 'Purple Iron', 'stone', P(5, 3, 3, 5, 1), [0.5, 0.2, 1], 6, true], ['violet diamond', 'Purple Diamond', 'crystal', P(5, 5, 3, 5, 5), [0.85, 0.3, 1], 5]].forEach(([key, name, role, props, glow, tone, ore], i) => { M[key] = Object.assign(make(key, name, role, props, glow, { tone, ore, band: 5 + i, loot: 4, size: 2.4 }), { grade: 5 + i }); });
export const matterOf = (k) => M[k];
export const findItem = (k, n = 1) => { const m = M[k]; return { uid: m.id, kind: m.role === 'crystal' ? 'crystal' : 'metal', seed: m.id, species: m.id, chord: m.chord, depth: 1, tone: m.tone, veil: -1, from: null, count: n, tint: m.colors.glow, colors: m.colors, props: { ...m.props }, find: true, ...(m.grade ? { grade: m.grade } : {}), name: m.name }; };      // some of it, as one carries it
const KEY = new Map(Object.entries(M).map(([k, m]) => [m.id, k])), MADE = new Map(Object.values(M).map((m) => [m.id, m.name]));
export const keyOfFind = (id) => KEY.get(id) || '', nameOfFind = (id) => MADE.get(id) || '';
const BY_ID = new Map(Object.values(M).filter((m) => m.grade).map((m) => [m.id, m.grade])); for (const k of VEINS) BY_ID.set(M[k].id, 4);
export const gradeOf = (x) => x?.grade || BY_ID.get(x?.species ?? x?.id ?? x?.seed) || 0;
// the fruit of the strange tree of one world: the best there is to brew with (craft/potion.js), by its level
const FIRSTS = ['ember', 'hollow', 'salt', 'iron', 'milk', 'night', 'lantern', 'bitter', 'glass', 'thorn', 'silver', 'honey'], LASTS = ['fig', 'plum', 'pod', 'gourd', 'berry', 'pear', 'lantern', 'bell'], grown = new Map();
export function strange(seed, grade) {
  let s = grown.get(seed); if (s) return s; const h = (i) => hash2(seed, 0x57a0 + i), k = h(0) % 5, v = [1, 1, 1, 1, 1].map((_, i) => (i === k ? 5 : 1 + h(i + 2) % 3)), a = FIRSTS[h(8) % 12], b = LASTS[h(9) % 8], hue = (h(10) % 360) / 60, f = (n) => { const q = (n + hue) % 6; return 0.12 + 0.88 * Math.max(0, Math.min(1, q < 1 ? q : q < 3 ? 1 : q < 4 ? 4 - q : 0)); }, tint = [f(0), f(4), f(2)]; s = make(`${a} ${b === a ? 'pod' : b}`, `${colorWord(tint)} Fruit`, 'fungus', P(...v), tint, { tone: h(11) % 8, band: grade, loot: 2, size: 5 }); s.id = s.seed = hash2(s.id, seed) >>> 0; s.grade = grade; grown.set(seed, s); return s;
}
export const DEEP = 14;                                            // from this depth on the pearls are black ones
export const LAYERS = 3;                                           // how often a rich vein can be cut

export const SETS = [
  { id: 'table', name: 'Table', perk: 'meal', by: 1.5, says: 'Potions last 50% longer' }, { id: 'work', name: 'Work', perk: 'cut', by: 1.25, says: 'You cut 25% faster' }, { id: 'play', name: 'Play', perk: 'pace', by: 1.12, says: 'You walk and run 12% faster' },
  { id: 'music', name: 'Music', perk: 'scan', by: 1.6, says: 'You scan animals 60% faster' }, { id: 'sea', name: 'Sea', perk: 'swim', by: 1.3, says: 'You swim 30% faster' }, { id: 'sky', name: 'Sky', perk: 'far', by: 1.4, says: 'Your scanner reaches 40% farther' },
];
// form: a profile turned on a wheel [[radius, height] ..] in the shape's own units, or a list of boxes [x, y, z, w, h, d]
const PLAIN = { hammer: 'small hammer', 'jug': 'pot', 'compasses': 'compass', 'top': 'spinning top', 'marble': 'glass ball', 'small horse': 'toy horse', 'float': 'fishing float', 'spyglass': 'telescope', 'weather vane': 'wind arrow', 'star dial': 'star clock' };      // what those are called whose first names nobody knew. Their ids stay
const K = [
  ['table', 'cup', ['.........', '.#####...', '.#...###.', '.#...#.#.', '.#...###.', '.#...#...', '..###....', '.........', '.#####...'], [[0.05, 0], [0.09, 0.02], [0.11, 0.2], [0.1, 0.2], [0.08, 0.04], [0, 0.03]]],
  ['table', 'spoon', ['......##.', '.....#..#', '.....#..#', '......##.', '.....#...', '....#....', '...#.....', '..#......', '.#.......'], { b: [[0, 0.02, 0, 0.03, 0.02, 0.26], [0, 0.025, 0.17, 0.1, 0.03, 0.1]] }],
  ['table', 'bowl', ['.........', '.........', '#########', '#.......#', '#.......#', '.#.....#.', '..#####..', '...###...', '.........'], [[0.05, 0], [0.07, 0.02], [0.17, 0.12], [0.155, 0.12], [0.05, 0.035], [0, 0.03]]],
  ['table', 'jug', ['..####...', '...#..##.', '..#...#.#', '.#.....##', '.#.....#.', '.#.....#.', '..#...#..', '..#####..', '.........'], [[0.07, 0], [0.13, 0.08], [0.12, 0.17], [0.05, 0.24], [0.06, 0.3], [0.045, 0.3], [0, 0.2]]],
  ['work', 'saw', ['.......##', '......#.#', '.....#..#', '....#..#.', '...#..#..', '..#..#...', '.#.##....', '####.....', '##.......'], { b: [[0, 0.02, 0.05, 0.1, 0.012, 0.32], [0, 0.03, -0.16, 0.08, 0.04, 0.1]] }],
  ['work', 'hammer', ['.#######.', '.#######.', '.###.###.', '....#....', '....#....', '....#....', '....#....', '....#....', '....#....'], { b: [[0, 0.03, 0, 0.035, 0.035, 0.34], [0, 0.05, 0.16, 0.2, 0.08, 0.08]] }],
  ['work', 'key', ['..###....', '.#...#...', '.#...#...', '.#...#...', '..###....', '...#.....', '...###...', '...#.....', '...###...'], { b: [[0, 0.015, 0, 0.03, 0.02, 0.24], [0.04, 0.015, 0.09, 0.07, 0.02, 0.025], [0, 0.015, -0.14, 0.12, 0.02, 0.1]] }],
  ['work', 'compasses', ['....#....', '...###...', '...#.#...', '..#...#..', '..#...#..', '.#.....#.', '.#.....#.', '#.......#', '#.......#'], { b: [[-0.05, 0.02, 0, 0.025, 0.025, 0.3], [0.05, 0.02, 0, 0.025, 0.025, 0.3], [0, 0.03, 0.15, 0.13, 0.04, 0.04]] }],
  ['play', 'top', ['....#....', '....#....', '.#######.', '#########', '.#######.', '..#####..', '...###...', '....#....', '....#....'], [[0.005, 0], [0.03, 0.05], [0.13, 0.13], [0.12, 0.17], [0.02, 0.18], [0.015, 0.26], [0, 0.26]]],
  ['play', 'toy boat', ['....#....', '....##...', '....###..', '....####.', '....#....', '#########', '.#######.', '..#####..', '.........'], { b: [[0, 0.04, 0, 0.12, 0.07, 0.3], [0, 0.16, 0, 0.014, 0.2, 0.014], [0, 0.17, 0.05, 0.008, 0.14, 0.1]] }],
  ['play', 'marble', ['.........', '..#####..', '.#.....#.', '#..##...#', '#.#.....#', '#.......#', '.#.....#.', '..#####..', '.........'], [[0, 0], [0.05, 0.015], [0.075, 0.075], [0.05, 0.135], [0, 0.15]]],
  ['play', 'small horse', ['.##......', '####.....', '..##....#', '..######.', '..######.', '..######.', '..#....#.', '..#....#.', '..#....#.'], { b: [[0, 0.15, 0, 0.08, 0.09, 0.22], [0, 0.24, 0.13, 0.05, 0.13, 0.06], [0, 0.29, 0.17, 0.05, 0.05, 0.1], [0, 0.05, 0.08, 0.07, 0.11, 0.03], [0, 0.05, -0.08, 0.07, 0.11, 0.03]] }],
  ['music', 'bell', ['....#....', '...###...', '..#...#..', '..#...#..', '..#...#..', '.#.....#.', '#########', '....#....', '.........'], [[0.12, 0], [0.1, 0.03], [0.075, 0.12], [0.05, 0.17], [0.015, 0.18], [0.015, 0.22], [0, 0.22]]],
  ['music', 'flute', ['.......##', '......##.', '.....#.#.', '....##...', '...#.#...', '..##.....', '.#.#.....', '##.......', '.........'], { b: [[0, 0.025, 0, 0.04, 0.04, 0.4], [0, 0.05, 0.06, 0.018, 0.012, 0.018], [0, 0.05, 0, 0.018, 0.012, 0.018], [0, 0.05, -0.06, 0.018, 0.012, 0.018]] }],
  ['music', 'drum', ['#.......#', '.#.....#.', '.........', '#########', '#.#.#.#.#', '##.#.#.##', '#.#.#.#.#', '#########', '.........'], [[0.12, 0], [0.13, 0.01], [0.12, 0.08], [0.13, 0.17], [0.12, 0.18], [0, 0.175]]],
  ['music', 'music box', ['.........', '#######..', '#.....#..', '#.###.#.#', '#.#.#.###', '#.###.#..', '#.....#..', '#######..', '.........'], { b: [[0, 0.06, 0, 0.2, 0.12, 0.15], [0.13, 0.07, 0, 0.06, 0.014, 0.014], [0.16, 0.09, 0, 0.014, 0.05, 0.014]] }],
  ['sea', 'float', ['....#....', '...###...', '..#####..', '.#######.', '.........', '.#######.', '..#####..', '...###...', '....#....'], [[0, 0], [0.07, 0.03], [0.1, 0.1], [0.07, 0.17], [0.015, 0.2], [0.015, 0.25], [0, 0.25]]],
  ['sea', 'hook', ['..##.....', '..##.....', '...#.....', '...#.....', '...#...#.', '...#..##.', '...#...#.', '...#...#.', '....###..'], { b: [[0, 0.02, 0, 0.025, 0.025, 0.28], [0.05, 0.02, -0.14, 0.1, 0.025, 0.025], [0.1, 0.02, -0.09, 0.025, 0.025, 0.1]] }],
  ['sea', 'horn', ['.....####', '....#...#', '...#....#', '...#...#.', '..#...#..', '..#..#...', '.#.##....', '.##......', '#........'], [[0.02, 0], [0.03, 0.05], [0.04, 0.14], [0.08, 0.24], [0.13, 0.3], [0.11, 0.3], [0, 0.18]]],
  ['sea', 'anchor', ['...###...', '...#.#...', '...###...', '.#######.', '....#....', '....#....', '#...#...#', '##..#..##', '.#######.'], { b: [[0, 0.02, 0, 0.03, 0.03, 0.3], [0, 0.02, 0.09, 0.16, 0.025, 0.025], [0, 0.02, -0.15, 0.24, 0.03, 0.04]] }],
  ['sky', 'kite', ['....#....', '...###...', '..##.##..', '.##...##.', '..##.##..', '...###...', '....#....', '...#.....', '....##...'], { b: [[0, 0.02, 0.03, 0.2, 0.008, 0.2], [0, 0.03, 0, 0.012, 0.012, 0.34], [0, 0.03, 0.05, 0.26, 0.012, 0.012]] }],
  ['sky', 'spyglass', ['.......##', '......###', '.....###.', '....###..', '...##....', '..##.....', '.##......', '##.......', '.........'], [[0.05, 0], [0.05, 0.12], [0.04, 0.12], [0.04, 0.22], [0.03, 0.22], [0.03, 0.32], [0, 0.32]]],
  ['sky', 'weather vane', ['....#....', '....##...', '#########', '....##...', '....#....', '.#..#..#.', '..#####..', '....#....', '...###...'], { b: [[0, 0.01, 0, 0.14, 0.02, 0.14], [0, 0.14, 0, 0.016, 0.26, 0.016], [0, 0.27, 0.02, 0.014, 0.03, 0.3], [0, 0.27, 0.16, 0.014, 0.1, 0.06]] }],
  ['sky', 'star dial', ['..#####..', '.#..#..#.', '#...#...#', '#...#...#', '#...##..#', '#.....#.#', '#.......#', '.#.....#.', '..#####..'], [[0.13, 0], [0.15, 0.015], [0.13, 0.03], [0.11, 0.022], [0.02, 0.025], [0.015, 0.06], [0, 0.06]]],
];
export const KEEPSAKES = K.map(([set, name, rows, form]) => ({ id: name.replace(' ', '-'), name: PLAIN[name] || name, set, rows, form }));
export const setOf = (w) => SETS[hash2(w.seed, 0x4b1d) % SETS.length];
export const nextOf = (w, have) => KEEPSAKES.filter((k) => k.set === setOf(w).id).find((k) => !have.includes(k.id)) || null;
export const whole = (have) => SETS.filter((s) => KEEPSAKES.every((k) => k.set !== s.id || have.includes(k.id)));
export function perks(have) { const o = { meal: 1, cut: 1, pace: 1, scan: 1, swim: 1, far: 1 }; for (const s of whole(have || [])) o[s.perk] = s.by; return o; }
export const lengthOf = (spec, r) => Math.max(4, Math.round((spec.size || 0.5) * 100 * (r.next() < 0.1 ? r.range(1.35, 1.8) : r.range(0.75, 1.2))));
