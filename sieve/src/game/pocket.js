// The small collectors one carries: two of them, laid down beside a rock or a tree, each gathers up to twenty of it by itself. A taste of machines long before there is a base.
// Each is a plot of its own with one piece, so it is drawn, kept and goes on while one is away like everything else that is built (game/build.js); d.pocket says when it was laid, and the builder leaves such plots alone.
//   new Pocket(game)      lay() puts one down here, or takes up the one at one's feet; a third call takes the oldest home, with all that is in it
//   out() -> [{ d, w (the memory of its world), here }]      take(o, x)      update(dt)      signs(list) one that is full, not far      near -> the one at one's feet | null
import { Plot, hold } from '../craft/build.js';
import { state, run, take, offered } from '../craft/works.js';
import { bandOf, kindOf, lootOf } from '../craft/matter.js';
import { norm, dot } from '../core/math.js';

export const MANY = 2, REACH = 9;
const TAKES = new Set(['wood', 'stone', 'metal', 'fibre']), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export class Pocket {
  constructor(game) { this.g = game; this.t = 0; }
  get can() { const g = this.g, w = g.walker; return g.work.C.has('pocket') && g.mode === 'foot' && !w.inside && !!g.place?.parts.build && !g.ride?.on && w.mode !== 'swim' && !g.scene; }
  out() { const g = this.g, L = [], now = g.place?.memory; for (const w of new Set([...Object.values(g.worlds || {}), ...(now ? [now] : [])])) for (const d of w.built || []) if (d.pocket) L.push({ d, w, here: w === now }); return L.sort((a, b) => a.d.pocket - b.d.pocket); }
  get near() { const g = this.g, B = g.place?.parts.build; return B?.L.find((o) => o.d.pocket && far(o.o, g.walker.pos) < 3) || null; }
  // is there one to lay, and something to lay it by? for the key in the corner and the button on glass
  get ready() { const g = this.g; return this.can && !this.near && g.acts.target?.type === 'cut' && g.acts.target.band <= 2 && this.out().length < MANY; }
  // what is there most of close by, or what one looks at: only what the cutter one has could take
  source(at) {
    const g = this.g, T = g.acts.target, ok = (s) => s.role !== 'tuft' && s.role !== 'giant' && !s.find && TAKES.has(kindOf(s)) && bandOf(s) <= Math.min(2, g.work.band); if ((T?.type === 'cut' || T?.type === 'plant') && ok(T.spec)) return T.spec; const M = new Map(), P = g.place.planet;
    for (const h of [...P.near(at, REACH, [], 'cut'), ...P.near(at, REACH, [])]) if (ok(h.spec)) { const m = M.get(h.spec.id) || { s: h.spec, k: 0 }; m.k += lootOf(h.spec) / (2 + h.d); M.set(h.spec.id, m); } let b = null; for (const m of M.values()) if (!b || m.k > b.k) b = m; return b?.s || null;
  }
  lay() {
    const g = this.g, w = g.walker; if (!this.can) return false; const o = this.near; if (o) return this.home({ d: o.d, w: g.place.memory, here: true }, true); const B = g.place.parts.build, T = g.place.terra, u = norm(w.pos), v = [w.facing.x, w.facing.y, w.facing.z], k = dot(v, u), x = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], q = norm(w.pos.map((c, i) => c + (v[i] - u[i] * k) * 0.75 + x[i] * 1.05)), alt = T.alt(q), no = (text) => { g.bus.emit('ui-no', {}); g.face.tell(text); return false; };
    if (!w.ground || (T.sea !== null && alt < T.sea + 0.1) || g.place.parts.caves?.inside) return no('It needs dry ground outside'); const s = this.source(w.pos); if (!s) return no('Put it beside a rock, a tree or metal'); const L = this.out(); if (L.length >= MANY) this.home(L[0], false);
    const G = g.work.C.gear.pocket, it = g.build.bare(g.work.matter(s, 1)), n = B.open(q.map((c) => c * (T.R + alt)), 0), p = { t: 'pocket', x: 0, y: 0, z: 0, r: 0, m: 0, s: { it, every: +((9 + 3 * bandOf(s)) / g.work.C.stat('pocket', 'quick', 1)).toFixed(2), t: 0, n: 0 } }, b = G.parts.find((x) => x.slot === 'body') || {}; n.d.pocket = Date.now() / 1000; n.d.mats.push({ kind: b.kind || 'stone', seed: b.species, species: b.species, tint: b.tint, props: b.props, name: b.name, up: b.up });
    n.plot.put(p); B.touch(n, p); B.loose(n, p); const c = g.build.count; c.pocket = (c.pocket || 0) + 1; g.acts.act('reach', 0.8); g.bus.emit('piece', { kind: 'pocket', matter: b.kind, pos: n.o, on: true }); g.face.tell(`Collects ${it.name}`); g.goals.t = 0; g.save(); return true;
  }
  // one of them back into the satchel, wherever it was, with what it has gathered
  home({ d, w, here }, said) {
    const g = this.g, B = g.place?.parts.build, o = here && B?.L.find((x) => x.d === d), plot = o?.plot || new Plot(d); if (!o) run(plot, Math.min(4 * 3600, Math.max(0, Date.now() / 1000 - (d.at || 0)))); const p = d.p[0], it = p && offered(p); if (it) { const x = take(p, it.count); g.work.keep(x); g.face.tell(`${x.name} +${x.count}`); g.bus.emit('gather', { item: x, spec: null, world: g.body?.world, first: false }); } else if (said) g.face.tell('Small collector taken back');
    if (o) { g.bus.emit('piece', { kind: 'pocket', matter: d.mats[0]?.kind, pos: o.o, on: false }); B.close(o); } else { const i = w.built.indexOf(d); if (i >= 0) w.built.splice(i, 1); } if (said) { g.acts.act('reach', 0.8); g.save(); } return true;
  }
  // E on one: what is in it; an empty one comes along
  take(T) { const g = this.g; if (offered(T.x)) { g.build.takeOut(T); T.o.d.said = 0; return; } this.home({ d: T.o.d, w: g.place.memory, here: true }, true); }
  // said once, when one is full: nothing blinks and nothing calls
  update(dt) { if ((this.t -= dt) > 0) return; this.t = 1; const g = this.g, B = g.place?.parts.build; if (!B || g.mode !== 'foot') return; for (const o of B.L) if (o.d.pocket) { const p = o.d.p[0]; if (p && state(p).n >= hold(o.plot, p) && !o.d.said) { o.d.said = 1; g.bus.emit('notice', { text: 'The small collector is full' }); } } }
  signs(L) { const g = this.g, B = g.place?.parts.build; if (!B) return; for (const o of B.L) { const p = o.d.pocket && o.d.p[0]; if (!p || state(p).n < hold(o.plot, p)) continue; const d = far(o.o, g.walker.pos); if (d < 6 || d > 260) continue; const q = g.face.screen(o.o.map((c, i) => c + o.F.y[i] * (1.3 + d * 0.02))); if (!q) continue; const m = o.mk || (o.mk = { a: 1, kind: kindOf(p.s.it), band: 0, tint: p.s.it.tint || [0.8, 0.8, 0.8] }); m.x = q.x; m.y = q.y; m.sign = `collector, full, ${d > 95 ? Math.round(d / 50) * 50 : Math.round(d / 10) * 10} m`; L.push(m); } }
}
