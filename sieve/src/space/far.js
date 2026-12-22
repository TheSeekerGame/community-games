// The suns past the end of the list, for the eye. The pyramid goes on for ever; what is near is found when somebody
// comes near (core/numbers.js sift, in workers), nearest first, and lies on the GPU a tile to a slot, each sun by its
// offset from its tile, so nothing shakes however far down it is. What has not been found yet is not missed: the
// light of the walls (stars.js) stands in for it, and draws back as they come.
//
//   far.follow(eye, reach) -> how far out everything there is has been found (Infinity where the list is enough)
//   far.wish(pos, radius)     somebody looks at a place further off: find it next
//   far.version               goes up whenever a tile comes in
//   far.fill(eye, reach)      all of it now, on this thread: slow, for tests
import * as THREE from '../three.js';
import { TILE, LIM, DEEPEST, tileHere, keepTile, tile, lapOf } from '../core/numbers.js';
import { seedOf } from '../core/hash.js';
import { sunAt } from './lattice.js';

const SLOTS = 2048, CAP = 336, W = 64, EDGE = 2048, PER_FRAME = 12, _p = [0, 0, 0];
const threads = () => Math.max(1, Math.min(3, (globalThis.navigator?.hardwareConcurrency || 4) - 2));

export class Far {
  constructor(lanes) {
    this.lanes = lanes; this.version = 0; this.slots = new Array(SLOTS).fill(null); this.free = Array.from({ length: SLOTS }, (_, i) => SLOTS - 1 - i); this.live = new Map(); this.want = []; this.at = [1e12, 0, 0]; this.R = 0; this.asked = new Map(); this.wishes = []; this.workers = null; this.open = 0; this.found = Infinity; this.count = 0;
  }
  _make() {                                                    // nothing is made until somebody comes this far
    this.pos = new Float32Array(SLOTS * CAP * 4); this.key = new Uint32Array(SLOTS * CAP * 2); const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('aPos', new THREE.BufferAttribute(this.pos, 4)); g.setAttribute('aKey', new THREE.BufferAttribute(this.key, 2)); g.setDrawRange(0, SLOTS * CAP); for (const k of ['aPos', 'aKey']) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
    this.origin = new Float32Array(SLOTS * 4); this.tex = new THREE.DataTexture(this.origin, W, SLOTS / W, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.onmake?.();
  }
  _ask(list) {
    if (typeof Worker === 'undefined') return; if (!this.workers) this.workers = Array.from({ length: threads() }, () => { const w = new Worker(new URL('./far-worker.js', import.meta.url), { type: 'module' }); w.load = 0; w.onmessage = (e) => { const T = e.data; w.load--; this.asked.delete(T.bx * 4194304 + T.by); keepTile(T); this.version++; }; w.onerror = (e) => console.error('far suns:', e.message, e.filename, e.lineno); return w; });
    for (const w of this.workers) { const out = []; while (w.load < 6 && list.length) { const [bx, by] = list.pop(), k = bx * 4194304 + by; if (this.asked.has(k) || tileHere(bx, by)) continue; this.asked.set(k, 1); w.load++; out.push([bx, by]); } if (out.length) w.postMessage(out); }
  }
  wish(pos, r) { for (let bx = Math.floor((pos[0] - r) / TILE); bx <= Math.floor((pos[0] + r) / TILE); bx++) for (let by = Math.floor((pos[1] - r) / TILE); by <= Math.floor((pos[1] + r) / TILE); by++) if (past(bx, by) && !tileHere(bx, by) && this.wishes.length < 40) this.wishes.push([bx, by]); }
  _choose(eye, R) {
    const w = this.want; w.length = 0; const x0 = Math.floor((eye[0] - R) / TILE), x1 = Math.floor((eye[0] + R) / TILE), y0 = Math.floor((eye[1] - R) / TILE), y1 = Math.floor((eye[1] + R) / TILE), H = TILE / 2;
    for (let bx = x0; bx <= x1; bx++) for (let by = y0; by <= y1; by++) { if (!past(bx, by)) continue; const cx = bx * TILE + H, cy = by * TILE + H, dx = cx - eye[0], dy = cy - eye[1], dz = 2 * Math.max(Math.abs(cx), Math.abs(cy)) - eye[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) - 88; if (d < R) w.push({ bx, by, d, k: bx * 4194304 + by }); }
    w.sort((a, b) => a.d - b.d); if (w.length > SLOTS - 8) w.length = SLOTS - 8; const keep = new Set(); for (const t of w) keep.add(t.k); for (const [k, s] of this.live) if (!keep.has(k)) { this.live.delete(k); this.slots[s] = null; this.free.push(s); }
    this.at[0] = eye[0]; this.at[1] = eye[1]; this.at[2] = eye[2]; this.R = R; this.done = false;
  }
  follow(eye, reach, all = false) {
    if (eye[2] + reach < 2 * EDGE - 140) { if (this.live.size) { this._choose([0, 0, -1e6], 0); this.at[0] = 1e12; } return this.found = Infinity; }
    if (!this.geo) this._make(); const R = reach + 70, moved = Math.hypot(eye[0] - this.at[0], eye[1] - this.at[1], eye[2] - this.at[2]);
    if (moved > 40 || Math.abs(R - this.R) > 60) this._choose(eye, R);
    if (!this.done || this.seenV !== this.version) {
      this.seenV = this.version; let left = all ? 1e9 : PER_FRAME, miss = Infinity; const need = [];
      for (const t of this.want) { if (this.live.has(t.k)) continue; const T = all ? tile(t.bx, t.by) : tileHere(t.bx, t.by); if (T && left-- > 0) { this._lay(t, T); continue; } if (t.d < miss) miss = t.d; if (!T && need.length < 24) need.push([t.bx, t.by]); if (left < 0 && need.length >= 24) break; }
      this.miss = miss; this.done = miss === Infinity; need.reverse(); if (this.wishes.length) { need.push(...this.wishes); this.wishes.length = 0; } if (need.length) this._ask(need);
    } else if (this.wishes.length) { this._ask(this.wishes); this.wishes.length = 0; }
    return this.found = Math.max(0, Math.min(reach, this.miss));
  }
  fill(eye, reach) { this.follow(eye, reach, true); return this; }
  _lay(t, T) {
    const s = this.free.pop(); if (s === undefined) return; const n = Math.min(CAP, T.n.length), ox = t.bx * TILE + TILE / 2, oy = t.by * TILE + TILE / 2, oz = 2 * Math.max(Math.abs(ox), Math.abs(oy)), P = this.pos, K = this.key, L = this.lanes, LW = 4096;
    for (let i = 0, a = s * CAP; i < n; i++, a++) {
      const p = T.n[i], k = lapOf(p), m0 = p - (2 * k - 1) * (2 * k - 1) - 1, side = Math.floor(m0 / (2 * k)), m = m0 + 1 - side * 2 * k, b = 2 * k - m; sunAt(p, _p); P[a * 4] = _p[0] - ox; P[a * 4 + 1] = _p[1] - oy; P[a * 4 + 2] = _p[2] - oz;
      P[a * 4 + 3] = (m < LW ? L[side * 2 * LW + m] : 0.5) + (b < LW ? L[(side * 2 + 1) * LW + b] : 0.5); K[a * 2] = seedOf(p); K[a * 2 + 1] = (s | side << 12 | Math.min(15, T.t[i]) << 28) >>> 0;
    }
    this.slots[s] = { n, x: ox, y: oy, z: oz }; this.live.set(t.k, s); const G = this.geo.attributes; G.aPos.addUpdateRange(s * CAP * 4, n * 4); G.aPos.needsUpdate = true; G.aKey.addUpdateRange(s * CAP * 2, n * 2); G.aKey.needsUpdate = true;
  }
  // just before drawing: where every tile is from here, and which of them can be seen. e: lattice axes -> eye axes
  aim(eye, e, tx, ty, reach, S, C) {
    if (!this.live.size) return 0; const sx = Math.sqrt(1 + tx * tx), sy = Math.sqrt(1 + ty * ty), O = this.origin, r = 88; let c = 0; this.count = 0;
    for (const s of this.live.values()) {
      const t = this.slots[s], x = t.x - eye[0], y = t.y - eye[1], z = t.z - eye[2]; O[s * 4] = x; O[s * 4 + 1] = y; O[s * 4 + 2] = z; if (Math.sqrt(x * x + y * y + z * z) - r > reach) continue;
      const vz = -(e[2] * x + e[5] * y + e[8] * z); if (vz < -r || Math.abs(e[0] * x + e[3] * y + e[6] * z) - vz * tx > r * sx || Math.abs(e[1] * x + e[4] * y + e[7] * z) - vz * ty > r * sy) continue; S[c] = s * CAP; C[c++] = t.n; this.count += t.n;
    }
    this.tex.needsUpdate = true; return c;
  }
}
// does a tile hold anything the list does not?
export const past = (bx, by) => { const x = bx * TILE, y = by * TILE, k = Math.max(Math.abs(x), Math.abs(x + TILE - 1), Math.abs(y), Math.abs(y + TILE - 1)); return (2 * k + 1) * (2 * k + 1) >= LIM && k < DEEPEST / 2; };
export { SLOTS as FAR_SLOTS };
