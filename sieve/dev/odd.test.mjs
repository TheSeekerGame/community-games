// Every kind of odd world: made, peopled, named, and landed on.   node dev/odd.test.mjs
import * as THREE from '../src/three.js';
import { makeSystem } from '../src/universe/system.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { Terra } from '../src/planet/terrain.js';
import { Flight } from '../src/game/flight.js';
import * as Num from '../src/core/numbers.js'; Num.build(); const { PR, COUNT } = Num;
import { rng } from './rng.mjs';
void THREE; let bad = 0; const ok = (c, s) => { if (!c) bad++; console.log(c ? 'ok ' : 'NO ', s); }, R = rng(5);
const suns = [2, 3, 5, 11, 31, 127, 709, 5381, 52711, 648391, 9737333]; for (let i = 0; i < 400; i++) suns.push(PR[i]); for (let i = 0; i < 1500; i++) suns.push(PR[Math.floor(R() * COUNT)]); for (let i = 1; i < 40; i++) suns.push(PR[COUNT - i]);
let worlds = 0; const broke = [], kinds = {}; for (const p of suns) { for (const b of makeSystem(p).bodies) { const w = b.world; worlds++; (kinds[w.kind] = kinds[w.kind] || []).push(w); try { const e = ecologyOf(w); if (JSON.stringify(e).includes('"tone":null')) broke.push(`${w.n} odd life`); for (const k of ['flora', 'fauna', 'fish', 'minerals']) for (const s of e[k]) if (!(s.size > 0) || s.tone === undefined) broke.push(`${w.n} ${k}`); } catch (x) { broke.push(`${w.n} of ${p}: ${x.message}`); } } }
ok(!broke.length, `${worlds} worlds of ${suns.length} suns have life ${[...new Set(broke)].slice(0, 5).join('; ')}`);
for (const [k, L] of Object.entries(kinds)) { let no = 0, n = 0; const U = [...new Map(L.map((w) => [w.seed, w])).values()].slice(0, k === 'land' ? 14 : 6); for (const w of U) { const T = new Terra(w), f = new Flight(); for (let i = 0; i < 12; i++) { let a = [R() - 0.5, R() - 0.5, R() - 0.5]; const l = Math.hypot(...a), r = w.radius + T.alt(a.map((v) => v / l)) + 200; f.pos = a.map((v) => v / l * r); n++; if (![0, 260, 620].some((q) => f.findSpot(T, q))) no++; } } ok(no <= n * 0.03, `${k}: ${n - no} of ${n} random places have somewhere to land within reach`); }
process.exit(bad ? 1 : 0);
