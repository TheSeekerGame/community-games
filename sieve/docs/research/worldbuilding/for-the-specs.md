# Notes on the specs

Read against the specs as they stood on 2026-12-30: [planet types](../../superpowers/specs/2026-12-30-planet-types-design.md), [caves](../../superpowers/specs/2026-12-30-caves-design.md), [biomes](../../superpowers/specs/2026-12-30-biomes-design.md). Principle numbers refer to [principles.md](principles.md).

## Corrections first

| Where | What is wrong or risky | Do instead |
|---|---|---|
| **Biomes**: nearest spot in a fixed table | A planet covers only part of the table. In a trial the largest biome held half the land at the median, and only 3 of 5 passed 5%. The spec's own test would fail. | Stretch to the planet's own range and tune shares once |
| **Biomes**: region size from raw noise | Crossings came out at 400 m, not 3 to 6 km | Cells that choose |
| **Biomes**: border 40 to 120 m by "adding noise" | Noise bends a border. It does not set its width. Widths came out from 50 to 500 m | True distance to the cell border |
| **Biomes**: one rain shadow tap | Falls mostly on the range itself | Three taps, minus the range here |
| **Husk, Kiln, Underglass**: cracks from cell noise | The game uses second distance minus first. That is not a distance: seams grow wide and thin by accident | [True distance to a border](terrain.md#true-distance-to-a-border) |
| **Tally**: grooves by `asin(dot(dir, grain))` | Even spacing is right. But all lines are rings round one axis, so at two poles they shrink to small circles. The spec does not mention it | Make it the great place: the point where the count began |
| **Quarry**: square pits from 3D cells | Cell centres lie above or below the ground, so sizes and gaps vary. Two level axes per pit need one fixed rule, or corners turn | Use the exact border distance to end each pit. Let size come from the cell, never from the distance to its centre |
| **Dustsea**: "far" and "near" | No air means no haze, and haze is our main sign of distance | Black sky, sharp shadows, known sizes near cliffs |
| **Planet types**: caves and storms are well bound to place, but shape, colour and sound are listed one by one | Breaks principle 6 if they are rolled apart | One hidden fact per planet (age or wind) drives all three |

## Is 1.5 times as wide sensible?
Yes, with three notes.
1. **It does not do what one expects at eye height.** Level sight grows from 300 to 360 m. The spec knows this. What makes the planet feel larger is the change to ranges and continents, and *tall far shapes*. See [what makes a world feel large](immersion.md#what-makes-a-world-feel-large).
2. **Mountains 1.3 times as high on ranges 1.5 times as wide are gentler.** Slopes fall to about 87%. That is fine for walking and bad for outlines. Give a few peaks per range the full 1.5.
3. **Great places 6 to 12 on 2.25 times the surface is as thin as before.** On a sphere of 39 km that is one per 1,600 to 3,200 square km: one sees one only by luck. A small landmark class is missing between "great place" and "relic": 40 to 80 m tall, about one per 4 to 6 square km, so that the next is 2 to 2.5 km away, just at sight.

Do not go beyond 1.5. Nothing seen on foot gets better, and flight and flicker get worse.

## Review of the biome spec
The heart is right: one ruler, something missing, a reason. Research and common practice agree. The choice "place first, then plants" is the correct cure for uniform worlds.

I tried the method on 60 living planets with the game's own terrain, reading the words of the spec as well as I could. Weights are guesses, so trust direction more than digits. The numbers below are for planets 1.5 times as wide. Their land waves were not widened, so ranges are a little too narrow in the trial.

| | As written, but with tuned shares | Slow waves only | Cells 4.5 km | Cells 4.5 km and pockets |
|---|---|---|---|---|
| Median crossing | 400 m | 625 m | **2,750 m** | 575 m, pockets included |
| Border width, middle half | 75 to 250 m | 125 to 575 m | **75 to 150 m** | not measured |
| Another biome within 1.2 km | 93% | 70% | 50% | 97% |
| Another biome within 3 km | not measured | not measured | 88% | 100% |
| Treeless land with no tree biome within 1.5 km | 5% | 7.5% | 20% | 2.5% |

### Region size: 3 to 6 km
**Sensible, if pockets come in the same release.** On foot it is 7 to 15 minutes. That is long next to the 40 seconds quoted for other games. It works only because pockets, stand age, water lines and relics fill it.
- "No landing is more than 3 km from a border" is **not true from regions alone**: 88% at the median planet.
- "Half within 1.2 km" only just holds without pockets.
- Use cells of about 4.5 km. A single line crosses a region off centre, so the median crossing is shorter than the region.
- The hoverbike crosses a region in 2 to 5 minutes. That is about right.

### Pockets: 150 to 500 m
**Sensible, and more important than the regions.** But the spec does not say how they are made.
- **Method:** a second set of cells of 900 m. A share of them hold a pocket, a disc with a wavy edge, which takes the biome of the *nearest other region*. So pockets are heralds: they grow more frequent towards the border and tell you what comes next (principle 5).
- **How many:** in the trial half of the 900 m cells held one. That was too busy. Start with a quarter, and measure again.
- **At least 200 m** for woods. A 150 m wood is seen through and does not read as a place. Meadows and pools can be 100 m.
- Sort them by ground: wet pockets in hollows, dry ones on rises.

### Border width: 40 to 120 m
**A good range, but it cannot come from noise.** In the table the edge value changes quickly on steep climate and slowly on flat. Cells give a real width in metres. Vary it by pair: shore 5 m, burnt edge 10 m, wood to meadow 40 m, meadow to heath 120 m. Mix by clumps of 20 to 40 m, not tree by tree.

### Warmth
- `0.9 x closeness to the pole` makes warmth into latitude: the match was 0.95 of 1. The planet becomes belts, and one could walk round it in one biome. Use about 0.45 with noise nearly as strong.
- Height in the formula carries every small hill. Use height with small shapes left out, or the range mask.

### Rain shadow, asked at a single point
- Ranges come from waves 8.8 km long today. A tap at 1.5 km matched the range *here* at 0.73, and 71% of the "shadow" lay on the range itself.
- The spec now says 2.5 km, with ranges 1.5 times as wide. That equals 1.7 km today, so the fault is the same.
- **Better:** strongest of three taps, minus the value here. On wide ranges use 1.5, 3.3 and 5 km.
- `windDir` must be turned into a direction on the ground at each point. At two spots on the planet it has none. Fade the shadow there.
- **Or simpler:** with cells, ask once per region. Then three taps cost nothing.

### Cost
- **0.4 microseconds is realistic.** Warmth noise plus one tap measured 0.15. One cell lookup measured 0.16. A trial of a full version with borders was not timed.
- Keep each cell's biome in a small table by cell number. It is a pure function, so workers agree without talking.
- Never ask a biome inside `sample()` for a point that only needs height. Ground shape should not depend on the biome at all.

### Test numbers
| Test in the spec | Verdict |
|---|---|
| Two places share at most 35% of plants | **Reachable but tight.** With five biomes two random places fall in the same one 22% of the time, and a little more if shares are uneven. That leaves about 15% overlap between different biomes. Count edge plants and scenery apart. Test the median planet at 35% and the worst at 45% |
| No tree on more than 40% of the land | **Clashes with the table.** The first tree rules both Tall wood and Glades. Together they can pass 40%. Give Glades another tree, or never put both on one planet as large biomes |
| Every biome at least 5% | Right. Needs tuned shares, see above |
| Every old plant keeps a biome of at least 8% | Clashes with "at least 5%". Use 8% for both |
| Odd biome 1 to 4% here, 2 to 4% above | Choose one. With 4% and spots of 400 to 900 m there are over 1,500 of them on a planet of 39 km. **That is not rare in number.** For a place one tells others about, use 5 to 12 per planet, near to a landing or to a great place |
| Two biomes in sight from 7 of 10 hilltops | Fine. Define hilltop: at least 30 m above the ground within 500 m. Define sight: a height ray, not a circle |
| Border within 3 km of all 200 landings | Only with pockets |
| Wood within 1.5 km | Only with pockets. Make it a rule, not luck: in a treeless region at least one pocket in four has wood |

### Missing
- **Shares inside a biome.** Say "ruler 80%, companion 15%, surprise 5%". Without it "rules" cannot be tested.
- **Clumps.** Spacing alone looks like an orchard. Spacing *and* clumps look like a wood.
- **Four faces by age.** The spec has an age noise. Make it change stem size, spacing and undergrowth together, or it will not be seen.
- **Dry-land patterns.** Stripes for Thorn country, bare circles as the one break in Grass sea. Cheap and strong. See [biomes.md](biomes.md#dry-land-patterns).
- **Two biomes in one climate.** Fire or age may decide, not weather. This gives sharp borders a reason.
- **Far colour.** From 1 km a biome is only a colour and a tree height. If those two do not differ, the "next region seen before it is reached" fails. Test at 1 km, not only from close by.

### Could be simpler
- Start with **eight** living biomes, not twelve. Moss country, Bloom and Giant grove can first be pockets.
- `o.bio2` is needed only in the border strip. Return it only there.
- One table and one function for living and dead worlds.

### Regions on lifeless planets
The list is good. The method does not fit: warmth and moisture mean nothing there.
- Use **age, cover and height** as axes. See [biomes.md](biomes.md#regions-on-lifeless-planets).
- Each region must change the outline *or* the ground pattern, and also the light or colour. "Scar fields" and "black swells" on Strikeglass differ only in pattern: merge them, or give scar fields pale ground.
- Lowtide's three regions are three heights of one landform, not regions. Real ones: broken tables, joined tables, one wide basin.
- Dead planets have no pockets in the spec. They need them as much: a worn patch, a field of blocks.
- Release 1 needs Tally, Blackwell, Stillwood, Underglass and Remnant. That is about sixteen regions. Do Tally and Blackwell well first.

## The first landing view
The spec's list is a good list of *needs*. It is not yet a *view*. "Two biomes in sight, a third within 1 km" is rare with regions of 3 to 6 km. Do not search for it at random: look at **points where three cells meet**, which can be listed, then check the rest.

What to look for (own ideas, using [these aims](immersion.md#the-first-view)):
1. **Narrow, then wide.** The ship's ramp, two rocks or the edge of a wood, then an opening of 60 to 90 degrees.
2. **Stand 15 to 30 m above what you look at.** From there one sees 1 to 1.5 km of ground instead of 360 m.
3. **One tall thing at 1.5 to 2.5 km**, off to one side, its foot hidden by a hill. At 60 m high it is just visible at 2.5 km.
4. **Three depths:** something at 20 m, the edge of another biome at 400 to 800 m, the landmark behind.
5. **Something moves:** grass in wind, a herd, a cloud shadow. In the first second.
6. **Low sun from the side.** Fix the first hour of the day. Long shadows show the shape of the ground.
7. **One quiet question.** One thing that does not fit, such as a straight line in the grass. The grade 12 stone can be it.
8. **Shelter behind you.** The ship at your back, the wood at your side (principle 9).
9. **The first 40 seconds have a small find**, the first 4 minutes a second biome.

Let the script rank places by 2, 3 and 4. A person then chooses among about ten, at the fixed hour. Show the choice to three people who have never played and ask: "Where would you go?" They should point at the same place.

## Each planet type

**Tally.** Lift: (1) peak rings and age for craters; (2) average the grooves over the pixel, see [flicker](terrain.md#regular-patterns-that-do-not-flicker); (3) make the two poles of the lines great places. *Principles:* the best use of 13. Risk with 5: two thirds of Tallies could still look alike, so let line spacing or worn share differ by planet age.

**Quarry.** Lift: (1) rubble skirts under steps; (2) exact border distance; (3) machine-sized traces for scale. *Breaks 5 a little:* the land between pits is "untouched" and has no cause of its own. Use erosion stripes there: natural against cut.

**Husk.** Lift: (1) true border distance, with a second pass for clean corners; (2) an own fog layer in the rifts; (3) one sunk plate as the break. *Breaks 13:* no exception is named.

**Dustsea.** Lift: (1) flowing dust on the cliffs; (2) erosion stripes on the mountains, so dust has gullies to run in; (3) scale by slow falling. *Fits 11 best of all.* Ripples are not possible without wind. Keep the dust smooth.

**Lodestone.** Lift: (1) stretched, folded noise for combed hills; (2) stones spaced evenly along curves; (3) hum louder towards ore. *Breaks 15:* stones only 2 to 30 m up are no landmark. Hang one very large stone 150 m up.

**Geode.** Lift: (1) light from behind in crystals; (2) few giant beams as in Naica, not many small ones; (3) open the side that faces old impacts. *Breaks 5:* no reason why one in three is open. Impacts give it.

**Stillwood.** Lift: (1) space colonisation for a few broken crowns; (2) stands by age, also among the dead; (3) one direction for all fallen trunks. *Breaks 13:* add one tree that still stands whole.

**Saltern.** Lift: (1) colour by order of the pools, from fresh above to oldest below, as iron rusts at Dallol: white, green, yellow, orange, red; (2) light from behind in the rims; (3) baked reaction-diffusion for pool floors. *Breaks 5:* colours seem random as written. Real rims follow the contour line, so take the terrace from height.

**Blackwell.** Lift: (1) dune kinds by sand supply, crescents at the edge; (2) sand rim, shine and grains; (3) dunes that sing when you run. Then one reflecting pool at a time. The dry river: one short list of curves, not noise.

**Underglass.** Lift: (1) crack layers with true width; (2) light from behind in ridges; (3) blocks turned out of line, as on Europa. The three-step ray is a sound plan, and three separate planes are simpler and cleaner. Draw the dark shape rarely. If it is under every step, it is wallpaper (17).

**Leeward.** Lift: (1) yardang shape: at least three times longer than wide, blunt face to the wind; (2) polish on the windward side; (3) silence behind hills. *Fits 5, 6 and 7 best of all types.* Its long hills need the same local wind direction as the rain shadow does.

**Strikeglass.** Lift: (1) one baked branching pattern for scars, rods and cave; (2) silence before the strike; (3) spacing for groves. Per-point branching noise such as Dendry is too slow. The rods are three to eight times longer than the longest known single piece. That is fine as fiction.

**Kiln.** Lift: (1) true border distance for seams, colder and thinner with age; (2) folded noise for old flows; (3) one plume seen from orbit. Without a pattern for *where* the heat is, seams everywhere are wallpaper. Let a slow noise be "time since the last flow".

**Lowtide.** Lift: (1) a visible top to the fog; (2) a wet line on the rock where the fog stood highest; (3) erosion stripes on the walls. *Breaks 8:* below the fog one has no bearings. Let table tops or old works stay visible as shadows. A tide of 20 minutes is long: most visits see one turn. Try 10 to 12.

**Remnant.** Lift: everything in the biome review, and the four ages of a wood.

**Halfway.** Lift: (1) nothing at the line but the line: no blending at all; (2) lichens stop at it; (3) sound cut in the same step. The strongest single image in the spec. Leave it alone.

## Each cave family

| Family | Lift it most | Watch |
|---|---|---|
| Emptied Rooms | hand-drawn plans; footprints that go in only | the beam is the landmark: always show the next one |
| Cut Stairs | stone fall timed by gravity; rubble at each foot | nothing else needed |
| Silent Falls | flowing texture in two beats; slow fall for scale | does "without a sound" also hold for the lamp's hum? |
| Under the Shell | columns at right angles to the ceiling, so they fan where it is round | breaks 8: no direction. The cracks must point to the way out |
| Iron Bores | few long bright streaks, no true mirrors | walking on walls loses "up". Keep one light always at the top |
| Stone Eggs | giant beams; light from behind | light passed from crystal to crystal can be one distance value and one uniform. No real lights |
| Root Halls | space colonisation with food at the rooms | thickness by what hangs on the root; then "the wider way leads home" is really true |
| White Mines | hand-drawn room plans before Wave Function Collapse; a water level per basin | breaks 8 if all streets look alike. The spec's brine colours solve it: keep them |
| Black Lakes | own level per basin; one reflecting pool | reflections cost most here. Fall back to a mirrored lamp spot |
| Under the Ice | cracks as thin light lines from above; light from behind | the same crack function as outside, so the hole one fell through is where it should be |
| Wind Flutes | sound that gives direction | never play all notes at once |
| Thunder Roots | the same branches as outside, from one bake | flashes: offer a softer setting for people sensitive to light |
| Fire Roads | ledges at old lava levels; flow in two beats | glow only near the river, or it is orange fog |
| Breathing Wells | ways chosen along soft layers | the breath must be heard before it is felt |
| Living Halls | none: frozen | |
| Halfway | cut both light and sound at the line | |

## Principles the specs break most
- **6, traits together.** Most types list sky, sound and ground side by side. Write the one cause at the top of each.
- **13, one break.** Named for Tally and Geode. Missing for Husk, Lodestone, Stillwood, Kiln, Leeward.
- **15, pull.** Five types name a landmark or have one by nature. The others lean on relics of 20 to 60 m, seen from 2.5 km at best.
- **3 and 4, range and order.** No spec tests variety *within* a type, or how often types repeat along a journey. Tally, Quarry, Husk and Dustsea are half of all planets.
- **17, wearing off.** Eyes under ice, one full niche, one odd groove: if met every time, they become a rule. Leave each out on about one planet in three.

## New planet types
Eight ideas not in the specs. All images are **(own)**, with facts in [real-worlds.md](real-worlds.md).

| Working name | One image | From | Cost |
|---|---|---|---|
| **Longdusk** | A sun that sits on the horizon and has never moved; every tree leans to it. | tidally locked worlds | small: fix the sun, two climates |
| **Slowrain** | Drops as large as fists come down so slowly that you walk between them. Then you spread your arms and fly. | Titan | medium |
| **Geyserline** | A wall of light from one horizon to the other: the sea, thrown into space, lit from behind. | Enceladus | medium |
| **Bladeland** | You walk between fins of ice as high as towers, and the sun is a glow inside them. | Pluto | medium |
| **Springburst** | Sunrise, and all over the white plain dark plumes stand up at once. | Mars | small to medium |
| **Wanderer** | No sun. Your lamp is the only day this ground has ever had. | rogue planets | small; must be found, not rolled |
| **Graphite** | A black shining plain, and behind you your own silver line of steps. | carbon worlds | small: one skin, one footprint rule |
| **Needlewood** | A forest of stone needles: green dusk below, and a walk from tip to tip above. | tsingy | large: thinner than the ground mesh can draw |

**Longdusk** and **Springburst** give the most for the least.
