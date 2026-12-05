// A small PNG decoder (8 bits per channel, not interlaced) and a smaller writer, which run in
// the browser and in Node alike. It never touches a canvas: browsers that guard against fingerprinting hand back
// slightly changed pixels from a canvas, and the font is cut out by exact colours.
// Unpacking is left to the caller: pngHead(bytes) → unpack head.idat (zlib) → pngPixels(head, raw).
const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };      // colour type → bytes per pixel

// Reads the chunks of a PNG file: { w, h, type, plte, trns, idat }. idat is still packed.
export function pngHead(bytes) {
  if (bytes.length < 8 || SIGNATURE.some((v, i) => bytes[i] !== v)) throw new Error('not a PNG file');
  const u32 = (p) => ((bytes[p] << 24) | (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3]) >>> 0;
  const head = { w: 0, h: 0, type: 6, plte: null, trns: null, idat: null }, parts = [];
  let size = 0;
  for (let p = 8; p + 12 <= bytes.length;) {
    const len = u32(p), tag = String.fromCharCode(bytes[p + 4], bytes[p + 5], bytes[p + 6], bytes[p + 7]);
    const d = bytes.subarray(p + 8, p + 8 + len);
    if (tag === 'IHDR') {
      head.w = u32(p + 8); head.h = u32(p + 12); head.type = d[9];
      if (d[8] !== 8 || d[12] !== 0 || !(head.type in CHANNELS)) throw new Error('only 8-bit PNG without interlacing is supported');
    } else if (tag === 'PLTE') head.plte = d;
    else if (tag === 'tRNS') head.trns = d;
    else if (tag === 'IDAT') { parts.push(d); size += len; }
    p += 12 + len;
  }
  head.idat = new Uint8Array(size);
  let at = 0;
  for (const d of parts) { head.idat.set(d, at); at += d.length; }
  return head;
}

// Undoes the row filters of the unpacked data and returns { w, h, rgba }.
export function pngPixels(head, raw) {
  const { w, h, type, plte, trns } = head, ch = CHANNELS[type], stride = w * ch;
  if (raw.length < h * (stride + 1)) throw new Error('the PNG data is cut short');
  const px = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)], o = y * stride;
    for (let x = 0; x < stride; x++) {
      const left = x >= ch ? px[o + x - ch] : 0, up = y ? px[o - stride + x] : 0, diag = x >= ch && y ? px[o - stride + x - ch] : 0;
      let v = raw[y * (stride + 1) + 1 + x];
      if (filter === 1) v += left;
      else if (filter === 2) v += up;
      else if (filter === 3) v += (left + up) >> 1;
      else if (filter === 4) {
        const q = left + up - diag, pa = Math.abs(q - left), pb = Math.abs(q - up), pc = Math.abs(q - diag);
        v += pa <= pb && pa <= pc ? left : pb <= pc ? up : diag;
      }
      px[o + x] = v & 255;
    }
  }
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    let r, g, b, a = 255;
    if (type === 6) { r = px[i * 4]; g = px[i * 4 + 1]; b = px[i * 4 + 2]; a = px[i * 4 + 3]; }
    else if (type === 2) { r = px[i * 3]; g = px[i * 3 + 1]; b = px[i * 3 + 2]; }
    else if (type === 3) { const k = px[i]; r = plte[k * 3]; g = plte[k * 3 + 1]; b = plte[k * 3 + 2]; a = trns && k < trns.length ? trns[k] : 255; }
    else if (type === 4) { r = g = b = px[i * 2]; a = px[i * 2 + 1]; }
    else { r = g = b = px[i]; }
    rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = a;
  }
  return { w, h, rgba };
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

// Writes a PNG file: RGB, 8 bits per channel, every row filtered against the one above it (in
// a picture drawn larger than it is, most rows repeat the one above and become empty). rgba:
// four bytes per pixel, the fourth is left out. Packing is left to the caller, as unpacking is:
// pack(bytes) gives the zlib stream of them. Returns the bytes of the file.
export async function pngFile(w, h, rgba, pack) {
  const stride = w * 3, raw = new Uint8Array(h * (stride + 1));
  for (let y = 0; y < h; y++) {
    const o = y * (stride + 1);
    raw[o] = y ? 2 : 0;
    for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
      const i = (y * w + x) * 4 + c;
      raw[o + 1 + x * 3 + c] = (rgba[i] - (y ? rgba[i - w * 4] : 0)) & 255;
    }
  }
  const idat = await pack(raw), head = new Uint8Array(13), parts = [['IHDR', head], ['IDAT', idat], ['IEND', new Uint8Array(0)]];
  const put = (to, p, n) => { to[p] = n >>> 24; to[p + 1] = (n >>> 16) & 255; to[p + 2] = (n >>> 8) & 255; to[p + 3] = n & 255; };
  put(head, 0, w); put(head, 4, h); head[8] = 8; head[9] = 2;
  const out = new Uint8Array(8 + parts.reduce((n, [, d]) => n + 12 + d.length, 0));
  out.set(SIGNATURE);
  let p = 8;
  for (const [tag, d] of parts) {
    put(out, p, d.length);
    for (let i = 0; i < 4; i++) out[p + 4 + i] = tag.charCodeAt(i);
    out.set(d, p + 8);
    let c = 0xFFFFFFFF;
    for (let i = p + 4; i < p + 8 + d.length; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
    put(out, p + 8 + d.length, (c ^ 0xFFFFFFFF) >>> 0);
    p += 12 + d.length;
  }
  return out;
}
