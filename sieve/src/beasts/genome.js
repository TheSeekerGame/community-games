// Which beasts live on a world. Pure: the same world always has the same ones. Nothing here is a list of creatures: a beast is a frame, one to three
// weapons on it, what it is made of, an element, a temper and an hour, each drawn on its own, so there are far more of them than anyone will meet.
//
//   rosterOf(world) -> [spec]      spec: what life/fauna.js makeCreature takes, and beside it
//     { name, hide, element, cls 'small' | 'medium' | 'large' | 'mighty', hp, power, speed, moves [ids of beasts/moves.js], shot (fight/shots.js), pack [from, to],
//       when 'any' | 'day' | 'night' | 'rain' | 'storm' | 'fog' | 'snow', where 'open' | 'cave' | 'shore' | 'high', temper, copy (may be learnt as a form), style (STYLES: how it fights) }
//   shoots(spec) -> bool: something it does crosses the air      STYLES[id] { way 'melee' | 'mixed' | 'far', and what beast.js steers by }
//   hidesOf(world) -> [most, some]      what most here are made of: what to forge against before one lands      dangerOf(world) -> 1 .. 6
import { Rng, hash3 } from '../core/hash.js';
import { mix, shift, hex } from '../core/color.js';
import { clamp, lerp } from '../core/math.js';
import { STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { pure } from '../essence/essence.js';
import { ELEMENTS, makeShot } from '../fight/shots.js';
import { BODY } from './bodies/kit.js';
import { MOVES } from './moves.js';
import './bodies/all.js';
import { clanOf, liveryOf, PLANS } from './clan.js';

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
// what each weapon does. near, far: moves it brings, those that cross the air and those that do not (MOVES flies); shots: what may come out of it; as: how one that shoots with it fights
export const ARMED = {
  blades: { near: ['slash', 'cross', 'reap', 'mow', 'hammer'], far: ['cutwave'], shots: ['scythe', 'wave', 'gust'], as: ['gunner'] }, jaws: { near: ['bite', 'pounce', 'grab'], far: [], shots: ['quill', 'spit'] },
  horns: { near: ['charge', 'toss', 'swerve'], far: ['quake'], shots: ['wave', 'boulder'], as: ['lobber'] }, spike: { near: ['thrust', 'charge', 'lunge'], far: ['volley'], shots: ['lance', 'quill'], as: ['gunner'] },
  cannon: { near: ['stomp', 'flare', 'hammer'], far: ['shell', 'barrage'], shots: ['boulder', 'orb', 'nova', 'rain'], as: ['lobber'] }, guns: { near: ['flare', 'shove', 'feint'], far: ['burst', 'strafe'], shots: ['quill', 'shard', 'bolt', 'swarm'], as: ['gunner'] },
  sting: { near: ['stab', 'stab3', 'vault'], far: ['lob', 'trap'], shots: ['spit', 'burr', 'mine'], as: ['trapper', 'lobber'] }, quills: { near: ['bristle', 'mow', 'swerve'], far: ['volley', 'fan'], shots: ['quill', 'shard', 'burr'], as: ['gunner'] },
  glands: { near: ['gush', 'grab'], far: ['lob', 'brood', 'trap'], shots: ['spit', 'brood', 'mine', 'burr'], as: ['trapper', 'lobber'] }, lens: { near: ['pulse', 'flare'], far: ['beam', 'sweep'], shots: ['beam', 'lance', 'bolt'], as: ['sniper'] },
  doors: { near: ['shove', 'bash'], far: ['guard'], shots: ['gust', 'disc'] }, core: { near: ['pulse', 'overload'], far: ['orbs'], shots: ['nova', 'orb', 'moons'], as: ['gunner'] },
  lashes: { near: ['lash', 'drag'], far: [], shots: ['bolt', 'moons'] }, rotor: { near: ['whirl', 'mow'], far: ['discs'], shots: ['disc', 'scythe', 'moons'], as: ['gunner'] },
  vents: { near: ['pounce', 'jet'], far: [], shots: ['gust', 'wave'] }, mast: { near: [], far: ['call', 'rally', 'barrage'], shots: ['swarm', 'rain'], as: ['lobber'] },
};
// how one fights: what it is known by from afar, before any blow. own: the moves that make it that kind, sooner ready again than the others
//   keep: how far off it waits (meters), wait: how long between two moves, go: how fast, circ: how much it goes round one, out: seconds it stays off after a move, turn: how fast it turns, front: what of a hit from ahead comes through, press: how fast it still comes on while it draws back,
//   runs: it turns its back to get away, room: it would rather take a run than strike at once, slot: each of a pack comes from another side      pace: [least, most] of its speed, hp: times
export const STYLES = {
  brawler: { way: 'melee', own: ['cross', 'lunge', 'hammer', 'feint'], keep: 1.2, wait: [.1, .4], go: 1.1, circ: .1, press: .75, pace: [5, 7], hp: 1.15 },                                  // straight at one, and stays there
  charger: { way: 'melee', own: ['charge', 'swerve'], keep: 11, wait: [.3, .8], go: 1.15, circ: .5, runs: true, room: true, pace: [5, 7.4], hp: 1.1 },                    // from far off, past one, round and again
  stalker: { way: 'melee', own: ['pounce', 'vault', 'lunge'], keep: 6.5, wait: [.5, 1.3], go: 1, circ: 1, out: 1.1, pace: [5, 7.4], hp: 1 },                                     // round one just out of reach, in, and out again
  guardian: { way: 'melee', own: ['bash', 'hammer'], keep: 1.5, wait: [.3, .8], go: .8, circ: 0, turn: .45, front: .35, press: .7, pace: [3.6, 5], hp: 1.05 },                                // slowly, its shield ahead: go round it
  swarm: { way: 'melee', own: ['nip'], keep: 4, wait: [.4, 1.5], go: 1.15, circ: .8, out: .4, slot: true, pace: [5.4, 7.4], hp: 1 },                                              // small ones, one after another, each from its own side
  grappler: { way: 'melee', own: ['drag', 'grab'], keep: 5, wait: [.15, .5], go: 1, circ: .3, press: .5, pace: [4.6, 6.4], hp: 1.1 },                                                       // takes hold of one, then hits
  diver: { way: 'melee', own: ['dive'], keep: 9, wait: [.4, 1.1], go: 1.15, circ: .9, runs: true, room: true, pace: [5.6, 8.6], hp: 1.05 },                                     // of the air: down, through, and up again
  skirmisher: { way: 'mixed', own: [], keep: 10, wait: [.3, .7], go: 1.05, circ: .6, pace: [4.4, 7], hp: 1 },                                                                // shoots, then comes and strikes, then goes off again
  gunner: { way: 'far', own: ['burst', 'strafe', 'volley', 'fan', 'orbs', 'discs', 'cutwave'], keep: 13, wait: [.5, 1.1], go: .95, circ: .8, pace: [3, 5.6], hp: .85 },          // moves sideways while it shoots, straight at one
  lobber: { way: 'far', own: ['shell', 'barrage', 'quake', 'lob'], keep: 19, wait: [.7, 1.4], go: .75, circ: .12, pace: [3, 4.6], hp: .9 },                                    // stands far off, on the ground where one is
  sniper: { way: 'far', own: ['beam', 'sweep'], keep: 20, wait: [.6, 1.2], go: 1, circ: .3, out: 1.3, pace: [3, 5.6], hp: .85 },                                                // one long look, a line of light, and it is somewhere else
  trapper: { way: 'far', own: ['trap', 'lob', 'brood'], keep: 9, wait: [.4, .9], go: 1.1, circ: .5, runs: true, pace: [3.6, 5.8], hp: .9 },                                   // runs from one, and leaves bombs between
};
export const shoots = (s) => s.moves.some((m) => MOVES[m]?.flies);
// what each nature makes them of, and with which element
const HIDE_OF = { [STILL]: ['plated', 'dark'], [TIDE]: ['jelly', 'flesh'], [EMBER]: ['flesh', 'plated'], [HAZE]: ['dark', 'jelly'], [GALE]: ['flesh', 'crystal'], [GLASS]: ['crystal', 'plated'], [LOAM]: ['plated', 'flesh'], [SPARK]: ['dark', 'crystal'] };
const ELEMENT_OF = { [STILL]: '', [TIDE]: 'ice', [EMBER]: 'fire', [HAZE]: 'acid', [GALE]: 'shock', [GLASS]: 'ice', [LOAM]: 'acid', [SPARK]: 'shock' };
const HEADS = { plated: ['visor', 'plate', 'maw'], flesh: ['maw', 'skull', 'visor'], crystal: ['cluster', 'lens', 'visor'], jelly: ['lens', 'none', 'maw'], dark: ['visor', 'lens', 'skull'] };
const GROWN = { plated: ['plates', 'plates', 'stones', 'sail'], flesh: ['fringe', 'sail', 'antennae', 'mantle'], crystal: ['shards', 'shards', 'plates'], jelly: ['sacs', 'veil', 'antennae', 'mantle'], dark: ['mantle', 'sail', 'plates', 'veil'] };
const CLS = { small: { size: [.55, 1.0], hp: 30, power: .7, speed: 1.1, pack: [3, 6], arms: 1 }, medium: { size: [1.3, 2.3], hp: 75, power: 1, speed: 1, pack: [1, 3], arms: 2 }, large: { size: [3.2, 5.2], hp: 190, power: 1.45, speed: .85, pack: [1, 1], arms: 2 }, mighty: { size: [8, 15], hp: 950, power: 2, speed: .8, pack: [1, 1], arms: 3 } };
const natures = (w) => (w.nature?.length ? w.nature : [STILL]);
export function hidesOf(w) { if (w.land?.own?.hides) return w.land.own.hides; const n = natures(w), a = HIDE_OF[n[0]][0], b = [HIDE_OF[n[1] ?? n[0]][0], HIDE_OF[n[1] ?? n[0]][1], HIDE_OF[n[0]][1]].find((h) => h !== a); return [a, b]; }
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
  const hide = o.hide || (q.chance(o.clan ? .78 : .62) ? o.clan?.hide || h0 : q.chance(.7) ? h1 : q.pick(w.land?.own?.hides || Object.keys(HEADS))), element = o.element ?? (q.chance(o.cls === 'small' ? .3 : .55) ? ELEMENT_OF[tone] : q.chance(.12) ? q.pick(['fire', 'ice', 'shock', 'acid']) : '');
  const fitsSize = (F) => !F.size || (F.size[0] <= C.size[1] && F.size[1] >= C.size[0]), all = [...Object.keys(FRAMES), ...Object.keys(BODY)], of = (f) => FRAMES[f] || { ...BODY[f], role: 'own', own: true, body: { plan: f } };
  const kinds = all.filter((f) => fitsSize(of(f)) && !(o.air && !of(f).air) && !(o.where === 'cave' && of(f).air && C.size[0] > 2)).filter((f) => (!o.frames || o.frames.includes(f)) && !(o.cls === 'mighty' && ['wing', 'hound', 'drone'].includes(f)) && !(o.where === 'cave' && f === 'wing')), frame = o.frame || q.pick(kinds), F = of(frame);
  const own = q.shuffle ? q.shuffle(F.fits.slice()) : F.fits.slice().sort((a, b) => (hash3(id, a.length, a.charCodeAt(1)) >>> 0) - (hash3(id, b.length, b.charCodeAt(1)) >>> 0)), fits = o.clan ? own.slice().sort((a, b) => o.clan.gear.includes(b) - o.clan.gear.includes(a)) : own, arms = fits.slice(0, C.arms), lead = arms[0];
  for (const a of arms) { const A = ARMED[a]; if (A.near.length) q.next(); if (A.far.length && (o.cls !== 'small' || !A.near.length || q.chance(.35))) q.next(); }      // what it does was drawn here once: what is drawn after it must stay as it was
  const size = F.size ? lerp(Math.max(C.size[0], F.size[0]), Math.min(C.size[1], F.size[1]), q.next()) : lerp(C.size[0], C.size[1], q.next()), k = size / ((C.size[0] + C.size[1]) / 2), d = dangerOf(w), traits = o.cls === 'mighty' ? 2 : o.cls === 'large' ? 1 : q.chance(.3) ? 1 : 0;
  const body = { ...F.body, g: { ...(F.body.g || {}), gloss: q.next(), square: q.next() }, head: q.pick(HEADS[hide]), grows: [...new Set([q.pick(GROWN[hide]), ...(q.chance(.45) ? [q.pick(GROWN[hide])] : [])])], gear: arms }; if (F.forms) body.form = q.pick(F.forms);
  for (const key of ['bulk', 'leg', 'neck', 'tail']) if (body.g[key] !== undefined) body.g[key] = clamp(body.g[key] + q.gauss() * .1, 0, 1);
  const s = { id, seed: id, beast: true, chord: pure(tone), tone, role: o.cls === 'mighty' && !F.air && !F.own ? 'giant' : F.role, veil: -1, medium: F.air ? 'air' : 'ground', temper: q.pick(['bold', 'bold', 'wary', 'frenzied', 'patient']), herd: C.pack, night: o.when === 'night', glows: .7, colors: o.clan ? liveryOf(o.clan, hide, element, q) : coloursOf(w, hide, element, q),
    size, hide, element, body, frame, arms, moves: null, cls: o.cls || 'medium', name: called({ element, hide, frame, size, cls: o.cls }).next().value,
    hp: Math.round(C.hp * k * (1 + .35 * (d - 1)) * (hide === 'plated' ? 1.15 : hide === 'jelly' ? .9 : 1)), power: C.power * (1 + .18 * (d - 1)), speed: F.speed * C.speed * q.range(.9, 1.12), pack: C.pack, when: o.when || 'any', where: o.where || 'open', level: d,
    shot: makeShot(q.pick(ARMED[lead].shots), { element, traits: traitsOf(q, traits) }), copy: o.cls === 'medium' || (o.cls === 'small' && size > .8) };
  if (o.clan) { s.clan = { ...o.clan, seed: w.seed }; const k = PLANS[o.clan.plan].pack; if (C.pack[1] > 1) s.pack = s.herd = C.pack.map((n) => Math.round(n * k)); }
  return o.bare ? s : minded(s, wayOf(s));
}
// How it fights comes from what it is, and is drawn on its own (Rng 'style'): neither its looks nor its name hang on it.
const LEANS = { guns: 1, cannon: 1, lens: .85, quills: .6, glands: .8, sting: .65, core: .45, rotor: .45, mast: .35, spike: .3, horns: .2, blades: .2 }, SMALL = { small: 0, medium: 1, large: 2, mighty: 3 };
const shotOf = (a) => ARMED[a].far.filter((m) => MOVES[m].flies), canShoot = (s) => s.arms.some((a) => ARMED[a].as);
const HEAVY = ['hammer', 'stomp', 'vault', 'mow', 'toss', 'swerve'];      // on the ground only
// how much it would rather shoot: by its first weapon most
const leans = (s) => (canShoot(s) ? (LEANS[s.arms[0]] || 0) + .35 * (LEANS[s.arms[1]] || 0) + .7 * new Rng(s.id, 'way').next() - (s.cls === 'small' ? .45 : 0) : -9);
const wayOf = (s) => { const l = leans(s); return l > 1.45 ? 'far' : l > 1.25 ? 'mixed' : 'melee'; };
function styleOf(s, way, had, r) {
  if (way === 'mixed') return 'skirmisher'; const A = s.arms, has = (...g) => g.reduce((n, x) => n + (A[0] === x ? 1 : A.includes(x) ? .6 : 0), 0), is = (...f) => (f.includes(s.frame) ? 1 : 0), T = s.temper, air = s.medium === 'air', tiny = s.cls === 'small';
  if (way === 'far') { const L = ARMED[A.find((a) => ARMED[a].as)].as; return L[r.weighted(L.map((k) => 1 / (1 + 2 * (had[k] || 0))))]; }
  const v = s.speed, W = { brawler: 1.4 + 2 * has('blades') + .8 * has('spike', 'cannon', 'jaws') + (T === 'frenzied' ? 1.5 : T === 'bold' ? .7 : 0), charger: tiny ? .2 : .3 + 3 * has('horns') + 1.6 * has('spike') + 1.2 * is('ram', 'wheel', 'husk', 'hopper', 'maul', 'breach', 'chain') + (v > 6 ? .8 : 0) + .5 * has('quills', 'rotor'), stalker: (.4 + 2.2 * has('vents') + 1.5 * has('sting') + 1.2 * has('jaws') + is('spider', 'hound', 'strider', 'hopper', 'spring', 'gaunt') + (T === 'wary' || T === 'patient' ? 1.2 : 0)) * (s.cls === 'mighty' ? .4 : v < 4 ? .3 : 1), guardian: tiny || air ? 0 : .3 + 4 * has('doors') + (s.hide === 'plated' ? 1.2 : 0) + (v < 4 ? 1.6 : 0) + is('ram', 'crab', 'crawler', 'warden', 'pavise', 'slab') + (T === 'patient' ? .6 : 0), swarm: tiny ? 5 : 0, grappler: .2 + 5 * has('lashes') + 1.4 * has('glands') + .8 * has('jaws', 'core') + is('worm', 'grasp', 'tangle', 'snare', 'grapple'), diver: 0 };
  if (air) { for (const k in W) W[k] *= k === 'grappler' ? .8 : k === 'swarm' ? .6 : .22; W.diver = 4; } const K = Object.keys(W), C = s.clan; return K[r.weighted(K.map((k) => (C ? (W[k] + (C.styles.includes(k) && W[k] > .1 ? 1.5 : 0)) * (C.styles.includes(k) ? 3 : 1) : W[k] / (1 + 1.5 * (had[k] || 0)))))];
}
// what it can do, in that style. had: how many of each style its world has already
function minded(s, way, had = {}) {
  const r = new Rng(s.id, 'style'), style = styleOf(s, way, had, r), T = STYLES[style], A = s.arms, air = s.medium === 'air', big = SMALL[s.cls], L = [], ok = (m) => !L.includes(m) && !(air && HEAVY.includes(m)), put = (P) => { P = P.filter(ok); if (P.length) L.push(r.pick(P)); }, near = (a) => ARMED[a].near.filter((m) => !MOVES[m].flies); had[style] = (had[style] || 0) + 1;
  if (way === 'far') { const g = A.filter((a) => ARMED[a].as?.includes(style)), all = g.flatMap(shotOf).filter((m) => T.own.includes(m)), own = all.length ? all : T.own; put(own); put(own); if (big > 1 || L.length < 2) put(T.own); L.push(big > 1 ? 'shove' : 'kick'); if (big < 2 && r.chance(style === 'sniper' ? .8 : .35)) L.push('retreat'); }
  else {
    const mine = T.own.filter((m) => ok(m) && (m !== 'drag' || A.some((a) => ['lashes', 'glands', 'core', 'mast'].includes(a)))), fit = mine.filter((m) => A.some((a) => near(a).includes(m))); put(fit.length && r.chance(.6) ? fit : mine); if (big > 1) put(mine); for (const a of A) put(near(a));
    if (way === 'mixed') { const g = A.filter((a) => shotOf(a).length); put(shotOf(g[0])); if (big > 1) put(g.flatMap(shotOf)); if (A.includes('quills') && r.chance(.4)) put(['bristle']); } else if (big && ['brawler', 'charger', 'grappler'].includes(style) && (T.way === 'melee' && ['frenzied', 'bold'].includes(s.temper)) && r.chance(.55)) L.push('rage');
    if (L.length < 2 || !L.some((m) => MOVES[m].near < 1 && MOVES[m].far < 6 && m !== 'rage' && !MOVES[m].flies)) put(big ? ['shove', 'feint', 'mow'] : ['kick', 'bite']);
  }
  if (A.includes('mast')) put(['call', 'rally']); if (A.includes('doors') && style !== 'guardian' && r.chance(.5)) put(['guard']);
  s.style = style; s.moves = L; s.speed = clamp(s.speed, ...T.pace); s.hp = Math.round(s.hp * T.hp); return s;
}
// Who of a world comes close and who shoots: about 6 in 10 only ever strike, 2 in 10 only shoot, the rest do both. Groups that are met at the same time each get their part (what is left over goes on to the next),
// so that no hour of the day is full of shooters. The mighty would rather do both
function sorted(w, L) {
  const q = new Rng(w.seed, 'ways'), had = [{}, {}], over = [[q.next(), .5 + .5 * q.next()], [q.next(), .5 + .5 * q.next()]], group = (s) => (s.where === 'cave' ? 3 : s.where !== 'open' || !['any', 'day', 'night'].includes(s.when) || s.cls === 'mighty' ? 2 : s.when === 'night' ? 1 : 0);
  const dives = L.filter((s) => s.medium === 'air' && s.where !== 'cave').sort((a, b) => leans(a) - leans(b))[0];      // at least one flier comes down to strike
  for (let g = 0; g < 4; g++) { const G = L.filter((s) => group(s) === g), c = g > 2 ? 1 : 0, o = over[c], ways = new Map(dives ? [[dives, 'melee']] : []), take = (way, share, k, P) => { const x = share * G.length + o[k], n = Math.floor(x); let got = 0; for (const s of P) if (got < n && canShoot(s) && !ways.has(s)) { ways.set(s, way); got++; } o[k] = x - got; }, by = G.slice().sort((a, b) => leans(b) - leans(a));
    take('far', L[0]?.clan ? L[0].clan.far : .23, 0, by.filter((s) => s.cls !== 'mighty')); take('mixed', .138, 1, by.filter((s) => s.cls === 'mighty').concat(by.filter((s) => s.cls !== 'mighty'))); for (const s of G) minded(s, ways.get(s) || 'melee', had[c]); }
  return L;
}
// what one is called: its element, or what it is made of, and what its body looks like. Two alike on one world: both, then how large, then what it fights with
const MADE = { plated: 'Armored', flesh: 'Soft', crystal: 'Crystal', jelly: 'Jelly', dark: 'Dark' }, FIRE = { fire: 'Fire', ice: 'Ice', shock: 'Shock', acid: 'Acid' }, SIZE = { small: 'Small', medium: 'Big', large: 'Huge', mighty: 'Giant' };
export function* called(s) { const n = (FRAMES[s.frame] || BODY[s.frame]).noun, e = FIRE[s.element], h = MADE[s.hide], z = SIZE[s.cls] || 'Big'; for (const t of [[e || h], [e && h], [z, e || h], [e && z, h], [z], ['Wild', e || h], ['Wild']]) if (t.some(Boolean)) yield [...t, n].filter(Boolean).join(' '); for (let i = 2; ; i++) yield `${e || h} ${n} ${i}`; }
const LOT = ['twin', 'swift', 'great', 'seeking', 'splitting', 'echoing', 'hungry', 'bursting', 'lasting', 'heavy'];
const traitsOf = (q, n) => { const L = []; while (L.length < n) { const t = q.pick(LOT); if (!L.includes(t)) L.push(t); } return L; };
const named = (L) => { const had = new Set(); for (const s of L) for (const n of called(s)) if (n.length < 22 && !had.has(n)) { had.add(n); s.name = n; break; } return L; };
// a world nobody has been to: few kinds, of three or four bodies in all, that carry the same things and look like kin (clan.js)
function clanRoster(w, clan, dark) {
  const q = new Rng(w.seed, 'clan kinds'), P = PLANS[clan.plan], L = [], all = q.shuffle([...Object.keys(FRAMES), ...Object.keys(BODY)]), is = (f, cls) => { const B = FRAMES[f] || BODY[f], z = CLS[cls].size; return (!B.size || (B.size[0] <= z[1] && B.size[1] >= z[0])) && !(cls === 'mighty' && ['wing', 'hound', 'drone'].includes(f)); }, air = (f) => !!(FRAMES[f] || BODY[f]).air, any = ['small', 'medium', 'large'];
  // the bodies: such as come in every size first; one in three or four of the air, or all of them
  const wide = all.filter((f) => any.every((c) => is(f, c))), some = all.filter((f) => is(f, 'medium')), ours = []; for (const f of [...wide.filter((f) => air(f) === !!P.air), ...some]) if (ours.length < P.frames && !ours.includes(f)) ours.push(f); if (P.frames > 2) { const f = some.find((x) => air(x)); if (f && !ours.some(air)) ours[P.frames - 1] = f; } const below = all.filter((f) => !air(f) && any.every((c) => is(f, c)) && f !== 'wing' && !ours.includes(f))[0], pick = (cls, L_) => { const F = L_.filter((f) => is(f, cls)); return F.length ? F : all.filter((f) => is(f, cls)); };
  const add = (cls, when, where, frames, o = {}) => { const F = pick(cls, frames).filter((f) => !(where === 'cave' && (f === 'wing' || (air(f) && CLS[cls].size[0] > 2)))), safe = F.length ? F : ['worm', 'crab']; const f = safe[L.length % safe.length], camp = clan.ways.odd === 'feud' ? L.length % 2 : 0, V = clan.livery, s = beastOf(w, L.length + 1, { cls, when, where, frames: [f], bare: true, clan: camp ? { ...clan, livery: { ...V, main: V.second, second: V.main } } : clan, ...o }); s.camp = camp; /* two camps, two colours */ if (clan.ways.odd === 'join' && where !== 'cave' && cls !== 'large' && cls !== 'mighty') { s.pack = s.herd = cls === 'small' ? [5, 7] : [3, 4]; s.hp = Math.round(s.hp * (cls === 'small' ? .8 : .7)); } L.push(s); };
  for (const [cls, when = 'any', where = 'open'] of P.L) { if (where === 'shore' && w.land?.sea === null || (where === 'shore' && dark)) add(cls, when, 'open', ours); else if (when === 'weather') { if (!dark) add(cls, w.heat < -.25 ? 'snow' : q.chance(.5) ? 'storm' : w.wet > .35 ? 'rain' : 'fog', where, ours, { element: w.heat < -.25 ? 'ice' : 'shock' }); } else add(cls, when, where, ours, when === 'night' && q.chance(.25) ? { hide: 'dark' } : {}); }
  if (!P.air && !ours.some(air) && q.chance(.5)) { const f = some.find(air); if (f) add('medium', 'any', 'open', [f]); } add('mighty', q.chance(.35) ? 'night' : 'any', 'open', ours);
  const cave = [below || ours[0], ...ours.filter((f) => !air(f))].filter(Boolean); for (const cls of ['small', 'medium', 'medium', 'large']) add(cls, 'any', 'cave', cave); add('mighty', 'any', 'cave', cave.slice(0, 1)); return L;
}
// the two rare ones, apart from the rest: { old } a very large one, once on every world in ten, with parts to break off and a head of the best sort; { over } what flies over one (wonders.js Passer): on one world in ten, on half of those with an old one, and on all of the very rare
export function oldOf(w) {
  const clan = clanOf(w); if (!clan) return {}; const q = new Rng(w.seed, 'old ones'), t = clan.tier, o = {}, ways = { ...clan.ways, look: '', tie: '', die: q.pick(['burst', 'pool', 'feed']) }, L = clanRoster(w, clan, w.kind === 'dark'), M = L.find((s) => s.cls === 'mighty' && s.where !== 'cave');
  if (t > 1) { const s = beastOf(w, 90, { cls: 'mighty', when: 'any', where: 'lone', frames: [M.frame], bare: true, clan: { ...clan, old: t - 1, ways: { ...ways, come: 'walk', odd: 'break' }, grow: { ...clan.grow, how: clan.grow.how === 'none' ? 'spine' : clan.grow.how, n: clan.grow.n + 5, tip: true } } }); s.size = t > 2 ? q.range(20, 26) : q.range(12, 16); s.hp = Math.round(s.hp * (t > 2 ? 1.6 : 1.2)); s.temper = 'patient'; s.old = true; o.old = sorted(w, [s])[0]; o.old.name = `Old ${o.old.name}`; }
  if (q.chance(t > 2 ? 1 : t > 1 ? .5 : .1)) { const air = [...Object.keys(FRAMES), ...Object.keys(BODY)].filter((f) => { const B = FRAMES[f] || BODY[f]; return B.air && f !== 'wing' && f !== 'drone' && (!B.size || B.size[1] >= 4); }), s = beastOf(w, 91, { cls: 'large', when: 'any', where: 'sky', frames: [M && air.includes(M.frame) ? M.frame : q.pick(air)], bare: true, clan: { ...clan, old: t > 1 ? 1 : 0, ways: { ...ways, come: 'walk', odd: q.chance(.4) ? 'land' : '' } } }); s.size = t > 2 ? q.range(55, 80) : t > 1 ? q.range(28, 40) : q.range(14, 22); o.over = sorted(w, [s])[0]; }
  return o;
}
export function rosterOf(w) {
  if (w.kind === 'silent' || w.kind === 'one') return []; const q = new Rng(w.seed, 'roster'), L = [], add = (cls, o = {}) => L.push(beastOf(w, L.length + 1, { cls, bare: true, ...o })), dark = w.kind === 'dark' || w.kind === 'moon';
  const clan = clanOf(w); if (clan) return sorted(w, named(clanRoster(w, clan, dark)));
  add('small', { when: 'day' }); add('small'); add('medium', { when: 'day' }); add('medium'); add('medium', { air: true }); add('large');
  add('small', { when: 'night' }); add('medium', { when: 'night' }); add('medium', { when: 'night', hide: 'dark' }); add('large', { when: 'night' });
  add('small', { where: 'cave' }); add('medium', { where: 'cave' }); add('medium', { where: 'cave' }); add('large', { where: 'cave' });
  if (!dark) { add('medium', { when: w.wet > .35 ? 'rain' : 'fog' }); add(q.chance(.5) ? 'large' : 'medium', { when: w.heat < -.25 ? 'snow' : 'storm', element: w.heat < -.25 ? 'ice' : 'shock' }); if (w.land?.sea !== null) add('medium', { where: 'shore', frames: ['crab', 'worm', 'floater'] }); }
  add('medium', { where: 'high' }); add('mighty', { when: q.chance(.4) ? 'night' : 'any' });
  for (const cls of ['small', 'small', 'medium', 'medium', 'medium', 'large', 'large']) add(cls, { where: 'cave' }); add('mighty', { where: 'cave' }); return sorted(w, named(L));      // beneath: more kinds than any one cave has (wild.js _cave), and one that only the largest hold
}
