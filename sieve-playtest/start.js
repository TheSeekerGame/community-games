// The playtest: the same game, and with the player's yes, notes about what happens in it. Without a yes nothing is loaded or kept.
import { Watch, store, me, filesOf } from './watch.js';
import { notes } from './notes.js';
const YES = 'playtest.yes', VERSION = document.documentElement.dataset.version || '', box = document.getElementById('ask');
const load = () => import('../sieve/src/main.js');
async function play() {
  box.remove(); document.getElementById('quietly').hidden = false; const started = load(); let w = null; const early = [], note = (e) => early.push(e.error?.stack || e.reason?.stack || e.message || e.reason); addEventListener('error', note); addEventListener('unhandledrejection', note);
  const post = new Worker(new URL('./courier.js', import.meta.url), { type: 'module' }); post.postMessage({ sk: me().sk }); post.onmessage = (m) => { if (m.data.forgot !== undefined) forgot(m.data.forgot); else w?.answer(m.data); };
  await started.catch(note); const g = window.sieve; for (let i = 0; i < 600 && !g?.bus; i++) await new Promise((r) => setTimeout(r, 100)); if (!g?.bus) return; const files = await Promise.race([filesOf(performance.getEntriesByType('resource').map((e) => e.name)), new Promise((r) => setTimeout(() => r([]), 3000))]); w = window.watch = new Watch(g, (p) => post.postMessage(p), { version: VERSION, files }); removeEventListener('error', note); removeEventListener('unhandledrejection', note); for (const e of early) w.error(e); let quiet = null; notes(g, w).then((f) => { quiet = f; }).catch((e) => w.error(e?.stack || e));
  // the way out: in the pause menu
  const out = document.getElementById('stop'); setInterval(() => { out.hidden = !g.ui?.busy || !g.started; }, 300); let sure = false; out.onclick = () => { if (!sure) { sure = true; out.textContent = 'Stop sharing and delete my data? Press again'; setTimeout(() => { sure = false; out.textContent = 'Stop sharing data'; }, 5000); return; } out.disabled = true; out.textContent = 'Deleting'; quiet?.(); w.end(); store.drop(YES); post.postMessage({ forget: true }); setTimeout(() => forgot(false), 30000); };
}
let gone = false; function forgot() { if (gone) return; gone = true; location.href = '../sieve/'; }
if (store.get(YES) === 1) play(); else { box.hidden = false; document.getElementById('yes').onclick = () => { store.set(YES, 1); play(); }; document.getElementById('yes').focus(); }
