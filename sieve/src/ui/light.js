// How light the picture is behind the words, so they can be pale on the dark and ink on the
// pale. Six thin rows of the finished picture are read back about twice a second, without
// waiting for the graphics card (a fence is asked, never waited for).
//   light.at(x0, x1, y) -> 0..1, fractions of the window
const ROWS = [0.06, 0.15, 0.29, 0.5, 0.7, 0.9];
export class Light {
  constructor(canvas) { this.cv = canvas; this.t = -1; this.sums = null; this.n = 0; this.fence = null; this.fresh = 0; }
  tick(dt) {                                                   // from the game's own frame, before it draws: the reading happens just after
    this.t += dt; if (!this.cv || this.off) return; if (this.fence) { this._take(); return; } if (this.t < 0.45) return; this.t = 0; queueMicrotask(() => { try { this._ask(); } catch { this.off = true; } });
  }
  _ask() {
    const w = this.cv.width, h = this.cv.height; if (w < 8 || h < 8) return;
    if (!this.gl && !this.c2) { this.gl = this.cv.getContext('webgl2'); if (!this.gl) this.c2 = this.cv.getContext('2d'); if (!this.gl && !this.c2) { this.off = true; return; } }
    if (this.c2) { const all = new Uint8Array(w * 4 * ROWS.length); ROWS.forEach((r, i) => all.set(this.c2.getImageData(0, Math.floor(r * h), w, 1).data, i * w * 4)); this._read(all, w); return; }
    const gl = this.gl; if (gl.isContextLost() || gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)) return; const size = w * 4 * ROWS.length;
    if (!this.pbo || this.size !== size) { if (this.pbo) gl.deleteBuffer(this.pbo); this.pbo = gl.createBuffer(); this.size = size; this.w = w; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, size, gl.STREAM_READ); this.buf = new Uint8Array(size); } else gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
    ROWS.forEach((r, i) => gl.readPixels(0, Math.min(h - 1, Math.floor((1 - r) * h)), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, i * w * 4)); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
  _take() { const gl = this.gl, s = gl.clientWaitSync(this.fence, 0, 0); if (s === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(this.fence); this.fence = null; if (s === gl.WAIT_FAILED) return; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.buf); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this._read(this.buf, this.w); }
  _read(d, w) { if (!this.sums || this.n !== w) { this.n = w; this.sums = ROWS.map(() => new Float32Array(w + 1)); } for (let r = 0, i = 0; r < ROWS.length; r++) { const s = this.sums[r]; for (let x = 0; x < w; x++, i += 4) s[x + 1] = s[x] + (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255; } this.fresh++; }
  at(x0, x1, y) { if (!this.sums) return 0; const n = this.n, a = Math.max(0, Math.min(n - 1, Math.floor(x0 * n))), b = Math.max(a + 1, Math.min(n, Math.ceil(x1 * n))); let r = 0; for (let i = 1; i < ROWS.length; i++) if (Math.abs(ROWS[i] - y) < Math.abs(ROWS[r] - y)) r = i; return (this.sums[r][b] - this.sums[r][a]) / (b - a); }
}
