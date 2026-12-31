# Ships, quantum jumps, fuel, damage and rescue

Status: proposal, 2026-12-30. Nothing is built. The rules in `docs/metagame/foundation.md` are fixed; this file gives them numbers.
**(D)** marks a decision made here, open to change. "ly" is one unit of the star lattice. Code facts and distances were checked on 2026-12-30.
The map, the card and scans are in `2026-12-30-navigation-and-scans-design.md`.

## 1. In short
1. A new player starts in a small ship, the **Spore**. Today's ship is the second, the **Seed**. Then come the **Bough** and the **Crown**.
2. Moving costs fuel: lifting off, hopping within a system, holding Space, and jumping.
3. After a jump the heart settles: 4 hours in the Spore, 20 minutes at best. Jumping sooner is allowed, and the card shows the risk as a number.
4. Damage makes a part worse. Common metal repairs it. No part falls below 20 of 100, and no ship is ever lost.
5. Help always comes. It costs metal and some cargo, or it is owed.

## 2. What is true today, and what changes

| Today | In the code | Becomes |
|---|---|---|
| "Every sun can be reached by any ship" | `DESIGN.md`; `deep.js` flies any distance | Every sun can be reached from every other, in enough jumps. A better ship needs fewer |
| "The ship is never lost and never breaks" | header of `flight.js` | Never lost. Flying and landing never harm her. Folding too early does |
| The heart pulls twice as fast to its own kind | `deep.begin()` sets `pull` to 2 | The longest jump is a quarter longer toward a star of the heart's own nature. See section 5 |
| By hand one can fly from star to star | `deep.check()`: past the edge one is between suns | The edge holds the ship. The way on is a jump. See section 6 |
| The engine makes everything faster | `drive` multiplies speed | It stays, and also lengthens the jump |

Measured from the first star: the nearest star is 2.4 ly away, the 10th 8.4, the 65th 24. Great suns of depth 5, 8, 10 and 11: 161, 452, 726 and 3,224.
The guild artefacts of eight seasons: 214 to 398 ly, and 94 to 229 from the star nearest to them.

Jumps needed along real stars, fewest possible:

| Longest jump | to 161 ly | to 452 ly | to 726 ly |
|---|---|---|---|
| 10 (Spore) | 26 | 66 | 118 |
| 25 (Seed) | 9 | 23 | 42 |
| 60 (Bough) | 4 | 10 | 17 |
| 140 (Crown) | 2 | 4 | 7 |
| 224 (Crown, good engine) | 1 | 3 | 4 |

With 10 ly every one of the 62,966 stars within 700 ly can be reached. With 8 ly 40 are cut off, with 6 ly half of them. So 10 is the least a ship may have.

## 3. The four ships
Names grow, because the ship does. **(D)** On screen: "Spore, small ship".

| | Spore | Seed | Bough | Crown |
|---|---|---|---|---|
| What it is | the starter | today's ship | long ship | great ship |
| Size, about | 9 x 4.5 m | 17 x 7 m | 23 x 8 m | 30 x 11 m |
| Weight `m` | 1 | 1.5 | 2.2 | 3 |
| Tank | 40 | 100 | 220 | 480 |
| Longest jump | 10 ly | 25 ly | 60 ly | 140 ly |
| Settling | 4 h | 2 h | 1 h | 40 min |
| Hull | 100 | 120 | 150 | 200 |
| Crew aboard | 1 | 3 | 3 | 3 |
| Longest jumps on one tank | 2 | 3 | 3 | 4 |
| Only here | | table, trays, fish tank, shelf | room behind the heart | the long fold |

- The Crown with the best heart coil settles in 20 minutes. That is the foundation's "best ship".
- **There is no cargo limit. (D)** The satchel has no end on purpose (`CRAFT.md`: a limit only got in the way). Bigger ships differ in reach, waiting and room to live.
- Crew stays at three at most, as `crew/` is built today.

**The long fold (Crown only). (D)** One jump of any length, for 90% of a full tank and 24 hours of settling. The list goes on to a height of 94 million; without this most of the universe would be closed. It arrives with a tenth of the tank, enough to land.

### What is inside the Spore
Today's cabin runs from z -6.6 to the nose, with 2.1 m of headroom. The Spore keeps the headroom and loses the length: one room of about 5 m.
- Nose: the seat and a narrower desk. Right: the door, with the **workshop** (`analyser`) beside it. Left: a short counter with the **cooker**.
- Behind: the **bunk** along one wall, a folding seat for one crew, the small terminal, and at the end the **heart**, where fuel goes in.
- Missing: table and big window, trays, fish tank, shelf of finds, still. A new player does not see most of these anyway: `acts.js` skips a place aboard whose anchor is missing, and `LATER` hides trays, shelf and still at first.
- The coffee scene (`SHOTS`) needs its own three pictures, since the last one stands at the big window.

The Bough and the Crown keep the Seed's cabin exactly. Only the hull behind and around it grows. A new aft room comes later. **(D)** This saves most of the work.

### How the code can hold more than one ship
Today the shape is spread over constants that are made when the files load: `T`, `OPEN`, `DOOR`, `S_LINES` in `hull.js`; `RAMP`, `LEGS`, `VENTS`, `CORE`, `HINGE` in `exterior.js`; `LAMP`, `DESK`, `WATER`, `GARDEN`, `REAR` in `interior.js`; `ANCHORS`, `SHOTS` in `ship.js`.
1. `makeHull(spec)` returns what `hull.js` exports now, closed over one table of sections and one list of openings. The grid lines come from the openings.
2. New `src/ship/plans/spore.js`, `seed.js`, `bough.js`, `crown.js`: only numbers. Section table, openings, door, legs, light, places, and a list of furniture.
3. `Exterior`, `buildInterior`, `glass.js`, `outline.js`, `ramp.js`, `analyser.js` and `string.js` take a hull instead of importing one.
4. `new Ship({ bus, kind })`. `ship.anchors` stays the only thing the game asks.
5. Three places write door positions as numbers: `acts.standUp()`, `acts.board()`, `opening.js` stage 3. They use a new anchor `entry`.
6. `flight.findSpot()` tests 8 m to each side, and the ground is cleared to 13 m. Both follow the ship's size, as do the chase camera and `shadowRadius`.

Test for step 1: the Seed's vertices before and after are the same, by a recorded sum.

## 4. Getting the next ship
A ship is not bought. It is fed until it opens. **(D)** The ship stands in a **cradle**, a new piece for the builder (12 metal, a group "Ship"). Matter goes in piece by piece, over days if one likes. What is in it stays. When all is there, the old ship opens and the larger one is there. Everything aboard moves over. There is one ship at a time.

| To | Ribs | Skin | Heart |
|---|---|---|---|
| Seed | 40 metal | 40 wood or fibre | 15 metal or crystal |
| Bough | 120 metal | 80 wood or fibre, 20 creature parts | 8 black opal (grade 6), 20 residue |
| Crown | 300 metal | 160 wood or fibre, 30 creature parts | 10 star opal (grade 10), 60 residue |

- Black opal asks for a cutter of level 6, star opal of level 10. Both exist at the nearest star, so a Spore can reach them. Every grade from 5 to 12 lies within 8.4 ly of the start.
- The cradle comes to mind when the builder is made and one jump is done. Its idea is `{ made: 'builder' }` plus the count of jumps.
- 300 metal is what collectors are for. Today's levels already ask for up to 180.
- A debt must be paid before the last piece goes in.
- First version: the game fades, saves and loads again in the new ship, as it already does when the browser loses the picture. No live swap.

### Parts
Parts belong to the player and fit every ship. Nothing is made twice. Each is a plan in `craft/plans.js` with two materials, and rises to level 12 by `craft/grades.js`.

| Part, id | Made of | Number | From levels 5 to 12, each |
|---|---|---|---|
| Engine `drive`, exists | metal 12; metal or crystal 9 | new `reach` = 1 + 0.03 ring hard + 0.05 core electric | +4% |
| Thrusters `jets`, exists | metal 10; wood or fibre 8 | `jet`, as today | +5%, as today |
| Heart coil `coil`, new | metal 10; metal or crystal 8 | `calm` = 1 + 0.03 ring hard + 0.06 core electric | +5% |
| Fuel cells `cells`, new | metal or stone 12; fibre or sea 8 | `room` = 1 + 0.05 shell hard + 0.05 lining springy | +5% |
| Hull plates `plates`, new | metal or stone 14; wood, fibre or creature parts 8 | `proof` = 1 + 0.06 plate hard + 0.04 seam springy | +5% |

- The best engine gives 1.4, with all levels 1.85: a Spore then jumps 18 ly, a Crown 259.
- The best coil gives 1.45, with all levels 2.03: 40 minutes become 20. A Spore's 4 hours become about 3 with a good first coil.
- `cells` can use the two pods that `exterior.fit()` still draws for the old `hold`.
- Finished gear stores its numbers. Engines from old saves have no `reach`, so `Craft` works numbers out again from `parts` on load.
- The id must not be `tank` (the water column) nor `heart` (what is poured, and a kind of wood).

## 5. The formulas
All in one new pure file, `src/craft/ships.js`. `c` is the condition of a part, 0.2 to 1. `m` is the ship's weight. Costs are whole numbers, rounded up.

```
tank   = base x room  x (0.5 + 0.5 c.cells)
reach  = base x drive.reach x (0.5 + 0.5 c.drive)      x 1.25 to a star of the heart's own nature
settle = base / calm  x (2 - c.coil)
hull   = base x proof x (0.5 + 0.5 c.plates)

lift   = m x gravity / 4 / sqrt(jet) x (2 - c.jets)     landing is free
hop    = m x (1 + meters / 1,000,000)
boost  = 0.04 m each second Space is held, inside a system
jump   = m x (10 + 2 sqrt(ly))
```

The nearest star may always be jumped to, whatever the reach. Far out, gaps of 11 ly turned up in 300 samples, and a hurt engine shortens the Spore's 10 to 6.
"The heart's own nature" means `self.heart.chord[tone] >= 0.3`. A brew poured into the heart then changes *where* one can go, not how strong one is.

| Costs | Spore | Seed | Bough | Crown |
|---|---|---|---|---|
| Lift off, first planet (gravity 7.9) | 2 | 3 | 5 | 6 |
| Lift off, a moon (2.0) | 1 | 1 | 2 | 2 |
| Hop to its moon (120 km) | 2 | 2 | 3 | 4 |
| Hop of 1,500 km | 3 | 4 | 6 | 8 |
| Jump of 2.4 ly | 14 | 20 | 29 | 40 |
| Jump of 10 ly | 17 | 25 | 36 | 49 |
| Jump of 25 ly | | 30 | 44 | 60 |
| Jump of 60 ly; of 140 ly | | | 57 | 77; 101 |

**Worked through.** Spore, full tank of 40, first planet to the nearest star and back: lift 2, jump 14, hop 3 to the planet there. 21 are left. Lift 2, jump 14, hop 3: home with 2. A tank is one trip there and back, so finding fuel on the way is what opens the second star.

**How it is counted in flight**
- Near a world, within the distance at which the game takes it as "here", flying is free. Exploring from the air never costs, except while Space is held.
- A hop costs `m` when one comes to another body, and the meters as they pass. Autopilot and hand burn the same.
- The card's price is the most a hop costs. A longer way round the sun is not charged.
- Boost stops by itself when only one lift-off is left.
- A jump is paid once. The way to the edge of the system, the fold and Space in it are included.

### Fuel, and where it comes from

| Matter | Fuel a piece | With the refinery (x 1.5) | Pieces for a full Spore |
|---|---|---|---|
| Plants, mushrooms, fibre, water plants, wood | 0.5 | 0.75 | 80 |
| Wood of giant trees | 1 | 1.5 | 40 |
| Ice | 2 | 3 | 20 |
| Residue | 6 | 9 | 7 |
| Finds from caves: *old ice*; *black amber* | 2; 12 | 3; 18 | never taken by themselves |

- **Before the refinery:** at the heart, in the back of the ship. E opens "Feed the heart": what one has, what it gives, the plainest first. Matter that levels ask for (`reserved()`) and named finds are never taken by themselves.
- **After it:** the same page, half as much again. The refinery is a plan that exists; this is its second use.
- **Pump**, a new machine (8 metal). Stands on ice or a residue seep. One residue in 10 minutes or one ice in 5, at the pace of `rate()`: 36 or 24 fuel an hour, up to three times that near a large dome. It works while one is away, and holds 40 pieces.
- **Depot**, a new machine (6 metal). Belts or hands bring it matter, it keeps 300 fuel. A ship landed within 60 m is filled by itself. Pump and depot at home end the plant picking.
- `ice` and `residue` are new kinds of matter, in a new type "Fuel" in `craft/types.js`.
- A new journey starts with 12 of 40: enough for the moon and back (7), not for a star. So filling the tank is learnt before it matters.

**Scans at these prices.** A far scan to the nearest star costs a Spore 4 fuel and a crystal, a tenth of its tank. A close one costs 1, a deep one 2, as that spec says for a small tank. That is fair, and nothing need change. Two scans and the jump to the nearest star cost 22 of 40.

## 6. A jump, step by step
1. **The edge.** Flown by hand, the ship slows from 1.0 of `edgeOf()` and holds at 1.06, where `deep.check()` lets go today. The card opens, with the star under the nose or the locked one. Turning back is free. **(D) No one gets between the stars without an accepted jump.**
2. **The card.** Price, heart, and the risk as in section 7. Stay is chosen first when anything warns.
3. **The note.** Three seconds, in which Q still cancels. At its end the jump is done: fuel is taken, damage is decided, settling begins and the game saves, all in one write.
4. **Out.** The ship flies to the edge by itself and folds.
5. **Between.** The fold takes 4 to 10 seconds. `deep.update()` gets there in 2 to 6 today, too short to be an event: the rise goes from 2.7 to 1.5, the brake from 1.9 to 1.1, and `eta()` with them.
6. **There.** She comes to rest above the system, as now.

### Flying between stars by hand
This is one of the finest things in the game, and it stays, inside a jump. **(D)**
- In the fold any steering key takes the helm. Speed, streaks and stars are as today, up to 34 ly a second times the engine.
- The heart's note is a ball around the star one left, as wide as the reach or as the fuel in the tank allows. Near its rim she slows and turns no further out. The rim is a faint shimmer, not a wall.
- One may slow down at any star in it and arrive there. The price is then worked out for that star, by the same formula. The difference is taken or given back. The glass shows the price beside the name.
- Going back to the star one left costs the base, `10 m`, and does not touch the settling: nothing was folded.
- One can drift there as long as one likes. The risk was settled at the start and does not change.
- If the game closes in the fold, it opens at the chosen star. Steered by hand, at the nearest star within the ball. Today a reload there also lands one at a star, but for free.

### The guild artefacts
They hang in the empty middle, 94 to 229 ly from any star. By the rules above only a Crown would get there, and today the second engine is enough. So: **(D)**
- **An artefact calls.** Any ship with an engine from the workshop (`guild.can`, as now) can fold to one from any star. Its note is louder than one's own heart.
- It costs `30 m` for there and back: 30, 45, 66 or 90. Distance does not count.
- The way back is part of it and always leads to the star one came from. Nobody can be stranded there. There is one settling and one roll, at the start.
- Near it one flies by hand as today, within 100 ly. If the game closes there, it opens at the star one came from. The same happens when the season ends.
- The tasks fit: one load a day, and even a Spore can go every four hours.
- Holding the "engine" artefact now means **"your heart settles in half the time"**, instead of twice as fast between stars. The bonus is worked out at home, so `count()` is not touched. The words change with a new season, not within one.

## 7. Settling, early jumps and damage
### The clock
`vessel` keeps `left`, the seconds still to go, and `at`, when that was true. Each tick and each load does the same: `left -= max(0, now - at)`, then `at = now`.
- Summer time and time zones do nothing: `Date.now()` does not know them.
- A clock set back counts as no time passed. Waiting never gets longer, and never more than one full settling.
- A clock set forward does settle the heart. We let it. It is a game for one, there is no server, and guild points do not depend on it.
- A sleeping laptop or a hidden tab counts, because it is the clock that counts.
- **The way back is shorter. (D)** To the star one just came from, half the settling is enough. The crease is still there. So a base at home is never four hours away from a Spore, but two.

### The risk
```
N = the settling this jump needs (half of it for the way back)        e = time since the last jump
u = clamp(1 - e / N, 0, 1)
chance = 90% x u
loss   = (15 + 45 u) x 100 / hull          points of condition, on one part
```

| Spore, waited | 0 h | 1 h | 2 h | 3 h | 3.5 h | 4 h |
|---|---|---|---|---|---|---|
| Chance of damage | 90% | 68% | 45% | 23% | 11% | 0 |
| Points lost | 60 | 49 | 38 | 26 | 21 | 0 |
| Metal to repair | 12 | 10 | 8 | 6 | 5 | 0 |

At once in a Seed: 50 points, 15 metal. Bough: 40, 18 metal. Crown: 30, 18 metal.

**Decided fairly**
- The roll is `unit(hash2(vessel.seed, vessel.jumps))`: fixed for the next jump, whatever star one picks. Damage happens if it is below the chance.
- Loading again, cancelling or choosing another star gives the same roll. Only waiting helps, and it always helps.
- The part at risk comes from the same two numbers. The card names it, with chance and loss: "Going now: 45 in 100 that the thrusters lose 38. Repair: 8 metal". What it does not say is how the roll will fall.
- Settling starts anew after every jump, hurt or not.

### What damage does
| Part | At 100 | At 20, the lowest |
|---|---|---|
| Engine | full reach | 60% of it, and always the nearest star |
| Thrusters | | lifting costs 1.8 times as much, she turns slower |
| Heart coil | | settling takes 1.8 times as long |
| Fuel cells | full tank | 60% of it, and what no longer fits is gone |
| Hull plates | full hull | 60% of it: the next damage is larger |

- A ship without that part built still has it, as she was made. All five can be hurt from the start.
- A part at 20 passes the harm on to the next in this list. If all five are at 20, a quarter of the largest heap of ordinary matter "did not arrive". So jumping on and on never becomes free.
- One sees it: a dark patch, a flickering lamp, a rough note in the engine. Never sparks everywhere. Never an alarm.

**Repair:** `points / 5 x m` common metal, rounded up, on the same page as the fuel. At once, anywhere, no tools. Twelve metal is about four pieces of ore. That is the honest price of not waiting: ten minutes of work instead of four hours.
**Nothing else harms the ship** in this spec. Planet types may later call `vessel.hurt(part, points)` for a harsh place, if the ship says so before one lands.

## 8. Stranded, rescue and debt
**Stranded** is one of these, with nothing aboard that burns:
- landed, with less fuel than the lift-off here;
- in space, with less fuel than the hop to the nearest body;
- up, with a full look round and no jump one can pay, and nothing here to burn.

The screen then says "Not enough fuel. Look for ice or plants, or call for help." The call is also always in the pause menu. It is one card, with everything on it, and can be cancelled.

| | |
|---|---|
| Where to | the nearest world one has visited that has plants, ice or residue. The first world always counts. It may be the one one stands on |
| Price | `10 m + 2 sqrt(ly)` metal, rounded up, 60 at most. Spore from the next star: 14. Seed from 24 ly: 25. Crown from 140 ly: 54 |
| Cargo | a quarter of the largest heap of ordinary matter. Never keepsakes, notes, brews, or what the levels ask for |
| What one gets | landed, awake aboard, the tank filled to `20 m`: a lift-off and a jump to a near star |
| The heart | not used. It goes on settling as before |
| Damage | stays as it is |

**Who comes?** A ship without lights. It says nothing, and it counts what it takes. The next page of the letter may wonder about it.

**Debt.** What metal is missing is owed, 60 at most in all. It stands on the heart's page with a button "Give". It has no interest, no date and no shame. It has one effect: no larger ship until it is paid. Help comes in debt as well, always.

**No state is a dead end**
1. Help needs nothing: no fuel, metal, part, heart, network or answer. It can be called landed, in orbit, or in open space.
2. Between stars one always has a paid way: on, or back. The jump was paid before it began, and the start is always inside the ball.
3. At an artefact the way back is already paid.
4. So every state has a way to a visited world with fuel matter, landed. `START` always qualifies: it is a living world and never changes.
5. There, plants are taken by hand. Ice and residue must be soft enough for the first cutter (one band). So fuel can be made without fuel.
6. With fuel one can always lift off: the dearest is 5 for a hurt Spore at gravity 10.5, and its smallest tank is 24.
7. From any system one can jump: the nearest star is always allowed, and costs a Spore 17 at the widest gap found. Even hurt all over, its tank holds a lift-off and a jump of 20 ly. The larger ships have more to spare.
8. The first world has metal, so all damage and all debt can be undone.
Steps 1 to 8 use no luck and no waiting. A test walks through them (section 11).

## 9. The first hour and the first week
The wait must meet the end of an evening, not the middle of one.

| When | What | Heart and fuel |
|---|---|---|
| 0 to 20 min | As today: scan, stone, cutter | not mentioned |
| 20 to 45 | Metal, a cave, a potion | |
| 45 to 60 | New goals "Feed the heart", then "Land on a moon", moved up from place 24 | 12 of 40 to begin with. The moon costs 7 |
| 60 to 90 | "Fill the tank", "Fly to another star", moved up from place 25 | The first jump finds the heart settled. One card, no word about waiting |
| after it | A new star, two or three moons, a planet, caves | Now the crew or the letter says it: *She is still a little in both places. Let her come together.* The hour it ends stands on the map |

**So that four hours are no locked door**
- Hops, moons, scans, caves, repairs, base and workshop never ask the heart. An evening at one new star is full without a second jump.
- The way home needs two hours, not four.
- It is always a choice: wait, or go now for about 12 metal.
- No clock on the screen in play. One sign on the map and on the card. When it is done, one low note, once.
- Closing the game is the best way to wait. Coming back begins with "The heart is quiet".

| Day | Where one is |
|---|---|
| 1 | The first planet, the moon, the first jump |
| 2 | The second star, or home. The engine: 12 ly. A pump, if there is ice |
| 3 and 4 | Two or three jumps a day. The cradle fills. **Seed**: 25 ly, 2 hours |
| 5 to 7 | Hop, jump, jump. The first artefact. Coil and cells. A depot at home |
| Week 2 or 3 | Black opal and residue. **Bough** |
| After a month or so | Star opal. **Crown**: great suns in an afternoon, the long fold |

These days are an estimate for an hour or two of play a day. The build must check them with players.

## 10. Lore, saves and other players
**In pieces, never in one speech.** The ship, on the heart's page: *It rings against what you give it.* A ruin: *They folded twice in a day. Half the cups are here.* Crew: *A small heart holds a short note. I have met people like that.* The cradle: *She was never small. She was closed.* Residue: *Something lived on this once. It still burns.*

**Saves.** A new key `vessel`. `tank` is the water column, `ship` is where she stands, so neither can be used.
```
vessel: { v: 1, kind: 'spore', fuel: 12, left: 0, need: 14400, at: 1767100000, back: 213799,
  cond: { drive: 100, jets: 100, coil: 100, cells: 100, plates: 100 },
  jumps: 0, seed: 123, owed: 0, fed: {}, fold: null | { from, to, paid, hand } }
```
- A save without `vessel` is an old one: `kind: 'seed'`, tank full, heart settled, all whole, no debt. One message, once: "She needs fuel now. The tank is full."
- No save at all: `spore`, 12 fuel.
- Old gear, levels, base, garden and course stay. A marked star opens the card instead of starting the flight.
- Somebody very far out can still go to the nearest star, or call for help.
- An older build ignores the key. Nothing else in the save changes, and `KEPT` is not touched.

**Other players.** There is no shared flight, so ships touch nobody else. Guilds: only the engine bonus above. **(D)** No rescue by friends and no fuel gifts for now: loads are signed messages with fixed kinds, and older games would not know new ones.

**What navigation gets. It expected `heart.risk`; risk needs the target, so it is `riskOf(to)`** (`game/vessel.js`):
`jumpCost(from, to)`, `hopCost(body)`, `liftCost(world)`, `reach(to)`, `tank { have, most }`, `heart { settled, left, need }`, `riskOf(to) -> { chance, part, loss, repair }`, `canJump(to) -> null | 'fuel' | 'far'`, `accept(to)`.
`reach` and risk depend on the target, because of the heart's nature and the way back. An artefact is -1, -2 or -3 as in `deep.js`.
**From the planet types:** `ice` and `residue` as matter, seeps and ice fields to put a pump on, and `fuelOf(world) -> 'plant' | 'ice' | 'residue' | null` without building the world. At least one of them within 10 ly of most stars. The first cutter must be able to take ice and residue.

## 11. Tests
- `dev/ships.test.mjs`, pure: the tables above from the formulas; each ship better than the last in all but fuel; parts and levels never make a number worse; an old engine gets its `reach`.
- `dev/vessel.test.mjs`: clock back, forward, asleep; half the wait on the way back; the same roll after a reload, a cancel and another star; the chance never rises with waiting; floors at 20; the harm passed on; 20,000 rolls come out within 1% of the chance.
- **No dead end:** 5,000 random states (ship, fuel 0, damage, debt, place, no metal) and a player who only calls for help, picks plants and jumps to the nearest star. He always reaches another star.
- Save: no `vessel`, a broken one, one closed in the fold (chosen, by hand, at an artefact). Price and arrival are each counted once.
- `dev/flight.test.mjs`: the edge holds at every speed, also with Space; hand and autopilot burn the same; boost leaves one lift-off.
- `dev/ship.test.mjs` for all four: nothing sticks out, everything aboard can be reached on foot, one crew place in the Spore. `door`, `ramp`, `eye`, `aboard` too. The Seed's sum is unchanged.
- `dev/guild.test.mjs` stays as it is: `count()` gives the same result. `dev/endless.test.mjs` stays green.
- Pictures of all four, outside, inside and on a slope. At most a tenth more triangles than today's ship.

## 12. Build order
Each step can go out alone.

1. **Numbers.** `craft/ships.js`, `game/vessel.js`, the save, the clock. Nothing on the screen. Everybody has a Seed.
2. **Fuel that cannot hurt.** Lift-off, hop, boost, the heart's page, plants and wood. Rescue in the same step: never fuel without help.
3. **The edge and the jump.** The hold, cost, reach, settling, the card's lines, the slower fold, the ball for flying by hand, artefacts. Until step 4 an early jump does no harm, and the card says so.
4. **Early jumps and damage.** Roll, five parts, repair. Coil, cells and plates as plans.
5. **More than one hull.** `makeHull`, plans as numbers, the Seed unchanged. Nothing to see.
6. **The Spore.** Its hull and room, the new start, goals in the new order.
7. **The cradle**, and from Spore to Seed.
8. **Ice, residue, pump, depot**, when the planet types bring them.
9. **Bough**, then **Crown** with the long fold. Then lore, sounds, the aft room.

`DESIGN.md` (the row on the heart), `CRAFT.md`, `ARCHITECTURE.md` and the header of `flight.js` change with steps 3 and 4.

## 13. Open questions
1. **Is about 12 metal enough to make four hours mean something?** A keen player can jump again and again for ten minutes of mining each. Recommendation: start so, watch, and if waiting is never chosen raise the loss, not the chance.
2. **Should old saves be offered the Spore?** They keep the Seed, so they never see the new beginning. Recommendation: no switch, but say in "New journey" that it now begins in a smaller ship.
3. **One ship, or a hangar?** Some will miss the Spore. Recommendation: one ship at first; later the cradle can let her close again for an evening.
