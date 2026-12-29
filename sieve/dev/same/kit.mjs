// What the parts of the proof share: the game's own modules, from wherever the game under proof is, and the worlds that are looked at.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
export const ROOT = process.env.SAME_ROOT || new URL('../../', import.meta.url).pathname, SRC = pathToFileURL(join(ROOT, 'src/')).href;
export const game = (p) => import(new URL(p, SRC).href);
export const games = async (...L) => Object.assign({}, ...await Promise.all(L.map(game)));
// directions spread evenly over a ball, the same ones always
export const spread = (n, k = 0) => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + 0.5) / n, a = i * 2.399963 + k, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; });
// worlds of all kinds: [number, moonOf]. By hand: the kinds, the old test worlds, the first sun; the rest found by what they have (every shape of land, scar, great place, dress, sky)
export async function worlds(most = 40) {
  const Num = await game('core/numbers.js'), { makeWorld } = await game('universe/world.js'), { makeSystem } = await game('universe/system.js'), { START } = await game('game/home-sun.js'); Num.build(); const L = [], seen = new Set(), had = new Set(), put = (w) => { const k = `${w.n}.${w.moonOf || 0}`; if (!w || had.has(k)) return; had.add(k); L.push(w); for (const t of traits(w)) seen.add(t); };
  const traits = (w) => [w.kind, `shape ${w.land.shape?.kind}`, `scar ${w.land.scar?.kind}`, `great ${w.land.great?.kind}`, `skin ${w.land.skin?.kind}`, `falls ${w.air.falls}`, `edges ${w.land.edges}`, w.land.cap !== undefined ? 'cap' : 'no cap', w.rings ? 'rings' : 'no rings', w.land.sheet !== undefined ? 'sheet' : 'no sheet', w.land.sea === null ? 'dry' : 'sea'].filter((t) => !/undefined|null/.test(t));
  for (const b of makeSystem(START).bodies.slice(0, 4)) put(b.world); for (const n of [1000, 30030, 97, 1024, 1, 7429, 255255]) put(makeWorld(n, Num.sunOf(n))); const S = [709, 213799, 998513, 14986589, 2].map((p) => makeSystem(p));
  for (const s of S) for (const b of s.bodies) if (traits(b.world).some((t) => !seen.has(t))) put(b.world); for (let i = 0; i < 1500 && L.length < most - 2; i++) { const n = 3 + (i * 719) % 900000, w = makeWorld(n, Num.sunOf(n)); if (traits(w).some((t) => !seen.has(t))) put(w); if (i % 5 === 0) for (const b of makeSystem(Num.PR[(i * 634 + 271) % Num.COUNT]).bodies) if (b.world.moonOf && traits(b.world).some((t) => !seen.has(t))) put(b.world); }
  for (const n of [2907729923, 1077871]) if (L.length < most) put(makeWorld(n, Num.sunOf(n))); for (let i = 0; L.length < most; i++) { const n = 1000 + i * 131; put(makeWorld(n, Num.sunOf(n))); } return L;
}
export const nameOf = (w) => `world ${w.n}${w.moonOf ? ` moon of ${w.moonOf}` : ''}`;
// a few of them for what is slow: one of each kind first
export async function few(n) { const L = await worlds(), o = []; for (const k of ['land', 'moon', 'dark', 'silent', 'one']) { const w = L.find((x) => x.kind === k); if (w && o.length < n) o.push(w); } for (const w of L.slice().reverse()) if (o.length < n && !o.includes(w)) o.push(w); return o; }
// what one could carry from a world: a stone, a tree, a flower ... as things of the satchel
export async function things(w, max = 99) { const { ecologyOf } = await game('essence/ecology.js'), { kindOf, tintOf } = await game('craft/matter.js'), e = ecologyOf(w), L = [...e.flora, ...e.minerals].filter((s) => s.role !== 'tuft'); return L.slice(0, max).map((s) => ({ kind: kindOf(s), species: s.id, seed: s.seed, chord: s.chord, count: 99, name: s.role, tint: tintOf(s, w) })); }
