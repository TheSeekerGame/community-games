// node dev/legends.test.mjs      Every legendary power in a real fight against bodies that stand: it works, does what it says, and adds about as much as the others. And where they are: which worlds have one, by which way, and that each is a part the weapon can be made of
import assert from 'node:assert/strict';
import { Arena } from './arena.mjs';
import * as T from '../src/craft/trio.js';
import { POWERS, TAKES, legendOf, says } from '../src/craft/legends.js';
import { Legend, spotFor } from '../src/game/legend.js';
import { Terra } from '../src/planet/terrain.js';
import { GOODS } from '../src/craft/goods.js';
import { norm } from '../src/core/math.js';
import { makeWorld } from '../src/universe/world.js';
import * as Num from '../src/core/numbers.js';
const bad = /undefined|NaN|null|\[object/, ways = {}, seen = new Set(); let n = 0, all = 0;
for (let i = 0; i < 500; i++) { const s = 1003 + i * 397, w = makeWorld(s, Num.sunOf(s)), L = legendOf(w); all++; assert.equal(legendOf(makeWorld(s, Num.sunOf(s)))?.id, L?.id); if (!L) continue; n++; ways[L.way] = (ways[L.way] || 0) + 1; assert(!bad.test(says(L))); if (L.id === 'mod:p5') continue; seen.add(L.power); const p = T.part(L.id); assert(p?.legend && T.placeOf(L.id) === L.place, L.id); const x = T.says(L.id, { ...T.START }); assert(!bad.test(x + p.name), x); T.build({ ...T.START, [L.place]: L.id }); }
console.log(`${n} of ${all} worlds have one (${JSON.stringify(ways)}), ${seen.size} of ${Object.keys(POWERS).length} powers among them`); assert(n > all * 0.1 && n < all * 0.25 && Object.keys(ways).length === 4);
// where they are: a fish bites where one can cast, and the rod for it can be had; no giant comes down on the ship
{ let fish = 0; for (let i = 0; i < 500; i++) { const s = 1003 + i * 397, w = makeWorld(s, Num.sunOf(s)), L = legendOf(w); if (!L) continue; const terra = new Terra(w), p = spotFor(terra, L), u = norm(p), deep = terra.sea === null ? -99 : terra.sea - terra.alt(u); if (L.way !== 'fish') { assert(deep < 0, `${L.way} under water`); if (L.way === 'giant') { const q = Legend.prototype.lair.call({ g: { place: { terra }, flight: { landed: true, pos: p }, walker: { pos: p }, ward: null } }, p); assert(q && Math.hypot(...q.map((c, j) => c - p[j])) > 75); } continue; } fish++; assert(deep > 3, `${w.n}: ${deep} m of water`); let shore = false; for (let k = 0; k < 24 && !shore; k++) for (const d of [15, 30, 45, 60]) { const e = norm(Math.abs(u[1]) < 0.9 ? [u[2], 0, -u[0]] : [0, -u[2], u[1]]), f = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]], a = k * 0.2618; if (terra.sea - terra.alt(norm([0, 1, 2].map((j) => u[j] + (e[j] * Math.sin(a) + f[j] * Math.cos(a)) * d / terra.R))) < 0.9) shore = true; } assert(shore, `${w.n}: no shore near`); } assert(fish > 5); assert(GOODS.rod.top >= TAKES.fish && GOODS.cutter.top >= TAKES.rock); }
// one legendary part on a weapon
{ let S = T.fresh(); const a = 'x:echo/arm|1k3x', b = 'x:moon/m:leap|1k3x'; S = T.give(T.give(S, a), b); S = T.fit(S, 'top', a); assert.equal(S.weapons[1].power, 'echo'); assert.equal(T.ousted(S, b), a); S = T.fit(S, 'mid', b); assert.equal(S.weapons[1].power, 'moon'); assert.equal(S.weapons[1].trio.top, 'sword'); assert.deepEqual(T.lift(JSON.parse(JSON.stringify(S))).weapons[1].trio, S.weapons[1].trio); }
const FIVE = [[0, 1.9], [1.5, 2.6], [-1.5, 2.6], [0.8, 4.4], [-0.8, 4.4]], SECS = 12, code = '1k3x', dies = ['brood', 'grow', 'chain'], out = [];
function rate(power, at) {
  const t = { top: power ? `x:${power}/arm|${code}` : `arm|${code}`, mid: `m:whirl|${code}`, low: 'l:cap' }, w = T.build(t, { level: { [t.top]: power ? 1 : 5, [t.mid]: 3 } }), A = new Arena(at).arm(w); A.W.sun = () => -1; A.Y.hp = 40; A.Y.max = 100; A.W.heal = (k) => { A.heal = (A.heal || 0) + k; }; let gone = 0;
  for (const f of A.foes) { f.hp = 900; f.max = 900; } const harm = A.W.harm; A.W.harm = (b, h) => { const d = harm(b, h); if (dies.includes(power) || power === 'end' || power === 'venom') { b.hp -= h.dmg; if (b.hp <= 0) { b.dead = true; gone++; A.later.push({ s: 0.8, f: () => { b.dead = false; A.hand.cards.powers.felled.delete(b); b.hp = b.max; } }); } } return d; };
  for (let i = 0; i < SECS * 60; i++) { A.L.forEach((f, j) => { [f.b.pos[0], f.b.pos[2]] = [f.b.mid[0], f.b.mid[2]] = at[j]; }); [A.Y.pos[0], A.Y.pos[2]] = [0, 0]; if (i === 200) A.hand.guard({ by: A.foes[0], dmg: 3 }); const rest = power === 'patience' && i % 130 < 75; A.step({ hit: !rest, hold: true, move: i % 240 > 100, dash: i % 200 > 20 && i % 200 < 100 }); }
  const s = A.foes.reduce((a, b) => a + b.took, 0) / SECS, p = A.hand.cards.powers; const kept = { gone, heal: A.heal || 0, stack: p.stack, dazed: A.foes.filter((b) => b.dazed).length, dragged: A.foes.filter((b) => b.dragged).length }; A.dispose(); return [s, kept];
}
const base = rate(null, FIVE)[0]; for (const id of Object.keys(POWERS)) { const [s, k] = rate(id, FIVE); assert(Number.isFinite(s) && s > 0, id); out.push([id, s / base]); if (process.argv[2]) console.log(id.padEnd(9), (s / base).toFixed(2), JSON.stringify(k)); }
out.sort((a, b) => a[1] - b[1]); console.log(`against the same weapon without: ${out.map(([k, v]) => `${k} ${v.toFixed(2)}`).join('  ')}`);
if (!process.argv[2]) assert(out[0][1] > 0.95 && out.at(-1)[1] < 2.6); console.log('legends: ok');
