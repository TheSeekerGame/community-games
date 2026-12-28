// A material told in plain words: its picture and name, how much it has of each property, where it is found and what can be made of it.
// tellMatter(ui, box, it, m)     m: { where, uses: [text], of: [names] | null, gives: prop } (game/face.js matter())
import { el, clear } from './dom.js';
import { cap, nameOfItem } from './text.js';
import { propMark } from './signs.js';
import { PROPS, propsOf, word } from '../craft/matter.js';

export const KIND_WORD = { fibre: 'reeds and shrubs', heart: 'giant tree', fungus: 'mushroom', kelp: 'water plant', scrap: 'scrap' };
// does: { prop: what that much of it does } (craft/uses.js tells), said under each
export function bars(box, p, then = null, up = null, does = null) {
  for (const k of PROPS) { const r = el('div', `pbar ${p[k] || then?.[k] ? '' : 'nil'} ${up === k ? 'up' : ''}`, box); r.append(propMark(k)); el('span', '', r, word(k)); const b = el('span', 'pips', r); for (let i = 0; i < 5; i++) el('i', i < p[k] ? 'on' : then && i < then[k] ? 'new' : '', b); el('b', '', r, then && then[k] !== p[k] ? `${p[k]} \u2192 ${then[k]}` : `${p[k]}`); if (does?.[k]) el('i', '', r, does[k]); }
}
export function tellMatter(ui, box, it, m) {
  clear(box); if (!it) return; const h = el('div', 'thing', box), ic = el('div', 'pic', h); ic.append(ui.icon(it)); const w = el('div', '', h); el('h3', '', w, cap(nameOfItem(it))); el('div', 'from', w, KIND_WORD[it.kind] || it.kind); bars(el('div', 'pbars', box), propsOf(it), null, null, m?.does);
  const row = (a, b) => { if (!b) return; const r = el('div', 'told-row', box); el('span', '', r, a); el('span', '', r, b); }; row('Found', m?.where); row('Made of', m?.of?.join(', ')); row('Good for', m?.uses?.join(', ')); row('Refining', m?.gives ? `adds ${m.gives}` : '');
}
