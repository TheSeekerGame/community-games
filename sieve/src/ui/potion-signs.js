// Pictures of potions: what each does, 9 by 9, and the bottle it is in.
//   drawEffect(P, id, x, y, c)      effectMark(id, 9 | 18)      bottlePix(id) -> Pix 22 by 22, for a slot      bottleIcon(id)      inkOf(id)
//   Drunk: what is at work, at the left edge, each with its picture running out from the top; its words are said when it begins
import { Pix, canvas, FINE } from './pix.js';
import { shape, shapeOn } from './strokes.js';
import { piecePix } from './art.js';
import { drawElement, ELEMENT_INK } from './arms-signs.js';
import { fade } from './signs.js';
import { EFFECTS, gives } from '../craft/potion.js';
import { srgb } from './pix.js';
import { shift, toLab } from '../core/color.js';
import { clamp } from '../core/math.js';

const VOID = [7, 8, 12];
const SIGN = {
  fast: ['.......##', '......##.', '#....##..', '....##...', '##.##....', '..##.....', '###......', '.#.#.....', '#........'], cool: ['.#######.', '..#...#..', '..#####..', '...###...', '....#....', '...#.#...', '..#.#.#..', '..#####..', '.#######.'],
  echo: ['.........', '..#...#..', '...#...#.', '#...#...#', '##..##..#', '#...#...#', '...#...#.', '..#...#..', '.........'], prism: ['.......##', '.....##..', '...##....', '..#......', '####.####', '..#......', '...##....', '.....##..', '.......##'],
  run: ['.........', '.#..#....', '.##..##..', '..##..##.', '...##..##', '..##..##.', '.##..##..', '.#..#....', '.........'], skin: ['.#######.', '##.....##', '#.##.##.#', '#.##.##.#', '#.......#', '#.#####.#', '##.###.##', '.##...##.', '...###...'],
  drain: ['....#....', '....#....', '...###...', '..#####..', '.#######.', '.###.###.', '.##...##.', '.###.###.', '..#####..'], shade: ['..#####..', '.#######.', '.#..#..#.', '.#..#..#.', '.#######.', '.#######.', '.#######.', '.##.#.##.', '.#..#..#.'],
  giant: ['...###...', '...###...', '.#######.', '#.#####.#', '#.#####.#', '..#####..', '..##.##..', '..##.##..', '.###.###.'], slow: ['..#####..', '.#..#..#.', '#...#...#', '#...#...#', '#...###.#', '#.......#', '#.......#', '.#.....#.', '..#####..'],
  cut: ['..#####..', '.#..#..#.', '#...#...#', '#..###..#', '####.####', '#..###..#', '#...#...#', '.#..#..#.', '..#####..'], swim: ['.........', '.##...##.', '#..#.#..#', '....#....', '.##...##.', '#..#.#..#', '....#....', '.##...##.', '#..###..#'],
  leap: ['....#....', '...###...', '..#####..', '.#######.', '...###...', '...###...', '.........', '.#######.', '.#######.'], trail: ['.........', '...###...', '...###...', '...###...', '...####..', '...######', '.########', '.########', '.........'],
  far: ['..#####..', '.#.....#.', '#..###..#', '..#...#..', '....#....', '...###...', '....#....', '....#....', '...###...'],
};
const light = (c) => srgb(shift(c, { l: Math.max(0, 0.74 - toLab(c)[0]), c: 1.3 })), inks = {};
export const inkOf = (id) => inks[id] || (inks[id] = ELEMENT_INK[id] || light(EFFECTS[id].tint));
export function drawEffect(P, id, x, y, c = inkOf(id), halo = true) {
  if (ELEMENT_INK[id]) return drawElement(P, id, x, y, { c, halo }); if (FINE.on) return shape(P, id, x, y, 9, c, { halo }); const R = SIGN[id]; if (!R) return P; const on = (i, j) => R[j]?.[i] === '#';
  if (halo) for (let j = -1; j <= 9; j++) for (let i = -1; i <= 9; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) P.set(x + i, y + j, VOID, 0.75); for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (on(i, j)) P.set(x + i, y + j, c); return P;
}
export function effectMark(id, k = 1) { const P = drawEffect(new Pix(9), id, 0, 0, inkOf(id), false), c = (k > 1 ? P.big(k) : P).canvas(); c.classList.add('mark'); return c; }
const pics = new Map(); FINE.look(() => pics.clear()); const ROWS = [[8, 13], [8, 13], [9, 12], [9, 12], [9, 12], [7, 14], [5, 16], [4, 17], [3, 18], [3, 18], [2, 19], [2, 19], [2, 19], [2, 19], [2, 19], [2, 19], [3, 18], [3, 18], [4, 17], [5, 16]];
export function bottlePix(id) {
  if (pics.has(id)) return pics.get(id); { const Q = piecePix({ kind: 'bottle', seed: 1, tint: EFFECTS[id].tint, name: id }, 22); if (Q) { drawEffect(Q, id, 7, 10.6, [252, 252, 247], true); pics.set(id, Q); return Q; } } const P = new Pix(22), c = srgb(EFFECTS[id].tint), G = [206, 222, 230]; ROWS.forEach(([a, b], j) => { const y = j + 1; for (let x = a; x <= b; x++) { const rim = x === a || x === b || j === 0 || j === ROWS.length - 1; if (rim) P.set(x, y, G, x === b ? 0.6 : 0.95); else if (j < 2) P.set(x, y, [120, 92, 66]); else if (j < 6) P.set(x, y, G, 0.18); else { const k = (j === 6 ? 1.25 : 0.55 + 0.25 * (1 - (x - a) / (b - a))); P.set(x, y, c.map((v) => Math.min(255, v * k + 8))); } } });
  drawEffect(P, id, 6, 9, [250, 250, 244]); pics.set(id, P); return P;
}
export const bottleIcon = (id) => { const c = bottlePix(id).canvas(); c.classList.add('mark'); return c; };

export class Drunk {
  constructor(hud) { this.root = document.createElement('div'); this.root.className = 'drunk'; hud.root.append(this.root); this.rows = [0, 1].map(() => { const e = document.createElement('div'), cv = canvas(11), w = document.createElement('span'); e.append(cv, w); this.root.append(e); return { e, cv, w, P: new Pix(11), Q: new Pix(11), k: '', id: null }; }); }
  update(t, L, calm) {
    const n = L?.length || 0; fade(this.root, n > 0); if (!n) return;
    for (let i = 0; i < 2; i++) { const o = this.rows[i], p = L[i]; o.e.hidden = !p; if (!p) { o.k = ''; continue; } const left = clamp(p.left / p.secs, 0, 1), low = p.left < 4 && !calm && Math.floor(t * 3) % 2 === 1, s = Math.ceil(p.left), told = p.secs - p.left < 5, k = `${p.id}${p.k}|${Math.round(left * 9)}|${low}|${s < 100 ? s : Math.ceil(s / 60) * 60}|${told}`; if (k === o.k) continue; o.k = k;
      const P = o.P.clear(), c = inkOf(p.id), Q = drawEffect(o.Q.clear(), p.id, 1, 1, c, false), cut = 1 + Math.round(9 * (1 - left)); if (FINE.on) { shape(P, p.id, 1, 1, 9, [104, 114, 130], { halo: true }); P.vec((g) => { g.beginPath(); g.rect(0, 1 + 9 * (1 - left), 11, 11); g.clip(); shapeOn(g, p.id, 1, 1, 9, low ? [250, 250, 244] : c); }); P.into(o.cv); o.w.textContent = told ? gives(p.id, p.k, p.rich) : s < 100 ? `${s} s` : `${Math.ceil(s / 60)} min`; continue; } drawEffect(P, p.id, 1, 1, [82, 90, 104]); for (let y = cut; y < 10; y++) for (let x = 1; x < 10; x++) if (Q.has(x, y)) P.set(x, y, low ? [250, 250, 244] : c); P.into(o.cv); o.w.textContent = told ? gives(p.id, p.k, p.rich) : s < 100 ? `${s} s` : `${Math.ceil(s / 60)} min`; }
  }
}
