// A worker, so that the game never waits for it: takes packets, shuts them, signs them and hands them to the relays.
// in:  { sk } first; { n, data } a packet; { forget: true }      out: { n, ok }, { forgot: true }
import { publicKey, sign, sha256, hex, unhex } from './schnorr.js';
import { READER, KIND, TAG, DAYS, RELAYS, keyFor, shut } from './seal.js';
let sk = null, pk = '', key = null, turn = Promise.resolve(); const ENOUGH = 2, socks = new Map(), waits = new Map();
const secs = () => Math.floor(Date.now() / 1000);
function sock(url) {
  let s = socks.get(url); if (s && (s.ws.readyState < 2 || Date.now() < s.again)) return s; const fails = s?.fails || 0; s = { url, fails, again: 0, ws: null }; socks.set(url, s); const ws = s.ws = new WebSocket(url);
  s.open = new Promise((r) => { const no = setTimeout(() => { ws.close(); r(false); }, 7000); ws.onopen = () => { clearTimeout(no); s.fails = 0; r(true); }; ws.onerror = ws.onclose = () => { clearTimeout(no); if (!s.again) { s.fails++; s.again = Date.now() + Math.min(300, 5 * 2 ** s.fails) * 1000; } r(false); }; });
  ws.onmessage = (m) => { let d; try { d = JSON.parse(m.data); } catch { return; } const id = d[0] === 'OK' ? `${url} ${d[1]}` : d[0] === 'EVENT' || d[0] === 'EOSE' ? `${url} ${d[1]}` : null, f = id && waits.get(id); if (f) f(d); }; return s;
}
async function give(url, ev) { const s = sock(url); if (!(await s.open) || s.ws.readyState !== 1) return false; return new Promise((r) => { const id = `${url} ${ev.id}`, end = (ok) => { waits.delete(id); clearTimeout(no); r(ok); }, no = setTimeout(() => end(false), 8000); waits.set(id, (d) => end(!!d[2])); try { s.ws.send(JSON.stringify(['EVENT', ev])); } catch { end(false); } }); }
async function event(kind, tags, content) { const e = { pubkey: pk, created_at: secs(), kind, tags, content }; e.id = hex(await sha256(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]))); e.sig = hex(await sign(unhex(e.id), sk)); return e; }
// two relays are enough; the others are asked only when one of these does not answer
async function send(ev, enough = ENOUGH) { let ok = 0; const left = RELAYS.slice(); while (ok < enough && left.length) { const now = left.splice(0, enough - ok); ok += (await Promise.all(now.map((u) => give(u, ev)))).filter(Boolean).length; } return ok; }
async function mine(url) { const s = sock(url); if (!(await s.open)) return []; return new Promise((r) => { const ids = [], id = `${url} mine`, end = () => { waits.delete(id); r(ids); }; setTimeout(end, 5000); waits.set(id, (d) => (d[0] === 'EVENT' ? ids.push(d[2].id) : end())); s.ws.send(JSON.stringify(['REQ', 'mine', { authors: [pk], kinds: [KIND], limit: 2000 }])); }); }
onmessage = (m) => {
  const d = m.data; turn = turn.then(async () => {
    if (d.sk) { sk = unhex(d.sk); pk = hex(publicKey(sk)); key = await keyFor(sk, READER); return; }
    if (d.forget) { const all = [...new Set((await Promise.all(RELAYS.map(mine))).flat())]; await send(await event(KIND, [['t', TAG], ['expiration', String(secs() + DAYS * 86400)]], await shut(key, { forget: 1 }))); for (let i = 0; i < all.length; i += 200) { const ev = await event(5, all.slice(i, i + 200).map((id) => ['e', id]), ''); await Promise.all(RELAYS.map((u) => give(u, ev))); } postMessage({ forgot: true }); return; }
    const ok = await send(await event(KIND, [['t', TAG], ['expiration', String(secs() + DAYS * 86400)]], await shut(key, d.data))); postMessage({ n: d.n, ok: ok > 0 });
  }).catch(() => { if (d.n !== undefined) postMessage({ n: d.n, ok: false }); else if (d.forget) postMessage({ forgot: false }); });
};
