// Potions: what one is made of and what it does. Pure rules, and simple ones: a plant or a fish says what it does, always the same one thing;
// a piece of a creature makes it stronger, a finer piece more so; a mineral makes it last longer. Only the plant is needed. A plant from a cave makes it a third stronger again.
//
//   slotOf(item) -> 'plant' | 'beast' | 'stone' | null       which of the three places it goes into
//   effectOf(item) -> id of EFFECTS       strengthOf(item) -> 1 | 2       longer(item) -> 0.1..0.5
//   brew({ plant, beast, stone }, { long, rich }) -> { key, id, k: 1..3, rich, secs, tint, name }      long and rich: what the cooker adds
//   gives(id, k, rich) -> what it does, in words and numbers      COFFEE      can always be had and needs nothing
//   sum(list of those at work) -> { els: [element], hurt, fast, cool, echo, prism, pace, guard, firm, drain, shade, giant, slow, cut, band, swim, leap, far, stay }      as multipliers, for the game to use as they are
// A new effect is a line in EFFECTS, a number in sum(), a picture in ui/potion-signs.js and a plant's property in BY.
import { PROPS, propsOf } from './matter.js';
import { hash2, hashStr } from '../core/hash.js';

const FOOD = new Set(['flower', 'fungus', 'fibre', 'kelp', 'fish', 'graft']), ROCK = new Set(['stone', 'metal', 'crystal']);
export const edible = (it) => !!it && FOOD.has(it.kind);
export const slotOf = (it) => (!it ? null : it.beast ? 'beast' : FOOD.has(it.kind) ? 'plant' : ROCK.has(it.kind) ? 'stone' : null);
const pc = (v) => `${Math.round(v * 100)}%`;
// secs: without a mineral; v: how much, by strength; fight: of use in a fight; splash: what the last of it does to creatures where the bottle breaks
export const EFFECTS = {
  fire: { name: 'fire', secs: 20, v: [0.1, 0.25, 0.4], tint: [1, 0.34, 0.06], fight: 1, splash: 'fire', says: (v) => `Your hits burn, damage +${pc(v)}` },
  ice: { name: 'ice', secs: 20, v: [0.1, 0.25, 0.4], tint: [0.42, 0.82, 1], fight: 1, splash: 'ice', says: (v) => `Your hits slow and freeze, damage +${pc(v)}` },
  shock: { name: 'shock', secs: 20, v: [0.1, 0.25, 0.4], tint: [0.72, 0.5, 1], fight: 1, splash: 'shock', says: (v) => `Your hits jump to one more, damage +${pc(v)}` },
  acid: { name: 'acid', secs: 20, v: [0.1, 0.25, 0.4], tint: [0.55, 0.95, 0.16], fight: 1, splash: 'acid', says: (v) => `Your hits weaken armor, damage +${pc(v)}` },
  fast: { name: 'fast hits', secs: 20, v: [0.35, 0.5, 0.7], tint: [1, 0.2, 0.24], fight: 1, splash: 'push', says: (v) => `Your weapon hits ${pc(v)} faster` },
  cool: { name: 'fast shots', secs: 20, v: [0.35, 0.5, 0.62], tint: [0.2, 0.5, 1], fight: 1, splash: 'push', says: (v) => `Shots, push and dash ready ${pc(v)} sooner` },
  echo: { name: 'double shots', secs: 20, v: [0.5, 0.7, 0.9], tint: [0.95, 0.55, 0.85], fight: 1, splash: 'push', says: (v) => `Every shot flies twice, the second with ${pc(v)} damage` },
  prism: { name: 'triple shots', secs: 20, v: [0.45, 0.55, 0.65], tint: [0.75, 0.95, 0.9], fight: 1, splash: 'push', says: (v) => `Every shot splits in three, each with ${pc(v)} damage` },
  run: { name: 'speed', secs: 20, v: [0.25, 0.35, 0.5], tint: [1, 0.78, 0.2], fight: 1, splash: 'push', says: (v) => `Run ${pc(v)} faster` },
  skin: { name: 'stone skin', secs: 20, v: [0.35, 0.5, 0.65], tint: [0.55, 0.52, 0.5], fight: 1, splash: 'push', says: (v) => `${pc(v)} less damage, nothing pushes you back` },
  drain: { name: 'life', secs: 20, v: [0.06, 0.1, 0.15], tint: [0.7, 0.04, 0.12], fight: 1, splash: 'push', says: (v) => `Hits heal you by ${pc(v)} of their damage` },
  shade: { name: 'hiding', secs: 8, v: [2, 3, 4], tint: [0.2, 0.14, 0.36], fight: 1, says: (v) => `Creatures cannot see you. Your first hit does ${v} times the damage and ends it` },
  giant: { name: 'giant', secs: 10, v: [0.4, 0.6, 0.9], tint: [0.85, 0.5, 0.2], fight: 1, splash: 'push', says: (v) => `Twice your size, damage +${pc(v)}, you can step on small creatures` },
  slow: { name: 'slow time', secs: 6, v: [0.4, 0.5, 0.65], tint: [0.55, 0.75, 0.75], fight: 1, splash: 'push', says: (v) => `Creatures and their shots ${pc(v)} slower` },
  cut: { name: 'cutting', secs: 180, v: [0.3, 0.6, 0.9], tint: [0.75, 0.8, 0.88], says: (v) => `Cut ${pc(v)} faster` },
  swim: { name: 'swimming', secs: 180, v: [0.25, 0.5, 0.75], tint: [0.15, 0.6, 0.75], says: (v) => `Swim ${pc(v)} faster` },
  leap: { name: 'jumping', secs: 180, v: [0.35, 0.7, 1], tint: [0.4, 0.85, 0.5], says: (v) => `Jump ${pc(v)} higher` },
  trail: { name: 'walking', secs: 180, v: [0.12, 0.18, 0.25], tint: [0.9, 0.65, 0.4], says: (v) => `Walk and run ${pc(v)} faster` },
  far: { name: 'scanning', secs: 180, v: [0.4, 0.8, 1.2], tint: [0.5, 0.9, 0.7], says: (v) => `Scan ${pc(v)} farther` },
};
export const IDS = Object.keys(EFFECTS), LIMIT = 3;                 // LIMIT: bottles of a kind at the belt, and from one brew
// what a plant is most like, compared to what is usual among them, and then which of these it is: always the same for the same plant
const BY = { hard: ['skin', 'cut', 'acid', 'giant'], light: ['fast', 'swim', 'cool', 'shade'], springy: ['echo', 'leap', 'drain', 'slow'], live: ['fire', 'shock', 'run', 'trail'], clear: ['prism', 'ice', 'far'] };
const USUAL = { hard: 0.35, light: 3.4, springy: 3.3, live: 0.8, clear: 0.7 }, WEIGHT = { hard: 1.9, light: 1.3, springy: 1.2, live: 2.0, clear: 1.6 };
export function effectOf(it) { const q = propsOf(it), p = PROPS.reduce((a, b) => ((q[b] - USUAL[b]) * WEIGHT[b] > (q[a] - USUAL[a]) * WEIGHT[a] ? b : a)), L = BY[p]; return L[hash2((it.species ?? it.seed ?? 0) >>> 0, 0x907) % L.length]; }
export const RARE = 1.3, rare = (it) => slotOf(it) === 'plant' && !!it.find, richOf = (it) => (rare(it) ? RARE + (it.grade ? 0.06 * (it.grade - 3) : 0) : 1);      // what grows in caves and nowhere else; and the fruit of strange trees, the more the higher its level
const most = (it) => { const p = propsOf(it); let m = 0; for (const k of PROPS) if (p[k] > m) m = p[k]; return m; };
export const strengthOf = (it) => (it?.beast ? (most(it) >= 5 ? 2 : 1) : 0), longer = (it) => (it ? Math.min(0.5, Math.max(1, most(it)) * 0.1) : 0);
export function brew({ plant, beast = null, stone = null }, { long = 1, rich = 1 } = {}) {
  if (slotOf(plant) !== 'plant') return null; const id = effectOf(plant), E = EFFECTS[id]; rich *= richOf(plant); const k = 1 + strengthOf(beast), secs = Math.round(E.secs * (1 + longer(stone)) * long);
  return { key: `${id}.${k}.${secs}.${Math.round(rich * 100)}`, id, k, rich, secs, tint: E.tint, name: `${E.name} potion` };
}
export const COFFEE = { key: 'coffee', id: 'trail', k: 1, rich: 1, secs: 120, tint: [0.12, 0.07, 0.04], name: 'coffee' };
const MOST = { cool: 0.75, skin: 0.8, slow: 0.8, echo: 1, prism: 0.8 };
export const valueOf = (id, k, rich = 1) => { const v = EFFECTS[id].v[k - 1]; return id === 'shade' ? v : Math.min(MOST[id] || 9, v * rich); };
export const gives = (id, k, rich = 1) => EFFECTS[id].says(valueOf(id, k, rich));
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
