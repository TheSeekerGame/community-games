// SEEKER NET art, rebuilt pixel for pixel from the baked atlas in assets/seekernet/ (made from
// the collection's own layers and checked against its checksums). Gives the exact 54x54 picture
// of any of the 2,222 seekers, dormant at any of six stages or activated, its traits, and its
// pixels sorted by part for building the small machine (bot.js).
// Adapted from Low Pass, Soundings and SeekerCraft (TheSeekerGame/community-games, MIT OR
// Apache-2.0), which rebuild it from TheSeekerGame/collections (MIT OR Apache-2.0).
//
//   await loadMeta();  info(123).traits  -> { Base, Colorway, Eyes, 'Floating Object', Head, Flank, Back, Background, Loadout }
//   await portrait(123, { activated: true })         -> a 54x54 canvas, the collection's own picture
//   await portrait(123, { stage: 3 }, { bare: true }) -> the same with nothing behind the seeker
//   search({ Head: 'Dish', text: 'rust', limit: 40 }) -> [token, ...]
// A look is { activated: bool, stage: 1..6 } (chain.lookOf(token) gives the live one).

const BASE = 'assets/seekernet/';
export const CELL = 54, SUPPLY = 2222, THRESHOLD = 9000;
export const PART = { OBJECT: 0, BACK: 1, BASE: 2, FLANK: 3, HEAD: 4, EYES: 5 };
export const KINDS = ['Base', 'Colorway', 'Eyes', 'Floating Object', 'Head', 'Flank', 'Back', 'Background', 'Loadout'];

// each colorway's own six colours: lid, body, body shadow, screen inset, second plate, small light
// (collections/SEEKER_NET/layers/colorways.json)
const T = (s) => { const [t, b, d, n, p, x] = s.split(' ').map((h) => '#' + h); return { T: t, B: b, D: d, S: n, P: p, X: x }; };
export const COLORWAY = {
  Abyss: T('596d9b 30446c 0f2a3b 0f2a3b 48557e 82b7b4'), Ash: T('6b82b4 788982 364c52 364c52 a3b7b1 a2324e'), Bone: T('7d8e61 d3d39c 997c5a 997c5a e3e3b7 661e25'),
  Camo: T('5d829b 4e6845 364c52 364c52 788982 d3d39c'), Crimson: T('87789b a2324e 4b2f58 661e25 803e31 e3e3b7'), 'Deep Teal': T('5daa99 37595f 1b3a3a 0f2a3b 3a7581 e3e3b7'),
  Dune: T('74866b b9a87b 485f67 485f67 d3d39c a2324e'), Ember: T('87789b c59154 4f335d 661e25 905937 a2324e'), Frost: T('83bfbf b4d3cb 688180 688180 dbede3 3a7581'),
  Glacier: T('6b82b4 8db6d1 30446c 30446c cadbe1 d5f8fc'), Lichen: T('5d829b 849568 37595f 37595f 64794b d3d39c'), Mauve: T('6b82b4 87789b 4f335d 4b2f58 5f4754 e3e3b7'),
  Moss: T('6b82b4 6ca886 214e3f 214e3f 5daa99 d5f8fc'), Obsidian: T('596d9b 323f4b 0f2a3b 0f2a3b 485f67 a2324e'), Pewter: T('87789b a3b7b1 485f67 485f67 cbdede a2324e'),
  Rust: T('5daa99 905937 4b2f58 4b2f58 803e31 c59154'), Sage: T('87789b 7d8e61 4f335d 4b2f58 849568 e3e3b7'), Slate: T('6c78a2 485f67 243039 0f2a3b 688180 82b7b4'),
  Spore: T('87789b 5f4754 2e1f36 4b2f58 87789b 5daa99'), Tide: T('5daa99 6c78a2 30446c 30446c 6b8e5e d5f8fc'),
};

let meta = null, metaP = null, colors = null, bgsP = null;
const chunks = new Map(), pictures = new Map();

// Where files come from. Node tests give their own reader: (name) -> object for .json, { w, h, rgba } for .png
let reader = async (name) => {
  const r = await fetch(BASE + name); if (!r.ok) throw new Error(`${name} ${r.status}`);
  if (name.endsWith('.json')) return r.json();
  const blob = await r.blob(); let bmp;
  try { bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch { bmp = await createImageBitmap(blob); }
  const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(bmp, 0, 0); bmp.close?.();
  return { w: cv.width, h: cv.height, rgba: c.getImageData(0, 0, cv.width, cv.height).data };
};
export const setReader = (f) => { reader = f; };
export const readFile = (name) => reader(name);

export function loadMeta() {
  return (metaP ||= reader('seekers.json').then((m) => { colors = m.colors.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))); return (meta = m); }).catch((e) => { metaP = null; throw e; }));
}
export const ready = () => !!meta;
export const metaData = () => meta;
export const traits = () => meta.traits;                       // { Base: [names], ... }: what can be searched for
export const stageOf = (charge) => Math.min(Math.floor(charge * 6 / THRESHOLD), 5) + 1;

// what never changes about a seeker
export function info(token) {
  const r = meta.tokens[token - 1]; if (!r) return null; const t = {};
  KINDS.forEach((k, i) => { const v = r[i + 1]; t[k] = v < 0 ? null : meta.traits[k][v]; });
  return { token, artwork: r[0], traits: t, colorway: COLORWAY[t.Colorway], startingCharge: r[10], rank: r[11], battery: [r[12], r[13]], chunk: r[14], cell: r[15], bg: r[8], shift: [r[16], r[17]], base: meta.bases[t.Base] };
}

// seekers with all the given traits; text matches part of any trait name (or the number itself)
export function search({ text = '', limit = 60, ...want } = {}) {
  const out = [], q = String(text).trim().toLowerCase().replace(/^#/, ''), idx = KINDS.map((k, i) => (want[k] === undefined ? -2 : want[k] === null ? -1 : meta.traits[k].indexOf(want[k]))), words = q.split(/\s+/).filter(Boolean);
  for (let t = 1; t <= meta.tokens.length && out.length < limit; t++) {
    const r = meta.tokens[t - 1]; if (idx.some((v, i) => v !== -2 && r[i + 1] !== v)) continue;
    if (words.length && !words.every((w) => String(t) === w || KINDS.some((k, i) => r[i + 1] >= 0 && meta.traits[k][r[i + 1]].toLowerCase().includes(w)))) continue;
    out.push(t);
  }
  return out;
}

const chunk = (c) => {
  if (!chunks.has(c)) { const p = reader(`seekers-${String(c).padStart(2, '0')}.png`).then(({ w, h, rgba }) => { const d = new Uint8Array(w * h); for (let i = 0; i < d.length; i++) d[i] = rgba[i * 4]; return { w, d }; }); chunks.set(c, p); p.catch(() => chunks.delete(c)); }
  return chunks.get(c);
};
const backgrounds = () => (bgsP ||= reader('backgrounds.png').then(({ w, rgba }) => Array.from({ length: 9 }, (_, k) => { const b = new Uint8Array(CELL * CELL * 3); for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) for (let j = 0; j < 3; j++) b[(y * CELL + x) * 3 + j] = rgba[(y * w + k * CELL + x) * 4 + j]; return b; })).catch((e) => { bgsP = null; throw e; }));

export async function cell(token) {                            // a seeker's 54x54 bytes
  await loadMeta(); const i = info(token), c = await chunk(i.chunk), ox = i.cell % meta.chunkCols * CELL, oy = Math.floor(i.cell / meta.chunkCols) * CELL, out = new Uint8Array(CELL * CELL);
  for (let y = 0; y < CELL; y++) out.set(c.d.subarray((oy + y) * c.w + ox, (oy + y) * c.w + ox + CELL), y * CELL);
  return out;
}

// bytes -> per pixel null or { color: [r,g,b] 0..255, part: PART, screen, battery }
export function decode(token, bytes, look = {}) {
  const { pairs, eyeBase: eb, eyeUnder: under } = meta, px = new Array(CELL * CELL).fill(null);
  for (let i = 0; i < px.length; i++) {
    const v = bytes[i]; if (!v) continue; const [c, part, scr] = pairs[v >= eb ? under : v];
    px[i] = look.activated && v >= eb ? { color: colors[meta.eyeColors[v - eb]], part: 5, screen: !!scr } : { color: colors[c], part, screen: !!scr };
  }
  if (!look.activated) {
    const [bx, by] = info(token).battery;
    for (const [x0, y0, c] of meta.battery[(look.stage || 1) - 1]) { const x = x0 + bx, y = y0 + by, q = x < 0 || y < 0 || x >= CELL || y >= CELL ? null : px[y * CELL + x]; if (q && q.screen) px[y * CELL + x] = { color: colors[c], part: 5, screen: true, battery: true }; }
  }
  return px;
}
export const shadeOf = (look) => (look.activated ? 1 : 1 - meta.shades[(look.stage || 1) - 1] / 255);   // how lit a dormant one is, 0..1

function outside(px) {                                          // empty pixels that reach the edge (enclosed ones stay black)
  const o = new Uint8Array(CELL * CELL), s = [], put = (k) => { if (!px[k] && !o[k]) { o[k] = 1; s.push(k); } };
  for (let i = 0; i < CELL; i++) { put(i); put((CELL - 1) * CELL + i); put(i * CELL); put(i * CELL + CELL - 1); }
  while (s.length) { const k = s.pop(), x = k % CELL, y = (k / CELL) | 0; if (x > 0) put(k - 1); if (x < CELL - 1) put(k + 1); if (y > 0) put(k - CELL); if (y < CELL - 1) put(k + CELL); }
  return o;
}

// the picture exactly as the collection shows it, RGBA 54x54. bare: only the seeker, the rest clear
export async function picture(token, look = {}, { bare = false } = {}) {
  const [bytes, bgs] = await Promise.all([cell(token), bare ? null : backgrounds()]);
  const px = decode(token, bytes, look), out = new Uint8ClampedArray(CELL * CELL * 4), on = !!look.activated, keep = on ? 255 : 255 - meta.shades[(look.stage || 1) - 1];
  const out0 = on || bare ? outside(px) : null, bg = bare ? null : bgs[on ? info(token).bg : 8];
  for (let i = 0; i < px.length; i++) {
    const q = px[i], o = i * 4; let c = [0, 0, 0], a = 255;
    if (q) c = on ? q.color : q.color.map((v) => Math.floor(v * keep / 255));
    else if (bare) a = out0[i] ? 0 : 255;
    else if (!on || out0[i]) c = [bg[i * 3], bg[i * 3 + 1], bg[i * 3 + 2]];
    out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = a;
  }
  return out;
}

export async function portrait(token, look = {}, { bare = false } = {}) {
  const k = `${token}|${look.activated ? 'a' : look.stage || 1}|${bare ? 1 : 0}`; let c = pictures.get(k);
  if (!c) { c = document.createElement('canvas'); c.width = c.height = CELL; c.getContext('2d').putImageData(new ImageData(await picture(token, look, { bare }), CELL, CELL), 0, 0); pictures.set(k, c); if (pictures.size > 160) pictures.delete(pictures.keys().next().value); }
  return c;                                                     // shared and cached: draw from it, do not draw on it
}

// the box around a seeker's own pixels, for cropping a portrait to it
export async function bounds(token) {
  const b = await cell(token); let x0 = CELL, y0 = CELL, x1 = -1, y1 = -1;
  for (let i = 0; i < b.length; i++) if (b[i]) { const x = i % CELL, y = (i / CELL) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
