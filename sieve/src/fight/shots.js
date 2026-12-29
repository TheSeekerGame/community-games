// What flies: every shot in the game, a beast's or one's own, is one of these plain objects. Pure: no pictures, no world.
//
//   BASES[id]                       the kinds: how it flies (path), what it does, how it looks
//   makeShot(base, o) -> shot       o: { element, traits: [ids], power, tint, by }      what a beast carries and what falls from it. The same shot for both sides
//   keyOf(shot)                     two of the same key are the same shot: they go to one heap
//   modOf(item) -> mod | null       what one piece of a material does to a shot: { kind, v, name, tint }
//   ready(shot, you) -> S           as it is fired: numbers with level and upgrades worked in. Keep the result, make it anew only when something changed
//   fuse(a, b) -> shot              flies like a; where a hits, b goes off
//   words(shot) -> [{ t, k }]       what it does, one short plain line each      stats(S) -> { damage, wait, reach, ... } for bars
//
// A shot: { base, element, traits, power, tint, name, level, mods: [mod | null x 3], child: shot | null }
// Ready:  { ...BASES[base], dmg, speed, life, r, n, spread, cool, element, pierce, bounce, split, seek, chain, burst, linger, echo, slow, push, tint, child }
// mix: how much of it counts as hard, light, springy, live, clear: the five ways to hurt (fight/hides.js). The kind of shot brings one, upgrades bring theirs
// Paths: line, arc, home (looks for somebody), back (returns to the hand), wave, crawl (along the ground), beam (at once), rain (from above), mine (waits), nova (a ring), orbit (round its owner)
import { hashStr, Rng } from '../core/hash.js';
import { mix } from '../core/color.js';
import { propsOf, word } from '../craft/matter.js';
import { clamp } from '../core/math.js';
import { blendOf } from './hides.js';

export const ELEMENTS = {
  '': { name: '', tint: null, does: '' },
  fire: { name: 'fire', tint: [1, 0.34, 0.06], does: 'Burns for 4 seconds' },
  ice: { name: 'ice', tint: [0.42, 0.82, 1], does: 'Makes slow, then freezes' },
  shock: { name: 'shock', tint: [0.72, 0.5, 1], does: 'Jumps to one more creature' },
  acid: { name: 'acid', tint: [0.55, 0.95, 0.16], does: 'Weakens armor and keeps hurting' },
};
// dmg: of one piece; n: pieces at once; spread: radians across all; gap: seconds between them; cool: seconds between uses; r: how wide it hits; look: see fight/arms.js
export const BASES = {
  quill: { name: 'needle', type: 'hard', path: 'line', dmg: 22, n: 1, spread: 0, speed: 46, life: 1.3, r: 0.25, cool: 1.1, pierce: 1, push: 2, look: 'needle', size: 1, say: 'Flies straight and fast' },
  shard: { name: 'shard', type: 'clear', path: 'arc', dmg: 15, n: 3, spread: 0.3, speed: 30, life: 2, r: 0.3, cool: 1.5, push: 2, look: 'shard', size: 1, say: 'Three pieces, side by side' },
  orb: { name: 'ball', type: 'live', path: 'line', dmg: 34, n: 1, spread: 0, speed: 13, life: 3.2, r: 0.7, cool: 2, burst: 2.2, push: 4, look: 'orb', size: 1.2, say: 'Slow and heavy. Explodes near a creature' },
  spit: { name: 'slime', type: 'springy', path: 'arc', dmg: 18, n: 1, spread: 0, speed: 21, life: 3, r: 0.4, cool: 1.8, burst: 1.6, linger: 3, push: 1, look: 'clot', size: 1, say: 'Leaves a pool that hurts' },
  scythe: { name: 'boomerang', type: 'light', path: 'back', dmg: 16, n: 1, spread: 0, speed: 27, life: 2.4, r: 0.75, cool: 2.6, pierce: 99, again: 0.28, push: 1, look: 'blade', size: 1.2, say: 'Flies out and comes back' },
  burr: { name: 'jumper', type: 'springy', path: 'arc', dmg: 20, n: 1, spread: 0, speed: 24, life: 4, r: 0.45, cool: 1.7, hop: 2, push: 3, look: 'burr', size: 1, say: 'Jumps to the next creature' },
  brood: { name: 'hunters', type: 'light', path: 'home', dmg: 11, n: 4, spread: 1.6, gap: 0.07, speed: 15, life: 3.6, r: 0.35, cool: 3, seek: 1, push: 1, look: 'seed', size: 0.9, say: 'Four that follow creatures' },
  beam: { name: 'laser', type: 'clear', path: 'beam', dmg: 30, n: 1, spread: 0, speed: 0, life: 0.22, reach: 34, r: 0.35, cool: 2.2, pierce: 99, push: 3, look: 'beam', size: 1, say: 'A line of light through everything' },
  bolt: { name: 'lightning', type: 'live', path: 'beam', dmg: 17, n: 1, spread: 0, speed: 0, life: 0.2, reach: 24, r: 0.9, cool: 1.3, chain: 2, push: 1, look: 'bolt', size: 1, say: 'Hits at once, then jumps to others' },
  wave: { name: 'wave', type: 'hard', path: 'crawl', dmg: 24, n: 1, spread: 0, speed: 19, life: 1.5, r: 1.1, cool: 2, pierce: 99, push: 6, look: 'crest', size: 1.3, say: 'Runs along the ground through all' },
  nova: { name: 'ring', type: 'springy', path: 'nova', dmg: 22, n: 1, spread: 0, speed: 17, life: 0.42, r: 0.9, cool: 3, pierce: 99, push: 9, look: 'ring', size: 1, say: 'A ring around you. Pushes back' },
  mine: { name: 'bomb', type: 'hard', path: 'mine', dmg: 46, n: 1, spread: 0, speed: 11, life: 14, r: 1.6, cool: 3.4, burst: 3.6, push: 8, look: 'mine', size: 1, say: 'Waits, then explodes under a creature' },
  rain: { name: 'rain', type: 'clear', path: 'rain', dmg: 15, n: 7, spread: 3.4, gap: 0.11, speed: 26, life: 2, r: 0.5, cool: 3.6, burst: 1.5, push: 2, look: 'shard', size: 1.1, say: 'Falls from the sky on one place' },
  swarm: { name: 'sparks', type: 'live', path: 'wave', dmg: 6, n: 9, spread: 0.55, gap: 0.035, speed: 23, life: 1.5, r: 0.28, cool: 1.8, push: 0.5, look: 'spark', size: 0.8, say: 'Nine small ones at once' },
  boulder: { name: 'rock', type: 'hard', path: 'arc', dmg: 58, n: 1, spread: 0, speed: 19, life: 4, r: 1.1, cool: 4, burst: 3, push: 12, heavy: 1, look: 'rock', size: 1.7, say: 'Slow and very heavy' },
  disc: { name: 'disc', type: 'light', path: 'line', dmg: 19, n: 1, spread: 0, speed: 31, life: 3, r: 0.5, cool: 1.5, bounce: 3, pierce: 1, push: 2, look: 'disc', size: 1.1, say: 'Bounces off ground and rock' },
  moons: { name: 'moons', type: 'clear', path: 'orbit', dmg: 12, n: 3, spread: 6.2832, speed: 5, life: 9, r: 0.5, cool: 10, pierce: 99, again: 0.5, push: 3, look: 'orb', size: 0.7, say: 'Three fly around you and hit what is near' },
  gust: { name: 'wind', type: 'light', path: 'line', dmg: 5, n: 1, spread: 0, speed: 32, life: 0.55, r: 2, cool: 1.6, pierce: 99, push: 20, look: 'puff', size: 1.8, say: 'Little damage, pushes far' },
  lance: { name: 'spear', type: 'hard', path: 'line', dmg: 48, n: 1, spread: 0, speed: 62, life: 0.9, r: 0.4, cool: 2.8, pierce: 3, push: 8, heavy: 1, look: 'lance', size: 1.6, say: 'One hard hit through several' },
};
// what a shot may be born with, beside its element. Strong beasts carry one or two
export const TRAITS = {
  twin: { name: 'double', does: 'One more piece', at: (S) => { S.n += S.path === 'orbit' || S.n > 3 ? 2 : 1; S.spread = Math.max(S.spread, 0.16); } },
  swift: { name: 'fast', does: 'Flies a third faster', at: (S) => { S.speed *= 1.35; S.reach *= 1.35; } },
  great: { name: 'big', does: 'Bigger, hits a wider place', at: (S) => { S.size *= 1.45; S.r *= 1.4; S.burst *= 1.3; } },
  seeking: { name: 'hunting', does: 'Turns towards creatures', at: (S) => { S.seek = Math.max(S.seek, 0.6); }, not: ['beam', 'bolt', 'nova', 'mine', 'moons', 'rain'] },
  splitting: { name: 'breaking', does: 'Breaks into three where it hits', at: (S) => { S.split += 3; }, not: ['beam', 'bolt', 'nova', 'moons'] },
  echoing: { name: 'repeating', does: 'Fires once more by itself', at: (S) => { S.echo += 1; }, not: ['moons'] },
  hungry: { name: 'healing', does: 'Heals you a little with every hit', at: (S) => { S.drain += 0.12; } },
  bursting: { name: 'exploding', does: 'Explodes where it hits', at: (S) => { S.burst = Math.max(S.burst + 0.6, 2.2); }, not: ['nova'] },
  lasting: { name: 'lasting', does: 'Leaves a pool where it hits', at: (S) => { S.linger += 2.5; }, not: ['nova', 'moons'] },
  heavy: { name: 'heavy', does: 'More damage, stops creatures sooner', at: (S) => { S.dmg *= 1.25; S.push += 5; S.heavy = 1; S.cool *= 1.1; } },
};
export const MODS = {                                          // one property of a material: what it does, in words with its number
  hard: { name: 'hard', does: (v) => (v > 2 ? `Goes through ${Math.ceil(v / 2)} more, +${v * 5}% damage` : `+${v * 5}% damage`), at: (S, v) => { S.dmg *= 1 + 0.05 * v; if (v > 2) S.pierce += Math.ceil(v / 2); } },
  light: { name: 'light', does: (v) => `Ready ${v * 7}% sooner, flies faster`, at: (S, v) => { S.cool *= 1 - 0.07 * v; S.speed *= 1 + 0.07 * v; } },
  springy: { name: 'elastic', does: (v) => `Bounces ${Math.ceil(v / 2)} more, pushes harder`, at: (S, v) => { S.bounce += Math.ceil(v / 2); S.push += v * 0.8; } },
  live: { name: 'electric', does: (v) => `Jumps to ${Math.ceil(v / 2)} more`, at: (S, v) => { S.chain += Math.ceil(v / 2); } },
  clear: { name: 'clear', does: (v) => (v > 3 ? 'Two more pieces, but weaker' : 'One more piece, but weaker'), at: (S, v) => { const m = v > 3 ? 2 : 1, was = S.n; S.n += m; S.dmg *= (was / S.n) * 1.28; S.spread = Math.max(S.spread, 0.09 * S.n); } },
  fire: { name: 'fire', does: () => 'Makes it a fire shot', at: (S) => { S.element = 'fire'; } }, ice: { name: 'ice', does: () => 'Makes it an ice shot', at: (S) => { S.element = 'ice'; } }, shock: { name: 'shock', does: () => 'Makes it a shock shot', at: (S) => { S.element = 'shock'; } }, acid: { name: 'acid', does: () => 'Makes it an acid shot', at: (S) => { S.element = 'acid'; } },
};
const seen = new Map();
export function makeShot(base, { element = '', traits = [], power = 1, tint = null, by = '' } = {}) {
  const B = BASES[base] || BASES.quill, T = traits.filter((t, i) => TRAITS[t] && traits.indexOf(t) === i && !TRAITS[t].not?.includes(base)).sort().slice(0, 3), E = ELEMENTS[element] ? element : ''; return { base: B === BASES[base] ? base : 'quill', element: E, traits: T, power: Math.round(clamp(power, 0.5, 30) * 20) / 20, tint: (tint || ELEMENTS[E].tint || [0.9, 0.85, 0.75]).map((c) => Math.round(c * 1000) / 1000), by, name: nameOf(base, E, T), level: 1, mods: [null, null, null], child: null };
}
export const nameOf = (base, element, traits) => [...traits.map((t) => TRAITS[t].name), ELEMENTS[element]?.name, BASES[base]?.name || 'needle'].filter(Boolean).join(' ');
export const titleOf = (s) => nameOf(s.base, s.element, s.traits) + (s.child ? ` + ${BASES[s.child.base]?.name || ''}` : '');      // fused: both of them
export const keyOf = (s) => `${s.base}|${s.element}|${s.traits.join(',')}${s.child ? `>${keyOf(s.child)}` : ''}`;
export const GLANDS = { fire: 'fire', ice: 'ice', shock: 'shock', acid: 'acid' };
// its strongest property decides; a gland carries its element instead
export function modOf(it) { if (!it) return null; if (it.element && GLANDS[it.element]) return { kind: it.element, v: 5, name: it.name, tint: it.tint }; const p = propsOf(it); let best = null; for (const k in p) if (MODS[k] && p[k] > 0 && (!best || p[k] > p[best])) best = k; return best ? { kind: best, v: p[best], name: it.name, tint: it.tint } : null; }
export const modWords = (m) => `${word(m.kind)[0].toUpperCase()}${word(m.kind).slice(1)}: ${MODS[m.kind].does(m.v).replace(/^[A-Z]/, (c) => c.toLowerCase())}`;
export const LEVEL = 0.12;                                     // each level: that much more damage. Level n costs n spare pieces of the same shot
export const costOf = (s) => (s.level >= 12 ? Infinity : s.level + 1);
export function ready(s, you = null, deep = 0) {
  const B = BASES[s.base] || BASES.quill, S = { base: s.base, path: B.path, look: B.look, say: B.say, dmg: B.dmg * (you ? 1 : 0.62), n: B.n, spread: B.spread, gap: B.gap || 0, speed: B.speed, reach: B.reach || 0, life: B.life, r: B.r, cool: B.cool, size: B.size, push: B.push || 0, pierce: B.pierce || 0, bounce: B.bounce || 0, split: 0, seek: B.seek || 0, chain: B.chain || 0, burst: B.burst || 0, linger: B.linger || 0, hop: B.hop || 0, again: B.again || 0, heavy: B.heavy || 0, echo: 0, drain: 0, element: s.element, tint: s.tint, child: null, name: s.name, mix: blendOf([[B.type, 6], ...(s.mods || []).filter((m) => m && MODS[m.kind] && !ELEMENTS[m.kind]).map((m) => [m.kind, m.v])]) };
  for (const t of s.traits || []) TRAITS[t]?.at(S); for (const m of s.mods || []) if (m && MODS[m.kind]) MODS[m.kind].at(S, m.v); S.dmg *= s.power * (1 + LEVEL * ((s.level || 1) - 1)) * (you?.shot || 1); S.cool = Math.max(0.35, S.cool * (you?.haste || 1)); if (S.element) S.tint = s.element === S.element ? s.tint : ELEMENTS[S.element].tint; S.n = Math.min(15, S.n); if (S.element === 'shock') S.chain += 1;
  if (s.child && !deep) { S.child = ready(s.child, you, 1); S.child.dmg *= 0.55; S.child.n = Math.min(S.child.n, 5); if (S.child.path === 'beam' || S.child.path === 'orbit') S.child.path = 'line', S.child.speed = 28, S.child.life = 0.8, S.child.look = 'spark'; } if (S.element === 'fire' && S.look === 'shard') S.look = 'spark'; return S;
}
export function fuse(a, b) { const c = { ...b, child: null, mods: [...b.mods], traits: [...b.traits] }, s = { ...a, traits: [...a.traits], mods: [...a.mods], child: c, power: Math.round((a.power + b.power) * 10) / 20 }; s.name = titleOf(s); return s; }
export const canFuse = (a, b) => !!a && !!b && a !== b && !a.child && !b.child && b.base !== 'moons';
export function words(s) {
  const o = [{ t: BASES[s.base].say, k: 'base' }]; if (s.element) o.push({ t: ELEMENTS[s.element].does, k: s.element }); for (const t of s.traits) o.push({ t: TRAITS[t].does, k: 'trait' }); for (const m of s.mods) if (m) o.push({ t: modWords(m), k: 'mod', tint: m.tint }); if (s.child) o.push({ t: `Where it hits: ${nameOf(s.child.base, s.child.element, s.child.traits)}`, k: 'child' }); return o;
}
export const stats = (S) => ({ damage: Math.round(S.dmg * S.n * (1 + S.echo * 0.6)), piece: Math.round(S.dmg), n: S.n, wait: Math.round(S.cool * 10) / 10, reach: Math.round(S.path === 'beam' ? S.reach : S.path === 'orbit' || S.path === 'mine' ? S.r : Math.min(60, S.speed * S.life * (S.path === 'nova' ? 1 : 0.8))), second: Math.round(S.dmg * S.n * (1 + S.echo * 0.6) / S.cool) });
// what a strong one may carry: picked by its own numbers
export function traitsFor(seed, n, base) { const r = new Rng(seed, 'traits'), L = Object.keys(TRAITS).filter((t) => !TRAITS[t].not?.includes(base)), o = []; while (o.length < n && L.length) o.push(L.splice(r.int(0, L.length - 1), 1)[0]); return o; }
export const tintFor = (element, own) => (ELEMENTS[element]?.tint ? mix(ELEMENTS[element].tint, own || ELEMENTS[element].tint, own ? 0.12 : 0) : own || [0.9, 0.85, 0.75]);
void hashStr; void seen;
