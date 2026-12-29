// Heaps of scrap about the small places (remainders.js) and by the wrecks (wrecks.js; `wrecks`: () => what raises them): bent plates, coils, cells. What they are: craft/scrap.js.
//   const S = new Scrap({ stage, terra, world, ruins, taken: [ids] });   S.update()   S.near(pos, r) -> [{ id, prop, n, pos }]   S.take(id)   S.dispose()
import * as THREE from '../three.js';
import { Kit, stoneMat, frame, setFrame, toWorld } from './parts.js';
import { cast } from '../gfx/materials.js';
import { norm, TAU } from '../core/math.js';
import { hash3 } from '../core/hash.js';
import { heapsOf, SCRAP } from '../craft/scrap.js';

const NEAR = 150;
export class Scrap {
  constructor({ stage, terra, world, planet = null, ruins, wrecks = null, taken }) { this.stage = stage; this.planet = planet; this.terra = terra; this.world = world; this.ruins = ruins; this.wrecks = wrecks; this.taken = new Set(taken || []); this.at = new Map(); this.L = []; }
  update() {
    const W = this.wrecks?.()?.live; for (const L of [this.ruins.live, W]) if (L) for (const [id, o] of L) if (o.meshes && (L !== W || o.heaps) && o.dist < NEAR && !this.at.has(id)) { this._raise(id, o); break; }
    for (const [id, H] of this.at) { const o = this.ruins.live.get(id) || W?.get(id); if (!o || o.dist > NEAR * 1.3) { for (const h of H) this._drop(h); this.at.delete(id); } }
  }
  _raise(id, o) {
    const H = []; this.at.set(id, H); for (const h of o.heaps || heapsOf(o.site)) {
      if (this.taken.has(h.id)) continue; const d = Math.min(o.radius, 9) * 0.75 + 1.4 + h.d * 3.2, u = norm(toWorld(o.F, o.pos, h.x === undefined ? [Math.sin(h.a) * d, 0, Math.cos(h.a) * d] : [h.x, 0, h.z])), k = this.terra.R + this.terra.alt(u); if (this.terra.sea !== null && k - this.terra.R < this.terra.sea + 0.1) continue;
      const mesh = new THREE.Mesh(shape(h, this.world), stoneMat(this.world, { grain: 0.4, fine: 2, moss: 0.15 })); mesh.material.uniforms.uDissolve.value = 1; const pos = h.y === undefined ? u.map((c) => c * k) : toWorld(o.F, o.pos, [h.x, h.y, h.z]); setFrame(mesh, frame(u, h.a * 3)); this.stage.add(mesh, pos, true); cast(mesh); this.planet?.keepClear?.(pos, 1.5); H.push({ ...h, pos: pos.map((c, i) => c + u[i] * 0.3), mesh });
    }
  }
  _drop(h) { if (!h.mesh) return; cast(h.mesh, false); this.stage.remove(h.mesh); h.mesh.geometry.dispose(); h.mesh.material.userData.sm?.dispose(); h.mesh.material.dispose(); h.mesh = null; }
  near(pos, r, out = this.L) { out.length = 0; for (const H of this.at.values()) for (const h of H) if (h.mesh && Math.hypot(pos[0] - h.pos[0], pos[1] - h.pos[1], pos[2] - h.pos[2]) < r) out.push(h); return out; }
  take(id) { this.taken.add(id); for (const H of this.at.values()) for (const h of H) if (h.id === id) this._drop(h); }
  dispose() { for (const H of this.at.values()) for (const h of H) this._drop(h); this.at.clear(); }
}
// half in the ground, and with something about it that catches the light
export function shape(h, world) {
  const seed = hash3(world.seed, h.a * 1000 | 0, 77), k = new Kit({ id: h.id, seed, size: 1, h: null, tone: 0 }, world, 1), r = k.on('scrap'), b = k.b, m = k.pal.metal, rust = k.pal.rust, c = SCRAP[h.prop].tint; b.push().scale(1.7);
  for (let i = 0; i < 3 + h.n; i++) { const a = r.next() * TAU, d = r.range(0.05, 0.32); b.push().translate(Math.sin(a) * d, r.range(-0.02, 0.1), Math.cos(a) * d).rotateY(r.next() * TAU).rotateX(r.range(-0.9, 0.9)).paint(i % 2 ? rust : m, { gloss: 0.4 }).box(r.range(0.2, 0.5), 0.03, r.range(0.14, 0.32), { center: true }).pop(); }
  for (let j = 0; j < h.n; j++) {
    b.push().translate(j * 0.26 - 0.1, 0.2, 0.06 - j * 0.14).rotateY(r.next() * TAU).rotateX(r.range(0.3, 0.9)).paint(c, { glow: h.prop === 'live' ? 0.9 : 0.06, gloss: 0.9 });
    if (h.prop === 'live') b.lathe([[0, -0.16], [0.07, -0.16], [0.07, 0.12], [0.03, 0.13], [0.03, 0.17], [0, 0.17]], { sides: 8 }); else if (h.prop === 'springy') b.tube(Array.from({ length: 40 }, (_, i) => [Math.cos(i * 0.6) * 0.1, i * 0.009 - 0.16, Math.sin(i * 0.6) * 0.1]), 0.018, { sides: 5 }); else if (h.prop === 'clear') b.lathe([[0, -0.03], [0.13, -0.012], [0.15, 0], [0.13, 0.012], [0, 0.03]], { sides: 14 }); else if (h.prop === 'light') { for (let i = 0; i < 4; i++) b.push().rotateY(i * 0.8).rotateX(0.35 * i).box(0.3, 0.008, 0.22, { center: true }).pop(); } else b.box(0.3, 0.06, 0.24, { center: true, bevel: 0.02 }).push().translate(0, 0.05, 0).box(0.16, 0.05, 0.1, { center: true }).pop();
    b.pop();
  }
  b.pop(); return k.done({ crease: 34 });
}
