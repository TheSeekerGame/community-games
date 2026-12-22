// The still: a coffee siphon, drawn. What is chosen falls into the upper glass, floats there and
// gives off its colour; what it makes gathers in the lower one, over a small flame.
import { Pix, bayer, ramp, pick, srgb, canvas } from './pix.js';
import { TINT } from '../essence/tones.js';
import { blend, mix, hex } from '../core/color.js';
import { clamp, damp } from '../core/math.js';
import { hash2, unit } from '../core/hash.js';

const W = 121, H = 188, CX = 56, G = [186, 204, 212], COFFEE = hex('#22120C');
export const colourOf = (chord) => blend(TINT, chord.map((v) => v * v + 0.0001));
const upper = (y) => (y < 12 ? 0 : y < 66 ? 27 : y < 89 ? Math.max(4, 27 * Math.sqrt(Math.max(0, 1 - ((y - 66) / 24) ** 2))) : 0), lower = (y) => { const d = y - 132; return Math.abs(d) >= 33 ? 0 : Math.sqrt(1089 - d * d); };

export class Siphon {
  constructor(parent, calm = false) { this.cv = canvas(W, H); this.cv.classList.add('siphon'); this.cv.setAttribute('aria-hidden', 'true'); parent.append(this.cv); this.g = this.cv.getContext('2d'); this.back = new Pix(W, H); this.front = new Pix(W, H); this.off = document.createElement('canvas'); this.things = []; this.bits = []; this.calm = calm; this.water = null; this.surf = 44; this.up = ramp(hex('#8FA6AE')); this.down = ramp(COFFEE, { lo: 0.6, hi: 0.35 }); this.t = 0; this.drip = 0; this.wob = 0; }
  // things: [{ uid, icon, chord }], in order; water: a chord or null; result: the brew's chord, or null for plain coffee
  set(things, water, result) {
    const keep = this.things.filter((q) => !q.gone); things.forEach((n, i) => { let q = keep.find((k) => k.uid === n.uid); if (!q) { q = { uid: n.uid, icon: n.icon, x: CX - 12 + (i - 1) * 9, y: -26 - i * 4, v: 30, col: ramp(colourOf(n.chord)), ph: unit(hash2(n.uid, 3)) * 6, in: false }; this.things.push(q); } q.i = i; }); for (const q of this.things) if (!things.some((n) => n.uid === q.uid)) q.gone = q.gone || 0.001;
    this.n = things.length; this.want = mix(hex('#8FA6AE'), water ? colourOf(water) : hex('#8FA6AE'), 0.55); if (things.length) this.want = mix(this.want, colourOf(result), 0.35 + things.length * 0.12); this.cu = this.cu || this.want; const c = things.length ? mix(colourOf(result), COFFEE, 0.3) : COFFEE; this.cd = this.cd || c; this.wd = c;
  }
  update(dt, t) {
    this.t = t; dt = Math.min(dt, 0.05); this.cu = mix(this.cu, this.want, 1 - Math.exp(-1.6 * dt)); this.cd = mix(this.cd, this.wd, 1 - Math.exp(-0.9 * dt)); this.surf = damp(this.surf, 48 - (this.n || 0) * 6, 3, dt); this.wob = damp(this.wob, 0, 1.6, dt);
    for (const q of this.things) {
      if (q.gone) { q.gone += dt * 2.2; q.y -= dt * 60; continue; } const rest = this.surf - 2 + (q.i === 0 ? 14 : q.i === 1 ? 3 : -7); if (!q.in) { q.v += 420 * dt; q.y += q.v * dt; if (q.y + 14 > this.surf) { q.in = true; this.wob = 1; for (let i = 0; i < 9; i++) this.bits.push({ x: q.x + 12 + (Math.random() - 0.5) * 14, y: this.surf, vx: (Math.random() - 0.5) * 34, vy: -40 - Math.random() * 45, c: this.up2?.[4] || G, air: 1, life: 1 }); q.v *= 0.32; } } else { q.v += (rest - q.y) * 26 * dt; q.v *= Math.exp(-3.4 * dt); q.y += q.v * dt; if (Math.random() < dt * 9) this.bits.push({ x: q.x + 6 + Math.random() * 12, y: q.y + 8 + Math.random() * 10, vx: 0, vy: 3 + Math.random() * 5, c: q.col[2 + (Math.random() * 3 | 0)], air: 0, life: 1, ph: Math.random() * 6 }); }
    }
    this.things = this.things.filter((q) => !(q.gone > 1)); for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; if (b.air) { b.vy += 300 * dt; if (b.y > this.surf && b.vy > 0) b.life = 0; } else { b.vx = Math.sin(t * 0.9 + b.ph + b.y * 0.06) * 9; b.life -= dt * 0.24; const h = upper(b.y) - 2; if (h <= 0 || b.y > 86) b.life = 0; else b.x = clamp(b.x, CX - h, CX + h); } } this.bits = this.bits.filter((b) => b.life > 0).slice(-150); this.drip = (this.drip + dt * (this.n ? 1.05 : 0.6)) % 1; this.draw();
  }
  draw() {
    const t = this.t, B = this.back.clear(), F = this.front.clear(), U = this.up2 = ramp(this.cu, { lo: 0.72 }), D = ramp(this.cd, { lo: 0.72, hi: 0.45 }), K = [[14, 16, 21], [27, 31, 37], [43, 49, 57], [79, 93, 115]], wave = (x) => (this.calm ? 0 : Math.sin(x * 0.42 + t * 7) * this.wob * 2.2);
    for (let y = 16; y < 183; y++) for (let x = 100; x < 103; x++) B.set(x, y, x === 100 ? K[3] : K[1]); for (let x = 12; x < 108; x++) for (let y = 183; y < 187; y++) B.set(x, y, y === 183 ? K[3] : K[y < 185 ? 2 : 1]); for (let x = 68; x < 101; x++) for (let y = 92; y < 96; y++) B.set(x, y, K[y === 92 ? 3 : y < 95 ? 2 : 1]); B.oval(101, 15, 3, 3, (u, v) => (u + v < 0 ? K[3] : K[1]));
    for (let y = 12; y < 89; y++) { const h = upper(y); for (let x = Math.ceil(-h + 1); x < h - 1; x++) { const X = CX + x, s = this.surf + wave(x); if (y >= s) { const k = 0.6 - x / h * 0.16 - (y - s) * 0.006 + (y - s < 1 ? 0.34 : 0) + Math.sin(x * 0.2 + y * 0.13 + t * 0.7) * 0.05; B.set(X, y, pick(U, k, X, y), 0.8); } else B.set(X, y, G, 0.045); } }
    for (let y = 100; y < 165; y++) { const h = lower(y), lv = 126; for (let x = Math.ceil(-h + 1); x < h - 1; x++) { const X = CX + x, d = 1 - Math.hypot(x, y - 140) / 40; if (y >= lv) B.set(X, y, pick(D, 0.3 + d * 0.3 + (y === lv ? 0.35 : 0) + Math.max(0, (y - 150) / 40) * (0.85 + 0.15 * Math.sin(t * 9 + x)) + Math.sin(x * 0.16 - y * 0.11 + t * 0.6) * 0.07, X, y), 0.96); else B.set(X, y, G, 0.05); } }
    for (const b of this.bits) B.set(b.x, b.y, b.c, b.air ? 0.9 : b.life > bayer(Math.floor(b.x), Math.floor(b.y)) ? 0.9 : 0);
    // glass over it: lit from the upper left
    const wall = (y, h) => { if (h <= 0) return; F.set(CX - h, y, G, 0.75); F.set(CX + h - 1, y, G, 0.4); if (h > 12) { F.set(CX - h + 4, y, [250, 252, 253], bayer(1, y) < 0.7 ? 0.32 : 0.12); F.set(CX - h + 5, y, [250, 252, 253], 0.14); F.set(CX + h - 5, y, G, 0.14); } };
    for (let y = 12; y < 89; y++) wall(y, upper(y)); for (let y = 89; y < 101; y++) { F.set(CX - 5, y, K[2]); for (let x = -4; x < 4; x++) F.set(CX + x, y, y < 97 ? K[x < -1 ? 2 : 1] : G, y < 97 ? 1 : 0.2); F.set(CX + 4, y, K[0]); } for (let y = 100; y < 165; y++) wall(y, lower(y)); for (let x = -29; x < 29; x++) { F.set(CX + x, 11, G, 0.8); F.set(CX + x, 12, G, 0.35); }
    for (let y = 101; y < 156; y++) { F.set(CX - 2, y, G, 0.4); F.set(CX + 1, y, G, 0.22); } for (let a = 3.4; a < 4.35; a += 0.03) { F.set(CX + Math.cos(a) * 27, 132 + Math.sin(a) * 27, [250, 252, 253], 0.55); }
    const dy = 101 + this.drip * this.drip * 26; if (dy < 126) { F.set(CX - 1, dy, D[3]); F.set(CX, dy, D[3]); F.set(CX - 1, dy + 1, D[4]); F.set(CX, dy + 1, D[2]); } else for (const s of [-1, 1]) F.set(CX + s * (3 + (this.drip - 0.97) * 160), 126, D[4], 0.6);
    for (let x = -8; x < 8; x++) for (let y = 177; y < 183; y++) B.set(CX + x, y, K[x < -5 ? 3 : x < 2 ? 2 : 1]); const f = this.calm ? 0 : Math.sin(t * 11) * 0.7 + Math.sin(t * 17.3) * 0.5; B.oval(CX + f * 0.4, 172.5, 2.8, 5.4 + f, (u, v) => (v > 0.45 ? [96, 132, 190] : Math.abs(u) < 0.45 && v > -0.4 ? [255, 236, 204] : [240, 158, 96])); for (let i = 0; i < 26; i++) { const a = unit(hash2(i, 9)) * 6.28, r = 7 + unit(hash2(i, 4)) * 12; F.set(CX + Math.cos(a) * r, 170 + Math.sin(a) * r * 0.5, [255, 184, 119], 0.16); }
    for (let i = 0; i < 14; i++) { const k = (unit(hash2(i, 1)) + t * 0.16 * (0.6 + unit(hash2(i, 2)))) % 1, x = CX + (unit(hash2(i, 3)) - 0.5) * 34 + Math.sin(k * 6 + i) * 3, y = this.surf - 3 - k * 42; if (!this.calm && (1 - k) * 0.6 > bayer(Math.floor(x), Math.floor(y))) F.set(x, y, [214, 222, 226], 0.3 * (1 - k)); }
    const g = this.g; g.clearRect(0, 0, W, H); this.back.into(this.off); g.drawImage(this.off, 0, 0);
    for (const q of this.things) { const dx = q.in && !this.calm ? Math.sin(t * 1.1 + q.ph) * 1.6 : 0; g.globalAlpha = q.gone ? Math.max(0, 1 - q.gone) : 1; const x = Math.round(q.x + dx - (q.icon.width - 24) / 2), y = Math.round(q.y + (q.in && !this.calm ? Math.sin(t * 1.4 + q.ph) * 1.2 : 0) - (q.icon.height - 24) / 2); g.drawImage(q.icon, x, y); g.globalAlpha = 1; if (q.in && !q.gone) { const s = Math.max(Math.round(this.surf), y), e = Math.min(88, y + q.icon.height); if (e > s) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(${srgb(this.cu)},0.26)`; g.fillRect(x, s, q.icon.width, e - s); g.globalCompositeOperation = 'source-over'; } } }
    this.front.into(this.off); g.drawImage(this.off, 0, 0);
  }
}
