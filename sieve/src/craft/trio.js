// A weapon is three parts: top, middle, bottom. This says what every part is and what three of them make together; fight/ then takes the weapon as craft/weapon.js describes it. Pure; runs in node (dev/trio.test.mjs).
//
// PART     an id. top: 'sword', 'hammer.stone' (made, or found: a look of fight/looks.js) or 'claw|code' (off a beast, craft/parts.js)      mid: 'm:rod' or 'm:leap+stun|code'      low: 'l:cap' or 'l:disc+ricochet|code': what it does stands in it, the code says of whom it is
//   part(id) -> { id, place, name, line-parts.., cards, tier, hide, el, body, glow, look, long (mid: metres), nums, base (levels it has by itself), genes, organ } | null
//      top: how one hits. mid: how long the weapon is, and the special attack. low: one thing more. One part does one thing
//   says(id, t) -> 'one plain line' of what the part does on the weapon t { top, mid, low }
// WEAPON   t.r: how rare the metal is it was made of, 0..4 (craft/rarity.js): each step is EDGE more damage
//          build(t, S) -> the weapon with .trio = t, .name, .nums      its kind follows from the top and from how long the middle is      stats(w) -> { speed, damage, reach } 0..1
// STORE    fresh() -> S = { v: 6, on, worn: [k, k | null], weapons: { k: w }, next, have: { id: 1 }, level: { id: n }, from: { id: whose }, seen }      as many weapons as one likes, two of them worn, one of these in the hand (on)
//   a part one has can be on every weapon at once; its level goes with it, and taken off a weapon it is still there
//   owned(S, place) -> [id], the best first      give(S, id, from) -> S: one more of the same makes it a level better      fit(S, place, id, k) -> S, with nothing said of what it costs
//   craft(S, trio, have) -> { S, pay, k } | null: a new weapon, for good      alter(S, k, trio, have) -> { S, pay } | null: another part costs      costs(S, k | null, trio, have) -> bill
//   wear(S, k, i) into the place i (0 1): what was there changes places with it      swapped(S): the other one in the hand      turn(S, k) one that is worn into the hand      rest(S) -> [k] those that lie in the bag
//   price(S, id, have) -> bill      raise(S, id, have) -> { S, pay } | null      levels have no end; past TOP a level does less
//   MAKE: parts one makes of what lies in the bag: makes(S, place) -> [id] those one has not got      make(S, id, have) -> { S, pay } | null
//   lift(S) -> S, from a store of before
import { Rng } from '../core/hash.js';
import { partOf, baseOf, codeIn, codeFrom, WHAT, saysGift } from './parts.js';
import { HEADS, CARDS, CROWNS, BODY, card, bare, assemble, force, line, isShot, isMove, isEl, isCrossed, raw } from './weapon.js';
import { bill, enough, ranked } from './heaps.js';
import { POWERS, plain, powerOf } from './legends.js';
import { clean as cleanArmor } from './armor.js';
import { MODS, all, clean, compile, first as nearest, may, size, swap, take, tell, at } from './tree.js';

export const PLACES = ['top', 'mid', 'low'], NAMES = { top: 'Top', mid: 'Middle', low: 'Bottom' }, TOP = 5, START = { top: 'sword', mid: 'm:rod', low: 'l:cap' };
export const placeOf = (q, id = plain(q)) => (id.startsWith('m:') ? 'mid' : id.startsWith('l:') ? 'low' : 'top');
// what a top is, with a short and with a long middle: [kind, name] each. The kind is the set of movements
const SORT = { sword: 'edge', spear: 'point', hammer: 'heavy', claw: 'heavy', door: 'heavy', spike: 'point', sting: 'point', horn: 'axe', arm: 'hook', jaws: 'jaws', rotor: 'wheel', lash: 'lash', cast: 'cast' };
const FORM = { edge: [['blade', 'Sword'], ['scythe', 'Glaive']], heavy: [['axe', 'Mace'], ['maul', 'Hammer']], point: [['blade', 'Dagger'], ['lance', 'Spear']], axe: [['axe', 'Axe'], ['maul', 'Great Axe']], hook: [['blade', 'Sickle'], ['scythe', 'Scythe']], jaws: [['claws', 'Claws'], ['lance', 'Fork']], wheel: [['saw', 'Saw'], ['saw', 'Long Saw']], lash: [['whip', 'Whip'], ['whip', 'Long Whip']], cast: [['wand', 'Wand'], ['staff', 'Staff']] };
export const LONG = 0.45, NATIVE = { edge: 'blade', point: 'lance', heavy: 'maul', axe: 'axe', hook: 'scythe', jaws: 'claws', wheel: 'saw', lash: 'whip' };      // NATIVE: as what its shape was made (fight/looks.js)
// a top that sends something off: 's:ball.spike|code'. It has the shape of a spike, and what it sends is what that beast has sent
export const isCast = (top) => plain(top).startsWith('s:'), shapeOf = (q) => { const t = plain(q); return isCast(t) ? t.slice(t.indexOf('.') + 1) : t; }, sentBy = (q) => { const t = plain(q); return isCast(t) ? t.slice(2, t.indexOf('.')) : null; };
export const sortOf = (top) => (isCast(top) ? 'cast' : SORT[baseOf(plain(top)).split('.')[0]]);
const SENT = { ball: 'orb', needle: 'arrow', wave: 'shockwave', disc: 'disc', bolt: 'lightning bolt', mine: 'mine', ring: 'nova', rain: 'meteor', post: 'turret' }, HOT = { fire: 'fire', ice: 'ice', shock: 'electric', acid: 'acid' }, BEAM = { edge: 'disc', heavy: 'wave', point: 'needle', axe: 'wave', hook: 'disc', jaws: 'ball', wheel: 'disc', lash: 'bolt' }, OF_MOVE = { slam: 'wave', whirl: 'disc', leap: 'ball', lunge: 'needle', flurry: 'needle', hook: 'ball' }, ON_SHOT = { swell: 'big', after: 'repeat', long: 'pierce' };      // BEAM, OF_MOVE: what flies off once a prism or something that flies is in the tree of a plain one
const sentName = (what, el) => (what === 'bolt' ? (el === 'shock' || !el ? 'lightning bolt' : `${HOT[el]} bolt`) : what === 'ring' ? `${el ? `${HOT[el]} ` : ''}nova` : `${el ? `${HOT[el]} ` : ''}${SENT[what] || 'orb'}`), an = (x) => `${/^[aeiou]/.test(x) ? 'an' : 'a'} ${x}`, THROWS = { needle: 'shoots', bolt: 'calls', ring: 'releases', rain: 'drops', wave: 'sends', mine: 'throws', post: 'sets' };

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
const HOW_ = { plated: { dmg: 1.05, rate: 0.96 }, flesh: { dmg: 1.03 }, crystal: { rate: 1.05 }, jelly: { rate: 1.03 }, dark: { dmg: 1.04 } }, MADE = { plated: 'Armored', flesh: 'Bone', crystal: 'Crystal', jelly: 'Jelly', dark: 'Dark' }, LIMB = { plated: ['Leg', 'Tail'], flesh: ['Shin', 'Spine'], crystal: ['Shaft', 'Rib'], jelly: ['Tendon', 'Stalk'], dark: ['Stem', 'Vine'] };
const ORGAN = { ball: 'gland', wave: 'fin', disc: 'coil', needle: 'quills', bolt: 'lens', mine: 'core', ring: 'coil', throw: 'fin', rain: 'quills', post: 'barrel', big: 'plate', stun: 'plate', shell: 'plate', mirror: 'plate', charge: 'coil', quick: 'fin', cut: 'fin', drain: 'gland', swell: 'gland', trail: 'gland', mark: 'lens', ready: 'coil', after: 'core', blink: 'core', long: 'quills', riposte: 'quills', hold: 'coil', quake: 'plate', push: 'plate' }, WHOSE = { stones: 'plate', blast: 'core', pool: 'gland', pull: 'core', shards: 'quills', bolt: 'lens', rain: 'quills', daze: 'coil', chill: 'fin', quake: 'plate', lift: 'fin', heal: 'gland', shield: 'plate', power: 'coil', ghost: 'core', ready: 'coil' }, SAID = { gland: 'Gland', fin: 'Fin', coil: 'Coil', quills: 'Quills', lens: 'Eye', core: 'Heart', barrel: 'Vent', plate: 'Plate' };
const IS = { ball: 'Blast', wave: 'Shockwave', disc: 'Disc', needle: 'Arrow', bolt: 'Lightning', mine: 'Mine', ring: 'Nova', throw: 'Throwing', rain: 'Meteor', post: 'Turret', big: 'Giant', long: 'Reaching', twin: 'Twin', quick: 'Swift', swell: 'Growing', hold: 'Charging', after: 'Shadow', shell: 'Guard', riposte: 'Counter', chase: 'Hunting', ready: 'Recharging', drain: 'Healing', stun: 'Stunning', lift: 'Launching', push: 'Pushing', mark: 'Bursting', tie: 'Linking', acid: 'Acid', fire: 'Fire', ice: 'Ice', shock: 'Shock', quake: 'Quake', cut: 'Cutting', blink: 'Teleport', trail: 'Trail', mirror: 'Mirror', charge: 'Power', echo: 'Repeating', titan: 'Titan', host: 'Host', sky: 'Sky', break: 'Eruption', split: 'Splitting', ricochet: 'Bouncing', seek: 'Homing', return: 'Returning', orbit: 'Orbiting', repeat: 'Double', every: 'Rapid', pool: 'Toxic', burst: 'Bursting', spread: 'Spreading', shatter: 'Shattering', crash: 'Crushing', light: 'Igniting' };
const mixed = (L) => { const o = { rate: 1, dmg: 1, size: 1, long: 1 }; for (const n of L) for (const k in o) o[k] *= n?.[k] || 1; return o; }, round = (v) => Math.round(v * 1000) / 1000;
const kept = new Map(), known = (id) => { const c = id.split('|')[0].slice(2); return c === 'power' || (c && c.split('+').every((x) => card(x))); };
export function part(id) {
  if (typeof id !== 'string') return null; let p = kept.get(id); if (p !== undefined) return p; const place = placeOf(id), H = HAND[id], power = powerOf(id); p = null; if (power) { const q = part(plain(id)); if (q) { const last = q.name.split(' ').at(-1); p = { ...q, name: `${power.name} ${last}`, power: power.id, legend: true, cards: place === 'mid' ? q.cards.slice(0, 1) : [], base: 5, tier: 2, id }; } if (kept.size > 1500) kept.clear(); kept.set(id, p); return p; }
  if (H) p = { tier: -1, base: 0, nums: {}, ...H };
  else if (place === 'top') { const [b, look] = id.split('.'), cast = isCast(id), own = partOf(shapeOf(id)), I = HEADS[baseOf(b)]; if (own && cast && SENT[sentBy(id)]) p = { name: `${{ fire: 'Fire', ice: 'Ice', shock: 'Electric', acid: 'Acid' }[own.el] || MADE[own.hide]} ${{ spike: 'Rod', sting: 'Spire', horn: 'Antenna' }[own.base] || 'Rod'}`, sent: sentBy(id), cards: [own.hit].filter((c) => c && ['drain', 'stun', 'push', 'mark', 'tie', 'shell', 'quick', 'swell', 'after', 'long'].includes(c)), tier: own.tier, hide: own.hide, el: own.el, body: own.body, glow: own.glow, genes: own.genes, nums: own.nums, base: 1 + own.tier }; else if (cast) p = null; else if (own) p = { name: `${{ fire: 'Fire', ice: 'Ice', shock: 'Electric', acid: 'Acid' }[own.el] || MADE[own.hide]} ${own.name.split(' ').at(-1)}`, cards: [own.hit].filter(Boolean), tier: own.tier, hide: own.hide, el: own.el, body: own.body, glow: own.glow, genes: own.genes, nums: own.nums, base: 1 + own.tier }; else if (NOUN[b] && (look === undefined || LOOK[look])) { const [n, c, nums] = LOOK[look || 'plates']; p = { name: `${n} ${NOUN[b]}`, look: look || 'plates', cards: c ? [c] : [], nums, tier: -1, base: look && !MAKE[id] ? 2 : 0 }; } else if (I && !id.includes('|') && !look) p = { name: I.name, cards: (I.hit || []).slice(0, 1), nums: {}, tier: 0, base: 1 }; }
  else if (known(id)) {
    const c = codeIn(id) || { shape: 7, hide: 'flesh', el: '', tier: 0, body: [0.2, 0.16, 0.13], glow: [0.7, 0.5, 0.3] }, cards = id.split('|')[0].slice(2).split('+'), G = new Rng(c.shape, `limb ${place}`), genes = { form: G.int(0, 1), bend: G.next() * 2 - 1, thick: G.next() * 2 - 1, wave: G.next(), count: G.next(), grown: G.next(), pale: G.next(), seed: c.shape, turn: G.next() }, big = G.next(), nums = HOW_[c.hide];
    if (place === 'mid' && isMove(cards[0])) { const long = big < 0.45 ? 0.18 + big * 0.36 : 0.56 + (big - 0.45) * 0.52; p = { name: `${long > 0.75 ? 'Long ' : ''}${MADE[c.hide]} ${LIMB[c.hide][genes.form]}`, cards, long: round(long), nums: mixed([nums, { rate: 1.07 - 0.17 * long, dmg: 0.98 + 0.08 * long }]) }; }
    else if (place === 'low' && cards[0] === 'power') { const o = ['core', 'gland', 'lens', 'coil', 'fin'][c.shape % 5]; p = { name: SAID[o], cards: [], organ: o, nums }; } else if (place === 'low') { const x = cards.at(-1), g = CARDS[x]?.gift, o = g ? WHOSE[g.what] : ORGAN[x] || ORGAN[cards[0]] || (isEl(cards[0]) ? 'gland' : ['core', 'fin', 'quills', 'plate'][c.shape % 4]); p = { name: `${g ? WHAT[g.what][1] : IS[x] || IS[cards[0]]} ${SAID[o]}`, cards, organ: o, nums }; }
    if (p) p = { ...p, ...c, genes, base: 1 + c.tier };
  }
  if (p) p = { ...p, id, place }; if (kept.size > 1500) kept.clear(); kept.set(id, p); return p;
}

// ---- the three together
export const EDGE = 0.06, rareness = (w) => (w.power ? 4 : w.trio.r || 0);
export const levelOf = (S, id) => (part(id)?.base || 0) + (S?.level?.[id] || 0);
const formOf = (t) => FORM[sortOf(t.top)][part(t.mid).long > LONG ? 1 : 0];
// how many modules a part has room for
export const MOST = 8, room = (S, id) => Math.min(MOST, 2 + levelOf(S, id)), BARE = { top: null, mid: null, low: null };
// what each of the three does with what is in its tree. An empty one of the middle or the bottom sends nothing off
function sends(w, t, P, tree) {
  const [T, M, L] = PLACES.map((p) => P[p]), K = w.keys, low = K.hit.then, own = low ? [...low.mods, ...(low.fork ? ['split'] : [])] : [], flown = T.sent ? T.cards.map((c) => ON_SHOT[c] || c).filter((c) => c !== 'quick') : [], mix = (el, L) => (el && !L.includes(el) ? [el, ...L] : L);
  const A = compile({ what: T.sent || BEAM[sortOf(t.top)], own: T.sent ? mix(T.el, flown) : [], el: T.el, shot: !!T.sent, tree: tree.top }), B = compile({ what: OF_MOVE[M.cards[0]] || 'ball', own: M.cards.slice(1).filter(isEl), el: '', tree: tree.mid }), C = compile({ what: low?.do || 'ball', own, el: L.el, shot: !!low || !!tree.low, tree: tree.low });
  { const q = [T, M, L].find((x) => x.power); w.power = q?.power || null; w.shine = q?.glow || null; w.shineEl = q?.el || ''; } if (T.sent) w.top = T.cards.filter((c) => c === 'quick'); if (w.power) w.name = `${POWERS[w.power].name} ${formOf(t)[1]}`; for (const m of A.blow) if (!K.hit.mods.includes(m)) K.hit.mods.push(m); for (const m of B.blow) if (K.move && !K.move.mods.includes(m)) K.move.mods.push(m); K.hit.then = null; w.fly = { hit: A, move: B, low: C }; return w;
}
export function build(t, S = null, tree = BARE) {
  const P = Object.fromEntries(PLACES.map((p) => [p, part(t[p])])), { top: T, mid: M, low: L } = P, [kind, name] = formOf(t), lv = PLACES.map((p) => levelOf(S, t[p])), nums = mixed([T.nums, M.nums, L.nums]); for (const k in nums) nums[k] = round(nums[k]);
  const w = assemble({ kind, head: shapeOf(t.top), look: T.look || null, hit: T.sent ? [] : T.cards, move: M.cards, low: L.cards, trio: { ...t }, tree: { ...BARE, ...tree }, name: T.sent ? `${{ fire: 'Fire', ice: 'Ice', shock: 'Lightning', acid: 'Acid' }[T.el] || MADE[T.hide]} ${name}` : name, nums, tier: L.tier, el: L.el || '', steps: lv.reduce((a, l) => a + Math.min(TOP, l), 0), over: lv.reduce((a, l) => a + Math.max(0, l - TOP), 0) });
  w.r = raw(w) / raw(bare(kind)); if (t.r) w.nums = { ...w.nums, dmg: round(w.nums.dmg * (1 + EDGE * t.r)) }; return sends(w, t, P, Object.fromEntries(PLACES.map((p) => [p, nearest(w.tree[p], room(S, t[p]))])));
}
const span = (v, a, b) => Math.max(0.04, Math.min(1, (v - a) / (b - a)));
export function stats(w) {
  const B = BODY[w.kind], n = w.nums, long = part(w.trio.mid).long, all = [...part(w.trio.top).cards, ...part(w.trio.low).cards], quick = all.includes('quick') ? 1.3 : 1, far = all.includes('long') ? 1.45 : 1;
  return { speed: span(B.rate * n.rate * quick, 0.4, 4.4), damage: span(Math.log(B.hit * n.dmg * n.size ** 0.3 * force(w)), Math.log(0.45), Math.log(34)), reach: part(w.trio.top).sent ? Math.min(1, (0.6 + 0.4 * span(long, 0.2, 0.9)) * ({ mine: 0.7, rain: 0.75 }[part(w.trio.top).sent] || 1)) : span(B.reach * n.long * far * n.size ** 0.5 * (0.8 + 0.36 * long), 1, 7.5) };
}

// ---- in words
const CUTS = { Sword: 'Fast three-hit combo', Glaive: 'Wide sweeps', Dagger: 'Fast stabs', Spear: 'Long thrusts', Mace: 'Heavy three-hit combo', Hammer: 'Slow, heavy hits', Axe: 'Heavy chops', 'Great Axe': 'Slow, heavy chops', Sickle: 'Fast hooking cuts', Scythe: 'Wide sweeps', Claws: 'Very fast close-range hits', Fork: 'Long thrusts', Saw: 'Each swing hits several times', 'Long Saw': 'Each swing hits several times', Whip: 'Long-range hits', 'Long Whip': 'Very long-range hits' };
const MORE_ = { drain: 'Heals you.', swell: 'Grows with each hit.', quick: 'Increased attack speed.', push: 'Knocks enemies back.', stun: 'Stuns enemies.', shell: 'Gives you a shield.', mark: 'Every third hit on an enemy explodes.', long: 'Extended reach.', tie: 'Links enemies: they share damage.', after: 'A shadow clone repeats your hits.' };
// what the same top is with a middle of the other length: Dagger, Spear
export const other = (t) => { const F = FORM[sortOf(t.top)], i = part(t.mid).long > LONG ? 1 : 0; return F[0][1] === F[1][1] || /^Long/.test(F[1][1]) ? null : { long: !i, name: F[1 - i][1] }; };
const IT = { ricochet: 'It bounces to another enemy.', return: 'It returns and hits again.', orbit: 'It orbits around you.', repeat: 'Two at a time.', pool: 'It leaves a damaging puddle.', burst: 'It explodes on impact.', pull: 'It pulls enemies together.', split: 'It splits into three.', light: 'Hit it to detonate it.', fire: 'It burns.', ice: 'It freezes.', shock: 'It shocks.', acid: 'It melts armor.' };
export function says(id, t) {
  if (powerOf(id)) { const q = part(id), s = q.place === 'low' ? '' : q.place === 'mid' ? '' : says(plain(id), t).split('. ')[0].replace(/\.$/, ''); return `${s ? `${s}. ` : ''}${POWERS[q.power].say}`; }
  const p = part(id), w = build({ ...t, [p.place]: id }), at = (c) => w.parts.find((q) => q.card === c && q.of === p.place)?.at || 'hit'; const c0 = p.cards[0]; if (p.sent) { const n = sentName(p.sent, p.el), v = THROWS[p.sent] || 'throws'; return `Each swing ${v} ${c0 === 'after' ? `two ${n}s` : an(c0 === 'swell' ? `huge ${n}` : n)}.${c0 === 'long' ? ' It flies through enemies.' : c0 && c0 !== 'after' && c0 !== 'swell' ? ` ${MORE_[c0] || ''}` : ''}`; } if (p.place === 'top') return `${CUTS[formOf({ ...t, top: id })[1]]}.${c0 ? ` ${MORE_[c0] || ''}` : ''}`; if (!p.cards.length) return 'No effect.';
  if (p.place === 'low' && isShot(p.cards[0])) { let l = line(p.cards[0], w, 'hit'); const home = p.cards.includes('seek'), HOMES = / (?:an|a)( (?:slow|fast, long-range))? (orb|arrow|disc|mine|meteor|shockwave|blast)\b/, tail = home && !HOMES.test(l) ? ' It homes in on enemies.' : ''; if (home) l = l.replace(HOMES, ' a$1 homing $2'); return `${p.cards.includes('every') ? l.replace('Every third hit', 'Every hit') : l}${tail}${p.cards.slice(1).map((c) => (c === 'every' || c === 'seek' ? '' : ` ${IT[c] || line(c, w, 'hit')}`)).join('')}`; }
  return p.cards.map((c, i) => (CARDS[c]?.gift ? saysGift(CARDS[c].gift, p.el) : i && isEl(c) ? { fire: 'Burns enemies.', ice: 'Freezes enemies.', shock: 'Shocks enemies.', acid: 'Melts armor.' }[c] : line(c, w, at(c)))).join(' ');
}

export const powerSays = (id) => powerOf(id)?.say || '';

// ---- what is owned
export const fresh = () => { const S = { v: 6, on: '1', worn: ['1', null], next: 2, weapons: {}, gear: {}, wears: { visor: null, chest: null, gloves: null, boots: null }, have: {}, level: {}, from: {}, seen: {}, mods: {} }; for (const p of PLACES) S.have[START[p]] = 1; S.weapons[1] = build(START, S); return S; };
// which of them one has not looked at yet; looked: those of a place are seen now
export const news = (S, place) => Object.keys(S.fresh || {}).filter((id) => placeOf(id) === place), looked = (S, place) => ({ ...S, fresh: Object.fromEntries(Object.entries(S.fresh || {}).filter(([id]) => placeOf(id) !== place)) });
const again = (S, W = S.weapons) => ({ ...S, weapons: Object.fromEntries(Object.entries(W).map(([k, w]) => [k, w && build(w.trio, S, w.tree)])) });      // the levels are in the weapons
export const isStart = (id) => PLACES.some((p) => START[p] === id), found = (S) => Object.keys(S.have).filter((id) => !isStart(id));
export const owned = (S, place) => Object.keys(S.have).filter((id) => placeOf(id) === place && part(id)).sort((a, b) => levelOf(S, b) - levelOf(S, a));
export const has = (S, id) => !!S.have[id];
export function give(S, id, from = '') { if (!part(id)) return S; if (has(S, id)) return again({ ...S, level: { ...S.level, [id]: (S.level[id] || 0) + 1 } }); return { ...S, have: { ...S.have, [id]: 1 }, fresh: { ...S.fresh, [id]: 1 }, ...(from && { from: { ...S.from, [id]: from } }) }; }
export function fit(S, place, id, slot = S.on) { const w = S.weapons[slot]; if (!w || !(has(S, id) || MAKE[id]) || placeOf(id) !== place) return null; const q = { ...w.trio, [place]: id }; if (powerOf(id)) for (const p of PLACES) if (p !== place && powerOf(q[p])) q[p] = START[p]; return { ...S, weapons: { ...S.weapons, [slot]: build(q, S, w.tree) } }; }      // one legendary part on a weapon: another one takes the place of the first
export const ousted = (S, id, w = S.weapons[S.on]) => (powerOf(id) && PLACES.map((p) => w.trio[p]).find((x) => powerOf(x) && placeOf(x) !== placeOf(id))) || null;
export const turn = (S, k) => (S.weapons[k] && S.worn.includes(k) ? { ...S, on: k } : null), swapped = (S) => { const k = S.worn.find((q) => q && q !== S.on); return k ? { ...S, on: k } : null; }, rest = (S) => Object.keys(S.weapons).filter((k) => S.weapons[k] && !S.worn.includes(k)).sort((a, b) => b - a);
export function wear(S, k, i = S.worn.indexOf(S.on)) { if (!S.weapons[k] || S.worn[i] === k) return null; const W = [...S.worn], j = W.indexOf(k), was = W[i]; if (j >= 0) W[j] = was; W[i] = k; return { ...S, worn: W, on: W.includes(S.on) && was !== S.on ? S.on : k }; }
// a new weapon, and each part that is changed. Going back to what one began with costs nothing
export const NEW = 12, EACH = 4;      // better metal takes as much as a new one, and new parts with it cost nothing more
// a part one has not got, but can make (MAKE), is made with it: what it takes is in the price, its metal is that of the weapon
export const costs = (S, k, trio, have = null) => {
  const w = k && S.weapons[k], whole = !w || (w.trio.r || 0) !== (trio.r || 0), n = whole ? NEW : PLACES.filter((p) => w.trio[p] !== trio[p] && trio[p] !== START[p]).length * EACH, M = whole ? ranked('metal', trio.r) : 'metal', L = new Map(n ? [[M, n]] : []);
  for (const p of PLACES) if (!has(S, trio[p])) for (const [h, m] of MAKE[trio[p]] || []) { const q = h === 'metal' ? M : h; L.set(q, (L.get(q) || 0) + m); } return L.size ? bill([...L], have) : [];
};
const sound = (S, trio) => PLACES.every((p) => (has(S, trio[p]) || MAKE[trio[p]]) && placeOf(trio[p]) === p) && PLACES.filter((p) => powerOf(trio[p])).length < 2;
const withParts = (S, trio) => PLACES.reduce((o, p) => (has(o, trio[p]) ? o : { ...o, have: { ...o.have, [trio[p]]: 1 } }), S);
export function craft(S, trio, have) { const P = costs(S, null, trio, have); if (!sound(S, trio) || !enough(P)) return null; S = withParts(S, trio); const k = String(S.next), i = S.worn.indexOf(null); return { S: { ...S, next: S.next + 1, worn: i < 0 ? S.worn : S.worn.map((q, j) => (j === i ? k : q)), weapons: { ...S.weapons, [k]: build(trio, S) } }, pay: P, k }; }
export function alter(S, k, trio, have) { const w = S.weapons[k]; if (!w || !sound(S, trio) || (PLACES.every((p) => w.trio[p] === trio[p]) && (w.trio.r || 0) === (trio.r || 0))) return null; const P = costs(S, k, trio, have); if (!enough(P)) return null; S = withParts(S, trio); return { S: { ...S, weapons: { ...S.weapons, [k]: build(trio, S, w.tree) } }, pay: P }; }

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
const CASTS_ = { ball: 'ball', needle: 'needle', wave: 'wave', disc: 'disc', bolt: 'bolt', mine: 'mine', throw: 'disc', rain: 'rain', post: 'ball' };
const MORE = ['stun', 'lift', 'push', 'pull', 'drain', 'after', 'shell', 'mark', 'long', 'fire', 'ice', 'shock', 'acid', 'quake', 'tie'];
export function partsOf(b, y, elite = false) {      // y.shot: what it shoots
  const shoots = () => y.shot;
  const s = b.seed >>> 0, code = codeFrom(b, elite), shot = y.mods.find(isShot) || '', move = y.mods.find(isMove) || (USUAL[b.hide] || USUAL.flesh)[(s >>> 4) % 2], strong = elite || b.cls === 'large' || b.cls === 'mighty', L = [...y.mods, ...(strong ? y.rare : [])].filter((c) => !isMove(c) && (!CROWNS[c] || c === 'echo' || c === 'titan')), R = L.filter((c) => FIRST[c] || CROWNS[c] || CARDS[c]?.gift), from = strong && R.length && s % 3 ? R : L;
  const c = from[(s >>> 6) % (from.length || 1)] || 'stun', low = lowOf(c, b.element, LAME[shot]?.includes(c) ? '' : shot), side = MORE.filter((x) => (b.element ? x === b.element || !isEl(x) : !isEl(x)) && !(move === 'flurry' && x === 'lift')), own = y.mods.filter((x) => side.includes(x)), extra = strong ? (own.length ? own[(s >>> 8) % own.length] : side[(s >>> 8) % side.length]) : '';
  const H = y.head && baseOf(y.head), cast = CASTS_[shoots(b)] && (s % 5 < 3 || !H) ? CASTS_[shoots(b)] : b.hide === 'crystal' && H === 'spike' ? 'needle' : '', shape = ['spike', 'sting', 'horn'].includes(H) ? H : ['spike', 'sting', 'horn', 'spike'][(s >>> 10) % 4], base = cast ? `s:${cast}.${shape}` : H;
  return { top: base && (elite ? codeFrom(b, true, base) : codeFrom(b, false, base)), mid: `m:${move}${extra ? `+${extra}` : ''}|${code}`, low: `l:${low}|${code}` };
}

// ---- modules: found once, one has them for good, and each can be in every weapon at once. Twice in the same weapon needs two of them
export const giveMod = (S, id, n = 1) => (MODS[id] ? { ...S, mods: { ...S.mods, [id]: (S.mods[id] || 0) + n }, freshMods: { ...S.freshMods, [id]: 1 } } : S), usedIn = (w, id) => PLACES.reduce((a, p) => a + all(w.tree[p]).filter((x) => x === id).length, 0), spare = (S, id, w = S.weapons[S.on]) => (S.mods[id] || 0) - usedIn(w, id);
export function planted(S, place, path, id, slot = S.on) {      // the tree with that module there, or null if it cannot be. Whether one has it is not asked: what one has not got can be looked at
  const w = S.weapons[slot], t = w?.tree[place]; if (!w || !may(t, path, id)) return null; const q = swap(t, path, id); return size(q) > Math.max(room(S, w.trio[place]), size(t)) ? null : q;
}
const grown = (S, place, t, slot) => { const w = S.weapons[slot]; return { ...S, weapons: { ...S.weapons, [slot]: build(w.trio, S, { ...w.tree, [place]: t }) } }; };
export const plant = (S, place, path, id, slot = S.on) => { const t = S.weapons[slot] && spare(S, id, S.weapons[slot]) > 0 && planted(S, place, path, id, slot); return t ? grown(S, place, t, slot) : null; };
export const pluck = (S, place, path, slot = S.on) => (S.weapons[slot] && at(S.weapons[slot].tree[place], path) ? grown(S, place, take(S.weapons[slot].tree[place], path), slot) : null);
export const newMods = (S) => Object.keys(S.freshMods || {}), lookedMods = (S) => ({ ...S, freshMods: {} });
// what flies from a place, in a word; and what its tree does, in lines
export function named(w, place) { const F = w.fly[{ top: 'hit', mid: 'move', low: 'low' }[place]], p = part(w.trio[place]); return p.sent ? sentName(p.sent, p.el) : SENT[F?.root?.what] || SENT[{ top: BEAM[sortOf(w.trio.top)], mid: OF_MOVE[p.cards[0]] }[place]] || 'orb'; }
export function treeSays(w, place) { const p = part(w.trio[place]), flown = !!p.sent || p.cards.some((c) => SENT[c]), one = named(w, place).split(' ').at(-1), when = { top: 'Each swing', mid: 'Your Special', low: 'Every third hit' }[place]; return tell(w.tree[place], { one, when, flown: flown || false, does: flown ? `Each ${one}` : place === 'top' ? 'Each hit' : when }); }

// a save of before is not carried over (the user's choice, while the game is being made): from version 4 on it is
export function lift(S) { if (!S || S.v < 4 || !S.weapons || !S.have) return fresh(); const o = { ...fresh(), ...S, v: 6, mods: Object.fromEntries(Object.entries(S.mods || {}).filter(([k, n]) => MODS[k] && n > 0)) }; for (const id of Object.keys(o.have)) if (!part(id)) { o.have = { ...o.have }; delete o.have[id]; } for (const p of PLACES) o.have[START[p]] = 1; o.weapons = Object.fromEntries(Object.keys(S.weapons).filter((k) => S.weapons[k]?.trio).map((k) => { const w = S.weapons[k]; return [k, { trio: { ...Object.fromEntries(PLACES.map((p) => [p, part(w.trio[p]) && placeOf(w.trio[p]) === p ? w.trio[p] : START[p]])), ...(w.trio.r > 0 && { r: Math.min(4, Math.floor(w.trio.r)) }) }, tree: Object.fromEntries(PLACES.map((p) => [p, clean(w.tree?.[p])])) }]; })); const K = Object.keys(o.weapons); if (!K.length) { o.weapons[1] = { trio: START, tree: BARE }; K.push('1'); } o.worn = [0, 1].map((i) => (S.worn ? (o.weapons[S.worn[i]] ? S.worn[i] : null) : K[i] || null)); if (o.worn[0] === o.worn[1]) o.worn[1] = null; if (!o.worn[0]) o.worn = [o.worn[1] || K[0], null]; if (!o.worn.includes(o.on)) o.on = o.worn[0]; Object.assign(o, cleanArmor(o)); { const n = Math.max(0, ...[...K, ...Object.keys(o.gear)].map(Number).filter((q) => q > 0)); o.next = Math.max(S.next || 0, n + 1); } return again(o); }
export { raw, isCrossed };
