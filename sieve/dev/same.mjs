// Is the game still exactly the same? For whoever joins, moves or shortens code: everything the game makes in node, as fingerprints over the bits of every number.
//   node dev/same.mjs save <file>  [--only name,name]     write them down (with a copy of src inside, so that a difference can be shown later)
//   node dev/same.mjs check <file> [--only name,name]     compare, and name the first things that differ: part, seed, attribute, index, both values. Exit 1 if any do
//        --root <folder>  a game in another place (a folder with src/)      --keys  the same values with keys in another order count as equal      --show 3  how many differences of a part are looked into
//   node dev/same.mjs cover [--only ..]      which lines of src each part runs, by folder, and what nothing runs      node dev/same.mjs list      the parts
// Not seen by any part and to be looked at in a browser: whether the shaders compile and what they paint, fonts and layout, real sound, touch and pad, relays and wallets, speed; and all that `cover` lists as not run.
// Parts are in same/parts/, each independent, three at a time. What a part cannot see is said at its top and by `cover`. Twice in a row must give the same: no clock, no Math.random (run.mjs, page.mjs).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deserialize } from 'node:v8';
import { gunzipSync, gzipSync } from 'node:zlib';
import { differ, orders } from './same/print.mjs';
import { PARTS } from './same/parts.mjs';
import { cover } from './same/cover.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), REPO = resolve(HERE, '..'), args = process.argv.slice(2), opt = (k, or = null) => { const i = args.indexOf(`--${k}`); return i < 0 ? or : args[i + 1]; }, [what, file] = args, root = resolve(opt('root', REPO)), only = opt('only')?.split(','), show = Number(opt('show', 3)), AT_ONCE = Math.min(3, Number(opt('at', 3)));
const names = Object.keys(PARTS).filter((n) => !only || only.some((o) => n === o || (o.endsWith('*') && n.startsWith(o.slice(0, -1))))); if (only && !names.length) { console.error(`no such part. There are: ${Object.keys(PARTS).join(' ')}`); process.exit(2); }
const work = mkdtempSync(join(tmpdir(), 'same-')); process.on('exit', () => rmSync(work, { recursive: true, force: true })); process.on('SIGINT', () => process.exit(130));

// one part in a process of its own -> { items: { name: [hash, hash of keys] }, secs, err }
const one = (name, from = root, env = {}, tag = '') => new Promise((ok) => {
  const out = join(work, `${name.replace(/\W/g, '_')}${tag}.json`), t = Date.now(); let err = ''; const c = spawn(process.execPath, ['--no-warnings', '--max-old-space-size=3000', join(HERE, 'same/run.mjs'), name, out], { env: { ...process.env, SAME_ROOT: from, ...env }, stdio: ['ignore', 'ignore', 'pipe'] });
  c.stderr.on('data', (d) => { err += d; }); c.on('exit', (code) => { let r = null; try { r = JSON.parse(readFileSync(out, 'utf8')); } catch { r = { items: {} }; } ok({ ...r, secs: (Date.now() - t) / 1000, err: code ? (err.slice(-1500) || `ended with ${code}`) : r.err || null }); });
});
async function all(list, f) { const Q = list.slice().sort((a, b) => (PARTS[b].secs || 1) - (PARTS[a].secs || 1)), R = {}; await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (Q.length) { const n = Q.shift(); R[n] = await f(n); } })); return R; }
const files = (d, o = []) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) files(p, o); else o.push(p); } return o; };
const T0 = Date.now(), secs = () => `${((Date.now() - T0) / 1000).toFixed(0)} s`;

if (what === 'list') console.log(names.map((n) => `${n.padEnd(12)} ${PARTS[n].about}`).join('\n'));
else if (what === 'save' && file) {
  const R = await all(names, one), bad = names.filter((n) => R[n].err); for (const n of bad) console.log(`${n}: did not run\n${R[n].err}`); if (bad.length) process.exit(1);
  const src = {}; for (const p of files(join(root, 'src'))) src[relative(root, p)] = readFileSync(p, 'utf8'); mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(file, gzipSync(JSON.stringify({ made: new Date().toISOString(), node: process.version, parts: Object.fromEntries(names.map((n) => [n, R[n].items])), src }))); const count = names.reduce((s, n) => s + Object.keys(R[n].items).length, 0);
  console.log(`${count} things of ${names.length} parts written to ${file} in ${secs()}`); if (args.includes('--times')) console.log(names.map((n) => `${n} ${R[n].secs.toFixed(1)}`).join('  '));
} else if (what === 'check' && file) {
  const was = JSON.parse(gunzipSync(readFileSync(file))), list = names.filter((n) => was.parts[n]), lost = names.filter((n) => !was.parts[n]); if (lost.length) console.log(`not in ${file}: ${lost.join(' ')}`); if (was.node !== process.version) console.log(`written by node ${was.node}, this is ${process.version}: sines may differ in their last bit`);
  const R = await all(list, one); let wrong = 0, old = null; const oldRoot = () => { if (old) return old; old = join(work, 'was'); for (const k in was.src) { mkdirSync(dirname(join(old, k)), { recursive: true }); writeFileSync(join(old, k), was.src[k]); } for (const k of ['vendor', 'assets', 'dev']) if (existsSync(join(REPO, k)) && !existsSync(join(old, k))) symlinkSync(join(REPO, k), join(old, k)); return old; };
  for (const n of list) {
    const a = was.parts[n], b = R[n].items; if (R[n].err) { wrong++; console.log(`\n${n}: DID NOT RUN\n${R[n].err}`); if (!Object.keys(b).length) continue; } const D = [], K = []; for (const k in a) if (!b[k]) { if (!R[n].err) D.push(k); } else if (a[k][0] !== b[k][0]) D.push(k); else if (a[k][1] !== b[k][1]) K.push(k); for (const k in b) if (!a[k]) D.push(k); if (args.includes('--keys')) K.length = 0; if (!D.length && !K.length) continue;
    wrong++; console.log(`\n${n}: ${D.length ? `${D.length} of ${Object.keys(a).length} things DIFFER` : 'all values are the same'}${K.length ? `${D.length ? '; ' : ', but '}${K.length} have their keys in another order` : ''}`);
    const look = [...D.slice(0, show), ...K.slice(0, D.length ? 0 : 1)], env = { SAME_DUMP: JSON.stringify(look) }, [x, y] = await Promise.all([one(n, oldRoot(), env, '_was'), one(n, root, env, '_now')]), read = (r) => (r.dump ? deserialize(readFileSync(r.dump)) : {}), p = read(x), q = read(y); if (x.err) console.log(`  (the old game cannot be asked by this proof any more: ${x.err.split('\n').find((l) => /Error/.test(l)) || x.err.slice(0, 200)})`);
    for (const k of look) { if (!(k in a)) { console.log(`  ${k}: is new`); continue; } if (!(k in b)) { console.log(`  ${k}: is gone`); continue; } const d = differ(p[k], q[k]) || orders(p[k], q[k]); console.log(d ? `  ${k}\n    at  ${d.path}\n    was ${d.was}\n    now ${d.now}${d.more ? `\n    ${d.more}` : ''}` : `  ${k}: differs, but not when asked again. Is something in it not repeatable?`); } if (D.length > show) console.log(`  and ${D.length - show} more: ${D.slice(show, show + 6).join(', ')}${D.length > show + 6 ? ', ...' : ''}`);
  }
  console.log(`${wrong ? `\n${wrong} of ${list.length} parts are not the same` : `the same: ${list.reduce((s, n) => s + Object.keys(was.parts[n]).length, 0)} things of ${list.length} parts`}, ${secs()}`); if (args.includes('--times')) console.log(list.map((n) => `${n} ${R[n].secs.toFixed(1)}`).join('  ')); process.exit(wrong ? 1 : 0);
} else if (what === 'cover') {
  const dir = join(work, 'cover'), R = await all(names, (n) => one(n, root, { NODE_V8_COVERAGE: join(dir, n) })); for (const n of names) if (R[n].err) console.log(`${n}: did not run\n${R[n].err}`); console.log(cover(root, dir, names, args.includes('--files'))); console.log(secs());
} else { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l, i) => i < 9 && l.startsWith('//')).map((l) => l.slice(3)).join('\n')); process.exit(2); }
