import test from 'node:test';
import assert from 'node:assert/strict';
import { Chain } from '../src/net/chain.js';
import { Ranks } from '../src/net/ranks.js';
import { postingKey } from '../src/net/nostr.js';

// The reads of the chain, on a fetch that is never answered: what the lists asked ends when
// they close, instead of running out over the next minutes. No test here reaches a real RPC:
// fetch is a fake for this whole file, also after a test has failed.
globalThis.fetch = () => Promise.reject(new Error('no net in these tests'));
function hanging() {
  const calls = [];
  const fetch = (url, { signal }) => new Promise((_, no) => {
    calls.push({ url, aborted: false });
    const call = calls[calls.length - 1];
    signal.addEventListener('abort', () => { call.aborted = true; no(Object.assign(new Error('aborted'), { name: 'AbortError' })); });
  });
  return { calls, fetch };
}

test('a chain that is stopped cuts off the request on its way, lets go of the queue and asks nothing more', async () => {
  const net = hanging();
  globalThis.fetch = net.fetch;
  const chain = new Chain(10);
  try {
    const asked = [chain.call('aa', '00'), chain.call('bb', '00'), chain.call('cc', '00')];
    await new Promise((done) => setTimeout(done, 30));
    assert.equal(net.calls.length, 1, 'one request on its way');
    chain.stop();
    const ends = await Promise.allSettled(asked);
    assert.deepEqual(ends.map((e) => e.status), ['rejected', 'rejected', 'rejected'], 'every question is answered: with no');
    assert.equal(net.calls[0].aborted, true, 'the request on its way is cut off');
    await new Promise((done) => setTimeout(done, 100));
    assert.equal(net.calls.length, 1, 'and nothing more is asked');
    await assert.rejects(chain.call('dd', '00'), 'what is asked after is answered with no at once');
    assert.equal(net.calls.length, 1);
  } finally { if (chain.stop) chain.stop(); }
});

test('the lists stop their chain when they close', () => {
  let stopped = 0;
  const r = new Ranks({ rules: 1, today: '2026-11-29', kept: {}, relays: [], chain: { balances: async () => [], stop: () => { stopped++; } }, key: postingKey({}) });
  r.close();
  assert.equal(stopped, 1);
  new Ranks({ rules: 1, today: '2026-11-29', kept: {}, relays: [], chain: { balances: async () => [] }, key: postingKey({}) }).close();      // a chain without stop: nothing to stop
});
