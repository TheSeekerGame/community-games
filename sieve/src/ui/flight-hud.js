// The instruments of flight, thin lines on one canvas over the picture. Two halves:
//   read(g, F, dt)      the game, once a frame, in numbers: where the nose and the way she goes lie before the eye, how she stands to the
//                       horizon, throttle, height, what she is doing. Into F, which is ui.set({ flight: F }) (face.js _flying). Allocates nothing
//   new FlightHud(hud)  .update(dt, t, F|null, calm)   draws F
// F: full (0 in the cockpit, which has dials of its own; 1 through the glass and from outside), air (0 open space .. 1 beside a world),
//   n (the nose) c (level, ahead of it) up side p (the way she goes): directions as the eye has them; tan aspect: the eye's own angles,
//   roll pitch heading (radians), set throttle boost, rate (m/s up), low, state, k, at (seconds since another view), views (0..1, are they named now), view, bearing (of a course on the map) or null
// target and mark have px py (where hud.js put them, interface pixels) and r (how large it looks, a part of half the height)
import * as THREE from '../three.js';
import { FINE, css, canvas } from './pix.js';
import { fade } from './signs.js';
import { far, pace, drift } from './text.js';
import { clamp, damp, smooth } from '../core/math.js';

const TAU = Math.PI * 2, V = () => new THREE.Vector3(), Q = new THREE.Quaternion(), Y = V(), E = V(), N = V(), D = V(), fwd = V(), side = V(), up = V(), level = V(), was = V();
const START = 8;                                               // seconds the views are named for when one begins to fly
export const NAMES = [['in', 'Cockpit'], ['glass', 'See-through'], ['out', 'Outside']];
const DOING = { landing: 'Landing', lifting: 'Lifting off', landed: 'Landed', guided: 'Arriving' };

export function read(g, F, dt) {
  const f = g.flight, D_ = g.deep, cam = g.pipe.camera, b = g.body; if (!F.n) { F.n = V(); F.c = V(); F.up = V(); F.side = V(); F.p = V(); F.lowT = 0; F.view = g.view; F.seen = -9; }
  Q.copy(cam.quaternion).invert(); up.copy(f.up); if (up.lengthSq() < 0.5) up.set(0, 1, 0); fwd.set(0, 0, 1).applyQuaternion(f.q); const rise = clamp(fwd.dot(up), -1, 1);
  level.copy(fwd).addScaledVector(up, -rise); if (level.lengthSq() < 1e-3) level.copy(was).addScaledVector(up, -was.dot(up)); if (level.lengthSq() < 1e-6) level.set(0, 0, 1); level.normalize(); was.copy(level); side.crossVectors(level, up);      // to the right
  F.pitch = Math.asin(rise); D.set(-1, 0, 0).applyQuaternion(f.q); const right = -D.dot(up); D.set(0, 1, 0).applyQuaternion(f.q); F.roll = Math.atan2(right, D.dot(up)) + (f.bank || 0);
  if (b) { Y.copy(up); E.set(...(Math.abs(Y.y) < 0.9 ? NORTH : EAST)).cross(Y).normalize(); N.crossVectors(Y, E); F.heading = Math.atan2(level.dot(E), level.dot(N)); const d = g.course?.map && g.course.dir; if (d) { D.set(d[0], d[1], d[2]); F.bearing = Math.atan2(D.dot(E), D.dot(N)); } else F.bearing = null; } else F.bearing = null;
  F.n.copy(fwd).applyQuaternion(Q); F.c.copy(level).applyQuaternion(Q); F.up.copy(up).applyQuaternion(Q); F.side.copy(side).applyQuaternion(Q); F.tan = Math.tan(cam.fov * Math.PI / 360); F.aspect = cam.aspect;
  const s = f.vel.length(); F.moving = !D_.on && f.state === 'fly' && s > 2.5; if (F.moving) F.p.copy(f.vel).divideScalar(s).applyQuaternion(Q);
  F.throttle = clamp(f.throttle, 0, 1); F.set = clamp(f.set ?? f.throttle, 0, 1); F.boost = f.boost || 0; F.rate = b && !f.landed ? f.vel.dot(f.up) : 0; F.air = b ? 1 - smooth(0.35, 1.1, f.h / b.world.radius) : 0; F.full = g.view === 'in' ? 0 : 1; F.opening = !!g.first?.on; F.looking = !!g.looking;
  const down = !!(f.course && g.course?.dir && !g.course.map); if (f.state === 'fly' && b && !down && F.rate < -4 && f.h < 400 && f.h / -F.rate < 3.5) F.lowT = 0.7; else F.lowT = Math.max(0, F.lowT - dt); F.low = F.lowT > 0;
  F.state = f.state; F.k = f.k; F.does = DOING[f.state] || (down ? 'Going down to land' : f.course || g.auto || g.course ? 'Autopilot' : '');
  const go = (f.state === 'fly' || f.state === 'guided') && !F.opening; if (go && (!F.went || g.t - F.last > 0.5)) F.begun = g.t; F.went = go; F.last = g.t;      // she has just been taken up, or the helm has
  if (g.view !== F.view) { F.view = g.view; F.seen = g.t; F.begun = -99; } F.at = g.t - Math.max(F.seen, g.viewAt || -9); { const n = g.t - (F.begun ?? -99); F.views = Math.max(1 - smooth(1.9, 2.4, F.at), smooth(0.3, 0.8, n) * (1 - smooth(START - 0.6, START, n))); }
  // how large the target looks, and when one is there at this pace
  const T = F.target; if (T) { const o = T.b; T.r = o ? Math.tan(Math.min(1.2, Math.asin(Math.min(0.95, o.world.radius / (o._d + o.world.radius))))) / F.tan : 0; if (!T.eta) { if (T.far) T.eta = D_.on && D_.speed > 0.05 && F.throttle > 0.02 && F.toward ? T.dist / D_.speed : 0; else if (o && s > 5) { const p = g.inFrame(o.pos), x = p[0] - f.pos[0], y = p[1] - f.pos[1], z = p[2] - f.pos[2], to = (x * f.vel.x + y * f.vel.y + z * f.vel.z) / (Math.hypot(x, y, z) || 1); T.eta = to > s * 0.5 ? T.dist / to : 0; } if (T.eta > 5400) T.eta = 0; } }
  return F;
}
const NORTH = [0, 1, 0], EAST = [1, 0, 0];

const INKS = { pale: [[240, 242, 232], [18, 22, 29]], soft: [[194, 201, 201], [40, 48, 58]], warm: [[255, 184, 119], [138, 66, 14]], bad: [[240, 120, 96], [158, 36, 22]] }, UNDER = [[7, 8, 12], [240, 244, 245]], POINT = ['N', '', '', '45', '', '', 'E', '', '', '135', '', '', 'S', '', '', '225', '', '', 'W', '', '', '315', '', ''];
export class FlightHud {
  constructor(hud) { this.hud = hud; this.cv = canvas(4); this.cv.className = 'instruments'; hud.root.prepend(this.cv); this.g = this.cv.getContext('2d'); this.s = new Float32Array(1600); this.n = 0; this.full = 0; this.air = 0; this.v = ''; this.ink = [0, 0, 0, 0]; this.x = this.y = 0; this.ta = this.tb = this.tu = this.tw = ''; }
  _size() {
    const ui = this.hud.ui, k = FINE.on ? FINE.k : 1, v = `${ui.W}|${ui.H}|${k}|${FINE.v}|${ui.touchscreen}`; if (v === this.v) return; this.v = v; const W = this.W = ui.W, H = this.H = ui.H, tall = this.tall = ui.tall, glass = ui.touchscreen; this.k = k;
    this.cv.width = W * k; this.cv.height = H * k; this.cv.style.width = `${W * ui.u}px`; this.cv.style.height = `${H * ui.u}px`; this.cv.style.imageRendering = FINE.on ? '' : 'pixelated'; this.lit = -1;
    this.cx = W / 2; this.cy = Math.round(H * (glass ? 0.4 : 0.5)); this.my = H / 2; this.hh = Math.round(Math.min(46, H * 0.13)); this.R = Math.round(tall ? W / 2 - 34 : clamp(W * 0.27, 120, glass ? 150 : 180)); this.top = tall ? 100 : 11; this.sw = tall ? 132 : Math.round(H * 0.12) + 24; this.arc = this.my - 82 > this.sw + 8 ? 82 : 0;
    // the picture's own edges, a hair apart from the interface's
    this.vw = innerWidth / ui.u; this.vh = innerHeight / ui.u; this.vx = (ui.left || 0) / ui.u;
  }
  // a direction the eye has -> this.x this.y; false behind it
  _to(x, y, z) { if (z > -0.04) return false; const F = this.F; this.x = (x / -z / (F.tan * F.aspect) * 0.5 + 0.5) * this.vw - this.vx; this.y = (0.5 - y / -z / F.tan * 0.5) * this.vh; return true; }
  seg(a, b, c, d) { if (this.n > 1590) return; const s = this.s; s[this.n++] = a; s[this.n++] = b; s[this.n++] = c; s[this.n++] = d; }
  round(x, y, r, a0 = 0, a1 = TAU) { const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * Math.sqrt(r) * 1.7)); let px = x + Math.cos(a0) * r, py = y + Math.sin(a0) * r; for (let i = 1; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, qx = x + Math.cos(a) * r, qy = y + Math.sin(a) * r; this.seg(px, py, qx, qy); px = qx; py = qy; } }
  // what has been laid out so far, in one stroke over its own shadow
  draw(name, a = 1, z = 1, w = 0.9) {
    const g = this.g, s = this.s, n = this.n, i = this.ink[z]; this.n = 0; if (a < 0.02 || !n) return; const c = INKS[name][i], u = UNDER[i];
    if (FINE.on) { g.beginPath(); for (let j = 0; j < n; j += 4) { g.moveTo(s[j], s[j + 1]); g.lineTo(s[j + 2], s[j + 3]); } g.lineWidth = w + 1.5; g.strokeStyle = css(u, a * 0.38); g.stroke(); g.lineWidth = w; g.strokeStyle = css(c, a); g.stroke(); return; }
    for (let q = 0; q < 2; q++) { g.fillStyle = q ? css(c, a) : css(u, a * 0.6); for (let j = 0; j < n; j += 4) { const x = s[j], y = s[j + 1], dx = s[j + 2] - x, dy = s[j + 3] - y, m = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy)))); if (m > 900) continue; for (let e = 0; e <= m; e++) g.fillRect(Math.floor(x + dx * e / m), Math.floor(y + dy * e / m) + 1 - q, 1, 1); } }
  }
  text(s, x, y, size, name, a = 1, z = 1, al = 'left') {
    if (!s || a < 0.02) return; const g = this.g, i = this.ink[z]; g.textAlign = al; g.textBaseline = 'alphabetic'; g.font = FINE.on ? FINE.font(size) : "10px 'Seeker Pixel'"; if (!FINE.on) { x = Math.round(x); y = Math.round(y); if (al === 'center') x = Math.floor(x - g.measureText(s).width / 2), g.textAlign = 'left'; }
    if (FINE.on) { g.lineJoin = 'round'; g.lineWidth = 1.7; g.strokeStyle = css(UNDER[i], a * 0.5); g.strokeText(s, x, y); } else { g.fillStyle = css(UNDER[i], a * 0.8); g.fillText(s, x, y + 1); g.fillText(s, x + 1, y); } g.fillStyle = css(INKS[name][i], a); g.fillText(s, x, y);
  }
  // pale or ink, for each place by what is behind it: 0 left, 1 middle, 2 right, 3 top
  _pens(bright) {
    const L = this.hud.light; if (L.fresh === this.lit && bright === this.br) return; this.lit = L.fresh; this.br = bright; const { W, H, cx, cy, R } = this, at = (i, a, b, y) => { const q = bright !== undefined ? bright : L.at(a / W, b / W, y / H); this.ink[i] = q > (this.ink[i] ? 0.62 : 0.7) ? 1 : 0; };
    at(0, cx - R - 50, cx - R + 10, cy); at(1, cx - 60, cx + 60, this.my); at(2, cx + R - 10, cx + R + 50, cy); at(3, cx - 80, cx + 80, this.top + 8);
  }
  // does something at x, y with so wide a name lie on the instruments?
  over(x, y, w = 60) { if (!this.cv._on || !this.F) return false; const { cx, cy, R, hh } = this; if (y < cy - hh - 14 || y > cy + hh + 30) return false; return (x < cx - R + 8 && x + w > cx - R - 52) || (x < cx + R + 52 && x + w > cx + R - 8); }

  update(dt, t, F, calm) {
    fade(this.cv, !!F); if (!F || !F.n) { this.F = null; return; } this._size(); this.F = F; this._pens(this.hud.ui.state.bright); const g = this.g, { W, H, cx, cy, R, hh, tall } = this; this.full = damp(this.full, F.full, 7, dt || 0.016); this.air = damp(this.air, F.air, 3, dt || 0.016);
    g.setTransform(this.k, 0, 0, this.k, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'butt'; this.n = 0; const flying = F.state === 'fly' || F.state === 'guided', free = F.state === 'fly' && !F.opening;
    if (F.state !== 'landed') { this._speed(F, t, calm); if (F.height !== null && F.height !== undefined) this._height(F, t, calm); }
    if (flying && !F.opening) { if (this.air > 0.02) this._ladder(F); if (this.full * this.air > 0.02) this._tape(F); if (this.arc && this.full > 0.02 && !this.hud.as) this._roll(F); }
    if (free) this._nose(F); this._target(F.target, 1); this._target(F.mark, F.mark?.lock ? 0.9 : 0.65); this._doing(F, t, calm); if (F.views > 0.02) this._views(F, F.views);
  }
  _nose(F) {
    const n = F.n; if (this._to(n.x, n.y, n.z)) { const x = this.x, y = this.y; this.seg(x - 9, y, x - 4, y); this.seg(x + 4, y, x + 9, y); this.seg(x, y + 4, x, y + 7); this.seg(x - 0.6, y, x + 0.6, y); this.draw('pale', 0.95, 1, 1.1); }
    const p = F.p; if (F.moving && this._to(p.x, p.y, p.z) && this.x > 8 && this.y > 8 && this.x < this.W - 8 && this.y < this.H - 8) { const x = this.x, y = this.y; this.round(x, y, 3.6); this.seg(x - 9, y, x - 3.6, y); this.seg(x + 3.6, y, x + 9, y); this.seg(x, y - 3.6, x, y - 7.5); this.draw('warm', 0.9, 1); }
  }
  _ladder(F) {
    const { c, up: u, side: s, n } = F, px = this.vh / 2 / F.tan, reach = Math.min(this.R - 20, this.H * 0.27, this.arc ? 78 : 99), full = this.full; if (!this._to(n.x, n.y, n.z)) return; const nx = this.x, ny = this.y; if (Math.abs(nx - this.cx) > 45) return; const at = (p, k) => { const a = Math.cos(p), b = Math.sin(p); k /= px; return this._to(c.x * a + u.x * b + s.x * k, c.y * a + u.y * b + s.y * k, c.z * a + u.z * b + s.z * k); };
    for (let d = -80; d <= 80; d += 10) {
      if (d && full < 0.02) continue; const p = d * Math.PI / 180; if (Math.abs(p - F.pitch) > 0.5 || !at(p, 0)) continue; const off = Math.hypot(this.x - nx, this.y - ny), a = this.air * (1 - smooth(0.6, 1, off / (d ? reach : reach * 1.5))) * (d ? 0.6 * full : 0.5 + 0.35 * full); if (a < 0.03) continue; const in_ = d ? 36 : full > 0.5 ? 26 : 40, out = d ? 60 : full > 0.5 ? this.R - 24 : 66;
      for (const q of SIDES) {
        if (!at(p, in_ * q)) continue; const ax = this.x, ay = this.y; if (!at(p, out * q)) continue; const bx = this.x, by = this.y; if (d < 0) for (let i = 0; i < 4; i++) { const m = i / 4, e = m + 0.16; this.seg(ax + (bx - ax) * m, ay + (by - ay) * m, ax + (bx - ax) * e, ay + (by - ay) * e); } else this.seg(ax, ay, bx, by);
        if (d) { const l = Math.hypot(bx - ax, by - ay) || 1, tx = -(by - ay) / l * q, ty = (bx - ax) / l * q, z = d > 0 ? 3.5 : -3.5; this.seg(ax, ay, ax + tx * z, ay + ty * z); if (q > 0 && d % 20 === 0) this.text(TENS[Math.abs(d) / 10], bx + (bx - ax) / l * 8, by + (by - ay) / l * 8 + 2.6, 7.5, 'soft', a, 1, 'center'); }
      } this.draw('pale', a, 1, d ? 0.7 : 0.9);
    }
  }
  _tape(F) {
    const { cx, top: y } = this, w = this.tall ? 72 : 88, a = this.full * this.air, deg = F.heading * 180 / Math.PI, per = 1.25; for (let q = 0; q < 2; q++) for (let i = 0; i < 24; i++) { let d = i * 15 - deg; d -= Math.round(d / 360) * 360; const x = d * per; if (Math.abs(x) > w) continue; const e = a * (1 - smooth(0.55, 1, Math.abs(x) / w)), big = i % 6 === 0, name = POINT[i]; if (!q) { this.seg(cx + x, y + 11, cx + x, y + (name ? 15 : 13)); this.draw('pale', e * 0.8, 3, 0.8); } else if (name) this.text(name, cx + x, y + 8, big ? 9.5 : 7.5, big ? 'pale' : 'soft', e, 3, 'center'); }
    this.seg(cx, y + 18, cx - 2.6, y + 21.5); this.seg(cx, y + 18, cx + 2.6, y + 21.5); this.draw('warm', a, 3, 1);
    if (F.bearing !== null) { let d = (F.bearing - F.heading) * 180 / Math.PI; d -= Math.round(d / 360) * 360; const x = cx + clamp(d * per, -w, w); this.seg(x, y + 10, x - 3, y + 14); this.seg(x - 3, y + 14, x, y + 18); this.seg(x, y + 18, x + 3, y + 14); this.seg(x + 3, y + 14, x, y + 10); this.draw('warm', a, 3, 1); }
  }
  _roll(F) {
    const { cx, my: cy, arc: r } = this, a = this.full * (0.4 + 0.25 * this.air); for (let i = -2; i <= 2; i++) { const q = i * Math.PI / 6 - Math.PI / 2, c = Math.cos(q), s = Math.sin(q), l = i ? 3 : 5; this.seg(cx + c * r, cy + s * r, cx + c * (r + l), cy + s * (r + l)); } this.draw('pale', a, 1, 0.8);
    const q = clamp(Math.atan2(Math.sin(F.roll), Math.cos(F.roll)), -1.3, 1.3) - Math.PI / 2, c = Math.cos(q), s = Math.sin(q), x = cx + c * (r - 2), y = cy + s * (r - 2); this.seg(x, y, x - c * 4.5 - s * 2.8, y - s * 4.5 + c * 2.8); this.seg(x, y, x - c * 4.5 + s * 2.8, y - s * 4.5 - c * 2.8); this.draw('warm', a + 0.25, 1, 1);
  }
  _split(s, side) { const i = s.indexOf(' '); if (i < 0) { this[side + 'n'] = s; this[side + 'u'] = ''; } else { this[side + 'n'] = s.slice(0, i); this[side + 'u'] = s.slice(i + 1); } }
  _speed(F, t, calm) {
    const { cx, cy, R, hh, tall } = this, x = Math.round(cx - R), y0 = cy + hh, h = hh * 2, on = F.boost > 0.15, top = y0 - h; this.seg(x, y0, x, top); for (let i = 0; i <= 4; i++) this.seg(x - (i % 4 ? 2 : 4), y0 - h * i / 4, x, y0 - h * i / 4); this.draw('pale', 0.6, 0, 0.8);
    const f = F.throttle * h; if (f > 0.5) { for (let i = 0; i < 3; i++) this.seg(x + 2.4 + i, y0, x + 2.4 + i, y0 - f); this.draw(on ? 'warm' : 'pale', on ? 1 : 0.85, 0, 1.05); }
    if (!F.does || F.does === 'Lifting off') { const s = y0 - F.set * h; this.seg(x + 7.5, s, x + 11.5, s - 2.6); this.seg(x + 7.5, s, x + 11.5, s + 2.6); this.seg(x + 11.5, s - 2.6, x + 11.5, s + 2.6); this.draw('warm', 0.95, 0, 0.9); }
    if (on) { const m = calm ? 0 : (t * 2.2) % 1; for (let i = 0; i < 3; i++) { const y = top - 3 - i * 3.6 - (calm ? 0 : m * 3.6), a = F.boost * (1 - (i + m) / 3); this.seg(x + 0.5, y, x + 3.5, y - 2.6); this.seg(x + 3.5, y - 2.6, x + 6.5, y); this.draw('warm', a, 0, 1); } }
    const s = F.deep ? drift(F.speed || 0) : pace(F.speed || 0); if (s !== this.ss) { this.ss = s; this._split(s, 's'); } if (tall) { this.text(this.sn, 12, y0 + 15, 13, 'pale', 1, 0); this.text(this.su, 12, y0 + 26, 8.5, 'soft', 0.95, 0); } else { this.text(this.sn, x - 9, cy + 3, 14, 'pale', 1, 0, 'right'); this.text(this.su, x - 9, cy + 14, 8.5, 'soft', 0.95, 0, 'right'); }
    if (on && !tall) this.text('boost', x - 9, cy - 13, 8.5, 'warm', F.boost, 0, 'right');
  }
  _height(F, t, calm) {
    const { cx, cy, R, hh, tall, W } = this, x = Math.round(cx + R), low = F.low, c = low ? 'bad' : 'pale'; this.seg(x, cy + hh, x, cy - hh); this.seg(x, cy, x + 4, cy); for (let i = 1; i < 4; i++) { const y = STEP[i - 1] * hh; this.seg(x, cy - y, x + 2, cy - y); this.seg(x, cy + y, x + 2, cy + y); } this.draw(c, 0.6, 2, 0.8);
    // how fast up or down, near nothing the finest: 1, 10, 100 m/s are the three marks
    const v = F.rate, k = Math.sign(v) * clamp(Math.log10(1 + Math.abs(v)) / 2.3, 0, 1), y = cy - k * hh; if (Math.abs(y - cy) > 0.8) { for (let i = 0; i < 2; i++) this.seg(x - 2.4 - i, cy, x - 2.4 - i, y); this.draw(low ? 'bad' : 'warm', 0.9, 2, 1.05); const d = Math.sign(k) * 3; this.seg(x - 6, y + d, x - 2.9, y); this.seg(x + 0.2, y + d, x - 2.9, y); this.draw(low ? 'bad' : 'warm', 1, 2, 1); }
    const s = far(Math.max(0, F.height)); if (s !== this.hs) { this.hs = s; this._split(s, 'h'); this.hu = this.hu + ' above'; } const r = Math.round(v), q = Math.abs(v) < 1 || F.state === 'guided' ? '' : r === this.rr ? this.rs : (this.rr = r, this.rs = `${v > 0 ? 'up' : 'down'} ${pace(Math.abs(v))}`);
    if (tall) { const e = W - 12, b = cy + hh; this.text(this.hn, e, b + 15, 13, c, 1, 2, 'right'); this.text(this.hu, e, b + 26, 8.5, 'soft', 0.95, 2, 'right'); this.text(q, e, b + 37, 8.5, low ? 'bad' : 'soft', 0.95, 2, 'right'); } else { this.text(this.hn, x + 9, cy + 3, 14, c, 1, 2); this.text(this.hu, x + 9, cy + 14, 8.5, 'soft', 0.95, 2); this.text(q, x + 9, cy - 13, 8.5, low ? 'bad' : 'soft', 0.95, 2); }
  }
  _target(o, a) {
    if (!o || o.px === undefined) return; const x = o.px, y = o.py, z = x < this.W / 3 ? 0 : x > this.W * 2 / 3 ? 2 : 1, c = o.on ? 'warm' : 'pale';
    if (o.off) { const dx = x - this.cx, dy = y - this.cy, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l; for (let i = 0; i < 2; i++) { const e = 4 - i * 4.5, w = 4.5; this.seg(x + ux * e, y + uy * e, x + ux * (e - w) - uy * w, y + uy * (e - w) + ux * w); this.seg(x + ux * e, y + uy * e, x + ux * (e - w) + uy * w, y + uy * (e - w) - ux * w); this.draw(c, a * (i ? 0.5 : 1), z, 1.1); } return; }
    if (a < 1 && !o.lock) { this.seg(x, y - 5, x + 5, y); this.seg(x + 5, y, x, y + 5); this.seg(x, y + 5, x - 5, y); this.seg(x - 5, y, x, y - 5); this.draw(c, a, z, 0.9); return; }
    if (o.wide) return; const h = o.half, l = Math.min(7, h * 0.5); for (const i of SIDES) for (const j of SIDES) { this.seg(x + i * h, y + j * h, x + i * (h - l), y + j * h); this.seg(x + i * h, y + j * h, x + i * h, y + j * (h - l)); } this.draw(c, a * (o.lock || o.on ? 1 : 0.6), z, 1.1);
    if (o.lock) { for (const i of SIDES) { this.seg(x + i * h, y - 2.2, x + i * h, y + 2.2); this.seg(x + i * h, y, x + i * (h + 5), y); this.seg(x - 2.2, y + i * h, x + 2.2, y + i * h); this.seg(x, y + i * h, x, y + i * (h + 5)); } this.draw(c, a, z, 1.1); }      // held: a line on each side too, so that it is told by its shape
  }
  _doing(F, t, calm) {
    const { cx } = this, y = this.my + (F.view === 'out' ? -22 : 31); if (F.low) { const a = calm ? 1 : 0.55 + 0.45 * Math.cos(t * 9); this.text('Ground close', cx, y, 11, 'bad', a, 1, 'center'); for (const s of SIDES) { this.seg(cx + s * 40, y - 7, cx + s * 44, y - 3.5); this.seg(cx + s * 44, y - 3.5, cx + s * 40, y); } this.draw('bad', a, 1, 1.1); return; }
    if (!F.does || F.opening) return; this.text(F.does, cx, y, 10, 'warm', 1, 1, 'center'); if (F.state === 'landing' || F.state === 'lifting') { this.seg(cx - 30, y + 6, cx + 30, y + 6); this.draw('pale', 0.35, 1, 0.8); this.seg(cx - 30, y + 6, cx - 30 + 60 * F.k, y + 6); this.draw('warm', 1, 1, 1.3); }
    else if (F.state !== 'landed') for (const s of SIDES) { const x = cx + s * (F.does.length * 2.7 + 9); this.seg(x - 2, y - 5.5, x, y - 3.5); this.seg(x, y - 3.5, x - 2, y - 1.5); this.draw('warm', 0.8, 1, 1); }
  }
  _views(F, a) {
    const { cx, sw: y } = this, g = this.g, keys = !this.hud.ui.touchscreen; if (this.tv !== this.v) { this.tv = this.v; g.font = FINE.on ? FINE.font(9) : "10px 'Seeker Pixel'"; this.vwide = NAMES.map((n) => Math.ceil(g.measureText(n[1]).width)); }
    const w = this.vwide, d = keys ? 11 : 0, gap = 16; let x = Math.round(cx - (w[0] + w[1] + w[2] + 3 * d + 2 * gap + (keys ? 48 : 0)) / 2); for (let i = 0; i < 3; i++) { const on = NAMES[i][0] === F.view; if (keys) this.text(TENTH[i], x, y, 9, on ? 'warm' : 'soft', a * (on ? 1 : 0.7), 3); this.text(NAMES[i][1], x + d, y, 9, on ? 'pale' : 'soft', a * (on ? 1 : 0.7), 3); if (on) { this.seg(x, y + 4.5, x + d + w[i], y + 4.5); this.draw('warm', a, 3, 1); } x += d + w[i] + gap; } if (keys) { this.text('V', x, y, 9, 'warm', a, 3); this.text('next', x + 11, y, 9, 'soft', a * 0.7, 3); }
  }
}
const SIDES = [-1, 1], TENS = ['0', '10', '20', '30', '40', '50', '60', '70', '80'], TENTH = ['1', '2', '3'], STEP = [0.13, 0.45, 0.87];
