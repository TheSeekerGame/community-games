// The skeleton of the universe, never shown: the whole numbers wound into a square spiral
// (1 at the centre, 2 to its right, turning anticlockwise), each lifted to a height of its
// square root. Primes are suns. The nth prime is the home sun of world n.
//
// There is no end to it. The first part is a list, made at the start (below LIM: D, PR). Further out nobody can say
// the how-manieth a prime is, so nothing is counted there: primes are found where they are needed (isPrime, sift, tile),
// and the worlds of a sun are numbers out of the gap just below it (chain). All exact up to SAFE.
import { seedOf, unit, mix32, hash2 } from './hash.js';

export const LIM = 1 << 24;          // numbers below this are placed
export const TOP = Math.sqrt(LIM);   // height of the last one: the open base of the pyramid
export const SAFE = Number.MAX_SAFE_INTEGER, DEEPEST = 9.4e7;      // the last number told from its neighbour; how far down that is
export let D = null;                 // D[n]: 0 if n divides; else 1 + D[place of n in the list of primes]
export let PR = null;                // the primes, in order
export let COUNT = 0;
let BP = null;

export function build() {
  if (D) return;
  // odd numbers only, half the memory and time
  const half = LIM >> 1, comp = new Uint8Array(half);          // comp[i]: is 2i+1 composite
  comp[0] = 1;
  for (let i = 3; i * i < LIM; i += 2) if (!comp[i >> 1]) for (let j = (i * i) >> 1; j < half; j += i) comp[j] = 1;
  let count = 1; for (let i = 1; i < half; i++) count += 1 - comp[i];
  D = new Uint8Array(LIM); PR = new Uint32Array(count); BP = new Uint32Array((LIM >> 10) + 1);
  let idx = 0;
  PR[idx++] = 2; D[2] = 1;
  for (let i = 1; i < half; i++) {
    const n = 2 * i + 1;
    if ((i & 511) === 0) BP[i >> 9] = idx;                     // primes below (i>>9)*1024
    if (comp[i]) continue;
    D[n] = 1 + D[idx + 1];
    PR[idx++] = n;
  }
  BP[LIM >> 10] = idx; COUNT = count;
}

export function lapOf(n) {                                     // which turn of the spiral; a root alone may be one off, far out
  const k = Math.ceil((Math.sqrt(n) - 1) / 2); return n <= (2 * k - 1) * (2 * k - 1) ? k - 1 : n > (2 * k + 1) * (2 * k + 1) ? k + 1 : k;
}
export function spiral(n) {
  if (n <= 1) return [0, 0];
  const k = lapOf(n), m = n - (2 * k - 1) * (2 * k - 1);
  if (m <= 2 * k) return [k, -k + m];
  if (m <= 4 * k) return [k - (m - 2 * k), k];
  if (m <= 6 * k) return [-k, k - (m - 4 * k)];
  return [-k + (m - 6 * k), -k];
}
export function numberAt(x, y) {                               // the inverse of spiral
  const k = Math.max(Math.abs(x), Math.abs(y));
  if (k === 0) return 1;
  const s = (2 * k - 1) * (2 * k - 1);
  if (x === k && y > -k) return s + y + k;
  if (y === k) return s + 2 * k + (k - x);
  if (x === -k) return s + 4 * k + (k - y);
  return s + 6 * k + (x + k);
}
// where a number stands in the lattice: x, y across, z down from the tip
export const place = (n) => { const q = spiral(n); return [q[0], q[1], Math.sqrt(n)]; };

// ---- past the list
const SMALL = [], few = []; for (let n = 2; n < 1000; n++) if (few.every((q) => n % q)) { SMALL.push(n); if (n < 32) few.push(n); }
// a * b mod n without big integers: the product and what rounding took from it. Exact for n below 2^51
function mulmod(a, b, n) {
  const p = a * b, q = Math.floor(p / n), h = q * n; let c = 134217729 * a; const ah = c - (c - a), al = a - ah; c = 134217729 * b; const bh = c - (c - b), bl = b - bh; c = 134217729 * q; const qh = c - (c - q), ql = q - qh; c = 134217729 * n; const nh = c - (c - n), nl = n - nh;
  let r = (p - h) + ((((ah * bh - p) + ah * bl + al * bh) + al * bl) - (((qh * nh - h) + qh * nl + ql * nh) + ql * nl)); while (r < 0) r += n; while (r >= n) r -= n; return r;
}
function strong(n, bases) {                                    // the sure test: no composite below the bound of its bases passes
  let s = 0, d = n - 1, hi = Math.floor(d / 4294967296), lo = d >>> 0; while (!(lo & 1)) { lo = ((lo >>> 1) | (hi << 31)) >>> 0; hi >>>= 1; s++; } d = hi * 4294967296 + lo;
  if (n < 2251799813685248) {
    const c = 134217729 * n, nh = c - (c - n), nl = n - nh, tight = n < 140737488355328, inv = 1 / n, top = hi ? 63 - Math.clz32(hi) : 31 - Math.clz32(lo);
    next: for (let i = 0; i < bases; i++) {
      const b = SMALL[i]; let x = b, k = top - 1, left = s;      // from the highest bit down: a square, and times the base where the bit is set; then the last squares
      for (;;) {
        if (k < 0) { if (left === s && x === 1) continue next; if (x === n - 1) continue next; if (--left <= 0) return false; }
        const p = x * x, q = Math.floor(p * inv), h = q * n, a = 134217729 * x, xh = a - (a - x), xl = x - xh, g = 134217729 * q, qh = g - (g - q), ql = q - qh; x = (p - h) + ((((xh * xh - p) + 2 * xh * xl) + xl * xl) - (((qh * nh - h) + qh * nl + ql * nh) + ql * nl)); while (x < 0) x += n; while (x >= n) x -= n;
        if (k >= 0) { if (k > 31 ? (hi >>> (k - 32)) & 1 : (lo >>> k) & 1) { if (tight) { x *= b; x -= Math.floor(x * inv) * n; if (x < 0) x += n; else if (x >= n) x -= n; } else x = mulmod(x, b, n); } k--; }
      }
    }
    return true;
  }
  const N = BigInt(n), M = N - 1n; next: for (let i = 0; i < bases; i++) { let x = 1n, b = BigInt(SMALL[i]), e = BigInt(d); while (e) { if (e & 1n) x = x * b % N; e >>= 1n; if (e) b = b * b % N; } if (x === 1n || x === M) continue; for (let r = 1; r < s; r++) { x = x * x % N; if (x === M) continue next; } return false; } return true;
}
const BASES = (n) => (n < 3215031751 ? 4 : n < 341550071728321 ? 7 : 12), sure = new Map();
function test(n) { if (!(n <= SAFE) || n % 1) return false; for (const q of SMALL) if (n % q === 0) return n === q; return n < 1e6 || strong(n, BASES(n)); }
const memo = (map, k, f) => { let v = map.get(k); if (v === undefined) { if (map.size > 4000) map.clear(); map.set(k, v = f(k)); } return v; };
export const isPrime = (n) => (n < LIM && D ? n > 1 && D[n] > 0 : memo(sure, n, test));
export const nextPrime = (n) => { do n++; while (n <= SAFE && !isPrime(n)); return n <= SAFE ? n : 0; };
export const prevPrime = (n) => { do n--; while (n > 1 && !isPrime(n)); return n; };
// How deep a sun is: in the list, how often its place is itself a prime. Past it the place is not known, only how
// likely each step is, so it is drawn by just that chance and the deep ones stay as rare as they are
export function depthPast(p) { let t = 1, m = p, h = seedOf(p) ^ 0x3d4d51cb; while (t < 11) { m /= Math.log(m) - 1; if (m < 9) break; h = mix32(h + 0x6d2b79f5); if (unit(h) * Math.log(m) >= 1) break; t++; } return t; }
export const tierOf = (n) => (n < LIM ? (n > 1 && D ? D[n] : 0) : isPrime(n) ? depthPast(n) : 0);
export function primeIndex(p) {                                // p is the primeIndex(p)-th prime
  let c = p >= 1024 ? BP[p >> 10] : 0;
  for (let n = p >= 1024 ? (p >> 10) << 10 : 0; n <= p; n++) if (D[n]) c++;
  return c;
}
// the home sun of world n, or 0. Past the list, a world is a number just below its sun
export function sunOf(n) {
  if (n < LIM) return n >= 1 && n <= COUNT ? PR[n - 1] : 0; if (!(n <= SAFE) || n % 1) return 0;
  let p = n; for (let i = 0; i < 11; i++) { p = nextPrime(p); if (!p) return 0; if (chain(p).indexOf(n, 1) > 0) return p; if (!isPrime(n)) return 0; } return 0;
}
export function chain(p) {                                     // p, its place, that number's place, ... to the first that divides
  if (p >= LIM) return memo(past, p, chainPast); const out = [p]; let n = p;
  while (isPrime(n)) { n = primeIndex(n); out.push(n); }
  return out;
}
// past the list: the nearest primes below it are its dark worlds, one number out of the gap below it the living one
const past = new Map();
function chainPast(p) {
  const t = tierOf(p), out = [p]; if (!t) return out; let q = p; for (let i = 1; i < t; i++) { q = prevPrime(q); if (q < LIM) break; out.push(q); }
  const lo = Math.max(LIM, prevPrime(p) + 1), h = mix32(seedOf(p) ^ 0x71f2ab19); out.push(lo < p ? lo + h % (p - lo) : p - 1); return out;
}
const parts = new Map();
function split(m) {                                            // a number with no factor below 1000, taken apart
  if (m === 1) return []; if (isPrime(m)) return [m]; const r = Math.round(Math.sqrt(m)); if (r * r === m) { const a = split(r); return [...a, ...a]; }
  const N = BigInt(m), gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; }, big = m >= 2251799813685248, mul = big ? (a, b) => Number(BigInt(a) * BigInt(b) % N) : (a, b) => mulmod(a, b, m);
  for (let c = 1; ; c++) { let x = 2, y = 2, d = 1; const f = (v) => { v = mul(v, v) + c; return v >= m ? v - m : v; }; while (d === 1) { let q = 1; const x0 = x, y0 = y; for (let i = 0; i < 64; i++) { x = f(x); y = f(f(y)); q = mul(q, Math.abs(x - y) || 1); if (x === y) break; } d = gcd(q, m); if (d === m || (d === 1 && x === y)) { x = x0; y = y0; do { x = f(x); y = f(f(y)); d = gcd(Math.abs(x - y), m); } while (d === 1); break; } } if (d !== m) return [...split(d), ...split(m / d)]; }
}
function factorPast(m) { const all = []; for (const q of SMALL) while (m % q === 0) { all.push(q); m /= q; } all.push(...split(m)); const out = []; for (const q of all.sort((a, b) => a - b)) if (out.length && out[out.length - 1][0] === q) out[out.length - 1][1]++; else out.push([q, 1]); return out; }
export function factor(m) {                                    // [[prime, exponent], ...] smallest first
  if (m >= LIM) return memo(parts, m, factorPast).map((x) => x.slice()); const out = [];
  for (let i = 0; i < COUNT; i++) {
    const q = PR[i]; if (q * q > m) break;
    let e = 0; while (m % q === 0) { e++; m /= q; }
    if (e) out.push([q, e]);
  }
  if (m > 1) out.push([m, 1]);
  return out;
}
// ---- tiles: squares of 64 x 64 places, seen from above, each worked out when somebody comes near. Only what is past
// the list is in them. sift(bx, by) -> { bx, by, n: the suns, t: how deep each is }; tile(bx, by) the same, kept for a while
export const TILE = 64;
const mark = new Uint8Array(TILE);
export function sift(bx, by) {
  const x0 = bx * TILE, y0 = by * TILE, n = [], lap = Math.max(Math.abs(x0), Math.abs(x0 + TILE - 1), Math.abs(y0), Math.abs(y0 + TILE - 1)); if ((2 * lap + 1) ** 2 >= LIM && lap < DEEPEST / 2) {
    const run = (a, len) => {                                  // numbers one after another: strike out what small primes divide, then test the rest
      if (len < 1 || a + len <= LIM) return; mark.fill(0, 0, len); for (const q of SMALL) { let i = a - Math.floor(a / q) * q; if (i < 0) i += q; i = i ? q - i : 0; for (; i < len; i += q) mark[i] = 1; }
      const B = BASES(a + len); for (let i = 0; i < len; i++) if (!mark[i] && a + i >= LIM && strong(a + i, B)) n.push(a + i);
    };
    for (let x = x0; x < x0 + TILE; x++) { const k = Math.abs(x), a = Math.max(y0, x > 0 ? 1 - k : -k), b = Math.min(y0 + TILE - 1, x > 0 ? k : k - 1); if (k && a <= b) run(numberAt(x, x > 0 ? a : b), b - a + 1); }              // the walls to either side: y runs on
    for (let y = y0; y < y0 + TILE; y++) { const k = Math.abs(y), a = Math.max(x0, y > 0 ? -k : 1 - k), b = Math.min(x0 + TILE - 1, y > 0 ? k - 1 : k); if (k && a <= b) run(numberAt(y > 0 ? b : a, y), b - a + 1); }              // the other two: x does
  }
  const N = Float64Array.from(n), t = new Uint8Array(n.length); for (let i = 0; i < n.length; i++) t[i] = depthPast(n[i]); return { bx, by, n: N, t };
}
const tiles = new Map(), nameTile = (bx, by) => (bx + 1048576) * 2097152 + by + 1048576;
export const tileHere = (bx, by) => tiles.get(nameTile(bx, by));
export function keepTile(T) { const k = nameTile(T.bx, T.by); if (tiles.size > 4200) { let c = 900; for (const o of tiles.keys()) { tiles.delete(o); if (!--c) break; } } tiles.delete(k); tiles.set(k, T); return T; }
export const tile = (bx, by) => tileHere(bx, by) || keepTile(sift(bx, by));
// suns within w grid columns of a lattice point, nearest first: [{ n, d, pos }]
export function sunsNear(px, py, pz, w, max = 64) {
  const cx = Math.round(px), cy = Math.round(py), out = [], put = (n, x, y) => { const z = Math.sqrt(n), d = Math.hypot(x - px, y - py, z - pz); if (d <= w) out.push({ n, d, pos: [x, y, z] }); };
  if (Math.min(Math.abs(cx), Math.abs(cy)) - w < 2049) for (let x = Math.max(-2048, cx - w); x <= Math.min(2048, cx + w); x++) for (let y = Math.max(-2048, cy - w); y <= Math.min(2048, cy + w); y++) { const n = numberAt(x, y); if (n < LIM && D[n]) put(n, x, y); }
  if (Math.max(Math.abs(cx), Math.abs(cy)) + w > 2046) for (let bx = Math.floor((cx - w) / TILE); bx <= Math.floor((cx + w) / TILE); bx++) for (let by = Math.floor((cy - w) / TILE); by <= Math.floor((cy + w) / TILE); by++) for (const n of tile(bx, by).n) { const q = spiral(n); put(n, q[0], q[1]); }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, max);
}

// ---- names: every number has one pronounceable name, and the name gives the number back, so a
// place can be told to a friend ("Savol Dek"). Two words below 2^26, three below 2^42, then four.
const ON = ['b', 'd', 'f', 'h', 'j', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'y', 'th'];
const VO = ['a', 'e', 'i', 'o'];
const CO = ['n', 'r', 'l', 's', 'm', 'th', 'k', 'd', 'v', 'x', 'sh', 'rn', 'st', 'ph', 't', 'g'];
const M26 = (1 << 26) - 1;
const scram = (v) => { v = (Math.imul(v, 0x2b5a4d5) & M26); v ^= v >>> 13; v = Math.imul(v, 0x1c8e9cd) & M26; v ^= v >>> 13; return v & M26; };
const inv26 = (a) => { let x = 1n; const A = BigInt(a >>> 0), M = 1n << 26n; for (let i = 0; i < 6; i++) x = (x * (2n - A * x % M + M)) % M; return Number((x + M) % M); };
const I1 = inv26(0x2b5a4d5), I2 = inv26(0x1c8e9cd);
const unmul = (v, k) => Number(BigInt(v) * BigInt(k) % (1n << 26n));
const unscram = (v) => { v ^= v >>> 13; v = unmul(v, I2); v ^= v >>> 13; return unmul(v, I1); };
const up = (a) => a[0].toUpperCase() + a.slice(1), long = (v) => up(ON[v & 15] + VO[(v >> 4) & 3] + ON[(v >> 6) & 15] + VO[(v >> 10) & 3] + CO[(v >> 12) & 15]), short = (v) => up(ON[v & 15] + VO[(v >> 4) & 3] + CO[(v >> 6) & 15]);
// a long number is stirred in two parts, each by the other, so that neighbours do not sound alike
const P16 = 65536, P26 = 1 << 26, HIGH = 2 ** 27, stir = (v, k, m) => hash2(v, k) & m;
export function nameOf(n) {
  if (n < P26) { const v = scram(n); return long(v & 65535) + ' ' + short(v >>> 16); }
  let lo = n % P26, hi = Math.floor(n / P26); const three = hi < P16, m = three ? 65535 : HIGH - 1; for (let i = 0; i < 3; i++) { hi = (hi ^ stir(lo, i * 2 + (three ? 1 : 9), m)) >>> 0; lo = (lo ^ stir(hi, i * 2 + (three ? 2 : 10), P26 - 1)) >>> 0; }
  const a = long(lo & 65535), b = short(lo >>> 16); return three ? `${a} ${long(hi)} ${b}` : `${a} ${long(hi & 65535)} ${long((hi >>> 16) & 1023 | (hi >>> 26) << 10)} ${b}`;
}
const [LONG, SHORT] = (() => { const alt = (l) => '(' + [...l].sort((x, y) => y.length - x.length).join('|') + ')'; return [alt(ON) + alt(VO) + alt(ON) + alt(VO) + alt(CO), alt(ON) + alt(VO) + alt(CO)]; })();
const RX = [0, 1, 2].map((i) => new RegExp('^' + LONG + ('\\s*' + LONG).repeat(i) + '\\s*' + SHORT + '$'));
export function numberFromName(s) {
  const text = String(s).toLowerCase().trim(); for (let i = 0; i < 3; i++) {
    const m = text.match(RX[i]); if (!m) continue; const L = (o) => ON.indexOf(m[o]) | VO.indexOf(m[o + 1]) << 4 | ON.indexOf(m[o + 2]) << 6 | VO.indexOf(m[o + 3]) << 10 | CO.indexOf(m[o + 4]) << 12, o = 6 + i * 5; let lo = (L(1) | (ON.indexOf(m[o]) | VO.indexOf(m[o + 1]) << 4 | CO.indexOf(m[o + 2]) << 6) << 16) >>> 0;
    if (!i) return unscram(lo); const three = i === 1; let hi = L(6); if (!three) { const c = L(11); if (c > 2047) continue; hi = (hi + (c & 1023) * P16 + (c >> 10) * P26) >>> 0; } const M = three ? 65535 : HIGH - 1;
    for (let r = 2; r >= 0; r--) { lo = (lo ^ stir(hi, r * 2 + (three ? 2 : 10), P26 - 1)) >>> 0; hi = (hi ^ stir(lo, r * 2 + (three ? 1 : 9), M)) >>> 0; } const n = hi * P26 + lo; if (n <= SAFE && nameOf(n).toLowerCase().replace(/\s/g, '') === text.replace(/\s/g, '')) return n;
  }
  return 0;
}
