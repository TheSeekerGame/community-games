// What all enemies of one world have in common, so that one knows them for that world's and for no other's. Pure numbers, drawn once for the world and carried in each spec (spec.clan): a worker that grows the skin needs nothing else.
//   clanOf(world) -> null (somebody has been there before) | {
//     form   what is done to every body (beasts/graft.js FORM): one of FORMS, with n, k, tilt and side
//     grow   what stands on every body: { what, how, n, size, tip }      livery { main, second, glow, where, amount, mark: { kind, scale, k } }
//     gear, styles   what most of them carry and how they fight      far   how many shoot      plan   which kinds there are (PLANS)      ways   what they do together, or when they die (beasts/clan-ways.js) }
//   It leans on the idea of the world (universe/idea.js: its shape, material, tone and beat) and on the colours all that lives there wears (life/coat.js), but is never as light or dark as the ground: in a fight one has to see it.
//   liveryOf(clan, hide, element, q) -> the colours of one of them (spec.colors)
import { Rng } from '../core/hash.js';
import { isNew } from '../universe/world.js';
import { mix, shift, hex, toLab, fromLab } from '../core/color.js';
import { tintsOf } from '../essence/tints.js';
import { ELEMENTS } from '../fight/shots.js';
import { waysOf } from './clan-ways.js';

export const FORMS = ['crown', 'many', 'giant', 'gap', 'twin', 'reach', 'orbit'], GROWS = ['shard', 'plate', 'tube', 'knob', 'blade', 'thread', 'disc', 'hoop'], HOWS = ['spine', 'rows', 'strewn', 'rim', 'one', 'rear', 'side', 'none'];
export const WHERE = ['limbs', 'back', 'belly', 'front', 'rear', 'tips', 'half', 'bands', 'joints'];
// which kinds there are. Each: [size, when, where, more]. few in number: a world is known by its three or four shapes
export const PLANS = {
  one: { frames: 1, L: [['small'], ['medium'], ['medium', 'night'], ['large']], pack: 1.2 },             // one body, from the size of a hand to that of a house
  two: { frames: 2, L: [['small'], ['medium'], ['medium', 'night'], ['large'], ['large', 'night']], pack: 1.1 },
  swarm: { frames: 2, L: [['small'], ['small', 'night'], ['small', 'any', 'shore'], ['medium'], ['large']], pack: 1.35 },
  giants: { frames: 2, L: [['medium'], ['large'], ['large', 'night'], ['large', 'any', 'high'], ['small']], pack: 1 },
  air: { frames: 2, air: true, L: [['small'], ['medium'], ['medium', 'night'], ['large']], pack: 1.15 },
  night: { frames: 3, L: [['medium', 'day'], ['small'], ['small', 'night'], ['medium', 'night'], ['medium', 'night'], ['large', 'night']], pack: 1.1 },
  many: { frames: 4, L: [['small'], ['medium'], ['medium', 'day'], ['medium', 'night'], ['large'], ['medium', 'weather'], ['medium', 'any', 'high']], pack: 1 },
};
// what goes with the shape a world is built of (idea.family), and with what it is made of (idea.material)
const GROW_OF = { blade: ['blade', 'blade', 'plate'], orb: ['knob', 'knob', 'disc'], plate: ['plate', 'plate', 'disc'], spire: ['shard', 'tube', 'blade'], coil: ['hoop', 'hoop', 'thread'], lace: ['thread', 'thread', 'hoop'], shard: ['shard', 'shard', 'blade'], column: ['tube', 'tube', 'knob'] }, FORM_OF = { blade: ['reach', 'crown'], orb: ['orbit', 'giant'], plate: ['gap', 'many'], spire: ['reach', 'crown'], coil: ['twin', 'orbit'], lace: ['many', 'crown'], shard: ['gap', 'orbit'], column: ['reach', 'twin'] };
const MADE_OF = { sand: 'flesh', ash: 'dark', clay: 'flesh', chalk: 'plated', basalt: 'dark', ice: 'crystal', glass: 'crystal', salt: 'crystal', metal: 'plated', resin: 'jelly' };
// a light. Out of the colours of that world, and seldom the pale teal so many of them have: then it is turned until it is another. Never dim, never white
const TEAL = [2.55, 3.95], hue = (c) => { const q = toLab(c); return (Math.atan2(q[2], q[1]) + 6.2832) % 6.2832; };
function light(w, q) { const p = w.pal, L = [p.accent, p.accent, p.accent2, p.f1, p.f2, p.f0, p.sand].filter(Boolean); let c = q.pick(L), h = hue(c) + q.gauss() * 0.15 + (q.chance(0.2) ? q.pick([1.2, 2.5, -1.2]) : 0); h = (h + 12.5664) % 6.2832; if (h > TEAL[0] && h < TEAL[1] && !q.chance(0.12)) h = q.chance(0.5) ? TEAL[0] - q.range(0.1, 1.5) : TEAL[1] + q.range(0.35, 2.2); const l = q.range(0.7, 0.84), k = q.range(0.12, 0.17); return fromLab([l, k * Math.cos(h), k * Math.sin(h)]).map((v) => Math.min(1, v)); }
// strong, but never like a toy: what is both light and bright in colour loses some of it
const calm = (c) => { const g = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], most = Math.max(...c), least = Math.min(...c), k = most > 1e-4 ? (most - least) / most : 0, t = 1 - 0.55 * Math.max(0, k - 0.35) * Math.min(1, most * 1.8); return c.map((v) => (g + (v - g) * t) * (1 - 0.3 * k * Math.min(1, most * 1.4))); };
export function clanOf(w) {
  if (!isNew(w.n, w.moonOf, w.seed, w.sun, w.gen) || w.kind === 'silent' || w.kind === 'one') return null; const q = new Rng(w.seed, 'clan'), p = w.pal, I = w.idea || null, of = (T, all, k) => (I && q.chance(k) ? q.pick(T[I.family] || all) : q.pick(all)), form = of(FORM_OF, FORMS, 0.55), how = q.pick(HOWS);
  const styles = q.shuffle(['brawler', 'charger', 'stalker', 'guardian', 'grappler', 'swarm', 'diver', 'gunner', 'lobber', 'sniper', 'trapper']).slice(0, 3), gear = q.shuffle(['blades', 'jaws', 'horns', 'spike', 'sting', 'doors', 'rotor', 'lashes']).slice(0, 3).concat(q.shuffle(['cannon', 'guns', 'quills', 'glands', 'lens', 'core', 'vents', 'mast']).slice(0, 3));
  // colours: what all that lives there wears, or the world's own, but strong. The second is far from the ground, and from the first
  const V = tintsOf(w).livery, from = q.pick(['accent', 'f1', 'g1', 'water', 'rock', 'bark']), main = shift(q.chance(0.55) ? V.tone : p[from] || p.rock, { h: q.gauss() * 0.25, c: q.range(1.1, 1.8) }), ground = toLab(p.g0)[0], glow = light(w, q); let second = q.chance(0.5) ? shift(V.mark, { c: 1.3 }) : q.pick([hex('#C9C2B4'), hex('#0B0B0D'), shift(p.accent2 || p.accent, { c: 1.3 }), shift(main, { h: q.pick([1.6, 2.4, 3.14, -1.6]), c: 1.5 }), hex('#8E3B26'), hex('#8F6C34'), hex('#2C5A63'), hex('#39472F'), hex('#4E3A57'), hex('#9A9FA3')]); { const c = toLab(second); if (Math.abs(c[0] - ground) < 0.34) second = fromLab([ground > 0.52 ? Math.max(0.12, ground - 0.42) : Math.min(0.86, ground + 0.38), c[1] * 1.2, c[2] * 1.2]); }
  return { form, n: q.int(2, 4), k: q.range(0.6, 1), tilt: q.next(), side: q.sign(), tier: I?.tier || 0, hide: I && q.chance(0.6) ? MADE_OF[I.material] || '' : '', pace: I ? 0.55 + 0.9 * I.tempo : 1, grow: { what: of(GROW_OF, GROWS, 0.7), how, n: q.int(4, 13), size: q.pick([0.5, 0.8, 1.2, 1.9]), tip: q.chance(0.4), lean: q.range(-0.6, 0.9), beat: I?.beat || 'even' },
    livery: { main: calm(main), second: calm(second), glow, ground, where: q.pick(WHERE), amount: q.range(0.65, 1), tint: q.range(0.45, 0.8), shine: I ? I.shine : 0.5, land: { top: p.g0, side: p.rock, grass: p.f1 || p.g1, other: p.f2 || p.accent }, mark: { kind: q.chance(0.5) ? V.kind : q.int(0, 6), scale: q.range(0.6, 2), k: q.range(0.35, 0.9) } }, gear, styles, far: q.pick([0, 0.12, 0.2, 0.28]), plan: q.pick(Object.keys(PLANS)), ways: waysOf(new Rng(w.seed, 'clan ways'), I?.tier || 0), gift: giftsOf(new Rng(w.seed, 'clan gifts')) };
}
// what the modules of that world are about (craft/crossed.js): two times something can happen, three things that can
const giftsOf = (q) => ({ when: q.shuffle(['third', 'kill', 'dash', 'move', 'cold', 'fresh', 'low', 'combo', 'hurt', 'crowd']).slice(0, 2), what: q.shuffle(['stones', 'blast', 'pool', 'pull', 'shards', 'bolt', 'rain', 'daze', 'chill', 'quake', 'lift', 'heal', 'shield', 'power', 'ghost', 'ready']).slice(0, 3), how: q.pick(['line', 'ring', 'jump', 'each', 'twice']), move: q.pick(['leap', 'lunge', 'whirl', 'slam', 'flurry', 'hook']), send: q.pick(['ring', 'wave', 'mine', 'post', 'bolt', 'throw', 'rain', 'disc']) });
const INKY = hex('#0B0C10'), PALE = hex('#B4B4AE'), lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], at = (c, l) => { const k = l / Math.max(0.003, lum(c)); return c.map((v) => Math.min(0.95, v * k)); };
// how light each hide is, on every world: that is how one tells them apart, whatever the colour
const LIGHT = { plated: 0.06, flesh: 0.1, crystal: 0.2, jelly: 0.13, dark: 0.013 }, OWN = { plated: hex('#4A5158'), flesh: hex('#7A524C'), crystal: hex('#9FB3BC'), jelly: hex('#5E8C8C'), dark: INKY };
export function liveryOf(C, hide, element, q) {
  const V = C.livery, glow = element ? ELEMENTS[element].tint : V.glow, g3 = (V.ground ?? 0.5) ** 3, l0 = LIGHT[hide] * (1 + 0.25 * q.gauss()), l = l0 > g3 * 0.62 && l0 < g3 * 1.6 ? (hide === 'crystal' || g3 < 0.05 ? g3 * 1.7 : g3 * 0.5) : l0, body = at(mix(OWN[hide], V.main, V.tint), l), second = hide === 'dark' ? mix(V.second, INKY, 0.35) : V.second;
  return { body, belly: at(body, l * 1.35), dark: mix(body, INKY, 0.65), bone: mix(PALE, second, 0.4), mark: mix(second, glow, hide === 'dark' ? 0.1 : 0.2), glow, second };
}
