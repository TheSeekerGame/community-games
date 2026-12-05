// The lists of the best, with no server: every entry is a signed event on free public Nostr
// relays (nostr.js), written by the game of a player who holds a SEEKER NET seeker and
// checked by the game of everyone who reads it. The way is that of Low Pass
// (TheSeekerGame/community-games); what is new here is the tape: an entry carries the inputs
// of its run, and every reader plays the run again (replay.js).
//
// The lists: for the shaft of a day the best climbs (by score) and the best sprints (by
// time), and one list for all time with the best climbs of all, in the shaft of a day or
// not. An address stands in each list once, with its best. An entry counts only among runs
// of the same rules (T.RULES).
//
// An entry is an event of kind 30078 (app data, replaceable: the newest from a key under a
// name stands), with the tags
//   d          skb:<rules>:<day>:climb | skb:<rules>:<day>:sprint | skb:<rules>:all
//   t          seekerkineticbounce
//   skb        protocol, rules, list (climb, sprint, all), day (or ''), seed, value (score, or
//              ticks of a sprint), height, stage, hits
//   skb-proof  the address, its wallet's signature under wallet.js's message for the key, and
//              the nonce, the time and the address of the game that the message names (entries
//              of the first days: address and signature only, under the first message)
//   skb-name   the name the player gave himself (or '')
// and the tape as its content.
//
// A reader counts an entry only if all of this holds:
//   1  its Nostr id and signature are right;
//   2  the wallet signature links the event's key to the address;
//   3  the address holds at least one seeker now (read from Robinhood Chain);
//   4  the rules are the reader's, and day and list are those of d; in the shaft of a day the
//      seed is that of the day;
//   5  it was written while its day was the date somewhere on earth, and not in the future;
//   6  its name has only the letters a name may have (else the address stands for it);
//   7  played again, the tape ends the run with exactly the value, height, stage and hits
//      the entry claims.
import { daySeed } from '../codex.js';
import { unpack, player, MAX_TEXT } from '../replay.js';
import { Pool, signEvent, checkEvent } from './nostr.js';
import { checkLink } from './wallet.js';

export const TAG = 'seekerkineticbounce', PROTO = '1', KIND = 30078, TOP = 10;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/, NUM_RE = /^(0|[1-9]\d{0,9})$/;
const SLACK = 600;                                      // s: how far a clock may run ahead
// Playing tapes must not hold the page up, and must not be a way to keep it busy: a tape may
// hold three hours, which take a second and more to play, and a holder with a changed game can
// send as many such entries as he likes. So tapes are played in goes of GO ticks, for SLICE ms
// at a time, between which the page has its turn; what a tape proved is remembered by the id
// of its entry (PROVED: the id is the hash of all the entry holds) while the page lives, also
// by lists made later; and an address with FALSE_MAX entries that proved false has no further
// entry played: what is unplayed does not count.
export const GO = 512;
const SLICE = 8, FALSE_MAX = 2, PROVED_MAX = 400;
const PROVED = new Map();                               // event id -> boolean

// A name on the lists: 2 to 12 capitals, digits, spaces and hyphens, no space at either end.
export const NAME_RE = /^[A-Z0-9-](?:[A-Z0-9 -]{0,10}[A-Z0-9-])$/;
export function cleanName(raw) {
  const s = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9 -]/g, '').replace(/ +/g, ' ').trim().slice(0, 12).trim();
  return NAME_RE.test(s) ? s : '';
}
// What stands for an address that gave itself no name.
export function shortAddress(address) { return `0X${address.slice(2, 6)}-${address.slice(-4)}`.toUpperCase(); }

// The lists as short names: 'climb', 'sprint' (those of a day) and 'all'.
export function dOf(rules, list, day) { return list === 'all' ? `skb:${rules}:all` : `skb:${rules}:${day}:${list}`; }

// The day before a day.
export function dayBefore(day) {
  const d = new Date(Date.parse(`${day}T12:00:00Z`) - 86400000);
  return d.toISOString().slice(0, 10);
}

// From when to when a date is the date somewhere on earth, in seconds: the zones reach from
// 14 hours ahead of the world's clock to 12 hours behind it.
export function daySpan(day) {
  const t = Date.parse(`${day}T00:00:00Z`) / 1000;
  return [t - 14 * 3600, t + 36 * 3600];
}

// Which lists a run belongs in. run: { sprint, day }.
export function listsOf(run) {
  if (run.sprint) return run.day ? ['sprint'] : [];
  return run.day ? ['climb', 'all'] : ['all'];
}

// Whether value a beats value b in a list: a sprint by the shorter time, a climb by the higher score.
export function beats(list, a, b) { return list === 'sprint' ? a < b : a > b; }

// An entry as a signed event. run: { seed, sprint, day, value, height, stage, hits, tape }
// (tape: its text); link: { address, signature } for key.
export function buildEntry({ key, link, name, rules, list, run, now }) {
  const day = list === 'all' ? (run.day || '') : run.day;
  const tags = [
    ['d', dOf(rules, list, day)], ['t', TAG], ['client', 'SEEKER - kinetic bounce'],
    ['skb', PROTO, String(rules), list, day, String(run.seed >>> 0), String(run.value), String(run.height || 0), String(run.stage || 0), String(run.hits || 0)],
    ['skb-proof', link.address, link.signature, ...(link.nonce === undefined ? [] : [link.nonce, link.issued, link.uri])], ['skb-name', name || ''],
  ];
  return signEvent({ kind: KIND, tags, content: run.tape, created_at: now }, key);
}

const tag = (ev, name) => ev.tags.find((t) => Array.isArray(t) && t[0] === name);

// Reads an event as an entry and checks what can be checked without the chain and without
// playing (1, 2, 4, 5, 6 above). Returns the entry or null. now: the reader's clock in seconds.
export async function readEntry(ev, rules, now) {
  if (!(await checkEvent(ev)) || ev.kind !== KIND || ev.content.length > MAX_TEXT) return null;
  const s = tag(ev, 'skb'), proof = tag(ev, 'skb-proof'), d = tag(ev, 'd'), nt = tag(ev, 'skb-name');
  if (!s || s.length !== 10 || !proof || !d || s.some((v) => typeof v !== 'string')) return null;
  const [, proto, r, list, day, seed, value, height, stage, hits] = s;
  if (proto !== PROTO || r !== String(rules) || !['climb', 'sprint', 'all'].includes(list)) return null;
  if (![seed, value, height, stage, hits].every((v) => NUM_RE.test(v)) || Number(seed) > 0xFFFFFFFF) return null;
  if (list === 'all' ? day !== '' && !DAY_RE.test(day) : !DAY_RE.test(day)) return null;
  if (d[1] !== dOf(rules, list, day)) return null;
  if (list !== 'all' && Number(seed) !== daySeed(day)) return null;
  if (ev.created_at > now + SLACK) return null;
  if (list !== 'all') {
    const [from, to] = daySpan(day);
    if (ev.created_at < from || ev.created_at > to + SLACK) return null;
  }
  const address = String(proof[1] || '').toLowerCase();
  if (proof.length !== 3 && proof.length !== 6) return null;
  const more = proof.length === 6 ? { nonce: proof[3], issued: proof[4], uri: proof[5] } : undefined;
  if (!checkLink(address, ev.pubkey, String(proof[2] || ''), more)) return null;
  const name = nt && typeof nt[1] === 'string' && NAME_RE.test(nt[1]) ? nt[1] : '';
  return {
    id: ev.id, ev, list, day, address, name, at: ev.created_at,
    seed: Number(seed), value: Number(value), height: Number(height), stage: Number(stage), hits: Number(hits),
  };
}

// Plays the entry's tape and says whether it came to what the entry claims (7 above).
export function proves(entry) { return prover(entry)(); }

// The same in goes: the function it returns plays at most n ticks more of the tape and
// returns undefined while the tape has not ended, then whether the entry is true.
export function prover(entry) {
  const tape = unpack(entry.ev.content);
  if (!tape || entry.value < 1) return () => false;
  const play = player(entry.seed, entry.list === 'sprint', tape);
  return (n) => {
    const r = play(n);
    if (r === undefined) return undefined;
    if (!r) return false;
    if (entry.list === 'sprint') return r.time === entry.value && r.hits === entry.hits;
    return r.score === entry.value && r.height === entry.height && r.stage === entry.stage;
  };
}

// The order of a list: the better value first, of two alike the earlier one.
function order(list) {
  return (a, b) => (a.value === b.value ? a.at - b.at || (a.id < b.id ? -1 : 1) : beats(list, a.value, b.value) ? -1 : 1);
}

// The lists at work: reads the relays, checks, and tells onChange when a list has changed.
//   rules   T.RULES          today   the player's date
//   kept    what the browser keeps for the lists: { sk, link, name, sent, cache }; save()
//           stores it. sent: what it has entered, by list; cache: the entries of the list
//           for all time as they came, so that this list outlives a relay's loss
//   relays  their addresses  chain   an object with balances(addresses)
//   now     the clock, in seconds
//   patience  ms: how long SEND waits for the chain;  gather: ms it waits for relays still opening
//   clock   the clock that measures the playing of tapes, in ms
export class Ranks {
  constructor({ rules, today, kept, save = () => {}, relays, chain, now = () => Math.floor(Date.now() / 1000), key, patience = 25000, gather = 4000, clock = () => performance.now() }) {
    Object.assign(this, { rules, today, kept, save, chain, now, key, patience, gather, clock });
    this.own = new Map();                               // list name -> the entry this browser sent in this session
    this.yesterday = dayBefore(today);
    this.pool = new Pool(relays);
    this.entries = new Map();                           // event id -> entry
    this.holds = new Map();                             // address -> how many seekers it holds
    this.falses = new Map();                            // address -> how many of its entries proved false
    this.asking = false;                                // a question to the chain is on its way
    this.chainDown = false;                             // the chain did not answer: holders are not checked
    this.boards = new Map();                            // list name -> { rows, done }
    this.timer = null;
    this.healed = 0;                                    // entries passed on to relays that had lost them
    this.onChange = null;
    this.pool.onEvent = (ev) => { this._event(ev); };
    this.pool.onEose = () => this._soon();
    this.pool.onChange = () => { this._spread(); this._soon(); };
  }

  // The names of the lists that are read: those of today, those of yesterday, and all time.
  names() {
    return [['climb', this.today], ['sprint', this.today], ['climb', this.yesterday], ['sprint', this.yesterday], ['all', '']];
  }

  open() {
    if (this.pool.started) return;
    this.pool.start();
    const days = this.names().filter(([list]) => list !== 'all').map(([list, day]) => dOf(this.rules, list, day));
    this.pool.subscribe('skb', { kinds: [KIND], '#d': days, limit: 500 }, { kinds: [KIND], '#d': [dOf(this.rules, 'all')], limit: 500 });
    for (const ev of Array.isArray(this.kept.cache) ? this.kept.cache : []) this.pool._event(ev, null);      // checked like any other
  }

  close() {
    clearTimeout(this.timer);
    this.closed = true;
    this.pool.stop();
    if (this.chain.stop) this.chain.stop();             // what is still asked of the chain ends with the lists
  }

  // 'listening' while relays are still sending, 'offline' when none is there, else 'ready'.
  state() {
    if (this.pool.settled('skb')) return this.pool.connected() ? 'ready' : 'offline';
    return 'listening';
  }

  async _event(ev) {
    const e = await readEntry(ev, this.rules, this.now());
    if (!e || this.closed || this.entries.has(e.id)) return;      // the same entry comes from every relay
    this.entries.set(e.id, e);
    this._soon();
  }

  _soon(ms = 30) {
    if (this.closed) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this._settle(), ms);
  }

  // Whether an entry is true, as far as that can be said by the time until() gives (it is asked
  // for only when a tape must be played): undefined while its tape is still being played.
  _prove(e, until) {
    let r = PROVED.get(e.id);
    if (r === undefined) {
      if ((this.falses.get(e.address) || 0) >= FALSE_MAX) return false;      // not played, and so not counted
      e.play ||= prover(e);
      const end = until();
      do { r = e.play(GO); } while (r === undefined && this.clock() < end);
      if (r === undefined) return undefined;
      e.play = null;
      PROVED.set(e.id, r);
      if (PROVED.size > PROVED_MAX) PROVED.delete(PROVED.keys().next().value);
    }
    if (!r) this.falses.set(e.address, (this.falses.get(e.address) || 0) + 1);
    return r;
  }

  // Builds the lists from what is known, plays tapes for a few milliseconds and asks the chain
  // about addresses it has not asked about; comes back until nothing is left to do.
  _settle() {
    if (this.closed) return;
    let end, spent = false, more = false;
    const until = () => (end ??= this.clock() + SLICE);
    const need = new Set();
    for (const [list, day] of this.names()) {
      const name = dOf(this.rules, list, day), rows = [], taken = new Set();
      let pending = 0, open = false;
      const mine = [...this.entries.values()].filter((e) => e.list === list && (list === 'all' || e.day === day)).sort(order(list));
      for (const e of mine) {
        if (rows.length + pending >= TOP) break;
        if (taken.has(e.address)) continue;
        const h = this.holds.get(e.address);
        if (h === undefined && !this.chainDown) { need.add(e.address); taken.add(e.address); pending++; open = true; continue; }
        if (h === 0) continue;
        if (e.proof === undefined) {
          if (!spent) e.proof = this._prove(e, until);
          if (e.proof === undefined) { spent = true; more = true; open = true; break; }      // its tape is not played to the end yet, or the time of this turn is used up
          if (end !== undefined && this.clock() >= end) spent = true;
        }
        if (!e.proof) continue;
        taken.add(e.address);
        rows.push(e);
      }
      this.boards.set(name, { rows, done: !open });
    }
    if (need.size && !this.asking) this._ask([...need]);
    if (more) this._soon(0);
    else this._keep();
    if (this.onChange) this.onChange();
  }

  // The list for all time must not hang on what the relays still hold: its entries are kept
  // in this browser, and one that a relay has lost is passed on to it, unchanged and still
  // signed by its author (a few in a session). An entry is lost only when every relay and
  // every player have lost it.
  _keep() {
    const board = this.board('all');
    if (!board.done || !this.pool.settled('skb')) return;
    const ids = board.rows.map((e) => e.id).join(), had = (Array.isArray(this.kept.cache) ? this.kept.cache : []).map((e) => e.id).join();
    if (ids !== had) { this.kept.cache = board.rows.map((e) => e.ev); this.save(); }
    for (const e of board.rows) {
      const where = this.pool.where.get(e.id) || new Set();
      const missing = this.pool.relays.filter((r) => r.state === 'open' && !where.has(r.url)).map((r) => r.url);
      if (!missing.length || this.healed >= TOP) continue;
      this.healed++;
      for (const url of missing) where.add(url);        // asked once, whatever comes of it
      this.pool.where.set(e.id, where);
      this.pool.publishTo(e.ev, missing);
    }
  }

  async _ask(addresses) {
    this.asking = true;
    try {
      const n = await this.chain.balances(addresses);
      addresses.forEach((a, i) => this.holds.set(a, n[i]));
      this.chainDown = false;
    } catch {
      this.chainDown = true;                            // the lists are shown without that check, and say so
    }
    this.asking = false;
    this._soon(0);
  }

  // A list as it stands: { rows: entries in order, done: nothing of it is still being checked }.
  board(list, day = '') {
    return this.boards.get(dOf(this.rules, list, day)) || { rows: [], done: false };
  }

  // What this browser has sent for a list, or 0.
  sent(list, day = '') { return (this.kept.sent || {})[dOf(this.rules, list, day)] || 0; }

  // An entry of this browser goes to every relay that opens later, too: a relay that was
  // slow or away when SEND was pressed gets it as soon as it is there (asked once each).
  _spread() {
    for (const o of this.own.values()) {
      const where = this.pool.where.get(o.ev.id) || new Set();
      const missing = this.pool.relays.filter((r) => r.state === 'open' && !where.has(r.url) && !o.asked.has(r.url)).map((r) => r.url);
      if (!missing.length) continue;
      for (const url of missing) o.asked.add(url);
      this.pool.publishTo(o.ev, missing);
    }
  }

  // Enters a run in the lists it belongs in. run: { seed, sprint, day, value, height, stage,
  // hits, tape }. A list that holds a better run of this browser keeps it. step(name) is told
  // what it is doing: 'seeker' (asking the chain), 'relays' (waiting for them to open),
  // 'sending'; tell(relay address, state, reason) what becomes of the entry on each relay.
  // Nothing waits without end: the chain has `patience`, relays that are still
  // opening have `gather`, and each relay a few seconds for its answer. Resolves with
  // { relays: how many took it, of: how many there are, lists: into how many lists it went, kept: how many lists keep
  // a better one }, or throws an error whose
  // message is one of: 'link' (no wallet is linked), 'none' (the address holds no seeker),
  // 'chain' (the chain did not answer), 'offline' (no relay took it).
  async submit(run, step = () => {}, tell = () => {}) {
    if (!unpack(run.tape)) throw new Error('long');          // a tape no reader takes (a run of hours): it would stand in no list
    const link = this.kept.link;
    if (!link || !checkLink(link.address, this.key.pk, link.signature, link)) throw new Error('link');
    step('seeker');
    let held, timer;
    try {
      [held] = await Promise.race([this.chain.balances([link.address]), new Promise((_, no) => { timer = setTimeout(() => no(new Error('slow')), this.patience); })]);
    } catch { throw new Error('chain'); } finally { clearTimeout(timer); }
    this.holds.set(link.address, held);
    if (held < 1) throw new Error('none');
    step('relays');
    this.open();
    this.pool.wake();
    // not the first relay that opens but all that are going to: those still on their way are waited for
    const waiting = () => this.pool.relays.some((r) => r.state === 'connecting' || r.state === 'idle');
    for (let t = 0; t < this.gather && waiting() && !this.closed; t += 50) await new Promise((r) => setTimeout(r, 50));
    step('sending');
    const out = { relays: 0, of: this.pool.relays.length, lists: 0, kept: 0 }, going = [];
    for (const list of listsOf(run)) {
      const d = dOf(this.rules, list, run.day), before = (this.kept.sent || {})[d];
      if (before && beats(list, before, run.value)) { out.kept++; continue; }      // a run as good goes out again: under a new name, say
      going.push({ d, ev: await buildEntry({ key: this.key, link, name: this.kept.name || '', rules: this.rules, list, run, now: this.now() }) });
    }
    // every relay gets every entry at once and is told about on its own: 'waiting', then
    // 'ok', 'refused' (with the relay's reason), 'silent' (no answer in time) or 'away'
    const took = going.map(() => 0);
    if (going.length) await Promise.all(this.pool.relays.map(async (r) => {
      if (r.state !== 'open') { tell(r.url, 'away', ''); return; }
      tell(r.url, 'waiting', '');
      const answers = await Promise.all(going.map((g) => r.publish(g.ev)));
      answers.forEach((a, k) => { if (a.ok) { took[k]++; this.pool._has(going[k].ev.id, r.url); } });
      const bad = answers.find((a) => !a.ok);
      tell(r.url, !bad ? 'ok' : bad.why === 'no answer' ? 'silent' : bad.why === 'closed' || bad.why === 'not connected' ? 'away' : 'refused', bad ? bad.why : '');
    }));
    going.forEach(({ d, ev }, k) => {
      if (!took[k]) return;
      out.relays = Math.max(out.relays, took[k]); out.lists++;
      // what is kept of older days is let go
      const live = new Set(this.names().map(([l, day]) => dOf(this.rules, l, day)));
      this.kept.sent = Object.fromEntries(Object.entries({ ...(this.kept.sent || {}), [d]: run.value }).filter(([key]) => live.has(key)));
      this.save();
      this.own.set(d, { ev, asked: new Set(this.pool.relays.filter((r) => r.state === 'open').map((r) => r.url)) });
      this.pool._event(ev, null);                       // the own entry stands in the list at once
    });
    if (!out.lists && !out.kept) throw new Error('offline');
    return out;
  }
}
