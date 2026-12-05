// Sine, cosine and length for the simulation, from nothing but + − × ÷ and the square root.
// Every engine rounds those the same way (IEEE 754), so a run that is played again from its
// inputs comes out the same in every browser, bit for bit. Math.sin, Math.cos and Math.hypot
// do not promise that: their last digit differs between engines (measured on 2026-11-29).
// Whatever decides a run (sim.js, gen.js, geom.js, stages.js) takes these, never Math's own.

const TAU = 6.283185307179586, TAU_REST = 2.4492935982947064e-16;      // 2 pi in two parts: the double, and what it leaves out
const PI = 3.141592653589793, HALF = 1.5707963267948966;
// The series of the sine up to x^23: on a quarter turn its rest is below 2e-18.
const C3 = -1 / 6, C5 = 1 / 120, C7 = -1 / 5040, C9 = 1 / 362880, C11 = -1 / 39916800, C13 = 1 / 6227020800;
const C15 = -1 / 1307674368000, C17 = 1 / 355687428096000, C19 = -1 / 121645100408832000;
const C21 = 1 / 51090942171709440000, C23 = -1 / 25852016738884976640000;

// The series on a quarter turn to either side.
function series(x) {
  const s = x * x;
  return x + x * s * (C3 + s * (C5 + s * (C7 + s * (C9 + s * (C11 + s * (C13 + s * (C15 + s * (C17 + s * (C19 + s * (C21 + s * C23))))))))));
}

// Into −pi .. pi.
function turn(x) {
  const k = Math.round(x / TAU);
  return x - k * TAU - k * TAU_REST;
}

export function sin(x) {
  x = turn(x);
  return series(x > HALF ? PI - x : x < -HALF ? -PI - x : x);
}

// From the sine of half the angle: an angle of nothing has a cosine of exactly 1.
export function cos(x) {
  const h = series(turn(x) / 2);
  return 1 - 2 * h * h;
}

export function hypot(x, y) { return Math.sqrt(x * x + y * y); }
