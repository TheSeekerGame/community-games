// node dev/aim.test.mjs      Whom does a blow go to? Scenes, the annoying ones first of all; how the view follows; what a key means at the borders of a fight. A place is [degrees to the right of the middle of the picture, metres of free air]
import { Aim, Follow, HANDS, carry, lands, moveTo, THUMB, begins, steer } from '../src/fight/aim.js';
const on = {}; let now = 0; globalThis.addEventListener = (t, f) => { (on[t] ||= []).push(f); }; globalThis.document = { addEventListener() {}, pointerLockElement: null, hasFocus: () => true };
Object.defineProperty(globalThis, 'performance', { value: { now: () => now }, configurable: true }); Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
const { Input, FIGHT: KEYS } = await import('../src/core/input.js');
const RAD = Math.PI / 180, R = 0.5, ME = 0.35, at = (deg, gap, r = R) => { const d = gap + r + ME, a = deg * RAD; return [-Math.sin(a) * d, Math.cos(a) * d]; }, foe = (id, deg, gap, more = {}) => ({ id, pos: at(deg, gap, more.r || R), r: more.r || R, dead: false, ...more }), dir = (deg) => [-Math.sin(deg * RAD), Math.cos(deg * RAD)];
let n = 0, bad = 0; const is = (name, got, want) => { n++; const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'BAD '} ${n}. ${name}${ok ? '' : `: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`}`); };
// one goes on for t seconds. o: push (degrees or null), hand (true: the hand is turning the view now), press, hold, me
const run = (A, foes, o = {}, t = 0.6) => { const dt = 1 / 60; let c = null; for (let k = 0; k < t; k += dt) c = A.update(dt, { me: { r: ME, ...(o.me || {}) }, foes, look: dir(o.look || 0), pushed: o.push === undefined || o.push === null ? null : dir(o.push), hand: o.hand ? 0 : 99, pressed: !!o.press, holding: !!o.hold }); return c; };
const who = (foes, o, t) => { const A = new Aim(); run(A, foes, o, t); return A.id; }, then = (foes, a, b, t = 0.6) => { const A = new Aim(); run(A, foes, a); const was = A.id; run(A, foes, b, t); return [was, A.id]; };

// ---- the first choice
is('nobody near: nobody marked', who([]), null);
is('one ahead', who([foe('a', 0, 5)]), 'a');
is('two ahead, the nearer', who([foe('far', 10, 7), foe('near', -10, 2)]), 'near');
is('standing still: the middle of the picture before one a little nearer at the edge', who([foe('mid', 0, 4), foe('edge', 50, 3)]), 'mid');
is('pushing right: the one on the right, though another is nearer ahead', who([foe('ahead', 0, 2), foe('right', 80, 4)], { push: 80 }), 'right');
is('pushing between two: the nearer', who([foe('l', -30, 5), foe('r', 30, 2)], { push: 0 }), 'r');
is('one right behind me, close: marked', who([foe('b', 180, 1)]), 'b');
is('one behind me, 7 m off: not marked', who([foe('b', 180, 7)]), null);
is('beyond 9 m: not marked', who([foe('a', 0, 9.5)]), null);
// ---- never the wrong one
is('a peaceful animal is never marked, not even alone and close', who([foe('deer', 0, 1, { peace: true })], { push: 0, press: true }), null);
is('a peaceful animal in front of an enemy: the enemy', who([foe('deer', 0, 1, { peace: true }), foe('a', 15, 5)], { push: 0 }), 'a');
is('one that has turned peaceful is let go', (() => { const A = new Aim(), f = foe('a', 0, 2); run(A, [f]); f.peace = true; run(A, [f], {}, 0.05); return A.id; })(), null);
is('behind a wall: not marked', who([foe('a', 0, 3, { hidden: true })]), null);
is('one that has not seen me stands nearer, another attacks: the attacker', who([foe('sleepy', 20, 3, { idle: true }), foe('angry', -20, 4)]), 'angry');
is('one that has not seen me and nobody else, straight ahead: marked', who([foe('sleepy', 0, 4, { idle: true })]), 'sleepy');
is('running past a sleeping one at the side: not marked', who([foe('sleepy', 80, 5, { idle: true })], { push: 0 }), null);
is('a sleeping one was marked ahead, I walk past it: let go', then([foe('sleepy', 0, 5, { idle: true })], { push: 0 }, { look: 70, push: 70 }), ['sleepy', null]);
// ---- holding on, without clinging
is('another comes a little nearer: no change', (() => { const A = new Aim(), a = foe('a', 5, 3), b = foe('b', -5, 4); run(A, [a, b]); const x = A.id; b.pos = at(-5, 2); run(A, [a, b]); return [x, A.id]; })(), ['a', 'a']);
is('two side by side, the picture sways: the mark never jumps', (() => { const A = new Aim(), F = [foe('a', -8, 2), foe('b', 8, 2)]; let jumps = 0, id = null; for (let i = 0; i < 40; i++) { run(A, F, { look: 10 * Math.sin(i / 3) }, 0.1); if (id !== null && A.id !== id) jumps++; id = A.id; } return jumps; })(), 0);
is('two side by side, I push to the other: it changes', then([foe('a', -35, 1.5), foe('b', 35, 1.5)], { push: -35 }, { push: 60 }), ['a', 'b']);
is('circling round a close one (push sideways): it stays, though another stands 5 m off that way', then([foe('a', 0, 1.5), foe('b', 90, 5)], {}, { push: 90 }, 3), ['a', 'a']);
is('the one I hit is thrown back 3 m and I push past it, a runner behind stands straight in my way: it stays', (() => { const A = new Aim(), a = foe('a', 40, 1), F = [a, foe('runner', 0, 6)]; run(A, F, { push: 40 }); a.pos = at(40, 3); run(A, F, { push: 0 }); return A.id; })(), 'a');
is('the same with the hammer, that cannot reach it any more: the runner may be taken', (() => { const A = new Aim(), a = foe('a', 50, 1), F = [a, foe('r', 0, 5)]; run(A, F, { push: 50, me: { kind: 'maul' } }); a.pos = at(60, 4.5); run(A, F, { push: 0, me: { kind: 'maul' } }); return A.id; })(), 'r');
is('pushing away from a close one towards another 5 m off: the other', then([foe('a', 0, 1.5), foe('b', 180, 5)], { push: 0 }, { push: 180 }), ['a', 'b']);
is('a push for a blink (0.05 s) changes nothing', (() => { const A = new Aim(), F = [foe('a', -35, 1.5), foe('b', 35, 1.5)]; run(A, F, { push: -35 }); run(A, F, { push: 60 }, 0.05); return A.id; })(), 'a');
is('but a push and Hit in the same moment go where I push', (() => { const A = new Aim(), F = [foe('a', -35, 1.5), foe('b', 35, 1.5)]; run(A, F, { push: -35 }); run(A, F, { push: 60, press: true }, 0.01); return A.id; })(), 'b');
is('the hand turns the view onto another while I walk past: the middle wins', then([foe('a', -40, 3), foe('b', 0, 5)], { push: -40 }, { push: -40, hand: true }), ['a', 'b']);
is('a blow is going on: the mark waits', (() => { const A = new Aim(), F = [foe('a', -35, 1.5), foe('b', 35, 1.5)]; run(A, F, { push: -35 }); run(A, F, { push: 60, me: { busy: true } }); return A.id; })(), 'a');
// ---- letting go
is('it runs away: kept at 10 m, let go at 12 m', (() => { const A = new Aim(), f = foe('a', 0, 4); run(A, [f]); f.pos = at(0, 10); run(A, [f]); const x = A.id; f.pos = at(0, 12); run(A, [f]); return [x, A.id]; })(), ['a', null]);
is('I walk away from it (5 m): let go', then([foe('a', 0, 5)], {}, { push: 180 }), ['a', null]);
is('I walk away: it is let go once, and the mark does not come and go', (() => { const A = new Aim(), f = foe('a', 0, 3.5); let n = 0, was = null; for (let i = 0; i < 120; i++) { run(A, [f], { push: 125 }, 1 / 60); if (A.id !== was) n++; was = A.id; } run(A, [f], {}, 0.1); return [n, was, A.id]; })(), [2, null, 'a']);
is('I step back from a close one: still marked', then([foe('a', 0, 1.5)], {}, { push: 180 }, 2), ['a', 'a']);
is('it goes behind a tree for a moment: kept; behind a wall for longer: let go', (() => { const A = new Aim(), f = foe('a', 0, 4); run(A, [f]); f.hidden = true; run(A, [f], {}, 0.4); const x = A.id; run(A, [f], {}, 0.8); return [x, A.id]; })(), ['a', null]);
is('it falls, Hit still held: the next close one', (() => { const A = new Aim(), F = [foe('a', 0, 1), foe('b', 60, 3)]; run(A, F, { hold: true }); F[0].dead = true; run(A, F, { hold: true }, 0.05); return A.id; })(), 'b');
is('it falls, Hit still held: nobody is dragged to one 7 m off at the side', (() => { const A = new Aim(), F = [foe('a', 0, 1), foe('b', 60, 7)]; run(A, F, { hold: true }); F[0].dead = true; run(A, F, { hold: true }); return A.id; })(), null);
is('and once Hit is let go, that one can be marked', (() => { const A = new Aim(), F = [foe('a', 0, 1), foe('b', 40, 7)]; run(A, F, { hold: true }); F[0].dead = true; run(A, F, { hold: true }); run(A, F, {}); return A.id; })(), 'b');
is('it falls, Hit still held: never a sleeping one', (() => { const A = new Aim(), F = [foe('a', 0, 1), foe('z', 10, 2, { idle: true })]; run(A, F, { hold: true }); F[0].dead = true; run(A, F, { hold: true }); return A.id; })(), null);
is('tapped on glass: stays marked though another stands better', (() => { const A = new Aim(), F = [foe('a', 0, 2), foe('b', 50, 5)]; run(A, F); A.choose('b'); run(A, F); return A.id; })(), 'b');
// ---- giants, flying ones, shots
const giant = (deg, gap) => ({ id: 'giant', pos: at(deg, gap, 3), r: 3, dead: false, parts: [{ pos: at(deg - 25, gap + 1, 0.8), r: 0.8 }, { pos: at(deg + 25, gap, 0.8), r: 0.8 }] });
is('a giant with two legs: the leg I push to', [-25, 25].map((p) => { const A = new Aim(); run(A, [giant(0, 3)], { push: p }); return A.part; }), [0, 1]);
is('a wide giant at the edge of the push is not beaten by its own width', who([foe('giant', 35, 2, { r: 3 }), foe('small', -20, 5)], { push: 0 }), 'giant');
is('one high in the air and one on the ground: the ground one, with a sword', who([foe('bird', 0, 3, { high: 5 }), foe('a', 20, 4)]), 'a');
is('the same with a weapon that shoots, pushing to the bird: the bird', who([foe('bird', 0, 3, { high: 5 }), foe('a', 60, 4)], { push: 0, me: { far: true } }), 'bird');
is('a weapon that shoots: 15 m ahead is marked, 15 m at the side is not', [0, 70].map((d) => who([foe('a', d, 15)], { me: { far: true } })), ['a', null]);
// ---- how far one is carried
const seen = (gap, more = {}) => { const A = new Aim(); return run(A, [foe('a', 0, gap, more)], {}); };
is('a blow at 4 m: the sword lands, the spear lands, the hammer does not', ['blade', 'lance', 'maul'].map((k) => lands(k, seen(4))), [true, true, false]);
is('no blow carries one further than its limit, nor into the body', Object.keys(HANDS).every((k) => [0.2, 2, 8].every((g) => { const c = carry(k, seen(g)); return c <= HANDS[k].carry && c <= g; })), true);
is('Hit held at one that is too far off: no running after it', Object.keys(HANDS).every((k) => carry(k, seen(8)) === 0), true);
is('five kinds from beasts: at 4.5 m only the whip lands, at 1 m all of them', [4.5, 1].map((g) => ['axe', 'scythe', 'claws', 'saw', 'whip'].filter((k) => lands(k, seen(g))).length), [1, 5]);
is('stepping back while hitting: not pulled in', carry('blade', seen(3), true), 0);
is('a leap goes onto the marked one at 6 m, but not at 8.5 m: then only that way', [6, 8.5].map((g) => moveTo('leap', seen(g), [0, 1]).to), [true, false]);
is('a charge ends 2 m behind it', Math.round((moveTo('lunge', seen(4), [0, 1]).dist - (4 + ME + R + R)) * 10) / 10, 2);
is('nobody marked: the leap goes straight on', moveTo('leap', null, [0, 1]), { to: false, dist: 5, aim: [0, 1] });
is('a flying one at 4 m up: the leap reaches it, the slam does not', ['leap', 'slam'].map((w) => moveTo(w, seen(3, { high: 4 }), [0, 1]).to), [true, false]);
// ---- the view
const look = (o, t = 3) => { const V = new Follow(); let yaw = 0, top = 0, jump = 0, was = 0; for (let k = 0; k < t; k += 1 / 60) { const A = new Aim(), c = o.at === undefined ? null : A.see(foe('a', o.at, 4), { me: { r: ME }, look: dir(0), pushed: null, hand: 99 }), v = V.update(1 / 60, { yaw, cur: c, push: o.push || [0, 0], hand: o.hand ?? 99, touch: o.touch, reduce: o.reduce }) / RAD; yaw += v / 60 * RAD; top = Math.max(top, Math.abs(v)); jump = Math.max(jump, Math.abs(v - was)); was = v; } return { yaw: -yaw / RAD, top, jump }; };
is('the view turns to a marked one at the side, and stops before the middle', (() => { const v = look({ at: 100 }); return v.yaw > 70 && v.yaw < 90; })(), true);
is('never faster than 90 degrees a second, never with a jerk', (() => { const v = look({ at: 170 }); return v.top <= 90 && v.jump <= 220 / 60 + 0.01; })(), true);
is('one near the middle: the view is still', look({ at: 15 }).yaw === 0, true);
is('the hand is on the view: nothing turns by itself', look({ at: 100, hand: 0.5 }).top, 0);
is('calm view: a third of the speed', look({ at: 170, reduce: true }).top <= 30, true);
is('keys alone, walking to the right: the view comes round to the right; straight back: still', [look({ push: [1, 0] }).yaw > 90, look({ push: [0, -1] }).yaw === 0], [true, true]);
is('the hand turned the view 3 s ago, walking sideways: the view stays (whoever has a mouse)', look({ push: [1, 0], hand: 3 }).top, 0);
const walk = (yaw, x, y) => [Math.sin(yaw) * y - Math.cos(yaw) * x, Math.cos(yaw) * y + Math.sin(yaw) * x];
is('running round one at the fast pace, view by itself: still marked after 5 s, never further than 6 m', (() => { const A = new Aim(), V = new Follow(), f = foe('a', 0, 2.5), start = f.pos.slice(); let yaw = 0, me = [0, 0], far = 0, id = null; for (let t = 0; t < 5; t += 1 / 60) { f.pos = [start[0] - me[0], start[1] - me[1]]; const c = A.update(1 / 60, { me: { r: ME }, foes: [f], look: [Math.sin(yaw), Math.cos(yaw)], pushed: walk(yaw, 1, 0), way: walk(yaw + steer(1, yaw, A.cur, true), 1, 0), hand: 99 }), mv = walk(yaw + steer(1, yaw, c, true), 1, 0); yaw += V.update(1 / 60, { yaw, cur: c, push: [1, 0], hand: 99 }) / 60; me = [me[0] + mv[0] * 6.8 / 60, me[1] + mv[1] * 6.8 / 60]; id = A.id; far = Math.max(far, c?.gap ?? 99); } return [id, far < 6]; })(), ['a', true]);
is('a hand on the view: to the side is what the picture says', steer(1, 0, seen(3), false), 0);
// ---- the borders of a fight, with the real keys. go(s, fighting): what was pressed in that time
const I = new Input({ addEventListener() {} }); I.wantLock = false; I.space = 'walk'; const key = (t, code) => on[t].forEach((f) => f({ code, preventDefault() {} })), down = (c) => key('keydown', c), up = (c) => key('keyup', c), WORDS = ['use', 'ring', 'jump', 'hit', 'power', 'dash'];
const go = (secs, fight) => { const all = []; I.fight = fight; for (let t = 0; t < secs; t += 0.016) { I.begin(0.016); for (const w of WORDS) if (I.hit(w)) all.push(w); I.end(); now += 16; } return all; }, tap = (c, fight) => { down(c); const a = go(0.05, fight); up(c); return [...a, ...go(0.05, fight)]; }, enter = () => { go(0.1, true); }, clean = () => { for (const c of ['KeyE', 'KeyF', 'Space', 'KeyW', 'ShiftLeft']) up(c); go(1, false); };
clean(); is('in peace E gathers, F scans, a tap on Space jumps', ['KeyE', 'KeyF', 'Space'].flatMap((k) => tap(k, false)), ['use', 'ring', 'jump']); clean();
enter(); is('in a fight E hits, F is the special move, Space and Shift dash, J K L the same', ['KeyE', 'KeyF', 'Space', 'ShiftLeft', 'KeyJ', 'KeyK', 'KeyL'].flatMap((k) => tap(k, true)), ['hit', 'power', 'dash', 'dash', 'hit', 'power', 'dash']); clean();
is('in a fight one always runs', (() => { go(0.1, true); return I.held('run'); })(), true); clean();
is('E held for hitting when the last one falls: nothing is gathered, the hitting ends, a new press gathers', (() => { down('KeyE'); go(0.1, false); up('KeyE'); go(0.1, true); down('KeyE'); const a = go(1, true), b = go(4, false), h = [I.held('hit'), I.held('use')]; up('KeyE'); return [a, b, h, tap('KeyE', false)]; })(), [['hit'], [], [false, false], ['use']]); clean();
is('E held for gathering when a fight begins: no blow until it is pressed anew', (() => { down('KeyE'); const a = go(0.5, false), b = go(1, true), h = [I.held('hit'), I.held('use')]; up('KeyE'); return [a, b, h, tap('KeyE', true)]; })(), [['use'], [], [false, true], ['hit']]); clean();
is('Space held for running when a fight begins: no dash, no jump, he goes on running', (() => { down('KeyW'); go(0.1, false); down('Space'); const a = go(1, false), b = go(1, true); up('Space'); const c = go(0.1, true); return [a, b, c, I.held('run')]; })(), [[], [], [], true]); clean();
is('F held when a fight begins or ends: neither scan nor special move by itself', (() => { down('KeyF'); const a = go(0.2, false), b = go(1, true); up('KeyF'); down('KeyF'); return [a, b, go(0.2, true), go(4, false)]; })(), [['ring'], [], ['power'], []]); clean();
is('Space held after a dash when the fight ends: he runs on, no jump', (() => { down('KeyW'); go(0.1, true); down('Space'); const a = go(1, true), b = go(1, false), r = I.held('run'); up('Space'); return [a, b, r, go(0.1, false), I.held('run')]; })(), [['dash'], [], true, [], false]); clean();
is('gathering 4 m from a sleeping one: no fight; from one that has seen me: a fight; at a sleeping one 1.5 m off: a fight', [seen(4, { idle: true }), seen(4), seen(1.5, { idle: true })].map((c) => begins(c)), [false, true, true]);
// ---- hands
is('thumb buttons do not touch, none is under 60 px, all within 205 px of the corner', (() => { const L = Object.values(THUMB); return [L.every((a, i) => L.every((b, j) => i === j || Math.hypot(a[0] - b[0], a[1] - b[1]) - a[2] - b[2] >= 18)), L.every((a) => a[2] * 2 >= 60), L.every((a) => Math.hypot(a[0], a[1]) <= 205)]; })(), [true, true, true]);
is('no fight key is Ctrl, Alt, Tab, Escape or one of WASD', Object.keys(KEYS).some((k) => /Control|Alt|Meta|Tab|Escape|Key[WASD]$/.test(k)), false);
console.log(`\n${n - bad} of ${n} right`); process.exit(bad ? 1 : 0);
