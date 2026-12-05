// The page behind `node tools/music.mjs render`: renders every job with the real worklet in an
// OfflineAudioContext, faster than real time, and sends the WAV files back to the tool.
import { createMusic } from '../src/music/player.js';
import { compile, byNumber } from '../src/music/index.js';
import { GatedLoudness } from '../vendor/seeker-audio/js/audio/loudness.js';

const SR = 48000;
const log = (s) => { document.getElementById('log').textContent += `${s}\n`; };
const post = (url, body) => fetch(url, { method: 'POST', body });

// 16-bit stereo WAV
function wav(left, right) {
  const n = left.length, bytes = new DataView(new ArrayBuffer(44 + n * 4));
  const text = (o, s) => { for (let i = 0; i < s.length; i++) bytes.setUint8(o + i, s.charCodeAt(i)); };
  text(0, 'RIFF'); bytes.setUint32(4, 36 + n * 4, true); text(8, 'WAVE'); text(12, 'fmt ');
  bytes.setUint32(16, 16, true); bytes.setUint16(20, 1, true); bytes.setUint16(22, 2, true); bytes.setUint32(24, SR, true);
  bytes.setUint32(28, SR * 4, true); bytes.setUint16(32, 4, true); bytes.setUint16(34, 16, true); text(36, 'data'); bytes.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) {
    bytes.setInt16(44 + i * 4, Math.round(Math.max(-1, Math.min(1, left[i])) * 32767), true);
    bytes.setInt16(46 + i * 4, Math.round(Math.max(-1, Math.min(1, right[i])) * 32767), true);
  }
  return bytes.buffer;
}

async function run(job) {
  const ctx = new OfflineAudioContext(2, Math.round(job.seconds * SR), SR);
  const music = await createMusic(ctx, { offline: true, decks: job.decks.map((n) => compile(byNumber(n))), script: job.script });
  // behind the master the controls of the game: its low-pass and its level. Open, the low-pass
  // stands at half the sample rate, where it lets everything through untouched; anywhere below
  // it shifts phases, and the peaks of a limited signal then rise above the limit.
  const tone = ctx.createBiquadFilter(), gain = ctx.createGain();
  tone.type = 'lowpass'; tone.frequency.value = SR / 2; tone.Q.value = 0.5;
  music.output.connect(tone); tone.connect(gain); gain.connect(ctx.destination);
  for (const c of job.curves) {
    const param = c.param === 'tone' ? tone.frequency : gain.gain;
    param.setValueAtTime(c.from, c.at);
    if (c.exp) param.exponentialRampToValueAtTime(c.to, c.at + c.over); else param.linearRampToValueAtTime(c.to, c.at + c.over);
  }
  const began = performance.now(), buffer = await ctx.startRendering(), took = (performance.now() - began) / 1000;
  // a sample may begin later than the song (from, in seconds)
  const cut = Math.round((job.from || 0) * SR), left = buffer.getChannelData(0).subarray(cut), right = buffer.getChannelData(1).subarray(cut), meter = new GatedLoudness(SR);
  let peak = 0;
  for (let p = 0; p < left.length; p += 128) {
    const n = Math.min(128, left.length - p);
    meter.add(left.subarray(p, p + n), right.subarray(p, p + n), n);
    for (let i = p; i < p + n; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  await post(`/save?name=${encodeURIComponent(job.file)}`, wav(left, right));
  return { file: job.file, seconds: job.seconds - (job.from || 0), peak, loudness: meter.db, took };
}

const jobs = await (await fetch('/jobs')).json();
for (const job of jobs) {
  let result;
  try { result = await run(job); log(`${result.file}  peak ${result.peak.toFixed(3)}  loudness ${result.loudness.toFixed(1)} dB  ${result.took.toFixed(1)} s`); }
  catch (e) { result = { file: job.file, error: String(e && e.message || e) }; log(`${job.file}  FAILED: ${result.error}`); }
  await post('/report', JSON.stringify(result));
}
await post('/done', '');
log('done');
