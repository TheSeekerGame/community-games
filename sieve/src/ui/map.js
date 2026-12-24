// The map of the world one is at. ui.open('map', { world, terra, name, you: { dir, heading }, ship: dir, marks: [{ dir, kind: 'ruin'|'mark'|'machine' }], course: dir|null,
//   go: words for E, onGo(dir), onClear(), onStars() | null })      the middle of it is what one points at. Only what one has found is on it
import { el, clear, button, key } from './dom.js';
import { heading, footing } from './frame.js';
import { Pix, bayer, canvas } from './pix.js';
import { far } from './text.js';
import { rocky } from '../planet/terrain.js';
import { cross, norm, dot } from '../core/math.js';

const PALE = [240, 242, 232], VOID = [7, 8, 12], WARM = [255, 184, 119], MINT = [171, 227, 217], NEAR = 5000;
const SHIP = ['..#..', '..#..', '.###.', '#####', '#.#.#'], RUIN = ['#...#', '#####', '#.#.#', '#.#.#'], MARK = ['..#..', '.###.', '..#..', '.###.'], MACHINE = ['.###.', '#...#', '#.#.#', '#...#', '.###.', '..#..', '.###.'], NAMES = { ruin: 'Ruins', mark: 'Landmark', machine: 'Old machine', ship: 'Ship', you: 'You', course: 'Course' };
export const move = (c, n, x, y, R) => { const l = Math.hypot(x, y); if (l < 1e-6) return [c, n]; const e = cross(n, c), a = l / R, s = Math.sin(a) / l, k = Math.cos(a), d = norm([0, 1, 2].map((i) => c[i] * k + (e[i] * x + n[i] * y) * s)), m = dot(n, d); return [d, norm(n.map((v, i) => v - d[i] * m))]; };
export const place = (d, c, n, R) => { const k = Math.max(-1, Math.min(1, dot(d, c))), a = Math.acos(k), e = cross(n, c), x = dot(d, e), y = dot(d, n), l = Math.hypot(x, y) || 1; return [x / l * a * R, y / l * a * R, a]; };          // meters right of the middle and above it
let W = null, JOB = 0, hear = null;
const ask = (m, f) => { if (!W) { W = new Worker(new URL('../planet/mapper.js', import.meta.url), { type: 'module' }); W.onmessage = (e) => hear?.(e.data); W.onerror = (e) => { console.error('map:', e.message); hear?.(null); }; } hear = f; W.postMessage(m); };

export class PlanetMap {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const R = this.R = d.world.radius, r = this.root = el('section', ''); r.setAttribute('aria-label', 'Map'); heading(ui, r, `Map of ${d.name}`); const tall = ui.tall, body = el('div', 'body atlas', r), S = this.S = Math.max(101, Math.min(281, tall ? ui.W - 24 : ui.H - 86, tall ? ui.H - 230 : ui.W - 230)) & ~3, whole = Math.PI * R; this.spans = [NEAR, Math.sqrt(NEAR * whole), whole];
    this.c = keep?.c || d.you.dir.slice(); this.n = keep?.n || north(this.c); this.z = keep?.z ?? 1; this.img = null; this.busy = false; this.t = 0; this.stale = true;
    const f = this.field = el('div', 'chartbox', body); f.style.width = f.style.height = `${S / 10}rem`; this.cv = canvas(S); this.top = canvas(S); f.append(this.cv, this.top); this.P = new Pix(S); const right = this.right = el('div', 'right', body); right.style.left = tall ? '0' : `${(S + 20) / 10}rem`; right.style.top = tall ? `${(S + 10) / 10}rem` : '0'; this.what = el('div', 'what', right); this.rock = el('div', 'soft', right); this.dist = el('div', 'soft', right);
    const a = el('div', 'acts', right), act = (k, w, on, cls = 'act') => { const b = button(a, cls, null, on); if (!ui.touchscreen) key(b, k); b._w = el('span', '', b, w); return b; }; this.goB = act('E', d.go, () => this.go(), 'act main'); this.goB.setAttribute('data-first', ''); act('Space', 'nearer', () => this.zoom(-1)); act('X', 'further', () => this.zoom(1)); act('C', 'to you', () => this.home()); if (d.onStars) act('M', 'star chart', () => this.stars());
    const g = el('div', 'legend', right); for (const [k, w] of [['rock', 'rock and metal'], ['you', 'you'], ['ship', 'ship'], ...(d.marks.some((m) => m.kind !== 'machine') ? [['ruin', 'found places']] : []), ...(d.marks.some((m) => m.kind === 'machine') ? [['machine', 'old machine']] : [])]) { const q = el('div', '', g), P = new Pix(9), c = canvas(9); if (k === 'rock') { for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) P.set(x, y, bayer(x, y) < 0.45 ? WARM : [74, 72, 78]); } else this._sign(P, k, 4, 4, 0.4); P.into(c); q.append(c); el('span', '', q, w); }
    footing(ui, r, ui.touchscreen ? [] : [['W A S D', 'move']]);
    // a finger or the mouse: drag to move, press to go to a point, the wheel for nearer and further
    let p = null; this.top.addEventListener('pointerdown', (e) => { p = { x: e.clientX, y: e.clientY, far: 0 }; try { this.top.setPointerCapture(e.pointerId); } catch { /* fine without */ } }); this.top.addEventListener('pointermove', (e) => { if (!p) return; const k = this.span / this.S / ui.u, dx = e.clientX - p.x, dy = e.clientY - p.y; p.far += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY; if (p.far > 5) this.pan(-dx * k, dy * k); });
    this.top.addEventListener('pointerup', (e) => { if (p && p.far <= 5) { const b = this.top.getBoundingClientRect(), k = this.span / b.width; this.pan((e.clientX - b.left - b.width / 2) * k, (b.top + b.height / 2 - e.clientY) * k); } p = null; }); this.top.addEventListener('pointercancel', () => { p = null; }); this.top.addEventListener('wheel', (e) => { e.preventDefault(); if (performance.now() - (this.wh || 0) < 220) return; this.wh = performance.now(); this.zoom(Math.sign(e.deltaY)); }, { passive: false });
    this._info();
  }
  dark = () => 0.9;
  get span() { return this.spans[this.z]; }
  keep() { return { c: this.c, n: this.n, z: this.z }; }
  dispose() { this.gone = true; }
  key(c, e) { if (c === 'KeyM') { if (!e.repeat) { if (this.d.onStars) this.stars(); else this.ui.close(); } return true; } if (c === 'KeyC') { this.home(); return true; } if (c === 'Space' || c === 'Equal') { if (!e.repeat) this.zoom(-1); return true; } if (c === 'KeyX' || c === 'Minus') { if (!e.repeat) this.zoom(1); return true; } if (c === 'KeyE') { if (!e.repeat) this.go(); return true; } return false; }
  move(d) { const s = this.span / 14; this.pan(d === 'left' ? -s : d === 'right' ? s : 0, d === 'up' ? s : d === 'down' ? -s : 0); return true; }
  main() { this.z = (this.z + 2) % 3; this._new(); } page(n) { this.zoom(-n); }
  pan(x, y) { [this.c, this.n] = move(this.c, this.n, x, y, this.R); this._new(); }
  zoom(n) { const z = Math.max(0, Math.min(2, this.z + n)); if (z === this.z) return; this.z = z; this.ui.pick(); this._new(); }
  home() { this.ui.pick(); this.c = this.d.you.dir.slice(); this.n = north(this.c); this._new(); }
  stars() { const f = this.d.onStars; this.ui.close(); f?.(); }
  go() { this.ui.pick(); if (this.near === 'course') this.d.onClear?.(); else this.d.onGo?.(this.c.slice()); this.ui.close(); }
  _new() { this.stale = true; this.drawn = -1; this._info(); }
  _info() {
    const { d } = this, T = d.terra, o = T.sample(this.c[0], this.c[1], this.c[2]), wet = T.sea !== null && o.alt < T.sea, k = rocky(o, d.world.kind), px = this.span / this.S; let best = null, bd = 6; for (const m of this._marks()) { const [x, y] = place(m.dir, this.c, this.n, this.R), l = Math.hypot(x, y) / px; if (l < bd) { bd = l; best = m.kind; } } this.near = best;
    this.what.textContent = best && best !== 'you' ? NAMES[best] : wet ? 'Sea' : k === null ? 'Open ground' : o.mount > 0.3 || o.high > 0.5 ? 'Mountains' : o.high > 0.22 ? 'Hills' : 'Plains'; this.rock.textContent = wet || k === null ? '' : `Rock and metal: ${k > 0.55 ? 'a lot' : k > 0.15 ? 'some' : 'little'}`; const m = Math.acos(Math.max(-1, Math.min(1, dot(this.c, d.you.dir)))) * this.R; this.dist.textContent = m < 60 ? 'You are here' : `${far(m)} away`; this.goB._w.textContent = best === 'course' ? 'clear course' : d.go;
  }
  _marks() { const d = this.d; return [...d.marks, ...(d.course ? [{ dir: d.course, kind: 'course' }] : []), { dir: d.ship, kind: 'ship' }, { dir: d.you.dir, kind: 'you', heading: d.you.heading }]; }
  _sign(P, kind, x, y, a = 0) {
    if (kind === 'you') { const s = Math.sin(a), c = -Math.cos(a), at = (f, r) => [x + 0.5 + s * f + c * r, y + 0.5 + c * f - s * r]; for (const [col, q] of [[VOID, 1.3], [WARM, 0]]) for (let f = -3 - q; f <= 4 + q; f += 0.4) { const w = (4 + q - f) * 0.42; for (let r = -w; r <= w; r += 0.4) { if (f < -1.4 && Math.abs(r) < 1 && !q) continue; const [X, Y] = at(f, r); P.set(X, Y, col); } } return; }
    const A = kind === 'ship' ? SHIP : kind === 'ruin' ? RUIN : kind === 'machine' ? MACHINE : kind === 'course' ? ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'] : MARK, c = kind === 'ship' ? PALE : kind === 'course' || kind === 'machine' ? WARM : MINT, w = A[0].length, h = A.length, X = x - (w >> 1), Y = y - (h >> 1); for (const [on, i0] of [[true, 0], [false, 0]]) for (let j = 0; j < h; j++) for (let i = i0; i < w; i++) if (A[j][i] === '#') { if (on) for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) P.set(X + i + p, Y + j + q, VOID, 0.85); else P.set(X + i, Y + j, c); }
  }
  // a rough one at once, then the real one; whoever moves on in between is given the next
  _ask(size) { this.busy = true; const c = this.c.slice(), n = this.n.slice(), span = this.span, job = ++JOB; ask({ world: this.d.world, job, c, n, span, size }, (m) => { this.busy = false; if (this.gone || !m || m.job !== job) return; const cv = document.createElement('canvas'); cv.width = cv.height = m.size; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(m.rgb.buffer), m.size, m.size), 0, 0); this.img = { cv, c, n, span, size }; this.drawn = -1; }); }
  update(dt, t) {
    this.t += dt; const S = this.S; if (!this.busy) { if (this.stale) { this.stale = false; this._ask(S >> 2); } else if (this.img && this.img.size < S) this._ask(this.img.size * 2); } const f = Math.floor(this.t * 5); if (f === this.drawn) return; this.drawn = f; const g = this.cv.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#07080c'; g.fillRect(0, 0, S, S);
    if (this.img) { const [x, y] = place(this.img.c, this.c, this.n, this.R), k = S / this.span, w = Math.round(this.img.span * k); g.drawImage(this.img.cv, Math.round(S / 2 + x * k - w / 2), Math.round(S / 2 - y * k - w / 2), w, w); }
    const P = this.P.clear(), px = this.span / S; for (const m of this._marks()) { const [x, y, a] = place(m.dir, this.c, this.n, this.R); if (a > 1.55) continue; const X = Math.round(S / 2 + x / px), Y = Math.round(S / 2 - y / px); if (X < 4 || Y < 4 || X > S - 5 || Y > S - 5) { if (m.kind === 'ship' || m.kind === 'you') { const l = Math.max(Math.abs(x), Math.abs(y)) || 1, q = S / 2 - 7; this._sign(P, m.kind, Math.round(S / 2 + x / l * q), Math.round(S / 2 - y / l * q), m.kind === 'you' ? Math.atan2(x, y) : 0); } continue; } this._sign(P, m.kind, X, Y, m.kind === 'you' ? this._turn(m) : 0); }
    const h = S >> 1, on = this.ui.calm || f % 5 < 4; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 8; i < 13; i++) { P.set(h + x * i + (y ? 1 : 0), h + y * i + (x ? 1 : 0), VOID, 0.6); P.set(h + x * i, h + y * i, PALE, on ? 1 : 0.6); } P.into(this.top); void t;
  }
  // the way one looks, on this map: a little step that way, put on it
  _turn(m) { const a = m.heading, n0 = north(m.dir), [d] = move(m.dir, n0, Math.sin(a) * 50, Math.cos(a) * 50, this.R), p = place(m.dir, this.c, this.n, this.R), q = place(d, this.c, this.n, this.R); return Math.atan2(q[0] - p[0], q[1] - p[1]); }
}
export function north(u) { const t = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], e = norm(cross(t, u)); return cross(u, e); }          // the same as planet._axes, so that it agrees with the compass
