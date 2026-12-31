// Modify, the last page of the crafting bench: first one chooses a weapon or a piece of armor one has, then its page opens (ui/forge.js, ui/smith.js with bench.gun). ui.open('modify'), given what those are given. How it lies: forge.css
import { el, button } from './dom.js';
import { benching, footing, bench } from './frame.js';
import { Forge } from './forge.js';
import { Kit } from './kit.js';
import * as T from '../craft/trio.js';
import * as A from '../craft/armor.js';

export class Modify {
  constructor(ui, d) { this.ui = ui; this.d = d; const r = this.root = el('section', 'forge modify'), p = this.page_ = el('div', 'fg', r); this.page = benching(ui, r, 'modify'); footing(ui, r, []); this.box = el('div', 'mods_', p); }
  dark = () => 0.9;
  placed() { const f = this.dark; Forge.prototype.fit.call(this); this.dark = f; this.draw(); }
  refresh(d) { this.d = d; this.draw(); }
  update() {}
  draw() {
    const S = this.d.craft.arms, B = this.box, w = [...S.worn.filter(Boolean), ...T.rest(S)], G = A.gearOf(S), on = Object.values(S.wears || {}).filter((k) => G[k]), a = [...on, ...A.lying(S)], y = B.scrollTop; B.replaceChildren(); this.all = [];
    const row = (name, L, thing, worn) => { if (!L.length) return; el('h3', '', B, name); const R = el('div', 'mrow', B); for (const k of L) { const x = thing(k), up = this.up || this.side, b = button(R, `mit ${Kit.prototype.cls.call(Kit.prototype, x)}`, null, () => this.choose(x)); b.append(Kit.prototype.art.call(this, x, up ? 78 : 104, x.t === 'weapon' ? (up ? 104 : 168) : up ? 78 : 104)); el('b', '', b, Kit.prototype.name.call(this, x)); el('small', '', b, worn.includes(k) ? 'Equipped' : ''); this.all.push(b); } };
    row('Weapons', w, (k) => ({ t: 'weapon', k, w: S.weapons[k] }), S.worn); row('Armor', a, (k) => ({ t: 'armor', k, q: G[k] }), on); if (this.all[0]) this.all[0].setAttribute('data-first', ''); B.scrollTop = y;
  }
  choose(x) { this.ui.pick(); bench.gun = x.k; this.ui.turn(x.t === 'weapon' ? 'forge' : 'smith'); }
}
