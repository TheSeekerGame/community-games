// Old saves in the new game: node dev/convert.test.mjs [1: every broken place, not each seventh]. The saves are made by the published version before it (dev/saves/make.js), nobody's journey.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { convert } from '../src/craft/convert.js';
import { Craft } from '../src/craft/gear.js';
import { GOODS, JOIN } from '../src/craft/goods.js';
import { HEAPS, have, heapOf } from '../src/craft/heaps.js';
import { total, KINDS, lit, offer, grow, take, card, bare } from '../src/craft/weapon.js';
import { renamed } from '../src/game/rename.js';

const STEP = +(process.argv[2] || 7), OLD = JSON.parse(readFileSync(new URL('./saves/old.json', import.meta.url))), copy = (o) => JSON.parse(JSON.stringify(o)), EDGE = { blade: 1, lance: 1.32, maul: 1.9 }, items = (d) => [...(d.satchel || []), ...(d.shelf || []), ...Object.values(d.worlds || {}).flatMap((w) => (w.built || []).flatMap((b) => b.p.flatMap((p) => (p.t === 'collector' ? [] : [...(p.s?.L || []), ...(p.s?.out ? [p.s.out] : []), ...(p.s?.on || []).map((o) => o.it)]))))];
for (const name in OLD) {
  const { save, was } = OLD[name], text = JSON.stringify(save), d = convert(save), C = new Craft(d.craft), S = C.arms; assert.equal(JSON.stringify(save), text, `${name}: the old one stays as it was`); assert.deepEqual(convert(copy(d)), copy(d), `${name}: twice is once`);
  for (const id in was) for (const [k, v] of Object.entries(was[id])) if (GOODS[JOIN[id] || id] && k !== 'level' && k !== 'band') assert(C.stat(id, k, 0) >= v - 1e-9, `${name} ${id}.${k}: ${v} -> ${C.stat(id, k, 0)}`);
  assert.equal(C.level('cutter'), was.cutter.level, name); assert.equal(C.stat('cutter', 'band'), was.cutter.band); for (const id in was) if (GOODS[JOIN[id] || id]) assert(C.has(id), `${name} ${id}`);
  for (const id of C.open()) { const n = C.next(id); assert(Object.entries(n.stats).some(([k, v]) => v > C.stat(id, k, 0)), `${name}: ${id} ${n.mark} would give nothing`); }      // nothing is sold that one has already
  for (const k of KINDS) if (was[k]) { const s = was[k].edge / EDGE[k] * (save.fight.slots.some(Boolean) ? 1.3 : 1), w = S.weapons[k], t = total(w, S); assert(t >= s, `${name} ${k}: ${s} -> ${t}`); assert(w.steps >= 15 || t < s * 1.9 || w.steps < 4, `${name} ${k}: far more than before, ${s} -> ${t}`); console.log(name.padEnd(9), k.padEnd(6), `level ${was[k].level}, ${s.toFixed(1)} -> ${w.steps} upgrades, ${t.toFixed(1)}`, w.parts.map((p) => card(p.card).name).join(', '), Object.values(S.ranks[k]).join(' ')); }
  for (const h in HEAPS) assert(have(items(d), h) >= have(items(save), h), `${name} ${h}: ${have(items(save), h)} -> ${have(items(d), h)}`); assert(!/"(refined|plain|up)":/.test(JSON.stringify(d)), name); assert(d.satchel.every((x) => x.count > 0));
  const n = renamed(copy(d)); assert(!/ \+\d"/.test(JSON.stringify(n)), `${name}: a name with a number`); for (const x of n.satchel) assert(x.name && heapOf(x) === heapOf(d.satchel.find((y) => y.species === x.species && y.kind === x.kind)), x.name);
  if (d.trip?.pack) for (const x of d.satchel) assert((d.trip.pack[`${x.kind} ${x.species}`] || 0) >= x.count, `${name}: ${x.name} could be lost`);
}
{ // free to change: everything out, everything in again, for nothing
  const d = convert(OLD.level8.save), none = () => 0; let S = d.craft.arms; const n = S.weapons.lance.steps; assert.equal(S.on, 'lance'); assert(n > 5 && S.free >= n); S = { ...S, known: {} }; while (S.weapons.lance.parts.length) S = take(S, S.weapons.lance.parts.at(-1).id).S; for (let i = 0; i < n; i++) { const w = S.weapons.lance, at = lit(w), r = offer(w, at).map((c) => grow(S, at, c, none)).find(Boolean); assert(r, `${i} ${at}`); assert.equal(r.pay.length, 0); S = r.S; }
  for (const c of ['ball', 'fire', 'repeat', 'big', 'throw', 'ice', 'orbit', 'hold', 'disc', 'acid', 'split', 'push']) assert(d.craft.arms.known[c], c); assert.equal(have(d.satchel, 'fire'), 3); assert.equal(have(d.satchel, 'ice'), 2); assert.deepEqual(d.craft.came.weapons.map((x) => x.kind).sort(), [...KINDS].sort()); assert.equal(d.trip.won.length, 1);
}
{ const d = convert(OLD.level12.save); assert.equal(d.known.cores, 5); assert.equal(d.craft.came.tools, 14); const P = Object.values(d.worlds).flatMap((w) => w.built || [])[0].p; assert(P.find((p) => p.t === 'refiner') && !P.find((p) => p.t === 'refiner').s && !P.find((p) => p.t === 'belt').s); assert.equal(P.find((p) => p.t === 'collector').s.n, 12); assert.equal(P.find((p) => p.t === 'collector').core, 1); }
{ // nothing in it can stop it: every place of it, one after another, is broken
  const s = copy(OLD.level12.save), bads = {}, bad = [null, undefined, 7, 'x', [], {}, [null, 3, {}], -1, NaN]; let n = 0; const paths = []; const go = (o, p, d) => { if (o && typeof o === 'object' && d < 7) for (const k in o) { paths.push([...p, k]); go(o[k], [...p, k], d + 1); } }; for (const k of ['craft', 'fight', 'satchel', 'shelf', 'known', 'worlds', 'trip']) { paths.push([k]); go(s[k], [k], 1); } s.craft.levels = { blade: 1, boots: 6 }; s.craft.cores = { maul: 1 };      // (weapons that grow far take long)
  for (const [i, p] of paths.entries()) { if (i % STEP) continue; const d = copy(s); let o = d; for (const k of p.slice(0, -1)) o = o[k]; o[p.at(-1)] = bad[i % bad.length]; let r; try { r = convert(d); new Craft(r.craft).save(); } catch (e) { const m = e.stack.split('\n').slice(0, 2).join(' '); bads[m] ||= `${p.join('.')} = ${String(bad[i % bad.length])}`; continue; } assert.equal(r.craft.v, 2); n++; } assert.deepEqual(bads, {}); console.log(n, 'broken saves read');
}
{ // a browser that is full: the old one makes way for the new one, never for nothing
  let room = 0; const M = new Map(), size = (k) => [...M].reduce((n, [q, v]) => n + (q === k ? 0 : v.length), 0); globalThis.localStorage = { getItem: (k) => M.get(k) ?? null, removeItem: (k) => M.delete(k), setItem: (k, v) => { if (size(k) + v.length > room) throw new Error('full'); M.set(k, v); } };
  const { load, store } = await import('../src/game/save.js'), v3 = JSON.stringify(OLD.level4.save), put = (n) => { M.clear(); room = 1e9; localStorage.setItem('sieve.save.v3', v3); room = n; return load(); };
  let d = put(1e6); assert.equal(d.craft.v, 2); assert(store(d)); assert.equal(M.get('sieve.save.v3'), v3); assert.deepEqual(load(), copy(d)); d = put(JSON.stringify(d).length + 10); assert(store(d)); assert(!M.has('sieve.save.v3') && load().craft.v === 2); d = put(v3.length); d.more = 'x'.repeat(v3.length); assert(!store(d)); assert.equal(M.get('sieve.save.v3'), v3, 'it is put back'); delete globalThis.localStorage;
}
assert.equal(convert(null), null); assert.equal(bare('blade').steps, 0); console.log('convert ok');
