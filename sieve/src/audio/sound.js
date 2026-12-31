// All sound, made in the page: nothing is downloaded and nothing repeats exactly. One tuning
// for everything (tuning.js), so rain on the hull, a creature in the fog, the ship and the
// score belong to one another.
//
//   const sound = new Sound({ bus });
//   button.onclick = () => sound.start();                 // needs a gesture; safe to call again
//   sound.update(dt, t, state);                           // every frame; state as below, holes allowed
//   sound.setVolume({ master, music, world });            // 0 .. 1 each; 0.8, 0.7, 0.8 are the usual places
//   sound.suspend(); sound.resume();
//   sound.play('cup', { gain: 0.1, pan: 0.2 });           // any single sound by name (draw.js, NAMES.once)
//   sound.lowPower(true)                                  // fewer and simpler voices
//
// state: { mode: 'boot'|'space'|'fly'|'foot'|'cabin'|'fold'|'chart'|'swim', world|null, self, clock, weather,
//   player: { speed, height, surface, indoor, underwater, pos }, ship: { throttle, speed, dist, landed, pan? },
//   near: { water, trees, stream?, still?, singular: { dist, pan }|null, answer: { dist, pan, chord }|null, counter?: { dist, pan }|null,
//           creatures: [{ dist, pan, spec, call }] }, ring: { on, near, clean, targetChord, selfChord }|null, sitting, lowPower?, bike: { speed, push 0..1, air }|null,
//   fight: { armed, heat 0..1 }|null, other: 0..1 how far on the other side of the door, hold: { tone, near, depth, ready, close }|null a place that asks for a nature }
//
//   sound.js   what is told, and to whom        score.js   the music: drone, place, you
//   rack.js    the graph, and what ends when    instruments.js  what the score is played on
//   outside.js weather and place                calls.js   creatures       guides.js  the Answer, the Singular
//   fork.js    ringing                          hands.js   feet, ship, coffee, interface
//   gate.js    the door and its chord           wonders.js what is found, what is made of it, what minds you
//   craft.js   cutting, gathering, scanning                        fray.js    a fight
//   draw.js    sounds drawn into memory         loom.js    the worker that draws them    plate-worklet.js  the hall
import { clamp, damp } from '../core/math.js';
import { ecologyOf } from '../essence/ecology.js';
import { toneOf } from '../essence/tones.js';
import { ranked } from '../essence/essence.js';
import { Rack, to } from './rack.js';
import { Score } from './score.js';
import { Outside } from './outside.js';
import { Calls } from './calls.js';
import { Fork } from './fork.js';
import { Guides } from './guides.js';
import { Hands } from './hands.js';
import { Gate } from './gate.js';
import { Wonders } from './wonders.js';
import { Craft } from './craft.js';
import { Fray } from './fray.js';
import { ParcelSound } from './parcel.js';
import { above } from './above.js';
import { NAMES, VARIANTS } from './draw.js';

const CONTROL = 0.08;                                            // seconds between moves of the slow parts
const FIRST = ['tap', 'knock', 'step-soil', 'step-grass', 'step-metal', 'cloth'];
const USUAL = { master: 0.8, music: 0.7, world: 0.8 };              // where the sliders usually stand: the levels everything here is measured at
const NONE = [];
// what is a number, and must be one: a place that is not there yet has no wind and no height, and one bad value would stay in every glide after it
const NUMBERS = { clock: { night: 0, day: 0.25 }, weather: { cloud: 0, fog: 0, storm: 0, wind: 0, rain: 0 }, player: { speed: 0, height: 0, indoor: 0, underwater: 0 }, ship: { throttle: 0, speed: 0, dist: 0, pan: 0 }, near: { water: 0, trees: 0, stream: 0 } };
const LEVEL = { music: 0.6, world: 1, here: 1, fork: 1, face: 1 };

export class Sound {
  constructor({ bus = null, seed = (Date.now() & 0x7fffffff), context = null } = {}) {
    this.bus = bus; this.seed = seed; this.given = context; this.ctx = null; this.vol = { ...USUAL }; this.held = 0; this.duck = { music: 1, world: 1 }; this.tide = 1;
    // the state, without holes, reused every frame
    this.s = { mode: 'boot', world: null, self: null, clock: { hour: 'day', night: 0, day: 0.25 }, weather: { cloud: 0, fog: 0, storm: 0, wind: 0.2, falls: 'none', rain: 0, sky: 'clear' }, player: { speed: 0, height: 0, indoor: 0, underwater: 0 }, ship: { throttle: 0, speed: 0, dist: 0, landed: true, pan: 0 }, near: { water: 0, trees: 0, singular: null, answer: null, creatures: [] }, ring: null, sitting: false, aboard: false, high: false, falling: 'none', fallAmount: 0, gliding: false, other: 0, hold: null, ajar: false, lull: false }; this.dims = null; this.air = false;
    if (bus) this._listen(bus);
  }
  get ready() { return !!this.ctx; }
  get time() { return this.ctx ? this.ctx.currentTime : 0; }
  get beat() { return this.fork?.on ? this.fork.beat : null; }        // while ringing: { rate (Hz), depth 0..1, phase 0..1, level 0..1 }

  async start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') this.ctx.resume?.().catch(() => {}); return this.loading; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!this.given && !AC) return; const ctx = this.ctx = this.given || new AC({ latencyHint: 'balanced' });
    const R = this.R = new Rack(ctx, this.seed); this.score = new Score(R, this.seed); this.parcel = new ParcelSound(R); this.outside = new Outside(R); this.calls = new Calls(R); this.fork = new Fork(R); this.guides = new Guides(R); this.hands = new Hands(R); this.gate = new Gate(R, this); this.wonders = new Wonders(R, this); this.craft = new Craft(R, this); this.fray = new Fray(R, this); this.setVolume(this.vol);
    this.loading = R.load().then(() => { for (const n of FIRST) for (let i = 0; i < VARIANTS[n]; i++) R.loom.ask(`${n}:${i}`); this._rest(); });
    this.last = ctx.currentTime; this._world(this.s.world, true); if (this.s.self) this.score.setYou(this.s.self);
    if (!this.given) {
      this.timer = setInterval(() => this.tick(), 200);
      // browsers stop the sound for reasons of their own (a call, another tab, sleep). Take it up again.
      const wake = () => { if (!this.asleep && !document.hidden && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); }; ctx.addEventListener('statechange', () => setTimeout(wake, 60)); document.addEventListener('visibilitychange', wake); document.addEventListener('visibilitychange', () => { if (document.hidden) this.craft.stop(); }); addEventListener('focus', wake);
    }
    return this.loading;
  }
  _rest() { const L = this.R.loom; for (const n of NAMES.once) if (n !== 'felt') for (let i = 0; i < VARIANTS[n]; i++) L.ask(`${n}:${i}`); for (const f of [110.25, 165.375, 220.5, 330.75, 441, 661.5]) L.ask('felt:0', f); for (const n of ['rain-roof', 'rain-leaves', 'rain-ground', 'rain-water', 'grains', 'bubbles']) L.ask(n); }
  setVolume(v) { Object.assign(this.vol, v); if (!this.ctx) return; const now = this.ctx.currentTime, k = this._vol('master'); to(this.R.master.gain, Math.min(1, k), now, now < 1 ? 0.45 : 0.08); to(this.R.sum.gain, Math.max(1, k), now, 0.08); this._levels(now); }     // (louder than usual goes in before the limiter, so it can never clip)
  _vol(k) { const x = clamp(this.vol[k] ?? USUAL[k], 0, 1) / USUAL[k]; return x * x; }
  _levels(now, tau = 0.2) { const R = this.R, w = this._vol('world'); to(R.musicLevel.gain, this._vol('music') * LEVEL.music, now, tau); for (const [n, k] of [['worldLevel', 'world'], ['hereLevel', 'here'], ['forkBus', 'fork'], ['face', 'face']]) to(R[n].gain, w * LEVEL[k], now, tau); this.craft?.level(w, now, tau); this.fray?.level(w, now, tau); }
  suspend() { this.asleep = true; this.craft?.stop(); return this.ctx?.suspend?.(); }
  resume() { this.asleep = false; return this.ctx?.resume?.(); }
  lowPower(on, now = this.time) { if (!this.R) return; if (on) { this.easyAt = now + 30; this.R.lighten(true); } else if (now > (this.easyAt || 0)) this.R.lighten(false); }      // quick to give way, slow to take back
  play(name, o) { return this.ctx ? this.hands.play(name, o) : null; }
  variants(name) { return VARIANTS[name] ?? 1; }

  // ---------------------------------------------------------------- every frame
  update(dt, t, state = null) {
    if (!(dt >= 0 && dt < 10)) dt = 0; if (state) this._take(state); if (!this.ctx) return; const now = this.ctx.currentTime, s = this.s, R = this.R;
    if (s.self && (s.self.chord !== this._chord || s.self.seed !== this._seed)) { this._chord = s.self.chord; this._seed = s.self.seed; this.score.setYou(s.self); }
    if ((s.world?.seed ?? 0) !== this._ws || s.mode !== this._mode) this._world(s.world);
    this._ring(s.ring, now); if ((this.held += dt) < CONTROL) return; const d = Math.min(0.5, this.held); this.held = 0;
    if (s.sitting !== this._sat) { this._sat = s.sitting; this.score.sit(s.sitting); } if (state?.lowPower !== undefined) this.lowPower(state.lowPower);
    if (s.near.counter !== undefined) this.score.counting(!!s.near.counter, s.near.counter?.pan || 0);
    if (s.clock.hour !== this._hour) { const was = this._hour; this._hour = s.clock.hour; if (was && s.world && !s.high) this.score.hour(this._hour); }
    const C = this.score.climbing; if (s.mode === 'fold') { if (!C) this.score.climb(true); } else if (C && now - C.t0 > 3) this.score.climb(false);      // (said by the events too, a little sooner)
    if (!this.begun) { this.begun = true; if (s.aboard && s.ship.run && s.world && !s.high && s.player.height > 150) { this.airAt = now + 40; this.hands.entry(); this.score._enter('low', now, 40); } }       // it begins on the way down: only the low things, until there is ground
    s.lull = now < (this.lullTo || 0); s.ajar = s.aboard && s.ship.landed && (s.ship.ramp >= 0 ? s.ship.ramp > 0.4 : !!this.ramp) && now > (this.ajarAt || 0); R.side(s.other, now); if (this.dims && (now > this.dims.until || (this.dims.land && s.mode === 'foot' && s.player.indoor < 0.6))) this.dims = null;
    // what gives way to what: the world to the music when you sit, both to the fork
    const f = this.fork.on ? 1 : 0, D = this.duck, M = this.dims, cl = this.wonders.close || 0, L = s.high ? 0 : s.weather.lull || 0, rate = f ? 8 : L > 0 || this.lulled > now ? 5 : M ? M.rate : 1.1; if (L > 0) this.lulled = now + 3;      // just before a dangerous storm all is still, and then it is there at once
    this._tide(d, s); D.music = damp(D.music, (f ? 0.36 : 1) * (now < (this.hush || 0) ? 0.12 : 1) * (M ? M.music : 1) * (1 - 0.72 * cl) * (1 - 0.96 * L) * (1 - 0.6 * (s.high ? 0 : s.weather.harsh || 0) * (1 - 0.8 * s.player.indoor)), rate, d); D.world = damp(D.world, (f ? 0.5 : 1) * (s.sitting ? 0.62 : 1) * (M ? M.world : 1) * (1 - 0.75 * cl) * (1 - 0.97 * L), rate, d); to(this.R.musicDuck.gain, D.music * this.tide, now, 0.12); to(this.R.worldDuck.gain, D.world, now, 0.12);
    const u = s.player.underwater, dress = 9000 * Math.pow(1100 / 9000, u) * (s.mode === 'cabin' ? 0.42 : 1); to(this.R.dress.frequency, dress * (1 - 0.6 * cl), now, 0.4);
    this.score.update(d, s); this.outside.update(d, s, now); this.calls.update(s.near.creatures, now, s); this.guides.update(d, s, now); this.hands.update(d, s, now); this.gate.update(now); this.wonders.update(d, s, now); this.craft.update(now); this.fray.update(d, s, now);
  }
  // The music comes and goes. It plays for a few minutes, sinks away over half a minute, leaves the world alone for a while, and
  // comes back as slowly. Between the suns, at a door and on its other side it is needed: there it returns sooner
  _tide(dt, s) {
    const T = this._td || (this._td = { on: true, left: 100 + Math.random() * 60, x: 1 }), need = s.mode === 'fold' || s.other > 0.3 || !!this.gate?.on; if (need && !T.on) { T.on = true; T.left = 60; T.quick = true; }
    if (T.x === (T.on ? 1 : 0) && (T.left -= dt) <= 0) { T.on = need || !T.on; T.quick = false; T.left = T.on ? 100 + Math.random() * 90 : 60 + Math.random() * 80; }
    T.x = clamp(T.x + (T.on ? dt / (T.quick ? 8 : 35) : -dt / 30), 0, 1); this.tide = T.x * T.x * (3 - 2 * T.x);
  }
  // for so many seconds the music and the world stand back (0 .. 1 of themselves); rate: how fast
  dim(music, world, secs, rate = 1.4, land = false) { this.dims = { music, world, until: this.time + secs, rate, land }; }
  // the plan for the next second and a half. On a timer, so it goes on when frames do not
  tick() { if (!this.ctx) return; const now = this.ctx.currentTime; this.R.sweep(now); this.craft.watch(now); if (!this.score.mood) return; this.score.tick(now); this.outside.tick(now, this.s); }

  _take(x) {
    const s = this.s; if (x.mode) s.mode = x.mode; s.world = x.world ?? null; s.self = x.self ?? s.self; s.player.indoor = s.player.underwater = 0; for (const k of ['clock', 'weather', 'player', 'ship']) if (x[k]) Object.assign(s[k], x[k]); if (x.near) { const N = s.near; N.water = N.trees = N.stream = 0; N.singular = N.answer = null; Object.assign(N, x.near); s.near.creatures = x.near.creatures || []; if (!('counter' in x.near)) delete s.near.counter; } s.ring = x.ring ?? null; s.sitting = !!x.sitting; s.other = clamp(+x.other || 0, 0, 1); s.hold = x.hold ?? null; s.fight = x.fight; const b = x.bike; s.bike = b && Number.isFinite(b.speed) && Number.isFinite(b.push) ? b : null;
    for (const g in NUMBERS) { const N = NUMBERS[g], o = s[g]; for (const k in N) if (!Number.isFinite(o[k])) o[k] = N[k]; } const P = s.player; for (const k in NUMBERS.player) if (P[k] < 0) P[k] = 0; const L = s.ship.landed; s.ship.landed = L === true || L > 0.5;     // (a number: how far the legs are out)
    // the engine runs until she stands, not until the legs are out: the events say when; if they do not, some seconds after
    if (L === true) this.air = false; else if (L === false || L < 0.5) { this.air = true; this.outAt = 0; } else if (this.air && L > 0.97) { if (!this.outAt) this.outAt = this.time; else if (this.time - this.outAt > 7) this.air = false; } s.ship.run = this.air; s.ship.legs = this.air && L > 0 ? +L : 0;
    const m = s.mode, ride = m === 'cabin' || m === 'chart'; s.aboard = m === 'space' || m === 'fly' || m === 'fold' || ride; if (s.aboard && !(P.indoor > 0.2)) P.indoor = 0.96;     // (with the ramp down the game may say less)
    // above the weather? Walking about in a ship under way, it is as high as it was
    s.high = x.high ?? (m === 'space' || m === 'fold' || m === 'boot' || (ride && !s.ship.landed && (P.height > 4000 || (this.wasHigh && !(P.height > 0)) || !s.world))); this.wasHigh = s.high;
    if (!(m === 'foot' || m === 'swim' || (ride && s.ship.landed))) { const N = s.near; N.water = N.trees = N.stream = 0; N.singular = N.answer = null; s.near.creatures = NONE; }     // what was near where you last stood is not near now
    const W = s.weather, sky = W.sky, falls = W.falls && W.falls !== 'none' ? W.falls : null; s.falling = falls || (sky === 'storm' ? 'rain' : sky === 'rain' || sky === 'snow' || sky === 'ash' || sky === 'dust' || sky === 'spores' ? sky : 'none'); s.fallAmount = s.falling === 'none' || s.high ? 0 : W.rain > 0 ? clamp(W.rain, 0, 1) : sky === s.falling ? 0.6 : 0;
  }
  _world(w, force = false) {
    const s = this.s, m = s.mode, seed = w?.seed ?? 0, away = m === 'space' || m === 'fold' ? null : w; this._mode = m; if (!force && this._ws === seed && this._away === (away?.seed ?? 0)) return; const fresh = this._ws !== seed || force; this._ws = seed; this._away = away?.seed ?? 0;
    this.score.setPlace(away || (m === 'space' && w ? w : null), this.sunTone ?? null); if (!fresh) return; let eco = null; if (w) { try { eco = ecologyOf(w); } catch { eco = null; } } this.eco = eco; this.outside.setWorld(w); this.calls.setWorld(w, eco); this.guides.setSingular(eco?.singular || null); this.fork.place = w?.chord; this.gate.setWorld(); this.wonders.setWorld(); this.craft.setWorld();
  }
  // left to right, -1 .. 1: given, or worked out from a position and the listener (player.eye, player.right)
  _pan(d) { if (d.pan !== undefined) return Number.isFinite(d.pan) ? d.pan : 0; const e = this.s.player.eye, r = this.s.player.right, p = d.pos || d.from; let x, y, z; if (!r) return 0; if (d.dir) [x, y, z] = d.dir; else if (e && p) { x = p[0] - e[0]; y = p[1] - e[1]; z = p[2] - e[2]; } else return 0; const l = Math.hypot(x, y, z) || 1; const p1 = (x * r[0] + y * r[1] + z * r[2]) / l; return Number.isFinite(p1) ? clamp(p1, -1, 1) : 0; }
  // the fork follows the state every frame; the events only say the same thing sooner
  _ring(r, now) {
    const F = this.fork; if (r?.on) { this.offAt = 0; if (!F.on && !this.spent) F.start(r.targetChord, r.selfChord, this._pan(r)); if (F.on) F.hold(clamp(r.near || 0, 0, 1), now, r.beat); this.clean = r.clean ?? 0; return; }
    this.spent = false; if (!F.on) { this.offAt = 0; return; } if (!this.offAt) this.offAt = now; else if (now - this.offAt > 0.09) { this.offAt = 0; const c = r?.clean ?? this.clean ?? 0; if (this.byEvent) { this.byEvent = false; F.cancel(); } else F.release(c, c > 0.25, F.place); }     // (nobody said how it ended: it was given up)
  }

  // ---------------------------------------------------------------- what happens
  _listen(bus) {
    const on = (types, f) => { for (const t of types.split(' ')) bus.on(t, (d = {}) => { if (this.ctx && this.R) try { f(d, t); } catch (e) { console.warn('sound:', t, e); } }); }, H = () => this.hands, S = () => this.score, G = () => this.gate, W = () => this.wonders, C = () => this.craft, now = () => this.ctx.currentTime, chordOf = (x) => x?.chord || x?.spec?.chord || x?.item?.chord || null;
    // the fork
    on('ring-start', (d) => { this.byEvent = true; this.spent = false; this.fork.start(chordOf(d.target) || this.s.self?.chord, this.s.self?.chord, this._pan(d.target || d)); if (d.target?.type === 'fish') H().line(); }); on('ring-hold', (d) => { if (this.fork.on) this.fork.hold(clamp(d.near || 0, 0, 1), now(), d.beat); });
    on('ring', (d) => { this.byEvent = false; this.spent = !!this.s.ring?.on; const c = d.clean ?? 0, had = this.fork.on; this.fork.release(c, d.ok ?? c > 0.25, this.fork.place, chordOf(d.target)); if ((d.ok ?? true) && had) for (const [i, v] of (had.target || []).entries()) this.score.boost[i] += v * 0.18 * c; }); on('ring-out', (d) => { const s = this.s, S_ = S(); this.fork.out({ seed: s.self?.seed ?? 1, you: s.self?.chord, place: s.world?.chord, trees: s.near.trees, wide: d.wide, clash: (f) => S_._rough(f, now()) }); const T = W().thin; if (T) T.until = Math.min(T.until, now() + 0.3); }); on('ring-short', (d) => { this.byEvent = false; this.spent = !!this.s.ring?.on; this.fork.short(d.tone ?? null, this._pan(d.target || d)); });
    // something not seen yet, seen, written down; what was buried; what is not there for you, and then is
    on('thin-air', (d) => W().trembles(d)); on('echo-seen', (d) => W().shown(d)); on('echo-recorded', (d) => W().recorded(d)); on('cache-seen', (d) => W().under(d)); on('unearth', (d) => W().unearth(d)); on('cache-open', (d) => W().opened(d)); on('ghosts', (d) => W().ghosts(d)); on('sprout', (d) => W().sprout(d));
    // the door
    on('gate-seen', (d) => G().seen(d)); on('gate-knock', () => { for (const [t, g] of [[0, 0.26], [0.24, 0.2], [0.5, 0.28]]) setTimeout(() => H().play('land', { gain: g, rate: 1.7 }), t * 1000); }); on('gate-lamp', (d) => G().lamp(d)); on('gate-lit', (d) => G().lit(d)); on('gate-open', (d) => G().open(d)); on('gate-cross', (d) => G().cross(d)); on('gate-done', (d) => G().done(d));
    // made, and become
    on('pair', (d) => W().pair(d)); on('made', (d) => W().made(d)); on('mix', (d) => W().mix(d)); on('button', (d) => W().button(d)); on('flask', (d) => W().flask(d));
    // what minds you, what asks for more
    on('creature-watch', (d) => W().watch(d)); on('stalker-near', (d) => W().stalks(d)); on('stalker-took', (d) => W().took(d)); on('creature-leads', (d) => W().leads(d)); on('creature-there', (d) => W().there(d)); on('hold-seen', (d) => W().afar(d)); on('hold-rim', (d) => W().rim(d)); on('hold-lost', () => W().lost());
    // the body
    on('step', (d) => H().step(d, this.s)); on('jump', (d) => H().jump(!!d.again)); on('ride', (d) => H().ride(d.on !== false)); on('coil', () => H().coil()); on('soar', (d) => H().soar(d.on !== false)); on('breach', () => H().breach()); on('touch', (d) => H().touch(d.speed)); on('splash', (d) => H().splash(d.size)); on('stroke swim-stroke', () => H().stroke()); on('climb', () => H().climb()); on('glide', (d) => { this.s.gliding = !!d.on; H().glide(d.on); }); on('blink', () => H().blink());
    // cutting, taking, scanning, making
    on('cut-start', (d) => C().cutStart(d)); on('cut', (d) => C().cut(d)); on('cut-stop', (d) => C().cutStop(d)); on('cut-glance', (d) => C().glance(d)); on('cut-grade', (d) => C().grade(d)); on('felled', (d) => C().felled(d)); on('chunk', (d) => C().chunk(d)); on('picked', (d) => C().picked(d)); on('scan-out', (d) => C().scanOut(d)); on('identified', (d) => C().scanned({ spec: d.world, pan: 0 })); on('scan-hold', (d) => C().scanHold(d)); on('scanned', (d) => C().scanned(d)); on('goal', () => C().goal()); on('guild', (d) => { if (d.kind === 'news') return; if (d.kind === 'give') this.outside.thunder(2600, 0.5, 0); S().say(this.score.place.chord, { n: 5, lo: 70, hi: 520, a: 1.4, h: 1.6, r: 10, gain: 0.09, gap: 0.35 }); }); on('machine-fed', (d) => (d.left ? C().picked(d) : C().goal()));
    // what one ordered, what one cooks, what one's weapon got
    { const P = () => this.parcel; on('parcel', (d) => P().play(d.what, d.i)); on('parcel-land', () => P().play('land')); on('parcel-pop', (d) => P().play('pop', d.i)); on('pot-in', (d) => P().play('in', d.i)); on('pot-boil', () => P().play('boil')); on('card look', () => this.fray.won()); on('rank', () => this.fray.rise()); on('craft-snap', ({ i = 0 }) => { H().play('knock', { gain: 0.2 + 0.08 * i, rate: 1.5 - 0.3 * i, lp: 4200, dest: this.R.face }); P().play('pop', i * 2); }); }
    // taking, planting, fishing
    on('gather', (d) => { if (!C().took(d)) H().gather(d.item); }); on('found', (d) => S().say(chordOf(d) || this.s.self?.chord || [1, 0, 0, 0, 0, 0, 0, 0], { n: 5, lo: 108, hi: 900, a: 1.6, h: 2, r: 11, gain: 0.1, gap: 0.35, bright: 1900 }));
    on('plant', (d) => { this.play('step-soil', { gain: 0.12, lp: 900 }); this.play('cloth', { gain: 0.06 }); if (chordOf(d)) H().chime(chordOf(d), 3, 0.022, 0.4, { r: 1.8, hall: 1 }); }); on('tune-fork tune-heart', (d) => { const c = chordOf(d); if (c) S().say(c, { n: 4, a: 2, h: 1, r: 8, gain: 0.085, gap: 0.6 }); });
    on('cast', () => H().cast()); on('bite', () => H().bite()); on('hooked', () => H().hooked()); on('lost', () => H().lost()); on('catch', (d) => H().caught(d.item));
    // drinking
    on('potion-gulp', () => this.fray.gulp()); on('potion', (d) => { if (d.potion?.key !== 'coffee') this.fray.potion(d); }); on('potion-broke', (d) => this.fray.broke(d));
    on('coffee brew-start', () => H().brewing(true)); on('brew-done', (d) => H().brewing(false, !d.brew)); on('pour', () => H().thermos()); on('sip', () => H().drinkAt(0)); on('drink', (d) => { H().drinkAt(0); S().drink(d.brew, d.change); }); on('letgo', (d) => { H().splash(0.1); this.play('pour', { gain: 0.12, lp: 2200 }); for (const w of d.change?.went || []) S().veil(w.tone, false); }); on('veil', (d) => { S().veil(d.tone, d.open); if (d.open && this.s.world && !this.s.high && !(this.s.other > 0.5)) W().grow(d.tone ?? 0); });
    // a fight
    { const A = () => this.fray, F = { armed: () => A().arm(true), eased: () => A().arm(false), drawn: () => A().draw(true), away: () => A().draw(false), rouse: (d) => A().rouse(d), wind: (d) => A().wind(d), swing: (d) => A().swing(d), fire: (d) => A().fire(d), strike: (d) => A().strike(d), hit: (d) => A().hit(d), turned: (d) => A().turned(d), hurt: (d) => A().hurt(d), dash: () => A().dash(), move: (d) => A().move(d), thump: (d) => A().thump(d), burst: (d) => A().burst(d), guard: () => A().guard(), fell: (d) => A().fell(d), shatter: (d) => A().shatter(d), stun: (d) => A().stun(d), mote: () => A().mote(), form: (d) => A().learnt(d), wear: (d) => A().wear(d), down: () => A().down() }; for (const k in F) on('fight-' + k, F[k]); for (const k of ['go', 'cut', 'gone']) on(`home-${k}`, () => A().homeward(k)); on('tally', (d) => A().tally(d)); on('gained', () => A().gained()); }
    // life
    on('giant-step', (d) => H().tread(d, this._pan(d))); on('knock', (d) => { H().play('land', { gain: 0.2 * (d.strength ?? 1), rate: 1.1 }); H().play('cloth', { gain: 0.12 }); }); on('leviathan', (d) => d.spec && this.calls.speak(d.spec, { dist: d.dist ?? 90, pan: this._pan(d) }));
    on('creature-near', (d) => d.spec && this.calls.speak(d.spec, { dist: d.dist ?? 12, pan: this._pan(d), quiet: 0.8 })); on('startle', (d) => d.spec && this.calls.speak(d.spec, { dist: d.dist ?? 9, pan: this._pan(d), startle: true })); on('call', (d) => d.spec && this.calls.speak(d.spec, { ...d, pan: this._pan(d) })); on('giant-seen', (d) => d.spec && this.calls.speak(d.spec, { dist: d.dist ?? 160, pan: this._pan(d) }));
    on('singular-sign', (d) => { const A = this.guides; if (d.spec) A.setSingular(d.spec); if (d.kind === 'print') return A.trace(this._pan(d)); A.told = true; if (d.kind === 'moved') A.call({ dist: Math.max(260, d.dist ?? 400), pan: this._pan(d) }, this.s, { hurry: true }); else A.call({ dist: d.dist ?? 700, pan: this._pan(d) }, this.s); }); on('met-singular', (d) => { if (d.spec) this.guides.setSingular(d.spec); this.guides.call({ dist: 70, pan: this._pan(d) }, this.s); if (chordOf(d)) S().say(chordOf(d), { n: 3, a: 5, h: 3, r: 12, gain: 0.07, gap: 1.6, hi: 420 }); });
    on('singular-rung', (d) => this.guides.rung(d.stage || 1)); on('took-note', (d) => { this.guides.taken(); S()._enter('rest', now(), 26); if (chordOf(d)) S().say(chordOf(d), { n: 5, a: 2.5, h: 2, r: 14, gain: 0.1, gap: 0.4, hi: 520 }); }); on('left-note', (d) => { this.guides.rung(3); if (chordOf(d)) S().say(chordOf(d), { n: 4, a: 4, h: 3, r: 12, gain: 0.08, gap: 1.4, when: now() + 6 }); });
    on('counter-near', (d) => S().counting(true, this._pan(d))); on('counter-step', (d) => S().countStep(d.dist ?? 30, d.rest, this._pan(d))); on('counter-gone', () => S().counting(false)); on('counted', () => { this.hush = now() + 2.6; this.play('knock', { gain: 0.3, rate: 0.62, lp: 420 }); });
    on('answer-grown', () => { if (this.s.world && !this.s.high && now() > 20) S().say(this.s.self?.chord || [1, 0, 0, 0, 0, 0, 0, 0], { n: 3, lo: 300, hi: 1000, a: 2.6, h: 0.6, r: 8, gain: 0.034, gap: 0.9, when: now() + 9, hall: 1.6 }); }); on('answer-shut', () => S().say(this.s.self?.chord || [1, 0, 0, 0, 0, 0, 0, 0], { n: 3, lo: 160, hi: 560, a: 0.7, h: 0.3, r: 7, gain: 0.05, gap: 0.3, up: false }));
    on('machine-wake', (d) => H().machine(true, this._pan(d))); on('machine-sleep', (d) => H().machine(false, this._pan(d))); on('net-move', () => H().wire()); on('mist', () => H().mist()); on('burst', () => H().burst()); on('hush', () => { H().saidAt = now() + 1; });
    on('answer-open', () => S().say(this.s.self?.chord || [1, 0, 0, 0, 0, 0, 0, 0], { n: 4, lo: 240, hi: 900, a: 0.9, h: 0.6, r: 6, gain: 0.05, gap: 0.16, bright: 1700 }));
    on('landmark-near remainder-near', () => { if (now() < (this.placed || 0)) return; this.placed = now() + 75; S().say(this.score.place.chord, { n: 3, lo: 80, hi: 330, a: 4.5, h: 2, r: 11, gain: 0.06, gap: 1.8 }); });
    on('read', () => { S().say(this.score.place.chord, { n: 2, lo: 108, hi: 300, a: 2.5, h: 1, r: 8, gain: 0.055 }); });
    // going
    on('arrive', (d) => { this.sunTone = d.system?.sun?.tone ?? null; S().climb(false); S().setPlace(null, this.sunTone); this.fork.out(); S().say(this.score.place.chord, { n: 4, a: 2.2, h: 3, r: 14, gain: 0.09, gap: 0.5, lo: 80, hi: 600, when: now() + 0.4 }); }); on('fold', (d) => S().climb(true, { secs: d.duration || 0, tone: d.to?.sun?.tone ?? d.to?.tone ?? (d.to > 2 ? toneOf(d.to) : null) }));
    on('orbit', (d) => d.world?.chord && this.s.mode !== 'boot' && S().say(d.world.kind === 'silent' ? [1, 0, 0, 0, 0, 0, 0, 0] : d.world.chord, { n: 3, a: 4, h: 2, r: 11, gain: 0.065, gap: 1.4, lo: 160, hi: 700, when: now() + 6 })); on('enter-air', (d) => { if (now() < (this.airAt || 0)) return; this.airAt = now() + 40; H().entry(); if (d.world?.chord && ranked(d.world.chord).length) S().say(d.world.chord, { n: 3, a: 5, h: 2, r: 10, gain: 0.05, gap: 1.2, lo: 80, hi: 420, when: now() + 1.5 }); }); on('land', (d) => {
      // down. The engine runs out, and then for a moment there is nothing at all; the country comes in through the door; and only then the music
      const first = !!d.first, t = now(); this.air = false; H().landed(); this.dim(first ? 0.02 : 0.3, first ? 0.22 : 0.45, first ? 5 : 2, 2.4, true); this.lullTo = t + (first ? 6.5 : 2.4); this.ajarAt = t + (first ? 4.8 : 1.4); S().land(first, first ? 8 : 2.4);
    }); on('leave', () => { C().setWorld(); this.air = true; this.outAt = 0; this.ramp = false; H().settling = 0; H().engine(true); });
    on('moment', (d) => d.m && above(this.R, d, d.pos ? this._pan(d) : 0, this.score.place?.chord)); on('star-fall', (d) => this.outside.thunder(1800, 0.6, this._pan(d))); on('star-land', (d) => { this.outside.thunder(Math.min(900, d.dist || 500), Math.min(1.6, (d.dist || 300) / 340), this._pan(d)); H().play('land', { gain: 0.25, rate: 0.5 }); }); on('piece', (d) => { const wood = ['wood', 'heart', 'fibre'].includes(d.matter); H().play(d.on ? (wood ? 'tap' : 'knock') : 'cloth', { gain: d.on ? 0.22 : 0.16, rate: (wood ? 0.8 : 0.95) + Math.random() * 0.2, lp: wood ? 1800 : 3200, room: 0.15 }); if (d.on) H().play('land', { gain: 0.07, rate: 1.5 }); }); on('find', () => S().say(this.score.place.chord, { n: 3, lo: 220, hi: 900, a: 0.5, h: 0.5, r: 6, gain: 0.06, gap: 0.14, bright: 1700 }));
    on('weather', (d) => this.outside.turned(d.sky)); on('idle', () => S().idle()); on('hour', (d) => { if (d.hour && d.hour !== this._hour) { this._hour = this.s.clock.hour = d.hour; S().hour(d.hour); } }); on('thunder lightning', (d) => { this.outside.told = true; this.outside.thunder(d.dist ?? 3000, d.delay, this._pan(d)); });
    // the ship, the crew, the interface
    on('door', (d) => H().door(d.open !== false)); on('ramp', (d) => { this.ramp = d.open !== false; H().ramp(this.ramp); }); on('engine', (d) => { this.air = d.on !== false; this.outAt = 0; H().engine(this.air); }); on('sit-helm', () => H().helm(true)); on('stand-helm', () => H().helm(false)); on('sit', (d) => { this.play('cloth', { gain: d.on === false ? 0.08 : 0.12, rate: 0.8 }); }); on('say', (d) => H().say(d)); on('key', () => H().play('key', { gain: 0.06, room: 0.2 }));
    on('ui-no', () => H().play('knock', { gain: 0.06, lp: 520, dest: this.R.face, rate: 1.3 })); on('ui-still', (d) => H().play(d.inside ? 'plop' : 'tap', { gain: 0.08, lp: 1600, dest: this.R.face })); on('ui-hold', (d) => d.on && H().play('tap', { gain: 0.04, lp: 900, dest: this.R.face }));
    on('leave-note', (d) => H().leaving(d)); on('ui-open', () => H().face('open')); on('ui-close', () => H().face('close')); on('ui-move', () => H().face('move')); on('ui-pick', () => H().face('pick')); on('notice', () => H().face('notice'));
  }
  dispose() { clearInterval(this.timer); this.R?.loom.close(); this.ctx?.close?.(); }
}
