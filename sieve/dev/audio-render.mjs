// Render scenes of the sound to files and measure them, in one headless Chrome.
//   node dev/audio-render.mjs day night ring:music --out dir [--secs 30] [--pictures] [--wav] [--low] [--ref lowpass/src/core]
// A scene may be followed by :music or :world to hear only that. Names: SCENES in audio-lab.js, or "all".
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measure, wav, picture, centre } from './audio-measure.mjs';

const here = fileURLToPath(new URL('..', import.meta.url));
export async function renderAll(names, { out, secs = null, low = false, ref = null, rate = 48000, js = '', timeout = 1200 } = {}) {
  mkdirSync(out, { recursive: true }); const got = {}, meta = {};
  const srv = createServer((q, r) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (q.method === 'OPTIONS') { r.writeHead(204, cors).end(); return; }
    if (q.method === 'POST') { const b = []; q.on('data', (d) => b.push(d)); q.on('end', () => { const d = Buffer.concat(b); if (u.startsWith('/meta/')) meta[u.slice(6)] = JSON.parse(d.toString()); else got[u.slice(1)] = new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length)); r.writeHead(200, cors).end('ok'); }); return; }
    if (ref && u.startsWith('/ref/')) { const f = normalize(join(ref, u.slice(5))); if (f.startsWith(resolve(ref)) && existsSync(f)) { r.writeHead(200, { ...cors, 'content-type': extname(f) === '.js' ? 'text/javascript' : 'application/octet-stream' }).end(readFileSync(f)); return; } } r.writeHead(404, cors).end();
  });
  await new Promise((k) => srv.listen(0, '127.0.0.1', k)); const port = srv.address().port, url = `dev/audio.html?render=${names.join(',')}&port=${port}&rate=${rate}${secs ? `&secs=${secs}` : ''}${low ? '&low=1' : ''}${js ? `&js=${encodeURIComponent(js)}` : ''}`;
  const code = await new Promise((k) => { const p = spawn(process.execPath, [join(here, 'tools/shot.mjs'), url, '--wait', '50', '--timeout', String(timeout), '--ready', 'window.DONE', '--size', '640x400'], { stdio: ['ignore', 'inherit', 'inherit'] }); p.on('exit', k); }); srv.close(); srv.closeAllConnections?.(); if (code) throw new Error('render failed: ' + code);
  const o = {}; for (const n of Object.keys(got)) { const x = got[n], m = meta[n] || {}, L = x.length / 2; o[n] = { ch: [x.subarray(0, L), x.subarray(L)], rate: m.rate || rate, ...m }; } o.meta = meta; return o;
}
// what each scene may be: quietest and loudest (LUFS), how much must lie under 1.3 kHz (%)
const WANT = { silent: [-34, -24, 90], fight: [-22, -13, 70], blows: [-34, -18, 60], snow: [-33, -22, 60], moon: [-34, -22, 90], rain: [-28, -18, 25], storm: [-25, -14, 60], shore: [-29, -18, 60], sit: [-22, -15, 97], sitdeep: [-25, -15, 95], walkers: [-34, -20, 85], counters: [-34, -20, 85], roof: [-27, -18, 90], ring: [-27, -16, 90], fold: [-26, -17, 95], creatures: [-29, -18, 70], default: [-30, -18, 80] };
export function check(name, m, r) {
  const bad = [], [scene, solo] = name.split(':'), W = WANT[scene] || WANT.default, no = (c, t) => { if (!c) bad.push(t); }; no(m.bad === 0, 'not a number'); no(m.dc < 5e-4, 'dc ' + m.dc); no(m.peak < -1, 'peak ' + m.peak);
  if (!solo) { no(m.lufs > W[0] && m.lufs < W[1], `loudness ${m.lufs} not in ${W[0]}..${W[1]}`); no(m.under2k > W[2], `only ${m.under2k}% low`); } if (solo === 'music') { no(m.under2k > 95, 'music too bright'); no(m.clicks.filter((c) => c[0] > 1).length === 0, 'clicks in the music'); no(m.width < 1.15, 'too wide ' + m.width);
    // every long note is where it should be (wow and vibrato allowed: 6 cents)
    let seen = 0, off = 0, worst = 0; for (const n of (r.log || []).filter((x) => x.f && !x.airy && x.len > 14 && x.f > 150 && x.t + x.len < r.secs).slice(0, 24)) { const mid = n.t + n.len * 0.15, c = centre(r.mono ??= r.ch[0].map((v, i) => v + r.ch[1][i]), r.rate, mid, mid + 5, n.f); if (c !== null) { seen++; worst = Math.max(worst, Math.abs(c)); if (Math.abs(c) > 6) off++; } } no(off === 0, `${off} notes out of tune (worst ${worst.toFixed(1)} cents)`); m.tuned = `${seen} notes within ${worst.toFixed(1)} cents`; }
  return bad;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), opt = {}, names = []; for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); opt[k] = a[i + 1] && !a[i + 1].startsWith('--') && !['pictures', 'wav', 'low'].includes(k) ? a[++i] : true; } else names.push(a[i]);
  const out = opt.out || join(process.env.TMPDIR || '/tmp', 'sieve-audio'), R = await renderAll(names, { out, secs: opt.secs, low: opt.low, ref: opt.ref, rate: Number(opt.rate || 48000) });
  for (const [n, r] of Object.entries(R)) { if (n === 'meta') continue; const m = measure(r.ch, r.rate), f = join(out, n.replace(':', '-')); console.log(`${n.padEnd(16)} ${String(m.lufs).padStart(6)} LUFS  peak ${String(m.peak).padStart(6)}  centroid ${String(m.centroid).padStart(5)}  <1.3k ${String(m.under2k).padStart(5)}%  width ${m.width}  bands ${m.bands.join(' ')}  dc ${m.dc.toExponential(0)}  bad ${m.bad}  clicks ${m.clicks.length}${m.clicks.length ? ' ' + JSON.stringify(m.clicks.slice(0, 4)) : ''}  voices ${r.voices ? r.voices.most + '/' + r.voices.mean : ''}  cpu ${r.ms ? (r.ms / 10 / r.secs).toFixed(1) + '%' : ''}`); writeFileSync(f + '.json', JSON.stringify({ ...m, log: r.log, voices: r.voices, ms: r.ms })); { const b = check(n, m, r); if (m.tuned) console.log('                 ' + m.tuned); if (b.length) { console.log('  !! ' + n + ': ' + b.join('; ')); process.exitCode = 1; } } if (opt.wav) wav(f + '.wav', r.ch, r.rate); if (opt.pictures) picture(f + '.png', r.ch, r.rate); }
}
