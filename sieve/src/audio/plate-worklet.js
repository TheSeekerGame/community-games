// The hall the music lives in: Jon Dattorro's plate ("Effect Design, Part 1", JAES 1997) with
// its two tank allpasses swept slowly, so the tail moves instead of standing still, and a few
// early reflections that circle the listener. From Low Pass (src/core/plate-worklet.js,
// MIT OR Apache-2.0), rewritten to be cheap: one buffer of a power of two per line, no calls
// in the loop. Decay and damping glide, so the room can grow and close while it sounds.
const BASE = 29761;                                              // the rate the design's lengths were written for
const LEN = [142, 107, 379, 277, 672, 4453, 1800, 3720, 908, 4217, 2656, 3163];

class Plate extends AudioWorkletProcessor {
  constructor() {
    super();
    const s = this.s = (sampleRate / BASE) * 1.6, line = (n) => { let p = 1; while (p < n) p *= 2; return new Float32Array(p); };
    this.L = LEN.map((n) => Math.round(n * s)); this.b = this.L.map((n) => line(n + 80 * s)); this.m = this.b.map((x) => x.length - 1);
    this.pre = line(sampleRate * 0.13); this.pm = this.pre.length - 1; this.w = 0; this.ph = 0; this.sp = 0;
    this.z = new Float64Array(7);                                // bandwidth, damping left and right, the two tanks' ends, their lows
    this.tl = [266, 2974, 1913, 1996, 1990, 187, 1066].map((n) => Math.round(n * s)); this.tr = [353, 3627, 1228, 2673, 2111, 335, 121].map((n) => Math.round(n * s));
    this.er = [0.013, 0.021, 0.029, 0.037, 0.047, 0.061].map((t, i) => [t * sampleRate, 0.55 - i * 0.06, i * 1.047]);
    this.now = { decay: 0.86, damping: 0.45, bandwidth: 0.55, early: 0.2, wet: 1 }; this.want = { ...this.now };
    this.port.onmessage = (e) => { for (const k in e.data) if (k in this.want) this.want[k] = e.data[k]; };
  }
  process(inputs, outputs) {
    const inp = inputs[0], oL = outputs[0][0], oR = outputs[0][1] || oL, n = oL.length, a = inp[0], b = inp[1] || a, N = this.now, W = this.want;
    for (const k in N) N[k] += (W[k] - N[k]) * 0.006;
    const [b0, b1, b2, b3, b4, b5, b6, b7, b8, b9, b10, b11] = this.b, [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11] = this.m, [l0, l1, l2, l3, l4, l5, l6, l7, l8, l9, l10, l11] = this.L;
    const pre = this.pre, pm = this.pm, z = this.z, tl = this.tl, tr = this.tr, decay = N.decay, keep = 1 - N.damping, bw = N.bandwidth, early = N.early, wet = N.wet * 0.6, d0 = Math.round(0.034 * sampleRate), exc = 11 * this.s;
    let w = this.w, bwz = z[0], lpL = z[1], lpR = z[2], outL = z[3], outR = z[4], loL = z[5], loR = z[6]; const kl = 1 - Math.exp(-6.2831853 * 260 / sampleRate), thin = 0.34;     // (the lows die sooner, or long notes pile up on the tank's own modes)
    // the slow movements, worked out once a block and drawn straight between
    const dp = 6.2831853 * 0.47 / sampleRate * n, e0 = Math.sin(this.ph) * exc, f0 = Math.sin(this.ph * 1.37 + 1.7) * exc; this.ph += dp; const e1 = Math.sin(this.ph) * exc, f1 = Math.sin(this.ph * 1.37 + 1.7) * exc; if (this.ph > 628.31853 * 100) this.ph = 0;
    this.sp += 6.2831853 * 0.17 / sampleRate * n; const er = this.er, E = 6; const at = this._at ||= new Int32Array(E), gl = this._gl ||= new Float32Array(E), gr = this._gr ||= new Float32Array(E);
    for (let i = 0; i < E; i++) { at[i] = Math.round(er[i][0]); const p = Math.sin(this.sp * 0.7 + er[i][2]); gl[i] = er[i][1] * (0.5 - p * 0.5) * early; gr[i] = er[i][1] * (0.5 + p * 0.5) * early; }
    for (let i = 0; i < n; i++, w = (w + 1) | 0) {
      pre[w & pm] = a ? (a[i] + b[i]) * 0.5 : 0;
      bwz += bw * (pre[(w - d0) & pm] - bwz) + 1e-18;
      let x = bwz, d, v;
      d = b0[(w - l0) & m0]; v = x - 0.75 * d; b0[w & m0] = v; x = d + 0.75 * v;
      d = b1[(w - l1) & m1]; v = x - 0.75 * d; b1[w & m1] = v; x = d + 0.75 * v;
      d = b2[(w - l2) & m2]; v = x - 0.625 * d; b2[w & m2] = v; x = d + 0.625 * v;
      d = b3[(w - l3) & m3]; v = x - 0.625 * d; b3[w & m3] = v; x = d + 0.625 * v;
      const k = i / n;
      // the left half of the tank
      let q = l4 + exc + e0 + (e1 - e0) * k, i0 = q | 0, fr = q - i0;
      d = b4[(w - i0) & m4] * (1 - fr) + b4[(w - i0 - 1) & m4] * fr; v = x + decay * outR + 0.7 * d; b4[w & m4] = v; b5[w & m5] = d - 0.7 * v;
      lpL += keep * (b5[(w - l5) & m5] - lpL);
      loL += kl * (lpL - loL);
      d = b6[(w - l6) & m6]; v = (lpL - thin * loL) * decay - 0.5 * d; b6[w & m6] = v; b7[w & m7] = d + 0.5 * v;
      const tL = b7[(w - l7) & m7];
      // the right half
      q = l8 + exc + f0 + (f1 - f0) * k; i0 = q | 0; fr = q - i0;
      d = b8[(w - i0) & m8] * (1 - fr) + b8[(w - i0 - 1) & m8] * fr; v = x + decay * outL + 0.7 * d; b8[w & m8] = v; b9[w & m9] = d - 0.7 * v;
      lpR += keep * (b9[(w - l9) & m9] - lpR);
      loR += kl * (lpR - loR);
      d = b10[(w - l10) & m10]; v = (lpR - thin * loR) * decay - 0.5 * d; b10[w & m10] = v; b11[w & m11] = d + 0.5 * v;
      outR = b11[(w - l11) & m11]; outL = tL;
      let yl = b9[(w - tl[0]) & m9] + b9[(w - tl[1]) & m9] - b10[(w - tl[2]) & m10] + b11[(w - tl[3]) & m11] - b5[(w - tl[4]) & m5] - b6[(w - tl[5]) & m6] - b7[(w - tl[6]) & m7];
      let yr = b5[(w - tr[0]) & m5] + b5[(w - tr[1]) & m5] - b6[(w - tr[2]) & m6] + b7[(w - tr[3]) & m7] - b9[(w - tr[4]) & m9] - b10[(w - tr[5]) & m10] - b11[(w - tr[6]) & m11];
      yl *= wet; yr *= wet;
      if (early > 0.001) for (let j = 0; j < E; j++) { const e = pre[(w - at[j]) & pm]; yl += e * gl[j]; yr += e * gr[j]; }
      oL[i] = yl; oR[i] = yr;
    }
    this.w = w; z[0] = bwz; z[1] = lpL; z[2] = lpR; z[3] = outL; z[4] = outR; z[5] = loL; z[6] = loR;
    return true;
  }
}
registerProcessor('sieve-plate', Plate);
