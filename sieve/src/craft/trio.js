// A weapon is three parts: top, middle, bottom. This says what every part is and what three of them make together; fight/ then takes the weapon as craft/weapon.js describes it. Pure; runs in node (dev/trio.test.mjs).
//
// PART     an id. top: 'sword', 'hammer.stone' (made, or found: a look of fight/looks.js) or 'claw|code' (off a beast, craft/parts.js)      mid: 'm:rod' or 'm:leap+stun|code'      low: 'l:cap' or 'l:disc+ricochet|code': what it does stands in it, the code says of whom it is
//   part(id) -> { id, place, name, line-parts.., cards, tier, hide, el, body, glow, look, long (mid: metres), nums, base (levels it has by itself), genes, organ } | null
//      top: how one hits. mid: how long the weapon is, and the special attack. low: one thing more. One part does one thing
//   says(id, t) -> 'one plain line' of what the part does on the weapon t { top, mid, low }
// WEAPON   build(t, S) -> the weapon with .trio = t, .name, .nums      its kind follows from the top and from how long the middle is      stats(w) -> { speed, damage, reach } 0..1
// STORE    fresh() -> S = { v: 4, on, weapons: { 1, 2, 3 }, have: { id: 1 }, level: { id: n }, from: { id: whose }, seen }      a part one has can be on every weapon at once; its level goes with it
//   owned(S, place) -> [id], the best first      give(S, id, from) -> S: one more of the same makes it a level better      fit(S, place, id), first(S, slot) (a new weapon), turn(S, slot) -> S
//   price(S, id, have) -> bill      raise(S, id, have) -> { S, pay } | null      levels have no end; past TOP a level does less
//   MAKE: parts one makes of what lies in the bag: makes(S, place) -> [id] those one has not got      make(S, id, have) -> { S, pay } | null
//   lift(S) -> S, from a store of before
import { Rng } from '../core/hash.js';
import { partOf, baseOf, codeIn, codeFrom, WHAT, saysGift } from './parts.js';
import { HEADS, CARDS, CROWNS, BODY, card, bare, assemble, force, line, isShot, isMove, isEl, isCrossed, raw } from './weapon.js';
import { bill, enough } from './heaps.js';

export const PLACES = ['top', 'mid', 'low'], NAMES = { top: 'Top', mid: 'Middle', low: 'Bottom' }, TOP = 5, START = { top: 'sword', mid: 'm:rod', low: 'l:cap' };
export const placeOf = (id) => (id.startsWith('m:') ? 'mid' : id.startsWith('l:') ? 'low' : 'top');
// what a top is, with a short and with a long middle: [kind, name] each. The kind is the set of movements
const SORT = { sword: 'edge', spear: 'point', hammer: 'heavy', claw: 'heavy', door: 'heavy', spike: 'point', sting: 'point', horn: 'axe', arm: 'hook', jaws: 'jaws', rotor: 'wheel', lash: 'lash' };
const FORM = { edge: [['blade', 'Sword'], ['scythe', 'Glaive']], heavy: [['axe', 'Mace'], ['maul', 'Hammer']], point: [['blade', 'Dagger'], ['lance', 'Spear']], axe: [['axe', 'Axe'], ['maul', 'Great Axe']], hook: [['blade', 'Sickle'], ['scythe', 'Scythe']], jaws: [['claws', 'Claws'], ['lance', 'Fork']], wheel: [['saw', 'Saw'], ['saw', 'Long Saw']], lash: [['whip', 'Whip'], ['whip', 'Long Whip']] };
export const LONG = 0.45, NATIVE = { edge: 'blade', point: 'lance', heavy: 'maul', axe: 'axe', hook: 'scythe', jaws: 'claws', wheel: 'saw', lash: 'whip' };      // NATIVE: as what its shape was made (fight/looks.js)
export const sortOf = (top) => SORT[baseOf(top).split('.')[0]];

// ---- parts that people make, or have left behind. price: [[heap, n]]. nums: times how fast, how hard, how large
const LOOK = { plates: ['Steel', 0, {}], stone: ['Stone', 'stun', { dmg: 1.18, rate: 0.88 }], ferro: ['Magnetic', 'swell', {}], graft: ['Shell', 'drain', {}], ring: ['Ringed', 'after', { dmg: 0.95 }], fork: ['Twin', 'stun', { rate: 1.05 }], sieve: ['Skeletal', 'quick', { dmg: 0.95 }], rods: ['Piston', 'push', { dmg: 1.1, rate: 0.94 }], slab: ['Crystal', 'mark', { rate: 1.06, dmg: 0.96 }], rule: ['Folding', 'long', { rate: 0.95 }], wire: ['Wire', 'quick', { dmg: 0.92 }] }, NOUN = { sword: 'Blade', spear: 'Tip', hammer: 'Head' };
export const MAKE = {
  'hammer.stone': [['stone', 20], ['wood', 8]], 'spear.plates': [['metal', 12], ['wood', 6]], 'sword.slab': [['crystal', 14], ['metal', 8]],
  'm:pole': [['wood', 16]], 'm:grip': [['metal', 10], ['wood', 4]], 'm:piston': [['metal', 24], ['crystal', 6]],
  'l:weight': [['stone', 24], ['metal', 6]], 'l:spark': [['crystal', 18], ['metal', 12]],
};
const HAND = {      // the middles and bottoms among them
  'm:rod': { name: 'Short Rod', cards: ['lunge'], long: 0.2 }, 'm:pole': { name: 'Wooden Pole', cards: ['whirl'], long: 0.78, nums: { rate: 0.95 } }, 'm:grip': { name: 'Steel Grip', cards: ['flurry'], long: 0.26, nums: { rate: 1.05 } }, 'm:piston': { name: 'Piston', cards: ['slam'], long: 0.62, nums: { dmg: 1.12, rate: 0.92 } },
  'l:cap': { name: 'Steel Cap', cards: [], organ: 'cap' }, 'l:weight': { name: 'Counterweight', cards: ['quick'], organ: 'weight' }, 'l:spark': { name: 'Crystal Cell', cards: ['bolt'], organ: 'lens' },
};
// ---- parts of beasts
const HOW_ = { plated: { dmg: 1.05, rate: 0.96 }, flesh: { dmg: 1.03 }, crystal: { rate: 1.05 }, jelly: { rate: 1.03 }, dark: { dmg: 1.04 } }, MADE = { plated: 'Armored', flesh: 'Bone', crystal: 'Crystal', jelly: 'Jelly', dark: 'Dark' }, LIMB = { plated: ['Leg', 'Tail'], flesh: ['Shin', 'Spine'], crystal: ['Shaft', 'Prism'], jelly: ['Tendon', 'Stalk'], dark: ['Stem', 'Vine'] };
const ORGAN = { ball: 'gland', wave: 'fin', disc: 'coil', needle: 'quills', bolt: 'lens', mine: 'core', ring: 'coil', throw: 'fin', rain: 'quills', post: 'barrel', big: 'plate', stun: 'plate', shell: 'plate', mirror: 'plate', charge: 'coil', quick: 'fin', cut: 'fin', drain: 'gland', swell: 'gland', trail: 'gland', mark: 'lens', ready: 'coil', after: 'core', blink: 'core', long: 'quills', riposte: 'quills', hold: 'coil', quake: 'plate', push: 'plate' }, WHOSE = { stones: 'plate', blast: 'core', pool: 'gland', pull: 'core', shards: 'quills', bolt: 'lens', rain: 'quills', daze: 'coil', chill: 'fin', quake: 'plate', lift: 'fin', heal: 'gland', shield: 'plate', power: 'coil', ghost: 'core', ready: 'coil' }, SAID = { gland: 'Gland', fin: 'Fin', coil: 'Coil', quills: 'Quills', lens: 'Eye', core: 'Heart', barrel: 'Vent', plate: 'Plate' };
const IS = { ball: 'Blast', wave: 'Shockwave', disc: 'Disc', needle: 'Arrow', bolt: 'Lightning', mine: 'Mine', ring: 'Nova', throw: 'Throwing', rain: 'Meteor', post: 'Turret', big: 'Giant', long: 'Reaching', twin: 'Twin', quick: 'Swift', swell: 'Growing', hold: 'Charging', after: 'Shadow', shell: 'Guard', riposte: 'Counter', chase: 'Hunting', ready: 'Recharging', drain: 'Healing', stun: 'Stunning', lift: 'Launching', push: 'Pushing', mark: 'Bursting', tie: 'Linking', acid: 'Acid', fire: 'Fire', ice: 'Ice', shock: 'Shock', quake: 'Quake', cut: 'Cutting', blink: 'Teleport', trail: 'Trail', mirror: 'Mirror', charge: 'Power', echo: 'Echo', titan: 'Titan', host: 'Host', sky: 'Sky', break: 'Eruption', split: 'Splitting', ricochet: 'Bouncing', seek: 'Homing', return: 'Returning', orbit: 'Orbiting', repeat: 'Double', every: 'Rapid', pool: 'Toxic', burst: 'Bursting', spread: 'Spreading', shatter: 'Shattering', crash: 'Crushing', light: 'Igniting' };
const mixed = (L) => { const o = { rate: 1, dmg: 1, size: 1, long: 1 }; for (const n of L) for (const k in o) o[k] *= n?.[k] || 1; return o; }, round = (v) => Math.round(v * 1000) / 1000;
const kept = new Map(), known = (id) => { const c = id.split('|')[0].slice(2); return c && c.split('+').every((x) => card(x)); };
export function part(id) {
  if (typeof id !== 'string') return null; let p = kept.get(id); if (p !== undefined) return p; const place = placeOf(id), H = HAND[id]; p = null;
  if (H) p = { tier: -1, base: 0, nums: {}, ...H };
  else if (place === 'top') { const [b, look] = id.split('.'), own = partOf(id), I = HEADS[baseOf(b)]; if (own) p = { name: `${{ fire: 'Fire', ice: 'Ice', shock: 'Electric', acid: 'Acid' }[own.el] || MADE[own.hide]} ${own.name.split(' ').at(-1)}`, cards: [own.hit].filter(Boolean), tier: own.tier, hide: own.hide, el: own.el, body: own.body, glow: own.glow, genes: own.genes, nums: own.nums, base: 1 + own.tier }; else if (NOUN[b] && (look === undefined || LOOK[look])) { const [n, c, nums] = LOOK[look || 'plates']; p = { name: `${n} ${NOUN[b]}`, look: look || 'plates', cards: c ? [c] : [], nums, tier: -1, base: look && !MAKE[id] ? 2 : 0 }; } else if (I && !id.includes('|') && !look) p = { name: I.name, cards: (I.hit || []).slice(0, 1), nums: {}, tier: 0, base: 1 }; }
  else if (known(id)) {
    const c = codeIn(id) || { shape: 7, hide: 'flesh', el: '', tier: 0, body: [0.2, 0.16, 0.13], glow: [0.7, 0.5, 0.3] }, cards = id.split('|')[0].slice(2).split('+'), G = new Rng(c.shape, `limb ${place}`), genes = { form: G.int(0, 1), bend: G.next() * 2 - 1, thick: G.next() * 2 - 1, wave: G.next(), count: G.next(), grown: G.next(), pale: G.next(), seed: c.shape, turn: G.next() }, big = G.next(), nums = HOW_[c.hide];
    if (place === 'mid' && isMove(cards[0])) { const long = big < 0.45 ? 0.18 + big * 0.36 : 0.56 + (big - 0.45) * 0.52; p = { name: `${long > 0.75 ? 'Long ' : ''}${MADE[c.hide]} ${LIMB[c.hide][genes.form]}`, cards, long: round(long), nums: mixed([nums, { rate: 1.07 - 0.17 * long, dmg: 0.98 + 0.08 * long }]) }; }
    else if (place === 'low') { const x = cards.at(-1), g = CARDS[x]?.gift, o = g ? WHOSE[g.what] : ORGAN[x] || ORGAN[cards[0]] || (isEl(cards[0]) ? 'gland' : ['core', 'fin', 'quills', 'plate'][c.shape % 4]); p = { name: `${g ? WHAT[g.what][1] : IS[x] || IS[cards[0]]} ${SAID[o]}`, cards, organ: o, nums }; }
    if (p) p = { ...p, ...c, genes, base: 1 + c.tier };
  }
  if (p) p = { ...p, id, place }; if (kept.size > 1500) kept.clear(); kept.set(id, p); return p;
}

// ---- the three together
export const levelOf = (S, id) => (part(id)?.base || 0) + (S?.level?.[id] || 0);
const formOf = (t) => FORM[sortOf(t.top)][part(t.mid).long > LONG ? 1 : 0];
export function build(t, S = null) {
  const T = part(t.top), M = part(t.mid), L = part(t.low), [kind, name] = formOf(t), lv = PLACES.map((p) => levelOf(S, t[p])), nums = mixed([T.nums, M.nums, L.nums]); for (const k in nums) nums[k] = round(nums[k]);
  return assemble({ kind, head: t.top, look: T.look || null, hit: T.cards, move: M.cards, low: L.cards, trio: { ...t }, name, nums, tier: L.tier, el: L.el || '', steps: lv.reduce((a, l) => a + Math.min(TOP, l), 0), over: lv.reduce((a, l) => a + Math.max(0, l - TOP), 0) });
}
const span = (v, a, b) => Math.max(0.04, Math.min(1, (v - a) / (b - a)));
export function stats(w) {
  const B = BODY[w.kind], n = w.nums, long = part(w.trio.mid).long, all = [...part(w.trio.top).cards, ...part(w.trio.low).cards], quick = all.includes('quick') ? 1.3 : 1, far = all.includes('long') ? 1.45 : 1;
  return { speed: span(B.rate * n.rate * quick, 0.4, 4.4), damage: span(Math.log(B.hit * n.dmg * n.size ** 0.3 * force(w)), Math.log(0.45), Math.log(34)), reach: span(B.reach * n.long * far * n.size ** 0.5 * (0.8 + 0.36 * long), 1, 7.5) };
}

// ---- in words
const CUTS = { blade: 'Fast three-hit combo', lance: 'Long thrusts', maul: 'Slow, heavy hits', axe: 'Heavy three-hit combo', scythe: 'Wide sweeps', claws: 'Very fast close-range hits', saw: 'Each swing hits several times', whip: 'Long-range hits' };
const SHORT = { drain: 'hits heal you', swell: 'the weapon grows with each hit', quick: 'increased attack speed', push: 'knocks enemies back', stun: 'stuns enemies', shell: 'hits grant a shield', mark: 'the third hit on an enemy explodes', long: 'extended reach', tie: 'linked enemies share damage', after: 'a shadow clone repeats your hits' };
export function says(id, t) {
  const p = part(id), w = build({ ...t, [p.place]: id }), at = (c) => w.parts.find((q) => q.card === c && q.of === p.place)?.at || 'hit'; if (p.place === 'top') return `${CUTS[w.kind]}${p.cards[0] ? `, ${SHORT[p.cards[0]] || ''}` : ''}.`; if (!p.cards.length) return 'No effect.';
  return p.cards.map((c, i) => (CARDS[c]?.gift ? saysGift(CARDS[c].gift, p.el) : i && isEl(c) ? { fire: 'Burns enemies.', ice: 'Freezes enemies.', shock: 'Shocks enemies.', acid: 'Melts armor.' }[c] : line(c, w, at(c)))).join(' ');
}

// ---- what is owned
export const fresh = () => { const S = { v: 4, on: '1', weapons: { 1: null, 2: null, 3: null }, have: {}, level: {}, from: {}, seen: {} }; for (const p of PLACES) S.have[START[p]] = 1; S.weapons[1] = build(START, S); return S; };
// which of them one has not looked at yet; looked: those of a place are seen now
export const news = (S, place) => Object.keys(S.fresh || {}).filter((id) => placeOf(id) === place), looked = (S, place) => ({ ...S, fresh: Object.fromEntries(Object.entries(S.fresh || {}).filter(([id]) => placeOf(id) !== place)) });
const again = (S, W = S.weapons) => ({ ...S, weapons: Object.fromEntries(Object.entries(W).map(([k, w]) => [k, w && build(w.trio, S)])) });      // the levels are in the weapons
export const isStart = (id) => PLACES.some((p) => START[p] === id), found = (S) => Object.keys(S.have).filter((id) => !isStart(id));
export const owned = (S, place) => Object.keys(S.have).filter((id) => placeOf(id) === place && part(id)).sort((a, b) => levelOf(S, b) - levelOf(S, a));
export const has = (S, id) => !!S.have[id];
export function give(S, id, from = '') { if (!part(id)) return S; if (has(S, id)) return again({ ...S, level: { ...S.level, [id]: (S.level[id] || 0) + 1 } }); return { ...S, have: { ...S.have, [id]: 1 }, fresh: { ...S.fresh, [id]: 1 }, ...(from && { from: { ...S.from, [id]: from } }) }; }
export function fit(S, place, id, slot = S.on) { const w = S.weapons[slot]; if (!w || !has(S, id) || placeOf(id) !== place) return null; return { ...S, weapons: { ...S.weapons, [slot]: build({ ...w.trio, [place]: id }, S) } }; }
export const first = (S, slot) => (S.weapons[slot] ? null : { ...S, on: slot, weapons: { ...S.weapons, [slot]: build(START, S) } });
export const turn = (S, slot) => (S.weapons[slot] ? { ...S, on: slot } : null);

const MATTER = { plated: 'plate', flesh: 'sinew', crystal: 'splinter', jelly: 'membrane', dark: 'tissue' };
export function price(S, id, have = null) {      // metal and what such a beast is made of; from the fifth level on rare matter
  const l = levelOf(S, id), p = part(id), own = p.hide ? MATTER[p.hide] : 'crystal'; return bill(l < 4 ? [['metal', 6 + 6 * l], [own, 2 + 2 * l]] : [[own, 3 + l], [`rare${4 + (l - 4 + (p.genes?.seed || 0)) % 8}`, 2 + 2 * (l - 4)]], have);
}
export function raise(S, id, have) { const P = has(S, id) && price(S, id, have); return P && enough(P) ? { S: again({ ...S, level: { ...S.level, [id]: (S.level[id] || 0) + 1 } }), pay: P } : null; }
export const makes = (S, place) => Object.keys(MAKE).filter((id) => placeOf(id) === place && !has(S, id));
export function make(S, id, have) { const P = MAKE[id] && !has(S, id) && bill(MAKE[id], have); return P && enough(P) ? { S: give(S, id), pay: P } : null; }

// ---- what a beast leaves. b: its genome, y: what modules.js yields() says of it: its head, and what else fits its body and what it does
const FIRST = { ricochet: 'disc', seek: 'ball', return: 'disc', orbit: 'ball', repeat: 'needle', pool: 'ball', burst: 'needle', pull: 'ball', every: 'wave', split: 'needle', light: 'mine', spread: 'fire', shatter: 'ice', crash: 'push' };      // what does nothing alone, and what it comes with
export const lowOf = (c, el = '', shot = '') => (CARDS[c]?.gift?.when === 'cold' ? `ice+${c}` : FIRST[c] ? `${c === 'spread' && el ? el : shot && CARDS[c].on.includes('shot') && !CARDS[c].on.includes('dash') ? shot : FIRST[c]}+${c}` : c);
const LAME = { ball: ['burst'], mine: ['burst', 'return', 'orbit', 'ricochet'], bolt: ['orbit', 'return', 'seek'], ring: ['burst', 'orbit', 'ricochet', 'seek', 'return'], throw: ['return', 'burst'], rain: ['ricochet', 'return', 'orbit', 'seek', 'burst'], post: ['ricochet', 'return', 'orbit', 'burst', 'pull', 'pool'], wave: ['orbit', 'pull'], needle: ['pull'] }, USUAL = { plated: ['slam', 'lunge'], flesh: ['leap', 'flurry'], crystal: ['lunge', 'whirl'], jelly: ['hook', 'whirl'], dark: ['flurry', 'hook'] };
const MORE = ['stun', 'lift', 'push', 'pull', 'drain', 'after', 'shell', 'mark', 'long', 'fire', 'ice', 'shock', 'acid', 'quake', 'tie'];
export function partsOf(b, y, elite = false) {
  const s = b.seed >>> 0, code = codeFrom(b, elite), shot = y.mods.find(isShot) || '', move = y.mods.find(isMove) || (USUAL[b.hide] || USUAL.flesh)[(s >>> 4) % 2], strong = elite || b.cls === 'large' || b.cls === 'mighty', L = [...y.mods, ...(strong ? y.rare : [])].filter((c) => !isMove(c) && (!CROWNS[c] || c === 'echo' || c === 'titan')), R = L.filter((c) => FIRST[c] || CROWNS[c] || CARDS[c]?.gift), from = strong && R.length && s % 3 ? R : L;
  const c = from[(s >>> 6) % (from.length || 1)] || 'stun', low = lowOf(c, b.element, LAME[shot]?.includes(c) ? '' : shot), side = MORE.filter((x) => (b.element ? x === b.element || !isEl(x) : !isEl(x)) && !(move === 'flurry' && x === 'lift')), own = y.mods.filter((x) => side.includes(x)), extra = strong ? (own.length ? own[(s >>> 8) % own.length] : side[(s >>> 8) % side.length]) : '';
  return { top: y.head && (elite ? codeFrom(b, true, baseOf(y.head)) : y.head), mid: `m:${move}${extra ? `+${extra}` : ''}|${code}`, low: `l:${low}|${code}` };
}

// ---- a store of before: heads are tops; a module becomes a middle or a bottom; how far a weapon had grown goes over to its parts
const own = (h) => h === 'sword' || h === 'spear' || h === 'hammer', given = (S) => S.v !== 3 || ['2', '3'].some((k) => S.weapons?.[k] && !S.weapons[k].head) || !!S.heads?.spear || !!S.heads?.hammer;      // given: from before 2026-12-30, or made into from such a one: all of it had come for nothing, so weapons begin anew (the user's choice). What was won since then stays
const won = (S) => ({ looks: S.looks, seen: {}, weapons: {}, ...(S.v === 3 && { heads: Object.fromEntries([...Object.keys(S.heads || {}), ...Object.values(S.weapons || {}).map((w) => w?.head)].filter((h) => h && !own(h)).map((h) => [h, 1])), mods: Object.fromEntries(Object.entries(S.mods || {}).filter(([c]) => !S.known?.[c])) }) });
export function lift(S) {
  if (!S || S.v === 4) return S ? again(S) : fresh(); if (given(S)) S = won(S); let o = fresh(); const say = (id) => { if (part(id) && !has(o, id)) o = give(o, id); return id; }, topOf = (h) => (h && part(h) ? h : 'sword'), looks = Object.keys(LOOK);
  for (const k of Array.isArray(S.looks) ? S.looks : []) if (LOOK[k] && k !== 'plates') say(`${Object.keys(NOUN)[looks.indexOf(k) % 3]}.${k}`); for (const h in S.heads || {}) say(topOf(h)); const W = {}, lone = (c) => (isMove(c) ? `m:${c}` : card(c) ? `l:${lowOf(c)}` : ''); for (const c in S.mods || {}) if (S.mods[c] > 0 && lone(c)) say(lone(c));
  for (const k of ['1', '2', '3']) { const w = S.weapons?.[k]; if (!w) { W[k] = null; continue; } for (const p of w.parts || []) if (lone(p.card)) say(lone(p.card)); const L = (w.parts || []).map((p) => p.card), move = L.find(isMove), rest = L.filter((c) => !isMove(c) && card(c)), t = { top: say(topOf(w.head || { lance: 'spear.plates', maul: 'hammer.stone' }[w.kind] || 'sword')), mid: move ? `m:${move}` : START.mid, low: rest.length ? `l:${lowOf(rest.at(-1))}` : START.low }; for (const p of PLACES) o.level[t[p]] = Math.max(o.level[t[p]] || 0, Math.ceil((w.steps || 0) / 3) - (part(t[p]).base || 0)); W[k] = t; }
  for (const k in W) if (W[k]) o.weapons[k] = { trio: W[k] }; o.on = o.weapons[S.on] ? S.on : '1'; o.seen = S.seen || {}; return again(o);
}
export { raw, isCrossed };
