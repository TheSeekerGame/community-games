// Builds the world above the seeker, stage by stage. Randomness comes only from state.rng.
//
// Why the route can always be climbed: the seeker stands on one side of a block, at a distance
// s from the middle of that side. The line of a launch therefore always passes the block's
// centre at distance s and turns once around with the block, so for a target at distance
// d > s there is an angle in every turn at which the line goes through the target's centre.
// Route gaps stay below T.GAP_MAX_END (120 px, centre to centre): a flight begins at the edge
// of a block, at least 14 px from its centre, and is straight for 120 px.
import { sin, cos, hypot } from './trig.js';
import { T } from './tuning.js';
import { rand, range, pick, chance } from './rng.js';
import { difficulty, pool, grade, stageBase, stageAt, stageRoute, isLight, lightTop, biomeOf } from './stages.js';

const MID = T.VIEW_W / 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const NO_HEART = T.POWERS.filter((k) => k !== 'heart');

// The circle a block sweeps while it turns and slides along its rail. Also takes a
// description of a block that is still being made (h may be missing: a square).
export function radius(b) { return hypot(b.w, b.h ?? b.w) / 2 + (b.rail ? b.rail.len / 2 : 0); }

// y of the string that ends a stage. The first block of the next stage is T.FIRST_ABOVE higher.
export function stringY(stage) { return -stageBase(stage + 1) + T.FIRST_ABOVE; }

// The level at a height of a stage: its number plus the share of its way that lies below.
function levelAt(stage, y) { return stage + clamp((-stageBase(stage) - y) / stageRoute(stage), 0, 0.999); }

// What may be gone when the seeker comes back down: ice that broke, a bomb that blew up. The
// route around it is built so that the rock before it reaches the rock after it.
const BRITTLE = ['ice', 'bomb'];

// The rocks that stand where they were put: every block but the winged ones, which wander
// and are in nobody's way when the shaft is built.
const rocks = (st) => st.blocks.filter((q) => !q.fly);

export function addBlock(st, o) {
  const b = {
    id: st.nextId++, kind: o.kind ?? 'rock', x: o.x, y: o.y, w: o.w, h: o.h ?? o.w,
    beats: o.beats, dir: o.dir, phase: o.phase ?? 0, visited: false,
    rail: o.rail ?? null, spikes: o.spikes ?? null, stood: 0, stage: o.stage ?? 1, route: o.route ?? false,
    gift: o.gift ?? null,                // the power-up that sits on it, until someone lands here
  };
  if (o.form) { b.form = o.form; if (o.formStart) b.formStart = true; }
  if (o.fly) b.fly = o.fly;                             // a winged rock: how it wanders
  if (o.far) b.far = true;                              // it carries a power-up far from the route
  if (o.light) b.light = true;                          // a rock of a shaft of light      // a block of a formation, and the first of it
  if (b.kind === 'bomb') b.fuse = -1;                    // an ember bomb: the ticks its fuse has burnt (−1: it rests)
  st.blocks.push(b);
  return b;
}

export function addMote(st, x, y) {
  st.motes.push({ id: st.nextId++, x, y });
}

// The slow rock in the middle of the shaft on which every run begins.
export function initWorld(st) {
  const b = addBlock(st, { x: MID, y: 0, w: T.START_SIZE, beats: T.START_BEATS, dir: 1, route: true });
  b.visited = true;
  // x, y, rad, kind: the last route block. px, py, prad: the one before it (py null: none yet).
  st.gen = { stage: 1, string: stringY(1), x: b.x, y: b.y, rad: radius(b), kind: 'rock', slow: true, px: 0, py: null, prad: 0, nextPower: 0, nextHeart: 0 };
  st.gen.nextPower = -range(st.rng, T.POWER_GAP[0], T.POWER_GAP[1]);
  st.gen.nextHeart = -range(st.rngExtra, T.HEART_FIRST[0], T.HEART_FIRST[1]);
  st.gen.nextEnemy = -stageBase(T.ENEMY_STAGE) - T.ENEMY_INTO * stageRoute(T.ENEMY_STAGE) - range(st.rngLife, T.ENEMY_FIRST[0], T.ENEMY_FIRST[1]);      // the height of the next creature that costs a heart
  st.gen.cast = {}; st.gen.lifeStage = 1; st.gen.life = [];           // the kinds each stage shows; the next stage to plan; creatures that wait for their place to be built
  st.gen.nextFlyer = -stageBase(T.FLYER_STAGE) - range(st.rngExtra, 0.2, 1) * stageRoute(T.FLYER_STAGE);      // the height of the next winged rock
  st.gen.nextHazard = -range(st.rngExtra, T.HAZARD_START[0], T.HAZARD_START[1]);                                       // and of the next growth on a wall
  st.gen.form = null; st.gen.lastForm = ''; st.gen.calm = null;      // the height of the next formation, the last one, the stretch it keeps free
  st.gen.dry = null; st.gen.lastDry = ''; st.gen.calmWas = null;      // the same for the dry stretches; the free stretch before the last one
  st.gen.piece = null; st.gen.lastPiece = ''; st.gen.pieces = [];    // and for the pieces; where the last ones lie
  st.gen.hold = null; st.gen.lanes = []; st.gen.banks = []; st.gen.trailFrom = null;      // a power-up that waits for a place at a wall; the ways to power-ups that stay free; where flights meet the walls; the stretch that has a trail of its own
  return b;
}

export function extend(st) {
  const limit = st.seeker.y - T.GEN_AHEAD;
  while (st.gen.y > limit) { routeBlock(st); dangers(st); }
}

// The next block of the main route.
function routeBlock(st) {
  const r = st.rng, g = st.gen, dif = difficulty(g.stage);
  const room = g.y - (g.string + T.GATE_NEAR[0]);            // how far up a block may still go
  if (room <= dif.gapMax + T.GATE_NEAR[1] - T.GATE_NEAR[0]) { closingBlock(st, room, dif); return; }
  // (never right after ice or a bomb: the rock before it must reach the one after it)
  const after = BRITTLE.includes(g.kind);
  // (one whose first rock finds no room beside a rock set before it waits for the next route block)
  const built = (key, set, last) => { const made = formation(st, dif, room, set, last); if (made !== WAIT) g[key] = null; return made === true; };
  if (g.form !== null && g.y <= g.form && !after && built('form', FORMS, 'lastForm')) return;
  const settled = !g.calm || g.y <= g.calm.to - T.DRY_AFTER;            // the last built stretch lies far enough below
  if (g.piece !== null && g.y <= g.piece && !after && settled && built('piece', PIECES, 'lastPiece')) return;
  if (g.dry !== null && g.y <= g.dry && !after && settled && built('dry', DRY, 'lastDry')) return;
  const o = chooseSpec(st, dif, room);
  const icy = BRITTLE.includes(o.kind) || after, rad = radius(o), need = g.rad + rad + (icy ? T.FORM_CLEAR : T.GAP_CLEAR);
  // Around ice and bombs the gaps are as short as they can be, so the block before one also
  // reaches the block after it once it is gone.
  const easy = g.y > -T.EASY_START;                      // the first rocks of a run stand closer
  const d = icy ? need : Math.max(easy ? range(r, T.EASY_GAP[0], T.EASY_GAP[1]) : range(r, dif.gapMin, dif.gapMax), need);
  const lo = T.WALL + rad + 2, hi = T.VIEW_W - T.WALL - rad - 2;
  // The rock of a power-up beside the route was set before this one: another lean, if this one would touch it.
  for (let tries = 0; tries < T.ROUTE_TRIES; tries++) {
    o.x = clamp(g.x + sin(range(r, -T.LEAN, T.LEAN)) * d, lo, hi);
    o.y = g.y - Math.sqrt(d * d - (o.x - g.x) * (o.x - g.x));
    if (!touches(st, o.x, o.y, rad)) break;
  }
  o.dir = chance(r, 0.5) ? 1 : -1;
  o.phase = range(r, 0, Math.PI / 2);
  o.stage = g.stage;
  o.route = true;
  advance(st, addBlock(st, o), o.label);
}

// Formations: short built runs of the route with a character of their own. Each begins and
// ends with a calm rock in the middle of the shaft; between them nothing stands beside the
// route. A formation is a list of steps up from that first rock: x across the shaft (for the
// formation as drawn; it may come mirrored), dy up from the step before, the block, and blocks
// beside it at the same height (dy 0) or a little lower. Every gap is at most 76 px, centre to
// centre, below the shortest longest gap of the route (78). needs: the element that must be
// known where it begins.
const CALM = { w: 30, beats: 4 };
export const FORMS = {
  // six small quick rocks, left and right by turns
  ladder: {
    needs: null,
    steps: () => [...[0, 1, 2, 3, 4, 5].map((i) => ({ x: i % 2 ? 120 : 60, dy: i ? 44 : 54, o: { w: 18, beats: 3, dir: i % 2 ? -1 : 1 } })), { x: 90, dy: 50, o: CALM }],
  },
  // five like rocks that turn as one: who meets the moment once meets it at all of them
  step: {
    needs: null,
    steps: (r) => {
      const phase = range(r, 0, Math.PI / 2);
      return [...[0, 1, 2, 3, 4].map((i) => ({ x: 50 + 20 * i, dy: i ? 52 : 60, o: { w: 24, beats: 4, dir: 1, phase } })), { x: 110, dy: 56, o: CALM }];
    },
  },
  // rocks up the middle, a mushroom cap on both walls beside each: a miss is thrown back in
  lane: {
    needs: 'cap',
    steps: () => [...[0, 1, 2, 3, 4].map((i) => ({
      x: i % 2 ? 100 : 80, dy: i ? 58 : 64, o: { w: 24, beats: 4, dir: i % 2 ? 1 : -1 },
      beside: [true, false].map((left) => ({ kind: 'cap', w: T.CAP_W, h: T.CAP_H, beats: 0, dir: 1, phase: left ? T.CAP_TILT : -T.CAP_TILT, x: left ? T.WALL + T.CAP_W / 2 : T.VIEW_W - T.WALL - T.CAP_W / 2, below: -22 })),
    })), { x: 90, dy: 60, o: CALM }],
  },
  // four steps of ice that give way: keep going. A seeker who falls back is thrown up to the
  // rock at the end by the geyser of the flood.
  stair: {
    needs: 'ice',
    steps: () => [...[0, 1, 2, 3].map((i) => ({ x: 60 + 24 * i, dy: i ? 48 : 56, o: { kind: 'ice', w: T.ICE_SIZE, beats: T.ICE_TURN, dir: 1 } })), { x: 110, dy: 56, o: CALM }],
  },
  // three pairs of rails side by side, sliding against each other; both sides lead up
  rails: {
    needs: 'rail',
    steps: (r) => {
      const ph = range(r, 0, 0.5), turn = range(r, 0, Math.PI / 2), rail = (phase) => ({ w: 18, beats: 4, dir: 1, phase: turn, rail: { ax: 'x', len: 28, beats: 4, phase } });      // the two of a pair turn alike
      return [...[0, 1, 2].map((i) => ({ x: 54, dy: i ? 68 : 66, o: rail(ph), beside: [{ ...rail(ph + 0.5), x: 126, below: 0 }] })), { x: 90, dy: 60, o: CALM }];
    },
  },
};

// Pieces: from stage PIECE_STAGE on one in every stage, between its formation and its dry
// stretch. Built like formations; what stands in the way is bumper stone, which cannot be
// stood on and throws the seeker back unhurt. below: how far a bar stands below its step
// (negative: lower). way: the step from which the way goes by the wall to the next one.
const BAR = (o) => ({ kind: 'bumper', h: 10, beats: 0, dir: 1, ...o });
export const PIECES = {
  // a gate: two bars from the walls to a gap of 40 px, halfway up the hop to the rock above
  gate: {
    needs: 'bumper',
    steps: (r) => {
      const x = range(r, 75, 105), gap = (MID + x) / 2, lo = T.WALL + 1, hi = T.VIEW_W - T.WALL - 1, left = gap - 20 - lo, right = hi - gap - 20;
      return [{ x, dy: 116, o: { w: 24, beats: 4 }, beside: [BAR({ x: lo + left / 2, w: left, below: -58 }), BAR({ x: gap + 20 + right / 2, w: right, below: -58 })] }, { x: MID, dy: 60, o: CALM }];
    },
  },
  // a turnstile: two bars that turn against each other; level, they leave 14 px, twice in a turn they stand open
  turnstile: {
    needs: 'bumper',
    steps: () => [{ x: MID, dy: 136, o: { w: 24, beats: 4 }, beside: [BAR({ x: MID - 31, w: 48, beats: 4, dir: 1, phase: 0, below: -68 }), BAR({ x: MID + 31, w: 48, beats: 4, dir: -1, phase: 0, below: -68 })] }, { x: MID, dy: 60, o: CALM }],
  },
  // a chimney: two standing bars, 30 px of air between them
  chimney: {
    needs: 'bumper',
    steps: () => [{ x: MID, dy: 136, o: { w: 24, beats: 4 }, beside: [BAR({ x: MID - 20, w: 10, h: 56, below: -68 }), BAR({ x: MID + 20, w: 10, h: 56, below: -68 })] }, { x: MID, dy: 60, o: CALM }],
  },
  // a gap that slides: two bars on one rail, 32 px apart
  slide: {
    needs: 'rail', also: 'bumper',
    steps: (r) => {
      const rail = { ax: 'x', len: 48, beats: 4, phase: rand(r) };
      return [{ x: MID, dy: 140, o: { w: 24, beats: 4 }, beside: [BAR({ x: MID - 36, w: 40, rail, below: -70 }), BAR({ x: MID + 36, w: 40, rail: { ...rail }, below: -70 })] }, { x: MID, dy: 60, o: CALM }];
    },
  },
  // by the wall: a bumper stone in the straight line between two rocks near a wall; the way
  // goes by that wall, 57 px there and 57 back, inside the straight part of a flight
  bank: {
    needs: 'bumper', way: 0,
    steps: () => [{ x: MID + 40, dy: 62, o: { w: 24, beats: 4 } }, { x: MID + 40, dy: 92, o: { w: 24, beats: 4 }, beside: [{ kind: 'bumper', w: 20, h: 20, beats: 0, dir: 1, x: MID + 40, below: -46 }] }, { x: MID, dy: 62, o: CALM }],
  },
};

// Dry stretches: built like formations, with a calm rock at either end and nothing beside the
// route, but meant to be hard: whoever misses falls. Every hop stays inside the straight part
// of a flight (120 px from the edge of a rock), so each can be made at some angle of every turn.
const SLOW = { w: 24, beats: 8 }, SMALL = { w: 18, beats: 4 };
export const DRY = {
  // two hops of 124 and 129 px between slow rocks, across the shaft; points of light trace them
  far: { needs: null, trail: true, steps: () => [{ x: 46, dy: 116, o: SLOW }, { x: 132, dy: 96, o: SLOW }, { x: 90, dy: 72, o: CALM }] },
  // three small rocks 92 to 94 px apart, left and right by turns
  thin: { needs: null, steps: () => [{ x: 52, dy: 84, o: SMALL }, { x: 128, dy: 56, o: SMALL }, { x: 52, dy: 56, o: SMALL }, { x: 90, dy: 84, o: CALM }] },
  // two rocks that wander across the shaft on long rails, against each other: aim where the rock will be
  drift: {
    needs: 'rail',
    steps: (r) => {
      const ph = rand(r), rail = (phase) => ({ ax: 'x', len: 80, beats: 4, phase });
      return [{ x: MID, dy: 84, o: { w: 24, beats: 4, rail: rail(ph) } }, { x: MID, dy: 84, o: { w: 24, beats: 4, rail: rail(ph + 0.5) } }, { x: MID, dy: 84, o: CALM }];
    },
  },
};

// Places a formation (or, from the set DRY, a dry stretch) as the next stretch of the route,
// if one may begin here and the stage has room for it. last: where the name of the one before
// is kept, so that none comes twice in a row. Returns whether it did, or WAIT: its first rock
// would touch a rock set before it (the rock of a power-up beside the route), try again higher.
const WAIT = 'wait';
function formation(st, dif, room, set = FORMS, last = 'lastForm') {
  const r = st.rng, g = st.gen, known = pool(levelAt(g.stage, g.y));
  const names = Object.keys(set).filter((n) => n !== g[last] && [set[n].needs, set[n].also].every((e) => !e || known.includes(e)));
  if (!names.length) return false;
  const name = pick(r, names), m = chance(r, 0.5) ? 1 : -1, steps = set[name].steps(r);
  const mirror = (x) => MID + m * (x - MID);
  // the calm rock at its start, in the middle, an ordinary gap above the last route block (another, if it would touch a rock set before it)
  const startRad = radius(CALM), dx = MID - g.x;
  let y0 = 0, free = false;
  for (let tries = 0; tries < T.ROUTE_TRIES && !free; tries++) {
    const d = Math.min(dif.gapMax, Math.max(range(r, dif.gapMin, dif.gapMax), Math.abs(dx) + 8, g.rad + startRad + T.GAP_CLEAR));
    y0 = g.y - Math.sqrt(d * d - dx * dx);
    free = !touches(st, MID, y0, startRad);
  }
  if (!free) return WAIT;
  const height = steps.reduce((h, s) => h + s.dy, 0);
  if (g.y - y0 + height + dif.gapMax + T.GATE_NEAR[1] - T.GATE_NEAR[0] > room) return false;
  let y = y0;
  const ys = steps.map((s) => (y -= s.dy));
  g.calmWas = g.calm;                                    // the stretch before it is settled only with the next block
  g.calm = { from: y0, to: ys.at(-1), trail: !!set[name].trail };
  const route = (o, x, yy, first) => ({ dir: chance(r, 0.5) ? 1 : -1, phase: range(r, 0, Math.PI / 2), ...o, x, y: yy, stage: g.stage, route: true, form: name, formStart: first });
  advance(st, addBlock(st, route(CALM, MID, y0, true)), 'rock');
  const placed = [];
  steps.forEach((s, i) => {
    for (const q of s.beside || []) {
      const o = { ...q, x: q.kind === 'cap' ? (m > 0 ? q.x : T.VIEW_W - q.x) : mirror(q.x), y: ys[i] - q.below, stage: g.stage, form: name };
      if (q.kind === 'cap') o.phase = m > 0 ? q.phase : -q.phase;
      else if (m < 0) o.dir = -q.dir;                    // mirrored, it turns the other way, like the route beside it
      delete o.below;
      addBlock(st, o);
    }
    const o = route(s.o, mirror(s.x), ys[i], false);
    if (m < 0 && s.o.dir) o.dir = -s.o.dir;
    placed.push(addBlock(st, o));
    advance(st, placed.at(-1), o.kind === 'ice' ? 'ice' : o.rail ? 'rail' : 'rock');
    if (i === set[name].way) g.trailFrom = placed.at(-1).y;     // the straight stretch from this rock is no way: no points of light on it
  });
  if (set[name].way !== undefined) byTheWall(st, placed[set[name].way], placed[set[name].way + 1]);
  if (set === PIECES) {                                  // no enemy flies through it: one that is there already moves above it
    g.pieces.push({ from: y0, to: ys.at(-1) });
    if (g.pieces.length > 4) g.pieces.shift();
    const near = (e) => e.y <= y0 + T.ENEMY_CLEAR && e.y >= ys.at(-1) - T.ENEMY_CLEAR;
    st.enemies = st.enemies.filter((e) => !((e.guard || e.x !== undefined) && near(e)));      // a guard keeps to its rock, and so does whatever has a place: rather none than one far from it
    for (const e of st.enemies) {
      if (!near(e)) continue;
      e.y = ys.at(-1) - T.ENEMY_CLEAR - range(st.rngLife, 0, 60);
      g.nextEnemy = Math.min(g.nextEnemy, e.y - T.ENEMY_GAP[0] * (1 - T.ENEMY_SPREAD));      // and the next keeps its distance
    }
  }
  g[last] = name;
  return true;
}

// The way from rock a to rock b by the near wall: points of light trace it, and it stays free
// of the rocks placed later. (No growth comes there: its rocks and its stone stand close to the
// wall, and a growth keeps its room from every rock; in 100 shafts none came.)
function byTheWall(st, a, b) {
  const g = st.gen, m = { x: a.x > MID ? T.VIEW_W - T.WALL - T.R : T.WALL + T.R, y: (a.y + b.y) / 2 };
  trail(st, [[a.x, a.y], [m.x, m.y], [b.x, b.y]], radius(a) + 6, radius(b) + 6);
  keepFree(g, a, m); keepFree(g, m, b);
}

// In how many beats a rock turns: a share dif.fast quickly, a share dif.slow slowly, the others
// in 4. after: the route block before it turned slowly, so this one does not.
function turn(r, dif, after = false) {
  if (chance(r, dif.fast)) return pick(r, [3, 2]);
  return !after && chance(r, dif.slow / (1 - dif.fast)) ? 8 : 4;
}

// The same for what never turns quickly (rails, plates, the rocks of power-ups): slowly or in 4.
function calmTurn(r, dif, after = false) { return !after && chance(r, dif.slow) ? 8 : 4; }

function spikes(r) {
  const s = [false, false, false, false], i = Math.floor(rand(r) * 4);
  s[i] = true;
  if (chance(r, T.P_TWO_SPIKES)) s[(i + 1 + Math.floor(rand(r) * 3)) % 4] = true;
  return s;
}

// What the next route block is. label names it on the route: rock, rail, ice, spike, plate or bomb.
// The same special element never comes twice in a row, and after ice or a bomb comes a plain
// rock. A bomb is decided first, by a share of its own, so that it comes two or three times in
// a stage however many other elements there are.
function chooseSpec(st, dif, room) {
  const r = st.rng, g = st.gen, known = pool(levelAt(g.stage, g.y)), after = BRITTLE.includes(g.kind);
  if (known.includes('bomb') && !after && room > T.ICE_ROOM && chance(r, T.P_BOMB)) return { label: 'bomb', kind: 'bomb', w: T.BOMB_SIZE, beats: T.BOMB_TURN };
  const kinds = after ? [] : known.filter((k) => k !== 'cap' && k !== 'bumper' && k !== 'bomb' && k !== g.kind && (k !== 'ice' || room > T.ICE_ROOM));
  const label = kinds.length && chance(r, dif.special) ? pick(r, kinds) : 'rock';
  if (label === 'rail') {
    return {
      label, w: pick(r, [18, 24]), beats: calmTurn(r, dif, g.slow),
      rail: { ax: chance(r, 0.5) ? 'x' : 'y', len: range(r, T.RAIL_LEN[0], T.RAIL_LEN[1]), beats: pick(r, T.RAIL_BEATS), phase: rand(r) },
    };
  }
  if (label === 'ice') return { label, kind: 'ice', w: T.ICE_SIZE, beats: T.ICE_TURN };
  if (label === 'plate') return { label, kind: 'plate', w: T.PLATE_W, h: T.PLATE_H, beats: calmTurn(r, dif, g.slow) };
  const o = { label, w: pick(r, T.SIZES), beats: turn(r, dif, g.slow) };
  if (label === 'spike') o.spikes = spikes(r);
  return o;
}

// The last one or two blocks of a stage: plain rocks that end 48 to 96 px below the string.
function closingBlock(st, room, dif) {
  const r = st.rng, g = st.gen, size = 24, rad = size * Math.SQRT1_2;
  const final = room <= dif.gapMax;
  const dy = final ? (room > 54 ? room - 24 : room) : room / 2;
  const d = Math.max(dy, g.rad + rad + T.GAP_CLEAR);
  const x = clamp(g.x + Math.sqrt(d * d - dy * dy) * (g.x < MID ? 1 : -1), T.WALL + rad + 2, T.VIEW_W - T.WALL - rad - 2);
  const b = addBlock(st, {
    x, y: g.y - dy, w: size, beats: 4, dir: chance(r, 0.5) ? 1 : -1, phase: range(r, 0, Math.PI / 2), stage: g.stage, route: true,
  });
  advance(st, b, 'rock');
  if (final) closeStage(st);
}

// Whether a route rock at (x, y) that sweeps a circle of radius rad would come closer than
// T.GAP_CLEAR to a rock that is already there, other than the route rock it is reached from
// (that gap is set on purpose: around ice it is shorter).
function touches(st, x, y, rad) {
  const g = st.gen;
  return rocks(st).some((q) => Math.abs(q.y - y) < 140 && !(q.route && q.x === g.x && q.y === g.y) && hypot(q.x - x, q.y - y) < radius(q) + rad + T.GAP_CLEAR);
}

// Moves the route on to block b. The stretch before the previous block is now settled on
// both ends, so its side blocks and points of light can be placed.
function advance(st, b, label) {
  const g = st.gen;
  if (g.py !== null) band(st, { x: g.px, y: g.py, rad: g.prad }, { x: g.x, y: g.y, rad: g.rad }, b);
  g.px = g.x; g.py = g.y; g.prad = g.rad;
  g.x = b.x; g.y = b.y; g.rad = radius(b); g.kind = label; g.slow = b.beats >= 8;
}

// String, ceiling and the first block of the next stage.
function closeStage(st) {
  const g = st.gen, y = g.string;
  band(st, { x: g.px, y: g.py, rad: g.prad }, { x: g.x, y: g.y, rad: g.rad }, null);
  const first = addBlock(st, {
    x: MID, y: y - T.FIRST_ABOVE, w: T.START_SIZE, beats: T.START_BEATS, dir: 1, phase: range(st.rng, 0, Math.PI / 2),
    stage: g.stage + 1, route: true,
  });
  st.gates.push({ stage: g.stage, y, first: first.id, open: false });
  // the formation of the next stage, somewhere in the first half of its way
  // (a short stage has no room for a formation, a piece and a dry stretch: there its piece comes in place of its formation)
  const way = stageRoute(g.stage + 1), formAt = first.y - way * range(st.rng, T.FORM_AT[0], T.FORM_AT[1]), swap = g.stage + 1 >= T.PIECE_STAGE && way < T.PIECE_ROOM;
  g.form = g.stage + 1 >= T.FORM_STAGE && !swap ? formAt : null;
  // and its dry stretch, higher up
  g.dry = g.stage + 1 >= T.DRY_STAGE ? stringY(g.stage + 1) + range(st.rng, T.DRY_BELOW[0], T.DRY_BELOW[1]) : null;
  // and its piece, between the two
  const pieceAt = first.y - way * range(st.rngExtra, T.PIECE_AT[0], T.PIECE_AT[1]);
  g.piece = g.stage + 1 >= T.PIECE_STAGE ? (swap ? formAt : pieceAt) : null;
  // a column of light through the ceiling, along the catapult's flight
  for (let my = y - T.CEIL_GAP - 30; my > first.y + 40; my -= 30) addMote(st, MID, my);
  g.stage++;
  g.string = stringY(g.stage);
  g.x = first.x; g.y = first.y; g.rad = radius(first); g.kind = 'rock'; g.py = null; g.slow = true;
  if (isLight(g.stage)) lightShaft(st, first);
}

// The shaft of light after the Surface: five calm rocks in a zigzag above the first block of
// the stage, arcs of light between all of them and a wreath around every second. Nothing
// stands beside them; a power-up that falls due waits for its end.
function lightShaft(st, first) {
  const g = st.gen;
  g.calmWas = g.calm;
  g.calm = { from: first.y, to: lightTop(g.stage), light: true };
  let prev = first;
  T.LIGHT_XS.forEach((x, i) => {
    const b = addBlock(st, { x, y: first.y - (i + 1) * T.LIGHT_DY, w: 30, beats: 4, dir: i % 2 ? 1 : -1, phase: range(st.rng, 0, Math.PI / 2), stage: g.stage, route: true, light: true });
    const a = { x: prev.x, y: prev.y, rad: radius(prev) }, c = { x: b.x, y: b.y, rad: radius(b) };
    motes(st, a, c);
    if (i % 2 === 0 && wreathFits(b)) wreath(st, b);
    advance(st, b, 'rock');
    prev = b;
  });
}

// Everything beside the route between the route blocks a and b: 0 to 2 side blocks, then
// points of light along the route. c is the route block after b (or null).
function band(st, a, b, c) {
  const r = st.rng, g = st.gen, dif = difficulty(g.stage);
  // inside a formation, a dry stretch or a shaft of light nothing stands beside the route
  const calm = [g.calm, g.calmWas].find((q) => q && a.y <= q.from && b.y >= q.to) || null;
  const n = calm ? 0 : pick(r, a.y > -T.EASY_START ? T.EASY_SIDE : T.SIDE_BLOCKS);
  for (let i = 0; i < n; i++) sideBlock(st, a, b, c, dif);
  let given = false;
  if (g.hold) {                                       // a power-up waits for a place at a wall, a few stretches long
    const kind = g.hold.kind;
    let done = !calm && !!c && !(c.form && !c.formStart) && wallGift(st, b, c, kind);      // never on a way inside a built stretch
    if (!done && !calm && kind === 'heart') done = given = farGift(st, a, b, c, kind);      // a heart takes the first hard place it finds
    if (!done && --g.hold.left <= 0 && !calm) { done = given = true; if (!farGift(st, a, b, c, kind) && !giftBlock(st, a, b, c, kind)) floatGift(st, a, b, kind); }
    if (done) { g.hold = null; g.nextPower = Math.min(g.nextPower, b.y - T.POWER_GAP[0]); }      // the next one keeps its distance from it
  } else if (b.y <= g.nextPower && !calm) {           // a power-up due inside a formation waits for its end
    let kind = pick(r, NO_HEART);
    if (b.y <= g.nextHeart) {                           // a heart is due
      kind = 'heart';
      g.nextHeart = b.y - range(st.rngExtra, T.HEART_GAP[0], T.HEART_GAP[1]);
    }
    given = placeGift(st, a, b, c, kind);
    // from where it fell due (y grows downward): a wait in a built stretch does not thin them out; but never close above this one
    g.nextPower = Math.min(Math.max(g.nextPower, b.y) - range(r, T.POWER_GAP[0], T.POWER_GAP[1]), b.y - 0.6 * T.POWER_GAP[0]);
  }
  // points of light along the route: the shaft of light has its own, long hops are always
  // traced, and a stretch with a trail by the wall has that instead
  if (!given && !(calm && calm.light) && g.trailFrom !== a.y && (chance(r, T.P_MOTES) || (calm && calm.trail))) motes(st, a, b);
}

// Puts a power-up that is due: near the route, far from it, or at a wall. A heart is never
// near. Where the chosen place has no room it takes the next easier one; one for a wall waits
// a few stretches for a place. The second random stream decides. Returns whether the stretch
// from a to b now has a power-up on or beside it.
function placeGift(st, a, b, c, kind) {
  const g = st.gen, roll = rand(st.rngExtra), [near, far] = T.P_GIFT;
  const want = roll < near ? 'near' : roll < near + far ? 'far' : 'wall';
  if (want === 'wall') {
    if (c && !(c.form && !c.formStart) && wallGift(st, b, c, kind)) return false;    // it floats beside the next stretch (never on a way inside a built one)
    g.hold = { kind, left: T.BANK_TRIES };
    return false;
  }
  if (want === 'far' && farGift(st, a, b, c, kind)) return true;
  if (kind === 'heart') { g.hold = { kind, left: 2 * T.BANK_TRIES }; return false; }      // a heart without room far out waits, twice as long as others, for a wall or for room
  if (!giftBlock(st, a, b, c, kind)) floatGift(st, a, b, kind);
  return true;
}

// No room beside the route: it floats in the middle of the free stretch between the two blocks.
function floatGift(st, a, b, kind) {
  const d = hypot(b.x - a.x, b.y - a.y), s = (a.rad + d - b.rad) / 2 / d;
  addPowerup(st, a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s, kind);
}

// Points of light along a way of straight legs, pts = [[x, y], …]: one every T.TRAIL_STEP,
// from `from` px after its beginning to `to` px before its end, none inside a block and none
// within 7 px of `hole` (where something else floats). It draws no random numbers.
function trail(st, pts, from, to, hole = null) {
  const near = rocks(st).slice(-24), legs = pts.slice(1).map((p, i) => ({ a: pts[i], b: p, len: hypot(p[0] - pts[i][0], p[1] - pts[i][1]) }));
  const total = legs.reduce((s, l) => s + l.len, 0);
  for (let s = from; s <= total - to; s += T.TRAIL_STEP) {
    let left = s, leg = legs[0];
    for (const l of legs) { leg = l; if (left <= l.len) break; left -= l.len; }
    const t = Math.min(1, left / leg.len), x = leg.a[0] + (leg.b[0] - leg.a[0]) * t, y = leg.a[1] + (leg.b[1] - leg.a[1]) * t;
    if (hole && hypot(hole.x - x, hole.y - y) < 7) continue;
    if (near.every((q) => hypot(q.x - x, q.y - y) > radius(q) + T.MOTE_R + 2)) { addMote(st, x, y); st.motes.at(-1).way = true; }      // way: it shows a way; no creature takes it
  }
}

// A straight way that the rocks placed later keep out of: the last four are remembered.
function keepFree(g, a, b) {
  g.lanes.push({ a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y } });
  if (g.lanes.length > 4) g.lanes.shift();
}

// A power-up far from the route: on a rock of its own, T.GIFT_FAR from the route block b it is
// reached from and well away from the next one, towards the wider side. A trail of light
// leads to it. From the stage of the enemies on a bat guards some of them: it flies through
// the shaft just above the rock. Returns whether there was room.
function farGift(st, a, b, c, kind) {
  const r = st.rngExtra, g = st.gen, dif = difficulty(g.stage), size = T.GIFT_SIZE, rad = size * Math.SQRT1_2;
  const lo = T.WALL + rad + 2, hi = T.VIEW_W - T.WALL - rad - 2, away = b.x < MID ? 1 : -1;
  for (let tries = 0; tries < 2 * T.GIFT_TRIES; tries++) {
    const d = range(r, T.GIFT_FAR[0], T.GIFT_FAR[1]), up = range(r, -0.3, 0.9), side = tries % 2 ? -away : away;
    const o = {
      w: size, beats: calmTurn(r, dif), dir: chance(r, 0.5) ? 1 : -1, phase: range(r, 0, Math.PI / 2),
      x: b.x + side * d * cos(up), y: b.y - d * sin(up), stage: g.stage, gift: kind, far: true,
    };
    if (o.x < lo || o.x > hi || !fits(st, o, a, b, c)) continue;
    if (c && hypot(c.x - o.x, c.y - o.y) < T.GIFT_APART) continue;
    if (rocks(st).some((q) => Math.abs(q.y - b.y) < 220 && !(q.x === b.x && q.y === b.y) && segDist(q.x, q.y, b, o) < radius(q) + T.R + 4)) continue;      // the flight to it is free
    addBlock(st, o);
    keepFree(g, b, o);
    trail(st, [[b.x, b.y], [o.x, o.y]], b.rad + 4, rad + 4);
    if (stageOf(o.y) >= T.ENEMY_STAGE && chance(r, T.P_GUARD)) st.enemies.push({ id: st.nextId++, kind: 'bat', y: o.y - T.GUARD_ABOVE, phase: range(r, 0, 2), guard: true });
    return true;
  }
  return false;
}

// A power-up at a wall: a flight from the route block b that meets a wall and goes on to the
// next route block c takes it on the way. It floats T.BANK_OFF after the wall on that way, and
// a trail of light shows the way. Both legs are free of blocks and stay free, and nothing
// grows on the wall there. Returns whether such a way exists here.
function wallGift(st, b, c, kind) {
  const g = st.gen, lo = T.WALL + T.R, hi = T.VIEW_W - T.WALL - T.R, crad = radius(c);
  const others = rocks(st).filter((q) => Math.abs(q.y - b.y) < 220 && !(q.x === b.x && q.y === b.y) && q !== c);
  for (const side of b.x + c.x < T.VIEW_W ? [0, 1] : [1, 0]) {      // the nearer wall first
    const wx = side ? hi : lo, db = Math.abs(b.x - wx), dc = Math.abs(c.x - wx);
    const len = hypot(db + dc, b.y - c.y);
    if (len < T.BANK_MIN || len > T.BANK_MAX || db < b.rad + 8 || dc < crad + 8) continue;
    const m = { x: wx, y: b.y + (c.y - b.y) * db / (db + dc) }, out = hypot(c.x - m.x, c.y - m.y);      // where the flight meets the wall
    const p = { x: m.x + (c.x - m.x) / out * T.BANK_OFF, y: m.y + (c.y - m.y) / out * T.BANK_OFF };
    if (out - T.BANK_OFF < crad + T.POWER_R) continue;      // the rock it leads to stands so close to the wall that the power-up would float inside it
    if (others.some((q) => Math.min(segDist(q.x, q.y, b, m), segDist(q.x, q.y, m, c)) < radius(q) + T.R + 4)) continue;
    if (st.hazards.some((z) => z.side === side && Math.abs(z.y - m.y) < T.BANK_CLEAR + z.h / 2)) continue;
    addPowerup(st, p.x, p.y, kind);
    st.powerups.at(-1).wall = true;
    keepFree(g, b, m); keepFree(g, m, c);
    g.banks.push({ side, y: m.y });
    if (g.banks.length > 6) g.banks.shift();
    g.trailFrom = b.y;
    trail(st, [[b.x, b.y], [m.x, m.y], [c.x, c.y]], b.rad + 6, crad + 6, p);
    return true;
  }
  return false;
}

function sideBlock(st, a, b, c, dif) {
  const r = st.rng, g = st.gen, kinds = pool(levelAt(g.stage, a.y));      // the lower end of the stretch: nothing comes before its level
  const cap = kinds.includes('cap') && chance(r, T.P_CAP);
  for (let tries = 0; tries < 4; tries++) {
    let o;
    if (cap) {
      // a mushroom cap grows from a wall and leans into the shaft
      const left = chance(r, 0.5);
      o = { kind: 'cap', w: T.CAP_W, h: T.CAP_H, beats: 0, dir: 1, phase: left ? T.CAP_TILT : -T.CAP_TILT, x: left ? T.WALL + T.CAP_W / 2 : T.VIEW_W - T.WALL - T.CAP_W / 2 };
    } else {
      const size = pick(r, T.SIZES), rad = size * Math.SQRT1_2;
      o = { w: size, beats: turn(r, dif), dir: chance(r, 0.5) ? 1 : -1, phase: range(r, 0, Math.PI / 2), x: range(r, T.WALL + rad + 2, T.VIEW_W - T.WALL - rad - 2) };
      if (kinds.includes('spike') && chance(r, T.P_SIDE_SPIKES)) o.spikes = spikes(r);
    }
    o.y = range(r, b.y, a.y);
    o.stage = g.stage;
    if (!fits(st, o, a, b, c)) continue;
    const made = addBlock(st, o);
    if (!cap && !o.spikes && wreathFits(made) && chance(st.rngExtra, T.P_WREATH)) wreath(st, made);
    return;
  }
}

// A power-up on a block of its own beside the route: a plain rock, close
// enough to the route block b to be reached from it, and back from it. Taking it is a detour.
// The second random stream places it and draws nothing from the first. The rocks beside the
// route that come after it must keep clear of it, so from there on a seed may go another way
// than it would without the power-up. Returns whether there was room.
function giftBlock(st, a, b, c, kind) {
  const r = st.rngExtra, g = st.gen, dif = difficulty(g.stage), size = T.GIFT_SIZE, rad = size * Math.SQRT1_2;
  const lo = T.WALL + rad + 2, hi = T.VIEW_W - T.WALL - rad - 2, away = b.x < MID ? 1 : -1;      // first towards the wider side
  for (let tries = 0; tries < T.GIFT_TRIES; tries++) {
    const d = range(r, b.rad + rad + T.GAP_CLEAR, T.GIFT_REACH), up = range(r, -0.4, 0.7), side = tries % 2 ? -away : away;
    const o = {
      w: size, beats: calmTurn(r, dif), dir: chance(r, 0.5) ? 1 : -1, phase: range(r, 0, Math.PI / 2),
      x: b.x + side * d * cos(up), y: b.y - d * sin(up), stage: g.stage, gift: kind,
    };
    if (o.x < lo || o.x > hi || !fits(st, o, a, b, c)) continue;
    addBlock(st, o);
    return true;
  }
  return false;
}

// Whether a wreath around a rock stays clear of the cave walls.
export function wreathFits(b) {
  const d = radius(b) + T.MOTE_R + 1;
  return b.x - d > T.WALL + T.MOTE_R && b.x + d < T.VIEW_W - T.WALL - T.MOTE_R;
}

// A wreath of light around a side rock: who lands there sweeps it up while the rock turns.
function wreath(st, b) {
  const turn = range(st.rngExtra, 0, Math.PI * 2), d = radius(b) + T.MOTE_R + 1;      // just outside the circle the rock sweeps
  for (let i = 0; i < T.WREATH; i++) {
    const a = turn + i * Math.PI * 2 / T.WREATH;
    addMote(st, b.x + cos(a) * d, b.y + sin(a) * d);
  }
}

function segDist(px, py, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = clamp(((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy), 0, 1);
  return hypot(px - a.x - t * vx, py - a.y - t * vy);
}

// A side block must leave the route free, keep clear of every other block and stay out of
// the approach to the string.
function fits(st, o, a, b, c) {
  const rad = radius(o);
  if (o.y - rad < st.gen.string + T.GATE_NEAR[0]) return false;
  if (segDist(o.x, o.y, a, b) < rad + T.R + 4) return false;
  if (c && segDist(o.x, o.y, b, c) < rad + T.R + 4) return false;
  for (const q of rocks(st).slice(-16)) if (hypot(q.x - o.x, q.y - o.y) < rad + radius(q) + T.GAP_CLEAR) return false;
  if (st.gen.lanes.some((l) => segDist(o.x, o.y, l.a, l.b) < rad + T.R + 4)) return false;      // the ways to the last power-ups stay free
  return true;
}

// Points of light in a slight arc from a to b.
function motes(st, a, b) {
  const r = st.rng, dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy);
  const curve = chance(r, T.P_MOTE_CURVE), bend = curve ? range(r, T.MOTE_CURVE[0], T.MOTE_CURVE[1]) * (chance(r, 0.5) ? 1 : -1) : range(r, -T.MOTE_BEND, T.MOTE_BEND);
  const from = a.rad + 6, to = d - b.rad - 6, near = rocks(st).slice(-16);
  for (let s = from; s <= to; s += T.MOTE_STEP) {
    const off = sin(Math.PI * (s - from) / Math.max(1, to - from)) * bend;
    const x = a.x + dx * s / d - dy / d * off, y = a.y + dy * s / d + dx / d * off;
    if (near.every((q) => hypot(q.x - x, q.y - y) > radius(q) + T.MOTE_R + 2)) addMote(st, x, y);
  }
}

export function addPowerup(st, x, y, kind) {
  st.powerups.push({ id: st.nextId++, x, y, kind });
}

// The stage a height lies in: stage n reaches from its first block at −stageBase(n) up
// to the first block of the next stage.
function stageOf(y) { return stageAt(Math.max(0, -y)); }

// Strings, ceilings and first blocks stay free of dangers. For a height closer than `below`
// under the string of its stage (or anywhere above that string), or closer than `above` over
// the first block of its own stage, this gives the y of the first block the height has to
// rise over. For a free height it gives null.
function blockedBy(y, below, above) {
  const n = stageOf(y), first = lightTop(n);           // a shaft of light stays free like the first block
  if (y > first - above) return first;
  if (y < stringY(n) + below) return lightTop(n + 1);
  return null;
}

// How far the difficulty has grown at a stage: 0 at the grade of stage `from`, 1 from the grade HARD_STAGE on.
function grown(stage, from) { return Math.min(1, Math.max(0, (grade(stage) - grade(from)) / (T.HARD_STAGE - grade(from)))); }

// The kinds a stage shows of those that cost a heart: at most two of what its biome and its
// number allow, drawn once. The bat is at home everywhere and comes on top of them. A kind that
// lurks takes the place of one that crosses the shaft: where it finds no place, a bat comes.
const HOME = (kind, stage) => { const s = T.CREATURES[kind]; return (s.biome < 0 || s.biome === biomeOf(stage)) && stage >= s.from; };
function castOf(st, stage) {
  const g = st.gen;
  if (!g.cast[stage]) {
    const all = Object.keys(T.CREATURES).filter((k) => k !== 'bat' && T.CREATURES[k].hurts && !T.CREATURES[k].own && !T.CREATURES[k].fog && HOME(k, stage)), cast = [];
    while (cast.length < T.CAST && all.length) cast.push(all.splice(Math.floor(rand(st.rngLife) * all.length), 1)[0]);
    g.cast[stage] = cast;
    delete g.cast[stage - 3];
  }
  return g.cast[stage];
}

// Whether a creature that keeps to a place has room at (x, y): clear of every rock, by `room`,
// also where the rock's rail or wings carry it, and `tall` up and down for one that rises and sinks.
function roomFor(st, x, y, room, tall = 0) {
  if (x < T.WALL + room || x > T.VIEW_W - T.WALL - room) return false;
  return st.blocks.every((b) => {
    if (Math.abs(b.y - y) > 160) return true;
    const reach = radius(b) + room + (b.fly ? T.FLYER_X : 0);
    return [-tall, 0, tall].every((dy) => hypot(b.x - x, b.y - (y + dy)) >= reach);
  });
}

// The creatures: those that cross the shaft at the heights planned for them, and those that
// keep to a place, once the rocks and lights around that place are there. They draw from a
// stream of their own.
function life(st) {
  const g = st.gen, q = st.rngLife;
  while (g.nextEnemy >= g.y) {
    let y = g.nextEnemy;
    const first = blockedBy(y, T.ENEMY_CLEAR, T.ENEMY_CLEAR);
    // moved out of the free stretch: somewhere above the first block, not always at the same spot
    if (first !== null) y = first - range(q, T.ENEMY_FIRST[0], T.ENEMY_FIRST[1]);
    // nor through a piece, which asks for an exact launch: above it then, as above a first block
    const piece = g.pieces.find((p) => y < p.from + T.ENEMY_CLEAR && y > p.to - T.ENEMY_CLEAR);
    if (piece) y = piece.to - T.ENEMY_CLEAR - range(q, 0, T.ENEMY_FIRST[1] - T.ENEMY_FIRST[0]);
    // the same draws whatever the stage shows
    const cast = castOf(st, stageOf(y)), bat = chance(q, T.P_BAT), which = rand(q), phase = range(q, 0, 2), x = range(q, T.WALL + 22, T.VIEW_W - T.WALL - 22), aux = rand(q);
    const kind = bat || !cast.length ? 'bat' : cast[Math.floor(which * cast.length)];
    if (T.CREATURES[kind].cross) st.enemies.push(crosser(st, kind, y, phase));
    else g.life.push({ kind, y, x, phase: aux, spare: phase });      // one that lurks: it waits for its place to be built
    const t = grown(stageOf(y), T.ENEMY_STAGE);
    g.nextEnemy = y - (T.ENEMY_GAP[0] + (T.ENEMY_GAP[1] - T.ENEMY_GAP[0]) * t) * range(q, 1 - T.ENEMY_SPREAD, 1 + T.ENEMY_SPREAD);
  }
  // Those that keep to a place are planned when their stage begins: once or twice each.
  for (; g.lifeStage <= stageOf(g.y); g.lifeStage++) {
    const n = g.lifeStage;
    for (const kind of Object.keys(T.CREATURES)) {
      if (T.CREATURES[kind].cross || T.CREATURES[kind].lurk || T.CREATURES[kind].fog) continue;      // those come in the place of a bat, or out of the fog
      const twice = chance(q, T.P_TWICE), spots = [0, 1].map(() => ({ kind, y: -stageBase(n) - range(q, 0.15, 0.9) * stageRoute(n), x: range(q, T.WALL + 22, T.VIEW_W - T.WALL - 22), phase: rand(q) }));
      if (HOME(kind, n)) g.life.push(...spots.slice(0, twice ? 2 : 1));
    }
  }
  // They follow the route at a distance, as the growths do: every rock and light around them
  // is there. Those on a wall wait a little longer, until every growth around them is there too.
  const settled = g.py === null ? Infinity : g.py + T.HAZARD_LAG;
  g.life = g.life.filter((it) => { if (it.y < settled + (WALLED.includes(it.kind) || it.kind === 'observer' ? T.WALL_LAG : 0)) return true; settle(st, it); return false; });
}
const WALLED = ['crab', 'owl', 'opi'];
// One that crosses the shaft at a height.
const crosser = (st, kind, y, phase) => ({ id: st.nextId++, kind, y, phase, ...(kind === 'hawk' ? { t0: -1, off: 0 } : {}) });

// A free stretch of wall near a height, for a creature that reaches d into the shaft and is h
// high: clear of every rock and of the way between two route rocks (as a growth is), of every
// growth, of where a flight to a power-up meets the wall, and of its own kind. first: the wall
// to try first. Returns { side, y } or null.
function wallSpot(st, y, d, h, first, free) {
  for (let at = y; at > y - 4 * T.HAZARD_STEP; at -= T.HAZARD_STEP) {
    if (!free(at)) break;
    const near = rocks(st).filter((b) => Math.abs(b.y - at) <= 160), route = near.filter((b) => b.route);
    for (const side of [first, 1 - first]) {
      const x0 = side ? T.VIEW_W - T.WALL - d : T.WALL, x1 = x0 + d, y0 = at - h / 2, y1 = at + h / 2;
      let ok = near.every((b) => hypot(b.x - clamp(b.x, x0, x1), b.y - clamp(b.y, y0, y1)) >= radius(b) + T.HAZARD_ROOM)
        && !st.gen.banks.some((k) => k.side === side && Math.abs(k.y - at) < T.BANK_CLEAR + h / 2)
        && !st.hazards.some((z) => z.side === side && Math.abs(z.y - at) < (z.h + h) / 2 + T.WALL_APART)
        && !st.enemies.some((e) => WALLED.includes(e.kind) && Math.abs(e.y - at) < h / 2 + 3 * T.WALL_APART);
      for (let i = 1; ok && i < route.length; i++) {
        const a = route[i - 1], b = route[i];
        if (a.stage !== b.stage) continue;
        const tube = Math.max(radius(a), radius(b)) + T.HAZARD_ROOM;
        ok = [[x0, y0], [x1, y0], [x0, at], [x1, at], [x0, y1], [x1, y1]].every(([px, py]) => segDist(px, py, a, b) >= tube);
      }
      if (ok) return { side, y: at };
    }
  }
  return null;
}

// Puts a creature at its place, or leaves it out where there is none for it.
function settle(st, it) {
  const g = st.gen, { kind, y } = it;
  // strings, ceilings, first blocks and shafts of light stay free, and so does a piece
  const free = (at) => blockedBy(at, T.ENEMY_CLEAR, T.ENEMY_CLEAR) === null && !g.pieces.some((p) => at < p.from + T.ENEMY_CLEAR && at > p.to - T.ENEMY_CLEAR);
  if (!free(y)) return;
  // the light nearest to its height that shows no way to a power-up
  const nearest = (ok) => { let best = null, least = 80; for (const m of st.motes) { const d = Math.abs(m.y - y); if (d < least && !m.way && free(m.y - 6) && free(m.y) && ok(m)) { least = d; best = m; } } return best; };
  const s = T.CREATURES[kind], wall = (side) => (side ? T.VIEW_W - T.WALL : T.WALL);
  // a plain rock near its height that carries nothing yet: not on a rail, not winged, no power-up, no icicles, not part of a built stretch
  const plain = (b) => b.kind === 'rock' && !b.rail && !b.fly && !b.gift && !b.spikes && !b.form && !b.light && free(b.y) && !st.enemies.some((e) => e.block === b.id);
  const rockNear = (ok) => rocks(st).filter((b) => Math.abs(b.y - y) <= T.LURK_REACH && plain(b) && ok(b)).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
  const spare = () => st.enemies.push(crosser(st, 'bat', y, it.spare));      // no place for it here: a bat instead
  if (kind === 'spider') {                               // under a rock, with room for its swing
    const thread = s.thread[0] + (s.thread[1] - s.thread[0]) * it.phase, lenOf = (b) => radius(b) + thread;
    const b = rockNear((r) => [-s.swing, 0, s.swing].every((a) => {
      const sx = r.x + sin(a) * lenOf(r), sy = r.y + cos(a) * lenOf(r);
      return sx >= T.WALL + s.r + 4 && sx <= T.VIEW_W - T.WALL - s.r - 4 && free(sy) && st.blocks.every((o) => o === r || Math.abs(o.y - sy) > 160 || hypot(o.x - sx, o.y - sy) >= radius(o) + s.r + T.LURK_ROOM + (o.fly ? T.FLYER_X : 0));
    }));
    if (b) st.enemies.push({ id: st.nextId++, kind, block: b.id, ax: b.x, ay: b.y, len: lenOf(b), phase: it.phase, x: b.x, y: b.y + lenOf(b) });
    else spare();
  } else if (kind === 'newt') {                          // on a rock that is large enough and does not turn fast
    const b = rockNear((r) => r.w >= s.size && r.h >= s.size && r.beats >= 4);
    if (b) st.enemies.push({ id: st.nextId++, kind, block: b.id, x: b.x, y: b.y, phase: it.phase });
    else spare();
  } else if (kind === 'crab' || kind === 'owl') {        // on a free stretch of wall
    const at = wallSpot(st, y, kind === 'crab' ? s.d + s.snap : s.perch + s.r, kind === 'crab' ? s.h : 2 * s.r + 6, it.x < MID ? 0 : 1, free);
    if (!at) spare();
    else if (kind === 'crab') st.enemies.push({ id: st.nextId++, kind, side: at.side, x: wall(at.side), y: at.y, phase: it.phase });
    else st.enemies.push({ id: st.nextId++, kind, side: at.side, x: wall(at.side) + (at.side ? -s.perch : s.perch), y: at.y, t0: -1, seen: 0 });
  } else if (kind === 'observer') {                      // in free space beside a wall, its beam towards the other
    const first = it.x < MID ? 0 : 1, at = (side) => (side ? T.VIEW_W - T.WALL - s.off : T.WALL + s.off);
    const side = [first, 1 - first].find((v) => roomFor(st, at(v), y, s.r + T.LURK_ROOM) && !st.hazards.some((z) => z.side === v && Math.abs(z.y - y) < s.r + z.h / 2 + T.WALL_APART));      // not in front of a growth
    if (side !== undefined) st.enemies.push({ id: st.nextId++, kind, side, x: at(side), y, phase: it.phase });
    else spare();
  } else if (kind === 'opi') {                           // out of a free stretch of wall, with room below its root for its bow
    let at = null;                                       // it needs much wall: a little higher or lower will do as well
    for (const off of [0, 70, -70, 140]) if (!at && free(y + off)) at = wallSpot(st, y + off + s.drop, s.d, s.h, it.x < MID ? 0 : 1, free);
    if (at) st.enemies.push({ id: st.nextId++, kind, side: at.side, x: wall(at.side), y: at.y - s.drop, phase: it.phase });
  } else if (kind === 'void') {                          // in free space
    const x = [it.x, T.VIEW_W - it.x, MID].find((v) => roomFor(st, v, y, s.r + T.LURK_ROOM));
    if (x !== undefined) st.enemies.push({ id: st.nextId++, kind, x, y, cx: x, cy: y });
    else spare();
  } else if (kind === 'jelly') {
    const x = [it.x, T.VIEW_W - it.x, MID, MID - 40, MID + 40].find((v) => roomFor(st, v, y, s.r + T.JELLY_ROOM, s.rise));
    if (x !== undefined) st.enemies.push({ id: st.nextId++, kind, x, y, phase: it.phase });
  } else if (kind === 'moth') {                          // beside a row of lights, if there is one
    const m = nearest(() => true), x = m ? Math.max(T.WALL + 16, Math.min(T.VIEW_W - T.WALL - 16, m.x + (it.x < MID ? -8 : 8))) : it.x;
    st.enemies.push({ id: st.nextId++, kind, x, y: m ? m.y - 6 : y });
  } else if (kind === 'wisp') {                          // in place of a light in the middle of a row: lights on both sides of it, and no rock so near that a launch from it must take it
    const beside = (c) => st.motes.filter((o) => o !== c && !o.way && hypot(o.x - c.x, o.y - c.y) <= T.MOTE_STEP + 4).length >= 2;
    const m = nearest((c) => beside(c) && st.blocks.every((b) => hypot(b.x - c.x, b.y - c.y) >= radius(b) + T.WISP_ROOM));
    if (!m) return;
    st.motes.splice(st.motes.indexOf(m), 1);
    st.enemies.push({ id: st.nextId++, kind, x: m.x, y: m.y });
  }
}

// What was added after the first play test, up to the height the route has reached. It
// draws from the second random stream, so the blocks of a seed stay what they were.
function dangers(st) {
  const g = st.gen, r = st.rngExtra;
  // A winged rock, now and then: put in the middle of the shaft, it wanders from there. Not
  // where a piece asks for an exact launch, nor in a shaft of light.
  while (g.nextFlyer >= g.y) {
    let y = g.nextFlyer;
    const piece = g.pieces.find((q) => y < q.from + T.FLYER_Y && y > q.to - T.FLYER_Y);
    if (piece) y = piece.to - T.FLYER_Y - range(r, 0, 40);
    const off = () => range(r, 0.88, 1.14), swing = (beats) => beats.map((b) => b * off());
    if (!(g.calm && g.calm.light && y <= g.calm.from && y >= g.calm.to)) {
      addBlock(st, {
        x: MID, y, w: T.FLYER_SIZE, beats: T.FLYER_TURN, dir: chance(r, 0.5) ? 1 : -1, phase: range(r, 0, Math.PI / 2), stage: stageOf(y),
        fly: { bx: swing(T.FLYER_BEATS[0]), by: swing(T.FLYER_BEATS[1]), px: [rand(r), rand(r)], py: [rand(r), rand(r)] },
      });
    }
    g.nextFlyer = y - stageRoute(stageOf(y)) * range(r, T.FLYER_GAP[0], T.FLYER_GAP[1]);
  }
  // A growth needs every block around it to be there already. The side blocks of a stretch
  // of route come two route blocks later, so growths follow the route at a distance.
  const settled = g.py === null ? Infinity : g.py + T.HAZARD_LAG;
  while (g.nextHazard >= settled) {
    let y = g.nextHazard;
    const first = blockedBy(y, T.HAZARD_BELOW, T.HAZARD_ABOVE);
    if (first !== null) {
      y = first - range(r, T.HAZARD_FIRST[0], T.HAZARD_FIRST[1]);
      if (y < settled) { g.nextHazard = y; break; }     // past the end of the stage: its turn comes later
    }
    const at = growth(st, y, settled);
    g.nextHazard = at - (T.HAZARD_GAP[0] + (T.HAZARD_GAP[1] - T.HAZARD_GAP[0]) * grown(stageOf(y), 1)) * range(r, 1 - T.HAZARD_SPREAD, 1 + T.HAZARD_SPREAD);
  }
  life(st);                                              // the creatures last: those on a wall see every growth around them
}

// One growth at about height y, on a wall where it is in nobody's way. Beside every block
// the seeker keeps room: neither standing on it nor right after a launch can he touch the
// growth. And the flight from one route block to the next stays free: nothing reaches into
// the tube around the line between them. Where neither wall is free it tries a little
// higher, three times; then this height stays empty. Returns the height it took (or y).
function growth(st, y, settled) {
  const r = st.rngExtra;
  const d = Math.round(range(r, T.HAZARD_D[0], T.HAZARD_D[1])), h = 2 * Math.round(range(r, T.HAZARD_H[0], T.HAZARD_H[1]) / 2);
  const first = chance(r, 0.5) ? 1 : 0;
  for (let at = y; at > y - 4 * T.HAZARD_STEP && at >= settled; at -= T.HAZARD_STEP) {
    if (blockedBy(at, T.HAZARD_BELOW, T.HAZARD_ABOVE) !== null) break;
    const near = rocks(st).filter((b) => Math.abs(b.y - at) <= 160), route = near.filter((b) => b.route);
    for (const side of [first, 1 - first]) {
      const x0 = side ? T.VIEW_W - T.WALL - d : T.WALL, x1 = x0 + d, y0 = at - h / 2, y1 = at + h / 2;
      let free = near.every((b) => hypot(b.x - clamp(b.x, x0, x1), b.y - clamp(b.y, y0, y1)) >= radius(b) + T.HAZARD_ROOM)
        && !st.gen.banks.some((k) => k.side === side && Math.abs(k.y - at) < T.BANK_CLEAR + h / 2);      // nor where a flight to a power-up meets the wall
      for (let i = 1; free && i < route.length; i++) {
        const a = route[i - 1], b = route[i];
        if (a.stage !== b.stage) continue;                // the catapult bridges this gap
        const tube = Math.max(radius(a), radius(b)) + T.HAZARD_ROOM;
        free = [[x0, y0], [x1, y0], [x0, at], [x1, at], [x0, y1], [x1, y1]].every(([px, py]) => segDist(px, py, a, b) >= tube);
      }
      if (free) { st.hazards.push({ id: st.nextId++, side, y: at, d, h, stage: stageOf(at) }); return at; }
    }
  }
  return y;
}
