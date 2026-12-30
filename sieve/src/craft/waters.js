// Where the water of a world is deep enough. Pure; costs under a millisecond a world and is kept.
//   deep(world) -> bool: is there a sea with a floor to go down to      fishing(world, seed) -> null | a direction: deep water one can cast into from the shore
import { Terra } from '../planet/terrain.js';
import { Rng } from '../core/hash.js';
import { norm } from '../core/math.js';

const deeps = new WeakMap(), spots = new WeakMap(), REACH = 45, wet = (w) => w.kind === 'land' && (w.land?.sea ?? null) !== null;
export function deep(w) {
  if (!wet(w)) return false; let d = deeps.get(w); if (d !== undefined) return d; const T = new Terra(w); let n = 0; for (let i = 0; i < 240 && n < 3; i++) { const y = 1 - (i + 0.5) / 120, a = i * 2.39996, r = Math.sqrt(1 - y * y); if (T.sea - T.alt([Math.cos(a) * r, y, Math.sin(a) * r]) > 14) n++; } d = n > 2; deeps.set(w, d); return d;
}
export function fishing(w, seed) {
  if (!wet(w)) return null; let s = spots.get(w); if (s !== undefined) return s; s = null; const T = new Terra(w), r = new Rng(seed, 'waters'), R = T.R, under = (u) => T.sea - T.alt(u); let best = 3;
  const about = (u, d, f) => { const e = norm(Math.abs(u[1]) < 0.9 ? [u[2], 0, -u[0]] : [0, -u[2], u[1]]), n = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]]; for (let i = 0; i < 10; i++) { const a = i * 0.6283, q = norm([0, 1, 2].map((j) => u[j] + (e[j] * Math.sin(a) + n[j] * Math.cos(a)) * d / R)); if (f(q)) return true; } return false; };
  for (let i = 0; i < 700 && best < 9; i++) { const y = r.range(-0.75, 0.75), a = r.next() * 6.2832, k = Math.sqrt(1 - y * y); let u = [Math.sin(a) * k, y, Math.cos(a) * k], d = under(u); if (Math.abs(d) > 26) continue; for (let j = 0; j < 5; j++) { const q = norm(u.map((c) => c + (r.next() - 0.5) * 160 / R)), x = under(q); if (x > d && x < 30) { u = q; d = x; } } if (d > best && about(u, REACH, (q) => { const x = under(q); return x < 0.6 && x > -6; })) { best = d; s = u; } }
  spots.set(w, s); return s;
}
