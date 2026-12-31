// The crafting bench on the ship: armor, one kind at a time (frame.js bench.at). It lies like the page of the weapons (ui/forge.js, forge.css): along the top the four kinds, on the left what it is made of, a matter and a part of a creature, beside it what there is to choose from; the figure wears what one points at, and shows what the part does.
//   ui.open('smith'), given by game/work.js page('smith'): as for ui/forge.js      The rules are in craft/armor.js. What is laid (`draft`) costs nothing until one presses Craft or Modify
//   `gun_`: 'new', or the piece one modifies, chosen on the page Modify      `making`: the one just crafted, on its way to the page Equipment      `at`: 'm' the matter, 'p' the part, or null      `pick`: what is tried on
import { el, button, key } from './dom.js';
import { benching, footing, bench } from './frame.js';
import { heapPic } from './cards.js';
import { Preview } from './preview.js';
import { thingArt, armorArt } from './art.js';
import { arrive, burst, ghost } from './made.js';
import { Forge } from './forge.js';
import { sources, partThing } from '../craft/modules.js';
import { enough, nameOf, ranked, baseOf, rankOf } from '../craft/heaps.js';
import { RARITY } from '../craft/rarity.js';
import * as T from '../craft/trio.js';
import * as A from '../craft/armor.js';

// a matter in the list is a heap and how rare: 'metal', 'metal*2'. on_: the piece with that chosen for the place k
const on_ = (q, k, id) => (k === 'm' ? { ...q, m: baseOf(id), r: rankOf(id) } : { ...q, p: id }), is_ = (q, k) => (k === 'm' ? A.matter(q) : q.p), ink = (e, r) => { if (r) e.style.color = RARITY[r].ink; return e; };
const NAME = { m: 'Material', p: 'Creature part' };
export class Smith {
  constructor(ui, d, was = null) {
    this.ui = ui; this.d = d; this.at = this.pick = this.draft = this.making = null; this.how = 'stand'; const G = A.gearOf(d.craft.arms); this.gun_ = G[bench.gun] ? bench.gun : 'new'; this.kind = G[bench.gun]?.at || bench.at; bench.gun = null; Object.assign(this, was); if (this.fresh && !this.draft) this.draft = this.blank();
    const r = this.root = el('section', 'forge smith'), p = this.page_ = el('div', 'fg', r); this.page = benching(ui, r, this.fresh ? 'smith' : 'modify'); footing(ui, r, []); this.scene = el('div', 'scene', p); for (const c of ['guns', 'name', 'slots', 'list', 'acts']) this[`${c}_`] = el('div', `w${c}`, p); this.name_.setAttribute('role', 'status'); this.slot = {}; for (const k of ['m', 'p']) this.slot[k] = button(this.slots_, 'wsl', null, () => this.open(k));
    this.quiet = null; this.last_ = [0, 0]; p.addEventListener('pointermove', (e) => { const q = this.quiet; this.last_ = [e.clientX, e.clientY]; if (!q || Math.hypot(e.clientX - q[0], e.clientY - q[1]) < 5) return; this.quiet = null; e.target.closest?.('.wit')?.onpointerenter?.(e); });
  }
  // a new one begins with the best metal there is enough of, or stone or wood: no rare ore is ever chosen for one
  blank() { for (const m of ['metal', 'stone', 'wood']) for (let r = 4; r >= 0; r--) { const q = { at: this.kind, m, r, p: null }; if (enough(A.feeOf(this.S, null, q, this.d.have))) return q; } return { at: this.kind, m: 'metal', r: 0, p: null }; }
  // every matter one can choose, the best there is enough of first, rare ore one lacks last: of each plain heap those of its ranks one has some of, or the plain one
  matters(q) { const L = []; for (const m of Object.keys(A.MATTERS)) { if (m.startsWith('rare')) { L.push(m); continue; } const own = [0, 1, 2, 3, 4].filter((r) => this.d.have(ranked(m, r)) > (r < 4 ? this.d.have(ranked(m, r + 1)) : 0) || (q.m === m && (q.r || 0) === r)); for (const r of own.length ? own : [0]) L.push(ranked(m, r)); } const can = (m) => enough(A.feeOf(this.S, null, on_(q, 'm', m), this.d.have)), n = new Map(L.map((m) => [m, A.health(on_(q, 'm', m)) + (can(m) ? 1000 : m.startsWith('rare') ? -1000 - 2 * A.MATTERS[m] : 0)])); return L.sort((a, b) => n.get(b) - n.get(a)); }
  get S() { return this.d.craft.arms; }
  get fresh() { return this.gun_ === 'new'; }
  get piece() { return this.S.gear[this.gun_] || null; }
  get q() { return this.draft || this.piece; }
  get shown() { return this.pick ? on_(this.q, this.at, this.pick) : this.q; }
  get fee() { return this.draft ? A.feeOf(this.S, this.fresh ? null : this.gun_, this.draft, this.d.have) : []; }
  keep() { const { at, how, pv, gun_, draft, kind } = this; this.kept = true; return { at, how, pv, gun_, draft, kind }; }
  placed() { this.fit(); if (this.pv) this.pv.move(this.scene); else this.pv = new Preview(this.ui, this.scene); this.draw(); }
  dispose() { this.gone = true; this.ghost?.remove(); if (!this.kept) this.pv?.dispose(); }
  refresh(d) { this.d = d; this.draw(); }
  update(dt) { this.pv?.update(dt); }
  fit() { Forge.prototype.fit.call(this); }
  hint(c, p) { if (!this.ui.touchscreen) key(p, c); }
  hush() { this.quiet = this.last_; }
  cost(P, p) { return Forge.prototype.cost.call(this, P, p); }

  draw() { if (this.gone) return; if (!this.fresh && !this.piece) { this.gun_ = 'new'; this.draft = this.blank(); } this.page_.classList.toggle('making', !!this.making); this.drawTop(); this.drawName(); this.drawSlots(); this.drawList(); this.drawActs(); this.page_.classList.toggle('open', !!this.at); this.show(); }
  show() {
    const V = this.pv, q = this.shown, S = this.S, d = A.does(this.kind, q.p), G = { ...A.looks(S), [this.kind]: A.lookOf(q) }; if (!V) return; const w = S.weapons[S.on]; V.wear(G, d ? [{ gift: { when: A.KINDS[this.kind].when, how: 'at', what: d.what }, el: d.el, tier: 1, glow: T.part(q.p)?.glow, suit: true }] : []);
    if (d && (this.how === 'watch' || (this.at === 'p' && this.pick))) { V.set(T.isCast(w.trio.top) ? T.build(T.START) : w, 'plates'); V.stand(null); V.key(this.kind === 'boots' ? 'dash' : 'hit'); V.about({ gift: { when: A.KINDS[this.kind].when, how: 'at', what: d.what } }); V.foes(1); V.wake(); } else { V.set(w, 'plates'); V.stand(this.kind); V.wake(); }
  }
  drawTop() { const E = this.guns_; E.replaceChildren(); if (this.fresh) for (const k of A.AT) button(E, `gun ${k === this.kind ? 'on' : ''}`, A.KINDS[k].name, () => this.turn(k)).setAttribute('aria-pressed', String(k === this.kind)); }
  drawName() { const E = this.name_, q = this.shown, was = this.piece, n = A.health(q), vs = was || this.S.gear[this.S.wears[this.kind]], o = vs ? n - A.health(vs) : 0; E.replaceChildren(); ink(el('h2', '', E, A.named(q)), A.rareness(q)); const l = el('p', 'whp', E, `Health +${n}`); if (o) el('em', o > 0 ? 'more' : 'less', l, ` (${o > 0 ? '+' : '\u2212'}${Math.abs(o)})`); if (A.more(q)) el('p', '', E, A.more(q)); }
  drawSlots() { const q = this.shown, B = this.slot; for (const k of ['m', 'p']) { const b = B[k]; b.className = `b wsl ${this.at === k ? 'on' : ''}`; b.setAttribute('aria-pressed', String(this.at === k)); b.replaceChildren(); el('small', '', b, NAME[k]); ink(el('b', '', b, k === 'm' ? nameOf(A.matter(q)) : q.p ? T.part(q.p).name : 'Empty'), k === 'm' ? A.rareness(q) : 0); if (k === 'p') el('span', this.up || this.side ? 'pw' : 'ln', b, q.p ? A.says(q) : 'Adds an effect.'); } }
  // one part for each thing it can do here: the one that is upgraded most
  get choices() { const S = this.S, M = new Map(), on = this.q.p; for (const id of [...(on ? [on] : []), ...T.owned(S, 'low')]) { const d = A.does(this.kind, id), k = d && `${d.what}.${d.el}`; if (d && !M.has(k)) M.set(k, id); } return [...M.values()]; }
  drawList() {
    const E = this.list_, k = this.at, was = this.pool?.scrollTop || 0, same = this.lastAt === k; this.lastAt = k; E.replaceChildren(); E.hidden = !k; this.pool = null; if (!k) return; const q = this.q, h = el('h3', '', E, NAME[k]), x = button(h, 'x', '\u00d7', () => this.close()), B = this.pool = el('div', 'pool', E), S = this.S; x.setAttribute('aria-label', 'Close');
    if (k === 'm') { const L = this.matters(q), far = L.find((m) => m.startsWith('rare') && !this.d.have(m)); for (const m of L) if (!m.startsWith('rare') || this.d.have(m) || m === far || m === q.m) { const v = on_(q, k, m), P = A.feeOf(S, this.fresh ? null : this.gun_, v, this.d.have).filter((o) => o.k === m), b = this.item(B, m, A.matter(q) === m, enough(P)), t = el('span', 'wtx', b); b.prepend(heapPic(m, this.d.items)); ink(el('b', 'nm', t, nameOf(m)), A.rareness(v)); el('span', 'ln', t, `Health +${A.health(v)}`); if (P.length) el('span', `wn ${enough(P) ? '' : 'no'}`, b, `${Math.min(P[0].have, 999)}/${P[0].n}`); if (!enough(P)) { const w = this.d.where(m); if (w) el('small', 'fr', t, w); } } }
    else { const own = this.choices, seen = new Set(own.map((id) => A.says({ ...q, p: id }))), L = sources(this.d.roster || [], S, 'low').filter(({ id }) => { const s = A.does(this.kind, id) && A.says({ ...q, p: id }); if (!s || seen.has(s)) return false; seen.add(s); return true; }).slice(0, 5), row = (id, from) => { const b = this.item(B, id, q.p === id, !from), t = el('span', 'wtx', b); if (from) b.classList.add('far'); b.prepend(thingArt(partThing(id), this.up || this.side ? 40 : 56)); const nm = el('b', 'nm', t, T.part(id).name), lv = from ? 0 : T.levelOf(S, id); if (lv) el('em', '', nm, ` ${lv}`); el('span', 'ln', t, A.says({ ...q, p: id })); if (from) el('small', 'fr', t, from); }; for (const id of own) row(id); if (own.length) el('p', 'dimmed', B, 'Parts are not used up.'); else el('p', 'dimmed', B, 'Enemies drop creature parts.'); if (L.length) { el('h4', '', B, 'Dropped on this planet'); for (const { spec, id } of L) row(id, spec.name); } }
    B.scrollTop = same ? was : 0;
  }
  item(B, id, on, can) { const b = button(B, `wit ${on || this.pick === id ? 'on' : ''}`, null, () => (can ? this.lay(id) : this.ui.touchscreen && this.pick !== id ? this.try_(id) : this.ui.bus.emit('ui-no', {}))); b.id_ = id; b.onpointerenter = (e) => { if (e.pointerType !== 'touch' && !this.quiet) this.try_(id); }; b.onpointerleave = (e) => { if (e.pointerType !== 'touch') this.try_(null); }; b.onfocus = () => { if (b.matches(':focus-visible')) this.try_(id); }; return b; }
  drawActs() {
    const E = this.acts_, D = this.draft, new_ = this.fresh; E.replaceChildren(); this.page_.classList.toggle('laid', !!D); if (D) { const P = this.fee, can = enough(P); if (!new_) button(E, 'do', 'Undo', () => this.undo()); this.cost(P, E); const g = button(E, `go ${can ? 'make' : 'lack'}`, null, () => this.pay()); if (can) this.hint('C', g); g.append(can ? (new_ ? 'Craft' : 'Modify') : 'Not enough materials'); }
    if (A.does(this.kind, this.q.p) && !(D && (this.up || this.side))) { const w = button(E, `do ${this.how === 'watch' ? 'on' : ''}`, null, () => this.watch()); this.hint('V', w); w.append(this.how === 'watch' ? 'Show armor' : 'See it in action'); }
  }

  // ---- what one does
  open(k) { if (this.making) return; this.ui.pick(); this.pick = null; this.at = this.at === k ? null : k; if (this.at === 'p' && T.news(this.S, 'low').length) this.d.onArm({ S: T.looked(this.S, 'low'), pay: [] }); this.draw(); if (this.at) requestAnimationFrame(() => { if (document.activeElement?.matches?.(':focus-visible')) this.pool?.querySelector('.wit')?.focus({ preventScroll: true }); }); }
  close() { if (this.at) { const k = this.at; this.at = this.pick = null; this.draw(); this.slot[k].focus({ preventScroll: true }); return true; } if (this.draft && !this.fresh) { this.undo(); return true; } return false; }
  try_(id) { if (this.pick === id) return; this.pick = id; for (const b of this.pool?.querySelectorAll('.wit') || []) b.classList.toggle('on', b.id_ === (id || is_(this.q, this.at))); this.drawName(); this.drawSlots(); this.show(); }
  lay(id) { const w = this.piece, D = on_(this.q, this.at, id); this.draft = w && A.matter(w) === A.matter(D) && w.p === D.p ? null : D; if (this.at === 'p') this.how = 'watch'; if (this.up) this.at = null; this.done('card'); }
  pay() { if (this.making) return; const r = this.draft && (this.fresh ? A.makeArmor(this.S, this.draft, this.d.have) : A.alterArmor(this.S, this.gun_, this.draft, this.d.have)); if (!r || !this.d.onArm(r)) return this.ui.bus.emit('ui-no', {}); if (this.fresh) return this.join(r.k); this.draft = null; this.at = null; this.done('rank'); }
  // made and paid for: it is pressed into shape, and goes to where it will be. Any key: at once
  join(k) {
    this.making = k; this.at = this.pick = null; this.how = 'stand'; this.draw(); if (this.ui.calm) return this.land(); const { art, box } = this.picture(), g = this.ghost = ghost(this.ui, art, box); if (!g.animate) return this.land(); const at = (s) => g.at(box.x, box.y, s);
    g.animate([{ transform: at(1.7), opacity: 0 }, { transform: at(1), opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.6, 0, 1, .6)' }).onfinish = () => { if (this.gone) return; this.ui.bus.emit('craft-snap', { i: 1 }); burst(this.ui, box.x, box.y); g.animate([{ transform: at(0.94) }, { transform: at(1) }], { duration: 260, easing: 'ease-out' }).onfinish = () => this.land(); };
  }
  picture() { const b = this.scene.getBoundingClientRect(), n = Math.min(260, b.width * 0.6, b.height * 0.6); return { art: armorArt(this.S.gear[this.making], Math.round(n / this.ui.u)), box: { x: b.left + b.width / 2, y: b.top + b.height / 2, w: n, h: n } }; }
  land() { if (this.gone) return; const { art, box } = this.ui.calm ? {} : this.picture(); arrive(this.ui, `a${this.making}`, art, box, 'smith'); }
  undo() { if (!this.draft || this.fresh) return; this.ui.pick(); this.draft = this.pick = null; this.draw(); }
  done(what) { this.hush(); this.pick = null; this.ui.bus.emit(what, {}); this.draw(); }
  turn(k) { if (k === this.kind || this.making) return; this.ui.pick(); this.pick = this.at = null; this.kind = bench.at = k; this.draft = this.blank(); this.how = 'stand'; this.draw(); }
  watch() { this.ui.pick(); this.how = this.how === 'watch' ? 'stand' : 'watch'; this.draw(); }
  key(c, e) { if (this.making) { if (!e.repeat) this.land(); return true; } if (e.repeat) return !/Arrow|Key[WASD]/.test(c); if (c === 'KeyC' && this.draft) this.pay(); else if (c === 'KeyV') this.watch(); else return false; return true; }
  main() { this.watch(); }
  back() { if (this.making) { this.land(); return true; } if (this.close()) return true; if (this.fresh) return false; this.ui.turn('modify'); return true; }
}
