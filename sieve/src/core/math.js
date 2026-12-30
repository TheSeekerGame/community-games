// Small vector maths on plain arrays / typed arrays, in doubles, for places where THREE's
// objects would be overkill or where float32 is not enough (positions in a system).
//
//   sums         clamp sat lerp smooth damp swell TAU      times(n, f) circle(n, f) a list of n
//   new vectors  add sub mul mad mad2 mix3 cross norm      polar(a, r, y) bearing(p, e, f, a, d) tangent rotateAbout
//   numbers      dot len dist dist2
//   into o       copyTo addTo subTo mulTo divTo madTo lerpTo      nothing new is made, for what runs every frame; o may be one of the others
//   between      bilerp(h, k, row, a, b) in a grid of numbers
// Everybody adds and multiplies in the order written here: another order moves the last bit, and with it a tree.
// In the hottest loops (a skeleton, a mesh, the ground) sums stay written out: a helper that sees arrays, typed arrays and objects in turn is slow.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);     // framerate-independent approach
export const swell = (u) => Math.sin(Math.PI * clamp(u, 0, 1));                 // from nothing to full in the middle and back
export const TAU = Math.PI * 2;
export const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));       // [f(0), f(1), ..]
export const circle = (n, f, half = 0) => times(n, (i) => f((i + half) / n * TAU, i));           // what f gives at n angles on the way round; half = 0.5: from half a step on

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const mad2 = (a, b, k, c, l) => [a[0] + b[0] * k + c[0] * l, a[1] + b[1] * k + c[1] * l, a[2] + b[2] * k + c[2] * l];
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];      // straight, for places. Colours: core/color.js mix
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export const copyTo = (o, a) => { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; };
export const addTo = (o, a, b) => { o[0] = a[0] + b[0]; o[1] = a[1] + b[1]; o[2] = a[2] + b[2]; return o; };
export const subTo = (o, a, b) => { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; return o; };
export const mulTo = (o, a, k) => { o[0] = a[0] * k; o[1] = a[1] * k; o[2] = a[2] * k; return o; };
export const divTo = (o, a, k) => { o[0] = a[0] / k; o[1] = a[1] / k; o[2] = a[2] / k; return o; };                  // not the same bits as times 1 / k
export const madTo = (o, a, b, k) => { o[0] = a[0] + b[0] * k; o[1] = a[1] + b[1] * k; o[2] = a[2] + b[2] * k; return o; };
export const lerpTo = (o, a, b, t) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; };

export const polar = (a, r = 1, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];     // round the y axis: a = 0 is +z, a quarter on is +x
export const bearing = (p, e, f, a, d) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] + (e[0] * c + f[0] * s) * d, p[1] + (e[1] * c + f[1] * s) * d, p[2] + (e[2] * c + f[2] * s) * d]; };   // d away from p in the plane of e and f, turned a from e toward f
export function tangent(n) { return norm(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)); }   // some unit vector across n
export function rotateAbout(v, k, a) {                         // v turned by a radians about unit k
  const c = Math.cos(a), s = Math.sin(a), d = dot(k, v) * (1 - c), x = cross(k, v);
  return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d];
}
export const bilerp = (h, k, row, a, b) => (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + row] * (1 - a) + h[k + row + 1] * a) * b;   // from corner k of a grid, a along the row and b across to the next
