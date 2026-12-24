// The rules of the guilds, without a screen and without a network: seasons, artefacts, what a load is worth, who holds what. Everybody's game counts the same
// messages and so comes to the same result.
//   season(now) -> { n, from, to }      artefacts(n) -> three of { i, id, kind, seed, name, prop, bonus, at, r }
//   worth(level, count)                 count(messages, now) -> the state of the season, see Ledger below
// A message: { id, pk, at (seconds), d: { k: 'join', n: [i, j], g: guild | '', s: [i, j, colour, sign] } | { k: 'give', a: 0..2, l: level, c: pieces, m: kind } }
import { Rng, hash2 } from '../core/hash.js';
import { PROPS } from '../craft/matter.js';
import { nameOf, nextPrime } from '../core/numbers.js';

export const DAY = 86400, LENGTH = 14 * DAY, FIRST = Date.UTC(2026, 11, 24) / 1000, LOAD = 20, MOST = 5, HOLDOUT = DAY, FADE = 0.8, KINDS = 5, AHEAD = 600;
export const BONUS = { engine: 'twice as fast between stars', map: 'the map shows veins and caves further away', hull: 'your ship glows in your colour' };
const words = (s) => s.split(' ');
// names are put together from these, so nobody has to watch over them
export const WHO = [words('Quiet Early Late Patient Wandering Drowsy Barefoot Upland Winter Northern Kindly Crooked Little Old Sleepless Sunday Hollow Lucky Muddy Silver Paper Copper Salty Hungry Humming Lost Slow Bright Tall Stubborn Distant Velvet'), words('Heron Otter Ferryman Lamplighter Beekeeper Tinker Marten Plover Lynx Pilot Baker Weaver Mole Swift Badger Curlew Sexton Glazier Walker Miller Gull Stoat Drummer Mapmaker Toad Lark Piper Cook Shepherd Newt Sailor Clerk')];
export const GUILD = [words('Salt Copper Night Winter Paper Amber Slate North Hollow Last Seventh Quiet Iron Velvet Smoke Glass Rust Tin Moss Pale Second Broken Long Deep Storm Bone Cedar Violet Ash Harbour Lantern Dust'), words('Harbour Sail Kettle Choir Lantern Orchard Anchor Bakery Compass Ferry Workshop Parade Society Station Garden Tower Mill Rope Bell Bridge Stairs Library Needle Kite Furnace Signal Anvil Chorus Tide Engine Hammer Oar')];
export const TINTS = [[1, 0.36, 0.2], [1, 0.62, 0.18], [0.9, 0.85, 0.3], [0.45, 0.85, 0.3], [0.2, 0.8, 0.55], [0.22, 0.75, 0.85], [0.25, 0.5, 1], [0.5, 0.38, 1], [0.8, 0.35, 0.95], [1, 0.35, 0.62], [0.95, 0.9, 0.85], [0.6, 0.45, 0.3]];
export const SIGNS = 16;
const pick = (L, i) => L[((i | 0) % L.length + L.length) % L.length];
export const whoName = (n) => `${pick(WHO[0], n[0])} ${pick(WHO[1], n[1])}`, guildName = (s) => `The ${pick(GUILD[0], s[0])} ${pick(GUILD[1], s[1])}`, tint = (s) => pick(TINTS, s[2]);

export const season = (now) => { const n = Math.floor((now - FIRST) / LENGTH) + 1, from = FIRST + (n - 1) * LENGTH; return { n, from, to: from + LENGTH }; };
export const dayOf = (t) => Math.floor(t / DAY);
export const worth = (level, n) => (level > 0 ? Math.min(LOAD, n) * 2 ** (Math.min(5, level) - 1) : 0);
const memo = new Map();
// three of them, in the empty middle of the pyramid, near the wall where every journey begins; apart from each other, never two of a kind
export function artefacts(n) {
  let L = memo.get(n); if (L) return L; const r = new Rng(hash2(n, 0xa27e), 'artefacts'), mix = (A) => { const a = A.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const kinds = mix(Array.from({ length: KINDS }, (_, i) => i)), props = mix(PROPS), bonus = mix(Object.keys(BONUS)), turn = r.range(0, 6.2832), deep = mix([350, 485, 640]);
  L = [0, 1, 2].map((i) => { const z = deep[i] + r.range(-20, 20), a = turn + i * 2.0944 + r.range(-0.3, 0.3), d = z * r.range(0.13, 0.2); return { i, id: `${n}.${i}`, kind: kinds[i], seed: hash2(hash2(n, i), 0x5ea5), name: nameOf(nextPrime(4000000 + r.int(0, 9000000))), prop: props[i], bonus: bonus[i], at: [Math.cos(a) * d, Math.sin(a) * d, z], r: r.range(25, 32) }; }); memo.set(n, L); return L;
}

const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, two = (L) => Array.isArray(L) && L.length >= 2 && int(L[0], 0, 31) && int(L[1], 0, 31);
// what may be counted at all; anything else is as if it had not been said
export function sound(d) {
  if (!d || typeof d !== 'object') return null; if (d.k === 'give') return int(d.a, 0, 2) && int(d.l, 1, 5) && int(d.c, 1, LOAD) ? { k: 'give', a: d.a, l: d.l, c: d.c, m: typeof d.m === 'string' ? d.m.replace(/[^a-z ]/g, '').slice(0, 12) : '' } : null;
  if (d.k !== 'join' || !two(d.n)) return null; if (d.g === '') return { k: 'join', n: d.n.slice(0, 2), g: '', s: null }; return /^[0-9a-f]{64}$/.test(d.g) && two(d.s) && int(d.s[2], 0, TINTS.length - 1) && int(d.s[3], 0, SIGNS - 1) ? { k: 'join', n: d.n.slice(0, 2), g: d.g, s: d.s.slice(0, 4) } : null;
}
export const solo = (pk) => `~${pk}`;
const order = (a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// The state at `now` of the season `now` is in (or of season n, at its end):
//   { n, from, to, players: Map pk -> { name, guild }, guilds: Map id -> { id, name, tint, sign, solo, members: [pk] }, held: [{ guild, since } | null], points: [Map guild -> now],
//     over: [Map guild -> since when it has more than the holder], time: Map guild -> seconds held, news: [{ at, what: 'give' | 'take' | 'over' | 'join', a, guild, from, pk, c, l, points }], gave: Set 'pk day', loads: Map guild -> how many }
export function count(messages, now, n = season(now).n) {
  const from = FIRST + (n - 1) * LENGTH, to = from + LENGTH, end = Math.min(now, to), players = new Map(), guilds = new Map(), held = [null, null, null], score = [new Map(), new Map(), new Map()], over = [new Map(), new Map(), new Map()], time = new Map(), news = [], gave = new Set(), loads = new Map(); let t = from;
  const grow = (at) => FADE ** (-(at - from) / DAY), pts = (a, g) => score[a].get(g) || 0;
  // points are kept as they would be at the beginning of the season: fading is the same for all, so only a load can change who has more
  const pass = (until) => {
    for (let a = 0; a < 3; a++) for (;;) {
      const h = held[a]; if (!h) break; let g = null, at = Infinity; for (const [k, s] of over[a]) { const e = Math.max(s + HOLDOUT, h.since); if (e < at || (e === at && pts(a, k) > pts(a, g))) { at = e; g = k; } } if (g === null || at > until) break;
      time.set(h.guild, (time.get(h.guild) || 0) + at - h.since); held[a] = { guild: g, since: at }; news.push({ at, what: 'take', a, guild: g, from: h.guild }); over[a].clear(); for (const [k, v] of score[a]) if (k !== g && v > pts(a, g)) over[a].set(k, at);
    } t = until;
  };
  const L = messages.filter((m) => m.at <= Math.min(end, now + AHEAD) && m.at < to && (m.d.k === 'join' || m.at >= from)).sort(order), seen = new Set();
  for (const m of L) {
    if (seen.has(m.id)) continue; seen.add(m.id); if (m.at > t) pass(m.at); const d = m.d;
    if (d.k === 'join') {
      const p = players.get(m.pk), was = p?.guild, name = whoName(d.n); if (d.g) { let G = guilds.get(d.g); if (!G) guilds.set(d.g, G = { id: d.g, name: guildName(d.s), tint: tint(d.s), sign: d.s[3], spec: d.s, solo: false, members: [] }); if (!G.members.includes(m.pk)) { if (G.members.length >= MOST) continue; G.members.push(m.pk); if (m.at >= from) news.push({ at: m.at, what: 'join', a: -1, guild: d.g, pk: m.pk }); } }
      if (was && was !== d.g) { const G = guilds.get(was), i = G ? G.members.indexOf(m.pk) : -1; if (i >= 0) G.members.splice(i, 1); } players.set(m.pk, { name, n: d.n, guild: d.g }); continue;
    }
    const p = players.get(m.pk), day = `${m.pk} ${dayOf(m.at)}`; if (!p || gave.has(day)) continue; gave.add(day); const g = p.guild || solo(m.pk); if (!p.guild && !guilds.has(g)) guilds.set(g, { id: g, name: p.name, tint: pick(TINTS, p.n[0] * 7 + p.n[1]), sign: (p.n[0] + p.n[1] * 3) % SIGNS, solo: true, members: [m.pk] });
    const a = d.a, w = worth(d.l, d.c); score[a].set(g, pts(a, g) + w * grow(m.at)); loads.set(g, (loads.get(g) || 0) + 1); news.push({ at: m.at, what: 'give', a, guild: g, pk: m.pk, c: d.c, l: d.l, points: w }); const h = held[a];
    if (!h) { held[a] = { guild: g, since: m.at }; news.push({ at: m.at, what: 'take', a, guild: g, from: null }); continue; }
    if (h.guild === g) { for (const k of [...over[a].keys()]) if (pts(a, k) <= pts(a, g)) over[a].delete(k); } else if (!over[a].has(g) && pts(a, g) > pts(a, h.guild)) { over[a].set(g, m.at); news.push({ at: m.at, what: 'over', a, guild: g, from: h.guild }); }
  }
  if (end > t) pass(end); for (const h of held) if (h) time.set(h.guild, (time.get(h.guild) || 0) + Math.max(0, end - h.since)); const k = 1 / grow(end);
  return { n, from, to, players, guilds, held, over, time, news: news.sort((a, b) => a.at - b.at), gave, loads, points: score.map((M) => new Map([...M].map(([g, v]) => [g, v * k]))) };
}
// the guilds by how long they have held, the longest first
export const standing = (S) => [...S.time].map(([id, secs]) => ({ id, secs, guild: S.guilds.get(id) })).filter((x) => x.guild).sort((a, b) => b.secs - a.secs || (a.id < b.id ? -1 : 1));
