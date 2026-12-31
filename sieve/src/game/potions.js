// Potions in play: two kinds at the belt, three bottles of each, drunk on the run with X and Z. What each does is in craft/potion.js; here is what one has, what is at work,
// the gulp, and the empty bottle: thrown at whoever is near, it breaks, and what was left in it does to them what the potion is of.
//   belt [{ potion, n } | null x2]      stock: more of them, aboard      on: [{ ...potion, left }] at work, two at most: a third takes the place of the oldest
//   E: sum() of those at work, for the fight, the body and the tools      big 0..1: how much of a giant one is      gulp 0..1 | 0: how far a gulp is (seeker/poses.js), bottle: whose
//   sip(i) -> did it      make([item x3]) one brew -> { ...potion, fresh } | null      put(slot, key) from the stock      kitchen() opens the page, page() what is on it      hud(s)
import { clamp, damp, norm } from '../core/math.js';
import { brew, sum, slotOf, keyOf, secsOf, EFFECTS, LIMIT, COFFEE } from '../craft/potion.js';
import { bottleMesh } from '../seeker/tools.js';
import { ELEMENTS } from '../fight/shots.js';

const GULP = 0.55, SWALLOW = 0.5, THROW = 0.66, REACH = 2.8, FALL = 12, THROWN = 9, KEYS = ['sip0', 'flask'], P = [0, 0, 0], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export class Potions {
  constructor(game, saved) {
    this.g = game; const ok = (p) => p && EFFECTS[p.id] && p.k >= 1 && p.k <= 3 && p.secs > 0, S = saved || {}; this.belt = [0, 1].map((i) => (ok(S.belt?.[i]?.potion) ? S.belt[i] : null)); this.stock = (S.stock || []).filter((x) => ok(x?.potion) && x.n > 0); this.on = (S.on || []).filter((p) => ok(p) && p.left > 0).slice(-2); this.E = sum(this.on); this.big = 0; this.gulp = 0; this.bottle = null; this.now = null; this.out = null; this.crush = 0; this.wait = 0; game.bus?.on?.('trip-home', () => this._fill());
  }
  save() { return { belt: this.belt, stock: this.stock, on: this.on }; }
  _changed() { const g = this.g; this.E = sum(this.on); g.work?.apply();  }
  // ---- having them
  count(key) { return this.belt.reduce((n, b) => n + (b?.potion.key === key ? b.n : 0), 0) + (this.stock.find((x) => x.potion.key === key)?.n || 0); }
  _store(p, n) { if (n < 1) return; const x = this.stock.find((q) => q.potion.key === p.key); if (x) x.n += n; else this.stock.push({ potion: p, n }); }
  // what is aboard fills up what is at the belt
  _fill() { for (const b of this.belt) { if (!b) continue; const x = this.stock.find((q) => q.potion.key === b.potion.key); if (!x) continue; const n = Math.min(LIMIT - b.n, x.n); b.n += n; x.n -= n; if (x.n <= 0) this.stock.splice(this.stock.indexOf(x), 1); } }
  // the other place holds the same already: they change places
  _lay(slot, p, n) { const was = this.belt[slot], o = this.belt[1 - slot]; if (was?.potion.key === p.key) { this._store(p, n); return this._fill(); } if (o?.potion.key === p.key) { this.belt[1 - slot] = was; this.belt[slot] = o; this._store(p, n); return this._fill(); } if (was) this._store(was.potion, was.n); this.belt[slot] = { potion: p, n: Math.min(LIMIT, n) }; this._store(p, n - LIMIT); this._fill(); }
  get long() { return this.g.work.perk.meal * this.g.work.C.stat('cooker', 'long', 1); }
  // three pieces, some of them perhaps of one heap: all three have to be there. It goes to the belt if its like or an empty place is there, else into the stock
  make(items) {
    const g = this.g, C = g.work.C, need = new Map(), p = brew(items, { long: this.long }); if (!p) return null; for (const it of items) need.set(it, (need.get(it) || 0) + 1); for (const [it, n] of need) if ((it.count ?? 1) < n) return null; for (const [it, n] of need) it.count = (it.count ?? 1) - n; g.work._spent();
    const B = this.belt, at = (f) => B.findIndex(f), like = at((b) => b?.potion.key === p.key), free = at((b) => !b?.n), slot = like >= 0 ? like : free, n = C.stat('cooker', 'bottles', 3); if (slot < 0) this._store(p, n); else this._lay(slot, p, n); const mix = keyOf(items.map(slotOf)), fresh = !C.mixes[mix], first = !g.known[`p_${p.id}`]; C.mixes[mix] = 1; g.known[`p_${p.id}`] = 1; g.work.changed = true; g.bus.emit('potion-made', { potion: p, kind: p.id, slot, first }); g.save(); return { ...p, fresh };
  }
  put(slot, key) { const x = this.stock.find((q) => q.potion.key === key); if (!x) { if (this.belt[1 - slot]?.potion.key !== key) return false; this.belt.reverse(); this.g.save(); return true; } this.stock.splice(this.stock.indexOf(x), 1); this._lay(slot, x.potion, x.n); this.g.save(); return true; }
  kitchen() { if (this.g.ui) this.g.ui.open('pot'); else this.g.acts.coffee(null); }
  page() {
    const g = this.g; this._fill(); return { ...g.work.page('pot'), belt: this.belt, stock: this.stock, bottles: g.work.C.stat('cooker', 'bottles', 3), secs: (id) => secsOf(id, this.long), brew: (L) => brew(L, { long: this.long }), onBrew: (L) => this.make(L), onPut: (slot, key) => this.put(slot, key), onCoffee: () => { g.ui.close(); g.acts.coffee(null, () => this.take(COFFEE)); } };
  }
  // ---- drinking
  get can() { const g = this.g, w = g.walker; return g.mode === 'foot' && !w.inside && !w.sitting && !g.scene && !g.ride?.on && !g.gate?.in && !g.fight?.lostT && !g.build?.on && !this.now; }
  sip(i) {
    const b = this.belt[i], g = this.g; if (!b || !this.can || (i === 0 && g.walker.mode === 'swim')) return false; if (b.n < 1) { if (this.wait <= 0) { this.wait = 1; g.bus.emit('ui-no', {}); } return false; } b.n--; this.now = { p: b.potion, t: 0, drunk: false, gone: false }; this.bottle = b.potion; g.bus.emit('potion-gulp', { potion: b.potion, slot: i, fight: !!g.fight?.armed }); return true;
  }
  // it is down: from now on it works. The same again only begins anew
  take(p) { const i = this.on.findIndex((x) => x.id === p.id); if (i >= 0) this.on.splice(i, 1); else if (this.on.length > 1) this.g.bus.emit('potion', { potion: this.on.shift(), on: false }); this.on.push({ ...p, left: p.secs }); this._changed(); const F = this.g.fight; if (F?.place && p.key !== 'coffee') { F.ringOut(F.you.pos, 2.4, p.tint); F.burst('heal', F.you.mid, p.tint, 1.4); } this.g.bus.emit('potion', { potion: p, on: true }); this.g.save(); }
  end(id) { const i = this.on.findIndex((x) => x.id === id); if (i < 0) return; const p = this.on.splice(i, 1)[0]; this._changed(); this.g.bus.emit('potion', { potion: p, on: false }); }
  keys() { const I = this.g.input; for (let i = 0; i < 2; i++) if (this.belt[i] && I.hit(KEYS[i])) this.sip(i); }
  update(dt, busy) {
    const g = this.g; this.wait -= dt; if (!busy) this.keys(); let gone = false; if (!g.scene && !busy) for (let i = this.on.length - 1; i >= 0; i--) { const p = this.on[i]; if ((p.left -= dt) <= 0) { this.on.splice(i, 1); gone = true; g.bus.emit('potion', { potion: p, on: false }); } } if (gone) this._changed(); this.big = damp(this.big, this.E.giant && g.mode === 'foot' && !g.walker.inside ? 1 : 0, 7, dt); if (this.big < 0.002) this.big = 0;
    const N = this.now; if (N) { N.t += dt / GULP; this.gulp = clamp(N.t, 0.001, 1); if (!N.drunk && N.t >= SWALLOW) { N.drunk = true; this.take(N.p); } if (!N.gone && N.t >= THROW) { N.gone = true; this._throw(N.p); } if (N.t >= 1) { this.now = null; this.gulp = 0; this.bottle = null; } } this._flies(dt); if (this.big > 0.7) this._tread(dt);
  }
  get held() { return this.now && !this.now.gone ? this.bottle : null; }
  // ---- the empty bottle: at whoever is near, else a few steps ahead
  _throw(p) {
    const g = this.g, F = g.fight, w = g.walker, u = [w.up.x, w.up.y, w.up.z]; if (!F?.place) return; const f = [w.view.x, w.view.y, w.view.z], from = [0, 1, 2].map((i) => w.pos[i] + u[i] * 1.5 * (1 + this.big) + f[i] * 0.4), T = F.arms.nearest('you', w.pos, 9), to = T ? T.at?.(0)?.slice?.() || T.pos.slice() : [0, 1, 2].map((i) => w.pos[i] + f[i] * 4.5); if (!T) F.drop(to); const d = far(from, to), s = Math.max(0.28, d / THROWN), v = [0, 1, 2].map((i) => (to[i] - from[i]) / s + u[i] * 0.5 * FALL * s);
    this._show(p); this.out = { p, pos: from.slice(), v, t: 0, s: s + 1.5, spin: 0 };
  }
  _show(p) { const g = this.g; if (this.glass) g.stage.remove(this.glass); this.glass = bottleMesh(p); this.at = [0, 0, 0]; g.stage.add(this.glass, this.at); this.glass.visible = true; }
  _flies(dt) {
    const o = this.out; if (!o) return; const F = this.g.fight, u = norm(o.pos); if (!F?.place) { this._away(); return; } o.t += dt; for (let i = 0; i < 3; i++) { o.v[i] -= u[i] * FALL * dt; o.pos[i] += o.v[i] * dt; this.at[i] = o.pos[i]; } this.glass.rotation.set(o.t * 13, o.t * 5, 0); F.X.tail(o.pos, [0, 1, 2].map((i) => o.pos[i] - o.v[i] * 0.05), o.p.tint, 0.05, 0.7);
    let hit = F.above(o.pos) < 0.06 || o.t > o.s; if (!hit) for (const b of F.actors) if (b.side === 'wild' && !b.dead && F.arms.touch(b, o.pos, o.pos, 0.15)) { hit = true; break; } if (hit) this._break(o);
  }
  _away() { this.out = null; if (this.glass) { this.g.stage.remove(this.glass); this.glass = null; } }
  _break(o) {
    const F = this.g.fight, S = EFFECTS[o.p.id].splash, at = o.pos.slice(), el = ELEMENTS[S] ? S : '', c = o.p.tint, k = 0.8 + 0.4 * o.p.k; this._away(); F.burst('glass', at, c, 1); let n = 0;
    if (S) { F.spill = true; n = F.arms.area({ by: F.you, side: 'you', at, r: REACH, dmg: 9 * k, mix: null, element: el, push: el ? 3 : 9, heavy: el ? 0.3 : 0.9, tint: c, hush: true }); F.spill = false; F.ringOut(at, REACH, c); if (el) F.arms.pool({ side: 'you', by: F.you, at, r: 1.9, secs: 3.5, dmg: 3 * k, mix: null, element: el, tint: c }); } this.g.bus.emit('potion-broke', { potion: o.p, pos: at, n, element: el });
  }
  // what is small does not outlive a giant's foot
  _tread(dt) { const F = this.g.fight, w = this.g.walker; if ((this.crush -= dt) > 0 || !F?.place || w.speed < 1.5 || !w.ground) return; this.crush = 0.3; F.burst('dust', w.pos, [1, 1, 1], 1.8); F.shake(w.pos, 0.16); for (const b of F.actors) if (b.side === 'wild' && !b.dead && b.spec.cls === 'small' && far(b.pos, w.pos) < 2.4 + b.half) { for (let i = 0; i < 3; i++) P[i] = b.mid[i] - w.pos[i]; F.harm(b, { side: 'you', by: F.you, dmg: 34, mix: null, element: '', push: 7, heavy: 1, dir: norm(P), pos: b.mid.slice(), tread: true }); } }
  // ---- signs
  hud(s) {
    s.potions = null; const g = this.g; if (g.scene || !this.on.length && !this.belt[0] && !this.belt[1]) return; const o = this._h || (this._h = { on: [], belt: this.belt, show: false, now: 0 }); o.belt = this.belt; o.on = this.on; o.show = g.mode === 'foot' && !g.walker.inside && !g.walker.sitting && !g.ride?.on && !g.build?.on; o.swim = g.walker.mode === 'swim'; o.now = this.now ? this.gulp : 0; s.potions = o;
  }
}
