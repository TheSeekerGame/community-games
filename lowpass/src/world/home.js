// The Obelisk: what every pilot first sees ahead, the same for every pilot. A slab
// of dark stone some nine hundred meters tall standing out of the forest (its trees come
// up to a thirty-fifth of it, as on the cover of qntm's "There Is No Antimemetics
// Division" that it is after), split down one side by a narrow slit. A pad is on its
// roof. It is the uplink: scans are transmitted within sight of it (UPLINK_R), and it
// posts the day's commissions (commissions.js).
//
// Only numbers here, and the shape's footprint, so that anything (the terrain's trees,
// the ship's height) may ask without importing the world. obelisk.js builds it.

export const HOME = {
  x: 700, z: -1666,        // its middle (a place no site stands within a kilometer of)
  yaw: 0.35,               // turned so: its broad face looks a little east of south
  ground: 17,              // the lowest ground under it (it is sunk below)
  // the two slabs, along its length (x in its own frame), from the left: widths, heights
  slabs: [{ w: 320, h: 900 }, { w: 150, h: 872 }],
  slit: 14,                // the gap between them
  depth: 150,
};
export const HOME_W = HOME.slabs[0].w + HOME.slit + HOME.slabs[1].w;
export const ROOF = HOME.ground + HOME.slabs[0].h;     // the pad's height (the taller slab)
export const UPLINK_R = 12000;                         // within this, scans can be transmitted
export const HOME_CODE = 'THE OBELISK';

// (x, z) in the obelisk's own frame: u along its length (0 at its middle), v across
export function homeLocal(x, z) {
  const dx = x - HOME.x, dz = z - HOME.z, c = Math.cos(HOME.yaw), s = Math.sin(HOME.yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}
// and back
export function homeWorld(u, v) {
  const c = Math.cos(HOME.yaw), s = Math.sin(HOME.yaw);
  return [HOME.x + u * c + v * s, HOME.z - u * s + v * c];
}

// how far (x, z) is outside its footprint (0 or less: under it)
export function homeOutside(x, z) {
  const [u, v] = homeLocal(x, z);
  const du = Math.abs(u) - HOME_W / 2, dv = Math.abs(v) - HOME.depth / 2;
  return du > 0 || dv > 0 ? Math.hypot(Math.max(du, 0), Math.max(dv, 0)) : Math.max(du, dv);
}

// the roof under (x, z) (the slab's own height), or -Infinity
export function roofAt(x, z) {
  const [u, v] = homeLocal(x, z);
  if (Math.abs(v) > HOME.depth / 2) return -Infinity;
  const a = -HOME_W / 2, b = a + HOME.slabs[0].w, c = b + HOME.slit;
  if (u >= a && u <= b) return HOME.ground + HOME.slabs[0].h;
  if (u >= c && u <= HOME_W / 2) return HOME.ground + HOME.slabs[1].h;
  return -Infinity;
}

// How a ship flies over it: low over the forest until it is close, then up along its face,
// over the roof, and down the other side as steeply (ship.js). 0 out over the forest, 1
// over the roof and a little way out from its edges: eased at both ends, so nothing jolts.
export const RISE_FAR = 300, RISE_NEAR = 34;
export function homeRise(x, z) {
  const dx = x - HOME.x, dz = z - HOME.z;
  if (dx * dx + dz * dz > 360000) return 0;       // (600 m: farther than any of it reaches)
  const t = (RISE_FAR - homeOutside(x, z)) / (RISE_FAR - RISE_NEAR);
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10);
}

// where a new ship starts: out over the forest, its broad face and the slit ahead and a
// little to the right, its whole height on the screen; straight on, the ship passes it by
// (and comes, past it, to a stand of gold birches). view: how far to either side one sees
// (radians): on a phone held upright the tower is nearer the middle, to be seen whole
const START = { bearing: 0.42, dist: 2700, aside: 0.2, half: 0.1 };
export function homeStart(view = 1) {
  const { bearing, dist } = START, aside = Math.max(0.05, Math.min(START.aside, view - START.half));
  return { x: HOME.x + Math.sin(bearing) * dist, z: HOME.z + Math.cos(bearing) * dist, heading: bearing + Math.PI + aside };
}
export const homeDist = (x, z) => Math.hypot(x - HOME.x, z - HOME.z);
