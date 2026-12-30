// Which heart the large caves of a world have (worlds with an idea of their own): many pieces of one shape that hang together by a rule, move in their own way, and do something when somebody comes. One kind to a world, put together of axes that cross. Pure; heart.js makes it.
//   heartOf(world) -> { piece (as in dress.js unit), set: SETS how they stand together, move: MOVES, near: NEARS what it does when somebody is there, ask: ASKS what it wants of him first (to come; to stand still; to put out the lamp), gift: which find it keeps, gifts: how many, n, size, big, core (0: none), spin, tilt, rows, beat, tier }
import { Rng } from '../core/hash.js';
import { lerp } from '../core/math.js';
import { FAMILIES } from './dress.js';
import { deepOf } from './deep.js';

export const SETS = ['ball', 'orrery', 'helix', 'stack', 'petals', 'wheel', 'cloud', 'swings'], MOVES = ['turn', 'breathe', 'wave', 'step', 'still'], NEARS = ['open', 'gather', 'look', 'down', 'dim', 'stop'], ASKS = ['near', 'calm', 'dark'];
const GIFTS = ['heart', 'bloom', 'amber', 'glass', 'ore'], memo = new WeakMap();
export function heartOf(world) {
  let H = memo.get(world); if (H) return H; const I = world.idea, r = new Rng(world.seed, 'heart'), set = r.pick(SETS), near = r.pick(NEARS.filter((k) => !(k === 'down' && set === 'petals') && !(k === 'look' && (set === 'petals' || set === 'swings')))), what = r.chance(0.6) ? I.family : r.pick(FAMILIES);
  H = { set, near, move: r.pick(MOVES), ask: ASKS[r.weighted([3, 1.6, 1])], gift: r.pick(GIFTS), gifts: r.int(1, 2) + I.tier, n: Math.round({ ball: r.pick([14, 26, 44]), orrery: r.pick([12, 20, 32]), helix: r.pick([14, 24, 40]), stack: r.int(5, 10), petals: r.int(6, 13), wheel: r.pick([12, 20, 30]), cloud: r.pick([27, 48, 64]), swings: r.int(9, 17) }[set] * (1 + 0.15 * I.tier)), size: r.range(0.75, 1.15) + 0.12 * I.tier, big: r.range(0.7, 1.3), core: set === 'cloud' || set === 'swings' ? 0 : r.pick([0.16, 0.26, 0.4, 0]), spin: r.sign() * lerp(0.04, 0.3, I.tempo) * r.range(0.6, 1.3), tilt: r.range(-1, 1), rows: r.int(2, 4), beat: I.beat, tier: I.tier,
    piece: { what, rule: 'one', where: 'floor', glow: r.pick(['tip', 'tip', 'root', 'all', 'none']), slim: r.pick([0.6, 1, 1.7]), bend: r.chance(0.5) ? r.range(0.2, 0.9) * I.bend : 0, lean: 0, n: r.int(3, 7), sides: r.pick([3, 4, 5, 6]), big: true, pale: r.range(0, 0.3), beat: I.beat } };
  { const g = deepOf(world)?.great; if (g) { H.size *= 1.35; H.n = Math.min(72, Math.round(H.n * g)); } } if (H.piece.what === 'coil') H.piece.slim = Math.min(H.piece.slim, set === 'petals' || set === 'stack' ? 0.5 : 0.8); /* long ones would be as thick as a trunk */ H.piece.fine = H.n <= 16; if (H.piece.glow === 'none' && !H.core) H.piece.glow = 'tip'; memo.set(world, H); return H;
}
