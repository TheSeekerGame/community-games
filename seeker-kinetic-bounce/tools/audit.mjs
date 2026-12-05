// Measures how the game plays: models of players play the real simulation and are counted.
// Not part of the game. It changes nothing: numbers given as "tune" live in memory only.
//
//   node tools/audit.mjs <models> [seeds] [minutes] [tune] [label]
//     models   comma separated, see MODELS below                e.g. hastyAvg,average
//     seeds    first-last                                       default 1-50
//     minutes  a run is cut off after this much game time       default 20
//     tune     JSON merged into the numbers of src/tuning.js    e.g. '{"FLOOD_FAR":150}'
//     label    names the files of this trial                    default "now"
//   node tools/audit.mjs windows [seeds] [stage]    the time windows of every hop up to that stage
//   node tools/audit.mjs elements [seeds] [stages]  what the generator puts into each stage
//   node tools/audit.mjs sprint <models> [seeds]     the times of sprints (two stages on time, 3 s a hit)
//
// Every run is written as one line of JSON to shots/audit/<label>-<model>.jsonl; the table on
// the screen is made from those lines. A model with patience needs about a second for a minute
// of game time; run several models as several processes.
//
// A model knows, for where the seeker stands, every span of time in which a launch ends well:
// on a block not stood on before, higher up, without a hit. The models differ in their hands
// (how far a press strays from the middle of that span, and how soon after a landing it can
// come) and in their patience (the first span, or one that is wide enough for those hands).
// A model that winds also knows the spans it would get by holding the button from the moment
// it can react, and takes whichever of the two ways lets it launch sooner. A model that
// collects goes for a power-up first, whenever a launch that takes one is wide enough for it.
// People do not know those spans exactly and they learn, so the numbers hold for the models.
// What can be trusted is how they compare: hasty against patient, stage against stage, one
// cause against another, and what a changed number does.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { T } from '../src/tuning.js';
import { createRun, step, cloneRun, poseAt, blockById, sprintTime, clock } from '../src/sim.js';
import { extend } from '../src/gen.js';
import { stageAt, stageBase } from '../src/stages.js';
import { sideNormal } from '../src/geom.js';

const NONE = { press: false }, PRESS = { press: true };
const FLIGHT = 420;        // the longest flight that is followed, in ticks
const HORIZON = 700;       // how far ahead a model looks: more than a turn of the slowest block

// sigma, react, min: in ticks (1/96 s). kind 'spam' presses on a fixed beat, kind 'up' when the
// aim points upward within deg degrees.
export const MODELS = {
  perfect: { kind: 'human', sigma: 0, react: 0, min: 6 },
  expert: { kind: 'human', sigma: 2, react: 16, min: 12 },       // 21 ms, 170 ms, waits for 125 ms
  skilled: { kind: 'human', sigma: 4, react: 24, min: 20 },      // 42 ms, 250 ms, 210 ms
  average: { kind: 'human', sigma: 7, react: 32, min: 32 },      // 73 ms, 330 ms, 330 ms
  novice: { kind: 'human', sigma: 11, react: 40, min: 44 },      // 115 ms, 420 ms, 460 ms
  hasty: { kind: 'human', sigma: 4, react: 24, min: 2 },         // skilled hands, the first span
  hastyAvg: { kind: 'human', sigma: 7, react: 32, min: 2 },      // average hands, the first span
  hastyNov: { kind: 'human', sigma: 11, react: 40, min: 2 },     // a novice's hands, the first span
  patientAvg: { kind: 'human', sigma: 7, react: 32, min: 60 },   // average hands, waits for 625 ms
  windNov: { kind: 'human', sigma: 11, react: 40, min: 44, wind: true },      // the patient models, winding up when it is quicker
  windAvg: { kind: 'human', sigma: 7, react: 32, min: 32, wind: true },
  windSkilled: { kind: 'human', sigma: 4, react: 24, min: 20, wind: true },
  windExpert: { kind: 'human', sigma: 2, react: 16, min: 12, wind: true },
  windHastyAvg: { kind: 'human', sigma: 7, react: 32, min: 2, wind: true },   // average hands, the first span either way
  collectAvg: { kind: 'human', sigma: 7, react: 32, min: 32, collect: true },         // the patient models, going for power-ups
  collectSkilled: { kind: 'human', sigma: 4, react: 24, min: 20, collect: true },
  collectHastyAvg: { kind: 'human', sigma: 7, react: 32, min: 2, collect: true },
  instant: { kind: 'spam', every: 1 },                           // hammering: launches the moment he lands
  every24: { kind: 'spam', every: 24 },                          // four presses a second
  every96: { kind: 'spam', every: 96 },                          // one press a second
  up30: { kind: 'up', deg: 30, react: 12 },
  up45: { kind: 'up', deg: 45, react: 12 },
  up60: { kind: 'up', deg: 60, react: 12 },
};

// Random numbers of the model's own, so the run's stay untouched.
function rngOf(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r) {
  let u = 0;
  while (!u) u = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

// Launches now, in a copy, and says how the flight ends. first: the input that launches (a
// tap, or the button coming up).
function tryLaunch(st, first = PRESS) {
  const c = cloneRun(st), y0 = c.seeker.y, hearts = c.hearts;
  let fresh = false, took = false;
  const watch = (ev) => { for (const e of ev) { if (e.type === 'land') fresh = e.fresh; else if (e.type === 'powerup') took = true; } };
  watch(step(c, first));
  for (let i = 0; i < FLIGHT && (c.mode === 'fly' || c.mode === 'surge'); i++) watch(step(c, NONE));
  const hurt = hearts - c.hearts, gain = y0 - c.seeker.y, caught = c.mode === 'tether';
  return {
    good: hurt === 0 && (caught || (c.mode === 'ride' && fresh && gain > 12)),
    gift: hurt === 0 && took && c.mode !== 'fly' && c.mode !== 'dead',      // it takes a power-up and ends on a block (or at the string)
    value: gain - hurt * 5000 + (caught ? 500 : 0) - (c.mode === 'fly' ? 300 : 0),
  };
}

// Tries the waits 0, every, 2 every … and says for each whether a launch then ends well.
// stop(a, b): asked when a good span from wait a to wait b has closed; true ends the scan.
function scan(st, horizon, every, stop = null) {
  const wait = cloneRun(st), out = [];
  let a = -1, b = -1;
  for (let w = 0; w < horizon; w += every) {
    if (w) for (let i = 0; i < every; i++) step(wait, NONE);
    if (wait.mode !== 'ride' || wait.hearts < st.hearts) break;      // the ice gave way, or waiting on would hurt
    const r = tryLaunch(wait);
    out.push({ w, good: r.good, gift: r.gift, value: r.value });
    if (r.good) { if (a < 0) a = w; b = w; } else if (a >= 0) { if (stop && stop(a, b)) break; a = -1; }
  }
  return out;
}

// The same for a seeker who takes hold after `from` ticks and keeps the button down: for every
// later tick, whether letting go then ends well.
function scanWound(st, horizon, every, from, stop = null) {
  const wait = cloneRun(st), out = [];
  let a = -1, b = -1;
  for (let w = 0; w < horizon; w++) {
    if (wait.mode !== 'ride' || wait.hearts < st.hearts) break;
    if (w >= from && (w - from) % every === 0) {
      const r = tryLaunch(wait, { press: false, hold: false });
      out.push({ w, good: r.good, value: r.value });
      if (r.good) { if (a < 0) a = w; b = w; } else if (a >= 0) { if (stop && stop(a, b)) break; a = -1; }
    }
    step(wait, w < from ? NONE : { press: w === from, hold: true });
  }
  return out;
}

// The spans of a scan in which a launch ends well (or, with key 'gift', takes a power-up):
// { a, b, width } in ticks.
function spans(sc, every, key = 'good') {
  const out = [];
  let cur = null;
  for (const s of sc) {
    if (!s[key]) { cur = null; continue; }
    if (!cur) { cur = { a: s.w, b: s.w }; out.push(cur); } else cur.b = s.w;
  }
  for (const w of out) w.width = w.b - w.a + every;
  return out;
}

// The span a model takes out of a scan: the first that is wide enough for it, else the widest.
// Returns { at, width } with at in the middle of the span, on a wait that was tried, or null.
function choose(sc, p, key = 'good') {
  const ws = spans(sc, 2, key).filter((w) => w.b >= p.react).map((w) => ({ a: Math.max(w.a, p.react), b: w.b }));
  for (const w of ws) w.width = w.b - w.a + 2;
  let pick = ws.find((w) => w.width >= p.min) || null;
  if (!pick && ws.length) pick = ws.reduce((x, y) => (y.width > x.width ? y : x));
  return pick && { at: Math.max(pick.a, pick.a + 2 * Math.round((pick.b - pick.a) / 4)), width: pick.width, enough: pick.width >= p.min };
}

// When the model presses, counted in ticks from now, and how wide the span is that it chose
// (0: there was none, it takes the launch that loses least). from: the tick on which it takes
// hold to wind the block up (−1: it taps).
function decide(st, p, rnd) {
  const wide = (a, b) => b >= p.react && b - Math.max(a, p.react) + 2 >= p.min;
  // a model that collects looks at every wait of a full turn of the slowest block, so that no power-up in reach escapes it
  const sc = p.collect ? scan(st, 9 * T.BEAT, 2) : scan(st, HORIZON, 2, wide), tap = choose(sc, p);
  let pick = tap, from = -1;
  if (p.collect) {
    const gift = choose(sc, p, 'gift');
    if (gift && gift.enough) return { at: Math.max(0, Math.round(gift.at + gauss(rnd) * p.sigma)), width: gift.width, from: -1, gift: true };
  }
  if (p.wind && T.WIND) {
    const wound = choose(scanWound(st, HORIZON, 2, p.react, wide), p);
    // the way that launches sooner, as long as its span is wide enough for these hands (or neither is)
    if (wound && (!tap || (wound.enough >= tap.enough && wound.at < tap.at) || (wound.enough && !tap.enough))) { pick = wound; from = p.react; }
  }
  let target = p.react, width = 0;
  if (pick) { target = pick.at; width = pick.width; } else {
    let best = -Infinity;
    for (const s of sc) if (s.w >= p.react && s.value > best) { best = s.value; target = s.w; }
    if (best === -Infinity) for (const s of sc) if (s.value > best) { best = s.value; target = s.w; }
  }
  const at = Math.max(0, Math.round(target + gauss(rnd) * p.sigma));
  return { at: from < 0 ? at : Math.max(from + 1, at), width, from };
}

// Plays one run and counts. opts.run: options of createRun; opts.toStage: stop on reaching it.
export function play(seed, model, maxTicks, opts = {}) {
  const p = MODELS[model], rnd = rngOf(seed * 7919 + 17);
  if (!p) throw new Error(`No model "${model}". There are: ${Object.keys(MODELS).join(', ')}`);
  const st = createRun(seed, opts.run || {});
  const m = {
    seed, model, ticks: 0, ride: 0, fly: 0, other: 0, hops: 0, waits: [], widths: [], plans: 0, noSpan: 0, wound: 0, detours: 0,
    hurt: {}, hurtStage: {}, hurtWhere: {}, firstHurt: null,
    pts: { meter: 0, mote: 0, stage: 0, time: 0, unhurt: 0, clean: 0, surge: 0, heart: 0 }, motes: 0, powers: {}, shares: [], clean: 0,
    multTicks: [0, 0, 0, 0, 0, 0], chainMax: 0, gapHist: [0, 0, 0, 0, 0], stageAt: {},
    lands: 0, fresh: 0, outcome: { up: 0, same: 0, hurt: 0 }, geysers: 0, bounces: 0,
  };
  const moteAt = new Map(), powerAt = new Map();          // every point of light and power-up he has seen: its height (and kind)
  let plan = null, rideT = 0, air = 'start', pending = null;
  while (st.mode !== 'dead' && st.tick < maxTicks && st.stage < (opts.toStage || 999) && !(st.sprint && st.sprint.done)) {
    let press = false, hold = false;
    if (st.mode === 'ride') {
      if (p.kind === 'human') {
        if (!plan) { plan = decide(st, p, rnd); m.plans++; if (plan.width) m.widths.push(plan.width); else m.noSpan++; if (plan.from >= 0) m.wound++; if (plan.gift) m.detours++; }
        if (plan.from < 0) press = rideT === plan.at;
        else { press = rideT === plan.from; hold = rideT >= plan.from && rideT < plan.at; }
      } else if (p.kind === 'spam') press = st.tick % p.every === 0;
      else {
        const b = blockById(st, st.seeker.block);
        if (b && rideT >= p.react) press = sideNormal(poseAt(b, st.clock), st.seeker.side)[1] < -Math.cos(p.deg * Math.PI / 180);
      }
      rideT++; m.ride++;
    } else {
      if (p.kind === 'spam') press = st.tick % p.every === 0;
      plan = null; rideT = 0;
      if (st.mode === 'fly') m.fly++; else m.other++;
    }
    const before = st.score, multWas = st.mult, modeWas = st.mode, waited = rideT, hadSpan = plan ? plan.width > 0 : null, yWas = st.seeker.y;
    const ev = step(st, hold ? { press, hold } : press ? PRESS : NONE);
    let known = 0;
    for (const e of ev) {
      if (e.type === 'launch') {
        m.hops++; m.waits.push(waited); rideT = 0; plan = null;
        air = hadSpan === false ? 'launch without a good span' : 'launch'; pending = yWas;
      } else if (e.type === 'land') {
        m.lands++; if (e.fresh) m.fresh++;
        if (e.clean) { m.clean++; m.pts.clean += T.PT_CLEAN * st.mult; known += T.PT_CLEAN * st.mult; }
        rideT = 0; plan = null; air = 'ride';
        if (pending !== null) { if (e.fresh && pending - st.seeker.y > 12) m.outcome.up++; else m.outcome.same++; pending = null; }
      } else if (e.type === 'hurt') {
        const key = `${e.cause}, ${modeWas === 'ride' ? 'standing' : air}`;
        m.hurtWhere[key] = (m.hurtWhere[key] || 0) + 1;
        m.hurt[e.cause] = (m.hurt[e.cause] || 0) + 1;
        m.hurtStage[st.stage] = (m.hurtStage[st.stage] || 0) + 1;
        if (m.firstHurt === null) m.firstHurt = st.tick;
        if (pending !== null) { m.outcome.hurt++; pending = null; }
        air = `after ${e.cause}`;
      } else if (e.type === 'mote') { m.motes++; m.pts.mote += T.PT_MOTE * multWas; known += T.PT_MOTE * multWas; }
      else if (e.type === 'stage') {
        air = 'catapult'; m.stageAt[e.stage] = st.tick; m.shares.push(e.share);
        m.pts.stage += e.bonus - e.time; m.pts.time += e.time; m.pts.unhurt += e.unhurt; known += e.bonus + e.unhurt;
      }
      else if (e.type === 'powerup') {
        if (e.kind === 'surge') air = 'surge';
        m.powers[e.kind] = (m.powers[e.kind] || 0) + 1;
        if (e.points) { m.pts.heart += e.points; known += e.points; }
      } else if (e.type === 'shatter' && modeWas === 'surge' && e.kind !== 'ceiling') { m.pts.surge += T.PT_SURGE; known += T.PT_SURGE; }
      else if (e.type === 'shell') air = 'after the shell';
      else if (e.type === 'geyser') m.geysers++;
      else if (e.type === 'bounce') m.bounces++;
    }
    m.pts.meter += st.score - before - known;                    // what no event explains: the metres climbed
    m.multTicks[Math.min(5, st.mult)]++;
    if (st.chain > m.chainMax) m.chainMax = st.chain;
    if (st.flood.on) { const gap = st.flood.y - st.seeker.y; m.gapHist[gap < 60 ? 0 : gap < 120 ? 1 : gap < 180 ? 2 : gap < 260 ? 3 : 4]++; }
    if (st.tick % 16 === 0) {
      for (const q of st.motes) if (!moteAt.has(q.id)) moteAt.set(q.id, q.y);
      for (const q of st.powerups) powerAt.set(q.id, [q.y, q.kind]);
      for (const q of st.blocks) if (q.gift) powerAt.set(q.id, [q.y, q.gift]);
    }
  }
  Object.assign(m, { ticks: st.tick, score: st.score, height: st.maxM, stage: st.stage, dead: st.mode === 'dead', hearts: st.hearts });
  if (st.sprint) Object.assign(m, { sprint: { time: sprintTime(st), hits: st.sprint.hits, done: st.sprint.done } });
  // what lay below the highest point he reached: that he could have taken
  const top = st.baseY - st.maxM * T.M;
  m.motesPassed = 0; m.powersPassed = {};
  for (const y of moteAt.values()) if (y > top) m.motesPassed++;
  for (const [y, kind] of powerAt.values()) if (y > top) m.powersPassed[kind] = (m.powersPassed[kind] || 0) + 1;
  return m;
}

const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : NaN);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const sumOf = (o) => sum(Object.values(o));

// The numbers of a set of runs of one model.
export function summary(runs) {
  const all = sum(runs.map((r) => r.ticks)), minutes = all / T.TPS / 60, total = (k) => sum(runs.map((r) => r[k]));
  const share = (n, of) => (of ? 100 * n / of : 0), reach = (s) => share(runs.filter((r) => r.stage >= s).length, runs.length);
  const hurt = {}, gap = [0, 0, 0, 0, 0];
  for (const r of runs) { for (const k in r.hurt) hurt[k] = (hurt[k] || 0) + r.hurt[k]; r.gapHist.forEach((n, i) => { gap[i] += n; }); }
  const hearts = sumOf(hurt), waits = runs.flatMap((r) => r.waits), hops = total('hops');
  return {
    runs: runs.length,
    seconds: median(runs.map((r) => r.ticks / T.TPS)), height: median(runs.map((r) => r.height)), score: median(runs.map((r) => r.score)),
    stage: median(runs.map((r) => r.stage)), reach2: reach(2), reach3: reach(3), reach4: reach(4), reach6: reach(6),
    heartsPerMinute: hearts / minutes, metresPerMinute: sum(runs.map((r) => r.height)) / minutes, scorePerMinute: sum(runs.map((r) => r.score)) / minutes,
    rideShare: share(total('ride'), all), wait: waits.length ? sum(waits) / waits.length / T.TPS : 0, flight: hops ? total('fly') / hops / T.TPS : 0,
    wound: share(total('wound'), total('plans')),
    bonus: 100 * sum(runs.flatMap((r) => r.shares)) / Math.max(1, runs.flatMap((r) => r.shares).length),      // the mean share of the time bonus at the string
    clean: share(total('clean'), total('fresh')), timePoints: share(sum(runs.map((r) => r.pts.time)), sum(runs.map((r) => r.score))),
    flood: share(hurt.flood || 0, hearts), wall: share(hurt.wall || 0, hearts), enemy: share(hurt.enemy || 0, hearts), spike: share(hurt.spike || 0, hearts), bomb: share(hurt.bomb || 0, hearts),
    floodNear: share(gap[0] + gap[1], sum(gap)), x5: share(sum(runs.map((r) => r.multTicks[5])), all),
    powers: share(sum(runs.map((r) => sumOf(r.powers))), sum(runs.map((r) => sumOf(r.powersPassed)))), motes: share(total('motes'), total('motesPassed')),
    firstHurtIn10s: share(runs.filter((r) => r.firstHurt !== null && r.firstHurt < 10 * T.TPS).length, runs.length),
    gold: share(runs.filter((r) => r.score >= T.MEDALS[0][1]).length, runs.length),
  };
}

const COLUMNS = [
  ['runs', 0], ['seconds', 0], ['height', 0], ['score', 0], ['stage', 0], ['reach2', 0], ['reach3', 0], ['reach4', 0], ['reach6', 0],
  ['heartsPerMinute', 2], ['metresPerMinute', 0], ['scorePerMinute', 0], ['rideShare', 0], ['wait', 2], ['flight', 2], ['wound', 0], ['bonus', 0], ['clean', 0], ['timePoints', 0],
  ['flood', 0], ['wall', 0], ['enemy', 0], ['spike', 0], ['bomb', 0], ['floodNear', 0], ['x5', 0], ['powers', 0], ['motes', 0], ['firstHurtIn10s', 0], ['gold', 0],
];

// rows: [name, summary]. Prints them one below the other.
export function table(rows) {
  const lines = [['', ...COLUMNS.map(([k]) => k)], ...rows.map(([name, s]) => [name, ...COLUMNS.map(([k, d]) => s[k].toFixed(d))])];
  const w = lines[0].map((_, i) => Math.max(...lines.map((l) => l[i].length)));
  return lines.map((l) => l.map((c, i) => (i ? c.padStart(w[i]) : c.padEnd(w[i]))).join('  ')).join('\n');
}

// The spans of every hop of a faultless player without flood, each standing place tried over
// more than a full turn, tick by tick.
export function windowsOf(seed, toStage) {
  const st = createRun(seed, { flood: false, hearts: 99 }), rows = [];
  let wait = -1;
  while (st.stage < toStage && st.mode !== 'dead' && st.tick < 900000) {
    let press = false;
    if (st.mode === 'ride') {
      if (wait < 0) {
        const b = blockById(st, st.seeker.block), sc = scan(st, 600, 1), ws = spans(sc, 1);
        rows.push({
          stage: st.stage, beats: b.beats, kind: b.kind, share: sc.filter((s) => s.good).length / Math.max(1, sc.length),
          first: ws.length ? ws[0].a : -1, widest: Math.max(0, ...ws.map((w) => w.width)),
        });
        if (ws.length) wait = Math.round((ws[0].a + ws[0].b) / 2);
        else { let best = -Infinity; wait = 0; for (const s of sc) if (s.value > best) { best = s.value; wait = s.w; } }
      }
      press = wait === 0; wait--;
    } else wait = -1;
    step(st, press ? PRESS : NONE);
  }
  return rows;
}

// What the generator puts into each stage, as a mean over seeds.
export function elementsOf(seeds, stages) {
  const acc = [], add = (s, k, n = 1) => { (acc[s] ||= {})[k] = (acc[s][k] || 0) + n; };
  const stageOf = (y) => stageAt(Math.max(0, -y));
  for (let seed = 1; seed <= seeds; seed++) {
    const st = createRun(seed, { flood: false });
    st.seeker.y = -stageBase(stages + 1);
    extend(st);
    for (const b of st.blocks) {
      if (b.stage > stages) continue;
      add(b.stage, b.route ? 'route' : b.kind === 'cap' ? 'caps' : 'side');
      if (b.route) add(b.stage, `beats${b.beats}`);
      if (b.rail) add(b.stage, 'rails');
      if (b.kind === 'ice') add(b.stage, 'ice');
      if (b.kind === 'plate') add(b.stage, 'plates');
      if (b.kind === 'bomb') add(b.stage, 'bombs');
      if (b.spikes) add(b.stage, 'spiked');
    }
    for (const q of st.motes) if (stageOf(q.y) <= stages) add(stageOf(q.y), 'motes');
    for (const q of st.powerups) if (stageOf(q.y) <= stages) add(stageOf(q.y), q.kind === 'heart' ? 'hearts' : 'powers');
    for (const q of st.enemies) if (stageOf(q.y) <= stages) { add(stageOf(q.y), 'enemies'); add(stageOf(q.y), q.kind); }
    for (const q of st.hazards) if (stageOf(q.y) <= stages) add(stageOf(q.y), 'growths');
  }
  const keys = ['route', 'beats8', 'beats4', 'beats3', 'beats2', 'side', 'caps', 'rails', 'ice', 'plates', 'bombs', 'spiked', 'motes', 'powers', 'hearts', 'enemies', ...Object.keys(T.CREATURES), 'growths'];
  return { keys, rows: acc.slice(1).map((a, i) => [i + 1, ...keys.map((k) => (a[k] || 0) / seeds)]) };
}

function range(arg, fallback) {
  const [a, b] = String(arg || fallback).split('-').map(Number);
  return [a, b ?? a];
}

function cli(args) {
  const here = path.dirname(fileURLToPath(import.meta.url)), dir = path.resolve(here, '..', 'shots', 'audit');
  if (args[0] === 'windows') {
    const [from, to] = range(args[1], '1-5'), rows = [];
    for (let seed = from; seed <= to; seed++) rows.push(...windowsOf(seed, Number(args[2] || 9)));
    const ms = (t) => Math.round(t * 1000 / T.TPS), groups = {};
    for (const r of rows) { (groups[`stage ${String(r.stage).padStart(2)}`] ||= []).push(r); (groups[`turn in ${r.beats} beats`] ||= []).push(r); }
    console.log(`${rows.length} hops. share: of the time a launch ends well; first: when the first span opens; widest: the widest span of a turn (medians)`);
    for (const [name, g] of Object.entries(groups).sort()) {
      const has = g.filter((r) => r.first >= 0);
      console.log(`${name.padEnd(18)} n ${String(g.length).padStart(4)}  share ${(100 * sum(g.map((r) => r.share)) / g.length).toFixed(0).padStart(3)} %  first ${String(ms(median(has.map((r) => r.first)))).padStart(5)} ms  widest ${String(ms(median(has.map((r) => r.widest)))).padStart(5)} ms  no span ${g.length - has.length}`);
    }
    return;
  }
  if (args[0] === 'sprint') {
    const [from, to] = range(args[2], '1-50'), q = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
    for (const model of (args[1] || '').split(',').filter(Boolean)) {
      const runs = [];
      for (let seed = from; seed <= to; seed++) runs.push(play(seed, model, 30 * 60 * T.TPS, { run: { sprint: true } }));
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `sprint-${model}.jsonl`), runs.map((r) => JSON.stringify(r)).join('\n') + '\n');
      const t = runs.filter((r) => r.sprint.done).map((r) => r.sprint.time).sort((a, b) => a - b);
      console.log(`${model.padEnd(16)} ${t.length} of ${runs.length} done   p10 ${clock(q(t, 0.1))}  p25 ${clock(q(t, 0.25))}  p50 ${clock(q(t, 0.5))}  p75 ${clock(q(t, 0.75))}  p90 ${clock(q(t, 0.9))}   hits ${(runs.reduce((s, r) => s + r.sprint.hits, 0) / runs.length).toFixed(1)}`);
    }
    return;
  }
  if (args[0] === 'elements') {
    const { keys, rows } = elementsOf(Number(args[1] || 40), Number(args[2] || 9));
    console.log(['stage', ...keys].map((k) => k.padStart(8)).join(''));
    for (const r of rows) console.log(r.map((v, i) => (i ? v.toFixed(1) : String(v)).padStart(8)).join(''));
    return;
  }
  const models = (args[0] || '').split(',').filter(Boolean), [from, to] = range(args[1], '1-50'), minutes = Number(args[2] || 20), label = args[4] || 'now';
  if (!models.length) { console.log(`node tools/audit.mjs <models> [seeds] [minutes] [tune] [label]\nmodels: ${Object.keys(MODELS).join(', ')}\nor: windows [seeds] [stage], elements [seeds] [stages]`); return; }
  if (args[3]) Object.assign(T, JSON.parse(args[3]));
  fs.mkdirSync(dir, { recursive: true });
  const rows = [];
  for (const model of models) {
    const runs = [];
    for (let seed = from; seed <= to; seed++) runs.push(play(seed, model, minutes * 60 * T.TPS));
    fs.writeFileSync(path.join(dir, `${label}-${model}.jsonl`), runs.map((r) => JSON.stringify(r)).join('\n') + '\n');
    rows.push([`${label} ${model}`, summary(runs)]);
  }
  console.log(table(rows));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) cli(process.argv.slice(2));
