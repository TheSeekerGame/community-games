// The ground of Underglass. Everywhere it is a level lid of clear ice on a deep sea, except where the sea has moved it: the lid is broken into plates, and each plate
// drifts its own way. Where two press together a ridge of turned blocks stands up. Where they part a crack lies open, with the real sea in it. Where they only
// rub, the old crack has healed white. Near a corner of three plates all of it dies away: there one can walk through, and round.
//   T.mark: how clear the ice is. 1 one looks through it, about 0.5 old blue ice, 0.1 to 0.3 snow and broken ice, 0 bare rock
import { biomeAt } from '../../planet/biomes.js';

const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
const SHELF = 20.5;                                           // how high the lid lies where it has been lifted. A cave wants its mouth 15 m over the sea, and from there its hall comes down to the water
export const LID = 4;                                          // height of the plain over the sea, before terrain.js flattens beaches: 1.6 m are left of it
//               push: below 0 plates press, above 0 they part. clear: how clear the ice is. tall: of ridges. dome: what share of the blue roofs, of all there could be
const HERE = { clear: { push: 0.02, clear: 1, tall: 1, dome: 0.26, wide: 1 }, ridges: { push: -0.75, clear: 0.42, tall: 1.15, dome: 0.3, wide: 0.8 }, open: { push: 1.25, clear: 0.9, tall: 0.7, dome: 0.1, wide: 3.4 }, roofs: { push: -0.35, clear: 0.55, tall: 0.8, dome: 1, wide: 0.7 } };

// ready: the numbers of this world, and room to work in. q: what plates() found: [0] m to the border, [1] m to the nearest corner, [2] how they move: below 0 together,
// above 0 apart, [3] a number of this plate 0..1, [4] 1 if this is the plate that lies on top
export function ready(T) { const P = T.land.own; return { q: new Float64Array(5), q2: new Float64Array(5), o: {}, plate: P.plate, drift: P.drift || 0, deep: P.deep }; }

// Cell noise like Noise.cell(), with the third centre too, and true distances. x y z in m, u: straight up
export function plates(N, L, x, y, z, ux, uy, uz, q) {
  x /= L; y /= L; z /= L; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), p = N.p, G = N.G, u = x - X, v = y - Y, w = z - Z, x0 = (u + 0.118) ** 2, x1 = (1.118 - u) ** 2, y0 = (v + 0.118) ** 2, y1 = (1.118 - v) ** 2, z0 = (w + 0.118) ** 2, z1 = (1.118 - w) ** 2;
  let f1 = 9, f2 = 9, f3 = 9, i1 = 0, i2 = 0, ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
  for (let i = 0; i < 3; i++) { const lx = i === 0 ? 0 : i === 1 ? x0 : x1; if (lx >= f3) continue; const a = X + (i === 2 ? 1 : -i), pa = p[a & 255];
    for (let j = 0; j < 3; j++) { const ly = lx + (j === 0 ? 0 : j === 1 ? y0 : y1); if (ly >= f3) continue; const b = Y + (j === 2 ? 1 : -j), pb = p[pa + (b & 255)];
      for (let k = 0; k < 3; k++) {
        if (ly + (k === 0 ? 0 : k === 1 ? z0 : z1) >= f3) continue; const c = Z + (k === 2 ? 1 : -k), h = p[pb + (c & 255)], dx = a + 0.12 + h / 335 - x, dy = b + 0.12 + p[h + 57] / 335 - y, dz = c + 0.12 + p[h + 131] / 335 - z, d = dx * dx + dy * dy + dz * dz;
        if (d < f1) { f3 = f2; f2 = f1; f1 = d; i2 = i1; i1 = p[h + 199]; bx = ax; by = ay; bz = az; ax = dx; ay = dy; az = dz; } else if (d < f2) { f3 = f2; f2 = d; i2 = p[h + 199]; bx = dx; by = dy; bz = dz; } else if (d < f3) f3 = d;
      } } }
  let mx = bx - ax, my = by - ay, mz = bz - az; const l = Math.sqrt(mx * mx + my * my + mz * mz) || 1; mx /= l; my /= l; mz /= l; const t = mx * ux + my * uy + mz * uz, s = Math.max(0.35, Math.sqrt(1 - t * t)); i1 *= 3; i2 *= 3;      // s: a border that leans is met later along the ground
  q[0] = (f2 - f1) / (2 * l * s) * L; q[1] = (f3 - f2) * 0.55 * L; q[2] = ((G[i2] - G[i1]) * mx + (G[i2 + 1] - G[i1 + 1]) * my + (G[i2 + 2] - G[i1 + 2]) * mz) / 1.6; q[3] = i1 / 768; q[4] = i1 > i2 ? 1 : 0; return q;
}

export function own(T, h, x, y, z, cut) {
  const Q = T.mine, N = T.N, M = T.M, q = Q.q, sea = T.sea, R = T.R, o = biomeAt(T, x, y, z, Q.o), A = HERE[o.bio] || HERE.clear, B = o.bio2 ? HERE[o.bio2] || A : A, k = o.edge * 0.5, mix = (a, b) => a + (b - a) * k;
  // the outlines of plates bend a little, and are ragged close by
  const w1 = N.n(x / 330, y / 330, z / 330) * 46, w2 = N.n(x / 330 + 7.3, y / 330, z / 330 - 4.1) * 46, w3 = cut < 24 ? M.n(x / 41, y / 41, z / 41) * 5 : 0, wx = x + w1 + w3, wy = y + w2 - w3, wz = z + w1 - w2 + w3; plates(N, Q.plate, wx, wy, wz, x / R, y / R, z / R, q);
  const q2 = Q.q2, D = q[0], free = S(8, 85, q[1]); let go = q[2] + mix(A.push, B.push) + Q.drift + 0.3 * M.n(x / 700, y / 700 + 3, z / 700), e = LID, land1 = 1, mark = mix(A.clear, B.clear), flat = 1; const slow = M.n(x / 430 + 9, y / 430, z / 430);
  const far = S(300, 70, cut); mark -= far * (0.4 * (q[3] < 0.22 ? 1 : 0) + 0.75 * S(0.12, 0.42, slow)) + 0.12 * (1 - far);      // some plates are older and milky, and snow lies in fields
  // the great seams, 10 to 18 km apart: along them the lid has always given way. They are the white net one sees from space, and the highest ridges stand on them
  plates(N, 15000, wx + w1 * 14, wy + w2 * 14, wz - w1 * 14, x / R, y / R, z / R, q2); const seam = q2[0], line = S(Math.max(190, cut * 1.15), Math.max(60, cut * 0.1), seam); go -= 0.9 * S(420, 160, seam); mark += (0.24 - mark) * line * 0.9;
  const dome = mix(A.dome, B.dome);
  if (dome > 0.02) {      // blue roofs: the lid has been lifted from below into long backs
    const c = T.c; N.cell((x + w1) / 230 + 3.3, (y + w2) / 230, (z + w3) / 230, c); const r = 0.42 + 0.2 * c[3] * c[3], d = c[0] / r; if (d < 1) { const t = 1 - d * d, up = Math.min(1, Math.max(0, (dome * 1.1 - c[2]) * 10)) * S(0, 0.16, c[1] - c[0]) * (SHELF * (1 - S(1 - 56 / (230 * r), 1, d)) + t * t * (2 + 5 * c[2])); e += up; mark -= 0.45 * S(2, 14, up); flat = 1 - 0.6 * S(1, 12, up); }
  }
  if (go < -0.18) {
    const H = (22 + 40 * S(0.18, 1.25, -go)) * S(0.18, 0.36, -go) * mix(A.tall, B.tall) * free * (0.82 + 0.3 * N.n(x / 170, y / 170 + 5, z / 170)), W = q[4] ? 114 : 74, shelf = Math.min(H * 0.85, SHELF);      // one plate has gone over the other: both lie lifted there, a shelf with a slope at its edge, wide on the one side and narrow on the other. The blocks stand on top
    if (D < W * 1.25 && H > 1) {
      const r = D / W, foot = 1 - S(0, 1, r), core = 1 - S(6, 32, D); let tone = 0, up = shelf * (1 - S(W - 52, W, D)) + (H - shelf) * (1 - S(0, 28, D)); flat = Math.min(flat, 1 - 0.75 * foot);
      if (core > 0.02 && cut < 26) { const c = T.c; N.cell((x + w3) / 19, y / 19 + 2.2, (z - w3) / 19, c); tone = c[2] - 0.5; const a = c[2] * 40, g = S(26, 9, cut) * core * Math.min(1, H / 24); up += g * S(0.02, 0.16, c[1] - c[0]) * (9 * c[2] - 2 + 9 * (c[3] * Math.cos(a) + c[4] * Math.sin(a) + c[5] * Math.cos(a * 1.7))) - 2.2 * g; }      // blocks, each turned its own way
      if (foot > 0.05 && cut < 4) { const c = T.c; N.cell(x / 6.3, y / 6.3 - 7.7, z / 6.3, c); const a = c[2] * 40; up += S(4, 1.8, cut) * Math.min(1, H / 20) * (0.25 + 0.75 * core) * S(0.05, 0.3, foot) * S(0.02, 0.2, c[1] - c[0]) * (1.8 * c[2] - 0.6 + 2.2 * (c[3] * Math.cos(a) + c[4] * Math.sin(a) + c[5] * Math.cos(a * 1.7))); }
      e += up; mark += (0.36 - 0.12 * core + 0.3 * tone * core - mark) * S(0, 0.35, foot) * Math.min(1, H / 12) * far;
    }
  } else if (go > 0.12) {
    const w = (8 + 22 * S(0.12, 0.7, go) * mix(A.wide, B.wide) * (0.85 + 0.3 * slow)) * S(0.12, 0.3, go) * free, wide = Math.max(w, Math.min(cut * 0.75, 34) * S(1, 6, w)), i = wide - D;      // far off, on a coarse mesh, it is a little wider, or it would fall apart into ponds
    if (e > LID) e = LID + (e - LID) * (1 - S(0.8, 2.4, wide) * S(-50, -2, i));      // a blue roof comes down to the water
    if (i > -9) mark += (0.66 - mark) * S(-9, -2, i) * far;
    if (i > 0 && wide > 2.4) { const t = i / 5, bed = -(Q.deep + 14 * N.n(x / 610, y / 610, z / 610 + 6)); e = t < 1 ? LID * (1 - t ** 1.3) : -1.1 * (i - 5); if (i > 9) e += (bed - e) * S(9, 18, i); if (cut > 60) e = LID + (e - LID) * S(120, 50, cut); flat = 1 - 0.5 * S(12, 24, i); }
  }
  if (cut < 9 && D < 3.4 && go > -0.5 && go < 0.5) mark += (0.3 - mark) * S(3.4, 1.2, D) * S(0.12, 0.05, go) * free;      // healed
  // here and there old land stands through the ice: rock, and the only heights
  const land = S(0.3, 0.85, T.o.mount); if (land > 0) { const up = land * Math.max(0, h - 70) * 0.75; if (up > 0.5) { const s = S(0.5, 30, up); e = e < LID ? e + (LID - e) * s : e; e += up; land1 = 1 - s; flat *= 1 - s; } }
  T.mark = (mark < 0.1 ? 0.1 : mark > 1 ? 1 : mark) * land1; T.flat = flat; if (e > 0) e += cut * cut / (2.5 * R);      // a coarse mesh cuts the corners of a round world: on this flat land the sea would stand over it
  return sea + e;
}
