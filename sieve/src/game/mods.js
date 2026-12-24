// The parts made apart from the core. Each is optional: if one is missing or broken the game
// goes on without it and says so once in the console.
const list = {
  stars: '../space/stars.js', artefacts: '../space/artefacts.js', lattice: '../space/lattice.js', sky: '../space/sky.js', system: '../space/system.js', chart: '../space/chart.js',
  herd: '../life/herd.js', fish: '../life/fish.js', singular: '../life/singular.js', counters: '../life/counters.js', answer: '../life/answer.js',
  remainders: '../ruins/remainders.js', landmarks: '../ruins/landmarks.js', elsewhere: '../ruins/elsewhere.js', gate: '../ruins/gate.js', otherside: '../ruins/otherside.js', holds: '../ruins/holds.js', string: '../ship/string.js', letter: '../story/letter.js', pairs: '../essence/pairs.js', self: '../essence/self.js', weather: '../gfx/weather.js', effects: '../gfx/effects.js',
  cutview: '../craft/view.js', toolmodel: '../craft/tool-model.js', ship: '../ship/ship.js', body: '../seeker/body.js', tools: '../seeker/tools.js', crew: '../crew/crew.js', chain: '../crew/chain.js', wallet: '../crew/wallet.js', art: '../crew/art.js', voice: '../crew/voice.js',
  sound: '../audio/sound.js', ui: '../ui/ui.js', words: '../ui/words.js', names: '../essence/names.js',
};
export async function loadMods() { const out = {}; await Promise.all(Object.entries(list).map(([k, p]) => import(p).then((m) => { out[k] = m; }).catch((e) => { console.warn(`without ${k}:`, e.message); }))); return out; }
