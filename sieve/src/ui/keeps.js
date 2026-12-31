// The page of keepsakes in the book: six sets of four, what a whole set does, and those still missing as shadows.
// ui.open('keeps', { kept: [ids], here: set id | null })
import { el } from './dom.js';
import { footing } from './frame.js';
import { Page } from './page.js';
import { Pix, canvas } from './pix.js';
import { piecePix } from './art.js';
import { cap } from './text.js';
import { SETS, KEEPSAKES } from '../craft/finds.js';

export function keepIcon(k, on = true, big = 2) { const c = canvas(9 * big + 2), P = new Pix(9 * big + 2), ink = (x, y) => (on ? (y + x) % 5 < 2 ? [255, 206, 150] : [232, 164, 98] : [52, 56, 64]); const Q = piecePix({ kind: 'keepsake', seed: 1, name: k.id, form: k.form, tint: on ? [0.62, 0.36, 0.14] : [0.07, 0.08, 0.1] }, 9 * big + 2, on ? null : { dull: 0.7 }); if (Q) return Q.canvas(); k.rows.forEach((r, y) => [...r].forEach((q, x) => { if (q === '#') for (let i = 0; i < big; i++) for (let j = 0; j < big; j++) P.set(1 + x * big + i, 1 + y * big + j, ink(x, y)); })); P.into(c); return c; }
export class Keeps extends Page {
  constructor(ui, d) {
    super(ui, d, 'keeps', 'Collection', 'keeps', null);
    for (const s of SETS) { const L = KEEPSAKES.filter((k) => k.set === s.id), n = L.filter((k) => d.kept.includes(k.id)).length, b = el('div', `kset ${n === 4 ? 'whole' : ''}`, this.body); el('h3', '', b, `${s.name} ${n}/4`); const w = el('div', 'krow', b); for (const k of L) { const on = d.kept.includes(k.id), q = el('div', `kthing ${on ? '' : 'none'}`, w); q.append(keepIcon(k, on)); el('i', '', q, on ? cap(k.name) : ''); q.setAttribute('aria-label', on ? k.name : 'not found yet'); } el('p', '', b, s.says); if (d.here === s.id && n < 4) el('p', 'soft', b, 'You can find it on this world, near ruins'); }
    footing(ui, this.root, []);
  }
  dark = () => 0.88;
}
