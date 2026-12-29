// What comes out of a beast: small lights that mend, and the things themselves, seen for what they are: they leap out, lie a moment, and fly to one's hand.
//   new Loot(F)      from(beast, [{ kind: 'shot' | 'matter', .. }])      update(dt)      clear(take): what is still out is one's own (true) or gone
import * as THREE from '../three.js';
import { lit } from '../gfx/materials.js';
import { pieceOf } from '../craft/pieces.js';
import { beastItem } from '../beasts/matter.js';

const LIFE = [.35, 1, .6], LIVES = { small: 3, medium: 5, large: 9, mighty: 24 }, UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(); let mat = null;
export class Loot {
  constructor(F) { this.F = F; this.L = []; }
  from(b, S) {
    const F = this.F, w = F.wild?.world; for (let i = 0; i < LIVES[b.spec.cls]; i++) this._out(b, 'life'); for (const L of S) { if (L.kind === 'shot') { this._out(b, 'shot', L, { kind: 'shot', shot: L.shot }, .3); continue; } const it = beastItem(L.spec.hide, L.fine, 1, { n: w.n, sun: w.sun }), n = Math.min(5, L.n); for (let i = 0; i < n; i++) this._out(b, 'matter', { ...L, n: Math.floor(L.n * (i + 1) / n) - Math.floor(L.n * i / n) }, it, L.fine ? .27 : .22, i * .09); }
  }
  _out(b, kind, L = null, it = null, size = 0, wait = 0) { const r = this.F.r, q = it ? 2.6 : 4, m = { kind, L, p: b.mid.slice(), v: [0, 1, 2].map((i) => b.up[i] * r.range(it ? 5 : 3, 7) + r.range(-q, q)), t: 0, was: b.mid.slice(), wait, a: r.range(0, 6), mesh: null, size }; if (it) { mat = mat || lit({ name: 'loot', wrap: .3, doubleSide: true, glow: 1.3 }); m.mesh = new THREE.Mesh(pieceOf(it), mat); m.mesh.raycast = () => {}; m.mesh.scale.setScalar(.001); this.F.stage.add(m.mesh, m.p); } this.L.push(m); }
  _have(m) { const F = this.F, Y = F.you; if (m.mesh) F.stage.remove(m.mesh); if (m.kind !== 'life') { F.wild?.take(m.L); F.X.glow(m.p, m.kind === 'shot' ? m.L.shot.tint : m.L.color, .9, 1.4); } else { F.heal(2.2); if (Y.hp < Y.max) F.said('mote', { pos: m.p }); } }
  update(dt) {
    const F = this.F, Y = F.you; for (let i = this.L.length - 1; i >= 0; i--) {
      const m = this.L[i]; m.t += dt; const l = Math.hypot(...m.p), u = m.p.map((v) => v / l), d = Math.hypot(m.p[0] - Y.mid[0], m.p[1] - Y.mid[1], m.p[2] - Y.mid[2]), thing = !!m.mesh, rest = (thing ? 1.05 : .55) + m.wait, pull = m.t > rest, on = m.t - rest + .55;
      for (let j = 0; j < 3; j++) { if (pull) m.v[j] += ((Y.mid[j] - m.p[j]) / (d || 1) * (thing ? 5 + (m.t - rest) * 26 : 14 + on * 16) - m.v[j]) * Math.min(1, dt * 7); else m.v[j] -= u[j] * 14 * dt; m.p[j] += m.v[j] * dt; m.was[j] += (m.p[j] - m.was[j]) * Math.min(1, dt * 12); }
      const lie = thing ? m.size * .9 : .25; if (!pull && F.above(m.p) < lie) { F.drop(m.p); const fall = -(m.v[0] * u[0] + m.v[1] * u[1] + m.v[2] * u[2]); for (let j = 0; j < 3; j++) { m.p[j] += u[j] * lie; m.v[j] = thing ? (m.v[j] + u[j] * fall) * .5 + u[j] * (fall > 2 ? fall * .35 : 0) : u[j] * 2; } }
      const c = m.kind === 'life' ? LIFE : m.kind === 'shot' ? m.L.shot.tint : m.L.color; if (thing) { m.a += dt * (pull ? 9 : 3.5); m.mesh.quaternion.copy(Q.setFromUnitVectors(UP, S.set(...u))).multiply(T.setFromAxisAngle(UP, m.a)); m.mesh.scale.setScalar(m.size * Math.min(1, m.t * 7) * (pull ? Math.min(1, .45 + d * .25) : 1)); F.X.glow(m.p, c, m.size * 2.6, .55); } else F.X.glow(m.p, c, .22, 1.2); if (!thing || pull) F.X.tail(m.p, m.was, c, thing ? .13 : .066, 1);
      if ((pull && d < .8) || m.t > 7) { this.L.splice(i, 1); this._have(m); }
    }
  }
  clear(take) { const L = this.L; this.L = []; for (const m of L) { if (m.mesh) this.F.stage.remove(m.mesh); if (take && m.kind !== 'life') this.F.wild?.take(m.L); } }
}
