// What the ground of Blackwell is made of, seen from near. T.mark tells (own.js): 0 sand in ripples across the wind, 0.2 pale cracked clay of the old river,
// 0.5 a pavement of dark stones the wind has swept clean, with tongues of sand along it, 0.8 and more sand that has drunk from the pool, with a line for each time it stood higher
import * as THREE from '../../three.js';
import { mix } from '../../core/color.js';
const V = (c) => ({ value: new THREE.Vector3(...c) });
export const skin = {
  define: 'BLACKWELL',
  uniforms: (w) => ({ uDune: V(w.pal.sand), uClay: V(w.land.own.clay), uReg: V(mix(w.pal.g0, w.pal.g2, 0.62)), uBlack: V(mix(w.pal.water, w.pal.g2, 0.2)) }),
  pars: 'uniform vec3 uDune, uClay, uReg, uBlack; float oily = 0.0;',
  frag: `
    float at = mark + ((n1 - 0.5) * 0.14 + (n2 - 0.5) * 0.09 * mid) * smoothstep(0.02, 0.12, mark), soft2 = 0.012 + clamp(foot * 0.03, 0.0, 0.1);
    float sandy = 1.0 - smoothstep(0.10 - soft2, 0.10 + soft2, at), stony = smoothstep(0.33 - soft2, 0.33 + soft2, at) * (1.0 - smoothstep(0.64, 0.74, at)), black = smoothstep(0.62, 0.80, at), clay = max(0.0, 1.0 - sandy - stony - black);
    { float low = 1.0 - smoothstep(4.2, 5.2, alt - uSeaH), b = smoothstep(0.03, 0.16, mark) * low * (1.0 - smoothstep(0.80 - px, 0.95 + px * 2.0, alt - uSeaH + (n1 - 0.5) * 0.9 + (n5 - 0.5) * 0.35)); sandy = mix(sandy, 1.0 - b, low); stony *= 1.0 - low; clay *= 1.0 - low; black = mix(black, b, low); }      // down by a pool there is only sand and what the pool has left on it
    vec3 way = vec3(0.0, 1.0, 0.0) - up * up.y; way /= max(length(way), 0.05);
    // tongues of sand that the wind has drawn out behind every stone
    float tongue = texture(tNoise, vec3(q.x * 14.0, q.y * 2.0, q.z * 14.0) / 512.0 + (n1 - 0.5) * 0.02).r, lies = stony * smoothstep(0.52, 0.60, tongue * 0.75 + n1 * 0.25) * 0.8; lies = mix(lies, stony * 0.24, smoothstep(0.7, 5.0, foot));      // from high up only their share of the colour

    vec3 gold = uDune * (0.96 + (n0 - 0.5) * 0.22 + (n1 - 0.5) * 0.14 + (n4 - 0.5) * 0.06 * near) * (1.0 + clamp(hill, -0.6, 0.6) * 0.22);
    float lee = smoothstep(0.075, 0.14, slope); gold = mix(gold, gold * vec3(0.94, 0.86, 0.76), lee * 0.6);
    float s1 = 1.0 - smoothstep(0.10, 0.34, foot), s3 = 1.0 - smoothstep(1.2, 4.5, foot), k1 = max(sandy, lies) * (1.0 - 0.85 * lee), wob = n5 * 17.0 + n2 * 2.4, p1 = 6.28318 * q.y * 840.0 / 512.0 + wob, p3 = 6.28318 * q.y * 86.0 / 512.0 + n1 * 21.0;
    float r1 = sin(p1 + 0.45 * sin(p1)), r3 = sin(p3 + 0.5 * sin(p3)); gold *= 1.0 + k1 * (0.10 * r1 * s1 + 0.045 * r3 * s3 * mid); N = normalize(N - way * k1 * (cos(p1) * 0.20 * s1 + cos(p3) * 0.045 * s3));
    // down the lee the sand has run in thin streams
    float run = texture(tNoise, vec3(q.x * 90.0, q.y * 7.0, q.z * 90.0) / 512.0).g; gold *= 1.0 + sandy * lee * (smoothstep(0.50, 0.56, run) - 0.4) * 0.13 * (1.0 - smoothstep(0.4, 2.0, foot));
    gold *= 1.0 + 0.24 * pow(1.0 - clamp(dot(N, -vP / max(d, 0.01)), 0.0, 1.0), 4.0);      // sand is brightest where one looks along it
    // the pavement: stones side by side, dark from the sun, and in the joints what was between them
    float sPave = 1.0 - smoothstep(0.05, 0.22, foot), sBig = 1.0 - smoothstep(0.2, 0.9, foot); vec4 ce = texture(tCells, q * 150.0 / 512.0 + 0.17), cb = texture(tCells, q * 46.0 / 512.0 + 0.61); float st = smoothstep(0.12, 0.20 + foot * 2.0, ce.r), sb = smoothstep(0.50, 0.56 + foot, cb.b) * step(0.45, cb.g);
    vec3 to = (uSunDir - N * dot(uSunDir, N)) * 0.03; float lit = ce.r - texture(tCells, (q + to) * 150.0 / 512.0 + 0.17).r, litb = cb.b - texture(tCells, (q + to * 3.0) * 46.0 / 512.0 + 0.61).b;
    vec3 reg = uReg * (0.94 + (n1 - 0.5) * 0.34 + (n0 - 0.5) * 0.16); reg = mix(reg, mix(mix(uReg, uDune, 0.18), uReg * (0.62 + 0.55 * ce.g) * clamp(1.0 + lit * 3.0, 0.6, 1.6), st), sPave); reg = mix(reg, mix(uReg, uRock, cb.g) * (0.75 + 0.5 * cb.g) * clamp(1.0 + litb * 3.0, 0.55, 1.6), sb * sBig);
    // clay that dried in plates and curled
    vec4 cp = texture(tCells, q * 30.0 / 512.0 + (n2 - 0.5) * 0.02); float see = 1.0 - smoothstep(0.2, 1.0, foot), w = 0.03 + foot * 0.4; vec3 mud = uClay * (0.97 + (n1 - 0.5) * 0.18); mud *= 1.0 + see * ((cp.g - 0.5) * 0.13 + 0.10 * (1.0 - smoothstep(w, 0.22, cp.r))); mud = mix(mud, mix(uReg, uClay, 0.25), (1.0 - smoothstep(w * 0.6, w, cp.r)) * 0.75 * see);
    // round the pools
    float over = alt - uSeaH, line = abs(fract(over * 2.6 + (n1 - 0.5) * 0.7) - 0.5) * 2.0, lw = clamp(px * 6.0, 0.10, 1.0); vec3 oil = mix(uBlack, uReg * 0.16, smoothstep(0.1, 1.5, over + (n1 - 0.5) * 1.1) * 0.75); oil *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, lw, line)) * (1.0 - smoothstep(0.03, 0.3, px));
    alb = gold * sandy + mix(reg, gold, lies) * stony + mud * clay + oil * black;
    { float high = smoothstep(14.0, 50.0, px); alb = mix(alb, mix(gold, mix(mix(uReg, gold, 0.45), uBlack, 0.72 * smoothstep(0.5, 0.6, mark)), smoothstep(0.04, 0.5, mark)), high); black *= 1.0 - high; }      // from space a region is one colour, as on the globe
    gloss = mix(gloss, 0.03, 1.0 - black); gloss = max(gloss, black * mix(0.30, 0.05, smoothstep(0.0, 0.7, over)));
    slope = mix(slope, min(slope, 0.10), max(sandy, black)); pale = 1.42 * max(max(sandy, black), clay);      // sand is no rock, however steep, and no stones lie on it
    n1 = mix(n1, 0.55, max(sandy, black)); ao = 1.0; oily = black;`,
  // grains: a few of them stand just so and give the sun back
  after: `c *= 1.0 - 0.72 * oily; if (near > 0.0 && sun > 0.0 && mark < 0.1) { vec3 gq = floor(q / 0.028), gd = fract(sin(vec3(dot(gq, vec3(12.99, 78.23, 37.72)), dot(gq, vec3(39.35, 11.14, 83.16)), dot(gq, vec3(73.16, 52.24, 9.15)))) * 43758.5453) - 0.5; float g = dot(normalize(gd), normalize(uSunDir - vP / max(d, 0.01))); c += uSunCol * sun * smoothstep(0.988, 0.998, g) * 0.55 * (1.0 - smoothstep(0.012, 0.035, foot)); }`,
};
