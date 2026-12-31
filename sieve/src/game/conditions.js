// The hour and the weather of a world, from its genome and the shared clock: everyone who
// stands there at the same moment has the same sky. Slow; changes over minutes.
import { hash2, unit } from '../core/hash.js';
import { clamp, lerp, smooth, dot } from '../core/math.js';
import { stormAt, trialAt } from './climate.js';
const wave = (seed, t) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(unit(hash2(seed, i)), unit(hash2(seed, i + 1)), u); };   // 0..1, smooth, one new value per unit
const AT = [60, 120, -60, -120], WALL = 0.3;
const FRONT = 22, SEEN = 172, LULL = 5;      // a dangerous storm: how fast its wall comes (m/s), how long before it one sees that (s), and how long all is still before it is here
export class Conditions {
  // what stands in the sky at time t: [cloud, what falls, storm]
  _sky(a, s, t, m, o) {
    const k = t / 170, front = lerp(wave(s, k), 0.3, m), other = lerp(wave(s ^ 77, k * 0.6 + 9), 0.3, m), cloud = clamp(a.cloud * 0.75 + (front - 0.45) * 0.95, 0, 1);
    o[0] = cloud; o[1] = a.falls === 'none' ? 0 : a.falls === 'rain' || a.falls === 'snow' ? smooth(0.62, 0.9, cloud * 0.55 + front * 0.5) : smooth(0.5, 0.85, other); o[2] = a.storm * smooth(0.66, 0.93, front) * (cloud > 0.5 ? 1 : 0.3); return other;
  }
  constructor() { this.clock = { t: 0, day: 0, night: 0, hour: 'day', sun: 1, day01: 1 }; this.weather = { cloud: 0, fog: 1, storm: 0, wind: 0, rain: 0, falls: 'none', sky: 'clear', wet: 0, snow: 0, flash: 0, ahead: null }; this._ahead = { cloud: [0, 0, 0, 0], rain: [0, 0, 0, 0], wall: 0, tall: 0 }; this._o = [0, 0, 0]; this.shift = 0; this.last = null; this.mild = 0; this.row = null; this.tried = null; this._st = {}; const w = this.weather; w.harsh = w.veil = w.lull = w.roar = w.turn = w.sight = 0; w.next = Infinity; w.haze = 1; }      // mild 0..1: a quiet morning, whatever the sky had in mind
  // somebody rang for it: 'rain' | 'clear' | 'bolt', for a while
  call(kind, secs = 90) { this.asked = kind; this.askT = secs; this.bolt = 0.6; }
  // a dangerous storm of that type of world, in so many seconds (below 0: it has been going on so long), whatever stands on this one. For looking at it; null: as the world has it
  trial(type, secs = 0) { this.tried = type ? { type, at: this.now() + secs } : null; }
  now() { return Date.now() / 1000 + this.shift; }              // shift: what sitting still has let pass
  update(world, up, sun, rising, dt) {
    const c = this.clock, w = this.weather, t = this.now(), a = world?.air, s = world?.seed || 1; c.t = t; const mu = up ? dot(up, sun) : 1; c.sun = mu; c.night = up ? 1 - smooth(-0.16, 0.1, mu) : 0; c.day01 = 1 - c.night;
    c.hour = !up ? 'day' : mu < -0.12 ? 'night' : mu > 0.22 ? 'day' : rising ? 'dawn' : 'dusk'; const h = Math.asin(clamp(mu, -1, 1)) / Math.PI; c.day = rising ? 0.0 + (h + 0.5) * 0.5 - 0.25 : 0.25 + (0.5 - h) * 0.5; c.day = (c.day + 1) % 1;
    if (!a || !a.density) { w.cloud = w.storm = w.rain = w.wet = w.snow = 0; w.fog = 0; w.wind = 0; w.falls = 'none'; w.sky = 'clear'; w.ahead = null; this._harsh(null, world, t, dt); return; }
    const k = t / 170, m = this.mild, still = lerp(wave(s ^ 131, k * 0.43 + 3), 0.3, m), o = this._o;
    // the weather comes over with the wind: what stands 1.6 and 4.2 km up the wind is here in one and two minutes, what stands down the wind has been. So one sees it coming (air.js)
    const H = w.ahead = this._ahead; for (let i = 0; i < 4; i++) { this._sky(a, s, t + AT[i], m, o); H.cloud[i] = o[0]; H.rain[i] = o[1]; }
    // dust, ash and spores come as a wall: where it stands (m), and how much of it there is
    H.tall = 0; if (a.falls === 'dust' || a.falls === 'ash' || a.falls === 'spores') { this._sky(a, s, t, m, o); let was = o[1]; if (was < WALL) for (let i = 1; i <= 14; i++) { this._sky(a, s, t + i * 11, m, o); if (o[1] >= WALL) { H.wall = (i - (o[1] - WALL) / (o[1] - was)) * 11 * 25; let top = 0; for (let j = 1; j < 5; j++) { this._sky(a, s, t + H.wall / 25 + j * 12, m, o); top = Math.max(top, o[1]); } H.tall = smooth(WALL, 0.75, top) * smooth(3850, 2900, H.wall); break; } was = o[1]; } }
    const other = this._sky(a, s, t, m, o), cloud = o[0], low = 1 - smooth(0.0, 0.3, Math.abs(mu)) * 0.7; w.cloud = cloud;
    const pour = o[1]; w.falls = a.falls; w.rain = pour; w.storm = o[2];
    w.fog = clamp(0.35 + a.fogness * 0.85 + (still - 0.5) * 1.1 + low * 0.28 * a.valley + pour * 0.25, 0.12, 1.9); w.wind = clamp(a.wind * (0.45 + 0.8 * other) + w.storm * 0.4 + pour * 0.12, 0.03, 1.2);
    const wetTo = a.falls === 'rain' ? smooth(0, 0.35, pour) : 0, snowTo = a.falls === 'snow' ? smooth(0, 0.5, pour) * 0.85 : 0; w.wet += (wetTo - w.wet) * (1 - Math.exp(-dt / (wetTo > w.wet ? 25 : 90))); w.snow += (snowTo - w.snow) * (1 - Math.exp(-dt / 60)); w.flash = 0;
    // what comes back every day at the same hour (universe/idea.js, day), over whatever the weather is
    const D = a.daily; if (D && m < 1) { const e = (D.at === 'noon' ? smooth(0.45, 0.8, mu) : D.at === 'night' ? smooth(-0.1, -0.3, mu) : (D.at === 'dawn') === !!rising ? smooth(0.32, 0.12, mu) * smooth(-0.22, -0.05, mu) : 0) * (1 - m); if (e > 0) switch (D.what) {
      case 'mist': w.fog = Math.min(1.9, w.fog + 0.9 * e); break; case 'wind': w.wind = Math.max(w.wind, 0.95 * e); break; case 'cloud': w.cloud = lerp(w.cloud, 0.95, e); break; case 'clear': w.cloud = lerp(w.cloud, 0.06, e); w.fog = lerp(w.fog, 0.2, e); w.rain *= 1 - e; w.storm *= 1 - e; break;
      case 'fall': w.rain = Math.max(w.rain, 0.8 * e); w.cloud = Math.max(w.cloud, 0.7 * e); } }
    if (this.askT > 0) { this.askT -= dt; this.askK = Math.min(1, (this.askK || 0) + dt / 5); } else this.askK = Math.max(0, (this.askK || 0) - dt / 14); const q = this.askK; if (q > 0) { if (this.asked === 'rain') { if (w.falls === 'none') w.falls = 'rain'; w.rain = Math.max(w.rain, 0.7 * q); w.cloud = Math.max(w.cloud, 0.8 * q); } else if (this.asked === 'clear') { w.fog = lerp(w.fog, 0.1, q); w.cloud = lerp(w.cloud, 0.08, q); w.rain *= 1 - q; } else { w.cloud = Math.max(w.cloud, 0.75 * q); w.storm = Math.max(w.storm, 0.6 * q); } for (let i = 0; i < 4; i++) { H.cloud[i] = lerp(H.cloud[i], w.cloud, q); H.rain[i] = lerp(H.rain[i], w.rain, q); } H.tall *= 1 - q; }
    this._harsh(a, world, t, dt);
    w.sky = w.harsh > 0.25 ? w.falls : w.storm > 0.35 ? 'storm' : (this.row || D ? w.rain : pour) > 0.25 ? (a.falls === 'none' ? 'cloud' : a.falls) : w.fog > 1.25 ? 'fog' : c.night > 0.8 && a.aurora > 0.45 && cloud < 0.4 ? 'aurora' : cloud > 0.62 ? 'cloud' : 'clear';
  }
  // dangerous weather (climate.js): it has its own slow clock and knows nothing of mild. What it adds to the weather, all of it 0 on a world that has none:
  //   harsh 0..1 how bad   next: seconds until it begins   veil 0..1: how much of the sight it takes, down to sight (m)   lull 0..1: all is still   roar 0..1: heard long before, and loudest in it   turn: how far the wind has turned (radians)
  _harsh(a, world, t, dt) {
    const w = this.weather, S = this.tried ? trialAt(this.tried.type, this.tried.at, t, this._st) : stormAt(world, t, this._st), R = this.row = a ? S.row : null; w.harsh = w.veil = w.lull = w.roar = w.turn = 0; w.next = Infinity; w.haze = 1; if (!R) return;
    const H = w.ahead, n = S.next, on = S.age < S.last, k = w.harsh = S.harsh, left = on ? S.last - S.age : 0, g = wave(world.seed ^ 0x57, t / 7), near = on ? 1 : smooth(75, 14, n), v = w.veil = on ? smooth(-1.5, 2.5, S.age) * smooth(0, 15, left) : smooth(1.5, -2.5, n); w.next = n; w.turn = S.turn; w.lull = on ? 0 : smooth(LULL + 1, LULL - 0.8, n) * smooth(0.1, 1, n + 0.3); w.roar = on ? v * (0.85 + 0.25 * g) : 0.7 * smooth(95, 7, n) * (1 - w.lull);
    // what falls here on other days is little beside it, and never comes as a wall: a wall means only one thing
    if (w.falls === R.falls) w.rain *= 0.35; w.sight = R.sight * (1 + 0.7 * g * g); H.tall = on ? 0 : smooth(SEEN, SEEN - 38, n); H.wall = n * FRONT; H.kind = R.kind; w.storm *= 1 - near;
    // clear air while it comes, so that one sees it; behind it some of it hangs about for a while
    w.haze = lerp(1, 0.55, on ? 0 : smooth(SEEN + 30, SEEN - 20, n)) + 1.6 * (on ? smooth(40, 20, left) : smooth(75, 0, S.since)); const rise = near * (1 - w.lull);
    if (near > 0) { w.falls = R.falls; w.rain = on ? Math.max(v * (0.8 + 0.2 * g), w.rain * (1 - v)) : lerp(w.rain, 0.22, near) * (1 - w.lull); w.wind = on ? lerp(w.wind, 0.95 + 0.25 * g, v) : lerp(w.wind, 0.7, rise) * (1 - 0.97 * w.lull); w.cloud = lerp(w.cloud, 0.75, near * 0.6); w.fog = lerp(w.fog, 0.8, v); }
    if (R.falls === 'snow' && v > 0.2) w.snow += (0.95 - w.snow) * (1 - Math.exp(-dt / 25));
  }
}
