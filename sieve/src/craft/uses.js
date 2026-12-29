// What a thing is for, in plain words, and what each of its numbers means to whoever uses it. Read by the workshop, the
// cooker and the signs; the numbers themselves are made in plans.js and cook.js. No poetry: a use, a number, what raises it.
//
//   ABOUT[plan]      one or two short sentences: what one can do with it
//   ROWS[plan]       [{ key, label, say(value) -> text, by: [properties of the parts that raise it] }]
//   none(plan, key)  what the number is without the thing: what one compares the first one with
//   fromWhat(prop, least)    the kinds of things to look for
//   wanted(slot)     what a place takes: { need, from, text }. need is '' where every piece of that kind will do, so nobody has to compare numbers
//   GROUPS           the pages of the workshop      groupOf(plan)
import { PLANS, partName } from './plans.js';
import { word } from './matter.js';

const more = (v, base = 1) => { const p = Math.round((v / base - 1) * 100); return p === 0 ? 'normal' : `${p > 0 ? '+' : ''}${p}%`; };
export const CUTS = ['', 'soft wood, small stones', 'hard wood, rock, metal', 'hard crystal', 'giant trees', 'Blue Diamond', 'Green Diamond', 'Sea Diamond', 'Sea Iron', 'Red Iron', 'Yellow Diamond', 'Purple Iron', 'Purple Diamond'];
export const ABOUT = {
  cutter: 'Cuts trees, stones and crystals. Hold E.', pocket: 'You get two. Put one next to a rock or a tree. It collects 20 pieces.', rod: 'Catches fish. Stand by water and press E. Fish go into potions too.', lamp: 'Gives light at night and under water. Press G.',
  scanner: 'F shows what you can collect. Hold E to scan an animal.', boots: 'You jump higher and walk faster.', wing: 'Jump, then hold Space to glide.',
  bike: 'Fast travel on land and over water. Press H anywhere to get on or off.', scooter: 'You always have it with you. Hold Space in water to swim fast.',
  drive: 'The ship flies faster, near planets and between stars.', jets: 'The ship climbs, brakes, turns and lands faster.',
  builder: 'Build domes, furniture and machines, on any world.', glove: 'Pick one plant and you pick all of its kind around you.', radar: 'The map shows caves, rich rocks and old machines.', cooker: 'Your potions last longer and work better.', refinery: 'You get more pieces when you refine a material.',
  blade: 'A fast weapon. The edge decides which creatures it hurts most.', lance: 'A long weapon. It hits far away.', maul: 'A slow, heavy weapon. It pushes creatures back and stops them for a moment.', plating: 'You take less damage and have more health.',
};
// said once, when such a thing has been built for the first time and one is back outside the page
export const NOW = { pocket: 'Small collector: stand by a rock, press N', builder: 'Builder: press B outside', radar: 'Ship scanner: look at the map, press M', glove: 'Glove: pick any plant', rod: 'Fishing rod: stand by water and press E', lamp: 'Lamp: press G', scanner: 'Scanner: hold E on an animal', wing: 'Wing: jump, then hold Space', scooter: 'Sea scooter: hold Space in water', bike: 'Hoverbike: press H', blade: 'Sword: left mouse button in a fight', lance: 'Spear: left mouse button in a fight', maul: 'Hammer: left mouse button in a fight', plating: 'You are wearing the armor' };
export const UPGRADE = 'You have the basic version. Better parts cut harder things.';      // said of the cutter one sets out with
// a number per property, in the order of PROPS: which kind of body it is good against (fight/hides.js)
const BODIES = ['armored', 'soft', 'crystal', 'jelly', 'dark'];
const WEAPONS = new Set(['blade', 'lance', 'maul']), weapon = (rate, reach) => [{ key: 'edge', label: 'Damage', say: (v) => more(v), by: ['hard', 'light', 'springy', 'live', 'clear'] }, { key: 'good', label: 'Double damage to', say: (v) => `${BODIES[v] || 'none'} creatures`, by: [] }, { key: 'rate', label: 'Speed', say: (v) => more(v), by: rate }, { key: 'reach', label: 'Reach', say: (v) => more(v), by: reach }, { key: 'weight', label: 'Pushes back', say: (v) => more(v), by: ['hard'] }];
export const ROWS = {
  cutter: [{ key: 'band', label: 'Cuts', say: (v) => CUTS[v] || '', by: ['hard'] }, { key: 'speed', label: 'Cutting speed', say: (v) => more(v, 0.85), by: ['light', 'live'] }, { key: 'gain', label: 'Pieces', say: (v) => more(v), by: ['clear'] }],
  pocket: [{ key: 'quick', label: 'Collecting speed', say: (v) => more(v), by: ['live', 'springy'] }],
  rod: [{ key: 'far', label: 'Bigger fish', say: (v) => more(v), by: ['light'] }, { key: 'lure', label: 'Waiting time', say: (v) => more(1 - v), by: ['live'] }, { key: 'ease', label: 'Easier to pull in', say: (v) => more(1 + v * 2), by: ['springy'] }],
  lamp: [{ key: 'light', label: 'Light', say: (v) => more(v), by: ['live', 'clear'] }],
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
  cooker: [{ key: 'long', label: 'Potions last', say: (v) => more(v), by: ['live'] }, { key: 'rich', label: 'Potions work', say: (v) => more(v), by: ['hard'] }],
  refinery: [{ key: 'makes', label: 'Pieces you get', say: (v) => `${v}`, by: ['hard'] }],
  blade: weapon(['light'], ['live']), lance: weapon(['light'], ['springy']), maul: weapon(['light', 'live'], []),
  plating: [{ key: 'guard', label: 'Damage taken', say: (v) => `${v > 0 ? '-' : ''}${Math.round(v * 100)}%`, by: ['hard'] }, { key: 'life', label: 'Health', say: (v) => `${Math.round(v)}`, by: ['springy', 'live'] }, { key: 'nimble', label: 'Dash again sooner', say: (v) => more(v), by: ['light'] }],
};
const BARE = { reach: 0, pick: 0, range: 0, long: 1, rich: 1, makes: 2, glide: 0, lure: 0, ease: 0, speed: 1, light: 1, far: 1, good: 0, guard: 0, life: 100, nimble: 1 };
export const none = (plan, key) => (key === 'reach' && WEAPONS.has(plan) ? 1 : plan === 'bike' ? { speed: 6.8, leap: 0 }[key] : BARE[key] ?? 1);
// where such matter usually comes from
export const fromWhat = (prop, n) => ({ hard: n > 3 ? 'metal' : 'small stones', light: 'plants', springy: 'wood, water grass', live: 'metal, crystal', clear: 'crystal' }[prop]);
const ANY = { 'hard 3': 'small stones or metal', 'hard 4': 'any metal', 'live 2': 'any metal or crystal' };          // no metal is less than hard 4 and live 2, no crystal less than live 2
export function wanted(s) { if (s.any) return { need: '', from: 'anything', text: 'anything, its highest number counts' }; const [p, v] = Object.entries(s.needs)[0], any = ANY[`${p} ${v}`], need = any ? '' : `${word(p)} ${v}`, from = any || fromWhat(p, v); return { need, from, text: any || `${from}, ${need}` }; }
// in which places a species grows or lies, by what its niche says (essence/ecology.js), in the fewest words
export function whereOf(s, w) {
  if (s.cave) return 'in caves';
  const N = s.niche; if (!N) return ''; if (N.under) return 'under water'; if (N.shore) return 'by the water'; if (w?.kind === 'moon') return 'anywhere'; if (N.geo) return s.loose ? 'anywhere, more in the mountains' : 'mountains, a few on flat land'; if (s.role === 'giant' || s.role === 'tree') return N.high[1] > 0.7 ? 'forests, also high up' : 'forests on low ground'; const wet = N.wet[0] > 0.3 ? 'wet ground' : N.wet[1] < 0.8 ? 'dry ground' : ''; return wet || (N.high[1] > 0.7 ? 'flat land and hills' : 'low ground');
}
export const GROUPS = [['tools', 'Tools'], ['weapons', 'Weapons'], ['vehicles', 'Vehicles'], ['ship', 'Ship']];
export const groupOf = (plan) => PLANS[plan]?.group || 'tools';
// ---- what a number does, said with the game's own numbers. props: { hard, light, ... } of a piece, kind: what it is
//   ladder(plan, slot, picks)      for a place of a plan, with what is in the others: [{ prop, key, label, least, steps: [text at least .. 5] }]. Only what changes something
//   tells(it, ideas)               -> { prop: text }: for every property it has, the plainest use of it among what one knows how to make
const REST = { hard: 0, light: 0, springy: 0, live: 0, clear: 0 }, least = (s) => ({ ...REST, ...s.needs }), can = (s, it) => !s.not?.includes(it.kind) && Object.entries(s.needs).every(([p, v]) => (it.props[p] || 0) >= v);
const stats = (plan, props) => PLANS[plan].does(PLANS[plan].slots.map((s) => ({ slot: s.id, props: { ...REST, ...(props[s.id] || least(s)) } })));
export function ladder(plan, slot, picks = {}) {
  const s = PLANS[plan].slots.find((x) => x.id === slot), own = picks[slot] || least(s), out = []; for (const prop of Object.keys(REST)) { const from = s.needs[prop] || 0, L = []; for (let v = from; v < 6; v++) L.push(stats(plan, { ...picks, [slot]: { ...own, [prop]: v } })); for (const q of ROWS[plan]) { const steps = L.map((x) => q.say(x[q.key])); if (new Set(steps).size > 1) out.push({ prop, key: q.key, label: q.label, least: from, steps, main: from > 0 }); } } return out.sort((a, b) => b.main - a.main);
}
// where each is looked for first: the thing whose number says it best
const FIRST = { hard: ['cutter head', 'cooker plate', 'jets nozzle', 'refinery drum'], live: ['bike engine', 'drive core', 'scooter motor', 'cutter head', 'lamp core', 'builder core'], springy: ['boots sole', 'bike seat', 'glove palm', 'wing spar', 'cutter grip', 'rod shaft'], light: ['bike frame', 'boots strap', 'cutter grip', 'wing skin', 'glove thread', 'rod line'], clear: ['scanner lens', 'radar lens', 'lamp glass', 'cutter head'] };
const num = (t) => (t === 'normal' ? [0, '%'] : (/^([+-]?[\d.]+)(.*)$/.exec(t) || []).slice(1)), more2 = (a, b) => { const [x, u] = num(a), [y, w] = num(b); if (x === undefined || y === undefined || (u !== w)) return b; const d = +(y - x).toFixed(1); return `${d > 0 ? '+' : ''}${d}${w}`; };
// two of those, before and after: the number that changed, once
export function changed(a, b) { const f = (t) => /^(.*?: .*?)([+-]?[\d.]+)(.*)$/.exec(t || ''), x = f(a), y = f(b); return x && y && x[1] === y[1] && x[3] === y[3] && x[2] !== y[2] ? `${x[1]}${x[2]} \u2192 ${y[2]}${y[3]}` : b; }
export function tells(it, ideas) {
  const out = {}; for (const p in REST) {
    const v = it.props[p] || 0; if (!v) continue; let said = '', want = ''; for (const at of FIRST[p]) { const [plan, slot] = at.split(' ');
      if (!ideas.includes(plan)) continue; const s = PLANS[plan].slots.find((x) => x.id === slot), name = `${PLANS[plan].name} ${partName(slot)}`; if (s.not?.includes(it.kind)) continue; if (!can(s, it)) { if (s.needs[p] > v && !want) want = `${name} needs ${s.needs[p]}`; continue; }
      const q = ladder(plan, slot, Object.fromEntries(PLANS[plan].slots.filter((x) => can(x, it)).map((x) => [x.id, it.props]))).find((x) => x.prop === p); if (!q) { if (s.needs[p] && !said) said = `good for: ${name}`; continue; } const now = q.steps[v - q.least]; said = `${name}: ${q.label.toLowerCase()} ${q.main ? now : more2(q.steps[0], now)}`; want = ''; break; }
    out[p] = [said, want].filter(Boolean).join('. ') || ''; } return out;
}
