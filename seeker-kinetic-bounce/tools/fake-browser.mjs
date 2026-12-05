// A browser made of fakes, for running src/main.js in Node: window, document, both canvases,
// storage, the clock, the frames and sound. It keeps what the game shows on the page and what
// it stores, and lets a test press keys, tap the picture and let frames pass. For the tests;
// not part of the game. It replaces globals (window, document, location, fetch, performance
// and more) and never puts them back: use it only in a test file of its own, which
// node --test runs in a process of its own.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { T } from '../src/tuning.js';
import { fakeContext } from './fake-audio.mjs';
import { rpcAnswer } from './fake-net.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RealDate = Date;
let opened = 0;

// Opens the game in a fresh browser and waits until it has loaded (or has given up with its
// message). Only the game opened last lives: whoever still holds an older one gets an error.
//   search       the query of the page; the same seed gives the same run
//   width, height, dpr   the window in CSS pixels, and the device pixels per CSS pixel
//   stored       what localStorage holds at the start: { key: text }
//   told         true: the player has read already that TOP 10 and the battle royale reach the net
//   locked       localStorage refuses every access, as some browsers do
//   fullscreen   whether the browser offers fullscreen
//   missing      a file the server does not have
//   music        whether the browser has audio worklets. With them the real music runs behind
//                the game (tools/fake-audio.mjs), which costs time: only where a test needs it
//   share        whether the browser can share files through the menu of the device: true,
//                'fail' (it refuses) or 'abort' (the player closes the menu)
//   clipboard    whether the browser's clipboard takes images: true, or 'fail' (it refuses)
//   net          the relays the browser can reach (fakeRelays() of tools/fake-net.mjs). Without
//                them no socket opens; what the game dialled is kept in game.dialled either way
//   wallet       the wallet of the browser (fakeWallet()), or none
//   chain        what the chain answers: { holders: { address: count }, down }. Every address it
//                was asked about is kept in chain.asked. Without it the chain does not answer
//   name         what the player types when the browser asks for a line of text (null: he
//                closes that window). What was asked is kept in game.prompts
//   rtc          the direct connections of the browser (fakeRtc() of tools/fake-net.mjs); without
//                them the browser has none
//   intro        true: the game is handed over as it opens. Opened without a seed or a stage in
//                its address it greets the player and then plays its intro; without this the
//                player has already pressed a key twice, into the intro and out of it, and
//                stands on the title (so the sound has begun, as after any first input)
//   date         the date and time at which the game is opened, as the player's clock has it
//                ('2026-11-29T12:00:00'); it runs on with the frames. Without it the real one
// Like a real browser this one opens a window, shares and copies only inside a gesture of the
// player: a key going down, a mouse button going down, or any pointer lifting. A finger that
// only touches down is no gesture yet. What was asked for outside one is refused and kept in
// game.refused.
// game.listens(type) says how often the game has begun to listen for an event of the window: for
// 'eip6963:announceProvider' once every time it looks for the wallets of this browser.
export async function openGame({ search = '?seed=1', width = 540, height = 900, dpr = 1, stored = {}, told = false, locked = false, fullscreen = false, missing = '', music = false, share = false, clipboard = false, net = null, wallet = null, chain = null, name = null, date = '', rtc = null, intro = false } = {}) {
  const mine = ++opened;
  let clock = 1000, nextFrame = null, fault = '', gesture = false;
  const live = () => { if (mine !== opened) throw new Error('This game is closed: a later one has been opened'); };
  const listeners = new Map();
  const listen = (where) => (type, fn) => listeners.set(`${where}:${type}`, [...(listeners.get(`${where}:${type}`) || []), fn]);
  const fire = (name, event = {}, inGesture = false) => {
    gesture = inGesture;
    try { for (const fn of listeners.get(name) || []) fn(event); } finally { gesture = false; }
  };
  // What the game has opened, shared and copied, and what it asked for outside a gesture.
  const out = { opened: [], shared: [], copied: [], refused: [], dialled: [], prompts: [], broadcast: [] };
  let pointerIds = 0;
  const held = [];                                        // the pointers that are down, the last on top
  const refuse = (what) => { out.refused.push(what); return Promise.reject(Object.assign(new Error(`${what} outside a gesture`), { name: 'NotAllowedError' })); };
  const navigator = {};
  if (share) {
    navigator.canShare = (data) => !!data && Array.isArray(data.files) && data.files.every((f) => f.type === 'image/png');
    navigator.share = (data) => {
      if (!gesture) return refuse('share');
      out.shared.push(data);
      return share === true ? Promise.resolve() : Promise.reject(Object.assign(new Error('not shared'), { name: share === 'abort' ? 'AbortError' : 'DataError' }));
    };
  }
  if (clipboard) {
    navigator.clipboard = {
      write(items) {
        if (!gesture) return refuse('copy');
        if (clipboard !== true) return Promise.reject(Object.assign(new Error('not copied'), { name: 'NotAllowedError' }));
        out.copied.push(items);
        return Promise.all(items.flatMap((item) => Object.values(item.data))).then(() => {});      // a picture still in the making is waited for
      },
    };
  }
  globalThis.ClipboardItem = clipboard ? class { constructor(data) { this.data = data; } } : undefined;

  // A canvas keeps a copy of the last picture put into it, as it was at that moment. What is
  // drawn onto a canvas from another one is what it shows: for the page's canvas, the picture
  // the player sees.
  function canvas(where) {
    const c = {
      width: 0, height: 0, style: {}, image: null, shown: null,
      addEventListener: listen(where),
      getBoundingClientRect: () => ({ left: parseFloat(c.style.left) || 0, top: parseFloat(c.style.top) || 0, width: c.width / dpr, height: c.height / dpr }),
      getContext: () => context,
    };
    const context = {
      imageSmoothingEnabled: true,
      putImageData(image) { c.image = { data: image.data.slice(), width: image.width, height: image.height }; },
      drawImage(source) { if (fault) throw new Error(fault); c.shown = source.image; },
    };
    return c;
  }
  const page = { game: canvas('game'), space: canvas('space'), msg: { hidden: true, textContent: '' } };
  const store = new Map(Object.entries(stored));
  if (told) {                                             // the player has read once that TOP 10 and the battle royale reach the net
    const k = /[?&]relay=ws:/.test(search) ? 'seeker-kinetic-bounce:lists:sandbox' : 'seeker-kinetic-bounce:lists';
    let v = {}; try { v = JSON.parse(store.get(k)) || {}; } catch { /* nothing kept yet */ }
    store.set(k, JSON.stringify({ ...v, told: true }));
  }
  const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } };

  // Sound: a context made of fakes, which plays nothing and keeps everything. A test can read
  // how loud the music is set and what the music was told.
  const sound = {
    ctx: null,                                             // the context, once the game has made it
    // the level of the music: the gain in front of its low-pass
    music() {
      const tone = sound.ctx && sound.ctx.nodes.find((n) => n.kind === 'biquad'), level = tone && sound.ctx.nodes.find((n) => n.kind === 'gain' && n.out.some((c) => c.dest === tone));
      return level ? level.gain.value : null;
    },
    // what the music was told, in words: 'play KINETIC DEEP', 'prepare KINETIC TUNDRA', 'stop', …
    told() {
      const sent = sound.ctx && sound.ctx.music ? sound.ctx.music.sent : [];
      return sent.filter((m) => m.type !== 'ready').map((m) => (m.track ? `${m.type} ${m.track.name}` : m.type));
    },
  };
  function AudioContext(options = {}) {
    sound.ctx = fakeContext({ sampleRate: options.sampleRate || 44100, worklet: music ? 'real' : 'none' });
    return sound.ctx;
  }

  const doc = {
    hidden: false, fullscreenEnabled: fullscreen, fullscreenElement: null,
    getElementById: (id) => page[id],
    createElement: () => canvas('made'),
    addEventListener: listen('document'),
    documentElement: { requestFullscreen() { doc.fullscreenElement = doc.documentElement; return Promise.resolve(); } },
    exitFullscreen() { doc.fullscreenElement = null; return Promise.resolve(); },
  };
  const win = {
    innerWidth: width, innerHeight: height, devicePixelRatio: dpr, AudioContext, addEventListener: listen('window'), navigator,
    open(url, target, features) { if (gesture) out.opened.push({ url, target, features }); else out.refused.push('open'); return null; },
    prompt(text) { out.prompts.push(text); return name; },
  };
  if (wallet) win.ethereum = wallet.provider;
  // The channels between tabs of one browser: what this page says is kept in game.broadcast,
  // and only game.otherTab() speaks to it (a real channel never tells the one that spoke).
  const channels = [];
  globalThis.BroadcastChannel = class {
    constructor(name) { this.name = String(name); this.onmessage = null; this.closed = false; channels.push(this); }
    postMessage(data) { if (this.closed) throw new Error('The channel is closed'); out.broadcast.push({ name: this.name, data: structuredClone(data) }); }
    close() { this.closed = true; }
  };
  globalThis.RTCPeerConnection = rtc ? rtc.RTCPeerConnection : undefined;
  // A socket opens only to the relays the test has set up; a real one is never opened.
  globalThis.WebSocket = class {
    constructor(url) {
      out.dialled.push(url);
      if (net) return new net.WebSocket(url);
      this.readyState = 3;
      setTimeout(() => { if (this.onerror) this.onerror({}); if (this.onclose) this.onclose({}); }, 0);
    }
    send() { throw new Error('The socket is not open'); }
    close() {}
  };
  // The player's clock: fixed at a date and running on with the frames, or the real one.
  const began = date ? new RealDate(date).getTime() : 0;
  globalThis.Date = date ? class extends RealDate {
    constructor(...args) { if (args.length) super(...args); else super(began + clock - 1000); }
    static now() { return began + clock - 1000; }
  } : RealDate;
  Object.defineProperty(win, 'localStorage', { get() { if (locked) throw new Error('The storage is locked'); return storage; } });
  globalThis.window = win;
  globalThis.document = doc;
  globalThis.location = { search };
  globalThis.requestAnimationFrame = (fn) => { nextFrame = fn; return 1; };
  globalThis.ImageData = class {
    constructor(data, w, h) {
      if (data.length !== 4 * w * h) throw new Error(`ImageData: ${data.length} bytes are not ${w} x ${h} pixels`);
      this.data = data; this.width = w; this.height = h;
    }
  };
  globalThis.fetch = async (url, options = {}) => {
    if (/^https?:/.test(url)) {                             // only the chain is asked over the net, and it is a fake
      if (!chain || chain.down) throw new TypeError('The chain does not answer');
      (chain.asked ||= []).push(...rpcAnswer.addresses(options.body));
      return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: rpcAnswer(options.body, chain.holders || {}) }), { status: 200 });
    }
    const file = path.join(root, url);
    return url === missing || !fs.existsSync(file) ? new Response('', { status: 404 }) : new Response(fs.readFileSync(file));
  };
  Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true, writable: true });

  await import(`${pathToFileURL(path.join(root, 'src', 'main.js')).href}?game=${mine}`);
  for (let i = 0; i < 2000 && !nextFrame && page.msg.hidden; i++) await new Promise((done) => setTimeout(done, 1));
  if (!nextFrame && page.msg.hidden) throw new Error('The game did not load: it asked for no frame and showed no message');

  const game = {
    page, store, sound, ...out,
    // The picture the page shows, as the game last put it there: { w, h, px } with the pixel values of render/fb.js.
    get picture() {
      live();
      const im = page.game.shown;
      if (!im) throw new Error('The game has shown no picture yet');
      return { w: im.width, h: im.height, px: new Uint32Array(im.data.buffer, im.data.byteOffset, im.width * im.height) };
    },
    get now() { return clock; },
    get fullscreen() { return !!doc.fullscreenElement; },
    // A key pressed and let go at once. down() and up() hold it in between.
    key(code) { this.down(code); this.up(code); },
    down(code) { live(); fire('window:keydown', { code, repeat: false, ctrlKey: false, altKey: false, metaKey: false, preventDefault() {} }, true); },
    up(code) { live(); fire('window:keyup', { code }); },
    // A tap at a pixel of the picture, with the mouse or (touch) with a finger: down and up at
    // once. pointerDown() and pointerUp() hold it in between. Each pointer has its own id; the
    // one that goes down while none is down is the first (isPrimary), as in a browser.
    tap(x, y, touch = false) { this.pointerDown(x, y, touch); this.pointerUp(); },
    pointerDown(x, y, touch = false) {
      live();
      const r = page.game.getBoundingClientRect(), s = r.width / T.VIEW_W, id = ++pointerIds;
      fire('game:pointerdown', { clientX: r.left + (x + 0.5) * s, clientY: r.top + (y + 0.5) * s, pointerId: id, isPrimary: !held.length, pointerType: touch ? 'touch' : 'mouse', preventDefault() {} }, !touch);
      held.push(id);
    },
    pointerUp() { live(); fire('window:pointerup', { pointerId: held.length && held[held.length - 1] > 0 ? held.pop() : undefined }, true); },
    // The page is never told that the pointers that are down lifted, as on some phones when a
    // prompt() opens under a finger. forget: the browser itself counts them as up (the next one
    // is a first one again); else it still counts them as down (the next one is no first one).
    loseLift(forget = true) { if (forget) held.length = 0; else held.forEach((id, i) => { held[i] = -id; }); },
    // A tap beside the picture, on the backdrop, with the mouse or (touch) with a finger.
    tapBeside(touch = false) {
      live();
      const id = ++pointerIds;
      fire('window:pointerdown', { target: page.space, clientX: 1, clientY: 1, pointerId: id, isPrimary: !held.length, pointerType: touch ? 'touch' : 'mouse', preventDefault() {} }, !touch);
      fire('window:pointerup', { pointerId: id }, true);
    },
    // Lets n frames pass, ms apart. At 1000 / 12 ms the game runs 8 ticks in a frame (7 in its
    // very first). Throws when the game has stopped asking for frames.
    frames(n = 1, ms = 1000 / 12) {
      live();
      for (let i = 0; i < n; i++) {
        if (!nextFrame) throw new Error(`The game has stopped: ${page.msg.textContent || 'it asked for no further frame'}`);
        clock += ms;
        const fn = nextFrame;
        nextFrame = null;
        fn(clock);
        if (sound.ctx) sound.ctx.run(ms / 1000);            // the sound's own clock runs along
      }
    },
    // Waits until the music the game has asked for is built: the worklet loads in its own time.
    async music() {
      live();
      for (let i = 0; i < 500 && !(sound.ctx && sound.ctx.music); i++) await new Promise((done) => setTimeout(done, 1));
      await new Promise((done) => setTimeout(done, 1));
      if (!(sound.ctx && sound.ctx.music)) throw new Error('The game has built no music');
    },
    blur() { live(); fire('window:blur'); },
    // Another tab of the same page says something on a channel of the browser (BroadcastChannel):
    // every channel of that name in this page hears it. What this page said is in game.broadcast.
    otherTab(data, name = 'seeker-kinetic-bounce') {
      live();
      for (const c of channels) if (c.name === name && !c.closed && c.onmessage) c.onmessage({ data: structuredClone(data) });
    },
    // How often the game has begun to listen for an event of the window (it never stops: this window forgets no listener).
    listens(type) { return (listeners.get(`window:${type}`) || []).length; },
    hide() { live(); doc.hidden = true; fire('document:visibilitychange'); },
    show() { live(); doc.hidden = false; fire('document:visibilitychange'); },
    // The window takes another size, as when a phone is turned.
    resize(w, h) { live(); win.innerWidth = w; win.innerHeight = h; fire('window:resize'); },
    // From now on the page's canvases refuse to be drawn on, with this message.
    breakCanvas(message) { live(); fault = message; },
  };
  // past the greeting and the intro, and the title has faded in
  if (!intro && nextFrame && !/[?&](seed|stage)=/.test(search)) { game.frames(1); game.key('Space'); game.frames(1); game.key('Space'); game.frames(4); }
  return game;
}
