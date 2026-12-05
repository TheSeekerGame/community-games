// The names of the game as patterns of modules, drawn in code.
// kinetic bounce is the main name: small letters, large on the title and on the loading
// screen. SEEKER stands above it, smaller and muted. The short form skB (small s, small k,
// capital B, always written exactly like this) is only for places with no room for the
// name: the icon is made from its pattern.
import { rect } from './fb.js';

export const LOGO = [
  '....#...##.',
  '....#...#.#',
  '###.#.#.#.#',
  '#...##..##.',
  '###.##..#.#',
  '..#.#.#.#.#',
  '###.#.#.##.',
];

// SEEKER in capitals of 3 by 5 modules.
export const WORD = [
  '###.###.###.#.#.###.##.',
  '#...#...#...#.#.#...#.#',
  '###.##..##..##..##..##.',
  '..#.#...#...#.#.#...#.#',
  '###.###.###.#.#.###.#.#',
];

// kinetic and bounce in small letters, one above the other with an empty row between. The
// letters are 3 modules wide (the i: 1) and 5 high, ascenders reach 2 higher. Both words
// are 23 modules wide, so the two lines stand flush. SEEKER has as many modules, but the
// title draws it at half the module: it sits centred above them.
export const NAME = [
  '#...#..........#..#....',
  '#..............#.......',
  '#.#.#.##..###.###.#.###',
  '##..#.#.#.#.#..#..#.#..',
  '##..#.#.#.###..#..#.#..',
  '#.#.#.#.#.#....#..#.#..',
  '#.#.#.#.#.###..##.#.###',
  '.......................',
  '#......................',
  '#......................',
  '###.###.#.#.##..###.###',
  '#.#.#.#.#.#.#.#.#...#.#',
  '#.#.#.#.#.#.#.#.#...###',
  '#.#.#.#.#.#.#.#.#...#..',
  '###.###.###.#.#.###.###',
];

function size(rows, module) { return [rows[0].length * module, rows.length * module]; }

function draw(fb, rows, x, y, module, color) {
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) {
    if (rows[j][i] === '#') rect(fb, x + i * module, y + j * module, module, module, color);
  }
}

export function wordSize(module) { return size(WORD, module); }
export function drawWord(fb, x, y, module, color) { draw(fb, WORD, x, y, module, color); }
export function nameSize(module) { return size(NAME, module); }
export function drawName(fb, x, y, module, color) { draw(fb, NAME, x, y, module, color); }
