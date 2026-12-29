// Being ready: what you carry in the flask, the buttons on your coat, the places and creatures
// that ask who you are. Nothing here punishes: it shows what is missing, and in the end you
// wake up by the coffee machine.
import { clamp, damp } from '../core/math.js';
import { ranked } from '../essence/essence.js';

export const have = (S, t) => (S.have ? S.have(t) : S.chord[t] || 0);
export class Ready {
  constructor(game) { this.g = game; this.close = 0; this.was = null; this.told = new Set(); this.hs = {}; this.fs = {}; this.k = 1; }
  // ---- the flask: one mix, taken along, for three minutes
  fill(b) { const g = this.g; g.flask = { ...b, tone: ranked(b.chord)[0] }; g.bus.emit('notice', { text: `It is in the drink bottle. ${g.ui?.touchscreen ? 'Drink' : 'Z'} when you need it.` }); g.save(); }
  sip() {
    const g = this.g, S = g.self, b = g.flask; if (!b || !S.sip) { if (!b) g.face.tell('The drink bottle is empty. Fill it at the drink machine.'); return; } const was = this._sees(); g.flask = null; S.sip(b); g.acts.act('drink', 2.2); g.bus.emit('flask', { on: true, brew: b }); this._changed(was); g.save();
  }
  _sees() { const S = this.g.self; return [0, 1, 2, 3, 4, 5, 6, 7].map((t) => S.sees(t)); }
  _changed(was) { const g = this.g, S = g.self, now = []; for (let t = 1; t < 8; t++) if (S.sees(t) !== was[t]) { g.bus.emit('veil', { tone: t, open: S.sees(t) }); if (S.sees(t)) now.push(t); } if (now.length) g.place?.planet.grow?.(g.mode === 'foot' ? g.walker.pos : g.flight.pos, now); g.body3?.setSelf(S); g.acts.pairs(); }
  // how far a ring with this one can close: 1 all the way
  cap(need) { if (!need) return 1; const h = have(this.g.self, need.tone); return h >= need.amount ? 1 : clamp(0.35 + 0.5 * h / need.amount, 0.35, 0.86); }
  part(need) { return need ? clamp(have(this.g.self, need.tone) / need.amount, 0, 1) : 1; }

  update(dt) {
    this.n = (this.n || 0) + 1; if (this.n % 40 === 0) this._spot(); const g = this.g, S = g.self, b = S.dose; if (b && S.tickDose) { const was = (this.tick = (this.tick || 0) + 1) && b.left < dt * 2 ? this._sees() : null; if (S.tickDose(dt)) { g.bus.emit('flask', { on: false }); if (was) this._changed(was); else g.acts.pairs(); g.save(); } }
    const H = g.place?.parts.holds, on = g.mode === 'foot' && !g.walker.inside && !g.gate.in, at = on && H ? H.at : null; let want = 0;
    if (at) {
      const t = at.hold.tone, h = have(S, t); this.k = clamp(h / Math.max(0.01, at.asks), 0, 1); const ready = this.k >= 1;
      if (this.was !== at.hold) { this.was = at.hold; g.bus.emit('hold-rim', { hold: at.hold, ready }); const L = g.mods.words?.HOLD?.[t]; if (L && !this.told.has(at.hold.id)) { this.told.add(at.hold.id); g.face.tell(L.line); } if (!ready) g.face.hint('hold'); }
      if (!ready) want = 1; this.rate = 0.028 + 0.1 * (1 - this.k) * (0.4 + at.depth); this.tone = t;
    } else if (this.was) this.was = null;
    this.close = want ? Math.min(1, this.close + this.rate * dt) : damp(this.close, 0, 1.1, dt); if (this.close < 0.004) this.close = 0; if (this.close >= 1) this.lost();
  }
  // too long: you wake aboard, nothing gone but the walk
  lost() { const g = this.g, t = this.tone, hold = this.was; this.close = 0; this.was = null; g.gate.fade = 1; g.gate.later(0.9, () => { g.gate.fade = -1; g.acts._toCoffee(); g.bus.emit('hold-lost', { hold }); const L = g.mods.words?.HOLD?.[t]; if (L) g.face.tell(L.back); g.save(); }); }
  // the button in the middle
  button(hold) { const g = this.g, S = g.self, was = this._sees(), H = g.place.parts.holds, first = !(S.buttons?.length); H.take(hold); (g.place.memory.holds = g.place.memory.holds || []).push(hold.id); S.buttons = S.buttons || []; const fresh = !S.buttons.includes(hold.tone); if (fresh) S.buttons.push(hold.tone); g.body3?.setButtons?.(S.buttons); g.acts.act('reach', 1.4); g.bus.emit('button', { tone: hold.tone, first, fresh }); this._changed(was); g.save(); }
  // seen from afar for the first time
  _spot() { const g = this.g, H = g.place?.parts.holds; if (!H || g.mode !== 'foot' || g.walker.inside) return; const h = H.near?.(g.walker.pos, 230)?.[0]; if (h && this.spotted !== h.id) { this.spotted = h.id; g.known.hold = 1; g.bus.emit('hold-seen', { hold: h }); } }
  sound() { const H = this.g.place?.parts.holds, p = this.g.walker.pos; if (!H || this.g.mode !== 'foot') return null; const o = this._so || (this._so = {}); if (this.was && H.at) { o.tone = this.was.tone; o.depth = H.at.depth; o.near = 1; o.ready = this.k; o.close = this.close; return o; } const n = H.near?.(p, 240)?.[0]; if (!n) return null; const d = Math.hypot(n.pos[0] - p[0], n.pos[1] - p[1], n.pos[2] - p[2]) - n.radius; o.tone = n.tone; o.depth = 0; o.near = clamp(1 - d / 180, 0, 1); o.ready = clamp(have(this.g.self, n.tone) / 0.16, 0, 1); o.close = this.close; return o; }
  hud(s) {
    const g = this.g; s.hold = null; s.flask = null; const a = this.was; if (a || this.close > 0.01) { const o = this.hs; o.tone = this.tone ?? a?.tone; if (a) o.tone = a.tone; o.k = this.k; o.close = this.close; s.hold = o; }
    const d = g.self.dose; if (d || g.flask) { const o = this.fs; o.tone = d ? ranked(d.chord)[0] : g.flask.tone; o.left = d ? clamp(d.left / 180, 0, 1) : null; s.flask = o; }
  }
}
