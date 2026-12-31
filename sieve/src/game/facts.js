// What the map may tell of one place (ui/panel.js puts it in words). What a world is comes from identify.js, and only once it was scanned: scan, log and map say the same. Only what is known is even asked for: of a world one does not know, nothing is read but its number and names.
//   factsOf(g, { p, body, known, hint, dist, now }) -> facts      body: null for the sun p itself, else one of its bodies; known: { step, real } as game/starmap.js says
//   spotsOf(g, world) -> [{ dir, k, name }]       one's own places there: 0 found 1 built 2 the ship 3 oneself
//   hourAt(body, dir, t, where) -> { up, left, where }
import { toBody } from '../universe/system.js';
import { norm } from '../core/math.js';
import { toneOf } from '../essence/tones.js';
import { identityOf } from './identify.js';
import { placeName } from './leave.js';

export function hourAt(body, dir, t, where = '') {
  const day = body.world.day, up = (s) => { const d = toBody(body, [-body.pos[0], -body.pos[1], -body.pos[2]], s); return d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2] > 0; }, now = up(t); let a = 0, b = 0; for (let i = 1; i <= 48; i++) if (up(t + day * i / 48) !== now) { b = day * i / 48; a = b - day / 48; break; }
  if (!b) return null; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (up(t + m) === now) a = m; else b = m; } return { up: now, left: b, where };
}
const FOUND = { cave: 'cave', ruin: 'ruin', mark: 'landmark', machine: 'old machine' }, homesIn = (e) => (e?.built || []).filter((d) => !d.pocket && Array.isArray(d.o) && d.p?.length > 2);
export function spotsOf(g, world) {
  const e = g.atlas.entry(world), L = homesIn(e).map((d) => ({ dir: norm(d.o), k: 1, name: 'base' })), b = g.body?.world, here = b && b.n === world.n && b.sun === world.sun && b.moonOf === world.moonOf; if (here) { L.push({ dir: norm(g.flight.pos), k: g.mode === 'helm' ? 3 : 2, name: g.mode === 'helm' ? 'You are here' : 'ship' }); if (g.mode !== 'helm') L.push({ dir: norm(g.walker.pos), k: 3, name: 'You are here' }); } for (const f of e?.found || []) L.push({ dir: f.dir, k: 0, name: FOUND[f.kind] || '' }); return L;
}
export function factsOf(g, { p, body, known, hint = null, dist, now = 0 }) {
  const A = g.atlas, at = body ? body.world : p, C = A.course(), key = body ? `w${body.world.sun}/${body.world.n}.${body.world.moonOf || 0}` : `s${p}`, F = { star: !body, true: body ? body.world.name : g.deep.name(p), name: A.name(key), note: A.note(key), home: A.home() === key, course: !!C && (C.key === key || (!body && C.sun === p && C.key[0] === 's')), dist, m: -1, here: false };
  if (!body) {
    F.tone = p > 2 ? toneOf(p) : 0; F.been = known.been; F.here = known.here; F.family = hint; F.first = known.been ? A.d.suns[p] || 0 : 0; const S = known.system; if (known.been || hint) F.planets = S.bodies.filter((b) => !b.parent).length;
    if (known.been) { F.moons = S.bodies.length - F.planets; F.landed = S.bodies.filter((b) => A.step(b.world) >= 3).map((b) => placeName(g, b)); } return F;
  }
  const w = body.world; F.moon = !!body.parent; F.of = placeName(g, body.parent || p); F.step = known.step; F.family = !F.moon && !A.read(w) ? hint : null;
  if (g.sys?.p === p) { F.here = !!g.body && g.body.id === body.id; const l = g.deep.local(); if (l && !F.here) F.m = Math.max(0, Math.hypot(l[0] - body.pos[0], l[1] - body.pos[1], l[2] - body.pos[2]) - (known.real ? w.radius : 0)); } if (known.step < 2) return F;
  const e = A.entry(w), l = A.lands.get(key.slice(1)), n = (k) => (e?.found || []).filter((x) => x.kind === k).length, H = homesIn(e), spot = F.here ? norm(g.mode === 'helm' ? g.flight.pos : g.walker.pos) : H[0] ? norm(H[0].o) : null;
  F.visits = Math.max(e?.visits || 0, l?.n || 0); F.first = e?.first || l?.first || 0; F.last = l?.last || F.first; F.caves = Math.max(n('cave'), e?.caves?.length || 0); F.ruins = n('ruin'); F.marks = n('mark'); F.machines = n('machine'); F.homes = H.length; F.planted = e?.planted?.length || 0; if (spot) F.hour = hourAt(body, spot, now, F.here ? 'here' : 'at your base');
  if (A.read(w)) { F.identity = identityOf(w); F.sun = body.parent ? 0 : Math.hypot(...body.pos); } F.onfoot = F.here && g.mode === 'foot'; return F;
}
