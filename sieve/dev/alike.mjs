// How much does one world repeat another? What a player notices of a world (shapes, colours, how things move and fight), over many worlds, and how soon it has all been met before.
//   node dev/alike.mjs [how many worlds, 120]     --json out.json   write all of it     --against old.json   beside an earlier run     --only plants,palette   some groups     --pairs   which things count as the same (to judge the limits by eye)     --list plants   what each world has
//
// The worlds are met as by a player: trails of 24, each from a sun of its own, always on to a sun close by, one world with life at each. The same numbers every time, so two runs can be compared.
//
// TO ADD AN AXIS: one line in G below. name: { w: how much a player notices it, of: (c) => [things], and, where things are not plain words, near or alike }.
//   c: { n, w: the world, eco: its life, roster: its beasts, terra() its ground, plant(spec), animal(spec): their shapes }.      A thing is one of
//     'word'               the same as the same word
//     { v: [numbers], t }  the same if the distance of the numbers is under `near` (t: only against others of the same t)
//     { m: shape, t }      the same if the shapes cover each other by more than `alike` (0..1), both brought to one height
//   { ..., k: 'name' }     what it is called in the lists, that is how it is made. It decides nothing: what a thing looks like counts. But of two shapes with the same `kin` (one recipe) one sees sooner that they are alike: for them `own` is the limit, a little lower
//   The limits were set by eye, on pictures of pairs just over and just under them (dev/scenes/alike.js, `of`). A new recipe counts as new even if it looks much like an old one, up to `alike`: look at the sheet (dev/sheet.mjs) before being glad of a number.
//   Say only what is seen without knowing the code. Leave out what is on every world (it says nothing) unless that is just the trouble.
//
// The numbers: `different` clearly different things there are, and `even` how evenly they come (1: all as often). `next` how much of a world was on the one before it. `seen` how much of a world has been met before, after 3, 5, 10, 20 worlds.
// score: what is new on a world, in the mean over those four, 0 (nothing) to 100 (everything). The number over all is the mean of the groups by their weight.
import { writeFileSync, readFileSync } from 'node:fs';
import * as Num from '../src/core/numbers.js';
import { Rng } from '../src/core/hash.js';
import { toLab, toHex, colorWord, mix } from '../src/core/color.js';
import { makeWorld } from '../src/universe/world.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { rosterOf } from '../src/beasts/genome.js';
import { yields } from '../src/craft/modules.js';
import { Terra } from '../src/planet/terrain.js';
import { growFlora, budgetOf } from '../src/life/flora.js';
import { planOf, lay } from '../src/life/creature-lay.js';
import { skyOf } from '../src/gfx/skies.js';
import { landmarksOf } from '../src/ruins/landmarks.js';
import { worksOf } from '../src/ruins/works.js';
import { wrecksOf } from '../src/ruins/wrecks.js';
import { greatsOf } from '../src/ruins/greats.js';
import { remaindersOf } from '../src/ruins/remainders.js';
import { styleOf } from '../src/caves/kinds.js';
import { deepOf } from '../src/caves/deep.js';
import { cavernOf } from '../src/caves/species.js';
import { centreOf } from '../src/caves/centre.js';
import { heartOf } from '../src/caves/heart-of.js';
import { stirOf } from '../src/caves/stir.js';
import { dressOf, dress, kinOf, kin } from '../src/caves/dress.js';
import { folk } from '../src/caves/folk.js';
import { Mesher } from '../src/gfx/kit.js';
import { momentsOf } from '../src/moments/plan.js';

const lab = (c) => { const q = toLab(c); return [q[0], q[1] * 2, q[2] * 2]; }, KM = 1000;      // colours: OKLab, hue counted double, since a player says "again green", not "again a little darker"
const seen = (cells, r, reach, share = 0.12) => { const c = {}; let n = 0; for (let i = 0; i < 3; i++) { const y = r.range(-0.8, 0.8), a = r.range(0, 6.283), l = Math.sqrt(1 - y * y); for (const s of cells.near([Math.cos(a) * l, y, Math.sin(a) * l], reach)) { c[s.kind] = (c[s.kind] || 0) + 1; n++; } } return Object.keys(c).filter((k) => c[k] / n >= share); };
const open = (e) => e.flora.filter((s) => s.veil < 0 && !s.niche.under), band = (v, L, names) => names[L.filter((x) => v >= x).length];
const nameOf = (s, X) => (s.beast ? s.body.form || s.frame : s.meek || X.form || `${X.n} ${X.kind}`), legs = (X) => (X.kind === 'drift' || X.kind === 'fly' ? X.kind : X.n !== undefined ? `${X.n} legs ${X.kind || ''}` : X.kind || 'own');

export const G = {
  ground: { w: 1.5, near: 0.5, of: (c) => [{ v: lie(c), k: c.w.land.shape?.kind || 'hills' }] },
  greatform: { w: 0.7, of: ({ w }) => [w.land.lay ? `${w.idea.field} ${w.idea.edge}` : w.land.shape?.kind || 'hills'] },
  dress: { w: 0.7, of: ({ w }) => [`skin ${w.land.skin?.kind || 0}`, w.land.sheet !== undefined ? 'mirror plain' : w.land.sea === null ? 'no water' : 'sea'] },
  palette: { w: 2, near: 0.12, of: ({ w, eco }) => { const p = w.pal, t = eco.flora.filter((s) => s.veil < 0 && (s.role === 'tree' || s.role === 'tuft')).map((s) => mix(s.colors.a, s.colors.b, 0.5)), leaf = t.length ? t.reduce((a, b) => mix(a, b, 0.5)) : p.f0; return [['ground', mix(p.g0, p.g1, 0.5)], ['leaves', leaf], ['air', mix(p.sky, p.fog, 0.5)], ['light', p.accent]].map(([t, c]) => ({ t, v: lab(c), k: `${t} ${colorWord(c)}`, hex: toHex(c) })); } },
  look: { w: 1.5, near: 0.2, of: (c) => { const L = G.palette.of(c).slice(0, 3); return [{ v: L.flatMap((x) => x.v), k: L.map((x) => x.k.split(' ').pop()).join(' ') }]; } },      // the three colours together
  sky: { w: 1, of: ({ w }) => { const s = skyOf(w), a = w.air; return [`cloud ${s.cloud}`, a.aurora > 0.25 ? `aurora ${s.aurora}` : 'no aurora', `falls ${s.fall}`, s.ring || s.pillar ? 'halo' : 'plain sun', w.rings ? 'rings' : 'no rings', `sees ${band(a.see, [1500, 3500, 6000], ['little', 'some', 'far', 'very far'])}`]; } },
  trees: { w: 1.5, alike: 0.9, own: 0.42, of: (c) => open(c.eco).filter((s) => s.role === 'tree' || s.role === 'giant').map((s) => c.plant(s)) },
  small: { w: 0.8, alike: 0.9, own: 0.42, of: (c) => open(c.eco).filter((s) => !['tree', 'giant', 'tuft'].includes(s.role) && s.kin !== 'drift').map((s) => c.plant(s)) },
  growth: { w: 1, of: (c) => { const L = open(c.eco), T = L.filter((s) => s.role === 'tree'), sum = T.reduce((a, s) => a + s.per * (1 - s.niche.patch), 0), h = Math.max(0, ...T.map((s) => s.size)); return [`woods ${band(sum, [6, 18, 36], ['none', 'thin', 'open', 'thick'])}`, `height ${band(h, [1, 9, 14, 18], ['none', 'low', 'middle', 'tall', 'very tall'])}`, `giants ${L.filter((s) => s.role === 'giant').length}`, `grass ${band(L.find((s) => s.role === 'tuft')?.size || 0, [0.1, 0.42, 0.62], ['none', 'short', 'knee', 'high'])}`]; } },
  cast: { w: 1, of: (c) => { const n = (L, to) => band(L.length, to.slice(1), to), F = open(c.eco), A = c.eco.fauna.filter((s) => s.veil < 0); return [`trees ${F.filter((s) => s.role === 'tree').length}`, F.some((s) => s.role === 'giant') ? 'big plants' : 'no big plants', F.some((s) => s.role === 'tuft') ? 'grass' : 'no grass', `animals ${n(A.filter((s) => !s.swarm), [0, 3, 6, 9, 12])}+`, `swarms ${A.filter((s) => s.swarm).length}`, `beasts ${n(c.roster, [0, 5, 10, 15, 20, 25, 30, 40])}+`, `rock ${c.w.land.rock?.kind ?? c.w.land.beds?.kind ?? 'in beds'}`]; } },      // how many of each sort there are: is it always the same company?
  animals: { w: 1.5, alike: 0.82, own: 0.4, of: (c) => c.eco.fauna.filter((s) => s.veil < 0 && !s.swarm).map((s) => c.animal(s)) },
  coats: { w: 1.2, near: 0.1, of: (c) => [...c.eco.fauna.filter((s) => s.veil < 0 && !s.swarm).map((s) => ['animal', s.colors.body]), ...c.met.map((s) => ['beast', s.colors.body]), ...c.met.slice(0, 5).map((s) => ['glow', s.colors.glow])].map(([t, x]) => ({ t, v: lab(x), k: `${t} ${colorWord(x)}` })) },      // what colour bodies are
  ways: { w: 1, of: (c) => c.eco.fauna.filter((s) => s.veil < 0).map((s) => (s.swarm ? `swarm ${s.swarm}` : s.aloft ? 'aloft' : s.pod ? 'pod' : `${s.role} ${s.role === 'flyer' || s.role === 'drifter' ? '' : legs(c.animal(s).X)} ${s.temper}`)) },
  beasts: { w: 1.5, alike: 0.82, own: 0.34, of: (c) => c.met.map((s) => c.animal(s)) },
  stuff: { w: 0.7, of: (c) => c.met.map((s) => `${s.hide} ${s.element || 'plain'}`) },
  fights: { w: 1.2, of: (c) => c.met.map((s) => `${s.style} ${s.moves[0]}`) },
  leaves: { w: 1, of: (c) => [...new Set(c.met.flatMap((s) => { const y = yields(s); return [y.head && `head ${y.head}`, ...y.mods.slice(0, 3)]; }).filter(Boolean))] },
  marks: { w: 1.2, of: ({ w }) => { const r = new Rng(w.seed, 'alike marks'); return [...seen(landmarksOf(w), r, 7 * KM), ...seen(worksOf(w), r, 7 * KM, 0.2), ...seen(wrecksOf(w), r, 9 * KM, 0.3), ...seen(greatsOf(w), r, 9 * KM)]; } },
  moments: { w: 1, of: ({ w }) => momentsOf(w).slice(0, 2).flatMap((m) => (m.kind === 'pass' ? [`${m.matter === 'grains' ? 'swarm' : m.n > 1 ? 'many' : 'one'} ${m.plan}`, m.with.length ? `story ${m.with[0].rel}` : m.legs ? 'comes down' : m.into ? 'changes shape' : `goes ${m.course}`] : [`${m.act} ${m.plan}`, `along ${m.place}`])) },      // what comes over it or happens there in the first half hour
  places: { w: 0.5, of: ({ w }) => seen(remaindersOf(w), new Rng(w.seed, 'alike places'), 9 * KM, 0.1) },
  caves0: { w: 0, of: ({ w }) => { const s = styleOf(w); return [`rock ${s.rock}`, ...s.own.slice(0, 2), ...s.moods.slice(0, 2)]; } },      // the older measure, for the number beside the new one: only lists it was drawn from. Counts for nothing in the whole
  caves: { w: 0.8, near: 0.09, alike: 0.82, own: 0.6, of: (c) => {      // what one sees down there: how a hall is cut and what stands in it, how the ways run, the stone, the light, what it is dressed with, its heart, who lives there. OLD_CAVES=1: as it was before worlds had ideas
    const w = process.env.OLD_CAVES ? Object.assign({ ...c.w }, { idea: undefined }) : c.w, D = deepOf(w), s = styleOf(w), k = cavernOf(w), light = [k.g1, k.g2].map((g) => ({ t: 'light', v: lab(g), k: `light ${colorWord(g)}` })), who = ['grazers', 'floaters', 'strider', 'sleepers', 'pillar', 'ribbon'].filter((n) => k.life[n]).map((n) => (k.life[n].form ? { m: bodyShape(...flat(folk(n, k.life[n]))), t: n, k: `${n} ${k.life[n].form.plan} ${k.life[n].kinds.legs}`, kin: 'folk' } : n));
    if (!D) return ['hall round dome', 'inside stone pillars', `ways ${s.own[0]}`, `stone ${s.rock}`, ...s.moods.slice(0, 2), `heart ${centreOf(w).kind}`, 'light of what grows', ...light, ...who]; const h = heartOf(w), st = stirOf(w), b = (f) => { const q = new Mesher(); f(q); return flat(q.build()); }, hues = { wall: [0.1, 0.1, 0.1], wall2: [0.15, 0.15, 0.15], glow: k.g1, glow2: k.g2 };
    return [`hall ${D.hall.sides ? 'angled' : 'round'} ${D.hall.cut}`, `inside ${D.inner ? `${D.inner.what} ${D.inner.from}` : 'nothing'}`, ...(D.over ? [`over ${D.over.what}`] : []), `ways ${D.ways.main} ${D.way}`, `stone ${D.built.kind} ${band(D.built.thin, [0.7, 1.2], ['thick', 'middle', 'thin'])}`, ...light, `light of ${D.light.on.join(' and ')}`, ...dressOf(w).map((G) => ({ m: plantShape(...b((q) => dress(q, new Rng(5), { ...G, where: 'floor' }, 4, hues, k.g1))), t: G.where === 'roof' ? 'hangs' : 'stands', k: `dress ${G.what} ${G.rule} ${G.where}`, kin: G.rule })), ...kinOf(w).slice(0, 1).map((G) => ({ m: plantShape(...b((q) => kin(q, new Rng(5), G, 4, hues))), t: 'stands', k: `grows ${G.kin.plan}`, kin: 'kin' })), `heart ${h.set} ${h.piece.what} ${h.near}`, `passes ${['shell', 'sheet', 'ball'][st.shape]} ${st.does}`, ...who]; } },
  odd: { w: 1.5, of: (c) => { const { w, eco } = c, s = w.land.shape?.kind, L = [w.land.great && `great ${w.land.great.kind}`, w.land.sheet !== undefined && 'mirror', w.rings && 'rings', eco.fauna.some((f) => f.aloft) && `aloft ${eco.fauna.find((f) => f.aloft).meek}`, greatsOf(w).near([0, 1, 0], 20 * KM).length && `vast ${greatsOf(w).near([0, 1, 0], 20 * KM)[0].kind}`, s && s !== 'hills' && `land ${s}`, w.idea && `idea ${JSON.stringify(w.idea.kind ?? w.idea)}`].filter(Boolean); return L.length ? L : ['nothing of its own']; } },      // what one would tell somebody about
};

// ---- shapes. A plant from all round at once (half of it, turned), a body from the side, ahead and above. A little blurred: a leaf's breadth does not make another plant
const N = 24, blur = (m, w, h) => { const o = new Float32Array(m.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (y + b >= 0 && y + b < h && x + a >= 0 && x + a < w) { const k = (a ? 1 : 2) * (b ? 1 : 2); s += m[(y + b) * w + x + a] * k; n += k; } o[y * w + x] = s / n; } return o; };
function fill(P, I, turn, box, out, W, H) { for (let i = 0; i < I.length; i += 3) { const q = [0, 1, 2].map((k) => { const [x, y] = turn(P, I[i + k] * 3); return [(x - box[0]) * box[2], (y - box[1]) * box[2]]; }), n = Math.min(60, Math.max(1, Math.ceil(Math.max(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), Math.hypot(q[2][0] - q[0][0], q[2][1] - q[0][1]), Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) * 1.4))); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const x = Math.floor(Math.abs(q[0][0] + (q[1][0] - q[0][0]) * u / n + (q[2][0] - q[0][0]) * v / n)), y = Math.floor(q[0][1] + (q[1][1] - q[0][1]) * u / n + (q[2][1] - q[0][1]) * v / n); if (x >= 0 && y >= 0 && x < W && y < H) out[y * W + x] = 1; } } }
function plantShape(P, I) { let h = 1e-6, r = 1e-6; for (let i = 0; i < P.length; i += 3) { h = Math.max(h, P[i + 1]); r = Math.max(r, Math.hypot(P[i], P[i + 2])); } const s = (N - 0.01) / Math.max(h, r * 1.2), M = new Float32Array(N * N), K = 5; for (let k = 0; k < K; k++) { const a = k / K * Math.PI, ca = Math.cos(a), sa = Math.sin(a), m = new Float32Array(N * N); fill(P, I, (p, i) => [p[i] * ca + p[i + 2] * sa, p[i + 1]], [0, 0, s], m, N, N); for (let i = 0; i < m.length; i++) M[i] += m[i] / K; } return blur(M, N, N); }
function bodyShape(P, I) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); } const s = (N - 0.01) / Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), M = new Float32Array(3 * N * N); [[2, 1], [0, 1], [2, 0]].forEach(([a, b], k) => { const m = new Float32Array(N * N), mid = (q) => (q === 1 ? lo[1] : (lo[q] + hi[q]) / 2 - (N - 0.01) / 2 / s); fill(P, I, (p, i) => [p[i + a], p[i + b]], [mid(a), mid(b), s], m, N, N); M.set(blur(m, N, N), k * N * N); }); return M; }
const flat = (g) => { const P = g.attributes.position.array, I = g.index ? g.index.array : Array.from({ length: P.length / 3 }, (_, i) => i); return [P, I]; };
const cover = (a, b) => { let i = 0, o = 0; for (let k = 0; k < a.length; k++) { const x = a[k], y = b[k]; if (x < y) { i += x; o += y; } else { i += y; o += x; } } return i / (o || 1); };

// ---- the lie of the land where one may walk: how steep it is over 60 m, 250 m and 1 km, how much is flat, whether it is cut into, or stands up, and whether it runs one way
function lie(c) {
  const T = c.terra(), R = T.R, r = new Rng(c.w.seed, 'alike land'), V = []; for (let tries = 0; tries < 60 && V.length < 5; tries++) {
    const y = r.range(-0.75, 0.75), a = r.range(0, 6.283), l = Math.sqrt(1 - y * y), u = [Math.cos(a) * l, y, Math.sin(a) * l]; if (T.sea !== null && T.alt(u) < T.sea + 4) continue; const e = [-Math.sin(a), 0, Math.cos(a)], f = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]], H = [], M = 21, S = 60;
    for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) { const x = (i - 10) * S / R, z = (j - 10) * S / R, q = [0, 1, 2].map((k) => u[k] + e[k] * x + f[k] * z), n = Math.hypot(...q), h = T.alt(q.map((v) => v / n)); H.push(T.sea === null ? h : Math.max(h, T.sea)); }
    const dif = (d) => { let s = 0, n = 0; for (let i = 0; i + d < M; i++) for (let j = 0; j + d < M; j++) { s += Math.abs(H[(i + d) * M + j] - H[i * M + j]) + Math.abs(H[i * M + j + d] - H[i * M + j]); n += 2; } return s / n; }, one = (di, dj) => { let s = 0, n = 0; for (let i = 0; i + di < M; i++) for (let j = 0; j + dj < M; j++) { s += Math.abs(H[(i + di) * M + j + dj] - H[i * M + j]); n++; } return s / n; }, m = H.reduce((s, v) => s + v, 0) / H.length, sd = Math.sqrt(H.reduce((s, v) => s + (v - m) ** 2, 0) / H.length) || 1;
    let flat = 0; for (let i = 0; i + 1 < M; i++) for (let j = 0; j + 1 < M; j++) flat += Math.hypot(H[(i + 1) * M + j] - H[i * M + j], H[i * M + j + 1] - H[i * M + j]) < 0.07 * S; const run = Math.max(...[[2, 0], [0, 2]].map((q) => one(...q))) / (Math.min(...[[2, 0], [0, 2]].map((q) => one(...q))) + 0.5), k = H.reduce((s, v) => s + ((v - m) / sd) ** 3, 0) / H.length;
    V.push([Math.log2(1 + dif(1)) * 0.35, Math.log2(1 + dif(4)) * 0.35, Math.log2(1 + dif(16)) * 0.3, flat / 400 * 1.2, Math.max(-1.5, Math.min(1.5, k)) * 0.35, Math.log2(run) * 0.35]);
  } if (!V.length) return [0, 0, 0, 1, 0, 0]; return V[0].map((_, i) => V.map((v) => v[i]).sort((a, b) => a - b)[V.length >> 1]);
}

// ---- the worlds, and what one meets there
Num.build(); const arg = process.argv.slice(2), opt = (k) => { const i = arg.indexOf(`--${k}`); return i < 0 ? null : arg[i + 1] && !arg[i + 1].startsWith('--') ? arg[i + 1] : true; }, TRAIL = 24;
export function trails(many) {
  const r = new Rng(20261230, 'trails'), out = []; while (out.length * TRAIL < many) {
    const T = [], had = new Set([213799]); let [x, y] = Num.place(Num.PR[r.int(2000, 60000)]); for (let k = 0; T.length < Math.min(TRAIL, many - out.length * TRAIL) && k < 4000; k++) { const X = x + r.int(-7, 7), Y = y + r.int(-7, 7), p = Num.numberAt(X, Y); if (!p || p >= Num.LIM || !Num.isPrime(p) || had.has(p)) continue; const n = Num.chain(p).slice(1).pop(), w = n && makeWorld(n, p, { slot: Num.chain(p).length - 2 }); if (w?.kind !== 'land') continue; had.add(p); T.push(w); x = X; y = Y; } out.push(T); } return out;
}
export function see(w) {
  const eco = ecologyOf(w), roster = rosterOf(w), M = new Map(); let T = null; const of = (s, f) => { let o = M.get(s); if (!o) { o = f(s); M.set(s, o); } return o; };
  const met = [...roster.filter((s) => s.where === 'open' && s.when === 'day'), ...roster.filter((s) => s.where !== 'cave' && s.when === 'any'), ...roster.filter((s) => s.where !== 'cave' && s.when === 'night')].slice(0, 9);      // whom one meets in the first hours
  return { n: w.n, w, eco, roster, met, terra: () => (T ||= new Terra(w)),
    plant: (s) => of(s, () => { const { x, looms: [L] } = growFlora(s, budgetOf(s).slice(0, 1)); return { m: plantShape(L.P, L.I), kin: x.stance, fine: s.order?.plan, k: s.order ? `order ${s.order.plan} ${s.order.body}` : `${x.stance}${x.organ && !s.kin ? `/${x.organ}` : ''}` }; }),
    animal: (s) => of(s, () => { const X = planOf(s, w), g = lay(X, true); return { m: bodyShape(g.attributes.position.array, g.index.array), t: X.kind === 'drift' || X.kind === 'fly' ? 'air' : 'land', X, k: s.order ? `${s.order.plan} ${s.go}` : nameOf(s, X), kin: nameOf(s, X), fine: s.order ? `${s.order.plan} ${s.go}` : undefined }; }) };
}
const same = (g, a, b) => (typeof a === 'string' || typeof b === 'string' ? a === b : a.t !== b.t ? false : a.m ? cover(a.m, b.m) > (a.kin && a.kin === b.kin && !(g.fine && a.fine !== b.fine) ? g.own ?? g.alike : g.alike) : Math.sqrt(a.v.reduce((s, v, i) => s + (v - b.v[i]) ** 2, 0)) < g.near), AFTER = [3, 5, 10, 20], name = (x) => (typeof x === 'string' ? x : x.k || (x.t && x.v ? `${x.t} ${x.v.map((v) => v.toFixed(2))}` : 'thing'));
export function measure(g, T) {      // T: trails of [things of each world]
  const all = T.flat(2), heads = []; let at0 = 0; for (const W of T.flat()) { at0++; for (const x of W) { let h = heads.find((q) => same(g, q.x, x)); if (!h) heads.push(h = { x, n: 0, on: new Set(), names: {} }); h.n++; h.on.add(at0); const k = name(x); h.names[k] = (h.names[k] || 0) + 1; } }
  heads.sort((a, b) => b.on.size - a.on.size); const ent = -heads.reduce((s, h) => s + h.n / all.length * Math.log(h.n / all.length), 0), part = (W, had) => (W.length ? W.filter((x) => had.some((o) => o.some((y) => same(g, x, y)))).length / W.length : 1), at = (k) => { const v = []; for (const L of T) for (let i = k; i < L.length; i++) v.push(part(L[i], L.slice(i - k, i))); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const pairs = T.flatMap((L) => L.slice(1).map((W, i) => part(W, [L[i]]))), sum = (v) => v.reduce((a, b) => a + b, 0) / v.length, s = AFTER.map(at); return { things: all.length, different: heads.length, like: Math.exp(ent), even: heads.length > 1 ? ent / Math.log(heads.length) : 0, next: sum(pairs), any: sum(pairs.map((x) => (x > 0 ? 1 : 0))), seen: s, score: 100 * (1 - sum(s.filter((x) => x !== null))), top: heads.slice(0, 6).map((h) => [Object.entries(h.names).sort((a, b) => b[1] - a[1]).slice(0, 2).map((e) => e[0]).join(' or '), h.on.size / at0]) };
}

if (process.argv[1]?.endsWith('alike.mjs')) {
  const err = console.error; console.error = () => {}; const t0 = performance.now(), many = Number(arg.find((a, i) => /^\d+$/.test(a) && !arg[i - 1]?.startsWith('--'))) || 120, only = opt('only')?.split?.(','), names = Object.keys(G).filter((k) => !only || only.includes(k)), T = trails(many), S = T.map((L) => L.map((w) => { const c = see(w), o = {}; for (const k of names) { o[k] = G[k].of(c); if (!o[k].length) o[k] = ['nothing']; } return o; })), R = { worlds: T.flat().length, groups: {} }; console.error = err;
  for (const k of names) R.groups[k] = measure(G[k], S.map((L) => L.map((o) => o[k]))); const W = names.reduce((a, k) => a + G[k].w, 0); R.score = names.reduce((a, k) => a + G[k].w * R.groups[k].score, 0) / W; R.seen = AFTER.map((_, i) => names.reduce((a, k) => a + G[k].w * (R.groups[k].seen[i] ?? 1), 0) / W);
  // the nearest pairs: how much two worlds have in common, group by group
  { const F = T.flat(), D = S.flat(), L = []; for (let i = 0; i < Math.min(160, F.length); i++) for (let j = 0; j < i; j++) { let s = 0; const by = []; for (const k of names) { const A = D[i][k], B = D[j][k], v = A.length ? A.filter((x) => B.some((y) => same(G[k], x, y))).length / A.length : 1; s += v * G[k].w; if (v > 0.6) by.push(k); } L.push([s / W, F[j].n, F[i].n, by]); } L.sort((a, b) => b[0] - a[0]); R.nearest = L.slice(0, 10); R.pair = L.reduce((a, x) => a + x[0], 0) / L.length; }
  const old = opt('against') ? JSON.parse(readFileSync(opt('against'), 'utf8')) : null, pc = (x) => (x === null ? '-' : `${Math.round(x * 100)}`), d = (a, b) => (b === undefined ? '' : `${a - b >= 0 ? '+' : ''}${(a - b).toFixed(1)}`);
  const both = names.filter((k) => old?.groups[k]), was = both.reduce((a, k) => a + G[k].w * old.groups[k].score, 0) / (both.reduce((a, k) => a + G[k].w, 0) || 1); if (old && old.worlds !== R.worlds) console.log(`(the earlier run had ${old.worlds} worlds: compare like with like)`);
  if (opt('list')) S.flat().forEach((o, i) => console.log(T.flat()[i].n, o[opt('list')].map(name).join(', ')));
  if (opt('pairs')) for (const k of names) { const g = G[k], L = S.flat().flatMap((o, i) => o[k].map((x) => [x, T.flat()[i].n])); if (!L[0] || typeof L[0][0] === 'string') continue; const P = []; const r = new Rng(3); for (let i = 0; i < 60000; i++) { const a = r.pick(L), b = r.pick(L); if (a === b || a[0].t !== b[0].t) continue; const v = a[0].m ? cover(a[0].m, b[0].m) : Math.sqrt(a[0].v.reduce((s, v, q) => s + (v - b[0].v[q]) ** 2, 0)); P.push([v, `${a[1]} ${name(a[0])}`, `${b[1]} ${name(b[0])}`]); } P.sort((a, b) => a[0] - b[0]); const had = new Set(); console.log(k, 'parts at 1 5 25 50 75 95 99 %:', [1, 5, 25, 50, 75, 95, 99].map((q) => P[P.length * q / 100 | 0][0].toFixed(2)).join(' ')); const lim = g.alike ?? g.near; for (const p of P.filter((x) => Math.abs(x[0] - lim) < 0.03 && !had.has(x[0]) && had.add(x[0])).slice(0, 14)) console.log('   ', p[0].toFixed(2), p[1], '|', p[2]); }
  console.log(`${R.worlds} worlds in ${((performance.now() - t0) / 1000).toFixed(0)} s\n\n${'group'.padEnd(10)}score ${old ? 'change ' : ''} different  even  next%   seen after 3 5 10 20 %   most often (share of worlds)`);
  for (const k of names) { const g = R.groups[k], o = old?.groups[k]; console.log(`${k.padEnd(10)}${g.score.toFixed(0).padStart(5)} ${old ? d(g.score, o?.score).padStart(6) + ' ' : ''}${String(g.different).padStart(8)}   ${g.even.toFixed(2).padStart(6)} ${pc(g.next).padStart(5)}     ${g.seen.map(pc).map((x) => x.padStart(4)).join('')}         ${g.top.slice(0, 4).map((t) => `${t[0]} ${pc(t[1])}%`).join(', ')}`); }
  { const F = ['trees', 'small', 'animals'].filter((k) => names.includes(k)), L = F.map((k) => measure({ ...G[k], fine: true }, S.map((L) => L.map((o) => o[k]))).score); if (F.length) console.log(`\n(a second count, not in the score: with each way to stand of the shared form (essence/order.js) as a recipe of its own  ${F.map((k, i) => `${k} ${L[i].toFixed(0)}`).join('  ')}  ALL ${(R.score + F.reduce((a, k, i) => a + G[k].w * (L[i] - R.groups[k].score), 0) / W).toFixed(1)})`); }
  console.log(`\nALL ${R.score.toFixed(1)} of 100${old ? ` (${d(R.score, was)})` : ''}   of a world has been met before after 3, 5, 10, 20 worlds: ${R.seen.map(pc).join(' ')} %   any two worlds share ${pc(R.pair)} %`); console.log('nearest', R.nearest.slice(0, 5).map((p) => `${p[1]} and ${p[2]} ${pc(p[0])}% (${p[3].join(' ')})`).join('\n        '));
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify(R, (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v), 1));
}
