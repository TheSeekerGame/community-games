// The player's part in the guilds: who one is, one's guild, the loads one gives, what one is told, what a held artefact gives. The rules are in guild/rules.js,
// the messages go through net/post.js, in a worker. Nothing is loaded and nothing goes out before the player has said yes on the page (ui/guild.js); who never does
// only sees three strange things hanging in the dark.
//   guild.on      somebody has said yes      guild.can      may one come here at all: it takes a better engine
//   guild.bonus('engine' | 'map' | 'hull')    guild.near: the artefact beside the ship, or null; guild.ahead: the same, while the nose points at it      guild.page() for ui.open('guild')
import { kept, keep } from '../core/keep.js';
import { artefacts, season, count, sound, worth, standing, solo, guildName, whoName, tint, dayOf, TINTS, SIGNS, LOAD, MOST, HOLDOUT, LENGTH } from '../guild/rules.js';
import { propsOf } from '../craft/matter.js';
import { signRows } from '../guild/sign.js';
// what holding one gives, for the page: the rules (guild/rules.js) only know the keys
const SAYS = { engine: 'twice as fast between stars', map: 'the map shows rich rocks and caves farther away', hull: 'your ship glows in your color' };
export const RELAYS = ['wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom', 'wss://relay.nostr.net', 'wss://relay.damus.io', 'wss://offchain.pub'];
const ME = 'sieve.guild', HEARD = 'sieve.guild.heard', secs = () => Math.floor(Date.now() / 1000), any = (n) => Math.floor(Math.random() * n), ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const here = () => { try { const u = new URL(location.href), r = u.searchParams.get('relays'); return r && /^(localhost|127\.0\.0\.1)$/.test(u.hostname) ? r.split(',') : RELAYS; } catch { return RELAYS; } };      // another relay only for tests on one's own computer
export const newCode = () => { const b = crypto.getRandomValues(new Uint8Array(12)); return [...b].map((x, i) => (i && i % 4 === 0 ? '-' : '') + ABC[x & 31]).join(''); };
export const readCode = (s) => { const q = String(s || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, ''); return q.length === 12 && [...q].every((c) => ABC.includes(c)) ? q.replace(/(....)(?=.)/g, '$1-') : null; };
const hours = (s) => (s >= 5400 ? `${Math.round(s / 3600)} h` : `${Math.max(1, Math.round(s / 60))} min`);

export class Guild {
  constructor(game) { this.g = game; const m = this.me = kept(ME, {}); this.pk = m.pk || ''; this.heard = new Map(); this.S = null; this.dirty = true; this.t = 0; this.st = { up: 0, of: 0, ready: false }; this.told = false; this.waits = new Map(); this.n = 0; this.seed(); }
  get on() { return !!this.me.on; }
  get can() { return this.on || this.g.work.C.has('drive'); }
  get list() { return artefacts(season(secs()).n); }
  seed() { this.pick = { n: [any(32), any(32)], s: [any(32), any(32), any(TINTS.length), any(SIGNS)] }; }
  store() { keep(ME, this.me); }

  // ---- the line to the others
  begin() {
    if (!this.on || this.w) return; const now = secs(), s = season(now), since = s.from - LENGTH; for (const m of kept(HEARD, [])) if (m?.id && m.at >= since && sound(m.d)) this.heard.set(m.id, m); const mine = (this.me.raw || []).filter((e) => e.created_at >= since); this.me.raw = mine;
    try { this.w = new Worker(new URL('../net/post.js', import.meta.url), { type: 'module' }); } catch (e) { console.warn('guild:', e); return; } this.w.onmessage = (e) => this.hear(e.data); this.w.onerror = (e) => console.warn('guild:', e.message);
    this.w.postMessage({ start: { sk: this.me.sk, relays: here(), since, known: [...this.heard.keys()], mine } }); if (this.me.said && this.me.said < s.from) this.say({ k: 'join', n: this.me.n, s: this.me.s || undefined }, this.me.code);      // a new season: one is still here
  }
  end() { this.w?.postMessage({ stop: 1 }); const w = this.w; this.w = null; setTimeout(() => w?.terminate(), 300); }
  hear(d) {
    if (d.me) { this.pk = d.me; if (this.me.pk !== d.me) { this.me.pk = d.me; this.store(); } } if (d.state) { this.st = d.state; this.dirty = true; }
    if (d.got) { for (const m of d.got) { const q = sound(m?.d); if (q) this.heard.set(m.id, { id: m.id, pk: m.pk, at: m.at, d: q }); } this.dirty = true; this.fresh = true; } if (d.event) { (this.me.raw = this.me.raw || []).push(d.event); this.store(); } if (d.sent) { this.waits.get(d.sent)?.(true); this.waits.delete(d.sent); } if (d.failed !== undefined && d.failed !== '') { this.waits.get(d.failed)?.(false); this.waits.delete(d.failed); }
  }
  say(d, code = null) { return new Promise((r) => { if (!this.w) return r(false); const key = `m${++this.n}`; this.waits.set(key, r); this.w.postMessage({ say: d, code, key }); if (d.k === 'join') { this.me.said = secs(); this.store(); } }); }

  // ---- who one is. how: { n } alone | { n, s } a new guild | { n, code } one that is there
  async join({ n, s = null, code = null }) {
    const m = this.me; if (!m.sk) { const b = crypto.getRandomValues(new Uint8Array(32)); b[0] &= 127; m.sk = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''); } m.on = 1; m.n = n; if (!this.w) { this.store(); this.begin(); } let c = null; if (s) c = newCode(); else if (code && !(c = readCode(code))) return 'This is not a guild code';
    const was = { code: m.code, s: m.s }; m.code = c; m.s = s || (c ? [0, 0, 0, 0] : null);
    if (c && !s) { const id = await this.idOf(c); for (let i = 0; i < 40 && !this.find(id); i++) { if (this.st.ready && i > 6) break; await new Promise((r) => setTimeout(r, 250)); } const G = this.find(id), full = G && !G.members.includes(this.pk) && G.members.length >= MOST; if (!G || full) { Object.assign(m, was); this.store(); return full ? 'This guild has five players already' : this.st.up ? 'No guild has this code' : 'No connection. Try again later'; } m.s = G.spec; }
    this.store(); const ok = await this.say({ k: 'join', n, s: m.s || undefined }, c); if (!ok) { Object.assign(m, was); this.store(); return 'It did not work. Try again'; } this.count(); this.g.bus.emit('guild', { kind: 'join' }); this.told = true; this.keepSeen(); return '';
  }
  async idOf(code) { const { keyOf } = await import('../net/post.js'); return (await keyOf(code)).pk; }
  find(id) { this.count(); return this.S?.guilds.get(id) || null; }
  async rename(n) { this.me.n = n; this.store(); await this.say({ k: 'join', n, s: this.me.s || undefined }, this.me.code); }
  async leave() { this.me.code = null; this.me.s = null; this.store(); await this.say({ k: 'join', n: this.me.n }); this.count(); }

  // ---- the count
  count() { this.dirty = false; const now = secs(); this.S = this.on ? count([...this.heard.values()], now) : null; this.at = now; return this.S; }
  get mine() { const p = this.S?.players.get(this.pk); return p ? p.guild || solo(this.pk) : null; }
  holds(i) { return !!this.mine && this.S?.held[i]?.guild === this.mine; }
  bonus(id) { return this.on && (this.S ? this.list.some((a) => a.bonus === id && this.holds(a.i)) : false); }
  get given() { return !!this.S?.gave.has(`${this.pk} ${dayOf(secs())}`); }
  nameOf(id) { return this.S?.guilds.get(id)?.name || (id === solo(this.pk) ? whoName(this.me.n) : 'Somebody'); }
  tintOf(i) { const h = this.S?.held[i]; return h ? this.S.guilds.get(h.guild)?.tint || null : null; }

  // ---- a load
  // what one has that this artefact takes, the best first
  loads(i) { const a = this.list[i], g = this.g, L = []; for (const [from, S] of [['satchel', g.satchel], ['ship', g.shelf]]) for (const it of S || []) { const l = propsOf(it)?.[a.prop] || 0; if (l > 0) L.push({ it, from: S, where: from, level: l, count: Math.min(LOAD, it.count || 1), points: worth(l, it.count || 1) }); } return L.sort((x, y) => y.points - x.points); }
  async give(i, x) {
    if (this.giving || this.given || !x || !this.near || this.near.i !== i) return false; this.giving = true; const n = Math.min(LOAD, x.it.count || 1), ok = await this.say({ k: 'give', a: i, l: x.level, c: n, m: x.it.kind }); this.giving = false; if (!ok) return false;
    x.it.count = (x.it.count || 1) - n; if (x.it.count <= 0) { const k = x.from.indexOf(x.it); if (k >= 0) x.from.splice(k, 1); } this.count(); this.told = true; this.keepSeen(); this.g.known.loads = (this.g.known.loads || 0) + 1; this.g.goals.t = 0; this.g.bus.emit('guild', { kind: 'give' }); this.g.save(); return true;
  }

  // does the nose point at it? Only then do the keys mean the artefact; anywhere else one picks a star and leaves as always
  _ahead(a, w) { const d = this.g.deep.nose(this._d || (this._d = [0, 0, 1])), x = a.at[0] - w[0], y = a.at[1] - w[1], z = a.at[2] - w[2]; return x * d[0] + y * d[1] + z * d[2] > 0.82 * Math.hypot(x, y, z); }

  // ---- every frame, but it does little
  update(dt) {
    const g = this.g, D = g.deep; if (!this.begun && g.started) { this.begun = true; this.begin(); } if (!g.face._gp && this.can) g.face.guildPage(); this.near = this.ahead = null; if (D.on) { const w = D.pos; for (const a of this.list) { const d = Math.hypot(w[0] - a.at[0], w[1] - a.at[1], w[2] - a.at[2]); if (d < a.r * 1.9) this.near = a; } this.ahead = this.near && this._ahead(this.near, w) ? this.near : null; if (this.near && !g.known.artefact) { g.known.artefact = 1; g.goals.t = 0; } }
    if (this.dirty && this.t > 1) this.t = 1; if ((this.t -= dt) > 0) return; this.t = this.dirty ? 1 : 20; const was = this.look; if (this.on && (this.dirty || secs() - this.at > 18)) this.count(); this.look = JSON.stringify([this.list[0].id, this.S?.held.map((h) => h?.guild), this.S?.over.map((o) => o.size)]); if (this.look !== was || g.artefacts !== this.shown) { this.shown = g.artefacts; this.paint(); }
    if (this.fresh && this.on) { this.fresh = false; const L = [...this.heard.values()].sort((a, b) => a.at - b.at).slice(-2500); keep(HEARD, L); } if (this.S && (this.st.ready || this.told)) this.tell();
  }
  paint() { const A = this.g.artefacts; if (A) A.set(this.list.map((a) => ({ id: a.id, kind: a.kind, seed: a.seed, at: a.at, r: a.r, color: this.tintOf(a.i), heat: this.S?.over[a.i].size ? 1 : 0 }))); const s = this.g.ship; s?.wear?.(this.bonus('hull') ? tintMine(this) : null, this.badge()); }
  badge() { const w = this.me.won?.[this.me.won.length - 1]; return w ? { sign: w.sign, tint: w.tint, rows: signRows(w.sign) } : null; }
  keepSeen() { this.me.seen = secs(); this.store(); }
  // what has happened to one's own guild since one last looked; a few words, the rest is on the page
  tell() {
    const S = this.S, now = secs(), me = this.mine; this.told = true; this.crown(); if (!me) return; const from = this.me.seen || now, L = S.news.filter((x) => x.at > from && x.at <= now && x.pk !== this.pk).map((x) => this.line(x, true)).filter(Boolean); this.me.seen = now; if (L.length || now - (this.seenAt || 0) > 120) { this.seenAt = now; this.store(); } if (!L.length) return;
    const b = this.g.bus; for (const text of L.slice(-2)) b.emit('notice', { text, guild: 1 }); if (L.length > 2) b.emit('notice', { guild: 1, text: `${L.length - 2} more in the book, page Guild` }); b.emit('guild', { kind: 'news' });
  }
  line(x, own = false) {
    const S = this.S, me = this.mine, a = x.a >= 0 ? artefacts(S.n)[x.a].name : '', who = x.pk ? S.players.get(x.pk)?.name || 'Somebody' : '', ours = !!me && x.guild === me, off = !!me && x.from === me, G = this.nameOf(x.guild);
    if (x.what === 'give') return ours ? `${who} gave ${a} ${x.points} points` : own ? '' : `${G} gave ${a} ${x.points} points`; if (x.what === 'join') return ours && x.pk !== this.pk ? `${who} has joined your guild` : '';
    if (x.what === 'over') return ours ? `You lead at ${a}. Stay ahead for 24 h to take it` : off ? `${G} leads at ${a}. You have 24 h to answer` : own ? '' : `${G} leads at ${a}`; if (x.what === 'take') return ours ? `${a} is yours now` : off ? `${G} took ${a} from you` : own ? '' : `${G} took ${a}`; return '';
  }
  // the season before: who held longest in all. Whoever gave for it keeps its sign for good
  crown() {
    const n = this.S.n - 1; if (n < 1 || this.me.crowned === n || !this.st.ready) return; const P = count([...this.heard.values()], secs(), n), first = standing(P)[0]; this.me.crowned = n; const w = first && P.news.some((x) => x.what === 'give' && x.guild === first.id && x.pk === this.pk); if (w) { (this.me.won = this.me.won || []).push({ n, name: first.guild.name, sign: first.guild.sign, tint: first.guild.tint }); this.g.bus.emit('notice', { guild: 1, text: `Your guild won season ${n}. Its sign is on your ship` }); this.look = ''; } else if (first) this.g.bus.emit('notice', { guild: 1, text: `${first.guild.name} won season ${n}. New artifacts are here` }); this.store();
  }

  // ---- the page
  page() {
    const g = this.g, now = secs(), se = season(now); if (this.on) this.count(); const S = this.S, me = this.mine, G = me ? S.guilds.get(me) : null, pts = (i, id) => Math.round(S?.points[i].get(id) || 0);
    const list = this.list.map((a) => { const h = S?.held[a.i] || null, over = h ? [...S.over[a.i]].sort((x, y) => x[1] - y[1])[0] : null, ours = !!h && h.guild === me, left = over ? hours(Math.max(0, over[1] + HOLDOUT - now)) : ''; const best = h ? pts(a.i, h.guild) : 0, own = me ? pts(a.i, me) : 0;
      return { i: a.i, name: a.name, prop: a.prop, says: SAYS[a.bonus], tint: this.tintOf(a.i), sign: h ? S.guilds.get(h.guild)?.sign : null, holder: h ? (ours ? 'You hold it' : `Held by ${this.nameOf(h.guild)}`) : this.on ? 'Nobody holds it' : '', ours, points: best, own, state: !over ? '' : over[0] === me ? `Yours in ${left} if you stay ahead` : ours ? `${this.nameOf(over[0])} takes it in ${left}` : `${this.nameOf(over[0])} takes it in ${left}`, danger: ours && !!over, far: g.deep.distTo(-1 - a.i), here: this.near?.i === a.i }; });
    return { on: this.on, joined: !!this.me.said, line: !this.on ? '' : this.st.ready ? '' : this.st.up ? 'Reading messages' : 'No connection', season: se.n, left: Math.ceil((se.to - now) / 86400), list, given: this.given, near: this.near?.i ?? null, loads: this.near ? this.loads(this.near.i) : [], me: { name: whoName(this.me.n || this.pick.n), n: this.me.n || null }, code: this.me.code || null,
      guild: this.me.s && this.me.code ? { name: G && !G.solo ? G.name : guildName(this.me.s), tint: tint(this.me.s), sign: this.me.s[3], members: (G?.members || []).map((p) => ({ name: S.players.get(p)?.name || '', me: p === this.pk })) } : null, ranks: S ? standing(S).slice(0, 6).map((x) => ({ name: x.guild.name, tint: x.guild.tint, sign: x.guild.sign, time: hours(x.secs), me: x.id === me })) : [], news: S ? S.news.filter((x) => x.at <= now).slice(-40).reverse().map((x) => ({ text: this.line(x), ago: hours(now - x.at) })).filter((x) => x.text).slice(0, 8) : [], won: this.me.won || [],
      canFly: g.mode === 'helm' || g.flight.landed, onJoin: (o) => this.join(o), onLeave: () => this.leave(), onGive: (i, x) => this.give(i, x), onFly: (i) => { g.ui.close(); g.goTo(-1 - i); if (g.flight.landed || g.mode !== 'helm') g.bus.emit('notice', { guild: 1, text: 'Target set. Sit in the pilot seat and take off' }); } };
  }
}
const tintMine = (q) => q.S?.guilds.get(q.mine)?.tint || (q.me.s ? tint(q.me.s) : [1, 1, 1]);

