# A type of world: one folder

`src/types/<id>/` holds all that makes one type (`tally blackwell stillwood underglass`). Nobody else writes there, and a type needs to write nowhere else.
Every file is there already as a neutral stub, and the registries already read it. Names of exports, arguments and results are fixed.
The table of types and the draw: `src/universe/types.js`. Look at one: `dev/planet.html?type=tally` (`&nth=2` the next one, `&gen=1`). In the game: `index.html?test`, the test flight, a journey of its own.

| File | Export | Read by | Runs in |
|---|---|---|---|
| `dress.js` | `dress(world, rng)` | `universe/types.js` | everywhere, no THREE |
| `own.js` | `own(T, h, x, y, z, cut) -> h`, and if wanted `ready(T) -> state` | `planet/own.js` | workers and main, no THREE |
| `skin.js` | `skin = { define, pars, frag, after, uniforms(world) }` or `null` | `planet/skins.js`, `ground.js` | main |
| `lives.js` | `livesOn(world, kit) -> { flora, minerals, fauna, fish, singular, veils }` | `essence/lives.js` | main, no THREE |
| `relics.js` | `relics = { name: (spec, world) -> { lods, ... } }` | `life/relics.js` | workers |
| `sky.js` | `sky(world, base) -> base` | `gfx/skies.js`, `audio/outside.js` | main, no THREE |
| `regions.js` | `regions = [{ id, at: { age, cover, height }, share, ... }]` | `planet/biomes.js` | everywhere, no THREE |

Names in `relics` are shared by all types: begin them with something of your own.

## dress.js
`world` is finished by the general recipe, and already larger (`radius`, `land.continent`). Change its plain fields in place. `rng` is a stream of its own: draw what you like.
Must set `world.land.own = { kind: '<id>', ... }`; put into it every number your `own.js` needs. Only plain data: it travels to the workers.
`kind` stays `'land'`; never touch `n sun seed name chord nature essence gen family type radius`.
Helpers in `kit.js`: `drop(w, 'shape', 'great', 'edges', 'cap', 'sheet')`, `dry(w)` no sea, `dead(w)` life 0, `paint(w, { g0: '#..', ... }, k)` colours, with a share k of what the world had, `skin(w, shows)` a ground of its own.
In `land.own` two more may stand: `hides: ['plated', ...]` the only hides beasts have here, `beasts` 0..1 how often one meets any.

| Knob | What it does |
|---|---|
| `land.form` 0..1 | how strong the hills of the natures are (default 1). At 0.15 it is nearly a plain |
| `land.range` 0..1 | how much of the mountain ranges there is (default 1) |
| `land.relief`, `land.rough` | height of everything; the fine unevenness under 170 m |
| `land.shape` | one of the shapes of `terrain.js _shape` with its numbers (`dunes pan domes mesa ...`), or dropped |
| `land.sheet` | a hand of mirroring water at this height, in `pal.water`. The ground is never more than 0.4 m below it, so cut your basins down to it. `terra.sea` stays `null` |
| `land.sea` | height of the sea or `null`. Grade 7 and 8 need a sea above -25 with 11 to 85 m of water |
| `land.own.mouth` `[lo, hi]` | meters over the sea a cave mouth may lie: none under `lo` (15 if left out), one over `hi` only where there is hardly another |
| `land.wide`, `land.tall` | 1.5 and 1.3 from the size of generation 1: leave them |
| `pal` | `g0 g1` ground low and high, `rock sand water snow bark f0 f1 f2 accent accent2 sky fog`, `g2` the other ground: your skin's far colour. Linear rgb |
| `air` | `see` m, `cloud wind storm aurora` 0..1, `falls`, `fogTop valley haze`. `density: 0` is no air at all |

## own.js
Called in `sample()` after the great shape, before great places, fine relief and beaches. `x y z` are meters from the middle of the world (`x / T.R` is the direction).
It gets the height so far and gives the new one. May set, for this point only (all three are 0 before): `T.flat` 0..1 takes away the fine unevenness, `T.sand` 0..1 is loose ground, `T.mark` 0..1 is yours.
With regions: `biomeAt` also gives `host` and `wide`, the region a pocket lies in and the meters to its border. Build a landform on these two, `gap` leaps where a pocket lies near.
`land.sheet` is a level sheet of water one wades through; `land.mirror` (0.6) under 0.5 makes it dark as oil, `land.wave` (0.05) is how much moves on it. A spec with `fuel: 'residue'` is named by the scanner and not taken; `beds: false` on a large relic keeps the rock's beds off it.

`T.mark` goes three ways: to the skin as `mark`, to the scatter rule `own`, and to the globe and the map as the share of `pal.g2`.
If `T.mine.show` is set, the globe and the map draw that instead of `T.mark`. If `T.mine` has `lone(dir, m, seed, kind) -> direction or null`, veins and strange trees stand only where it says (`ruins/finds.js`).
At hand: `T.N T.M` noise (`n(x,y,z)` -1..1, `fbm(x,y,z,len,oct,cut)`, `ridge`, `cell(x,y,z,T.c)`), `T.R`, `T.land`, `T.world`, `T.sea`, `T.o.mount` how much range is here, `T.gx gy gz` the grain axis, `T.mine` what `ready(T)` gave.
`ready(T)` runs once per world: work out constants and make arrays there. `own` allocates nothing, calls nothing random, and stays under 0.5 microseconds (`sample` under 3.2 in all).
`cut`: shapes shorter than this many meters must fade out (the mesh is that coarse). The same point with the same cut gives the same height in every worker.

## skin.js
`frag` runs for each pixel of the ground after the natural ground is mixed and before rock, snow, grain and light. Change `alb` (linear colour), `gloss`, `N` (normal), `ao`, or add light with `lum += vec3(..)`.
Given: `mark`; `q` place in m (repeats every 512 m, so whole numbers of waves in 512), `vP` from the eye, `up`, `alt`, `slope` 0..1, `hill`, `d` distance, `px` m in one pixel, `foot` m along the ground in one pixel (fade by it, or it flickers), `near mid` 1 close by, `n0 n1 n2 n3 n5` noise from coarse to fine, `clump`, `vC` natural colour, `uOther` (`pal.g2`), `uAccent uRock uHigh uSnow`, `tNoise tCells`, `uTime`, `uSunDir`.
`pars` stands before `main()`: your uniforms and functions. `after` runs on the finished light in `c`. Needs `skin(w)` in `dress.js`, or `mark` is the general skin's share and its picture stays underneath.
Without a `skin.js` but with `skin(w)`, T.mark colours only the globe and the map.

## lives.js
Begin with `const out = kit.base()`: stone, crystal, loose stone, ore, and life behind the veils, which every type keeps. Then add your own. At most three kinds of relic.
`kit.spec(role, nature, o)` and `kit.beast(role, nature, o)` are those of `essence/ecology.js`. `kit.nat` the three natures, `kit.GEO` where stone lies.
`kit.relic(name, nature, { size: [a, b], per, slope, patch, scale, large, role, take, hover: [lo, hi], own: [lo, hi], way })`: `per` on a hectare, `hover` meters over the ground, `own` only where `T.mark` lies between, `way` all turned with the wind give or take so many radians, `large` one sees it from 2,600 m and cannot walk through, `role: 'tree'` counts as wood.
`stand: '<name>'` instead of `per`: not strewn, but exactly where `T.mine.stand('<name>', face, n, ix, iy, centre)` puts them (8 numbers each, as `scatter()` in `planet/build.js`).
`bio: { ruled: 1, worn: 0.3 }`, for `spec` and `relic`: how much of it stands in which of your regions, 0..1; in those not named none. Without `bio` it stands in all. What does not belong is refused before the ground is asked, so this is also the cheapest way to thin out.
Names come from the order of the calls: **what has shipped keeps its place, new things go last.** Draw from `new Rng(world.seed, '<id>')`.

## relics.js
`lods`: three `Mesher` builds, coarser each time, 1,200 / 300 / 60 triangles, foot at y = 0, height `spec.size`. `radius` is what one bumps into. The rest (`reach hollow doubleSide wrap feet`) as in `life/minerals.js`. How near turns into far is done for you.

## regions.js
Beside `at share edge pocket odd` (`planet/biomes.js`) a region may have a ground colour: `low: '#..', high: '#..'` (hollows, rises), `tint` 0..1 how far from `pal.g0 pal.g1` toward them (0.85 if not said). The same colours show on the ground, the map and the globe, and melt over the border (`planet/coats.js`); your skin gets them as `vC`.
Ask in `own.js` for the region of a point with `biomeAt(T, x, y, z, out)` of `planet/biomes.js`, anywhere else with `T.biome(dx, dy, dz)`.

## sky.js
Gets what `skyOf` chose (its first lines say what there is) and may change any of it, once per world. `base.sound = { beds: [{ noise: 'brown', hz: 90, q: 3, gain: 0.2, wind: 0, sway: 0.3, when: null }] }`: three at most, `wind` how much of it needs wind, `sway` how far it follows the gusts, `when` `'day'` or `'night'`. `base.sound.tick(rack, seeker, now)`, if there, runs each frame out of doors while there are beds.

## Example: stripes that lie across a plain, with a stone on some of them
```js
// dress.js
import { dead, dry, drop, paint, skin, hex } from '../kit.js';
export function dress(w, rng) { drop(dry(dead(w)), 'shape', 'great', 'cap'); w.land.form = 0.1; w.land.range = 0; paint(w, { g0: '#777', g1: '#999' }); w.pal.g2 = hex('#444'); skin(w); w.land.own = { kind: 'tally', every: rng.range(60, 70) }; }
// own.js
export const ready = (T) => ({ k: T.R / T.land.own.every });
export function own(T, h, x, y, z, cut) { const u = Math.asin((x * T.gx + y * T.gy + z * T.gz) / T.R) * T.mine.k, t = Math.abs(u - Math.round(u)); T.mark = t < 0.1 && cut < 30 ? 1 : 0; return h - 3 * T.mark; }
// skin.js
export const skin = { define: 'TALLY', pars: '', frag: 'alb = mix(alb, uOther * (0.9 + 0.2 * n2), smoothstep(0.4, 0.6, mark));' };
// lives.js
export function livesOn(w, kit) { const out = kit.base(); out.minerals.push(kit.relic('tallyPost', kit.nat[0], { size: [1.8, 2.4], per: 4, own: [0.5, 1], way: 0.05 })); return out; }
// relics.js
import { Mesher } from '../../gfx/kit.js';
export const relics = { tallyPost: (s, w) => ({ lods: [8, 5, 3].map((n) => new Mesher().paint(w.pal.rock).lathe([[0.3, 0], [0.2, s.size], [0, s.size]], { sides: n }).build()), radius: 0.3 }) };
```
A new type: a folder, a row in `universe/types.js`, and one line in each of the seven registries.
