// Who lives around you. The surface is cut into cells; a cell always holds the same group of
// the same beings, so what you saw at a place is there when you come back. Groups near the
// player are awake, and each kind asks its own thing of whoever wants to come close:
//
//   grazer   a herd that looks up. Heads lift one after another, a beat, then a long look. Walk while they are down
//            by themselves they travel in a file, a wedge or a loose crowd (each kind its own way), stand in a row at the water,
//            lie down in a ring when it is their time to sleep, with a light that goes round it; the young run about
//   critter  runs from who walks up. Keep still and it comes to see what you are, in dashes, right to your feet
//   drifter  too high to reach. Its light swells and a pale pool lies under it: there it will come down, in a while
//   stalker  moves only while nobody looks at it. Only ever one. Behind you too long, it takes something and is gone
//   giant    walks on over you. Where a foot will land a ring of light closes on the ground first
//   and high up: at most one great one of the air (life/aloft.js); at most two swarms of very small ones and one in the sea, one round a giant (life/swarm.js), and three patches of those on the ground (life/patter.js)
//   once rung, an animal knows you: it minds you no more, and leads you somewhere (goal), waiting when you fall behind
//
//   new Herd({ stage, terra, world, eco, bus, known });  update(dt, t, player, clock, weather);  dispose()
//     player: pos speed mode hush inside, and if given: look (where the eye points), eye, sitting, mods { calm 0..1, follow: how many small ones come along }
//     known: an array of the ids of beings that were rung here before; new ones are pushed to it
//   near(pos, radius) -> [being] (one array, reused)     focus(pos, look) -> being | null     the one that matters now
//   being: { id, spec, role, pos, facing, creature, dist, state, height, rung, wary 0..1, need: { tone, amount } | null }
//   ring(being, clean) -> { ok, spec, again, leads }     the fork: calms it; the first clean ring gives its note
//   short(being)          a ring that stopped with a gap: it looks at you, and is not impressed
//   goal = (being) -> pos | null       set by the game: something hidden near it, for it to show you
//   push(pos, strength)   the fork rung at nothing       startle(being)   a ring that went wrong
//   lights -> [{ pos, color, radius }]                   what gives light here just now (one array, reused)
// Says: creature-near, startle { spec, pos, dist }, giant-seen, giant-lift { dist, pos, secs }, giant-step { dist, size, pos }, knock { from, strength, giant },
// creature-watch { being, pos, dist }, creature-leads { being, to }, creature-there { being, pos }, stalker-near { being, pos, dist, seen }, stalker-took { being, pos }.
import * as THREE from '../three.js';
import { Rng, hash4, hash2 } from '../core/hash.js';
import { clamp, lerp, norm, smooth, TAU } from '../core/math.js';
import { TINT } from '../essence/tones.js';
import { halo } from '../gfx/materials.js';
import { makeCreature, speciesOf, release, grown } from './fauna.js';
import { Aloft } from './aloft.js';
import { Patter } from './patter.js';
import { Swarm } from './swarm.js';
import { Haunts } from './haunt.js';
import { HAUNT } from '../essence/biota.js';
import { biomeAt } from '../planet/biomes.js';
import { wayNear } from '../planet/stands.js';
import { makeFlockMat } from './creature-mat.js';
import { Mover, Pools, bearing, onGround, flat, far, into, needOf } from './creature-move.js';

const MAX = 28, NEAR = 60, FAR = 340, GIANT = [200, 900, 1300], CELL = 120, GCELL = 850;
const reach = (s) => (s.role === 'critter' ? 95 + s.size * 80 : s.role === 'drifter' ? FAR : clamp(150 + s.size * 60, 150, FAR));   // how far off it is worth being there
const MOST = { grazer: 17, critter: 12, drifter: 8, stalker: 1 };                               // of one kind of life at once
const V = [0, 0, 0], W = [0, 0, 0], D = [0, 0, 0];
// a herd: seconds the heads stay down (from, to), seconds they look (from, to), how much a step at the wrong moment counts
const TEMPER = { shy: [3.2, 5.4, 2.8, 4.2, 1.2], calm: [5.5, 9, 2, 3.2, .75], curious: [4.2, 7.5, 2.4, 3.6, .85], proud: [4.5, 8, 3, 4.6, .95], hunter: [4, 7, 2, 3, 1] };
const PATHS = { grass: 1, glades: 1, heath: 1 }, HERE = {};      // where herds have trodden paths (planet/stands.js)
const WAYS = ['file', 'file', 'wedge', 'loose'];               // how a herd goes from one place to the next
const BEAT = 1.2, GRACE = .35, CREEP = .45;                    // from the first head up to the look; how long it takes anybody to stop; what counts as standing
const SIGN = 6, SINK = 9, RISE = 8;                            // a drifter: how long it shows that it will come down, and is on its way
const CRUMBS = 16; const LATE = 150, HOME = 75;                                   // a stalker: not before this many seconds on foot here, not this near to the ship

// cells of the sphere: six faces of a cube, even squares on each
export class Cells {
  constructor(R, size) { this.R = R; this.n = Math.max(1, Math.round(R * Math.PI / 2 / size)); this.size = size; this.seen = new Set(); this.list = []; }
  key(d) {
    const x = Math.abs(d[0]), y = Math.abs(d[1]), z = Math.abs(d[2]), n = this.n; let f, a, b; if (x >= y && x >= z) { f = d[0] > 0 ? 0 : 1; a = d[1] / x; b = d[2] / x; } else if (y >= z) { f = d[1] > 0 ? 2 : 3; a = d[0] / y; b = d[2] / y; } else { f = d[2] > 0 ? 4 : 5; a = d[0] / z; b = d[1] / z; }
    const i = Math.min(n - 1, Math.floor((Math.atan(a) / Math.PI * 4 + 1) / 2 * n)), j = Math.min(n - 1, Math.floor((Math.atan(b) / Math.PI * 4 + 1) / 2 * n)); return (f * n + i) * n + j;
  }
  center(key, u, v, out) {
    const n = this.n, j = key % n, r = (key - j) / n, i = r % n, f = (r - i) / n, a = Math.tan(((i + u) / n * 2 - 1) * Math.PI / 4), b = Math.tan(((j + v) / n * 2 - 1) * Math.PI / 4), l = 1 / Math.sqrt(1 + a * a + b * b), s = f % 2 ? -l : l;
    if (f < 2) { out[0] = s; out[1] = a * l; out[2] = b * l; } else if (f < 4) { out[0] = a * l; out[1] = s; out[2] = b * l; } else { out[0] = a * l; out[1] = b * l; out[2] = s; } return out;
  }
  around(pos, radius) {                                        // keys of cells within reach of pos, nearest first
    const l = Math.hypot(...pos), up = [pos[0] / l, pos[1] / l, pos[2] / l], e = bearing(up, Math.PI / 2), f = bearing(up, 0), st = this.size * .6, k = Math.ceil(radius / st); this.seen.clear(); const o = this.list; o.length = 0;
    for (let r = 0; r <= k; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r || (i * i + j * j) * st * st > radius * radius) continue; const q = this.key(norm([pos[0] + (e[0] * i + f[0] * j) * st, pos[1] + (e[1] * i + f[1] * j) * st, pos[2] + (e[2] * i + f[2] * j) * st])); if (!this.seen.has(q)) { this.seen.add(q); o.push(q); } }
    return o;
  }
}

export class Herd {
  constructor({ stage, terra, world, eco, bus, planet = null, known = [] }) {
    this.planet = planet;
    this.stage = stage; this.terra = terra; this.world = world; this.eco = eco; this.bus = bus; this.beings = []; this.groups = new Map(); this.out = []; this.frame = 0; this.look = 0; this.last = null; this.first = true; this.seen = new Set(); this.age = 0; this.night = 0; this.queue = [];
    this.walkers = eco.fauna.filter((s) => ['critter', 'grazer', 'stalker', 'drifter'].includes(s.role)); this.giants = eco.fauna.filter((s) => s.role === 'giant' && !s.aloft); this.sky = eco.fauna.filter((s) => s.aloft); this.above = null; this.aboveAt = 0; this.birds = eco.fauna.filter((s) => s.role === 'flyer' && !s.swarm); this.tiny = eco.fauna.filter((s) => s.swarm && s.swarm !== 'tide' && s.swarm !== 'patter' && s.swarm !== 'court' && s.swarm !== 'choir'); this.choir = eco.fauna.find((s) => s.swarm === 'choir') || null; this.court = eco.fauna.find((s) => s.swarm === 'court') || null; this.feet = eco.fauna.filter((s) => s.swarm === 'patter'); this.lawns = new Cells(world.radius, 120); this.tides = terra.sea === null ? [] : eco.fauna.filter((s) => s.swarm === 'tide'); this.swarms = [];
    this.mates = eco.fauna.filter((s) => s.follows && s.role === 'critter'); this.leads = new Set(this.mates.length ? eco.fauna.map((s) => s.id) : []);      // who comes along with a herd, and whom there is to go with
    this.haunts = world.land?.edges && terra.sample ? new Haunts(terra, world, eco) : null; this.homes = !!eco.fauna?.some((s) => s.bio); this.cells = new Cells(world.radius, CELL); this.fields = new Cells(world.radius, GCELL); this.meadows = new Cells(world.radius, 260); this.rng = new Rng(world.seed, 'herd'); this.flock = null; this.see = Math.max(120, world.air?.see || 2000);
    this.known = known; this.goal = null; this.quiet = 0; this.afoot = 0; this.ship = null; this.hunt = null; this.rest = 0; this.heed = null; this.heedT = 0; this.knocked = 0; this.dips = 0; this.fw = null; this._fw = [0, 0, 0]; this.eye = null; this._high = [0, 0, 0]; this.pose = 'stand'; this.alert = 0; this.gaze = null; this.soft = 1; this.follow = 0; this.head = 0; this.crumbs = null; this.swims = false; this.step = 0; this.lights = []; this._lamps = [0, 1, 2].map(() => ({ pos: [0, 0, 0], color: [0, 0, 0], radius: 0 }));
    this.pools = this.walkers.length || this.giants.length ? new Pools(stage, terra, 8) : null;      // 0, 1 under drifters, 2 the place shown to you, 3 the stalker, 4.. great feet
    // whoever is being rung holds still for it
    this.offs = bus?.on ? [bus.on('ring-start', (d) => this._heed(d.target?.being)), bus.on('ring-hold', (d) => this._heed(d.target?.being)), bus.on('ring', () => { this.heedT = 0; })] : [];
  }
  _heed(b) { if (b) { this.heed = b; this.heedT = this.t + .5; } }

  update(dt, t, player, clock, weather) {
    const P = player.pos, aboard = player.mode === 'cabin' || player.mode === 'seat' || !!player.inside, sit = player.mode === 'sit' || !!player.sitting, hush = clamp(player.hush || 0, 0, 1), sp = this.step = player.speed || 0, M = player.mods;
    // its own time: when the world is held still (dt 0), so are they
    t = this.now = (this.now ?? t) + dt; this.t = t; this.dt = dt; this.frame++; this.night = clock?.night ?? 0; this.dusk = clock?.hour === 'dusk' || clock?.hour === 'dawn'; this.fog = weather?.fog ?? 1; this.aboard = aboard; this.sit = sit;
    // what there is to notice about you: whether you move, and how much one minds it. Where you look, and since when you keep still
    this.moving = !aboard && !sit && sp > CREEP; this.quiet = this.moving || aboard ? 0 : this.quiet + dt; this.soft = (1 - .75 * clamp(M?.calm || 0, 0, 1)) * (1 - .95 * clamp((hush - .4) / .5, 0, 1)); this.follow = Math.round(M?.follow || 0); this.swims = player.mode === 'swim'; if (this.follow) this._crumb(P);
    this.noise = aboard ? (sp > 6 ? 2.4 : 0) : (sit ? .1 : .24 + clamp(sp / 5, 0, 1.3)) * (1 - hush) + (player.lamp ? .08 * this.night : 0);
    const L = player.look || player.view || player.facing; this.fw = L ? into(L, this._fw) : null; this.eye = player.eye && far(player.eye, P) < 40 ? player.eye : P;
    if (aboard) { if (!this.ship) this.ship = [0, 0, 0]; for (let i = 0; i < 3; i++) this.ship[i] = P[i]; } else this.afoot += dt;
    this.look -= dt; if (this.look <= 0 || !this.last || (this.look < 1.1 && far(this.last, P) > 30)) { this.look = 1.5; const l = this.last || (this.last = [0, 0, 0]); for (let i = 0; i < 3; i++) l[i] = P[i]; this._people(player); this._hunter(t); }
    // births are spread over frames: a few milliseconds each, one new species at most
    if (this.queue.length) { const t0 = performance.now(), room = this.age++ < 3 ? 14 : 3.5; do { const i = this.queue.findIndex((f) => grown(f.spec)); if (i < 0) break; this.queue.splice(i, 1)[0](); } while (this.queue.length && performance.now() - t0 < room); }
    this.dips = 0; this.lights.length = 0; for (let i = this.beings.length - 1; i >= 0; i--) {
      const b = this.beings[i]; b.dist = far(b.pos, P); b.wait += dt; const every = b.dist < 45 || b.role === 'stalker' || b.dip || b.giant && b.dist < 500 ? 1 : b.dist < 130 ? 2 : 4;
      if ((this.frame + b.n) % every && b.dissolve >= 1) continue; const d = Math.min(b.wait, .12); b.wait = 0; this._live(b, d, t, player);
      if (b.gone && b.dissolve <= 0) this._remove(b, i);
    }
    if (this.flock) { this.flock.update(dt, t, player, this); if (this.flock.gone && this.flock.fade <= 0) { this.flock.dispose(); this.flock = null; } } if (this.above) { this.above.update(dt, t, player, this); if (this.above.gone && this.above.fade <= 0) { this.above.dispose(); this.above = null; this.aboveAt = t + 40; } } for (let i = this.swarms.length - 1; i >= 0; i--) { const s = this.swarms[i]; s.update(dt, t, player, this); if (s.gone && s.fade <= 0) { s.dispose(); this.swarms.splice(i, 1); } } this.pools?.update(dt); this._told();
  }
  // the five nearest of any size, told to the plants that mind who comes by (planet.js _hear)
  _told() {
    const P = this.planet; if (!P?.about) return; P.night = this.night; const A = P.about; for (const a of A) a[3] = 0; for (const b of this.beings) { if (b.gone || b.hidden || b.hover !== null || b.dist > 420 || b.height < .8) continue; const c = b.creature, w = (b.giant ? c.radius + 16 : c.radius * 1.3 + 5) * b.dissolve; let i = 0, k = -1, d = b.dist - w; for (; i < A.length; i++) { if (!A[i][3]) { k = i; break; } if (A[i][4] > d) { d = A[i][4]; k = i; } } if (k < 0) continue; const a = A[k]; a[0] = b.pos[0]; a[1] = b.pos[1]; a[2] = b.pos[2]; a[3] = w; a[4] = b.dist - w; }
  }
  // the way you came, half a meter at a time
  _crumb(P) { const C = this.crumbs || (this.crumbs = new Float64Array(CRUMBS * 3)), h = this.head * 3, d = Math.hypot(P[0] - C[h], P[1] - C[h + 1], P[2] - C[h + 2]); if (d < .5) return; if (d > 8) { for (let i = 0; i < C.length; i++) C[i] = P[i % 3]; return; } this.head = (this.head + 1) % CRUMBS; for (let i = 0; i < 3; i++) C[this.head * 3 + i] = P[i]; }
  near(pos, radius) { const o = this.out; o.length = 0; for (const b of this.beings) if (!b.gone && !b.hidden && far(b.pos, pos) - b.creature.radius < radius) o.push(b); if (this.flock && far(this.flock.pos, pos) < radius) o.push(this.flock); if (this.above && far(this.above.pos, pos) - this.above.creature.radius < radius) o.push(this.above); for (const s of this.swarms) if (s.fade > .5 && far(s.pos, pos) - s.creature.radius < radius) o.push(s); return o.sort((a, b) => a.dist - b.dist); }
  // the one that matters now: the one you are walking up to, that comes to you, that leads you, or that is after you
  focus(pos, look) {
    if (look) { if (!this._ff) this._ff = [0, 0, 0]; look = into(look, this._ff); } else look = this.fw; if (!look) return null; const E = this.eye || pos; let best = null, top = 0; for (const b of this.beings) {
      if (b.gone || b.hidden || b.dissolve < .5 || (b.rung && !b.to)) continue; const d = far(b.pos, pos), most = b.giant ? 90 : b === this.hunt ? 80 : b.role === 'critter' ? 26 : 46; if (d > most) continue;
      const x = b.pos[0] - E[0], y = b.pos[1] - E[1], z = b.pos[2] - E[2], l = Math.hypot(x, y, z) || 1, k = (x * look[0] + y * look[1] + z * look[2]) / l; if (k < .74) continue; const s = k * 1.6 - d / most + b.wary * .5 - (b.asleep ? .3 : 0) + (b === this.hunt ? .9 : 0) + (b === this.heed && this.t < this.heedT ? 2 : 0) + (b.to ? .6 : 0) - (b.giant ? .3 : 0); if (s > top) { top = s; best = b; }
    } return best;
  }

  // ---------------------------------------------------------------- the fork
  ring(b, clean = 1) {
    if (b === this.above || b.kind === 'swarm') { const ok = clean > .5 && !b.rung; if (ok) b.rung = true; return { ok, spec: b.spec, again: b.rung && !ok, leads: false }; }
    if (b === this.flock) { const ok = clean > .5 && !b.rung; if (clean > .4) b.calm = this.t + 40; if (ok) b.rung = true; return { ok, spec: b.spec, again: b.rung && !ok, leads: false }; }
    this.heedT = 0; const t = this.t, no = { ok: false, spec: b.spec, again: false, leads: false }; if (b.hidden || b.state === 'shut') return no; if (clean < .3 && b.spec.temper === 'shy' && !b.rung) { this.startle(b); return no; }
    const again = b.rung, ok = clean > .45 && !again; b.group.fear = b.group.fill = b.nerve = 0; b.group.calm = Math.max(b.group.calm, t + 10); if (b.state === 'come' || b.state === 'feet') b.bored = t + 60; if (this.hunt === b) { this.hunt = null; this.rest = t + 240; }
    if (ok) { b.rung = true; b.mind = 0; if (!this.known.includes(b.id)) this.known.push(b.id); } b.calm = t + (ok ? 60 : 18); if (!b.to) this._set(b, 'charmed', ok ? 45 : 10);
    let leads = !!b.to; if ((ok || again) && !b.giant && !b.to) { const to = this.goal?.(b); if (to) { b.to = [to[0], to[1], to[2]]; b.there = false; b.waits = false; b.best = 1e9; b.bestAt = t + 3; b.think = 1.6; this._set(b, 'lead', 1e9); leads = true; this.bus?.emit('creature-leads', { being: b, to: b.to }); } } return { ok, spec: b.spec, again, leads };
  }
  // it has heard you. It looks, for as long as it likes, and goes back to what it was doing
  short(b) { if (!b?.group) return; this.heedT = 0; b.short = this.t + 4.6; b.grace = this.t + 24; b.think = 0; b.group.calm = Math.max(b.group.calm, this.t + 10); }
  // something large goes by overhead: they run from it, or stand and look after it. at: where it is now, a live place
  // follow, gather: two groups near it go along under it (to: the ground ahead of it), or come to where it stands
  over(at, how, secs = 8, to = null) {
    let n = 0; this.awe = at; this.aweT = this.t + secs; const free = (b) => !b.rung && !b.to && b.file < 0 && b.hover === null && !['charmed', 'shut', 'off'].includes(b.state), L = [...this.groups.values()].filter((g) => !g.giant && g.members.length && far(g.at, at) < 900), come = to && (how === 'follow' || how === 'gather') ? L.filter((g) => !g.water && far(g.at, to) < 520 && g.members.some((b) => free(b) && b.state !== 'flee')).sort((a, b) => far(a.at, to) - far(b.at, to)).slice(0, 2) : [];
    for (const g of L) { if (how === 'flee' && n++ < 3) { this._flee(g, at, .7); continue; } if (come.includes(g)) { g.trek = 0; onGround(this.terra, to, norm([0, 1, 2].map((i) => g.at[i] - to[i])), how === 'gather' ? 24 : 0, 0, g.goal); for (const b of g.members) if (free(b) && b.state !== 'flee') this._set(b, 'walk', secs + 20); continue; } for (const b of g.members) if (free(b)) this._set(b, 'watch', secs * b.r.range(.7, 1.1)); } if (how === 'flee' && this.flock) this.flock.scare(at, 260);
  }
  startle(b) { if (!b?.group || b.giant || b.rung) return; if (b.role === 'stalker') this._off(b, null, 120); else this._flee(b.group, this.last || b.pos, .8); }
  push(pos, k = 1) { let any = false; for (const b of this.beings) { if (b.giant || b.rung || b.hidden || b.file >= 0 || far(b.pos, pos) > 9 + 8 * k) continue; any = true; if (b.role === 'stalker') this._off(b, null, 90); else this._flee(b.group, pos, k); } return any; }

  // ---------------------------------------------------------------- who is here
  _people(player) {
    const p = player.pos, self = player.self, sees = (s) => s.veil < 0 || !self || self.sees(s.veil), open = this.first; this.first = false;
    for (const g of this.groups.values()) if (g !== undefined) { const lost = !sees(g.spec), d = Math.min(far(g.at, p), g.nigh ?? 1e9), out = g.giant ? d > GIANT[2] : d > reach(g.spec) * 1.2 + 20; if (lost || out) { for (const b of g.members) b.gone = !b.to || b.dist > 170; if (!g.members.length && !g.due) this.groups.delete(g.key); } else for (const b of g.members) b.gone = false; }
    // the great ones: at most two
    if (this.giants.length) { let n = 0; for (const g of this.groups.values()) if (g.giant) n += g.members.length + g.due; if (n < 2) for (const key of this.fields.around(p, GIANT[1])) { if (n >= 2) break; const id = `g${key}`; if (this.groups.has(id)) continue; const r = new Rng(hash4(this.world.seed, key, 0x61a, 1), 'g'); if (!r.chance(.9)) continue; const land = this._land(this.fields, key), s = land ? this.giants[r.weighted(this.giants.map((x) => x.bio ? x.bio[land] ?? .1 : 1))] : r.pick(this.giants), at = this._spot(this.fields, key, r, s, true); if (!at || !sees(s)) continue; const d = far(at, p); if (d < (open ? GIANT[0] * .8 : GIANT[0] * 1.6) || d > GIANT[1]) continue; n += this._gather(id, s, at, Math.min(2 - n, r.int(s.herd[0], s.herd[1])), r, true); } }
    let count = 0; const have = { grazer: 0, critter: 0, drifter: 0, stalker: 0 }; for (const g of this.groups.values()) { const n = g.members.length + g.due; count += n; if (g.spec.role in have) have[g.spec.role] += n; } if (this.walkers.length) for (const key of this.cells.around(p, FAR)) {
      if (count >= MAX - 1) break; if (this.groups.has(key)) continue; const r = new Rng(hash4(this.world.seed, key, 0xc311, 2), 'c'); const land = this._land(this.cells, key); if (!r.chance(clamp(.16 + .42 * this.world.life, .16, .52) * (HAUNT[land]?.all ?? 1))) continue;
      const list = this.walkers; let s = list[r.weighted(list.map((x) => ({ grazer: 1.3, critter: 1, drifter: .7, stalker: .45 }[x.role] * (x.veil >= 0 ? .8 : 1) * (land && x.bio ? x.bio[land] ?? .1 : 1) * (x.follows && this.leads.has(x.follows) ? .25 : 1))))], from = this._spot(this.cells, key, r, s); if (from && this.haunts) s = this.haunts.who(from, s, key); if (!from || !sees(s) || have[s.role] >= MOST[s.role]) continue; const q = this.haunts?.settle(from, s, key), at = q ? q.at : from;
      const d = far(at, p); if (d > reach(s) || d < (open ? 30 : NEAR) || (!open && d < 150 && this.fog < 1.5 && this._watched(at, player))) continue; { const n = this._gather(key, s, at, Math.min(r.int(s.herd[0], s.herd[1]), MAX - count, MOST[s.role] - have[s.role], s.role === 'critter' ? 6 : 7), r); if (q) { const g = this.groups.get(key); g.haunt = q.haunt; g.rim = q.rim; } count += n; have[s.role] += n; }
    }
    this._company(p, sees, count, have);
    if (this.flock && (!sees(this.flock.spec) || far(this.flock.pos, p) > 900)) this.flock.gone = true;
    if (!this.flock && this.birds.length) for (const key of this.fields.around(p, 700)) { const r = new Rng(hash4(this.world.seed, key, 0xb12d, 3), 'b'), s = r.pick(this.birds); if (!sees(s) || !r.chance(.7)) continue; const at = this._spot(this.fields, key, r, s); if (!at || far(at, p) > 760) continue; if (!grown(s)) break; this.flock = new Flock(this, s, at, r); break; }
    for (const s of this.swarms) s.gone = !sees(s.spec) || far(s.home, p) > (s.kind_ === 'patter' ? 210 : s.host || s.kind_ === 'choir' ? 1100 : 420); if (this.tiny.length) for (const key of this.meadows.around(p, 300)) { let up = 0; for (const s of this.swarms) if (s.kind_ !== 'tide' && s.kind_ !== 'patter' && s.kind_ !== 'choir' && !s.host) up++; if (up >= 2) break; if (this.swarms.some((s) => s.key === key)) continue; const r = new Rng(hash4(this.world.seed, key, 0x5a3, 6), 'w'), s = r.pick(this.tiny); if (!r.chance(.5) || !sees(s) || this.swarms.some((x) => x.spec === s && x.kind_ === 'spire')) continue; const at = this._spot(this.meadows, key, r, s); if (!at || far(at, p) > 330 || (!open && far(at, p) < 60)) continue; const w = new Swarm(this, s, at, r); w.key = key; this.swarms.push(w); }
    if (this.choir && sees(this.choir) && !this.swarms.some((s) => s.kind_ === 'choir')) for (const key of this.fields.around(p, 800)) { const r = new Rng(hash4(this.world.seed, key, 0xc401, 4), 'choir'), at = this._spot(this.fields, key, r, this.choir), d = at ? far(at, p) : 0; if (!at || d < 110 + this.choir.choir.tall || d > 820) continue; const w = new Swarm(this, this.choir, at, r); w.key = `h${key}`; this.swarms.push(w); break; }
    // the small ones that belong to a giant, round the nearest there is
    if (this.court && sees(this.court) && !this.swarms.some((s) => s.host)) { let h = this.above && !this.above.gone ? this.above : null; for (const b of this.beings) if (b.giant && !b.gone && !b.hidden && (!h || b.dist < h.dist)) h = b; if (h && h.dist < 900) { const w = new Swarm(this, this.court, h.pos, new Rng(hash2(this.court.seed, h.id), 'court'), h); w.key = 'court'; this.swarms.push(w); } }
    // patches of the ones that part round the feet, three at most. On the first world one, and not where somebody lands who has seen nothing yet
    const first = this.world.seed === 2907729923, start = this.start || (this.start = p.slice());
    if (this.feet.length) for (const key of this.lawns.around(p, 150)) { let n = 0; for (const s of this.swarms) if (s.kind_ === 'patter') n++; if (n >= (first ? 1 : 3)) break; const id = `f${key}`; if (this.swarms.some((s) => s.key === id)) continue; const r = new Rng(hash4(this.world.seed, key, 0xf007, 9), 'f'), s = r.pick(this.feet); if (!r.chance(.5) || !sees(s)) continue; const at = this._spot(this.lawns, key, r, s); if (!at || far(at, p) > 180 || (!open && far(at, p) < 45) || (first && far(at, start) < 90)) continue; const w = new Patter(this, s, at, r); w.key = id; this.swarms.push(w); break; }
    // one more in the sea, if there is any near: over water that is deep enough and not too deep
    if (this.tides.length && !this.swarms.some((s) => s.kind_ === 'tide')) for (const key of this.meadows.around(p, 330)) { const r = new Rng(hash4(this.world.seed, key, 0x71d, 8), 'tide'), s = r.pick(this.tides), T = this.terra; if (!r.chance(.75) || !sees(s)) continue; let at = null; for (let k = 0; k < 5 && !at; k++) { const d = this.meadows.center(key, r.next(), r.next(), [0, 0, 0]), w = T.sea - T.alt(d); if (w > .8 && w < 40) at = d.map((v) => v * (T.R + T.sea)); } if (!at || far(at, p) > 360) continue; const w = new Swarm(this, s, at, r); w.key = `t${key}`; this.swarms.push(w); break; }
    if (this.above && (!sees(this.above.spec) || far(this.above.pos, p) > 1300)) this.above.gone = true;
    if (!this.above && this.sky.length && this.now > this.aboveAt) for (const key of this.fields.around(p, 750)) { const r = new Rng(hash4(this.world.seed, key, 0xa10f, 5), 's'), s = r.pick(this.sky); if (!r.chance(.6)) continue; const at = this._spot(this.fields, key, r, s), d = at && far(at, p); if (!at || d < 220 || d > 900) continue; if (!grown(s)) break; this.above = new Aloft(this, s, at, r); break; }
  }
  _watched(at) { return this._seen(at, .35); }
  // is this place in what the eye sees? least: how far to the side still counts (.55: a little more than the picture shows)
  _seen(at, least = .55) { const f = this.fw, E = this.eye; if (!f) return false; const x = at[0] - E[0], y = at[1] - E[1], z = at[2] - E[2], d = Math.hypot(x, y, z) || 1; return (x * f[0] + y * f[1] + z * f[2]) / d > least; }
  _spot(cells, key, r, s, giant = false) {                     // a place in the cell that suits it, or null
    const T = this.terra, air = s.medium === 'air';
    for (let k = 0; k < 3; k++) { const d = cells.center(key, r.range(.12, .88), r.range(.12, .88), [0, 0, 0]), a = T.alt(d), under = T.sea !== null ? T.sea - a : -1; if (!air && under > (giant ? s.size * .22 : 0)) continue; const q = [d[0], d[1], d[2]].map((v) => v * (T.R + (air ? Math.max(a, T.sea ?? a) : a))); if (!air) { const n = T.ground(q).normal; if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < (giant ? .86 : .8)) continue; } return q; }
    return null;
  }
  // small ones that go wherever a herd goes come with it: a group of them to each herd that is near enough to see them by, and gone when it is gone
  _company(p, sees, count, have) {
    if (this.mates.length) for (const o of [...this.groups.values()]) { if (!o?.members?.length || o.mate) continue; for (const s of this.mates) { if (s.follows !== o.spec.id || !sees(s) || count >= MAX - 1 || have[s.role] >= MOST[s.role]) continue; const id = `m${o.giant ? 7 : ''}${String(o.key).replace(/\D/g, '')}`; if (this.groups.has(id)) continue; const b = o.members[0]; if (far(b.pos, p) > reach(s) * .9) continue;
      const r = new Rng(hash4(this.world.seed, Math.floor(o.home[0]) ^ Math.floor(o.home[2]), 0x3a7e, 3), 'm'); onGround(this.terra, b.pos, bearing(norm(b.pos), r.range(0, TAU)), b.creature.radius + s.size * 2 + 3, 0, W); if (this.terra.sea !== null && this.terra.depth(W) > .05) continue; const n = this._gather(id, s, [W[0], W[1], W[2]], Math.min(r.int(s.herd[0], s.herd[1]), MAX - count, MOST[s.role] - have[s.role], 6), r), g = this.groups.get(id); if (g) { g.mate = true; g.lead = o; } count += n; have[s.role] += n; } }
  }
  _gather(key, spec, at, count, r, giant = false) {
    const g = { key, spec, giant, at: at.slice(), home: at.slice(), goal: at.slice(), members: [], due: count, fear: 0, from: [0, 0, 0], calm: 0, next: 0, water: null, r, mood: 'down', moodAt: 0, until: 0, rest: -1, fill: 0, grace: 0, nigh: far(at, this.last || at), other: null, sinkAt: 0, turn: 0, way: WAYS[hash2(spec.seed, 0x3a7) % WAYS.length], trek: 0, bed: null, along: null, wave: 0, haunt: null, rim: null }, up = norm(at), wide = spec.size * (spec.role === 'critter' ? 6 : giant ? 2.2 : 3.2) + 2, need = needOf(spec);
    for (let i = 0; i < count; i++) this.queue.push(Object.assign(() => {
      g.due--; if (this.groups.get(key) !== g) return; const rs = new Rng(hash2(spec.seed, hash2(typeof key === 'number' ? key | 0 : parseInt(key.slice(1), 10) | 0, i)), 'one'), young = i > 1 && rs.chance(.3), scale = young ? rs.range(.45, .65) : rs.range(.86, 1.14), c = makeCreature(spec, this.world, { scale, phase: rs.range(0, TAU), tint: rs.range(-1, 1) }), hover = spec.medium === 'air' ? 8.6 + spec.size * .45 + (i % 3) * 1.6 : null;
      const p = i || !giant ? onGround(this.terra, at, bearing(up, i * 2.4 + rs.range(0, .8)), i ? wide * Math.sqrt(i) * rs.range(.6, 1.1) : 0, 0, [0, 0, 0], hover === null) : at; if (g.haunt === 'brink' && this.haunts.deep(p) > spec.size * .3) onGround(this.terra, at, up, 0, 0, p); const m = new Mover(this.stage, this.terra, c, p, bearing(up, rs.range(0, TAU)), { hover, quick: spec.role === 'critter' ? 2.6 : 1 }), id = hash2(rs.seed, i + 1), rung = this.known.includes(id);
      const b = { id, spec, role: spec.role, need, creature: c, body: m, pos: m.pos, facing: m.f, up: m.up, group: g, n: this.beings.length * 7 + i, i, giant, hover, r: rs, state: 'idle', until: 0, think: rs.range(0, .3), dist: far(p, this.last || p), wait: 0, dissolve: 0, gone: false, hidden: false, calm: 0, rung, met: false, height: c.height, goal: null, dir: [0, 0, 0], bored: 0, turn: rs.sign(), go: 0, offset: bearing(up, rs.range(0, TAU)), spread: wide * Math.sqrt(i + .3) * rs.range(.7, 1.3),
        wary: 0, mind: 0, nerve: 0, late: 0, lit: 0, glow: 0, fast: 0, short: 0, grace: 0, to: null, there: false, waits: false, best: 0, bestAt: 0, pause: 0, dash: 0, veer: 0, dip: 0, stay: 0, low: spec.medium === 'air' ? clamp(spec.size * .55, c.radius + .6, 3.1) : 0, hid: 0, since: 0, said: 0, back: 0, lamp: null, air: 0, feet: null, file: -1, asleep: false, young, ahead: null, play: 0 };
      // what asks something of you carries a light of that colour, to be seen from far enough away to turn round
      if (b.low) { const h = b.lamp = halo(spec.colors.glow, 0, spec.size * .75, { fogged: .5 }); h.visible = false; c.root.add(h); }
      if (need) { const col = TINT[need.tone], h = b.lamp = halo(col, 0, giant ? spec.size * .17 : .5 + spec.size * .12, { fogged: giant ? .45 : .6 }); c.root.add(h); } if (giant) b.feet = Array.from({ length: 4 }, () => [0, 0, 0]);
      c.fade = 0; this.beings.push(b); g.members.push(b);
    }, { spec }));
    this.groups.set(key, g); return count;
  }
  _remove(b, i) { this.beings.splice(i, 1); const g = b.group; g.members.splice(g.members.indexOf(b), 1); if (!g.members.length && !g.due) this.groups.delete(g.key); if (this.hunt === b) this.hunt = null; if (b.lamp) { b.creature.root.remove(b.lamp); b.lamp.material.dispose(); } b.body.dispose(); }

  // ---------------------------------------------------------------- one being, one moment
  _set(b, state, s) { b.state = state; b.until = this.t + s; }
  _flee(g, from, k = 1) {
    if (g.giant || !from) return; const t = this.t, fresh = g.fear < t, role = g.spec.role; g.fear = t + (role === 'critter' ? 2 : 3 + 3 * k); g.fill = .4; if (g.mood !== 'down') { g.mood = 'down'; g.moodAt = t; } g.rest = g.r.range(5, 8); for (let i = 0; i < 3; i++) g.from[i] = from[i]; if (!fresh) return; let any = false;
    for (const b of g.members) {
      if (b.rung || b.to || b.file >= 0 || b.state === 'charmed') continue; any = true; const c = b.creature; b.nerve = .4; b.dip = 0; b.think = b.r.range(0, .35) * (role === 'critter' ? .4 : 1); if (c.hugs && c.runSpeed < 1.6) { this._set(b, 'shut', b.r.range(8, 12)); continue; }      // what cannot run closes up
      b.fast = role === 'critter' ? Math.max(6.6, this.step * 1.3 + 1.2) : b.hover !== null ? 3.2 : c.hugs ? clamp(c.runSpeed * 1.4, 2.6, 5) : clamp(c.runSpeed * 1.7, 6.2, 8.6); this._set(b, 'flee', role === 'critter' ? b.r.range(1.5, 2.6) : b.r.range(4, 7));
    } if (any) this.bus?.emit('startle', { spec: g.spec, pos: g.at, dist: this.last ? far(g.at, this.last) : 30 }); if (this.flock) this.flock.scare(g.at, 90); for (const s of this.swarms) s.scare(g.at, 20);
  }
  _live(b, dt, t, player) {
    const c = b.creature, m = b.body, s = b.spec, near = b.dist < Math.max(55, b.height * 9);
    b.dissolve = clamp(b.dissolve + (b.gone || b.hidden ? -dt * .7 : dt * .45), 0, 1); c.fade = b.dissolve; c.near(near); c.shadow(b.dist < 62 + b.height); b.glow += (b.lit - b.glow) * Math.min(1, dt * 2.4); c.light = lerp(.5, 1.1, this.night) + b.glow; c.wavelit += ((b.wavelit || 0) * clamp(this.night * 1.6 + .25, 0, 1) - c.wavelit) * Math.min(1, dt * 4); c.root.visible = b.dissolve > 0; if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 0.8); c.flash = (b.flash || 0) ** 2;
    if (b.lamp && b.low) { const e = b.dip ? t - b.dip : 1e9, p = e < SIGN + SINK ? smooth(0, 3, e) * (.75 + .3 * Math.sin(e * 2.1)) : e < SIGN + SINK + b.stay ? .35 : 0, u = b.lamp.material.uniforms.uPower; u.value += (p * b.dissolve - u.value) * Math.min(1, dt * 2); b.lamp.visible = u.value > .01; }
    else if (b.lamp) { const L = b.lamp, k = 1 / c.scale; c.head(V); L.position.set(V[0] * k, V[1] * k + (b.giant ? s.size * .03 : .05), V[2] * k); L.material.uniforms.uPower.value = b.dissolve * (b.giant ? .42 + .34 * this.night : .75 + .25 * this.night) * (b.rung ? .4 : 1) * (.85 + .15 * Math.sin(t * .9 + b.i)) * (1 + b.glow); }
    if (!b.met && b.dist < Math.max(13, c.radius * 2.4) && b.dissolve > .8 && !b.hidden) { b.met = true; this.bus?.emit('creature-near', { being: b, spec: s, dist: b.dist }); }
    if (b.hidden) { b.group.nigh = b.dist; for (let i = 0; i < 3; i++) b.group.at[i] = b.pos[i]; if (b.dissolve <= 0) { m.put(b.group.home); if (t > b.back && far(b.pos, player.pos) > 70 && !this._seen(b.pos, .35)) { b.hidden = false; this._set(b, 'idle', 5); } } return; }
    if (b === this.hunt) return this._stalk(b, dt, t, player);
    if (!b.giant && b.group.members[0] === b) { this._centre(b.group); if (b.role === 'grazer') this._tend(b.group, dt, t, player); else if (b.role === 'drifter') this._sinks(b.group, t); }
    if (b.role === 'critter') this._nerves(b, dt, player); else if (b.hover !== null) this._height(b, dt, t); else if (b.role === 'grazer') { const g = b.group; b.mind = b.rung || b.to || b.asleep ? 0 : g.mood === 'look' && !g.other ? .3 + .7 * g.fill : g.mood === 'rise' ? .16 + .5 * g.fill : .6 * g.fill; if (g.mood !== 'down') c.w.graze *= Math.exp(-dt * 2.6); }
    b.wary += ((b.state === 'flee' ? 1 : b.mind) - b.wary) * Math.min(1, dt * 7);
    b.think -= dt; if (b.think <= 0) { b.think = b.state === 'come' || b.state === 'feet' || b.file >= 0 ? .07 : .2 + b.r.next() * .08; if (b.giant) this._great(b, t, player); else this._mind(b, t, player); }
    m.drive(dt, b.go, b.go > 0 || b.face ? b.dir : null, b.giant ? .12 : b.role === 'critter' ? 7 : b.state === 'flee' || b.state === 'off' ? 3.6 : 1.7); m.move(dt, t); if (b.giant) this._feet(b, t, player);
    if (b.there && b.to && b.dist < 90 && this.pools) { this.pools.lay(2, b.to, 2.6, .35); this.pools.light(2, s.colors.glow, .8 + .2 * Math.sin(t * 2.2), .5 + .5 * Math.sin(t * 1.1)); }
  }
  _centre(g) { let n = 0, d = 1e9; V[0] = V[1] = V[2] = 0; for (const o of g.members) { if (o.dist < d) d = o.dist; if (o.to) continue; for (let i = 0; i < 3; i++) V[i] += o.pos[i]; n++; } g.nigh = d; if (n) for (let i = 0; i < 3; i++) g.at[i] = V[i] / n; }
  _toward(b, p, sign = 1) { for (let i = 0; i < 3; i++) b.dir[i] = (p[i] - b.pos[i]) * sign; flat(b.dir, b.up); }
  _turn(b, a) { const u = b.up, d = b.dir, k = Math.cos(a), s = Math.sin(a), x = u[1] * d[2] - u[2] * d[1], y = u[2] * d[0] - u[0] * d[2], z = u[0] * d[1] - u[1] * d[0]; d[0] = d[0] * k + x * s; d[1] = d[1] * k + y * s; d[2] = d[2] * k + z * s; }
  _over(b, p) { let l = 0; for (let i = 0; i < 3; i++) l += (p[i] - b.pos[i]) * b.up[i]; const d = far(p, b.pos); return Math.sqrt(Math.max(0, d * d - l * l)); }      // how far along the ground
  // water, cliffs and each other: bend the way before walking into them. Returns false if there is no way.
  _clear(b, reach, ways = 5, wade = .3) {
    const T = this.terra, hip = b.creature.plan.hip * b.creature.scale; if (b.hover === null) for (let k = 0; k < ways; k++) {
      const a = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .7 * b.turn, cs = Math.cos(a), sn = Math.sin(a), u = b.up, d = b.dir, cx = u[1] * d[2] - u[2] * d[1], cy = u[2] * d[0] - u[0] * d[2], cz = u[0] * d[1] - u[1] * d[0]; V[0] = d[0] * cs + cx * sn; V[1] = d[1] * cs + cy * sn; V[2] = d[2] * cs + cz * sn;
      let l = 0; for (let i = 0; i < 3; i++) { W[i] = b.pos[i] + V[i] * reach; l += W[i] * W[i]; } l = Math.sqrt(l); for (let i = 0; i < 3; i++) W[i] /= l; const al = T.alt(W), rise = Math.abs(al - b.body.alt) / reach, deep = T.sea !== null ? T.sea - al : -1; if (deep < hip * (b.giant ? .5 : b.group.haunt === 'brink' ? Math.max(wade, .8) : wade) && rise < (b.giant ? .55 : .75)) { for (let i = 0; i < 3; i++) b.dir[i] = V[i]; if (k > 2) b.turn = -b.turn; break; } if (k === ways - 1) { b.go = 0; return false; }
    }
    for (const o of b.group.members) { if (o === b) continue; const d = far(o.pos, b.pos), r = (o.creature.radius + b.creature.radius) * .8; if (d < r && d > .01) for (let i = 0; i < 3; i++) b.dir[i] += (b.pos[i] - o.pos[i]) / d * (1.2 - d / r); } flat(b.dir, b.up); return true;
  }
  _mind(b, t, player) {
    const g = b.group, c = b.creature, m = b.body, P = player.pos, d = b.dist, r = b.r; b.face = false; b.go = 0; b.lit = b.wavelit = 0; this.pose = 'stand'; this.alert = 0; this.gaze = null; if (g.members[0] === b && t > g.next) this._wander(g, t);
    if (this.heed === b && t < this.heedT) { this.gaze = P; this._toward(b, P); b.face = d > 1.4; b.lit = .5; }
    else if (t < b.short) this._unmoved(b, t, P);
    else if (b.state === 'flee') this._away(b, t, P);
    else if (b.state === 'off') { for (let i = 0; i < 3; i++) b.dir[i] = b.offset[i]; flat(b.dir, b.up); b.go = b.fast; this._clear(b, 5); if (t > b.until) this._vanish(b, b.back); }
    else if (b.state === 'shut') { this.pose = 'sleep'; if (t > b.until) this._set(b, 'idle', 2); }
    else if (b.to) this._guide(b, t, P);
    else if (b.state === 'charmed') this._friend(b, t, P);
    else if (b.state === 'watch') { const Q = t < this.aweT ? this.awe : P; this.pose = 'listen'; this.alert = .9; this.gaze = Q; this._toward(b, Q); b.face = true; if (t > b.until) this._set(b, 'idle', 1); }
    else if (b.role === 'critter') this._small(b, t, P); else if (b.role === 'drifter') this._float(b, t, P); else if (b.role === 'stalker') this._lurk(b, t, P); else this._graze(b, t, P);
    m.gaze(this.gaze); c.want.state = this.pose; c.want.alert = this.alert; void r;
  }
  _unmoved(b, t, P) { const k = b.short - t; if (k > .9) { this.gaze = P; this.alert = .2; b.lit = -.35; this._toward(b, P); b.face = !b.giant && k > 3; } else this.pose = 'shake'; }
  _away(b, t, P) {
    const g = b.group, small = b.role === 'critter'; if (t > b.until && (small || t > g.fear)) { this._set(b, 'watch', small ? b.r.range(1.2, 2.6) : b.r.range(2.5, 5)); this.pose = 'listen'; this.gaze = P; return; }
    this._toward(b, b.dist < 70 ? P : g.from, -1); const a = b.turn * .35 * Math.sin(t * 1.7 + b.i); for (let i = 0; i < 3; i++) b.dir[i] += b.offset[i] * a; flat(b.dir, b.up); b.go = b.fast; this._clear(b, 4 + b.go * .4, 7); this.alert = .7;
  }
  // what it does when it is by itself
  _life(b, t) {
    const g = b.group, s = b.spec, c = b.creature, r = b.r, walk = c.walkSpeed; this._ripple(b, g, t); if (g.trek && this._trek(b, g, t)) return; if (b.young && this._romp(b, g, t)) return;
    if (b.state === 'walk') { if (g.water && g.along) onGround(this.terra, g.goal, g.along, (b.i - (g.members.length - 1) / 2) * (c.radius * 2.1 + .5), 0, W); else onGround(this.terra, g.goal, b.offset, b.spread, 0, W); const w = this._over(b, W); if (w < 2 + c.radius || t > b.until) this._set(b, 'graze', r.range(6, 22)); else { this._toward(b, W); b.go = walk * clamp(w / 8, .6, 1.15); if (!this._clear(b, 3 + c.length)) this._set(b, 'graze', 6); } }
    else if (b.state === 'graze') { const drinks = g.water && far(g.water, b.pos) < 5 + c.length + (g.along ? g.members.length * (c.radius + .3) : 0); this.pose = drinks ? 'drink' : b.hover === null ? 'graze' : 'stand'; if (drinks && g.brink) { for (let i = 0; i < 3; i++) b.dir[i] = g.brink[i]; flat(b.dir, b.up); b.face = true; } if (t > b.until) r.chance(.25) ? this._set(b, 'idle', r.range(2, 7)) : this._set(b, 'walk', 30); }
    else if (t > b.until) { const k = r.next(); if (k < .12) this._set(b, 'shake', 1.1); else if (k < .5) this._set(b, 'graze', r.range(8, 26)); else this._set(b, 'walk', 30); }
    if (b.state === 'shake') this.pose = 'shake'; void s;
  }
  // on the way somewhere together: the first goes ahead, each of the others keeps its place behind the one before it (file) or to the side of it (wedge)
  _trek(b, g, t) {
    const M = g.members, k = M.indexOf(b), lead = M[0], c = b.creature, gap = c.radius * 1.5 + b.spec.size * .55 + .6; if (t > g.trek || lead.state === 'flee' || lead.to || lead.rung) { g.trek = 0; return false; }
    if (k === 0) { this._toward(b, g.goal); const w = this._over(b, g.goal), last = this._before(M, M.length), lag = far(last.pos, b.pos) > gap * M.length * 1.7 + 4; if (w < 2.5 + c.radius) { g.trek = 0; for (const o of M) if (o.state !== 'flee') this._set(o, 'walk', 24); return false; } b.go = c.walkSpeed * (lag ? .35 : clamp(w / 6, .6, 1.05)); if (!this._clear(b, 3 + c.length)) g.trek = 0; return true; }
    const wedge = g.way === 'wedge', q = wedge ? this._before(M, Math.max(1, k - 1)) : this._before(M, k), f = q.facing, u = q.up, s = wedge ? (k % 2 ? 1 : -1) * gap * .8 : Math.sin(k * 1.9) * .3; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, l = (i + 2) % 3; W[i] = q.pos[i] - f[i] * gap + (u[j] * f[l] - u[l] * f[j]) * s; }
    const w = this._over(b, W); if (w < .4) { for (let i = 0; i < 3; i++) b.dir[i] = f[i]; b.face = true; b.go = 0; return true; } this._toward(b, W); b.go = Math.min(c.walkSpeed * 2.1, q.body.v * .9 + w * .45); this._clear(b, 2 + c.length * .6); return true;
  }
  _before(M, k) { while (--k > 0 && (M[k].asleep || M[k].to)); return M[Math.max(0, k)]; }
  // a young one runs a few rounds about somebody grown, and is still again
  _romp(b, g, t) {
    if (t > b.play + 5) { if (b.state === 'walk' || b.r.next() > .02) return false; b.play = t; b.ahead = g.members.find((o) => !o.young && !o.asleep) || null; } if (!b.ahead || b.ahead.gone) return false; const a = b.ahead, c = b.creature, k = (t - b.play) * 1.3 * b.turn + b.i; bearing(b.up, k, V); for (let i = 0; i < 3; i++) W[i] = a.pos[i] + V[i] * (a.creature.radius * 1.3 + c.radius + 1); this._toward(b, W); b.go = clamp(c.runSpeed * .75, .8, 4.2); this._clear(b, 2); return true;
  }
  // now and then, in the dusk and the dark, a light goes through them from one to the next
  _ripple(b, g, t) { if (g.members.length < 2 || !(this.dusk || this.night > .4)) return; if (g.members[0] === b && t > g.wave) g.wave = t + g.r.range(14, 34); const e = t - g.wave + 14 - (b.asleep ? b.i * .55 : far(b.pos, g.members[0].pos) * .12); if (e > 0 && e < 1.6) b.lit = b.wavelit = .85 * Math.sin(e / 1.6 * Math.PI); }
  // a ring to lie down in, each looking out
  _bed(b, g, t) {
    const n = g.members.length; if (n < 3 || g.spec.role !== 'grazer') return; if (!g.bed) { g.bed = [0, 0, 0]; onGround(this.terra, g.at, b.up, 0, 0, g.bed); g.bedAt = t; } const c = b.creature, a = b.i / n * TAU, R = Math.max(c.radius * 1.3 + .8, n * (c.radius * 1.1 + .35) / Math.PI); bearing(norm(g.bed), a, V); onGround(this.terra, g.bed, V, R, 0, W); const w = this._over(b, W);
    if (w > .9 && t < g.bedAt + 45 && !(this.terra.sea !== null && this.terra.depth(W) > .1)) { this._toward(b, W); b.go = c.walkSpeed * clamp(w * .5, .4, 1); this.pose = 'stand'; this._clear(b, 1 + c.length * .5); } else if (t < g.bedAt + 60) { for (let i = 0; i < 3; i++) b.dir[i] = V[i]; flat(b.dir, b.up); b.face = true; }
  }
  // the biome in the middle of a cell, or null where animals have no biomes: it says how lively a place is and who of them is likely there
  _land(cells, key) { if (!this.homes) return null; const d = cells.center(key, .5, .5, W); return biomeAt(this.terra, d[0], d[1], d[2], HERE).bio; }
  _wander(g, t) {                                              // where the group drifts to next: near home, or down to water at dusk
    const r = g.r, up = norm(g.at), T = this.terra; g.next = t + r.range(25, 70); g.water = g.along = g.brink = null; const dark = this.dusk || this.night > .4; if (!dark) g.meet = 0;
    // a herd that comes to stand about one plant when it gets dark, and lies down there
    if (g.spec.gathers && dark && !g.meet && this.planet?.find) { const q = this.planet.find(g.at, 300, (s) => s.id === g.spec.gathers); g.meet = t + 40; if (q) { onGround(T, q.pos, norm(g.at.map((v, i) => v - q.pos[i])), 3 + q.spec.size * .2 + g.spec.size, 0, W); if (T.sea === null || T.depth(W) < .05) { for (let i = 0; i < 3; i++) g.goal[i] = W[i]; g.bed = null; g.meet = t + 30 + q.d * 1.6; g.next = g.meet; if (q.d > 16) g.trek = g.meet; for (const o of g.members) if (o.state === 'graze' || o.state === 'idle') this._set(o, 'walk', 60); return; } } }
    if (g.bed) { onGround(T, g.bed, bearing(up, r.range(0, TAU)), r.range(5, 13), 0, W); if (T.sea === null || T.depth(W) < .05) for (let i = 0; i < 3; i++) g.goal[i] = W[i]; return; } const herd = g.spec.role === 'grazer' && g.members.length > 2, off = () => { if (herd && g.way !== 'loose' && far(g.goal, g.members[0].pos) > 16) g.trek = t + 70; }; 
    // those of the rim come to it in the dusk and stay for the night, to graze along it; those of the water's edge wade
    if (g.rim && (this.dusk || this.night > .4)) { onGround(T, g.rim, bearing(up, r.range(0, TAU)), r.range(1, 12), 0, W); if (T.sea === null || T.depth(W) < .05) { for (let i = 0; i < 3; i++) g.goal[i] = W[i]; off(); return; } }
    if (g.haunt === 'brink') for (let k = 0; k < 12; k++) { if (this.haunts.shallow(g.home, bearing(up, r.range(0, TAU)), r.range(6, 46), g.spec.size * r.range(.04, .2), W)) { for (let i = 0; i < 3; i++) g.goal[i] = W[i]; g.water = g.goal.slice(); return; } }
    // small ones that go where a herd goes
    if (g.spec.follows) { let to = g.lead?.members[0] || null, d = to ? far(to.pos, g.members[0].pos) : 420; if (!to) for (const o of this.groups.values()) if (o?.spec?.id === g.spec.follows && o.members.length) { const e = far(o.members[0].pos, g.members[0].pos); if (e < d) { d = e; to = o.members[0]; } } if (to) { g.next = t + r.range(5, 11); onGround(T, to.pos, bearing(up, r.range(0, TAU)), to.creature.radius + r.range(1, 5), 0, W); if (T.sea === null || T.depth(W) < .05) { for (let i = 0; i < 3; i++) g.goal[i] = W[i]; if (d > 12) for (const o of g.members) if (o.state === 'graze' || o.state === 'idle') this._set(o, 'walk', 24); return; } } }
    const thirsty = T.sea !== null && g.spec.medium === 'ground' && (this.dusk ? r.chance(.8) : r.chance(.2));
    if (thirsty) for (let k = 0; k < 10; k++) { const d = bearing(up, k * 2.4), step = 18 + k * 9; onGround(T, g.at, d, step, 0, W); if (T.depth(W) > .1) { let a = step - 18, b = step; for (let j = 0; j < 5; j++) { const q = (a + b) / 2; onGround(T, g.at, d, q, 0, W); T.depth(W) > .05 ? b = q : a = q; } onGround(T, g.at, d, Math.max(0, a - g.spec.size * .5), 0, g.goal); g.water = g.goal.slice(); if (herd) { const w = norm(g.goal); g.brink = d.slice(); g.along = [w[1] * d[2] - w[2] * d[1], w[2] * d[0] - w[0] * d[2], w[0] * d[1] - w[1] * d[0]]; } off(); return; } }
    // along the path of the herds, where one passes near home: that is how it was trodden
    if (herd && this.homes && PATHS[biomeAt(T, g.home[0], g.home[1], g.home[2], HERE).bio] && r.chance(.6)) { const q = wayNear(T, g.home[0], g.home[1], g.home[2]); if (q) for (let k = 0; k < 4; k++) { const u = r.range(0, .5); for (let i = 0; i < 3; i++) V[i] = q[0][i] + (q[1][i] - q[0][i]) * u; if (far(V, g.home) > 90) continue; const l = (T.R + T.alt(norm(V))) / Math.hypot(V[0], V[1], V[2]); for (let i = 0; i < 3; i++) W[i] = V[i] * l; if (T.sea !== null && T.depth(W) > .05) continue; for (let i = 0; i < 3; i++) g.goal[i] = W[i]; off(); return; } }
    for (let k = 0; k < 6; k++) { onGround(T, g.home, bearing(up, r.range(0, TAU)), r.range(4, g.spec.role === 'critter' ? 26 : 62), 0, W); if (g.spec.medium === 'air' || T.sea === null || T.depth(W) < .05) { for (let i = 0; i < 3; i++) g.goal[i] = W[i]; off(); return; } }
  }

  // ---------------------------------------------------------------- a herd that looks up
  _tend(g, dt, t, player) {
    const S = TEMPER[g.spec.temper], range = 44 + g.spec.size * 3, near = g.nigh, r = g.r, sp = this.step; if (t < g.fear) return; if (near > range + 10 || this.aboard || t < g.calm) { if (g.mood !== 'down') { g.mood = 'down'; g.moodAt = t; } g.fill = Math.max(0, g.fill - dt * .12); if (near > range + 10) g.rest = -1; return; }
    if (g.rest < 0) g.rest = r.range(1, 2.4); let know = 0; for (const b of g.members) if (b.rung) know++; const soft = this.soft * (1 - .6 * know / Math.max(1, g.members.length)), close = near / range, run = this.moving && sp > 4.6;      // it first looks up as you come into sight: that far off, it is a lesson and not a loss
    if (g.mood === 'down') { g.fill = clamp(g.fill + dt * (run ? .26 * soft * (1.1 - close) : -.15), 0, 1); g.rest -= dt * (run ? 2.6 : 1); if (g.rest <= 0) this._mood(g, 'rise', t); }
    else if (g.mood === 'rise') { if (t > g.moodAt + BEAT) { this._mood(g, 'look', t); g.until = t + r.range(S[2], S[3]) * (this.sit ? .6 : 1); g.grace = 0; if (!g.other) this.bus?.emit('creature-watch', { being: this._first(g), pos: g.at, dist: near }); } }
    else {
      let first = true; if (!run && near > 26) for (const o of this.groups.values()) if (o && o !== g && o.spec.role === 'grazer' && o.members.length && o.nigh < near) { first = false; break; }      // of two herds in sight only the nearer one takes fright at somebody who walks: each looks up in its own time, and nobody can go by both
      if (this.moving && !g.other && first) { g.grace += dt; if (g.grace > GRACE) { g.fill += dt * S[4] * soft * Math.pow(sp / 3.7, .8) * lerp(1.05, .4, clamp(close, 0, 1)); g.until = Math.max(g.until, t + 1.1); } } else { g.grace = 0; g.fill = Math.max(0, g.fill - dt * .2); }
      if (t > g.until) { this._mood(g, 'down', t); g.rest = r.range(S[0], S[1]); }
    }
    if (g.fill >= 1) this._flee(g, player.pos, .8);
  }
  _mood(g, mood, t) {
    g.mood = mood; if (mood !== 'look') { g.moodAt = t; for (const b of g.members) { b.late = clamp((b.dist - g.nigh) / 14, 0, 1) * .6 + (b.i * .37 % 1) * .16; b.think = Math.min(b.think, b.late + .01); } }
    if (mood === 'rise') { g.other = null; const H = this.hunt; if (H && far(H.pos, g.at) < 48 && H.dist < 40) g.other = H; }      // sometimes it is not you they look at
  }
  _first(g) { let q = g.members[0]; for (const b of g.members) if (!b.asleep && (q.asleep || b.dist < q.dist)) q = b; return q; }
  // by day it stands among the plants like one of them. In the dark it goes about; and by day it goes a little way off, all of them do, when somebody walks right up to it
  _rooted(b, t, P) {
    const g = b.group, c = b.creature; if (this.night > .5) return false; if (this.moving && b.dist < 5 + b.height * 1.1 && t > (g.up || 0)) g.up = t + b.r.range(9, 16); if (t < g.up - b.i * .7) { this._toward(b, P, -1); b.go = c.walkSpeed * 1.2; b.lit = .5; this._clear(b, 3 + c.length); } else { this.pose = 'stand'; b.go = 0; } return true;
  }
  _graze(b, t, P) {
    if (b.spec.rooted && !b.rung && this._rooted(b, t, P)) return; const g = b.group, s = b.spec, c = b.creature, awake = (this.night > .55) === !!s.night || s.veil >= 0, late = t < g.moodAt + b.late, up = g.mood === 'down' ? late && g.moodAt > 0 : !late, close = c.radius * 1.2 + 3;
    b.asleep = !awake && b !== g.members[0] && b.i % 4 > 0 && g.fill < .55 && !(t < g.meet && far(b.pos, g.goal) > 9 + s.size * 2); if (b.asleep) { this.pose = 'sleep'; this._bed(b, g, t); this._ripple(b, g, t); return; } if (awake) g.bed = null;
    if (b.rung) { if (b.dist < 14) this.gaze = P; if (b.dist > 9) this._life(b, t); return; }
    if (up) { const p = g.other ? g.other.pos : P, h = b.dist * .55 + b.height; for (let i = 0; i < 3; i++) this._high[i] = p[i] + b.up[i] * h; this.gaze = this._high; this.alert = 1; this.pose = g.mood === 'look' ? 'display' : 'listen'; this._toward(b, p);      // heads right up, higher than there is any need for: it has to be seen from far away
      b.face = t > g.moodAt + b.late + .35; b.lit = .8; return; }
    // somebody who has sat there for a while is worth a look from close by
    if (s.temper === 'curious' && this.quiet > 5 && b.i < 2 && b.dist < 45 && t > g.calm) { if (b.dist > close + b.i * 2) { this._toward(b, P); b.go = clamp(c.walkSpeed * 1.2, .5, 1.8); this._clear(b, 3); if (b.dist < 12) this.gaze = P; } else this.pose = 'graze'; return; }
    if (g.nigh > (g.trek || g.water ? 12 + s.size * 2 : 44 + s.size * 3)) return this._life(b, t);      // on the way to water, or at it, they let somebody stand and look
    // near you they eat, and drift as they eat: the heads are down, plainly
    this._ripple(b, g, t);
    this.pose = g.water && far(g.water, b.pos) < 5 + c.length ? 'drink' : 'graze'; if (Math.sin(t * .23 + b.i * 2.1) > .2 && this.pose === 'graze') { onGround(this.terra, g.goal, b.offset, b.spread, 0, W); if (this._over(b, W) > 3 + c.radius) { this._toward(b, W); b.go = c.walkSpeed * .4; this._clear(b, 2 + c.length); } }
  }

  // ---------------------------------------------------------------- the small quick ones
  _nerves(b, dt) {
    if (b.rung || b.file >= 0 || this.aboard) { b.mind = 0; return; } const d = b.dist, sp = this.step, feet = b.state === 'feet' || b.state === 'come';
    if (this.moving && d < 16 && b.state !== 'flee') b.nerve += dt * clamp((16 - d) / 8, 0, 1) * Math.pow(sp / 3.7, 1.2) * 1.7 * this.soft * (this.follow ? .1 : 1) * (feet && sp < 2 ? .25 : 1); else b.nerve = Math.max(0, b.nerve - dt * .55);
    b.mind = clamp(b.nerve, 0, 1); if (b.nerve >= 1 && b.state !== 'flee') { b.nerve = .5; b.bored = Math.min(b.bored, this.t + 2); b.group.fear = 0; this._flee(b.group, this.last, 1); }
  }
  _small(b, t, P) {
    const c = b.creature, r = b.r, d = b.dist, at = 1.1 + c.radius, still = this.quiet > (this.sit ? 1.2 : 2.6) && b.file < 0, will = still && t > b.bored && d < 54;
    if (this._train(b, P)) return;
    if (b.state !== 'come' && b.state !== 'feet') { if (will && this._next(b)) { this._set(b, 'come', 90); b.pause = t + r.range(.3, 1); b.dash = 0; } else { if (d < 13 && !b.rung) { this.gaze = P; this.pose = 'listen'; this.alert = .5; } else this._life(b, t); return; } }
    this.gaze = P; this._toward(b, P);
    if (b.state === 'feet') {
      if (d > at + 1.6) { if (will) { this._set(b, 'come', 60); b.pause = t + .4; } else this._set(b, 'watch', 2.5); return; } if (t > b.until) { b.bored = t + r.range(40, 80); this._set(b, 'flee', 1.4); b.fast = 5; return; }
      if (t < b.dash) { this._turn(b, b.veer); b.go = 1.9; return; } b.face = true; this.pose = b.pose || 'stand'; if (t > b.pause) { b.pause = t + r.range(1.6, 3.4); const k = r.next(); b.pose = k < .4 ? 'graze' : k < .7 ? 'listen' : 'kneel'; if (k > .55) { b.dash = t + .42; b.veer = r.sign() * 1.45; } } return;
    }
    if (!will || t > b.until) { this._set(b, 'watch', 2); return; } if (d < at + .35) { this._set(b, 'feet', r.range(55, 90)); b.pause = t + 2; b.pose = 'listen'; return; }
    if (t < b.pause) { b.face = true; this.pose = 'listen'; this.alert = .5; return; }                                       // it stops, and looks
    if (!b.dash) { const l = Math.min(d - at + .1, d > 28 ? r.range(6, 10) : r.range(2.8, 6)); b.dash = t + l / 4.6 + .16; b.veer = d > 9 ? r.range(-.5, .5) : 0; }
    if (t > b.dash) { b.dash = 0; b.pause = t + r.range(.7, 1.6) + (d < 7 ? .6 : 0); b.face = true; return; } this._turn(b, b.veer); b.go = 4.8; this._clear(b, 2.2);
  }
  // for some people they fall in behind (mods.follow says how many): a loose line along the way you came, stopping when you stop
  _train(b, P) {
    const c = b.creature, d = b.dist, no = this.follow <= 0 || this.aboard || this.swims || d > 80; if (b.file >= 0 && (no || b.file >= this.follow)) { b.file = -1; this._set(b, 'watch', 2); return false; } if (no) return false;
    if (b.file < 0) { if (d > 40) return false; let used = 0; for (const o of this.beings) if (o.file >= 0 && !o.gone) used |= 1 << o.file; let i = 0; while (used >> i & 1) i++; if (i >= this.follow) return false; b.file = i; this._set(b, 'follow', 1e9); }
    const back = 2.3 + Math.min(b.file, 7) * .36, k = (this.head + CRUMBS - Math.min(CRUMBS - 1, Math.round(back / .5))) % CRUMBS * 3, C = this.crumbs, side = (b.file % 2 ? 1 : -1) * .45; bearing(b.up, b.file * 2.4, V); for (let i = 0; i < 3; i++) W[i] = C[k + i] + V[i] * side;
    const w = this._over(b, W); this._toward(b, W); if (!this.moving && d < 5 && d > 1.3 || w < .35) { this._toward(b, P); b.face = true; this.gaze = P; this.pose = Math.sin(this.t * .7 + b.i * 2) > .5 ? 'listen' : 'stand'; return true; }
    b.go = clamp(this.step + (w - .5) * 1.1, 1.2, 9); if (!this._clear(b, 1.6, 7)) { b.file = -1; b.bored = this.t + 20; this._set(b, 'watch', 3); } void c; return true;
  }
  // one at a time: the nearest of them, and a second once the first has found nothing wrong with you
  _next(b) { let n = 0, sure = false; for (const o of this.beings) { if (o.role !== 'critter' || o === b || o.gone) continue; if (o.state === 'come' || o.state === 'feet') { n++; sure = o.state === 'feet' && this.t > o.until - 50; } else if (o.dist < b.dist && o.group === b.group && o.dist < 54 && o.state !== 'flee' && !o.rung && this.t > o.bored) return false; } return n === 0 || (n === 1 && sure); }

  // ---------------------------------------------------------------- what floats
  _sinks(g, t) {                                               // one of them after another comes down
    if (g.nigh > 150) { g.sinkAt = 0; return; } const often = this.dusk ? .55 : 1; if (!g.sinkAt) g.sinkAt = t + g.r.range(4, 10); if (t < g.sinkAt || t < g.fear) return; let q = null; for (let i = 0; i < g.members.length && !q; i++) { const b = g.members[(g.turn + i) % g.members.length]; if (!b.rung && !b.to && !b.dip && b.state !== 'flee' && b.state !== 'charmed') { q = b; g.turn += i + 1; } }
    g.sinkAt = t + g.r.range(26, 40) * often; if (q) { q.dip = t; q.stay = g.r.range(16, 24) * (this.dusk ? 1.6 : 1); q.nerve = 0; }
  }
  _height(b, dt, t) {
    const m = b.body, high = b.hover * (this.dusk ? .68 : this.night > .55 ? .82 : 1), e = b.dip ? t - b.dip : 0; let h = high; b.mind = 0;
    if (b.to || b.state === 'charmed' || this.heed === b && t < this.heedT) h = b.low; else if (b.state === 'flee') h = high + 5;
    else if (b.dip) {
      if (e > SIGN + SINK + b.stay + RISE) b.dip = 0; else { h = e < SIGN ? high : e < SIGN + SINK ? lerp(high, b.low, smooth(0, 1, (e - SIGN) / SINK)) : e < SIGN + SINK + b.stay ? b.low : lerp(b.low, high, smooth(0, 1, (e - SIGN - SINK - b.stay) / RISE));
        const down = e < SIGN + SINK + b.stay, k = smooth(0, SIGN, e) * (down ? 1 : 1 - (e - SIGN - SINK - b.stay) / RISE), i = this.dips; if (this.pools && i < 2 && b.dist < 160) { this.dips++; onGround(this.terra, b.pos, b.up, 0, 0, W, false); this.pools.lay(i, W, 2.6 + b.creature.radius * 2.4, .4); this.pools.light(i, b.spec.colors.glow, k * (.75 + .35 * smooth(SIGN, SIGN + SINK, e)), down && e < SIGN + SINK ? 1 - e / (SIGN + SINK) : -1); const L = this._lamps[i]; for (let q = 0; q < 3; q++) { L.pos[q] = b.pos[q]; L.color[q] = b.spec.colors.glow[q] * .5 * k; } L.radius = 9 + b.creature.radius * 3; this.lights.push(L); }
        if (this.moving && b.dist < 11 && e > SIGN + SINK * .5) b.nerve += dt * .24 * Math.pow(this.step / 3.7, 2.4) * this.soft; else b.nerve = Math.max(0, b.nerve - dt * .4); b.mind = clamp(b.nerve, 0, 1); if (b.nerve >= 1) { b.nerve = 0; this._flee(b.group, this.last, .4); } }
    } m.hover = h;
  }
  _float(b, t, P) { if (b.dip) { const e = t - b.dip; b.lit = e < SIGN + SINK ? .55 + .55 * Math.sin(e * 2.1) : .5; if (e > SIGN + SINK && b.dist < 12) { this.gaze = P; } return; } if (b.rung && b.dist < 12) return; this._life(b, t); }

  // ---------------------------------------------------------------- what moves when you do not look
  _hunter(t) {
    if (this.hunt || this.aboard || this.sit || this.afoot < LATE || t < this.rest || (this.ship && far(this.ship, this.last) < HOME)) return;
    for (const b of this.beings) if (b.role === 'stalker' && !b.rung && !b.gone && !b.hidden && !b.to && b.state !== 'off' && b.state !== 'charmed' && b.dissolve >= 1 && b.dist > 24 && b.dist < 175) { this.hunt = b; b.since = t; b.said = 0; b.hid = 0; b.frozen = t; return; }
  }
  // until then, and in between: a shape a long way off that would rather not be met
  _lurk(b, t, P) {
    const c = b.creature, d = b.dist; if (b.rung) { if (d < 20) this.gaze = P; if (d > 10) this._life(b, t); return; } if (d < 17) { this._vanish(b, 60); return; }
    if (d < 90) { this.gaze = P; this.alert = .3; this.pose = 'listen'; this._toward(b, P); b.face = true; if (d < 52) { this._toward(b, P, -1); b.go = clamp(Math.max(c.walkSpeed * 1.5, this.step * .9), 1, 7); this._clear(b, 6, 7); } } else this._life(b, t);
  }
  _vanish(b, secs) { b.hidden = true; b.back = this.t + secs; b.mind = b.wary = 0; b.go = 0; if (this.hunt === b) this.hunt = null; this.rest = Math.max(this.rest, b.back); }
  // away with it, along `way` (or straight from you), and into the fog
  _off(b, way, rest) { if (this.hunt === b) this.hunt = null; b.to = null; b.short = 0; if (way) for (let i = 0; i < 3; i++) b.offset[i] = way[i]; else { this._toward(b, this.last || b.pos, -1); for (let i = 0; i < 3; i++) b.offset[i] = b.dir[i]; } b.fast = 9; b.back = rest; b.think = 0; b.mind = 0; this.rest = this.t + rest; this._set(b, 'off', 4.5); }
  _stalk(b, dt, t, player) {
    const c = b.creature, m = b.body, P = player.pos, d = b.dist, q = Math.min(d, far(b.pos, this.eye)), wide = c.radius, seen = this._seen(b.pos, .55 - clamp(wide * 1.6 / Math.max(3, q), 0, .5)) && d < 260, home = this.ship && far(this.ship, P) < HOME * .7, T = this.pools; for (let i = 0; i < 3; i++) b.group.at[i] = b.pos[i]; b.group.nigh = d;
    b.wary += (clamp(1 - (d - 2.5) / 40, .05, 1) - b.wary) * Math.min(1, dt * 4); b.lit = seen ? .35 : 0; b.go = 0;
    if (this.aboard || t - b.since > 260 && !seen && d > 20) { this._off(b, null, 200); return; }
    if (t > b.said && d < 64) { b.said = t + lerp(.9, 2.6, clamp((d - 4) / 40, 0, 1)); this.bus?.emit('stalker-near', { being: b, pos: b.pos, dist: d, seen }); }
    if (T && d < 90) { onGround(this.terra, b.pos, b.up, 0, 0, W); if (seen || d < 14) T.lay(3, W, 1.6 + wide * 1.5, .35); if (seen) T.light(3, TINT[b.need.tone], .6 + .1 * this.night); }
    const rung = this.heed === b && t < this.heedT, short = t < b.short;
    if (rung || short) { m.halt(); this.pose = 'stand'; this.gaze = null; this.alert = 0; if (short) this._unmoved(b, t, P); else { this.gaze = P; this.pose = 'listen'; } m.gaze(this.gaze); c.want.state = this.pose; c.want.alert = this.alert; m.move(dt, t); b.frozen = t; b.hid = 0; return; }      // spoken to, it lifts its head, and nothing else
    if (seen || (b.hid += dt) < .3) { if (seen) b.hid = 0; m.halt(); c.want.speed = c.want.turn = 0; c.update(0, b.frozen); return; }                               // not a hair
    b.frozen = t; const keep = this.sit ? 15 : t < b.grace ? 11 : home ? 40 : 0; if (keep && d < keep) { c.update(0, t); return; }
    if (q < 2.3 + wide * .5 && !keep) { this._took(b); return; }
    this._toward(b, P); const go = d > 45 ? 6 : d > 18 ? clamp(this.step * 1.08 + .8, 3, 5.6) : d > 8 ? 2.4 : 1.6; this._clear(b, 3, 7); for (let i = 0; i < 3; i++) m.f[i] += (b.dir[i] - m.f[i]) * Math.min(1, dt * 9); m.drive(dt, go, b.dir, 6); m.v = go; m.gaze(P); c.want.state = d < 30 ? 'rush' : 'stand'; c.want.alert = .4; m.move(dt, t);
  }
  // past you and away with it, so that you see what it was
  _took(b) { const w = this._w || (this._w = [0, 0, 0]); for (let i = 0; i < 3; i++) w[i] = this.fw ? this.fw[i] : -b.dir[i]; flat(w, b.up); for (let i = 0; i < 3; i++) b.dir[i] = w[i]; this._turn(b, b.turn * .4); for (let i = 0; i < 3; i++) w[i] = b.dir[i]; this._off(b, w, b.r.range(240, 420)); this.bus?.emit('stalker-took', { being: b, pos: b.pos }); }

  // ---------------------------------------------------------------- after a good ring
  _friend(b, t, P) {
    const c = b.creature, d = this._over(b, P), close = 3 + c.radius * 1.3; this.gaze = P; b.lit = .5; if (t > b.until) { this._set(b, 'idle', 3); return; } this._toward(b, P); if (d > close + 3 && d < 60) { b.go = b.role === 'critter' ? 4 : clamp(c.walkSpeed * 1.6, 1, 2.8); this._clear(b, 3); } else { b.face = d > 1.5; this.pose = d < close + 1 && Math.sin(t * .4 + b.i) > 0 ? 'kneel' : 'stand'; }
  }
  // it goes ahead, looks back, waits, comes some way back for you, and shows you the spot
  _guide(b, t, P) {
    const c = b.creature, G = b.to, w = this._over(b, G), d = this._over(b, P), small = b.role === 'critter'; b.lit = .5;
    if (b.there) {
      if (t > b.until) { b.to = null; b.there = false; b.calm = t + 60; this._set(b, 'idle', 3); return; } const k = (t - b.dash) % 7.5; if (b.best < 0) { this.gaze = G; this.pose = 'listen'; this._toward(b, G); b.face = true; return; }      // cannot get there: it stands and looks that way
      if (k < 3.4) { bearing(b.up, (t - b.dash) * .9 * b.turn, V); for (let i = 0; i < 3; i++) W[i] = G[i] + V[i] * (1.2 + c.radius); this._toward(b, W); b.go = small ? 1.6 : clamp(c.walkSpeed, .5, 1.4); } else { this._toward(b, G); b.face = w > .6; this.pose = k < 6.4 ? 'graze' : k < 7 ? 'shake' : 'stand'; } if (k > 6.4) this.gaze = P; return;
    }
    if (d > 175) { b.to = null; this._set(b, 'idle', 3); return; } if (w < 1.5 + c.radius * .7) { b.there = true; b.dash = t; this._set(b, 'there', 20); this.pose = 'graze'; this.bus?.emit('creature-there', { being: b, pos: G }); return; }
    b.waits = d > (b.waits ? 7.5 : 13) + c.radius; if (b.waits) { b.bestAt = t; this.gaze = P; this.pose = 'listen'; this.alert = .3; b.lit = .9 + .3 * Math.sin(t * 3); this._toward(b, P); b.face = true; if (d > 26) { b.go = small ? 4 : 2.2; this._clear(b, 3, 9, .8); } return; }
    if (w < b.best - .8) { b.best = w; b.bestAt = t; } else if (t - b.bestAt > 14) { b.there = true; b.best = -1; b.dash = t; this._set(b, 'there', 12); return; }
    this._toward(b, G); const pace = b.hover !== null ? 2.5 : c.hugs ? clamp(c.runSpeed, 1.7, 2.6) : clamp(c.walkSpeed * 1.9, 2.4, 3.1); b.go = small ? ((t + b.i) % 1.7 < 1.15 ? 4.4 : 0) : Math.min(pace, .8 + w * .6); if (!b.go) { this._toward(b, P); b.face = true; this.pose = 'listen'; this.gaze = P; return; } this._clear(b, 3 + b.go * .5, 9, .8); if ((t + b.i) % 5 < 1.2) this.gaze = P;
  }

  // ---------------------------------------------------------------- the great ones: they walk somewhere for a long time, and stop, and look, and walk on over you
  _great(b, t, player) {
    const c = b.creature, m = b.body, r = b.r, d = b.dist, rung = b.calm > t, under = d < b.height * 1.3; if (!this.seen.has(b) && d < Math.min(700, this.see * .6 / Math.max(.6, this.fog)) && this._seen(b.pos, .35)) { this.seen.add(b); this.bus?.emit('giant-seen', { spec: b.spec, being: b, dist: d }); }
    b.go = 0; b.face = false; b.lit = 0; if (b.i > 0) { const a = b.group.members[0]; if (a && a !== b) { onGround(this.terra, a.pos, b.offset, b.height * 1.1, 0, W); b.goal = b.goal || W.slice(); for (let i = 0; i < 3; i++) b.goal[i] = W[i]; b.state = far(W, b.pos) > b.height * .5 ? 'walk' : a.state; } }
    else if (!b.goal || t > b.until || (b.state === 'walk' && far(b.goal, b.pos) < b.height)) { if (b.state === 'walk') this._set(b, r.chance(.5) ? 'graze' : 'stand', r.range(18, 50)); else { b.goal = onGround(this.terra, b.group.home, bearing(b.up, r.range(0, TAU)), r.range(80, 420), 0); this._set(b, 'walk', 260); } }
    if (under && b.i === 0 && b.state !== 'walk' && b.until > t + 7) b.until = t + r.range(4, 7);                              // it does not stand there for your sake
    if (b.i === 0 || b.group.members[0] === b) { for (let i = 0; i < 3; i++) b.group.at[i] = b.pos[i]; b.group.nigh = d; } const seen = d < b.height * 3.2; this.pose = 'stand'; this.gaze = seen || rung ? player.pos : null; const heed = this.heed === b && t < this.heedT;
    if (t < b.short) { b.lit = -.35; this.pose = b.short - t > .9 ? 'listen' : 'stand'; } else if (rung || heed) { b.lit = .5; if (rung && d < b.height * 2) this.pose = 'kneel'; } else {
      if (b.state === 'walk' && t > this.knocked + 3.5) { this._toward(b, b.goal); b.go = c.walkSpeed; if (!this._clear(b, b.height * .7)) this._set(b, 'stand', 14); }
      if (b.state === 'graze' && !seen) this.pose = 'graze'; else if (this.night > .8 && b.state !== 'walk' && r.chance(.02)) this.pose = 'listen'; } m.gaze(this.gaze); c.want.state = this.pose; c.want.alert = 0;
  }
  // its feet. As one is lifted a ring of light lies where it will come down, and closes as it falls
  _feet(b, t, player) {
    const K = b.creature.walk, c = b.creature, m = b.body; if (!K || b.dist > 420) return; const k = c.scale, wide = 1.3 + b.height * .045, w = m.w, v = m.v / k, sp = Math.abs(v) + Math.abs(w) * K.stride * 1.4, stand = sp > 1e-3 ? Math.min(K.stride * clamp(.45 + sp * K.natural / (K.stride * 4), .45, 1) / sp, K.natural * 2) : 0; for (let i = 0; i < K.n; i++) {
      const up = K.t[i] < 1, was = b.air >> i & 1, near = b.dist < b.height * 1.5 + 14;
      if (up && near && this.pools) {
        const F = K.legs[i].foot, S = b.feet[i & 3], left = (1 - K.t[i]) * K.T[i], x = (F[0] + w * F[1] * stand) * k, z = (F[1] + (v - w * F[0]) * stand) * k + m.v * left;
        for (let q = 0; q < 3; q++) W[q] = b.pos[q] + m.x[q] * x + m.f[q] * z; onGround(this.terra, W, b.up, 0, 0, W); if (!was || far(S, W) > wide * .35) { for (let q = 0; q < 3; q++) S[q] = W[q]; this.pools.lay(4 + (i & 3), S, wide * 1.7, .55); } this.pools.light(4 + (i & 3), TINT[b.need.tone], .7 + 1.6 * K.t[i], 1 - K.t[i]); if (!was) this.bus?.emit('giant-lift', { being: b, dist: far(S, player.pos), pos: S, secs: K.T[i] });
      }
      if (up && !was) b.air |= 1 << i; else if (!up && was) {
        b.air &= ~(1 << i); for (let q = 0; q < 3; q++) W[q] = b.pos[q] + m.x[q] * K.x[i] * k + m.f[q] * K.z[i] * k; onGround(this.terra, W, b.up, 0, 0, W); const d = far(W, player.pos); this.bus?.emit('giant-step', { dist: Math.min(d, b.dist), size: b.height, pos: b.pos });
        if (!this.aboard && d < wide && t > this.knocked + 6 && b.calm < t) { this.knocked = t; this.bus?.emit('knock', { from: W.slice(), strength: 1, spec: b.spec, giant: true }); }
      }
    }
  }
  dispose() { for (const f of this.offs) f(); for (const b of this.beings) { b.lamp?.material.dispose(); b.body.dispose(); } this.beings.length = 0; this.queue.length = 0; this.groups.clear(); this.flock?.dispose(); this.flock = null; this.above?.dispose(); this.above = null; for (const s of this.swarms) s.dispose(); this.swarms.length = 0; this.pools?.dispose(); this.pools = null; }
}


// One flock, one draw call. Each bird keeps to the others and to a path that wanders round a place.
class Flock {
  constructor(herd, spec, at, r) {
    const T = herd.terra, n = this.n = clamp(r.int(spec.herd[0], spec.herd[1]) + 3, 3, 26); this.herd = herd; this.spec = spec; this.id = hash2(spec.seed, 77); this.kind = 'flock'; this.home = at.slice(); this.pos = at.slice(); this.dist = 1e9; this.creature = { radius: 6, height: spec.size }; this.height = spec.size; this.facing = [0, 0, 1]; this.fade = 0; this.gone = false; this.calm = 0; this.rung = false; this.high = 30; this.t0 = r.range(0, 100); this.wild = 0; this.met = false; this.state = 'fly';
    this.sp = speciesOf(spec, herd.world); const X = this.sp.plan, g = new THREE.InstancedBufferGeometry(), src = this.sp.geo[0]; for (const k in src.attributes) if (!k.startsWith('skin')) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.instanceCount = n;
    const A = (k, a) => { const q = new THREE.InstancedBufferAttribute(a, 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return a; }; this.iPos = A('iPos', new Float32Array(n * 4)); this.iVar = A('iVar', new Float32Array(n * 4)); this.iMove = A('aMove', new Float32Array(n * 4)); this.geo = g;
    this.mat = makeFlockMat(spec, { mark: X.C.mark, pat: [X.mark.kind, X.mark.scale * 3, X.mark.k, X.mark.off] }, X.W); this.root = new THREE.Mesh(g, this.mat); this.root.frustumCulled = false; this.root.raycast = () => {};
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.speed = 5.5 + Math.sqrt(spec.size) * 3; const wide = 5 + spec.size * 3; for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { this.p[i * 3 + k] = r.range(-1, 1) * wide; this.v[i * 3 + k] = r.range(-1, 1); } this.iVar[i * 4 + 1] = r.next(); this.iVar[i * 4 + 2] = .5 + r.range(-.05, .05); this.iMove[i * 4] = r.range(0, TAU); this.iMove[i * 4 + 1] = 7.5 / Math.pow(Math.max(.25, spec.size), .75) * r.range(.9, 1.1); this.iPos[i * 4 + 3] = r.range(.85, 1.15); }
    this.goal = [0, 0, 0]; this.alt = T.alt(norm(at)); herd.stage.add(this.root, this.pos, true);
  }
  scare(at, r) { if (far(at, this.pos) < r) this.wild = 1; }
  update(dt, t, player, herd) {
    const T = herd.terra, n = this.n, p = this.p, v = this.v, s = this.spec.size, up = this.up || (this.up = [0, 1, 0]); this.dist = far(this.pos, player.pos); this.fade = clamp(this.fade + (this.gone ? -dt : dt) * .4, 0, 1); this.mat.uniforms.uDissolve.value = this.fade; if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 0.8); this.mat.uniforms.uGlowing.value.set(lerp(.5, 1.3, herd.night), this.spec.glows * .5 * herd.night, (this.flash || 0) ** 2, 0); this.wild = Math.max(0, this.wild - dt * .12);
    if (this.dist < 14 && herd.noise > .5 && this.calm < t) { if (!this.wild) herd.bus?.emit('startle', { spec: this.spec, pos: this.pos, dist: this.dist }); this.wild = 1; } if (!this.met && this.dist < 26) { this.met = true; herd.bus?.emit('creature-near', { being: this, spec: this.spec, dist: this.dist }); }
    // the place they wind about: home, or whoever charmed them
    const a = t * .045 + this.t0, c = this.calm > t, C = c ? player.pos : this.home, l0 = Math.hypot(...C); for (let i = 0; i < 3; i++) D[i] = C[i] / l0; bearing(D, a * 1.7, V); const reach = c ? 9 : 70 + 60 * Math.sin(a * .7); for (let i = 0; i < 3; i++) W[i] = C[i] + V[i] * reach; const l = Math.hypot(...W); for (let i = 0; i < 3; i++) up[i] = W[i] / l;
    const g = Math.max(T.alt(up), T.sea ?? -1e9); this.alt += (g - this.alt) * Math.min(1, dt * .5); const h = c ? 6 : (8 + 26 * (.5 + .5 * Math.sin(a * 2.3)) + s * 3) * (1 + this.wild * 1.6) * (herd.night > .7 ? .5 : 1); this.high += (h - this.high) * Math.min(1, dt * (.25 + this.wild)); const R = T.R + this.alt + this.high, G = this.goal; for (let i = 0; i < 3; i++) G[i] = up[i] * R;
    // the root glides after the goal; the birds live in its space
    const k = Math.min(1, dt * .35); W[0] = (G[0] - this.pos[0]) * k; W[1] = (G[1] - this.pos[1]) * k; W[2] = (G[2] - this.pos[2]) * k; for (let i = 0; i < 3; i++) this.pos[i] += W[i]; for (let i = 0; i < n * 3; i++) p[i] -= W[i % 3];
    const rad = (3 + s * 2.4 * Math.sqrt(n)) * (1 + this.wild), sep = s * 1.7, sp = this.speed * (1 + this.wild * .7), y = Math.abs(up[1]) < .95 ? 1 : 0; let ax = 0, ay = 0, az = 0; for (let i = 0; i < n; i++) { ax += v[i * 3]; ay += v[i * 3 + 1]; az += v[i * 3 + 2]; } ax /= n; ay /= n; az /= n;
    for (let i = 0; i < n; i++) {
      const o = i * 3; let x = p[o], q = p[o + 1], z = p[o + 2], vx = v[o], vy = v[o + 1], vz = v[o + 2], d = Math.hypot(x, q, z) || 1, fx = (ax - vx) * .6, fy = (ay - vy) * .6, fz = (az - vz) * .6; const e = Math.max(0, d - rad * .5) / rad; const pull = 7 * e + .4; fx -= x / d * pull; fy -= q / d * pull; fz -= z / d * pull;
      const tx = up[1] * z - up[2] * q, ty = up[2] * x - up[0] * z, tz = up[0] * q - up[1] * x; fx += tx / d * 2.2; fy += ty / d * 2.2; fz += tz / d * 2.2;      // round and round
      for (let j = 0; j < n; j++) { if (j === i) continue; const dx = x - p[j * 3], dy = q - p[j * 3 + 1], dz = z - p[j * 3 + 2], dd = dx * dx + dy * dy + dz * dz; if (dd < sep * sep) { const w = 9 * (1 - Math.sqrt(dd) / sep) / (Math.sqrt(dd) + .05); fx += dx * w; fy += dy * w; fz += dz * w; } }
      const wob = Math.sin(t * .7 + i * 2.1) * 1.4; fx += up[0] * wob; fy += up[1] * wob; fz += up[2] * wob; const vu = vx * up[0] + vy * up[1] + vz * up[2]; fx -= up[0] * vu * 1.3; fy -= up[1] * vu * 1.3; fz -= up[2] * vu * 1.3; vx += fx * dt; vy += fy * dt; vz += fz * dt; const m = sp / (Math.hypot(vx, vy, vz) || 1), b = 1 + (m - 1) * Math.min(1, dt * 2); vx *= b; vy *= b; vz *= b; v[o] = vx; v[o + 1] = vy; v[o + 2] = vz; p[o] = x += vx * dt; p[o + 1] = q += vy * dt; p[o + 2] = z += vz * dt;
      let ex = y * up[2], ey = y ? 0 : -up[2], ez = y ? -up[0] : up[1]; const el = Math.hypot(ex, ey, ez) || 1; ex /= el; ey /= el; ez /= el; const gx = up[1] * ez - up[2] * ey, gy = up[2] * ex - up[0] * ez, gz = up[0] * ey - up[1] * ex, de = vx * ex + vy * ey + vz * ez, df = vx * gx + vy * gy + vz * gz, w = i * 4, yaw = Math.atan2(-de, df); this.iPos[w] = x; this.iPos[w + 1] = q; this.iPos[w + 2] = z;
      let dy = yaw - this.iVar[w]; dy -= Math.round(dy / TAU) * TAU; this.iVar[w] = yaw; this.iMove[w + 2] += (clamp(dy / Math.max(dt, .004) * .5, -.9, .9) - this.iMove[w + 2]) * Math.min(1, dt * 3); this.iMove[w + 3] = clamp((vx * up[0] + vy * up[1] + vz * up[2]) / sp, -.6, .6);
    }
    const at = this.geo.attributes; at.iPos.needsUpdate = at.iVar.needsUpdate = at.aMove.needsUpdate = true;
  }
  dispose() { this.herd.stage.remove(this.root); this.geo.dispose(); this.mat.dispose(); release(this.sp); }
}
