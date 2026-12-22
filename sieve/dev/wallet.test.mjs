// The wallet: asked for an address and for nothing else. A pretend wallet, a pretend chain.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { Wallet, clean, short } from '../src/crew/wallet.js';
import { Chain, SEEKER_NET } from '../src/crew/chain.js';
setInterval(() => {}, 1000);      // the chain's own timers do not keep a program alive
let bad = 0; const A = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } };
const ME = '0x' + 'Ab'.repeat(20), YOU = '0x' + 'cd'.repeat(20), kept = { v: null }, store = { load: () => kept.v, save: (v) => { kept.v = v && JSON.parse(JSON.stringify(v)); } };
class Purse extends EventTarget { constructor(a) { super(); this.a = a; this.asked = []; this.on = (k, f) => { this.f = f; }; this.removeListener = () => { this.f = null; }; } async request(r) { this.asked.push(r.method); if (this.no) throw Object.assign(new Error('no'), { code: 4001 }); return [this.a]; } }
A(clean(' ' + ME + ' ') === ME.toLowerCase() && !clean('0x12') && !clean('javascript:alert(1)') && short(ME.toLowerCase()) === '0xabab\u2026abab', 'addresses');

// a chain whose answers are made here: who holds what
const holds = new Map([[3, ME], [29, ME], [1112, ME], [2222, ME], [7, YOU]]), sent = []; let gone = false, lie = 0;
const word = (n) => BigInt(n).toString(16).padStart(64, '0');
const fetch = async (url, o) => {
  if (gone) throw new Error('gone'); const b = JSON.parse(o.body); sent.push(b.method); const hex = b.params[0].data.slice(10), n = Number(BigInt('0x' + hex.slice(64, 128))), base = 128, out = [];
  for (let i = 0; i < n; i++) { const off = Number(BigInt('0x' + hex.slice(base + i * 64, base + i * 64 + 64))) * 2 + base; A('0x' + hex.slice(off + 24, off + 64) === SEEKER_NET.toLowerCase(), 'only SEEKER NET is asked'); const d = hex.slice(off + 256), sel = d.slice(0, 8), arg = d.slice(8, 72); if (sel === '6352211e') { const h = holds.get(Number(BigInt('0x' + arg))); out.push(h ? h.slice(2).toLowerCase().padStart(64, '0') : null); } else { A(sel === '70a08231', 'balanceOf'); out.push(word([...holds.values()].filter((h) => h.slice(2).toLowerCase() === arg.slice(24)).length + lie)); } }
  let heads = '', tails = '', at = n * 32; for (const r of out) { heads += word(at); const t = word(r ? 1 : 0) + word(64) + word(r ? 32 : 0) + (r || ''); tails += t; at += t.length / 2; } return { ok: true, json: async () => ({ result: '0x' + word(32) + word(n) + heads + tails }) };
};
const chain = new Chain({ fetch, gap: 1, store: { load: () => null, save() {} } }), w = new Wallet({ chain, store, win: new EventTarget() }), purse = new Purse(ME); let said = 0; w.listen(() => said++);
A(w.state === 'none' && !w.address && sent.length === 0, 'nothing is asked before a button is pressed');
A((await w.connect(purse)).join() === '3,29,1112,2222' && w.state === 'ready' && said >= 2, 'yours: ' + w.tokens); A(purse.asked.join() === 'eth_requestAccounts', 'asked: ' + purse.asked); A(sent.length === 2 && sent.every((m) => m === 'eth_call'), 'two reads');
A(kept.v.address === ME.toLowerCase() && Object.keys(kept.v).join() === 'address,tokens', 'what is kept'); { const again = new Wallet({ chain, store, win: new EventTarget() }); A(again.state === 'ready' && again.tokens.length === 4, 'known at the next start, without asking the wallet'); }
purse.f([YOU]); await new Promise((r) => setTimeout(r, 60)); A(w.address === YOU && w.tokens.join() === '7', 'another account: ' + w.tokens); purse.f([]); A(!w.address && kept.v === null, 'locked: forgotten');
lie = 1; await w.look(ME); A(w.state === 'failed' && w.address, 'a short answer is not believed'); lie = 0; await w.refresh(); A(w.state === 'ready' && w.tokens.length === 4, 'and again'); await w.look('nonsense').then(() => A(false, 'nonsense'), () => {}); A(w.tokens.length === 4, 'nonsense changes nothing');
{ const slow = w.look(YOU), quick = w.look(ME); await Promise.all([slow, quick]); A(w.address === ME.toLowerCase() && w.tokens.length === 4, 'the last one asked for wins'); }
purse.no = true; w.forget(); await w.connect(purse).then(() => A(false, 'refused'), (e) => A(e.code === 4001, 'refused')); A(!w.address && w.state === 'none', 'refused: nothing changes'); gone = true; await w.look(ME); A(w.state === 'failed', 'no network');
// wallets found
{ const win = new EventTarget(), p = new Purse(ME); win.addEventListener('eip6963:requestProvider', () => { for (let i = 0; i < 2; i++) win.dispatchEvent(Object.assign(new Event('eip6963:announceProvider'), { detail: { info: { name: 'Fox' }, provider: p } })); }); win.ethereum = new Purse(YOU); const L = await new Wallet({ chain, store, win }).discover(5); A(L.length === 1 && L[0].name === 'Fox', 'announced once'); }
{ const win = new EventTarget(); win.ethereum = new Purse(ME); const L = await new Wallet({ chain, store, win }).discover(5); A(L.length === 1 && L[0].name === 'Browser wallet', 'the old way'); }
// and nowhere in the game is anything else ever asked of a wallet
const all = (d) => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? all(`${d}/${f}`) : /\.js$/.test(f) ? [`${d}/${f}`] : [])), src = new URL('../src', import.meta.url).pathname;
for (const f of all(src)) { const t = readFileSync(f, 'utf8'), m = t.match(/personal_sign|eth_sign\w*|eth_send\w*|wallet_\w+|setApprovalForAll|permit\(|approve\(/g); A(!m, `${f}: ${m}`); const q = [...t.matchAll(/\.request\(\{ method: '(\w+)'/g)].map((x) => x[1]); A(q.every((x) => x === 'eth_requestAccounts'), `${f}: ${q}`); }
console.log(bad ? `${bad} wrong` : 'ok'); process.exit(bad ? 1 : 0);
