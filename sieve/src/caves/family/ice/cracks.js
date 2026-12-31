// The cracks in clear ice, seen from above on the plain and from below in here. One function: whoever wants the same cracks as the ground outside changes this file and nothing else.
//   crackUniforms() -> what CRACK_GLSL asks for (a texture, say), new for each cave        CRACK_GLSL: float crack(vec2 p) -> meters to the nearest crack, true all along it (Voronoi, distance to the border), p in meters
export const SIZE = 9;      // meters from one crack to the next, about
export const crackUniforms = () => ({});
export const CRACK_GLSL = `vec2 crackAt(vec2 c){ return 0.1 + 0.8 * vec2(hash12(c + 3.1), hash12(c.yx + 17.7)); }
  float crack(vec2 p){ p /= ${SIZE.toFixed(1)}; vec2 n = floor(p), f = p - n, g = vec2(0.0), r = vec2(0.0); float m = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 a = vec2(float(i), float(j)), o = a + crackAt(n + a) - f; float d = dot(o, o); if (d < m) { m = d; r = o; g = a; } } m = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 a = g + vec2(float(i), float(j)), o = a + crackAt(n + a) - f, e = o - r; if (dot(e, e) > 1e-5) m = min(m, dot(0.5 * (r + o), normalize(e))); } return m * ${SIZE.toFixed(1)}; }`;
