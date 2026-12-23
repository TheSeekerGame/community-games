// Runs past plants and counts what a player would call a flicker: await window.pops(speed m/s, seconds)
//   holes  near plants that were there a frame ago and are now drawn in part or not at all (worst frame, and sum over all frames)
//   jumps  plants anywhere in view that go from nothing to more than 35% in one frame, or back
// Works on the lists that are really drawn (planet._fill) and the same fades the shader uses. Used by dev/pops.test.sh
window.pops = async (speed = 8, secs = 6, turn = 0) => {
  const g = window.sieve, P = g.place.planet, T = P.terra, R = T.R, step = g.step; g.step = () => {}; const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const w = g.walker, up = w.up.clone(), look = w.view.clone().addScaledVector(up, -w.view.dot(up)).normalize(), pos = [...w.pos]; let t = P.now, prev = null, prevEye = null, holes = 0, worst = 0, jumps = 0, near = 0, fills = 0, ms = 0; const who = {};
  const fill = P._fill; P._fill = function (...a) { fills++; const t0 = performance.now(); fill.apply(this, a); ms += performance.now() - t0; };
  const cover = (L, l, d, o) => { const f = L.mat.uniforms.uFade.value, lim = L.arr[o + 7]; return lim > 1 ? (1 - ss(lim * 0.82, lim, d)) * (L.arr[o + 5] >= 2 ? ss(0, 1, P.now - Math.floor(L.arr[o + 5] / 2 - 1) / 32) : 1) : Math.min(ss(f.x, f.y, d), 1 - ss(f.z, f.w, d)); };
  const dt = 1 / 60, half = 0.62, N = secs * 60;
  for (let i = -90; i < N; i++) {
    t += dt; if (i > 0) { const l = Math.hypot(...pos), u = pos.map((v) => v / l); if (turn) look.applyAxisAngle(up, turn * dt); const k = look.x * u[0] + look.y * u[1] + look.z * u[2]; look.set(look.x - u[0] * k, look.y - u[1] * k, look.z - u[2] * k).normalize(); for (let q = 0; q < 3; q++) pos[q] += [look.x, look.y, look.z][q] * speed * dt; const m = Math.hypot(...pos), a = R + T.altAt(pos) + 1.7; for (let q = 0; q < 3; q++) pos[q] *= a / m; }
    P.update(dt, t, pos, look, { speed: i > 0 ? speed : 0, fov: 62, aspect: 1.6 }); await new Promise((r) => setTimeout(r, 4)); if (i < 0) continue;
    const now = new Map(); for (const sp of P.species) { if (!sp.lods) continue; sp.lods.forEach((L, l) => { for (let o = 0; o < L.G.instanceCount * 8; o += 8) { const A = P.anchor, x = L.arr[o] + A[0], y = L.arr[o + 1] + A[1], z = L.arr[o + 2] + A[2], dx = x - pos[0], dy = y - pos[1], dz = z - pos[2], d = Math.hypot(dx, dy, dz); if (d > 5 && (dx * look.x + dy * look.y + dz * look.z) / d < Math.cos(half)) continue; const k = `${sp.i}:${L.arr[o + 6]},${L.arr[o + 3]},${(L.arr[o + 5] % 2).toFixed(2)}`, c = cover(L, l, d, o), e = now.get(k); if (e) e[0] += c; else now.set(k, [c, d, sp, x, y, z]); } }); }
    if (prev) {
      let h = 0; for (const [k, e] of prev) { const dx = e[3] - pos[0], dy = e[4] - pos[1], dz = e[5] - pos[2], d = Math.hypot(dx, dy, dz); if (d < 1 || (dx * look.x + dy * look.y + dz * look.z) / d < Math.cos(half - 0.08)) continue; const c = now.get(k)?.[0] || 0; if (d < e[2].d[2] * 0.6) { near++; if (c < 0.9) { h++; const n = `${e[2].spec.role} ${d < 10 ? '<10m' : d < 30 ? '10-30m' : '>30m'}`; who[n] = (who[n] || 0) + 1; } } if (e[0] - c > 0.35) jumps++; }
      for (const [k, e] of now) if (!prev.has(k) && e[0] > 0.35 && e[1] > 1 && ((e[3] - prevEye[0]) * look.x + (e[4] - prevEye[1]) * look.y + (e[5] - prevEye[2]) * look.z) / e[1] > Math.cos(turn ? half - 0.3 : half - 0.08)) { jumps++; const n = `new ${e[2].spec.role} ${e[1] > 100 ? '>100m' : '<100m'}`; who[n] = (who[n] || 0) + 1; }
      holes += h; worst = Math.max(worst, h);
    }
    prev = now; prevEye = [...pos];
  }
  delete P._fill; g.step = step; return { speed, holesPerFrame: +(holes / N).toFixed(2), nearPerFrame: Math.round(near / N), worst, jumps, fills, fillMs: +(ms / fills).toFixed(2), who };
};
