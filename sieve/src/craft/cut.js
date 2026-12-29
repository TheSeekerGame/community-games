// Which things are cut from close up, what there is to trace on them, how well it was traced, and what that is worth. Pure: game/cutting.js brings the aim, ui/cutting.js shows it.
//
//   wayOf(spec, tall, band, tool, first) -> '' | 'near' | 'sure'      '' cut from where one stands, as most things are. near: the picture comes close and there are lines.
//        sure: it was one of those, and the cutter has outgrown it (OVER levels above it): from where one stands again, and it never comes apart worse than clean
//   linesOf({ role, loose, band, tall, R, over }, seed) -> { W, H, lines: [{ pts: [[x, y], ..], len }] }      metres on the flat of the picture, 0 0 its middle. A loose stone has
//        one short line; what is harder or larger has more of them, and they wind more. Crystal breaks along straight edges, a thin trunk is slit along its length. over: levels the cutter has to spare, each past the first takes a line away
//   new Cut(shape).step(dt, x, y, { rate, tol, ahead, most }) -> null | { grade, last }      the light runs along the line after the aim. rate: how much of the whole a second, most: metres a second a hand can still follow. When a line is through it says how well
//        s: metres cut of line i    k: 0..1 of everything    on: is the aim on the line    fine: how well this line goes so far 0..1    waits: the light stands at the start until one aims at it
//        An aim that is not on the line does not stop it: it goes on by itself, slowly and roughly
//   cut.at(s, out) -> out      the place s metres along line i
//   cut.narrow(k)      the lines k times as wide: for a thing that is slimmer up there than it is broad
//   cut.rest()         the hand was off it: the light waits once more
//   cut.again() -> bool      this line once more; when it has only just begun, the one before it
//   GRADES[n] { name, more }      gradeOf(fine) -> n      worth(grades) -> what the pieces are multiplied by
import { Rng } from '../core/hash.js';
import { clamp, smooth, TAU } from '../core/math.js';

export const GRADES = [{ name: 'Rough', more: 0.95 }, { name: 'Clean', more: 1.2 }, { name: 'Perfect', more: 1.5 }];
export const gradeOf = (fine) => (fine >= 0.8 ? 2 : fine >= 0.45 ? 1 : 0);
export const worth = (L) => (L.length ? L.reduce((a, g) => a + GRADES[g].more, 0) / L.length : 1);
export const SLOW = 0.6, FAST = 1.6;                            // the light by itself, and behind a sure hand, against the middling pace the cutter's speed stands for
const WAIT = 0.9, N = 48, NEAR = [0, 0];

// The border. Common things (loose and plain stone, ordinary trees, crystals below the knee) are cut by the hundred and stay one press. What one walks to on purpose is worth coming close to: ore, crystal, giants, a tree of
// TALL metres (one in twenty where the journey begins), and every rare matter. The cutter one sets out with knows none of it, so that lines come with the first tool one has made
export const TALL = 20, KNEE = 1, OVER = 3;
export function wayOf(spec, tall, band, tool, first = false) {
  if (first || band > tool) return ''; const rare = !!spec.find || spec.role === 'giant'; if (rare) return 'near';
  return spec.ore || (spec.role === 'crystal' && tall >= KNEE) || (spec.role === 'tree' && tall >= TALL) ? (tool - band >= OVER ? 'sure' : 'near') : '';
}
export const SURE = (share) => 1.2 + 0.3 * share;              // what the pieces are multiplied by then; share: how much of the time the beam was on the bright spot

export const countOf = ({ role, loose, band, over = 0 }) => Math.max(role === 'giant' ? 2 : 1, (loose ? 1 : role === 'giant' ? 4 : band <= 1 ? 1 : band <= 2 ? 2 : 3) - Math.max(0, over - 1));
function even(P) {                                              // points along a way, all the same distance apart
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const len = L[L.length - 1], pts = []; for (let i = 0, j = 1; i <= N; i++) { const s = len * i / N; while (j < P.length - 1 && L[j] < s) j++; const k = (s - L[j - 1]) / (L[j] - L[j - 1] || 1); pts.push([P[j - 1][0] + (P[j][0] - P[j - 1][0]) * k, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * k]); }
  return { pts, len };
}
export function linesOf(o, seed) {
  const r = new Rng(seed >>> 0), n = countOf(o), thin = (o.role === 'tree' || o.role === 'giant') && o.R < 0.28, W = clamp(o.R * 0.55, 0.13, 0.45), H = thin ? clamp(o.tall * 0.12, 0.24, 0.4) : clamp(o.tall * 0.3, 0.11, 0.42), wild = clamp(0.12 + 0.13 * o.band, 0, 0.8), lines = []; let way = r.chance(0.5) ? 1 : -1;
  for (let j = 0; j < n; j++) {
    const at = n > 1 ? (j / (n - 1) - 0.5) * -2 : 0, P = [], a = r.range(0, TAU), w = 0.7 + 0.2 * Math.min(5, o.band) + r.range(0, 0.3);
    if (o.role === 'crystal') { const m = 2 + Math.min(3, o.band >> 1); for (let i = 0; i <= m; i++) P.push([way * W * (i / m * 2 - 1), clamp(at * H * 0.5 + (i % 2 ? 1 : -1) * H * (0.18 + 0.2 * wild) * r.range(0.7, 1.2), -H, H)]); }
    else for (let i = 0; i <= 60; i++) {
      const u = i / 60 * 2 - 1, wave = (Math.sin(u * Math.PI * w + a) + 0.35 * Math.sin(u * Math.PI * w * 2.1 + a * 2)) * wild;
      if (thin) P.push([W * (at * 0.3 + wave * 0.6), way * -u * H]); else { const lean = o.role === 'stone' ? 0.35 * way * u : 0; P.push([way * W * u, clamp(H * (at * 0.55 + lean + wave * (n > 1 ? 0.45 : 0.6)), -H, H)]); }
    }
    lines.push(even(P)); way = -way;                              // the next begins where this one ends, on the same side
  }
  return { W, H, lines };
}
export class Cut {
  constructor(shape) { this.shape = shape; this.lines = shape.lines; this.all = shape.lines.reduce((a, l) => a + l.len, 0); this.i = 0; this.grades = []; this._begin(); }
  narrow(k) { this.shape.W *= k; this.all = 0; for (const L of this.lines) { L.len = 0; L.pts.forEach((p, i) => { p[0] *= k; if (i) L.len += Math.hypot(p[0] - L.pts[i - 1][0], p[1] - L.pts[i - 1][1]); }); this.all += L.len; } }
  _begin() { this.s = 0; this.q = 0; this.wait = 0; this.waits = true; this.on = false; }
  rest() { this.waits = true; this.wait = 0; }                     // taken up again: the light stands where it stopped until the aim is there
  get line() { return this.lines[this.i]; }
  get done() { return this.i >= this.lines.length; }
  get k() { let a = this.s; for (let j = 0; j < this.i; j++) a += this.lines[j].len; return this.done ? 1 : Math.min(1, a / this.all); }
  get fine() { return this.s > 0 ? this.q / this.s : 1; }
  at(s = this.s, out = [0, 0]) { const L = this.line, x = clamp(s / L.len, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)), k = x - i, a = L.pts[i], b = L.pts[i + 1]; out[0] = a[0] + (b[0] - a[0]) * k; out[1] = a[1] + (b[1] - a[1]) * k; return out; }
  // how far the aim is from the stretch of line about the light, and where on it
  _near(x, y, back, ahead) { const L = this.line, a = Math.max(0, this.s - back), b = Math.min(L.len, this.s + ahead); let d = 1e9, at = this.s; for (let i = 0; i <= 16; i++) { const s = a + (b - a) * i / 16, p = this.at(s, NEAR), e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; at = s; } } NEAR[0] = d; NEAR[1] = at; return NEAR; }
  step(dt, x, y, { rate, tol = 0.06, ahead = 0.18, most = 0.8 }) {
    if (this.done) return null; const L = this.line, [d, at] = this._near(x, y, tol, ahead); this.on = d < tol;
    if (this.waits) { this.wait += dt; if (!this.on && this.wait < WAIT) return null; this.waits = false; }
    const v = rate * this.all, lead = this.on ? clamp((at - this.s) * 11 / v, SLOW, Math.max(SLOW, Math.min(FAST, most / v))) : SLOW, ds = Math.min(L.len - this.s, v * lead * dt); this.s += ds; this.q += ds * (1 - smooth(tol * 0.3, tol, d)); if (this.s < L.len - 1e-6) return null;
    const grade = gradeOf(this.fine); this.grades.push(grade); this.i++; this._begin(); return { grade, last: this.done };
  }
  again() { if (this.done) return false; if (this.s < this.line.len * 0.08 && this.i > 0) { this.i--; this.grades.pop(); } else if (!this.s) return false; this._begin(); return true; }
}
