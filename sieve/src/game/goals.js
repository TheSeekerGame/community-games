// What to do next: one plain goal at a time. It teaches what there is to do and locks nothing: whatever is done out of order
// counts too, and is not asked for again. Kept in the save, in game.known.goals.
//
// One that nobody is getting on with steps aside after a while (SLOW) for the next, and comes back when the others are done; `must` ones stay, for the rest leans on them.
//
// Beside them runs a longer list, MORE: things to do in any order, each in a few steps, each step with something for it.
//
//   new Goals(game)      update(dt) ten times in four seconds is enough, it paces itself
//   goals.hud()          { id, text, how: [{ key, hold, text, count }], done, ask: { text, count } } | null         goals.page()   { list: [{ text, done, here }], more } for the pause menu
// Says `goal` { kind: id, text } on the bus when the one on the screen is done.
import { GOODS, markName } from '../craft/goods.js';
import { lit, offer, price, WEAPON } from '../craft/weapon.js';
import { START } from './home-sun.js';
import { gift } from '../craft/asks.js';
import { MOST } from '../craft/grades.js';
import { bill, whereFrom, nameOf, groupOf } from '../craft/heaps.js';
import { GRADES, matterOf } from '../craft/finds.js';

const SLOW = 360, N = { key: 'N', pad: 'LT' }, E = { key: 'E', pad: 'X' }, F = { key: 'F', pad: 'Y' }, L = { key: 'L', pad: 'down' }, M = { key: 'M', pad: 'back' }, H = { key: 'H', pad: 'left' }, SPACE = { key: 'Space', pad: 'RB' };
const worlds = (g) => Object.values(g.worlds || {}).filter((w) => w.visits > 0), built = (g, id) => g.work.C.level(id) > (GOODS[id]?.own || 0), knew = (g, f) => Object.values(g.work.C.known).some(f);
const B = { key: 'B', pad: 'right' }, HOME = ['lamp', 'table', 'chair', 'bench', 'bed', 'rug', 'shelf', 'plant', 'hearth', 'stand'], helped = (g) => Object.values(g.worlds || {}).flatMap((w) => Object.values(w.asks || {})).filter((a) => a.done).length, made = (g, L, n, more = 0) => [Math.min(n, L.reduce((s, k) => s + (g.known.pieces?.[k] || 0), 0) + more), n];
// what the next mark of a thing costs, and how much of it is there. what: a thing, or 'weapon' for the next upgrade of the one in the hand, whichever of the three offered lacks least
const lacks = (L) => L.filter((q) => q.have < q.n), short = (L) => L.reduce((n, q) => n + Math.max(0, q.n - q.have), 0), arms = (g) => g.work.C.arms, steps = (g) => Math.max(...Object.values(arms(g).weapons).map((w) => w.steps));
const best = (g) => { const S = arms(g), has = (k) => g.work.has(k), of = (w) => { const p = lit(w); return p ? offer(w, p).map((id) => ({ kind: w.kind, P: price(id, w, S, has) })) : []; }; const n = steps(g), L = Object.values(S.weapons).filter((w) => w.steps === n); return L.sort((a, b) => (b.kind === S.on) - (a.kind === S.on)).flatMap(of).sort((a, b) => short(a.P) - short(b.P))[0]; };      // of all three weapons while none has an upgrade, then of the one that has most
const cost = (g, what) => (what === 'weapon' ? best(g)?.P || [] : bill(g.work.C.next(what)?.price || [], (k) => g.work.has(k)));
// which enemy to go to: the one that waits near the ship for whoever has no upgrade yet (beasts/wild.js), what it leaves pays for the first; else the nearest that has a part the weapon still needs
const BODY = { plate: 'plated', sinew: 'flesh', membrane: 'jelly', splinter: 'crystal', tissue: 'dark' }, SIGN = { text: 'Look for the enemy sign' };
const near = (g, any = false) => { const L = (g.fight?.actors || []).filter((b) => b.side === 'wild' && !b.dead && !b.elite && b.spec.cls !== 'mighty'), q = g.fight?.wild?.green && L.find((b) => b.cell === 'first'); if (q) return q; const want = any ? null : lacks(cost(g, 'weapon')).map((x) => BODY[x.k]).filter(Boolean), d = (b) => Math.hypot(...b.pos.map((c, i) => c - g.walker.pos[i])); return L.filter((b) => !want || want.includes(b.spec.hide)).sort((a, b) => d(a) - d(b))[0] || null; };
const slot = (g, i) => { const q = cost(g, 'cutter')[i]; return q ? [Math.min(q.have, q.n), q.n] : [0, 1]; }, there = (g, q) => q.has?.(g) || (q.plan && g.work.C.level(q.plan) >= (q.to || GOODS[q.plan].own + 1));
// what is still missing and where the first of it comes from; with all of it at hand, the page that takes it
const rows = (g, what) => { const L = lacks(cost(g, what)); return L.length ? [...L.map((q) => ({ text: q.name, count: `${q.have}/${q.n}` })), what === 'weapon' && near(g) && L.some((q) => groupOf(q.k) === 'enemy') ? SIGN : L[0].k === 'metal' ? { ...F, text: 'find it' } : { text: whereFrom(L[0].k, g) }].filter((x) => x.text) : [what === 'weapon' ? { key: 'K', pad: 'up', text: best(g).kind === arms(g).on ? 'weapons' : `weapons: ${WEAPON[best(g).kind]}` } : { key: 'O', pad: 'up', text: 'shop' }]; };
// on the way to somewhere: what the hands do next, from where one is
const away = (g, there) => (g.mode !== 'helm' ? [{ text: 'Sit in the pilot seat' }] : g.flight.landed ? [{ ...L, text: 'take off' }] : there);
const LAST = matterOf(GRADES[MOST]), RISE = Array.from({ length: MOST - 4 }, (_, i) => 5 + i).map((n) => ({ id: `level${n}`, text: `Order cutter ${n}`, plan: 'cutter', to: n, when: (g) => g.work.C.level('cutter') >= n - 1 }));
const foe = (g) => (g.fight?.kills || 0) > 0;
export const GOALS = [
  { id: 'scan', must: true, text: 'Scan the area', on: 'scan-out', has: (g) => built(g, 'cutter'), how: () => [{ ...F, text: 'scan' }] },
  { id: 'stone', must: true, text: 'Collect small stones', of: (g) => slot(g, 0), has: (g) => built(g, 'cutter'), how: () => [{ ...E, hold: true, text: 'cut' }] },
  { id: 'grip', must: true, text: 'Collect wood', of: (g) => slot(g, 1), has: (g) => built(g, 'cutter'), how: () => [{ ...E, hold: true, text: 'cut trees' }] },
  { id: 'cutter', must: true, text: 'Order a better cutter', plan: 'cutter' },
  { id: 'parcel', must: true, text: 'Get your parcel', has: (g) => built(g, 'cutter') && !g.work.C.parcel.length, how: (g) => [{ text: g.mode === 'foot' && !g.walker.inside ? 'It lands near you' : 'Go outside' }] },
  { id: 'tow', text: 'Swim with the sea scooter', when: (g) => built(g, 'scooter'), has: (g) => (g.face?._learnt().scoot || 0) >= 0.7, how: () => [{ ...SPACE, hold: true, text: 'in water' }] },
  { id: 'metal', text: 'Cut metal', has: (g) => knew(g, (x) => x.kind === 'metal'), how: () => [{ ...F, text: 'find it' }, { ...E, hold: true, text: 'cut' }, { ...M, text: 'map: most is in the mountains' }] },
  { id: 'enemy', text: 'Beat an enemy', has: foe, how: (g) => [near(g, true) ? SIGN : { text: 'One is near your ship' }, { ...E, text: 'attack' }, { ...SPACE, pad: 'B', text: 'dash' }] },
  { id: 'arm', text: 'Upgrade your weapon', when: foe, has: (g) => steps(g) > 0, how: (g) => rows(g, 'weapon') },
  { id: 'potion', text: 'Make a potion', on: 'potion-made', how: () => [{ text: 'Use the pot in the ship' }, { text: 'Any 3 things make a potion' }] },
  { id: 'drink', text: 'Drink the potion', on: 'potion', ok: (d) => d.on && d.potion?.key !== 'coffee', when: (g) => !!g.potions?.belt.some((b) => b?.n), how: (g) => [{ ...(g.potions.belt[0]?.n ? { key: 'X', pad: 'up' } : { key: 'Z', pad: 'R3' }), text: g.input?.last === 'pad' ? 'in a fight' : 'outside' }] },
  { id: 'cutter3', text: 'Order cutter 3', plan: 'cutter', to: 3 },
  { id: 'bike', text: 'Order the hoverbike', plan: 'bike' },
  { id: 'ride', text: 'Ride the hoverbike', on: 'ride', ok: (d) => d.on, when: (g) => built(g, 'bike') && !g.work.C.parcel.some((x) => x.id === 'bike'), how: () => [{ ...H, text: 'get on, outside' }] },
  { id: 'move', text: 'Get a special attack', when: foe, has: (g) => Object.values(arms(g).weapons).some((w) => w.keys.move?.do), how: (g) => rows(g, 'weapon') },
  { id: 'power', text: 'Use your special attack', on: 'fight-move', when: (g) => Object.values(arms(g).weapons).some((w) => w.keys.move?.do), how: () => [{ ...F, text: 'near an enemy' }] },
  { id: 'pocket', text: 'Order small collectors', plan: 'pocket' },
  { id: 'laid', text: 'Put one next to a rock', when: (g) => built(g, 'pocket'), of: (g) => made(g, ['pocket'], 1), how: () => [{ ...N, text: 'put it down' }, { text: 'It works while you walk around' }] },
  { id: 'cave', text: 'Go into a cave', when: (g) => !!g.place?.parts.caves?.any, has: (g) => (g.known.tally?.caves || 0) > 0, how: (g) => (g.place?.parts.caves?.known(g.walker.pos, 1100)[0] ? [{ text: 'Walk to the sign' }, { ...M, text: 'map: cave' }] : [{ ...F, text: 'scan to find one' }]) },
  { id: 'animal', text: 'Scan an animal', on: 'scanned', has: (g) => knew(g, (x) => x.life), how: () => [{ ...E, hold: true, text: 'stand close' }] },
  { id: 'cutter4', text: 'Order cutter 4', plan: 'cutter', to: 4 },
  { id: 'rod', text: 'Order a fishing rod', plan: 'rod' },
  { id: 'fish', text: 'Catch a fish', on: 'catch', when: (g) => built(g, 'rod'), has: (g) => knew(g, (x) => x.kind === 'fish') || [...g.satchel, ...g.shelf].some((x) => x.kind === 'fish'), how: () => [{ ...E, text: 'stand by water' }] },
  { id: 'builder', text: 'Order the builder', plan: 'builder' },
  { id: 'dome', text: 'Build a small dome', of: (g) => made(g, ['dome1', 'dome2', 'dome3'], 1), how: () => [{ ...B, text: 'take out the builder, outside' }, { ...E, text: 'build' }] },
  { id: 'collector', text: 'Build a collector near the dome', of: (g) => made(g, ['collector'], 1), how: () => [{ ...B, text: 'builder' }, { key: 'Tab', text: 'machines' }, { text: 'It collects while you are away' }] },
  { id: 'belt', text: 'Connect it to a box by belt', has: (g) => (g.known.pieces?.belt || 0) > 0 && (g.known.pieces?.box || 0) > 0, how: () => [{ text: 'Build a box, then the belt' }] },
  { id: 'refiner', text: 'Build a refiner', of: (g) => made(g, ['refiner'], 1), how: () => [{ ...B, text: 'builder' }, { key: 'Tab', text: 'machines' }, { text: 'It turns 20 metal into rich ore' }] },
  { id: 'gun', text: 'Build a gun on the dome', of: (g) => made(g, ['gun'], 1), how: () => [{ ...B, text: 'builder: roof gun' }, { text: 'It shoots while you are near' }] },
  { id: 'cozy', text: 'Put furniture in it', of: (g) => made(g, HOME, 3), how: () => [{ ...B, text: 'builder' }, { key: 'Tab', text: 'furniture' }, { text: 'Table: shop. Fireplace: potions' }] },
  { id: 'moon', text: 'Land on a moon', has: (g) => worlds(g).some((w) => w.moonOf), how: (g) => away(g, [{ ...E, text: 'point at a moon' }, { ...L, text: 'land' }]) },
  { id: 'star', text: 'Fly to another star', has: (g) => (!!g.sys && g.sys.p !== START) || worlds(g).some((w) => w.sun !== START), how: (g) => away(g, g.body && g.flight.h < g.body.world.radius * 0.6 ? [{ ...M, text: 'map' }, { ...M, text: 'again: star map' }] : [{ ...M, text: 'star map' }]) },
  { id: 'planet', text: 'Land on a planet there', has: (g) => worlds(g).some((w) => w.sun !== START), how: (g) => away(g, [{ ...E, text: 'point at a planet' }, { ...L, text: 'land' }]) },
  { id: 'drive', text: 'Order a better engine', plan: 'drive' },
  { id: 'artefact', text: 'Fly to an artifact', has: (g) => !!g.known.artefact, how: (g) => away(g, [{ ...M, text: 'open the star map' }, { key: '1', pad: 'Y', text: 'choose one' }]) },
  { id: 'machine', text: 'Help an old machine', has: (g) => helped(g) > 0, how: (g) => [{ text: g.requests?.now ? 'Bring what it asks for' : 'They are near ruins' }, { ...F, text: 'find one' }] },
  { id: 'fallen', text: 'Cut a fallen star', has: (g) => g.hunt.count('S') > 0, how: (g) => (g.hunt.at?.star ? [{ ...M, text: 'map: fallen star' }, { ...E, hold: true, text: 'cut' }] : [{ text: 'Walk outside, one will fall soon' }]) },
  { id: 'vein', text: 'Cut a rich rock', has: (g) => g.hunt.count('V') > 0, how: () => [{ ...M, text: 'map: rich rock' }, { ...E, hold: true, text: 'cut' }] },
  { id: 'joined', text: 'Connect two domes with a tube', of: (g) => made(g, ['tube'], 1), how: () => [{ ...B, text: 'builder' }, { text: 'Build a dome near the first' }] },
  { id: 'scanner', text: 'Order a better scanner', plan: 'scanner' },
  ...RISE,
  { id: 'diamond', text: 'Cut the Purple Diamond', when: (g) => g.work.C.level('cutter') >= MOST, has: (g) => !!g.work.C.known[LAST.id], how: () => [{ text: 'It stands where you first landed' }] },
];
const life = (g, f = () => true) => Object.values(g.work.C.known).filter((x) => x.life && f(x)).length, suns = (g) => new Set(worlds(g).map((w) => w.sun)).size, fish = (g) => Object.values(g.known.tally?.fish || {});
// each: text(n), the steps, how many one has
export const MORE = [
  { id: 'helped', text: (n) => (n === 1 ? 'Help an old machine' : `Help ${n} old machines`), steps: [3, 8, 20], of: (g) => helped(g) },
  { id: 'stars', text: (n) => `Cut ${n} fallen stars`, steps: [3, 10, 25], of: (g) => g.hunt.count('S') },
  { id: 'veins', text: (n) => `Find ${n} rich rocks`, steps: [3, 10, 25], of: (g) => g.hunt.count('V') },
  { id: 'pearls', text: (n) => (n === 1 ? 'Take a pearl from a giant shell' : `Take ${n} pearls`), steps: [1, 6, 20], of: (g) => g.hunt.count('C') },
  { id: 'keeps', text: (n) => (n === 1 ? 'Find a treasure near ruins' : `Find ${n} treasures`), steps: [1, 6, 12, 24], of: (g) => g.hunt.kept.length },
  { id: 'sets', text: (n) => (n === 1 ? 'Complete a set of treasures' : `Complete ${n} sets of treasures`), steps: [1, 3, 6], of: (g) => g.hunt.sets.length },
  { id: 'caves', text: (n) => `Go into ${n} caves`, steps: [3, 8, 20], of: (g) => g.known.tally?.caves || 0 },
  { id: 'animals', text: (n) => `Scan ${n} kinds of animals`, steps: [5, 15, 40], of: (g) => life(g) },
  { id: 'giants', text: (n) => (n === 1 ? 'Scan a giant animal' : `Scan ${n} giant animals`), steps: [1, 4], of: (g) => life(g, (x) => ['giant', 'colossus', 'leviathan'].includes(x.role)) },
  { id: 'fishes', text: (n) => `Catch ${n} kinds of fish`, steps: [3, 8, 20], of: (g) => fish(g).length },
  { id: 'long', text: (n) => `Catch a fish of ${n} cm`, steps: [100, 200, 300], of: (g) => Math.max(0, ...fish(g)) },
  { id: 'potions', text: (n) => `Make ${n} different potions`, steps: [4, 10, 18], of: (g) => Object.keys(g.known).filter((k) => k.startsWith('p_')).length },
  { id: 'looks', text: (n) => (n === 1 ? 'Find a new look for weapons' : `Find ${n} looks for weapons`), steps: [1, 5, 10], of: (g) => arms(g).looks.length - 1 },
  { id: 'heart', text: () => 'Cut a giant tree', steps: [1], of: (g) => +knew(g, (x) => x.kind === 'heart') },
  { id: 'lands', text: (n) => `Land on ${n} worlds`, steps: [5, 15, 40], of: (g) => worlds(g).length },
  { id: 'suns', text: (n) => `Visit ${n} stars`, steps: [3, 10, 25], of: suns },
  { id: 'high', text: (n) => `Stand ${n} m above the sea`, steps: [300, 600, 900], of: (g) => Math.min(9999, g.known.tally?.high || 0) },
  { id: 'deep', text: (n) => `Dive ${n} m deep`, steps: [20, 50, 100], of: (g) => g.known.tally?.deep || 0 },
  { id: 'pieces', text: (n) => `Build ${n} pieces with the builder`, steps: [40, 150, 500], of: (g) => g.known.pieces?.all || 0, when: (g) => built(g, 'builder') },
  { id: 'loads', text: (n) => (n === 1 ? 'Give materials to an artifact' : `Give ${n} gifts to artifacts`), steps: [1, 7, 30], of: (g) => g.known.loads || 0, when: (g) => !!g.guild?.can },
  { id: 'works', text: (n) => `Have ${n} machines`, steps: [5, 15], of: (g) => made(g, ['collector', 'refiner', 'box'], 99)[0], when: (g) => built(g, 'builder') },
];
const named = (g, id) => `Order: ${markName(id, g.work.C.level(id) + 1)}`;
export class Goals {
  constructor(game) { this.g = game; const k = game.known; this.done = k.goals && typeof k.goals === 'object' ? k.goals : (k.goals = {}); this.aside = k.aside && typeof k.aside === 'object' ? k.aside : (k.aside = {}); this.slow = 0; this.t = 0; this.first = true; this.at = null; this.flash = null; game.bus.on('*', (type, d) => this.heard(type, d || {})); }
  open(q) { return !this.done[q.id] && (!q.when || q.when(this.g)); }
  // the first that is still open; after the last of them, whatever else one knows how to build
  get now() { const L = GOALS.filter((x) => this.open(x)), q = L.find((x) => !this.aside[x.id]) || L[0]; if (q) return q; const id = this.g.work.C.open()[0]; return id ? { id: `make-${id}`, text: named(this.g, id), plan: id } : null; }
  // nothing gained on it for a while: the next one, if there is one that has not stepped aside already
  _wait(q, dt) {
    const g = this.g, n = q.of?.(g)[0] ?? (q.plan || q.id === 'arm' || q.id === 'move' ? cost(g, q.plan || 'weapon').reduce((s, x) => s + Math.min(x.have, x.n), 0) : 0); if (q.id !== this.was || n > this.had) { this.was = q.id; this.had = n; this.slow = 0; return; } this.slow += dt; if (this.slow < SLOW || q.must) return;
    if (GOALS.some((x) => x.id !== q.id && this.open(x) && !this.aside[x.id])) this.aside[q.id] = 1; this.slow = 0;
  }
  heard(type, d) { for (const q of GOALS) if (q.on === type && !this.done[q.id] && (!q.ok || q.ok(d, this.g))) this.finish(q); if (type === 'built') this.t = 0; }
  finish(q) { if (this.done[q.id]) return; const here = !this.first && this.at?.id === q.id; this.done[q.id] = 1; if (here) { this.flash = { text: q.text, t: 2.4 }; this.at = null; this.g.bus.emit('goal', { kind: q.id, text: q.text }); } this.t = 0; }
  update(dt) {
    const g = this.g; if (this.flash && (this.flash.t -= dt) <= 0) this.flash = null; if ((this.t -= dt) > 0) return; this.t = 0.4;
    for (const q of [...GOALS, this.at]) { if (!q || this.done[q.id]) continue; if (there(g, q) || (q.of && ((n) => n[0] >= n[1])(q.of(g)))) this.finish(q); }
    this._more(); if (this.done.drive && !this.done.fallen && this.at?.id === 'fallen' && g.hunt) g.hunt.next = Math.min(g.hunt.next, 45); this.first = false; if (this.at && !this.done[this.at.id] && !g.ui?.busy) this._wait(this.at, 0.4); const q = this.now; if (q?.id !== this.at?.id) { this.at = q; g.work.changed = true; }
    this.o = q ? this._say(q) : null; this.foe = this.o?.how.some((h) => h.text === SIGN.text) ? near(g, q.id === 'enemy') : null;
  }
  // the longer list: what is reached is paid at once
  _more() {
    const g = this.g; for (const q of MORE) { let n = null; for (const s of q.steps) { const k = `${q.id}-${s}`; if (this.done[k]) continue; n = n ?? q.of(g); if (n < s) break; const it = gift(3 + 2 * q.steps.indexOf(s)); g.work.keep(it); this.done[k] = 1; if (!this.first) { g.bus.emit('goal', { kind: k, text: q.text(s) }); g.bus.emit('notice', { text: `${q.text(s)}: done. You get ${it.count} ${it.name}` }); } break; } }
  }
  more() { const g = this.g, L = []; for (const q of MORE) { if (q.when && !q.when(g)) continue; const s = q.steps.find((x) => !this.done[`${q.id}-${x}`]), n = Math.floor(q.of(g)); L.push(s === undefined ? { text: q.text(q.steps[q.steps.length - 1]), done: true, here: false } : { text: `${q.text(s)}${s > 1 ? `, ${Math.min(n, s)}/${s}` : ''}`, done: false, here: false }); } return L.sort((a, b) => a.done - b.done); }
  _say(q) {
    const g = this.g, pad = g.input?.last === 'pad', touch = !!g.ui?.touchscreen; const how = q.plan ? rows(g, q.plan) : q.how(g);
    const n = q.of?.(g); return { id: q.id, text: n ? `${q.text} ${n[0]}/${n[1]}` : q.text, done: false, how: how.map((h) => ({ text: h.text, count: h.count || '', hold: !!h.hold && !touch, key: touch || !h.key ? '' : pad ? h.pad : h.key })) };
  }
  // does the goal on the screen still need this: then the scanner looks further for it (game/work.js)
  lacks(k) { const q = this.at; return !!q && (q.id === k || ((q.plan || q.id === 'arm' || q.id === 'move') && lacks(cost(this.g, q.plan || 'weapon')).some((x) => x.k === k))); }
  // a sign over the enemy one looks for, however far it is
  signs(L) {
    const g = this.g, b = this.foe; if (!b || b.dead || b.state === 'fight') return; const d = Math.hypot(...b.pos.map((c, i) => c - g.walker.pos[i])), q = g.face.screen(b.pos.map((c, i) => c + b.up[i] * (b.size + 0.8 + d * 0.02))); if (q) L.push(Object.assign(this.mk ||= { a: 1, kind: 'enemy', band: 0, tint: [0.9, 0.35, 0.3] }, { x: q.x, y: q.y, sign: `enemy, ${Math.round(d / 10) * 10} m` }));
  }
  // an old machine's request stands under the goal, or in its place when there is none left
  hud() {
    const o = this.flash ? { id: 'done', text: this.flash.text, how: [], done: true } : this.o || null, a = this.g.requests?.now; if (!a) return o; const count = `${a.have}/${a.n}`; if (!o) return { id: 'ask', text: `Old machine wants ${nameOf(a.h).toLowerCase()}`, how: [{ text: whereFrom(a.h, this.g) || nameOf(a.h), count, hold: false, key: '' }], done: false }; return { ...o, ask: { text: `Old machine: ${nameOf(a.h)}`, count } };
  }
  _asks() { const g = this.g, L = []; for (const w of Object.values(g.worlds || {})) for (const id in w.asks || {}) { const a = w.asks[id]; if (a.h && !a.done) L.push({ text: `${g.face._eco?.(w.n)[0]?.name || 'Old machine'}: ${nameOf(a.h)}, ${a.k}/${a.n}`, done: false, here: false }); } return L.slice(-12); }
  page() { const at = this.at?.id; return { list: GOALS.filter((q) => !q.when || q.when(this.g) || this.done[q.id]).map((q) => ({ text: q.text, done: !!this.done[q.id], here: q.id === at })), more: [], asks: this._asks(), longer: this.done.cutter ? this.more() : [] }; }
}
