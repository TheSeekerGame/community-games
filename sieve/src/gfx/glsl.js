// What a shader is given, and the few lines nearly every flat light in the air has in common.
//   V2(x, y) V3(x, y, z) V3(list) V4(..) F1(v)      a uniform of its own, ready to be written to:  uniforms: { uTint: V3(1, 0.8, 0.6), uOn: F1() }
//   V4s(n) V3s(n)                                   a uniform that is a list of n
//   SHOW   the point p, in metres from the eye, goes to where it is in the picture      GONE   this one is not drawn at all
//   FACE   vectors at p (d its distance): F away from the eye, R and W across it, for a light that always looks at one
// Pieces go into a program with ${SHOW}; the text the graphics card gets must stay what it was (dev/same.mjs, looks).
import * as THREE from '../three.js';

const from = (V) => (x = 0, ...more) => ({ value: Array.isArray(x) ? new V(...x) : new V(x, ...more) }), some = (V) => (n) => ({ value: Array.from({ length: n }, () => new V()) });
export const F1 = (value = 0) => ({ value });
export const V2 = from(THREE.Vector2), V3 = from(THREE.Vector3), V4 = from(THREE.Vector4);      // the fourth of V4() is 1, as three.js has it
export const V3s = some(THREE.Vector3), V4s = some(THREE.Vector4);

export const SHOW = 'gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);';
export const GONE = 'gl_Position = vec4(0.0, 0.0, 3.0, 1.0);';
export const FACE = 'vec3 F = p / d, R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)), W = cross(F, R);';
