// The words of the interface. Plain and short: a thing has a name, and a second line only where it holds something one could
// not guess. No poetry here, nothing that describes what can be seen. The companions (crew/) and what is carved in stone (ruins/) speak for themselves.
//   HINT hint(id)       said once, when it first helps: about your own keys and gear only
//   giftOf(tone, level) what a nature lets you do      changeLines(change) veilLine(tone, open)      what a drink did
//   HOLD shortLine(tone)                               hard places, and what is missing
import { NAME } from '../essence/tones.js';

export const HINT = {
  carry: 'What you carry is safe in the ship and in a dome.',
  ring: 'Hold E to gather. Let go as the ring closes.', steep: 'The closer your timing, the better the quality.', mix: 'Two things in one brew make a third.', cast: 'Cast, and wait until the float goes under.',
  drink: 'Look out of the window.', ringed: 'What you drink changes what you see and can do.', invite: 'Companions can come outside with you.', companion: 'Companions can come outside with you.', fold: 'Hold Space to travel faster.', chart: 'Pick any star on the chart to go there.',
  space: 'Point at any star and press E to go there.', cabin: 'What you find is used here, aboard.', back: 'The door is still open.',
  glide: 'You can glide now. Jump, and hold Space.', run: 'You run faster now.', swim: 'You swim faster now.', climb: 'You can climb now. Walk straight up the rock.', step: 'You can jump ahead now. Press R.', machine: 'Old machines work for you now.',
  gate: 'Three lamps, three things to find.', ghost: 'Drink its colour to reach it.', otherside: 'One thing in here can be taken.', star: 'The door points to another star.', string: 'One bulb for every door opened.',
  'fight-strike.keys': 'Left mouse hits. The third hit in a row is the hardest.', 'fight-strike.pad': 'X hits. The third hit in a row is the hardest.', 'fight-strike.touch': 'Tap strike. The third hit in a row is the hardest.',
  'fight-dash.keys': 'Shift dashes. Nothing can hurt you while you dash.', 'fight-dash.pad': 'RB dashes. Nothing can hurt you while you dash.', 'fight-dash.touch': 'Tap dash. Nothing can hurt you while you dash.',
  'fight-shoot.keys': 'You won a shot. Right mouse fires it. K changes it.', 'fight-shoot.pad': 'You won a shot. RT fires it.', 'fight-shoot.touch': 'You won a shot. It has its own button now.',
  'fight-page.keys': 'K opens the arsenal: change weapons, shots and forms there.', 'fight-page.pad': 'The arsenal is beside the satchel: change weapons, shots and forms.', 'fight-page.touch': 'The arsenal is beside the satchel: change weapons, shots and forms.',
  'fight-learn.keys': 'Hold F on it while it attacks to learn its form.', 'fight-learn.pad': 'Hold Y on it while it attacks to learn its form.', 'fight-learn.touch': 'Hold learn form while it attacks to learn its form.',
  'fight-draw.keys': 'A creature is near. Press 1 to take out your weapon.', 'fight-draw.pad': 'A creature is near. RT takes out your weapon.', 'fight-draw.touch': 'A creature is near. Tap weapon to take it out.',
  'fight-wear.keys': '4 takes the form you learnt. 4 again changes you back.', 'fight-wear.pad': 'Choose the form in the arsenal, beside the satchel.', 'fight-wear.touch': 'Tap its picture, low on the screen, to take the form.',
  'fight-drink.keys': 'X drinks a potion, also in the middle of a fight.', 'fight-drink.pad': 'Up drinks a potion, also in the middle of a fight.', 'fight-drink.touch': 'Tap a bottle to drink it, also in a fight.',
  'fight-weak': 'Large numbers: this body is weak to what you hit with.', 'fight-tough': 'Small grey numbers: this body resists what you hit with.',
  hold: 'You need more of this colour to go in.', flask: 'A flask works for three minutes, anywhere.', short: 'You need more of the missing colour.',
};
export const HINTS = HINT, hint = (id) => HINT[id] || null;

//            a little, a lot. In the order of the natures: Still Tide Ember Haze Gale Glass Loam Spark
const SHORT = [['Walk on the beds of lakes', 'Hunting creatures ignore you'], ['Swim fast', 'Walk on water'], ['Buds open near you', 'You give light'], ['Creatures do not startle', 'Drift through things'], ['Glide', 'Ride the wind upward'], ['See far', 'Jump ahead a dozen steps'], ['Things grow in your footprints', 'Climb anything'], ['Run', 'Old machines wake near you']];
export const giftOf = (tone, level) => SHORT[tone]?.[(level || 1) - 1] || null;
export const veilLine = (tone, open) => (open ? `You can see ${NAME[tone]} life now` : `${NAME[tone]} life is hidden again`);
export function changeLines(change) {
  if (!change) return []; const one = (c, came) => ({ tone: c.tone, level: c.level, came, name: NAME[c.tone], text: came ? `${NAME[c.tone]} ${c.level >= 2 ? 'strong' : 'gained'}` : `${NAME[c.tone]} ${c.level ? 'weaker' : 'lost'}` });
  return [...(change.came || []).map((c) => one(c, true)), ...(change.went || []).map((c) => one(c, false))];
}

// hard places: what one is called, and what is said on waking aboard afterwards. `line` at its rim: what it takes
export const HOLD = ['The deep quiet', 'The undertow', 'The furnace ground', 'The standing fog', 'The long wind', 'The bitter cold', 'The closed wood', 'The lightning field'].map((name, t) => ({ name, line: `${name}. Needs ${NAME[t]}`, back: 'You passed out and woke up aboard. Nothing is lost' }));
export const shortLine = (tone) => `Not enough ${NAME[tone]}`;
export const ASK = { note: { text: 'It has given you its call', a: 'Keep it', b: 'Leave it' } };

export const CREDITS = [
  { title: 'The Sieve', lines: ['Set in the universe of The Seeker.', 'A community work. Not an official release of the project.'] },
  { title: 'The Seeker', lines: ['Includes or adapts assets from The Seeker by The Seeker contributors, licensed CC BY 4.0: https://creativecommons.org/licenses/by/4.0/ . Original project: https://github.com/TheSeekerGame/the-seeker . Changes were made where applicable.'] },
  { title: 'SEEKER NET', lines: ['The 2,222 seekers, from TheSeekerGame/collections, MIT OR Apache-2.0.'] },
  { title: 'Made with', lines: ['three.js, MIT.', 'Tektur and Chakra Petch, SIL Open Font License 1.1.'] },
];
