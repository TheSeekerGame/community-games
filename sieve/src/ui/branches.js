// The modules of one part of a weapon, as a tree (craft/tree.js): the ability at its root, a + wherever something can go, and beneath it everything one has. The figure beside it does at once what the tree says. A room of the page of the weapons (ui/forge.js), which owns the weapon, the figure and the keys
//   const B = new Branches(forge)      B.draw()      B.leave()      B.out() takes out what is chosen      B.trial: the tree with what is pointed at in it, or null
//   `here`: the path one works at, a + or a module      `ghost`: the module that is pointed at
import { el, button } from './dom.js';
import { enough } from '../craft/heaps.js';
import * as T from '../craft/trio.js';
import { MODS, at, ends, first, isPrism, size } from '../craft/tree.js';
import { card } from '../craft/weapon.js';

const NS = 'http://www.w3.org/2000/svg', IDS = Object.keys(MODS), cap = (s) => s[0].toUpperCase() + s.slice(1), same = (a, b) => !!a && !!b && a.join() === b.join();
export class Branches {
  constructor(forge) {
    this.f = forge; this.here = null; this.ghost = null; this.nodes = new Map(); this.met = new Set(); const p = forge.page_; this.box = el('div', 'wtree', p); this.in = el('div', 'wtin', this.box); this.svg = document.createElementNS(NS, 'svg'); this.in.append(this.svg); this.head = el('div', 'whead', p); this.said = el('div', 'wsays', p); this.said.setAttribute('role', 'status'); this.shelf = el('div', 'wshelf', p);
  }
  get S() { return this.f.S; } get place() { return this.f.at; } get tree() { return this.f.w.tree[this.place]; } get room() { return T.room(this.S, this.f.w.trio[this.place]); }
  get trial() { const p = this.spot; return this.ghost && p ? T.planted(this.S, this.place, p, this.ghost) : null; }
  // where the pointed one is shown: where one works, or, if all is full, in place of the last
  get spot() { if (this.here) return this.here; let p = [], q = this.tree; if (!q) return null; for (let i; (i = q.kids.findIndex(Boolean)) >= 0; q = q.kids[i]) p = [...p, i]; return p; }
  leave() { this.here = this.ghost = null; for (const b of this.nodes.values()) b.remove(); this.nodes.clear(); this.svg.replaceChildren(); }
  // where the next one goes, if nobody has said: the first + there is room for
  _next() { const t = this.tree, free = size(t) < this.room; if (this.here && (at(t, this.here) || (free && ends(t).some((p) => same(p, this.here))))) return; this.here = free ? ends(t)[0] : null; }
  draw() { this._next(); this._head(); this._tree(); this._says(); this._shelf(); }
  root() { const w = this.f.w, id = w.trio[this.place], p = T.part(id); return p.sent ? [cap(T.named(w, 'top')), p.el || { needle: 'needle', bolt: 'bolt', wave: 'wave', disc: 'disc', mine: 'mine', rain: 'rain' }[p.sent] || 'ball'] : this.place === 'top' ? ['Attack', 'hit'] : this.place === 'mid' ? [card(p.cards[0]).name, p.cards[0]] : ['Every third hit', p.cards.at(-1) || 'hit']; }
  _head() {
    const E = this.head, f = this.f, id = f.w.trio[this.place], n = size(this.tree), P = T.price(this.S, id, f.d.have), poor = !enough(P); E.replaceChildren(); const b = button(E, 'do bk', null, () => f.close()); f.hint('Q', b); b.append('Back'); const t = el('div', '', E); el('h2', '', t, T.part(id).name); el('span', 'cnt', t, `Modules ${n}/${this.room}`);
    if (this.room >= T.MOST) return; const r = el('div', 'rw', E); f.cost(P, r); const g = button(r, `go ${poor ? 'lack' : ''}`, null, () => f.raise(id)); if (!poor) f.hint('X', g); g.append('Upgrade: +1 module');
  }
  // what the part does by itself is said too, where the tree does not say it: of a bottom, and of a legendary one
  _says() { const f = this.f, w = f.shown, id = w.trio[this.place], p = T.part(id), L = T.treeSays(w, this.place), E = this.said, own = !L.length || (this.place === 'low' && p.cards.length) || p.power; E.replaceChildren(); for (const l of own ? [T.says(id, w.trio), ...L] : L) el('p', '', E, l); }

  // ---- the tree. Wide it grows to the right, on a phone downwards; what stays in its place keeps its button, so that the rest is seen to move
  _tree() {
    const f = this.f, up = f.up, t = this.trial || this.tree, live = first(t, this.room), free = size(this.tree) < this.room, N = [], links = []; let row = 0, deep = 0;
    const lay = (q, p, d) => { deep = Math.max(deep, d); if (!q) { const open = free && !this.trial, y = row; row += open ? 1 : 0.6; if (open || this.trial) N.push({ p, d, y, add: open }); return { y, d, open }; } const K = q.kids.map((k, i) => lay(k, [...p, i], d + 1)), y = (K[0].y + K.at(-1).y) / 2; N.push({ p, d, y, id: q.id, off: !at(live, p), ghost: this.trial && same(p, this.spot) }); for (const k of K) links.push([d, y, k.d, k.y, !k.open && !at(t, p.concat(K.indexOf(k))), !at(live, p)]); return { y, d }; };
    const r = lay(t, [], 1), box = this.box.getBoundingClientRect(), W = box.width / f.k, H = box.height / f.k, long = up ? H : W, across = up ? W : H, a0 = up ? 34 : 74, step = Math.max(up ? 58 : f.side ? 62 : 84, Math.min(up ? 74 : 128, (long - a0 - (up ? 34 : 60)) / Math.max(1, deep))), gap = Math.max(up ? 52 : f.side ? 50 : 66, Math.min(up ? 84 : 96, across / Math.max(1, row))), L = Math.max(long, a0 + step * deep + 60), C = Math.max(across, gap * row), A = (d) => a0 + d * step, B = (y) => C / 2 + (y - (row - 1) / 2) * gap;
    links.push([0, r.y, 1, r.y, !t && !r.open, false]); this.in.style.width = `${up ? C : L}px`; this.in.style.height = `${up ? L : C}px`; const at2 = (d, y) => (up ? [B(y), A(d)] : [A(d), B(y)]), seen = new Set(), G = this.svg; G.replaceChildren();
    for (const [d0, y0, d1, y1, end, off] of links) { const [x, y] = at2(d0, y0), [X, Y] = at2(end ? d0 + 0.62 : d1, y1), D = up ? `M${x} ${y}C${x} ${(y + Y) / 2} ${X} ${(y + Y) / 2} ${X} ${Y}` : `M${x} ${y}C${(x + X) / 2} ${y} ${(x + X) / 2} ${Y} ${X} ${Y}`, q = document.createElementNS(NS, 'path'); q.setAttribute('d', D); if (off) q.setAttribute('class', 'off'); G.append(q); if (off || f.ui.calm) continue; const s = document.createElementNS(NS, 'path'); s.setAttribute('d', D); s.setAttribute('class', 'run'); s.setAttribute('pathLength', '100'); s.style.animationDelay = `${d0 * 0.3}s`; G.append(s); }
    { const [n, sign] = this.root(), b = this._node('root', seen, 'nd root', at2(0, r.y)); if (b.face !== n + sign) { b.face = n + sign; b.replaceChildren(); f.sign(sign, up ? 24 : 28, b, '#ffb877'); el('span', '', b, n); } b.disabled = true; }
    for (const n of N) {
      const k = n.p.join(), m = MODS[n.id], on = same(n.p, this.here), b = this._node(`n${k}`, seen, `nd ${m ? (m.n ? 'prism' : '') : n.add ? 'add' : 'none'} ${on ? 'on' : ''} ${n.off ? 'off' : ''} ${n.ghost ? 'ghost' : ''}`, at2(n.d, n.y)), face = `${n.id}${n.off}`; b.path = n.p; if (!m && !n.add) { b.disabled = true; b.face = ''; b.replaceChildren(); continue; } b.disabled = false; if (b.face !== face) { b.face = face; b.replaceChildren(); if (m) { f.sign(n.id, up ? 24 : 28, b, m.col); el('span', '', b, m.name); } else el('i', '', b, '+'); b.setAttribute('aria-label', m ? m.name : 'Add a module'); }
    }
    for (const [k, b] of this.nodes) if (!seen.has(k)) { b.remove(); this.nodes.delete(k); }
  }
  _node(k, seen, cls, [x, y]) { let b = this.nodes.get(k); seen.add(k); if (!b) { b = button(this.in, cls, null, () => this.choose(b.path)); b.classList.add('born'); this.nodes.set(k, b); requestAnimationFrame(() => b.classList.remove('born')); } else b.className = `b ${cls}`; b.style.left = `${x}px`; b.style.top = `${y}px`; return b; }

  // ---- what one has, and what there is besides, with where it lies
  _shelf() {
    const E = this.shelf, f = this.f, S = this.S, was = this.row?.scrollLeft || 0, m = this.here && at(this.tree, this.here), h = el('div', 'wsh'); const own = IDS.filter((id) => S.mods[id]), full = !this.here; E.replaceChildren(h); el('b', '', h, m ? MODS[m.id].name : full ? (this.room < T.MOST ? 'Full. Upgrade the part, or press a module to replace it.' : 'Full. Press a module to replace it.') : own.length ? 'Choose a module' : '');
    if (m) { const b = button(h, 'do', null, () => this.out()); f.hint('C', b); b.append('Take out'); } const R = this.row = el('div', 'wrow', E), far = IDS.filter((id) => !S.mods[id]).map((id) => ({ id, ...(f.d.lode?.(id) || { near: 3, text: '' }) })).sort((a, b) => a.near - b.near || !!a.needs - !!b.needs || a.needs - b.needs); if (!own.length && !m && far[0]) h.firstChild.textContent = far[0].near < 3 ? `No modules yet. Cut one from a crystal: ${far[0].text[0].toLowerCase()}${far[0].text.slice(1)}` : 'No modules yet. Cut them from crystals';
    for (const id of own) { const left = T.spare(S, id), ok = !full && left > 0 && T.planted(S, this.place, this.here, id) && m?.id !== id; this._card(R, id, ok ? '' : 'no', left < 1 ? 'in use' : !ok && !full && m?.id !== id ? 'on this branch' : left > 1 ? `x${left}` : '', null, () => (ok ? this.set(id) : f.no())); }
    if (own.length && far.length) el('span', 'sep', R, 'Not found yet'); for (const q of far) this._card(R, q.id, 'far', '', q, () => this.look(q.id)); R.scrollLeft = was; R.onwheel = (e) => { if (!e.deltaX) { R.scrollLeft += e.deltaY; e.preventDefault(); } };
  }
  _card(R, id, cls, n, q, on) {
    const m = MODS[id], b = button(R, `md ${cls} ${isPrism(id) ? 'prism' : ''} ${this.ghost === id ? 'on' : ''}`, null, on); b.id_ = id; this.f.sign(id, 30, b, m.col); const t = el('span', 'wtx', b), h = el('b', 'nm', t, m.name); if (n) el('em', '', h, ` ${n}`); if (this.S.freshMods?.[id] && !T.usedIn(this.f.w, id) && !this.met.has(id)) el('i', 'wnew', h, 'New'); el('span', 'ln', t, m.tip); if (q) { el('small', 'fr', t, q.text); if (q.needs) el('small', '', t, `Cutter level ${q.needs}`); }
    b.onpointerenter = (e) => { if (e.pointerType !== 'touch' && !this.f.quiet && n !== 'in use') this.look(id); }; b.onpointerleave = (e) => { if (e.pointerType !== 'touch') this.look(null); }; b.onfocus = () => { if (b.matches(':focus-visible')) this.look(id); };
  }
  look(id) { if (id === this.ghost) return; this.ghost = id; if (id) this.met.add(id); for (const b of this.row.querySelectorAll('.md')) b.classList.toggle('on', b.id_ === id); this._tree(); this._says(); this.f.show(); }

  // ---- what one does
  choose(p) { this.f.ui.pick(); this.here = p; this.ghost = null; this._tree(); this._says(); this._shelf(); this.f.show(); }
  set(id) { const fresh = !at(this.tree, this.here || []), S = T.plant(this.S, this.place, this.here, id); if (!S || !this.f.d.onArm({ S, pay: [] })) return this.f.no(); const was = this.here; this.ghost = null; this.f.hush(); this.f.ui.bus.emit('card', { id }); this.here = !fresh ? was : size(S.weapons[S.on].tree[this.place]) < this.room ? [...was, 0] : null; this.f.draw(); this.nodes.get(`n${was.join()}`)?.animate?.([{ transform: 'translate(-50%, -50%) scale(1.35)' }, {}], { duration: 380, easing: 'cubic-bezier(.2,1.6,.4,1)' }); }
  out() { const m = this.here && at(this.tree, this.here); if (!m) return; const S = T.pluck(this.S, this.place, this.here); if (!S || !this.f.d.onArm({ S, pay: [] })) return this.f.no(); this.ghost = null; this.f.hush(); this.f.ui.pick(); this.f.draw(); }
}
