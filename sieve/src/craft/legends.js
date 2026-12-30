// Legendary parts: what each of them can do that nothing else can, and the one a world may have. Pure, the same for everybody.
//   POWERS[id] = { name, say, way: how one comes by it }      what it does in a fight: fight/powers.js
//   legendOf(world) -> null | { id: the part (craft/trio.js 'x:power/part'), or 'mod:p5'; way: 'giant' | 'rock' | 'fish' | 'place', power, hour: 'night' | 'day' | 'dawn' for the fish, seed }      about one world in six; the same power sits in another body, and in another part of the weapon, elsewhere
//   legendsNear(sys, here, n) -> [{ L, world, sun, near: 0 here, 1 round this star, 2 further }]      says(L) -> how to come by it, in a few words      TAKES: what it asks for
import * as Num from '../core/numbers.js';
import { makeSystem } from '../universe/system.js';
import { hash2, Rng } from '../core/hash.js';
import { codeOf } from './parts.js';
import { fishing } from './waters.js';

const P = (way, L) => Object.fromEntries(L.map(([id, name, say]) => [id, { id, name, say, way }]));
export const POWERS = {
  ...P('giant', [
    ['echo', 'Echo', 'Every hit lands again a second later.'], ['copy', 'Clone', 'Your Special leaves a copy of you. For 6 seconds it repeats every attack.'], ['brood', 'Brood', 'Each kill releases 3 homing orbs.'], ['grow', 'Growth', 'Each kill makes the weapon larger and stronger, up to 10 times.'], ['shared', 'Shared Pain', 'Damage to a stunned or frozen enemy hits everyone near it.'], ['fault', 'Fault Line', 'Every third hit splits the ground 12 m ahead.'],
    ['volley', 'Volley', 'Every third hit stuns, and spikes fly out of the enemy.'], ['hole', 'Black Hole', 'Every third hit pulls all enemies within 8 m together.'], ['meteor', 'Meteor', 'Every fifth hit drops a meteor on the enemy.'], ['storm', 'Storm', 'Your Special leaves a thunderstorm for 6 seconds.'], ['phase', 'Phase', 'Your dash cuts everyone you pass and recharges your Special.'], ['stand', 'Last Stand', 'Below half health you deal double damage.'],
  ]),
  ...P('rock', [
    ['field', 'Crystal Field', 'Hits grow crystals that explode when an enemy touches them.'], ['armor', 'Bulwark', 'You get a shield every 5 seconds. It explodes when it breaks.'], ['held', 'Arsenal', 'Hits leave blades hanging around you. Your Special sends them all.'], ['wall', 'Rampart', 'Every third hit raises a wall that stops enemy shots.'], ['frost', 'Deep Freeze', 'Every fifth hit freezes everyone within 6 m.'], ['magnet', 'Magnet', 'Enemies are pulled toward you.'],
    ['cycle', 'Elemental', 'Hits burn, freeze, shock and melt armor in turn.'], ['dome', 'Dome', 'Your Special raises a dome for 6 seconds. No shot gets in.'], ['patience', 'Patience', 'Wait a second without attacking: the next hit deals triple damage.'],
  ]),
  ...P('fish', [
    ['tide', 'Tide', 'Every third hit sends out a wave that comes back.'], ['shoal', 'Shoal', 'Five small hunters circle you and attack what you hit.'], ['under', 'Undertow', 'Enemies you hit are dragged to you.'], ['grasp', 'Grasp', 'Tentacles grab and stun an enemy near you every 3 seconds.'], ['bubble', 'Bubble', 'Every third hit lifts the enemy into the air and stuns it.'], ['heart', 'Second Heart', 'Hits heal you. At full health they give you a shield.'],
    ['ink', 'Ink', 'Your dash leaves a cloud that stuns and hurts enemies.'], ['bond', 'Bond', 'The last two enemies you hit share all damage.'], ['venom', 'Venom', 'Hits poison. When the enemy dies, the poison jumps to the next and grows.'],
  ]),
  ...P('place', [
    ['reach', 'Longshot', 'Each swing also cuts everything 9 m ahead.'], ['calm', 'Stillness', 'Your dash stuns everyone near you.'], ['moon', 'Moon', 'A moon circles you and shoots what you attack.'], ['sun', 'Eclipse', 'By day you attack 40% faster. At night you deal 60% more damage.'], ['first', 'First Strike', 'The first hit on each enemy deals triple damage.'], ['end', 'Execution', 'Enemies below a quarter of their health die at once.'], ['chain', 'Chain Reaction', 'Killed enemies explode.'], ['streak', 'Streak', 'Each hit makes you 4% stronger, up to 25 times. Taking damage resets it.'],
  ]),
};
export const powerOf = (id) => (typeof id === 'string' && id.startsWith('x:') ? POWERS[id.slice(2, id.indexOf('/'))] || null : null), plain = (id) => (typeof id === 'string' && id.startsWith('x:') ? id.slice(id.indexOf('/') + 1) : id);
const LINES = { giant: 'Defeat the ancient giant', rock: 'Cut the heart of the rock', fish: 'Catch the ancient fish', place: 'Climb the highest peak' }, HOURS = { night: 'at night', day: 'by day', dawn: 'at dawn or dusk' };
export const TAKES = { rock: 10, fish: 3 };      // levels: of the cutter, of the rod
export const says = (L) => `${LINES[L.way]}${L.way === 'fish' ? ` ${HOURS[L.hour]}` : ''}`, needs = (L) => (L.way === 'rock' ? ['cutter', TAKES.rock] : L.way === 'fish' ? ['rod', TAKES.fish] : null);
// does the fish bite now? sun: how high it stands, -1..1
export const bitesAt = (L, sun) => (L.hour === 'night' ? sun < -0.05 : L.hour === 'day' ? sun > 0.15 : Math.abs(sun) < 0.26);

const memo = new WeakMap(), BODY = { giant: ['plated', 'flesh', 'dark'], rock: ['crystal', 'plated'], fish: ['jelly', 'flesh'], place: ['dark', 'crystal', 'plated'] }, TOPS = ['claw', 'door', 'spike', 'sting', 'horn', 'arm', 'jaws', 'rotor', 'lash'], SENDS = ['ball', 'needle', 'bolt', 'wave', 'disc'], MOVES = ['slam', 'whirl', 'leap', 'lunge', 'flurry', 'hook'], HOME = 2907729923;
const hue = (h, s, v) => { const f = (n) => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; };
export function legendOf(w) {
  let L = memo.get(w); if (L !== undefined) return L; L = null; const r = new Rng(hash2(w.seed, 0x1e6e), 'legend'); if ((w.kind === 'land' || w.kind === 'dark') && w.seed !== HOME && r.chance(0.17)) {
    const ways = ['giant', 'giant', 'rock', 'rock', 'place', 'place', ...(w.kind === 'land' && (w.land?.sea ?? null) !== null ? ['fish', 'fish', 'fish', 'fish'] : [])]; let way = r.pick(ways); if (way === 'fish' && !fishing(w, w.seed)) way = r.pick(['giant', 'rock', 'place']); const all = Object.values(POWERS).filter((p) => p.way === way), power = r.pick(all).id, five = way === 'rock' && r.chance(0.2);
    const place = r.pick(['top', 'top', 'mid', 'low']), code = codeOf({ base: 'x', shape: r.int(0, 65535), hide: r.pick(BODY[way]), el: r.chance(0.5) ? r.pick(['fire', 'ice', 'shock', 'acid']) : '', tier: 2, body: hue(r.next(), 0.35, 0.16 + 0.2 * r.next()), glow: hue(r.next(), 0.75, 1) }).split('|')[1], part = place === 'top' ? (r.chance(0.4) ? `s:${r.pick(SENDS)}.${r.pick(['spike', 'sting', 'horn'])}|${code}` : `${r.pick(TOPS)}|${code}`) : place === 'mid' ? `m:${r.pick(MOVES)}|${code}` : `l:power|${code}`;
    L = { id: five ? 'mod:p5' : `x:${power}/${part}`, way, power: five ? null : power, place: five ? null : place, hour: r.pick(['night', 'day', 'dawn']), seed: r.u32() };
  } memo.set(w, L); return L;
}
const near = new Map();
export function legendsNear(sys, here, n = 6) {
  const k = `${sys?.p}|${here?.seed}|${n}`; if (near.has(k)) return near.get(k); const out = [], add = (world, sun, q) => { const L = legendOf(world); if (L && !out.some((x) => x.world.seed === world.seed)) out.push({ L, world, sun, near: q }); }; if (here) add(here, null, 0); for (const b of sys?.bodies || []) add(b.world, null, 1);
  if (sys?.sun?.place) for (const s of Num.sunsNear(...sys.sun.place, 24, 40)) { if (out.length >= n) break; if (s.n === sys.p || s.n < 3) continue; const S = makeSystem(s.n); for (const b of S?.bodies || []) add(b.world, S.sun?.name || '', 2); } if (near.size > 60) near.clear(); near.set(k, out); return out;
}
