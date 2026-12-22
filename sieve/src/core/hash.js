// Deterministic randomness. Everything in the Sieve grows from numbers through here.
// No Math.random() in anything that shapes a world, a being or a thing.

export function mix32(h) {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
export const hash2 = (a, b) => mix32(Math.imul(a | 0, 0x9e3779b1) ^ mix32((b | 0) + 0x7f4a7c15));
export const hash3 = (a, b, c) => hash2(hash2(a, b), c);
export const hash4 = (a, b, c, d) => hash2(hash3(a, b, c), d);
// A number of any size as 32 bits to grow things from: itself while it fits, both its halves folded together when
// it does not. The last four bits stay as they are, for a number's nature is in them.
export const seedOf = (n) => (n < 4294967296 ? n >>> 0 : ((mix32((n % 4294967296) ^ mix32(Math.floor(n / 4294967296) + 0x3c6ef372)) & ~15) | (n % 16)) >>> 0);
export const unit = (h) => (h >>> 0) / 4294967296;          // uint32 -> [0,1)
export function hashStr(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return mix32(h);
}

// A small fast generator (sfc32). new Rng(seed) or new Rng(seed, 'tag') for an
// independent stream; rng.fork('tag') for a child that does not disturb this one.
export class Rng {
  constructor(seed, tag = '') {
    const t = tag ? hashStr(String(tag)) : 0x9e3779b9;
    this.seed = seed >>> 0;
    this.a = mix32(this.seed ^ t); this.b = mix32(this.a + 0x6d2b79f5); this.c = mix32(this.b ^ 0x5bd1e995); this.d = 1;
    for (let i = 0; i < 8; i++) this.u32();
  }
  u32() {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return t >>> 0;
  }
  next() { return this.u32() / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }   // inclusive
  chance(p) { return this.next() < p; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  gauss() { return (this.next() + this.next() + this.next() + this.next() - 2) * 1.2; }   // ~N(0, .7), bounded
  weighted(weights) {                                         // index drawn by weight
    let s = 0; for (const w of weights) s += w;
    let r = this.next() * s;
    for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i; }
    return weights.length - 1;
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }
  fork(tag) { return new Rng(this.seed, tag); }
}
