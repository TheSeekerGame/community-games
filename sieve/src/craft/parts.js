// A weapon head that came off one certain beast. Everything about it follows from its id: 'claw|1k3x..' is a claw (weapon.js HEADS) and a code, and the code says of whom: its hide, its element, its colours, how strong it was, and a number of its own from which its shape and what it does are drawn. Pure; no picture, no three.js.
// An id without a code ('claw') is the plain one of before: it stays what it was.
//
//   codeOf({ base, shape 0..65535, hide, el, tier 0..2, body, glow }) -> id      body, glow: linear [r, g, b]      partFrom(beast, base) -> the id of what this beast leaves      finer(id) -> the same one, a tier better (from the strong ones)
//   partOf(id) -> null | { id, base, tier, hide, el, body, glow, shape, name, line, hit: card | null, gift, nums: { rate, dmg, size, long, words }, worth, genes }
//     gift: what it does by itself: { when, how, what, stand }, one of each axis: WHEN it happens, WHERE (HOW), WHAT. stand: the special leaves the weapon standing there and it does that by itself. fight/gifts.js does it
//     genes: how the model is bent out of the plain one (fight/looks.js, fight/heads.js)
import { Rng, hashStr } from '../core/hash.js';

const HIDES = ['plated', 'flesh', 'crystal', 'jelly', 'dark'], ELS = ['', 'fire', 'ice', 'shock', 'acid'], RADIX = [65536, 5, 5, 3, 4096, 4096];
const pack = (c) => c.reduce((n, v) => n * 16 + Math.max(0, Math.min(15, Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 15))), 0), open = (n) => [n >> 8, (n >> 4) & 15, n & 15].map((v) => (v / 15) ** 2);
export function codeOf({ base, shape, hide, el = '', tier = 0, body, glow }) { let n = 0; [shape & 65535, Math.max(0, HIDES.indexOf(hide)), Math.max(0, ELS.indexOf(el || '')), tier, pack(body), pack(glow)].forEach((v, i) => { n = n * RADIX[i] + v; }); return `${base}|${n.toString(36)}`; }
const read = (code) => { let n = parseInt(code, 36); if (!Number.isSafeInteger(n) || n < 0) return null; const o = []; for (let i = RADIX.length - 1; i >= 0; i--) { o.unshift(n % RADIX[i]); n = Math.floor(n / RADIX[i]); } return n ? null : o; };
export const baseOf = (id) => (typeof id === 'string' ? id.split('|')[0] : id);
export function partFrom(b, base) { const s = b.seed >>> 0; return codeOf({ base, shape: (s ^ (s >>> 16)) & 65535, hide: b.hide, el: b.element, tier: b.cls === 'mighty' ? 2 : b.cls === 'large' ? 1 : +(s % 5 === 0), body: b.colors?.body || [0.2, 0.2, 0.2], glow: b.colors?.glow || [0.6, 0.6, 0.6] }); }
// the same code on other parts of it: middles and bottoms (craft/trio.js)
export const codeFrom = (b, better = false, base = '') => { let id = partFrom(b, base || 'x'); if (better) { const c = codeIn(id); if (c.tier < 2) id = codeOf({ ...c, base: base || 'x', tier: c.tier + 1 }); } return base ? id : id.slice(2); };
export function codeIn(id) { const F = read(String(id).split('|')[1] || ''); return F && F[3] < 3 ? { shape: F[0], hide: HIDES[F[1]], el: ELS[F[2]], tier: F[3], body: open(F[4]), glow: open(F[5]) } : null; }
export function finer(id) { const p = partOf(id); return !p || p.tier > 1 ? id : codeOf({ ...p, tier: p.tier + 1 }); }

// ---- what it does by itself. [who does it, is that more than one, how often a blow brings it (0..1), how much it likes to be common]
export const WHEN = {
  third: ['Every third hit', 0, 0.33], kill: ['Each kill', 0, 0.16], dash: ['The first hit after a dash', 0, 0.24], move: ['Your Special', 0, 0.14], cold: ['Hitting a slowed or stunned enemy', 0, 0.3], fresh: ['The first hit on an enemy', 0, 0.26], low: ['Below half health, every hit', 0, 0.5], combo: ['The last hit of a combo', 0, 0.33], hurt: ['Taking damage', 0, 0.12], crowd: ['Hitting several enemies at once', 0, 0.25],
};
// where: one place, or more. n: how many, for the harm of each
export const HOW = { at: ['', 1], line: [' in a line ahead', 4], ring: [' all around you', 5], jump: [', then under two more enemies', 3], each: [' under every enemy near you', 4], twice: [', twice', 2] };
// [what it does, the word for its name, only on oneself]
const POOLS = { fire: 'a burning pool', ice: 'a freezing pool', shock: 'an electric pool', acid: 'an acid pool' }, POOL = { fire: 'Burning', ice: 'Freezing', shock: 'Charged', acid: 'Acid' };
export const WHAT = {
  stones: ['raises stone spikes', 'Stone'], blast: ['causes an explosion', 'Blast'], pool: [(el) => `leaves ${POOLS[el] || 'a pool that burns'}`, 'Toxic'], pull: ['opens a vortex', 'Gravity'], shards: ['sends out splinters', 'Splinter'], bolt: ['calls down lightning', 'Storm'], rain: ['drops a meteor', 'Meteor'], daze: ['releases a stunning shock', 'Stunning'], chill: ['freezes the ground', 'Frost'], quake: ['cracks the ground', 'Quake'], lift: ['throws enemies into the air', 'Rising'],
  heal: ['heals you', 'Healing', 1], shield: ['gives you a shield', 'Guard', 1], power: ['makes your next hit stronger', 'Power', 1], ghost: ['leaves a shadow clone that repeats it', 'Shadow', 1], ready: ['recharges your Special', 'Swift', 1],
};
const NOT = { hurt: ['ghost', 'ready'], move: ['ready', 'ghost'], low: ['shield'], kill: [] };      // would never be seen, or does nothing there
const FITS = { plated: ['stones', 'quake', 'daze', 'shield'], flesh: ['heal', 'lift', 'power', 'blast'], crystal: ['shards', 'bolt', 'rain', 'ready'], jelly: ['pull', 'pool', 'heal', 'chill'], dark: ['ghost', 'pull', 'blast', 'bolt'] }, OF = { fire: ['blast', 'rain', 'pool'], ice: ['chill', 'shards'], shock: ['bolt', 'daze'], acid: ['pool'] };      // rather what suits the body it came from; and all the rest now and then
const HIT = { plated: ['shell', 'push', 'stun'], flesh: ['drain', 'swell', 'quick'], crystal: ['mark', 'long', 'mark'], jelly: ['tie', 'drain', 'tie'], dark: ['quick', 'swell', 'after'] };
// what it is better at, and what it pays for that
const NUMS = [{}, { rate: 1.16, dmg: 0.9, words: '16% faster, 10% less damage.' }, { rate: 0.86, dmg: 1.2, words: '20% more damage, 14% slower.' }, { size: 1.24, rate: 0.94, words: 'Larger, 6% slower.' }, { long: 1.22, dmg: 0.94, words: 'Longer reach, 6% less damage.' }, { rate: 1.08, words: '8% faster.' }, { dmg: 1.08, words: '8% more damage.' }, { size: 0.86, rate: 1.2, dmg: 0.93, words: 'Smaller, 20% faster, 7% less damage.' }];
const NOUN = { claw: ['Claw', 'Pincer', 'Fist'], door: ['Plate', 'Shell', 'Shield'], spike: ['Spike', 'Tusk', 'Needle'], sting: ['Stinger', 'Tail', 'Barb'], horn: ['Horn', 'Crest', 'Antler'], arm: ['Blade', 'Sickle', 'Edge'], jaws: ['Jaws', 'Fangs', 'Talons'], rotor: ['Rotor', 'Wheel', 'Ring'], lash: ['Tentacle', 'Feeler', 'Spine'] }, MADE = { plated: 'Armored', flesh: 'Bone', crystal: 'Crystal', jelly: 'Jelly', dark: 'Dark' }, HOT = { fire: 'Fire', ice: 'Ice', shock: 'Electric', acid: 'Acid' };
export const saysGift = (g, el) => { const w = WHAT[g.what], v = typeof w[0] === 'function' ? w[0](el) : w[0]; return g.stand ? `${g.when === 'combo' ? WHEN.combo[0] : 'Special'} leaves the weapon standing. Every second it ${v}${HOW[g.how][0]}.` : `${WHEN[g.when][0]} ${v}${HOW[g.how][0]}.`; };
// ---- the same three axes as modules, for any weapon: 'kill.ring.chill'. Every one that means something is one, with a name and a line of its own; which of them a world leaves follows from the world (beasts/clan.js gift)
const CALLED = { third: 'Triple', kill: 'Death', dash: 'Dash', move: 'Special', cold: 'Cold', fresh: 'First', low: 'Last', combo: 'Combo', hurt: 'Revenge', crowd: 'Crowd' }, THING = { stones: 'Spikes', blast: 'Blast', pool: 'Pool', pull: 'Vortex', shards: 'Splinters', bolt: 'Bolt', rain: 'Meteor', daze: 'Shock', chill: 'Frost', quake: 'Quake', lift: 'Launch', heal: 'Heal', shield: 'Guard', power: 'Power', ghost: 'Clone', ready: 'Recharge' }, WIDE = { at: '', line: ' Line', ring: ' Circle', jump: ' Chain', each: ' Storm' };
export const CROSSED = Object.keys(WHEN).flatMap((when) => Object.keys(HOW).flatMap((how) => Object.keys(WHAT).filter((what) => !NOT[when]?.includes(what) && !(WHAT[what][2] && how !== 'at')).map((what) => ({ id: `${when}.${how}.${what}`, name: `${how === 'twice' ? 'Double ' : ''}${CALLED[when]} ${THING[what]}${WIDE[how] || ''}`, gift: { when, how, what, stand: false } }))));

const kept = new Map();
export function partOf(id) {
  if (typeof id !== 'string' || !id.includes('|')) return null; let p = kept.get(id); if (p !== undefined) return p; const [base, code] = id.split('|'), F = NOUN[base] && read(code); if (!F || F[3] > 2) { kept.set(id, null); return null; }
  const [shape, h, e, tier, body, glow] = F, hide = HIDES[h], el = ELS[e], q = new Rng(hashStr(`${base} ${shape} ${hide} ${el}`) >>> 0, 'part');      // the tier is not in it: a better one is the same thing, better
  const own = [...FITS[hide], ...FITS[hide], ...(OF[el] || []), ...(OF[el] || []), ...Object.keys(WHAT)], when = q.pick(Object.keys(WHEN)), W = own.filter((x) => !NOT[when]?.includes(x)), what = q.pick(W), wide = q.pick(['line', 'ring', 'jump', 'each', 'twice']), two = q.pick(own.filter((x) => !WHAT[x][2])), hit = q.pick(HIT[hide]), nums = NUMS[q.int(0, NUMS.length - 1)], noun = NOUN[base][q.int(0, 2)], plain = q.chance(0.4), g = {};
  const gift = tier > 1 ? { when: 'move', how: WHAT[what][2] ? 'at' : q.pick(['at', 'at', 'ring', 'each', 'line']), what: WHAT[what][2] && what !== 'heal' && what !== 'shield' ? two : what, stand: true } : { when, how: tier && !WHAT[what][2] ? wide : 'at', what, stand: false };
  // ---- its shape. Two or three things about it are strong and the rest is quiet: then it looks meant
  const G = new Rng(shape, `shape ${base}`), strong = G.shuffle ? G.shuffle(['bend', 'tall', 'wide', 'thick', 'twist', 'lean', 'flare']) : ['bend', 'tall', 'wide', 'thick', 'twist', 'lean', 'flare'], amp = (k) => { const i = strong.indexOf(k), s = G.next() * 2 - 1; return i < 2 ? Math.sign(s) * (0.55 + 0.45 * Math.abs(s)) : i < 4 ? s * 0.4 : s * 0.1; };
  for (const k of ['bend', 'tall', 'wide', 'thick', 'twist', 'lean', 'flare']) g[k] = amp(k); g.grown = G.pick(GROWN[hide]); g.dense = G.pick([0.45, 0.8, 1.2]); g.run = G.pick(['even', 'tip', 'root', 'wave']); g.big = G.range(0.7, 1.35) * (1 + 0.2 * tier); g.count = G.next(); g.copies = G.next() < 0.3 + 0.2 * tier ? 2 + (G.next() < 0.4) : 1; g.pale = G.next(); g.seed = shape; g.vein = G.next();
  p = { id, base, tier, hide, el, body: open(body), glow: open(glow), shape, name: `${plain ? (el && q.chance(0.5) ? HOT[el] : MADE[hide]) : gift.what === 'pool' ? POOL[el] || 'Tar' : WHAT[gift.what][1]} ${noun}`, hit, gift, nums: { rate: 1, dmg: 1, size: 1, long: 1, words: '', ...nums }, worth: [1.05, 1.11, 1.18][tier], genes: g }; p.line = [saysGift(gift, el), p.nums.words].filter(Boolean).join(' '); kept.set(id, p); if (kept.size > 600) kept.delete(kept.keys().next().value); return p;
}
// what stands along its edges, by what it is made of (fight/heads.js EXTRA)
const GROWN = { plated: ['thorns', 'scales', 'knobs', 'hooks', 'none'], flesh: ['hooks', 'thorns', 'bristles', 'knobs', 'none'], crystal: ['shards', 'shards', 'thorns', 'scales', 'none'], jelly: ['bulbs', 'bulbs', 'bristles', 'knobs', 'none'], dark: ['bristles', 'hooks', 'shards', 'fins', 'none'] };
