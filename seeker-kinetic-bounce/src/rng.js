// mulberry32 with its state in a plain object, so a run can be copied and replayed exactly.
export function makeRng(seed) { return { s: seed >>> 0 }; }

export function rand(r) {
  r.s = (r.s + 0x6D2B79F5) >>> 0;
  let t = r.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function range(r, a, b) { return a + rand(r) * (b - a); }
export function pick(r, list) { return list[Math.floor(rand(r) * list.length)]; }
export function chance(r, p) { return rand(r) < p; }
