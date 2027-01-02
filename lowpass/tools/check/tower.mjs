// The flight over the Obelisk, checked headlessly: node --import ./tools/check/reg.mjs tools/check/tower.mjs
// Every ship goes up its face and down the other side in good time, and neither a ship nor
// its camera is ever inside it, whichever way they come; a new pilot, flying straight on,
// passes it by.
const ROOT = new URL('../../', import.meta.url).href;
const THREE = await import('three');
const { Ship } = await import(ROOT + 'src/ship/ship.js');
const { Cameras } = await import(ROOT + 'src/ship/camera.js');
const { SHIPS } = await import(ROOT + 'src/ship/designs.js');
const { HOME, ROOF, homeOutside, homeRise, homeStart, roofAt } = await import(ROOT + 'src/world/home.js');
const { canopyTop } = await import(ROOT + 'src/world/terrain.js');
const DT = 1 / 60;
let fails = 0;
const check = (ok, what) => { if (!ok) { fails++; console.log('FAIL', what); } };

// the ship flown from (x, z): how long it took going up and down, and how often something
// was inside the tower
function fly(ship, x, z, heading, { secs = 60, boost = false, mode = 'chase', steer = () => 0 } = {}) {
  ship.place(x, z, heading);
  ship.boost = boost ? 1 : 0;
  const cams = new Cameras(1.6), at = {};
  cams.mode = mode;
  cams.floor = (X, Z) => Math.max(canopyTop(X, Z), roofAt(X, Z)) + 3;
  let inside = 0;
  for (let t = 0; t < secs; t += DT) {
    ship.update(DT, steer(t), boost);
    ship.sync({ x: 0, z: 0 }, 0);
    cams.exterior(ship, DT);
    const r = homeRise(ship.x, ship.z), c = cams.pos;
    if (r > 0.01) at.low0 ??= t;
    if (r > 0.99) at.high0 ??= t;
    if (at.high0 !== undefined && r < 0.99) at.high1 ??= t;
    if (at.high1 !== undefined && r < 0.01) at.low1 ??= t;
    if (roofAt(ship.x, ship.z) > ship.y - 6 || (homeOutside(c.x, c.z) <= 0 && c.y < ROOF - 30)) inside++;
    if (ship.y < canopyTop(ship.x, ship.z)) inside++;
  }
  return { up: at.high0 - at.low0, down: at.low1 - at.high1, inside };
}

for (const design of SHIPS) for (const boost of [false, true]) {
  const ship = new Ship(new THREE.Scene(), {}, design), a = HOME.yaw;
  const r = fly(ship, HOME.x + Math.sin(a) * 450, HOME.z + Math.cos(a) * 450, a + Math.PI, { boost });
  console.log(`${(design.id || design.name).padEnd(8)} ${boost ? 'boosting' : 'cruising'}: up in ${r.up.toFixed(1)} s, down in ${r.down.toFixed(1)} s`);
  check(r.up < 16 && r.down < 16 && !r.inside, `${design.id} ${JSON.stringify(r)}`);
}
const ship = new Ship(new THREE.Scene(), {}, SHIPS[0]);
for (let i = 0; i < 48; i++) {
  const b = i * 2.4, off = (((i * 37) % 100) - 50) * 9, mode = ['chase', 'far', 'low'][i % 3];
  const r = fly(ship, HOME.x + Math.sin(b) * 620 + Math.cos(b) * off, HOME.z + Math.cos(b) * 620 - Math.sin(b) * off, b + Math.PI, { secs: 45, boost: i % 2 === 0, mode, steer: (t) => (i % 4 === 0 ? Math.sin(t * 0.5 + i) : 0) });
  check(!r.inside, `pass ${i}, ${mode}: inside for ${r.inside} frames`);
}
// let go by a landing at some other height, it goes on from there
ship.place(HOME.x + 3000, HOME.z, 0);
ship.y += 25;
const y = ship.y;
ship.update(DT, 0);
check(Math.abs(ship.y - y) < 1, 'a height given to it is kept');
const S = homeStart();
ship.place(S.x, S.z, S.heading);
let met = 0;
for (let t = 0; t < 200; t += 1 / 30) { ship.update(1 / 30, 0); met = Math.max(met, homeRise(ship.x, ship.z)); }
check(met < 0.05, `straight on from the start it is lifted ${met}`);
console.log(fails ? `${fails} FAILURES` : 'all passed');
process.exit(fails ? 1 : 0);
