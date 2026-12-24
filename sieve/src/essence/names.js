// What things are called. Pure functions of what the thing is, so the same thing always has the same name.
//   nameSpecies(spec, world)      "saltbell", "smoke alder", "ferryman's lantern", "leave-the-light-on"
//   nameThing(item, spec, world)  "dusk-picked saltbell", "rain spar from Merin", "the note of the patient one"
//   nameBrew(items, brew)         "salt and smoke" ... "the harbour you did not mention" ... "nearly you"
//   describe(item)                one line; an attentive reader can tell from it which natures are inside
// Names are lower case, ready for the middle of a sentence. Places keep their capitals.
import { Rng, hash2, hash3 } from '../core/hash.js';
import { ranked } from './essence.js';
import { nameOf } from '../core/numbers.js';

const L = (s) => s.trim().split(/\s*,\s*/);
//            the first half of a name, by nature: Still Tide Ember Haze Gale Glass Loam Spark
const HEAD = [
  L('stone, bone, grey, hush, cairn, slate, chalk, flint, pale, sill, plumb, lead, pew, kerb, lid, monk, plinth, rest, anvil, tomb'),
  L('salt, brine, tide, ferry, wrack, harbour, ebb, sluice, well, moon, net, rope, weir, quay, spill, shoal, rain, keel, eel, pearl'),
  L('ember, kiln, lamp, wick, rust, hearth, brick, coal, dusk, amber, bread, kettle, oven, cinder, clay, match, stove, saffron, tallow, copper'),
  L('mist, smoke, moth, drowse, milk, wool, blur, dim, breath, sleep, murk, ghost, steam, cobweb, dove, fog, lull, ash, muslin, whisper'),
  L('wind, chaff, kite, feather, gull, sail, vane, dust, straw, flag, loft, plume, whistle, tatter, hill, swift, ribbon, paper, lark, sky'),
  L('glass, ice, frost, pane, needle, mirror, blue, sliver, cold, edge, rime, thin, window, star, clear, lens, pin, knife, bright, twin'),
  L('moss, root, mould, worm, bog, peat, loam, burrow, turnip, log, toad, cellar, fern, marrow, ivy, hedge, sap, mulch, butter, badger'),
  L('wire, spark, fuse, nettle, static, storm, quick, jolt, signal, itch, nerve, switch, relay, thunder, zinc, hum, tick, coil, flicker, needle'),
];
// the second half, by what it is. A leading + is written as one word with the first half.
const TAIL = {
  flower: L('+bell, +cup, +wort, +eye, +button, +thimble, sleeve, collar, trumpet, +lace, candle, bonnet, +tongue, slipper, +penny, purse, +cress, lantern, +mallow, +rue, +clover, +vetch'),
  tree: L('alder, pine, beech, elm, yew, larch, thorn, hazel, willow, birch, rowan, poplar, hornbeam, plane, medlar, spruce, aspen, linden, quince, cedar'),
  tall: L('steeple, chimney, mast, pillar, gantry, tower, column, belfry, stack, spire'),
  shrub: L('broom, bramble, gorse, heather, myrtle, privet, whin, currant, sage, juniper, spindle, elder, briar, sloe'),
  fungus: L('+cap, +ear, shelf, button, loaf, +gill, stool, parasol, bracket, puff, plate, +lamp, saucer, +foot, hat'),
  tuft: L('grass, sedge, fescue, +hair, bent, fringe, whisker, oat, darnel, brome'),
  reed: L('reed, cane, rush, pipe, flag, sedge, flute, wand'),
  kelp: L('ribbon, wrack, kelp, strap, +weed, rope, lace, belt, tangle, garter'),
  crystal: L('glass, spar, quartz, salt, pane, tooth, needle, splinter, comb, hone, beryl, feldspar, mica'),
  stone: L('+stone, sill, cobble, boulder, bench, slab, marker, loaf'),
  critter: L('vole, shrew, mouse, hopper, dormouse, stoat, skink, toad, newt, beetle, cricket, leveret, pipit, weevil'),
  grazer: L('hind, ewe, hart, ram, goat, heifer, mare, tapir, walker, kneeler, elk, stilt, bell-ox, browser'),
  stalker: L('marten, fox, heron, lynx, follower, watcher, sidler, stoat, cat, mink, lurcher'),
  flyer: L('tern, kite, martin, swift, plover, finch, moth, lapwing, crake, gull, rook, snipe, petrel, curlew'),
  drifter: L('lantern, bladder, bell, sail, balloon, parasol, drifter, wanderer, lamp, veil, bonnet'),
  behemoth: L('walker, strider, wader, hill, ferryman, belfry, elder, drover, pilgrim, ox'),
  fish: L('bream, tench, char, perch, dace, loach, roach, ling, smelt, goby, burbot, gudgeon, rudd, sculpin, lamprey, flounder, blenny, pike, sprat, wrasse, eel, grayling'),
  leviathan: L('sounder, undertow, long-ox, deep-walker, ploughman, sexton, barge, drifter'),
};
const ADJ = L('lesser, late, drowsy, common, low, tall, winter, blind, patient, shy, weeping, nodding, creeping, wandering, old, little, false, true, double, early, narrow, bitter, sweet, quiet, crooked, northern, upland, hollow, mourning, kindly');
const BEAST = L('lesser, common, blind, patient, shy, wandering, old, little, long-legged, quiet, crooked, northern, upland, solitary, barefoot, short-sighted, polite, grey-backed, left-handed, winter, narrow, sleepless, soft-footed, kindly');
const SWIMS = BEAST.filter((x) => !/leg|foot|hand/.test(x)), STACKED = new Set([...ADJ, ...BEAST].map((x) => x + ' '));
const WHOSE = L("widow's, ferryman's, baker's, sexton's, tinker's, sailor's, weaver's, lamplighter's, sleeper's, miller's, beekeeper's, clerk's, nobody's, stranger's, grandmother's, postman's, shepherd's, night nurse's, glazier's, orphan's, watchman's, cook's, piper's, mapmaker's, dancer's, innkeeper's, surgeon's, bride's");
// the kind of name a plant gets when someone has lived beside it
const SAID = L(`leave-the-light-on, come-home-by-dark, stay-a-while, sit-by-me, ask-again-later, mind-the-step, not-for-the-house, two-left-standing, look-behind-you, wait-for-rain, count-me-out,
one-too-many, odd-one-in, left-at-the-table, hold-my-coat, back-in-a-minute, nearly-morning, say-it-twice, no-hurry, last-to-leave, lamp-in-the-hall, hush-the-baby, turn-the-key, open-the-window, who-goes-there,
kettle's-on, not-today, talk-to-me-later, somebody's-boots, over-the-hill, shut-the-gate, wipe-your-feet, never-mind-me, meet-me-after, all-in-good-time, cold-hands, forgive-the-mess, keep-the-change, mother's-watching, never-sent,
goodnight-stairs, bring-a-spoon, long-way-round, sorry-I'm-late, up-before-you, one-more-hour, borrowed-ladder, sing-it-lower, turn-out-your-pockets, all-my-brothers, room-for-one, don't-wait-up, listen-at-the-door, soup-on-Tuesday,
thirteen-at-table, mend-it-tomorrow, once-was-enough, breathe-on-it, tell-no-one, half-a-loaf, still-here, quite-all-right, put-it-back, lost-the-thread, where-was-I, pardon-my-back, old-news, you-first, step-over-me, only-asking`);
const WORDS = [['bone', .82, .8, .72], ['white', .95, .95, .95], ['grey', .55, .57, .6], ['slate', .32, .38, .46], ['black', .08, .08, .1], ['rust', .6, .3, .18], ['copper', .72, .45, .3], ['clay', .6, .42, .34], ['apricot', .95, .68, .5], ['rose', .82, .5, .55], ['plum', .4, .22, .36], ['violet', .48, .38, .66], ['mauve', .66, .54, .7], ['indigo', .22, .24, .46], ['blue', .35, .55, .78], ['pale blue', .7, .84, .92], ['teal', .2, .5, .5], ['green', .3, .55, .32], ['moss', .4, .48, .26], ['sage', .6, .68, .55], ['mint', .62, .92, .8], ['straw', .84, .78, .5], ['ochre', .7, .55, .25], ['brown', .36, .26, .2]];
const colourOf = (c) => { if (!c) return ''; const g = c.map((v) => Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2)); let b = '', m = 9; for (const [n, x, y, z] of WORDS) { const d = (x - g[0]) ** 2 + (y - g[1]) ** 2 + (z - g[2]) ** 2; if (d < m) { m = d; b = n; } } return b; };

const placeOf = (world, item) => (world?.name || (item?.from ? nameOf(item.from.n) : 'nowhere')).split(' ')[0];
const join = (a, b) => (b[0] === '+' ? (a.slice(-1) === b[1] || /[aeiou]$/.test(a) && /[aeiou]/.test(b[1]) ? a + ' ' + b.slice(1) : a + b.slice(1)) : a + ' ' + b);
const kindOf = (s) => (s.medium && s.role === 'giant' ? 'behemoth' : s.role === 'giant' ? 'tall' : TAIL[s.role] ? s.role : 'flower');

export function nameSpecies(spec, world) {
  if (spec.find && spec.name) return spec.name;                 // the rare things have names of their own (craft/finds.js, caves/species.js)
  const r = new Rng(hash2(spec.id ?? spec.seed ?? 1, 0x4a3e), 'name'), kind = kindOf(spec), beast = !!spec.medium || kind === 'fish', tails = TAIL[kind], t = spec.veil >= 0 && r.chance(0.5) ? spec.veil : spec.tone ?? 0;
  const head = r.pick(HEAD[t]); let tail = r.pick(tails); while (tail.replace('+', '') === head) tail = r.pick(tails);
  const plain = tail.replace('+', ''), core = join(head, tail), growing = ['flower', 'shrub', 'fungus', 'kelp', 'reed'].includes(kind), u = r.next();
  if (spec.singular) return r.pick(['the last ', 'the lone ', 'the only ']) + core;
  if (growing && u < (spec.veil >= 0 ? 0.2 : 0.11)) return r.pick(SAID);
  if (growing && u < 0.26) return r.pick(WHOSE) + ' ' + plain;
  if (u < 0.4) return r.pick(beast ? (spec.medium === 'water' ? SWIMS : BEAST) : ADJ) + ' ' + core;
  if (u < 0.5) { const c = colourOf(spec.colors?.b || spec.colors?.body); if (c && !core.includes(c)) return c + ' ' + plain; }
  if (u < 0.58 && world?.name) return placeOf(world) + ' ' + plain;
  return core;
}

const WHEN = { dawn: L('dawn-picked, first-light, early, cold-morning'), dusk: L('dusk-picked, last-light, late, evening'), night: L('night-picked, lamplit, midnight, sleepless'), day: L('noon, plain, broad-daylight') };
const FELL = { rain: L('rained-on, wet, rain-heavy'), snow: L('snowed-on, snow-picked, numb'), storm: L('storm-picked, struck, thunder-shy'), fog: L('fog-picked, half-seen, grey-morning'), ash: L('ash-dusted, singed'), dust: L('wind-dried, dust-blown'), spores: L('pollen-heavy, seeded'), aurora: L('aurora-lit, green-lit') };
const FELLNOUN = { rain: 'rain', snow: 'snow', storm: 'storm', fog: 'fog', ash: 'ash', dust: 'dust', spores: 'pollen', aurora: 'aurora' };
const LONE = [L('patient, unmoved, heavy, silent'), L('drenched, returning, salt-white, moonlit'), L('warm, rust-coloured, glowing, evening'), L('half-seen, grey, sleeping, soft-spoken'), L('high, windblown, far-off, restless'), L('clear, blue, narrow, doubled'), L('mossy, many-footed, old, overgrown'), L('quick, bright-eyed, crackling, wide-awake')];
const AFTER = L('that turned to look, that would not close, nobody else saw, that knew the way, with your name in it, that followed you out, that had been waiting, still humming, that grew overnight, from the other side, that leaned toward you, with the wrong shadow, out of season, meant for someone else, that let you, for the second time');
const REPLY = L('what was waiting at %, the one that hummed first, the other half of the tune, something addressed to you, what grew for you at %, the reply from %, the one that knew you, what % had been keeping, your place at the table, the one with your outline, the thing you were humming, a letter from %, the one that turned round, what you would have grown, the seat saved at %, the rest of the sentence');

export function nameThing(item, spec, world) {
  const r = new Rng(hash3(item.uid ?? item.seed, item.seed, 0x7111), 'thing'), at = placeOf(world, item), sky = item.sky, hour = item.hour;
  if (item.kind === 'brew') return item.name || nameBrew([], item);
  if (item.kind === 'answer') return r.pick(REPLY).replace('%', at);
  if (item.kind === 'note') { const a = r.pick(LONE[spec?.tone ?? item.tone ?? 0]); return r.pick([`the call of the ${a} one`, `the ${a} one's call`, `what the ${a} one sang`, `the ${a} call from ${at}`, `the only song at ${at}`, `the call of the ${a} one`]); }
  if (item.kind === 'water') { const f = FELLNOUN[sky]; return r.pick([`water from ${at}`, `${hour === 'day' ? 'noon' : hour || 'still'} water, ${at}`, f ? `${f} water from ${at}` : `still water from ${at}`, `a cup of ${at}`]); }
  const base = nameSpecies(spec || { id: item.species, role: item.kind === 'graft' ? 'flower' : item.kind, tone: item.tone, veil: item.veil }, world).replace(/^the /, ''), fish = item.kind === 'fish', local = base.startsWith(at), full = base.split(' ').length > 2 || STACKED.has(base.split(' ')[0] + ' ') || base.length > 24;
  if (item.planted || item.kind === 'graft') return r.pick([`${base} of two places`, `homegrown ${base}`, `the ${base} you planted`, `second-year ${base}`, `${base} from cuttings`]);
  const fell = FELL[sky] && r.chance(0.6) ? r.pick(FELL[sky]) : null, rough = (item.clean ?? 1) < 0.35 ? r.pick(item.kind === 'crystal' ? L('cracked, chipped') : L('bruised, torn, startled')) : null;
  let pre = rough || fell || (hour && (hour !== 'day' || r.chance(0.2)) ? r.pick(WHEN[hour] || ['plain']) : ''); if (fish) pre = pre.replace('-picked', '-caught'); if (item.kind === 'crystal') pre = pre.replace('-picked', '-cut'); if (full || (pre && base.startsWith(pre.split('-')[0]))) pre = '';
  if (item.depth >= 4 && r.chance(Math.min(0.75, 0.16 * (item.depth - 2)))) return `the ${base} ${r.pick(AFTER)}`;
  if (item.kind === 'crystal' && FELLNOUN[sky] && !local && r.chance(0.5)) return `${FELLNOUN[sky]} ${base.split(' ').pop()} from ${at}`;
  const u = r.next(); if (pre && u < 0.5) return `${pre} ${base}`; if (!local && u < 0.74) return `${base} from ${at}`; if (pre && !local && u < 0.84) return `${pre} ${base} from ${at}`; return base;
}

// ---- what is in the cup. The first ones are recipes; the deep ones are about you
const STUFF = [L('stone, chalk, bone, lead, slate'), L('salt, rain, brine, rope, tidewater'), L('rust, clay, embers, toast, lamp oil'), L('smoke, milk, wool, steam, moth dust'), L('straw, dust, feathers, wind, paper'), L('ice, pins, blue, frost, window glass'), L('moss, bark, earth, roots, mushrooms'), L('copper, static, nettles, thunder, wire')];
const TASTE = [L('grey, heavy, plain, level'), L('salt, cold, brimming, slack'), L('warm, rust-red, slow, burnt'), L('cloudy, sleepy, pale, soft'), L('thin, dry, restless, high'), L('clear, sharp, blue, doubled'), L('thick, green, crowded, kindly'), L('quick, bright, prickling, wakeful')];
const NOUN = [L('winter, stair, quarry, weight, wall, chair, long table, snowed-in room, doorstep, pause'), L('harbour, river, ferry, shore, rain, well, crossing, boat, tide, bath'), L('kitchen, lamp, summer, stove, evening, orchard, coat, bread, birthday, porch'), L('sleep, corridor, dream, rumour, morning, face, afternoon, half-hour, lullaby, name'), L('road, hill, distance, flag, kite, field, open door, farewell, letter, balcony'), L('mirror, window, twin, frost, key, star, photograph, shape, edge, far side'), L('garden, cellar, crowd, path, forest, family, seed, house, hedge, supper'), L('switch, storm, engine, signal, minute, alarm, word, first step, wire, argument')];
const DID = L('kept, did not mention, left on, came back for, borrowed, forgot to close, walked past, were promised, never sent, almost opened, gave away, slept through, used to be, said no to, will not need, left early, were late for, grew out of, kept meaning to visit, carried upstairs');
const FOR = L('for one, for later, for company, with the door open, before breakfast, in another room, at the wrong hour, for the road, without the sugar, by the window, in the dark, with nobody in it, twice, for a stranger');
const SELF = L('your other hands, how you used to walk, the room you are not in, someone at the door, who you were at supper, your coat on somebody else, what the mirror was keeping, your mother\'s handwriting, the voice you use for animals, a chair pulled out for you, the way you say goodnight, what you would have said, the shape you leave in bed, your name in a different mouth, what your shadow does all day, the last person to see you, whoever washed your cup, the stairs in the dark, a photograph of you leaving, what you were about to do, the one who stayed home, both of your birthdays, the tune before the words, everyone you were on Tuesday, the hand you do not write with, somebody else\'s good shoes, how you looked asleep, the version with the window shut, a stranger who knows your step, what you say to kettles, the longer way home, your side of the argument, whoever answers when you call, the time you nearly stayed, all the doors you held, the back of your own head, what you left in the other coat, the name you were almost given, half of a handshake, the person the letter was for, your weight on the stairs, the end of your own story, what you would save from a fire, a joke you never finished, whose turn it was, the light under your door, the last thing you put down, your reflection leaving first');
const SAYS = L('not yet, yes, almost, here, again, nearly, so it was, neither, enough, still warm, not today, after you, you again, one more, go on, no, soon, mind the step, that will do, it was only me');
const LAST = L('nearly you, the same river again, still warm, nobody\'s turn, yes, here, not yet, again, one left over, the rest, what is left when you go, almost, only this, the end of the hall, no reply needed, enough, you again, the quiet part, past the last house, before there was a name for it, neither, so it was, the one after the last, a light on somewhere');
const ORD = L('second, third, other, last but one, borrowed, unopened, ordinary, wrong, next, same');

export function nameBrew(items = [], brew = {}) {
  const d = brew.depth || 0, n = items.length || brew.parts?.length || 0; if (!n && !d) return 'black coffee';
  const r = new Rng(hash2(brew.seed ?? 1, 0xb7e3), 'brew'), rk = brew.chord ? ranked(brew.chord) : [brew.tone ?? 0], a = rk[0], b = rk[1] ?? a, u = r.next();
  if (d <= 2) { const x = r.pick(STUFF[a]); let y = r.pick(STUFF[b]); if (y === x) y = r.pick(STUFF[(b + 3) % 8]); return u < 0.42 ? `${x} and ${y}` : u < 0.62 ? `${r.pick(TASTE[b])} ${r.pick(['broth', 'tea', 'coffee', 'cup', 'cordial'])}` : u < 0.82 ? `${r.pick(TASTE[a])} ${y}` : `${x} ${r.pick(FOR)}`; }
  const x = r.pick(NOUN[a]), y = r.pick(NOUN[b]);
  if (d <= 5) return u < 0.3 ? `the ${r.pick(ORD)} ${x}` : u < 0.52 ? `${/^[aeiou]/.test(x) ? 'an' : 'a'} ${x} ${r.pick(FOR)}` : u < 0.7 ? `${r.pick(TASTE[b])} ${x}` : u < 0.88 && x !== y ? `the ${x} behind the ${y}` : `what the ${x} owed`;
  if (d <= 9) return u < 0.62 ? `the ${x} you ${r.pick(DID)}` : u < 0.8 ? r.pick(SELF) : x !== y ? `the ${x} without the ${y}` : `the ${x} before this one`;
  if (d <= 14) return u < 0.52 ? r.pick(SELF) : u < 0.76 ? `the ${x} you ${r.pick(DID)}` : `${r.pick(SAYS)}, said the ${x}`;
  return u < 0.45 ? r.pick(LAST) : u < 0.65 ? `${r.pick(SAYS)}, said the ${x}` : u < 0.8 ? `only the ${x}` : u < 0.9 ? r.pick(SELF) : `the ${x}, again`;
}

// ---- one line about a thing. First what is strongest in it, then what is behind that
const MAIN = [
  ['Heavier than it looks, and in no hurry.', 'It does not roll when you set it down.', 'Quiet in the hand. The hand goes quiet too.', 'Smells of nothing. A great deal of nothing.', 'You keep expecting it to weigh less.', 'It has the patience of a doorstep.', 'Grey, all the way in.', 'Your pulse slows down while you hold it.', 'It makes the noise in the room lie down.', 'It sits where you put it, and stays sat.', 'Like holding a stone that is holding you.', 'Nothing about it is waiting for anything.'],
  ['Smells of rope and low tide.', 'Damp, however long you dry it.', 'It leans toward the nearest water.', 'It leaves salt on your fingers.', 'It swells a little, and shrinks, and swells.', 'Hold it to your ear. Yes. That.', 'It has been somewhere, and come back.', 'It leaves a wet ring on the table.', 'The coffee in your cup tilts when it is near.', 'It tastes of weather over water.', 'It is never quite where you set it down.', 'Cold, then not, then cold again. Slowly.'],
  ['Warm, where nobody was holding it.', 'It glows if you shade it with your hand.', 'Smells like a kitchen with the door shut.', 'The colour of the last hour of the day.', 'It opens a little when you breathe on it.', 'It has kept some of the sun back for later.', 'Like a stone from beside a fire.', 'It ticks softly, the way hot metal does.', 'Bread, rust, lamp oil.', 'It makes the corner you put it in look kinder.', 'Buds turn toward it. So do you.', 'It dries the hand that holds it.'],
  ['You look at it, and think of something else.', 'Its edge is never quite where you touch it.', 'Smells of wool, and of having slept.', 'Soft as breath, and about as easy to keep.', 'Harder to see when you look straight at it.', 'You forget that it is in your hand.', 'Smoke with nowhere to go.', 'It makes the lamp look further away.', 'You have already lost it twice.', 'It muffles whatever is near it.', 'It seems to be leaving, without moving.', 'Milk, moth wings, an unmade bed.'],
  ['It lifts, if you open your hand.', 'Dry, light, and facing away from you.', 'It hums when you walk quickly.', 'Smells of a long way off.', 'It has never been indoors before.', 'It turns to point where the wind is going.', 'It weighs less each time you pick it up.', 'Straw, chalk dust, open windows.', 'It rattles, though nothing in it is loose.', 'It lands well, however you drop it.', 'Holding it, you look at the horizon.', 'It would rather be outside.'],
  ['Cold, exact, and sharper than it needed to be.', 'Your reflection in it is a moment late.', 'You can see the far hills in it, quite close.', 'It throws a small bright shape on the wall.', 'It rings when you set it down.', 'There is another one inside it, facing out.', 'Blue at the edges, nothing in the middle.', 'Thinner from one side than from the other.', 'It has no smell at all. It has an outline.', 'You see your hand through it, and past your hand.', 'It shows you the room, with one thing moved.', 'It cuts the lamplight into neat pieces.'],
  ['It has put out a root since this morning.', 'Smells of under a log.', 'Several things at once, getting along.', 'It is bigger than when you picked it.', 'There is something living in it. Several somethings.', 'It leaves a crumb of earth wherever it has been.', 'It would like to be put in the ground.', 'Mushrooms, wet bark, old books.', 'It is already mending where you cut it.', 'It clings. It is friendly about it.', 'The shelf under it has begun to sprout.', 'It hums with small lives, none of them in a rush.'],
  ['The hair on your wrist stands up for it.', 'It tastes like a coin held on the tongue.', 'The lamp flickers when you pick it up.', 'It ticks, a little faster than your pulse.', 'It makes you want to finish your sentence.', 'Old switches click when you carry it past.', 'It snaps, softly, if you tease it.', 'It smells the way air does before thunder.', 'It will not keep still on the shelf.', 'It makes your teeth feel awake.', 'Blue in the dark, briefly, twice.', 'You put it down, and your hand is still going.'],
];
const BEHIND = [
  ['There is weight at the bottom of it.', 'Underneath, it is very still.', 'It settles last, and deepest.', 'It ends in silence.', 'Some of it will not be moved.', 'It slows as you watch.'],
  ['There is a line of salt along the edge.', 'Something in it goes out, and returns.', 'It is wet at the heart.', 'It knows where the sea is.', 'It comes back to you, after a while.', 'Now and then it drips.'],
  ['It is warm, further in.', 'Something in it is still lit.', 'There is a coal at the middle.', 'It ends like a stove going out.', 'One side of it has caught the sun.', 'It softens near a lamp.'],
  ['It blurs as you turn it.', 'Part of it is not quite here.', 'It slips the mind, a little.', 'There is fog at the back of it.', 'You cannot say where it stops.', 'It sleeps, mostly.'],
  ['It pulls upward, very slightly.', 'There is a draught in it.', 'It would like to be let go.', 'It is lighter on one side.', 'It stirs when the door opens.', 'Some of it has already left.'],
  ['It has an edge, if you look for it.', 'Something in it looks back.', 'It ends very clean.', 'There is a far side to it.', 'It catches the light and keeps a corner.', 'It is colder than the room.'],
  ['It is growing, very slowly.', 'Something green has started in it.', 'There is more of it than you thought.', 'It has company.', 'It has begun to take root in the rest.', 'It smells of rain on earth.'],
  ['It hums, if you listen.', 'There is a small shock at the end.', 'Something in it is awake.', 'It has a quick pulse in it.', 'It prickles.', 'The needle on the gauge moves.'],
];
const SIP = [
  ['Thick, grey, unhurried. The cup is heavier than it should be.', 'It does not steam. It simply is hot.', 'You could stand a spoon in the quiet of it.', 'It goes down like a stair, one step at a time.'],
  ['It moves in the cup when nobody has moved the cup.', 'Salt first. Then something like coming home.', 'It has a shoreline. You can see where it has been.', 'Cold at the lip and warm underneath, like a bay.'],
  ['It lights the underside of your hand.', 'It smells like somebody has stayed up for you.', 'Sweet, burnt, evening-coloured.', 'The cup is warm for an hour after it is empty.'],
  ['The steam does not rise. It looks around.', 'You have drunk some already. You do not remember it.', 'It tastes of a word that you nearly had.', 'You cannot see the bottom. It is not deep.'],
  ['It is mostly air, and the air is going somewhere.', 'It empties a little by itself.', 'Dry as a hilltop. It makes you sit up.', 'It tastes of the far end of a road.'],
  ['Clear to the bottom, and then a little further.', 'There is a face in it, a sip ahead of yours.', 'So cold that it has a sound.', 'It lies perfectly flat. It is showing you the ceiling.'],
  ['Something has sprouted on the rim.', 'It tastes of a great many small agreements.', 'Dark, crowded, kind. It has bits in.', 'You are fairly sure that it is alive, and fond of you.'],
  ['It fizzes against the spoon. The lamp leans in.', 'You are awake before you have picked it up.', 'It tastes like the second before a good idea.', 'Small blue lights, and a smell of rain on wire.'],
];
const FAR = ['Nobody else could have found this.', 'It seems to have been expecting you.', 'It could only have come after the last one.', 'You have no idea how you would explain it.', 'It is a long way from anything.', 'It is a little afraid of you, or for you.', 'It looks like the end of a very long sentence.', 'There is only the one.'];

export function describe(item) {
  const r = new Rng(hash2(item.seed ?? 1, 0xde5c), 'line'), ch = item.chord, rk = ch ? ranked(ch) : [item.tone ?? 0], a = rk[0] ?? 0, b = rk[1];
  if (item.kind === 'brew' && !(item.parts?.length) && !item.depth) return 'Black, hot, bitter. It leaves you exactly as you are.';
  const first = r.pick((item.kind === 'brew' ? SIP : MAIN)[a]);
  if ((item.depth || 0) >= 5 && r.chance(0.35)) return first + ' ' + r.pick(FAR);
  return b !== undefined && (!ch || ch[b] > 0.15) ? first + ' ' + r.pick(BEHIND[b]) : first;
}
