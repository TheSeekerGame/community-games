// What the fighting figure on the page of the weapons acts out for a module or a head, so that one sees what it does (ui/preview.js): how many stand there and where, what is pressed one after another, who is about to fall or stunned, whether somebody shoots at the figure. Pure; runs in node.
//   sceneOf({ card } | { head } | { power, far } | { tree: { far: it flies by itself, cure: it heals } } | null, 'hit' | 'move' | 'dash', { special: has it one, shot: does the key let something fly, thrust: it meets those behind each other, not side by side, close: it is short }) -> null: as always, or
//   { tape: [what is done], at: [[left, ahead]], weak: how many of them fall at the first blow, cold: the first are stunned, life: 0..1 how much health the figure begins with, bar: health is shown, meter: how full the Special is, too, laid: a pool lies before it, lift: how high things go, rest: seconds one goes on watching, nth: how many hits it has behind it, to: how far ahead the figure gets, from: how far ahead the picture begins, own: near, whatever flies, all: the whole combo though something flies }
//   tape: 'hit' all blows of a combo, 'one' a single one, 'move', 'dash'; 'shot' somebody shoots at the figure, 'meet' he does so while it strikes, 'turn' and while it dashes
// A new module needs a line here only if one blow against one enemy does not show it. dev/scenes.test.mjs holds that everything with a condition gets it, dev/previews.mjs that it really happens.
import { CARDS } from '../craft/weapon.js';
import { partOf, WHAT } from '../craft/parts.js';

export const DASH = 4.2;
const ONE = [[0, 1.95]], PACK = [[0.42, 1.85], [-0.42, 1.95], [0.05, 2.75]], SIDE = [[0, 1.95], [2.3, 3.1], [-2.3, 3.3]], MANY = [[0, 1.95], [2, 2.9], [-2, 3.1], [2.6, 0.6], [-2.6, 0.9]], ROUND = [[0, 2.1], [2.3, 0.7], [1.45, -1.9], [-1.45, -1.9], [-2.3, 0.7]], LINE = [[0, 1.95], [0.15, 3.5], [-0.15, 5], [0.1, 6.5]], FAR = [[0, 5.2], [1.5, 5.6], [-1.5, 5.6]], ROW = [[0, 3.6], [0.1, 5], [-0.1, 6.4]], PATH = [[0.55, 1.6], [-0.5, 2.6], [0.45, 3.6]];
const WAYS = { at: SIDE, line: LINE, ring: ROUND, jump: SIDE, each: MANY, twice: PACK }, on = (L, z) => L.map(([x, y]) => [x, y + z]);
// two at once, and then those the rest of it goes to
const FILE = [[0, 1.95], [0.06, 2.65], [-0.05, 3.35]], pack = (o) => (o.thrust ? FILE : PACK), both = (L, o) => [...pack(o).slice(0, 2), ...L.filter(([x, z]) => Math.hypot(x, z - 1.95) > 1.2)].slice(0, 5);

function giftScene({ when, how, what, stand }, key, o) {
  const self = WHAT[what][2], go = when === 'move' && o.special ? 'move' : 'hit', s = { own: true, tape: [go], at: self ? (when === 'crowd' ? PACK : ONE) : what === 'blast' || what === 'stones' || what === 'quake' || what === 'lift' || what === 'rain' || what === 'bolt' ? (how === 'at' ? PACK : WAYS[how]) : WAYS[how] };
  if (when === 'third' && (o.close || o.thrust)) s.tape = ['hit', 'one']; if (when === 'crowd') s.at = self ? pack(o) : both(s.at, o); if (when === 'kill') s.weak = 1; if (when === 'cold') s.cold = 1; if (when === 'fresh' || when === 'kill' || when === 'cold' || when === 'crowd') s.tape = ['one']; if (when === 'low') { s.life = 0.3; s.bar = true; s.tape = ['one']; } if (when === 'fifth') { s.tape = ['hit', 'one']; s.nth = 1; } if (when === 'dashing') { s.tape = ['dash']; s.at = [[0.9, 0.9], [-0.9, 1.1], [0.6, -0.9]]; s.own = false; s.to = DASH; } if (when === 'hurt') { s.life = 0.9; s.bar = true; s.tape = ['shot']; } if (when === 'dash') { s.tape = ['dash', 'one']; s.at = on(s.at, DASH); s.from = 2.6; }
  if (what === 'heal') { s.life = when === 'low' ? 0.3 : 0.4; s.bar = true; } else if (what === 'shield') { s.life ??= 0.8; s.bar = true; s.tape.push('shot'); } else if (what === 'power') s.tape.push('one'); else if (what === 'ready') { s.meter = true; if (o.special) s.tape.unshift('move'); } else if (what === 'lift') s.lift = 3.6;
  if (stand) s.rest = 3.2; else if (what === 'pool') s.rest = 1.8; else if (what === 'rain') s.rest = 0.9; return s;
}

const near = (at, more) => (key) => ({ tape: [key], at, own: true, ...more }), dashed = (more) => ({ tape: ['dash'], at: PATH, ...more });
// by the module: on a blow or a special
const BLOW = {
  tie: near(PACK), crash: near(SIDE.map(([x, z]) => [x * 0.55, z])), push: near([[0, 1.95], [0.3, 3.3], [-0.5, 3.6]]), spread: near(PACK, { weak: 1 }), pull: near([[0.3, 2.6], [2.2, 3.2], [-2.2, 3]]), shock: near(PACK), mark: near(PACK), shatter: near(PACK, { cold: 3 }), quake: near([[0, 1.95], [0.3, 3.2], [-0.3, 4.4]]), burst: near(PACK), split: near(PACK),
  drain: near(ONE, { life: 0.35, bar: true }), chase: near([[0, 2.2], [2.4, 4.2], [-1.8, 5.4]], { weak: 3 }), lift: near(ONE, { lift: 3.6 }), pool: near(PACK, { rest: 1.8 }), light: near(PACK, { laid: true }),
  shell: (key) => ({ tape: [key === 'hit' ? 'one' : key, 'shot'], at: ONE, own: true, life: 0.8, bar: true }), riposte: () => ({ tape: ['meet'], at: ONE, own: true, life: 0.8, bar: true }), ready: (key, o) => (o.special ? { tape: ['move', 'hit'], at: ONE, own: true, meter: true } : null),
  leap: near([[0, 3.8], [1.1, 4.1], [-1.1, 4.2]]), slam: near(PACK), whirl: near([[0, 1.95], [1.7, 0.6], [-1.6, 0.7]]), lunge: near([[0, 2.3], [0.2, 3.2], [-0.2, 4.1]]), hook: near([[0, 4.6]]),
}, SHOT = {
  ball: FAR, wave: FAR, disc: ROW, ring: ROUND.slice(0, 3), rain: FAR, mine: FAR, split: FAR, burst: FAR, ricochet: FAR, tie: FAR, crash: FAR, push: FAR, shock: FAR, mark: FAR, seek: [[2.4, 4.8], [-2.6, 5.6]], orbit: ROUND.slice(0, 3),
}, SHOTMORE = { pull: { at: [[0, 5], [2.1, 5.7], [-2.1, 5.7]] }, spread: { at: FAR, weak: 1 }, shatter: { at: FAR, cold: 3 }, orbit: { rest: 2.6 }, post: { rest: 3 }, pool: { at: FAR, rest: 1.8 }, mine: { rest: 0.8 }, rain: { rest: 0.6 }, return: { rest: 0.6 } }, WAY = {
  mirror: { tape: ['turn'], at: [[0, 6.4]], bar: true, life: 0.8 }, charge: { tape: ['dash', 'one'], at: on(ONE, DASH), own: true, from: 2.6 }, cut: dashed({ at: [[0, 1.5], [0.15, 2.6], [-0.1, 3.7]] }), trail: dashed({ rest: 1.6 }), shell: { tape: ['dash', 'shot'], at: on(ONE, DASH), from: 2.6, life: 0.8, bar: true }, pull: dashed({ at: [[1.1, 0.9], [-1.1, 1.1], [0.9, 2.2]] }), stun: dashed(), acid: dashed(), fire: dashed(), ice: dashed(), shock: dashed(),
}, CROWN = { sky: { tape: ['hit'], at: MANY, own: true, rest: 0.8 }, break: { tape: ['hit'], at: ROUND, own: true, rest: 0.5 } };

// short claws: whoever stands near stands nearer
// a legendary part (craft/legends.js): who must stand where, and what is pressed, so that its power is seen
const RING = [[0, 1.95], [2.6, 1.2], [-2.6, 1.4], [1.6, 4.2], [-1.6, 4.4]], POWER = {
  copy: { tape: ['move', 'hit'] }, storm: { tape: ['move'], rest: 5 }, dome: { tape: ['move', 'shot'], rest: 3, wide: 5.2 }, held: { tape: ['hit', 'hit', 'move'], rest: 1.2 }, brood: { tape: ['one'], weak: 1, rest: 1.6 }, grow: { tape: ['hit', 'one'], weak: 5 }, chain: { tape: ['one'], weak: 1, rest: 1.4, at: [[0, 1.95], [1.5, 3], [-1.4, 3.2], [2.6, 4.6]], wide: 3 }, end: { tape: ['one'], weak: 1 }, venom: { tape: ['hit'], rest: 3 }, shared: { tape: ['hit'], cold: 5 }, stand: { tape: ['hit'], life: 0.3, bar: true }, streak: { tape: ['hit', 'hit'], bar: true }, heart: { tape: ['hit'], life: 0.5, bar: true }, armor: { tape: ['shot'], at: PACK, bar: true, life: 0.9, rest: 0.8 }, wall: { tape: ['hit', 'shot'], rest: 1 },
  phase: { tape: ['dash', 'move'], at: [[0.4, 1.6], [-0.5, 2.7], [0.4, 3.8]] }, calm: { tape: ['dash'], rest: 0.8 }, ink: { tape: ['dash'], at: PATH, rest: 2 }, fault: { at: LINE, rest: 0.8 }, reach: { tape: ['hit'], at: [[0, 1.95], [0.1, 4.4], [-0.1, 6.4], [0.1, 8.2]] }, meteor: { tape: ['hit'], at: PACK, start: 3, rest: 1.6, wide: 2.4 }, frost: { tape: ['hit'], start: 2, rest: 1 }, patience: { rest: 1.4 }, echo: { rest: 1.6 }, moon: { rest: 2 }, grasp: { rest: 2.6 }, magnet: { at: [[0, 3], [3.6, 4], [-3.6, 4.4], [2, 6.6], [-2, 6.8]], rest: 1.4 }, under: { at: [[0, 3], [1, 3.4], [-1, 3.6]], rest: 0.8 }, tide: { at: LINE, rest: 1.4 }, field: { tape: ['hit', 'hit'], rest: 1.6 }, bubble: { at: ONE, lift: 3.8, rest: 1.4 }, bond: { at: [[0, 1.95], [2.6, 4.2]] }, volley: { rest: 0.8 }, hole: { rest: 0.8, at: [[0, 2.2], [3.4, 3], [-3.4, 3.4], [2.4, 5.6], [-2.4, 5.8]] },
};
const powerScene = (id, far) => { const s = { tape: ['hit'], at: RING, own: true, rest: 0.6, ...POWER[id] }; return far ? { ...s, at: s.at.map(([x, z]) => [x, z + 1.6]) } : s; };
export function sceneOf(topic, key, o = {}) { const s = scene(topic, key, o); return s && o.close && s.own ? { ...s, at: s.at.map(([x, z], i) => (z > 1.5 && z < 2.2 && Math.abs(x) < 0.6 ? [x * 0.8, z - 0.4] : z > DASH + 1.5 && z < DASH + 2.2 ? [x, z - 0.4] : [x, z])) } : s; }
function scene(topic, key, o) {
  if (topic?.power) return powerScene(topic.power, topic.far);
  // a tree of modules (craft/tree.js): what flies needs somebody to fly to, on both sides and behind
  if (topic?.tree) { const { far, cure } = topic.tree; return { tape: [key], at: far ? [[0, 4.8], [2.1, 5.4], [-2.1, 5.4], [1.1, 7], [-1.1, 7]] : [[0, 1.95], [2.1, 4.4], [-2.1, 4.4], [1.1, 6], [-1.1, 6]], own: true, rest: 1.5, ...(cure && { life: 0.35, bar: true }) }; }
  const gift = topic?.gift || (topic?.head ? partOf(topic.head)?.gift : CARDS[topic?.card]?.gift); if (gift) return giftScene(gift, key, o); const c = topic?.card; if (!c) return null;
  if (CROWN[c]) return CROWN[c]; if (key === 'dash') return WAY[c] || null; if (o.shot && (SHOT[c] || SHOTMORE[c])) return { tape: [key], at: SHOT[c] || [[0, 5.4]], ...SHOTMORE[c] }; if (o.shot && c === 'every') return { tape: ['hit'], at: [[0, 5.2]], all: true }; return BLOW[c]?.(key, o) || null;
}
