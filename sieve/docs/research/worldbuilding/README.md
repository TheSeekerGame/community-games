# Worldbuilding research

Written 2026-12-30 for whoever builds planets, caves and biomes in this game. Research only: nothing here is built or decided.

## Read in this order
1. [principles.md](principles.md): why some generated worlds feel good. It ends with the one-page checklist every new planet type and cave family must pass.
2. [for-the-specs.md](for-the-specs.md): what the research says about each planet type, cave family and biome in the specs. Start here if you are about to build one.
3. Then, when you need a method:
   - [terrain.md](terrain.md): shapes of the ground
   - [biomes.md](biomes.md): kinds of place on one planet
   - [layout-and-life.md](layout-and-life.md): caves, ruins, plants, patterns, history
   - [immersion.md](immersion.md): what makes a world feel large, views, sound, weather, pace
   - [rendering.md](rendering.md): ice, sand, fog, water within our budget
   - [real-worlds.md](real-worlds.md): real places worth stealing from

## How to read an entry
- **Effort**: small is under a day, medium is a few days, large is a week or more. These are guesses.
- **Cost** is a guess unless it says "measured". Measured means timed in Node on the machine this was written on, with this game's own `Noise` class. Time it again before you rely on it.
- **(own idea)** marks something no source says. Treat it as a proposal.
- Every link was opened. "Abstract only" or "talk description only" means the rest was not read. Several facts about places come from Wikipedia. They are good enough for a game, not for a paper.
- No source text or code was copied. Licences are noted where code might be reused. Where no licence is stated, assume it may not be copied.

## The rule that decides most of it
A height must be computable at one point, alone, the same in every worker. The limit is 3.2 microseconds a point. That leaves four ways to use a good method:

| Way | Example |
|---|---|
| **Per point**: a formula | erosion-like stripes, cracks, dunes |
| **Small neighbourhood**: ask the few cells around the point | biome regions, pits, spacing of trees |
| **Bake small**: run it once in a worker for one tile, room or prop | roots, lightning trees, lichen patterns, rooms |
| **Fake the look**: copy the result, not the process | U-shaped valleys, star dunes |

Full simulations of erosion, glaciers, dunes or climate do not fit.

## The 12 best ideas, best first
Ranked by impact against effort.

| # | Idea | Effort | Where it goes |
|---|---|---|---|
| 1 | **Every place gets one pattern, one break in it, and one cause you can read.** | small | the checklist; the first section of every type and cave family |
| 2 | **Biome regions from cells, not from raw noise.** Regions get a chosen size and borders a chosen width. In a trial on planets 1.5 times as wide the median crossing went from 400 to 2,750 m. | medium | `planet/biomes.js`, [biomes.md](biomes.md#cells-that-choose) |
| 3 | **A seed sheet and range plots.** 100 seeds side by side in grey, plus plots that show whether a generator repeats itself. | small | a new dev tool, before the first type is built |
| 4 | **Traits that belong together.** Choose age, wind and what once flowed first. Let those decide shape, colour, sound and relics. | medium | `universe/types.js` |
| 5 | **Slope-aware erosion stripes** on ranges: gullies that run downhill and branch. About 1.1 microseconds, only where mountains are. | medium | ranges in `planet/terrain.js`, `planet/own.js` |
| 6 | **True distance to a border.** Cracks, plates and pits get even widths and flat plates. | small | `core/noise.js`; Husk, Kiln, Underglass, Quarry |
| 7 | **A landmark always in reach of the eye**, partly hidden by nearer hills. Level ground shows only about 360 m even on the larger planets. | medium | placement of `land.great` and relics |
| 8 | **Trees that keep their distance**, clumped by age, instead of independent dice. | medium | `scatter` in `planet/build.js` |
| 9 | **Light through ice, salt and crystal**: one extra term for light from behind. | small | `gfx/materials.js`; Underglass, Saltern, Geode |
| 10 | **Clocks the player can learn**: fog, geysers and storms that keep time whether or not anyone is there. | small | `game/climate.js`; Lowtide, Kiln, Strikeglass |
| 11 | **Grown branches, baked once**: space colonisation for roots, glass roots and dead trees. | medium | `caves/carve/roots.js`, `caves/carve/strike.js` |
| 12 | **History told in pieces, effect first**: something happened here, then find a reason for it. | medium | relics, ruins, rumours |

## What the game already does
So nobody proposes it again. All of this is in the code today:
- **Ground**: layered noise, ridged noise, cell noise, gentle domain warping, eight landforms blended by slow masks, terraces, canyons, dunes with a lee side, simple and complex craters with rays, fins, domes, shafts, mesas, cracks, and a few "great places" per world.
- **Detail**: mesh pieces that split as you come near and slide into shape, octaves left out when far away, ground patterns drawn per pixel from a 3D noise texture, strata, snow by slope, wet shorelines.
- **Life**: scatter with patches, moisture, slope and height; plants that grow only on edges; clearings; insects that go quiet when you walk.
- **Air**: one-pass sky, height fog with shafts, seven kinds of flat clouds with shadows, aurora, halos, a dust wall, weather seen coming.
- **Caves**: rooms and ways as a graph, carved in a grid, with several layouts, rocks and moods.
- **Sound**: made wind, rain, waves and thunder, with thunder delayed by distance.
