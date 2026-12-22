// The keys as the player is told them (core/input.js is where they are read), and which of
// them open and close which window.
export const CONTROLS = [
  ['On foot', [[['W', 'A', 'S', 'D'], 'walk', 'left stick'], [['Mouse'], 'look', 'right stick'], [['E'], 'use, pick, hold to cut or scan', 'X'], [['F'], 'scan the area', 'Y'], [['Space'], 'jump, swim up', 'A'], [['X'], 'swim down', 'LT'], [['Shift'], 'run', 'RB'], [['C'], 'sit', 'R3'], [['Tab'], 'compass, hold', 'LB'], [['G'], 'lamp', ''], [['V'], 'first or third person', 'L3']]],
  ['In the ship', [[['W', 'S'], 'speed', 'left stick, RT'], [['Mouse'], 'steer', 'right stick'], [['Shift'], 'boost', 'RB'], [['Space', 'X'], 'up, down', 'A, LT'], [['E'], 'go to target', 'X'], [['L'], 'land, lift off', 'down'], [['M'], 'star chart', 'back'], [['V'], 'outside view', 'L3']]],
  ['Anywhere', [[['I'], 'satchel', 'up'], [['J'], 'worlds', 'right'], [['Q'], 'back', 'B'], [['Esc'], 'pause', 'start']]],
];
// the same for thumbs on glass: the round buttons say what they do, so only what they do not say
export const THUMBS = [
  ['On foot', [['Left thumb', 'walk'], ['Right thumb', 'look'], ['use', 'pick, hold to cut or scan'], ['scan', 'scan the area'], ['way', 'compass, hold']]],
  ['In the ship', [['Left thumb', 'speed'], ['Right thumb', 'steer'], ['go', 'go to target'], ['chart', 'star chart']]],
];
export const HOT = { KeyI: 'satchel', KeyB: 'satchel', KeyJ: 'worlds' };
const DIR = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
export const dirOf = (code) => DIR[code] || null;
