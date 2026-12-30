// The shadow of what goes by high over the land (moments.js): its true shape, seen from the sun, in a small picture that the ground, the plants, the sea and the fog ask in materials.js shadowPass.
//   pipe.passing = shade      shade.of = { mesh, at: [x, y, z] in the body frame, r: how far it reaches (m), low: under this height over the sphere it falls (m), k: 0..1 how dark } or null
//   shade.base: the same, for what hangs there always (planet/aloft.js). Both together share one picture, as wide as base is
// It costs one more draw of that one mesh, and only while something is there.
import * as THREE from '../three.js';
import { U, LAYER } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';

export class Shade {
  constructor(stage) { this.stage = stage; this.of = null; this.base = null; this.was = null; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.cam.layers.set(LAYER.WORLD); this.rt = null; this.c = new THREE.Vector3(); this.X = new THREE.Vector3(); this.Y = new THREE.Vector3(); }
  _mat(mesh) { const m = mesh.material, s = m.userData.shadow(); return m.userData.white ||= new THREE.ShaderMaterial({ name: 'pass', defines: s.defines, uniforms: s.uniforms, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader, side: THREE.DoubleSide, depthTest: false, depthWrite: false }); }
  draw(r) {
    const o = this.of, B = this.base, u = U.uPass.value, ok = (q) => q && q.k > 0.01 && q.mesh.visible && q.mesh.material.visible, on = ok(o), all = ok(B), M = all ? B : o; u.x = 0; A.uClear.value.w = 0; if (o?.clear > 0.01 && o.mesh.visible) { const e = this.stage.eye; A.uClear.value.set(o.at[0] - e[0], o.at[1] - e[1], o.at[2] - e[2], o.wide); A.uClearB.value.set(o.clear, o.low); } if ((!on && !all) || U.uSunCol.value.y < 0.01) return; const d = U.uSunDir.value, up = -(d.x * U.uPlanet.value.x + d.y * U.uPlanet.value.y + d.z * U.uPlanet.value.z) / U.uPlanet.value.length(), k = Math.max(on ? o.k : 0, all ? B.k : 0) * Math.min(1, Math.max(0, (up - 0.06) / 0.12)); if (k <= 0.01) return;
    const e = this.stage.eye, c = this.c.set(M.at[0] - e[0], M.at[1] - e[1], M.at[2] - e[2]), R = M.r, s = this.cam, X = this.X, Y = this.Y, was = this.was, wide = all ? 1024 : 256; if (this.rt && this.rt.width !== wide) { this.rt.dispose(); this.rt = null; } this.rt ||= new THREE.WebGLRenderTarget(wide, wide, { depthBuffer: false, format: THREE.RedFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
    if (on || !was || was.wide !== wide || was.x !== M.at[0] || was.y !== M.at[1] || was.d.distanceToSquared(d) > 1e-6) {      // what hangs still is drawn anew only when the sun has gone on or the eye has
      s.left = s.bottom = -R; s.right = s.top = R; s.near = -5 * R; s.far = 5 * R; s.up.set(Math.abs(d.y) > 0.95 ? 1 : 0, Math.abs(d.y) > 0.95 ? 0 : 1, 0); s.position.copy(c).addScaledVector(d, R * 2); s.lookAt(c); s.updateMatrixWorld(true); s.updateProjectionMatrix();      // all of it in the far half: seen whichever way depth is counted
      const m = s.matrixWorld.elements; X.set(m[0], m[1], m[2]); Y.set(m[4], m[5], m[6]); U.tPass.value = null; r.setRenderTarget(this.rt); r.state.buffers.color.setMask(true); r.setClearColor(0x000000, 0); r.clear(true, false, false); if (all) this._one(r, B.mesh, s); if (on) this._one(r, o.mesh, s); this.was = on ? null : { wide, x: M.at[0], y: M.at[1], d: d.clone() };
    }
    const q = 0.5 / R; U.uPassX.value.set(X.x * q, X.y * q, X.z * q, 0.5 - X.dot(c) * q); U.uPassY.value.set(Y.x * q, Y.y * q, Y.z * q, 0.5 - Y.dot(c) * q); U.tPass.value = this.rt.texture; u.x = k; u.y = all && on ? Math.min(B.low, o.low) : M.low;
  }
  _one(r, mesh, s) { const was = mesh.material, a = r.autoClear; r.autoClear = false; mesh.material = this._mat(mesh); r.render(mesh, s); mesh.material = was; r.autoClear = a; }
  dispose() { this.rt?.dispose(); this.rt = null; this.was = null; this.of = null; U.uPass.value.x = 0; U.tPass.value = null; A.uClear.value.w = 0; }
}
