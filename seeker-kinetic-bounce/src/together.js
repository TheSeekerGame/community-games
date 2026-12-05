// Climbing together: several seekers in the same shaft at the same time. Every player's game
// runs its own run of that shaft; the others are seen as ghosts, a few times a second, and
// nobody touches anybody. What they share is the fog: it follows whoever leads (sim.js draws
// it up to st.pull), so a seeker who falls behind is caught by it and loses a heart. The
// last one climbing has outclimbed the others.
// This module keeps what is known of the others; it sends and draws nothing itself.
import { T } from './tuning.js';
import { poseAt, blockById } from './sim.js';
import { sideNormal } from './geom.js';

export const SEND_EVERY = 10;                            // ticks between two words about oneself: about ten a second
export const TINTS = ['#ABE3D9', '#F2A65A', '#C59CF2', '#F27A9B'];      // the light of a player, by his place in the room
const QUIET_MS = 6000;                                   // a ghost that has said nothing for this long has gone
// A page that has drawn nothing for this long (a tab behind others, another app in front) has said
// nothing either, and the others may give its player up soon: he is out (main.js). Less than
// QUIET_MS, for the time a word is on its way.
export const AWAY_MS = QUIET_MS - 2000;

// What a player says of himself: where he is and how he is drawn. p: 'r' riding (n: the angle
// of his body, d: mirrored), 'u' flying up or 'd' falling (l: to the left). c: the climb he is
// in, by its shaft: a player still in the last climb is not heard in the next.
export function stateOf(st) {
  const k = st.seeker, s = { t: 's', x: Math.round(k.x * 10) / 10, y: Math.round(k.y * 10) / 10, m: st.maxM, h: st.hearts, a: st.mode !== 'dead', c: st.seed };
  const b = st.mode === 'ride' ? blockById(st, k.block) : null;
  if (b) {
    const [nx, ny] = sideNormal(poseAt(b, st.clock), k.side);
    return { ...s, p: 'r', n: Math.round(Math.atan2(nx, -ny) * 100) / 100, d: b.dir < 0 };
  }
  return { ...s, p: k.vy < 0 || st.mode === 'tether' ? 'u' : 'd', l: k.vx < 0 };
}

// What is known of the others. peers: id -> { cur, prev, gone, since }; fell: the ids of
// those who are out, the first one out first. ids: who began the climb with this player, at
// the time now (ms): they are waited for, also before their first word. climb: the shaft of
// this climb; only words of it are heard (null: every word).
export function makeField(ids = [], now = 0, climb = null) {
  const field = { peers: new Map(), fell: [], climb };
  for (const id of ids) field.peers.set(id, { cur: null, prev: null, gone: false, since: now });
  return field;
}

const sane = (s) => s && [s.x, s.y, s.m, s.h].every(Number.isFinite) && Math.abs(s.x) < 1e4 && Math.abs(s.y) < 1e8;

// Takes in what another player said (msg) at a time (ms).
export function hear(field, id, msg, now) {
  let p = field.peers.get(id);
  if (msg.t === 'left') {
    if (p && !p.gone) { p.gone = true; if (!field.fell.includes(id)) field.fell.push(id); }
    return;
  }
  if (msg.t !== 's' || !sane(msg) || (field.climb !== null && msg.c !== field.climb)) return;
  if (!p) field.peers.set(id, (p = { cur: null, prev: null, gone: false, since: now }));
  if (p.gone) return;
  p.prev = p.cur;
  p.cur = { x: msg.x, y: msg.y, m: Math.max(0, Math.round(msg.m)), h: msg.h, a: !!msg.a, p: msg.p === 'r' ? 'r' : msg.p === 'u' ? 'u' : 'd', n: Number(msg.n) || 0, d: !!msg.d, l: !!msg.l, at: now };
  if (!p.cur.a && !field.fell.includes(id)) field.fell.push(id);
}

// Who has said nothing for a while has gone (a browser closed, a connection lost), also one
// who never said a word since the climb began.
export function forget(field, now) {
  for (const [id, p] of field.peers) if (!p.gone && now - (p.cur ? p.cur.at : p.since) > QUIET_MS) hear(field, id, { t: 'left' }, now);
}

// Whether a player still climbs: one who has not spoken yet does, until he is given up.
const climbing = (p) => !p.gone && (!p.cur || p.cur.a);

// Where a ghost is now: between the last two words about it, and a little beyond the last.
export function ghostAt(p, now) {
  const c = p.cur, q = p.prev;
  if (!q || c.at <= q.at) return c;
  const t = Math.min(1.5, (now - q.at) / (c.at - q.at));
  return { ...c, x: q.x + (c.x - q.x) * t, y: q.y + (c.y - q.y) * t };
}

// How many others still climb.
export function others(field) { let n = 0; for (const p of field.peers.values()) if (climbing(p)) n++; return n; }

// The height the fog is drawn up to: so far below whoever leads, this player or another.
export function pullOf(field, ownY) {
  let top = ownY;
  for (const p of field.peers.values()) if (climbing(p) && p.cur) top = Math.min(top, p.cur.y);
  return top + T.TOGETHER_LEAD;
}

// The order of the climb: who still climbs first, the higher the better; then those who are
// out, the last one out first. me: { id, m, a }. players: the room's [{ id, name }].
// Returns [{ id, name, m, a, me }].
export function standings(field, me, players) {
  const rows = players.map((pl) => {
    if (pl.id === me.id) return { id: pl.id, name: pl.name, m: me.m, a: me.a, me: true };
    const p = field.peers.get(pl.id);
    return { id: pl.id, name: pl.name, m: p && p.cur ? p.cur.m : 0, a: !!p && climbing(p), me: false };
  });
  const out = (id) => { const i = field.fell.indexOf(id); return i < 0 ? Infinity : i; };
  return rows.sort((a, b) => (a.a !== b.a ? (a.a ? -1 : 1) : a.a ? b.m - a.m : out(b.id) - out(a.id) || b.m - a.m));
}
