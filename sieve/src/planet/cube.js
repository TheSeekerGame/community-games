// The sphere as six square faces, each a quadtree. (face, u, v) with u, v in -1..1 -> unit direction.
const Q = Math.PI / 4;
export function dirOf(face, u, v, out) {
  const a = Math.tan(u * Q), b = Math.tan(v * Q), l = 1 / Math.sqrt(1 + a * a + b * b);
  switch (face) { case 0: out[0] = l; out[1] = b * l; out[2] = -a * l; break; case 1: out[0] = -l; out[1] = b * l; out[2] = a * l; break; case 2: out[0] = a * l; out[1] = l; out[2] = -b * l; break; case 3: out[0] = a * l; out[1] = -l; out[2] = b * l; break; case 4: out[0] = a * l; out[1] = b * l; out[2] = l; break; default: out[0] = -a * l; out[1] = b * l; out[2] = -l; }
  return out;
}
export function faceOf(d, out) {                               // unit direction -> [face, u, v]
  const x = Math.abs(d[0]), y = Math.abs(d[1]), z = Math.abs(d[2]); let f, a, b;
  if (x >= y && x >= z) { f = d[0] > 0 ? 0 : 1; a = (d[0] > 0 ? -d[2] : d[2]) / x; b = d[1] / x; } else if (y >= z) { f = d[1] > 0 ? 2 : 3; a = d[0] / y; b = (d[1] > 0 ? -d[2] : d[2]) / y; } else { f = d[2] > 0 ? 4 : 5; a = (d[2] > 0 ? d[0] : -d[0]) / z; b = d[1] / z; }
  out[0] = f; out[1] = Math.atan(a) / Q; out[2] = Math.atan(b) / Q; return out;
}
export const keyOf = (f, l, x, y) => ((f * 32 + l) * 65536 + x) * 65536 + y;          // one number per node
