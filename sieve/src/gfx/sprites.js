// Flat lights, dust and lines in the air: their blending, their few corners, and one body drawn many times in one call.
//   OVER ADD                        how it lies over the picture: covers it by its alpha, or only adds light
//   shape({ position: [list, 3], aK: [list, 1] }, index) -> geometry        lists may be plain or typed; a third entry: whole numbers that mean 0..1
//   square() screen() ribbon(n)     four corners from -1 to 1 | one triangle over the whole picture | n pieces long: x 0..1 along it, y -1 and 1 its two edges
//   links(n, from, into)            the index of such a ribbon, from its first corner on
//   many(base, n, { iA: list, .. }, share) -> geometry      base n times; what each has of its own: a typed list, as many numbers for each as come out, or moving(n)
//   moving(n, fill)                 four numbers for each of n, to be written every frame
//   film(name, geometry, vertex, fragment, uniforms, order, look, more) -> mesh      drawn after the fog, hidden until somebody shows it, never left out
//                                   because of where its corners are: only its shader knows that
//   gain()                          how bright dust and mist are in the light of now
import * as THREE from '../three.js';
import { U, fx } from './materials.js';
import { clamp } from '../core/math.js';

export const OVER = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export const ADD = { ...OVER, blendDst: THREE.OneFactor };

export function shape(lists, index = null, g = new THREE.BufferGeometry()) {
  for (const k in lists) { const [a, size, whole = false] = lists[k]; g.setAttribute(k, new THREE.BufferAttribute(ArrayBuffer.isView(a) ? a : new Float32Array(a), size, whole)); }
  if (index) g.setIndex(index.isBufferAttribute || !ArrayBuffer.isView(index) ? index : new THREE.BufferAttribute(index, 1)); return g;
}
export const square = () => shape({ position: [[-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3] }, [0, 1, 2, 0, 2, 3]);
export const screen = () => shape({ position: [[-1, -1, 0, 3, -1, 0, -1, 3, 0], 3] });
export function links(n, from = 0, into = []) { for (let i = 0, b = from; i < n; i++, b += 2) into.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); return into; }
export function ribbon(n) { const P = []; for (let i = 0; i <= n; i++) P.push(i / n, -1, 0, i / n, 1, 0); return shape({ position: [P, 3] }, links(n)); }

export const moving = (n, fill = 0) => new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(fill), 4).setUsage(THREE.DynamicDrawUsage);
export function many(base, n, own, share = ['position']) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of share) g.setAttribute(k, base.attributes[k]); g.instanceCount = n;
  for (const k in own) g.setAttribute(k, own[k].isBufferAttribute ? own[k] : new THREE.InstancedBufferAttribute(own[k], own[k].length / n)); return g;
}
export function film(name, g, vertexShader, fragmentShader, uniforms, order = 0, look = OVER, more = {}) {
  const m = fx(new THREE.Mesh(g, new THREE.ShaderMaterial({ name, ...look, ...more, uniforms, vertexShader, fragmentShader })), order); m.frustumCulled = false; m.visible = false; return m;
}
export const gain = () => clamp(0.22 + (U.uHorCol.value.y + U.uSkyCol.value.y) * 0.55 + U.uSunCol.value.y * 0.06, 0.2, 1.5);
