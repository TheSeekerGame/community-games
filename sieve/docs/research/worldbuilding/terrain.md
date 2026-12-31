# Terrain

Shapes of the ground. The limit is 3.2 microseconds a point; one noise call is about 40 ns. Methods already in the game are listed in the [README](README.md#what-the-game-already-does).

## Slope-aware erosion stripes
**What.** A formula that fakes gullies. It takes any height with a known slope. It lays soft stripes that run *downhill*, in small cells blended together. Each finer layer follows the slope of the last, so gullies branch.
**Why it feels good.** Water becomes a visible cause. Plain ridged noise has peaks but no way down.
**Here.** It fits: the author stresses that each point stands alone and that it works in pieces. His version is flat, ours needs cells in 3D. Slope can come from two extra samples of the range noise only, not of the whole ground.
**Cost.** Own trial: one layer with 8 cells in 3D takes 0.24 microseconds, three layers 0.74, slope about 0.33 more. So about 1.1, only where mountains stand. Leave out layers finer than `cut`.
**Where.** The range term in `planet/terrain.js` for new generations. Slopes of Lodestone, Quarry's untouched hills, Lowtide's walls.
**Watch.** Stripes can stop halfway down, and his slopes for shading are not exact. It does not make a connected river network.
**Effort.** Medium.
**Sources.** [Erosion filter](https://blog.runevision.com/2026/03/fast-and-gorgeous-erosion-filter.html), code under MPL-2.0. [Phacelle noise](https://blog.runevision.com/2026/01/phacelle-cheap-directional-noise.html), licence not stated in the article. An [older version](https://gist.github.com/runevision/c867c458f06284ad4c0f8aa3b974bc59) is mostly MIT, but its erosion function is non-commercial share-alike: do not copy that part.

## Noise that calms on slopes
**What.** While adding layers of noise, keep track of the slope so far and weaken finer layers where it is steep. Valleys stay smooth, some places stay rough.
**Why.** Detail is no longer equal everywhere. See principle 11.
**Here.** Needs noise that returns its slope too. That is about five times cheaper than measuring slope with extra samples, says the author.
**Cost.** Close to today's layered noise (guess). **Effort.** Small to medium. **Where.** `core/noise.js`, then any new landform in `own.js`.
**Source.** [Quilez, noise derivatives](https://iquilezles.org/articles/morenoise/). No licence stated.

## Drainage first
**What.** Draw the rivers first, then raise the land around them. Valleys then join properly and always lead somewhere.
**Why.** One can follow a valley down and be right.
**Here.** Not per point as published. The river network is built for a whole area first, for hundreds of square kilometres in a few seconds. [Génevaux and others, 2013](https://www.cs.purdue.edu/homes/bbenes/papers/Genevaux13ToG.pdf). A relative that lifts the land and lets rivers cut it takes [up to two minutes](https://www.cs.purdue.edu/homes/bbenes/papers/Cordonier16CGF.pdf).

*Dendry* comes closest. It builds the piece of branching tree around a point on the fly and gives the distance to it, so it needs no neighbours. But it took about ten seconds for 512 by 512 points on four cores, roughly 38 microseconds a point even with four at work. That is over ten times our limit. Its grid also shows at times. [Gaillard and others, 2019](https://www.cs.purdue.edu/cgvlab/www/resources/papers/Gaillard-2019-Dendry_A_Procedural_Model_for_Dendritic_Patterns.pdf), licence of the code not checked.

**What we can do (own idea).** Place *one* river system by hand-sized rule: 6 to 10 joined curves per planet, kept as a short list like `land.great`. A point outside their reach leaves at once. Cut the valley by distance to the nearest curve.
**Cost.** Near zero away from it, perhaps 0.3 microseconds inside (guess). **Effort.** Medium. **Where.** Blackwell's dry river, Strikeglass scars, Quarry roads.

## True distance to a border
**What.** Cell noise gives the nearest centre and the second nearest. The game uses their difference as "distance to the crack". That is not a real distance, so cracks grow wide and thin by accident. The true distance is the distance to the line halfway between two centres.
**Why.** Even cracks look made by one cause. Uneven ones look like noise.
**Here.** A new function beside `cell()`. Return the second centre too, then compute `(d2² - d1²) / (2 × distance between the centres)`. For exact corners, look around the *nearest centre* in a second pass.
**Cost.** The game's `cell()` measured 0.16 microseconds. Expect 0.2, or about 0.4 with the second pass (guess). **Effort.** Small.
**Where.** Husk rifts, Kiln seams, Underglass cracks, Quarry pits, biome borders. Do not change `cell()` itself: shipped worlds use it.
**Source.** [Quilez, Voronoi lines](https://iquilezles.org/articles/voronoilines/).

## Folding the ground (domain warping)
**What.** Move the point by noise before asking the height. The game does this gently. Strong or repeated warping gives folded, flowing rock.
**Here.** Good for *one* type only, or everything looks like marble. Kiln's cooled flows or Lodestone's combed hills. Stretching a point along one direction gives long, combed shapes.
**Cost.** Two or three noise calls, about 0.1 microseconds. **Effort.** Small. **Source.** [Quilez, warp](https://iquilezles.org/articles/warp/).

## Dunes that know their wind
**What.** Four families, chosen by wind and sand:

| Wind | Sand | Shape |
|---|---|---|
| one direction | little | *barchan*: lone crescents, horns downwind |
| one direction | much | *transverse*: long waves across the wind |
| two directions | any | *linear*: long ridges along the wind |
| many | much | *star*: tall, with arms |

**Why.** One reads the wind from the ground and can find north by it.
**Here.** The game has transverse-like waves. Add barchans: one per cell with a centre, a crescent height formula, lee side near 34 degrees. That is the steepest slope dry sand holds, and on the simple model it [does not depend on gravity](https://en.wikipedia.org/wiki/Angle_of_repose). Let a slow noise be the sand supply, so waves break up into lone crescents and then bare gravel.
**Cost.** One cell lookup and some arithmetic, about 0.3 microseconds (guess). **Effort.** Medium. **Where.** Blackwell: dune sea in the middle, crescents towards the gravel, one star dune as the great place.
**Sources.** [Dune types](https://en.wikipedia.org/wiki/Dune), [review of wind-blown sand](https://arxiv.org/pdf/1201.4353). A full [desert simulation](https://perso.liris.cnrs.fr/aparis/public_html/projects/paris2019_Deserts.html) exists and does not fit.

## Glacier shapes
**What.** Ice leaves U-shaped valleys, side valleys that hang high in the wall, bowls below the peaks and sharp horns.
**Here.** The simulation takes [up to five minutes for 16 by 16 km](https://www.cs.purdue.edu/homes/bbenes/papers/Cordonnier23ToG.pdf). It does not fit. Fake it **(own idea)**: change the cross-section. Take the ridge noise's own value and flatten the low part with a smooth minimum, so V becomes U. Let small valleys stop 80 m above the large one.
**Cost.** Nearly none. **Effort.** Small. **Where.** Cold Remnants, the ridges of Underglass. **Source for smooth minimum.** [Quilez](https://iquilezles.org/articles/smin/).

## Sliding slopes (thermal erosion)
**What.** Rock falls until the slope is gentle enough, and rubble gathers at the foot.
**Here.** The real method moves material again and again across a grid, for [seconds to a minute](https://web.mit.edu/cesium/Public/terrain.pdf). It does not fit. Fake the result **(own idea)**: under every cliff made by a formula, add a skirt of 30 to 35 degrees whose height is a third of the cliff. The game already knows where its cliffs are.
**Cost.** Nearly none. **Effort.** Small. **Where.** Quarry steps, Lowtide tables, Dustsea mountains.

## Craters by size and gravity
**What.** Small craters are bowls. Larger ones collapse and get flat floors, terraces and a peak in the middle. Still larger ones get a ring of peaks. The change comes at 2 to 4 km on Earth and about 20 km on the Moon, because weaker gravity collapses less. Icy worlds can have a pit instead of a peak.
**Here.** The game has bowls and peaks. Missing: the peak ring, the central pit on ice, and age. Old craters are soft and shallow **(own idea)**: one "age" per crater from its cell number scales rim and depth.
**Cost.** None extra. **Effort.** Small. **Where.** Tally, Underglass, moons. **Source.** [Complex craters](https://en.wikipedia.org/wiki/Complex_crater).

## Karst: rock that water ate
**What.** Limestone dissolves into pits, needles and caves. In Madagascar, [forests of stone blades](https://iugs-geoheritage.org/geoheritage_sites/tsingy-of-bemaraha/) stand about 100 m high.
**Here.** Needles: true border distance raised to a power gives blades with narrow lanes between. The mesh has a point every few metres at best, so blades thinner than that must be props or lie in a cave.
**Effort.** Medium. **Where.** A new type, see [for-the-specs.md](for-the-specs.md#new-planet-types).

## Lava
**What.** Real lava leaves tubes with ledges at old lava levels, dripping stone and roof holes. Slowly cooled rock splits into columns, mostly six-sided, always at right angles to the surface that cooled.
**Here.** Ledges in Fire Roads: steps in the wall at two or three fixed heights. Columns in Under the Shell should stand upright under a flat roof and *fan out* round a rounded one.
**Effort.** Small each. **Sources.** [Lava tubes](https://en.wikipedia.org/wiki/Lava_tube), [column jointing](https://www.nps.gov/subjects/volcanoes/columnar-jointing.htm).

## Frost patterns on the ground
**What.** Freezing sorts stones into rings and polygons on flat ground and into stripes on slopes of about 2 to 7 degrees.
**Why.** The same rule gives two patterns, and the slope is the visible cause.
**Here.** Only in the pixel shader: cells on the flat, stretched downhill on slopes. **Cost.** One texture lookup. **Effort.** Small. **Where.** Underglass shores, Tally's worn plain, cold biomes. **Source.** [Patterned ground](https://en.wikipedia.org/wiki/Patterned_ground).

## Regular patterns that do not flicker
**What.** Lines and grids shimmer when a pixel covers more than one line. The cure is to compute the average over the pixel instead of asking one point.
**Here.** Important for a low-resolution picture. Tally's 64 m grooves need it twice: fade in the mesh by `cut` and average in the shader.
**Cost.** Small. **Effort.** Small. **Source.** [Quilez, filtering a checkerboard](https://iquilezles.org/articles/checkerfiltering/).

## Does not fit
- Particle or grid erosion over a planet: needs neighbours and many passes.
- Moving continents by simulation: same reason. Not researched further; the paper could not be opened.
- One small patch of real erosion, baked once and repeated: possible, but repeats show on open ground. Fine for a single great place.
