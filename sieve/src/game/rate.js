// How often a picture is made. No faster than the eye asks for: on a screen that shows 120 pictures a second every second one is enough, and one that nobody plays at is happy with half.
//   new Rate().due(now, want)   now: the browser's time for this picture, want: how many a second are wished for (60, or 30) -> whether to make one now
// Only whole steps of the screen's own beat, so the pace stays even: 60 of 120, 72 of 144, and all of 60, 75 or 90. How fast the screen is shows in the shortest gaps between its calls.
const N = 40;
export class Rate {
  constructor() { this.gaps = new Float32Array(N).fill(1000 / 60); this.sorted = new Float32Array(N); this.i = 0; this.last = this.at = -1e9; this.gap = 1000 / 60; }
  due(now, want = 60) {
    const g = now - this.last; this.last = now; if (g > 2 && g < 100) { this.gaps[this.i++ % N] = g; if (this.i % N === 0) { this.sorted.set(this.gaps); this.sorted.sort(); this.gap = this.sorted[N >> 2]; } }
    const every = Math.max(1, Math.floor(1000 / this.gap / want + 0.2)); if (now - this.at < (every - 0.5) * this.gap) return false; this.at = now; return true;
  }
}
