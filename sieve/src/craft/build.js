// Building: what there is to build, where a piece can stand, and what one bumps into. Pure: no screen, no game.
// A plot is a grid laid on the ground where the first floor was put: tiles of 4 m, storeys of 3.25 m. Its pieces:
//   on the grid  { t, i, j, k, r, m }          k: storey. Four kinds of places: 'f' a tile's floor, 'v' the room over it, 'e' an edge, 'c' a corner
//   loose        { t, x, y, z, r, m, n, s }    r: degrees; n: a number of its own; s: what a machine holds (craft/works.js)
//   belts        { t: 'belt', a, b, m, n }     from piece number a to b
//   round        domes, tubes and their doors: craft/dome.js. They have a number too
//   what is `old` is not built any more; what was built of it still stands and can be taken down
//   POWER[dome] -> how many times as fast the machines within NEAR m of it run      power(plot, piece)      the best dome counts
//   PIECES[id] -> { name, group, slot, n (pieces of matter), needs }     GROUPS     fitsPiece(id, item, part)
//     a dome is of three matters, parts: { m, f, c } how many of each: shell, frame and core (craft/design.js). What it needs, its frame needs
//   given(piece) -> [[number in mats, how many]]      what it was built of
//   new Plot(d)      d: { id, o, yaw, mats, p, next } as it is kept
//   plot.spots(type, at, r, turn, look) -> [{ t, i, j, k, r, key, c }]   free places near, c: the middle, in the plot's own meters; with swap: true where another of that place stands
//   plot.put(piece), plot.cut(piece)     plot.solids(x, z) -> for solidTop and solidPush     plot.sight(a, b) -> 0..1 how much of the way is free
import { propsOf } from './matter.js';
import { DOMES, isDome, solidsOf as roundOf, sight as shell, inside } from './dome.js';

export const TILE = 4, STOREY = 3.25, WALL = 3, SLAB = 0.25, THICK = 0.2, RISE = 1.7;
export const POWER = { dome1: 1.5, dome2: 2, dome3: 3 }, NEAR = 30;
export const GROUPS = [['build', 'Base'], ['home', 'Furniture'], ['works', 'Machines']];
export const PIECES = {
  dome1: { name: 'small dome', group: 'build', slot: 'o', n: 8, parts: { m: 4, f: 2, c: 2 }, does: 'Heals you within 12 m. Creatures stay 40 m away. Machines near it work 50% faster' }, dome2: { name: 'dome', group: 'build', slot: 'o', n: 16, parts: { m: 8, f: 5, c: 3 }, needs: { hard: 4 }, does: 'Heals you within 18 m. Creatures stay 60 m away. Machines near it work twice as fast' }, dome3: { name: 'large dome', group: 'build', slot: 'o', n: 30, parts: { m: 15, f: 9, c: 6 }, needs: { hard: 5 }, does: 'Heals you within 26 m. Creatures stay 90 m away. Machines near it work 3 times as fast' },
  tube: { name: 'tube', group: 'build', slot: 'l', n: 2, does: 'Joins two domes. Look at the other one' }, lock: { name: 'door', group: 'build', slot: 'k', n: 2, does: 'One more door for a dome' }, gun: { name: 'roof gun', group: 'build', slot: 'g', n: 6 }, mast: { name: 'light tower', group: 'build', slot: 'x', n: 3, does: 'Seen from far away' },
  floor: { name: 'floor', group: 'build', slot: 'f', n: 2 }, wall: { name: 'wall', group: 'build', slot: 'e', n: 2 }, window: { name: 'window', group: 'build', slot: 'e', n: 2 }, door: { name: 'wall with door', group: 'build', slot: 'e', n: 2 }, stairs: { name: 'stairs', group: 'build', slot: 'v', n: 2 },
  roof: { name: 'roof', group: 'build', slot: 'v', n: 2 }, corner: { name: 'roof corner', group: 'build', slot: 'v', n: 2 }, gable: { name: 'roof wall', group: 'build', slot: 'e', n: 1 }, rail: { name: 'low wall', group: 'build', slot: 'e', n: 1 }, pillar: { name: 'column', group: 'build', slot: 'c', n: 1 },
  lamp: { name: 'lamp', group: 'home', slot: 'x', n: 1 }, table: { name: 'table', group: 'home', slot: 'x', n: 2, does: 'Workshop here, as in the ship' }, chair: { name: 'chair', group: 'home', slot: 'x', n: 1 }, bench: { name: 'bench', group: 'home', slot: 'x', n: 2 }, bed: { name: 'bed', group: 'home', slot: 'x', n: 3 },
  rug: { name: 'carpet', group: 'home', slot: 'x', n: 2 }, shelf: { name: 'shelf', group: 'home', slot: 'x', n: 2 }, plant: { name: 'plant pot', group: 'home', slot: 'x', n: 1 }, hearth: { name: 'fireplace', group: 'home', slot: 'x', n: 4, does: 'Make potions here' }, stand: { name: 'treasure stand', group: 'home', slot: 'x', n: 1, does: 'Shows a treasure' },
  pocket: { name: 'small collector', group: 'works', slot: 'x', n: 0, hid: true },
  collector: { name: 'collector', group: 'works', slot: 'x', n: 6, needs: { hard: 4 }, does: 'Collects what is around it, also while you are away' }, box: { name: 'box', group: 'works', slot: 'x', n: 4, does: 'Holds 8 materials, 200 of each' },
  lure: { name: 'creature caller', group: 'works', slot: 'x', n: 6, does: 'Calls creatures of one kind, in 3 waves. Put a part of one in it' },
  refiner: { name: 'refiner', group: 'works', slot: 'x', n: 8, needs: { hard: 4 }, does: 'Refines two materials into a better one. Belts bring them' }, belt: { name: 'belt', group: 'works', slot: 'b', n: 2, does: 'Choose the start, then the end' },
};
for (const k in PIECES) PIECES[k].id = k; for (const k of ['floor', 'wall', 'window', 'door', 'stairs', 'roof', 'corner', 'gable', 'rail', 'pillar']) PIECES[k].old = true;
export const NUMBERED = new Set(['x', 'b', 'o', 'l', 'k', 'g']);          // the slots whose pieces have a number and stand anywhere
// how far from its middle a piece reaches, for what must not grow there
export const girth = (p) => (isDome(p) ? DOMES[p.t].R : p.t === 'tube' ? 5 : p.t === 'lock' ? 1.5 + p.door[0] : 0);
// what a machine is made of changes how it works: electric makes it quicker, springy lets it hold more, clear gives a piece extra now and then. A core (craft/cores.js) doubles what comes out
//   traits(mat) -> { quick, more, extra }      rate(plot, piece, mat) how many times as fast      hold(plot, piece, mat) how many it can hold
export const traits = (m) => { const p = m?.props || {}; return { quick: 1 + 0.12 * (p.live || 0), more: 10 * (p.springy || 0), extra: 0.06 * (p.clear || 0) }; };
export const rate = (plot, p, m = plot.d.mats?.[p.m]) => (p.t === 'pocket' ? 1 : plot.power(p) * traits(m).quick), hold = (plot, p, m = plot.d.mats?.[p.m]) => (p.t === 'pocket' ? 20 : 40 + traits(m).more);
const FOR = new Set(['wood', 'heart', 'stone', 'metal', 'crystal', 'fibre', 'scrap']);
export const buildable = (it) => !!it && FOR.has(it.kind);
export const given = (p) => { const P = PIECES[p.t].parts; return P ? Object.entries(P).map(([k, n]) => [p[k] ?? p.m, n]) : [[p.m, PIECES[p.t].n]]; };
export const fitsPiece = (id, it, part = null) => buildable(it) && Object.entries((part && part !== 'f' && PIECES[id].needs) ? {} : PIECES[id].needs || {}).every(([p, v]) => propsOf(it)[p] >= v);
export function power(plot, p) { let k = 1; for (const q of plot.d.p) if (POWER[q.t] > k && Math.hypot(q.x - p.x, q.z - p.z) < NEAR) k = POWER[q.t]; return k; }
export const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];              // r: the way a stair or a roof rises
const FULL = new Set(['wall', 'window', 'door']), mod = (a, n) => ((a % n) + n) % n;
export const keyOf = (p) => { const s = PIECES[p.t].slot; return s === 'e' ? `e${p.i},${p.j},${p.k},${p.r & 1}` : NUMBERED.has(s) ? `x${p.n}` : `${s}${p.i},${p.j},${p.k}`; };
export function middle(p) { const s = PIECES[p.t].slot; if (s !== 'b' && NUMBERED.has(s)) return [p.x, p.y + 0.5, p.z]; const y = p.k * STOREY; return s === 'f' ? [p.i * TILE, y, p.j * TILE] : s === 'v' ? [p.i * TILE, y + 1, p.j * TILE] : s === 'c' ? [p.i * TILE - 2, y + 1.5, p.j * TILE - 2] : p.r & 1 ? [p.i * TILE - 2, y + 1.5, p.j * TILE] : [p.i * TILE, y + 1.5, p.j * TILE - 2]; }
const EDGES = (i, j) => [[i, j, 0], [i, j + 1, 0], [i, j, 1], [i + 1, j, 1]];
const BIG = { table: [1.5, 0.8, 0.78], bench: [1.6, 0.45, 0.46], bed: [1.1, 2.1, 0.5], shelf: [1.2, 0.35, 1.9], hearth: [1.3, 0.8, 0.9], stand: [0.5, 0.5, 1], collector: [1.6, 1.6, 2.2], pocket: [0.5, 0.5, 0.5], box: [1.3, 0.9, 0.9], refiner: [1.5, 1.5, 2], lure: [0.6, 0.6, 2.4], chair: [0.5, 0.5, 0.46], plant: [0.45, 0.45, 0.5], lamp: [0.2, 0.2, 1.7], mast: [0.5, 0.5, 9] };

export class Plot {
  constructor(d) { this.d = d; this.at = new Map(); this.S = new Map(); this.v = 0; for (const p of d.p) this.at.set(keyOf(p), p); for (const p of d.p) this._in(p); }
  get(k) { return this.at.get(k); }
  piece(n) { return this.at.get(`x${n}`); }
  _in(p) { this.at.set(keyOf(p), p); for (const s of this.solidsOf(p)) { s.p = p; for (const c of this._over(s)) { const L = this.S.get(c); if (L) L.push(s); else this.S.set(c, [s]); } } this.v++; }
  _out(p) { this.at.delete(keyOf(p)); for (const [c, L] of this.S) { const M = L.filter((s) => s.p !== p); if (M.length !== L.length) { if (M.length) this.S.set(c, M); else this.S.delete(c); } } this.v++; }
  _over(s) { const w = Math.max(s.w || 0, s.d || 0, (s.r || 0) * 2) / 2 + 0.7, out = [], q = (v) => Math.round(v / TILE), quarter = s.yaw === undefined || Math.abs(Math.sin(s.yaw * 2)) < 1e-3, odd = quarter && Math.abs(Math.sin(s.yaw || 0)) > 0.5, wx = quarter && !s.r ? (odd ? s.d : s.w) / 2 + 0.7 : w, wz = quarter && !s.r ? (odd ? s.w : s.d) / 2 + 0.7 : w; for (let i = q(s.x - wx); i <= q(s.x + wx); i++) for (let j = q(s.z - wz); j <= q(s.z + wz); j++) out.push(`${i},${j}`); return out; }
  // a dome's wall is open where a tube or a door is: those have changed
  _again(L) { for (const p of L) for (const n of p.t === 'tube' ? [p.a, p.b] : p.t === 'lock' ? [p.a] : []) { const d = this.piece(n); if (d) { this._out(d); this._in(d); } } }
  put(p) { const s = PIECES[p.t].slot; if (NUMBERED.has(s)) p.n = p.n ?? (this.d.next = (this.d.next || 0) + 1); const old = this.at.get(keyOf(p)); if (old) this.cut(old); this.d.p.push(p); this._in(p); this._again([p]); return old || null; }
  cut(p) { const i = this.d.p.indexOf(p); if (i < 0) return []; this.d.p.splice(i, 1); this._out(p); this._again([p]); if (!'xo'.includes(PIECES[p.t].slot)) return []; const B = this.d.p.filter((q) => (q.t === 'belt' || q.t === 'tube' || q.t === 'lock' || q.t === 'gun') && (q.a === p.n || q.b === p.n)); for (const b of B) { this.d.p.splice(this.d.p.indexOf(b), 1); this._out(b); } this._again(B); return B; }

  // ---- where a piece can go
  spots(t, at, r = 12, turn = 0, face = 0) {
    const slot = PIECES[t].slot, out = [], seen = new Set(), add = (p) => { const key = keyOf(p); if (seen.has(key)) return; const c = middle(p); if (Math.hypot(c[0] - at[0], c[1] - at[1], c[2] - at[2]) > r) return; seen.add(key); const old = this.at.get(key); if (old && old.t === t && (slot !== 'e' && slot !== 'v' || old.r === p.r)) { out.push({ ...p, key, c, old, same: true }); return; } out.push({ ...p, key, c, old: old || null }); }, dir = mod(face + turn, 4);
    for (const q of this.d.p) {
      const s = PIECES[q.t].slot; if (NUMBERED.has(s)) continue; const { i, j, k } = q;
      if (slot === 'f') { if (s === 'f') { add({ t, i, j, k, r: 0 }); for (const [a, b] of DIR) add({ t, i: i + a, j: j + b, k, r: 0 }); } else if (s === 'e' && FULL.has(q.t)) { add({ t, i, j, k: k + 1, r: 0 }); add(q.r & 1 ? { t, i: i - 1, j, k: k + 1, r: 0 } : { t, i, j: j - 1, k: k + 1, r: 0 }); } else if (s === 'c') for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) add({ t, i: i + a, j: j + b, k: k + 1, r: 0 }); else if (q.t === 'stairs') add({ t, i: i + DIR[q.r][0], j: j + DIR[q.r][1], k: k + 1, r: 0 }); }
      else if (slot === 'e') { const flip = t === 'gable' ? (turn & 1) * 2 : 0; if (s === 'f') for (const [a, b, e] of EDGES(i, j)) add({ t, i: a, j: b, k, r: e + flip }); else if (s === 'e') { add({ t, i, j, k, r: (q.r & 1) + flip }); if (FULL.has(q.t)) add({ t, i, j, k: k + 1, r: (q.r & 1) + flip }); } }
      else if (slot === 'c') { if (s === 'f') for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) add({ t, i: i + a, j: j + b, k, r: 0 }); else if (s === 'c') add({ t, i, j, k: k + 1, r: 0 }); }
      else if (t === 'stairs') { if (s === 'f') { add({ t, i, j, k, r: dir }); for (let e = 0; e < 4; e++) { const a = i - DIR[e][0], b = j - DIR[e][1]; if (!this.at.has(`f${a},${b},${k}`) && !this.at.has(`f${a},${b},${k - 1}`)) add({ t, i: a, j: b, k: k - 1, r: e }); } } else if (q.t === 'stairs') add({ t, i, j, k, r: dir }); }
      else if (slot === 'v') { if (s === 'e' && FULL.has(q.t)) { add({ t, i, j, k: k + 1, r: dir }); add(q.r & 1 ? { t, i: i - 1, j, k: k + 1, r: dir } : { t, i, j: j - 1, k: k + 1, r: dir }); } else if (q.t === 'roof' || q.t === 'corner') { add({ t, i, j, k, r: dir }); for (const [a, b] of DIR) add({ t, i: i + a, j: j + b, k, r: dir }); } else if (s === 'c') for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) add({ t, i: i + a, j: j + b, k: k + 1, r: dir }); }
    }
    return out;
  }

  // ---- what stands in the way
  solidsOf(p) {
    const s = PIECES[p.t].slot; if (s === 'b' || s === 'g' || p.t === 'rug') return []; if ('olk'.includes(s)) return roundOf(this, p); if (s === 'x') { const [w, d, h] = BIG[p.t], yaw = p.r * Math.PI / 180; return [{ x: p.x, z: p.z, w, d, yaw, y0: p.y - 0.2, y1: p.y + h, soft: true }]; }
    const y = p.k * STOREY, x = p.i * TILE, z = p.j * TILE; if (s === 'f') return [{ x, z, w: TILE, d: TILE, yaw: 0, y0: y - Math.max(SLAB, p.deep || 0), y1: y }]; if (s === 'c') return [{ x: x - 2, z: z - 2, r: 0.2, y0: y, y1: y + WALL }];
    if (s === 'v') { const yaw = p.r * Math.PI / 2; return p.t === 'stairs' ? [{ x, z, w: 2.4, d: TILE, yaw, y0: y - 0.2, y1: y, y2: y + STOREY }] : p.t === 'roof' ? [{ x, z, w: TILE, d: TILE, yaw, y0: y - 0.15, y1: y, y2: y + RISE, thin: true }] : [{ x, z, w: TILE, d: TILE, yaw, y0: y - 0.15, y1: y + 0.7, thin: true }]; }
    const a = p.r & 1, bar = (at, w, lo, hi) => ({ x: a ? x - 2 : x + at, z: a ? z + at : z - 2, w: a ? THICK : w, d: a ? w : THICK, yaw: 0, y0: y + lo, y1: y + hi });
    if (p.t === 'rail') return [bar(0, TILE, 0, 1)]; if (p.t === 'gable') return [bar(0, TILE, 0, 1)]; if (p.t === 'door') return [bar(-1.4, 1.2, 0, WALL), bar(1.4, 1.2, 0, WALL), bar(0, 1.6, 2.3, WALL)]; return [{ ...bar(0, TILE, 0, WALL), glass: p.t === 'window' }];
  }
  solids(x, z) { return this.S.get(`${Math.round(x / TILE)},${Math.round(z / TILE)}`) || NONE; }
  // how much of the way from a to b no floor or wall stands in, 0..1: for the eye behind one's back
  sight(a, b, pad = 0.12) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); let best = 1; if (l < 1e-4) return 1; const done = new Set(), n = Math.ceil(l / 1.5); for (let q = 0; q <= n; q++) for (const s of this.solids(a[0] + d[0] * q / n, a[2] + d[2] * q / n)) {
      if (done.has(s)) continue; done.add(s); if (s.dome) { best = Math.min(best, shell(s, a, b)); continue; } if (s.soft || s.r || (s.w || 0) < 0.15) continue; if (s.y2 !== undefined) { if (!s.thin) continue; const g = (k) => { const X = a[0] + d[0] * k - s.x, Y = a[1] + d[1] * k, Z = a[2] + d[2] * k - s.z, c = Math.cos(s.yaw), m = Math.sin(s.yaw), u = X * c - Z * m, v = X * m + Z * c; return Math.abs(u) > 2.02 || Math.abs(v) > 2.02 ? null : Y - (s.y1 + (s.y2 - s.y1) * (v / TILE + 0.5)); }; let was = g(0); for (let k = 0.1; k <= 1.001; k += 0.1) { const v = g(k); if (was !== null && v !== null && was < 0 && v > -0.25) { best = Math.min(best, k - 0.1); break; } if (v !== null) was = v; } continue; }
      let t0 = 0, t1 = 1, A = a, V = d; if (s.yaw) { const c = Math.cos(s.yaw), m = Math.sin(s.yaw), x = a[0] - s.x, z = a[2] - s.z; A = [s.x + x * c - z * m, a[1], s.z + x * m + z * c]; V = [d[0] * c - d[2] * m, d[1], d[0] * m + d[2] * c]; } const lo = [s.x - s.w / 2 - pad, s.y0 - pad, s.z - s.d / 2 - pad], hi = [s.x + s.w / 2 + pad, s.y1 + pad, s.z + s.d / 2 + pad]; for (let i = 0; i < 3 && t0 <= t1; i++) { if (Math.abs(V[i]) < 1e-9) { if (A[i] < lo[i] || A[i] > hi[i]) t1 = -1; continue; } let p = (lo[i] - A[i]) / V[i], r = (hi[i] - A[i]) / V[i]; if (p > r) [p, r] = [r, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, r); } if (t0 <= t1 && t0 > 0) best = Math.min(best, t0);
    } return best;
  }
  // the first floor, or thing that stands on one, that a look from a along d meets, or null
  ray(a, d, far = 14) { for (let l = 0.4; l < far; l += 0.08) { const x = a[0] + d[0] * l, y = a[1] + d[1] * l, z = a[2] + d[2] * l; for (const s of this.solids(x, z)) if (s.floor && Math.hypot(x - s.x, z - s.z) <= s.r && y <= s.y1 && y >= s.y1 - 0.4) return { l, x, y: s.y1, z, floor: true, p: s.p }; else if (!s.soft && !s.r && !s.dome && !s.yaw && s.y2 === undefined && Math.abs(x - s.x) <= s.w / 2 && Math.abs(z - s.z) <= s.d / 2 && y <= s.y1 && y >= s.y0) return { l, x, y: s.y1, z, floor: PIECES[s.p.t].slot === 'f' && y > s.y1 - 0.2, p: s.p }; } return null; }
  // is one in a dome, a tube or a doorway of theirs?
  indoors(p) { for (const s of this.solids(p[0], p[2])) if (s.dome ? inside(s, p) : s.roof && s.y0 > p[1] + 1 && Math.hypot(p[0] - s.x, p[2] - s.z) < 1.3) return true; return false; }
  // how fast a machine runs, worked out anew only when something was built
  power(p) { if (this._pv !== this.v) { this._pv = this.v; this._p = new Map(); } let k = this._p.get(p); if (!k) this._p.set(p, k = power(this, p)); return k; }
  // is one under a roof there? for the rain, and for how it sounds
  under(p) { for (const s of this.solids(p[0], p[2])) if (s.dome ? inside(s, p) : s.roof ? s.y0 > p[1] + 1 && Math.hypot(p[0] - s.x, p[2] - s.z) < 1.3 : !s.soft && !s.r && Math.min(s.w, s.d) > 2 && s.y0 > p[1] + 1 && Math.abs(p[0] - s.x) < 2.1 && Math.abs(p[2] - s.z) < 2.1) return true; return false; }
}
const NONE = [];
