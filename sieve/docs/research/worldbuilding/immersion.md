# Immersion

How a place feels real and worth staying in. The reasons are in [principles.md](principles.md). Here is what to build.

## What makes a world feel large
Size on paper and size in the head are different things.

**What sources say**
- **Bigger is not better by itself.** A world designer argues that [travel speed sets the right size, and that empty stretches cost more than they give](https://80.lv/articles/veteran-game-world-designer-explains-why-bigger-game-worlds-aren-t-always-better). A critic adds that [great empty landscapes can feel small](https://www.pcgamer.com/size-isnt-everything-in-open-world-games). Both are opinion.
- **Walk it first.** For Breath of the Wild, Fujibayashi put Link in an empty field, walked, and used [trips he knew in Kyoto](https://nintendoeverything.com/zelda-breath-of-the-wilds-map-is-based-on-kyoto/) to judge where landmarks belong.
- **About 40 seconds between things.** The makers of The Witcher 3 are quoted: something to notice about every 40 seconds, such as deer or a few enemies. A player then timed other games and found 36 seconds in Skyrim, 53 in Red Dead Redemption, 63 in Morrowind and 87 in Red Dead Redemption 2. [Forum thread](https://resetera.com/threads/40-second-rule-of-open-world-games.142132): second-hand, and rough. No study was found on how long people *enjoy* walking before something changes.
- **Too many marks also fail.** One of the game's designers calls it a mistake to have [filled one map with question marks](https://www.nintendolife.com/news/2022/07/witcher-3-dev-admits-he-overcrowded-one-map-with-too-many-points-of-interest).
- **Things on the way stretch it.** On a campus, people overestimated a 334 m route with much to see by 1.54 times, and a plainer 434 m one by 1.34. [Seo and others, 2025](https://www.mdpi.com/2076-328X/15/4/404). One group of students, no test of significance. So variety may make a world *larger* in memory, not only nicer.
- **Empty on purpose is a gamble.** Starfield's makers wanted players to [feel small on bare planets](https://gamedeveloper.com/business/bethesda-made-i-starfield-i-s-planets-bare-to-make-players-feel-small-).

**Horizon.** How far one sees is the root of twice radius times eye height ([formula](https://en.wikipedia.org/wiki/Horizon)). The top of a tall thing is seen from its own horizon plus yours.

| Eye or top at | Radius 26 km | Radius 39 km | Earth |
|---|---|---|---|
| 1.7 m, standing | 300 m | 360 m | 4.7 km |
| 30 m hill | 1.2 km | 1.5 km | 20 km |
| 60 m relic | 1.8 km | 2.2 km | 28 km |
| 100 m hill | 2.3 km | 2.8 km | 36 km |
| 300 m table | 3.9 km | 4.8 km | 62 km |

So 1.5 times the radius gives only 1.22 times the sight. **Height gives far more than radius.** A gentle rise of 30 m opens four times the view of level ground.

**What to do here (own ideas, best first)**
1. **Shapes in the distance.** At least three depths in most views: near, middle, far. Far things must be tall: 100 m or more.
2. **Haze in steps.** With distance things lose contrast and take the colour of the air ([aerial perspective](https://en.wikipedia.org/wiki/Aerial_perspective)). Start the haze nearer than is right for this small a ball, about half strength at 2 km. Airless worlds cannot do this: use size and hard shadow edges there.
3. **Let the large be slow.** Clouds, cloud shadows, far dust, great creatures. A cloud shadow that needs a minute to cross a valley measures it.
4. **Keep small things small.** The spec is right not to scale trees and houses with the planet.
5. **Hide the curve at eye height.** A bare round edge at 360 m says "small ball". Low swells of 10 to 30 m break it.
6. **Say no to the ship.** What one walks is large, what one flies over is not. Give each landing two reasons to walk 600 m.
7. **Return by another way.** A loop feels larger than the same way twice.

**Spacing to aim for (own numbers)**, from 40 seconds and the game's speeds:

| | Running, 6.8 m/s | Bike, about 25 m/s |
|---|---|---|
| Something small to notice, 40 s | 270 m | 1 km |
| A change of ground or a pocket, 2 to 3 min | 0.8 to 1.2 km | 3 to 4.5 km |
| A place worth a stop, 5 to 8 min | 2 to 3 km | not by bike |

On barren planets double the first two. Something to notice can be a sound, a shadow, a track. It need not be loot.

## Hills that hide and show
**What.** Breath of the Wild is built from triangles in three sizes. Large ones are landmarks, middle ones block the view, small ones give rhythm. A triangle offers a choice, over or round, and shows what lies behind bit by bit. A box hides everything until the corner.
**Here.** Put the great thing where a middle hill covers its lower half from most sides, and leave its top free.
**How.** Try 12 spots per great place, cast a few height rays, keep the best. Once per world, in a worker. **Cost.** 12 spots × 8 directions × 40 samples at 2 microseconds is about 8 ms. **Effort.** Medium. **Where.** `_places()` for new generations, relics.
**Source.** [Translated talk notes](https://gist.github.com/idbrii/e39fe96279aa1670319bfa521d907399).

## The first view
**What.** Decide what the opening view is for before building it. One article names three aims: motion, a goal one can see, and something that shows off. It also says: squeeze the player through something narrow first, then open up. A landmark dead in the centre is pushy; off to one side it invites. [Views and vistas](https://code.tutsplus.com/level-design-views-and-vistas--cms-25036a).
**Here.** See [the first landing](for-the-specs.md#the-first-landing-view).

## Telling how large a thing is
**What (own idea).** Nothing here has a known size, so a 300 m hill can look like 30 m.
- Put things of known size near big ones: your ship, a door, your own footprints.
- Falling and swinging things must take the time their size and gravity ask for. In weak gravity a 100 m dust fall lasts ten seconds or more.
- Birds or drifting motes in front of a cliff.
**Cost.** Nearly none. **Effort.** Small. **Where.** Silent Falls, Quarry, great places.

## One look for each air
**Here (own rule).** Write one line per type: colour at noon, at dusk, how far one sees, how hard shadows are. No two types may share two of these. **Effort.** Small. **Where.** `src/gfx/air.js`.

## Sound in three layers
**What.** Bernie Krause divides what one hears into *geophony* (wind, water), *biophony* (life) and *anthropophony* (people and machines). He thinks creatures share out the pitches so that none is drowned out. That last part is a hypothesis with mixed support.
**Here.**
- Geophony always, biophony only where life is. Its absence is what makes a dead planet feel dead.
- Give each creature its own band of pitch. It is also simply good mixing.
- Airless: only suit, breath, steps and a tremble in the ground.
- One sound per type that tells *where* something is, not only a mood.
**Effort.** Small. **Where.** `src/audio/outside.js`. **Source.** [Biophony](https://en.wikipedia.org/wiki/Biophony).

## Silence as an event
**What (own idea).** The insects already stop when you walk. Use it once more: *everything* stops a few seconds before a storm arrives.
**Cost.** None. **Effort.** Small. **Where.** Strikeglass, Leeward.

## The dune that sings when you run
**What.** Real dunes hum when sand slides, not when wind blows. Grains fall into step, and a hand or a foot can start it. Notes made by hand ranged from 25 to 250 Hz.
**Here.** Blackwell's dunes sing at dusk by spec. Let a player start it by running down the steep side. Fixed pitch per planet, louder with more sand. **Effort.** Small. **Source.** [Douady and others](https://arxiv.org/pdf/nlin/0412047).

## Worlds that keep their own time
**What.** In Outer Wilds the planets change whether or not you are there. What you gain is knowledge, and clues point to the next place.
**Here.** Fog, jets, storms and rods follow the world's clock and are never started by the player. Someone who has learned it can use it. The spec does this for storms and fog already. Add: *show* the clock in the ground, such as a wet line where the fog last stood. **Cost.** None. **Effort.** Small. **Where.** `src/game/climate.js` (planned).
**Source.** [Interview](https://www.gamedeveloper.com/design/live-die-repeat-how-i-outer-wilds-i-piques-curiosity-in-an-ambivalent-solar-system).

## Weather with a before and an after
**What (own idea).** A storm has four parts: sign, arrival, middle, what it left. The last is usually forgotten. After dust: new drifts and buried tracks. After rain: pools and darker ground. After a gale: polished stone.
**Cost.** One value "time since the storm" in the ground shader. **Effort.** Small to medium.

## Tracks and traces
**What.** Harvey Smith's advice: every scene should say something about *this* game's world, and leave the joining up to the player.
**Here.** The world was counted and emptied. So the traces are of counting: marks in fives, a row with one missing, numbers that end. Three finds that agree beat thirty that do not. **Effort.** Small per type. **Where.** `src/life/relics.js` (planned).
**Source.** [Smith](https://niemanstoryboard.org/2011/01/14/harvey-smith-on-environmental-storytelling-and-embedding-narrative/).

## Leaving things out
**What.** Fumito Ueda calls his way "design by subtraction". Shadow of the Colossus went from 48 giants to 16, with wind and water between them.
**Here.** Make barren planets *quiet*, not poor: one thing to find, a fine sky, no pickups every 50 m. Let the player leave after five minutes without feeling punished. **Effort.** Less than none.
**Sources.** [Ueda](https://en.wikipedia.org/wiki/Fumito_Ueda), [Shadow of the Colossus](https://en.wikipedia.org/wiki/Shadow_of_the_Colossus).

## The known before the strange
**What.** Outer Wilds gives familiar ground first and then breaks it.
**Here.** On each new type the first minute should be calm and readable, and the break comes later. **Effort.** Small: choose landing spots away from the odd place.

## Lessons from other games
| Game | Lesson for us | Source |
|---|---|---|
| No Man's Sky | Terrain from maths needs automatic testing, since a small team cannot visit it all | [talk description only](https://gdcvault.com/play/1024514/Building-Worlds-Using) |
| Elite Dangerous | Age, make-up and gravity help decide a planet's ground | [PC Gamer](https://www.pcgamer.com/heres-how-frontier-rebuilt-a-galaxys-worth-of-planets-for-elite-dangerous-odyssey), partly read |
| Dwarf Fortress | Causes first, biomes arise | [interview](https://gamedeveloper.com/design/interview-the-making-of-dwarf-fortress) |
| Minecraft | Share values between land and life | [wiki](https://minecraft.wiki/w/World_generation) |
| Caves of Qud | Invent the reason afterwards | [paper](https://pcgworkshop.com/archive/grinblat2017subverting.pdf) |
| Journey | Plan the feeling over the whole trip and drop ideas that do not serve it | [talk description](https://gdcvault.com/play/1017700/Designing), [overview](https://en.wikipedia.org/wiki/Journey_(2012_video_game)) |
