// The book's page of the guild. Before the player has said yes it says what will be sent and asks; then who one is and which guild; then the season: three artefacts,
// who holds them, today's load. ui.open('guild', game.guild.page()), the source asks for it again.
import { el, clear, button, holdButton } from './dom.js';
import { heading, footing, pages } from './frame.js';
import { Pix, FINE, css, srgb } from './pix.js';
import { cap, nameOfItem, span } from './text.js';
import { WHO, GUILD, TINTS, SIGNS, LOAD, MOST, guildName, whoName, tint } from '../guild/rules.js';
import { signRows } from '../guild/sign.js';

const BEST = { hard: 'metal', light: 'plants', springy: 'wood', live: 'metal or crystal', clear: 'crystal' };      // what has most of what an artefact counts (guild/rules.js); the word for it is never said
const any = (n) => Math.floor(Math.random() * n);
export function signIcon(n, lin, k = 2) {
  const P = new Pix(7), q = srgb(lin || [0.4, 0.42, 0.46]), R = signRows(n || 0); if (!FINE.on) { R.forEach((r, y) => r.forEach((v, x) => { if (v) P.set(x, y, q); })); return P.big(k).canvas(); }
  return P.vec((g) => { g.strokeStyle = css(q); g.lineWidth = 0.62; g.lineCap = g.lineJoin = 'round'; g.beginPath(); R.forEach((r, y) => r.forEach((v, x) => { if (!v) return; const X = x + 0.5, Y = y + 0.5; let any = false; for (const [i, j] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (R[y + j]?.[x + i] && (!i || !j || (!R[y][x + i] && !R[y + j]?.[x]))) { g.moveTo(X, Y); g.lineTo(X + i, Y + j); any = true; } if (!any) { g.moveTo(X, Y); g.lineTo(X, Y + 0.01); } })); g.stroke(); }).big(k).canvas();
}

export class GuildPage {
  constructor(ui, d, was) {
    this.ui = ui; this.d = d; this.v = was || { view: null, n: d.me.n || [any(32), any(32)], s: [any(32), any(32), any(TINTS.length), any(SIGNS)], how: d.guild ? 'code' : 'new', code: '', sel: 0, say: '', busy: false }; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Guild'); heading(ui, r, 'guild'); this.page = pages(ui, 'guild');
    this.body = el('div', 'body two guild', r); this.t = 0; footing(ui, r, []); this.draw();
  }
  dark = () => 0.9;
  keep() { return this.v; }
  get view() { return !this.d.on ? 'first' : this.v.view === 'join' || !this.d.joined ? 'join' : 'season'; }
  back() { if (this.v.view === 'join' && this.d.joined) { this.v.view = null; this.v.say = ''; this.draw(true); return true; } return false; }
  refresh(d) { this.d = d; this.draw(); }
  // things change by themselves here: look again now and then, but never under somebody's hands
  update(dt) { if ((this.t += dt) < 4 || this.v.busy || this.view !== 'season') return; this.t = 0; const d = this.ui.sources.guild?.(); if (!d) return; const s = JSON.stringify([d.list.map((a) => [a.holder, a.points, a.own, a.state]), d.line, d.given, d.ranks, d.news.map((x) => x.text), d.guild?.members]); if (s === this.seen || this.held?.matches(':active') || this.ui.nav.held) return; this.seen = s; this.refresh(d); }
  draw(first = false) {
    const a = document.activeElement, L = [...this.body.querySelectorAll('button,input')], at = L.indexOf(a), top = [...this.body.children].map((c) => c.scrollTop), b = clear(this.body); this.L = el('div', 'left', b); this.R = el('div', 'right', b); this[`_${this.view}`](); [...b.children].forEach((c, i) => { c.scrollTop = top[i] || 0; });
    const now = [...b.querySelectorAll('button,input')], f = first || at < 0 ? b.querySelector('[data-first]') || now[0] : now[Math.min(at, now.length - 1)]; if (this.root.isConnected) f?.focus({ preventScroll: true });
  }
  dice(p, label, on) { const b = button(p, 'act', label, () => { on(); this.ui.pick(); this.draw(); }); return b; }
  who(p) { el('h3', '', p, 'Your name'); el('p', 'gbig', p, whoName(this.v.n)); this.dice(el('div', 'acts', p), 'another name', () => { this.v.n = [any(WHO[0].length), any(WHO[1].length)]; }); }
  // which guild: a new one, one that is there, none
  which(p) {
    const v = this.v, ui = this.ui, T = el('div', 'gtabs', p); for (const [id, w] of [['new', 'New guild'], ['code', 'I have a code'], ['none', 'Alone']]) { const b = button(T, `pick ${v.how === id ? 'here' : ''}`, w, () => { v.how = id; v.say = ''; ui.pick(); this.draw(); }); b.setAttribute('aria-pressed', String(v.how === id)); }
    if (v.how === 'new') { const h = el('div', 'gname', p); h.append(signIcon(v.s[3], tint(v.s), 3)); el('span', 'gbig', h, guildName(v.s)); const A = el('div', 'acts arow', p); this.dice(A, 'another name', () => { v.s[0] = any(GUILD[0].length); v.s[1] = any(GUILD[1].length); }); this.dice(A, 'another sign', () => { v.s[3] = (v.s[3] + 1) % SIGNS; }); this.dice(A, 'another color', () => { v.s[2] = (v.s[2] + 1) % TINTS.length; }); el('p', 'soft', p, `Up to ${MOST} players. You get a code for your friends.`); }
    else if (v.how === 'code') { const i = el('input', 'gcode', p); i.type = 'text'; i.maxLength = 16; i.placeholder = '0000-0000-0000'; i.autocomplete = 'off'; i.spellcheck = false; i.autocapitalize = 'characters'; i.setAttribute('aria-label', 'Guild code'); i.value = v.code; i.addEventListener('input', () => { v.code = i.value; }); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.go(); }); el('p', 'soft', p, 'A friend in the guild finds it on this page.'); }
    else el('p', 'soft', p, 'You play for yourself. You can join a guild later.');
  }
  _first() {
    const { L, R } = this; el('h3', '', L, 'Guilds'); for (const t of ['There are three artifacts between the stars. Guilds play against each other to hold them.', `Fly to one and give it materials, once a day. The guild that gave the most holds it.`, 'Holding one gives a bonus. After 14 days a new season begins.']) el('p', 'gsay', L, t); this.table(L, true);
    this.who(R); el('h3', 'gap', R, 'Your guild'); this.which(R); el('p', 'gnote', R, 'Other players will see your name, your guild and what you give. It is sent over the public Nostr network, whose servers see your IP address, like any website.'); this.sure(R, 'agree and join');
  }
  _join() { const { L, R, d } = this; this.who(L); el('h3', '', R, d.guild ? 'Change guild' : 'Join a guild'); this.which(R); if (!d.joined) this.table(L); this.sure(R, 'join'); }
  sure(p, label) { const A = el('div', 'acts', p), b = this.held = button(A, 'act main', label, () => this.go()); b.setAttribute('data-first', ''); b.disabled = this.v.busy; const s = this.said = el('p', 'lack', A, this.v.busy ? 'Connecting' : this.v.say); s.setAttribute('role', 'status'); }
  async go() {
    const v = this.v; if (v.busy) return; v.busy = true; v.say = ''; this.draw(); const why = await this.d.onJoin({ n: v.n.slice(), s: v.how === 'new' ? v.s.slice() : null, code: v.how === 'code' ? v.code || ' ' : null }).catch(() => 'It did not work. Try again'); v.busy = false; v.say = why || ''; if (why) this.ui.bus.emit('ui-no', {}); else v.view = null; if (this.ui.win === this) { this.d = this.ui.sources.guild?.() || this.d; this.draw(true); }
  }
  // the three of them
  table(p, small = false) {
    const d = this.d, T = el('div', 'garts', p); for (const a of d.list) {
      if (a.here && !small) continue;      const r = el('div', `gart ${a.ours ? 'ours' : ''} ${a.danger ? 'danger' : ''}`, T); if (a.sign !== null && a.sign !== undefined) r.append(signIcon(a.sign, a.tint, 2)); else el('i', 'gfree', r).setAttribute('aria-hidden', 'true'); const t = el('div', '', r), h = el('p', 'gtop', t); el('b', '', h, a.name); if (a.holder) el('span', '', h, a.holder);
      el('p', 'soft', t, `Bonus: ${a.says}`); if (small) continue; el('p', 'soft', t, `Most points for ${BEST[a.prop]}`); if (a.points) el('p', '', t, a.ours ? `Your guild ${a.points} points` : `${a.points} points${a.own ? `, your guild ${a.own}` : ''}`); if (a.state) el('p', 'state', t, a.state); if (d.canFly) { const b = button(el('div', 'acts', t), 'act', `fly there, ${span(a.far)}`, () => { this.ui.pick(); d.onFly(a.i); }); if (a.i === 0 && d.near === null) b.setAttribute('data-first', ''); }
    } return T;
  }
  _season() {
    const { L, R, d, v, ui } = this; const h = el('div', 'ghead', L); el('h3', '', h, `Season ${d.season}`); el('span', '', h, d.left === 1 ? 'last day' : `${d.left} days left`); if (d.line) el('span', 'warm', h, d.line); if (d.near !== null) this.load(L); else el('p', 'soft', L, d.given ? 'You gave your materials for today' : `Once a day: up to ${LOAD} pieces of one material`); this.table(L);
    const g = el('div', 'gname', R); if (d.guild) { g.append(signIcon(d.guild.sign, d.guild.tint, 3)); const t = el('div', '', g); el('b', 'gbig', t, d.guild.name); el('span', '', t, `${d.guild.members.length}/${MOST} players`); el('p', 'soft', R, d.guild.members.map((m) => (m.me ? `${m.name} (you)` : m.name)).join(', ')); const c = el('div', 'gshare', R); el('span', '', c, 'Code for friends'); const k = button(c, 'act', d.code, async () => { ui.pick(); try { await navigator.clipboard.writeText(d.code); v.say = 'Copied'; } catch { v.say = 'Write it down'; } said.textContent = v.say; }); k.setAttribute('aria-label', `Copy the code ${d.code}`); const said = el('span', 'warm', c); }
    else { const t = el('div', '', g); el('b', 'gbig', t, d.me.name); el('span', '', t, 'Alone, without a guild'); }
    const A = el('div', 'acts arow', R); button(A, 'act', d.guild ? 'change guild or name' : 'join or make a guild', () => { ui.pick(); v.view = 'join'; v.how = 'new'; v.say = ''; v.n = d.me.n || v.n; this.draw(true); }); if (d.guild) { const b = holdButton(A, 'act', 'hold to leave', 1.5, async () => { await d.onLeave(); if (ui.win === this) ui.refresh(); }, ui.bus); b.title = 'Hold'; }
    if (d.ranks.length) { el('h3', 'gap', R, 'Longest held this season'); for (const x of d.ranks) { const q = el('div', `grank ${x.me ? 'me' : ''}`, R); q.append(signIcon(x.sign, x.tint, 1)); el('span', '', q, x.name); el('b', '', q, x.time); } } if (d.won.length) { el('h3', 'gap', R, 'Won'); for (const x of d.won) { const q = el('div', 'grank me', R); q.append(signIcon(x.sign, x.tint, 1)); el('span', '', q, `Season ${x.n}, ${x.name}`); } }
    if (d.news.length) { el('h3', 'gap', R, 'News'); for (const x of d.news) { const q = el('div', 'gnews', R); el('span', '', q, x.text); el('b', '', q, `${x.ago} ago`); } }
  }
  // beside an artefact: what it takes of what one has, and how much each would be worth
  load(p) {
    const d = this.d, v = this.v, a = d.list[d.near], X = d.loads, b = el('div', 'gload', p), h = el('div', 'gname', b); if (a.sign !== null && a.sign !== undefined) h.append(signIcon(a.sign, a.tint, 2)); else el('i', 'gfree', h); const n = el('div', 'gtop', h); el('b', '', n, a.name); el('span', '', n, a.holder); el('p', 'soft', b, `Bonus: ${a.says}`); if (a.points) el('p', '', b, a.ours ? `Your guild ${a.points} points` : `${a.points} points${a.own ? `, your guild ${a.own}` : ''}`); if (a.state) el('p', 'warm', b, a.state); if (d.given) { el('p', 'soft', b, 'You gave your materials for today. Come back tomorrow'); return; } if (!X.length) { el('p', 'soft', b, `Nothing you have gets points here. Bring ${BEST[a.prop]}`); return; }
    el('p', 'soft', b, `Give up to ${LOAD} of one material, once a day. The best ones come first.`); const row = el('div', 'gmats', b); v.sel = Math.min(v.sel, X.length - 1); X.slice(0, 8).forEach((x, i) => { const c = button(row, `cell ${i === v.sel ? 'sel' : ''}`, null, () => { v.sel = i; this.ui.pick(); this.draw(); }); c.append(this.ui.icon(x.it)); el('span', 'n', c, String(x.it.count || 1)); c.setAttribute('aria-label', nameOfItem(x.it)); });
    const x = X[v.sel]; el('p', '', b, `${cap(nameOfItem(x.it))}, ${x.points} points${x.where === 'ship' ? ', from the ship' : ''}`); const A = el('div', 'acts', b), g = this.held = holdButton(A, 'act main', `hold to give ${x.count}, ${x.points} points`, 0.9, async () => { v.busy = true; const ok = await d.onGive(a.i, x); v.busy = false; v.say = ok ? '' : 'It did not work. Try again'; if (this.ui.win === this) this.ui.refresh(); }, this.ui.bus); g.setAttribute('data-first', ''); if (v.say) el('p', 'lack', A, v.say);
  }
}
