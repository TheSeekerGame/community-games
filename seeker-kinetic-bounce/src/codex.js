// The Codex: what the seeker has recorded. The things he has met, his numbers, his milestones,
// and the shaft of the day. Rules and plain data only: main.js feeds it, store.js keeps it,
// the windows show it.
import { T } from './tuning.js';
import { GROWTHS, biomeOf, isLight } from './stages.js';
import { clock } from './sim.js';

// The creatures by name, and what each does. Whatever costs a heart carries red embers; what
// has none only gets in the way.
const CREATURES = {
  bat: { name: 'BAT', line: 'Quick. A touch costs a heart' },
  swarm: { name: 'BAT SWARM', line: 'Many small ones. Find the gap' },
  raven: { name: 'RAVEN', line: 'It glides from wall to wall' },
  jelly: { name: 'VEIL JELLY', line: 'Bounce off its bell, not its threads' },
  moth: { name: 'LANTERN MOTH', line: 'Harmless. It eats lights' },
  wisp: { name: 'FROST WISP', line: 'No light: it breaks your chain' },
  spider: { name: 'THREAD SPIDER', line: 'It swings on its thread' },
  newt: { name: 'EMBER NEWT', line: 'It walks around its rock' },
  crab: { name: 'SHARD CRAB', line: 'It snaps at what bounces by' },
  owl: { name: 'EMBER OWL', line: 'It wakes when you land near' },
  hawk: { name: 'SKY HAWK', line: 'It dives where its line hangs' },
  void: { name: 'VOID EYE', line: 'It follows while you stand' },
  wyrm: { name: 'FROST WYRM', line: 'Its breath ices a rock' },
  observer: { name: 'OBSERVER', line: 'Its beam comes with the beat' },
  opi: { name: 'OPI', line: 'It breathes in and draws you' },
  squid: { name: 'FOG SQUID', line: 'It leaps out of the fog' },
  tentacle: { name: 'TENTACLE', line: 'It rises from the fog and sways' },
  eel: { name: 'FOG EEL', line: 'An arc out of the fog and back' },
};

// What can come into the picture. line: what it does, said once in a panel when it first does.
export const SIGHTS = [
  { id: 'gift', name: 'POWER-UP', line: 'Land on its rock to take it' },
  { id: 'rail', name: 'RAIL BLOCK', line: 'It slides along its root' },
  { id: 'cap', name: 'MUSHROOM CAP', line: 'No grip: it throws you off' },
  { id: 'bumper', name: 'BUMPER STONE', line: 'It throws you back, unhurt' },
  { id: 'ice', name: 'ICE BLOCK', line: 'It breaks after two beats' },
  { id: 'spike', name: 'ICICLES', line: 'That side costs a heart' },
  { id: 'plate', name: 'PLATE', line: 'Long and thin, and it holds' },
  { id: 'bomb', name: 'EMBER BOMB', line: 'Leave it within three beats' },
  { id: 'flyer', name: 'WINGED ROCK', line: 'It flies where it likes' },
  ...Object.keys(T.CREATURES).map((id) => ({ id, ...CREATURES[id] })),
  ...GROWTHS.map((g, i) => ({ id: `growth${i}`, name: g.name.toUpperCase(), line: 'A touch costs a heart' })),
];
export const POWER_NAMES = { shell: 'SHELL', attune: 'ATTUNEMENT', still: 'STILLNESS', visor: 'VISOR', surge: 'SURGE', heart: 'HEART' };

// The entries of the codex. Seeing is not finding: a rock is found by landing on it (a
// mushroom cap or a bumper stone by being thrown off it), a power-up by taking it. Creatures and growths are
// found when they are seen: there is nothing to be done with them but to lose a heart.
const sight = (id, group) => ({ id, group, name: SIGHTS.find((s) => s.id === id).name });
export const ENTRIES = [
  ...['rail', 'cap', 'bumper', 'ice', 'spike', 'plate', 'bomb', 'flyer'].map((id) => sight(id, 'rocks')),
  ...T.POWERS.map((id) => ({ id, group: 'powers', name: POWER_NAMES[id] })),
  ...Object.keys(T.CREATURES).map((id) => sight(id, 'creatures')),
  ...GROWTHS.map((_, i) => sight(`growth${i}`, 'growths')),
];
export const GROUPS = [['rocks', 'ROCKS'], ['powers', 'POWER-UPS'], ['creatures', 'CREATURES'], ['growths', 'ON THE WALLS']];
// The window FOUND has two pages: what stands in the shaft, and what lives in it.
export const FOUND_PAGES = [{ name: 'ROCKS AND POWERS', groups: ['rocks', 'powers', 'growths'] }, { name: 'CREATURES', groups: ['creatures'] }];
// A jelly is counted by bouncing off its bell, not by passing it; what comes out of the fog
// when its turn ends without a hit.
const BY_DEED = ['jelly'];
const LIVING = ENTRIES.filter((e) => e.group === 'creatures').map((e) => e.id);
const FOGGY = LIVING.filter((id) => T.CREATURES[id].fog);
const PASSING = LIVING.filter((id) => !BY_DEED.includes(id) && !FOGGY.includes(id));
const ON_SIGHT = ENTRIES.filter((e) => e.group === 'creatures' || e.group === 'growths').map((e) => e.id);

// How often a thing of the codex has been met, in ranks: at each of these counts its entry
// gets the next sign (bronze, silver, gold, and one that shines).
export const RANKS = [10, 25, 50, 100];
export function rankOf(n) { return RANKS.filter((r) => n >= r).length; }

// The milestones: goals that are reached step by step. Each has a number that only grows (a
// best of one run, or a sum over all runs) and steps it passes; a step that is passed stays
// passed. page 0: the climb and the career; page 1: the day, the sprint and what is new in the
// shaft. words: what the steps are called where a number would say nothing. They are made for
// many runs: measured on models of players, a patient average one passes a handful of steps
// in a run, the last ones are rare even for an expert.
export const GOALS = [
  { id: 'stage', page: 0, name: 'STAGE REACHED', steps: [3, 5, 9, 13] },
  { id: 'chain', page: 0, name: 'CHAIN', steps: [50, 100, 150] },
  { id: 'height', page: 0, name: 'METRES IN A RUN', steps: [500, 1500, 3000] },
  { id: 'score', page: 0, name: 'POINTS IN A RUN', steps: [15000, 40000, 120000, 300000] },
  { id: 'clean', page: 0, name: 'DEAD CENTRE IN A RUN', steps: [10, 30, 60] },
  { id: 'wound', page: 0, name: 'WIND-UPS IN A RUN', steps: [20, 60, 120] },
  { id: 'row', page: 0, name: 'STAGES UNHURT', steps: [2, 5, 8] },
  { id: 'swift', page: 0, name: 'TIME BONUS HALF KEPT', steps: [1, 3, 6] },
  { id: 'runs', page: 0, name: 'RUNS', steps: [10, 25, 50, 100] },
  { id: 'climbed', page: 0, name: 'METRES IN ALL', steps: [2500, 10000, 25000, 100000] },
  { id: 'cleans', page: 0, name: 'DEAD CENTRE IN ALL', steps: [100, 250, 500, 1000] },
  { id: 'points', page: 0, name: 'POINTS IN ALL', steps: [100000, 500000, 1000000, 5000000] },
  { id: 'days', page: 1, name: 'DAILY SHAFTS', steps: [3, 7, 14, 30] },
  { id: 'sprints', page: 1, name: 'SPRINTS', steps: [5, 10, 25, 50] },
  { id: 'sprintMedal', page: 1, name: 'SPRINT MEDAL', steps: [1, 2, 3], words: ['BRONZE', 'SILVER', 'GOLD'] },
  { id: 'bombs', page: 1, name: 'EMBER BOMBS ESCAPED', steps: [10, 25, 50, 100] },
  { id: 'rides', page: 1, name: 'WINGED ROCKS RIDDEN', steps: [3, 10, 25, 50] },
  { id: 'fars', page: 1, name: 'FAR POWER-UPS TAKEN', steps: [10, 25, 50, 100] },
  { id: 'lights', page: 1, name: 'SHAFTS OF LIGHT', steps: [1, 3, 5, 10] },
  // the creatures: these follow from what the codex has found and counted
  { id: 'kinds', page: 1, name: 'CREATURES MET', steps: [5, 10, 15, 18] },
  { id: 'passes', page: 1, name: 'CREATURES PASSED', steps: [50, 250, 1000, 2500] },
  { id: 'escapes', page: 1, name: 'FOG ESCAPED', steps: [5, 20, 50, 150] },
  { id: 'jellies', page: 1, name: 'JELLY BOUNCES', steps: [5, 15, 40, 100] },
  { id: 'ranks', page: 1, name: 'RANK OF ALL CREATURES', steps: [1, 2, 3, 4], words: ['BRONZE', 'SILVER', 'GOLD', 'SHINING'] },
];
export const GOAL_PAGES = ['THE CLIMB', 'DAILY AND SPECIAL'];
export const STEPS_IN_ALL = GOALS.reduce((n, g) => n + g.steps.length, 0);
// How far a goal has come, and how many of its steps are passed.
export function reached(codex, goal) {
  const sum = (ids) => ids.reduce((n, id) => n + (codex.counts[id] || 0), 0);
  switch (goal.id) {
    case 'runs': return codex.runs;
    case 'climbed': return codex.climbed;
    case 'kinds': return LIVING.filter((id) => codex.found.includes(id)).length;      // how many kinds he has met
    case 'passes': return sum(PASSING);                                               // how many he has left below him unharmed
    case 'escapes': return sum(FOGGY);                                                // how often something out of the fog missed him
    case 'jellies': return codex.counts.jelly || 0;
    case 'ranks': return Math.min(...LIVING.map((id) => rankOf(codex.counts[id] || 0)));      // the rank his weakest entry has
    default: return codex.tally[goal.id] || 0;
  }
}
export function stepsOf(codex, goal) { const v = reached(codex, goal); return goal.steps.filter((x) => v >= x).length; }
export function stepsPassed(codex) { return GOALS.reduce((n, g) => n + stepsOf(codex, g), 0); }
// A number as a line has room for it: 25K, 1M.
export function short(n) { return n >= 1e6 ? `${Math.floor(n / 1e5) / 10}M` : n >= 10000 ? `${Math.floor(n / 1000)}K` : String(n); }
// What a step of a goal is called, for the panel that says it was passed.
function stepName(goal, k) { return `${goal.name} ${goal.words ? goal.words[k] : short(goal.steps[k])}`; }

// What the milestones of the first days stood for, so that nothing reached is lost.
const OLD_MARKS = {
  icecaves: ['stage', 3], circle: ['stage', 5], twice: ['stage', 9], thrice: ['stage', 13], chain: ['chain', 50], chain100: ['chain', 100], chain150: ['chain', 150],
  clean: ['clean', 30], wound: ['wound', 60], unhurt: ['row', 5], swift: ['swift', 3], high: ['height', 1500], higher: ['height', 3000], gold: ['score', 120000], score: ['score', 300000],
};

export function emptyCodex() {
  return { runs: 0, climbed: 0, chain: 0, seen: [], found: [], counts: {}, tally: {}, lastDay: '' };
}

// A codex from whatever was stored: wrong fields fall back one by one, unknown names are dropped.
export function tidy(raw) {
  const c = emptyCodex(), from = raw && typeof raw === 'object' ? raw : {};
  for (const k of ['runs', 'climbed', 'chain']) if (Number.isFinite(from[k]) && from[k] >= 0) c[k] = Math.floor(from[k]);
  const list = (v, known) => (Array.isArray(v) ? known.filter((id) => v.includes(id)) : []);
  c.seen = list(from.seen, SIGHTS.map((s) => s.id));
  c.found = list(from.found, ENTRIES.map((e) => e.id));
  const whole = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  if (from.counts && typeof from.counts === 'object') for (const e of ENTRIES) if (whole(from.counts[e.id])) c.counts[e.id] = whole(from.counts[e.id]);
  if (from.tally && typeof from.tally === 'object') for (const g of GOALS) if (whole(from.tally[g.id])) c.tally[g.id] = whole(from.tally[g.id]);
  if (Array.isArray(from.marks)) for (const id of from.marks) {      // a codex of the first days: what it had reached
    const old = OLD_MARKS[id];
    if (old) c.tally[old[0]] = Math.max(c.tally[old[0]] || 0, old[1]);
  }
  if (c.chain) c.tally.chain = Math.max(c.tally.chain || 0, c.chain);      // the longest chain is a milestone's number too
  if (typeof from.lastDay === 'string') c.lastDay = from.lastDay.slice(0, 10);
  return c;
}

// What is in the picture now: every kind of rock, creature and growth whose middle lies inside
// it, clear of the display at its top. top: the world y of the picture's upper edge, h: its height.
export function sights(st, top, h) {
  const ids = new Set(), inside = (y) => y > top + 24 && y < top + h - 12;
  for (const b of st.blocks) {
    if (!inside(b.y)) continue;
    if (b.gift) ids.add('gift');
    if (b.rail) ids.add('rail');
    if (b.fly) ids.add('flyer');
    if (b.spikes) ids.add('spike');
    if (b.kind !== 'rock') ids.add(b.kind);
  }
  for (const e of st.enemies) if (inside(e.y)) ids.add(e.kind);
  if (st.lurk && inside(st.flood.y - 12)) ids.add(st.lurk.kind);      // what has come out of the fog, where the fog is
  for (const z of st.hazards) if (inside(z.y)) ids.add(`growth${biomeOf(z.stage)}`);
  return ids;
}

// Records what was seen: that it need not be explained again, and, for creatures and growths,
// that it is found. Returns the sights that are new, in their order.
export function meet(codex, ids) {
  const fresh = SIGHTS.filter((s) => ids.has(s.id) && !codex.seen.includes(s.id));
  for (const s of fresh) codex.seen.push(s.id);
  for (const id of ON_SIGHT) if (ids.has(id)) find(codex, id);
  return fresh;
}

// Enters what was found. Returns whether it is new.
function find(codex, id) {
  if (codex.found.includes(id) || !ENTRIES.some((e) => e.id === id)) return false;
  codex.found.push(id);
  return true;
}

// What a run has behind it: the creatures and growths it has left below, and those that hurt.
const behind = new WeakMap();
const PASSED = 110, CLOSE = 150;                         // px: this far below him a thing is passed; this near, a hit was its hit

// Takes in what the seeker did in a tick: the rock he landed on, the cap that threw him off,
// the power-up he took, the creatures and growths he has left below him unhurt (a wisp:
// untouched), and what came out of the fog and went again without a hit. Each is counted, and
// the first of each is found. Returns whether something was found.
export function deeds(codex, events, st) {
  let fresh = false;
  const got = (id) => {
    if (!ENTRIES.some((e) => e.id === id)) return;      // what the codex does not know is nothing to count
    if (find(codex, id)) fresh = true;
    codex.counts[id] = (codex.counts[id] || 0) + 1;
  };
  let mem = behind.get(st);
  if (!mem) behind.set(st, (mem = { passed: new Set(), spoiled: new Set() }));
  for (const e of events) {
    if (e.type === 'bounce') got(e.kind || 'cap');
    else if (e.type === 'powerup') got(e.kind);
    else if (e.type === 'passed') got(e.kind);                        // out of the fog, and gone without a hit
    else if (e.type === 'chill') { for (const q of st.enemies) if (q.kind === 'wisp' && Math.abs(q.y - e.y) < 24) mem.spoiled.add(q.id); }      // a wisp he flew through is not passed untouched
    else if (e.type === 'hurt' && (e.cause === 'enemy' || e.cause === 'wall')) {
      for (const q of e.cause === 'enemy' ? st.enemies : st.hazards) if (Math.abs(q.y - st.seeker.y) < CLOSE) mem.spoiled.add(q.id);
    } else if (e.type === 'land') {
      const b = st.blocks.find((q) => q.id === e.block);
      if (b) {
        if (b.rail) got('rail');
        if (b.fly) got('flyer');
        if (b.spikes && b.spikes.some(Boolean)) got('spike');
        if (b.kind === 'ice' || b.kind === 'plate' || b.kind === 'bomb') got(b.kind);
      }
      // standing above them: what lies well below is passed, unhurt unless it hit him
      const below = (q, id) => { if (q.y > e.y + PASSED && !mem.passed.has(q.id)) { mem.passed.add(q.id); if (!mem.spoiled.has(q.id)) got(id); } };
      for (const q of st.enemies) if (!BY_DEED.includes(q.kind)) below(q, q.kind);
      for (const q of st.hazards) below(q, `growth${biomeOf(q.stage)}`);
    }
  }
  return fresh;
}

// The notes of one run. row: the stages finished without losing a heart, one after the other;
// swift: the stages that kept half their time bonus.
export function runNotes() { return { clean: 0, wound: 0, chain: 0, row: 0, swift: 0 }; }

// Takes in what a tick brought. Returns the steps of milestones passed just now, as { id, name }.
export function note(codex, run, events, st) {
  // what a deed has counted since the last tick is news too: the steps as they stood then
  const got = [], was = run.was || GOALS.map((g) => stepsOf(codex, g)), t = codex.tally;
  const best = (id, v) => { if (v > (t[id] || 0)) t[id] = v; }, more = (id) => { t[id] = (t[id] || 0) + 1; };
  for (const e of events) {
    if (e.type === 'land') {
      if (e.clean) best('clean', ++run.clean);
      const b = st.blocks.find((q) => q.id === e.block);
      if (b && e.fresh && b.fly) more('rides');
      if (b && e.fresh && b.far) more('fars');
    } else if (e.type === 'launch' && e.wound) best('wound', ++run.wound);
    else if (e.type === 'blast' && !e.hit) more('bombs');             // it blew up behind him
    else if (e.type === 'stage') {
      best('stage', e.stage);
      run.row = e.unhurt ? run.row + 1 : 0;
      best('row', run.row);
      if (e.share >= 0.5) best('swift', ++run.swift);
      if (isLight(e.stage - 1)) more('lights');                       // the stage that began with a shaft of light is behind him
    }
  }
  if (st.chain > run.chain) run.chain = st.chain;
  best('chain', st.chain); best('height', st.maxM); best('score', st.score);
  best('stage', st.stage);                              // the stage he is in is reached: the first one too, which no rope begins
  GOALS.forEach((g, n) => {
    // a sum over all runs counts this run as far as it has come
    const now = g.id === 'climbed' ? g.steps.filter((x) => codex.climbed + st.maxM >= x).length : stepsOf(codex, g);
    for (let k = was[n]; k < now; k++) if (!(run.said ||= new Set()).has(`${g.id}${k}`)) { run.said.add(`${g.id}${k}`); got.push({ id: g.id, name: stepName(g, k) }); }
  });
  run.was = GOALS.map((g) => stepsOf(codex, g));
  return got;
}

// The end of a run that counts. day: the day whose shaft it climbed, or ''.
export function close(codex, run, st, day = '') {
  codex.runs++;
  codex.climbed += st.maxM;
  codex.chain = Math.max(codex.chain, run.chain);
  codex.tally.cleans = (codex.tally.cleans || 0) + run.clean;
  codex.tally.points = (codex.tally.points || 0) + st.score;
  if (day && day !== codex.lastDay) { codex.lastDay = day; codex.tally.days = (codex.tally.days || 0) + 1; }
}

// A sprint that was finished. medal: '', 'bronze', 'silver' or 'gold'.
export function sprinted(codex, medal) {
  codex.tally.sprints = (codex.tally.sprints || 0) + 1;
  codex.tally.sprintMedal = Math.max(codex.tally.sprintMedal || 0, ['', 'bronze', 'silver', 'gold'].indexOf(medal));
}

// The day as the player's calendar has it, and the seed of its shaft: the same for everyone
// on that day.
export function dayOf(date) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
export function daySeed(day) {
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619);
  return h >>> 0;
}

// The lines of the three windows. A line that begins with * is shown as good news.
export function summary(codex, daily, today, sprint = null) {
  const lines = [];
  if (daily && daily.day === today && daily.score > 0) lines.push(`TODAY ${daily.score}  ${daily.height} m`);
  if (sprint && sprint.day === today && sprint.time > 0) lines.push(`SPRINT ${clock(sprint.time)}`);
  return lines;
}
// The numbers of all his runs, as the vault of the codex shows them under its three niches.
export function hallOf(codex) { return { runs: codex.runs, climbed: codex.climbed, chain: codex.chain }; }
// The two ways on from the codex, each with how much of it is his.
export function codexItems(codex) { return [`FOUND  (${codex.found.length}/${ENTRIES.length})`, `MILESTONES  (${stepsPassed(codex)}/${STEPS_IN_ALL})`]; }
// What he has found, for a page of the window FOUND, group by group, two entries in a line (the
// halves parted by a tab), so that a page fits a small screen; what he has not found yet keeps
// its name to itself. Without a page: all of them.
export function foundPairs(codex, page = null) {
  const out = [];
  for (const [group, label] of GROUPS) {
    if (page !== null && !FOUND_PAGES[page].groups.includes(group)) continue;
    // a name that was found, how often it was met, and after # its rank (0 to 4)
    const names = ENTRIES.filter((e) => e.group === group).map((e) => {
      const n = codex.counts[e.id] || 0;
      return codex.found.includes(e.id) ? `*${e.name}${n ? ` ${Math.min(n, 999)}` : ''}#${rankOf(n)}` : '- - -';
    });
    out.push(label);
    for (let i = 0; i < names.length; i += 2) out.push(i + 1 < names.length ? `${names[i]}\t${names[i + 1]}` : names[i]);
  }
  return out;
}
// The rows of a page of the window MILESTONES: for each goal how far it has come and its next
// step, and a light for each step. A goal whose steps are all passed is good news.
export function goalRows(codex, page) {
  return GOALS.filter((g) => g.page === page).map((g) => {
    const v = reached(codex, g), k = stepsOf(codex, g), done = k === g.steps.length;
    const says = g.words ? (k ? g.words[k - 1] : 'NONE YET') : done ? short(g.steps[k - 1]) : `${short(v)} OF ${short(g.steps[k])}`;
    return { wide: true, name: `${g.name}  ${says}`, lights: g.steps.map((_, n) => n < k), own: done };
  });
}

// What ended a run, for its last window. A creature is named, if its name is known.
export const CAUSES = { flood: 'THE FOG', enemy: 'A CREATURE', wall: 'A GROWTH', spike: 'ICICLES', bomb: 'AN EMBER BOMB' };
export function lostTo(cause, by = '') {
  const it = cause === 'enemy' && CREATURES[by];
  return it ? `${'AEIOU'.includes(it.name[0]) ? 'AN' : 'A'} ${it.name}` : CAUSES[cause] || CAUSES.flood;
}
