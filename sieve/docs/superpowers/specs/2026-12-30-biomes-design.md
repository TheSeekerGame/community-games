# Biomes: more than one kind of place on a planet

Status: proposal, 2026-12-30. Nothing here is built. Follows `docs/metagame/foundation.md` and the planet types spec. **(D)** marks a decision made here.

## What is wrong today
Measured on 80 living planets, 500 points each:

| | Median | Middle half of planets |
|---|---|---|
| Share of the land where a tree species may grow | 88% | 61 to 96% |
| Share of the land where the grass may grow | 84% | 49 to 97% |
| Plants shared by two random places | 76% | 69 to 81% |

Why, in the code:
- A planet has 2 or 3 common tree species and one main grass (`ecology.js`). Both are made for the whole planet.
- A plant asks only for moisture and height (`niche.wet`, `niche.high`). The bands are wide.
- **Nothing is warm or cold by place.** `world.heat` is one number for the whole planet. Only the white poles know where they are.
- Patches are 120 to 520 m wide, and each species has its own. So every place is the same mix, a little thicker or thinner.
- The ground has two colours that blend by height, everywhere alike.

So plants are scattered over a planet, but they do not make *places*.

## The idea
**First decide what kind of place this is. Then let the place decide everything in it.**
A planet gets four to six biomes. Regions are 3 to 6 km across, on planets that are half as large again as today. One plant rules it, and something common elsewhere is missing. Ground, plants, animals, light and sound change together.

Three rules:
1. **One ruler.** One plant makes up most of what stands there. A wood of one tree is a place. A mixture of six is wallpaper.
2. **Something is missing.** A meadow is strong because it has no trees.
3. **It has a reason.** Wet lowland, dry side of a range, cold height. A player should be able to guess what lies behind the hill.

## How far apart
**Bigger distances were asked for. But a region that is only large is a uniform planet again.** So there are three sizes:

| | Across | On foot, running | Hoverbike |
|---|---|---|---|
| Region | 3 to 6 km | 7 to 15 min | 2 to 5 min |
| Pocket of a neighbouring biome inside it | 200 to 500 m, meadows and pools from 100 m | under 1 min to cross | |
| The odd biome | 400 to 900 m | 1 to 2 min | |

- One walks long enough to feel *in* a place, and still meets something else every few minutes.
- The next region should be seen before it is reached: a different colour on the far hill.
- With pockets, another biome lies within 1.2 km of almost every landing, and within 3 km of all. Without them neither is true, so **pockets must come in the same release**.
- Speeds are today's: 6.8 m a second running, about 20 to 30 on the bike.

## How a point finds its biome
Every point must be able to work this out by itself, the same in every worker.

*Corrected after a trial on 60 planets, see `docs/research/worldbuilding/for-the-specs.md`. The first draft asked the climate at every point. That gave regions of 400 m, not kilometres.*

1. **Cells choose.** Points about 4.5 km apart, one for each cell of a grid. Each point asks the climate **once** and gets a biome. All land nearest to it is that region, with a bent outline. In the trial this gave a median crossing of 2,750 m.
2. **Warmth**, new: `heat of the planet - 0.45 x closeness to the pole - height + slow noise` nearly as strong. With more weight on the pole, a planet becomes belts. Height is taken without the small hills.
3. **Moisture**, exists as `o.moist`. New: a **rain shadow**. The range noise is asked at 1.5, 3.3 and 5 km up the wind; the strongest, minus the value here, makes this side dry. It fades at the two spots where the wind has no direction.
4. **The table.** Warmth and moisture are two axes, stretched to what this planet really has. Each biome has a spot on them and a weight. Weights are tuned once for each planet, so that none falls below its share.
5. **Pockets.** A second grid of 900 m. A quarter of its cells hold a patch with a wavy edge, of the biome of the *nearest other region*. So pockets tell what comes next. Wet ones lie in hollows, dry ones on rises. In a region without trees, at least one pocket in four has wood.
6. **The odd one (D).** 5 to 12 spots on a planet, near a likely landing or a great place. A share of the land would mean over a thousand of them.
7. **Borders** use the true distance to the edge of the cell, so their width is chosen: shore 5 m, burnt edge 10 m, wood to meadow 40 m, meadow to heath 120 m. The two rulers mix in clumps of 20 to 40 m, not tree by tree.

The shape of the ground never depends on the biome.

The result of `sample()` gets three plain fields: `o.bio`, `o.bio2` (the neighbour) and `o.edge` (0 in the middle, 1 on the border). `o.bio2` is given only in the border strip. The biome of each cell is kept in a small table by its number, and points that only need a height never ask for it.

## The biomes of living planets
Twelve kinds in the end. Release 1 has nine: Moss country, Giant grove and Bloom come first only as pockets. A planet gets four or five that fit its climate, and one odd one. The planet's own plants fill the roles, so two Tall Woods on two planets look different but both read as a tall wood.

| Biome | Climate | Rules | Missing | What one feels |
|---|---|---|---|---|
| Tall wood | mild, moist | the first tree, tall and close | grass | dim, high, quiet, light in shafts |
| Glades | mild, middling | the second tree, in small groups | thick wood | easy walking, always a next clearing |
| Grass sea | mild, dry | one grass to the hip | every tree | wind draws waves to the horizon, herds |
| Fen | low, wet | reeds, still pools | firm straight paths | mist, one goes round and round |
| Moss country | cool, wet | moss over every stone | flowers | soft, silent, green light |
| Thorn country | hot, dry | low round bushes far apart | shade | hard light, many small animals |
| Giant grove | warm, wet | giants, far apart | small trees | one feels small |
| Bloom | mild, on slopes | one flower, one colour | anything taller than a knee | seen from far off as a stain on a hill |
| Heath | cool, dry, high | low plants of the second colour | trees | long views, landmarks stand out |
| Snow wood | cold | a dark, narrow tree of its own | undergrowth | tracks, no echo |
| Burnt wood (odd) | any | black trunks, new shoots | leaves | something happened here |
| Lantern wood (odd) | any | mushrooms and plants that glow | grass | by day odd, by night the reason to come |

## Inside a biome it is not even either
- **Shares.** The ruler is 80% of the large plants, a companion 15%, a surprise 5%.
- **Age (D).** A slow noise says how old a stand is: young and thick, grown, old with gaps and fallen trunks. It changes trunk size, spacing and undergrowth together.
- **Spacing and clumps.** Rulers keep a distance from each other and stand in clumps. Spacing alone looks like an orchard. Smaller plants gather under or away from them. Today every plant is placed alone.
- **Water leads.** In dry biomes trees stand in the hollows, so a line of green shows where it is wet.
- **Density has range.** From nothing to very thick, not always the middle.
- **Patterns in dry land.** Stripes of bushes in Thorn country; bare circles as the one break in a Grass sea.
- **Paths.** Where animals herd, a thin line without grass. It goes somewhere.

## Regions of the other planet types
Dead worlds need this too, or they are uniform dust. No plants are needed: ground, landform and light make the place. Each type gets two or three regions beside its main one. The axes are age, cover and height instead of warmth and moisture. They have pockets too. Each region changes the outline or the ground pattern, and also light or colour.

| Type | Regions |
|---|---|
| Tally | ruled plain; worn plain, where craters rubbed the lines out; the unruled hills |
| Quarry | pit country; the untouched land; the yard, with cut blocks in rows |
| Husk | plates; the shatter belt, all rifts; a smooth cap that never cracked |
| Dustsea | open dust; the archipelago; a shore where dust runs over cliffs |
| Lodestone | hanging stones; combed iron hills; a bare field where all has fallen |
| Geode | shut domes; open bowls; a plain of crystal splinters |
| Stillwood | standing forest; the fallen forest; stumps and ash |
| Saltern | terraces; dry white flats; the dead shore |
| Blackwell | dune sea; pool basins; gravel with bones; a dry river with thorns |
| Underglass | clear ice; ridges; open water; blue ice caves' roofs |
| Leeward | long hills; standing stones; the calm behind the ranges, the only place with low trees |
| Strikeglass | black swells; rod groves; scar fields on pale ground |
| Kiln | crust; seams; ash dunes; cooled hollow hills |
| Lowtide | broken tables; joined tables; one wide basin |
| Halfway | the living half has biomes, the counted half those of Tally |

## What changes, by file
| File | Change |
|---|---|
| `planet/biomes.js` (new) | the table of biomes, `biomesOf(world) -> list`, `biomeAt(...)`. Pure |
| `planet/terrain.js` | warmth and rain shadow in `slows()` and `washes()`; the three fields in `sample()` |
| `essence/ecology.js` | each plant gets `bio: { id: how much }`. Today's plants keep their ids and order. New ones are added after them with draws of their own |
| `planet/build.js scatter` | ask for the biome before all else, and leave early if the plant does not belong. Then age and spacing |
| `planet/build.js _color`, `planet/ground.js` | ground colours by biome: two shades each, from the planet's palette |
| `life/herd.js`, `audio/outside.js`, `gfx/air.js` | who lives here, what one hears, a little mist or clarity. All fade over the border |
| `planet/mapper.js`, `space/bodymap.js` | biomes as colours, so they show on the map and from orbit |

## Cost
- Two cell look-ups, for region and pocket. Climate is asked once for each region, so it costs almost nothing. Limit: 0.4 microseconds more for each point; a point costs 1.4 to 2.7 today.
- Placing plants should get **cheaper**: most candidates are refused before the full ground is asked.
- More species exist on a planet, but at most two biomes meet at one spot. Limit: no more plant draw calls in view than today, measured at 50 borders.
- Ground stays one material.

## What stays safe
- **Planets landed on do not change.** Biomes come with `world.gen`. A Remnant of generation 0 is today's planet, line for line.
- **They should come with release 1 (D).** A green planet somebody lands on before that stays uniform for good.
- Every plant of today's list has its place in a biome or in pockets, and every large biome holds at least 8% of the land. So whatever a buried case or a level needs still grows there. Planet 8000 and its ember flower are tested by name.
- Wood, fibre and plants can be found within 1.5 km of any landing on a living planet. The pockets see to that, also in a grass sea.

## Tests
- Two random places share at most 35% of their plants on the median planet, 45% on the worst (76% today). Edge plants are counted apart. No tree may grow on more than 40% of the land (88% today).
- From 200 random hilltops, two biomes or more are in sight in 7 of 10. Pockets count. A hilltop is 30 m above the ground within 500 m, and sight is a ray over the hills.
- From 1 km off, two neighbouring biomes differ in colour or in height of trees.
- From 200 random landings, a border lies within 3 km, and within 1.2 km for half of them.
- Every large biome of a planet holds at least 8% of the land. The odd one has 5 to 12 spots.
- The same point gives the same biome in every worker and at every level of detail.
- `endless.test` passes with its old sums.
- Pictures: each biome of six planets, small and in grey. If two on the same planet cannot be told apart, one goes back.

## Build order
1. Cells, climate, the table and pockets, shown only as colours on the map. This is where the shapes are tuned.
2. Ground colours by biome.
3. Rulers and missing plants. This is the step that ends the uniform look.
4. Age, spacing, water lines.
5. Animals, sound and air by biome.
6. Regions of Tally, Blackwell, Stillwood and Underglass, then of each later type with its release.

## The first planet
Decided: old journeys keep today's planet. New journeys begin on a new version of it, larger and with biomes. How that is chosen and tested is in the planet types spec, "The new first planet".
