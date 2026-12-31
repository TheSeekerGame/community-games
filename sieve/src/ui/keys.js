// The keys as the player is told them (core/input.js is where they are read), and which of
// them open and close which window.
export const CONTROLS = [
  ['On foot', [[['W', 'A', 'S', 'D'], 'walk', 'left stick'], [['Mouse'], 'look', 'right stick'], [['E'], 'use, pick, hold to cut or scan', 'X'], [['F'], 'scan the area', 'Y'], [['Space'], 'hold to run, tap to jump', 'RB, A'], [['Space', 'X'], 'swim up, down', 'A, LT'], [['C'], 'sit', 'R3'], [['Tab'], 'compass, hold', 'LB'], [['M'], 'map', 'back'], [['T'], 'hold: back to the ship', 'down'], [['H'], 'hoverbike', 'left'], [['R'], 'up close: cut the line again', 'left'], [['G'], 'lamp', ''], [['V'], 'first or third person', 'L3'], [['Q'], 'take out a weapon, swap weapons', 'RT, left, right'], [['1', '2'], 'weapon 1, 2, again: put it away', 'down'], [['4', '5', '6'], 'take a form, again: change back', ''], [['E', 'F', 'Space'], 'in a fight: hit, special, dash', 'X, Y, B'], [['X', 'Z'], 'drink a potion', 'in a fight: up, R3']]],
  ['In the ship', [[['W', 'S'], 'fly, brake', 'left stick, RT'], [['Mouse'], 'steer', 'right stick'], [['Space'], 'hold to fly faster', 'RB'], [['R', 'X'], 'up, down', 'A, LT'], [['E'], 'go to target', 'X'], [['L'], 'land, take off', 'down'], [['M'], 'map, again for the star map', 'back'], [['V'], 'outside view', 'L3']]],
  ['Anywhere', [[['I'], 'equipment', 'up'], [['O'], 'shop', 'up, LB'], [['K'], 'workbench, on the ship', ''], [['J'], 'log', 'right'], [['Q'], 'back', 'B'], [['Esc'], 'pause', 'start']]],
];
// the same for thumbs on glass: the round buttons say what they do, so only what they do not say
export const THUMBS = [
  ['On foot', [['Left thumb', 'walk'], ['Right thumb', 'look'], ['run', 'hold to run'], ['use', 'pick, hold to cut or scan'], ['scan', 'scan the area'], ['way', 'compass'], ['map', 'map, go to the ship or a base'], ['ship', 'hold: back to the ship'], ['weapon', 'take it out, the pictures below change it'], ['hit', 'in a fight. The other buttons: special and dash'], ['bottle', 'drink the potion']]],
  ['In the ship', [['Left thumb', 'fly, brake'], ['faster', 'hold to fly faster'], ['Right thumb', 'steer'], ['go', 'go to target'], ['map', 'map, star map']]],
];
export const HOT = { KeyO: 'shop', KeyI: 'bag', KeyB: 'bag', KeyJ: 'worlds' };
const DIR = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
export const dirOf = (code) => DIR[code] || null;
