// From a world and the sun's height to every light in the scene. The same scattering as the
// composite pass, worked out here for a few directions, so ground, fog, clouds and sky agree.
import { U } from './materials.js';
import { A } from './composite.js';
import { skyOf } from './skies.js';
import { luma, mix } from '../core/color.js';
import { clamp, lerp, smooth, dot } from '../core/math.js';

const chap = (x, mu) => { const c = Math.sqrt(1.5708 * x), m = c / ((c - 1) * Math.abs(mu) + 1); if (mu >= 0) return m; const x0 = x * Math.sqrt(Math.max(0, 1 - mu * mu)); return 2 * Math.sqrt(1.5708 * x0) * Math.exp(Math.min(40, x - x0)) - m; };

// world genome -> the constants of its air (call once per world)
export function airOf(w) {
  const a = w.air, top = a.height, H = top / 7, R = w.radius, max = Math.max(...w.pal.sky, 1e-4);
  const k = 0.23 * a.density / H, beta = w.pal.sky.map((v) => k * Math.pow(Math.max(v, 0.02) / max, 1.35));
  const sig = a.density ? 3.0 / a.see : 0;
  // a pale land in the sun burnt out to one white: there the eye closes a little, more under a deep sky, for nothing else in sight is as bright
  const p = w.pal, pale = w.idea && w.land ? Math.max(luma(p.g0) * 0.4 + luma(p.g1) * 0.6, (w.land.snowline ?? 1e9) < 150 ? luma(p.snow) * 0.95 : 0) : 0, glare = pale > 0.22 ? Math.pow(0.22 / pale, lerp(1, 0.75, a.ink ?? 1)) : 1;
  return { R, top, H, beta, glare, mie: a.density * (0.035 + 0.12 * a.haze) / H, sigma: sig, hazeH: a.density ? Math.min(520, 1.1 / Math.max(sig, 1e-5)) : 1, fog: w.pal.fog, pal: w.pal, air: a, world: w, sky: skyOf(w) };
}

function scatter(air, alt, up, d, sun, sunI) {
  const { R, H, beta, mie, top } = air, r0 = R + alt, mu = dot(up, d), sm = dot(up, sun), ms = dot(d, sun), be = beta.map((b) => b + mie);
  const c = (alt - top) * (alt + top + 2 * R), b = r0 * mu, k = b * b - c; if (k < 0) return [0, 0, 0];
  let tb = -b + Math.sqrt(k); if (mu < 0) { const c2 = alt * (alt + 2 * R), k2 = b * b - c2; if (k2 > 0) tb = Math.min(tb, c2 / (-b + Math.sqrt(k2))); }
  const pr = 0.0597 * (1 + ms * ms), g = 0.78, pm = 0.0796 * (1 - g * g) / Math.pow(1 + g * g - 2 * g * ms, 1.5) * 0.85 + 0.012, S = [0, 0, 0]; let od = 0, prev = 0;
  for (let i = 0; i < 8; i++) {
    const u = (i + 1) / 8, t1 = tb * lerp(u, u * u, 0.6), t = (prev + t1) / 2, dt = t1 - prev; prev = t1; const q = 2 * r0 * mu * t + t * t, h = Math.max(0, alt + q / (Math.sqrt(r0 * r0 + q) + r0)), den = Math.exp(-h / H); od += den * dt / 2;
    const r = R + h, m = (r0 * sm + t * ms) / r, os = den * H * chap(r / H, m), day = smooth(-0.28, 0.25, m);
    for (let j = 0; j < 3; j++) S[j] += den * dt * ((beta[j] * pr + mie * pm) * Math.exp(-be[j] * (od + os)) + be[j] * 0.0796 * A.uMs.value * Math.exp(-be[j] * (od + H * den * 1.5)) * day);
    od += den * dt / 2;
  }
  return S.map((v, i) => v * sunI[i]);
}

// what a dangerous storm is made of: the sand of this world, or its snow
const stormOf = (air, kind) => (kind === 'whiteout' ? [1.5, 1.56, 1.62] : mix(air.pal.sand, air.pal.g1, 0.35));
// in the middle of one: sight ends after W.sight meters, the light comes from everywhere and nowhere. Higher up one sees further, and over the top of it there is none of it
function veil(air, W, o, { sky, hor, sunCol }) {
  const h = Math.max(0, o.alt - (o.ground ?? 0)), top = air.air.cloudHeight * 0.7, k = W.veil * smooth(top, top * 0.45, h), white = W.falls === 'snow'; A.uFogFrom.value = W.clear || 0; if (k <= 0) return;
  const C = air.stormC && air.stormK === W.falls ? air.stormC : (air.stormK = W.falls, air.stormC = stormOf(air, white ? 'whiteout' : 'sandstorm')), l = luma(C) || 1, day = luma(hor) * 0.75 + luma(sky) * 0.25 + luma(sunCol) * (white ? 0.16 : 0.05), S = A.uSigma, from = Math.max(S.value, 1e-6), to = 3 / Math.max(8, W.sight + h * 0.5);
  S.value = Math.exp(lerp(Math.log(from), Math.log(to), k)); A.uHazeH.value = lerp(A.uHazeH.value, 420, k); const c = C.map((v) => (white ? 1.12 : 0.29) * day * lerp(1, v / l, white ? 0.5 : 0.95)), F = A.uFogAmb.value, take = (u, m) => u.set(lerp(u.x, c[0] * m, k), lerp(u.y, c[1] * m, k), lerp(u.z, c[2] * m, k));
  { const q = Math.sqrt(k); F.set(lerp(F.x, c[0], q), lerp(F.y, c[1], q), lerp(F.z, c[2], q)); } A.uFogSun.value.multiplyScalar(1 - 0.8 * k); U.uSunCol.value.multiplyScalar(1 - (white ? 0.85 : 0.9) * k); take(U.uSkyCol.value, white ? 0.95 : 1.05); take(U.uHorCol.value, white ? 0.95 : 0.9); take(U.uGndCol.value, white ? 0.8 : 0.4); A.uHalo.value.multiplyScalar(1 - k); A.uDuskA.value.w *= 1 - k;
}

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), set = (u, c) => u.value.set(c[0], c[1], c[2]);
const warm = (u, c, k, q) => { const l = (0.2126 * u.x + 0.7152 * u.y + 0.0722 * u.z) * k; u.set(lerp(u.x, c[0] * l, q), lerp(u.y, c[1] * l, q), lerp(u.z, c[2] * l, q)); };
// air: airOf(world) or null in open space. o: { alt, up, sun (unit), sunColor, sunPower, sunAngle (radians, radius), weather: {cloud, fog, storm, wet}, aurora, ground (altitude of low ground) }
// Returns { exposure, day 0..1, night 0..1 }.
export function light(air, o) {
  const pw = o.sunPower ?? 13, sunI = o.sunColor.map((v) => v * pw), W = o.weather || {}, mu = dot(o.up, o.sun);
  set(U.uSunDir, o.sun); A.uSunCos.value = Math.cos(o.sunAngle ?? 0.035); A.uAlt.value = o.alt;
  if (!air || !air.air.density) {                               // no air: black sky, hard light, a little back from the ground
    set(U.uSunCol, sunI.map((v) => v * 0.62)); const g = air ? air.pal.g0 : [0, 0, 0], b = 0.10 * Math.max(0, mu) + 0.012; set(U.uSkyCol, [0.018, 0.02, 0.026]); set(U.uHorCol, g.map((v, i) => 0.014 + v * sunI[i] * b * 0.5)); set(U.uGndCol, g.map((v, i) => v * sunI[i] * b));
    set(A.uBetaR, [0, 0, 0]); A.uBetaM.value = 0; A.uSigma.value = 0; A.uMist.value.x = 0; U.uCloud.value.y = 0; A.uHalo.value.set(0, 0, 0, 0); A.uDuskA.value.w = 0; A.uFar.value.w = 0; A.uHigh.value.y = 0; A.uWall.value.z = 0; A.uFogFrom.value = 0; A.uAirTop.value = 1; set(A.uSunI, sunI); set(A.uSunDisc, sunI.map((v) => v * 5)); set(A.uFogAmb, [0, 0, 0]); set(A.uFogSun, [0, 0, 0]);
    U.uR.value = air ? air.R : 1000; A.uStarPow.value = 1; A.uAurora.value = 0; A.uSea.value.x = 0; return { exposure: air ? lerp(1.5, 0.95, smooth(-0.1, 0.3, mu)) : 0.95, day: smooth(-0.05, 0.1, mu), night: 0 };
  }
  const { R, H, beta, mie, top } = air, be = beta.map((b) => b + mie), a = Math.max(2, Math.min(o.alt, top * 0.9)), cl = W.cloud ?? 0.3, day = smooth(-0.16, 0.12, mu);
  const os = Math.exp(-a / H) * H * chap((R + a) / H, mu), trans = be.map((b) => Math.exp(-Math.min(60, b * os)));
  const cut = smooth(-0.03, 0.02, mu) * (1 - 0.45 * smooth(0.55, 1, cl));
  const sunCol = trans.map((t, i) => t * sunI[i] * 0.42 * cut);
  // sky light from four sides and above
  const t1 = Math.abs(o.up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], ex = [o.up[1] * t1[2] - o.up[2] * t1[1], o.up[2] * t1[0] - o.up[0] * t1[2], o.up[0] * t1[1] - o.up[1] * t1[0]], el = Math.hypot(...ex), E = ex.map((v) => v / el), F = [o.up[1] * E[2] - o.up[2] * E[1], o.up[2] * E[0] - o.up[0] * E[2], o.up[0] * E[1] - o.up[1] * E[0]];
  const z = scatter(air, a, o.up, o.up, o.sun, sunI); let h = [0, 0, 0];
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) h = add(h, scatter(air, a, o.up, [0, 1, 2].map((i) => (E[i] * x + F[i] * y) * 0.95 + o.up[i] * 0.31), o.sun, sunI), 0.25);
  const nc = air.pal.night, nl = nc ? 0.0275 / luma(nc) : 0, night = 1 - day, moon = (nc ? nc.map((v) => lerp(0.0275, v * nl, 0.85)) : [0.021, 0.027, 0.041]).map((v, i) => v * (0.55 + 0.45 * air.pal.sky[i] / Math.max(...air.pal.sky)) * (o.nightLight ?? 1));
  const grey = luma(h) * 0.9, over = 0.75 * cl; let sky = add(z.map((v, i) => lerp(v, h[i], 0.5) * 2.0), moon), hor = add(h.map((v) => v * 1.55), moon, 0.8);
  sky = sky.map((v, i) => lerp(v, grey * 1.25 + moon[i], over * 0.6)); hor = hor.map((v, i) => lerp(v, grey * 1.35 + moon[i] * 0.8, over * 0.4));
  // the night is dark, and it falls soon after the sun is down: the eye gets used to it (exposure), so without this it would look like a grey day, in fog most of all
  const dim = lerp(1, 0.36, smooth(0.0, -0.16, mu)); sky = sky.map((v) => v * dim); hor = hor.map((v) => v * dim);
  // air.ink: how bright the air of a world is by day, 1 as everywhere. Below that the sky is deep and what the sun reaches stands out against it
  const way = air.air.way, pours = way ? smooth(0.1, 0.7, W.rain ?? 0) : 0, ink = lerp(1, (air.air.ink ?? 1) * (way ? lerp(1, way.light, pours) : 1), day), half = (1 + ink) / 2; if (ink !== 1) { sky = sky.map((v) => v * half); hor = hor.map((v) => v * half); }
  const g = air.pal.g0, gnd = g.map((v, i) => v * (luma(sky) * 0.5 + sunCol[i] * Math.max(0, mu) * 0.55 + moon[i] * 0.3));
  set(U.uSunCol, sunCol); set(U.uSkyCol, sky); set(U.uHorCol, hor); set(U.uGndCol, gnd);
  set(A.uSunI, sunI.map((v) => v * dim * ink)); set(A.uBetaR, beta); A.uBetaM.value = mie; A.uHr.value = H; A.uAirTop.value = top; U.uR.value = R;
  set(A.uSunDisc, sunI.map((v) => v * 3.2 * (1 - 0.7 * smooth(0.5, 1, cl))));
  // fog takes the colour of the world, lit by the same sky
  const fk = W.fog ?? 1, L = luma(hor) * 0.62 + luma(sky) * 0.38, fc = pours * (way?.own || 0) > 0.01 ? mix(air.fog, air.pal.accent, pours * way.own * 0.6) : air.fog, fm = luma(fc) || 1; const tint = fc.map((v) => lerp(1, v / fm, 0.75));
  const fogAmb = tint.map((t, i) => t * lerp(L, hor[i], 0.35) * 1.02 * lerp(1, 0.75, smooth(0.0, -0.16, mu)) * ink / half); set(A.uFogAmb, fogAmb); set(A.uFogSun, sunCol.map((v, i) => v * 0.16 * tint[i] * ink));
  A.uSigma.value = air.sigma * lerp(0.55, 1.9, clamp(fk - 0.4, 0, 1)) * (W.haze ?? 1) * (air.mood?.haze ?? 1); A.uHazeH.value = air.hazeH; const aa = air.air;
  A.uMist.value.set(clamp(0.0006 + 0.0046 * aa.valley * fk * fk, 0, 0.05) * (W.mist ?? 1) * (air.mood?.mist ?? 1), aa.fogTop * lerp(0.6, 1.3, fk), 0.85, 0); A.uFogBase.value = o.ground ?? 0;
  U.uCloud.value.set(aa.cloudHeight, clamp(cl, 0, 1), W.storm ?? 0, air.sky.cloud); const cs = be.map((b) => Math.exp(-Math.min(60, b * Math.exp(-aa.cloudHeight / H) * H * chap((R + aa.cloudHeight) / H, mu + 0.03))));
  const lit = cs.map((t, i) => t * sunI[i] * 0.13 * smooth(-0.12, 0.05, mu)); set(A.uCloudLit, add(lit, hor, 0.75)); set(A.uCloudDark, add(hor.map((v) => v * 0.52), lit, 0.12));
  // the sun in ice and in drops: stronger the more of it is in the air, gone when the cloud is shut
  const K = air.sky, up = smooth(-0.06, 0.03, mu), thin = smooth(0.92, 0.62, cl), wx = clamp(W.rain ?? 0, 0, 1), bright = luma(sunCol) * 0.5 + luma(sky) * 0.35;
  A.uHalo.value.set(K.ring * up * thin * (0.45 + 0.55 * Math.max(wx, smooth(0.1, 0.5, cl))), K.pillar * smooth(-0.13, -0.02, mu) * smooth(0.34, 0.1, mu) * smooth(0.98, 0.7, cl), K.bow * smooth(0.0, 0.05, mu) * smooth(0.66, 0.5, mu) * thin * smooth(0.02, 0.2, wx), K.ring2 * up * thin).multiplyScalar(bright);
  const tone = (c, k) => { const l = Math.max(luma(c), 0.02); return c.map((v) => lerp(1, v / l, k)); }; set(A.uBowA, tone(K.bowA, 0.5)); set(A.uBowB, tone(K.bowB, 0.5));
  const dk = smooth(-0.2, -0.02, mu) * smooth(0.26, 0.05, mu), dA = tone(K.duskA, 0.9), dB = tone(K.duskB, 0.8); A.uDuskA.value.set(dA[0], dA[1], dA[2], dk); set(A.uDuskB, dB);
  if (dk > 0) { warm(A.uCloudLit.value, dA, 1.45, dk * 0.8); warm(A.uCloudDark.value, dB, 0.72, dk * 0.6); }      // clouds: the one colour on what is turned to the sun, the other in their shade
  // what is on its way with the wind (game/conditions.js, ahead). From high up it would lie over the world as a stripe
  const Q = W.ahead, wd = U.uWind.value, near = Q ? smooth(6000, 2500, o.alt) : 0, C4 = U.uAheadC.value, R4 = U.uAheadR.value, wl = Math.hypot(wd.x, wd.y, wd.z) || 1; U.uFront.value.set(-wd.x / wl, -wd.y / wl, -wd.z / wl, wx);
  if (near > 0) { C4.set(Q.cloud[0] - cl, Q.cloud[1] - cl, Q.cloud[2] - cl, Q.cloud[3] - cl).multiplyScalar(near); R4.fromArray(Q.rain); } else { C4.set(0, 0, 0, 0); R4.set(wx, wx, wx, wx); }
  const snow = W.falls === 'snow'; A.uFar.value.w = near > 0 && (snow || W.falls === 'rain') && Math.max(R4.x, R4.y, R4.z, R4.w) > 0.08 ? near * (1 - 0.6 * wx) : 0; const cd = A.uCloudDark.value; A.uFarC.value.set(lerp(cd.x, hor[0], snow ? 1 : 0.2), lerp(cd.y, hor[1], snow ? 1 : 0.2), lerp(cd.z, hor[2], snow ? 1 : 0.2)).multiplyScalar(snow ? 1.05 : 0.6);
  if (near > 0 && Q.tall > 0) {
    const kind = Q.kind || '', ash = !kind && W.falls === 'ash', sp = !kind && W.falls === 'spores'; if (air.wallK !== kind) { air.wallK = kind; air.wallC = null; } if (kind && !air.wallC) air.wallC = stormOf(air, kind); const K2 = air.wallC || (air.wallC = ash ? [0.09, 0.085, 0.095] : sp ? mix(air.pal.accent, air.pal.f1, 0.4) : mix(air.pal.sand, air.pal.g1, 0.35)), b = [0, 1, 2].map((i) => K2[i] * (hor[i] * 0.95 + sky[i] * 0.3 + sunCol[i] * 0.2)); set(A.uWallC, b);
    A.uWall.value.set(Math.max(1, Q.wall), aa.cloudHeight * (sp ? 0.6 : 0.95), near * (sp ? 0.75 : 0.93) * Math.min(1, Q.tall * 1.6) * smooth(150, 1000, Q.wall), sp ? 0.6 : 0.2);
    // a dangerous one stays until it is here: then the veil below takes over
    if (kind) { A.uWall.value.z = near * Math.min(1, Q.tall) * smooth(4, 30, Q.wall); A.uWall.value.y *= 0.75; A.uWallN.value.set(18 + Q.wall * 0.1, smooth(3600, 900, Q.wall)); A.uWallC.value.multiplyScalar(kind === 'whiteout' ? 1 : lerp(0.92, 0.55, smooth(2600, 300, Q.wall))); const dim = 1 - 0.45 * Q.tall * smooth(1100, 80, Q.wall); U.uSunCol.value.multiplyScalar(dim); U.uSkyCol.value.multiplyScalar(1 - (1 - dim) * 0.5); }      // the nearer it is, the more of it stands in its own shade else A.uWallN.value.set(0, 0);
  } else A.uWall.value.z = 0;
  // by day a breath of white, and for a while after the sun is down the brightest thing there is. Then night, as dark as ever
  const late = K.high ? smooth(-0.2, -0.09, mu) * smooth(0.1, -0.05, mu) : 0; A.uHigh.value.set(aa.cloudHeight * 2.6, K.high ? K.highPow * smooth(aa.cloudHeight, aa.cloudHeight * 0.6, o.alt) * lerp(0.16 * smooth(0.1, 0.35, mu), 1, late) : 0, K.high, 0); if (K.high) { const hc = tone(K.highC, 0.85 * late); set(A.uHighC, hc.map((v) => v * lerp(luma(hor) * 0.9, 0.14, late))); }
  A.uStarPow.value = 1; A.uAurora.value = (o.aurora ?? 0) * smooth(0, -0.14, mu); A.uAurKind.value = air.sky.aurora; set(A.uAur1, air.pal.accent.map((v) => v * 0.9)); set(A.uAur2, air.pal.accent2.map((v) => v * 0.8));
  if (W.veil > 0) veil(air, W, o, { sky, hor, sunCol }); else A.uFogFrom.value = 0;
  const w = air.world; const sheet = w.land.sheet, glassy = !!w.idea && aa.wind < 0.035 && w.land.sea !== null; A.uSea.value.set(w.land.sea === null && sheet === undefined ? 0 : 1, w.land.sea ?? sheet ?? 0, w.kind === 'silent' || sheet !== undefined || glassy ? w.land.wave ?? 0.05 : lerp(0.25, 1, aa.wind), clamp(1 - air.air.haze * 0.6, 0.2, 1)); set(A.uWater, air.pal.water); A.uMirror.value = w.kind === 'silent' ? 0.72 : sheet !== undefined ? w.land.mirror ?? 0.6 : glassy ? 0.5 : 0;      // a sheet: a hand of water that stands on a level pan. One walks through it, so nothing else counts it as a sea
  return { exposure: lerp(2.7, 0.98, smooth(-0.14, 0.16, mu)) * lerp(1, air.glare, smooth(0, 0.3, mu) * (1 - 0.6 * smooth(0.5, 1, cl))), day, night };
}
