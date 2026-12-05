// KINETIC, the theme of the game: eight bars in eighths, written to HARMONY (i, bVII, bIII, V in
// the steps of the Seeker palette). The song plays it leaping (leaping below) on a marimba in its
// first section, unchanged otherwise; every colour of the song plays the same notes.
import { line } from '../notation.js';

export const HARMONY = [0, 0, -1, -1, 2, 2, 4, -1];

export const THEME = line(2, `
  0 4 5! _ 4 . 2 4 | 5 _ 4 2 0 . . .
  -1 3 5! _ 3 . 1 3 | 5 _ 3 1 -1 . . 4
  6 _ 4 6 8! _ 6 4 | 8 _ 6 4 2 . 4 6
  4 6 8! _ 6 4 . 8 | 5 _ 3 5 4! _ . .`);

// The turn: the theme with other ends to its phrases, for the last section.
export const TURN = line(2, `
  0 4 5! _ 4 . 2 4 | 5 _ 4 2 0 . 4 5
  -1 3 5! _ 3 . 1 3 | 5 _ 3 1 -1 . . 4
  6 _ 4 6 8! _ 6 4 | 8 _ 10 8 6 . 4 6
  4 6 8! _ 6 4 . 10 | 9! _ 7 5 4! _ . .`);

// The bridge: the harmony turns round (V, bIII, bVII, i, V).
export const BRIDGE = [4, 4, 2, 2, -1, -1, 0, 4];

// A pattern moved by a number of rows of the palette (6 is an octave in a palette of six).
export const lift = (p, rows) => ({ ...p, notes: p.notes.map((n) => [n[0], n[1] + rows, n[2], n[3], n[4]]) });

// A leaping line: every held note is struck, and on its second step springs an octave, up
// (dir 1) or down (dir -1), a little softer (70 % of the stroke, on a grid of 0.05).
export function leaping(p, dir) {
  const notes = [];
  for (const [s, r, len, v, c] of p.notes) {
    if (len >= 2) notes.push([s, r, 1, v, c], [s + 1, r + 6 * dir, len - 1, Math.round(v * 0.7 * 20) / 20, c]);
    else notes.push([s, r, len, v, c]);
  }
  return { ...p, notes };
}
