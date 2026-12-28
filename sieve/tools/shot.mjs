// Look at the game without a window: runs a page in headless Chrome (its own temporary
// profile), waits for it, runs steps, saves PNGs, prints console output and errors.
//
//   node tools/shot.mjs <page?query> [out.png] [--size 1280x720] [--wait 1500] [--dpr 1]
//        [--ready "js expression"] [--eval "js"] [--timeout 60] [--quiet]
//        [--steps steps.json]
//
// --ready  waits (up to --timeout s) until the expression is truthy; default window.READY
//          if the page sets window.READY = false early, else just the load event.
// --eval   runs after ready (async allowed: "await ..." works), result printed as JSON.
// --steps  a JSON array: [{ "eval": "js", "wait": 500, "shot": "a.png" }, ...]: one page,
//          many pictures. Much cheaper than many runs. In a step also: "click" or "hover": a selector or [x, y], with a real mouse;
//          "press": a key code as KeyE, on a real keyboard. A page can hear these wrongly when it hears calls from "eval" rightly.
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile, readFile, mkdir } from 'node:fs/promises';
import { writeFileSync, readFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { serve } from './serve.mjs';

const args = process.argv.slice(2), pos = [], opt = {};
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) { const k = args[i].slice(2); opt[k] = (args[i + 1] === undefined || args[i + 1].startsWith('--')) ? true : args[++i]; } else pos.push(args[i]);
}
const [page = 'index.html', out = null] = pos;
const [W, H] = String(opt.size || '1280x720').split('x').map(Number);
const timeout = Number(opt.timeout || 60) * 1000;
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// at most two of these at once on this machine: others wait their turn
const LOCKS = join(tmpdir(), 'sieve-shot-locks'); await mkdir(LOCKS, { recursive: true });
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
let lock = null; const release = () => { if (lock) { try { unlinkSync(lock); } catch {} lock = null; } }; process.on('exit', release);
for (const t0 = Date.now(); !lock;) {
  for (let i = 0; i < 2 && !lock; i++) { const f = join(LOCKS, `${i}`); try { writeFileSync(f, String(process.pid), { flag: 'wx' }); lock = f; } catch { try { if (!alive(Number(readFileSync(f, 'utf8')))) unlinkSync(f); } catch {} } }
  if (!lock) { if (Date.now() - t0 > 240000) { console.error('shot: waited 4 minutes for a turn'); process.exit(3); } await sleep(250 + Math.random() * 300); }
}
const server = await serve(0);
const base = opt.base || `http://127.0.0.1:${server.address().port}/`;      // --base url: a page served by somebody else
const profile = await mkdtemp(join(tmpdir(), 'sieve-shot-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${W},${H}`,
  '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars',
  '--disable-background-networking', '--disable-extensions', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let failed = false;
const finish = async (code) => {
  chrome.kill(); server.close(); server.closeAllConnections?.();
  await sleep(150);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  process.exit(code);
};
const hard = setTimeout(() => { console.error('shot: gave up (timeout)'); finish(2); }, timeout + 45000);
hard.unref?.();
try {
  const port = await new Promise((ok, no) => {
    let buf = '';
    const t = setTimeout(() => no(new Error('chrome did not start')), 40000);
    chrome.stderr.on('data', (d) => { buf += d; const m = buf.match(/ws:\/\/127\.0\.0\.1:(\d+)\//); if (m) { clearTimeout(t); ok(m[1]); } });
    chrome.on('exit', () => no(new Error('chrome exited')));
  });
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const wait = new Map(); let loaded;
  const onload = new Promise((r) => { loaded = r; });
  const say = (kind, text) => { if (kind === 'error') failed = true; if (!opt.quiet || kind === 'error') console.log(`[${kind}] ${text}`); };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { const p = wait.get(m.id); wait.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); return; }
    if (m.method === 'Page.loadEventFired') loaded();
    if (m.method === 'Runtime.consoleAPICalled') say(m.params.type, m.params.args.map((a) => a.value ?? a.description ?? a.unserializableValue ?? JSON.stringify(a.preview?.properties?.map((p) => `${p.name}:${p.value}`))).join(' ').slice(0, 3000));
    if (m.method === 'Runtime.exceptionThrown') { const x = m.params.exceptionDetails; say('error', `${x.exception?.description || x.text} (${x.url || ''}:${x.lineNumber})`.slice(0, 3000)); }
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error" && !/favicon/.test(m.params.entry.url || "")) say('error', `${m.params.entry.text} ${m.params.entry.url || ''}`);
  };
  const send = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: `(async () => { return (${expr}); })()`, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) {   // statements rather than an expression
      const r2 = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r2.exceptionDetails) throw new Error(r2.exceptionDetails.exception?.description || r2.exceptionDetails.text);
      return r2.result.value;
    }
    return r.result.value;
  };
  const shot = async (file) => {
    const { data } = await send('Page.captureScreenshot', { format: file.endsWith('.jpg') ? 'jpeg' : 'png', ...(file.endsWith('.jpg') ? { quality: 88 } : {}) });
    await mkdir(dirname(resolve(file)), { recursive: true });
    await writeFile(file, Buffer.from(data, 'base64'));
    console.log(`saved ${file}`);
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: Number(opt.dpr || 1), mobile: false });
  await send('Page.navigate', { url: base + page });
  await Promise.race([onload, sleep(timeout)]);
  const t0 = Date.now(), ready = opt.ready || '(window.READY === undefined || window.READY)';
  let ok = false;
  while (Date.now() - t0 < timeout) { ok = await js(`!!(${ready})`).catch(() => false); if (ok || failed && Date.now() - t0 > 8000) break; await sleep(150); }
  if (!ok) console.log(`shot: not ready after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (opt.eval) console.log('eval:', JSON.stringify(await js(opt.eval)));
  await sleep(Number(opt.wait ?? 600));
  if (opt.steps) for (const s of JSON.parse(await readFile(opt.steps, 'utf8'))) {
    const to = s.click || s.hover; if (to) {
      const p = Array.isArray(to) ? to : await js(`(() => { const e = document.querySelector(${JSON.stringify(to)}); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); if (!p) { failed = true; console.log(`nothing to click: ${to}`); continue; }
      const m = (type, more = {}) => send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], ...more }); await m('mouseMoved'); if (s.click) { await m('mousePressed', { button: 'left', buttons: 1, clickCount: 1 }); await m('mouseReleased', { button: 'left', clickCount: 1 }); }
    }
    if (s.press) { const k = { code: s.press, key: s.press.replace(/^Key|^Digit/, '').toLowerCase(), windowsVirtualKeyCode: s.press.length < 7 ? s.press.at(-1).charCodeAt(0) : 0 }; await send('Input.dispatchKeyEvent', { type: 'keyDown', ...k }); await sleep(60); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...k }); }
    if (s.eval) { const v = await js(s.eval); if (v !== undefined && v !== null) console.log('eval:', JSON.stringify(v)); }
    await sleep(s.wait ?? 300);
    if (s.shot) await shot(s.shot);
  }
  if (out) await shot(out);
  await finish(failed ? 1 : 0);
} catch (e) { console.error('shot:', e.message); await finish(2); }
