// A few shapes, to check light, fog, shadow and glow.
import { Mesher, bezier } from '../../src/gfx/kit.js';
import { lit, cast, halo, U } from '../../src/gfx/materials.js';
import { hex, INK } from '../../src/core/color.js';
export async function make({ THREE, add, world, onFrame }) {
  const mat = lit(), m = (b, p, o) => { const x = cast(new THREE.Mesh(b.build(o), mat)); add(x, p); return x; };
  m(new Mesher().paint(world.pal.rock, { gloss: 0.3 }).ball(1.4, { detail: 3, warp: (p) => 1 + 0.12 * Math.sin(p[0] * 5 + p[1] * 3) }), [-3, 1.2, 0]);
  m(new Mesher().paint(hex('#262B32'), { gloss: 0.7 }).box(1.6, 3.4, 1.2, { bevel: 0.18 }), [0, 0, 0]);
  m(new Mesher().paint(INK.gold).lathe([[0.55, 0], [0.42, 0.8], [0.3, 1.3], [0.26, 1.5], [0.05, 1.85], [0, 1.9]], { sides: 12 }), [2.4, 0, 1]);
  for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 7 + i * 2.2, h = 7 + (i * 7 % 5) * 2; const b = new Mesher().paint(world.pal.bark).tube(bezier([0, 0, 0], [0, h * .3, 0], [.4, h * .7, 0], [.2, h, .3], 5), [.35, .25, .18, .12, .08, .04]); b.paint(world.pal.f0, { sway: 0.5 }); for (let k = 0; k < 4; k++) b.push().translate(0.2, h * (0.35 + k * 0.17), 0).lathe([[2.2 - k * .45, 0], [0.9 - k * .2, .9], [0, 2.4]], { sides: 7, mat: (u, v) => ({ ao: 0.4 + v * 0.6, sway: 0.4 }) }).pop(); m(b, [Math.sin(a) * r, 0, Math.cos(a) * r - 10]); }
  m(new Mesher().paint(world.pal.accent, { glow: 2 }).ball(0.12, { detail: 2 }), [1.2, 1.2, 1.6]); add(halo(world.pal.accent, 0.5, 1.2), [1.2, 1.2, 1.6]);
  onFrame(() => { const o = add.last; });
}
