// The interface's own words, and the way to the writer's: words.js is loaded when it exists and
// asked first; what is here is what is said without it. No numbers for natures, no word for depth.
import { TOUCHED, GIVEN } from '../essence/tones.js';
import * as Names from '../essence/names.js';

let W = null;
export const useWords = (m) => { if (m) W = m.default && typeof m.default === 'object' ? { ...m, ...m.default } : m; };
export const words = () => W;
// ask the writer's module for the first of these names it has; else null
export function ask(names, ...args) { if (!W) return null; for (const n of [].concat(names)) { const v = W[n]; if (v === undefined) continue; try { const r = typeof v === 'function' ? v(...args) : args.length ? args.reduce((o, a) => (o === null || o === undefined ? o : o[a]), v) : v; if (r !== null && r !== undefined && r !== '') return r; } catch { /* not that shape: use ours */ } } return null; }

export const GIFT = [
  ['You can walk under water.', 'Hunters do not attack you.'], ['You swim like a fish.', 'You can walk on water.'], ['Flowers open as you pass.', 'You give light.'], ['Animals do not run away from you.', 'You can go through things.'],
  ['You can glide.', 'You can fly up with the wind.'], ['You can see far.', 'You can jump 12 meters ahead.'], ['Plants grow where you walk.', 'You can climb anything.'], ['You can run.', 'Old machines start when you come near.'],
];
export const gift = (tone, level) => ask(['giftOf', 'gift'], tone, level) || GIFT[tone][level - 1];
export const gone = (tone, level) => ask(['goneOf'], tone, level) || 'You will not change';
export const levelOf = (v) => (v >= GIVEN ? 2 : v >= TOUCHED ? 1 : 0);
const KINDS = { flower: 'flower', fungus: 'mushroom', crystal: 'crystal', shrub: 'branch', kelp: 'water plant', water: 'water', fish: 'fish', note: 'voice', answer: 'flower', graft: 'flower', brew: 'coffee', wood: 'wood', heart: 'giant tree', stone: 'stone', metal: 'metal', fibre: 'bush' };
const named = (f, ...a) => { try { return f?.(...a) || ''; } catch { return ''; } };
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
// lower case, for the middle of a sentence; cap() it at the head of anything
export const nameOfItem = (it) => it.name || named(Names.nameThing, it, null, null) || KINDS[it.kind] || it.kind;
export const far = (m) => (m < 950 ? `${Math.round(m / 10) * 10 || Math.round(m)} m` : m < 9500 ? `${(m / 1000).toFixed(1)} km` : m < 950000 ? `${Math.round(m / 1000).toLocaleString('en-US')} km` : `${(m / 1e6).toFixed(m < 1e7 ? 1 : 0)} thousand km`);
export const pace = (v) => (v < 1000 ? `${Math.round(v)} m/s` : `${(v / 1000).toFixed(v < 9500 ? 1 : 0)} km/s`);
// among the suns: how far, and how fast
const ly = (d) => (d < 9.95 ? d.toFixed(1) : Math.round(d).toLocaleString('en-US'));
export const span = (d) => `${ly(d)} light years`;
export const drift = (v) => (v < 0.005 ? 'drifting' : `${v < 0.95 ? v.toFixed(2) : ly(v)} light years a second`);
