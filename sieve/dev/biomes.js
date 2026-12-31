// The biomes of a planet as a coloured map (src/planet/biomes.js). dev/biomes.html?world=1185&type=tally&lat=10&lon=40&size=520
// Left the whole near side, then 30 km and 5 km of it, there with the clumps of the borders. Click in one to look there. type: a type with regions, or nothing for a living planet.
// paint() is pure: a script can draw the same picture without a browser
import { biomesOf, biomeAt } from '../src/planet/biomes.js';
import { Terrain } from '../src/planet/terrain.js';
const TINT = { tall: '#2f6b3a', glades: '#7fae4e', grass: '#d9c45c', fen: '#3f8f94', thorn: '#c9773f', heath: '#9a6fa8', snow: '#dfe8f2', moss: '#54e08a', giant: '#0f3d24', bloom: '#ff5d8f', burnt: '#1a1414', lantern: '#37f0ff' }, MORE = ['#c9b68c', '#5f86b3', '#a8563f', '#6f9f6a', '#e6e2d8', '#7a5c94'];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const tints = (world) => Object.fromEntries(biomesOf(world).map((b, i) => [b.id, rgb(TINT[b.id] || MORE[i % MORE.length])]));
export const trial = (world, type = null) => ({ ...world, radius: Math.round(world.radius * 1.5), gen: 1, type, family: type ? 'trial' : 'living' });
export const dirAt = (lat, lon) => { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)]; };
// a point of the picture -> a direction. Up in the picture is towards y
export function look(c, R, span, size) { const l = Math.hypot(c[0], c[2]) || 1, e = [c[2] / l, 0, -c[0] / l], n = [c[1] * e[2] - c[2] * e[1], c[2] * e[0] - c[0] * e[2], c[0] * e[1] - c[1] * e[0]]; return (i, j) => { const x = ((i + 0.5) / size - 0.5) * span / R, y = (0.5 - (j + 0.5) / size) * span / R, q = x * x + y * y; if (q > 1) return null; const z = Math.sqrt(1 - q); return [0, 1, 2].map((a) => c[a] * z - e[a] * x + n[a] * y); }; }
export function paint(T, { c, span, size, land = true }) {
  const at = look(c, T.R, span, size), out = new Uint8ClampedArray(size * size * 4), o = {}, col = tints(T.world), px = span / size, H = new Float32Array(size);
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k += 4) {
    const d = at(i, j); out[k + 3] = 255; if (!d) { H[i] = NaN; continue; } biomeAt(T, d[0], d[1], d[2], o); const a = col[o.bio], b = col[o.bio2] || a, t = px < 12 ? (o.here === o.bio ? 0 : 0.8) : 0; let q = 1, sea = 0; if (land) { const h = T.sample(d[0], d[1], d[2], px * 1.5).alt; q = 1 + Math.max(-0.35, Math.min(0.35, (h - (H[i] || h)) / px * 0.6)); H[i] = h; sea = T.sea !== null && h < T.sea ? 0.72 : 0; }
    for (let x = 0; x < 3; x++) out[k + x] = (a[x] + (b[x] - a[x]) * t) * q * (1 - sea) + [30, 48, 84][x] * sea;
  }
  return out;
}
if (typeof document !== 'undefined') {
  const Num = await import('../src/core/numbers.js'), { makeWorld } = await import('../src/universe/world.js'); Num.build();
  const P = new URLSearchParams(location.search), n = Number(P.get('world') || 1185), size = Number(P.get('size') || 440), world = trial(makeWorld(n, Num.sunOf(n)), P.get('type')), T = new Terrain(world), v = document.getElementById('v'), col = tints(world), spans = [T.R * 2.02, 30000, 5000]; let c = dirAt(Number(P.get('lat') || 10), Number(P.get('lon') || 40));
  const pics = spans.map((span, k) => { const f = document.createElement('figure'), q = document.createElement('canvas'), t = document.createElement('figcaption'); q.width = q.height = size; f.append(q, t); v.append(f); t.textContent = `${(span / 1000).toFixed(0)} km`; q.onclick = (e) => { const d = look(c, T.R, span, size)(e.offsetX, e.offsetY); if (d) { c = d; draw(k ? 1 : 0); } }; return q; });
  const key = document.createElement('div'); key.id = 'k'; key.innerHTML = biomesOf(world).map((b) => `<span><i style="background:rgb(${col[b.id]})"></i>${b.name}${b.role === 'large' ? '' : ' (' + b.role + ')'}</span>`).join(''); v.append(key); const line = document.createElement('div'); line.textContent = `${world.name} ${n}, ${P.get('type') || 'living'}, ${(world.radius / 1000).toFixed(1)} km`; v.append(line);
  const draw = () => pics.forEach((q, k) => q.getContext('2d').putImageData(new ImageData(paint(T, { c, span: spans[k], size }), size), 0, 0)); draw(); window.READY = true;
}
