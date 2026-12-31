# Navigation, discovery, remembered places and planet scans

Status: proposal, second version, 2026-12-30. Nothing is built. The rules in `docs/metagame/foundation.md` are fixed. Fuel, ships, risk and rescue are in `2026-12-30-ships-and-jumps-design.md`; their numbers are used here, not set here.
**(D)** marks a decision made here, open to change. "ly" is a light year, one unit of the star lattice. Measurements are from 2026-12-30 on the developer's Mac, partly while other work ran.

## The idea in six lines
1. One unbroken zoom: the wall of stars, one star with its worlds, a planet as a turning globe, its ground. No pages.
2. The globe never lies and never tells too much. What is not known is a dim, blurred disc.
3. Beside it is an instrument: measured values, and locked lines that say what would open them.
4. Finding something is a moment: a first look, a first scan, a first arrival, a first landing, a finished chart.
5. Known space is warm and has names. Unknown space is dark, and one light in it always seems worth a look.
6. Nothing leaves without asking. One card says what it costs, what may go wrong and how to get back.

## 1. What is awkward now
| What happens | Why, in the code |
|---|---|
| The target jumps about | `acts._aim()` picks again every frame, in a cone of 9.9 degrees that near planets widen up to 38. The best wins at once |
| Nothing stays chosen | A target is held only after E, and E also sets off |
| No system map | M opens the ground map near a world, otherwise the star chart |
| No planet to look at | The book shows a small painted disc (`icons.js worldDisc`), not the real surface. "Find by name" shows it for places never visited too, with their colours and seas |
| Two maps, two sets of keys | C is "to you" on one and "mark" on the other. Dragging turns the chart instead of moving it |
| Far out, stars cannot be picked | Beyond a height of 150 only marked suns answer. Near ones overlap, as the chart opens at a slant |
| It leaves without asking | A second click, E, or a digit for an artefact flies off at once (`face.foldTo`) |
| No stars on foot | `openMap()` offers the chart only at the helm |
| The log forgets | 120 places, by first visit. No search, notes or order. "Clear course" ends in `foldTo(0)`, which does nothing |

Three facts shape the design:
- 92% of 2,000 systems sampled have one planet, but nearly all have moons, mostly two or three.
- Each of 5,417 systems sampled has **exactly one** planet with a family. The rest are dark worlds or moons. So a star can wear its planet's sign.
- From the first star there are 14 suns within 10 ly, 24 within 14, 44 within 20 and 103 within 30.

## 2. One unbroken zoom
### What can already draw it
| Depth | Eye at | Drawn by | State |
|---|---|---|---|
| **Stars** | 1,700 to 7 ly | `space/chart.js` | exists |
| **System** | about 0.1 to 0.3 ly, all orbits in view | `space/system.js SystemView` | exists, used in flight: sun, planets, moons, rings, orbit lines |
| **Planet** | 3.2 radii, down to 1.6 | the same `SystemView` | exists: an exact sphere from one quad, real surface, clouds, air, night side |
| **Ground** | half the globe and closer | `ui/map.js`, `planet/mapper.js` | exists, for the world one is at |

**So the globe need not be built.** `space/bodymap.js` samples the planet's true ground in a worker, and `SystemView` wraps it round a sphere. In flight, `deep._close()` already turns the point of a star into its real system from 7 ly on. The map does the same.

What is new:
- A second `SystemView`, set into the chart's scene. It only wants a stage with `scene` and `eye`. The chart turns its picture to the axes of a system, as `deep.js` does.
- The chart's zoom goes on below 7 ly. `ZOOM` is a limit in the code, not in the picture.
- A **veil**: one new material for places not known (section 3).
- True to scale, a planet in the system view is only about six lines high. Planets and moons are drawn up to 2.5 times larger there and shrink to their true size as one comes near. The screen says "sizes not to scale". **(D)**

### How it moves
- Zooming in goes toward what is chosen, or what is under the pointer. Zooming out always leads back the same way.
- There are four **stops**. The zoom rests at each for one notch of the wheel, so nobody falls through a planet by accident.
- Held Space goes from the stars to a globe in about 2.5 s. A double click, or A on a gamepad, goes to the next stop.
- From the globe to the ground the picture crosses over in 0.35 s, with the same middle and the same north. The two are drawn differently, so the rim stretches a little in that moment.
- The ground opens for scanned and visited places. Before that the zoom stops at the globe and says "Too faint to see the ground".
- `PlanetMap` today expects "you" and the ground of the world one stands on. For another world it gets a `Terrain` of its own (0.3 ms to make) and no "you" mark.
- With reduced motion each step is a short fade, not a flight.

### What is seen while it loads
| After choosing | Planet | Moon |
|---|---|---|
| at once | the veil of its family, never an empty hole | plain veil |
| rough surface (112 across; moons 80) | 24 ms, at worst 58 | 3 ms, at worst 8 |
| usual surface (448; moons 320) | 0.4 s, at worst 0.5 | 0.05 s |
| fine surface (1,024), only for the globe in the middle | 0.8 s more, at worst 1.0 | not needed |

Each step fades into the next, as a lens finding its focus. No spinner. Work starts when a place is chosen, usually before one gets there. All of it runs in a worker beside the one for flight, a few rows at a time. A newer choice ends an older one, as `mapper.js` already does.

### The system view
```
+-----------------------------------------------------------------------------+
| STARS > DEVOM DAR           FUEL 38/40       HEART settles in 2 h 10 min    |
|                                                                             |
|                 . - ~ ~ ~ - .                    | DEVOM DAR                |
|             . '               ' .                | 6 ly.  Signal: good      |
|           '                       '              |                          |
|          '    \|/      (~~)        '             |                          |
|          '   --*--     Vefig Son   '             | Nobody aboard has        |
|           '   /|\     "looks hollow"             | been here.               |
|             ' .               . '                |                          |
|                 ' - . _ . - '                    | 1 planet. A scan would   |
|                                                  | count its moons.         |
|   ~2 ly  Tojed Yer  o barren                     |                          |
|   ~4 ly  Vothan Rog <> hollow   <- next light    | [F] Scan  4 fuel, 1 cryst|
|                                                  | [E] Jump...  15 fuel     |
|-----------------------------------------------------------------------------|
| Space nearer  X further  drag turn  arrows next world  C to you  Q close    |
+-----------------------------------------------------------------------------+
```
This one is hinted: no moons, no surface. After a scan the moons stand round the planet with their names.
- Orbit lines, positions, tilt and rings are the real ones. **Planets do not travel along their orbits in this game**, they only turn (`universe/system.js`). So the map shows no year and no moving orbits. It must not pretend.
- The five nearest stars stand at the rim, since most systems are small. One can go from star to star without zooming out.
- `o` barren, `<>` hollow, `^` harsh, a leaf living, `-` no family, `.` unknown. Stars, worlds and types in the pictures are the real ones near the start, as the planet types spec draws them.

### The star map
```
+-----------------------------------------------------------------------------+
| STARS   The Low Quiet   7 stars visited      FUEL 38/40       HEART settled |
| [all] [can reach] [has fuel] [new] [pinned] [rumours] [kinds v]   / search  |
|        .    .         ,--- scan range ---.       | YADOR SAN                |
|   .        .      .   |    o       .      |      | 8.3 ly. Underglass,      |
|              ,- reach-|-.    ^            |      | a harsh planet. Scanned. |
|     .        |  <>==@ | |  o       o .    |      | Danger: whiteout         |
|              |   \\ | <>|     (( ? ))     |      | Clear crystal. Fuel: ice |
|       .      |    (^) o  |     rumour     |      |                          |
|              '---------' '---------------'       | [Space] Look closer      |
|    THE PALE SHELF             .        .         | [E] Jump...   [L] Log    |
|-----------------------------------------------------------------------------|
| E card   drag move   wheel nearer   C to you   H home   , . places  Q close |
+-----------------------------------------------------------------------------+
```
It opens nearly square on to the wall; C sets it straight again. **(D)** Two rings: how far this ship jumps on this fuel, and how far it can scan. The reach is a quarter wider toward stars of the heart's own nature (`reach(to)`). The ring is the plain reach, and those stars wear a thin mark outside it.

### Controls
| Intent | Mouse and keys | Gamepad | Touch |
|---|---|---|---|
| Open; one depth out; close after the stars | M | Back | map button |
| Move (stars, ground); turn (system, globe) | drag, W A S D | left stick | one finger |
| Turn, at every depth but the ground | right drag | right stick | two fingers, twist |
| Nearer, further | wheel, Space, X | RT, LT | pinch |
| Choose; next place that way | click; arrows | nearest to the middle; D-pad | tap; list |
| Go in; the card | double click; E | A goes in, at the globe it opens the card | tap again; button |
| Scan | F | Y | button |
| Lamp: even light, thin clouds | G | in the panel | button |
| Back to me; home | C; H | L3; in the list | buttons |
| Previous, next known place | , and . | LB, RB | list |
| Pin; name and note | P; N | R3; in the panel | buttons |
| Log and search; favourites | L or /; 1 to 9 | X; in the list | button; list |
| Close | Q, Esc | B | back |

**Conflicts, checked in `core/input.js`, `ui/map.js`, `ui/nav.js`:** C means "to you" everywhere now, and pinning moves to P, which is bound today but read by nobody. G, H, N and L have other meanings outside the map; a window has its own keys, so both can hold. 1 to 9 stay "Go now" on the ground, and the artefacts leave 1 to 3 for the list. Arrows and WASD are the same today; in the map the arrows choose and WASD moves. On the gamepad X was "go there"; it becomes A, as in other windows. F means scan everywhere.
**Where it opens:** on foot or low over a world, the ground; in a system, the system; between stars, the stars. Within ten minutes it opens where one left it. **(D)** On foot and landed one may look, scan, pin and set a course, but not leave.
**Snapping:** the pointer takes the nearest thing within 26 pixels, 40 on touch; known places count as 10 nearer. A choice stays until another is made. Two suns on one spot: click again for the other, "1 of 2".
**Search** looks through names, your names, notes, regions, types and resources of what you know. A full true name finds any place, as today: it shows where, never what.
**Filters** dim the rest. They never hide you, home or the course. "Kinds" opens the four families, and under each its types:
- Barren: Tally, Quarry, Husk, Dustsea. Hollow: Lodestone, Geode, Stillwood, Saltern. Harsh: Blackwell, Underglass, Leeward, Strikeglass, Kiln, Lowtide. Living: Remnant, Halfway. Then: moons, dark worlds, no family.
- A type stands there as "?" until one has scanned, visited or been told of the first one. **(D)** So the list is also a small collection: "9 of 16 kinds met". A family finds hinted places, a type only scanned and visited ones.

## 3. What the globe may show
| Step | Globe | Star map | Never shown |
|---|---|---|---|
| 1 Unknown | a dim grey disc without an edge, the same for every world | a point in the star's own colour | how many worlds there are: at an unknown star only the sun is drawn |
| 2 Hinted | a soft ball in the colour of its family, with slow large patches | thin family sign | ground, seas, clouds, rings, moons, true size, length of day |
| 3 Scanned | the real globe: ground, seas, air, clouds, rings, size, turning | full sign with the small mark of its type | marks of places one could go to |
| 4 Visited | the same, and your places: ship, bases, what you found, as small lights | sign with a ring, name | what one has not found |
| 5 Charted | the same, with every mark, a fine grid and a warm rim | ring with four ticks | |

**The rule in the code: the veil is not a blurred picture of the truth.** It is a material that gets a family and nothing else. No surface is asked from the worker, and no true radius, palette, ring or cloud is handed over. So nothing can leak, even in a screenshot with the brightness turned up. Its patches come from a hash of the number that the ground does not use. **(D)**
- **Hints** are free within 20 ly of any star one has visited. They are coarse, never wrong. **(D)** They tell the family and how many planets there are. Moons and dark worlds have no family and go from Unknown to Scanned.
- **No family.** `planetOf(p)` may give `null`. None of the systems sampled did, but the map must hold. Such a star wears a short dash, reads "No planet of a known kind", and is never the next light by a rule about families. On the system view a dark world has a black disc with a pale rim, a silent one a plain white disc, both only once scanned, seen or visited.
- **The window counts. (D)** In flight the ship's own window already shows the true surface of every world near by, and that stays. Whoever has flown within 8 radii of one has seen it: the map then shows the real globe, but all facts stay locked. The panel says "Seen from the window".
- `worldDisc` in the book gets the same veil for places not scanned, seen or visited.

**Charted** cannot mean everything: a world has a cave every few hundred meters. It means three caves entered, three ruins found and all great places, or as many of these as there are. **(D)** `memory(world).caves` and `.found` already keep them.

## 4. The panel beside the globe
### By what one knows
| Step | Lines | Actions |
|---|---|---|
| 1 Unknown | true name, your name, distance, signal, "Not known" | scan, jump, pin, name, note |
| 2 Hinted | + family in plain words, number of planets | the same |
| 3 Scanned | + type with its sentence ("Underglass, a harsh planet. Clear ice, and something very large frozen under your feet"); size; pull; length of day; air; dangers; three main resources; fuel; hour there now; the lines of the scanner's level | + the ground |
| 4 Visited | + first and last visit, how many; what you gathered; your places; hour at your base; note at the top | + "go to my base" |
| 5 Charted | + the list of the chart; "Charted by you, 30 December 2026" | |

Someone who lands without a scan gets the lines of step 3 by being there. In the current system "jump" is "fly there" and costs a hop.

### By the ship scanner's level
There are two scanners. The hand **scanner** (F on foot) is for creatures and ground; its plan always makes level 2. The **ship scanner** (`radar` in `craft/plans.js`) sits in the ship, looks far, and drives this panel. **(D)** Its level is `levelOf(craft, 'radar')`: 0 before it is built, 1 to 4 by the best property of its dish, 5 to 12 by the Levels page (`craft/grades.js`), as for other tools.

| Level | Adds to every scanned or visited place |
|---|---|
| **0**, as the ship comes | type, size, pull, day, air, names of dangers, three resources, whether there is fuel |
| **1**, built | weather; what protects from each danger; five resources; the deep scan |
| **3** | how much of each: little, some, a lot; ore on the ground map; the main resource of each moon |
| **5** | caves: which kind, few or many. Ruins: yes or no |
| **7** | great places and old machines, by kind |
| **9** | rare matter, by name and where: deep cave, sea floor, guarded |
| **11** | whether something singular lives there |

- **Old scans get better by themselves. (D)** A better scanner reads more out of the recording it has. Nothing is scanned and paid twice, and one upgrade makes the whole log richer. That is the reward for building it.
- A **locked line** has a small lock and says what opens it: "Caves: ship scanner level 5", "Weather: build the ship scanner". At most three are shown, the nearest first, then "4 more with a better scanner".
- Locked is not empty. A planet with no caves says "No caves" once the level allows it.

```
HINTED                                      CHARTED, ship scanner level 6
+------------------------------------+     +-------------------------------------+
|        . - ~ - .                   |     |        . - ~ - .                    |
|      '  ░░▒▒░░   '   VEFIG SON     |     |      ' ▓▒ ^ ░█▓  '   FAVEK DAM      |
|     |  ░▒▒▒▒░░    |  Looks hollow  |     |     | ▒▓█* ░▒▓ .. |  "First camp"   |
|      '  ░░▒▒░    '   6 ly          |     |      ' ▓▒░ o █▓  '   Remnant. Home  |
|        ' - . - '     Signal ▮▮▮    |     |        ' - . - '     Charted by you |
|                                    |     |   * base  ^ great    30 Dec 2026    |
| Type        a scan would tell      |     | Night at your base. Dawn in 6 min   |
| Dangers     a scan would tell      |     | Radius 26 km  Pull 7.9  Day 31 min  |
| Resources   a scan would tell      |     | Water, bell trees, metal: a lot     |
| Fuel there  a scan would tell      |     | Caves   living halls, many   3 of 3 |
|                                    |     | Ruins   yes                  3 of 3 |
| [F] Scan   4 fuel, 1 crystal       |     | (lock) Rare matter: scanner level 9 |
| [E] Jump...  15 fuel               |     | [E] Fly there 2 fuel [Space] Ground |
| [P] Pin   [N] Name, note           |     | [P] Pin   [N] Note   [1] Favourite  |
+------------------------------------+     +-------------------------------------+
```

## 5. Scans
| Scan | Where | Cost | Tells |
|---|---|---|---|
| **Close** | any body of this system | 1 fuel | step 3 for that body |
| **Far** | another star in range | a quarter of the jump's fuel, rounded up, at least 2, and 1 crystal | step 3 for all worlds there |
| **Deep** | the world one is at; ship scanner built | 2 fuel in the Spore, 3 in larger ships; 2 crystals, 1 metal | *where*: up to three caves, two ruins and one great place on the ground map |

The panel's levels tell *whether*, the deep scan tells *where*. All costs **(D)**. No money and no waiting. The plainest crystal goes first and is named before. Costs are taken at the end, so a scan broken off is free. Beyond the ship's longest jump the fuel is reckoned as if one jump could reach.

**Range:** never shorter than the ship's longest jump, and at least 14 ly. The Spore jumps 10 ly, about 13 with a first engine. So it always sees a little further than it can go: 24 stars to look at, 14 to jump to. That is wanted: it shows what a better ship is for, and which star leads on. The built scanner gains `far` = 14 + 3 for each point of the lens's clear + 1 for each of the dish's light: up to 34 ly, 125 stars. Each level from 5 on adds 8%. For the larger ships (25, 60, 140 ly) their own reach counts. It also gains `save`: 8% less fuel for each point of the dish's light, 40% at most, never below 1 and 2.

**Why not just go?** Hints rule out barren planets for free. Say one looks for one type in four of the rest, and a jump costs J. Going blind takes about four jumps: 4 J and three waits. Scanning first costs four quarters and one jump: 2 J and four crystals, without a wait before the find. A scan also says whether there is fuel to get home, and it does not use the heart, so it fills the wait. Going blind stays fair for near stars, or for the surprise. If a scan would leave less than the cheapest jump, the panel says so. It can still be done.

### It feels like an instrument
- **Sweep.** A thin ring leaves the ship and runs over the map to the star. Then a line goes once over the disc.
- **Focus.** Whatever is chosen comes into focus in half a second. It does so by itself. There is no skill in it and nothing to hold.
- **Signal.** Three bars, from the distance against the range. Fainter means slower, 4 s near and 10 s at the edge of the range. It never means wrong.
- **Values settle.** Numbers run for a moment and stop at the true one: size in km, pull in m/s2, day in minutes, distance from the sun in km. Only values the world really has. Heat and wetness are numbers without a unit, so they are words: "very cold", "dry".
- **Day and night are real.** Every globe turns by the clock the game itself uses, which also runs while it is closed; a day lasts 22 to 43 minutes. The night side in the map is the night one would land in. Lamp (G) lights the whole globe evenly and thins the clouds.
- **Quiet.** Thin lines, one warm colour for what is yours, one cold for what is measured. No radar beeps, no fake text, no warnings that are not needed.

## 6. Discovery
| Moment | Seen | Heard | Said | Lasts | Kept |
|---|---|---|---|---|---|
| **First look** at a system nobody aboard has been to | the sun opens from a point, orbits draw themselves, veiled planets come up one by one | the star's own chord, very low, a note for each planet | "Devom Dar. Nobody aboard has been here." | 2.5 s | day of the first look |
| **First scan** | the veil goes along the sweep, the ground sharpens behind it; type, dangers, resources, fuel appear one after another | the planet's chord, each line a little clearer | the type, large, with its sentence: "Blackwell. Golden dunes round black pools." | 5 s after the scan | day |
| **First arrival** | she comes to rest above the system, as now; the orbit lines light up | what `arrive` plays today | "A new system", its name, "1 planet, 3 moons". One crew line | 4 s | day; the star is visited |
| **First landing** | as now; name and date over the first view from the ramp | the wind of the place, nothing else | "Vefig Son. First landing, 30 December 2026." The crew has `land.first` for the very first one | 4 s | day, number of the landing |
| **Chart finished** | a fine line goes once round the globe, the grid stays, the rim turns warm | the chord is whole for the first time | "Vefig Son is charted." | 6 s, on the map; on foot only a line of text | "Charted by you", day |
| **A figure** in the sky (section 7) | lines join your stars | one long swell | "The Low Quiet has a figure now. Name it?" | 6 s | day, name |

- **On the map** any key, click or tap shows the end of the moment at once, and the key still does what it always does. Nothing is lost: all of it is in the panel and the log.
- **In flight and on foot** a moment never takes the controls. It is words and sound over the picture; Q hushes it, as it hushes speech today. In a fight, or while somebody speaks, it waits, and after a minute goes to the log.
- They never stand in line. After the first within five minutes the others are short: 1.5 s, no large words. **(D)** The first scan of a type one has never seen is always whole.
- Each kind has four to six wordings, chosen by the number of the place, checked by hand. Plain, brief, no praise, no points, no exclamation marks.
- A setting "Discoveries": full, short, words only. "Calm" and reduced motion mean words only.
- **It is your discovery, not the world's first.** There is no server and no shared list of planets: guilds only send each other what they gave. So it says "by you" and "nobody aboard", never "first ever". On two devices one has two journeys and two dates.
- The log gets a page **Firsts**: one line for each with its day. For old saves only the days that are known, the first landings.

## 7. Charted and uncharted at a glance
| Depth | Known | Not known |
|---|---|---|
| Stars | warm: names, your pins, routes that grow brighter with use, a soft glow behind visited stars | the wall as it is, darker, cold, without words |
| System | orbits drawn whole, moons named, small lights where your bases are | orbit lines broken, veiled discs |
| Globe | your places, the grid, the warm rim | the veil |
| Ground | as today: only what one has found | a thin haze where one has not been, light enough to see the ground **(D)** |

**Progress, never in percent.** Planet: ticks round its sign and "caves 2 of 3" in the panel. System: "2 of 4 worlds charted". Region: "7 stars visited". No bar on the screen in play, no reminder.
**Regions.** The walls are divided into patches of about 48 by 48 ly, near the start about 75 stars each. Wall, column and band give the patch, so nothing is stored; narrow strips at a corner join the next one. Names come from a hash and its most common nature: "The Low Quiet", "The Glass Shallows". They are large when far out and said once on the first arrival.
**Figures.** Nobody will visit 75 stars with a heart that settles for hours. At 12 visited stars in a patch, or all if there are fewer, the map joins them into a figure, and one may name it. **(D)** So the sky slowly fills with one's own constellations. They give nothing else.
**The next light.** One star or world at a time glimmers slowly and stands at the top of the log with a reason. **(D)** The first rule that fits chooses it: a rumour within scan range; a world here not yet charted; a hinted star in reach that is not barren; one of a family or nature one has not seen; the last star missing to a figure; else the nearest unvisited. It changes only when it is done, or put aside in the log. It never talks and is never a goal.

**Rumours** lie over the map and say one true thing. This is "I know it is there, but not what".

| Rumour | From | Looks like | Says |
|---|---|---|---|
| A place, not what | ruins, doors that point to a star, crew | "?" on that star | "The clerk has a file on Sesot Lol. The file is empty." |
| What, not the place | crew, ruins | a dashed circle, 6 ly each way, with a few suns | "Somewhere here it burns under the sand." |
| Both | buried cases | "?" with the family sign | the plant or crystal that grew there |

They come from the ruin's or story's own number and point within 40 ly. At most one new one per landing and 12 open; the oldest without a pin goes first. Buried cases follow the planet types spec: half of them will name a world within 40 ly, the others lie far off (today half are beyond 2,900 ly). Far ones are "far tales" and do not count among the 12.

## 8. In flight: one target that stays
- **Tab** (LB) locks the body nearest to the nose, again for the next, after the last none. **(D)** Both are free at the helm. The lock survives turning, landing and the map. Choosing on the map locks too.
- It has a bracket, a name and a distance; off screen, an arrow at the rim. On touch, tap the body.
- **E** opens the card for it, a second E accepts. **F** (Y) scans it. Neither F nor Y is read at the helm today.
- Without a lock the nose still offers a target, calmly: the body's own size plus 4 degrees, a new one must be 3 degrees better for 0.25 s, an old one is kept 0.6 s. **(D)** Stars are offered when the nose rests on one for half a second.
- L near a world lands. L in open space opens the card.
- At the edge of a system the ship holds and the card opens for the star under the nose or the locked one. While steering by hand inside a fold, the glass shows the price of a star beside its name. Both as the ships spec says.

## 9. Remembering places
**The log** has no limit, on the map (L) and as "Worlds" in the book (J). Order: near, last visited, first visited, name, region. Each line: sign, name, your name, distance, step, pin.
A place can have a **name** of up to 24 letters (planet, moon, star, region or figure; the true name stays beneath it, as it is the address one tells a friend), a **note** of up to 200, a **pin** in one of six shapes, one of nine **favourite** keys. One visited planet is **home**, at first Favek Dam. All text stays in this browser and is shown as plain text.
**Few presses back.** Home: M, H, E, E. A favourite: M, 1, E, E. The last place: M, comma, E, E.
**Routes flown** stay as lines.
**Planned routes** lead to stars further than one jump: the fewest jumps, then the least fuel. A trial along the real stars with 10 ly jumps took 5 ms for 21 jumps and 112 ms for 82, so there is no need to stop at 12. The limit is 120 jumps, worked out in slices of 2 ms or in a worker. **(D)**
- The whole way is a dotted line. The panel lists only the next three jumps with fuel and waiting, then the sum: "26 jumps to Orvin Tesh. Next: Kirol Pis. About 4 days of settling. A Seed needs about 9".
- Past 120 jumps it shows the first stretch in that direction and says so: "The way goes on past this map".
- Known fuel stops come first, unknown stars wear a "?". Each jump still asks by itself. After each arrival the way is worked out anew.

## 10. The card
One card for hop and jump, from every way that leaves today: E, a click on the button, the log, a found name, a favourite, an artefact, a course set earlier. In flight it stands low in the picture.
```
+------------------------ QUANTUM JUMP ------------------------+
|  Kilax Jorn   ----------- 9.2 ly ----------->   Mevarn Bid   |
|  There    Looks barren. Not scanned.  [F] Scan  5 fuel, 1 cr.|
|  Fuel     17 of the 38 aboard.  18 once you have landed      |
|  Heart    settled                                            |
|                                                              |
|  Back     ! You would not get back.                          |
|             Home costs 23. No fuel there that you know of.   |
|             Nearest fuel you know: Devom Dar, for 21         |
|                                                              |
|           [ Q  Stay ]        [ E  Jump anyway ]              |
+--------------------------------------------------------------+
```
The heart's line comes from `riskOf(to)`, since risk depends on where one goes. Reach comes from `reach(to)` and `canJump(to)`.

**The way back is reckoned to the end (D).** What is left after lift-off, jump *and* the hop to the planet there is held against the whole price of leaving again: lift-off, jump and hop, first to the star one leaves, then to every star where one *knows* of fuel. If none can be paid and one knows of no fuel there, the card warns. It counts whole trips, not only the jump, because the real traps near the start are narrow. For a full Spore, with each cost rounded up as the ships spec says:

| After landing at | Left | Home | Cheapest other star | Card |
|---|---|---|---|---|
| Mevarn Bid, 9.2 ly, a Tally | 18 | 23 | Devom Dar, 21 | warns |
| Mejol Max, 9.2 ly, a Tally | 18 | 23 | Yador San, 20 | warns |
| Tojed Yer, 7.4 ly, a Tally | 19 | 22 | Devom Dar, 19 | no warning if one knows of the fuel at Devom Dar, otherwise warns |

The planet types spec has 19 left, 21 for home and 19.4 for the nearest fuel at Mevarn Bid, since it does not round and takes one lift-off for all planets. The answer is the same there. At Mejol Max it is not: unrounded, the next fuel can just be reached. **(D)** The card uses the same functions that take the fuel, so it can never promise a trip the ship then refuses. The card says "that you know of" and never uses what has not been scanned.

| State | Says | Button that goes |
|---|---|---|
| All well | "Heart is settled", fuel left, way back | "Jump", chosen first |
| Heart settling | time, chance, part, loss, repair, hour when safe | "Jump anyway" |
| To the star just left | "The way back needs half the wait", and the time and risk for that | as above |
| Not enough fuel | "Needs 16, you have 9" | off; "Show nearer stars", "Feed the heart" |
| Too far | "31 ly. This ship jumps 10". Never for the nearest star, which is always allowed | off; "Plan a route: 4 jumps" |
| Too far, in a Crown | the same, and "One long fold would do it: 432 of 480 fuel. The heart then settles for 24 hours" | "Long fold"; "Plan a route" beside it |
| No way back, scanned | "No fuel there. Home costs 23, you would have 18. Help would come, for a price" | "Jump anyway" |
| No way back, not scanned | the same sum, with "No fuel there that you know of" | "Jump anyway"; "Scan first" with its cost, and whether the jump can still be paid after it |
| Way back only by another star | "Home costs 22, you would have 19. You could reach Devom Dar, for 19" | "Jump", chosen first |
| Ship damaged | what is worse for it | as in the other rows |
| Landed, on foot | the same facts | "Set course"; the card comes again in space |
| Hop | "Fly there", fuel, time. No heart line | "Go", chosen first |
| Hop, not enough fuel | "Needs 2, you have 1", what burns here | off; "Call for help" if stranded |
| Artefact | "There and back: 30 fuel. You are brought back to Kilax Jorn." The heart as for a jump. 30 times the ship's weight: 30, 45, 66 or 90, at any distance | "Go" |

- "Stay" is chosen first whenever there is a warning, and always for the long fold; the worst warning stands on top. **(D)** Q, Esc, B or a click outside stays and costs nothing.
- After accepting, three seconds of rising note; Q still cancels. **(D)** After that it is done.
- Numbers are fresh once a second. Focus never moves by itself. The tutorial's first jump shows "All well" and no word about waiting.

## 11. Access
- The picture is never the only way. The list holds the same as real buttons in reading order: here, next light, nearest stars, pins, rumours, regions.
- One full label for each: "Devom Dar, 6 light years, looks hollow, not scanned, can be reached". The globe itself has a text: "Globe of Jinil Pos, Underglass, night side toward you".
- Choices, scan lines, moments and warnings go through one polite live region, each once. Locked lines are read with what opens them.
- Tab goes through filters, list, panel and buttons. The card holds focus and gives it back.
- Nothing needs holding, dragging, a double click or timing. Turning the globe also works with WASD.
- Text is DOM text and follows the text size. At the largest size, or upright, the panel lies under the globe and labels thin out to: chosen, home, course, pins. Targets on touch are 44 CSS pixels.
- Signs differ by shape; text at least 4.5 to 1, also over a bright globe: the panel has a dark ground.

## 12. What is stored
```
atlas: { v: 1,
  suns: { "215653": 1767100000 },        visited stars, when first       look: { "215653": t }   first look
  scan: { "213799/19110.0": t }, deep: { ... },   sun/planet.moonOf   seen: { ... }           from the window
  done: { "213799/19110.0": t },           charted                         figs: { "0.4.21": t }   figures
  name: { "w213799/19110.0": "First camp", "s215653": "...", "r0.4.21": "..." }, note: { ... }, pin: { ... }, fav: [9], home: "w213799/19110.0",
  ways: { "213799-215653": 3 },            the newest 600                  tales: [ ... ], next: { p, why, skip: [last 20] },
  view: { depth, at, z, turn, filter, t } }
```
- The ship is not in here. It has its own key, `vessel` (fuel, heart, damage), since `ship` and `tank` mean other things in the save.
- **Of a scan only its time is stored.** The report is worked out anew each time by `reportOf`, so it always tells what one will find, also after an update. The scanner's level is not stored either, since old scans get better by themselves.
- **The sun belongs in the key.** 84,115 of the 1,077,871 listed suns share their planet's number with another sun. Hojin Lern turns round both Mevarn Bid and Febar Lam, 1,755 ly from the start, and is another world at each. Without the sun, a scan of one would open the other. `worlds` has no sun in its key today, so the map takes an entry there as a visit only if its `sun` fits.
- **A scan, a look or a rumour must not make an entry in `worlds`** (an opened case does, as the planet types spec says, since the player holds a thing from there)**.** Each entry there can carry the world's generation number (`gen` in the planet types spec, one number for surface and caves), which decides how the world is made. An entry made for a mere look could freeze a planet nobody has visited. The map only reads that number.
- Visits, first visit, caves and found places stay in `worlds`.

**Old saves.** Stars from visited `worlds`, `known.sun...` and the ledger's `fold` events; routes from the same; the marked star becomes a pin; places with `told` and no visit become tales; places with `seen` and no visit count as seen from the window; home is the first world. Visited systems count as looked at, so no moment is played for the past. Charts already complete are marked without a date and without a moment. `far` and `save` of a scanner built earlier are worked out again from its parts.

## 13. Speed
- **The globe costs little to draw:** one quad for each world. In headless Chrome at 640 by 360 a whole frame of `dev/viewer.html?scene=system` took 1.6 ms with the first planet filling the picture and 1.2 without the system; 14 draw calls in all. An integrated GPU and the finer drawn look have not been measured. That is a gate for step 4: under 4 ms, else thinner clouds and only the usual surface.
- While the map is open the world behind it is not drawn, as today.
- Surface in memory, both textures with their smaller copies: about 1 MB usual, 5.3 MB fine. Twelve usual ones and one fine one are kept, about 18 MB. The two fine textures go up in two frames, never during the zoom itself.
- The worlds' shaders are ready from flight. The veil and the grid go through `pipe.prepare` when the game loads.
- `makeSystem` takes 0.07 ms and is called for the chosen star and the rim, not for the wall. `planetOf` takes about 2.7 microseconds near the start. Far out the first question for a star takes 38 to 138, later ones 2 to 3. It is asked only for hinted stars, nearest first, in slices of 1 ms a frame: at the far end that is 7 stars a frame, and the 44 within hint range are there in a tenth of a second, as plain points until then. It also gives the type: what draws a hint gets the family only.
- The marks in `chart.js` stop at 2,046 and drop the rest silently: raise to 8,192, nearest first. Glow, routes and figures are one draw call each. At most 40 labels, reused. No allocation per frame.
- `bodymap.js makeMap` works in one piece today. It gets the same row by row form as `mapper.js`, with the same result.

## 14. What is needed from the others
| From | What |
|---|---|
| Planet types | `planetOf(p) -> { n, family, type } or null` for stars, `fuelOf(world)`, `reportOf(world)`, as that spec lists them; besides, a colour for each family's veil and one line of words for each type |
| | for the higher scanner levels: what protects from each danger, a fifth resource, and how much there is of each, without building the ground. Rare matter comes from `gradesOf` as it is |
| | the types must show in `bodymap.js` and `mapper.js`, not only on the ground: a Blackwell has to look like one from space |
| | the one generation number for types and caves (`world.gen`) |
| Ships | `jumpCost(from, to)`, `hopCost(body)`, `reach(to)`, `tank`, `heart { settled, left, need }`, `riskOf(to)`, `canJump(to)`, `accept(to)`, as that spec lists them; and a way to ask for the long fold |
| Caves | the family of a world's caves without building one; "entered" as in `memory(world).caves` |

## 15. Tests
- `dev/veil.test.mjs`: for 1,000 places not scanned, seen or visited, no surface is asked for, and what the veil gets is the same for any two of one family but for its hash. Panel, label and list hold no scanned word. The same for `worldDisc`.
- `dev/panel.test.mjs`: every step with every level from 0 to 12: the right lines, never fewer with a higher level, a lock that names the right level. An old scan with a new scanner shows more.
- `dev/atlas.test.mjs`: old save in, right steps out, `worlds` unchanged; a scan of Hojin Lern at one sun does not open the other; `null` from `planetOf` breaks nothing; hints reach exactly 20 ly; same rumours; every sun in one region; costs at their edges for all four ships; a scan broken off is free; a route of 26 Spore jumps is found, no jump of it is too long, and past 120 the first stretch comes; the next light follows its rules and keeps still.
- `dev/moments.test.mjs`: each moment once, never for the past; skipping keeps the record; none in a fight; the short form within five minutes.
- `dev/aim.test.mjs`: two bodies 2 degrees apart do not flicker; Tab goes round and ends in none. `dev/card.test.mjs`: every row, which button is first, half the wait on the way back, the long fold only in a Crown, no way to `goTo` without the card; with a full Spore the sum warns for Mevarn Bid and Mejol Max, scanned or not, and for Tojed Yer only while no fuel is known at Devom Dar; nothing on the card gives away fuel that is not known.
- `makeMap` row by row gives the same bytes as in one piece. `endless`, `map` and `space` tests stay green.
- In the browser: the zoom from stars to ground and back, 20 places in a row, no frame over 33 ms (`dev/perf.js`); pictures of all depths and steps at 960x600, 1920x1080 and a phone upright, in both looks, largest text, reduced motion; one run with keys only, one with a gamepad.

## 16. Build order
Each step can go out alone.
1. **The target holds.** Tab, bracket, arrow, calm cone (`game/aim.js`).
2. **It asks first.** The card before every way that leaves; its lines grow as fuel and heart arrive.
3. **The atlas.** Storage, old saves, log, names, notes, pins, home, favourites (`game/atlas.js`).
4. **The zoom.** Stars to system to globe, with the veil. Real globes for visited and seen places. This is the step one feels most, and it needs no other spec.
5. **One set of controls**, search, filters, routes flown, the ground of other worlds.
6. **The panel**, with the values a world already has.
7. **Families and hints**, when planet types give `planetOf`.
8. **Scans**, when there is fuel: close and far, with sweep and focus. Then the levels and locked lines, then deep.
9. **Discovery**: first look and first scan, then arrival and landing, then the finished chart and the page Firsts.
10. **Lived in**: glow, regions, figures, the next light.
11. **Rumours**, then **planned routes**.

## 17. Open questions
1. **Should the window give away the surface?** Today one sees it on arrival, before any scan. Recommendation: yes. Hiding what is in front of the glass would be a lie, and the facts still need a scan or a landing.
2. **Should every hop ask?** Recommendation: yes at first, later a setting "ask before short flights", on by default.
3. **How common are rumours of living worlds?** Only about five lie within 30 ly of the start. Recommendation: one rumour in ten, so that a green planet is first a story and then a place.
