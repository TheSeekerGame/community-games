// Armor: four pieces one makes oneself, each of plates and one part of a creature. The plates give health. The part says what happens, and the kind of piece says when: the same part does another thing in boots than in a vest. Pure; runs in node (dev/armor.test.mjs).
//   A piece is { at, m, p, r }: at of KINDS, m a heap of heaps.js (MATTERS), p a bottom part of craft/trio.js or null, r how rare its material is (craft/rarity.js; none for rare ore, whose grade says it)      It lies in the store of trio.js: S.gear { k: piece }, S.wears { at: k | null }, numbered with the weapons (S.next)
//   does(at, p) -> { what, el } | null: what that part does in that piece      says(piece) -> 'Dashing freezes the ground.'      named(piece) -> 'Frost Boots'      health(piece)
//   makeArmor(S, piece, have) -> { S, pay, k } | null      alterArmor(S, k, piece, have) -> { S, pay } | null      feeOf(S, k | null, piece, have) -> bill      put(S, k) -> S: worn, or taken off if it was      lying(S) -> [k]
//   body(S) -> { life, leap, pace, pick, gifts: [{ gift, el, tier, glow }], boots, .. }: what all one wears comes to      worn(S) -> { at: piece | null }
//   old(marks) -> { gear, wears }: what one bought in the shop before there was this
import { WHAT, WHEN } from './parts.js';
import { bill, enough, nameOf, ranked } from './heaps.js';

// when: as in WHEN of parts.js, or of ON below. n: how much of the matter one costs
export const KINDS = { visor: { name: 'Visor', when: 'fresh', n: 4 }, chest: { name: 'Vest', when: 'hurt', n: 10 }, gloves: { name: 'Gloves', when: 'fifth', n: 6 }, boots: { name: 'Boots', when: 'dashing', n: 6 } }, AT = Object.keys(KINDS);
// two moments that only armor knows: [the words, 0, how often]
export const ON = { fifth: ['Every fifth hit', 0, 0.2], dashing: ['Dashing', 0, 0.14] }, whenOf = (k) => ON[k] || WHEN[k];
export const MATTERS = { wood: 8, stone: 15, metal: 30, crystal: 45, rare4: 65, rare5: 80, rare6: 95, rare7: 110, rare8: 125, rare9: 140, rare10: 155, rare11: 170 }, LIFE = 100, PART = 4;
const RARE = (m) => m.startsWith('rare'), COLOR = { wood: [0.3, 0.17, 0.08], stone: [0.3, 0.3, 0.31], metal: [0.22, 0.31, 0.42], crystal: [0.14, 0.44, 0.5], rare4: [0.42, 0.26, 0.1], rare5: [0.1, 0.2, 0.5], rare6: [0.42, 0.1, 0.08], rare7: [0.1, 0.36, 0.16], rare8: [0.34, 0.12, 0.42], rare9: [0.5, 0.38, 0.08], rare10: [0.55, 0.55, 0.6], rare11: [0.06, 0.06, 0.09] };
export const tintOf = (m) => COLOR[m] || COLOR.metal, MORE = 0.12, health = (q) => Math.round((MATTERS[q.m] || 0) * (1 + MORE * (q.r || 0))), rareness = (q) => (RARE(q.m) ? (+q.m.slice(4) > 8 ? 4 : +q.m.slice(4) > 4 ? 3 : 2) : q.r || 0), matter = (q) => ranked(q.m, q.r), tierOf = (m) => (health({ m }) < 30 ? 1 : health({ m }) < 80 ? 2 : 3);
// what a bottom part does here. A crossed one ('hurt.at.heal') says it itself, all others by what they are on a weapon
const AS = { fire: ['pool', 'fire'], ice: ['chill', 'ice'], shock: ['bolt', 'shock'], acid: ['pool', 'acid'], stun: ['daze'], lift: ['lift'], push: ['quake'], quake: ['quake'], pull: ['pull'], tie: ['pull'], orbit: ['pull'], drain: ['heal'], shell: ['shield'], mirror: ['shield'], riposte: ['stones'], mark: ['blast'], burst: ['blast'], ball: ['blast'], ring: ['blast'], mine: ['blast'], light: ['blast'], shatter: ['chill', 'ice'], crash: ['quake'], wave: ['quake'], bolt: ['bolt', 'shock'], rain: ['rain'], needle: ['shards'], disc: ['shards'], throw: ['shards'], post: ['shards'], ricochet: ['shards'], split: ['shards'], spread: ['pool', 'fire'], pool: ['pool'], trail: ['pool', 'fire'], after: ['ghost'], twin: ['ghost'], every: ['ghost'], repeat: ['ghost'], echo: ['ghost'], quick: ['ready'], ready: ['ready'], return: ['ready'], hold: ['power'], charge: ['power'], swell: ['power'], big: ['power'], titan: ['power'], long: ['bolt', 'shock'], seek: ['bolt', 'shock'], chase: ['lift'], cut: ['shards'], blink: ['power'] };
const INSTEAD = { ghost: 'daze', ready: 'heal' };      // what needs a blow of one's own to follow
export function does(at, p) {
  if (!p || !p.startsWith('l:') || p === 'l:cap') return null; const id = p.slice(2).split('|')[0].split('+').at(-1), q = id.split('.'), A = q.length > 2 ? [q[2]] : AS[id]; if (!A || !WHAT[A[0]]) return null; const el = ELS[elOf(p)] || '';
  const what = (at === 'chest' || at === 'boots') && INSTEAD[A[0]] || A[0]; return { what, el: A[1] || (what === 'pool' ? el : '') || '' };
}
const ELS = { fire: 'fire', ice: 'ice', shock: 'shock', acid: 'acid' }, elOf = (p) => p.slice(2).split('|')[0].split('+').find((c) => ELS[c]) || '';
const wordsOf = (d) => { const w = WHAT[d.what][0], v = typeof w === 'function' ? w(d.el) : w; return v.replace(' that repeats it', ' that repeats your attack'); }, POOL = { fire: 'Burning', ice: 'Freezing', shock: 'Charged', acid: 'Acid' };
// the words without a when, for the part by itself: [[of which pieces, what it does]]
export const does_ = (p) => { const a = does('visor', p), b = does('chest', p); return !a ? [] : a.what === b.what ? [['Armor', wordsOf(a)]] : [['Visor, gloves', wordsOf(a)], ['Vest, boots', wordsOf(b)]]; };
export const says = (q) => { const d = does(q.at, q.p); if (!d) return 'No effect.'; if (d.what === 'lift' && q.at === 'visor') return 'The first hit on an enemy throws it into the air.'; return `${whenOf(KINDS[q.at].when)[0]} ${wordsOf(d)}.`; };
export const named = (q) => { const d = does(q.at, q.p), w = d ? (d.what === 'pool' ? POOL[d.el] || 'Tar' : WHAT[d.what][1]) : nameOf(q.m); return `${w} ${KINDS[q.at].name}`; };
export const jumpOf = (q) => (tierOf(q.m) > 1 ? 2.3 : 1.7), more = (q) => (q.at === 'boots' ? `Jump ${jumpOf(q)} m` : q.at === 'gloves' ? 'Picks nearby plants of the same kind' : '');

// ---- what is owned
export const gearOf = (S) => S.gear || {}, worn = (S) => Object.fromEntries(AT.map((a) => [a, gearOf(S)[S.wears?.[a]] || null])), lying = (S) => Object.keys(gearOf(S)).filter((k) => S.wears?.[gearOf(S)[k].at] !== k).sort((a, b) => b - a);
const costOf = (q) => [matter(q), RARE(q.m) ? Math.ceil(KINDS[q.at].n / 2) : KINDS[q.at].n];
export function feeOf(S, k, q, have = null) { const w = k && gearOf(S)[k], L = []; if (!w || matter(w) !== matter(q)) L.push(costOf(q)); if (w && w.p !== q.p && q.p) { const o = L.find((x) => x[0].split('*')[0] === 'metal'); if (o) o[1] += PART; else L.push(['metal', PART]); } return L.length ? bill(L, have) : []; }
const made = (at, q) => ({ at, m: q.m, p: q.p || null, ...(q.r > 0 && !RARE(q.m) && { r: Math.min(4, q.r) }) });
const sound = (S, q) => KINDS[q.at] && MATTERS[q.m] && !(q.r && RARE(q.m)) && (!q.p || (S.have[q.p] && does(q.at, q.p)));
export function makeArmor(S, q, have) { const P = feeOf(S, null, q, have); if (!sound(S, q) || !enough(P)) return null; const k = String(S.next), free = !gearOf(S)[S.wears?.[q.at]]; return { S: { ...S, next: S.next + 1, gear: { ...gearOf(S), [k]: made(q.at, q) }, wears: free ? { ...S.wears, [q.at]: k } : S.wears || {} }, pay: P, k }; }
export function alterArmor(S, k, q, have) { const w = gearOf(S)[k]; if (!w || w.at !== q.at || !sound(S, q) || (matter(w) === matter(q) && w.p === (q.p || null))) return null; const P = feeOf(S, k, q, have); return enough(P) ? { S: { ...S, gear: { ...S.gear, [k]: made(w.at, q) } }, pay: P } : null; }
export function put(S, k) { const w = gearOf(S)[k]; return w ? { ...S, wears: { ...S.wears, [w.at]: S.wears?.[w.at] === k ? null : k } } : S; }
export function body(S, levelOf = () => 0, glowOf = () => null) {
  const W = worn(S), sum = AT.reduce((n, a) => n + (W[a] ? health(W[a]) : 0), 0), b = W.boots && tierOf(W.boots.m);
  return { life: LIFE + sum, leap: !b ? 1 : b > 1 ? 1.84 : 1.36, pace: b > 1 ? 1.15 : 1, pick: W.gloves ? 6 : 0, gifts: AT.flatMap((a) => { const d = W[a] && does(a, W[a].p); return d ? [{ gift: { when: KINDS[a].when, how: 'at', what: d.what, stand: false }, el: d.el, tier: Math.min(2, Math.floor(levelOf(W[a].p) / 3)), glow: glowOf(W[a].p), suit: true }] : []; }) };
}
// what the models are drawn from (gear-model.js): { visor, chest, gloves, boots }: { mark, tints } | null
export const looks = (S) => { const W = worn(S); return Object.fromEntries(AT.map((a) => [a, W[a] ? lookOf(W[a]) : null])); }, lookOf = (q) => ({ mark: tierOf(q.m), tints: [tintOf(q.m)] });
// from a save: only what is really a piece
export function clean(S) { const G = {}, L = {}; for (const [k, q] of Object.entries(gearOf(S))) if (q && KINDS[q.at] && MATTERS[q.m]) G[k] = made(q.at, { ...q, p: q.p && does(q.at, q.p) ? q.p : null }); for (const a of AT) L[a] = G[S.wears?.[a]]?.at === a ? S.wears[a] : null; return { gear: G, wears: L }; }
export function old(M) { const m = [null, 'metal', 'rare4', 'rare9'][M?.plating || 0], L = []; if (m) L.push(['chest', m], ['visor', m]); if (m && m !== 'metal') L.push(['gloves', m], ['boots', m]); if (M?.glove && !L.some((x) => x[0] === 'gloves')) L.push(['gloves', 'wood']); if (M?.boots && !L.some((x) => x[0] === 'boots')) L.push(['boots', M.boots > 1 ? 'metal' : 'wood']); return L; }
