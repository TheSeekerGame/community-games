// Potions: any three things in the pot make one. Pure rules, and always the same: what it does goes by the kinds of the three (craft/heaps.js), how strong it is by how many of them are good ones.
//
//   slotOf(item) -> one of POT | null       what it counts as in the pot      mix([kind x3]) -> id of EFFECTS      keyOf([kind x3]) -> 'wood+wood+plant', the same in any order      all() -> { key: id }, all 84      FAMILY[kind] -> [ids] of its own      secsOf(id, long) -> how long one bottle lasts
//   brew([item x3], { long, rich }) -> { key, id, k: 1..3, rich, secs, tint, name } | null      k: stars, 1 + how many of the three are good ones (heaps.js star)      long, rich: what an old kitchen and treasures add
//   EFFECTS[id] = { name, secs, v, tint, fight, splash, says }      COFFEE      can always be had and needs nothing
//   sum(list of those at work) -> { els: [element], hurt, fast, cool, echo, prism, pace, guard, firm, drain, shade, giant, slow, cut, band, swim, leap, far, stay }      as multipliers, for the game to use as they are
// A new effect is a line in EFFECTS, a number in sum(), a picture in ui/potion-signs.js and a place in PAIR.
import { heapOf, groupOf, star } from './heaps.js';
import { hashStr } from '../core/hash.js';

const LONGER = 1.3;
// secs: how long; v: how much, by strength; fight: of use in a fight; splash: what the last of it does to creatures where the bottle breaks
export const EFFECTS = {
  fire: { name: 'Fire', secs: 20, v: [0.1, 0.25, 0.4], tint: [1, 0.34, 0.06], fight: 1, splash: 'fire', says: 'Attacks burn enemies' },
  ice: { name: 'Ice', secs: 20, v: [0.1, 0.25, 0.4], tint: [0.42, 0.82, 1], fight: 1, splash: 'ice', says: 'Attacks freeze enemies' },
  shock: { name: 'Lightning', secs: 20, v: [0.1, 0.25, 0.4], tint: [0.72, 0.5, 1], fight: 1, splash: 'shock', says: 'Attacks chain to one more enemy' },
  acid: { name: 'Acid', secs: 20, v: [0.1, 0.25, 0.4], tint: [0.55, 0.95, 0.16], fight: 1, splash: 'acid', says: 'Attacks melt armor' },
  fast: { name: 'Attack speed', secs: 20, v: [0.35, 0.5, 0.7], tint: [1, 0.2, 0.24], fight: 1, splash: 'push', says: 'Increases attack speed' },
  cool: { name: 'Cooldown', secs: 20, v: [0.35, 0.5, 0.62], tint: [0.2, 0.5, 1], fight: 1, splash: 'push', says: 'Reduces Special and dash cooldowns' },
  echo: { name: 'Double shot', secs: 20, v: [0.5, 0.7, 0.9], tint: [0.95, 0.55, 0.85], fight: 1, splash: 'push', says: 'Doubles your projectiles' },
  prism: { name: 'Triple shot', secs: 20, v: [0.45, 0.55, 0.65], tint: [0.75, 0.95, 0.9], fight: 1, splash: 'push', says: 'Triples your projectiles' },
  run: { name: 'Speed', secs: 20, v: [0.25, 0.35, 0.5], tint: [1, 0.78, 0.2], fight: 1, splash: 'push', says: 'Increases movement speed in combat' },
  skin: { name: 'Armor', secs: 20, v: [0.35, 0.5, 0.65], tint: [0.55, 0.52, 0.5], fight: 1, splash: 'push', says: 'Reduces damage taken' },
  drain: { name: 'Lifesteal', secs: 20, v: [0.06, 0.1, 0.15], tint: [0.7, 0.04, 0.12], fight: 1, splash: 'push', says: 'Attacks restore health' },
  shade: { name: 'Invisibility', secs: 8, v: [2, 3, 4], tint: [0.2, 0.14, 0.36], fight: 1, says: 'Enemies cannot see you. Your first hit deals bonus damage' },
  giant: { name: 'Giant', secs: 10, v: [0.4, 0.6, 0.9], tint: [0.85, 0.5, 0.2], fight: 1, splash: 'push', says: 'Increases your size and damage' },
  slow: { name: 'Slow time', secs: 6, v: [0.4, 0.5, 0.65], tint: [0.55, 0.75, 0.75], fight: 1, splash: 'push', says: 'Slows enemies and their projectiles' },
  cut: { name: 'Cutting', secs: 180, v: [0.3, 0.6, 0.9], tint: [0.75, 0.8, 0.88], says: 'Increases cutting speed' },
  swim: { name: 'Swimming', secs: 180, v: [0.25, 0.5, 0.75], tint: [0.15, 0.6, 0.75], says: 'Increases swim speed' },
  leap: { name: 'Jump', secs: 180, v: [0.35, 0.7, 1], tint: [0.4, 0.85, 0.5], says: 'Increases jump height' },
  trail: { name: 'Movement', secs: 180, v: [0.12, 0.18, 0.25], tint: [0.9, 0.65, 0.4], says: 'Increases movement speed' },
  far: { name: 'Scanner', secs: 180, v: [0.4, 0.8, 1.2], tint: [0.5, 0.9, 0.7], says: 'Increases scanner range' },
};
export const IDS = Object.keys(EFFECTS), LIMIT = 3;                 // LIMIT: bottles of a kind at the belt, and from one brew
// ---- what comes of three. Every kind has two or three potions of its own. Two alike give one of theirs, and the third says which, in the order of POT; three different give one that belongs to any of them
export const POT = ['wood', 'stone', 'metal', 'crystal', 'plant', 'fish', 'enemy'];
const [FAMILY, PAIR] = [{ wood: 'fire leap trail', stone: 'skin giant', metal: 'cut shock cool', crystal: 'prism far echo', plant: 'acid run', fish: 'swim ice slow', enemy: 'fast drain shade' }, { wood: 'fire trail fire fire leap trail leap', stone: 'giant skin skin giant skin skin giant', metal: 'cut cut cut cool shock shock cool', crystal: 'far far echo prism prism echo prism', plant: 'run acid acid run acid acid run', fish: 'swim ice slow ice swim ice slow', enemy: 'fast drain fast shade drain shade fast' }].map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.split(' ')])));
const at = (h) => POT.indexOf(h), ABC = (f) => { for (let a = 0; a < 7; a++) for (let b = a; b < 7; b++) for (let c = b; c < 7; c++) f(a, b, c); }, THREE = {};
export { FAMILY };
export const keyOf = (L) => [...L].sort((a, b) => at(a) - at(b)).join('+');
{ const n = {}; for (const h of POT) for (const p of PAIR[h]) n[p] = (n[p] || 0) + 1; ABC((a, b, c) => { if (a === b || b === c) return; const L = [a, b, c], M = L.flatMap((_, i) => FAMILY[POT[L[(a + b + c + i) % 3]]]), k = L.map((i) => POT[i]).join('+'), p = k === 'wood+stone+plant' ? 'run' : M.reduce((x, y) => (n[y] < n[x] ? y : x)); THREE[k] = p; n[p]++; }); }      // whichever of theirs is the rarest so far, so that all 19 come up about as often
export function mix(L) { const two = L.find((h, i) => L.indexOf(h) !== i); return two ? PAIR[two][at(L.find((h) => h !== two) || two)] : THREE[keyOf(L)]; }
export const all = () => { const o = {}; ABC((a, b, c) => { const L = [POT[a], POT[b], POT[c]]; o[keyOf(L)] = mix(L); }); return o; };
export const slotOf = (it) => { const h = heapOf(it), g = groupOf(h); return g === 'rare' ? (it.kind === 'crystal' ? 'crystal' : 'metal') : POT.includes(g) ? g : null; };
export const secsOf = (id, long = 1) => Math.round(EFFECTS[id].secs * LONGER * long);
export function brew(L, { long = 1, rich = 1 } = {}) {
  const K = L?.length === 3 ? L.map(slotOf) : [null]; if (K.includes(null)) return null; const id = mix(K), E = EFFECTS[id], k = Math.min(3, 1 + L.filter(star).length), secs = secsOf(id, long);
  return { key: `${id}.${k}.${secs}.${Math.round(rich * 100)}`, id, k, rich, secs, tint: E.tint, name: `${E.name} potion` };
}
export const COFFEE = { key: 'coffee', id: 'trail', k: 1, rich: 1, secs: 120, tint: [0.12, 0.07, 0.04], name: 'Coffee' };
const MOST = { cool: 0.75, skin: 0.8, slow: 0.8, echo: 1, prism: 0.8 };
export const valueOf = (id, k, rich = 1) => { const v = EFFECTS[id].v[k - 1]; return id === 'shade' ? v : Math.min(MOST[id] || 9, v * rich); };
export const seed = (p) => hashStr(p.key) >>> 0;
export function sum(L) {
  const o = { els: [], hurt: 1, fast: 1, cool: 1, echo: 0, prism: 0, pace: 1, guard: 1, firm: false, drain: 0, shade: 0, giant: 0, slow: 1, cut: 1, band: 0, swim: 1, leap: 1, far: 1, stay: 1 };
  for (const p of L) {
    const v = valueOf(p.id, p.k, p.rich); switch (p.id) {
      case 'fire': case 'ice': case 'shock': case 'acid': o.els.push(p.id); o.hurt *= 1 + v; break; case 'fast': o.fast *= 1 + v; break; case 'cool': o.cool *= 1 - v; break; case 'echo': o.echo = v; break; case 'prism': o.prism = v; break;
      case 'run': case 'trail': o.pace *= 1 + v; break; case 'skin': o.guard *= 1 - v; o.firm = true; break; case 'drain': o.drain += v; break; case 'shade': o.shade = v; break; case 'giant': o.giant = 1; o.hurt *= 1 + v; break; case 'slow': o.slow = 1 - v; break;
      case 'cut': o.cut *= 1 + v; if (p.k >= 3) o.band = 1; break; case 'swim': o.swim *= 1 + v; break; case 'leap': o.leap *= 1 + v; break; case 'far': o.far *= 1 + v; o.stay = 1 + 0.5 * p.k; break; default:
    }
  }
  return o;
}
