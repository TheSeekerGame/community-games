// A window with a frame: its name along the top, what it holds, the keys along the foot (frame.js draws both).
//   class Life extends Page { constructor(ui, d, keep) { super(ui, d, 'life', 'Life'); ... footing(ui, this.root, []); } }
//   super(ui, d, name, label, body, left, right)      name: a page of the book or a title; label: read out; body: more classes; left and right: theirs, or no halves at all with left = null
//   this.shelf(items, sel, [cell, across, down, high, off], { draw, label, onSelect, .. }, 'Nothing yet')      the grid in the left half; what is under
//        the hand is told on the right. At most so many across and down, or high on a phone held upright; off: what the frame takes of the height
//   this.told()       once everything is there: tells of the one that is chosen
// A page without a grid says itself what it keeps and how it moves.
import { el } from './dom.js';
import { BOOK, heading, pages } from './frame.js';
import { Grid } from './grid.js';

export class Page {
  constructor(ui, d, name, label, body = 'two', left = 'left', right = 'right') {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', label); this.top = heading(ui, r, name); if (BOOK.some((b) => b[0] === name)) this.page = pages(ui, name);
    this.body = el('div', `body ${body}`, r); if (left) { this.left = el('div', left, this.body); this.right = el('div', right, this.body); }
  }
  shelf(items, sel, [cell, across, down, high, off], how, empty) {
    const { W, H, tall } = this.ui, cols = tall ? Math.floor((W - 24) / cell) : Math.min(across, Math.floor((W * 0.5 - 24) / cell)), rows = tall ? high : Math.min(down, Math.floor((H - off) / cell));
    this.list = items; this.grid = new Grid(this.ui, this.left, { cols, rows, cell, items, sel, onSelect: (x) => this.show(x), ...how }); if (!items.length) el('p', 'empty', this.left, empty);
  }
  told() { if (this.list.length) this.grid.pick(this.grid.sel); }
  dark = (x, y) => 0.8 + 0.14 * Math.abs(x - 0.5) + 0.06 * Math.abs(y - 0.5);
  keep() { return this.grid?.sel; }
  move(d) { return this.grid ? this.grid.move(d) : false; }
}
