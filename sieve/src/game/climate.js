// Dangerous weather, and the suit's shield that stands between it and the player. One idea for all of it: danger uses the shield up, shelter fills it.
//   stormAt(world, t, out) -> { kind, harsh 0..1, next seconds until the next one (0 while it lasts), age, last, since, turn, row }     pure: the same for everybody who stands there.
//        A world without a type, or of a type that has no danger, has none: kind null, harsh 0, next Infinity
//   new Climate(game)   update(dt)      shield 0..100     danger 0..1 what gets through to one here, now (what a cave does by itself can be more)     sign null | { kind, name, next, harsh } from the warning until it is over
//        sheltered 0..1      lee: is there a hill up the wind      slow: how fast the bike still goes      hud(s): s.shield for ui/shield.js
// A danger is a line in DANGERS, by the type of the world. How it looks is in conditions.js (_harsh), gfx/air.js and gfx/composite.js; test: dev/climate.test.mjs
import { hash2, unit } from '../core/hash.js';
import { clamp, smooth } from '../core/math.js';

// each, last: seconds from one to the next, and how long one lasts, its coming and going counted   sight: how far one sees in it (m)   falls: what is in the air   cure: the potion that fills the shield at once
// bike: how fast it still goes   keeps: what is left of the danger behind a hill   turn: how far the wind may turn before it (radians)
export const DANGERS = {
  blackwell: { kind: 'sandstorm', name: 'Sandstorm', each: [720, 1200], last: [100, 180], sight: 40, falls: 'dust', cure: 'ice', bike: 0.55, keeps: 1 / 3, turn: 1.1 },
  underglass: { kind: 'whiteout', name: 'Whiteout', each: [720, 1200], last: [100, 180], sight: 30, falls: 'snow', cure: 'fire', bike: 0.75, keeps: 1 / 3, turn: 1.1 },
};
export const WARN = 125, FULL = 150, FILL = 8, GENTLE = 360, RISE = 4, FADE = 14;                  // WARN: said so long before; FULL: seconds a shield lasts; FILL: seconds until it is whole again; GENTLE: the first landing; RISE, FADE: it comes at once and goes slowly
const LOW = 0.25, MOST = 7.5, LEE = [8, 20, 45], pick = (r, u) => r[0] + (r[1] - r[0]) * u;

// storms lie in cells of the clock, one in each, so that nobody has to count from the beginning
const startOf = (R, s, i) => { const c = (R.each[0] + R.each[1]) / 2; return (i + 0.5) * c + (unit(hash2(s, i)) - 0.5) * (R.each[1] - R.each[0]) / 2; };
export const rowOf = (world) => DANGERS[world?.type] || null;
export function stormAt(world, t, out = {}, R = rowOf(world)) {
  if (!R || !world.air?.density) return calm(out); const s = hash2(world.seed >>> 0, 0x5707), c = (R.each[0] + R.each[1]) / 2; let i = Math.floor(t / c); if (startOf(R, s, i) > t) i--; const at = startOf(R, s, i);
  return during(R, t - at, pick(R.last, unit(hash2(s ^ 0x1a57, i))), startOf(R, s, i + 1) - t, unit(hash2(s ^ 0x7a12, i)), unit(hash2(s ^ 0x7a12, i + 1)), out);
}
const calm = (o) => { o.kind = o.row = null; o.harsh = o.age = o.last = o.turn = 0; o.next = o.since = Infinity; return o; };
// age: seconds since the last one began, last: how long that one lasts, next: seconds until the one after it, u, v: which way each of them comes from
function during(R, age, last, next, u, v, o) {
  const over = age - last; o.kind = R.kind; o.row = R; o.age = age; o.last = last; o.harsh = over < 0 ? Math.max(0, smooth(0, RISE, age) * (1 - smooth(last - FADE, last, age))) : 0; o.next = over < 0 ? 0 : next; o.since = Math.max(0, over);
  o.turn = (R.turn || 0) * ((u * 2 - 1) * (1 - smooth(20, 90, o.since)) + (v * 2 - 1) * (over < 0 ? 0 : smooth(210, 178, next))); return o;      // the wind turns before there is anything to see, and back long after
}
// for looking at one (conditions.js trial): the storm of that kind which begins, or began, at a moment
export function trialAt(type, at, t, out = {}) { const R = DANGERS[type]; if (!R) return calm(out); return t < at ? during(R, 1e5, 100, at - t, 0.5, 0.7, out) : during(R, t - at, 180, 960 - (t - at), 0.7, 0.7, out); }

export const span = (n) => (n > 95 ? `${Math.max(2, Math.round(n / 60))} minutes` : n > 50 ? 'a minute' : `${Math.max(10, Math.round(n / 10) * 10)} seconds`);
export class Climate {
  constructor(game) {
    this.g = game; this.shield = 100; this.danger = 0; this.sign = null; this.sheltered = 0; this.lee = false; this.slow = 1; this.here = 0; this.place = null; this.told = false; this.was = 0; this.lt = 0; this.warned = false; this._s = { kind: '', name: '', next: 0, harsh: 0 }; this._h = { k: 1, down: false, empty: false }; this._p = [0, 0, 0];
    game.bus.on('potion', (d) => { const R = this.row; if (R && d.on && d.potion?.id === R.cure) this.shield = 100; });
  }
  get W() { return this.g.sky.weather; }
  get row() { return this.g.sky.row || null; }
  // is one new to all this? Then the first storm only shows what it is, if it comes soon after one has landed
  get gentle() { return !this.g.known.storm && this.here < GENTLE; }
  // out of reach of any weather
  get safe() { const g = this.g; return g.mode !== 'foot' || g.walker.inside || !!g.housed || !!g.scene || !!g.gate?.in; }
  update(dt) {
    const g = this.g, P = g.place, W = this.W, R = this.row, n = W.next; if (P !== this.place) { this.place = P; this.here = 0; this.told = this.warned = false; this.was = 0; this.lee = false; } const ground = !!P && (g.mode === 'foot' || g.flight.landed); if (ground) this.here += dt;
    const caves = g.mode === 'foot' ? P?.parts?.caves : null, p = g.walker.pos; this.sheltered = this.safe ? 1 : this._cave(caves, p);
    // the hill: asked twice a second, and only when there is something to hide from
    let k = 0; if (R && W.harsh > 0) { if ((this.lt -= dt) <= 0) { this.lt = 0.5; this.lee = this.sheltered < 1 && (!!g.roofed || this._lee(p)); } k = W.harsh * (1 - this.sheltered) * (this.lee ? R.keeps : 1); if (this.gentle) k = 0; } else { this.lt = 0; this.lee = false; }
    const harm = this.safe ? 0 : Math.max(0, +caves?.feel?.(p)?.harm || 0); this.danger = Math.min(MOST, k + harm); this._wear(dt, this.danger); W.clear = g.housed ? 11 : 0; this.slow = R ? 1 - (1 - R.bike) * W.harsh : 1;
    // the warning: once for each, with what helps as long as one has never stood in one
    const near = !!R && (W.harsh > 0 || n <= WARN), low = ground || (g.mode === 'helm' && g.flight.h < 1500); if (!near) this.warned = false; else if (!this.warned && low && g.started) { this.warned = true; this._say(R, n); }
    if (near) { const s = this.sign = this._s; s.kind = R.kind; s.name = R.name; s.next = n; s.harsh = W.harsh; } else this.sign = null;
    if (this.was > 0 && !(W.harsh > 0) && ground && R && !g.gate?.in) { g.known.storm = 1; g.bus.emit('storm', { kind: R.kind, on: false }); } else if (!this.was && W.harsh > 0 && ground) g.bus.emit('storm', { kind: R.kind, on: true }); this.was = ground && P ? W.harsh : 0;
  }
  _say(R, n) { const g = this.g, help = g.known.storm ? '' : '. The ship, a dome or a cave keeps it out'; g.bus.emit('notice', { text: (n > 5 ? `${R.name} in ${span(n)}` : `${R.name}`) + help }); }
  // how much of a cave is round one. Without shelter() (caves.js) the way in is asked
  _cave(C, p) { if (!C) return 0; if (C.shelter) return clamp(+C.shelter(p) || 0, 0, 1); return C.inside ? smooth(2, 10, C.depth || 0) : 0; }
  _lee(p) {
    const T = this.g.place?.terra, w = this.g.env?.windVec; if (!T || !w) return false; const l = Math.hypot(w.x, w.y, w.z); if (l < 1e-3) return false; const q = this._p, h = T.alt(unitOf(p, q));
    for (const d of LEE) { q[0] = p[0] - w.x / l * d; q[1] = p[1] - w.y / l * d; q[2] = p[2] - w.z / l * d; if (T.alt(unitOf(q, q)) - h > 1.6 + d * 0.1) return true; } return false;
  }
  // what gets through wears the shield, what one wears and has drunk slows that. Nothing left: then oneself, a hundredth a second, and never below a quarter
  _wear(dt, d) {
    const g = this.g; if (d < 0.02) { this.shield = Math.min(100, this.shield + 100 / FILL * dt); return; }
    if (!g.started || g.fight?.lostT) return; const guard = clamp(+g.work?.C?.stat?.('plating', 'guard', 0) || 0, 0, 0.6), skin = g.potions?.on?.some((x) => x.id === 'skin') ? 0.5 : 1; let use = d * (1 - guard) * skin * 100 / FULL * dt;
    if (this.shield > 0) { const s = Math.min(this.shield, use); this.shield -= s; use -= s; } if (this.shield > 0) return; const Y = g.fight?.you; if (!Y) return; const low = Y.max * LOW; if (Y.hp > low) Y.hp = Math.max(low, Y.hp - Y.max * 0.01 * Math.min(1, d) * dt); Y.since = Math.min(Y.since, 1);      // and nothing heals meanwhile
  }
  hud(s) { s.shield = null; if (this.shield > 99.5 || this.g.scene) return; const h = this._h; h.k = this.shield / 100; h.down = this.danger >= 0.02; h.empty = this.shield <= 0; s.shield = h; }
}
const unitOf = (p, o) => { const l = Math.hypot(p[0], p[1], p[2]) || 1; o[0] = p[0] / l; o[1] = p[1] / l; o[2] = p[2] / l; return o; };
