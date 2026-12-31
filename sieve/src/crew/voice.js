// The voice of one seeker: what it says, when, and mostly when it says nothing.
//
//   const memory = {};                                  one plain object for the whole crew (saved with the journey)
//   const v = new Voice(token, traits, memory);         traits: { Base:'Tower', Eyes:'Dots', ... } names as in the art
//   v.react(event, data, ctx) -> null | { token, lines:[...], weight, mood }      bus events, see PLAN below
//   v.muse(ctx)  -> { token, lines, mood, weight }      it is asked, or it is quiet: always something
//   v.wants(ctx) -> bool                                has it been quiet long enough to muse unasked
//   v.story(ctx) -> null | { token, lines, mood, id, title, part, of }   the next instalment, when there is one and it is time
//   chorus(voices, event, data, ctx)  -> as react, for everyone aboard: all remember, at most one speaks
//   overheard(voices, ctx) -> null | { a, b, lines:[{ token, text }], mood }      two of them, talking
//
// ctx, all optional: { world, sun:{name}, clock:{hour}, weather:{sky}, self, ledger, place:'ship'|'space'|'foot'|
//   'sitting'|'fold', depth, away (hours since the last visit), others:[tokens], state:{ charge, stage, activated },
//   now (seconds, real time), real (the clock on the player's wall, 0..23), per:{ [token]: { state } } for chorus }
//
// Lines are shown one at a time. Nothing is said twice before its pool has run out. What is said, and what
// was seen, lives in `memory`, so companions do not repeat each other and each remembers what it was there for.
import { Rng, hash2, hash3, hashStr } from '../core/hash.js';
import { NAME, SHOWN, HAZE } from '../essence/tones.js';
import { nameThing, nameSpecies, low } from '../essence/names.js';
import { TEMPERS } from './voice-script.js';
import { TRAITS } from './voice-traits.js';
import { PLACES } from './voice-places.js';
import { DEEDS } from './voice-deeds.js';
import { MUSE, PAIRS } from './voice-muse.js';
import { STORIES } from './voice-stories.js';
import { MORE, merge } from './voice-more.js';
import { LOOPS } from './voice-loops.js';

const POOLS = merge(PLACES, DEEDS, MUSE, MORE, LOOPS);
export { TEMPERS, STORIES, POOLS };

// ---- temperament: what each part of a seeker leans toward, first strongly, then a little
const LEAN = {
  Base: [1.3, { Brackets: 'clerk skeptic', Classic: 'soldier mechanic', 'Codex Header': 'clerk mystic', Console: 'mechanic clerk', Framed: 'poet worrier', Handheld: 'child worrier', Hood: 'mystic poet', Porthole: 'child poet', Radio: 'mystic soldier', 'Side Car': 'soldier child', 'Side Lights': 'worrier poet', 'Split Shell': 'skeptic mystic', 'Tape Deck': 'poet clerk', Tower: 'soldier mystic', 'Twin Tier': 'worrier skeptic', Widescreen: 'skeptic poet' }],
  Eyes: [1.25, { Beans: 'child', Blocks: 'mechanic', Curious: 'child', Dashes: 'clerk soldier', Dome: 'worrier', Dots: 'clerk child', Flatline: 'skeptic', Frown: 'skeptic soldier', Glitch: 'worrier mystic', Happy: 'child poet', Keyhole: 'mystic skeptic', Lens: 'clerk mechanic', Lidded: 'poet skeptic', Mycelia: 'mystic', Orb: 'mystic child', Peek: 'worrier child', Pulse: 'poet mystic', Reticle: 'soldier', Scowl: 'soldier skeptic', Seeker: 'mystic soldier', Shutter: 'clerk poet', Sigil: 'mystic', Slant: 'skeptic', Slit: 'skeptic mechanic', Snowflake: 'poet', Squint: 'mechanic worrier', Steady: 'soldier clerk', Tangle: 'poet child', Theorem: 'clerk skeptic', Visor: 'skeptic poet', Wary: 'worrier soldier', Wide: 'child' }],
  'Floating Object': [0.95, { 'Classic Keyboard': 'poet soldier', 'Codex Slate': 'clerk mystic', 'Compact Keyboard': 'mechanic clerk', Datasette: 'poet', 'Dial Deck': 'mechanic', 'Fader Deck': 'poet mystic', 'Floppy Drive': 'worrier', Gamepad: 'child', Joystick: 'child soldier', Keyboard: 'clerk', Mouse: 'skeptic', Numpad: 'clerk', 'Split Keyboard': 'skeptic worrier', Trackball: 'mystic' }],
  Head: [0.7, { Beacon: 'worrier soldier', Dish: 'mystic', 'Heat Sink': 'mechanic worrier', 'Ice Crystals': 'poet', Mushrooms: 'mystic child', Periscope: 'skeptic', Propeller: 'child', 'Rabbit Ears': 'soldier', 'Sonic Emitter': 'clerk', 'Work Lamp': 'mechanic' }],
  Flank: [0.7, { 'Plug Cable': 'worrier', 'Robot Arms': 'mechanic', 'Solar Wings': 'poet', Speakers: 'poet skeptic', 'Sword and Shield': 'soldier', 'Thruster Pods': 'mechanic child', 'Wrench Arm': 'mechanic' }],
  Back: [0.7, { Banner: 'soldier', 'Battery Pack': 'worrier soldier', 'Coolant Tank': 'mechanic', 'Exhaust Pipes': 'mechanic', 'Signal Mast': 'mystic', Sword: 'soldier', 'Tesla Coil': 'child' }],
  Background: [0.45, { Crossroads: 'skeptic soldier', Daybreak: 'child poet', Downpour: 'poet worrier', Lattice: 'clerk', Mosaic: 'skeptic mystic', Nightfall: 'mystic', Searchlight: 'worrier', Slipstream: 'mechanic' }],
  Colorway: [0.35, { Abyss: 'mystic', Ash: 'soldier', Bone: 'skeptic', Camo: 'soldier', Crimson: 'worrier', 'Deep Teal': 'poet', Dune: 'skeptic', Ember: 'child', Frost: 'clerk', Glacier: 'clerk', Lichen: 'mystic', Mauve: 'poet', Moss: 'child', Obsidian: 'skeptic', Pewter: 'clerk', Rust: 'mechanic', Sage: 'mystic', Slate: 'clerk', Spore: 'worrier', Tide: 'poet' }],
};
export const TRAIT_KEYS = ['Base', 'Colorway', 'Eyes', 'Floating Object', 'Head', 'Flank', 'Back', 'Background', 'Loadout'];
// a blend of three temperaments, strongest first: [[name, share], ...], shares summing to 1
export function temperOf(token, traits) {
  const w = Object.fromEntries(TEMPERS.map((t, i) => [t, 0.35 * new Rng(hash2(token, i + 71)).next()]));
  for (const k in LEAN) { const l = LEAN[k][1][traits[k]]; if (l) l.split(' ').forEach((t, i) => { w[t] += LEAN[k][0] * (i ? 0.45 : 1); }); }
  const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, v]) => [t, Math.pow(v, 1.5)]), s = top.reduce((a, x) => a + x[1], 0);
  return top.map(([t, v]) => [t, v / s]);
}

// ---- small words
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
export function words(n) {
  n = Math.max(0, Math.round(n));
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[n / 10 | 0] + (n % 10 ? '-' + ONES[n % 10] : '');
  if (n < 1000) return ONES[n / 100 | 0] + ' hundred' + (n % 100 ? ' and ' + words(n % 100) : '');
  return words(n / 1000 | 0) + ' thousand' + (n % 1000 ? (n % 1000 < 100 ? ' and ' : ', ') + words(n % 1000) : '');
}
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
// how they say each other's numbers: 412 is Four Twelve, 1776 Seventeen Seventy-Six, 904 Nine Oh Four
export function callsign(n) {
  const lo = n % 100, hi = n / 100 | 0, tail = lo < 10 ? 'oh ' + ONES[lo] : words(lo);
  const s = n < 100 || n % 1000 === 0 ? words(n) : lo === 0 ? words(hi) + ' hundred' : words(hi) + ' ' + tail;
  return s.replace(/(^|[ -])([a-z])/g, (m, a, b) => a + b.toUpperCase());
}
const the = (name) => (!name ? null : /^(the|a|an|some|what|your|nobody|someone|two|three|my|our|his|her) /.test(name) ? name : 'the ' + name);

// ---- what a line can ask for
const sky = (c) => c.weather?.sky || '', at = (c, p) => (c.place || 'ship') === p, stageOf = (s) => (!s ? 0 : s.activated ? 6 : s.charge != null ? Math.min(6, 1 + Math.floor(s.charge / 1500)) : s.stage || 1);
const rings = (c) => c.self?.rings?.length || 0, depthOf = (c) => c.depth ?? c.self?.depth ?? 0;
const COND = {
  night: (c) => c.clock?.hour === 'night', dusk: (c) => c.clock?.hour === 'dusk', dawn: (c) => c.clock?.hour === 'dawn', day: (c) => c.clock?.hour === 'day',
  rain: (c) => sky(c) === 'rain' || sky(c) === 'storm', storm: (c) => sky(c) === 'storm', snow: (c) => sky(c) === 'snow', fog: (c) => sky(c) === 'fog',
  haze: (c) => sky(c) === 'fog' || c.world?.nature?.[0] === HAZE,
  ship: (c) => at(c, 'ship'), space: (c) => at(c, 'space'), foot: (c) => at(c, 'foot'), sitting: (c) => at(c, 'sitting'), fold: (c) => at(c, 'fold'),
  others: (c) => (c.others?.length || 0) > 0, ringed: (c) => rings(c) >= 2, deep: (c) => depthOf(c) >= 6, far: (c, v, d) => (d?.duration || 0) >= 60,
  much: (c, v, d) => (d?.level || 0) >= 2, arms: (c, v) => /Arm/.test(v.traits.Flank || ''),
  awake: (c) => !!c.state?.activated, dormant: (c) => !!c.state && !c.state.activated, low: (c) => !!c.state && stageOf(c.state) <= 2, mid: (c) => [3, 4].includes(stageOf(c.state)), high: (c) => stageOf(c.state) === 5 || (stageOf(c.state) === 6 && !c.state?.activated),
  settled: (c, v) => v.mine.lands >= 8, plantedhere: (c, v) => v._here('planted', c), tookhere: (c, v) => v._here('took', c), lefthere: (c, v) => v._here('left', c), letgohere: (c, v) => v._here('letgo', c), countedhere: (c, v) => v._here('counted', c), sathere: (c, v) => v.mine.long?.w === c.world?.name && !!c.world,
  took: (c, v) => v.mine.took.length > 0, counted: (c, v) => v.mine.counted.length > 0,
};
const meets = (when, c, v, d) => when.every((t) => (t[0] === '!' ? !COND[t.slice(1)]?.(c, v, d) : COND[t]?.(c, v, d)));

// ---- which pools an event draws from: [[pool, share], ...], or null for silence. `every`: seconds before that kind of remark again
const lower = (t) => (t >= 0 ? NAME[t]?.toLowerCase() : null);
const PLAN = {
  land: (d, c, v) => {
    const w = d.world || c.world || {}, m = v.mine, n0 = lower(w.nature?.[0]), n1 = lower(w.nature?.[1]), back = d.first === false || (m.worlds[w.n] || 0) > 1, special = ['silent', 'dark', 'one'].includes(w.kind) ? 'land.' + w.kind : null;
    if (m.lands === 1 && (c.ledger?.count?.('land') ?? 1) <= 1 && !special) return [['land.first', 1]];
    if (back && ['planted', 'took', 'left', 'letgo', 'counted'].some((k) => v._here(k, { world: w }))) return [['land.where', 5], ['land.again', 1]];
    if (back) return special ? [['land.again', 2], [special, 1]] : [['land.again', 2], ['land.where', m.long?.w === w.name ? 2 : 0]];
    if (special) return [[special, 1]];
    if (w.kind === 'moon') return [['land.moon', 3], ['land', 1]];
    return [['land', 1.6], ['land.' + n0, 3], ['land.' + n1, n1 && n1 !== n0 ? 0.6 : 0]];
  },
  leave: () => [['leave', 1]], orbit: () => [['orbit', 1]], 'enter-air': () => [['enter-air', 1]], fold: () => [['fold', 1]],
  arrive: (d) => ((d.system?.tier ?? d.system?.sun?.tier ?? 0) >= 4 ? [['arrive.deep', 1]] : [['arrive', 1]]),
  touch: (d) => ((d.speed || 0) > 9 ? [['hard', 1]] : null), splash: () => [['splash', 1]], glide: (d) => (d.on === false ? [['glide', 1]] : null), blink: () => [['blink', 1]],
  ring: (d) => (d.ok === false ? [['ring.miss', 1]] : (d.clean || 0) > 0.92 ? [['ring.clean', 1]] : null), 'ring-out': () => [['ring.out', 1]],
  'echo-seen': (d) => [[d.site?.form === 'sitter' ? 'echo.sitter' : 'echo.seen', 1]], 'echo-recorded': (d) => (d.first ? [['echo.first', 1]] : [['echo.kept', 1]]), 'cache-open': () => [['cache', 1]],
  // the door. Its third lamp is not remarked on: it opens a moment later. In and back again differ
  'gate-seen': () => [['gate.seen', 1]], 'gate-lamp': (d) => (d.n >= 3 ? null : [[d.n === 2 ? 'gate.two' : 'gate.lamp', 1]]), 'gate-open': () => [['gate.open', 1]], 'gate-cross': (d) => [[d.in === false ? 'gate.back' : 'gate.in', 1]], 'gate-done': () => [['gate.done', 1]], ghosts: () => [['ghosts', 1]],
  // what crosses with what, and who shows the way
  pair: (d) => (d.first === false ? null : [['pair', 1]]), made: (d) => (d.first === false ? null : [['made', 1]]), sprout: () => [['sprout', 1]], 'creature-leads': () => [['leads', 1]], 'creature-there': () => [['there', 1]], 'stalker-took': () => [['stole', 1]],
  // places and creatures one has to be ready for
  'hold-seen': () => [['hold.seen', 1]], 'hold-rim': (d) => [[d.ready ? 'hold.ready' : 'hold.rim', 1]], 'hold-lost': () => [['hold.lost', 1]], button: () => [['button', 1]], flask: (d) => [[d.on === false ? 'flask.done' : 'flask', 1]], 'ring-short': () => [['ring.short', 1]],
  gather: (d, c, v) => {
    const k = d.item?.kind, h = v.mine.here;
    if (v.mine.gathered === 1 && (c.ledger?.count?.('gather') ?? 1) <= 1) return [['gather.first', 1]];
    if (h.took >= 14 && h.took % 7 === 0) return [['gather.much', 1]];
    if (d.veiled) return [['gather.veiled', 3], ['gather', 1]];
    return [['gather', 2], [['crystal', 'fungus', 'water'].includes(k) ? 'gather.' + k : 'gather', 2]];
  },
  found: () => [['found', 1]], cast: () => [['cast', 1]], bite: () => [['bite', 1]], hooked: () => [['bite', 1]], lost: () => [['fish.lost', 1]], catch: () => [['catch', 1]],
  coffee: (d, c, v) => { const n = v._coffees(c); return [['coffee.' + n, POOLS['coffee.' + n] ? 9 : 0], ['coffee', 1]]; },
  'brew-start': () => [['brew.start', 1]], 'brew-done': () => [['brew.done', 1]],
  drink: (d, c, v) => {
    const came = [...(d.change?.came || [])].sort((a, b) => b.level - a.level)[0], went = d.change?.went?.[0], deep = (d.depth || depthOf(c)) >= 6;
    if (rings(c) === 1 || (!c.self && v.mine.rings === 1)) return [['drink.first', 1]];
    if (came) d.level = came.level;
    if (!came && !went) return [['drink.none', 2], ['drink', 1], ['drink.deep', deep ? 2 : 0]];
    return [['came.' + lower(came?.tone ?? -1), came ? 4 : 0], ['went.' + lower(went?.tone ?? -1), went ? 2.4 : 0], ['drink', 2.6], ['drink.deep', deep ? 2.6 : 0]];
  },
  letgo: (d, c, v) => (v.mine.letgos >= 3 ? [['letgo.many', 2], ['letgo', 1]] : [['letgo', 1]]),
  'tune-fork': () => [['tune.fork', 1]], 'tune-heart': () => [['tune.heart', 1]], plant: () => [['plant', 1]],
  'creature-near': (d) => { const s = d.spec || d.being?.spec || {}; return s.role === 'giant' || s.role === 'leviathan' ? [['giant', 1]] : s.temper === 'hunter' ? [['creature.hunter', 1]] : [['creature', 1]]; },
  startle: () => [['startle', 1]], 'giant-seen': () => [['giant', 1]], leviathan: () => [['leviathan', 1]],
  'singular-sign': () => [['singular.sign', 1]], 'met-singular': () => [['singular.met', 1]], 'singular-rung': () => [['singular.rung', 1]], 'took-note': () => [['note.took', 1]], 'left-note': () => [['note.left', 1]],
  'counter-near': () => [['counter.near', 1]], counted: () => [['counted', 1]], 'counter-gone': () => [['counter.gone', 1]],
  read: () => [['read', 1]], sit: (d) => (d.on === false ? null : [['sit', 1]]),
  idle: (d, c, v) => ((d.seconds || 0) < 75 ? null : v._fishing(c) ? [['fishless', 1]] : at(c, 'sitting') ? [['sit.long', 2], ['idle', 1]] : [['idle', 1]]),
  hour: (d) => [['hour.' + d.hour, 1]], weather: (d) => (POOLS['sky.' + d.sky] ? [['sky.' + d.sky, 1]] : null),
  veil: (d, c, v) => (d.open ? (v.mine.veils === 1 ? [['veil.first', 1]] : [['veil.open', 1]]) : [['veil.closed', 1]]),
  ramp: (d) => (d.open === false ? null : [['ramp', 1]]), engine: (d) => (d.on === false ? null : [['engine', 1]]), 'sit-helm': () => [['helm.sit', 1]], 'stand-helm': () => [['helm.stand', 1]],
  invite: (d, c, v) => (d.token === v.token ? [['invite.me', 1]] : [['invite.other', 1]]), dismiss: (d, c, v) => (d.token === v.token ? [['dismiss.me', 1]] : [['dismiss.other', 1]]),
};
const EVERY = { 'gate-seen': 120, 'gate-lamp': 60, 'gate-cross': 40, ghosts: 500, made: 420, sprout: 200, 'creature-leads': 500, 'creature-there': 300, 'stalker-took': 200, 'hold-seen': 600, 'hold-rim': 240, flask: 150, 'ring-short': 240, leviathan: 1500, leave: 400, orbit: 900, 'enter-air': 1100, touch: 700, splash: 900, glide: 1100, blink: 1300, ring: 700, 'ring-out': 600, 'echo-seen': 420, 'echo-recorded': 240, 'cache-open': 300, gather: 420, cast: 1500, bite: 1100, hooked: 1100, lost: 500, catch: 400, coffee: 300, 'brew-start': 1800, 'brew-done': 1100, plant: 300, 'creature-near': 420, startle: 1100, 'giant-seen': 1500, 'singular-sign': 900, 'counter-near': 300, 'counter-gone': 500, sit: 500, idle: 600, veil: 60, ramp: 2700, engine: 3600, 'sit-helm': 3600, 'stand-helm': 3600, read: 120, invite: 0 };
// heard on the bus, never remarked on
export const UNSAID = ['leave-note', 'moment', 'fight-armed', 'fight-eased', 'fight-drawn', 'fight-away', 'fight-rouse', 'fight-wind', 'fight-swing', 'fight-fire', 'fight-strike', 'fight-hit', 'fight-turned', 'fight-hurt', 'fight-dash', 'fight-move', 'fight-fell', 'fight-shatter', 'fight-stun', 'fight-mote', 'fight-matter', 'fight-form', 'fight-wear', 'fight-down', 'home-go', 'home-cut', 'home-gone', 'trip-home', 'tally', 'gained', 'ride', 'guild', 'cave', 'cave-seen', 'step', 'jump', 'giant-step', 'counter-step', 'other-tick', 'gate-knock', 'cut-start', 'cut-stop', 'cut', 'cut-glance', 'cut-grade', 'chunk', 'felled', 'picked', 'scan-out', 'scan-hold', 'scanned', 'identified', 'parcel', 'parcel-land', 'parcel-pop', 'built', 'card', 'rank', 'craft-snap', 'look', 'pot-in', 'pot-boil', 'machine-fed', 'star-fall', 'star-land', 'find', 'piece', 'goal', 'potion', 'potion-made', 'potion-gulp', 'potion-broke', 'mix', 'coil', 'soar', 'breach', 'counter-asks', 'counter-left', 'stalker-near', 'ring-start', 'ring-hold', 'door', 'say', 'ui-open', 'ui-close', 'ui-move', 'ui-pick', 'notice', 'gave', 'thin-air', 'cache-seen', 'unearth', 'gate-lit', 'gun-load', 'raid', 'lure', 'lure-won', 'core', 'pet', 'storm'];
export const SPOKEN = Object.keys(PLAN);
const LATE = new Set(['coffee', 'sit', 'idle', 'land', 'hour', 'stand-helm']);
const TALK = { clerk: 1, poet: 1.1, worrier: 0.8, mechanic: 1.1, mystic: 1.2, skeptic: 1, child: 0.75, soldier: 1.25 };      // how much quiet each likes between remarks
const PACE = 3.6;                                             // seconds a line stays up

const blank = () => ({ n: 0, said: 0, since: 0, lands: 0, folds: 0, coffees: 0, gathered: 0, rings: 0, letgos: 0, veils: 0, fish: 0, worlds: {}, first: '', here: { n: 0, took: 0 }, cast: 0, sat: 0, long: null, stage: -1, awake: null, letgo: [], took: [], left: [], counted: [], planted: [], story: { id: '', part: 0, at: 0, mark: 0, done: [] } });

export class Voice {
  constructor(token, traits = {}, memory = {}) { this.token = token; this.traits = traits; this.name = callsign(token); this.temper = temperOf(token, traits); this.own = TRAIT_KEYS.map((k) => TRAITS[`${k}/${traits[k]}`]).filter(Boolean); this.load(memory); this.owed = null; }
  load(memory) { const m = this.memory = memory || {}; m.heard ||= {}; m.types ||= {}; m.last ||= { t: -1e9, len: 0, by: 0 }; m.crew ||= {}; m.stories ||= []; const b = blank(); this.mine = m.crew[this.token] = Object.assign(b, m.crew[this.token] || {}); return this; }
  save() { return this.memory; }

  // ---- speaking
  react(event, data = {}, ctx = {}) { this.witness(event, data, ctx); return this.answer(event, data, ctx); }
  answer(event, data = {}, ctx = {}) {                         // the speaking half of react (chorus uses the halves apart)
    const now = this._now(ctx), d = { ...data }, news = this._news(ctx);
    if (this.owed && now > this.owed.until) this.owed = null;
    let pools = PLAN[event]?.(d, ctx, this) || null, type = event, own = false;
    if (event === 'invite' || event === 'dismiss') own = d.token === this.token;
    if (pools && LATE.has(event) && this._late(ctx)) pools = [...pools, ['late', 2.5]];
    const w = pools ? this._weight(pools) : 0;
    if (news && news.w >= w) { pools = news.pools; type = news.type; } else if (this.owed && this.owed.w >= w) { const o = this.owed; if (this._free(now)) { this.owed = null; const r = this._say(o.pools, o.d, o.c, now, o.type); if (r) return r; } }
    if (!pools) return null;
    const weight = news && type === news.type ? news.w : w, busy = !this._free(now);
    if (busy && weight >= 0.85 && !own) { if (!this.owed || this.owed.w <= weight) this.owed = { pools, d, c: { ...ctx }, w: weight, type, until: now + 150 }; return null; }      // hold it until the other has finished
    if (!own && !this._may(weight, type, now)) return null;
    const r = this._say(pools, d, ctx, now, type); if (r && news && type === news.type) news.done();
    return r;
  }
  muse(ctx = {}) {
    const now = this._now(ctx), news = this._news(ctx), m = this.mine, c = ctx, p = c.place || 'ship', w = c.world, night = c.clock?.hour === 'night';
    if (news) { const r = this._say(news.pools, {}, c, now, news.type); if (r) { news.done(); return r; } }
    if (this.owed && now < this.owed.until) { const o = this.owed; this.owed = null; const r = this._say(o.pools, o.d, o.c, now, o.type); if (r) return r; }
    const outside = p === 'foot' || p === 'sitting', deck = [['@own', outside ? 1.6 : 2.6], ['you', 1.1], ['recall', 1.7], ['state', c.state ? 0.7 : 0], ['count', night || w?.kind === 'silent' || w?.kind === 'dark' || m.counted.length ? 1.2 : 0.45]];
    if (c.others?.length) deck.push(['others', outside ? 0.5 : 1.5]);
    if (p === 'ship') deck.push(['ship', 3]); if (p === 'space') deck.push(['space', 3.4], ['ship', 0.8]); if (p === 'foot') deck.push(['foot', 3]); if (p === 'fold') deck.push(['fold', 3], ['space', 0.7], ['ship', 0.8]);
    if (p === 'sitting') deck.push(...(this._fishing(c) ? [['fishless', 6]] : [['sitting', 4], ['sit.long', m.sat && now - m.sat > 240 ? 3 : 0]]));
    if (w && outside) deck.push(['land.' + (w.nature?.length ? lower(w.nature[0]) : w.kind), 0.8], ['sky.' + sky(c), sky(c) === 'clear' ? 0 : 0.9], ['hour.' + c.clock?.hour, 0.5]);
    if (this._late(c)) deck.push(['late', 3]);
    return this._say(deck, {}, c, now, 'muse') || { token: this.token, lines: ['Mm.'], weight: 0.1, mood: 'quiet' };
  }
  wants(ctx = {}) {                                            // unasked: about once in five or ten quiet minutes, more while sitting or folding
    const now = this._now(ctx), l = this.memory.last, need = (ctx.place === 'fold' ? 85 : ctx.place === 'sitting' ? 150 : 400) * this._quiet(ctx);
    if (!this._free(now)) return false; if (this.owed || this._news(ctx)) return true;
    return now - l.t > need && now - Math.max(l.t, this.memory.types.muse || 0) > need;
  }
  hello(ctx = {}) { return this._say([['hello', 1]], {}, ctx, this._now(ctx), 'hello'); }      // you walked up to it

  // ---- the long stories. An instalment needs quiet, a few minutes, and some journey since the last one
  story(ctx = {}) {
    if (this._told && Math.abs(this._now(ctx) - this._told.at) < 3) return this._told.out;                       // asked twice in one breath: the same instalment
    const now = this._now(ctx), s = this.mine.story, m = this.mine, mark = m.lands + m.folds + m.rings, p = ctx.place || 'ship';
    if (!['ship', 'sitting', 'fold', 'space'].includes(p) || !this._free(now) || now - this.memory.last.t < 25 || now - (this.memory.types.story ?? -1e9) < 800) return null;
    if (!s.id) { if (s.done.length >= 3 || mark - s.mark < (s.done.length ? 6 : 2)) return null; s.id = this._pickStory(); if (!s.id) return null; s.part = 0; this.memory.stories.push(s.id); }
    else if (mark - s.mark < 1 || now - s.at < 480) return null;
    const S = STORIES.find((x) => x.id === s.id); if (!S) { s.id = ''; return null; }
    const out = { token: this.token, lines: S.parts[s.part], weight: 0.7, mood: s.part === S.parts.length - 1 ? 'tender' : 'quiet', id: S.id, title: S.title, part: s.part + 1, of: S.parts.length };
    s.part++; s.at = now; s.mark = mark; if (s.part >= S.parts.length) { s.done.push(s.id); s.id = ''; }
    this._spoke(now, out.lines.length, 'story'); this._told = { at: now, out }; return out;
  }
  _pickStory() { const free = storiesOf(this.token, this.traits, this.temper).filter((id) => !this.memory.stories.includes(id) && !this.mine.story.done.includes(id)); return free[0] || ''; }

  // ---- remembering
  witness(event, data = {}, ctx = {}) {
    const m = this.mine, now = this._now(ctx), w = data.world || ctx.world, at0 = { w: w?.name || '', t: now, l: m.lands }, add = (k, v) => { m[k].push(v); if (m[k].length > 12) m[k].shift(); };
    if (UNSAID.includes(event)) return;
    if (this.memory.seen && now - this.memory.seen > 72000) this.memory.gone = (now - this.memory.seen) / 3600;
    if (!m.n) m.since = now; m.n++;
    if (event === 'land' && w) { m.lands++; m.worlds[w.n] = (m.worlds[w.n] || 0) + 1; if (!m.first) m.first = w.name; if (m.here.n !== w.n) m.here = { n: w.n, took: 0 }; }
    if (event === 'fold') m.folds++;
    if (event === 'coffee') m.coffees++;
    if (event === 'gather') { m.gathered++; m.here.took++; }
    if (event === 'drink') m.rings++;
    if (event === 'letgo') { m.letgos++; add('letgo', at0); }
    if (event === 'veil' && data.open) m.veils++;
    if (event === 'took-note') add('took', at0);
    if (event === 'left-note') add('left', at0);
    if (event === 'counted') add('counted', { ...at0, thing: this._thing(data.item, null, w) || '' });
    if (event === 'plant') add('planted', { ...at0, thing: this._thing(data.item, null, w) || '' });
    if (event === 'cast') m.cast = now;
    if (event === 'catch') { m.fish++; m.cast = 0; }
    if (event === 'sit') { if (data.on === false) { const s = m.sat ? now - m.sat : 0; if (s > 150 && w && (!m.long || s > m.long.s)) m.long = { ...at0, s }; m.sat = 0; m.cast = 0; } else m.sat = now; }
    this.memory.seen = now;
  }
  _news(ctx) {                                                 // its own charge, or your long absence: said before anything lighter
    if (this.memory.seen && this._now(ctx) - this.memory.seen > 72000) this.memory.gone = (this._now(ctx) - this.memory.seen) / 3600;
    const s = ctx.state, m = this.mine, st = stageOf(s), now = this._now(ctx), away = ctx.away ?? this.memory.gone ?? 0;
    if (away >= 20 && !(now - this.memory.greeted < 72000)) return { type: 'away', w: 0.95, pools: [['away', 1]], done: () => { this.memory.greeted = now; this.memory.gone = 0; } };
    if (!s) return null;
    if (m.stage < 0) { m.stage = st; m.awake = !!s.activated; return null; }
    if (s.activated && !m.awake) return { type: 'awake', w: 1, pools: [['awake', 1]], done: () => { m.awake = true; m.stage = st; } };
    if (st > m.stage && now - (this.memory.types.charge ?? -1e9) < 2400) return null;      // one of them at a time
    if (st > m.stage) return { type: 'charge', w: 0.93, pools: [['charge.up', 1]], done: () => { m.stage = st; } };
    m.stage = st; return null;                                 // it can fall, too, when its keeper moves it on
  }

  // ---- inside
  _here(k, c) { return !!c.world && this.mine[k].some((x) => x.w === c.world.name); }
  _now(ctx) { return ctx.now ?? Date.now() / 1000; }
  _rng() { return new Rng(hash3(this.token, this.mine.n, this.mine.said), 'voice'); }
  _coffees(ctx) { return Math.max(this.mine.coffees, ctx.coffee || 0, ctx.ledger?.count?.('coffee') || 0); }
  _fishing(ctx) { return at(ctx, 'sitting') && this.mine.cast > 0 && this._now(ctx) - this.mine.cast > 60; }
  _late(ctx) { const h = ctx.real ?? new Date().getHours(); return h < 5 && this._now(ctx) - (this.memory.types.late || -1e9) > 9000; }
  _quiet(ctx) { const st = ctx.state ? stageOf(ctx.state) : 4; return this.temper.reduce((s, [t, v]) => s + v * TALK[t], 0) * (1.35 - 0.09 * st); }      // the further from awake, the quieter
  _free(now) { const l = this.memory.last; return now >= l.t + l.len * PACE + 2 || now < l.t - 60; }
  _weight(pools) { return pools.reduce((m, [n, s]) => (s > 0 && POOLS[n] ? Math.max(m, POOLS[n].weight) : m), 0); }
  _may(w, type, now, ctx = {}) {
    const M = this.memory, since = now - M.last.t - M.last.len * PACE;
    if (now >= M.last.t && since < 420 * Math.pow(1 - w, 1.5) * this._quiet(ctx)) return false;
    if (w < 0.85 && EVERY[type] && now - (M.types[type] ?? -1e9) < EVERY[type]) return false;
    return this._rng().chance(Math.min(1, 0.3 + w * 1.1));
  }
  _spoke(now, len, type) { this.memory.last = { t: now, len, by: this.token }; this.memory.types[type] = now; this.mine.said++; }
  _entries(name) { return name === '@own' ? this.own.flatMap((p) => p.entries) : POOLS[name]?.entries || []; }
  _say(pools, d, ctx, now, type) {
    const r = this._rng(), H = this.memory.heard, mix = new Map([...this.temper, ['any', 0.42]]);
    let left = pools.filter(([n, s]) => s > 0 && (n === '@own' || POOLS[n]));
    while (left.length) {
      const i = r.weighted(left.map((x) => x[1])), name = left[i][0], key = name === '@own' ? '@' + this.token : name, heard = H[key] || (H[key] = []), c = ctx;
      const fit = this._entries(name).filter((e) => mix.has(e.temper) && meets(e.when, c, this, d) && e.slots.every((s) => this._slot(s, d, c, 0)));
      let fresh = fit.filter((e) => !heard.includes(e.id));
      if (!fresh.length && fit.length && !(POOLS[name]?.weight < 0.4 && type !== 'muse' && r.chance(0.6))) {      // run out: start again, but not with what was said last; light remarks mostly just stop
        const last = heard.slice(-Math.min(3, fit.length - 1 || 0)); H[key] = heard.filter((id) => !fit.some((e) => e.id === id) || (fit.length > 1 && last.includes(id))); fresh = fit.filter((e) => !H[key].includes(e.id));
        if (fit.length === 1 && type !== 'muse' && this.memory.lastId === fit[0].id) fresh = [];
      }
      if (!fresh.length) { left = left.filter((x, k) => k !== i); continue; }
      const tempers = [...new Set(fresh.map((e) => e.temper))], t = tempers[r.weighted(tempers.map((x) => mix.get(x)))], e = r.pick(fresh.filter((x) => x.temper === t)), seed = r.u32();
      const lines = e.lines.map((l) => l.replace(/\{([A-Za-z]+)\}/g, (m, s) => this._slot(s, d, c, seed)));
      (H[key] ||= []).push(e.id); this.memory.lastId = e.id; this._spoke(now, lines.length, type); if (name === 'late') this.memory.types.late = now;
      return { token: this.token, lines, weight: POOLS[name]?.weight ?? 0.2, mood: e.mood, pool: name };
    }
    return null;
  }
  _thing(item, spec, w) { return item ? the(low(item.name || nameThing(item, spec, w))) : null; }
  _slot(slot, d, c, seed) { const big = slot[0] !== slot[0].toLowerCase(), v = this._fill(slot.toLowerCase(), d, c, seed); return v && big ? cap(String(v)) : v; }
  _fill(s, d, c, seed) {
    const m = this.mine, m0 = this.memory, now = this._now(c), w = d?.world || c.world, here = w?.name, aged = (list) => { const l = list.filter((x) => x.w && x.w !== here && (m.lands > x.l || now - x.t > 900)); return l.length ? l[(seed >>> 3) % l.length] : null; };
    const num = (n, min = 1) => (n >= min ? words(n) : null);
    switch (s) {
      case 'me': return this.name;
      case 'world': return here;
      case 'sun': return d?.system?.sun?.name || d?.system?.name || c.sun?.name;
      case 'nature': return SHOWN[w?.nature?.[0]];
      case 'other': return d?.token && d.token !== this.token ? callsign(d.token) : c.others?.length ? callsign(tok(c.others[(seed >>> 5) % c.others.length])) : null;
      case 'thing': return this._thing(d?.item, d?.spec, w);
      case 'species': return d?.spec ? the(low(nameSpecies(d.spec, w))) : null;
      case 'pair': return d?.name || null;
      case 'need': return SHOWN[d?.tone] || null;
      case 'coffees': return num(this._coffees(c), 2);
      case 'rings': return num(Math.max(rings(c), c.self ? 0 : m.rings), 2);
      case 'depth': return num(d?.depth || depthOf(c), 2);
      case 'lands': return num(Math.max(m.lands, c.ledger?.count?.('land') || 0), 2);
      case 'folds': return num(Math.max(m.folds, c.ledger?.count?.('fold') || 0), 4);
      case 'backs': return num(m.worlds[w?.n] || 0, 2);
      case 'taken': return num(m.here.took, 2);
      case 'letgos': return num(m.letgos, 2);
      case 'charge': return c.state?.charge ? words(c.state.charge) : null;
      case 'away': { const h = c.away ?? m0.gone ?? 0; return h < 20 ? null : h < 40 ? 'a day' : h < 24 * 13 ? words(Math.round(h / 24)) + ' days' : h < 24 * 60 ? words(Math.round(h / 168)) + ' weeks' : words(Math.round(h / 730)) + ' months'; }
      case 'first': return m.first && m.first !== here && m.lands >= 3 ? m.first : null;
      case 'letgo': return aged(m.letgo)?.w; case 'took': return aged(m.took)?.w; case 'left': return aged(m.left)?.w; case 'counted': return aged(m.counted)?.w;
      case 'lost': return aged(m.counted)?.thing; case 'planted': return aged(m.planted)?.thing; case 'plantedat': return aged(m.planted)?.w;
      case 'longest': return m.long && m.long.w !== here && m.lands > m.long.l ? m.long.w : null;
      default: return null;
    }
  }
}
const tok = (o) => (typeof o === 'number' ? o : o?.token);

// which stories are a seeker's own, best first
export function storiesOf(token, traits, temper = temperOf(token, traits)) {
  const has = new Set(Object.values(traits)), t = new Map(temper);
  return STORIES.filter((s) => !s.only || s.tags.some((x) => has.has(x))).map((s) => [s.id, s.tags.reduce((a, x) => a + (has.has(x) ? (s.only ? 1.2 : 0.42) : 0) + (t.get(x) || 0) * 0.5, 0) + new Rng(hash2(token, hashStr(s.id))).next() * 0.8]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}

// everyone aboard sees it; the one with most to say about it, who has been quiet longest, may speak
export function chorus(voices, event, data = {}, ctx = {}) {
  for (const v of voices) v.witness(event, data, { ...ctx, ...ctx.per?.[v.token] });
  const by = voices[0]?.memory.last.by, r = new Rng(hash2(voices[0]?.mine.n || 0, voices[0]?.token || 0), event), order = voices.map((v) => [r.next() + (v.token === by ? 0.5 : 0) - (data.token === v.token ? 5 : 0) - (v.owed ? 1 : 0), v]).sort((a, b) => a[0] - b[0]);
  for (const [, v] of order) { const a = v.answer(event, data, { ...ctx, ...ctx.per?.[v.token], others: voices.filter((x) => x !== v).map((x) => x.token) }); if (a) return a; }
  return null;
}
// two of them, when they think you are not listening. Quiet ship, not often
export function overheard(voices, ctx = {}, force = false) {
  if (voices.length < 2) return null;
  const M = voices[0].memory, now = voices[0]._now(ctx), heard = M.heard['@pairs'] || (M.heard['@pairs'] = []), r = new Rng(hash3(voices[0].token, voices[1].token, voices[0].mine.n + voices[0].mine.said), 'pair');
  if (!force && (!voices[0]._free(now) || now - M.last.t < 100 || now - (M.types.pair ?? -1e9) < 1500)) return null;
  const c = { ...ctx, others: [1] }, can = [];
  for (const a of voices) for (const b of voices) if (a !== b) PAIRS.forEach((p, i) => {
    if (heard.includes(i) || !meets(p.when, c, a, {})) return;
    const s = (t, v) => (t === 'any' ? 0.3 : v.temper.find((x) => x[0] === t)?.[1] || 0), sa = s(p.a, a), sb = s(p.b, b); if (sa > 0.18 && sb > 0.18) can.push([sa * sb * (p.when.length ? 2.5 : 1), p, i, a, b]);
  });
  if (!can.length) { if (heard.length > 12) heard.splice(0, heard.length - 6); return null; }
  const [, p, i, a, b] = can[r.weighted(can.map((x) => x[0]))]; heard.push(i); for (const v of [a, b]) v.mine.said++;
  M.last = { t: now, len: p.lines.length, by: b.token }; M.types.pair = now;
  return { a: a.token, b: b.token, lines: p.lines.map((x) => ({ token: (x.who ? b : a).token, text: x.text })), mood: 'dry', weight: 0.3 };
}
