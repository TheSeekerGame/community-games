// Which beasts live on a world. Pure: the same world always has the same ones. Nothing here is a list of creatures: a beast is a frame, one to three
// weapons on it, what it is made of, an element, a temper and an hour, each drawn on its own, so there are far more of them than anyone will meet.
//
//   rosterOf(world) -> [spec]      spec: what life/fauna.js makeCreature takes, and beside it
//     { name, hide, element, cls 'small' | 'medium' | 'large' | 'mighty', hp, power, speed, moves [ids of beasts/moves.js], shot (fight/shots.js), pack [from, to],
//       when 'any' | 'day' | 'night' | 'rain' | 'storm' | 'fog' | 'snow', where 'open' | 'cave' | 'shore' | 'high', temper, copy (may be learnt as a form) }
//   hidesOf(world) -> [most, some]      what most here are made of: what to forge against before one lands      dangerOf(world) -> 1 .. 6
import { Rng, hash3 } from '../core/hash.js';
import { mix, shift, hex } from '../core/color.js';
import { clamp, lerp } from '../core/math.js';
import { STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { pure } from '../essence/essence.js';
import { ELEMENTS, makeShot } from '../fight/shots.js';
import { BODY } from './bodies/kit.js';
import './bodies/all.js';

// how it stands. role: which plan of life/ makes it; body: what that plan is told; air: it does not walk; speed over the ground, meters a second; fits: which weapons sit well on it
export const FRAMES = {
  strider: { noun: 'Monster', role: 'stalker', body: { n: 2, kind: 'digit', g: { bulk: .3, leg: .8, neck: .3, tail: .6 } }, speed: 6.4, fits: ['blades', 'jaws', 'spike', 'guns', 'lens', 'core', 'quills'] },
  hound: { noun: 'Wolf', role: 'stalker', body: { n: 4, kind: 'digit', g: { bulk: .32, leg: .62, neck: .3, tail: .5 } }, speed: 7.6, fits: ['jaws', 'spike', 'quills', 'vents', 'core', 'sting', 'horns'] },
  ram: { noun: 'Bull', role: 'grazer', body: { n: 4, kind: 'column', g: { bulk: .85, leg: .3, neck: .1, tail: .2 } }, speed: 4.6, fits: ['horns', 'doors', 'cannon', 'vents', 'core', 'mast'] },
  crab: { noun: 'Crab', role: 'grazer', body: { n: 6, kind: 'spider', g: { bulk: .6, leg: .45, neck: .05, tail: .1 } }, speed: 5.2, fits: ['blades', 'jaws', 'cannon', 'guns', 'doors', 'glands', 'sting'] },
  spider: { noun: 'Spider', role: 'stalker', body: { n: 8, kind: 'spider', g: { bulk: .4, leg: .85, neck: .05, tail: .1 } }, speed: 6.0, fits: ['blades', 'sting', 'lens', 'glands', 'quills', 'lashes'] },
  tripod: { noun: 'Tripod', role: 'grazer', body: { n: 3, kind: 'stilt', g: { bulk: .35, leg: .98, neck: .1, tail: 0 } }, speed: 4.4, fits: ['lens', 'cannon', 'guns', 'lashes', 'mast', 'rotor'] },
  worm: { noun: 'Worm', role: 'stalker', body: { n: 0, kind: 'coil', g: { bulk: .5, neck: .5, tail: .8 } }, speed: 5.4, fits: ['jaws', 'glands', 'quills', 'core', 'spike'] },
  crawler: { noun: 'Snail', role: 'grazer', body: { n: 1, kind: 'foot', g: { bulk: .9, neck: 0, tail: .5 } }, speed: 2.4, fits: ['glands', 'cannon', 'quills', 'core', 'doors', 'mast'] },
  floater: { noun: 'Balloon', role: 'drifter', body: {}, forms: ['medusa', 'lantern', 'chain', 'seed'], air: true, speed: 4.2, fits: ['lashes', 'glands', 'lens', 'core', 'quills', 'rotor'] },
  drone: { noun: 'Drone', role: 'drifter', body: {}, forms: ['ring', 'kite', 'seed'], air: true, speed: 6.6, fits: ['guns', 'lens', 'rotor', 'core', 'cannon'] },
  wing: { noun: 'Bird', role: 'flyer', body: {}, forms: ['broad', 'long', 'quills', 'pairs', 'scallop'], air: true, speed: 9.5, fits: ['spike', 'glands', 'guns', 'jaws', 'sting'] },
};
// what each weapon does. near, far: moves it brings; shots: what may come out of it
export const ARMED = {
  blades: { near: ['slash', 'cross', 'reap'], far: ['cutwave'], shots: ['scythe', 'wave', 'gust'] }, jaws: { near: ['bite', 'pounce'], far: [], shots: ['quill', 'spit'] },
  horns: { near: ['charge', 'toss'], far: ['quake'], shots: ['wave', 'boulder'] }, spike: { near: ['thrust', 'charge'], far: ['volley'], shots: ['lance', 'quill'] },
  cannon: { near: ['stomp'], far: ['shell', 'barrage'], shots: ['boulder', 'orb', 'nova', 'rain'] }, guns: { near: ['kick'], far: ['burst', 'strafe'], shots: ['quill', 'shard', 'bolt', 'swarm'] },
  sting: { near: ['stab', 'stab3'], far: ['lob'], shots: ['spit', 'burr', 'mine'] }, quills: { near: ['bristle'], far: ['volley', 'fan'], shots: ['quill', 'shard', 'burr'] },
  glands: { near: ['gush'], far: ['lob', 'brood'], shots: ['spit', 'brood', 'mine', 'burr'] }, lens: { near: ['pulse'], far: ['beam', 'sweep'], shots: ['beam', 'lance', 'bolt'] },
  doors: { near: ['shove'], far: ['guard'], shots: ['gust', 'disc'] }, core: { near: ['pulse', 'overload'], far: ['orbs'], shots: ['nova', 'orb', 'moons'] },
  lashes: { near: ['lash', 'drag'], far: [], shots: ['bolt', 'moons'] }, rotor: { near: ['whirl'], far: ['discs'], shots: ['disc', 'scythe', 'moons'] },
  vents: { near: ['pounce', 'jet'], far: [], shots: ['gust', 'wave'] }, mast: { near: [], far: ['call', 'rally'], shots: ['swarm', 'rain'] },
};
// what each nature makes them of, and with which element
const HIDE_OF = { [STILL]: ['plated', 'dark'], [TIDE]: ['jelly', 'flesh'], [EMBER]: ['flesh', 'plated'], [HAZE]: ['dark', 'jelly'], [GALE]: ['flesh', 'crystal'], [GLASS]: ['crystal', 'plated'], [LOAM]: ['plated', 'flesh'], [SPARK]: ['dark', 'crystal'] };
const ELEMENT_OF = { [STILL]: '', [TIDE]: 'ice', [EMBER]: 'fire', [HAZE]: 'acid', [GALE]: 'shock', [GLASS]: 'ice', [LOAM]: 'acid', [SPARK]: 'shock' };
const HEADS = { plated: ['visor', 'plate', 'maw'], flesh: ['maw', 'skull', 'visor'], crystal: ['cluster', 'lens', 'visor'], jelly: ['lens', 'none', 'maw'], dark: ['visor', 'lens', 'skull'] };
const GROWN = { plated: ['plates', 'plates', 'stones', 'sail'], flesh: ['fringe', 'sail', 'antennae', 'mantle'], crystal: ['shards', 'shards', 'plates'], jelly: ['sacs', 'veil', 'antennae', 'mantle'], dark: ['mantle', 'sail', 'plates', 'veil'] };
const CLS = { small: { size: [.55, 1.0], hp: 30, power: .7, speed: 1.1, pack: [3, 6], arms: 1 }, medium: { size: [1.3, 2.3], hp: 75, power: 1, speed: 1, pack: [1, 3], arms: 2 }, large: { size: [3.2, 5.2], hp: 190, power: 1.45, speed: .85, pack: [1, 1], arms: 2 }, mighty: { size: [8, 15], hp: 950, power: 2, speed: .8, pack: [1, 1], arms: 3 } };
const natures = (w) => (w.nature?.length ? w.nature : [STILL]);
export function hidesOf(w) { const n = natures(w), a = HIDE_OF[n[0]][0], b = [HIDE_OF[n[1] ?? n[0]][0], HIDE_OF[n[1] ?? n[0]][1], HIDE_OF[n[0]][1]].find((h) => h !== a); return [a, b]; }
export const dangerOf = (w) => clamp(1 + Math.floor(Math.log2(Math.max(2, w.n)) / 4.2) + (w.kind === 'dark' ? 1 : 0), 1, 6);

const STEEL = hex('#3A4047'), RAW = hex('#6E4A47'), INKY = hex('#0B0C10'), PALE = hex('#A9B0B4');
function coloursOf(w, hide, element, q) {
  const p = w.pal, glow = element ? ELEMENTS[element].tint : shift(p.accent, { h: q.gauss() * .12, c: 1.2 }), jit = { h: q.gauss() * .1, l: q.gauss() * .03 };
  const body = shift({ plated: mix(STEEL, p.rock, .4), flesh: mix(RAW, p.bark, .35), crystal: mix(shift(p.rock, { l: .16, c: .7 }), glow, .28), jelly: mix(shift(p.water, { l: .12 }), glow, .25), dark: mix(INKY, p.rock, .12) }[hide], jit);
  return { body, belly: shift(body, { l: hide === 'dark' ? .03 : .08, c: .8 }), dark: mix(body, INKY, .68), bone: mix(PALE, body, hide === 'dark' ? .6 : .25), mark: mix(body, glow, hide === 'dark' ? .12 : .3), glow };
}
// one beast. o: { cls, when, where, frames, hide, element }: what is already decided about it
export function beastOf(w, i, o = {}) {
  const id = hash3(w.seed, 0xbea57, i), q = new Rng(id, 'beast'), C = CLS[o.cls || 'medium'], n = natures(w), tone = q.chance(.6) ? n[0] : q.pick(n), [h0, h1] = hidesOf(w);
  const hide = o.hide || (q.chance(.62) ? h0 : q.chance(.7) ? h1 : q.pick(Object.keys(HEADS))), element = o.element ?? (q.chance(o.cls === 'small' ? .3 : .55) ? ELEMENT_OF[tone] : q.chance(.12) ? q.pick(['fire', 'ice', 'shock', 'acid']) : '');
  const fitsSize = (F) => !F.size || (F.size[0] <= C.size[1] && F.size[1] >= C.size[0]), all = [...Object.keys(FRAMES), ...Object.keys(BODY)], of = (f) => FRAMES[f] || { ...BODY[f], role: 'own', own: true, body: { plan: f } };
  const kinds = all.filter((f) => fitsSize(of(f)) && !(o.air && !of(f).air) && !(o.where === 'cave' && of(f).air && C.size[0] > 2)).filter((f) => (!o.frames || o.frames.includes(f)) && !(o.cls === 'mighty' && ['wing', 'hound', 'drone'].includes(f)) && !(o.where === 'cave' && f === 'wing')), frame = o.frame || q.pick(kinds), F = of(frame);
  const fits = q.shuffle ? q.shuffle(F.fits.slice()) : F.fits.slice().sort((a, b) => (hash3(id, a.length, a.charCodeAt(1)) >>> 0) - (hash3(id, b.length, b.charCodeAt(1)) >>> 0)), arms = fits.slice(0, C.arms), lead = arms[0];
  const moves = []; for (const a of arms) { const A = ARMED[a]; if (A.near.length) moves.push(q.pick(A.near)); if (A.far.length && (o.cls !== 'small' || !A.near.length || q.chance(.35))) moves.push(q.pick(A.far)); } if (!moves.length) moves.push('kick');
  const size = F.size ? lerp(Math.max(C.size[0], F.size[0]), Math.min(C.size[1], F.size[1]), q.next()) : lerp(C.size[0], C.size[1], q.next()), k = size / ((C.size[0] + C.size[1]) / 2), d = dangerOf(w), traits = o.cls === 'mighty' ? 2 : o.cls === 'large' ? 1 : q.chance(.3) ? 1 : 0;
  const body = { ...F.body, g: { ...(F.body.g || {}), gloss: q.next(), square: q.next() }, head: q.pick(HEADS[hide]), grows: [...new Set([q.pick(GROWN[hide]), ...(q.chance(.45) ? [q.pick(GROWN[hide])] : [])])], gear: arms }; if (F.forms) body.form = q.pick(F.forms);
  for (const key of ['bulk', 'leg', 'neck', 'tail']) if (body.g[key] !== undefined) body.g[key] = clamp(body.g[key] + q.gauss() * .1, 0, 1);
  return { id, seed: id, beast: true, chord: pure(tone), tone, role: o.cls === 'mighty' && !F.air && !F.own ? 'giant' : F.role, veil: -1, medium: F.air ? 'air' : 'ground', temper: q.pick(['bold', 'bold', 'wary', 'frenzied', 'patient']), herd: C.pack, night: o.when === 'night', glows: .7, colors: coloursOf(w, hide, element, q),
    size, hide, element, body, frame, arms, moves: [...new Set(moves)], cls: o.cls || 'medium', name: called({ element, hide, frame, size, cls: o.cls }).next().value,
    hp: Math.round(C.hp * k * (1 + .35 * (d - 1)) * (hide === 'plated' ? 1.15 : hide === 'jelly' ? .9 : 1)), power: C.power * (1 + .18 * (d - 1)), speed: F.speed * C.speed * q.range(.9, 1.12), pack: C.pack, when: o.when || 'any', where: o.where || 'open', level: d,
    shot: makeShot(q.pick(ARMED[lead].shots), { element, traits: traitsOf(q, traits) }), copy: o.cls === 'medium' || (o.cls === 'small' && size > .8) };
}
// what one is called: its element, or what it is made of, and what its body looks like. Two alike on one world: both, then how large, then what it fights with
const MADE = { plated: 'Armored', flesh: 'Soft', crystal: 'Crystal', jelly: 'Jelly', dark: 'Dark' }, FIRE = { fire: 'Fire', ice: 'Ice', shock: 'Shock', acid: 'Acid' }, SIZE = { small: 'Small', medium: 'Big', large: 'Huge', mighty: 'Giant' };
export function* called(s) { const n = (FRAMES[s.frame] || BODY[s.frame]).noun, e = FIRE[s.element], h = MADE[s.hide], z = SIZE[s.cls] || 'Big'; for (const t of [[e || h], [e && h], [z, e || h], [e && z, h], [z], ['Wild', e || h], ['Wild']]) if (t.some(Boolean)) yield [...t, n].filter(Boolean).join(' '); for (let i = 2; ; i++) yield `${e || h} ${n} ${i}`; }
const LOT = ['twin', 'swift', 'great', 'seeking', 'splitting', 'echoing', 'hungry', 'bursting', 'lasting', 'heavy'];
const traitsOf = (q, n) => { const L = []; while (L.length < n) { const t = q.pick(LOT); if (!L.includes(t)) L.push(t); } return L; };
export function rosterOf(w) {
  if (w.kind === 'silent' || w.kind === 'one') return []; const q = new Rng(w.seed, 'roster'), L = [], add = (cls, o = {}) => L.push(beastOf(w, L.length + 1, { cls, ...o })), dark = w.kind === 'dark' || w.kind === 'moon';
  add('small', { when: 'day' }); add('small'); add('medium', { when: 'day' }); add('medium'); add('medium', { air: true }); add('large');
  add('small', { when: 'night' }); add('medium', { when: 'night' }); add('medium', { when: 'night', hide: 'dark' }); add('large', { when: 'night' });
  add('small', { where: 'cave' }); add('medium', { where: 'cave' }); add('medium', { where: 'cave' }); add('large', { where: 'cave' });
  if (!dark) { add('medium', { when: w.wet > .35 ? 'rain' : 'fog' }); add(q.chance(.5) ? 'large' : 'medium', { when: w.heat < -.25 ? 'snow' : 'storm', element: w.heat < -.25 ? 'ice' : 'shock' }); if (w.land?.sea !== null) add('medium', { where: 'shore', frames: ['crab', 'worm', 'floater'] }); }
  add('medium', { where: 'high' }); add('mighty', { when: q.chance(.4) ? 'night' : 'any' });
  for (const cls of ['small', 'small', 'medium', 'medium', 'medium', 'large', 'large']) add(cls, { where: 'cave' }); add('mighty', { where: 'cave' }); { const had = new Set(); for (const s of L) for (const n of called(s)) if (n.length < 22 && !had.has(n)) { had.add(n); s.name = n; break; } } return L;      // beneath: more kinds than any one cave has (wild.js _cave), and one that only the largest hold
}
