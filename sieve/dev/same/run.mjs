// One part of the proof in a process of its own: node dev/same/run.mjs <part> <out.json>, called by same.mjs.
// SAME_ROOT: where the game is. SAME_DUMP: names of things whose values are wanted, not only their fingerprints.
import { writeFileSync } from 'node:fs';
import { serialize } from 'node:v8';
import { print, plain, setLib } from './print.mjs';
import { PARTS } from './parts.mjs';
import { game } from './kit.mjs';

const performance_ = performance, [,, name, out] = process.argv, want = process.env.SAME_DUMP ? new Set(JSON.parse(process.env.SAME_DUMP)) : null, items = {}, kept = {}, real = Date;
// the same numbers every time: a clock that stands still and a row of chances that always begins at the same place (page.mjs has its own)
let s = 20261229; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const NOW = real.UTC(2026, 11, 29, 12); globalThis.Date = class extends real { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }; Object.defineProperty(globalThis, 'performance', { value: { now: () => 1000, mark() {}, measure() {} }, configurable: true, writable: true });
if (!PARTS[name].page) { globalThis.window = globalThis; globalThis.location = { search: '', href: 'http://localhost/', hostname: 'localhost' }; }
// emit(name, value or a function that makes it): one thing of the part
const emit = (k, v) => { if (k in items) throw new Error(`two things are called ${k}`); if (want && !want.has(k) && typeof v === 'function') { items[k] = 0; return; } if (typeof v === 'function') v = v(); items[k] = want ? 0 : print(v); if (T) { const n = clock(); if (n - last > Number(T)) process.stderr.write(`${(n - last).toFixed(0)} ms  ${k}\n`); last = n; } if (want?.has(k)) kept[k] = plain(v); };
const clock = performance_.now.bind(performance_), T = process.env.SAME_TIMES; let last = clock(); let err = null; try { setLib((await game('three.js')).ShaderLib); const m = await import(`./parts/${PARTS[name].file}.mjs`); await m[PARTS[name].run || 'default'](emit, PARTS[name]); } catch (e) { err = String(e?.stack || e); }
const cpu = process.cpuUsage(), o = { items, err, cpu: (cpu.user + cpu.system) / 1e6 }; if (want) { o.dump = `${out}.bin`; writeFileSync(o.dump, serialize(kept)); } writeFileSync(out, JSON.stringify(o)); process.exit(0);
