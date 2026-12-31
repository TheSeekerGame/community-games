# Stages A and B, version 1

Builds stage A (the map) and stage B (new planets) of `docs/metagame/roadmap.md`. The specs in `docs/superpowers/specs/2026-12-30-*.md` decide what; this file decides who builds which part, in which files, and how the parts meet.
Version 1 means: every part is there, works and looks good. Fine tuning is version 2.

## Rules for everybody
1. **Old worlds never change.** A world of generation 0 stays line for line. `dev/endless.test.mjs` passes with its old sums, always.
2. **Stage B is hidden.** `GEN_NOW` stays 0. `?gen=1` in the address turns on generation 1, with a journey saved under a key of its own, so that a trial never touches a real journey. Stage A is on for everybody.
3. **Nothing from later stages.** No fuel, heart, damage or paid scans. The card and the panel leave those lines out; they never show an invented number. Residue and ice can be seen, not taken.
4. House rules of `ARCHITECTURE.md`: look at pictures of what you make, deterministic draws, no allocation per frame, budgets of draw calls and triangles. Plain words on screen, no em dashes there.
5. Each builder works in a git worktree and branch of its own, touches only its files, and commits there. The coordinator merges.
6. Tests: write those the spec names for the part, run them and those of the code touched, at the end.
7. **Never exactly the same twice** (principle 19 in `docs/research/worldbuilding/principles.md`): what repeats differs by 5 to 10% in size, by its turn, a slight lean and shade, drawn from the place's own number. Not where sameness is the idea, as with the spacing of Tally's grooves. Single sounds do this by themselves in `Rack.shot()`.

## Contracts
**World fields**, plain, travel to workers: `world.gen` (0 or 1), `world.family` (`counted hollow harsh living` or null), `world.type` (id or null), `world.land.own = { kind, ... }`.

**One folder for each type**, `src/types/<id>/`, so that types never share a file:

| File | Exports | Read by |
|---|---|---|
| `dress.js` | `dress(world, rng)`: climate, colours, air, `land.own`. Pure, no THREE | `universe/types.js` |
| `own.js` | `own(T, h, x, y, z, cut) -> h`: the landform; may set `T.flat T.sand T.mark` | `planet/own.js` |
| `lives.js` | `livesOn(world, kit) -> { flora, minerals, fauna, fish, singular, veils }` | `essence/lives.js` |
| `relics.js` | builders by name, same shape as `buildMineral` | `life/relics.js` |
| `skin.js` | `{ define, pars, frag }`: GLSL behind its own `#ifdef` | `planet/skins.js`, used by `ground.js` |
| `sky.js` | `sky(world, base) -> base` changed; also the sound bed's numbers | `gfx/skies.js`, `audio/outside.js` |
| `regions.js` | the regions of the type: `[{ id, at:{ age, cover, height }, share, ... }]` | `planet/biomes.js` |

**One folder for each cave family**, `src/caves/family/<key>/`, keys `dust oil roots ice`: `row.js` (the ten answers as data), `carve.js`, `decor.js`, `centre.js`, `mouth.js`. Read by `src/caves/families.js`, `caveOf(world, site) -> row`.
Registries hold a working neutral stub for each file, so everything runs before the parts arrive.

**Climate**, `src/game/climate.js`: pure `stormAt(world, t) -> { kind, harsh 0..1, next seconds }`; class with `update(dt)`, `shield`, `danger`, `sign`. Reads `caves.shelter(p)` and `caves.feel(p).harm` if there.
**Places**, `src/planet/biomes.js`: `biomesOf(world) -> list`, `biomeAt(T, x, y, z, out)`: one cell method for living biomes and for regions. `sample()` gives `o.bio o.bio2 o.edge`.
**Knowing**, `src/game/atlas.js`: `step(world) -> 0..4`, `seen look name note pin fav home`, never makes an entry in `worlds`.
**Leaving**, `src/ui/card.js` asked through `acts.ask(to)`; nothing else may call what sets off.
**Hints** only where generation 1 is on, for generation 0 has no families to tell of.

## Parts
| # | Part | Spec | Main files | After |
|---|---|---|---|---|
| 1 | **Core**: types, draw, generation in saves, sun in the key, cases, size, all type registries with stubs, `?gen=1` | types: chosen, never changes, size, cases, build step 1 | `universe/*`, `game/save.js game.js`, `planet/own.js skins.js terrain.js ground.js build.js`, `essence/lives.js`, `life/relics.js` | |
| 2 | **Cave core**: sums of today's caves, families, rows, `feel`, `shelter`, room shapes, rocks | caves 5 to 11, steps 1 and 3 | `caves/*`, `seeker/controller.js` | |
| 3 | **Climate**: storms, shield, warning | types: climates | `game/climate.js conditions.js`, `gfx/weather.js` | |
| 4 | **Place cells**: cells, climate table, pockets, odd ones, borders; map colours later | biomes: how a point finds its biome | `planet/biomes.js` and its test only | |
| 5 | **Aim and card** | map 8, 10 | `game/aim.js acts.js flight.js deep.js`, `ui/card.js flight-hud.js` | |
| 6 | **Atlas and log** | map 9, 12 | `game/atlas.js`, `ui/codex.js` and a log page | |
| 7 | **Zoom**: stars, system, globe, veil | map 2, 3, 13 | `space/chart.js system.js bodymap.js veil.js`, `ui/chart.js` | |
| 8 to 11 | **Surfaces**: Tally, Blackwell, Stillwood, Underglass, each with its regions | types, biomes regions | `src/types/<id>/` | 1, 4 |
| 12 to 15 | **Caves**: Emptied Rooms, Black Lakes, Root Halls, Under the Ice | caves 4 | `src/caves/family/<key>/` | 2 |
| 16 | **Living biomes**: ground, rulers, age, spacing, animals, sound | biomes 2 to 5 | `essence/ecology.js`, `planet/build.js terrain.js`, `life/herd.js` | 1, 4 |
| 17 | **Map controls and panel**: one set of keys, search, filters, panel, ground of other worlds, hints | map 2 controls, 4, 5 to 7 of the build order | `ui/map.js chart.js nav.js`, `ui/panel.js` | 5, 6, 7, 1 |
| 18 | **Landmarks and hundred seeds**: tall things 40 to 80 m, sheet of grey pictures | types: size, before building | `ruins/landmarks.js`, `dev/hundred.*` | 1 |
| 19 | **New first planet** | types: the new first planet | `game/opening.js` | 1, 16 |
| 20 | **Whole**: play through, speed, pictures side by side, review, fixes | all tests | | all |

If Under the Ice is not good enough, Underglass and its cave stay out of generation 1 and the rest goes on.
