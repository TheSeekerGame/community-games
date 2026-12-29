// The words of the interface. Plain and short: a thing has a name, and a second line only where it holds something one could
// not guess. No poetry here, nothing that describes what can be seen. The companions (crew/) and what is carved in stone (ruins/) speak for themselves.
//   HINT hint(id)       said once, when it first helps: about your own keys and gear only
//   giftOf(tone, level) goneOf(tone, level) what a nature lets you do, and does not any more      changeLines(change) veilLine(tone, open)      what a drink did
//   HOLD shortLine(tone)                               hard places, and what is missing
import { SHOWN } from '../essence/tones.js';

export const HINT = {
  carry: 'What you carry is safe in the ship and in a dome.',
  ring: 'Hold E to collect. Let go when the ring closes.', steep: 'Better timing gives better quality.', mix: 'Two things in one drink make something new.', cast: 'Throw the line and wait until the float goes under water.',
  drink: 'Look out of the window.', ringed: 'What you drink changes what you see and can do.', invite: 'The crew can come outside with you.', companion: 'The crew can come outside with you.', fold: 'Hold Space to travel faster.', chart: 'Pick any star on the star map to go there.',
  space: 'Point at any star and press E to go there.', cabin: 'You use what you find here, in the ship.', back: 'The door is still open.',
  glide: 'You can glide now. Jump, and hold Space.', run: 'You run faster now.', swim: 'You swim faster now.', climb: 'You can climb now. Walk straight up the rock.', step: 'You can jump ahead now. Press R.', machine: 'Old machines work for you now.',
  gate: 'Find three things for the three lamps.', ghost: 'Drink its color to reach it.', otherside: 'You can take one thing from here.', star: 'The door points to another star.', string: 'One light for every door you opened.',
  'fight-strike.keys': 'Left mouse hits. The third hit is the hardest.', 'fight-strike.pad': 'X hits. The third hit is the hardest.', 'fight-strike.touch': 'Tap hit. The third hit is the hardest.',
  'fight-dash.keys': 'Shift dashes. Nothing can hurt you while you dash.', 'fight-dash.pad': 'RB dashes. Nothing can hurt you while you dash.', 'fight-dash.touch': 'Tap dash. Nothing can hurt you while you dash.',
  'fight-shoot.keys': 'You got a new shot. Right mouse shoots it. K changes it.', 'fight-shoot.pad': 'You got a new shot. RT shoots it.', 'fight-shoot.touch': 'You got a new shot. It has its own button now.',
  'fight-page.keys': 'K opens the weapons page. Change weapons and shots there.', 'fight-page.pad': 'Change weapons and shots on the weapons page, next to the bag.', 'fight-page.touch': 'Change weapons and shots on the weapons page, next to the bag.',
  'fight-learn.keys': 'Hold F on it while it attacks to learn its form.', 'fight-learn.pad': 'Hold Y on it while it attacks to learn its form.', 'fight-learn.touch': 'Hold learn form while it attacks to learn its form.',
  'fight-draw.keys': 'A creature is near. Press 1 to take out your weapon.', 'fight-draw.pad': 'A creature is near. RT takes out your weapon.', 'fight-draw.touch': 'A creature is near. Tap weapon to take it out.',
  'fight-wear.keys': '4 takes the form you learned. 4 again changes you back.', 'fight-wear.pad': 'Choose the form on the weapons page, next to the bag.', 'fight-wear.touch': 'Tap its picture, low on the screen, to take the form.',
  'fight-drink.keys': 'X drinks a potion, also in the middle of a fight.', 'fight-drink.pad': 'Up drinks a potion, also in the middle of a fight.', 'fight-drink.touch': 'Tap a bottle to drink it, also in a fight.',
  'fight-weak': 'Big numbers: your weapon is strong against this creature.', 'fight-tough': 'Small gray numbers: your weapon is weak against this creature.',
  hold: 'You need more of this color to go in.', flask: 'A drink from the bottle works for three minutes, anywhere.', short: 'You need more of the missing color.',
};
export const HINTS = HINT, hint = (id) => HINT[id] || null;

//            a little, a lot. In the order of the natures (essence/tones.js)
const SHORT = [['You can walk under water', 'Hunters do not attack you'], ['You swim fast', 'You can walk on water'], ['Flowers open near you', 'You give light'], ['Animals do not run away', 'You can go through things'], ['You can glide', 'You can fly up with the wind'], ['You can see far', 'You can jump 12 meters ahead'], ['Plants grow where you walk', 'You can climb anything'], ['You run fast', 'Old machines start near you']];
//            the same, gone again: nothing left of it, or only a little
const GONE = [['You cannot walk under water now', 'Hunters attack you again'], ['You swim slower again', 'You cannot walk on water now'], ['Flowers stay closed again', 'You give no light now'], ['Animals run away again', 'You cannot go through things now'], ['You cannot glide now', 'You cannot fly up with the wind now'], ['You cannot see so far now', 'You cannot jump ahead now'], ['Plants do not grow where you walk now', 'You cannot climb everything now'], ['You run slower again', 'Old machines do not start now']];
export const giftOf = (tone, level) => SHORT[tone]?.[(level || 1) - 1] || null;
export const goneOf = (tone, level) => GONE[tone]?.[level || 0] || null;
export const veilLine = (tone, open) => (open ? `You can see ${SHOWN[tone]} life now` : `${SHOWN[tone]} life is hidden again`);
export function changeLines(change) {
  if (!change) return []; const one = (c, came) => ({ tone: c.tone, level: c.level, came, name: SHOWN[c.tone], text: came ? giftOf(c.tone, c.level) : goneOf(c.tone, c.level) });
  return [...(change.came || []).map((c) => one(c, true)), ...(change.went || []).map((c) => one(c, false))];
}

// hard places: what one is called, and what is said on waking aboard afterwards. `line` at its rim: what it takes
export const HOLD = ['The quiet place', 'The deep water', 'The hot ground', 'The thick fog', 'The strong wind', 'The great cold', 'The thick forest', 'The lightning field'].map((name, t) => ({ name, line: `${name}. Needs ${SHOWN[t]}`, back: 'You fell asleep and woke up in the ship. You lost nothing' }));
export const shortLine = (tone) => `Not enough ${SHOWN[tone]}`;
export const ASK = { note: { text: 'It gave you its voice', a: 'Keep it', b: 'Leave it' } };

export const CREDITS = [
  { title: 'The Sieve', lines: ['Set in the universe of The Seeker.', 'Made by the community. Not an official release of the project.'] },
  { title: 'The Seeker', lines: ['Includes or adapts assets from The Seeker by The Seeker contributors, licensed CC BY 4.0: https://creativecommons.org/licenses/by/4.0/ . Original project: https://github.com/TheSeekerGame/the-seeker . Changes were made where applicable.'] },
  { title: 'SEEKER NET', lines: ['The 2,222 seekers, from TheSeekerGame/collections, MIT OR Apache-2.0.'] },
  { title: 'With', lines: ['antoni-minkiewicz: close-up mining, ideas for clearer crafting.'] },
  { title: 'Made with', lines: ['three.js, MIT.', 'Tektur and Chakra Petch, SIL Open Font License 1.1.'] },
];
