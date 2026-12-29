// Where things are. Positions are doubles, in the frame of the world you are at (or the
// system's, in open space); the camera sits at the scene's origin and everything is placed
// relative to it each frame. Never move the THREE camera: move stage.eye.
import * as THREE from '../three.js';
import { U } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';

export class Stage {
  constructor() { this.scene = new THREE.Scene(); this.eye = [0, 0, 0]; this.items = new Set(); this.center = [0, 0, 0]; this.scene.matrixWorldAutoUpdate = true; this.fresh = []; }      // fresh: what has come since the last picture, for pipe.prepare
  // obj is drawn at pos (a live array [x,y,z] in doubles, kept by reference). late: it may stay unseen until its shaders are made (pipe.prepare)
  add(obj, pos = [0, 0, 0], late = false) { obj.userData.at = pos; if (late) obj.userData.late = true; this.items.add(obj); this.scene.add(obj); if (obj.material?.name !== 'ground') this.fresh.push(obj); return obj; }
  remove(obj) { this.items.delete(obj); this.scene.remove(obj); return obj; }
  // call once a frame after moving the eye; center = the world's centre in the same frame
  place() {
    const e = this.eye; for (const o of this.items) { const p = o.userData.at; o.position.set(p[0] - e[0], p[1] - e[1], p[2] - e[2]); }
    const c = this.center; U.uPlanet.value.set(c[0] - e[0], c[1] - e[1], c[2] - e[2]);
    const m = (v) => ((v % 512) + 512) % 512; A.uTile.value.set(m(e[0] - c[0]), m(e[1] - c[1]), m(e[2] - c[2]));
  }
}
