// The star chart. ?scene=chart&air=0&ground=0&p=998513. window.z(units, yaw, pitch, [px, py]) settles the view there. Drag pans, right drag turns, wheel zooms.
import { Stars } from '../../src/space/stars.js';
import { Chart } from '../../src/space/chart.js';
import { sunsNear, place, isPrime } from '../../src/core/numbers.js';

export async function make(ctx) {
  const { pipe, params: P, onFrame } = ctx, stars = new Stars(pipe.renderer), chart = new Chart({ pipe, stars }); window.chart = chart; let p = Number(P.get('p') || 998513); while (!isPrime(p)) p++;
  // a journey so far, made up: always on to some sun not too near
  window.begin = (q, steps = 40) => { while (!isPrime(q)) q++; const path = [q]; let c = q; for (let i = 0; i < steps; i++) { const s = sunsNear(...place(c), 16, 40).filter((x) => x.d > 5 && !path.includes(x.n)); c = s[(i * 7 + 3) % Math.min(9, s.length)].n; path.unshift(c); }
    const here = place(q); chart.open({ p: q, visited: new Set(path), path, dist: (n) => { const a = place(n); return Math.hypot(a[0] - here[0], a[1] - here[1], a[2] - here[2]); }, reachOf: (n) => 14 + (n % 16 === 5 ? 9 : 0) }); return `${chart.can.size} in reach`; };
  console.log(window.begin(p)); const input = { pan: null, turn: null, zoom: 0, pointer: [0.5, 0.5] };
  window.z = (Z, yaw = 0, pitch = 0.62, ptr = [0.5, 0.5]) => { chart.zoomTo(Z); chart.yawT = yaw; chart.pitchT = pitch; input.pointer = ptr; for (let i = 0; i < 400; i++) chart.update(1 / 30, input); return JSON.stringify(chart.pick()); };
  const c = pipe.canvas; let drag = null; c.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, e.button]; }); addEventListener('pointerup', () => { drag = null; }); c.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointermove', (e) => { input.pointer = [e.clientX / innerWidth, e.clientY / innerHeight]; if (drag) { const d = [(e.clientX - drag[0]) / innerHeight, (e.clientY - drag[1]) / innerHeight]; if (drag[2]) input.turn = d; else input.pan = d; drag[0] = e.clientX; drag[1] = e.clientY; } }); addEventListener('wheel', (e) => { input.zoom += e.deltaY / 100; });
  // brightest pixel of the picture before it is toned, for finding mistakes
  window.probe = () => { const w = pipe.w, h = pipe.h, b = new Uint16Array(w * h * 4), H = ctx.THREE.DataUtils.fromHalfFloat; draw(chart.scene); pipe.renderer.readRenderTargetPixels(pipe.rtB, 0, 0, w, h, b); let m = 0, at = 0, bad = 0, s = 0; for (let i = 0; i < w * h; i++) { const v = H(b[i * 4]); if (!isFinite(v)) { bad++; continue; } s += v; if (v > m) { m = v; at = i; } } return JSON.stringify({ max: m, x: at % w / w, y: 1 - Math.floor(at / w) / h, bad, mean: s / w / h }); };
  const draw = pipe.render.bind(pipe); pipe.render = () => {}; onFrame((dt) => { const t0 = performance.now(); chart.update(dt, input); window.chartMs = performance.now() - t0; input.pan = null; input.turn = null; input.zoom = 0; draw(chart.scene); });
}
