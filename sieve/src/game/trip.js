// One trip: from the ramp of the ship, or the door of a dome, until one is back in either. What the satchel gained on the way is carried, and can be lost;
// the moment one is home all of it is safe. Whoever falls loses half of what was carried (the user's decision, 2026-12-28). Weapons, forms, gear and what is aboard always stay.
//
//   new Trip(game, kept, pack)      pack: what older saves kept with the fight      update(dt) every frame      save() -> what is kept      home: is one safe now?
//   carried() -> [{ item, n, fresh }] what would be at stake now, the newest first      lose() -> [{ item, n, left }] half of it, gone      fell(rows, wake) tells it, and wakes one when it has been read
//   hold(on, dt) -> true when one has just been taken home      homeward(h) starts the way back at once, to something one has built (h) or to the ship (null)      cut() a hit breaks it off      way { k 0..1, cut 0..1 } for the screen
import { markName } from '../craft/goods.js';

export const SAFE = new Set(['water', 'brew', 'note', 'echo', 'specimen']), HOME = 2.4, LONG = 60;      // kinds that are never lost; how many seconds the way back takes; from how many seconds out on coming home is worth a summary
const keyOf = (it) => `${it.kind} ${it.species ?? it.seed}`, CYAN = [0.55, 0.9, 1];
export class Trip {
  constructor(game, kept = null, pack = null) {
    this.g = game; this.pack = kept?.pack || pack || null; this.t = kept?.t || 0; this.kills = kept?.kills || 0; this.news = new Set(kept?.news || []); this.won = kept?.won || []; this.home = null; this.k = 0; this.going = null; this.off = 0; this.held = false; this.fall = null;
    const on = (e, f) => game.bus.on(e, (d) => { if (!this.home) f(d); }), won = (o) => { this.won.push(o); if (this.won.length > 12) this.won.shift(); };
    on('gather', (d) => { if (d.first && d.item) this.news.add(keyOf(d.item)); }); on('fight-fell', (d) => { if (!d.by?.gun) this.kills++; }); on('fight-form', (d) => won({ kind: 'form', name: d.form.name || d.form.spec?.name, tint: d.form.spec?.colors?.glow })); on('look', (d) => won({ kind: 'look', name: 'Weapon look', id: d.id }));
  }
  save() { return { pack: this.pack, t: Math.round(this.t), kills: this.kills, news: [...this.news], won: this.won }; }
  _count() { const o = {}; for (const it of this.g.satchel) o[keyOf(it)] = it.count || 1; return o; }
  _anew() { this.pack = this._count(); this.t = this.kills = 0; this.news.clear(); this.won = []; }
  carried() { const P = this.pack || {}, L = []; for (const it of this.g.satchel) { const n = (it.count || 1) - (P[keyOf(it)] || 0); if (n > 0) L.push({ item: it, n, fresh: this.news.has(keyOf(it)) }); } return L.reverse(); }
  get risk() { return this.home === false ? this.carried().reduce((s, c) => s + (SAFE.has(c.item.kind) ? 0 : c.n), 0) : 0; }
  // half of each, and never a single piece. Nothing at all until the first upgrade of a weapon
  lose() { const L = []; for (const c of this.g.fight?.wild?.green ? [] : this.carried()) { const n = Math.floor(c.n / 2); if (SAFE.has(c.item.kind) || n < 1) continue; c.item.count = (c.item.count || 1) - n; L.push({ item: c.item, n, left: c.n - n }); } if (L.length) { this.g.work.changed = true; this.g.face?.contents?.(); } this._end = { t: this.t, kills: this.kills }; this._anew(); return L; }
  fell(rows, wake) { const T = this.g.ui?.tally; if (!T) { wake(); return; } this.fall = wake; T.show({ kind: 'lost', rows, ...this._end }); }
  // ---- the way back
  homeward(h) { if (!h && !this.g.acts.faraway()) return this.g.acts.travel(null); this.going = { h }; this.k = 0; this.off = 0; this.g.bus.emit('home-go', { pos: this.g.walker.pos }); return true; }
  cut() { if (this.k <= 0.02 && !this.going) return; this.k = 0; this.going = null; this.off = 1; this.held = true; this.g.bus.emit('home-cut', { pos: this.g.walker.pos }); }
  // on: is the key held? One that was broken off has to be let go first
  hold(on, dt) {
    const g = this.g, G = this.going; if (!on) this.held = false; if (G && (g.mode !== 'foot' || g.walker.inside || !g.place)) this.going = null; const go = !!this.going || (on && !this.held);
    if (!go) { this.k = Math.max(0, this.k - dt * 2.5); return false; } if (this.k <= 0 && !G) g.bus.emit('home-go', { pos: g.walker.pos }); this.k += dt / HOME; this._light(dt); if (this.k < 1) return false; const h = this.going?.h || null; this.k = 0; this.going = null; this.held = true; g.bus.emit('home-gone', { pos: g.walker.pos }); g.acts.travel(h); return true;
  }
  // rings that rise about one, faster toward the end, and sparks drawn in
  _light(dt) {
    const F = this.g.fight, w = this.g.walker, k = this.k, u = [w.up.x, w.up.y, w.up.z]; if (!F?.X) return; F.X.mark(w.pos, u, { r: 1.7, kind: 'ring', k, color: CYAN, power: 0.7 + k }); this.turn = (this.turn || 0) + dt * (0.6 + 1.7 * k);
    for (let i = 0; i < 3; i++) { const f = (this.turn + i / 3) % 1, h = f * 2.3, r = 0.95 - 0.35 * f; F.X.mark([0, 1, 2].map((j) => w.pos[j] + u[j] * h), u, { r, kind: 'wave', k: 0.5, color: CYAN, power: (0.5 + 1.1 * k) * Math.sin(Math.PI * f) }); } F.X.glow(F.you.mid, CYAN, 1.4 + 1.6 * k, 0.1 + 0.22 * k); if ((this.sp = (this.sp || 0) - dt) < 0) { this.sp = 0.12 - 0.07 * k; F.burst('heal', w.pos, CYAN, 0.5); }
  }
  get way() { return this.k > 0.01 || this.off > 0 ? { k: this.k, cut: this.off } : null; }
  // ---- every frame
  update(dt) {
    const g = this.g, F = g.fight, T = g.ui?.tally; this.off = Math.max(0, this.off - dt / 1.1); if (this.fall) { const I = g.input; if (T && !T.on) { const f = this.fall; this.fall = null; f(); } else if (T && (I.raw('use') || I.raw('jump') || I.raw('esc') || I.raw('strike') || I.raw('back'))) T.next(); return; }
    if (T?.on && g.input.idle < 0.05 && ['use', 'jump', 'ring', 'strike', 'esc'].some((a) => g.input.raw(a))) T.next();
    const home = g.mode !== 'foot' || g.walker.inside || !!g.housed; if (F?.lostT) return; if (!home) { if (this.home || !this.pack) this._anew(); this.t += dt; if (!this.told && !F?.armed && (this.look = (this.look || 0) - dt) < 0) { this.look = 2; if (this.risk > 9) { this.told = true; g.face?.hint('carry'); } } } else if (this.home === false) { const rows = this.carried(), won = this.won; if (rows.length || won.length) { const d = { kind: 'home', rows, won, t: this.t, kills: this.kills, where: g.housed ? 'base' : 'ship' }, n = g.work.cost(), C = g.work.C, id = C.pin ? C.pin.t === 'good' && C.pin.id : g.goals?.at?.plan; if (n.length && !g.work.lacks().length) d.next = id ? `You can order: ${markName(id, C.level(id) + 1)}` : 'You can upgrade your weapon'; g.bus.emit('trip-home', d); if (won.length || rows.length > 2 || this.t > LONG || rows.some((r) => r.fresh)) T?.show(d); else for (const r of rows) g.ui?.feed.put({ key: `safe ${keyOf(r.item)}`, item: r.item, name: r.item.name, n: r.n, sub: 'Saved', good: true }); } this._anew(); }
    this.home = home;
  }
}
