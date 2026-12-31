// node dev/start.test.mjs: a new player's first hour, reckoned. What stands about the real first landing, a walk from one thing to the nearest next one, the beam as long as it takes:
// every goal up to the dome can be paid with that, in the order it is asked for, and in the time that is planned (handoff/craft/BUILD.md, section 4)
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { Builder } from '../src/planet/build.js';
import { faceOf } from '../src/planet/cube.js';
import { START } from '../src/game/home-sun.js';
import { SITE, STONES } from '../src/game/opening.js';
import { bandOf, kindOf, lootOf } from '../src/craft/matter.js';
import { heapOf } from '../src/craft/heaps.js';
import { Craft } from '../src/craft/gear.js';
import { makeArmor } from '../src/craft/armor.js';
import { give, alter, craft, NEW, EACH, START as BARE } from '../src/craft/trio.js';
import { PIECES } from '../src/craft/build.js';
import { GOALS } from '../src/game/goals.js';
import { norm } from '../src/core/math.js';
N.build(); const w = makeSystem(START).bodies.find((b) => b.world.seed === STONES.seed).world, eco = ecologyOf(w), B = new Builder(w, eco), R = w.radius, at = (d) => { const u = norm(d), r = R + B.T.sample(...u).alt; return u.map((v) => v * r); }, home = at(SITE.dir), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// ---- all there is to cut or pick within SEE of the ship
const SEE = 620, things = [], add = (s, pos) => things.push({ s, pos, h: heapOf({ kind: kindOf(s), species: s.id }), band: bandOf(s), n: lootOf(s) }), L = [...eco.flora, ...eco.minerals].filter((s) => s.role !== 'tuft' && s.veil < 0 && !s.scenery && !s.niche.under && s.role !== 'giant'), u = norm(SITE.dir), E = norm([u[2], 0, -u[0]]), F = [u[1] * E[2] - u[2] * E[1], u[2] * E[0] - u[0] * E[2], u[0] * E[1] - u[1] * E[0]];
for (const [roles, cell] of [[['tree'], 155], [['stone', 'crystal'], 78], [['flower', 'shrub'], 39]]) {
  const S = L.filter((s) => roles.includes(s.role)), lvl = Math.round(Math.log2(Math.PI / 2 * R / cell)), n = 2 ** lvl, size = Math.PI / 2 * R / n, seen = new Set(), k = Math.ceil((cell < 50 ? 60 : SEE) / size * 1.6), on = (v) => Math.min(n - 1, Math.max(0, Math.floor((v + 1) / 2 * n)));
  for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) { const f = faceOf(u.map((v, q) => v * R + E[q] * i * size * 0.62 + F[q] * j * size * 0.62), [0, 0, 0]), x = on(f[1]), y = on(f[2]), key = `${f[0]},${x},${y}`; if (seen.has(key)) continue; seen.add(key); const r = B.scatter(f[0], lvl, x, y, S); r.sets.forEach((s, q) => { for (let m = 0; m < s.length; m += 8) { const p = [0, 1, 2].map((c) => s[m + c] + r.center[c]); if (far(p, home) < SEE) add(S[q], p); } }); }
}
for (const [k, L] of [['loose', STONES.at], ['ore', STONES.ore]]) for (const d of L) add(eco.minerals.find((s) => s[k]), at(d));
// ---- the walk. Slower than one can run (6.7 m/s), for one looks about; LOOK: seconds to find and aim at the next one
const PACE = 4.2, LOOK = 2.5, C = new Craft(), bag = []; let t = 60, pos = home; const log = [], has = (h) => bag.reduce((n, x) => n + (x.kind === h ? x.count : 0), 0), put = (kind, count) => { const x = bag.find((y) => y.kind === kind); if (x) x.count += count; else bag.push({ kind, count, species: 1, seed: 1, tint: [0.5, 0.5, 0.5], props: {} }); }, walk = (p) => { t += far(pos, p) / PACE; pos = p; };
const get = (h, n) => { while (has(h) < n) { let b = null, m = 1e9; for (const x of things) if (x.h === h && x.band <= C.level('cutter')) { const d = far(x.pos, pos); if (d < m) { m = d; b = x; } } assert(b, `${h}: nothing left within ${SEE} m`); walk(b.pos); t += LOOK + (b.band ? (b.s.loose ? 0.9 : 1.5) + 0.7 * b.band + (b.s.role === 'tree' ? 1 : 0.2) : 0.4) / C.stat('cutter', 'speed'); put(h, b.n); things.splice(things.indexOf(b), 1); } }, done = (id) => log.push([id, t / 60]);
const order = (id) => { assert(C.open().some((x) => (x.id || x) === id), `${id} is not in the shop yet`); for (const [h, n] of C.next(id).price) get(h, n); assert(C.order([id], bag), id); C.parcel.length = 0; t += 25; };
// parts of enemies: the first stands 130 to 190 m from the ship, others meet one on the way
let parts = 0; const fight = (first) => { if (first) walk(at(home.map((v, i) => v + E[i] * 160))); t += first ? 45 : 110; parts += 2; }, card = () => { fight(); fight(); get('metal', EACH); walk(home); C.arms = alter(give(C.arms, 'm:leap'), '1', { ...BARE, mid: 'm:leap' }, () => EACH).S; bag.find((x) => x.kind === 'metal').count -= EACH; t += 40; }, build = (type) => { const n = PIECES[type].n; get('metal', n); bag.find((x) => x.kind === 'metal').count -= n; t += 30; };
const DO = { scan() { t += 5; }, stone() { get('stone', C.next('cutter').price[0][1]); }, grip() { get('wood', C.next('cutter').price[1][1]); }, cutter() { order('cutter'); }, parcel() { t += 6; }, metal() { get('metal', 1); }, enemy() { fight(true); }, arm: card, second() { get('metal', NEW); walk(home); C.arms = craft(C.arms, BARE, () => NEW).S; bag.find((x) => x.kind === 'metal').count -= NEW; t += 20; }, armor() { get('wood', 6); walk(home); C.arms = makeArmor(C.arms, { at: 'boots', m: 'wood', p: null }, () => 6).S; bag.find((x) => x.kind === 'wood').count -= 6; t += 20; }, potion() { get('plant', 3); walk(home); t += 30; }, drink() { t += 8; }, cutter3() { order('cutter'); }, bike() { order('bike'); }, ride() { t += 5; }, power() { fight(); }, pocket() { order('pocket'); }, laid() { t += 10; }, cave() { t += 240; }, animal() { t += 40; }, cutter4() { order('cutter'); }, rod() { order('rod'); }, fish() { t += 120; }, builder() { order('builder'); }, dome() { build('dome1'); }, collector() { build('collector'); }, belt() { build('box'); build('belt'); }, refiner() { build('refiner'); } };
for (const q of GOALS) { if (q.id === 'tow') continue; if (!DO[q.id]) break; DO[q.id](); done(q.id); } const T = Object.fromEntries(log); console.log(log.map(([id, m]) => `${id} ${m.toFixed(1)}`).join('   '));
assert.equal(log.at(-1)[0], 'refiner', 'and nothing is asked before it that this script does not know'); for (const [id, m] of [['cutter', 4.5], ['arm', 10], ['potion', 15], ['bike', 22], ['power', 32], ['dome', 65]]) assert(T[id] <= m, `${id} at ${T[id].toFixed(1)}, planned by ${m}`); console.log('ok');
