# Planet types

Status: proposal, 2026-12-30. Nothing here is built. Follows `docs/metagame/foundation.md`.
Lines marked **Decision** are choices made in this spec, open to change. Caves, fuel amounts, ships, the map and scans have their own specs. Distances are in light years (ly), one unit of the star lattice.

## Goal
Today every planet comes out of one recipe: ground, air and life mixed from eight natures. The mix is good, but every planet is a variation on one kind of place.
After this, a planet is first of all a **place of a kind**: you could describe it to a friend in one sentence, and know it from orbit.
Most are dead. Some are rich and dead. Some want to throw you off. A few live, and finding one is an event.

The present generator stays as the engine. A type takes the world it makes, sets some of its numbers, and adds one landform, one ground, one sky and one set of things found nowhere else.

## The sixteen types
Shares are of all planets, measured over 29,128 of them with the draw described below.

| Family | id | Name | Share | In one sentence |
|---|---|---|---|---|
| Counted 50% | `tally` | Tally | 10.9% | A plain ruled with straight grooves from horizon to horizon |
| | `quarry` | Quarry | 12.3% | Square pits kilometres wide, stepped down into shadow |
| | `husk` | Husk | 13.4% | A cracked shell, with a pale floor far down in the cracks |
| | `powder` | Dustsea | 13.5% | Black mountains standing in a level sea of dust |
| Hollow 25% | `lodestone` | Lodestone | 6.0% | Boulders hang still in the air |
| | `geode` | Geode | 6.0% | Dull hills, broken open, bright inside |
| | `stillwood` | Stillwood | 6.9% | A whole forest turned to stone, without one leaf |
| | `saltern` | Saltern | 6.3% | White steps of salt, each holding a coloured pool |
| Harsh 20% | `blackwell` | Blackwell | 3.4% | Golden dunes round black pools, and ribs in the sand |
| | `underglass` | Underglass | 4.0% | Clear ice, and something very large frozen under your feet |
| | `leeward` | Leeward | 2.9% | A wind that never stops has made every hill point one way |
| | `strikeglass` | Strikeglass | 2.9% | Black plain, glass rods, and lightning that finds them |
| | `kiln` | Kiln | 2.5% | By day grey crust, by night a red net to the horizon |
| | `lowtide` | Lowtide | 3.9% | Table mountains as islands in a poisonous fog that rises and falls |
| Living 5% | `remnant` | Remnant | 4.8% | Today's worlds, now with several biomes each |
| | `halfway` | Halfway | 0.3% | Green on one side of a straight line, counted on the other |

On screen: "Tally, a barren planet". The family name (Counted) is for ruins, crew and the second line of the card.

### Counted: nothing left but matter
**Tally.** Remember: from orbit, fine even lines run round the whole planet.
- Ground: a wide plain with old craters, 120 to 300 m across. Grooves 9 m wide and 5 m deep, one every 64 m, run straight through plain and craters alike. In each field one groove is out of step. Something always lies there: a ruin, a vein, a tree.
- Sky: thin air, near black at noon, faint stars by day. Weather: none. Sound: your steps, and a low note when you cross a groove.
- Landmark: one long level wall (`great: wall`). Lore: the lines are the count itself, and the odd groove is what did not come out even.

**Quarry.** Remember: standing on the lip of a square hole with evening at the bottom and noon at the top.
- Ground: square pits 1 to 1.8 km wide, 6 to 9 steps of 25 to 45 m each, with a long ramp on two sides so one can always walk out. Corners are sharp. Between pits the land is untouched.
- Sky: pale and dry, grey-gold light, dust hanging in the pits. No storms. Sound: long echoes, a stone falling now and then.
- Landmark: a block, cut free and never taken. Resources: the most ore of any Counted world, bare on the steps. Lore: matter was counted here too.

**Husk.** Remember: from orbit, an egg somebody has cracked.
- Ground: plates 0.9 to 1.6 km wide, each a little tilted, with rifts of 60 to 140 m between them and 160 to 320 m deep. Every rift has a side one can climb. The floor is smooth and pale and lies in mist.
- Sky: milky, one colour, no clouds. Weather: mist breathes out of the rifts at dawn. Sound: a slow creak from below.
- Lore: the fire that held the ground up from within was taken.

**Dustsea** (`powder`). Remember: islands of black rock in a sea that does not move.
- Ground: every hollow is filled level with rose-grey dust. Thin steep mountains to 900 m stand out of it, each on a skirt of gentler hills. Dust runs down some cliffs like water, without end.
- Sky: no air, black, hard shadows. Low gravity: one jumps from island to island. Sound: only what comes through your boots.
- Lore: the dust is ground fine and all of one size.

All four hold stone, ore, crystals, rich veins, wrecks, grade 5 or 6 in caves, and guarded grades. They have no animals and no ordinary plants.
**Decision:** each keeps its strange trees (`fruitOf` in `ruins/finds.js`, there today), but far fewer. One tree alone on a dead plain is the strongest picture we can make of "what came out uneven was left".
**Decision:** life behind veils stays on every type. Only a changed player sees it: a dead world shows its old life to someone who has become like it. It also keeps the late game's lamps and doors working.

### Hollow: rich, and silent
**Lodestone.** Remember: rocks as large as houses, hanging over your head, all turned the same way.
- Ground: dark iron hills, combed in one direction. Stones hang 2 to 30 m up, in long curves. Many can be cut from below, and their pieces fall slowly.
- Sky: curtains of light by day as well as by night. Sound: a deep hum that changes as you pass between stones.
- Resources: best for metal, often electric. Lore: they were lifted to be taken, and nobody came back for them.

**Geode.** Remember: a hill like a dull potato, one side fallen in, and violet light inside.
- Ground: round grey domes. About one in three is open, and its bowl is lined with crystals from knee-high to house-high. Outside there is almost no colour.
- Sky: soft grey, so that the bowls are the only colour. Sound: thin ringing when wind crosses an open bowl.
- Resources: best for crystal, clear and hard. Lore: the count was made from outside, and nobody looked in.

**Stillwood.** Remember: a forest where you hear only yourself.
- Ground: soft low hills under grey, leafless, standing trunks of stone, some fallen and broken in clean discs with rings. No grass.
- Sky: ash-white, low light, fine dust falling straight down. Sound: wind without leaves.
- Resources: **wood** from the trunks (they still count as wood), **fibre** from grey mineral threads on the branches, beads of residue in broken trunks. Lore: it lived until a certain day.

**Saltern.** Remember: a hillside of a thousand white basins in turquoise, rose and rust.
- Ground: white terraces 2 to 6 m high with thin rims, climbing real hills of 60 to 200 m. The pools are a finger deep. At the bottom lies a real, dead, very clear sea.
- Sky: bright, near white, sharp blue shadows. Sound: slow dripping, near and far.
- Resources: salt crystal, and the sea floor with grade 7 or 8. No fish. Lore: every pool holds the same amount.

### Harsh: it lived, or it still tries
All have a little tough life, so fibre and plants can be found on each.

**Blackwell** (desert with oil). Remember: a black pool, perfectly still, with a dune mirrored in it.
- Ground: high dunes, today's `dunes` shape. Between them basins with a hand of residue in them. Ribs and backs of dead giants, 20 to 60 m, half in the sand.
- Sky: gold to white, dust on the horizon. Sound: sand, and singing dunes at dusk. **Danger: sandstorm.** A wall of sand, seen 2 to 3 minutes before.
- Life: thorn bushes (fibre), a dark lily that opens at the pools, small runners by night. Resources: **residue**, the best place for it.
- Lore: life leaves a residue. This was green.

**Underglass** (ice). Remember: you look down between your feet and see an eye.
- Ground: plains of clear ice with white cracks that go down out of sight, broken ridges 25 to 60 m high, and open cracks 20 to 60 m wide with dark water, where one can swim under the lid.
- Sky: pale green-blue, rings round the sun, great night lights. Sound: long cracks running under you. **Danger: whiteout.** Snow and cold, sight down to 30 m.
- Life: frost flowers at the open water, slow lights below. Resources: **ice** for fuel, clear crystal, grade 7 or 8 on the sea floor.
- Lore: it froze in one night, and nothing in it had time to turn round.

**Leeward** (wind). Remember: the whole country leans, and so do you.
- Ground: long hills with a blunt face to the wind and a thin tail behind. Standing stones with holes in them.
- Sky: fast long clouds, all one way. Sound: the stones hum, each its own note, louder with the wind.
- **Danger: gale.** It pushes you and tires the shield in the open. Behind any hill it is calm. With a wing it carries you up and kilometres far: the harsh world one comes back to for fun.
- Life: low reeds and streamers (fibre), kites that hang on the wind. Lore: the wind began when something stopped the planet and let it go again.

**Strikeglass** (lightning). Remember: a rod of glass begins to glow, and you run.
- Ground: smooth black swells with branching pale scars. Glass rods of 5 to 40 m where lightning has struck, in groves.
- Sky: low dark violet clouds with light moving in them. **Danger: lightning.** It strikes the tallest rod near you. The rod glows and whines for 3 seconds first.
- Life: wiry grey tufts (fibre), small crystal-backed grazers by struck rods. Resources: electric metal and glass. Lore: the rods stand where people stood.

**Kiln** (fire). Remember: the sun goes down, and the ground lights up.
- Ground: plates of dark crust with narrow glowing seams, and hollow mountains.
- Sky: copper, ash, sparks that go out before they land. Sound: a low roar under the crust. **Danger: heat,** by day in the open and always beside a seam. In the shade, at night and in caves one is safe.
- Life: a red creeping plant (fibre) and shelled things that sleep in the day. Resources: hard metal, the most of it. Lore: the heart of this one was not taken, only woken.

**Lowtide** (poison fog). Remember: at dawn the fog falls, and a road appears.
- Ground: table mountains 250 to 400 m high, some joined by ridges, over a dark wet floor with old works on it.
- Sky: yellow fog below, clear lilac above. Sound: a slow breath as the fog turns. **Danger: the fog.** Its level moves up and down by 60 m in about 20 minutes, the same for everybody. Below it the shield drains, and the best things lie there.
- Life: caps, moss and small flyers on the tables only (plants, wood from low trees). Lore: the fog is what the forest below became.

### Living: what was left
**Remnant.** Today's generator. At generation 0 it stays as it is, line for line. From release 1 on it also gets biomes (`2026-12-30-biomes-design.md`), because today one place on such a planet looks much like the next. Otherwise it is good enough to be the rare thing: half of these worlds have a life value over 0.59, and only 2% are under 0.3.

**Halfway.** Remember: from orbit, a green planet with a straight edge.
- One side is a Remnant. The other is a Tally. The line between them is 30 m wide and runs round the whole planet. Trees stand cut through on it. Animals walk up to it and turn round.
- Lore: here the count was broken off. Nobody says why. No other place tells the story so plainly, so it must stay rare.

## Types and their caves
The caves spec gives each type a cave family of its own by `world.type`; its section 5 holds the table. In short:

| Type | Cave family | Release |
|---|---|---|
| Tally, and moons nobody has landed on | Emptied Rooms | 1 |
| Blackwell, Stillwood, Underglass | Black Lakes, Root Halls, Under the Ice | 1 |
| Quarry, Dustsea, Saltern | Cut Stairs, Silent Falls, White Mines | 2 |
| Leeward, Strikeglass, Lowtide | Wind Flutes, Thunder Roots, Breathing Wells | 3 |
| Kiln, Husk, Geode, Lodestone | Fire Roads, Under the Shell, Stone Eggs, Iron Bores | 4 |
| Halfway | by side; a cave on the line is cut in two | 5 |
| Remnant | Living Halls, today's caves | exists |

**Ground a cave mouth can use.** `siteOf` in `caves/plan.js` wants a slope of 6 to 39 degrees, ground that keeps rising for 30 m behind it, and at least 15 m above the sea. Without such slopes, flat types would have caves a kilometre apart.
**Rule:** half of all places on every type have such a slope within 350 m, and no place is more than 600 m from one. The slopes belong to the type: crater rims of 20 to 35 m (Tally), the lands between pits (Quarry), tilted plate edges (Husk), skirts of the islands (Dustsea), salt hills (Saltern), ice ridges (Underglass, whose plains lie too near the sea), swells of 25 to 40 m (Strikeglass). The other types are hilly by nature.

## How a type is chosen
New file `src/universe/types.js`. Pure, no THREE, no import from `world.js`.

| Name | Gives | Measured cost |
|---|---|---|
| `familyOf(n)` | `'counted'`, `'hollow'`, `'harsh'` or `'living'`, from the planet's number alone | 0.01 µs |
| `planetOf(p)` | **for the map:** `{ n, family, type }` of the one planet of star `p` that has a type, or `null` | 2.7 µs near the start, 1.5 over the first million suns |
| `typeOf(n, sun)` | the type's id, or `null` for dark, silent, moons and the last world | 0.8 µs |
| `fuelOf(world)` | `'residue'`, `'ice'`, `'plant'` or `null`. Reads only `n`, `sun` and `moonOf`, so an entry of the save or `{ n, sun }` will do | as `typeOf` |
| `reportOf(world)` | `{ family, type, dangers (up to 3), resources (up to 4), fuel }` | only for a scanned or visited place |
| `TYPES[id]` | `{ id, family, name, says, since, fuel, danger, gives, like: [8 numbers], dress(world, rng) }` | |

- **The map can ask `planetOf` for all its suns at once:** 6,000 suns near the start take 16 ms, once. Far out, the first question for a star costs 38 µs at suns near 10^8, 83 at 10^12 and 138 at 10^15, and 2 to 3 µs when asked again (`numbers.js` remembers up to 4,000). There it should be asked in slices.
- Every one of 6,000 systems I built has exactly one such planet: the last of `chain(p)`. `planetOf` finds it that way and builds no world. The map must still be able to show "no family".
- `planetOf` tells more than a hint may show. For a hinted star the map shows `family` only.
- **Family:** `u = unit(hash2(seedOf(n), 52))`. Below 0.50 Counted, below 0.75 Hollow, below 0.95 Harsh, else Living.
- **Type:** among the types of the family, by weight: how much the planet's natures suit it (`chord · like`), squared. `hash2(seedOf(n), 53)` picks.
- If the type drawn is not built yet at this world's generation (`since > gen`), the same draw is made among those of the family that are. If there is none, it is a Remnant.
- **Decision:** 52 was picked, not found. I tried 3,999 numbers against the start's surroundings, and 86 gave a good spread there. It must be written once and never touched.
- **Two planets are fixed as Living, Remnant:** home (19110), and planet 8000, which the very first buried case needs. By the draw 8000 would be a Stillwood.

What each nature likes (Still, Tide, Ember, Haze, Gale, Glass, Loam, Spark). All numbers in this spec were measured with this table:

| | | | |
|---|---|---|---|
| tally | 2 1 .6 .8 .8 1 .6 1 | quarry | 1.4 .6 1.2 .5 .8 1.4 1.4 .8 |
| husk | .8 1.2 1 .7 .7 1.6 .9 1.4 | powder | 1 1.2 .6 1.8 1.6 .5 .9 .6 |
| lodestone | 1.4 .4 1 .6 1 .8 .5 2.2 | geode | 1 .6 .8 1 .4 2.2 .7 1 |
| stillwood | 1.2 .8 1.2 1 .7 .4 2.4 .5 | saltern | .8 2.2 .6 1 .8 1 .8 .4 |
| blackwell | .6 .8 2 .4 1.2 .3 1.8 .4 | underglass | 1 1.6 0 .7 .7 2.4 .3 .5 |
| leeward | 1.2 .5 .5 .4 2.6 .5 .5 .8 | strikeglass | .4 .6 .7 .6 .7 1 .4 2.6 |
| kiln | .8 .2 2.4 .4 .3 .3 .8 .9 | lowtide | .5 1.2 .5 2.6 .4 .3 1.2 .5 |
| remnant | 1 in all | halfway | .25 in all |

`makeWorld` keeps all its draws in their order. At its end: `if (type && type !== 'remnant') TYPES[type].dress(world, new Rng(seed, 'type'))` sets climate, colours, air and `land.own = { kind, ... }`, and drops `shape`, `great`, `edges`, `sheet` and `skin` where the type has its own.
`world.kind` stays `'land'`. Many places in the code ask for it, and they go on working. The new plain fields are `world.gen`, `world.family` and `world.type`. They travel to the workers with the world.

## What never changes for a player
**What the code does today.** `game.memory(world)` writes an entry in `worlds` with `visits: 0` and `land: 1` whenever a world is asked for: on coming near (`seen`), and when a buried case names a far planet (`told`, `acts.js` line 119). Only `acts.landed()` raises `visits`. On loading, `game.js` puts every entry **without** `land` into `KEPT`, landed on or not. So neither the entry nor `land` means "visited".

**One generation number for everything.** `GEN_NOW` in `types.js` goes up by one with each release that changes unvisited worlds, by surfaces or by caves. A world is made from its number, its sun and its generation. Surface types and cave families each have `since`, and are used only if `since <= world.gen`. Once shipped, neither may change shape: a better version is a new row with a new `since`.

| Entry in the save | Generation |
|---|---|
| landed on, or told by a case, with `gen` | that `gen` |
| landed on, or told by a case, without `gen` | 0: exactly as before all this. Its planet counts as Living, Remnant |
| only `seen`, never landed, not told | `GEN_NOW`, like a world without an entry |
| no entry | `GEN_NOW` |

- **When it is written:** `landed()` writes `gen: world.gen` on the first landing, and `unearth` writes it when a case is opened. From then on it never changes. `landed()` also writes `land: 1`, for a very old entry that was only seen.
- **Why a told world keeps its generation (Decision):** the game has said "a flower from Vitosh Yath. That world is in your book now", and the player holds the flower. If the planet then turned into a salt desert, the game would have lied. Told worlds are few, so this costs little. Worlds only seen promised nothing.
- **The sun joins the key (Decision).** Today an entry is found by `n.moonOf`. But 84,115 listed suns share their planet's number with another sun, and those are different worlds. So two planets can already mix up their saved data today. The new key is `n.moonOf.sun`, for `worlds` and `KEPT` alike. On loading, old entries move to the new key by the `sun` they already store. Everything that builds a key by hand (`face.js` does) goes through one `keyOf`. This comes in build step 1, before `gen` is written.
- **`KEPT`** keeps its meaning (no later shapes or edges), but only entries that are landed on or told go in. A world in `KEPT` has generation 0. So `endless.test`, which treats all worlds as `KEPT`, stays valid; `gen`, `family`, `type` go into the `LATER` list of `endless.record.mjs`.
- **In flight:** the save also keeps the generation of the body the ship is at. Otherwise a ship left low over a planet could wake inside a mountain after an update.
- **The first planet has two versions (asked for).** *Old*: generation 0, today's planet, line for line. *New*: the newest, larger and with biomes. A save that exists keeps the old one for good, also after updates. "New journey" gets the new one.
- The journey keeps this as one number, `home`, written when it begins. A save without it is an old one: 0. The planet and its moons follow it, and nothing else at the first sun decides by the sun's number any more. The checks for 213799 in `world.js`, `ecology.js`, `build.js` and `caves/species.js` become checks for generation 0.
- **Both are the same place in the story:** same name, number, sun, natures, colours, and still Living. Only size, regions and ground differ. Two players can compare them.
- **Scans are not pinned.** The report is worked out again each time, so it always tells what one will find. The scan record of the map spec needs no more than its time.
- Moons and dark worlds carry the number too. This spec changes nothing on them. The caves spec gives moons nobody has landed on Emptied Rooms.
- Two players may see one planet differently if one was there before. That is so today with `KEPT`.

## Before building a type
Read its lines in `docs/research/worldbuilding/for-the-specs.md` and pass the checklist in `principles.md`. Corrections that hold for all:
- **Cracks and pits** (Husk, Kiln, Underglass, Quarry) use the true distance to a border, not second minus first distance, or widths vary by accident.
- **Tally:** all lines are rings round one axis, so they close at two poles. Those become great places: where the count began and ended.
- **Dustsea** has no air and so no haze. Distance shows by black sky, sharp shadows and things of known size.
- **One cause for each planet** (age, wind, what once flowed) decides shape, colour and sound together.
- **One break in the pattern** for each type. Still to be named for Husk, Lodestone, Stillwood, Kiln and Leeward.
- First comes a small tool that shows 100 seeds side by side in grey.

## The new first planet
It cannot keep today's landing place: with another size, every hill lies elsewhere. So its opening is chosen anew, by hand, as today's was. `SITE` and `STONES` in `opening.js` become one set for each version.
A script lists points where three biomes meet and ranks them by view; a person picks from about ten, at the fixed hour of the day. What makes a good view: `docs/research/worldbuilding/for-the-specs.md`, "The first landing view". The place must have:
- level ground for the ship, and loose stones laid within 40 m, as now;
- two biomes in sight from the ramp, and a third within 1 km;
- trees and reeds or shrubs within 150 m, water and metal within 600 m, a cave within 400 m;
- the grade 12 stone in view in the first minute, grades 5, 7 and 9 on the planet, as now;
- one landmark on the horizon that makes one want to walk.
The test for today's opening runs for both versions.

## Size: planets half as large again (asked for)
Today a planet's radius is 21 to 31 km for nine in ten, 26 in the middle. Standing on level ground one sees only about 300 m before it curves away. That is why they feel small.

| | Today | From release 1 |
|---|---|---|
| Radius, middle | 26 km | 39 km |
| First planet | 26.4 km | 39.6 km |
| Once round it | 166 km | 249 km |
| Surface | 1 | 2.25 times |
| Level ground seen from standing height | 300 m | 370 m |
| Seen from a hill of 100 m | 2.3 km | 2.8 km |

- **How:** in `makeWorld`, after all draws, `radius x 1.5` for planets of generation 1 or later. Moons keep their size, so they feel smaller beside their planet. One constant, `GROW = 1.5` **(Decision)**, tuned by eye before release and never after.
- **Size alone is not enough.** The large shapes grow with it: `continent` and the ranges get 1.5 times as wide, mountains 1.3 times as high, and a few peaks in each range the full 1.5, or outlines get flatter. Houses, trees, caves and crags stay as they are. That contrast is what makes a planet feel large.
- **It must not feel emptier.** What is counted by distance (caves, ruins, veins) stays as close as now. What is counted for the whole planet (great places, 3 to 6 today) becomes 6 to 12. That is still too thin to be met on foot, so there is a new smaller class: **landmarks** of 40 to 80 m, about one for each 5 square km, so the next one is always near the edge of sight.
- Ships feel little of it: hops cost the same, and moons move out with the radius, as they already do.
- **To check:** the picture from space spreads the same pixels over more ground, so the fine step gets 1,536 across if it looks soft; the ground needs at most one more level of detail; air height follows the radius and may need holding back; the time to come down from orbit.
- Distances between stars, and between planets of a star, do not change.

## Buried cases
A case holds a plant or crystal of another real world, and puts that world in the book. Today `treasureOf(seed)` takes five suns from the whole first million and keeps the most striking planet or dark world. With types, 24% of cases would find neither a Living nor a Harsh planet among the five, and would send people to dead plains.

New rule, `treasureOf(seed, sun)`, where `sun` is the star one digs at:
1. Half of the cases look **near**: among the suns within 40 ly, those whose planet is Living or Harsh. In 300 places I tried there was always at least one. From the start there are 46.
2. The others look **far**: suns from the whole list are drawn until three Living or Harsh planets are found, and today's measure picks the most striking. One such planet takes 4 questions to `planetOf` on average, 40 at worst, 7 µs. One case in eight may still name a dark world.
3. Among those found, Living counts three times as much as Harsh.
4. The world is built as this player would find it, with its own generation if he has been there. So the thing in the case really grows in the place it names.
5. Without `sun` it looks far, so the present tests can still call it.

**The very first case must not change.** The first door's case is seed 192 (`HOUR` in `game/gate.js`). It holds an ember flower from planet 8000 (Vitosh Yath, sun 81799), and the third lamp needs just that. `treasureOf(192)` gives that flower directly, and planet 8000 is fixed as a Remnant. `dev/loops.test.mjs` checks it.
Cases opened before are in the save. Cases still buried in an old journey may hold something else than they would have.

## Climates
One idea for all: **the suit has a shield. Dangerous weather uses it up, shelter fills it.** No hunger, no thirst, no thermometer.

- Shield 100. In full danger it lasts **150 seconds**. In shelter it is full again in 8 seconds. The bar is on screen only while it is not full.
- When it is empty, health falls by 1% a second, but never below a quarter. **Decision:** weather alone never kills. It makes a fight or a long way dangerous, which is enough.
- **Shelter:** the ship, a dome or its tubes (`housed`), any cave: danger is multiplied by `1 - caves.shelter(p)`. Behind a hill or a rock it is a third: twice a second we ask the ground at three points up the wind.
- **Help:** plating takes off its guard value (up to 60%). A stone skin potion halves the drain while it works. Drinking fire in the cold or ice in the heat fills the shield at once.
- **Warning: 120 seconds or more** before every sandstorm, whiteout and gale, and before each spell of lightning. Running 420 m to a cave takes about 60. One line on the screen, "Sandstorm in 2 minutes", and the nearest known cave gets its sign.

| Danger | Sign | How often, how long | What else it does |
|---|---|---|---|
| Sandstorm | a wall on the horizon, wind turns | every 12 to 20 min, 100 to 180 s | sight 40 m, the bike is slower |
| Whiteout | white wall, the light goes flat | the same | sight 30 m, open water steams and shows the way |
| Gale | hum rises, streamers stand straight | every 6 to 10 min, 60 to 120 s | pushes on foot, lifts a wing |
| Lightning | clouds sink, then a rod glows 3 s | storms like the sandstorm, a strike every 8 to 15 s | 40 off the shield within 6 m, less out to 12 m |
| Heat | air shivers | by day, and within 10 m of a seam | none at night away from seams |
| Fog | its edge is always seen | slow tide, about 20 min | sight 25 m |

- New file `src/game/climate.js` (`update(dt)`, `shield`, `danger`, `sign`), about one page. `game/conditions.js` gets `weather.harsh` 0..1 and `weather.next` in seconds. It is worked out from the world's seed and the shared clock, so everybody there has the same storm.
- The present weather cannot be used for this as it stands. It changes every few minutes, and `sky.mild` holds bad weather back until the first door is open, which is most of the early game. Dangerous weather has its own slower clock and does not read `mild`.
- **Decision:** for the player who has never seen one, a storm does no harm in the first 6 minutes after landing. The ship can always be reached and entered in a storm. Weather does not hurt the ship.

## Fuel matter
What a piece is worth is in the ships spec.

| Matter | Where | How it is taken | A pump can stand |
|---|---|---|---|
| `residue` | Blackwell: pools, 10 pieces a place, one place about every 500 m, back after 20 minutes. Stillwood: beads, 1 or 2 in a broken trunk | by hand (`band: 0`) | at every pool on Blackwell |
| `ice` | Underglass: blocks and ridges, everywhere | first cutter (`band: 1`) | anywhere on Underglass's ice |
| plants, wood | home, Living, Lowtide; thorns, reeds and tufts on the other Harsh types; stone trunks on Stillwood | as today | no |

- Both specs write `band` themselves, which `bandOf` in `craft/matter.js` already honours, so no chance draw can make them too hard.
- Residue and ice are a new type "Fuel" in `craft/types.js`. No part takes it. Places that take anything (a blade's `edge`) must leave it out.
- `fuelOf`: Blackwell and Stillwood `residue`, Underglass `ice`, the other Harsh types, Living and every planet of generation 0 `plant`, all else `null`. Moons are `null`: none of the 38 moons within 10 ly has a plant one can see.
- **Rescue** may use every visited entry where `fuelOf(entry)` is not null. Home is always `plant`, by its number, before any other rule.

**Is there enough near the start?** Checked by script, with the ship spec's Spore: 10 ly, tank 40, jump `10 + 2 sqrt(ly)`, lift 2, hop 3.

| Star within 10 ly | ly | Release 1 | All types | Fuel |
|---|---|---|---|---|
| Tahorn Rov | 2.4 | Tally | Tally | none |
| Sesot Lol | 5.5 | Blackwell | Blackwell | residue |
| Devom Dar | 6.0 | Stillwood | Stillwood | residue, wood |
| Femot Jim | 6.0 | Underglass | Underglass | ice |
| Kirol Pis, Jivin Ror, Tojed Yer | 7.3 to 7.5 | Tally | Husk, Quarry, Husk | none |
| Rapex Nos | 8.0 | Remnant | Halfway | plants |
| Sehirn Rik | 8.4 | Blackwell | Leeward | residue; later plants |
| Yador San | 8.4 | Underglass | Underglass | ice |
| Romoth Dak | 8.9 | Remnant | Remnant | plants |
| Mevarn Bid, Mejol Max | 9.2 | Tally | Dustsea | none |
| Vothan Rog | 9.7 | Stillwood | Geode | residue; later none |

- **No exception is needed. Decision:** the draw stays as it is. In release 1 eight of these 14 stars have fuel, seven with all types. From each of the 64 stars within 24 ly there is fuel on the spot or within 7.5 ly.
- **What a player finds first.** The nearest star is a **Tally**: ruled, silent, no fuel. It shows at once that home was special. He arrives with about 22 of 40. Home costs 18. The next star is **Devom Dar, a Stillwood**, 3.7 ly on, for 19: there he stands with 3 left in a stone forest with wood, fibre and beads of residue. A full tank is 7 residue, or 80 pieces of wood.
- A player who goes for the second star first lands on a **Blackwell**, with the ice world Femot Jim 2.4 ly beside it. So desert, stone forest and ice all lie within one jump of home.
- **Where it is tight:** after a jump of 9 ly to a star without fuel, about 19 are left and home costs 21. With every cost rounded up, as the ships spec does, about 18 are left, and the next star with fuel costs 20 from Mejol Max and 21 from Mevarn Bid. So both are traps for a Spore that does not carry spare fuel. The jump card must say so before one goes: "No fuel there that you know of. You would not get back." Otherwise rescue is the answer, as the ships spec has it.
- Elsewhere, from 400 stars across the first million: 99% have fuel within 10 ly in release 1, 93% with all types. The other 7% need a second jump or a better ship.

## Upgrade materials near the start
Of the 65 suns within 24 ly, 64 have a planet that gets a type. The home planet stays as it is. Moons keep what they hold today and are counted here.

| Need | Where after this | Nearest (ly) |
|---|---|---|
| Wood | home; Stillwood, Lowtide, Living | 0; then 6.0 |
| Fibre, plants | home; Stillwood (fibre), all Harsh, Living | 0; then 5.5 |
| Metal, stone, crystal, grade 4 | every planet and moon | 0 |
| Grades 5 and 6 (large caves) | every planet and moon has one of the two | 0 |
| Grades 7 and 8 (sea floor) | only types with a sea: Saltern, Underglass, Living | 0 and 8.4 (today 7.5) |
| Grades 9, 10, 11, 12 (guarded) | unchanged | 0, 2.4, 7.3, 2.4; home's first stone is a 12 |
| Creature parts | every planet; most on Harsh and Living | 0 |
| Residue, ice | Blackwell, Underglass | 5.5, 6.0 |

- What gets rarer is the sea floor: 31 planets near the start have it today, 10 will. Three hold grade 7, home among them, and seven hold grade 8. That is enough, but Saltern and Underglass must have a **deep** sea: at least 60 m over a good part of it, and `land.sea` above -25, or `gradesOf` gives nothing.
- Within 24 ly there are 30 Counted, 16 Hollow, 14 Harsh and 4 Living planets, and each of the sixteen types at least once.
- `whereIs` asks `makeSystem`, so the Levels page points to the right places without a change.

## What is reused, what is new, by file
| File | Stays | Added |
|---|---|---|
| `universe/world.js` | all of it, for Remnant and old worlds | the call to `dress`; `KEPT`, `keyOf`, `chordOf` move to `types.js` and are handed on from here |
| `universe/palettes.js` | the eight natures | two or three colour sets per type. The natures only tint them, so two Blackwells differ but both are gold and black |
| `planet/own.js` (new) | | one function per landform: `(T, h, x, y, z, cut) -> h`. They set `T.flat`, `T.sand` and `T.mark` |
| `planet/terrain.js` | noise, ranges, natures' forms at low strength, `dunes`, `pan`, `domes`, `mesa`, `cracks`, `dust`, great places | one line in `sample()` after `_shape` that calls `own.js`; `SHOWS` for new grounds; `dust` may be used on a planet |
| `planet/ground.js` | rock beds, snow, grit, stones, wet edge, the present eight skins | five skins behind `#ifdef`: grooves, salt pools, clear ice, glowing crust, lightning scars |
| `planet/build.js` | chunks, scatter, edges | three rules for where a thing stands: `hover` (height above ground), `own` (only where `T.mark` says: bowls, basins, rods), `dead` (nothing past Halfway's line) |
| `essence/ecology.js` | its factories `spec` and `beast` | after they are defined: `if (TYPES[w.type]?.lives) return livesOn(...)`. Remnant never gets there; its biomes are added by the biomes spec |
| `essence/lives.js` (new) | | what each type grows and holds, one short list per type |
| `life/relics.js` (new) | the stone and crystal builders of `minerals.js` | hanging stone, glass rod, ribs, stone trunk with discs, holed stone, cut block |
| `gfx/skies.js`, `gfx/air.js` | clouds, night lights, halos, dust wall | `skyOf` lets a type fix its choices; day aurora; wall colour for snow; `fogTop` from the weather |
| `gfx/weather.js` | sand, snow, ash, embers, bolts, veils | a bolt at a given place; dust streaming down cliffs |
| `beasts/genome.js` | roster and giants | by type: which hides, and how many come. Dead worlds have few, of plate, crystal or dark, much as moons do today |
| `audio/outside.js` | wind, howl, sand beds | one or two tuned beds per type |
| `space/bodymap.js`, `planet/mapper.js` | they sample the real ground, so shapes appear by themselves | residue drawn in its own colour |

How the hard ones are made, so that nobody has to invent it:
- **Grooves:** distance along the planet's grain axis is an angle, `asin(dot(dir, grain)) * R`, so spacing is even everywhere. From far off, 64 m lines would flicker: below one pixel each they fade into broader bands, one in every 32.
- **Square pits:** `N.cell` gives the nearest centre and the way to it. Turned into two level axes, `max(|u|, |v|)` gives a square. Pits never touch, because the depth fades out half way between two centres, as in `towers`.
- **Clear ice:** in the skin, the eye's ray is bent and followed down in three fixed steps through the cell texture for cracks, and once at 12 m for a large dark shape. Only within 60 m. Further off it is a colour.
- **Residue pools:** `land.sheet`, which already draws a hand of mirroring water on level ground. The colour is the world's `water`, black here. The basins are cut to that height by the shape, so pools lie where they should.
- **Salt pools:** no real water. Level parts of a terrace get colour and gloss in the skin.
- **Ice sea:** plains stand 1 to 2 m over `land.sea`. The `cracks` cut below it, and the real sea appears in them, with swimming and everything else.
- **Kiln's glow:** `o.vein` and `uPulse` are there for dark worlds. Today the shader shuts veins off wherever there is a skin, so the crust skin lights them itself.

## Performance
- `terrain.sample` takes 1.4 to 2.7 µs today on land worlds. No type may be over 3.2 µs. Flat types should be cheaper, because the natures' forms are turned down.
- One ground material per world, as now. A type compiles only its own skin. Today's shader text stays the same for Remnant.
- Limits as in the foundation: under 250 draw calls and 350k triangles, nothing allocated per frame.
- **Lean where caves are open.** Two great vaults already measure 252 and 281 calls by themselves. So a type adds at most three kinds of relic, one draw call each, 1,200 / 300 / 60 triangles, and one weather layer. Relics are not drawn from 10 m inside a cave. At a cave mouth no type may draw more than a Remnant does at the same place.
- Dead worlds save most of the plants, which should more than pay for relics.
- The clear ice is the one real risk. If it costs over 1 ms a frame on an integrated GPU, the shape below goes first.

## What proves it
1. `dev/endless.test.mjs` passes **with its old sums**.
2. `dev/planet-types.test.mjs` (new): family shares within 1% and each type within 0.5% of the table over 29,000 planets; the same answer twice; `planetOf(p).type` equals `makeWorld(...).type`; the first system is unchanged.
3. The same file, for saves: each row of the generation table gives the world it says, down to the same 60 heights. A world landed on at generation 1 is the same at generation 2 and 5. A type that is built keeps its planets when others are added (0 of 8,000 changed when I tried the draw).
4. The same file, for the start and **at every generation**: the fuel table and each row of the material table are true, by walking the real `ecologyOf`, `gradesOf` and `sunkOf`. Where `fuelOf` names a matter, `ecologyOf` really has it, within the first cutter. Today's `dev/path.test.mjs` must pass too.
5. Cases: 500 seeds, each names a world where the thing really grows, none Counted; near ones lie within 40 ly; seed 192 is the ember flower. `elsewhere.test` and `loops.test` stay green.
6. `dev/terrain.test.mjs` with one world per type: no broken numbers, time per sample, a way out of every pit and rift (walk 200 of them at 43 degrees or less), a level spot for the ship within 300 m of 200 random points.
7. Slopes: for each type, half of 200 random places have a real cave within 350 m, by `cavesNear`.
8. `dev/climate.test.mjs`: every storm is announced 120 s before; an open walk of 150 s empties the shield and one with a dome half way does not; health never goes under a quarter by weather.
9. Lifeless worlds: `place` wakes and sleeps with no animals and no plants to see, and nothing throws.
10. **Pictures.** `dev/planet.html` gets a `type` option. For each type three pictures: from orbit, at eye height, by night. Then all sixteen small and in grey, side by side. If two cannot be told apart by outline, one goes back. Draw calls are read at a cave mouth of each type.

## Build order
Every step can be merged by itself. New types stay behind `?gen=` until their release, because a planet somebody has landed on keeps what it had for good: its surface, and its caves.

1. **The number.** `types.js`, `gen` in saves, the cases, tests 1 to 5. `GEN_NOW` stays 0, so nothing is seen.
2. **Tally.** The cheapest type and the most common family. Brings `own.js`, `lives.js`, the first `#ifdef` skin and dead worlds.
3. **Blackwell.** Dunes, pools and the dust wall are nearly there. Brings residue, `climate.js` and the first danger.
4. **Stillwood.** The first Hollow world, with wood. Brings `relics.js`.
5. **Biomes** for Remnant, and regions for the types of this release: the biomes spec, steps 1 to 6.
6. **Underglass.** Asked for by name, and the hardest to draw. Brings ice and the frozen sea.

**Release 1 (`GEN_NOW` = 1): these four together, with Emptied Rooms, Black Lakes, Root Halls and Under the Ice below them. Decision.** Every family then has a type, so what the map says of a family is true, and both new fuels exist. Within 24 ly that gives 30 Tally, 16 Stillwood, 7 Blackwell, 7 Underglass and 4 Remnant, with nine sea floors besides home. If Tally came out alone, half of all planets would still be green, and every one a player landed on would stay green.

7. **Release 2:** Dustsea with Silent Falls, Quarry with Cut Stairs, and Saltern with White Mines.
8. **Release 3:** Leeward with Wind Flutes, Strikeglass with Thunder Roots, Lowtide with Breathing Wells.
9. **Release 4:** Kiln with Fire Roads, Husk with Under the Shell, Geode with Stone Eggs, Lodestone with Iron Bores.
10. **Release 5:** Halfway. It needs Tally and Remnant finished, and it is the reward for both.

A type waits for its cave family. The caves spec follows the same releases. Its largest risk is Under the Ice, which needs halls below sea level. If that is late, Underglass is held back with it, and the other three go out.

## Open questions
1. **May weather kill?** I recommend no, as above. If testers call the harsh worlds harmless, first shorten the shield to 100 seconds.
2. **Is release 1 too large in one piece?** I recommend keeping it whole. If it must be smaller, ship Underglass later: Blackwell then plays all Harsh worlds, there is no ice yet, and near the start only two sea floors besides home are left.
3. **Should Living be 5% for everybody?** In 25 of 300 places I tried, no Living planet lay within 24 ly. I recommend keeping 5%: hints, scans and cases that name near living worlds make the search a game.
