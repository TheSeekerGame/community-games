// What modules make of a weapon's three abilities. Each place (top, middle, bottom) has a tree of its own; a prism in it splits, a module changes all that comes after it. Every order of every module does something. Pure; runs in node (dev/tree.test.mjs).
//
// TREE     null | { id: module, kids: [tree | null, ..] }      one kid, or as many as the prism has branches      a path: [0, 2, 0], which kid each time; [] is the root
//   put(tree, path, id), cut(tree, path) -> tree      at(tree, path) -> tree | null      size(tree)      first(tree, n) -> tree: only as many as there are places, those nearest the root first      line(tree, path) -> [ids] from the root down to there
//   swap(tree, path, id), take(tree, path) -> tree      may(tree, path, id) -> bool      the same module is on one branch only once (a prism may come again)      ends(tree) -> [paths] of all the +
// MODULE   MODS[id] = { name, say: what it does, in the middle of a sentence, tip: the same by itself, n: branches of a prism, ore: how it looks }      isPrism(id)
// FIGHT    compile({ place, what, own: [cards the part itself puts on what flies], el, shot: it flies without any module, tree }) -> { blow: [mods for the blow itself], end, root: what flies (fight/chain.js growTree) | null }
// WORDS    tell(tree, { does, one, when, flown }) -> [lines]      a line for all, then one for each branch
const M = (name, say, tip, col, group) => ({ name, say, tip, col, group }), Pr = (n, col) => ({ ...M(`Prism ${n}`, `splits into ${n}`, `${n} at once, each weaker`, col, 'prism'), n });
export const MODS = {
  p2: Pr(2, '#8fd6ff'), p3: Pr(3, '#a8b8ff'), p4: Pr(4, '#d3a8ff'), p5: Pr(5, '#ffd48a'),
  seek: M('Homing', 'homes in on enemies', 'Finds enemies on its own', '#c9a2ff', 'fly'), ricochet: M('Ricochet', 'jumps to three more enemies', 'Jumps to three more enemies', '#ffcf6b', 'fly'), return: M('Boomerang', 'flies out and back', 'Flies out and back, hits twice', '#9fe0c0', 'fly'), orbit: M('Orbit', 'circles around you', 'Circles around you for a while', '#7fc4e8', 'fly'), pierce: M('Pierce', 'flies through enemies', 'Flies through enemies', '#e8e2d0', 'fly'), repeat: M('Double', 'strikes twice', 'Happens twice', '#ff9fc0', 'fly'), big: M('Giant', 'is much larger', 'Much larger, hits more enemies', '#b99a78', 'fly'),
  burst: M('Explosion', 'explodes', 'Damages everyone near the hit', '#ff8a4a', 'hit'), pool: M('Puddle', 'leaves a damaging puddle', 'Leaves a damaging puddle', '#8fc46a', 'hit'), pull: M('Vortex', 'pulls enemies together', 'Pulls enemies together', '#7a6cff', 'hit'), stun: M('Stun', 'stuns', 'Enemies cannot act for a moment', '#f5e06a', 'hit'), push: M('Knockback', 'knocks enemies back', 'Throws enemies back', '#c9b8a8', 'hit'), mark: M('Detonate', 'marks enemies', 'Every third hit on an enemy explodes', '#ff6a5a', 'hit'), tie: M('Link', 'links enemies', 'Linked enemies share damage', '#6ae0d0', 'hit'), drain: M('Lifesteal', 'heals you', 'Each hit heals you a little', '#ff7a8a', 'hit'), shell: M('Shield', 'gives you a shield', 'The shield blocks one attack', '#a8c8d8', 'hit'),
  fire: M('Fire', 'burns', 'Damage over time', '#ff7a3a', 'el'), ice: M('Ice', 'freezes', 'Slows enemies, then freezes them', '#9fdcff', 'el'), shock: M('Shock', 'shocks two enemies at once', 'Jumps to one more enemy', '#b8a2ff', 'el'), acid: M('Acid', 'melts armor', 'Armored enemies take more damage', '#a8e05a', 'el'),
};
export const isPrism = (id) => !!MODS[id]?.n, EL = ['fire', 'ice', 'shock', 'acid'];
const kids = (id) => Array(MODS[id].n || 1).fill(null), WAY = ['ricochet', 'return', 'orbit'];
export const at = (t, p) => p.reduce((q, i) => q?.kids[i] || null, t), size = (t) => (t ? 1 + t.kids.reduce((a, k) => a + size(k), 0) : 0);
export function put(t, p, id) { if (!p.length) return id ? { id, kids: kids(id) } : null; const [i, ...q] = p; return t && { ...t, kids: t.kids.map((k, j) => (j === i ? put(k, q, id) : k)) }; }
export const cut = (t, p) => put(t, p, null), line = (t, p) => { const L = []; let q = t; for (const i of p) { if (!q) break; L.push(q.id); q = q.kids[i]; } return L; };
// may it go there: at a +, or in place of what is there (then what hangs on that stays, as far as there are branches for it)
export const may = (t, p, id) => isPrism(id) || (!line(t, p).includes(id) && !(at(t, p)?.kids || []).some((k) => all(k).includes(id)));
export const swap = (t, p, id) => { const was = at(t, p); return put(t, p, id) && (was ? hang(put(t, p, id), p, was.kids) : put(t, p, id)); };
const hang = (t, p, K) => { if (!p.length) return { ...t, kids: t.kids.map((_, i) => K[i] || null) }; const [i, ...q] = p; return { ...t, kids: t.kids.map((k, j) => (j === i ? hang(k, q, K) : k)) }; };
// out it goes, and what hung on it moves up; of a prism the first branch that has something
export const take = (t, p) => { const next = at(t, p)?.kids.find(Boolean) || null, go = (q, r) => { if (!r.length) return next; const [i, ...s] = r; return { ...q, kids: q.kids.map((k, j) => (j === i ? go(k, s) : k)) }; }; return at(t, p) ? go(t, p) : t; };
export const ends = (t, p = []) => (t ? t.kids.flatMap((k, i) => ends(k, [...p, i])) : [p]);
export function first(t, n) { if (!t || n < 1) return null; const keep = new Set(), Q = [t]; while (Q.length && keep.size < n) { const q = Q.shift(); keep.add(q); Q.push(...q.kids.filter(Boolean)); } const go = (q) => (q && keep.has(q) ? { id: q.id, kids: q.kids.map(go) } : null); return go(t); }
export const all = (t) => (t ? [t.id, ...t.kids.flatMap(all)] : []);
// what is read from a save: nothing in it can break the rest
export function clean(t, deep = 0) { if (!t || typeof t !== 'object' || !MODS[t.id] || deep > 9) return null; const K = Array.isArray(t.kids) ? t.kids : []; return { id: t.id, kids: kids(t.id).map((_, i) => clean(K[i], deep + 1)) }; }

// ---- in the fight. What cannot do a thing itself hands it on to something that can, when it is over: a bolt of lightning strikes, and what homes goes on from there
const CANT = { bolt: ['seek', 'return', 'orbit', 'big'], rain: ['seek', 'return', 'orbit', 'ricochet', 'pierce'], ring: ['seek', 'return', 'orbit', 'ricochet', 'pierce'], mine: ['return', 'orbit', 'pierce', 'ricochet'], wave: ['orbit'], post: [] }, NEXT = { bolt: 'ball', rain: 'ball', ring: 'ball', mine: 'ball', wave: 'disc' }, FOE = (m) => !MODS[m]?.n && !['seek', 'pierce', 'repeat', 'big', ...WAY].includes(m), ON_BLOW = (m) => FOE(m) || m === 'big' || m === 'repeat';
export const share = (n) => (1 + 0.1 * (n - 1)) / n;
function fly(t, node, k) {      // node: what flies so far; the tree goes on from it
  let N = node; for (; t; t = t.kids[0]) {
    const m = t.id, n = MODS[m].n; if (n) { const T = t, way = N.mods.some((x) => WAY.includes(x)), o = { what: N.what, mods: N.mods.filter((x) => !WAY.includes(x) && (!way || FOE(x))), k: way ? 0.8 : N.k ?? 1, fork: [] }; o.fork = T.kids.map((q) => { const c = { what: N.what, mods: o.mods.slice(), k: share(n) }; fly(q, c, 0); return c; }); if (way) N.end = o; else Object.assign(N, { fork: o.fork }); return; }
    if (N.mods.includes(m)) continue; const way = N.mods.find((x) => WAY.includes(x)), clash = CANT[N.what]?.includes(m) || (N.what !== 'post' && ((way && (WAY.includes(m) || (m === 'seek' && way !== 'ricochet'))) || (m === 'orbit' && N.mods.includes('seek')) || (m === 'return' && N.mods.includes('seek'))));
    if (clash) { const o = { what: NEXT[N.what] || N.what, mods: [...N.mods.filter(FOE), m], k: 0.75 }; N.end = o; N = o; } else N.mods.push(m);
  }
}
export function compile({ what, own = [], el = '', shot = false, tree = null }) {
  const blow = []; let t = tree; if (!shot) for (; t && ON_BLOW(t.id); t = t.kids[0]) blow.push(t.id); if (!shot && !t) return { blow, root: null };
  const root = { what, mods: [...own.filter((c) => c !== 'split'), ...blow.filter(FOE)], k: 1 }; if (own.includes('split')) root.fork = [0, 1, 2].map(() => ({ what, mods: root.mods.slice(), k: share(3) })); if (t && root.fork) for (const c of root.fork) fly(t, c, 0); else if (t) fly(t, root, 0); return { blow, root, el };
}
// how many fly at once from one use, for what a phone can bear
export const many = (N) => (!N ? 0 : (N.fork ? N.fork.reduce((a, k) => a + many(k), 0) : 1) * (N.mods.includes('repeat') && !N.fork ? 2 : 1) + (N.end && typeof N.end === 'object' ? many(N.end) : 0));

// ---- in words
const and = (L) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L.at(-1)}` : L[0] || ''), cap = (s) => s[0].toUpperCase() + s.slice(1);
const MARKED = 'The third mark explodes.', chain = (t) => { const L = []; for (; t; t = t.kids[0]) { const m = MODS[t.id]; L.push(m.say); if (m.n) break; } return and(L); };
// flown: it flies by itself. when: what sets the others off, 'Each swing'
export function tell(t, { does, one, when, flown }) {
  if (!t) return []; const own = [], sent = []; let q = t, off = flown; for (; q && !MODS[q.id].n; q = q.kids[0]) { if (!off && !ON_BLOW(q.id)) off = true; (off && !flown ? sent : own).push(MODS[q.id].say); }
  const out = own.length ? [`${does} ${and(own)}.`] : []; if (sent.length) out.push(`${when} sends out ${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one} that ${and(sent)}.`); const marked = [...own, ...sent].includes(MODS.mark.say) ? [MARKED] : []; if (!q) return [...out, ...marked];
  const n = MODS[q.id].n; out.push(out.length ? `Then it splits into ${n}.` : flown ? `${does} splits into ${n}.` : `${when} sends out ${n} ${one}s.`); q.kids.map(chain).forEach((k, i) => { if (k) out.push(`${cap(one)} ${i + 1} ${k}.`); }); return [...out, ...marked];
}
