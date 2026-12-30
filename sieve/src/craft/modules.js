// What one takes off a beast for one's weapons. It follows from what the beast is: its gear gives the top, its attacks the special attack, what it shoots, its body and what is odd about it the rest. Pure; runs in node.
//   yields(spec) -> { head: id | null, mods: [card], rare: [card] }      what fits it, always the same for the same beast; craft/trio.js partsOf makes its three parts of that. rare: from strong ones
//   drop(spec, S, r, { elite }) -> { S, got: [{ part, more: one had it already }] }      after a kill. S: the store of craft/trio.js
//   sources(roster, S, place) -> [{ spec, id }]      who here leaves something new for that place      partThing(id) -> a thing for pictures (craft/pieces.js, ui/art.js)
import { CROWNS } from './weapon.js';
import { partFrom, CROSSED } from './parts.js';
import { part, partsOf, give, has, found } from './trio.js';
import { MODS } from './tree.js';
import { shoots } from '../beasts/genome.js';
import { hashStr } from '../core/hash.js';

export const HEAD = { blades: 'arm', jaws: 'jaws', horns: 'horn', spike: 'spike', sting: 'sting', doors: 'door', rotor: 'rotor', lashes: 'lash' };
const MOVE = { pounce: 'leap', charge: 'lunge', thrust: 'lunge', whirl: 'whirl', reap: 'whirl', stomp: 'slam', quake: 'slam', slash: 'flurry', cross: 'flurry', stab3: 'flurry', bite: 'leap', toss: 'slam', drag: 'hook', lash: 'hook', grab: 'hook', hammer: 'slam', bash: 'slam', lunge: 'lunge', swerve: 'lunge', vault: 'leap', dive: 'leap', mow: 'whirl', rage: 'flurry' }, SENDS = { trap: 'mine', flare: 'ring', pulse: 'ring', overload: 'ring', cutwave: 'wave' }, STYLE = { guardian: ['shell', 'mirror'], stalker: ['chase', 'after'], swarm: ['quick', 'twin'], charger: ['push', 'charge'], grappler: ['tie', 'pull'], diver: ['lift', 'cut'], brawler: ['swell', 'crash'], sniper: ['long', 'mark'], trapper: ['light'] };
const SHOT = { quill: 'needle', lance: 'needle', disc: 'disc', wave: 'wave', nova: 'ball', mine: 'mine', bolt: 'bolt', beam: 'bolt', orb: 'ball', moons: 'ball', brood: 'ball', burr: 'disc', spit: 'ball', scythe: 'throw', rain: 'rain', boulder: 'rain', gust: 'wave', shard: 'needle', swarm: 'post' };
const GEAR = { blades: ['twin', 'cut'], jaws: ['drain', 'swell'], horns: ['push', 'charge'], spike: ['long', 'mark'], cannon: ['big', 'hold'], guns: ['ready'], sting: ['stun', 'chase'], quills: ['riposte'], glands: ['pool', 'spread'], lens: ['mark', 'ready'], doors: ['mirror', 'shell'], core: ['after', 'shell'], lashes: ['tie', 'pull'], rotor: ['swell', 'throw'], vents: ['trail', 'cut'], mast: ['post', 'ready'] };
const HIDE = { plated: ['stun', 'crash', 'charge'], flesh: ['quick', 'lift', 'chase'], crystal: ['long', 'shatter', 'mirror'], jelly: ['pull', 'pool', 'shell'], dark: ['drain', 'after', 'trail'] };
// what bends the rest: from strong and strange ones
const ODD = { twin: 'repeat', swift: 'every', great: 'big', seeking: 'seek', splitting: 'split', echoing: 'repeat', hungry: 'drain', bursting: 'burst', lasting: 'pool', heavy: 'hold' }, WEIRD = { orb: 'orbit', moons: 'orbit', brood: 'seek', swarm: 'split', shard: 'split', burr: 'ricochet', disc: 'ricochet', boulder: 'burst', nova: 'burst', scythe: 'return', mine: 'light', bolt: 'every', beam: 'every', spit: 'spread' }, STRANGE = { plated: ['quake', 'split'], flesh: ['every', 'burst'], crystal: ['ricochet', 'light'], jelly: ['orbit', 'return'], dark: ['seek', 'blink'] };
const one = (L) => [...new Set(L.filter(Boolean))], kept = new WeakMap();
export function yields(b) {
  let Y = kept.get(b); if (Y) return Y; const arms = b.arms || [], shot = shoots(b) ? SHOT[b.shot?.base] : null, first = MOVE[(b.moves || []).find((m) => MOVE[m])], two = GEAR[arms[0]] || [], own = HIDE[b.hide] || HIDE.plated, more = STYLE[b.style] || [], sent = SENDS[(b.moves || []).find((m) => SENDS[m])], k = (b.seed >>> 0) % 3;
  const base = (b.frame === 'crab' && 'claw') || arms.map((a) => HEAD[a]).find(Boolean) || null;
  // on a world nobody has been to: one of its special attacks, whichever, not always the first; fewer of what every body gives; and what only that world leaves, out of the times and the things it leans to (clan.gift)
  if (b.clan?.gift) {
    const s = b.seed >>> 0, G = b.clan.gift, all = one((b.moves || []).map((m) => MOVE[m])), C = CROSSED.filter((x) => G.when.includes(x.gift.when) && G.what.includes(x.gift.what)), far_ = C.filter((x) => x.gift.how === G.how), near = C.filter((x) => x.gift.how === 'at'), any = CROSSED.filter((x) => x.gift.how === 'at' && (G.when.includes(x.gift.when) || G.what.includes(x.gift.what))), at = (L, k_) => L.length ? L[(s >>> k_) % L.length].id : null, fav = all.find((m) => m === G.move), own_ = [fav || (s % 5 < 2 && all.length ? all[(s >>> 3) % all.length] : null), sent && (!shot || s % 4 === 0) ? (sent === 'ring' ? G.send : sent) : null];
    Y = { shot, head: base && partFrom(b, base), mods: one([shot, ...own_, b.element, k ? two[(s >>> 5) % 2] : more[(s >>> 5) % 2], own[(s >>> 7) % 3], at(near.length ? near : any, 9), k === 1 ? at(any, 12) : null]), rare: one([at(far_, 11), at(far_, 14), ODD[b.shot?.traits?.[0]], shot && WEIRD[b.shot?.base], STRANGE[b.hide]?.[s % 2], ...(b.cls === 'mighty' ? Object.keys(CROWNS) : [])]) };
  } else Y = { shot, head: base && partFrom(b, base), mods: one([shot, sent, first, b.element, two[k % 2], more[k % 2], own[0], own[1 + k % 2]]), rare: one([ODD[b.shot?.traits?.[0]], shot && WEIRD[b.shot?.base], ...(STRANGE[b.hide] || []), ...(b.cls === 'mighty' ? Object.keys(CROWNS) : [])]) }; Y.rare = Y.rare.filter((c) => !Y.mods.includes(c)); kept.set(b, Y); return Y;
}
const LEAVES = { small: 0.1, medium: 0.18, large: 0.45, mighty: 1 }, FEW = 3;
// after a kill: one of its three parts (craft/trio.js partsOf), all of them from the largest. The first few enemies always leave something, a new kind often, the others seldom; what one has not got comes first, and what one has makes that a level better
export function drop(b, S, r, { elite = false } = {}) {
  const P = Object.values(partsOf(b, yields(b), elite)).filter(Boolean), id = String(b.seed >>> 0), n = S.seen[id] || 0, few = Object.keys(S.seen).length < FEW, got = []; let o = { ...S, seen: { ...S.seen, [id]: n + 1 } }, left = P; const give_ = (x) => { got.push({ part: x, more: has(o, x) }); o = give(o, x, b.name); left = left.filter((y) => y !== x); };
  if (!found(S).length) { give_(P[0]); return { S: o, got }; }      // the very first: what one sees best
  if (!elite && !b.old && !r.chance(n ? LEAVES[b.cls] * (b.clan && n < 4 ? 1.8 : 1) : few ? 1 : 0.45)) return { S: o, got }; if (b.old) give_(P[0]);
  for (let i = got.length; i < (b.cls === 'mighty' ? 3 : 1) && left.length; i++) { const W = left.map((x) => (has(o, x) ? 0.3 : 1)); let q = r.next() * W.reduce((a, c) => a + c, 0), k = 0; while (k < left.length - 1 && (q -= W[k]) >= 0) k++; give_(left[k]); } return { S: o, got };
}
// who here leaves a part for this place one has not got
export const sources = (roster, S, place) => { const L = []; for (const spec of roster) { const id = partsOf(spec, yields(spec))[place]; if (id && !has(S, id) && !L.some((x) => x.id === id)) L.push({ spec, id }); } return L; };

// ---- as things
const thing = (kind, id, name, tint) => { const s = hashStr(`${kind} ${id}`) >>> 0; return { kind, id, seed: s, species: s, uid: s, name, tint, count: 1 }; };
export const modThing = (id) => { const m = MODS[id]; return thing('weapon', `mod:${id}`, m.name, [1, 3, 5].map((i) => parseInt(m.col.slice(i, i + 2), 16) / 255)); };
export const partThing = (id) => { const p = part(id), c = p.hide ? [0, 1, 2].map((i) => Math.min(1, 0.12 + p.body[i] * 1.3 + 0.35 * p.glow[i])) : [0.6, 0.62, 0.66]; return thing('weapon', id, p.name, c); };      // for pictures and pop-ups
