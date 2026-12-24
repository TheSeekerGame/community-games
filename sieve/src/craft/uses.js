// What a thing is for, in plain words, and what each of its numbers means to whoever uses it. Read by the workshop, the
// cooker and the signs; the numbers themselves are made in plans.js and cook.js. No poetry: a use, a number, what raises it.
//
//   ABOUT[plan]      one or two short sentences: what one can do with it
//   ROWS[plan]       [{ key, label, say(value) -> text, by: [properties of the parts that raise it] }]
//   none(plan, key)  what the number is without the thing: what one compares the first one with
//   fromWhat(prop, least)    the kinds of things to look for
//   GROUPS           the pages of the workshop      groupOf(plan)
import { PLANS } from './plans.js';

const more = (v, base = 1) => { const p = Math.round((v / base - 1) * 100); return p === 0 ? 'normal' : `${p > 0 ? '+' : ''}${p}%`; };
export const CUTS = ['', 'soft wood, loose stone', 'hard wood, rock, metal', 'hard crystal', 'giant trees'];
export const ABOUT = {
  cutter: 'Cuts trees, stones and crystals. Hold E.', rod: 'Catches fish. Stand by water and press E. Fish make meals last longer.', lamp: 'Lights the way at night and under water. Press G.',
  bag: 'You can carry more kinds of things.', scanner: 'F shows what you can gather. Hold E to scan an animal.', boots: 'You jump higher and walk faster.', wing: 'Jump, then hold Space to glide.',
  bike: 'Fast travel on land and over water. Press H anywhere to get on or off.', scooter: 'You carry it with you. Hold Space in water and it pulls you.',
  drive: 'The ship flies faster, near planets and between stars.', jets: 'The ship climbs, brakes, turns and lands faster.', hold: 'Makes the ship bigger: more room in the storage.',
  builder: 'Build houses, furniture and machines, on any world.', glove: 'Pick one plant and you pick all of its kind around you.', radar: 'The map shows caves, rich veins and old machines.', cooker: 'Your meals last longer and work better.', refinery: 'Refining gives you more pieces.',
};
// said once, when such a thing has been built for the first time and one is back outside the page
export const NOW = { builder: 'Builder: press B outside', radar: 'Ship scanner: look at the map, press M', glove: 'Glove: pick any plant', rod: 'Rod: stand by water and press E', lamp: 'Lamp: press G', scanner: 'Scanner: hold E on an animal', wing: 'Wing: jump, then hold Space', scooter: 'You carry the sea scooter. Hold Space in water', bike: 'Hoverbike: press H' };
export const UPGRADE = 'Yours is the basic version. Better parts cut harder things.';      // said of the cutter one sets out with
export const ROWS = {
  cutter: [{ key: 'band', label: 'Cuts', say: (v) => CUTS[v] || '', by: ['hard'] }, { key: 'speed', label: 'Cutting speed', say: (v) => more(v, 0.85), by: ['light', 'live'] }, { key: 'gain', label: 'Pieces', say: (v) => more(v), by: ['clear'] }],
  rod: [{ key: 'far', label: 'Bigger fish', say: (v) => more(v), by: ['light'] }, { key: 'lure', label: 'Wait for a bite', say: (v) => more(1 - v), by: ['live'] }, { key: 'ease', label: 'Easier to pull in', say: (v) => more(1 + v * 2), by: ['springy'] }],
  lamp: [{ key: 'light', label: 'Light', say: (v) => more(v), by: ['live', 'clear'] }],
  bag: [{ key: 'room', label: 'Kinds you can carry', say: (v) => `${v}`, by: ['springy', 'light'] }],
  scanner: [{ key: 'far', label: 'Range', say: (v) => `${Math.round(v)} m`, by: ['clear'] }, { key: 'quick', label: 'Animal scan', say: (v) => `${(2.2 / v).toFixed(1)} s`, by: ['live'] }],
  boots: [{ key: 'leap', label: 'Jump height', say: (v) => more(v), by: ['springy'] }, { key: 'pace', label: 'Walking speed', say: (v) => more(v), by: ['light'] }],
  wing: [{ key: 'glide', label: 'Glide', say: (v) => (v ? more(v) : 'none'), by: ['light', 'springy'] }],
  bike: [{ key: 'speed', label: 'Top speed', say: (v) => `${Math.round(v * 3.6)} km/h`, by: ['live', 'light'] }, { key: 'leap', label: 'Jump', say: (v) => (v ? `${v.toFixed(1)} m` : 'none'), by: ['springy'] }],
  scooter: [{ key: 'swim', label: 'Swimming speed', say: (v) => more(v), by: ['live'] }],
  drive: [{ key: 'speed', label: 'Flying speed', say: (v) => more(v), by: ['live', 'clear'] }],
  jets: [{ key: 'jet', label: 'Climb, brake, turn, land', say: (v) => more(v), by: ['hard', 'light'] }],
  builder: [{ key: 'reach', label: 'Reach', say: (v) => (v ? `${v.toFixed(1)} m` : 'none'), by: ['live', 'light'] }],
  glove: [{ key: 'pick', label: 'Reach', say: (v) => `${v.toFixed(1)} m`, by: ['springy', 'light'] }],
  radar: [{ key: 'range', label: 'Range', say: (v) => (v ? `${(v / 1000).toFixed(1)} km` : 'none'), by: ['clear', 'light'] }],
  cooker: [{ key: 'long', label: 'Meals last', say: (v) => more(v), by: ['live'] }, { key: 'rich', label: 'Meals work', say: (v) => more(v), by: ['hard'] }],
  refinery: [{ key: 'makes', label: 'Pieces from refining', say: (v) => `${v}`, by: ['hard'] }],
  hold: [{ key: 'store', label: 'Places in storage', say: (v) => `${v}`, by: ['hard', 'light'] }],
};
const BARE = { reach: 0, pick: 0, range: 0, long: 1, rich: 1, makes: 2, room: 10, store: 12, glide: 0, lure: 0, ease: 0, speed: 1, light: 1, far: 1 };
export const none = (plan, key) => (plan === 'bike' ? { speed: 6.8, leap: 0 }[key] : BARE[key] ?? 1);
// where such matter usually comes from
export const fromWhat = (prop, n) => ({ hard: n > 3 ? 'metal' : 'loose stone', light: 'plants', springy: 'wood, reeds', live: 'metal, crystal', clear: 'crystal' }[prop]);
// in which places a species grows or lies, by what its niche says (essence/ecology.js), in the fewest words
export function whereOf(s, w) {
  if (s.cave) return 'in caves';
  const N = s.niche; if (!N) return ''; if (N.under) return 'under water'; if (N.shore) return 'by the water'; if (w?.kind === 'moon') return 'anywhere'; if (N.geo) return s.loose ? 'anywhere, more in the mountains' : 'mountains, a few on the plains'; if (s.role === 'giant' || s.role === 'tree') return N.high[1] > 0.7 ? 'forests, also high up' : 'forests on low ground'; const wet = N.wet[0] > 0.3 ? 'wet ground' : N.wet[1] < 0.8 ? 'dry ground' : ''; return wet || (N.high[1] > 0.7 ? 'plains and hills' : 'low ground');
}
export const GROUPS = [['tools', 'Tools'], ['vehicles', 'Vehicles'], ['ship', 'Ship']];
export const groupOf = (plan) => PLANS[plan]?.group || 'tools';
