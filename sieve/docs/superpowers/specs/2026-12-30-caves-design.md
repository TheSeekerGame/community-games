# Caves that belong to their planet

Status: proposal, 2026-12-30. Nothing here is built. Follows `docs/metagame/foundation.md` and uses the type ids and generation number of `2026-12-30-planet-types-design.md`.
**(D)** marks something decided in this document rather than asked for.

## 1. The idea in five lines
- Each type of planet has its own **cave family**. You should know the planet from a picture of its cave.
- A family changes what you see, how you move, what you hear, what can hurt you and what waits at the end. Today mostly the colours change.
- There are fifteen families for sixteen types. Fourteen are new. Today's caves become the fifteenth and belong to living planets, so a cave full of light is an event again.
- The generator stays: the same search for places, the same carving, the same worker, the same feet. We add shapes, rocks, liquids and light to it.
- Every cave on a planet already visited stays exactly as it is.

## 2. Why caves feel alike now
I read the code, planned 6,837 caves on 40 planets, and took pictures of six caves on six planets. All six pictures show dark rock, two glowing colours, dots of light hanging from the ceiling and stone cones on the floor.

1. **The mood is one layer among many.** `decor.js` gives a cave one of six moods. It then adds the same plants, dripping stone, ceiling lights, light threads, wall lashes, finds and animals to every cave, whatever the mood.
2. **All rock is equally dark.** `species.js huesOf` pulls every rock toward the same brightness ("neither coal nor chalk"). A cave can be neither white nor black. Air and exposure are fixed too (`caves.js _light`, `expose`).
3. **The planet hardly decides.** Climate only puts one mood in front, and about half the caves of such a planet still get another. 149 of 400 planets get no tilt at all. The rock is one of six by pure chance. The layout ignores the climate.
4. **Shapes fall back to the same two.** If a hill has no room, `planOf` makes a gallery or a warren. That happens to 41% of tubes, 30% of combs and 18% of rifts.
5. **You always do the same thing.** You walk. Water is a shallow pool. No cave pushes, lifts, slides, burns or floods.
6. **Every rock is a rounded room with a bumpy wall.** The six rock kinds move the wall by about a meter. They do not change the room.
7. **The same cast, the same sound.** Eight finds, seven gentle animals and one drip sound serve every cave. Every mouth has the same leaning slabs, breath and lights.

So more moods would not help. What has to differ is **the light, the big shape, the way you move and what is missing**.

## 3. What makes a family
Each family answers ten questions: light, big shape, movement, floor, how the rock breaks, what stands or grows there, liquid, sound, who lives there and what is dangerous, and what waits at the centre. **No two families may give the same answer to the first four (D).** On top of that, each has one thing found nowhere else.

**The test (D):** take a grey picture of each hall at thumbnail size. Someone who has read this list must name the family. If not, it is not finished.

## 4. The families
Sorted as the planets are: Counted, Hollow, Harsh, Living. **(D)** An earlier draft shared one family between several types, as two "states". That is gone: the same shape in another colour is exactly what the player complained about.

### 4.1 Emptied Rooms: Tally, and moons nobody has landed on
**Remember it by:** one blade of sunlight falling into a black hall, on dust nobody has stepped in.
- **Shape:** long straight halls and round pits, joined by flat passages. Rows of square niches in the walls, evenly spaced, all empty.
- **Moving:** from one island of light to the next. Your footprints stay while you are inside.
- **Light:** nothing glows. The beam comes from a painted crack in the ceiling and follows the real sun. At night it is nearly gone.
- **Sound, danger:** your steps, dust running down, else silence. No creatures. The danger is losing your way with the lamp off.
- **Centre:** a wall of hundreds of niches. One is still full. **Only here:** *the odd one*, the piece that was left over.
- **Story:** the lines on the surface are the count. This is where it was stored.
### 4.2 Cut Stairs: Quarry
**Remember it by:** a staircase for giants going down into the dark, and a sawn block hanging over it by one corner.
- **Shape:** a single square pit, wide at the top, with steps 3 to 5 m high. Sharp corners, flat faces with saw marks.
- **Moving:** down a ramp that zigzags from step to step. You always see where you will be in two minutes. Shelves behind the steps are side rooms.
- **Light:** your lamp, and a pale square of dusk high above that shrinks as you go down. **Floor:** clean stone.
- **Sound, danger:** a stone falls and you count the seconds. A few plated creatures. Loose blocks creak, then drop.
- **Centre:** the Last Block at the bottom, cut on five sides. **Only here:** *true stone*, a cube without a flaw.
- **Story:** matter was counted here too, in pieces of one size.
### 4.3 Silent Falls: Dustsea
**Remember it by:** dust pours through the hall like a waterfall, without end and without a sound.
- **Shape:** black ragged caverns, drowned to half their height in level grey dust. Rocks stand out of it.
- **Moving:** long low-gravity leaps from rock to rock. You sink to the knee in dust and wade slowly. A causeway of rock links all main rooms.
- **Light:** your lamp in the falling dust, which glitters like a curtain. You can walk behind the falls.
- **Sound, danger:** only what comes through your boots. Something ploughs a line through the dust and turns away from light.
- **Centre:** the Drain, a slow whirl where the dust goes down. **Only here:** *sifted grain*, dust that sorts itself in your hand.
- **Story:** all of it was ground to one size. So it could be counted.
### 4.4 Under the Shell: Husk
**Remember it by:** you stand under a cracked ceiling as wide as a town square, and almost nothing holds it up.
- **Shape:** one wide space between two skins: a ceiling of tilted plates 3 to 15 m up, and a smooth pale floor. A few thin six-sided columns.
- **Moving:** in any direction. There are no passages. You steer by the cracks overhead.
- **Light:** thin pale lines between the plates, like a map drawn on the ceiling. Mist to the ankle.
- **Sound, danger:** a slow creak that walks across the ceiling. Where it stops, small plates fall. Few creatures.
- **Centre:** the Last Column. Strike it and it rings, and all the others answer. **Only here:** *ringing stone*, a note for each piece.
- **Story:** the fire that held the ground up was taken. The columns are what it left.
### 4.5 Iron Bores: Lodestone
**Remember it by:** a round metal shaft whose walls you walk up, with stones hanging still in the middle.
- **Shape:** clean round bores that cross, and wedges between tilted plates.
- **Moving:** the metal holds your boots. You climb slopes of up to 70 degrees, so walls become roads.
- **Light:** your lamp, drawn out into long bright streaks on dark mirrors.
- **Sound, danger:** steps clang and come back late. Armoured creatures. The compass spins. Hanging stones shift when you pass.
- **Centre:** the Knot, a ball of plates grown through each other, turning very slowly. **Only here:** *fern iron*, and more plain metal than anywhere.
- **Story:** lifted to be taken, and nobody came back.
### 4.6 Stone Eggs: Geode
**Remember it by:** a dark egg, until your lamp touches one crystal and the light runs from stone to stone through the whole hall.
- **Shape:** narrow grey cracks, then one huge egg-shaped hall lined with points. On the surface the eggs are broken open. These are still shut.
- **Moving:** over crystal beams as thick as trees that cross the hall in the air. The floor below is walkable too.
- **Light:** passed on from crystal to crystal, along the way you should go. It fades behind you.
- **Sound, danger:** a hum that changes with where you stand. Crystal creatures that stand still among the points. A fall is never more than 6 m.
- **Centre:** the Seed, held by all the others. **Only here:** *seed crystal*, clear all the way through.
- **Story:** the count was made from outside, and nobody looked in.
### 4.7 Root Halls: Stillwood
**Remember it by:** you walk inside a root as wide as a street, and the year rings of the tree are the walls.
- **Shape:** a tree upside down. Hollow stone roots fork and narrow away from one hollow trunk, a shaft 30 m high.
- **Moving:** by forks. The wider root always leads to the trunk, the narrower one away from it. A ledge winds down the trunk.
- **Light:** ash-grey light falls down the trunk and reaches a little way into each root. Beads of residue catch the lamp like amber. **Floor:** soft ash.
- **Sound, danger:** ash ticking down, wind far above. Very few creatures, of the dark kind. Thin root floors crumble, ankle-deep only.
- **Centre:** the Heartwood, the tree's last ring, unfinished. **Only here:** *the last leaf*, in stone. The forest above has none. Also beads of residue and mineral fibre.
- **Story:** it lived until a certain day, and here you can count to it.
### 4.8 White Mines: Saltern
**Remember it by:** a white hall so bright that one lamp lights all of it.
- **Shape:** square rooms in a grid, thick square pillars left standing, cubes of every size.
- **Moving:** you choose a street, not a tunnel. Ankle-deep brine mirrors the ceiling, turquoise in one street, rose or rust in the next, which tells you where you are.
- **Light:** your lamp, given back by the walls. The only family with bright walls.
- **Sound, danger:** small dry cracks and a long clean echo. Few creatures, pale ones. Crusts break and drop you knee-deep.
- **Centre:** the One Who Stayed, a large animal of a lost age, whole, in clear salt. **Only here:** *kept things*, small plants and shells in salt.
- **Story:** the sea was counted out. The salt would not divide.
### 4.9 Black Lakes: Blackwell
**Remember it by:** a black lake, still as glass, with ribs standing out of it like the arches of a cathedral.
- **Shape:** wide low halls half filled with sand, with one lake basin at the bottom. The ribs carry the roof.
- **Moving:** down long sand slopes that slide with you, back up by a rock stair. Residue slows you to a wade, and you leave black prints afterwards.
- **Light:** almost none, but the lake doubles every light you bring. Warm brown dark.
- **Sound, danger:** sand trickling, a thick slow drop, no echo. Creatures sleep under the sand and rise where you run. Walk and they stay down. Fire shots set the surface alight for a few seconds.
- **Centre:** the Skull, large enough to walk through, the lake running from its eye. **Only here:** *black amber*, residue gone hard with something in it. The lake gives residue like a pool outside.
- **Story:** the giants on the surface are only their backs. This is the rest, and what became of it.
### 4.10 Under the Ice: Underglass
**Remember it by:** you look up, and the thing that was frozen under your feet now lies over your head, with daylight round it.
- **Shape:** tall blue cracks, then a wide hall under the plain, two thirds water, with a shore all round and a ceiling of clear ice.
- **Moving:** long glides on smooth ice, then swimming. Some side rooms can only be reached over the water.
- **Light:** blue daylight through the ice. The only family bright by day without a lamp. In a whiteout it turns grey.
- **Sound, danger:** the ice groans, long and low. Slow lights in the water. Ice creatures on the shore. Cold water drains the shield; a shore is never more than 15 seconds away.
- **Centre:** the Eye, close behind the ice of the wall, as tall as you. **Only here:** *cold bloom*, a plant that lives without sun, and *old ice* in thousands of layers.
- **Story:** it froze in one night. Down here it had almost finished turning round.
### 4.11 Wind Flutes: Leeward
**Remember it by:** the cave is an instrument, and where you stand changes the tune.
- **Shape:** long smooth pipes side by side, all leaning one way, with round windows from one into the next.
- **Moving:** with the gusts. They push you down a pipe; to go back you slip through a window into the calm one beside it.
- **Light:** soft daylight striped across the floor from the windows of the outermost pipe. Streamers show which way the air goes. **Floor:** blown bare.
- **Sound, danger:** each pipe has its note. It rises before a gust. Gusts knock you over a low edge at worst. Kites on threads, few enemies.
- **Centre:** the Reed, a tongue of stone that starts every note. **Only here:** *humming stone*, which hums two minutes before any storm, on any planet.
- **Story:** the wind began when something stopped the planet and let it go again.
### 4.12 Thunder Roots: Strikeglass
**Remember it by:** a glass root over your head begins to whine, and for one second the black hall is as bright as day.
- **Shape:** high black halls. The glass rods of the surface go on down through the ceiling and branch into roots.
- **Moving:** in the pauses. A root glows for 3 seconds before it strikes, as the rods do outside. You cross while it is dark, and wait on dull stone.
- **Light:** black, then a flash. The roots glow for ten seconds after it and show the way. **Floor:** black glass with pale scars.
- **Sound, danger:** a rising whine, then thunder inside the room. Shock creatures wake after a flash. In fair weather nothing strikes and the cave sleeps.
- **Centre:** the Lightning Tree, where all roots meet. **Only here:** *caught lightning*, glass with a charge in it.
- **Story:** the rods stand where people stood. The roots reach for each other.
### 4.13 Fire Roads: Kiln
**Remember it by:** a black hall lit from below by a slow red river.
- **Shape:** wide tunnels with a channel down the middle and a bank on each side. Bridges and hanging crusts.
- **Moving:** along the banks and over bridges. The river rises and sinks every 90 seconds, and side rooms open while it is low.
- **Light:** red, from below. The ceiling is lost in the dark. **Floor:** warm crust with bright seams.
- **Sound, danger:** a deep rumble, slow bubbles. Fire creatures on the banks. Close to the river the shield drains; touching it burns.
- **Centre:** a fall of lava into a round pool. **Only here:** *new stone*.
- **Story:** new stone was not there yet when all was counted. It is the only thing that never was.
### 4.14 Breathing Wells: Lowtide
**Remember it by:** you step into a shaft, the cave breathes out, and it carries you up.
- **Shape:** deep wells and chimneys, joined by rock eaten into lace.
- **Moving:** ride the rising air up, glide down. A ledge winds round every well for those who would rather walk.
- **Light:** sour yellow-green from below, where the fog lies with a flat top.
- **Danger:** the fog. When it falls outside, it fills these wells, and when it rises outside, they are empty. So the best time to go in is when the surface is worst. Below its top the shield drains. Acid creatures that float.
- **Sound:** one slow breath, in and out. **Centre:** the Throat, the widest well. **Only here:** *lace stone*, and a hardy fungus that feeds on fog.
- **Story:** the fog is what the forest became. This is where it sleeps.
### 4.15 Living Halls: Remnant, and every planet and moon of before
**Remember it by:** a forest of lamps under the ground, and everything looks back at you.
- Today's cave system, whole and unchanged: seven large layouts, four small ones, six rocks, six moods, all plants, animals and centres. **Only here:** the glowing plants, pit roses, cave amber and the gentle herds.
### 4.16 Halfway: both, and the line
- Caves on its green side are Living Halls, on its counted side Emptied Rooms. **A cave that crosses the line is cut in two:** half the hall glows, then a straight edge, then dust and nothing. It is carved as a Living Hall, and everything beyond the line is left out.

## 5. How a family is chosen
A new pure file, `src/caves/families.js`, with a table and one function: `caveOf(world) -> row`. (`familyOf` is already the planet specs' word.)

Rules, in order:
1. World generation 0 (section 6), which includes the old version of the first sun: Living Halls, as today. In a new journey its planet is a Remnant, so also Living Halls, and its moons get Emptied Rooms.
2. Kind `moon`: Emptied Rooms. **Decided by the coordinator:** glowing gardens in dead moons would make living planets less special.
3. Otherwise the row of `world.type`. No draw, no chance: one type, one family. On Halfway the side of the mouth decides, so there the function also takes the site.
4. A family with `since > world.gen`, or an unknown type: Living Halls. This is only a net. A type never ships without its cave.

Within a family, the planet's seed still picks the layout where there are two, the exact colours, the beam angle and so on. Two Salterns are related, not equal. These draws use an `Rng` with a name of its own.

| Type id | Planet | Cave family | key | since |
|---|---|---|---|---|
| `tally`, unvisited moons | Tally | Emptied Rooms | `dust` | 1 |
| `quarry` | Quarry | Cut Stairs | `stairs` | 2 |
| `powder` | Dustsea | Silent Falls | `falls` | 2 |
| `husk` | Husk | Under the Shell | `shell` | 4 |
| `lodestone` | Lodestone | Iron Bores | `metal` | 4 |
| `geode` | Geode | Stone Eggs | `crystal` | 4 |
| `stillwood` | Stillwood | Root Halls | `roots` | 1 |
| `saltern` | Saltern | White Mines | `salt` | 2 |
| `blackwell` | Blackwell | Black Lakes | `oil` | 1 |
| `underglass` | Underglass | Under the Ice | `ice` | 1 |
| `leeward` | Leeward | Wind Flutes | `wind` | 3 |
| `strikeglass` | Strikeglass | Thunder Roots | `strike` | 3 |
| `kiln` | Kiln | Fire Roads | `fire` | 4 |
| `lowtide` | Lowtide | Breathing Wells | `wells` | 3 |
| `remnant` | Remnant | Living Halls | `living` | 0 |
| `halfway` | Halfway | Living Halls, Emptied Rooms, or cut in two | by place | 5 |

**Gas vents:** no planet type is made of them, so that version of Breathing Wells is dropped, and the family belongs to Lowtide alone.

## 6. Old caves stay as they are
What saves hold about caves: ids of things taken (`plant:cave:index`), the caves entered and seen, rare finds taken, plants set in the ground, and where the player stood. Nobody can build deep in a cave today (`caves.why`), only outside. All of this breaks if a cave changes shape or order.

**One number for everything: `world.gen`.** It comes from the planet types spec and covers surfaces and caves together. The caves add no number and no map of their own.
- `GEN_NOW` goes up by one with each release. Each family row has `since`, and is used only if `since <= world.gen`.
- Landed on, or named by a buried case: the generation written then, for good. Without one: 0, today's caves.
- Only seen and never landed on, or no entry: `GEN_NOW`. Nobody can have been in a cave there, so nothing is lost.
- This holds for moons too: `landed()` writes the number for them as well. A moon landed on before keeps its gardens.
- `gen` is a plain field of the world, so it travels to the cave and ruins workers.
- A family that has shipped never changes in shape. A better version is a new row with a new `since`.

**What must not move:** the two nets `K` and `J`, their draws and `siteOf`. New families change what is inside a cave, never where it is. Ruins, map marks and landing places therefore stay correct.

**How we know:** before any other change, `dev/caves.record.mjs` writes sums of about 60 of today's caves: place, rooms, grid, spots, solids, lakes and centre. The test compares after every step.

**Timing matters:** a planet landed on before its cave is ready would keep mushroom caves for good. So a type and its cave always ship in the same release.

## 7. What is reused, and what to add
**Reused unchanged:** `survey`, `cavesNear`, `siteOf`, `frameOf`; the entrance and its bend; `grow`, `run`, `way`, `seat`, `over`, `loops`; the grid, the way back to daylight, the skin; streaming; `Hollow`; scan, map and compass.

| File | Add |
|---|---|
| `families.js` (new) | the table: layouts, rocks, brightness, light, liquid, finds, centre, sound, creatures, movement; `caveOf` |
| `kinds.js styleOf` | Living: today's lines, untouched. Others: from the row |
| `carve/<key>.js` (new) | layouts, called as `carve[kind]` is now, one or two a family. Release 1: `nave` `pits` (dust), `sandhall` `basin` (oil), `fork` `trunk` (roots), `fjord` `crevasse` (ice). Then `stair`, `drowned`, `mine` `cubes`, `pipes`, `rootfall`, `chimney` `lace`, `river`, `span`, `egg` `cracks`, `bore` `plates` |
| `plan.js planOf` | fallback layouts from the row, never `gallery` or `warren` of another family. `draw` also returns `treasure`, `liquids`, `zones`. A row may say `below: true` (only `ice`): then the depth is not cut off at the sea |
| `build.js fieldOf` | rooms as boxes and eggs, flat floors, channels, beams with a flat top. Only used when a plan asks for them |
| `build.js broken`, `look.js ROCK` | rocks `packed` `rings` `ice` first, later `cubes` `cut` `hex` `plates` `facets` `lace` `fluted`. Always change both: the painted beds follow the real ones |
| `species.js huesOf` | brightness of the rock from the row: salt 0.55, ice 0.4, dust 0.3, roots 0.25, fire and strike 0.04. Living keeps 0.13 |
| `species.js cavernOf` | finds of the family, with the same fields as now |
| `decor.js decorOf` | Living: as it is. Others: `decor/<key>.js`, with own draws. Drips, plants, lashes and ceiling lights only if the row asks |
| `centre.js` | fourteen new centres, one for each new family |
| `water.js` | `oilMat`, later `lavaMat` and flat tops for fog and dust; the ice sea uses `waterMat` |
| `caves.js _light`, `hazeOf`, `expose` | ambient, haze and exposure from the row; one beam lamp that follows the sun; footprints as one instanced mesh, the last 400 steps |
| `caves.js feel(p)` (new) | what the place does to you: `{ lift, push, slip, grip, sea, harm }`. One reused object |
| `caves.js _raise` | list of finds from the row instead of the fixed `KINDS`; no gentle animals unless asked |
| `seeker/controller.js` | five small hooks that read `feel`: rising air, push, slip, steeper climbing, a water level of its own (or none, below the outer sea) |
| `hollow.js push` | the steepness that counts as a wall follows `grip` |
| `gfx/composite.js` | nothing new, but `uSea` is switched off while one is deep in an `ice` cave. Otherwise the picture would think it is under the sea |
| `mouth.js standOf` | stones, breath and lights of the family. A dust cave has no lights and no breath. A fire road glows red. |
| `beasts/wild.js _denizens` | prefer cave creatures of the family's elements; none in `dust` and none in any first room. The roster itself stays |
| `dev/cave.js show` | `family: 'roots'` to look at any family before its planet exists |

**Harm (D):** slow dangers (cold water, fog, heat by the river) drain the same suit shield as the weather does: `climate.js` adds `feel(p).harm` to its own danger. So weather rules hold here too, and a cave alone never kills. A strike takes what a strike outside takes. Lava is the one exception and goes through `fight.harm`.

**The way out is always shown.** Today a thread of light runs toward the day. Each family keeps that line in its own form: marks scratched by the Counters that catch the lamp, beads, bubbles, salt grains, streamers, glowing roots.

## 8. What progress needs
- **Grades 5 and 6.** Every land planet and moon holds one of them, deep in a large cave (`grades.js`). That stays. `hunt.cave()` needs a hall with a radius of at least 13 m; 65% of today's large caves have one. **Rule (D):** at least 60% of the large caves in every family do.
- **Where it lies.** Today `hunt.js` and `decor.js` repeat the same draws to find a free spot. New families instead name the spot: `plan.treasure`, dry, reachable without gifts and outside every danger. `hunt.cave()` uses it if it is there and keeps its id, `D<cave>c`. Old caves keep the old draws.
- **Rare cores.** Still in every third such cave, by the same draw.
- **Plain needs.** Each family has 4 to 6 finds. Together they always include something hard and something clear or light, at 4 or better. Living matter at 4 or better comes only from Living Halls, Under the Ice and Breathing Wells **(D)**. That keeps living planets worth finding.
- **Cave plants**, which make potions stronger, come from the same three places. The first planet always has them.
- **Metal for repairs** is found in every family, so a stranded player can always work.
- **Residue (D):** a Black Lake counts as one pool of the surface: 10 pieces, back after 20 minutes. Root Halls hold 3 to 6 beads in a large cave, once. *Old ice* is taken like ice outside. What a piece is worth is in the ships spec.
- **Entered caves** for the chart: `memory(world).caves`, as now. One counts as entered 5 m in.

## 9. Caves as shelter
- `caves.shelter(p)` (new) gives 0 outside, rising from 2 m in, and 1 from 10 m in. The climate rules multiply cold, heat, acid rain and wind by what is left. Rain, storm and wind already fade inside (`calm`).
- **The porch rule (D):** the mouth and the first room of every cave are safe. No gas, no lava, no gusts, no creatures. On Lowtide the mouth may lie in the fog; the cave's own breath keeps its porch clear.
- **Warning time.** Today half of all places have a cave within about 200 m, and nine in ten within 240 to 420 m. Running 420 m takes about 60 seconds. The types spec warns 120 seconds ahead or more and promises slopes within 350 to 600 m, so a runner can always make it.
- During a warning, the nearest known cave gets its sign on the screen (`caves.signs` does this for the first cave goal already). A scan finds unknown ones within 360 m.
- Vehicles are put away at the mouth as today. Closing the game in a cave already works.

## 10. Never trapping the player
1. From the mouth, every room of the main route can be reached and left on foot: no jump, no gift, no tool, no waiting.
2. Fast ways (slides, rising air) always have a walked way back.
3. Side rooms may need timing, a swim or a climb. They always let you out again.
4. Liquids have a beach of 30 degrees or less all round. Lava is no floor: it burns once and puts you back on your last good footing, which `hollow.js` already remembers.
5. The highest level of lava and of fog is below the main route. Both move on the world's clock, so they are the same after loading.
6. No danger lies across the main route for more than 8 seconds of walking. None can empty a full shield in under 20, lava aside.
7. Smooth ice never slopes more than 17 degrees on the main route, so nobody slides back for ever.
8. The squeeze that frees whoever is stuck in a cleft (`_tight`) stays on in every family.

## 11. Speed
Measured in `dev/cave.html` with nothing else of the game running:

| Cave | Draw calls | Triangles |
|---|---|---|
| two great vaults | 252 and 281 | 350k and 338k |
| gallery, tube, rift, den | 61 to 100 | 137k to 183k |

**The budget is 250 and 350k, so today's vaults already use all of it.** New families must be cheaper:
- Limit for every new family, worst view in `dev/cave.html` **(D)**: 180 calls and 250k triangles. That leaves room for creatures and hands.
- They leave out most of today's small decor (15k to 120k triangles a cave), which is also what makes them look different.
- Great halls may use larger pieces of skin (`CH` 24 instead of 16). It changes no shape. To be measured, since fewer pieces also means less is hidden.
- One liquid surface per hall. Lava and gas need no mirror. Residue and the ice sea are both in release 1 and both mirror, following a ray for every point. They are tried on a weak machine before anything is built round them.
- Building takes 0.2 to 2.2 s in the worker today. New families stay under 2 s. Beams, flashes and lava level are uniforms, so nothing is rebuilt and nothing is allocated per frame.

## 12. Tests
- `caves.test.mjs`: `old` compares today's caves with the recorded sums. This runs first and in every step.
- One part per layout, like today's `sort ...`: every room there and back at 20 and 60 frames, 30 seconds of running into walls and jumping in each room, everything takeable in reach, never in the rock, never caught.
- `feel`: 200 random drops into each liquid, slide and shaft; each walker is back at the mouth within 3 minutes. Lava and fog at their highest leave the main route free.
- `family`: every type in the mapping has a family; the same world gives the same cave twice, also as a copy in a worker; a world of generation 1 ignores families of release 2. A moon landed on before keeps its cave; one only seen gets Emptied Rooms. The rows of the generation table in the types spec are tested there.
- `needs`: for each family, 20 planets: 60% of large caves can hold the rare find, `treasure` is dry and reachable, the finds follow the rules of section 8.
- `near`: the slope test of the types spec covers it, on real caves.
- `porch`: no zone, liquid or creature in any first room.
- By eye, for each family: `tools/shot.mjs` pictures of mouth, way, hall, centre and end, with and without lamp, by day and night, in both looks. Then the thumbnail test of section 3, and `cost()`.

## 13. Build order
Same releases as the planet types spec. A step can be merged alone, hidden behind `?gen=`; a release goes out whole.

1. **Freeze.** Record the sums of today's caves. `caveOf` always says Living. Needs `world.gen` from step 1 of the types spec. Nobody sees a change.
2. **Emptied Rooms.** The table, light from the row, own decor and finds, beam, footprints. No new movement.
3. **Shelter.** `shelter(p)`, the porch rule in tests, signs during a warning. Blackwell's sandstorm needs it.
4. **Black Lakes.** `oilMat`, wading, sand slides: the first use of `feel`. Ribs and the Skull share shapes with the giants on the surface.
5. **Root Halls.** Forking tubes that taper, the hollow trunk. Built from `run` and the way round of today's `well`, so the cheapest of the four.
6. **Under the Ice.** Blue daylight, slip, swimming, halls below sea level. Surface swimming only; diving under a wall into a hidden hall comes later.

**Release 1:** steps 1 to 6, with Tally, Blackwell, Stillwood and Underglass, and Emptied Rooms on unvisited moons.

7. **Release 2:** White Mines (box rooms, bright rock), then Cut Stairs from the same boxes, then Silent Falls.
8. **Release 3:** Wind Flutes (gusts), Thunder Roots (flashes), Breathing Wells (rising air, fog).
9. **Release 4:** Fire Roads (`lavaMat`), Under the Shell, Stone Eggs, and last Iron Bores, because climbing touches the most delicate code.
10. **Release 5:** the cut cave of Halfway.

**What this order costs**
- **The hardest things come early.** The old order put off sliding, wading, swimming and mirrors. Now all of them are in release 1, and with them most of the changes to the walking code.
- **Halls below sea level are new work.** Underglass's plains lie 1 to 2 m above the sea, and today a cave stops 4 m above it. A great hall would only fit inside a ridge. So the depth limit, the water level for the feet and the sea in the picture must all give way inside these caves. This is the largest single risk.
- **Four families instead of three** before anyone sees one.
- **Less early proof** that room shapes can really change: box rooms wait for release 2. Forks, basins and the ice hall must carry that.
- **If time runs out,** hold back Underglass with its cave. Tally, Blackwell and Stillwood do not depend on it.

Giving Quarry, Dustsea, Husk, Stillwood and Strikeglass a cave of their own instead of a shared one adds five families, spread over releases 1 to 4. Three of them reuse a neighbour's tools: Cut Stairs the boxes of White Mines, Thunder Roots the forks of Root Halls, Under the Shell the plates of Iron Bores.

## 14. Needed from the other specs
| From | What |
|---|---|
| Planet types | its cave table replaced by the one in section 5; Dustsea and Quarry in release 2 now wait for their own caves; the line of Halfway and the direction of Leeward's wind as plain fields in `land.own` |
| Planet types | `climate.js` also reads `caves.feel(p).harm`; the fog level and the storm as pure functions of seed and clock, so that a cave can follow them |
| Foundation | "moons stay as they are" becomes: moons somebody has landed on stay as they are |
| Ships | what a piece of *old ice* and *black amber* is worth |

## 15. Open questions
1. **Should Emptied Rooms really have no enemies?** Recommendation: yes. Silence is what sets them apart, and it gives new players a safe place to wait for the heart. If it feels empty, add one Counter, far off, that walks away.
2. **Fifteen families is a lot of work. May the last ones be simpler?** Recommendation: yes, one layout each at first for Under the Shell and Iron Bores. A second layout later must be a new row, so it only reaches planets nobody has landed on.
3. **What if a type still has too few caves?** Recommendation: fix the slopes of its surface before release. A second kind of mouth, a sunken pit with a ramp, is the reserve.
