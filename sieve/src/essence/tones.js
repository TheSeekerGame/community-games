// The eight natures. An odd number leaves 1, 3, 5, ... 15 by sixteen; those eight remainders
// multiply among themselves and never leave the set. The same eight, as harmonics folded
// into one octave, are the game's scale. The player only ever meets their names.
import { hex } from '../core/color.js';

export const N = 8;
export const STILL = 0, TIDE = 1, EMBER = 2, HAZE = 3, GALE = 4, GLASS = 5, LOAM = 6, SPARK = 7;
export const HARMONIC = [1, 3, 5, 7, 9, 11, 13, 15];
export const RATIO = [1, 3 / 2, 5 / 4, 7 / 4, 9 / 8, 11 / 8, 13 / 8, 15 / 8];     // over the root, in one octave
export const NAME = ['Still', 'Tide', 'Ember', 'Haze', 'Gale', 'Glass', 'Loam', 'Spark'];          // for code: ids of pairs and what the companions' lines are filed under
export const SHOWN = ['Calm', 'Water', 'Fire', 'Fog', 'Wind', 'Ice', 'Plant', 'Lightning'];          // what a player reads, only where one must be named ("Needs Fire")
export const TINT_HEX = ['#C2C9C9', '#4F9AA0', '#CF7B5F', '#9D7BB0', '#B4C8D8', '#91CBDE', '#8AA05C', '#ABE3D9'];
export const TINT = TINT_HEX.map(hex);

export const toneOf = (odd) => ((odd % 16) - 1) >> 1;                 // an odd number's nature
// MUL[a][b]: what two natures make together
export const MUL = HARMONIC.map((a) => HARMONIC.map((b) => toneOf(a * b)));

// how much of a nature it takes: to see its veil and have its lesser gift; to have its greater
export const TOUCHED = 0.16, GIVEN = 0.36;
