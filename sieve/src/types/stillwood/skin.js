// The ground of Stillwood: grey splinters and needles of stone under the standing trees, pale ash in drifts where the forest is gone (mark, own.js), and here and there a disc of a trunk, flush with the ground, with its years
export const skin = {
  define: 'STILLWOOD',
  pars: 'uniform vec3 uWoodC;',
  uniforms: (w) => ({ uWoodC: { value: w.pal.wood } }),
  frag: /* glsl */`
    float flat_ = 1.0 - smoothstep(0.16, 0.34, slope), at = mark + (n1 - 0.5) * 0.34 + (n5 - 0.5) * 0.22 * mid + (n2 - 0.5) * 0.12 * near, ash = smoothstep(0.34, 0.80, at) * (0.45 + 0.55 * flat_);
    vec3 bed = alb * mix(1.02, 1.3, smoothstep(0.0, 0.45, mark)) * (1.0 + 0.0), pale = uOther * (0.94 + 0.16 * (n2 - 0.5) + 0.12 * (n5 - 0.5));
    // splinters: thin plates of two sizes, darker between
    float see = 1.0 - smoothstep(0.02, 0.10, foot); if (see > 0.0) { vec4 a = texture(tCells, q * 97.0 / 512.0 + (n3 - 0.5) * 0.02), b = texture(tCells, q * 211.0 / 512.0 + 0.3); float w = 0.05 + foot * 1.6; bed *= 1.0 + see * ((a.g - 0.5) * 0.42 + (b.g - 0.5) * 0.26 - 0.34 * (1.0 - smoothstep(w * 0.4, w, a.r)) - 0.14 * (1.0 - smoothstep(w, w * 2.0, b.r))); }
    alb = mix(bed, pale, ash);
    alb *= 1.0 - 0.45 * smoothstep(10.0, 60.0, px) * (1.0 - smoothstep(0.35, 0.65, mark));      // from high up one sees the wood, not the ground under it
    // ash lies in low soft ripples of no direction
    alb *= 1.0 + 0.09 * ash * mid * (n5 - n2);
    // discs in the ground: a few cells of a coarse net
    float dsee = 1.0 - smoothstep(0.05, 0.22, foot); if (dsee > 0.0 && flat_ > 0.0) { vec4 ce = texture(tCells, q * 22.0 / 512.0); float on = step(0.90, ce.g) * step(0.3, mark) * smoothstep(0.16, 0.18 + foot, ce.r) * dsee * flat_; if (on > 0.0) { float y = (ce.r - 0.17) * 34.0 + n3 * 1.2, ring = 0.5 + 0.5 * cos(6.28318 * y); ring = mix(0.5, ring, 1.0 - smoothstep(0.01, 0.04, foot)); vec3 wd = mix(uWoodC, uOther, 0.35) * mix(0.72, 1.12, ring); alb = mix(alb, wd, on * (0.85 - 0.45 * ash)); gloss = max(gloss, 0.12 * on); } }
  `,
};
