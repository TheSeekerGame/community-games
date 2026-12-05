// The workbench of the soundtrack: node tools/music.mjs <command>
//   check                 the rules of every piece, its loudness and what it costs to play
//   trims                 measures the level of every layer and writes src/music/trims.js
//   render [numbers]      listening samples as WAV into shots/music/: every colour twice
//                         through, the changes from colour to colour, and the changes of a run
//                         of the bot at the places of the song where its stages begin. It serves
//                         a page that a browser must open (the address is printed); the browser
//                         renders with the real worklet and sends the files back. It also notes
//                         how loud each colour is behind the master at level 0
//                         (src/music/heard.js): from that come the levels that bring every colour
//                         to LOUD. If a level changed, render once more: the glue compressor
//                         before the master makes a level not quite add up.
//   links <seeker-audio>  a link for every section into shots/music/links.md (not shipped); needs a checkout of
//                         SEEKER Audio, whose own link code it uses
// For writing a piece: node tools/music-measure.mjs <number> prints the level and the peak of
// every layer, where the energy lies, and where voices rub.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { TRACKS, byNumber, trackFor, problems, course, sectionSong, compile, BARS, LOUD } from '../src/music/index.js';
import { lineAfter, XFADE } from '../src/music/conductor.js';
import { createRun, step } from '../src/sim.js';
import { plan } from './bot.mjs';
import { T } from '../src/tuning.js';
import { Song } from '../vendor/seeker-audio/worklet/dsp/song.js';
import { TRIMS } from '../src/music/trims.js';
import { HEARD } from '../src/music/heard.js';
import { trims, mix, master, loudness, peak, level, SR } from './music-lab.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STUDIO = 'https://theseekergame.github.io/seeker-audio/';
const two = (n) => String(n).padStart(2, '0');
const slug = (t) => `${two(t.number)}-${t.name.toLowerCase().replace(/ /g, '-')}`;

export function trimsFile(all) {
  const rows = Object.entries(all).map(([name, list]) => `  ${JSON.stringify(name)}: [${list.join(', ')}],`);
  return `// The level of every layer of every piece, as SEEKER's balance measures it. Written by\n// \`node tools/music.mjs trims\`; a test checks that it is up to date.\nexport const TRIMS = {\n${rows.join('\n')}\n};\n`;
}

export function heardFile(all) {
  const rows = Object.entries(all).map(([name, db]) => `  ${JSON.stringify(name)}: ${db},`);
  return `// How loud every colour is behind the master at a level of 0 dB, in dB (gated and K-weighted),\n// as the browser measures it. From these the game takes the level of each colour, which brings\n// it to LOUD. Written by \`node tools/music.mjs render\`; a test checks its form.\nexport const HEARD = {\n${rows.join('\n')}\n};\n`;
}

// The listening sample of a colour: twice through, at its level (which lies on its faders).
export function samples(track) {
  const t = compile(track), seconds = (2 * t.sections.length * BARS * 240) / t.bpm + 2;
  return [{ file: `${slug(track)}.wav`, piece: track.name, kind: 'loop', level: t.level, seconds, decks: [track.number], script: [{ at: 0, msg: { type: 'switch', to: 0 } }], curves: [] }];
}

// The sample on which a change falls that is asked for at sample `ask` of a piece at `bpm`: the
// conductor's own rule. It hears of the request with the next block of 128 samples and takes
// the next beat that its drums, which are told ahead of time, can still be told about.
const AHEAD = new Song(SR, {}).lookahead;
export function changeAt(ask, bpm) {
  const beat = (60 / bpm) * SR;
  return lineAfter((Math.ceil(ask / 128) * 128) / beat, 1, (AHEAD + 2) / beat) * beat;
}

// A change as the game makes it at the end of a stage: colour a plays from the first beat of the
// song; at `caught` (a sample) the string catches the seeker and the filter closes for a beat of
// the game (2/3 s); then the change is asked for and falls on the next beat, where b begins at
// the same place of the song and the two blend. By default the catch is in the ninth bar; for
// the changes of a run the catch and the change are where the bot's stages begin, and the sample
// begins `from` seconds into the song. Eight bars of b follow the blend.
export function change(a, b, { caught, ask, from = 0, file } = {}) {
  const ta = compile(a), tb = compile(b), beat = (60 / ta.bpm) * SR;
  caught ??= Math.round((8 * 4 + 0.4) * beat);
  ask ??= caught + Math.round((2 / 3) * SR);
  const at = changeAt(ask, ta.bpm);
  const s = (f) => f / SR;
  return {
    file: file || `${two(a.number)}-to-${two(b.number)}.wav`, kind: 'change', from, seconds: s(at) + ((XFADE + 8 * 4) * 60) / tb.bpm + 2, decks: [a.number, b.number],
    script: [{ at: 0, msg: { type: 'switch', to: 0 } }, { at: ask, msg: { type: 'switch', to: 1 } }],
    // the music holds its breath in the catch, as in the game. The level falls a moment before
    // the filter moves and rises a moment after it is open again: a low-pass lifts the peaks of a
    // limited signal, and a WAV file has no room above 1
    curves: [
      { param: 'gain', at: s(caught) - 0.03, from: 1, to: 0.7, over: 0.03 }, { param: 'tone', at: s(caught), from: SR / 2, to: 400, over: 2 / 3, exp: true },
      { param: 'tone', at: s(at), from: 400, to: SR / 2, over: 0.03, exp: true }, { param: 'gain', at: s(at) + 0.03, from: 0.7, to: 1, over: 0.03 },
    ],
  };
}

// Where the stages of a run of the bot begin (seconds from its start) and where the string
// caught the seeker before: [{ caught, stage, to }] for the first `count` changes.
export function stagesOfRun(seed = 1, count = 4) {
  const st = createRun(seed), out = [];
  let wait = -1, caught = 0;
  while (st.tick < 600 * T.TPS && st.mode !== 'dead' && out.length < count) {
    let press = false;
    if (st.mode === 'ride') { if (wait < 0) wait = plan(st); press = wait === 0; wait--; } else wait = -1;
    for (const e of step(st, { press })) {
      if (e.type === 'catch') caught = st.tick / T.TPS;
      if (e.type === 'stage') out.push({ caught, stage: st.tick / T.TPS, to: e.stage });
    }
  }
  return out;
}

// The changes of a run as the song has them: the song begins with the run, every stage names its
// colour. Each sample begins eight seconds before its change.
export function journey(seed = 1) {
  return stagesOfRun(seed).map((m, k) => {
    const a = byNumber(trackFor(m.to - 1)), b = byNumber(trackFor(m.to)), name = (t) => slug(t).replace(/^\d\d-kinetic-/, '');
    return change(a, b, { caught: Math.round(m.caught * SR), ask: Math.round(m.stage * SR), from: Math.max(0, m.stage - 8), file: `run-${k + 1}-${name(a)}-to-${name(b)}.wav` });
  });
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8' };

function render(numbers) {
  const tracks = (numbers.length ? numbers.map((n) => byNumber(Number(n))) : TRACKS).filter(Boolean);
  if (!tracks.length) { console.log('no such piece'); process.exit(1); }
  const jobs = tracks.flatMap(samples);
  for (let i = 0; i < tracks.length && tracks.length > 1; i++) jobs.push(change(tracks[i], tracks[(i + 1) % tracks.length]));
  if (!numbers.length) jobs.push(...journey(1));
  const out = path.join(root, 'shots', 'music'), report = [];
  fs.mkdirSync(out, { recursive: true });
  const body = (req) => new Promise((done) => { const parts = []; req.on('data', (d) => parts.push(d)); req.on('end', () => done(Buffer.concat(parts))); });
  // a request that cannot be answered (a body that is no JSON, a path no file can have) gets a
  // 400 and does not end the tool
  const server = http.createServer((req, res) => { answer(req, res).catch(() => { if (!res.headersSent) res.writeHead(400); res.end(); }); });
  async function answer(req, res) {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/jobs') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(jobs)); return; }
    if (req.method === 'POST' && url.pathname === '/save') {
      const name = url.searchParams.get('name') || '';
      if (!jobs.some((j) => j.file === name)) { res.writeHead(400).end(); return; }
      fs.writeFileSync(path.join(out, name), await body(req));
      res.writeHead(200).end('ok');
      return;
    }
    if (req.method === 'POST' && url.pathname === '/report') { report.push(JSON.parse((await body(req)).toString())); res.writeHead(200).end('ok'); return; }
    if (req.method === 'POST' && url.pathname === '/done') {
      res.writeHead(200).end('ok');
      const lines = report.map((r) => r.error ? `${r.file}  FAILED: ${r.error}` : `${r.file}  ${r.seconds.toFixed(1)} s  peak ${r.peak.toFixed(3)}  loudness ${r.loudness.toFixed(1)} dB  rendered in ${r.took.toFixed(1)} s`);
      fs.writeFileSync(path.join(out, 'report.txt'), lines.join('\n') + '\n');
      console.log(lines.join('\n'));
      // how loud each rendered colour is at level 0
      const heard = { ...HEARD };
      for (const r of report) { const job = jobs.find((j) => j.file === r.file); if (job && job.kind === 'loop' && !r.error) heard[job.piece] = Math.round((r.loudness - job.level) * 10) / 10; }
      if (heardFile(heard) !== heardFile(HEARD)) {
        fs.writeFileSync(path.join(root, 'src', 'music', 'heard.js'), heardFile(heard));
        console.log('src/music/heard.js is rewritten: the levels of the pieces changed. Render once more to hear the pieces with them.');
      }
      server.close();
      setTimeout(() => process.exit(report.some((r) => r.error) || report.length !== jobs.length ? 1 : 0), 100);
      return;
    }
    let rel;
    try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
    const file = path.join(root, rel);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(data);
    });
  }
  const port = Number(process.env.PORT) || 8013;
  server.listen(port, '127.0.0.1', () => console.log(`${jobs.length} renders wait for a browser: open http://localhost:${port}/tools/music.html`));
}

function check() {
  let bad = 0;
  for (const track of TRACKS) {
    const found = problems(track);
    const now = trims(track), kept = TRIMS[track.name] || [];
    if (now.length !== kept.length || now.some((v, i) => Math.abs(v - kept[i]) > 0.002)) found.push(`${track.name}: src/music/trims.js is out of date (run: node tools/music.mjs trims)`);
    const level0 = compile(track).level;
    console.log(`${two(track.number)} ${track.name} (level ${level0} dB)`);
    const m = mix(track, { passes: 2 }), out = master(m.left, m.right, level0);
    console.log(`   ${m.seconds.toFixed(1)} s, at its level behind the master ${loudness(out.left, out.right).toFixed(1)} dB (LOUD ${LOUD} dB), peak ${peak(out.left, out.right).toFixed(2)}, ${(100 * m.cpu / m.seconds).toFixed(1)} % of a core`);
    const bar = 240 / m.track.bpm, all = level(m.left, m.right, 0, m.seconds);
    for (let b = BARS; b * bar < m.seconds - 0.3; b += BARS) {
      const before = level(m.left, m.right, b * bar - 0.2, b * bar), after = level(m.left, m.right, b * bar, b * bar + 0.2);
      if (before < all - 20 || after < all - 20) found.push(`${track.name}: a hole at bar ${b + 1}: ${before.toFixed(0)} and ${after.toFixed(0)} dB, the piece ${all.toFixed(0)} dB`);
    }
    for (const p of found) console.log(`   PROBLEM ${p}`);
    bad += found.length;
  }
  for (const p of course(TRACKS)) { console.log(`   PROBLEM ${p}`); bad++; }
  console.log(bad ? `${bad} problems` : 'no problems');
  process.exit(bad ? 1 : 0);
}

async function links(dir) {
  if (!dir || !fs.existsSync(path.join(dir, 'js', 'share.js'))) { console.log('usage: node tools/music.mjs links <folder of a checkout of seeker-audio>'); process.exit(1); }
  const { encodeFull } = await import(pathToFileURL(path.join(path.resolve(dir), 'js', 'share.js')).href);
  const lines = ['# The sections of the pieces in the SEEKER studio', '', 'Written by `node tools/music.mjs links`. A link opens one section of eight bars with all its', 'layers; the whole piece, with its sections in order, plays in the game.', ''];
  for (const track of TRACKS) {
    lines.push(`## ${two(track.number)} ${track.name}`, '');
    for (let k = 0; k < track.sections.length; k++) lines.push(`- ${track.sections[k].name}: <${STUDIO}?s=${await encodeFull(sectionSong(track, k))}>`);
    lines.push('');
  }
  fs.mkdirSync(path.join(root, 'shots', 'music'), { recursive: true });
  fs.writeFileSync(path.join(root, 'shots', 'music', 'links.md'), lines.join('\n'));
  console.log(`${TRACKS.reduce((n, t) => n + t.sections.length, 0)} links written to shots/music/links.md`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'check') check();
  else if (cmd === 'trims') {
    const all = {};
    for (const track of TRACKS) all[track.name] = trims(track);
    fs.writeFileSync(path.join(root, 'src', 'music', 'trims.js'), trimsFile(all));
    console.log(trimsFile(all));
  } else if (cmd === 'render') render(args);
  else if (cmd === 'links') await links(args[0]);
  else console.log('node tools/music.mjs check | trims | render [numbers] | links <seeker-audio>');
}
