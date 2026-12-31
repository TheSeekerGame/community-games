# Biomes: making kinds of place

A *biome* is a kind of place with its own plants, ground and mood. The review of our biome spec is in [for-the-specs.md](for-the-specs.md#review-of-the-biome-spec).

Terms: a **ruler** is the plant that makes up most of a place. An **ecotone** is the strip where two places meet. A **stand** is a group of trees of about the same age.

| Method | Per point? | Cost | Verdict |
|---|---|---|---|
| Whittaker table | yes | tiny | use |
| Warmth and moisture fields | yes | about 0.1 µs | use, slow waves only |
| Rain shadow | yes, faked | 0.1 to 0.3 µs | use, look further and compare with here |
| Cells that choose | small neighbourhood | about 0.4 µs, less when cached (guess) | **best for size and borders** |
| Many-noise lookup | yes | one noise per axis | idea only |
| Border blending | yes, with cells | tiny | use |
| Stand age | yes | 0.04 µs | use |
| Spacing | small neighbourhood | cheap | use |
| Competition over years | no | seconds | fake it |
| Dry-land stripes and spots | yes, faked | one lookup | use on two biomes |

## The Whittaker table
**What.** Robert Whittaker put biomes on a chart with two axes: yearly rain and yearly temperature. Red Blob Games turns it into a square lookup from two noise maps, with moisture taken *relative to the largest value*.
**Why.** Players can guess: colder up there, wetter down there.
**Here.** The spec does this. The danger is that one planet covers only a small part of the chart. In a trial on 60 living planets with fixed spots, the largest biome took half of the land at the median and only three of five biomes passed 5%.
**The cure.** Stretch each planet's own range. Sample about 300 points once, sort warmth and moisture, and place the biomes along those ranks. Then nudge each spot's weight until shares are right. In the trial all five then held 11 to 30%, on every planet. It costs under a millisecond per planet.
**Limits.** Real borders are gradual and the lines on the chart are arbitrary. In parts of Africa [rain alone does not decide between forest and savanna: fire does](https://researchspace.csir.co.za/bitstream/handle/10204/4802/Staver_2011.pdf). So two different biomes may share one climate, and "it burned here" is a good reason.
**Sources.** [Biome](https://en.wikipedia.org/wiki/Biome), [Terrain from noise](https://www.redblobgames.com/maps/terrain-from-noise/).

## Warmth and moisture
**What.** Warmth falls towards the poles and with height. Moisture is slow noise, more near water.
**Here.** Two traps, both seen in the trial:
- **Belts.** If the pole term is strong, warmth is only latitude. With the spec's 0.9 the match was 0.95 of 1. Use about 0.45, and noise nearly as strong.
- **Crumbs.** Moisture and height carry fine detail. Asking a table with them makes slivers. Use slow waves only: one or two layers, 5 to 8 km long, and height with small shapes left out.

## Rain shadow
**What.** Wind lifts over a range, cools and rains. Behind it the air is dry. Real ratios run from about 2 to 1 up to 12 to 1. [Rain shadow](https://en.wikipedia.org/wiki/Rain_shadow).
**Here.** Not a simulation: ask the range mask at a few points up the wind.
**Trap.** Ranges here come from waves 8.8 km long. A point 1.5 km up the wind is still in the *same* range: the two values matched 0.73 of 1. At the median, 71% of the "shadow" fell on the range itself.
**Better.** Take the strongest of three points at 1, 2.2 and 3.4 km, then subtract the range value *here*. In the trial the match with the range fell to about zero. If ranges get 1.5 times as wide, stretch these distances too. The windward side can gain moisture with the same trick, looking down the wind.
**Cost.** One tap about 0.1 microseconds or less, three under 0.3. With cells it is asked once per region instead.
**Wind on a ball.** `windDir` is one angle. `ground.js` turns it into one fixed direction in space. Lay that flat on the ground at each point. At two spots on the planet it points straight up or down: there is no shadow there, so fade it out.

## Cells that choose
**What.** Scatter points about as far apart as a region is wide, one per cell of a grid. Each point asks the climate *once* and picks a biome. Everything nearest to it belongs to it. Bend the borders with a little noise. Neighbours with the same biome melt together.
**Why.** Size, shape and border width become numbers one sets. With raw noise they are accidents.
**Trial** on 60 of today's living planets, five biomes. Results for planets 1.5 times as wide are in [for-the-specs.md](for-the-specs.md#review-of-the-biome-spec).

| | Raw noise, as in the spec | Slow noise only | Cells of 2.2 km |
|---|---|---|---|
| Median length of one crossing | 400 m | 700 to 800 m | **1800 m** |
| Shortest tenth | 50 m | 75 to 100 m | 225 m |
| Another biome within 1.2 km | 83% | 75 to 88% | 73% |
| Border width, middle half of cases | 100 to 500 m | 125 to 550 m | **75 to 150 m** |

These weights were a guess at what the spec means. Trust the direction, not the last digit. Columns two and three also use the stretched ranges. Border strips were cut at slightly different thresholds, so compare how much they vary.
**Here.** The cell grid is 3D and the planet is a ball, so region sizes vary somewhat. That is good. Keep each cell's biome in a small table by cell number. It is a pure function, so workers agree without talking.
**Watch.** Cells ignore fine ground. Let the ground overrule them for things that must follow it: shores, tree lines, cliffs, hollows.
**Sources.** Own combination. Scattered points for smooth, grid-free blending: [Fast biome blending](https://noiseposti.ng/posts/2021-03-13-Fast-Biome-Blending-Without-Squareness.html). Its blending cost 0.1 to 0.7 microseconds a point in the author's test. Licence of the code not checked.

## Minecraft's many noises
**What.** Six values per place: temperature, humidity, continentalness (how far inland), erosion, weirdness and depth. Each biome owns a box in that space, and a place outside all boxes takes the closest. The same values shape the terrain.
**Why.** Land and life fit, and rare mixtures give rare places.
**Here.** Do not add six noises. Borrow two ideas. Use values the ground already has: range mask, height, which landform rules. And let "weirdness" be the odd biome. **Effort.** Small.
**Source.** [World generation](https://minecraft.wiki/w/World_generation).

## Borders
**What.** Some borders in nature are sharp, some are wide. Where two communities meet there are often *more* species, some only there. [Ecotone](https://en.wikipedia.org/wiki/Ecotone).
**Here.**
- Set the width in metres, from the true distance to the cell border. See [terrain.md](terrain.md#true-distance-to-a-border).
- Do not fade everything together. Ground colour changes first, small plants next, trees last, sound widest **(own idea)**.
- Mix by clump, not by plant. Alternating single trees look like noise. Let groups of 20 to 40 m reach over the line **(own idea)**.
- The game's edge plants (`src/life/edge.js`) can be given to these borders. That is almost free.

## One ruler, and what is missing
**What.** Many strong places in nature are nearly one plant. [Pando](https://en.wikipedia.org/wiki/Pando_(tree)) is 47,000 stems of one single tree. Fairy circles stand in [grassland of nearly one species](https://en.wikipedia.org/wiki/Fairy_circle_(arid_grass_formation)).
**Here.** Fix the shares: the ruler about 80% of what stands, one companion 15%, one surprise 5% **(own numbers)**. Write down what is absent and test that it is absent.
**Cost.** Saves time: fewer candidates. **Effort.** Small.

## Age and succession
**What.** After a fire or on new ground, low quick plants come first, then light-loving trees, then slow trees that bear shade. On bare rock it starts with lichen. [Ecological succession](https://en.wikipedia.org/wiki/Ecological_succession). A fallen tree opens a gap, and young ones rush in. [Gap dynamics](https://en.wikipedia.org/wiki/Gap_dynamics).
**Here.** One slow noise is "years since it burned":

| Years | Look |
|---|---|
| new | black trunks, bright shoots, open view |
| young | thick, thin stems, all one height, hard to walk |
| grown | tall, dark, open floor |
| old | giants, gaps with light, fallen trunks, mushrooms |

This gives four faces from one tree species. It is the cheapest cure for "uniform trees". Change size, spacing and undergrowth together.
**Cost.** One noise call. **Effort.** Medium. **Where.** `scatter` in `planet/build.js`.

**Waves of age.** On windy slopes in Japan and North America, fir forests die and regrow in bands that wander downwind, with a cycle of about 60 years. [Fir waves](https://en.wikipedia.org/wiki/Fir_wave). Near the tree line in the Rockies, trees grow in strips with meadows between, [about 6 m wide and 9 m apart](https://en.wikipedia.org/wiki/Ribbon_forest). Both are just age or density striped across the wind.

## Spacing and competition
**What.** Real plants crowd each other out, so big ones stand apart. Deussen and others grow plants as circles that compete until the weaker die. [Plant ecosystems](https://algorithmicbotany.org/papers/ecosys.sig98.pdf). In some forests the crowns [do not even touch](https://en.wikipedia.org/wiki/Crown_shyness).
**Here.** Years of growth cannot be simulated per piece of ground. One step can:
1. Every candidate gets a fixed random rank and a radius from its size.
2. It stays only if no candidate within its radius has a higher rank *in the raw list*.

Compare with raw candidates, not with survivors. Then order does not matter and pieces agree at their edges. It leaves out slightly too many. Raise the number of candidates to make up for it.
**Cost.** Look at the neighbouring cells only. Cheap if done before the ground is asked. **Effort.** Medium.
**Then add clumps.** Even spacing alone looks planted. Multiply by a clump noise of 30 to 80 m.

## Dry-land patterns
**What.** Where water is short, plants help near neighbours and starve far ones. From that come patterns: gaps when it is wetter, stripes in between, spots when it is driest. [Patterned vegetation](https://en.wikipedia.org/wiki/Patterned_vegetation).
- **Tiger bush**: bands along the contour on very gentle slopes, 60 to 120 m apart in one Niger example. Never on steep ground. The bands creep uphill. [Tiger bush](https://en.wikipedia.org/wiki/Tiger_bush).
- **Fairy circles**: bare discs 2 to 12 m wide, strikingly regular. The cause is still argued over. [Fairy circles](https://en.wikipedia.org/wiki/Fairy_circle_(arid_grass_formation)).

**Why.** A pattern no one planted. From the air it looks like writing.
**Here.** Do not simulate. Stripes: a sine of *height* divided by local slope gives bands along contours, but breaks where it is level, so use a slow warped noise there. Circles: one per cell, jittered little.
**Cost.** One lookup. **Effort.** Small. **Where.** Stripes in Thorn country. Circles in Grass sea, as its one break.

## Earth biomes with a strong face
What to borrow is **(own idea)**.

| Place | The one image | Borrow |
|---|---|---|
| [Socotra](https://en.wikipedia.org/wiki/Socotra) | trees like umbrellas, crowns made to catch mist | one crown shape seen nowhere else; seedlings are missing |
| [Páramo](https://en.wikipedia.org/wiki/P%C3%A1ramo) | yellow-brown tussocks above the tree line, in fog | heath: dead and living grass mixed in colour |
| [Pando](https://en.wikipedia.org/wiki/Pando_(tree)) | a whole wood that is one tree | touch one trunk, all of it answers |
| [Lençóis](https://science.nasa.gov/earth/earth-observatory/the-paradox-of-lencois-maranhenses-national-park/) | white dunes with blue pools between | water where it should not be |
| [Dry Valleys](https://science.nasa.gov/earth/earth-observatory/blood-falls-antarcticas-dry-valleys-35535/) | bare cold ground and a red stain on ice | absence, and one colour |

## Regions on lifeless planets
Without plants four things remain: landform, ground skin, what lies about, and light. Each region must change at least two of them, or it will not be seen.

Climate is the wrong table here. Use causes that fit a dead world **(own idea)**:

| Axis | One end | Other end |
|---|---|---|
| age of the ground | sharp rims, bright rays, bare rock | soft, shallow, deep dust |
| what covers it | bare | buried |
| height | basin: dark, level | highland: pale, rough |
| facing (locked or slow worlds) | burned | frozen |

- Tally, Quarry, Dustsea: age and cover.
- Husk, Geode, Lodestone: age and height.
- Underglass: ice thickness and strain: clear, ridged, broken.
- Blackwell, Leeward: sand supply and wind.
- Kiln: time since the last flow.

Use the same cells and code as for living planets, with another table. Make regions larger, 3 to 5 km, since one sees further without trees and flies more. Emptiness is a region too. Do not decorate it.
