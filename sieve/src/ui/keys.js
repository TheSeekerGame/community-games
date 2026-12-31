// The keys as the player is told them (core/input.js is where they are read), and which of
// them open and close which window.
export const CONTROLS = [
  ['On foot', [[['W', 'A', 'S', 'D'], 'walk', 'left stick'], [['Mouse'], 'look', 'right stick'], [['E'], 'use, pick, hold to cut or scan', 'X'], [['F'], 'scan the area', 'Y'], [['Space'], 'hold to run, tap to jump', 'RB, A'], [['Space', 'X'], 'swim up, down', 'A, LT'], [['C'], 'sit', 'R3'], [['Tab'], 'compass, hold', 'LB'], [['M'], 'map', 'back'], [['T'], 'hold: back to the ship', 'down'], [['H'], 'hoverbike', 'left'], [['R'], 'up close: cut the line again', 'left'], [['G'], 'lamp', ''], [['V'], 'first or third person', 'L3'], [['Q'], 'take out a weapon, swap weapons', 'RT, left, right'], [['1', '2'], 'weapon 1, 2, again: put it away', 'down'], [['4', '5', '6'], 'take a form, again: change back', ''], [['E', 'F', 'Space'], 'in a fight: hit, special, dash', 'X, Y, B'], [['X', 'Z'], 'drink a potion', 'in a fight: up, R3']]],
  ['In the ship', [[['W', 'S'], 'throttle up, down. It stays where you set it', 'left stick, RT'], [['Mouse'], 'steer', 'right stick'], [['A', 'D'], 'roll in space, turn near the ground', 'left stick'], [['Space'], 'hold to boost', 'RB'], [['R', 'X'], 'up, down', 'A, LT'], [['E'], 'go to target', 'X'], [['Tab'], 'keep hold of a target, again: the next', 'LB'], [['L'], 'land, take off', 'down'], [['M'], 'map, again for the star map', 'back'], [['1', '2', '3'], 'view: cockpit, clear cockpit, outside', ''], [['V'], 'next view', 'L3'], [['C'], 'hold to look around', 'R3']]],
  ['On the map', [[['Arrows'], 'jump to the next thing that way', 'pad'], [['W', 'A', 'S', 'D'], 'turn the view, on the ground move over it', 'right stick'], [['Drag'], 'move, near a planet turn. With the right button always turn', 'left stick'], [['Click'], 'choose, again: go in', ''], [['Wheel'], 'nearer, further. So do Space and X', 'A, RT, LT'], [['M'], 'one step back out', 'back'], [['E'], 'go to what is chosen', 'X'], [['L', '/'], 'list of places, search', 'RB'], [['H', 'C'], 'home, to you', 'Y, L3'], [[',', '.'], 'last visited places', 'LB'], [['P', 'N'], 'pin, name', 'R3'], [['1-9'], 'your favourites. On an empty one, twice: put this place there', ''], [['Tab'], 'what to show', ''], [['G'], 'light the night side', '']]],
  ['Anywhere', [[['I'], 'equipment', 'up'], [['O'], 'tools', 'up, LB'], [['J'], 'log', 'right'], [['Q'], 'back', 'B'], [['Esc'], 'pause', 'start']]],
];
// the same for thumbs on glass: the round buttons say what they do, so only what they do not say
export const THUMBS = [
  ['On foot', [['Left thumb', 'walk'], ['Right thumb', 'look'], ['run', 'hold to run'], ['use', 'pick, hold to cut or scan'], ['scan', 'scan the area'], ['way', 'compass'], ['map', 'map, go to the ship or a base'], ['ship', 'hold: back to the ship'], ['weapon', 'take it out, the pictures below change it'], ['hit', 'in a fight. The other buttons: special and dash'], ['bottle', 'drink the potion']]],
  ['On the star map', [['One finger', 'move, near a planet turn'], ['Two fingers', 'turn, and pinch for nearer and further'], ['Tap', 'choose it, tap again to go in']]],
  ['In the ship', [['Left thumb', 'up, down: throttle, it stays. Sideways: roll, turn'], ['faster', 'hold to boost'], ['Right thumb', 'steer'], ['go', 'go to target'], ['Tap a world', 'keep hold of it'], ['map', 'map, star map']]],
];
// the four maps, from far to near. The same tabs stand on each of them
export const LEVELS = ['Stars', 'System', 'Planet', 'Ground'];
export const HOT = { KeyO: 'shop', KeyI: 'bag', KeyB: 'bag', KeyJ: 'worlds' };
const DIR = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
export const dirOf = (code) => DIR[code] || null;
