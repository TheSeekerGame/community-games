// Test flight: jump to a planet of any type, to its caves, its regions, its storm, any hour of the day. For trying things out, on a shelf of its own
// (index.html?test, core/keep.js; it stands in no menu): nothing there can read or change a real journey. The window is a page of ui/pause.js.
//   new TestFlight(game).page() -> { places: [{ id, name, says }], here: { name, type, regions: [{ id, name }], storm: bool, cave: bool }, go(id, how), region(id), cave(), storm(), hour(h), heal() }
//   go(id, 'land' | 'orbit' | 'next')      next: another planet of that type, then another. What changes the place says null, or why it could not
import * as THREE from '../three.js';
import * as Num from '../core/numbers.js';
import { norm, cross, dot, sub } from '../core/math.js';
import { toBody } from '../universe/system.js';
import { GEN, TYPES, planetOf } from '../universe/types.js';
import { START } from './home-sun.js';
import { biomesOf } from '../planet/biomes.js';
import { cavesNear, realOf, frameOf } from '../caves/plan.js';
import { TEST } from '../core/keep.js';

const STORMS = new Set(['blackwell', 'underglass']), v = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
// back to the real journey
export const realLink = () => location.pathname;
const dirs = (n) => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
export class TestFlight {
  constructor(game) { this.g = game; this.nth = {}; this.suns = null; }
  get on() { return TEST; }
  // all planets of a type near the first sun, the nearest first
  _list(type) {
    if (!this.suns) { const H = Num.place(START); this.suns = Num.sunsNear(...H, 40, 3000).map((s) => [Math.hypot(...Num.place(s.n).map((c, i) => c - H[i])), s.n]).sort((a, b) => a[0] - b[0]).map((s) => s[1]).filter((n) => n !== START); this.of = {}; }
    if (!this.of[type]) { const l = this.of[type] = []; for (const p of this.suns) { const w = planetOf(p); if (w?.type === type && w.family === TYPES[type].family) { l.push({ sun: p, n: w.n }); if (l.length === 12) break; } } } return this.of[type];
  }
  page() {
    const g = this.g, w = g.body?.world, land = w?.kind === 'land', places = Object.values(TYPES).filter((t) => t.since <= GEN.now).map((t) => ({ id: t.id, name: t.name, says: t.says }));
    return { places, here: w ? { name: w.name, type: TYPES[w.type]?.name || '', id: w.type || '', regions: land ? biomesOf(w).map((b) => ({ id: b.id, name: b.name || b.id })) : [], storm: STORMS.has(w.type), cave: ['land', 'dark', 'moon'].includes(w.kind) } : null, go: (id, how) => this.go(id, how), region: (id) => this.region(id), cave: () => this.cave(), storm: () => this.storm(), hour: (h) => this.hour(h), heal: () => this.heal() };
  }
  go(type, how = 'land') {
    const g = this.g, L = this._list(type); if (!L.length) return 'None found near the first sun'; if (how === 'next') this.nth[type] = ((this.nth[type] || 0) + 1) % L.length; const t = L[this.nth[type] || 0];
    if (g.sys?.p !== t.sun || !g.body || g.body.world.n !== t.n || g.body.world.moonOf || how === 'orbit') { this._free(); g.arrive(t.sun, null); const b = g.sys.bodies.find((b) => b.world.n === t.n && !b.world.moonOf); if (!b) return 'That planet is not there'; if (g.body !== b) { this._above(b); g.setBody(b); } g.sky.trial(null); }
    if (how === 'orbit') { g.mode = 'helm'; g.view = 'in'; return null; } return this._landAt(this._bright());
  }
  // nothing half done may follow to the next place
  _free() { const g = this.g; if (g.first.on) g.first.on = false; g.letGo(); if (g.deep.on) g.deep.on = false; g.walker.inside = false; g.mode = 'helm'; g.flight.view = null; g.flight.state = 'fly'; }
  // three radii out, on the sunny side, in the frame of the sun
  _above(b) { const f = this.g.flight, s = norm(b.pos.map((c) => -c)), k = b.world.radius * 3.1; for (let i = 0; i < 3; i++) f.pos[i] = b.pos[i] + s[i] * k; f.vel.set(0, 0, 0); f.speed = f.throttle = 0; f.q.setFromRotationMatrix(m.lookAt(v.set(-s[0], -s[1], -s[2]), X.set(0, 0, 0), Y.set(0, 1, 0))); }
  _sun() { const g = this.g; return norm(toBody(g.body, sub([0, 0, 0], g.body.pos), g.sky.now())); }
  // a dry, fairly level place where the sun stands high enough to see by
  _bright(ask = null) {
    const g = this.g, T = g.place.terra, s = this._sun(); let best = null, most = -1e9;
    for (const d of dirs(ask ? 6000 : 700)) { const h = dot(d, s); if (!ask && h < 0.2) continue; const o = ask ? ask(d) : 0; if (o === null) continue; const a = T.alt(d); if (T.sea !== null && a < T.sea + 12) continue; const k = (ask ? Math.max(-0.3, Math.min(h, 0.6)) : -Math.abs(h - 0.5)) + o; if (k > most) { most = k; best = d; } } return best;
  }
  // the ship on the ground near dir, and you in front of it. look: where to, a point, or null
  _landAt(dir, look = null, off = 0) {
    const g = this.g, f = g.flight; if (!dir) return 'No dry ground found'; this._free(); const T = g.place.terra; for (let i = 0; i < 3; i++) f.pos[i] = dir[i] * (T.R + Math.max(T.alt(dir), T.sea ?? -1e9) + 30); const spot = f.findSpot(T, off) || { dir, alt: T.alt(dir), tilt: 0 }, u = spot.dir, k = T.R + spot.alt;
    let fw = look ? sub(look, u.map((c) => c * k)) : cross(Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u); const a = dot(fw, u); fw = norm(fw.map((c, i) => c - u[i] * a)); Z.set(...fw); Y.set(...u); X.crossVectors(Y, Z); q.setFromRotationMatrix(m.makeBasis(X, Y, Z)); for (let i = 0; i < 3; i++) f.pos[i] = u[i] * k; f.settle(spot, q); f.touched = true; g.place.planet.clear(f.pos, 13); return this._stand(norm(f.pos.map((c, i) => c + fw[i] * 24)), fw);
  }
  _stand(d, fw) { const g = this.g, T = g.place.terra, h = T.R + T.alt(d); g.mode = 'foot'; g.walker.inside = false; g.walker.place(d.map((c) => c * h), v.set(...fw), g.env); g.eye.fresh = true; return null; }
  region(id) { const g = this.g; if (!g.place?.terra.biome) return 'No regions here'; const T = g.place.terra, d = this._bright((d) => { const o = T.biome(...d); return o.bio === id ? Math.min(1, o.gap / 160) * 0.4 : null; }); return d ? this._landAt(d) : 'That one is rare. None found on this planet'; }
  // to the mouth of the nearest cave, the ship a little way off
  cave() {
    const g = this.g; if (!g.body) return 'Not at a planet'; const T = g.place.terra, w = g.body.world, from = norm(g.flight.alt > 3000 ? this._bright() || g.flight.pos : g.mode === 'foot' ? g.walker.pos : g.flight.pos), far = [];
    for (const r of [2500, 9000]) { const L = cavesNear(w, from, r).filter((c) => !c.reach).sort((a, b) => dot(b.dir, from) - dot(a.dir, from)); for (const c of L) if (c.id !== this.last && realOf(c, T)) { this.last = c.id; const F = frameOf(c, T.R), at = F.out(0, 0, -20); this._landAt(norm(F.out(38, 0, -44)), F.out(0, 0, 0)); return this._stand(norm(at), F.Z); } far.push(L.length); }
    this.last = null; return `No cave found within 9 km`;
  }
  storm() { const g = this.g, t = g.body?.world.type; if (!STORMS.has(t)) return 'No dangerous storms here'; g.sky.trial(t, 45); return null; }
  // turns the world under its sun until it is that hour where one stands: 'day' | 'dusk' | 'night'
  hour(h) {
    const g = this.g, w = g.body?.world; if (!w?.day) return 'Not at a planet'; const at = norm(g.mode === 'foot' ? g.walker.pos : g.flight.pos), want = { day: 0.7, dusk: 0.06, night: -0.6 }[h]; let best = 0, err = 9;
    const t0 = g.sky.now(); for (let i = 1; i <= 360; i++) { const t = t0 + i / 360 * w.day, a = dot(norm(toBody(g.body, sub([0, 0, 0], g.body.pos), t)), at), e = Math.abs(a - want); if (e < err - 1e-3) { err = e; best = i / 360 * w.day; } } g.sky.shift += best; return null;
  }
  heal() { const Y = this.g.fight?.you; if (Y) Y.hp = Y.max; return null; }
}
