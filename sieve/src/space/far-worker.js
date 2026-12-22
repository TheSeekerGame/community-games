// Finds the suns past the list, a tile at a time, off the main thread. In: [[bx, by], ...]. Out: one message a tile.
import { sift } from '../core/numbers.js';
onmessage = (e) => { for (const [bx, by] of e.data) { const T = sift(bx, by); postMessage(T, [T.n.buffer, T.t.buffer]); } };
