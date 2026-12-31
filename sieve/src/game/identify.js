// What a scan tells of a world, in plain words, the same wherever it is shown: the moment of the scan (ui/identified.js), the map and the log. Pure.
// Ask atlas.read(world) first: before that scan nothing of this may reach the screen, only UNREAD.
//   identityOf(world) -> [{ id, name, text }]      always in this order: what says size pull day climate air life danger gives.  Values are the true ones
//   what: "Blackwell, a harsh planet", or for a world without a type of its own what it is: "A cold, wet planet".  says: its one sentence
import { reportOf, TYPES, FAMILIES } from '../universe/types.js';
import { dangerOf } from '../beasts/genome.js';
import { Terrain } from '../planet/terrain.js';
import { ecologyOf } from '../essence/ecology.js';
import { kindOf } from '../craft/matter.js';
import { HEAPS, heapOf } from '../craft/heaps.js';
import { RARITY, rareOf } from '../craft/rarity.js';

export const UNREAD = 'Not scanned yet. Land and scan to find out what it is';
const an = (w) => `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`, cap = (s) => s && s[0].toUpperCase() + s.slice(1), list = (L) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0] || ''), step = (v, L) => { for (const [most, w] of L) if (v < most) return w; };
const heat = (h) => step(h, [[-0.55, 'very cold'], [-0.2, 'cold'], [0.2, 'mild'], [0.55, 'warm'], [9, 'hot']]), wet = (w) => step(w, [[0.18, 'very dry'], [0.38, 'dry'], [0.62, 'damp'], [9, 'wet']]);
const km = (m) => (m < 9500 ? (m / 1000).toFixed(1) : String(Math.round(m / 1000)));
// the shape of its ground: the great shape it has (universe/world.js shapeOf), else that of its first nature (planet/terrain.js _form)
const SHAPE = { mesa: 'table mountains', canyon: 'deep canyons', towers: 'towers of rock', scarp: 'long cliffs', pan: 'a flat, dry pan', dunes: 'high dunes', craters: 'old craters', fins: 'thin walls of rock', domes: 'round domes of rock', holes: 'deep round holes' };
const LAND = ['stepped hills', 'low hills cut by channels', 'sharp ridges and fire craters', 'soft plateaus with needles', 'long ridges, all one way', 'tilted plates of rock', 'broad pillars and hollows', 'steep ranges and stepped ravines'];
const GREAT = { cone: 'lone mountains', eye: 'great rings of hills', wall: 'great straight walls', well: 'great wells', tower: 'great winding towers', crown: 'circles of stone needles' };
const SCAR = { dust: 'Dust has filled its hollows', cracks: 'Long cracks run through it', ridges: 'Ridges lie side by side on it', crags: 'Steep crags make a near horizon' };
const FALLS = { rain: 'rain', snow: 'snow', spores: 'falling spores', ash: 'falling ash', dust: 'blowing dust' };

// how much of it lies under the sea, 0..1: counted, on points spread evenly
const SEAS = new WeakMap();
export function seaOf(w) {
  if (w.land.sea === null) return 0; if (SEAS.has(w)) return SEAS.get(w); const T = new Terrain(w), N = 600; let n = 0;
  for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963; if (T.sample(Math.cos(a) * r, y, Math.sin(a) * r, 400).alt < w.land.sea) n++; } SEAS.set(w, n / N); return n / N;
}
const sea = (s) => (s > 0.9 ? 'a sea almost without land' : s > 0.6 ? 'wide seas' : s > 0.3 ? 'seas' : s > 0.08 ? 'small seas' : s > 0.01 ? 'a few lakes' : 'hardly any water');
function landSays(w, s) {
  const L = w.land, form = L.shape ? (L.shape.kind === 'pan' && L.sheet !== undefined ? 'a pan of shallow water like a mirror' : SHAPE[L.shape.kind]) : LAND[w.nature[0]] || 'hills';
  const more = [L.great && GREAT[L.great.kind], L.cap && L.cap < 0.86 && 'white poles', w.rings && 'rings around it'].filter(Boolean); return `${cap(form)}. ${cap(list([L.sea !== null ? sea(s) : 'no sea', ...more]))}`;
}
// the best material there is to take, if it is Rare at least: '. Best: Epic metal'
function bestOf(w) {
  const e = ecologyOf(w), B = {}; for (const s of [...e.minerals, ...e.flora]) { if (s.veil >= 0 || s.fuel || s.scenery || s.role === 'tuft') continue; const k = kindOf(s), h = heapOf({ kind: k, species: s.id, grade: s.grade }), r = rareOf(s, w, k); if (h && r > (B[h] || 1)) B[h] = r; }
  const top = Math.max(0, ...Object.values(B)); return top ? `. Best: ${RARITY[top].name} ${list(Object.keys(B).filter((h) => B[h] === top).map((h) => HEAPS[h].name.toLowerCase()))}` : '';
}
const KNOWN = new WeakMap();
export function identityOf(w) {
  if (KNOWN.has(w)) return KNOWN.get(w); const R = reportOf(w), T = w.gen && R.type && !['remnant', 'bare'].includes(R.type) ? TYPES[R.type] : null, land = w.kind === 'land', L = [], add = (id, name, text) => { if (text) L.push({ id, name, text }); }, s = land ? seaOf(w) : 0, climate = `${heat(w.heat)} and ${wet(w.wet)}`;
  const what = { land: () => (T ? `${T.name}, ${an(FAMILIES[R.family].kind)} planet` : `${cap(an(`${heat(w.heat)}, ${wet(w.wet)}${w.gen ? `, ${R.type === 'bare' ? 'barren' : 'living'}` : ''} planet`))}`), moon: () => (w.land.scar?.young.length ? 'A moon with young craters' : 'A bare moon'), dark: () => 'A dark world', silent: () => 'A silent world', one: () => 'The last world' }[w.kind]();
  add('what', 'What it is', what); add('says', 'In short', { land: () => (T ? T.says : landSays(w, s)), moon: () => `${SCAR[w.land.scar?.kind] || 'Old craters lie on older ones'}. No air, and stars at noon`, dark: () => 'Black ground, lit from within through its cracks', silent: () => 'White, flat and mirrored. Nothing moves here', one: () => 'White and very small. No other world comes after it' }[w.kind]());
  add('size', 'Size', `${km(w.radius * 2)} km across, ${Math.round(w.radius * Math.PI * 2 / 1000)} km around`); add('pull', 'Pull', `${w.gravity.toFixed(1)} m/s², ${step(w.gravity, [[3.2, 'very light: you jump far'], [6.8, 'light'], [8.8, 'medium'], [99, 'heavy']])}`); add('day', 'Day', `${Math.round(w.day / 60)} minutes from dawn to dawn`);
  if (land) add('climate', 'Climate', `${climate}${w.land.sea !== null ? `, ${s < 0.01 ? 'hardly any' : `${Math.round(s * 100)}%`} sea` : ', no sea'}`);
  const a = w.air; add('air', 'Air', !a.density ? 'none. The sky is black by day too' : `${a.see > 6500 ? 'clear' : a.see > 3000 ? 'hazy' : 'thick fog'}, you see about ${a.see < 950 ? `${Math.round(a.see / 100) * 100} m` : `${(a.see / 1000).toFixed(a.see < 9500 ? 1 : 0)} km`}${FALLS[a.falls] ? `, ${FALLS[a.falls]}` : ''}${a.storm > 0.35 ? ', lightning' : ''}`);
  add('life', 'Life', { land: () => (w.life <= 0 ? 'nothing grows' : w.life < 0.2 ? 'very little grows' : w.life < 0.45 ? 'some plants' : w.life < 0.75 ? 'many plants' : 'plants nearly everywhere'), moon: () => 'nothing grows', dark: () => 'a few plants, few animals', silent: () => 'none', one: () => 'none' }[w.kind]());
  const quiet = w.kind === 'silent' || w.kind === 'one'; add('danger', 'Dangers', quiet ? 'none' : list([...R.dangers, `hostile animals, ${dangerOf(w)} of 6`])); add('gives', 'There is', quiet ? 'nothing to gather' : `${list(R.resources)}${bestOf(w)}`); KNOWN.set(w, L); return L;
}
