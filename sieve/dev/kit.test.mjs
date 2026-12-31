// The page of all one has and wears, and the bench for armor, without a browser: what a press does to the save (src/ui/kit.js, src/ui/smith.js on craft/trio.js, craft/armor.js).      node dev/kit.test.mjs
import assert from 'node:assert/strict';
import { El } from './dom.mjs';
globalThis.addEventListener = globalThis.removeEventListener = () => {};
const { Kit } = await import('../src/ui/kit.js'), { Smith } = await import('../src/ui/smith.js'), { bench } = await import('../src/ui/frame.js'), { Craft } = await import('../src/craft/gear.js'), { have, pay } = await import('../src/craft/heaps.js'), T = await import('../src/craft/trio.js'), A = await import('../src/craft/armor.js');
const raw = (kind, count) => ({ kind, species: 7, seed: 7, count, props: {}, name: kind }), pot = (id) => ({ key: `${id}.1`, id, k: 1, secs: 26, tint: [1, 0, 0], name: `${id} potion` });
function stage({ touch = false, W = 720, H = 450, aboard = true, bag = [] } = {}) {
  const C = new Craft(), said = [], went = [], belt = [null, null], stock = [], d = { craft: C, items: bag, belt, stock, aboard, have: (k) => have(bag, k), where: () => 'There', place: () => 'Home', actions: () => [{ id: 'drop', label: 'drop' }], onAction: (id) => went.push(id), onBench: (n) => went.push(n), onArm: (r) => { if (!r || (r.pay?.length && !pay(bag, r.pay))) return false; C.arms = r.S; return true; }, onPut: (i, k) => { const j = stock.findIndex((x) => x.potion.key === k); if (j < 0) return false; const was = belt[i]; belt[i] = stock.splice(j, 1)[0]; if (was) stock.push(was); return true; } };
  const ui = { u: 2, W, H, calm: true, settings: {}, sources: {}, touchscreen: touch, view: {}, bus: { emit: (t) => said.push(t) }, pick() {}, turn: (n) => went.push(n), back() {}, close: () => went.push('close') }, pv = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}) }); return { C, said, went, belt, stock, d, ui, open: (K) => { const p = new K(ui, d); p.pv = pv; p.fit(); p.draw(); return p; } };
}
const click = (b) => b.on.click({ stopPropagation() {}, preventDefault() {} }), low = 'l:ice', gear = (C, at, m, p = null) => { const r = A.makeArmor(C.arms, { at, m, p }, () => 99); C.arms = r.S; return r.k; };
{ // empty frames, an empty grid that says where things come from
  const s = stage(), p = s.open(Kit); assert.equal(Object.keys(p.frames).length, 8); assert(/Health 100/.test(p.hp_.textContent)); p.frame('boots'); assert(/crafted at the workbench/.test(p.grid_.textContent)); assert(p.back() && !p.aim && !p.back(), 'one step back, then out');
}
{ // a press puts on: armor, weapons into the empty hand first, potions; what was there lies in the grid
  const s = stage({ bag: [raw('metal', 20)] }), C = s.C; C.arms = T.give(C.arms, low); gear(C, 'boots', 'wood'); const k = gear(C, 'boots', 'metal', low), w = T.craft(C.arms, T.START, () => 99); C.arms = w.S; const w3 = T.craft(C.arms, T.START, () => 99); C.arms = w3.S; s.stock.push({ potion: pot('fire'), n: 2 }, { potion: pot('run'), n: 1 }, { potion: pot('ice'), n: 1 }); const p = s.open(Kit), of = (u) => p.cells.get(u);
  assert.equal(C.body.life, 108); const c = p.card(p.things('armor')[0], '', p.on('boots')).textContent; assert(/Health \+30 \(\+22\)/.test(c) && /Dashing freezes the ground\./.test(c) && /Jump 2\.3 m/.test(c), c); click(of(`a${k}`)); assert.equal(C.arms.wears.boots, k); assert.equal(C.body.life, 130); assert.equal(C.body.gifts[0].gift.when, 'dashing'); assert.equal(p.things('armor').length, 1);
  assert.deepEqual(C.arms.worn, ['1', w.k]); p.frame('w1'); assert.equal(p.tab, 'Weapons'); click(of(`w${w3.k}`)); assert.deepEqual(C.arms.worn, ['1', w3.k]); assert.equal(p.aim, null); assert.equal(C.arms.on, '1'); p.key('KeyQ', {}); assert.equal(C.arms.on, w3.k, 'Q swaps here too');
  p.tab = 'All'; p.draw(); click(of('pfire.1')); click(of('prun.1')); assert.deepEqual(s.belt.map((b) => b.potion.id), ['fire', 'run']); p.frame('p1'); click(of('pice.1')); assert.deepEqual(s.belt.map((b) => b.potion.id), ['fire', 'ice']); assert.equal(s.stock[0].potion.id, 'run');
  p.tab = 'All'; p.draw(); const m = p.things('item')[0]; p.press(m, of(m.u)); assert(p.pin && /Metal/.test(p.tip_.textContent) && /Drop/.test(p.tip_.textContent), p.tip_.textContent); assert(p.back() && !p.pin); p.key('KeyK', {}); assert.equal(s.went.at(-1), 'forge');
}
{ // with thumbs: first the card, then Equip
  const s = stage({ touch: true, W: 195, H: 422 }), C = s.C; gear(C, 'visor', 'wood'); const k = gear(C, 'visor', 'stone'), p = s.open(Kit), b = p.cells.get(`a${k}`); assert(p.up); click(b); assert(p.pin && C.arms.wears.visor !== k); click(p.tip_.querySelectorAll('.kbig')[0]); assert.equal(C.arms.wears.visor, k); assert(!p.pin);
}
{ // the bench: a new piece, paid once one says so; another matter, another part, back again
  bench.at = 'chest'; const s = stage({ bag: [raw('wood', 12), raw('metal', 30)] }), C = s.C; C.arms = T.give(C.arms, low); const p = s.open(Smith), it = (id) => p.pool.querySelectorAll('.wit').find((b) => b.id_ === id); assert.equal(p.gun_, 'new'); assert.equal(p.draft.m, 'metal', 'metal, while there is enough'); p.open('p'); click(it(low)); assert.equal(p.q.p, low); assert.equal(have(s.d.items, 'metal'), 30); p.key('KeyC', {}); const k = p.gun_; assert(C.arms.gear[k] && C.arms.wears.chest === k, 'made and worn'); assert.equal(have(s.d.items, 'metal'), 20); assert.equal(C.body.gifts[0].gift.when, 'hurt');
  p.open('m'); click(it('wood')); assert(p.draft && p.back() && !p.at && p.back() && !p.draft, 'undone'); p.open('m'); click(it('crystal')); assert(!p.draft && s.said.includes('ui-no')); click(it('wood')); p.key('KeyC', {}); assert.equal(C.arms.gear[k].m, 'wood'); assert.equal(have(s.d.items, 'wood'), 2);
  p.gun('new'); p.key('KeyC', {}); assert(p.gun_ !== k && C.arms.wears.chest === k, 'the second lies in the bag'); p.key('KeyG', {}); assert.equal(C.arms.wears.chest, p.gun_, 'until one puts it on');
}
console.log('equipment and armor bench: ok'); process.exit(0);
