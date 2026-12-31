# A family of caves

One folder for each family: `dust` (Tally and moons), `oil` (Blackwell), `roots` (Stillwood), `ice` (Underglass). Fill yours; touch nothing outside it.
Read `../families.js` (`caveOf`, defaults in `NEUTRAL`), `../tools.js` (everything `decor(k)` gets) and `plain.js` (the stub's cave, a lake with a beach).
All of it is pure and runs in the worker, except `live` and `fx`. Meters, linear colours. In a cave's own numbers `y` is the height over its mouth, `z` goes in, `x` to the side.
Chance comes from the `r` you are given, never from `Math.random()`. Today's caves must not change: `node dev/caves-old.test.mjs`. Look: `dev/cave.html`, then `await show({ family: 'roots' })`, `await view('hall')`.

## row.js
`row`: the answers as data. What is left out is `NEUTRAL`.

| Word | Holds |
|---|---|
| `light` | `ambient` rgb; `sky` share of the sky's light that gets in, 0..1; `haze [small, wide]` per meter; `fog` rgb; `exposure`; `beam` true: daylight through one crack; `fall` true: the glows are daylight, multiplied by `FALL` (look.js), which the family's `live` sets each frame from the sun |
| `shape` | `large`, `small`: `{ name: { w how often, deep m at most, reach m } }`; `back [large, small]` when the hill has no room; `below` may go under the sea; `lobes`, `pillars` as in today's caves |
| `moves` | `slip` 0..1 everywhere on foot; `steps { always, shade }` or `{ after: 'oil', count, shade }`: prints that stay |
| `floor` | `bump` 0 even .. 1 as today |
| `rock` | `breaks`: some of `packed rings ice worn shelf smooth cells columns folds`; `bright` luminance; `chroma`; `rough`; `veins` that glow |
| `grows` | how much of today's `drips`, `stars`, `lashes`; 0 none, 1 as today |
| `liquid` | the colours of one: `{ water: { a: rgb, b: rgb } }` |
| `sound` | `now: [{ name (audio/sound.js), gain, rate, every, lp: each [from, to] }]` |
| `lives` | `wild` false: nobody; `elements`: which are preferred |
| `end` | `kind`, a name for the centre |
| `mouth` | `breath`, `lights`, `lamp` |
| `skin` | cells a side of one piece of the rock's skin, else 16 as before: larger is fewer draw calls |

`finds(world, make, r) -> [make(key, { name, role, props: { hard light springy live clear }, size, band, loot, colors: { a b bark glow }, like | nothing })]`: 4 to 6. `like` borrows a body of today (`caps reeds glass ore eggs bloom amber heart`); else `things[key]` in decor.js makes it. `tall`, `wide`, `grain`, `crease` if they matter. The order gives the ids: only ever add at the end.
`hues(world, plan, r, o) -> { wall wall2 floor glow glow2 haze }`, any of them, or null. `o` is what the brightness gave.

## carve.js
`carve[name](c) -> { end, full, liquids, zones, treasure, beam, pith, centre }`. Only `end` (a room) and `full` (is this what it should be? else it is tried again, ten times, then `back`) are needed.
`c`: `r world site kind rooms ways beams pillars first side small depth deepest reach`, and `grow(from, angle, wide, [far], radius, height, name, { w, hk, tries })`, `run(from, angle, length, r, h, radiusOfTheEnd, least)`, `way(a, b, r, h, more)`, `seat(x, z, r, h)` the highest floor a dome may have, `over(x, y, z, r, h)` is there rock over it, `clear(a, b, wide, [not these])`, `H(x, z)` the ground above, `loops(n, chance)`. All as in `../plan.js`.

- A room `{ x, y, z, r, h, k, a, up }`: `k: 'hall'` for the great one (radius 13 or more, in at least 6 of 10 large caves). `up`: the room before it.
- `shape: 'box'` with `w d` (half) and `yaw`: flat faces. `shape: 'egg'`. `shaft`: straight walls. `flat` 0..1 how uneven the floor is, `rough` the walls.
- `bowl: { r, flat, depth }`: a hollow in the floor, level within `flat`. A beach of 30 degrees or less needs `1.5 * depth / (r - flat) < 0.57`. No way goes on through a bowl.
- A way with `box: true` is a flat passage. `t0 t1`: where it slopes.
- `liquids: [{ kind: 'water' | 'oil', x, y, z, r, deep, harm, top }]`: `y` is its level. Over 1.25 m one swims, so what one wades is at most 1.1 m deep. The sheet, the feet, creatures and finds all follow from this.
- `zones: [..]`: each a round place `{ x, z, r, y0, y1 }` or one along a way `{ a, b, r, h }`, with any of `slip slide push [x, y, z] lift grip harm`: see `../zones.js`. None of them works on the way in or in the first room. `slide` 4 can still be walked up; 9 can not, so give it a stair beside it.
- `treasure: { x, y, z }`: where the rare thing lies: dry, off the dangers, reached without gifts. Left out, a place is looked for. `beam { x, y, z, yaw, long, wide }`. `pith { x, z }`: the middle of the rings. `centre { x, y, z, R }`: where `raise` stands (else the middle of the hall: name it when a lake is there).

`reshape(plan, N) -> (x, y, z, D, n1, n2) => D` or null: the last word on the rock. `D` is meters to it, above 0 in the air. Fill with `Math.min(D, ..)`, carve with `Math.max(D, ..)`. Asked at every point, so keep it short. The floor of the ways (1.25 m to each side) stays open after it.
`paint(plan, hues, N) -> (x, y, z, up, c) => c` or null: the colour of the skin; `up` 1 floor, -1 ceiling.

## decor.js
`decor(k)`: put things there. At least the finds: `for (const key of k.keys) k.sow(key, n, place, { d, flat, own, size })`. `k.hall`, `k.end`, `k.rooms`, `k.ways`, `k.plan`, `k.hues`, `k.row` and `k.world` are there too. Never forget the way out: one line of your own kind that leads to the day (`k.W` is meters to it).
`things { key(b, r, spec) }`: bodies of finds, about as tall as `spec.size`, on y = 0.
`live({ cave, hollow, row, hues, world, IN, add }) -> { update(dt, t, who), dispose() }` or null: what moves, on the page and not in the worker. `add(mesh, [x, y, z], fx)`; who: `{ at, lamp, speed }`. No allocation in `update`. `sound(name, o)` comes with the rest.

## centre.js
`raise(b, r, { H, R, k, hues, plan, stone, face }) -> { solids: [[x, z, r, y1]], lights: [[x, y, z, strength, radius, color]], keep }` or null: built into the mesher `b` at 0 0 0. `H` to the ceiling. `keep` goes on to `fx`.
`fx(centre, up, F, see) -> a mesh` or null: light and glass, one draw call, in `LAYER.FX`.

## mouth.js
`stand({ k, b, r, H, slab, solids, buds, base, side, lean, hues, plan, world, lip, w0, h0 })` or null: stones of its own. `slab(x, z, w, h, thick)`; keep `|x| < w0` free. `buds.push([x, y, z, size, 0 | 1])` small lights.

## light.js (only if the walls make their own light; ice has it)
Named by `index.js`, all may be left out. `walls(cave) -> { uniforms, pars, frag }`: joins the skin's shader (`wallMat`, `own`); `frag` runs late, on the light in `c`, and today's glowing veins are off. `sees(plan, D) -> (x, y, z, gx, gy, gz, D) => 0..1`: baked for each point in the worker, in the place of the veins (`vG.y`); how much of the roof it sees, say. `over`: a uniform for the water, what its mirror shows where the screen has nothing to mirror; 0 as today. `plan.own` (from `carve`): whatever plain data of yours these need; it comes along from the worker.

## Example
```js
export const carve = { nave(c) {
  const q = c.run(c.first, c.first.a, 26, 6, 12, 7) || c.first, hall = c.grow(q, q.a, 0.8, [8, 14], 16, 12, 'hall'); if (!hall) return { end: q, full: false };
  hall.shape = 'box'; hall.w = 11; hall.d = 15; hall.yaw = hall.a; hall.flat = 0.2;
  return { end: hall, full: true, treasure: { x: hall.x + 6, y: hall.y + 1, z: hall.z } };
}, .. };
```

## Limits
180 draw calls and 250k triangles in the worst view, under 2 s to build. Main route on foot both ways, no jump, no gift. `node dev/families.test.mjs <key>`.
