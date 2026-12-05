// Cutting the sprite sheets and the bitmap font out of decoded images { w, h, rgba }.
// Everything except loadImages() is pure; all of it runs in Node as well.
import { pngHead, pngPixels } from '../png.js';
import { rgb } from './fb.js';

const isMagenta = (r, g, b, a) => a > 0 && r === 255 && g === 0 && b === 255;

// A piece of an image as a sprite { w, h, px: Uint32Array } (0 = transparent).
// Magenta in the sheets of The Seeker is a collision mask, not art, and is dropped.
export function cut(img, x0, y0, w, h) {
  const px = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y0 + y) * img.w + x0 + x) * 4;
    const r = img.rgba[i], g = img.rgba[i + 1], b = img.rgba[i + 2], a = img.rgba[i + 3];
    if (a < 128 || isMagenta(r, g, b, a)) continue;
    px[y * w + x] = (0xFF000000 | (b << 16) | (g << 8) | r) >>> 0;
  }
  return { w, h, px };
}

// All cells of a sheet, row by row. crop = [x, y, w, h] inside each cell.
export function sliceSheet(img, cw, ch, crop = [0, 0, cw, ch]) {
  const out = [];
  for (let y = 0; y + ch <= img.h; y += ch) for (let x = 0; x + cw <= img.w; x += cw) out.push(cut(img, x + crop[0], y + crop[1], crop[2], crop[3]));
  return out;
}

// PixelFont2: full magenta rows separate the bands, magenta columns separate the cells of a
// band. Cells differ in width. firstCodes gives the character code of the first cell per band.
// A glyph is { w, h, px: Uint8Array } with 1 = glyph (white in the file), 2 = drop shadow
// (dark), 3 = soft pixel (grey: rounded corners, the dot in the zero), 0 = empty.
export function parseFont(img, firstCodes = [32, 65, 96]) {
  const at = (x, y) => { const i = (y * img.w + x) * 4; return [img.rgba[i], img.rgba[i + 1], img.rgba[i + 2], img.rgba[i + 3]]; };
  const magenta = (x, y) => isMagenta(...at(x, y));
  const lines = [];
  for (let y = 0; y < img.h; y++) {
    let all = true;
    for (let x = 0; x < img.w && all; x++) all = magenta(x, y);
    if (all) lines.push(y);
  }
  const glyphs = new Map();
  let h = 0;
  for (let band = 0; band + 1 < lines.length && band < firstCodes.length; band++) {
    const y0 = lines[band] + 1, gh = lines[band + 1] - y0;
    h = Math.max(h, gh);
    let code = firstCodes[band], last = -1;
    for (let x = 0; x <= img.w; x++) {
      if (x < img.w && !magenta(x, y0)) continue;
      const gw = x - last - 1;
      if (gw > 0) {
        const px = new Uint8Array(gw * gh);
        for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
          const [r, g, b, a] = at(last + 1 + i, y0 + j);
          if (a >= 128) px[j * gw + i] = r + g + b > 600 ? 1 : r + g + b > 300 ? 3 : 2;
        }
        glyphs.set(code++, { w: gw, h: gh, px });
      }
      last = x;
    }
  }
  return { h, glyphs };
}

// Where each sheet is and which part of its cells holds the figure (measured on the originals).
export const SHEETS = {
  idle: { file: 'assets/seeker/IdleSheet__r2c12__96x96.png', cell: [96, 96], crop: [40, 40, 16, 16] },
  roll: { file: 'assets/seeker/Roll__r1c4__48x48.png', cell: [48, 48], crop: [17, 17, 16, 16] },
  fall: { file: 'assets/seeker/FallSheet__r2c6__48x48.png', cell: [48, 48], crop: [16, 15, 16, 16] },
  death: { file: 'assets/seeker/DeathSheet__r1c7__48x48.png', cell: [48, 48], crop: [13, 15, 20, 16] },
  // Creatures of The Seeker. left: the figure faces left in its sheet. swap: colours replaced
  // while cutting: what costs a heart has eyes of red embers (render/creatures.js, HURT).
  // edge: a lit upper edge, as the blocks have one; without it the dark bat is lost in the caves.
  bat: { file: 'assets/creatures/Fly__r1c5__36x36.png', cell: [36, 36], crop: [8, 12, 22, 11], edge: '#4F5D73', swap: { '#97ACB0': '#FF4632', '#C2C9C9': '#FF4632' } },
  batlet: { file: 'assets/creatures/FlySmall__r1c5__36x36.png', cell: [36, 36], crop: [14, 16, 9, 5], edge: '#5B6B82', swap: { '#97ACB0': '#FF4632' } },      // the small one of a swarm
  spider: { file: 'assets/creatures/SpiderIdle__r1c6__48x48.png', cell: [48, 48], crop: [17, 24, 15, 9] },
  voidBody: { file: 'assets/creatures/VoidBody__r1c1__48x48.png', cell: [48, 48], crop: [17, 18, 14, 13], swap: { '#151515': '#3A2E52' } },      // its swirl, lighter: it is seen in the dark
  voidFace: { file: 'assets/creatures/VoidFace__r1c1__48x48.png', cell: [48, 48], crop: [16, 16, 16, 16] },
  observer: { file: 'assets/creatures/ObserverFly__r1c4__64x64.png', cell: [64, 64], crop: [14, 13, 37, 38], left: true },
  opiPrepare: { file: 'assets/creatures/OpiPrepare__r1c5__84x84.png', cell: [84, 84], crop: [26, 28, 30, 33] },      // it stands in its sheet; in the game it grows out of a wall
  opiInhale: { file: 'assets/creatures/OpiInhale__r1c29__84x84.png', cell: [84, 84], crop: [9, 28, 47, 33] },
  // the squid of the fog in its four moves: its mark burns red, its dark body is lifted a little and has a lit edge
  squidIdle: { file: 'assets/creatures/SquidIdle__r1c18__32x32.png', cell: [32, 32], crop: [9, 14, 14, 8], swap: { '#644263': '#FF4632', '#171B1F': '#3A3048', '#000000': '#120E1A' }, edge: '#A794BE' },
  squidJump: { file: 'assets/creatures/SquidJump__r1c5__32x32.png', cell: [32, 32], crop: [10, 13, 12, 12], swap: { '#644263': '#FF4632', '#171B1F': '#3A3048', '#000000': '#120E1A' }, edge: '#A794BE' },
  squidAir: { file: 'assets/creatures/SquidAirJump__r1c5__32x32.png', cell: [32, 32], crop: [8, 13, 16, 12], swap: { '#644263': '#FF4632', '#171B1F': '#3A3048', '#000000': '#120E1A' }, edge: '#A794BE' },
  squidFall: { file: 'assets/creatures/SquidFall__r1c5__32x32.png', cell: [32, 32], crop: [7, 14, 18, 7], swap: { '#644263': '#FF4632', '#171B1F': '#3A3048', '#000000': '#120E1A' }, edge: '#A794BE' },
};
export const FONT_FILE = 'assets/font/PixelFont2.png';

export function buildArt(images) {
  const art = { font: parseFont(images.font) };
  for (const k in SHEETS) {
    art[k] = sliceSheet(images[k], SHEETS[k].cell[0], SHEETS[k].cell[1], SHEETS[k].crop);
    if (SHEETS[k].swap) recolor(art[k], SHEETS[k].swap);
    if (SHEETS[k].edge) lightEdge(art[k], SHEETS[k].edge);
  }
  for (const k of FIGURE) art[k] = edge(art[k]);      // the seeker: seen on the bright surface as in the dark
  return art;
}

// The sheets of the seeker himself.
export const FIGURE = ['idle', 'roll', 'fall', 'death'];
// A dark line around a figure and light on its upper edge. The sprites returned are one pixel
// larger on every side; those given are left as they are. Every pixel with nothing above it is
// mixed halfway towards rim.
export function edge(sprites, rim = '#F6EBC6', dark = '#08080E') {
  const R = rgb(rim), D = rgb(dark);
  const lit = (v) => { let out = 0xFF000000; for (const s of [0, 8, 16]) out |= Math.round((((v >>> s) & 255) * 0.45 + ((R >>> s) & 255) * 0.55)) << s; return out >>> 0; };
  return sprites.map((sp) => {
    const w = sp.w + 2, h = sp.h + 2, px = new Uint32Array(w * h), at = (i, j) => (i < 0 || j < 0 || i >= sp.w || j >= sp.h ? 0 : sp.px[j * sp.w + i]);
    for (let j = -1; j <= sp.h; j++) for (let i = -1; i <= sp.w; i++) {
      const v = at(i, j);
      if (v) px[(j + 1) * w + i + 1] = at(i, j - 1) ? v : lit(v);
      else if (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1)) px[(j + 1) * w + i + 1] = D;
    }
    return { w, h, px };
  });
}

// Replaces exact colours in sprites. swap is { '#FROM': '#TO' }.
export function recolor(sprites, swap) {
  const map = new Map(Object.entries(swap).map(([from, to]) => [rgb(from), rgb(to)]));
  for (const sp of sprites) {
    for (let i = 0; i < sp.px.length; i++) {
      const to = map.get(sp.px[i]);
      if (to !== undefined) sp.px[i] = to;
    }
  }
}

// A lit upper edge: every pixel with nothing above it takes the colour, unless it is lighter already.
export function lightEdge(sprites, hex) {
  const c = rgb(hex), light = (v) => (v & 255) + ((v >> 8) & 255) + ((v >> 16) & 255);
  for (const sp of sprites) {
    const src = sp.px.slice();
    for (let i = 0; i < src.length; i++) {
      if (src[i] && (i < sp.w || !src[i - sp.w]) && light(src[i]) < light(c)) sp.px[i] = c;
    }
  }
}

// Frame choice as in the .anim.toml of each sheet; f counts animation frames (8 ticks each)
// since the state began. Returned values index the arrays of buildArt().
export function idleFrame(f) { return f < 2 ? 12 + f : 14 + (f - 2) % 10; }   // 13, 14 (crouched), then loop 15–24
export function rollFrame(f) { return f % 4; }                                // loop 1–4
export function fallFrame(f) { return f < 2 ? f : 2 + (f - 2) % 4; }          // 1, 2, then loop 3–6
export function deathFrame(f) { return Math.min(6, f); }                      // 1–7, then hold

// Unpacks zlib data with the decompression every current browser (and Node) brings along.
async function inflate(bytes) {
  if (typeof DecompressionStream !== 'function') throw new Error('This browser is too old for the game: it cannot unpack the images');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Loads and decodes all images. The pixels never pass through a canvas (see png.js).
// get(url) answers like fetch. Rejects with a short message if an image is missing.
export async function loadImages(base = '', get = (url) => fetch(url)) {
  const one = async (file) => {
    let res = null;
    try { res = await get(base + file); } catch { /* reported below */ }
    if (!res || !res.ok) throw new Error(`Could not load ${file}`);
    const head = pngHead(new Uint8Array(await res.arrayBuffer()));
    return pngPixels(head, await inflate(head.idat));
  };
  const images = { font: await one(FONT_FILE) };
  for (const k in SHEETS) images[k] = await one(SHEETS[k].file);
  return images;
}
