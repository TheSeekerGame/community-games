// The windows by themselves, with much in them and with nothing: what stands on the page, where the focus is, what a few keys and buttons do. Wide, and high on a phone, in both looks.
// The game's own windows, with what the game gives them, are in play.mjs; the bench and the like are only there.
import { game, few, worlds, things } from '../kit.mjs';
import { open } from '../page.mjs';
const KEYS = ['ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'Enter'];
export default async function windows(emit) {
  const page = open({ audio: false }), { UI } = await game('ui/ui.js'), { ecologyOf } = await game('essence/ecology.js'), { SETS, KEEPSAKES } = await game('craft/finds.js'), { FORMS } = await game('ruins/shapes.js'), { Self, gather, brew } = await game('essence/self.js'), W = await worlds(), F = await few(4), self = new Self(), items = [];
  for (const w of F) items.push(...await things(w, 9)); items.forEach((x, i) => { x.count = 1 + i % 4; x.name ||= `thing ${i}`; }); const e = ecologyOf(F[0]); for (let i = 0; i < 5; i++) { self.drink(brew([gather(self, e.flora[i], F[0], { n: i }), gather(self, e.flora[i + 1], F[0], { hour: 'night', n: i })])); Object.assign(self.rings.at(-1), { name: `drink ${i}`, from: 'at dusk', parts: ['one', 'two'] }); }
  const told = [], tell = (k) => (...a) => { told.push([k, ...a.map((x) => (x && typeof x === 'object' ? x.name || x.id || 0 : x))]); return true; }, echoes = FORMS.all.map((form, i) => ({ form, seed: i * 7 + 1, tone: i % 8, chord: [0, 0, 1, 0, 2, 0, 0, 1], name: `strange ${i}`, place: i % 2 ? 'Savol' : '' }));
  const FULL = {
    worlds: { worlds: W.slice(0, 40).map((w, i) => ({ n: w.n, sun: w.sun, world: w, here: i === 3, visited: i !== 5, last: i % 3 ? 'twice' : 1.7e9 + i * 1e6, life: 'four kinds', left: i % 2 ? 'one stone read' : '', grew: i % 7 ? null : items[i], planted: i % 4 })), course: W[6].n, onCourse: tell('course') },
    life: { species: F.flatMap((w) => [...ecologyOf(w).flora, ...ecologyOf(w).fauna].map((spec, i) => ({ spec, name: `kind ${i}`, place: w.name, note: i % 3 ? null : 'taken', world: w.n }))) },
    words: { remainders: W.map((w, i) => ({ text: `The water was higher then. You were number ${i}. It left!`, place: w.name })), letter: [3, 1, 2].map((n) => ({ n, lines: [`page ${n}`, '', 'more of it'] })) },
    elsewhere: { echoes }, keeps: { kept: KEEPSAKES.filter((k, i) => i % 3 || i < 4).map((k) => k.id), here: SETS.at(-1).id }, you: { self, figure: { pairs: [[0, 1], [2, 5]] } },
    storage: { mine: items.slice(0, 20), kept: items.slice(20), store: 24, name: 'In the ship', onMove: tell('move') }, terminal: {}, pause: { onResume: tell('resume'), onLeave: tell('leave') },
  }, EMPTY = { worlds: {}, life: {}, words: {}, elsewhere: {}, keeps: { kept: [] }, you: { self: new Self() }, storage: { mine: [], kept: [], store: 8 } };
  const root = page.ui; for (const [k, v] of [['clientWidth', 'innerWidth'], ['clientHeight', 'innerHeight']]) Object.defineProperty(root, k, { get: () => globalThis[v] }); const ui = new UI({ root }); for (const k in FULL) if (k !== 'storage' && k !== 'terminal' && k !== 'pause') ui.source(k, () => FULL[k]);
  for (const [name, w, h, touch, look] of [['wide', 1280, 800, false, 'drawn'], ['small', 900, 600, false, 'pixels'], ['high', 390, 800, true, 'drawn']]) {
    globalThis.innerWidth = w; globalThis.innerHeight = h; ui.touchscreen = touch; ui.settings.look = look; ui.resize(true); await page.run(0.2);
    for (const [what, D] of [['much', FULL], ['nothing', EMPTY]]) for (const k in D) {
      told.length = 0; try { ui.open(k, D[k]); } catch (x) { emit(`${name}: ${k}, ${what}`, () => `throws ${x.message}`); continue; } await page.run(0.1); const at = () => { const a = page.doc.activeElement; return [a.tagName, a.className, a.textContent.slice(0, 40)]; };
      emit(`${name}: ${k}, ${what}`, () => [ui.root, at(), [0.1, 0.5, 0.8].map((x) => ui.win.dark?.(x, x * 0.7))]); const trail = []; for (const c of KEYS) { await page.tap(c); trail.push(at()); } emit(`${name}: ${k}, ${what}: after some keys`, () => [ui.root, trail, ui.win?.keep?.(), told.slice()]);
      if (ui.win) { ui.resize(true); await page.run(0.05); emit(`${name}: ${k}, ${what}: made again`, () => [ui.root, at()]); await page.tap('Tab'); emit(`${name}: ${k}, ${what}: the next page`, () => [ui.name, at()]); } if (ui.win) ui.close(); await page.run(0.4);
    }
  }
  emit('what went wrong', () => page.errors.map((x) => String(x).split('\n')[0]));
}
