// One thing under the cutter, from close up: the picture comes near, there are lines on it, and the beam goes where one aims. Which things: craft/cut.js wayOf(). The rules are there too.
//
//   start(o)              o: game/work.js `on`. What has been begun before goes on where it was
//   update(dt, o) -> null | { f, more, fine }      once it is through: which way it stood, what the pieces are multiplied by, and whether every line was perfect
//   stop(done)            the hand has let go: what is cut stays, and the picture stays near for a moment, so that one sees it come apart or takes hold again
//   away()                back at once: something attacks           rest(dt)   every frame, whatever the hands do
//   steady(I)             before the legs read the stick: whoever ran up and took hold stands still; a new step is a step away, and ends it
//   again() -> bool       this line once more (R)                  zoom       null | { eye }: where the eye wants to be, for seeker/camera.js; `rush`: how fast back
//   hud(s)                s.cut for ui/cutting.js                  hint()     -> null | { text, key }: what to do, in a few words, until it is learnt
// On the bus: cut { pos, seam, on, k, spec } every frame (the same object), cut-grade { grade, i, n, pos, last, fine } after every line. Nothing is allocated from frame to frame
import { linesOf, Cut, worth, gradeOf } from '../craft/cut.js';
import { clamp, norm, len, dot, cross } from '../core/math.js';
import { hash2 } from '../core/hash.js';

const SPREAD = [0, 0.4, -0.4, 0.8, -0.8], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// p + a x + b y + c z, into out
const off = (out, p, a, x, b, y, c, z) => { for (let i = 0; i < 3; i++) out[i] = p[i] + a[i] * x + b[i] * y + c[i] * z; return out; };
export class Cutting {
  constructor(work) {
    this.w = work; this.g = work.g; this.kept = new Map(); this.on = null; this.stay = 0; this.rush = false; this.said = null; this.said_ = { grade: 0, last: false, t: 0 }; const v = () => [0, 0, 0];
    this.q = { o: null, c: null, C: v(), X: v(), Y: v(), N: v(), f: v(), eye: v(), from: v(), D: 1, t: 0, ran: false, turn: 0, long: 0, nk: 0, spark: 0 }; this.at = [0, 0]; this.seam = v(); this.aim = v(); this.hand = v(); this.p = v(); this.ev = {}; this.bv = { close: true, eye: null };
    this.sheet = { pts: new Float32Array(98), n: 0, head: [0, 0], said: null, live: false, k: 0, a: 0, on: false, waits: false, fine: 1, i: 0, lines: 1, grades: null, redo: false };
    for (const k of ['fight-hurt', 'fight-armed']) this.g.bus?.on?.(k, () => this.away());
  }
  clear() { this.kept.clear(); this.on = null; this.stay = 0; this.said = null; }
  // never while something hostile is near: then the simple way, which leaves the eye where it can see
  get free() { const F = this.g.fight; return !F?.armed && !F?.drawn; }
  get zoom() { const g = this.g; return (this.on || this.stay > 0) && g.mode === 'foot' && !g.walker.inside && !g.ui?.busy ? this.q : null; }

  start(o) {
    const g = this.g, w = g.walker, T = o.T, h = T.hit, q = this.q, u = norm(h.pos), k = [0, 1, 2].map((i) => w.pos[i] - h.pos[i]), up = dot(k, u); let f = k.map((c, i) => c - u[i] * up), d = len(f); if (d < 0.25) { const v = [w.view.x, w.view.y, w.view.z], s = dot(v, u); f = v.map((c, i) => u[i] * s - c); }      // right over it, as when one swims
    f = norm(f); let c = this.kept.get(h.id); const fresh = !c; if (!c) { c = new Cut(linesOf({ role: T.spec.role, loose: !!T.spec.loose, band: T.band, tall: T.tall, R: h.sp?.lods ? T.R : T.R * 0.5, over: this.w.band - T.band }, hash2(T.spec.id, h.i + 7))); this.kept.set(h.id, c); if (this.kept.size > 40) this.kept.delete(this.kept.keys().next().value); }
    c.rest(); q.o = o; q.c = c; for (let i = 0; i < 3; i++) q.from[i] = w.pos[i]; q.t = 0; q.ran = this._steps(g.input); q.turn = q.long = 0.6; q.nk = g.calm ? 0 : g.eye.nk; q.spark = 0; this._stand(q, T, u, f, d); if (fresh) this._fit(q, h); this.on = q; this.stay = 0; this.rush = false; this.said = null;
  }
  // Where the eye goes: before the thing, from above if it is low. Of a few places the first with nothing in between: no ground, trunk, bush, or rock of a cave
  _stand(q, T, u, f0, d) {
    const g = this.g, env = g.env, P = g.place?.planet, h = T.hit, { W, H } = q.c.shape, high = clamp(T.tall * 0.5, 0.14, 1.35), low = high < 0.8, wide = (g.canvas.clientWidth || innerWidth) / (g.canvas.clientHeight || innerHeight), D0 = clamp(Math.max(H / 0.3, W / (wide > 1 ? 0.3 * Math.min(wide, 1.5) : 0.42 * wide)), 0.95, 3), O = [0, 0, 0], side = cross(u, f0);
    const all = P ? [...P.near(h.pos, 4 + T.R, [], 'cut').filter((x) => x.id !== h.id), ...P.near(h.pos, 4 + T.R, [])] : [], sea = env?.sea ?? null, C = [0, 0, 0], N = [0, 0, 0], Y = [0, 0, 0], X = [0, 0, 0], E = [0, 0, 0], p = [0, 0, 0]; let best = 1e9;
    for (const lift of [0, 0.35]) for (const a of SPREAD) {
      const f = off([0, 0, 0], O, f0, Math.cos(a), side, Math.sin(a), u, 0), e = (low ? 0.62 : 0.1) + lift, out = Math.min(T.R * 0.8, Math.max(0.05, Math.max(d, T.R + 0.4) - 0.4)); let D = D0, bad = Math.abs(a) * 0.3 + lift * 0.5; X.splice(0, 3, ...cross(u, f)); off(N, O, f, Math.cos(e), u, Math.sin(e), X, 0); off(Y, O, u, Math.cos(e), f, -Math.sin(e), X, 0); off(C, h.pos, u, high, f, out, X, 0);
      if (env?.meet) { const m = env.meet(C, off(p, C, N, D + 0.3, X, 0, Y, 0), 0.15); if (m < 1) { D = Math.max(0.8, D * m); bad += 3 * (1 - m); } } off(E, C, N, D, X, 0, Y, 0);
      if (env?.floor) { for (let i = 1; i < 4; i++) { off(p, C, N, D * i / 4, X, 0, Y, 0); if (env.level(p) < env.floor(p, true).h + 0.06 * i) bad += 1; } const l = Math.max(0, env.floor(E, true).h + 0.3 - env.level(E)); bad += l * 2; off(E, E, u, l, X, 0, Y, 0); }
      if (sea !== null && env?.level) { const s = env.level(E) - sea, under = env.level(C) < sea - 0.3; if (under ? s > -0.25 : s < 0.25) off(E, E, u, (under ? -0.25 : 0.25) - s, X, 0, Y, 0); }      // the skin of the water never goes through the eye
      for (const x of all) { const R = Math.max(0.06, (x.sp?.radius || 0.3) * x.scale * (x.spec.role === 'tree' || x.spec.role === 'giant' ? 1 : 0.8)), tall = (x.sp?.height || x.spec.size) * x.scale; for (let i = 1; i < 5; i++) { off(p, C, N, D * i / 4, X, 0, Y, 0); let y = 0, r = 0; for (let j = 0; j < 3; j++) y += (p[j] - x.pos[j]) * u[j]; for (let j = 0; j < 3; j++) r += (p[j] - x.pos[j] - u[j] * y) ** 2; if (y > -0.5 && y < tall && Math.sqrt(r) < R + 0.12) { bad += i > 2 ? 1 : 0.5; break; } } }
      if (bad < best) { best = bad; q.D = D; for (let i = 0; i < 3; i++) { q.C[i] = C[i]; q.X[i] = X[i]; q.Y[i] = Y[i]; q.N[i] = N[i]; q.f[i] = f[i]; q.eye[i] = E[i]; } } if (bad < 0.01) return;
    }
  }
  // no line hangs in the air beside the thing: it is made as narrow as the thing is there, seen from where the eye will be
  _fit(q, h) {
    const V = this.w.view, p = this.p; if (!V?.meets || !h.sp?.lods) return; for (const k of [1, 0.85, 0.7, 0.57, 0.45]) { let miss = 0; for (const L of q.c.lines) for (let i = 0; i < L.pts.length; i += 6) if (!V.meets(h, q.eye, off(p, q.C, q.X, L.pts[i][0] * k, q.Y, L.pts[i][1], q.N, 0))) miss++; if (miss && k > 0.45) continue; if (k < 1) q.c.narrow(k); return; }
  }
  stop(done = false) {
    const q = this.on; if (!q) return; this.on = null; const role = q.o.T.spec.role; this.stay = this.rush ? 0 : done ? (role === 'tree' || role === 'giant' ? 0.12 : 0.85) : q.t < 0.2 ? 0 : 0.45;      // a tree that falls is seen from further off
    if (!done && this.g.input.let('use') && q.c.k > 0.05) this.g.face?.did?.('cutrest');
  }
  _steps(I) { return Math.abs(I.move[0]) + Math.abs(I.move[1]) > 0.3; }
  steady(I) { const q = this.on; if (!q) return; if (q.ran) { if (!this._steps(I)) q.ran = false; I.move[0] = I.move[1] = 0; } else if (this._steps(I)) { this.w.stop(); this.stay = 0; } }
  away() { if (this.stay > 0) this.rush = true; this.stay = 0; if (this.on) { this.rush = true; this.w.stop(); } }
  rest(dt) {
    if (this.said && (this.said.t -= dt) <= 0) this.said = null; if (this.stay <= 0) return; const g = this.g; this.stay -= dt; if (this._steps(g.input) || g.input.hit('jump') || far(g.walker.pos, this.q.from) > 1) this.stay = 0;
  }
  again() { const q = this.on; if (!q || !q.c.again()) return false; q.turn = q.long = 0.5; q.t = 1; this.said = null; this.w.half.set(q.o.T.hit.id, q.c.k); this.g.face?.did?.('cutagain'); this.g.bus.emit('ui-move', {}); return true; }

  update(dt, o) {
    const q = this.on, g = this.g, w = g.walker, I = g.input; if (!q || g.ui?.busy || w.stun > 0 || far(w.pos, q.from) > (w.mode === 'swim' ? 1.4 : 0.6)) { this.w.stop(); return null; } q.t += dt; const { c, C, X, Y, N, D } = q, E = g.stage.eye, L = g._look, T = o.T; let b = L.x * N[0] + L.y * N[1] + L.z * N[2], x = 9, y = 9;
    this._turn(dt, q, I); if (b < -0.05) { let s = 0; for (let i = 0; i < 3; i++) s += (C[i] - E[i]) * N[i]; s /= b; x = y = 0; for (let i = 0; i < 3; i++) { const p = E[i] + (i === 0 ? L.x : i === 1 ? L.y : L.z) * s - C[i]; x += p * X[i]; y += p * Y[i]; } }
    if (g.eye.nk < 0.6 && c.waits) c.wait = 0;                       // the light waits until one is there
    const tol = D * (I.last === 'keys' ? 0.055 : 0.075), was = c.i, S = this._st || (this._st = {}); S.rate = this.rate(o); S.tol = tol; S.ahead = 0.16 * D; S.most = 0.75 * D; const out = c.step(dt, x, y, S), on = c.on && !c.waits, at = this.at; if (c.done) { at[0] = x; at[1] = y; } else c.at(c.s, at);
    const seam = off(this.seam, C, X, at[0], Y, at[1], N, 0), m = D * 0.5, aim = off(this.aim, C, X, clamp(x, -m, m), Y, clamp(y, -m, m), N, 0), u = w.up, hand = this.hand; if (g.eye.nk > 0.6) off(hand, E, X, 0.34, Y, -0.36, N, -0.3); else { hand[0] = w.pos[0] + u.x * 1.15 - q.f[0] * 0.35; hand[1] = w.pos[1] + u.y * 1.15 - q.f[1] * 0.35; hand[2] = w.pos[2] + u.z * 1.15 - q.f[2] * 0.35; }
    const B = this.bv; B.from = hand; B.to = aim; B.seam = seam; B.on = on; B.k = c.k; B.spec = T.spec; B.hit = T.hit; B.eye = E; this.w.view?.beam?.(B); const V = this.ev; V.pos = aim; V.seam = seam; V.on = on; V.k = c.k; V.spec = T.spec; g.bus.emit('cut', V);
    if (!c.on && !c.waits && !out && (q.spark -= dt) < 0) { q.spark = 0.3; this.w.view?.glance?.(aim); }
    if (!out) return null; const n = c.lines.length, fine = out.last && c.grades.every((v) => v === 2), S2 = this.said = this.said_; S2.grade = out.grade; S2.last = out.last; S2.t = out.last ? 1.1 : 0.9; q.turn = q.long = 0.5; if (out.grade > 0) g.face?.did?.('cutline'); this.w.view?.lineDone?.(out.grade); g.bus.emit('cut-grade', { grade: out.grade, i: was, n, pos: seam.slice(), last: out.last, fine });
    if (!out.last) return null; this.kept.delete(T.hit.id); return { f: q.f.slice(), more: worth(c.grades), fine };
  }
  // how much of the whole a second, at a middling hand: what the thing is and what the cutter can do
  rate(o) { const W = this.w, T = o.T; return W.C.stat('cutter', 'speed', 1) * W.fed.cut * W.perk.cut * (1 + 0.25 * (W.band - T.band)) / W.need(T); }
  // the view comes round to where the line begins, by itself: on the way in just as the eye does, softly at both ends, and between two lines unless the hand is already going there. Without camera sway: at once, and only on the way in
  _turn(dt, q, I) {
    const g = this.g; if (q.turn <= 0 || q.c.done) return; const first = q.t < 0.58; q.turn -= dt; if (!first && (g.calm || Math.abs(I.look[0]) + Math.abs(I.look[1]) > 0.003)) { q.turn = 0; return; }
    const w = g.walker, u = w.up, v = w.view, at = q.c.at(q.c.s, this.at), d = off(this.p, q.C, q.X, at[0], q.Y, at[1], q.N, 0); for (let i = 0; i < 3; i++) d[i] -= q.eye[i]; const h = d[0] * u.x + d[1] * u.y + d[2] * u.z, rx = v.y * u.z - v.z * u.y, ry = v.z * u.x - v.x * u.z, rz = v.x * u.y - v.y * u.x, f = d[0] * v.x + d[1] * v.y + d[2] * v.z, r = d[0] * rx + d[1] * ry + d[2] * rz, K = g.eye.nk, k = g.calm ? 1 : first && q.nk < 0.98 ? clamp((K - q.nk) / (1 - q.nk), 0, 1) : 1 - Math.exp(-dt * 7 * Math.min(1, (q.long - q.turn) * 6)); q.nk = K;
    v.applyAxisAngle(u, -Math.atan2(r, f) * k); w.pitch += (Math.atan2(h, Math.hypot(f, r)) - w.pitch) * k; if (g.calm) q.turn = 0;
  }

  // ---- what the screen says
  hint() {
    const q = this.on; if (!q || !this.zoom) return null; const g = this.g, c = q.c, L = g.face._learnt(), H = this._h || (this._h = {}), pad = g.input.last === 'pad', touch = g.ui?.touchscreen; H.key = '';
    if ((L.cutline || 0) < 3) { H.text = c.waits || c.i === 0 && c.s < 0.1 ? 'Aim at the ring, then follow the line' : 'Stay on the line. Good cuts give more'; return H; }
    if (c.i > 0 && c.lines.length > 2 && !(L.cutrest > 0)) { H.text = 'Let go to rest. You keep what you cut'; return H; }
    if (this.sheet.redo && !touch && !(L.cutagain > 1)) { H.text = 'cut this line again'; H.key = pad ? 'left' : 'R'; return H; }
    return null;
  }
  hud(s) {
    const q = this.zoom, m = this.sheet, g = this.g; s.cut = null; if (g.scene || g.ui?.busy || (!q && !this.said)) return; const c = q?.c, live = !!this.on; m.live = live; m.said = this.said; m.n = 0; s.cut = m; if (!q) return; s.mark = s.found = s.touch = null; if (!live || c.done) return; g.face.vw = g.canvas.clientWidth || innerWidth; g.face.vh = g.canvas.clientHeight || innerHeight;
    m.k = c.s / c.line.len; m.a = clamp((g.eye.nk - 0.35) * 2, 0, 1); m.on = c.on; m.waits = c.waits; m.fine = c.fine; m.i = c.i; m.lines = c.lines.length; m.grades = c.grades; m.redo = m.k > 0.15 && gradeOf(c.fine) < 2 || (c.i > 0 && m.k <= 0.08 && c.grades[c.i - 1] < 2); const P = c.line.pts, F = g.face, o = this._o || (this._o = { sx: 0, sy: 0 }), u = this.p; u[0] = u[1] = u[2] = 0;
    for (let i = 0; i < P.length; i++) { if (!F.spot(off(this.hand, q.C, q.X, P[i][0], q.Y, P[i][1], q.N, 0), u, 0, o)) { m.n = 0; return; } m.pts[i * 2] = o.sx; m.pts[i * 2 + 1] = o.sy; } m.n = P.length; c.at(c.s, this.at); if (F.spot(off(this.hand, q.C, q.X, this.at[0], q.Y, this.at[1], q.N, 0), u, 0, o)) { m.head[0] = o.sx; m.head[1] = o.sy; }
  }
}
