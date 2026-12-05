// Proving that you hold a SEEKER NET seeker, safely, to enter a run in the lists of the best.
//
// The game asks your wallet for one thing: a signature on a short plain-language message
// that links this browser's posting key to your address. Signing is free and is not a
// transaction: it sends nothing, approves nothing and cannot move anything you own. The
// signature travels with every entry, and every reader checks it in the page (keccak-256
// and secp256k1 public-key recovery), then checks on Robinhood Chain, read only, that the
// address holds at least one seeker.
//
// The game never calls eth_sendTransaction, eth_signTransaction, any approve, or any
// typed-data permit, and never asks for a seed phrase or a private key.
//
// Wallets are found through EIP-6963 (MetaMask, Rabby, Phantom's EVM wallet, Coinbase
// Wallet and others), with window.ethereum as a fallback.
// Adapted from Low Pass (TheSeekerGame/community-games, lowpass/src/net/wallet.js), MIT OR
// Apache-2.0, which adapted it from SeekerCraft: the message names this game, and the link
// is kept where the game says.
import { Signature } from '../../vendor/noble-secp256k1.js';
import { keccak256, toHex, fromHex } from './keccak.js';

const enc = (s) => new TextEncoder().encode(s);

// The wallets this browser has: [{ name, provider }].
export function discover(wait = 400) {
  return new Promise((resolve) => {
    const found = new Map();
    const onAnnounce = (e) => {
      const d = e.detail;
      if (d && d.info && d.provider && !found.has(d.info.uuid)) found.set(d.info.uuid, { name: String(d.info.name || 'Wallet'), provider: d.provider });
    };
    window.addEventListener('eip6963:announceProvider', onAnnounce);
    try { window.dispatchEvent(new Event('eip6963:requestProvider')); } catch { /* no events here: the fallback below */ }
    setTimeout(() => {
      if (window.removeEventListener) window.removeEventListener('eip6963:announceProvider', onAnnounce);
      const list = [...found.values()];
      if (window.ethereum && !list.some((w) => w.provider === window.ethereum)) list.push({ name: window.ethereum.isMetaMask ? 'MetaMask' : 'Browser wallet', provider: window.ethereum });
      resolve(list);
    }, wait);
  });
}

// The words that are signed: the same for every reader to rebuild from an entry. more:
// { nonce, issued, uri }, drawn when the wallet is asked and carried by every entry. version:
// the wording; links signed under an earlier one stay good (checkLink tries each).
export const WORDINGS = [2, 1];                           // the newest first: what a wallet is asked to sign today
export const CHAIN_ID = 4663;                             // Robinhood Chain, where SEEKER NET lives
export const HOME = 'https://theseekergame.github.io/community-games/seeker-kinetic-bounce/';
export function linkMessage(address, key, more, version = WORDINGS[0]) {
  if (!more) return oldMessage(address, key);
  return [
    'SEEKER - kinetic bounce: Top 10.',
    '',
    `Please sign this message to verify ownership of your wallet and to check for a SEEKER NET${version === 1 ? ' seeker' : ''}.`,
    '',
    'It links a posting key to this address.',
    'This lets the key below enter runs in the lists of SEEKER - kinetic bounce.',
    '',
    `Address: ${address.toLowerCase()}`,
    `Posting key: ${key}`,
    '',
    'Signing is free, requires no gas.',
    'It is not a transaction: it sends nothing, approves nothing and cannot move anything you own.',
    '',
    `Version: ${version}`,
    `Chain ID: ${CHAIN_ID}`,
    `Nonce: ${more.nonce}`,
    `Issued At: ${more.issued}`,
    `URI: ${more.uri}`,
  ].join('\n');
}
// The words of the first days. Links signed under them stay good: their entries stand.
function oldMessage(address, key) {
  return [
    'SEEKER - kinetic bounce: link a posting key to this address.',
    '',
    'This lets the key below enter runs in the lists of SEEKER - kinetic bounce for this address while it holds a SEEKER NET seeker.',
    'Signing is free. It is not a transaction: it sends nothing, approves nothing and cannot move anything you own.',
    '',
    `Address: ${address.toLowerCase()}`,
    `Posting key: ${key}`,
  ].join('\n');
}

// Who signed a personal message (EIP-191), as a lowercase address.
export function signer(message, signature) {
  const body = enc(message);
  const hash = keccak256(new Uint8Array([...enc(`\x19Ethereum Signed Message:\n${body.length}`), ...body]));
  const sig = fromHex(signature);
  if (sig.length !== 65) throw new Error('unexpected signature length');
  let v = sig[64];
  if (v >= 27) v -= 27;
  const pub = Signature.fromCompact(sig.slice(0, 64)).addRecoveryBit(v).recoverPublicKey(hash).toRawBytes(false);
  return '0x' + toHex(keccak256(pub.slice(1))).slice(24);
}

// What a link says besides address and key, as a reader may take it: nothing that could
// add lines of its own to the message.
const NONCE_RE = /^[0-9a-f]{16}$/, ISSUED_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/, URI_RE = /^https?:\/\/[A-Za-z0-9._~:/%-]{1,120}$/;
export function cleanMore(more) {
  if (!more || more.nonce === undefined) return null;     // a link of the first days
  const { nonce, issued, uri } = more;
  return typeof nonce === 'string' && typeof issued === 'string' && typeof uri === 'string' && NONCE_RE.test(nonce) && ISSUED_RE.test(issued) && URI_RE.test(uri) ? { nonce, issued, uri } : false;
}

const verified = new Map();
export function checkLink(address, key, signature, more) {
  const m = cleanMore(more);
  if (m === false) return false;
  const k = `${address}:${key}:${signature}:${m ? `${m.nonce}:${m.issued}:${m.uri}` : ''}`;
  if (verified.has(k)) return verified.get(k);
  let ok = false;
  try {
    ok = /^0x[0-9a-f]{40}$/.test(address) && /^[0-9a-f]{64}$/.test(key) && /^0x[0-9a-f]{130}$/i.test(signature) && (m ? WORDINGS : [0]).some((v) => signer(linkMessage(address, key, m, v), signature) === address);
  } catch { ok = false; }
  verified.set(k, ok);
  return ok;
}

// Connect, ask for the one signature, check it. uri: where the game is played; now: the
// clock in ms. Resolves with the link { address, key, signature, nonce, issued, uri }, or throws.
export async function link(provider, key, uri = HOME, now = Date.now()) {
  const accounts = await provider.request({ method: 'eth_requestAccounts' });
  const address = accounts && accounts[0] && String(accounts[0]).toLowerCase();
  if (!address) throw new Error('The wallet shared no address');
  const more = { nonce: toHex(crypto.getRandomValues(new Uint8Array(8))), issued: new Date(now).toISOString().slice(0, 19) + 'Z', uri: URI_RE.test(uri) ? uri : HOME };
  const message = linkMessage(address, key, more);
  const signature = await provider.request({ method: 'personal_sign', params: ['0x' + toHex(enc(message)), address] });
  if (!checkLink(address, key, signature, more)) throw new Error('The signature did not match the address');
  return { address, key, signature, ...more };
}
