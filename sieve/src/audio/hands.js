// Near things: feet, cloth, water, the ship and everything aboard it, the interface. Mostly
// single sounds drawn beforehand (draw.js), placed and varied here; the ship's hum and its
// engine are live, and sit on the root like everything else.
import { clamp, smooth } from '../core/math.js';
import { Rng, hash2 } from '../core/hash.js';
import { ranked } from '../essence/essence.js';
import { VARIANTS, NAMES } from './draw.js';
import { near, ROOT } from './tuning.js';
import { petal } from './fork.js';
import { quiver, breath, bend } from './instruments.js';
import { to, swell } from './rack.js';

const STEP = { soil: 0.17, grass: 0.145, rock: 0.13, sand: 0.145, snow: 0.16, water: 0.2, metal: 0.15, glass: 0.11 };

export class Hands {
  constructor(R) {
    this.R = R; this.r = R.r; const g = (v, d) => R.g(v, d), ctx = R.ctx; this.timers = []; this.you = [1, 0, 0, 0, 0, 0, 0, 0]; this.settling = 0; this.settleAt = 0; this.creakAt = 40;
    // the ship: in the cabin it is all around you; from outside it is a thing over there
    this.ship = g(1); this.inside = g(0, R.here); this.outside = g(0, R.out); this.shipPan = ctx.createStereoPanner(); this.vIn = R.valve(this.ship, this.inside); this.vOut = R.valve(this.ship, this.shipPan); this.shipPan.connect(this.outside); this.cab = g(1); this.vCab = R.valve(this.cab, R.here);
    const hl = R.f('lowpass', 420, 0.5), hum = this.hum = g(0, this.ship); hl.connect(hum); for (const [k, a, s] of [[1, 0.5, 0], [2, 0.34, 1], [3, 0.12, 2], [4, 0.08, 0], [6, 0.03, 1]]) { const o = ctx.createOscillator(), v = g(a, hl), w = g(a * 0.25, v.gain); o.frequency.value = ROOT * k; o.connect(v); R.sway[s].connect(w); o.start(); }
    const rf = this.roarF = R.f('lowpass', 110, 0.8), rg = this.roar = g(0, this.ship); R.brown.connect(rf); rf.connect(rg);
    const pf = this.jetF = R.f('bandpass', 420, 1.4), pg = this.jet = g(0, this.ship); R.pink.connect(pf); pf.connect(pg);
    const tl = R.f('lowpass', 700, 0.5), tg = this.turn = g(0, this.ship); tl.connect(tg); this.turns = [2, 2.004, 3].map((k) => { const o = ctx.createOscillator(); o.setPeriodicWave(R.waves.warm); o.frequency.value = ROOT * k; o.connect(tl); o.start(); return { o, k }; });
    const vf = R.f('bandpass', 260, 0.7), vg = this.vent = g(0, this.cab); R.pink.connect(vf); vf.connect(vg);              // air going round
    const crt = ctx.createOscillator(), cg = this.crt = g(0, this.cab); crt.frequency.value = ROOT * 144; crt.connect(cg); crt.start();
    this.still = R.bed('bubbles', null, R.here, { lp: 1300 });
    // the hoverbike: three close tones that rise with the speed, and the air under it
    const bl = this.bikeF = R.f('lowpass', 500, 0.6), bh = this.bikeHum = g(0), ba = this.bikeA = R.f('bandpass', 380, 0.9), bg = this.bikeAir = g(0), out = this.bike = g(1); bl.connect(bh); bh.connect(out); R.pink.connect(ba); ba.connect(bg); bg.connect(out); this.vBike = R.valve(out, R.here);
    this.bikes = [[2, 0.5], [2.012, 0.42], [3, 0.3], [6, 0.07]].map(([k, a]) => { const o = ctx.createOscillator(); o.setPeriodicWave(R.waves.warm); o.frequency.value = ROOT * k; o.connect(g(a, bl)); o.start(); return { o, k }; });
  }
  play(name, o = {}) { return this.R.shot(name, o, VARIANTS[name] ?? 1); }
  later(sec, f) { this.timers.push({ at: this.R.ctx.currentTime + sec, f }); }
  tone(i) { const T = ranked(this.you); return T[i % T.length] ?? 0; }

  update(dt, s, now) {
    const R = this.R, S = s.ship, P = s.player, aboard = s.aboard, run = S.run ?? !S.landed ? 1 : 0, thr = Math.max(clamp(S.throttle || 0, 0, 1.2), run * 0.42 * smooth(0, 0.8, S.legs || 0)), lull = s.lull ? 0.2 : 1,     // (with the legs out she stands on her engine until she is down)
      fold = s.mode === 'fold' ? 1 : 0, far = 1 / (1 + (S.dist || 0) / 14);
    this.vIn.set(aboard, now); this.vCab.set(aboard, now); this.vOut.set(!aboard && s.mode !== 'boot' && far > 0.03 && !(S.dist > 400), now);
    to(this.inside.gain, aboard ? 0.9 : 0, now, 0.4); to(this.outside.gain, aboard || s.mode === 'boot' ? 0 : far * (S.dist > 400 ? 0 : 1), now, 0.4); to(this.shipPan.pan, clamp(S.pan || 0, -1, 1) * 0.8, now, 0.2);
    to(this.hum.gain, aboard ? (0.05 + 0.015 * run) * lull : 0.04 + 0.08 * run, now, s.lull ? 0.5 : 1.1); const sp = clamp((S.speed || 0) / 320, 0, 1.3), airy = s.world && !s.high ? s.world.air?.density ?? 1 : 0;
    to(this.roar.gain, run * (0.06 + 0.25 * thr + 0.22 * sp * airy) * (1 - fold * 0.7), now, 0.35); to(this.roarF.frequency, 85 + 300 * thr + 220 * sp * airy, now, 0.4); to(this.jet.gain, run * (0.02 + 0.13 * thr + 0.24 * sp * airy) * (1 - fold * 0.6), now, 0.3); to(this.jetF.frequency, 300 + 420 * thr + 520 * sp * airy, now, 0.5);
    to(this.turn.gain, run * (0.016 + 0.04 * thr) * (1 - fold), now, 0.4); for (const t of this.turns) to(t.o.frequency, ROOT * t.k * (1 + 0.5 * smooth(0.1, 1, thr)), now, 1.1);
    to(this.vent.gain, aboard ? 0.05 * lull : 0, now, s.lull ? 0.5 : 1.4); to(this.crt.gain, aboard && s.mode === 'cabin' ? 0.0007 * lull : 0, now, 0.6); this.still.set(aboard && s.mode === 'cabin' && !s.lull ? 0.09 * (s.near.still ?? 0.7) : 0, now, 1);
    // under one: how fast, how hard it is pushed, and lighter while it is off the ground
    const B = s.bike, rides = !!B && s.mode === 'foot', bv = rides ? clamp(B.speed / 32, 0, 1.2) : 0, bp = rides ? clamp(B.push, 0, 1) : 0, up = rides && B.air ? 1 : 0; this.riding = rides; this.vBike.set(rides, now);
    to(this.bikeHum.gain, rides ? 0.05 + 0.035 * bp + 0.03 * bv : 0, now, rides ? 0.22 : 0.3); to(this.bikeF.frequency, 420 + 520 * bv + 420 * bp, now, 0.3); to(this.bikeAir.gain, rides ? (0.03 + 0.2 * bv + 0.04 * bp) * (1 - 0.35 * up) : 0, now, 0.3); to(this.bikeA.frequency, 340 + 760 * bv, now, 0.4);
    for (const t of this.bikes) to(t.o.frequency, ROOT * t.k * (rides ? 1 + 0.42 * bv + 0.08 * bp + 0.06 * up : 0.75), now, rides ? 0.4 : 0.25);
    this.now_ = s.mode; if (s.self?.chord) this.you = s.self.chord;
    // swimming: an arm at a time; and coming up for air
    if (s.mode === 'swim' && P.speed > 0.4 && now > (this.strokeAt || 0)) { this.strokeAt = now + this.r.range(0.95, 1.5) * (P.speed > 3 ? 0.8 : 1); this.stroke(); } const wet = P.underwater > 0.5; if (this.under && !wet) { this.splash(0.32); this.play('exhale', { gain: 0.1, rate: 1.4, when: now + 0.2 }); } this.under = wet;
    // metal cooling, and an old ship at rest
    if (this.settling > 0 && now > this.settleAt) { const k = this.settling; this.settling -= 0.03; this.settleAt = now + this.r.range(0.3, 1.1) / (0.08 + k * k); this.play('settle', { gain: 0.075 * (0.4 + 0.6 * k) * this.r.range(0.4, 1) * (aboard ? 1 : far), pan: this.r.range(-0.8, 0.8), dest: aboard ? R.here : R.out, rate: this.r.range(0.85, 1.2), room: 0.2 }); }
    if (now > this.creakAt) { this.creakAt = now + this.r.range(45, 140); if (aboard) this.play(this.r.chance(0.5) ? 'creak' : 'settle', { gain: 0.045, pan: this.r.range(-0.9, 0.9), lp: 900, rate: this.r.range(0.7, 1), room: 0.6 }); }
    if (this.timers.length) { const due = this.timers.filter((t) => t.at <= now); if (due.length) { this.timers = this.timers.filter((t) => t.at > now); for (const t of due) t.f(); } }
  }

  // ---------------------------------------------------------------- the body
  step({ surface = 'soil', speed = 1.6, left = false, soft = false } = {}, s) {
    if (soft) return;                                             // (some steps make no sound)
    const u = NAMES.surfaces.includes(surface) ? surface : 'soil', k = clamp(0.55 + speed * 0.13, 0.5, 1.35), pan = (left ? -0.09 : 0.09) * (s.other > 0.5 ? 2 : 1), r = this.r, bare = s.world && s.world.air?.density === 0 && !s.aboard, over = s.other > 0.5;       // (beyond the door nothing is louder than you are)
    this.play('step-' + u, { gain: STEP[u] * k * (over ? 1.3 : 1) * r.range(0.8, 1.12), rate: r.range(0.9, 1.1), pan, lp: bare ? 320 : over ? 2700 : u === 'metal' ? 2600 : 5200, room: u === 'metal' ? 0.25 : 0 }); if (r.chance(over ? 0.7 : 0.3)) this.play('cloth', { gain: (over ? 0.05 : 0.03) * k, rate: r.range(0.85, 1.15), pan: pan * 2 });
  }
  jump(again = false) { if (this.riding) { this._motor(0.45, 0.035, 2.5, 4); return; } if (again) return this._lift(near(4, 250), near(4, 500), 0.4, 0.034); this.play('cloth', { gain: 0.1, rate: 1.15 }); this.play('step-soil', { gain: 0.1, rate: 1.1, lp: 1800 }); }
  // air that gives way under you, with a pitch in it: from one tone up (or down) to another
  _lift(f0, f1, secs, gain) { const R = this.R; bend(R, f0, f1, { when: R.ctx.currentTime + 0.01, a: secs * 0.35, h: 0.05, r: secs * 2.4, at: 0.04, over: secs * 0.35, gain, bright: 1000, wave: 'hum', hall: 0.7, dest: R.here }); breath(R, f1, { a: secs * 0.4, h: 0.05, r: secs * 2, gain: gain * 1.5, q: 3, loosen: true, hall: 0.4, dest: R.here }); this.play('cloth', { gain: 0.1, rate: 1.3, lp: 3600 }); }
  coil() { this.play('cloth', { gain: 0.05, rate: 0.7, lp: 3000 }); this._lift(near(this.tone(0), 165), near(this.tone(0), 165) * 1.125, 0.3, 0.03); }
  soar(on) { const f = near(this.tone(0), 220); if (on) this._lift(f, f * 1.5, 1.1, 0.045); else this._lift(f * 1.5, f, 0.6, 0.026); }
  breach() { const now = this.R.ctx.currentTime; if (now > (this.breached || 0)) { this.breached = now + 0.8; this.splash(0.7); this._lift(near(1, 165), near(1, 330), 0.5, 0.036); for (let i = 0; i < 3; i++) this.play('drip', { gain: 0.06, when: now + 0.45 + i * this.r.range(0.12, 0.26), pan: this.r.range(-0.4, 0.4) }); } }
  // something very large puts a foot down
  tread({ dist = 60, size = 30 } = {}, pan = 0) { const g = clamp(size / 45, 0.4, 1.4) / (1 + dist / 55); if (g < 0.02) return; this.play('thunk', { gain: 0.5 * g, rate: clamp(26 / size, 0.42, 0.85), lp: 90 + 420 * g, pan: pan * 0.6, dest: this.R.out, far: 0.4 }); if (dist < 70) this.play('settle', { gain: 0.03 * g, lp: 700, when: this.R.ctx.currentTime + 0.12 }); }
  touch(speed = 4) { const k = clamp(speed / 14, 0.2, 1); this.play('land', { gain: 0.16 + 0.3 * k, rate: this.r.range(0.92, 1.05) * (1.1 - 0.2 * k) }); this.play('cloth', { gain: 0.07 + 0.08 * k, when: this.R.ctx.currentTime + 0.05 }); }
  splash(size = 0.5) { const k = clamp(size, 0.05, 1.5); if (k < 0.18) this.play('plop', { gain: 0.16 + k }); else this.play('splash', { gain: 0.16 + 0.26 * Math.min(1, k), rate: 1.22 - 0.36 * Math.min(1, k), room: 0.1 }); }
  stroke() { this.play('stroke', { gain: 0.16, rate: this.r.range(0.85, 1.1), pan: this.r.range(-0.3, 0.3) }); }
  glide(on) { this.play('cloth', { gain: on ? 0.17 : 0.09, rate: on ? 0.72 : 0.95 }); }
  climb() { this.play('cloth', { gain: 0.06, rate: 1.1, pan: this.r.range(-0.2, 0.2) }); this.play('step-rock', { gain: 0.06, rate: 1.15, lp: 1800 }); }
  blink() { const R = this.R, f = near(5, 660); petal(R, f, { a: 0.05, r: 0.7, gain: 0.03, dest: R.here, hall: 1.2, wave: 'hum' }); petal(R, f / 2, { a: 0.12, r: 1.2, gain: 0.035, dest: R.here, hall: 1, pan: 0.4 }); this.play('cloth', { gain: 0.08, rate: 1.5 }); }
  gather(item) { const k = item?.kind; if (k === 'water') { this.play('plop', { gain: 0.14 }); this.play('drip', { gain: 0.07, when: this.R.ctx.currentTime + 0.24 }); } else if (k === 'crystal') this.play('chip', { gain: 0.13, lp: 2800 }); else if (k !== 'note' && k !== 'answer') this.play('stem', { gain: 0.13, rate: this.r.range(0.85, 1.15), lp: 3200 }); this.play('cloth', { gain: 0.05, when: this.R.ctx.currentTime + 0.3 }); if (item?.chord) this.chime(item.chord, 2, 0.02, 0.18); }
  // a word in key: a tone or two of a chord, small
  chime(chord, n = 2, gain = 0.02, when = 0, o = {}) { const R = this.R, now = R.ctx.currentTime; ranked(chord).slice(0, n).forEach((t, i) => petal(R, near(t, 330 + i * 160), { when: now + when + i * 0.09, a: 0.04, r: 0.9, gain, hall: 0.5, bright: 1200, dest: R.face, pan: (i - 0.5) * 0.3, ...o })); }

  // ---------------------------------------------------------------- fishing
  cast() { const now = this.R.ctx.currentTime; this.play('cloth', { gain: 0.11, rate: 1.4 }); this.play('reel', { gain: 0.07, when: now + 0.12, lp: 2600 }); this.play('plop', { gain: 0.12, when: now + 1.0, pan: 0.1, far: 0.2 }); }
  bite() { const now = this.R.ctx.currentTime; this.play('knock', { gain: 0.11, rate: 1.35, lp: 800 }); this.play('knock', { gain: 0.14, rate: 1.25, lp: 800, when: now + 0.16 }); this.play('drip', { gain: 0.09, when: now + 0.1 }); }
  hooked() { this.play('reel', { gain: 0.11, rate: 0.85, lp: 2600 }); this.play('splash', { gain: 0.12, rate: 1.2 }); }
  lost() { this.play('plop', { gain: 0.1, rate: 0.9 }); this.play('cloth', { gain: 0.04 }); }
  caught(item) { const now = this.R.ctx.currentTime; this.play('splash', { gain: 0.2, rate: 1.05 }); for (let i = 0; i < 5; i++) this.play('drip', { gain: 0.07 * this.r.range(0.4, 1), when: now + 0.7 + i * this.r.range(0.2, 0.42), pan: this.r.range(-0.2, 0.2) }); if (item?.chord) this.chime(item.chord, 3, 0.03, 0.5); }

  // ---------------------------------------------------------------- coffee
  thermos() { const now = this.R.ctx.currentTime; this.play('cup', { gain: 0.1, lp: 2400, rate: 1.1 }); this.play('pour', { gain: 0.12, when: now + 0.5, rate: 1.12, lp: 2600 }); }
  drinkAt(t = 0) { const now = this.R.ctx.currentTime; this.sipAt = 0; this.play('cloth', { gain: 0.05, when: now + t }); this.play('sip', { gain: 0.13, when: now + t + 0.45, lp: 2600, room: 0.1 }); this.play('exhale', { gain: 0.09, when: now + t + 1.7 }); this.play('cup', { gain: 0.1, when: now + t + 3.6, room: 0.4, lp: 2200, rate: 0.93 }); }
  // the machine: a switch, the water heating, the first gurgle, the drip; then the last of it, the pour, the cup
  brewing(on, black = false) {
    const now = this.R.ctx.currentTime, at = { room: 0.4, pan: 0.15 }; if (on) { const id = this.brew = (this.brew || 0) + 1; this.play('switch', { gain: 0.2, ...at }); this.play('heat', { gain: 0.15, when: now + 0.5, lp: 2600, ...at }); this.dripping = now + 24; this.later(4.2, () => this._drip()); this.later(3.0, () => this.dripping && this.play('gurgle', { gain: 0.11, lp: 2200, ...at })); this.later(23, () => this.dripping && this.brew === id && this.brewing(false, true)); return; }
    if (!this.dripping) return; this.dripping = 0; this.play('gurgle', { gain: 0.14, lp: 2200, ...at }); for (let i = 0; i < 3; i++) this.play('drip', { gain: 0.09 / (i + 1), when: now + 0.6 + i * (0.3 + i * 0.25), ...at }); this.play('pour', { gain: 0.2, when: now + 1.3, room: 0.4, pan: 0.1, lp: 3200 }); this.play('cup', { gain: 0.15, when: now + 3.3, room: 0.45, pan: 0.05, lp: 2600 });
    if (black) { this.sipAt = 1; this.later(5.6, () => this.sipAt && this.drinkAt(0)); }
  }
  _drip() { const now = this.R.ctx.currentTime; if (!this.dripping || now > this.dripping) return; this.play('drip', { gain: 0.085 * this.r.range(0.6, 1), room: 0.5, pan: 0.15, lp: 2400, rate: this.r.range(0.92, 1.06) }); if (this.r.chance(0.1)) this.play('gurgle', { gain: 0.08, room: 0.4, pan: 0.15, lp: 1800 }); this.later(this.r.range(0.32, 0.95), () => this._drip()); }

  // ---------------------------------------------------------------- the ship
  landed() { const now = this.R.ctx.currentTime; this.play('thunk', { gain: 0.42, room: 0.4, lp: 1800 }); this.play('creak', { gain: 0.1, when: now + 0.5, lp: 900, room: 0.4 }); this.settling = 1; this.settleAt = now + 2.5; }
  ramp(open = true) { const now = this.R.ctx.currentTime; if (this.ramped === open && now < this.rampAt) return; this.ramped = open; this.rampAt = now + 4; this._motor(1.5, 0.05, open ? 2 : 1.5, open ? 1.5 : 2); if (open) this.play('exhale', { gain: 0.09, rate: 1.7, room: 0.3, lp: 3200 }); else this.play('exhale', { gain: 0.1, rate: 2.2, when: now + 1.5, room: 0.4 }); this.play('thunk', { gain: open ? 0.16 : 0.12, when: now + 1.55, rate: open ? 1.35 : 1.6, lp: 1100, room: 0.4 }); }
  door(open = true) { const now = this.R.ctx.currentTime; if (now < (this.doorAt || 0) && this.doored === open) return; this.doored = open; this.doorAt = now + 2; this.play('exhale', { gain: 0.12, rate: open ? 2.1 : 2.4, room: 0.4, when: open ? now : now + 0.45 }); this._motor(0.6, 0.03, open ? 3 : 2.5, open ? 2.5 : 3); this.play('knock', { gain: 0.16, when: now + 0.55, rate: open ? 0.72 : 0.64, lp: 700, room: 0.5 }); }
  _motor(d, gain, k0, k1) { const R = this.R, ctx = R.ctx, t = ctx.currentTime + 0.02, o = ctx.createOscillator(), e = R.g(0), q = R.f('lowpass', 520, 0.5, e); o.setPeriodicWave(R.waves.warm); o.frequency.setValueAtTime(ROOT * k0, t); o.frequency.exponentialRampToValueAtTime(ROOT * k1, t + d); o.connect(q); e.connect(R.here); e.connect(R.g(0.4, R.room)); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(gain, t + 0.12); e.gain.setValueAtTime(gain, t + d - 0.1); e.gain.linearRampToValueAtTime(0, t + d + 0.08); o.start(t); o.stop(t + d + 0.1); R.hold(t + d + 0.1, e); }
  ride(on = true) { this._motor(on ? 0.7 : 0.5, 0.045, on ? 1 : 2.5, on ? 2.5 : 1); this.play('switch', { gain: 0.1, rate: on ? 1.2 : 0.95 }); }
  engine(on = true) { const now = this.R.ctx.currentTime; if (this.lit === on && now < (this.litAt || 0) + 20) return; this.lit = on; this.litAt = now; this._motor(1.8, 0.05, on ? 1 : 2, on ? 2 : 1); this.play('switch', { gain: 0.13, room: 0.4 }); if (on) this.settling = 0; }
  // coming down into the air: it takes hold of the hull, shakes it a little, lets go
  entry() { const R = this.R, t = R.ctx.currentTime + 0.05, f = R.f('bandpass', 120, 0.7), l = R.g(0.9, R.here), e = R.g(0, l), m = R.g(0.75, e), d = R.g(0.8, m.gain); R.brown.connect(f); R.quiver.connect(d); f.connect(m); f.frequency.setValueAtTime(110, t); f.frequency.exponentialRampToValueAtTime(420, t + 3.4); f.frequency.exponentialRampToValueAtTime(150, t + 9); e.gain.setValueCurveAtTime(swell(3.2, 0.8, 5), t, 9); R.hold(t + 9, l, [[R.brown, f], [R.quiver, d]]); for (let i = 0; i < 3; i++) this.play('settle', { gain: 0.05, when: t + 1.5 + i * this.r.range(0.7, 1.5), pan: this.r.range(-0.8, 0.8), room: 0.4 }); }
  // something old finds a little current in you
  machine(on, pan = 0) { const R = this.R, now = R.ctx.currentTime; if (this.woke === on && now < (this.wokeAt || 0)) return; this.woke = on; this.wokeAt = now + 6; const T = ranked(this.you), f = near(T.includes(7) ? 7 : T[0] ?? 0, 210), o = { dest: R.out, far: 0.5, hall: 0.6, pan: pan * 0.6 }; this.play('switch', { gain: on ? 0.13 : 0.08, rate: on ? 0.8 : 0.66, pan, dest: R.out, far: 0.3 }); (on ? [0.25, 0.5, 1] : [1, 0.5]).forEach((k, i) => quiver(R, f * (k < 0.5 ? 0.5 : k), { ...o, when: now + 0.25 + i * 0.55, a: on ? 1.4 : 0.3, h: on ? 1.2 : 0.1, r: on ? 5 : 3, gain: 0.05 / (1 + i * 0.4), bright: 1200 })); if (on) for (let i = 0; i < 5; i++) this.play('tick', { gain: 0.035, when: now + 0.9 + i * this.r.range(0.2, 0.5), pan, dest: R.out, lp: 2400 }); }
  // far away, on the network, something changed hands
  wire() { const R = this.R, now = R.ctx.currentTime, s = this.now_; if (now < (this.wired || 0) || s !== 'cabin') return; this.wired = now + 9; this.play('key', { gain: 0.022, pan: -0.4, room: 0.3, lp: 1800 }); petal(R, near(this.tone(0), 700), { when: now + 0.12, a: 0.05, r: 0.8, gain: 0.008, pan: -0.35, hall: 0.6, dest: R.face }); }
  // the greater gifts, as acts
  mist() { const R = this.R; for (const p of [-0.5, 0.5]) breath(R, near(3, p < 0 ? 380 : 560), { a: 0.35, h: 0.4, r: 3.2, gain: 0.05, q: 5, loosen: true, pan: p, hall: 1.2, dest: R.here }); this.play('exhale', { gain: 0.1, rate: 0.85 }); }
  burst() { const R = this.R; this.play('cloth', { gain: 0.18, rate: 1.25 }); this.play('exhale', { gain: 0.16, rate: 2.0 }); petal(R, near(7, 210), { a: 0.03, r: 0.5, gain: 0.04, hall: 0.6, dest: R.here }); petal(R, near(7, 420), { when: R.ctx.currentTime + 0.05, a: 0.05, r: 0.7, gain: 0.025, hall: 0.9, pan: 0.2, dest: R.here }); }
  // a fish on the line: the reel giving, and the line itself, taut, singing a little
  line() { this.play('reel', { gain: 0.07, rate: 0.7, lp: 2200 }); }
  helm(sit) { const now = this.R.ctx.currentTime; this.play('cloth', { gain: 0.13, rate: 0.85 }); if (sit) { this.play('knock', { gain: 0.07, when: now + 0.25, rate: 0.7, lp: 500 }); this.play('key', { gain: 0.06, when: now + 0.9, pan: -0.2 }); this.play('key', { gain: 0.05, when: now + 1.15, pan: 0.2 }); } }
  // a companion says something: not words, only that somebody spoke. A few soft vowels through a small old speaker
  say({ token = 1, lines = 1 } = {}) {
    const R = this.R, ctx = R.ctx, id = typeof token === 'object' ? token.id ?? token.n ?? 1 : token, q = new Rng(hash2(Number(id) || 1, 0x5a1), 'say'), r = this.r, t = ctx.currentTime + 0.03, base = ROOT * q.pick([1.75, 2, 2.25, 2.5, 3, 3.25]), f1 = q.range(330, 620), f2 = q.range(900, 1700), n = clamp((Array.isArray(lines) ? lines.length : Number(lines) || 1) + r.int(2, 4), 3, 7);
    if (this.saidAt && t - this.saidAt < 2.5) return; this.saidAt = t; const o = ctx.createOscillator(), e = R.g(0), a = R.f('bandpass', f1, 4, e), b = R.f('bandpass', f2, 6), bg = R.g(0.35, e), hp = R.f('highpass', 240), lp = R.f('lowpass', 1900, 0.5, R.here), lv = R.g(0.05, lp); o.setPeriodicWave(R.waves.voice); o.connect(a); o.connect(b); b.connect(bg); e.connect(hp); hp.connect(lv); lp.connect(R.g(0.5, R.room));
    let x = t; o.frequency.setValueAtTime(base, t); for (let i = 0; i < n; i++) { const d = r.range(0.09, 0.21) * (i === n - 1 ? 1.7 : 1), k = 1 + r.range(-0.1, 0.12) - (i === n - 1 ? 0.12 : 0); o.frequency.exponentialRampToValueAtTime(base * k, x + d * 0.6); a.frequency.linearRampToValueAtTime(f1 * r.range(0.75, 1.35), x + d * 0.5); b.frequency.linearRampToValueAtTime(f2 * r.range(0.75, 1.25), x + d * 0.5); e.gain.setValueAtTime(0.02, x); e.gain.linearRampToValueAtTime(r.range(0.6, 1), x + d * 0.35); e.gain.linearRampToValueAtTime(0.02, x + d); x += d + r.range(0.01, 0.07); } e.gain.linearRampToValueAtTime(0, x + 0.05); o.start(t); o.stop(x + 0.08); R.hold(x + 0.08, lp);
  }

  // ---------------------------------------------------------------- before she goes: one note that climbs an octave and a fifth while one may still say no
  leaving({ on = true, secs = 3 } = {}) {
    const R = this.R, ctx = R.ctx, t = ctx.currentTime, L = this.rising; if (L) { this.rising = null; if (!on) { L.e.gain.cancelScheduledValues(t); L.e.gain.setTargetAtTime(0, t, 0.09); for (const o of L.o) { o.frequency.cancelScheduledValues(t); o.frequency.setTargetAtTime(L.f * 0.8, t, 0.2); o.stop(t + 0.7); } } } if (!on) return;
    const f = near(this.tone(0), 110), end = t + secs, e = R.g(0, null), lp = R.f('lowpass', 420, 0.7, e), o = [[1, 0.5], [2.006, 0.3], [3, 0.14]].map(([k, a]) => { const x = ctx.createOscillator(); x.setPeriodicWave(R.waves.warm); x.frequency.setValueAtTime(f * k, t); x.frequency.exponentialRampToValueAtTime(f * k * 3, end); x.connect(R.g(a, lp)); x.start(t); x.stop(end + 1.2); return x; });
    lp.frequency.setValueAtTime(420, t); lp.frequency.exponentialRampToValueAtTime(2600, end); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.05, t + 0.35); e.gain.linearRampToValueAtTime(0.13, end); e.gain.setTargetAtTime(0, end, 0.25); e.connect(R.here); e.connect(R.g(0.3, R.hall)); R.hold(end + 1.4, e); this.rising = { e, o, f };
  }

  // ---------------------------------------------------------------- the interface: soft, few, in key
  face(what) {
    const R = this.R, now = R.ctx.currentTime, a = this.tone(0), b = this.tone(1), o = { dest: R.face, hall: 0.18, bright: 1100, a: 0.018, r: 0.3 };
    if (what === 'move') { if (now - (this.moved || 0) < 0.045) return; this.moved = now; this.play('tap', { gain: 0.035, dest: R.face, lp: 1000, rate: 1.5 }); }
    else if (what === 'pick') { this.play('tap', { gain: 0.06, dest: R.face, lp: 1300, rate: 1.2 }); petal(R, near(a, 330), { ...o, gain: 0.02 }); }
    else if (what === 'open') { this.play('page', { gain: 0.03, dest: R.face, lp: 2400 }); petal(R, near(a, 220), { ...o, gain: 0.022, r: 0.6 }); petal(R, near(b, 330), { ...o, gain: 0.016, r: 0.7, when: now + 0.08 }); }
    else if (what === 'close') { petal(R, near(b, 330), { ...o, gain: 0.015 }); petal(R, near(a, 220), { ...o, gain: 0.018, when: now + 0.07 }); }
    else petal(R, near(a, 440), { ...o, gain: 0.02, r: 0.9, a: 0.05, hall: 0.5 });
  }
}
