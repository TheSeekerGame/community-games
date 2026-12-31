// What a thing counts as. Everything one carries lies in a heap, and most prices ask for a heap alone: metal is metal, whatever world it is from. Prices, pot and bag all go by this.
//   'metal*2' is a heap too: metal that is Rare or better (craft/rarity.js). ranked('metal', 2) makes one, baseOf and rankOf take it apart. Only armor and weapons ask for such
//   heapOf(item) -> a key of HEAPS | null (water, notes)      groupOf(heap) -> 'enemy' | 'rare' | the heap itself: how the bag puts them together, and what the pot goes by
//   worth(item) -> 1 | 2, how many it counts for: rare parts of large enemies do for two      star(item) -> Rare or better: makes a potion stronger
//   have(items, heap | group) -> how many      bill([[heap, n], ...], have) -> [{ k, n, have, name }]      pay(items, bill) -> bool, and takes them out of the counts, the most common first, of these the most plentiful
//   whereFrom(heap, game) -> 'Ore in the mountains'      HEAPS[k] = { name, use, how, col, sign }      sign: a path in a box of 24
import { BEASTLY, hideOf } from '../beasts/matter.js';
import { GRADES, matterOf, gradeOf } from './finds.js';
import { propsOf } from './matter.js';
import { isGift } from './asks.js';
import { RARITY, rarityOf } from './rarity.js';
import { hashStr } from '../core/hash.js';

const PART = 'M5 3c-.5 8 1 13.500 4 18 .5-6.500.5-12-4-18zM12 3c0 7.500 1 12 3 15.500 1-5.500.5-10.500-3-15.500zM18.500 3c-.2 5 .5 8.500 2 11.500.7-4.500 0-8-2-11.500z', GEM = 'M7 3.500h10l4.500 6L12 21 2.500 9.500zM2.500 9.500h19M12 21L8 9.500l4-6 4 6z';
const enemy = (name, from) => ({ name, use: 'Weapon upgrades', how: `Dropped by ${from} enemies`, col: '#f08a8a', sign: PART, group: 'enemy' });
export const HEAPS = {
  wood: { name: 'Wood', use: 'Gear and furniture', how: 'From trees', col: '#e0a06a', sign: 'M7 5h10.500M7 19h10.500M7 5a3.500 7 0 0 0 0 14M17.500 5a3.500 7 0 1 1 0 14 3.500 7 0 1 1 0-14M17.500 10v4M8.500 10h3.500M7.500 14h4' },
  stone: { name: 'Stone', use: 'Basic tools and domes', how: 'From loose rocks', col: '#b9bfc6', sign: 'M3 19l2.500-8.500L11 6l7 2.500L21 19zM11 6l1.500 6.500L5.500 10.500M12.500 12.500L18 8.500M12.500 12.500L14 19' },
  metal: { name: 'Metal', use: 'Gear, vehicles and machines', how: 'Ore in the mountains', col: '#8fb4e8', sign: 'M12 2.500l8.200 4.750v9.500L12 21.500l-8.200-4.750v-9.500zM12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8' },
  crystal: { name: 'Crystal', use: 'Lamp, scanner and engine', how: 'Found in hills and caves', col: '#7fe3e6', sign: 'M12 2.500l4 5v9l-4 5-4-5v-9zM8 7.500h8M12 7.500v14M8 12l-4.500 3v3l4.500-1.500M16 12l4.500 3v3L16 16.500' },
  plant: { name: 'Plants', use: 'Potions', how: 'From plants', col: '#9fd873', sign: 'M12 21.500V11M12 14C5.500 14 4 10 4 5.500c5 0 8 2.500 8 8.500M12 11c0-5 3-7.500 8-7.500 0 5-2.500 8-8 8' },
  fish: { name: 'Fish', use: 'Potions', how: 'Requires a fishing rod', col: '#6fa8ff', sign: 'M2.500 12c3-5 9.500-6.500 14-1.500l5-4v11l-5-4c-4.500 5-11 3.500-14-1.500zM7.500 11v.200' },
  enemy: { name: 'Enemy parts', use: 'Weapons and armor', how: 'Dropped by enemies', col: '#f08a8a', sign: PART },      // these two are groups: a price may ask for any of them
  rare: { name: 'Rare ore', use: 'Cutter and weapon upgrades', how: '', col: '#ffd9a0', sign: GEM },
  plate: enemy('Armor Plate', 'armored'), sinew: enemy('Muscle', 'flesh'), membrane: enemy('Skin', 'jelly'), splinter: enemy('Crystal Shard', 'crystal'), tissue: enemy('Dark Flesh', 'dark'),
  fire: enemy('Fire Part', 'fire'), ice: enemy('Ice Part', 'ice'), shock: enemy('Electric Part', 'electric'), acid: enemy('Acid Part', 'acid'),
  ...Object.fromEntries([['Rich Ore', 'Rich rocks in the mountains'], ...Object.values(GRADES).map((k) => [matterOf(k).name, ''])].map(([name, how], i) => [`rare${i + 4}`, { name, how, use: 'Cutter and weapon upgrades', col: '#ffd9a0', sign: GEM, group: 'rare' }])),
};
export const baseOf = (k) => k.split('*')[0], rankOf = (k) => +k.split('*')[1] || 0, ranked = (h, r) => (r > 0 ? `${h}*${r}` : h);
export const groupOf = (h) => HEAPS[h]?.group || h, nameOf = (k) => { const h = baseOf(k), r = rankOf(k), n = HEAPS[h]?.name || h; return r ? `${RARITY[r].name} ${n}` : n; }, MATS = ['plate', 'sinew', 'membrane', 'splinter', 'tissue'];
const KIND = { wood: 'wood', heart: 'wood', stone: 'stone', metal: 'metal', crystal: 'crystal', fibre: 'plant', flower: 'plant', fungus: 'plant', kelp: 'plant', fish: 'fish' }, HIDE = Object.fromEntries(Object.entries(BEASTLY).map(([h, b]) => [h, b.heap]));
const GLASS = hashStr('scrap clear') >>> 0, idOf = (it) => it.root ?? it.species ?? it.seed;      // root: what a piece was before it was refined, in journeys from before 2026-12-30
const grade = (it) => (it.kind === 'fungus' ? 0 : gradeOf(it.root ? { species: it.root } : it));
export function heapOf(it) { if (!it) return null; if (it.el) return it.el; const h = hideOf(it), g = grade(it); return h ? HIDE[h] : g >= 4 ? `rare${g}` : isGift({ species: idOf(it) }) ? 'rare4' : it.kind === 'scrap' ? (idOf(it) === GLASS ? 'crystal' : 'metal') : KIND[it.kind] || null; }
export const worth = (it) => (hideOf(it) && Math.max(...Object.values(propsOf(it))) >= 5 ? 2 : 1), star = (it) => worth(it) > 1 || rarityOf(it) > 1;
const lies = (it, q) => { const h = heapOf(it), k = baseOf(q); return !!h && (h === k || HEAPS[h].group === k) && rarityOf(it) >= rankOf(q); };
export const have = (items, k) => items.reduce((n, x) => n + (lies(x, k) ? (x.count ?? 1) * worth(x) : 0), 0);
export const bill = (L, has) => L.map(([k, n]) => ({ k, n, have: has ? has(k) : 0, name: nameOf(k) })), enough = (B) => B.every((q) => q.have >= q.n);
export function pay(items, B) {
  if (!B.every((q) => have(items, q.k) >= q.n)) return false; for (const q of B) { let n = q.n; for (const x of items.filter((y) => lies(y, q.k)).sort((a, b) => rarityOf(a) - rarityOf(b) || worth(a) - worth(b) || (b.count ?? 1) - (a.count ?? 1))) { if (n <= 0) break; const m = Math.min(x.count ?? 1, Math.ceil(n / worth(x))); x.count = (x.count ?? 1) - m; n -= m * worth(x); } } return true;
}
export const whereFrom = (q, g, k = baseOf(q)) => (rankOf(q) ? 'Best on harsh and living planets, and in caves' : HEAPS[k]?.how) || (g?.work?.where ? g.work.where(+k.slice(4)) : '');
