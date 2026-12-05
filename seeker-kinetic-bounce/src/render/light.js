// Light and shadow over the finished picture of the world: the shaft is bright above and dark
// below, beams fall in from above and the rocks throw shadows down them, the flood throws its
// dark upward, and what glows lights what is around it. Drawn after the world and before the
// effects, the display and the windows. Reads the run and never changes it; everything that
// moves hangs on the clock of the run, so it rests under a window.
import { T } from '../tuning.js';
import { col, makeFb, rotRect, hash2, pset } from './fb.js';
import { heldOf, swellOf, powerTones, bombHeat, BOMB } from './world.js';
import { GROWTHS, biomeOf, paletteAt, skyOf, hexMix } from '../stages.js';
import { poseAt, enemyAt, stageProgress } from '../sim.js';

// bottom: the share of the light that is left at the lower edge; vign: how much the walls take;
// rays, crown: the beams and the glow at the upper edge; shade: how dark the shadow of a rock is
// in a beam; seeker, seekerR: his light and how far it reaches.
export const LOOK = { bottom: 0.52, vign: 0.42, rays: 0.17, crown: 0.16, shade: 0.24, seeker: 0.2, seekerR: 44 };
const SLANT = 0.34;                // the beams lean: so many pixels to the left with every pixel down
const FADE = 0.986;                // what is left of a shadow one pixel farther down its beam
const FLOOD_DARK = 80;             // the flood's dark reaches this far above it
const GATHER = 0.4;                // a string that holds him takes this much of all other light
const AIR = 30;                    // specks that drift in the air
const SWELL = 24;                  // a swelling flood glows violet this far above its surface
const VEIL_GLOW = 26;              // the veil above a string glows this far into the dark below it
const GOLD = '#D4C69C', PALE = '#F0F2E8', EMBER = [255, 138, 58];
// What is light itself in the shaft, or a sign that must be read, and is never dimmed: the
// cores of points and nodes, the thread of a string, the light of the Shell and of the Visor's
// flame, and the muted grey of the line of the best height and of the flood's gleam. (The aim
// and the path of the visor are drawn after the light, aim.js.)
export const SELF = ['#ABE3D9', '#F0F2E8', '#91CBDE', '#D6EDF5', '#F5FAFD', '#8A919E'];
const SELF_PX = SELF.map(col);

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const tones = new Map();
function tone(hex) { let c = tones.get(hex); if (!c) { c = rgbOf(hex); tones.set(hex, c); } return c; }      // the colours of sparks: a few, asked for often
const smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

// What the light remembers between pictures: the short lights of events, and the last string
// that let go (its tick, its stage, where he was and how high it hangs).
export function makeLight() { return { lights: [], release: null }; }

export function lightEvents(lt, events, st) {
  const flash = (e, r, hex, s, life) => lt.lights.push({ x: e.x, y: e.y, r, c: rgbOf(hex), s, life, t: 0 });
  for (const e of events) {
    if (e.type === 'land' && e.fresh) flash(e, e.clean ? 30 : 22, e.clean ? '#ABE3D9' : PALE, 0.3, 14);
    else if (e.type === 'launch' && e.wound) flash(e, 24, PALE, 0.25, 10);
    else if (e.type === 'mote') flash(e, 14, '#D6EDF5', 0.3, 10);
    else if (e.type === 'mult') flash(e, 52, '#ABE3D9', 0.4, 24);
    else if (e.type === 'powerup') flash(e, 46, powerTones(e.kind)[2], 0.5, 28);      // in the light of its kind
    else if (e.type === 'shell') flash(e, 40, '#91CBDE', 0.5, 20);
    else if (e.type === 'hurt') flash(st.seeker, 56, '#AD2E41', 0.45, 20);
    else if (e.type === 'fuse') flash(e, 20, BOMB.halo, 0.3, 10);
    else if (e.type === 'blast') flash(e, 66, BOMB.spark, 0.6, 26);      // a bomb lights up the shaft around it
    else if (e.type === 'stage') {
      const g = st.gates.find((q) => q.stage === e.stage - 1);
      lt.release = { tick: st.tick, stage: e.stage - 1, x: st.seeker.x, y: g ? g.y : st.seeker.y };
    }
  }
}

// Once per simulation tick.
export function lightTick(lt) {
  if (!lt.lights.length) return;
  for (const l of lt.lights) l.t++;
  lt.lights = lt.lights.filter((l) => l.t < l.life);
}

// Beats since the last string let go, while its light lasts (two beats); otherwise −1.
function since(lt, st) {
  const r = lt && lt.release;
  if (!r || st.stage !== r.stage + 1) return -1;
  const beats = (st.tick - r.tick) / T.BEAT;
  return beats >= 0 && beats < 2 ? beats : -1;
}

// The colours to draw a run in: those of its stage, and for a beat and a half after a string
// has let go those of the stage before, turning into them in 16 steps.
export function litPalette(lt, st, y) {
  const now = paletteAt(st.stage, y), beats = since(lt, st);
  if (beats < 0 || beats >= 1.5) return now;
  const t = Math.floor(smooth(beats / 1.5) * 16) / 16, old = paletteAt(lt.release.stage, y);
  const mixed = { ...now, rock: now.rock.map((c, i) => hexMix(old.rock[i], c, t)) };
  for (const k of ['bg', 'far', 'wall', 'wallRim', 'accent', 'glow']) mixed[k] = hexMix(old[k], now[k], t);      // not sky: the light of the new stage falls in at once
  return mixed;
}

// The buffers of one size of picture: dark is the share of its own colour a pixel keeps, ray
// the light of the sky it gets, r, g, b the coloured light that is added; mask marks rock,
// shadow what a beam has lost on its way.
let buf = null;
function buffers(w, h) {
  if (!buf || buf.w !== w || buf.h !== h) {
    const n = w * h;
    buf = { w, h, dark: new Float32Array(n), ray: new Float32Array(n), r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n), mask: makeFb(w, h), shadow: new Float32Array(n), band: new Float32Array(w + h + 8), vx: new Float32Array(w) };
    for (let x = 0; x < w; x++) { const s = Math.abs(x + 0.5 - w / 2) / (w / 2); buf.vx[x] = 1 - LOOK.vign * s * s * s; }      // what the walls leave of the light
  }
  return buf;
}

// A round light: adds its colour and gives what it reaches its own colours back (lift).
function glow(lm, cx, cy, rad, c, s, lift = 1) {
  const x0 = Math.max(0, Math.floor(cx - rad)), x1 = Math.min(lm.w - 1, Math.ceil(cx + rad));
  const y0 = Math.max(0, Math.floor(cy - rad)), y1 = Math.min(lm.h - 1, Math.ceil(cy + rad));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = (dx * dx + dy * dy) / (rad * rad);
    if (d >= 1) continue;
    const f = (1 - d) * (1 - d), i = y * lm.w + x;
    lm.r[i] += c[0] * s * f; lm.g[i] += c[1] * s * f; lm.b[i] += c[2] * s * f;
    if (lm.dark[i] < 1) lm.dark[i] += (1 - lm.dark[i]) * Math.min(1, f * lift);
  }
}

// What drifts in the air of a shaft, seen from top in a picture h high: at most 30 specks in
// three depths, each with its place in the world, moving on the 12 fps grid. Returns
// [{ x, y, c, tail }]: c its colour, tail the row of its short tail (near ones) or null.
// Nothing drifts in the fog of the flood.
export function airAt(st, top, h, pal) {
  const kind = pal.drift, out = [];
  if (!kind) return out;
  const frame = Math.floor(st.tick / T.ANIM), sec = frame / 12, span = h + 24, room = T.VIEW_W - 2 * T.WALL - 6, floodY = st.flood.y - top;
  for (let i = 0; i < AIR; i++) {
    const h1 = hash2(i, 41), h2 = hash2(i, 43), depth = 0.45 + (h1 % 3) * 0.25;
    if (kind.blink && (frame + (h2 >>> 6)) % 9 > 2) continue;
    const y = Math.floor(((((h2 % span) - top * depth + kind.vy * sec * depth) % span) + span) % span - 12);
    const x = Math.max(T.WALL + 1, Math.min(T.VIEW_W - T.WALL - 2, T.WALL + 3 + (h1 >>> 3) % room + Math.round(Math.sin(sec * 0.8 + i * 1.7) * kind.sway * depth)));      // it sways, but never into the wall
    if (y > floodY - 6) continue;
    const near = depth > 0.9;
    out.push({ x, y, c: kind.tones[near ? 1 : (h1 >>> 9) % 3 === 0 ? 2 : 0], tail: near && !kind.blink ? { y: y + (kind.vy < 0 ? 1 : -1), c: kind.tones[0] } : null });
  }
  return out;
}

// The light of a string: along its band (a V while it holds him), at its nodes, and the glow
// of the veil above it, which falls a little way into the dark below, in the light of the
// stage behind it.
function stringLight(lm, st, g, top, c, held, pulse) {
  const y = Math.floor(g.y) - top, left = T.NODE_X, right = T.VIEW_W - T.NODE_X, edge = y - T.CEIL_GAP, str = 0.17 * pulse * (1 + 0.6 * held);
  const along = (x0, y0, x1, y1) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4)); for (let i = 0; i <= n; i++) glow(lm, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 9 + 3 * held, c, str); };
  if (held > 0 && st.tether.stage === g.stage) {
    const kx = Math.floor(st.seeker.x), ky = Math.floor(st.seeker.y) - top;
    along(left, y, kx, ky); along(kx, ky, right, y);
  } else along(left, y, right, y);
  for (const x of [left, right]) glow(lm, x, y, 13 + 6 * held, c, 0.45 * pulse * (1 + held));
  for (let yy = Math.max(0, edge - 12); yy < Math.min(lm.h, edge + VEIL_GLOW); yy++) {      // it swells in over the clouds and fades below them
    const near = yy < edge + 6 ? (yy - edge + 12) / 18 : 1 - (yy - edge - 6) / (VEIL_GLOW - 6), f = 0.16 * (1 + 0.5 * held) * near * near;
    for (let x = 0; x < lm.w; x++) { const i = yy * lm.w + x; lm.r[i] += c[0] * f; lm.g[i] += c[1] * f; lm.b[i] += c[2] * f; }
  }
}

// After a string has let go: one bright moment, a column of light where he went, and the
// glow of the ring that widens across the shaft (fx.js draws the ring itself).
function releaseLight(lm, r, st, top, beats, c, soft) {
  const w = lm.w, flash = Math.max(0, 0.5 * (1 - beats / 0.3)) * (soft ? 1 / 3 : 1);
  if (flash > 0) for (let i = 0; i < w * lm.h; i++) { lm.r[i] += c[0] * flash; lm.g[i] += c[1] * flash; lm.b[i] += c[2] * flash; lm.dark[i] = Math.max(lm.dark[i], Math.min(1, 2 * flash)); }
  const half = 16 * (1 - beats / 2) + 2, str = 0.55 * (1 - beats / 2) ** 2;
  const y0 = Math.max(0, Math.floor(st.seeker.y) - top), y1 = Math.min(lm.h, Math.floor(r.y) - top + 30);
  for (let y = y0; y < y1; y++) for (let x = Math.max(0, Math.floor(r.x - half)); x < Math.min(w, r.x + half); x++) {
    const d = (x + 0.5 - r.x) / half, f = str * (1 - d * d), i = y * w + x;
    lm.r[i] += c[0] * f; lm.g[i] += c[1] * f; lm.b[i] += c[2] * f; lm.dark[i] = Math.min(1, lm.dark[i] + f);
  }
  if (beats >= 1.2) return;
  const rad = 8 + beats * 120, n = 40;
  for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n; glow(lm, r.x + Math.cos(a) * rad, r.y - top + Math.sin(a) * rad * 0.45, 7, c, 0.3 * (1 - beats / 1.2)); }
}

// fb holds the world as drawWorld left it, seen from top (the world y of its upper edge) in
// the colours pal. lt: the light's memory (null: none). soft: the setting that tones flashes
// down. parts: the particles of fx.js; those that glow light what is around them.
export function drawLight(fb, st, top, pal, lt = null, soft = false, parts = null) {
  top = Math.round(top);
  const w = fb.w, h = fb.h, lm = buffers(w, h), tick = st.tick, frame = Math.floor(tick / T.ANIM), sec = frame / 12;
  const sky = rgbOf(hexMix(pal.sky, GOLD, 0.45)), held = heldOf(st), beats = since(lt, st);
  const beat = 1 - (tick % T.BEAT) / T.BEAT, pulse = 0.8 + 0.2 * beat * beat;        // what glows swells on the beat
  const g = st.gates.find((q) => !q.open) || null;
  const surge = beats >= 0 ? 1 + 2.5 * (1 - beats / 2) : 1 + held, gather = 1 - GATHER * held;
  const seen = (y, m) => y - top > -m && y - top < h + m;

  // 1. what stands in the light: the rocks, and the veil above the next string
  const mask = lm.mask.px, sh = lm.shadow, band = lm.band, dark = lm.dark, ray = lm.ray, vx = lm.vx;
  mask.fill(0);
  for (const b of st.blocks) {
    const p = poseAt(b, st.clock);
    if (seen(p.y, 40)) rotRect(lm.mask, p.x, p.y - top, p.hw, p.hh, p.a, () => 1);
  }
  const edge = g ? Math.floor(g.y) - T.CEIL_GAP - top : -1e9, c0 = Math.max(0, edge - T.CEIL_H), c1 = Math.min(h, edge);
  for (let y = c0; y < c1; y++) mask.fill(1, y * w, (y + 1) * w);
  // A beam keeps its strength along its way, so it is one row of numbers: where the wide
  // beams stand now, and a few thin ones between them.
  const u0 = Math.floor(top * SLANT) + Math.floor(top * 0.2);
  for (let k = 0; k < band.length; k++) {
    const u = u0 + k;
    band[k] = Math.min(1, smooth((Math.sin(u * 0.045 + sec * 0.22) * 0.6 + Math.sin(u * 0.11 - sec * 0.15 + 1.7) * 0.4 - 0.1) / 0.45) * 0.85 + smooth((Math.sin(u * 0.19 + sec * 0.3) - 0.55) / 0.45) * 0.15);
  }

  // 2. the shaft in one pass: bright above, dark below and at the walls, a glow at the upper
  // edge, the dark the flood throws upward, the beams, and the shadows the rocks throw down them.
  // ray is the light of the sky a pixel gets; r, g, b take the coloured lights that follow.
  const crownMax = LOOK.crown * (0.35 + 0.65 * stageProgress(st)) * surge, rays = LOOK.rays * surge, fy = st.flood.y - top, leanTop = Math.floor(top * SLANT);
  lm.r.fill(0); lm.g.fill(0); lm.b.fill(0);
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1), up = Math.max(0, 1 - v / 0.5), crown = crownMax * up * up;
    const flood = y >= fy - FLOOD_DARK ? 0.55 + 0.45 * Math.max(0.3, Math.min(1, (fy - y) / FLOOD_DARK)) : 1;
    const base = (1 + (LOOK.bottom - 1) * Math.pow(v, 1.3)) * gather * flood;
    const lean = Math.floor((y + top) * SLANT), shift = lean - Math.floor((y - 1 + top) * SLANT);      // the beam steps a pixel to the left here
    const beam = rays * Math.pow(1 - y / h, 1.4), k0 = lean - leanTop, row = y * w;
    for (let x = 0; x < w; x++) {
      const i = row + x, rock = mask[i], s = rock ? 1 : y > 0 && x + shift < w ? sh[i - w + shift] * FADE : 0;
      sh[i] = s;
      if (x < T.WALL || x >= w - T.WALL) { dark[i] = base * vx[x]; ray[i] = crown; continue; }      // no beam reaches into the walls
      const bd = band[x + k0];
      if (rock) { dark[i] = base * vx[x]; ray[i] = crown + beam * bd; }
      else { dark[i] = base * vx[x] * (1 - LOOK.shade * s * (0.4 + 0.6 * bd)); ray[i] = crown + beam * bd * (1 - s); }
    }
  }
  const swell = swellOf(st.flood);                        // before and in a swell its surface glows violet: the warning is not lost in its dark
  if (swell > 0) for (let y = Math.max(0, Math.floor(fy - SWELL)); y < Math.min(h, fy + 4); y++) {
    const near = 1 - Math.min(1, Math.abs(fy - y) / SWELL), f = swell * near * near;
    for (let x = 0; x < w; x++) { const i = y * w + x; lm.r[i] += 101 * 0.5 * f; lm.g[i] += 65 * 0.5 * f; lm.b[i] += 112 * 0.5 * f; dark[i] += (1 - dark[i]) * 0.8 * f; }
  }

  // the air: specks that drift, drawn before the light so that a beam lights them; none on rock or on him
  for (const a of airAt(st, top, h, pal)) {
    if (a.x < 0 || a.x >= w || a.y < 0 || a.y >= h || mask[a.y * w + a.x]) continue;
    if (st.mode !== 'dead' && Math.abs(a.x - st.seeker.x) < 8 && Math.abs(a.y + top - st.seeker.y) < 10) continue;
    pset(fb, a.x, a.y, col(a.c));
    if (a.tail && !mask[Math.max(0, Math.min(h - 1, a.tail.y)) * w + a.x]) pset(fb, a.x, a.tail.y, col(a.tail.c));
  }

  // 3. what glows: points of light, power-ups, growths, the flashes of events, the seeker
  const pale = 1 - 0.6 * rgbOf(pal.bg)[1] / 128, glowC = rgbOf(pal.glow).map((v) => v * pale);      // on pale ground the points glow less
  for (const m of st.motes) if (seen(m.y, 10)) glow(lm, m.x, m.y - top, 8, glowC, 0.28 * ((frame + m.id) % 4 < 2 ? 1 : 0.7));
  // every power-up glows in its own light
  for (const p of st.powerups) if (seen(p.y, 20)) glow(lm, p.x, p.y - top, 18, tone(powerTones(p.kind)[2]), 0.42 * pulse);
  for (const b of st.blocks) if (b.gift) { const p = poseAt(b, st.clock); if (seen(p.y, 20)) glow(lm, p.x, p.y - top, 20, tone(powerTones(b.gift)[2]), 0.42 * pulse); }
  for (const z of st.hazards) if (seen(z.y, 20)) {
    const kind = biomeOf(z.stage), tone = rgbOf(GROWTHS[kind].tones[kind === 3 ? 2 : 1]);
    glow(lm, z.side ? w - T.WALL - z.d / 2 : T.WALL + z.d / 2, z.y - top, 15, tone, 0.2 * (0.75 + 0.25 * Math.sin(sec * 2 + z.id)));
  }
  for (const e of st.enemies) if (seen(e.y, 20)) { const p = enemyAt(e, st.clock); glow(lm, p.x, p.y - top, 13, sky, 0, 0.8); }      // never lost in the dark
  for (const b of st.blocks) if (b.kind === 'bomb') {      // an ember bomb glows faintly at rest, and brighter as its fuse burns down
    const p = poseAt(b, st.clock), h = bombHeat(b);
    if (seen(p.y, 30)) glow(lm, p.x, p.y - top, 15 + 12 * h.burnt, EMBER, b.fuse >= 0 ? (0.12 + 0.3 * h.burnt) * (h.flare ? 1.5 : 1) : 0.05, 0.35);
  }
  if (lt) for (const l of lt.lights) glow(lm, l.x, l.y - top, l.r * (0.6 + 0.4 * l.t / l.life), l.c, l.s * (1 - l.t / l.life));
  if (parts) for (const p of parts) if (p.glow && seen(p.y, 6)) glow(lm, p.x, p.y - top, 5, tone(p.c), 0.25, 0.5);
  const k = st.seeker;
  if (st.mode !== 'dead') glow(lm, k.x, k.y - top, LOOK.seekerR * (1 + 0.9 * held), [185, 168, 123], LOOK.seeker * (1 + 2 * held), 0.85);

  // 4. the veil above the next string keeps its own colours and grows brighter while the
  // string holds him; then the string below it and what has just let go
  const lift = 14 * held;
  for (let y = c0; y < c1; y++) for (let x = 0; x < w; x++) { const i = y * w + x; lm.r[i] = lm.g[i] = lm.b[i] = lift; ray[i] = 0; dark[i] = 1; }
  if (g && seen(g.y, 80)) stringLight(lm, st, g, top, rgbOf(hexMix(skyOf(g.stage + 1), PALE, 0.3)), held, pulse);
  if (beats >= 0) releaseLight(lm, lt.release, st, top, beats, rgbOf(hexMix(pal.sky, PALE, 0.4)), soft);

  // 5. the picture in that light: what lies in the dark turns towards a deep tone of the cave
  // (The bytes of the picture are red, green, blue, alpha, and they round and clamp what is written to them.)
  const [d0, d1, d2] = rgbOf(pal.bg).map((v) => v * 0.3), [k0, k1, k2] = sky, px = fb.px, bytes = fb.bytes, lr = lm.r, lg = lm.g, lb = lm.b, [s0, s1, s2, s3, s4, s5] = SELF_PX;
  for (let i = 0, j = 0; i < w * h; i++, j += 4) {
    const p = px[i];
    if (p & 0x80 && (p === s0 || p === s1 || p === s2 || p === s3 || p === s4 || p === s5)) continue;      // every one of them has a red of 128 or more
    const d = dark[i] < 1 ? dark[i] : 1, q = 1 - d, a = ray[i];
    bytes[j] = bytes[j] * d + d0 * q + k0 * a + lr[i];
    bytes[j + 1] = bytes[j + 1] * d + d1 * q + k1 * a + lg[i];
    bytes[j + 2] = bytes[j + 2] * d + d2 * q + k2 * a + lb[i];
  }
}
