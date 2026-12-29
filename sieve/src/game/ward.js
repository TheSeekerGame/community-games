// What a base does in a fight. Near a dome one's health comes back at once, creatures keep away from it and none gets in; guns on its roof shoot by themselves while one is near; and a lure post calls what one wants to hunt.
// The bigger the dome, the more of all of it. Nothing ever harms what is built.
//   new Ward(game)      update(dt)      hides(b) may this creature not know of one?      keep(b, p) where it may not go      far(p) -> is p out of the reach of every base?
//   load(T) a potion into the guns of a dome      call(T) the next wave at a lure post      targets(o, x, add, at)      gunSays(mat) -> what a gun of it does, in words
import { DOMES, isDome } from '../craft/dome.js';
import { EFFECTS, sum } from '../craft/potion.js';
import { hideOf, beastItem } from '../beasts/matter.js';
import { ready, makeShot, ELEMENTS } from '../fight/shots.js';
import { goodOn, best } from '../fight/hides.js';
import { stuff } from '../craft/tool-model.js';
import { mixOf } from '../craft/plans.js';
import { grown } from '../life/fauna.js';
import { state } from '../craft/works.js';
import { norm } from '../core/math.js';

export const BASE = { dome1: { heal: 4, reach: 12, calm: 40, guns: 1 }, dome2: { heal: 6, reach: 18, calm: 60, guns: 2 }, dome3: { heal: 9, reach: 26, calm: 90, guns: 3 } };
const RANGE = 46, WITH = 60, TANK = 60, REST = 900, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), top = (p) => Math.max(0, ...Object.values(p || {}));
const mixed = (m) => mixOf([{ slot: 'edge', props: m?.props || { hard: 2 } }]);
export const gunSays = (m) => { const k = goodOn(best(mixed(m))); return `Shoots by itself while you are near. ${k ? `Double damage to ${k} creatures` : ''}`; };
export class Ward {
  constructor(game) { this.g = game; this.D = []; this.t = 0; this.home = null; this.guns = new Map(); this.beat = 0; this.raids = 0; this.next = 40; this.dark = false; this.hunt = null; }
  _look() {
    const g = this.g, B = g.place?.parts.build, w = g.walker, D = this.D; D.length = 0; this.home = null; if (!B || !w?.pos) return; for (const o of B.L) if (!o.d.pocket && far(o.o, w.pos) < 700) for (const p of o.d.p) if (isDome(p)) { const K = BASE[p.t]; D.push({ o, p, K, R: DOMES[p.t].R, pos: B.world3(o, [p.x, p.y, p.z]) }); }
    let m = 1; for (const d of D) { const k = far(d.pos, w.pos) / d.K.calm; if (k < m) { m = k; this.home = d; } }
  }
  far(p, more = 0) { for (const d of this.D) if (far(d.pos, p) < d.K.calm + more) return false; return true; }
  hides(b) { const g = this.g; return g.housed || (!!this.home && !b.raid && b.state === 'idle'); }
  // none gets into a dome; and one that hunts nobody turns back where the quiet begins
  keep(b, p) {
    for (const d of this.D) {
      const r = d.R + 1.4 + b.half * 0.6, l = far(p, d.pos); if (l < r && l > 0.1) for (let i = 0; i < 3; i++) p[i] = d.pos[i] + (p[i] - d.pos[i]) * r / l;
      else if (l < d.K.calm && !b.raid && b.state === 'idle' && l < far(b.pos, d.pos)) { for (let i = 0; i < 3; i++) p[i] = b.pos[i]; b.bored = Math.max(b.bored || 0, 5); b.way += 2.2; for (let i = 0; i < 3; i++) b.home[i] = b.pos[i]; }
    }
  }
  update(dt) {
    const g = this.g, F = g.fight, w = g.walker; if ((this.t -= dt) <= 0) { this.t = 0.5; this._look(); } if (!F?.place || g.mode !== 'foot' || w.inside) return; const Y = F.you;
    if (Y.hp < Y.max && !F.lostT) { let h = 0; for (const d of this.D) if (far(d.pos, w.pos) < d.K.reach) h = Math.max(h, d.K.heal); if (h) { F.heal(h * dt); if ((this.beat -= dt) < 0) { this.beat = 1.1; F.burst('heal', Y.mid, [0.5, 1, 0.75], 0.7); } } }
    this._guns(dt); this._night(dt); this._waves(dt);
  }
  // ---- the guns
  gun(o, p) { let G = this.guns.get(p); const m = o.d.mats[p.m]; if (!G || G.m !== m) { const S = ready(makeShot('quill', { tint: stuff(m).glow }), null); S.mix = mixed(m); S.push = 1; this.guns.set(p, G = { m, S, k: 0.55 + 0.17 * top(m?.props), cool: 1, by: { id: -900 - p.n, side: 'you', gun: true, pos: null }, aim: null, turn: 0 }); } return G; }
  _guns(dt) {
    const g = this.g, F = g.fight, B = g.place.parts.build, w = g.walker; for (const d of this.D) {
      const near = far(d.pos, w.pos) < WITH; const T = d.p.tank; if (T && T.left > 0) { let busy = false; for (const p of d.o.d.p) if (p.t === 'gun' && p.a === d.p.n && this.guns.get(p)?.aim) busy = true; if (busy) { T.left -= dt; if (T.left <= 0) delete d.p.tank; } }
      for (const p of d.o.d.p) {
        if (p.t !== 'gun' || p.a !== d.p.n) continue; const G = this.gun(d.o, p); G.cool -= dt; G.aim = null; if (!near) continue; const at = B.world3(d.o, [p.x, p.y + 0.78, p.z]); G.by.pos = at; let b = null, m = RANGE; for (const x of F.actors) { if (x.side !== 'wild' || x.dead || x.gone || (x.state === 'idle' && !x.raid) || x.den) continue; const l = far(x.mid, at) - x.half; if (l < m) { m = l; b = x; } } if (!b) continue; G.aim = b.mid;
        if (G.cool > 0) continue; const E = T ? sum([T.potion]) : null; G.cool = 1.15 * (E ? Math.min(1, E.cool) / Math.max(1, E.fast) : 1) * (0.94 + 0.12 * F.r.next()); const l = far(b.mid, at) / G.S.speed, to = b.mid.map((c, i) => c + (b.f[i] * (b.v || 0)) * l - at[i]), S = E?.els.length ? { ...G.S, element: E.els[0], tint: ELEMENTS[E.els[0]].tint } : G.S; const dir = norm(to); F.arms.fire(G.by, S, at.map((c, i) => c + dir[i] * 0.7), dir, { side: 'you', target: b, dmg: F.blade().dmg * 0.42 * G.k * (E ? Math.max(1.25, E.hurt) : 1) }); G.kick = 1;
      }
    }
  }
  // the bottle that would go in: one that helps in a fight
  bottle() { return this.g.potions.belt.find((b) => b?.n && EFFECTS[b.potion.id]?.fight) || null; }
  load(T) { const g = this.g, b = this.bottle(); if (!b) return g.bus.emit('ui-no', {}); b.n -= 1; const i = g.potions.belt.indexOf(b); T.x.tank = { potion: { ...b.potion }, left: TANK }; if (b.n <= 0) g.potions.belt[i] = null; g.potions._fill(); g.acts.act('reach', 0.7); g.face.tell(`Roof guns: ${b.potion.name}`); g.bus.emit('gun-load', { kind: b.potion.id, pos: T.pos }); g.save(); }
  targets(o, x, add, at) {
    if (x.t === 'lure') { const s = state(x), now = Date.now() / 1000, it = this.part(), H = this.hunt?.x === x ? this.hunt : null; let name = 'Creature caller', verb = ''; if (H && H.live) name = `Creature caller: wave ${H.w} of 3`; else if (H) verb = H.w === 2 ? 'call the last wave, the strongest' : 'call the next wave, stronger'; else if ((s.rest || 0) > now) name = `Creature caller: again in ${Math.ceil((s.rest - now) / 60)} min`; else if (it) verb = `put in ${it.name}, 3 waves come`; else name = 'Creature caller: bring a part of a creature'; add({ type: 'lure', pos: at(1.2), reach: 3.4, bias: 0.6, name, verb, o, x }); return; }
    if (!isDome(x) || !o.d.p.some((p) => p.t === 'gun' && p.a === x.n)) return; const T = x.tank, b = this.bottle(); if (!T && !b) return; const a = x.r * Math.PI / 180 + 0.42, R = DOMES[x.t].R + 0.5, B = this.g.place.parts.build; add({ type: 'gun', pos: B.world3(o, [x.x + Math.sin(a) * R, x.y + 1.1, x.z + Math.cos(a) * R]), reach: 3, bias: 0.3, name: T ? `Roof guns: ${T.potion.name}, ${Math.ceil(T.left)} s` : 'Roof guns', verb: b && !T ? `pour in ${b.potion.name}` : '', o, x });
  }
  // ---- by night some come by themselves: only where there is a gun and one is at home, twice at most, and never far apart from quiet
  _night(dt) {
    const g = this.g, F = g.fight; if (F.night > 0.6 !== this.dark) { this.dark = F.night > 0.6; if (this.dark) { this.raids = 0; this.next = 45 + 40 * F.r.next(); } } if (!this.dark || this.raids >= 2 || this.hunt?.live || g.scene) return; const d = this.home; if (!d || far(d.pos, g.walker.pos) > WITH || !d.o.d.p.some((p) => p.t === 'gun') || F.armed || g.place.parts.caves?.inside) return; if ((this.next -= dt) > 0) return;
    const L = this._kinds(null), s = L.length && F.r.pick(L.sort((a, b) => (b.when === 'night') - (a.when === 'night')).slice(0, 4)); this.next = 120 + 90 * F.r.next(); if (!s) return; const n = this._send(s, this.raids + (s.cls === 'small' ? 3 : 2), d.pos, 0); if (!n) { this.next = 15; return; } this.raids++; g.bus.emit('raid', { pos: d.pos, spec: s, n }); g.bus.emit('notice', { text: 'Creatures are coming to your base' });
  }
  _kinds(hide) { const W = this.g.fight.wild, L = (W?.roster || []).filter((s) => (s.cls === 'small' || s.cls === 'medium') && s.where !== 'cave' && grown(s)), night = this.g.fight.night > 0.5, day = L.filter((s) => night || s.when !== 'night'), D = day.length ? day : L, H = hide ? D.filter((s) => s.hide === hide) : D; return H.length ? H : hide && L.some((s) => s.hide === hide) ? L.filter((s) => s.hide === hide) : D; }
  // some of a kind, out of the dark round a place, on their way to it
  _send(s, n, at, w) {
    const F = this.g.fight, T = F.terra, u = norm(at), e = norm(Math.abs(u[1]) < 0.9 ? [u[2], 0, -u[0]] : [0, -u[2], u[1]]), f = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]], V = this.g.walker.view, v = [V.x, V.y, V.z], a0 = Math.atan2(-(v[0] * f[0] + v[1] * f[1] + v[2] * f[2]), -(v[0] * e[0] + v[1] * e[1] + v[2] * e[2])); let k = 0;
    for (let tries = 0; tries < 40 && k < n; tries++) { const a = a0 + F.r.range(-1, 1) * (0.5 + tries * 0.06), d = F.r.range(62, 84), p = [0, 1, 2].map((i) => at[i] + (e[i] * Math.cos(a) + f[i] * Math.sin(a)) * d); F.drop(p); if (s.medium !== 'air' && T.sea !== null && T.altAt(p) < T.sea + 0.3) continue; const b = F.wild.add(s, p, { elite: w === 3 && k === 0 ? F.r.pick(['quick', 'burning', 'mending']) : null }); b.max = b.hp = Math.round(b.max * (1 + 0.35 * Math.max(0, w - 1))); b.power *= 1 + 0.15 * Math.max(0, w - 1); b.raid = { at: at.slice(), t: 170 }; b.cell = 'raid'; b.wave = w; k++; } return k;
  }
  // ---- the lure post: a piece of a creature, and its kind comes; each further wave only when one asks for it
  part() { return this.g.satchel.filter((x) => x.beast).sort((a, b) => top(a.props) - top(b.props))[0] || null; }
  call(T) {
    const g = this.g, s = state(T.x), H = this.hunt?.x === T.x ? this.hunt : null, now = Date.now() / 1000, no = () => g.bus.emit('ui-no', {}); if (H?.live || (!H && (s.rest || 0) > now)) return no(); let h = H; if (!h) { const it = this.part(); if (!it) return no(); it.count = (it.count || 1) - 1; if (it.count <= 0) g.satchel.splice(g.satchel.indexOf(it), 1); g.work.changed = true; g.face.contents(); const hide = hideOf(it), L = this._kinds(hide); h = this.hunt = { x: T.x, o: T.o, at: T.pos.slice(), w: 0, hide, spec: L.length ? g.fight.r.pick(L) : null, live: 0, t: 0 }; }
    if (!h.spec) { this.hunt = null; return no(); } h.w++; h.live = this._send(h.spec, h.spec.cls === 'small' ? 3 + h.w : 2 + (h.w > 1 ? 1 : 0), h.at, h.w); h.t = 0; if (!h.live) { h.w--; g.face.tell('Nothing can come here'); return; } g.acts.act('reach', 0.8); g.bus.emit('lure', { wave: h.w, pos: h.at, spec: h.spec });
  }
  _waves(dt) {
    const H = this.hunt, g = this.g, F = g.fight; if (!H) return; H.t += dt; const away = !g.place.parts.build?.L.includes(H.o) || !H.o.d.p.includes(H.x) || far(H.at, g.walker.pos) > 190; let n = 0; for (const b of F.actors) if (b.cell === 'raid' && b.wave === H.w && !b.dead && !b.gone) n++; if (H.live && !n) { H.t = 0; g.bus.emit('lure-won', { wave: H.w, pos: H.at }); if (H.w >= 3) { const it = beastItem(H.spec.hide, true, 5 + F.wild.danger, { n: g.body.world.n, sun: g.body.world.sun }); g.work.keep(it); g.face.gain(it, it.count); g.bus.emit('gather', { item: it, spec: null, world: g.body.world, first: false }); } } H.live = n; if (away || (!n && (H.w >= 3 || H.t > 240))) { state(H.x).rest = Date.now() / 1000 + REST * (H.w >= 3 ? 1 : 0.4); this.hunt = null; g.save(); }
  }
}
