// The larger things one can make: what one rides, and what is put on the ship. Read by tool-model.js, which says how to use them.
//   bike     +z forward, y = 0 is where it nearly touches the ground: about 2.5 m long, its seat at SEAT
//   scooter  +z forward, its middle at the origin, held by two grips at the sides
//   drive    a ring one meter in radius that goes round the light at the stern; its axis is z, the light leaves toward -z
//   jets     one nozzle; it stands on the skin at y = 0 and blows toward -y through its own foot      hold   one pod, along z, its back on the skin at y = 0
import { INK, mix } from '../core/color.js';
import { lerp, TAU } from '../core/math.js';

export const SEAT = [0, 0.66, -0.28];
// a skin through cross-sections along z: [z, y of the middle, half width, up, down], rounded
function hull(m, L, S, o = {}, n = 12) {
  const rows = L.map(([z, y, w, a, b]) => Array.from({ length: n }, (_, i) => { const q = i / n * TAU, c = Math.cos(q), s = Math.sin(q), r = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.8); return [-r(c) * w, y + r(s) * (s > 0 ? a : b), z]; }));
  m.paint(S.c, { gloss: S.gloss }).grid(rows, { wrap: true, color: (u, v) => mix(mix(S.dark, S.c, 0.5 + 0.5 * Math.sin(u * TAU)), S.pale, u > 0.12 && u < 0.38 ? 0.35 : 0), mat: () => ({ gloss: Math.max(0.35, S.gloss), glow: S.lit ? 0.12 : 0 }), ...o });
}
const both = (f) => { for (const s of [-1, 1]) f(s); };
const zpod = (m, x, y, z, rot, f) => { m.push().translate(x, y, z).rotateX(rot); f(); m.pop(); };
export function bigs({ stuff, ring }) {
  const ink = INK.hull2;
  return {
    bike(m, g, r, part) {
      const F = stuff(part('frame'), INK.hull4), E = stuff(part('engine'), INK.core), C = stuff(part('seat'), INK.goldDeep), nose = r.range(1.18, 1.42), low = r.range(0.4, 0.46), fin = r.range(0.16, 0.34), wide = r.range(0.36, 0.44), met = { gloss: 0.6 };
      hull(m, [[-1.12, 0.62, 0.015, 0.015, 0.02], [-0.98, 0.56, 0.11, 0.06, 0.1], [-0.6, 0.48, 0.17, 0.1, 0.16], [-0.15, low, 0.15, 0.11, 0.17], [0.25, 0.5, 0.17, 0.19, 0.21], [0.6, 0.52, 0.15, 0.17, 0.17], [0.95, 0.46, 0.09, 0.09, 0.09], [nose, 0.4, 0.008, 0.008, 0.008]], F);
      hull(m, [[-0.86, 0.68, 0.03, 0.02, 0.03], [-0.72, 0.655, 0.13, 0.055, 0.07], [-0.4, 0.6, 0.15, 0.05, 0.07], [-0.02, 0.6, 0.12, 0.05, 0.08], [0.12, 0.66, 0.05, 0.03, 0.06]], C);      // the seat
      both((s) => {
        // the engine: a turbine on either side of the tail, and what burns in it
        zpod(m, s * 0.27, 0.42, -0.62, -Math.PI / 2, () => { m.paint(E.lit ? E.body || (E.body = Object.assign([...ink], E.up ? { of: E } : {})) : E.c, met).lathe([[0.05, -0.36], [0.1, -0.34], [0.13, -0.1], [0.125, 0.16], [0.1, 0.24], [0.075, 0.2]], { sides: 12, color: (u, v) => mix(E.dark, E.c, 0.4 + 0.6 * Math.abs(Math.sin(u * TAU * 3))) }); m.paint(E.glow, { glow: 2.4 }).lathe([[0.078, 0.2], [0.04, 0.17], [0, 0.16]], { sides: 12 }); m.paint(E.glow, { glow: 1.4 }).lathe([[0.131, -0.02], [0.137, 0], [0.131, 0.02]], { sides: 12 }); });
        m.paint(ink, met).tube([[s * 0.12, 0.46, -0.5], [s * 0.24, 0.43, -0.56]], 0.035, { sides: 6 });
        // what it floats on: a blade before and one behind, a line of light under each
        for (const [z0, z1, y] of [[0.5, 1.02, 0.13], [-0.35, -0.98, 0.17]]) { const d = Math.sign(z1 - z0); m.paint(F.c, met).tube([[s * 0.1, 0.44, z0], [s * wide * 0.8, 0.3, lerp(z0, z1, 0.45)], [s * wide, y + 0.03, z1]], [0.045, 0.04, 0.03], { sides: 6, color: (u, v) => mix(F.dark, F.c, v) }); m.paint(F.dark, met).tube([[s * wide, y, z1 - 0.3], [s * wide, y + 0.012, z1], [s * wide * 0.97, y + 0.05, z1 + d * 0.22]], [0.02, 0.05, 0.012], { sides: 6 }); m.paint(E.glow, { glow: 2 }).tube([[s * wide, y - 0.04, z1 - 0.2], [s * wide, y - 0.036, z1 + 0.1]], 0.012, { sides: 4 }); }
        m.paint(ink, met).tube([[0, 0.66, 0.46], [s * 0.14, 0.82, 0.36], [s * 0.3, 0.86, 0.24]], [0.022, 0.018, 0.016], { sides: 6 }).paint(C.dark, { gloss: 0.1 }).tube([[s * 0.22, 0.852, 0.28], [s * 0.35, 0.862, 0.19]], 0.024, { sides: 7 });      // the bars
        m.paint(F.pale, met).tube([[s * 0.1, 0.62, -0.82], [s * (0.14 + fin * 0.4), 0.72 + fin * 0.6, -1.14], [s * (0.16 + fin * 0.6), 0.74 + fin, -1.32]], [0.03, 0.02, 0.004], { sides: 5 });      // tail fins
      });
      m.paint(E.pale, { glow: 1.8 }).push().translate(0, 0.52, nose - 0.24).scale(0.07, 0.025, 0.05).ball(1, { detail: 1 }).pop();
      return { tip: [0, 0.45, nose], y0: 0, y1: 1 };
    },
    scooter(m, g, r, part) {
      const S = stuff(part('shell'), INK.hull4), M = stuff(part('motor'), INK.core), l = r.range(0.34, 0.44), w = r.range(0.095, 0.12), met = { gloss: 0.6 };
      hull(m, [[-l * 0.75, 0, 0.05, 0.05, 0.05], [-l * 0.4, 0, w, w, w], [l * 0.2, 0, w * 0.95, w * 1.05, w * 0.9], [l * 0.7, 0, w * 0.6, w * 0.6, w * 0.6], [l, 0, 0.01, 0.01, 0.01]], S);
      zpod(m, 0, 0, -l * 0.8, -Math.PI / 2, () => { m.paint(M.c, met).lathe([[0.125, -0.06], [0.14, -0.04], [0.14, 0.06], [0.125, 0.08], [0.12, 0]], { sides: 16, color: (u) => mix(M.dark, M.c, 0.5 + 0.5 * Math.sin(u * TAU * 4)) }); m.paint(M.glow, { glow: 2.2 }).lathe([[0.05, 0.05], [0.03, 0.09], [0, 0.1]], { sides: 10 }); for (let i = 0; i < 5; i++) m.paint(M.pale, met).push().rotateY(i / 5 * TAU).translate(0.085, 0.01, 0).rotateX(0.6).box(0.08, 0.008, 0.045, { center: true }).pop(); });
      both((s) => { m.paint(ink, met).tube([[s * w * 0.8, 0.02, 0.02], [s * 0.2, 0.03, -0.02], [s * 0.24, 0.03, -0.1], [s * 0.2, 0.02, -0.17], [s * w * 0.7, 0, -0.17]], 0.013, { sides: 6 }); m.paint(M.glow, { glow: 1.6 }).push().translate(s * w * 0.75, 0.02, l * 0.35).ball(0.016, { detail: 1 }).pop(); });
      return { tip: [0, 0, l], y0: -0.15, y1: 0.15 };
    },
    drive(m, g, r, part) {
      const R = stuff(part('ring'), INK.hull4), C = stuff(part('core'), INK.core), n = r.int(5, 8), long = r.range(0.35, 0.6), met = { gloss: 0.6 };
      zpod(m, 0, 0, 0, -Math.PI / 2, () => {
        m.paint(R.c, met).lathe([[0.86, -0.22], [0.98, -0.24], [1.06, -0.02], [1.0, 0.2], [0.9, 0.24], [0.84, 0.04], [0.86, -0.22]], { sides: 28, color: (u, v) => mix(R.dark, R.c, 0.35 + 0.65 * Math.abs(Math.sin(u * TAU * n / 2))) }); m.paint(C.glow, { glow: 2.2 }).lathe([[0.9, 0.235], [0.93, 0.262], [0.97, 0.225]], { sides: 28 }); m.paint(C.c, { glow: 1.1 }).lathe([[0.84, -0.16], [0.78, 0.02], [0.84, 0.18]], { sides: 28 });
        for (let i = 0; i < n; i++) { m.push().rotateY((i + 0.5) / n * TAU); m.paint(R.pale, met).tube([[1.0, -0.2, 0], [1.2, 0.05, 0], [1.16, 0.2 + long, 0]], [0.075, 0.07, 0.012], { sides: 5 }); m.paint(C.glow, { glow: 1.8 }).tube([[1.05, -0.06, 0], [1.13, 0.06, 0]], 0.055, { sides: 5 }); m.pop(); }
      }); return { tip: [0, 0, -0.3], y0: -1, y1: 1 };
    },
    jets(m, g, r, part) {
      const N = stuff(part('nozzle'), INK.hull4), V = stuff(part('vane'), INK.goldDeep), h = r.range(0.42, 0.55), n = r.int(3, 5), met = { gloss: 0.6 };
      m.paint(N.c, met).lathe([[0.3, -0.05], [0.31, 0.06], [0.2, 0.14], [0.16, h * 0.6], [0.24, h], [0.27, h + 0.12], [0.22, h + 0.13], [0.16, h * 0.9]], { sides: 14, color: (u, v) => mix(N.dark, N.c, v) }); m.paint(INK.core, { glow: 1.6 }).lathe([[0.17, h * 0.92], [0.08, h * 0.86], [0, h * 0.85]], { sides: 12 });
      for (let i = 0; i < n; i++) { m.push().rotateY(i / n * TAU); m.paint(V.c, { gloss: 0.4 }).tube([[0.24, 0.04, 0], [0.42, h * 0.5, 0], [0.4, h + 0.26, 0]], [0.05, 0.06, 0.01], { sides: 5, section: [[1, 0.35], [-1, 0.35], [-1, -0.35], [1, -0.35]], color: (u, v) => mix(V.dark, V.pale, v) }); m.pop(); } ring(m, 0.1, 0.24, 0.05, N.pale, met, 14);
      return { tip: [0, h + 0.13, 0], y0: -0.05, y1: h + 0.26 };
    },
    // held like a lantern: a frame with an open front, a core of light in it
    builder(m, g, r, part) {
      const A = stuff(part('frame'), INK.hull4), C = stuff(part('core'), INK.core), w = r.range(0.045, 0.055), met = { gloss: 0.6 }; m.paint(A.c, met).push().translate(0, 0.1, -0.02).box(w * 2, 0.1, 0.16, { center: true, bevel: 0.014 }).pop(); for (const s of [-1, 1]) for (const y of [0.06, 0.14]) m.paint(A.pale, met).tube([[s * w * 0.8, y, 0.04], [s * w * 1.35, y + (y > 0.1 ? 0.02 : -0.02), 0.12], [s * w * 0.9, y, 0.21]], [0.011, 0.01, 0.005], { sides: 5 });
      m.paint(C.c, { glow: 1.1, gloss: 0.8 }).push().translate(0, 0.1, 0.1).ball(0.034, { detail: 1 }).pop(); for (let i = 0; i < 3; i++) m.paint(C.glow, { glow: 1.8 }).push().translate(0, 0.152, -0.07 + i * 0.045).box(w * 1.1, 0.006, 0.018, { center: true }).pop(); m.paint(A.dark, { gloss: 0.2 }).tube([[0, 0.06, -0.04], [0, 0, -0.055], [0, -0.08, -0.075]], [0.019, 0.02, 0.017], { sides: 7 }); return { tip: [0, 0.1, 0.21], y0: -0.09, y1: 0.17 };
    },
    // two squat drums on pins, side by side
    pocket(m, g, r, part) {
      const A = stuff(part('body'), INK.hull4), T = stuff(part('spring'), INK.goldDeep), w = r.range(0.21, 0.25), met = { gloss: 0.5 }; both((s) => {
        m.push().translate(s * 0.3, 0, s * 0.08); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4; m.paint(A.dark, met).tube([[Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], [Math.sin(a) * 0.2, 0.18, Math.cos(a) * 0.2]], [0.02, 0.035], { sides: 5 }); }
        m.paint(A.c, met).push().translate(0, 0.14, 0).lathe([[0.12, 0], [w, 0.04], [w + 0.02, 0.12], [w + 0.02, 0.2], [w - 0.03, 0.3], [0.1, 0.33], [0, 0.33]], { sides: 16, color: (u, v) => mix(A.dark, A.pale, 0.25 + 0.6 * v) }).pop(); for (let i = 0; i < 3; i++) ring(m, 0.48 + i * 0.03, 0.09, 0.02, i % 2 ? T.dark : T.c, met, 12); m.paint(A.glow, { glow: 1.6 }).push().translate(0, 0.285, 0).lathe([[w + 0.021, 0], [w + 0.03, 0.02], [w + 0.021, 0.04]], { sides: 18 }).pop();
        m.paint(T.c, met).tube([[-0.12, 0.46, 0], [-0.1, 0.62, 0], [0.1, 0.62, 0], [0.12, 0.46, 0]], 0.018, { sides: 5 }); m.pop(); }); return { tip: [0, 0.6, 0], y0: 0, y1: 0.64 };
    },
    // a hand of bands, a pad in the palm of it
    glove(m, g, r, part) {
      const A = stuff(part('palm'), INK.goldDeep), T = stuff(part('thread'), INK.hull4), w = r.range(0.045, 0.055), met = { gloss: 0.4 }; m.paint(A.c, met).push().translate(0, 0.02, 0).scale(1, 1.15, 0.42).ball(w, { detail: 2 }).pop();
      for (let i = 0; i < 4; i++) { const x = (i - 1.5) * w * 0.52, l = [0.075, 0.095, 0.09, 0.07][i]; m.paint(A.c, met).tube([[x, 0.05, 0], [x * 1.15, 0.05 + l * 0.6, 0.006], [x * 1.2, 0.05 + l, 0.02]], [0.0115, 0.0105, 0.007], { sides: 6, color: (u, v) => mix(A.dark, A.pale, v) }); ring(m, 0, 0.0135, 0.008, T.pale, met, 7); } m.paint(A.c, met).tube([[w * 0.8, 0.0, 0], [w * 1.5, 0.035, 0.01], [w * 1.6, 0.07, 0.02]], [0.013, 0.012, 0.008], { sides: 6 });
      for (let i = 0; i < 5; i++) ring(m, -0.035 - i * 0.012, w * (0.72 + 0.03 * i), 0.011, i % 2 ? T.dark : T.c, met, 10); m.paint(T.glow, { glow: 1.8 }).push().translate(0, 0.025, w * 0.42).ball(0.012, { detail: 1 }).pop(); return { tip: [0, 0.15, 0], y0: -0.09, y1: 0.15 };
    },
    // a dish that looks up, an eye held in front of it
    radar(m, g, r, part) {
      const D = stuff(part('dish'), INK.hull4), L = stuff(part('lens'), INK.core), R = r.range(0.5, 0.6), n = r.int(3, 5), met = { gloss: 0.5 }; m.paint(ink, met).lathe([[0.26, 0], [0.24, 0.06], [0.07, 0.1], [0.05, 0.42], [0.09, 0.46], [0, 0.48]], { sides: 12 });
      m.push().translate(0, 0.46, 0).rotateX(0.5); m.paint(D.c, met).lathe([[0.04, 0], [R * 0.55, 0.07], [R * 0.9, 0.2], [R, 0.3], [R * 0.97, 0.31], [R * 0.85, 0.22], [R * 0.5, 0.1], [0, 0.04]], { sides: 22, color: (u, v) => mix(D.dark, D.pale, 0.5 + 0.5 * Math.sin(u * TAU * 11)) }); for (let i = 0; i < n; i++) { const a = i / n * TAU; m.paint(ink, met).tube([[Math.sin(a) * R * 0.8, 0.2, Math.cos(a) * R * 0.8], [0, 0.5, 0]], 0.012, { sides: 4 }); }
      m.paint(L.c, { glow: 0.8, gloss: 1 }).push().translate(0, 0.5, 0).ball(0.085, { detail: 1 }).pop(); m.paint(L.glow, { glow: 2 }).push().translate(0, 0.59, 0).ball(0.03, { detail: 1 }).pop(); m.pop(); return { tip: [0, 0.95, 0.2], y0: 0, y1: 1.05 };
    },
    // a plate on short legs with a coil in it that glows
    cooker(m, g, r, part) {
      const A = stuff(part('plate'), INK.hull4), C = stuff(part('coil'), INK.core), n = r.int(3, 4), met = { gloss: 0.6 }; m.paint(A.c, met).lathe([[0.2, 0.08], [0.33, 0.1], [0.36, 0.16], [0.36, 0.24], [0.33, 0.27], [0, 0.27]], { sides: 20, color: (u, v) => mix(A.dark, A.c, v) }); for (let i = 0; i < n; i++) m.paint(C.glow, { glow: 1.9 }).tube(Array.from({ length: 25 }, (_, j) => { const a = j / 24 * TAU, q = 0.08 + i * 0.065; return [Math.cos(a) * q, 0.285, Math.sin(a) * q]; }), 0.017, { sides: 5 });
      for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; m.paint(ink, met).tube([[Math.sin(a) * 0.26, 0.12, Math.cos(a) * 0.26], [Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32]], [0.03, 0.02], { sides: 5 }); } m.paint(A.pale, met).lathe([[0.18, 0.31], [0.21, 0.33], [0.22, 0.5], [0.2, 0.5], [0.19, 0.35], [0, 0.34]], { sides: 16 }); return { tip: [0, 0.5, 0], y0: 0, y1: 0.55 };
    },
    // a drum over a funnel over a tray
    refinery(m, g, r, part) {
      const A = stuff(part('drum'), INK.hull4), C = stuff(part('filter'), INK.core), R = r.range(0.34, 0.4), n = r.int(3, 6), met = { gloss: 0.6 }; m.paint(A.c, met).lathe([[R, 0.62], [R + 0.03, 0.66], [R + 0.03, 0.94], [R, 0.98], [R * 0.8, 0.98], [R * 0.78, 0.8], [0, 0.78]], { sides: 20, color: (u, v) => mix(A.dark, A.c, 0.4 + 0.6 * Math.abs(Math.sin(u * TAU * n))) }); m.paint(C.c, { glow: 0.7, gloss: 0.9 }).lathe([[0.05, 0.3], [0.07, 0.4], [R * 0.92, 0.62], [R * 0.9, 0.64], [0, 0.6]], { sides: 16 }); m.paint(C.glow, { glow: 1.8 }).lathe([[0.03, 0.22], [0.055, 0.3], [0, 0.32]], { sides: 8 });
      m.paint(A.dark, met).lathe([[0.36, 0], [0.4, 0.03], [0.38, 0.16], [0.35, 0.16], [0.33, 0.06], [0, 0.05]], { sides: 18 }); m.paint(C.c, { glow: 0.5, gloss: 1 }).lathe([[0.32, 0.09], [0, 0.1]], { sides: 14 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; m.paint(ink, met).tube([[Math.sin(a) * 0.37, 0.1, Math.cos(a) * 0.37], [Math.sin(a) * R, 0.7, Math.cos(a) * R]], 0.022, { sides: 5 }); } return { tip: [0, 0.98, 0], y0: 0, y1: 1 };
    },
    hold(m, g, r, part) {
      const R = stuff(part('rib'), INK.hull4), P = stuff(part('panel'), INK.goldDeep), l = 1.55, n = r.int(4, 6), w = r.range(0.62, 0.72), h = r.range(0.62, 0.72), P1 = { ...P, twist: false }; hull(m, [[-l, h * 0.55, 0.16, 0.16, 0.2], [-l * 0.82, h * 0.55, w * 0.8, h * 0.4, h * 0.5], [-l * 0.4, h * 0.55, w, h * 0.52, h * 0.62], [l * 0.4, h * 0.55, w, h * 0.52, h * 0.62], [l * 0.82, h * 0.55, w * 0.8, h * 0.4, h * 0.5], [l, h * 0.55, 0.16, 0.16, 0.2]], P1, { color: (u, v) => (Math.abs(Math.sin(v * 5 * Math.PI)) < 0.12 ? P.dark : mix(P.dark, P.c, 0.5 + 0.5 * Math.sin(u * TAU))) }, 16);
      for (let i = 0; i < n; i++) { const z = lerp(-l * 0.7, l * 0.7, i / (n - 1)), k = 1.04 - 0.16 * Math.pow(Math.abs(z / l), 4); m.paint(R.c, { gloss: 0.6 }).tube(Array.from({ length: 13 }, (_, j) => { const a = lerp(-0.25, Math.PI + 0.25, j / 12); return [Math.cos(a) * w * k, h * 0.55 + Math.sin(a) * h * (a > 0 && a < Math.PI ? 0.53 : 0.63) * k, z]; }), 0.05, { sides: 5, color: (u, v) => mix(R.dark, R.pale, Math.sin(v * Math.PI)) }); }
      m.paint(INK.core, { glow: 1.6 }).push().translate(0, h * 0.8, l * 0.93).ball(0.045, { detail: 1 }).pop(); return { tip: [0, h, l], y0: 0, y1: h * 1.1 };
    },
  };
}
