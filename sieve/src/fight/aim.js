// Whom a blow goes to, how far it carries one there, how the view follows. Pure: core/input.js says what is pressed, game/fight.js who is there.
// The plane is flat, [x, z], one stands in its middle, yaw 0 along +z, forward = [sin yaw, cos yaw], right = [-cos yaw, sin yaw]. On a world that is the tangent plane, and the fight carries its axis from frame to frame.
//   new Aim().update(dt, { me: { r?, kind, far, busy }, foes, look, pushed, way, hand, pressed, holding }) -> { f: the foe marked, n: towards it, d, gap, part } | null      .choose(id)      a foe: { id, pos, r, dead, peace, idle, hidden, high, parts: [{ pos, r }] }
//   carry(kind, cur, away) lands(kind, cur) moveTo(move, cur, aim) steer(x, yaw, cur, alone) -> how far a push is turned      new Follow().update(dt, { yaw, cur, push, hand, touch, reduce, much }) -> radians a second
//   begins(cur, struck): is this one a fight      THUMB: where the thumb buttons are
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), unit = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
const angle = (a, b) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1], -1, 1)) / RAD;
export const forward = (yaw) => [Math.sin(yaw), Math.cos(yaw)], right = (yaw) => [-Math.cos(yaw), Math.sin(yaw)];

// ---- the rule, in numbers. Metres from skin to skin, degrees, seconds, points
export const RULE = {
  see: 9, keep: 11, far: 22, cone: 40,          // marked within 9, kept to 11; with a weapon that sends something to 22, but beyond 9 only within 40 degrees of push or middle
  push: 1, mid: 0.45, near: 0.5,                // the push first, then the middle of the picture, then the distance
  handPush: 0.45, handMid: 1, hand: 1,          // for 1 s after the hand has turned the view, the middle comes first: that hand is pointing
  least: -0.25,                                 // nobody is marked for less
  stay: 0.25, stayLands: 0.5,                   // another must be better by 0.25; by 0.75 if a blow lands on the marked one now and not on the other (0.25 again while the hand points)
  wait: 0.12,                                   // and for so long; a press does not wait
  idle: -0.35, high: -0.4,                      // has not seen you; too high for a blow
  away: 115, awayGap: 3, awayFor: 0.35,         // walking away from it: let go
  lost: 0.8, chain: 4,                          // behind a wall for so long: let go. Hit held since before the last one fell: the next only within 4, or where one points
};
export const HANDS = { blade: { reach: 1.6, near: 1.1, carry: 3 }, lance: { reach: 2.9, near: 2, carry: 1.6 }, maul: { reach: 1.3, near: 0.8, carry: 2 }, axe: { reach: 1.2, near: 0.75, carry: 2.3 }, scythe: { reach: 1.9, near: 1.2, carry: 1.8 }, claws: { reach: 1.1, near: 0.5, carry: 3 }, saw: { reach: 1.2, near: 0.65, carry: 2.4 }, whip: { reach: 3.6, near: 2.3, carry: 1.2 }, staff: { reach: 14, near: 2, carry: 0 }, wand: { reach: 12, near: 1.4, carry: 0 } }, UP = 2.2;
// far: how far off the marked one may be for the move to go to it. high: how much air under it. past: metres beyond it
export const MOVES = { leap: { far: 8, high: 5 }, lunge: { far: 7, high: UP, past: 2 }, slam: { far: 4, high: UP }, whirl: { far: 2.5, high: UP }, flurry: { far: 3.5, high: UP }, hook: { far: 6, high: 3 }, throw: { far: 22, high: 20 } };
const hands = (k) => HANDS[k] || HANDS.blade;

// ---- who is marked
export class Aim {
  constructor(rule = {}) { this.R = { ...RULE, ...rule }; this.id = null; this.part = -1; this.drop(); }
  drop() { this.id = null; this.part = -1; this.rival = null; this.rivalT = 0; this.awayT = 0; this.lostT = 0; this.pin = false; this.chain = false; }
  // where a foe is, seen from me: the nearest and best of its parts. Angles go to the edge of the body, so that a giant is not further off for being wide
  see(f, s) {
    const mr = s.me.r ?? 0.35; let best = null; const L = f.parts?.length ? f.parts : [f];
    L.forEach((p, i) => { const [x, z] = p.pos, d = Math.hypot(x, z) || 1e-6, n = [x / d, z / d], r = p.r ?? f.r ?? 0.5, w = Math.asin(Math.min(1, r / d)) / RAD, gap = Math.max(0, d - r - mr), e = (v) => Math.max(0, angle(v, n) - w), o = { f, n, d, r, gap, high: p.high ?? f.high ?? 0, a: s.pushed ? e(s.pushed) : null, w: s.pushed ? angle(s.way || s.pushed, n) : null, m: e(s.look), part: f.parts?.length ? i : -1 }; o.v = this.points(o, s) + (this.id === f.id && this.part === o.part && o.part >= 0 ? 0.15 : 0); if (!best || o.v > best.v) best = o; });
    return best;
  }
  points(o, s) {
    const R = this.R, hand = s.hand < R.hand, push = o.a === null ? 0 : (hand ? R.handPush : R.push) * (1 - o.a / 90), mid = (hand ? R.handMid : R.mid) * Math.max(-1, 1 - o.m / 60), near = R.near * clamp(1 - o.gap / R.see, -1, 1);
    return push + mid + near + (o.f.idle ? R.idle : 0) + (o.high > UP && !s.me.far ? R.high : 0);
  }
  may(o, s) {      // may it be marked anew
    const R = this.R, f = o.f, points = Math.min(o.a ?? 180, o.m) <= R.cone; if (f.dead || f.peace || f.hidden) return false; if (f.id === this.left) { if (o.w !== null && o.w > 90) return false; this.left = null; /* I am still walking away from it */ } if (o.gap > (s.me.far ? R.far : R.see)) return false; if ((o.gap > R.see || f.idle) && !points) return false;      // one that sleeps or has not seen me: only if I point at it
    if (this.chain && (f.idle || (o.gap > R.chain && !points))) return false; return o.v >= R.least;
  }
  // s: { me, foes, look [x, z], pushed [x, z] unit or null, way: where I really go (round somebody, see steer), hand: seconds since the hand turned the view, pressed, holding }
  update(dt, s) {
    const R = this.R, S = []; let now = null; for (const f of s.foes) { if (f.id === this.id) now = f; else if (!f.dead && !f.peace) { const o = this.see(f, s); if (this.may(o, s)) S.push(o); } }
    if (!s.holding) this.chain = false; let cur = null;
    if (this.id !== null) {
      if (!now || now.dead || now.peace) { this.chain = !!s.holding; this._let(); return this.update(dt, s); }
      cur = this.see(now, s); this.lostT = now.hidden ? this.lostT + dt : 0; this.awayT = cur.gap > R.awayGap && ((cur.w !== null && cur.w > R.away) || (now.idle && !this.pin && Math.min(cur.a ?? 180, cur.m) > R.cone)) ? this.awayT + dt : 0;
      if (cur.gap > (s.me.far ? R.far + 2 : R.keep) || this.lostT > R.lost || this.awayT > R.awayFor) { const id = this.awayT > R.awayFor ? this.id : null; this._let(); this.left = id; cur = null; const i = S.findIndex((o) => o.f.id === id); if (i >= 0) S.splice(i, 1); }
    }
    let top = null; for (const o of S) if (!top || o.v > top.v) top = o;
    if (!cur) { if (top) { this._take(top); cur = top; } } else if (top) {
      const more = R.stay + (this.pin ? 1 : 0) + (s.hand >= R.hand && lands(s.me.kind, cur) && !lands(s.me.kind, top) ? R.stayLands : 0);
      if (top.v > cur.v + more) { this.rivalT = this.rival === top.f.id ? this.rivalT + dt : dt; this.rival = top.f.id; if (s.pressed || (this.rivalT >= R.wait && !s.me.busy)) { this._take(top); cur = top; } } else { this.rival = null; this.rivalT = 0; }
    } else this.rival = null;
    if (cur) this.part = cur.part; this.cur = cur; return cur;
  }
  _let() { const c = this.chain; this.drop(); this.chain = c; }
  _take(o) { this._let(); this.id = o.f.id; this.part = o.part; }
  choose(id) { this._let(); this.id = id; this.pin = true; }
}

// ---- how far a blow or a move takes one towards the marked one
export function carry(kind, cur, away = false) { if (!cur || away) return 0; const h = hands(kind); return lands(kind, cur) ? clamp(cur.gap - h.near, 0, h.carry) : 0; }      // one that is too far off is not run after, however long Hit is held
export function lands(kind, cur) { const h = hands(kind); return !!cur && cur.high <= UP && cur.gap <= h.reach + h.carry; }
// { to: goes to the marked one, dist: metres of the way of the body, aim }. One who is too far off gives only the direction
export function moveTo(word, cur, aim) { const m = MOVES[word] || MOVES.slam, to = !!cur && cur.gap <= m.far && cur.high <= m.high, full = { leap: 5, lunge: 5, slam: 1, whirl: 0, flurry: 0.5, hook: 0, throw: 0 }[word] ?? 0; if (!to) return { to, dist: full, aim: cur ? cur.n : aim }; const dist = word === 'leap' ? Math.max(0, cur.gap - 0.3) : word === 'lunge' ? cur.d + cur.r + (m.past || 0) : word === 'hook' || word === 'throw' ? 0 : Math.max(0, cur.gap - 1); return { to, dist, aim: cur.n }; }

// ---- where a push goes. At the running pace a push to the side would carry one off in a spiral, because the view turns after the marked one and is always a little late.
// So while the view turns by itself, to the side means round the marked one, up to 50 degrees off what the picture says. Straight forward and straight back stay as seen
export function steer(x, yaw, cur, alone) {
  if (!alone || !cur || cur.gap > 7 || Math.abs(x) <= 0.2) return 0; const f = forward(yaw), r = right(yaw), n = cur.n, e = Math.atan2(-(n[0] * r[0] + n[1] * r[1]), n[0] * f[0] + n[1] * f[1]);
  return Math.abs(e) < 100 * RAD ? clamp(e, -50 * RAD, 50 * RAD) * Math.min(1, Math.abs(x) * 2) : 0;
}

// ---- the view by itself. Slow, soft, never against the hand
export const VIEW = { dead: 18, gain: 1.8, top: 90, turn: 90, grow: 220, walk: 45, wait: 1.2, waitTouch: 0.8, walkWait: 8, calm: { dead: 34, gain: 1, top: 30, turn: 75, grow: 220, walk: 18 } };
export class Follow {
  constructor() { this.v = 0; this.side = 1; this.was = null; this.round = 0; }
  // o: { yaw, cur, push [x, y], hand: seconds since the hand turned the view, touch, reduce, much 0..1 } -> radians a second
  update(dt, o) {
    const V = o.reduce ? { ...VIEW, ...VIEW.calm } : VIEW, much = o.much ?? 1, B = o.cur ? Math.atan2(o.cur.n[0], o.cur.n[1]) : 0; if (o.cur && this.was?.id === o.cur.f.id && dt > 0) { const d = B - this.was.b; this.round += (clamp(Math.atan2(Math.sin(d), Math.cos(d)) / RAD / dt, -200, 200) - this.round) * Math.min(1, dt * 8); } else this.round = 0; this.was = o.cur ? { id: o.cur.f.id, b: B } : null; if (!much || o.hand < (o.touch ? V.waitTouch : V.wait)) { this.v = 0; return 0; } let want = 0;
    if (o.cur) { const f = forward(o.yaw), r = right(o.yaw), n = o.cur.n, x = -(n[0] * r[0] + n[1] * r[1]), y = n[0] * f[0] + n[1] * f[1], e = Math.atan2(x, y) / RAD, a = Math.abs(e); if (a < 150) this.side = Math.sign(e) || 1; if (a > V.dead) want = this.side * Math.min(V.top, (a - V.dead) * V.gain) * Math.min(1, o.cur.d / 2.5); if (Math.abs(o.push[0]) > 0.35 && a < 100) want = clamp(want + this.round, -V.turn, V.turn); }      // I run round it: the view goes along
    else if (o.touch || o.hand > V.walkWait) { const [x, y] = o.push; want = -x * V.walk * (y < -0.3 ? 0.5 : 1); }
    want *= much; const g = V.grow * dt; this.v += clamp(want - this.v, -g, g); return this.v * RAD;
  }
}

// ---- the thumbs: middles counted from the lower corner of the hand that hits, radii in px. All within 190 px of the corner, 19 px and more between them
export const THUMB = { hit: [62, 92, 42], power: [153, 70, 31], dash: [74, 187, 31] };

export const FIGHT = { rest: 2, sleeper: 2 };
// one who sleeps or has not seen me starts no fight until I stand 2 m from it: else E would hit it where I only want to gather
export const begins = (cur, struck = false) => !!cur && (!cur.f.idle || cur.gap <= FIGHT.sleeper || struck);
