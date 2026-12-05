import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

// src/boot.js stands before the game: when the modules of the game do not come together (a file
// that did not load, or an old file from the browser's cache beside a new one after an update),
// main.js never runs and cannot say so itself. Then boot.js says it. Here it runs in a page made
// of fakes; nothing else of the game is loaded.
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(root, 'src', 'boot.js'), 'utf8');

function page(protocol = 'https:') {
  const listeners = [], msg = { hidden: true, textContent: '' };
  const window = { addEventListener: (type, fn, capture) => listeners.push({ type, fn, capture }), location: { protocol } };
  const document = { getElementById: (id) => (id === 'msg' ? msg : null) };
  vm.runInNewContext(code, { window, document, location: window.location });
  // an error as the browser reports it: on the window (a module that did not link) or on an element that did not load
  const error = (target) => { for (const l of listeners) if (l.type === 'error') l.fn({ target }); };
  return { window, msg, listeners, error };
}

test('a module that does not link or load leaves no black page: the page says to reload it', () => {
  const p = page();
  assert.ok(p.listeners.some((l) => l.type === 'error' && l.capture), 'it listens for errors, also those of elements (they do not bubble)');
  p.error(p.window);                                           // an old module beside a new one: a SyntaxError on linking
  assert.equal(p.msg.hidden, false);
  assert.equal(p.msg.textContent, 'The game could not start. Please reload the page.');
  const q = page();
  q.error({ tagName: 'SCRIPT' });                              // a module that did not load
  assert.equal(q.msg.hidden, false);
});

test('an image or icon that did not load says nothing, and once the game runs boot.js is silent', () => {
  const p = page();
  p.error({ tagName: 'LINK' });
  p.error({ tagName: 'IMG' });
  assert.equal(p.msg.hidden, true);
  p.window.skbBegun = true;                                    // main.js has begun: from now on it speaks for itself
  p.error(p.window);
  assert.equal(p.msg.hidden, true);
  const said = page();
  said.msg.hidden = false; said.msg.textContent = 'Could not load an image';
  said.error(said.window);
  assert.equal(said.msg.textContent, 'Could not load an image', 'a message that stands already is not replaced');
});

test('opened as a file the page says how to start it: a browser loads no modules from a file', () => {
  const p = page('file:');
  p.error({ tagName: 'SCRIPT' });
  assert.equal(p.msg.textContent, 'Start the game through a local server: node tools/serve.mjs');
});

test('the page runs boot.js before the game, as a plain script of its own, and the game says at once that it has begun', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const boot = html.indexOf('<script src="src/boot.js"></script>'), main = html.indexOf('<script type="module" src="src/main.js"></script>');
  assert.ok(boot > 0 && main > boot, 'boot.js stands before main.js');
  const first = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8').split('\n').find((l) => /^[a-z]/.test(l) && !/^import /.test(l));
  assert.equal(first, 'window.skbBegun = true;                 // boot.js (before the game) is silent from now on');
  assert.ok(!/\b(import|export)\b/.test(code), 'a plain script: no module');
});
