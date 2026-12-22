// The interface's own words, and the way to the writer's: words.js is loaded when it exists and
// asked first; what is here is what is said without it. No numbers for natures, no word for depth.
import { NAME, TOUCHED, GIVEN } from '../essence/tones.js';
import { ranked } from '../essence/essence.js';
import * as Names from '../essence/names.js';

let W = null;
export const useWords = (m) => { if (m) W = m.default && typeof m.default === 'object' ? { ...m, ...m.default } : m; };
export const words = () => W;
// ask the writer's module for the first of these names it has; else null
export function ask(names, ...args) { if (!W) return null; for (const n of [].concat(names)) { const v = W[n]; if (v === undefined) continue; try { const r = typeof v === 'function' ? v(...args) : args.length ? args.reduce((o, a) => (o === null || o === undefined ? o : o[a]), v) : v; if (r !== null && r !== undefined && r !== '') return r; } catch { /* not that shape: use ours */ } } return null; }

export const GIFT = [
  ['You can walk the beds of lakes.', 'The watchful ones pass you by.'], ['You swim like a fish.', 'You can walk on water.'], ['Flowers open as you pass.', 'You give light.'], ['Creatures do not startle at you.', 'You can thin out, and drift.'],
  ['You can glide.', 'You can ride the air upward.'], ['You can see far.', 'You can step through, a dozen meters at once.'], ['Things grow in your footprints.', 'You can climb anything.'], ['You can run.', 'Old machines wake as you come near.'],
];
export const gift = (tone, level) => ask(['giftOf', 'gift'], tone, level) || GIFT[tone][level - 1];
export const levelOf = (v) => (v >= GIVEN ? 2 : v >= TOUCHED ? 1 : 0);
export const amount = (v, i = 0) => (v >= 0.6 ? 'nearly all' : v >= GIVEN ? (i ? 'much' : 'mostly') : v >= TOUCHED ? 'some' : 'a trace of');           // i: its place among them, 0 the strongest
// 'mostly Ember, some Haze'
export const lean = (chord, max = 3) => ranked(chord).slice(0, max).map((t, i) => `${amount(chord[t], i)} ${NAME[t]}`).join(', ');
const KINDS = { flower: 'flower', fungus: 'cap', crystal: 'crystal', shrub: 'branch', kelp: 'ribbon', water: 'water', fish: 'fish', note: 'call', answer: 'answer', graft: 'graft', brew: 'brew', wood: 'wood', heart: 'heartwood', stone: 'stone', metal: 'metal', fibre: 'fibre' };
const named = (f, ...a) => { try { return f?.(...a) || ''; } catch { return ''; } };
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
// lower case, for the middle of a sentence; cap() it at the head of anything
export const nameOfItem = (it) => it.name || named(Names.nameThing, it, null, null) || (it.kind === 'brew' ? `${NAME[it.tone]} coffee` : `${NAME[it.tone ?? ranked(it.chord)[0]]} ${KINDS[it.kind] || it.kind}`);
const HOURS = { dawn: 'at dawn', day: 'by day', dusk: 'at dusk', night: 'at night' }, SKIES = { rain: 'in rain', snow: 'in snow', storm: 'in a storm', fog: 'in fog', ash: 'under ash', dust: 'in blown dust', spores: 'among spores', aurora: 'under lights' };
export const whenWhere = (it, place) => [place, HOURS[it.hour], SKIES[it.sky]].filter(Boolean).join(', ');
export const far = (m) => (m < 950 ? `${Math.round(m / 10) * 10 || Math.round(m)} m` : m < 9500 ? `${(m / 1000).toFixed(1)} km` : m < 950000 ? `${Math.round(m / 1000).toLocaleString('en-US')} km` : `${(m / 1e6).toFixed(m < 1e7 ? 1 : 0)} thousand km`);
export const pace = (v) => (v < 1000 ? `${Math.round(v)} m/s` : `${(v / 1000).toFixed(v < 9500 ? 1 : 0)} km/s`);
// among the suns: how far, and how fast
const ly = (d) => (d < 9.95 ? d.toFixed(1) : Math.round(d).toLocaleString('en-US'));
export const span = (d) => `${ly(d)} light years`;
export const drift = (v) => (v < 0.005 ? 'drifting' : `${v < 0.95 ? v.toFixed(2) : ly(v)} light years a second`);
