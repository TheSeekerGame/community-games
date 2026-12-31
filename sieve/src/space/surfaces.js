// The surfaces of worlds for the map: asked for in steps, each finer than the last, made in a worker of their own
// (bodymap.js), kept for a while. The flight has its own (system.js).
//
//   const S = new Surfaces(renderer)
//   every frame:  S.want(world, finest, first) -> { maps: [colour, slopes] | null, w }    finest: 0 rough, 1 usual, 2 fine, 3 finest; first: this one before all others
//                 S.update(still)      still: nothing is moving, so a fine one may go to the graphics card
//   S.asked       how many were asked for so far (dev/veil.test.mjs)
import * as THREE from '../three.js';

const SIZES = { planet: [112, 448, 1024, 2048], moon: [80, 320, 1024] }, KEEP = 12, ROUGH = 60;
export const keyOf = (w) => `${w.n}.${w.moonOf || 0}@${w.sun}`;
export class Surfaces {
  constructor(renderer, { worker } = {}) { this.r = renderer; this.E = new Map(); this.tick = 1; this.run = null; this.job = 0; this.up = []; this.asked = 0; this.worker = worker || null; }
  want(world, finest, first = false) {
    let e = world._surf; if (!e || this.E.get(e.key) !== e) { const key = keyOf(world); e = this.E.get(key); if (!e) this.E.set(key, e = { key, world, sizes: SIZES[world.kind === 'moon' ? 'moon' : 'planet'], usual: null, fine: null, w: 0, maps: null, tick: 0, finest: 0, first: false, had: -1 }); Object.defineProperty(world, '_surf', { value: e, writable: true, configurable: true, enumerable: false }); }
    e.tick = this.tick; e.finest = Math.min(finest, e.sizes.length - 1); e.first = first; return e;
  }
  _rank(e) { const n = e.had + 1; if (e.tick !== this.tick || n > e.finest || e.wait) return 99; return n * 2 + (e.first ? 0 : 1.5) + (n === 0 ? -4 : 0); }      // everybody's rough one first, then the chosen one's usual
  update(still = true) {
    let best = null, b = 99; for (const e of this.E.values()) { const k = this._rank(e); if (k < b) { b = k; best = e; } } const R = this.run;
    if (R && (R.e.tick !== this.tick || (best && best !== R.e && b < R.rank - 1))) { this.run = null; if (!best) this._post({ job: ++this.job, alone: 1 }); }      // nobody looks at it any more, or something else is wanted more
    if (!this.run && best) { const n = best.had + 1; this.run = { e: best, n, rank: b, job: ++this.job }; this.asked++; this._post({ job: this.job, alone: 1, world: best.world, w: best.sizes[n] }); }
    if (this.up.length) { const u = this.up[0]; if (u.n < 2 || still) { this.r?.initTexture(u.maps[u.i++]); if (u.i === 2) { this.up.shift(); this._set(u); } } }      // one picture a frame
    this.tick++;
  }
  _post(m) {
    if (!this.worker) { const w = this.worker = new Worker(new URL('./bodymap.js', import.meta.url), { type: 'module' }); w.onerror = (e) => console.error('surfaces:', e.message, e.filename, e.lineno); }
    if (!this.worker.onmessage) this.worker.onmessage = (e) => this._got(e.data); this.worker.postMessage(m);
  }
  _got(m) {
    const R = this.run; if (!R || m.job !== R.job) return; this.run = null; const mk = (d) => { const t = new THREE.DataTexture(d, m.w, m.h); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
    R.e.wait = true; this.up.push({ e: R.e, n: R.n, w: m.w, i: 0, maps: [mk(m.a), mk(m.b)] });
  }
  _set({ e, n, w, maps }) {
    e.wait = false; const drop = (L) => L?.forEach((t) => t.dispose()); if (this.E.get(e.key) !== e) { drop(maps); return; }
    if (n >= 2) { for (const o of this.E.values()) if (o.fine) { drop(o.fine); o.fine = null; if (o !== e) { o.had = 1; o.maps = o.usual; o.w = o.sizes[1]; } } e.fine = maps; } else { drop(e.usual); e.usual = maps; } e.maps = maps; e.w = w; e.had = n;
    // the ones not looked at for longest go
    let c = 0, all = 0; for (const o of this.E.values()) { all++; if (o.had > 0) c++; } while (c > KEEP || all > ROUGH) { let old = null; for (const o of this.E.values()) if (o.tick < this.tick - 1 && !o.wait && (c <= KEEP || o.had > 0) && (!old || o.tick < old.tick)) old = o; if (!old) break; drop(old.usual); drop(old.fine); this.E.delete(old.key); all--; if (old.had > 0) c--; }
  }
  // how much memory the pictures take, bytes, their smaller copies included
  get bytes() { let n = 0; for (const e of this.E.values()) for (const L of [e.usual, e.fine]) if (L) for (const t of L) n += t.image.width * t.image.height * 4 * 4 / 3; return n; }
}
