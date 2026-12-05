// A short way to write patterns by hand. A pattern is what SEEKER plays in a loop:
// { rate: steps per beat, length: steps, notes: [[step, row, steps long, loudness, chance]] }.

const DRUMS = { kick: 0, snare: 1, clap: 2, hat: 3, open: 4, tom: 5, block: 6, shaker: 7 };
const HITS = { x: 0.8, X: 1, o: 0.5 };

// Drums: a string per row, a sign per step. x is a hit, X an accent, o a soft hit, - nothing;
// a ? after a hit lets it fall only every second time. Bars (|) and spaces are for the eye.
// The rows are SEEKER's eight; what "tom", "block" and "shaker" sound like depends on the kit.
export function drums(rate, rows) {
  const notes = [];
  let length = 0;
  for (const [name, str] of Object.entries(rows)) {
    if (!(name in DRUMS)) throw new Error(`no drum row "${name}"`);
    let step = 0;
    for (const c of str.replace(/[\s|]/g, '')) {
      if (c === '?') {
        const last = notes[notes.length - 1];
        if (!last || last[1] !== DRUMS[name] || last[0] !== step - 1) throw new Error(`row "${name}": a ? needs a hit before it`);
        last[4] = 0.5;
        continue;
      }
      if (c in HITS) notes.push([step, DRUMS[name], 1, HITS[c], 1]);
      else if (c !== '-') throw new Error(`row "${name}": "${c}" is no drum sign`);
      step++;
    }
    if (length && step !== length) throw new Error(`row "${name}" has ${step} steps, the rows before it ${length}`);
    length = step;
  }
  return { rate, length, notes };
}

// A voice: one token per step, separated by spaces. A number is a row of the palette (0 is the
// root, 6 the root an octave higher in a palette of six, negative rows lie below); 0+2+4 sounds
// rows together; . is a rest; _ holds what sounds for another step. After a note: ! an accent,
// ~ soft, then ? for a note that falls only every second time. Bars (|) are for the eye.
export function line(rate, str) {
  const notes = [];
  let step = 0, last = [];
  for (const tok of str.replace(/\|/g, ' ').trim().split(/\s+/)) {
    if (tok === '_') {
      if (!last.length) throw new Error(`step ${step}: nothing sounds that _ could hold`);
      for (const n of last) n[2]++;
    } else if (tok === '.') last = [];
    else {
      const m = /^(-?\d+(?:\+-?\d+)*)([!~]?)(\??)$/.exec(tok);
      if (!m) throw new Error(`step ${step}: "${tok}" is no note`);
      const vel = m[2] === '!' ? 1 : m[2] === '~' ? 0.5 : 0.8;
      last = m[1].split('+').map((row) => [step, Number(row), 1, vel, m[3] ? 0.5 : 1]);
      notes.push(...last);
    }
    step++;
  }
  return { rate, length: step, notes };
}
