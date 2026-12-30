// Many worlds on one picture, to see with one's own eyes what repeats. Used by handoff/variety/alike/sheet.sh; writes the steps for tools/shot.mjs and puts the pictures together.
//   node dev/sheet.mjs steps <what> <folder> [count] [skip]      what: land (a wide view from the ground, by day), night, plants (trees and giants), small, animals, enemies
//   node dev/sheet.mjs join <what> <folder> <out.jpg>
// The worlds are those of dev/alike.mjs, in the order a player would meet them.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
import { trails } from './alike.mjs'; import { Terra } from '../src/planet/terrain.js'; import { Rng } from '../src/core/hash.js'; import { toLab } from '../src/core/color.js';
const [mode, what, dir, a, b] = process.argv.slice(2), WIDE = what === 'land' || what === 'night';
// where to stand: dry, not steep, green about one if anything is, and with something to see ahead: the ground rises or falls away there, and nothing close by is in the way
function stand(w) {
  const T = new Terra(w), R = T.R, r = new Rng(w.seed, 'sheet'), deg = 180 / Math.PI; let best = null; for (let i = 0; i < 160; i++) {
    const y = r.range(-0.6, 0.6), lon = r.range(0, 6.283), l = Math.sqrt(1 - y * y), u = [Math.cos(lon) * l, y, Math.sin(lon) * l], o = T.sample(...u, 0), h = o.alt, veg = o.veg, mount = o.mount; if (T.sea !== null && h < T.sea + 5) continue; const E = [-Math.sin(lon), 0, Math.cos(lon)], N = [-Math.cos(lon) * y, l, -Math.sin(lon) * y], at = (a, d) => T.alt([0, 1, 2].map((k) => u[k] + (N[k] * Math.cos(a) + E[k] * Math.sin(a)) * d / R).map((v, _, q) => v / Math.hypot(...q)));
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, P = [40, 90, 180, 350, 700, 1200].map((d) => [d, at(a, d)]), up = P.map(([d, q]) => (Math.max(q, T.sea ?? -1e9) - h - 5) / d), near = Math.max(up[0], up[1], up[2]), s = (near > 0.02 ? -near * 30 : 0) - Math.max(0, up[3] - 0.25) * 6 + Math.min(0.35, Math.max(...up.slice(3))) * 3 + veg * 0.8 - mount * 0.5 - (T.sea !== null && P[5][1] < T.sea && P[3][1] < T.sea ? 0.6 : 0); if (!best || s > best.s) best = { s, lat: Math.asin(y) * deg, lon: lon * deg, head: a * deg }; }
  } return best || { lat: 20, lon: 40, head: 0 };
}
if (mode === 'steps') {
  mkdirSync(dir, { recursive: true }); const count = +a || (WIDE ? 24 : 12), W = trails((+b || 0) + count).flat().slice(+b || 0), L = W.map((w) => [w.n, w.sun]); const steps = L.map(([world, star], i) => (WIDE
    ? { eval: `document.getElementById('t').style.display='none'; go(${JSON.stringify({ world, star, moon: 0, h: 5, pitch: 3, seek: 0, drawn: 1, fov: 68, sun: what === 'night' ? -0.3 : 0.42, az: 110, ...(({ lat, lon, head }) => ({ lat, lon, head }))(stand(W[i])), ...(what === 'night' ? {} : { cloud: Math.min(0.5, W[i].air.cloud) }) })}); S.az = S.head + 115; clear(16); await settled(6); return ''`, wait: 300, shot: `${dir}/${what}-${i}.jpg` }
    : { eval: `show(${JSON.stringify({ world, sun: star, what, most: what === 'plants' ? 5 : 9 })})`, wait: 350, shot: `${dir}/${what}-${i}.jpg` }));
  writeFileSync(`${dir}/${what}.json`, JSON.stringify(steps)); writeFileSync(`${dir}/${what}.worlds`, L.map((x) => x[0]).join(' '));
} else {
  const L = readFileSync(`${dir}/${what}.worlds`, 'utf8').split(' '), log = readFileSync(`${dir}/${what}.log`, 'utf8').split('\n').filter((x) => x.startsWith('eval:')).map((x) => x.slice(7, -1)), cols = WIDE ? 4 : 2;
  const f = L.flatMap((n, i) => ['-label', `${n}  ${WIDE ? '' : log[i] || ''}`.replace(/[%@\\]/g, ''), `${dir}/${what}-${i}.jpg`]); execFileSync('magick', ['montage', '-font', '/System/Library/Fonts/Helvetica.ttc', '-background', '#15171a', '-fill', '#aab0b8', '-pointsize', WIDE ? '13' : '12', ...f, '-geometry', `${WIDE ? 480 : 900}x+4+3`, '-tile', `${cols}x`, '-quality', '86', process.argv[5]]);
  if (WIDE) {      // what a player sees when landing, in numbers: how strong its colours are, and how far one world is from the next, in the picture alone (16 x 9 dabs of colour)
    const D = L.map((n, i) => { const o = execFileSync('magick', [`${dir}/${what}-${i}.jpg`, '-resize', '16x9!', '-depth', '8', 'rgb:-']), q = []; for (let k = 0; k < o.length; k += 3) q.push(toLab([o[k], o[k + 1], o[k + 2]].map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))); return q; }), mean = (v) => v.reduce((x, y) => x + y, 0) / v.length, C = (q) => Math.hypot(q[1], q[2]), far = (p, q) => mean(p.map((x, k) => Math.hypot(x[0] - q[k][0], 2 * (x[1] - q[k][1]), 2 * (x[2] - q[k][2])))), P = [], G = []; for (let i = 0; i < D.length; i++) for (let j = 0; j < i; j++) { P.push(far(D[i], D[j])); G.push(far(D[i].slice(0, 32), D[j].slice(0, 32))); }
    console.log(`strength of colour: whole picture ${mean(D.flat().map(C)).toFixed(3)}, the top quarter (sky) ${mean(D.flatMap((q) => q.slice(0, 32)).map(C)).toFixed(3)}   lightness of the sky ${mean(D.flatMap((q) => q.slice(0, 32)).map((q) => q[0])).toFixed(2)}, spread ${Math.sqrt(mean(D.map((q) => (mean(q.slice(0, 32).map((x) => x[0])) - mean(D.flatMap((z) => z.slice(0, 32)).map((x) => x[0]))) ** 2))).toFixed(3)}   between two worlds: ${mean(P).toFixed(3)}, their skies ${mean(G).toFixed(3)}   (0.02 is just visible, 0.1 another colour)`);
  }
}
