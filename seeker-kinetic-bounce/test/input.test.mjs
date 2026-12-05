import test from 'node:test';
import assert from 'node:assert/strict';

// input.js talks to window and to the canvas. Here both only collect their listeners.
function fakes() {
  const listeners = {};
  const target = (prefix) => ({ addEventListener(type, fn) { listeners[prefix + type] = fn; } });
  globalThis.window = target('window:');
  const canvas = { ...target('canvas:'), getBoundingClientRect: () => ({ left: 10, top: 20, width: 360, height: 640 }) };
  return { listeners, canvas };
}
const event = (extra) => ({ prevented: false, preventDefault() { this.prevented = true; }, ...extra });
const view = () => ({ w: 180, h: 320 });

test('a key and a tap become actions, and the game hears of each inside its own event', async () => {
  const { listeners, canvas } = fakes();
  const { createInput } = await import('../src/input.js');
  const seen = [];
  const input = createInput(canvas, view, () => seen.push(...input.take()));
  const key = event({ code: 'KeyF', repeat: false });
  listeners['window:keydown'](key);
  assert.deepEqual(seen, [{ type: 'key', code: 'KeyF' }], 'handled before the event returns');
  assert.equal(key.prevented, true);
  listeners['canvas:pointerdown'](event({ clientX: 10 + 180, clientY: 20 + 320 }));
  assert.deepEqual(seen[1], { type: 'tap', x: 90, y: 160 });
  assert.deepEqual(input.take(), []);
});

test('held keys and keys the game does not use make no action; without a listener actions only queue', async () => {
  const { listeners, canvas } = fakes();
  const { createInput } = await import('../src/input.js');
  let calls = 0;
  const input = createInput(canvas, view, () => { calls++; });
  const held = event({ code: 'Space', repeat: true }), other = event({ code: 'KeyQ', repeat: false });
  listeners['window:keydown'](held);
  listeners['window:keydown'](other);
  assert.equal(calls, 0);
  assert.deepEqual(input.take(), []);
  assert.deepEqual([held.prevented, other.prevented], [true, false]);
  const quiet = createInput(canvas, view);
  listeners['window:keydown'](event({ code: 'Enter', repeat: false }));
  assert.deepEqual(quiet.take(), [{ type: 'key', code: 'Enter' }]);
});

test('keys pressed together with Ctrl, Alt or Cmd stay the browser\'s', async () => {
  const { listeners, canvas } = fakes();
  const { createInput } = await import('../src/input.js');
  const input = createInput(canvas, view);
  for (const mod of ['ctrlKey', 'altKey', 'metaKey']) {
    const e = event({ code: 'KeyR', repeat: false, [mod]: true });
    listeners['window:keydown'](e);
    assert.equal(e.prevented, false, `${mod}: the browser keeps its shortcut`);
  }
  assert.deepEqual(input.take(), []);
  const plain = event({ code: 'KeyR', repeat: false, shiftKey: true });
  listeners['window:keydown'](plain);
  assert.deepEqual(input.take(), [{ type: 'key', code: 'KeyR' }], 'Shift does not matter');
  const s = event({ code: 'KeyS', repeat: false });
  listeners['window:keydown'](s);
  assert.deepEqual([input.take(), s.prevented], [[], false], 'S is no key of the game: the browser keeps it');
});

test('H is heard, and the help names exactly the letter keys the game listens to', async () => {
  const { listeners, canvas } = fakes();
  const { createInput, KEYS } = await import('../src/input.js');
  const { HELP, HELP_MENUS } = await import('../src/render/hud.js');
  const input = createInput(canvas, view);
  const key = event({ code: 'KeyH', repeat: false });
  listeners['window:keydown'](key);
  assert.deepEqual(input.take(), [{ type: 'key', code: 'KeyH' }]);
  assert.equal(key.prevented, true);
  for (const code of ['KeyR', 'KeyT']) {                 // a new run, and the way to the title
    listeners['window:keydown'](event({ code, repeat: false }));
    assert.deepEqual(input.take(), [{ type: 'key', code }], `${code} is heard`);
  }
  const CODES = { SPACE: 'Space', UP: 'ArrowUp', DOWN: 'ArrowDown', LEFT: 'ArrowLeft', RIGHT: 'ArrowRight', ENTER: 'Enter', ESC: 'Escape', P: 'KeyP', R: 'KeyR', T: 'KeyT', M: 'KeyM', F: 'KeyF', H: 'KeyH' };
  const named = HELP.flatMap(([keys]) => keys).filter((k) => k !== 'TAP' && k !== 'HOLD');      // a tap is the pointer, and holding is no key of its own
  for (const k of named) assert.ok(KEYS.includes(CODES[k]), `the help names ${k}, but the game does not listen to it`);
  for (const code of KEYS.filter((c) => c.startsWith('Key'))) assert.ok(named.includes(code.slice(3)), `${code} has no row in the help`);
  const menus = HELP_MENUS.flatMap(([keys]) => keys);     // and below them the keys of the menus: with these every key the game listens to is named
  for (const k of menus) assert.ok(KEYS.includes(CODES[k]), `the help names ${k} for the menus, but the game does not listen to it`);
  for (const code of KEYS) assert.ok([...named, ...menus].some((k) => CODES[k] === code), `${code} is named nowhere in the help`);
});

test('a tap beside the picture is a tap at no place of it; one on the picture is not heard twice', async () => {
  const { listeners, canvas } = fakes();
  const { createInput } = await import('../src/input.js');
  const input = createInput(canvas, view);
  listeners['window:pointerdown'](event({ target: {}, clientX: 2, clientY: 2 }));
  assert.deepEqual(input.take(), [{ type: 'tap', x: -1, y: -1 }]);
  listeners['window:pointerdown'](event({ target: canvas, clientX: 100, clientY: 100 }));
  assert.deepEqual(input.take(), [], 'the canvas hears its own taps');
});

test('the button coming up is an action too: a key of the game let go, the pointer lifted or lost', async () => {
  const { listeners, canvas } = fakes();
  const { createInput } = await import('../src/input.js');
  const seen = [];
  const input = createInput(canvas, view, () => seen.push(...input.take()));
  listeners['window:keyup'](event({ code: 'Space' }));
  listeners['window:keyup'](event({ code: 'KeyQ' }));
  listeners['window:pointerup'](event({}));
  listeners['window:pointercancel'](event({}));
  assert.deepEqual(seen, [{ type: 'up', code: 'Space' }, { type: 'up' }, { type: 'up' }]);
});

test('the second and third mouse button are not the button; with two pointers down, lifting one lets nothing go', async () => {
  const { listeners, canvas } = fakes();
  const { createInput } = await import('../src/input.js');
  const input = createInput(canvas, view);
  listeners['canvas:pointerdown'](event({ clientX: 100, clientY: 100, button: 2, pointerId: 1 }));
  listeners['window:pointerdown'](event({ target: {}, button: 1, pointerId: 1 }));
  assert.deepEqual(input.take(), [], 'no tap');
  listeners['canvas:pointerdown'](event({ clientX: 100, clientY: 100, button: 0, pointerId: 1 }));
  listeners['window:pointerdown'](event({ target: {}, button: 0, pointerId: 2 }));
  assert.equal(input.take().length, 2, 'two fingers: two taps');
  listeners['window:pointerup'](event({ pointerId: 1 }));
  assert.deepEqual(input.take(), [], 'one finger is still down');
  listeners['window:pointercancel'](event({ pointerId: 2 }));
  assert.deepEqual(input.take(), [{ type: 'up' }]);
  listeners['window:pointerup']();
  assert.deepEqual(input.take(), [{ type: 'up' }], 'a lift without a press is still told');
});

test('a tap of a finger says so; one of the mouse or the pen does not', async () => {
  const { listeners, canvas } = fakes();
  const { createInput } = await import('../src/input.js');
  const input = createInput(canvas, view);
  listeners['canvas:pointerdown'](event({ clientX: 10 + 180, clientY: 20 + 320, pointerType: 'touch' }));
  listeners['canvas:pointerdown'](event({ clientX: 10 + 180, clientY: 20 + 320, pointerType: 'mouse' }));
  listeners['canvas:pointerdown'](event({ clientX: 10 + 180, clientY: 20 + 320, pointerType: 'pen' }));
  assert.deepEqual(input.take(), [{ type: 'tap', x: 90, y: 160, touch: true }, { type: 'tap', x: 90, y: 160 }, { type: 'tap', x: 90, y: 160 }]);
});

test('a finger beside the picture is a finger too', async () => {
  const { listeners, canvas } = fakes();
  const { createInput } = await import('../src/input.js');
  const input = createInput(canvas, view);
  listeners['window:pointerdown'](event({ target: {}, pointerType: 'touch' }));
  listeners['window:pointerdown'](event({ target: {}, pointerType: 'mouse' }));
  assert.deepEqual(input.take(), [{ type: 'tap', x: -1, y: -1, touch: true }, { type: 'tap', x: -1, y: -1 }]);
});

test('a finger whose lift the browser never told is forgotten when a first finger touches down again: its lift lets go', async () => {
  const { listeners, canvas } = fakes();
  const { createInput } = await import('../src/input.js');
  const input = createInput(canvas, view);
  listeners['canvas:pointerdown'](event({ clientX: 100, clientY: 100, button: 0, pointerId: 1, isPrimary: true, pointerType: 'touch' }));
  input.take();                                                 // a prompt() opens, and no pointerup comes for finger 1
  listeners['canvas:pointerdown'](event({ clientX: 100, clientY: 100, button: 0, pointerId: 2, isPrimary: true, pointerType: 'touch' }));
  listeners['window:pointerup'](event({ pointerId: 2 }));
  assert.deepEqual(input.take().map((a) => a.type), ['tap', 'up'], 'the finger that touches down first is the only one down');
  listeners['canvas:pointerdown'](event({ clientX: 100, clientY: 100, button: 0, pointerId: 3, isPrimary: true, pointerType: 'touch' }));
  listeners['window:pointerdown'](event({ target: {}, button: 0, pointerId: 4, isPrimary: false, pointerType: 'touch' }));
  listeners['window:pointerup'](event({ pointerId: 4 }));
  assert.deepEqual(input.take().map((a) => a.type), ['tap', 'tap'], 'a second finger is no first one: two fingers stay two');
  listeners['window:pointerup'](event({ pointerId: 3 }));
  assert.deepEqual(input.take(), [{ type: 'up' }]);
  listeners['canvas:pointerdown'](event({ clientX: 100, clientY: 100, button: 0, pointerId: 5, isPrimary: true, pointerType: 'touch' }));
  listeners['window:pointerdown'](event({ target: {}, button: 0, pointerId: 6, isPrimary: true, pointerType: 'touch' }));      // lift of 5 never told
  listeners['window:pointerup'](event({ pointerId: 6 }));
  assert.deepEqual(input.take().map((a) => a.type), ['tap', 'tap', 'up'], 'a first finger beside the picture forgets as well');
});

test('main.js asks the browser for words only through askBrowser, which lets every pointer go', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.equal(src.split('window.prompt(').length - 1, 1, 'one prompt() in all of main.js');
  const at = src.indexOf('function askBrowser('), body = src.slice(at, src.indexOf('\n}\n', at));
  assert.ok(at > 0 && body.includes('window.prompt(') && body.includes('input.release()'), 'and it is in askBrowser, which releases the pointers');
});

test('release() counts every pointer as up: the next lift lets go, even in a browser that says nothing of first fingers', async () => {
  const { listeners, canvas } = fakes();
  const { createInput } = await import('../src/input.js');
  const input = createInput(canvas, view);
  listeners['canvas:pointerdown'](event({ clientX: 100, clientY: 100, button: 0, pointerId: 1 }));
  input.release();                                              // a prompt() came: its finger may never be told to lift
  assert.deepEqual(input.take().map((a) => a.type), ['tap'], 'release() tells nothing itself');
  listeners['canvas:pointerdown'](event({ clientX: 100, clientY: 100, button: 0, pointerId: 2 }));
  listeners['window:pointerup'](event({ pointerId: 2 }));
  assert.deepEqual(input.take().map((a) => a.type), ['tap', 'up']);
});
