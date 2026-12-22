// Who travels with you. Up to three seekers live aboard: they hover by the window, the terminal, the
// garden, the heart, look at you, out, and at each other. One of them walks out with you and keeps you
// company: behind and to a side, never in the way, looking at whatever is worth looking at.
//
//   const crew = new Crew({ stage, bus, chain, ship });
//   await crew.invite(token);  crew.dismiss(token);  crew.walkWith(token);     // three at most; the first invited walks with you until told otherwise
//   crew.aboard      [{ token, bot, traits, help, pos, mood, speaking }]        crew.companion   the one who walks with you
//   crew.update(dt, t, ctx)     ctx: { player, terra, inside, flight: { pos, q }, clock, weather, place, eye, mode, walker, expo }, all optional
//   crew.near(pos, r) -> [{ token, pos, d, member }]      crew.light() -> { pos, color, radius } the one light worth having, or null
//   crew.ease[name]  0..0.2     the companion's small helps (help.js)           crew.talk(token, level) to drive a mouth yourself
// Positions are in the frame of the world you are at, like everything else. A `say` event moves the
// speaker's mouth in step with the words on the screen.
import * as THREE from '../three.js';
import { clamp, damp, smooth, TAU } from '../core/math.js';
import { Rng } from '../core/hash.js';
import { luma } from '../core/color.js';
import { U } from '../gfx/materials.js';
import * as Art from './art.js';
import { Bot, VOX } from './bot.js';
import { helpOf } from './help.js';

export const MAX = 3;
const HOVER = 1.2, SIDE = 1.85, BACK = 1.5;
// what happened -> how a seeker feels about it, for how long. who: 'all' or only the one 'out' with you
const FEEL = {
  gather: ['pleased', 2.4], found: ['pleased', 7], catch: ['pleased', 4], hooked: ['startled', 1], bite: ['curious', 2], lost: ['wary', 2], startle: ['startled', 1.1], 'creature-near': ['curious', 5], 'giant-seen': ['curious', 9],
  'singular-sign': ['curious', 6], 'met-singular': ['startled', 1.6], 'singular-rung': ['curious', 8], 'took-note': ['wary', 9], 'left-note': ['pleased', 8], 'counter-near': ['wary', 12], counted: ['startled', 3], 'counter-gone': ['pleased', 3],
  read: ['curious', 6], splash: ['startled', 0.8], land: ['curious', 6], drink: ['curious', 6], coffee: ['pleased', 5], veil: ['startled', 1.4], 'brew-done': ['curious', 4], plant: ['pleased', 4], fold: ['curious', 12], arrive: ['curious', 6], knock: ['startled', 2], idle: ['sleepy', 30], letgo: ['neutral', 1],
};
const TONE = { dry: 'neutral', quiet: 'neutral', tender: 'pleased', uneasy: 'wary', wonder: 'curious', amused: 'pleased', proud: 'pleased' };   // a voice's mood -> a face

// The rhythm of the words on the screen (ui/hud.js types thirty letters a second and rests at stops), as loudness.
class Mouth {
  constructor() { this.lines = null; this.level = 0; }
  say(lines) { this.lines = [].concat(lines).filter(Boolean); this.i = 0; this.n = 0; this.rest = 0; }
  hush() { this.lines = null; }
  update(dt) {
    let want = 0; const L = this.lines?.[this.i];
    if (L === undefined) this.lines = null; else if (this.n < L.length) { this.k = (this.k || 0) + dt * 30; while (this.k >= 1 && this.n < L.length) { const c = L[this.n++]; this.k -= /[.!?]/.test(c) ? 11 : /[,;:]/.test(c) ? 5 : 1; this.c = c; } want = this.k < 0 ? 0 : /[aeiouy]/i.test(this.c || '') ? 1 : /[a-z0-9]/i.test(this.c || '') ? 0.55 : 0.12; } else if ((this.rest += dt) > 1.5 + L.length * 0.045) { this.i++; this.n = 0; this.rest = 0; this.k = 0; }
    this.level = damp(this.level, want, want > this.level ? 34 : 16, dt); return this.level < 0.01 ? 0 : this.level;
  }
}

const v = new THREE.Vector3(), w = new THREE.Vector3(), up = new THREE.Vector3(), f3 = new THREE.Vector3(), r3 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), M = new THREE.Matrix4(), X1 = new THREE.Vector3(1, 0, 0), Y1 = new THREE.Vector3(0, 1, 0), Z1 = new THREE.Vector3(0, 0, 1);
const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const vec = (a) => (!a ? null : Array.isArray(a) ? a : a.isVector3 ? [a.x, a.y, a.z] : a.pos ? vec(a.pos) : a.x !== undefined ? [a.x, a.y, a.z] : null);

class Member {
  constructor(token, crew) {
    this.token = token; this.crew = crew; this.bot = new Bot({ interior: true }); this.root = this.bot.root; this.pos = [0, 0, 0]; this.local = [0, 1.4, 0]; this.vel = [0, 0, 0]; this.r = new Rng(token, 'crew'); this.mouth = new Mouth(); this.traits = {}; this.help = []; this.ready = false; this.where = null; this.yaw = 0; this.pitch = 0; this.roll = 0; this.lag = [0, 0, 0]; this.side = token % 2 ? 1 : -1; this.head = null; this.alt = null; this.feel = 'neutral'; this.feelT = 0; this.said = null; this.sayT = 0; this.level = 0; this.auto = true; this.spot = null; this.stay = this.r.range(4, 14); this.look = { t: 0, what: null, pos: [0, 0, 0] }; this.shown = 0; this.still = 0; this.away = 0; this.path = []; this.lift = 0; this.gazeOut = [0, 0]; this.aim = [0, 0, 0];
    this.state = { mood: 'neutral', speaking: 0, gaze: null, lamp: 0.2, aim: null, wind: 0, storm: 0, lag: this.lag, lift: 0, expo: 1 };
  }
  get mood() { return this.state.mood; } get speaking() { return this.state.speaking; }
  feels(m, s) { if (m === 'startled' || this.feel !== 'startled') { this.feel = m; this.feelT = s; } }
}

export class Crew {
  constructor({ stage, bus = null, chain = null, ship = null, max = MAX } = {}) {
    this.stage = stage; this.bus = bus; this.chain = chain; this.ship = ship; this.max = max; this.aboard = []; this._out = 0; this.ease = {}; this._near = []; this._light = { pos: [0, 0, 0], color: [0, 0, 0], radius: 3 }; this.find = { t: 0, singular: null, ruin: null, creature: null, giant: null, answer: null, water: null, down: null, seat: null, threat: null }; this.trail = null; this.t = 0; this.tint = [1, 1, 1];
    this._w = [0, 0, 0]; this._u = [0, 1, 0]; this._s = [0, 0, 0]; this._eye = [0, 0, 0]; this._d = [0, 0, 0]; this.offs = [];
    if (chain) { chain.start?.(); if (chain.listen) this.offs.push(chain.listen((type, d) => { if (type === 'state') { const m = this.of(d.token); if (m?.ready) { const was = m.bot.look; m.bot.setLook(d.state); if (d.state.activated && !was.activated) { m.feels('startled', 1.2); this.bus?.emit('crew-woke', { token: d.token }); } } } else if (type === 'move') { this.bus?.emit('net-move', d); for (const m of this.aboard) m.feels(d.tokens.includes(m.token) ? 'startled' : 'curious', 3); } })); }
    if (bus) for (const [type, [mood, s]] of Object.entries(FEEL)) this.offs.push(bus.on(type, () => { for (const m of this.aboard) if (m.where === 'out' || this.inside) m.feels(mood, s * m.r.range(0.8, 1.2)); }));
    if (bus) { this.offs.push(bus.on('say', (d) => { const m = this.of(d.token); if (m) { m.mouth.say(d.lines); m.said = TONE[d.mood] || null; } }), bus.on('hush', () => this.aboard.forEach((m) => m.mouth.hush())), bus.on('bite', () => this._sense('bite')), bus.on('counter-near', () => this._sense('counter')), bus.on('sit', (d) => { if (d?.on !== false && this.player) { this.find.seat = this.player.pos.slice(); } })); }
  }
  of(token) { return this.aboard.find((m) => m.token === token) || null; }
  get companion() { return this.of(this._out); }
  set companion(m) { this.walkWith(m ? m.token ?? m : 0); }
  walkWith(token) { const m = this.of(token); this._out = m ? m.token : 0; this._helps(); return m; }

  // Bring a seeker aboard. Anyone can invite any of them. Resolves with the member, or null when the ship is full.
  async invite(token) {
    token = Number(token); const had = this.of(token); if (had) return had; if (!(token >= 1 && token <= Art.SUPPLY) || this.aboard.length >= this.max) return null;
    const m = new Member(token, this); this.aboard.push(m); if (!this._out) this._out = token; this.chain?.watch?.(this.aboard.map((x) => x.token));
    try { await Art.loadMeta(); m.traits = Art.info(token).traits; m.help = helpOf(m.traits); this._helps(); const ok = await m.bot.build(token, this.chain?.lookOf?.(token) || { activated: false, stage: 1 }); if (!ok || !this.aboard.includes(m)) return null; }
    catch { if (this.aboard.includes(m)) this._drop(m); return null; }
    m.bot.setTint(this.tint); m.bot.dissolve = 0; m.ready = true; return m;
  }
  dismiss(token) { const m = this.of(Number(token)); if (m) this._drop(m); return !!m; }
  _drop(m) { this.aboard.splice(this.aboard.indexOf(m), 1); if (this._out === m.token) this._out = this.aboard[0]?.token || 0; this.chain?.watch?.(this.aboard.map((x) => x.token)); this._helps(); this._leave(m); m.bot.dispose(); }
  _leave(m) { if (m.where === 'out') this.stage?.remove(m.root); else m.root.removeFromParent(); m.where = null; }
  _helps() { for (const k in this.ease) this.ease[k] = 0; const c = this.companion; if (c) for (const h of c.help) if (h.of && h.does !== 'sense' && h.does !== 'show') this.ease[h.of] = 0.2 / c.help.length; }
  _sense(of) { const c = this.companion; if (c?.where === 'out' && c.help.some((h) => h.does === 'sense' && h.of === of)) { c.feels(of === 'bite' ? 'startled' : 'wary', of === 'bite' ? 0.8 : 6); this.bus?.emit('crew-sense', { token: c.token, of }); } }
  talk(token, level) { const m = this.of(token); if (m) { m.level = clamp(level, 0, 1); m.auto = level <= 0; } }
  dispose() { this.offs.forEach((f) => f()); for (const m of this.aboard.slice()) this._drop(m); this.trail?.geometry.dispose(); }

  near(pos, r = 2) { const L = this._near; L.length = 0; for (const m of this.aboard) { if (!m.ready || !m.where || m.shown < 0.5) continue; const d = Math.hypot(m.pos[0] - pos[0], m.pos[1] - pos[1], m.pos[2] - pos[2]); if (d <= r) { m.ref = m.ref || { token: m.token, pos: m.pos, d: 0, member: m }; m.ref.d = d; L.push(m.ref); } } return L.sort((a, b) => a.d - b.d); }
  light() {
    let m = this.companion; if (!m || m.where !== 'out') { m = null; for (const x of this.aboard) if (x.ready && x.where === 'in' && (!m || x.bot.light.power > m.bot.light.power)) m = x; } if (!m?.ready || m.shown < 0.3) return null; const L = this._light, b = m.bot, e = this._eye;
    if (b.beam.on > 0.05 && m.where === 'out') { const k = b.beam.on * m.shown; for (let i = 0; i < 3; i++) L.pos[i] = e[i] + b.beam.pos[i] + b.beam.dir[i] * 0.35; L.color[0] = 1.05 * k; L.color[1] = 0.88 * k; L.color[2] = 0.66 * k; L.radius = 12; return L; }
    for (let i = 0; i < 3; i++) { L.pos[i] = e[i] + b.light.pos[i]; L.color[i] = b.light.color[i] * b.light.power * m.shown * (m.dusk || 1); } L.radius = b.light.radius + 1.4 * ((m.dusk || 1) - 1); return L.color[0] + L.color[1] + L.color[2] > 0.02 ? L : null;
  }

  update(dt, t, ctx = {}) {
    dt = Math.min(dt, 0.1); this.t = t; this.dt = dt * 0.5; const eye = ctx.eye || this.stage?.eye || this._eye; for (let i = 0; i < 3; i++) this._eye[i] = eye[i]; this.player = ctx.player || null; this.inside = ctx.inside ?? !ctx.terra; this.ctx = ctx; const out = !this.inside && ctx.terra && this.player ? this.companion : null;
    if (out || this.trail) this._look(dt, ctx);
    const sr = this.ship?.root, at = sr?.userData.at; if (at) sr.position.set(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]);   // lights are worked out in the scene: stand where this frame stands
    for (const m of this.aboard) {
      if (!m.ready) continue; const s = m.state, want = m === out ? 'out' : 'in';
      if (m.where !== want) this._move(m, want, ctx);
      m.shown = damp(m.shown, 1, 2.2, dt); m.bot.dissolve = m.shown > 0.985 ? 1 : m.shown;
      if ((m.feelT -= dt) < 0) m.feel = m.where === 'in' && ctx.clock?.night > 0.7 && m.still > 60 ? 'sleepy' : 'neutral'; const loud = m.auto ? m.mouth.update(dt) : (m.mouth.update(dt), m.level); s.speaking = loud; s.mood = m.feelT > 0 && m.feel !== 'sleepy' ? m.feel : m.mouth.lines && m.said ? m.said : m.feel; s.expo = ctx.expo || 0; m.moodNow = s.mood;
      if (m.where === 'out') this._follow(m, dt, t, ctx); else this._home(m, dt, t, ctx);
      if (m.where === 'out') m.root.position.set(m.pos[0] - eye[0], m.pos[1] - eye[1], m.pos[2] - eye[2]); m.bot.update(dt, t, s);
    }
    this._smoke(dt, t, out);
  }

  // ---- in at the door, out at the ramp
  _move(m, want, ctx) {
    const from = m.where; this._leave(m); m.where = want; m.vel[0] = m.vel[1] = m.vel[2] = 0; m.alt = null; m.path.length = 0; const S = this.ship, A = S?.anchors || {};
    if (want === 'out') {
      m.bot.setInterior(false); const pal = (ctx.terra.world || ctx.place?.world)?.pal; if (pal?.fog) this.setTint(pal.fog); const p = this.player.pos; let d = 1e9; if (from === 'in' && S?.root) { this._shipToWorld(m.local, this._w, ctx); d = Math.hypot(this._w[0] - p[0], this._w[1] - p[1], this._w[2] - p[2]); if (d > 7) { const g = vec(A.ramp || A.rampFoot || A.door); if (g) { this._shipToWorld([g[0], Math.max(g[1], 0) + 1.2, g[2]], this._w, ctx); d = Math.hypot(this._w[0] - p[0], this._w[1] - p[1], this._w[2] - p[2]); } } }
      if (d < 40) for (let i = 0; i < 3; i++) m.pos[i] = this._w[i]; else { this._beside(m, ctx, this._w); for (let i = 0; i < 3; i++) m.pos[i] = this._w[i]; m.shown = 0; }
      this.stage.add(m.root, m.pos); m.head = null;
    } else {
      m.bot.setInterior(true); const host = S?.interior?.isObject3D ? S.interior : S?.root; const spot = this._spotFor(m, true); if (from === 'out') { const g = vec(A.door || A.ramp); if (g) { m.local[0] = g[0] * 0.6; m.local[1] = this._floor(g[0] * 0.6, g[2], 1.6) + 1.3; m.local[2] = g[2]; } else if (spot) for (let i = 0; i < 3; i++) m.local[i] = spot.pos[i]; } else { if (spot) for (let i = 0; i < 3; i++) m.local[i] = spot.pos[i]; m.shown = 0; } if (host) host.add(m.root); else if (this.stage) this.stage.add(m.root, m.pos); m.yaw = spot ? spot.yaw : 0; m.root.rotation.set(0, m.yaw, 0);
    }
  }
  _shipToWorld(p, o, ctx) { const F = ctx.flight; v.set(p[0], p[1], p[2]); if (F?.q) { v.applyQuaternion(F.q); o[0] = F.pos[0] + v.x; o[1] = F.pos[1] + v.y; o[2] = F.pos[2] + v.z; } else if (this.ship?.root) { this.ship.root.updateWorldMatrix(true, false); v.applyMatrix4(this.ship.root.matrixWorld); for (let i = 0; i < 3; i++) o[i] = v.getComponent(i) + this._eye[i]; } return o; }
  _worldToShip(p, o, ctx) { const F = ctx.flight; v.set(p[0], p[1], p[2]); if (F?.q) { v.set(p[0] - F.pos[0], p[1] - F.pos[1], p[2] - F.pos[2]).applyQuaternion(q0.copy(F.q).invert()); } else if (this.ship?.root) { v.set(p[0] - this._eye[0], p[1] - this._eye[1], p[2] - this._eye[2]).applyMatrix4(M.copy(this.ship.root.matrixWorld).invert()); } o[0] = v.x; o[1] = v.y; o[2] = v.z; return o; }
  _floor(x, z, d) { const h = this.ship?.floorAt?.(x, z); return h === null || h === undefined || h < 0.9 ? d : h; }

  // ---- aboard: places to be. ship.anchors.crew if it has them, else beside the window, the terminal, the garden, the heart...
  _spots() {
    const A = this.ship?.anchors; if (this._sp && this._spA === A) return this._sp; this._spA = A; if (!A) return (this._sp = [{ pos: [0, 1.4, 0], yaw: 0, name: 'here' }]); const L = [], yaw = (a) => (a.dir ? Math.atan2(a.dir[0], a.dir[2]) : a.yaw || 0);
    for (const k in A) { const a = A[k], p = vec(a); if (!p) continue; if (/^crew\d/.test(k)) L.push({ pos: [p[0], p[1] + 0.62, p[2]], yaw: yaw(a), name: k }); else if (/^hover\d/.test(k)) L.push({ pos: p.slice(), yaw: yaw(a), name: k }); }   // crewN: something to sit on; hoverN: a place in the air
    for (const [i, a] of (Array.isArray(A.crew) ? A.crew : []).entries()) { const p = vec(a); if (p) { const fl = this._floor(p[0], p[2], p[1]); L.push({ pos: [p[0], p[1] > fl + 0.6 ? p[1] : fl + 1.32, p[2]], yaw: yaw(a), name: a.name || `crew${i}` }); } }
    for (const k of L.length ? ['window', 'heart'] : ['window', 'terminal', 'heart', 'garden', 'coffee', 'table']) { const a = A[k], p = vec(a); if (!p || L.some((q) => q.name === k)) continue; const d = a.dir || [0, 0, 1], s = p[0] * d[2] > 0 ? -1 : 1, x = p[0] + d[2] * 0.8 * s, z = p[2] - d[0] * 0.8 * s; L.push({ pos: [x, this._floor(x, z, a.eye ? p[1] - 1.2 : p[1]) + 1.32, z], yaw: yaw(a), name: k }); }
    return (this._sp = L.length ? L : [{ pos: [0, 2.9, 0], yaw: 0, name: 'here' }]);
  }
  _spotFor(m, first) { const L = this._spots(), free = L.filter((s) => s !== m.spot && !this.aboard.some((o) => o !== m && o.spot === s)); const front = this.ctx?.mode === 'helm' && free.find((s) => s.name === 'hover2'); m.spot = front || (free.length ? free : L)[m.r.int(0, (free.length || L.length) - 1)];   // someone keeps you company at the helm
    if (first) m.stay = m.r.range(15, 60); return m.spot; }
  _home(m, dt, t, ctx) {
    const s = m.state, S = this.ship, l = m.local, e = this._worldToShip(this._eye, this._s, ctx), spot = m.spot || this._spotFor(m, true); this._shipToWorld(l, m.pos, ctx);
    if (!S && !this.stage?.items?.has(m.root)) m.root.position.set(l[0], l[1], l[2]);
    const pd = this.inside ? Math.hypot(e[0] - l[0], e[2] - l[2]) : 99, crowd = pd < 0.85;
    m.still += dt; if ((m.stay -= dt * (crowd ? 6 : 1)) < 0 && !m.mouth.lines) { this._spotFor(m); m.stay = m.r.range(28, 95); m.still = 0; m.path = Math.abs(spot.pos[2] - m.spot.pos[2]) > 1.2 ? [[clamp(l[0], -0.35, 0.35), l[2]], [clamp(m.spot.pos[0], -0.35, 0.35), m.spot.pos[2]]] : []; }
    const T = m.spot.pos, wp = m.path[0], tx = wp ? wp[0] : T[0], tz = wp ? wp[1] : T[2]; let dx = tx - l[0], dz = tz - l[2]; const d = Math.hypot(dx, dz); if (wp && d < 0.35) m.path.shift();
    const sp = Math.min(0.55, d * 0.9), k = d > 1e-4 ? sp / d : 0; m.vel[0] = damp(m.vel[0], dx * k, 1.8, dt); m.vel[2] = damp(m.vel[2], dz * k, 1.8, dt);
    if (crowd) { const a = 0.5 * (0.85 - pd) / Math.max(pd, 0.05); m.vel[0] += (l[0] - e[0]) * a * dt * 6; m.vel[2] += (l[2] - e[2]) * a * dt * 6; }
    for (const o of this.aboard) if (o !== m && o.where === 'in') { const ox = l[0] - o.local[0], oz = l[2] - o.local[2], od = Math.hypot(ox, oz); if (od < 0.95 && od > 1e-3) { m.vel[0] += ox / od * (0.95 - od) * dt * 3; m.vel[2] += oz / od * (0.95 - od) * dt * 3; } }
    l[0] += m.vel[0] * dt; l[2] += m.vel[2] * dt; if (S?.solids && d > 0.9) this._push(l, 0.3); const fy = this._floor(l[0], l[2], T[1] - 1.32); l[1] = damp(l[1], wp ? fy + 1.42 : Math.max(T[1], fy + 0.95), 1.4, dt); if (S?.root) { m.root.position.set(l[0], l[1], l[2]); }
    // what to look at: whoever speaks, you, each other, or out
    const L = m.look; if ((L.t -= dt) < 0) { L.t = m.r.range(3, 10); const talker = this.aboard.find((o) => o !== m && o.mouth.lines && o.where === 'in'); L.what = talker ? talker : this.inside && pd < 4.5 && m.r.chance(pd < 2 ? 0.75 : 0.35) ? 'you' : m.r.chance(0.18) ? this.aboard.find((o) => o !== m && o.where === 'in') || null : null; }
    let yaw = m.spot.yaw, pt = 0, face = m.mouth.lines && this.inside ? 'you' : L.what; const P = face === 'you' ? e : face?.local; if (sp > 0.2 && d > 0.6) yaw = Math.atan2(dx, dz); else if (P) { yaw = Math.atan2(P[0] - l[0], P[2] - l[2]); pt = clamp(Math.atan2(P[1] - l[1], Math.hypot(P[0] - l[0], P[2] - l[2])), -0.35, 0.35); }
    const ty = wrap(yaw - m.yaw), turn = clamp(ty * 2.4, -1.5, 1.5); m.turnV = damp(m.turnV || 0, turn, 5, dt); m.yaw += m.turnV * dt; m.pitch = damp(m.pitch, pt, 2.2, dt); const fs = Math.sin(m.yaw), fc = Math.cos(m.yaw), vf = m.vel[0] * fs + m.vel[2] * fc, vs = m.vel[0] * fc - m.vel[2] * fs; m.root.quaternion.setFromAxisAngle(Y1, m.yaw).multiply(q0.setFromAxisAngle(X1, -m.pitch + vf * 0.12)).multiply(q1.setFromAxisAngle(Z1, -vs * 0.14 - m.turnV * 0.05));
    this._lag(m, vs, 0, vf, dt); s.gaze = P && Math.abs(ty) < 1.2 ? this._gaze(m, ty, 0) : null; s.lamp = 0.3; s.wind = 0; s.storm = (ctx.spark || 0) * 0.4; s.aim = s.sun = null; s.flag = 0; s.home = s.alarm = 0; m.dusk = 1; s.lift = clamp(Math.hypot(vf, vs) * 0.4, 0, 0.3);
  }
  _push(l, r) { for (const s of this.ship.solids) { if (s.y0 !== undefined && (l[1] - 0.4 > s.y1 || l[1] + 0.4 < s.y0)) continue; if (s.r !== undefined) { const dx = l[0] - s.x, dz = l[2] - s.z, d = Math.hypot(dx, dz), R = s.r + r; if (d < R && d > 1e-4) { l[0] += dx / d * (R - d); l[2] += dz / d * (R - d); } } } }
  _gaze(m, x, y) { m.gazeOut[0] = clamp(x * 1.6, -1, 1); m.gazeOut[1] = clamp(y * 1.8, -1, 1); return m.gazeOut; }
  _lag(m, x, y, z, dt) { const k = 0.028; m.lag[0] = damp(m.lag[0], clamp(-x * k, -0.07, 0.07), 3, dt); m.lag[1] = damp(m.lag[1], clamp(-y * k, -0.05, 0.05), 3, dt); m.lag[2] = damp(m.lag[2], clamp(-z * k, -0.09, 0.05), 3, dt); }

  // ---- what there is to see out there, looked up twice a second
  _look(dt, ctx) {
    const F = this.find; if ((F.t -= dt) > 0 || !this.player || !ctx.terra) return; F.t = 0.5; const P = this.player.pos, X = ctx.place?.parts || {}, T = ctx.terra, d2 = (a) => (a ? Math.hypot(a[0] - P[0], a[1] - P[1], a[2] - P[2]) : 1e9); const g = ctx.finds || {};
    F.singular = vec(g.singular) || (X.singular && !X.singular.taken ? vec(X.singular.pos) : null); F.answer = vec(g.answer) || (X.answer && !X.answer.taken ? vec(X.answer.pos) : null); F.ruin = vec(g.ruin) || first(X.ruins, P, 60) || first(X.marks, P, 90);
    let c = null, cd = 1e9, big = null; const be = some(X.herd, P, 26); if (be) for (const b of be) { if (!b?.pos) continue; const d = d2(b.pos); if ((b.spec?.size || 0) > 9) big = b.pos; else if (d < cd) { cd = d; c = b.pos; } } F.creature = vec(g.creature) || c; F.giant = vec(g.giant) || big || first(X.marks, P, 400);
    let th = null; if (ctx.threat !== undefined) th = vec(ctx.threat); else if (Array.isArray(X.counters?.figures)) for (const f of X.counters.figures) if (f?.pos && (!th || d2(f.pos) < d2(th))) th = f.pos; F.threat = th && d2(th) < 45 ? th : null;
    // the gentle way down, and the nearest water: a ring of looks about you
    F.k = ((F.k || 0) + 1) % 8; const a = F.k / 8 * TAU; up.set(P[0], P[1], P[2]).normalize(); r3.set(up.y, -up.x, 0.0001).normalize(); f3.crossVectors(up, r3); const h0 = T.alt([up.x, up.y, up.z]); for (const [r, key] of [[9, 'low'], [26, 'wet']]) { v.copy(up).multiplyScalar(T.R).addScaledVector(r3, Math.cos(a) * r).addScaledVector(f3, Math.sin(a) * r).normalize(); const dir = [v.x, v.y, v.z], h = T.alt(dir), sea = T.sea ?? null; if (key === 'low') { if (F.k === 0) { F.down = F._dn || null; F._lo = 0; F._dn = null; } if (h - h0 < (F._lo || 0) - 0.4) { F._lo = h - h0; F._dn = dir.map((x) => x * (T.R + h + 0.5)); } } else { if (F.k === 0) { F.water = F._wa || null; F._wa = null; } if (sea !== null && h < sea) F._wa = dir.map((x) => x * (T.R + sea)); } }
  }

  _beside(m, ctx, o) {                                          // where it would like to be: behind and to a side of the way you are going
    const p = this.player, P = p.pos; up.set(P[0], P[1], P[2]).normalize(); if (!m.head) { m.head = new THREE.Vector3(); const f = p.facing; if (f) m.head.set(f.x ?? f[0], f.y ?? f[1], f.z ?? f[2]); else m.head.set(0, 0, 1); } f3.copy(m.head).addScaledVector(up, -m.head.dot(up)); if (f3.lengthSq() < 1e-6) f3.set(up.y, -up.x, 0); f3.normalize(); r3.crossVectors(f3, up);
    const sit = p.mode === 'sit' || p.mode === 'seat'; const glad = m.look.what === 'you' && (p.speed || 0) < 5, idle = smooth(1.2, 3.5, m.idle || 0); let b = -BACK + 0.7 * Math.sin(this.t * 0.11 + m.token), s = SIDE; b += (1.1 - b) * Math.max(idle, glad ? 0.95 : 0); s -= 0.35 * idle; if (sit) { b = 0.55; s = 1.3; }
    // it keeps behind, comes round ahead of you to look back now and then, and when you stop; never close to the eye, and before you when you look through your own
    { const E = this._eye, ex = E[0] - P[0], ey = E[1] - P[1], ez = E[2] - P[2], h = ex * up.x + ey * up.y + ez * up.z, d = Math.sqrt(Math.max(0, ex * ex + ey * ey + ez * ez - h * h)); if (d < 0.6 && h < 2.2) { b = Math.max(b, 2); s = 1.45; } else if (d < 12) b = Math.max(b, Math.min(1, 2.7 + ex * f3.x + ey * f3.y + ez * f3.z)); }
    m.b = m.b === undefined ? b : damp(m.b, b, 0.9, this.dt || 0.016); b = m.b;
    o[0] = P[0] + f3.x * b + r3.x * s * m.side; o[1] = P[1] + f3.y * b + r3.y * s * m.side; o[2] = P[2] + f3.z * b + r3.z * s * m.side; return o;
  }
  _follow(m, dt, t, ctx) {
    const p = this.player, P = p.pos, T = ctx.terra, s = m.state, C = m.pos, V = m.vel, F = this.find, W = ctx.weather || {}, night = ctx.clock?.night ?? 0, wind = clamp(W.wind ?? 0.2, 0, 1), sit = p.mode === 'sit'; up.set(P[0], P[1], P[2]).normalize();
    // the way you are going, slowly believed
    const sp = p.speed || 0, pv = p.vel, vx = pv ? pv.x ?? pv[0] : 0, vy = pv ? pv.y ?? pv[1] : 0, vz = pv ? pv.z ?? pv[2] : 0; const fx = p.facing; if (!m.head) this._beside(m, ctx, this._d); if (sp > 0.7 && pv) { v.set(vx, vy, vz); v.addScaledVector(up, -v.dot(up)); if (v.lengthSq() > 0.2) m.head.lerp(v.normalize(), 1 - Math.exp(-1.6 * dt)).normalize(); m.idle = 0; } else { m.idle = (m.idle || 0) + dt; const own = dist(this._eye, P) < 2.1; if ((sit || own) && fx) m.head.lerp(v.set(fx.x ?? fx[0], fx.y ?? fx[1], fx.z ?? fx[2]), 1 - Math.exp(-(own ? 0.5 : 1) * dt)).normalize(); }
    // which side: the one away from the eye's line to you, and it does not change its mind quickly
    this._beside(m, ctx, this._d); const D = this._d, E = this._eye; v.set(E[0] - P[0], E[1] - P[1], E[2] - P[2]); const camSide = v.dot(r3) * m.side, camBack = -v.dot(f3), eyeD = v.length(); m.swap = (m.swap || 0) - dt; if (camSide > 0.5 && camBack > 0.6 && eyeD > 1.6 && m.swap < 0) { m.side = -m.side; m.swap = 6; this._beside(m, ctx, D); }
    // something counting comes: behind you, and low
    const scared = F.threat; if (scared) { v.set(P[0] - scared[0], P[1] - scared[1], P[2] - scared[2]); v.addScaledVector(up, -v.dot(up)).normalize(); for (let i = 0; i < 3; i++) D[i] = P[i] + v.getComponent(i) * 1.15; if (m.feel !== 'startled') { m.feel = 'wary'; m.feelT = 0.6; } }
    // nothing to do: go and look at something near, and come back
    const L = m.look; if ((L.t -= dt) < 0) { L.t = m.r.range(4, 11); L.what = null; const opt = []; if (!scared) { if (F.creature) opt.push(['creature', F.creature, 3]); for (const h of m.help) if (h.does === 'point') { const at = h.to === 'ship' ? ctx.flight?.landed !== false && ctx.flight?.pos : F[h.to]; if (at) opt.push([h.to, at, 2.2]); } if (F.answer && dist(F.answer, P) < 30) opt.push(['answer', F.answer, 1]); if (F.ruin && dist(F.ruin, P) < 40) opt.push(['ruin', F.ruin, 1]); if (ctx.interest) for (const i of ctx.interest) opt.push([i.kind || 'thing', vec(i), i.weight || 1]); opt.push(['you', null, sp < 0.5 ? 2.2 : 0.8], ['ahead', null, sit ? 3.5 : 1.6]); const k = opt[m.r.weighted(opt.map((o) => o[2]))]; L.what = k[0]; if (k[1]) for (let i = 0; i < 3; i++) L.pos[i] = k[1][i]; if (k[1] && L.what !== m.toldOf) { m.toldOf = L.what; this.bus?.emit('crew-look', { token: m.token, at: L.what, pos: L.pos.slice() }); if (m.feelT <= 0) m.feels('curious', 3); } } }
    const at = L.what && L.what !== 'you' && L.what !== 'ahead' ? L.pos : null; if (at && !scared && m.idle > 2.5 && !sit) { v.set(at[0] - P[0], at[1] - P[1], at[2] - P[2]); v.addScaledVector(up, -v.dot(up)); const l = v.length(); if (l > 1.5) { const r = Math.min(2.6, l * 0.5); v.multiplyScalar(r / l); for (let i = 0; i < 3; i++) D[i] = P[i] + v.getComponent(i) + r3.getComponent(i) * m.side * 0.9; } }
    // out of the eye's line: push the wish sideways until it is clear of it
    { v.set(D[0] - E[0], D[1] - E[1], D[2] - E[2]); w.set(P[0] + up.x * 1.2 - E[0], P[1] + up.y * 1.2 - E[1], P[2] + up.z * 1.2 - E[2]); const l = w.length(); if (l > 1.4) { w.divideScalar(l); const a = v.dot(w); if (a > -0.3 && a < l + 1.2) { v.addScaledVector(w, -a).addScaledVector(up, -v.dot(up)); const e = v.length(), need = a < 1.6 ? 1.5 : 0.95; if (e < need) { if (e < 0.05) v.copy(r3).multiplyScalar(m.side); v.normalize(); for (let i = 0; i < 3; i++) D[i] += v.getComponent(i) * (need - e); } } } }

    // glide there: a dead zone when you stand still, quick but never hurried when you go
    let dx = D[0] - C[0], dy = D[1] - C[1], dz = D[2] - C[2]; v.set(dx, dy, dz); v.addScaledVector(up, -v.dot(up)); let d = v.length(); const pd = dist(C, P); if (pd > 90) { for (let i = 0; i < 3; i++) C[i] = D[i]; V[0] = V[1] = V[2] = 0; m.alt = null; m.shown = 0; d = 0; v.set(0, 0, 0); }
    const calm = m.idle > 0.8 && !scared && !at, need = calm && d < 1.1 && !sit ? 0 : d, top = Math.max(1.6, Math.min(24, need * 0.9)), go = Math.min(need * 1.1, top); if (d > 1e-3) v.multiplyScalar(go / d); if (sp > 0.7 && pv) { f3.set(vx, vy, vz); v.add(f3.addScaledVector(up, -f3.dot(up))); }   // your own pace, and then the gap
    const rate = scared ? 5 : 2.6; w.set(V[0], V[1], V[2]); w.addScaledVector(up, -w.dot(up)); w.lerp(v, 1 - Math.exp(-rate * dt)); if (w.lengthSq() < 1e-6) w.set(0, 0, 0);
    for (let i = 0; i < 3; i++) V[i] = w.getComponent(i); const speed = w.length();
    if (pd < 1.05 && pd > 0.01) { v.set(C[0] - P[0], C[1] - P[1], C[2] - P[2]); v.addScaledVector(up, -v.dot(up)).normalize(); for (let i = 0; i < 3; i++) C[i] += v.getComponent(i) * (1.05 - pd) * Math.min(1, dt * 5); }
    for (let i = 0; i < 3; i++) C[i] += V[i] * dt;
    // height: over the ground here and a little ahead, or over water; up with you when you fly
    const u = this._u, dirAt = (k) => { const x = C[0] + V[0] * k, y = C[1] + V[1] * k, z = C[2] + V[2] * k, l = Math.hypot(x, y, z); u[0] = x / l; u[1] = y / l; u[2] = z / l; return u; }, sea = T.sea ?? -1e9, h0 = Math.max(T.alt(dirAt(0)), sea), h1 = Math.max(T.alt(dirAt(0.45)), sea), gh = Math.max(h0, h1 * 0.85 + h0 * 0.15), pAlt = Math.hypot(P[0], P[1], P[2]) - T.R; let deck = null; if (ctx.env?.floor && ctx.flight?.landed && dist(C, ctx.flight.pos) < 14) { this._w[0] = C[0]; this._w[1] = C[1]; this._w[2] = C[2]; const fl = ctx.env.floor(this._w); deck = fl.h - T.R; }
    const ground = deck !== null ? Math.max(gh, deck) : gh, fly = pAlt - Math.max(T.alt([up.x, up.y, up.z]), sea) > 2.6; let want = ground + (scared ? 0.85 : sit ? 0.95 : HOVER); if (fly) want = Math.max(want, pAlt + 0.7); if (m.alt === null) m.alt = Math.max(want, Math.hypot(C[0], C[1], C[2]) - T.R); const was = m.alt; m.alt = damp(m.alt, want, want > m.alt ? 4.2 : 1.9, dt); m.alt = Math.max(m.alt, h0 + 0.62); const vyb = (m.alt - was) / Math.max(dt, 1e-3);
    { const g = wind * 0.05, l = Math.hypot(C[0], C[1], C[2]), k = (T.R + m.alt + g * 0.5 * Math.sin(t * 1.7 + m.yaw)) / l; C[0] *= k; C[1] *= k; C[2] *= k; }

    // which way to face, and how to lean
    up.set(C[0], C[1], C[2]).normalize(); let look = null; if (m.mouth.lines && pd < 9 && sp < 2) look = 'you'; else if (scared) look = scared; else look = L.what; const eyeH = look === 'you' ? (sit ? 0.95 : 1.4) : 0.6, tgt = look === 'you' ? P : Array.isArray(look) ? look : at; if (tgt) { w.set(tgt[0] + up.x * eyeH - C[0], tgt[1] + up.y * eyeH - C[1], tgt[2] + up.z * eyeH - C[2]); if (speed > 3.2 && look !== 'you') w.copy(m.head); } else if (speed > 0.8) w.set(V[0], V[1], V[2]); else w.copy(m.head);
    const el = w.dot(up), ln = w.length() || 1; w.addScaledVector(up, -el); if (w.lengthSq() < 1e-6) w.copy(m.head).addScaledVector(up, -m.head.dot(up)); w.normalize(); if (!m.f) m.f = w.clone(); m.f.addScaledVector(up, -m.f.dot(up)).normalize(); r3.crossVectors(up, m.f); const err = Math.atan2(w.dot(r3), w.dot(m.f)); m.turnV = damp(m.turnV || 0, clamp(err * 2.6, -2.2, 2.2), 5, dt); m.f.applyAxisAngle(up, m.turnV * dt).normalize(); r3.crossVectors(up, m.f);
    const vf = V[0] * m.f.x + V[1] * m.f.y + V[2] * m.f.z, vs = V[0] * r3.x + V[1] * r3.y + V[2] * r3.z; m.pitch = damp(m.pitch, tgt ? clamp(Math.asin(clamp(el / ln, -1, 1)), -0.45, 0.4) : 0, 2, dt); m.roll = damp(m.roll, clamp(-vs * 0.05 - m.turnV * 0.05, -0.25, 0.25), 4, dt);
    M.makeBasis(r3, up, m.f); m.root.quaternion.setFromRotationMatrix(M).multiply(q0.setFromAxisAngle(X1, -m.pitch + clamp(vf * 0.035, -0.12, 0.22))).multiply(q1.setFromAxisAngle(Z1, m.roll)); this._lag(m, vs, vyb, vf, dt);
    m.yaw = t * 0.3; m.state.gaze = tgt ? this._gaze(m, err, (el / ln) - m.pitch) : speed > 1 ? this._gaze(m, 0, 0) : null;
    // lights and signs
    const h = m.traits, dark = smooth(0.15, 0.7, night); s.lamp = scared ? 0.05 : Math.max(0.12, dark); m.dusk = 1 + (h.Flank === 'Solar Wings' ? 1.4 * smooth(0.15, 0.6, night) * (1 - smooth(0.85, 1, night) * 0.4) : 0); s.wind = wind; s.lift = clamp(speed * 0.06 + Math.max(0, vyb) * 0.25, 0, 1); const ps = this.player.self?.chord?.[7] || 0; s.storm = clamp((W.storm || 0) * 0.8 + (ctx.spark ?? (ctx.place?.world?.chord?.[7] || 0) * 0.8 + ps * 0.6), 0, 1); s.aim = null;
    if (h.Head === 'Dish' || h.Head === 'Rabbit Ears') { if (F.singular) { m.aim[0] = F.singular[0] - C[0]; m.aim[1] = F.singular[1] - C[1]; m.aim[2] = F.singular[2] - C[2]; const l = Math.hypot(...m.aim) || 1; m.aim[0] /= l; m.aim[1] /= l; m.aim[2] /= l; s.aim = m.aim; } }
    if (h.Head === 'Beacon' && ctx.flight?.pos) { v.set(ctx.flight.pos[0] - C[0], ctx.flight.pos[1] - C[1], ctx.flight.pos[2] - C[2]).normalize(); s.home = smooth(0.4, 0.95, v.dot(m.f)); } if (h.Back === 'Signal Mast') { const b = Math.max(W.storm || 0, W.coming || 0); s.alarm = b; if (b > 0.5 && !m.warned) { m.warned = true; this._sense('storm'); } else if (b < 0.2) m.warned = false; } if (h.Back === 'Banner') { const e = m.root.matrixWorld.elements, g = U.uWind.value; s.flag = Math.atan2(g.x * e[8] + g.y * e[9] + g.z * e[10], -(g.x * e[0] + g.y * e[1] + g.z * e[2])); }
    if (h.Flank === 'Solar Wings') { const S = U.uSunDir.value, o = m.sun || (m.sun = [0, 0, 0]); o[0] = S.x; o[1] = S.y; o[2] = S.z; s.sun = U.uSunCol.value.y > 0.03 ? o : null; }
  }

  // a thin warm thread behind the one with Exhaust Pipes: one draw, remade only when it moves on
  _smoke(dt, t, out) {
    const on = out?.ready && out.traits.Back === 'Exhaust Pipes'; if (!on && !this.trail) return; const N = 400; if (!this.trail) { const pts = new THREE.Points(new THREE.BufferGeometry(), trailMat()); pts.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); pts.geometry.setAttribute('a', new THREE.BufferAttribute(new Float32Array(N), 1)); pts.frustumCulled = false; pts.layers.set(1); pts.renderOrder = 3; pts.userData.p = Array.from({ length: N }, () => ({ pos: [0, 0, 0], a: 0 })); pts.userData.i = 0; this.stage.add(pts, [0, 0, 0]); this.trail = pts; }
    const L = this.trail.userData, P = this.trail.geometry.attributes.position, A = this.trail.geometry.attributes.a, last = L.p[(L.i + N - 1) % N], e4 = on ? out.root.matrixWorld.elements : null;
    if (on) { const h = 0.22 + 0.04 * Math.sin(t * 1.3), to = this._d; for (let i = 0; i < 3; i++) to[i] = out.pos[i] + e4[4 + i] * h - e4[8 + i] * 0.2; const d = last.a > 0 ? dist(last.pos, to) : 1e9, n = d > 12 ? 1 : Math.min(40, Math.floor(d / 0.1)); const a = this._u; if (n) for (let i = 0; i < 3; i++) a[i] = last.pos[i]; for (let j = 1; j <= n; j++) { const q = L.p[L.i], k = Math.min(1, j * Math.max(0.1, d / 40) / d); for (let i = 0; i < 3; i++) q.pos[i] = d > 12 ? to[i] : a[i] + (to[i] - a[i]) * k; q.a = 1; L.i = (L.i + 1) % N; } }
    const o = this.trail.userData.at, e = this._eye; o[0] = e[0]; o[1] = e[1]; o[2] = e[2]; this.trail.position.set(0, 0, 0); let any = false; for (let i = 0; i < N; i++) { const q = L.p[i]; q.a = Math.max(0, q.a - dt / 75); any = any || q.a > 0; P.array[i * 3] = q.pos[0] - e[0]; P.array[i * 3 + 1] = q.pos[1] - e[1]; P.array[i * 3 + 2] = q.pos[2] - e[2]; A.array[i] = q.a * (out ? out.bot.ex || 1 : 0.6); } P.needsUpdate = A.needsUpdate = true; this.trail.visible = any;
  }
  setTint(c) { const l = luma(c) || 1; this.tint = c.map((x) => 0.86 + 0.14 * x / l); for (const m of this.aboard) m.bot.setTint(this.tint); }   // lean toward the world's own light, a little
}
// other parts of the game, asked politely: whatever they answer, or nothing
const some = (part, P, r) => { try { const l = typeof part?.near === 'function' ? part.near(P, r) : null; return Array.isArray(l) ? l : null; } catch { return null; } }, first = (part, P, r) => { const l = some(part, P, r); return l?.length ? vec(l[0]) : null; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
let _tm = null; function trailMat() { return (_tm ||= new THREE.ShaderMaterial({ name: 'thread', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, vertexShader: 'attribute float a; varying float vA; void main(){ vec4 c = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); float d = max(0.5, length(position)); vA = a * smoothstep(1.5, 4.0, d) * exp(-d * 0.012); gl_Position = c; gl_PointSize = clamp(34.0 / d, 1.0, 9.0); }', fragmentShader: 'precision highp float; varying float vA; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float k = max(0.0, 1.0 - dot(q, q)); gl_FragColor = vec4(vec3(0.03, 0.025, 0.02) * k * k * vA, 0.0); }' })); }
export { VOX };
