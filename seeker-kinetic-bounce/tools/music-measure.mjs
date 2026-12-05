// Measures a piece for whoever writes it without hearing it: node tools/music-measure.mjs <number>
//   - the level and the peak of every layer alone, section by section
//   - where the energy of the whole piece lies (five bands), section by section
//   - how many notes a layer plays per bar
//   - where two voices rub: notes of different layers that sound together a narrow step apart
// It only reads and prints; nothing of the game depends on it. Like tools/music-lab.mjs it knows
// no effects of Web Audio nodes, no reverb and no echo.
import { byNumber, compile, sectionSong, BARS } from '../src/music/index.js';
import { mix, level, peak, SR } from './music-lab.mjs';
import { indexValue } from '../vendor/seeker-audio/js/tuning.js';

const track = byNumber(Number(process.argv[2] || 1));
if (!track) { console.log('no such piece'); process.exit(1); }
const t = compile(track), bar = 240 / t.bpm, secs = track.sections.length;
const pad = (s, n) => String(s).padEnd(n), num = (v, n = 6) => (v <= -99 ? '   -  ' : v.toFixed(1)).padStart(n);
const say = (s = '') => console.log(s);

say(`${track.name}: ${t.bpm} BPM, ${secs} sections, ${(secs * BARS * bar).toFixed(1)} s`);

// --- every layer alone -----------------------------------------------------------------
say();
say('Level of every layer alone, as the faders mix it (dB), by section; then its peak:');
say(pad('', 10) + track.sections.map((s) => pad(s.name, 7)).join('') + ' peak');
// the other layers stay in the piece, silent: the drums still duck what they duck
const solo = (id) => ({ ...track, layers: track.layers.map((l) => (l.id === id ? l : { ...l, volume: 0 })) });
for (const l of track.layers) {
  const m = mix(solo(l.id), { passes: 1 });
  say(pad(l.id, 10) + track.sections.map((_, k) => num(level(m.left, m.right, k * BARS * bar, (k + 1) * BARS * bar), 6) + ' ').join('') + ` ${peak(m.left, m.right).toFixed(2)}`);
}

// --- bands -----------------------------------------------------------------------------
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k), a = i + k, b = a + len / 2;
      const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
}
const EDGES = [0, 120, 500, 2000, 6000, 24000], N = 4096;
function bands(x, from, to) {
  const sum = new Float64Array(EDGES.length - 1), re = new Float64Array(N), im = new Float64Array(N);
  for (let p = Math.round(from * SR); p + N <= Math.round(to * SR); p += N / 2) {
    for (let i = 0; i < N; i++) { re[i] = x[p + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); im[i] = 0; }
    fft(re, im);
    for (let k = 1; k < N / 2; k++) { const f = k * SR / N, e = re[k] * re[k] + im[k] * im[k]; for (let b = 0; b < sum.length; b++) if (f >= EDGES[b] && f < EDGES[b + 1]) sum[b] += e; }
  }
  const all = sum.reduce((a, b) => a + b, 0) || 1;
  return [...sum].map((s) => 100 * s / all);
}
{
  const m = mix(track, { passes: 1 });
  say();
  say('Where the energy lies (% of the section): <120 Hz | 120-500 | 500-2k | 2k-6k | >6k, and the level (dB):');
  track.sections.forEach((s, k) => {
    const a = k * BARS * bar, b = (k + 1) * BARS * bar;
    say(pad(s.name, 6) + bands(m.left, a, b).map((v) => v.toFixed(1).padStart(6)).join(' ') + '   ' + num(level(m.left, m.right, a, b)));
  });
}

// --- notes per bar ----------------------------------------------------------------------
say();
say('Notes per bar, by section:');
for (let i = 0; i < track.layers.length; i++) {
  say(pad(track.layers[i].id, 10) + t.sections.map((s) => { const p = s.patterns[i]; return (p.notes.length / (p.length / p.rate / 4)).toFixed(1).padStart(6) + ' '; }).join(''));
}

// --- rubbing ----------------------------------------------------------------------------
// Every pitched note of a section on a grid of 1/24 beat, with the harmony of its bar. Two notes
// of different layers that sound together between 40 and 140 cents apart (in any octave) rub.
say();
say('Where voices rub (a narrow step between notes that sound together), by section:');
const GRID = 24;
track.sections.forEach((sec, k) => {
  const song = sectionSong(track, k), n = song.palette.length, cells = BARS * 4 * GRID, sounding = Array.from({ length: cells }, () => []);
  song.layers.forEach((l) => {
    if (l.engine === 'drums') return;
    const p = l.pattern, step = GRID / p.rate;
    for (let rep = 0; rep * p.length * step < cells; rep++) for (const [s, row, len] of p.notes) {
      const start = (rep * p.length + s) * step, barNo = Math.floor(start / (4 * GRID));
      const shift = l.follow ? song.harmony[barNo % song.harmony.length] : 0;
      const cents = (1200 * Math.log2(indexValue(song.palette, row + shift + l.octave * n)) % 1200 + 1200) % 1200;
      const end = Math.min(cells, start + Math.max(1, Math.round((len - 1 + l.gate) * step)));
      for (let c = start; c < end; c++) sounding[c].push({ id: l.id, cents, start, row: row + shift });
    }
  });
  const found = new Map();
  sounding.forEach((list) => {
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      if (list[a].id === list[b].id) continue;
      let d = Math.abs(list[a].cents - list[b].cents); if (d > 600) d = 1200 - d;
      if (d < 40 || d > 140) continue;
      const key = `${list[a].id}/${list[b].id} rows ${list[a].row},${list[b].row} (${d.toFixed(0)} c) bar ${Math.floor(Math.max(list[a].start, list[b].start) / (4 * GRID)) + 1}`;
      found.set(key, (found.get(key) || 0) + 1);
    }
  });
  const rows = [...found].sort((a, b) => b[1] - a[1]);
  say(`${sec.name}: ${rows.length ? '' : 'nothing'}`);
  for (const [key, cellsLong] of rows.slice(0, 14)) say(`   ${key}: ${(cellsLong / GRID).toFixed(2)} beats`);
  if (rows.length > 14) say(`   … and ${rows.length - 14} more`);
});
